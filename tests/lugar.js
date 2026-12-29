/* O mesmo lugar no Mapa, em Camadas e no Espaço: toda camada tem a parada do seu bloco, a barra do alto leva de uma à outra e volta, e o quadrinho mostra o retrato certo sem cobrir nada.
   node tests/lugar.js [vit gpt …] [--celular]      (precisa do playwright, como o visual.js) */
'use strict';
const path = require('path'), assert = require('assert/strict'), { URL_SITE, OUTROS, chrome, serve, pastaDeFotos } = require('./navegador.js');
const cel = process.argv.includes('--celular'), pedidos = process.argv.slice(2).filter(a => !a.startsWith('--')), fotos = pastaDeFotos();
// camadas que não são um lugar do mapa, de propósito: o casamento do DETR só existe no treino
const SEM_PARADA = { detr: ['casa'] };
(async () => {
  const b = await chrome();
  for (const id of pedidos.length ? pedidos : ['gpt', ...OUTROS]) {
    const p = await (await b.newContext({ viewport: cel ? { width: 390, height: 844 } : { width: 1440, height: 800 }, isMobile: cel, hasTouch: cel })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.stack.slice(0, 400))); p.on('console', m => { if (m.type() === 'error' && !/Failed to load|ERR_/.test(m.text())) errs.push(m.text().slice(0, 400)); });
    await serve(p); await p.goto(`${URL_SITE}#${id}-mapa`); const o = id === 'gpt' ? '' : 'm_', cena = n => p.waitForFunction(n => W.curName === n, o + n, { timeout: 200000, polling: 50 }); await cena('mapa'); await p.waitForTimeout(300);
    const nav = async s => { await p.evaluate(s => document.querySelector(`#topnav [data-nav=${s}]`).click(), s); await cena(s); return p.evaluate(() => W.lugar.aqui()); };
    const vai = h => p.evaluate(h => { W.hist = []; W.rota(h); }, h);
    // 1. a ligação: bloco por bloco, em todas as camadas
    const D = await p.evaluate(() => { const { P, C, S, e } = W.lugar.listas(), n = r => (/(?:bloco|decoder) (\d)/i.exec(r || '') || [])[1] || ''; return { P: P.map(q => [q.id, n(q.reg)]), C: C.map(q => [q.id, n(q.reg)]), e, S: S.map(s => s.nome) }; });
    D.C.forEach(([c, n], i) => { const q = D.P[D.e.par[i]]; if ((SEM_PARADA[id] || []).includes(c)) { assert.equal(q, undefined, c); return; } assert.ok(q, `${id}: a camada ${c} ficou sem parada`); assert.ok(!n || !q[1] || n === q[1], `${id}: ${c} caiu em outro bloco (${q[0]})`); });
    D.e.passos.forEach((s, k) => { if (s) assert.ok(s.par >= 0 && s.cam >= 0, `${id}: passo ${D.S[k]}`); });
    // 2. da camada para o mapa e de volta, com os botões da barra. A camada do meio do modelo não é a que a parada abre: tem de voltar para ela
    const meio = D.C.findIndex((c, i) => i > D.C.length / 3 && D.e.par[i] >= 0 && D.e.cap[D.e.par[i]] !== i && D.e.esp[i] >= 0);
    await p.evaluate(i => { W.hist = []; if (W.outro()) W.abreEm('camadas', { step: i }); else { const c = W.lugar.listas().C[i]; W.open('camadas', { step: c.k, layer: c.l }); } }, meio); assert.equal((await p.evaluate(() => W.lugar.aqui())).i, meio);
    assert.equal((await nav('mapa')).i, D.e.par[meio], `${id}: Camadas → Mapa`); assert.equal((await nav('camadas')).i, meio, `${id}: Mapa → a mesma camada`);
    assert.equal((await nav('espaco')).i, D.e.esp[meio], `${id}: Camadas → Espaço`); assert.equal((await nav('mapa')).i, D.e.par[meio], `${id}: Espaço → Mapa`);
    // 3. de uma parada ampliada para o começo da camada dela
    const k = D.e.par[meio]; await p.evaluate(k => { if (W.outro()) { W.H.stepTo(0); W.H.stepTo(k + 1); } else W.mapState.go(k); }, k === 1 ? 2 : k - 1); await p.waitForTimeout(100); const par = (await p.evaluate(() => W.lugar.aqui())).i; assert.equal((await nav('camadas')).i, D.e.cap[par], `${id}: parada → a camada que ela abre`);
    // 4. o quadrinho: desenhado, sem cobrir painel nem conta, parado enquanto a parada é a mesma
    for (const s of ['camadas', 'espaco']) {
      if (s === 'espaco') await nav('espaco'); await p.waitForFunction(() => { const D = W.lugar.listas(), a = W.lugar.aqui(); return a.par < 0 || D.fotos.has(String(a.par)); }, null, { timeout: 20000, polling: 100 }).catch(() => { throw new Error(`${id} ${s}: o retrato não saiu`); }); await p.waitForTimeout(700);
      const q = await p.evaluate(() => { const r = e => { const x = document.querySelector(e); if (!x || x.hidden) return null; const b = x.getBoundingClientRect(); return b.width > 2 && b.height > 2 ? [b.left, b.top, b.right, b.bottom] : null; }, cv = document.querySelector('#lugar canvas'), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, cores = new Set(); for (let i = 0; i < d.length; i += 64) cores.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4));
        return { eu: r('#lugar'), outros: ['#narr', '#rail', '#chips', '#topbar', '#faqref', '.hud.bc.dive-only .nav'].map(e => [e, r(e)]), cores: cores.size, corta: [...document.querySelectorAll('#lugar button')].filter(b => !b.hidden && b.scrollHeight > b.clientHeight + 1).map(b => b.textContent), fora: document.documentElement.scrollWidth > innerWidth }; });
      await p.screenshot({ path: path.join(fotos, `lugar_${id}_${s}${cel ? '_cel' : ''}.jpg`), type: 'jpeg' });
      assert.ok(q.eu, `${id} ${s}: sem quadrinho`); assert.ok(q.cores > 6, `${id} ${s}: retrato vazio (${q.cores} cores)`); assert.deepEqual(q.corta, [], `${id} ${s}: texto cortado`); assert.ok(!q.fora);
      q.outros.forEach(([n, r]) => { if (r) assert.ok(r[0] >= q.eu[2] || r[2] <= q.eu[0] || r[1] >= q.eu[3] || r[3] <= q.eu[1], `${id} ${s}: o quadrinho cobre ${n}`); });
    }
    assert.deepEqual(errs, []); console.log(`  ✓ ${id}: ${D.C.length} camadas, ${D.P.length} paradas, ${D.S.length} passos do Espaço`); await p.close();
  }
  await b.close();
})().catch(e => { console.error('  ✗', e.message); process.exit(1); });
