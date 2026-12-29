/* Testes do motor matemático. Rodar com:  node tests/run.js */
'use strict';
const assert = require('node:assert/strict');
const E = require('../js/contas/engine.js');
const AG = require('../js/contas/autograd.js');
const M = require('../js/contas/model.js');
const UI = require('../js/contas/logic.js');

let pass = 0, fail = 0;
function test(name, fn) { try { fn(); pass++; console.log('  ✓', name); } catch (e) { fail++; console.log('  ✗', name, '\n     ', e.message); } }
const close = (a, b, tol = 1e-9, msg = '') => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${msg} ${a} ≠ ${b}`);
const closeM = (A, B, tol = 1e-9) => A.forEach((r, i) => r.forEach((x, j) => close(x, B[i][j], tol, `[${i}][${j}]`)));

console.log('Álgebra');
test('matmul 2×3 · 3×2', () => closeM(E.matmul([[1, 2, 3], [4, 5, 6]], [[7, 8], [9, 10], [11, 12]]), [[58, 64], [139, 154]]));
test('matmul rejeita formatos incompatíveis', () => assert.throws(() => E.matmul([[1, 2]], [[1, 2]])));
test('transpose', () => closeM(E.transpose([[1, 2, 3]]), [[1], [2], [3]]));
test('cosseno ≠ produto escalar', () => { close(E.cosine([2, 0], [5, 0]), 1); close(E.dot([2, 0], [5, 0]), 10); });

console.log('Softmax e máscara');
test('softmax soma 1', () => close(E.softmax([1, 2, 3, -1]).probs.reduce((a, b) => a + b), 1));
test('softmax valores conhecidos', () => { const p = E.softmax([0, Math.log(3)]).probs; close(p[0], 0.25); close(p[1], 0.75); });
test('softmax estável com números grandes', () => { const p = E.softmax([1000, 1001]).probs; assert.ok(p.every(Number.isFinite)); close(p[1], 1 / (1 + Math.exp(-1))); });
test('−∞ vira probabilidade exatamente 0', () => { const p = E.softmax([1, -Infinity, 2]).probs; assert.equal(p[1], 0); close(p[0] + p[2], 1); });
test('trocar score por 0 NÃO bloqueia', () => assert.ok(E.softmax([1, 0, 2]).probs[1] > 0.05));
test('máscara causal: triângulo superior = −∞', () => { const m = E.causalMask(3); assert.equal(m[0][1], -Infinity); assert.equal(m[2][0], 0); assert.equal(m[1][1], 0); });

console.log('Normalização');
test('LayerNorm: média 0, variância ~1', () => { const r = E.layerNorm([1, 2, 3, 10], [1, 1, 1, 1], [0, 0, 0, 0]); close(r.y.reduce((a, b) => a + b) / 4, 0, 1e-12); close(r.y.reduce((a, b) => a + b * b, 0) / 4, 1, 1e-4); });
test('LayerNorm invariante à escala', () => { const a = E.layerNorm([1, -2, 3, 0.5], [1, 1, 1, 1], [0, 0, 0, 0]).y, b = E.layerNorm([10, -20, 30, 5], [1, 1, 1, 1], [0, 0, 0, 0]).y; a.forEach((x, i) => close(x, b[i], 1e-4)); });
test('LayerNorm aplica γ e β', () => { const r = E.layerNorm([1, 3], [2, 2], [5, 5]); close(r.y[0], 5 - 2 * (1 / Math.sqrt(1 + E.EPS))); });
test('RMSNorm: RMS da saída ~1', () => { const y = E.rmsNorm([3, 4], [1, 1]).y; close(Math.sqrt((y[0] ** 2 + y[1] ** 2) / 2), 1, 1e-4); });

console.log('Atenção');
const model = M.manualModel();
const ids = M.encode('o gato bebeu').map(t => t.id);
const tr = E.forward(model, ids);
test('linhas da matriz de atenção somam 1', () => tr.layers.forEach(L => L.heads.forEach(h => h.A.forEach(r => close(r.reduce((a, b) => a + b), 1)))));
test('com máscara, posição i não vê j>i', () => tr.layers.forEach(L => L.heads.forEach(h => h.A.forEach((r, i) => r.forEach((p, j) => { if (j > i) assert.equal(p, 0); })))));
test('primeiro token só vê a si mesmo', () => close(tr.layers[0].heads[0].A[0][0], 1));
test('saída = A·V', () => { const h = tr.layers[0].heads[1]; closeM(h.O, E.matmul(h.A, h.V)); });
test('escala 1/√d_k aplicada', () => { const h = tr.layers[0].heads[0]; close(h.Ss[1][0], h.S[1][0] / Math.sqrt(2)); });
test('atenção manual sem a função', () => {
  const X = [[1, 0], [0, 1], [1, 1]], hd = { Wq: [[1, 0], [0, 1]], Wk: [[1, 0], [0, 1]], Wv: [[1, 0], [0, 1]] };
  const r = E.attentionHead(X, hd, { causal: true, scale: true });
  const s = [1 / Math.sqrt(2), 1 / Math.sqrt(2), 2 / Math.sqrt(2)], p = E.softmax(s).probs;
  close(r.O[2][0], p[0] * 1 + p[2] * 1); close(r.O[2][1], p[1] + p[2]);
});
test('sem máscara, o futuro vaza', () => { const t2 = E.forward(model, ids, { causal: false }); assert.ok(t2.layers[0].heads[0].A[0][2] > 0); });
test('desativar cabeça zera sua contribuição', () => { const t2 = E.forward(model, ids, { disabledHeads: ['0:1'] }); assert.ok(t2.layers[0].concat.every(r => r[2] === 0 && r[3] === 0)); });
test('prefixo não muda com tokens futuros (causalidade)', () => {
  const a = E.forward(model, M.encode('o gato bebeu').map(t => t.id)), b = E.forward(model, M.encode('o gato bebeu leite').map(t => t.id));
  closeM(a.logits, b.logits.slice(0, 3), 1e-12);
});

console.log('LM Head e amostragem');
test('weight tying: logits = h·Eᵀ', () => { const z = E.matmul(tr.H, E.transpose(model.E)); closeM(tr.logits, z); });
test('logits têm |V| colunas', () => assert.equal(tr.logits[0].length, M.CFG.V));
test('greedy escolhe o argmax', () => { const s = E.sample([1, 5, 2], { greedy: true }); assert.equal(s.chosen, 1); });
test('top-k=1 equivale a greedy', () => { const s = E.sample([1, 5, 2], { topK: 1, temperature: 1 }, () => 0.99); assert.equal(s.chosen, 1); });
test('top-p mantém conjunto mínimo', () => { const s = E.sample([Math.log(0.6), Math.log(0.3), Math.log(0.1)], { topP: 0.85, temperature: 1 }); assert.deepEqual(s.keep, [true, true, false]); });
test('temperatura alta achata a distribuição', () => { const a = E.sample([1, 3], { temperature: 0.5 }).probs[1], b = E.sample([1, 3], { temperature: 5 }).probs[1]; assert.ok(a > b); });

console.log('Autograd e treino');
const flagsList = [{}, { norm: 'rms' }, { normPos: 'post' }, { act: 'relu', pos: 'sinusoidal' }, { tie: false, residual: false, causal: false }, { disabledHeads: ['1:0'], scale: false }];
flagsList.forEach(f => test(`autograd = engine (${JSON.stringify(f)})`, () => {
  const P = AG.toTensors(model); closeM(AG.forward(P, ids, f).toArray(), E.forward(model, ids, f).logits, 1e-10);
}));
test('gradcheck (diferenças finitas)', () => {
  const rm = M.randomModel(3), x = [1, 3, 7, 13], y = [3, 7, 13, 29];
  const lossOf = mm => AG.crossEntropy(AG.forward(AG.toTensors(mm), x, {}), y).d[0];
  const P = AG.toTensors(rm), L = AG.crossEntropy(AG.forward(P, x, {}), y); AG.backward(L);
  const probes = [[P.blocks[0].heads[0].Wq, m => m.blocks[0].heads[0].Wq, 2, 1], [P.blocks[1].W1, m => m.blocks[1].W1, 3, 5], [P.E, m => m.E, 7, 2], [P.P, m => m.P, 1, 3]];
  probes.forEach(([t, get, i, j]) => {
    const h = 1e-6, a = E.deepClone(rm), b = E.deepClone(rm); get(a)[i][j] += h; get(b)[i][j] -= h;
    const num = (lossOf(a) - lossOf(b)) / (2 * h), ana = t.g[i * t.c + j];
    assert.ok(Math.abs(num - ana) < 1e-6 + 1e-4 * Math.abs(num), `num ${num} vs ana ${ana}`);
  });
});
test('AdamW reduz a loss no corpus', () => {
  const pairs = M.trainingPairs(M.corpus('mini').join('\n')), P = AG.toTensors(M.randomModel(7)), opt = new AG.Optimizer(AG.paramList(P, E.DEFAULT_FLAGS), { kind: 'adamw', lr: 0.03 });
  const step = () => { opt.zeroGrad(); let tot = 0; pairs.forEach(p => { const L = AG.crossEntropy(AG.forward(P, p.x, {}), p.y); L.g = null; AG.backward(L); tot += L.d[0]; }); opt.step(); return tot / pairs.length; };
  const l0 = step(); let l = l0; for (let i = 0; i < 150; i++) l = step();
  console.log(`      loss: ${l0.toFixed(3)} → ${l.toFixed(3)}`);
  assert.ok(l < l0 * 0.5);
});

console.log('Ferramentas');
test('PCA acha a direção principal', () => { const p = E.pca([[0, 0], [1, 1], [2, 2], [3, 3.01]], 1); close(Math.abs(p.components[0][0]), Math.SQRT1_2, 1e-2); });
test('K-Means separa dois grupos', () => { const r = E.kmeans([[0, 0], [0, 1], [10, 10], [10, 11]], 2, E.mulberry32(1)); assert.equal(r.assign[0], r.assign[1]); assert.notEqual(r.assign[0], r.assign[2]); });
test('BPE funde o par mais frequente', () => { const b = E.trainBPE('gato gato gato pato', 1); assert.equal(b.merges[0].count, 4); });
test('BPE codifica de volta ao texto', () => { const b = E.trainBPE(M.corpus('mini').join('\n'), 30); assert.equal(E.encodeBPE('o gato bebeu', b).join('').replace(/▁/g, ' ').trim(), 'o gato bebeu'); });
test('RoPE preserva norma e depende só da posição relativa', () => {
  const q = [0.7, 0.2], k = [0.1, 0.9], th = 0.5;
  close(E.norm(E.rope2(q, 3, th)), E.norm(q));
  close(E.dot(E.rope2(q, 5, th), E.rope2(k, 2, th)), E.dot(E.rope2(q, 7, th), E.rope2(k, 4, th)));
});

console.log('Laboratório');
test('a última linha da lente de logits é a previsão do modelo', () => {
  for (const size of ['mini', 'grande']) { const m = M.randomModel(3, size), tr = E.forward(m, M.encode('o gato bebeu').map(t => t.id), {}), L = E.logitLens(m, tr);
    assert.equal(L.length, 1 + 2 * m.cfg.L); tr.probs.forEach((r, i) => r.forEach((p, j) => close(L[L.length - 1].probs[i][j], p, 1e-9))); }
});
test('subidas e quedas da lente somam zero e ignoram constantes', () => { const d = E.lensDelta([1, 2, 3], [6, 6, 9]); close(d.reduce((a, b) => a + b, 0), 0, 1e-9); E.lensDelta([1, 2, 3], [11, 12, 13]).forEach(x => close(x, 0, 1e-9)); });
test('entropia: certeza = 0 bits, 8 opções iguais = 3 bits', () => { close(E.entropy([1, 0, 0]), 0, 1e-12); close(E.entropy(new Array(8).fill(1 / 8)), 3, 1e-12); });
test('cache: K e V das palavras antigas não mudam quando a frase cresce', () => {
  const m = M.randomModel(5), ids = M.encode('a menina viu o gato').map(t => t.id), a = E.forward(m, ids.slice(0, 3), {}), b = E.forward(m, ids, {});
  a.layers.forEach((L, l) => L.heads.forEach((h, k) => ['K', 'V'].forEach(n => h[n].forEach((r, i) => r.forEach((x, j) => close(x, b.layers[l].heads[k][n][i][j], 1e-9))))));
});
test('top-k e top-p: só sobra quem passou no corte, e a soma volta a 1', () => {
  const s = E.sample([3, 2, 1, 0], { temperature: 1, topK: 2 }, () => 0.99); assert.deepEqual(s.keep, [true, true, false, false]); close(s.renorm.reduce((a, b) => a + b, 0), 1, 1e-12); assert.equal(s.chosen, 1);
  assert.equal(E.sample([5, 1, 0], { temperature: 1, topP: 0.9 }).keep.filter(Boolean).length, 1);
});

console.log('Interface (logic.js)');
test('senha de vez: a ação nova invalida a anterior', () => { const v = UI.turn(), a = v.next(); assert.ok(v.valid(a)); const b = v.next(); assert.ok(!v.valid(a)); assert.ok(v.valid(b)); v.cancel(); assert.ok(!v.valid(b)); });
test('trocar o tamanho no meio do treino: vale só o último pedido', () => { // era o defeito: a tela dizia “mini” e o modelo era o médio
  const v = UI.turn(); let modelo = null; const treinar = nome => { const t = v.next(); return () => { if (v.valid(t)) modelo = nome; }; };
  const fimMedio = treinar('medio'), fimMini = treinar('mini'); fimMini(); fimMedio(); assert.equal(modelo, 'mini');
});
test('frase vazia não derruba o modelo: fica a frase anterior', () => {
  ['', '   ', '\n\t', null, undefined].forEach(s => assert.deepEqual(UI.sentence(s, 'o gato bebeu', M.encode), { text: 'o gato bebeu', empty: true }));
});
test('frases difíceis sempre viram uma entrada que o modelo aceita', () => {
  const m = M.randomModel(2);
  ['bebeu', '.', 'xyzabc qwerty', '😀 🎉', '<b>oi</b>', '  o   gato ', 'o cachorro da menina viu o gato do menino no parque da praça hoje de manhã'].forEach(s => {
    const r = UI.sentence(s, 'o gato', M.encode), tr = E.forward(m, M.encode(r.text).map(t => t.id).slice(0, 8), {}); assert.equal(r.empty, false); assert.ok(tr.T >= 1); close(tr.probs[tr.T - 1].reduce((a, b) => a + b, 0), 1, 1e-9);
  });
  assert.equal(UI.sentence('  o   gato ', '', M.encode).text, 'o gato');
});
test('fila em dominó: nenhuma estação se perde, a fileira de baixo começa onde a de cima parou e a curva fica no meio', () => {
  const xs = [...Array(28).keys()].map(k => k * 6), proib = k => k % 10 !== 4;
  for (let r = 1; r <= 9; r++) {
    const d = UI.domino(xs, r, 18, proib); assert.ok(d.rows <= r); assert.equal(d.at.length, 28); assert.equal(d.at.filter(p => p.turn).length, d.rows - 1);
    d.at.forEach((p, k) => {
      assert.ok(p.x >= -1e-9 && p.x <= d.w + 1e-9); if (p.turn) assert.ok(proib(k)); if (!k) return;
      const q = d.at[k - 1]; if (p.row === q.row && !p.turn) assert.equal(Math.sign(p.x - q.x), p.row % 2 ? -1 : 1); // zigue-zague, sem voltar ao começo
      if (q.turn) { assert.equal(p.row, q.row + 1); close(p.z - q.z, 9, 1e-9); assert.ok(Math.abs(p.x - q.x) < 13); }
      assert.ok(Math.hypot(p.x - q.x, p.z - q.z) < 22); // ninguém salta para o outro lado
    });
  }
  for (const [f, L] of [[300, 700], [4, 700], [80, 200]]) { const X = [...Array(L / 10 + 1).keys()].map(i => i * 10).map(x => x + UI.lente(x - f, x < f ? f : L - f, 30, 2.6).d); assert.ok(X.every((x, i) => !i || x > X[i - 1]) && Math.abs(X[0]) < 1e-6 && Math.abs(X[X.length - 1] - L) < 1e-6); } // a lente da barra: mesma ordem, pontas paradas
  assert.ok(UI.domino(xs, 3, 18).w < 60 && UI.domino(xs, 1, 18).w === 162);
});
test('fila em dominó: tela em pé pede mais fileiras que a deitada; fila curta não quebra a conta', () => {
  const xs = [...Array(28).keys()].map(k => k * 6), o = { pitch: 18, depth: 16, high: 9, tilt: 0.6 };
  assert.ok(UI.dominoFit(xs, { ...o, aw: 390, ah: 600 }).rows > UI.dominoFit(xs, { ...o, aw: 1440, ah: 730 }).rows);
  [[0], [0, 6], [0, 6, 12]].forEach(a => assert.equal(UI.dominoFit(a, { ...o, aw: 390, ah: 600 }).at.length, a.length));
});
test('legenda quebrada em linhas não perde nem parte palavras', () => { const s = 'nenhuma informação passa de uma coluna para outra aqui', L = UI.wrapText(s, 20); assert.equal(L.join(' '), s); assert.ok(L.every(x => x.length <= 20)); });

test('touchpad, pinça e roda do mouse não se confundem', () => {
  const ev = (deltaX, deltaY, o = {}) => ({ deltaX, deltaY, deltaMode: 0, ctrlKey: false, wheelDeltaX: -3 * deltaX, wheelDeltaY: -3 * deltaY, ...o }), roda = (y, o) => ev(0, y, { wheelDeltaX: 0, wheelDeltaY: -120 * Math.sign(y), ...o });
  const novo = L => { const k = UI.wheelKind(); return L.map(([t, e]) => k(e, t)); };
  assert.deepEqual(novo([[0, ev(0, 3)], [16, ev(2, 9)], [32, ev(0, 40)], [48, ev(0, 120)], [64, ev(0, 1)]]), Array(5).fill('pad')); // 40 px viram 120 no wheelDelta: continua sendo o mesmo gesto
  assert.deepEqual(novo([[0, roda(100)], [30, roda(100)], [60, roda(-100)], [900, roda(4.000244)]]), Array(4).fill('mouse'));
  assert.deepEqual(novo([[0, ev(0, 3, { deltaMode: 1 })]]), ['mouse']); // Firefox: a roda vem em linhas
  assert.deepEqual(novo([[0, ev(0, -2.5, { ctrlKey: true })]]), ['pinch']);
  assert.deepEqual(novo([[0, ev(1, 6)], [1000, roda(100)], [2000, ev(0, 5)]]), ['pad', 'mouse', 'pad']); // notebook com mouse ligado: alterna sem travar num dos dois
});

console.log('Modo Avançado (nets.js)');
const N = require('../js/contas/nets.js');
const sum = a => a.reduce((x, y) => x + y, 0), frases = M.trainingPairs(M.corpus('mini').join('\n'));
test('RoPE: empurrar as duas palavras juntas não muda a nota', () => { const q = [0.7, -1.2], k = [0.3, 0.9]; [1, 5, 20].forEach(a => close(E.dot(E.rope2(q, a + 2, 1), E.rope2(k, a, 1)), E.dot(E.rope2(q, 2, 1), k), 1e-9)); });
test('quantização: erro de no máximo meio degrau, e 8 bits quase não mudam o modelo', () => {
  const m = M.randomModel(4), A = m.blocks[0].W1; [2, 4, 8].forEach(b => { const r = N.quantMatrix(A, b); r.M.forEach((l, i) => l.forEach((x, j) => assert.ok(Math.abs(x - A[i][j]) <= r.s / 2 + 1e-9))); });
  close(N.lossOf(N.quantize(m, 8), frases, {}), N.lossOf(m, frases, {}), 0.05);
});
test('backpropagation: o gradiente bate com o empurrão medido', () => {
  const m = M.randomModel(3), p = frases[0], t = N.trace(m, p.x, p.y), W = t.P.blocks[0].Wo, e = 1e-5; close(t.loss, N.lossOf(m, [p], {}), 1e-9);
  [[0, 0], [1, 2], [3, 1]].forEach(([i, j]) => { const f = d => { const c = E.deepClone(m); c.blocks[0].Wo[i][j] += d; return N.lossOf(c, [p], {}); }; assert.ok(Math.abs((f(e) - f(-e)) / (2 * e) - W.g[i * W.c + j]) < 1e-5); });
});
test('rascunho: o texto é idêntico ao do modelo sozinho, com qualquer tamanho', () => {
  const m = M.randomModel(6), C = N.bigram(frases, M.VOCAB.length), ini = M.encode('o gato').map(t => t.id), fim = M.ID['.'], um = N.beam(m, ini, 1, {}, fim).best.ids;
  [1, 2, 4].forEach(k => { const s = N.speculate(m, ini, C, k, {}, fim).seq, n = Math.min(s.length, um.length); assert.deepEqual(s.slice(0, n), um.slice(0, n)); });
});
test('feixe: nunca é pior que o caminho único neste exemplo, e guarda só k caminhos', () => { const m = M.randomModel(6), ini = M.encode('o').map(t => t.id), r = N.beam(m, ini, 3, {}, M.ID['.']); assert.ok(r.best.lp >= N.beam(m, ini, 1, {}, M.ID['.']).best.lp - 1e-9); r.levels.slice(1).forEach(l => assert.ok(l.filter(b => b.keep).length <= 3)); });
test('LoRA: começa sem mudar nada e não toca nos pesos originais', () => { const m = M.randomModel(5), antes = JSON.stringify(m), ids = M.encode('o gato bebeu').map(t => t.id), L = N.lora(m, 2), p = E.forward(m, ids, {}).probs[2]; L.probs(ids).forEach((x, i) => close(x, p[i], 1e-6)); for (let i = 0; i < 5; i++) L.trainer.step(); assert.equal(JSON.stringify(m), antes); });
test('especialistas: 2 de 4 por palavra, somando 100%', () => N.arr(N.variant('moe').run(frases[0].x).rec[0].R).forEach(r => { assert.equal(r.filter(x => x > 0).length, 2); close(sum(r), 1, 1e-9); }));
test('Chinchilla: 20 tokens por parâmetro, e o custo fecha', () => { const { N: n, D } = N.chinchilla(6 * 70e9 * 1.4e12); close(D / n, 20, 1e-9); close(n, 70e9, 1e-9); });
test('imagem: 16 pedaços, e cada pixel aparece uma vez só', () => { const g = N.shapeImage(3, E.mulberry32(1)), P = N.patches(g); assert.equal(P.length, 16); assert.equal(sum(P.flat()), sum(g.flat())); });
test('tradutor: treina e acerta frases que nunca viu; quem escreve não vê o futuro', () => {
  const t = N.translator(); t.trainer.all(); assert.ok(t.accuracy() > 0.95); const r = t.translate(N.pair([0, 1, 0, 3, 3]).pt);
  assert.equal(r.words.join(' '), 'the black cat saw the small girl'); r.cross.forEach(l => close(sum(l), 1, 1e-9)); r.masked.forEach((l, i) => l.forEach((x, j) => { if (j > i) assert.equal(x, 0); })); assert.ok(r.self[0][3] > 0);
});
test('BERT: treinar em lote dá o mesmo gradiente que frase por frase', () => {
  const b = N.bert(), S = M.treino().slice(0, 4).map(p => p.x.concat(p.y[p.y.length - 1])), tapa = (s, i) => { const x = s.slice(); x[i] = b.MASK; return x; }, zera = () => b.list.forEach(p => { p.t.g = null; });
  zera(); S.forEach((s, i) => AG.backward(AG.crossEntropy(AG.gather(b.run(tapa(s, i % s.length)).logits, [i % s.length]), [s[i % s.length]]))); const g1 = b.list.map(p => Array.from(p.t.G(), x => x / S.length));
  zera(); AG.backward(b.lote(S.map((s, i) => ({ x: tapa(s, i % s.length), y: s, so: [i % s.length] })))); b.list.forEach((p, i) => p.t.G().forEach((x, j) => assert.ok(Math.abs(x - g1[i][j]) < 1e-6, `${i},${j}: ${x} ≠ ${g1[i][j]}`)));
});
test('BERT: usa o que vem depois da palavra escondida', () => { const b = N.bert(); b.trainer.all(); const ids = s => M.encode(s).map(t => t.id), p = b.guess(ids('o gato bebeu leite .'), 2).probs; assert.equal(N.argmax(p), M.ID['bebeu']); assert.notDeepEqual(p, b.guess(ids('o gato bebeu peixe .'), 2).probs); });
test('assistente: antes das instruções não responde; no fim acerta mais', () => { const a = N.assistant(), certos = raw => N.FACT.filter(f => a.right(f, a.answer(f, { raw }))).length; a.phases[0]().all(); const c0 = certos(true); a.phases.slice(1).forEach(f => f().all()); assert.equal(c0, 0); assert.ok(certos(false) >= 4); });

console.log('Filme do treino e "por dentro"');
test('retratos: começam em 0, terminam no último passo, mais densos no começo', () => { const f = UI.filmSteps(500); assert.equal(f[0], 0); assert.equal(f[f.length - 1], 500); assert.ok(f.every((x, i) => !i || x > f[i - 1])); assert.ok(f[1] - f[0] < f[f.length - 2] - f[f.length - 3]); assert.ok(f.length < 60); });
test('lugar de um número na tabela: posição, limites e recorte que contém a célula', () => {
  const A = [[1, -2, 3], [0.5, 9, -7]], q = UI.place(A, 1, 1); assert.equal(q.rank, 1); assert.equal(q.n, 6); assert.equal(q.min, -7); assert.equal(q.max, 9); assert.deepEqual([q.rows, q.cols], [[0, 2], [0, 3]]);
  const G = Array.from({ length: 30 }, (_, i) => Array.from({ length: 48 }, (_, j) => i * j)); [[0, 0], [29, 47], [15, 20]].forEach(([r, c]) => { const p = UI.place(G, r, c, 8, 8); assert.ok(p.rows[0] <= r && r < p.rows[1] && p.cols[0] <= c && c < p.cols[1]); assert.equal(p.rows[1] - p.rows[0], 8); assert.equal(p.cols[1] - p.cols[0], 8); });
  assert.equal(UI.place([[-Infinity, 2]], 0, 1).n, 1);
});
test('modelo → vetor de pesos → modelo, sem perder nada', () => { const m = M.randomModel(3), b = N.unflatten(m, N.flatten(m)); assert.deepEqual(b.blocks, m.blocks); assert.deepEqual(b.E, m.E); });
test('fatia do erro: passa pelo modelo final, e o caminho volta a ser o modelo certo quando cabe em 2 direções', () => {
  const end = M.randomModel(3), w = N.flatten(end), mk = (a, b) => N.unflatten(end, w.map((v, i) => v + a * Math.sin(i) + b * Math.cos(3 * i))), ms = [mk(3, 0), mk(2, 1), mk(1, 2), end], s = N.slice(ms); close(s.kept, 1, 1e-6); assert.ok(Math.hypot(...s.path[3]) < 1e-9);
  ms.forEach((m, i) => { const r = N.flatten(s.at(...s.path[i])), f = N.flatten(m); assert.ok(r.every((v, j) => Math.abs(v - f[j]) < 1e-6)); });
});

console.log('Vocabulário grande e treino em lote');
const VOC = require('../js/contas/vocab.js');
test('vocabulário: centenas de palavras, sem repetir, e as 30 do mini nos mesmos lugares', () => { assert.ok(M.VOCAB.length > 500); assert.equal(new Set(M.VOCAB).size, M.VOCAB.length); assert.equal(M.CFG.V, 30); M.VOCAB_EMB.forEach((v, i) => assert.equal(M.VOCAB[i], v[0])); });
test('toda palavra aparece no treino pelo menos 3 vezes', () => { const n = {}; M.treino('medio').forEach(p => p.x.concat(p.y[p.y.length - 1]).forEach(i => { n[i] = (n[i] || 0) + 1; })); const poucas = M.VOCAB.filter((w, i) => i && (n[i] || 0) < 3); assert.deepEqual(poucas, []); });
test('toda frase cabe no contexto, só tem palavras conhecidas e não repete palavra seguida', () => M.treino('medio').forEach(p => { assert.ok(p.x.length <= M.CFG.T, p.text); assert.equal(p.unknown.length, 0, p.text); assert.ok(!/(^| )(\S+) \2( |$)/.test(p.text), p.text); }));
test('artigo e nome combinam em todas as frases', () => { const g = {}; Object.values(VOC.NOMES).forEach(x => x.forEach(([w, s]) => { g[w] = s; })); M.treino('medio').forEach(p => p.text.replace(/(^| )(o|a|no|na|do|da|um|uma) (\S+)/g, (_, __, a, w) => { if (g[w]) assert.equal(/a$/.test(a) ? 'f' : 'm', g[w], p.text); })); });
test('todo tema do painel só tem palavras que existem, e nenhuma fica de fora', () => { const s = new Set(M.GRUPOS.flatMap(g => g[1])); s.forEach(w => assert.ok(w in M.ID, w)); assert.equal(s.size, M.VOCAB.length - 1); });
test('trocar de modelo troca o vocabulário: “vaca” só existe do médio em diante', () => { assert.equal(M.encode('vaca')[0].known, false); M.setSize('medio'); assert.equal(M.encode('vaca')[0].known, true); assert.equal(M.encode('constructor')[0].known, false); M.setSize('mini'); assert.equal(M.randomModel(1, 'medio').E.length, M.VOCAB.length); assert.equal(M.randomModel(1).E.length, 30); });
test('treinar em lote dá o mesmo erro e os mesmos gradientes que frase por frase', () => {
  const b = M.treino('medio').slice(0, 9), run = f => { const P = AG.toTensors(M.randomModel(3, 'medio')), e = f(P); return [AG.paramList(P, E.DEFAULT_FLAGS).flatMap(p => Array.from(p.t.g)), e]; };
  const [g1, e1] = run(P => b.reduce((s, p) => { const l = AG.crossEntropy(AG.forward(P, p.x, {}), p.y); AG.backward(l); return s + l.d[0] / 9; }, 0)), [g2, e2] = run(P => { const l = AG.batchLoss(P, b, {}); AG.backward(l); return l.d[0]; });
  close(e1, e2, 1e-9); g1.forEach((v, i) => assert.ok(Math.abs(v / 9 - g2[i]) < 1e-9));
});
test('contagem de parâmetros por peça: bate com o GPT-2 small publicado e com os três modelos daqui', () => {
  assert.equal(UI.paramCount({ V: 50257, d: 768, H: 12, dh: 64, dff: 3072, L: 12, T: 1024, qkvBias: true }).total, 124439808);
  const conta = x => (Array.isArray(x) ? x.reduce((s, y) => s + conta(y), 0) : typeof x === 'number' ? 1 : Object.values(x).reduce((s, y) => s + conta(y), 0));
  Object.keys(M.SIZES).forEach(z => { const m = M.randomModel(1, z); assert.equal(UI.paramCount(Object.assign({ outBias: true }, m.cfg)).total, conta([m.E, m.P, m.blocks, m.lnf, m.bout]), z); });
});
test('e^x rápido: 9 casas certas em toda a faixa', () => { for (let x = 0; x > -42; x -= 0.0137) assert.ok(Math.abs(AG.expNeg(x) / Math.exp(x) - 1) < 1e-9); assert.equal(AG.expNeg(-100), 0); });
test('curva de erro de um peso: o fundo achado é o da curva, e o ponto não é movido', () => {
  const curva = (c, f) => Array.from({ length: 25 }, (_, i) => { const x = 1 + 1.2 * (i - 12) / 12; return [x, f(x - c)]; }), q = UI.vale(curva(1.33, x => 2 + x * x));
  close(q.fundo, 1.33, 1e-6); close(q.lo, 2, 1e-6); close(q.here, 2 + 0.33 ** 2, 1e-9); assert.ok(q.marca && !q.perto && !q.borda && !q.flat);
  assert.ok(UI.vale(curva(1.02, x => x * x)).perto); assert.ok(UI.vale(curva(9, x => x * x)).borda); assert.ok(UI.vale(curva(1.33, x => x * x / 1000)).flat);
});
test('amostra do treino passa pela lista inteira', () => { const a = UI.espalha([...Array(4000).keys()], 512); assert.equal(new Set(a).size, 512); assert.ok(a[0] === 0 && a[511] > 3980); assert.equal(UI.espalha([1, 2], 5).length, 2); });
test('erro em lote = erro pelo forward completo', () => { const m = M.randomModel(2, 'medio'), b = M.treino('medio').slice(0, 6); let s = 0, n = 0; b.forEach(p => { const t = E.forward(m, p.x); p.y.forEach((y, i) => { s -= Math.log(t.probs[i][y]); n++; }); }); close(require('../js/contas/nets.js').lossOf(m, b, {}), s / n, 1e-9); });
test('linhas mostradas: as da frase sempre entram, sem repetir e na ordem da tabela', () => { const r = UI.pickRows(549, [500, 3, 0, 3], [7, 900, 8, 9, 10], 6); assert.deepEqual(r, [0, 3, 7, 8, 9, 500]); assert.equal(UI.pickRows(30, [1], [], 30).length, 30); assert.equal(UI.pickRows(549, [], [], 10).length, 10); });
test('o modelo médio aprende o que cada um faz', () => {
  const Z = M.SIZES.medio, pares = M.treino('medio'), P = AG.toTensors(M.randomModel(7, 'medio')), opt = new AG.Optimizer(AG.paramList(P, E.DEFAULT_FLAGS), { lr: Z.lr, wd: 0.01 }), rng = E.mulberry32(5);
  for (let k = 0; k < Z.steps; k++) { opt.zeroGrad(); AG.backward(AG.batchLoss(P, M.lote(pares, rng), {})); opt.o.lr = Z.lr * Math.min(1, (k + 1) / 20) * (1 - 0.9 * k / Z.steps); opt.step(); }
  M.setSize('medio'); const m = AG.fromTensors(P, M.cfgOf('medio')), top = s => { const ids = M.encode(s).map(t => t.id), p = E.forward(m, ids).probs[ids.length - 1]; return M.VOCAB[p.indexOf(Math.max(...p))]; };
  const r = ['o gato bebeu', 'o menino depositou', 'o menino sentou no', 'o pássaro', 'o sol', 'a professora ensinou', 'o menino tem dois', 'a vaca comeu'].map(top); M.setSize('mini'); console.log('     ', r.join(' · ')); assert.deepEqual(r.slice(0, 7), ['leite', 'dinheiro', 'banco', 'voou', 'brilhou', 'matemática', 'gatos']);
});

console.log('Páginas');
test('cada cena sabe a sua seção; etapa solta não inventa uma', () => { const f = UI.secaoDe; assert.deepEqual(['mapa', 'm_mapa', 'intro', 'm_historia', 'faq', 'm_lab', 'vit3d', 'camadas'].map(f), ['mapa', 'mapa', 'historia', 'historia', 'duvidas', 'lab', 'avancado', 'camadas']); assert.deepEqual(['camada', 'qkv', 'inicio', '', undefined].map(f), [null, null, null, null, null]); });
test('mudar de parada, aba ou passo é a mesma página; mudar de modelo ou seção é outra', () => { const p = UI.pagina, igual = (a, b) => assert.equal(p(a), p(b)), outra = (a, b) => assert.notEqual(p(a), p(b)); igual('vit-mapa', 'vit-mapa-b1-at'); igual('gpt-lab-lente', 'gpt-lab-cache'); igual('gpt-cena-qkv-1-2', 'gpt-cena-qkv-2-1'); igual('comparar-vit-swin', 'comparar-gpt-bert'); outra('vit-mapa', 'swin-mapa'); outra('gpt-mapa', 'gpt-lab-lente'); outra('gpt-cena-qkv-1-1', 'gpt-cena-mlp-1-1'); outra('', 'gpt-mapa'); });
test('camada, parada do mapa e passo do Espaço: mesmo bloco, a norma prepara a conta seguinte, experimento fica sem lugar', () => {
  const C = [['pos', 'Entrada'], ['b1-n1', 'B1'], ['b1-qkv', 'B1'], ['b1-nota', 'B1'], ['b1-soft', 'B1'], ['b1-mist', 'B1'], ['b1-n2', 'B1'], ['b1-w1', 'B1'], ['b1-soma2', 'B1'], ['logit', 'Saída'], ['prob', 'Saída'], ['casa', 'Treino']].map(([id, reg]) => ({ id, reg }));
  const P = [['img', 'pos'], ['emb', 'pos'], ['qkv', 'b1-qkv'], ['at', 'b1-soft'], ['soma', 'b1-mist'], ['mlp', 'b1-w1'], ['saida', 'prob']].map(([id, cap]) => ({ id, cap }));
  const e = UI.elos(P, C, [{ onde: 'pos' }, { onde: 'b1-n1..b1-soma2' }, {}, { onde: { cam: 'pos', parada: 'img' } }]);
  assert.deepEqual(e.par.map(i => (i < 0 ? null : P[i].id)), ['emb', 'qkv', 'qkv', 'at', 'at', 'soma', 'mlp', 'mlp', 'mlp', 'saida', 'saida', null]);
  assert.deepEqual(e.esp, [0, 1, 1, 1, 1, 1, 1, 1, 1, -1, -1, -1]); assert.equal(e.passos[2], null); assert.equal(P[e.passos[3].par].id, 'img'); assert.equal(e.chega[9], 1);
  const pos = UI.elos([{ id: 's', cap: 'x-mist' }], [{ id: 'x-qkv', reg: 'X' }, { id: 'x-mist', reg: 'X' }, { id: 'x-n1', reg: 'X' }], []); assert.deepEqual(pos.par, [0, 0, 0]); // norma depois da soma fica com a soma
  assert.throws(() => UI.elos(P, C, [{ onde: 'nada' }]), /não existe/);
});
test('índice: W_Q e b_O viram letra e índice; o resto do texto fica como está', () => { assert.deepEqual(UI.indices('por W_O + b_O.'), [['por W', false], ['O', true], [' + b', false], ['O', true], ['.', false]]); assert.deepEqual(UI.indices('W_Q1'), [['W', false], ['Q1', true]]); assert.deepEqual(UI.indices('gato_2 e [CLS]'), [['gato_2 e [CLS]', false]]); });
test('título da aba: seção, modelo e site', () => { const t = h => UI.titulo(h, m => ({ gpt: 'GPT', vit: 'ViT' })[m]); assert.equal(t(''), 'Transformer 3D'); assert.equal(t('vit-mapa-b1-at'), 'Mapa · ViT · Transformer 3D'); assert.equal(t('gpt-duvidas-qkv'), 'Dúvidas · GPT · Transformer 3D'); assert.equal(t('comparar-vit-swin'), 'Comparar modelos · Transformer 3D'); });

console.log(`\n${pass} passaram, ${fail} falharam`);
process.exit(fail ? 1 : 0);
