/* Transformer 3D — as redes dos outros tipos de Transformer: BERT, Transformer original (2017), Mixtral, ViT, Swin, DETR e CLIP.
   Cada uma segue a receita do próprio artigo (onde fica a norma, que posição usa, que ativação), em miniatura, e treina no navegador.
   Todas usam o mesmo bloco (roda) e devolvem um registro com cada conta do caminho, que as telas desenham. Sem DOM: testado em tests/redes.js. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'), require('./autograd.js'), require('./model.js'), require('./nets.js'), require('./cenas.js'));
  else root.TPR = factory(root.TPE, root.TPAG, root.TPM, root.TPN, root.TPC);
})(typeof self !== 'undefined' ? self : this, function (E, AG, M, N, C) {
  'use strict';
  const T = AG.Tensor, range = n => [...Array(n).keys()], sum = a => a.reduce((s, v) => s + v, 0);

  /* ================= operações ================= */
  // Atenção de vários grupos numa conta só. Um grupo é {q, k}: as linhas que perguntam e as que respondem. Uma frase, uma janela do Swin
  // ou a ponte entre decoder e encoder são todos grupos. m = o que é proibido olhar; b = qual viés relativo somar a cada nota.
  function atencao(Q, K, V, gr, o = {}) {
    const k = Q.c, m = V.c, sc = 1 / Math.sqrt(k), B = o.vies, out = new T(Q.r, m, null, B ? [Q, K, V, B] : [Q, K, V]); out.S = []; out.A = [];
    gr.forEach(g => {
      const nq = g.q.length, nk = g.k.length, S = new Float64Array(nq * nk), A = new Float64Array(nq * nk);
      for (let i = 0; i < nq; i++) {
        const qi = g.q[i] * k; let mx = -Infinity, z = 0;
        for (let j = 0; j < nk; j++) { const p = i * nk + j; if ((o.causal && j > i) || (g.m && g.m[p])) { S[p] = -Infinity; continue; } let v = 0; const kj = g.k[j] * k; for (let t = 0; t < k; t++) v += Q.d[qi + t] * K.d[kj + t]; v *= sc; if (B) v += B.d[g.b[p]]; S[p] = v; if (v > mx) mx = v; }
        for (let j = 0; j < nk; j++) z += A[i * nk + j] = S[i * nk + j] === -Infinity ? 0 : Math.exp(S[i * nk + j] - mx);
        for (let j = 0; j < nk; j++) { const a = (A[i * nk + j] /= z); if (a) for (let t = 0, oi = g.q[i] * m, vj = g.k[j] * m; t < m; t++) out.d[oi + t] += a * V.d[vj + t]; }
      }
      out.S.push(S); out.A.push(A);
    });
    out.back = () => {
      const gq = Q.G(), gk = K.G(), gv = V.G(), gb = B ? B.G() : null, G = out.g;
      gr.forEach((g, n) => { const A = out.A[n], nq = g.q.length, nk = g.k.length, e = new Float64Array(nk);
        for (let i = 0; i < nq; i++) { let mean = 0; const oi = g.q[i] * m, qi = g.q[i] * k;
          for (let j = 0; j < nk; j++) { const a = A[i * nk + j]; if (!a) { e[j] = 0; continue; } let v = 0; for (let t = 0, vj = g.k[j] * m; t < m; t++) { v += G[oi + t] * V.d[vj + t]; gv[vj + t] += a * G[oi + t]; } e[j] = v; mean += v * a; }
          for (let j = 0; j < nk; j++) { const a = A[i * nk + j]; if (!a) continue; const w0 = a * (e[j] - mean), w = w0 * sc, kj = g.k[j] * k; if (gb) gb[g.b[i * nk + j]] += w0; for (let t = 0; t < k; t++) { gq[qi + t] += w * K.d[kj + t]; gk[kj + t] += w * Q.d[qi + t]; } } } });
    };
    return out;
  }
  const mat = (d, r, c, at = 0) => range(r).map(i => Array.from(d.subarray(at + i * c, at + (i + 1) * c)));
  // gira cada par de coordenadas conforme a posição da palavra na frase (RoPE), com posições dadas
  function rope(a, pos) {
    const o = new T(a.r, a.c, null, [a]), roda = (s, d, sn) => { for (let i = 0; i < a.r; i++) for (let p = 0; p < a.c / 2; p++) { const w = pos[i] * N.freq(p, a.c), c = Math.cos(w), n = Math.sin(w) * sn, q = i * a.c + 2 * p, x = s[q], y = s[q + 1]; d[q] += x * c - y * n; d[q + 1] += x * n + y * c; } };
    roda(a.d, o.d, 1); o.back = () => { if (a.req) roda(o.g, a.G(), -1); }; return o;
  }
  // empilha matrizes, uma embaixo da outra
  function pilha(L) { const c = L[0].c, o = new T(sum(L.map(t => t.r)), c, null, L); let at = 0; const of = L.map(t => { const v = at; o.d.set(t.d, at); at += t.d.length; return v; }); o.back = () => L.forEach((t, n) => { if (t.req) { const g = t.G(); for (let i = 0; i < g.length; i++) g[i] += o.g[of[n] + i]; } }); return o; }
  // média das linhas de cada grupo
  function media(a, gr) { const o = new T(gr.length, a.c, null, [a]); gr.forEach((g, n) => g.forEach(i => { for (let t = 0; t < a.c; t++) o.d[n * a.c + t] += a.d[i * a.c + t] / g.length; })); o.back = () => { if (!a.req) return; const G = a.G(); gr.forEach((g, n) => g.forEach(i => { for (let t = 0; t < a.c; t++) G[i * a.c + t] += o.g[n * a.c + t] / g.length; })); }; return o; }
  // cada grupo de g linhas vira uma linha só, com os números lado a lado (é a "fusão de pedaços" do Swin)
  function cola(a, gr) { const n = gr[0].length, c = a.c, o = new T(gr.length, n * c, null, [a]); const cada = f => gr.forEach((g, i) => g.forEach((r, q) => { for (let t = 0; t < c; t++) f(i * n * c + q * c + t, r * c + t); })); cada((x, y) => { o.d[x] = a.d[y]; }); o.back = () => { if (a.req) { const G = a.G(); cada((x, y) => { G[y] += o.g[x]; }); } }; return o; }
  // deixa cada linha com comprimento 1 (só a direção importa)
  function unit(a) { const o = new T(a.r, a.c, null, [a]), L = []; for (let i = 0; i < a.r; i++) { let s = 0; for (let t = 0; t < a.c; t++) s += a.d[i * a.c + t] ** 2; L.push(Math.sqrt(s) + 1e-9); for (let t = 0; t < a.c; t++) o.d[i * a.c + t] = a.d[i * a.c + t] / L[i]; }
    o.back = () => { if (!a.req) return; const G = a.G(); for (let i = 0; i < a.r; i++) { let p = 0; for (let t = 0; t < a.c; t++) p += o.g[i * a.c + t] * o.d[i * a.c + t]; for (let t = 0; t < a.c; t++) G[i * a.c + t] += (o.g[i * a.c + t] - p * o.d[i * a.c + t]) / L[i]; } }; return o; }
  const deitada = a => { const o = new T(a.c, a.r, null, [a]); for (let i = 0; i < a.r; i++) for (let j = 0; j < a.c; j++) o.d[j * a.r + i] = a.d[i * a.c + j]; o.back = () => { if (a.req) { const G = a.G(); for (let i = 0; i < a.r; i++) for (let j = 0; j < a.c; j++) G[i * a.c + j] += o.g[j * a.r + i]; } }; return o; };
  const vezes = (a, s) => { const o = new T(a.r, a.c, null, [a, s]); for (let i = 0; i < o.d.length; i++) o.d[i] = a.d[i] * s.d[0]; o.back = () => { const g = a.req && a.G(), h = s.G(); for (let i = 0; i < o.d.length; i++) { if (g) g[i] += o.g[i] * s.d[0]; h[0] += o.g[i] * a.d[i]; } }; return o; };
  // erro com pesos por linha (o DETR dá menos peso às consultas vazias)
  function ce(z, y, w) { const n = z.r, V = z.c, W = w || y.map(() => 1), tot = sum(W), P = new Float64Array(n * V), o = new T(1, 1, null, [z]); let L = 0; for (let i = 0; i < n; i++) { const p = E.softmax(Array.from(z.d.subarray(i * V, (i + 1) * V))).probs; P.set(p, i * V); L -= W[i] * Math.log(Math.max(1e-300, p[y[i]])); } o.d[0] = L / tot; o.probs = P;
    o.back = () => { const g = z.G(); for (let i = 0; i < n; i++) for (let j = 0; j < V; j++) g[i * V + j] += o.g[0] * W[i] / tot * (P[i * V + j] - (j === y[i] ? 1 : 0)); }; return o; }
  const relu = a => N.map(a, x => (x > 0 ? x : 0), x => (x > 0 ? 1 : 0)), sig = x => 1 / (1 + Math.exp(-x)), sigm = a => N.map(a, sig, x => { const s = sig(x); return s * (1 - s); });
  const gelu = a => AG.act(a, 'gelu'), swish = a => N.map(a, N.swish, x => { const s = sig(x); return s + x * s * (1 - s); });
  const senoides = (n, d) => AG.constant(E.sinusoidal(n, d));

  /* ================= parâmetros e bloco ================= */
  function criador(seed) { const rng = E.mulberry32(seed), list = [];
    return { rng, list, mat: (r, c, s) => { const t = AG.param(E.randMatrix(r, c, rng, s)); list.push({ t, decay: true }); return t; }, vec: (c, v = 0) => { const t = AG.param([new Array(c).fill(v)]); list.push({ t, decay: false }); return t; } }; }
  // c: d, H, dh, dff · post (norma depois da soma) · rms · ativ (relu, gelu, swiglu) · esp (quantos especialistas) · cruz · vies (tamanho da tabela)
  function bloco(k, c) {
    const { d, H, dh, dff } = c, q = 0.7 / Math.sqrt(d), ln = () => ({ g: k.vec(d, 1), b: c.rms ? null : k.vec(d, 0) });
    const at = () => ({ heads: range(H).map(() => ({ Wq: k.mat(d, dh, q), Wk: k.mat(d, dh, q), Wv: k.mat(d, dh, q), vies: c.vies ? k.vec(c.vies, 0) : null })), Wo: k.mat(H * dh, d, q), bo: c.rms ? null : k.vec(d, 0) });
    const mlp = () => (c.ativ === 'swiglu' ? { W1: k.mat(d, dff, q), Wg: k.mat(d, dff, q), W2: k.mat(dff, d, q) } : { W1: k.mat(d, dff, q), b1: k.vec(dff, 0), W2: k.mat(dff, d, q), b2: k.vec(d, 0) });
    const b = { c, ln1: ln(), att: at() }; if (c.cruz) { b.lnc = ln(); b.cruz = at(); }
    b.ln2 = ln(); if (c.esp) { b.esp = range(c.esp).map(mlp); b.Wr = k.mat(d, c.esp, q); } else b.mlp = mlp(); return b;
  }
  const mais = (a, b) => (b ? AG.addBias(a, b) : a);
  // o: gr (grupos), causal, pos (RoPE) · cgr, mem (atenção cruzada) · pq, pk, pm (posições somadas só em Q e K, como no DETR)
  function atende(xq, xkv, p, gr, o) {
    const q = o.pq ? AG.add(xq, o.pq) : xq, k = o.pk ? AG.add(xkv, o.pk) : xkv, heads = p.heads.map(h => { let Q = AG.matmul(q, h.Wq), K = AG.matmul(k, h.Wk); if (o.pos) { Q = rope(Q, o.pos); K = rope(K, o.pos); } const V = AG.matmul(xkv, h.Wv), O = atencao(Q, K, V, gr, { causal: o.causal, vies: h.vies }); return { Q, K, V, O }; });
    const cat = AG.concatCols(heads.map(h => h.O)); return { heads, cat, out: mais(AG.matmul(cat, p.Wo), p.bo) };
  }
  function mlpDe(y, p, ativ, r) { const z = mais(AG.matmul(y, p.W1), p.b1); let h; if (ativ === 'swiglu') { const g = AG.matmul(y, p.Wg); h = N.mul(swish(z), g); if (r) r.portao = g; } else h = ativ === 'relu' ? relu(z) : gelu(z); if (r) { r.z = z; r.hid = h; } return mais(AG.matmul(h, p.W2), p.b2); }
  function roda(x, b, o) {
    const c = b.c, n = (y, l) => AG.normRows(y, l.g, l.b, c.rms ? 'rms' : 'layer'), pre = (y, l) => (c.post ? y : n(y, l)), pos = (y, l) => (c.post ? n(y, l) : y), r = { b, gr: o.gr, x };
    r.n1 = pre(x, b.ln1); const a = atende(r.n1, r.n1, b.att, o.gr, { causal: o.causal, pos: o.pos, pq: o.pq, pk: o.pq }); r.heads = a.heads; r.cat = a.cat; r.att = a.out; x = r.mid = pos(AG.add(x, a.out), b.ln1);
    if (b.cruz) { r.nc = pre(x, b.lnc); const u = atende(r.nc, o.mem, b.cruz, o.cgr, { pq: o.pq, pk: o.pm }); r.cheads = u.heads; r.cgr = o.cgr; r.cout = u.out; x = r.cmid = pos(AG.add(x, u.out), b.lnc); }
    r.n2 = pre(x, b.ln2);
    if (b.esp) { r.notas = AG.matmul(r.n2, b.Wr); if (o.fora) r.notas = AG.add(r.notas, AG.constant(range(x.r).map(() => range(c.esp).map(e => (o.fora.has(e) ? -1e9 : 0))))); r.R = N.topkSoftmax(r.notas, 2); r.saidas = b.esp.map(p => mlpDe(r.n2, p, c.ativ)); r.mlp = r.saidas.map((s, e) => N.rowScale(s, r.R, e)).reduce(AG.add); }
    else r.mlp = mlpDe(r.n2, b.mlp, c.ativ, r);
    r.out = pos(AG.add(x, r.mlp), b.ln2); return r;
  }
  // matriz de atenção do grupo g, cabeça h
  const A = (r, h, g = 0, cruz) => { const hd = (cruz ? r.cheads : r.heads)[h], G = (cruz ? r.cgr : r.gr)[g]; return mat(hd.O.A[g], G.q.length, G.k.length); };
  const Smat = (r, h, g = 0, cruz) => { const hd = (cruz ? r.cheads : r.heads)[h], G = (cruz ? r.cgr : r.gr)[g]; return mat(hd.O.S[g], G.q.length, G.k.length); };
  const mediaA = (r, g = 0, cruz) => { const L = (cruz ? r.cheads : r.heads).map((_, h) => A(r, h, g, cruz)); return L[0].map((row, i) => row.map((_, j) => sum(L.map(a => a[i][j])) / L.length)); };
  const arr = t => t.toArray(), soft = v => E.softmax(Array.from(v)).probs, argmax = N.argmax, linha = (t, i) => Array.from(t.d.subarray(i * t.c, (i + 1) * t.c));

  /* ================= treino ================= */
  // o filme guarda os pesos em alguns momentos; `poe` coloca um retrato de volta na rede (as telas usam uma segunda rede para isso)
  function treino(net, list, steps, lr, loss, o = {}) {
    const opt = new AG.Optimizer(list, { kind: 'adamw', lr, wd: o.wd == null ? 0.01 : o.wd, beta2: o.b2 || 0.999 }), marcas = new Set([0, 0.01, 0.025, 0.05, 0.08, 0.12, 0.17, 0.23, 0.3, 0.4, 0.5, 0.62, 0.75, 0.88].map(f => Math.round(f * steps)));
    net.vetor = () => { const w = new Float32Array(sum(list.map(p => p.t.d.length))); let at = 0; list.forEach(p => { w.set(p.t.d, at); at += p.t.d.length; }); return w; };
    net.poe = w => { let at = 0; list.forEach(p => { p.t.d.set(w.subarray(at, at + p.t.d.length)); at += p.t.d.length; }); return net; };
    net.nParams = sum(list.map(p => p.t.d.length)); net.filme = []; net.perdas = [];
    const t = { k: 0, steps, losses: net.perdas, done: false };
    t.step = () => { if (marcas.has(t.k)) net.filme.push({ step: t.k, w: net.vetor() }); opt.zeroGrad(); const L = loss(t.k); AG.backward(L); const f = t.k / steps; opt.o.lr = lr * Math.min(1, (t.k + 1) / (o.aquece || 20)) * (o.cos ? 0.05 + 0.95 * 0.5 * (1 + Math.cos(Math.PI * f)) : 1 - 0.95 * f);
      if (o.corta) { let s = 0; list.forEach(p => { if (p.t.g) for (const g of p.t.g) s += g * g; }); s = Math.sqrt(s); if (s > o.corta) list.forEach(p => { if (p.t.g) for (let i = 0; i < p.t.g.length; i++) p.t.g[i] *= o.corta / s; }); }
      opt.step(); t.losses.push(L.d[0]); t.k++; t.done = t.k >= steps; if (t.done) net.filme.push({ step: steps, w: net.vetor() }); };
    t.all = () => { while (!t.done) t.step(); return net; }; net.trainer = t; return net;
  }
  const sorteia = (rng, a, n) => range(n).map(() => a[Math.floor(rng() * a.length)]);
  // junta frases num lote: índices, posições e onde cada uma começa
  function lote(seqs) { const ids = [], pos = [], gr = []; seqs.forEach(s => { const at = ids.length; s.forEach((v, i) => { ids.push(v); pos.push(i); }); const g = s.map((_, i) => at + i); gr.push({ q: g, k: g }); }); return { ids, pos, gr }; }
  const grupos = (n, t) => range(n).map(b => { const g = range(t).map(i => b * t + i); return { q: g, k: g }; });

  /* ===== 1. BERT (Devlin et al., 2018): só encoder, post-LN, GELU, posição aprendida ===== */
  function bert(seed = 3) {
    const V0 = M.SIZES.medio.V, CLS = V0, SEP = V0 + 1, MASK = V0 + 2, V = V0 + 3, c = { d: 16, H: 2, dh: 8, dff: 32, post: true, ativ: 'gelu' }, TM = 11, k = criador(seed), rng = E.mulberry32(21);
    const net = { c, V, CLS, SEP, MASK, TM, E: k.mat(V, c.d, 0.3), P: k.mat(TM, c.d, 0.1), ln0: { g: k.vec(c.d, 1), b: k.vec(c.d, 0) }, blocks: range(2).map(() => bloco(k, c)), bout: k.vec(V, 0) };
    net.nome = i => (i < V0 ? M.VOCAB[i] : ['[CLS]', '[SEP]', '[MASK]'][i - V0]);
    net.corre = seqs => { const L = lote(seqs), e = AG.gather(net.E, L.ids), p = AG.gather(net.P, L.pos), soma = AG.add(e, p); let x = AG.normRows(soma, net.ln0.g, net.ln0.b, 'layer'); const r = { e, p, soma, x, bl: [] }; net.blocks.forEach(b => { const q = roda(x, b, { gr: L.gr }); r.bl.push(q); x = q.out; }); r.h = x; return r; };
    net.notas = (h, linhas) => AG.addBias(AG.matmulBT(AG.gather(h, linhas), net.E), net.bout);
    const S = M.treino('medio').map(p => [CLS].concat(p.x, p.y[p.y.length - 1], SEP));
    // receita do artigo: 15% das palavras; destas, 80% viram [MASK], 10% outra palavra qualquer, 10% ficam como estão
    net.tapa = (s, q) => { const x = s.slice(), at = []; const poss = range(s.length - 2).map(i => i + 1); let n = Math.max(1, Math.round(poss.length * 0.15)); while (n--) { const i = poss.splice(Math.floor(q() * poss.length), 1)[0], u = q(); at.push(i); x[i] = u < 0.8 ? MASK : u < 0.9 ? 1 + Math.floor(q() * (V0 - 1)) : s[i]; } return { x, at }; };
    treino(net, k.list, 800, 0.012, () => { const b = sorteia(rng, S, 16).map(s => ({ s, t: net.tapa(s, rng) })), r = net.corre(b.map(q => q.t.x)), li = [], y = []; let at = 0; b.forEach(q => { q.t.at.forEach(i => { li.push(at + i); y.push(q.s[i]); }); at += q.s.length; }); return AG.crossEntropy(net.notas(r.h, li), y); });
    // palavras: vetor de palavras; tapadas: posições escondidas
    net.le = (palavras, tapadas = []) => { const ids = [CLS].concat(palavras.map(w => M.ID[w] || 0), SEP), x = ids.map((v, i) => (tapadas.includes(i - 1) ? MASK : v)), r = net.corre([x]); r.ids = x; r.nomes = x.map(net.nome); r.probs = i => soft(net.notas(r.h, [i + 1]).d); return r; };
    // lente: a aposta para a palavra i se o modelo parasse em cada ponto do caminho
    net.lente = (r, i) => [['entrada', r.x], ['depois do bloco 1', r.bl[0].out], ['depois do bloco 2', r.bl[1].out]].map(([nome, t]) => ({ nome, probs: soft(net.notas(t, [i + 1]).d) }));
    return net;
  }

  /* ===== 2. Transformer original (Vaswani et al., 2017): encoder e decoder, post-LN, ReLU, senoides ===== */
  function original(seed = 5) {
    const c = { d: 16, H: 2, dh: 8, dff: 32, post: true, ativ: 'relu' }, k = criador(seed), PT = N.PT, EN = N.EN, TM = 9, raiz = Math.sqrt(c.d), rng = E.mulberry32(12);
    const net = { c, PT, EN, TM, Es: k.mat(PT.V.length, c.d, 0.18), Et: k.mat(EN.V.length, c.d, 0.18), P: senoides(24, c.d), enc: [bloco(k, c)], dec: [bloco(k, Object.assign({ cruz: true }, c))] };
    const emb = (Em, L) => { const e = AG.scale(AG.gather(Em, L.ids), raiz), p = AG.gather(net.P, L.pos); return { e, p, x: AG.add(e, p) }; };
    net.codifica = src => { const L = lote(src), m = emb(net.Es, L); let x = m.x; const bl = net.enc.map(b => { const r = roda(x, b, { gr: L.gr }); x = r.out; return r; }); return Object.assign(m, { bl, mem: x, gr: L.gr }); };
    net.decodifica = (tgt, e) => { const L = lote(tgt), m = emb(net.Et, L); let x = m.x; const cgr = L.gr.map((g, i) => ({ q: g.q, k: e.gr[i].k })), bl = net.dec.map(b => { const r = roda(x, b, { gr: L.gr, causal: true, mem: e.mem, cgr }); x = r.out; return r; }); return Object.assign(m, { bl, h: x, logits: AG.matmulBT(x, net.Et) }); };
    const all = N.allPairs(), q = E.mulberry32(11), mix = all.map(s => [q(), s]).sort((a, b) => a[0] - b[0]).map(x => x[1]); net.teste = mix.slice(0, 60); net.base = mix.slice(60);
    const ids = s => { const p = N.pair(s), t = p.en.map(w => EN.ID[w]); return { src: p.pt.map(w => PT.ID[w]), inp: [0].concat(t), out: t.concat(1) }; };
    treino(net, k.list, 420, 0.012, () => { const b = sorteia(rng, net.base, 12).map(ids), e = net.codifica(b.map(s => s.src)); return AG.crossEntropy(net.decodifica(b.map(s => s.inp), e).logits, b.flatMap(s => s.out)); });
    net.traduz = pt => { const e = net.codifica([pt.map(w => PT.ID[w])]), out = [0], passos = []; while (out.length < TM) { const r = net.decodifica([out], e), p = soft(linha(r.logits, out.length - 1)), j = argmax(p); passos.push({ p, j }); if (j === 1) break; out.push(j); } const d = net.decodifica([out], e); return { e, d, out, passos, en: out.slice(1).map(j => EN.V[j]), entrada: ['<início>'].concat(out.slice(1).map(j => EN.V[j])) }; };
    // com a resposta certa na entrada (teacher forcing), como no treino
    net.ensina = s => { const b = ids(s), e = net.codifica([b.src]), d = net.decodifica([b.inp], e); return { e, d, certo: b.out, probs: b.out.map((_, i) => soft(linha(d.logits, i))) }; };
    net.acerto = (n = 60) => net.teste.slice(0, n).filter(s => { const p = N.pair(s); return net.traduz(p.pt).en.join(' ') === p.en.join(' '); }).length / n;
    return net;
  }

  /* ===== 3. Mixtral (Jiang et al., 2024): só decoder, RMSNorm, RoPE, 8 especialistas SwiGLU com 2 ativos ===== */
  // α · N · Σ f·P: f é a parte das palavras que cada especialista recebeu (contada, sem gradiente) e P, a chance média que o roteador dá a ele.
  // No artigo cada palavra vai para 1 especialista; aqui vai para 2, e f conta as duas idas (divididas por 2, para somar 1).
  function equilibrio(z, alfa) { const n = z.r, N8 = z.c, P = range(n).map(i => soft(linha(z, i))), f = new Array(N8).fill(0); P.forEach(p => range(N8).sort((a, b) => p[b] - p[a]).slice(0, 2).forEach(e => { f[e] += 0.5 / n; })); const m = f.map((_, e) => sum(P.map(p => p[e])) / n), o = new T(1, 1, null, [z]); o.d[0] = alfa * N8 * sum(f.map((v, e) => v * m[e]));
    o.back = () => { const g = z.G(); P.forEach((p, i) => { const s = sum(f.map((v, e) => v * p[e])); p.forEach((v, e) => { g[i * N8 + e] += o.g[0] * alfa * N8 / n * v * (f[e] - s); }); }); }; return o; }
  // três assuntos no mesmo modelo, para ver o que o roteador faz com eles
  const CONTA = range(10).map(String);
  // o.alfa: força da perda que equilibra a carga (Switch Transformer, 2021, seção 2.2, equações 4 a 6)
  function mixtral(seed = 4, o = {}) {
    const c = { d: 16, H: 2, dh: 8, dff: 8, rms: true, ativ: 'swiglu', esp: 8 }, k = criador(seed), rng = E.mulberry32(8), all = N.allPairs().map(N.pair), V = ['<fim>', '<início>'].concat([...new Set(all.flatMap(p => p.pt.concat(p.en)))], CONTA, ['+', '=']), ID = Object.fromEntries(V.map((w, i) => [w, i]));
    const contas = []; range(10).forEach(a => range(10 - a).forEach(b => contas.push([String(a), '+', String(b), '=', String(a + b)])));
    const net = { c, V, ID, assuntos: [all.map(p => p.pt), all.map(p => p.en), contas], E: k.mat(V.length, c.d, 0.3), blocks: [bloco(k, c)], lnf: { g: k.vec(c.d, 1) }, Wu: k.mat(c.d, V.length, 0.2) };
    net.corre = (seqs, o = {}) => { const L = lote(seqs), e = AG.gather(net.E, L.ids); let x = e; const bl = net.blocks.map(b => { const r = roda(x, b, { gr: L.gr, causal: true, pos: L.pos, fora: o.fora }); x = r.out; return r; }), h = AG.normRows(x, net.lnf.g, null, 'rms'); return { e, bl, h, logits: AG.matmul(h, net.Wu) }; };
    treino(net, k.list, 500, 0.012, () => { const b = [0, 1, 2, 2].flatMap(a => sorteia(rng, net.assuntos[a], 5)).map(w => w.map(x => ID[x])), r = net.corre(b.map(s => [1].concat(s))); const L = AG.crossEntropy(r.logits, b.flatMap(s => s.concat(0))); return o.alfa ? AG.add(L, equilibrio(r.bl[0].notas, o.alfa)) : L; });
    net.le = (w, o) => { const ids = [1].concat(w.map(x => ID[x])), r = net.corre([ids], o); r.nomes = ids.map(i => V[i]); r.probs = i => soft(linha(r.logits, i)); r.rota = arr(r.bl[0].R); return r; };
    // fila de cada especialista num lote de n frases por assunto: quantas palavras o escolheram entre os 2, sem olhar o peso
    net.carga = (n = 12) => { const q = E.mulberry32(17), u = new Array(c.esp).fill(0); net.assuntos.forEach(S => sorteia(q, S, n).forEach(w => net.le(w).rota.slice(1).forEach(r => r.forEach((v, e) => { if (v > 0) u[e]++; })))); return u; };
    // quanto trabalho cada especialista recebe de cada assunto
    net.uso = () => net.assuntos.map(S => { const q = E.mulberry32(5), u = new Array(c.esp).fill(0); let n = 0; sorteia(q, S, 40).forEach(w => { net.le(w).rota.slice(1).forEach(r => { r.forEach((v, e) => { u[e] += v; }); n++; }); }); return u.map(v => v / n); });
    net.escreve = (w, max = 9, o) => { w = w.slice(); const de = w.length; while (w.length < max) { const r = net.le(w, o), j = argmax(r.probs(w.length)); if (j < 2) break; w.push(V[j]); } return { w, de }; };
    net.contas = contas; net.acerto = o => contas.filter(x => argmax(net.le(x.slice(0, 4), o).probs(4)) === ID[x[4]]).length / contas.length;
    return net;
  }

  /* ===== 4. ViT (Dosovitskiy et al., 2020): encoder, pre-LN, GELU, [CLS] e posição aprendida ===== */
  const BICHOS = [['gato', 'gato'], ['coelho', 'coelho'], ['elefante', 'elefante'], ['tartaruga', 'tartaruga']], TERRAS = ['parque', 'praia', 'neve', 'deserto'], fotoVit = (k, rng) => C.uma(BICHOS[k][0], TERRAS, rng);
  function vit(seed = 9) {
    const c = { d: 16, H: 2, dh: 8, dff: 32, ativ: 'gelu' }, k = criador(seed), rng = E.mulberry32(31), NP = 16, n = NP + 1;
    const net = { c, classes: BICHOS.map(b => b[1]), We: k.mat(192, c.d, 0.06), cls: k.mat(1, c.d, 0.3), P: k.mat(n, c.d, 0.2), blocks: range(2).map(() => bloco(k, c)), lnf: { g: k.vec(c.d, 1), b: k.vec(c.d, 0) }, Wc: k.mat(c.d, 4, 0.2), bc: k.vec(4, 0) };
    net.pedacos = g => C.pedacos(g, 8);
    net.corre = (gs, o = {}) => { const B = gs.length, pe = AG.matmul(AG.constant(gs.flatMap(net.pedacos)), net.We), all = pilha([net.cls, pe]), e = AG.gather(all, range(B).flatMap(b => [0].concat(range(NP).map(i => 1 + b * NP + i)))), p = AG.gather(net.P, range(B).flatMap(() => range(n))); let x = o.semPos ? e : AG.add(e, p); const r = { e, p, x, bl: [] };
      let gr = grupos(B, n); if (o.fora) gr = gr.map(g => { const q = g.k.filter((_, i) => !o.fora.has(i - 1)); return { q: g.q, k: q }; });
      net.blocks.forEach(b => { const q = roda(x, b, { gr }); r.bl.push(q); x = q.out; }); r.h = AG.normRows(x, net.lnf.g, net.lnf.b, 'layer'); r.logits = AG.addBias(AG.matmul(AG.gather(r.h, range(B).map(b => b * n)), net.Wc), net.bc); return r; };
    treino(net, k.list, 400, 0.008, () => { const g = range(8).map(i => fotoVit(i % 4, rng)); return AG.crossEntropy(net.corre(g).logits, g.map((_, i) => i % 4)); });
    net.ve = (g, o) => { const r = net.corre([g], o); r.probs = soft(r.logits.d); return r; };
    // lente: a saída aplicada ao [CLS] de cada ponto do caminho. O último ponto é a própria resposta
    net.lente = r => [['entrada', r.x]].concat(r.bl.flatMap((b, i) => [[`bloco ${i + 1} · atenção`, b.mid], [`bloco ${i + 1} · rede densa`, b.out]])).map(([nome, t]) => ({ nome, probs: soft(AG.addBias(AG.matmul(AG.normRows(AG.gather(t, [0]), net.lnf.g, net.lnf.b, 'layer'), net.Wc), net.bc).d) }));
    // para onde o [CLS] olha, seguindo a atenção por todos os blocos (attention rollout: Abnar e Zuidema, 2020)
    net.trilha = r => { let R = E.zeros(n, n).map((x, i) => x.map((_, j) => +(i === j))); r.bl.forEach(b => { const a = mediaA(b).map((x, i) => x.map((v, j) => 0.5 * v + 0.5 * (i === j))); R = E.matmul(a, R); }); const v = R[0].slice(1), s = sum(v); return v.map(x => x / s); };
    net.acerto = (m = 200, o) => { const q = E.mulberry32(77); let ok = 0; for (let i = 0; i < m; i++) if (argmax(net.ve(fotoVit(i % 4, q), o).probs) === i % 4) ok++; return ok / m; };
    return net;
  }

  /* ===== 5. Swin (Liu et al., 2021): janelas, janelas deslocadas e fusão de pedaços ===== */
  const CARROS = [['carro', 'carro'], ['onibus', 'ônibus'], ['aviao', 'avião'], ['barco', 'barco']], CHAOS = ['cidade', 'parque', 'praia', 'neve'], fotoSwin = (k, rng) => C.uma(CARROS[k][0], CHAOS, rng, { min: 0.45, max: 0.72 });
  // janelas de lado w numa grade n×n. Deslocada: a grade gira s casas (o que sai de um lado entra no outro) e a máscara separa quem não era vizinho
  function janelas(n, w, s, base = 0) {
    const out = []; for (let Y = 0; Y < n; Y += w) for (let X = 0; X < n; X += w) { const q = [], reg = []; for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const a = (Y + y + s) % n, b = (X + x + s) % n; q.push(base + a * n + b); reg.push((Y + y + s >= n ? 2 : 0) + (X + x + s >= n ? 1 : 0)); }
      const N2 = w * w, m = s ? new Uint8Array(N2 * N2) : null, b = new Int32Array(N2 * N2); for (let i = 0; i < N2; i++) for (let j = 0; j < N2; j++) { if (m) m[i * N2 + j] = +(reg[i] !== reg[j]); b[i * N2 + j] = ((i / w | 0) - (j / w | 0) + w - 1) * (2 * w - 1) + (i % w) - (j % w) + w - 1; } out.push({ q, k: q, m, b, reg }); } return out;
  }
  function swin(seed = 7) {
    const k = criador(seed), rng = E.mulberry32(41), W = 4, viesN = (2 * W - 1) ** 2, c1 = { d: 8, H: 2, dh: 4, dff: 16, ativ: 'gelu', vies: viesN }, c2 = { d: 16, H: 4, dh: 4, dff: 32, ativ: 'gelu', vies: viesN };
    const net = { W, c1, c2, classes: CARROS.map(b => b[1]), We: k.mat(48, 8, 0.12), ln0: { g: k.vec(8, 1), b: k.vec(8, 0) }, est1: [bloco(k, c1), bloco(k, c1)], lnm: { g: k.vec(32, 1), b: k.vec(32, 0) }, Wm: k.mat(32, 16, 0.18), est2: [bloco(k, c2)], lnf: { g: k.vec(16, 1), b: k.vec(16, 0) }, Wc: k.mat(16, 4, 0.2), bc: k.vec(4, 0) };
    net.pedacos = g => C.pedacos(g, 4);
    net.corre = (gs, o = {}) => { const B = gs.length, b = range(B), r = { e: AG.normRows(AG.matmul(AG.constant(gs.flatMap(net.pedacos)), net.We), net.ln0.g, net.ln0.b, 'layer') }; let x = r.e;
      r.b1 = roda(x, net.est1[0], { gr: b.flatMap(i => janelas(8, W, 0, i * 64)) }); r.b2 = roda(r.b1.out, net.est1[1], { gr: b.flatMap(i => janelas(8, W, o.semDesloca ? 0 : W / 2, i * 64)) });
      const q = b.flatMap(i => range(16).map(p => { const y = (p >> 2) * 2, x0 = (p % 4) * 2, at = (a, z) => i * 64 + a * 8 + z; return [at(y, x0), at(y + 1, x0), at(y, x0 + 1), at(y + 1, x0 + 1)]; }));
      r.cola = cola(r.b2.out, q); r.colaN = AG.normRows(r.cola, net.lnm.g, net.lnm.b, 'layer'); r.fus = AG.matmul(r.colaN, net.Wm); r.b3 = roda(r.fus, net.est2[0], { gr: b.flatMap(i => janelas(4, W, 0, i * 16)) });
      r.h = AG.normRows(r.b3.out, net.lnf.g, net.lnf.b, 'layer'); r.media = media(r.h, b.map(i => range(16).map(p => i * 16 + p))); r.logits = AG.addBias(AG.matmul(r.media, net.Wc), net.bc); return r; };
    treino(net, k.list, 330, 0.012, () => { const g = range(8).map(i => fotoSwin(i % 4, rng)); return AG.crossEntropy(net.corre(g).logits, g.map((_, i) => i % 4)); });
    net.ve = (g, o) => { const r = net.corre([g], o); r.probs = soft(r.logits.d); return r; };
    net.acerto = (m = 200, o) => { const q = E.mulberry32(77); let ok = 0; for (let i = 0; i < m; i++) if (argmax(net.ve(fotoSwin(i % 4, q), o).probs) === i % 4) ok++; return ok / m; };
    return net;
  }

  /* ===== 6. DETR (Carion et al., 2020): CNN + encoder + decoder com consultas, casamento húngaro ===== */
  const OBJ = ['cachorro', 'bola', 'carro'], VAZIO = 3, PATIO = 'parque';
  // um objeto da cena: classe, canto de cima à esquerda e tamanho (lado maior), tudo em fração da imagem. A caixa é [centro x, centro y, largura, altura]
  function objeto(c, x, y, s, vira) { const [w, h] = C.medida(OBJ[c], s); return { c, n: OBJ[c], x, y, s, vira: !!vira, caixa: [x + w / 2, y + h / 2, w, h] }; }
  function cena(rng, n) { // 1 ou 2 objetos que não se tocam. A bola pode estar no ar; cachorro e carro ficam no chão
    const obj = []; let tent = 0; n = n || 1 + Math.floor(rng() * 2);
    while (obj.length < n && tent++ < 60) { const c = Math.floor(rng() * 3), s = 0.34 + rng() * 0.2, [w, h] = C.medida(OBJ[c], s), o = objeto(c, rng() * (1 - w), OBJ[c] === 'bola' ? 0.02 + rng() * (0.96 - h) : 0.62 + rng() * 0.35 - h, s, rng() < 0.5), B = o.caixa; if (obj.some(({ caixa: q }) => Math.abs(q[0] - B[0]) < (q[2] + B[2]) / 2 + 0.05 && Math.abs(q[1] - B[1]) < (q[3] + B[3]) / 2 + 0.05)) continue; obj.push(o); }
    const rc = { f: PATIO, v: Math.floor(rng() * C.VAR), obj }; return { g: C.faz(rc), obj, rc };
  }
  const cantos = ([x, y, w, h]) => [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
  function giou(a, b) { const [ax, ay, aX, aY] = cantos(a), [bx, by, bX, bY] = cantos(b), iw = Math.max(0, Math.min(aX, bX) - Math.max(ax, bx)), ih = Math.max(0, Math.min(aY, bY) - Math.max(ay, by)), I = iw * ih, U = a[2] * a[3] + b[2] * b[3] - I, C = (Math.max(aX, bX) - Math.min(ax, bx)) * (Math.max(aY, bY) - Math.min(ay, by)); return { iou: I / U, giou: I / U - (C - U) / C }; }
  // casamento de menor custo entre objetos (linhas) e consultas (colunas), n ≤ m: algoritmo húngaro
  function hungaro(C) {
    const n = C.length, m = n ? C[0].length : 0, u = new Array(n + 1).fill(0), v = new Array(m + 1).fill(0), p = new Array(m + 1).fill(0), way = new Array(m + 1).fill(0);
    for (let i = 1; i <= n; i++) { p[0] = i; let j0 = 0; const mn = new Array(m + 1).fill(Infinity), us = new Array(m + 1).fill(false); do { us[j0] = true; const i0 = p[j0]; let dl = Infinity, j1 = 0; for (let j = 1; j <= m; j++) if (!us[j]) { const c = C[i0 - 1][j - 1] - u[i0] - v[j]; if (c < mn[j]) { mn[j] = c; way[j] = j0; } if (mn[j] < dl) { dl = mn[j]; j1 = j; } } for (let j = 0; j <= m; j++) if (us[j]) { u[p[j]] += dl; v[j] -= dl; } else mn[j] -= dl; j0 = j1; } while (p[j0]); do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0); }
    const out = new Array(n); for (let j = 1; j <= m; j++) if (p[j]) out[p[j] - 1] = j - 1; return out;
  }
  // custo do artigo: −p(classe) + 5·distância L1 − 2·GIoU
  const custo = (probs, cx, obj) => obj.map(o => probs.map((p, j) => { const l1 = sum(cx[j].map((v, t) => Math.abs(v - o.caixa[t]))); return -p[o.c] + 5 * l1 - 2 * giou(cx[j], o.caixa).giou; }));
  // erro das caixas casadas: 5·L1 + 2·(1 − GIoU). A inclinação do GIoU sai por diferenças: são só 4 números por caixa
  function erroCaixa(b, li, alvo, div) { const o = new T(1, 1, null, [b]), f = (v, t) => 5 * sum(v.map((x, i) => Math.abs(x - t[i]))) + 2 * (1 - giou(v, t).giou); let L = 0; li.forEach((l, i) => { L += f(linha(b, l), alvo[i]); }); o.d[0] = L / div; o.back = () => { const g = b.G(); li.forEach((l, i) => { const v = linha(b, l); for (let t = 0; t < 4; t++) { const a = v.slice(), z = v.slice(); a[t] += 1e-5; z[t] -= 1e-5; g[l * 4 + t] += o.g[0] * (f(a, alvo[i]) - f(z, alvo[i])) / 2e-5 / div; } }); }; return o; }
  function detr(seed = 2) {
    const c = { d: 16, H: 4, dh: 4, dff: 32, post: true, ativ: 'relu' }, NQ = 4, k = criador(seed), rng = E.mulberry32(51), ND = 2;
    const net = { c, NQ, classes: OBJ.concat('nada'), C1: k.mat(48, 24, 0.12), b1: k.vec(24, 0), C2: k.mat(96, c.d, 0.2), b2: k.vec(c.d, 0), enc: [bloco(k, c)], dec: range(ND).map(() => bloco(k, Object.assign({ cruz: true }, c))), Qe: k.mat(NQ, c.d, 0.5), lnd: { g: k.vec(c.d, 1), b: k.vec(c.d, 0) }, Wc: k.mat(c.d, 4, 0.2), bc: k.vec(4, 0), Wb1: k.mat(c.d, c.d, 0.2), bb1: k.vec(c.d, 0), Wb2: k.mat(c.d, 4, 0.2), bb2: k.vec(4, 0) };
    // posição fixa 2D: metade das coordenadas conta a linha, metade a coluna
    { const F = c.d / 4, s = range(4).map(i => range(F).flatMap(f => { const w = (i + 0.5) / 4 * Math.PI * (f + 1); return [Math.sin(w), Math.cos(w)]; })); net.P2 = range(16).map(p => s[p >> 2].concat(s[p % 4])); }
    const peq = range(16).map(p => { const y = (p >> 2) * 2, x = (p % 4) * 2; return [y * 8 + x, y * 8 + x + 1, (y + 1) * 8 + x, (y + 1) * 8 + x + 1]; });
    net.pedacos = g => C.pedacos(g, 4);
    net.corre = gs => { const B = gs.length, r = { c1: relu(AG.addBias(AG.matmul(AG.constant(gs.flatMap(net.pedacos)), net.C1), net.b1)) }; r.feat = AG.addBias(AG.matmul(cola(r.c1, range(B).flatMap(b => peq.map(q => q.map(i => i + b * 64)))), net.C2), net.b2);
      const pm = AG.constant(range(B).flatMap(() => net.P2)), gr = grupos(B, 16), gq = grupos(B, NQ), cgr = gq.map((g, i) => ({ q: g.q, k: gr[i].k })), pq = AG.gather(net.Qe, range(B).flatMap(() => range(NQ))); r.pos = pm; r.pq = pq; let x = r.feat;
      r.enc = net.enc.map(b => { const q = roda(x, b, { gr, pq: pm }); x = q.out; return q; }); r.mem = x; let y = AG.scale(pq, 0); r.dec = []; r.saida = [];
      net.dec.forEach(b => { const q = roda(y, b, { gr: gq, pq, mem: r.mem, cgr, pm }); y = q.out; r.dec.push(q); const f = q.fim = AG.normRows(y, net.lnd.g, net.lnd.b, 'layer'); r.saida.push({ cls: AG.addBias(AG.matmul(f, net.Wc), net.bc), cx: sigm(AG.addBias(AG.matmul(relu(AG.addBias(AG.matmul(f, net.Wb1), net.bb1)), net.Wb2), net.bb2)) }); }); return r; };
    net.casa = (s, b, obj) => { const li = range(NQ).map(q => b * NQ + q), P = li.map(l => soft(linha(s.cls, l))), X = li.map(l => linha(s.cx, l)), C = custo(P, X, obj); return { par: hungaro(C), C, P, X }; };
    treino(net, k.list, 1500, 0.006, () => { const B = range(8).map(() => cena(rng)), r = net.corre(B.map(b => b.g)), tot = sum(B.map(b => b.obj.length)); return r.saida.map(s => { const y = new Array(NQ * B.length).fill(VAZIO), li = [], al = []; B.forEach((b, i) => net.casa(s, i, b.obj).par.forEach((q, o) => { y[i * NQ + q] = b.obj[o].c; li.push(i * NQ + q); al.push(b.obj[o].caixa); })); return AG.add(ce(s.cls, y, y.map(v => (v === VAZIO ? 0.3 : 1))), erroCaixa(s.cx, li, al, tot)); }).reduce(AG.add); }, { corta: 1, wd: 1e-4 });
    net.ve = g => { const r = net.corre([g]), s = r.saida[r.saida.length - 1]; r.P = range(NQ).map(q => soft(linha(s.cls, q))); r.X = range(NQ).map(q => linha(s.cx, q)); r.det = range(NQ).map(q => ({ q, c: argmax(r.P[q]), p: Math.max(...r.P[q]), caixa: r.X[q] })).filter(d => d.c !== VAZIO && d.p > 0.5); return r; };
    // acertou = achou todos os objetos, com a classe certa e IoU ≥ 0,5, sem inventar nenhum
    net.nota = (m = 100) => { const q = E.mulberry32(99); let tp = 0, fp = 0, fn = 0, iou = 0; range(m).forEach(() => { const s = cena(q), d = net.ve(s.g).det, us = new Set(); d.forEach(x => { const i = s.obj.findIndex((o, n) => !us.has(n) && o.c === x.c && giou(x.caixa, o.caixa).iou >= 0.5); if (i < 0) fp++; else { us.add(i); tp++; iou += giou(x.caixa, s.obj[i].caixa).iou; } }); fn += s.obj.length - us.size; }); return { prec: tp / Math.max(1, tp + fp), rec: tp / Math.max(1, tp + fn), iou: iou / Math.max(1, tp) }; };
    return net;
  }

  /* ===== 7. CLIP (Radford et al., 2021): uma torre para imagens, outra para textos, um espaço só ===== */
  const CF = [['gato', 'gato'], ['pinguim', 'pinguim'], ['cavalo', 'cavalo'], ['pato', 'pato']], CC = [['deserto', 'no'], ['floresta', 'na'], ['mar', 'no'], ['praia', 'na'], ['neve', 'na'], ['espaço', 'no']], NC = CC.length;
  const legenda = (f, q) => [CF[f][1], CC[q][1], CC[q][0]], figura = (f, q, rng) => C.uma(CF[f][0], [CC[q][0].replace('ç', 'c')], rng);
  function clip(seed = 6) {
    const c = { d: 16, H: 2, dh: 8, dff: 32, ativ: 'gelu' }, DE = 8, k = criador(seed), rng = E.mulberry32(61), V = ['[fim]'].concat([...new Set(range(4 * NC).flatMap(i => legenda(i / NC | 0, i % NC)))]), ID = Object.fromEntries(V.map((w, i) => [w, i]));
    const ln = d => ({ g: k.vec(d, 1), b: k.vec(d, 0) }), net = { c, DE, V, ID, img: { We: k.mat(192, c.d, 0.03), cls: k.mat(1, c.d, 0.3), P: k.mat(17, c.d, 0.2), blocks: [bloco(k, c)], ln: ln(c.d), W: k.mat(c.d, DE, 0.25) }, txt: { E: k.mat(V.length, c.d, 0.3), P: k.mat(4, c.d, 0.1), blocks: [bloco(k, c)], ln: ln(c.d), W: k.mat(c.d, DE, 0.25) }, t: k.vec(1, Math.log(1 / 0.07)) };
    net.fora = [[0, 2], [1, 3], [2, 0], [3, 1]]; net.pares = range(4 * NC).map(i => [i / NC | 0, i % NC]); net.vistos = net.pares.filter(p => !net.fora.some(f => f[0] === p[0] && f[1] === p[1]));
    net.pedacos = g => C.pedacos(g, 8);
    net.imagens = gs => { const B = gs.length, m = net.img, pe = AG.matmul(AG.constant(gs.flatMap(net.pedacos)), m.We), e = AG.gather(pilha([m.cls, pe]), range(B).flatMap(b => [0].concat(range(16).map(i => 1 + b * 16 + i)))), p = AG.gather(m.P, range(B).flatMap(() => range(17))); let x = AG.add(e, p); const r = { e, p, x }; r.bl = m.blocks.map(b => { const q = roda(x, b, { gr: grupos(B, 17) }); x = q.out; return q; }); r.h = AG.normRows(AG.gather(x, range(B).map(b => b * 17)), m.ln.g, m.ln.b, 'layer'); r.proj = AG.matmul(r.h, m.W); r.v = unit(r.proj); return r; };
    net.textos = ts => { const m = net.txt, L = lote(ts.map(t => t.map(w => ID[w]).concat(0))), e = AG.gather(m.E, L.ids), p = AG.gather(m.P, L.pos); let x = AG.add(e, p); const r = { e, p, x, nomes: ts.map(t => t.concat('[fim]')) }; r.bl = m.blocks.map(b => { const q = roda(x, b, { gr: L.gr, causal: true }); x = q.out; return q; }); r.h = AG.normRows(AG.gather(x, L.gr.map(g => g.q[g.q.length - 1])), m.ln.g, m.ln.b, 'layer'); r.proj = AG.matmul(r.h, m.W); r.v = unit(r.proj); return r; };
    net.escala = () => Math.exp(net.t.d[0]);
    treino(net, k.list, 500, 0.008, () => { // lote de 12 pares, todos diferentes: cada imagem precisa achar a própria legenda, e vice-versa
      const q = net.vistos.map(p => [rng(), p]).sort((a, b) => a[0] - b[0]).slice(0, 12).map(x => x[1]), I = net.imagens(q.map(p => figura(p[0], p[1], rng))), X = net.textos(q.map(p => legenda(p[0], p[1]))), S = vezes(AG.matmulBT(I.v, X.v), N.map(net.t, Math.exp, Math.exp)), y = range(q.length);
      return AG.scale(AG.add(AG.crossEntropy(S, y), AG.crossEntropy(deitada(S), y)), 0.5); });
    net.matriz = (gs, ts) => { const I = net.imagens(gs), X = net.textos(ts), S = E.matmul(arr(I.v), E.transpose ? E.transpose(arr(X.v)) : arr(deitada(X.v))); return { I, X, S, P: S.map(r => soft(r.map(v => v * net.escala()))) }; };
    // classificar sem treinar de novo: a imagem escolhe entre todas as legendas. `so` limita às combinações que nunca apareceram no treino
    net.acerto = (so = net.pares, n = 10) => { const q = E.mulberry32(77), ts = net.pares.map(p => legenda(p[0], p[1])); let ok = 0, tot = 0; so.forEach(p => range(n).forEach(() => { const m = net.matriz([figura(p[0], p[1], q)], ts); ok += +(argmax(m.S[0]) === p[0] * NC + p[1]); tot++; })); return ok / tot; };
    return net;
  }

  return { atende, mlpDe, lote, grupos, sorteia, relu, gelu, swish, sigm, senoides, NC, atencao, rope, pilha, media, cola, unit, deitada, vezes, ce, criador, bloco, roda, A, Smat, mediaA, arr, soft, argmax, linha, mat, treino, janelas, BICHOS, fotoVit, CARROS, fotoSwin, OBJ, VAZIO, objeto, cena, giou, cantos, hungaro, custo, erroCaixa, CF, CC, legenda, figura, bert, original, mixtral, equilibrio, vit, swin, detr, clip };
});
