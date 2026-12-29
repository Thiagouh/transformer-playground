/* Transformer 3D — o mesmo lugar em três seções. Mapa, Camadas e Espaço mostram a mesma conta de três jeitos:
   · trocar entre elas pela barra do alto abre o lugar equivalente (Mistura, em Camadas ↔ Mistura e soma, no Mapa), sempre no mesmo bloco;
   · em Camadas e em Espaço, um quadrinho no canto mostra a parada do mapa vista de perto e diz onde a pessoa está na outra seção.
   Quem corresponde a quem é regra sem desenho: elos, em logic.js. O retrato da parada é desenhado uma vez e guardado (W.retrato, em frame.js). */
(function () {
  'use strict';
  const { $ } = W, SECAO = { mapa: 'mapa', camadas: 'camadas', espaco: 'espaco' };

  /* ---------- as três listas do modelo aberto ---------- */
  const gpt = { ch: null };
  function listasGPT() {
    const st = (W.mapState && W.mapState.stations) || [], L = W.S.model.cfg.L, ch = W.S.tr; if (gpt.ch === ch && gpt.n === st.length) return gpt;
    const C = W.CAPS(L), cap = s => { const b = s.block != null ? `b${s.block + 1}-` : '', n = s.name; const r = [[/Texto|Tabela|^Embedding/, 'emb'], [/^Posição|Entrada X/, 'pos'], [/Norm final|Logits/, 'logit'], [/Norm 1/, 'n1'], [/Q, K, V/, 'qkv'], [/Atenção/, 'sc'], [/Mistura/, 'mix'], [/W_O/, 'wo'], [/Residual 1/, 'r1'], [/Norm 2/, 'n2'], [/expansão/, 'w1'], [/projeção/, 'w2'], [/Residual 2/, 'r2']].find(q => q[0].test(n)); return r ? b + r[1] : 'prob'; };
    const P = st.map(s => ({ id: s.name, nome: s.name.replace(/^Bloco \d+ · /, ''), reg: s.block != null ? `Bloco ${s.block + 1}` : '', cap: cap(s) }));
    const S = [{ nome: 'Vocabulário', onde: { cam: 'emb', cobre: [], parada: 'Tabela de embeddings' } }, { nome: 'Embedding', onde: 'emb' }, { nome: '+ posição', onde: 'pos' }];
    for (let l = 1; l <= L; l++) S.push({ nome: `Bloco ${l} · após a atenção`, onde: `b${l}-n1..b${l}-r1` }, { nome: `Bloco ${l} · após a MLP`, onde: `b${l}-n2..b${l}-r2` });
    S.push({ nome: 'Norm final', onde: { cam: 'logit', cobre: [['logit', 'prob']], parada: 'Norm final' } }, { nome: 'A mesma palavra em 2 frases' });
    return Object.assign(gpt, { ch, n: st.length, P, C, S, e: W.L.elos(P, C, S), fotos: new Map() });
  }
  function listas() {
    if (!W.outro()) return W.S.tr && W.mapState.stations.length ? listasGPT() : null; if (!W.pronto()) return null;
    return W.guardaPorEntrada('elos', () => { const p = W.partes(); return Object.assign(p, { e: W.L.elos(p.P, p.C, p.S), fotos: new Map() }); });
  }

  /* ---------- onde a pessoa está ---------- */
  // devolve { s, i, par, cam, esp }: a seção, a posição nela e os lugares equivalentes (-1 = não há)
  function aqui(D) {
    const n = String(W.curName).replace(/^m_/, ''), k = W.curStep ? W.curStep() : 0, o = W.curOpts || {}, e = D.e, deCam = i => (i < 0 ? { par: -1, cam: -1, esp: -1 } : { par: e.par[i], cam: i, esp: e.esp[i] });
    if (n === 'mapa' || n === 'camada') { const p = n === 'camada' ? (o.st == null ? -1 : o.st) : W.outro() ? k - 1 : W.mapState.cur; if (p < 0) return { s: n, i: -1, par: -1, cam: -1, esp: -1 }; const c = e.cap[p]; return { s: n, i: p, par: p, cam: c, esp: c < 0 ? -1 : e.esp[c] }; }
    if (n === 'camadas') { const i = W.outro() ? k : D.C.findIndex(c => c.k === k && c.l === ((W.curOpts && W.curOpts.layer) || 0)), j = i < 0 && !W.outro() ? D.C.findIndex(c => c.k === k) : i; return Object.assign({ s: n, i: j }, deCam(j)); } // fora dos blocos o capítulo é um só, qualquer que seja o bloco escolhido
    if (n === 'espaco') { const p = e.passos[k]; return { s: n, i: k, par: p ? p.par : -1, cam: p ? p.cam : -1, esp: k }; }
    return null;
  }

  /* ---------- trocar de seção sem perder o lugar ---------- */
  // De onde a pessoa saiu e onde caiu. Várias camadas moram na mesma parada: se ela voltar sem ter andado, volta para a camada exata.
  let elo = null; const modelo = () => W.modelo || 'gpt';
  function lugar(D) { const a = aqui(D); if (!a) return null; return elo && elo.m === modelo() && elo.D === D && elo.s === a.s && elo.i === a.i ? Object.assign({}, a, elo.de) : a; }
  function abre(s, D, a) {
    const e = D.e; let i = s === 'mapa' ? a.par : s === 'camadas' ? a.cam : a.esp;
    if (s === 'espaco' && i < 0 && a.cam >= 0) i = e.chega[a.cam]; // sem passo próprio: os vetores como eles chegam a esta camada
    if (i < 0) return false;
    if (W.outro()) { if (s === 'mapa') { W.hist = []; W.abreEm('mapa', { step: i + 1 }); } else W.abreSecao(s, { step: i }); }
    else if (s === 'mapa') { W.hist = []; W.mapReturn = { cur: i }; W.open('mapa'); }
    else if (s === 'camadas') W.push('camadas', { step: D.C[i].k, layer: D.C[i].l }); else W.push('espaco', { step: i });
    elo = { m: modelo(), D, s, i, de: { par: a.par, cam: a.cam, esp: a.esp } }; return true;
  }
  // true: abriu no lugar equivalente. false: não há lugar a manter (visão geral, outra seção), e a barra faz o de sempre
  function vai(s) {
    if (!(s in SECAO)) return false; const D = listas(); if (!D) return false; const a = lugar(D);
    if (!a || a.s === s) return false; return abre(s, D, a);
  }

  /* ---------- o quadrinho ---------- */
  const box = $('#lugar'), bm = $('#lgmapa'), bo = $('#lgoutro'), cv = box.querySelector('canvas'); let falta = null;
  const poe = (b, t, n, r) => { b.querySelector('small').textContent = t; b.querySelector('b').textContent = n; const i = b.querySelector('i'); i.textContent = r || ''; i.hidden = !r; };
  const semRep = (nome, reg) => (reg && !nome.startsWith(reg) ? reg : '');
  function mostra() {
    const s = String(W.curName).replace(/^m_/, ''), D = s === 'camadas' || s === 'espaco' ? listas() : null, a = D && aqui(D), outra = s === 'camadas' ? 'espaco' : 'camadas', q = a ? (outra === 'espaco' ? a.esp : a.cam) : -1;
    if (!a || (a.par < 0 && q < 0)) { esconde(); return; }
    box.hidden = false; const cl = document.body.classList; cl.add('comlugar'); cl.toggle('muitas', (s === 'camadas' ? (W.outro() ? D.C.length : 0) : D.S.length) >= 25); /* classes, e não :has() no css, que refaria os estilos a cada número que muda */ box.classList.toggle('so', q < 0); bm.hidden = cv.hidden = a.par < 0; bo.hidden = q < 0; falta = null;
    if (a.par >= 0) { const p = D.P[a.par]; poe(bm, 'No Mapa', p.nome, semRep(p.nome, p.reg)); bm.setAttribute('aria-label', `No Mapa: ${p.nome}${p.reg ? `, ${p.reg}` : ''}. Abrir`); const chave = String(a.par); if (cv.dataset.de !== modelo() + chave || cv.D !== D) { cv.dataset.de = modelo() + chave; cv.D = D; const f = D.fotos.get(chave), c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height); if (f) c.drawImage(f, 0, 0); else falta = { D, k: a.par, chave, em: performance.now() + 60 }; } else if (!D.fotos.has(chave)) falta = { D, k: a.par, chave, em: performance.now() + 60 }; }
    if (q >= 0) { const x = outra === 'espaco' ? D.S[q] : D.C[q]; poe(bo, outra === 'espaco' ? 'No Espaço' : 'Em Camadas', x.nome, outra === 'camadas' ? semRep(x.nome, x.reg) : ''); bo.dataset.vai = outra; }
  }
  function esconde() { box.hidden = true; document.body.classList.remove('comlugar', 'muitas'); falta = null; if (!/camadas|espaco/.test(W.curName) && W.mapState.largaRetrato) W.mapState.largaRetrato(); }
  // o retrato sai num quadro, 60 ms depois de a etapa abrir: quem passa depressa pelas camadas não paga por cada uma
  W.frameHooks.add(now => {
    if (!falta || W.no3d || W.treinando() || now < falta.em) return; const { D, k, chave } = falta; falta = null;
    try { const f = W.outro() ? W.retratoParada(k) : W.mapState.retrato(k); W.retrato(f.g, cv, f.th, f.ph); if (W.outro()) W.clear(f.g); } catch (e) { console.error(e); return; }
    const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); D.fotos.set(chave, c);
  });
  cv.onclick = () => bm.click(); // o retrato e o nome dele são o mesmo botão
  bm.onclick = () => W.secao('mapa'); bo.onclick = () => W.secao(bo.dataset.vai);

  // na forma de tira (tela estreita), ele começa onde acabam os botões do alto e a pílula de dúvida
  function encaixa() {
    if (box.hidden) return; const baixo = s => { const e = $(s), r = e && !e.hidden && !e.closest('#narr') ? e.getBoundingClientRect() : null; return r && r.height > 2 && r.top < innerHeight / 3 ? r.bottom : 0; };
    box.style.setProperty('--alto', Math.round(Math.max(baixo('#topbar'), baixo('#chips'), baixo('#faqref')) + 8) + 'px');
  }
  addEventListener('resize', () => requestAnimationFrame(encaixa));
  W.lugar = { mostra, encaixa, esconde, vai, listas, aqui: () => { const D = listas(); return D && aqui(D); } };
})();
