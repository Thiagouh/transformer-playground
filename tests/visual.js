/* Teste visual: abre o site num navegador de verdade, passa pelas telas e procura o que costuma quebrar:
   texto cortado ou sobreposto, painel em cima de painel, rótulo 3D fora da tela ou atrás de um painel, fórmula com erro,
   objeto com coordenada inválida (NaN) e erro no console. Guarda uma imagem de cada tela.

   npm i -D playwright && npx playwright install chromium      (só na primeira vez)
   node tests/visual.js                                        (tudo, 1366×768, modelo médio, que é o padrão)
   node tests/visual.js --tela 390x844 --celular --so camadas,lab
   node tests/visual.js --tamanho grande --frase "a menina viu o gato no parque ."
   node tests/visual.js --so avancado --estados [--tema rope,lora]
   node tests/visual.js --so bert.mapa,vit.lab                 (outros modelos: bert original mixtral vit swin detr sam dit whisper clip llava; seções: mapa camadas espaco treino lab avancado faq)
   node tests/visual.js --so swin.camadas --parte 1/3          (divide as paradas entre processos)
   Grupos: welcome intro mapa mapa_geral camada_ camadas lab avancado gpt3d bert3d tradutor3d vit3d moe3d dentro treino faq espaco lookup posicao norm qkv qk values residual mlp lmhead */
'use strict';
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const [w, h] = arg('tela', '1366x768').split('x').map(Number), size = arg('tamanho', 'medio'), only = arg('so', ''), mobile = process.argv.includes('--celular');
const [parte, partes] = arg('parte', '1/1').split('/').map(Number); // divide as paradas dos outros modelos entre processos: --so swin.camadas --parte 2/3
const root = path.join(__dirname, '..'), out = path.resolve(arg('saida', path.join(root, 'tests', 'telas'))), frase = arg('frase', '');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

/* O relógio da página é nosso: as animações andam em passos fixos e só o último quadro é desenhado. Fica rápido e dá sempre o mesmo resultado. */
async function open(b) {
  const cx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: mobile, isMobile: mobile, deviceScaleFactor: 1 }), p = await cx.newPage(); p.errs = [];
  p.on('pageerror', e => p.errs.push('erro na página: ' + e.message));
  p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|ERR_|build.three/.test(m.text())) p.errs.push(m.type() + ' ' + m.text().slice(0, 200)); });
  await p.route('http://app.test/**', r => { const f = path.join(root, decodeURIComponent(new URL(r.request().url()).pathname).replace(/^\/$/, '/index.html')); return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: MIME[path.extname(f)] || 'application/octet-stream' }) : r.fulfill({ status: 404 }); });
  await p.addInitScript(({ size, num }) => {
    try { localStorage.setItem('t3-tamanho', size); if (num) localStorage.setItem('t3-num', '1'); } catch (e) {}
    let t = 1000, q = new Map(), id = 0, noDraw = false; window.__vt = true;
    performance.now = () => t; window.requestAnimationFrame = f => { q.set(++id, f); return id; }; window.cancelAnimationFrame = i => q.delete(i);
    const st0 = window.setTimeout; 
    for (const P of [WebGL2RenderingContext.prototype]) for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const f = P[n]; P[n] = function (...a) { if (!noDraw) return f.apply(this, a); }; }
    const g0 = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, a) { return g0.call(this, k, /webgl/.test(k) ? Object.assign({}, a, { preserveDrawingBuffer: true }) : a); };
    window.__step = (ms, dt = 40) => { const n = Math.ceil(ms / dt); for (let i = 0; i < n; i++) { noDraw = i < n - 1; t += dt; const c = [...q.values()]; q.clear(); c.forEach(f => f(t)); } noDraw = false; };
  }, { size, num: false });
  await p.goto('http://app.test/', { waitUntil: 'load' });
  await p.waitForFunction(() => !document.querySelector('#wstart').disabled, null, { timeout: 240000 });
  await p.evaluate(() => document.fonts.ready); await p.evaluate(() => __step(800));
  if (frase) await p.evaluate(t => { W.S.text = t; W.compute(); }, frase);
  return p;
}
const settle = async (p, ms = 3000, real = 60) => { await p.evaluate(m => __step(m), ms); await p.waitForTimeout(real); await p.evaluate(() => __step(120)); };

