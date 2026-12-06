/* Transformer Playground — o modelo didático.
   Arquitetura fixa: d_model = 4, 2 cabeças com d_k = 2 (Q e K de cada cabeça são vetores 2D,
   plotáveis sem projeção), MLP 4 → 8 → 4, 2 blocos, contexto de até 8 tokens, vocabulário de 30 palavras.
   Os pesos "manuais" foram escritos à mão para fins didáticos. Eles NÃO foram aprendidos.
   O modo Treinamento treina esta mesma arquitetura de verdade, a partir de pesos aleatórios. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'));
  else root.TPM = factory(root.TPE);
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';

  // Dimensões do embedding manual: [ser vivo, comida/bebida, ação, lugar/dinheiro]
  const DIM_NAMES = ['ser vivo', 'comida', 'ação', 'lugar/$'];
  const VOCAB_EMB = [
    ['<unk>', [0, 0, 0, 0]],
    ['o', [0.15, 0, -0.5, 0.1]],
    ['a', [0.15, 0, -0.5, -0.05]],
    ['gato', [1.0, 0.1, -0.2, -0.1]],
    ['cachorro', [0.9, 0.2, -0.25, 0.1]],
    ['menino', [0.8, -0.2, -0.1, 0.3]],
    ['menina', [0.8, -0.25, -0.1, 0.4]],
    ['bebeu', [0.1, 0.5, 1.0, -0.2]],
    ['comeu', [0.1, 0.65, 0.9, -0.1]],
    ['viu', [0.25, -0.1, 0.9, 0.1]],
    ['sentou', [0.2, -0.3, 0.8, 0.5]],
    ['guardou', [0, -0.2, 0.8, 0.6]],
    ['depositou', [-0.1, -0.3, 0.7, 0.9]],
    ['leite', [0, 1.0, 0.1, -0.2]],
    ['água', [-0.1, 0.9, 0.1, 0.1]],
    ['peixe', [0.4, 0.9, 0, -0.1]],
    ['ração', [0.2, 0.9, 0, 0.05]],
    ['banco', [-0.1, -0.1, 0, 0.9]],
    ['praça', [-0.2, -0.2, 0, 0.8]],
    ['parque', [-0.1, -0.05, 0.1, 0.8]],
    ['dinheiro', [-0.2, 0.1, 0, 1.0]],
    ['no', [0, 0, -0.45, 0.4]],
    ['na', [0, 0, -0.45, 0.3]],
    ['da', [0, 0, -0.4, 0.2]],
    ['do', [0, 0, -0.4, 0.25]],
    ['e', [0, 0, -0.3, 0]],
    ['gosta', [0.3, 0.3, 0.7, 0]],
    ['de', [0, 0, -0.35, 0.1]],
    ['bebe', [0.1, 0.5, 0.95, -0.2]],
    ['.', [-0.3, -0.3, -0.3, -0.3]],
  ];
  const VOCAB = VOCAB_EMB.map(v => v[0]);
  const ID = Object.fromEntries(VOCAB.map((w, i) => [w, i]));
  const CFG = { V: VOCAB.length, d: 4, H: 2, dh: 2, dff: 8, L: 2, T: 8 };
  // Tamanhos que o site sabe treinar no navegador. d_k fica sempre 2 (cada cabeça cabe num plano) e H·d_k = d.
  const SIZES = {
    mini: { name: 'mini', d: 4, H: 2, dh: 2, dff: 8, L: 2, steps: 500, lr: 0.03 },
    medio: { name: 'médio', d: 8, H: 4, dh: 2, dff: 32, L: 2, steps: 400, lr: 0.02 },
    grande: { name: 'grande', d: 12, H: 6, dh: 2, dff: 48, L: 3, steps: 400, lr: 0.02 },
  };
  const cfgOf = size => { const z = SIZES[size] || SIZES.mini; return Object.assign({}, CFG, { d: z.d, H: z.H, dh: z.dh, dff: z.dff, L: z.L, size: size in SIZES ? size : 'mini' }); };

  const CORPUS = [
    'o gato bebeu leite .',
    'o gato comeu peixe .',
    'o gato gosta de peixe .',
    'o cachorro bebeu água .',
    'o cachorro comeu ração .',
    'o cachorro gosta de ração .',
    'a menina bebeu leite .',
    'o menino bebeu água .',
    'a menina comeu peixe .',
    'o gato viu o cachorro .',
    'o cachorro viu o gato .',
    'a menina viu o gato no parque .',
    'o menino sentou no banco da praça .',
    'a menina sentou no banco do parque .',
    'o menino depositou dinheiro no banco .',
    'a menina guardou dinheiro no banco .',
  ].join('\n');

  function encode(text) {
    const words = E.wordTokenize(text);
    return words.map(w => ({ word: w, id: ID[w] != null ? ID[w] : 0, known: ID[w] != null }));
  }

  // Pesos manuais. Cada cabeça foi desenhada para olhar certas dimensões (ver comentários).
  function manualModel() {
    const Em = VOCAB_EMB.map(v => v[1].slice());
    const P = [];
    for (let p = 0; p < CFG.T; p++) P.push([0.25 * Math.sin(0.9 * p), 0.25 * Math.cos(0.9 * p) - 0.25, 0.15 * Math.sin(0.45 * p), 0.15 * Math.cos(0.45 * p) - 0.15].map(x => +x.toFixed(3)));
    const ln = () => ({ g: [1, 1, 1, 1], b: [0, 0, 0, 0] });
    const blocks = [
      { // Bloco 1
        ln1: ln(), ln2: ln(),
        heads: [
          // cabeça 1: Query lê "ação", Key lê "ser vivo"  → verbos tendem a olhar para quem age
          { Wq: [[0, 0], [0, 0], [1.6, 0], [0, 0.8]], Wk: [[1.6, 0], [0, 0], [0, 0], [0, 0.8]], Wv: [[1, 0], [0, 1], [0, 0], [0, 0]] },
          // cabeça 2: Query lê "comida" e "lugar", Key lê "ação" → objetos e lugares tendem a olhar para o verbo
          { Wq: [[0, 0], [1.4, 0], [0, 0], [1.0, 0.6]], Wk: [[0, 0], [0, 0], [1.4, 0], [0, 0.6]], Wv: [[0, 0], [0, 0], [1, 0], [0, 1]] },
        ],
        Wo: [[0.6, 0, 0, 0], [0, 0.6, 0, 0], [0, 0, 0.6, 0], [0, 0, 0, 0.6]], bo: [0, 0, 0, 0],
        W1: [[1, 0, 0, 0, -1, 0, 0, 0], [0, 1, 0, 0, 0, -1, 0, 0], [0, 0, 1, 0, 0, 0, -1, 0], [0, 0, 0, 1, 0, 0, 0, -1]],
        b1: [0, 0, 0, 0, 0, 0, 0, 0],
        W2: [[0.3, 0, 0.15, 0], [0, 0.3, 0, 0], [0, 0.1, 0.3, 0], [0, 0, 0, 0.3], [-0.3, 0, 0, 0], [0, -0.3, 0, 0], [0, 0, -0.3, 0], [0, 0, 0, -0.3]],
        b2: [0, 0, 0, 0],
      },
      { // Bloco 2
        ln1: ln(), ln2: ln(),
        heads: [
          // cabeça 1: Query lê "lugar", Key lê "comida"+"ação"
          { Wq: [[0, 0.5], [0, 0], [0, 0], [1.2, 0]], Wk: [[0, 0.5], [0.8, 0], [0.8, 0], [0, 0]], Wv: [[0.7, 0.3], [0, 0], [0, 0], [0.3, 0.7]] },
          // cabeça 2: Query e Key leem "ser vivo" com sinais opostos → evita tokens parecidos
          { Wq: [[1.2, 0], [0, 0], [0, 0.8], [0, 0]], Wk: [[-1.2, 0], [0, 0], [0, 0.8], [0, 0]], Wv: [[0, 0], [0.8, 0], [0, 0.8], [0, 0]] },
        ],
        Wo: [[0.5, 0, 0, 0.2], [0, 0, 0, 0.5], [0, 0.5, 0, 0], [0, 0, 0.5, 0]], bo: [0, 0, 0, 0],
        W1: [[1, 0, 0, 0, -1, 0, 0, 0], [0, 1, 0, 0, 0, -1, 0, 0], [0, 0, 1, 0, 0, 0, -1, 0], [0, 0, 0, 1, 0, 0, 0, -1]],
        b1: [-0.1, -0.1, -0.1, -0.1, -0.1, -0.1, -0.1, -0.1],
        W2: [[0.25, 0, 0, 0], [0, 0.25, 0, 0], [0, 0, 0.25, 0], [0, 0, 0, 0.25], [-0.25, 0, 0, 0], [0, -0.25, 0, 0], [0, 0, -0.25, 0], [0, 0, 0, -0.25]],
        b2: [0, 0, 0, 0],
      },
    ];
    return {
      cfg: Object.assign({ origin: 'manual' }, CFG), E: Em, P, blocks,
      lnf: ln(), Wout: E.transpose(Em), bout: new Array(CFG.V).fill(0),
    };
  }

  // Inicialização aleatória (para treinar de verdade). Semente fixa = resultado reprodutível.
  function randomModel(seed = 7, size = 'mini') {
    const rng = E.mulberry32(seed), R = (r, c, s) => E.randMatrix(r, c, rng, s), C = cfgOf(size);
    const { V, d, dh, dff, L, T, H } = C;
    const ln = () => ({ g: new Array(d).fill(1), b: new Array(d).fill(0) });
    const blocks = [];
    for (let l = 0; l < L; l++) blocks.push({
      ln1: ln(), ln2: ln(),
      heads: Array.from({ length: H }, () => ({ Wq: R(d, dh, 0.5), Wk: R(d, dh, 0.5), Wv: R(d, dh, 0.5) })),
      Wo: R(H * dh, d, 0.5 / Math.sqrt(2 * L)), bo: new Array(d).fill(0),
      W1: R(d, dff, 0.5), b1: new Array(dff).fill(0), W2: R(dff, d, 0.35 / Math.sqrt(2 * L)), b2: new Array(d).fill(0),
    });
    return { cfg: Object.assign({ origin: 'random', seed }, C), E: R(V, d, 0.5), P: R(T, d, 0.1), blocks, lnf: ln(), Wout: R(d, V, 0.5), bout: new Array(V).fill(0) };
  }

  // Sequências de treino: cada frase vira (entrada = tokens[0..n-2], alvo = tokens[1..n-1]).
  function trainingPairs(corpus) {
    return corpus.split('\n').map(s => s.trim()).filter(Boolean).map(s => {
      const toks = encode(s).slice(0, CFG.T + 1);
      return { text: s, tokens: toks, x: toks.slice(0, -1).map(t => t.id), y: toks.slice(1).map(t => t.id), unknown: toks.filter(t => !t.known).map(t => t.word) };
    }).filter(p => p.x.length >= 1);
  }

  return { DIM_NAMES, VOCAB, VOCAB_EMB, ID, CFG, SIZES, cfgOf, CORPUS, encode, manualModel, randomModel, trainingPairs };
});
