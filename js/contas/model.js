/* Transformer Playground — o modelo didático.
   Arquitetura fixa: d_model = 4, 2 cabeças com d_k = 2 (Q e K de cada cabeça são vetores 2D,
   plotáveis sem projeção), MLP 4 → 8 → 4, 2 blocos, contexto de até 8 tokens. O mini conhece 30 palavras; o médio e o grande, todas as de vocab.js.
   Os pesos "manuais" foram escritos à mão para fins didáticos. Eles NÃO foram aprendidos.
   O modo Treinamento treina esta mesma arquitetura de verdade, a partir de pesos aleatórios. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'), require('./vocab.js'));
  else root.TPM = factory(root.TPE, root.TPV);
})(typeof self !== 'undefined' ? self : this, function (E, VOC) {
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
  // As 30 do mini vêm primeiro, com os mesmos IDs em todos os tamanhos; as outras entram na ordem dos grupos de vocab.js.
  const TEXTO = VOC.build(), basicas = new Set(VOCAB_EMB.map(v => v[0])), POUCAS = basicas.size;
  const VOCAB = [...basicas].concat([...TEXTO.uso.keys()].filter(w => !basicas.has(w)));
  const ID = Object.fromEntries(VOCAB.map((w, i) => [w, i]));
  const CFG = { V: POUCAS, d: 4, H: 2, dh: 2, dff: 8, L: 2, T: 8 };
  // Com d = 4 não cabem centenas de palavras: medido, o mini erra quase tudo mesmo treinando dez vezes mais. Por isso ele fica com 30.
  // Tamanhos que o site sabe treinar no navegador. d_k fica sempre 2 (cada cabeça cabe num plano) e H·d_k = d.
  const SIZES = {
    mini: { name: 'mini', d: 4, H: 2, dh: 2, dff: 8, L: 2, V: POUCAS, steps: 500, lr: 0.03 },
    medio: { name: 'médio', d: 8, H: 4, dh: 2, dff: 32, L: 2, V: VOCAB.length, steps: 1200, lr: 0.03 },
    grande: { name: 'grande', d: 12, H: 6, dh: 2, dff: 48, L: 3, V: VOCAB.length, steps: 1000, lr: 0.02 },
  };
  const cfgOf = size => { const z = SIZES[size] || SIZES.mini; return Object.assign({}, CFG, { V: z.V, d: z.d, H: z.H, dh: z.dh, dff: z.dff, L: z.L, size: size in SIZES ? size : 'mini' }); };

  /* ---------- o que o modelo da tela conhece ---------- */
  let size = 'mini'; // quem troca o modelo da tela chama setSize; tudo que depende do vocabulário pergunta daqui
  const setSize = z => { size = z in SIZES ? z : 'mini'; }, nV = () => SIZES[size].V, pequeno = z => SIZES[z].V === POUCAS;
  // frases que as telas mostram. Fazem parte do treino, e só usam palavras que o modelo conhece
  const VITRINE = VOC.VITRINE.map(s => s + ' .'), corpus = (z = size) => (pequeno(z) ? VITRINE.slice(0, 16) : VITRINE);
  const TREINO = {}; // tudo que o modelo lê no treino: 16 frases no mini, milhares nos outros
  const treino = (z = size) => { const k = pequeno(z) ? 'mini' : 'muitas'; return TREINO[k] || (TREINO[k] = trainingPairs((k === 'mini' ? corpus(z) : TEXTO.frases).join('\n'), SIZES[z].V)); };
  // o lote de um passo: o mini lê tudo a cada passo; os outros sorteiam 16 frases, como nos modelos de verdade
  const LOTE = 16, lote = (pares, rng) => (pares.length <= LOTE ? pares : Array.from({ length: LOTE }, () => pares[Math.floor(rng() * pares.length)]));
  // palavras de grupos variados, para as telas em que o vocabulário inteiro não cabe
  const MOSTRA = VOCAB.slice(1, POUCAS).concat('vaca leão coelho pássaro macaco mãe professora médico rei pão queijo banana maçã café suco escola praia hospital cidade casa carro avião bola livro camisa violão correu voou leu comprou dormiu feliz grande azul sol'.split(' ')).map(w => ID[w]);

  // temas do painel de palavras; os verbos são os que terminam em -ou, -eu, -iu e -am, mais alguns
  const ditas = new Set(VOC.TEMAS.flatMap(t => t[1])), resto = VOCAB.slice(1).filter(w => !ditas.has(w)), verbo = w => (/(ou|eu|iu|am)$/.test(w) && w !== 'eu') || 'tem gosta come bebe mora quer foi é está'.split(' ').includes(w);
  const GRUPOS = VOC.TEMAS.slice(0, 2).concat([['ações', resto.filter(verbo)]], VOC.TEMAS.slice(2), [['ligações e outras', resto.filter(w => !verbo(w))]]);

  function encode(text, V = nV()) {
    return E.wordTokenize(text).map(w => { const known = Object.prototype.hasOwnProperty.call(ID, w) && ID[w] < V; return { word: w, id: known ? ID[w] : 0, known }; });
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
  function trainingPairs(corpus, V) {
    return corpus.split('\n').map(s => s.trim()).filter(Boolean).map(s => {
      const toks = encode(s, V).slice(0, CFG.T + 1);
      return { text: s, tokens: toks, x: toks.slice(0, -1).map(t => t.id), y: toks.slice(1).map(t => t.id), unknown: toks.filter(t => !t.known).map(t => t.word) };
    }).filter(p => p.x.length >= 1);
  }

  return { DIM_NAMES, VOCAB, VOCAB_EMB, ID, CFG, SIZES, cfgOf, setSize, nV, corpus, treino, lote, LOTE, MOSTRA, GRUPOS, encode, manualModel, randomModel, trainingPairs };
});
