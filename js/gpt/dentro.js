/* Transformer 3D — "por dentro" de qualquer número. Cada número do modelo tem uma receita: em que tabela ele mora, de quais números veio e qual conta foi feita.
   A cena "dentro" mostra isso com os valores reais. Um número é sempre uma altura numa régua que passa pelo zero; e cada
   ingrediente da conta também pode ser aberto, até chegar aos pesos aprendidos. */
(function () {
  'use strict';
  const { E, M, T3 } = W, V = M.VOCAB, COL = W.COL, fmt = W.fmt, L_ = W.L;
  const { pop, txt } = W.H;
  const tr = () => W.S.tr, md = () => W.S.model, wd = i => `“${W.S.words[i]}”`, words = () => W.S.words, nums = (n, s) => Array.from({ length: n }, (_, k) => `${s} ${k + 1}`);

  /* ================= receitas ================= */
  // at: a tabela onde o número mora ({ name, desc, M, r, c, rows, cols }). src em cada parcela: a receita daquele ingrediente.
  const ANA_NEURON_F = 'Numa votação, cada um vota uma vez e todos valem igual. Aqui os “votos” são números, um peso pode valer mais que 1, e ainda se soma um valor fixo (o viés) antes de decidir.';
  const ANA_NEURON = 'Um neurônio é uma votação ponderada: cada entrada dá o seu voto, o peso diz quanto aquele voto vale (e se é contra ou a favor), soma-se tudo, e a ativação decide quanto passar adiante.';
  const porPalavra = 'uma linha por palavra da frase';
  // um peso do modelo: mat(modelo) devolve a matriz, para lê-lo também nos retratos do treino
  const peso = (title, name, desc, mat, r, c, rows, cols) => ({ kind: 'param', title, mat, r, c, v: mat(md())[r][c], at: { name, desc, M: mat(md()), r, c, rows, cols }, ana: { diz: 'Este número não é calculado durante a leitura da frase: ele é uma configuração da máquina, ajustada durante o treino e depois fixa.', falha: 'Dá para mudá-lo depois, num novo treino (o ajuste fino), mas nunca enquanto o modelo lê uma frase.' } });
  const R = (W.R = {
    E: (w, d) => peso(`Peso de “${V[w]}” na tabela E, coordenada ${d + 1}`, 'tabela E (vetores das palavras)', 'uma linha por palavra do vocabulário', m => m.E, w, d, V),
    P: (i, d) => peso(`Peso da posição ${i + 1}, coordenada ${d + 1}`, 'tabela P (posições)', 'uma linha por lugar na frase', m => m.P, i, d, nums(md().P.length, 'posição')),
    W_(l, h, n, d, c) { const k = 'W' + n.toLowerCase(); return peso(`Peso de W_${n}, linha ${d + 1}, coluna ${c + 1}`, `W_${n} · bloco ${l + 1}, cabeça ${h + 1}`, 'uma linha por coordenada de entrada', m => m.blocks[l].heads[h][k], d, c, nums(md().cfg.d, 'entra')); },
    Wo: (l, c, j) => peso(`Peso de W_O, linha ${c + 1}, coluna ${j + 1}`, `W_O · bloco ${l + 1}`, 'uma linha por número vindo das cabeças', m => m.blocks[l].Wo, c, j, nums(md().blocks[l].Wo.length, 'entra')),
    W1: (l, d, j) => peso(`Peso da entrada ${d + 1} no neurônio ${j + 1}`, `W₁ · bloco ${l + 1}`, 'uma coluna por neurônio', m => m.blocks[l].W1, d, j, nums(md().cfg.d, 'entra')),
    W2: (l, k, j) => peso(`Peso do neurônio ${k + 1} na saída ${j + 1}`, `W₂ · bloco ${l + 1}`, 'uma linha por neurônio', m => m.blocks[l].W2, k, j, nums(md().cfg.dff, 'neurônio')),
    qkv(l, h, n, i, c) { const L = tr().layers[l], Wm = md().blocks[l].heads[h]['W' + n.toLowerCase()], x = L.attnIn[i], nome = { Q: 'Query', K: 'Key', V: 'Value' }[n];
      return { kind: 'dot', title: `${nome} de ${wd(i)}, componente ${c + 1} de 2`, where: `Bloco ${l + 1} · cabeça ${h + 1}`, at: { name: `${nome}s da frase`, desc: porPalavra, M: L.heads[h][n], r: i, c, rows: words() }, ana: { diz: `Esta coordenada da ${nome} é uma mistura das 4 coordenadas do token, com receita fixa dada pela coluna ${c + 1} de W_${n}. A outra coordenada usa a outra coluna.`, falha: 'A receita é fixa, mas não é uma média: os pesos podem ser negativos e maiores que 1.' }, inLabel: `x de ${wd(i)}`, wLabel: `W_${n}, coluna ${c + 1}`, wParam: true, terms: x.map((a, d) => ({ a, w: Wm[d][c], src: () => R.norm(l, 1, i), wsrc: () => R.W_(l, h, n, d, c) })), bias: null, out: L.heads[h][n][i][c] }; },
    score(l, h, i, j) { const hd = tr().layers[l].heads[h];
      return { kind: 'dot', title: `Nota de ${wd(i)} para ${wd(j)}`, where: `Bloco ${l + 1} · cabeça ${h + 1} · atenção`, at: { name: 'notas', desc: 'cada linha é uma palavra perguntando às outras', M: hd.Ss, r: i, c: j, rows: words(), cols: words() }, ana: { diz: 'A Query de um token encontra a Key de outro: se apontam para o mesmo lado, a nota é alta; se apontam para lados opostos, é negativa. É um produto escalar, igual ao de um neurônio, só que os dois lados foram calculados agora.', falha: 'Apontar para o mesmo lado não basta: o tamanho dos dois vetores também entra na nota.' }, inLabel: `q de ${wd(i)}`, wLabel: `k de ${wd(j)}`, wParam: false, terms: hd.Q[i].map((a, c) => ({ a, w: hd.K[j][c], src: () => R.qkv(l, h, 'Q', i, c), wsrc: () => R.qkv(l, h, 'K', j, c) })), bias: null, scale: 1 / Math.sqrt(hd.dk), out: hd.Ss[i][j] }; },
    attn(l, h, i, sel) { const hd = tr().layers[l].heads[h];
      return { kind: 'softmax', title: `Atenção de ${wd(i)}`, where: `Bloco ${l + 1} · cabeça ${h + 1}`, ana: { diz: 'Pizza de atenção: cada token tem 100% de atenção para dividir entre ele mesmo e os anteriores. Notas altas ganham fatias maiores. Quem está no futuro não ganha fatia nenhuma.', falha: 'Numa pizza, alguém pode ficar sem fatia. Aqui, no softmax, toda palavra anterior ganha uma fatia, mesmo que mínima; só as do futuro ficam com zero, porque são tapadas. E cada cabeça tem a sua pizza.' }, labels: W.S.words.slice(), scores: hd.Sm[i].slice(), sel, onScore: j => (hd.Sm[i][j] === -Infinity ? null : R.score(l, h, i, j)) }; },
    mix(l, h, i, c) { const hd = tr().layers[l].heads[h];
      return { kind: 'dot', title: `Saída da cabeça ${h + 1} para ${wd(i)}, componente ${c + 1}`, where: `Bloco ${l + 1} · mistura dos Values`, at: { name: `saída da cabeça ${h + 1}`, desc: porPalavra, M: hd.O, r: i, c, rows: words() }, ana: { diz: 'Um smoothie: cada token entra com a sua “fruta” (o Value), na proporção da sua fatia de atenção. O resultado é uma média ponderada.', falha: 'No smoothie entram as frutas inteiras. Aqui entram os Values, que são vetores calculados a partir das palavras, e cada cabeça faz o seu smoothie.' }, inLabel: 'fatias de atenção', wLabel: `Values, componente ${c + 1}`, wParam: false, terms: hd.A[i].map((a, k) => ({ a, w: hd.V[k][c], tag: W.S.words[k], src: () => R.attn(l, h, i, k), wsrc: () => R.qkv(l, h, 'V', k, c) })), bias: null, out: hd.O[i][c] }; },
    wo(l, i, j) { const L = tr().layers[l], b = md().blocks[l], dk = L.heads[0].dk;
      return { kind: 'dot', title: `Resumo da atenção para ${wd(i)}, coordenada ${j + 1}`, where: `Bloco ${l + 1} · projeção W_O`, at: { name: 'ajustes da atenção', desc: porPalavra, M: L.attnOut, r: i, c: j, rows: words() }, ana: { diz: `As ${L.heads.length} cabeças entregaram anotações de ${dk} números cada. W_O junta as ${L.concat[0].length} anotações num resumo de ${L.attnOut[0].length} números, no mesmo formato do vetor do token.`, falha: 'W_O não escolhe uma cabeça: mistura os números de todas, com pesos aprendidos, e pode dar mais peso a uma que a outra.' }, inLabel: L.heads.length === 2 ? '[O₁ | O₂]' : `[O₁ | … | O${'₀₁₂₃₄₅₆₇₈₉'[L.heads.length]}]`, wLabel: `W_O, coluna ${j + 1}`, wParam: true, terms: L.concat[i].map((a, c) => ({ a, w: b.Wo[c][j], src: () => R.mix(l, Math.floor(c / dk), i, c % dk), wsrc: () => R.Wo(l, c, j) })), bias: b.bo[j], out: L.attnOut[i][j] }; },
    res(l, which, i, j) { const L = tr().layers[l], antes = () => (which === 2 ? R.res(l, 1, i, j) : l ? R.res(l - 1, 2, i, j) : R.xsum(i, j));
      const parts = which === 1 ? [{ v: L.in[i][j], label: 'já havia', col: '#E2E8F0', src: antes }, { v: L.attnOut[i][j], label: 'atenção', col: COL.att, src: () => R.wo(l, i, j) }] : [{ v: L.mid[i][j], label: 'já havia', col: '#E2E8F0', src: antes }, { v: L.mlpOut[i][j], label: 'MLP', col: COL.mlp, src: () => R.mlpOut(l, i, j) }];
      const M_ = which === 1 ? L.res1 : L.out; return { kind: 'sum', title: `Soma residual de ${wd(i)}, coordenada ${j + 1}`, where: `Bloco ${l + 1} · residual ${which}`, at: { name: 'vetores depois da soma', desc: porPalavra, M: M_, r: i, c: j, rows: words() }, ana: { diz: 'Caderno de rascunho: a etapa escreve a sua observação na margem, mas não apaga o que já estava escrito. O novo valor é o antigo mais o ajuste.', falha: 'No caderno, a anotação fica separada do que já estava escrito. Aqui o ajuste é somado número a número, e depois não dá para separar o que veio de cada etapa.' }, parts, out: M_[i][j] }; },
    xsum(i, j) { const t = tr(), pos = Math.min(i, md().P.length - 1); return { kind: 'sum', title: `Entrada de ${wd(i)}, coordenada ${j + 1}`, where: 'Embedding + posição', at: { name: 'entrada X', desc: porPalavra, M: t.X, r: i, c: j, rows: words() }, ana: { diz: 'O mesmo morador (a palavra) em outra cadeira (a posição) fica num lugar diferente da sala.', falha: 'A cadeira não muda a pessoa. Aqui a posição é somada aos números da palavra: a mesma palavra em outra posição vira outro vetor, e dali em diante a rede não separa mais as duas coisas.' }, parts: [{ v: t.X0[i][j], label: 'palavra', col: COL.act, src: () => R.E(W.S.ids[i], j) }, { v: t.P[i][j], label: 'posição', col: COL.pos, src: W.FLAGS.pos === 'learned' ? () => R.P(pos, j) : null }], out: t.X[i][j] }; },
    hidden(l, i, j) { const L = tr().layers[l], b = md().blocks[l];
      return { kind: 'dot', title: `Neurônio ${j + 1} de ${L.pre[0].length}, para ${wd(i)}`, where: `Bloco ${l + 1} · MLP · camada oculta`, at: { name: 'neurônios da MLP', desc: 'uma linha por palavra, uma coluna por neurônio', M: L.hidden, r: i, c: j, rows: words() }, ana: { diz: ANA_NEURON, falha: ANA_NEURON_F }, inLabel: `x de ${wd(i)} normalizado`, wLabel: `pesos do neurônio ${j + 1} (W₁)`, wParam: true, terms: L.mlpIn[i].map((a, d) => ({ a, w: b.W1[d][j], src: () => R.norm(l, 2, i), wsrc: () => R.W1(l, d, j) })), bias: b.b1[j], act: W.FLAGS.act, out: L.hidden[i][j] }; },
    mlpOut(l, i, j) { const L = tr().layers[l], b = md().blocks[l];
      return { kind: 'dot', title: `Saída ${j + 1} de ${L.mlpOut[0].length} da MLP, para ${wd(i)}`, where: `Bloco ${l + 1} · MLP · camada de saída`, at: { name: 'ajustes da MLP', desc: porPalavra, M: L.mlpOut, r: i, c: j, rows: words() }, ana: { diz: ANA_NEURON + ' Aqui não há ativação: o resultado volta direto para o caderno (residual).', falha: ANA_NEURON_F }, inLabel: 'neurônios ocultos', wLabel: `W₂, coluna ${j + 1}`, wParam: true, terms: L.hidden[i].map((a, k) => ({ a, w: b.W2[k][j], src: () => R.hidden(l, i, k), wsrc: () => R.W2(l, k, j) })), bias: b.b2[j], out: L.mlpOut[i][j] }; },
    logit(k) { const t = tr(), i = t.T - 1;
      return { kind: 'dot', title: `Nota da palavra “${V[k]}”`, where: 'LM Head · logit', at: { name: 'notas do vocabulário', desc: 'uma linha por palavra que pode vir a seguir', M: t.logits[i].map(v => [v]), r: k, c: 0, rows: V }, ana: { diz: 'O resumo final da frase é comparado com a “ficha” da palavra no dicionário (o vetor dela). Quanto mais parecidos na direção, maior a nota.', falha: 'A ficha de cada palavra é a mesma linha da tabela de entrada, e a comparação é um produto escalar: mede direção e tamanho, não sentido.' }, inLabel: `h (resumo de ${wd(i)})`, wLabel: `ficha de “${V[k]}” (linha de E)`, wParam: true, terms: t.H[i].map((a, d) => ({ a, w: t.Wout[d][k], src: () => R.norm(0, 'f', i), wsrc: W.FLAGS.tie ? () => R.E(k, d) : null })), bias: md().bout[k], out: t.logits[i][k] }; },
    probs(sel) { const t = tr(); return { kind: 'softmax', title: 'Probabilidade da próxima palavra', where: 'softmax sobre as ' + M.nV() + ' palavras', ana: { diz: 'Uma roleta: cada palavra do dicionário ganha uma fatia proporcional a e^(nota). A palavra com a maior fatia é a aposta do modelo.', falha: 'A roleta só gira quando a escolha é por sorteio. Se o modelo sempre pega a maior nota, a maior fatia ganha toda vez.' }, labels: V.slice(0, M.nV()), scores: t.logits[t.T - 1].slice(), sel, onScore: k => R.logit(k) }; },
    norm(l, which, i) { return { kind: 'goto', scene: 'norm', opts: { layer: l, tok: i, norm2: which === 2, final: which === 'f', step: 3 } }; },
    emb(i) { return { kind: 'goto', scene: 'lookup', opts: { tok: i, step: 3 } }; },
  });
  W.inspect = r => { if (!r) return; if (r.kind === 'goto') W.push(r.scene, r.opts); else W.push('dentro', { recipe: r }); };

  /* ================= passos ================= */
  function dotCalc(r) { const p = r.terms.map(t => t.a * t.w), z0 = p.reduce((a, b) => a + b, 0), z1 = r.scale ? z0 * r.scale : z0, z2 = r.bias != null ? z1 + r.bias : z1, out = r.act ? E.ACT[r.act](z2) : z2; return { p, z0, z1, z2, out }; }
  function onde(r, v) {
    const a = r.at, q = L_.place(a.M, a.r, a.c), lugar = q.rank === 1 ? 'o maior' : q.rank === q.n ? 'o menor' : `o ${q.rank}º maior`;
    return { id: 'onde', txt: `${r.where ? r.where + '. ' : ''}O número mora nesta tabela: ${a.desc}. Na régua, os traços são todos os números dela: entre ${q.n}, este é ${lugar}.${Math.abs(v) < 0.08 * Math.max(Math.abs(q.min), Math.abs(q.max)) ? ' Perto dos outros, está quase no zero.' : ''}`, tex: `\\text{valor} = ${fmt(v, 3)}` };
  }
  function stepsFor(r) {
    if (r.kind === 'dot') {
      const c = dotCalc(r), n = r.terms.length, tot = c.p.reduce((a, x) => a + Math.abs(x), 0) || 1, top = c.p.reduce((b, x, k) => (Math.abs(x) > Math.abs(c.p[b]) ? k : b), 0), s = [
        onde(r, c.out),
        { id: 'de', txt: `Ele nasce de ${n} pares. Em cima, ${r.inLabel}. Embaixo, ${r.wLabel}${r.wParam ? ' (borda roxa: aprendido no treino)' : ''}. Linha mais grossa: par que pesou mais. Clique num cubo para ver de onde ele veio.`, tex: `(${r.terms.map(t => fmt(t.a, 2)).slice(0, 6).join(';\\ ')}${n > 6 ? ',\\dots' : ''})\\cdot(${r.terms.map(t => fmt(t.w, 2)).slice(0, 6).join(';\\ ')}${n > 6 ? ',\\dots' : ''})` },
        { id: 'mul', txt: 'Multiplicamos cada par, coluna por coluna. O produto vira uma barra: para cima se positivo, para baixo se negativo. Lembrete: negativo × negativo dá positivo.', tex: r.terms.map(t => `${fmt(t.a)}\\cdot${fmt(t.w)}`).slice(0, 5).join(';\\ ') + (n > 5 ? ',\\ \\dots' : '') + `\\;\\to\\; (${c.p.map(x => fmt(x, 2)).slice(0, 5).join(';\\ ')}${n > 5 ? ',\\dots' : ''})` },
        { id: 'sum', txt: 'Somamos empilhando: as barras positivas sobem, as negativas descem. Onde a pilha termina é a soma.', tex: `\\sum = ${c.p.slice(0, 8).map(x => fmt(x, 2)).join(' + ').replace(/\+ −/g, '- ')}${n > 8 ? ' + \\dots' : ''} = ${fmt(c.z0, 3)}` },
      ];
      if (r.scale) s.push({ id: 'scale', txt: 'Dividimos por √dₖ = √2 para as notas não crescerem demais quando os vetores têm muitas dimensões.', tex: `\\frac{${fmt(c.z0, 3)}}{\\sqrt{2}} = ${fmt(c.z1, 3)}` });
      if (r.bias != null) s.push({ id: 'bias', txt: 'Somamos o viés (bias), mais um número aprendido: ele desloca o resultado, como o “ponto de partida” do neurônio.', tex: `${fmt(c.z1, 3)} + (${fmt(r.bias, 3)}) = ${fmt(c.z2, 3)}` });
      if (r.act) s.push({ id: 'act', txt: `A ativação ${r.act.toUpperCase()} decide quanto passa adiante: valores positivos passam quase inteiros, negativos são achatados perto de zero.`, tex: `\\operatorname{${r.act.toUpperCase()}}(${fmt(c.z2, 3)}) = ${fmt(c.out, 3)}` });
      s.push({ id: 'out', txt: `Chegamos ao número. Quem mais empurrou foi ${r.terms[top].tag ? `“${r.terms[top].tag}”` : `o par ${top + 1}`}, ${c.p[top] >= 0 ? 'para cima' : 'para baixo'}, com ${fmt(Math.abs(c.p[top]) / tot * 100, 0)}% da força. Clique num cubo para continuar descendo.`, tex: `\\text{valor} = ${fmt(c.out, 3)}` });
      return s;
    }
    if (r.kind === 'softmax') return [
      { id: 'scores', txt: `As notas de cada candidato. Elas podem ser negativas e não somam nada em especial.${r.onScore ? ' Clique numa barra para ver como aquela nota foi calculada.' : ''}`, tex: 's = (' + r.scores.slice(0, 8).map(x => (x === -Infinity ? '-\\infty' : fmt(x, 2))).join(';\\ ') + (r.scores.length > 8 ? ',\\ \\dots' : '') + ')' },
      { id: 'exp', txt: 'Aplicamos e^nota: tudo fica positivo, notas maiores ficam muito maiores, e −∞ vira exatamente 0.', tex: 'e^{s_j}' },
      { id: 'sum', txt: 'Somamos todas as exponenciais: é o tamanho da pizza inteira.', tex: `\\sum_j e^{s_j} = ${fmt(r.scores.reduce((a, x) => a + (x === -Infinity ? 0 : Math.exp(x)), 0), 3)}` },
      { id: 'pizza', txt: `Cada fatia é a exponencial dividida pela soma. As fatias somam 100%. A fatia de ${r.labels[r.sel] ? '“' + r.labels[r.sel] + '”' : 'destaque'} está destacada.`, tex: (() => { const sm = E.softmax(r.scores).probs; return `p_{\\text{${r.labels[r.sel]}}} = \\frac{e^{${fmt(r.scores[r.sel], 2)}}}{\\sum_j e^{s_j}} = ${fmt(sm[r.sel] * 100, 1)}\\%`; })() },
    ];
    if (r.kind === 'sum') return [onde(r, r.out),
      { id: 'parts', txt: `Ele é a soma de dois números. ${r.parts.map(p => `“${p.label}” traz ${fmt(p.v, 3)}`).join('; ')}. Clique numa barra para ver de onde ela veio.`, tex: r.parts.map(p => fmt(p.v, 3)).join(';\\quad ') },
      { id: 'stack', txt: 'Somar é empilhar: a segunda barra começa onde a primeira termina. O topo da pilha é o número na régua.', tex: `${r.parts.map(p => fmt(p.v, 3)).join(' + ').replace(/\+ −/g, '- ')} = ${fmt(r.out, 3)}` },
    ];
    const film = W.S.train && W.S.train.film, s = [onde(r, r.v)];
    if (film) { const v0 = r.mat(film[0].model)[r.r][r.c]; s.push({ id: 'filme', txt: `Ninguém escolheu este valor. Ele começou sorteado em ${fmt(v0, 2)} e o treino o empurrou, passo a passo, até ${fmt(r.v, 2)}.`, tex: `${fmt(v0, 3)} \\;\\to\\; ${fmt(r.v, 3)}` }); }
    s.push({ id: 'vale', txt: () => valeTxt(valley(r)), tex: '\\text{erro}(w)', act: { label: 'Ver o treino inteiro ▸', fn: () => W.push('treino') } });
    return s;
  }

  // o erro do modelo para vários valores de um único peso, com todo o resto parado. As frases são uma amostra espalhada por tudo que o
  // treino leu: com só as poucas da vitrine, o fundo do vale saía do lugar. A conta anda em fatias (step), para a tela não travar.
  const AMOSTRA = 512, FATIA = 64, K = 12;
  let vale = null, calc = null; // calc: a conta em andamento
  function valley(r) {
    const key = r.title + r.at.name; if (vale && vale.key === key && vale.model === md()) return vale;
    const m = E.deepClone(md()), row = r.mat(m)[r.r], R0 = Math.max(1.2, Math.abs(r.v) * 1.4), frases = L_.espalha(M.treino(), AMOSTRA), partes = [], pts = []; let i = 0, soma = 0, n = 0;
    for (let a = 0; a < frases.length; a += FATIA) { const f = frases.slice(a, a + FATIA); partes.push({ f, n: f.reduce((s, p) => s + p.y.length, 0) }); }
    return (vale = { key, model: md(), pts, frases: frases.length, done: false, step() {
      const x = r.v + R0 * (pts.length - K) / K, p = partes[i++]; row[r.c] = x; soma += window.TPN.lossOf(m, p.f, W.FLAGS) * p.n; n += p.n;
      if (i === partes.length) { pts.push([x, soma / n]); i = soma = n = 0; if (pts.length === 2 * K + 1) Object.assign(this, L_.vale(pts), { done: true }); }
    } });
  }
  W.medindoVale = () => !!calc && !!vale && !vale.done; // o teste visual espera a conta acabar
  function valeTxt(q) {
    const s = `E se ele fosse outro? Mexendo só neste peso, o erro do modelo em ${q.frases} frases do treino faz esta curva. `; if (!q.done) return s;
    if (q.flat) return s + 'O erro quase não muda: este peso, sozinho, importa pouco.';
    if (q.perto) return s + 'O treino parou praticamente no fundo do vale.';
    return s + `${q.borda ? 'O treino parou antes do fundo' : `O fundo fica em ${fmt(q.fundo, 2)}, e lá o erro ${q.gain < 0.005 ? 'seria quase o mesmo' : `cairia só ${fmt(q.gain, 2)}`}`}. O treino empurra todos os pesos juntos${M.treino().length > M.LOTE ? ', com poucas frases por vez' : ''}; por isso cada um termina perto do seu fundo, não exatamente nele.`;
  }

  /* ================= cena ================= */
  const retrato = () => innerWidth <= 760 && innerHeight > innerWidth;
  W.dive('dentro', {
    title: c => (c.recipe ? `Por dentro · ${c.recipe.title}` : 'Por dentro'), color: '#FDE68A',
    view: c => { const id = stepsFor(c.recipe)[Math.min(c.k, stepsFor(c.recipe).length - 1)].id; return { th: id === 'onde' ? -0.2 : -0.12, ph: 1.32 }; },
    steps: c => stepsFor(c.recipe),
    ana: c => c.recipe.ana,
    build(g, k, fresh, c) {
      const r = c.recipe, steps = stepsFor(r), ids = steps.slice(0, k + 1).map(s => s.id), has = id => ids.includes(id), cur = steps[k].id;
      if (cur === 'onde') buildOnde(g, r, fresh);
      else if (r.kind === 'dot') buildDot(g, r, has, cur, fresh);
      else if (r.kind === 'softmax') buildSoft(g, r, has, cur, fresh);
      else if (r.kind === 'sum') buildSum(g, r, has, cur, fresh);
      else buildParam(g, r, cur, fresh);
    },
  });
  const tube = (g, P, color, w, op = 1) => { const m = new T3.Mesh(new T3.TubeGeometry(new T3.CatmullRomCurve3(P.map(p => new T3.Vector3(...p))), Math.max(24, P.length * 3), w, 8), new T3.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: op >= 1 })); g.add(m); return m; };
  const crescer = (m, ms, delay = 0) => { const n = m.geometry.index.count; W.anim(ms, t => m.geometry.setDrawRange(0, Math.max(0, Math.floor(n * W.ease(t) / 3) * 3)), null, delay); };
  const contorno = (g, p, s, col) => { const e = new T3.LineSegments(new T3.EdgesGeometry(new T3.BoxGeometry(...s)), new T3.LineBasicMaterial({ color: col })); e.position.set(...p); g.add(e); return e; };
  const apaga = (c, q) => '#' + new T3.Color(c).lerp(new T3.Color('#0B1124'), q).getHexString();
  const lado = (l, x) => { l.center.set(x, 0.5); return l; }; // 0: texto começa no ponto; 1: termina nele

  // A régua: o zero no meio, laranja para cima, azul para baixo. O número é a altura do ponteiro.
  function regua(g, x, zero, half, hs, v, o = {}) {
    [[1, '#F97316'], [-1, '#3B82F6']].forEach(([s, col]) => g.add(W.box([x, zero + s * half / 2, 0], [0.1, half, 0.1], col, { op: 0.7 })));
    g.add(W.box([x, zero, 0], [0.7, 0.05, 0.12], '#C9D3F5')); lado(txt(g, '0', [x + 0.5, zero, 0], { size: 0.32, color: '#8A94B8' }), 0);
    (o.all || []).forEach(u => g.add(W.box([x, zero + u * hs, 0], [0.5, 0.025, 0.05], W.valColor(u, half / hs), { op: 0.8 })));
    if (o.ends) o.ends.forEach(u => { if (Math.abs(u - v) * hs > 0.3 && Math.abs(u) * hs > 0.3) lado(txt(g, fmt(u, 2), [x + 0.5, zero + u * hs, 0], { size: 0.3, color: '#8A94B8' }), 0); });
    if (v == null) return null;
    const y = zero + v * hs, col = v >= 0 ? '#F97316' : '#3B82F6', m = new T3.Group(), cone = new T3.Mesh(new T3.ConeGeometry(0.2, 0.5, 20), new T3.MeshStandardMaterial({ color: '#FFFFFF', emissive: '#FFFFFF', emissiveIntensity: 0.4 })); cone.rotation.z = Math.PI / 2; cone.position.x = 0.42; m.add(cone); m.position.set(x, y, 0); g.add(m);
    const f = W.box([x, zero + v * hs / 2, 0], [0.3, Math.max(0.03, Math.abs(v * hs)), 0.3], col, { glow: 0.6 }); g.add(f);
    const l = lado(txt(g, fmt(v, 3), [x + 0.85, y, 0], { size: 0.75, weight: 800 }), 0); l.userData.pri = 9;
    if (o.fresh) W.anim(900, t => { const e = W.ease(t), h = v * hs * e; m.position.y = zero + h; f.scale.y = Math.max(0.03, Math.abs(h)); f.position.y = zero + h / 2; l.position.y = zero + h; }, null, o.delay || 0);
    return y;
  }

  // Onde o número mora: a tabela inteira (ou um recorte), a célula acesa, e a régua com todos os números dela
  function buildOnde(g, r, fresh) {
    const a = r.at, ph = retrato(), q = L_.place(a.M, a.r, a.c, ph ? 6 : 8, ph ? 5 : 8), [r0, r1] = q.rows, [c0, c1] = q.cols, nr = r1 - r0, nc = c1 - c0, cs = 1.12, mx = Math.max(1e-9, Math.abs(q.min), Math.abs(q.max)), Y = i => 3.5 + ((nr - 1) / 2 - (i - r0)) * cs, X = j => (j - c0) * cs, z = ph ? 1.35 : 1;
    for (let i = r0; i < r1; i++) {
      const on = i === a.r; lado(txt(g, String(a.rows ? a.rows[i] : i + 1), [-0.8, Y(i), 0.2], { size: (on ? 0.46 : 0.38) * z, color: on ? '#FFFFFF' : '#8A94B8', weight: on ? 800 : 500 }), 1).userData.pri = on ? 6 : 1;
      for (let j = c0; j < c1; j++) {
        const v = a.M[i][j], me = on && j === a.c, fin = Number.isFinite(v), h = 0.2 + (fin ? Math.abs(v) / mx * 0.5 : 0), b = W.box([X(j), Y(i), h / 2], [cs * 0.92, cs * 0.92, h], apaga(fin ? W.valColor(v, mx) : '#1A2347', me ? 0 : on || j === a.c ? 0.35 : 0.62), { glow: me ? 0.7 : 0.2, tip: `${a.rows ? a.rows[i] : 'linha ' + (i + 1)}, ${a.cols ? a.cols[j] : 'coluna ' + (j + 1)}: ${fin ? fmt(v, 3) : '−∞'}` }); g.add(me ? pop(b, fresh, 200) : b);
        if (me) contorno(g, [X(j), Y(i), h / 2], [cs, cs, h + 0.08], '#FFFFFF');
        if (on || nr * nc <= 40) { const l = txt(g, fin ? fmt(v, 2) : '−∞', [X(j), Y(i), h + 0.12], { size: 0.32 * (me ? 1.15 : 1) * (ph ? 1.1 : 1), color: me ? '#FFFFFF' : '#DBE4FF', weight: me ? 800 : 500 }); l.userData.pri = me ? 7 : 0; }
      }
    }
    const top = Y(r0) + cs / 2; if (a.cols) for (let j = c0; j < c1; j++) txt(g, a.cols[j], [X(j), top + 0.35 + ((j - c0) % 2) * 0.45, 0.2], { size: 0.32 * z, color: j === a.c ? '#FFFFFF' : '#8A94B8' });
    lado(txt(g, a.name, [-0.5, top + (a.cols ? 1.4 : 0.55), 0.2], { size: 0.42 * z, mono: false, weight: 700, color: r.kind === 'param' ? COL.param : '#FDE68A' }), nc < 4 ? 0.35 : 0).userData.pri = 8;
    const xr = X(c1 - 1) + (ph ? 2 : 2.8), half = 2.7, hs = half / mx, cut = q.all.length > 160 ? q.all.filter((_, k) => k % Math.ceil(q.all.length / 160) === 0) : q.all, y = regua(g, xr, 3.5, half, hs, a.M[a.r][a.c], { all: cut, ends: [q.min, q.max], fresh, delay: 700 });
    const zc = 0.2 + Math.abs(a.M[a.r][a.c]) / mx * 0.5, p0 = [X(a.c) + cs / 2, Y(a.r), zc], p1 = [xr - 0.3, y, 0], li = tube(g, Array.from({ length: 13 }, (_, k) => { const t = k / 12, e = t * t * (3 - 2 * t); return [p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * e, zc + (p1[2] - zc) * t + Math.sin(Math.PI * t) * 0.5]; }), '#FDE68A', 0.035, 0.9); if (fresh) crescer(li, 700, 200);
    txt(g, 'positivo', [xr, 3.5 + half + 0.4, 0], { size: 0.32 * z, mono: false, color: '#FDBA74' }); txt(g, 'negativo', [xr, 3.5 - half - 0.4, 0], { size: 0.32 * z, mono: false, color: '#93C5FD' });
    if (nr < a.M.length || nc < a.M[0].length) W.note(`recorte: ${nr} de ${a.M.length} linhas e ${nc} de ${a.M[0].length} colunas · a régua usa a tabela inteira`);
  }

  function buildDot(g, r, has, cur, fresh) {
    const c = dotCalc(r), ph = retrato(), lim = ph ? 5 : 12, z = ph ? 1.2 : 1;
    // com muitos pares, mostra os que mais pesaram e junta o resto numa barra só
    const order = c.p.map((_, k) => k).sort((a, b) => Math.abs(c.p[b]) - Math.abs(c.p[a])), keep = (c.p.length > lim ? order.slice(0, lim - 2) : order).sort((a, b) => a - b), rest = order.filter(k => !keep.includes(k));
    const it = keep.map(k => ({ t: r.terms[k], k, p: c.p[k] })); if (rest.length) it.push({ rest: rest.length, p: rest.reduce((a, k) => a + c.p[k], 0) });
    const n = it.length, X = t => (t - (n - 1) / 2) * 1.25, xEnd = X(n - 1) + (ph ? 1.7 : 2.1), yIn = 6.4, yW = 4.9, base = 0.7;
    let cum = 0; const partial = [0]; it.forEach(q => { cum += q.p; partial.push(cum); });
    const hs = 2.2 / Math.max(1e-9, ...it.map(q => Math.abs(q.p)), ...partial.map(Math.abs), Math.abs(c.z1), Math.abs(c.z2), Math.abs(c.out));
    const rangeA = W.maxAbs(r.terms.map(t => t.a)), rangeW = W.maxAbs(r.terms.map(t => t.w)), xr = xEnd + (r.act ? 6.4 : r.bias != null ? 4.2 : r.scale || has('sum') ? 3.4 : 2.2) - (ph ? 0.8 : 0), fan = cur === 'de' || cur === 'out';
    if (rest.length) W.note(`${keep.length} pares que mais pesaram; os outros ${rest.length} estão somados na última coluna`);
    g.add(W.line([[X(0) - 0.7, base, 0], [xr, base, 0]], '#5A6488')); // o zero é o mesmo para as barras e para a régua
    const yOut = regua(g, xr, base, 2.4, hs, c.out);
    const row = (y, vals, range, label, col, srcK) => {
      ph ? lado(txt(g, label + (srcK ? ' (embaixo)' : ' (em cima)'), [X(0) - 0.4, yIn + 1.35 + (srcK ? 0 : 0.6) + (r.terms[0].tag ? 0.5 : 0), 0], { size: 0.42 * z, mono: false, color: col }), 0) : lado(txt(g, label, [X(0) - 0.75, y, 0], { size: 0.46, mono: false, weight: 600, color: col }), 1);
      it.forEach((q, k) => { if (q.rest) { txt(g, srcK ? 'pares' : `+${q.rest}`, [X(k), y, 0], { size: 0.42 * z, color: '#8A94B8' }); return; } const t = q.t, v = vals(t), src = srcK ? t.wsrc : t.src, b = W.box([X(k), y, 0], [0.82, 0.82, 0.82], W.valColor(v, range), { tip: `${fmt(v, 4)}${src ? ' · clique para ver de onde veio' : ''}`, onClick: src ? () => W.inspect(src()) : null }); g.add(cur === 'de' ? pop(b, fresh, k * 80) : b); txt(g, fmt(v, 2), [X(k), y + (srcK ? -0.75 : 0.75), 0.1], { size: 0.44 * z, color: srcK && r.wParam ? '#C4B5FD' : '#EAF0FF' }); if (srcK && r.wParam) contorno(g, [X(k), y, 0], [0.92, 0.92, 0.92], COL.param); if (!srcK && t.tag) txt(g, t.tag, [X(k), y + 1.25, 0], { size: 0.34 * z, color: W.tokColor(q.k) }); });
    };
    row(yIn, t => t.a, rangeA, r.inLabel, COL.act, 0); row(yW, t => t.w, rangeW, r.wLabel, r.wParam ? COL.param : COL.v, 1);
    it.forEach((q, k) => { if (cur !== 'mul' && !q.rest) txt(g, '×', [X(k), (yIn + yW) / 2, 0.5], { size: 0.42, color: '#8A94B8' }); });
    if (fan) { const m = Math.max(1e-9, ...it.map(q => Math.abs(q.p))); it.forEach(({ p }, k) => { const s = Math.abs(p) / m; if (s < 0.02) return; const y0 = yW - 1.05, t = tube(g, [[X(k), y0, 0.1], [X(k) + (xr - X(k)) * 0.12, (y0 * 2 + yOut) / 3, 0.35], [X(k) + (xr - X(k)) * 0.6, yOut + (y0 - yOut) * 0.12, 0.35], [xr - 0.25, yOut, 0]], p >= 0 ? '#F97316' : '#3B82F6', 0.015 + 0.13 * s, 0.35 + 0.55 * s); if (fresh) crescer(t, 700, 250 + k * 60); }); if (cur === 'de') return; }
    if (has('mul')) {
      const per = 650 / W.S.speed, op = has('sum') ? 0.25 : 1;
      it.forEach(({ p, t, rest: many }, k) => {
        const d0 = k * per, anim = fresh && cur === 'mul';
        if (!has('sum')) g.add(W.line([[X(k), yIn - 0.5, -0.45], [X(k), base + 0.1, -0.45]], '#FDE68A', { op: 0.3, dash: 0.12 }));
        const b = W.bar(X(k), 0, p * hs, p >= 0 ? '#F97316' : '#3B82F6', { base, w: 0.7, d: 0.7, op, tip: many ? `${many} pares somados = ${fmt(p, 4)}` : `${fmt(t.a, 3)} × ${fmt(t.w, 3)} = ${fmt(p, 4)}` }); if (cur !== 'out') g.add(b);
        if (has('sum')) return;
        const eq = txt(g, fmt(p, 2), [X(k), base + p * hs + (p >= 0 ? 0.35 : -0.35), 0.4], { size: 0.46 * z, color: '#FDE68A', weight: 700 }), sx = many ? null : txt(g, '×', [X(k), (yIn + yW) / 2, 0.55], { size: 0.62, color: '#FDE68A', mono: false, weight: 800 });
        if (anim && many) pop(b, true, d0);
        else if (anim) {
          b.visible = false; eq.visible = false;
          const ca = W.box([X(k), yIn, 0], [0.8, 0.8, 0.8], W.valColor(t.a, rangeA)), cw = W.box([X(k), yW, 0], [0.8, 0.8, 0.8], W.valColor(t.w, rangeW)); ca.visible = cw.visible = false; g.add(ca, cw);
          const mid = base + 0.6, sx0 = sx.scale.clone();
          W.anim(560, tt => { const e = W.ease(tt); ca.visible = cw.visible = tt > 0 && tt < 1; ca.position.y = yIn + (mid - yIn) * e; cw.position.y = yW + (mid - yW) * e; const s = 1 - 0.55 * e; ca.scale.setScalar(0.8 * s); cw.scale.setScalar(0.8 * s); sx.scale.copy(sx0).multiplyScalar(1 + 0.7 * Math.sin(Math.PI * tt)); }, () => { ca.visible = cw.visible = false; b.visible = true; eq.visible = true; pop(b, true); }, d0);
        }
      });
    }
    let last = [xEnd, base + c.z0 * hs];
    if (has('sum') && cur !== 'out') {
      const xs = xEnd;
      it.forEach(({ p }, k) => {
        const y0 = base + partial[k] * hs, y1 = base + partial[k + 1] * hs, w = p >= 0 ? 0.8 : 0.6, b = W.box([xs, (y0 + y1) / 2, 0], [w, Math.max(0.02, Math.abs(y1 - y0)), 1.4 - w], p >= 0 ? '#F97316' : '#3B82F6', { tip: `parcela ${k + 1}: ${fmt(p, 4)}` }); g.add(b); contorno(g, [xs, (y0 + y1) / 2, 0], [w + 0.02, Math.max(0.02, Math.abs(y1 - y0)), 1.42 - w], '#0B1124');
        if (fresh && cur === 'sum') { const from = [X(k), base + p * hs / 2, 0], to = b.position.clone(); W.anim(700, t => { const e = W.ease(t); b.position.set(from[0] + (to.x - from[0]) * e, from[1] + (to.y - from[1]) * e + Math.sin(Math.PI * e) * 1.2, 0); }, null, k * 260); }
      });
      const yz = base + c.z0 * hs; g.add(W.box([xs, yz, 0], [1.3, 0.05, 0.9], '#FFFFFF')); if (cur === 'sum') lado(txt(g, `soma ${fmt(c.z0, 3)}`, [xs + 0.75, yz + 0.35, 0.3], { size: 0.46 * z }), 0);
    }
    if (has('scale') && cur !== 'out') { const xs = xEnd + 1.6, h = c.z1 * hs, b = W.bar(xs, 0, h, '#FDE68A', { base, w: 0.8, d: 0.8 }); g.add(b); if (fresh && cur === 'scale') W.anim(800, t => { const hh = (c.z0 + (c.z1 - c.z0) * W.ease(t)) * hs, aa = Math.max(0.02, Math.abs(hh)); b.scale.y = aa; b.position.y = base + hh / 2; }); txt(g, '÷ √2', [xs, base + (h >= 0 ? -0.45 : 0.45), 0.5], { size: 0.4 * z, color: '#FDE68A' }); last = [xs, base + h]; }
    if (has('bias') && cur !== 'out') { const xs = xEnd, y0 = base + c.z1 * hs, y1 = base + c.z2 * hs, b = W.box([xs, (y0 + y1) / 2, 0], [0.9, Math.max(0.03, Math.abs(y1 - y0)), 0.9], COL.param, { tip: `viés = ${fmt(r.bias, 4)}` }); g.add(cur === 'bias' ? pop(b, fresh) : b); g.add(W.box([xs, y1, 0], [1.3, 0.05, 0.95], COL.param)); if (cur === 'bias') lado(txt(g, `com viés ${fmt(c.z2, 3)}`, [xs + 0.75, y1 + 0.35, 0.3], { size: 0.46 * z, color: COL.param }), 0); last = [xs, y1]; }
    if (has('act') && cur !== 'out') {
      const ax = xEnd + 3.5, ay = base + 0.4, sc = 0.52, f = E.ACT[r.act], cg = new T3.Group(); cg.position.set(ax, ay, 0.2); g.add(cg);
      const pts = []; for (let t = -3.5; t <= 3.5; t += 0.25) pts.push([t * sc, f(t) * sc, 0]); tube(cg, pts, COL.mlp, 0.045);
      cg.add(W.line([[-3.6 * sc, 0, 0], [3.6 * sc, 0, 0]], '#5A6488')); cg.add(W.line([[0, -1.6 * sc, 0], [0, 3.6 * sc, 0]], '#5A6488'));
      const zc = Math.max(-3.5, Math.min(3.5, c.z2)), pt = W.sphere([zc * sc, 0, 0], 0.14, '#FFFFFF'); cg.add(pt);
      cg.add(W.line([[zc * sc, 0, 0], [zc * sc, f(zc) * sc, 0], [0, f(zc) * sc, 0]], '#FDE68A', { dash: 0.1 }));
      if (fresh && cur === 'act') W.anim(1100, t => { const e = W.ease(t); pt.position.y = f(zc) * sc * e; }); else pt.position.y = f(zc) * sc;
      txt(cg, r.act.toUpperCase(), [0.4, 3.9 * sc, 0], { size: 0.42 * z, color: COL.mlp }); txt(cg, `entra ${fmt(c.z2, 2)}`, [zc * sc, -0.45, 0], { size: 0.36 * z });
      last = [ax + zc * sc, ay + f(zc) * sc];
    }
    if (cur !== 'mul' && cur !== 'out') g.add(W.line([[last[0] + 0.5, last[1], 0], [xr - 0.25, yOut, 0]], '#FDE68A', { dash: 0.15, op: cur === 'sum' && (r.scale || r.bias != null || r.act) ? 0 : 0.9 }));
  }

  function buildSoft(g, r, has, cur, fresh) {
    const allP = E.softmax(r.scores).probs; let idx = r.scores.map((_, j) => j), other = null;
    if (idx.length > 10) { idx.sort((a, b) => r.scores[b] - r.scores[a]); const top = idx.slice(0, 8); if (!top.includes(r.sel)) top[7] = r.sel; other = idx.filter(j => !top.includes(j)); idx = top; }
    const m = idx.length + (other ? 1 : 0), X = t => (t - (m - 1) / 2) * 1.15 - 2.6, base = 2.2;
    const mx = Math.max(...r.scores.filter(Number.isFinite)), ex = r.scores.map(s => (s === -Infinity ? 0 : Math.exp(s - mx))), exSum = ex.reduce((a, b) => a + b, 0);
    const fin = r.scores.filter(Number.isFinite), hs = 2.2 / Math.max(1e-9, ...fin.map(Math.abs));
    const items = idx.map(j => ({ j, label: r.labels[j], s: r.scores[j], e: ex[j], p: allP[j] }));
    if (other) items.push({ j: -1, label: `outras ${other.length}`, s: null, e: other.reduce((a, j) => a + ex[j], 0), p: other.reduce((a, j) => a + allP[j], 0) });
    g.add(W.line([[X(0) - 0.7, base, 0], [X(m - 1) + 0.7, base, 0]], '#5A6488'));
    items.forEach((it, t) => {
      const sel = it.j === r.sel, ninf = it.s === -Infinity; let h, col, lab;
      if (has('pizza')) { h = it.p * 4.5; col = sel ? '#FFFFFF' : COL.prob; lab = `${fmt(it.p * 100, 1)}%`; }
      else if (has('exp')) { h = (it.e / Math.max(...ex)) * 3; col = '#F9A8D4'; lab = it.s == null ? '' : ninf ? '0' : fmt(Math.exp(it.s), 2); }
      else { h = ninf ? -1.6 : it.s == null ? 0 : it.s * hs; col = ninf ? COL.neg : it.s >= 0 ? COL.k : '#3B82F6'; lab = it.s == null ? '…' : ninf ? '−∞' : fmt(it.s, 2); }
      const click = r.onScore && it.j >= 0 && !ninf ? () => W.inspect(r.onScore(it.j)) : null;
      const b = W.bar(X(t), 0, h, col, { base, w: 0.75, d: 0.75, op: ninf ? 0.5 : 1, tip: click ? `ver como a nota de “${it.label}” foi calculada` : it.label, onClick: click }); g.add(fresh && cur === 'scores' ? pop(b, true, t * 70) : b);
      if (fresh && (cur === 'exp' || cur === 'pizza')) { const prevH = cur === 'exp' ? (ninf ? -1.6 : (it.s || 0) * hs) : (it.e / Math.max(...ex)) * 3; W.anim(900, tt => { const hh = prevH + (h - prevH) * W.ease(tt), aa = Math.max(0.02, Math.abs(hh)); b.scale.y = aa; b.position.y = base + hh / 2; }, null, t * 50); }
      txt(g, it.label, [X(t), base - 0.45 + Math.min(0, h), 0.5], { size: 0.3, color: sel ? '#FFFFFF' : '#C9D3F5' });
      txt(g, lab, [X(t), base + Math.max(0, h) + 0.35, 0], { size: 0.3, color: sel ? '#FFFFFF' : '#FDE68A' });
    });
    if (has('sum') && !has('pizza')) { const xs = X(m - 1) + 2.2; let y = base; items.forEach((it, t) => { if (it.e <= 0) return; const hh = (it.e / exSum) * 4.5; g.add(W.box([xs, y + hh / 2, 0], [0.9, Math.max(0.01, hh - 0.03), 0.9], W.tokColor(t))); y += hh; }); txt(g, `Σ = ${fmt(r.scores.reduce((a, x) => a + (x === -Infinity ? 0 : Math.exp(x)), 0), 3)}`, [xs, y + 0.45, 0], { size: 0.36 }); }
    if (has('pizza')) {
      const cx = X(m - 1) + 3.6, cy = 4.4, R0 = 2.1; let a0 = 0;
      items.forEach((it, t) => {
        if (it.p < 1e-4) return; const len = it.p * Math.PI * 2, sel = it.j === r.sel, mid = a0 + len / 2;
        const geo = new T3.CylinderGeometry(R0, R0, 0.35, 64, 1, false, a0, Math.max(0.001, len)), mesh = new T3.Mesh(geo, new T3.MeshStandardMaterial({ color: sel ? '#FFFFFF' : W.tokColor(t), emissive: sel ? '#FFFFFF' : W.tokColor(t), emissiveIntensity: 0.25, roughness: 0.5 }));
        mesh.rotation.x = Math.PI / 2; const off = sel ? 0.35 : 0; mesh.position.set(cx + Math.sin(mid) * off, cy + Math.cos(mid) * off, 0); g.add(fresh && cur === 'pizza' ? pop(mesh, true, t * 90) : mesh);
        if (it.p > 0.04) txt(g, `${it.label} ${fmt(it.p * 100, 0)}%`, [cx + Math.sin(mid) * (R0 + 0.9), cy + Math.cos(mid) * (R0 + 0.6), 0.3], { size: 0.3, color: sel ? '#FFFFFF' : '#EAF0FF' });
        a0 += len;
      });
      txt(g, '100%', [cx, cy - R0 - 0.6, 0], { size: 0.34, color: '#8A94B8' });
    }
  }

  function buildSum(g, r, has, cur, fresh) {
    const ph = retrato(), z = ph ? 1.2 : 1, part = r.parts[0].v, hs = 2.6 / Math.max(1e-9, ...r.parts.map(p => Math.abs(p.v)), Math.abs(r.out)), base = 3.4, X = [0, 2.2], xs = 4.8, xr = 7.4, st = has('stack');
    g.add(W.line([[-0.9, base, 0], [xr, base, 0]], '#5A6488')); const y1 = regua(g, xr, base, 2.8, hs, r.out);
    r.parts.forEach((p, k) => { const h = p.v * hs, b = W.bar(X[k], 0, h, p.col, { base, w: 1.1, d: 1.1, op: st ? 0.3 : 1, tip: p.src ? 'clique para ver de onde veio' : p.label, onClick: p.src ? () => W.inspect(p.src()) : null }); g.add(cur === 'parts' ? pop(b, fresh, k * 200) : b);
      txt(g, p.label, [X[k], base + (h >= 0 ? -0.45 : 0.45), 0.6], { size: 0.42 * z, mono: false, color: p.col, weight: 700 }); txt(g, fmt(p.v, 3), [X[k], base + h + (h >= 0 ? 0.42 : -0.42), 0], { size: 0.46 * z });
      if (!st) return; const y0 = base + (k ? part * hs : 0), c = W.box([xs, y0 + h / 2, k ? 0.02 : 0], [k ? 1 : 1.1, Math.max(0.02, Math.abs(h)), k ? 1.14 : 1.1], p.col, { op: k ? 0.85 : 1 }); g.add(c); contorno(g, [xs, y0 + h / 2, 0], [1.12, Math.max(0.02, Math.abs(h)), 1.16], '#0B1124');
      if (fresh && cur === 'stack') { const to = c.position.clone(); W.anim(800, t => { const e = W.ease(t); c.position.set(X[k] + (xs - X[k]) * e, base + h / 2 + (to.y - base - h / 2) * e + Math.sin(Math.PI * e) * 0.8, to.z); }, null, k * 500); } });
    txt(g, '+', [(X[0] + X[1]) / 2, base + 0.4, 0.4], { size: 0.6, color: '#FDE68A', weight: 800, mono: false });
    if (st) { g.add(W.box([xs, y1, 0], [1.5, 0.05, 1.2], '#FFFFFF')); g.add(W.line([[xs + 0.75, y1, 0], [xr - 0.25, y1, 0]], '#FDE68A', { dash: 0.15 })); }
  }

  // um peso: a vida dele durante o treino, e o erro do modelo se ele fosse outro
  function buildParam(g, r, cur, fresh) {
    const z = retrato() ? 1.3 : 1, w = 9, h = 4.6, frame = (P, sx, sy) => { const xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys, ...(sy || [])), y1 = Math.max(...ys, ...(sy || [])); return { X: v => (v - x0) / (x1 - x0 || 1) * w, Y: v => 1 + (v - y0) / (y1 - y0 || 1) * h, x0, x1, y0, y1 }; };
    const eixo = y => g.add(W.line([[0, y, 0], [w, y, 0]], '#5A6488'));
    if (cur === 'filme') {
      const P = W.S.train.film.map(f => [f.step, r.mat(f.model)[r.r][r.c]]), f = frame(P, null, [0]), ln = tube(g, P.map(([a, b]) => [f.X(a), f.Y(b), 0]), COL.param, 0.07), ball = W.sphere([w, f.Y(r.v), 0], 0.2, '#FFFFFF', { glow: 0.8 }); g.add(ball); if (fresh) { crescer(ln, 2200); W.anim(2200, t => { const s = W.ease(t) * f.x1; let k = P.findIndex(p => p[0] >= s); if (k < 1) k = 1; const [a, b] = [P[k - 1], P[k]], q = (s - a[0]) / (b[0] - a[0]); ball.position.set(f.X(s), f.Y(a[1] + (b[1] - a[1]) * q), 0); }); }
      eixo(f.Y(0)); lado(txt(g, '0', [-0.3, f.Y(0), 0], { size: 0.4 * z, color: '#8A94B8' }), 1);
      lado(txt(g, `sorteado: ${fmt(P[0][1], 2)}`, [-0.3, f.Y(P[0][1]) + (Math.abs(f.Y(P[0][1]) - f.Y(0)) < 0.5 ? (P[0][1] < 0 ? -0.5 : 0.5) : 0), 0], { size: 0.42 * z, color: '#C9D3F5' }), 1); lado(txt(g, fmt(r.v, 3), [w + 0.4, f.Y(r.v), 0], { size: 0.7 * z, weight: 800 }), 0).userData.pri = 9;
      txt(g, `passos do treino (0 a ${f.x1})`, [w / 2, 0.35, 0], { size: 0.38 * z, mono: false, color: '#8A94B8' });
    } else {
      const q = valley(r);
      if (!q.done) {
        eixo(0.8); txt(g, 'medindo o erro…', [w / 2, 3, 0], { size: 0.6 * z }).userData.pri = 9;
        const vez = (calc = {}), go = () => { if (calc !== vez || vale !== q || !g.parent) return; const t0 = performance.now(); while (!q.done && performance.now() - t0 < 26) q.step(); if (q.done) { calc = null; W.H.refaz(); } else setTimeout(go, 0); }; setTimeout(go, 20); return;
      }
      const P = q.pts, f = frame(P, null, [q.here - 0.03, q.here + 0.25]), ln = tube(g, P.map(([a, b]) => [f.X(a), f.Y(b), 0]), COL.grad, 0.07); if (fresh) crescer(ln, 1500);
      const y = f.Y(q.here), b = W.sphere([w / 2, y + 0.26, 0], 0.24, '#FFFFFF', { glow: 0.8 }); g.add(b); if (fresh) W.anim(1600, t => { const x = Math.cos(t * 9) * Math.pow(1 - t, 1.5) * 0.42 + 0.5, k = x * (P.length - 1), i = Math.min(P.length - 2, Math.floor(k)); b.position.set(x * w, f.Y(P[i][1] + (P[i + 1][1] - P[i][1]) * (k - i)) + 0.26, 0); });
      g.add(W.line([[w / 2, 0.8, 0], [w / 2, y, 0]], '#FDE68A', { dash: 0.15 })); txt(g, `valor aprendido: ${fmt(r.v, 3)}`, [w / 2, 0.4, 0], { size: 0.5 * z, weight: 800 }).userData.pri = 9; eixo(0.8);
      txt(g, fmt(P[0][0], 2), [0, 0.4, 0], { size: 0.38 * z, color: '#8A94B8' }); txt(g, fmt(P[P.length - 1][0], 2), [w, 0.4, 0], { size: 0.38 * z, color: '#8A94B8' });
      [0, P.length - 1].forEach(k => txt(g, `erro ${fmt(P[k][1], 2)}`, [f.X(P[k][0]), f.Y(P[k][1]) + 0.45, 0], { size: 0.4 * z, color: '#FCA5A5' })); txt(g, `erro ${fmt(q.here, 2)}`, [w / 2, y + 0.95, 0], { size: 0.46 * z, color: '#FCA5A5' });
      if (q.marca) { // onde o fundo fica de verdade, para comparar com o ponto
        const x = f.X(q.fundo), yf = f.Y(q.lo), G = '#4ADE80'; g.add(W.line([[x, 0.8, 0], [x, yf, 0]], G, { dash: 0.15 })); g.add(W.sphere([x, yf, 0.08], 0.13, G));
        txt(g, `fundo do vale: ${fmt(q.fundo, 3)}`, [x, -0.4, 0], { size: 0.44 * z, weight: 700, color: G }).userData.pri = 8;
      }
    }
  }
})();
