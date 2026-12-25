/* Teste do celular: toques de verdade em 390 × 664 (a altura que sobra com as barras do navegador).
   Uma fileira só de botões, a dúvida e o botão principal na linha do título, a tabela inteira num toque,
   e a segunda visita abrindo o modelo guardado, sem treinar.   node tests/celular.js */
'use strict';
const path = require('path'), assert = require('assert'), { chromium } = require('playwright');
const url = 'file://' + path.join(__dirname, '..', 'index.html');
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true }), erros = []; let n = 0;
  const ok = t => { n++; console.log('  ✓ ' + t); };
  const abre = async () => { const p = await c.newPage(); p.on('pageerror', e => erros.push(e.message)); await p.goto(url, { waitUntil: 'commit' }); await p.waitForFunction(() => window.W && W.S && W.S.model && !document.querySelector('#wstart').disabled, null, { timeout: 60000 }); return p; };
  const modelo = async (p, id) => { await p.evaluate(i => { window.__esperou = false; new MutationObserver(() => { if (!document.querySelector('#mespera').hidden) window.__esperou = true; }).observe(document.querySelector('#mespera'), { attributes: true }); W.usaModelo(i); }, id); await p.waitForFunction(() => W.curName === 'm_mapa', null, { timeout: 60000 }); };
  try {
    let p = await abre();
    await p.evaluate(() => document.querySelector('#wmap').click()); await p.evaluate(() => { W.secao('camadas'); W.H.stepTo(4); }); await p.waitForTimeout(2000);
    const l = await p.evaluate(() => ({ topos: new Set([...document.querySelectorAll('#chips .chip')].map(x => Math.round(x.getBoundingClientRect().top))).size, titulo: ['faqref', 'nact'].every(i => document.getElementById(i).parentElement.id === 'nk'), larg: document.documentElement.scrollWidth }));
    assert.deepStrictEqual(l, { topos: 1, titulo: true, larg: 390 }); ok('botões numa fileira, dúvida e botão principal na linha do título');
    await p.locator('#chips button', { hasText: /^K$/ }).tap(); await p.waitForTimeout(1200);
    assert.ok(await p.evaluate(() => [...document.querySelectorAll('#chips .on')].some(x => x.textContent === 'K'))); ok('Q, K e V trocam com um toque');
    const [x, y] = await p.evaluate(() => { const m = W.pickables.find(o => o.userData.tip === 'ver a tabela inteira'), v = new THREE.Vector3(); m.getWorldPosition(v); v.project(W.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; });
    await p.touchscreen.tap(x, y); await p.waitForTimeout(600);
    assert.ok(await p.evaluate(() => document.querySelector('#folha').open && document.querySelectorAll('#folha td').length === W.S.model.cfg.d * W.S.ids.length)); ok('um toque abre a tabela inteira');
    await p.locator('#folhax').tap({ timeout: 3000 }); assert.ok(await p.evaluate(() => !document.querySelector('#folha').open)); ok('e o × fecha');
    await modelo(p, 'vit'); assert.ok(await p.evaluate(() => window.__esperou)); await p.waitForTimeout(500); const w1 = await p.evaluate(() => W.guarda.digital(W.MODELOS.vit.net.vetor())); await p.close();
    p = await abre(); assert.ok(/visita anterior/.test(await p.evaluate(() => W.placaGPT))); await modelo(p, 'vit');
    assert.ok(!(await p.evaluate(() => window.__esperou))); assert.strictEqual(await p.evaluate(() => W.guarda.digital(W.MODELOS.vit.net.vetor())), w1); ok('a segunda visita abre os mesmos pesos, sem treinar');
    await p.evaluate(() => document.querySelector('#bretreina').click()); await p.waitForTimeout(300); assert.ok(await p.evaluate(() => W.curName === 'm_espera')); await p.waitForFunction(() => W.curName === 'm_mapa', null, { timeout: 60000 }); ok('“treinar de novo” recomeça do zero');
    await p.close();
    p = await c.newPage(); p.on('pageerror', e => erros.push(e.message)); await p.addInitScript(() => { Object.defineProperty(window, 'indexedDB', { get() { throw new Error('sem armazenamento'); } }); }); await p.goto(url, { waitUntil: 'commit' });
    await p.waitForFunction(() => window.W && W.S && W.S.model, null, { timeout: 60000 }); ok('sem armazenamento, treina como antes');
    assert.deepStrictEqual(erros, []); console.log(`\n${n} passos conferidos no celular`);
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exit(1); });
