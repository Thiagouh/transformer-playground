/* Transformer 3D — "começo": a história em 2D (SVG + HTML), passo a passo, com os números do modelo treinado. */
(function () {
  'use strict';
  const { E, M, $ } = W, fmt = W.fmt, NS = 'http://www.w3.org/2000/svg';
  // Tela em pé (celular, tablet): folha estreita, com as peças empilhadas, para o desenho caber inteiro e o texto continuar legível.
  const VH = 560, tall = () => innerWidth < innerHeight && innerWidth <= 900;
  const short = () => innerHeight <= 500 && innerWidth > innerHeight; // mesma condição do CSS (max-height:500px, deitado)
  let VW = 1200;
  let K = 0, timers = [], loops = [], focus = null, guess = null, playing = false, playT = null;

  const CH = [
    { id: 'desafio', name: 'O desafio' },
    { id: 'numeros', name: 'Números' },
    { id: 'olhar', name: 'Quem olha para quem' },
    { id: 'receber', name: 'O que cada uma recebe' },
    { id: 'pensar', name: 'Pensar sozinha' },
    { id: 'repetir', name: 'Repetir' },
    { id: 'escolher', name: 'Escolher' },
    { id: 'gerar', name: 'Uma palavra por vez' },
    { id: 'explorar', name: 'Explorar' },
  ];

  /* ---------- utilidades ---------- */
  const later = (ms, f) => { timers.push(setTimeout(f, ms)); };
  const every = (ms, f) => { loops.push(setInterval(f, ms)); };
  const clearT = () => { timers.forEach(clearTimeout); loops.forEach(clearInterval); timers = []; loops = []; };
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const mix = (a, b, t) => { const p = h => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16)); const A = p(a), B = p(b); return '#' + A.map((x, k) => Math.round(x + (B[k] - x) * t).toString(16).padStart(2, '0')).join(''); };
  const vcol = (v, r) => { const t = Math.min(1, Math.abs(v) / (r || 1)); return mix('#1A2340', v >= 0 ? '#F97316' : '#3B82F6', 0.15 + 0.85 * Math.sqrt(t)); };
  const rng = Ms => Math.max(1e-9, ...Ms.flat().map(Math.abs));
  const avgA = (L, i) => L.heads[0].A[i].map((_, j) => L.heads.reduce((s, h) => s + h.A[i][j], 0) / L.heads.length);
  const pct = p => (p >= 0.995 ? '>99' : p < 0.01 ? '<1' : Math.round(p * 100)) + '%';

  function ctx() {
    const tr = W.S.tr, T = tr.T, d = tr.X[0].length, words = W.S.words;
    VW = tall() ? Math.max(420, (T + 1) * 78) : 1200; // frase comprida em pé: a folha alarga e rola para o lado
    const gap = tall() ? (VW - 20) / (T + 1) : Math.min(190, 980 / Math.max(T, 1)), x0 = tall() ? 10 + gap / 2 + (K === 0 ? 0 : gap / 2) : VW / 2 - (T - 1) * gap / 2, X = i => x0 + i * gap;
    const ch = Math.min(40, 220 / d), cw = Math.min(78, gap * 0.62), colTop = 250;
    return { tr, T, d, words, gap, X, ch, cw, colTop, L0: tr.layers[0], cfg: W.S.model.cfg };
  }
  function el(tag, attrs = {}, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  function txt(parent, s, x, y, o = {}) {
    if (tall() && o.cls === 'hint' && !o.a && s.length * 7 > VW - 20) { // legenda comprida: quebra em linhas
      const L = W.L.wrapText(s, Math.floor((Math.min(VW, 420) - 20) / 7)); return L.map((q, n) => txt(parent, q, x, y + n * 20, o))[0]; }
    const t = el('text', Object.assign({ x, y, 'text-anchor': 'middle', 'dominant-baseline': 'middle', class: o.cls || '' }, o.a || {}), parent); t.textContent = s; if (o.fill) t.setAttribute('fill', o.fill); if (o.size) t.style.fontSize = o.size + 'px'; if (o.delay != null) appear(t, o.delay); return t; }
  function appear(node, delay = 0) { node.classList.add('sa'); node.style.animationDelay = delay + 'ms'; return node; }

  /* palavras como cartões */
  function wordCards(g, c, o = {}) {
    const cards = [];
    c.words.forEach((w, i) => {
      const gg = el('g', { class: 'wcard' + (o.dimOthers != null && i !== o.dimOthers ? ' dim' : '') + (o.click ? ' click' : ''), transform: `translate(${c.X(i)},${o.y || 170})` }, g);
      const room = c.gap - 10, fs = Math.max(11, Math.min(22, (room - 22) / Math.max(1, w.length * 0.62))), wdt = Math.min(Math.max(64, w.length * fs * 0.78 + 30), Math.max(40, room));
      el('rect', { x: -wdt / 2, y: -24, width: wdt, height: 48, rx: 12, fill: '#141C3C', stroke: o.focus === i ? W.tokColor(i) : '#2A3560', 'stroke-width': o.focus === i ? 2.5 : 1 }, gg);
      txt(gg, w, 0, 1, { cls: 'wtxt', fill: '#EAF0FF', size: fs });
      if (o.click) W.press(gg, `Escolher a palavra ${i + 1}: ${w}`, () => o.click(i));
      if (o.delay != null) appear(gg, o.delay + i * 90);
      cards.push(gg);
    });
    return cards;
  }
  /* coluna de números de uma palavra */
  function column(g, c, i, v, r, o = {}) {
    const gg = el('g', { class: 'col' + (o.dim ? ' dim' : '') }, g), cells = [];
    v.forEach((x, j) => {
      const y = c.colTop + j * c.ch, cell = el('g', {}, gg);
      const rc = el('rect', { x: c.X(i) - c.cw / 2, y, width: c.cw, height: c.ch - 4, rx: 5, fill: vcol(x, r), 'data-num': '' }, cell);
      const t = c.ch >= 18 ? txt(cell, fmt(x, 2), c.X(i), y + (c.ch - 4) / 2, { cls: 'num', size: Math.min(15, c.ch * 0.6, c.cw / 3.9) }) : null;
      if (o.delay != null) appear(cell, o.delay + j * 45);
      cells.push({ rc, t });
    });
    gg.set = (nv, r2) => nv.forEach((x, j) => { cells[j].rc.setAttribute('fill', vcol(x, r2)); if (cells[j].t) cells[j].t.textContent = fmt(x, 2); });
    gg.cells = cells;
    return gg;
  }
  // rótulo de uma fileira: à esquerda dela na tela deitada, embaixo na tela em pé
  const xLeft = c => c.X(0) - c.gap * 0.55 - 30; // onde termina o texto que fica à esquerda da primeira palavra
  function side(g, c, s, yLeft, yBelow, delay) { return tall() || s.length * 9 > xLeft(c) ? txt(g, s, VW / 2, yBelow, { cls: 'side', delay }) : txt(g, s, xLeft(c), yLeft, { cls: 'side', delay, a: { 'text-anchor': 'end' } }); }
  function arcH(c, i, j) { return Math.min(96, 30 + Math.abs(c.X(i) - c.X(j)) * 0.3); }
  function arc(i, j, c, y) { const a = c.X(i), b = c.X(j), h = arcH(c, i, j); return `M ${a} ${y} C ${a} ${y - h}, ${b} ${y - h}, ${b} ${y}`; }

  /* ---------- os passos ---------- */
  const STEPS = [
    { // 0
      title: 'Um Transformer tem uma única tarefa',
      text: c => `Ler um texto e adivinhar a próxima palavra. Só isso. ChatGPT, Claude e Gemini fazem exatamente isso, uma palavra por vez. Antes de ver a resposta deste modelo, dê o seu palpite: o que vem depois de “${c.words.join(' ')}”?`,
      ana: { diz: 'É o corretor do teclado do celular, só que levando em conta a frase inteira.', falha: 'O corretor sugere e você escolhe. Aqui o modelo escolhe sozinho e não volta atrás: cada palavra que sai vira entrada para a próxima.' },
      draw(g, c) {
        wordCards(g, c, { delay: 0 });
        const bx = c.X(c.T - 1) + c.gap, b = el('g', { class: 'blank', transform: `translate(${tall() ? bx : Math.min(bx, VW - 70)},170)` }, g);
        const bw0 = Math.min(96, c.gap - 8), gw = guess || '?'; el('rect', { x: -bw0 / 2, y: -24, width: bw0, height: 48, rx: 12 }, b); txt(b, gw, 0, 1, { cls: 'wtxt', fill: '#04121A', size: Math.min(22, (bw0 - 14) / (gw.length * 0.62)) }); appear(b, c.T * 90 + 200);
        const p = c.tr.probs[c.T - 1], opts = p.map((v, j) => [v, j]).sort((a, b2) => b2[0] - a[0]).slice(0, 4).map(x => M.VOCAB[x[1]]);
        const pool = [...new Set(opts.concat(['praça', 'dinheiro', 'menino']))].slice(0, 5).sort();
        const fo = el('foreignObject', tall() ? { x: VW / 2 - 200, y: 250, width: 400, height: 130 } : { x: 200, y: 280, width: 800, height: 120 }, g); appear(fo, 700);
        fo.innerHTML = `<div xmlns="http://www.w3.org/1999/xhtml" class="sguess"><span>seu palpite:</span>${pool.map(w => `<button class="${w === guess ? 'on' : ''}" aria-pressed="${w === guess}">${esc(w)}</button>`).join('')}</div>`;
        fo.querySelectorAll('button').forEach(bt => { bt.onclick = () => { guess = bt.textContent; render(false); }; });
        txt(g, 'a resposta aparece no passo 7, depois de vermos como o modelo pensa', VW / 2, tall() ? 400 : 440, { cls: 'hint', delay: 900 });
      },
    },
    { // 1
      title: 'Passo 1 · cada palavra vira uma lista de números',
      text: c => `O computador não lê letras. Cada palavra é procurada numa tabela aprendida no treino e vira uma coluna de ${c.d} números (aqui somados a um vetor que marca a posição dela na frase). Laranja é positivo, azul é negativo, e quanto mais forte a cor, maior o número.`,
      ana: { diz: 'Uma ficha de cadastro: cada palavra tem as suas características guardadas em números.', falha: 'Um RG é dado por alguém e não muda. Os números da tabela começam sorteados e o treino os ajusta; ninguém escolheu o que cada um quer dizer.' },
      tex: c => `\\text{“${c.words[c.T - 1]}”} \\to (${c.tr.X[c.T - 1].map(x => fmt(x, 2)).join(';\\ ')})`,
      draw(g, c) {
        wordCards(g, c);
        const r = rng(c.tr.X);
        c.words.forEach((w, i) => { const id = W.S.ids[i]; txt(g, id ? (tall() ? `linha ${id}` : `linha ${id} da tabela`) : tall() ? 'nova' : '<unk> (fora do vocabulário)', c.X(i), 215, { cls: 'hint', fill: id ? '#7D88AF' : '#FCA5A5', delay: 200 + i * 120 }); column(g, c, i, c.tr.X[i], r, { delay: 350 + i * 160 }); });
        side(g, c, `${c.d} números por palavra`, c.colTop + c.d * c.ch / 2, c.colTop + c.d * c.ch + 18, 900);
      },
    },
    { // 2
      faq: 'qkv',
      title: 'Passo 2 · atenção: quem olha para quem',
      text: c => { const i = focus, a = avgA(c.L0, i), best = a.map((v, j) => [v, j]).filter(x => x[1] !== i).sort((x, y) => y[0] - x[0])[0];
        return `Agora as palavras conversam. “${c.words[i]}” compara a sua pergunta (Query) com a etiqueta (Key) de cada palavra anterior, e a afinidade vira uma porcentagem: a espessura de cada arco.${best ? ` Ela presta mais atenção em “${c.words[best[1]]}” (${pct(best[0])}).` : ''} Palavras à frente ficam apagadas: o modelo não pode espiar o futuro. Clique em outra palavra para ver para onde ela olha.`; },
      ana: { diz: 'Numa reunião, cada pessoa decide quem vale a pena ouvir antes de falar.', falha: 'Numa reunião, ouve-se uma pessoa por vez. Aqui cada palavra ouve todas as anteriores ao mesmo tempo, em porcentagens, e em várias cabeças.' },
      tex: () => '\\text{atenção} = \\mathrm{softmax}\\!\\left(\\tfrac{Q\\,K^{\\top}}{\\sqrt{d_k}}\\right)',
      draw(g, c) {
        const i = focus, a = avgA(c.L0, i);
        wordCards(g, c, { focus: i, click: pickWord });
        c.words.forEach((_, j) => {
          if (j > i) { const gg = el('g', { class: 'fut' }, g); el('rect', { x: c.X(j) - 40, y: 140, width: 80, height: 60, rx: 12 }, gg); txt(gg, 'futuro', c.X(j), 220, { cls: 'hint', fill: '#F87171' }); return; }
          const w = 2 + a[j] * 22, col = W.tokColor(i);
          if (j === i) { const lp = el('path', { d: `M ${c.X(i) - 14} 146 C ${c.X(i) - 40} 70, ${c.X(i) + 40} 70, ${c.X(i) + 14} 146`, class: 'arc', stroke: col, 'stroke-width': w, fill: 'none' }, g); appear(lp, 200); }
          else { const p = el('path', { d: arc(i, j, c, 146), class: 'arc draw', stroke: col, 'stroke-width': w, fill: 'none' }, g); p.style.animationDelay = (200 + j * 140) + 'ms'; }
          const lx = j === i ? c.X(i) : c.X(j) + (c.X(i) > c.X(j) ? 1 : -1) * Math.min(26, c.gap * 0.2), ly = j === i ? 66 : 122;
          const b = el('g', {}, g); el('rect', { x: lx - 30, y: ly - 13, width: 60, height: 26, rx: 8, fill: '#0B1124', stroke: col }, b); txt(b, pct(a[j]), lx, ly + 1, { cls: 'pct', fill: '#EAF0FF' }); appear(b, 500 + j * 140);
        });
        // barra 100%
        const bw = tall() ? Math.min(VW, 420) - 20 : 600, bx = (VW - bw) / 2, by = tall() ? 290 : 300; let acc = 0;
        txt(g, `a atenção de “${c.words[i]}” sempre soma 100%`, VW / 2, by - 24, { cls: 'hint', delay: 900 });
        a.forEach((v, j) => { if (v < 1e-6) return; const r = el('rect', { x: bx + acc * bw, y: by, width: Math.max(1, v * bw - 2), height: 34, rx: 6, fill: W.tokColor(j) }, g); appear(r, 1000 + j * 120); if (v * bw > (c.words[j].length + 4) * 9.4) txt(g, `${c.words[j]} ${pct(v)}`, bx + (acc + v / 2) * bw, by + 18, { cls: 'pct', fill: '#04121A', delay: 1000 + j * 120 }); acc += v; });
        txt(g, `média das ${c.cfg.H} cabeças do bloco 1 · números deste modelo, treinado aqui no navegador`, VW / 2, 372, { cls: 'hint', delay: 1300 });
      },
    },
    { // 3
      faq: 'qkv',
      title: 'Passo 2 · e o que ela recebe',
      text: c => `Olhar não basta: cada palavra recebe um pouco do conteúdo (Value) das que ela olhou, na proporção da atenção. Os pacotes coloridos viajam pelos arcos e somam-se à coluna de “${c.words[focus]}”, que muda de cor. A partir daqui, “${c.words[focus]}” não significa mais só ela mesma: carrega contexto da frase.`,
      ana: { diz: 'Depois de ouvir a reunião, cada um anota um resumo do que ouviu, misturado com o que já sabia.', falha: 'No caderno, a anotação fica separada do que já estava escrito. Aqui o ajuste é somado número a número, e depois não dá para separar o que veio de cada etapa.' },
      tex: () => 'x \\leftarrow x + \\textstyle\\sum_j a_j\\, v_j',
      draw(g, c) {
        const i = focus, a = avgA(c.L0, i), r = rng([c.tr.X[i], c.L0.res1[i]]);
        wordCards(g, c, { focus: i, click: pickWord });
        c.words.forEach((_, j) => { if (j > i) return; const w = 2 + a[j] * 22; const p = el('path', { d: j === i ? `M ${c.X(i) - 14} 146 C ${c.X(i) - 40} 70, ${c.X(i) + 40} 70, ${c.X(i) + 14} 146` : arc(j, i, c, 146), stroke: W.tokColor(i), 'stroke-width': w, fill: 'none', class: 'arc', opacity: 0.35 }, g);
          if (j !== i && a[j] > 0.02 && !W.calm()) for (let n = 0; n < 3; n++) { const dot = el('circle', { r: 5 + a[j] * 8, fill: W.tokColor(j) }, g); const am = el('animateMotion', { dur: '1.6s', begin: `${0.3 + n * 0.45 + j * 0.15}s`, repeatCount: 'indefinite', path: p.getAttribute('d') }, dot); am.setAttribute('fill', 'freeze'); } });
        c.words.forEach((_, j) => column(g, c, j, c.tr.X[j], r, { dim: j !== i }));
        const colI = g.querySelectorAll('.col')[i];
        later(1500, () => { colI.set(c.L0.res1[i], r); colI.classList.add('flash'); });
        if (tall()) txt(g, 'antes', VW / 2, c.colTop + c.d * c.ch + 18, { cls: 'side' }); else if (i > c.T / 2) txt(g, 'antes', c.X(i) + c.cw / 2 + 40, c.colTop + 10, { cls: 'side', a: { 'text-anchor': 'start' } }); else txt(g, 'antes', c.X(i) - c.cw / 2 - 40, c.colTop + 10, { cls: 'side', a: { 'text-anchor': 'end' } });
        later(1500, () => { const t = g.querySelector('.side'); if (t) t.textContent = 'depois da atenção'; });
        txt(g, W.mobile ? 'toque numa palavra para trocar' : 'clique numa palavra para trocar', VW / 2, tall() ? c.colTop + c.d * c.ch + 46 : VH - 24, { cls: 'hint' });
      },
    },
    { // 4
      title: 'Passo 3 · cada palavra pensa sozinha',
      text: c => `Depois da conversa, cada coluna passa, uma de cada vez e sem falar com as outras, por uma pequena rede de ${c.cfg.dff} neurônios (a MLP). Cada neurônio funciona como um detector: acende (verde) quando reconhece um padrão nos números e fica apagado quando não reconhece. O que acendeu vira um ajuste na coluna.`,
      ana: { diz: 'Depois da reunião, cada um volta para a sua mesa e reorganiza as próprias anotações.', falha: 'A reorganização não usa nada das outras palavras: é a mesma rede densa, aplicada a cada palavra sozinha.' },
      tex: () => '\\mathrm{MLP}(x) = W_2\\,\\mathrm{GELU}(W_1 x + b_1) + b_2',
      draw(g, c) {
        wordCards(g, c);
        const r = rng([...c.L0.res1, ...c.L0.out]), cols = c.words.map((_, j) => column(g, c, j, c.L0.res1[j], r));
        const nF = c.cfg.dff, per = Math.min(nF, 16), rows = Math.ceil(nF / per), yN = c.colTop + c.d * c.ch + 22;
        c.words.forEach((_, j) => {
          const h = c.L0.hidden[j], hm = Math.max(1e-9, ...h), bulbs = [];
          for (let n = 0; n < nF; n++) { const bx = c.X(j) + ((n % per) - (per - 1) / 2) * Math.min(13, c.gap * 0.8 / per), by = yN + Math.floor(n / per) * 14; bulbs.push(el('circle', { cx: bx, cy: by, r: Math.min(5, c.gap * 0.32 / per), class: 'bulb' }, g)); }
          const scan = el('rect', { x: c.X(j) - c.cw / 2 - 6, y: c.colTop - 6, width: c.cw + 12, height: c.d * c.ch + 8, rx: 8, class: 'scan' }, g);
          const t0 = 500 + j * 1300;
          later(t0, () => { scan.classList.add('on'); h.forEach((v, n) => { const k = Math.max(0, v) / hm; bulbs[n].style.fill = k > 0.05 ? mix('#1A2340', '#A3E635', 0.25 + 0.75 * k) : '#1A2340'; bulbs[n].style.filter = k > 0.4 ? 'drop-shadow(0 0 4px #A3E635)' : 'none'; }); });
          later(t0 + 800, () => { cols[j].set(c.L0.out[j], r); cols[j].classList.add('flash'); scan.classList.remove('on'); });
        });
        side(g, c, `${nF} neurônios por palavra`, yN + (rows - 1) * 7, yN + rows * 14 + 14);
        if (rows <= 2) txt(g, 'nenhuma informação passa de uma coluna para outra aqui', VW / 2, tall() ? yN + rows * 14 + 42 : VH - 18, { cls: 'hint', delay: 600 });
      },
    },
    { // 5
      title: 'Os passos 2 e 3 formam um bloco, e o bloco se repete',
      text: c => `Conversar e pensar, de novo e de novo. Este modelo repete o par ${c.cfg.L} vezes; o GPT-3 repete 96 vezes, com colunas de 12.288 números em vez de ${c.d}. A cada rodada as colunas ficam mais carregadas de contexto. Veja as cores mudarem a cada etapa.`,
      ana: { diz: 'Ler a frase várias vezes: a cada leitura você entende um pouco mais.', falha: 'Cada leitura tem pesos próprios: não é a mesma leitura repetida. O GPT-2 pequeno lê 12 vezes; o maior, 48.' },
      tex: c => `\\underbrace{\\text{conversar} \\to \\text{pensar}}_{\\times ${c.cfg.L}\\ \\text{aqui},\\ \\times 96\\ \\text{no GPT-3}}`,
      draw(g, c) {
        wordCards(g, c);
        const stages = [['entrada', c.tr.X]].concat(...c.tr.layers.map((L, l) => [[`bloco ${l + 1} · conversar`, L.res1], [`bloco ${l + 1} · pensar`, L.out]]));
        const r = rng(stages.map(s => s[1]).flat()), cols = c.words.map((_, j) => column(g, c, j, c.tr.X[j], r));
        // trilha de etapas à direita
        const t2 = tall() || xLeft(c) < 250, y0 = t2 ? c.colTop + c.d * c.ch + 26 : 250, items = stages.map((s, n) => { const m = n ? n - 1 : 0, wide = t2 && !tall(), lx = !t2 ? 70 : wide ? VW / 2 - (stages.length - 1) * 82 + n * 164 - 74 : VW / 2 - 194 + (n ? (m % 2) * 198 : 0), y = !t2 ? y0 + n * 34 : wide ? y0 + 8 : y0 + (n ? 1 + Math.floor(m / 2) : 0) * 34, gg = el('g', { class: 'stg' }, g); el('rect', { x: lx - 10, y: y - 14, width: wide ? 158 : t2 ? 192 : 200, height: 28, rx: 8 }, gg); txt(gg, s[0], lx, y, { a: { 'text-anchor': 'start' }, cls: 'stgt', size: wide ? 12.5 : undefined }); return gg; });
        let n = 0; const tick = () => { items.forEach((it, m) => it.classList.toggle('on', m === n)); cols.forEach((cl, j) => cl.set(stages[n][1][j], r)); n = (n + 1) % stages.length; };
        tick(); every(1400, tick);
      },
    },
    { // 6
      title: 'Passo 4 · a última coluna escolhe a próxima palavra',
      text: c => { const p = c.tr.probs[c.T - 1], b = p.indexOf(Math.max(...p)), gp = guess ? p[M.ID[guess]] : null;
        return `Só a última coluna importa agora: ela já recebeu o contexto de toda a frase. Ela é comparada com a ficha de cada uma das ${M.nV()} palavras do vocabulário, e as notas viram chances que somam 100%. O modelo aposta em “${M.VOCAB[b]}” com ${pct(p[b])}.${guess ? ` Seu palpite, “${guess}”, recebeu ${pct(gp || 0)}.` : ''}`; },
      ana: { diz: 'Comparar o resumo da frase com a ficha de cada palavra e escolher a que combina melhor.', falha: 'A ficha de cada palavra é a mesma linha da tabela de entrada, e a comparação é um produto escalar: mede direção e tamanho, não sentido.' },
      tex: () => 'P(\\text{palavra}) = \\mathrm{softmax}(h \\cdot E^{\\top})',
      draw(g, c) {
        const p = c.tr.probs[c.T - 1], order = p.map((v, j) => [v, j]).sort((a, b) => b[0] - a[0]).slice(0, 7), r = rng(c.tr.H);
        const t2 = tall(), g2 = t2 ? c.gap : Math.min(c.gap, 420 / Math.max(1, c.T - 1)), X0 = c.X, cw0 = c.cw; c.X = i => (t2 ? 10 + g2 / 2 + i * g2 : 470 - (c.T - 1 - i) * g2); c.cw = Math.min(cw0, g2 * 0.62); const gp0 = c.gap; c.gap = g2;
        wordCards(g, c, { dimOthers: c.T - 1 });
        c.words.forEach((_, j) => column(g, c, j, c.tr.H[j], r, { dim: j !== c.T - 1 }));
        const lx = c.X(c.T - 1) + c.cw / 2 + 14, my = c.colTop + c.d * c.ch / 2, bx = t2 ? VW / 2 - 70 : 860, bw = t2 ? 170 : 260, yb = t2 ? c.colTop + c.d * c.ch + 62 : c.colTop - 40, lastX = c.X(c.T - 1);
        const ar = el('path', { d: t2 ? `M ${lastX} ${c.colTop + c.d * c.ch + 4} L ${lastX} ${yb - 12}` : `M ${lx} ${my} L ${bx - 150} ${my}`, class: 'arc draw', stroke: '#F472B6', 'stroke-width': 3, fill: 'none', 'marker-end': 'url(#ahead)' }, g); ar.style.animationDelay = '300ms';
        const defs = el('defs', {}, g), mk = el('marker', { id: 'ahead', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto' }, defs); el('path', { d: 'M0 0 L10 5 L0 10 z', fill: '#F472B6' }, mk);
        txt(g, `comparar com as ${M.nV()} fichas`, t2 ? Math.max(100, lastX - 100) : (lx + bx - 150) / 2, t2 ? yb - 34 : my - 18, { cls: 'hint', delay: 500 });
        order.forEach(([v, j], n) => { const y = yb + n * (t2 ? 36 : 40), gg = el('g', {}, g), isG = M.VOCAB[j] === guess;
          txt(gg, M.VOCAB[j], bx - 14, y + 15, { a: { 'text-anchor': 'end' }, cls: 'wsm', fill: isG ? '#FDE68A' : '#EAF0FF' });
          const rr = el('rect', { x: bx, y, width: 0, height: 30, rx: 6, fill: n === 0 ? '#F472B6' : isG ? '#FDE68A' : '#3A4670', class: 'growx' }, gg);
          later(700 + n * 110, () => rr.setAttribute('width', Math.max(3, v * bw)));
          txt(gg, pct(v) + (isG ? (t2 ? ' ← você' : '  ← seu palpite') : ''), bx + Math.max(3, v * bw) + 10, y + 15, { a: { 'text-anchor': 'start' }, cls: 'pct', size: t2 ? 17 : undefined, fill: isG ? '#FDE68A' : '#C9D3F5', delay: 900 + n * 110 });
          appear(gg, 600 + n * 110); });
        if (guess && !order.some(o => M.VOCAB[o[1]] === guess)) txt(g, `seu palpite, “${guess}”: ${pct(p[M.ID[guess]] || 0)}`, t2 ? VW / 2 : bx + 60, yb + 7 * (t2 ? 36 : 40) + 20, { cls: 'hint', fill: '#FDE68A', delay: 1500 });
        const b = el('g', { class: 'blank done', transform: `translate(${c.X(c.T - 1) + (t2 ? g2 : Math.max(g2, 130))},170)` }, g), wb = t2 ? g2 - 8 : 104, ws = M.VOCAB[order[0][1]]; el('rect', { x: -wb / 2, y: -24, width: wb, height: 48, rx: 12 }, b); txt(b, ws, 0, 1, { cls: 'wtxt', fill: '#04121A', size: Math.min(22, (wb - 12) / (ws.length * 0.62)) }); appear(b, 1700);
        c.X = X0; c.cw = cw0; c.gap = gp0;
      },
    },
    { // 7
      title: 'E depois? Uma palavra por vez',
      text: () => 'A palavra escolhida é colada no fim da frase, e o modelo inteiro roda de novo para escolher a seguinte. Um texto longo do ChatGPT é isso repetido centenas de vezes. Este modelo pequeno aprendeu frases curtas, que terminam com ponto.',
      ana: { diz: 'Como escrever com o corretor do teclado aceitando sempre a primeira sugestão.', falha: 'O corretor sugere palavras soltas. O modelo recalcula a frase inteira a cada palavra, e uma escolha estranha no começo segue junto até o fim.' },
      tex: () => '\\text{frase} \\to \\text{modelo} \\to \\text{palavra} \\to \\text{frase} + \\text{palavra} \\to \\cdots',
      draw(g) {
        const toks = M.encode(W.S.text).slice(-M.CFG.T), ids = toks.map(t => t.id), words = toks.map(t => t.word), gen = [];
        for (let n = 0; n < 5 && ids.length < M.CFG.T; n++) { const tr = E.forward(W.S.model, ids, W.FLAGS), p = tr.probs[tr.T - 1], b = p.indexOf(Math.max(...p)); gen.push([M.VOCAB[b], p[b]]); ids.push(b); if (M.VOCAB[b] === '.') break; }
        const all = words.concat(gen.map(x => x[0])), t2 = tall(); VW = t2 ? Math.max(420, all.length * 74) : 1200;
        const gap = t2 ? (VW - 10) / all.length : Math.min(150, 1000 / all.length), x0 = VW / 2 - (all.length - 1) * gap / 2;
        all.forEach((w, i) => { const gg = el('g', { class: 'wcard' + (i >= words.length ? ' new' : ''), transform: `translate(${x0 + i * gap},200)` }, g); const fs = Math.min(22, (gap - 22) / Math.max(1, w.length * 0.62)), wd = Math.min(gap - 6, Math.max(44, w.length * fs * 0.66 + 26));
          el('rect', { x: -wd / 2, y: -24, width: wd, height: 48, rx: 12 }, gg); txt(gg, w, 0, 1, { cls: 'wtxt', size: fs });
          if (i >= words.length) { const k = i - words.length; appear(gg, 400 + k * 1100); txt(g, pct(gen[k][1]), x0 + i * gap, 248, { cls: 'pct', fill: '#F472B6', delay: 400 + k * 1100 });
            const lp = el('path', { d: `M ${x0 + (i - 1) * gap + 20} 166 C ${x0 + (i - 1) * gap + 30} 120, ${x0 + i * gap - 30} 120, ${x0 + i * gap - 10} 168`, class: 'arc draw', stroke: '#F472B6', 'stroke-width': 2, fill: 'none' }, g); lp.style.animationDelay = (200 + k * 1100) + 'ms'; } else appear(gg, 0); });
        txt(g, 'em rosa: palavras que o modelo escreveu, uma de cada vez', VW / 2, 320, { cls: 'hint', delay: 600 });
      },
    },
    { // 8
      title: 'Agora é com você',
      text: () => 'Essa foi a visão geral. Cada modo acima abre uma parte por dentro, com todas as contas de verdade, clicáveis.',
      ana: null,
      draw(g) {
        const t2 = tall(), fo = el('foreignObject', t2 ? { x: 0, y: 0, width: 370, height: 300 } : { x: 100, y: 100, width: 1000, height: 380 }, g);
        const P = [['mapa', 'Mapa', 'O caminho completo, estação por estação. Passe o mouse num número para ver de onde ele vem.', '#22D3EE'],
          ['espaco', 'Espaço dos vetores', 'As colunas viram setas: veja cada camada empurrar o significado das palavras.', '#60A5FA'],
          ['camadas', 'Camadas', 'As camadas em 2D, com as contas animadas no estilo dos vídeos do 3Blue1Brown.', '#E2E8F0'],
          ['treino', 'Como aprendeu', 'O treino que rodou no seu navegador: o erro caindo passo a passo.', '#F87171'],
          ['lab', 'Laboratório', 'Desligue cabeças, sorteie palavras, veja o palpite nascer camada por camada.', '#34D399'],
          ['avancado', 'Avançado', 'Tradutor, BERT, imagens, treino a fundo e as peças dos modelos de hoje.', '#C4B5FD']];
        cartoes(fo, P, t2);
      },
    },
  ];

  // o último passo de toda história: por onde continuar. Itens: [seção ou função, nome, frase, cor]
  function cartoes(fo, P, t2) {
    fo.innerHTML = `<div xmlns="http://www.w3.org/1999/xhtml" class="sexplore${t2 ? ' tall' : ''}">${P.map(([, t, s, col], n) => `<button style="--c:${col};animation-delay:${n * 110}ms"><b>${t} ▸</b><span>${s}</span></button>`).join('')}</div>`;
    fo.querySelectorAll('button').forEach((b, i) => { const k = P[i][0]; if (typeof k === 'string') b.dataset.go = k; b.onclick = () => (typeof k === 'string' ? go(k) : (stop(), k())); });
  }
  function explora(g, P) { const t2 = tall(); cartoes(el('foreignObject', t2 ? { x: 0, y: 0, width: 370, height: P.length * 50 } : { x: 100, y: 100, width: 1000, height: Math.ceil(P.length / 2) * 127 }, g), P, t2); }
  function pickWord(j) { focus = j; render(false); }
  function go(where) { stop(); W.hist = []; if (W.outro()) W.abreSecao(where); else if (where === 'mapa') W.open('mapa', { intro: true }); else W.push(where); }

  /* ---------- de quem é a história ---------- */
  // o GPT usa os passos daqui; cada um dos outros modelos tem os dele em historias.js, desenhados com as peças das bancadas (W.kit, W.MB)
  const GPT = { gpt: true, passos: STEPS, nomes: CH.map(c => c.name) }, livro = () => (W.outro() && W.HISTORIAS[W.modelo]) || GPT, passos = () => livro().passos;
  W.HISTORIAS = {}; W.historia = { fresco: false, render: () => render(false), estreita: () => tall() || short(), explora };

  /* ---------- montagem ---------- */
  function render(fresh = true) {
    clearT();
    const L = livro(), n0 = L.passos.length; W.historia.fresco = fresh; W.kit.folha(L.gpt ? null : W.historia.estreita());
    const c = L.gpt ? ctx() : W.mctx(); if (L.gpt && (focus == null || focus >= c.T)) focus = c.T - 1;
    const st = L.passos[K], svg = $('#ssvg'); svg.replaceChildren(); const g = el('g', {}, svg);
    // no celular em pé o desenho fica numa faixa que rola para o lado (senão o texto do SVG fica minúsculo)
    if (!svg.parentElement.classList.contains('sscroll')) { const wrap = document.createElement('div'); wrap.className = 'sscroll'; svg.before(wrap); wrap.append(svg); }
    svg.toggleAttribute('data-lab', !L.gpt); st.draw(g, c);
    const last = K === n0 - 1;
    // em pé, a janela do desenho é só o que foi desenhado: com 3 palavras cabe tudo e nada fica cortado nas bordas
    if (!L.gpt && !last) { const b = g.getBBox(), w = Math.max(W.kit.SW() * (W.historia.estreita() ? 0.9 : 0.66), b.width + 30); svg.setAttribute('viewBox', `${b.x + b.width / 2 - w / 2} ${b.y - 12} ${w} ${b.height + 24}`); svg.style.minWidth = ''; }
    else if (tall()) { const b = g.getBBox(), pad = last ? 0 : 12, x0 = last ? b.x : Math.min(0, b.x), w = last ? b.width : Math.max(VW, b.x + b.width) - x0; svg.setAttribute('viewBox', `${x0} ${b.y - pad} ${w} ${b.height + 2 * pad}`); svg.style.minWidth = w > 430 ? Math.round(w * 0.86) + 'px' : ''; }
    else if (short()) { const b = g.getBBox(), pad = 18, side = g.querySelector('.side') ? 90 : 0; svg.setAttribute('viewBox', `${b.x - pad} ${b.y - pad} ${b.width + 2 * pad + side} ${b.height + 2 * pad}`); svg.style.minWidth = ''; } // celular deitado: pouca altura, então o desenho é recortado no próprio conteúdo
    else { svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`); svg.style.minWidth = ''; }
    { const wrap = svg.parentElement; requestAnimationFrame(() => { const f = wrap.scrollWidth - wrap.clientWidth; wrap.classList.toggle('wide', f > 4); wrap.scrollLeft = !L.gpt ? 0 : K === 0 || K >= 6 ? f : f * (focus + 0.5) / c.T; }); /* mostra primeiro a palavra em jogo */ }
    $('#sk').textContent = `${L.gpt ? '' : W.MODELOS[W.modelo].nome + ' · '}${K + 1} / ${n0}`; $('#sfaq').innerHTML = st.faq && W.faqPill ? W.faqPill(st.faq) : '';
    $('#stitle').textContent = st.title; $('#ssvg').setAttribute('aria-label', st.title);
    $('#stext').textContent = st.text(c);
    W.tex($('#stex'), st.tex ? st.tex(c) : '');
    $('#sana').hidden = !st.ana; W.poeAna($('#sanat'), st.ana); { const q = g.querySelector('[data-num]'); $('#sleg').hidden = !q; $('#slegm').hidden = !(q && q.querySelector('title')); } // legenda de cor sempre que o passo desenha números
    $('#schap').innerHTML = L.nomes.map((s, n) => `<button class="${n === K ? 'on' : n < K ? 'done' : ''}" data-k="${n}" ${n === K ? 'aria-current="step" ' : ''}aria-label="${n + 1}. ${esc(s)}" title="${esc(s)}"><i></i><span>${esc(s)}</span></button>`).join('');
    $('#schap').querySelectorAll('button').forEach(b => { b.onclick = () => { stop(); to(+b.dataset.k); }; });
    $('#sprev2').disabled = K === 0; $('#snext2').textContent = last ? 'Ir para o mapa ▸' : 'Próximo ▸';
    if (fresh) { const s = $('#story'); s.classList.remove('swap'); void s.offsetWidth; s.classList.add('swap'); }
  }
  function to(k) { if (k < 0 || k >= passos().length) return; K = k; render(true); }
  function next() { if (K === passos().length - 1) { go('mapa'); return; } to(K + 1); }
  function stop() { playing = false; clearTimeout(playT); W.playIcon($('#splay2'), false, 'Tocar a história'); }
  function schedule() { clearTimeout(playT); if (!playing) return; playT = setTimeout(() => { if (!playing) return; if (K >= passos().length - 2) { stop(); to(passos().length - 1); return; } to(K + 1); schedule(); }, Math.max(6000, $('#stext').textContent.length * 55) / (W.S.speed || 1)); }

  $('#sprev2').onclick = () => { stop(); to(K - 1); };
  $('#snext2').onclick = () => { stop(); next(); };
  $('#splay2').onclick = () => { if (playing) { stop(); return; } playing = true; W.playIcon($('#splay2'), true); schedule(); };
  $('#sskip').onclick = () => go('mapa');

  let rz = null; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (/^(intro|m_historia)$/.test(W.curName)) render(false); }, 150); });

  W.scenes.intro = W.scenes.m_historia = {
    kind: 'story',
    enter(o = {}) {
      W.curStep = () => K;
      W.root.clear(); if (W.grid) W.grid.visible = false; W.gridWanted = false;
      $('#story').hidden = false; K = Math.min(o.step || 0, passos().length - 1); focus = null; render(true);
    },
    leave() { stop(); clearT(); W.kit.folha(null); $('#story').hidden = true; if (W.grid) W.grid.visible = true; },
    key(e) {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return false;
      if (e.key === 'ArrowRight') { stop(); next(); return true; }
      if (e.key === 'ArrowLeft') { stop(); to(K - 1); return true; }
      if (e.key === ' ') { $('#splay2').click(); return true; }
      if (e.key === 'Escape') { go('mapa'); return true; }
      return false;
    },
  };
  W.curStepStory = () => K;
})();
