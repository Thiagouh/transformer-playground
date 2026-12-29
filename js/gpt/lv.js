/* Transformer 3D — "entrar" numa camada: página 2D com o mesmo esqueleto para todas as camadas.
   Entrada → Máquina → Saída · pergunta no topo · 3 níveis · antes↔depois · preveja · desligar · dúvidas · ver em 3D */
(function () {
  'use strict';
  const { E, M, $ } = W, fmt = W.fmt, COL = W.COL, NS = 'http://www.w3.org/2000/svg';
  const SW = 1100, SH = 430;
  let O = {}, tok = null, lvl = 1, hoverRow = null, tval = 1, playT = null, abl = false, quizPick = null, headSel = 0, offHeads = new Set();
  const vez = W.L.turn(); let chain = null, playingAll = false; // só a reprodução mais recente pode mover o controle

  /* ---------- utilidades ---------- */
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  function el(tag, a = {}, p) { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }
  // índice de verdade em “W_Q”: menor e mais baixo
  function escreve(t, s) { const L = W.L.indices(s); if (L.length < 2) { t.textContent = s; return; } let d = 0; L.forEach(([q, baixo]) => { const e = el('tspan', {}, t); if (baixo) e.setAttribute('font-size', '70%'); if (d || baixo) e.setAttribute('dy', baixo ? '0.32em' : '-0.22em'); d = baixo; e.textContent = q; }); }
  function tx(p, s, x, y, o = {}) { const t = el('text', { x, y, 'text-anchor': o.anchor || 'middle', 'dominant-baseline': 'middle', fill: o.fill || '#C9D3F5', 'font-size': o.size || 13, 'font-weight': o.weight || 500, 'font-family': o.mono ? 'JetBrains Mono, monospace' : 'Inter, sans-serif' }, p); escreve(t, s); if (o.op != null) t.setAttribute('opacity', o.op); return t; }
  function arrowDefs(svg) { const d = el('defs', {}, svg); ['#5A6488', '#22D3EE', '#F472B6', '#FB923C', '#A3E635', '#C4B5FD', '#FACC15', '#60A5FA'].forEach(c => { const m = el('marker', { id: 'la' + c.slice(1), viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 9, markerHeight: 9, markerUnits: 'userSpaceOnUse', orient: 'auto' }, d); el('path', { d: 'M0 0 L10 5 L0 10 z', fill: c }, m); }); }
  const arr = (p, x0, y0, x1, y1, c = '#5A6488', w = 2) => el('line', { x1: x0, y1: y0, x2: x1, y2: y1, stroke: c, 'stroke-width': w, 'marker-end': `url(#la${c.slice(1)})` }, p);
  const curve = (p, x0, y0, x1, y1, c = '#5A6488', w = 2) => el('path', { d: `M ${x0} ${y0} C ${(x0 + x1) / 2} ${y0}, ${(x0 + x1) / 2} ${y1}, ${x1} ${y1}`, stroke: c, 'stroke-width': w, fill: 'none', 'marker-end': `url(#la${c.slice(1)})` }, p);
  const mix = (a, b, t) => { const p = h => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16)); const A = p(a), B = p(b); return '#' + A.map((x, k) => Math.round(x + (B[k] - x) * t).toString(16).padStart(2, '0')).join(''); };
  const vcol = (v, r) => mix('#1A2340', v >= 0 ? '#F97316' : '#3B82F6', 0.18 + 0.82 * Math.sqrt(Math.min(1, Math.abs(v) / (r || 1))));
  const maxAbs = (...arrs) => Math.max(1e-9, ...arrs.flat(3).filter(Number.isFinite).map(Math.abs));
  const norm2 = v => Math.hypot(...v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const pct = p => (p >= 0.995 ? '>99' : p < 0.005 ? '<1' : Math.round(p * 100)) + '%';
  const range = n => [...Array(n).keys()];
  const showNums = () => lvl >= 1;

  /* barras horizontais de um vetor: uma linha por coordenada, zero no meio */
  function vbars(g, x, y, w, vals, R, o = {}) {
    const n = vals.length, rh = o.rh || Math.min(24, (o.h || 260) / n), cx = x + w / 2;
    if (o.title) tx(g, o.title, cx, y - 16, { fill: o.tcol || '#EAF0FF', size: o.tsize || 13.5, weight: 700 });
    el('line', { x1: cx, y1: y - 4, x2: cx, y2: y + n * rh, stroke: '#3A4670' }, g);
    vals.forEach((v, j) => { const yy = y + j * rh, bw = (w / 2 - 4) * Math.max(-1, Math.min(1, v / R));
      el('rect', { x: bw >= 0 ? cx : cx + bw, y: yy + 2, width: Math.max(1, Math.abs(bw)), height: rh - 4, rx: 3, fill: o.colorFn ? o.colorFn(j, v) : vcol(v, R), opacity: o.op == null ? 1 : o.op }, g);
      if (o.labels !== false && rh >= 11) tx(g, (o.lab || (k => 'd' + (k + 1)))(j), x - 6, yy + rh / 2, { anchor: 'end', size: Math.min(11, rh * 0.6), fill: '#7D88AF', mono: true });
      if (showNums() && rh >= 13 && o.nums !== false) tx(g, fmt(v, 2), x + w + 6, yy + rh / 2, { anchor: 'start', size: Math.min(11, rh * 0.55), fill: v >= 0 ? '#FDBA74' : '#93C5FD', mono: true }); });
    return y + n * rh;
  }
  /* caixa “máquina” no meio */
  function machine(g, x, y, w, h, title, sub, col) { el('rect', { x, y, width: w, height: h, rx: 16, fill: col + '14', stroke: col, 'stroke-width': 1.5 }, g); tx(g, title, x + w / 2, y + 22, { fill: col, size: 14, weight: 700 }); if (sub) tx(g, sub, x + w / 2, y + 42, { fill: '#8A94B8', size: 11.5 }); }
  const colHead = (g, s, x, col) => tx(g, s, x, 22, { fill: col || '#8A94B8', size: 11, weight: 700 });

  /* previsão (top 3) da última palavra */
  const top3 = tr => { const p = tr.probs[tr.T - 1]; return p.map((v, j) => [v, j]).sort((a, b) => b[0] - a[0]).slice(0, 3).map(([v, j]) => [M.VOCAB[j], v]); };
  const run = (model, flags) => E.forward(model, W.S.ids, Object.assign({}, W.FLAGS, flags || {}));
  const cloneModel = () => (typeof structuredClone === 'function' ? structuredClone(W.S.model) : JSON.parse(JSON.stringify(W.S.model)));

  // Celular: o desenho tem 400 de largura, quase 1 para 1 com a tela, e as partes que ficavam lado a lado vão uma embaixo da outra.
  // `parte` cria um grupo com a sua própria posição: o que estava em x0 vai para a borda esquerda, na altura y.
  const EW = 400, em = () => innerWidth <= 640;
  const parte = (g, x0, y, k = 1) => el('g', { transform: `translate(${-x0 * k} ${y}) scale(${k})` }, g);

  // o Laboratório (lab.js) desenha com as mesmas peças
  W.svg = { el, tx, arr, curve, mix, vcol, maxAbs, pct, range, arrowDefs, esc };

  /* ---------- as camadas ---------- */
  const K = {};

  /* ===== NORMALIZAÇÃO ===== */
  function normCtx(c) {
    const L = c.tr.layers[c.l], which = O.which;
    const ln = which === 'f' ? c.tr.lnf : which === 2 ? L.ln2 : L.ln1;
    const xin = which === 'f' ? c.tr.layers[c.tr.layers.length - 1].out : which === 2 ? L.mid : L.in;
    const p = which === 'f' ? W.S.model.lnf : which === 2 ? W.S.model.blocks[c.l].ln2 : W.S.model.blocks[c.l].ln1;
    return { ln, xin, p };
  }
  K.norm = {
    title: c => (O.which === 'f' ? 'Normalização final' : `Bloco ${c.l + 1} · Normalização ${O.which === 2 ? '2 (antes da MLP)' : '1 (antes da atenção)'}`),
    col: COL.norm,
    q: 'Deixa todas as palavras no mesmo “volume” antes da próxima conta.',
    why: 'A conta seguinte multiplica vetores (q·k, x·W). Se uma palavra chega com números enormes e outra com números pequenos, a grande domina tudo. A normalização põe todas na mesma escala, sem mudar a forma de cada uma.',
    tmax: 3, tlabels: ['original', '1 · centralizar', '2 · escalar', '3 · ajustar (γ, β)'],
    texts: [
      c => `Três movimentos, um de cada vez. Primeiro, todos os números de “${c.words[tok]}” deslizam juntos até a média ficar no zero. Depois, são aproximados ou afastados até o espalhamento típico valer 1. Por fim, cada coordenada recebe um ajuste fino aprendido no treino. Arraste o controle para ver.`,
      c => { const { ln } = normCtx(c), r = ln.rows[tok]; return `Média μ = ${fmt(r.mean, 3)}: subtraída de cada número. Desvio padrão σ = ${fmt(r.std, 3)}: cada número é dividido por ele. Depois, cada coordenada j é multiplicada por γⱼ e somada a βⱼ (aprendidos). A ordem dos números não muda: o maior continua o maior até o passo 3.`; },
      () => 'Fórmula completa (por palavra, sobre as suas d coordenadas):',
    ],
    tex: c => { const { ln } = normCtx(c), r = ln.rows[tok]; return `\\mu = \\tfrac{1}{d}\\sum_j x_j = ${fmt(r.mean, 2)},\\quad \\sigma = \\sqrt{\\tfrac{1}{d}\\sum_j (x_j-\\mu)^2+\\varepsilon} = ${fmt(r.std, 2)},\\quad y_j = \\gamma_j\\,\\frac{x_j-\\mu}{\\sigma} + \\beta_j`; },
    draw(g, c) {
      const { ln, xin, p } = normCtx(c), r = ln.rows[tok], d = xin[tok].length, t = tval;
      const st = [xin[tok], r.centered, r.xhat, r.y];
      const at = j => { const k = Math.min(2, Math.floor(t)), f = t - k; return k >= 3 ? st[3][j] : lerp(st[k][j], st[Math.min(3, k + 1)][j], f); };
      const m = em(), cxg = m ? EW / 2 : SW / 2, R = maxAbs(st) * 1.08, x0 = m ? 34 : 110, x1 = m ? 296 : 990, X = v => (x0 + x1) / 2 + v / R * (x1 - x0) / 2;
      const top = 70, lh = Math.min(30, 270 / d), bot = top + d * lh;
      colHead(g, m ? `RETA NUMÉRICA de “${c.words[tok]}”` : `RETA NUMÉRICA · uma linha por coordenada de “${c.words[tok]}”`, cxg, COL.norm);
      // faixa ±1 (alvo) e marcadores
      const band = t >= 2 ? [-1, 1] : (() => { const mu = t < 1 ? lerp(r.mean, 0, t) : 0, sg = t < 1 ? r.std : lerp(r.std, 1, t - 1); return [mu - sg, mu + sg]; })();
      el('rect', { x: X(band[0]), y: top - 10, width: Math.max(1, X(band[1]) - X(band[0])), height: bot - top + 20, fill: COL.norm + '14', stroke: COL.norm + '55', 'stroke-dasharray': '4 4', rx: 6 }, g);
      tx(g, t >= 2 ? 'espalhamento = 1' : `±σ (σ = ${fmt(t < 1 ? r.std : lerp(r.std, 1, t - 1), 2)})`, m ? EW - 6 : X(band[1]) + 6, top - 18, { anchor: m ? 'end' : 'start', fill: COL.norm, size: 11.5, weight: 600 });
      el('line', { x1: X(0), y1: top - 14, x2: X(0), y2: bot + 14, stroke: '#7D88AF', 'stroke-width': 1.5 }, g); tx(g, '0', X(0), bot + 26, { fill: '#8A94B8', mono: true, size: 11 });
      const mu = t < 1 ? lerp(r.mean, 0, t) : (t < 2 ? 0 : range(d).reduce((a, j) => a + at(j), 0) / d);
      el('line', { x1: X(mu), y1: top - 14, x2: X(mu), y2: bot + 6, stroke: '#FACC15', 'stroke-width': 2 }, g); tx(g, `μ ${showNums() ? fmt(mu, 2) : ''}`, m ? Math.max(40, Math.min(X(mu), 230)) : X(mu), top - 24, { fill: '#FACC15', size: 12, weight: 700 });
      range(d).forEach(j => { const y = top + j * lh + lh / 2, v = at(j);
        el('line', { x1: x0, y1: y, x2: x1, y2: y, stroke: '#141C38' }, g);
        el('line', { x1: X(st[0][j]), y1: y, x2: X(v), y2: y, stroke: '#3A4670', 'stroke-dasharray': '2 3' }, g);
        el('circle', { cx: X(v), cy: y, r: Math.min(8, lh * 0.32), fill: vcol(v, R / 1.08), stroke: '#EAF0FF', 'stroke-width': 1.2 }, g);
        if (lh >= 14) tx(g, 'd' + (j + 1), x0 - 10, y, { anchor: 'end', fill: '#7D88AF', size: 11, mono: true });
        if (showNums() && lh >= 16) tx(g, fmt(v, 2), X(v), y - Math.min(13, lh * 0.45), { fill: '#C9D3F5', size: 10.5, mono: true });
        if (t > 2 && lvl >= 1 && lh >= 16) tx(g, `γ ${fmt(p.g[j], 1)}  β ${fmt(p.b[j], 1)}`, m ? x1 + 4 : x1 - 6, y, { anchor: 'start', fill: '#A5B4D6', size: 11.5, mono: true }); });
      // medidor de volume das palavras
      const y2 = bot + 50; tx(g, m ? 'VOLUME de cada palavra · antes → depois' : 'VOLUME (tamanho do vetor) de cada palavra · antes → depois', cxg, y2, { fill: '#8A94B8', size: 11, weight: 700 });
      const nb = c.T, bw = Math.min(150, (m ? 390 : 900) / nb), mxN = Math.max(...range(nb).map(i => Math.max(norm2(xin[i]), norm2(ln.rows[i].xhat))));
      range(nb).forEach(i => { const x = cxg + (i - (nb - 1) / 2) * bw, h1 = 46 * norm2(xin[i]) / mxN, h2 = 46 * norm2(t >= 2 ? ln.rows[i].xhat : xin[i]) / mxN, yb = y2 + 66;
        el('rect', { x: x - 22, y: yb - h1, width: 18, height: h1, rx: 3, fill: '#3A4670' }, g); el('rect', { x: x + 2, y: yb - h2, width: 18, height: h2, rx: 3, fill: i === tok ? COL.norm : COL.norm + '88' }, g);
        tx(g, c.words[i], x, yb + 12 + (m && nb > 5 && i % 2 ? 15 : 0), { size: 11.5, mono: true, fill: i === tok ? '#EAF0FF' : '#8A94B8' }); });
    },
    ablate: { label: 'normalizações (todas)', flags: { norm: 'none' },
      extra: (on, off) => `Tamanho do vetor de “${W.S.words[W.S.words.length - 1]}” ao fim de cada bloco: com normalização ${on.layers.map(L => fmt(norm2(L.out[on.T - 1]), 1)).join(' → ')}; sem: ${off.layers.map(L => fmt(norm2(L.out[off.T - 1]), 1)).join(' → ')}.` },
    quiz: { q: 'Depois de centralizar e escalar (passos 1 e 2), qual coordenada fica com o maior número?', opts: ['a mesma que era a maior antes', 'outra qualquer', 'todas ficam iguais a 1'], a: 0, why: 'Subtrair a mesma média de todos e dividir todos pelo mesmo σ não muda a ordem. Só o passo 3 (γ, β), que é por coordenada, pode mudar.' },
    faq: [
      ['Normalizar corta os valores em [−1, 1]?', 'Não. O espalhamento típico vira 1, mas um número pode passar disso (veja os pontos fora da faixa). E depois γ e β podem esticar de novo.'],
      ['O que são γ e β?', 'Dois parâmetros por coordenada, aprendidos no treino. Eles deixam o modelo desfazer parte da normalização onde for útil: aumentar uma coordenada importante, deslocar outra. Sem eles, toda saída teria média 0 e espalhamento 1 à força.'],
      ['Por que vem antes da atenção e da MLP?', 'É a escolha do GPT-2 (Pre-LN): normalizar a entrada de cada sub-camada deixa o treino mais estável em modelos profundos. O Transformer original normalizava depois da soma do residual.'],
      ['É a mesma conta para todas as palavras?', 'Sim, mas cada palavra usa a sua própria média e o seu próprio σ (calculados nos números dela). γ e β são os mesmos para todas.'],
    ],
  };

  /* ===== RESIDUAL ===== */
  function resParts(c) {
    const tr = c.tr, i = tok, parts = [{ n: 'palavra (E)', v: tr.X0[i], col: '#60A5FA' }, { n: 'posição (P)', v: tr.P[i], col: '#FACC15' }];
    const cols = ['#F472B6', '#A3E635', '#E879F9', '#4ADE80', '#FB7185', '#BEF264'];
    let cur = null;
    tr.layers.forEach((L, l) => { [['atenção', L.attnOut], ['MLP', L.mlpOut]].forEach(([nm, v], k) => { const idx = 2 * l + k, isCur = l === c.l && k === O.which - 1, after = l > c.l || (l === c.l && k > O.which - 1);
      parts.push({ n: `Δ ${nm} ${l + 1}`, v: v[i], col: cols[idx % cols.length], cur: isCur, after }); if (isCur) cur = parts.length - 1; }); });
    return { parts, cur };
  }
  K.residual = {
    title: c => `Bloco ${c.l + 1} · Residual ${O.which} (soma depois ${O.which === 1 ? 'da atenção' : 'da MLP'})`,
    col: COL.res,
    q: 'Soma o ajuste da camada ao vetor, em vez de substituir o vetor.',
    why: 'Cada camada só escreve um pequeno ajuste (Δ) numa “esteira” que atravessa o modelo inteiro. Nada do que já estava lá é apagado: a palavra nunca esquece quem era, e cada camada só precisa aprender o que acrescentar.',
    tmax: 1, tlabels: ['antes da soma', 'depois da soma'],
    texts: [
      c => `A esteira leva o vetor de “${c.words[tok]}” do começo ao fim. ${O.which === 1 ? 'A atenção' : 'A MLP'} leu da esteira, calculou e devolveu um ajuste Δ, que é somado. Embaixo, cada número do vetor está dividido em fatias coloridas: quanto veio de cada lugar. Arraste para somar o Δ desta etapa.`,
      c => { const { parts, cur } = resParts(c); return `Como tudo é soma, o vetor neste ponto é exatamente a soma das fatias: palavra + posição + todos os Δ até aqui. O Δ desta etapa tem tamanho ${fmt(norm2(parts[cur].v), 2)}; o vetor que já estava na esteira, ${fmt(norm2(parts.slice(0, cur).reduce((a, p) => a.map((x, j) => x + p.v[j]), parts[0].v.map(() => 0))), 2)}.`; },
      () => 'Fórmula (para cada palavra):',
    ],
    tex: () => (O.which === 1 ? 'x \\leftarrow x + \\mathrm{Atenção}(\\mathrm{Norm}_1(x))' : 'x \\leftarrow x + \\mathrm{MLP}(\\mathrm{Norm}_2(x))'),
    draw(g, c) {
      const { parts, cur } = resParts(c), t = tval, Lb = c.tr.layers.length, m = em(), cxg = m ? EW / 2 : SW / 2;
      // esteira
      colHead(g, m ? 'A ESTEIRA · cada desvio soma um ajuste' : 'A ESTEIRA (corrente residual) · cada desvio lê, calcula e soma um ajuste', cxg, COL.res);
      const yb = m ? 112 : 128, xs = m ? 40 : 70, xe = m ? 360 : 1030; el('rect', { x: xs, y: yb - 11, width: xe - xs, height: 22, rx: 11, fill: COL.res + '26', stroke: COL.res + '88' }, g);
      tx(g, 'E + P', xs - 4, yb, { anchor: 'end', fill: '#EAF0FF', size: 12, weight: 700 }); tx(g, 'saída', xe + 6, yb, { anchor: 'start', fill: '#EAF0FF', size: 12, weight: 700 });
      const n = 2 * Lb, seg = (xe - xs - (m ? 6 : 60)) / n, f = Math.min(1, seg / 76), D = q => q * f; // f: com muitas camadas, os desvios encolhem para caber
      range(n).forEach(k => { const l = Math.floor(k / 2), isA = k % 2 === 0, x = xs + (m ? 0 : 40) + seg * (k + 0.5), isCur = l === c.l && k % 2 === O.which - 1, col = isCur ? COL.res : '#7D88AF';
        el('path', { d: `M ${x - D(34)} ${yb - 11} C ${x - D(34)} ${yb - 50}, ${x - D(30)} ${yb - 52}, ${x - D(26)} ${yb - 52}`, stroke: col, 'stroke-width': isCur ? 2.5 : 1.5, fill: 'none' }, g);
        el('rect', { x: x - D(26), y: yb - 66, width: D(52), height: 28, rx: 8, fill: isCur ? COL.res + '33' : '#0D1430', stroke: col }, g);
        tx(g, f < 0.85 ? (isA ? `A${l + 1}` : `M${l + 1}`) : isA ? `Atn ${l + 1}` : `MLP ${l + 1}`, x, yb - 52, { fill: isCur ? '#EAF0FF' : '#8A94B8', size: 11, weight: 700 });
        el('path', { d: `M ${x + D(26)} ${yb - 52} C ${x + D(30)} ${yb - 52}, ${x + D(34)} ${yb - 50}, ${x + D(34)} ${yb - 13}`, stroke: col, 'stroke-width': isCur ? 2.5 : 1.5, fill: 'none', 'marker-end': `url(#la${(isCur ? COL.res : '#7D88AF').slice(1)})` }, g);
        tx(g, '+', x + D(34), yb, { fill: isCur ? '#EAF0FF' : '#8A94B8', size: 14, weight: 800 });
        if (isCur) tx(g, 'você está aqui', m ? Math.max(48, Math.min(x, EW - 48)) : x, yb + 26, { fill: COL.res, size: 11, weight: 700 }); });
      // contribuições empilhadas, por coordenada
      const d = parts[0].v.length, top = m ? 192 : 186, lh = Math.min(26, 220 / d), cx = m ? 178 : SW / 2 + 40, lado = m ? 146 : 400;
      const shown = parts.map((p, k) => ({ ...p, w: p.after ? 0 : p.cur ? t : 1 }));
      let R = 1e-9; range(d).forEach(j => { let pos = 0, neg = 0; shown.forEach(p => { const v = p.v[j] * (p.after ? 0 : 1); if (v > 0) pos += v; else neg += v; }); R = Math.max(R, pos, -neg); });
      const sc = (lado - (m ? 6 : 20)) / R;
      tx(g, `DE ONDE VEIO CADA NÚMERO de “${c.words[tok]}”${m ? '' : ' neste ponto'}`, cxg, top - 18, { fill: '#8A94B8', size: 11, weight: 700 });
      el('line', { x1: cx, y1: top - 6, x2: cx, y2: top + d * lh + 4, stroke: '#7D88AF' }, g);
      range(d).forEach(j => { const y = top + j * lh; let pos = 0, neg = 0, tot = 0;
        tx(g, 'd' + (j + 1), cx - lado, y + lh / 2, { anchor: 'end', size: 11, fill: '#7D88AF', mono: true });
        shown.forEach(p => { if (!p.w) return; const v = p.v[j] * p.w; tot += v; const w = Math.abs(v) * sc; if (v >= 0) { el('rect', { x: cx + pos, y: y + 3, width: w, height: lh - 6, fill: p.col, opacity: p.cur ? 1 : 0.75 }, g); pos += w; } else { neg += w; el('rect', { x: cx - neg, y: y + 3, width: w, height: lh - 6, fill: p.col, opacity: p.cur ? 1 : 0.75 }, g); } });
        el('line', { x1: cx + tot * sc, y1: y + 1, x2: cx + tot * sc, y2: y + lh - 1, stroke: '#FFFFFF', 'stroke-width': 2.5 }, g);
        if (showNums() && lh >= 15) tx(g, `= ${fmt(tot, 2)}`, cx + lado + (m ? 4 : 0), y + lh / 2, { anchor: 'start', size: 11, fill: '#EAF0FF', mono: true }); });
      // legenda
      let lx = m ? 10 : 120, ly = top + d * lh + 24; shown.forEach(p => { if (p.after) return; if (m && lx > 10 && lx + (p.n.length + (p.cur ? 14 : 0)) * 6.6 + 17 > EW) { lx = 10; ly += 22; } el('rect', { x: lx, y: ly - 6, width: 12, height: 12, rx: 3, fill: p.col }, g); const s = p.n + (p.cur ? ' ← esta etapa' : ''); tx(g, s, lx + 17, ly, { anchor: 'start', size: 11.5, fill: p.cur ? '#EAF0FF' : '#A5B4D6', weight: p.cur ? 700 : 500 }); lx += s.length * 6.6 + 34; });
      const cheio = m || lx > 870; tx(g, 'linha branca = total', m ? 10 : cheio ? 120 : 1000, cheio ? ly + 24 : ly, { anchor: cheio ? 'start' : 'end', size: 11, fill: '#8A94B8' });
    },
    ablate: { label: 'somas residuais (todas)', flags: { residual: false },
      extra: (on, off) => { const i = on.T - 1, cos = (a, b) => a.reduce((s, x, j) => s + x * b[j], 0) / (norm2(a) * norm2(b) + 1e-9); return `Quanto o vetor final de “${W.S.words[i]}” ainda lembra a própria palavra (cosseno com E): com residual ${fmt(cos(on.layers[on.layers.length - 1].out[i], on.X0[i]), 2)}; sem: ${fmt(cos(off.layers[off.layers.length - 1].out[i], off.X0[i]), 2)}.`; } },
    quiz: { q: 'Se a camada devolvesse um ajuste Δ = 0, o que sairia desta soma?', opts: ['zero', 'exatamente o vetor que entrou', 'um vetor aleatório'], a: 1, why: 'x + 0 = x. Por isso uma camada que “não tem nada a dizer” simplesmente deixa a palavra passar intacta. Sem residual, Δ = 0 apagaria a palavra.' },
    faq: [
      ['Por que somar, em vez de substituir?', 'Para nada se perder. A identidade da palavra e o que as camadas anteriores descobriram continuam na esteira; cada camada só acrescenta. Fica mais fácil aprender “um ajuste” do que “o vetor inteiro de novo”.'],
      ['Isso ajuda no treino?', 'Muito. No treino o erro volta do fim para o começo (gradiente). A soma é um atalho por onde ele passa direto, sem enfraquecer, mesmo com dezenas de blocos. Sem atalhos, modelos profundos quase não aprendem.'],
      ['O vetor não fica cada vez maior?', 'Tende a crescer, sim (veja o tamanho na seção “desligar” da normalização). Por isso cada sub-camada lê através de uma normalização: ela vê o vetor numa escala padrão, mesmo que a esteira cresça.'],
    ],
    link: 'residual',
  };

  /* ===== EMBEDDING ===== */
  const cosine = (a, b) => a.reduce((s2, x, j) => s2 + x * b[j], 0) / (norm2(a) * norm2(b) + 1e-9);
  function swapWord(i, newId) { const ws = W.S.words.slice(); ws[i] = M.VOCAB[newId]; W.S.text = ws.join(' ').replace(/ \./g, ' .'); const inp = $('#sent'); if (inp) inp.value = W.S.text; W.compute(); render(); }
  K.lookup = {
    title: () => 'Embedding: palavra → números', col: '#60A5FA',
    q: 'Cada palavra é trocada pela sua linha numa tabela de números aprendida no treino.',
    why: 'O modelo só sabe fazer contas. A tabela E tem uma linha por palavra do vocabulário; ler a frase é procurar a linha de cada palavra e copiá-la. Não há conta nenhuma aqui, só consulta.',
    tmax: 1, tlabels: ['procurar a linha', 'copiar'],
    hint: c => `Clique numa linha da tabela para trocar “${c.words[tok]}” por outra palavra. Passe o mouse numa linha para ver as palavras de números parecidos.`,
    texts: [c => ''],
    tex: c => `x_{\\text{${c.words[tok]}}} = E[${W.S.ids[tok]}] = (${W.S.model.E[W.S.ids[tok]].map(v => fmt(v, 2)).join(',\\ ')})`,
    draw(g, c) {
      const Em = W.S.model.E, V = Em.length, d = c.cfg.d, ids = W.S.ids, R = maxAbs(Em), t = tval, T = c.T;
      const mean = Em[0].map((_, j) => Em.reduce((a2, r) => a2 + r[j], 0) / V);
      // tabela
      const viz = c2 => Em.map((r2, q) => [cosine(r2, Em[c2]), q]).filter(x => x[1] !== c2 && x[1] !== 0).sort((a2, b2) => b2[0] - a2[0]).slice(0, 3).map(x => x[1]), m = em(), vis = m ? W.vis(viz(ids[tok]), 14) : W.vis(viz(ids[tok])), nr = vis.length, rh = m ? 21 : 13.5, x0 = m ? 126 : 420, cw = Math.min(50, (m ? 270 : 300) / d), ty = 58, rowY = r => ty + (typeof r === 'number' ? vis.indexOf(r) : nr) * rh, tw = d * cw, linhas = Math.ceil(T / 4), g0 = g, yT = 66 + linhas * 70;
      if (m) g = parte(g0, 0, yT); // no celular: a frase, a tabela, o resultado, de cima para baixo
      tx(g, `TABELA E`, x0 + tw / 2, 18, { fill: '#60A5FA', size: 13, weight: 700 }); tx(g, nr < V ? `${nr} das ${V} linhas (uma por palavra) × ${d} colunas` : `${V} linhas (uma por palavra) × ${d} colunas`, m ? EW / 2 : x0 + tw / 2, 36, { fill: '#8A94B8', size: 11.5 });
      range(d).forEach(j => tx(g, 'd' + (j + 1), x0 + j * cw + cw / 2, ty - 8, { size: 10, fill: '#7D88AF', mono: true }));
      const used = new Map(); ids.forEach((id, i) => { if (!used.has(id)) used.set(id, i); });
      const hov = hoverRow, sims = hov != null ? viz(hov) : [];
      const rowG = [];
      vis.forEach(r => { const row = Em[r], y = rowY(r), ui = used.get(r), isSel = r === ids[tok], gg = el('g', { class: 'lvrow' }, g); rowG.push(gg);
        if (isSel || r === hov) el('rect', { x: x0 - 126, y: y - 1, width: tw + 130, height: rh, rx: 4, fill: r === hov ? '#60A5FA22' : '#FFFFFF12' }, gg);
        tx(gg, M.VOCAB[r], x0 - 8, y + rh / 2, { anchor: 'end', size: 12, mono: true, fill: isSel ? '#FFFFFF' : ui != null ? W.tokColor(ui) : sims.includes(r) ? '#93C5FD' : '#7D88AF', weight: ui != null || sims.includes(r) ? 700 : 500 });
        tx(gg, String(r), x0 - 120, y + rh / 2, { anchor: 'start', size: 9.5, mono: true, fill: '#7D88AF' });
        if (sims.includes(r)) tx(gg, '≈', x0 + tw + 10, y + rh / 2, { anchor: 'start', size: 13, fill: '#93C5FD', weight: 700 });
        row.forEach((v, j) => { el('rect', { x: x0 + j * cw, y: y + 1, width: cw - 2, height: rh - 2, rx: 2, fill: vcol(v, R), opacity: ui != null || r === hov ? 1 : 0.5, 'data-cell': `${r}:${j}` }, gg);
          if (cw >= 40 && (ui != null || r === hov)) tx(gg, fmt(v, 2), x0 + j * cw + cw / 2 - 1, y + rh / 2, { size: 9.5, mono: true, fill: '#FFFFFF' }); });
        el('rect', { x: x0 - 126, y, width: tw + 130, height: rh, fill: 'transparent', style: 'cursor:pointer' }, gg);
        gg.addEventListener('mouseenter', () => { if (hoverRow !== r) { hoverRow = r; drawStage(); } });
        const swap = () => { if (r !== 0 && r !== ids[tok]) { hoverRow = null; swapWord(tok, r); } }; if (r !== 0) W.press(gg, `Trocar por ${M.VOCAB[r]}`, swap); });
      g.addEventListener('mouseleave', () => { if (hoverRow != null) { hoverRow = null; drawStage(); } });
      if (hov != null) tx(g, hov === 0 ? '<unk>: a linha usada para qualquer palavra fora do vocabulário' : `números parecidos com “${M.VOCAB[hov]}”: ${sims.map(k2 => M.VOCAB[k2]).join(', ')}${!m && hov !== ids[tok] && hov !== 0 ? `  ·  clique para trocar “${c.words[tok]}” por “${M.VOCAB[hov]}”` : ''}`, m ? EW / 2 : x0 + tw / 2, rowY(null) + 16, { size: 12, fill: '#93C5FD', weight: 600 });
      // a frase (esquerda)
      const sg = Math.min(60, 380 / T), sy = i => (m ? 62 + (i / 4 | 0) * 70 : 90 + i * sg), px = i => (m ? 50 + (i % 4) * 100 : 110); if (m) g = parte(g0, 0, 0);
      tx(g, 'A FRASE', m ? EW / 2 : 110, 18, { fill: '#8A94B8', size: 11, weight: 700 });
      c.words.forEach((w, i) => { const y = sy(i), sel = i === tok, wd = Math.min(m ? 94 : 150, w.length * 10 + (m ? 16 : 28)), gg = el('g', { style: 'cursor:pointer' }, g);
        el('rect', { x: px(i) - wd / 2, y: y - 17, width: wd, height: 34, rx: 10, fill: sel ? W.tokColor(i) : '#141C3C', stroke: W.tokColor(i), 'stroke-width': sel ? 0 : 1.5 }, gg);
        tx(gg, w, px(i), y + 1, { size: m ? Math.min(15, 84 / (w.length * 0.6)) : 15, mono: true, weight: 700, fill: sel ? '#04121A' : '#EAF0FF' });
        tx(gg, ids[i] ? `linha ${ids[i]}` : m ? 'desconhecida' : 'fora do vocabulário', px(i), y + 27, { size: 10.5, fill: ids[i] ? '#8A94B8' : '#FCA5A5' });
        W.press(gg, `Escolher a palavra ${i + 1}: ${w}`, () => { tok = i; syncChips(); drawStage(); });
        if (m) return; const ry = rowY(ids[i]) + rh / 2, lx = x0 - 126;
        el('path', { d: `M ${110 + wd / 2 + 4} ${y} C ${(110 + wd / 2 + lx) / 2} ${y}, ${(110 + wd / 2 + lx) / 2} ${ry}, ${lx - 4} ${ry}`, stroke: W.tokColor(i), 'stroke-width': sel ? 3 : 1.5, fill: 'none', opacity: sel ? 1 : 0.5 }, g); });
      // resultado (direita)
      if (m) g = parte(g0, 0, yT + ty + nr * rh + 40);
      const x1 = m ? 96 : Math.max(800, x0 + tw + 150), cw2 = Math.min(62, ((m ? 396 : 1085) - x1) / d), rg = Math.min(46, 380 / T), ry0 = 90;
      tx(g, 'A FRASE VIRA UMA TABELA', m ? EW / 2 : x1 + d * cw2 / 2, 18, { fill: '#8A94B8', size: 11, weight: 700 }); tx(g, `${T} linhas (uma por palavra) × ${d} colunas`, m ? EW / 2 : x1 + d * cw2 / 2, 36, { fill: '#8A94B8', size: 11.5 });
      range(d).forEach(j => tx(g, 'd' + (j + 1), x1 + j * cw2 + cw2 / 2, ry0 - 22, { size: 10, fill: '#7D88AF', mono: true }));
      c.words.forEach((w, i) => { const y = ry0 + i * rg, sel = i === tok, src = abl ? mean : Em[ids[i]], hh = Math.min(34, rg - 8);
        tx(g, w, x1 - 10, y + hh / 2, { anchor: 'end', size: 13, mono: true, weight: 700, fill: W.tokColor(i) });
        const sx = x0 + tw + 4, sy2 = rowY(ids[i]) + rh / 2, len = Math.hypot(x1 - 70 - sx, y + hh / 2 - sy2) * 1.25;
        if (!m) el('path', { d: `M ${sx} ${sy2} C ${(sx + x1 - 70) / 2} ${sy2}, ${(sx + x1 - 70) / 2} ${y + hh / 2}, ${x1 - 70} ${y + hh / 2}`, stroke: W.tokColor(i), 'stroke-width': sel ? 3 : 1.5, fill: 'none', opacity: sel ? 1 : 0.5, 'stroke-dasharray': len, 'stroke-dashoffset': len * (1 - t) }, g);
        src.forEach((v, j) => { const cell = el('rect', { x: x1 + j * cw2, y, width: cw2 - 3, height: hh, rx: 5, fill: vcol(v, R), opacity: t, stroke: sel ? '#FFFFFF' : 'none', 'stroke-width': sel ? 1 : 0, style: 'cursor:help' }, g);
          if (cw2 >= (m ? 36 : 38)) tx(g, fmt(v, 2), x1 + j * cw2 + cw2 / 2 - 1.5, y + hh / 2, { size: 11, mono: true, fill: '#FFFFFF', op: t });
          cell.addEventListener('mouseenter', () => { const tc = g0.querySelector(`[data-cell="${ids[i]}:${j}"]`); if (tc) { tc.setAttribute('stroke', '#FFFFFF'); tc.setAttribute('stroke-width', 2.5); tc.setAttribute('opacity', 1); } cell.setAttribute('stroke', '#FFFFFF'); cell.setAttribute('stroke-width', 2.5); });
          cell.addEventListener('mouseleave', () => { const tc = g0.querySelector(`[data-cell="${ids[i]}:${j}"]`); if (tc) { tc.setAttribute('stroke', 'none'); } cell.setAttribute('stroke', sel ? '#FFFFFF' : 'none'); cell.setAttribute('stroke-width', sel ? 1 : 0); }); }); });
      if (abl) tx(g, 'sem a tabela: todas as palavras viram o mesmo vetor', x1 + d * cw2 / 2, ry0 + T * rg + 10, { size: 12, fill: '#FCA5A5', weight: 600 });
      else if (t > 0.9 && !m) tx(g, 'passe o mouse: cada número é uma cópia da tabela', Math.min(SW - 150, x1 + d * cw2 / 2), ry0 + T * rg + 10, { size: 11.5, fill: '#7D88AF' });
    },
    ablate: { label: 'tabela E', model: m => { const mean = m.E[0].map((_, j) => m.E.reduce((a2, r) => a2 + r[j], 0) / m.E.length); m.Wout = m.E[0].map((_, j) => m.E.map(r => r[j])); m.E = m.E.map(() => mean.slice()); return m; }, flags: { tie: false },
      extra: () => 'Sem a tabela, o modelo não sabe qual palavra é cada uma, só a posição.' },
    faq: [['Quem escreveu esses números?', 'Ninguém escolheu: começaram aleatórios e o treino foi ajustando até as previsões melhorarem.'], ['O que cada coluna significa?', 'Não há um significado fixo e legível por coluna. O que importa é a posição relativa das palavras: palavras usadas de forma parecida acabam com números parecidos (passe o mouse numa linha da tabela).'], ['“gato” em outra frase vira os mesmos números?', 'Sim. A tabela não olha o contexto; quem mistura o contexto são as camadas de atenção, depois.'], ['E uma palavra que não está na tabela?', 'Aqui ela vira <unk> (linha 0). O GPT-2 evita isso quebrando o texto em pedaços de palavra (tokens BPE), então qualquer texto tem representação.']],
  };

  /* ===== POSIÇÃO ===== */
  K.posicao = {
    title: () => 'Posição: onde a palavra está na frase', col: '#FACC15',
    q: 'Soma um vetor que marca o lugar da palavra na frase.',
    why: 'Sem isso, o modelo veria um saco de palavras. O vetor de posição depende só do lugar (1ª, 2ª, …), não da palavra, e é aprendido no treino.',
    tmax: 1, tlabels: ['só a palavra', 'palavra + posição'],
    texts: [c => `“${c.words[tok]}” está na posição ${tok + 1}. O vetor da palavra (azul) recebe o vetor dessa posição (amarelo). Embaixo: a mesma palavra em outras posições daria vetores diferentes.`, c => `X = E[${W.S.ids[tok]}] + P[${tok}]. A tabela P tem ${M.CFG.T} linhas (o contexto máximo) × ${c.cfg.d} números.`, () => 'Fórmula:'],
    tex: () => `x_i = E[\\text{id}_i] + P[i]`,
    draw(g, c) {
      const e = c.tr.X0[tok], p = c.tr.P[tok], x = c.tr.X[tok], t = tval, R = maxAbs(e, p, x), d = e.length, m = em(), g0 = g, hb = 70 + d * Math.min(24, 200 / d) + 26, partes = [[10], [360], [720]].map(([x9], k) => (m ? parte(g0, x9, k * hb) : g0));
      g = partes[0]; colHead(g, 'PALAVRA', 170, '#60A5FA'); colHead(partes[1], 'POSIÇÃO', 520, '#FACC15'); colHead(partes[2], 'SOMA', 880, '#EAF0FF');
      vbars(g, 60, 70, 220, e, R, { title: `E[“${c.words[tok]}”]`, h: 200 });
      const ym = 70 + d * Math.min(24, 200 / d) / 2;
      g = partes[1]; tx(g, '+', m ? 462 : 345, m ? 21 : ym, { size: 30, fill: '#FACC15', weight: 800 });
      vbars(g, 410, 70, 220, p.map(v => v * t), R, { title: `P[posição ${tok + 1}]`, h: 200, colorFn: () => '#FACC15' });
      g = partes[2]; tx(g, '=', m ? 838 : 705, m ? 21 : ym, { size: 30, fill: '#8A94B8', weight: 800 });
      vbars(g, 770, 70, 220, e.map((v, j) => v + p[j] * t), R, { title: 'X (entra no bloco 1)', h: 200 });
      g = g0; const y0 = (m ? 3 * hb - 20 : 70 + d * Math.min(24, 200 / d)) + 46; tx(g, `A MESMA PALAVRA “${c.words[tok]}” EM OUTRAS POSIÇÕES`, m ? EW / 2 : SW / 2, y0, { fill: '#8A94B8', size: 11, weight: 700 });
      const Pm = W.S.model.P, nP = Math.min(M.CFG.T, 8), cw = Math.min(16, (m ? 88 : 120) / d), y1 = y0;
      range(nP).forEach(k => { const v = e.map((ev, j) => ev + Pm[k][j]), x0 = (m ? 50 + (k % 4) * 100 : SW / 2 + (k - (nP - 1) / 2) * 125) - d * cw / 2, y0 = y1 + (m ? (k / 4 | 0) * 78 : 0);
        v.forEach((vv, j) => el('rect', { x: x0 + j * cw, y: y0 + 20, width: cw - 2, height: 34, rx: 3, fill: vcol(vv, R) }, g));
        tx(g, `${k + 1}ª`, x0 + d * cw / 2, y0 + 70, { size: 11.5, fill: k === tok ? '#FACC15' : '#8A94B8', weight: k === tok ? 700 : 500 }); if (k === tok) el('rect', { x: x0 - 3, y: y0 + 17, width: d * cw + 4, height: 40, rx: 5, fill: 'none', stroke: '#FACC15' }, g); });
    },
    ablate: { label: 'posição', flags: { pos: 'none' }, extra: () => 'Sem posição, o modelo só sabe a ordem pelo que a máscara causal deixa ver: fica bem mais difícil distinguir “o gato bebeu” de outras ordens.' },
    quiz: { q: 'O vetor de posição P[2] depende de qual palavra está na posição 2?', opts: ['sim', 'não, só do lugar'], a: 1, why: 'P é uma tabela indexada pela posição. Qualquer palavra que caia na 2ª posição recebe o mesmo P[2].' },
    faq: [['Por que somar e não colar ao lado?', 'Somar mantém o vetor do mesmo tamanho (d) e funciona bem na prática: o modelo aprende a usar direções diferentes para “qual palavra” e “onde”.'], ['Todo Transformer faz assim?', 'O GPT-2 aprende P como aqui. O Transformer original usava senos e cossenos fixos; muitos modelos atuais usam RoPE, que gira Q e K de acordo com a posição.']],
  };

  /* ===== Q, K, V ===== */
  K.qkv = {
    title: c => `Bloco ${c.l + 1} · Q, K e V`, col: COL.q, heads: true,
    q: 'Faz três versões de cada palavra: o que ela procura (Q), como se apresenta (K) e o que entrega (V).',
    why: 'Cada cabeça multiplica o vetor da palavra por três matrizes próprias. São só multiplicações, mas cada uma prepara um papel diferente para a atenção.',
    tmax: 1, tlabels: ['entrada', 'Q, K e V prontos'],
    texts: [c => `A entrada de “${c.words[tok]}” (já normalizada) passa por três matrizes da cabeça ${headSel + 1}. Cada uma devolve ${c.cfg.dh} números.`, c => `Cada número de Q, K ou V = soma de (entrada × uma coluna da matriz). ${c.cfg.d} entradas → ${c.cfg.dh} saídas, para cada um dos três.`, () => 'Fórmulas:'],
    tex: () => '\\cy{q} = x\\,W_Q,\\quad \\am{k} = x\\,W_K,\\quad \\gr{v} = x\\,W_V',
    draw(g, c) {
      const L = c.L, hd = L.heads[headSel], b = W.S.model.blocks[c.l].heads[headSel], x = L.attnIn[tok], t = tval, R = maxAbs(x), R2 = maxAbs(hd.Q, hd.K, hd.V), m = em(), y00 = m ? 70 + x.length * Math.min(24, 260 / x.length) + 66 : 70, bx = m ? 6 : 440, bl = m ? 170 : 200;
      colHead(g, 'ENTRADA', 160, '#C4B5FD'); if (m) { tx(g, `CABEÇA ${headSel + 1}`, 91, y00 - 24, { fill: COL.q, size: 11, weight: 700 }); tx(g, 'SAÍDAS', 292, y00 - 24, { fill: COL.q, size: 11, weight: 700 }); arr(g, 160, y00 - 62, 160, y00 - 38, '#5A6488'); } else { colHead(g, `CABEÇA ${headSel + 1}`, 540, COL.q); colHead(g, 'SAÍDAS', 900, COL.q); }
      vbars(g, 50, 70, 220, x, R, { title: `“${c.words[tok]}” normalizada`, h: 260 });
      const ym = 70 + x.length * Math.min(24, 260 / x.length) / 2;
      [['W_Q', COL.q, hd.Q, b.Wq, 'Q · o que procuro'], ['W_K', COL.k, hd.K, b.Wk, 'K · como me apresento'], ['W_V', COL.v, hd.V, b.Wv, 'V · o que entrego']].forEach(([nm, col, Mo, Wm, lab], k) => {
        const y = y00 + k * 115; if (!m) curve(g, 326, ym, 440, y + 30, col, 2);
        el('rect', { x: bx, y, width: bl, height: 60, rx: 12, fill: col + '18', stroke: col }, g); tx(g, '× ' + nm, bx + bl / 2, y + 18, { fill: col, size: 13, weight: 700, mono: true });
        const cw = (bl - 20) / Wm.length, chh = 26 / Wm[0].length, RW = maxAbs(Wm); Wm.forEach((row, r) => row.forEach((v, j) => el('rect', { x: bx + 10 + r * cw, y: y + 30 + j * chh, width: cw - 1, height: chh - 1, fill: vcol(v, RW) }, g)));
        arr(g, bx + bl, y + 30, m ? 206 : 720, y + 30, '#5A6488');
        vbars(g, m ? 236 : 760, y + 12, m ? 112 : 240, Mo[tok].map(v => v * t), R2, { h: 50, rh: 50 / Mo[tok].length, lab: j => 'c' + (j + 1), colorFn: () => col });
        tx(g, lab, m ? 292 : 880, y + 2, { fill: col, size: 12, weight: 700 }); });
    },
    ablate: { label: 'atenção deste bloco', heads: 'all' },
    quiz: { q: 'As matrizes W_Q da cabeça 1 e da cabeça 2 são…', opts: ['as mesmas', 'diferentes, cada cabeça tem as suas'], a: 1, why: 'Cada cabeça aprende as suas três matrizes. Por isso cada uma presta atenção em coisas diferentes. Elas compartilham só a entrada e, depois, a W_O.' },
    faq: [['O que exatamente é Q, K e V?', 'Veja a explicação completa, com a biblioteca, a festa e as setas, em Dúvidas comuns.', 'qkv'], ['As cabeças compartilham alguma coisa?', 'A entrada e a W_O, sim; as matrizes Q, K e V, não.', 'share']],
    link: 'qkv',
  };

  /* ===== ATENÇÃO (scores e softmax) ===== */
  // frase com arcos: da palavra escolhida (embaixo) para cada palavra que ela pode ver
  function arcSentence(g, c, A, y, t, o = {}) {
    const T = c.T, mid = o.mid || SW / 2, gap = Math.min(150, (o.span || 880) / Math.max(1, T - 1 || 1)), X = i => mid + (i - (T - 1) / 2) * gap, junto = em() && gap < 74; // junto: palavras apertadas (celular, frase longa)
    c.words.forEach((w, j) => { const fut = j > tok, sel = j === tok, wd = Math.min(gap - (junto ? 4 : 10), Math.max(56, w.length * 11 + 24)), gg = el('g', { style: 'cursor:pointer' }, g);
      el('rect', { x: X(j) - wd / 2, y: y - 17, width: wd, height: 34, rx: 10, fill: sel ? COL.q : '#141C3C', stroke: fut ? '#3A2A2A' : sel ? COL.q : (o.hl === j ? '#EAF0FF' : COL.k), 'stroke-width': o.hl === j ? 2.5 : 1.5, 'stroke-dasharray': fut ? '4 4' : '', opacity: fut ? 0.45 : 1 }, gg);
      tx(gg, w, X(j), y + 1, { size: Math.min(14, (wd - 5) / (w.length * 0.6)), mono: true, weight: 700, fill: sel ? '#04121A' : fut ? '#6B5A5A' : '#EAF0FF' });
      if (fut) tx(gg, 'futuro: não pode ver', X(j), y + 30, { size: 10.5, fill: '#F87171' });
      W.press(gg, `Escolher a palavra ${j + 1}: ${w}`, () => { tok = j; syncChips(); drawStage(); });
      if (o.onHover) { gg.addEventListener('mouseenter', () => { if (O.hl !== j) o.onHover(j); }); } });
    range(T).forEach(j => { if (j > tok) return; const a = A[j], w = 1.5 + 14 * a * t + (1 - t) * 1.5, col = o.colOf ? o.colOf(j) : COL.att, hl = o.hl === j;
      if (j === tok) { el('path', { d: `M ${X(j) - 16} ${y - 18} C ${X(j) - 46} ${y - 80}, ${X(j) + 46} ${y - 80}, ${X(j) + 16} ${y - 18}`, stroke: col, 'stroke-width': w, fill: 'none', opacity: hl ? 1 : 0.8, 'stroke-linecap': 'round' }, g); }
      else { const h = Math.min(y - 70, 40 + Math.abs(tok - j) * gap * 0.33); el('path', { d: `M ${X(tok)} ${y - 18} C ${X(tok)} ${y - 18 - h}, ${X(j)} ${y - 18 - h}, ${X(j)} ${y - 18}`, stroke: col, 'stroke-width': w, fill: 'none', opacity: hl ? 1 : 0.8, 'stroke-linecap': 'round' }, g); }
      if (t > 0.3) { const lx = junto ? X(j) : j === tok ? Math.min(X(j) + 62, em() ? EW - 28 : SW) : X(j) + (X(tok) - X(j)) * 0.18, ly = junto ? y - 36 - (j % 2) * 25 : j === tok ? y - (em() ? 74 : 52) : y - 18 - Math.min(y - 70, 40 + Math.abs(tok - j) * gap * 0.33) * 0.62;
        el('rect', { x: lx - 25, y: ly - 11, width: 50, height: 22, rx: 7, fill: '#070B16', stroke: col, opacity: t }, g); tx(g, pct(a), lx, ly + 1, { size: 12, mono: true, weight: 700, fill: '#EAF0FF', op: t }); } });
    return X;
  }
  K.attn = {
    title: c => `Bloco ${c.l + 1} · Atenção: quem olha para quem`, col: COL.att, heads: true,
    q: 'Cada palavra decide quanto vai ouvir de cada palavra anterior.',
    why: 'A pergunta (Q) da palavra é comparada com a etiqueta (K) de cada palavra anterior. Combina muito → nota alta. As notas viram porcentagens que somam 100%.',
    tmax: 1, tlabels: ['notas', 'porcentagens'],
    hint: c => `Clique numa palavra para ver para onde ela olha. Passe o mouse numa linha para ver a conta.`,
    texts: [() => ''],
    tex: c => `\\text{nota}_j = \\frac{\\cy{q}_{\\text{${c.words[tok]}}}\\cdot \\am{k_j}}{\\sqrt{${c.cfg.dh}}},\\qquad a_j = \\frac{e^{\\text{nota}_j}}{\\sum_u e^{\\text{nota}_u}}`,
    draw(g, c) {
      const hd = c.L.heads[headSel], t = tval, A = hd.A[tok], S = hd.Ss[tok], vis = range(c.T).filter(j => j <= tok), hl = O.hl;
      const ex = vis.map(j => Math.exp(S[j] - Math.max(...vis.map(u => S[u])))), sum = ex.reduce((a2, b2) => a2 + b2, 0);
      const m = em(), mid = m ? EW / 2 : SW / 2;
      tx(g, `para onde “${c.words[tok]}” olha · cabeça ${headSel + 1}`, mid, 22, { fill: COL.att, size: 13, weight: 700 });
      arcSentence(g, c, A, 190, t, { mid, span: m ? 360 - 360 / (c.T + 1) : 880, hl, onHover: j => { O.hl = j; drawStage(); } });
      // tabela da conta: uma linha por palavra visível
      const y0 = 268, rh = Math.min(44, 220 / Math.max(1, c.T)), cq = m ? 0 : 150, cnota = m ? 145 : 420, cexp = m ? 222 : 640, cpct = m ? 324 : 840, larg = m ? 396 : 1020, x00 = m ? 2 : 40;
      tx(g, m ? 'q · k' : 'pergunta · etiqueta', cq + (m ? 40 : 60), y0 - 14, { size: 11, fill: '#8A94B8', weight: 700 });
      tx(g, m ? 'NOTA' : 'NOTA (combinação)', cnota, y0 - 14, { size: 11, fill: '#8A94B8', weight: 700 });
      tx(g, '→ e^nota', cexp, y0 - 14, { size: 11, fill: '#8A94B8', weight: 700 });
      tx(g, m ? '→ ATENÇÃO' : '→ ATENÇÃO (soma 100%)', cpct + (m ? 0 : 40), y0 - 14, { size: 11, fill: COL.att, weight: 700 });
      const Rs = maxAbs(vis.map(j => S[j]));
      range(c.T).forEach((j, n) => { const y = y0 + n * rh, fut = j > tok, isH = hl === j, gg = el('g', {}, g);
        if (isH) el('rect', { x: x00, y: y - 2, width: larg, height: rh - 2, rx: 8, fill: '#FFFFFF0D' }, gg);
        const par = m ? `k “${c.words[j]}”` : `q “${c.words[tok]}” · k “${c.words[j]}”`; tx(gg, par, cq + 40, y + rh / 2 - 1, { size: Math.max(9.5, Math.min(12, (m ? 84 : 210) / (par.length * 0.6))), mono: true, fill: fut ? '#5A4A3A' : '#C9D3F5' });
        if (fut) { tx(gg, 'futuro → −∞ → 0%', cexp, y + rh / 2 - 1, { size: 12, fill: '#F87171', mono: true }); }
        else {
          const bw = (m ? 20 : 90) * S[j] / Rs; el('line', { x1: cnota, y1: y + 3, x2: cnota, y2: y + rh - 7, stroke: '#3A4670' }, gg);
          el('rect', { x: bw >= 0 ? cnota : cnota + bw, y: y + 6, width: Math.abs(bw), height: rh - 16, rx: 3, fill: S[j] >= 0 ? '#F97316' : '#3B82F6' }, gg);
          tx(gg, fmt(S[j], 2), m ? cnota + (bw >= 0 ? -5 : 5) : bw >= 0 ? cnota + bw + 6 : cnota + bw - 6, y + rh / 2 - 1, { anchor: (bw >= 0) !== m ? 'start' : 'end', size: 11.5, mono: true, fill: '#EAF0FF' });
          const e = ex[vis.indexOf(j)] / Math.max(...ex); el('rect', { x: cexp - (m ? 22 : 40), y: y + 6, width: (m ? 44 : 80) * e, height: rh - 16, rx: 3, fill: '#8A94B8', opacity: 0.6 }, gg);
          const pw = (m ? 90 : 200) * (t * A[j] + (1 - t) * (1 / vis.length)); el('rect', { x: cpct - 60, y: y + 4, width: pw, height: rh - 12, rx: 4, fill: COL.att }, gg);
          tx(gg, t > 0.5 ? pct(A[j]) : '?', cpct - 60 + pw + 8, y + rh / 2 - 1, { anchor: 'start', size: 12.5, mono: true, weight: 700, fill: '#EAF0FF' }); }
        const hit = el('rect', { x: x00, y: y - 2, width: larg, height: rh - 2, fill: 'transparent' }, gg);
        hit.addEventListener('mouseenter', () => { if (O.hl !== j) { O.hl = j; drawStage(); } }); });
      if (hl != null && hl <= tok) { const q = hd.Q[tok], k2 = hd.K[hl], y = y0 + c.T * rh + 14;
        if (m) ['q·k = ' + q.map((v, d) => `${fmt(v, 2)}×${fmt(k2[d], 2)}`).join(' + ') + ` = ${fmt(hd.S[tok][hl], 2)}`, `÷ √${c.cfg.dh} = ${fmt(S[hl], 2)}   →   ${fmt(ex[vis.indexOf(hl)], 2)} ÷ ${fmt(sum, 2)} = ${pct(A[hl])}`].forEach((s2, k) => tx(g, s2, EW / 2, y + k * 20, { size: 11.5, mono: true, fill: '#FDE68A' }));
        else tx(g, `q·k = ${q.map((v, d) => `${fmt(v, 2)}×${fmt(k2[d], 2)}`).join(' + ')} = ${fmt(hd.S[tok][hl], 2)}   ÷ √${c.cfg.dh} = ${fmt(S[hl], 2)}   →   e^nota ÷ soma = ${fmt(ex[vis.indexOf(hl)], 2)} ÷ ${fmt(sum, 2)} = ${pct(A[hl])}`, SW / 2, y, { size: 12, mono: true, fill: '#FDE68A' }); }
      // mini mapa de calor (todas as palavras), canto superior direito
      const cs = Math.min(16, 112 / c.T), hx = m ? (EW - c.T * cs) / 2 : 22, hy = m ? y0 + c.T * rh + 66 : 40; // no celular, embaixo da conta
      tx(g, 'todas as linhas', hx + c.T * cs / 2, hy - 8, { size: 10, fill: '#7D88AF' });
      range(c.T).forEach(i => range(c.T).forEach(j => { const r2 = el('rect', { x: hx + j * cs, y: hy + i * cs, width: cs - 1.5, height: cs - 1.5, rx: 2, fill: j > i ? '#2A0F18' : mix('#1A2340', COL.att, Math.sqrt(hd.A[i][j])), stroke: i === tok ? '#EAF0FF' : 'none', 'stroke-width': 1, style: 'cursor:pointer' }, g); r2.addEventListener('click', () => { tok = i; syncChips(); drawStage(); }); }));
    },
    ablate: { label: 'Desligar cabeças deste bloco', heads: 'pick' },
    faq: [['Por que o futuro fica −∞?', 'Para o modelo não espiar a resposta. e^(−∞) = 0, então essas palavras recebem 0%.', 'mask'], ['Por que dividir por √dₖ?', 'Para as notas não ficarem grandes demais e o softmax virar “tudo ou nada”.', 'sqrt'], ['Por que e^nota?', 'O exponencial deixa tudo positivo e exagera as diferenças: a nota mais alta fica com a maior fatia. Dividir pela soma garante que tudo some 100%.'], ['O que são Q e K?', 'A explicação completa, com a biblioteca e as setas, está em Dúvidas comuns.', 'qkv']],
    link: 'qkv',
  };

  /* ===== MISTURA DOS VALUES ===== */
  K.mix = {
    title: c => `Bloco ${c.l + 1} · Mistura dos Values`, col: COL.v, heads: true,
    q: 'Cada palavra recebe um pedaço do conteúdo (V) de cada palavra que olhou, do tamanho da atenção.',
    why: 'É aqui que a informação passa de uma palavra para outra. O resultado é uma média ponderada: cada Value é encolhido pela sua porcentagem e os pedaços são somados.',
    tmax: 1, tlabels: ['nada recebido', 'tudo somado'],
    hint: c => `Cada seta é um Value (${c.cfg.dh} números = uma seta no plano). Arraste o controle: as setas encolhem pela atenção e se encaixam ponta a ponta. Passe o mouse numa palavra.`,
    texts: [() => ''],
    tex: c => `\\text{resultado}_{\\text{${c.words[tok]}}} = \\textstyle\\sum_j a_j\\, \\gr{v_j}`,
    draw(g, c) {
      const hd = c.L.heads[headSel], A = hd.A[tok], t = tval, hl = O.hl, vis = range(c.T).filter(j => j <= tok), m = em(), cxg = m ? EW / 2 : SW / 2;
      tx(g, `o que “${c.words[tok]}” recebe · cabeça ${headSel + 1}`, cxg, 22, { fill: COL.v, size: 13, weight: 700 });
      arcSentence(g, c, A, 215, 1, { mid: cxg, span: m ? 360 - 360 / (c.T + 1) : 880, hl, colOf: j => W.tokColor(j), onHover: j => { O.hl = j; drawStage(); } });
      // dois planos: os Values e a soma
      const P = 120, cy = 400, c1 = m ? cxg : 230, c2 = m ? cxg : 860, hw = Math.min(42, (2 * P - 20) / Math.max(1, vis.length)) * vis.length, g0 = g, gR = m ? parte(g0, 0, P * 2 + hw + 130) : g0, gP = m ? parte(g0, 0, P * 2 + 60) : g0; // no celular: Values, porcentagens e resultado, de cima para baixo
      const chain = [[0, 0]]; vis.forEach(j => { const p0 = chain[chain.length - 1]; chain.push([p0[0] + A[j] * t * hd.V[j][0], p0[1] + A[j] * t * hd.V[j][1]]); });
      const R1 = maxAbs(vis.map(j => hd.V[j])), out = chain[chain.length - 1], R2 = Math.max(1e-9, ...chain.map(p => Math.hypot(...p)), Math.hypot(...hd.O[tok]) * 0.4);
      const plane = (g, cx, title, sub) => { el('rect', { x: cx - P, y: cy - P, width: 2 * P, height: 2 * P, rx: 12, fill: '#070B16', stroke: '#222C52' }, g); el('line', { x1: cx - P, y1: cy, x2: cx + P, y2: cy, stroke: '#1E2A4A' }, g); el('line', { x1: cx, y1: cy - P, x2: cx, y2: cy + P, stroke: '#1E2A4A' }, g); tx(g, title, cx, cy - P - 26, { size: 12.5, weight: 700, fill: '#EAF0FF' }); tx(g, sub, cx, cy - P - 10, { size: 11, fill: '#8A94B8' }); };
      plane(g, c1, 'Values: o que cada palavra entrega', 'cada seta = os 2 números do V');
      plane(gR, c2, `resultado de “${c.words[tok]}”`, t < 0.98 ? 'pedaços encaixados ponta a ponta' : 'soma dos pedaços (seta rosa)');
      const sc1 = (P - 18) / R1, sc2 = (P - 18) / R2;
      const defs = el('defs', {}, g); const mk = col => { const id = 'mx' + col.slice(1); if (!g0.querySelector('#' + id)) { const m = el('marker', { id, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 9, markerHeight: 9, markerUnits: 'userSpaceOnUse', orient: 'auto' }, defs); el('path', { d: 'M0 0 L10 5 L0 10 z', fill: col }, m); } return `url(#${id})`; };
      const ar2 = (x0, y0, x1, y1, col, w, op, g = g0) => { if (Math.hypot(x1 - x0, y1 - y0) < 2) return; el('line', { x1: x0, y1: y0, x2: x1, y2: y1, stroke: col, 'stroke-width': w, opacity: op, 'stroke-linecap': 'round', 'marker-end': mk(col) }, g); };
      const postos = []; // nomes já escritos: setas quase iguais empurram o nome seguinte na direção do centro
      c.words.forEach((w, j) => { const fut = j > tok, v = hd.V[j], col = W.tokColor(j), op = fut ? 0.15 : hl == null || hl === j ? 1 : 0.3;
        ar2(c1, cy, c1 + v[0] * sc1, cy - v[1] * sc1, col, hl === j ? 4 : 2.5, op);
        if (!fut && (hl === j || (hl == null && (A[j] >= 0.05 || j === tok)))) {
          const dir = v[0] >= 0, x = c1 + v[0] * sc1 + (dir ? 8 : -8), larg = w.length * 7.2, x0 = dir ? x : x - larg, passo = v[1] >= 0 ? 15 : -15; let y = cy - v[1] * sc1 - 8;
          while (postos.some(p => Math.abs(p.y - y) < 15 && p.x0 < x0 + larg && x0 < p.x0 + p.larg)) y += passo;
          postos.push({ x0, larg, y }); tx(g, w, x, y, { anchor: dir ? 'start' : 'end', size: 11.5, mono: true, weight: 700, fill: col, op }); } });
      // pesos no meio
      const mx0 = m ? cxg : 545, my0 = cy - P + 10, mrh = Math.min(42, (2 * P - 20) / Math.max(1, vis.length));
      tx(gP, '× atenção', mx0, cy - P - 10, { size: 11, fill: COL.att, weight: 700 });
      vis.forEach((j, n) => { const y = my0 + n * mrh, col = W.tokColor(j), op = hl == null || hl === j ? 1 : 0.35;
        tx(gP, c.words[j], mx0 - 70, y + mrh / 2, { anchor: 'end', size: 12, mono: true, weight: 700, fill: col, op });
        el('rect', { x: mx0 - 62, y: y + 6, width: 124, height: mrh - 12, rx: 4, fill: '#141C3C', opacity: op }, gP);
        el('rect', { x: mx0 - 62, y: y + 6, width: 124 * A[j] * t, height: mrh - 12, rx: 4, fill: col, opacity: op }, gP);
        tx(gP, pct(A[j]), mx0 + 70, y + mrh / 2, { anchor: 'start', size: 12, mono: true, fill: '#EAF0FF', op }); });
      if (m) { arr(g, cxg, cy + P + 6, cxg, cy + P + 28); arr(gP, cxg, my0 + hw + 6, cxg, my0 + hw + 24); } else { arr(g, c1 + P + 12, cy, mx0 - 120, cy); arr(g, mx0 + 112, cy, c2 - P - 10, cy); }
      // corrente de pedaços
      vis.forEach((j, n) => { const a0 = chain[n], a1 = chain[n + 1], op = hl == null || hl === j ? 1 : 0.35;
        ar2(c2 + a0[0] * sc2, cy - a0[1] * sc2, c2 + a1[0] * sc2, cy - a1[1] * sc2, W.tokColor(j), hl === j ? 5 : 3.5, op, gR); });
      if (t > 0.95) { ar2(c2, cy, c2 + out[0] * sc2, cy - out[1] * sc2, COL.att, 3, 0.95, gR); tx(gR, `(${hd.O[tok].map(v => fmt(v, 2)).join(', ')})`, c2, cy + P + 16, { size: 12, mono: true, fill: COL.att, weight: 700 }); }
      el('circle', { cx: c1, cy, r: 3, fill: '#EAF0FF' }, g); el('circle', { cx: c2, cy, r: 3, fill: '#EAF0FF' }, gR);
      if (hl != null && hl <= tok) tx(gR, `${pct(A[hl])} × v “${c.words[hl]}” (${hd.V[hl].map(v => fmt(v, 2)).join(', ')}) = (${hd.V[hl].map(v => fmt(A[hl] * v, 2)).join(', ')})`, cxg, cy + P + 40, { size: m ? 10.5 : 12, mono: true, fill: '#FDE68A' });
    },
    ablate: { label: 'Desligar cabeças deste bloco', heads: 'pick' },
    faq: [['Isso é o que “passa” entre as palavras?', 'Sim. Até aqui cada palavra só tinha a si mesma; agora carrega pedaços das outras. Depois, W_O junta as cabeças e o residual soma isso ao vetor dela.'], ['Por que a seta rosa é menor que os Values?', 'Porque é uma média: as porcentagens somam 100%, então o resultado fica “entre” os Values, nunca maior que o maior deles.'], ['E as outras cabeças?', 'Cada cabeça tem os seus próprios Values e as suas porcentagens. Troque a cabeça acima para comparar.', 'share']],
    link: 'qkv',
  };

  /* ===== W_O ===== */
  K.wo = {
    title: c => `Bloco ${c.l + 1} · Juntar as cabeças (W_O)`, col: COL.att, heads: false,
    q: 'Cola os resultados de todas as cabeças e mistura num ajuste do tamanho do vetor.',
    why: `Cada cabeça devolveu poucos números. Lado a lado, eles formam um vetor do tamanho original; a matriz W_O, compartilhada pelo bloco, decide como combinar o que cada cabeça achou.`,
    tmax: 1, tlabels: ['cabeças separadas', 'misturadas por W_O'],
    texts: [c => `As ${c.cfg.H} saídas de “${c.words[tok]}” (uma cor por cabeça) são coladas lado a lado e multiplicadas por W_O. O resultado é o Δ que a atenção soma na esteira (residual).`, c => `[O₁ | … | O_${c.cfg.H}] tem ${c.cfg.H}×${c.cfg.dh} = ${c.cfg.H * c.cfg.dh} números; W_O é ${c.cfg.H * c.cfg.dh}×${c.cfg.d}, mais um viés.`, () => 'Fórmula:'],
    tex: () => '\\Delta_{\\text{atn}} = [O_1 \\,|\\, \\cdots \\,|\\, O_H]\\,W_O + b_O',
    draw(g, c) {
      const L = c.L, H = L.heads.length, cat = L.concat[tok], out = L.attnOut[tok], b = W.S.model.blocks[c.l], t = tval, R = maxAbs(cat), R2 = maxAbs(out), HC = W.HEADCOL || [COL.q], m = em(), g0 = g, h1 = 60 + cat.length * Math.min(24, 300 / cat.length) + 30, h2 = 60 + Math.min(26, 300 / b.Wo.length) * b.Wo.length + 30, g2 = m ? parte(g0, 360, h1) : g0, g3 = m ? parte(g0, 700, h1 + h2) : g0;
      colHead(g, 'CABEÇAS COLADAS', 200, COL.att); colHead(g2, 'W_O (compartilhada)', 560, COL.att); colHead(g3, 'Δ DA ATENÇÃO', 900, COL.att);
      const dh = L.heads[0].O[0].length;
      vbars(g, 90, 60, 220, cat, R, { h: 300, colorFn: j => HC[Math.floor(j / dh) % HC.length], lab: j => `h${Math.floor(j / dh) + 1}·c${j % dh + 1}` });
      const Wm = b.Wo, nr = Wm.length, nc = Wm[0].length, cw = Math.min(26, 260 / nc), chh = Math.min(26, 300 / nr), RW = maxAbs(Wm), mx0 = 560 - nc * cw / 2;
      Wm.forEach((row, r) => row.forEach((v, j) => el('rect', { x: mx0 + j * cw, y: 60 + r * chh, width: cw - 1.5, height: chh - 1.5, rx: 2, fill: vcol(v, RW) }, g2)));
      const ym = 60 + Math.min(cat.length * Math.min(24, 300 / cat.length), nr * chh) / 2;
      if (m) { arr(g, 200, h1 - 24, 200, h1 + 6); arr(g2, 560, h2 - 24, 560, h2 + 6); } else { arr(g, 366, ym, mx0 - 12, ym); arr(g, mx0 + nc * cw + 12, ym, 762, ym); }
      vbars(g3, 790, 60, 220, out.map(v => v * t), R2, { h: 300 });
    },
    ablate: { label: 'atenção deste bloco', heads: 'all' },
    quiz: { q: 'Quantas matrizes W_O existem por bloco?', opts: ['uma por cabeça', 'uma só, para o bloco'], a: 1, why: 'W_O é uma só e recebe as cabeças coladas. É o único lugar da atenção em que o resultado de uma cabeça se mistura com o de outra.' },
    faq: [['Por que não somar as cabeças direto?', 'Colar e multiplicar por W_O é mais geral: a matriz pode dar pesos diferentes a cada cabeça e a cada número delas.', 'share']],
    link: 'share',
  };

  /* ===== MLP ===== */
  function favs(l) { if (!favs.c || favs.c.m !== W.S.model) favs.c = { m: W.S.model, b: {} }; if (favs.c.b[l]) return favs.c.b[l];
    const best = [...Array(W.S.model.cfg.dff)].map(() => new Map());
    M.corpus().forEach(s => { const t = M.encode(s).slice(0, M.CFG.T); const tr = E.forward(W.S.model, t.map(x => x.id), W.FLAGS); tr.layers[l].hidden.forEach((row, i) => row.forEach((v, j) => { const w = t[i].word; if (!best[j].has(w) || best[j].get(w) < v) best[j].set(w, v); })); });
    return (favs.c.b[l] = best.map(m => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]))); }
  K.mlp = {
    title: c => `Bloco ${c.l + 1} · MLP: cada palavra pensa sozinha`, col: COL.mlp,
    q: 'Um painel de detectores olha para a palavra; os que acendem viram um ajuste no vetor.',
    why: 'Cada neurônio faz uma soma ponderada (z) e a GELU decide quanto passa: z positivo passa, z negativo é quase apagado. Nenhuma informação passa entre palavras aqui.',
    tmax: 1, tlabels: ['z (antes da GELU)', 'h = GELU(z)'],
    texts: [c => `${c.cfg.dff} neurônios olham para “${c.words[tok]}”. Arraste e veja a GELU apagar os negativos: só os que acendem contribuem para o ajuste. Ao lado de cada neurônio aceso, as palavras do treino que mais o acendem.`, c => `z = x·W₁ + b₁ (${c.cfg.d} → ${c.cfg.dff}); h = GELU(z); Δ = h·W₂ + b₂ (${c.cfg.dff} → ${c.cfg.d}).`, () => 'Fórmula:'],
    tex: () => '\\Delta_{\\text{mlp}} = W_2\\,\\mathrm{GELU}(W_1 x + b_1) + b_2',
    draw(g, c) {
      const L = c.L, z = L.pre[tok], h = L.hidden[tok], n = z.length, t = tval, F = favs(c.l), R = maxAbs(z), out = L.mlpOut[tok], m = em(), g0 = g;
      colHead(g, 'CURVA GELU', 170, COL.mlp); 
      // curva
      const gx = 40, gy = 60, gw = 260, gh = 200, GX = v => gx + (v + R) / (2 * R) * gw, gmax = Math.max(R, 0.1), GY = v => gy + gh - (v + 0.2 * gmax) / (1.2 * gmax) * gh;
      el('rect', { x: gx, y: gy, width: gw, height: gh, rx: 10, fill: '#0B1124', stroke: '#222C52' }, g); el('line', { x1: GX(0), y1: gy, x2: GX(0), y2: gy + gh, stroke: '#26315C' }, g); el('line', { x1: gx, y1: GY(0), x2: gx + gw, y2: GY(0), stroke: '#26315C' }, g);
      let dpath = ''; for (let k = 0; k <= 60; k++) { const v = -R + 2 * R * k / 60; dpath += (k ? ' L ' : 'M ') + GX(v) + ' ' + GY(E.ACT.gelu(v)); } el('path', { d: dpath, stroke: COL.mlp, 'stroke-width': 2.5, fill: 'none' }, g);
      z.forEach((v, j) => el('circle', { cx: GX(v), cy: lerp(GY(v), GY(h[j]), t), r: 3.5, fill: h[j] > 0.05 ? COL.mlp : '#7D88AF' }, g));
      tx(g, 'z →', gx + gw - 6, GY(0) + 12, { anchor: 'end', size: 11, fill: '#8A94B8' }); tx(g, 'h', GX(0) + 8, gy + 10, { anchor: 'start', size: 11, fill: '#8A94B8' });
      // painel de lâmpadas
      const cols = n > 16 ? (m ? 4 : Math.ceil(n / 8)) : 2, rows = Math.ceil(n / cols), bx0 = m ? 8 : 345, bw = (m ? 392 : 500) / cols, F3 = j => { let o = ''; for (const w of F[j]) { const u = o ? o + ', ' + w : w; if (u.length > 17) break; o = u; } return o || F[j][0].slice(0, 16) + '…'; }, bh = m ? 32 : Math.min(38, 320 / rows), hm = Math.max(1e-9, ...h);
      g = m ? parte(g0, 0, 290) : g0; colHead(g, `${n} DETECTORES (neurônios) para “${c.words[tok]}”`, m ? EW / 2 : 600, COL.mlp);
      range(n).forEach(j => { const cx = bx0 + (j % cols) * bw, cy = 60 + Math.floor(j / cols) * bh, v = lerp(z[j], h[j], t), on = v > 0.05 * hm, k = Math.max(0, v) / hm;
        el('circle', { cx: cx + 12, cy: cy + bh / 2, r: Math.min(10, bh * 0.32), fill: on ? mix('#1A2340', COL.mlp, 0.3 + 0.7 * k) : '#1A2340', stroke: on ? COL.mlp : '#2A3560', style: on && k > 0.5 ? 'filter:drop-shadow(0 0 6px #A3E635)' : '' }, g);
        const wide = bw > 150, lab = wide ? `n${j + 1} ${fmt(v, 2)}` + (on && t > 0.5 ? ` ${F3(j)}` : '') : (on ? fmt(v, 2) : '');
        if (lab) tx(g, lab, cx + 26, cy + bh / 2, { anchor: 'start', size: Math.min(11.5, bh * 0.4), mono: true, fill: on ? '#ECFCCB' : '#7D88AF' });
        const hit = el('circle', { cx: cx + 12, cy: cy + bh / 2, r: 12, fill: 'transparent' }, g); el('title', {}, hit).textContent = `neurônio ${j + 1}: z = ${fmt(z[j], 2)} → h = ${fmt(h[j], 2)} · mais acendem: ${F[j].join(', ')}`; });
      if (bw <= 150 && !m) tx(g, 'passe o mouse numa lâmpada para ver o neurônio e as palavras que mais o acendem', bx0 + 240, 60 + rows * bh + 10, { size: 11, fill: '#7D88AF' });
      g = m ? parte(g0, 760, 290 + 60 + rows * bh + 30) : g0; colHead(g, 'AJUSTE Δ', 965, COL.mlp); vbars(g, 890, 60, 150, out.map(v => v * t), maxAbs(out), { h: 300 });
    },
    ablate: { label: 'MLP deste bloco', model: (m, l) => { m.blocks[l].W2 = m.blocks[l].W2.map(r => r.map(() => 0)); m.blocks[l].b2 = m.blocks[l].b2.map(() => 0); return m; } },
    quiz: { q: 'A MLP de “bebeu” usa informação de “gato”?', opts: ['sim, diretamente', 'só o que já chegou pela atenção antes', 'não, nunca'], a: 1, why: 'A MLP processa cada palavra separadamente. Se “bebeu” sabe algo de “gato”, foi porque a atenção já colocou isso no vetor dela antes.' },
    faq: [['O que cada neurônio “detecta”?', 'Medimos: ao lado de cada neurônio aceso estão as palavras do treino que mais o acendem. Num modelo tão pequeno os padrões são simples; em modelos grandes, alguns neurônios ficam bem específicos.'], ['Por que expandir e depois encolher?', 'Mais neurônios = mais detectores possíveis. O GPT-2 expande 4× (768 → 3072) e volta ao tamanho do vetor para somar na esteira.'], ['Por que GELU e não ReLU?', 'As duas apagam negativos. A GELU faz isso de forma suave, o que costuma treinar um pouco melhor; é a usada no GPT-2.']],
  };

  /* ===== LOGITS / PRÓXIMA PALAVRA ===== */
  K.logits = {
    title: () => 'Escolher a próxima palavra', col: COL.prob, temp: true,
    q: 'Compara o vetor final com a ficha de cada palavra e transforma as notas em chances.',
    why: 'Nota de cada palavra = vetor final · linha da palavra na tabela E (a mesma do começo). O softmax transforma as notas em chances que somam 100%. A temperatura controla o quanto essas chances ficam concentradas ou repartidas.',
    tmax: 1, tlabels: ['', ''],
    texts: [c => `Só o vetor da última palavra (“${c.words[c.T - 1]}”) decide a próxima. A temperatura não muda as notas, só a forma da distribuição: baixa concentra tudo na favorita, alta reparte as chances.`, c => `nota(w) = h · E[w] + b. ${M.nV()} notas → softmax(nota ÷ temperatura).`, () => 'Fórmula:'],
    tex: () => 'P(w) = \\frac{e^{\\,(h\\cdot E_w + b_w)/T}}{\\sum_u e^{\\,(h\\cdot E_u + b_u)/T}}',
    draw(g, c) {
      const lg = c.tr.logits[c.T - 1], temp = O.temp || 1, p = E.softmax(lg.map(v => v / temp)).probs, order = p.map((v, j) => [v, j]).sort((a, b) => b[0] - a[0]).slice(0, 10);
      const m = em(), xb = m ? 118 : 315, lb = m ? 170 : 560, xn = m ? 392 : 1030;
      colHead(g, `TOP 10 de ${M.nV()} palavras · temperatura ${fmt(temp, 2)}`, m ? EW / 2 : SW / 2, COL.prob);
      tx(g, 'NOTA', xn, m ? 40 : 30, { anchor: 'end', size: 11, weight: 700, fill: '#8A94B8' }); tx(g, 'CHANCE', xb + 3, m ? 40 : 30, { anchor: 'start', size: 11, weight: 700, fill: '#8A94B8' });
      order.forEach(([v, j], n) => { const y = (m ? 56 : 50) + n * 34; tx(g, M.VOCAB[j], xb - 15, y + 14, { anchor: 'end', mono: true, size: m ? Math.min(14, 100 / (M.VOCAB[j].length * 0.6)) : 14, fill: n ? '#C9D3F5' : '#EAF0FF', weight: n ? 500 : 700 });
        el('rect', { x: xb, y, width: Math.max(2, v * lb), height: 26, rx: 6, fill: n ? '#3A4670' : COL.prob }, g);
        tx(g, pct(v), xb + 10 + Math.max(2, v * lb), y + 14, { anchor: 'start', mono: true, size: 13, weight: 700, fill: '#EAF0FF' });
        tx(g, fmt(lg[j], 1), xn, y + 14, { anchor: 'end', mono: true, size: 12.5, fill: '#8A94B8' }); });
    },
    quiz: { q: 'Com temperatura muito alta, as chances ficam…', opts: ['mais concentradas na favorita', 'mais parecidas entre si', 'iguais às de temperatura 1'], a: 1, why: 'Dividir as notas por um número grande aproxima todas de zero; o softmax então distribui as chances de forma mais igual.' },
    faq: [['O modelo sempre escolhe a mais provável?', 'Não necessariamente. Pode sortear segundo as chances (com temperatura), ou só entre as k melhores (top-k), ou entre as que somam p% (top-p). Aqui mostramos a temperatura.'], ['Por que a mesma tabela E do começo?', 'É uma economia comum (GPT-2 faz isso): a ficha que serve para ler uma palavra também serve para reconhecê-la na saída.']],
  };

  /* ---------- montagem da página ---------- */
  function ctx() { const tr = W.S.tr; if (tok == null || tok >= tr.T) tok = tr.T - 1; const l = Math.min(O.layer || 0, tr.layers.length - 1); if (headSel >= tr.layers[l].heads.length) headSel = 0; return { tr, T: tr.T, words: W.S.words, l, L: tr.layers[l], cfg: W.S.model.cfg }; }
  let crop = null;
  addEventListener('resize', () => { if (W.curName === 'camada') drawStage(); });
  function drawStage() {
    const k = K[O.kind], c = ctx(), svg = $('#lvsvg'); svg.replaceChildren(); arrowDefs(svg); const g = el('g', {}, svg);
    k.draw(g, c);
    try { const bb = g.getBBox();
      if (em()) { svg.setAttribute('viewBox', `0 0 ${EW} ${Math.max(240, Math.ceil(bb.y + bb.height + 14))}`); svg.style.minWidth = ''; }
      else if (innerWidth <= 900) { // tablet: corta as margens vazias do desenho e usa a largura para o que importa. O corte só cresce durante a animação, para não tremer.
        const key = [O.kind, O.layer, O.which, tok, headSel, W.S.text, W.S.size].join('|'), b = { l: bb.x - 14, r: bb.x + bb.width + 14, b: bb.y + bb.height + 18 };
        crop = crop && crop.key === key ? { key, l: Math.min(crop.l, b.l), r: Math.max(crop.r, b.r), b: Math.max(crop.b, b.b) } : Object.assign({ key }, b);
        svg.setAttribute('viewBox', `${crop.l} 0 ${crop.r - crop.l} ${Math.max(240, Math.ceil(crop.b))}`); svg.style.minWidth = '';
      } else { svg.setAttribute('viewBox', `0 0 ${SW} ${Math.max(240, Math.ceil(bb.y + bb.height + 18))}`); svg.style.minWidth = ''; }
    } catch (e) { /* ok */ }
    W.poeTexto($('#lvtext'), (k.hint || k.texts[0])(c));
    const tx2 = $('#lvtex'); tx2.hidden = false; W.tex(tx2, k.tex(c));
    syncSteps(); if (k.tlabels && !k.temp) $('#lvtlab').textContent = '';
  }
  // o botão do passo atual fica aceso (é ele que diz em que ponto o controle está)
  function syncSteps() { document.querySelectorAll('#lvsteps button').forEach(b => b.classList.toggle('on', +b.dataset.t === Math.round(tval))); }
  function renderAblate() {
    const k = K[O.kind], box = $('#lvabl'), c = ctx();
    if (!k.ablate) { box.hidden = true; return; } box.hidden = false;
    let html = '';
    if (k.ablate.heads === 'pick') html += `${c.L.heads.map((_, h) => `<button data-h="${h}" role="switch" aria-checked="${!offHeads.has(h)}" class="lvsw ${offHeads.has(h) ? 'off' : ''}"><i></i>cabeça ${h + 1}</button>`).join('')}`;
    else html += `<button id="lvablbtn" role="switch" aria-checked="${!abl}" class="lvsw ${abl ? 'off' : ''}" title="ligar/desligar e ver o que muda"><i></i>${esc(k.ablate.label)}: ${abl ? 'desligada' : 'ligada'}</button>`;
    const on = c.tr, active = k.ablate.heads === 'pick' ? offHeads.size > 0 : abl;
    const chips = tr => top3(tr).map(([w, p]) => `<span>${esc(w)} <i>${pct(p)}</i></span>`).join('');
    if (active) {
      let off; if (k.ablate.flags || k.ablate.model) { const m = k.ablate.model ? k.ablate.model(cloneModel(), c.l) : W.S.model; off = run(m, k.ablate.flags); }
      else { const hs = k.ablate.heads === 'all' ? c.L.heads.map((_, h) => h) : [...offHeads]; off = run(W.S.model, { disabledHeads: hs.map(h => `${c.l}:${h}`) }); }
      const changed = top3(on)[0][0] !== top3(off)[0][0];
      html += `<span class="lvpred">próxima palavra: <s>${chips(on)}</s> → <b class="${changed ? 'chg' : ''}">${chips(off)}</b></span>`;
      if (k.ablate.extra) html += `<span class="lvsmall">${esc(k.ablate.extra(on, off))}</span>`;
    } else html += `<span class="lvpred">próxima palavra: <b>${chips(on)}</b></span>`;
    box.innerHTML = html;
    const bt = box.querySelector('#lvablbtn'); if (bt) bt.onclick = () => { abl = !abl; renderAblate(); drawStage(); };
    box.querySelectorAll('[data-h]').forEach(b => { b.onclick = () => { const h = +b.dataset.h; offHeads.has(h) ? offHeads.delete(h) : offHeads.add(h); renderAblate(); }; });
  }
  function renderQuiz() {
    const k = K[O.kind], qz = k.quiz, box = $('#lvquiz');
    box.innerHTML = `<div class="lvk">PREVEJA ANTES DE VER</div><p>${esc(qz.q)}</p><div class="lvopts">${qz.opts.map((o, n) => `<button data-n="${n}" class="${quizPick == null ? '' : n === qz.a ? 'ok' : n === quizPick ? 'bad' : 'dim'}">${esc(o)}</button>`).join('')}</div>` + (quizPick == null ? '' : `<p class="lvwhy"><b>${quizPick === qz.a ? 'Isso.' : 'Não exatamente.'}</b> ${esc(qz.why)}</p>`);
    box.querySelectorAll('button').forEach(b => { b.onclick = () => { quizPick = +b.dataset.n; renderQuiz(); }; });
  }
  function renderFaq() {
    const k = K[O.kind], box = $('#lvfaq');
    box.innerHTML = `<div class="lvk">DÚVIDAS DESTA CAMADA</div>` + k.faq.map(([q, a, link]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}${link ? ` <a href="#" data-faq="${link}">ver mais ▸</a>` : ''}</p></details>`).join('') + (k.link ? `<p class="lvsmall"><a href="#" data-faq="${k.link}">abrir em Dúvidas comuns ▸</a></p>` : '');
  }
  function render() {
    const k = K[O.kind], c = ctx();
    $('#lvpage').style.setProperty('--lc', k.col);
    $('#lvkick').textContent = (O.st != null && W.mapState && W.mapState.stations[O.st]) ? `estação ${O.st + 1} de ${W.mapState.stations.length}` : 'camada';
    W.poeTexto($('#lvtitle'), k.title(c));
    W.poeTexto($('#lvq'), k.q); W.poeTexto($('#lvwhy'), k.why);
    $('#lvtoks').innerHTML = '<span>palavra:</span>' + c.words.map((w, j) => `<button class="${j === tok ? 'on' : ''}" aria-pressed="${j === tok}" data-j="${j}">${esc(w)}</button>`).join('');
    $('#lvtoks').querySelectorAll('button').forEach(b => { b.onclick = () => { tok = +b.dataset.j; drawStage(); syncChips(); }; });
    $('#lvheadsel').innerHTML = k.heads ? '<span>cabeça:</span>' + c.L.heads.map((_, h) => `<button class="${h === headSel ? 'on' : ''}" aria-pressed="${h === headSel}" aria-label="cabeça ${h + 1}" data-h="${h}">${h + 1}</button>`).join('') : '';
    $('#lvheadsel').querySelectorAll('button').forEach(b => { b.onclick = () => { headSel = +b.dataset.h; render(); }; });
    // controle antes ↔ depois (ou temperatura)
    const sl = $('#lvslider'), rowS = $('#lvsrow');
    if (k.temp) { rowS.hidden = false; $('#lvplay').hidden = true; $('#lvsteps').innerHTML = ''; sl.min = 10; sl.max = 300; sl.value = Math.round((O.temp || 1) * 100); $('#lvtl0').textContent = 'frio (0.1)'; $('#lvtl1').textContent = 'quente (3.0)'; $('#lvtlab').textContent = 'temperatura'; sl.oninput = () => { O.temp = sl.value / 100; drawStage(); }; }
    else { rowS.hidden = false; $('#lvplay').hidden = false; sl.min = 0; sl.max = 1000; sl.value = Math.round(tval / k.tmax * 1000); $('#lvtl0').textContent = k.tlabels[0]; $('#lvtl1').textContent = k.tlabels[k.tlabels.length - 1];
      sl.oninput = () => { stopPlay(); tval = sl.value / 1000 * k.tmax; drawStage(); };
      $('#lvsteps').innerHTML = k.tmax > 1 ? k.tlabels.map((s, n) => `<button data-t="${n}">${esc(s)}</button>`).join('') : ''; syncSteps(); $('#lvsteps').querySelectorAll('button').forEach(b => { b.onclick = () => { stopPlay(); animateTo(+b.dataset.t); }; }); }
    // navegação entre estações
    const S = W.mapState && W.mapState.stations; $('#lvprev').hidden = $('#lvnext').hidden = !(S && O.st != null);
    if (S && O.st != null) { $('#lvprev').disabled = O.st <= 0; $('#lvnext').disabled = O.st >= S.length - 1; $('#lvnext').textContent = O.st < S.length - 1 ? `${S[O.st + 1].name.replace(/^Bloco \d · /, '')} ▸` : 'fim'; }
    $('#lvlab').hidden = !W.LAB[O.kind];
    { const t = (W.ALEM || {})[O.kind], b = $('#lvalem'); b.hidden = !t; if (t) { b.textContent = '+ ' + W.kit.sets.avancado.T[t].name; b.title = 'ver no Avançado'; } }
    drawStage(); renderAblate(); renderFaq();
  }
  const syncChips = () => $('#lvtoks').querySelectorAll('button').forEach(b => { b.classList.toggle('on', +b.dataset.j === tok); b.setAttribute('aria-pressed', +b.dataset.j === tok); });
  function animateTo(target, dur = 1200) { const k = K[O.kind], t0 = tval, s0 = performance.now(); if (playT) cancelAnimationFrame(playT); if (W.calm()) dur = 1; const step = now => { const f = Math.min(1, (now - s0) / dur), e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2; tval = lerp(t0, target, e); $('#lvslider').value = Math.round(tval / k.tmax * 1000); drawStage(); if (f < 1) playT = requestAnimationFrame(step); else playT = null; }; playT = requestAnimationFrame(step); }
  function stopPlay() { vez.cancel(); clearTimeout(chain); if (playT) cancelAnimationFrame(playT); playT = null; playingAll = false; W.playIcon($('#lvplay'), false); }
  function playAll() {
    stopPlay(); const k = K[O.kind], t = vez.next(); if (!k || k.temp) return; let n = 0; playingAll = true; W.playIcon($('#lvplay'), true);
    if (Math.round(tval) >= k.tmax) tval = 0; else n = Math.floor(tval + 1e-6); // no fim recomeça; no meio continua de onde parou
    drawStage();
    const next = () => { if (!vez.valid(t)) return; if (n >= k.tmax) { stopPlay(); return; } n++; animateTo(n, 1400); chain = setTimeout(next, n >= k.tmax ? 1450 : 1900); };
    next();
  }

  /* qual camada para cada estação do mapa */
  W.layerOf = st => { const n = st.name;
    if (/Texto|Tabela|^Embedding/.test(n)) return { kind: 'lookup' };
    if (/Posição|Entrada X/.test(n)) return { kind: 'posicao' };
    if (/Norm final/.test(n)) return { kind: 'norm', which: 'f' };
    if (/Norm 2/.test(n)) return { kind: 'norm', which: 2 };
    if (/Norm/.test(n)) return { kind: 'norm', which: 1 };
    if (/Q, K, V/.test(n)) return { kind: 'qkv' };
    if (/Atenção/.test(n)) return { kind: 'attn' };
    if (/Mistura/.test(n)) return { kind: 'mix' };
    if (/W_O/.test(n)) return { kind: 'wo' };
    if (/Residual 2/.test(n)) return { kind: 'residual', which: 2 };
    if (/Residual/.test(n)) return { kind: 'residual', which: 1 };
    if (/MLP/.test(n)) return { kind: 'mlp' };
    return { kind: 'logits' }; };
  const DIVE3D = { lookup: 'lookup', posicao: 'posicao', norm: 'norm', qkv: 'qkv', attn: 'qk', mix: 'values', wo: 'values', residual: 'residual', mlp: 'mlp', logits: 'lmhead' };
  function gotoStation(k) { const S = W.mapState.stations, st = S[k]; if (!st) return; W.mapReturn = { cur: k }; W.open('camada', Object.assign({ layer: st.block || 0, st: k }, W.layerOf(st))); }

  $('#lvback').onclick = () => W.back();
  $('#lvprev').onclick = () => gotoStation(O.st - 1);
  $('#lvnext').onclick = () => gotoStation(O.st + 1);
  $('#lv3d').onclick = () => W.push(DIVE3D[O.kind], { layer: O.layer || 0, final: O.which === 'f', norm2: O.which === 2 });
  $('#lvlab').onclick = () => W.push('lab', { tab: W.LAB[O.kind] });
  $('#lvalem').onclick = () => W.push('avancado', { tab: W.ALEM[O.kind] });
  $('#lvplay').onclick = () => (playingAll ? stopPlay() : playAll());

  W.scenes.camada = {
    kind: 'layer',
    enter(o = {}) {
      W.root.clear(); const same = O.kind === o.kind && O.layer === o.layer && O.which === o.which; O = Object.assign({}, o);
      if (!K[O.kind]) O.kind = 'norm';
      stopPlay(); if (!same) { tval = K[O.kind] && K[O.kind].temp ? 1 : 0; quizPick = null; abl = false; offHeads = new Set(); }
      W.curStep = () => 0; $('#lvpage').hidden = false; render(); $('#lvmain').scrollTop = 0;
      if (!same) { clearTimeout(chain); const t = vez.next(); chain = setTimeout(() => { if (W.curName === 'camada' && vez.valid(t)) playAll(); }, 500); }
    },
    leave() { stopPlay(); $('#lvpage').hidden = true; },
    key(e) {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return false;
      if (e.key === 'Escape') { W.back(); return true; }
      if (e.key === 'ArrowRight' && O.st != null) { gotoStation(O.st + 1); return true; }
      if (e.key === 'ArrowLeft' && O.st != null) { gotoStation(O.st - 1); return true; }
      return false;
    },
  };
})();
