/* Gestos da câmera num navegador de verdade: arrastar, dois dedos no touchpad, pinça, roda do mouse e toque.
   node tests/gestos.js      (precisa do playwright, como o visual.js) */
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert/strict'), { chromium } = require('playwright');
const root = path.join(__dirname, '..'), MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m}: ${a} ≠ ${b}`);
async function abrir(b, mobile) {
  const cx = await b.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 768 }, hasTouch: mobile, isMobile: mobile }), p = await cx.newPage(); p.errs = [];
  p.on('pageerror', e => p.errs.push(e.message));
  await p.route('http://app.test/**', r => { const f = path.join(root, new URL(r.request().url()).pathname.replace(/^\/$/, '/index.html')); return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: MIME[path.extname(f)] || 'application/octet-stream' }) : r.fulfill({ status: 404 }); });
  await p.addInitScript(() => { try { localStorage.setItem('t3-tamanho', 'mini'); } catch (e) {} });
  await p.goto('http://app.test/'); await p.waitForFunction(() => !document.querySelector('#wstart').disabled, null, { timeout: 120000 });
  await p.evaluate(() => { document.body.classList.remove('welcome'); document.querySelector('#welcome').style.display = 'none'; W.open('mapa'); });
  return p;
}
// câmera parada num ponto conhecido; ph pequeno = olhando de cima
const solta = async p => { await p.waitForTimeout(420); await p.mouse.up(); }; // parou antes de largar: não há impulso, e o giro é exato
const zera = (p, ph = 1.1) => p.evaluate(ph => { W.fly(W.view([0, 2, 0], 18, -0.8, ph), 1); return new Promise(r => setTimeout(r, 250)); }, ph);
// onde o alvo original aparece na tela agora, em pixels
const ver = p => p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => {
  const cam = W.activeCam(); cam.updateMatrixWorld(); const v = new THREE.Vector3(0, 2, 0).project(cam);
  r({ x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, r: W.C.r, th: W.C.th, ph: W.C.ph, t: W.C.t.toArray() });
}))));
const roda = (p, o) => p.evaluate(o => { const c = document.elementFromPoint(o.x, o.y); if (c.tagName !== 'CANVAS') throw Error('algo cobre o palco: ' + c.outerHTML.slice(0, 80)); const e = new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: o.x, clientY: o.y, ...o }); c.dispatchEvent(e); if (!e.defaultPrevented) throw Error('a página rolaria'); }, { x: 683, y: 330, ...o });
let n = 0; const ok = m => { n++; console.log('  ✓ ' + m); };

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const [p, q] = await Promise.all([abrir(b, false), abrir(b, true)]);
  let a, d;
  // quanto a câmera andou para a frente, para a direita e na vertical, medido na direção em que ela olhava antes
  const olho = p => p.evaluate(() => { const c = W.activeCam(), f = new THREE.Vector3(); c.updateMatrixWorld(); c.getWorldDirection(f); return { p: c.position.toArray(), f: f.toArray(), d: new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 0).toArray() }; });
  const passo = async (deltaX, deltaY, vezes = 10) => { await ver(p); const o = await olho(p); for (let i = 0; i < vezes; i++) await roda(p, { deltaX, deltaY }); await ver(p); const n = await olho(p), v = n.p.map((x, i) => x - o.p[i]), e = u => u.reduce((s, x, i) => s + x * v[i], 0); n.f.forEach((x, i) => near(x, o.f[i], 1e-6, 'continua olhando para o mesmo lado')); return { frente: e(o.f), lado: e(o.d), total: Math.hypot(...v) }; };
  for (const [th, ph] of [[-0.8, 1.1], [2, 1.5], [0.3, 0.3]]) {
    const vista = () => p.evaluate(([th, ph]) => { W.fly(W.view([0, 2, 0], 18, th, ph), 1); return new Promise(r => setTimeout(r, 250)); }, [th, ph]);
    for (const [x, y, eixo, sinal] of [[0, 4, 'frente', 1], [0, -4, 'frente', -1], [-4, 0, 'lado', 1], [4, 0, 'lado', -1]]) { await vista(); const m = await passo(x, y); assert.ok(m[eixo] * sinal > 0.5, `${eixo} ${JSON.stringify(m)}`); near(Math.abs(m[eixo]), m.total, 1e-6, 'só nesse eixo'); }
  }
  ok('dois dedos andam para a frente, para trás e para os lados, na direção do olhar');
  await zera(p, 1.5); { const m = await passo(0, 20, 60); assert.ok(m.frente > 30, JSON.stringify(m)); near((await ver(p)).r, 18, 1e-9, 'sem zoom'); } ok('andar para a frente passa do alvo e atravessa a cena sem travar');
  await p.evaluate(() => { W.fly(W.view([40, 0, 28], 80, 0, 0.78), 1); return new Promise(r => setTimeout(r, 250)); }); { const o = await olho(p); await passo(0, 20, 140); const m = await olho(p); near(m.p[1], 2, 1e-6, 'para na altura dos olhos'); assert.ok(m.p[2] < o.p[2] - 60); 
    await p.mouse.move(683, 330); await p.mouse.down(); await p.mouse.move(783, 250, { steps: 5 }); await solta(p); await ver(p); const g = await olho(p); g.p.forEach((x, i) => near(x, m.p[i], 1e-6, 'câmera no lugar')); assert.ok(Math.abs(g.f[0] - m.f[0]) > 0.2); } ok('olhando de cima, desce até o chão sem furá-lo; depois de andar, um dedo só muda o olhar');
  await zera(p); a = await ver(p); await p.mouse.move(683, 330); await p.mouse.down(); await p.mouse.move(783, 350, { steps: 5 }); await solta(p); d = await ver(p);
  near(d.th, a.th - 0.5, 1e-6, 'giro'); assert.deepEqual(d.t, a.t); ok('um dedo arrastando gira, sem mover');
  for (let i = 0; i < 4; i++) { await zera(p); a = await ver(p); await p.mouse.move(683, 330); await p.mouse.down(); await p.mouse.move(783, 330, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(900); d = await ver(p); if (d.th < a.th - 0.52) break; } // com a máquina cheia, o próprio teste demora a soltar
  assert.ok(d.th < a.th - 0.52, 'largar em movimento dá um impulso'); await p.waitForTimeout(300); near((await ver(p)).th, d.th, 1e-3, 'o impulso acaba sozinho'); ok('largar no meio do gesto: a cena desliza um pouco e para');
  await zera(p); a = await ver(p); await roda(p, { deltaY: -10, ctrlKey: true }); d = await ver(p); assert.ok(d.r < a.r); ok('pinça aproxima');
  await zera(p); await p.evaluate(() => { const c = document.elementFromPoint(683, 330); [['gesturestart', 1], ['gesturechange', 1.5]].forEach(([n, s]) => { const e = new Event(n, { bubbles: true, cancelable: true }); Object.assign(e, { scale: s, clientX: 683, clientY: 330 }); c.dispatchEvent(e); }); }); d = await ver(p); near(d.r, 12, 1e-6, 'pinça do Safari'); ok('pinça do Safari aproxima');
  await zera(p); await p.mouse.move(683, 330); await p.mouse.wheel(0, 120); await p.waitForTimeout(100); d = await ver(p); assert.ok(d.r > a.r + 1); ok('roda do mouse continua dando zoom');
  await p.evaluate(() => W.fly(W.view([30, 2, 0], 18), 4000)); await p.waitForTimeout(300); await roda(p, { deltaY: 3 }); a = await ver(p); await p.waitForTimeout(300); d = await ver(p); assert.deepEqual(d.t, a.t); ok('dois dedos no meio de um voo: a câmera obedece à pessoa');
  // teclado: Espaço sobe, Shift desce, W A S D andam; nada disso toca os passos nem aperta o último botão clicado
  const tecla = async (ks, ms = 500) => { await ver(p); const o = await olho(p); for (const k of ks) await p.keyboard.down(k); await p.waitForTimeout(ms); for (const k of ks) await p.keyboard.up(k); await p.waitForTimeout(700); await ver(p); const n = await olho(p); n.f.forEach((x, i) => near(x, o.f[i], 1e-6, 'o olhar não muda')); return n.p.map((x, i) => x - o.p[i]); };
  const tocando = () => p.evaluate(() => document.querySelector('#play').textContent), parado = await tocando(), reto = v => { assert.ok(Math.hypot(v[0], v[2]) < 1e-6, 'só na vertical ' + v); return v[1]; };
  await zera(p); assert.ok(reto(await tecla(['Space'])) > 1); assert.ok(reto(await tecla(['Shift'])) < -1); assert.equal(await tocando(), parado); ok('Espaço sobe e Shift desce, sem tocar os passos');
  await zera(p, 1.5); { const v = await tecla(['w', 'Space']); assert.ok(v[1] > 0.5 && Math.hypot(v[0], v[2]) > 0.5); const s = await tecla(['Shift', 'd']); assert.ok(Math.hypot(s[0], s[2]) > 0.5); } ok('dá para andar e subir ou descer ao mesmo tempo');
  await zera(p); await tecla(['Shift'], 3000); near((await olho(p)).p[1], 0, 1e-6, 'para no chão'); ok('Shift para no chão');
  await zera(p); await tecla(['w'], 300); { const o = await olho(p); await p.keyboard.down('Shift'); await p.keyboard.up('Shift'); await p.waitForTimeout(500); const o2 = await olho(p); await p.mouse.move(683, 330); await p.mouse.down(); await p.mouse.move(783, 350, { steps: 5 }); await solta(p); await ver(p); const n = await olho(p); n.p.forEach((x, i) => near(x, o2.p[i], 1e-6, 'câmera no lugar')); assert.ok(Math.hypot(...n.f.map((x, i) => x - o.f[i])) > 0.2); } ok('depois de andar pelo teclado, o mouse define o olhar');
  await zera(p); await p.keyboard.down('Shift'); a = await ver(p); await p.mouse.down(); await p.mouse.move(883, 350, { steps: 5 }); await solta(p); await p.keyboard.up('Shift'); d = await ver(p); near(d.th, a.th - 0.5, 1e-6, 'olhar enquanto desce'); ok('arrastar com Shift apertado muda o olhar, não desloca');
  const mapa = () => p.evaluate(() => { W.open('mapa'); return new Promise(r => setTimeout(r, 300)); });
  await mapa(); await p.keyboard.press('p'); assert.notEqual(await tocando(), parado); await p.keyboard.press('p'); assert.equal(await tocando(), parado); ok('P toca e pausa');
  await p.click('#play'); await p.click('#play'); await p.keyboard.press('w'); await zera(p); assert.ok((await tecla(['Space']))[1] > 1); assert.equal(await tocando(), parado); ok('Espaço depois de clicar num botão sobe, não aperta o botão');
  await p.focus('#snext, #play'); await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Tab'); await p.focus('#play'); await p.keyboard.press('Space'); assert.notEqual(await tocando(), parado); await p.keyboard.press('Space'); assert.equal(await tocando(), parado); ok('quem navega com Tab ainda aperta o botão com Espaço');
  await p.evaluate(() => { W.S.flat = true; W.open('residual', {}); }); await p.waitForTimeout(2500); assert.ok(await p.evaluate(() => W.isFlat()), 'a cena abre em 2D');
  a = await ver(p); for (let i = 0; i < 10; i++) await roda(p, { deltaX: -4, deltaY: -4 }); d = await ver(p); assert.ok(d.t[0] < a.t[0] && d.t[1] > a.t[1]); near(d.r, a.r, 1e-9, 'sem zoom'); ok('vista 2D: dois dedos movem');
  // celular: um dedo gira, dois dedos aproximam
  await zera(q); a = await ver(q); const c = await q.context().newCDPSession(q), toque = (type, ...P) => c.send('Input.dispatchTouchEvent', { type, touchPoints: P.map(([x, y], id) => ({ x, y, id })) });
  await toque('touchStart', [150, 330]); for (let x = 160; x <= 230; x += 10) await toque('touchMove', [x, 330]); await toque('touchEnd'); d = await ver(q); assert.ok(d.th < a.th - 0.2); assert.deepEqual(d.t, a.t);
  await zera(q); await toque('touchStart', [170, 330], [220, 330]); for (let i = 1; i <= 6; i++) await toque('touchMove', [170 - 5 * i, 330], [220 + 5 * i, 330]); await toque('touchEnd'); d = await ver(q); assert.ok(d.r < a.r - 1); ok('celular: um dedo gira e a pinça aproxima, como antes');
  assert.deepEqual([...p.errs, ...q.errs], []); await b.close(); console.log(`${n} gestos conferidos`);
})().catch(e => { console.error(e); process.exit(1); });
