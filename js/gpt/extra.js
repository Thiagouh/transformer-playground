/* Transformer 3D — prólogo: o Transformer em nove cenas curtas. */
(function () {
  'use strict';
  const { T3 } = W, COL = W.COL, fmt = W.fmt, { pop, txt } = W.H;

  /* ================= prólogo ================= */
  let introHook = null;
  const stopIntro = () => { if (introHook) W.frameHooks.delete(introHook); introHook = null; };
  W.dive('intro', {
    title: 'O que um Transformer faz?', color: '#22D3EE', grid: true,
    view: () => W.view([0.5, 5.6, 0], 19, -0.12, 1.36),
    leave: stopIntro,
    enter() { if (!W.S.explain) W.toggleExplain(); },
    steps: [
      { head: 'Um Transformer completa frases', on: [0], txt: 'Um Transformer lê um texto e tenta adivinhar a próxima palavra. Só isso. Tudo o que você vai ver neste mundo é a maneira de fazer esse chute bem feito.', tex: '\\text{“o gato bebeu”} \\;\\longrightarrow\\; \\boxed{\\;?\\;}', ana: { diz: 'É o corretor do teclado do celular, só que capaz de levar em conta a frase inteira.', falha: 'O corretor sugere e você escolhe. Aqui o modelo escolhe sozinho e não volta atrás: cada palavra que sai vira entrada para a próxima.' },
        quiz: c => { const p = c.tr.probs[c.T - 1], top = p.map((_, j) => j).sort((a, b) => p[b] - p[a]).slice(0, 4), opts = [top[2], top[0], top[3], top[1]]; return { q: `antes de ver a resposta: qual palavra vem depois de “${W.S.text.trim()}”?`, opts: opts.map(j => V[j]), ok: 1, why: n => `O modelo dá ${fmt(p[opts[n]] * 100, 1)}% para “${V[opts[n]]}”${n === 1 ? ', a sua escolha é a favorita dele' : ` e ${fmt(p[top[0]] * 100, 1)}% para “${V[top[0]]}”, a favorita`}. Avance para ver.` }; } },
      { head: 'A resposta: uma chance para cada palavra', on: [4], txt: c => { const p = c.tr.probs[c.T - 1], b = p.indexOf(Math.max(...p)); return `A resposta deste modelo (treinado agora, no seu navegador): “${V[b]}”, com ${fmt(p[b] * 100, 0)}% de chance. Ele não dá uma palavra só: dá uma chance para cada uma das ${M.nV()} palavras que conhece.`; }, tex: 'P(\\text{próxima palavra} \\mid \\text{texto})' },
      { head: 'Etapa 1 · palavras viram números', on: [1], txt: 'Etapa 1: cada palavra vira uma lista de 4 números (uma coluna de cubos). Números a rede sabe somar e multiplicar; letras, não.', tex: '\\text{gato} \\;\\to\\; (x_1, x_2, x_3, x_4)', ana: { diz: 'Como dar coordenadas no mapa para cada palavra: palavras de sentido parecido ficam perto.', falha: 'Num mapa, cada eixo tem nome e o endereço é fixo. Aqui os eixos não têm nome, e o endereço da palavra ainda muda a cada camada, conforme a frase.' } },
      { head: 'Etapa 2 · as palavras conversam (atenção)', on: [2], txt: 'Etapa 2: as palavras “conversam”. Cada uma olha para as anteriores e recebe um ajuste vindo das que importam (a atenção). As linhas mostram quem olha para quem, com a força real calculada.', tex: '\\vec{E}_{\\text{bebeu}} \\;\\leftarrow\\; \\vec{E}_{\\text{bebeu}} + \\Delta\\vec{E}', ana: { diz: 'Numa sala, cada pessoa pergunta às que chegaram antes: “o que você sabe que me interessa?”, e anota o que ouviu. Assim “banco” perto de “praça” vira “banco de sentar”, e perto de “dinheiro” vira “banco de dinheiro”.', falha: 'Numa reunião, ouve-se uma pessoa por vez. Aqui cada palavra ouve todas as anteriores ao mesmo tempo, em porcentagens, e em várias cabeças.' } },
      { head: 'Etapa 3 · cada palavra pensa sozinha (MLP)', on: [3], txt: 'Etapa 3: cada palavra “pensa sozinha” sobre o que recebeu (a MLP, uma rede neural comum). Aqui não há conversa: cada coluna é processada separadamente.', tex: '\\text{MLP}', ana: { diz: 'Depois da reunião, cada um volta para a sua mesa e reorganiza as anotações.', falha: 'A reorganização não usa nada das outras palavras: é a mesma rede densa, aplicada a cada palavra sozinha.' } },
      { head: 'Etapas 2 e 3 juntas = um bloco, repetido', on: [2, 3], txt: c => `As etapas 2 e 3 formam um bloco, e o bloco se repete. Este modelo tem ${W.S.model.cfg.L} blocos; o GPT-3 tem 96.` + ' As colunas mudam de cor porque os números mudaram.', tex: '\\text{Bloco} = \\text{atenção} + \\text{MLP}', ana: { diz: 'Ler a frase duas vezes: na segunda leitura, cada palavra já sabe do contexto.', falha: 'Cada leitura tem pesos próprios: não é a mesma leitura repetida. O GPT-2 pequeno lê 12 vezes; o maior, 48.' } },
      { quiz: { q: 'quem escolhe a próxima palavra?', opts: ['a atenção', 'a última coluna, comparada com cada palavra do dicionário', 'a primeira palavra da frase'], ok: 1, why: 'A atenção e a MLP preparam as representações; no fim, só o vetor da última posição é comparado com o vocabulário.' },
        head: 'Etapa 4 · a última palavra escolhe a próxima', on: [4], txt: 'Etapa 4: só a última coluna importa para a previsão. Ela é comparada com cada palavra do dicionário e vira uma chance para cada uma.', tex: 'P(\\text{leite}),\\ P(\\text{água}),\\ \\dots', ana: { diz: 'Comparar o resumo da frase com a ficha de cada palavra e escolher a que combina melhor.', falha: 'A ficha de cada palavra é a mesma linha da tabela de entrada, e a comparação é um produto escalar: mede direção e tamanho, não sentido.' } },
      { head: 'Como ler este mundo', on: [], txt: 'Como ler este mundo: cada cubo é um número (laranja = positivo, azul = negativo, mais forte = maior). Cada coluna é uma palavra. Setas são vetores. E qualquer coisa pode ser clicada para ver de onde veio.', tex: '-2 \\quad -1 \\quad 0 \\quad 1 \\quad 2' },
      { head: 'Por onde explorar', on: [0, 1, 2, 3, 4], txt: 'Agora é com você. O Mapa mostra o caminho completo, estação por estação, com as contas de verdade. O Espaço dos vetores mostra o efeito de cada camada como setas. Camadas mostra a pilha de pesos. Como aprendeu mostra o treino. Clique numa das placas.', tex: '', act: { label: 'Explorar o mapa ▸', fn: () => { W.hist = []; W.open('mapa', { intro: true }); } } },
    ],
    build(g, k, fresh, c) {
      stopIntro();
      const st0 = W.scenes.intro.def.steps[k]; if (st0.head) { const hd = W.label(st0.head, { size: 0.95, color: '#EAF0FF', weight: 800, mono: false }); hd.position.set(0.5, 10.6, 0); g.add(pop(hd, fresh)); }
      const PARTS = ['texto', '1 · números', '2 · conversa', '3 · pensar', '4 · escolher'], PC = ['#94A3B8', COL.act, COL.att, COL.mlp, COL.prob];
      PARTS.forEach((p, n) => { const on = (st0.on || []).includes(n), x = (n - 2) * 3.3 + 0.5;
        const lb = W.label(p, { size: on ? 0.42 : 0.34, color: on ? '#04121A' : '#7D88AF', bg: on ? PC[n] : '#121A36', weight: 700, mono: false }); lb.position.set(x, 9.3, 0); g.add(lb);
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
      if (k === 6) { const vis = W.vis(order.slice(0, 20)), zx = j => (vis.indexOf(j) - (vis.length - 1) / 2) * 0.42 + 1, yb = 0.2; g.add(W.line([[X(last), 4.6, 0], [X(last), 5.6, -3], [zx(order[0]), 5.6, -6]], '#FFFFFF', { dash: 0.2 })); vis.forEach(j => { const pp = p[j], b = W.bar(zx(j), -6, Math.max(0.03, pp * 4), j === order[0] ? '#FFFFFF' : COL.prob, { base: yb, w: 0.32, d: 0.32 }); g.add(pop(b, fresh, vis.indexOf(j) * 20)); }); order.slice(0, 3).forEach(j => txt(g, `${V[j]} ${fmt(p[j] * 100, 0)}%`, [zx(j), yb + p[j] * 4 + 0.5, -6], { size: 0.34, color: j === order[0] ? '#FFFFFF' : '#F9A8D4' })); }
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
})();
