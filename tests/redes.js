/* Testes das redes dos outros modelos (redes.js): as operações novas têm gradiente certo e cada rede aprende a sua tarefa.
   node tests/redes.js            (tudo)
   node tests/redes.js vit swin   (só essas redes; "contas" = só as operações; dá para rodar em processos separados) */
'use strict';
const assert = require('node:assert/strict'), E = require('../js/contas/engine.js'), AG = require('../js/contas/autograd.js'), R = require('../js/contas/redes_novas.js');
let pass = 0, fail = 0; const so = process.argv.slice(2);
function test(name, fn) { try { const s = fn(); pass++; console.log('  ✓', name, s || ''); } catch (e) { fail++; console.log('  ✗', name, '\n     ', e.message); } }
const rng = E.mulberry32(1), range = n => [...Array(n).keys()], ruido = (r, c) => AG.param(range(r).map(() => range(c).map(() => rng() * 2 - 1)));
// compara o gradiente com o empurrão medido em cada número de cada entrada
function confere(entradas, f) {
  entradas.forEach(t => { t.g = null; });
  const alvo = z => R.ce(z, range(z.r).map(i => i % z.c)), L = alvo(f()); AG.backward(L); const G = entradas.map(t => Array.from(t.G()));
  entradas.forEach((t, a) => t.d.forEach((v, i) => { const h = 1e-5; t.d[i] = v + h; const p = alvo(f()).d[0]; t.d[i] = v - h; const m = alvo(f()).d[0]; t.d[i] = v; assert.ok(Math.abs((p - m) / (2 * h) - G[a][i]) < 1e-6, `entrada ${a}, número ${i}: ${(p - m) / (2 * h)} ≠ ${G[a][i]}`); }));
}
if (!so.length || so.includes('contas')) {
  console.log('Operações novas: gradiente × empurrão medido');
  test('atenção', () => { const [q, k, v] = [ruido(3, 4), ruido(4, 4), ruido(4, 5)]; confere([q, k, v], () => R.atencao(q, k, v, [{ q: [0, 1, 2], k: [0, 1, 2, 3] }])); });
  test('atenção causal', () => { const [q, k, v] = [ruido(4, 4), ruido(4, 4), ruido(4, 5)]; const g = [{ q: [0, 1, 2, 3], k: [0, 1, 2, 3] }]; confere([q, k, v], () => R.atencao(q, k, v, g, { causal: true })); const A = R.atencao(q, k, v, g, { causal: true }).A[0]; range(4).forEach(i => range(4).forEach(j => { if (j > i) assert.equal(A[i * 4 + j], 0); })); });
  test('atenção em janelas deslocadas, com o viés de posição', () => { const J = R.janelas(4, 2, 1), [q, k, v] = [ruido(16, 3), ruido(16, 3), ruido(16, 4)], b = ruido(9, 1); confere([q, k, v, b], () => R.atencao(q, k, v, J, { vies: b })); });
  test('perda que equilibra os especialistas', () => { const z = ruido(5, 8), v = () => R.equilibrio(z, 0.7), L = v(); z.g = null; AG.backward(L); const G = Array.from(z.G()); z.d.forEach((x, i) => { const h = 1e-6; z.d[i] = x + h; const p = v().d[0]; z.d[i] = x - h; const m = v().d[0]; z.d[i] = x; assert.ok(Math.abs((p - m) / (2 * h) - G[i]) < 1e-6); }); });
  test('RoPE', () => { const x = ruido(3, 4); confere([x], () => R.rope(x, [0, 1, 2])); });
  test('empilhar, média, colar, vetor de tamanho 1, deitar e multiplicar por um número', () => {
    const a = ruido(4, 3), b = ruido(2, 3), s = ruido(1, 1);
    confere([a, b], () => R.pilha([a, b])); confere([a], () => R.media(a, [[0, 1], [2, 3]])); confere([a], () => R.cola(a, [[0, 1], [2, 3]])); confere([a], () => R.unit(a)); confere([a], () => R.deitada(a)); confere([a, s], () => R.vezes(a, s));
  });
  test('SAM e DiT: arrumar em outra tabela, tirar colunas, nota de cada ponto contra a ficha da sua pergunta', () => { const a = ruido(4, 3), h = ruido(4, 3); confere([a], () => R.arruma(a, 2, 6)); confere([a], () => R.fatia(a, 1, 2)); confere([a, h], () => R.cadaUm(a, h, 2, 2, 2)); });
  test('erro da máscara (focal + dice) e erro quadrado: gradiente × empurrão', () => { const z = ruido(6, 2), m = Float64Array.from([1, 0, 1]), pega = [{ de: 0, col: 1, alvo: m }, { de: 3, col: 0, alvo: m }], vale = f => { z.g = null; const L = f(); AG.backward(L); const G = Array.from(z.G()); z.d.forEach((v, i) => { const e = 1e-5; z.d[i] = v + e; const p = f().d[0]; z.d[i] = v - e; const n = f().d[0]; z.d[i] = v; assert.ok(Math.abs((p - n) / (2 * e) - G[i]) < 1e-6, `número ${i}`); }); }; vale(() => R.erroMascara(z, pega)); vale(() => R.quadrado(z, range(12).map(i => i / 5))); });
  console.log('Som do Whisper');
  test('espectrograma: um apito acende a faixa certa; silêncio não acende nenhuma', () => { const y = Float32Array.from(range(R.QD * R.HOP), i => Math.sin(2 * Math.PI * 1000 * i / R.TX)), M = R.espectro(y), l = M[40], b = l.indexOf(Math.max(...l)); assert.equal(M.length, R.QD); assert.ok(R.PT0[b] < 1000 && R.PT0[b + 2] > 1000); });
  test('toda frase cabe na gravação e todo som existe', () => R.FRASES.forEach(p => { const y = R.fala(p.pt, { pressa: 1, de: 0.12 }); assert.ok(y.fim < y.length / R.TX, p.pt.join(' ') + ' ' + y.fim); assert.ok(y.every(Number.isFinite)); }));
  console.log('Peças do DETR e do Swin');
  test('húngaro: sempre acha o casamento mais barato (contra a força bruta)', () => {
    const melhor = (C, i = 0, us = []) => (i === C.length ? 0 : Math.min(...C[0].map((_, j) => (us.includes(j) ? Infinity : C[i][j] + melhor(C, i + 1, us.concat(j))))));
    range(200).forEach(t => { const n = 1 + (t % 4), C = range(n).map(() => range(n + (t % 3)).map(() => rng() * 10 - 5)), p = R.hungaro(C); assert.equal(new Set(p).size, n); assert.ok(Math.abs(p.reduce((s, j, i) => s + C[i][j], 0) - melhor(C)) < 1e-9); });
  });
  test('IoU e GIoU de caixas conhecidas', () => { const a = [0.5, 0.5, 0.2, 0.2]; assert.ok(Math.abs(R.giou(a, a).giou - 1) < 1e-9); const m = R.giou(a, [0.6, 0.5, 0.2, 0.2]); assert.ok(Math.abs(m.iou - 1 / 3) < 1e-9 && Math.abs(m.giou - 1 / 3) < 1e-9); const l = R.giou([0.1, 0.5, 0.2, 0.2], [0.9, 0.5, 0.2, 0.2]); assert.equal(l.iou, 0); assert.ok(l.giou < 0); });
  test('cenas: 32 × 32 pontos entre 0 e 1, figura inteira dentro da imagem, em todos os lugares', () => { const C = require('../js/contas/cenas.js'), F = Object.keys(require('../js/contas/figuras.js')); C.LUGARES.forEach(l => F.forEach(n => { const g = C.uma(n, [l], rng), b = g.foto.obj[0], [w, h] = C.medida(n, b.s); assert.ok(g.length === 32 && g.every(r => r.length === 32 && r.every(p => p.every(v => v >= -1e-6 && v <= 1.000001)))); assert.ok(b.x >= 0 && b.y >= 0 && b.x + w <= 1.0001 && b.y + h <= 1.0001, `${n} em ${l}`); assert.ok(C.tinta(g, 8).some(v => v > 0.3)); })); });
  test('cenas: cortar em pedaços e embaralhar não perde nenhum ponto', () => { const C = require('../js/contas/cenas.js'), g = C.uma('gato', ['praia'], rng), o = range(16).reverse(), A = C.pedacos(g, 8), B = C.pedacos(C.mistura(g, 8, o), 8); assert.equal(A.length, 16); assert.equal(A[0].length, 192); o.forEach((q, p) => assert.deepEqual(B[p], A[q])); });
  test('janelas: cada pedaço cai em uma só, e as deslocadas não misturam bordas opostas', () => { [0, 2].forEach(s => { const J = R.janelas(8, 4, s); assert.equal(J.length, 4); assert.deepEqual(J.flatMap(j => j.q).sort((a, b) => a - b), range(64)); if (s) J.forEach(j => j.q.forEach((a, i) => j.q.forEach((b, k) => { const longe = Math.abs((a % 8) - (b % 8)) > 3 || Math.abs((a >> 3) - (b >> 3)) > 3; assert.equal(!!j.m[i * 16 + k], longe); }))); }); });
}
console.log('Cada rede aprende a sua tarefa (o mesmo treino que roda no navegador)');
const pc = v => `${Math.round(v * 100)}%`;
const PROVAS = {
  bert: n => { const p = n.le('o gato bebeu leite .'.split(' '), [3]).probs(3), r = n.le(['o', 'gato', 'bebeu'], [2]); n.lente(r, 2)[2].probs.forEach((v, i) => assert.ok(Math.abs(v - r.probs(2)[i]) < 1e-12)); assert.ok(Math.abs(p.reduce((a, b) => a + b, 0) - 1) < 1e-9); },
  original: n => { const a = n.acerto(60); assert.ok(a > 0.8, a); return pc(a > 1 ? a / 60 : a); },
  mixtral: n => { const a = n.acerto(); assert.ok(a > 0.9, a);
    // a perda de equilíbrio, com a mesma semente: a fila mais longa encolhe, a mais curta cresce e as somas continuam certas
    const b = R.mixtral(4, { alfa: 0.01 }).trainer.all(), f = n.carga(), g = b.carga(), t = v => v.reduce((x, y) => x + y, 0); assert.equal(t(f), t(g)); assert.ok(Math.max(...g) < Math.max(...f) && Math.min(...g) > Math.min(...f), `${f} → ${g}`); assert.ok(b.acerto() > 0.9);
    return `${pc(a)} das somas; fila ${Math.min(...f)} a ${Math.max(...f)} → ${Math.min(...g)} a ${Math.max(...g)}`; },
  vit: n => { const a = n.acerto(); assert.ok(a > 0.9, a); [0, 1, 2, 3].forEach(k => { const r = n.ve(R.fotoVit(k, rng)), L = n.lente(r); assert.equal(L.length, 5); L[4].probs.forEach((p, i) => assert.ok(Math.abs(p - r.probs[i]) < 1e-12)); }); // o último ponto da lente é a própria resposta
    return pc(a); },
  swin: n => { const a = n.acerto(); assert.ok(a > 0.9, a); return pc(a); },
  detr: n => { const a = n.nota(); assert.ok(a.prec > 0.7 && a.rec > 0.8 && a.iou > 0.6, JSON.stringify(a)); return `precisão ${pc(a.prec)}, cobertura ${pc(a.rec)}`; },
  clip: n => { const a = n.acerto(); assert.ok(a > 0.8, a); return pc(a) + ' entre 24 legendas'; },
  sam: n => { const a = n.nota(); assert.ok(a.ponto > 0.68 && a.juntos > 0.68 && a.caixa > 0.7, JSON.stringify(a)); return `IoU: toque ${pc(a.ponto)}, caixa ${pc(a.caixa)}`; },
  dit: n => { const a = n.acerto(); assert.ok(a > 0.9, a); return pc(a) + ' parecem com o pedido'; },
  whisper: n => { const a = n.acerto(0), b = n.acerto(1); assert.ok(a > 0.9 && b > 0.9, `${a} ${b}`); return `transcreve ${pc(a)}, traduz ${pc(b)}`; },
  llava: n => { const a = n.acerto(); assert.ok(a[0] > 0.75 && a[1] > 0.9 && a[2] > 0.7 && a[3] > 0.7, a.join()); return a.map(pc).join(' · '); },
};
for (const id of Object.keys(PROVAS)) if (!so.length || so.includes(id)) test(id, () => { const n = R[id](); const t0 = Date.now(); n.trainer.all(); console.log(`    ${n.trainer.steps} passos em ${((Date.now() - t0) / 1000).toFixed(1)} s`); const P = n.perdas, m = a => a.reduce((x, y) => x + y, 0) / a.length; assert.ok(P.every(Number.isFinite)); assert.ok(m(P.slice(-20)) < m(P.slice(0, 5)) * 0.6, 'o erro não caiu'); return PROVAS[id](n) || ''; });
console.log(`\n${pass} passaram, ${fail} falharam`);
process.exit(fail ? 1 : 0);
