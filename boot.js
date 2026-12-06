/* Transformer 3D — inicialização: treina o modelo de verdade no navegador e abre o mapa. */
(function () {
  'use strict';
  const { E, M, AG, $ } = W;
  $('#info').onclick = () => W.toggleExplain();
  $('#full').onclick = () => W.toggleFull();
  $('#home').onclick = () => showWelcome();
  $('#space').onclick = () => W.push('espaco');
  $('#btrain').onclick = () => W.push('treino');
  $('#blayers').onclick = () => W.push('camadas');
  try { W.S.flat = localStorage.getItem('t3-flat') === '1'; } catch (e) { /* sem armazenamento */ }
  const set2d = () => { $('#b2d').textContent = W.S.flat ? '2D' : '3D'; $('#b2d').classList.toggle('on', !!W.S.flat); $('#b2d').title = W.S.flat ? 'Etapas em 2D (clique para 3D)' : 'Etapas em 3D (clique para 2D)'; };
  $('#b2d').onclick = () => { W.S.flat = !W.S.flat; try { localStorage.setItem('t3-flat', W.S.flat ? '1' : '0'); } catch (e) { /* ok */ } set2d(); };
  set2d();
  $('#bintro').onclick = () => { W.hist = []; W.open('intro'); };
  $('#bmap').onclick = () => { W.hist = []; W.open('mapa'); };
  $('#speed').onchange = e => { W.S.speed = +e.target.value; };
  $('#sent').addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    W.S.text = e.target.value; W.compute(); e.target.blur();
    if (!W.S.tr) return;
    if (W.curName === 'mapa') W.scenes.mapa.rebuild(); else W.open(W.curName, { layer: W.S.layer });
  });

  // ---------- treino (por tamanho de modelo), com cache ----------
  const cache = {};
  try { W.S.size = localStorage.getItem('t3-size') || 'mini'; } catch (e) { W.S.size = 'mini'; }
  if (!M.SIZES[W.S.size]) W.S.size = 'mini';
  function train(size, done, prog) {
    if (cache[size]) { done(cache[size]); return; }
    const Z = M.SIZES[size], cfg = M.cfgOf(size);
    $('#lh1').textContent = `Treinando um Transformer ${Z.name} no seu navegador`;
    $('#lsub').textContent = `d = ${Z.d} · ${Z.H} cabeças · ${Z.L} blocos · MLP ${Z.d} → ${Z.dff} → ${Z.d}`;
    if (!prog) { $('#loading').classList.remove('gone'); $('#lbar').style.width = '0%'; }
    const pairs = M.trainingPairs(M.CORPUS), init = M.randomModel(7, size), P = AG.toTensors(init), losses = [];
    const opt = new AG.Optimizer(AG.paramList(P, W.FLAGS), { kind: 'adamw', lr: Z.lr, wd: 0.01 });
    const STEPS = Z.steps; let k = 0, first = null, loss = 0;
    const chunk = () => {
      const t0 = performance.now();
      while (k < STEPS && performance.now() - t0 < 40) {
        opt.zeroGrad(); let tot = 0;
        pairs.forEach(pp => { const L = AG.crossEntropy(AG.forward(P, pp.x, W.FLAGS), pp.y); AG.backward(L); tot += L.d[0]; });
        opt.params.forEach(q => { if (q.t.g) for (let i = 0; i < q.t.g.length; i++) q.t.g[i] /= pairs.length; });
        opt.step(); loss = tot / pairs.length; losses.push(loss); if (first == null) first = loss; k++;
      }
      $('#lbar').style.width = (100 * k / STEPS) + '%';
      $('#lloss').textContent = `passo ${k}/${STEPS} · loss ${W.fmt(first, 2)} → ${W.fmt(loss, 2)}`;
      if (prog) prog(k, STEPS, first, loss, Z);
      if (k < STEPS) { setTimeout(chunk, 0); return; }
      cache[size] = { model: AG.fromTensors(P, cfg), train: { losses, init, pairs: pairs.length, targets: pairs.reduce((a, p) => a + p.y.length, 0), steps: STEPS },
        badge: `modelo ${Z.name} treinado agora no seu navegador · ${STEPS} passos · loss ${W.fmt(first, 2)} → ${W.fmt(loss, 2)} · corpus de ${pairs.length} frases` };
      done(cache[size]);
    };
    setTimeout(chunk, 60);
  }
  function use(c) {
    W.S.model = c.model; W.S.train = c.train; $('#badge').textContent = c.badge;
    W.S.head = Math.min(W.S.head || 0, c.model.cfg.H - 1);
    W.compute(); $('#loading').classList.add('gone'); renderModelCard();
  }
  W.setSize = size => {
    if (size === W.S.size && W.S.model) return;
    W.S.size = size; try { localStorage.setItem('t3-size', size); } catch (e) { /* ok */ }
    const where = W.curName, opts = W.curOpts || {};
    train(size, c => { use(c); W.hist = []; if (where === 'mapa' || !where) { W.open('mapa', {}); } else W.open(where, Object.assign({}, opts, { layer: Math.min(opts.layer || 0, c.model.cfg.L - 1) })); });
  };

  // ---------- ficha do modelo ----------
  const GPT = [
    { n: 'GPT-2 small', d: 768, H: 12, L: 12, ff: 3072, V: '50 257', T: '1 024', p: '124 milhões' },
    { n: 'GPT-3', d: 12288, H: 96, L: 96, ff: 49152, V: '50 257', T: '2 048', p: '175 bilhões' },
  ];
  const nParams = m => { let n = m.E.length * m.E[0].length + m.P.length * m.P[0].length + 2 * m.lnf.g.length + m.bout.length; m.blocks.forEach(b => { n += 4 * b.ln1.g.length; b.heads.forEach(h => { n += 3 * h.Wq.length * h.Wq[0].length; }); n += b.Wo.length * b.Wo[0].length + b.bo.length + b.W1.length * b.W1[0].length + b.b1.length + b.W2.length * b.W2[0].length + b.b2.length; }); return n; };
  W.nParams = () => nParams(W.S.model);
  function renderModelCard() {
    const m = W.S.model, c = m.cfg, Z = M.SIZES[W.S.size] || M.SIZES.mini;
    $('#bmodel').textContent = `modelo: ${Z.name}`;
    const rows = [['', 'este modelo'].concat(GPT.map(g => g.n)),
      ['largura do vetor (d)', c.d].concat(GPT.map(g => g.d.toLocaleString('pt-BR'))),
      ['cabeças de atenção', c.H].concat(GPT.map(g => g.H)),
      ['blocos (camadas)', c.L].concat(GPT.map(g => g.L)),
      ['neurônios da MLP', c.dff].concat(GPT.map(g => g.ff.toLocaleString('pt-BR'))),
      ['vocabulário', c.V].concat(GPT.map(g => g.V)),
      ['contexto máximo', c.T].concat(GPT.map(g => g.T)),
      ['parâmetros', nParams(m).toLocaleString('pt-BR')].concat(GPT.map(g => g.p))];
    $('#mtable').innerHTML = rows.map((r, k) => `<tr>${r.map((x, j) => k === 0 ? `<th>${x}</th>` : j === 0 ? `<td class="mk">${x}</td>` : `<td${j === 1 ? ' class="me"' : ''}>${x}</td>`).join('')}</tr>`).join('');
    [...document.querySelectorAll('#msizes button')].forEach(b => b.classList.toggle('on', b.dataset.size === W.S.size));
  }
  $('#msizes').innerHTML = Object.entries(M.SIZES).map(([k, z]) => `<button data-size="${k}"><b>${z.name}</b><span>d=${z.d} · ${z.H} cabeças · ${z.L} blocos</span></button>`).join('');
  [...document.querySelectorAll('#msizes button')].forEach(b => { b.onclick = () => { $('#mpanel').hidden = true; W.setSize(b.dataset.size); }; });
  $('#bmodel').onclick = () => { $('#mpanel').hidden = !$('#mpanel').hidden; };
  $('#mclose').onclick = () => { $('#mpanel').hidden = true; };

  // ---------- tela inicial ----------
  let orbit = null;
  function predict() {
    if (!W.S.model) return;
    const toks = M.encode($('#wsent').value || '').slice(-M.CFG.T); if (!toks.length) { $('#wpred').textContent = '…'; return; }
    const tr = E.forward(W.S.model, toks.map(t => t.id), W.FLAGS), p = tr.probs[tr.T - 1], b2 = p.indexOf(Math.max(...p)), unk = toks.filter(t => !t.known).length;
    $('#wpred').innerHTML = `${M.VOCAB[b2]}<small>${Math.round(p[b2] * 100)}%</small>` + (unk ? `<small style="color:#FCA5A5">${unk} palavra(s) fora do vocabulário</small>` : '');
  }
  function ready() {
    document.querySelectorAll('#welcome button').forEach(x => { x.disabled = false; });
    $('#wbar').classList.add('done'); predict();
    W.hist = []; W.open('mapa', {});
    bgView();
    if (!orbit) { let off = false; orbit = () => { const on = document.body.classList.contains('welcome'), cam = W.camera;
      if (on) { W.C.th += 0.0010; if (innerWidth > 820) { cam.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.2, 0, innerWidth, innerHeight); off = true; } }
      else if (off) { cam.clearViewOffset(); off = false; } }; W.frameHooks.add(orbit); }
  }
  function bgView() { const st = W.mapState && W.mapState.stations, q = st && st.find(s => s.lanes); if (q) setTimeout(() => W.fly({ t: new THREE.Vector3(q.x + 6, 2.2, 0), r: 30, th: -0.9, ph: 1.08 }, 1400), 300); }
  function showWelcome() { document.body.classList.add('welcome'); $('#welcome').classList.remove('gone'); $('#wsent').value = W.S.text || 'o gato bebeu'; predict(); if (W.S.model) { W.hist = []; W.open('mapa', {}); bgView(); } }
  function leave(go) {
    const s = ($('#wsent').value || '').trim(); if (s && s !== W.S.text) { W.S.text = s; $('#sent').value = s; W.compute(); }
    document.body.classList.remove('welcome'); $('#welcome').classList.add('gone'); W.hist = [];
    if (go === 'mapa') W.open('mapa', { intro: true }); else if (go === 'intro') W.open('intro', {}); else { W.open('mapa', {}); W.push(go); }
  }
  $('#wstart').onclick = () => leave('intro');
  $('#wmap').onclick = () => leave('mapa');
  document.querySelectorAll('.wmodes button').forEach(x => { x.onclick = () => leave(x.dataset.go); });
  $('#wsent').addEventListener('input', predict);
  $('#wsent').addEventListener('keydown', e => { if (e.key === 'Enter') leave('mapa'); });
  document.body.classList.add('welcome'); $('#loading').classList.add('gone');

  if (/manual/.test(location.search)) { W.S.size = 'mini'; use({ model: M.manualModel(), train: null, badge: 'pesos manuais (didáticos, não treinados)' }); $('#wstat').textContent = 'pesos manuais (didáticos, não treinados)'; ready(); return; }
  train(W.S.size, c => { use(c); $('#wstat').textContent = c.badge; ready(); }, (k, n, first, loss, Z) => {
    $('#wbar i').style.width = (100 * k / n) + '%';
    $('#wstat').textContent = `treinando o modelo ${Z.name} no seu navegador · passo ${k}/${n} · erro (loss) ${W.fmt(first, 2)} → ${W.fmt(loss, 2)}`;
  });
})();
