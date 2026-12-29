/* A dúvida "O que exatamente é Q, K e V?": os cinco passos mostram os números do modelo, o k arrastado muda a nota,
   as fatias mudam o resultado e toda seta da mistura é alcançada pelo mouse, até a que está quase coberta.
   node tests/qkv.js [--celular]      (precisa do playwright, como o visual.js; imagens em tests/telas/) */
'use strict';
const assert = require('assert/strict'), path = require('path'), { URL_SITE, chrome, serve, pronto, pastaDeFotos } = require('./navegador.js');
const cel = process.argv.includes('--celular'), pasta = pastaDeFotos(), px = s => +s.replace(/[^\d,−-]/g, '').replace('−', '-').replace(',', '.');
(async () => {
  const b = await chrome(), errs = [], ok = t => console.log('  ✓ ' + t);
  const abre = async (tam, frase) => {
    const cx = await b.newContext(Object.assign({ viewport: cel ? { width: 390, height: 844 } : { width: 1440, height: 900 } }, cel ? { isMobile: true, hasTouch: true } : {})); await serve(cx);
    await cx.addInitScript(t => { try { localStorage.setItem('t3-tamanho', t); } catch (e) {} }, tam);
    const p = await cx.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(URL_SITE); await pronto(p, 240000);
    await p.evaluate(() => document.querySelector('[data-go=faq]').click()); await p.waitForSelector('#f3 .qk-passos');
    if (frase) await p.evaluate(f => { W.S.text = f; W.compute(); W.faq('qkv'); }, frase);
    return p;
  };
  const passo = (p, n) => p.evaluate(n => document.querySelectorAll('#f3 .qk-passos button')[n].click(), n);
  const larga = p => p.evaluate(() => { const m = document.querySelector('#fmain'), lim = m.getBoundingClientRect().right; return [...document.querySelectorAll('#f3 *')].filter(e => (e.tagName === 'svg' || !e.closest('svg')) && (e.tagName === 'svg' || e.offsetParent) && e.getBoundingClientRect().right > lim + 1 && !e.closest('.qk-tab')).map(e => e.getAttribute('class')).slice(0, 3); });
  const foto = async (p, n) => { if (cel) await p.evaluate(() => { document.querySelector('#f3').scrollIntoView(); }); const e = await p.$('#f3'); await e.scrollIntoViewIfNeeded(); await e.screenshot({ path: path.join(pasta, `qkv-${n}${cel ? '-cel' : ''}.png`) }); };
  for (const [tam, frase] of [['medio', ''], ['grande', 'a menina viu o gato no parque .']]) {
    const p = await abre(tam, frase), T = await p.evaluate(() => W.S.tr.T); if (frase) assert.equal(T, 8);
    await p.evaluate(() => document.querySelector('#ftoks [data-j="1"]').click());
    assert.equal(await p.evaluate(() => document.querySelectorAll('.qk-cel').length), 3 * T); assert.equal(await p.evaluate(() => document.querySelectorAll('.qk-cel.usa').length), 5); assert.deepEqual(await larga(p), []); await foto(p, tam + '-1'); ok(`${tam}: q, k e v de todas as palavras juntos`);

    await passo(p, 1); const nota = () => p.evaluate(() => [...document.querySelectorAll('.qk-soma .fim b')].map(x => x.textContent)), real = await p.evaluate(() => W.S.tr.layers[0].heads[0].S[1][0]);
    let N = await nota(); assert.equal(N[0], N[1]); assert.ok(Math.abs(px(N[0]) - real) < 0.006, `${N[0]} e ${real}`); assert.deepEqual(await larga(p), []); await foto(p, tam + '-2');
    const caso = async t => { await p.evaluate(t => [...document.querySelectorAll('.qk-casos button')].find(x => x.textContent === t).click(), t); return px((await nota())[0]); };
    assert.ok(Math.abs(await caso('metade do tamanho') - real / 2) < 0.006); assert.ok(Math.abs(await caso('de lado')) < 0.006); assert.ok(await caso('contra o q') < 0); assert.ok(await caso('igual ao q') > 0); assert.ok(Math.abs(await caso('↺ k de verdade') - real) < 0.006); ok(`${tam}: produto interno pelos dois caminhos, e os casos de exemplo`);
    await p.evaluate(() => document.querySelector('.qk-plano').scrollIntoView({ block: 'center' })); const h = await (await p.$('.qk-pega')).boundingBox(), x = h.x + h.width / 2, y = h.y + h.height / 2;
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 40, y + 30, { steps: 4 }); await p.mouse.up(); assert.notEqual(px((await nota())[0]), px(N[0])); assert.ok(await p.$('.qk-vira.teste')); await foto(p, tam + '-2b'); ok(`${tam}: arrastar o k muda a nota`);

    await passo(p, 2); assert.deepEqual(await larga(p), []); await foto(p, tam + '-3');
    await passo(p, 3); await p.waitForTimeout(700); await foto(p, tam + '-4a'); await p.waitForFunction(() => +document.querySelector('.qk-linha input').value >= 3, null, { timeout: 30000 });
    const conta = await p.evaluate(() => { const h = W.S.tr.layers[0].heads[0]; return { r: document.querySelector('.qk-fat.fim .r').textContent, o: `(${h.O[1].map(v => W.fmt(v, 2)).join('; ')})` }; }); assert.equal(conta.r, conta.o); assert.deepEqual(await larga(p), []); await foto(p, tam + '-4');
    // toda seta que tem tamanho é alcançada em algum ponto dela
    for (const [q, i] of [[0, 1], [0, 0], [T - 1, 0], [1, 2]]) {
      await p.evaluate(([h, i]) => { document.querySelector(`#fheads [data-h="${h % 4}"]`).click(); document.querySelector(`#ftoks [data-j="${i}"]`).click(); document.querySelector('.qk-plano').scrollIntoView({ block: 'center' }); }, [q, i]);
      const R = await p.evaluate(() => [...document.querySelectorAll('.qk-toque')].map(z => { const m = z.getScreenCTM(), g = k => +z.getAttribute(k), a = [g('x1'), g('y1')], d = [g('x2') - a[0], g('y2') - a[1]], L = Math.hypot(...d); if (L < 12) return null; let n = 0; for (let t = 0.05; t <= 1; t += 0.05) for (const s of [-19, -15, -12, -10, -7, -4, 0, 4, 7, 10, 12, 15, 19]) { const q = new DOMPoint(a[0] + d[0] * t - d[1] / L * s, a[1] + d[1] * t + d[0] / L * s).matrixTransform(m); if (document.elementFromPoint(q.x, q.y) === z) n++; } return [z.dataset.info, n]; }).filter(Boolean));
      const falta = R.filter(([n, k]) => !k && n[0] !== 'v').map(r => r[0]); assert.deepEqual(falta, [], 'cabeça ' + q + ' palavra ' + i); }
    await p.evaluate(() => { document.querySelector('#fheads [data-h="0"]').click(); document.querySelector('#ftoks [data-j="1"]').click(); const i = document.querySelector('[data-l="1"] input'); i.value = 60; i.dispatchEvent(new Event('input')); });
    assert.equal(await p.evaluate(() => document.querySelector('[data-l="0"] .f').textContent), '40%'); assert.notEqual(await p.evaluate(() => document.querySelector('.qk-fat.fim .r').textContent), conta.o); await foto(p, tam + '-4b'); ok(`${tam}: resultado certo, setas alcançáveis e fatias que mudam a mistura`);
    const mais = await p.evaluate(() => { const b = [...document.querySelectorAll('.qk-casos button')].find(x => /mais dividida/.test(x.textContent)); if (b) b.click(); return !!b; }); if (mais) await foto(p, tam + '-4c');

    await passo(p, 4); const S = await p.evaluate(() => { const v = c => [...document.querySelectorAll(`.qk-fila.${c} .qk-nums span`)].map(x => +x.textContent.replace('−', '-').replace(',', '.')); return { r: v('rec'), a: v('ant'), n: v('nov') }; });
    S.n.forEach((x, k) => assert.ok(Math.abs(S.r[k] + S.a[k] - x) < 0.016)); assert.deepEqual(await larga(p), []); await foto(p, tam + '-5'); ok(`${tam}: recado + palavra = palavra nova`); await p.context().close();
  }
  assert.deepEqual(errs, []); await b.close(); console.log('tudo certo');
})().catch(e => { console.error(e); process.exit(1); });
