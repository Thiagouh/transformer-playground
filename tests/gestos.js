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
  for (const ph of [1.1, 0.15]) {
    await zera(p, ph); a = await ver(p); for (let i = 0; i < 10; i++) await roda(p, { deltaX: -4, deltaY: 0 }); d = await ver(p);
    assert.ok(d.x > a.x + 15); near(d.y, a.y, 1, 'só anda de lado'); near(d.r, a.r, 1e-9, 'sem zoom'); near(d.th, a.th, 1e-9, 'sem giro');
    await zera(p, ph); for (let i = 0; i < 10; i++) await roda(p, { deltaX: 0, deltaY: -4 }); d = await ver(p);
    assert.ok(d.y > a.y + 15); near(d.x, a.x, 1, 'só anda na vertical'); near(d.r, a.r, 1e-9, 'sem zoom'); near(d.ph, a.ph, 1e-9, 'sem giro');
    ok(`dois dedos movem a cena junto com os dedos (${ph < 1 ? 'de cima' : 'vista normal'}), sem zoom nem giro`);
  }
  await zera(p); a = await ver(p); await p.mouse.move(683, 330); await p.mouse.down(); await p.mouse.move(783, 350, { steps: 5 }); await p.mouse.up(); d = await ver(p);
  near(d.th, a.th - 0.5, 1e-6, 'giro'); assert.deepEqual(d.t, a.t); ok('um dedo arrastando gira, sem mover');
  await zera(p); a = await ver(p); await roda(p, { deltaY: -10, ctrlKey: true }); d = await ver(p); assert.ok(d.r < a.r); ok('pinça aproxima');
  await zera(p); await p.evaluate(() => { const c = document.elementFromPoint(683, 330); [['gesturestart', 1], ['gesturechange', 1.5]].forEach(([n, s]) => { const e = new Event(n, { bubbles: true, cancelable: true }); Object.assign(e, { scale: s, clientX: 683, clientY: 330 }); c.dispatchEvent(e); }); }); d = await ver(p); near(d.r, 12, 1e-6, 'pinça do Safari'); ok('pinça do Safari aproxima');
  await zera(p); await p.mouse.move(683, 330); await p.mouse.wheel(0, 120); await p.waitForTimeout(100); d = await ver(p); assert.ok(d.r > a.r + 1); ok('roda do mouse continua dando zoom');
  await p.evaluate(() => W.fly(W.view([30, 2, 0], 18), 4000)); await p.waitForTimeout(300); await roda(p, { deltaY: 3 }); a = await ver(p); await p.waitForTimeout(300); d = await ver(p); assert.deepEqual(d.t, a.t); ok('dois dedos no meio de um voo: a câmera obedece à pessoa');
  await p.evaluate(() => { W.S.flat = true; W.open('residual', {}); }); await p.waitForTimeout(2500); assert.ok(await p.evaluate(() => W.isFlat()), 'a cena abre em 2D');
  a = await ver(p); for (let i = 0; i < 10; i++) await roda(p, { deltaX: -4, deltaY: -4 }); d = await ver(p); assert.ok(d.t[0] < a.t[0] && d.t[1] > a.t[1]); near(d.r, a.r, 1e-9, 'sem zoom'); ok('vista 2D: dois dedos movem');
  // celular: um dedo gira, dois dedos aproximam
  await zera(q); a = await ver(q); const c = await q.context().newCDPSession(q), toque = (type, ...P) => c.send('Input.dispatchTouchEvent', { type, touchPoints: P.map(([x, y], id) => ({ x, y, id })) });
  await toque('touchStart', [150, 330]); for (let x = 160; x <= 230; x += 10) await toque('touchMove', [x, 330]); await toque('touchEnd'); d = await ver(q); assert.ok(d.th < a.th - 0.2); assert.deepEqual(d.t, a.t);
  await zera(q); await toque('touchStart', [170, 330], [220, 330]); for (let i = 1; i <= 6; i++) await toque('touchMove', [170 - 5 * i, 330], [220 + 5 * i, 330]); await toque('touchEnd'); d = await ver(q); assert.ok(d.r < a.r - 1); ok('celular: um dedo gira e a pinça aproxima, como antes');
  assert.deepEqual([...p.errs, ...q.errs], []); await b.close(); console.log(`${n} gestos conferidos`);
})().catch(e => { console.error(e); process.exit(1); });
