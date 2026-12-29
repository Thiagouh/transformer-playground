/* Transformer 3D — Laboratório: bancadas 2D para mexer no modelo e ver o que muda.
   Cada bancada pega a melhor ideia didática de um visualizador conhecido e refaz com o modelo treinado aqui:
   tokens (LLM-MRI) · todas as cabeças (BertViz) · lente (LM Transparency Tool) · sorteio (Transformer Explainer)
   · cache · previsto × certo (AnimatedLLM) · escala (LLM Visualization). */
(function () {
  'use strict';
  const { E, M, $ } = W, fmt = W.fmt, COL = W.COL, V = M.VOCAB;
  const { el, vcol, mix, maxAbs, pct, range, esc } = W.svg;
  const SRC = {
    mri: ['LLM-MRI', 'https://github.com/VPanjeta/LLM-MRI'], bert: ['BertViz', 'https://github.com/jessevig/bertviz'],
    lmtt: ['LM Transparency Tool', 'https://arxiv.org/abs/2404.07004'], polo: ['Transformer Explainer', 'https://poloclub.github.io/transformer-explainer/'],
    anim: ['AnimatedLLM', 'https://arxiv.org/abs/2601.04213'], bby: ['LLM Visualization', 'https://bbycroft.net/llm'],
  };
  let tab = 'tokens', SW = 1100, F = 1, timer = null, anim = null;
  let forca = null; // a história dos modelos desenha com as mesmas peças, fora da página do Laboratório: ela diz se a folha é a estreita
  const narrow = () => forca != null ? forca : innerWidth <= 760 || (/avancado$/.test(set) && innerWidth <= 900 && innerHeight > innerWidth);
  const tx = (g, s, x, y, o = {}) => W.svg.tx(g, s, x, y, Object.assign({}, o, { size: (o.size || 13) * F }));
  const box = (g, x, y, w, h, o = {}) => el('rect', Object.assign({ x, y, width: Math.max(0, w), height: Math.max(0, h), rx: o.rx == null ? 6 : o.rx }, o), g);
  const click = (g, f, tip) => { W.press(g, tip || g.textContent, f); if (tip) el('title', {}, g).textContent = tip; return g; };
  const stop = () => { clearInterval(timer); timer = null; cancelAnimationFrame(anim); anim = null; const b = $('#labplay'); if (b) W.playIcon(b, false); };
  const words = () => W.S.words, last = () => W.S.tr.T - 1;
  const best = p => p.reduce((b, v, j) => (v > p[b] ? j : b), 0);
  const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;

  const T = {};
  // a mesma página serve a dois modos: o Laboratório (estas sete bancadas) e o Avançado (avancado.js), que tem grupos
  const SETS = { lab: { T, tab: 'tokens', name: 'Bancadas do Laboratório' }, avancado: { T: {}, tab: 'familia', groups: [], name: 'Temas do Avançado' } };
  let set = 'lab'; const cur = () => SETS[set].T;

  /* ===== 1. TOKENS: BPE treinado nas frases daqui ===== */
  const PIECE = ['#22D3EE', '#F59E0B', '#34D399', '#F472B6', '#A78BFA', '#FB923C', '#60A5FA', '#FACC15'];
  const bp = { k: 0, text: 'o gatinho bebeu leite', all: null };
  const bpe = () => bp.all || (bp.all = E.trainBPE(M.corpus('mini').join('\n'), 48));
  T.tokens = {
    name: 'Tokens', col: '#60A5FA', src: 'mri',
    q: 'Como cortar um texto em pedaços? Juntando, de novo e de novo, o par que mais aparece.',
    foot: 'Este modelo usa uma palavra inteira por token. O GPT-2 usa este método (BPE), com 50.257 pedaços: por isso ele aceita qualquer palavra, até “gatinho”.',
    ctl(c) {
      c.innerHTML = `<label class="labin">texto <input id="bpt" value="${esc(bp.text)}" maxlength="40" spellcheck="false"></label>`;
      slider(c, { id: 'bpk', label: 'fusões', min: 0, max: bpe().merges.length, step: 1, get: () => bp.k, set: v => { bp.k = v; }, show: v => String(v) });
      c.querySelector('#bpt').oninput = e => { bp.text = e.target.value; draw(); };
    },
    play() { if (bp.k >= bpe().merges.length) bp.k = 0; run(520, () => { bp.k++; return bp.k < bpe().merges.length; }); },
    draw(g) {
      const all = bpe(), used = { merges: all.merges.slice(0, bp.k) }, pieces = E.encodeBPE(bp.text, used), lastM = all.merges[bp.k - 1], next = all.merges[bp.k];
      const chars = pieces.join('').length, fs = 22, cw = fs * 0.62 * F;
      let x = 20, y = 46;
      pieces.forEach(p => { const w = p.length * cw + 18, start = p[0] === '▁'; if (start && x > 20) x += 12; if (x + w > SW - 20) { x = 20; y += 58; }
        const col = PIECE[[...p].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) % PIECE.length], hot = lastM && p === lastM.out;
        const b = el('g', {}, g); box(b, x, y, w, 42, { fill: col + '2E', stroke: hot ? '#FFFFFF' : col, 'stroke-width': hot ? 2.5 : 1.2, rx: 9 });
        tx(b, p, x + w / 2, y + 22, { size: fs, mono: true, weight: 600, fill: '#EAF0FF' }); x += w + 4; });
      tx(g, `${plural(chars, 'letra', 'letras')} → ${plural(pieces.length, 'token', 'tokens')}`, 20, 22, { anchor: 'start', size: 15, weight: 700, fill: '#60A5FA' });
      tx(g, `vocabulário: ${all.base.length + bp.k} pedaços`, SW - 20, 22, { anchor: 'end', size: 14, fill: '#A5B4D6' });
      // regras aprendidas, na ordem em que foram criadas
      const y0 = y + 78, cols = narrow() ? 3 : 6, w = (SW - 40) / cols, h = 30 * F;
      tx(g, next ? `próxima fusão: “${next.a}” + “${next.b}”${narrow() ? '' : ', o par mais comum agora'} (${next.count} vezes)` : 'todas as fusões aplicadas', 20, y0, { anchor: 'start', size: 14, weight: 600, fill: '#FDE68A' });
      all.merges.forEach((m, n) => { const cx = 20 + (n % cols) * w, cy = y0 + 20 + Math.floor(n / cols) * h, on = n < bp.k, nx = n === bp.k, b = el('g', {}, g);
        box(b, cx, cy, w - 6, h - 5, { fill: on ? '#60A5FA22' : '#0D1430', stroke: nx ? '#FDE68A' : on ? '#60A5FA88' : '#1A2347', 'stroke-width': nx ? 2 : 1 });
        tx(b, `${m.a}+${m.b}`, cx + 9, cy + (h - 5) / 2 + 1, { anchor: 'start', mono: true, size: 12.5, fill: on ? '#EAF0FF' : '#5F6B92' }); tx(b, `×${m.count}`, cx + w - 14, cy + (h - 5) / 2 + 1, { anchor: 'end', mono: true, size: 11, fill: on ? '#93C5FD' : '#5F6B92' });
        click(b, () => { stop(); bp.k = n + 1; sync(); draw(); }, `aplicar até a fusão ${n + 1}`); });
    },
  };

  /* ===== 2. TODAS AS CABEÇAS ===== */
  const hd = { off: new Set(), tr: null, eff: {} };
  function effects() { // quanto a aposta do modelo cai sem cada cabeça (medido, uma rodada por cabeça)
    const tr = W.S.tr; if (hd.tr === tr) return hd.eff; hd.tr = tr; hd.eff = {}; hd.off.clear();
    const p = tr.probs[last()], b = best(p);
    tr.layers.forEach((L, l) => L.heads.forEach((_, h) => { const k = `${l}:${h}`; hd.eff[k] = E.forward(W.S.model, W.S.ids, Object.assign({}, W.FLAGS, { disabledHeads: [k] })).probs[last()][b] - p[b]; }));
    return hd.eff;
  }
  T.cabecas = {
    name: 'Cabeças', col: COL.att, src: 'bert',
    q: 'Todas as cabeças de uma vez. Clique numa para desligar e veja a previsão mudar.',
    foot: 'Linha = quem olha, coluna = para quem. Embaixo de cada cabeça: quanto a chance da palavra favorita muda sem ela, em pontos percentuais.',
    ctl(c) { btn(c, 'ligar todas', () => { hd.off.clear(); draw(); }); btn(c, 'desligar todas', () => { W.S.tr.layers.forEach((L, l) => L.heads.forEach((_, h) => hd.off.add(`${l}:${h}`))); draw(); }); },
    draw(g) {
      const tr = W.S.tr, eff = effects(), n = tr.T, H = tr.layers[0].heads.length, cols = Math.min(H, narrow() ? 3 : 6), rowsB = Math.ceil(H / cols), Lb = tr.layers.length;
      const left = narrow() ? 14 : 110, predW = narrow() ? 0 : 330, w = (SW - left - predW - 14) / cols, sz = Math.min(w - 26, narrow() ? 140 : Lb * rowsB > 2 ? 116 : 150), cs = sz / n, rh = sz + 62;
      tr.layers.forEach((L, l) => L.heads.forEach((A, h) => { const k = `${l}:${h}`, off = hd.off.has(k), x = left + (h % cols) * w + (w - sz) / 2, y = 46 + (l * rowsB + Math.floor(h / cols)) * rh, b = el('g', {}, g);
        box(b, x - 10, y - 32, sz + 20, rh - 6, { fill: off ? '#2A0F18' : '#0D1430', stroke: off ? '#F87171' : '#222C52', rx: 10 });
        tx(b, `bloco ${l + 1} · cabeça ${h + 1}`, x + sz / 2, y - 16, { size: Math.min(12, w / 11), weight: 700, fill: off ? '#FCA5A5' : COL.att });
        range(n).forEach(i => range(n).forEach(j => { const r = box(b, x + j * cs, y + i * cs, cs - 1.5, cs - 1.5, { rx: 2, fill: j > i ? '#111833' : mix('#1A2340', COL.att, Math.sqrt(A.A[i][j])), opacity: off ? 0.25 : 1 }); if (j <= i) el('title', {}, r).textContent = `“${words()[i]}” olha ${pct(A.A[i][j])} para “${words()[j]}”`; }));
        const e = eff[k]; tx(b, off ? 'desligada' : (sz > 110 ? 'sem ela: ' : '') + (Math.abs(e) < 0.0005 ? '0 pp' : `${e > 0 ? '+' : '−'}${Math.abs(e * 100).toFixed(Math.abs(e) < 0.0995 ? 1 : 0)} pp`), x + sz / 2, y + sz + 13, { size: 11.5, mono: true, fill: off ? '#FCA5A5' : Math.abs(e) > 0.05 ? '#FDE68A' : '#8A94B8' });
        W.press(b, `Bloco ${l + 1}, cabeça ${h + 1}: ligar ou desligar`, () => { off ? hd.off.delete(k) : hd.off.add(k); draw(); }).setAttribute('aria-pressed', !off);
        if (!narrow() && h % cols === 0) words().forEach((s, i) => tx(g, s.length > 9 ? s.slice(0, 8) + '…' : s, left - 2 + (w - sz) / 2 - 12, y + i * cs + cs / 2, { anchor: 'end', mono: true, size: Math.min(12, Math.max(9.5, cs * 0.7)), fill: W.tokColor(i) })); }));
      // previsão com e sem
      const p0 = tr.probs[last()], p1 = hd.off.size ? E.forward(W.S.model, W.S.ids, Object.assign({}, W.FLAGS, { disabledHeads: [...hd.off] })).probs[last()] : p0;
      const top = [...new Set([...range(M.nV()).sort((a, b) => p0[b] - p0[a]).slice(0, 4), ...range(M.nV()).sort((a, b) => p1[b] - p1[a]).slice(0, 3)])].sort((a, b) => p1[b] - p1[a]);
      const px = narrow() ? 20 : SW - predW + 14, py = narrow() ? 46 + Lb * rowsB * rh + 4 : 30, bx = px + 96 * F, bw = SW - bx - 60 * F;
      tx(g, `depois de “${words()[last()]}”`, px, py, { anchor: 'start', size: 14, weight: 700, fill: '#EAF0FF' });
      tx(g, hd.off.size ? `cinza: modelo inteiro · rosa: sem ${plural(hd.off.size, 'cabeça', 'cabeças')}` : 'com o modelo inteiro', px, py + 20 * F, { anchor: 'start', size: 12, fill: '#8A94B8' });
      top.forEach((j, r) => { const y = py + 38 * F + r * 34 * F; tx(g, V[j], bx - 8, y + 11, { anchor: 'end', mono: true, size: 13.5, fill: r ? '#C9D3F5' : '#FFFFFF', weight: r ? 500 : 700 });
        box(g, bx, y, Math.max(2, bw * p0[j]), 22, { fill: '#3A4670', rx: 4 }); box(g, bx, y + 4, Math.max(2, bw * p1[j]), 14, { fill: COL.att, rx: 3 });
        tx(g, pct(p1[j]), bx + bw * Math.max(p0[j], p1[j]) + 8, y + 12, { anchor: 'start', mono: true, size: 12.5, fill: '#EAF0FF' }); });
    },
  };

  /* ===== 3. LENTE ===== */
  const ln = { r: null, i: null };
  T.lente = {
    name: 'Lente', col: '#E879F9', src: 'lmtt',
    q: 'E se o modelo tivesse que responder já no meio do caminho? A lente mostra o palpite em cada etapa.',
    foot: 'Conta usada: norma final + tabela E aplicadas ao vetor daquele ponto. É uma sonda de leitura, não algo que o modelo faça durante a conta. Clique numa célula para ver quem subiu e quem caiu ali.',
    ctl() {},
    draw(g) {
      const tr = W.S.tr, L = E.logitLens(W.S.model, tr), pos = range(tr.T).slice(narrow() ? -3 : 0), x0 = narrow() ? 104 : 150, cw = Math.min(290, (SW - x0 - 14) / pos.length), rh = narrow() ? 46 : Math.min(42, 300 / L.length), y0 = 58;
      if (ln.i == null || !pos.includes(ln.i)) ln.i = last(); if (ln.r == null || ln.r >= L.length) ln.r = L.length - 1;
      pos.forEach((i, c) => { const x = x0 + (c + 0.5) * cw; tx(g, words()[i], x, 20, { mono: true, weight: 700, size: Math.min(15, cw / 6.2), fill: W.tokColor(i) });
        tx(g, i < tr.T - 1 ? `vem “${words()[i + 1]}”` : 'vem ?', x, 40, { size: Math.min(11.5, cw / 9), fill: '#8A94B8' }); });
      L.forEach((S, r) => { const y = y0 + r * rh; tx(g, S.name, x0 - 12, y + rh / 2 - 2, { anchor: 'end', size: 12.5, weight: 600, fill: S.kind === 'mlp' ? COL.mlp : S.kind === 'attn' ? COL.att : '#A5B4D6' });
        pos.forEach((i, c) => { const p = S.probs[i], b = best(p), x = x0 + c * cw, sel = ln.r === r && ln.i === i, ok = i < tr.T - 1 && V[b] === words()[i + 1], cell = el('g', {}, g);
          box(cell, x + 2, y, cw - 4, rh - 5, { fill: mix('#141C3C', '#A21CAF', p[b] * 0.85), stroke: sel ? '#FFFFFF' : ok ? '#4ADE80' : 'none', 'stroke-width': sel ? 2.5 : 1.5 });
          const small = cw < 104; tx(cell, V[b], small ? x + cw / 2 : x + 12, y + rh / 2 - 2, { anchor: small ? 'middle' : 'start', mono: true, weight: 700, size: small ? Math.min(12.5, cw / 6.4) : 13.5, fill: '#FFFFFF' }); if (!small) tx(cell, pct(p[b]), x + cw - 11, y + rh / 2 - 2, { anchor: 'end', mono: true, size: 12, fill: '#F0ABFC' });
          click(cell, () => { ln.r = r; ln.i = i; draw(); }, `${V[b]}: ${pct(p[b])}`); }); });
      // o que esta etapa promoveu e derrubou
      const yb = y0 + L.length * rh + 24, r = ln.r, i = ln.i; let list, head;
      if (r === 0) { head = `palpite inicial, só com “${words()[i]}” e a sua posição`; const p = L[0].probs[i]; list = range(M.nV()).sort((a, b) => p[b] - p[a]).slice(0, 5).map(j => [V[j], p[j], pct(p[j])]); }
      else { head = `o que “${L[r].name}” fez com o palpite de “${words()[i]}”`; const d = E.lensDelta(L[r - 1].logits[i], L[r].logits[i]), o = range(M.nV()).sort((a, b) => d[b] - d[a]); list = o.slice(0, 4).concat(o.slice(-4)).map(j => [V[j], d[j], (d[j] >= 0 ? '+' : '') + fmt(d[j], 1)]); }
      tx(g, head, SW / 2, yb, { size: 13.5, weight: 700, fill: '#E879F9' });
      const R = Math.max(1e-6, ...list.map(q => Math.abs(q[1]))), cols = narrow() ? 1 : 2, half = r === 0 ? list.length : 4;
      if (r && cols === 2) { tx(g, 'subiram ↑', SW * 0.25, yb + 22, { size: 12, fill: '#4ADE80', weight: 700 }); tx(g, 'caíram ↓', SW * 0.75, yb + 22, { size: 12, fill: '#F87171', weight: 700 }); }
      list.forEach(([w, v, s], n) => { const cc = r && cols === 2 ? Math.floor(n / half) : 0, kk = r && cols === 2 ? (cc ? 7 - n : n) : n, bx = r && cols === 2 ? SW * (cc ? 0.62 : 0.12) : SW * 0.3, bw = r && cols === 2 ? SW * 0.24 : SW * 0.45, y = yb + (r && cols === 2 ? 38 : 20) + kk * 23 * F;
        tx(g, w, bx - 8, y + 8, { anchor: 'end', mono: true, size: 12.5 }); box(g, bx, y, Math.max(2, bw * Math.abs(v) / R), 16, { fill: r === 0 ? '#C026D3' : v >= 0 ? '#22C55E' : '#EF4444', rx: 4 }); tx(g, s, bx + bw * Math.abs(v) / R + 8, y + 9, { anchor: 'start', mono: true, size: 12, fill: '#EAF0FF' }); });
    },
  };

  /* ===== 4. SORTEIO ===== */
  const sp = { t: 1, k: 0, p: 1, u: null, uShow: null, n: {}, tot: 0, last: null };
  const resetDraws = () => { sp.n = {}; sp.tot = 0; sp.u = sp.uShow = sp.last = null; };
  const opts = () => ({ temperature: sp.t, topK: sp.k || undefined, topP: sp.p < 1 ? sp.p : undefined });
  function spin(times) { stop(); const lg = W.S.tr.logits[last()]; let r;
    for (let n = 0; n < times; n++) { r = E.sample(lg, opts()); sp.n[r.chosen] = (sp.n[r.chosen] || 0) + 1; sp.tot++; }
    sp.u = r.u; sp.last = r.chosen; const t0 = performance.now(); const step = now => { const f = Math.min(1, (now - t0) / 900), e = 1 - Math.pow(1 - f, 3); sp.uShow = (e * (2 + sp.u)) % 1; if (f === 1) sp.uShow = sp.u; draw(); if (f < 1) anim = requestAnimationFrame(step); }; anim = requestAnimationFrame(step); }
  T.sorteio = {
    name: 'Sorteio', col: COL.prob, src: 'polo',
    q: 'O modelo dá chances; quem escolhe a palavra é um sorteio. Você controla a roleta.',
    foot: 'Temperatura muda a forma da distribuição. Top-k e top-p tiram palavras da roleta antes do sorteio. Nada disso muda o modelo.',
    ctl(c) {
      slider(c, { id: 'st', label: 'temperatura', min: 0.1, max: 3, step: 0.1, get: () => sp.t, set: v => { sp.t = v; resetDraws(); }, show: v => fmt(v, 1) });
      slider(c, { id: 'sk', label: 'top-k', min: 0, max: 10, step: 1, get: () => sp.k, set: v => { sp.k = v; resetDraws(); }, show: v => (v ? String(v) : 'todas') });
      slider(c, { id: 'sp', label: 'top-p', min: 0.5, max: 1, step: 0.01, get: () => sp.p, set: v => { sp.p = v; resetDraws(); }, show: v => (v < 1 ? fmt(v, 2) : 'todas') });
      btn(c, 'sortear', () => spin(1), true); btn(c, 'sortear 100', () => spin(100));
    },
    draw(g) {
      const lg = W.S.tr.logits[last()], s = E.sample(lg, opts()), p1 = E.softmax(lg).probs, top = s.order.slice(0, 10), bx = 130 * (narrow() ? 1.05 : 1), bw = SW - bx - (narrow() ? 130 : 260), rh = narrow() ? 36 : 31;
      const H = E.entropy(s.renorm);
      tx(g, `depois de “${words().join(' ')}”`, 20, 22, { anchor: 'start', size: 14, weight: 700, fill: '#EAF0FF' });
      tx(g, narrow() ? `≈ ${fmt(2 ** H, 1)} opções` : `incerteza: ${fmt(H, 2)} bits, como escolher entre ${fmt(2 ** H, 1)} palavras iguais`, SW - 20, 22, { anchor: 'end', size: 13, fill: '#FDE68A' });
      top.forEach((j, r) => { const y = 44 + r * rh, kept = s.keep[j], hot = sp.last === j && sp.uShow === sp.u && sp.u != null;
        tx(g, V[j], bx - 10, y + 12, { anchor: 'end', mono: true, size: 14, weight: hot ? 800 : 600, fill: hot ? '#FFFFFF' : kept ? '#EAF0FF' : '#4A5578' });
        box(g, bx, y, Math.max(2, bw * s.renorm[j]), 23, { fill: kept ? PIECE[r % 8] : '#1A2347', opacity: hot ? 1 : 0.8, rx: 5 }); box(g, bx, y, Math.max(2, bw * p1[j]), 23, { fill: 'none', stroke: '#8A94B8', 'stroke-dasharray': '4 3', rx: 5 });
        tx(g, kept ? pct(s.renorm[j]) : 'fora', bx + bw * Math.max(s.renorm[j], p1[j]) + 8, y + 12, { anchor: 'start', mono: true, size: 12.5, fill: kept ? '#EAF0FF' : '#F87171' });
        if (sp.tot) tx(g, `${sp.n[j] || 0}×`, SW - 24, y + 12, { anchor: 'end', mono: true, size: 13, weight: 700, fill: sp.n[j] ? PIECE[r % 8] : '#4A5578' }); });
      if (sp.tot) tx(g, plural(sp.tot, 'sorteio', 'sorteios'), SW - 24, 44 + 10 * rh + 8, { anchor: 'end', size: 12, fill: '#8A94B8' });
      tx(g, narrow() ? 'tracejado: chance original' : 'tracejado: chance original (temperatura 1, sem corte)', bx, 44 + 10 * rh + 8, { anchor: 'start', size: 11.5, fill: '#8A94B8' });
      // a roleta esticada: de 0 a 1, cada palavra ocupa a sua fatia
      const y = 44 + 10 * rh + 46, w = SW - 40; let a = 0;
      s.order.forEach((j, r) => { if (!s.keep[j]) return; const q = s.renorm[j]; box(g, 20 + a * w, y, Math.max(0.5, q * w - 1), 34, { fill: PIECE[r % 8], opacity: 0.85, rx: 3 }); if (q * w > V[j].length * 8.6 * F + 10) tx(g, V[j], 20 + (a + q / 2) * w, y + 18, { mono: true, size: 13, weight: 700, fill: '#04121A' }); a += q; });
      if (sp.uShow != null) { const ux = 20 + sp.uShow * w; el('path', { d: `M ${ux} ${y - 2} l -8 -14 h 16 z`, fill: '#FFFFFF' }, g); el('line', { x1: ux, x2: ux, y1: y - 2, y2: y + 38, stroke: '#FFFFFF', 'stroke-width': 2.5 }, g); }
      tx(g, '0', 20, y + 48, { size: 11, mono: true, fill: '#8A94B8' }); tx(g, '1', SW - 20, y + 48, { size: 11, mono: true, fill: '#8A94B8' });
      tx(g, sp.u == null ? 'toque em “sortear”: um número entre 0 e 1 cai em alguma fatia' : `caiu em ${fmt(sp.u, 2)} → “${V[sp.last]}”`, SW / 2, y + 50, { size: 13, weight: 600, fill: '#EAF0FF' });
    },
  };

  /* ===== 5. CACHE DE K E V ===== */
  const kv = { s: 1, key: '', seq: [] };
  function genSeq() { // a frase, completada pelo próprio modelo (sempre a mais provável) até o ponto ou o contexto máximo
    const key = W.S.ids.join() + W.S.size; if (kv.key === key && kv.m === W.S.model) return kv.seq; kv.key = key; kv.m = W.S.model; const ids = W.S.ids.slice();
    while (ids.length < M.CFG.T && V[ids[ids.length - 1]] !== '.') { const t = E.forward(W.S.model, ids, W.FLAGS); ids.push(best(t.probs[ids.length - 1])); }
    kv.seq = ids; kv.tr = E.forward(W.S.model, ids, W.FLAGS); kv.s = 1; return ids;
  }
  T.cache = {
    name: 'Cache', col: COL.k,
    q: 'A cada palavra nova, o modelo precisa refazer tudo? Não: guarda K e V das anteriores.',
    foot: 'Funciona por causa da máscara causal: uma palavra nova não muda K e V das que vieram antes. O preço é memória, que cresce com a conversa.',
    ctl(c) { const n = genSeq().length; slider(c, { id: 'ks', label: 'palavra', min: 1, max: n, step: 1, get: () => kv.s, set: v => { kv.s = v; }, show: v => `${v} de ${n}` }); },
    play() { const n = genSeq().length; if (kv.s >= n) kv.s = 0; run(1100, () => { kv.s++; return kv.s < n; }); },
    draw(g) {
      const ids = genSeq(), n = ids.length, s = Math.min(Math.max(1, kv.s), n), left = narrow() ? 14 : 150, cw = Math.min(180, (SW - left - 14) / n), h0 = kv.tr.layers[0].heads[0], RK = maxAbs(h0.K), RV = maxAbs(h0.V), X = i => left + (i + 0.5) * cw, bh = 150;
      const band = (y, title, sub, isNew) => {
        if (narrow()) { tx(g, title, 14, y - 14, { anchor: 'start', size: 14, weight: 700, fill: '#EAF0FF' }); tx(g, sub, SW - 14, y - 14, { anchor: 'end', size: 12, fill: '#A5B4D6' }); }
        else { tx(g, title, left - 14, y + 30, { anchor: 'end', size: 14.5, weight: 700, fill: '#EAF0FF' }); tx(g, sub, left - 14, y + 52, { anchor: 'end', size: 11.5, fill: '#A5B4D6' }); }
        ids.forEach((id, i) => { const on = i < s, nw = on && isNew(i), x = X(i), ww = cw - 8, b = el('g', { opacity: on ? 1 : 0.25 }, g);
          box(b, x - ww / 2, y, ww, 104, { fill: nw ? '#3B2A05' : '#0D1430', stroke: nw ? '#FACC15' : '#2A3560', 'stroke-width': nw ? 2.5 : 1, 'stroke-dasharray': on ? 'none' : '4 4', rx: 10 });
          tx(b, V[id], x, y + 17, { mono: true, weight: 700, size: Math.min(13.5, ww / (V[id].length * 0.62) / F), fill: on ? '#EAF0FF' : '#7D88AF' });
          if (on) [['K', h0.K[i], RK, COL.k], ['V', h0.V[i], RV, COL.v]].forEach(([nm, v, R, col], q) => { const yy = y + 32 + q * 24, cc = (ww - 26 * F) / v.length; tx(b, nm, x - ww / 2 + 11, yy + 10, { size: 12, weight: 800, fill: col }); v.forEach((a, d) => box(b, x - ww / 2 + 21 * F + d * cc, yy, cc - 3, 19, { fill: vcol(a, R), opacity: nw ? 1 : 0.55, rx: 4 })); });
          if (on && !(ww < 70 && !nw)) tx(b, nw ? 'calcula' : 'guardado', x, y + 92, { size: Math.min(11.5, ww / 6), weight: 600, fill: nw ? '#FACC15' : '#8A94B8' }); });
      };
      const y1 = narrow() ? 34 : 14, y2 = y1 + bh + (narrow() ? 20 : 0);
      band(y1, 'sem cache', 'recalcula todas', () => true); band(y2, 'com cache', 'só a nova', i => i === s - 1);
      // quanto trabalho até aqui
      const yb = y2 + 134, tot = n * (n + 1) / 2, bw = SW - left - 90 * F, a = s * (s + 1) / 2;
      tx(g, 'pares K, V calculados até aqui', left, yb, { anchor: 'start', size: 12.5, weight: 700, fill: '#8A94B8' });
      [[a, 'sem', '#64748B'], [s, 'com', '#FACC15']].forEach(([v, t, col], q) => { const y = yb + 14 + q * 28; if (!narrow()) tx(g, t + ' cache', left - 14, y + 11, { anchor: 'end', size: 12.5, fill: '#A5B4D6' }); box(g, left, y, bw * v / tot, 20, { fill: col, rx: 5 }); tx(g, narrow() ? `${v} ${t}` : String(v), left + bw * v / tot + 9, y + 11, { anchor: 'start', mono: true, size: 14, weight: 700, fill: '#EAF0FF' }); });
      tx(g, s < n ? `lendo “${V[ids[s - 1]]}” → próxima: “${V[best(kv.tr.probs[s - 1])]}”, igual nos dois jeitos` : `a frase terminou: ${tot} contas viraram ${n}`, SW / 2, yb + 88, { size: 13.5, weight: 600, fill: '#FDE68A' });
    },
  };

  /* ===== 6. PREVISTO × CERTO ===== */
  const tn = { k: null, f: 0, key: null };
  T.treino = {
    name: 'Treino', col: '#4ADE80', src: 'anim',
    q: 'Volte no tempo: o que o modelo respondia no começo do treino, e o que responde agora?',
    foot: 'Em cada posição ele tenta adivinhar a palavra seguinte. O erro (loss) é −log da chance que ele deu para a certa: 100% de chance, erro zero.',
    ctl(c) {
      const S = W.S.train && W.S.train.snaps; if (!S) return; if (tn.k == null || tn.k >= S.length || tn.key !== S) { tn.k = S.length - 1; tn.key = S; }
      slider(c, { id: 'tk', label: 'passo do treino', min: 0, max: S.length - 1, step: 1, get: () => tn.k, set: v => { tn.k = v; }, show: v => String(S[v].step) });
      btn(c, 'outra frase', () => { tn.f = (tn.f + 1) % M.corpus().length; draw(); });
    },
    play() { const S = W.S.train && W.S.train.snaps; if (!S) return; if (tn.k >= S.length - 1) tn.k = -1; run(900, () => { tn.k++; return tn.k < S.length - 1; }); },
    draw(g) {
      const tr0 = W.S.train, S = tr0 && tr0.snaps; if (!S) { tx(g, 'este modelo usa pesos escritos à mão: não houve treino', SW / 2, 120, { size: 15 }); return; }
      const sn = S[Math.max(0, tn.k)], pr = M.trainingPairs(M.corpus()[tn.f % M.corpus().length])[0], t = E.forward(sn.model, pr.x, W.FLAGS), n = pr.x.length, left = narrow() ? 14 : 130, cw = Math.min(230, (SW - left - 14) / n), X = i => left + (i + 0.5) * cw, fsz = w => Math.min(14, (cw - 12) / (w.length * 0.62) / F), ys = [16, 74, 132];
      if (!narrow()) [['entra', '#A5B4D6'], ['o modelo diz', '#EAF0FF'], ['o certo era', '#4ADE80']].forEach(([s, c], r) => tx(g, s, left - 12, ys[r] + 20, { anchor: 'end', size: 13, weight: 700, fill: c }));
      let tot = 0; const y3 = 206, hb = 84, cap = 6;
      pr.x.forEach((id, i) => { const p = t.probs[i], b = best(p), y = pr.y[i], ok = b === y, L = -Math.log(Math.max(1e-12, p[y])), ww = cw - 8; tot += L;
        box(g, X(i) - ww / 2, ys[0], ww, 38, { fill: '#141C3C', stroke: '#2A3560', rx: 9 }); tx(g, V[id], X(i), ys[0] + 20, { mono: true, size: fsz(V[id]), weight: 700, fill: '#C9D3F5' });
        box(g, X(i) - ww / 2, ys[1], ww, 42, { fill: ok ? '#14532D' : '#4C1D24', stroke: ok ? '#4ADE80' : '#F87171', rx: 9 }); tx(g, V[b], X(i), ys[1] + 15, { mono: true, size: fsz(V[b]), weight: 700, fill: '#FFFFFF' }); tx(g, pct(p[b]), X(i), ys[1] + 32, { mono: true, size: 11, fill: ok ? '#BBF7D0' : '#FECACA' });
        box(g, X(i) - ww / 2, ys[2], ww, 38, { fill: '#0D1430', stroke: '#4ADE8088', rx: 9 }); tx(g, V[y], X(i), ys[2] + 20, { mono: true, size: fsz(V[y]), weight: 700, fill: '#4ADE80' });
        const h = hb * Math.min(1, L / cap); box(g, X(i) - ww / 4, y3 + hb - h, ww / 2, Math.max(2, h), { fill: '#F87171', rx: 4 }); tx(g, fmt(L, 2), X(i), y3 + hb - h - 9, { mono: true, size: 11.5, fill: '#FCA5A5' }); });
      if (!narrow()) { tx(g, 'erro em', left - 12, y3 + 54, { anchor: 'end', size: 13, weight: 700, fill: '#F87171' }); tx(g, 'cada posição', left - 12, y3 + 70, { anchor: 'end', size: 13, weight: 700, fill: '#F87171' }); }
      // curva do treino, com o ponto onde estamos
      const Ls = tr0.losses, yc = y3 + hb + 34, hc = 96, mx = Math.max(...Ls), w = SW - left - 30, PX = k => left + k / Ls.length * w, PY = l => yc + hc - l / mx * hc;
      el('path', { d: Ls.map((l, k) => (k ? 'L' : 'M') + PX(k).toFixed(1) + ' ' + PY(l).toFixed(1)).join(' '), stroke: '#4ADE80', 'stroke-width': 2, fill: 'none' }, g);
      el('line', { x1: left, x2: left + w, y1: yc + hc, y2: yc + hc, stroke: '#2A3560' }, g);
      S.forEach((q, k) => { const l = Ls[Math.min(Ls.length - 1, q.step)], on = k === tn.k, d = el('g', {}, g); el('circle', { cx: PX(q.step), cy: PY(l), r: on ? 8 : 5, fill: on ? '#FFFFFF' : '#14532D', stroke: '#4ADE80', 'stroke-width': 2 }, d); el('circle', { cx: PX(q.step), cy: PY(l), r: 14, fill: 'transparent' }, d); click(d, () => { stop(); tn.k = k; sync(); draw(); }, `passo ${q.step}`); });
      if (!narrow()) { tx(g, 'erro médio', left - 12, yc + 40, { anchor: 'end', size: 13, weight: 700, fill: '#4ADE80' }); tx(g, 'no treino', left - 12, yc + 56, { anchor: 'end', size: 13, weight: 700, fill: '#4ADE80' }); }
      tx(g, `passo ${sn.step}: erro médio desta frase ${fmt(tot / n, 2)}`, SW / 2 + 40, yc + 14, { size: 14, weight: 700, fill: '#EAF0FF' });
      tx(g, `passo ${Ls.length}`, left + w, yc + hc + 14, { anchor: 'end', size: 11, mono: true, fill: '#8A94B8' }); tx(g, 'passo 0', left, yc + hc + 14, { anchor: 'start', size: 11, mono: true, fill: '#8A94B8' });
    },
  };

  /* ===== 7. ESCALA ===== */
  const sc = { z: 0 };
  T.escala = {
    name: 'Escala', col: '#FB923C', src: 'bby',
    q: 'Se cada parâmetro fosse um pontinho, de que tamanho seria cada modelo?',
    foot: 'A área de cada quadrado é proporcional ao número de parâmetros. A receita é a mesma; o que muda é o tamanho (e os dados). Fontes: Radford et al. 2019, Brown et al. 2020.',
    ctl(c) { slider(c, { id: 'ez', label: 'afastar', min: 0, max: 1, step: 0.005, get: () => sc.z, set: v => { sc.z = v; }, show: () => '' }); },
    play() { if (sc.z >= 1) sc.z = 0; run(40, () => { sc.z = Math.min(1, sc.z + 0.006); return sc.z < 1; }); },
    draw(g) {
      const me = W.nParams(), Ms = [['este modelo', me, '#22D3EE', me.toLocaleString('pt-BR')], ['GPT-2 small', 124e6, '#A78BFA', '124 milhões'], ['GPT-2 XL', 1.5e9, '#F472B6', '1,5 bilhão'], ['GPT-3', 175e9, '#FB923C', '175 bilhões']];
      const H = narrow() ? 440 : 380, base = H + 10, big = Math.exp(Math.log(me / 0.5) + sc.z * (Math.log(175e9) - Math.log(me / 0.5))), side = n => H * 0.94 * Math.sqrt(n / big), cid = el('clipPath', { id: 'labclip' }, g); box(cid, 0, 0, SW, base + 2);
      const z = el('g', { 'clip-path': 'url(#labclip)' }, g), x0 = narrow() ? 20 : 60;
      Ms.slice().reverse().forEach(([, n, col]) => { const s = Math.min(side(n), 6000); if (s < 0.4) return; box(z, x0, base - s, s, s, { fill: mix('#0B1124', col, 0.2), stroke: col, 'stroke-width': 2, rx: Math.min(10, s / 5) });
        const u = s / Math.ceil(Math.sqrt(n)); if (u > 2.5) { const pt = el('pattern', { id: 'labdots', x: x0, y: base - s, width: u, height: u, patternUnits: 'userSpaceOnUse' }, z); el('circle', { cx: u / 2, cy: u / 2, r: u * 0.32, fill: col }, pt); box(z, x0, base - s, s, s, { fill: 'url(#labdots)', rx: 0 }); } });
      const s0 = side(me); if (s0 < 5) { el('path', { d: `M ${x0 - 14} ${base + 20} L ${x0} ${base + 3}`, stroke: '#22D3EE', 'stroke-width': 2 }, g); }
      tx(g, s0 < 0.02 ? 'este modelo está ali no canto, invisível' : s0 < 5 ? 'este modelo está ali no canto' : 'este modelo', x0, base + 26, { anchor: 'start', size: 13, weight: 700, fill: '#22D3EE' });
      Ms.slice(1).forEach(([nm, n, col], k) => { const s = side(n); if (s < 46 * F || s > SW * 1.6) return; if (s < 100 * F) return; tx(z, nm, x0 + Math.min(s, SW - x0 - (narrow() ? 0 : 400)) - 12, base - Math.min(s, H) + 20, { anchor: 'end', size: Math.min(15, s / 8), weight: 700, fill: col }); });
      // placar
      const lx = narrow() ? 20 : SW - 380, ly = narrow() ? base + 54 : 40;
      if (!narrow()) box(g, lx - 20, 14, 384, 196, { fill: '#070B16E6', stroke: '#1A2347', rx: 12 });
      Ms.forEach(([nm, n, col, lab], k) => { const y = ly + k * 44, b = el('g', {}, g); box(b, lx - 8, y - 20, (narrow() ? SW - 12 : SW - 28) - lx + 8, 40, { fill: 'transparent', rx: 8 }); box(b, lx, y - 9, 18, 18, { fill: col, rx: 4 }); tx(b, nm, lx + 28, y, { anchor: 'start', size: 14.5, weight: 700, fill: '#EAF0FF' }); tx(b, lab, narrow() ? SW - 20 : SW - 36, y - (k ? 7 : 0), { anchor: 'end', mono: true, size: 13, fill: '#EAF0FF' }); if (k) tx(b, `${fmtX(n / me)} vezes este`, narrow() ? SW - 20 : SW - 36, y + 11, { anchor: 'end', size: 11, fill: '#8A94B8' });
        click(b, () => { stop(); const a = Math.log(me / 0.5), f = Math.log(175e9); glide(Math.max(0, Math.min(1, (Math.log(n * 1.0) - a) / (f - a)))); }, k ? 'ver o ' + nm : 'ver ' + nm); });
    },
  };
  const fmtX = r => (r >= 1e6 ? `${Math.round(r / 1e6).toLocaleString('pt-BR')} milhões de` : Math.round(r).toLocaleString('pt-BR'));
  function glide(to) { if (W.calm()) { sc.z = to; sync(); draw(); return; } const a = sc.z, t0 = performance.now(), step = now => { const f = Math.min(1, (now - t0) / 1400), e = f * f * (3 - 2 * f); sc.z = a + (to - a) * e; sync(); draw(); if (f < 1) anim = requestAnimationFrame(step); }; anim = requestAnimationFrame(step); }

  /* ---------- controles ---------- */
  let syncs = [];
  const sync = () => syncs.forEach(f => f());
  function slider(c, o) { const w = document.createElement('label'); w.className = 'labsl'; w.innerHTML = `<span>${o.label}</span><input id="${o.id}" type="range" min="${o.min}" max="${o.max}" step="${o.step}"><b></b>`; c.append(w); const i = w.querySelector('input'), b = w.querySelector('b');
    const up = () => { i.value = Math.max(o.min, o.get()); b.textContent = o.show(+i.value); }; syncs.push(up); up(); i.oninput = () => { stop(); o.set(+i.value); b.textContent = o.show(+i.value); draw(); }; }
  function btn(c, s, f, pri) { const b = document.createElement('button'); b.className = 'lvbtn' + (pri ? ' labpri' : ''); b.textContent = s; b.onclick = () => { stop(); f(); }; c.append(b); }
  function run(ms, f) { W.playIcon($('#labplay'), true); const tick = () => { const go = f(); sync(); draw(); if (!go) stop(); }; timer = setInterval(tick, ms / (W.S.speed || 1)); tick(); }

  /* ---------- página ---------- */
  const medidas = () => { SW = narrow() ? 520 : 1100; F = narrow() ? 1.22 : 1; }, folha = v => { forca = v; medidas(); };
  function draw() {
    const t = cur()[tab], svg = $('#labsvg'); medidas();
    svg.replaceChildren(); W.svg.arrowDefs(svg); const g = el('g', {}, svg); t.draw(g);
    try { const b = g.getBBox(); svg.setAttribute('viewBox', `0 0 ${SW} ${Math.ceil(Math.max(200, tab === 'escala' ? (narrow() ? 690 : 430) : b.y + b.height + 14))}`); } catch (e) { /* ok */ }
  }
  function render() {
    stop(); const S = SETS[set], t = cur()[tab], c = $('#labctl'), G = S.groups && S.groups.find(x => x.keys.includes(tab)); syncs = []; S.tab = tab;
    const go = k => { tab = k; W.curOpts = Object.assign({}, W.curOpts, { tab }); render(); };
    $('#labgroups').hidden = !G;
    if (G) { $('#labgroups').innerHTML = S.groups.map((x, n) => `<button aria-pressed="${x === G}" class="${x === G ? 'on' : ''}" data-n="${n}">${x.name}</button>`).join(''); $('#labgroups').querySelectorAll('button').forEach(b => { b.onclick = () => { const had = document.activeElement === b, n = b.dataset.n; go(S.groups[n].last || S.groups[n].keys[0]); if (had) $(`#labgroups [data-n="${n}"]`).focus(); }; }); G.last = tab; const on = $('#labgroups .on'); if (on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'center' }); }
    $('#labtabs').setAttribute('aria-label', S.name);
    $('#labpage').style.setProperty('--lc', t.col); $('#labpage').toggleAttribute('data-folha', !!t.folha);
    $('#labtabs').innerHTML = (G ? G.keys : Object.keys(cur())).map(k => [k, cur()[k]]).map(([k, x]) => `<button role="tab" aria-selected="${k === tab}" tabindex="${k === tab ? 0 : -1}" class="${k === tab ? 'on' : ''}" data-tab="${k}">${x.name}</button>`).join('');
    $('#labtabs').querySelectorAll('button').forEach(b => { b.onclick = () => go(b.dataset.tab); });
    const on = $('#labtabs .on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'center' });
    $('#labq').textContent = t.q; c.replaceChildren();
    if (t.play) { const b = document.createElement('button'); b.id = 'labplay'; b.className = 'lvbtn round'; W.playIcon(b, false); b.title = 'passo a passo (espaço)'; b.onclick = toggle; c.append(b); }
    t.ctl(c);
    const s = SRC[t.src]; $('#labfoot').innerHTML = `<span>${esc(t.foot)}</span>${s ? `<a href="${s[1]}" target="_blank" rel="noopener">ideia do ${s[0]} ↗</a>` : ''}${(t.refs || []).map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${esc(n)} ↗</a>`).join('')}`;
    draw();
  }
  function toggle() { if (timer) { stop(); return; } if (cur()[tab].play) cur()[tab].play(); }
  let rz = null; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (document.body.dataset.scene === 'lab') draw(); }, 150); });
  W.LAB = { lookup: 'tokens', attn: 'cabecas', qkv: 'cache', logits: 'sorteio', residual: 'lente' }; // da página de cada camada para a bancada que combina com ela
  const page = nome => ({
    kind: 'lab',
    enter(o = {}) { const name = typeof nome === 'function' ? nome() : nome; set = name; tab = o.tab && cur()[o.tab] ? o.tab : SETS[name].tab; if (name === 'lab') resetDraws(); W.curStep = () => 0; $('#labpage').hidden = false; render(); $('#labmain').scrollTop = 0; },
    leave() { stop(); if (cur()[tab].leave) cur()[tab].leave(); $('#labpage').hidden = true; },
    key(e) {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return false;
      if (e.key === 'Escape') { W.back(); return true; }
      if (e.key === ' ') { toggle(); return true; }
      const S = SETS[set], ks = S.groups ? S.groups.flatMap(g => g.keys) : Object.keys(cur()), d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (d) { const had = document.activeElement && document.activeElement.closest('#labtabs'); tab = ks[(ks.indexOf(tab) + d + ks.length) % ks.length]; W.curOpts = Object.assign({}, W.curOpts, { tab }); render(); if (had) $('#labtabs .on').focus(); return true; }
      return false;
    },
  });
  $('#labback').onclick = () => W.back();
  W.scenes.lab = page('lab'); W.scenes.avancado = page('avancado');
  // o que o Avançado usa daqui: mesmos controles, mesmo desenho, mesma letra
  W.kit = { folha, tx, box, click, plural, best, slider, btn, run, stop, sync, draw, render, narrow, words, PIECE, SW: () => SW, F: () => F, tab: () => (document.body.dataset.scene === 'lab' && set === 'avancado' ? tab : null),
    add(group, name, col, benches) { SETS.avancado.groups.push({ name: group, keys: Object.keys(benches) }); Object.assign(SETS.avancado.T, benches); Object.values(benches).forEach(b => { b.col = b.col || col; }); }, sets: SETS, page, aba: () => tab };
})();
