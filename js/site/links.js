/* Transformer 3D — endereço de cada tela: #modelo-seção-parada, por exemplo #vit-mapa-b1-at, #mixtral-lab-carga ou #gpt-historia-3.
   Serve para abrir a mesma tela com a turma. O endereço acompanha a pessoa: trocar de página (modelo ou seção) entra no histórico, e o voltar do navegador
   percorre o site; andar por paradas, abas e passos só atualiza o endereço. Quem chega por um link espera só o treino do modelo pedido. Só letras, números e hífen: é o que a página do artefato deixa passar.
   A frase e a imagem escolhidas não vão no link. W.rota('…') abre um endereço destes por dentro do site. */
(function () {
  'use strict';
  const { $ } = W, SEC = ['historia', 'mapa', 'camadas', 'espaco', 'treino', 'lab', 'avancado'], num = s => (/^\d+$/.test(s) ? +s : null);
  const slug = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const estacoesGPT = () => ((W.mapState && W.mapState.stations) || []).map(s => slug(s.name));

  /* ---------- da tela para o endereço ---------- */
  function atual() {
    const n = W.curName, o = W.curOpts || {}, k = W.curStep ? W.curStep() : 0, m = W.modelo || 'gpt'; if (document.body.classList.contains('welcome') || !n) return ''; if (n === 'm_espera') return null;
    if (n === 'comparar') return 'comparar-' + W.kit.aba(); if (n === 'faq') return `${m}-duvidas-${slug(o.q || W.duvida())}`;
    if (!W.outro()) {
      if (n === 'intro') return `gpt-historia-${k + 1}`; if (n === 'mapa') { const c = W.mapState.cur; return 'gpt-mapa' + (c >= 0 ? '-' + estacoesGPT()[c] : ''); }
      if (n === 'camada') { const s = o.st != null ? estacoesGPT()[o.st] : null; return s ? 'gpt-camada-' + s : 'gpt-camadas'; }
      if (n === 'lab' || n === 'avancado') return `gpt-${n}-${W.kit.aba()}`; if (SEC.includes(n)) return `gpt-${n}-${k + 1}`;
      return `gpt-cena-${slug(n)}-${(o.layer || 0) + 1}-${k + 1}`; // as etapas em 3D: nome da cena, bloco e passo
    }
    const s = n.slice(2); if (s === 'lab' || s === 'avancado') return `${m}-${s}-${W.kit.aba()}`; const ids = W.paradas(s); return ids ? `${m}-${s}${ids[k] ? '-' + ids[k] : ''}` : `${m}-${s}-${k + 1}`;
  }

  /* ---------- do endereço para a tela ---------- */
  function le(h) {
    const P = String(h || '').replace(/^#/, '').toLowerCase().split('-').filter(Boolean), [m, s, ...r] = P, resto = r.join('-'); if (m === 'comparar') return { comparar: P.slice(1).join('-') };
    if (!(m in W.MODELOS) && m !== 'gpt') return null; return { m, s: s || 'mapa', resto };
  }
  const passo = (L, resto) => { const i = L ? L.indexOf(resto) : -1; return i >= 0 ? i : Math.max(0, (num(resto) || 1) - 1); };
  // volta: de onde a pessoa veio, para o botão de voltar levar até lá
  function vai(h, volta) {
    const a = le(h); if (!a) return false; const hist = volta ? [volta] : []; document.body.classList.remove('welcome'); $('#welcome').classList.add('gone');
    if (a.comparar != null) { W.hist = hist; W.open('comparar', { tab: a.comparar }); return true; }
    if ((W.modelo || 'gpt') !== a.m) W.usaModelo(a.m, false); W.hist = hist; const { s, resto } = a, seNao = f => (num(resto) == null && !resto ? null : f());
    if (!W.outro()) {
      if (s === 'historia') W.open('intro', { step: passo(null, resto) }); else if (s === 'duvidas') W.open('faq', resto ? { q: resto } : {}); else if (s === 'lab' || s === 'avancado') W.open(s, { tab: resto });
      else if (s === 'camada' && estacoesGPT().includes(resto)) { const st = estacoesGPT().indexOf(resto), e = W.mapState.stations[st]; W.open('camada', Object.assign({ layer: e.block || 0, st }, W.layerOf(e))); }
      else if (s === 'cena' && r3(resto)) { const [n, l, k] = r3(resto); W.open(n, { layer: Math.min(l, W.S.model.cfg.L - 1), step: k }); }
      else if (SEC.includes(s) && s !== 'mapa') W.open(s, { step: passo(null, resto) });
      else { const i = seNao(() => estacoesGPT().indexOf(resto)); W.mapReturn = { cur: i == null ? -1 : i }; W.open('mapa', {}); }
      return true;
    }
    if (s === 'duvidas') { if (!W.pronto()) { W.espera = { nome: 'm_mapa', o: {} }; W.hist = [{ name: 'm_espera', opts: {} }]; } W.open('faq', resto ? { q: resto } : {}); return true; }
    const sec = SEC.includes(s) ? s : 'mapa'; W.abreEm(sec, () => (sec === 'lab' || sec === 'avancado' ? { tab: resto } : { step: passo(W.paradas(sec), resto) })); return true;
  }
  const r3 = s => { const m = /^(.+)-(\d+)-(\d+)$/.exec(s), n = m && Object.keys(W.scenes).find(k => slug(k) === m[1] && !/^m_/.test(k)); return n ? [n, +m[2] - 1, Math.max(0, +m[3] - 1)] : null; };
  W.rota = (h, volta) => vai(h, volta);

  /* ---------- a barra de endereço acompanha ---------- */
  // quieto: a tela está mudando porque o endereço mudou (link, voltar ou avançar do navegador); ajustar o endereço não cria outra entrada
  let ultimo = location.hash.slice(1), pedido = le(ultimo) ? ultimo : null, visto = 0, quieto = !!pedido;
  const nomeDe = m => (W.MODELOS[m] || { nome: 'GPT' }).nome;
  function acompanha(agora) { if (pedido || agora - visto < 250) return; visto = agora; const h = atual(); if (h == null) return;
    const t = W.L.titulo(h, nomeDe); if (document.title !== t) document.title = t;
    if (h === ultimo) { quieto = false; return; }
    const nova = !quieto && W.L.pagina(h) !== W.L.pagina(ultimo); ultimo = h; quieto = false;
    try { if (nova) location.hash = h; else location.replace('#' + h); } catch (e) { /* a página que hospeda pode proibir */ }
  }
  W.frameHooks.add(acompanha);
  addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h === ultimo) return;
    if (!h) { ultimo = h; pedido = null; W.inicio(); return; } // voltou até a tela inicial
    const a = le(h), veio = W.hist[W.hist.length - 1]; if (!a) return; ultimo = h; quieto = true;
    if (W.S.model && veio && veio.url === h) { pedido = null; W.back(); return; } // o voltar do navegador faz o mesmo que o botão de voltar: devolve também a palavra e a aba escolhidas
    if (!W.S.model && (a.comparar != null || a.m === 'gpt')) { pedido = h; W.usaModelo('gpt'); return; } pedido = null; vai(h); });
  // chegou por um link: os outros modelos abrem já; o GPT e a comparação esperam o treino dele, na tela inicial (boot.js chama chegou())
  W.links = { atual, le, chegou() { if (!pedido) return false; const h = pedido; pedido = null; return vai(h); }, comeca() { const a = pedido && le(pedido); if (a && a.m && a.m !== 'gpt') this.chegou(); else if (a) $('#wsent').blur(); } };

  /* ---------- copiar ---------- */
  const b = $('#blink'), nome = b.textContent; let tm = null; const diz = s => { b.textContent = s; clearTimeout(tm); tm = setTimeout(() => { b.textContent = nome; }, 5000); };
  b.onclick = () => {
    acompanha(Infinity); let dentro = true; try { dentro = window.top !== window; } catch (e) { /* outra origem: está numa moldura */ }
    if (dentro) { diz('Copie o endereço da barra do navegador: ele já aponta para esta tela'); return; }
    const no = () => diz('Copie o endereço da barra do navegador'); try { navigator.clipboard.writeText(location.href).then(() => diz('✓ Link copiado'), no); } catch (e) { no(); }
  };
})();
