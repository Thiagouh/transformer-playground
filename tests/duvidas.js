/* Todo botão de uma dúvida leva à tela prometida, e o voltar traz a pessoa à mesma dúvida.
   node tests/duvidas.js [nome do modelo…]      (precisa do playwright, como o visual.js; dá para dividir em processos) */
'use strict';
const assert = require('assert/strict'), { URL_SITE, OUTROS, chrome, serve } = require('./navegador.js');
const so = process.argv.slice(2), quais = OUTROS.filter(m => !so.length || so.includes(m));
(async () => {
  const b = await chrome(), cx = await b.newContext({ viewport: { width: 1440, height: 900 } }), errs = []; await serve(cx);
  for (const id of quais) {
    const p = await cx.newPage(); p.on('pageerror', e => errs.push(e.stack.slice(0, 300))); await p.goto(URL_SITE + `#${id}-historia-1`); await p.waitForFunction(h => W.links.atual() === h, `${id}-historia-1`, { timeout: 110000, polling: 100 });
    const L = await p.evaluate(async id => {
      const r = [], D = W.MODELOS[id].faq;
      for (const f of D) {
        W.open('faq', { q: f.id }); const volta = W.links.atual(), B = [...document.querySelectorAll('.fgos [data-vai], .fgos [data-rota]')].filter(x => x.offsetParent); if (!B.length) r.push(`${f.id}: sem botão`);
        for (const x of B) { x.click(); await new Promise(k => setTimeout(k, 60)); const { vai, tab, rota } = x.dataset, quer = rota || `${id}-${vai}${tab ? '-' + tab : ''}`, foi = W.links.atual(); if (!foi || (tab || rota ? foi !== quer : !foi.startsWith(quer))) r.push(`${f.id}: queria ${quer}, foi ${foi}`); W.back(); await new Promise(k => setTimeout(k, 30)); if (W.links.atual() !== volta) r.push(`${f.id}: voltou para ${W.links.atual()}`); }
      }
      return { r, n: D.length };
    }, id);
    assert.deepEqual(L.r, [], id); assert.deepEqual(errs, []); console.log(`  ✓ ${id}: ${L.n} dúvidas, botão certo e volta certa`); await p.close();
  }
  await b.close();
})();
