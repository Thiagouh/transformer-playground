/* Transformer 3D — as bolinhas da barra de baixo (Mapa, Camadas, Espaço e as outras cenas com passos).
   O mouse, o dedo ou o teclado abre uma lente: as bolinhas de perto crescem e se afastam, e a dica diz o que acontece ali.
   Onde elas não cabem (celular, tablet), o botão "6 / 46" abre a mesma trilha na largura da tela. */
(function () {
  'use strict';
  const { $ } = W, LARG = 30, ZOOM = 2.6, MAIOR = 18; // meia largura da lente, aumento no centro, tamanho máximo de uma bolinha (px)
  const dica = $('#pdica'), donos = new Map();
  const frase = t => { const s = W.dimText(t || '').trim(), m = s.match(/^.*?[.?!:](?=\s|$)/s); return (m ? m[0] : s).replace(/:$/, '.'); };

  function dono(host, botao) {
    const P = { itens: [], cur: -1, vai: null, chave: '', x: null, alvo: -1, bolas: [], meio: null }; donos.set(host, P);
    const mede = () => { P.bolas = [...host.children]; P.meio = P.bolas.map(b => b.offsetLeft + b.offsetWidth / 2); P.tam = P.bolas.length ? P.bolas[0].offsetWidth : 0; };
    const perto = x => { let k = 0; P.meio.forEach((m, i) => { if (Math.abs(m - x) < Math.abs(P.meio[k] - x)) k = i; }); return k; };
    const xDe = e => { const r = host.getBoundingClientRect(); return Math.max(P.meio[0], Math.min(P.meio[P.meio.length - 1], e.clientX - r.left - host.clientLeft)); };

    function pinta() {
      const calmo = W.calm();
      P.bolas.forEach((b, i) => {
        b.classList.toggle('alvo', i === P.alvo);
        if (P.x == null || calmo) { b.style.transform = ''; return; }
        const l = W.L.lente(P.meio[i] - P.x, P.meio[i] < P.x ? P.x - P.meio[0] : P.meio[P.meio.length - 1] - P.x, LARG, ZOOM);
        const s = Math.min(MAIOR / P.tam, i === P.alvo ? Math.max(2, l.s) : l.s);
        b.style.transform = `translateX(${l.d.toFixed(2)}px) scale(${Math.max(i === P.cur ? 1.4 : 0.8, s).toFixed(3)})`;
      });
    }
    function mostraDica() {
      const it = P.itens[P.alvo]; if (!it) { dica.hidden = true; return; }
      const [reg, nome, txt, viz] = dica.children, n = P.itens.length, k = P.alvo, f = frase(it.texto());
      reg.textContent = [it.reg, `${k + 1} de ${n}`, k === P.cur ? 'você está aqui' : ''].filter(Boolean).join(' · ');
      nome.textContent = it.nome || `Passo ${k + 1}`; nome.style.color = it.cor;
      txt.textContent = it.nome && f.startsWith(it.nome) ? frase(it.texto().slice(f.length)) : f;
      const [a, d] = viz.children, va = P.itens[k - 1], vd = P.itens[k + 1]; viz.hidden = !it.nome;
      a.textContent = va && va.nome ? '‹ ' + va.nome : ''; d.textContent = vd && vd.nome ? vd.nome + ' ›' : '';
      dica.hidden = false;
      const r = host.getBoundingClientRect(), w = dica.offsetWidth, c = r.left + host.clientLeft + (W.calm() ? P.meio[k] : P.x);
      dica.style.left = Math.max(8, Math.min(innerWidth - w - 8, c - w / 2)) + 'px'; dica.style.bottom = innerHeight - (aberta() ? host : host.closest('.nav') || host).getBoundingClientRect().top + 8 + 'px';
    }
    const mira = (x, k = perto(x)) => { P.x = x; P.alvo = k; pinta(); mostraDica(); };
    const solta = () => { if (P.x == null) return; P.x = null; P.alvo = -1; pinta(); dica.hidden = true; };
    const vai = k => { if (dedo != null || aberta()) solta(); abre(false); P.vai(k); };
    const aberta = () => host.classList.contains('aberta');
    function abre(on) {
      if (on === aberta()) return; host.classList.toggle('aberta', on); host.closest('.bc').classList.toggle('acima', on); botao.setAttribute('aria-expanded', on ? 'true' : 'false'); solta(); mede();
    }

    /* mouse: passar mostra, clicar vai para a bolinha mais perto, mesmo no vão entre duas */
    let dedo = null, tocou = 0;
    host.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') mede(); });
    host.addEventListener('pointermove', e => { if (!P.bolas.length) return; if (e.pointerType === 'mouse' || e.pointerId === dedo) { if (P.x == null) mede(); mira(xDe(e)); } });
    host.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') solta(); });
    host.addEventListener('mousedown', e => e.preventDefault()); // o foco fica na cena: depois do clique, ← → continuam trocando de passo
    host.addEventListener('click', e => { if (!e.detail) return; e.stopPropagation(); if (performance.now() - tocou < 500 || !P.bolas.length) return; vai(perto(xDe(e))); }, true); // detail 0: Enter, Espaço ou leitor de tela, que já dizem qual é
    /* dedo: encostar mostra, deslizar procura, soltar vai; soltar longe da barra desiste */
    host.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || dedo != null || !P.bolas.length) return; dedo = e.pointerId; host.setPointerCapture(dedo); mede(); mira(xDe(e)); });
    const fim = (e, vale) => { if (e.pointerId !== dedo) return; const k = P.alvo, r = host.getBoundingClientRect(), dentro = e.clientY > r.top - 60 && e.clientY < r.bottom + 60; tocou = performance.now(); solta(); dedo = null; if (vale && dentro && k >= 0) vai(k); };
    host.addEventListener('pointerup', e => fim(e, true)); host.addEventListener('pointercancel', e => fim(e, false));
    /* teclado: um Tab só para a barra toda; ← → procuram, Enter vai, Esc sai */
    host.addEventListener('focusin', e => { const k = P.bolas.indexOf(e.target); if (k < 0 || !e.target.matches(':focus-visible')) return; mede(); mira(P.meio[k], k); });
    host.addEventListener('focusout', solta);
    host.addEventListener('keydown', e => {
      const k = P.bolas.indexOf(document.activeElement); if (k < 0 || e.ctrlKey || e.metaKey || e.altKey) return;
      const n = { ArrowLeft: k - 1, ArrowRight: k + 1, Home: 0, End: P.bolas.length - 1 }[e.key];
      if (n != null) { e.preventDefault(); const b = P.bolas[Math.max(0, Math.min(P.bolas.length - 1, n))]; P.bolas.forEach(q => { q.tabIndex = q === b ? 0 : -1; }); b.focus(); } else if (e.key === 'Escape') { if (aberta()) { abre(false); botao.focus(); } else P.bolas[k].blur(); } else if (e.key !== 'Enter' && e.key !== ' ') return;
      e.stopPropagation();
    });

    botao.onclick = () => { abre(!aberta()); if (aberta() && botao.matches(':focus-visible')) (P.bolas[Math.max(0, P.cur)] || botao).focus(); };
    document.addEventListener('pointerdown', e => { if (aberta() && !host.contains(e.target) && !botao.contains(e.target)) abre(false); }, true);
    addEventListener('keydown', e => { if (e.key === 'Escape' && aberta()) { abre(false); botao.focus(); e.stopPropagation(); } }, true);
    addEventListener('resize', () => { solta(); abre(false); });

    P.poe = (itens, cur, irPara) => {
      const chave = itens.map(i => `${i.nome}|${i.cor}|${i.reg}`).join('\n'), n = itens.length; P.itens = itens; P.vai = irPara;
      if (chave !== P.chave) { // só refaz quando os passos são outros: a lente, o foco e o dedo sobrevivem à troca de passo
        P.chave = chave; P.x = null; P.alvo = -1; dica.hidden = true; abre(false);
        host.replaceChildren(...itens.map((it, k) => { const b = document.createElement('button'); b.className = 'dot' + (it.sep ? ' rstart' : ''); b.style.setProperty('--c', it.cor); b.setAttribute('aria-label', `Passo ${k + 1} de ${n}${it.nome ? ': ' + it.nome : ''}`); b.onclick = () => vai(k); return b; }));
        [25, 30, 50].forEach(q => { host.classList.toggle('n' + q, n >= q); botao.classList.toggle('n' + q, n >= q); }); P.bolas = [...host.children];
      }
      P.cur = cur; P.bolas.forEach((b, k) => { b.classList.toggle('on', k === cur); b.classList.toggle('done', k < cur); b.tabIndex = k === Math.max(0, cur) ? 0 : -1; if (k === cur) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
      botao.textContent = cur < 0 ? `${n} passos` : `${cur + 1} / ${n}`; botao.setAttribute('aria-label', cur < 0 ? `Escolher um dos ${n} passos` : `Escolher o passo. Agora: ${cur + 1} de ${n}${itens[cur].nome ? ', ' + itens[cur].nome : ''}`);
      if (P.x != null) { pinta(); mostraDica(); }
    };
    return P;
  }
  // itens: [{ nome (se o passo tiver), reg (parte do modelo), cor, sep (começa outra parte), texto() }]
  W.passos = (id, itens, cur, vai) => { const h = $(id); (donos.get(h) || dono(h, $(id + 'abre'))).poe(itens, cur, vai); };
})();
