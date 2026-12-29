/* Transformer 3D — o painel “palavras que o modelo conhece”: o vocabulário por tema, com busca. Tocar numa palavra a põe no fim da frase. */
(function () {
  'use strict';
  const { M, $ } = W, plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const p = $('#vpanel'), q = $('#vq'), inicio = () => document.body.classList.contains('welcome'), campo = () => $(inicio() ? '#wsent' : '#sent');
  let volta = null;
  function lista() {
    const f = plain(q.value.trim()), nV = M.nV(); let n = 0;
    $('#vlist').innerHTML = M.GRUPOS.map(([nome, ws]) => { const v = ws.filter(w => M.ID[w] < nV && plain(w).includes(f)); n += v.length; return v.length ? `<h3>${nome} <small>${v.length}</small></h3><div class="vws">${v.map(w => `<button data-w="${W.esc(w)}">${W.esc(w)}</button>`).join('')}</div>` : ''; }).join('') || `<p>Nenhuma palavra com “${W.esc(q.value.trim())}”.${nV < M.VOCAB.length ? ' O modelo mini só conhece 30; o médio e o grande conhecem bem mais.' : ''}</p>`;
  }
  const mostra = () => { $('#vfrase').textContent = campo().value || '(frase vazia)'; };
  function escreve(t) { const c = campo(); c.value = t; if (inicio()) c.dispatchEvent(new Event('input')); else { W.setText(t); c.value = W.S.text; } mostra(); }
  W.openWords = de => { volta = de || document.activeElement; $('#mpanel').hidden = true; $('#vh').textContent = `As ${M.nV() - 1} palavras que este modelo conhece`; q.value = ''; lista(); mostra(); p.hidden = false; p.scrollTop = $('#vlist').scrollTop = 0; $('#vclose').focus(); };
  const fecha = () => { p.hidden = true; if (volta && volta.isConnected && volta.offsetParent) volta.focus(); else campo().focus(); };
  $('#vclose').onclick = fecha; q.oninput = () => { lista(); $('#vlist').scrollTop = 0; };
  $('#vlist').onclick = e => { const b = e.target.closest('button'); if (b) escreve((campo().value.trim() + ' ' + b.dataset.w).trim()); };
  $('#vdel').onclick = () => { const w = campo().value.trim().split(/\s+/); if (w.length > 1) escreve(w.slice(0, -1).join(' ')); };
  p.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') fecha(); }); // as setas e o Espaço não podem mexer na cena enquanto se digita
  $('#wvoc').onclick = () => W.openWords($('#wvoc')); $('#bvoc').onclick = () => W.openWords($('#bmore'));
})();
