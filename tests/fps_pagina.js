/* A parte do fps.js que roda dentro da página: anota o tempo de cada quadro, quanto dele foi conta do site e quanta imagem foi para a placa de vídeo.
   Só o teste a carrega; o site não tem medidor. */
(function () {
  'use strict';
  const { $ } = W, raf = window.requestAnimationFrame.bind(window), dorme = ms => new Promise(r => setTimeout(r, ms)), range = n => [...Array(n).keys()];
  let ligado = false, js = 0, envio = 0, antes = 0, onde = null, Q = [], medindo = 0; const dados = new Map();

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
    if (onde) Q.push(q);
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
    const vez = ++medindo, era = ligado; liga(true); const vivo = () => vez === medindo;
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
    if (!era) liga(false); return Object.fromEntries(dados);
  }

  function liga(on) {
    if (on === ligado) return; ligado = on;
    if (on) { window.requestAnimationFrame = contado; if (gl) ['texImage2D', 'texSubImage2D'].forEach(espiona); antes = performance.now(); raf(quadro); }
    else { window.requestAnimationFrame = raf; if (gl) Object.keys(originais).forEach(n => { delete gl[n]; }); onde = null; }
  }
  W.fps = { mede };
})();
