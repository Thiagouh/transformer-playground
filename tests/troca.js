/* Troca de modelo com cliques e relógio de verdade (o visual.js controla o relógio e não pega defeito de ordem):
   cada modelo abre o próprio mapa, mesmo escolhido antes de o GPT acabar de treinar, e nenhum mapa fica com plataforma vazia ao se afastar.
   node tests/troca.js              (tudo)
   node tests/troca.js cedo vit     (partes: cedo, cenas, ou nomes de modelos; dá para rodar em processos separados)      (precisa do playwright, como o visual.js) */
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert/strict'), { chromium } = require('playwright');
const root = path.join(__dirname, '..'), MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }, so = process.argv.slice(2), TODOS = ['bert', 'original', 'mixtral', 'vit', 'swin', 'detr', 'sam', 'dit', 'whisper', 'clip', 'llava'];
const fotos = path.join(__dirname, 'telas'); fs.mkdirSync(fotos, { recursive: true });
async function abrir(b) {
  const p = await (await b.newContext({ viewport: { width: 1440, height: 800 } })).newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.stack.slice(0, 400)));
  await p.route('http://app.test/**', r => { const f = path.join(root, new URL(r.request().url()).pathname.replace(/^\/$/, '/index.html')); return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: MIME[path.extname(f)] || 'application/octet-stream' }) : r.fulfill({ status: 404 }); });
  await p.goto('http://app.test/'); return p;
}
const cena = (p, nome) => p.waitForFunction(n => W.curName === n, nome, { timeout: 100000, polling: 100 }), gptPronto = p => p.waitForFunction(() => !document.querySelector('#wstart').disabled, null, { timeout: 100000, polling: 100 });
const escolhe = async (p, id) => { await p.click('#bqual'); await p.click(`#qlista [data-id=${id}]`); };
// quantas plataformas do mapa têm peças em cima, e quantas existem
const plataformas = p => p.evaluate(() => { const n = W.MODELOS[W.modelo].mapa, L = []; W.root.traverse(o => { if (o.type === 'Group' && o.children.some(c => c.userData.placa && c.userData.placa.d === 4.2)) L.push(o.children.some(c => c.type === 'Group' && c.scale.x > 0.99 && c.children.length)); }); return { com: L.filter(Boolean).length, total: L.length, tem: !!n }; });
let n = 0; const ok = m => { n++; console.log('  ✓ ' + m); };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  if (!so.length || so.includes('cedo')) {
    const p = await abrir(b); await p.waitForTimeout(500); assert.ok(await p.evaluate(() => !W.S.model), 'o GPT treinou rápido demais para este teste');
    await p.click('#wtipos [data-id=vit]'); await gptPronto(p); await cena(p, 'm_mapa'); await p.waitForTimeout(2500);
    assert.deepEqual(await p.evaluate(() => [W.modelo, W.curName]), ['vit', 'm_mapa']); assert.ok(await p.isHidden('#insetbox')); ok('ViT escolhido antes de o GPT terminar: fica no mapa do ViT');
    await p.evaluate(async () => { const { tr, model } = W.S; W.S.tr = W.S.model = null; for (const s of ['m_mapa', 'm_camadas', 'm_espaco', 'm_treino', 'm_lab', 'm_avancado', 'm_mapa']) { W.open(s, {}); await new Promise(r => setTimeout(r, 300)); } W.S.tr = tr; W.S.model = model; }); assert.deepEqual(p.errs, []); ok('as seções do ViT abrem mesmo sem o GPT pronto');
    await escolhe(p, 'gpt'); await cena(p, 'mapa'); ok('e dá para voltar ao GPT'); assert.deepEqual(p.errs, []);
    const q = await abrir(b); await q.waitForTimeout(400); await q.click('#wtipos [data-id=clip]'); await q.waitForTimeout(300); assert.ok(await q.evaluate(() => !W.S.model)); await escolhe(q, 'gpt');
    assert.ok(await q.isHidden('#mespera')); assert.ok(await q.isVisible('#welcome')); await cena(q, 'mapa'); await q.waitForFunction(() => !document.body.classList.contains('welcome'), null, { timeout: 60000 }); assert.equal(await q.evaluate(() => W.modelo), 'gpt'); assert.deepEqual(q.errs, []); ok('GPT escolhido antes da hora: espera e abre sozinho');
  }
  if (!so.length || so.includes('cenas')) { // montar a cena com cliques: a figura anda, some e volta, e as outras seções continuam abrindo
    const p = await abrir(b); await gptPronto(p); await p.click('#wmap'); await p.waitForTimeout(800);
    for (const id of ['vit', 'swin', 'detr']) {
      await escolhe(p, id); await cena(p, 'm_mapa'); await p.evaluate(() => W.open('m_lab', {})); await p.waitForTimeout(900); const obj = () => p.evaluate(() => JSON.stringify(W.mctx().S.g.foto)), antes = await obj();
      await p.locator('[aria-label="linha 2, coluna 2"]').first().click(); await p.waitForTimeout(400); const meio = await obj(); assert.notEqual(meio, antes, id + ': o clique não mudou a cena');
      if (id !== 'detr') { await p.getByLabel('lugar').selectOption({ label: 'espaço' }); await p.waitForTimeout(300); assert.equal(JSON.parse(await obj()).f, 'espaco'); }
      await p.getByRole('button', { name: id === 'detr' ? 'limpar' : 'só o lugar' }).click(); await p.waitForTimeout(300); assert.equal(JSON.parse(await obj()).obj.length, 0);
      for (const s of ['m_mapa', 'm_camadas', 'm_espaco', 'm_lab']) { await p.evaluate(s => W.open(s, {}), s); await p.waitForTimeout(500); }
      assert.deepEqual(p.errs, []); await p.locator('[aria-label="linha 6, coluna 6"]').first().click(); await p.waitForTimeout(300); assert.equal(JSON.parse(await obj()).obj.length, 1); await p.evaluate(() => W.open('m_mapa', {})); await p.waitForTimeout(500); assert.deepEqual(p.errs, []); ok(`${id}: montar a cena com cliques, tirar tudo e pôr de volta`);
    }
  }
  const L = TODOS.filter(id => !so.length || so.includes(id));
  if (L.length) {
    const p = await abrir(b); await gptPronto(p); await p.click('#wmap'); await p.waitForTimeout(1500);
    for (const id of L) {
      await escolhe(p, id); await cena(p, 'm_mapa'); await p.waitForTimeout(2600); assert.equal(await p.evaluate(() => W.modelo), id); let a = await plataformas(p); assert.ok(a.total > 5 && a.com === a.total, `${id}: ${JSON.stringify(a)}`);
      await p.evaluate(() => W.H.stepTo(4)); await p.waitForTimeout(2600); a = await plataformas(p); const antes = a.com;
      assert.ok(await p.isVisible('#ntodos')); await p.screenshot({ path: path.join(fotos, `perto_${id}.jpg`), type: 'jpeg' });
      // o “entrar” em cima da parada leva para Camadas, e a seta de voltar traz de volta
      const e = await p.evaluate(() => { const b = W.pickables.find(o => /^entrar na camada/.test(o.userData.tip)), v = b.getWorldPosition(new THREE.Vector3()).project(W.activeCam()); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; });
      await p.mouse.click(e.x, e.y); await cena(p, 'm_camadas'); await p.evaluate(() => W.back()); await cena(p, 'm_mapa'); await p.waitForTimeout(2200);
      await p.mouse.move(900, 400); for (let i = 0; i < 14; i++) { await p.mouse.wheel(0, 120); await p.waitForTimeout(40); } await p.waitForTimeout(1800);
      a = await plataformas(p); assert.equal(a.com, a.total, `${id}: ao se afastar, ${a.com} de ${a.total} plataformas com peças`); await p.screenshot({ path: path.join(fotos, `troca_${id}.jpg`), type: 'jpeg' });
      assert.deepEqual(p.errs, []); ok(`${id}: mapa próprio; de perto ${antes} de ${a.total} plataformas, de longe todas`);
    }
  }
  await b.close(); console.log(`${n} trocas conferidas`);
})().catch(e => { console.error('  ✗', e.message); process.exit(1); });
