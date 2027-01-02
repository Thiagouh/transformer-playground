/* Transformer 3D — cenas de aprofundamento. Cada etapa do mapa abre uma cena própria, contada em passos.
   Regra: posições, comprimentos e alturas vêm de números calculados pelo motor. Quando um vetor de 4D
   aparece em 3D, a cena usa uma projeção linear (PCA) e avisa na narração. */
(function () {
  'use strict';
  const { E, M, T3 } = W, V = M.VOCAB, COL = W.COL, $ = W.$, fmt = W.fmt;
  const AR = W.arrow, LB = W.label;

  /* ================= estrutura comum ================= */
  let D = null; // cena atual: { def, k, ctx, g }
  // a lista lateral (rail) termina antes do quadro de texto, que cresce de baixo para cima; sem espaço, ela some (os pontinhos embaixo também navegam)
  function fitRail() {
    const rl = $('#rail'); if (!rl || rl.hidden) return;
    rl.style.maxHeight = ''; rl.style.minHeight = ''; rl.classList.remove('cramped');
    const n = $('#narr'), nr = n && !n.hidden ? n.getBoundingClientRect() : null, rr = rl.getBoundingClientRect();
    if (!nr || nr.height < 2 || rr.width < 2 || nr.left > rr.right || nr.bottom < rr.top) return;
    const room = Math.floor(nr.top - rr.top - 12);
    if (room < 110) { rl.classList.add('cramped'); return; }
    if (room < rr.height) { rl.style.maxHeight = room + 'px'; rl.style.minHeight = '0'; const cur = rl.querySelector('.ri.on'); if (cur) cur.scrollIntoView({ block: 'nearest' }); }
  }
  W.fitRail = fitRail;
  // a pílula de dúvida desce uma linha quando os botões de palavra, cabeça e bloco chegam até ela
  function fitFaq() {
    const f = $('#faqref'), c = $('#chips'); if (!f || f.hidden) return; f.style.top = '';
    if (innerWidth <= 640) return; // no celular ela fica embaixo, perto do texto
    const a = f.getBoundingClientRect(), b = c.getBoundingClientRect();
    if (b.height > 2 && a.left < b.right + 8 && a.top < b.bottom) f.style.top = Math.round(b.bottom + 8) + 'px';
  }
  // celular: a dúvida e o botão principal moram na linha do título do quadro, sempre à vista; o texto rola embaixo dela
  function cabecalho() {
    const n = $('#narr'), nk = $('#nk'), f = $('#faqref'), a = $('#nact');
    if (W.celular) { if (f.parentElement !== nk) nk.append(f); if (a.parentElement !== nk) nk.append(a); n.scrollTop = 0; }
    else { if (f.parentElement === nk) n.before(f); if (a.parentElement === nk) $('#nquiz').before(a); }
  }
  // na fileira que desliza, o botão escolhido fica à vista. A posição sobrevive à troca de escolha, para a fileira não pular
  let rolou = 0;
  function alinhaChips() {
    const c = $('#chips'); if (!W.celular) return; c.scrollLeft = rolou;
    const b = c.querySelectorAll('.on'), r = c.getBoundingClientRect(), q = [...b].map(x => x.getBoundingClientRect()), fora = q.findIndex(x => x.left < r.left || x.right > r.right);
    if (q.length === 1 && fora === 0) c.scrollLeft += q[0].left - r.left - (r.width - q[0].width) / 2;
    c.classList.toggle('mais', c.scrollWidth > c.clientWidth + 4);
  }
  $('#chips').addEventListener('scroll', e => { if (e.target.childElementCount) rolou = e.target.scrollLeft; }, { passive: true });
  // enquadra o conteúdo da etapa na parte da tela que os painéis deixam livre (ver frame.js)
  function frame(ms) {
    if (!D || D.def.selfFrame || W.C.touched) return;
    const a = D.def.view(ctxFull()), v = W.fitView(D.g, a.th, a.ph, { points: D.pts }), o = W.C.goal; if (!v) return;
    const same = o && D.framed && Math.abs(o.r / v.r - 1) < 0.03 && o.t.distanceTo(v.t) < v.r * 0.03;
    if (!same) W.fly(v, ms);
    D.framed = true;
  }
  W.remede = () => { if (D && D.framed && !D.def.selfFrame) { D.pts = W.pointsOf(D.g); frame(500); } }; // o conteúdo cresceu depois de enquadrado (filme do treino)
  { const n = document.getElementById('narr'); if (n && typeof ResizeObserver === 'function') new ResizeObserver(() => { fitRail(); if (D && D.framed) W.refit(500); }).observe(n); } // a fórmula chega depois do texto e muda a altura do quadro
  addEventListener('resize', () => requestAnimationFrame(() => { if (D) { cabecalho(); alinhaChips(); } fitFaq(); fitRail(); }));
  function dive(name, def) {
    W.scenes[name] = {
      kind: 'dive', no2d: !!def.no2d, flat: !!def.flat, def,
      enter(o = {}) {
        W.grid.visible = def.grid !== false; W.gridWanted = def.grid !== false; stopPlay();
        const ctx = Object.assign({}, o, { l: o.layer || 0, final: !!o.final, norm2: !!o.norm2 });
        if (o.tok != null) W.S.tok = o.tok; if (o.head != null) W.S.head = o.head;
        D = { name, def, k: o.step || 0, ctx, refaz() { if (def.beforeRender) def.beforeRender(); D.mesmo = true; try { desenha(true); } finally { D.mesmo = false; } }, repete: () => W.H.replay(), para: stopPlay }; TL = D;
        W.curStep = () => (D ? D.k : 0);
        if (def.enter) def.enter(ctxFull());
        W.C.touched = false; render(true);
        if (def.selfFrame) W.fly(def.view(ctxFull()), 1500);
      },
      leave() { stopPlay(); if (def.leave) def.leave(); if (def.beforeRender) def.beforeRender(); D = TL = null; $('#rail').hidden = true; if (W.lugar) W.lugar.esconde(); },
      key(e) {
        if (e.key === ' ') { togglePlay(); return true; }
        if (e.key === 'ArrowRight') { stepBy(D.k + 1); return true; }
        if (e.key === 'ArrowLeft') { stepBy(D.k - 1); return true; }
        if ((e.key === '.' || e.key === ',') && !$('#tempo').hidden) { pulaFase(e.key === '.' ? 1 : -1); return true; }
        if (e.key === 'Escape') { W.back(); return true; }
        if (/^[1-8]$/.test(e.key) && def.tokens && +e.key <= W.S.words.length) { W.S.tok = +e.key - 1; render(false); return true; }
        return false;
      },
      onExplain() { if (D && def.onExplain) def.onExplain(); requestAnimationFrame(() => W.refit(500)); },
      refit: ms => frame(ms),
      // pedido da pessoa (⌖): voa sempre. O refit não serve: ele pula as Camadas (selfFrame) e compara com o último voo, não com onde a câmera está agora
      recenter() { if (!D) return; if (def.selfFrame) W.fly(def.view(ctxFull()), 600); else { D.framed = false; frame(600); } },
    };
  }
  function stepsOf() { return typeof D.def.steps === 'function' ? D.def.steps(ctxFull()) : D.def.steps; }
  function ctxFull() {
    const c = D.ctx, tr = W.S.tr; if (!tr) return Object.assign(c, { k: D.k }); // outro modelo aberto antes de o GPT terminar de treinar
    const T = tr.T;
    return Object.assign(c, { k: D.k, tr, T, words: W.S.words, ids: W.S.ids, i: Math.min(W.S.tok, T - 1), h: W.S.head, L: tr.layers[c.l], blk: W.S.model.blocks[c.l] });
  }
  const stepBy = k => { stopPlay(); stepTo(k); }; // passo dado à mão pausa a reprodução automática
  function stepTo(k) { if (!D) return; const n = stepsOf().length; if (k < 0 || k >= n) return; if (D.def.anda) { W.C.touched = false; W.C.goal = null; } // no mapa cada passo é outro lugar: a câmera vai junto, mesmo que a pessoa a tenha movido
    const fresh = k === D.k + 1 || (!!D.def.passagem && k > Math.max(0, D.k)); // no mapa, chegar a uma parada mais à frente, por clique ou por ponto, também mostra a conta acontecendo
    D.k = k; render(fresh); }
  function desenha(anim) {
    W.clearAnims(); W.clear(W.root); W.pickables = []; W.note(''); const g = new T3.Group(); W.root.add(g); D.g = g;
    D.fases = []; D.duas = !!D.def.flat; D.base = W.tempo.t; W.conta(''); W.tempo.livre = W.calm(); D.def.build(g, D.k, anim, ctxFull()); W.tempo.livre = false;
    D.total = Math.max(D.animMs || 0, W.tempo.fim() - D.base); if (D.def.flat && !D.fases.length) D.fases.push({ t: 0, nome: 'os números chegam ao lugar' });
  }
  /* ---------- a linha do tempo da conta: parar, voltar, arrastar; e uma frase dizendo o que está acontecendo ---------- */
  const TP = $('#tpos'); let TL = null, contaAgora = '', arrasta = false; // TL: a cena dona da linha agora (uma etapa daqui ou uma parada do mapa do GPT), com base, total, fases, refaz, repete e para
  W.fase = (ms, nome, duas) => { if (TL && TL.fases) { TL.fases.push({ t: ms, nome }); if (duas) TL.duas = true; } };       // a partir de ms, esta é a frase
  W.conta = t => { contaAgora = t; };                                                  // a conta do momento, com os números dela
  const passado = () => (TL ? Math.min(TL.total, W.tempo.t - TL.base) : 0);
  function montaTempo() {
    const el = $('#tempo'); el.hidden = !(TL.total >= 1200 && TL.fases.length); TL.pintou = ''; if (el.hidden) return; $('#tfase').classList.toggle('duas', TL.duas); // o lugar da conta fica reservado: aparecer e sumir empurraria o quadro e a câmera
    const L = TL.fases.sort((a, b) => a.t - b.t), m = $('#tmarcas'); m.replaceChildren(...L.filter((f, i) => i && f.t < TL.total * 0.985 && L.length < 26).map(f => { const i = document.createElement('i'); i.style.left = 100 * f.t / TL.total + '%'; return i; }));
    if (W.calm()) W.tempo.avanca(TL.base + TL.total + 1); mostraTempo();
  }
  function mostraTempo() {
    if (!TL || $('#tempo').hidden) return; const t = passado(), fim = t >= TL.total - 1, f = TL.fases.filter(q => q.t <= t + 1).pop(), est = fim ? 'fim' : W.tempo.pausado ? 'parado' : 'toca', txt = fim ? 'Pronto. Arraste a barra para rever.' : f ? f.nome : '';
    if (!arrasta) TP.value = Math.round(1000 * t / TL.total); $('#tempo').style.setProperty('--p', t / TL.total);
    const chave = est + txt + (fim ? '' : contaAgora); if (chave === TL.pintou) return; TL.pintou = chave;
    const b = $('#tplay'); b.textContent = { fim: '↻', parado: '▶', toca: '❚❚' }[est]; b.setAttribute('aria-label', { fim: 'Repetir a conta', parado: 'Continuar a conta', toca: 'Pausar a conta' }[est]); b.title = b.getAttribute('aria-label');
    const e = $('#tfase'), l = document.createElement('span'); l.textContent = txt; l.title = txt; e.replaceChildren(l); if (!fim && contaAgora) { const c = document.createElement('code'); c.textContent = contaAgora; e.append(c); }
    TP.setAttribute('aria-valuetext', txt + (!fim && contaAgora ? '. ' + contaAgora : ''));
  }
  // para trás não existe: redesenha do começo e anda até o ponto pedido, no mesmo quadro
  function vaiPara(ms) { if (ms < passado() - 1) TL.refaz(); W.tempo.avanca(TL.base + ms); }
  // vírgula e ponto: uma frase para trás ou para a frente, e para ali
  function pulaFase(d) { const t = passado(), F = TL.fases, alvo = d > 0 ? F.find(f => f.t > t + 5) : F.slice().reverse().find(f => f.t < t - 250); TL.para(); vaiPara(alvo ? alvo.t + 2 : d > 0 ? TL.total + 1 : 0); W.tempo.pausado = passado() < TL.total - 1; mostraTempo(); }
  let pede = null; TP.addEventListener('input', () => { if (!TL) return; TL.para(); arrasta = true; const novo = pede == null; pede = TP.value / 1000 * TL.total; if (novo) requestAnimationFrame(() => { if (TL && pede != null) { vaiPara(pede); W.tempo.pausado = pede < TL.total - 1; mostraTempo(); } pede = null; }); });
  TP.addEventListener('change', () => { arrasta = false; });
  $('#tplay').onclick = () => { if (!TL) return; if (passado() >= TL.total - 1) { if (W.calm()) { vaiPara(0); W.tempo.pausado = false; } else TL.repete(); } else { W.tempo.pausado = !W.tempo.pausado; if (W.tempo.pausado) TL.para(); } mostraTempo(); };
  // o mapa do GPT não é uma sequência de etapas: ele empresta a mesma linha do tempo e a mostra dentro do próprio quadro
  const casa = document.createComment('tempo'); $('#tempo').before(casa);
  W.linha = {
    abre(o, antesDe) { if (!antesDe.previousElementSibling || antesDe.previousElementSibling.id !== 'tempo') antesDe.before($('#tempo')); TL = Object.assign({ fases: [], total: 0, base: W.tempo.t, duas: true }, o); W.conta(''); W.tempo.livre = W.calm(); TL.monta(); W.tempo.livre = false; TL.total = W.tempo.fim() - TL.base; montaTempo(); },
    recomeca() { TL.fases = []; TL.base = W.tempo.t; W.conta(''); W.tempo.livre = W.calm(); TL.monta(); W.tempo.livre = false; TL.total = W.tempo.fim() - TL.base; },
    fim() { W.tempo.avanca(TL.base + TL.total + 1); mostraTempo(); }, dura: () => (TL ? TL.total : 0),
    fecha() { TL = null; $('#tempo').hidden = true; casa.after($('#tempo')); },
    pula: d => { if ($('#tempo').hidden) return false; pulaFase(d); return true; },
  };
  W.frameHooks.add(mostraTempo);
  function render(fresh) {
    if (D.def.beforeRender) D.def.beforeRender(); D.animMs = 0;
    W.tomDaCena(D.def.color); if (W.lugar) W.lugar.mostra(); // antes de desenhar: o quadrinho ocupa um canto do lugar livre
    const draw = desenha;
    const c = ctxFull(), measure = (fresh || D.def.passagem) && !D.def.selfFrame;
    draw(fresh && !measure); // mede o desenho já pronto; a versão animada vem depois, com a câmera no lugar certo
    const steps = stepsOf(), st = steps[D.k];
    W.poeTexto($('#dtitle'), typeof D.def.title === 'function' ? D.def.title(c) : D.def.title);
    $('#dtitle').title = $('#dtitle').textContent; // se a barra cortar o título com reticências, passar o mouse mostra inteiro
    [$('#faqref'), $('#nact')].forEach(e => { if (e && e.parentElement === $('#nk')) $('#narr').after(e); }); // guardados antes de o título ser reescrito
    $('#nk').innerHTML = `<span class="nkt">${W.esc($('#dtitle').textContent)}</span><span>${D.k + 1} / ${steps.length}</span>`; // em tela estreita o título sai da barra de cima e aparece aqui
    W.poeTexto($('#ntxt'), W.dimText(typeof st.txt === 'function' ? st.txt(c) : st.txt));
    W.tex($('#ntex'), W.dimTex(typeof st.tex === 'function' ? st.tex(c) : st.tex || ''));
    const ana = st.ana !== undefined ? st.ana : (Array.isArray(D.def.ana) ? D.def.ana[D.k] : D.def.ana), at = typeof ana === 'function' ? ana(c) : ana;
    $('#nana').hidden = !at; W.poeAna($('#nanat'), at, W.dimText);
    const act = st.act ? (typeof st.act === 'function' ? st.act(c) : st.act) : null, ab = $('#nact');
    ab.hidden = !act; if (act) { ab.textContent = W.celular && act.curto ? act.curto : act.label; ab.setAttribute('aria-label', act.label); ab.onclick = act.fn; }
    const pd = $('#npede'); pd.hidden = !st.pede; if (st.pede) { pd.textContent = st.pede.label; pd.style.minWidth = ''; pd.onclick = () => st.pede.fn(pd); } // o que o texto pede para fazer fica logo abaixo dele
    const qz0 = st.quiz ? (typeof st.quiz === 'function' ? st.quiz(c) : st.quiz) : null, qz = qz0 && Object.assign({}, qz0, { q: W.dimText(qz0.q), opts: qz0.opts.map(W.dimText) }), qb = $('#nquiz'); qb.hidden = !qz; qb.replaceChildren();
    if (D.lido !== D.k) { D.lido = D.k; W.chega($('#nk'), $('#ntxt'), $('#ntex'), $('#nana'), $('#nact')); } // só quando o passo muda; trocar de palavra não pisca o texto
    if (qz) { const q = document.createElement('button'); q.className = 'qq'; q.textContent = 'Pergunta rápida ▸'; q.onclick = () => { qb.classList.toggle('open'); q.textContent = qb.classList.contains('open') ? 'Pergunta rápida: ' + qz.q : 'Pergunta rápida ▸'; }; qb.classList.remove('open'); qb.append(q); const fb = document.createElement('div'); fb.className = 'qfb';
      qz.opts.forEach((o, n) => { const b = document.createElement('button'); b.className = 'qopt'; b.textContent = o; b.onclick = () => { [...qb.querySelectorAll('.qopt')].forEach((x, m) => x.classList.toggle('ok', m === qz.ok)); if (n !== qz.ok) b.classList.add('bad'); fb.textContent = (n === qz.ok ? 'Isso! ' : 'Quase. ') + (typeof qz.why === 'function' ? qz.why(n) : qz.why); }; qb.append(b); }); qb.append(fb); }
    W.passos('#sdots', steps.map((s, k) => ({ nome: s.nome || '', reg: s.reg || '', cor: D.def.color, texto: () => (typeof s.txt === 'function' ? s.txt(Object.assign({}, ctxFull(), { k })) : s.txt) })), D.k, stepBy);
    const ch = $('#chips'); ch.replaceChildren();
    if (D.def.tokens) c.words.forEach((w, i) => { const b = document.createElement('button'); b.className = 'chip' + (i === c.i ? ' on' : ''); b.textContent = w; b.style.setProperty('--c', W.tokColor(i)); b.onclick = () => { W.S.tok = i; render(false); }; ch.append(b); });
    const on = v => (typeof v === 'function' ? v(c) : v);
    if (on(D.def.heads)) { const sep = document.createElement('span'); sep.className = 'sep'; ch.append(sep); [...Array(W.S.model.cfg.H).keys()].forEach(h => { const b = document.createElement('button'); b.className = 'chip head' + (h === c.h ? ' on' : ''); b.textContent = `cabeça ${h + 1}`; b.onclick = () => { W.S.head = h; render(false); }; ch.append(b); }); }
    if (D.def.chips) D.def.chips(ch, c);
    if (W.setFaqRef) W.setFaqRef(typeof D.def.faq === 'function' ? D.def.faq(c) : D.def.faq || null);
    const rl = $('#rail'); if (D.def.rail) { rl.hidden = false; rl.innerHTML = D.def.rail(c); rl.setAttribute('aria-label', 'Onde estou no Transformer'); const on = rl.querySelector('.ri.on'); if (on) on.scrollIntoView({ block: 'nearest' }); [...rl.querySelectorAll('[data-k]')].forEach(b => { b.onclick = () => { stopPlay(); stepTo(+b.dataset.k); }; }); } else rl.hidden = true;
    if (on(D.def.layers)) { const sep = document.createElement('span'); sep.className = 'sep'; ch.append(sep); [...Array(W.S.model.cfg.L).keys()].forEach(l => { const b = document.createElement('button'); b.className = 'chip head' + (l === c.l ? ' on' : ''); b.textContent = `bloco ${l + 1}`; b.onclick = () => { D.ctx.l = l; W.curOpts = Object.assign({}, W.curOpts, { layer: l }); render(false); }; ch.append(b); }); }
    if (W.updateBack) W.updateBack();
    $('#sprev').disabled = D.k === 0; $('#snext').disabled = D.k === steps.length - 1;
    document.querySelectorAll('#chips .chip').forEach(b => b.setAttribute('aria-pressed', b.classList.contains('on')));
    cabecalho(); alinhaChips();
    requestAnimationFrame(fitRail); fitFaq(); if (W.lugar) W.lugar.encaixa();
    if (!D.def.selfFrame) D.pts = W.pointsOf(D.g); // guardado: durante a animação as setas ainda estão curtas
    const viagem = D.framed ? 900 : 1500, alto = $('#narr').offsetHeight; fitRail(); frame(viagem);
    if (measure) { if (D.def.beforeRender) D.def.beforeRender(); draw(true); if (!fresh) W.tempo.avanca(D.base + D.total + 1); } // quem volta a uma parada a encontra pronta, com a linha do tempo no fim
    montaTempo(); if ($('#narr').offsetHeight !== alto) { fitRail(); fitFaq(); if (!D.def.selfFrame) frame(viagem); } // a linha do tempo entrou ou saiu: o espaço livre mudou
    if (D.def.afterRender) D.def.afterRender(c, fresh);
  }
  $('#sprev').onclick = () => { if (D) stepBy(D.k - 1); }; $('#snext').onclick = () => { if (D) stepBy(D.k + 1); }; // fora de uma etapa (mapa) os botões ficam escondidos, mas não podem quebrar
  // reprodução automática dos passos, com velocidade
  let playT = null, playing = false;
  function stopPlay() { playing = false; clearTimeout(playT); W.playIcon($('#splay'), false); }
  function schedule() {
    clearTimeout(playT); if (!playing || !D) return;
    const steps = stepsOf(), st = steps[D.k], c = ctxFull(), t = (typeof st.txt === 'function' ? st.txt(c) : st.txt) || '';
    const ms = Math.max(3800, 1600 + t.length * 42, (D.animMs || 0) + 1500) / W.S.speed;
    playT = setTimeout(() => { if (!playing || !D) return; if (D.k >= stepsOf().length - 1) { stopPlay(); return; } stepTo(D.k + 1); schedule(); }, ms);
  }
  function togglePlay() { if (playing) { stopPlay(); return; } if (!D) return; playing = true; W.playIcon($('#splay'), true); if (D.k >= stepsOf().length - 1) { D.k = -1; stepTo(0); } schedule(); }
  $('#splay').onclick = togglePlay;
  $('#sspeed').onchange = e => { W.S.speed = +e.target.value; const ms = $('#speed'); if (ms) ms.value = e.target.value; if (playing) schedule(); };
  $('#back').onclick = () => W.back();

  /* ---------- utilidades ---------- */
  const v3 = (a, s = 1) => [a[0] * s, a[1] * s, a.length > 2 ? a[2] * s : 0];
  // seta que cresce da origem até o destino, se "fresh"
  function grow(parent, a, b, col, o, fresh, delay = 0) {
    const ar = AR(a, fresh ? a.map((x, j) => x + (b[j] - x) * 0.001) : b, col, o); parent.add(ar);
    if (fresh) W.anim(700, t => { const k = W.ease(t); ar.userData.set(a, a.map((x, j) => x + (b[j] - x) * Math.max(0.001, k))); }, null, delay);
    return ar;
  }
  function moveArrow(ar, from, to, delay = 0, dur = 800) { W.anim(dur, t => { const k = W.ease(t); ar.userData.set(from[0].map((x, j) => x + (to[0][j] - x) * k), from[1].map((x, j) => x + (to[1][j] - x) * k)); }, null, delay); }
  function pop(obj, fresh, delay = 0) { if (!fresh) return obj; const s0 = obj.scale.clone(); W.anim(450, t => { const k = t < 1 ? 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2) : 1; obj.scale.set(s0.x * Math.max(1e-3, k), s0.y * Math.max(1e-3, k), s0.z * Math.max(1e-3, k)); }, null, delay); return obj; }
  function txt(parent, s, p, o = {}) { const l = LB(W.dimText(s), Object.assign({ size: 0.4, mono: true }, o)); l.position.set(...p); parent.add(l); return l; }
  // projeção linear 4D → 3D (componentes do PCA, sem centralizar, para que somas de vetores continuem somas)
  function linProj(fit, R = 4.5) {
    const p = E.pca(fit, 3), comps = p.components.slice(); while (comps.length < 3) comps.push(new Array(fit[0].length).fill(0));
    let m = 1e-9; fit.forEach(v => comps.forEach(c => { m = Math.max(m, Math.abs(E.dot(v, c))); }));
    const s = R / m; return { P: v => [E.dot(v, comps[0]) * s, E.dot(v, comps[1]) * s, E.dot(v, comps[2]) * s], s, explained: p.explained.reduce((a, b) => a + b, 0) };
  }
  function axes3(parent, R = 5.5) { [[R, 0, 0], [0, R, 0], [0, 0, R]].forEach(a => { const l = W.line([a.map(x => -x), a], '#3A4670', { op: 0.6, dash: 0.25 }); l.userData.nofit = true; parent.add(l); }); }
  const pm = (rows, d = 2) => '\\begin{pmatrix}' + rows.map(r => r.map(x => fmt(x, d)).join(' & ')).join(' \\\\ ') + '\\end{pmatrix}';
  // vetor comprido (modelos médio e grande): só o começo e o fim, para a fórmula não encolher até sumir
  const vec = (v, d = 2) => '(' + (v.length > 6 ? v.slice(0, 3).map(x => fmt(x, d)).concat('\\dots', fmt(v[v.length - 1], d)) : v.map(x => fmt(x, d))).join(';\\ ') + ')';
  const wq = s => `\\text{“${s}”}`;
  function plane2D(parent, center, size, color, name) { const pl = W.plane(size, color, { div: 8 }); pl.position.set(...center); parent.add(pl); if (name) txt(parent, name, [center[0] - size / 2 + 1.0, center[1] + size / 2 + 0.4, center[2]], { color, size: 0.5, mono: false, weight: 700 }); return pl; }
  function hull(P) { const pts = P.map(p => p.slice()).sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (pts.length < 3) return pts; const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const lo = [], up = []; pts.forEach(p => { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }); pts.slice().reverse().forEach(p => { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }); return lo.slice(0, -1).concat(up.slice(0, -1)); }
  function polygon(parent, pts, color, op = 0.14) { if (pts.length < 3) return; const sh = new T3.Shape(pts.map(p => new T3.Vector2(p[0], p[1]))); const m = new T3.Mesh(new T3.ShapeGeometry(sh), new T3.MeshBasicMaterial({ color, transparent: true, opacity: op, side: T3.DoubleSide, depthWrite: false })); m.position.z = 0.01; parent.add(m); parent.add(W.line(pts.concat([pts[0]]).map(p => [p[0], p[1], 0.02]), color, { op: 0.6, dash: 0.15 })); }

  /* ================= 1. ESPAÇO DOS VETORES: o efeito de cada camada ================= */
  // Uma única projeção fixa (PCA linear sobre TODOS os estágios) para que o movimento entre estágios seja real.
  function stageList(tr) {
    const S = [{ name: 'Embedding', short: 'E[id]', M: tr.X0, prev: null, why: 'Cada token começa no ponto da sua linha da tabela E. Ainda não sabe nada do contexto: “gato” estaria neste mesmo ponto em qualquer frase.', dname: null }];
    S.push({ name: '+ posição', short: '+P', M: tr.X, prev: tr.X0, why: 'Somar o vetor de posição desloca cada token um pouco. É a mesma palavra, agora “numa cadeira”.', dname: 'P' });
    tr.layers.forEach((L, l) => {
      S.push({ name: `Bloco ${l + 1} · após a atenção`, short: `B${l + 1} atenção`, M: L.res1, prev: L.in, why: 'A atenção soma a cada token um ajuste ΔE vindo dos tokens anteriores. As setas amarelas são esses ajustes: é o contexto entrando.', dname: 'ΔE atenção' });
      S.push({ name: `Bloco ${l + 1} · após a MLP`, short: `B${l + 1} MLP`, M: L.out, prev: L.res1, why: 'A MLP soma outro ajuste, calculado para cada token sozinho, a partir do que ele já juntou.', dname: 'ΔE MLP' });
    });
    S.push({ name: 'Norm final', short: 'h', M: tr.H, prev: tr.layers[tr.layers.length - 1].out, why: 'A normalização final reescala cada vetor. O vetor do último token agora é comparado com as palavras do vocabulário (pontos ao fundo): ele aponta para a região da próxima palavra.', dname: 'reescala' });
    return S;
  }
  dive('espaco', {
    title: c => { const S = stageList(c.tr), k = c.k; return 'Espaço dos vetores · ' + (k === 0 ? 'vocabulário' : k > S.length ? '“banco” em 2 frases' : S[k - 1].name); }, color: COL.act, tokens: true,
    rail(c) {
      const S = stageList(c.tr), k = c.k, it = (j, name, sub) => `<button data-k="${j}" class="ri${j === k ? ' on' : j < k ? ' done' : ''}"><i></i><span>${j === k ? '<em>você está aqui</em>' : ''}<b>${name}</b>${sub && j === k ? `<small>${sub}</small>` : ''}</span></button>`;
      let h = '<div class="rk">ONDE ESTOU NO TRANSFORMER</div>' + it(0, 'Vocabulário', 'todas as palavras que o modelo conhece, antes de ler a frase');
      h += it(1, 'Embedding E[id]', 'cada palavra da frase pega o seu vetor na tabela') + it(2, '+ posição', 'cada vetor é empurrado de acordo com o lugar na frase');
      c.tr.layers.forEach((L, l) => { h += `<div class="rblock${k === 3 + 2 * l || k === 4 + 2 * l ? ' on' : ''}"><div class="rbl">Bloco ${l + 1}</div>` + it(3 + 2 * l, 'atenção', 'as palavras trocaram informação: seta amarela = o que cada uma recebeu') + it(4 + 2 * l, 'MLP', 'cada palavra se ajustou sozinha: seta amarela = o ajuste') + '</div>'; });
      h += it(S.length, 'Norm final → próxima palavra', 'o último vetor aponta para a região da palavra prevista');
      h += '<div class="rk rexp">EXPERIMENTO · fora da sequência</div>' + it(S.length + 1, 'A mesma palavra em 2 frases', 'não é uma etapa do Transformer: compara a viagem de “banco” na praça e no dinheiro, do começo ao fim');
      return h;
    },
    view: () => W.view([0, 4.5, 0], 20, -0.55, 1.2),
    ana: c => c.k === 0 ? { diz: 'Um mapa de significados: cada palavra tem um endereço.', falha: 'Num mapa, cada eixo tem nome e o endereço é fixo. Aqui os eixos não têm nome, e o endereço da palavra ainda muda a cada camada, conforme a frase.' } : { diz: 'Uma viagem: cada palavra sai de casa (o embedding) e cada camada a empurra um pouco. O amarelo é o empurrão que a camada acabou de dar.', falha: 'Na viagem, a pessoa decide para onde vai. Aqui o empurrão vem das outras palavras e dos pesos, e a palavra não tem destino escolhido.' },
    steps: c => {
      const S = stageList(c.tr);
      return [{ nome: 'Vocabulário', txt: `Cada palavra do vocabulário é um ponto${M.nV() > 60 ? ` (são ${M.nV()}; só algumas têm o nome escrito)` : ''}. Vemos 3 das direções de um espaço de 4D, escolhidas por PCA. As cores são grupos achados por K-Means nos vetores 4D originais: palavras usadas de jeito parecido ficam perto.`, tex: 'E[w] \\in \\mathbb{R}^4 \\;\\xrightarrow{\\text{PCA}}\\; \\mathbb{R}^3' }]
        .concat(S.map((s, k) => ({
          nome: s.name,
          txt: cc => `${s.name}. ${s.why}${k === S.length - 1 ? ` Para “${cc.words[cc.T - 1]}”, a palavra com maior nota é “${V[cc.tr.logits[cc.T - 1].indexOf(Math.max(...cc.tr.logits[cc.T - 1]))]}”.` : ''}`,
          tex: cc => { const v = s.M[cc.i]; if (!s.prev) return `x_{\\text{${cc.words[cc.i]}}} = ${vec(v)}`; const dv = E.vsub(v, s.prev[cc.i]); return `\\Delta = ${vec(dv)},\\quad \\|\\Delta\\| = ${fmt(E.norm(dv), 2)}`; },
          quiz: k === 2 ? { q: 'antes da atenção, o vetor de “gato” depende das outras palavras da frase?', opts: ['sim', 'não: só da própria palavra e da posição'], ok: 1, why: 'Até aqui, cada token só olhou para si mesmo. O contexto entra no primeiro passo da atenção.' } : undefined,
        })))
        .concat([{ nome: 'A mesma palavra em 2 frases', reg: 'Experimento', txt: 'Experimento, fora da sequência do Transformer: a mesma palavra “banco” em duas frases. As duas viagens começam no mesmo ponto de E e terminam em lugares diferentes, porque o contexto entrou pela atenção.', tex: () => { const r = banco(); return `\\cos(\\text{banco}_{\\text{praça}},\\ \\text{banco}_{\\text{dinheiro}}):\\quad 1 \\;\\to\\; ${fmt(r.cos1, 2)}`; }, ana: { diz: 'Mesma palavra, viagens diferentes: o contexto decide o destino.', falha: 'O destino não é um lugar com nome: é um vetor, e estar perto de outra palavra nem sempre quer dizer ter o mesmo sentido.' } }]);
    },
    build(g, k, fresh, c) {
      const tr = c.tr, S = stageList(tr), Em = W.S.model.E; let zoomTxt = '';
      const fit = Em.slice(1).concat(...S.map(s => s.M));
      const pr0 = linProj(fit, 5.2), base = new T3.Group(); base.position.y = 4.6; g.add(base); axes3(base, 6);
      const km = E.kmeans(Em.slice(1), 4, E.mulberry32(5)), cur = new Set(c.ids), stageK = k - 1, st = S[stageK];
      // direções fixas; a escala se adapta a cada passo (igual para “antes” e “depois” dentro do passo)
      const nrm = v => Math.hypot(...pr0.P(v)), shown = st ? st.M.concat(st.prev || []) : Em.slice(1);
      const f = 5.2 / Math.max(1e-9, ...shown.map(nrm)), pr = { P: v => pr0.P(v).map(x => x * f) };
      const finalStage = st && stageK === S.length - 1, fv = finalStage ? 4.4 / Math.max(...Em.slice(1).map(nrm)) : f;
      const prV = { P: v => pr0.P(v).map(x => x * fv) };
      // vocabulário: nítido no passo 0, fundo nos outros. Com centenas de palavras, todas viram pontos e só uma amostra ganha nome
      const topo = tr.logits[tr.T - 1].indexOf(Math.max(...tr.logits[tr.T - 1])), vis = new Set(W.vis([topo], innerWidth <= 760 ? 20 : 32)), fora = [...Em.keys()].filter(w => w && !vis.has(w));
      if (fora.length) base.add(W.cloud(fora.length, i => W.tokColor(km.assign[fora[i] - 1] + 4), k ? 0.13 : 0.2, k ? 0.3 : 0.7).set(i => prV.P(Em[fora[i]])));
      Em.forEach((e, w) => {
        if (!w || !vis.has(w)) return; const p = prV.P(e), bg = k > 0, inSent = cur.has(w);
        const col = W.tokColor(km.assign[w - 1] + 4), s = W.sphere(p, bg ? 0.07 : 0.13, col, { op: bg ? 0.3 : 1, tip: `“${V[w]}”` }); s.userData.nofit = bg && !finalStage; base.add(k === 0 ? pop(s, fresh, Math.min(w, 60) * 18) : s);
        if (!bg || (stageK === S.length - 1 && w === tr.logits[tr.T - 1].indexOf(Math.max(...tr.logits[tr.T - 1])))) txt(base, V[w], [p[0] + 0.15, p[1] + 0.3, p[2]], { size: bg ? 0.5 : 0.42, color: bg ? '#FDE68A' : '#C9D3F5' });
        else if (bg && inSent && stageK <= 0) txt(base, V[w], [p[0] + 0.15, p[1] + 0.3, p[2]], { size: 0.26, color: '#7D88AF' });
      });
      if (st) {
        c.words.forEach((w, i) => {
          const strong = i === c.i, col = W.tokColor(i), to = pr.P(st.M[i]), from = st.prev ? pr.P(st.prev[i]) : [0, 0, 0];
          if (st.prev) base.add(W.arrow([0, 0, 0], from, col, { r: 0.022, op: 0.22 })); // fantasma do estágio anterior
          const ar = AR([0, 0, 0], st.prev ? from : to.map(x => x * 0.001), col, { r: strong ? 0.06 : 0.035, op: strong ? 1 : 0.7, label: `${w}`, lsize: strong ? 0.6 : 0.48, foge: st.prev ? from : null, glow: strong ? 0.6 : 0.35, tip: `“${w}” · ${st.name} · clique para ver por dentro`, onClick: () => W.inspect(stageRecipe(stageK, i, c)) });
          base.add(ar);
          if (fresh) W.anim(1100, t => { const e = W.ease(t), s0 = st.prev ? from : [0, 0, 0]; ar.userData.set([0, 0, 0], s0.map((x, j) => x + (to[j] - x) * e)); }, null, 150 + i * 90); else ar.userData.set([0, 0, 0], to);
          if (st.prev) { const dl = AR(from, fresh ? from.map((x, j) => x + (to[j] - x) * 0.001) : to, '#FDE68A', { r: strong ? 0.035 : 0.02, op: strong ? 1 : 0.6, glow: 0.8, label: strong ? st.dname : null, lmid: true, lsize: 0.45, lcol: '#FDE68A' }); base.add(dl); if (fresh) W.anim(1100, t => { const e = W.ease(t); dl.userData.set(from, from.map((x, j) => x + (to[j] - x) * Math.max(0.001, e))); }, null, 150 + i * 90); }
        });
        // trilha percorrida até aqui (do token selecionado)
        const path = S.slice(0, stageK + 1).map(s => pr.P(s.M[c.i])); if (path.length > 1) { base.add(W.line(path, W.tokColor(c.i), { op: 0.5, dash: 0.12 })); path.forEach(p => base.add(W.sphere(p, 0.05, W.tokColor(c.i), { op: 0.6 }))); }
        // régua de estágios
        zoomTxt = `zoom ×${fmt(f / (5.2 / Math.max(...fit.map(nrm))), 1)}${finalStage ? ' · vocabulário mostrado só pela direção' : ''} · `;
      }
      if (k === S.length + 1) { const r = banco(), all = [Em[M.ID.banco]].concat(r.a, r.b), fb = 5.2 / Math.max(...all.map(nrm)), pb = { P: v => pr0.P(v).map(x => x * fb) }; trail(base, pb, [Em[M.ID.banco]].concat(r.a), COL.q, fresh, true, 'banco (praça)'); trail(base, pb, [Em[M.ID.banco]].concat(r.b), COL.k, fresh, true, 'banco (dinheiro)'); }
      W.note(`${zoomTxt}direções fixas (PCA, ${fmt(pr0.explained * 100, 0)}% da variância) · o zoom se ajusta a cada passo`);
    },
  });
  function stageRecipe(sk, i, c) {
    const L = c.tr.layers, j = 0;
    if (sk === 0) return W.R.emb(i);
    if (sk === 1) return W.R.xsum(i, j);
    if (sk === stageList(c.tr).length - 1) return W.R.norm(0, 'f', i);
    const l = Math.floor((sk - 2) / 2), which = (sk - 2) % 2 === 0 ? 1 : 2;
    return W.R.res(l, which, i, j);
  }
  function nearest(c) { const Em = W.S.model.E, a = Em[c.ids[c.i]]; let b = 1, bv = -2; Em.forEach((e, w) => { if (w && w !== c.ids[c.i]) { const s = E.cosine(a, e); if (s > bv) { bv = s; b = w; } } }); return b; }
  function stagesOf(tr, i) { return [tr.X[i]].concat(...tr.layers.map(L => [L.res1[i], L.out[i]])); }
  function trail(parent, pr, pts, col, fresh, strong, name) {
    const P = pts.map(pr.P); parent.add(W.line(P, col, { op: strong ? 0.95 : 0.45 }));
    P.forEach((p, k) => { parent.add(pop(W.sphere(p, k === P.length - 1 ? 0.15 : 0.08, col, { op: strong ? 1 : 0.6 }), fresh, k * 180)); });
    if (name) txt(parent, name, [P[P.length - 1][0] + 0.2, P[P.length - 1][1] + 0.4, P[P.length - 1][2]], { color: col, size: 0.5 });
  }
  function banco() {
    const run = s => { const t = M.encode(s); const tr = E.forward(W.S.model, t.map(x => x.id), W.FLAGS); return stagesOf(tr, t.findIndex(x => x.word === 'banco')); };
    const a = run('o menino sentou no banco da praça'), b = run('a menina depositou dinheiro no banco');
    return { a, b, cos0: 1, cos1: E.cosine(a[a.length - 1], b[b.length - 1]) };
  }

  /* ================= 2. DO TEXTO À TABELA (lookup) ================= */
  dive('lookup', {
    title: 'Do texto ao vetor', color: COL.param, tokens: true,
    ana: { diz: 'Como um RG: o número identifica a palavra; a tabela E é o cadastro com as características (4 números) de cada uma. Clique num cubo da tabela para ver o que ele é.', falha: 'Um RG é dado por alguém e não muda. Os números da tabela começam sorteados e o treino os ajusta; ninguém escolheu o que cada um quer dizer.' },
    view: () => { const d = W.S.model.cfg.d, xr = -0.9 + (d - 1) * 0.62 + 2.6 + (W.S.tr.T - 1) + 0.6, cx = (-8.6 + xr) / 2; return W.view([cx, 7.6, 0], Math.max(25, (xr + 8.6) * 1.35), -0.1, 1.45); },
    steps: [
      { txt: 'A frase chega como texto. A rede não sabe ler letras: ela precisa de números.', tex: c => `\\text{“${W.S.text.trim()}”}` },
      { txt: 'Cada palavra vira um ID: o número da sua linha no vocabulário. O ID é só um endereço; 3 e 4 não são “parecidos”.', tex: c => c.words.map((w, i) => `\\text{${w}} \\mapsto ${c.ids[i]}`).join(',\\quad ') },
      { txt: () => `A tabela de embeddings E guarda 4 números para cada uma das ${M.nV()} palavras. Esses números são parâmetros aprendidos no treino.${M.nV() > 30 ? ' Aqui aparecem 30 delas, com o ID ao lado.' : ''}`, tex: () => `E \\in \\mathbb{R}^{${M.nV()} \\times ${W.S.model.cfg.d}}` },
      { txt: c => `O ID diz qual linha ler. A linha é copiada e “${c.words[c.i]}” passa a ser um vetor de 4 números.`, tex: c => `X_0[${c.i}] = E[${c.ids[c.i]}] = ${vec(W.S.model.E[c.ids[c.i]])}` },
    ],
    build(g, k, fresh, c) {
      const Em = W.S.model.E, rng = W.maxAbs(Em), dE = Em[0].length, vis = W.vis(), half = Math.ceil(vis.length / 2), cw = Math.min(0.72, 5 / dE), at = w => vis.indexOf(w), blk = w => Math.floor(at(w) / half), rowY = w => 12.2 - (at(w) % half) * 0.78, w1 = vis[half], sx = (j, w = vis[0]) => -0.4 + j * cw + blk(w) * (dE * cw + 3), xR = sx(dE - 1, w1) + 1.8;
      c.words.forEach((w, i) => {
        const y = 10 - i * Math.min(1.6, 11 / c.T), l = txt(g, w, [-8.4, y, 0], { size: 0.62, bg: '#18213FDD', color: i === c.i ? '#FFFFFF' : '#C9D3F5' }); pop(l, fresh && k === 0, i * 150);
        if (k >= 1) { const idl = txt(g, `ID ${c.ids[i]}`, [-5.6, y, 0], { size: 0.45, color: W.tokColor(i) }); pop(idl, fresh && k === 1, i * 150); }
        if (k >= 2) { const w0 = c.ids[i], y2 = rowY(w0), xe = sx(0, w0) - 2.4, pts = []; for (let s2 = 0; s2 <= 24; s2++) { const u = s2 / 24, e = u * u * (3 - 2 * u); pts.push([-4.6 + (xe + 4.6) * u, y + (y2 - y) * e, 0]); } g.add(W.line(pts, W.tokColor(i), { op: i === c.i ? 1 : 0.5 })); }
      });
      if (k >= 2) vis.forEach((w, n) => {
        const row = Em[w], used = c.ids.includes(w), sel = w === c.ids[c.i];
        const ui = c.ids.indexOf(w); txt(g, vis.length < Em.length ? `${w} ${V[w]}` : V[w], [sx(0, w) - 1.25, rowY(w), 0], { size: used ? 0.52 : 0.42, color: sel ? '#FFFFFF' : used ? W.tokColor(ui) : '#7D88AF', mono: true });
        row.forEach((v, j) => { const b = W.box([sx(j, w), rowY(w), 0], [cw * 0.88, 0.66, 0.5], W.valColor(v, rng), { op: k === 3 && !used ? 0.25 : 1, tip: `E[${w} “${V[w]}”][d${j}] = ${fmt(v, 3)}`, onClick: () => W.inspect(W.R.E(w, j)) }); g.add(pop(b, fresh && k === 2, n * 18)); });
        if (sel && k === 3) g.add(W.box([sx((dE - 1) / 2, w), rowY(w), 0], [dE * cw + 0.2, 0.78, 0.62], '#FFFFFF', { op: 0.12 }));
      });
      if (k >= 2) { txt(g, 'tabela E', [(sx(0) + sx(dE - 1, w1)) / 2, 14.5, 0], { size: 0.8, color: COL.param, mono: false, weight: 700 }); txt(g, `${Em.length} linhas (palavras) × ${Em[0].length} colunas${vis.length < Em.length ? ` · aqui, ${vis.length} linhas` : ' (números)'}`, [(sx(0) + sx(dE - 1, w1)) / 2, 13.75, 0], { size: 0.46, color: '#8A94B8', mono: false }); [vis[0], w1].forEach(w => Em[0].forEach((_, j) => txt(g, 'd' + (j + 1), [sx(j, w), 12.95, 0], { size: Math.min(0.36, cw * 0.6), color: '#7D88AF' }))); }
      if (k === 3) c.ids.forEach((id, i) => Em[id].forEach((v, j) => {
        const to = [xR + 0.4 + i * 1.3, 4 + j * Math.min(0.95, 7.5 / dE), 0], from = [sx(j, id), rowY(id), 0], b = W.box(from, [0.8, Math.min(0.8, 6.4 / dE), 0.62], W.valColor(v, rng), { tip: `X₀[“${c.words[i]}”][d${j}] = E[${id}][${j}] = ${fmt(v, 3)}`, op: i === c.i ? 1 : 0.65 }); g.add(b);
        if (fresh) W.anim(900, t => { const e = W.ease(t); b.position.set(from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e + Math.sin(Math.PI * e) * 1.5, 0); }, null, i * 200 + j * 60); else b.position.set(...to);
        if (j === 0) txt(g, c.words[i], [to[0], 3.1, 0], { size: 0.46, color: W.tokColor(i) });
      }));
      if (k === 3) txt(g, 'X₀: um vetor por token', [xR + 0.4 + (c.T - 1) * 0.65, 4 + dE * Math.min(0.95, 7.5 / dE) + 0.5, 0], { size: 0.56, color: COL.act, mono: false });
    },
  });

  /* ================= 3. POSIÇÃO ================= */
  dive('posicao', {
    title: 'Informação de posição', color: COL.pos, tokens: true,
    ana: { diz: 'Numerar as cadeiras de uma fila: a mesma pessoa sentada em outra cadeira está em outro lugar da sala.', falha: 'A cadeira não muda a pessoa. Aqui a posição é somada aos números da palavra: a mesma palavra em outra posição vira outro vetor, e dali em diante a rede não separa mais as duas coisas.' },
    view: () => W.view([0, 4.5, 0], 16, -0.55, 1.2),
    steps: [
      { txt: 'Estes são os embeddings X₀ dos tokens. Sozinhos, não dizem nada sobre a ordem: “gato” teria o mesmo vetor na posição 0 ou na 5.', tex: 'X_0[i] = E[\\mathrm{id}_i]' },
      { txt: 'Cada posição tem o seu próprio vetor P (amarelo), também aprendido no treino.', tex: c => `P[${c.i}] = ${vec(c.tr.P[c.i])}` },
      { txt: 'Somamos ponta a ponta: a seta amarela é colocada na ponta do embedding. O resultado X carrega “o que” e “onde”.', tex: c => `X_{${c.i}} = ${vec(c.tr.X0[c.i])} + ${vec(c.tr.P[c.i])} = ${vec(c.tr.X[c.i])}` },
      { txt: c => `Se “${c.words[c.i]}” estivesse em outras posições, cairia nestes outros pontos. A mesma palavra, lugares diferentes do espaço.`, tex: 'X = E[\\mathrm{id}] + P[\\mathrm{pos}],\\quad \\mathrm{pos} = 0, 1, \\dots, 7' },
    ],
    build(g, k, fresh, c) {
      const tr = c.tr, P8 = W.S.model.P, fit = tr.X0.concat(tr.X, P8), pr = linProj(fit, 4.5), base = new T3.Group(); base.position.y = 4.5; g.add(base); axes3(base, 5.5);
      c.ids.forEach((id, i) => {
        const a = pr.P(tr.X0[i]), p = pr.P(tr.P[i]), x = pr.P(tr.X[i]), strong = i === c.i, op = strong ? 1 : 0.4;
        grow(base, [0, 0, 0], a, W.tokColor(i), { r: strong ? 0.05 : 0.03, op, label: k < 2 || strong ? c.words[i] : null }, fresh && k === 0, i * 120);
        if (k === 1) grow(base, [0, 0, 0], p, COL.pos, { r: 0.03, op, label: strong ? `pos ${i}` : null }, fresh, i * 120);
        if (k >= 2) { const pa = AR([0, 0, 0], p, COL.pos, { r: 0.03, op }); base.add(pa); if (fresh && k === 2) moveArrow(pa, [[0, 0, 0], p], [a, x], i * 100); else pa.userData.set(a, x); }
        if (k >= 2) grow(base, [0, 0, 0], x, '#FFFFFF', { r: strong ? 0.055 : 0.035, op, label: strong ? `X ${c.words[i]}` : null, glow: 0.6 }, fresh && k === 2, 900 + i * 100);
      });
      if (k === 3) { const e = tr.X0[c.i]; for (let p = 0; p < M.CFG.T; p++) { const q = pr.P(E.vadd(e, P8[p])); base.add(pop(W.sphere(q, 0.12, p === c.i ? '#FFFFFF' : COL.pos, { tip: `“${c.words[c.i]}” na posição ${p}` }), fresh, p * 120)); txt(base, `${p}`, [q[0] + 0.18, q[1] + 0.25, q[2]], { size: 0.3, color: COL.pos }); } }
      W.note(`projeção linear ${W.S.model.cfg.d}D → 3D`);
    },
  });

  /* ================= 4. NORMALIZAÇÃO ================= */
  dive('norm', {
    title: c => c.final ? 'Normalização final' : `Bloco ${c.l + 1} · LayerNorm`, color: COL.norm, tokens: true,
    ana: { diz: 'O volume automático: antes de cada etapa, o “volume” de cada palavra é ajustado para um nível padrão, sem mudar a música (a forma do vetor).', falha: 'O volume só muda o tamanho. A norma também tira a média dos números e depois aplica dois ajustes aprendidos (γ e β), que mudam um pouco a forma.' },
    view: () => W.view([0, 2.5, 0], 13, -0.35, 1.25),
    steps: [
      { txt: c => `As 4 coordenadas do vetor de “${c.words[c.i]}” antes da normalização. Altura = valor.`, tex: c => `x = ${vec(nx(c).x)}` },
      { txt: 'Primeiro, a média μ das 4 coordenadas (plano amarelo).', tex: c => `\\mu = \\tfrac{1}{4}\\sum_j x_j = ${fmt(nx(c).r.mean, 3)}` },
      { txt: 'Subtraímos μ de todas: o vetor fica centrado no zero.', tex: c => `x - \\mu = ${vec(nx(c).r.centered)}` },
      { txt: 'Dividimos pelo desvio padrão σ: o tamanho típico das coordenadas vira 1 (linhas tracejadas em ±1). Normalizar não é cortar em [−1, 1]: valores podem passar disso.', tex: c => `\\sigma = \\sqrt{\\tfrac{1}{4}\\sum_j (x_j-\\mu)^2 + \\varepsilon} = ${fmt(nx(c).r.std, 3)} \\qquad \\hat{x} = \\frac{x-\\mu}{\\sigma} = ${vec(nx(c).r.xhat)}` },
      { txt: 'Por fim, γ (escala) e β (deslocamento), aprendidos, ajustam cada coordenada.', tex: c => `y = \\gamma \\odot \\hat{x} + \\beta = ${vec(nx(c).r.y)}` },
      { quiz: { q: 'se todas as coordenadas de x dobrarem, a saída da LayerNorm…', opts: ['dobra também', 'fica igual', 'fica pela metade'], ok: 1, why: 'A média e o desvio padrão também dobram, e a divisão cancela o fator.' },
        txt: 'Se o vetor de entrada fosse 3× maior (fantasmas), o resultado seria o mesmo: a normalização ignora a escala. Isso mantém as ativações estáveis camada após camada.', tex: '\\mathrm{LN}(c\\,x) = \\mathrm{LN}(x)\\quad (c > 0)' },
    ],
    build(g, k, fresh, c) {
      const { x, r } = nx(c), S = 1.4, n = x.length, sp = Math.min(1.6, 13 / n), xs = j => (j - (n - 1) / 2) * sp, hw = (n * sp) / 2 + 0.3;
      const vals = [x, x, r.centered, r.xhat, r.y, r.y][k], prev = [x, x, x, r.centered, r.xhat, r.y][k];
      g.add(W.line([[-hw, 0, 0], [hw, 0, 0]], '#5A6488', { op: 0.8 }));
      for (let j = 0; j < n; j++) {
        const b = W.bar(xs(j), 0, vals[j] * S, vals[j] >= 0 ? '#F97316' : '#3B82F6', { w: sp * 0.56, d: 0.9, tip: `coordenada d${j} = ${fmt(vals[j], 3)}` }); g.add(b);
        if (fresh && k >= 2 && k <= 4) W.anim(900, t => { const v = prev[j] + (vals[j] - prev[j]) * W.ease(t), hh = Math.max(0.02, Math.abs(v * S)); b.scale.y = hh; b.position.y = v >= 0 ? hh / 2 : -hh / 2; b.material.color.set(v >= 0 ? '#F97316' : '#3B82F6'); });
        txt(g, `d${j}`, [xs(j), -0.45 + Math.min(0, vals[j] * S), 0.6], { size: 0.32, color: '#8A94B8' });
        txt(g, fmt(vals[j], 2), [xs(j), Math.max(0, vals[j] * S) + 0.4, 0], { size: 0.36 });
        if (k === 5) { const gh = W.bar(xs(j) - sp * 0.36, 0, x[j] * 3 * S * 0.5, '#94A3B8', { w: sp * 0.19, d: 0.3, op: 0.35 }); g.add(gh); }
      }
      if (k === 1 || k === 2) { const y = k === 1 ? r.mean * S : 0, pl = W.box([0, y, 0], [hw * 2, 0.03, 1.6], COL.pos, { op: 0.5, glow: 0.8 }); g.add(pl); if (fresh && k === 2) W.anim(900, t => { pl.position.y = r.mean * S * (1 - W.ease(t)); }); txt(g, 'μ', [hw + 0.5, y, 0], { color: COL.pos, size: 0.5 }); }
      if (k >= 3) [1, -1].forEach(s => { g.add(W.line([[-hw, s * S, 0], [hw, s * S, 0]], COL.norm, { dash: 0.15 })); txt(g, s > 0 ? '+1' : '−1', [hw + 0.5, s * S, 0], { color: COL.norm, size: 0.36 }); });
    },
  });
  function nx(c) {
    const tr = c.tr, i = c.i; let x, p;
    if (c.final) { x = tr.layers[tr.layers.length - 1].out[i]; p = W.S.model.lnf; }
    else if (c.norm2) { x = c.L.mid[i]; p = c.blk.ln2; } else { x = c.L.in[i]; p = c.blk.ln1; }
    return { x, r: E.layerNorm(x, p.g, p.b) };
  }

  /* ================= 5. Q, K, V ================= */
  dive('qkv', { faq: 'qkv',
    title: c => `Bloco ${c.l + 1} · Query, Key e Value`, color: COL.q, tokens: true, heads: true, layers: true,
    ana: { diz: 'Um site de classificados: a Query é o que você digita na busca, a Key é a etiqueta de cada anúncio e o Value é o produto que você leva se escolher aquele anúncio. Clique numa seta para ver a conta.', falha: 'Nos classificados, você leva um anúncio só. Aqui a palavra leva um pouco de todos os produtos ao mesmo tempo, na proporção das notas; e buscas e etiquetas são números aprendidos, não palavras.' },
    view: () => W.view([0, 5.5, 0], 21, -0.3, 1.32),
    steps: [
      { txt: c => `O vetor de “${c.words[c.i]}” depois da normalização: 4 números.`, tex: c => `x = ${vec(c.L.attnIn[c.i])}` },
      { txt: 'Cada cabeça tem três matrizes aprendidas, 4×2: uma para fazer a Query, uma para a Key, uma para o Value.', tex: '\\cy{W_Q},\\ \\am{W_K},\\ \\gr{W_V} \\in \\mathbb{R}^{4\\times 2}' },
      { txt: 'Multiplicar x por cada matriz projeta o mesmo vetor em três planos de 2 dimensões. Mesmo token, três papéis.', tex: c => { const hd = c.L.heads[c.h]; return `\\cy{q} = x\\,W_Q = ${vec(hd.Q[c.i])}\\quad \\am{k} = ${vec(hd.K[c.i])}\\quad \\gr{v} = ${vec(hd.V[c.i])}`; } },
      { txt: 'Fazendo o mesmo para todos os tokens, cada um ganha uma Query (o que procura), uma Key (como se anuncia) e um Value (o que transmite).', tex: '\\cy{Q} = X W_Q,\\quad \\am{K} = X W_K,\\quad \\gr{V} = X W_V' },
      { txt: 'Query e Key vivem no mesmo tipo de plano e serão comparadas lá. A próxima cena mostra essa comparação (Q·K).', tex: '\\text{score}_{ij} = \\cy{q_i} \\cdot \\am{k_j}' },
    ],
    build(g, k, fresh, c) {
      const hd = c.L.heads[c.h], Wm = c.blk.heads[c.h], x = c.L.attnIn[c.i], rx = W.maxAbs([x]), n0 = x.length, xs = Math.min(0.9, 9 / n0), ws = Math.min(0.62, 2.7 / n0), xy = j => 4.75 + (j - (n0 - 1) / 2) * xs, xt = xy(n0 - 1);
      const rows = [['Q', 'Wq', COL.q, 9.2], ['K', 'Wk', COL.k, 5.2], ['V', 'Wv', COL.v, 1.2]];
      x.forEach((v, j) => { const b = W.box([-8, xy(j), 0], [xs * 0.83, xs * 0.83, xs * 0.83], W.valColor(v, rx), { tip: `x[d${j}] = ${fmt(v, 3)}` }); g.add(pop(b, fresh && k === 0, j * 90)); txt(g, fmt(v, 2), [-9.1, xy(j), 0], { size: Math.min(0.42, xs * 0.6) }); });
      txt(g, `x · ${c.words[c.i]}`, [-8, xt + 0.95, 0], { color: W.tokColor(c.i), size: 0.55 });
      const allR = Math.max(...['Q', 'K', 'V'].map(n => W.maxAbs(hd[n]))), sc = 1.7 / allR;
      rows.forEach(([n, wn, col, y], r) => {
        if (k >= 1) { const M2 = Wm[wn], rw = W.maxAbs(M2); M2.forEach((row, a) => row.forEach((v, b) => g.add(pop(W.box([-3.4 + b * 0.62, y + (a - (n0 - 1) / 2) * ws, 0], [0.55, ws * 0.88, 0.3], W.valColor(v, rw), { tip: `W_${n}[${a}][${b}] = ${fmt(v, 3)}` }), fresh && k === 1, r * 200 + (a * 2 + b) * 40)))); txt(g, `W_${n}`, [-3.1, y + ws * n0 / 2 + 0.4, 0], { color: col, size: 0.5, mono: false, weight: 700 }); }
        if (k >= 2) {
          const pl = new T3.Group(), cy = k === 4 && n === 'K' ? rows[0][3] : y; pl.position.set(4, cy, 0); g.add(pl);
          if (!(k === 4 && n === 'K')) plane2D(g, [4, cy, 0], 4, col, n === 'Q' ? 'plano Q' : n === 'K' ? 'plano K' : 'plano V');
          if (fresh && k === 4 && n === 'K') W.anim(1100, t => { pl.position.y = y + (cy - y) * W.ease(t); });
          const M2 = hd[n]; M2.forEach((v, i) => { if (k === 2 && i !== c.i) return; const strong = i === c.i; grow(pl, [0, 0, 0], [v[0] * sc, v[1] * sc, 0], k === 4 ? col : (k === 2 ? col : W.tokColor(i)), { r: strong ? 0.05 : 0.03, op: strong ? 1 : 0.6, label: k >= 3 ? `${n.toLowerCase()} ${c.words[i]}` : n.toLowerCase(), lsize: 0.42, tip: `${n}[“${c.words[i]}”] = (${fmt(v[0], 3)}, ${fmt(v[1], 3)}) · clique para ver a conta`, onClick: () => W.inspect(W.R.qkv(c.l, c.h, n, i, 0)) }, fresh && (k === 2 || k === 3), 300 + i * 80 + rows.findIndex(rr => rr[0] === n) * 250); });
          if (k === 2) g.add(W.line([[-7.4, 4.75, 0], [-4, y, 0], [2, y, 0]], col, { dash: 0.2, op: 0.7 }));
        }
      });
    },
  });

  /* ================= 6. Q · K → SOFTMAX ================= */
  dive('qk', { faq: 'qkv',
    title: c => `Bloco ${c.l + 1} · Atenção: Q·K e softmax`, color: COL.att, tokens: true, heads: true, layers: true,
    ana: [{ diz: 'Cada cabeça é um leitor com o seu próprio jeito de comparar palavras. Este plano é o “caderno” dele.', falha: 'O leitor não escolhe o seu jeito: o treino é que dá a cada cabeça as suas tabelas de Q e K, e muitas vezes o que ela compara não tem nome.' }, { diz: 'Cada Key é a etiqueta de um anúncio.', falha: 'Nos classificados, você leva um anúncio só. Aqui a palavra leva um pouco de todos os produtos ao mesmo tempo, na proporção das notas; e buscas e etiquetas são números aprendidos, não palavras.' }, { diz: 'A Query é a busca digitada.', falha: 'Nos classificados, você leva um anúncio só. Aqui a palavra leva um pouco de todos os produtos ao mesmo tempo, na proporção das notas; e buscas e etiquetas são números aprendidos, não palavras.' }, { diz: 'Busca e etiqueta apontando para o mesmo lado = boa combinação. Clique numa seta âmbar ou numa barra para ver a conta.', falha: 'Nos classificados, você leva um anúncio só. Aqui a palavra leva um pouco de todos os produtos ao mesmo tempo, na proporção das notas; e buscas e etiquetas são números aprendidos, não palavras.' }, { diz: 'Sem essa divisão, em vetores grandes as notas ficariam enormes e o leitor “gritaria” só uma palavra.', falha: 'Não é o leitor que grita: é o softmax, que com notas muito grandes dá quase 100% a uma palavra só, e o treino quase não consegue corrigir.' }, { diz: 'Prova sem cola: quem está no meio da frase não pode espiar o que vem depois.', falha: 'Na prova, a cola existe e alguém vigia. Aqui a nota do futuro é trocada por −∞ antes do softmax, e a fatia dele vira exatamente zero.' }, { diz: 'A exponencial é uma lupa: aumenta muito as notas altas e quase zera as baixas.', falha: 'A lupa aumenta tudo igual. A exponencial cresce mais rápido quanto maior a nota, e o que importa é a diferença entre as notas, não o valor de cada uma.' }, { diz: 'Pizza de atenção: 100% para dividir; notas altas ganham fatias maiores. Clique numa barra para ver a pizza.', falha: 'Numa pizza, alguém pode ficar sem fatia. Aqui, no softmax, toda palavra anterior ganha uma fatia, mesmo que mínima; só as do futuro ficam com zero, porque são tapadas. E cada cabeça tem a sua pizza.' }, { diz: 'Cada fileira é uma pessoa dividindo a sua pizza. Clique num pilar.', falha: 'Numa pizza, alguém pode ficar sem fatia. Aqui, no softmax, toda palavra anterior ganha uma fatia, mesmo que mínima; só as do futuro ficam com zero, porque são tapadas. E cada cabeça tem a sua pizza.' }],
    view: () => W.view([3, 3.6, 0], 17, -0.2, 1.35),
    steps: [
      { txt: c => `O espaço da cabeça ${c.h + 1}: um plano de 2 dimensões. É aqui que Queries e Keys se encontram.`, tex: '\\cy{q},\\ \\am{k} \\in \\mathbb{R}^{d_k},\\quad d_k = 2' },
      { txt: 'As Keys (âmbar): uma por token, é como cada token se anuncia.', tex: c => `\\am{K} = ${pm(c.L.heads[c.h].K)}` },
      { txt: c => `A Query de “${c.words[c.i]}” (ciano): o que este token está procurando. Dá para imaginar a palavra perguntando algo como “quem fez a ação antes de mim?”. É só uma imagem: o treino decide o que cada cabeça procura, e muitas vezes não tem nome.`, tex: c => `\\cy{q} = ${vec(c.L.heads[c.h].Q[c.i])}` },
      { txt: 'Score = produto escalar: o quanto cada Key aponta na direção da Query, vezes os comprimentos. A sombra de cada Key sobre a Query vira a altura de uma barra.', tex: c => { const hd = c.L.heads[c.h], j = bestK(c); return `\\cy{q}\\cdot\\am{k}_{${wq(c.words[j])}} = \\|q\\|\\,\\|k\\|\\cos\\theta = ${fmt(hd.S[c.i][j], 3)}`; } },
      { txt: 'Dividimos por √dₖ para que os scores não cresçam com a dimensão dos vetores (com dₖ grande, o softmax saturaria).', tex: c => `\\frac{\\cy{q}\\cdot\\am{k}_j}{\\sqrt{2}}:\\quad ${c.L.heads[c.h].Ss[c.i].map(x => fmt(x, 2)).join(';\\ ')}` },
      { quiz: { q: 'por que o futuro recebe −∞ em vez de 0?', opts: ['porque e^0 = 1 ainda daria uma fatia; e^(−∞) = 0 elimina de verdade', 'porque 0 deixaria a conta mais lenta', 'porque −∞ aumenta a atenção nos tokens futuros'], ok: 0, why: 'Uma nota 0 vira e^0 = 1 no softmax, então o futuro ainda receberia atenção. Só −∞ garante peso exatamente zero.' },
        txt: c => c.i === c.T - 1 ? 'Máscara causal: aqui nada muda, porque o último token pode ver todos. Escolha um token anterior no topo para ver o futuro ser bloqueado.' : 'Máscara causal: os tokens futuros recebem −∞. Na geração eles ainda não existem; no treino, olhar para eles seria colar a resposta.', tex: c => `\\text{score} + M,\\quad M_{ij} = \\begin{cases} 0 & j \\le i \\\\ -\\infty & j > i \\end{cases}` },
      { txt: 'Exponencial: e^x deixa tudo positivo e realça as diferenças. e^(−∞) = 0, então o futuro some.', tex: c => `e^{s_j}:\\quad ${c.L.heads[c.h].Sm[c.i].map(x => (x === -Infinity ? '0' : fmt(Math.exp(x), 2))).join(';\\ ')}` },
      { txt: 'Dividimos pela soma: os pesos ficam entre 0 e 1 e somam exatamente 1 (coluna da direita).', tex: c => `a_j = \\frac{e^{s_j}}{\\sum_m e^{s_m}}:\\quad \\pk{${c.L.heads[c.h].A[c.i].map(x => fmt(x, 2)).join(';\\ ')}}` },
      { txt: 'Todos os tokens fazem isso ao mesmo tempo. Cada fileira é um token olhando para os anteriores: a matriz de atenção.', tex: c => c.T <= 5 ? `\\pk{A} = ${pm(c.L.heads[c.h].A)}` : '\\pk{A} = \\operatorname{softmax}\\!\\left(\\frac{QK^\\top}{\\sqrt{d_k}} + M\\right)' },
    ],
    build(g, k, fresh, c) {
      const hd = c.L.heads[c.h], q = hd.Q[c.i], sc = 3.1 / Math.max(W.maxAbs(hd.Q), W.maxAbs(hd.K)), C0 = [-3, 3.6, 0];
      const pl = new T3.Group(); pl.position.set(...C0); g.add(pl); plane2D(g, C0, 8, COL.att, `espaço da cabeça ${c.h + 1}`);
      const fut = j => W.FLAGS.causal && j > c.i;
      if (k >= 1) hd.K.forEach((kv, j) => { const red = k >= 5 && fut(j); grow(pl, [0, 0, 0], [kv[0] * sc, kv[1] * sc, 0], red ? COL.neg : COL.k, { r: 0.035, op: red ? 0.35 : 1, label: `k ${c.words[j]}`, lsize: 0.5, tip: `k[“${c.words[j]}”] · clique para ver a nota`, onClick: () => W.inspect(W.R.score(c.l, c.h, c.i, j)) }, fresh && k === 1, j * 120); });
      if (k >= 2) grow(pl, [0, 0, 0], [q[0] * sc, q[1] * sc, 0], COL.q, { r: 0.06, label: `q ${c.words[c.i]}`, lsize: 0.56, glow: 0.6 }, fresh && k === 2);
      if (k === 3) { const qn = E.norm(q), u = [q[0] / qn, q[1] / qn]; hd.K.forEach((kv, j) => { const t = kv[0] * u[0] + kv[1] * u[1], foot = [u[0] * t * sc, u[1] * t * sc, 0.02], tip = [kv[0] * sc, kv[1] * sc, 0.02]; pl.add(W.line([tip, foot], '#FDE68A', { dash: 0.12, op: 0.8 })); pl.add(W.line([[0, 0, 0.03], foot], W.tokColor(j), { op: 0.9 })); pl.add(W.sphere(foot, 0.08, W.tokColor(j))); }); }
      // barras
      if (k >= 3 && k <= 7) {
        const bx = j => 3.6 + j * 1.35, base = 3.6, rows = [null, null, null, hd.S[c.i], hd.Ss[c.i], hd.Sm[c.i], hd.Sm[c.i].map(x => (x === -Infinity ? 0 : Math.exp(x))), hd.A[c.i]];
        const vals = rows[k], prevV = rows[k - 1] || vals.map(() => 0), mx = k === 6 ? Math.max(...vals) : k === 7 ? 1 : Math.max(1e-9, ...hd.S[c.i].map(Math.abs)), H = k === 7 ? 4 : 3;
        g.add(W.line([[bx(0) - 0.7, base, 0], [bx(c.T - 1) + 0.7, base, 0]], '#5A6488'));
        vals.forEach((v, j) => {
          const ninf = v === -Infinity, col = ninf ? COL.neg : k === 7 ? COL.att : k === 6 ? '#F9A8D4' : v >= 0 ? COL.k : '#3B82F6';
          const hgt = ninf ? -3.2 : (v / mx) * H, b = W.bar(bx(j), 0, hgt, col, { base, w: 0.85, d: 0.85, op: ninf ? 0.5 : 1, tip: `${c.words[j]}: ${fmt(v, 3)} · clique para ver por dentro`, onClick: () => W.inspect(k <= 4 && !ninf ? W.R.score(c.l, c.h, c.i, j) : W.R.attn(c.l, c.h, c.i, j)) }); g.add(b);
          if (fresh && k >= 4 && prevV) { const pv = prevV[j] === -Infinity ? -3.2 : k === 7 ? (hd.Sm[c.i][j] === -Infinity ? 0 : Math.exp(hd.Sm[c.i][j]) / Math.max(...rows[6]) * 3) : (prevV[j] / (k === 6 ? Math.max(1e-9, ...hd.S[c.i].map(Math.abs)) : mx)) * 3; W.anim(900, t => { const hh = pv + (hgt - pv) * W.ease(t), aa = Math.max(0.02, Math.abs(hh)); b.scale.y = aa; b.position.y = base + (hh >= 0 ? aa / 2 : -aa / 2); }); } else if (fresh && k === 3) pop(b, true, j * 120);
          txt(g, c.words[j], [bx(j), base - 0.5 + Math.min(0, hgt), 0.5], { size: 0.48, color: W.tokColor(j) });
          txt(g, ninf ? '−∞' : fmt(v, 2), [bx(j), base + Math.max(0, hgt) + 0.4, 0], { size: 0.48, color: ninf ? COL.neg : '#EAF0FF' });
        });
        if (k === 7) { let y = base; hd.A[c.i].forEach((a, j) => { if (a <= 0) return; g.add(W.box([bx(c.T) + 0.8, y + a * 2, 0], [0.6, Math.max(0.01, a * 4 - 0.03), 0.6], W.tokColor(j), { tip: `${c.words[j]}: ${fmt(a * 100, 1)}%` })); y += a * 4; }); txt(g, 'Σ = 1', [bx(c.T) + 0.8, y + 0.4, 0], { size: 0.4, color: COL.att }); }
      }
      if (k === 8) { const ox = 4.4, A8 = 1.25; hd.A.forEach((row, qi) => row.forEach((a, kj) => { const masked = hd.Sm[qi][kj] === -Infinity, hgt = masked ? 0.04 : 0.06 + a * 3; const b = W.box([ox + kj * A8, 0.5 + hgt / 2 - 1.2, (qi - (c.T - 1) / 2) * A8], [1.05, hgt, 1.05], masked ? '#4C1D24' : W.DARK.clone().lerp(new T3.Color(COL.att), 0.25 + 0.75 * a), { op: qi === c.i ? 1 : 0.55, tip: masked ? `${c.words[qi]} não vê ${c.words[kj]}` : `${c.words[qi]} → ${c.words[kj]}: ${fmt(a, 3)}`, onClick: () => W.inspect(W.R.attn(c.l, c.h, qi, kj)) }); g.add(pop(b, fresh, (qi * c.T + kj) * 30)); }));
        c.words.forEach((w, j) => { txt(g, w, [ox + j * A8, -1, (c.T - 1) / 2 * A8 + 1.2], { size: 0.46, color: W.tokColor(j) }); txt(g, w, [ox - 1.6, -0.9, (j - (c.T - 1) / 2) * A8], { size: 0.46, color: W.tokColor(j) }); }); }
    },
  });
  function bestK(c) { const r = c.L.heads[c.h].S[c.i]; let b = 0; r.forEach((v, j) => { if ((!W.FLAGS.causal || j <= c.i) && v > r[b]) b = j; }); return b; }

  /* ================= 7. COMBINAÇÃO DOS VALUES ================= */
  dive('values', { faq: 'qkv',
    title: c => `Bloco ${c.l + 1} · Misturando os Values`, color: COL.v, tokens: true, heads: true, layers: true,
    ana: { diz: 'Um smoothie: cada token entra com a sua fruta (o Value), na proporção da sua fatia de atenção. Clique na seta rosa para ver a conta.', falha: 'No smoothie entram as frutas inteiras. Aqui entram os Values, que são vetores calculados a partir das palavras, e cada cabeça faz o seu smoothie.' },
    view: () => W.view([0.5, 3.6, 0], 15, -0.2, 1.35),
    steps: [
      { txt: 'Os Values (verde): o que cada token tem para transmitir, no plano da cabeça.', tex: c => `\\gr{V} = ${pm(c.L.heads[c.h].V)}` },
      { txt: c => `Os pesos de atenção de “${c.words[c.i]}”, calculados na cena anterior. Cada peso é só um número.`, tex: c => `\\pk{a} = (${c.L.heads[c.h].A[c.i].map(x => fmt(x, 2)).join(';\\ ')})` },
      { txt: 'Cada Value é multiplicado pelo seu peso: um número vezes um vetor encolhe a seta.', tex: c => { const hd = c.L.heads[c.h], j = bestK(c); return `\\pk{${fmt(hd.A[c.i][j], 2)}} \\cdot \\gr{${vec(hd.V[j])}} = ${vec(E.vscale(hd.V[j], hd.A[c.i][j]))}`; } },
      { txt: 'Os vetores encolhidos são somados, ponta a ponta.', tex: '\\mathrm{O}_i = \\sum_j \\pk{a_{ij}}\\,\\gr{v_j}' },
      { txt: 'O resultado (rosa). Como os pesos são positivos e somam 1, ele sempre cai dentro do polígono formado pelos Values visíveis: uma média ponderada.', tex: c => `\\mathrm{O}_{${c.i}} = ${vec(c.L.heads[c.h].O[c.i], 3)},\\qquad a_j \\ge 0,\\ \\sum_j a_j = 1` },
      { quiz: { q: 'o resultado da mistura (O) de um token sempre fica…', opts: ['dentro do polígono formado pelos Values que ele pode ver', 'mais longe da origem que todos os Values', 'exatamente em cima do Value mais forte'], ok: 0, why: 'Os pesos são positivos e somam 1: é uma média ponderada, e médias ficam “entre” os pontos.' },
        txt: 'Isto não escolhe o próximo token. O resultado é um AJUSTE (ΔE) que será somado ao vetor do token: ele empurra “bebeu” na direção de “o que eu sei sobre quem bebeu”. Como “torre” que, perto de “Eiffel”, é empurrada para “Torre Eiffel”. As duas cabeças propõem ajustes em paralelo, juntados por W_O.', tex: '\\mathrm{Atn} = [\\,O_1 \\mid O_2\\,]\\,W_O + b_O \\in \\mathbb{R}^{T\\times 4}' },
    ],
    build(g, k, fresh, c) {
      const hd = c.L.heads[c.h], a = hd.A[c.i], Vv = hd.V, sc = 3.5 / W.maxAbs(Vv), C0 = [-1.5, 3.6, 0];
      const pl = new T3.Group(); pl.position.set(...C0); g.add(pl); plane2D(g, C0, 8, COL.v, `plano V · cabeça ${c.h + 1}`);
      const vis = j => !W.FLAGS.causal || j <= c.i, P = v => [v[0] * sc, v[1] * sc, 0];
      if (k >= 4) polygon(pl, hull(Vv.filter((_, j) => vis(j)).map(P)), COL.v);
      Vv.forEach((v, j) => {
        const op = vis(j) ? (k >= 2 ? 0.25 : 1) : 0.15;
        grow(pl, [0, 0, 0], P(v), COL.v, { r: 0.035, op, label: k < 2 ? `v ${c.words[j]}` : null, lsize: 0.5, tip: `v[“${c.words[j]}”] = (${fmt(v[0], 3)}, ${fmt(v[1], 3)})` }, fresh && k === 0, j * 120);
        if (k === 1 && vis(j)) txt(pl, `×${fmt(a[j], 2)}`, [P(v)[0], P(v)[1] - 0.45, 0.1], { size: 0.52, color: COL.att });
      });
      if (k === 2) Vv.forEach((v, j) => { if (!vis(j)) return; const ar = AR([0, 0, 0], P(v), W.tokColor(j), { r: 0.045, label: a[j] > 0.02 ? `${fmt(a[j], 2)}·v` : null, lsize: 0.5 }); pl.add(ar); if (fresh) moveArrow(ar, [[0, 0, 0], P(v)], [[0, 0, 0], P(E.vscale(v, a[j]))], j * 120); else ar.userData.set([0, 0, 0], P(E.vscale(v, a[j]))); });
      if (k >= 3) { let acc = [0, 0]; Vv.forEach((v, j) => { if (!vis(j) || a[j] < 1e-6) return; const from = acc.slice(), to = E.vadd(acc, E.vscale(v, a[j])); const ar = AR(P(from), P(from).map((x, d) => x + 1e-3 * d), W.tokColor(j), { r: 0.045 }); pl.add(ar); if (fresh && k === 3) moveArrow(ar, [[0, 0, 0], P(E.vscale(v, a[j]))], [P(from), P(to)], j * 350); else ar.userData.set(P(from), P(to)); acc = to; }); }
      if (k >= 4) grow(pl, [0, 0, 0], P(hd.O[c.i]), COL.att, { r: 0.07, label: `O ${c.words[c.i]}`, lsize: 0.56, glow: 0.7, tip: 'clique para ver a conta', onClick: () => W.inspect(W.R.mix(c.l, c.h, c.i, 0)) }, fresh && k === 4);
      if (k === 5) { const L = c.L, xs = 5.2, dh = L.heads[0].O[0].length, n1 = L.concat[c.i].length, st = Math.min(0.8, 6 / n1), cy = d => 3.6 + (d - (n1 - 1) / 2) * st, yt = cy(n1 - 1) + 0.85, hn = L.heads.length > 2 ? `[O₁ | … | O${'₀₁₂₃₄₅₆₇₈₉'[L.heads.length]}]` : '[O₁ | O₂]'; L.concat[c.i].forEach((v, d) => g.add(pop(W.box([xs, cy(d), 0], [0.65, st * 0.82, 0.65], W.valColor(v, W.maxAbs(L.concat)), { tip: `cabeça ${Math.floor(d / dh) + 1}, número ${d % dh + 1}: [${d}] = ${fmt(v, 3)}`, onClick: () => W.inspect(W.R.mix(c.l, Math.floor(d / dh), c.i, d % dh)) }), fresh, d * 100))); txt(g, hn, [xs, yt, 0], { size: 0.4, color: COL.v });
        L.attnOut[c.i].forEach((v, d) => g.add(pop(W.box([xs + 2.9, cy(d), 0], [0.65, st * 0.82, 0.65], W.valColor(v, W.maxAbs(L.attnOut)), { tip: `Atn[${d}] = ${fmt(v, 3)}`, onClick: () => W.inspect(W.R.wo(c.l, c.i, d)) }), fresh, 500 + d * 100))); txt(g, '· W_O →', [xs + 1.45, 3.6, 0], { size: 0.4, color: COL.param }); txt(g, 'Atn(x)', [xs + 2.9, yt, 0], { size: 0.4, color: COL.act }); }
    },
  });

  /* ================= 8. RESIDUAL ================= */
  dive('residual', { faq: 'residual',
    title: c => `Bloco ${c.l + 1} · Conexões residuais`, color: COL.res, tokens: true, layers: true,
    ana: { diz: 'Caderno de rascunho: cada etapa escreve uma observação na margem, sem apagar o que já estava escrito.', falha: 'No caderno, a anotação fica separada do que já estava escrito. Aqui o ajuste é somado número a número, e depois não dá para separar o que veio de cada etapa.' },
    view: () => W.view([0, 4.5, 0], 16, -0.55, 1.2),
    steps: [
      { txt: c => `O vetor de “${c.words[c.i]}” chegando ao bloco ${c.l + 1}.`, tex: c => `x = ${vec(c.L.in[c.i])}` },
      { txt: 'A atenção não substitui o vetor: ela propõe um ajuste F(x) (rosa), colado na ponta de x.', tex: c => `F(x) = \\mathrm{Atn}(\\mathrm{LN}(x)) = ${vec(c.L.attnOut[c.i])}` },
      { txt: 'A soma é a nova posição (laranja). O vetor original nunca é jogado fora; por isso também existe um caminho direto para o gradiente no treino.', tex: c => `x + F(x) = ${vec(c.L.res1[c.i])}` },
      { txt: c => { const q = E.norm(c.L.mlpOut[c.i]) / (E.norm(c.L.in[c.i]) || 1); return 'A MLP propõe outro ajuste (verde-limão) a partir daí, e ele também é somado.' + (q >= 2 ? ` Repare na escala: esse ajuste é ${fmt(q, 1)} vezes mais comprido que x, por isso x e Atn encolheram na tela.` : ''); }, tex: c => `x \\leftarrow x + \\mathrm{MLP}(\\mathrm{LN}(x)) = ${vec(c.L.out[c.i])}` },
      { txt: 'Bloco após bloco, o vetor final é a entrada mais uma soma de ajustes. Essa “estrada” é o fluxo residual.', tex: 'x^{(L)} = x^{(0)} + \\sum_{\\ell} \\big(\\mathrm{Atn}_\\ell + \\mathrm{MLP}_\\ell\\big)' },
    ],
    build(g, k, fresh, c) {
      // a projeção (e a escala) usa só os vetores que o passo mostra: o ajuste da MLP chega a ser 10x maior que x, e com a escala dele x e Atn viravam um pontinho de frente para a câmera
      const tr = c.tr, i = c.i, Lk = c.L, fit = k <= 2 ? [Lk.in[i], Lk.attnOut[i], Lk.res1[i]] : k === 3 ? [Lk.in[i], Lk.attnOut[i], Lk.res1[i], Lk.mlpOut[i], Lk.out[i]] : [tr.X[i]].concat(...tr.layers.map(L => [L.attnOut[i], L.res1[i], L.mlpOut[i], L.out[i]])), pr = linProj(fit, 4.2), base = new T3.Group(); base.position.y = 4.5; g.add(base); axes3(base, 5);
      if (k <= 3) {
        const L = c.L, x = pr.P(L.in[i]), r1 = pr.P(L.res1[i]), out = pr.P(L.out[i]);
        grow(base, [0, 0, 0], x, '#E2E8F0', { r: 0.05, label: 'x' }, fresh && k === 0);
        if (k >= 1) grow(base, x, r1, COL.att, { r: 0.045, label: 'Atn', lsize: 0.36 }, fresh && k === 1);
        if (k >= 2) { grow(base, [0, 0, 0], r1, COL.res, { r: 0.055, label: k === 2 ? 'x + Atn' : null, lmid: true, glow: 0.6 }, fresh && k === 2); const fa = pr.P(L.attnOut[i]); base.add(W.line([[0, 0, 0], fa, r1], '#F9A8D4', { dash: 0.15, op: 0.5 })); }
        if (k >= 3) { grow(base, r1, out, COL.mlp, { r: 0.045, label: 'MLP', lsize: 0.36 }, fresh); grow(base, [0, 0, 0], out, COL.res, { r: 0.06, label: 'saída', glow: 0.7 }, fresh, 700); }
      } else {
        let cur = pr.P(tr.X[i]); grow(base, [0, 0, 0], cur, '#E2E8F0', { r: 0.05, label: 'x⁽⁰⁾' }, fresh);
        tr.layers.forEach((L, l) => { const a = pr.P(L.res1[i]), b = pr.P(L.out[i]); grow(base, cur, a, COL.att, { r: 0.04, label: `Atn${l + 1}`, lsize: 0.3, lmid: true }, fresh, 400 + l * 900); grow(base, a, b, COL.mlp, { r: 0.04, label: `MLP${l + 1}`, lsize: 0.3, lmid: true }, fresh, 850 + l * 900); cur = b; });
        grow(base, [0, 0, 0], cur, COL.res, { r: 0.065, label: 'x⁽ᴸ⁾', glow: 0.7 }, fresh, 2400);
      }
      W.note(`projeção linear ${W.S.model.cfg.d}D → 3D`);
    },
  });

  /* ================= 9. MLP ================= */
  dive('mlp', {
    title: c => `Bloco ${c.l + 1} · MLP`, color: COL.mlp, tokens: true, layers: true,
    ana: { diz: 'Depois da conversa, cada palavra pensa sozinha: 8 detectores olham para ela e cada um acende se encontrar o seu padrão. Clique num neurônio para ver a conta dele por dentro.', falha: 'Uma lâmpada acende ou apaga. Aqui cada detector dá um número contínuo, e o que ele detecta quase nunca tem um nome só: muitos reagem a várias coisas.' },
    view: () => W.view([0, 4, 0], 17, -0.25, 1.3),
    steps: [
      { txt: c => `A entrada: o vetor normalizado de “${c.words[c.i]}”, um neurônio por coordenada.`, tex: c => `x = ${vec(c.L.mlpIn[c.i])}` },
      { txt: 'Cada um dos 8 neurônios do meio soma as 4 entradas multiplicadas pelos pesos W₁ (linhas: laranja = contribuição positiva, azul = negativa).', tex: c => `z = x W_1 + b_1 = ${vec(c.L.pre[c.i], 1)}` },
      { txt: 'A ativação GELU deixa passar os valores positivos e achata os negativos perto de zero. Sem ela, empilhar camadas seria só uma multiplicação de matrizes.', tex: c => `\\operatorname{GELU}(z) \\approx \\tfrac{z}{2}\\left(1+\\tanh\\!\\big(\\sqrt{2/\\pi}\\,(z+0.044715\\,z^3)\\big)\\right) = ${vec(c.L.hidden[c.i], 1)}` },
      { txt: 'Os 8 valores são recombinados por W₂ e voltam a ser 4 números, para poder somar no fluxo residual.', tex: c => `\\mathrm{MLP}(x) = h\\,W_2 + b_2 = ${vec(c.L.mlpOut[c.i])}` },
      { quiz: c => ({ q: `a MLP de “${c.words[c.i]}” usa diretamente números dos outros tokens?`, opts: ['sim, ela mistura todos os tokens', 'não: só o vetor do próprio token (que já recebeu contexto pela atenção)', 'só do token anterior'], ok: 1, why: 'A troca de informação entre posições acontece só na atenção. A MLP aplica a mesma rede a cada token, separadamente.' }),
        txt: 'Cada token passa pela mesma rede, sozinho. Diferente da atenção, a MLP não troca informação entre posições. Uma boa imagem (3Blue1Brown): cada neurônio do meio faz uma pergunta ao vetor, como “isto parece um animal bebendo?”, e acende se a resposta for sim.', tex: '\\mathrm{MLP}(x_i)\\ \\text{depende só de}\\ x_i' },
      { txt: c => `O que cada neurônio “pergunta”? Rodamos o modelo em ${M.corpus().length} frases de treino e anotamos, para cada neurônio, as palavras que mais o acendem. Ao lado dos neurônios mais acesos agora para “${c.words[c.i]}” estão as palavras favoritas de cada um. Isso é medido, não escrito à mão; num modelo tão pequeno os padrões são simples e às vezes confusos.`, tex: c => { const f = neuronFavs(c.l), hid = c.L.hidden[c.i], j = hid.indexOf(Math.max(...hid)); return `\\text{neurônio } ${j + 1}:\\ h = ${fmt(hid[j], 2)}\\quad \\text{favoritas: } ${f[j].map(([w]) => `\\text{${w}}`).join(',\\ ')}`; }, ana: { diz: 'Um painel de lâmpadas: cada lâmpada acende para um tipo de coisa. Olhando quando ela acende, dá para adivinhar o que ela detecta.', falha: 'Uma lâmpada acende ou apaga. Aqui cada detector dá um número contínuo, e o que ele detecta quase nunca tem um nome só: muitos reagem a várias coisas.' } },
    ],
    build(g, k0, fresh, c) {
      const k = k0 === 5 ? 2 : k0;
      const draw = (i, z, strong) => {
        const L = c.L, x = L.mlpIn[i], pre = L.pre[i], hid = L.hidden[i], out = L.mlpOut[i], blk = c.blk, op = strong ? 1 : 0.3;
        const nD = x.length, nF = hid.length, sp = Math.min(1.3, 7.2 / nD), nc = Math.ceil(nF / 8), pIn = j => [-5 - (nc - 1) * 0.6, 6.2 - (nD - 1) * sp / 2 - 2 + j * sp, z], pH = j => [(Math.floor(j / 8) - (nc - 1) / 2) * 1.2, 0.4 + (j % 8) * 0.95, z], pO = j => [5 + (nc - 1) * 0.6, 6.2 - (nD - 1) * sp / 2 - 2 + j * sp, z];
        const rng = Math.max(W.maxAbs([x]), W.maxAbs([hid]), W.maxAbs([out]));
        const neuron = (p, v, tip, click) => W.sphere(p, 0.22 + 0.25 * Math.min(1, Math.abs(v) / rng), W.valColor(v, rng), { op, tip: click ? tip + ' · clique para ver por dentro' : tip, onClick: click });
        x.forEach((v, j) => g.add(pop(neuron(pIn(j), v, `x[${j}] = ${fmt(v, 3)}`), fresh && strong && k === 0, j * 80)));
        if (k >= 1) { const cm = W.maxAbs(blk.W1.map((r, a) => r.map(w => w * x[a]))); g.add(W.feixe(blk.W1.flatMap((r, a) => r.map((w, b) => { const cv = w * x[a]; return [pIn(a), pH(b), cv >= 0 ? '#F97316' : '#3B82F6', (0.08 + 0.85 * Math.abs(cv) / cm) * op]; })))); }
        if (k >= 1) { const vals = k === 1 ? pre : hid; vals.forEach((v, j) => g.add(pop(neuron(pH(j), v, `neurônio ${j + 1}: z = ${fmt(pre[j], 3)} → GELU = ${fmt(hid[j], 3)}`, () => W.inspect(W.R.hidden(c.l, i, j))), fresh && strong && (k === 1 || k === 2), j * 60))); }
        if (k >= 3) { const cm = W.maxAbs(blk.W2.map((r, a) => r.map(w => w * hid[a]))); g.add(W.feixe(blk.W2.flatMap((r, a) => r.map((w, b) => { const cv = w * hid[a]; return [pH(a), pO(b), cv >= 0 ? '#F97316' : '#3B82F6', (0.08 + 0.85 * Math.abs(cv) / cm) * op]; })))); out.forEach((v, j) => g.add(pop(neuron(pO(j), v, `MLP(x)[${j}] = ${fmt(v, 3)}`, () => W.inspect(W.R.mlpOut(c.l, i, j))), fresh && strong && k === 3, j * 80))); }
        if (strong) { txt(g, 'entrada (4)', [-5, 7.8, z], { size: 0.36, color: COL.act, mono: false }); if (k >= 1) txt(g, 'oculta (8)', [0, 8.3, z], { size: 0.36, color: COL.mlp, mono: false }); if (k >= 3) txt(g, 'saída (4)', [5, 7.8, z], { size: 0.36, color: COL.res, mono: false }); }
        if (!strong || k === 4) txt(g, c.words[i], [pIn(0)[0] - 1.6, 2.2, z], { size: 0.36, color: W.tokColor(i) });
        if (k0 === 5 && strong) { const fav = neuronFavs(c.l), top = hid.map((v, j) => j).sort((a, b) => hid[b] - hid[a]).slice(0, Math.min(6, nF));
          top.forEach((j, r) => { const p = pH(j); const lb = txt(g, `n${j + 1}: ${fav[j].map(([w]) => w).join(', ')}`, [p[0] + 0.5, p[1], p[2] + 0.6], { size: 0.27, color: r === 0 ? '#ECFCCB' : '#BEF264', bg: '#0B1124DD' }); lb.center.set(0, 0.5); if (fresh) pop(lb, true, r * 140); }); }
      };
      if (k === 4) c.words.forEach((_, i) => draw(i, (i - c.i) * 2.2, i === c.i)); else draw(c.i, 0, true);
      if (k === 2) { // curva GELU
        const gp = new T3.Group(); gp.position.set(5.5, 3.2, 0); g.add(gp); const pts = []; for (let t = -3; t <= 3; t += 0.1) pts.push([t * 0.8, E.ACT.gelu(t) * 0.8, 0]); gp.add(W.line(pts, COL.mlp, { op: 1 })); gp.add(W.line([[-2.6, 0, 0], [2.6, 0, 0]], '#5A6488')); gp.add(W.line([[0, -0.6, 0], [0, 2.6, 0]], '#5A6488'));
        c.L.pre[c.i].forEach((z, j) => { const zz = Math.max(-3, Math.min(3, z)); gp.add(W.sphere([zz * 0.8, E.ACT.gelu(zz) * 0.8, 0], 0.09, '#FFFFFF')); }); txt(gp, 'GELU', [2.9, 2.3, 0], { size: 0.4, color: COL.mlp });
      }
    },
  });

  let favCache = null;
  function neuronFavs(l) { // palavras do corpus que mais acendem cada neurônio da MLP (medido)
    if (!favCache || favCache.m !== W.S.model) favCache = { m: W.S.model, b: {} };
    if (favCache.b[l]) return favCache.b[l];
    const best = [...Array(W.S.model.cfg.dff)].map(() => new Map());
    M.corpus().forEach(s => { const t = M.encode(s).slice(0, M.CFG.T); const tr = E.forward(W.S.model, t.map(x => x.id), W.FLAGS); tr.layers[l].hidden.forEach((row, i) => row.forEach((v, j) => { const w = t[i].word; if (!best[j].has(w) || best[j].get(w) < v) best[j].set(w, v); })); });
    return (favCache.b[l] = best.map(m => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3)));
  }
  function generate() {
    let words = M.encode(W.S.text).map(t => t.word); const steps = [];
    for (let n = 0; n < 5 && words.length < M.CFG.T; n++) { const ids = words.map(w => M.ID[w] != null ? M.ID[w] : 0), t = E.forward(W.S.model, ids, W.FLAGS), p = t.probs[t.T - 1], b = p.indexOf(Math.max(...p)); steps.push({ w: V[b], p: p[b] }); words.push(V[b]); if (V[b] === '.') break; }
    return { words, steps };
  }
  function lmExtra(g, k, fresh, c) {
    const z = c.tr.logits[c.T - 1], order = z.map((_, j) => j).sort((a, b) => z[b] - z[a]).slice(0, 8);
    if (k === 5) [0.5, 1, 2].forEach((tau, r) => {
      const p = E.softmax(z.map(v => v / tau)).probs, gx = (r - 1) * 7.6 + 2, zz = 0;
      txt(g, `τ = ${String(tau).replace('.', ',')}${tau < 1 ? ' (frio)' : tau > 1 ? ' (quente)' : ''}`, [gx, 6.4, 0], { size: 0.5, mono: false, weight: 700, color: ['#60A5FA', '#EAF0FF', '#FB923C'][r] });
      g.add(W.line([[gx - 3.3, 0.2, 0], [gx + 3.3, 0.2, 0]], '#5A6488'));
      order.forEach((j, t) => { const x = gx + (t - 3.5) * 0.82, b = W.bar(x, zz, Math.max(0.03, p[j] * 5), t === 0 ? '#FFFFFF' : COL.prob, { base: 0.2, w: 0.6, d: 0.6, tip: `${V[j]}: ${fmt(p[j] * 100, 1)}%` }); g.add(pop(b, fresh, r * 250 + t * 50)); if (p[j] > 0.03) txt(g, `${fmt(p[j] * 100, 0)}%`, [x, 0.2 + p[j] * 5 + 0.35, 0], { size: 0.42 }); if (t < 3) txt(g, V[j], [x, -0.3, 0.5], { size: 0.4, color: '#C9D3F5' }); });
    });
    if (k === 6) {
      const gen = generate(), n0 = c.words.length, all = gen.words, X = i => (i - (all.length - 1) / 2) * 2.7;
      all.forEach((w, i) => { const isNew = i >= n0, l = txt(g, w, [X(i), 5.2, 0], { size: 0.6, bg: isNew ? '#F472B6' : '#18213FDD', color: isNew ? '#0B1020' : '#EAF0FF' }); if (isNew && fresh) pop(l, true, (i - n0) * 700 + 300);
        if (isNew) { const s = gen.steps[i - n0], b = W.bar(X(i), 0, Math.max(0.05, s.p * 3.5), COL.prob, { base: 0.6, w: 0.8, d: 0.8 }); g.add(fresh ? pop(b, true, (i - n0) * 700 + 300) : b); txt(g, `${fmt(s.p * 100, 0)}%`, [X(i), 0.6 + s.p * 3.5 + 0.4, 0], { size: 0.32 }); g.add(W.line([[X(i - 1) + 0.6, 6, 0], [X(i) - 0.6, 6, 0]], '#F9A8D4', { dash: 0.15 })); } });
      txt(g, 'chance da palavra escolhida em cada rodada', [0, -0.3, 0], { size: 0.3, mono: false, color: '#8A94B8' });
    }
  }

  /* ================= 10. LM HEAD ================= */
  dive('lmhead', {
    title: 'LM Head: do vetor à próxima palavra', color: COL.logit,
    ana: [{ diz: 'O resumo final da frase inteira, guardado no último token.', falha: 'Não é um resumo escrito: é o vetor do último token, que juntou informação das palavras anteriores, mas nem tudo delas.' }, { diz: 'O dicionário: cada palavra tem uma ficha (um vetor).', falha: 'A ficha de cada palavra é a mesma linha da tabela de entrada, e a comparação é um produto escalar: mede direção e tamanho, não sentido.' }, { diz: 'Nota de compatibilidade entre o resumo e cada ficha. Clique numa palavra para ver a conta.', falha: 'A ficha de cada palavra é a mesma linha da tabela de entrada, e a comparação é um produto escalar: mede direção e tamanho, não sentido.' }, { diz: 'Uma roleta: a fatia de cada palavra depende da nota. Clique numa barra para ver a roleta.', falha: 'A roleta só gira quando a escolha é por sorteio. Se o modelo sempre pega a maior nota, a maior fatia ganha toda vez.' }, { diz: 'O corretor do teclado escolheu a sua sugestão.', falha: 'O corretor sugere e você escolhe. Aqui o modelo escolhe sozinho e não volta atrás: cada palavra que sai vira entrada para a próxima.' }],
    view: () => W.view([0, 4.8, 0], 19, -0.55, 1.18),
    steps: [
      { txt: c => `O vetor final h do último token (“${c.words[c.T - 1]}”), depois da última normalização. Ele resume a frase inteira.`, tex: c => `h = ${vec(c.tr.H[c.T - 1])}` },
      { txt: 'Cada palavra do vocabulário tem um vetor de saída. Com weight tying, é a mesma linha da tabela de embeddings.', tex: 'W_{\\text{out}} = E^{\\top}' },
      { quiz: { q: 'os logits (notas) de todas as palavras somam 1?', opts: ['sim, sempre', 'não: são notas livres, podem até ser negativas; quem faz somar 1 é o softmax', 'só depois do treino'], ok: 1, why: 'Logits são produtos escalares, sem nenhuma restrição. O softmax é que os transforma em probabilidades.' },
        txt: 'Logit de cada palavra = produto escalar entre h e o vetor dela. Barras para cima: alinhadas com h; para baixo: opostas. Logits não são probabilidades.', tex: c => { const z = c.tr.logits[c.T - 1], b = z.indexOf(Math.max(...z)); return `z_{${wq(V[b])}} = h \\cdot e_{${wq(V[b])}} + b = ${fmt(z[b], 3)}`; } },
      { txt: c => `Softmax transforma os ${c.tr.logits[0].length} logits em probabilidades que somam 1. Pequenas diferenças de logit viram grandes diferenças de probabilidade.`, tex: c => { const z = c.tr.logits[c.T - 1], p = c.tr.probs[c.T - 1], b = z.indexOf(Math.max(...z)); return `p_{${wq(V[b])}} = \\frac{e^{z_{${wq(V[b])}}}}{\\sum_j e^{z_j}} = ${fmt(p[b] * 100, 1)}\\%`; } },
      { txt: c => { const p = c.tr.probs[c.T - 1], b = p.indexOf(Math.max(...p)); return `A palavra mais provável é “${V[b]}”. Clique no rótulo para acrescentá-la à frase e rodar o Transformer de novo.`; }, tex: c => { const p = c.tr.probs[c.T - 1], b = p.indexOf(Math.max(...p)); return `\\arg\\max_k\\ p_k = \\text{“${V[b]}”}`; } },
      { txt: 'Temperatura: antes do softmax, as notas são divididas por τ. Frio (τ < 1) deixa a roleta viciada no favorito; quente (τ > 1) deixa a roleta mais justa e o texto mais variado (e mais errático).', tex: 'p_k = \\frac{e^{z_k/\\tau}}{\\sum_j e^{z_j/\\tau}}', ana: { diz: 'Um termostato da ousadia: gelado, o modelo sempre escolhe o óbvio; quente, arrisca palavras improváveis.', falha: 'A temperatura não deixa o modelo mais criativo: só achata ou estica as fatias da roleta que ele já tinha.' } },
      { txt: 'Prever, escolher, repetir: a palavra escolhida entra na frase e o Transformer inteiro roda de novo para escolher a seguinte. É assim que um texto inteiro é gerado, uma palavra por vez.', tex: '\\text{frase} \\to \\text{próxima} \\to \\text{frase} + \\text{próxima} \\to \\cdots', ana: { diz: 'Como o corretor do celular, se você aceitasse a sugestão do meio várias vezes seguidas.', falha: 'O corretor sugere palavras soltas. O modelo recalcula a frase inteira a cada palavra, e uma escolha estranha no começo segue junto até o fim.' }, act: () => ({ label: 'Usar a frase gerada ▸', fn: () => { const gen = generate(); W.S.text = gen.words.join(' '); $('#sent').value = W.S.text; W.compute(); W.S.tok = W.S.words.length - 1; W.H.D.k = 0; W.H.rerender(); } }) },
    ],
    build(g, k, fresh, c) {
      if (k >= 5) return lmExtra(g, k, fresh, c);
      const Em = W.S.model.E, last = c.T - 1, h = c.tr.H[last], z = c.tr.logits[last], p = c.tr.probs[last], best = p.indexOf(Math.max(...p)), melhores = z.map((_, i) => i).sort((a, b) => z[b] - z[a]).slice(0, 5);
      const visiveis = new Set(W.vis(melhores, innerWidth <= 760 ? 22 : 36)), fora = [...Em.keys()].filter(w => w && !visiveis.has(w)); // com 549 palavras, só algumas ganham nome e barra; as outras são pontos
      const pr = linProj(Em.slice(1), 5), base = new T3.Group(); base.position.y = 4.8; g.add(base); axes3(base, 6);
      let ph = pr.P(h), shrink = 1, col5 = null; const ln = Math.hypot(...ph); if (ln > 6.5) { shrink = ln / 6.5; ph = ph.map(x => x / shrink); }
      grow(base, [0, 0, 0], ph, '#FFFFFF', { r: 0.07, label: 'h', lsize: 0.7, glow: 0.8 }, fresh && k === 0);
      { // caixa invisível do tamanho da nuvem de palavras: o passo 1 (só h) enquadra igual aos seguintes, sem a seta ocupar a tela toda
        const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; Em.forEach((e, w) => { if (!w) return; const q = pr.P(e); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], q[i]); hi[i] = Math.max(hi[i], q[i]); } });
        // a partir do passo 3, as 5 melhores ganham nome numa coluna ao lado da nuvem (os pontos delas ficam colados e os nomes se sobrepunham)
        const tp = melhores.map(w => pr.P(Em[w])), y0 = Math.max(...tp.map(q => q[1])) + 1.2; col5 = { x: hi[0] + 1.4, z: (lo[2] + hi[2]) / 2, y: i => y0 - i * 1.1 };
        if (k >= 2) { hi[0] = Math.max(hi[0], col5.x + 2.6); hi[1] = Math.max(hi[1], y0 + (k === 4 ? 1.8 : 0.5)); lo[1] = Math.min(lo[1], col5.y(4) - 0.5); }
        const cx = lo.map((a, i) => (a + hi[i]) / 2), sz = lo.map((a, i) => Math.max(0.1, hi[i] - a)), bx = W.box(cx, sz, '#000000'); bx.material.visible = false; base.add(bx);
      }
      if (k >= 1 && fora.length) base.add(W.cloud(fora.length, () => '#8FA3D6', 0.14, k >= 2 ? 0.3 : 0.55).set(i => pr.P(Em[fora[i]])));
      if (k >= 1) Em.forEach((e, w) => {
        if (!visiveis.has(w) || !w) return; const pt = pr.P(e), top = melhores.includes(w);
        base.add(pop(W.sphere(pt, 0.1, '#8FA3D6', { op: k >= 2 && !top ? 0.4 : 1, tip: `“${V[w]}”: logit ${fmt(z[w], 2)} · p ${fmt(p[w] * 100, 1)}% · clique para ver a conta`, onClick: () => W.inspect(W.R.logit(w)) }), fresh && k === 1, w * 20));
        if (k === 1) txt(base, V[w], [pt[0] + 0.15, pt[1] - 0.35, pt[2]], { size: 0.46, color: '#8A94B8' });
        if (k >= 2 && k <= 3) {
          const zm = W.maxAbs([z]), hgt = k === 2 ? z[w] / zm * 2.5 : p[w] * 6, col = k === 2 ? (z[w] >= 0 ? COL.logit : '#6D3A7A') : (w === best ? '#FFFFFF' : COL.prob);
          const b = W.box([pt[0], pt[1] + hgt / 2, pt[2]], [0.18, Math.max(0.02, Math.abs(hgt)), 0.18], col, { op: 0.9, tip: `“${V[w]}”: ${k === 2 ? 'logit ' + fmt(z[w], 3) : 'p ' + fmt(p[w] * 100, 2) + '%'}`, onClick: () => W.inspect(k === 2 ? W.R.logit(w) : W.R.probs(w)) }); base.add(b);
          if (fresh) { const h0 = k === 3 ? z[w] / zm * 2.5 : 0; W.anim(900, t => { const hh = h0 + (hgt - h0) * W.ease(t), aa = Math.max(0.02, Math.abs(hh)); b.scale.y = aa; b.position.y = pt[1] + hh / 2; }, null, w * 15); }
        }
      });
      if (k >= 2) melhores.forEach((w, i) => { // coluna das 5 maiores notas, da maior para a menor, com o número real de cada uma
        const pt = pr.P(Em[w]), q = [col5.x, col5.y(i), col5.z], val = k === 2 ? `z ${fmt(z[w], 1)}` : `${fmt(p[w] * 100, p[w] < 0.01 ? 2 : 0)}%`, eh = w === best;
        base.add(W.line([pt, [q[0] - 0.15, q[1], q[2]]], eh ? '#FFFFFF' : '#C084FC', { op: eh ? 0.8 : 0.45 }));
        const l = txt(base, `${V[w]}  ${val}`, [q[0] + 1.3, q[1], q[2]], { size: 0.62, color: eh ? '#0B1020' : '#F5D0FE', bg: eh ? '#F5D0FE' : '#18213FDD', weight: eh ? 700 : 400 });
        Object.assign(l.userData, { tip: `“${V[w]}”: logit ${fmt(z[w], 2)} · p ${fmt(p[w] * 100, 1)}% · clique para ver a conta`, onClick: () => W.inspect(k === 2 ? W.R.logit(w) : W.R.probs(w)) }); W.pickables.push(l);
      });
      if (k === 4) { const pt = pr.P(Em[best]); base.add(W.sphere(pt, 0.22, '#FFFFFF', { glow: 1 })); const l = LB(`+ ${V[best]}   ${fmt(p[best] * 100, 0)}%`, { size: 0.75, mono: true, color: '#0B1020', bg: COL.prob, weight: 700 }); l.position.set(col5.x + 1.3, col5.y(0) + 1.2, col5.z); base.add(W.line([[pt[0], pt[1] + 0.25, pt[2]], [col5.x + 0.2, col5.y(0) + 0.9, col5.z]], COL.prob, { op: 0.7 })); Object.assign(l.userData, { pri: 2, tip: `acrescentar “${V[best]}”`, onClick: () => { let w = M.encode(W.S.text).map(t => t.word).concat(V[best]); if (w.length > M.CFG.T) w = w.slice(w.length - M.CFG.T); W.S.text = w.join(' '); $('#sent').value = W.S.text; W.compute(); W.S.tok = W.S.words.length - 1; D.k = 0; render(true); }, enter: true }); W.pickables.push(l); base.add(pop(l, fresh)); }
      W.note(`${fora.length && k >= 1 ? `com nome: ${visiveis.size} das ${Em.length - 1} palavras · ` : ''}${shrink > 1 ? `h desenhada ${fmt(shrink, 1)}× menor · ` : ''}projeção linear ${h.length}D → 3D · os produtos escalares são calculados em ${h.length}D`);
    },
  });
  W.dive = dive; W.H = { grow, moveArrow, pop, txt, linProj, axes3, pm, vec, wq, plane2D, hull, polygon, stepTo, rerender: () => D && render(false), refaz: () => D && render(true), /* a rede desta cena acabou de treinar: redesenha tudo, com botões e câmera */ replay: () => { if (D) { D.refaz(); montaTempo(); } }, get D() { return D; } };
})();
