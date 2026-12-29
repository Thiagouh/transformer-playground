/* Voltar e avançar do navegador percorrem as páginas do site, cada página tem título próprio, e as seções cabem num botão só em tela estreita.
   node tests/navegacao.js [--celular]      (precisa do playwright, como o visual.js) */
'use strict';
const path = require('path'), assert = require('assert/strict'), { URL_SITE, chrome, serve, pronto, pastaDeFotos } = require('./navegador.js');
const cel = process.argv.includes('--celular'), fotos = pastaDeFotos();
(async () => {
  const b = await chrome(), errs = []; let n = 0; const ok = m => { assert.deepEqual(errs, []); n++; console.log('  ✓ ' + m); };
  const cx = await b.newContext({ viewport: cel ? { width: 390, height: 664 } : { width: 1440, height: 800 }, isMobile: cel, hasTouch: cel }); await serve(cx);
  const nova = async h => { const p = await cx.newPage(); p.on('pageerror', e => errs.push(e.stack.slice(0, 400))); await p.goto(URL_SITE + (h ? '#' + h : '')); return p; };
  const p = await nova(), em = (h, q = p) => q.waitForFunction(h => location.hash.slice(1) === h && W.links.atual() === h, h, { timeout: 100000, polling: 50 }).catch(async () => assert.fail(`esperava ${h}, está em ${await q.evaluate(() => location.hash + ' / ' + W.links.atual())}`));
  const vai = async s => { if (await p.isVisible('#bsec')) { await p.click('#bsec'); await p.click(`#topnav [data-nav=${s}]`); assert.equal(await p.getAttribute('#bsec', 'aria-expanded'), 'false'); } else await p.click(`#topnav [data-nav=${s}]`); };
  const volta = () => p.evaluate(() => history.back()), adiante = () => p.evaluate(() => history.forward()), tam = () => p.evaluate(() => history.length);
  await pronto(p); assert.equal(await p.title(), 'Transformer 3D');

  await p.evaluate(() => document.querySelector('.wmodes [data-go=mapa]').click()); await p.waitForFunction(() => W.links.atual().startsWith('gpt-mapa') && location.hash.length > 1); assert.equal(await p.title(), 'Mapa · GPT · Transformer 3D');
  await p.waitForTimeout(1500); await p.evaluate(() => W.mapState.go(3)); const parada = await p.evaluate(() => W.links.atual()); await em(parada); const t0 = await tam();
  await p.evaluate(() => W.mapState.go(4)); await p.waitForTimeout(500); await p.evaluate(() => W.mapState.go(3)); await em(parada); assert.equal(await tam(), t0); ok('andar pelas paradas não enche o histórico');
  await vai('lab'); await em('gpt-lab-tokens'); assert.equal(await p.title(), 'Laboratório · GPT · Transformer 3D'); await p.locator('#labtabs button').nth(2).click(); await em('gpt-lab-lente'); assert.equal(await tam(), t0 + 1);
  await vai('faq'); await em('gpt-duvidas-qkv'); assert.equal(await p.title(), 'Dúvidas · GPT · Transformer 3D'); ok('cada página tem o seu título');
  await volta(); await em('gpt-lab-lente'); assert.equal(await p.getAttribute('#labback', 'aria-label'), 'Voltar ao mapa'); await volta(); await em(parada); ok('voltar do navegador: Dúvidas → Laboratório (mesma aba) → mapa (mesma parada)');
  await adiante(); await em('gpt-lab-lente'); await volta(); await em(parada); ok('avançar também');
  await vai('avancado'); await p.waitForFunction(() => /^#gpt-avancado/.test(location.hash)); await p.click('#labback'); await em(parada); await volta(); await p.waitForFunction(() => W.curName === 'avancado'); await volta(); await em(parada); ok('o botão de voltar do site e o do navegador convivem');
  await p.click('#bqual'); await p.click('#qlista [data-id=vit]'); await p.waitForFunction(() => W.curName === 'm_mapa', null, { timeout: 100000 }); await em('vit-mapa'); assert.equal(await p.title(), 'Mapa · ViT · Transformer 3D'); await vai('camadas'); await p.waitForFunction(() => /^#vit-camadas/.test(location.hash));
  await volta(); await em('vit-mapa'); await volta(); await em(parada); assert.equal(await p.evaluate(() => W.modelo), 'gpt'); ok('voltar atravessa a troca de modelo');
  for (let i = 0; i < 12 && !(await p.isVisible('#welcome')); i++) { const h = p.url(); await volta(); await p.waitForFunction(h => location.href !== h, h); if (!(await p.evaluate(() => location.hash))) break; } await p.waitForSelector('#welcome', { state: 'visible', timeout: 5000 }); assert.equal(await p.title(), 'Transformer 3D'); assert.equal(await p.evaluate(() => W.links.atual()), ''); ok('e chega à tela inicial sem sair do site');

  if (cel) {
    await p.evaluate(() => W.rota('gpt-treino-1')); await p.waitForTimeout(500); assert.equal(await p.textContent('#bsec b'), 'Treino'); await p.click('#bsec'); assert.equal(await p.locator('#topnav [data-nav]:visible').count(), 7);
    assert.equal(await p.evaluate(() => document.activeElement.dataset.nav), 'treino'); const fora = await p.locator('#topnav').evaluate(e => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth || r.bottom > innerHeight; }); assert.equal(fora, false);
    await p.waitForTimeout(300); await p.screenshot({ path: path.join(fotos, 'navegacao_secoes_cel.jpg'), type: 'jpeg' }); await p.keyboard.press('Escape'); assert.ok(await p.isHidden('#topnav')); assert.equal(await p.evaluate(() => W.curName), 'treino');
    await p.click('#bsec'); await p.click('#bqual'); assert.ok(await p.isHidden('#topnav')); assert.ok(await p.isVisible('#qpanel')); await p.click('#qclose'); await p.click('#bmore'); assert.ok(await p.isVisible('#bintro')); ok('o botão diz a seção, abre as sete, fecha com Esc e não fica aberto junto com outro painel; a história está no menu ⋯');
  }
  const q = await nova('gpt-camada-bloco-1-atencao'); await em('gpt-camada-bloco-1-atencao', q); assert.equal(await q.evaluate(() => document.querySelector('#topnav [aria-current]').dataset.nav), 'mapa'); assert.equal(await q.title(), 'Camada · GPT · Transformer 3D'); ok('quem chega por link sabe em que seção está');
  await b.close(); console.log(`${n} provas`);
})().catch(e => { console.error('  ✗', e.message); process.exit(1); });