/* Roda dentro da página e devolve a lista de problemas da tela atual. */
const audit = p => p.evaluate(() => {
  const out = [], vis = e => { if (!e || e.hidden) return false; const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.05) return false; const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2; };
  const deepVis = e => { for (let x = e; x && x !== document.body; x = x.parentElement) { if (x.hidden) return false; const s = getComputedStyle(x); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.05) return false; } const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2; };
  const ov = (a, b) => { const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); return w > 0 && h > 0 ? w * h / Math.min(a.width * a.height, b.width * b.height) : 0; };
  const HUD = ['#topbar', '#card', '#narr', '#rail', '#chips', '.hud.bc.map-only', '.hud.bc.dive-only', '#insetbox', '#legend', '#badge', '.hint', '#faqref', '#mpanel', '#sentwarn'];
  const H = HUD.map(s => [s, document.querySelector(s)]).filter(x => x[1] && deepVis(x[1])).map(x => [x[0], x[1].getBoundingClientRect()]);
  for (let i = 0; i < H.length; i++) { const r = H[i][1]; if (r.left < -2 || r.right > innerWidth + 2 || r.top < -2 || r.bottom > innerHeight + 2) out.push(`HUD fora da tela ${H[i][0]} ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`); for (let j = i + 1; j < H.length; j++) if (ov(r, H[j][1]) > 0.02 && !document.querySelector(H[i][0]).contains(document.querySelector(H[j][0])) && !/sentwarn|mpanel/.test(H[i][0] + H[j][0])) out.push(`HUD sobreposto ${H[i][0]} × ${H[j][0]} ${ov(r, H[j][1]).toFixed(2)}`); }
  /* dentro da barra de cima: marca, título, frase, modos e botões não podem se cobrir */
  const B = [...document.querySelectorAll('#topbar .brand, #topbar .dtitle, #topbar .sentbox, #topbar .seg button, #topbar .ic, #topbar .pillbtn')].filter(e => deepVis(e) && !e.closest('.moremenu')).map(e => ['#' + (e.id || e.className || e.textContent), e.getBoundingClientRect()]);
  for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) if (ov(B[i][1], B[j][1]) > 0.03) out.push(`barra de cima: ${B[i][0]} × ${B[j][0]}`);
  document.querySelectorAll('button,span,b,h1,h2,p,small,label,td,select').forEach(e => { if (!e.textContent.trim() || !deepVis(e)) return; const s = getComputedStyle(e); if (/hidden|clip/.test(s.overflowX) && e.scrollWidth > e.clientWidth + 2) out.push(`texto cortado <${e.tagName}#${e.id}.${e.className}> "${e.textContent.trim().slice(0, 40)}"`); });
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push('página rola para o lado');
  document.querySelectorAll('svg').forEach(svg => { if (!/ssvg|lvsvg|xsvg/.test(svg.id) && !svg.dataset.audit || !deepVis(svg)) return; const box = svg.getBoundingClientRect();
    const T = [...svg.querySelectorAll('text')].filter(t => t.textContent.trim() && !t.closest('defs')).map(t => { let o = 1; for (let x = t; x && x !== svg; x = x.parentElement) o *= +getComputedStyle(x).opacity * (x.getAttribute('opacity') != null ? 1 : 1); return [t.textContent.trim(), t.getBoundingClientRect(), o]; }).filter(x => x[2] > 0.2 && x[1].width > 1);
    T.forEach(([s, r]) => { if (r.left < box.left - 2 || r.right > box.right + 2 || r.top < box.top - 2 || r.bottom > box.bottom + 2) out.push(`svg texto fora "${s.slice(0, 40)}"`); });
    const small = T.filter(x => x[1].height < 9); if (small.length) out.push(`svg texto minúsculo x${small.length} ex "${small[0][0].slice(0, 20)}" ${small[0][1].height.toFixed(1)}px`);
    for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const a = T[i][1], b = T[j][1], w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (w > 2 && h > 0.3 * Math.min(a.height, b.height)) out.push(`svg textos sobrepostos "${T[i][0].slice(0, 30)}" × "${T[j][0].slice(0, 30)}"`); } });
  if (['map', 'dive'].includes(document.body.dataset.scene) && !document.body.classList.contains('welcome')) { const cam = W.activeCam(); cam.updateMatrixWorld(true); W.root.updateMatrixWorld(true); const L = []; let nan = 0, n = 0;
    W.root.traverse(o => { if (o.isMesh || o.isLine || o.isSprite) { n++; const e = o.matrixWorld.elements; if (e.some(x => !Number.isFinite(x))) nan++; }
      if (!o.isSprite) return; for (let x = o; x; x = x.parent) if (!x.visible) return; if (o.material.opacity < 0.15 || o.material.visible === false) return;
      const v = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld), d = v.clone().applyMatrix4(cam.matrixWorldInverse).z; if (d > -0.1) return; const s = o.scale, k = cam.isPerspectiveCamera ? innerHeight / (2 * Math.tan(cam.fov * Math.PI / 360) * -d) : innerHeight / (cam.top - cam.bottom); v.project(cam);
      let w = s.x * k, h = s.y * k; if (Math.abs(o.material.rotation) > 1) [w, h] = [h, w]; const cx = (v.x + 1) / 2 * innerWidth + (0.5 - o.center.x) * w, cy = (1 - v.y) / 2 * innerHeight - (0.5 - o.center.y) * h + (Math.abs(o.material.rotation) > 1 ? h / 2 : 0);
      L.push({ t: o.userData.text || '?', left: cx - w / 2, right: cx + w / 2, top: cy - h * 0.32, bottom: cy + h * 0.32, width: w, height: h * 0.64, d }); });
    if (nan) out.push(`3D ${nan} objetos NaN`);
    const on = L.filter(l => l.right > 0 && l.left < innerWidth && l.bottom > 0 && l.top < innerHeight && l.height > 5);
    let c = 0; for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) { const o = ov(on[i], on[j]); if (o > 0.25 && Math.max(on[i].height, on[j].height) > 8) { if (c++ < 6) out.push(`3D rótulos sobrepostos "${on[i].t}" × "${on[j].t}" ${o.toFixed(2)}`); } } if (c > 6) out.push(`3D ... +${c - 6} pares`);
    on.forEach(l => { H.forEach(([s, r]) => { if (document.body.dataset.scene === 'dive' && ov(l, r) > 0.4) out.push(`3D rótulo "${l.t}" atrás de ${s}`); }); if (document.body.dataset.scene === 'dive' && (l.left < -4 || l.right > innerWidth + 4)) out.push(`3D rótulo cortado na borda "${l.t}"`); });
    if (document.body.dataset.scene === 'dive') L.filter(l => !on.includes(l) && l.height > 5).slice(0, 4).forEach(l => out.push(`3D rótulo fora da tela "${l.t}"`)); }
  document.querySelectorAll('[data-mml-node="merror"]').forEach(e => { if (deepVis(e)) out.push('fórmula com erro (aparece como uma tarja)'); });
  return [...new Set(out)];
});

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await open(b);
  let telas = 0, ruins = 0;
  const want = s => !only || only.split(',').some(x => s === x || s.startsWith(x) && x.endsWith('_'));
  const snap = async n => { const a = (await audit(p)).concat(p.errs.splice(0)); telas++; if (a.length) { ruins++; console.log(`✗ ${n}\n    ${a.join('\n    ')}`); } await p.screenshot({ path: path.join(out, n + '.jpg'), type: 'jpeg', quality: 70, animations: 'disabled' }); };
  const go = async (s, o = {}, ms = 4000) => { await p.evaluate(([s, o]) => { document.body.classList.remove('welcome'); document.querySelector('#welcome').style.display = 'none'; W.hist = []; W.open(s, o); }, [s, o]); await settle(p, ms, 80); };
  const two = k => String(k).padStart(2, '0');

  if (want('welcome')) { await settle(p, 1500, 400); await snap('welcome'); }
  if (want('intro')) for (let k = 0; k < 9; k++) { await go('intro', { step: k }); await p.waitForTimeout(1500); await settle(p, 1500); await snap('intro_' + k); }
  if (want('mapa_geral')) { await go('mapa'); await snap('mapa_geral'); }
  if (want('mapa')) {
    await go('mapa'); await snap('mapa_geral');
    const n = await p.evaluate(() => W.mapState.stations.length);
    for (let k = 0; k < n; k++) { await p.evaluate(k => document.querySelectorAll('#dots .dot')[k].click(), k); await settle(p, 4000); await snap('mapa_' + two(k)); }
  }
  if (want('camada_')) {
    await go('mapa', {}, 200); const n = await p.evaluate(() => W.mapState.stations.length);
    for (let k = 0; k < n; k++) {
      await p.evaluate(k => { const st = W.mapState.stations[k]; W.open('camada', Object.assign({ layer: st.block || 0, st: k }, W.layerOf(st))); }, k); await p.waitForTimeout(560);
      for (let r = 0; r < 4; r++) await settle(p, 2000, 10);
      await p.evaluate(() => { const s = document.querySelector('#lvslider'); if (!document.querySelector('#lvplay').hidden) { s.value = 1000; s.oninput(); } }); await settle(p, 100); await snap('camada_' + two(k));
    }
  }
  if (want('lab')) for (const t of ['tokens', 'cabecas', 'lente', 'sorteio', 'cache', 'treino', 'escala']) {
    await go('lab', { tab: t }, 300); await snap('lab_' + t);
    if (await p.$('#labplay')) { await p.evaluate(() => { const i = [...document.querySelectorAll('#labctl input[type=range]')].pop(); i.value = (+i.min + +i.max) / 2; i.oninput(); }); await settle(p, 100); await snap(`lab_${t}_meio`); }
  }
  if (want('avancado')) { // cada tema como abre; com --estados, também com os controles no máximo e no mínimo
    const temas = arg('tema', ''), pronto = async () => { await p.waitForFunction(() => !/treinando agora/.test(document.querySelector('#labsvg').textContent), null, { timeout: 60000, polling: 100 }); await settle(p, 200); };
    for (const t of await p.evaluate(() => W.kit.sets.avancado.groups.flatMap(g => g.keys))) {
      if (temas && !temas.split(',').includes(t)) continue;
      await go('avancado', { tab: t }, 200); await pronto(); await snap('avancado_' + t);
      if (process.argv.includes('--estados')) for (const m of ['max', 'min']) {
        const n = await p.evaluate(m => { const c = document.querySelector('#labctl'), R = [...c.querySelectorAll('input[type=range]')], S = [...c.querySelectorAll('.labseg')]; R.forEach(i => { i.value = i[m]; i.oninput(); }); S.forEach(d => { const b = d.querySelectorAll('button'); b[m === 'max' ? b.length - 1 : 0].click(); }); return R.length + S.length; }, m);
        if (n) { await pronto(); await snap(`avancado_${t}_${m}`); }
      }
    }
  }
  // cada tipo de receita do "por dentro": conta com pesos, nota, mistura, neurônio, softmax, soma e peso aprendido
  if (want('dentro')) for (const [nome, i] of ['qkv', 'nota', 'mistura', 'wo', 'neuronio', 'mlp', 'logit', 'atencao', 'soma', 'entrada', 'peso', 'peso_mlp'].map((n, i) => [n, i])) for (let k = 0, n = 1; k < n; k++) {
    await p.evaluate(([i, k]) => { document.body.classList.remove('welcome'); document.querySelector('#welcome').style.display = 'none'; W.hist = []; const R = W.R, u = W.S.words.length - 1, d = W.S.model.cfg.d - 1; W.open('dentro', { step: k, recipe: [() => R.qkv(0, 0, 'V', 0, 1), () => R.score(1, 1, u, 0), () => R.mix(0, 1, u, 0), () => R.wo(1, u, d), () => R.hidden(0, u, 2), () => R.mlpOut(1, u, 1), () => R.logit(5), () => R.attn(0, 0, u, 0), () => R.res(1, 2, u, 0), () => R.xsum(u, 1), () => R.E(5, 1), () => R.W1(0, 1, 3)][i]() }); }, [i, k]);
    await settle(p, 9000, 80); if (/^peso/.test(nome) && k === 2) { await p.waitForFunction(() => !W.medindoVale(), null, { timeout: 60000, polling: 50 }); await settle(p, 9000, 80); } n = await p.evaluate(() => document.querySelectorAll('#sdots .dot').length); await snap(`dentro_${nome}_${k}`);
  }
  // o filme do treino: cada cena no começo, no meio e no fim; na montanha, também a bola solta e parada
  if (want('treino')) for (let k = 0; k < 4; k++) for (const [nome, f] of [['a_inicio', 0], ['b_meio', 0.35], ['c_fim', 1]]) {
    if (f === 0) { await go('treino', { step: k }, 300); if (k === 1) { await p.waitForFunction(() => W.treino.mountain().done, null, { timeout: 60000, polling: 100 }); await settle(p, 300, 200); } }
    await p.evaluate(f => W.treino.setF(f * (W.S.train.film.length - 1), true), f); await settle(p, 3000); await snap(`treino_${k}${nome}`);
    if (k === 1 && f === 1) { await p.evaluate(() => [...document.querySelectorAll('#chips .chip')].pop().click()); await settle(p, 4000); await snap('treino_1d_bola'); }
  }
  for (const s of ['gpt3d', 'bert3d', 'tradutor3d', 'vit3d', 'moe3d']) if (want(s)) for (let k = 0, n = 1; k < n; k++) { // a rede treina ao abrir: espera ela ficar pronta
    await go(s, { step: k }, 300); await p.waitForFunction(() => !/está treinando agora/.test(document.querySelector('#ntxt').textContent), null, { timeout: 60000, polling: 100 }); await settle(p, 7000);
    n = await p.evaluate(() => document.querySelectorAll('#sdots .dot').length); await snap(`${s}_${k}`);
  }
  // os outros modelos: cada parada do mapa, cada conta, cada etapa do espaço e do treino, cada bancada e cada dúvida
  // --so bert (tudo dele), --so bert.mapa,vit.lab (só essas seções)
  const quer = (id, s) => !only || only.split(',').some(x => x === id || x === `${id}.${s}`);
  for (const id of await p.evaluate(() => Object.keys(W.MODELOS))) {
    const S = ['mapa', 'camadas', 'espaco', 'treino', 'lab', 'avancado', 'faq'].filter(s => quer(id, s)); if (!S.length) continue;
    await p.evaluate(id => { document.querySelector('#welcome').style.display = 'none'; W.usaModelo(id); }, id); await p.waitForFunction(() => W.curName === 'm_mapa', null, { timeout: 120000, polling: 200 });
    for (const s of S) {
      const abre = async (o, ms) => { await p.evaluate(([s, o]) => { W.hist = []; W.open('m_' + s, o); }, [s, o]); await settle(p, ms, 80); };
      if (s === 'faq') { await p.evaluate(() => W.faq()); const n = await p.evaluate(() => document.querySelectorAll('#fqlist button').length); for (let k = 0; k < n; k++) { await p.evaluate(k => document.querySelectorAll('#fqlist button')[k].click(), k); await settle(p, 300); await snap(`${id}_faq_${k}`); } }
      else if (s === 'lab' || s === 'avancado') for (const t of await p.evaluate(([id, s]) => Object.keys(W.MODELOS[id][s]), [id, s])) { await abre({ tab: t }, 300); if (s === 'avancado') await p.waitForTimeout(250); await p.evaluate(() => W.kit.draw()); await snap(`${id}_${s}_${t}`); }
      else for (let k = parte - 1, n = parte; k < n; k += partes) { await abre({ step: k }, s === 'camadas' ? 14000 : 3500); n = await p.evaluate(() => document.querySelectorAll('#sdots .dot').length); await snap(`${id}_${s}_${two(k)}`);
        if (s === 'treino') { await p.evaluate(() => W.treino.setF(0, true)); await settle(p, 600); await snap(`${id}_${s}_${two(k)}_inicio`); } }
    }
    await p.evaluate(() => W.usaModelo('gpt', false));
  }
  if (want('faq')) { await go('faq'); const n = await p.evaluate(() => document.querySelectorAll('#fqlist button').length); for (let k = 0; k < n; k++) { await p.evaluate(k => document.querySelectorAll('#fqlist button')[k].click(), k); await settle(p, 2500, 200); await snap('faq_' + k); } }
  const cenas = (await p.evaluate(() => Object.keys(W.scenes))).filter(s => !['intro', 'mapa', 'camada', 'faq', 'lab', 'avancado', 'gpt3d', 'bert3d', 'tradutor3d', 'vit3d', 'moe3d', 'dentro', 'treino'].includes(s) && !s.startsWith('m_')); // têm roteiro próprio acima
  for (const s of cenas) if (want(s)) for (let k = 0, n = 1; k < n; k++) { await go(s, { step: k }, 9000); n = await p.evaluate(() => document.querySelectorAll('#sdots .dot').length) || 1; await snap(`${s}_${two(k)}`); }

  await b.close();
  console.log(`\n${telas} telas, ${ruins} com problema. Imagens em ${path.relative(process.cwd(), out) || out}`);
  process.exit(ruins ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
