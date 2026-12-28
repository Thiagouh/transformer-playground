/* Transformer 3D — inicialização: treina o modelo de verdade no navegador e abre o mapa. */
(function () {
  'use strict';
  const { E, M, AG, $ } = W;
  $('#info').onclick = () => W.toggleExplain();
  $('#full').onclick = () => W.toggleFull();
  $('#home').onclick = () => showWelcome();
  // cada botão abre a seção do modelo escolhido: a do GPT ou a do outro tipo de Transformer (modelos.js)
  W.secao = s => { if (W.outro()) { W.abreSecao(s); return; } if (s === 'mapa') { if (W.curName === 'mapa') return; W.hist = []; W.open('mapa'); } else if (W.curName !== s) W.push(s); else if (!['lab', 'avancado'].includes(s)) W.open(s); }; // já estava nela: recomeça, sem empilhar a mesma seção no voltar
  document.querySelectorAll('#topnav [data-nav]').forEach(b => { if (b.dataset.nav !== 'faq') b.onclick = () => W.secao(b.dataset.nav); });
  try { W.S.flat = localStorage.getItem('t3-flat') === '1'; } catch (e) { /* sem armazenamento */ }
  const set2d = () => { $('#b2d').textContent = W.S.flat ? '2D' : '3D'; $('#b2d').classList.toggle('on', !!W.S.flat); $('#b2d').title = W.S.flat ? 'Etapas em 2D (clique para 3D)' : 'Etapas em 3D (clique para 2D)'; };
  $('#b2d').onclick = () => { W.S.flat = !W.S.flat; try { localStorage.setItem('t3-flat', W.S.flat ? '1' : '0'); } catch (e) { /* ok */ } set2d(); document.body.classList.toggle('flat', W.isFlat()); };
  set2d();
  $('#bintro').onclick = () => { if (W.outro() && W.HISTORIAS[W.modelo]) { W.abreSecao('historia'); return; } if (W.outro()) W.usaModelo('gpt', false); W.hist = []; W.open('intro'); };
  $('#bcomp').onclick = () => W.compara(W.parDe(W.modelo || 'gpt'));
  // menu ⋯ da barra de cima
  const menu = $('#moremenu'), more = $('#bmore');
  const setMenu = open => { menu.hidden = !open; more.setAttribute('aria-expanded', open ? 'true' : 'false'); more.classList.toggle('on', open); };
  more.onclick = e => { e.stopPropagation(); setMenu(menu.hidden); };
  document.addEventListener('click', e => { if (!menu.hidden && !menu.contains(e.target) && e.target !== more) setMenu(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); more.focus(); e.stopPropagation(); } else if (e.key === 'Escape' && !$('#mpanel').hidden) { closePanel(); e.stopPropagation(); } }, true);
  menu.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => { setMenu(false); $('#' + b.dataset.go).click(); }; });
  ['#bintro', '#bcomp', '#full', '#bmodel', '#bvoc', '#bretreina'].forEach(id => $(id).addEventListener('click', () => setMenu(false)));
  // aba ativa: o modo em que a pessoa está
  const NAV = { mapa: 'mapa', camadas: 'camadas', espaco: 'espaco', treino: 'treino', lab: 'lab', avancado: 'avancado', tradutor3d: 'avancado', gpt3d: 'avancado', bert3d: 'avancado', vit3d: 'avancado', moe3d: 'avancado', faq: 'faq', m_mapa: 'mapa', m_camadas: 'camadas', m_espaco: 'espaco', m_treino: 'treino', m_lab: 'lab', m_avancado: 'avancado' };
  W.updateNav = () => { const n = W.curName === 'm_espera' ? W.espera.nome : W.curName, from = [...W.hist].reverse().find(h => NAV[h.name]), key = NAV[n] || (from ? NAV[from.name] : null);
    document.querySelectorAll('#topnav [data-nav]').forEach(b => { b.classList.toggle('on', b.dataset.nav === key); if (b.dataset.nav === key) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    menu.querySelectorAll('.mrow.narrow [data-go]').forEach(b => b.classList.toggle('on', $('#' + b.dataset.go).classList.contains('on'))); };
  $('#speed').onchange = e => { W.S.speed = +e.target.value; };
  $('#sent').addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    W.S.text = e.target.value; e.target.blur(); applySent(); $('#sent').value = W.S.text;
  });
  W.setText = t => { W.S.text = t; applySent(); };
  function applySent() {
    W.compute(); if (!W.S.tr) return;
    if (W.curName === 'mapa') W.scenes.mapa.rebuild(); else W.open(W.curName, { layer: W.S.layer });
  }
  // aviso de palavras fora do vocabulário: um toque troca a palavra pela sugestão (ou fecha o aviso)
  $('#sentwarn').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.classList.contains('svoc')) { W.openWords($('#sent')); return; }
    if (b.classList.contains('swx')) { $('#sentwarn').hidden = true; return; }
    W.S.text = W.fixWord(W.S.text, b.dataset.from, b.dataset.to); $('#sent').value = W.S.text; applySent();
  });

  W.montaModelos();

  // ---------- treino (por tamanho de modelo), com cache ----------
  const cache = {}, vez = W.L.turn(); // só o último tamanho pedido pode terminar o treino e virar o modelo da tela
  try { W.S.size = localStorage.getItem('t3-tamanho') || 'medio'; } catch (e) { W.S.size = 'medio'; } // o padrão é o menor que dá conta do vocabulário grande
  if (!M.SIZES[W.S.size]) W.S.size = 'medio';
  function train(size, done, prog) {
    const t = vez.next();
    if (cache[size]) { done(cache[size]); return; }
    const Z = M.SIZES[size], cfg = M.cfgOf(size);
    $('#lh1').textContent = `Treinando um Transformer ${Z.name} no seu navegador`;
    $('#lsub').textContent = `d = ${Z.d} · ${Z.H} cabeças · ${Z.L} blocos · MLP ${Z.d} → ${Z.dff} → ${Z.d}`;
    const placa = (quando, c) => `modelo ${Z.name} treinado ${quando} · ${c.resumo}`;
    const mostra = () => { if (prog) return; $('#loading').classList.remove('gone'); $('#lbar').style.transform = 'scaleX(0)'; $('#lloss').textContent = 'preparando…'; $('#lcancel').hidden = !W.S.model; $('#lcancel').focus(); };
    const pairs = M.treino(size), rng = E.mulberry32(5), aquece = pairs.length > 16, init = M.randomModel(7, size), P = AG.toTensors(init), losses = [], snaps = [], film = [];
    const opt = new AG.Optimizer(AG.paramList(P, W.FLAGS), { kind: 'adamw', lr: Z.lr, wd: 0.01 });
    const STEPS = Z.steps, frames = new Set(W.L.filmSteps(STEPS)), marks = new Set([0, 5, 15, 30, 60, 100, 160, 250, 500, 800]); // retratos do modelo durante o treino, para o Laboratório
    // digital do treino: erro e empurrões do primeiro lote, mais a receita. Muda se a rede, as frases ou as contas mudarem.
    const L0 = AG.batchLoss(P, M.lote(pairs, E.mulberry32(5)), W.FLAGS); AG.backward(L0);
    const dig = W.guarda.digital(L0.d, ...AG.paramList(P, W.FLAGS).map(p => p.t.g || [0]), STEPS, Z.lr, train.toString() + AG.Optimizer.toString());
    let k = 0, first = null, loss = 0, suave = null; // com lotes sorteados o erro treme; a curva mostra a média recente
    const chunk = () => {
      if (!vez.valid(t)) return;
      const t0 = performance.now();
      while (k < STEPS && performance.now() - t0 < 40) {
        if (marks.has(k)) snaps.push({ step: k, model: AG.fromTensors(P, cfg) });
        if (frames.has(k)) film.push({ step: k, model: AG.fromTensors(P, cfg) }); // retratos mais frequentes, para a tela Treino
        opt.zeroGrad(); const L = AG.batchLoss(P, M.lote(pairs, rng), W.FLAGS); AG.backward(L);
        if (aquece) opt.o.lr = Z.lr * Math.min(1, (k + 1) / 20) * (1 - 0.9 * k / STEPS); // lotes sorteados pedem passo menor no fim, senão o modelo fica balançando
        W.treinou = performance.now(); opt.step(); suave = suave == null ? L.d[0] : aquece ? suave * 0.95 + L.d[0] * 0.05 : L.d[0]; loss = suave; losses.push(loss); if (first == null) first = loss; k++;
      }
      $('#lbar').style.transform = `scaleX(${k / STEPS})`;
      $('#lloss').textContent = `passo ${k}/${STEPS} · loss ${W.fmt(first, 2)} → ${W.fmt(loss, 2)}`;
      if (prog) prog(k, STEPS, first, loss, Z);
      if (k < STEPS) { W.jaVolto(chunk); return; }
      const model = AG.fromTensors(P, cfg); snaps.push({ step: STEPS, model }); film.push({ step: STEPS, model });
      cache[size] = { model, train: { losses, snaps, film, init, pairs: pairs.length, targets: pairs.reduce((a, p) => a + p.y.length, 0), steps: STEPS },
        resumo: `${STEPS} passos · loss ${W.fmt(first, 2)} → ${W.fmt(loss, 2)} · ${M.SIZES[size].V - 1} palavras · ${pairs.length.toLocaleString('pt-BR')} frases` };
      W.guarda.poe('gpt:' + size, dig, cache[size]); cache[size].badge = placa('agora no seu navegador', cache[size]); done(cache[size]);
    };
    // já treinou neste aparelho? então abre direto
    W.guarda.le('gpt:' + size, dig).then(c => {
      if (!vez.valid(t)) return; if (!c) { mostra(); setTimeout(chunk, 30); return; }
      c.badge = placa('neste navegador, numa visita anterior', c); cache[size] = c; done(c);
    });
  }
  function use(c) {
    W.S.model = c.model; W.S.train = c.train; M.setSize(c.model.cfg.size); W.placaGPT = c.badge; if (!W.outro()) $('#badge').textContent = c.badge;
    W.S.head = Math.min(W.S.head || 0, c.model.cfg.H - 1);
    W.compute(); $('#loading').classList.add('gone'); renderModelCard();
  }
  W.setSize = size => {
    if (size === W.S.size && W.S.model) return;
    const before = W.S.size;
    // desistir no meio: o modelo de antes continua na tela, com o nome certo
    $('#lcancel').onclick = () => { vez.cancel(); W.S.size = before; try { localStorage.setItem('t3-tamanho', before); } catch (e) { /* ok */ } $('#loading').classList.add('gone'); $('#bmore').focus(); };
    W.S.size = size; try { localStorage.setItem('t3-tamanho', size); } catch (e) { /* ok */ }
    const where = W.curName, opts = W.curOpts || {};
    train(size, c => { use(c); if (W.outro()) return; W.hist = []; if (where === 'mapa' || !where) { W.open('mapa', {}); } else W.open(where, Object.assign({}, opts, { layer: Math.min(opts.layer || 0, c.model.cfg.L - 1) })); });
  };
  // treina o tamanho atual do zero; desistir no meio devolve o modelo que estava na tela
  W.retreinaGPT = () => {
    const size = W.S.size, antes = cache[size], where = W.curName, opts = W.curOpts || {}; if (!antes) return;
    delete cache[size]; W.guarda.tira('gpt:' + size);
    $('#lcancel').onclick = () => { vez.cancel(); cache[size] = antes; $('#loading').classList.add('gone'); $('#bmore').focus(); };
    train(size, c => { use(c); if (!W.outro()) { W.hist = []; W.open(where || 'mapa', opts); } });
  };
  $('#bretreina').onclick = () => W.treinaDeNovo();

  // ---------- ficha do modelo ----------
  const GPT = [
    { n: 'GPT-2 small', d: 768, H: 12, L: 12, ff: 3072, V: '50 257', T: '1 024', p: '124 milhões' },
    { n: 'GPT-3', d: 12288, H: 96, L: 96, ff: 49152, V: '50 257', T: '2 048', p: '175 bilhões' },
  ];
  const nParams = m => { let n = m.E.length * m.E[0].length + m.P.length * m.P[0].length + 2 * m.lnf.g.length + m.bout.length; m.blocks.forEach(b => { n += 4 * b.ln1.g.length; b.heads.forEach(h => { n += 3 * h.Wq.length * h.Wq[0].length; }); n += b.Wo.length * b.Wo[0].length + b.bo.length + b.W1.length * b.W1[0].length + b.b1.length + b.W2.length * b.W2[0].length + b.b2.length; }); return n; };
  W.nParams = () => nParams(W.S.model);
  function renderModelCard() {
    const m = W.S.model, c = m.cfg, Z = M.SIZES[W.S.size] || M.SIZES.mini;
    $('#bmodel').textContent = `modelo: ${Z.name}`; $('#bvoc').textContent = `ver ${c.V - 1} palavras`; $('#wvoc').textContent = `ver as ${c.V - 1} palavras que ele conhece`; $('#vpanel').hidden = true;
    const rows = [['', 'este modelo'].concat(GPT.map(g => g.n)),
      ['largura do vetor (d)', c.d].concat(GPT.map(g => g.d.toLocaleString('pt-BR'))),
      ['cabeças de atenção', c.H].concat(GPT.map(g => g.H)),
      ['blocos (camadas)', c.L].concat(GPT.map(g => g.L)),
      ['neurônios da MLP', c.dff].concat(GPT.map(g => g.ff.toLocaleString('pt-BR'))),
      ['vocabulário', c.V].concat(GPT.map(g => g.V)),
      ['contexto máximo', c.T].concat(GPT.map(g => g.T)),
      ['parâmetros', nParams(m).toLocaleString('pt-BR')].concat(GPT.map(g => g.p))];
    $('#mtable').innerHTML = rows.map((r, k) => `<tr>${r.map((x, j) => k === 0 ? `<th>${x}</th>` : j === 0 ? `<td class="mk">${x}</td>` : `<td${j === 1 ? ' class="me"' : ''}>${x}</td>`).join('')}</tr>`).join('');
    [...document.querySelectorAll('#msizes button')].forEach(b => { b.classList.toggle('on', b.dataset.size === W.S.size); b.setAttribute('aria-pressed', b.dataset.size === W.S.size); });
  }
  $('#msizes').innerHTML = Object.entries(M.SIZES).map(([k, z]) => `<button data-size="${k}"><b>${z.name}</b><span>${z.V - 1} palavras · d=${z.d}</span><span>${z.H} cabeças · ${z.L} blocos</span></button>`).join('');
  [...document.querySelectorAll('#msizes button')].forEach(b => { b.onclick = () => { $('#mpanel').hidden = true; W.setSize(b.dataset.size); }; });
  function closePanel() { $('#mpanel').hidden = true; more.focus(); }
  $('#bmodel').onclick = () => { $('#vpanel').hidden = true; $('#mpanel').hidden = !$('#mpanel').hidden; if (!$('#mpanel').hidden) $('#mclose').focus(); };
  $('#mclose').onclick = closePanel;

  // ---------- tela inicial ----------
  let orbit = null;
  function predict() {
    if (!W.S.model) return;
    const toks = M.encode($('#wsent').value || '').slice(-M.CFG.T); if (!toks.length) { $('#wpred').innerHTML = '…<span class="wtop">escreva uma ou mais palavras, por exemplo “o gato bebeu”</span>'; return; }
    const tr = E.forward(W.S.model, toks.map(t => t.id), W.FLAGS), Tm = W.S.temp || 0;
    // com temperatura, as probabilidades mostradas são softmax(logits / T), calculadas de verdade
    // com corte (top-k / top-p), as que ficam fora têm chance 0 e as restantes são renormalizadas para somar 1
    const sm = Tm > 0 ? E.sample(tr.logits[tr.T - 1], sampOpts()) : null, p = sm ? sm.renorm : tr.probs[tr.T - 1];
    const top = p.map((v, i) => [v, i]).filter(x => !sm || sm.keep[x[1]]).sort((a, b) => b[0] - a[0]).slice(0, 3);
    const nk = sm ? sm.keep.filter(Boolean).length : p.length;
    const pc = v => (v >= 0.995 ? '>99' : v < 0.005 ? '<1' : Math.round(v * 100)) + '%';
    const unk = [...new Set(toks.filter(t => !t.known).map(t => t.word))], fx = unk.map(w => [w, W.suggestWord(w)]).filter(f => f[1] != null);
    $('#wpred').innerHTML = `${W.esc(M.VOCAB[top[0][1]])}<small>${pc(top[0][0])}</small>`
      + `<span class="wtop">${Tm > 0 ? `com T=${Tm.toFixed(1)}${cutLabel() ? ', ' + cutLabel() : ''}: ` : ''}${top.length > 1 ? 'outras apostas: ' + top.slice(1).map(([v, i]) => `${W.esc(M.VOCAB[i])} ${pc(v)}`).join(' · ') : 'só essa palavra passou no corte'}${sm && nk < p.length ? ` · ${nk} de ${p.length} palavras passam no corte` : ''}</span>`
      + `<span class="wgen"><button class="wadd" data-n="1" title="${Tm > 0 ? 'o modelo sorteia a próxima palavra com essas probabilidades e passa a usá-la como contexto' : 'o modelo escreve a palavra mais provável e passa a usá-la como contexto'}">${Tm > 0 ? '+ sortear palavra' : '+ ' + W.esc(M.VOCAB[top[0][1]])}</button><button class="wadd" data-n="end" title="repete: prevê, escolhe a próxima palavra, prevê de novo, até o ponto">completar até o ponto</button></span>`
      + (unk.length ? `<small class="wunk">fora do vocabulário: ${unk.map(W.esc).join(', ')}${fx.length ? ' · trocar: ' + fx.map(([a, b]) => `<button class="sfix" data-from="${W.esc(a)}" data-to="${W.esc(b)}">${W.esc(a)} → ${b ? W.esc(b) : 'remover'}</button>`).join(' ') : ''}</small>` : '');
  }
  // geração autorregressiva de verdade: prevê, escreve a mais provável (greedy), põe no contexto e prevê de novo
  function nextWord(text) { const toks = M.encode(text).slice(-M.CFG.T); if (!toks.length) return null;
    const tr = E.forward(W.S.model, toks.map(t => t.id), W.FLAGS);
    return M.VOCAB[E.sample(tr.logits[tr.T - 1], sampOpts()).chosen]; }
  // corte antes do sorteio: top-k fica com as k mais prováveis; top-p fica com as mais prováveis até somar p
  function sampOpts() { const c = W.S.cut || '', o = { temperature: W.S.temp || 0 };
    if (c[0] === 'k') o.topK = +c.slice(1); else if (c[0] === 'p') o.topP = +c.slice(1); return o; }
  const cutLabel = () => { const c = W.S.cut || ''; return c[0] === 'k' ? `top-k=${c.slice(1)}` : c[0] === 'p' ? `top-p=${c.slice(1)}` : ''; };
  // temperatura: 0 = greedy (sempre a mais provável); maior que 0 = sorteio com softmax(logits / T)
  const tempLabel = t => t === 0 ? '0 · sempre a mais provável' : `${t.toFixed(1)} · ${t < 1 ? 'mais conservador' : t === 1 ? 'probabilidades do modelo' : 'mais ousado'}`;
  $('#wtk').addEventListener('input', () => { W.S.temp = +$('#wtk').value; $('#wtv').textContent = tempLabel(W.S.temp); $('#wcutw').hidden = !(W.S.temp > 0); predict(); });
  $('#wcut').addEventListener('change', () => { W.S.cut = $('#wcut').value; predict(); });
  $('#wpred').addEventListener('click', e => {
    const g = e.target.closest('button.wadd');
    if (g && W.S.model) { let t = ($('#wsent').value || '').trim(); const n = g.dataset.n === 'end' ? 12 : 1;
      for (let k = 0; k < n; k++) { const w = nextWord(t); if (w == null) break; t = (t + ' ' + w).trim(); if (w === '.') break; }
      $('#wsent').value = t; predict(); return; }
    const b = e.target.closest('button.sfix'); if (!b) return;
    $('#wsent').value = W.fixWord($('#wsent').value || '', b.dataset.from, b.dataset.to); predict();
  });
  // GPT escolhido antes de ele terminar de treinar: a tela inicial mostra o progresso e o mapa abre sozinho no fim
  let querGPT = false; W.esperaGPT = () => { showWelcome(); querGPT = true; $('#welcome').scrollTop = 0; };
  function ready() {
    document.querySelectorAll('#welcome button').forEach(x => { x.disabled = false; });
    $('#wbar').classList.add('done'); predict();
    // quem escolheu outro modelo antes do fim deste treino já está em outra tela: o mapa do GPT não pode entrar por cima
    if (!W.outro()) { W.hist = []; W.open('mapa', {}); if (W.links.chegou()) querGPT = false; else bgView(); if (querGPT) leave('mapa'); }
    if (!orbit) { let off = false; orbit = () => { const on = document.body.classList.contains('welcome'), cam = W.camera;
      if (on) { if (!W.calm()) W.C.th += 0.0010; if (innerWidth > 820) { cam.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.2, 0, innerWidth, innerHeight); off = true; } }
      else if (off) { cam.clearViewOffset(); off = false; } }; W.frameHooks.add(orbit); }
  }
  function bgView() { const st = W.mapState && W.mapState.stations, q = st && st.find(s => s.lanes); if (q) setTimeout(() => { if (document.body.classList.contains('welcome')) W.fly({ t: new THREE.Vector3(q.group.position.x + 6, 2.2, q.group.position.z), r: 30, th: -0.9, ph: 1.08 }, 1400); }, 300); }
  function showWelcome() { if (W.outro()) W.usaModelo('gpt', false); querGPT = false; $('#mespera').hidden = true; document.body.classList.add('welcome'); $('#welcome').classList.remove('gone'); $('#wsent').value = W.S.text || 'o gato bebeu'; predict(); if (W.S.model) { W.hist = []; W.open('mapa', {}); bgView(); } }
  function leave(go) {
    const s = ($('#wsent').value || '').trim(); if (s && s !== W.S.text) { W.S.text = s; $('#sent').value = s; W.compute(); }
    document.body.classList.remove('welcome'); $('#welcome').classList.add('gone'); W.hist = [];
    if (go === 'mapa') W.open('mapa', { intro: true }); else if (go === 'intro') W.open('intro', {}); else { W.hist = [{ name: 'inicio' }]; W.open(go); }
  }
  W.inicio = showWelcome;
  $('#wstart').onclick = () => leave('intro');
  $('#wmap').onclick = () => leave('mapa');
  document.querySelectorAll('.wmodes button').forEach(x => { x.onclick = () => leave(x.dataset.go); });
  $('#wsent').addEventListener('input', predict);
  $('#wsent').addEventListener('keydown', e => { if (e.key === 'Enter') leave('mapa'); });
  document.body.classList.add('welcome'); $('#loading').classList.add('gone');
  W.links.comeca(); // chegou por um link para outro modelo: ele treina primeiro

  if (/manual/.test(location.search)) { W.S.size = 'mini'; use({ model: M.manualModel(), train: null, badge: 'pesos manuais (didáticos, não treinados)' }); $('#wstat').textContent = 'pesos manuais (didáticos, não treinados)'; ready(); return; }
  train(W.S.size, c => { use(c); $('#wstat').textContent = c.badge; ready(); }, (k, n, first, loss, Z) => {
    $('#wbar i').style.transform = `scaleX(${k / n})`;
    $('#wstat').textContent = `treinando o modelo ${Z.name} no seu navegador · passo ${k}/${n} · erro (loss) ${W.fmt(first, 2)} → ${W.fmt(loss, 2)}`;
  });
})();
