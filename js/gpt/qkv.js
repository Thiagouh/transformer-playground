/* Transformer 3D — "Q, K e V": a conta da atenção em cinco passos, com os números do modelo treinado (seção 3 da dúvida).
   Cada passo ensina uma coisa: nascer juntos, comparar (produto interno), repartir (softmax), misturar os V, somar na palavra.
   Aqui d_k = 2 em todos os tamanhos do modelo, por isso as setas cabem num plano sem projeção. */
(function () {
  'use strict';
  const fmt = W.fmt, { el, tx, placer, esc } = W.DV, C = { q: '#22D3EE', k: '#F59E0B', v: '#34D399', o: '#F472B6', mais: '#F97316', menos: '#3B82F6' };
  const LADO = 360, M = LADO / 2, norma = v => Math.hypot(...v), dot = (a, b) => a.reduce((s, x, n) => s + x * b[n], 0), par = v => `(${v.map(x => fmt(x, 2)).join('; ')})`;
  const pct = a => (a > 0 && a < 0.005 ? '<1%' : Math.round(a * 100) + '%'), sinal = x => `<b class="${x < 0 ? 'neg' : 'pos'}">${x < 0 ? '−' : '+'}${fmt(Math.abs(x), 2)}</b>`, num = x => (x < 0 ? `(${fmt(x, 2)})` : fmt(x, 2));
  const NOMES = ['nascer', 'comparar', 'repartir', 'misturar', 'somar'], TITULO = ['Q, K e V nascem juntos', 'Comparar o q com cada k', 'Repartir a atenção', 'Misturar os v', 'Somar o resultado na palavra'];
  let vez = 0; // senha: animação de um passo que já saiu da tela não mexe mais em nada

  /* ---------- peças ---------- */
  const no = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  function plano(nome) {
    const s = el('svg', { viewBox: `0 0 ${LADO} ${LADO}`, class: 'fsvg qk-plano', role: 'img', 'aria-label': nome });
    el('rect', { x: 0.5, y: 0.5, width: LADO - 1, height: LADO - 1, rx: 14, fill: '#070B16', stroke: '#2A3560' }, s);
    for (let t = -2; t <= 2; t++) { const p = M + t * 60, c = t ? '#141C38' : '#3A4670'; el('line', { x1: 1, y1: p, x2: LADO - 1, y2: p, stroke: c }, s); el('line', { x1: p, y1: 1, x2: p, y2: LADO - 1, stroke: c }, s); }
    return s;
  }
  // seta com a ponta desenhada: nas curtas a ponta encolhe junto, para não esconder o tamanho
  function seta(p, a, b, cor, w, o = {}) {
    const g = el('g', { opacity: o.op == null ? 1 : o.op }, p), dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 0.5) return g;
    const h = Math.min(L * 0.6, 6 + w * 1.7), u = [dx / L, dy / L], base = [b[0] - u[0] * h, b[1] - u[1] * h], m = h * 0.5;
    el('line', { x1: a[0], y1: a[1], x2: base[0], y2: base[1], stroke: cor, 'stroke-width': w, 'stroke-dasharray': o.traco || 'none' }, g);
    el('path', { d: `M${b[0]} ${b[1]} L${base[0] - u[1] * m} ${base[1] + u[0] * m} L${base[0] + u[1] * m} ${base[1] - u[0] * m} z`, fill: cor }, g);
    if (o.info) { // área de toque; a de baixo é mais larga, para uma seta coberta por outra ainda ser alcançada pelas beiradas
      const z = el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: 'transparent', 'stroke-width': o.toque || 14, 'stroke-linecap': 'round', class: 'qk-toque', 'data-info': o.nome || '' }, g);
      z.addEventListener('pointerenter', () => o.info(true)); z.addEventListener('click', () => o.info(true)); z.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') o.info(false); });
    }
    return g;
  }
  const centro = p => el('circle', { cx: M, cy: M, r: 3.5, fill: '#EAF0FF' }, p);
  const rotulos = () => { const L = placer({ x: 4, y: 4, w: LADO - 8, h: LADO - 8 }); L.block(M - 8, M - 8, 16, 16); return L; };
  const desvia = (L, a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9); for (let k = 0; k <= n; k++) L.block(a[0] + (b[0] - a[0]) * k / n - 5, a[1] + (b[1] - a[1]) * k / n - 5, 10, 10); }; // rótulo nenhum pousa em cima da seta
  const nome = (L, p, s, xy, cor, dir) => L.add(p, s, xy[0], xy[1], { fill: cor, size: 13, subtle: true, dir });

  /* ---------- 1 · nascer ---------- */
  function nascer(box, c) {
    const hd = c.L.heads[c.h], t = no('div', 'qk-berco'), quem = c.words[c.i];
    const maior = k => Math.max(1e-9, ...hd[k].map(norma)), R = { Q: Math.max(maior('Q'), maior('K')), V: maior('V') }; R.K = R.Q;
    const celula = (k, j) => { const cor = C[k.toLowerCase()], v = hd[k][j], usa = k === 'Q' ? j === c.i : j <= c.i, d = no('div', 'qk-cel' + (usa ? ' usa' : '')); d.dataset.k = k;
      const s = el('svg', { viewBox: '0 0 44 44', 'aria-hidden': 'true' }); el('circle', { cx: 22, cy: 22, r: 21, fill: '#070B16', stroke: '#2A3560' }, s); seta(s, [22, 22], [22 + v[0] / R[k] * 19, 22 - v[1] / R[k] * 19], cor, 2.4); el('circle', { cx: 22, cy: 22, r: 1.8, fill: '#EAF0FF' }, s);
      d.appendChild(s); d.appendChild(no('span', '', v.map(x => `<i>${fmt(x, 2)}</i>`).join(''))); return d; };
    t.appendChild(no('div', 'qk-cab')); [['Q', 'tq', 'pergunta'], ['K', 'tk', 'etiqueta'], ['V', 'tv', 'conteúdo']].forEach(([k, cl, s]) => t.appendChild(no('div', 'qk-cab', `<b class="${cl}">${k}</b> ${s}`)));
    c.words.forEach((w, j) => { t.appendChild(no('div', 'qk-pal' + (j === c.i ? ' eu' : ''), esc(w))); ['Q', 'K', 'V'].forEach(k => t.appendChild(celula(k, j))); });
    box.appendChild(t);
    box.appendChild(no('p', 'qk-nota', `Aceso: o que entra na conta de “${esc(quem)}”. O <span class="tq">q</span> dela${c.i ? `, e o <span class="tk">k</span> e o <span class="tv">v</span> dela e das palavras anteriores` : `, e o <span class="tk">k</span> e o <span class="tv">v</span> dela mesma, porque é a primeira`}. Os apagados também existem: servem à conta das outras palavras, que roda ao mesmo tempo.`));
  }

  /* ---------- 2 · comparar ---------- */
  function comparar(box, c, st, redesenha) {
    const hd = c.L.heads[c.h], q = hd.Q[c.i], nq = norma(q), eu = esc(c.words[c.i]); if (st.par == null || st.par > c.i) { st.par = c.i ? 0 : c.i; }
    const j = st.par, ele = esc(c.words[j]), kv = hd.K[j]; let k = kv.slice(), mexeu = false;
    const esq = (M - 34) / Math.max(1e-9, nq, norma(kv)), pt = v => [M + v[0] * esq, M - v[1] * esq];
    const ch = no('div', 'fchips qk-pares', '<span>comparar com:</span>' + c.words.map((w, n) => `<button data-n="${n}" data-foco="par${n}" class="${n === j ? 'on' : ''}" ${n > c.i ? 'disabled title="palavra futura: a máscara não deixa olhar"' : ''}>k de ${esc(w)}${n > c.i ? ' (futura)' : ''}</button>`).join(''));
    ch.querySelectorAll('button').forEach(b => { b.onclick = () => { st.par = +b.dataset.n; redesenha(); }; }); box.appendChild(ch);
    const duo = no('div', 'qk-duo'), esqd = no('div'), dir = no('div', 'qk-conta'), s = plano('q e k no mesmo plano, com a sombra de k sobre a linha de q'), g = el('g', {}, s);
    const pega = el('circle', { r: 20, fill: 'transparent', stroke: C.k, 'stroke-width': 1.5, 'stroke-dasharray': '4 4', class: 'qk-pega', tabindex: 0, role: 'button', 'aria-label': 'Ponta de k: arraste ou use as setas do teclado' }, s);
    esqd.appendChild(s); duo.append(esqd, dir); box.appendChild(duo);
    const casos = no('div', 'qk-casos', '<span>e se o k fosse…</span>'); esqd.appendChild(casos);
    const poe = v => { k = v; mexeu = true; pinta(); }, uq = nq > 1e-9 ? q.map(x => x / nq) : [1, 0], nk = Math.max(norma(kv), 1e-9), lado = Math.sign(kv[0] * -uq[1] + kv[1] * uq[0]) || 1;
    [['metade do tamanho', () => kv.map(x => x / 2)], ['de lado', () => [-uq[1] * nk * lado, uq[0] * nk * lado]], ['igual ao q', () => q.slice()], ['contra o q', () => uq.map(x => -x * nk)]].forEach(([n, f]) => { const b = no('button', '', n); b.type = 'button'; b.onclick = () => poe(f()); casos.appendChild(b); });
    const volta = no('button', 'volta', '↺ k de verdade'); volta.type = 'button'; volta.onclick = () => { k = kv.slice(); mexeu = false; pinta(); }; casos.appendChild(volta);
    function pinta() {
      const P = pt(k), Q = pt(q), nota = dot(q, k), t = nq > 1e-9 ? nota / nq : 0, pe = [uq[0] * t, uq[1] * t], F = pt(pe), cs = norma(k) * nq > 1e-9 ? nota / (norma(k) * nq) : 0, cor = nota < 0 ? C.menos : C.mais;
      g.replaceChildren(); const L = rotulos(), far = 400;
      el('line', { x1: M - uq[0] * far, y1: M + uq[1] * far, x2: M + uq[0] * far, y2: M - uq[1] * far, stroke: C.q, opacity: 0.3, 'stroke-dasharray': '3 6' }, g);
      el('line', { x1: M, y1: M, x2: F[0], y2: F[1], stroke: cor, 'stroke-width': 13, opacity: 0.6 }, g);
      el('line', { x1: P[0], y1: P[1], x2: F[0], y2: F[1], stroke: '#EAF0FF', 'stroke-width': 1.3, 'stroke-dasharray': '4 4', opacity: 0.8 }, g);
      seta(g, [M, M], Q, C.q, 4); seta(g, [M, M], P, C.k, 3); centro(g);
      desvia(L, [M, M], P); desvia(L, [M, M], Q);
      nome(L, g, `q de ${c.words[c.i]}`, Q, C.q, [q[0], -q[1]]); nome(L, g, mexeu ? 'k de teste' : `k de ${c.words[j]}`, P, C.k, [k[0], -k[1]]);
      if (Math.abs(t * esq) > 14) nome(L, g, 'sombra', [(M + F[0]) / 2, (M + F[1]) / 2], cor, [-(P[0] - F[0]) || uq[1], -(P[1] - F[1]) || uq[0]]);
      pega.setAttribute('cx', P[0]); pega.setAttribute('cy', P[1]);
      const S = hd.S[c.i].slice(0, c.i + 1), f = Math.sqrt(c.cfg.dh), e = S.map((x, n) => Math.exp((n === j ? nota : x) / f)), a = e[j] / e.reduce((x, y) => x + y, 0), a0 = hd.A[c.i][j];
      dir.innerHTML = `<div class="qk-dois"><div class="qk-lin"><b class="tq">q</b> de ${eu} <span class="tq">${par(q)}</span></div><div class="qk-lin"><b class="tk">k</b> ${mexeu ? 'de teste' : 'de ' + ele} <span class="tk">${par(k)}</span></div></div>
        <h4>Com números</h4>
        <div class="qk-soma">${q.map((x, n) => `<span>${n + 1}º × ${n + 1}º</span><span><i class="tq">${num(x)}</i> × <i class="tk">${num(k[n])}</i></span><span>${sinal(x * k[n])}</span>`).join('')}
          <span class="fim">soma</span><span class="fim">é a nota, <i>q · k</i></span><span class="fim">${sinal(nota)}</span></div>
        <h4>No desenho</h4>
        <div class="qk-soma"><span>q</span><span>tamanho da seta</span><span>${fmt(nq, 2)}</span><span>k</span><span>sombra dela na linha do q</span><span>${sinal(t)}</span>
          <span class="fim">vezes</span><span class="fim">a mesma nota</span><span class="fim">${sinal(nota)}</span></div>
        <p class="qk-vira">${Math.abs(cs) < 0.02 ? 'De lado, a sombra some: <b>nota zero</b>.' : cs > 0 ? 'k aponta para o lado do q: <b class="pos">nota positiva</b>.' : 'k aponta contra o q: <b class="neg">nota negativa</b>.'} O ângulo entre as setas é ${Math.round(Math.acos(Math.max(-1, Math.min(1, cs))) * 180 / Math.PI)}°, mas a nota não é o ângulo: o tamanho das setas também conta.</p>
        ${mexeu ? `<p class="qk-vira teste">Com este k, a atenção em “${ele}” ${c.i ? `seria <b>${pct(a)}</b>. No modelo, é ${pct(a0)}.` : 'continuaria em 100%: não há outra palavra para dividir.'}</p>` : ''}`;
      casos.classList.toggle('mexeu', mexeu); volta.disabled = !mexeu;
    }
    const solta = e => { if (pega.hasPointerCapture(e.pointerId)) pega.releasePointerCapture(e.pointerId); };
    const lim = v => Math.max(-(M - 12), Math.min(M - 12, v));
    pega.addEventListener('pointerdown', e => { pega.setPointerCapture(e.pointerId); e.preventDefault(); pega.focus({ preventScroll: true }); });
    pega.addEventListener('pointermove', e => { if (!pega.hasPointerCapture(e.pointerId)) return; const r = s.getBoundingClientRect(), f = LADO / r.width; poe([lim((e.clientX - r.left) * f - M) / esq, -lim((e.clientY - r.top) * f - M) / esq]); });
    pega.addEventListener('pointerup', solta); pega.addEventListener('pointercancel', solta);
    pega.addEventListener('keydown', e => { const d = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, 8], ArrowDown: [0, -8] }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); poe([0, 1].map(n => lim(k[n] * esq + d[n]) / esq)); });
    pinta();
  }

  /* ---------- 3 · repartir ---------- */
  const inteiro = x => (x >= 1000 ? Math.round(x).toLocaleString('pt-BR') : fmt(x, 2));
  function repartir(box, c) {
    const hd = c.L.heads[c.h], S = hd.S[c.i], Ss = hd.Ss[c.i], A = hd.A[c.i], eu = esc(c.words[c.i]), vis = c.words.slice(0, c.i + 1), ord = vis.map((_, j) => j).sort((a, b) => A[b] - A[a]), topo = ord[0];
    const t = no('div', 'qk-tab');
    t.innerHTML = `<table class="ftab"><tr><th>k de</th><th>nota q·k</th><th>÷ √${c.cfg.dh}</th><th>fica positivo (e<sup>x</sup>)</th><th>fatia</th></tr>${c.words.map((w, j) => j <= c.i ? `<tr data-j="${j}"><td class="w">${esc(w)}</td><td>${fmt(S[j], 2)}</td><td>${fmt(Ss[j], 2)}</td><td>${inteiro(Math.exp(Ss[j]))}</td><td class="a">${pct(A[j])}</td></tr>` : `<tr class="fut"><td class="w">${esc(w)}</td><td colspan="4">futura: fica fora (0%)</td></tr>`).join('')}</table>`;
    box.appendChild(t);
    box.appendChild(no('p', 'qk-nota', 'Fatia = o número positivo da palavra ÷ a soma de todos os positivos. Por isso as fatias sempre fecham 100%. Essa divisão se chama <b>softmax</b>.'));
    box.appendChild(no('h4', '', `Toda a atenção de “${eu}” é uma barra só`));
    const b = no('div', 'qk-barra'); vis.forEach((w, j) => { if (A[j] < 0.005) return; const p = no('div', '', `<span>${esc(w)} <b>${pct(A[j])}</b></span>`); p.style.flexGrow = A[j]; p.classList.toggle('fina', A[j] < 0.13); p.title = `${w}: ${pct(A[j])}`; b.appendChild(p); }); box.appendChild(b);
    box.appendChild(no('p', 'qk-nota', c.i ? `<b>O que é ter mais atenção?</b> É ocupar mais dessa barra. No próximo passo, ${pct(A[topo])} do que “${eu}” recebe vai sair do <span class="tv">v</span> de “${esc(c.words[topo])}”.` : `“${eu}” é a primeira palavra: só pode olhar para si mesma, então fica com 100%.`));
  }

  /* ---------- 4 · misturar ---------- */
  // a palavra e a cabeça em que a atenção sai mais repartida (maior entropia)
  function maisDividido(c) { let m = { e: -1 }; c.L.heads.forEach((hd, h) => c.words.forEach((_, i) => { if (!i) return; const e = -hd.A[i].slice(0, i + 1).reduce((s, a) => s + (a > 1e-9 ? a * Math.log(a) : 0), 0); if (e > m.e) m = { e, h, i }; })); return m; }
  function misturar(box, c, st, redesenha, animar) {
    const hd = c.L.heads[c.h], n = c.i + 1, V = hd.V, eu = esc(c.words[c.i]), real = hd.A[c.i].slice(0, n); let a = real.slice(), mexeu = false, p = animar && !W.calm() ? 0 : 3, foco = null;
    const minha = ++vez, esq = (M - 34) / Math.max(1e-9, ...V.slice(0, n).map(norma)), pt = v => [M + v[0] * esq, M - v[1] * esq], vezes = (v, x) => v.map(y => y * x), soma = (u, v) => u.map((x, m) => x + v[m]);
    const duo = no('div', 'qk-duo'), esqd = no('div'), dir = no('div', 'qk-conta'), s = plano('cada v encolhido pela sua fatia, encaixado na ponta do anterior, até o resultado'), g = el('g', {}, s), leg = no('p', 'qk-leg'), linha = no('div', 'qk-linha');
    leg.setAttribute('aria-live', 'polite'); esqd.append(s, linha, leg); duo.append(esqd, dir); box.appendChild(duo);
    linha.innerHTML = '<button type="button" class="qk-play" data-foco="play"></button><input type="range" min="0" max="3" step="0.01" aria-label="Andar na montagem do resultado">';
    const play = linha.firstChild, barra = linha.lastChild;
    const FASE = ['① cada v encolhe até a sua fatia', '② as setas encolhidas se encaixam, uma na ponta da outra', '③ do centro até o fim da fila: esse é o resultado'];
    const DITO = { r: () => `resultado = ${par(total())}: a soma das setas encolhidas`, v: j => `v de “${c.words[j]}” inteiro = ${par(V[j])}`, p: j => `${pct(a[j])} do v de “${c.words[j]}” = ${par(vezes(V[j], a[j]))}` };
    const total = () => V.slice(0, n).reduce((t, v, j) => soma(t, vezes(v, a[j])), [0, 0]);
    const aponta = (qual, j) => on => { foco = on ? [qual, j] : null; pinta(false); };
    let anda = false;
    function pinta(tudo = true) {
      g.replaceChildren(); const L = rotulos(), f1 = W.ease(Math.min(1, p)), f2 = W.ease(Math.max(0, Math.min(1, p - 1))), f3 = W.ease(Math.max(0, Math.min(1, p - 2))), R = total(), acaba = p >= 3;
      const claro = (q2, j) => !foco || (foco[0] === q2 && foco[1] === j); let ini = [0, 0]; const pecas = [];
      for (let j = 0; j < n; j++) { const t = 1 + (a[j] - 1) * f1, de = vezes(ini, f2), v = vezes(V[j], t); pecas.push([de, soma(de, v), j]); ini = soma(ini, vezes(V[j], a[j])); }
      // de baixo para cima: v inteiros (finos), resultado (faixa larga), pedaços (por cima)
      const fundo = el('g', {}, g), faixa = el('g', {}, g), cima = el('g', {}, g), txt = el('g', {}, g);
      for (let j = 0; j < n; j++) { const b = pt(V[j]); seta(fundo, [M, M], b, C.v, 1.4, { op: claro('v', j) && foco ? 1 : 0.45, traco: '5 4', info: aponta('v', j), nome: 'v' + j, toque: 16 }); el('circle', { cx: b[0], cy: b[1], r: 5, fill: 'none', stroke: C.v, opacity: 0.7, 'pointer-events': 'none' }, fundo); }
      if (f3 > 0) { const b = pt(vezes(R, f3)); seta(faixa, [M, M], b, C.o, 11, { op: claro('r') ? 0.85 : 0.3, info: aponta('r'), nome: 'r', toque: 42 }); }
      pecas.forEach(([x, y, j]) => { if (a[j] < 0.005 && f1 > 0.98) return; seta(cima, pt(x), pt(y), C.v, 3.5, { op: claro('p', j) ? 1 : 0.3, info: aponta('p', j), nome: 'p' + j, toque: Math.max(6, 26 - 5 * j) }); });
      centro(g); g.appendChild(txt); if (f3 > 0) desvia(L, [M, M], pt(R)); pecas.forEach(([x, y]) => desvia(L, pt(x), pt(y)));
      if (f3 > 0.9) nome(L, txt, 'resultado', pt(R), C.o, [R[0], -R[1]]);
      for (let j = 0; j < n; j++) nome(L, txt, n > 4 ? c.words[j] : `v de ${c.words[j]}`, pt(V[j]), C.v, [V[j][0], -V[j][1]]);
      if (f1 > 0.98) pecas.forEach(([x, y, j]) => { const A1 = pt(x), B1 = pt(y); if (Math.hypot(B1[0] - A1[0], B1[1] - A1[1]) < (n > 4 ? 40 : 16)) return; nome(L, txt, pct(a[j]), [(A1[0] + B1[0]) / 2, (A1[1] + B1[1]) / 2], '#EAF0FF', [B1[1] - A1[1], A1[0] - B1[0]]); });
      leg.textContent = foco ? DITO[foco[0]](foco[1]) : acaba ? 'passe o mouse (ou toque) numa seta ou numa linha da conta' : FASE[Math.min(2, Math.floor(p))];
      barra.value = p; barra.setAttribute('aria-valuetext', FASE[Math.min(2, Math.floor(p))]); play.textContent = anda ? '❚❚' : p >= 3 ? '↻' : '▶'; play.setAttribute('aria-label', anda ? 'Pausar' : p >= 3 ? 'Ver a montagem de novo' : 'Continuar');
      dir.querySelectorAll('[data-l]').forEach(x => x.classList.toggle('hl', !!foco && (foco[0] === 'r' ? x.dataset.l === 'r' : x.dataset.l === String(foco[1]))));
      if (tudo) numeros();
    }
    function numeros() {
      for (let j = 0; j < n; j++) { const l = dir.querySelector(`[data-l="${j}"]`); l.querySelector('.f').textContent = pct(a[j]); l.querySelector('.r').textContent = par(vezes(V[j], a[j])); const i = l.querySelector('input'); if (document.activeElement !== i || !mexeu) i.value = Math.round(a[j] * 100); i.setAttribute('aria-valuetext', pct(a[j])); }
      dir.querySelector('[data-l=r] .r').textContent = par(total());
      const m = a.indexOf(Math.max(...a)), w = esc(c.words[m]);
      dir.querySelector('.qk-vira').innerHTML = n === 1 ? `Só há uma palavra, então o resultado é o próprio <span class="tv">v</span> dela.` : a[m] > 0.9 ? `Com ${pct(a[m])} em “${w}”, o resultado sai <b>quase igual</b> ao <span class="tv">v</span> de “${w}”. Não é erro: aqui “${eu}” recebe quase só o recado de “${w}”.` : `O resultado fica <b>entre</b> os <span class="tv">v</span>. Quem tem a fatia maior puxa mais: “${w}”, com ${pct(a[m])}.`;
      dir.querySelector('.volta').disabled = !mexeu;
    }
    dir.innerHTML = `<h4>Mude as fatias e veja o resultado andar</h4><div class="qk-fatias">${c.words.slice(0, n).map((w, j) => `<div class="qk-fat" data-l="${j}"><b>${esc(w)}</b><input type="range" min="0" max="100" ${n < 2 ? 'disabled' : ''} aria-label="Fatia de ${esc(w)}"><span class="f"></span><span class="c"><span class="m">× ${par(V[j])} =</span> <span class="r"></span></span></div>`).join('')}
      <div class="qk-fat fim" data-l="r"><b>soma</b><span class="c"><span class="m">resultado =</span> <span class="r"></span></span></div></div><p class="qk-vira"></p><div class="qk-casos"><button type="button" class="volta">↺ atenção de verdade</button></div>`;
    dir.querySelector('.volta').onclick = () => { a = real.slice(); mexeu = false; pinta(); };
    const d = maisDividido(c); if (d.h != null && (d.h !== c.h || d.i !== c.i)) { const b = no('button', '', `ver a mais dividida: “${esc(c.words[d.i])}”, cabeça ${d.h + 1} ▸`); b.type = 'button'; b.onclick = () => redesenha({ tok: d.i, head: d.h }); dir.querySelector('.qk-casos').appendChild(b); }
    dir.querySelectorAll('[data-l]').forEach(l => { const j = l.dataset.l, f = j === 'r' ? aponta('r') : aponta('p', +j); l.addEventListener('pointerenter', () => { if (p >= 3) f(true); }); l.addEventListener('pointerleave', () => f(false));
      const i = l.querySelector('input'); if (i) i.addEventListener('input', () => { const x = i.value / 100, r = a.reduce((t, y, m) => t + (m === +j ? 0 : y), 0); a = a.map((y, m) => (m === +j ? x : r > 1e-6 ? (y / r) * (1 - x) : (1 - x) / (n - 1))); mexeu = true; para(); p = 3; foco = null; pinta(); }); });
    let corrida = 0; const para = () => { corrida++; anda = false; };
    function toca() { const de = p >= 3 ? 0 : p, eu2 = ++corrida; anda = true; foco = null; W.anim((3 - de) * 1300, k => { if (minha !== vez || eu2 !== corrida) return; p = de + (3 - de) * k; if (k >= 1) anda = false; pinta(false); }); }
    play.onclick = () => { if (anda) { para(); pinta(false); } else toca(); };
    barra.addEventListener('input', () => { para(); foco = null; p = +barra.value; pinta(false); });
    pinta(); if (p < 3) toca();
  }

  /* ---------- 5 · somar ---------- */
  function somar(box, c) {
    const L = c.L, eu = esc(c.words[c.i]), dh = c.cfg.dh, junta = L.concat[c.i], rec = L.attnOut[c.i], novo = L.res1[c.i], antes = novo.map((x, n) => x - rec[n]), d = novo.length, porLinha = innerWidth < 640 && d > 8 ? d / 2 : d;
    const fila = (cls, tit, v, meu) => { const f = no('div', 'qk-fila ' + cls, `<div class="qk-tit">${tit}</div>`), r = no('div', 'qk-nums'); r.style.gridTemplateColumns = `repeat(${porLinha}, minmax(0, 1fr))`; v.forEach((x, n) => { const e = no('span', meu && meu(n) ? 'meu' : '', fmt(x, 2)); r.appendChild(e); }); f.appendChild(r); return f; };
    const t = no('div', 'qk-pilha'), sinalE = s => no('div', 'qk-op', s);
    t.append(fila('res', `<b class="to">resultados das ${c.cfg.H} cabeças</b>, lado a lado. Aceso: o da cabeça ${c.h + 1}, do passo 4`, junta, n => Math.floor(n / dh) === c.h),
      sinalE('× W<sub>O</sub>: mistura as cabeças e devolve o tamanho da palavra'),
      fila('rec', `<b class="to">recado</b> da atenção para “${eu}”`, rec), sinalE('+'), fila('ant', `<b>“${eu}”</b> como chegou neste bloco`, antes), sinalE('='), fila('nov', `<b>“${eu}”</b> depois de ouvir a frase`, novo));
    box.appendChild(t);
    box.appendChild(no('p', 'qk-nota', `Leia em pé: cada número do recado é somado ao número de “${eu}” logo abaixo dele. “${eu}” não vira outra palavra: guarda o que era e ganha o que ouviu.`));
  }

  /* ---------- a seção inteira ---------- */
  const TEXTO = c => { const eu = esc(c.words[c.i]); return [
    `<b>Sim, os três existem ao mesmo tempo, em todas as palavras.</b> O vetor de cada palavra passa por três matrizes de uma vez. O que muda é a hora de usar: o <span class="tq">q</span> é comparado com os <span class="tk">k</span>, por isso os dois dividem um plano. O <span class="tv">v</span> não é comparado com ninguém: espera, no plano dele, até o passo 4.`,
    `O <b>produto interno</b> recebe duas setas e devolve <b>um número só</b>: a nota. Multiplique os primeiros números, multiplique os segundos e some. <b>Arraste a ponta do <span class="tk">k</span></b> e veja a nota mudar.`,
    `“${eu}” tem 100% de atenção para dividir. Quanto maior a nota de uma palavra, maior a fatia que ela leva.`,
    `Agora entram os <span class="tv">v</span>. Cada um encolhe até a sua fatia, e as setas encolhidas se encaixam. Do centro até o fim da fila está o <span class="to">resultado</span>.`,
    `Para que serve o <span class="to">resultado</span>? É o <b>recado</b> que “${eu}” recebe desta cabeça. Ele se junta aos recados das outras cabeças e é somado ao vetor de “${eu}”.`]; };
  /* box: onde montar · c: W.S já resolvido (figCtx) · st: { stage, par } · troca({tok, head}): muda a palavra ou a cabeça na página toda */
  W.qkvPassos = (box, c, st, troca) => {
    const vai = (n, anima) => { const f = document.activeElement && box.contains(document.activeElement) && document.activeElement.dataset.foco; monta(n, anima); const b = f && box.querySelector(`[data-foco="${f}"]`); if (b) b.focus({ preventScroll: true }); };
    function monta(n, anima) {
      vez++; st.stage = n; box.replaceChildren();
      const abas = no('div', 'qk-passos', NOMES.map((t, k) => `<button type="button" data-foco="p${k}" class="${k === n ? 'on' : k < n ? 'done' : ''}" ${k === n ? 'aria-current="step"' : ''}><b>${k + 1}</b> ${t}</button>`).join('')); abas.querySelectorAll('button').forEach((b, k) => { b.onclick = () => vai(k, true); }); box.appendChild(abas);
      box.appendChild(no('p', 'fexpl', TEXTO(c)[n])); const f = no('div', 'fig qk-fig'); f.appendChild(no('h4', 'qk-nome', `${n + 1} · ${TITULO[n]}`)); box.appendChild(f);
      [nascer, comparar, repartir, misturar, somar][n](f, c, st, o => (o ? troca(o) : vai(n, false)), anima);
      const pe = no('div', 'qk-pe'); if (n) { const b = no('button', 'fgo', `◂ ${NOMES[n - 1]}`); b.onclick = () => segue(n - 1); pe.appendChild(b); } if (n < 4) { const b = no('button', 'fgo', `próximo: ${NOMES[n + 1]} ▸`); b.onclick = () => segue(n + 1); pe.appendChild(b); } box.appendChild(pe);
    }
    const segue = n => { vai(n, true); if (box.getBoundingClientRect().top < 60) box.scrollIntoView({ block: 'start' }); const b = box.querySelector(`[data-foco="p${n}"]`); if (b) b.focus({ preventScroll: true }); };
    monta(st.stage, false);
  };
})();
