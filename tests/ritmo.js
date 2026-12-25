/* Teste do ritmo da interface, com o relógio de verdade: o texto chega legível, clique rápido não enfileira animação,
   trocar de palavra não pisca o texto, e quem pede menos movimento não vê nada andar. Regras 5, 7, 8 e 9 do DESIGN.md.
   node tests/ritmo.js */
'use strict';
const path = require('path'), assert = require('assert'), { chromium } = require('playwright');
const url = 'file://' + path.join(__dirname, '..', 'index.html');
(async () => {
  const b = await chromium.launch(), erros = []; let n = 0; const ok = t => { n++; console.log('  ✓ ' + t); };
  const abre = async o => { const p = await (await b.newContext(Object.assign({ viewport: { width: 1440, height: 900 } }, o))).newPage(); p.on('pageerror', e => erros.push(e.message)); await p.goto(url, { waitUntil: 'commit' }); await p.waitForFunction(() => window.W && W.S && W.S.model && !document.querySelector('#wstart').disabled, null, { timeout: 60000 }); await p.evaluate(() => { document.querySelector('#wmap').click(); window.__chega = () => document.getAnimations().filter(a => a.id === 'chega'); }); return p; };
  const chega = p => p.evaluate(() => __chega().map(a => ({ id: a.effect.target.id, de: a.effect.getKeyframes()[0], fim: a.effect.getComputedTiming().endTime })));
  try {
    let p = await abre(); await p.waitForTimeout(400);
    await p.evaluate(() => W.secao('camadas')); await p.waitForTimeout(700); await p.evaluate(() => W.H.stepTo(2));
    let a = await chega(p); assert.ok(a.length >= 2 && a.every(x => +x.de.opacity >= 0.35 && x.fim <= 450)); assert.strictEqual(a[0].id, 'nk'); ok(`passo novo: ${a.length} partes, em ordem, em até ${Math.max(...a.map(x => x.fim))} ms`);
    await p.evaluate(() => { for (let k = 3; k < 9; k++) W.H.stepTo(k); }); a = await chega(p); assert.strictEqual(new Set(a.map(x => x.id)).size, a.length); ok('seis passos seguidos: uma animação por parte, nenhuma na fila');
    await p.waitForTimeout(700); assert.deepStrictEqual(await chega(p), []); assert.strictEqual(await p.evaluate(() => getComputedStyle(document.querySelector('#ntxt')).opacity), '1'); ok('no fim, o texto está parado e inteiro');
    await p.evaluate(() => { const c = [...document.querySelectorAll('#chips .chip:not(.on)')][0]; if (c) c.click(); }); assert.deepStrictEqual(await chega(p), []); ok('trocar de palavra não repete a entrada');
    assert.deepStrictEqual(await p.evaluate(() => { const v = s => document.querySelector(s).getClientRects().length > 0, r = [v('.nkt'), v('#dtitle')]; W.toggleExplain(); r.push(v('.nkt'), v('#dtitle')); W.toggleExplain(); return r; }), [true, false, false, true]); ok('o nome da parada aparece uma vez: no quadro ou, com ele escondido, na barra');
    await p.evaluate(() => W.secao('lab')); await p.waitForTimeout(30); assert.ok(await p.evaluate(() => +getComputedStyle(document.querySelector('#labpage')).opacity < 1)); await p.waitForTimeout(400); assert.ok(await p.evaluate(() => getComputedStyle(document.querySelector('#labpage')).opacity === '1')); ok('o Laboratório aparece por cima da cena e fica inteiro');
    p = await abre({ reducedMotion: 'reduce' }); await p.evaluate(() => W.secao('camadas')); await p.waitForTimeout(500); await p.evaluate(() => W.H.stepTo(2)); a = await chega(p); assert.ok(a.length && a.every(x => !x.de.transform || x.de.transform === 'none')); ok('com menos movimento, só a opacidade muda');
    assert.deepStrictEqual(erros, []); console.log(`\n${n} regras de ritmo conferidas`);
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exit(1); });
