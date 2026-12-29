/* O botão ⌖: depois de mover a câmera à mão, ele devolve a cena ao quadro em que ela abriu. Em 2D e em 3D, com o mouse de verdade.
   node tests/enquadrar.js [--celular] [nome…]      (precisa do playwright, como o visual.js) */
'use strict';
const path = require('path'), { URL_SITE, OUTROS, chrome, serve, pronto, pastaDeFotos } = require('./navegador.js');
const cel = process.argv.includes('--celular'), so = process.argv.slice(2).filter(a => a[0] !== '-'), fotos = pastaDeFotos();
(async () => {
  const b = await chrome(), p = await (await b.newContext({ viewport: cel ? { width: 390, height: 844 } : { width: 1440, height: 800 }, isMobile: cel, hasTouch: cel })).newPage(), erros = [];
  p.on('pageerror', e => erros.push(e.message)); await serve(p); await p.goto(URL_SITE); await pronto(p);
  // espera a câmera parar e diz onde ela está
  const parada = () => p.evaluate(async () => { const f = () => { const C = W.C; return [C.t.x, C.t.y, C.t.z, C.r, C.th, C.ph]; }; let a = f(), n = 0; const t = performance.now(); while (n < 12 && performance.now() - t < 15000) { await new Promise(r => setTimeout(r, 60)); const q = f(); n = q.every((v, i) => Math.abs(v - a[i]) < 1e-4) ? n + 1 : 0; a = q; } return a; });
  const longe = (a, c) => Math.max(Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]) / a[3], Math.abs(c[3] / a[3] - 1), Math.abs(a[4] - c[4]), Math.abs(a[5] - c[5]));
  let n = 0;
  const confere = async nome => {
    const antes = await parada(), [x, y] = cel ? [200, 250] : [900, 330];
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 120, y + 50, { steps: 4 }); await p.mouse.up(); await p.mouse.wheel(0, 300);
    const mexida = await parada(), bt = p.locator('.recenter:visible');
    if (longe(antes, mexida) < 0.02) erros.push(`${nome}: o teste não conseguiu mover a câmera`);
    if (!await bt.count()) { erros.push(`${nome}: botão escondido`); return; }
    await bt.click(); const d = longe(antes, await parada()); n++;
    if (d > 0.1) /* a fórmula chega depois da câmera e muda um pouco o espaço livre */ erros.push(`${nome}: não voltou ao quadro (${d.toFixed(2)})`); else console.log(`  ✓ ${nome}`);
    if (/camadas|mapa 3/.test(nome)) await p.screenshot({ path: path.join(fotos, `enquadrar_${nome.replace(/\W+/g, '_')}${cel ? '_cel' : ''}.jpg`), type: 'jpeg' });
  };
  for (const id of ['gpt', ...OUTROS].filter(m => !so.length || so.includes(m))) {
    const gpt = id === 'gpt', m = gpt ? '' : 'm_';
    if (gpt) await p.click('#wmap'); else { if (await p.isVisible('#wmap')) await p.click('#wmap'); await p.click('#bqual'); await p.click(`#qlista [data-id=${id}]`); }
    await p.waitForFunction(m => W.curName === m + 'mapa', m, { timeout: 100000, polling: 50 }); await p.waitForTimeout(1500);
    const abre = async (nome, step) => { await p.evaluate(([nome, step]) => W.open(nome, { step }), [m + nome, step]); await p.waitForTimeout(300); if (gpt && nome === 'treino') await p.getByText('soltar bola longe').waitFor({ timeout: 60000 }); /* a montanha fica pronta depois e a cena se reenquadra sozinha */ await confere(`${id}, ${nome} ${step}`); };
    if (gpt) { await confere('gpt, mapa'); await p.evaluate(() => W.mapState.go(3)); await p.waitForTimeout(300); await confere('gpt, mapa 3'); } else { await abre('mapa', 0); await abre('mapa', 3); }
    await abre('camadas', 1); await abre('camadas', 4); await abre('espaco', 1); await abre('treino', 1);
    if (gpt) for (const c of ['atencao', 'embedding']) if (await p.evaluate(c => !!W.scenes[c], c)) await abre(c, 1);
  }
  await b.close(); if (erros.length) { console.error(erros.map(e => '  ✗ ' + e).join('\n')); process.exit(1); }
  console.log(`${n} telas: o botão devolve o quadro`);
})().catch(e => { console.error('  ✗', e.message); process.exit(1); });
