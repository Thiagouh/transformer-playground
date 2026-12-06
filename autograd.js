/* Transformer Playground — autograd (diferenciação automática em modo reverso) mínimo.
   Usado SOMENTE pelo modo Treinamento. O forward aqui espelha engine.forward()
   e os testes verificam que os dois produzem os mesmos logits. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'));
  else root.TPAG = factory(root.TPE);
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';

  class Tensor {
    constructor(r, c, data, parents = [], back = null) {
      this.r = r; this.c = c; this.d = data || new Float64Array(r * c);
      this.g = null; this.p = parents; this.back = back;
      this.req = parents.some(p => p.req);
    }
    static from(M) { const r = M.length, c = M[0].length, d = new Float64Array(r * c); for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) d[i * c + j] = M[i][j]; return new Tensor(r, c, d); }
    static vec(v) { return Tensor.from([v]); }
    get(i, j) { return this.d[i * this.c + j]; }
    G() { if (!this.g) this.g = new Float64Array(this.r * this.c); return this.g; }
    toArray() { const M = []; for (let i = 0; i < this.r; i++) M.push(Array.from(this.d.subarray(i * this.c, (i + 1) * this.c))); return M; }
  }
  function param(M) { const t = Tensor.from(M); t.req = true; return t; }
  function constant(M) { return Tensor.from(M); }

  function matmul(a, b) {
    const n = a.r, k = a.c, m = b.c; if (b.r !== k) throw new Error('matmul shape');
    const o = new Tensor(n, m, null, [a, b]);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { let s = 0; for (let t = 0; t < k; t++) s += a.d[i * k + t] * b.d[t * m + j]; o.d[i * m + j] = s; }
    o.back = () => {
      const g = o.g;
      if (a.req) { const ga = a.G(); for (let i = 0; i < n; i++) for (let t = 0; t < k; t++) { let s = 0; for (let j = 0; j < m; j++) s += g[i * m + j] * b.d[t * m + j]; ga[i * k + t] += s; } }
      if (b.req) { const gb = b.G(); for (let t = 0; t < k; t++) for (let j = 0; j < m; j++) { let s = 0; for (let i = 0; i < n; i++) s += a.d[i * k + t] * g[i * m + j]; gb[t * m + j] += s; } }
    };
    return o;
  }
  // a · bᵀ  (a: n×k, b: m×k)
  function matmulBT(a, b) {
    const n = a.r, k = a.c, m = b.r; if (b.c !== k) throw new Error('matmulBT shape');
    const o = new Tensor(n, m, null, [a, b]);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { let s = 0; for (let t = 0; t < k; t++) s += a.d[i * k + t] * b.d[j * k + t]; o.d[i * m + j] = s; }
    o.back = () => {
      const g = o.g;
      if (a.req) { const ga = a.G(); for (let i = 0; i < n; i++) for (let t = 0; t < k; t++) { let s = 0; for (let j = 0; j < m; j++) s += g[i * m + j] * b.d[j * k + t]; ga[i * k + t] += s; } }
      if (b.req) { const gb = b.G(); for (let j = 0; j < m; j++) for (let t = 0; t < k; t++) { let s = 0; for (let i = 0; i < n; i++) s += g[i * m + j] * a.d[i * k + t]; gb[j * k + t] += s; } }
    };
    return o;
  }
  function add(a, b) {
    const o = new Tensor(a.r, a.c, null, [a, b]);
    for (let i = 0; i < o.d.length; i++) o.d[i] = a.d[i] + b.d[i];
    o.back = () => { if (a.req) { const g = a.G(); for (let i = 0; i < g.length; i++) g[i] += o.g[i]; } if (b.req) { const g = b.G(); for (let i = 0; i < g.length; i++) g[i] += o.g[i]; } };
    return o;
  }
  function addBias(a, b) {
    const o = new Tensor(a.r, a.c, null, [a, b]);
    for (let i = 0; i < a.r; i++) for (let j = 0; j < a.c; j++) o.d[i * a.c + j] = a.d[i * a.c + j] + b.d[j];
    o.back = () => {
      if (a.req) { const g = a.G(); for (let i = 0; i < g.length; i++) g[i] += o.g[i]; }
      if (b.req) { const g = b.G(); for (let i = 0; i < a.r; i++) for (let j = 0; j < a.c; j++) g[j] += o.g[i * a.c + j]; }
    };
    return o;
  }
  function scale(a, s) {
    const o = new Tensor(a.r, a.c, null, [a]);
    for (let i = 0; i < o.d.length; i++) o.d[i] = a.d[i] * s;
    o.back = () => { if (a.req) { const g = a.G(); for (let i = 0; i < g.length; i++) g[i] += o.g[i] * s; } };
    return o;
  }
  function gather(Et, ids) {
    const c = Et.c, o = new Tensor(ids.length, c, null, [Et]);
    ids.forEach((id, i) => { for (let j = 0; j < c; j++) o.d[i * c + j] = Et.d[id * c + j]; });
    o.back = () => { if (Et.req) { const g = Et.G(); ids.forEach((id, i) => { for (let j = 0; j < c; j++) g[id * c + j] += o.g[i * c + j]; }); } };
    return o;
  }
  function sliceRows(a, n) {
    const o = new Tensor(n, a.c, a.d.slice(0, n * a.c), [a]);
    o.back = () => { if (a.req) { const g = a.G(); for (let i = 0; i < n * a.c; i++) g[i] += o.g[i]; } };
    return o;
  }
  function concatCols(list) {
    const r = list[0].r, c = list.reduce((s, t) => s + t.c, 0), o = new Tensor(r, c, null, list);
    let off = 0; const offs = list.map(t => { const v = off; off += t.c; return v; });
    list.forEach((t, k) => { for (let i = 0; i < r; i++) for (let j = 0; j < t.c; j++) o.d[i * c + offs[k] + j] = t.d[i * t.c + j]; });
    o.back = () => list.forEach((t, k) => { if (!t.req) return; const g = t.G(); for (let i = 0; i < r; i++) for (let j = 0; j < t.c; j++) g[i * t.c + j] += o.g[i * c + offs[k] + j]; });
    return o;
  }
  function zerosLike(a) { return new Tensor(a.r, a.c); }

  function normRows(x, gT, bT, kind) {
    if (kind === 'none') return x;
    const r = x.r, c = x.c, o = new Tensor(r, c, null, kind === 'rms' ? [x, gT] : [x, gT, bT]);
    const xhat = new Float64Array(r * c), inv = new Float64Array(r);
    for (let i = 0; i < r; i++) {
      let mu = 0, v = 0;
      if (kind === 'layer') { for (let j = 0; j < c; j++) mu += x.d[i * c + j]; mu /= c; for (let j = 0; j < c; j++) v += (x.d[i * c + j] - mu) ** 2; v /= c; }
      else { for (let j = 0; j < c; j++) v += x.d[i * c + j] ** 2; v /= c; }
      inv[i] = 1 / Math.sqrt(v + E.EPS);
      for (let j = 0; j < c; j++) { xhat[i * c + j] = (x.d[i * c + j] - mu) * inv[i]; o.d[i * c + j] = xhat[i * c + j] * gT.d[j] + (kind === 'layer' ? bT.d[j] : 0); }
    }
    o.back = () => {
      const gx = x.req ? x.G() : null, gg = gT.req ? gT.G() : null, gb = kind === 'layer' && bT.req ? bT.G() : null;
      for (let i = 0; i < r; i++) {
        let m1 = 0, m2 = 0; const dxh = new Float64Array(c);
        for (let j = 0; j < c; j++) {
          const dy = o.g[i * c + j];
          if (gg) gg[j] += dy * xhat[i * c + j];
          if (gb) gb[j] += dy;
          dxh[j] = dy * gT.d[j]; m1 += dxh[j]; m2 += dxh[j] * xhat[i * c + j];
        }
        m1 /= c; m2 /= c;
        if (gx) for (let j = 0; j < c; j++) gx[i * c + j] += inv[i] * (dxh[j] - (kind === 'layer' ? m1 : 0) - xhat[i * c + j] * m2);
      }
    };
    return o;
  }
  function act(x, kind) {
    const f = E.ACT[kind], df = E.ACT_D[kind], o = new Tensor(x.r, x.c, null, [x]);
    for (let i = 0; i < x.d.length; i++) o.d[i] = f(x.d[i]);
    o.back = () => { if (x.req) { const g = x.G(); for (let i = 0; i < g.length; i++) g[i] += o.g[i] * df(x.d[i]); } };
    return o;
  }
  function softmaxRows(S, causal) {
    const n = S.r, m = S.c, o = new Tensor(n, m, null, [S]);
    for (let i = 0; i < n; i++) {
      let mx = -Infinity; for (let j = 0; j < m; j++) if (!(causal && j > i)) mx = Math.max(mx, S.d[i * m + j]);
      let s = 0; for (let j = 0; j < m; j++) { const e = causal && j > i ? 0 : Math.exp(S.d[i * m + j] - mx); o.d[i * m + j] = e; s += e; }
      for (let j = 0; j < m; j++) o.d[i * m + j] /= s;
    }
    o.back = () => {
      if (!S.req) return; const g = S.G();
      for (let i = 0; i < n; i++) { let dotp = 0; for (let j = 0; j < m; j++) dotp += o.g[i * m + j] * o.d[i * m + j]; for (let j = 0; j < m; j++) g[i * m + j] += o.d[i * m + j] * (o.g[i * m + j] - dotp); }
    };
    return o;
  }
  // Cross-entropy média sobre as linhas; guarda as probabilidades para inspeção.
  function crossEntropy(logits, targets) {
    const n = logits.r, V = logits.c, o = new Tensor(1, 1, null, [logits]);
    const P = new Float64Array(n * V); let L = 0;
    for (let i = 0; i < n; i++) {
      let mx = -Infinity; for (let j = 0; j < V; j++) mx = Math.max(mx, logits.d[i * V + j]);
      let s = 0; for (let j = 0; j < V; j++) { P[i * V + j] = Math.exp(logits.d[i * V + j] - mx); s += P[i * V + j]; }
      for (let j = 0; j < V; j++) P[i * V + j] /= s;
      L += -Math.log(Math.max(P[i * V + targets[i]], 1e-300));
    }
    o.d[0] = L / n; o.probs = P;
    o.back = () => { if (!logits.req) return; const g = logits.G(); for (let i = 0; i < n; i++) for (let j = 0; j < V; j++) g[i * V + j] += o.g[0] * (P[i * V + j] - (j === targets[i] ? 1 : 0)) / n; };
    return o;
  }
  function backward(loss) {
    const topo = [], seen = new Set();
    (function visit(t) { if (seen.has(t)) return; seen.add(t); t.p.forEach(visit); topo.push(t); })(loss);
    loss.G()[0] = 1;
    for (let i = topo.length - 1; i >= 0; i--) { const t = topo[i]; if (t.back && t.req && t.g) t.back(); }
  }

  /* ---------- parâmetros do modelo como tensores ---------- */
  function toTensors(model) {
    const P = { E: param(model.E), P: param(model.P), lnf: { g: param([model.lnf.g]), b: param([model.lnf.b]) }, bout: param([model.bout]), Wout: param(model.Wout), blocks: [] };
    model.blocks.forEach(b => P.blocks.push({
      ln1: { g: param([b.ln1.g]), b: param([b.ln1.b]) }, ln2: { g: param([b.ln2.g]), b: param([b.ln2.b]) },
      heads: b.heads.map(h => ({ Wq: param(h.Wq), Wk: param(h.Wk), Wv: param(h.Wv) })),
      Wo: param(b.Wo), bo: param([b.bo]), W1: param(b.W1), b1: param([b.b1]), W2: param(b.W2), b2: param([b.b2]),
    }));
    return P;
  }
  function fromTensors(P, cfg) {
    const v = t => t.toArray()[0];
    return {
      cfg: JSON.parse(JSON.stringify(cfg)), E: P.E.toArray(), P: P.P.toArray(), lnf: { g: v(P.lnf.g), b: v(P.lnf.b) }, bout: v(P.bout), Wout: P.Wout.toArray(),
      blocks: P.blocks.map(b => ({ ln1: { g: v(b.ln1.g), b: v(b.ln1.b) }, ln2: { g: v(b.ln2.g), b: v(b.ln2.b) }, heads: b.heads.map(h => ({ Wq: h.Wq.toArray(), Wk: h.Wk.toArray(), Wv: h.Wv.toArray() })), Wo: b.Wo.toArray(), bo: v(b.bo), W1: b.W1.toArray(), b1: v(b.b1), W2: b.W2.toArray(), b2: v(b.b2) })),
    };
  }
  // Lista nomeada dos parâmetros (para o otimizador e para a visualização dos gradientes).
  function paramList(P, flags) {
    const L = [['E', 'Embeddings E', P.E, true]];
    if (flags.pos === 'learned') L.push(['P', 'Posicional P', P.P, true]);
    P.blocks.forEach((b, l) => {
      const n = `B${l + 1}`;
      L.push([`${n}.ln1`, `${n} · norm 1 (γ,β)`, b.ln1.g, false], [`${n}.ln1b`, '', b.ln1.b, false]);
      b.heads.forEach((h, k) => { L.push([`${n}.h${k}.Wq`, `${n} · cabeça ${k + 1} W_Q`, h.Wq, true], [`${n}.h${k}.Wk`, `${n} · cabeça ${k + 1} W_K`, h.Wk, true], [`${n}.h${k}.Wv`, `${n} · cabeça ${k + 1} W_V`, h.Wv, true]); });
      L.push([`${n}.Wo`, `${n} · W_O`, b.Wo, true], [`${n}.bo`, '', b.bo, false], [`${n}.ln2`, `${n} · norm 2 (γ,β)`, b.ln2.g, false], [`${n}.ln2b`, '', b.ln2.b, false]);
      L.push([`${n}.W1`, `${n} · MLP W₁`, b.W1, true], [`${n}.b1`, '', b.b1, false], [`${n}.W2`, `${n} · MLP W₂`, b.W2, true], [`${n}.b2`, '', b.b2, false]);
    });
    L.push(['lnf', 'Norm final (γ,β)', P.lnf.g, false], ['lnfb', '', P.lnf.b, false]);
    if (!flags.tie) L.push(['Wout', 'LM Head W_out', P.Wout, true]);
    L.push(['bout', 'LM Head b', P.bout, false]);
    return L.map(([key, label, t, decay]) => ({ key, label, t, decay }));
  }

  /* ---------- forward diferenciável (espelha engine.forward) ---------- */
  function forward(P, ids, flagsIn) {
    const f = Object.assign({}, E.DEFAULT_FLAGS, flagsIn);
    const T = ids.length, pre = f.normPos !== 'post', off = new Set(f.disabledHeads || []);
    const d = P.E.c;
    let pos;
    if (f.pos === 'learned') pos = sliceRows(P.P, T);
    else pos = constant(f.pos === 'sinusoidal' ? E.sinusoidal(T, d) : E.zeros(T, d));
    let x = add(gather(P.E, ids), pos);
    P.blocks.forEach((b, l) => {
      const aIn = pre ? normRows(x, b.ln1.g, b.ln1.b, f.norm) : x;
      const outs = b.heads.map((h, k) => {
        const Q = matmul(aIn, h.Wq), K = matmul(aIn, h.Wk), V = matmul(aIn, h.Wv);
        let S = matmulBT(Q, K); if (f.scale) S = scale(S, 1 / Math.sqrt(Q.c));
        const O = matmul(softmaxRows(S, f.causal), V);
        return off.has(`${l}:${k}`) ? zerosLike(O) : O;
      });
      const attn = addBias(matmul(concatCols(outs), b.Wo), b.bo);
      let x1 = f.residual ? add(x, attn) : attn;
      if (!pre) x1 = normRows(x1, b.ln1.g, b.ln1.b, f.norm);
      const mIn = pre ? normRows(x1, b.ln2.g, b.ln2.b, f.norm) : x1;
      const hdn = act(addBias(matmul(mIn, b.W1), b.b1), f.act);
      const m = addBias(matmul(hdn, b.W2), b.b2);
      let x2 = f.residual ? add(x1, m) : m;
      if (!pre) x2 = normRows(x2, b.ln2.g, b.ln2.b, f.norm);
      x = x2;
    });
    const h = pre ? normRows(x, P.lnf.g, P.lnf.b, f.norm) : x;
    const logits = addBias(f.tie ? matmulBT(h, P.E) : matmul(h, P.Wout), P.bout);
    return logits;
  }

  /* ---------- otimizadores ---------- */
  class Optimizer {
    constructor(params, o) { this.params = params; this.o = Object.assign({ kind: 'adamw', lr: 0.01, beta1: 0.9, beta2: 0.999, eps: 1e-8, wd: 0.01, momentum: 0 }, o); this.t = 0; this.m = params.map(p => new Float64Array(p.t.d.length)); this.v = params.map(p => new Float64Array(p.t.d.length)); }
    zeroGrad() { this.params.forEach(p => { p.t.g = null; }); }
    step() {
      const o = this.o; this.t++;
      this.params.forEach((p, k) => {
        const t = p.t; if (!t.g) return; const g = t.g, m = this.m[k], v = this.v[k];
        if (o.kind === 'sgd') {
          for (let i = 0; i < t.d.length; i++) { m[i] = o.momentum * m[i] + g[i]; t.d[i] -= o.lr * m[i]; }
        } else {
          const b1t = 1 - o.beta1 ** this.t, b2t = 1 - o.beta2 ** this.t;
          for (let i = 0; i < t.d.length; i++) {
            m[i] = o.beta1 * m[i] + (1 - o.beta1) * g[i];
            v[i] = o.beta2 * v[i] + (1 - o.beta2) * g[i] * g[i];
            if (p.decay && o.wd) t.d[i] -= o.lr * o.wd * t.d[i]; // decaimento desacoplado (o "W" de AdamW)
            t.d[i] -= o.lr * (m[i] / b1t) / (Math.sqrt(v[i] / b2t) + o.eps);
          }
        }
      });
    }
  }
  function gradNorm(t) { if (!t.g) return 0; let s = 0; for (const x of t.g) s += x * x; return Math.sqrt(s); }

  return { Tensor, param, constant, matmul, matmulBT, add, addBias, scale, gather, concatCols, normRows, act, softmaxRows, crossEntropy, backward, toTensors, fromTensors, paramList, forward, Optimizer, gradNorm };
});
