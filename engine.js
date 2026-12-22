/* Transformer Playground — motor matemático (sem dependências, sem DOM).
   Convenção: vetores-linha. Uma sequência de T tokens com dimensão d é uma matriz T×d.
   Tudo aqui é cálculo real; a camada de visualização só lê os resultados.
   UMD: no navegador vira window.TPE; no Node, module.exports. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TPE = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- álgebra linear básica ---------- */
  function zeros(r, c) { const M = new Array(r); for (let i = 0; i < r; i++) M[i] = new Array(c).fill(0); return M; }
  function clone(A) { return A.map(r => (Array.isArray(r) ? r.slice() : r)); }
  function deepClone(o) { return JSON.parse(JSON.stringify(o, (k, v) => (v === -Infinity ? '__-inf' : v)), (k, v) => (v === '__-inf' ? -Infinity : v)); }
  function shape(A) { return [A.length, A.length ? A[0].length : 0]; }
  function eye(n, s = 1) { const M = zeros(n, n); for (let i = 0; i < n; i++) M[i][i] = s; return M; }

  function matmul(A, B) {
    const n = A.length, k = B.length, m = B[0].length;
    if (A[0].length !== k) throw new Error(`matmul: formatos incompatíveis ${n}×${A[0].length} · ${k}×${m}`);
    const C = zeros(n, m);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      let s = 0; for (let t = 0; t < k; t++) s += A[i][t] * B[t][j]; C[i][j] = s;
    }
    return C;
  }
  function transpose(A) { const [r, c] = shape(A); const B = zeros(c, r); for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) B[j][i] = A[i][j]; return B; }
  function add(A, B) {
    if (A.length !== B.length || A[0].length !== B[0].length) throw new Error('add: formatos diferentes');
    return A.map((r, i) => r.map((x, j) => x + B[i][j]));
  }
  function addRow(A, b) { return A.map(r => r.map((x, j) => x + b[j])); }
  function scale(A, s) { return A.map(r => r.map(x => x * s)); }
  function concatCols(list) { return list[0].map((_, i) => [].concat(...list.map(M => M[i]))); }

  function dot(a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }
  function norm(a) { return Math.sqrt(dot(a, a)); }
  function cosine(a, b) { const na = norm(a), nb = norm(b); return na && nb ? dot(a, b) / (na * nb) : 0; }
  function euclid(a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2; return Math.sqrt(s); }
  const vadd = (a, b) => a.map((x, i) => x + b[i]);
  const vsub = (a, b) => a.map((x, i) => x - b[i]);
  const vscale = (a, s) => a.map(x => x * s);
  const vmatmul = (v, W) => matmul([v], W)[0];

  /* ---------- softmax (estável) ---------- */
  // Subtrai o máximo antes da exponencial: e^(x-m)/Σe^(x-m) = e^x/Σe^x, mas sem overflow.
  function softmax(v) {
    let m = -Infinity;
    for (const x of v) if (x > m) m = x;
    if (m === -Infinity) return { max: m, exps: v.map(() => 0), sum: 0, probs: v.map(() => 0) };
    const exps = v.map(x => (x === -Infinity ? 0 : Math.exp(x - m)));
    const sum = exps.reduce((a, b) => a + b, 0);
    return { max: m, exps, sum, probs: exps.map(e => e / sum) };
  }
  function causalMask(T, causal = true) {
    const M = zeros(T, T);
    if (causal) for (let i = 0; i < T; i++) for (let j = i + 1; j < T; j++) M[i][j] = -Infinity;
    return M;
  }

  /* ---------- normalizações ---------- */
  const EPS = 1e-5;
  function layerNorm(x, g, b, eps = EPS) {
    const d = x.length;
    const mean = x.reduce((a, v) => a + v, 0) / d;
    const centered = x.map(v => v - mean);
    const variance = centered.reduce((a, v) => a + v * v, 0) / d; // variância populacional (÷d), como no PyTorch
    const std = Math.sqrt(variance + eps);
    const xhat = centered.map(v => v / std);
    const y = xhat.map((v, i) => v * g[i] + b[i]);
    return { kind: 'layer', mean, centered, variance, std, xhat, y };
  }
  function rmsNorm(x, g, eps = EPS) {
    const d = x.length;
    const ms = x.reduce((a, v) => a + v * v, 0) / d;
    const rms = Math.sqrt(ms + eps);
    const xhat = x.map(v => v / rms);
    return { kind: 'rms', ms, rms, xhat, y: xhat.map((v, i) => v * g[i]) };
  }
  function normRows(X, p, kind) {
    if (kind === 'none') return { kind, rows: null, out: clone(X) };
    const rows = X.map(x => (kind === 'rms' ? rmsNorm(x, p.g) : layerNorm(x, p.g, p.b)));
    return { kind, rows, out: rows.map(r => r.y) };
  }

  /* ---------- ativações ---------- */
  const GK = Math.sqrt(2 / Math.PI);
  const ACT = {
    linear: x => x,
    relu: x => (x > 0 ? x : 0),
    gelu: x => 0.5 * x * (1 + Math.tanh(GK * (x + 0.044715 * x * x * x))), // aproximação tanh (GPT-2)
    tanh: x => Math.tanh(x),
    sigmoid: x => 1 / (1 + Math.exp(-x)),
  };
  const ACT_D = {
    linear: () => 1,
    relu: x => (x > 0 ? 1 : 0),
    gelu: x => { const u = GK * (x + 0.044715 * x ** 3), t = Math.tanh(u); return 0.5 * (1 + t) + 0.5 * x * (1 - t * t) * GK * (1 + 3 * 0.044715 * x * x); },
    tanh: x => 1 - Math.tanh(x) ** 2,
    sigmoid: x => { const s = 1 / (1 + Math.exp(-x)); return s * (1 - s); },
  };

  /* ---------- atenção ---------- */
  function attentionHead(Xn, hd, flags = {}) {
    const causal = flags.causal !== false, doScale = flags.scale !== false;
    const Q = matmul(Xn, hd.Wq), K = matmul(Xn, hd.Wk), V = matmul(Xn, hd.Wv);
    const T = Xn.length, dk = Q[0].length;
    const S = matmul(Q, transpose(K));
    const sc = doScale ? 1 / Math.sqrt(dk) : 1;
    const Ss = scale(S, sc);
    const M = causalMask(T, causal);
    const Sm = Ss.map((r, i) => r.map((x, j) => x + M[i][j]));
    const soft = Sm.map(softmax);
    const A = soft.map(s => s.probs);
    const O = matmul(A, V);
    return { Q, K, V, S, Ss, M, Sm, soft, A, O, dk, scale: sc };
  }

  /* ---------- informação posicional ---------- */
  function sinusoidal(T, d) {
    const P = zeros(T, d);
    for (let pos = 0; pos < T; pos++) for (let i = 0; i < d; i += 2) {
      const w = 1 / Math.pow(10000, i / d);
      P[pos][i] = Math.sin(pos * w);
      if (i + 1 < d) P[pos][i + 1] = Math.cos(pos * w);
    }
    return P;
  }
  function posMatrix(model, T, kind) {
    if (kind === 'none') return zeros(T, model.cfg.d);
    if (kind === 'sinusoidal') return sinusoidal(T, model.cfg.d);
    return clone(model.P.slice(0, T));
  }
  // RoPE em 2D: gira o par (x0,x1) por pos·θ.
  function rope2(v, pos, theta) { const a = pos * theta, c = Math.cos(a), s = Math.sin(a); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c]; }

  /* ---------- forward completo do modelo (com registro de cada etapa) ---------- */
  const DEFAULT_FLAGS = { causal: true, scale: true, residual: true, norm: 'layer', normPos: 'pre', act: 'gelu', pos: 'learned', tie: true, disabledHeads: [] };

  function forward(model, ids, flagsIn = {}) {
    const flags = Object.assign({}, DEFAULT_FLAGS, flagsIn);
    const cfg = model.cfg, T = ids.length;
    if (T < 1) throw new Error('sequência vazia');
    if (T > cfg.T) throw new Error(`contexto máximo é ${cfg.T} tokens`);
    const off = new Set(flags.disabledHeads || []);
    const pre = flags.normPos !== 'post';
    const X0 = ids.map(id => model.E[id].slice());
    const P = posMatrix(model, T, flags.pos);
    const X = add(X0, P);
    const layers = [];
    let x = X;
    model.blocks.forEach((blk, l) => {
      const L = { l, in: x };
      L.ln1 = pre ? normRows(x, blk.ln1, flags.norm) : null;
      const aIn = pre ? L.ln1.out : x;
      L.attnIn = aIn;
      L.heads = blk.heads.map((hd, h) => {
        const r = attentionHead(aIn, hd, flags);
        r.disabled = off.has(`${l}:${h}`);
        r.Oeff = r.disabled ? zeros(T, r.O[0].length) : r.O;
        return r;
      });
      L.concat = concatCols(L.heads.map(r => r.Oeff));
      L.attnOut = addRow(matmul(L.concat, blk.Wo), blk.bo);
      L.res1 = flags.residual ? add(x, L.attnOut) : clone(L.attnOut);
      if (!pre) L.ln1 = normRows(L.res1, blk.ln1, flags.norm);
      const x1 = pre ? L.res1 : L.ln1.out;
      L.mid = x1;
      L.ln2 = pre ? normRows(x1, blk.ln2, flags.norm) : null;
      const mIn = pre ? L.ln2.out : x1;
      L.mlpIn = mIn;
      L.pre = addRow(matmul(mIn, blk.W1), blk.b1);
      L.hidden = L.pre.map(r => r.map(ACT[flags.act]));
      L.mlpOut = addRow(matmul(L.hidden, blk.W2), blk.b2);
      L.res2 = flags.residual ? add(x1, L.mlpOut) : clone(L.mlpOut);
      if (!pre) L.ln2 = normRows(L.res2, blk.ln2, flags.norm);
      L.out = pre ? L.res2 : L.ln2.out;
      layers.push(L);
      x = L.out;
    });
    const lnf = pre ? normRows(x, model.lnf, flags.norm) : { kind: 'none', rows: null, out: clone(x) };
    const H = lnf.out;
    const Wout = flags.tie ? transpose(model.E) : model.Wout;
    const logits = addRow(matmul(H, Wout), model.bout);
    const probs = logits.map(r => softmax(r).probs);
    return { flags, ids: ids.slice(), T, X0, P, X, layers, lnf, H, Wout, logits, probs };
  }

  /* ---------- seleção do próximo token ---------- */
  function sample(logits, opts = {}, rng = Math.random) {
    const temp = opts.temperature == null ? 1 : opts.temperature;
    const greedy = !!opts.greedy || temp <= 0;
    const scaled = logits.map(z => z / (greedy ? 1 : temp));
    const probs = softmax(scaled).probs;
    const order = probs.map((p, i) => i).sort((a, b) => probs[b] - probs[a] || a - b);
    const keep = probs.map(() => true);
    if (!greedy) {
      if (opts.topK > 0) order.forEach((i, r) => { if (r >= opts.topK) keep[i] = false; });
      if (opts.topP != null && opts.topP < 1) {
        let cum = 0, done = false;
        for (const i of order) { if (done) keep[i] = false; else if (keep[i]) { cum += probs[i]; if (cum >= opts.topP) done = true; } }
      }
    }
    const kept = probs.map((p, i) => (keep[i] ? p : 0));
    const z = kept.reduce((a, b) => a + b, 0);
    const renorm = kept.map(p => p / z);
    let chosen = order[0], u = null;
    if (!greedy) {
      u = rng(); let c = 0; chosen = order.find(i => keep[i]);
      for (const i of order) { if (!keep[i]) continue; c += renorm[i]; if (u < c) { chosen = i; break; } }
    }
    return { greedy, temperature: temp, scaled, probs, order, keep, renorm, chosen, u };
  }

  /* ---------- leitura por dentro ---------- */
  // incerteza de uma distribuição, em bits; 2^H = número de opções igualmente prováveis que daria a mesma incerteza
  const entropy = p => -p.reduce((s, x) => (x > 0 ? s + x * Math.log2(x) : s), 0);
  // lente de logits: a leitura final (norma + E) aplicada ao vetor depois de cada etapa
  function logitLens(model, tr) {
    const Wout = tr.Wout, pre = tr.flags.normPos === 'pre';
    const stages = [{ name: 'entrada', kind: 'in', x: tr.X }];
    tr.layers.forEach((L, l) => { stages.push({ name: `atenção ${l + 1}`, kind: 'attn', x: L.mid }, { name: `MLP ${l + 1}`, kind: 'mlp', x: L.out }); });
    return stages.map(s => { const h = pre ? normRows(s.x, model.lnf, tr.flags.norm).out : s.x, logits = addRow(matmul(h, Wout), model.bout); return Object.assign(s, { logits, probs: logits.map(z => softmax(z).probs) }); });
  }
  // somar uma constante a todas as notas não muda o softmax: compara-se cada nota com a média da sua lista
  function lensDelta(a, b) { const m = v => v.reduce((x, y) => x + y, 0) / v.length, ma = m(a), mb = m(b); return b.map((v, j) => (v - mb) - (a[j] - ma)); }

  /* ---------- aleatoriedade reprodutível ---------- */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function randn(rng) { let u = 0, v = 0; while (u === 0) u = rng(); v = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function randMatrix(r, c, rng, s) { const M = zeros(r, c); for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) M[i][j] = randn(rng) * s; return M; }

  /* ---------- ferramentas clássicas: PCA, K-Means, KNN ---------- */
  function pca(points, k = 2) {
    const n = points.length, d = points[0].length;
    const mean = new Array(d).fill(0);
    points.forEach(p => p.forEach((x, i) => (mean[i] += x / n)));
    const Xc = points.map(p => vsub(p, mean));
    let C = scale(matmul(transpose(Xc), Xc), 1 / Math.max(1, n - 1));
    const comps = [], vals = [];
    const total = C.reduce((a, r, i) => a + r[i], 0) || 1;
    for (let c = 0; c < Math.min(k, d); c++) {
      let v = new Array(d).fill(0).map((_, i) => 1 / Math.sqrt(d) + i * 1e-3);
      for (let it = 0; it < 300; it++) { const w = vmatmul(v, C); const nw = norm(w); if (nw < 1e-12) break; v = vscale(w, 1 / nw); }
      // sinal determinístico: maior componente positiva
      let big = 0; v.forEach((x, i) => { if (Math.abs(x) > Math.abs(v[big])) big = i; });
      if (v[big] < 0) v = vscale(v, -1);
      const lam = dot(vmatmul(v, C), v);
      comps.push(v); vals.push(lam);
      C = C.map((r, i) => r.map((x, j) => x - lam * v[i] * v[j]));
    }
    return { mean, components: comps, variances: vals, explained: vals.map(v => v / total), project: p => comps.map(c => dot(vsub(p, mean), c)) };
  }
  function kmeans(points, k, rng, iters = 20) {
    const n = points.length;
    const cents = [points[Math.floor(rng() * n)].slice()];
    while (cents.length < k) { // k-means++
      const d2 = points.map(p => Math.min(...cents.map(c => euclid(p, c) ** 2)));
      const s = d2.reduce((a, b) => a + b, 0); let u = rng() * s, idx = 0;
      for (; idx < n - 1; idx++) { u -= d2[idx]; if (u <= 0) break; }
      cents.push(points[idx].slice());
    }
    let assign = new Array(n).fill(0); const history = [];
    for (let it = 0; it < iters; it++) {
      const na = points.map(p => { let b = 0, bd = Infinity; cents.forEach((c, j) => { const dd = euclid(p, c); if (dd < bd) { bd = dd; b = j; } }); return b; });
      history.push({ cents: cents.map(c => c.slice()), assign: na });
      const changed = na.some((a, i) => a !== assign[i]); assign = na;
      cents.forEach((c, j) => { const mem = points.filter((_, i) => assign[i] === j); if (mem.length) cents[j] = mem[0].map((_, t) => mem.reduce((a, p) => a + p[t], 0) / mem.length); });
      if (!changed && it > 0) break;
    }
    const inertia = points.reduce((a, p, i) => a + euclid(p, cents[assign[i]]) ** 2, 0);
    return { centroids: cents, assign, history, inertia };
  }
  function knn(points, q, k, metric = 'euclid', skip = -1) {
    const sc = points.map((p, i) => ({ i, v: metric === 'cos' ? cosine(p, q) : metric === 'dot' ? dot(p, q) : euclid(p, q) })).filter(o => o.i !== skip);
    sc.sort((a, b) => (metric === 'euclid' ? a.v - b.v : b.v - a.v));
    return sc.slice(0, k);
  }

  /* ---------- tokenização ---------- */
  function wordTokenize(text) {
    return text.toLowerCase().replace(/([.,!?;:])/g, ' $1 ').split(/\s+/).filter(Boolean);
  }
  function charTokenize(text) { return [...text]; }
  // BPE real (algoritmo de Sennrich et al., 2016) treinado sobre um corpus pequeno.
  function trainBPE(corpus, numMerges) {
    const freq = new Map();
    corpus.toLowerCase().replace(/[.,!?;:]/g, ' ').split(/\s+/).filter(Boolean).forEach(w => freq.set(w, (freq.get(w) || 0) + 1));
    let words = [...freq.entries()].map(([w, f]) => ({ sym: ['▁', ...w], f }));
    const base = new Set(); words.forEach(w => w.sym.forEach(s => base.add(s)));
    const merges = [];
    for (let m = 0; m < numMerges; m++) {
      const pc = new Map();
      words.forEach(w => { for (let i = 0; i < w.sym.length - 1; i++) { const k = w.sym[i] + '\u0001' + w.sym[i + 1]; pc.set(k, (pc.get(k) || 0) + w.f); } });
      let best = null, bc = 0;
      [...pc.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).forEach(([k, c]) => { if (c > bc) { bc = c; best = k; } });
      if (!best || bc < 2) break;
      const [a, b] = best.split('\u0001');
      merges.push({ a, b, out: a + b, count: bc });
      words = words.map(w => ({ f: w.f, sym: mergePair(w.sym, a, b) }));
    }
    const vocab = [...base].sort().concat(merges.map(m => m.out));
    return { merges, vocab, base: [...base].sort() };
  }
  function mergePair(sym, a, b) { const o = []; for (let i = 0; i < sym.length; i++) { if (i < sym.length - 1 && sym[i] === a && sym[i + 1] === b) { o.push(a + b); i++; } else o.push(sym[i]); } return o; }
  function encodeBPE(text, bpe) {
    const out = [];
    text.toLowerCase().replace(/([.,!?;:])/g, ' $1 ').split(/\s+/).filter(Boolean).forEach(w => {
      let sym = ['▁', ...w];
      bpe.merges.forEach(m => { sym = mergePair(sym, m.a, m.b); });
      out.push(...sym);
    });
    return out;
  }

  /* ---------- formatação ---------- */
  function fmt(x, dig = 2) {
    if (x === -Infinity) return '−∞';
    if (x === Infinity) return '+∞';
    if (Number.isNaN(x)) return 'NaN';
    const s = (Math.abs(x) < 0.5 * 10 ** -dig ? 0 : x).toFixed(dig);
    return s.replace('-', '−');
  }

  return {
    zeros, clone, deepClone, shape, eye, matmul, transpose, add, addRow, scale, concatCols,
    dot, norm, cosine, euclid, vadd, vsub, vscale, vmatmul,
    softmax, causalMask, layerNorm, rmsNorm, normRows, ACT, ACT_D, EPS,
    attentionHead, sinusoidal, posMatrix, rope2, forward, DEFAULT_FLAGS, sample, entropy, logitLens, lensDelta,
    mulberry32, randn, randMatrix, pca, kmeans, knn,
    wordTokenize, charTokenize, trainBPE, encodeBPE, fmt,
  };
});
