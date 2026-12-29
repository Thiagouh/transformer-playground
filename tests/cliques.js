/* Nada desenhado por cima rouba o clique: em cada peça clicável das telas em SVG, o miolo dela recebe o toque.
   node tests/cliques.js [nome do modelo…] [--celular]      (precisa do playwright; dá para dividir em processos) */
'use strict';
const assert = require('assert/strict'), { URL_SITE, OUTROS, chrome, serve } = require('./navegador.js');
const cel = process.argv.includes('--celular'), so = process.argv.slice(2).filter(a => a[0] !== '-'), quais = ['gpt', ...OUTROS].filter(m => !so.length || so.includes(m));
(async () => {
  const b = await chrome(), cx = await b.newContext(cel ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } }), errs = []; await serve(cx);
  let ruim = 0;
  for (const id of quais) {
    const p = await cx.newPage(); p.on('pageerror', e => errs.push(e.stack.slice(0, 300))); await p.goto(URL_SITE + `#${id}-historia-1`); await p.waitForFunction(h => W.links.atual() === h, `${id}-historia-1`, { timeout: 110000, polling: 100 });
    const L = await p.evaluate(async id => {
      const r = []; let telas = 0, pecas = 0; const espera = ms => new Promise(k => setTimeout(k, ms));
      const clicavel = e => { for (; e && e.nodeType === 1; e = e.parentNode) if (e.dataset && (e.dataset.press || e.onclick) || e.style && e.style.cursor === 'pointer') return e; return null; };
      const olha = onde => { telas++;
        for (const svg of document.querySelectorAll('svg')) { if (!svg.getClientRects().length) continue;
          const T = new Set([...svg.querySelectorAll('*')].map(clicavel).filter(e => e && svg.contains(e) && e !== svg));
          for (const e of T) { const q = e.getBoundingClientRect(); if (q.width < 6 || q.height < 6) continue; let tapa = 0, n = 0, por = '';
            for (const fx of [.2, .5, .8]) for (const fy of [.25, .5, .75]) { const x = q.left + q.width * fx, y = q.top + q.height * fy, a = document.elementFromPoint(x, y); if (!a || !svg.contains(a) || a === svg) continue; n++; if (!clicavel(a)) { tapa++; por = `${a.tagName}.${(a.getAttribute('class') || a.parentNode.getAttribute('class') || '').slice(0, 20)}`; } }
            pecas++; if (n && tapa >= 2) r.push(`${onde}: “${(e.dataset.press || e.textContent || e.tagName).slice(0, 40)}” tapada em ${tapa} de ${n} pontos por ${por}`); } } };
      // a palavra do meio em foco: há uma antes e uma depois dela, tapada como futuro
      const meio = async q => { olha(q); const w = [...document.querySelectorAll('[data-press^="Escolher a palavra 2"]')].find(e => e.getClientRects().length); if (w) { w.dispatchEvent(new MouseEvent('click', { bubbles: true })); await espera(150); olha(q + ' (palavra 2)'); } };
      const abre = async q => { W.rota(q); await espera(150); return W.links.atual() === q; };
      for (let k = 1; k < 30 && await abre(`${id}-historia-${k}`); k++) await meio(`${id}-historia-${k}`);
      if (id === 'gpt') { for (const s of W.mapState.stations.map(s => s.name)) { const h = 'gpt-camada-' + s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); if (await abre(h)) await meio(h); }
        W.open('faq', {}); const D = [...document.querySelectorAll('#faq button')].filter(x => !x.closest('.fgos') && /\?$/.test(x.textContent.trim())); for (const x of D) { x.click(); await espera(150); await meio('gpt-duvidas: ' + x.textContent.trim()); } }
      for (const sec of ['lab', 'avancado']) { await abre(`${id}-${sec}`); await espera(300); const n = document.querySelectorAll('#labtabs button').length; for (let k = 0; k < n; k++) { document.querySelectorAll('#labtabs button')[k].click(); await espera(600); await meio(W.links.atual()); } }
      return { r, telas, pecas };
    }, id);
    ruim += L.r.length; console.log(`  ${L.r.length ? '✗' : '✓'} ${id}: ${L.telas} telas, ${L.pecas} peças clicáveis`); L.r.forEach(x => console.log('      ' + x)); assert.deepEqual(errs, []); await p.close();
  }
  await b.close(); process.exit(ruim ? 1 : 0);
})();
