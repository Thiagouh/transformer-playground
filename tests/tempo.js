/* Linha do tempo da conta: pausar segura a cena, voltar e adiantar dão o mesmo quadro, as etapas vêm em ordem,
   teclado e leitor de tela alcançam tudo, e quem pede menos movimento recebe a conta pronta e ainda pode percorrê-la.
   node tests/tempo.js [nome…]      (precisa do playwright, como o visual.js) */
'use strict';
const path = require('path'), assert = require('assert'), { chromium } = require('playwright');
const url = 'file://' + path.join(__dirname, '..', 'index.html'), so = process.argv.slice(2), MODELOS = ['gpt', 'bert', 'original', 'mixtral', 'vit', 'swin', 'detr', 'sam', 'dit', 'whisper', 'clip', 'llava'].filter(x => !so.length || so.includes(x));
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), erros = []; let n = 0; const ok = t => { n++; console.log('  ✓ ' + t); };
  const abre = async o => { const p = await (await b.newContext({ viewport: { width: 1280, height: 720 }, ...o })).newPage(); p.on('pageerror', e => erros.push(e.message)); await p.goto(url, { waitUntil: 'commit' }); await p.waitForFunction(() => window.W && W.S && W.S.model && !document.querySelector('#wstart').disabled, null, { timeout: 100000 }); await p.click('#wmap'); return p; };
  const troca = async (p, id) => { if (id !== 'gpt') { await p.evaluate(i => W.usaModelo(i), id); await p.waitForFunction(() => W.curName === 'm_mapa', null, { timeout: 200000, polling: 100 }); } };
  // tudo que a cena mostra, resumido: posição, tamanho, brilho e números de cada peça, e o desenho das tabelas, que são pintadas em textura; o vaivém das tropas tem relógio próprio e fica de fora
  const cena = p => p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => { const L = []; const mini = document.createElement('canvas'), tinta = mini.getContext('2d', { willReadFrequently: true }), visto = new Map(); mini.width = mini.height = 64;
    const pintura = i => { if (!(i instanceof HTMLCanvasElement) || !i.width) return 0; if (!visto.has(i)) { tinta.clearRect(0, 0, 64, 64); tinta.drawImage(i, 0, 0, 64, 64); visto.set(i, tinta.getImageData(0, 0, 64, 64).data.reduce((x, y, k) => (x + y * (k % 97 + 1)) % 1e9, 0)); } return visto.get(i); };
    W.root.updateMatrixWorld(true); W.root.traverse(o => { let v = o.visible, q = o; while (q && v) { v = q.visible && !q.userData.ambiente; q = q.parent; } if (!v) return; const m = o.material; L.push([o.type, ...o.matrixWorld.elements.slice(12, 15), o.scale.x, m && !Array.isArray(m) ? m.opacity : 0, m && m.map ? pintura(m.map.image) : 0, m && m.userData && m.userData.uni && m.userData.uni.onda ? m.userData.uni.onda.value : 0, ...(o.isInstancedMesh ? [o.instanceMatrix, o.instanceColor].map(z => (z ? z.array.reduce((x, y, i) => x + y * (i % 97), 0) : 0)) : [])].map(x => (typeof x === 'number' ? +x.toFixed(2) : x)).join(' ')); }); r({ n: L.length, s: L.sort().join('|'), fase: document.querySelector('#tfase').innerText, t: W.tempo.t }); }))));
  const vai = async (p, f) => { await p.evaluate(f => { const e = document.querySelector('#tpos'); e.value = Math.round(f * 1000); e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, f); await p.waitForTimeout(250); };
  const abreCena = async (p, id, s, k) => { if (id === 'gpt' && s === 'mapa') await p.evaluate(k => { W.mapReturn = null; W.open('mapa'); W.mapState.go(k); }, k).then(() => p.waitForTimeout(900)); else await p.evaluate(([n, k]) => W.open(n, { step: k }), [(id === 'gpt' ? '' : 'm_') + s, k]); await p.waitForTimeout(500); return p.isVisible('#tempo'); };
  try {
    const p = await abre({});
    for (const id of MODELOS) {
      await troca(p, id); let vistas = 0;
      for (const [s, k] of id === 'gpt' ? [['mapa', 4], ['mapa', 7], ['camadas', 6], ['camadas', 8]] : [['mapa', 4], ['mapa', 5], ['camadas', 4], ['camadas', 6]]) {
        if (!await abreCena(p, id, s, k)) continue; vistas++;
        const onde = `${id}, ${s} ${k}`;
        await vai(p, 0.45); const a = await cena(p); await p.waitForTimeout(500); const a2 = await cena(p); assert.equal(a2.t, a.t, `${onde}: pausada, a conta não anda`); assert.equal(a2.s, a.s, `${onde}: pausada, a cena não muda`);
        await vai(p, 1); const f = await cena(p); assert.ok(/^Pronto/.test(f.fase), `${onde}: no fim diz que acabou (${f.fase})`); assert.notEqual(f.s, a.s, `${onde}: a cena não mudou entre o meio e o fim`);
        await vai(p, 0.45); const c = await cena(p); assert.equal(c.fase, a.fase, `${onde}: voltar mostra outra legenda`); assert.equal(c.s, a.s, `${onde}: voltar ao mesmo ponto dá outro quadro`);
        const nomes = []; for (const x of [0.02, 0.2, 0.4, 0.6, 0.8, 0.97]) { await vai(p, x); const z = await cena(p); assert.ok(z.fase.trim() && !/undefined|NaN|\[object/.test(z.fase), `${onde}: legenda ruim em ${x}: ${z.fase}`); nomes.push(z.fase); } assert.ok(new Set(nomes).size > 1, `${onde}: a legenda nunca muda`);
      }
      assert.ok(vistas, id + ': nenhuma conta com linha do tempo'); assert.deepEqual(erros, []); ok(`${id}: ${vistas} contas pausam, voltam e adiantam com o quadro certo`);
    }
    // botão, teclado e nomes lidos em voz alta
    const id = MODELOS[MODELOS.length - 1]; await abreCena(p, id, 'camadas', id === 'gpt' ? 6 : 4); await vai(p, 0.3);
    const nome = () => p.getAttribute('#tplay', 'aria-label'), t = () => p.evaluate(() => W.tempo.t);
    assert.equal(await nome(), 'Continuar a conta'); const t0 = await t(); await p.click('#tplay'); assert.equal(await nome(), 'Pausar a conta'); await p.waitForTimeout(400); assert.ok(await t() > t0); await p.click('#tplay'); const t1 = await t(); await p.waitForTimeout(300); assert.equal(await t(), t1); ok('o botão continua e pausa, e o nome lido muda junto');
    await p.focus('#tpos'); const passo = await p.evaluate(() => W.curStep()), v0 = +await p.inputValue('#tpos'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(300); assert.ok(+await p.inputValue('#tpos') > v0); assert.equal(await p.evaluate(() => W.curStep()), passo); assert.ok(await p.getAttribute('#tpos', 'aria-valuetext')); ok('com a barra focada, as setas andam na conta e não trocam de etapa');
    await p.evaluate(() => document.activeElement.blur()); await vai(p, 0.1); const x0 = +await p.inputValue('#tpos'); await p.keyboard.press('.'); await p.waitForTimeout(300); const x1 = +await p.inputValue('#tpos'); assert.ok(x1 > x0); await p.keyboard.press('.'); await p.waitForTimeout(300); const x2 = +await p.inputValue('#tpos'); await p.keyboard.press(','); await p.waitForTimeout(300); assert.ok(+await p.inputValue('#tpos') < x2); ok('ponto e vírgula do teclado pulam de etapa em etapa da conta');
    await p.context().close();
    const q = await abre({ reducedMotion: 'reduce' }); await troca(q, id); await abreCena(q, id, 'camadas', id === 'gpt' ? 6 : 4); assert.ok(/^Pronto/.test((await cena(q)).fase)); await vai(q, 0.4); const m = await cena(q); await q.waitForTimeout(400); assert.equal((await cena(q)).s, m.s); assert.ok(!/^Pronto/.test(m.fase)); ok('menos movimento: a conta já chega pronta, e a barra ainda mostra o meio dela');
    assert.deepEqual(erros, []); console.log(n + ' itens da linha do tempo conferidos');
  } catch (e) { console.error('  ✗ ' + e.message.slice(0, 900)); process.exitCode = 1; } finally { await b.close(); }
})();
