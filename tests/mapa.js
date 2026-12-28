/* Andar pelo mapa com cliques e relógio de verdade: as setas, os pontos e o caminho lateral levam a câmera junto (mesmo depois de movê-la à mão),
   e clicar no chão, nas peças ou no nome de uma camada, na visão geral, leva até ela. Voltar devolve à visão geral.
   node tests/mapa.js [--celular] [nome…]      (precisa do playwright, como o visual.js) */
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert/strict'), { chromium } = require('playwright');
const root = path.join(__dirname, '..'), MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }, cel = process.argv.includes('--celular'), so = process.argv.slice(2).filter(a => a[0] !== '-');
const fotos = path.join(__dirname, 'telas'); fs.mkdirSync(fotos, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ viewport: cel ? { width: 390, height: 844 } : { width: 1440, height: 800 }, isMobile: cel, hasTouch: cel })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.stack.slice(0, 400)));
  await p.route('http://app.test/**', r => { const f = path.join(root, new URL(r.request().url()).pathname.replace(/^\/$/, '/index.html')); return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: MIME[path.extname(f)] || 'application/octet-stream' }) : r.fulfill({ status: 404 }); });
  await p.goto('http://app.test/'); await p.waitForFunction(() => !document.querySelector('#wstart').disabled, null, { timeout: 100000, polling: 100 });
  await p.click('#wmap'); await p.waitForTimeout(3500); await p.evaluate(() => W.mapState.go(-1)); await p.waitForTimeout(2200); // o mapa do GPT abre e já anda até a primeira etapa
  const passo = () => p.evaluate(() => (W.curName === 'mapa' ? W.mapState.cur + 1 : W.curStep())), foto = n => p.screenshot({ path: path.join(fotos, `mapa_${n}${cel ? '_cel' : ''}.jpg`), type: 'jpeg' });
  // a câmera parou e olha para a parada atual?
  const chegou = async (id, oque) => { await p.waitForTimeout(1900); const r = await p.evaluate(() => { const C = W.C, g = C.goal, k = W.curName === 'mapa' ? W.mapState.cur : W.curStep() - 1; let x = null; if (W.curName === 'mapa') x = W.mapState.stations[k].group.position; else { const L = []; W.root.traverse(o => { if (o.type === 'Group' && o.children.some(c => c.userData.placa && c.userData.placa.d === 4.2)) L.push(o); }); x = L[k].position; } const v = x.clone().setY(1.5).project(W.activeCam()); return { alvo: g ? C.t.distanceTo(g.t) : 99, touched: C.touched, x: v.x, y: v.y }; }); assert.ok(!r.touched && r.alvo < 0.05 && Math.abs(r.x) < 1 && Math.abs(r.y) < 1, `${id}, ${oque}: a câmera não chegou ${JSON.stringify(r)}`); };
  const mexe = async () => { const c = cel ? [200, 330] : [800, 400]; await p.mouse.move(...c); await p.mouse.down(); await p.mouse.move(c[0] + 90, c[1] + 20, { steps: 4 }); await p.mouse.up(); await p.mouse.wheel(0, 240); await p.waitForTimeout(150); assert.ok(await p.evaluate(() => W.C.touched)); };
  // pontos da tela em que o clique acerta um alvo da parada i: chão, peças ou nome
  const alvos = i => p.evaluate(i => { const L = []; let q; if (W.curName === 'mapa') q = W.mapState.stations[i].group; else { const G = []; W.root.traverse(o => { if (o.type === 'Group' && o.children.some(c => c.userData.placa && c.userData.placa.d === 4.2)) G.push(o); }); q = G[i]; }
    const tela = v => { v.project(W.activeCam()); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }, livre = ([x, y]) => { const e = document.elementFromPoint(x, y); return e && e.id === 'world'; }; const add = (t, v) => { const s = tela(v); if (livre(s)) L.push([t, ...s]); };
    q.updateWorldMatrix(true, true); const chao = q.children.find(c => c.userData.placa); if (chao) add('chão', chao.localToWorld(new THREE.Vector3(0.42 * chao.userData.placa.w, 0.5 * chao.userData.placa.h, 0.42 * chao.userData.placa.d)));
    const nomes = [], pecas = []; q.traverse(o => { if (!W.pickables.includes(o) || o === chao) return; (o.isSprite || (o.material && o.material.map && o.parent === q) ? nomes : pecas).push(o); }); if (W.curName === 'mapa') { const st = W.mapState.stations[i]; nomes.splice(0, 99, st.short); pecas.splice(0, 9999, ...st.cubes); } if (nomes[0]) add('nome', nomes[0].getWorldPosition(new THREE.Vector3())); if (pecas.length) { const o = pecas[pecas.length >> 1]; o.geometry.computeBoundingBox(); add('peças', o.localToWorld(o.geometry.boundingBox.getCenter(new THREE.Vector3()))); } return L; }, i);
  let n = 0;
  for (const id of ['gpt', 'bert', 'original', 'mixtral', 'vit', 'swin', 'detr', 'sam', 'dit', 'whisper', 'clip', 'llava'].filter(x => !so.length || so.includes(x))) {
    if (id !== 'gpt') { await p.click('#bqual'); await p.click(`#qlista [data-id=${id}]`); await p.waitForFunction(() => W.curName === 'm_mapa', null, { timeout: 100000, polling: 50 }); await p.waitForTimeout(2200); }
    const prox = id === 'gpt' ? '#next' : '#snext', ant = id === 'gpt' ? '#prev' : '#sprev', total = await p.evaluate(() => (W.curName === 'mapa' ? W.mapState.stations.length : document.querySelectorAll('#sdots .dot').length - 1));
    assert.ok(await p.isHidden('#back')); await foto(`${id}_geral`);
    // cliques na visão geral
    const vistos = new Set(); let feitos = 0;
    for (const i of [1, Math.floor(total / 2), total - 1]) { const A = await alvos(i); assert.ok(A.length, `${id}: nada clicável na parada ${i}`);
      for (const [t, x, y] of A) { if (cel) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y); await p.waitForTimeout(60); const k = await passo(); assert.ok(k > 0, `${id}: clique em ${t} da parada ${i + 1} não levou a lugar nenhum`); if (k === i + 1) { vistos.add(t); feitos++; } await chegou(id, `clique em ${t}`); if (i === Math.floor(total / 2) && t === A[0][0]) await foto(`${id}_foco`); assert.equal(await p.getAttribute('#back', 'aria-label'), 'Voltar à visão geral'); await p.click('#back'); assert.equal(await passo(), 0); await p.waitForTimeout(1900); } }
    // arrastar por cima de uma parada não é clique
    { const [, x, y] = (await alvos(Math.floor(total / 2)))[0]; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 60, y + 10, { steps: 5 }); await p.mouse.up(); assert.equal(await passo(), 0); }
    // setas depois de mexer na câmera, cliques seguidos, pontos e caminho lateral
    await mexe(); await p.click(prox); assert.equal(await passo(), 1); await chegou(id, 'seta depois de mexer');
    await mexe(); await p.click(prox); await p.click(prox); await p.click(prox); assert.equal(await passo(), 4); await chegou(id, 'três setas seguidas');
    await mexe(); await p.click(ant); assert.equal(await passo(), 3); await chegou(id, 'seta para trás');
    await mexe(); await p.keyboard.press('ArrowRight'); assert.equal(await passo(), 4); await chegou(id, 'seta do teclado');
    const dot = p.locator(id === 'gpt' ? '#dots > *' : '#sdots .dot').nth(id === 'gpt' ? 1 : 2); if (await dot.isVisible()) { await mexe(); await dot.click(); assert.equal(await passo(), 2); await chegou(id, 'ponto da barra'); }
    const lado = p.locator('#rail [data-k="5"]'); if (id !== 'gpt' && !cel && await lado.isVisible()) { await mexe(); await lado.click(); assert.equal(await passo(), 5); await chegou(id, 'caminho lateral'); }
    if (!cel) { await p.keyboard.down('w'); await p.waitForTimeout(300); await p.keyboard.up('w'); await p.click(prox); await chegou(id, 'seta logo depois de voar com W'); }
    await p.click('#back'); assert.equal(await passo(), 0); await p.waitForTimeout(1900); assert.deepEqual(errs, []); n++; console.log(`  ✓ ${id}: ${feitos} cliques certeiros (${[...vistos].join(', ')}); setas, pontos e caminho levam a câmera`);
  }
  await b.close(); console.log(`${n} mapas conferidos`);
})().catch(e => { console.error('  ✗', e.message); process.exit(1); });
