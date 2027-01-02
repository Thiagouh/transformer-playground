/* Transformer 3D — "Dúvidas comuns" (FAQ), com a explicação visual de Q, K e V usando os números do modelo treinado. */
(function () {
  'use strict';
  const { E, M, $ } = W, fmt = W.fmt, NS = 'http://www.w3.org/2000/svg';
  const C = { q: '#22D3EE', k: '#F59E0B', v: '#34D399', o: '#F472B6' };
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  let cur = 'qkv', fig = { tok: null, head: 0, stage: 0, par: null };

  /* ---------- referência no canto: chamada de qualquer modo ---------- */
  const TITLES = (W.faqTitles = {});
  W.duvida = () => cur; // a que está aberta
  W.faq = (id = 'qkv') => { if (W.curName === 'faq') W.open('faq', { q: id }); else W.push('faq', { q: id }); };
  W.faqPill = (id = 'qkv') => `<button class="faqpill" data-faq="${id}" title="Abrir em Dúvidas comuns">?<span>${esc(TITLES[id] || 'Dúvidas comuns')}</span></button>`;
  W.setFaqRef = id => { const b = $('#faqref'); if (!b) return; if (!id) { b.hidden = true; return; } b.innerHTML = `?<span>${esc(TITLES[id])}</span>`; b.setAttribute('aria-label', 'Dúvida: ' + TITLES[id]); b.title = TITLES[id]; b.dataset.faq = id; b.hidden = false; };
  document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-faq]'); if (!t) return; e.preventDefault(); e.stopPropagation(); W.faq(t.dataset.faq); }, true);

  /* ---------- SVG ---------- */
  function el(tag, a = {}, p) { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }
  function tx(p, s, x, y, o = {}) { const t = el('text', Object.assign({ x, y, 'text-anchor': o.anchor || 'middle', 'dominant-baseline': 'middle', fill: o.fill || '#C9D3F5', 'font-size': o.size || 14, 'font-weight': o.weight || 500, 'font-family': o.mono ? 'JetBrains Mono, monospace' : 'Inter, sans-serif' }), p); W.poeSvg(t, String(s)); return t; }
  function arrow(p, x0, y0, x1, y1, col, w = 3, op = 1) {
    const id = 'ah' + col.slice(1); if (!p.querySelector('#' + id)) { const d = el('defs', {}, p), m = el('marker', { id, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 11, markerHeight: 11, markerUnits: 'userSpaceOnUse', orient: 'auto' }, d); el('path', { d: 'M0 0 L10 5 L0 10 z', fill: col }, m); }
    const len = Math.hypot(x1 - x0, y1 - y0); if (len < 1) return null;
    return el('line', { x1: x0, y1: y0, x2: x1, y2: y1, stroke: col, 'stroke-width': w, 'stroke-linecap': 'round', opacity: op, 'marker-end': len > 12 ? `url(#${id})` : '' }, p);
  }
  const svgOf = (w, h) => el('svg', { viewBox: `0 0 ${w} ${h}`, class: 'fsvg' });

  /* rótulos que não se sobrepõem: cada novo rótulo procura a posição livre mais próxima */
  function placer(bounds) {
    const used = [];
    const hit = (r) => used.some(u => r.x < u.x + u.w && r.x + r.w > u.x && r.y < u.y + u.h && r.y + r.h > u.y);
    return {
      block(x, y, w, h) { used.push({ x, y, w, h }); },
      add(p, s, ax, ay, o = {}) {
        const fs = o.size || 12, w = s.length * fs * 0.64 + 16, h = fs + 10, dx = o.dx == null ? 1 : o.dx;
        const cands = [];
        if (o.dir) { const [ux, uy] = o.dir, m = Math.hypot(ux, uy) || 1; for (let r = 0; r <= 90; r += 5) { const cx = ax + ux / m * (w / 2 * Math.abs(ux / m) + h / 2 * Math.abs(uy / m) + 6 + r), cyy = ay + uy / m * (w / 2 * Math.abs(ux / m) + h / 2 * Math.abs(uy / m) + 6 + r); cands.push([cx - w / 2, cyy - h / 2]); for (const sgn of [1, -1]) cands.push([cx - w / 2 - uy / m * sgn * (h + 2) * (r / 30 + 1), cyy - h / 2 + ux / m * sgn * (h + 2) * (r / 30 + 1)]); } }
        for (let r = 0; r <= 60; r += 6) for (const [sx, sy] of [[dx, -1], [dx, 1], [-dx, -1], [-dx, 1], [0, -1], [0, 1]]) cands.push([ax + sx * (8 + r) + (sx < 0 ? -w : sx === 0 ? -w / 2 : 0), ay + sy * (6 + r) - (sy < 0 ? h : 0)]);
        let pick = cands.find(([x, y]) => { const R = { x, y, w, h }; return !hit(R) && (!bounds || (x >= bounds.x && y >= bounds.y && x + w <= bounds.x + bounds.w && y + h <= bounds.y + bounds.h)); }) || cands[0];
        const R = { x: pick[0], y: pick[1], w, h }; used.push(R);
        if (o.subtle) { const t = tx(p, s, R.x + w / 2, R.y + h / 2 + 0.5, { fill: o.fill, size: fs, weight: 600, mono: true }); t.setAttribute('class', 'vlab'); if (o.key) t.dataset.key = o.key; return R; }
        el('rect', { x: R.x, y: R.y, width: w, height: h, rx: 6, fill: '#070B16', opacity: 0.85, stroke: o.stroke || 'none' }, p);
        tx(p, s, R.x + w / 2, R.y + h / 2 + 0.5, { fill: o.fill, size: fs, weight: o.weight || 600, mono: true });
        return R;
      },
    };
  }

  W.DV = { el, tx, placer, esc }; // peças de desenho que o qkv.js também usa

  /* figura 1: a biblioteca */
  function figLibrary() {
    const s = svgOf(880, 340);
    const box = (x, y, w, h, stroke, fill = '#0D1430') => el('rect', { x, y, width: w, height: h, rx: 12, fill, stroke }, s);
    box(20, 120, 220, 84, C.q); tx(s, 'QUERY · o seu pedido', 130, 143, { fill: C.q, size: 12, weight: 700 }); tx(s, '“livro sobre gatos”', 130, 175, { fill: '#EAF0FF', size: 16, weight: 600 });
    const books = [['animais domésticos', 'cuidar de gatos', 0.78], ['receitas', 'bolo de cenoura', 0.04], ['felinos selvagens', 'leões e tigres', 0.18]];
    books.forEach(([key, val, a], n) => { const y = 24 + n * 100, x = 370;
      el('path', { d: `M 240 162 C 300 162, 310 ${y + 42}, ${x} ${y + 42}`, stroke: C.k, 'stroke-width': 1.5 + a * 10, fill: 'none', opacity: 0.85 }, s);
      box(x, y, 190, 84, '#2A3560'); el('rect', { x: x + 1, y: y + 1, width: 188, height: 28, rx: 11, fill: C.k + '33' }, s);
      tx(s, 'KEY · ' + key, x + 95, y + 15, { fill: C.k, size: 12, weight: 700 }); tx(s, 'VALUE · ' + val, x + 95, y + 57, { fill: C.v, size: 12.5, weight: 600 });
      const lb = el('g', {}, s); el('rect', { x: 286, y: y + 26, width: 44, height: 22, rx: 7, fill: '#070B16', stroke: C.k + '88' }, lb); tx(lb, Math.round(a * 100) + '%', 308, y + 37.5, { fill: '#EAF0FF', size: 12, weight: 700, mono: true });
      el('path', { d: `M 560 ${y + 42} C 620 ${y + 42}, 630 162, 680 162`, stroke: C.v, 'stroke-width': 1.5 + a * 10, fill: 'none', opacity: 0.85 }, s); });
    box(680, 120, 180, 84, C.o); tx(s, 'O QUE VOCÊ LEVA', 770, 142, { fill: C.o, size: 12, weight: 700 }); tx(s, '78% cuidar de gatos', 770, 166, { fill: '#EAF0FF', size: 12, mono: true }); tx(s, '18% felinos · 4% bolo', 770, 186, { fill: '#8A94B8', size: 12, mono: true });
    tx(s, '① compara o pedido com cada etiqueta', 305, 326, { fill: '#8A94B8', size: 12.5 }); tx(s, '② leva o conteúdo na proporção da combinação', 650, 326, { fill: '#8A94B8', size: 12.5 });
    return s;
  }
  /* figura 2: uma palavra, três papéis */
  function figRoles(c) {
    const s = svgOf(880, 270), i = c.i, x = c.L.attnIn[i], hd = c.L.heads[c.h];
    const per = Math.ceil(x.length / Math.ceil(x.length / 4)), lines = []; for (let k = 0; k < x.length; k += per) lines.push(x.slice(k, k + per).map(v => fmt(v, 2)).join('  '));
    const bh = 70 + lines.length * 17;
    el('rect', { x: 20, y: 135 - bh / 2, width: 220, height: bh, rx: 12, fill: '#0D1430', stroke: '#2A3560' }, s);
    tx(s, `“${c.words[i]}”`, 130, 135 - bh / 2 + 24, { fill: '#EAF0FF', size: 18, weight: 700, mono: true });
    lines.forEach((ln, k) => tx(s, ln, 130, 135 - bh / 2 + 50 + k * 17, { size: 12, mono: true, fill: '#A5B4D6' }));
    tx(s, `x: ${x.length} números`, 130, 135 + bh / 2 - 14, { size: 11, fill: '#7D88AF' });
    [['Q', 'o que eu procuro', C.q, hd.Q[i]], ['K', 'como eu me apresento', C.k, hd.K[i]], ['V', 'o que eu entrego', C.v, hd.V[i]]].forEach(([n, d, col, v], k) => {
      const y = 45 + k * 90; el('path', { d: `M 240 135 C 300 135, 300 ${y}, 360 ${y}`, stroke: col, 'stroke-width': 2.5, fill: 'none' }, s);
      el('rect', { x: 360, y: y - 22, width: 92, height: 44, rx: 10, fill: col + '22', stroke: col }, s); tx(s, '× W_' + n, 406, y, { fill: col, size: 14, weight: 700, mono: true });
      arrow(s, 452, y, 500, y, col, 2.5);
      tx(s, `${n} = (${v.map(z => fmt(z, 2)).join('; ')})`, 512, y - 10, { anchor: 'start', fill: col, size: 15, weight: 700, mono: true });
      tx(s, d, 512, y + 12, { anchor: 'start', fill: '#C9D3F5', size: 13 }); });
    tx(s, `números reais: bloco 1, cabeça ${c.h + 1}`, 860, 258, { anchor: 'end', fill: '#7D88AF', size: 11 });
    return s;
  }
  /* figura 4: o que as cabeças compartilham */
  function figShare() {
    const cfg = W.S.model.cfg, H = Math.min(cfg.H, 4), s = svgOf(880, 70 + H * 70 + (cfg.H > H ? 20 : 0));
    const midY = 40 + H * 35;
    el('rect', { x: 20, y: midY - 40, width: 170, height: 80, rx: 12, fill: '#0D1430', stroke: '#60A5FA' }, s);
    tx(s, 'x (a mesma entrada)', 105, midY - 12, { fill: '#60A5FA', size: 13, weight: 700 }); tx(s, 'COMPARTILHADA', 105, midY + 14, { fill: '#8A94B8', size: 11, weight: 700 });
    for (let h = 0; h < H; h++) { const y = 40 + h * 70, col = (W.HEADCOL || ['#38BDF8', '#F472B6', '#A3E635', '#FBBF24'])[h % 8];
      el('path', { d: `M 190 ${midY} C 240 ${midY}, 240 ${y + 25}, 290 ${y + 25}`, stroke: '#60A5FA', 'stroke-width': 2, fill: 'none', opacity: 0.7 }, s);
      el('rect', { x: 290, y, width: 300, height: 50, rx: 10, fill: col + '18', stroke: col }, s);
      tx(s, `cabeça ${h + 1}`, 340, y + 25, { fill: col, size: 13, weight: 700 });
      ['W_Q', 'W_K', 'W_V'].forEach((n, k) => { el('rect', { x: 395 + k * 62, y: y + 11, width: 54, height: 28, rx: 6, fill: '#070B16', stroke: [C.q, C.k, C.v][k] + '99' }, s); tx(s, n + (h + 1), 422 + k * 62, y + 25.5, { fill: [C.q, C.k, C.v][k], size: 11.5, weight: 700, mono: true }); });
      el('path', { d: `M 590 ${y + 25} C 640 ${y + 25}, 640 ${midY}, 690 ${midY}`, stroke: col, 'stroke-width': 2, fill: 'none', opacity: 0.8 }, s); }
    if (cfg.H > H) tx(s, `… mais ${cfg.H - H} cabeças`, 440, 40 + H * 70 + 6, { fill: '#8A94B8', size: 12 });
    el('rect', { x: 690, y: midY - 40, width: 170, height: 80, rx: 12, fill: '#0D1430', stroke: C.o }, s);
    tx(s, 'colar + W_O', 775, midY - 12, { fill: C.o, size: 14, weight: 700, mono: true }); tx(s, 'COMPARTILHADA', 775, midY + 14, { fill: '#8A94B8', size: 11, weight: 700 });
    tx(s, 'PRÓPRIO DE CADA CABEÇA', 440, 20, { fill: '#8A94B8', size: 11, weight: 700 });
    return s;
  }

  /* seção 6: as contas como matrizes, com destaque de linha × coluna */
  function buildCalc(box, c) {
    const blk = W.S.model.blocks[0].heads[c.h], hd = c.L.heads[c.h], X = c.L.attnIn, T = c.T, d = X[0].length, dk = c.cfg.dh, wd = c.words;
    const Kt = hd.K[0].map((_, a) => hd.K.map(r => r[a]));
    const mx = (id, M, o) => `<div class="mx"><div class="mxn">${o.name}<small>${o.shape}</small></div><table class="mxt">` +
      (o.cols ? `<tr><th></th>${o.cols.map(x => `<th>${esc(x)}</th>`).join('')}</tr>` : '') +
      M.map((row, r) => `<tr>${o.rows ? `<th>${esc(o.rows[r])}</th>` : ''}${row.map((v, cc) => `<td data-m="${id}" data-r="${r}" data-c="${cc}" class="${o.mask && v === -Infinity ? 'inf' : ''}">${v === -Infinity ? '−∞' : o.pct ? Math.round(v * 100) + '%' : fmt(v, 2)}</td>`).join('')}</tr>`).join('') + '</table></div>';
    const dn = [...Array(d).keys()].map(j => 'd' + (j + 1)), kn = [...Array(dk).keys()].map(j => 'c' + (j + 1));
    const op = s => `<div class="mxop">${s}</div>`;
    box.innerHTML = `
      <div class="calc"><div class="cstep">a · a tabela X: uma linha por palavra</div>
        <div class="mmrow">${mx('X0', X, { name: 'X', shape: `${T} × ${d}`, rows: wd, cols: dn })}</div>
        <p class="cnote">${T} palavras (linhas) × ${d} números cada (colunas). É a mesma coluna de números de cada palavra que aparece no mapa, só que deitada: aqui cada palavra é uma linha.</p></div>
      <div class="calc" data-calc="q"><div class="cstep">b · Q = X · W<sub>Q</sub> (K e V saem igual, com W<sub>K</sub> e W<sub>V</sub>)</div>
        <div class="mmrow">${mx('qa', X, { name: 'X', shape: `${T} × ${d}`, rows: wd, cols: dn })}${op('×')}${mx('qb', blk.Wq, { name: 'W<sub>Q</sub>', shape: `${d} × ${dk}`, rows: dn, cols: kn })}${op('=')}${mx('qc', hd.Q, { name: 'Q', shape: `${T} × ${dk}`, rows: wd, cols: kn })}</div>
        <p class="cnote">Regra da multiplicação de matrizes: cada número do resultado = <b>uma linha da esquerda</b> combinada com <b>uma coluna da direita</b> (multiplica par a par e soma). Por isso o número de colunas da esquerda (${d}) precisa ser igual ao número de linhas da direita (${d}), e o resultado fica ${T} × ${dk}.</p>
        <div class="cexp" data-exp="q"></div></div>
      <div class="calc"><div class="cstep">c · Kᵀ: “transpor” é só virar a tabela de lado</div>
        <div class="mmrow">${mx('k0', hd.K, { name: 'K', shape: `${T} × ${dk}`, rows: wd, cols: kn })}${op('vira')}${mx('k1', Kt, { name: 'K<sup>⊤</sup>', shape: `${dk} × ${T}`, rows: kn, cols: wd })}</div>
        <p class="cnote">As linhas de K viram colunas. Cada palavra, que era uma linha, agora é uma coluna. Isso é necessário para que a regra “linha × coluna” compare a Query de uma palavra com a Key de outra no passo seguinte.</p></div>
      <div class="calc" data-calc="s"><div class="cstep">d · Q · Kᵀ: o score de todo par de palavras</div>
        <div class="mmrow">${mx('sa', hd.Q, { name: 'Q', shape: `${T} × ${dk}`, rows: wd.map(w => 'q ' + w), cols: kn })}${op('×')}${mx('sb', Kt, { name: 'K<sup>⊤</sup>', shape: `${dk} × ${T}`, rows: kn, cols: wd.map(w => 'k ' + w) })}${op('=')}${mx('sc', hd.S, { name: 'Q K<sup>⊤</sup>', shape: `${T} × ${T}`, rows: wd.map(w => 'q ' + w), cols: wd.map(w => 'k ' + w) })}</div>
        <p class="cnote">Linha i, coluna j = “quanto a pergunta da palavra i combina com a etiqueta da palavra j”. É o mesmo produto interno q·k do passo 2 da seção 3, feito para todos os pares de uma vez.</p>
        <div class="cexp" data-exp="s"></div></div>
      <div class="calc"><div class="cstep">e · ÷ √${dk}, máscara e softmax (linha por linha)</div>
        <div class="mmrow">${mx('m0', hd.Sm, { name: `QK<sup>⊤</sup>/√${dk} + máscara`, shape: `${T} × ${T}`, rows: wd.map(w => 'q ' + w), cols: wd.map(w => 'k ' + w), mask: true })}${op('softmax →')}${mx('m1', hd.A, { name: 'A (atenção)', shape: `${T} × ${T}`, rows: wd.map(w => 'q ' + w), cols: wd.map(w => 'k ' + w), pct: true })}</div>
        <p class="cnote">Tudo é dividido por √${dk}. Acima da diagonal fica −∞: são as palavras futuras. O softmax transforma cada <b>linha</b> em porcentagens que somam 100%, e −∞ vira 0%.</p></div>
      <div class="calc" data-calc="o"><div class="cstep">f · A · V: cada palavra recebe uma mistura dos Values</div>
        <div class="mmrow">${mx('oa', hd.A, { name: 'A', shape: `${T} × ${T}`, rows: wd, cols: wd.map(w => 'v ' + w), pct: true })}${op('×')}${mx('ob', hd.V, { name: 'V', shape: `${T} × ${dk}`, rows: wd.map(w => 'v ' + w), cols: kn })}${op('=')}${mx('oc', hd.O, { name: 'saída da cabeça', shape: `${T} × ${dk}`, rows: wd, cols: kn })}</div>
        <p class="cnote">Mesma regra linha × coluna: a linha de porcentagens de uma palavra pondera a coluna correspondente dos Values. O resultado é a seta rosa do passo 4 da seção 3, para cada palavra.</p>
        <div class="cexp" data-exp="o"></div></div>`;
    const SPEC = {
      q: { a: 'qa', b: 'qb', c: 'qc', A: X, B: blk.Wq, C: hd.Q, nm: (r, cc) => `Q[${wd[r]}][c${cc + 1}]`, fa: v => fmt(v, 2), fb: v => fmt(v, 2) },
      s: { a: 'sa', b: 'sb', c: 'sc', A: hd.Q, B: Kt, C: hd.S, nm: (r, cc) => `score(q ${wd[r]}, k ${wd[cc]})`, fa: v => fmt(v, 2), fb: v => fmt(v, 2) },
      o: { a: 'oa', b: 'ob', c: 'oc', A: hd.A, B: hd.V, C: hd.O, nm: (r, cc) => `saída[${wd[r]}][c${cc + 1}]`, fa: v => Math.round(v * 100) + '%', fb: v => fmt(v, 2) },
    };
    const show = (k, r, cc) => {
      const sp = SPEC[k], wrap = box.querySelector(`[data-calc="${k}"]`);
      wrap.querySelectorAll('td').forEach(t => t.classList.remove('hr', 'hc', 'hx'));
      wrap.querySelectorAll(`td[data-m="${sp.a}"][data-r="${r}"]`).forEach(t => t.classList.add('hr'));
      wrap.querySelectorAll(`td[data-m="${sp.b}"][data-c="${cc}"]`).forEach(t => t.classList.add('hc'));
      wrap.querySelectorAll(`td[data-m="${sp.c}"][data-r="${r}"][data-c="${cc}"]`).forEach(t => t.classList.add('hx'));
      const terms = sp.A[r].map((a, j) => `<span class="ta">${sp.fa(a)}</span>×<span class="tb">${sp.fb(sp.B[j][cc])}</span>`);
      wrap.querySelector('.cexp').innerHTML = `<b>${esc(sp.nm(r, cc))}</b> = linha <span class="ta">“${esc(wd[r])}”</span> × coluna ${cc + 1} = ${terms.join(' + ')} = <b class="tx">${fmt(sp.C[r][cc], 3)}</b>`;
    };
    Object.keys(SPEC).forEach(k => { const sp = SPEC[k], wrap = box.querySelector(`[data-calc="${k}"]`);
      wrap.querySelectorAll(`td[data-m="${sp.c}"]`).forEach(t => { t.addEventListener('mouseenter', () => show(k, +t.dataset.r, +t.dataset.c)); t.addEventListener('click', () => show(k, +t.dataset.r, +t.dataset.c)); });
      show(k, c.i, 0); });
  }

  function figCtx() {
    const tr = W.S.tr, T = tr.T; if (fig.tok == null || fig.tok >= T) fig.tok = T - 1; if (fig.head >= tr.layers[0].heads.length) fig.head = 0;
    return { tr, T, words: W.S.words, i: fig.tok, h: fig.head, L: tr.layers[0], cfg: W.S.model.cfg };
  }

  /* ---------- conteúdo ---------- */
  const QA = [
    { id: 'qkv', q: 'O que exatamente é Q, K e V?', body: renderQKV },
    { id: 'heads', q: 'O que é uma “cabeça” de atenção?', body: () => simple(
      `<p>Uma cabeça é uma atenção completa, com as suas próprias matrizes W<sub>Q</sub>, W<sub>K</sub> e W<sub>V</sub>. Como cada cabeça aprende matrizes diferentes, cada uma pode procurar uma coisa diferente: uma pode ligar o verbo a quem fez a ação, outra pode ligar palavras vizinhas.</p>
       <p>Todas as cabeças rodam <b>ao mesmo tempo</b>, lado a lado (no mapa, são as pistas coloridas). No fim, as saídas são coladas e misturadas pela matriz W<sub>O</sub>. O que elas compartilham (e o que não) está em <a href="#" data-faqin="share">“As cabeças compartilham alguma coisa?”</a>.</p>
       <p class="fnote">Este modelo: ${W.S.model.cfg.H} cabeças por bloco, cada uma com d<sub>k</sub> = ${W.S.model.cfg.dh}. GPT-2 small: 12 cabeças. GPT-3: 96.</p>`, 'Vários leitores lendo o mesmo texto, cada um marcando um tipo de coisa com o seu marca-texto.', 'qk') },
    { id: 'share', q: 'As cabeças compartilham alguma coisa?', body: () => { const cfg = W.S.model.cfg, d = simple(
      `<p>Compartilham <b>a entrada e a saída, mas não os pesos do meio</b>:</p>
       <ul><li><b>A entrada é a mesma.</b> Todas as cabeças de um bloco recebem exatamente o mesmo vetor x de cada palavra (o que saiu da normalização).</li>
       <li><b>Os pesos de atenção são de cada uma.</b> Cada cabeça tem as suas próprias W<sub>Q</sub>, W<sub>K</sub> e W<sub>V</sub>, aprendidas separadamente. Elas não trocam informação entre si durante a conta: rodam em paralelo, sem esperar umas pelas outras.</li>
       <li><b>A saída é juntada.</b> Os resultados das cabeças são colados lado a lado e passam por <b>uma única</b> matriz W<sub>O</sub>, que pertence ao bloco. É ali que o que cada cabeça achou se mistura.</li>
       <li><b>Entre blocos, nada é compartilhado.</b> As cabeças do bloco 2 têm pesos próprios, diferentes das do bloco 1.</li></ul>
       <p>Aqui: ${cfg.H} cabeças × 3 matrizes de ${cfg.d}×${cfg.dh} = ${3 * cfg.H * cfg.d * cfg.dh} pesos próprios por bloco, mais ${cfg.d * cfg.d + cfg.d} da W<sub>O</sub> compartilhada.</p>
       <div class="fig fshare"></div>
       <p class="fnote">Curiosidade: alguns modelos grandes economizam memória fazendo várias cabeças <b>dividirem</b> as mesmas K e V e manterem só a Q própria (atenção multi-query, ou grouped-query, usada por exemplo no Llama 2 70B e no Mistral 7B). Este modelo usa a versão original, em que nada disso é dividido.</p>`,
      'Um júri: todos assistem ao mesmo julgamento (entrada compartilhada), cada jurado anota com o seu próprio critério (pesos próprios), e no fim um relator junta as anotações num único parecer (W_O).', 'qkv'); d.querySelector('.fshare').appendChild(figShare()); return d; } },
    { id: 'sqrt', q: 'Por que dividir por √dₖ?', body: () => simple(
      `<p>O produto q·k é uma soma de d<sub>k</sub> multiplicações. Quanto mais termos, maiores os números tendem a ficar, e o softmax com números grandes vira “tudo ou nada”: uma palavra leva quase 100% e o treino quase para de aprender.</p>
       <p>Dividir por √d<sub>k</sub> traz os scores de volta para uma escala parecida, seja d<sub>k</sub> = 2 (aqui) ou 128 (modelos grandes).</p>`, 'Baixar o volume antes de comparar: se todo mundo grita, ninguém se destaca de verdade.', 'qk', '\\mathrm{softmax}\\!\\left(\\tfrac{q\\cdot k}{\\sqrt{d_k}}\\right)') },
    { id: 'mask', q: 'O que é a máscara causal?', body: () => simple(
      `<p>Na hora de prever a próxima palavra, o modelo não pode espiar palavras que vêm depois. A máscara coloca −∞ no score de toda palavra futura; depois do softmax, e<sup>−∞</sup> = 0, então ela recebe 0% de atenção.</p>
       <p>É isso que deixa o modelo treinar com a frase inteira de uma vez: cada posição aprende a prever a seguinte usando só o que veio antes.</p>`, 'Prova com as respostas tapadas: você só vê o que já foi escrito.', 'qk') },
    { id: 'params', q: 'Parâmetro, ativação… qual a diferença?', body: () => simple(
      `<p><b>Parâmetros</b> são os números aprendidos no treino e guardados no modelo (as matrizes E, W<sub>Q</sub>, W<sub>K</sub>, W<sub>V</sub>, W<sub>O</sub>, W<sub>1</sub>, W<sub>2</sub>…). São sempre os mesmos, qualquer que seja a frase. Este modelo tem ${W.nParams ? W.nParams().toLocaleString('pt-BR') : '?'}.</p>
       <p><b>Ativações</b> são os números calculados para a frase atual (X, Q, K, V, atenção…). Elas têm tamanho T × d: uma frase mais longa gera mais colunas, mas não muda nenhum parâmetro.</p>`, 'A receita (parâmetros) é sempre a mesma; o bolo (ativações) depende dos ingredientes que você coloca.', null) },
    { id: 'residual', q: 'Por que somar o vetor original (residual)?', body: () => simple(
      `<p>Depois da atenção e depois da MLP, o resultado é <b>somado</b> ao vetor que entrou, em vez de substituí-lo. Assim cada camada só precisa aprender um ajuste, e a informação original nunca se perde.</p>
       <p>Também ajuda o treino: o gradiente tem um caminho direto da saída até o começo, mesmo com dezenas de blocos.</p>`, 'Fazer anotações na margem do livro, em vez de reescrever o livro.', 'residual', 'x \\leftarrow x + \\mathrm{Atenção}(x)') },
    { id: 'gpt', q: 'O ChatGPT funciona assim mesmo?', body: () => simple(
      `<p>A arquitetura é a mesma família: Transformer só com decodificador, atenção causal, blocos de atenção + MLP, e prever a próxima palavra. As diferenças são de escala e de treino:</p>
       <ul><li>vetores com milhares de números, dezenas a centenas de blocos e bilhões de parâmetros;</li><li>o texto é cortado em pedaços de palavra (tokens), não em palavras inteiras;</li><li>treino com uma quantidade enorme de texto e, depois, ajustes para seguir instruções e conversar.</li></ul>
       <p class="fnote">Este modelo conhece no máximo ${M.VOCAB.length} palavras e leu 4 mil frases curtas: ele aprende pouco, mas cada conta mostrada aqui é do mesmo tipo que roda nos grandes.</p>`, '', 'avancado', null, 'assistente') },
    { id: 'encdec', q: 'Encoder e decoder: qual a diferença?', body: () => simple(
      `<p>O <b>encoder</b> lê: cada palavra olha para todas as outras, antes e depois. O <b>decoder</b> escreve: cada palavra só olha para as que já saíram, porque as próximas ainda não existem.</p>
       <p>O Transformer de 2017 tinha os dois, para traduzir. O BERT ficou só com o encoder. O GPT, o Llama e o modelo deste site ficaram só com o decoder.</p>`, 'O encoder é quem lê a carta inteira antes de responder. O decoder é quem escreve a resposta, uma palavra depois da outra.', 'avancado', null, 'familia') },
    { id: 'cruzada', q: 'O que é atenção cruzada?', body: () => simple(
      `<p>É a mesma conta de atenção, mas entre <b>dois textos</b>. Quem escreve faz a pergunta (<span class="tq">Q</span>). Quem leu entrega as etiquetas e o conteúdo (<span class="tk">K</span> e <span class="tv">V</span>).</p>
       <p>Na tradução, é ela que diz para qual palavra em português olhar ao escrever cada palavra em inglês.</p>`, '', 'avancado', '\\text{softmax}\\left(\\frac{Q_{\\text{decoder}}\\,K_{\\text{encoder}}^{\\top}}{\\sqrt{d_k}}\\right)V_{\\text{encoder}}', 'tradutor') },
  ];
  QA.forEach(x => { TITLES[x.id] = x.q; });

  function simple(html, ana, goScene, tex, tab) { // tab: tema do Avançado
    const d = document.createElement('div'); d.className = 'fbody';
    d.innerHTML = html + (tex ? '<div class="ftex"></div>' : '') + (ana ? (A => `<div class="fana"><b>ANALOGIA</b> ${esc(A.diz)}${A.falha ? `<span class="anafalha"><b>ONDE A COMPARAÇÃO FALHA</b> ${esc(A.falha)}</span>` : ''}</div>`)(W.anaDe(ana)) : '') + (goScene ? `<button class="fgo" data-go="${goScene}">${tab ? 'ver no Avançado' : 'ver isso no modelo'} ▸</button>` : '');
    if (tex) W.tex(d.querySelector('.ftex'), tex);
    const g = d.querySelector('.fgo'); if (g) g.onclick = () => W.push(g.dataset.go, tab ? { tab } : { layer: 0 });
    return d;
  }

  function renderQKV() {
    const d = document.createElement('div'); d.className = 'fbody';
    const c = figCtx();
    d.innerHTML = `
      <p class="flead">Q, K e V são <b>três versões do mesmo vetor</b> de cada palavra, cada uma feita para um papel na atenção: <span class="tq">Query</span> é o que a palavra <b>procura</b>, <span class="tk">Key</span> é como ela se <b>apresenta</b> para as outras, e <span class="tv">Value</span> é o que ela <b>entrega</b> quando alguém presta atenção nela.</p>
      <h3>1 · A ideia, com uma biblioteca</h3>
      <p>Você chega no balcão e pede “livro sobre gatos”: esse pedido é a <span class="tq">Query</span>. Cada livro tem uma etiqueta na lombada: é a <span class="tk">Key</span>. O bibliotecário compara o seu pedido com cada etiqueta e vê quais combinam. Você leva o <b>conteúdo</b> dos livros, o <span class="tv">Value</span>, na proporção em que combinaram.</p>
      <div class="fig" id="f1"></div>
      <p>Na atenção é igual, com uma diferença: <b>toda palavra é ao mesmo tempo cliente e livro</b>. Cada uma faz o seu pedido e também tem etiqueta e conteúdo para as outras.</p>
      <h3>2 · Por que três versões da mesma palavra?</h3>
      <p>Pense numa festa. Você é uma pessoa só, com três papéis:</p>
      <div class="qk-festa">
        <div class="q"><b class="tq">Query · o que você procura</b>“Quero falar com alguém que entenda de vinho.”</div>
        <div class="k"><b class="tk">Key · o seu crachá</b>“Sou cozinheiro.”</div>
        <div class="v"><b class="tv">Value · o que você conta</b>A receita do molho.</div>
      </div>
      <p>Se o pedido e o crachá fossem a mesma coisa, o interesse seria sempre igual nos dois sentidos: você só acharia quem procura por você na mesma medida. Com três versões, “gato” pode procurar “o” sem que “o” procure “gato”. No modelo, cada papel sai de uma matriz própria, aprendida no treino:</p>
      <div class="fig" id="f2"></div>
      <h3>3 · A conta de verdade, em cinco passos</h3>
      <p>Aqui cada q, k e v tem só ${c.cfg.dh} números, então é uma seta num plano. Escolha a palavra e a cabeça e siga os passos:</p>
      <div class="fctl"><div class="fchips" id="ftoks"></div><div class="fchips" id="fheads"></div></div>
      <div id="f3"></div>
      <h3>4 · O que Q, K e V não são</h3>
      <ul>
        <li><b>Não são escolhidos à mão.</b> Ninguém disse ao modelo o que procurar; W<sub>Q</sub>, W<sub>K</sub> e W<sub>V</sub> foram ajustadas pelo treino até as previsões melhorarem.</li>
        <li><b>Não têm um significado fixo legível.</b> “Pergunta”, “etiqueta” e “conteúdo” descrevem o papel de cada um na conta, não o que cada número significa.</li>
        <li><b>Não são iguais em todas as cabeças.</b> Cada cabeça tem as suas três matrizes, por isso cada uma presta atenção em coisas diferentes. Todas recebem a mesma entrada e terminam juntas na W<sub>O</sub>; veja <a href="#" data-faqin="share">o que as cabeças compartilham</a>.</li>
        <li><b>K e V não são a mesma coisa.</b> A Key decide <i>quanto</i> uma palavra é ouvida; o Value decide <i>o que</i> é ouvido. Separar os dois deixa uma palavra ser fácil de encontrar por um motivo e transmitir outra informação.</li>
      </ul>
      <h3>5 · Para quem já viu a fórmula</h3>
      <div class="ftex" id="fformula"></div>
      <p>Com todas as palavras de uma vez: Q = XW<sub>Q</sub>, K = XW<sub>K</sub>, V = XW<sub>V</sub>. Aqui X é a tabela com <b>uma linha por palavra</b>: T linhas (T = número de palavras da frase) e d colunas (d = quantos números cada palavra tem). Por isso se diz que X é T × d. QK<sup>⊤</sup> é a matriz T × T com o score de <b>todo</b> par de palavras; a máscara zera o futuro; o softmax é por linha (cada linha soma 1); multiplicar por V dá, para cada palavra, uma média ponderada dos Values. Isso roda em cada cabeça, as saídas são concatenadas e passam por W<sub>O</sub>.</p>
      <h3>6 · Um exemplo calculado, matriz por matriz</h3>
      <p>As mesmas contas da seção 3, agora no formato de matrizes, com os números reais da frase (bloco 1, cabeça escolhida acima). <b>Passe o mouse em qualquer número de um resultado</b> para ver de qual linha e de qual coluna ele saiu e a conta completa.</p>
      <div id="fcalc"></div>
      <div class="fana"><b>EM UMA FRASE</b> Cada palavra pergunta (Q), todas respondem com as suas etiquetas (K), e ela recebe uma mistura dos conteúdos (V) de quem respondeu melhor.</div>
      <div class="fgos"><button class="fgo" data-go="qkv">ver Q, K e V por dentro ▸</button><button class="fgo" data-go="qk">ver a comparação Q·K ▸</button><button class="fgo" data-go="values">ver a mistura dos Values ▸</button></div>`;
    d.querySelector('#f1').appendChild(figLibrary());
    W.tex(d.querySelector('#fformula'), '\\mathrm{Atenção}(\\cy{Q},\\am{K},\\gr{V}) = \\mathrm{softmax}\\!\\left(\\frac{\\cy{Q}\\,\\am{K}^{\\top}}{\\sqrt{d_k}} + \\text{máscara}\\right)\\gr{V}');
    d.querySelectorAll('.fgo').forEach(g => { g.onclick = () => W.push(g.dataset.go, { layer: 0, head: fig.head, tok: fig.tok }); });
    const redraw = () => {
      const c2 = figCtx();
      d.querySelector('#f2').replaceChildren(figRoles(c2));
      W.qkvPassos(d.querySelector('#f3'), c2, fig, o => { fig.tok = o.tok; fig.head = o.head; redraw(); });
      buildCalc(d.querySelector('#fcalc'), c2);
      d.querySelector('#ftoks').innerHTML = '<span>palavra:</span>' + c2.words.map((w, j) => `<button class="${j === c2.i ? 'on' : ''}" data-j="${j}">${esc(w)}</button>`).join('');
      d.querySelector('#fheads').innerHTML = '<span>cabeça:</span>' + c2.L.heads.map((_, h) => `<button class="${h === c2.h ? 'on' : ''}" data-h="${h}">${h + 1}</button>`).join('');
      d.querySelectorAll('#ftoks button').forEach(b => { b.onclick = () => { fig.tok = +b.dataset.j; redraw(); d.querySelector(`#ftoks [data-j="${fig.tok}"]`).focus({ preventScroll: true }); }; });
      d.querySelectorAll('#fheads button').forEach(b => { b.onclick = () => { fig.head = +b.dataset.h; redraw(); d.querySelector(`#fheads [data-h="${fig.head}"]`).focus({ preventScroll: true }); }; });
    };
    redraw();
    return d;
  }

  /* ---------- página ---------- */
  function render() {
    const L = W.outro() ? W.MODELOS[W.modelo].faq : QA, it = L.find(x => x.id === cur) || L[0];
    $('#fqlist').innerHTML = L.map(x => `<button class="${x.id === it.id ? 'on' : ''}" data-id="${x.id}">${esc(x.q)}</button>`).join('');
    $('#fqlist').querySelectorAll('button').forEach(b => { b.onclick = () => { cur = b.dataset.id; render(); $('#fmain').scrollTop = 0; }; });
    W.curOpts = Object.assign({}, W.curOpts, { q: it.id }); // sair daqui e voltar cai na mesma pergunta
    $('#fh').textContent = it.q;
    $('#fcontent').replaceChildren(it.body());
    $('#fcontent').querySelectorAll('[data-faqin]').forEach(a => { a.onclick = e => { e.preventDefault(); cur = a.dataset.faqin; render(); $('#fmain').scrollTop = 0; }; });
  }
  $('#fback').onclick = () => W.back();
  W.scenes.faq = {
    kind: 'faq',
    enter(o = {}) { W.root.clear(); cur = o.q || cur; fig.stage = 0; $('#faqpage').hidden = false; render(); $('#fmain').scrollTop = 0; },
    leave() { $('#faqpage').hidden = true; },
    key(e) { if (e.key === 'Escape') { W.back(); return true; } return false; },
  };
})();
