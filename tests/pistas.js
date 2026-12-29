/* As cabeças em paralelo no Mapa: uma pista por cabeça de verdade, todas com a mesma entrada, juntas de novo na soma; e o clique numa pista escolhe a cabeça que abre em Camadas.
   node tests/pistas.js [nome…] [--celular]      (precisa do playwright, como o visual.js) */
'use strict';
const assert = require('assert/strict'), { URL_SITE, OUTROS, chrome, serve } = require('./navegador.js');
const cel = process.argv.includes('--celular'), so = process.argv.slice(2).filter(a => a[0] !== '-');
// quantas cabeças tem cada atenção, na ordem do mapa (o H das redes em redes.js e redes_novas.js)
const CABECAS = { bert: [2, 2], original: [2, 2, 2], mixtral: [2], vit: [2, 2], swin: [2, 2, 4], detr: [4, 4, 4, 4, 4], sam: [2, 2, 2, 2, 2], dit: [4, 4], whisper: [2, 2, 2], clip: [2, 2], llava: [2, 2, 2] };
(async () => {
  const b = await chrome();
  for (const id of so.length ? so : OUTROS) {
    const p = await (await b.newContext({ viewport: cel ? { width: 390, height: 844 } : { width: 1280, height: 720 }, isMobile: cel, hasTouch: cel })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await serve(p); await p.goto(`${URL_SITE}#${id}-mapa`); await p.waitForFunction(() => W.curName === 'm_mapa', null, { timeout: 200000, polling: 50 });
    const P = await p.evaluate(() => W.partes().P.map((s, i) => ({ i, id: s.id, zona: s.zona, n: s.pistas ? s.pistas.length : 0, cap: s.cap }))), at = P.filter(s => s.n && /-at$/.test(s.id));
    assert.deepEqual(at.map(s => s.n), CABECAS[id], `${id}: pistas diferentes do número de cabeças`);
    P.filter(s => s.n && /-qkv$/.test(s.id)).forEach(s => assert.ok(P[s.i + 1].zona === s.zona && P[s.i + 1].n === s.n, `${id}: ${s.id} e a atenção seguinte não formam um trecho só`));
    // a soma mostrada de perto fecha: antes + chegou = depois (com a norma depois, a coluna “soma” é que fecha)
    const somas = await p.evaluate(() => W.partes().P.flatMap(s => (s.contas || []).flatMap(c => c.pecas.filter(q => q.tipo === 'vetores').map(q => ({ id: s.id, n: q.V[0][0].length, erro: Math.max(...Array.from(q.V[0][0], (v, i) => Math.abs(v + q.V[1][0][i] - q.V[2][0][i]))) })))));
    assert.ok(somas.length >= 2, `${id}: faltam as somas`); somas.forEach(s => assert.ok(s.n > 1 && s.erro < 1e-4, `${id}: em ${s.id} a soma não fecha (${s.erro})`));
    // de perto: uma placa clicável por pista, e a tropa em todas ao mesmo tempo
    const k = at[0].i + 1; await p.evaluate(k => { W.H.stepTo(k); W.tempo.avanca(W.tempo.fim() + 1); }, k);
    const chao = () => p.evaluate(() => W.pickables.filter(o => o.userData.placa && /^cabeça/.test(o.userData.tip || '')).map(o => o.userData.tip)); assert.equal((await chao()).length, at[0].n);
    const juntas = await p.evaluate(async n => { const t0 = performance.now(); while (performance.now() - t0 < 9000) { await new Promise(r => requestAnimationFrame(r)); const v = []; W.root.traverse(o => { if (o.userData.tropa && o.userData.ambiente && o.visible) v.push(o); }); if (v.length >= n) return true; } return false; }, at[0].n); assert.ok(juntas, `${id}: a tropa não passou pelas pistas`);
    // ao chegar em cada parada com pistas (as duas primeiras), o “entrar” está na tela, fora da borda e de um tamanho que se lê
    for (const s of P.filter(s => s.n && s.cap).slice(0, 2)) {
      await p.evaluate(k => { W.H.stepTo(k); W.tempo.avanca(W.tempo.fim() + 1); }, s.i + 1);
      await p.waitForFunction(() => { const e = W.pickables.find(o => /^entrar na camada/.test(o.userData.tip || '')); if (!e || !W.root) return false; const v = e.getWorldPosition(new W.T3.Vector3()), c = v.clone().add(new W.T3.Vector3(0, e.scale.y, 0)).project(W.camera); v.project(W.camera); return Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.9 && (c.y - v.y) * innerHeight / 2 > 12; }, null, { timeout: 12000, polling: 200 }).catch(() => assert.fail(`${id}: em ${s.id}, o “entrar” não aparece ou está pequeno demais`));
    }
    // atenção cruzada: de perto, a linha que traz a leitura do outro lado chega a K e V sem passar por cima de nenhum Q
    const cruz = await p.evaluate(() => { const c = W.partes().P.findIndex(s => s.pistas && /^x1?-qkv$/.test(s.id)); return c < 0 ? 0 : c + 1; });
    if (cruz) {
      await p.evaluate(k => { W.H.stepTo(k); W.tempo.avanca(W.tempo.fim() + 1); }, cruz); await p.waitForTimeout(2500);
      const c = await p.evaluate(() => { const tela = (x, y, z) => { const v = new W.T3.Vector3(x, y, z).project(W.camera); return [v.x, v.y]; }, T = []; W.root.traverse(o => { if (o.userData.ponte && o.isMesh) T.push(o); }); if (!T.length) return null;
        const Q = T[0].userData.ponte.map(q => { const P = [[-1, q.y0], [1, q.y0], [-1, q.y1], [1, q.y1]].map(([l, y]) => tela(q.x + l * q.w / 2, y, q.z)); return [Math.min(...P.map(v => v[0])), Math.max(...P.map(v => v[0])), Math.min(...P.map(v => v[1])), Math.max(...P.map(v => v[1]))]; }); let n = 0;
        T.forEach(t => { const a = t.geometry.attributes.position, v = new W.T3.Vector3(); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(t.matrixWorld); const [x, y] = tela(v.x, v.y, v.z); if (Q.some(q => x > q[0] && x < q[1] && y > q[2] && y < q[3])) n++; } }); return { n, tubos: T.length, cab: Q.length }; });
      assert.ok(c, `${id}: sem a ponte até K e V`); assert.equal(c.tubos, 1 + 2 * c.cab, `${id}: a ponte não entra em K e V de cada cabeça`); assert.equal(c.n, 0, `${id}: a ponte passa por cima do Q`);
    }
    await p.evaluate(k => W.H.stepTo(k), k);
    // escolher a segunda cabeça na pista leva a ela em Camadas
    await p.evaluate(() => W.pickables.find(o => o.userData.placa && /^cabeça 2/.test(o.userData.tip || '')).userData.onClick()); assert.equal(await p.evaluate(() => W.mctx().S.h), 1); assert.equal(await p.evaluate(() => W.curStep()), k);
    assert.ok(await p.evaluate(() => [...document.querySelectorAll('#chips .chip')].some(c => c.textContent === 'seguir cabeça 2' && c.classList.contains('on'))));
    assert.deepEqual(errs, []); console.log(`  ✓ ${id}: ${at.map(s => s.n).join(' + ')} cabeças em pistas`); await p.close();
  }
  await b.close();
})().catch(e => { console.error('  ✗', e.message); process.exit(1); });
