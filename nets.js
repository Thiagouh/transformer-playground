/* Transformer 3D — redes do modo Avançado: tradutor (encoder-decoder), BERT, ViT, especialistas (MoE), SwiGLU, indução,
   assistente (instruções → preferências → recompensa), LoRA, quantização, busca em feixe e decodificação especulativa.
   Todas são treinadas no navegador, só quando a pessoa abre a bancada, com o mesmo autograd do modelo principal. Sem DOM: testado em tests/run.js. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'), require('./autograd.js'), require('./model.js'));
  else root.TPN = factory(root.TPE, root.TPAG, root.TPM);
})(typeof self !== 'undefined' ? self : this, function (E, AG, M) {
  'use strict';
  const T = AG.Tensor, range = n => [...Array(n).keys()];

  /* ---------- operações que o autograd principal não tem ---------- */
  function mul(a, b) { // elemento a elemento: é o "portão" do SwiGLU
    const o = new T(a.r, a.c, null, [a, b]); for (let i = 0; i < o.d.length; i++) o.d[i] = a.d[i] * b.d[i];
    o.back = () => { if (a.req) { const g = a.G(); for (let i = 0; i < g.length; i++) g[i] += o.g[i] * b.d[i]; } if (b.req) { const g = b.G(); for (let i = 0; i < g.length; i++) g[i] += o.g[i] * a.d[i]; } };
    return o;
  }
  function map(a, f, df) { const o = new T(a.r, a.c, null, [a]); for (let i = 0; i < o.d.length; i++) o.d[i] = f(a.d[i]); o.back = () => { if (a.req) { const g = a.G(); for (let i = 0; i < g.length; i++) g[i] += o.g[i] * df(a.d[i]); } }; return o; }
  // gira cada par de coordenadas da linha (posição) i por i·θ
  const freq = (p, dh) => 1 / Math.pow(10000, 2 * p / dh);
  function rope(a) {
    const o = new T(a.r, a.c, null, [a]), rot = (src, dst, s, sum) => { for (let i = 0; i < a.r; i++) for (let p = 0; p < a.c / 2; p++) { const w = i * freq(p, a.c), c = Math.cos(w), n = Math.sin(w) * s, x = src[i * a.c + 2 * p], y = src[i * a.c + 2 * p + 1]; if (!sum) { dst[i * a.c + 2 * p] = 0; dst[i * a.c + 2 * p + 1] = 0; } dst[i * a.c + 2 * p] += x * c - y * n; dst[i * a.c + 2 * p + 1] += x * n + y * c; } };
    rot(a.d, o.d, 1); o.back = () => { if (a.req) rot(o.g, a.G(), -1, true); }; return o;
  }
  // multiplica a linha i de X pela coluna c de G (peso de um especialista para cada palavra)
  function rowScale(x, G, c) {
    const o = new T(x.r, x.c, null, [x, G]); for (let i = 0; i < x.r; i++) for (let j = 0; j < x.c; j++) o.d[i * x.c + j] = x.d[i * x.c + j] * G.d[i * G.c + c];
    o.back = () => { const gx = x.req ? x.G() : null, gg = G.req ? G.G() : null; for (let i = 0; i < x.r; i++) for (let j = 0; j < x.c; j++) { const g = o.g[i * x.c + j]; if (gx) gx[i * x.c + j] += g * G.d[i * G.c + c]; if (gg) gg[i * G.c + c] += g * x.d[i * x.c + j]; } };
    return o;
  }
  // softmax só entre as k maiores notas da linha; as outras ficam com 0
  function topkSoftmax(S, k) {
    const m = S.c, D = new Float64Array(S.d.length).fill(-1e9);
    for (let i = 0; i < S.r; i++) range(m).sort((a, b) => S.d[i * m + b] - S.d[i * m + a]).slice(0, k).forEach(j => { D[i * m + j] = 0; });
    return AG.softmaxRows(AG.add(S, new T(S.r, m, D)), false);
  }
  const swish = x => x / (1 + Math.exp(-x)), dswish = x => { const s = 1 / (1 + Math.exp(-x)); return s + x * s * (1 - s); };

  /* ---------- parâmetros ---------- */
  function maker(seed) {
    const rng = E.mulberry32(seed), list = [];
    const mat = (r, c, s) => { const t = AG.param(E.randMatrix(r, c, rng, s)); list.push({ t, decay: true }); return t; };
    const vec = (c, v) => { const t = AG.param([new Array(c).fill(v)]); list.push({ t, decay: false }); return t; };
    return { rng, list, mat, vec };
  }
  function block(k, c, cross) {
    const { d, H, dh, dff, ffn } = c, q = 0.7 / Math.sqrt(d), ln = () => ({ g: k.vec(d, 1), b: k.vec(d, 0) });
    const att = () => ({ heads: range(H).map(() => ({ Wq: k.mat(d, dh, q), Wk: k.mat(d, dh, q), Wv: k.mat(d, dh, q) })), Wo: k.mat(H * dh, d, q), bo: k.vec(d, 0) });
    const b = { ln1: ln(), att: att() };
    if (cross) { b.lnc = ln(); b.cross = att(); }
    if (c.ffn === 'none') return b;
    b.ln2 = ln(); const mlp = () => ({ W1: k.mat(d, dff, q), b1: k.vec(dff, 0), W2: k.mat(dff, d, q), b2: k.vec(d, 0) });
    if (ffn === 'moe') { b.experts = range(c.experts).map(mlp); b.Wr = k.mat(d, c.experts, q); }
    else { b.mlp = mlp(); if (ffn === 'swiglu') b.mlp.Wg = k.mat(d, dff, q); }
    return b;
  }
  function attend(xq, xkv, p, o) {
    const A = [], outs = p.heads.map(h => {
      let Q = AG.matmul(xq, h.Wq), K = AG.matmul(xkv, h.Wk); const V = AG.matmul(xkv, h.Wv); if (o.rope) { Q = rope(Q); K = rope(K); }
      const a = AG.softmaxRows(AG.scale(AG.matmulBT(Q, K), 1 / Math.sqrt(Q.c)), !!o.causal); A.push(a); return AG.matmul(a, V);
    });
    return { A, out: AG.addBias(AG.matmul(AG.concatCols(outs), p.Wo), p.bo) };
  }
  function runBlock(x, b, c, o, rec) {
    const n0 = (y, l) => (c.norm === 'none' ? y : AG.normRows(y, l.g, l.b, c.norm || 'layer')), post = c.normPos === 'post', n = (y, l) => (post ? y : n0(y, l)), aft = (y, l) => (post ? n0(y, l) : y), drop = y => { if (!o.drop) return y; const m = new T(y.r, y.c); for (let i = 0; i < m.d.length; i++) m.d[i] = o.rng() < o.drop ? 0 : 1 / (1 - o.drop); return mul(y, m); };
    const r = {}; const n1 = n(x, b.ln1), s = attend(n1, n1, b.att, o); r.A = s.A; x = aft(AG.add(x, drop(s.out)), b.ln1);
    if (b.cross) { const e = attend(n(x, b.lnc), o.mem, b.cross, {}); r.C = e.A; x = AG.add(x, drop(e.out)); }
    if (b.ln2) {
      const y = n(x, b.ln2), mlp = (p, gate) => { const z = AG.addBias(AG.matmul(y, p.W1), p.b1); let h; if (gate) { r.act = map(z, swish, dswish); r.gate = AG.matmul(y, p.Wg); h = mul(r.act, r.gate); r.h = h; } else h = AG.act(z, 'gelu'); return AG.addBias(AG.matmul(h, p.W2), p.b2); };
      let f; if (b.experts) { r.R = topkSoftmax(AG.matmul(y, b.Wr), c.topk); f = b.experts.map((p, j) => rowScale(mlp(p), r.R, j)).reduce(AG.add); } else f = mlp(b.mlp, !!b.mlp.Wg);
      x = aft(AG.add(x, drop(f)), b.ln2);
    }
    rec.push(r); return x;
  }

  /* ---------- modelo de linguagem configurável: decoder (causal) ou encoder ---------- */
  const DEF = { d: 16, H: 2, dh: 8, dff: 32, L: 1, T: 10, ffn: 'gelu', causal: true, pos: 'learned' };
  function lm(cfg, seed = 1) {
    const c = Object.assign({}, DEF, cfg), k = maker(seed);
    const net = { c, E: k.mat(c.V, c.d, 0.35), P: c.pos === 'learned' ? k.mat(c.T, c.d, 0.15) : null, blocks: range(c.L).map(() => block(k, c)), lnf: { g: k.vec(c.d, 1), b: k.vec(c.d, 0) }, bout: k.vec(c.V, 0), list: k.list };
    net.run = (ids, o = {}) => { let x = AG.gather(net.E, ids); if (net.P) x = AG.add(x, AG.gather(net.P, range(ids.length))); const rec = [];
      net.blocks.forEach(b => { x = runBlock(x, b, c, Object.assign({ causal: c.causal, rope: c.pos === 'rope' }, o), rec); });
      const h = c.norm === 'none' || c.normPos === 'post' ? x : AG.normRows(x, net.lnf.g, net.lnf.b, c.norm || 'layer'); return { h, rec, logits: AG.addBias(AG.matmulBT(h, net.E), net.bout) }; };
    return net;
  }
  const probs = (logits, i) => E.softmax(Array.from(logits.d.subarray(i * logits.c, (i + 1) * logits.c))).probs;
  const arr = t => t.toArray();
  const argmax = p => p.reduce((b, v, j) => (v > p[b] ? j : b), 0);

  /* ---------- treino em fatias, para a página não travar ---------- */
  // loss(k) devolve a lista de perdas (tensores 1×1) do passo k; os gradientes são a média delas
  function trainer(list, steps, lr, loss, o = {}) {
    const opt = new AG.Optimizer(list, { kind: o.kind || 'adamw', momentum: o.momentum || 0, lr, wd: o.wd == null ? 0.01 : o.wd }), t = { k: 0, steps, losses: [], done: false };
    t.step = () => { opt.zeroGrad(); const Ls = loss(t.k); let s = 0; Ls.forEach(l => { AG.backward(l); s += l.d[0]; }); list.forEach(p => { if (p.t.g) for (let i = 0; i < p.t.g.length; i++) p.t.g[i] /= Ls.length; });
      if (o.sched) opt.o.lr = lr * o.sched(t.k / steps); else if (o.decay !== false) opt.o.lr = lr * Math.min(1, (t.k + 1) / 20) * (1 - 0.9 * t.k / steps); opt.step(); t.losses.push(s / Ls.length); t.k++; t.done = t.k >= steps; return t.losses[t.losses.length - 1]; };
    t.all = () => { while (!t.done) t.step(); return t; };
    return t;
  }
  const pick = (rng, a, n) => range(n).map(() => a[Math.floor(rng() * a.length)]);
  const dict = words => ({ V: words, ID: Object.fromEntries(words.map((w, i) => [w, i])) });

  /* ===== tradutor: encoder-decoder com atenção cruzada ===== */
  // em português o adjetivo vem depois do nome; em inglês, antes. É isso que a atenção cruzada precisa desfazer.
  const NOUN = [['gato', 'cat', 'm'], ['cachorro', 'dog', 'm'], ['pássaro', 'bird', 'm'], ['menina', 'girl', 'f'], ['vaca', 'cow', 'f']];
  const ADJ = [['', '', ''], ['preto', 'preta', 'black'], ['branco', 'branca', 'white'], ['pequeno', 'pequena', 'small']];
  const VERB = [['viu', 'saw'], ['seguiu', 'followed'], ['bebeu', 'drank']], DRINK = [['leite', 'milk'], ['água', 'water']];
  const np = (n, a) => { const [pt, en, g] = NOUN[n], A = ADJ[a]; return { pt: [g === 'm' ? 'o' : 'a', pt].concat(a ? [A[g === 'm' ? 0 : 1]] : []), en: ['the'].concat(a ? [A[2]] : [], [en]) }; };
  // frase = [sujeito, adjetivo, verbo, objeto, adjetivo do objeto]
  function pair(s) { const [n, a, v, o, b] = s, S = np(n, a), O = v === 2 ? { pt: [DRINK[o % 2][0]], en: [DRINK[o % 2][1]] } : np(o, b); return { pt: S.pt.concat(VERB[v][0], O.pt), en: S.en.concat(VERB[v][1], O.en) }; }
  const allPairs = () => { const out = []; range(5).forEach(n => range(4).forEach(a => range(3).forEach(v => { if (v === 2) range(2).forEach(o => out.push([n, a, v, o, 0])); else range(5).forEach(o => range(4).forEach(b => { if (o !== n) out.push([n, a, v, o, b]); })); }))); return out; };
  const PT = dict(['<fim>'].concat([...new Set(allPairs().flatMap(s => pair(s).pt))])), EN = dict(['<início>', '<fim>'].concat([...new Set(allPairs().flatMap(s => pair(s).en))]));
  function translator(seed = 5) {
    const c = Object.assign({}, DEF, { d: 16, H: 2, dh: 8, dff: 32, L: 1, T: 9 }), k = maker(seed);
    const net = { c, Es: k.mat(PT.V.length, c.d, 0.35), Et: k.mat(EN.V.length, c.d, 0.35), Ps: k.mat(c.T, c.d, 0.2), Pt: k.mat(c.T, c.d, 0.2), enc: [block(k, c)], dec: [block(k, c, true)], lne: { g: k.vec(c.d, 1), b: k.vec(c.d, 0) }, lnf: { g: k.vec(c.d, 1), b: k.vec(c.d, 0) }, bout: k.vec(EN.V.length, 0), list: k.list };
    const emb = (Em, P, ids) => AG.add(AG.gather(Em, ids), AG.gather(P, range(ids.length)));
    net.encode = src => { const rec = []; let x = emb(net.Es, net.Ps, src); net.enc.forEach(b => { x = runBlock(x, b, c, { causal: false }, rec); }); return { mem: AG.normRows(x, net.lne.g, net.lne.b, 'layer'), rec }; };
    net.decode = (tgt, mem) => { const rec = []; let x = emb(net.Et, net.Pt, tgt); net.dec.forEach(b => { x = runBlock(x, b, c, { causal: true, mem }, rec); }); const h = AG.normRows(x, net.lnf.g, net.lnf.b, 'layer'); return { rec, h, logits: AG.addBias(AG.matmulBT(h, net.Et), net.bout) }; };
    const all = allPairs(), rng = E.mulberry32(11), mix = all.map(s => [rng(), s]).sort((a, b) => a[0] - b[0]).map(x => x[1]); net.test = mix.slice(0, 60); const tr = mix.slice(60); net.nTrain = tr.length;
    const ids = s => { const p = pair(s), t = p.en.map(w => EN.ID[w]); return { src: p.pt.map(w => PT.ID[w]), inp: [0].concat(t), out: t.concat(1) }; };
    net.trainer = trainer(net.list, 420, 0.012, () => pick(rng, tr, 10).map(s => { const q = ids(s); return AG.crossEntropy(net.decode(q.inp, net.encode(q.src).mem).logits, q.out); }));
    // tradução de verdade: palavra por palavra, a partir de <início>; guarda a atenção cruzada de cada palavra escrita
    net.translate = pt => { const e = net.encode(pt.map(w => PT.ID[w])), out = [0], chance = []; while (out.length < c.T) { const r = net.decode(out, e.mem), p = probs(r.logits, out.length - 1), j = argmax(p); chance.push(p[j]); if (j === 1) break; out.push(j); }
      const r = net.decode(out, e.mem), mean = As => { const A = As.map(arr); return A[0].map((row, i) => row.map((_, j) => A.reduce((s, m) => s + m[i][j], 0) / A.length)); };
      return { words: out.slice(1).map(j => EN.V[j]), chance, self: mean(e.rec[0].A), masked: mean(r.rec[0].A), cross: mean(r.rec[0].C), mem: arr(e.mem), h: arr(r.h) }; };
    net.accuracy = () => net.test.filter(s => { const p = pair(s); return net.translate(p.pt).words.join(' ') === p.en.join(' '); }).length / net.test.length;
    return net;
  }

  /* ===== BERT: encoder que adivinha palavras escondidas ===== */
  // o [MASK] é a linha extra depois da última palavra que o modelo da tela conhece
  function bert(seed = 3) {
    const MASK = M.nV(), net = lm({ V: MASK + 1, causal: false, T: 9 }, seed), rng = E.mulberry32(21), S = SEQ().map(p => p.x.concat(p.y[p.y.length - 1])); net.MASK = MASK;
    // o lote do autograd espera os nomes do modelo principal; os pesos são os mesmos objetos
    const P = { E: net.E, P: net.P, bout: net.bout, lnf: net.lnf, blocks: net.blocks.map(b => Object.assign({ ln1: b.ln1, ln2: b.ln2 }, b.att, b.mlp)) };
    net.lote = seqs => AG.batchLoss(P, seqs, { causal: false });
    net.trainer = trainer(net.list, 1000, 0.012, () => [net.lote(pick(rng, S, 24).map(s => { const i = Math.floor(rng() * s.length), x = s.slice(); x[i] = MASK; return { x, y: s, so: [i] }; }))]);
    net.guess = (ids, i) => { const x = ids.slice(); x[i] = MASK; const r = net.run(x); return { probs: probs(r.logits, i), A: r.rec[0].A.map(arr), h: arr(r.h) }; };
    return net;
  }
  const logitsAt = (net, r, i) => AG.gather(r.logits, [i]);

  /* ===== ViT: a imagem vira uma frase de pedacinhos ===== */
  const SHAPES = ['linha deitada', 'linha em pé', 'cruz', 'quadrado'], PX = 8, PS = 2, NP = (PX / PS) ** 2;
  function shapeImage(k, rng) { // desenho 8×8 com posição e tamanho sorteados
    const g = E.zeros(PX, PX), R = (a, b) => a + Math.floor(rng() * (b - a + 1)), on = (y, x) => { if (g[y] && x >= 0 && x < PX) g[y][x] = 1; };
    if (k === 0) { const y = R(0, 7), a = R(0, 2), b = R(5, 7); for (let x = a; x <= b; x++) on(y, x); }
    if (k === 1) { const x = R(0, 7), a = R(0, 2), b = R(5, 7); for (let y = a; y <= b; y++) on(y, x); }
    if (k === 2) { const y = R(2, 5), x = R(2, 5), s = R(2, 3); for (let t = -s; t <= s; t++) { on(y + t, x); on(y, x + t); } }
    if (k === 3) { const s = R(3, 5), y = R(0, 7 - s), x = R(0, 7 - s); for (let t = 0; t <= s; t++) { on(y, x + t); on(y + s, x + t); on(y + t, x); on(y + t, x + s); } }
    if (rng() < 0.3) { const y = R(0, 7), x = R(0, 7); g[y][x] = 1 - g[y][x]; }
    return g;
  }
  const patches = g => range(NP).map(p => { const n = PX / PS, y0 = Math.floor(p / n) * PS, x0 = (p % n) * PS; return range(PS * PS).map(i => g[y0 + Math.floor(i / PS)][x0 + i % PS]); });
  function vit(seed = 9) {
    const c = Object.assign({}, DEF, { d: 16, H: 2, dh: 8, dff: 32, L: 2 }), k = maker(seed), rng = E.mulberry32(31);
    const net = { c, We: k.mat(PS * PS, c.d, 0.4), cls: k.mat(1, c.d, 0.3), P: k.mat(NP + 1, c.d, 0.3), blocks: range(c.L).map(() => block(k, c)), lnf: { g: k.vec(c.d, 1), b: k.vec(c.d, 0) }, Wc: k.mat(c.d, SHAPES.length, 0.2), bc: k.vec(SHAPES.length, 0), list: k.list };
    // [CLS] entra como mais uma linha: concatena por linhas usando o mapa constante [I;0]
    net.run = g => { const up = (m, off) => new T(NP + 1, m, Float64Array.from({ length: (NP + 1) * m }, (_, q) => (Math.floor(q / m) - off === q % m ? 1 : 0)));
      let x = AG.add(AG.add(AG.matmul(up(1, 0), net.cls), AG.matmul(up(NP, 1), AG.matmul(AG.constant(patches(g)), net.We))), net.P); const rec = [];
      net.blocks.forEach(b => { x = runBlock(x, b, c, { causal: false }, rec); }); const h = AG.normRows(x, net.lnf.g, net.lnf.b, 'layer');
      return { rec, h, logits: AG.addBias(AG.matmul(AG.gather(h, [0]), net.Wc), net.bc) }; };
    net.trainer = trainer(net.list, 300, 0.008, () => range(8).map(i => AG.crossEntropy(net.run(shapeImage(i % 4, rng)).logits, [i % 4])));
    net.see = g => { const r = net.run(g), A = r.rec[r.rec.length - 1].A.map(arr); return { probs: probs(r.logits, 0), h: arr(r.h), look: range(NP).map(p => A.reduce((s, a) => s + a[0][p + 1], 0) / A.length) }; };
    net.accuracy = (n = 200) => { const q = E.mulberry32(77); let ok = 0; for (let i = 0; i < n; i++) if (argmax(net.see(shapeImage(i % 4, q)).probs) === i % 4) ok++; return ok / n; };
    return net;
  }

  /* ===== variantes do modelo de linguagem, no mesmo corpus do site ===== */
  const SEQ = () => M.treino();
  function variant(ffn, seed = 4) {
    const net = lm(Object.assign({ V: M.nV(), T: M.CFG.T, pos: 'rope' }, ffn === 'moe' ? { ffn, dff: 12, experts: 4, topk: 2 } : { ffn, dff: 10 }), seed), P = SEQ(), rng = E.mulberry32(8);
    net.trainer = trainer(net.list, 220, 0.012, () => pick(rng, P, 8).map(p => AG.crossEntropy(net.run(p.x).logits, p.y)));
    return net;
  }

  /* ===== corridas: a mesma rede e os mesmos dados, mudando uma coisa por vez ===== */
  // normas: 6 blocos empilhados, sem aquecimento da taxa, que é onde a norma faz diferença
  const NORMS = { pre: { normPos: 'pre' }, post: { normPos: 'post' }, rms: { norm: 'rms' }, none: { norm: 'none' } };
  function normRace(kind, steps = 120, seed = 12, lr = 0.06) { const net = lm(Object.assign({ V: M.nV(), T: M.CFG.T, L: 6, d: 12, dh: 6, dff: 24 }, NORMS[kind]), seed), P = SEQ(), rng = E.mulberry32(17);
    net.trainer = trainer(net.list, steps, lr, () => pick(rng, P, 6).map(p => AG.crossEntropy(net.run(p.x).logits, p.y)), { sched: () => 1 }); return net; }
  // otimizadores: SGD, SGD com embalo (momentum) e AdamW, com a taxa de aprendizado escolhida pela pessoa
  const SCHED = { fixa: () => 1, aquece: f => (f < 0.1 ? f / 0.1 : 0.5 * (1 + Math.cos(Math.PI * (f - 0.1) / 0.9))) };
  function optRace(kind, lr, sched, steps = 160) { const net = lm({ V: M.nV(), T: M.CFG.T }, 13), P = SEQ(), rng = E.mulberry32(18);
    net.trainer = trainer(net.list, steps, lr, () => pick(rng, P, 8).map(p => AG.crossEntropy(net.run(p.x).logits, p.y)), { kind: kind === 'adamw' ? 'adamw' : 'sgd', momentum: kind === 'embalo' ? 0.9 : 0, sched: SCHED[sched] }); return net; }
  // decorar ou aprender: treina com n frases e mede o erro também em frases que o modelo nunca viu
  function generalize(n, drop, steps = 200) {
    const rng = E.mulberry32(19), all = allPairs().map(s => [rng(), pair(s).pt.map(w => PT.ID[w]).concat(0)]).sort((a, b) => a[0] - b[0]).map(x => x[1]), val = all.slice(0, 24), tr = all.slice(24, 24 + n), net = lm({ V: PT.V.length, T: 9, d: 20, dh: 10, dff: 48 }, 15), ce = (s, o) => AG.crossEntropy(net.run(s.slice(0, -1), o).logits, s.slice(1));
    net.val = []; net.tr = []; const mean = S => S.reduce((a, s) => a + ce(s).d[0], 0) / S.length; const probe = tr.slice(0, 24);
    const t = trainer(net.list, steps, 0.01, k => { if (k % 10 === 0) { net.val.push([k, mean(val)]); net.tr.push([k, mean(probe)]); } return pick(rng, tr, 8).map(s => ce(s, { drop, rng })); }, { sched: () => 1, wd: 0 });
    const step = t.step; t.step = () => { const r = step(); if (t.done) { net.val.push([steps, mean(val)]); net.tr.push([steps, mean(probe)]); } return r; }; net.trainer = t; net.train = tr; return net;
  }

  /* ===== indução: copiar um padrão que só apareceu no contexto ===== */
  const SYM = ['●', '▲', '■', '★', '◆', '✚', '♥', '☾'];
  function induction(seed = 2) {
    const c = { V: SYM.length, d: 24, H: 2, dh: 12, L: 2, T: 12, ffn: 'none', pos: 'rope' }, net = lm(c, seed), rng = E.mulberry32(5);
    // padrão sorteado de tamanho variável, repetido: decorar não adianta, é preciso procurar no contexto
    net.sample = r => { const n = 3 + Math.floor(r() * 3), bag = range(c.V).map(i => [r(), i]).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]), s = []; while (s.length < c.T + 1) s.push(...bag); return { n, s: s.slice(0, c.T + 1) }; };
    // só conta o erro da segunda volta em diante: na primeira não há o que copiar
    net.trainer = trainer(net.list, 600, 0.006, () => range(8).map(() => { const { n, s } = net.sample(rng), r = net.run(s.slice(0, c.T)); return AG.crossEntropy(AG.gather(r.logits, range(c.T - n).map(i => i + n)), range(c.T - n).map(i => s[i + n + 1])); }), { wd: 0, decay: false });
    net.look = ids => { const r = net.run(ids), p = range(ids.length).map(i => probs(r.logits, i)); return { probs: p, A: r.rec.map(b => b.A.map(arr)) }; };
    return net;
  }

  /* ===== do modelo que completa texto ao assistente ===== */
  const FACT = [['gato', 'bebe', 'leite'], ['cachorro', 'bebe', 'água'], ['pássaro', 'come', 'milho'], ['coelho', 'come', 'cenoura'], ['vaca', 'come', 'capim'], ['macaco', 'come', 'banana']];
  const AS = dict(['<fim>', '<pessoa>', '<assistente>', 'o', 'a', 'que', '?', '.', 'claro', '!'].concat([...new Set(FACT.flat())]));
  const art = n => (n === 'vaca' ? 'a' : 'o'), ask = f => ['o', 'que', art(f[0]), f[0], f[1], '?'], enc = w => w.map(x => AS.ID[x]);
  const chat = f => ['<pessoa>'].concat(ask(f), '<assistente>'), doc = f => [art(f[0]), f[0], f[1], f[2], '.'];
  const SHORT = f => [f[2], '.', '<fim>'], KIND = f => ['claro', '!'].concat(doc(f), '<fim>');
  function assistant(seed = 6) {
    const net = lm({ V: AS.V.length, d: 16, H: 2, dh: 8, dff: 32, L: 2, T: 18 }, seed), rng = E.mulberry32(14);
    const ce = (x, from) => { const ids = enc(x), r = net.run(ids.slice(0, -1)), n = ids.length - 1; return AG.crossEntropy(AG.gather(r.logits, range(n - from).map(i => i + from)), ids.slice(from + 1)); };
    const reply = (f, a) => ce(chat(f).concat(a), chat(f).length - 1); // só a resposta conta no erro, não a pergunta
    const rnd = () => FACT[Math.floor(rng() * FACT.length)], other = f => { let g = rnd(); while (g === f) g = rnd(); return g; }, text = i => { const f = rnd(), g = other(f); return i % 2 ? ce(doc(f).concat(doc(g)), 0) : ce(ask(f).concat(ask(g)), 0); };
    net.snapshot = () => net.list.map(p => p.t.d.slice()); net.restore = s => net.list.forEach((p, i) => p.t.d.set(s[i]));
    net.logp = (f, a) => -reply(f, a).d[0] * a.length;
    // o conferidor aceita as duas formas da resposta certa, e só elas
    net.right = (f, w) => ([SHORT(f), KIND(f)].some(a => a.join() === w.join()) ? 1 : 0);
    // base: a pergunta crua, porque ele nunca viu as marcas de conversa. Temperatura 0 = sempre a mais provável
    net.answer = (f, o = {}) => { const ids = enc(o.raw ? ask(f) : chat(f)), words = []; while (ids.length < net.c.T && words.length < 9) { const R = net.run(ids), lg = Array.from(R.logits.d.subarray((ids.length - 1) * AS.V.length)), j = o.temp ? E.sample(lg, { temperature: o.temp }, o.rng).chosen : argmax(lg); ids.push(j); words.push(AS.V[j]); if (j === 0) break; } return words; };
    net.phases = [
      // 1. pré-treino: fatos soltos e listas de perguntas, sem nenhuma resposta
      () => trainer(net.list, 200, 0.012, () => range(8).map(text)),
      // 2. instruções: conversas de exemplo só com quatro dos seis bichos, umas secas, outras gentis
      () => trainer(net.list, 220, 0.006, () => range(8).map(i => { const f = FACT[i % 4]; return i === 7 ? text(1) : reply(f, rng() < 0.4 ? SHORT(f) : KIND(f)); })),
      // 3. preferências (DPO): as duas respostas estão certas, mas as pessoas preferem a gentil
      () => { const pair = f => net.logp(f, KIND(f)) - net.logp(f, SHORT(f)), ref = FACT.map(pair), beta = 1;
        return trainer(net.list, 12, 0.0007, () => range(4).map(i => { const f = FACT[i], m = AG.add(AG.scale(reply(f, KIND(f)), -KIND(f).length), AG.scale(reply(f, SHORT(f)), SHORT(f).length)); return map(m, x => Math.log(1 + Math.exp(-beta * (x - ref[i]))), x => -beta / (1 + Math.exp(beta * (x - ref[i])))); }), { decay: false, wd: 0 }); },
      // 4. recompensa verificável: o modelo tenta, um conferidor diz certo ou errado, e só as tentativas certas são reforçadas
      () => trainer(net.list, 60, 0.004, () => { const out = []; FACT.forEach(f => range(3).forEach(() => { const a = net.answer(f, { temp: 1.3, rng }); if (net.right(f, a)) out.push(reply(f, a)); })); return out.length ? out : [AG.scale(text(1), 0)]; }, { decay: false, wd: 0 }),
    ];
    return net;
  }

  /* ===== o modelo principal, com cada etapa guardada (para o backpropagation) ===== */
  function trace(model, ids, targets) {
    const P = AG.toTensors(model), S = []; const put = (name, t, kind, l) => { S.push({ name, t, kind, l }); return t; };
    let x = put('entrada X', AG.add(AG.gather(P.E, ids), AG.gather(P.P, range(ids.length))), 'in');
    P.blocks.forEach((b, l) => {
      const n = AG.normRows(x, b.ln1.g, b.ln1.b, 'layer'), outs = b.heads.map(h => { const Q = AG.matmul(n, h.Wq); return AG.matmul(AG.softmaxRows(AG.scale(AG.matmulBT(Q, AG.matmul(n, h.Wk)), 1 / Math.sqrt(Q.c)), true), AG.matmul(n, h.Wv)); });
      x = put(`atenção ${l + 1}`, AG.add(x, AG.addBias(AG.matmul(AG.concatCols(outs), b.Wo), b.bo)), 'attn', l);
      x = put(`MLP ${l + 1}`, AG.add(x, AG.addBias(AG.matmul(AG.act(AG.addBias(AG.matmul(AG.normRows(x, b.ln2.g, b.ln2.b, 'layer'), b.W1), b.b1), 'gelu'), b.W2), b.b2)), 'mlp', l);
    });
    const logits = put('notas', AG.addBias(AG.matmulBT(AG.normRows(x, P.lnf.g, P.lnf.b, 'layer'), P.E), P.bout), 'out'), loss = AG.crossEntropy(logits, targets);
    AG.backward(loss); return { P, stages: S, logits, loss: loss.d[0] };
  }
  // erro médio por palavra. Com o modelo padrão usa a conta em lote, bem mais rápida; com peças desligadas, passa pelo forward completo
  function lossOf(model, pairs, flags) { const f = Object.assign({}, E.DEFAULT_FLAGS, flags);
    if (f.tie && f.normPos !== 'post' && f.pos === 'learned' && !f.disabledHeads.length && model.cfg.d % 4 === 0) return AG.batchLoss(AG.toTensors(model), pairs, f, true).d[0];
    let s = 0, n = 0; pairs.forEach(p => { const t = E.forward(model, p.x, flags); p.y.forEach((y, i) => { s -= Math.log(Math.max(1e-12, t.probs[i][y])); n++; }); }); return s / n; }

  /* ===== quantização: cada matriz guardada com poucos bits ===== */
  const MATS = b => b.heads.flatMap(h => ['Wq', 'Wk', 'Wv'].map(k => [h, k])).concat([[b, 'Wo'], [b, 'W1'], [b, 'W2']]);
  function quantMatrix(A, bits) { const q = Math.max(1, 2 ** (bits - 1) - 1), m = Math.max(1e-9, ...A.flat().map(Math.abs)), s = m / q; return { M: A.map(r => r.map(v => Math.max(-q, Math.min(q, Math.round(v / s))) * s)), s, q }; }
  function quantize(model, bits) { const m = E.deepClone(model); m.E = quantMatrix(m.E, bits).M; m.blocks.forEach(b => MATS(b).forEach(([o, k]) => { o[k] = quantMatrix(o[k], bits).M; })); return m; }

  /* ===== busca em feixe ===== */
  function beam(model, ids, width, flags, end) {
    let live = [{ ids: ids.slice(), lp: 0, parent: null }]; const levels = [live.map((b, i) => Object.assign(b, { keep: true, id: '0:' + i }))];
    while (levels.length <= 7 && live.some(b => !b.end)) {
      const next = []; live.forEach(b => { if (b.end) { next.push({ ids: b.ids, lp: b.lp, parent: b, end: true, carry: true }); return; }
        const p = E.forward(model, b.ids, flags).probs[b.ids.length - 1]; range(p.length).sort((x, y) => p[y] - p[x]).slice(0, Math.max(width, 2)).forEach(j => { const n = b.ids.concat(j); next.push({ ids: n, w: j, p: p[j], lp: b.lp + Math.log(p[j]), parent: b, end: j === end || n.length >= model.cfg.T }); }); });
      next.sort((a, b) => b.lp - a.lp); next.forEach((n, i) => { n.keep = i < width; n.id = levels.length + ':' + i; }); levels.push(next); live = next.slice(0, width);
    }
    return { levels, best: live[0] };
  }

  /* ===== decodificação especulativa: um rascunho barato, conferido de uma vez pelo modelo grande ===== */
  function bigram(pairs, V) { const C = E.zeros(V, V); pairs.forEach(p => p.x.forEach((a, i) => { C[a][p.y[i]]++; })); return C; }
  function speculate(model, ids, C, k, flags, end) {
    const seq = ids.slice(), rounds = []; let guard = 0;
    while (seq.length < model.cfg.T && seq[seq.length - 1] !== end && guard++ < 12) {
      const d = []; let a = seq[seq.length - 1]; while (d.length < k && seq.length + d.length < model.cfg.T && a !== end) { a = argmax(C[a]); d.push(a); }
      const tr = E.forward(model, seq.concat(d).slice(0, model.cfg.T), flags), at = i => argmax(tr.probs[seq.length - 1 + i]); let ok = 0; while (ok < d.length && at(ok) === d[ok]) ok++;
      const fix = ok < d.length || (seq.length + ok < model.cfg.T && d[ok - 1] !== end) ? at(ok) : null; rounds.push({ draft: d, ok, fix }); d.slice(0, ok).forEach(j => seq.push(j)); if (fix != null && seq.length < model.cfg.T) seq.push(fix);
    }
    return { seq, rounds };
  }

  /* ===== LoRA: pesos congelados + correção de posto baixo nas duas matrizes da MLP ===== */
  const NEWS = ['o gato bebeu água .', 'o cachorro bebeu leite .', 'a menina bebeu água .', 'o gato comeu ração .', 'o cachorro comeu peixe .'].join('\n');
  function lora(model, r, seed = 3) {
    const P = AG.toTensors(model), k = maker(seed), freeze = t => { t.req = false; return t; }, cfg = model.cfg;
    [P.E, P.P, P.lnf.g, P.lnf.b, P.bout].forEach(freeze); P.blocks.forEach(b => { [b.ln1.g, b.ln1.b, b.ln2.g, b.ln2.b, b.Wo, b.bo, b.W1, b.b1, b.W2, b.b2].forEach(freeze); b.heads.forEach(h => [h.Wq, h.Wk, h.Wv].forEach(freeze)); });
    // B começa em zero: no passo 0 o modelo é exatamente o original
    const zero = (a, b) => { const t = AG.param(E.zeros(a, b)); k.list.push({ t, decay: false }); return t; };
    const ad = P.blocks.map(() => ({ A1: k.mat(cfg.d, r, 0.5), B1: zero(r, cfg.dff), A2: k.mat(cfg.dff, r, 0.3), B2: zero(r, cfg.d) })), pairs = M.trainingPairs(NEWS);
    const run = ids => AG.forward(Object.assign({}, P, { blocks: P.blocks.map((b, l) => Object.assign({}, b, { W1: AG.add(b.W1, AG.matmul(ad[l].A1, ad[l].B1)), W2: AG.add(b.W2, AG.matmul(ad[l].A2, ad[l].B2)) })) }), ids, {});
    return { pairs, n: k.list.reduce((s, p) => s + p.t.d.length, 0), ad, run, probs: ids => { const t = run(ids); return probs(t, ids.length - 1); }, delta: l => arr(AG.matmul(ad[l].A1, ad[l].B1)),
      trainer: trainer(k.list, 150, 0.05, () => pairs.map(p => AG.crossEntropy(run(p.x), p.y)), { wd: 0 }) };
  }

  /* ===== lei de escala (Chinchilla): custo ≈ 6·N·D contas; melhor uso do orçamento ≈ 20 tokens por parâmetro ===== */
  const chinchilla = flops => { const N = Math.sqrt(flops / 120); return { N, D: 20 * N }; };

  /* ===== filme do treino: o modelo inteiro como um ponto, e a fatia do espaço de pesos onde ele andou ===== */
  // As duas direções são as que mais explicam o caminho (PCA dos retratos menos o modelo final; Li et al., 2018, seção 7).
  function flatten(model) { const out = []; const walk = o => { if (typeof o === 'number') out.push(o); else if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') Object.keys(o).sort().forEach(k => { if (k !== 'cfg') walk(o[k]); }); }; walk(model); return Float64Array.from(out); }
  function unflatten(model, w) { let i = 0; const walk = o => (typeof o === 'number' ? w[i++] : Array.isArray(o) ? o.map(walk) : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().map(k => [k, k === 'cfg' ? o[k] : walk(o[k])])) : o); return walk(model); }
  function slice(models) {
    const W = models.map(flatten), end = W[W.length - 1], D = W.map(w => w.map((v, i) => v - end[i])), n = D.length, dotv = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
    const G = D.map(a => D.map(b => dotv(a, b))), total = G.reduce((s, r, i) => s + r[i], 0), dirs = []; let kept = 0;
    for (let q = 0; q < 2; q++) { // autovetores da matriz n×n, bem menor que a de todos os pesos
      let v = range(n).map(i => 1 + 0.1 * i * (q ? -1 : 1)), l = 0; for (let t = 0; t < 300; t++) { const u = G.map(r => dotv(r, v)); l = Math.sqrt(dotv(u, u)) || 1e-12; v = u.map(x => x / l); }
      const d = new Float64Array(end.length); D.forEach((r, i) => { for (let j = 0; j < d.length; j++) d[j] += v[i] * r[j]; }); const m = Math.sqrt(dotv(d, d)) || 1; dirs.push(d.map(x => x / m)); kept += l;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) G[i][j] -= l * v[i] * v[j];
    }
    return { path: D.map(d => dirs.map(u => dotv(d, u))), kept: total ? kept / total : 1, at: (a, b) => unflatten(models[models.length - 1], end.map((v, i) => v + a * dirs[0][i] + b * dirs[1][i])) };
  }

  return { flatten, unflatten, slice, mul, map, rope, rowScale, topkSoftmax, swish, freq, lm, probs, arr, argmax, trainer, pair, allPairs, NOUN, ADJ, VERB, DRINK, PT, EN, translator, bert, SHAPES, PX, PS, NP, shapeImage, patches, vit, variant, NORMS, normRace, optRace, generalize, SYM, induction,
    FACT, AS, ask, chat, SHORT, KIND, assistant, trace, lossOf, quantMatrix, quantize, beam, bigram, speculate, NEWS, lora, chinchilla };
});
