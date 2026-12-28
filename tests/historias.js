/* Histórias dos outros modelos, link direto para cada tela e comparação lado a lado, num navegador de verdade.
   node tests/historias.js [--celular] [links|nome do modelo…]      (precisa do playwright, como o visual.js; dá para dividir em processos) */
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert/strict'), { chromium } = require('playwright');
const root = path.join(__dirname, '..'), MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }, cel = process.argv.includes('--celular'), so = process.argv.slice(2).filter(a => !a.startsWith('--'));
const fotos = path.join(__dirname, 'telas'), TODOS = ['bert', 'original', 'mixtral', 'vit', 'swin', 'detr', 'sam', 'dit', 'whisper', 'clip', 'llava'], quais = TODOS.filter(m => !so.length || so.includes(m)); fs.mkdirSync(fotos, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), cx = await b.newContext({ viewport: cel ? { width: 390, height: 664 } : { width: 1440, height: 900 }, isMobile: cel, hasTouch: cel });
  await cx.route('http://app.test/**', r => { const f = path.join(root, new URL(r.request().url()).pathname.replace(/^\/$/, '/index.html')); return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: MIME[path.extname(f)] || 'application/octet-stream' }) : r.fulfill({ status: 404 }); });
  let n = 0; const errs = [], ok = m => { assert.deepEqual(errs, []); n++; console.log('  ✓ ' + m); };
  const abre = async h => { const p = await cx.newPage(); p.on('pageerror', e => errs.push(e.stack.slice(0, 400))); await p.goto('http://app.test/#' + h); return p; }, chega = (p, h) => p.waitForFunction(h => W.links.atual() === h, h, { timeout: 110000, polling: 100 });
  // texto em cima de texto, ou cortado pela borda do desenho
  const confere = (p, q) => p.evaluate(q => { const v = document.querySelector(q), S = v.getBoundingClientRect(), T = [...v.querySelectorAll('text')].map(t => [t.textContent, t.getBoundingClientRect()]).filter(t => t[1].width), r = []; T.forEach(([s, a], i) => { if (a.left < S.left - 2 || a.right > S.right + 2) r.push(`fora: ${s}`); T.slice(i + 1).forEach(([u, c]) => { if (Math.min(a.right, c.right) - Math.max(a.left, c.left) > 2 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 4) r.push(`${s} × ${u}`); }); }); return r; }, q);

  for (const id of quais) {
    const p = await abre(`${id}-historia-1`); await chega(p, `${id}-historia-1`); const passos = await p.locator('#schap button').count(); assert.ok(passos >= 5 && passos <= 7);
    await p.locator('#ssvg [role=button]').first().click(); await p.locator('#ssvg [role=button]').last().click(); // um palpite, depois outra entrada: nada pode quebrar
    for (let k = 1; k <= passos; k++) { await p.waitForTimeout(150); assert.deepEqual(await confere(p, '#ssvg'), [], `${id}, passo ${k}`); assert.ok((await p.textContent('#stext')).length > 20); await p.screenshot({ path: path.join(fotos, `historia_${id}_${k}${cel ? '_cel' : ''}.jpg`), type: 'jpeg' }); if (k < passos) await p.click('#snext2'); }
    await chega(p, `${id}-historia-${passos}`); await p.waitForFunction(h => location.hash === h, `#${id}-historia-${passos}`); // a barra de endereço acompanha
    await p.locator('.sexplore [data-go=lab]').click(); await p.waitForFunction(() => W.curName === 'm_lab'); await p.click('#labback'); await p.waitForFunction(() => W.curName === 'm_historia'); assert.equal(await p.evaluate(() => W.curStep()), passos - 1);
    // cada parada do mapa e cada camada tem um endereço só dela, que volta para ela
    const L = await p.evaluate(id => ['mapa', 'camadas'].flatMap(s => W.paradas(s).filter(Boolean).map(q => `${id}-${s}-${q}`)), id); assert.equal(new Set(L).size, L.length, 'nome de parada repetido');
    for (const h of [L[2], L[L.length - 1], `${id}-espaco-2`, `${id}-treino-1`]) { await p.evaluate(h => W.rota(h), h); assert.equal(await p.evaluate(() => W.links.atual()), h); }
    await p.close(); ok(`${id}: ${passos} passos sem texto por cima de texto, voltar no passo certo, ${L.length} endereços`);
  }
  if (!so.length || so.includes('links')) {
    const p = await abre('gpt-mapa-bloco-1-atencao'); await chega(p, 'gpt-mapa-bloco-1-atencao'); ok('link para uma parada do mapa do GPT, na primeira visita');
    for (const h of ['gpt-lab-lente', 'gpt-duvidas-qkv', 'gpt-camada-bloco-1-norm-1', 'gpt-historia-3', 'gpt-treino-2', 'gpt-mapa', 'comparar-vit-swin']) { await p.evaluate(h => { location.hash = h; }, h); await chega(p, h); } ok('trocar o endereço à mão troca a tela');
    const antes = await p.evaluate(() => W.links.atual()); await p.evaluate(() => { location.hash = 'nada-disso'; }); await p.waitForTimeout(400); assert.equal(await p.evaluate(() => W.links.atual()), antes); ok('endereço que não existe não quebra nada');
    // comparação: toda peça abre, e os dois botões levam a uma parada que existe
    const P = await p.evaluate(() => Object.entries(W.pares).map(([k, v]) => [k, v.L.length])); for (const [k, m] of P) { await p.evaluate(k => W.rota('comparar-' + k), k); for (let i = 0; i < m; i++) { await p.locator('#labsvg [role=button]').nth(cel ? i + 2 : i).click(); assert.deepEqual(await confere(p, '#labsvg'), [], `${k}, peça ${i + 1}`); } await p.screenshot({ path: path.join(fotos, `comparar_${k}${cel ? '_cel' : ''}.jpg`), type: 'jpeg' }); } ok(`${P.length} comparações, todas as peças`);
    const rotas = await p.evaluate(() => [...new Set(Object.values(W.pares).flatMap(v => v.L.flatMap(r => [r[6], r[7]])))].sort()); for (const h of rotas) { await p.evaluate(h => W.rota(h, { name: 'comparar', opts: { tab: 'gpt-bert' } }), h); await chega(p, h); } ok(`${rotas.length} portas da comparação para os modelos`);
    await p.click('#back'); await p.waitForFunction(() => W.curName === 'comparar'); ok('voltar leva de novo à comparação');
    if (!cel) { await cx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://app.test' }).catch(() => {}); await p.click('#bmore'); await p.click('#blink'); await p.waitForTimeout(200); assert.match(await p.textContent('#blink'), /copiado|barra do navegador/); ok('copiar o link'); }
    await p.close();
  }
  await b.close(); console.log(`${n} provas`);
})().catch(e => { console.error('  ✗', e.message); process.exit(1); });
