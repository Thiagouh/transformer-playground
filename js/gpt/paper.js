/* Transformer 3D — "No paper": o modelo principal deste site desenhado como numa publicação científica.
   Três folhas no modo Avançado: Figura 1 (arquitetura), Figura 2 (atenção, com as matrizes de verdade) e Tabela 1 (configuração).
   O artigo do GPT-2 não traz desenho da arquitetura: a figura é nossa, no estilo das Figuras 1 e 2 de "Attention Is All You Need",
   e segue a seção 2.3 do GPT-2, o artigo do GPT-1 e o código que a OpenAI publicou. A página é a mesma do Laboratório (lab.js). */
(function () {
  'use strict';
  const { M, $ } = W, K = W.kit, COL = W.COL, { el, mix, maxAbs, range } = W.svg, { box, click, btn, seg, narrow } = K;
  const SERIF = 'Georgia, "Times New Roman", serif', PAPER = '#F4F6FB', INK = '#1B1F2E', SOFT = '#5B6275', RULE = '#C3C9D9';
  const fmt = (x, d = 2) => W.fmt(x, d).replace('.', ','), big = n => Math.round(n).toLocaleString('pt-BR'), tn = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\\,');
  const REFS = {
    gpt2: ['GPT-2, 2019', 'https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf'],
    code: ['código do GPT-2', 'https://github.com/openai/gpt-2/blob/master/src/model.py'],
    gpt1: ['GPT-1, 2018', 'https://cdn.openai.com/research-covers/language-unsupervised/language_understanding_paper.pdf'],
    t17: ['Transformer, 2017', 'https://arxiv.org/abs/1706.03762'],
  };

  /* ---------- peças da folha ---------- */
  const st = (g, s, x, y, o = {}) => { const t = K.tx(g, s, x, y, Object.assign({ fill: INK, size: 14 }, o)); if (!o.mono) t.setAttribute('font-family', SERIF); if (o.it) t.setAttribute('font-style', 'italic'); return t; };
  const sheet = (g, h) => box(g, 0, 0, K.SW(), h, { fill: PAPER, rx: 10 });
  function para(g, s, x, y, w, o = {}) { const size = o.size || 14, lh = size * 1.45 * K.F(), L = W.L.wrapText(s, Math.floor(w / (size * 0.5 * K.F()))); L.forEach((t, i) => st(g, t, x, y + i * lh, Object.assign({ anchor: 'start' }, o))); return y + L.length * lh; }
  // seta reta ou dobrada, com a ponta desenhada (as pontas prontas do site são claras, feitas para fundo escuro)
  function arrow(g, pts, o = {}) {
    const c = o.col || INK, [x1, y1] = pts[pts.length - 1], [x0, y0] = pts[pts.length - 2], a = Math.atan2(y1 - y0, x1 - x0), b = [x1 - 7 * Math.cos(a), y1 - 7 * Math.sin(a)], P = o.head === false ? pts : pts.slice(0, -1).concat([b]);
    el('path', { d: P.map((p, i) => (i ? 'L' : 'M') + p[0] + ' ' + p[1]).join(' '), stroke: c, 'stroke-width': o.w || 1.6, fill: 'none', 'stroke-linejoin': 'round' }, g);
    if (o.head !== false) el('path', { d: `M ${x1} ${y1} L ${b[0] - 4 * Math.sin(a)} ${b[1] + 4 * Math.cos(a)} L ${b[0] + 4 * Math.sin(a)} ${b[1] - 4 * Math.cos(a)} z`, fill: c }, g);
  }
  // fórmula em LaTeX dentro do desenho. Sem o MathJax ainda, reserva o lugar: a folha é redesenhada quando ele chega
  const cacheTex = {};
  function formula(g, tex, x, y, w, size = 17) {
    tex = W.virgula(tex);
    const em = size * K.F(); let s = cacheTex[tex];
    if (!s && window.MathJax && MathJax.tex2svg) { try { s = MathJax.tex2svg(tex, { display: true }).querySelector('svg'); cacheTex[tex] = s; } catch (e) { s = null; } }
    if (!s) return y + em * 2.4;
    const c = s.cloneNode(true), vb = c.getAttribute('viewBox').split(' ').map(Number), k = Math.min(em / 1000, w / vb[2]), h = vb[3] * k;
    c.setAttribute('x', x); c.setAttribute('y', y); c.setAttribute('width', vb[2] * k); c.setAttribute('height', h); c.removeAttribute('style'); c.style.color = INK; c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'fórmula: ' + tex); g.append(c);
    return y + h;
  }
  addEventListener('mathjax-ready', () => { if (T[K.tab()]) K.draw(); });
  // caixa clicável da figura. A cor é a da mesma etapa no resto do site, clareada para o papel
  function node(g, S, key, lines, cx, y, w, h, col, name) {
    const on = S.sel === key, b = el('g', {}, g); box(b, cx - w / 2, y, w, h, { fill: mix('#FFFFFF', col, on ? 0.75 : 0.34), stroke: INK, 'stroke-width': on ? 3 : 1.4, rx: 7 });
    lines.forEach((s, i) => st(b, s, cx, y + h / 2 + 1 + (i - (lines.length - 1) / 2) * 16.5 * K.F(), { weight: on ? 700 : 500 }));
    return click(b, () => { K.stop(); S.sel = key; K.draw(); }, name);
  }
  function plus(g, S, key, cx, y, name) {
    const on = S.sel === key, b = el('g', {}, g); el('circle', { cx, cy: y, r: 16, fill: 'transparent' }, b); el('circle', { cx, cy: y, r: 9, fill: on ? COL.res : '#FFFFFF', stroke: INK, 'stroke-width': on ? 2.6 : 1.5 }, b);
    el('path', { d: `M ${cx - 5} ${y} h 10 M ${cx} ${y - 5} v 10`, stroke: INK, 'stroke-width': 1.5 }, b); return click(b, () => { K.stop(); S.sel = key; K.draw(); }, name);
  }
  const step = (S, order, ms) => { let i = order.indexOf(S.sel); if (i >= order.length - 1) i = -1; K.run(ms, () => { i++; S.sel = order[i]; return i < order.length - 1; }); };
  const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

  /* ---------- medidas: do modelo da tela ou do GPT-2 small ---------- */
  const GPT2 = { V: 50257, d: 768, H: 12, dh: 64, dff: 3072, L: 12, T: 1024, qkvBias: true, outBias: false };
  const cfg = () => (fig.who === 'gpt2' ? GPT2 : Object.assign({}, W.S.model.cfg, { qkvBias: false, outBias: true }));
  const R = (a, b) => `\\mathbb{R}^{${tn(a)}\\times ${tn(b)}}`;

  /* =====================================================================================
     FIGURA 1 · ARQUITETURA
     ===================================================================================== */
  const fig = { sel: 'att', who: 'este' };
  const ORDER = ['emb', 'pos', 'norm1', 'att', 'add1', 'norm2', 'ffn', 'add2', 'normf', 'linear', 'softmax'];
  const LN = '\\mathrm{LN}(x) = \\frac{x-\\mu}{\\sqrt{\\sigma^2+\\epsilon}}\\odot\\gamma+\\beta';
  const res = c => `Os pesos que desembocam na soma começam menores, por 1/√N. N é o número de somas residuais: aqui, 2 × ${c.L} = ${2 * c.L}.`;
  // en: nome no paper · pt: tradução · tex: fórmulas · par: parâmetros · paper / aqui: de onde vem e o que muda · go: a etapa do site
  const PARTS = {
    emb: { en: 'Token Embedding', pt: 'tabela de palavras', tex: c => ['X_0 = U\\,W_e', `W_e \\in ${R(c.V, c.d)}`], par: p => p.emb, paper: 'Equação 2 do GPT-1. U marca qual token está em cada posição.', aqui: 'Um token é uma palavra inteira. No GPT-2, é um pedaço de palavra (BPE).', go: { kind: 'lookup' } },
    pos: { en: 'Positional Embedding', pt: 'posição aprendida', tex: c => ['h_0 = U\\,W_e + W_p', `W_p \\in ${R(c.T, c.d)}`], par: p => p.pos, paper: 'GPT-1, seção 4.1: posições aprendidas, no lugar das ondas de seno e cosseno de 2017.', aqui: 'Igual ao GPT-2, com espaço para 8 tokens em vez de 1.024.', go: { kind: 'posicao' } },
    norm1: { en: 'Layer Norm', pt: 'normalização antes da atenção', tex: () => [LN], par: p => p.norm, paper: 'GPT-2, seção 2.3: a normalização foi para a entrada de cada sub-bloco (Pre-LN). Em 2017 ela vinha depois da soma.', aqui: 'Igual ao GPT-2.', go: { kind: 'norm', which: 1 } },
    att: { en: 'Masked Multi-Head Attention', pt: 'atenção com máscara, em várias cabeças', tex: c => ['\\mathrm{head}_i = \\mathrm{softmax}\\!\\left(\\frac{Q_iK_i^{\\top}}{\\sqrt{d_k}} + M\\right)V_i', '\\mathrm{MultiHead}(X) = \\mathrm{Concat}(\\mathrm{head}_1,\\dots,\\mathrm{head}_h)\\,W^O', `h = ${c.H},\\quad d_k = d/h = ${c.dh}`], par: p => p.att, paper: 'Seção 3.2 do Transformer de 2017. A máscara M põe −∞ no futuro. Veja por dentro na Figura 2.', aqui: 'Q, K e V são só matrizes. O código do GPT-2 também soma um viés.', go: { kind: 'attn' } },
    add1: { en: 'Residual connection', pt: 'soma residual', tex: () => ["h' = h + \\mathrm{MultiHead}(\\mathrm{LN}(h))"], par: () => 0, paper: 'GPT-2, seção 2.3.', nota: res, aqui: 'Igual ao GPT-2.', go: { kind: 'residual', which: 1 } },
    norm2: { en: 'Layer Norm', pt: 'normalização antes da rede densa', tex: () => [LN], par: p => p.norm, paper: 'A mesma regra, com γ e β próprios.', aqui: 'Igual ao GPT-2.', go: { kind: 'norm', which: 2 } },
    ffn: { en: 'Feed Forward', pt: 'rede densa (MLP)', tex: c => ['\\mathrm{FFN}(x) = \\mathrm{GELU}(xW_1+b_1)\\,W_2+b_2', `W_1 \\in ${R(c.d, c.dff)},\\quad W_2 \\in ${R(c.dff, c.d)}`], par: p => p.ffn, paper: 'Equação 2 de 2017, com GELU no lugar de ReLU desde o GPT-1.', aqui: c => (c.dff === 4 * c.d ? 'Igual ao GPT-2: a camada do meio é 4 vezes mais larga.' : `Mesma conta. Aqui a camada do meio é ${c.dff / c.d} vezes mais larga; no GPT-2, 4 vezes.`), go: { kind: 'mlp' } },
    add2: { en: 'Residual connection', pt: 'soma residual', tex: () => ["h_\\ell = h' + \\mathrm{FFN}(\\mathrm{LN}(h'))"], par: () => 0, paper: 'GPT-2, seção 2.3.', nota: res, aqui: 'Igual ao GPT-2.', go: { kind: 'residual', which: 2 } },
    normf: { en: 'Layer Norm', pt: 'normalização final', tex: () => [LN], par: p => p.normf, paper: 'GPT-2, seção 2.3: uma normalização a mais, depois do último bloco. O GPT-1 e o modelo de 2017 não têm.', aqui: 'Igual ao GPT-2.', go: { kind: 'norm', which: 'f' } },
    linear: { en: 'Linear', pt: 'comparação com cada palavra', tex: c => [c.outBias ? 'z = h_L\\,W_e^{\\top} + b' : 'z = h_L\\,W_e^{\\top}', `W_e^{\\top} \\in ${R(c.d, c.V)}`], par: p => p.out, paper: 'Equação 2 do GPT-1. A tabela de palavras é reaproveitada: nenhuma matriz nova.', aqui: 'Soma um viés b por palavra. O GPT-2 não tem esse b.', go: { kind: 'logits' } },
    softmax: { en: 'Softmax', pt: 'de notas a probabilidades', tex: () => ['P(w_j) = \\frac{e^{z_j}}{\\sum_{k} e^{z_k}}'], par: () => 0, paper: 'Equação 2 do GPT-1.', aqui: 'Igual ao GPT-2.', go: { kind: 'logits' } },
  };
  const top1 = () => { const p = W.S.tr.probs[W.S.tr.T - 1], b = K.best(p); return [M.VOCAB[b], W.svg.pct(p[b])]; };
  // abre a página da camada, na estação certa do mapa
  function openPart(go) { const S = (W.mapState && W.mapState.stations) || [], i = S.findIndex(s => { const o = W.layerOf(s); return (s.block || 0) === 0 && o.kind === go.kind && o.which === go.which; }); W.push('camada', Object.assign({ layer: 0 }, i >= 0 ? { st: i } : {}, go)); }

  const T = {};
  T.arquitetura = {
    folha: true, name: 'Figura 1 · Arquitetura', q: 'O modelo deste site, desenhado como num artigo científico.',
    foot: 'O artigo do GPT-2 descreve a arquitetura só em texto. Esta figura é nossa, no estilo da Figura 1 do Transformer de 2017.', refs: [REFS.gpt2, REFS.code, REFS.gpt1, REFS.t17],
    ctl(c) { seg(c, 'medidas', [['este', 'este modelo'], ['gpt2', 'GPT-2 small']], () => fig.who, v => { fig.who = v; }); btn(c, 'abrir esta etapa no site', () => openPart(PARTS[fig.sel].go), true); },
    play() { step(fig, ORDER, 1900); },
    draw(g) {
      const n = narrow(), c = cfg(), me = fig.who === 'este', cx = 290, N = (key, lines, y, h, col, w = 196) => node(g, fig, key, lines, cx, y, w, h, col, `${PARTS[key].en}: ${PARTS[key].pt}`), bg = sheet(g, 100), up = (a, b) => arrow(g, [[cx, a], [cx, b]]);
      box(g, cx - 138, 170, 276, 282, { fill: '#E6E9F2', stroke: INK, 'stroke-width': 1.4, rx: 14 });
      // de baixo para cima, como no paper
      up(540, 528); up(496, 484); up(465, 428); up(402, 388); up(344, 332); up(313, 290); up(264, 250); up(212, 200); up(181, 154); up(126, 112); up(84, 70); up(42, 32);
      arrow(g, [[cx, 440], [cx - 120, 440], [cx - 120, 322], [cx - 10, 322]], { col: '#C2410C', w: 2 }); arrow(g, [[cx, 304], [cx - 120, 304], [cx - 120, 190], [cx - 10, 190]], { col: '#C2410C', w: 2 });
      arrow(g, [[142, 474], [cx - 10, 474]]);
      N('emb', ['Token Embedding'], 496, 32, COL.param); node(g, fig, 'pos', ['Positional', 'Embedding'], 80, 452, 122, 44, COL.pos, 'Positional Embedding: posição aprendida');
      N('norm1', ['Layer Norm'], 402, 26, COL.norm); N('att', ['Masked Multi-Head', 'Attention'], 344, 44, COL.att); N('norm2', ['Layer Norm'], 264, 26, COL.norm); N('ffn', ['Feed Forward'], 212, 38, COL.mlp);
      N('normf', ['Layer Norm'], 126, 28, COL.norm); N('linear', ['Linear'], 84, 28, COL.logit); N('softmax', ['Softmax'], 42, 28, '#4ADE80');
      plus(g, fig, 'add1', cx, 322, 'Residual connection: soma depois da atenção'); plus(g, fig, 'add2', cx, 190, 'Residual connection: soma depois da rede densa');
      const p0 = el('g', {}, g); el('circle', { cx, cy: 474, r: 9, fill: '#FFFFFF', stroke: INK, 'stroke-width': 1.5 }, p0); el('path', { d: `M ${cx - 5} 474 h 10 M ${cx} 469 v 10`, stroke: INK, 'stroke-width': 1.5 }, p0);
      st(g, `${c.L} ×`, 136, 312, { size: 22, anchor: 'end' });
      const [w1, p1] = top1(); st(g, me ? `próxima palavra: “${w1}”, ${p1}` : 'probabilidade de cada token', cx, 20, { it: true }); st(g, me ? cut(W.S.words.join(' '), 40) : 'tokens de entrada', cx, 553, { it: true });
      // formato do que passa em cada seta
      const t = me ? W.S.tr.T : 'T', dim = (y, b) => st(g, `${t} × ${typeof b === 'number' ? big(b) : b}`, cx + 148, y, { anchor: 'start', size: 13, fill: SOFT }); dim(512, c.d); dim(312, c.d); dim(140, c.d); dim(98, c.V);
      const cap = para(g, `Figura 1: arquitetura ${me ? 'deste modelo' : 'do GPT-2 small'}, de baixo para cima. À direita, o formato dos dados: tokens × números.`, 20, 582, n ? 480 : 500, { size: 13 });
      // a peça escolhida, em detalhe
      const P = PARTS[fig.sel], x = n ? 20 : 566, w = n ? 480 : 506, F = K.F(); let y = n ? cap + 24 : 34; if (n) { el('line', { x1: x, x2: x + w, y1: cap, y2: cap, stroke: RULE }, g); } else el('line', { x1: 540, x2: 540, y1: 24, y2: 596, stroke: RULE }, g);
      st(g, P.en, x, y, { anchor: 'start', size: 23, weight: 700 }); st(g, P.pt, x, y + 28 * F, { anchor: 'start', size: 15, it: true, fill: SOFT }); y += 56 * F;
      P.tex(c).forEach(s => { y = formula(g, s, x, y, w) + 14; }); y += 16;
      const cnt = W.L.paramCount(c), k = P.par(cnt), rep = ['norm1', 'norm2', 'att', 'ffn'].includes(fig.sel); st(g, k ? `${big(k)} parâmetros${rep ? ` por bloco, ${big(k * c.L)} no total` : ''}` : 'nenhum parâmetro', x, y, { anchor: 'start', size: 15, weight: 700 });
      st(g, `modelo inteiro: ${big(cnt.total)}`, x, y + 22 * F, { anchor: 'start', size: 13, fill: SOFT }); y += 58 * F;
      const val = v => (typeof v === 'function' ? v(cfg0()) : v);
      [['No paper', P.paper + (P.nota ? ' ' + P.nota(cfg0()) : '')], ['Neste site', val(P.aqui)]].forEach(([a, b]) => { st(g, a, x, y, { anchor: 'start', size: 14, weight: 700 }); y = para(g, b, x, y + 21 * F, w) + 12; });
      bg.setAttribute('height', Math.max(cap, y) + 6);
    },
  };
  const cfg0 = () => W.S.model.cfg;

  /* =====================================================================================
     FIGURA 2 · ATENÇÃO, com as matrizes de verdade
     ===================================================================================== */
  const at = { sel: 'softmax', l: 0, h: 0 };
  const OPS = ['Q', 'K', 'scores', 'scale', 'mask', 'softmax', 'V', 'out', 'concat', 'proj'];
  const OP = {
    Q: { t: 'Q, a consulta', tex: () => 'Q = X\\,W^Q', m: h => h.Q, s: 'Uma linha por palavra: o que ela procura.' },
    K: { t: 'K, a chave', tex: () => 'K = X\\,W^K', m: h => h.K, s: 'Uma linha por palavra: como ela se oferece para ser achada.' },
    V: { t: 'V, o conteúdo', tex: () => 'V = X\\,W^V', m: h => h.V, s: 'Uma linha por palavra: o que ela entrega a quem olhar para ela.' },
    scores: { t: 'MatMul', tex: () => 'S = Q\\,K^{\\top}', m: h => h.S, s: 'A nota de cada par. Linha: quem olha. Coluna: para quem.' },
    scale: { t: 'Scale', tex: h => `\\frac{Q\\,K^{\\top}}{\\sqrt{d_k}},\\qquad \\sqrt{d_k} = \\sqrt{${h.dk}} \\approx ${Math.sqrt(h.dk).toFixed(2).replace('.', '{,}')}`, m: h => h.Ss, s: 'As mesmas notas, menores, para o softmax não ficar extremo.' },
    mask: { t: 'Mask', tex: () => '\\frac{Q\\,K^{\\top}}{\\sqrt{d_k}} + M,\\qquad M_{ij} = -\\infty \\;\\text{ se }\\; j > i', m: h => h.Sm, s: 'O futuro recebe −∞. No paper a máscara é opcional; num GPT ela está sempre ligada.' },
    softmax: { t: 'SoftMax', tex: () => 'A = \\mathrm{softmax}\\!\\left(\\frac{Q\\,K^{\\top}}{\\sqrt{d_k}} + M\\right)', m: h => h.A, s: 'Os pesos de atenção. Cada linha soma 1.', att: true },
    out: { t: 'MatMul', tex: () => '\\mathrm{head}_i = A\\,V', m: h => h.O, s: 'A média dos conteúdos, pesada pela atenção. É a saída desta cabeça.' },
    concat: { t: 'Concat', tex: () => '\\mathrm{Concat}(\\mathrm{head}_1,\\dots,\\mathrm{head}_h)', m: (h, L) => L.concat, s: 'As saídas de todas as cabeças, lado a lado.' },
    proj: { t: 'Linear', tex: () => '\\mathrm{Concat}(\\mathrm{head}_1,\\dots,\\mathrm{head}_h)\\,W^O + b^O', m: (h, L) => L.attnOut, s: 'Mistura as cabeças. Este resultado entra na soma residual.' },
  };
  const LETRA = { Q: ['#0E7490', COL.q], K: ['#B45309', COL.k], V: ['#047857', COL.v] };
  function matrix(g, m, x, y, w, o) { // matriz real, com número dentro quando cabe
    const F = K.F(), words = W.S.words, lw = 96 * F, nc = m[0].length, cw = Math.min(64 * F, (w - lw) / nc), ch = Math.min(34, 270 / m.length), Rm = maxAbs(m), dec = cw >= 42 * F ? 2 : cw >= 31 * F ? 1 : -1, sq = m === o.square;
    range(nc).forEach(j => { if (sq) { const s = words[j], mx = Math.max(2, Math.floor(cw / (7 * F))); st(g, cut(s, mx), x + lw + (j + 0.5) * cw, y + 8, { size: 12, fill: SOFT }); } else st(g, String(j + 1), x + lw + (j + 0.5) * cw, y + 8, { size: 12, fill: SOFT }); });
    m.forEach((r, i) => { const yy = y + 22 + i * ch; st(g, cut(words[i], 12), x + lw - 10, yy + ch / 2, { anchor: 'end', size: 13.5 });
      r.forEach((v, j) => { const inf = !Number.isFinite(v), hide = sq && j > i && o.att; box(g, x + lw + j * cw + 1, yy + 1, cw - 2, ch - 2, { rx: 3, fill: inf || hide ? '#D5DAE6' : o.att ? mix('#FFFFFF', COL.att, 0.1 + 0.8 * v) : mix('#FFFFFF', v >= 0 ? '#F97316' : '#3B82F6', 0.08 + 0.72 * Math.abs(v) / Rm) });
        if (inf) st(g, '−∞', x + lw + (j + 0.5) * cw, yy + ch / 2 + 1, { size: 12.5, fill: SOFT }); else if (dec >= 0) st(g, hide ? '0' : fmt(v, dec), x + lw + (j + 0.5) * cw, yy + ch / 2 + 1, { mono: true, size: 11.5, fill: INK }); }); });
    return y + 22 + m.length * ch;
  }
  T.atencao2 = {
    folha: true, name: 'Figura 2 · Atenção', col: COL.att, q: 'A caixa de atenção aberta. Clique numa peça e veja a matriz de verdade que sai dela.',
    foot: 'Redesenho da Figura 2 do Transformer de 2017, com a máscara sempre ligada, como num GPT. As matrizes são do modelo desta página, lendo a sua frase.', refs: [REFS.t17],
    ctl(c) {
      const z = W.S.model.cfg; at.l = Math.min(at.l, z.L - 1); at.h = Math.min(at.h, z.H - 1);
      seg(c, 'bloco', range(z.L).map(i => [i, String(i + 1)]), () => at.l, v => { at.l = v; }); seg(c, 'cabeça', range(z.H).map(i => [i, String(i + 1)]), () => at.h, v => { at.h = v; });
    },
    play() { step(at, OPS, 1900); },
    draw(g) {
      const n = narrow(), F = K.F(), L = W.S.tr.layers[at.l], h = L.heads[at.h], z = W.S.model.cfg, bg = sheet(g, 100), a = 118, b = 388, N = (key, s, cx, y, w, hh, col, nm) => node(g, at, key, s, cx, y, w, hh, col, nm || `${OP[key].t}: ver a matriz`), V = (x, y0, y1) => arrow(g, [[x, y0], [x, y1]]);
      const letter = (key, x, y) => { const q = el('g', {}, g), on = at.sel === key; el('circle', { cx: x, cy: y, r: 16, fill: on ? mix('#FFFFFF', LETRA[key][1], 0.6) : 'transparent', stroke: on ? INK : 'none', 'stroke-width': 2 }, q); st(q, key, x, y + 1, { size: 20, weight: 700, fill: on ? INK : LETRA[key][0] }); click(q, () => { K.stop(); at.sel = key; K.draw(); }, `${OP[key].t}: ver a matriz`); };
      // (a) uma cabeça
      V(a, 84, 58); V(a, 150, 118); V(a, 210, 180); V(a, 270, 240); V(a, 330, 300); V(a - 26, 396, 362); V(a + 26, 396, 362); arrow(g, [[a + 86, 396], [a + 86, 134], [a + 28, 134], [a + 28, 118]]);
      N('out', ['MatMul'], a, 86, 104, 32, COL.v); N('softmax', ['SoftMax'], a, 148, 104, 32, COL.att); N('mask', ['Mask'], a, 208, 104, 32, '#8A94B8'); N('scale', ['Scale'], a, 268, 104, 32, COL.pos); N('scores', ['MatMul'], a, 328, 104, 32, COL.act);
      letter('Q', a - 26, 414); letter('K', a + 26, 414); letter('V', a + 86, 414);
      // (b) todas as cabeças
      V(b, 84, 58); V(b, 150, 118); V(b, 214, 180); [2, 1].forEach(i => box(g, b - 100 + i * 7, 216 - i * 7, 200, 52, { fill: mix('#FFFFFF', COL.att, 0.12), stroke: '#8790A8', rx: 8 })); ['V', 'K', 'Q'].forEach((k, i) => { const x = b + (i - 1) * 78; [2, 1].forEach(q => box(g, x - 33 + q * 5, 328 - q * 5, 66, 32, { fill: '#FFFFFF', stroke: '#8790A8', rx: 7 })); V(x, 328, 268); V(x, 396, 360); });
      N('proj', ['Linear'], b, 86, 104, 32, COL.param); N('concat', ['Concat'], b, 148, 104, 32, COL.res); N('softmax', ['Scaled Dot-Product', 'Attention'], b, 216, 200, 52, COL.att, 'uma cabeça inteira: ver os pesos de atenção');
      ['V', 'K', 'Q'].forEach((k, i) => { const x = b + (i - 1) * 78; N(k, ['Linear'], x, 328, 66, 32, LETRA[k][1], `Linear que produz ${OP[k].t}`); st(g, 'X', x, 412, { size: 18, it: true }); });
      st(g, `h = ${z.H}`, b + 112, 190, { anchor: 'end', size: 14, it: true });
      st(g, '(a) uma cabeça', a + 10, 456, { size: 14 }); st(g, '(b) todas as cabeças', b, 456, { size: 14 });
      const cap = para(g, 'Figura 2: (a) Scaled Dot-Product Attention. (b) Multi-Head Attention: h cabeças em paralelo. Q, K e V saem do mesmo X, por isso o nome autoatenção.', 20, 492, n ? 480 : 490, { size: 13 });
      const O = OP[at.sel], x = n ? 20 : 566, w = n ? 480 : 506; let y = n ? cap + 24 : 34; if (n) el('line', { x1: x, x2: x + w, y1: cap, y2: cap, stroke: RULE }, g); else el('line', { x1: 540, x2: 540, y1: 24, y2: 510, stroke: RULE }, g);
      const all = at.sel === 'concat' || at.sel === 'proj', m = O.m(h, L);
      st(g, O.t, x, y, { anchor: 'start', size: 23, weight: 700 }); st(g, `bloco ${at.l + 1}, ${all ? 'todas as cabeças' : `cabeça ${at.h + 1}`} · matriz ${m.length} × ${m[0].length}`, x, y + 28 * F, { anchor: 'start', size: 14, it: true, fill: SOFT }); y += 56 * F;
      y = formula(g, O.tex(h), x, y, w) + 20; y = matrix(g, m, x, y, w, { att: O.att, square: [h.S, h.Ss, h.Sm, h.A].includes(m) ? m : null }) + 24; y = para(g, O.s, x, y, w, { size: 15 });
      bg.setAttribute('height', Math.max(cap, y) + 6);
    },
  };

  /* =====================================================================================
     TABELA 1 · CONFIGURAÇÃO
     ===================================================================================== */
  T.config = {
    folha: true, name: 'Tabela 1 · Configuração', col: '#A5B4FC', q: 'O que este modelo tem de igual e de diferente do GPT-2 e do Transformer de 2017?',
    foot: '2017: tabela 3 do artigo, modelo base. GPT-2: seção 2.3, tabela 2 e o código publicado. A tabela do artigo diz 117 milhões; a soma pelo código dá 124 milhões.', refs: [REFS.t17, REFS.gpt2, REFS.code], ctl() {},
    draw(g) {
      const n = narrow(), F = K.F(), S = K.SW(), c = cfg0(), p = W.L.paramCount(Object.assign({}, c, { qkvBias: false, outBias: true })), p2 = W.L.paramCount(GPT2), bg = sheet(g, 100), x0 = n ? 14 : 60, x1 = S - x0;
      const rows = [ // [linha, 2017, GPT-2, este, 0 igual ao GPT-2 · 1 só o tamanho · 2 diferente]
        ['tipo', 'encoder-decoder', 'só decoder', 'só decoder', 0], ['normalização', 'depois da soma', 'antes', 'antes', 0], ['posição', 'seno e cosseno', 'aprendida', 'aprendida', 0], ['ativação', 'ReLU', 'GELU', 'GELU', 0], ['saída usa a tabela Wₑ', 'sim', 'sim', 'sim', 0],
        ['viés em Q, K, V', 'não', 'sim', 'não', 2], ['viés na saída', '–', 'não', 'sim', 2], ['token', n ? 'pedaço' : 'pedaço de palavra', n ? 'pedaço' : 'pedaço de palavra', n ? 'palavra' : 'palavra inteira', 2],
        ['blocos, L', '6 + 6', '12', big(c.L), 1], ['largura, d', '512', '768', big(c.d), 1], ['cabeças, h', '8', '12', big(c.H), 1], ['rede densa, dff', '2.048', '3.072', big(c.dff), 1], ['vocabulário, V', '≈ 37.000', '50.257', big(c.V), 1], ['contexto, T', '–', '1.024', big(c.T), 1], ['parâmetros', '65 milhões', n ? '124 mi' : big(p2.total), big(p.total), 1]];
      const X = n ? [x0, 262, 378, x1 - 24] : [x0, 520, 730, 950], rh = n ? 34 : 29, MARK = [['=', '#047857', 'igual ao GPT-2'], ['↕', '#1D4ED8', 'só muda o tamanho'], ['≠', '#B91C1C', 'diferente do GPT-2']];
      let y = para(g, 'Tabela 1: configuração do modelo deste site ao lado dos dois artigos de onde ele vem.', x0, 30, x1 - x0, { size: 14 }) + 4;
      const line = (yy, w) => el('line', { x1: x0, x2: x1, y1: yy, y2: yy, stroke: INK, 'stroke-width': w }, g);
      line(y, 2); y += rh / 2 + 3; [n ? '2017' : 'Transformer, 2017', n ? 'GPT-2' : 'GPT-2 small, 2019', n ? 'este' : `este modelo (${M.SIZES[W.S.size].name})`].forEach((s, i) => st(g, s, X[i + 1], y, { anchor: 'end', size: n ? 13 : 14.5, weight: 700 })); y += rh / 2 + 3; line(y, 1);
      rows.forEach((r, i) => { const yy = y + (i + 0.5) * rh + (i > 7 ? 8 : 0); if (i === 8) line(yy - rh / 2 - 4, 0.8); st(g, n ? r[0].replace('saída usa a tabela Wₑ', 'saída reusa Wₑ') : r[0], x0, yy, { anchor: 'start', size: n ? 12.5 : 14.5 }); [1, 2, 3].forEach(k => st(g, n ? r[k].replace('encoder-decoder', 'enc-dec').replace('depois da soma', 'depois').replace('seno e cosseno', 'ondas') : r[k], X[k], yy, { anchor: 'end', size: n ? 12.5 : 14.5, weight: k === 3 ? 700 : 500 })); const mk = MARK[r[4]]; st(g, mk[0], n ? x1 : X[3] + 40, yy, { anchor: n ? 'end' : 'middle', size: 16, weight: 700, fill: mk[1] }); });
      y += rows.length * rh + 10; line(y, 2); y += 24;
      MARK.forEach(([s, col, t], i) => { const xx = n ? x0 : x0 + i * 220, yy = n ? y + i * 26 : y; st(g, s, xx + 6, yy, { size: 16, weight: 700, fill: col }); st(g, t, xx + 24, yy, { anchor: 'start', size: 13.5 }); });
      bg.setAttribute('height', y + (n ? 72 : 20));
    },
  };

  // peças da folha, para desenhar a figura de outro modelo no mesmo estilo (node e plus recebem um estado { sel })
  W.paper = { sheet, st, para, arrow, formula, node, plus, step, matrix, openPart, REFS, INK, SOFT, RULE };

  K.add('No paper', 'paper', '#EAF0FF', T);
  // é o modelo principal: vem primeiro, antes dos outros Transformers
  const G = K.sets.avancado.groups; G.unshift(G.pop()); K.sets.avancado.tab = 'arquitetura';
  $('#mpaper').onclick = () => { $('#mpanel').hidden = true; if (W.curName === 'avancado') { W.open('avancado', { tab: 'arquitetura' }); } else W.push('avancado', { tab: 'arquitetura' }); };
})();
