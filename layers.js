/* Transformer 3D — "pilha de camadas", no estilo das animações do 3Blue1Brown:
   placas de vidro com a matriz de pesos REAL desenhada em cada uma, e a matriz da frase atravessando a pilha. */
(function () {
  'use strict';
  const { E, M, T3 } = W, V = M.VOCAB, COL = W.COL, fmt = W.fmt;
  const { pop, txt } = W.H;

  // desenha uma matriz entre colchetes numa textura (tipografia serifada, como LaTeX)
  function matrixTexture(Mx, o = {}) {
    const rows = Mx.length, cols = Mx[0].length, cw = o.cw || 92, rh = o.rh || 44, pad = 36, head = o.head ? 48 : 0;
    const cv = document.createElement('canvas'); cv.width = cols * cw + pad * 2; cv.height = rows * rh + pad * 2 + head;
    const g = cv.getContext('2d'); g.strokeStyle = 'rgba(255,255,255,0.92)'; g.lineWidth = 3;
    const y0 = pad + head, y1 = y0 + rows * rh;
    [[pad - 6, 1], [cv.width - pad + 6, -1]].forEach(([x, d]) => { g.beginPath(); g.moveTo(x + d * 14, y0 - 6); g.lineTo(x, y0 - 6); g.lineTo(x, y1 + 6); g.lineTo(x + d * 14, y1 + 6); g.stroke(); });
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (o.head) { g.font = 'italic 30px "Latin Modern Roman","CMU Serif",Georgia,serif'; o.head.forEach((t, j) => { g.fillStyle = o.headCol ? o.headCol(j) : 'rgba(255,255,255,.85)'; g.fillText(t, pad + j * cw + cw / 2, pad + 12); }); }
    g.font = '28px "Latin Modern Roman","CMU Serif",Georgia,serif';
    Mx.forEach((r, i) => r.forEach((v, j) => { g.fillStyle = o.tint ? o.tint(v) : 'rgba(255,255,255,.9)'; g.fillText(E.fmt(v, 1), pad + j * cw + cw / 2, y0 + i * rh + rh / 2); }));
    const tex = new T3.CanvasTexture(cv); tex.colorSpace = T3.SRGBColorSpace; tex.anisotropy = 8;
    return { tex, aspect: cv.width / cv.height };
  }
  const tint = v => (v >= 0 ? `rgba(253,186,116,${0.55 + Math.min(0.45, Math.abs(v) * 0.4)})` : `rgba(147,197,253,${0.55 + Math.min(0.45, Math.abs(v) * 0.4)})`);
  function serifLabel(text, size, color = '#FFFFFF') {
    const cv = document.createElement('canvas'), g = cv.getContext('2d'), fs = 72; g.font = `${fs}px "Latin Modern Roman","CMU Serif",Georgia,serif`;
    const w = Math.ceil(g.measureText(text).width) + 30; cv.width = w; cv.height = fs + 30; g.font = `${fs}px "Latin Modern Roman","CMU Serif",Georgia,serif`; g.fillStyle = color; g.textBaseline = 'middle'; g.fillText(text, 15, cv.height / 2 + 4);
    const t = new T3.CanvasTexture(cv); t.colorSpace = T3.SRGBColorSpace; const sp = new T3.Sprite(new T3.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); sp.scale.set(size * w / cv.height, size, 1); return sp;
  }
  function slab(g, x, w, h, title, sub, mats, tintCol, onClick, delay, fresh) {
    const grp = new T3.Group(); grp.position.set(x, 3.2, 0); g.add(grp);
    const glass = new T3.Mesh(new T3.BoxGeometry(0.28, h, w), new T3.MeshStandardMaterial({ color: tintCol, emissive: tintCol, emissiveIntensity: 0.08, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.26, depthWrite: false }));
    grp.add(glass);
    const edges = new T3.LineSegments(new T3.EdgesGeometry(glass.geometry), new T3.LineBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.35 })); grp.add(edges);
    // matrizes na face da placa
    let off = -w / 2 + 0.35; const avail = w - 0.7, totalAspect = mats.reduce((a, m) => a + m.aspect, 0), mh = Math.min(h * 0.62, avail / totalAspect);
    mats.forEach(m => { const ww = m.aspect * mh, pl = new T3.Mesh(new T3.PlaneGeometry(ww, mh), new T3.MeshBasicMaterial({ map: m.tex, transparent: true, depthWrite: false, side: T3.DoubleSide })); pl.rotation.y = -Math.PI / 2; pl.position.set(-0.16, -0.25, off + ww / 2); grp.add(pl); off += ww + 0.15; });
    const t = serifLabel(title, 0.62); t.position.set(0, h / 2 + 0.55, 0); grp.add(t);
    if (sub) { const s = serifLabel(sub, 0.4, '#C9D3F5'); s.position.set(0, h / 2 + 0.05 + 0.08, 0); grp.add(s); }
    glass.userData = { tip: `${title}: clique para entrar`, onClick, hover: () => { glass.material.opacity = 0.55; edges.material.opacity = 0.9; }, unhover: () => { glass.material.opacity = 0.26; edges.material.opacity = 0.35; } };
    W.pickables.push(glass);
    if (fresh) pop(grp, true, delay);
    return grp;
  }

  let hook = null;
  const stop = () => { if (hook) W.frameHooks.delete(hook); hook = null; };
  W.dive('camadas', { faq: 'qkv',
    title: 'A pilha de camadas', color: '#E2E8F0', no2d: true,
    view: () => W.view([14.5, 2.6, 0], 25, -0.72, 1.32),
    leave: stop,
    ana: ['Um prédio de andares de vidro: a frase entra pelo térreo e sobe andar por andar. Cada andar tem as suas próprias regras (os pesos), escritas na parede.', 'A matriz da frase é como uma folha passando por várias máquinas: cada máquina reescreve os números, sem mudar o formato da folha.', 'Mesmo projeto, repetido: cada bloco tem a mesma forma, mas números próprios.', null],
    steps: [
      { txt: 'Visto de longe, um Transformer é uma pilha de camadas. Em cada placa está a matriz de pesos real daquela camada, aprendida no treino: E na entrada, W_Q, W_K, W_V na atenção, W₁ na MLP e Eᵀ na saída.', tex: 'E \\;\\to\\; [\\,\\text{Atenção} \\to \\text{MLP}\\,] \\times N \\;\\to\\; E^{\\top}' },
      { txt: 'A frase atravessa a pilha como uma matriz (uma coluna por palavra, 4 números em cada). A cada placa os números mudam, mas o formato fica igual. Os números na lâmina viajante são os valores reais depois de cada camada.', tex: 'X^{(\\ell+1)} = X^{(\\ell)} + \\Delta X^{(\\ell)}' },
      { txt: c => `Atenção e MLP se alternam. Aqui o par se repete ${W.S.model.cfg.L} vezes; no GPT-3, 96 vezes, com vetores de 12.288 dimensões em vez de ${W.S.model.cfg.d}.`, tex: c => `\\underbrace{\\text{Atenção} \\to \\text{MLP}}_{\\times ${W.S.model.cfg.L}\\ \\text{aqui},\\ \\times 96\\ \\text{no GPT-3}}` },
      { txt: 'Clique numa placa para entrar naquela camada. Passe o mouse para acendê-la.', tex: '' },
    ],
    build(g, k, fresh, c) {
      stop();
      const m = W.S.model, tr = c.tr, X0 = 0, gap = 4.4, H = 4.6;
      const B = m.blocks, sel = (o) => () => W.push(o.scene, o.opts);
      const items = [
        { title: 'Embedding', sub: 'E (primeiras linhas)', w: 3.6, mats: [matrixTexture(m.E.slice(1, 9), { tint })], col: '#A78BFA', go: { scene: 'lookup', opts: { step: 2 } } },
        ...B.flatMap((blk, l) => [
          { title: 'Atenção', sub: l ? `bloco ${l + 1}` : 'pesos de Q · K · V (cabeça 1)', w: 5.4, mats: ['Wq', 'Wk', 'Wv'].map(n => matrixTexture(blk.heads[0][n], { tint })), col: '#22D3EE', go: { scene: 'qk', opts: { layer: l } } },
          { title: 'Perceptron', sub: l ? `bloco ${l + 1} · W₁` : 'MLP · W₁', w: 5.6, mats: [matrixTexture(blk.W1.map(r => r.slice(0, 16)), { tint, cw: 80 })], col: '#A3E635', go: { scene: 'mlp', opts: { layer: l } } }]),
        { title: 'Desembedding', sub: 'Eᵀ → 30 notas', w: 5.6, mats: [matrixTexture(E.transpose(m.E).map(r => r.slice(1, 9)), { tint, cw: 80 })], col: '#E879F9', go: { scene: 'lmhead', opts: {} }, far: true },
      ];
      let x = X0; const xs = [];
      items.forEach((it, n) => { if (it.far) x += 2.2; xs.push(x); slab(g, x, it.w, H, it.title, it.sub, it.mats, it.col, sel(it.go), n * 260, fresh && k === 0); x += gap; });
      // "muitas repetições"
      if (k >= 2) {
        const xa = xs[1] - 0.4, xb = xs[2 * B.length] + 0.4, y = 3.2 + H / 2 + 1.45, brace = [[xa, y - 0.3], [xa, y], [(xa + xb) / 2 - 0.3, y], [(xa + xb) / 2, y + 0.35], [(xa + xb) / 2 + 0.3, y], [xb, y], [xb, y - 0.3]];
        g.add(W.line(brace.map(([bx, by]) => [bx, by, 0]), '#FFFFFF', { op: 0.9 }));
        const lb = serifLabel('Muitas repetições', 0.7); lb.position.set((xa + xb) / 2, y + 1.0, 0); g.add(pop(lb, fresh));
        const s2 = serifLabel(`×${B.length} aqui  ·  ×96 no GPT-3`, 0.42, '#AAB4D0'); s2.position.set((xa + xb) / 2, y + 0.45, 0); g.add(s2);
      }
      for (let d = 0; d < 4; d++) g.add(W.sphere([xs[2 * B.length] + 1.25 + d * 0.45, 3.2, 0], 0.09, '#FFFFFF', { glow: 1 }));
      // lâmina de dados viajando: os valores reais depois de cada camada
      if (k >= 1) {
        const stages = [tr.X, ...tr.layers.flatMap(L => [L.res1, L.out]), tr.H];
        const texs = stages.map(S => matrixTexture(E.transpose(S), { tint, head: c.words, headCol: j => W.tokColor(j), cw: 110 }));
        const mh = 1.9, pl = new T3.Mesh(new T3.PlaneGeometry(texs[0].aspect * mh, mh), new T3.MeshBasicMaterial({ map: texs[0].tex, transparent: true, side: T3.DoubleSide, depthWrite: false }));
        pl.rotation.y = -Math.PI / 2; g.add(pl);
        const frame = new T3.Mesh(new T3.PlaneGeometry(texs[0].aspect * mh + 0.2, mh + 0.2), new T3.MeshBasicMaterial({ color: '#0B1124', transparent: true, opacity: 0.75, side: T3.DoubleSide })); frame.rotation.y = -Math.PI / 2; g.add(frame);
        const lab = txt(g, '', [0, 0, 0], { size: 0.3 }); lab.visible = false;
        const xStart = xs[0] - 2.6, xEnd = xs[xs.length - 1] + 2.2, period = 9000 / W.S.speed; let cur = -1;
        hook = now => { const t = (now % period) / period, xx = xStart + (xEnd - xStart) * t; pl.position.set(xx, 0.9, 0); frame.position.set(xx + 0.02, 0.9, 0);
          let st = 0; for (let n = 0; n < xs.length; n++) if (xx > xs[n] + 0.2) st = n + 1; st = Math.min(stages.length - 1, Math.max(0, st - 1)); if (xx < xs[0] + 0.2) st = 0;
          if (st !== cur) { cur = st; pl.material.map = texs[st].tex; pl.material.needsUpdate = true; } };
        W.frameHooks.add(hook);
        txt(g, 'a frase, depois de cada camada', [xs[2], -0.6, 2.6], { size: 0.34, mono: false, color: '#AAB4D0' });
      }
    },
  });
})();
