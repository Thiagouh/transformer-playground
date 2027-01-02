/* Transformer 3D — uma cena 3D para cada tipo de Transformer: GPT, BERT, imagens (ViT) e especialistas (MoE). A do tradutor está em avancado.js.
   Cada uma mostra o que só aquele tipo faz. Colunas são vetores reais; a grossura de cada ponte é o peso de atenção que o modelo calculou. */
(function () {
  'use strict';
  const { E, M, T3 } = W, N = window.TPN, V = M.VOCAB, { cena, net, info, be, beS, vi, ENC, DEC, pct } = W.tipo3d, { txt, pop } = W.H, range = n => [...Array(n).keys()];
  const retrato = () => innerWidth <= 760 && innerHeight > innerWidth, best = a => a.reduce((b, v, i) => (v > a[b] ? i : b), 0), top = (p, n) => range(p.length).sort((a, b) => p[b] - p[a]).slice(0, n), mean = As => As[0].map((r, i) => r.map((_, j) => As.reduce((s, A) => s + A[i][j], 0) / As.length));
  const chip = (ch, s, fn, on, col) => { const b = document.createElement('button'); b.className = 'chip stage' + (on ? ' on' : ''); if (col) b.style.setProperty('--c', col); b.textContent = s; b.onclick = fn; ch.append(b); };

  /* ---------- peças ---------- */
  const curve = (a, m, b) => range(25).map(q => { const t = q / 24; return a.map((_, x) => (1 - t) * (1 - t) * a[x] + 2 * t * (1 - t) * m[x] + t * t * b[x]); });
  function tube(g, P, color, w, op, o = {}) {
    const m = new T3.Mesh(new T3.TubeGeometry(new T3.CatmullRomCurve3(P.map(p => new T3.Vector3(...p))), 28, w, 7), new T3.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false })); g.add(m);
    if (o.delay != null) { const n = m.geometry.index.count; W.anim(o.ms || 700, t => m.geometry.setDrawRange(0, Math.max(0, Math.floor(n * W.ease(t) / 3) * 3)), null, o.delay); } return m;
  }
  const arco = (g, x0, x1, y, z, up, color, w, op, o) => tube(g, curve([x0, y, z], [(x0 + x1) / 2, y + up * (0.9 + Math.abs(x0 - x1) * 0.5), z - 0.4], [x1, y, z]), color, w, op, o);
  const coluna = (g, v, x, y, z, R, o = {}) => { const c = o.c || 0.2, w = o.w || 0.5; v.forEach((u, d) => g.add(W.box([x, y + (d + 0.5) * c, z], [w, c * 0.88, w], W.valColor(u, R), { op: o.op == null ? 1 : o.op }))); return y + v.length * c; };
  // barras de palpites, com o nome embaixo; a primeira é a escolhida
  function palpites(g, rows, x, y, z, col, o = {}) { const n = rows.length, dx = o.dx || 1.9, h = o.h || 2.2, s = o.s || 1; rows.forEach(([name, p], i) => { const X = x + (i - (n - 1) / 2) * dx, b = W.bar(X, z, Math.max(0.04, p * h), i ? '#475580' : col, { base: y, w: 0.9, d: 0.9, glow: i ? 0.1 : 0.5 }); g.add(o.fresh ? pop(b, true, (o.delay || 0) + i * 90) : b); txt(g, name, [X, y - 0.42 - (o.alt && i % 2 ? 0.6 : 0), z + 0.5], { size: (i ? 0.42 : 0.56) * s, weight: i ? 500 : 800, color: i ? '#C9D3F5' : col }).userData.pri = i ? 3 : 7; txt(g, pct(p), [X, y + p * h + 0.38, z], { size: 0.4 * s, color: '#EAF0FF' }).userData.pri = i ? 2 : 6; }); }

  /* ================= GPT: só decoder ================= */
  // cada palavra é uma torre com um andar por bloco; as pontes só vêm da esquerda; a palavra escolhida no topo vira a próxima torre
  let gp = null;
  function gerar() {
    const base = W.S.ids.slice(0, 5), key = base.join() + W.S.size; if (gp && gp.key === key && gp.model === W.S.model) return gp;
    const ids = base.slice(), out = []; while (ids.length < M.CFG.T && out.length < 3) { const p = E.forward(W.S.model, ids, W.FLAGS).probs[ids.length - 1], j = best(p); out.push({ p, j, n: ids.length }); ids.push(j); if (V[j] === '.') break; }
    const tr = E.forward(W.S.model, ids, W.FLAGS); return (gp = { key, model: W.S.model, n0: base.length, ids, out, tr, H: [tr.X].concat(tr.layers.map(L => L.out)), A: tr.layers.map(L => mean(L.heads.map(h => h.A))) });
  }
  cena('gpt3d', null, '', {
    title: 'GPT em 3D: só decoder', color: DEC, view: () => ({ th: -0.3, ph: 1.25 }),
    steps() {
      const G = gerar(), w = G.ids.map(i => V[i]), ini = w.slice(0, G.n0).join(' ');
      return [{ txt: `O GPT lê “${ini}” da esquerda para a direita. Cada palavra é uma torre, e cada bloco é um andar. Repare: as pontes só vêm de trás. Ninguém olha para a frente.`, ana: { diz: 'Ler um livro cobrindo com a mão o que ainda falta.', falha: 'Quem lê pode espiar; o modelo não pode: a máscara zera o futuro na conta, e no treino todas as posições são previstas ao mesmo tempo.' } }]
        .concat(G.out.map((o, i) => ({ txt: `${i ? 'A palavra nova virou mais uma torre, e tudo se repete.' : 'Só a última torre importa agora.'} Ela junta o que veio de trás e, no topo, aposta: “${V[o.j]}”, com ${pct(o.p[o.j])}.`, tex: `p(\\text{${V[o.j]}} \\mid \\text{${w.slice(0, o.n).join(' ')}}) = ${W.fmt(o.p[o.j], 2)}` })))
        .concat([{ txt: `Resultado: “${w.join(' ')}”. Escrever é isto: apostar numa palavra, colar no fim e rodar tudo de novo. Assim funcionam o ChatGPT e o modelo principal deste site.`, ana: { diz: 'Uma escada que constrói o próximo degrau enquanto sobe.', falha: 'O degrau novo não é planejado: o modelo recalcula a partir de tudo o que já escreveu, sem plano para o resto da frase.' } }]);
    },
    build(g, k, fresh) {
      const G = gerar(), last = k > G.out.length, n = k === 0 ? G.n0 : last ? G.ids.length : G.out[k - 1].n, act = k > 0 && !last ? n - 1 : -1, ph = retrato(), L = G.A.length, z = (ph ? 1.5 : 1) * (1 + (L - 2) * 0.25 + Math.max(0, G.ids.length - 5) * 0.09), DX = ph ? 1.8 : 2.4, d = G.H[0][0].length, c = Math.min(0.24, 1.5 / d), LY = d * c + 1.7, X = i => (i - (G.ids.length - 1) / 2) * DX, Y = l => l * LY, R = G.H.map(H => W.maxAbs(H.slice(0, n)));
      range(L + 1).forEach(l => { const t = txt(g, l ? `bloco ${l}` : 'entrada', [X(0) - (ph ? 1.2 : 1.5), Y(l) + d * c / 2 + (ph ? 0.9 : 0), 0], { size: 0.38 * z, mono: false, color: '#8A94B8' }); t.center.set(ph ? 0.3 : 1, 0.5); });
      range(n).forEach(i => { const on = act < 0 || i === act, novo = i >= G.n0; range(L + 1).forEach(l => coluna(g, G.H[l][i], X(i), Y(l), 0, R[l], { c, w: 0.7, op: on ? 1 : 0.4 })); txt(g, V[G.ids[i]], [X(i), -0.55 - (ph && i % 2 ? 0.7 : 0), 0.3], { size: (i === act ? 0.62 : 0.5) * z, weight: 700, color: novo ? '#F9A8D4' : '#EAF0FF' }).userData.pri = 5;
        range(L).forEach(l => g.add(W.line([[X(i), Y(l) + d * c, 0], [X(i), Y(l + 1), 0]], '#FB923C', { op: on ? 0.8 : 0.25 }))); });
      range(L).forEach(l => range(n).forEach(i => { if (act >= 0 && i !== act) return; range(i).forEach(j => { const w = G.A[l][i][j]; if (w < 0.04) return; const a = [X(j), Y(l) + d * c, 0], b = [X(i), Y(l + 1), 0]; tube(g, curve(a, [(X(i) + X(j)) / 2, (a[1] + b[1]) / 2 - 0.1, 0.9 + 0.25 * (i - j)], b), DEC, 0.02 + 0.13 * w, act >= 0 ? 0.35 + 0.6 * w : 0.3 + 0.4 * w, fresh ? { delay: l * 500 + (act >= 0 ? 0 : i * 80) } : {}); }); }));
      // o futuro: um vidro escuro depois da última palavra lida
      if (!last && n < G.ids.length + 1) { const xw = X(n - 1) + DX / 2, p = new T3.Mesh(new T3.PlaneGeometry(3.4, Y(L) + d * c + 0.8), new T3.MeshBasicMaterial({ color: '#F87171', transparent: true, opacity: 0.12, side: T3.DoubleSide, depthWrite: false })); p.rotation.y = Math.PI / 2; p.position.set(xw, (Y(L) + d * c) / 2, 0); g.add(p); if (k === 0) txt(g, 'o futuro não existe ainda', [xw + 0.3, -1.5 - (ph ? 0.6 : 0), 0], { size: 0.42 * z, mono: false, color: '#FCA5A5' }); }
      if (act >= 0) { const o = G.out[k - 1], yt = Y(L) + d * c + 1.5; palpites(g, top(o.p, 3).map(j => [V[j], o.p[j]]), X(act) - (ph ? 0 : 0.2), yt, 0, '#F9A8D4', { fresh, delay: 1100, h: 1.6, s: z, dx: ph ? 2.3 : 1.9 });
        const xn = X(act + 1); if (o.n < G.ids.length) { const P = curve([X(act) - (ph ? 2.3 : 2.1), yt + o.p[o.j] * 1.6 + 0.75, 0.2], [xn + 3.6, yt + 3.4, 0.4], [xn, 0.2, 0.4]); tube(g, P, '#F9A8D4', 0.05, 0.85, fresh ? { delay: 1600, ms: 1100 } : {}); const t = txt(g, V[o.j], [xn, -0.55 - (ph && (act + 1) % 2 ? 0.7 : 0), 0.3], { size: 0.62 * z, weight: 800, color: '#F9A8D4' }); t.userData.pri = 6; if (fresh) pop(t, true, 2700); } }
      if (last) range(G.out.length).forEach(i => { const j = G.n0 + i; arco(g, X(j - 1), X(j), Y(L) + d * c + 0.1, 0, 1, '#F9A8D4', 0.05, 0.9, fresh ? { delay: 300 * i } : {}); txt(g, V[G.ids[j]], [X(j), Y(L) + d * c + 1.75 + (i % 2) * 0.6, 0], { size: 0.46 * z, weight: 700, color: '#F9A8D4' }); });
      if (W.S.ids.length > 5 && !k) W.note('aqui entram só as 5 primeiras palavras da sua frase, para sobrar lugar para as novas');
    },
  });

  /* ================= BERT: só encoder ================= */
  cena('bert3d', 'bert', 'um BERT com as frases do site', {
    title: 'BERT em 3D: só encoder', color: ENC, view: c => ({ th: [-0.25, -0.25, -0.2, 0.25, -0.35][c.k], ph: 1.2 }),
    steps() {
      const w = beS[be.s].split(' '), ids = w.map(x => M.ID[x]), r = net('bert').guess(ids, be.i), b = best(r.probs), q = be.i ? E.forward(W.S.model, ids.slice(0, be.i), W.FLAGS).probs[be.i - 1] : null, A = mean(r.A)[be.i], esq = A.slice(0, be.i).reduce((a, x) => a + x, 0), dir = A.slice(be.i + 1).reduce((a, x) => a + x, 0);
      return [{ txt: 'O BERT aprende com lacunas: alguém tapa uma palavra e ele precisa descobrir qual era. Clique em outra palavra para tapá-la.', ana: { diz: 'O exercício de completar a frase da escola.', falha: 'Na escola, você sabe onde está a lacuna. No treino do BERT, 15% das palavras são sorteadas, e nem sempre viram [MASK]: às vezes entra outra palavra, ou a mesma.' } },
        { txt: `A lacuna olha para os dois lados ao mesmo tempo: ${pct(esq)} da atenção vai para a esquerda e ${pct(dir)} para a direita (o resto fica nela mesma). Não existe máscara, então o fim da frase também ajuda.`, tex: 'A = \\operatorname{softmax}\\!\\left(\\frac{QK^\\top}{\\sqrt{d_k}}\\right)\\ \\text{sem máscara}' },
        { txt: `Aposta: “${V[b] || '?'}”, com ${pct(r.probs[b])}. A palavra tapada era “${w[be.i]}”.` },
        { txt: q ? `E o GPT, no mesmo lugar? Para ele o lado direito não existe: só lê “${w.slice(0, be.i).join(' ')}”. Ele dá ${pct(q[ids[be.i]])} para “${w[be.i]}”; o BERT deu ${pct(r.probs[ids[be.i]])}.` : 'E o GPT, no mesmo lugar? Não há nada antes para ler, então ele nem tem como apostar. Tape outra palavra para comparar.', ana: { diz: 'Um lê com o livro aberto; o outro, com a página da direita coberta.', falha: 'Não é o mesmo leitor com um detalhe a mais: por lerem diferente, os dois são treinados em tarefas diferentes e servem para coisas diferentes.' } },
        { txt: 'Sem lacuna, todas as palavras olham para todas. Sai um vetor por palavra, já com o contexto dos dois lados. Serve para entender um texto pronto (busca, classificação), não para escrever.' }];
    },
    chips(ch) { chip(ch, 'outra frase', () => { be.s = (be.s + 1) % beS.length; be.i = Math.min(be.i, beS[be.s].split(' ').length - 2); W.H.rerender(); }); },
    build(g, k, fresh) {
      const w = beS[be.s].split(' '), ids = w.map(x => M.ID[x]), n = w.length, i0 = be.i, B = net('bert'), r = B.guess(ids, i0), ph = retrato(), z = ph ? 1.7 : 1, DX = ph ? 1.7 : 2.4, X = i => (i - (n - 1) / 2) * DX, A = mean(r.A), full = k === 4, H = full ? N.arr(B.run(ids).h) : r.h, AF = full ? mean(B.run(ids).rec[0].A.map(N.arr)) : A, R = W.maxAbs(H), cy = 0.16, y1 = 1.3 + 16 * cy, dn = i => (ph && i % 2 ? 0.85 : 0);
      w.forEach((s, i) => { const gap = i === i0 && !full, dim = k === 3 && i > i0; txt(g, gap ? '?' : s, [X(i), -0.75 - dn(i), 0.4], { size: (gap ? 0.9 : 0.5) * z, weight: 800, color: gap ? '#FDE68A' : dim ? '#4A5578' : '#DBEAFE' }).userData.pri = gap ? 9 : 5;
        const b = W.box([X(i), 0.3, 0], [1.1, 1, 1.1], gap ? '#FDE68A' : ENC, { op: gap ? 0.95 : dim ? 0.15 : 0.75, glow: gap ? 0.7 : 0.25, tip: full ? s : `tapar “${s}”`, onClick: full ? null : () => { be.i = i; W.H.rerender(); } }); g.add(gap && fresh && !k ? pop(b, true, 400) : b);
        if (k && !(dim)) coluna(g, H[i], X(i), 1.3, 0, R, { c: cy, w: 0.6, op: full || gap ? 1 : 0.45 }); });
      const de = (i, j, a, col, delay) => { if (a > 0.02) arco(g, X(j), X(i), y1 + 0.15, 0, 1, col, 0.02 + 0.16 * a, 0.3 + 0.7 * Math.min(1, a * 1.5), delay == null ? {} : { delay }); };
      if (k === 1 || k === 2) A[i0].forEach((a, j) => { if (j !== i0) de(i0, j, a, j < i0 ? '#22D3EE' : '#A78BFA', fresh && k === 1 ? 200 + 120 * Math.abs(j - i0) : null); });
      const pico = m => y1 + 1.3 + m * DX * 0.25 + (ph ? 0.4 : 0); // logo acima da ponte mais comprida daquele lado
      if (k === 1) { if (i0) txt(g, 'da esquerda', [(X(0) + X(i0)) / 2 - 0.4, pico(i0), 0], { size: 0.46 * z, mono: false, weight: 700, color: '#22D3EE' }); if (i0 < n - 1) txt(g, 'da direita', [(X(n - 1) + X(i0)) / 2 + 0.4, pico(n - 1 - i0), 0], { size: 0.46 * z, mono: false, weight: 700, color: '#A78BFA' }); }
      const alto = y1 + 1.2 + Math.max(i0, n - 1 - i0) * DX * 0.3, bx = i => Math.max(X(0) + 2.4, Math.min(X(n - 1) - 2.4, X(i)));
      if (k === 2) palpites(g, top(r.probs, 4).map(j => [V[j] || '?', r.probs[j]]), bx(i0), alto + 0.6, 0, '#FDE68A', { fresh, delay: 200, s: z, dx: ph ? 2.5 : 1.9, alt: ph });
      if (k === 3) { const wall = new T3.Mesh(new T3.PlaneGeometry(X(n - 1) - X(i0) + DX * 0.5, y1 + 1), new T3.MeshBasicMaterial({ color: '#F87171', transparent: true, opacity: 0.1, side: T3.DoubleSide, depthWrite: false })); wall.position.set((X(n - 1) + X(i0)) / 2 + DX * 0.5, y1 / 2, 0.9); if (i0 < n - 1) { g.add(wall); txt(g, 'o GPT não vê este lado', [wall.position.x, y1 + 0.2, 1], { size: 0.42 * z, mono: false, color: '#FCA5A5' }); }
        if (i0) { const p = E.forward(W.S.model, ids.slice(0, i0), W.FLAGS), q = mean(p.layers[0].heads.map(h => h.A))[i0 - 1]; q.forEach((a, j) => { if (a > 0.02) arco(g, X(j), X(i0), y1 + 0.15, 0, 1, DEC, 0.02 + 0.16 * a, 0.3 + 0.7 * a, fresh ? { delay: 150 * j } : {}); }); palpites(g, top(p.probs[i0 - 1], 4).map(j => [V[j], p.probs[i0 - 1][j]]), bx(i0), alto + 0.6, 0, '#F9A8D4', { fresh, delay: 500, s: z, dx: ph ? 2.5 : 1.9, alt: ph }); txt(g, 'aposta do GPT', [bx(i0), alto + 3.9, 0], { size: 0.46 * z, mono: false, weight: 700, color: DEC }); } }
      if (full) AF.forEach((row, i) => row.forEach((a, j) => { if (i !== j && a > 0.08) arco(g, X(j), X(i), y1 + 0.15, 0, 1, W.tokColor(i), 0.015 + 0.1 * a, 0.25 + 0.6 * a, fresh ? { delay: 100 * i } : {}); }));
    },
  });

  /* ================= ViT: imagens ================= */
  cena('vit3d', 'vit', 'um Transformer que reconhece desenhos', {
    title: 'Imagens em 3D: Vision Transformer', color: '#A78BFA', view: c => ({ th: [-0.35, -0.55, -0.12, -0.12, -0.3, -0.2][c.k], ph: [1.3, 1.25, 1.15, 1.15, 1.2, 1.3][c.k] }),
    steps() {
      const r = net('vit').see(vi.g), b = best(r.probs), l = best(r.look);
      return [{ txt: 'Uma imagem é uma grade de números: aceso ou apagado. Clique nos quadradinhos para desenhar.', ana: { diz: 'Papel quadriculado.', falha: 'Os quadrados não ficam no lugar: viram uma fila, e a posição de cada um é um vetor aprendido.' } },
        { txt: 'Primeiro a tesoura: a imagem é cortada em 16 pedaços de 2×2.', ana: { diz: 'Cortar uma foto para montar um quebra-cabeça.', falha: 'Colados numa fila, os pedaços perdem quem é vizinho de quem. O modelo recupera isso somando a cada pedaço um vetor de posição, que ele aprende no treino.' } },
        { txt: 'Os pedaços formam uma fila, como palavras numa frase. O número é a posição: sem ele, o modelo não saberia onde cada pedaço ficava.', tex: '\\text{imagem} \\to (p_1, p_2, \\dots, p_{16})' },
        { txt: 'Daqui para a frente é o mesmo Transformer dos textos. Cada pedaço vira um vetor de 16 números e conversa com os outros. Na ponta entra uma peça extra, que vai juntar a resposta.', tex: 'x_i = p_i\\,W_E + \\text{posição}_i' },
        { txt: `A peça da resposta olha para os pedaços da imagem. Quanto mais alto e mais rosa, mais atenção. Aqui o pedaço ${l + 1} recebeu mais, com ${pct(r.look[l])}.` },
        { txt: `Veredito: ${N.SHAPES[b]}, com ${pct(r.probs[b])}. Em desenhos sorteados, este modelo acerta ${Math.round(info('vit').acc * 100)}%. Troque o desenho ali em cima.` }];
    },
    chips(ch) { N.SHAPES.forEach((s, k) => chip(ch, s, () => { vi.g = N.shapeImage(k, Math.random); W.H.rerender(); })); },
    build(g, k, fresh) {
      const r = net('vit').see(vi.g), ph = retrato(), z = ph ? 1.4 : 1, P = N.patches(vi.g), u = 0.8, gap = k && k < 5 ? 0.45 : 0, mx = Math.max(...r.look), YI = k === 3 ? 2.2 : k === 2 ? 1.2 : 0, casa = p => { const px = p % 4, py = Math.floor(p / 4); return [(px - 1.5) * (2 * u + gap), YI + (3.5 - py) * (2 * u + gap) - 2 * (2 * u + gap) + 4, 0]; };
      const duas = ph || k === 2, cols = duas ? 8 : 16, fila = p => [((p % cols) - (cols - 1) / 2) * (duas ? 1.5 : 1.25), -0.2 - (duas ? Math.floor(p / 8) * (k === 3 ? 5.4 : 2.4) : 0), 2.2];
      // um pedaço 2×2 no ponto c; h levanta o pedaço na direção de quem olha
      const peca = (p, c, s, o = {}) => { const q = new T3.Group(); q.position.set(...c); q.scale.setScalar(s); P[p].forEach((v, t) => { const y = Math.floor(p / 4) * 2 + (t >> 1), x = (p % 4) * 2 + (t & 1), h = 0.35 + (o.h || 0), base = v ? '#EAF0FF' : '#1B2550', col = o.rosa ? '#' + new T3.Color(base).lerp(new T3.Color(DEC), o.rosa * 0.75).getHexString() : base; q.add(W.box([((t & 1) - 0.5) * u, (0.5 - (t >> 1)) * u, h / 2], [u * 0.92, u * 0.92, h], col, { op: o.op == null ? 1 : o.op, glow: v ? 0.35 : 0.15, tip: o.pinta ? (v ? 'apagar' : 'acender') : `pedaço ${p + 1}`, onClick: o.pinta ? () => { vi.g[y][x] = 1 - v; W.H.rerender(); } : null })); }); g.add(q); return q; };
      const img = k < 2 || k >= 4;
      range(16).forEach(p => { const c = casa(p); if (img) { const q = peca(p, c, 1, k === 4 ? { h: 1.6 * r.look[p] / mx, rosa: r.look[p] / mx } : { pinta: k === 0 || k === 5 }); if (fresh && k === 1) { const f = [((p % 4) - 1.5) * 2 * u, c[1] + 0, 0], y0 = (3.5 - Math.floor(p / 4)) * 2 * u - 4 * u + 4; W.anim(900, t => { const e = W.ease(t); q.position.set(f[0] + (c[0] - f[0]) * e, y0 + (c[1] - y0) * e, Math.sin(Math.PI * t) * 0.6); }, null, p * 25); } if (k === 1) txt(g, String(p + 1), [c[0], c[1], 0.6], { size: 0.42 * z, weight: 800, color: '#C4B5FD' }); return; }
        const d = fila(p), s = 0.62, q = peca(p, d, s); if (!(ph && k === 3)) peca(p, c, 1, { op: 0.35 }); txt(g, String(p + 1), [d[0], d[1] - 0.85, d[2] + 0.2], { size: 0.38 * z, color: '#C4B5FD' }); if (fresh && k === 2) W.anim(900, t => { const e = W.ease(t); q.position.set(...c.map((v, a) => v + (d[a] - v) * e)); q.scale.setScalar(1 + (s - 1) * e); }, null, p * 70);
        if (k === 3) coluna(g, r.h[p + 1], d[0], d[1] + 0.75, d[2], W.maxAbs(r.h), { c: 0.16, w: 0.6 }); });
      if (k === 3) { const d = fila(ph ? 0 : 15), x = ph ? 0 : d[0] + 1.7, y = ph ? -0.2 + 5 : -0.2; coluna(g, r.h[0], x, y + 0.75, 2.2, W.maxAbs(r.h), { c: 0.16, w: 0.7 }); g.add(W.sphere([x, y, 2.2], 0.45, DEC, { glow: 0.7 })); txt(g, 'resposta', [x, y - 0.85, 2.4], { size: 0.42 * z, mono: false, weight: 700, color: DEC }); }
      if (k === 4) { const a = ph ? [0, 0.6, 5] : [7.2, 5.5, 4.5]; g.add(W.sphere(a, 0.5, DEC, { glow: 0.8 })); txt(g, 'peça da resposta', [a[0], a[1] + (ph ? -0.95 : 1), a[2]], { size: 0.5 * z, mono: false, weight: 700, color: DEC }); r.look.forEach((w, p) => { if (w < 0.02) return; const c = casa(p), e = [c[0], c[1], 0.5 + 1.6 * w / mx]; tube(g, curve(a, [(a[0] + e[0]) / 2, (a[1] + e[1]) / 2 + 1, Math.max(a[2], 3.4)], e), DEC, 0.02 + 0.3 * w, 0.35 + 0.6 * w / mx, fresh ? { delay: p * 60 } : {}); }); }
      if (k === 5) { const o = top(r.probs, 4), x = ph ? 0 : 8.6, y = ph ? -1.6 : 2.2; o.forEach((j, q) => { const yy = y + (ph ? -q * 1.7 : (3 - q) * 1.5), w = Math.max(0.05, r.probs[j] * 5), x0 = x - 2.5, b = W.box([x0 + w / 2, yy, 0], [w, 0.6, 0.6], q ? '#475580' : '#4ADE80', { glow: q ? 0.1 : 0.5 }); g.add(b); if (fresh) W.anim(700, t => { const e = Math.max(0.01, W.ease(t)); b.scale.x = w * e; b.position.x = x0 + w * e / 2; }, null, q * 120); const l = txt(g, `${N.SHAPES[j]} ${pct(r.probs[j])}`, [x0, yy + (ph ? 0.8 : 0.65), 0.3], { size: 0.46 * z, mono: false, weight: q ? 500 : 800, color: q ? '#C9D3F5' : '#4ADE80' }); l.center.set(0, 0.5); }); }
    },
  });

  /* ================= MoE: especialistas ================= */
  const EC = ['#22D3EE', '#F59E0B', '#F472B6', '#A3E635'];
  cena('moe3d', 'moe', 'quatro especialistas e um roteador', {
    title: 'Especialistas em 3D: MoE', color: '#FB923C', view: () => ({ th: -0.28, ph: 1.08 }),
    steps(c) {
      const R = N.arr(net('moe').run(c.ids).rec[0].R), i = c.i, ord = top(R[i], 2);
      return [{ txt: 'Um GPT comum passa toda palavra pela mesma MLP. Aqui há quatro menores, os especialistas, e na porta um roteador. No começo, estão todos parados.', ana: { diz: 'Um hospital: a triagem manda cada paciente para a sala certa.', falha: 'Não há sala certa por assunto: ninguém deu especialidade aos especialistas, e no Mixtral real a escolha não segue assuntos claros (seção 5 do artigo).' } },
        { txt: `O roteador lê o vetor de “${c.words[i]}” e chama só dois: o especialista ${ord[0] + 1} faz ${pct(R[i][ord[0]])} do trabalho e o ${ord[1] + 1}, ${pct(R[i][ord[1]])}. Os outros nem são calculados. Clique em outra palavra.`, tex: 'y = \\sum_{e\\,\\in\\,\\text{top 2}} g_e\\;\\text{MLP}_e(x)' },
        { txt: 'Agora a frase inteira. Cada palavra segue o próprio caminho. A altura da pilha em cada sala é quanto trabalho ela recebeu. Ninguém definiu o assunto de cada sala: a divisão saiu do treino.', ana: { diz: 'Pagar só pelos médicos que atenderam. É assim que modelos enormes ficam mais baratos de usar.', falha: 'O barato é a conta, não a memória: todos os especialistas precisam estar carregados, mesmo os parados.' } }];
    },
    build(g, k, fresh, c) {
      const R = N.arr(net('moe').run(c.ids).rec[0].R), n = c.words.length, ph = retrato(), z = ph ? 1.6 : 1, DX = ph ? 1.5 : 1.9, X = i => (i - (n - 1) / 2) * DX, EX = e => (e - 1.5) * (ph ? 3.1 : 4.6), ZE = -4.5, RT = [0, 0.9, 1.4], S = ph ? 2.7 : 3.4, load = range(4).map(e => R.reduce((s, r) => s + r[e], 0)), dn = i => (ph && i % 2 ? 0.9 : 0);
      const alvo = i => k === 2 || (k === 1 && i === c.i);
      c.words.forEach((w, i) => { const on = alvo(i) || !k; g.add(W.sphere([X(i), 0.2, 5], 0.42, W.tokColor(i), { op: on ? 1 : 0.35, glow: on ? 0.6 : 0.1, tip: `ver o caminho de “${w}”`, onClick: () => { W.S.tok = i; k ? W.H.rerender() : W.H.stepTo(1); } })); txt(g, w, [X(i), -0.6 - dn(i), 5.3], { size: (k === 1 && i === c.i ? 0.62 : 0.48) * z, weight: 700, color: on ? W.tokColor(i) : '#7D88AF' }).userData.pri = 5; });
      const rot = new T3.Mesh(new T3.OctahedronGeometry(0.85), new T3.MeshStandardMaterial({ color: '#FDE68A', emissive: '#FDE68A', emissiveIntensity: 0.5, roughness: 0.3 })); rot.position.set(...RT); g.add(rot); const rl = txt(g, 'roteador', [RT[0] + 1.1, RT[1] - 0.1, RT[2] + 0.4], { size: 0.5 * z, mono: false, weight: 700, color: '#FDE68A' }); rl.center.set(0, 0.5); rl.userData.pri = 7;
      range(4).forEach(e => { const on = k === 2 ? load[e] > 0.01 : k === 1 && R[c.i][e] > 0.01, col = EC[e], ed = new T3.LineSegments(new T3.EdgesGeometry(new T3.BoxGeometry(S, 2.8, S * 0.8)), new T3.LineBasicMaterial({ color: col, transparent: true, opacity: on ? 1 : 0.3 })); ed.position.set(EX(e), 1.4, ZE); g.add(ed); g.add(W.box([EX(e), 0.03, ZE], [S, 0.06, S * 0.8], col, { op: on ? 0.5 : 0.12 }));
        txt(g, ph ? `sala ${e + 1}` : `especialista ${e + 1}`, [EX(e), 3.3 + (ph && e % 2 ? 0.9 : 0), ZE], { size: 0.46 * z, mono: false, weight: 700, color: on ? col : '#7D88AF' }).userData.pri = 6; const t = txt(g, k === 1 && on ? pct(R[c.i][e]) : k === 2 ? `${W.fmt(load[e] / n * 100, 0)}%` : 'parado', [EX(e), 1.4 + (k === 2 ? 0.75 : 0), ZE + S * 0.45], { size: (on ? 0.6 : 0.38) * z, weight: 800, color: on ? '#FFFFFF' : '#7D88AF' }); t.userData.pri = on ? 8 : 2; });
      if (!k) { c.words.forEach((_, i) => g.add(W.line([[X(i), 0.4, 4.7], [RT[0], RT[1] - 0.4, RT[2] + 0.6]], '#5A6488', { op: 0.6 }))); return; }
      const H = 2.6 / Math.max(1, ...load), pilha = [0, 0, 0, 0];
      c.words.forEach((_, i) => { if (!alvo(i)) return; const col = W.tokColor(i), d = k === 1 ? 0 : i * 260; tube(g, curve([X(i), 0.3, 4.7], [X(i) * 0.5, 1.2, 3.2], [RT[0], RT[1], RT[2] + 0.7]), col, 0.06, 0.85, fresh ? { delay: d } : {});
        R[i].forEach((v, e) => { if (v < 0.01) return; const y = k === 2 ? 0.1 + (pilha[e] + v / 2) * H : 1.4; tube(g, curve([RT[0], RT[1], RT[2] - 0.5], [EX(e) * 0.75, 2.6, -1.2], [EX(e), y, ZE + (k === 2 ? 0.8 : S * 0.4)]), k === 1 ? EC[e] : col, 0.02 + 0.15 * v, 0.35 + 0.6 * v, fresh ? { delay: d + 450 } : {});
          if (k === 2) { const b = W.box([EX(e), y, ZE], [S * 0.55, Math.max(0.03, v * H - 0.03), S * 0.45], col, { tip: `“${c.words[i]}”: ${pct(v)}` }); g.add(fresh ? pop(b, true, d + 900) : b); pilha[e] += v; } }); });
    },
  });
})();
