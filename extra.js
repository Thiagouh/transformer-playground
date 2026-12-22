/* Transformer 3D — "por dentro" de qualquer número, prólogo e cena de treino.
   Cada número do modelo tem uma "receita": de quais números ele veio e qual conta foi feita.
   A cena "dentro" monta a conta na sua frente, com os valores reais. */
(function () {
  'use strict';
  const { E, M, T3 } = W, V = M.VOCAB, COL = W.COL, $ = W.$, fmt = W.fmt;
  const H = W.H, { grow, pop, txt, vec } = H;
  const tr = () => W.S.tr, md = () => W.S.model, wd = i => `“${W.S.words[i]}”`;

  /* ================= receitas ================= */
  const ANA_NEURON = 'Um neurônio é uma votação ponderada: cada entrada dá o seu voto, o peso diz quanto aquele voto vale (e se é contra ou a favor), soma-se tudo, e a ativação decide quanto passar adiante.';
  const R = (W.R = {
    qkv(l, h, n, i, c) { const L = tr().layers[l], Wm = md().blocks[l].heads[h]['W' + n.toLowerCase()], x = L.attnIn[i], nome = { Q: 'Query', K: 'Key', V: 'Value' }[n];
      return { kind: 'dot', title: `${nome} de ${wd(i)}, componente ${c + 1} de 2`, where: `Bloco ${l + 1} · cabeça ${h + 1}`, ana: `Esta coordenada da ${nome} é uma mistura das 4 coordenadas do token, com receita fixa dada pela coluna ${c + 1} de W_${n}. A outra coordenada usa a outra coluna.`, inLabel: `x de ${wd(i)}`, wLabel: `W_${n}, coluna ${c + 1}`, wParam: true, terms: x.map((a, d) => ({ a, w: Wm[d][c] })), bias: null, out: L.heads[h][n][i][c] }; },
    score(l, h, i, j) { const hd = tr().layers[l].heads[h];
      return { kind: 'dot', title: `Nota de ${wd(i)} para ${wd(j)}`, where: `Bloco ${l + 1} · cabeça ${h + 1} · atenção`, ana: 'A Query de um token encontra a Key de outro: se apontam para o mesmo lado, a nota é alta; se apontam para lados opostos, é negativa. É um produto escalar, igual ao de um neurônio, só que os dois lados foram calculados agora.', inLabel: `q de ${wd(i)}`, wLabel: `k de ${wd(j)}`, wParam: false, terms: hd.Q[i].map((a, c) => ({ a, w: hd.K[j][c] })), bias: null, scale: 1 / Math.sqrt(hd.dk), out: hd.Ss[i][j] }; },
    attn(l, h, i, sel) { const hd = tr().layers[l].heads[h];
      return { kind: 'softmax', title: `Atenção de ${wd(i)}`, where: `Bloco ${l + 1} · cabeça ${h + 1}`, ana: 'Pizza de atenção: cada token tem 100% de atenção para dividir entre ele mesmo e os anteriores. Notas altas ganham fatias maiores. Quem está no futuro não ganha fatia nenhuma.', labels: W.S.words.slice(), scores: hd.Sm[i].slice(), sel, onScore: j => (hd.Sm[i][j] === -Infinity ? null : R.score(l, h, i, j)) }; },
    mix(l, h, i, c) { const hd = tr().layers[l].heads[h];
      return { kind: 'dot', title: `Saída da cabeça ${h + 1} para ${wd(i)}, componente ${c + 1}`, where: `Bloco ${l + 1} · mistura dos Values`, ana: 'Um smoothie: cada token entra com a sua “fruta” (o Value), na proporção da sua fatia de atenção. O resultado é uma média ponderada.', inLabel: 'pesos de atenção (fatias)', wLabel: `Values, componente ${c + 1}`, wParam: false, terms: hd.A[i].map((a, k) => ({ a, w: hd.V[k][c], tag: W.S.words[k] })), bias: null, out: hd.O[i][c] }; },
    wo(l, i, j) { const L = tr().layers[l], b = md().blocks[l];
      return { kind: 'dot', title: `Resumo da atenção para ${wd(i)}, coordenada ${j + 1}`, where: `Bloco ${l + 1} · projeção W_O`, ana: `As ${L.heads.length} cabeças entregaram anotações de ${L.heads[0].dk} números cada. W_O junta as ${L.concat[0].length} anotações num resumo de ${L.attnOut[0].length} números, no mesmo formato do vetor do token.`, inLabel: L.heads.length === 2 ? '[O₁ | O₂]' : `[O₁ | … | O${L.heads.length}]`, wLabel: `W_O, coluna ${j + 1}`, wParam: true, terms: L.concat[i].map((a, c) => ({ a, w: b.Wo[c][j] })), bias: b.bo[j], out: L.attnOut[i][j] }; },
    res(l, which, i, j) { const L = tr().layers[l];
      const parts = which === 1 ? [{ v: L.in[i][j], label: 'x (o que já havia)', col: '#E2E8F0' }, { v: L.attnOut[i][j], label: 'ajuste da atenção', col: COL.att }] : [{ v: L.mid[i][j], label: 'x (o que já havia)', col: '#E2E8F0' }, { v: L.mlpOut[i][j], label: 'ajuste da MLP', col: COL.mlp }];
      return { kind: 'sum', title: `Soma residual de ${wd(i)}, coordenada ${j + 1}`, where: `Bloco ${l + 1} · residual ${which}`, ana: 'Caderno de rascunho: a etapa escreve a sua observação na margem, mas não apaga o que já estava escrito. O novo valor é o antigo mais o ajuste.', parts, out: which === 1 ? L.res1[i][j] : L.out[i][j] }; },
    xsum(i, j) { const t = tr(); return { kind: 'sum', title: `Entrada de ${wd(i)}, coordenada ${j + 1}`, where: 'embedding + posição', ana: 'O mesmo morador (a palavra) em outra cadeira (a posição) fica num lugar diferente da sala.', parts: [{ v: t.X0[i][j], label: 'embedding (o que é)', col: COL.act }, { v: t.P[i][j], label: 'posição (onde está)', col: COL.pos }], out: t.X[i][j] }; },
    hidden(l, i, j) { const L = tr().layers[l], b = md().blocks[l];
      return { kind: 'dot', title: `Neurônio ${j + 1} de ${L.pre[0].length}, para ${wd(i)}`, where: `Bloco ${l + 1} · MLP · camada oculta`, ana: ANA_NEURON, inLabel: `entrada (x de ${wd(i)} normalizado)`, wLabel: `pesos do neurônio ${j + 1} (W₁)`, wParam: true, terms: L.mlpIn[i].map((a, d) => ({ a, w: b.W1[d][j] })), bias: b.b1[j], act: W.FLAGS.act, out: L.hidden[i][j] }; },
    mlpOut(l, i, j) { const L = tr().layers[l], b = md().blocks[l];
      return { kind: 'dot', title: `Saída ${j + 1} de ${L.mlpOut[0].length} da MLP, para ${wd(i)}`, where: `Bloco ${l + 1} · MLP · camada de saída`, ana: ANA_NEURON + ' Aqui não há ativação: o resultado volta direto para o caderno (residual).', inLabel: 'os 8 neurônios ocultos', wLabel: `W₂, coluna ${j + 1}`, wParam: true, terms: L.hidden[i].map((a, k) => ({ a, w: b.W2[k][j] })), bias: b.b2[j], out: L.mlpOut[i][j] }; },
    logit(k) { const t = tr(), i = t.T - 1;
      return { kind: 'dot', title: `Nota da palavra “${V[k]}”`, where: 'LM Head · logit', ana: 'O resumo final da frase é comparado com a “ficha” da palavra no dicionário (o vetor dela). Quanto mais parecidos na direção, maior a nota.', inLabel: `h (resumo de ${wd(i)})`, wLabel: `ficha de “${V[k]}” (linha de E)`, wParam: true, terms: t.H[i].map((a, d) => ({ a, w: t.Wout[d][k] })), bias: md().bout[k], out: t.logits[i][k] }; },
    probs(sel) { const t = tr(); return { kind: 'softmax', title: 'Probabilidade da próxima palavra', where: 'softmax sobre as 30 palavras', ana: 'Uma roleta: cada palavra do dicionário ganha uma fatia proporcional a e^(nota). A palavra com a maior fatia é a aposta do modelo.', labels: V.slice(), scores: t.logits[t.T - 1].slice(), sel, onScore: k => R.logit(k) }; },
    param(title, v, where) { return { kind: 'param', title, where, v, ana: 'Este número não é calculado durante a leitura da frase: ele é uma configuração da máquina, ajustada durante o treino e depois fixa.' }; },
    norm(l, which, i) { return { kind: 'goto', scene: 'norm', opts: { layer: l, tok: i, norm2: which === 2, final: which === 'f', step: 3 } }; },
    emb(i) { return { kind: 'goto', scene: 'lookup', opts: { tok: i, step: 3 } }; },
  });
  W.inspect = r => { if (!r) return; if (r.kind === 'goto') W.push(r.scene, r.opts); else W.push('dentro', { recipe: r }); };

  /* ================= cena "por dentro" ================= */
  function dotCalc(r) { const p = r.terms.map(t => t.a * t.w), z0 = p.reduce((a, b) => a + b, 0), z1 = r.scale ? z0 * r.scale : z0, z2 = r.bias != null ? z1 + r.bias : z1, out = r.act ? E.ACT[r.act](z2) : z2; return { p, z0, z1, z2, out }; }
  function stepsFor(r) {
    if (r.kind === 'dot') {
      const c = dotCalc(r), n = r.terms.length, s = [
        { id: 'res', txt: `${r.title}. Vamos montar este número a partir dos números que vieram antes.`, tex: `\\text{resultado} = ${fmt(r.out, 3)}` },
        { id: 'in', txt: `De cima: ${r.inLabel}. São ${n} números calculados antes, nesta mesma frase.`, tex: `(${r.terms.map(t => fmt(t.a, 2)).join(',\\ ')})` },
        { id: 'w', txt: r.wParam ? `Logo abaixo: ${r.wLabel}. Estes são pesos aprendidos no treino (borda roxa): a “receita” fixa desta conta.` : `Logo abaixo: ${r.wLabel}. Também foram calculados agora, a partir da frase.`, tex: `(${r.terms.map(t => fmt(t.w, 2)).join(',\\ ')})` },
        { id: 'mul', txt: 'Multiplicamos cada par, coluna por coluna: o número de cima × o número de baixo. Os dois cubos descem e se fundem numa barra, que é o produto (para cima se positivo, para baixo se negativo). Lembrete: negativo × negativo dá positivo.', tex: r.terms.map((t, k) => `${fmt(t.a)}\\cdot${fmt(t.w)}`).slice(0, 5).join(',\\ ') + (n > 5 ? ',\\ \\dots' : '') + `\\;\\to\\; (${c.p.map(x => fmt(x, 2)).slice(0, 5).join(',\\ ')}${n > 5 ? ',\\dots' : ''})` },
        { id: 'sum', txt: 'Somamos todos os produtos (+ entre eles), empilhando as barras uma em cima da outra: as positivas sobem, as negativas descem. Onde a pilha termina é a soma.', tex: `\\sum = ${c.p.map(x => fmt(x, 2)).join(' + ').replace(/\+ −/g, '- ')} = ${fmt(c.z0, 3)}` },
      ];
      if (r.scale) s.push({ id: 'scale', txt: 'Dividimos por √dₖ = √2 para as notas não crescerem demais quando os vetores têm muitas dimensões.', tex: `\\frac{${fmt(c.z0, 3)}}{\\sqrt{2}} = ${fmt(c.z1, 3)}` });
      if (r.bias != null) s.push({ id: 'bias', txt: 'Somamos o viés (bias), mais um número aprendido: ele desloca o resultado, como o “ponto de partida” do neurônio.', tex: `${fmt(c.z1, 3)} + (${fmt(r.bias, 3)}) = ${fmt(c.z2, 3)}` });
      if (r.act) s.push({ id: 'act', txt: `A ativação ${r.act.toUpperCase()} decide quanto passa adiante: valores positivos passam quase inteiros, negativos são achatados perto de zero.`, tex: `\\operatorname{${r.act.toUpperCase()}}(${fmt(c.z2, 3)}) = ${fmt(c.out, 3)}` });
      s.push({ id: 'out', txt: 'Este é o número que você clicou. Toda a rede é feita de contas como esta, repetidas milhares de vezes.', tex: `\\text{resultado} = ${fmt(c.out, 3)}` });
      return s;
    }
    if (r.kind === 'softmax') return [
      { id: 'scores', txt: `As notas de cada candidato. Elas podem ser negativas e não somam nada em especial.${r.onScore ? ' Clique numa barra para ver como aquela nota foi calculada.' : ''}`, tex: 's = (' + r.scores.slice(0, 8).map(x => (x === -Infinity ? '-\\infty' : fmt(x, 2))).join(',\\ ') + (r.scores.length > 8 ? ',\\ \\dots' : '') + ')' },
      { id: 'exp', txt: 'Aplicamos e^nota: tudo fica positivo, notas maiores ficam muito maiores, e −∞ vira exatamente 0.', tex: 'e^{s_j}' },
      { id: 'sum', txt: 'Somamos todas as exponenciais: é o tamanho da pizza inteira.', tex: `\\sum_j e^{s_j} = ${fmt(r.scores.reduce((a, x) => a + (x === -Infinity ? 0 : Math.exp(x)), 0), 3)}` },
      { id: 'pizza', txt: `Cada fatia é a exponencial dividida pela soma. As fatias somam 100%. A fatia de ${r.labels[r.sel] ? '“' + r.labels[r.sel] + '”' : 'destaque'} está destacada.`, tex: (() => { const sm = E.softmax(r.scores).probs; return `p_{\\text{${r.labels[r.sel]}}} = \\frac{e^{${fmt(r.scores[r.sel], 2)}}}{\\sum_j e^{s_j}} = ${fmt(sm[r.sel] * 100, 1)}\\%`; })() },
    ];
    if (r.kind === 'sum') return [
      { id: 'res', txt: `${r.title}.`, tex: `\\text{resultado} = ${fmt(r.out, 3)}` },
      { id: 'parts', txt: `Duas parcelas: ${r.parts.map(p => p.label).join(' e ')}.`, tex: r.parts.map(p => fmt(p.v, 3)).join(',\\quad ') },
      { id: 'stack', txt: 'Somar é empilhar: a segunda barra começa onde a primeira termina.', tex: `${r.parts.map(p => fmt(p.v, 3)).join(' + ')} = ${fmt(r.out, 3)}` },
    ];
    return [{ id: 'param', txt: `${r.title}. ${r.where || ''}`, tex: `${fmt(r.v, 4)}`, act: { label: 'Ver como os pesos foram aprendidos ▸', fn: () => W.push('treino') } }];
  }

  W.dive('dentro', {
    title: c => (c.recipe ? `Por dentro · ${c.recipe.where || ''}` : 'Por dentro'), color: '#FDE68A',
    view: c => { const r = c.recipe, n = r.kind === 'dot' ? r.terms.length : r.kind === 'softmax' ? Math.min(10, r.scores.length) : 3; return W.view([1.5, 3.2, 0], 12 + n * 0.9, -0.12, 1.32); },
    steps: c => stepsFor(c.recipe),
    ana: c => c.recipe.ana,
    build(g, k, fresh, c) {
      const r = c.recipe, steps = stepsFor(r), ids = steps.slice(0, k + 1).map(s => s.id), has = id => ids.includes(id), cur = steps[k].id;
      txt(g, r.title, [1.5, 8.6, 0], { size: 0.5, mono: false, weight: 700, color: '#FDE68A' });
      if (r.kind === 'dot') buildDot(g, r, has, cur, fresh);
      else if (r.kind === 'softmax') buildSoft(g, r, has, cur, fresh);
      else if (r.kind === 'sum') buildSum(g, r, has, cur, fresh);
      else { const b = W.box([1.5, 3.5, 0], [2, 2, 2], W.valColor(r.v, Math.abs(r.v) || 1)); g.add(pop(b, fresh)); txt(g, fmt(r.v, 3), [1.5, 5.2, 0], { size: 0.7 }); }
    },
  });

  function buildDot(g, r, has, cur, fresh) {
    const c = dotCalc(r), n = r.terms.length, X = t => (t - (n - 1) / 2) * 1.25 - 2.2, xEnd = X(n - 1) + 2.2, yIn = 6.2, yW = 4.8, base = 1.4;
    let cum = 0; const partial = [0]; c.p.forEach(p => { cum += p; partial.push(cum); });
    const hs = 2.3 / Math.max(1e-9, ...c.p.map(Math.abs), ...partial.map(Math.abs), Math.abs(c.z2), Math.abs(c.out));
    const rangeA = W.maxAbs(r.terms.map(t => t.a)), rangeW = W.maxAbs(r.terms.map(t => t.w));
    const resPos = [xEnd + (r.act ? 7.2 : 4.4), 3.4, 0];
    // resultado (sempre visível)
    const rc = W.box(resPos, [1.3, 1.3, 1.3], W.valColor(c.out, Math.max(Math.abs(c.out), rangeA)), { glow: has('out') ? 0.8 : 0.3 }); g.add(cur === 'res' ? pop(rc, fresh) : rc);
    txt(g, has('out') || cur === 'res' ? fmt(c.out, 3) : '?', [resPos[0], resPos[1] + 1.2, 0], { size: 0.55 });
    txt(g, 'resultado', [resPos[0], resPos[1] - 1.05, 0], { size: 0.3, mono: false, color: '#8A94B8' });
    if (has('in')) {
      txt(g, r.inLabel, [X(0) - 0.6 - r.inLabel.length * 0.095, yIn, 0], { size: 0.3, mono: false, color: COL.act });
      r.terms.forEach((t, k) => { const b = W.box([X(k), yIn, 0], [0.8, 0.8, 0.8], W.valColor(t.a, rangeA), { tip: `${fmt(t.a, 4)}` }); g.add(cur === 'in' ? pop(b, fresh, k * 90) : b); txt(g, fmt(t.a, 2), [X(k), yIn + 0.75, 0], { size: 0.32 }); if (t.tag) txt(g, t.tag, [X(k), yIn + 1.2, 0], { size: 0.28, color: W.tokColor(k) }); });
    }
    if (has('w')) {
      txt(g, r.wLabel, [X(0) - 0.6 - r.wLabel.length * 0.095, yW, 0], { size: 0.3, mono: false, color: r.wParam ? COL.param : COL.v });
      r.terms.forEach((t, k) => { const b = W.box([X(k), yW, 0], [0.8, 0.8, 0.8], W.valColor(t.w, rangeW), { tip: `${fmt(t.w, 4)}` }); g.add(cur === 'w' ? pop(b, fresh, k * 90) : b); if (r.wParam) { const e = new T3.LineSegments(new T3.EdgesGeometry(new T3.BoxGeometry(0.9, 0.9, 0.9)), new T3.LineBasicMaterial({ color: COL.param })); e.position.set(X(k), yW, 0); g.add(e); } txt(g, fmt(t.w, 2), [X(k), yW - 0.75, 0], { size: 0.32, color: '#C4B5FD' }); txt(g, '×', [X(k), (yIn + yW) / 2, 0.5], { size: 0.4, color: '#8A94B8' }); });
    }
    if (has('mul')) {
      g.add(W.line([[X(0) - 0.7, base, 0], [X(n - 1) + 0.7, base, 0]], '#5A6488'));
      const per = 650 / W.S.speed;
      c.p.forEach((p, k) => {
        const t = r.terms[k], d0 = k * per, anim = fresh && cur === 'mul';
        // coluna do par: linha guia de cima a baixo
        g.add(W.line([[X(k), yIn - 0.5, -0.45], [X(k), base + 0.1, -0.45]], '#FDE68A', { op: has('sum') ? 0.12 : 0.3, dash: 0.12 }));
        const b = W.bar(X(k), 0, p * hs, p >= 0 ? '#F97316' : '#3B82F6', { base, w: 0.7, d: 0.7, op: has('sum') ? 0.25 : 1, tip: `${fmt(t.a, 3)} × ${fmt(t.w, 3)} = ${fmt(p, 4)}` }); g.add(b);
        const eq = txt(g, `${fmt(t.a, 2)} × ${fmt(t.w, 2)} = ${fmt(p, 2)}`, [X(k), base + Math.max(0, p * hs) + 0.42 + (k % 2) * 0.48, 0.4], { size: 0.27, color: '#FDE68A', bg: '#0B1124CC' });
        const sx = txt(g, '×', [X(k), (yIn + yW) / 2, 0.55], { size: 0.62, color: '#FDE68A', mono: false, weight: 800 });
        const se = txt(g, '=', [X(k), (yW + base) / 2 + 0.3, 0.55], { size: 0.55, color: '#FDE68A', mono: false, weight: 800 });
        if (has('sum')) { eq.visible = false; sx.visible = false; se.visible = false; }
        if (anim) {
          b.visible = false; eq.visible = false; se.visible = false;
          const ca = W.box([X(k), yIn, 0], [0.8, 0.8, 0.8], W.valColor(t.a, rangeA)), cw = W.box([X(k), yW, 0], [0.8, 0.8, 0.8], W.valColor(t.w, rangeW)); ca.visible = cw.visible = false; g.add(ca, cw);
          const mid = base + 0.6, sx0 = sx.scale.clone();
          W.anim(560, tt => { const e = W.ease(tt); ca.visible = cw.visible = tt > 0; ca.position.y = yIn + (mid - yIn) * e; cw.position.y = yW + (mid - yW) * e; const s = 1 - 0.55 * e; ca.scale.setScalar(0.8 * s); cw.scale.setScalar(0.8 * s); sx.scale.copy(sx0).multiplyScalar(1 + 0.7 * Math.sin(Math.PI * tt)); }, () => { ca.visible = cw.visible = false; b.visible = true; se.visible = true; pop(b, true); W.anim(1, () => {}, () => { eq.visible = true; }, 250); }, d0);
        } else if (!has('sum')) { /* estado final já visível */ }
        if (has('sum') && k < n - 1) txt(g, '+', [X(k) + 0.62, base + 0.55, 0.5], { size: 0.45, color: '#FDE68A', mono: false, weight: 800 });
      });
    }
    if (has('sum')) {
      const xs = xEnd;
      g.add(W.line([[xs - 0.8, base, 0], [xs + 0.8, base, 0]], '#5A6488'));
      c.p.forEach((p, k) => {
        const y0 = base + partial[k] * hs, y1 = base + partial[k + 1] * hs, b = W.box([xs, (y0 + y1) / 2, 0], [0.8, Math.max(0.02, Math.abs(y1 - y0)), 0.8], p >= 0 ? '#F97316' : '#3B82F6', { tip: `parcela ${k + 1}: ${fmt(p, 4)}` }); g.add(b);
        if (fresh && cur === 'sum') { const from = [X(k), base + p * hs / 2, 0], to = b.position.clone(); W.anim(700, t => { const e = W.ease(t); b.position.set(from[0] + (to.x - from[0]) * e, from[1] + (to.y - from[1]) * e + Math.sin(Math.PI * e) * 1.2, 0); }, null, k * 260); }
      });
      const yz = base + c.z0 * hs; g.add(W.line([[xs - 0.9, yz, 0], [xs + 0.9, yz, 0]], '#FFFFFF')); txt(g, `Σ = ${fmt(c.z0, 3)}`, [xs + 1.7, yz, 0], { size: 0.38 });
    }
    let last = [xEnd, base + c.z0 * hs];
    if (has('scale')) { const xs = xEnd + 1.6, h = c.z1 * hs, b = W.bar(xs, 0, h, '#FDE68A', { base, w: 0.8, d: 0.8 }); g.add(b); if (fresh && cur === 'scale') W.anim(800, t => { const hh = (c.z0 + (c.z1 - c.z0) * W.ease(t)) * hs, aa = Math.max(0.02, Math.abs(hh)); b.scale.y = aa; b.position.y = base + hh / 2; }); txt(g, '÷√2', [xs, base - 0.5, 0.5], { size: 0.34, color: '#FDE68A' }); last = [xs, base + h]; }
    if (has('bias')) { const xs = xEnd, y0 = base + c.z1 * hs, y1 = base + c.z2 * hs, b = W.box([xs, (y0 + y1) / 2, 0], [0.8, Math.max(0.02, Math.abs(y1 - y0)), 0.8], COL.param, { tip: `viés = ${fmt(r.bias, 4)}` }); g.add(cur === 'bias' ? pop(b, fresh) : b); g.add(W.line([[xs - 0.9, y1, 0], [xs + 0.9, y1, 0]], COL.param)); txt(g, `+ b → ${fmt(c.z2, 3)}`, [xs - 2.1, y1, 0], { size: 0.34, color: COL.param }); last = [xs, y1]; }
    if (has('act')) {
      const ax = xEnd + 3.6, ay = 3.2, sc = 0.55, f = E.ACT[r.act], cg = new T3.Group(); cg.position.set(ax, ay, 0); g.add(cg);
      const pts = []; for (let t = -3.5; t <= 3.5; t += 0.07) pts.push([t * sc, f(t) * sc, 0]); cg.add(W.line(pts, COL.mlp, { op: 1 }));
      cg.add(W.line([[-3.6 * sc, 0, 0], [3.6 * sc, 0, 0]], '#5A6488')); cg.add(W.line([[0, -1.6 * sc, 0], [0, 3.6 * sc, 0]], '#5A6488'));
      const zc = Math.max(-3.5, Math.min(3.5, c.z2)), pt = W.sphere([zc * sc, 0, 0], 0.12, '#FFFFFF'); cg.add(pt);
      cg.add(W.line([[zc * sc, 0, 0], [zc * sc, f(zc) * sc, 0], [0, f(zc) * sc, 0]], '#FDE68A', { dash: 0.1 }));
      if (fresh && cur === 'act') W.anim(1100, t => { const e = W.ease(t); pt.position.y = f(zc) * sc * e; }); else pt.position.y = f(zc) * sc;
      txt(cg, r.act.toUpperCase(), [2.2 * sc, 3.4 * sc, 0], { size: 0.38, color: COL.mlp }); txt(cg, `z = ${fmt(c.z2, 2)}`, [zc * sc, -0.45, 0], { size: 0.3 });
      last = [ax + zc * sc, ay + f(zc) * sc];
    }
    if (has('out')) g.add(W.line([[last[0] + 0.5, last[1], 0], [resPos[0] - 0.8, resPos[1], 0]], '#FDE68A', { dash: 0.15 }));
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
    const hs = 2.4 / Math.max(1e-9, ...r.parts.map(p => Math.abs(p.v)), Math.abs(r.out)), base = 2.2, X = [-3, -1.2], xs = 1.8;
    const rc = W.box([5.5, 3.4, 0], [1.3, 1.3, 1.3], W.valColor(r.out, Math.abs(r.out) || 1)); g.add(cur === 'res' ? pop(rc, fresh) : rc); txt(g, fmt(r.out, 3), [5.5, 4.6, 0], { size: 0.55 });
    g.add(W.line([[-4, base, 0], [3, base, 0]], '#5A6488'));
    if (has('parts')) r.parts.forEach((p, k) => { const b = W.bar(X[k], 0, p.v * hs, p.col, { base, w: 0.9, d: 0.9 }); g.add(cur === 'parts' ? pop(b, fresh, k * 200) : b); txt(g, p.label, [X[k], base - 0.6 + Math.min(0, p.v * hs), 0.5], { size: 0.3, mono: false, color: p.col }); txt(g, fmt(p.v, 3), [X[k], base + Math.max(0, p.v * hs) + 0.35, 0], { size: 0.34 }); });
    if (has('stack')) { let y = base; r.parts.forEach((p, k) => { const h = p.v * hs, b = W.box([xs, y + h / 2, 0], [0.9, Math.max(0.02, Math.abs(h)), 0.9], p.col); g.add(b); if (fresh && cur === 'stack') { const to = b.position.clone(); W.anim(800, t => { const e = W.ease(t); b.position.set(X[k] + (xs - X[k]) * e, base + h / 2 + (to.y - base - h / 2) * e + Math.sin(Math.PI * e), 0); }, null, k * 400); } y += h; }); g.add(W.line([[xs - 0.9, y, 0], [xs + 0.9, y, 0]], '#FFFFFF')); txt(g, `= ${fmt(r.out, 3)}`, [xs + 1.6, y, 0], { size: 0.38 }); }
  }

  /* ================= prólogo ================= */
  let introHook = null;
  const stopIntro = () => { if (introHook) W.frameHooks.delete(introHook); introHook = null; };
  W.dive('intro', {
    title: 'O que um Transformer faz?', color: '#22D3EE', grid: true,
    view: () => W.view([0.5, 5.6, 0], 19, -0.12, 1.36),
    leave: stopIntro,
    enter() { if (!W.S.explain) W.toggleExplain(); },
    steps: [
      { head: 'Um Transformer completa frases', on: [0], txt: 'Um Transformer lê um texto e tenta adivinhar a próxima palavra. Só isso. Tudo o que você vai ver neste mundo é a maneira de fazer esse chute bem feito.', tex: '\\text{“o gato bebeu”} \\;\\longrightarrow\\; \\boxed{\\;?\\;}', ana: 'É o corretor do teclado do celular, só que capaz de levar em conta a frase inteira.',
        quiz: c => { const p = c.tr.probs[c.T - 1], top = p.map((_, j) => j).sort((a, b) => p[b] - p[a]).slice(0, 4), opts = [top[2], top[0], top[3], top[1]]; return { q: `antes de ver a resposta: qual palavra vem depois de “${W.S.text.trim()}”?`, opts: opts.map(j => V[j]), ok: 1, why: n => `O modelo dá ${fmt(p[opts[n]] * 100, 1)}% para “${V[opts[n]]}”${n === 1 ? ', a sua escolha é a favorita dele' : ` e ${fmt(p[top[0]] * 100, 1)}% para “${V[top[0]]}”, a favorita`}. Avance para ver.` }; } },
      { head: 'A resposta: uma chance para cada palavra', on: [4], txt: c => { const p = c.tr.probs[c.T - 1], b = p.indexOf(Math.max(...p)); return `A resposta deste modelo (treinado agora, no seu navegador): “${V[b]}”, com ${fmt(p[b] * 100, 0)}% de chance. Ele não dá uma palavra só: dá uma chance para cada uma das 30 palavras que conhece.`; }, tex: 'P(\\text{próxima palavra} \\mid \\text{texto})' },
      { head: 'Etapa 1 · palavras viram números', on: [1], txt: 'Etapa 1: cada palavra vira uma lista de 4 números (uma coluna de cubos). Números a rede sabe somar e multiplicar; letras, não.', tex: '\\text{gato} \\;\\to\\; (x_1, x_2, x_3, x_4)', ana: 'Como dar coordenadas no mapa para cada palavra: palavras de sentido parecido ficam perto.' },
      { head: 'Etapa 2 · as palavras conversam (atenção)', on: [2], txt: 'Etapa 2: as palavras “conversam”. Cada uma olha para as anteriores e recebe um ajuste vindo das que importam (a atenção). As linhas mostram quem olha para quem, com a força real calculada.', tex: '\\vec{E}_{\\text{bebeu}} \\;\\leftarrow\\; \\vec{E}_{\\text{bebeu}} + \\Delta\\vec{E}', ana: 'Numa sala, cada pessoa pergunta às que chegaram antes: “o que você sabe que me interessa?”, e anota o que ouviu. Assim “banco” perto de “praça” vira “banco de sentar”, e perto de “dinheiro” vira “banco de dinheiro”.' },
      { head: 'Etapa 3 · cada palavra pensa sozinha (MLP)', on: [3], txt: 'Etapa 3: cada palavra “pensa sozinha” sobre o que recebeu (a MLP, uma rede neural comum). Aqui não há conversa: cada coluna é processada separadamente.', tex: '\\text{MLP}', ana: 'Depois da reunião, cada um volta para a sua mesa e reorganiza as anotações.' },
      { head: 'Etapas 2 e 3 juntas = um bloco, repetido', on: [2, 3], txt: c => `As etapas 2 e 3 formam um bloco, e o bloco se repete. Este modelo tem ${W.S.model.cfg.L} blocos; o GPT-3 tem 96.` + ' As colunas mudam de cor porque os números mudaram.', tex: '\\text{Bloco} = \\text{atenção} + \\text{MLP}', ana: 'Ler a frase duas vezes: na segunda leitura, cada palavra já sabe do contexto.' },
      { quiz: { q: 'quem escolhe a próxima palavra?', opts: ['a atenção', 'a última coluna, comparada com cada palavra do dicionário', 'a primeira palavra da frase'], ok: 1, why: 'A atenção e a MLP preparam as representações; no fim, só o vetor da última posição é comparado com o vocabulário.' },
        head: 'Etapa 4 · a última palavra escolhe a próxima', on: [4], txt: 'Etapa 4: só a última coluna importa para a previsão. Ela é comparada com cada palavra do dicionário e vira uma chance para cada uma.', tex: 'P(\\text{leite}),\\ P(\\text{água}),\\ \\dots', ana: 'Comparar o resumo da frase com a ficha de cada palavra e escolher a que combina melhor.' },
      { head: 'Como ler este mundo', on: [], txt: 'Como ler este mundo: cada cubo é um número (laranja = positivo, azul = negativo, mais forte = maior). Cada coluna é uma palavra. Setas são vetores. E qualquer coisa pode ser clicada para ver de onde veio.', tex: '-2 \\quad -1 \\quad 0 \\quad 1 \\quad 2' },
      { head: 'Por onde explorar', on: [0, 1, 2, 3, 4], txt: 'Agora é com você. O Mapa mostra o caminho completo, estação por estação, com as contas de verdade. O Espaço dos vetores mostra o efeito de cada camada como setas. Camadas mostra a pilha de pesos. Como aprendeu mostra o treino. Clique numa das placas.', tex: '', act: { label: 'Explorar o mapa ▸', fn: () => { W.hist = []; W.open('mapa', { intro: true }); } } },
    ],
    build(g, k, fresh, c) {
      stopIntro();
      const st0 = W.scenes.intro.def.steps[k]; if (st0.head) { const hd = W.label(st0.head, { size: 0.95, color: '#EAF0FF', weight: 800, mono: false }); hd.position.set(0.5, 10.6, 0); g.add(pop(hd, fresh)); }
      const PARTS = ['texto', '1 · números', '2 · conversa', '3 · pensar', '4 · escolher'], PC = ['#94A3B8', COL.act, COL.att, COL.mlp, COL.prob];
      PARTS.forEach((p, n) => { const on = (st0.on || []).includes(n), x = (n - 2) * 3.3 + 0.5;
        const lb = W.label(p, { size: on ? 0.42 : 0.34, color: on ? '#04121A' : '#6B7699', bg: on ? PC[n] : '#121A36', weight: 700, mono: false }); lb.position.set(x, 9.3, 0); g.add(lb);
        if (n < 4) txt(g, '→', [x + 1.65, 9.3, 0], { size: 0.34, color: '#3A4670', mono: false }); });
      const T = c.T, X = i => (i - (T - 1) / 2) * 2.2 - 1.2, tr0 = c.tr, last = T - 1, p = tr0.probs[last];
      const order = p.map((_, j) => j).sort((a, b) => p[b] - p[a]);
      if (k < 7) {
        if (k === 2) txt(g, `${c.tr.X0[0].length} números por palavra`, [X(T - 1) + 2.6, 3.2, 0], { size: 0.38, color: '#C9D3F5', mono: false });
        c.words.forEach((w, i) => { const l = txt(g, w, [X(i), 7, 0], { size: 0.75, bg: '#18213FDD' }); if (k === 0 && fresh) pop(l, true, i * 200); });
        const qx = X(T); if (k <= 1) { const q = W.box([qx, 7, 0], [1.4, 1.1, 0.4], '#22D3EE', { glow: 0.9, op: 0.85 }); g.add(q); txt(g, '?', [qx, 7, 0.4], { size: 0.9, color: '#04121A', weight: 800, mono: false }); }
        if (k === 1) order.slice(0, 5).forEach((j, r) => { const h = Math.max(0.05, p[j] * 4); const b = W.bar(qx + (r - 2) * 0.75, 0, h, r === 0 ? '#FFFFFF' : COL.prob, { base: 1.6, w: 0.55, d: 0.55 }); g.add(pop(b, fresh, r * 150)); txt(g, V[j], [qx + (r - 2) * 0.75, 1.2, 0.4], { size: 0.28 }); txt(g, `${fmt(p[j] * 100, 0)}%`, [qx + (r - 2) * 0.75, 1.6 + h + 0.3, 0], { size: 0.26 }); });
      }
      const nd = c.tr.X0[0].length, sp = Math.min(0.95, 3.8 / Math.max(1, nd - 1)), cs = Math.min(0.8, sp * 0.86), colsOf = Mx => Mx.map((row, i) => row.map((v, j) => ({ v, pos: [X(i), 1.3 + j * sp, 0] })));
      if (k >= 2 && k <= 6) {
        const Mx = k >= 5 ? tr0.layers[tr0.layers.length - 1].out : tr0.X0, rg = W.maxAbs(Mx), cubes = [];
        colsOf(Mx).forEach((col, i) => col.forEach(({ v, pos }, j) => { const b = W.box(pos, [cs, cs, cs], W.valColor(v, rg), { op: k === 6 && i !== last ? 0.25 : 1 }); g.add(b); cubes.push(b);
          if (fresh && k === 2) { const to = pos.slice(); W.anim(800, t => { const e = W.ease(t); b.position.set(to[0], 7 + (to[1] - 7) * e, 0); b.scale.setScalar(Math.max(0.05, e)); }, null, i * 200 + j * 60); }
          if (fresh && k === 5) { const from = W.valColor(tr0.X0[i][j], W.maxAbs(tr0.X0)), to = b.material.color.clone(); W.anim(1400, t => { b.material.color.copy(from).lerp(to, t); b.material.emissive.copy(b.material.color).multiplyScalar(0.25); }, null, 300); }
        }));
      }
      if (k === 3) { // feixes de atenção reais (média das cabeças do bloco 1)
        const L = tr0.layers[0], A = L.heads[0].A.map((row, i) => row.map((a, j) => L.heads.reduce((s, hd) => s + hd.A[i][j], 0) / L.heads.length)), parts = [];
        A.forEach((row, i) => row.forEach((a, j) => { if (j >= i || a < 0.05) return; const p0 = new T3.Vector3(X(j), 5.2, 0), p1 = new T3.Vector3(X(i), 5.2, 0), mid = p0.clone().lerp(p1, 0.5); mid.y += 1 + Math.abs(i - j) * 0.6; const curve = new T3.QuadraticBezierCurve3(p0, mid, p1);
          g.add(W.line(curve.getPoints(30).map(v => [v.x, v.y, v.z]), COL.att, { op: 0.25 + 0.7 * a })); txt(g, `${fmt(a * 100, 0)}%`, [mid.x, mid.y - 0.4, 0], { size: 0.26, color: '#F9A8D4' });
          for (let n = 0; n < 3; n++) { const s = W.sphere([0, 0, 0], 0.09 + 0.08 * a, COL.att, { glow: 1 }); g.add(s); parts.push({ s, curve, off: n / 3, sp: 0.35 }); } }));
        introHook = now => parts.forEach(q => { const t = (now / 1000 * q.sp + q.off) % 1, v = q.curve.getPoint(t); q.s.position.copy(v); }); W.frameHooks.add(introHook);
      }
      if (k === 4) { const rings = []; c.words.forEach((_, i) => { const rg = new T3.Mesh(new T3.TorusGeometry(0.85, 0.05, 8, 40), new T3.MeshStandardMaterial({ color: COL.mlp, emissive: COL.mlp, emissiveIntensity: 0.8 })); rg.position.set(X(i), 2.7, 0); rg.rotation.x = Math.PI / 2; g.add(rg); rings.push(rg); }); introHook = now => rings.forEach((r, i) => { r.position.y = 1.3 + ((now / 900 + i * 0.3) % 1) * (nd - 1) * sp; }); W.frameHooks.add(introHook); }
      if (k === 5) [...Array(W.S.model.cfg.L).keys()].forEach(b => { const w = T * 2.2 + 1; const fr = new T3.LineSegments(new T3.EdgesGeometry(new T3.BoxGeometry(w, (nd - 1) * sp + 1.6, 1.6)), new T3.LineBasicMaterial({ color: '#8B5CF6', transparent: true, opacity: 0.7 })); fr.position.set(X((T - 1) / 2), 1.3 + (nd - 1) * sp / 2, -b * 1.2 - 0.2); g.add(fr); txt(g, `Bloco ${b + 1}`, [X(0) - 1.9, 1.3 + (nd - 1) * sp + 0.6 + b * 0.45, -b * 1.2], { size: 0.38, color: '#A78BFA', mono: false }); });
      if (k === 6) { const zx = j => (j - (V.length - 1) / 2) * 0.42 + 1, yb = 0.2; g.add(W.line([[X(last), 4.6, 0], [X(last), 5.6, -3], [zx(order[0]), 5.6, -6]], '#FFFFFF', { dash: 0.2 })); p.forEach((pp, j) => { const b = W.bar(zx(j), -6, Math.max(0.03, pp * 4), j === order[0] ? '#FFFFFF' : COL.prob, { base: yb, w: 0.32, d: 0.32 }); g.add(pop(b, fresh, j * 20)); }); order.slice(0, 3).forEach(j => txt(g, `${V[j]} ${fmt(p[j] * 100, 0)}%`, [zx(j), yb + p[j] * 4 + 0.5, -6], { size: 0.34, color: j === order[0] ? '#FFFFFF' : '#F9A8D4' })); }
      if (k === 7) {
        [-2, -1, 0, 1, 2].forEach((v, t) => { const b = W.box([-5 + t * 1.6, 4.5, 0], [1, 1, 1], W.valColor(v, 2)); g.add(pop(b, fresh, t * 120)); txt(g, String(v).replace('-', '−'), [-5 + t * 1.6, 3.5, 0.6], { size: 0.4 }); });
        txt(g, 'cada cubo = um número', [-1.8, 6, 0], { size: 0.42, mono: false });
        const ar = W.arrow([3.5, 2.5, 0], [6, 5.2, 0], COL.q, { r: 0.06, label: 'vetor' }); g.add(ar);
        c.words.forEach((w, i) => { for (let j = 0; j < Math.min(8, c.tr.X0[i].length); j++) g.add(W.box([-4.5 + i * 1.1, 0.2 + j * 0.55 - 0.5, 2.5], [0.45, 0.45, 0.45], W.valColor(c.tr.X0[i][j], W.maxAbs(c.tr.X0)))); txt(g, w, [-4.5 + i * 1.1, -0.9, 2.5], { size: 0.26 }); });
        txt(g, 'cada coluna = uma palavra', [-4.5 + (T - 1) * 0.55, 2.4 + Math.max(0, Math.min(8, c.tr.X0[0].length) - 4) * 0.55, 2.5], { size: 0.36, mono: false, color: '#C9D3F5' });
      }
      if (k === 8) {
        const P = [['Mapa', 'o caminho completo, estação por estação', '#22D3EE', () => { W.hist = []; W.open('mapa', { intro: true }); }],
          ['Espaço dos vetores', 'o efeito de cada camada, como setas', '#60A5FA', () => W.push('espaco')],
          ['Camadas', 'a pilha de pesos, de longe', '#E2E8F0', () => W.push('camadas')],
          ['Como aprendeu', 'o treino que acabou de rodar', '#F87171', () => W.push('treino')]];
        P.forEach(([t, sub, col, fn], n) => { const x = (n - 1.5) * 5.2 + 0.5;
          const card = W.box([x, 4.6, 0], [4.6, 3.6, 0.2], col, { op: 0.16 }); Object.assign(card.userData, { tip: `abrir: ${t}`, onClick: fn }); W.pickables.push(card); g.add(pop(card, fresh, n * 120));
          const a = W.label(t + ' ▸', { size: 0.5, color: col, weight: 800, mono: false }); a.position.set(x, 5.4, 0.3); Object.assign(a.userData, { tip: `abrir: ${t}`, onClick: fn }); W.pickables.push(a); g.add(a);
          const b = W.label(sub, { size: 0.26, color: '#C9D3F5', mono: false }); b.position.set(x, 4.3, 0.3); g.add(b); });
      }
    },
  });

  /* ================= como ele aprendeu ================= */
  W.dive('treino', {
    title: 'Como ele aprendeu?', color: COL.grad,
    view: () => W.view([0.5, 3.6, 0], 17, -0.2, 1.28),
    ana: 'Aprender é errar menos. O modelo chuta, compara com a resposta certa e cada peso é empurrado um pouquinho na direção que diminui o erro, como alguém descendo uma montanha no escuro, sentindo a inclinação do chão com os pés.',
    steps: [
      { txt: c => `Nenhum número deste mundo foi escrito à mão. Quando a página abriu, os ${countParams()} pesos do modelo começaram aleatórios e foram ajustados em ${W.S.train ? W.S.train.losses.length : 0} passos. A linha é o erro medido a cada passo; os picos também são reais (às vezes um passo passa do ponto e o otimizador corrige). (Para comparar: o GPT-3 tem 175 bilhões de pesos.)`, tex: () => { const L = W.S.train ? W.S.train.losses : [0]; return `\\text{erro: } ${fmt(L[0], 2)} \\;\\to\\; ${fmt(L[L.length - 1], 2)}`; } },
      { txt: 'Os exemplos: cada frase do corpus vira várias perguntas do tipo “dado o começo, qual a próxima palavra?”. Uma frase de 5 palavras rende 4 perguntas, todas respondidas num único passo graças à máscara causal.', tex: '(x_1 \\to x_2),\\ (x_1 x_2 \\to x_3),\\ \\dots' },
      { txt: c => { const r = qa(); return `O erro de uma pergunta: “o gato bebeu → leite”. Antes do treino, o modelo dava ${fmt(r.p0 * 100, 1)}% para “leite”; depois, ${fmt(r.p1 * 100, 1)}%. O erro é −ln(probabilidade da resposta certa): quanto mais certo, menor.`; }, tex: () => { const r = qa(); return `-\\ln(${fmt(r.p0, 3)}) = ${fmt(-Math.log(r.p0), 2)} \\;\\to\\; -\\ln(${fmt(r.p1, 3)}) = ${fmt(-Math.log(r.p1), 2)}`; } },
      { txt: () => `Descida do gradiente: a superfície mostra o erro para cada combinação de dois pesos. A bola segue a inclinação, passo a passo. (Superfície ilustrativa com 2 pesos: o modelo real tem ${countParams()} pesos, então a “montanha” dele tem ${countParams()} dimensões.)`, tex: 'w \\leftarrow w - \\eta\\,\\frac{\\partial\\,\\text{erro}}{\\partial w}' },
      { quiz: { q: 'o que o treino muda?', opts: ['os pesos (E, W_Q, W₁…)', 'as palavras da frase', 'os pesos de atenção diretamente'], ok: 0, why: 'Só os parâmetros mudam. Os pesos de atenção e as ativações são recalculados a cada frase a partir deles.' },
        txt: 'O resultado: previsões antes (esmaecidas) e depois (fortes) do treino, para alguns começos de frase. Backpropagation é só a regra da cadeia, aplicada de trás para frente, para saber o quanto cada peso contribuiu para o erro.', tex: '\\frac{\\partial\\,\\text{erro}}{\\partial w} = \\frac{\\partial\\,\\text{erro}}{\\partial z}\\cdot\\frac{\\partial z}{\\partial w}' },
    ],
    build(g, k, fresh, c) {
      const Tn = W.S.train; if (!Tn) { txt(g, 'treino indisponível (modo manual)', [0, 4, 0], { size: 0.5 }); return; }
      if (k === 0) {
        const L = Tn.losses, mx = Math.max(...L), X = i => -6 + (i / (L.length - 1)) * 12, Y = v => 0.6 + (v / mx) * 5;
        const pl = W.plane(13, '#334155', { div: 13 }); pl.scale.set(1, 0.5, 1); pl.position.set(0, 3.3, -0.05); g.add(pl);
        const pts = L.map((v, i) => [X(i), Y(v), 0]), ln = W.line(pts, COL.grad, { op: 1 }); g.add(ln);
        if (fresh) { const pos = ln.geometry; pos.setDrawRange(0, 0); W.anim(2200, t => pos.setDrawRange(0, Math.floor(t * pts.length))); }
        txt(g, 'erro (loss)', [-6.6, 6.2, 0], { size: 0.34, mono: false, color: COL.grad }); txt(g, `passo de treino → ${L.length}`, [4.5, 0, 0], { size: 0.3, mono: false, color: '#8A94B8' });
        txt(g, fmt(L[0], 2), [X(0) - 0.6, Y(L[0]), 0], { size: 0.32 }); txt(g, fmt(L[L.length - 1], 2), [X(L.length - 1) + 0.7, Y(L[L.length - 1]) + 0.3, 0], { size: 0.32 });
      }
      if (k === 1) {
        const toks = M.encode('o gato bebeu leite .').map(t => t.word);
        for (let n = 1; n < toks.length; n++) { const y = 7 - n * 1.25; txt(g, toks.slice(0, n).join(' '), [-1.8, y, 0], { size: 0.45, bg: '#18213FDD' }); txt(g, '→', [1.2, y, 0], { size: 0.5, color: '#8A94B8' }); const l = txt(g, toks[n], [2.6, y, 0], { size: 0.5, color: COL.v }); if (fresh) pop(l, true, n * 300); }
        txt(g, `${Tn.pairs} frases no corpus · ${Tn.targets} perguntas no total`, [0.5, 0.2, 0], { size: 0.32, mono: false, color: '#8A94B8' });
      }
      if (k === 2) {
        const r = qa(), mk = (x, p, lbl, col) => { const b = W.bar(x, 0, Math.max(0.04, p * 5), col, { base: 0.6, w: 1.3, d: 1.3 }); g.add(pop(b, fresh)); txt(g, `${fmt(p * 100, 1)}%`, [x, 0.6 + p * 5 + 0.4, 0], { size: 0.42 }); txt(g, lbl, [x, 0.1, 0.8], { size: 0.32, mono: false, color: '#C9D3F5' }); };
        mk(-2.5, r.p0, 'antes do treino', '#64748B'); mk(2.5, r.p1, 'depois do treino', COL.v); txt(g, 'P(“leite” | “o gato bebeu”)', [0, 6.8, 0], { size: 0.42 });
      }
      if (k === 3) {
        const f = (a, b) => 0.35 * a * a + 0.9 * b * b + 0.6 * Math.sin(1.6 * a) * Math.cos(1.2 * b) + 0.8, sz = 6, N = 40, geo = new T3.PlaneGeometry(sz * 2, sz * 2, N, N), pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) { const a = pos.getX(i) / 2, b = pos.getY(i) / 2; pos.setZ(i, f(a, b) * 0.9); } geo.computeVertexNormals();
        const mesh = new T3.Mesh(geo, new T3.MeshStandardMaterial({ color: '#1E3A5F', roughness: 0.8, side: T3.DoubleSide, transparent: true, opacity: 0.9 })); mesh.rotation.x = -Math.PI / 2; g.add(mesh);
        const wire = new T3.Mesh(geo, new T3.MeshBasicMaterial({ color: '#3B82F6', wireframe: true, transparent: true, opacity: 0.18 })); wire.rotation.x = -Math.PI / 2; g.add(wire);
        let a = 2.6, b = 2.4; const path = []; for (let s = 0; s < 60; s++) { path.push([a * 2, f(a, b) * 0.9 + 0.15, -b * 2]); const ga = 0.7 * a + 0.96 * Math.cos(1.6 * a) * Math.cos(1.2 * b), gb = 1.8 * b - 0.72 * Math.sin(1.6 * a) * Math.sin(1.2 * b); a -= 0.08 * ga; b -= 0.08 * gb; }
        g.add(W.line(path, '#FDE68A', { op: 0.9 })); const ball = W.sphere(path[0], 0.25, COL.grad, { glow: 0.9 }); g.add(ball);
        W.anim(3500, t => { const q = Math.min(path.length - 1, Math.floor(t * (path.length - 1))); ball.position.set(...path[q]); });
        txt(g, 'peso 1', [6.5, 0, 0], { size: 0.34, mono: false, color: '#8A94B8' }); txt(g, 'peso 2', [0, 0, -6.5], { size: 0.34, mono: false, color: '#8A94B8' }); txt(g, 'erro', [-6, 5, -6], { size: 0.34, mono: false, color: COL.grad });
      }
      if (k === 4) {
        const prompts = ['o gato', 'o cachorro comeu', 'a menina sentou no'];
        prompts.forEach((pr, r) => { const ids = M.encode(pr).map(t => t.id), p0 = E.forward(Tn.init, ids, W.FLAGS).probs[ids.length - 1], p1 = E.forward(W.S.model, ids, W.FLAGS).probs[ids.length - 1]; const top = p1.map((_, j) => j).sort((a, b) => p1[b] - p1[a]).slice(0, 3), z = (r - 1) * 3.2;
          txt(g, pr + ' →', [-5.2, 1.5, z], { size: 0.42 });
          top.forEach((j, t) => { const x = -1.5 + t * 2.2; g.add(W.bar(x - 0.35, z, Math.max(0.04, p0[j] * 4), '#64748B', { base: 0.4, w: 0.5, d: 0.5, op: 0.6 })); const b = W.bar(x + 0.35, z, Math.max(0.04, p1[j] * 4), COL.v, { base: 0.4, w: 0.5, d: 0.5 }); g.add(pop(b, fresh, r * 300 + t * 100)); txt(g, `${V[j]} ${fmt(p1[j] * 100, 0)}%`, [x, 0.4 + p1[j] * 4 + 0.45, z], { size: 0.3 }); });
        });
      }
    },
  });
  function countParams() { const m = W.S.model; let n = 0; const walk = o => { if (Array.isArray(o)) o.forEach(walk); else if (typeof o === 'number') n++; else if (o && typeof o === 'object') Object.entries(o).forEach(([k, v]) => { if (k !== 'cfg' && !(k === 'Wout' && W.FLAGS.tie)) walk(v); }); }; walk(m); return n.toLocaleString('pt-BR'); }
  function qa() { const Tn = W.S.train, ids = M.encode('o gato bebeu').map(t => t.id), tgt = M.ID.leite; return { p0: E.forward(Tn.init, ids, W.FLAGS).probs[2][tgt], p1: E.forward(W.S.model, ids, W.FLAGS).probs[2][tgt] }; }
})();
