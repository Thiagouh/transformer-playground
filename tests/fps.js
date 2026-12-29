/* Mede os quadros por segundo de cada tela, com a animação tocando, e guarda uma tabela em tests/telas/fps.json.
   node tests/fps.js [nome do modelo…] [--so camadas] [--ms 2000] [--saida arquivo.json] [--antes arquivo.json] [--densidade 2]
   Sem placa de vídeo os quadros por segundo servem para comparar antes e depois, não para dizer quanto dá num computador de verdade.
   O tempo de conta (js) e o envio à placa (mb) valem nos dois.      (precisa do playwright, como o visual.js) */
'use strict';
const fs = require('fs'), path = require('path'), { URL_SITE, OUTROS, chrome, serve, pronto, pastaDeFotos } = require('./navegador.js');
const A = process.argv.slice(2), opt = (n, d) => { const i = A.indexOf('--' + n); return i < 0 ? d : A.splice(i, 2)[1]; };
const so = opt('so', ''), ms = +opt('ms', 2000), saida = opt('saida', path.join(pastaDeFotos(), 'fps.json')), antes = opt('antes', ''), dens = +opt('densidade', 1), quais = A.length ? A : ['gpt'].concat(OUTROS);
(async () => {
  const b = await chrome(), R = {}, V = antes ? JSON.parse(fs.readFileSync(antes, 'utf8')) : {}, erros = [];
  for (const m of quais) { // uma página por modelo: a memória de um não pesa no outro
    const cx = await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: dens }); await serve(cx); const p = await cx.newPage(); p.on('pageerror', e => erros.push(`${m}: ${e.message}`));
    await p.addInitScript(() => { try { localStorage.setItem('t3-luz', 'leve'); } catch (e) { /* ok */ } }); // luz sempre a mesma: o modo automático mudaria no meio da medida
    await p.goto(URL_SITE); await pronto(p); await p.click('#wmap'); await p.addScriptTag({ path: path.join(__dirname, 'fps_pagina.js') });
    const r = await p.evaluate(([m, so, ms]) => W.fps.mede([m], { so: so ? new RegExp(so) : null, ms }), [m, so, ms]); Object.assign(R, r); fs.writeFileSync(saida, JSON.stringify(R, null, 1));
    const L = Object.values(r).filter(x => !x.erro), md = k => (L.reduce((s, x) => s + x[k], 0) / L.length).toFixed(1);
    console.log(`${m}: ${L.length} telas · fps ${md('fps')} · piores ${md('piores')} · conta ${md('js')} ms (piores ${md('js95')}) · envio ${md('mb')} MB/s`);
    Object.entries(r).filter(([, x]) => x.erro || x.piores < 45).sort((a, c) => (a[1].piores || 0) - (c[1].piores || 0)).slice(0, 12).forEach(([h, x]) => { const v = V[h]; console.log(x.erro ? `  ✗ ${h}: ${x.erro}` : `  ${h}: ${v ? v.fps + ' → ' : ''}${x.fps} fps, piores ${v ? v.piores + ' → ' : ''}${x.piores}, conta ${v ? v.js + ' → ' : ''}${x.js} ms, envio ${v ? v.mb + ' → ' : ''}${x.mb}`); });
    await cx.close();
  }
  await b.close(); if (erros.length) { console.log('✗ ' + [...new Set(erros)].join('\n✗ ')); process.exitCode = 1; }
})().catch(e => { console.error('✗', e.message); process.exit(1); });
