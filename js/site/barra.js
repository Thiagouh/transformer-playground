/* Transformer 3D — a barra de cima: seções, menu ⋯, 2D ou 3D, explicações e tela cheia. */
(function () {
  'use strict';
  const { $ } = W;
  $('#info').onclick = () => W.toggleExplain();
  $('#full').onclick = () => W.toggleFull();
  $('#home').onclick = () => W.inicio();
  // cada botão abre a seção do modelo escolhido: a do GPT ou a do outro tipo de Transformer (modelos.js)
  // entre Mapa, Camadas e Espaço ela mantém o lugar da pessoa (lugar.js)
  W.secao = s => { if (W.lugar.vai(s)) return; if (W.outro()) { W.abreSecao(s); return; } if (s === 'faq') { W.faq(); return; } if (s === 'mapa') { if (W.curName === 'mapa') return; W.hist = []; W.open('mapa'); } else if (W.curName !== s) W.push(s); else if (!['lab', 'avancado'].includes(s)) W.open(s); }; // já estava nela: recomeça, sem empilhar a mesma seção no voltar
  document.querySelectorAll('#topnav [data-nav]').forEach(b => { b.onclick = () => W.secao(b.dataset.nav); });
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
  document.addEventListener('click', e => { if (!menu.hidden && !menu.contains(e.target) && !more.contains(e.target)) setMenu(false); }, true); // na descida: vale também para o clique que outro botão segura
  addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); more.focus(); e.stopPropagation(); } else if (e.key === 'Escape' && !$('#mpanel').hidden) { $('#mclose').click(); e.stopPropagation(); } }, true);
  ['#bintro', '#bcomp', '#full', '#bmodel', '#bvoc', '#bretreina'].forEach(id => $(id).addEventListener('click', () => setMenu(false)));

  /* Seções. Em tela larga elas ficam lado a lado; até 1100 px (ou no celular deitado) a mesma lista abre por um botão que diz onde a pessoa está. */
  const nav = $('#topnav'), sec = $('#bsec'), botoes = [...nav.querySelectorAll('[data-nav]')];
  const abreNav = on => { nav.classList.toggle('aberta', on); sec.setAttribute('aria-expanded', on ? 'true' : 'false'); if (on) (nav.querySelector('.on') || botoes[0]).focus({ preventScroll: true }); };
  sec.onclick = () => abreNav(!nav.classList.contains('aberta'));
  nav.addEventListener('click', e => { if (nav.classList.contains('aberta') && e.target.closest('[data-nav]')) { abreNav(false); sec.focus({ preventScroll: true }); } });
  document.addEventListener('click', e => { if (nav.classList.contains('aberta') && !nav.contains(e.target) && !sec.contains(e.target)) abreNav(false); }, true);
  nav.addEventListener('focusout', e => { if (nav.classList.contains('aberta') && e.relatedTarget && !nav.contains(e.relatedTarget) && e.relatedTarget !== sec) abreNav(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('aberta')) { abreNav(false); sec.focus(); e.stopPropagation(); } }, true);
  // onde a pessoa está: a seção da tela; numa etapa, a seção de onde ela entrou; sem histórico (chegou por link), o mapa, que contém todas as etapas
  W.updateNav = () => {
    const n = W.curName === 'm_espera' ? W.espera.nome : W.curName, de = [...W.hist].reverse().map(h => W.L.secaoDe(h.name)).find(Boolean), s = W.L.secaoDe(n) || de || 'mapa', key = s === 'duvidas' ? 'faq' : s;
    botoes.forEach(b => { const on = b.dataset.nav === key; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    sec.querySelector('b').textContent = W.L.SECOES[s]; sec.setAttribute('aria-label', `Seção: ${W.L.SECOES[s]}. Trocar de seção`);
  };
})();
