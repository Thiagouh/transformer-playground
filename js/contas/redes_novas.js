/* Transformer 3D — as redes da segunda leva: SAM, DiT, Whisper e LLaVA. Mesma ideia de redes.js, com as mesmas peças (bloco, roda, treino):
   a receita do artigo em miniatura, treinada no navegador, e um registro com cada conta do caminho. Sem DOM: testado em tests/redes.js. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'), require('./autograd.js'), require('./nets.js'), require('./cenas.js'), require('./redes.js'));
  else factory(root.TPE, root.TPAG, root.TPN, root.TPC, root.TPR);
})(typeof self !== 'undefined' ? self : this, function (E, AG, N, C, R) {
  'use strict';
  const T = AG.Tensor, range = n => [...Array(n).keys()], sum = a => a.reduce((s, v) => s + v, 0), { criador, bloco, roda, atende, grupos, lote, treino, sorteia, linha, soft, argmax, pilha, gelu, relu, swish, sigm } = R;
  const ln = (k, d) => ({ g: k.vec(d, 1), b: k.vec(d, 0) }), norma = (x, l) => AG.normRows(x, l.g, l.b, 'layer');
  const atencaoDe = (k, { d, H, dh }) => ({ heads: range(H).map(() => ({ Wq: k.mat(d, dh, 0.7 / Math.sqrt(d)), Wk: k.mat(d, dh, 0.7 / Math.sqrt(d)), Wv: k.mat(d, dh, 0.7 / Math.sqrt(d)), vies: null })), Wo: k.mat(H * dh, d, 0.7 / Math.sqrt(d)), bo: k.vec(d, 0) });
  // as mesmas contas, arrumadas em outra tabela: r linhas de c colunas
  function arruma(a, r, c) { const o = new T(r, c, null, [a]); o.d.set(a.d); o.back = () => { if (!a.req) return; const G = a.G(); for (let i = 0; i < G.length; i++) G[i] += o.g[i]; }; return o; }

  /* ===== 8. SAM (Kirillov et al., 2023): a imagem é lida uma vez; cada toque vira uma pergunta, e a resposta é um recorte ===== */
  const FIGS = ['gato', 'cachorro', 'elefante', 'tartaruga', 'carro', 'aviao', 'bola', 'pinguim', 'cavalo', 'pato'], NOVAS = ['coelho', 'barco', 'onibus'], LG = ['parque', 'praia', 'neve'], GM = 16;
  function cenaSam(rng, figs = FIGS) { // duas figuras que não se tocam
    for (let t = 0; ; t++) {
      const obj = []; for (let q = 0; q < 2; q++) { const n = figs[Math.floor(rng() * figs.length)], s = (figs.min || 0.38) + rng() * 0.18, [w, h] = C.medida(n, s), alto = n === 'bola' || n === 'aviao'; obj.push({ n, s, x: rng() * (1 - w), y: alto ? 0.02 + rng() * (0.96 - h) : 0.58 + rng() * 0.38 - h, vira: rng() < 0.5, w, h }); }
      const [a, b] = obj; if (t < 80 && a.x < b.x + b.w + 0.03 && b.x < a.x + a.w + 0.03 && a.y < b.y + b.h + 0.03 && b.y < a.y + a.h + 0.03) continue;
      return cenaDe({ f: LG[Math.floor(rng() * LG.length)], v: Math.floor(rng() * C.VAR), obj: obj.map(({ n, s, x, y, vira }) => ({ n, s, x, y: Math.max(0, y), vira })) });
    }
  }
  // o recorte certo de cada figura, em 16 × 16 casas, e o das duas juntas
  function cenaDe(rc) {
    const g = C.faz(rc), cob = rc.obj.map(o => C.pinta(Object.assign({}, rc, { obj: [o] }), C.LADO).cob), casa = c => { const m = new Float64Array(GM * GM); for (let y = 0; y < GM; y++) for (let x = 0; x < GM; x++) m[y * GM + x] = +((c[(2 * y) * 32 + 2 * x] + c[(2 * y) * 32 + 2 * x + 1] + c[(2 * y + 1) * 32 + 2 * x] + c[(2 * y + 1) * 32 + 2 * x + 1]) / 4 > 0.5); return m; };
    const alvo = cob.map(casa); return { g, rc, cob, alvo, juntos: alvo.length ? alvo[0].map((_, i) => +alvo.some(m => m[i])) : new Float64Array(GM * GM) };
  }
  const iouDe = (z, m) => { let a = 0, b = 0; for (let i = 0; i < m.length; i++) { const p = z[i] > 0; a += +(p && m[i]); b += +(p || m[i]); } return b ? a / b : 1; };
  // erro do artigo: 20 vezes a focal mais a dice. pega = [{ de, col, alvo }]: 256 linhas a partir de `de`, na coluna da máscara escolhida
  function umaMascara(d, c, de, col, m) { const n = m.length, G = new Float64Array(n), P = new Float64Array(n); let F = 0, sp = 0, sm = 0, in2 = 0; for (let i = 0; i < n; i++) { const p = P[i] = 1 / (1 + Math.exp(-d[(de + i) * c + col])); sp += p; sm += m[i]; in2 += p * m[i]; } const D = sp + sm + 1, dice = 1 - (2 * in2 + 1) / D;
    for (let i = 0; i < n; i++) { const p = P[i], y = m[i], pt = y ? p : 1 - p, al = y ? 0.25 : 0.75, lg = Math.log(Math.max(1e-12, pt)); F -= al * (1 - pt) ** 2 * lg / n; const dF = al * (2 * (1 - pt) * lg - (1 - pt) ** 2 / Math.max(1e-12, pt)) * (y ? 1 : -1) / n, dD = -(2 * y * D - (2 * in2 + 1)) / (D * D); G[i] = (20 * dF + dD) * p * (1 - p); } return { L: 20 * F + dice, G }; }
  function erroMascara(Z, pega) { const o = new T(1, 1, null, [Z]), Q = pega.map(p => umaMascara(Z.d, Z.c, p.de, p.col, p.alvo)); o.d[0] = sum(Q.map(q => q.L)) / pega.length; o.back = () => { const g = Z.G(); pega.forEach((p, n) => Q[n].G.forEach((v, i) => { g[(p.de + i) * Z.c + p.col] += o.g[0] * v / pega.length; })); }; return o; }
  const quadrado = (a, alvo) => { const o = new T(1, 1, null, [a]), n = alvo.length; let s = 0; for (let i = 0; i < n; i++) s += (a.d[i] - alvo[i]) ** 2 / n; o.d[0] = s; o.back = () => { const g = a.G(); for (let i = 0; i < n; i++) g[i] += o.g[0] * 2 * (a.d[i] - alvo[i]) / n; }; return o; };
  // cada linha vezes as colunas da sua própria tabela: as notas de cada ponto contra as fichas de máscara da mesma pergunta
  function cadaUm(X, H, B, nx, nh) { const c = X.c, o = new T(X.r, nh, null, [X, H]); const f = g => { for (let b = 0; b < B; b++) for (let i = 0; i < nx; i++) for (let m = 0; m < nh; m++) g((b * nx + i), m, (b * nh + m)); }; f((i, m, h) => { let s = 0; for (let t = 0; t < c; t++) s += X.d[i * c + t] * H.d[h * c + t]; o.d[i * nh + m] = s; }); o.back = () => { const gx = X.G(), gh = H.G(); f((i, m, h) => { const g = o.g[i * nh + m]; if (g) for (let t = 0; t < c; t++) { gx[i * c + t] += g * H.d[h * c + t]; gh[h * c + t] += g * X.d[i * c + t]; } }); }; return o; }

  const NM = 2, TIPOS = ['seu clique', 'isto não', 'canto 1', 'canto 2'];
  function sam(seed = 4, o = {}) {
    const d = o.d || 16, c = { d, H: 2, dh: d / 2, dff: 2 * d, ativ: 'gelu' }, cd = { d, H: 2, dh: d / 2, dff: 2 * d, ativ: 'relu', post: true, cruz: true }, k = criador(seed), rng = E.mulberry32(51), DU = 8;
    const net = { c, cd, GM, NM, We: k.mat(48, d, 0.12), P: k.mat(64, d, 0.15), enc: range(o.enc || 1).map(() => bloco(k, c)), lnf: ln(k, d), Et: k.mat(4, d, 0.4), Es: k.mat(1 + NM, d, 0.4), dec: range(2).map(() => bloco(k, cd)), volta: range(2).map(() => ({ p: atencaoDe(k, cd), ln: ln(k, d) })), fim: { p: atencaoDe(k, cd), ln: ln(k, d) }, Wu: k.mat(d, 4 * DU, 0.25), bu: k.vec(4 * DU, 0), H1: k.mat(d, d, 0.25), h1: k.vec(d, 0), H2: k.mat(d, DU, 0.25), h2: k.vec(DU, 0), I1: k.mat(d, d, 0.25), i1: k.vec(d, 0), I2: k.mat(d, NM, 0.2), i2: k.vec(NM, 0.5) };
    // posição por ondas sorteadas: a mesma conta serve ao lugar dos pedaços e ao lugar do clique
    const G = range(d / 2).map(() => [0, 1].map(() => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng()) * (o.esc || 0.5)));
    net.sorteio = G; net.onda = (x, y) => { const a = G.map(w => 2 * Math.PI * ((2 * x - 1) * w[0] + (2 * y - 1) * w[1])); return a.map(Math.sin).concat(a.map(Math.cos)); };
    const PI = range(64).map(p => net.onda((p % 8 + 0.5) / 8, ((p >> 3) + 0.5) / 8)); net.PI = PI;
    net.pedacos = g => C.pedacos(g, 4);
    net.le = gs => { const B = gs.length, r = { e: AG.matmul(AG.constant(gs.flatMap(net.pedacos)), net.We) }; r.p = AG.gather(net.P, range(B).flatMap(() => range(64))); r.x = AG.add(r.e, r.p); let x = r.x; r.bl = net.enc.map(b => { const q = roda(x, b, { gr: grupos(B, 64) }); x = q.out; return q; }); r.mem = norma(x, net.lnf); return r; };
    // toques: [{ x, y, t }] em fração da imagem. ps = [{ img, pts }]
    net.pergunta = (m, ps) => {
      const n = ps.length, r = { ps }, fi = [], on = [], gr = [], gi = [], base = 1 + NM; let at = 0;
      ps.forEach((p, b) => { const t = base + p.pts.length, q = range(t).map(i => at + i); gr.push({ q, k: q }); gi.push(range(64).map(i => b * 64 + i)); p.pts.forEach(u => { fi.push(u.t); on.push(net.onda(u.x, u.y)); }); at += t; });
      r.pts = AG.add(AG.gather(net.Et, fi), AG.constant(on)); const tudo = pilha([net.Es, r.pts]), ord = []; let u = 0; ps.forEach(p => { range(base).forEach(i => ord.push(i)); p.pts.forEach(() => ord.push(base + u++)); });
      const tk = r.tk = AG.gather(tudo, ord), pi = r.pi = AG.constant(ps.flatMap(() => PI)); let I = r.im0 = AG.gather(m.mem, ps.flatMap(p => range(64).map(i => p.img * 64 + i))), x = tk; const cgr = gr.map((g, b) => ({ q: g.q, k: gi[b] })), vgr = gr.map((g, b) => ({ q: gi[b], k: g.q }));
      r.dec = net.dec.map((b, l) => { const q = roda(x, b, { gr, pq: tk, mem: I, cgr, pm: pi }); x = q.out; const v = net.volta[l], a = atende(I, x, v.p, vgr, { pq: pi, pk: tk }), Y = norma(AG.add(I, a.out), v.ln); q.volta = { b: { c: cd, cruz: v.p }, gr: vgr, cgr: vgr, x: I, mid: I, nc: I, cheads: a.heads, cout: a.out, cmid: Y, mem: x }; I = Y; return q; });
      // depois dos dois blocos, as fichas olham a imagem mais uma vez (apêndice A do artigo: “the tokens attend once more to the image embedding”)
      const f = atende(x, I, net.fim.p, cgr, { pq: tk, pk: pi }); r.fim = { cheads: f.heads, cgr, cout: f.out, antes: x }; x = r.fim.out = norma(AG.add(x, f.out), net.fim.ln);
      r.tok = x; r.im = I; r.gr = gr; return Object.assign(r, desenha(x, I, gr, n));
    };
    // das fichas e da imagem para os recortes e as notas
    const desenha = (x, I, gr, n) => { const r = {}; r.up = gelu(arruma(AG.addBias(AG.matmul(I, net.Wu), net.bu), n * 256, DU));
      const ms = gr.flatMap(g => range(NM).map(j => g.q[1 + j])); r.hz = AG.addBias(AG.matmul(AG.gather(x, ms), net.H1), net.h1); r.hh = relu(r.hz); r.hip = AG.addBias(AG.matmul(r.hh, net.H2), net.h2); r.Z = cadaUm(r.up, r.hip, n, 256, NM);
      r.iz = relu(AG.addBias(AG.matmul(AG.gather(x, gr.map(g => g.q[0])), net.I1), net.i1)); r.iou = AG.addBias(AG.matmul(r.iz, net.I2), net.i2); return r;
    };
    // o que sairia se o decoder parasse no bloco l: a mesma saída, lida antes da hora
    net.previa = (r, l) => { const q = r.dec[l], u = desenha(q.out, q.volta.cmid, r.gr, 1); return { masc: range(NM).map(j => net.mascara(u, j)), nota: linha(u.iou, 0) }; };
    // a saída vem em 64 × 4 casinhas; `lugar` diz onde cada uma cai na grade de 16 × 16
    const lugar = range(256).map(i => { const p = i >> 2, q = i % 4; return ((p >> 3) * 2 + (q >> 1)) * 16 + (p % 8) * 2 + q % 2; }), solto = m => { const s = new Float64Array(256); lugar.forEach((l, i) => { s[i] = m[l]; }); return s; };
    net.mascara = (r, m, b = 0) => { const o = new Float64Array(256); lugar.forEach((l, i) => { o[l] = r.Z.d[(b * 256 + i) * NM + m]; }); return o; };
    net.ponto = (cn, i, rng) => { const L = []; cn.cob[i].forEach((v, p) => { if (v > 0.6) L.push(p); }); const p = L[Math.floor(rng() * L.length)] || 0; return { x: (p % 32 + 0.5) / 32, y: ((p >> 5) + 0.5) / 32, t: 0 }; };
    net.caixa = (cn, i, rng) => { const b = cn.rc.obj[i], [w, h] = C.medida(b.n, b.s), j = () => (rng ? (rng() - 0.5) * 0.06 : 0); return [{ x: b.x + j(), y: b.y + j(), t: 2 }, { x: b.x + w + j(), y: b.y + h + j(), t: 3 }]; };
    // um toque só é ambíguo (a figura? as duas?). Caixa, ou um segundo toque dizendo “aqui não”, desfaz a dúvida
    const sorte = (cn, img) => { const i = rng() < 0.5 ? 0 : 1, u = rng(), a = net.ponto(cn, i, rng); return u < 0.55 ? { img, pts: [a], alvo: solto(rng() < 0.6 ? cn.alvo[i] : cn.juntos) } : u < 0.75 ? { img, pts: [a, Object.assign(net.ponto(cn, 1 - i, rng), { t: 1 })], alvo: solto(cn.alvo[i]) } : { img, pts: net.caixa(cn, i, rng), alvo: solto(cn.alvo[i]) }; };
    treino(net, k.list, o.passos || 750, o.lr || 0.01, () => { const L = range(o.bi || 6).map(() => cenaSam(rng, o.figs)), m = net.le(L.map(l => l.g)), ps = L.flatMap((l, i) => range(o.bp || 2).map(() => sorte(l, i))), r = net.pergunta(m, ps);
      const pega = ps.map((p, b) => { const er = range(NM).map(j => umaMascara(r.Z.d, NM, b * 256, j, p.alvo).L); return { de: b * 256, col: er.indexOf(Math.min(...er)), alvo: p.alvo }; }), real = ps.flatMap((p, b) => range(NM).map(j => iouDe(range(256).map(i => r.Z.d[(b * 256 + i) * NM + j]), p.alvo)));
      return AG.add(erroMascara(r.Z, pega), quadrado(r.iou, real)); }, { corta: 1, wd: 1e-4 });
    net.usa = (g, pts, m) => { m = m || net.le([g]); const r = net.pergunta(m, [{ img: 0, pts }]); r.m = m; r.masc = range(NM).map(j => net.mascara(r, j)); r.nota = linha(r.iou, 0); r.melhor = argmax(r.nota); return r; };
    net.nota = (figs = FIGS, n = 60) => { const q = E.mulberry32(99), s = { ponto: 0, juntos: 0, caixa: 0, nao: 0 }; range(n).forEach(() => { const cn = cenaSam(q, figs), m = net.le([cn.g]), a = net.ponto(cn, 0, q), r = net.usa(cn.g, [a], m), b = net.usa(cn.g, net.caixa(cn, 0), m), e = net.usa(cn.g, [a, Object.assign(net.ponto(cn, 1, q), { t: 1 })], m); s.ponto += Math.max(...r.masc.map(z => iouDe(z, cn.alvo[0]))) / n; s.juntos += Math.max(...r.masc.map(z => iouDe(z, cn.juntos))) / n; s.caixa += iouDe(b.masc[b.melhor], cn.alvo[0]) / n; s.nao += iouDe(e.masc[e.melhor], cn.alvo[0]) / n; }); return s; };
    return net;
  }

  /* ===== 9. DiT (Peebles e Xie, 2022): um Transformer que tira ruído. Ele trabalha numa versão comprimida da imagem (a “latente”) ===== */
  const BD = [['gato', 'gato'], ['pinguim', 'pinguim'], ['tartaruga', 'tartaruga'], ['pato', 'pato']], LL = 8, CL = 4, SEMC = 4;
  const fotoDit = (k, rng) => { const n = BD[k][0], s = 0.74 + rng() * 0.08, [w, h] = C.medida(n, s); return C.faz({ f: ['parque', 'praia', 'neve'][Math.floor(rng() * 3)], v: 1, obj: [{ n, s, x: (1 - w) / 2 + (rng() - 0.5) * 0.08, y: 0.9 - h + (rng() - 0.5) * 0.06, vira: false }] }); };
  function dit(seed = 5, o = {}) {
    const d = o.d || 32, c = { d, H: 4, dh: d / 4, dff: 4 * d, ativ: 'gelu' }, k = criador(seed), rng = E.mulberry32(71), NT = 16, TM = 1000, PT = 4 * CL;
    // o compressor: cada quadradinho de 4 × 4 pontos (48 números) vira 4. No artigo é uma rede já treinada (VAE); aqui, as 4 direções que mais variam (PCA)
    const rp = E.mulberry32(3), am = range(320).map(i => fotoDit(i % 4, rp)), ped = am.flatMap(g => C.pedacos(g, 4)), mu = range(48).map(j => sum(ped.map(p => p[j])) / ped.length), pc = E.pca(ped.filter((_, i) => i % 17 === 0), CL).components, X0 = ped.map(p => pc.map(v => E.dot(v, p.map((x, j) => x - mu[j])))), dp = range(CL).map(q => Math.sqrt(sum(X0.map(x => x[q] ** 2)) / X0.length));
    { const m = Math.sqrt(sum(dp.map(v => v * v)) / CL); dp.fill(m); } // uma medida só para os quatro números
    const net = { c, NT, TM, PT, classes: BD.map(b => b[1]), pc, mu, dp, We: k.mat(PT, d, 0.2), bw: k.vec(d, 0), Y: k.mat(5, d, 0.1), T1: k.mat(32, d, 0.15), t1: k.vec(d, 0), T2: k.mat(d, d, 0.15), t2: k.vec(d, 0), blocks: range(o.L || 2).map(() => ({ c, att: atencaoDe(k, c), mlp: { W1: k.mat(d, c.dff, 0.7 / Math.sqrt(d)), b1: k.vec(c.dff, 0), W2: k.mat(c.dff, d, 0.7 / Math.sqrt(d)), b2: k.vec(d, 0) }, Wa: k.mat(d, 6 * d, 0), ba: k.vec(6 * d, 0) })), Wf: k.mat(d, 2 * d, 0), bf: k.vec(2 * d, 0), Ws: k.mat(d, PT, 0), bs: k.vec(PT, 0) };
    net.comprime = g => C.pedacos(g, 4).map(p => pc.map((v, q) => E.dot(v, p.map((x, j) => x - mu[j])) / dp[q])); // 64 casas de 4 números
    // a volta: outra tabela, ajustada nas mesmas 320 imagens, leva os 256 números da latente aos 3.072 da imagem (mínimos quadrados com um pequeno freio)
    // o que não se parece com imagem nenhuma (o ruído) não cabe nessa tabela: a sobra é aberta casa por casa, pelas mesmas 4 direções da ida
    const LZ = am.map(g => net.comprime(g).flat()), PX = am.map(g => g.flat(2)), media = M => { const m = new Float64Array(M[0].length); M.forEach(l => l.forEach((v, i) => { m[i] += v / M.length; })); return m; }, mz = media(LZ), mp = media(PX), Zc = LZ.map(l => l.map((v, i) => v - mz[i])), Dz = regride(Zc, PX.map((l, s) => l.map((v, i) => v - mp[i]).concat(Zc[s])), o.freio || 30);
    net.abre = z => { const v = z.flat().map((x, i) => x - mz[i]), out = new Float64Array(3072 + 256); out.set(mp); v.forEach((x, i) => { const l = Dz[i]; for (let j = 0; j < out.length; j++) out[j] += x * l[j]; }); for (let i = 0; i < 64; i++) for (let q = 0; q < CL; q++) { const s = (v[i * CL + q] - out[3072 + i * CL + q]) * dp[q] / 2; for (let j = 0; j < 48; j++) out[(((i >> 3) * 4 + Math.floor(j / 12)) * 32 + (i % 8) * 4 + Math.floor(j / 3) % 4) * 3 + j % 3] += s * pc[q][j]; } return range(32).map(y => range(32).map(x => range(3).map(t => Math.max(0, Math.min(1, out[(y * 32 + x) * 3 + t]))))); };
    // 2 × 2 casas da latente formam uma peça: 16 peças de 16 números
    const casa = range(NT).map(p => range(4).map(q => ((p >> 2) * 2 + (q >> 1)) * 8 + (p % 4) * 2 + q % 2)); net.pecas = z => casa.map(L => L.flatMap(i => z[i])); net.solta = P => { const z = new Array(64); casa.forEach((L, p) => L.forEach((i, q) => { z[i] = P[p].slice(q * CL, q * CL + CL); })); return z; };
    { const F = d / 4, s = range(4).map(i => range(F).flatMap(f => { const w = i / 10000 ** (f / F); return [Math.sin(w), Math.cos(w)]; })); net.P2 = range(NT).map(p => s[p >> 2].concat(s[p % 4])); }
    let ab = 1; net.ab = range(TM).map(t => (ab *= 1 - (1e-4 + (0.02 - 1e-4) * t / (TM - 1)))); // quanto da imagem ainda sobra no passo t
    const ondaT = t => { const v = range(16).map(f => t / 10000 ** (f / 16)); return v.map(Math.cos).concat(v.map(Math.sin)); }, vira = (x, g, b) => AG.add(N.mul(x, N.map(g, v => v + 1, () => 1)), b), um = AG.constant([new Array(d).fill(1)]), zero = AG.constant([new Array(d).fill(0)]), parte = (M, i) => fatia(M, i * d, d);
    net.corre = (zs, ts, ys) => {
      const B = zs.length, r = { p: AG.constant(zs.flatMap(net.pecas)) }; r.e = AG.addBias(AG.matmul(r.p, net.We), net.bw); r.pos = AG.constant(range(B).flatMap(() => net.P2)); let x = r.x = AG.add(r.e, r.pos);
      r.onda = AG.constant(ts.map(ondaT)); r.th = swish(AG.addBias(AG.matmul(r.onda, net.T1), net.t1)); r.t = AG.addBias(AG.matmul(r.th, net.T2), net.t2); r.y = AG.gather(net.Y, ys); r.c = AG.add(r.t, r.y); const cs = swish(r.c), li = range(B).flatMap(b => new Array(NT).fill(b)), gr = grupos(B, NT);
      r.bl = net.blocks.map(b => { const q = { b, gr, x }; q.ad = AG.addBias(AG.matmul(cs, b.Wa), b.ba); const [g1, b1, a1, g2, b2, a2] = range(6).map(i => AG.gather(parte(q.ad, i), li)); q.mod = [g1, b1, a1, g2, b2, a2]; q.l1 = AG.normRows(x, um, zero, 'layer'); q.n1 = vira(q.l1, g1, b1); const a = atende(q.n1, q.n1, b.att, gr, {}); q.heads = a.heads; q.cat = a.cat; q.bruta = a.out; q.att = N.mul(a.out, a1); x = q.mid = AG.add(x, q.att);
        q.l2 = AG.normRows(x, um, zero, 'layer'); q.n2 = vira(q.l2, g2, b2); q.densa = R.mlpDe(q.n2, b.mlp, 'gelu', q); q.mlp = N.mul(q.densa, a2); x = q.out = AG.add(x, q.mlp); return q; });
      const f = AG.addBias(AG.matmul(cs, net.Wf), net.bf); r.h = vira(AG.normRows(x, um, zero, 'layer'), AG.gather(parte(f, 0), li), AG.gather(parte(f, 1), li)); r.v = AG.addBias(AG.matmul(r.h, net.Ws), net.bs); return r;
    };
    net.ruido = q => range(64).map(() => range(CL).map(() => Math.sqrt(-2 * Math.log(1 - q())) * Math.cos(2 * Math.PI * q())));
    net.suja = (z, e, t) => { const a = Math.sqrt(net.ab[t]), b = Math.sqrt(1 - net.ab[t]); return z.map((l, i) => l.map((v, j) => a * v + b * e[i][j])); };
    // a rede prevê v = √ᾱ·ruído − √(1−ᾱ)·imagem: com v e a entrada, a conta devolve tanto o ruído quanto a imagem limpa
    net.alvo = (z, e, t) => { const a = Math.sqrt(net.ab[t]), b = Math.sqrt(1 - net.ab[t]); return z.map((l, i) => l.map((v, j) => a * e[i][j] - b * v)); };
    const BC = range(96).map(i => ({ y: i % 4, z: net.comprime(fotoDit(i % 4, rng)) })); net.banco = BC;
    const NB = o.B || 8; treino(net, k.list, o.passos || 1200, o.lr || 0.01, () => { const L = sorteia(rng, BC, NB), e = L.map(() => net.ruido(rng)), t = L.map(() => Math.floor(rng() * TM)), r = net.corre(L.map((l, i) => net.suja(l.z, e[i], t[i])), t, L.map(l => (rng() < 0.1 ? SEMC : l.y))); return R.quadrado(r.v, L.flatMap((l, i) => net.pecas(net.alvo(l.z, e[i], t[i]))).flat()); }, { corta: 1, wd: 1e-4, cos: true });
    // do ruído à imagem, em `n` passos (DDIM, sem sorteio no caminho); w é a força do pedido
    net.passo = (z, t, t2, y, w = 1) => { const so = w === 1, r = net.corre(so ? [z] : [z, z], so ? [t] : [t, t], so ? [y] : [y, SEMC]), P = r.v.toArray(), a = Math.sqrt(net.ab[t]), b = Math.sqrt(1 - net.ab[t]), a2 = t2 < 0 ? 1 : Math.sqrt(net.ab[t2]), b2 = t2 < 0 ? 0 : Math.sqrt(1 - net.ab[t2]), vc = net.solta(P.slice(0, NT)), vs = so ? null : net.solta(P.slice(NT)), v = so ? vc : vc.map((l, i) => l.map((x, j) => vs[i][j] + w * (x - vs[i][j]))), mapa = f => z.map((l, i) => l.map((x, j) => f(x, v[i][j]))), x0 = mapa((x, q) => a * x - b * q), eps = mapa((x, q) => b * x + a * q); return { r, v, x0, eps, z: x0.map((l, i) => l.map((x, j) => a2 * x + b2 * eps[i][j])) }; };
    net.tempos = n => range(n).map(i => Math.round((TM - 1) * (1 - i / n)));
    net.gera = (y, s, n = 20, w = 1.5) => { let z = net.ruido(E.mulberry32(s * 131 + 7)); const ts = net.tempos(n), F = []; ts.forEach((t, i) => { const p = net.passo(z, t, i + 1 < n ? ts[i + 1] : -1, y, w); F.push({ t, z, x0: p.x0, eps: p.eps }); z = p.z; }); return { F, z, g: net.abre(z) }; };
    // quem é o vizinho mais parecido no banco de imagens reais? Serve de juiz: a imagem gerada deve parecer com a classe pedida
    net.juiz = z => { let m = Infinity, y = 0; BC.forEach(b => { let s = 0; b.z.forEach((l, i) => l.forEach((v, j) => { s += (v - z[i][j]) ** 2; })); if (s < m) { m = s; y = b.y; } }); return { y, d: m / 256 }; };
    net.acerto = (n = 24, w = 1.5) => range(n).filter(i => net.juiz(net.gera(i % 4, 500 + i, 20, w).z).y === i % 4).length / n;
    return net;
  }
  // mínimos quadrados: a tabela D que melhor faz X·D ≈ Y, por Cholesky
  function regride(X, Y, freio) {
    const n = X[0].length, m = Y[0].length, A = range(n).map(() => new Float64Array(n)), D = range(n).map(() => new Float64Array(m));
    X.forEach((x, s) => { for (let i = 0; i < n; i++) { const v = x[i], a = A[i], d = D[i], y = Y[s]; for (let j = 0; j <= i; j++) a[j] += v * x[j]; for (let j = 0; j < m; j++) d[j] += v * y[j]; } }); for (let i = 0; i < n; i++) A[i][i] += freio;
    for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let s = A[i][j]; for (let k = 0; k < j; k++) s -= A[i][k] * A[j][k]; A[i][j] = i === j ? Math.sqrt(s) : s / A[j][j]; }
    for (let i = 0; i < n; i++) { for (let k = 0; k < i; k++) { const l = A[i][k]; for (let j = 0; j < m; j++) D[i][j] -= l * D[k][j]; } for (let j = 0; j < m; j++) D[i][j] /= A[i][i]; }
    for (let i = n - 1; i >= 0; i--) { for (let k = i + 1; k < n; k++) { const l = A[k][i]; for (let j = 0; j < m; j++) D[i][j] -= l * D[k][j]; } for (let j = 0; j < m; j++) D[i][j] /= A[i][i]; } return D;
  }
  // algumas colunas de uma tabela
  function fatia(a, de, n) { const o = new T(a.r, n, null, [a]); for (let i = 0; i < a.r; i++) for (let j = 0; j < n; j++) o.d[i * n + j] = a.d[i * a.c + de + j]; o.back = () => { if (!a.req) return; const G = a.G(); for (let i = 0; i < a.r; i++) for (let j = 0; j < n; j++) G[i * a.c + de + j] += o.g[i * n + j]; }; return o; }

  /* ===== 10. Whisper (Radford et al., 2022): encoder que ouve, decoder que escreve ===== */
  // voz de robô por fórmula: cada som é um conjunto de ressonâncias da boca (F1, F2, F3), com ou sem cordas vocais, mais um chiado
  const TX = 8000, HOP = 160, JAN = 256, QD = 80, MEL = 24, NA = TX * QD * HOP / TX;
  // som: [F1, F2, F3, voz, chiado, tom do chiado, duração em ms]
  const SOM = { a: [750, 1300, 2500, 1, 0, 0, 95], e: [420, 2050, 2700, 0.9, 0, 0, 85], i: [280, 2300, 3000, 0.85, 0, 0, 80], o: [470, 880, 2500, 0.95, 0, 0, 85], u: [310, 720, 2300, 0.8, 0, 0, 75], w: [320, 760, 2300, 0.7, 0, 0, 40], j: [290, 2200, 2900, 0.7, 0, 0, 45], m: [270, 1000, 2200, 0.35, 0, 0, 60], n: [270, 1650, 2600, 0.35, 0, 0, 55], l: [360, 1250, 2750, 0.5, 0, 0, 50], r: [400, 1400, 2400, 0.25, 0, 0, 28], h: [500, 1200, 2400, 0, 0.35, 1200, 70], s: [300, 1700, 2600, 0, 0.6, 3600, 85], x: [300, 1700, 2600, 0, 0.7, 2500, 85], v: [280, 1200, 2300, 0.25, 0.22, 3000, 55], _: [300, 1500, 2500, 0, 0, 0, 32], p: [300, 900, 2300, 0, 0.5, 800, 16], t: [300, 1700, 2600, 0, 0.7, 3300, 18], k: [300, 1500, 2300, 0, 0.6, 1800, 20], b: [220, 900, 2200, 0.16, 0, 0, 45], g: [220, 1500, 2300, 0.16, 0, 0, 45] };
  const FALA = { o: 'u', a: 'a', gato: 'ga_tu', cachorro: 'ka_xohu', 'pássaro': '_pasaru', menina: 'menina', vaca: 'va_ka', viu: 'viw', seguiu: 'segiw', bebeu: 'bebew', leite: 'lej_txi', 'água': 'agwa' };
  // frase → som. voz: altura (Hz), pressa (1 = normal), começo (s)
  function fala(palavras, o = {}) {
    const f0 = o.f0 || 130, pr = o.pressa || 1, q = E.mulberry32(o.s || 1), y = new Float32Array(NA), L = [], onde = []; let t = o.de == null ? 0.06 : o.de;
    palavras.forEach(w => { const a = t; for (const c of FALA[w]) { const s = SOM[c], d = s[6] / 1000 / pr; L.push({ s, a: t, b: t + d }); t += d; } onde.push([a, t]); t += 0.012 / pr; });
    const fim = Math.min(NA, Math.ceil(t * TX)), R3 = [0, 1, 2].map(() => [0, 0]), rn = [0, 0], cur = L.length ? L[0].s.slice(0, 6) : null; cur[3] = cur[4] = 0; let fase = 0, k = 0, ant = 0;
    const co = (f, bw) => { const r = Math.exp(-Math.PI * bw / TX); return [2 * r * Math.cos(2 * Math.PI * f / TX), -r * r, (1 - r) * Math.sqrt(1 + r * r - 2 * r * Math.cos(4 * Math.PI * f / TX))]; }; let c3 = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], cn = [0, 0, 0];
    for (let i = Math.floor(L[0].a * TX); i < fim; i++) { const T0 = i / TX; while (k < L.length - 1 && T0 >= L[k].b) k++; const alvo = T0 < L[k].b ? L[k].s : [cur[0], cur[1], cur[2], 0, 0, cur[5]];
      for (let j = 0; j < 6; j++) cur[j] += (alvo[j] - cur[j]) * (j < 3 ? 0.011 : j === 5 ? 0.2 : 0.02); // a boca não pula de um som ao outro: desliza
      if (i % 16 === 0) { c3 = [co(cur[0], 90), co(cur[1], 110), co(cur[2], 160)]; cn = co(Math.max(300, cur[5]), 500); }
      const f = f0 * (1.12 - 0.22 * T0 / (fim / TX)) * (1 + 0.015 * Math.sin(2 * Math.PI * 5 * T0)); fase += f / TX; let p = 0; if (fase >= 1) { fase -= 1; p = 1; } const g = ant * 0.86 + p; ant = g; const ru = q() * 2 - 1; let v = 0;
      [1, 0.55, 0.3].forEach((am, j) => { const u = c3[j][2] * (g * cur[3] * 3 + ru * 0.02 * cur[3]) + c3[j][0] * R3[j][0] + c3[j][1] * R3[j][1]; R3[j][1] = R3[j][0]; R3[j][0] = u; v += am * u; }); const u = cn[2] * ru * cur[4] * 2 + cn[0] * rn[0] + cn[1] * rn[1]; rn[1] = rn[0]; rn[0] = u; y[i] = v + u; }
    let mx = 1e-6; for (const v of y) mx = Math.max(mx, Math.abs(v)); for (let i = 0; i < NA; i++) y[i] = y[i] / mx * 0.7 + (o.ruido ? (q() * 2 - 1) * o.ruido : 0); y.onde = onde; y.fim = t; return y;
  }
  // Fourier rápida, com n potência de 2
  function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } } for (let l = 2; l <= n; l <<= 1) { const h = l >> 1; for (let k = 0; k < h; k++) { const c = Math.cos(-2 * Math.PI * k / l), s = Math.sin(-2 * Math.PI * k / l); for (let i = k; i < n; i += l) { const a = re[i + h] * c - im[i + h] * s, b = re[i + h] * s + im[i + h] * c; re[i + h] = re[i] - a; im[i + h] = im[i] - b; re[i] += a; im[i] += b; } } } }
  // cada faixa do ouvido: um triângulo na escala mel, que separa bem os graves e junta os agudos
  const mel = f => 2595 * Math.log10(1 + f / 700), hz = m => 700 * (10 ** (m / 2595) - 1), PT0 = range(MEL + 2).map(i => hz(mel(80) + (mel(3900) - mel(80)) * i / (MEL + 1))), FAIXAS = range(MEL).map(b => range(JAN / 2 + 1).map(i => { const f = i * TX / JAN, [a, c, z] = [PT0[b], PT0[b + 1], PT0[b + 2]]; return Math.max(0, Math.min((f - a) / (c - a), (z - f) / (z - c))); })), FN = FAIXAS.map(l => l.map((v, i) => [i, v]).filter(q => q[1] > 0)), HAN = range(JAN).map(i => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / JAN));
  // som → espectrograma: um quadro a cada 20 ms, 24 faixas, em logaritmo
  function espectro(y) { const M = range(QD).map(q => { const re = new Float64Array(JAN), im = new Float64Array(JAN); for (let i = 0; i < JAN; i++) re[i] = (y[q * HOP + i - (JAN - HOP) / 2] || 0) * HAN[i]; fft(re, im); return FN.map(L => { let s = 0; L.forEach(([i, v]) => { s += v * (re[i] * re[i] + im[i] * im[i]); }); return Math.log10(Math.max(1e-10, s)); }); }), mx = Math.max(...M.flat()); return M.map(l => l.map(v => (Math.max(v, mx - 5) - mx) / 2.5 + 1)); }

  const FRASES = N.allPairs().filter(s => s[1] === 0 && !s[4]).map(s => N.pair(s)), TAREFA = ['<transcrever>', '<traduzir>'];
  function whisper(seed = 6, o = {}) {
    const d = o.d || 24, c = { d, H: 2, dh: d / 2, dff: 2 * d, ativ: 'gelu' }, k = criador(seed), rng = E.mulberry32(81), V = ['<fim>', '<início>', '<pt>'].concat(TAREFA, [...new Set(FRASES.flatMap(p => p.pt.concat(p.en)))]), ID = Object.fromEntries(V.map((w, i) => [w, i])), NQ = QD / 2, TM = 10;
    const net = { c, V, ID, NQ, C1: k.mat(3 * MEL, d, 0.12), b1: k.vec(d, 0), C2: k.mat(3 * d, d, 0.12), b2: k.vec(d, 0), P: R.senoides(NQ, d), enc: range(o.enc || 1).map(() => bloco(k, c)), lne: ln(k, d), E: k.mat(V.length, d, 0.2), Pd: k.mat(TM, d, 0.1), dec: range(o.dec || 1).map(() => bloco(k, Object.assign({ cruz: true }, c))), lnd: ln(k, d) };
    // três quadros vizinhos lado a lado, de `passo` em `passo`
    const viz = (B, n, passo) => range(B).flatMap(b => range(n / passo).map(i => [-1, 0, 1].map(z => { const q = i * passo + z; return q < 0 || q >= n ? B * n : b * n + q; })));
    net.ouve = Ms => { const B = Ms.length, r = { mel: AG.constant(Ms.flat().concat([new Array(MEL).fill(-1)])) }; r.j1 = R.cola(r.mel, viz(B, QD, 1)); r.z1 = AG.addBias(AG.matmul(r.j1, net.C1), net.b1); r.c1 = gelu(r.z1); r.j2 = R.cola(pilha([r.c1, AG.constant([new Array(d).fill(0)])]), viz(B, QD, 2)); r.z2 = AG.addBias(AG.matmul(r.j2, net.C2), net.b2); r.c2 = gelu(r.z2); r.p = AG.gather(net.P, range(B).flatMap(() => range(NQ))); let x = r.x = AG.add(r.c2, r.p); r.gr = grupos(B, NQ); r.bl = net.enc.map(b => { const q = roda(x, b, { gr: r.gr }); x = q.out; return q; }); r.mem = norma(x, net.lne); return r; };
    net.escreve = (seqs, e, qual) => { const L = lote(seqs), r = { e: AG.gather(net.E, L.ids), p: AG.gather(net.Pd, L.pos) }; let x = r.x = AG.add(r.e, r.p); const cgr = L.gr.map((g, i) => ({ q: g.q, k: e.gr[qual ? qual[i] : i].k })); r.bl = net.dec.map(b => { const q = roda(x, b, { gr: L.gr, causal: true, mem: e.mem, cgr }); x = q.out; return q; }); r.h = norma(x, net.lnd); r.logits = AG.matmulBT(r.h, net.E); return r; };
    const q0 = E.mulberry32(14), mix = FRASES.map(p => [q0(), p]).sort((a, b) => a[0] - b[0]).map(x => x[1]); net.teste = mix.slice(0, 8); net.base = mix.slice(8);
    const voz = q => ({ f0: 95 + q() * 130, pressa: 1 + q() * 0.3, de: 0.02 + q() * 0.1, s: 1 + Math.floor(q() * 1e6), ruido: 0.002 + q() * 0.01 }), alvo = (p, t) => (t ? p.en : p.pt).map(w => ID[w]).concat(0), ini = t => [1, 2, 3 + t];
    net.voz = voz; const rb = E.mulberry32(15), banco = o.banco || range(5 * net.base.length).map(i => { const p = net.base[i % net.base.length]; return { p, M: espectro(fala(p.pt, voz(rb))) }; });
    treino(net, k.list, o.passos || 450, o.lr || 0.006, () => { const L = sorteia(rng, banco, 6), e = net.ouve(L.map(l => l.M.map(f => f.map(v => v + (rng() - 0.5) * 0.15)))), S = L.flatMap((l, i) => [0, 1].map(t => ({ i, y: alvo(l.p, t), t }))), r = net.escreve(S.map(s => ini(s.t).concat(s.y.slice(0, -1))), e, S.map(s => s.i)); const li = [], y = []; let at = 0; S.forEach(s => { s.y.forEach((v, j) => { li.push(at + 2 + j); y.push(v); }); at += 2 + s.y.length; }); return AG.crossEntropy(AG.gather(r.logits, li), y); }, { corta: 1, wd: 1e-3 });
    // ouve um som e escreve até o <fim>; t: 0 transcreve, 1 traduz
    net.usa = (y, t = 0) => { const M = espectro(y), e = net.ouve([M]), s = ini(t), passos = []; while (s.length < TM) { const r = net.escreve([s], e), p = soft(linha(r.logits, s.length - 1)), j = argmax(p); passos.push({ p, j }); if (j === 0) break; s.push(j); } const dd = net.escreve([s], e); return { M, e, d: dd, ids: s, nomes: s.map(i => V[i]), passos, texto: s.slice(3).map(i => V[i]) }; };
    net.acerto = (t = 0, L = net.teste, vezes = 3, ruido) => { const q = E.mulberry32(123); let ok = 0, n = 0; L.forEach(p => range(vezes).forEach(() => { const v = voz(q); if (ruido != null) v.ruido = ruido; ok += +(net.usa(fala(p.pt, v), t).texto.join(' ') === (t ? p.en : p.pt).join(' ')); n++; })); return ok / n; };
    return net;
  }

  /* ===== 11. LLaVA (Liu et al., 2023): um modelo de imagem já pronto, um modelo de texto já pronto, e uma tabela no meio ===== */
  const ETAPAS = [['a torre da imagem', 'CLIP: imagem e legenda'], ['o modelo de texto', 'só frases, nenhuma imagem'], ['a ponte', 'o resto fica congelado'], ['a ponte e o texto', 'perguntas sobre imagens']];
  function llava(seed = 8, o = {}) {
    const olho = R.clip(o.sc || 6), d = o.d || 24, c = { d, H: 2, dh: d / 2, dff: 2 * d, rms: true, ativ: 'swiglu' }, k = criador(seed), rng = E.mulberry32(91), NV = 16, NC = R.NC;
    const bichos = R.CF.map(f => f[1]), lug = q => [R.CC[q][1], R.CC[q][0]], PERG = [['que', 'bicho', 'é', '?'], ['onde', 'ele', 'está', '?'], ['descreva', 'a', 'imagem', '.']].concat(bichos.map(b => ['tem', 'um', b, '?']));
    const resp = (p, i) => (i === 0 ? ['é', 'um', bichos[p[0]]] : i === 1 ? lug(p[1]) : i === 2 ? ['um', bichos[p[0]]].concat(lug(p[1])) : ['é', 'um', bichos[p[0]], ',', 'então', i - 3 === p[0] ? 'sim' : 'não']), V = ['<fim>', 'não', 'sim', ',', 'então'].concat([...new Set(PERG.flat().concat(R.CC.flatMap((_, q) => lug(q))))]), ID = Object.fromEntries(V.map((w, i) => [w, i]));
    const net = { olho, c, V, ID, NV, PERG, resp, W: k.mat(olho.c.d, d, 0.2), E: k.mat(V.length, d, 0.3), blocks: range(o.L || 2).map(() => bloco(k, c)), lnf: { g: k.vec(d, 1) }, Wu: k.mat(d, V.length, 0.2) }, ponte = k.list.filter(p => p.t === net.W), txt = k.list.filter(p => p.t !== net.W);
    // o que a torre da imagem entrega: um vetor por pedaço, sem o [CLS]. Ela não aprende mais nada aqui
    net.olha = gs => { const I = olho.imagens(gs), x = I.bl[I.bl.length - 1].out; return { I, v: AG.constant(gs.flatMap((_, b) => range(NV).map(i => linha(x, b * 17 + 1 + i)))) }; };
    // seqs: [{ img (posição no lote) ou null, ids }]. Os pedaços projetados entram na fila como se fossem palavras
    net.corre = (seqs, vis) => { const com = seqs.some(s => s.img != null), r = {}; r.pj = com ? AG.matmul(vis, net.W) : null; const nv = com ? vis.r : 0, ids = seqs.flatMap(s => s.ids); r.te = AG.gather(net.E, ids); const tudo = com ? pilha([r.pj, r.te]) : r.te, ord = [], pos = [], gr = []; let at = 0, u = 0;
      seqs.forEach(s => { const L = (s.img != null ? range(NV).map(i => s.img * NV + i) : []).concat(s.ids.map(() => nv + u++)); L.forEach((x, i) => { ord.push(x); pos.push(i); }); const g = L.map((_, i) => at + i); gr.push({ q: g, k: g }); at += L.length; }); r.gr = gr; r.pos = pos; let x = r.x = AG.gather(tudo, ord);
      r.bl = net.blocks.map(b => { const q = roda(x, b, { gr, causal: true, pos }); x = q.out; return q; }); r.h = AG.normRows(x, net.lnf.g, null, 'rms'); r.logits = AG.matmul(r.h, net.Wu); return r; };
    const cod = L => L.map(w => ID[w]), par = () => { const p = olho.pares[Math.floor(rng() * olho.pares.length)], i = rng() < 0.45 ? 3 + (rng() < 0.45 ? p[0] : Math.floor(rng() * 4)) : Math.floor(rng() * 3); return { p, i }; };
    const erro = (r, S) => { const li = [], y = []; S.forEach((s, b) => { const g = r.gr[b].q, n = g.length - s.a.length; s.a.concat(0).forEach((v, j) => { li.push(g[n - 1 + j]); y.push(v); }); }); return AG.crossEntropy(AG.gather(r.logits, li), y); };
    // fase 2: a descrição em palavras fica no lugar da imagem (é assim que o modelo de texto aprende a conversar sem nunca ver nada)
    const soTexto = () => { const S = range(16).map(() => { const p = R.CF.length && [Math.floor(rng() * 4), Math.floor(rng() * NC)], i = par().i, a = cod(resp(p, i)); return { img: null, a, ids: cod(resp(p, 2)).concat(cod(PERG[i]), a) }; }); return erro(net.corre(S), S); };
    const comImagem = () => { const Q = range(o.bi || 4).map(par), v = net.olha(Q.map(q => R.figura(q.p[0], q.p[1], rng))).v, S = Q.flatMap((q, n) => [0, rng() < 0.5 ? 1 : 2, 3 + q.p[0], 3 + (q.p[0] + 1 + Math.floor(rng() * 3)) % 4].map(i => { const a = cod(resp(q.p, i)); return { img: n, a, ids: cod(PERG[i]).concat(a) }; })); return erro(net.corre(S, v), S); };
    const FS = o.fases || [500, 300, 150, 400], ini = FS.map((_, i) => sum(FS.slice(0, i))), steps = sum(FS), fase = net.fase = s => { let f = 0; while (f < 3 && s >= ini[f + 1]) f++; return f; }, OP = [null, [txt, soTexto, 0.01], [ponte, comImagem, 0.02], [k.list, comImagem, 0.005]], marcas = new Set(FS.flatMap((n, i) => [0, 0.2, 0.5].map(f => Math.round(ini[i] + f * n)))); net.fases = FS; net.ini = ini;
    net.vetor = () => { const a = olho.vetor(), w = new Float32Array(a.length + sum(k.list.map(p => p.t.d.length))); w.set(a); let at = a.length; k.list.forEach(p => { w.set(p.t.d, at); at += p.t.d.length; }); return w; };
    net.poe = w => { const n = olho.nParams; olho.poe(w.subarray(0, n)); let at = n; k.list.forEach(p => { p.t.d.set(w.subarray(at, at + p.t.d.length)); at += p.t.d.length; }); return net; };
    net.nParams = olho.nParams + sum(k.list.map(p => p.t.d.length)); net.nTexto = sum(txt.map(p => p.t.d.length)); net.nPonte = net.W.d.length; net.filme = []; net.perdas = []; let opt = null, fa = 0; const t = net.trainer = { k: 0, steps, losses: net.perdas, done: false };
    t.step = () => { if (marcas.has(t.k)) net.filme.push({ step: t.k, w: net.vetor() }); const f = fase(t.k); if (!f) { olho.trainer.step(); net.perdas.push(olho.perdas[olho.perdas.length - 1]); } else { const [L, conta, lr] = OP[f]; if (f !== fa) { opt = new AG.Optimizer(L, { kind: 'adamw', lr, wd: 1e-3 }); fa = f; } k.list.forEach(p => { p.t.g = null; }); const e = conta(); AG.backward(e); opt.o.lr = lr * Math.min(1, (t.k - ini[f] + 1) / 15) * (1 - 0.9 * (t.k - ini[f]) / FS[f]); opt.step(); net.perdas.push(e.d[0]); } t.k++; t.done = t.k >= steps; if (t.done) net.filme.push({ step: steps, w: net.vetor() }); };
    t.all = () => { while (!t.done) t.step(); return net; };
    // responde a uma pergunta sobre a imagem, palavra por palavra. v: o que a torre viu (ou null, sem imagem); q: palavras da pergunta
    net.responde = (v, q, max = 7) => { const ids = cod(q), n0 = ids.length, passos = []; for (let i = 0; i < max; i++) { const r = net.corre([{ img: v ? 0 : null, ids }], v), p = soft(linha(r.logits, r.logits.r - 1)), j = argmax(p); passos.push({ p, j }); if (!j) break; ids.push(j); } const r = net.corre([{ img: v ? 0 : null, ids }], v); r.ids = ids; r.passos = passos; r.n0 = n0; r.base = v ? NV : 0; r.texto = ids.slice(n0).map(i => V[i]); r.nomes = (v ? range(NV).map(i => 'p' + (i + 1)) : []).concat(ids.map(i => V[i])); return r; };
    net.acerto = (so = olho.pares, n = 3) => { const q = E.mulberry32(78), ok = [0, 0, 0, 0]; let t2 = 0; so.forEach(p => range(n).forEach(() => { const v = net.olha([R.figura(p[0], p[1], q)]).v; [0, 1, 2, 3 + Math.floor(q() * 4)].forEach((i, z) => { ok[z] += +(net.responde(v, PERG[i]).texto.join(' ') === resp(p, i).join(' ')); }); t2++; })); return ok.map(x => x / t2); };
    return net;
  }

  Object.assign(R, { ETAPAS, llava, TX, HOP, JAN, QD, MEL, PT0, FAIXAS, SOM, FALA, FRASES, fala, espectro, whisper, BD, fotoDit, dit, fatia, FIGS, NOVAS, cenaSam, cenaDe, iouDe, erroMascara, quadrado, cadaUm, arruma, TIPOS, sam });
  return R;
});
