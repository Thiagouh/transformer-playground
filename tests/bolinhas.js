/* As bolinhas das contas de Camadas: destaque, bolinhas e casa preenchida são sempre do mesmo passo, em qualquer instante da conta.
   Anda pelo relógio da conta, em pedaços de 25 ms, em todas as multiplicações de cada modelo.
   node tests/bolinhas.js [--celular] [nome…]      (precisa do playwright, como o visual.js) */
'use strict';
const { URL_SITE, OUTROS, chrome, serve, pronto } = require('./navegador.js');
const cel = process.argv.includes('--celular'), nomes = process.argv.slice(2).filter(a => a[0] !== '-'), MODELOS = nomes.length ? nomes : ['gpt'].concat(OUTROS);
(async () => {
  const b = await chrome(), cx = await b.newContext({ viewport: cel ? { width: 390, height: 844 } : { width: 1280, height: 720 }, isMobile: cel, hasTouch: cel }), p = await cx.newPage(), erros = [];
  p.on('pageerror', e => erros.push(e.message)); await serve(p); await p.goto(URL_SITE); await pronto(p); await p.click('#wmap');
  for (const id of MODELOS) {
    const r = await p.evaluate(async id => {
      const dorme = ms => new Promise(r => setTimeout(r, ms)), ruim = []; let contas = 0, vistas = 0;
      if ((W.modelo || 'gpt') !== id) { W.usaModelo(id); while ((id === 'gpt' ? !W.S.model : !W.pronto()) || W.treinando()) await dorme(100); }
      const cena = (id === 'gpt' ? '' : 'm_') + 'camadas'; W.open(cena, { step: 0 }); const n = document.querySelectorAll('#sdots button').length, T = W.tempo;
      for (let k = 0; k < n; k++) {
        W.open(cena, { step: k }); T.pausado = true; const tabelas = [], fim = T.fim(), nome = `${id}, etapa ${k + 1}`; W.root.traverse(o => { if (o.userData.mv) tabelas.push(o.userData.mv); }); let achou = false; const antes = ruim.length;
        for (let t = T.t; t < fim && ruim.length === antes; t += 25) {
          T.avanca(t); const C = tabelas.find(m => m.hlCell); if (!C) continue; achou = true;
          const [i, j] = C.hlCell, A = tabelas.find(m => m.hlRow >= 0), B = tabelas.find(m => m.hlCol >= 0), [x, y] = C.at(i, j), bolas = []; C.grp.parent.children.forEach(o => { if (o.isMesh && o.geometry.type === 'SphereGeometry') bolas.push(o.position); }); vistas += bolas.length;
          const cheias = C.shown.flat().filter(s => s > 0).length, passo = i * C.cols + j, diz = s => ruim.push(`${nome}: casa ${i + 1},${j + 1}: ${s}`);
          if (cheias !== passo && cheias !== passo + 1) diz(`${cheias} casas cheias, deviam ser ${passo}`); if (bolas.length > 2) diz(`${bolas.length} bolinhas no ar`); if (B && B.hlCol !== j) diz(`coluna ${B.hlCol + 1} em destaque`);
          const perto = (q, a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-6 || Math.abs((b[0] - a[0]) * (a[1] - q.y) - (a[0] - q.x) * (b[1] - a[1])) / Math.hypot(b[0] - a[0], b[1] - a[1]) < C.cs * 0.1; // na reta que liga a origem destacada à casa
          const de = [A && A.at(A.hlRow, Math.floor((A.cols - 1) / 2)), B && B.at(Math.floor((B.rows - 1) / 2), j)].filter(Boolean); bolas.forEach(q => { if (!de.some(a => perto(q, a, [x, y]))) diz('bolinha fora do caminho entre o destaque e a casa'); });
        }
        if (achou) contas++;
      }
      // voltar a conta não muda as tabelas de lugar, mesmo com o quadrinho do canto já aberto
      const lugares = () => { const L = []; W.root.traverse(o => { if (o.userData.mv) L.push(o.position.toArray().map(x => x.toFixed(3)).join()); }); return L.join(' '); };
      for (let k = 0; k < Math.min(n, 12); k++) { W.open(cena, { step: k }); const a = lugares(); if (!a || W.H.D.k !== k) continue; await dorme(120); W.H.D.refaz(); if (lugares() !== a) ruim.push(`${id}, etapa ${k + 1}: as tabelas mudam de lugar quando a conta volta`); }
      T.pausado = false; return { contas, vistas, ruim };
    }, id);
    erros.push(...r.ruim); if (!r.contas || !r.vistas) erros.push(`${id}: nenhuma multiplicação com bolinhas`); console.log(`  ${r.ruim.length ? '✗' : '✓'} ${id}: ${r.contas} multiplicações, destaque, bolinhas e casas no mesmo passo`);
  }
  await b.close(); if (erros.length) { console.error('✗ ' + [...new Set(erros)].slice(0, 20).join('\n✗ ')); process.exitCode = 1; }
})().catch(e => { console.error('✗', e.message); process.exit(1); });
