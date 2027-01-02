/* Transformer 3D — dois modelos lado a lado, peça por peça. O que os dois têm igual fica apagado; o que muda fica aceso.
   Os desenhos mostram só a estrutura (quem pode olhar para quem, onde cortam as janelas), nunca um valor inventado.
   Cada peça: [nome, a do primeiro, a do segundo, o que muda ('' = igual), desenho a, desenho b, endereço a, endereço b]. Endereços: links.js. */
(function () {
  'use strict';
  const K = W.kit, B = W.MB, { el, mix } = W.svg, range = n => [...Array(n).keys()], tx = (...a) => K.tx(...a), AMA = '#FDE68A', CLARO = '#EAF0FF', CINZA = '#8A94B8', ROSA = '#F472B6';
  const G = { nome: 'GPT', ano: 2018, cor: '#22D3EE' }, MD = id => W.MODELOS[id] || G;
  const PARES = {
    'gpt-bert': { m: ['gpt', 'bert'], q: 'Os dois leem frases com as mesmas peças. Por que um escreve e o outro só completa?', foot: 'Os dois mini-modelos deste site, que seguem o GPT-2 e o BERT publicados.', refs: [['GPT-2, 2019', 'https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf'], ['BERT, 2018', 'https://arxiv.org/abs/1810.04805']], L: [
      ['Entrada', 'a frase até aqui', 'a frase com um buraco', 'O GPT recebe o começo e continua. O BERT recebe a frase inteira, com uma palavra trocada por [MASK].', 'ate', 'buraco', 'gpt-mapa-texto', 'bert-mapa-entrada'],
      ['Posição', 'aprendida, somada', 'aprendida, somada', '', null, null, 'gpt-mapa-posicao', 'bert-mapa-emb'],
      ['Quem olha para quem', 'só para trás', 'para os dois lados', 'É a diferença que decide tudo. No GPT, olhar para a frente seria ver a resposta. No BERT não há o que esconder: a resposta já está tapada.', 'causal', 'todos', 'gpt-mapa-bloco-1-atencao', 'bert-mapa-b1-at'],
      ['A conta da atenção', 'Q, K e V', 'Q, K e V', '', null, null, 'gpt-mapa-bloco-1-q-k-v', 'bert-mapa-b1-qkv'],
      ['Normalização', 'antes de cada camada', 'depois de cada soma', 'O BERT segue o desenho de 2017. O GPT-2 passou a norma para antes, o que deixa o treino mais estável em redes fundas.', 'pre', 'post', 'gpt-mapa-bloco-1-norm-1', 'bert-mapa-b1-qkv'],
      ['Rede densa', 'abre, GELU, fecha', 'abre, GELU, fecha', '', null, null, 'gpt-mapa-bloco-1-mlp-expansao', 'bert-mapa-b1-mlp'],
      ['Saída', 'a próxima palavra', 'a palavra tapada', 'O GPT responde na última posição e põe a resposta na entrada: por isso escreve textos. O BERT responde no lugar do buraco e para.', 'prox', 'nolugar', 'gpt-mapa-proximo-token', 'bert-mapa-saida'],
      ['Treino', 'prever cada próxima', 'tapar 15% e adivinhar', 'Nenhum dos dois precisa de gente marcando respostas: o próprio texto serve de gabarito. Muda qual palavra é escondida.', 'prox', 'buraco', 'gpt-treino-1', 'bert-treino-1']] },
    'vit-swin': { m: ['vit', 'swin'], q: 'Os dois cortam a foto em pedaços. Quem conversa com quem?', foot: 'Tamanhos dos mini-modelos deste site. Nos publicados, o ViT-B/16 usa pedaços de 16 × 16 pontos e o Swin, de 4 × 4 com janelas de 7 × 7 pedaços.', refs: [['ViT, 2020', 'https://arxiv.org/abs/2010.11929'], ['Swin, 2021', 'https://arxiv.org/abs/2103.14030']], L: [
      ['Pedaços', '16 pedaços de 8 × 8', '64 pedaços de 4 × 4', 'O Swin começa mais perto da foto, com pedacinhos. Dá mais detalhe, e sairia caro se todos olhassem para todos.', 'corte4', 'corte8', 'vit-mapa-ped', 'swin-mapa-ped'],
      ['Posição', 'somada na entrada', 'dentro da atenção', 'No ViT cada lugar da foto tem um vetor. No Swin cada distância entre dois pedaços tem um número, somado à nota da atenção.', null, null, 'vit-mapa-emb', 'swin-camadas-b1-vies'],
      ['Bloco 1: quem olha para quem', 'todos para todos', 'só dentro da janela', 'Cada cor é um grupo que conversa. No ViT a foto inteira é um grupo só; no Swin são quatro.', 'tudo', 'janela', 'vit-mapa-b1-at', 'swin-mapa-jan'],
      ['Bloco 2: quem olha para quem', 'todos de novo', 'as janelas andam', 'As janelas novas atravessam as antigas. É assim que a notícia passa de uma para a outra sem olhar a foto inteira.', 'tudo', 'desloca', 'vit-mapa-b2-at', 'swin-mapa-des'],
      ['Norma e rede densa', 'norma antes, GELU', 'norma antes, GELU', '', null, null, 'vit-mapa-b1-mlp', 'swin-mapa-b1-mlp'],
      ['No meio do caminho', 'continuam 16 pedaços', '64 viram 16', 'O Swin cola cada 2 × 2 vizinhos num só. Vai do detalhe ao todo, como as redes convolucionais.', 'corte4', 'funde', 'vit-mapa-b1-mlp', 'swin-mapa-fus'],
      ['Quem dá a resposta', 'a peça [CLS]', 'a média dos pedaços', 'O ViT põe uma peça a mais na fila só para resumir. O Swin tira a média de todos no fim.', 'cls', 'media', 'vit-mapa-saida', 'swin-mapa-saida'],
      ['Treino', 'fotos com o nome certo', 'fotos com o nome certo', '', null, null, 'vit-treino-1', 'swin-treino-1']] },
    'gpt-mixtral': { m: ['gpt', 'mixtral'], q: 'Os dois escrevem a próxima palavra. O que mudou por dentro?', foot: 'Os dois mini-modelos deste site. O Mixtral publicado divide K e V entre as cabeças; o nosso não.', refs: [['Mixtral, 2024', 'https://arxiv.org/abs/2401.04088'], ['RoPE, 2021', 'https://arxiv.org/abs/2104.09864'], ['RMSNorm, 2019', 'https://arxiv.org/abs/1910.07467']], L: [
      ['Entrada', 'a frase até aqui', 'a frase até aqui', '', null, null, 'gpt-mapa-texto', 'mixtral-mapa-ent'],
      ['Posição', 'um vetor somado', 'um giro em Q e K', 'No GPT-2 cada lugar da frase tem um vetor. No Mixtral, Q e K giram conforme o lugar, e o que conta é a distância entre as palavras.', 'soma', 'giro', 'gpt-mapa-posicao', 'mixtral-camadas-b-qkv'],
      ['Quem olha para quem', 'só para trás', 'só para trás', '', 'causal', 'causal', 'gpt-mapa-bloco-1-atencao', 'mixtral-mapa-b-at'],
      ['Normalização', 'LayerNorm', 'RMSNorm', 'As duas vêm antes de cada camada. A RMSNorm não tira a média, só acerta o tamanho: uma conta a menos.', null, null, 'gpt-mapa-bloco-1-norm-1', 'mixtral-mapa-b-qkv'],
      ['Rede densa', 'uma, para todas', 'oito, e só duas ligadas', 'É a peça que dá nome ao modelo. Um roteador escolhe dois especialistas por palavra; os outros seis nem são calculados.', 'uma', 'oito', 'gpt-mapa-bloco-1-mlp-expansao', 'mixtral-mapa-esp'],
      ['Ativação', 'GELU', 'SwiGLU', 'Na SwiGLU, um caminho passa pela curva Swish e vira a comporta, que decide quanto de cada número do outro caminho passa.', null, null, 'gpt-mapa-bloco-1-mlp-expansao', 'mixtral-avancado-swiglu'],
      ['Saída', 'a próxima palavra', 'a próxima palavra', '', null, null, 'gpt-mapa-proximo-token', 'mixtral-mapa-saida']] },
    'original-gpt': { m: ['original', 'gpt'], q: 'O GPT é um pedaço do Transformer de 2017. O que ficou e o que saiu?', foot: 'Os dois mini-modelos deste site. O GPT segue o GPT-2.', refs: [['Transformer, 2017', 'https://arxiv.org/abs/1706.03762'], ['GPT, 2018', 'https://cdn.openai.com/research-covers/language-unsupervised/language_understanding_paper.pdf']], L: [
      ['Torres', 'encoder e decoder', 'só o decoder', 'Para traduzir, uma torre lê e a outra escreve. Para continuar um texto, ler e escrever são a mesma coisa: basta uma.', 'duas', 'umatorre', 'original-mapa', 'gpt-mapa'],
      ['Posição', 'ondas fixas', 'vetor aprendido', 'As ondas de seno e cosseno são uma fórmula. No GPT, o vetor de cada lugar é aprendido no treino.', 'onda', 'soma', 'original-mapa-e-emb', 'gpt-mapa-posicao'],
      ['Quem escreve olha para', 'só para trás', 'só para trás', '', 'causal', 'causal', 'original-mapa-d-at', 'gpt-mapa-bloco-1-atencao'],
      ['Ponte entre as torres', 'atenção cruzada', 'não tem', 'O decoder pergunta e o encoder responde. Sem encoder não há a quem perguntar, e a camada some.', 'ponte', 'nada', 'original-mapa-x-at', 'gpt-mapa-bloco-1-residual-1'],
      ['Normalização', 'depois de cada soma', 'antes de cada camada', 'O GPT-2 passou a norma para antes, o que deixa o treino mais estável em redes fundas.', 'post', 'pre', 'original-mapa-e-qkv', 'gpt-mapa-bloco-1-norm-1'],
      ['Rede densa', 'ReLU', 'GELU', 'O desenho é o mesmo: abre, dobra e fecha. A GELU dobra a curva com suavidade, em vez do canto da ReLU.', 'relu', 'gelu', 'original-mapa-e-mlp', 'gpt-mapa-bloco-1-mlp-expansao'],
      ['Saída', 'a próxima, em inglês', 'a próxima palavra', 'A conta é a mesma: uma nota por palavra e um softmax. Muda a tarefa, traduzir ou continuar.', null, null, 'original-mapa-saida', 'gpt-mapa-proximo-token']] },
  };

  /* ---------- desenhos da estrutura: quadrado de lado l ---------- */
  const CJ = ['#60A5FA', ROSA, '#FACC15', '#34D399'], fio = (g, d, cor = CLARO, o = {}) => el('path', Object.assign({ d, stroke: cor, 'stroke-width': 3, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, o), g);
  const quadro = (g, n, x, y, l, f) => { const c = l / n; range(n * n).forEach(p => { const v = f(p / n | 0, p % n); K.box(g, x + (p % n) * c, y + (p / n | 0) * c, c - 2, c - 2, { fill: v || '#1A2347', rx: Math.min(4, c / 5) }); }); };
  const linha = (g, n, x, y, l, f) => { const c = l / n; range(n).forEach(i => { const v = f(i); K.box(g, x + i * c + 1, y + l / 2 - c / 2, c - 4, c - 4, { fill: v === '?' ? '#0D1430' : v || '#2A3560', stroke: v === '?' ? AMA : 'none', 'stroke-width': 2.5, 'stroke-dasharray': '5 4', rx: 5 }); }); };
  const pilha = (g, x, y, l, L) => L.forEach(([s, cor, op], i) => { const h = l / L.length, b = K.box(g, x + l * 0.08, y + i * h + 3, l * 0.84, h - 9, { fill: mix('#0D1430', cor, 0.4), stroke: cor, 'stroke-width': 2, rx: 6 }); if (op) b.setAttribute('opacity', op); tx(g, s, x + l / 2, y + i * h + h / 2 - 1.5, { size: 13, weight: 700, fill: CLARO }); });
  const curva = (g, x, y, l, f) => { fio(g, `M ${x} ${y + l * 0.7} h ${l} M ${x + l / 2} ${y + 4} v ${l - 8}`, '#3A4670', { 'stroke-width': 1.5 }); fio(g, range(41).map(i => { const v = -3 + i * 0.15; return `${i ? 'L' : 'M'}${(x + i * l / 40).toFixed(1)} ${(y + l * 0.7 - f(v) * l * 0.2).toFixed(1)}`; }).join(' '), '#A3E635', { 'stroke-width': 4 }); };
  const DES = {
    causal: (g, x, y, l) => quadro(g, 6, x, y, l, (i, j) => (j <= i ? ROSA : null)), todos: (g, x, y, l) => quadro(g, 6, x, y, l, () => ROSA),
    ate: (g, x, y, l) => linha(g, 5, x, y, l, i => (i < 3 ? '#60A5FA' : '#141C3C')), buraco: (g, x, y, l) => linha(g, 5, x, y, l, i => (i === 2 ? '?' : '#60A5FA')), prox: (g, x, y, l) => linha(g, 5, x, y, l, i => (i < 4 ? '#60A5FA' : '#4ADE80')), nolugar: (g, x, y, l) => linha(g, 5, x, y, l, i => (i === 2 ? '#4ADE80' : '#60A5FA')),
    pre: (g, x, y, l) => pilha(g, x, y, l, [['norma', '#C4B5FD'], ['atenção', ROSA], ['soma', '#FB923C']]), post: (g, x, y, l) => pilha(g, x, y, l, [['atenção', ROSA], ['soma', '#FB923C'], ['norma', '#C4B5FD']]),
    corte4: (g, x, y, l) => quadro(g, 4, x, y, l, () => '#60A5FA'), corte8: (g, x, y, l) => quadro(g, 8, x, y, l, () => '#60A5FA'), tudo: (g, x, y, l) => quadro(g, 4, x, y, l, () => ROSA), janela: (g, x, y, l) => quadro(g, 8, x, y, l, (i, j) => CJ[(i >> 2) * 2 + (j >> 2)]),
    desloca(g, x, y, l) { DES.janela(g, x, y, l); fio(g, [2, 6].map(k => `M ${x + k * l / 8 - 1} ${y} v ${l} M ${x} ${y + k * l / 8 - 1} h ${l}`).join(' '), '#FFFFFF', { 'stroke-width': 4 }); },
    funde(g, x, y, l) { quadro(g, 8, x, y, l, (i, j) => (i < 2 && j < 2 ? AMA : '#2A3560')); fio(g, range(5).map(k => `M ${x + k * l / 4 - 1} ${y} v ${l} M ${x} ${y + k * l / 4 - 1} h ${l}`).join(' '), '#FACC15', { 'stroke-width': 2.5 }); },
    cls(g, x, y, l) { linha(g, 5, x, y, l, i => (i ? '#2A3560' : AMA)); fio(g, `M ${x + l * 0.1} ${y + l * 0.62} v ${l * 0.2} m -6 -8 l 6 8 l 6 -8`, AMA); }, media(g, x, y, l) { linha(g, 5, x, y - l * 0.18, l, () => AMA); fio(g, range(5).map(i => `M ${x + (i + 0.5) * l / 5} ${y + l * 0.45} L ${x + l / 2} ${y + l * 0.8}`).join(' '), AMA); el('circle', { cx: x + l / 2, cy: y + l * 0.84, r: 7, fill: AMA }, g); },
    soma: (g, x, y, l) => { [['#60A5FA', 0.12], ['#FACC15', 0.62]].forEach(([c, f]) => range(5).forEach(i => K.box(g, x + i * l / 5 + 1, y + l * f, l / 5 - 4, l * 0.24, { fill: c, rx: 4 }))); fio(g, `M ${x + l / 2 - 9} ${y + l * 0.49} h 18 m -9 -9 v 18`); }, giro(g, x, y, l) { const c = x + l / 2, d = y + l / 2, r = l * 0.42; el('circle', { cx: c, cy: d, r, fill: 'none', stroke: '#3A4670', 'stroke-width': 2 }, g); [0, 0.7, 1.4].forEach((a, i) => fio(g, `M ${c} ${d} L ${c + r * Math.cos(a)} ${d - r * Math.sin(a)}`, '#FACC15', { opacity: 0.4 + 0.3 * i, 'stroke-width': 4 })); },
    onda: (g, x, y, l) => [1, 2, 3.5].forEach((f, k) => fio(g, range(41).map(i => `${i ? 'L' : 'M'}${(x + i * l / 40).toFixed(1)} ${(y + l * (0.2 + 0.3 * k) + Math.sin(i / 40 * 6.28 * f) * l * 0.11).toFixed(1)}`).join(' '), '#FACC15')),
    uma: (g, x, y, l) => K.box(g, x + l * 0.2, y + l * 0.12, l * 0.6, l * 0.76, { fill: '#A3E635', rx: 10 }), oito: (g, x, y, l) => range(8).forEach(e => K.box(g, x + (e % 4) * l / 4 + 2, y + (e >> 2) * l * 0.46 + l * 0.05, l / 4 - 6, l * 0.4, { fill: e === 2 || e === 5 ? '#34D399' : '#0D1430', stroke: e === 2 || e === 5 ? '#34D399' : '#3A4670', 'stroke-width': 2, rx: 6 })),
    duas(g, x, y, l) { [['#60A5FA', 0.04], [ROSA, 0.56]].forEach(([c, f]) => K.box(g, x + l * f, y + l * 0.1, l * 0.4, l * 0.8, { fill: mix('#0D1430', c, 0.5), stroke: c, 'stroke-width': 3, rx: 8 })); fio(g, `M ${x + l * 0.44} ${y + l * 0.5} h ${l * 0.12}`, AMA, { 'stroke-width': 5 }); }, umatorre: (g, x, y, l) => K.box(g, x + l * 0.3, y + l * 0.1, l * 0.4, l * 0.8, { fill: mix('#0D1430', ROSA, 0.5), stroke: ROSA, 'stroke-width': 3, rx: 8 }),
    ponte(g, x, y, l) { linha(g, 4, x, y - l * 0.34, l, () => '#60A5FA'); linha(g, 4, x, y + l * 0.34, l, i => (i === 2 ? ROSA : '#2A3560')); fio(g, range(4).map(i => `M ${x + (i + 0.5) * l / 4} ${y + l * 0.32} L ${x + 2.5 * l / 4} ${y + l * 0.68}`).join(' '), AMA); }, nada: (g, x, y, l) => fio(g, `M ${x + l * 0.35} ${y + l / 2} h ${l * 0.3}`, '#3A4670', { 'stroke-width': 5 }),
    relu: (g, x, y, l) => curva(g, x, y, l, v => Math.max(0, v)), gelu: (g, x, y, l) => curva(g, x, y, l, W.E.ACT.gelu),
  };

  function quebra(s, n) { const L = ['']; s.split(' ').forEach(w => { const u = L[L.length - 1]; if (u && u.length + w.length + 1 > n) L.push(w); else L[L.length - 1] = u ? u + ' ' + w : w; }); return L; }
  // a peça escolhida, aberta: os dois desenhos, a frase e a porta para cada modelo
  function aberta(g, id, r, x, y, w) {
    const P = PARES[id], n = K.narrow(), [nome, a, b, muda, da, db, ra, rb] = r, cw = (w - 20) / 2, l = n ? 104 : 150; tx(g, nome, x, y + 8, { anchor: 'start', size: 18, weight: 800, fill: muda ? AMA : CLARO }); let yy = y + 30;
    if (da) { [da, db].forEach((d, i) => DES[d](g, x + i * (cw + 20) + (cw - l) / 2, yy, l)); yy += l + 14; }
    const fr = quebra(muda || 'Aqui os dois são iguais: a mesma conta, com pesos diferentes.', n ? 48 : 44); fr.forEach((s, i) => tx(g, s, x, yy + 10 + i * (n ? 23 : 21), { anchor: 'start', size: 14.5, weight: 500, fill: '#C9D3F5' })); yy += 24 + fr.length * (n ? 23 : 21);
    [[P.m[0], ra], [P.m[1], rb]].forEach(([m, rota], i) => K.click(K.tok(g, `ver no ${MD(m).nome === 'Transformer de 2017' ? 'de 2017' : MD(m).nome} ▸`, x + i * (cw + 20) + cw / 2, yy, cw, { col: MD(m).cor, tcol: CLARO, size: 14 }), () => W.rota(rota, { name: 'comparar', opts: { tab: id } }), `abrir esta parte no ${MD(m).nome}`)); return yy + 40;
  }
  const curto = m => (MD(m).curto || MD(m).nome);
  const T = Object.fromEntries(Object.entries(PARES).map(([id, P]) => [id, { name: P.m.map(curto).join(' × '), col: AMA, q: P.q, foot: P.foot, refs: P.refs, sel: P.L.findIndex(r => r[3] && r[4]),
    ctl(k) { const t = document.createElement('span'); t.className = 'cmpleg'; t.innerHTML = `<i></i>muda <i class="ig"></i>igual · ${P.L.filter(r => r[3]).length} de ${P.L.length} peças mudam`; k.append(t); },
    draw(g) { const n = K.narrow(), S = K.SW(), r = P.L[this.sel], W0 = n ? S - 30 : 640, x = n ? 15 : 20, cw = (W0 - 12) / 2, h = n ? 50 : 46, rh = n ? 78 : 54; let y = 0; if (n) y = aberta(g, id, r, x, 6, W0) + 28;
      P.m.forEach((m, i) => tx(g, `${MD(m).nome} · ${MD(m).ano}`, x + i * (cw + 12) + cw / 2, y + 12, { size: 16, weight: 800, fill: MD(m).cor })); y += 34;
      P.L.forEach((q, i) => { const on = i === this.sel, u = el('g', {}, g), yy = y + i * rh; K.box(u, x, yy, W0, h, { fill: 'transparent' }); [q[1], q[2]].forEach((s, k) => { const cor = MD(P.m[k]).cor, X = x + k * (cw + 12); K.box(u, X, yy, cw, h, { fill: q[3] ? mix('#0D1430', cor, on ? 0.42 : 0.2) : '#0B1124', stroke: on ? AMA : q[3] ? cor : '#1F294D', 'stroke-width': on ? 3 : q[3] ? 2 : 1.2, rx: 10 }); if (n) { tx(u, q[0], X + cw / 2, yy + 14, { size: 11.5, fill: CINZA }); tx(u, s, X + cw / 2, yy + 34, { size: 13, weight: 700, fill: q[3] ? CLARO : CINZA }); } else { tx(u, q[0], X + 12, yy + 14, { anchor: 'start', size: 13, fill: q[3] ? '#A9B4D9' : CINZA }); tx(u, s, X + 12, yy + 32, { anchor: 'start', size: 15, weight: 700, fill: q[3] ? CLARO : CINZA }); } });
        K.click(u, () => { this.sel = i; K.draw(); if (n) W.$('#labmain').scrollTop = 0; }, `${q[0]}: ${q[3] ? 'muda' : 'igual nos dois'}`); });
      if (!n) aberta(g, id, r, 710, 6, 370); } }]));
  K.sets.comparar = { T, tab: 'gpt-bert', name: 'Pares de modelos' };
  W.scenes.comparar = K.page('comparar'); W.compara = tab => { if (!document.body.classList.contains('welcome') && W.curName !== 'comparar') W.push('comparar', { tab }); else W.open('comparar', { tab }); };
  // na tela de escolher modelo: o par do modelo atual, se ele tiver um
  W.pares = PARES; W.parDe = m => Object.keys(PARES).find(k => PARES[k].m.includes(m)) || 'gpt-bert';
  W.$('#qcomp').onclick = () => { W.$('#qpanel').hidden = true; W.$('#bqual').setAttribute('aria-expanded', 'false'); W.compara(W.parDe(W.modelo || 'gpt')); };
})();
