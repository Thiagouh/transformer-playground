/* Transformer 3D — medidor de quadros por segundo, para quem mantém o site. Não aparece para o público: abre com Alt + M ou com ?fps no endereço.
   Desligado, não custa nada: só escuta a tecla. Ligado, anota por tela (o mesmo endereço de links.js) o tempo de cada quadro, quanto dele foi conta do site
   e quanta imagem foi enviada para a placa de vídeo. "Medir" percorre as telas sozinho, com a animação de cada uma tocando.
   W.fps.mede(['vit'], { so: /camadas/ }) faz o mesmo por código (tests/fps.js). */
(function () {
  'use strict';
  const { $ } = W, raf = window.requestAnimationFrame.bind(window), dorme = ms => new Promise(r => setTimeout(r, ms)), range = n => [...Array(n).keys()];
  let ligado = false, js = 0, envio = 0, antes = 0, onde = null, Q = [], ult = [], medindo = 0, rodando = false, pinta = 0; const dados = new Map();

  /* ---------- medir um quadro ---------- */
  // tudo que o site faz num quadro passa por requestAnimationFrame: somar a duração dessas funções dá a parte do quadro que é conta
  const contado = f => raf(t => { const a = performance.now(); try { f(t); } finally { js += performance.now() - a; } });
  const gl = W.no3d ? null : W.renderer.getContext(), originais = {};
  // um canvas ou uma imagem inteira tem largura; no envio de um pedaço, a largura e a altura vêm nos argumentos
  const espiona = nome => { const f = (originais[nome] = gl[nome]); gl[nome] = function (...a) { const im = a[a.length - 1], n = nome === 'texSubImage2D' ? [4, 5] : [3, 4]; if (im && im.width) envio += im.width * im.height * 4; else if (ArrayBuffer.isView(im)) envio += im.byteLength; else if (a.length > 7 && im) envio += a[n[0]] * a[n[1]] * 4; return f.apply(gl, a); }; };
  const animando = () => !W.tempo.pausado && W.tempo.fim() > W.tempo.t + 1;
  function quadro(t) {
    if (!ligado) return; raf(quadro); const dt = t - antes; antes = t;
    const q = { dt, js, envio, anima: animando() }; js = envio = 0; if (dt <= 0 || dt > 2000 || document.hidden) return;
    ult.push(q); if (ult.length > 90) ult.shift(); if (onde) Q.push(q);
    if (t - pinta > 300) { pinta = t; mostra(); }
  }
  const pct = (L, p) => L.slice().sort((a, b) => a - b)[Math.min(L.length - 1, Math.floor(p * L.length))] || 0, media = L => L.reduce((a, b) => a + b, 0) / (L.length || 1), casa = x => Math.round(x * 10) / 10;
  // fps: a média; piores: a taxa dos 5% de quadros mais lentos, que é o que o olho sente como engasgo
  function resume(L) { const a = L.filter(q => q.anima), R = a.length > 15 ? a : L, d = R.map(q => q.dt); return { fps: casa(1000 / (media(d) || 1e9)), piores: casa(1000 / (pct(d, 0.95) || 1e9)), quadro: casa(Math.max(0, ...d)), js: casa(media(R.map(q => q.js))), js95: casa(pct(R.map(q => q.js), 0.95)), mb: casa(R.reduce((s, q) => s + q.envio, 0) / 1048576 / (d.reduce((x, y) => x + y, 0) / 1000 || 1)), n: R.length, anima: R === a }; }

  /* ---------- percorrer as telas ---------- */
  const passos = () => Math.max(1, document.querySelectorAll('#sdots button').length), slug = s => String(s).toLowerCase();
  function* telas(m) {
    const abre = h => W.rota(h), abas = s => Object.keys(W.kit.sets[m === 'gpt' ? s : `${m}:${s}`].T);
    abre(`${m}-historia-1`); yield* range(Math.max(1, document.querySelectorAll('#schap button').length)).map(k => `${m}-historia-${k + 1}`);
    if (m === 'gpt') { abre('gpt-mapa'); const nomes = W.mapState.stations.map((_, i) => { W.mapState.cur = i; return W.links.atual(); }); W.mapState.cur = -1; yield 'gpt-mapa'; yield* nomes; } else yield* W.paradas('mapa').map(q => `${m}-mapa${q ? '-' + q : ''}`);
    if (m === 'gpt') { abre('gpt-camadas-1'); yield* range(passos()).map(k => `gpt-camadas-${k + 1}`); } else yield* W.paradas('camadas').map(q => `${m}-camadas-${q}`);
    for (const s of ['espaco', 'treino']) { abre(`${m}-${s}-1`); yield* range(passos()).map(k => `${m}-${s}-${k + 1}`); }
    if (m === 'gpt') for (const n of Object.keys(W.scenes).filter(n => W.scenes[n].kind === 'dive' && !/^(m_|camadas|espaco|treino|dentro)/.test(n))) { const h = `gpt-cena-${slug(n)}-1-`; if (!abre(h + 1) || W.curName !== n) continue; yield* range(passos()).map(k => h + (k + 1)); }
    for (const s of ['lab', 'avancado']) yield* abas(s).map(t => `${m}-${s}-${t}`);
    yield `${m}-duvidas`;
  }
  async function espera(f, ms) { const t = performance.now(); while (!f() && performance.now() - t < ms) await dorme(60); return f(); }
  async function mede(modelos, o = {}) {
    const vez = ++medindo, era = ligado; liga(true); rodando = true; const vivo = () => vez === medindo;
    for (const m of modelos) {
      if (!vivo()) break; W.usaModelo(m); if (!await espera(() => (m === 'gpt' ? !!W.S.model && !$('#wstart').disabled : W.pronto()) && !W.treinando(), 240000)) continue; await dorme(400); document.body.classList.remove('welcome'); $('#welcome').classList.add('gone');
      for (const h of telas(m)) {
        if (!vivo()) break; if (o.so && !o.so.test(h)) continue;
        onde = null; try { W.rota(h); } catch (e) { dados.set(h, { erro: e.message }); continue; }
        await dorme(50); await espera(() => !W.treinando(), 20000); // rede pequena que treina ao abrir o tema: mede a cena, não o treino
        const toca = document.querySelector('#labplay'); if (toca && document.body.dataset.scene === 'lab') toca.click();
        onde = h; Q = []; const t0 = performance.now(), teto = o.ms || 2500; await espera(() => performance.now() - t0 > (animando() ? teto : Math.min(teto, 1200)) || !vivo(), teto + 5000);
        if (Q.length > 5) dados.set(h, resume(Q)); onde = null; if (o.cada) o.cada(h, dados.get(h));
      }
    }
    if (vivo()) { medindo++; rodando = false; mostra(); } if (!era && !o.fica) liga(false); return Object.fromEntries(dados);
  }

  /* ---------- painel ---------- */
  let caixa = null; const csv = () => 'tela;fps;fps nos 5% piores;pior quadro (ms);conta por quadro (ms);conta nos 5% piores (ms);envio (MB/s)\n' + [...dados].map(([h, r]) => (r.erro ? `${h};erro: ${r.erro}` : [h, r.fps, r.piores, r.quadro, r.js, r.js95, r.mb].join(';').replace(/\./g, ','))).join('\n');
  function placa() { let nome = ''; try { const e = gl.getExtension('WEBGL_debug_renderer_info'); nome = e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; } catch (e) { /* o navegador pode esconder */ } return nome; }
  function monta() {
    caixa = document.createElement('section'); caixa.id = 'fps'; caixa.setAttribute('aria-label', 'Medidor de quadros por segundo');
    caixa.innerHTML = '<p><b></b><span></span></p><div><button data-f="modelo">Medir este modelo</button><button data-f="tudo">Medir os 12</button><button data-f="copia">Copiar tabela</button><button data-f="fecha">Fechar</button></div><ol></ol>'; document.body.append(caixa); caixa.title = placa();
    caixa.addEventListener('click', e => { const f = e.target.dataset && e.target.dataset.f; if (!f) return; if (f === 'fecha') { medindo++; liga(false); } else if (f === 'copia') { const t = csv(); navigator.clipboard.writeText(t + '\n' + placa()).then(() => { e.target.textContent = '✓ Copiada'; }, () => { const a = document.createElement('textarea'); a.value = t; caixa.append(a); a.select(); }); }
      else if (rodando) { medindo++; rodando = false; onde = null; mostra(); } else mede(f === 'tudo' ? ['gpt'].concat(Object.keys(W.MODELOS).filter(m => m !== 'gpt')) : [W.modelo || 'gpt'], { fica: true }).catch(er => { medindo++; rodando = false; onde = null; console.error(er); }); });
  }
  function mostra() {
    if (!caixa) return; const r = resume(ult), L = [...dados].filter(([, d]) => !d.erro).sort((a, b) => a[1].piores - b[1].piores);
    caixa.querySelector('b').textContent = `${Math.round(r.fps)} fps`; caixa.querySelector('span').textContent = `piores ${Math.round(r.piores)} · conta ${r.js} ms · envio ${r.mb} MB/s${onde ? ` · medindo ${onde}` : ''}`;
    caixa.querySelector('[data-f=modelo]').textContent = rodando ? 'Parar' : 'Medir este modelo';
    caixa.querySelector('ol').replaceChildren(...L.slice(0, 8).map(([h, d]) => { const li = document.createElement('li'); li.textContent = `${Math.round(d.piores)} · ${Math.round(d.fps)} fps · ${h}`; return li; }));
  }
  function liga(on) {
    if (on === ligado) return; ligado = on;
    if (on) { window.requestAnimationFrame = contado; if (gl) ['texImage2D', 'texSubImage2D'].forEach(espiona); ult = []; antes = performance.now(); raf(quadro); }
    else { window.requestAnimationFrame = raf; if (gl) Object.keys(originais).forEach(n => { delete gl[n]; }); onde = null; rodando = false; if (caixa) { caixa.remove(); caixa = null; } }
  }
  const painel = () => { if (caixa) { medindo++; liga(false); } else { liga(true); monta(); } };
  addEventListener('keydown', e => { if (e.altKey && !e.ctrlKey && e.code === 'KeyM') { e.preventDefault(); painel(); } });
  if (/[?&]fps\b/.test(location.search)) painel();
  W.fps = { mede, telas, dados, liga, csv };
})();
