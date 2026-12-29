/* As bolinhas da barra de baixo: a lente do mouse, a dica com o nome certo, o dedo e o teclado.
   node tests/passos.js [--celular] */
'use strict';
const assert = require('assert'), { URL_SITE, chrome, serve, pronto, pastaDeFotos } = require('./navegador'), cel = process.argv.includes('--celular');
(async () => {
  const b = await chrome(), errs = [], dir = pastaDeFotos(), ok = t => console.log('  ✓ ' + t);
  try {
    const p = await (await b.newContext(cel ? { viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true } : { viewport: { width: 1920, height: 950 } })).newPage(); p.on('pageerror', e => errs.push(e.message));
    await serve(p); await p.goto(URL_SITE); await pronto(p);
    const foto = n => p.screenshot({ path: `${dir}/passos_${n}${cel ? '_cel' : ''}.png` }), dica = () => p.evaluate(() => { const d = document.querySelector('#pdica'); return d.hidden ? null : [...d.children].map(x => x.innerText); });
    const bolas = h => p.evaluate(h => [...document.querySelectorAll(h + ' .dot')].map(e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, w: r.width, y: r.top + r.height / 2 }; }), h);
    const passo = () => p.evaluate(() => (W.curName === 'mapa' ? W.mapState.cur : W.curStep())), nome = (h, k) => p.evaluate(([h, k]) => document.querySelectorAll(h + ' .dot')[k].getAttribute('aria-label').replace(/^[^:]*: /, ''), [h, k]);
    // arrastar o dedo de verdade, pelo protocolo do Chrome
    const cdp = cel ? await p.context().newCDPSession(p) : null, dedo = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    await p.evaluate(() => document.querySelector('#wmap').click()); await p.waitForTimeout(1500);

    for (const [h, onde] of [['#dots', 'mapa do GPT'], ['#sdots', 'Camadas do GPT'], ['#sdots', 'Camadas do ViT']]) {
      if (onde === 'Camadas do GPT') await p.evaluate(() => W.secao('camadas'));
      if (onde === 'Camadas do ViT') { await p.click('#bqual'); await p.click('#qlista [data-id=vit]'); await p.waitForFunction(() => W.curName === 'm_mapa', null, { timeout: 100000, polling: 50 }); await p.evaluate(() => W.secao('camadas')); }
      await p.waitForTimeout(1500); const tag = onde.replace(/ /g, '_');
      if (cel) { await foto(tag + '_fechada'); assert.ok(await p.isHidden(h)); await p.tap(h + 'abre'); await p.waitForTimeout(300); }
      const A = await bolas(h), n = A.length, k = Math.floor(n * 0.6), antes = await passo();
      if (cel) { await dedo('touchStart', A[2].x, A[2].y); await dedo('touchMove', A[k].x, A[k].y); } else { await p.mouse.move(A[k].x - 40, A[k].y); await p.mouse.move(A[k].x, A[k].y); }
      await p.waitForTimeout(350); const B = await bolas(h), d = await dica(); await foto(tag);
      assert.equal(d[1], await nome(h, k)); assert.ok(d[2].length > 8); assert.equal(await passo(), antes);
      assert.ok(B[k].w > A[k].w * 1.8, 'a do ponteiro cresce'); assert.ok(B[k + 1].x - B[k - 1].x > (A[k + 1].x - A[k - 1].x) * 1.4, 'as vizinhas se afastam');
      assert.ok(B.every((q, i) => !i || q.x > B[i - 1].x), 'a ordem não muda'); assert.ok(Math.abs(B[0].x - A[0].x) < 4 && Math.abs(B[n - 1].x - A[n - 1].x) < 4, 'as pontas ficam no lugar');
      if (cel) { await dedo('touchMove', A[k].x, A[k].y - 200); await dedo('touchEnd'); assert.equal(await passo(), antes, 'soltar longe desiste'); await dedo('touchStart', A[2].x, A[2].y); await dedo('touchMove', A[k].x, A[k].y); await dedo('touchEnd'); } else await p.mouse.click(A[k].x + 2, A[k].y);
      await p.waitForTimeout(700); assert.equal(await passo(), k);
      if (cel) { assert.ok(await p.isHidden(h)); assert.equal(await dica(), null); } else { await p.mouse.move(400, 300); await p.waitForTimeout(250); assert.equal(await dica(), null); await p.keyboard.press('ArrowRight'); assert.equal(await passo(), k + 1, 'depois do clique, → ainda troca de passo'); }
      ok(`${onde}: ${n} bolinhas, “${d[1]}”`);
    }
    if (!cel) {
      await p.focus('#snext'); await p.keyboard.press('Tab'); await p.keyboard.press('Home'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); assert.equal((await dica())[1], await nome('#sdots', 2)); assert.notEqual(await passo(), 2);
      await p.keyboard.press('Enter'); assert.equal(await passo(), 2); await p.keyboard.press('Escape'); assert.equal(await dica(), null); ok('teclado: um Tab, setas procuram, Enter vai, Esc sai');
      await p.click('#bqual'); await p.click('#qlista [data-id=whisper]'); await p.waitForFunction(() => W.curName === 'm_mapa', null, { timeout: 100000, polling: 50 }); await p.evaluate(() => W.secao('camadas')); await p.waitForTimeout(1200); { const A = await bolas('#sdots'); await p.mouse.move(A[A.length >> 1].x, A[A.length >> 1].y); await p.waitForTimeout(300); await foto('muitas'); await p.mouse.move(400, 300); }
      await p.setViewportSize({ width: 1000, height: 800 }); await p.waitForTimeout(500); assert.ok(await p.isHidden('#sdots')); await p.click('#sdotsabre'); const A = await bolas('#sdots'); await p.mouse.move(A[9].x, A[9].y); await p.waitForTimeout(300); await foto('tablet'); await p.mouse.click(A[9].x, A[9].y); assert.equal(await passo(), 9); assert.ok(await p.isHidden('#sdots')); ok('tela estreita: o botão abre a trilha');
      await p.setViewportSize({ width: 1920, height: 950 }); await p.emulateMedia({ reducedMotion: 'reduce' }); const C = await bolas('#sdots'); await p.mouse.move(C[5].x, C[5].y); await p.waitForTimeout(300); assert.ok(await dica()); assert.ok((await bolas('#sdots')).every((q, i) => Math.abs(q.x - C[i].x) < 0.5)); ok('com menos movimento, só a cor e a dica');
    }
    assert.deepEqual(errs, []); console.log('passos: tudo certo');
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exit(1); });
