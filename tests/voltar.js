/* Voltar leva ao lugar de onde a pessoa veio, com cliques de verdade: mapa (na mesma estação), outra seção (na mesma aba), história e tela inicial.
   node tests/voltar.js [--celular]      (precisa do playwright, como o visual.js) */
'use strict';
const path = require('path'), assert = require('assert/strict'), { URL_SITE, OUTROS, chrome, serve, pronto, pastaDeFotos } = require('./navegador.js');
const cel = process.argv.includes('--celular');
const fotos = pastaDeFotos();
(async () => {
  const b = await chrome();
  const p = await (await b.newContext({ viewport: cel ? { width: 390, height: 844 } : { width: 1440, height: 800 }, isMobile: cel, hasTouch: cel })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.stack.slice(0, 400)));
  await serve(p);
  await p.goto(URL_SITE); await pronto(p);
  const cena = n => p.waitForFunction(n => W.curName === n, n, { timeout: 100000, polling: 50 }), nav = s => p.evaluate(s => document.querySelector(`#topnav [data-nav=${s}]`).click(), s); // no celular a seção abre pelo menu, que clica neste mesmo botão
  const aba = () => p.evaluate(() => W.curOpts.tab), rotulo = id => p.getAttribute(id, 'aria-label'), foto = n => p.screenshot({ path: path.join(fotos, `voltar_${n}${cel ? '_cel' : ''}.jpg`), type: 'jpeg' });
  let n = 0; const ok = m => { assert.deepEqual(errs, []); n++; console.log('  ✓ ' + m); };

  await p.click('.wmodes [data-go=lab]'); await cena('lab'); assert.equal(await rotulo('#labback'), 'Voltar ao início'); await p.click('#labback'); assert.ok(await p.isVisible('#welcome')); ok('tela inicial → Laboratório → tela inicial');
  await p.click('#wmap'); await cena('mapa'); await p.waitForTimeout(1200); await p.evaluate(() => { for (let i = 0; i < 4; i++) document.querySelector('#next').click(); }); await p.waitForTimeout(300);
  const est = await p.evaluate(() => W.mapState.cur); assert.ok(est > 0);
  for (const x of [0, 1]) { // com e sem o painel de explicação: o botão não encosta em nada, e no computador diz o destino
    if (x) await p.evaluate(() => W.toggleExplain()); await p.waitForTimeout(500);
    const q = await p.evaluate(() => { const R = e => e.getBoundingClientRect(), b = document.querySelector('#back'), A = R(b); return { t: b.innerText.replace(/\s+/g, ' ').trim(), em: [...document.querySelectorAll('#home,#bqual,#dtitle,#rail,#faqref,#chips button,#narr')].filter(e => { const B = R(e); return B.width && A.left < B.right && A.right > B.left && A.top < B.bottom && A.bottom > B.top; }).map(e => e.id || e.className) }; });
    assert.deepEqual(q.em, []); assert.equal(q.t, cel ? '←' : '← voltar à visão geral');
  } await p.evaluate(() => W.toggleExplain()); ok('botão de voltar: livre, com o destino escrito');
  for (const [s, id] of [['lab', '#labback'], ['avancado', '#labback'], ['treino', '#back'], ['espaco', '#back'], ['camadas', '#back'], ['faq', '#fback']]) {
    await nav(s); await cena(s); assert.equal(await rotulo(id), 'Voltar ao mapa'); await p.waitForTimeout(300); if (/lab|ava/.test(s)) await foto(s); await p.click(id); await cena('mapa'); assert.equal(await p.evaluate(() => W.mapState.cur), est, s);
  } ok('mapa → cada seção → mapa, na mesma estação');
  await nav('lab'); await cena('lab'); await p.locator('#labtabs button').nth(2).click(); const t = await aba(); await nav('avancado'); await cena('avancado'); assert.equal(await rotulo('#labback'), 'Voltar ao laboratório'); await foto('do_lab');
  await p.click('#labback'); await cena('lab'); assert.equal(await aba(), t); await p.click('#labback'); await cena('mapa'); ok('Laboratório → Avançado → Laboratório (mesma aba) → mapa');
  await nav('treino'); await cena('treino'); await nav('treino'); await p.click('#back'); await cena('mapa'); await nav('faq'); await nav('faq'); await p.click('#fback'); await cena('mapa'); ok('clicar duas vezes na mesma seção não prende o voltar');
  await nav('faq'); await p.locator('#fqlist [data-id=encdec]').click(); await p.locator('.fgo').click(); await cena('avancado'); await p.click('#labback'); await cena('faq'); assert.equal(await p.evaluate(() => W.curOpts.q), 'encdec'); ok('Dúvidas → Avançado → a mesma dúvida');
  await p.evaluate(() => { W.hist = []; W.open('intro', { step: 8 }); }); const passo = await p.evaluate(() => W.curStep()); await p.locator('.sexplore [data-go=lab]').click(); await cena('lab'); await p.click('#labback'); await cena('intro'); assert.equal(await p.evaluate(() => W.curStep()), passo); ok('história → Laboratório → o mesmo passo');
  for (const id of OUTROS) {
    await p.click('#bqual'); await p.click(`#qlista [data-id=${id}]`); await cena('m_mapa'); await p.waitForTimeout(500); assert.ok(await p.isHidden('#back')); await p.evaluate(() => W.H.stepTo(3));
    for (const s of ['lab', 'avancado']) { await nav(s); await cena('m_' + s); await p.locator('#labtabs button').last().click(); assert.equal(await rotulo('#labback'), 'Voltar ao mapa'); await p.waitForTimeout(200); await foto(`${id}_${s}`); await p.click('#labback'); await cena('m_mapa'); assert.equal(await p.evaluate(() => W.curStep()), 3); }
    await nav('treino'); await cena('m_treino'); await nav('lab'); await cena('m_lab'); await p.click('#labback'); await cena('m_treino'); await p.click('#back'); await cena('m_mapa'); ok(`${id}: mapa → Laboratório e Avançado → mesma parada; Treino → Laboratório → Treino`);
  }
  await b.close(); console.log(`${n} caminhos de volta conferidos`);
})().catch(e => { console.error('  ✗', e.message); process.exit(1); });
