/* Transformer 3D — modo Avançado: o que falta para explicar um Transformer por completo, além do modelo principal.
   Quatro grupos: outros Transformers · peças modernas · treino a fundo · uso e escala. A página é a mesma do Laboratório (lab.js);
   as contas e os treinos moram em nets.js. Cada rede só treina quando a bancada é aberta, e para se a pessoa sai. */
(function () {
  'use strict';
  const { E, M, $ } = W, N = window.TPN, K = W.kit, fmt = (x, d) => W.fmt(x, d).replace('.', ','), COL = W.COL, V = M.VOCAB;
  const { el, vcol, mix, maxAbs, pct, range } = W.svg, { tx, box, click, slider, btn, narrow, plural, best } = K;
  const ENC = '#60A5FA', DEC = '#F472B6', OK = '#4ADE80', BAD = '#F87171', SOFT = '#8A94B8', TXT = '#EAF0FF', TIP = '#FDE68A', LINE = '#2A3560';
  const big = n => Math.round(n).toLocaleString('pt-BR'), REF = (n, id) => [n, 'https://arxiv.org/abs/' + id];

  /* ---------- treinos sob demanda ---------- */
  // Uma fila de treinadores por chave. Só anda enquanto a bancada que pediu está aberta; ao voltar, continua de onde parou.
  const J = {}; let active = null;
  const entry = (key, make) => Object.assign({ key, i: 0, now: null, done: false, on: false }, make());
  function job(key, make) {
    const j = J[key] || (J[key] = entry(key, make)); active = key;
    if (!j.done && !j.on) { j.on = true; const home = K.tab(); let shown = 0; const tick = () => {
      if (K.tab() !== home || active !== key) { j.on = false; return; }
      const t0 = (W.treinou = performance.now()); while (!j.done && performance.now() - t0 < 32) { if (!j.now) j.now = j.steps[j.i](); j.now.step(); if (j.now.done) { if (j.after) j.after(j.i, j.now); j.now = null; j.i++; j.done = j.i >= j.steps.length; } }
      if (j.done) { j.on = false; j.ctl ? K.render() : K.draw(); return; }
      if (t0 - shown > 110) { shown = t0; K.draw(); } setTimeout(tick, 0); }; setTimeout(tick, 30); }
    return j;
  }
  // como criar cada rede que também aparece numa cena 3D
  const MK = {
    bert() { const net = N.bert(); return { net, steps: [() => net.trainer] }; },
    vit() { const net = N.vit(); return { net, steps: [() => net.trainer], after() { this.acc = net.accuracy(); } }; },
    moe() { const net = N.variant('moe'); return { net, steps: [() => net.trainer] }; },
  };
  const frac = j => (j.i + (j.now ? j.now.k / j.now.steps : 0)) / j.steps.length;
  function wait(g, j, what) { // tela de espera: o que está sendo treinado, quanto falta e o erro caindo
    const S = K.SW(), f = frac(j), w = Math.min(S - 60, 620), x = (S - w) / 2, L = (j.now && j.now.losses) || [];
    tx(g, what, S / 2, 70, { size: 16, weight: 700, fill: TXT }); box(g, x, 96, w, 12, { fill: '#141C3C', rx: 6 }); box(g, x, 96, w * f, 12, { fill: 'var(--lc)', rx: 6 });
    tx(g, `treinando agora no seu navegador · ${Math.round(f * 100)}%`, S / 2, 130, { size: 13, fill: SOFT });
    if (L.length > 1) lines(g, [{ d: L.map((v, i) => [i, v]), col: OK }], x, 160, w, 150, { xm: j.now.steps, ym: L[0] * 1.05 }); else box(g, x, 160, w, 150, { fill: 'none' });
  }
  /* ---------- peças de desenho ---------- */
  const fit = (s, w, m = 14) => Math.min(m, (w - 10) / (Math.max(2, s.length) * 0.62) / K.F());
  function tok(g, s, cx, y, w, o = {}) { const b = el('g', o.op == null ? {} : { opacity: o.op }, g), h = o.h || 38; box(b, cx - w / 2, y, w, h, { fill: o.fill || '#0D1430', stroke: o.col || LINE, 'stroke-width': o.on ? 2.5 : 1.2, rx: 9 }); tx(b, s, cx, y + h / 2 + 1, { mono: true, weight: 700, size: fit(s, w, o.size || 14), fill: o.tcol || TXT }); return b; }
  const arc = (g, x0, y0, x1, y1, col, w, op = 1, lift = 0) => el('path', { d: lift ? `M ${x0} ${y0} C ${x0} ${y0 - lift}, ${x1} ${y1 - lift}, ${x1} ${y1}` : `M ${x0} ${y0} C ${x0} ${(y0 + y1) / 2}, ${x1} ${(y0 + y1) / 2}, ${x1} ${y1}`, stroke: col, 'stroke-width': w, opacity: op, fill: 'none', 'stroke-linecap': 'round' }, g);
  function bars(g, rows, x, y, w, o = {}) { // [nome, valor 0..1, cor, texto]
    const rh = o.rh || 32, lw = o.lw || 92 * K.F(), bw = w - lw - (o.rw || 58) * K.F();
    rows.forEach(([n, v, c, t], r) => { const yy = y + r * rh, h = Math.min(22, rh - 8); tx(g, n, x + lw - 9, yy + h / 2 + 1, { anchor: 'end', mono: !o.plain, size: o.size || 13, weight: 600, fill: TXT }); box(g, x + lw, yy, bw, h, { fill: '#111833', rx: 5 }); box(g, x + lw, yy, Math.max(2, bw * Math.min(1, v)), h, { fill: c || o.col, rx: 5 }); tx(g, t || pct(v), x + lw + bw * Math.min(1, v) + 7, yy + h / 2 + 1, { anchor: 'start', mono: true, size: 12, fill: TXT }); });
    return y + rows.length * rh;
  }
  const topRows = (p, n, col, words = V) => range(p.length).sort((a, b) => p[b] - p[a]).slice(0, n).map((j, r) => [words[j] || 'oculta', p[j], r ? '#3A4670' : col]);
  // curvas de erro. O que passa do teto do gráfico é cortado na borda (e quem chama avisa em texto)
  function lines(g, series, x, y, w, h, o = {}) {
    const xm = o.xm || Math.max(...series.map(s => s.d[s.d.length - 1][0])), ym = o.ym || Math.max(...series.flatMap(s => s.d.map(p => p[1]))), X = v => x + v / xm * w, Y = v => y + h - Math.min(1, Math.max(0, v / ym)) * h;
    box(g, x, y, w, h, { fill: '#0B1124', stroke: '#1A2347', rx: 8 }); (o.grid || []).forEach(v => { el('line', { x1: x, x2: x + w, y1: Y(v), y2: Y(v), stroke: '#1A2347' }, g); tx(g, String(v), x - 7, Y(v), { anchor: 'end', size: 11, mono: true, fill: SOFT }); });
    series.forEach(s => { if (s.d.length > 1) el('path', { d: s.d.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(Number.isFinite(p[1]) ? p[1] : 1e9).toFixed(1)).join(' '), stroke: s.col, 'stroke-width': s.w || 2.5, fill: 'none', 'stroke-dasharray': s.dash || 'none' }, g); });
    return { X, Y };
  }
  const smooth = (L, k = 6) => L.map((_, i) => { const a = L.slice(Math.max(0, i - k), i + 1); return [i, a.reduce((x, y) => x + y, 0) / a.length]; });
  function legend(g, items, x, y, dx) { items.forEach(([s, c, dash], i) => { const xx = narrow() ? x : x + i * dx, yy = narrow() ? y + i * 24 : y; el('line', { x1: xx, x2: xx + 24, y1: yy, y2: yy, stroke: c, 'stroke-width': 3, 'stroke-dasharray': dash || 'none' }, g); tx(g, s, xx + 32, yy + 1, { anchor: 'start', size: 13, fill: TXT }); }); return narrow() ? y + items.length * 24 : y + 24; }
  function para(g, s, x, y, max, o = {}) { const L = W.L.wrapText(s, max), lh = (o.size || 13.5) * 1.45 * K.F(); L.forEach((t, i) => tx(g, t, x, y + i * lh, Object.assign({ anchor: 'start', size: 13.5, fill: '#C9D3F5' }, o))); return y + L.length * lh; }
  function seg(c, label, opts, get, set) { const d = document.createElement('div'); d.className = 'labseg'; d.setAttribute('role', 'group'); d.setAttribute('aria-label', label); d.innerHTML = `<span>${label}</span>`; const up = () => d.querySelectorAll('button').forEach(b => { const on = b.dataset.v === String(get()); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    opts.forEach(([v, s]) => { const b = document.createElement('button'); b.textContent = s; b.dataset.v = String(v); b.onclick = () => { K.stop(); set(v); up(); K.sync(); K.draw(); }; d.append(b); }); c.append(d); up(); }
  function choose(c, label, opts, get, set) { const l = document.createElement('label'); l.className = 'labin'; l.innerHTML = `${label} <select>${opts.map(([v, s]) => `<option value="${v}">${W.esc(s)}</option>`).join('')}</select>`; const s = l.querySelector('select'); s.value = get(); s.onchange = () => { K.stop(); set(+s.value); K.draw(); }; c.append(l); }
  const corpus = () => M.corpus(), sizeKey = () => W.S.size + (W.S.train ? '' : ':manual');

  /* =====================================================================================
     GRUPO 1 · OUTROS TRANSFORMERS
     ===================================================================================== */
  const A = {};
  const fa = { i: 1 };
  A.familia = {
    name: 'Os três tipos', q: 'Todo Transformer é igual? Não: muda quem pode olhar para quem.',
    foot: 'Clique numa palavra: as linhas mostram o que ela enxerga em cada tipo. As peças de dentro (atenção, MLP, residual, normalização) são as mesmas. O site principal mostra o do meio.',
    refs: [REF('artigo original, 2017', '1706.03762'), REF('BERT', '1810.04805')], ctl(c) { TIPOS.forEach(([n, s]) => btn(c, `${s} em 3D`, () => W.push(n), true)); },
    draw(g) {
      const S = K.SW(), n = narrow(), pw = n ? S - 20 : (S - 40) / 3, ph = 356, pt = ['o', 'gato', 'bebeu', 'leite'], en = ['the', 'cat', 'drank', 'milk'];
      [['Só encoder', ENC, 'lê nos dois sentidos', 'um vetor por palavra, para entender o texto', 'busca, classificação, preencher lacunas', 'BERT, RoBERTa'], ['Só decoder', DEC, 'só enxerga o que já foi escrito', 'a próxima palavra', 'conversar, escrever, programar', 'GPT, Llama e o modelo deste site'], ['Encoder + decoder', '#C4B5FD', 'encoder em cima, decoder embaixo', 'a próxima palavra da resposta', 'traduzir, resumir, transcrever fala', 'o Transformer de 2017, T5, Whisper']].forEach(([name, col, sub, out, use, ex], p) => {
        const x = 10 + (n ? 0 : p * (pw + 10)), y = 8 + (n ? p * (ph + 14) : 0), tw = (pw - 24) / 4, X = i => x + 12 + (i + 0.5) * tw, i0 = fa.i;
        box(g, x, y, pw, ph, { fill: '#0D1430', stroke: col + '88', rx: 14 }); tx(g, name, x + pw / 2, y + 24, { size: 17, weight: 800, fill: col }); tx(g, sub, x + pw / 2, y + 48, { size: 13, fill: '#C9D3F5' });
        const both = p === 2, y1 = y + (both ? 72 : 142), y2 = y + 162;
        if (both) { range(4).forEach(j => arc(g, X(j), y1 + 36, X(i0), y2, '#F59E0B', 2.5, 0.85)); }
        const row = both ? y2 : y1, W0 = both ? en : pt;
        if (both) range(i0).forEach(j => arc(g, X(j), row + 36, X(i0), row + 36, DEC, 2.5, 0.9, -26 - 5 * (i0 - j))); else range(4).forEach(j => { if (j !== i0 && (p === 0 || j < i0)) arc(g, X(j), row, X(i0), row, col, 2.5, 0.9, 24 + 14 * Math.abs(i0 - j)); });
        if (both) pt.forEach((w, j) => tok(g, w, X(j), y1, tw - 6, { h: 36, col: ENC }));
        W0.forEach((w, j) => { const sees = p === 0 || j <= i0, b = tok(g, w, X(j), row, tw - 6, { h: 36, col: j === i0 ? '#FFFFFF' : sees ? (both ? DEC : col) : LINE, on: j === i0, op: sees ? 1 : 0.4 }); click(b, () => { fa.i = j; K.draw(); }, `ver o que “${w}” enxerga (${name})`); });
        const seen = both ? i0 ? `“${en[i0]}” vê tudo em cima e o que já foi escrito` : `“${en[0]}” vê a frase inteira em cima` : p === 0 ? `“${pt[i0]}” vê as 4 palavras` : i0 ? `“${pt[i0]}” vê ${i0 + 1} de 4 palavras` : `“${pt[0]}” só vê a si mesma`;
        tx(g, seen, x + pw / 2, y + (both ? 243 : 206), { size: 12.5, weight: 600, fill: TIP });
        [['sai', out], ['serve para', use], ['exemplos', ex]].forEach(([a, b], r) => { tx(g, a, x + 14, y + 272 + r * 28, { anchor: 'start', size: 11, weight: 700, fill: SOFT }); tx(g, b, x + (n ? 104 : 86), y + 272 + r * 28, { anchor: 'start', size: 12, fill: TXT }); });
      });
    },
  };

  const td = { s: [0, 1, 0, 3, 3], k: 0, sel: null, key: null, r: null };
  const mkTr = MK.tradutor = () => { const net = N.translator(); return { net, ctl: true, steps: [() => net.trainer], after() { this.acc = net.accuracy(); } }; }, trJob = () => job('tradutor', mkTr);
  function trRun(net) { const key = td.s.join(); if (td.key !== key || td.net !== net) { td.key = key; td.net = net; td.pt = N.pair(td.s).pt; td.r = net.translate(td.pt); td.k = td.r.words.length; td.sel = null; } return td.r; }
  A.tradutor = {
    name: 'Tradutor', q: 'Como um modelo lê em português e escreve em inglês? Com uma ponte: a atenção cruzada.',
    foot: 'O encoder lê a frase inteira. O decoder escreve uma palavra por vez e, em cada uma, pergunta ao encoder para onde olhar: Q vem de quem escreve, K e V vêm de quem leu. Este tradutor é minúsculo: só conhece estas palavras.',
    refs: [REF('Transformer original', '1706.03762')],
    ctl(c) {
      const j = J.tradutor; if (!j || !j.done) return; const r = trRun(j.net), s = td.s, set = i => v => { s[i] = v; if (i === 2) { s[3] = v === 2 ? 0 : 3; s[4] = 0; } K.render(); }, adj = N.ADJ.map((a, i) => [i, a[0] || 'sem adjetivo']);
      choose(c, 'quem', N.NOUN.map((x, i) => [i, x[0]]), () => s[0], set(0)); choose(c, 'como é', adj, () => s[1], set(1)); choose(c, 'faz', N.VERB.map((x, i) => [i, x[0]]), () => s[2], set(2));
      choose(c, 'o quê', (s[2] === 2 ? N.DRINK : N.NOUN).map((x, i) => [i, x[0]]), () => s[3], set(3)); if (s[2] !== 2) choose(c, 'como é', adj, () => s[4], set(4));
      slider(c, { id: 'trk', label: 'palavras escritas', min: 1, max: Math.max(1, r.words.length), step: 1, get: () => td.k, set: v => { td.k = v; td.sel = null; }, show: v => String(v) });
      btn(c, 'ver em 3D', () => W.push('tradutor3d'), true);
    },
    play() { const j = J.tradutor; if (!j || !j.done) return; const n = trRun(j.net).words.length; if (td.k >= n) td.k = 0; td.sel = null; K.run(1300, () => { td.k++; return td.k < n; }); },
    draw(g) {
      const j = trJob(); if (!j.done) { wait(g, j, 'Ensinando um tradutor de português para inglês'); return; }
      const r = trRun(j.net), S = K.SW(), src = td.pt, k = Math.min(Math.max(1, td.k), r.words.length), sel = td.sel == null || td.sel >= k ? k - 1 : td.sel, a = r.cross[sel], y1 = narrow() ? 62 : 44, y2 = 232;
      const cs = Math.min(150, (S - 20) / src.length), ct = Math.min(150, (S - 20) / r.words.length), X = i => S / 2 + (i - (src.length - 1) / 2) * cs, Y = i => S / 2 + (i - (r.words.length - 1) / 2) * ct;
      tx(g, 'encoder: leu tudo de uma vez', 12, 20, { anchor: 'start', size: 13, weight: 700, fill: ENC }); tx(g, 'decoder: escreve uma por vez', 12, y2 + 74, { anchor: 'start', size: 13, weight: 700, fill: DEC });
      range(k).forEach(t => r.cross[t].forEach((w, i) => { if (t !== sel && w > 0.15) arc(g, X(i), y1 + 42, Y(t), y2, '#3A4670', 1 + 4 * w, 0.6); }));
      a.forEach((w, i) => { if (w > 0.02) arc(g, X(i), y1 + 42, Y(sel), y2, DEC, 1 + 10 * w, 0.35 + 0.65 * w); });
      src.forEach((w, i) => { tok(g, w, X(i), y1, cs - 8, { h: 42, col: a[i] > 0.15 ? DEC : ENC, on: a[i] > 0.15, fill: mix('#0D1430', DEC, a[i] * 0.55) }); if (a[i] > 0.04) tx(g, pct(a[i]), X(i) + (cs > 100 ? cs * 0.34 : 0), narrow() ? y1 - 12 : y1 + 58, { size: 12, mono: true, weight: 700, fill: '#F9A8D4' }); });
      r.words.forEach((w, t) => { if (t < k) { const b = tok(g, w, Y(t), y2, ct - 8, { h: 42, col: t === sel ? '#FFFFFF' : DEC, on: t === sel }); click(b, () => { K.stop(); td.sel = t; K.draw(); }, `ver para onde o decoder olhou ao escrever “${w}”`); } else tok(g, '…', Y(t), y2, ct - 8, { h: 42, op: 0.35 }); });
      const bi = best(a), txt = `Para escrever “${r.words[sel]}”, olhou ${pct(a[bi])} para “${src[bi]}”.`; tx(g, txt, S / 2, y2 + 106, { size: narrow() ? 13.5 : 16, weight: 700, fill: TIP });
      tx(g, `Prova final: ${Math.round(j.acc * 60)} de 60 frases que ele nunca viu, traduzidas sem erro.`, S / 2, y2 + 134, { size: 12.5, fill: SOFT });
    },
  };

  /* o mesmo tradutor em 3D: em cima o encoder, embaixo o decoder, e a ponte entre os dois. Colunas = vetores reais (16 números) */
  const trNet = () => J.tradutor.net;
  // Cenas 3D de um tipo de Transformer. A rede treina em pedaços na chegada, com barra de progresso; os botões de cima trocam de tipo.
  const TIPOS = [['gpt3d', 'GPT', DEC], ['bert3d', 'BERT', ENC], ['tradutor3d', 'Tradutor', '#C4B5FD'], ['vit3d', 'Imagens', '#A78BFA'], ['moe3d', 'Especialistas', '#FB923C']];
  let vez3d = 0;
  function cena(name, key, what, def) {
    const ok = () => !key || (J[key] && J[key].done);
    W.dive(name, Object.assign({}, def, {
      title: c => (ok() && typeof def.title === 'function' ? def.title(c) : typeof def.title === 'function' ? what : def.title),
      steps: c => (ok() ? (typeof def.steps === 'function' ? def.steps(c) : def.steps) : [{ txt: `${what} está treinando agora, no seu navegador. Leva alguns segundos.` }]),
      chips(ch, c) { TIPOS.forEach(([n, s, col]) => { const b = document.createElement('button'); b.className = 'chip head' + (n === name ? ' on' : ''); b.style.setProperty('--c', col); b.textContent = s; b.onclick = () => { if (n !== name) W.open(n); }; ch.append(b); }); if (ok() && def.chips) { const sep = document.createElement('span'); sep.className = 'sep'; ch.append(sep); def.chips(ch, c); } },
      tokens: false, leave() { vez3d++; if (def.leave) def.leave(); },
      build(g, k, fresh, c) {
        if (ok()) { def.build(g, k, fresh, c); return; }
        const j = J[key] || (J[key] = entry(key, MK[key])), me = ++vez3d, wd = 8; W.H.txt(g, `treinando: ${what}`, [0, 1.2, 0], { size: 0.6, mono: false, weight: 700 }); g.add(W.box([0, 0, 0], [wd, 0.5, 0.3], '#141C3C')); const b = W.box([0, 0, 0.05], [0.01, 0.52, 0.34], def.color, { glow: 0.6 }); g.add(b);
        const go = () => { if (me !== vez3d) return; const t0 = (W.treinou = performance.now()); while (!j.done && performance.now() - t0 < 26) { if (!j.now) j.now = j.steps[j.i](); j.now.step(); if (j.now.done) { if (j.after) j.after(j.i, j.now); j.now = null; j.i++; j.done = j.i >= j.steps.length; } } if (j.done) { W.H.refaz(); return; } const f = frac(j) * wd; b.scale.x = Math.max(0.01, f); b.position.x = (f - wd) / 2; setTimeout(go, 0); }; setTimeout(go, 30);
      },
    }));
  }
  const wq = s => `\\text{“${s}”}`;
  cena('tradutor3d', 'tradutor', 'um tradutor de português para inglês', {
    title: 'Encoder e decoder em 3D', color: '#C4B5FD', view: () => ({ th: -0.2, ph: 1.22 }),
    steps() {
      const r = trRun(trNet()), src = td.pt, top = a => { const b = best(a); return [src[b], a[b]]; };
      return [{ txt: `O encoder lê “${src.join(' ')}” de uma vez. Cada palavra olha para todas as outras, para a frente e para trás: não há máscara.`, ana: { diz: 'Quem lê pode ir e voltar no texto antes de começar a traduzir.', falha: 'O encoder não vai e volta: lê todas as palavras ao mesmo tempo, e cada uma consulta todas as outras.' } },
        { txt: 'Sai um vetor por palavra, já com o contexto. Cada coluna mostra os 16 números de verdade. Eles ficam guardados: dali saem K e V.', tex: 'K = M\\,W_K,\\qquad V = M\\,W_V' }]
        .concat(r.words.map((w, i) => { const [s, p] = top(r.cross[i]); return { txt: `${i ? `Já escreveu “${r.words.slice(0, i).join(' ')}”.` : 'O decoder recebe só um sinal de início.'} Ele pergunta ao encoder para onde olhar, dá ${pct(p)} da atenção a “${s}” e escreve “${w}”.`, tex: `${wq(w)}:\\quad \\alpha_{${wq(s)}} = ${W.fmt(p, 2)}, \\qquad p = ${W.fmt(r.chance[i], 2)}` }; }))
        .concat([{ txt: 'Todas as pontes juntas. Quando a ordem muda entre as línguas, as linhas se cruzam. Ninguém ensinou esse alinhamento: ele apareceu no treino.', ana: { diz: 'Q vem de quem escreve; K e V vêm de quem leu.', falha: 'Quem leu não lê de novo a cada palavra: K e V são calculados uma vez, e quem escreve só consulta essa leitura pronta.' } }]);
    },
    build(g, k, fresh, c) {
      const r = trRun(trNet()), H = W.H, ph = innerWidth <= 760 && innerHeight > innerWidth, z = ph ? 1.55 : 1, dn = i => (ph && i % 2 ? 0.75 : 0), src = td.pt, nw = r.words.length, last = k === nw + 2, cur = last ? nw - 1 : k - 2, inp = ['início'].concat(r.words), DX = 2.3, X = (i, n) => (i - (n - 1) / 2) * DX, YE = 6.4, ZE = -2.2, YD = -1.4, ZD = 2.2, c0 = 0.2, col = (v, x, y, z, R, op) => v.forEach((u, d) => g.add(W.box([x, y + d * c0, z], [0.5, c0 * 0.88, 0.5], W.valColor(u, R), { op })));
      const curve = (a, m, b) => range(25).map(q => { const t = q / 24; return a.map((_, x) => (1 - t) * (1 - t) * a[x] + 2 * t * (1 - t) * m[x] + t * t * b[x]); });
      const tube = (P, color, w, op, delay) => { const o = new W.T3.Mesh(new W.T3.TubeGeometry(new W.T3.CatmullRomCurve3(P.map(p => new W.T3.Vector3(...p))), 28, w, 7), new W.T3.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false })); g.add(o); if (fresh && delay != null) { const n = o.geometry.index.count; W.anim(800, t => o.geometry.setDrawRange(0, Math.max(0, Math.floor(n * W.ease(t) / 3) * 3)), null, delay); } return o; };
      const Rm = maxAbs(r.mem), Rh = maxAbs(r.h), tE = YE + 16 * c0 + 0.1, tD = YD + 16 * c0 + 0.1;
      H.txt(g, 'ENCODER', ph ? [X(0, src.length) + 1.2, k < 2 ? YE - 2.6 : tE + 0.9, ZE] : [X(0, src.length) - 2.4, YE + 1.5, ZE], { size: 0.5 * z, mono: false, weight: 800, color: ENC });
      src.forEach((w, i) => { const x = X(i, src.length); H.txt(g, w, [x, YE - 0.65 - dn(i), ZE + 0.3], { size: 0.52 * z, color: '#DBEAFE', weight: 700 }); if (k) col(r.mem[i], x, YE, ZE, Rm, 1); else g.add(W.box([x, YE + 0.15, ZE], [0.7, 0.7, 0.7], ENC)); });
      if (k < 2) src.forEach((_, i) => src.forEach((_, j) => { const w = r.self[i][j], a = X(j, src.length), b = X(i, src.length), y = k ? tE : YE + 0.6; if (i !== j && w > 0.06) tube(curve([a, y, ZE], [(a + b) / 2, y + 0.8 + Math.abs(a - b) * 0.42, ZE - 0.6], [b, y, ZE]), ENC, 0.015 + 0.09 * w, k ? 0.25 : 0.4 + 0.6 * w, k ? null : 150 + 90 * i); }));
      if (k < 2) return;
      H.txt(g, 'DECODER', ph ? [X(nw - 1, nw) - 0.8, YD - 2.3, ZD] : [X(0, nw) - 2.6, YD + 1.5, ZD], { size: 0.5 * z, mono: false, weight: 800, color: DEC });
      range(cur + 1).forEach(i => { const x = X(i, nw), on = last || i === cur; col(r.h[i], x, YD, ZD, Rh, on ? 1 : 0.55); if (!ph || i === cur) H.txt(g, inp[i], [x, YD - 0.6, ZD + 0.3], { size: 0.42 * z, color: '#A5B4D6' });
        const t = H.txt(g, r.words[i], [x, tD + 0.35 + dn(i), ZD + 0.4], { size: (on ? 0.58 : 0.46) * z, color: on ? '#F9A8D4' : '#C9D3F5', weight: 800 }); t.userData.pri = 5; if (fresh && i === cur && !last) H.pop(t, true, 1100); });
      range(cur + 1).forEach(i => { if (last || i === cur) r.cross[i].forEach((w, j) => { if (w > 0.03) tube(curve([X(j, src.length), YE - 1.05 - dn(j) - (ph ? 0.2 : 0), ZE + 0.3], [(X(j, src.length) + X(i, nw)) / 2, (YE + tD) / 2 - 0.2, 1.6], [X(i, nw), tD + 0.75 + dn(i) + (ph ? 0.2 : 0), ZD + 0.3]), last ? W.tokColor(j) : DEC, 0.02 + 0.13 * w, 0.25 + 0.75 * w, last ? null : 100 + 60 * j); }); });
      if (!last) range(cur).forEach(j => { const w = r.masked[cur][j]; if (w > 0.03) tube(curve([X(j, nw), YD - 0.95, ZD + 0.2], [(X(j, nw) + X(cur, nw)) / 2, YD - 1.6 - 0.22 * DX * (cur - j), ZD + 0.8], [X(cur, nw), YD - 0.95, ZD + 0.2]), '#C4B5FD', 0.015 + 0.09 * w, 0.4 + 0.6 * w, 0); });
    },
  });

  const be = { s: 0, i: 2 };
  const beS = ['o gato bebeu leite .', 'a menina viu o gato no parque .', 'o menino sentou no banco da praça .', 'o menino depositou dinheiro no banco .', 'o cachorro comeu ração .'];
  A.bert = {
    name: 'BERT', col: ENC, q: 'E se o modelo pudesse ler dos dois lados? Ele adivinha uma palavra escondida no meio.',
    foot: 'O BERT aprende tapando palavras: o artigo escolhe 15% delas e quase sempre troca por [MASK]. Por ver o futuro, ele não serve para escrever texto, mas entende bem um texto pronto. O GPT ao lado é o modelo principal deste site.',
    refs: [REF('artigo do BERT', '1810.04805')],
    ctl(c) { btn(c, 'ver em 3D', () => W.push('bert3d'), true); btn(c, 'outra frase', () => { be.s = (be.s + 1) % beS.length; be.i = Math.min(be.i, beS[be.s].split(' ').length - 2); K.draw(); }); },
    draw(g) {
      const j = job('bert', MK.bert); if (!j.done) { wait(g, j, 'Treinando um BERT com as frases do site'); return; }
      const words = beS[be.s].split(' '), ids = words.map(w => M.ID[w]), n = words.length, S = K.SW(), r = j.net.guess(ids, be.i), att = range(n).map(q => r.A.reduce((s, a) => s + a[be.i][q], 0) / r.A.length), cw = Math.min(140, (S - 16) / n), X = i => S / 2 + (i - (n - 1) / 2) * cw, y = 104;
      tx(g, 'clique na palavra que você quer esconder', S / 2, 18, { size: 13, fill: SOFT });
      att.forEach((a, q) => { if (q !== be.i && a > 0.01) arc(g, X(q), y, X(be.i), y, ENC, 1 + 9 * a, 0.35 + 0.65 * a, 24 + 12 * Math.min(4, Math.abs(q - be.i))); });
      words.forEach((w, i) => { const h = i === be.i, b = tok(g, h ? '?' : w, X(i), y, cw - 8, { h: 44, col: h ? TIP : ENC, on: h, fill: h ? '#3B2A05' : '#0D1430', tcol: h ? TIP : TXT, size: 15 }); click(b, () => { be.i = i; K.draw(); }, `esconder a palavra ${i + 1}: ${w}`); });
      const half = narrow() ? S : S / 2 - 20, y2 = y + 92, y3 = narrow() ? y2 + 206 : y2, x2 = narrow() ? 0 : S / 2 + 20;
      tx(g, 'BERT: vê os dois lados', 14, y2, { anchor: 'start', size: 14.5, weight: 700, fill: ENC }); bars(g, topRows(r.probs, 5, ENC), 0, y2 + 20, half - 10);
      tx(g, be.i ? `GPT: só vê “${words.slice(0, be.i).slice(-3).join(' ')}”` : 'GPT: nada antes para ler', x2 + 14, y3, { anchor: 'start', size: 14.5, weight: 700, fill: DEC });
      if (be.i) bars(g, topRows(E.forward(W.S.model, ids.slice(0, be.i), W.FLAGS).probs[be.i - 1], 5, DEC), x2, y3 + 20, half - 10); else para(g, 'Esconda outra palavra para comparar: na primeira posição o decoder não tem contexto nenhum.', x2 + 14, y3 + 34, 46, { fill: SOFT });
      const p = r.probs[ids[be.i]], q = be.i ? E.forward(W.S.model, ids.slice(0, be.i), W.FLAGS).probs[be.i - 1][ids[be.i]] : 0; tx(g, `a palavra era “${words[be.i]}”: BERT deu ${pct(p)}${be.i ? `, GPT deu ${pct(q)}` : ''}`, S / 2, y3 + 200, { size: 14, weight: 700, fill: TIP });
    },
  };

  const vi = { g: null, cur: [3, 3] }; vi.g = N.shapeImage(2, E.mulberry32(4));
  A.imagem = {
    name: 'Imagens', q: 'Transformer só lê texto? Corte a imagem em pedaços, e cada pedaço vira uma “palavra”.',
    foot: 'O ViT (2020) corta a foto em quadrados de 16×16 pixels, transforma cada um em um vetor e usa um encoder comum. Aqui a imagem tem 8×8 pixels e os pedaços, 2×2. É assim que os modelos atuais também enxergam fotos.',
    refs: [REF('artigo do ViT', '2010.11929')],
    ctl(c) { btn(c, 'ver em 3D', () => W.push('vit3d'), true); N.SHAPES.forEach((s, k) => btn(c, s, () => { vi.g = N.shapeImage(k, Math.random); K.draw(); })); btn(c, 'limpar', () => { vi.g = E.zeros(N.PX, N.PX); K.draw(); }); },
    draw(g) {
      const j = job('vit', MK.vit); if (!j.done) { wait(g, j, 'Ensinando um Transformer a reconhecer desenhos'); return; }
      const S = K.SW(), n = narrow(), r = j.net.see(vi.g), mx = Math.max(...r.look), c = n ? 36 : 34, x0 = n ? (S - 8 * c) / 2 : 40, y0 = 36, side = 8 * c;
      tx(g, 'desenhe aqui', x0 + side / 2, 16, { size: 13, weight: 700, fill: TXT });
      const pad = el('g', { role: 'application', tabindex: 0, 'aria-label': 'Quadro de desenho 8 por 8. Setas movem, espaço pinta.', style: 'touch-action:none;cursor:crosshair' }, g); const cells = [];
      range(64).forEach(k => { const y = k >> 3, x = k & 7, r0 = box(pad, x0 + x * c + 1, y0 + y * c + 1, c - 2, c - 2, { rx: 4, fill: vi.g[y][x] ? '#EAF0FF' : '#111833' }); r0.dataset.k = k; cells.push(r0); });
      const paint = (k, v) => { const y = k >> 3, x = k & 7; if (vi.g[y][x] === v) return; vi.g[y][x] = v; cells[k].setAttribute('fill', v ? '#EAF0FF' : '#111833'); }; let ink = null;
      pad.addEventListener('pointerdown', e => { const k = e.target.dataset.k; if (k == null) return; e.preventDefault(); ink = vi.g[k >> 3][k & 7] ? 0 : 1; paint(+k, ink); const mv = ev => { const t = document.elementFromPoint(ev.clientX, ev.clientY); if (t && t.dataset && t.dataset.k != null) paint(+t.dataset.k, ink); }, up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (K.tab() === 'imagem') K.draw(); }; addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up); });
      pad.addEventListener('keydown', e => { const d = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key]; if (d) { vi.cur = [(vi.cur[0] + d[0] + 8) % 8, (vi.cur[1] + d[1] + 8) % 8]; } else if (e.key === ' ' || e.key === 'Enter') { const [y, x] = vi.cur; vi.g[y][x] = 1 - vi.g[y][x]; } else return; e.preventDefault(); e.stopPropagation(); vi.focus = true; K.draw(); $('#labsvg [role=application]').focus(); }); // o quadro foi redesenhado: devolve o foco
      if (vi.focus) box(pad, x0 + vi.cur[1] * c, y0 + vi.cur[0] * c, c, c, { fill: 'none', stroke: '#22D3EE', 'stroke-width': 3, rx: 5 });
      range(5).forEach(q => { [[x0 + q * 2 * c, y0, x0 + q * 2 * c, y0 + side], [x0, y0 + q * 2 * c, x0 + side, y0 + q * 2 * c]].forEach(([a, b, d, e]) => el('line', { x1: a, y1: b, x2: d, y2: e, stroke: '#A78BFA', 'stroke-width': 1.5, opacity: 0.8, 'pointer-events': 'none' }, g)); });
      // a “frase” de 16 pedaços; a borda rosa é o quanto a peça de resposta olhou para cada um
      const P = N.patches(vi.g), fx = n ? 10 : 372, fw = n ? S - 20 : 330, cols = 8, pw = fw / cols, m = Math.min(13, (pw - 12) / 2), fy = n ? y0 + side + 50 : 66;
      tx(g, 'vira uma “frase” de 16 pedaços', fx, fy - 26, { anchor: 'start', size: 13, weight: 700, fill: '#A78BFA' });
      P.forEach((q, i) => { const x = fx + (i % cols) * pw, y = fy + Math.floor(i / cols) * 62, a = r.look[i] / mx; box(g, x + 1, y, pw - 4, 40, { fill: mix('#0D1430', DEC, a * 0.6), stroke: DEC, 'stroke-width': 0.5 + 2.5 * a, rx: 6 }); q.forEach((v, t) => box(g, x + pw / 2 - 1 - m + (t % 2) * m, y + 20 - m + (t >> 1) * m, m - 1, m - 1, { rx: 2, fill: v ? '#EAF0FF' : '#1A2347' })); tx(g, String(i + 1), x + pw / 2 - 1, y + 50, { size: 11, mono: true, fill: SOFT }); });
      tx(g, 'mais rosa: onde o modelo prestou mais atenção', fx, fy + 132, { anchor: 'start', size: 12.5, fill: '#F9A8D4' });
      const bx = n ? 0 : 730, by = n ? fy + 168 : 66; tx(g, 'é um…', bx + 14, by - (n ? 4 : 26), { anchor: 'start', size: 13, weight: 700, fill: TXT }); bars(g, N.SHAPES.map((s, k) => [s, r.probs[k], best(r.probs) === k ? OK : '#3A4670']), bx, by + 14, S - bx - 10, { lw: 118 * K.F(), plain: true, rh: 38 });
      tx(g, vi.g.flat().some(Boolean) ? `acerta ${Math.round(j.acc * 100)}% dos desenhos sorteados` : 'quadro vazio: mesmo sem nada, ele chuta', bx + 14, by + 186, { anchor: 'start', size: 12.5, fill: SOFT });
    },
  };

  /* =====================================================================================
     GRUPO 2 · PEÇAS MODERNAS
     ===================================================================================== */
  const B = {};
  const se = { p: 5 };
  B.senos = {
    name: 'Ondas', col: COL.pos, q: 'O Transformer de 2017 não aprendia as posições: usava ondas, umas rápidas e outras lentas.',
    foot: 'Cada linha é uma onda (seno ou cosseno) de velocidade diferente, como os ponteiros de um relógio. Juntas, dão uma assinatura única para cada posição, sem nenhum parâmetro. O modelo principal deste site aprende as posições, como o GPT-2.',
    refs: [REF('artigo original, seção 3.5', '1706.03762')],
    ctl(c) { slider(c, { id: 'sep', label: 'posição', min: 0, max: 31, step: 1, get: () => se.p, set: v => { se.p = v; }, show: v => String(v + 1) }); }, play() { if (se.p >= 31) se.p = -1; K.run(260, () => { se.p++; return se.p < 31; }); },
    draw(g) {
      const S = K.SW(), n = narrow(), T = 32, d = 16, P = E.sinusoidal(T, d), x0 = n ? 60 : 150, w = S - x0 - 16, cw = w / T, rh = 15, y0 = 40, X = p => x0 + (p + 0.5) * cw, p = Math.max(0, se.p);
      range(d).forEach(j => range(T).forEach(t => box(g, x0 + t * cw, y0 + j * rh, cw - 1, rh - 1, { rx: 1.5, fill: vcol(P[t][j], 1), opacity: t === p ? 1 : 0.6 })));
      box(g, x0 + p * cw - 1.5, y0 - 3, cw + 2, d * rh + 5, { fill: 'none', stroke: '#FFFFFF', 'stroke-width': 2, rx: 4 }); tx(g, `posição ${p + 1}`, Math.max(x0 + 40, Math.min(S - 50, X(p))), 20, { size: 14, weight: 700, fill: COL.pos });
      if (!n) { tx(g, 'ondas rápidas', x0 - 12, y0 + 10, { anchor: 'end', size: 12.5, fill: '#C9D3F5' }); tx(g, 'ondas lentas', x0 - 12, y0 + d * rh - 10, { anchor: 'end', size: 12.5, fill: '#C9D3F5' }); tx(g, '16 números', x0 - 12, y0 + d * rh / 2, { anchor: 'end', size: 12.5, fill: SOFT }); } else { tx(g, 'rápidas', x0 - 6, y0 + 10, { anchor: 'end', size: 11, fill: '#C9D3F5' }); tx(g, 'lentas', x0 - 6, y0 + d * rh - 10, { anchor: 'end', size: 11, fill: '#C9D3F5' }); }
      // semelhança com as outras posições: vizinhas parecem mais
      const y1 = y0 + d * rh + 56, h = 96, sim = P.map(q => E.dot(q, P[p]) / (d / 2)); tx(g, `o quanto cada posição se parece com a ${p + 1}`, x0, y1 - 26, { anchor: 'start', size: 13, weight: 700, fill: TXT });
      sim.forEach((v, t) => { const q = Math.max(0, v) * h; box(g, x0 + t * cw + 1, y1 + h - q, cw - 3, Math.max(1.5, q), { rx: 2, fill: t === p ? COL.pos : '#A16207' }); }); el('line', { x1: x0, x2: x0 + w, y1: y1 + h, y2: y1 + h, stroke: LINE }, g);
      tx(g, 'as vizinhas são as mais parecidas: dá para sentir a distância', x0 + w / 2, y1 + h + 20, { size: 13, fill: TIP });
    },
  };

  const rp = { a: 0, d: 2 };
  B.rope = {
    name: 'RoPE', col: COL.pos, q: 'E se a posição girasse o vetor? Aí só a distância entre as palavras importa.',
    foot: 'RoPE (2021) gira Q e K conforme a posição, em vez de somar um vetor. Empurre a frase para a frente: as duas setas giram juntas, e a nota não muda. É a escolha da maioria dos modelos abertos atuais.',
    refs: [REF('artigo do RoPE', '2104.09864')],
    ctl(c) { slider(c, { id: 'rpa', label: 'empurrar a frase', min: 0, max: 6, step: 1, get: () => rp.a, set: v => { rp.a = v; }, show: v => '+' + v }); slider(c, { id: 'rpd', label: 'distância', min: 0, max: 6, step: 1, get: () => rp.d, set: v => { rp.d = v; }, show: v => String(v) }); },
    play() { if (rp.a >= 6) rp.a = -1; K.run(800, () => { rp.a++; return rp.a < 6; }); },
    draw(g) {
      const S = K.SW(), n = narrow(), tr = W.S.tr, h0 = tr.layers[0].heads[0], L = tr.T - 1, ki = Math.max(0, L - 1), q = h0.Q[L], k = h0.K[ki], dk = 2, j = Math.max(0, rp.a), i = j + rp.d, Q = E.rope2(q, i, 1), KK = E.rope2(k, j, 1), R = Math.max(E.norm(q), E.norm(k)), cx = n ? S / 2 : 250, cy = 196, rad = 158, P = v => [cx + v[0] / R * rad * 0.92, cy - v[1] / R * rad * 0.92];
      el('circle', { cx, cy, r: rad, fill: '#0B1124', stroke: LINE }, g); [[-1, 0, 1, 0], [0, -1, 0, 1]].forEach(([a, b, c2, d]) => el('line', { x1: cx + a * rad, y1: cy + b * rad, x2: cx + c2 * rad, y2: cy + d * rad, stroke: '#1A2347' }, g));
      const ar = (v0, v, col, name) => { const a = P(v0), b = P(v), len = E.norm(v) / R * rad * 0.92, t0 = Math.atan2(v0[1], v0[0]); el('line', { x1: cx, y1: cy, x2: a[0], y2: a[1], stroke: col, 'stroke-width': 2, opacity: 0.4, 'stroke-dasharray': '5 5' }, g); el('line', { x1: cx, y1: cy, x2: b[0], y2: b[1], stroke: col, 'stroke-width': 5, 'stroke-linecap': 'round' }, g); el('circle', { cx: b[0], cy: b[1], r: 7, fill: col }, g); void len; void t0; };
      ar(k, KK, COL.k); ar(q, Q, COL.q);
      const w1 = tr.T > 1 ? W.S.words[ki] : W.S.words[L], px = n ? 14 : 470, py = n ? cy + rad + 34 : 40, put = (y, s, o) => tx(g, s, px, y, Object.assign({ anchor: 'start', size: 14, fill: '#C9D3F5' }, o));
      put(py, `Q de “${W.S.words[L]}”: posição ${i + 1}, girou ${i} rad`, { fill: COL.q, weight: 700 }); put(py + 28, `K de “${w1}”: posição ${j + 1}, girou ${j} rad`, { fill: COL.k, weight: 700 }); put(py + 54, 'tracejado: a seta antes de girar', { size: 12, fill: SOFT });
      const s = E.dot(Q, KK) / Math.sqrt(dk); box(g, px, py + 76, n ? S - 28 : 300, 62, { fill: '#0D1430', stroke: COL.pos, rx: 12 }); tx(g, 'nota da atenção', px + 16, py + 107, { anchor: 'start', size: 13.5, fill: SOFT }); tx(g, fmt(s, 2), px + (n ? S - 44 : 284), py + 108, { anchor: 'end', size: 24, mono: true, weight: 800, fill: TXT });
      // a mesma conta para vários empurrões e distâncias
      const gx = px, gy = py + 196, gw = n ? S - 28 : S - px - 20, cw = gw / 7, all = range(7).map(d => E.dot(E.rope2(q, d, 1), k) / Math.sqrt(dk)), mx = maxAbs(all); put(gy - 28, 'nota para cada distância (igual em qualquer lugar da frase)', { size: 13, weight: 700, fill: TXT });
      all.forEach((v, d) => { const on = d === rp.d, bh = Math.abs(v) / mx * 44, b = el('g', {}, g); box(b, gx + d * cw, gy - 10, cw - 6, 130, { fill: on ? '#FACC1518' : 'transparent', rx: 8 }); box(b, gx + d * cw + cw * 0.2, v >= 0 ? gy + 50 - bh : gy + 50, cw * 0.6 - 6, Math.max(2, bh), { fill: vcol(v, mx), rx: 3 }); tx(b, String(d), gx + (d + 0.5) * cw - 3, gy + 110, { size: 12.5, mono: true, weight: on ? 800 : 500, fill: on ? COL.pos : SOFT }); click(b, () => { rp.d = d; K.sync(); K.draw(); }, `distância ${d}`); }); el('line', { x1: gx, x2: gx + gw, y1: gy + 50, y2: gy + 50, stroke: LINE }, g);
      if (!n) tx(g, rp.a ? `frase empurrada ${rp.a} para a frente: mesma nota` : 'aperte ▶: as setas giram juntas', cx, cy + rad + 24, { size: 13, fill: TIP });
    },
  };

  const nm = { lr: 'alta' };
  const NM = [['pre', 'antes de cada parte (GPT-2)', '#22D3EE'], ['post', 'depois da soma (2017)', '#F59E0B'], ['rms', 'RMSNorm, antes (Llama)', '#A3E635'], ['none', 'sem normalização', '#F87171']];
  B.norma = {
    name: 'Normalização', col: COL.norm, q: 'Onde colocar a normalização? Quatro redes iguais, só isso muda. Veja quem aprende.',
    foot: 'Seis blocos, mesmos dados, mesma largada. Sem normalização, os números crescem de bloco em bloco e o treino pode explodir. RMSNorm só divide pelo tamanho do vetor, sem subtrair a média. É um experimento pequeno: em redes grandes o efeito depende do ajuste.',
    refs: [REF('antes ou depois', '2002.04745'), REF('RMSNorm', '1910.07467')],
    ctl(c) { seg(c, 'passo do treino', [['baixa', 'pequeno'], ['alta', 'grande']], () => nm.lr, v => { nm.lr = v; }); },
    draw(g) {
      const lr = nm.lr === 'alta' ? 0.06 : 0.01, j = job('norma:' + nm.lr, () => { const T = NM.map(([k]) => { const t = N.normRace(k, 120, 12, lr).trainer; return t; }); return { T, steps: T.map(t => () => t) }; });
      const S = K.SW(), n = narrow(), x = n ? 40 : 60, w = S - x - 16, ym = 5, y = legend(g, NM.map(([, s, c]) => [s, c]), x, 18, (w) / 4) + 12, h = 230;
      lines(g, NM.map(([, , c], i) => ({ d: smooth(j.T[i].losses, 8), col: c })), x, y, w, h, { xm: 120, ym, grid: [0, 1, 2, 3, 4, 5] }); tx(g, 'erro ao longo de 120 passos', x + w / 2, y + h + 18, { size: 12, fill: SOFT });
      if (!j.done) { tx(g, `treinando agora: ${Math.round(frac(j) * 100)}%`, S / 2, y + h + 46, { size: 14, weight: 700, fill: TIP }); return; }
      const end = j.T.map(t => t.losses.slice(-10).reduce((a, b) => a + b, 0) / 10), cw = w / (n ? 2 : 4); NM.forEach(([, , c], i) => { const xx = x + (n ? i % 2 : i) * cw, yy = y + h + 38 + (n ? Math.floor(i / 2) * 58 : 0); box(g, xx, yy, cw - 8, 50, { fill: '#0D1430', stroke: c, rx: 10 }); tx(g, 'erro no fim', xx + 12, yy + 26, { anchor: 'start', size: 12, fill: SOFT }); tx(g, end[i] > 20 ? 'explodiu' : fmt(end[i], 2), xx + cw - 20, yy + 26, { anchor: 'end', size: end[i] > 20 ? 14 : 18, mono: true, weight: 800, fill: end[i] > 5 ? BAD : TXT }); });
    },
  };

  const gl = { i: 2 };
  B.portao = {
    name: 'SwiGLU', col: COL.mlp, q: 'Na MLP moderna, cada neurônio ganha um portão, que decide quanto do conteúdo passa.',
    foot: 'Duas contas em paralelo: uma passa pela curva Swish e vira o portão; a outra é o conteúdo. As duas são multiplicadas, número por número. Llama, Qwen e muitos outros usam assim; no código deles, o caminho com a curva se chama gate (portão). Clique numa palavra.',
    refs: [REF('artigo do SwiGLU', '2002.05202')], ctl() {},
    draw(g) {
      const j = job('swiglu', () => { const net = N.variant('swiglu'); return { net, steps: [() => net.trainer] }; }); if (!j.done) { wait(g, j, 'Treinando um modelo com portões (SwiGLU)'); return; }
      const ws = K.words(), S = K.SW(), n = narrow(), i = Math.min(gl.i, ws.length - 1), r = j.net.run(W.S.ids).rec[0], a = N.arr(r.act)[i], q = N.arr(r.gate)[i], h = N.arr(r.h)[i], cw = Math.min(120, (S - 16) / ws.length), D = a.length, y0 = 96, rh = 27, bw = n ? 128 : 230, gap = n ? 34 : 70, x0 = n ? 30 : (S - 3 * bw - 2 * gap) / 2;
      ws.forEach((s, t) => { const b = tok(g, s, S / 2 + (t - (ws.length - 1) / 2) * cw, 8, cw - 8, { on: t === i, col: t === i ? COL.mlp : LINE }); click(b, () => { gl.i = t; K.draw(); }, `ver os neurônios de “${s}”`); });
      [['portão: Swish', a, COL.mlp], ['conteúdo', q, COL.pos], ['passa', h, '#EAF0FF']].forEach(([s, v, c], k) => { const x = x0 + k * (bw + gap), R = maxAbs(v), cx = x + bw / 2; tx(g, s, cx, y0 - 22, { size: 14, weight: 700, fill: c }); el('line', { x1: cx, x2: cx, y1: y0 - 6, y2: y0 + D * rh, stroke: '#3A4670' }, g);
        v.forEach((u, d) => { const w = Math.abs(u) / R * (bw / 2 - 4), y = y0 + d * rh; box(g, u >= 0 ? cx : cx - w, y, Math.max(1.5, w), rh - 7, { rx: 4, fill: vcol(u, R) }); tx(g, fmt(u, 1), u >= 0 ? cx - 6 : cx + 6, y + rh / 2 - 3, { anchor: u >= 0 ? 'end' : 'start', size: 11, mono: true, fill: '#C9D3F5' }); if (!k) tx(g, `n${d + 1}`, x - 4, y + rh / 2 - 3, { anchor: 'end', size: 11, mono: true, fill: SOFT }); });
        if (k < 2) tx(g, k ? '=' : '×', x + bw + gap / 2, y0 + D * rh / 2, { size: 24, weight: 800, fill: SOFT }); });
      const shut = a.map((v, d) => (v > 0.3 && Math.abs(q[d]) < 0.5 ? v : 0)), flip = a.map((v, d) => (v > 0.3 && q[d] < -0.5 ? v : 0)), c = best(shut), e = best(flip); tx(g, flip[e] ? `n${e + 1}: portão aberto (${fmt(a[e], 1)}) e conteúdo negativo, então passa ${fmt(h[e], 1)}` : shut[c] ? `n${c + 1}: portão aberto (${fmt(a[c], 1)}), mas quase sem conteúdo, então passa ${fmt(h[c], 1)}` : 'o que passa é sempre: portão × conteúdo', S / 2, y0 + D * rh + 22, { size: 14, weight: 700, fill: TIP });
    },
  };

  const mo = { i: 2 };
  B.especialistas = {
    name: 'Especialistas', col: COL.mlp, q: 'Em vez de uma MLP enorme, várias menores. Um roteador escolhe quais trabalham em cada palavra.',
    foot: 'É a mistura de especialistas (MoE): o modelo cresce sem que cada palavra custe mais. O Mixtral tem 46,7 bilhões de parâmetros, mas usa 12,9 bilhões por palavra (2 de 8 especialistas). Ninguém define o assunto de cada um: a divisão é aprendida.',
    refs: [REF('Mixtral', '2401.04088')], ctl(c) { btn(c, 'ver em 3D', () => W.push('moe3d'), true); },
    draw(g) {
      const j = job('moe', MK.moe); if (!j.done) { wait(g, j, 'Treinando quatro especialistas e um roteador'); return; }
      const ws = K.words(), S = K.SW(), n = narrow(), i = Math.min(mo.i, ws.length - 1), R = N.arr(j.net.run(W.S.ids).rec[0].R), cw = Math.min(130, (S - 16) / ws.length), X = t => S / 2 + (t - (ws.length - 1) / 2) * cw, EC = ['#22D3EE', '#F59E0B', '#F472B6', '#A3E635'], ew = Math.min(220, (S - 16) / 4), EX = e => S / 2 + (e - 1.5) * ew, y1 = 8, y2 = 178;
      ws.forEach((_, t) => R[t].forEach((v, e) => { if (v > 0.01) arc(g, X(t), y1 + 42, EX(e), y2, t === i ? EC[e] : '#3A4670', 1 + (t === i ? 10 : 4) * v, t === i ? 0.95 : 0.45); }));
      ws.forEach((s, t) => { const b = tok(g, s, X(t), y1, cw - 8, { h: 42, on: t === i, col: t === i ? '#FFFFFF' : LINE }); click(b, () => { mo.i = t; K.draw(); }, `ver quem cuida de “${s}”`); });
      // que palavras do treino cada especialista mais recebe
      if (!j.fav) { const C = E.zeros(4, M.nV()), C0 = new Array(M.nV()).fill(0); M.treino().slice(0, 400).forEach(p => N.arr(j.net.run(p.x).rec[0].R).forEach((r, t) => { C0[p.x[t]]++; r.forEach((v, e) => { C[e][p.x[t]] += v; }); })); j.fav = C.map(r => range(M.nV()).filter(w => C0[w]).sort((a, b) => r[b] / C0[b] - r[a] / C0[a]).slice(0, 3).map(w => V[w])); }
      range(4).forEach(e => { const on = R[i][e] > 0.01; const b = el('g', { opacity: on ? 1 : 0.55 }, g); box(b, EX(e) - ew / 2 + 5, y2, ew - 10, 136, { fill: on ? mix('#0D1430', EC[e], 0.18) : '#0D1430', stroke: on ? EC[e] : LINE, 'stroke-width': on ? 2.5 : 1, rx: 12 }); tx(b, n ? `espec. ${e + 1}` : `especialista ${e + 1}`, EX(e), y2 + 22, { size: 13, weight: 700, fill: EC[e] }); tx(b, on ? pct(R[i][e]) : 'parado', EX(e), y2 + 48, { size: on ? 18 : 13, mono: on, weight: 800, fill: on ? TXT : SOFT }); j.fav[e].forEach((w, r) => tx(b, w, EX(e), y2 + 76 + r * 19, { size: 11.5, mono: true, fill: '#C9D3F5' })); });
      tx(g, 'embaixo: as palavras do treino que cada um mais recebe', S / 2, y2 + 156, { size: 12, fill: SOFT }); tx(g, `“${ws[i]}” usou 2 dos 4 especialistas${n ? '' : ': metade das contas ficou parada'}`, S / 2, y2 + 184, { size: 14, weight: 700, fill: TIP });
    },
  };

  const ec = { g: 8, w: 16 };
  B.economia = {
    name: 'Economia', col: COL.k, q: 'Guardar K e V de cada palavra custa memória. Dois jeitos de gastar menos.',
    foot: 'Grupos (GQA): várias perguntas (Q) dividem o mesmo K e V. Janela: cada palavra só olha as últimas. A conta de memória usa as medidas do Llama 3 8B: 32 camadas, 32 cabeças de 128 números, 8.192 palavras e 2 bytes por número. Ele usa 8 grupos.',
    refs: [REF('GQA', '2305.13245'), REF('Llama 3', '2407.21783')],
    ctl(c) { seg(c, 'grupos de K e V', [[32, '32 (sem dividir)'], [8, '8'], [1, '1 só']], () => ec.g, v => { ec.g = v; }); slider(c, { id: 'ecw', label: 'janela', min: 2, max: 16, step: 1, get: () => ec.w, set: v => { ec.w = v; }, show: v => (v === 16 ? 'tudo' : `${big(v * 512)}`) }); },
    draw(g) {
      const S = K.SW(), n = narrow(), H = 32, cols = 32, x0 = 16, w = n ? S - 32 : S * 0.54, cw = w / cols, y1 = 46, y2 = 150, gs = H / ec.g;
      tx(g, `32 cabeças perguntam (Q)`, x0, 20, { anchor: 'start', size: 13.5, weight: 700, fill: COL.q }); 
      range(H).forEach(h => { const gi = Math.floor(h / gs), gx = x0 + (gi + 0.5) * w / ec.g; el('line', { x1: x0 + (h + 0.5) * cw, y1: y1 + 12, x2: gx, y2, stroke: gi % 2 ? '#F59E0B' : '#B45309', 'stroke-width': 1.3, opacity: 0.8 }, g); });
      range(H).forEach(h => box(g, x0 + h * cw + 1.5, y1 - 6, cw - 3, 20, { fill: COL.q, rx: 3 })); range(ec.g).forEach(q => { const gw = w / ec.g, bw = Math.min(gw - 3, 60); box(g, x0 + (q + 0.5) * gw - bw / 2, y2, bw, 14, { fill: COL.k, rx: 3 }); box(g, x0 + (q + 0.5) * gw - bw / 2, y2 + 17, bw, 14, { fill: COL.v, rx: 3 }); });
      tx(g, `${plural(ec.g, 'par', 'pares')} de K e V para guardar`, x0, y2 + 50, { anchor: 'start', size: 13.5, weight: 700, fill: COL.k });
      const T = 16, mxs = n ? 210 : 210, mx = n ? (S - mxs) / 2 : S - mxs - 60, my = n ? y2 + 96 : 34, c = mxs / T; tx(g, ec.w === 16 ? 'cada palavra olha todas as anteriores' : `cada palavra olha só as ${big(ec.w * 512)} últimas`, mx + mxs / 2, my - 16, { size: 12.5, weight: 700, fill: DEC });
      range(T).forEach(i => range(T).forEach(q => box(g, mx + q * c, my + i * c, c - 1.5, c - 1.5, { rx: 2, fill: q <= i && q > i - ec.w ? DEC : '#111833' })));
      const mem = (gr, win) => 2 * 32 * gr * 128 * win * 512 * 2 / 1e9, m0 = mem(32, 16), m = mem(ec.g, ec.w), yb = n ? my + mxs + 40 : 290;
      tx(g, 'memória do cache, por conversa', 16, yb, { anchor: 'start', size: 13.5, weight: 700, fill: TXT }); bars(g, [['sem economia', 1, '#64748B', fmt(m0, 1) + ' GB'], ['com estes ajustes', m / m0, COL.k, fmt(m, m < 0.1 ? 3 : 2) + ' GB']], 0, yb + 18, S - 20, { lw: 150 * K.F(), plain: true, rw: 74 });
      tx(g, m < m0 ? `${fmt(m0 / m, 1).replace(',0', '')} vezes menos memória` : 'nada economizado ainda', S / 2, yb + 98, { size: 15, weight: 700, fill: TIP });
    },
  };

  /* =====================================================================================
     GRUPO 3 · TREINO A FUNDO
     ===================================================================================== */
  const C = {};
  const bk = { f: 0, k: null, cell: [0, 0], key: null };
  function bkTrace() { const key = bk.f + sizeKey(); if (bk.key !== key || bk.m !== W.S.model) { bk.key = key; bk.m = W.S.model; bk.p = M.trainingPairs(corpus()[bk.f % corpus().length])[0]; bk.t = N.trace(W.S.model, bk.p.x, bk.p.y); bk.cell = null; } return bk.t; }
  C.retro = {
    name: 'Backpropagation', col: COL.grad, q: 'Como cada peso descobre se deve subir ou descer? O erro volta pelo caminho, de trás para a frente.',
    foot: 'Quanto mais vermelho, mais aquele número influenciou o erro. O gradiente de um peso é uma previsão: se eu o aumentar um pouquinho, quanto o erro muda? Clique num peso e o site faz o teste de verdade, com um empurrão de 0,001.',
    ctl(c) { const n = bkTrace().stages.length; if (bk.k == null || bk.k > n) bk.k = n; slider(c, { id: 'bkk', label: 'o erro volta', min: 0, max: n, step: 1, get: () => bk.k, set: v => { bk.k = v; }, show: v => `${v} de ${n}` }); btn(c, 'outra frase', () => { bk.f = (bk.f + 1) % corpus().length; K.draw(); }); },
    play() { const n = bkTrace().stages.length; if (bk.k >= n) bk.k = -1; K.run(900, () => { bk.k++; return bk.k < n; }); },
    draw(g) {
      const t = bkTrace(), S = K.SW(), n = narrow(), Z = t.stages, ns = Z.length, k = bk.k == null ? ns : bk.k, per = n ? Math.ceil(ns / 2) : ns, cw = (S - 16) / per, words = bk.p.x.map(i => V[i]), T = words.length, hh = 120;
      tx(g, `“${words.join(' ')}”: ${T} previsões${n ? '' : ', uma depois de cada palavra'}`, 12, 18, { anchor: 'start', size: 13.5, weight: 700, fill: TXT }); tx(g, `erro médio ${fmt(t.loss, 2)}`, S - 12, 18, { anchor: 'end', size: 15, mono: true, weight: 800, fill: BAD });
      const y0 = 62, rowH = hh + 74;
      Z.forEach((s, q) => { const x = 8 + (q % per) * cw, y = y0 + Math.floor(q / per) * rowH, on = q >= ns - k, G = N.arr({ toArray: () => { const m = []; for (let i = 0; i < s.t.r; i++) m.push(Array.from(s.t.g.subarray(i * s.t.c, (i + 1) * s.t.c))); return m; } }), R = maxAbs(G), D = s.t.c, c1 = (cw - 26) / T, c2 = hh / D, col = s.kind === 'mlp' ? COL.mlp : s.kind === 'attn' ? COL.att : '#C9D3F5';
        tx(g, s.name, x + (cw - 20) / 2, y - 14, { size: Math.min(13, cw / 9), weight: 700, fill: col }); box(g, x - 2, y - 2, cw - 22, hh + 4, { fill: '#0D1430', stroke: on ? BAD : LINE, 'stroke-width': on ? 1.6 : 1, rx: 6 });
        G.forEach((row, i) => row.forEach((v, d) => box(g, x + i * c1, y + d * c2, c1 - 0.6, c2 - (D > 14 ? 0.2 : 0.8), { rx: 1, fill: on ? mix('#1A1B33', BAD, Math.sqrt(Math.abs(v) / R)) : '#141B38' })));
        const nr = Math.sqrt(G.flat().reduce((a, v) => a + v * v, 0)); tx(g, on ? fmt(nr, 2) : '·', x + (cw - 20) / 2, y + hh + 18, { size: 12.5, mono: true, weight: 700, fill: on ? '#FCA5A5' : '#5A6488' });
        if (q % per < per - 1 && q < ns - 1) tx(g, on ? '◂' : '▸', x + cw - 14, y + hh / 2, { size: 15, weight: 800, fill: on ? BAD : SOFT }); });
      const y1 = y0 + Math.ceil(ns / per) * rowH; tx(g, 'cada coluna é uma palavra · embaixo, o tamanho total do sinal', S / 2, y1 - 26, { size: 12, fill: SOFT });
      // um peso de verdade: gradiente previsto × variação medida
      const Wo = t.P.blocks[0].Wo, D = Wo.c, gm = range(Wo.r).map(a => Array.from(Wo.g.subarray(a * D, (a + 1) * D))), R = maxAbs(gm), sz = 168, c = sz / D, mx = 16, my = y1 + 24; if (!bk.cell) { const f = gm.flat().map(Math.abs), b = f.indexOf(Math.max(...f)); bk.cell = [Math.floor(b / D), b % D]; }
      tx(g, 'pesos W_O do bloco 1: clique num', mx, my - 14, { anchor: 'start', size: 13, weight: 700, fill: COL.param });
      gm.forEach((row, a) => row.forEach((v, d) => { const on = bk.cell[0] === a && bk.cell[1] === d, r = box(g, mx + d * c, my + a * c, c - 2, c - 2, { rx: 3, fill: k >= ns - 1 ? mix('#1A1B33', BAD, Math.sqrt(Math.abs(v) / R)) : '#141B38', stroke: on ? '#FFFFFF' : 'none', 'stroke-width': 2 }); click(r, () => { K.stop(); bk.cell = [a, d]; K.draw(); }, `peso da linha ${a + 1}, coluna ${d + 1}`); }));
      const [a, d] = bk.cell, m2 = E.deepClone(W.S.model), eps = 0.001, w0 = m2.blocks[0].Wo[a][d]; m2.blocks[0].Wo[a][d] += eps; const l2 = N.lossOf(m2, [bk.p], W.FLAGS), gv = gm[a][d], me = (l2 - t.loss) / eps, x2 = mx + sz + 22, ww = S - x2 - 12;
      [['peso agora', fmt(w0, 3), TXT], ['gradiente (previsto)', fmt(gv, 3), '#FCA5A5'], ['empurrão de 0,001 (medido)', fmt(me, 3), TIP]].forEach(([s, v, col], r) => { const y = my + r * 42; box(g, x2, y, ww, 36, { fill: '#0D1430', stroke: LINE, rx: 9 }); tx(g, s, x2 + 12, y + 19, { anchor: 'start', size: n ? 11.5 : 13.5, fill: '#C9D3F5' }); tx(g, v, x2 + ww - 12, y + 19, { anchor: 'end', size: n ? 13 : 16, mono: true, weight: 800, fill: col }); });
      para(g, Math.abs(gv) < 0.0005 ? 'Este peso quase não influencia o erro desta frase.' : `Aumentar este peso ${gv > 0 ? 'piora' : 'melhora'} o erro. Então o treino vai ${gv > 0 ? 'diminuí-lo' : 'aumentá-lo'} um pouquinho.`, x2, my + 142, n ? 38 : 90, { size: 13, weight: 600, fill: TIP });
    },
  };

  const LR = [0.003, 0.01, 0.03, 0.1, 0.3], op = { l: 2, s: 'fixa' }, OPT = [['sgd', 'SGD: só desce a ladeira', '#94A3B8'], ['embalo', 'com embalo (momentum)', '#FB923C'], ['adamw', 'AdamW: passo próprio por peso', '#22D3EE']];
  C.otimizador = {
    name: 'Otimizador', col: '#22D3EE', q: 'Passo pequeno demais não chega. Grande demais, explode. Ache o ponto certo.',
    foot: 'Três jeitos de usar o mesmo gradiente, na mesma rede. O aquecimento começa devagar e depois diminui aos poucos: compare com a taxa de 0,3. O AdamW é o que treinou o modelo principal deste site.',
    refs: [REF('Adam', '1412.6980'), REF('AdamW', '1711.05101')],
    ctl(c) { slider(c, { id: 'opl', label: 'taxa de aprendizado', min: 0, max: 4, step: 1, get: () => op.l, set: v => { op.l = v; }, show: v => String(LR[v]).replace('.', ',') }); seg(c, 'agenda', [['fixa', 'fixa'], ['aquece', 'aquece e esfria']], () => op.s, v => { op.s = v; }); },
    draw(g) {
      const j = job(`opt:${op.l}:${op.s}`, () => { const T = OPT.map(([k]) => N.optRace(k, LR[op.l], op.s).trainer); return { T, steps: T.map(t => () => t) }; }), S = K.SW(), n = narrow(), x = n ? 40 : 60, w = S - x - 16, y = legend(g, OPT.map(([, s, c]) => [s, c]), x, 18, w / 3) + 12, h = 220;
      lines(g, OPT.map(([, , c], i) => ({ d: smooth(j.T[i].losses, 5), col: c })), x, y, w, h, { xm: 160, ym: 5, grid: [0, 1, 2, 3, 4, 5] });
      // a agenda da taxa, embaixo
      const y2 = y + h + 40; tx(g, 'taxa ao longo do treino', x, y2 - 14, { anchor: 'start', size: 12, fill: SOFT }); const f = q => (op.s === 'fixa' ? 1 : q < 0.1 ? q / 0.1 : 0.5 * (1 + Math.cos(Math.PI * (q - 0.1) / 0.9))); lines(g, [{ d: range(61).map(i => [i, f(i / 60)]), col: COL.pos, w: 2 }], x, y2, w, 46, { xm: 60, ym: 1.15 });
      const y3 = y2 + 66; if (!j.done) { tx(g, `treinando agora: ${Math.round(frac(j) * 100)}%`, S / 2, y3 + 14, { size: 14, weight: 700, fill: TIP }); return; }
      const cw = w / 3; OPT.forEach(([, , c], i) => { const e = j.T[i].losses.slice(-10).reduce((a, b) => a + b, 0) / 10, bad = !(e < 8); box(g, x + i * cw, y3, cw - 8, 46, { fill: '#0D1430', stroke: c, rx: 10 }); if (!n) tx(g, 'erro no fim', x + i * cw + 12, y3 + 24, { anchor: 'start', size: 12, fill: SOFT }); tx(g, bad ? `explodiu (${big(e)})` : fmt(e, 2), n ? x + (i + 0.5) * cw - 4 : x + (i + 1) * cw - 20, y3 + 24, { anchor: n ? 'middle' : 'end', size: bad ? (n ? 11 : 13) : 17, mono: true, weight: 800, fill: bad || e > 2 ? BAD : TXT }); });
    },
  };

  const gz = { n: 6, d: 0 };
  C.decorar = {
    name: 'Decorar × aprender', col: OK, q: 'O erro do treino caiu. O modelo aprendeu ou só decorou? Teste com frases que ele nunca viu.',
    foot: 'Com poucas frases, a linha verde desce e a amarela sobe: é o overfitting. Mais dados resolvem. O dropout, que desliga números ao acaso no treino, às vezes ajuda, às vezes não: veja aqui. Perplexidade é entre quantas palavras o modelo ainda hesita, em média.',
    refs: [REF('dropout no Transformer original, seção 5.4', '1706.03762')],
    ctl(c) { seg(c, 'frases de treino', [[6, '6'], [30, '30'], [300, '300']], () => gz.n, v => { gz.n = v; }); seg(c, 'dropout', [[0, 'sem'], [0.2, '20%']], () => gz.d, v => { gz.d = v; }); },
    draw(g) {
      const j = job(`gen:${gz.n}:${gz.d}`, () => { const net = N.generalize(gz.n, gz.d); return { net, steps: [() => net.trainer] }; }), S = K.SW(), n = narrow(), x = n ? 40 : 60, w = S - x - 16, y = legend(g, [[`${gz.n} frases do treino`, OK], ['frases que nunca viu', TIP]], x, 18, 260) + 12, h = 250;
      const { X, Y } = lines(g, [{ d: j.net.tr, col: OK, w: 3 }, { d: j.net.val, col: '#FACC15', w: 3 }].filter(s => s.d.length), x, y, w, h, { xm: 200, ym: 5.5, grid: [0, 1, 2, 3, 4, 5] }); tx(g, 'erro ao longo de 200 passos', x + w / 2, y + h + 18, { size: 12, fill: SOFT });
      if (!j.done) { tx(g, `treinando agora: ${Math.round(frac(j) * 100)}%`, S / 2, y + h + 48, { size: 14, weight: 700, fill: TIP }); return; }
      const v = j.net.val, m = v.reduce((a, q) => (q[1] < a[1] ? q : a)), a = j.net.tr[j.net.tr.length - 1][1], b = v[v.length - 1][1], over = b > m[1] * 1.12 && m[0] < 190; if (over) { el('line', { x1: X(m[0]), x2: X(m[0]), y1: y, y2: y + h, stroke: '#FFFFFF', 'stroke-dasharray': '5 5', opacity: 0.7 }, g); el('circle', { cx: X(m[0]), cy: Y(m[1]), r: 6, fill: '#FFFFFF' }, g); tx(g, 'melhor hora de parar', X(m[0]) + 12, y + 18, { anchor: 'start', size: 12.5, weight: 700, fill: TXT }); }
      const y2 = y + h + 42, cw = w / 2; [['perplexidade no treino', a, OK], ['em frases novas', b, '#FACC15']].forEach(([s, e, c], i) => { box(g, x + i * cw, y2, cw - 8, 46, { fill: '#0D1430', stroke: c, rx: 10 }); tx(g, s, x + i * cw + 12, y2 + 24, { anchor: 'start', size: n ? 11 : 13, fill: '#C9D3F5' }); tx(g, fmt(Math.exp(e), 1), x + (i + 1) * cw - 20, y2 + 24, { anchor: 'end', size: n ? 14 : 18, mono: true, weight: 800, fill: TXT }); });
      tx(g, over ? 'decorou: vai bem no que viu e mal no que é novo' : b < a * 1.3 ? 'aprendeu a regra: vai quase igual nos dois' : 'meio a meio: aprendeu algo, mas ainda decora', S / 2, y2 + 72, { size: 14.5, weight: 700, fill: TIP });
    },
  };

  const as = { p: 0, show: null };
  const PH = [['1 · Ler muito', 'pré-treino', 'Só completa texto. Diante de uma pergunta, escreve outra pergunta, porque foi isso que ele leu.'], ['2 · Seguir instruções', 'SFT', 'Vê conversas de exemplo, mas só sobre quatro bichos. Já responde, e erra os outros dois.'], ['3 · Agradar pessoas', 'preferências, DPO', 'Recebe pares de respostas e aprende qual delas as pessoas preferem: a gentil.'], ['4 · Acertar', 'recompensa verificável', 'Tenta várias vezes; um conferidor diz certo ou errado, e só as tentativas certas são reforçadas.']];
  C.assistente = {
    name: 'Virar assistente', col: '#A78BFA', q: 'Como um completador de texto vira um assistente? Em quatro etapas de treino.',
    foot: 'O InstructGPT (2022) fez exemplos, depois um modelo de recompensa e RLHF. O DPO aprende direto dos pares. A recompensa verificável é a base dos modelos que “raciocinam”, como o DeepSeek-R1. A ordem e a mistura variam de modelo para modelo.',
    refs: [REF('InstructGPT', '2203.02155'), REF('DPO', '2305.18290'), REF('DeepSeek-R1', '2501.12948')],
    ctl(c) { slider(c, { id: 'asp', label: 'etapa', min: 0, max: 3, step: 1, get: () => as.p, set: v => { as.p = v; }, show: v => String(v + 1) }); }, play() { const j = J.assistente; if (!j || !j.done) return; if (as.p >= 3) as.p = -1; K.run(2600, () => { as.p++; return as.p < 3; }); },
    draw(g) {
      const j = job('assistente', () => { const net = N.assistant(); return { net, out: [], steps: net.phases, after(i) { this.out[i] = N.FACT.map(f => { const a = net.answer(f, { raw: i === 0 }); return { a: a.filter(w => w !== '<fim>').join(' '), ok: net.right(f, a), kind: a.includes('claro') }; }); } }; });
      const S = K.SW(), n = narrow(), p = Math.max(0, as.p), pw = (S - 16) / (n ? 2 : 4); if (p >= j.out.length) { wait(g, j, `Etapa ${Math.min(4, j.i + 1)} de 4: ${PH[Math.min(3, j.i)][1]}`); return; }
      PH.forEach(([t, s], i) => { const x = 8 + (n ? i % 2 : i) * pw, y = 8 + (n ? Math.floor(i / 2) * 58 : 0), on = i === p, rd = i < j.out.length, b = el('g', { opacity: rd ? 1 : 0.45 }, g); box(b, x, y, pw - 8, 50, { fill: on ? '#A78BFA2E' : '#0D1430', stroke: on ? '#A78BFA' : LINE, 'stroke-width': on ? 2.5 : 1, rx: 10 }); tx(b, t, x + (pw - 8) / 2, y + 18, { size: 13.5, weight: 700, fill: on ? '#FFFFFF' : '#C9D3F5' }); tx(b, rd ? s : 'treinando…', x + (pw - 8) / 2, y + 37, { size: 11.5, fill: SOFT }); if (rd) click(b, () => { K.stop(); as.p = i; K.sync(); K.draw(); }, `ver a etapa ${i + 1}`); });
      let y = (n ? 124 : 66) + 24; y = para(g, PH[p][2], n ? 10 : S / 2, y, n ? 52 : 120, { size: 14, weight: 600, fill: TIP, anchor: n ? 'start' : 'middle' }) + 4;
      const rh = n ? 64 : 40, O = j.out[p]; N.FACT.forEach((f, i) => { const yy = y + i * rh, q = N.ask(f).join(' ').replace(' ?', '?'), o = O[i], novo = i > 3; box(g, 8, yy, S - 16, rh - 6, { fill: '#0D1430', stroke: p && o.ok ? '#14532D' : LINE, rx: 9 }); tx(g, q, 22, yy + 17, { anchor: 'start', size: 13, mono: true, fill: '#C9D3F5' });
        if (novo && !n) tx(g, 'sem exemplo na etapa 2', 392, yy + 17, { anchor: 'end', size: 11, fill: SOFT }); const ax = n ? 22 : 410, ay = n ? yy + 41 : yy + 17; tx(g, '→ ' + (o.a.length > (n ? 38 : 60) ? o.a.slice(0, n ? 38 : 60) + '…' : o.a).replace(/ ([.!?])/g, '$1'), ax, ay, { anchor: 'start', size: n ? 12 : 13.5, mono: true, weight: 700, fill: p === 0 ? '#C9D3F5' : o.ok ? '#BBF7D0' : '#FECACA' }); tx(g, p === 0 ? 'não respondeu' : o.ok ? 'certo' : 'errado', S - 22, yy + 17, { anchor: 'end', size: 12.5, weight: 700, fill: p === 0 ? SOFT : o.ok ? OK : BAD }); });
      const ok = O.filter(o => o.ok).length, kind = O.filter(o => o.kind).length, was = p ? j.out[p - 1].filter(o => o.kind).length : 0; tx(g, p === 0 ? 'leu os fatos, mas não sabe que deve responder' : p === 3 && was > 3 && kind < 3 ? `${ok} de 6 certas, mas deixou de ser gentil: só foi premiado por acertar` : `${ok} de 6 certas${kind ? ` · ${plural(kind, 'resposta gentil', 'respostas gentis')}` : ''}`, S / 2, y + 6 * rh + 16, { size: n ? 12.5 : 15, weight: 700, fill: '#C4B5FD' });
    },
  };

  const lo = { r: 1 };
  C.lora = {
    name: 'LoRA', col: COL.param, q: 'Dá para ensinar algo novo sem mexer nos pesos? Congele tudo e treine só uma correção fina.',
    foot: 'A correção é o produto de duas matrizes estreitas, A × B. Aqui ela ensina fatos trocados: agora o gato bebe água. Em modelos grandes a economia é enorme: no GPT-3, o artigo relata 10.000 vezes menos parâmetros para treinar.',
    refs: [REF('artigo do LoRA', '2106.09685')], ctl(c) { seg(c, 'largura da correção', [[1, '1'], [2, '2'], [4, '4']], () => lo.r, v => { lo.r = v; }); },
    draw(g) {
      const j = job(`lora:${sizeKey()}:${lo.r}`, () => { const net = N.lora(W.S.model, lo.r), ids = M.encode('o gato bebeu').map(t => t.id); return { net, ids, p0: net.probs(ids), steps: [() => net.trainer] }; }); if (!j.done) { wait(g, j, 'Treinando só a correção'); return; }
      const S = K.SW(), n = narrow(), W1 = W.S.model.blocks[0].W1, D = W1.length, F = W1[0].length, ad = j.net.ad[0], a = N.arr(ad.A1), b = N.arr(ad.B1), c = Math.min(n ? 11 : 26, (n ? 200 : 400) / F), ch = Math.min(28, 130 / D), R = maxAbs(W1), x1 = 14, y1 = 62, r = lo.r, cb = Math.max(Math.min(c, 22), 9);
      const mat = (Mx, x, y, w, h, R0, col, op = 1) => { Mx.forEach((row, i) => row.forEach((v, q) => box(g, x + q * w, y + i * h, w - 1, h - 1, { rx: 1.5, fill: vcol(v, R0), opacity: op }))); box(g, x - 3, y - 3, Mx[0].length * w + 5, Mx.length * h + 5, { fill: 'none', stroke: col, rx: 5, 'stroke-width': 1.6 }); };
      tx(g, 'pesos originais', x1, 20, { anchor: 'start', size: 13, weight: 700, fill: SOFT }); tx(g, 'congelados', x1, 40, { anchor: 'start', size: 12, fill: SOFT }); mat(W1, x1, y1, c, ch, R, '#5A6488', 0.55);
      const xp = x1 + F * c + 22, xa = xp + 24, xb = xa + r * cb + 26, cw = Math.min(c, (S - 10 - xb) / F); tx(g, '+', xp, y1 + D * ch / 2, { size: 24, weight: 800, fill: TXT }); tx(g, 'correção: A × B', xa, 20, { anchor: 'start', size: 13, weight: 700, fill: COL.param }); tx(g, 'só isto treina', xa, 40, { anchor: 'start', size: 12, fill: SOFT }); mat(a, xa, y1, cb, ch, maxAbs(a), COL.param); tx(g, '×', xa + r * cb + 12, y1 + D * ch / 2, { size: 15, weight: 800, fill: TXT }); mat(b, xb, y1, cw, ch, maxAbs(b), COL.param);
      const tot = W.nParams(), y2 = y1 + D * ch + 42; bars(g, [['modelo inteiro', 1, '#5A6488', big(tot)], ['correção', j.net.n / tot, COL.param, big(j.net.n)]], 0, y2, S - 10, { lw: 116 * K.F(), plain: true, rw: 64 }); tx(g, 'números para treinar', S / 2, y2 + 74, { size: 12, fill: SOFT });
      const y3 = y2 + 116, p1 = j.net.probs(j.ids), hw = n ? S : S / 2 - 10; [['antes', j.p0, '#64748B'], ['com a correção', p1, OK]].forEach(([s, p, col], i) => { const x = n ? 0 : i * (S / 2 + 10), y = y3 + (n ? i * 130 : 0); tx(g, `“o gato bebeu…” ${s}`, x + 14, y, { anchor: 'start', size: 14, weight: 700, fill: i ? OK : '#C9D3F5' }); bars(g, topRows(p, 3, col), x, y + 18, hw - 10, { rh: 30 }); });
    },
  };

  /* =====================================================================================
     GRUPO 4 · USO E ESCALA
     ===================================================================================== */
  const D = {};
  const end = () => M.ID['.'], START = ['o', 'a menina', 'o gato', 'o menino', 'a'];
  const bm = { k: 2, s: 0 };
  D.feixe = {
    name: 'Busca em feixe', col: '#34D399', q: 'Pegar sempre a mais provável dá a melhor frase? Nem sempre. O feixe segue vários caminhos ao mesmo tempo.',
    foot: 'Em cada passo só os melhores caminhos sobrevivem, comparados pela chance da frase inteira. Foi usado no tradutor de 2017, com 4 caminhos. Para conversar, os modelos de hoje costumam sortear, porque o texto fica menos repetitivo.',
    refs: [REF('Transformer original, seção 6.1', '1706.03762')],
    ctl(c) { slider(c, { id: 'bmk', label: 'caminhos', min: 1, max: 4, step: 1, get: () => bm.k, set: v => { bm.k = v; }, show: v => String(v) }); btn(c, 'outro começo', () => { bm.s = (bm.s + 1) % START.length; K.draw(); }); },
    draw(g) {
      const ids = M.encode(START[bm.s]).map(t => t.id), r = N.beam(W.S.model, ids, bm.k, W.FLAGS, end()), gr = N.beam(W.S.model, ids, 1, W.FLAGS, end()), S = K.SW(), L = r.levels, cw = (S - 12) / L.length, rh = narrow() ? 32 : 30, win = new Set(); for (let b = r.best; b; b = b.parent) win.add(b.id);
      const mx = Math.max(...L.map(l => Math.min(9, l.length))), pos = {}; L.forEach((l, x) => l.slice(0, 9).forEach((b, i) => { const m = Math.min(9, l.length); pos[b.id] = [6 + (x + 0.5) * cw, 30 + (mx * rh) / 2 + (i - (m - 1) / 2) * rh]; }));
      L.forEach((l, x) => { if (x) l.slice(0, 9).forEach(b => { const p = pos[b.parent.id], q = pos[b.id]; if (!p) return; el('path', { d: `M ${p[0] + cw * 0.42} ${p[1]} C ${p[0] + cw * 0.5} ${p[1]}, ${q[0] - cw * 0.5} ${q[1]}, ${q[0] - cw * 0.42} ${q[1]}`, stroke: win.has(b.id) ? OK : b.keep ? '#5A6488' : '#222C52', 'stroke-width': win.has(b.id) ? 4 : 1.5, fill: 'none' }, g); }); });
      L.forEach((l, x) => l.slice(0, 9).forEach(b => { const [cx, cy] = pos[b.id], w = win.has(b.id), s = x ? (b.carry ? 'fim' : V[b.w]) : START[bm.s], t = el('g', { opacity: b.keep ? 1 : 0.5 }, g); box(t, cx - cw * 0.42, cy - 12, cw * 0.84, 24, { fill: w ? '#14532D' : '#0D1430', stroke: w ? OK : b.keep ? '#5A6488' : LINE, rx: 7 }); const p = x && !b.carry && cw > 110 ? pct(b.p) : ''; tx(t, s, p ? cx - cw * 0.42 + 9 : cx, cy + 1, { anchor: p ? 'start' : 'middle', mono: true, weight: 700, size: fit(s, p ? cw * 0.55 : cw * 0.84, 12.5), fill: b.carry ? SOFT : TXT }); if (p) tx(t, p, cx + cw * 0.42 - 8, cy + 1, { anchor: 'end', mono: true, size: 11, fill: '#C9D3F5' }); }));
      const y = 30 + mx * rh + 30, say = b => b.ids.map(i => V[i]).join(' ').replace(' .', '.'), a = Math.exp(gr.best.lp), b = Math.exp(r.best.lp); [['um caminho só', gr.best, a, '#64748B'], [`feixe de ${bm.k}`, r.best, b, OK]].forEach(([s, q, p, c], i) => { const yy = y + i * 46; box(g, 8, yy, S - 16, 40, { fill: '#0D1430', stroke: c, rx: 10 }); if (!narrow()) tx(g, s, 24, yy + 21, { anchor: 'start', size: 13, weight: 700, fill: c === OK ? OK : '#C9D3F5' }); tx(g, say(q), narrow() ? 20 : 170, yy + 21, { anchor: 'start', size: narrow() ? 12 : 14, mono: true, weight: 700, fill: TXT }); tx(g, `chance da frase ${fmt(p * 100, 1)}%`, S - 22, yy + 21, { anchor: 'end', size: narrow() ? 11 : 13, mono: true, fill: TIP }); });
      tx(g, bm.k === 1 ? 'aumente o número de caminhos' : b > a * 1.0001 ? `o feixe achou uma frase melhor: de ${fmt(a * 100, 1)}% para ${fmt(b * 100, 1)}%` : 'aqui os dois chegaram à mesma frase: troque o começo', S / 2, y + 110, { size: 14.5, weight: 700, fill: TIP });
    },
  };

  const sd = { k: 3, s: 2 };
  D.rascunho = {
    name: 'Rascunho', col: '#FACC15', q: 'Um modelo barato rascunha várias palavras, e o grande confere todas de uma vez.',
    foot: 'É a decodificação especulativa. O texto final é idêntico ao do modelo grande sozinho; só o tempo muda. O artigo mediu de 2 a 3 vezes mais rápido no T5-XXL. Aqui o rascunho vem de uma tabela que conta qual palavra costuma seguir qual.',
    refs: [REF('decodificação especulativa', '2211.17192')],
    ctl(c) { slider(c, { id: 'sdk', label: 'palavras por rascunho', min: 1, max: 4, step: 1, get: () => sd.k, set: v => { sd.k = v; }, show: v => String(v) }); btn(c, 'outro começo', () => { sd.s = (sd.s + 1) % START.length; K.draw(); }); },
    draw(g) {
      const ids = M.encode(START[sd.s]).map(t => t.id), r = N.speculate(W.S.model, ids, N.bigram(M.treino(), M.nV()), sd.k, W.FLAGS, end()), S = K.SW(), n = narrow(), x0 = n ? 8 : 190, cw = Math.min(150, (S - x0 - 8) / 5); let y = 14;
      tx(g, 'começo', n ? 10 : x0 - 16, y + 18, { anchor: n ? 'start' : 'end', size: 13, fill: SOFT }); tok(g, START[sd.s], x0 + (n ? 80 : 0) + cw / 2, y, cw - 6, { h: 36 }); y += 54;
      r.rounds.forEach((q, i) => { if (n) { tx(g, `conferência ${i + 1}`, 10, y + 8, { anchor: 'start', size: 12.5, weight: 700, fill: TXT }); y += 22; } else tx(g, `conferência ${i + 1}`, x0 - 16, y + 20, { anchor: 'end', size: 13.5, weight: 700, fill: TXT });
        q.draft.forEach((w, d) => { const ok = d < q.ok; tok(g, V[w], x0 + (d + 0.5) * cw, y, cw - 6, { h: 40, col: ok ? OK : BAD, fill: ok ? '#14532D' : '#4C1D24', op: d > q.ok ? 0.45 : 1 }); tx(g, ok ? 'aceita' : d === q.ok ? 'recusada' : 'descartada', x0 + (d + 0.5) * cw, y + 52, { size: 11, fill: ok ? '#BBF7D0' : '#FECACA' }); });
        if (q.fix != null) { tok(g, V[q.fix], x0 + (q.draft.length + 0.5) * cw, y, cw - 6, { h: 40, col: '#FACC15', on: true, fill: '#3B2A05' }); tx(g, 'do modelo', x0 + (q.draft.length + 0.5) * cw, y + 52, { size: 11, fill: TIP }); } y += 74; });
      const made = r.seq.length - ids.length, tot = r.rounds.length; tx(g, `texto final: ${r.seq.map(i => V[i]).join(' ').replace(' .', '.')}`, S / 2, y + 12, { size: 14.5, mono: true, weight: 700, fill: TXT }); y += 36;
      tx(g, 'vezes que o modelo grande precisou rodar', 14, y + 6, { anchor: 'start', size: 12.5, weight: 700, fill: SOFT }); bars(g, [['sem rascunho', 1, '#64748B', String(made)], ['com rascunho', tot / made, '#FACC15', String(tot)]], 0, y + 24, S - 10, { lw: 118 * K.F(), plain: true });
      tx(g, tot < made ? `${plural(made, 'palavra', 'palavras')} em ${plural(tot, 'rodada', 'rodadas')}` : 'o rascunho errou tudo: nada ganho desta vez', S / 2, y + 102, { size: 14.5, weight: 700, fill: TIP });
    },
  };

  const qt = { b: 5, key: null };
  D.quantizacao = {
    name: 'Quantização', col: '#FB923C', q: 'Quantos bits cada peso precisa? Menos bits, modelo menor, até o ponto em que ele quebra.',
    foot: 'Cada peso é arredondado para o degrau mais próximo. Com 4 bits há só 15 degraus. Os modelos grandes aguentam melhor que este e usam truques, como uma escala por grupo de pesos; por isso rodam em celulares com 4 bits.',
    refs: [REF('GPTQ, 3 a 4 bits', '2210.17323')], ctl(c) { slider(c, { id: 'qtb', label: 'bits por peso', min: 2, max: 8, step: 1, get: () => qt.b, set: v => { qt.b = v; }, show: v => String(v) }); }, play() { if (qt.b <= 2) qt.b = 9; K.run(900, () => { qt.b--; return qt.b > 2; }); },
    draw(g) {
      const mo0 = W.S.model; if (qt.m !== mo0) { qt.m = mo0; const P = M.trainingPairs(M.corpus().join('\n')); qt.full = N.lossOf(mo0, P, W.FLAGS); qt.loss = {}; range(7).forEach(i => { qt.loss[i + 2] = N.lossOf(N.quantize(mo0, i + 2), P, W.FLAGS); }); }
      const S = K.SW(), n = narrow(), b = Math.min(8, Math.max(2, qt.b)), w = mo0.blocks[0].W1.flat(), { s, q } = N.quantMatrix(mo0.blocks[0].W1, b), R = maxAbs(w) * 1.06, x = 20, W0 = S - 40, X = v => x + (v + R) / (2 * R) * W0, y1 = 70, y2 = 158, some = w.slice().sort((a, c) => a - c).filter((_, i, a) => i % Math.ceil(a.length / 60) === 0);
      tx(g, 'pesos da primeira MLP, como foram aprendidos', x, 20, { anchor: 'start', size: 13, weight: 700, fill: COL.param }); tx(g, `os mesmos pesos com ${b} bits: ${2 * q + 1} degraus`, x, y2 + 44, { anchor: 'start', size: 13, weight: 700, fill: '#FB923C' });
      range(2 * q + 1).forEach(k => { const v = (k - q) * s; el('line', { x1: X(v), x2: X(v), y1: y2 - 14, y2: y2 + 14, stroke: '#FB923C', 'stroke-width': b > 6 ? 0.5 : 2, opacity: b > 6 ? 0.5 : 0.9 }, g); }); [y1, y2].forEach(y => el('line', { x1: x, x2: x + W0, y1: y, y2: y, stroke: LINE }, g));
      some.forEach(v => { const r = Math.round(v / s) * s; el('line', { x1: X(v), y1, x2: X(r), y2, stroke: v >= 0 ? '#F97316' : '#3B82F6', 'stroke-width': 1.2, opacity: 0.45 }, g); el('circle', { cx: X(v), cy: y1, r: 4.5, fill: v >= 0 ? '#F97316' : '#3B82F6' }, g); el('circle', { cx: X(r), cy: y2, r: 5.5, fill: '#EAF0FF' }, g); });
      const y3 = y2 + 92, hw = n ? S : S * 0.6, ks = range(7).map(i => i + 2), cw = (hw - 40) / 8, mx = 6, hh = 120; tx(g, 'erro do modelo com cada número de bits', 20, y3 - 14, { anchor: 'start', size: 13, weight: 700, fill: TXT });
      ks.concat(32).forEach((k, i) => { const v = k === 32 ? qt.full : qt.loss[k], h = Math.min(1, v / mx) * (hh - 26), on = k === b, bb = el('g', {}, g), xx = 20 + i * cw; box(bb, xx, y3, cw - 6, hh + 26, { fill: on ? '#FB923C22' : 'transparent', rx: 7 }); box(bb, xx + cw * 0.2, y3 + hh - h, cw * 0.6 - 6, Math.max(2, h), { fill: v > qt.full * 1.5 ? BAD : OK, rx: 4 }); tx(bb, fmt(v, v > 9.95 ? 0 : 1), xx + cw / 2 - 3, y3 + hh - h - 10, { size: 11.5, mono: true, fill: TXT }); tx(bb, k === 32 ? 'cheio' : String(k), xx + cw / 2 - 3, y3 + hh + 13, { size: 12, mono: k !== 32, weight: on ? 800 : 500, fill: on ? '#FB923C' : SOFT }); if (k < 32) click(bb, () => { K.stop(); qt.b = k; K.sync(); K.draw(); }, `usar ${k} bits`); });
      const x4 = n ? 0 : hw + 10, y4 = n ? y3 + hh + 62 : y3 + 6, ids = M.encode('o gato bebeu').map(t => t.id); tx(g, `“o gato bebeu…” com ${b} bits`, x4 + 14, y4, { anchor: 'start', size: 13, weight: 700, fill: TXT }); bars(g, topRows(E.forward(N.quantize(mo0, b), ids, W.FLAGS).probs[2], 3, '#FB923C'), x4, y4 + 20, S - x4 - 10, { rh: 30 });
      tx(g, `${fmt(32 / b, 1).replace(',0', '')} vezes menor que com 32 bits${qt.loss[b] > qt.full * 4 ? ', mas quebrou' : qt.loss[b] > qt.full * 1.3 ? ', mas já erra mais' : ', e quase tão bom'}`, n ? S / 2 : x4 + 14, y4 + 128, { anchor: n ? 'middle' : 'start', size: 13.5, weight: 700, fill: TIP });
    },
  };

  const lw = { c: 0.6 };
  const PT = [['GPT-3', 175e9, 300e9, '#F472B6'], ['Gopher', 280e9, 300e9, '#A78BFA'], ['Chinchilla', 70e9, 1.4e12, '#4ADE80'], ['Llama 3 8B', 8e9, 15e12, '#22D3EE']];
  const short = v => (v >= 1e12 ? `${fmt(v / 1e12, v < 1e13 ? 1 : 0)} tri` : v >= 1e9 ? `${fmt(v / 1e9, v < 1e10 ? 1 : 0)} bi` : `${fmt(v / 1e6, 0)} mi`).replace('.', ',');
  D.leis = {
    name: 'Leis de escala', col: '#FB923C', q: 'Com o mesmo orçamento de contas: modelo maior ou mais texto? Existe um equilíbrio.',
    foot: 'O artigo do Chinchilla (2022) mostrou que os modelos da época eram grandes demais para o texto que leram: o ideal era crescer os dois juntos, perto de 20 tokens por parâmetro. Hoje muitos treinam bem além disso, para ter um modelo pequeno e barato de usar. Custo ≈ 6 × parâmetros × tokens.',
    refs: [REF('Chinchilla', '2203.15556'), REF('Llama 3', '2407.21783')], ctl(c) { slider(c, { id: 'lwc', label: 'orçamento de contas', min: 0, max: 1, step: 0.01, get: () => lw.c, set: v => { lw.c = v; }, show: () => '' }); },
    draw(g) {
      const S = K.SW(), n = narrow(), x = n ? 58 : 84, y = 16, w = n ? S - x - 14 : 610, h = n ? 330 : 350, lx = v => x + (Math.log10(v) - 8) / 4 * w, ly = v => y + h - (Math.log10(v) - 10) / 4 * h, fl = 10 ** (20.8 + lw.c * 4.2), o = N.chinchilla(fl); box(g, x, y, w, h, { fill: '#0B1124', stroke: '#1A2347', rx: 8 });
      [[1e8, '100 mi'], [1e9, '1 bi'], [1e10, '10 bi'], [1e11, '100 bi'], [1e12, '1 tri']].forEach(([v, s], i) => { el('line', { x1: lx(v), x2: lx(v), y1: y, y2: y + h, stroke: '#1A2347' }, g); tx(g, s, lx(v), y + h + 16, { size: 11, fill: SOFT, anchor: i === 4 ? 'end' : 'middle' }); }); [[1e10, '10 bi'], [1e11, '100 bi'], [1e12, '1 tri'], [1e13, '10 tri'], [1e14, '100 tri']].forEach(([v, s]) => { el('line', { x1: x, x2: x + w, y1: ly(v), y2: ly(v), stroke: '#1A2347' }, g); tx(g, s, x - 7, ly(v), { anchor: 'end', size: 11, fill: SOFT }); });
      tx(g, 'parâmetros do modelo →', x + w / 2, y + h + 36, { size: 12, weight: 700, fill: '#C9D3F5' }); tx(g, 'tokens lidos ↑', x + w - 10, y + 18, { anchor: 'end', size: 12, weight: 700, fill: '#C9D3F5' });
      const inside = f => range(81).map(i => 10 ** (8 + i / 20)).filter(v => f(v) >= 1e10 && f(v) <= 1e14).map((v, i) => `${i ? 'L' : 'M'} ${lx(v)} ${ly(f(v))}`).join(' '); // só o trecho dentro do quadro
      el('path', { d: inside(v => 20 * v), stroke: '#FB923C', 'stroke-width': 4, opacity: 0.8, fill: 'none' }, g); el('path', { d: inside(v => fl / 6 / v), stroke: '#FFFFFF', 'stroke-width': 2, 'stroke-dasharray': '7 6', fill: 'none' }, g);
      PT.forEach(([s, p, t, c]) => { el('circle', { cx: lx(p), cy: ly(t), r: 7, fill: c }, g); const left = s === 'GPT-3'; tx(g, s, lx(p) + (left ? -12 : 12), ly(t) + (s === 'Gopher' ? 14 : s === 'GPT-3' ? 16 : 0), { anchor: left ? 'end' : 'start', size: 12.5, weight: 700, fill: c }); }); el('circle', { cx: lx(o.N), cy: ly(o.D), r: 9, fill: '#FFFFFF', stroke: '#FB923C', 'stroke-width': 3 }, g);
      const px = n ? 14 : x + w + 30, py = n ? y + h + 66 : 34, pw = S - px - 14; legend0(g, px, py); box(g, px, py + 58, pw, 92, { fill: '#0D1430', stroke: '#FB923C', rx: 12 }); tx(g, 'melhor uso deste orçamento', px + 14, py + 78, { anchor: 'start', size: 12.5, fill: SOFT }); tx(g, `${short(o.N)} de parâmetros`, px + 14, py + 104, { anchor: 'start', size: 16, weight: 800, fill: TXT }); tx(g, `${short(o.D)} de tokens`, px + 14, py + 130, { anchor: 'start', size: 16, weight: 800, fill: TXT });
      tx(g, 'tokens por parâmetro', px, py + 180, { anchor: 'start', size: 12.5, weight: 700, fill: SOFT }); PT.forEach(([s, p, t, c], i) => { tx(g, s, px, py + 206 + i * 25, { anchor: 'start', size: 13, fill: c, weight: 700 }); tx(g, (t / p < 10 ? fmt(t / p, 1) : big(t / p)), px + pw, py + 206 + i * 25, { anchor: 'end', size: 14, mono: true, weight: 800, fill: TXT }); });
    },
  };
  function legend0(g, x, y) { [['equilíbrio: 20 tokens por parâmetro', '#FB923C', null, 4], ['mesmo orçamento de contas', '#FFFFFF', '6 5', 2]].forEach(([s, c, d, w], i) => { el('line', { x1: x, x2: x + 26, y1: y + i * 26, y2: y + i * 26, stroke: c, 'stroke-width': w, 'stroke-dasharray': d || 'none' }, g); tx(g, s, x + 34, y + i * 26 + 1, { anchor: 'start', size: 13, fill: TXT }); }); }

  const ind = { p: [0, 3, 6], i: null };
  D.inducao = {
    name: 'Aprender no contexto', col: DEC, q: 'Como um modelo repete um padrão que nunca viu no treino? Procurando no próprio texto.',
    foot: 'São as cabeças de indução: “da última vez que isto apareceu, o que veio depois?”. Elas precisam de pelo menos duas camadas. O artigo da Anthropic liga essas cabeças à capacidade de aprender com exemplos dados na conversa. Clique nos símbolos do padrão para mudá-lo.',
    refs: [['cabeças de indução', 'https://transformer-circuits.pub/2022/in-context-learning-and-induction-heads/index.html']],
    ctl(c) { seg(c, 'tamanho do padrão', [[3, '3'], [4, '4'], [5, '5']], () => ind.p.length, v => { while (ind.p.length < v) ind.p.push(range(8).find(s => !ind.p.includes(s))); ind.p.length = v; ind.i = null; }); btn(c, 'sortear padrão', () => { const b = range(8).map(s => [Math.random(), s]).sort((a, q) => a[0] - q[0]).map(q => q[1]); ind.p = b.slice(0, ind.p.length); K.draw(); }, true); },
    play() { if (ind.i == null || ind.i >= 11) ind.i = -1; K.run(900, () => { ind.i++; return ind.i < 11; }); },
    draw(g) {
      const j = job('inducao', () => { const net = N.induction(); return { net, steps: [() => net.trainer] }; }); if (!j.done) { wait(g, j, 'Treinando duas camadas de atenção em padrões sorteados'); return; }
      const S = K.SW(), n = narrow(), p = ind.p, T = 12, s = range(T + 1).map(i => p[i % p.length]), r = j.net.look(s.slice(0, T)), i = ind.i == null || ind.i < 0 ? T - 1 : ind.i, cw = (S - 16) / (T + 1), X = q => 8 + (q + 0.5) * cw, SY = N.SYM, SC = q => W.tokColor(q);
      // a cabeça da segunda camada que mais procura "o que veio depois"
      const want = A0 => range(T - p.length).reduce((a, q) => a + range(T).filter(t => t <= q + p.length && (t - (q + 1)) % p.length === 0).reduce((b, t) => b + A0[q + p.length][t], 0), 0), hd = r.A[1].slice().sort((a, b) => want(b) - want(a))[0], a = hd[i];
      tx(g, 'padrão', 12, 28, { anchor: 'start', size: 13, weight: 700, fill: TXT }); p.forEach((q, t) => { const b = tok(g, SY[q], 110 + t * 54, 8, 48, { h: 42, col: SC(q), tcol: SC(q), size: 22 }); click(b, () => { let z = q; do z = (z + 1) % 8; while (p.includes(z)); p[t] = z; K.draw(); }, `trocar o símbolo ${t + 1} do padrão`); });
      const y = 176; a.forEach((v, q) => { if (v > 0.03) arc(g, X(q), y, X(i), y, DEC, 1 + 9 * v, 0.3 + 0.7 * v, 24 + 9 * Math.abs(i - q)); });
      s.forEach((q, t) => { const last = t === T, on = t === i, ok = t && N.argmax(r.probs[t - 1]) === q; const b = tok(g, last ? '?' : SY[q], X(t), y, cw - 5, { h: 46, col: on ? '#FFFFFF' : a[t] > 0.2 ? DEC : SC(q), on: on || a[t] > 0.2, tcol: last ? TIP : SC(q), size: 22, fill: a[t] > 0.05 ? mix('#0D1430', DEC, a[t] * 0.6) : '#0D1430' }); if (!last) click(b, () => { K.stop(); ind.i = t; K.draw(); }, `posição ${t + 1}`); if (t) { const v = r.probs[t - 1][q]; box(g, X(t) - cw * 0.3, y + 62 + 70 * (1 - v), cw * 0.6, Math.max(2, 70 * v), { fill: ok ? OK : BAD, rx: 3 }); if (!n || t % 2 === 0) tx(g, pct(v), X(t), y + 146, { size: 11, mono: true, fill: SOFT }); } });
      box(g, 8, y - 6, p.length * cw, 58, { fill: 'none', stroke: '#8A94B8', 'stroke-dasharray': '5 5', rx: 10 }); tx(g, 'chance que ele deu para o símbolo certo, antes de ver', S / 2, y + 168, { size: 12.5, fill: SOFT });
      const first = i < p.length - 1 || i === p.length - 1, bt = N.argmax(r.probs[i]); tx(g, first && i < p.length - 1 ? 'primeira volta (tracejado): nada para copiar ainda, só chute' : i === p.length - 1 ? 'fim da primeira volta: ainda não viu nada se repetir' : `“${SY[s[i]]}” já apareceu; depois dele veio “${SY[s[i + 1 - p.length]]}”. Aposta: “${SY[bt]}” (${pct(r.probs[i][bt])})`, S / 2, y + 196, { size: n ? 12.5 : 15, weight: 700, fill: TIP });
    },
  };

  K.seg = seg; // o grupo “No paper” (paper.js) usa o mesmo botão de escolha
  Object.assign(K, { choose, bars, lines, smooth, legend, para, arc, tok, fmt, big }); // as bancadas dos outros modelos usam as mesmas peças
  W.tipo3d = { cena, net: k => J[k].net, info: k => J[k], be, beS, vi, ENC, DEC, pct };
  K.add('Outros Transformers', 'arquiteturas', '#C4B5FD', A);
  K.add('Peças modernas', 'pecas', COL.pos, B);
  K.add('Treino a fundo', 'treino', COL.grad, C);
  K.add('Uso e escala', 'uso', '#FB923C', D);
  // de cada camada do site principal para o tema que a continua
  W.ALEM = { lookup: 'imagem', posicao: 'rope', norm: 'norma', attn: 'economia', mix: 'tradutor', mlp: 'especialistas', logits: 'feixe', residual: 'retro' };
})();
