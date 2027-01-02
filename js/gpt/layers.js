/* Transformer 3D — modo "Camadas", em 2D, no espírito das animações do 3Blue1Brown.
   Visão geral: os cartões das camadas com os pesos reais e a frase atravessando todos. Depois, cada camada vira uma conta animada:
   as matrizes aparecem lado a lado e a multiplicação acontece na tela (linha × coluna → célula),
   sempre com os números reais do forward que o motor acabou de calcular. */
(function () {
  'use strict';
  const { E, M, T3 } = W, V = M.VOCAB, fmt = W.fmt;
  const { pop, txt } = W.H;
  const CELL = 0.7, SERIF = '"Latin Modern Roman","CMU Serif",Georgia,serif';
  const css = c => '#' + c.getHexString();

  /* ================= matriz desenhada numa textura, com estado por célula ================= */
  // Uma matriz vira um plano com uma textura de canvas: célula colorida pelo valor (laranja +, azul −),
  // o número dentro e colchetes nas bordas. Células "ainda não calculadas" aparecem vazias.
  function matView(parent, Mx, o = {}) {
    const rows = Mx.length, cols = Mx[0].length, cs = o.cell || CELL, alt = o.alt || 1, ch = cs * alt; // alt: altura da célula sobre a largura (no celular ela é mais baixa, para caber mais linhas com número grande)
    const lado = Math.max(cols, rows), P = lado > 24 ? 50 : lado > 12 ? 64 : 100, /* pontos por célula: numa tabela de 16 × 16 ela ocupa uns 15 a 40 na tela */ pad = Math.round(P * 0.42), Q = Math.round(P * alt), padY = Math.round(pad * alt);
    const { cv, g } = W.papel(); cv.width = cols * P + pad * 2; cv.height = rows * Q + padY * 2;
    const tex = new T3.CanvasTexture(cv); tex.colorSpace = T3.SRGBColorSpace; tex.anisotropy = 8;
    const wW = cols * cs + 2 * pad * cs / P, hW = rows * ch + 2 * padY * cs / P;
    const grp = new T3.Group(); grp.position.set(o.x || 0, o.y || 0, o.z || 0); parent.add(grp);
    const plane = new T3.Mesh(new T3.PlaneGeometry(wW, hW), new T3.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: T3.DoubleSide }));
    grp.add(plane);
    const mv = { rows, cols, cs, grp, plane, w: wW, h: hW, vals: Mx.map(r => r.slice()), range: o.range || W.maxAbs(Mx), shown: Mx.map(r => r.map(() => o.hidden ? 0 : 1)),
      hlRow: -1, hlCol: -1, hlCell: null, dim: Mx.map(r => r.map(() => 0)), dig: o.dig != null ? o.dig : (cols > 12 ? 1 : 2), special: o.special || null, nomes: o.rowLabels, titulo: o.title };
    /* Desenhar a tabela inteira a cada número que chega custava 50 ms por quadro. Agora:
       1. quem muda um valor só pede (mv.redraw); o desenho acontece uma vez por quadro, antes de a cena ir para a tela;
       2. só as células que mudaram são pintadas de novo, e só esses pedaços vão para a placa de vídeo;
       3. o destaque amarelo ou branco é uma moldura por cima, que anda sem tocar na pintura. */
    const fs = Math.round(P * (o.fonte || (mv.dig >= 2 ? 0.3 : 0.34))), casas = o.fonte ? v => (Math.abs(v) >= 9.95 ? 0 : mv.dig) : () => mv.dig, pintado = new Array(rows * cols).fill(''), cru = new Float64Array(rows * cols * 3).fill(NaN); let regua = null; // cru: valor, visível e apagada de cada célula na última pintura
    const celula = (i, j) => { // o que a célula mostra agora; a chave diz se é diferente do que já está pintado
      const s = mv.shown[i][j], v = mv.vals[i][j]; if (!(s > 0)) return { k: '-' };
      const sp = mv.special && mv.special(i, j, v), a = Math.min(1, s) * (mv.dim[i][j] ? 0.28 : 1), bg = sp && sp.bg ? sp.bg : css(W.valColor(v, mv.range)), fg = sp && sp.fg ? sp.fg : '#FFFFFF', t = sp && sp.text != null ? sp.text : fmt(v, casas(v)); return { k: `${a}|${bg}|${fg}|${t}`, a, bg, fg, t };
    };
    const pinta = (i, j, c) => {
      const x = pad + j * P, y = padY + i * Q; g.clearRect(x, y, P, Q);
      if (c.k !== '-') {
        g.globalAlpha = c.a; g.fillStyle = c.bg; g.beginPath(); g.roundRect(x + 3, y + 3, P - 6, Q - 6, P * 0.12); g.fill(); if (!c.t) return;
        g.fillStyle = c.fg; g.lineWidth = Math.max(2, P * 0.05); g.strokeStyle = 'rgba(5,8,20,.75)'; g.strokeText(c.t, x + P / 2, y + Q / 2 + 1, P - 6); g.fillText(c.t, x + P / 2, y + Q / 2 + 1, P - 6); // nunca passa para a célula do lado, que pode não ser repintada
      } else { g.globalAlpha = 0.5; g.strokeStyle = '#3A4670'; g.lineWidth = 2; g.setLineDash([6, 6]); g.strokeRect(x + 6, y + 6, P - 12, Q - 12); g.setLineDash([]); }
    };
    const colchetes = () => {
      g.globalAlpha = 1; g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = Math.max(3, P * 0.045);
      const y0 = padY * 0.55, y1 = cv.height - padY * 0.55, b = pad * 0.45;
      [[pad * 0.5, 1], [cv.width - pad * 0.5, -1]].forEach(([x, d]) => { g.beginPath(); g.moveTo(x + d * b, y0); g.lineTo(x, y0); g.lineTo(x, y1); g.lineTo(x + d * b, y1); g.stroke(); });
    };
    const destaque = { lin: null, col: null, cel: null }, U1 = cs / P; // moldura: criada no primeiro uso; depois só muda de lugar
    const marca = (q, on, w, h, cor, x, y) => { let m = destaque[q]; if (!on) { if (m) m.visible = false; return; } if (!m) { m = destaque[q] = aro(w * U1, h * U1, Math.max(4, P * 0.07) * U1, P * 0.14 * U1, cor); grp.add(m); } m.visible = true; m.position.set(x, y, q === 'cel' ? 0.003 : 0.002); };
    mv.atualiza = () => {
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'miter'; g.font = `600 ${fs}px "JetBrains Mono",monospace`;
      const primeira = !pintado[0], P1 = [], tudo = primeira || !!mv.special || regua !== mv.range; let n = 0; regua = mv.range;
      for (let i = 0; i < rows; i++) { let a = -1, b = -1; for (let j = 0; j < cols; j++) { const k = i * cols + j, q = k * 3, v = mv.vals[i][j], s = mv.shown[i][j], d = mv.dim[i][j]; if (!tudo && cru[q] === v && cru[q + 1] === s && cru[q + 2] === d) continue; cru[q] = v; cru[q + 1] = s; cru[q + 2] = d; const c = celula(i, j); if (c.k === pintado[k]) continue; pintado[k] = c.k; pinta(i, j, c); if (a < 0) a = j; b = j; n++; } if (a >= 0) P1.push([pad + a * P, padY + i * Q, (b - a + 1) * P, Q]); }
      if (primeira) { colchetes(); plane.material.visible = true; mv.atualiza.peso = 0; } g.globalAlpha = 1;
      if (n && (primeira || !W.remenda(tex, P1))) tex.needsUpdate = true;
      const X = j => (j - (cols - 1) / 2) * cs, Y = i => -(i - (rows - 1) / 2) * ch, c = mv.hlCell;
      marca('lin', mv.hlRow >= 0, cols * P - 2, Q - 2, '#FDE68A', 0, Y(mv.hlRow)); marca('col', mv.hlCol >= 0, P - 2, rows * Q - 2, '#FDE68A', X(mv.hlCol), 0); marca('cel', !!c, P - 2, Q - 2, '#FFFFFF', c ? X(c[1]) : 0, c ? Y(c[0]) : 0);
    };
    mv.redraw = () => W.antesDoQuadro(mv.atualiza);
    // posição (no referencial do pai) do centro da célula (i, j)
    mv.at = (i, j, dz = 0.06) => [grp.position.x + (j - (cols - 1) / 2) * cs, grp.position.y - (i - (rows - 1) / 2) * ch, grp.position.z + dz];
    mv.left = () => grp.position.x - wW / 2; mv.right = () => grp.position.x + wW / 2; mv.top = () => grp.position.y + hW / 2; mv.bottom = () => grp.position.y - hW / 2;
    mv.reveal = (i, j) => { mv.shown[i][j] = 1; mv.redraw(); };
    mv.showAll = () => { mv.shown = mv.vals.map(r => r.map(() => 1)); mv.redraw(); };
    // nomes que são pedaços de uma imagem (“p5”) vêm com a miniatura do pedaço: ao lado, na linha; em cima da coluna, nas colunas
    const mini = w => (W.miniatura ? W.miniatura(w) : null), lm = o.colLabels && o.colLabels.some(w => w && mini(w)) ? cs * 0.86 : 0, topo = lm ? lm + 0.06 : 0;
    if (o.title) { const t = serif(o.title, o.tsize || 0.55, o.tcol || '#FFFFFF'); t.position.set(0, hW / 2 + topo + (o.colRot ? (o.fonte ? 0.4 : 0.7) + o.colSize * (o.fonte ? 0.42 : 0.66) * Math.max(...o.colLabels.map(w => w.length)) : o.colLabels ? 0.95 : o.tdy || 0.5), 0); grp.add(t); mv.titleSp = t; if (o.colRot) mv.head = t.position.y - hW / 2 - 0.5; }
    mv.labL = 0; mv.topo = topo; grp.userData.mv = mv; // tests/bolinhas.js confere a conta por aqui
    if (o.rowLabels) o.rowLabels.forEach((w, i) => { const tam = o.rowSize || Math.min(0.42, cs * 0.66), l = W.label(w, { imgk: Math.max(1, ch * 0.94 / tam), size: tam, color: o.rowCol || W.tokColor(i), mono: true, img: mini(w) }); l.position.set(-wW / 2 - l.scale.x / 2 - 0.1, (rows - 1) / 2 * ch - i * ch, 0); mv.labL = Math.max(mv.labL, l.scale.x + 0.15); grp.add(l); });
    if (o.colLabels) o.colLabels.forEach((w, j) => { if (!w) return; const mc = mini(w); if (mc) { const q = estampa(mc, lm); q.position.set((j - (cols - 1) / 2) * cs, hW / 2 + 0.04 + lm / 2, 0); grp.add(q); } const l = W.label(w, { size: o.colSize || Math.min(0.3, cs * 0.45), color: o.colCol ? o.colCol(j) : '#AAB4D0', mono: true }); l.position.set((j - (cols - 1) / 2) * cs, hW / 2 + 0.12 + topo, 0); if (o.colRot) { l.material.rotation = Math.PI / 2; l.center.set(0, 0.5); } grp.add(l); });
    if (o.shape !== false) { const s = W.label(`${rows} × ${cols}`, { size: 0.42, color: '#8A94B8', mono: true }); s.position.set(0, -hW / 2 - 0.3, 0); grp.add(s); }
    plane.material.visible = false; mv.atualiza.peso = cv.width * cv.height; mv.redraw(); // a primeira pintura entra na fila; até lá, nada de tabela em branco
    return mv;
  }
  // um canvas pequeno, do tamanho pedido, encostado na tabela
  function estampa(cv, lado) { const t = new T3.CanvasTexture(cv); t.colorSpace = T3.SRGBColorSpace; const m = new T3.Mesh(new T3.PlaneGeometry(lado, lado), new T3.MeshBasicMaterial({ map: t, side: T3.DoubleSide, toneMapped: false })); return m; }
  // moldura de cantos redondos, com a linha centrada na borda
  function aro(w, h, e, r, cor) {
    const volta = (c, a, b, q) => { const x = a / 2, y = b / 2; c.moveTo(-x + q, -y); c.lineTo(x - q, -y); c.absarc(x - q, -y + q, q, -Math.PI / 2, 0); c.lineTo(x, y - q); c.absarc(x - q, y - q, q, 0, Math.PI / 2); c.lineTo(-x + q, y); c.absarc(-x + q, y - q, q, Math.PI / 2, Math.PI); c.lineTo(-x, -y + q); c.absarc(-x + q, -y + q, q, Math.PI, Math.PI * 1.5); return c; };
    const s = volta(new T3.Shape(), w + e, h + e, r + e / 2); s.holes.push(volta(new T3.Path(), w - e, h - e, Math.max(1e-3, r - e / 2)));
    const m = new T3.Mesh(new T3.ShapeGeometry(s, 6), new T3.MeshBasicMaterial({ color: cor, transparent: true, depthWrite: false, side: T3.DoubleSide, toneMapped: false })); m.userData.nofit = true; return m;
  }
  function serif(text, size, color = '#FFFFFF') {
    const { cv, g } = W.papel(), fs = 72, fonte = q => `${q}px ${SERIF}`;
    const w = Math.ceil(W.escreve(g, text, null, 0, fs, fonte)) + 30; cv.width = w; cv.height = fs + 30; g.fillStyle = color; g.textBaseline = 'middle'; W.escreve(g, text, 15, cv.height / 2 + 4, fs, fonte);
    const t = new T3.CanvasTexture(cv); t.colorSpace = T3.SRGBColorSpace; const sp = new T3.Sprite(new T3.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); sp.scale.set(size * w / cv.height, size, 1); sp.userData.text = text; sp.renderOrder = 6; return sp;
  }
  function sym(parent, s, p, size = 0.8, color = '#EAF0FF') { const sp = serif(s, size, color); sp.position.set(...p); parent.add(sp); return sp; }

  /* ================= animação ================= */
  let gen = 0; // cada desenho novo invalida as animações pendentes do anterior
  const SPH = new T3.SphereGeometry(1, 12, 10), matCache = {};
  const dotMat = c => matCache[c] || (matCache[c] = new T3.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.95 }));
  function later(delay, fn) { const my = gen; W.anim(1, () => {}, () => { if (my === gen) fn(); }, delay); }
  function tween(delay, dur, step, done) { const my = gen; W.anim(dur, t => { if (my === gen) step(t); }, () => { if (my === gen && done) done(); }, delay); }
  function fly(parent, a, b, color, size, delay, dur, done, arco = 1) { // arco 0: em linha reta, para a bolinha não sair da linha ou da coluna destacada
    later(delay, () => {
      const m = new T3.Mesh(SPH, dotMat(color)); m.scale.setScalar(size); m.position.set(...a); parent.add(m);
      tween(0, dur, t => { const k = W.ease(t); m.position.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + Math.sin(Math.PI * k) * 0.35 * arco, a[2] + (b[2] - a[2]) * k + Math.sin(Math.PI * k) * 0.6); }, () => { parent.remove(m); if (done) done(); });
    });
  }
  // A · B = C, linha por linha: destaca a linha i de A e a coluna j de B; duas bolinhas saem delas e se fundem em C[i][j].
  // Um passo só começa quando o anterior terminou: destaque, bolinhas e casa preenchida são sempre da mesma conta. Tabela pequena: todas as casas têm bolinhas.
  // Tabela larga: a primeira linha mostra cada conta, cada vez mais depressa; nas outras não dá tempo de seguir uma bolinha, e a casa se preenche junto com o destaque.
  // Devolve a duração total (ms, já em velocidade 1).
  function animMatmul(parent, A, B, C, o = {}) {
    const rows = C.rows, cols = C.cols, rowMs = o.rowMs || Math.min(1400, Math.max(650, 4200 / rows)), t0 = o.delay || 0, VE = 240, solto = rowMs / cols, todas = solto >= VE;
    const dura = (i, j) => (todas || i ? solto : Math.max(VE, (t0 ? 360 : 560) - 50 * j)), ini = []; let t = t0; // VE: o menor passo em que o olho ainda segue a bolinha
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { ini.push(t); t += dura(i, j); }
    C.shown = C.vals.map(r => r.map(() => 0)); C.redraw();
    const readout = o.readout, tt = m => (m && m.titulo ? m.titulo.replace(/ \(.*$/, '') : 'a matriz'), inteira = A && B && A.cols === B.rows;
    // a soma do momento, com os números que estão na tela; em matriz larga, os três termos que mais pesam
    const conta = (i, j, ai) => { if (!inteira) return ''; const L = B.vals.map((r, k) => [A.vals[ai][k], r[j]]), v = C.vals[i][j]; if (!Number.isFinite(v)) return ''; const M = L.length > 3 ? L.slice().sort((a, b) => Math.abs(b[0] * b[1]) - Math.abs(a[0] * a[1])).slice(0, 3) : L; return `${M.map(([a, b]) => `${fmt(a)}·${b < 0 ? `(${fmt(b)})` : fmt(b)}`).join(' + ')}${L.length > M.length ? ` + mais ${L.length - M.length}` : ''} → ${fmt(v)}`; };
    for (let i = 0; i < rows; i++) { const nm = (A && A.nomes && A.nomes[o.aRow ? o.aRow(i) : i]) || (C.nomes && C.nomes[i]); W.fase(ini[i * cols], `${tt(C)}: linha ${i + 1} de ${rows}${nm ? `, “${nm}”` : ''}`); }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const d = ini[i * cols + j], voa = todas || !i, chega = Math.min(o.flyMs || 520, dura(i, j) * 0.85), ai = o.aRow ? o.aRow(i) : i;
      later(d, () => { if (A) { A.hlRow = ai; A.redraw(); } if (B) { B.hlCol = j; B.redraw(); } C.hlCell = [i, j]; C.redraw(); W.conta(conta(i, j, ai)); if (readout) readout(i, j); });
      if (A && voa) fly(parent, A.at(ai, Math.floor((A.cols - 1) / 2)), C.at(i, j), '#FDE68A', C.cs * 0.16, d, chega, null, 0);
      if (B && voa) fly(parent, B.at(Math.floor((B.rows - 1) / 2), j), C.at(i, j), '#FFFFFF', C.cs * 0.16, d, chega, null, 0);
      later(d + chega, () => { C.shown[i][j] = 1; C.redraw(); });
    }
    const end = t + 50;
    later(end, () => { if (A) { A.hlRow = -1; A.redraw(); } if (B) { B.hlCol = -1; B.redraw(); } C.hlCell = null; C.redraw(); W.conta(''); });
    return end;
  }
  // A + B = C, célula a célula, linha por linha.
  function animAdd(parent, A, B, C, o = {}) {
    const rows = C.rows, rowMs = o.rowMs || Math.max(560, Math.min(900, 3600 / rows)), t0 = o.delay || 0;
    C.shown = C.vals.map(r => r.map(() => 0)); C.redraw();
    for (let i = 0; i < rows; i++) {
      const d = t0 + i * rowMs;
      { const nm = (A.nomes || C.nomes || [])[i]; W.fase(d, `soma número com número: linha ${i + 1} de ${rows}${nm ? `, “${nm}”` : ''}`); }
      later(d, () => { W.conta(`${fmt(A.vals[i][0])} + ${B.vals[i][0] < 0 ? `(${fmt(B.vals[i][0])})` : fmt(B.vals[i][0])} = ${fmt(C.vals[i][0])}`); A.hlRow = i; B.hlRow = i; C.hlRow = i; A.redraw(); B.redraw(); C.redraw(); });
      for (let j = 0; j < C.cols; j += Math.max(1, Math.floor(C.cols / 4))) { fly(parent, A.at(i, j), C.at(i, j), '#FDE68A', 0.06, d, 480); fly(parent, B.at(i, j), C.at(i, j), '#FFFFFF', 0.06, d, 480); }
      later(d + 500, () => { C.shown[i] = C.shown[i].map(() => 1); C.redraw(); });
    }
    const end = t0 + rows * rowMs + 600;
    later(end, () => { A.hlRow = B.hlRow = C.hlRow = -1; A.redraw(); B.redraw(); C.redraw(); W.conta(''); });
    return end;
  }
  // uma matriz se transforma em outra no lugar (norma, GELU, softmax): os números deslizam do valor velho ao novo, linha por linha
  function animMorph(mv, from, to, o = {}) {
    const rows = mv.rows, rowMs = o.rowMs || Math.min(900, 3600 / rows), t0 = o.delay || 0, dur = Math.min(o.dur || 700, rowMs * 0.95);
    mv.vals = from.map(r => r.slice()); if (o.rangeTo) mv.range = o.rangeFrom || mv.range; mv.redraw();
    for (let i = 0; i < rows; i++) {
      const d = t0 + i * rowMs;
      { const nm = (mv.nomes || o.nomes || [])[i]; W.fase(d, `a linha ${i + 1} de ${rows}${nm ? `, “${nm}”,` : ''} muda no lugar`); }
      later(d, () => { mv.hlRow = i; if (from[i].length && Number.isFinite(from[i][0]) && Number.isFinite(to[i][0])) W.conta(`${fmt(from[i][0])} → ${fmt(to[i][0])}`); if (o.onRow) o.onRow(i); });
      tween(d, dur, t => { const k = W.ease(t); mv.vals[i] = from[i].map((x, j) => (Number.isFinite(to[i][j]) && Number.isFinite(x) ? x + (to[i][j] - x) * k : (k > 0.5 ? to[i][j] : x))); mv.redraw(); });
    }
    const end = t0 + rows * rowMs + dur + 50;
    later(end, () => { mv.hlRow = -1; mv.vals = to.map(r => r.slice()); if (o.rangeTo) mv.range = o.rangeTo; mv.redraw(); W.conta(''); });
    return end;
  }

  /* ================= enquadramento 2D: tudo grande, no espaço livre da tela ================= */
  // O modo Camadas é sempre 2D (câmera ortográfica de frente). O conteúdo é encaixado no maior retângulo
  // da tela que não fica atrás dos painéis: à direita do texto, ou acima dele.
  let lastBox = null;
  function measure(g) {
    g.updateMatrixWorld(true);
    const bb = new T3.Box3().setFromObject(g);
    lastBox = bb.isEmpty() ? null : { ct: bb.getCenter(new T3.Vector3()), sz: bb.getSize(new T3.Vector3()) };
  }
  // Voltar a conta redesenha a cena sem mexer na câmera: as tabelas têm de cair onde estavam, mesmo que um painel tenha aparecido depois de a etapa abrir.
  let arranjo = null; const freeRects = () => (W.H.D && W.H.D.mesmo && arranjo ? arranjo : (arranjo = livres()));
  function livres() {
    const Wd = innerWidth || 1280, Hd = innerHeight || 720;
    const R = sel => { const el = document.querySelector(sel); if (!el || el.hidden) return null; const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2 ? r : null; };
    const fq = R('#faqref'), tb = R('#topbar'), ch = R('#chips'), rail = R('#rail'), narr = R('#narr'), bar = R('.hud.bc.dive-only');
    const top = Math.max(tb ? tb.bottom : 58, ch ? ch.bottom : 0) + 14, bottom = (bar ? bar.top : Hd - 86) - 14, right = Wd - 22, left0 = (rail ? rail.right : 0) + 20;
    const out = [{ l: Math.max(left0, narr ? narr.right + 20 : 0), t: top, r: right, b: bottom }];
    if (narr) out.push({ l: left0, t: top, r: right, b: Math.min(bottom, narr.top - 14, fq && fq.top > Hd / 3 ? fq.top - 8 : Hd) });
    const lg = R('#lugar'); if (lg) out.splice(0, 9, ...out.flatMap(q => (lg.left >= q.r || lg.top >= q.b || lg.right <= q.l || lg.bottom <= q.t ? [q] : [Object.assign({}, q, { b: lg.top - 10 }), Object.assign({}, q, { t: Math.max(q.t, lg.bottom + 10) }), Object.assign({}, q, { r: lg.left - 14 })]))); // o quadrinho do lugar: as matrizes ficam acima, abaixo ou à esquerda dele
    const ok = out.filter(q => q.r - q.l > 160 && q.b - q.t > 140);
    return ok.length ? ok : [{ l: 20, t: 70, r: Wd - 20, b: Hd - 100 }];
  }
  // proporção (largura/altura) do espaço livre, para escolher entre arrumar as matrizes em linha ou em coluna
  const freeAspect = () => Math.max(...freeRects().map(q => (q.r - q.l) / (q.b - q.t)));
  function flatView() {
    const PH = Math.PI / 2 - 1e-3;
    if (!lastBox) return W.view([0, 0, 0], 20, 0, PH);
    const { ct, sz } = lastBox, Hd = innerHeight || 720, Wd = innerWidth || 1280;
    let best = null;
    livres().forEach(q => { const s = Math.max(sz.x / ((q.r - q.l) * 0.95), sz.y / ((q.b - q.t) * 0.92), 1e-3); if (!best || s < best.s) best = { s, q }; });
    const { s, q } = best, r = Math.max(3, s * Hd);
    const cx = (q.l + q.r) / 2, cy = (q.t + q.b) / 2, k = r / Hd;
    return W.view([ct.x - (cx - Wd / 2) * k, ct.y + (cy - Hd / 2) * k, 0], r, 0, PH);
  }
  const aqui = () => W.curName === 'camadas' || W.curName === 'm_camadas'; // a do GPT e a dos outros modelos (modelos.js)
  const refit = dur => { if (aqui() && lastBox) W.fly(flatView(), dur); };
  // ao girar o celular ou redimensionar, a arrumação pode mudar (linha ou coluna, cartões em quantas linhas): redesenha a etapa
  let rzT = null, builtNarrow = false;
  addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { if (!aqui()) return; if (W.H.D && (W.H.D.k === 0 || builtNarrow || (innerWidth || 1280) <= 760)) W.H.rerender(); else refit(250); }, 250); });

  /* ================= capítulos ================= */
  const CH = [
    { id: 'pilha', name: 'A pilha de camadas', sub: 'o Transformer visto de longe' },
    { id: 'emb', name: 'Embedding', sub: 'cada palavra pega a sua linha da tabela E' },
    { id: 'pos', name: '+ posição', sub: 'soma do vetor de posição' },
    { id: 'n1', name: 'Norm 1', sub: 'cada linha é centralizada e reescalada', blk: 1 },
    { id: 'qkv', name: 'Q, K, V', sub: 'três multiplicações de matriz', blk: 1 },
    { id: 'sc', name: 'Notas Q·Kᵀ', sub: 'cada palavra compara a sua pergunta com as etiquetas', blk: 1 },
    { id: 'sm', name: 'Máscara + softmax', sub: 'notas viram pesos que somam 1', blk: 1 },
    { id: 'mix', name: 'Mistura A·V', sub: 'cada palavra recebe uma média dos valores', blk: 1 },
    { id: 'wo', name: 'Cabeças juntas · W_O', sub: 'as cabeças são coladas e projetadas', blk: 1 },
    { id: 'r1', name: 'Residual 1', sub: 'o ajuste é somado ao vetor', blk: 1 },
    { id: 'n2', name: 'Norm 2', sub: 'normaliza de novo, antes da MLP', blk: 1 },
    { id: 'w1', name: 'MLP · W₁', sub: 'expande cada vetor', blk: 1 },
    { id: 'gelu', name: 'GELU', sub: 'a dobra não linear', blk: 1 },
    { id: 'w2', name: 'MLP · W₂', sub: 'volta ao tamanho original', blk: 1 },
    { id: 'r2', name: 'Residual 2', sub: 'mais um ajuste somado', blk: 1 },
    { id: 'logit', name: 'Notas do vocabulário', sub: 'último vetor · Eᵀ', fin: 1 },
    { id: 'prob', name: 'Próxima palavra', sub: 'softmax das notas', fin: 1 },
  ];
  const K = Object.fromEntries(CH.map((c, k) => [c.id, k]));

  const sq = c => `\\sqrt{${c.tr.layers[0].heads[0].dk}}`;
  const STEPS = {
    pilha: { txt: c => `A frase entra pela esquerda e atravessa as camadas. Cada cartão mostra os pesos reais daquela camada (laranja = positivo, azul = negativo); embaixo, os números da frase depois de cada uma. Clique num cartão para ver a conta.`, tex: c => `E \\;\\to\\; [\\,\\text{Atenção} \\to \\text{MLP}\\,] \\times ${c.tr.layers.length} \\;\\to\\; E^{\\top}`, ana: { diz: 'Uma linha de montagem: a frase passa de estação em estação, e cada estação mexe nos números seguindo as suas próprias regras (os pesos).', falha: 'Numa linha de montagem, cada estação tem uma tarefa fixa, escolhida por alguém. Aqui as estações seguem a mesma receita com pesos diferentes, e ninguém definiu a tarefa de cada uma.' } },
    emb: { txt: c => `Cada palavra da frase é só um número de identidade (a linha dela no vocabulário). A camada de embedding copia a linha correspondente da tabela E. Resultado: uma matriz com uma linha por palavra (${c.T}) e ${c.tr.X0[0].length} colunas.`, tex: c => `X_0[i] = E[\\text{id}_i] \\qquad X_0 \\in \\mathbb{R}^{${c.T}\\times ${c.tr.X0[0].length}}`, ana: { diz: 'Um fichário: cada palavra tem a sua ficha, e a frase vira uma pilha de fichas copiadas.', falha: 'As cópias não ficam iguais por muito tempo: a partir daqui, cada palavra ganha números só dela, que dependem da frase.' } },
    pos: { txt: 'Sozinho, o embedding não diz onde a palavra está na frase. Por isso soma-se um vetor de posição (aprendido, como no GPT-2), linha a linha: a linha 1 recebe P[0], a linha 2 recebe P[1], e assim por diante.', tex: 'X = X_0 + P_{[0:T]}', ana: { diz: 'A mesma pessoa, agora sentada numa cadeira numerada.', falha: 'A cadeira não muda a pessoa. Aqui a posição é somada aos números da palavra: a mesma palavra em outra posição vira outro vetor, e dali em diante a rede não separa mais as duas coisas.' } },
    n1: { txt: c => `Antes da atenção, cada linha é normalizada sozinha (LayerNorm, Pre-LN como no GPT-2): subtrai a média dos ${c.L.in[0].length} números da linha, divide pelo desvio padrão e aplica γ e β aprendidos. Veja os números de cada linha voltarem para uma escala parecida.`, tex: c => { const r = c.L.ln1 && c.L.ln1.rows ? c.L.ln1.rows[c.i] : null; return r ? `\\hat x = \\gamma\\odot\\frac{x-\\mu}{\\sqrt{\\sigma^2+\\varepsilon}}+\\beta \\quad (\\text{“${c.words[c.i]}”}:\\ \\mu=${fmt(r.mean, 2)},\\ \\sigma=${fmt(r.std, 2)})` : '\\hat x = x'; }, ana: { diz: 'Antes de cada conversa, todo mundo ajusta o volume da voz para o mesmo nível.', falha: 'O volume só muda o tamanho. A norma também tira a média dos números e depois aplica dois ajustes aprendidos (γ e β), que mudam um pouco a forma.' } },
    qkv: { txt: c => `Três multiplicações de matriz, com a mesma entrada: X̂·W_Q dá as perguntas (Q), X̂·W_K as etiquetas (K) e X̂·W_V os conteúdos (V) da cabeça ${c.h + 1}. Cada célula da saída é o produto de uma linha de X̂ (amarela) por uma coluna dos pesos.`, tex: c => `Q = \\hat X W_Q,\\quad K = \\hat X W_K,\\quad V = \\hat X W_V \\qquad W \\in \\mathbb{R}^{${c.L.attnIn[0].length}\\times ${c.L.heads[c.h].dk}}`, ana: { diz: 'Cada palavra preenche três cartões: o que procura (Q), como se descreve (K) e o que tem a oferecer (V).', falha: 'A palavra não escreve os cartões: eles saem de três tabelas de pesos, iguais para todas as palavras, e ninguém decidiu o que cada um procura.' } },
    sc: { txt: c => `Agora cada pergunta é comparada com cada etiqueta: a nota S[i][j] é o produto escalar entre a linha i de Q e a coluna j de Kᵀ, dividido por ${sq(c).replace(/\\sqrt\{(\d+)\}/, '√$1')}. A grade ${c.T}×${c.T} que se forma é o padrão de atenção, antes da máscara.`, tex: c => `S = \\frac{Q K^{\\top}}{${sq(c)}}`, ana: { diz: 'Uma rodada de “com quem eu combino?”: cada palavra dá uma nota para cada outra.', falha: 'A nota não é uma opinião: é um produto escalar entre dois vetores, pode ser negativa, e cada cabeça dá as suas.' } },
    sm: { txt: 'Duas coisas acontecem em cada linha. Primeiro a máscara causal: as notas acima da diagonal (palavras do futuro) viram −∞, porque o modelo prevê da esquerda para a direita. Depois o softmax: e^nota dividido pela soma, então cada linha vira uma lista de pesos entre 0 e 1 que somam 1.', tex: 'A_{ij} = \\frac{e^{S_{ij}}}{\\sum_{k\\le i} e^{S_{ik}}},\\qquad S_{ij}=-\\infty \\text{ para } j>i', ana: { diz: 'Cada palavra divide 100% da sua atenção entre ela mesma e as palavras anteriores.', falha: 'Numa pizza, alguém pode ficar sem fatia. Aqui, no softmax, toda palavra anterior ganha uma fatia, mesmo que mínima; só as do futuro ficam com zero, porque são tapadas. E cada cabeça tem a sua pizza.' } },
    mix: { txt: c => `A saída da cabeça é A·V: a linha de cada palavra é uma média ponderada das linhas de V, com os pesos da sua linha em A. Bolinhas maiores = peso maior. Assim “${c.words[c.T - 1]}” puxa informação das palavras para onde mais olhou.`, tex: c => { const a = c.L.heads[c.h].A[c.T - 1]; const L3 = a.map((x, j) => [x, j]), mais = W.celular && a.length > 3; if (mais) L3.sort((p, q) => q[0] - p[0]).splice(3); return `O[${c.T}] = ${L3.map(([x, j]) => `${fmt(x, 2)}\\,V[${j + 1}]`).join(' + ')}${mais ? ' + \\cdots' : ''}`; }, ana: { diz: 'Um ponche: cada palavra mistura os sucos das outras na proporção que escolheu.', falha: 'No smoothie entram as frutas inteiras. Aqui entram os Values, que são vetores calculados a partir das palavras, e cada cabeça faz o seu smoothie.' } },
    wo: { txt: c => `As ${c.L.heads.length} cabeças trabalharam em paralelo, cada uma entregando ${c.L.heads[0].dk} números por palavra. As saídas são coladas lado a lado e multiplicadas por W_O (mais o viés b_O), voltando a ${c.L.in[0].length} números por palavra. Esse resultado é o ajuste ΔX que a atenção propõe.`, tex: c => `\\Delta X_{\\text{at}} = [O_1 \\,|\\, \\dots \\,|\\, O_{${c.L.heads.length}}]\\, W_O + b_O`, ana: { diz: 'Vários conselheiros escrevem notas curtas; W_O resume todas num único recado.', falha: 'Não é um resumo em palavras: W_O é uma tabela de pesos que mistura os números de todas as cabeças e pode dar mais peso a uma que a outra.' } },
    r1: { txt: 'Conexão residual: o ajuste da atenção é SOMADO ao vetor que entrou no bloco, não o substitui. É por isso que a informação original nunca se perde ao longo da pilha.', tex: 'X\' = X + \\Delta X_{\\text{at}}', ana: { diz: 'Um caderno: cada camada escreve uma anotação a lápis por cima, sem apagar o que já estava lá.', falha: 'No caderno, a anotação fica separada do que já estava escrito. Aqui o ajuste é somado número a número, e depois não dá para separar o que veio de cada etapa.' } },
    n2: { txt: 'De novo a LayerNorm, agora com γ e β próprios, preparando a entrada da MLP.', tex: '\\hat X\' = \\mathrm{LN}_2(X\')', ana: { diz: 'Ajustar o volume de novo, antes da próxima conversa.', falha: 'O volume só muda o tamanho. A norma também tira a média dos números e depois aplica dois ajustes aprendidos (γ e β), que mudam um pouco a forma.' } },
    w1: { txt: c => `A MLP trata cada palavra sozinha. Primeiro expande: cada linha (${c.L.mlpIn[0].length} números) é multiplicada por W₁ e somada a b₁, virando ${c.L.pre[0].length} números, um por neurônio.`, tex: c => `Z = \\hat X' W_1 + b_1 \\qquad W_1 \\in \\mathbb{R}^{${c.L.mlpIn[0].length}\\times ${c.L.pre[0].length}}`, ana: { diz: 'Uma bancada de detectores: cada neurônio mede o quanto a palavra tem de um certo traço.', falha: 'Uma lâmpada acende ou apaga. Aqui cada detector dá um número contínuo, e o que ele detecta quase nunca tem um nome só: muitos reagem a várias coisas.' } },
    gelu: { txt: 'A GELU é a parte não linear: valores negativos são achatados para perto de zero e os positivos passam quase iguais. Sem essa dobra, empilhar camadas seria só uma grande multiplicação de matrizes. Cada bolinha no gráfico é um número da linha destacada passando pela curva.', tex: '\\mathrm{GELU}(z) \\approx \\tfrac{z}{2}\\Big(1+\\tanh\\big(\\sqrt{2/\\pi}\\,(z+0.044715\\,z^3)\\big)\\Big)', ana: { diz: 'Um portão: sinais fracos ou negativos quase não passam; sinais fortes passam.', falha: 'Um portão abre ou fecha. A GELU é uma curva suave: números um pouco negativos ainda passam, bem pequenos.' } },
    w2: { txt: c => `Agora a MLP contrai: os ${c.L.hidden[0].length} valores de cada palavra são multiplicados por W₂ (mais b₂) e voltam a ser ${c.L.in[0].length} números. É o ajuste ΔX que a MLP propõe.`, tex: '\\Delta X_{\\text{mlp}} = \\mathrm{GELU}(Z)\\, W_2 + b_2', ana: { diz: 'Os detectores votam, e o voto vira um pequeno ajuste no vetor.', falha: 'Não é uma votação com contagem: cada detector multiplica o seu número por pesos, e tudo é somado, inclusive os que puxam para o lado contrário.' } },
    r2: { txt: c => `Segunda soma residual. Este é o fim do bloco ${c.l + 1}${c.l + 1 < c.tr.layers.length ? `: o resultado entra no bloco ${c.l + 2}, que repete exatamente as mesmas contas com pesos próprios (troque o bloco nos botões acima)` : ''}.`, tex: 'X_{\\text{saída}} = X\' + \\Delta X_{\\text{mlp}}', ana: { diz: 'Mais uma anotação a lápis no caderno.', falha: 'No caderno, a anotação fica separada do que já estava escrito. Aqui o ajuste é somado número a número, e depois não dá para separar o que veio de cada etapa.' } },
    logit: { txt: c => `Depois do último bloco e da norm final, só o vetor da última palavra (“${c.words[c.T - 1]}”) importa para prever a próxima. Ele é multiplicado pela tabela de embeddings transposta (Eᵀ, os mesmos pesos da entrada) e ganha uma nota para cada uma das ${M.nV()} palavras do vocabulário.`, tex: c => `z = h_{${c.T}}\\, E^{\\top} + b \\qquad z \\in \\mathbb{R}^{${M.nV()}}`, ana: { diz: 'O resumo da frase é comparado com a ficha de cada palavra do dicionário.', falha: 'A ficha de cada palavra é a mesma linha da tabela de entrada, e a comparação é um produto escalar: mede direção e tamanho, não sentido.' } },
    prob: { txt: c => { const p = c.tr.probs[c.T - 1], b = p.indexOf(Math.max(...p)); return `O softmax transforma as ${M.nV()} notas em probabilidades. A aposta do modelo para depois de “${c.words.join(' ')}” é “${V[b]}”, com ${Math.round(p[b] * 100)}%.`; }, tex: 'P(w) = \\frac{e^{z_w}}{\\sum_{w\'} e^{z_{w\'}}}', ana: { diz: 'Uma roleta: cada palavra ganha uma fatia proporcional a e^(nota).', falha: 'A roleta só gira quando a escolha é por sorteio. Se o modelo sempre pega a maior nota, a maior fatia ganha toda vez.' } },
  };

  /* ================= arrumação das matrizes na tela ================= */
  // o.junto: celular em pé, com menos ar entre as matrizes (a oficina dos outros modelos já entrega só um pedaço de cada uma)
  function arruma(g, o = {}) {
    const gapX = 1.4, ar = o.junto ? 0.26 : 0.6;
    const fitCell = (cols, room = 26) => Math.max(0.3, Math.min(CELL, room / cols));
    const eqRow = (mats, signs, y = 0) => { // posiciona matrizes da esquerda para a direita com sinais entre elas
      let x = 0; mats.forEach((mv, n) => { if (n) x += mv.labL; mv.grp.position.x = x + mv.w / 2; mv.grp.position.y = y; x += mv.w; if (signs[n]) { x += gapX / 2; sym(g, signs[n], [x, y, 0.05], 0.9); x += gapX / 2; } }); return x;
    };
    // como eqRow, mas empilha na vertical quando isso deixa a cena mais perto do formato da tela (colunas alinhadas ajudam a ver a soma)
    const eqAuto = (mats, signs) => {
      const gy = o.junto ? 0.62 : 1.2, rowW = mats.reduce((a2, m) => a2 + m.w + m.labL, 0) + gapX * signs.length, rowH = Math.max(...mats.map(m => m.h));
      const colW = Math.max(...mats.map(m => m.w)), sobe = n => (n ? mats[n].head || 0 : 0), colH = mats.reduce((a2, m, n) => a2 + m.h + ar + sobe(n), 0) + gy * signs.length, asp = freeAspect();
      if (!o.junto && Math.abs(Math.log(rowW / rowH / asp)) <= Math.abs(Math.log(colW / colH / asp))) return eqRow(mats, signs);
      let y = 0; mats.forEach((mv, n) => { y -= sobe(n); mv.grp.position.set(0, y - mv.h / 2, 0); y -= mv.h + ar; if (signs[n]) { sym(g, signs[n] === '→' ? '↓' : signs[n], [-Math.max(colW / 2 + 0.5, ...mats.slice(n + 1, n + 2).map(q => (q.titleSp ? q.titleSp.scale.x / 2 + 0.5 : 0))), y - gy / 2 + (o.junto ? 0.02 : 0.3), 0.05], o.junto ? 0.75 : 0.9); y -= gy; } });
    };
    // A·B = C no arranjo clássico: B fica em cima de C (colunas alinhadas) e A à esquerda de C (linhas alinhadas)
    // No celular em pé, se couber melhor, A vai para cima e os pares (B sobre C) ficam embaixo: a cena fica mais alta que larga
    const mulLayout = (A, Bs, Cs, gap0 = o.junto ? 0.55 : 1.3) => {
      const gap = gap0 + Math.max(0, ...Cs.map(C => C.head || 0)); // rótulos girados em cima da saída precisam de mais espaço
      const lab = B => (B.colLab ? 0.3 : 0), topo = B => (o.junto ? B.head || 0 : 0), pairW = Bs.reduce((a2, B, n) => a2 + Math.max(B.w, Cs[n].w), 0) + gap0 * 1.6 * (Bs.length - 1);
      const pairH = Math.max(...Bs.map((B, n) => B.h + lab(B) + gap + Cs[n].h)) + 1;
      let stack = false;
      if (W.narrowPortrait) {
        const fr = freeRects(), fit = (w, h) => Math.max(...fr.map(q => Math.min((q.r - q.l) / w, (q.b - q.t) / h)));
        stack = fit(Math.max(A.w, pairW) + 1.5, A.h + 1 + gap0 * 1.4 + pairH + Math.max(...Bs.map(topo))) > fit(A.w + gap0 * 1.3 + pairW + 1.5, Math.max(A.h + 1, pairH));
      }
      if (!stack) {
        A.grp.position.set(0, 0, 0); let x = A.w / 2 + gap0 * 1.3;
        Bs.forEach((B, n) => { const C = Cs[n]; C.grp.position.set(x + C.w / 2, 0, 0); B.grp.position.set(x + C.w / 2, C.top() + gap + B.h / 2 + lab(B), 0); x += C.w + gap0 * 1.6; });
        return;
      }
      A.grp.position.set(0, 0, 0); let x = -pairW / 2;
      Bs.forEach((B, n) => {
        const C = Cs[n], wPair = Math.max(B.w, C.w), yB = -A.h / 2 - gap0 * 1.4 - lab(B) - topo(B) - B.h / 2;
        B.grp.position.set(x + wPair / 2, yB, 0); C.grp.position.set(x + wPair / 2, yB - B.h / 2 - gap - C.h / 2, 0); x += wPair + gap0 * 1.6;
      });
    };
    return { gapX, fitCell, eqRow, eqAuto, mulLayout };
  }

  // No celular em pé, uma matriz de 17 × 16 virava números de 2 a 4 px. Cada conta mostra só um pedaço dela, com números de 10 px,
  // o título diz o tamanho de verdade ("X (17 × 16)") e um toque abre a tabela inteira (W.folha).
  const FINO = { cell: 0.7, alt: 0.7, fonte: 0.35, dig: 1, rowSize: 0.4, tsize: 0.5, tdy: 0.24, shape: false };
  // corta em L linhas e K colunas e guarda a matriz inteira
  const corta = (M, L, K) => { const c = M.slice(0, L).map(l => l.slice(0, K)); c.cheia = M.cheia || M; return c; };
  const DE = / · (\d+) de (\d+)$/; // título de matriz que já veio cortada do módulo
  // O.falta avisa a cena que alguma tabela ficou cortada
  function fina(g, M, o = {}, O = {}) {
    const T = M.cheia || M, nome = (o.title || '').replace(DE, ''), v = DE.exec(o.title || ''), col = v ? +v[2] : T[0].length, falta = T.length > M.length || col > M[0].length, cl = o.colLabels && o.colLabels.slice(0, M[0].length), maior = cl ? Math.max(...cl.map(s => s.length)) : 0, deitado = cl && maior <= 6;
    const q = Object.assign({}, FINO, o, { cell: FINO.cell, tsize: FINO.tsize, title: o.title && nome + (falta ? ` (${T.length} × ${col})` : '') }, o.rowLabels ? { rowLabels: o.rowLabels.slice(0, M.length) } : {}, cl ? { colLabels: cl, colSize: deitado ? Math.min(0.42, 1.6 / Math.max(...cl.map(s => s.length))) : Math.max(...cl.map(s => s.length)) > 9 ? 0.36 : 0.42 } : {}, deitado ? { colRot: false, tdy: 0.5 } : cl ? { colRot: true } : {});
    const m = matView(g, M, q); if (deitado) m.head = 0.6 + (m.topo || 0); if (falta) O.falta = true;
    m.plane.userData.tip = 'ver a tabela inteira'; m.plane.userData.onClick = () => W.folha({ nome: nome || 'tabela', M: T, linhas: o.rowLabels, colunas: o.colLabels, cor: o.tcol, total: v ? +v[2] : 0, special: o.special, range: o.range }); W.pickables.push(m.plane); return m;
  }
  function aviso(falta) { const p = document.querySelector('#ntodos'); p.hidden = !falta; if (!falta) return; p.querySelector('svg').innerHTML = '<rect x="1" y="1" width="42" height="10" rx="2" fill="none" stroke="#7D88AF"/><rect x="1" y="1" width="16" height="6" rx="2" fill="#FDE68A"/>'; p.querySelector('span').textContent = 'Toque numa tabela para ver inteira.'; }

  /* ================= cenas de cada capítulo ================= */
  const words = c => c.words;
  // MLP larga (modelo grande: 48 neurônios): mostra os 16 primeiros, para os números continuarem legíveis
  const NEUR = 16, cut = M2 => (W.celular ? M2 : M2.map(r => r.slice(0, NEUR))), some = n => (n > NEUR && !W.celular ? ` · ${NEUR} de ${n} neurônios` : '');
  const best12 = c => { const z = c.tr.logits[c.T - 1]; return z.map((_, j) => j).sort((a, b) => z[b] - z[a]).slice(0, 12); };
  let saidas = null, qual = 0; // celular em pé: Q, K e V aparecem um por vez, e estes são os botões que trocam
  function build(g, k, c) {
    const id = CH[k].id, L = c.L, tr = c.tr, h = Math.min(c.h, (L ? L.heads.length : 1) - 1);
    const F = !!W.celular, O_ = { falta: false }; // F: celular, só um pedaço de cada tabela, com números grandes
    let ms = 0; const { gapX, fitCell, eqRow, eqAuto, mulLayout } = arruma(g, { junto: F });
    const mat = (Mx, o) => (F ? fina(g, Mx, o, O_) : matView(g, Mx, o)), ped = (Mx, l, k2) => (F ? corta(Mx, l, k2) : Mx);
    saidas = null;
    switch (id) {
      case 'emb': {
        // a tabela vai em duas colunas de meia altura: uma coluna só, com todas as palavras, ficaria pequena demais para ler
        const Em = W.S.model.E, vis = F ? [...new Set(c.ids.slice(0, 3).concat(W.vis()))].slice(0, 6) : W.vis(), half = F ? vis.length : Math.ceil(vis.length / 2), cs = Math.min(0.62, 7 / Em[0].length);
        const Et = (F ? [0] : [0, 1]).map(n => mat(ped(vis.slice(n * half, (n + 1) * half).map(w => Em[w]), 6, 8), { cell: cs, rowLabels: vis.slice(n * half, (n + 1) * half).map(w => V[w]), rowCol: '#8A94B8', dig: 1, shape: false, range: W.maxAbs(Em) }));
        const X0 = mat(ped(tr.X0, 3, 8), { title: 'X₀', rowLabels: words(c), hidden: true, tcol: '#E2E8F0' });
        if (F) {
          const topo = Et[0].top(); sym(g, `E · ${vis.length} das ${Em.length} linhas`, [0, topo + 0.3, 0], 0.5, '#A78BFA');
          sym(g, '↓', [-1.6, Et[0].bottom() - 0.42, 0], 0.7); X0.grp.position.set(0, Et[0].bottom() - 0.8 - X0.h / 2, 0);
          c.ids.slice(0, 3).forEach((w, i) => { const l = vis.indexOf(w), d0 = i * 700; W.fase(d0, `“${V[w]}” copia a sua linha da tabela E`); later(d0, () => { Et[0].hlRow = l; Et[0].redraw(); }); fly(g, Et[0].at(l, 3.5), X0.at(i, 3.5), W.tokColor(i), 0.12, d0, 600, () => { X0.shown[i] = X0.shown[i].map(() => 1); X0.redraw(); }); });
          ms = Math.min(3, c.T) * 700 + 800; later(ms, () => { Et[0].hlRow = -1; Et[0].redraw(); });
          break;
        }
        const x1 = Et[0].w / 2 + 0.6 + Et[1].labL + Et[1].w / 2; Et[1].grp.position.set(x1, (Et[0].h - Et[1].h) / 2, 0);
        sym(g, vis.length < Em.length ? `E · ${vis.length} das ${Em.length} linhas` : 'E · uma linha por palavra', [x1 / 2, Et[0].top() + 0.6, 0], 0.55, '#A78BFA');
        // X₀ à direita da tabela (computador, celular deitado) ou embaixo dela (celular em pé), o que deixar a cena maior
        const eL = Et[0].left() - Et[0].labL, eR = Et[1].right(), eT = Et[0].top() + 1.1, eB = Math.min(Et[0].bottom(), Et[1].bottom());
        const fr = freeRects(), fit = (w, h) => Math.max(...fr.map(q => Math.min((q.r - q.l) / w, (q.b - q.t) / h)));
        const rowW = eR - eL + 1.8 + X0.labL + X0.w, rowH = Math.max(eT - eB, X0.h + 1.2);
        const colW = Math.max(eR - eL, X0.labL + X0.w), colH = eT - eB + 2.2 + X0.h + 1.2;
        if (fit(colW, colH) > fit(rowW, rowH) * 1.05) { const cx = (eL + eR) / 2 + X0.labL / 2; sym(g, '↓', [cx, eB - 0.9, 0], 1.1); X0.grp.position.set(cx, eB - 2.2 - 0.6 - X0.h / 2, 0); }
        else { sym(g, '→', [eR + 0.9, 0, 0], 1.1); X0.grp.position.set(eR + 1.8 + X0.labL + X0.w / 2, 0, 0); }
        const light = id2 => Et.forEach((m, n) => { m.hlRow = id2 >= 0 && Math.floor(id2 / half) === n ? id2 % half : -1; m.redraw(); });
        c.ids.map(w => vis.indexOf(w)).forEach((id2, i) => { const d0 = i * 700, m = Et[Math.floor(id2 / half)]; W.fase(d0, `“${c.words[i]}” copia a sua linha da tabela E`); later(d0, () => light(id2)); fly(g, m.at(id2 % half, (m.cols - 1) / 2), X0.at(i, (X0.cols - 1) / 2), W.tokColor(i), 0.12, d0, 600, () => { X0.shown[i] = X0.shown[i].map(() => 1); X0.redraw(); }); });
        ms = c.T * 700 + 800; later(ms, () => light(-1));
        break;
      }
      case 'pos': {
        const A = mat(ped(tr.X0, 3, 8), { title: 'X₀', rowLabels: words(c) }), B = mat(ped(tr.P, 3, 8), { title: 'P (posições)', rowLabels: c.words.map((_, i) => `pos ${i}`), tcol: '#FACC15' }), C = mat(ped(tr.X, 3, 8), { title: 'X', hidden: true });
        eqAuto([A, B, C], ['+', '=']); ms = animAdd(g, A, B, C); break;
      }
      case 'n1': case 'n2': {
        const src = ped(id === 'n1' ? L.in : L.res1, 3, 6), dst = ped(id === 'n1' ? L.attnIn : L.mlpIn, 3, 6), ln = id === 'n1' ? L.ln1 : L.ln2;
        const A = mat(src, { title: id === 'n1' ? 'X (entrada do bloco)' : 'X\' (depois da atenção)', rowLabels: words(c) });
        const B = mat(src, { title: 'LayerNorm, linha a linha', rowLabels: words(c), tcol: '#C4B5FD', range: W.maxAbs(src) });
        eqAuto([A, B], ['→']);
        const stats = [];
        if (ln && ln.rows) ln.rows.slice(0, B.rows).forEach((r, i) => { const s = W.label(`μ ${fmt(r.mean, 2)}  σ ${fmt(r.std, 2)}`, { size: F ? 0.36 : 0.26, color: '#C4B5FD', mono: true }); s.position.set(B.right() + (F ? s.scale.x / 2 + 0.15 : 1.6), B.at(i, 0)[1], 0.05); s.visible = false; g.add(s); stats.push(s); });
        ms = animMorph(B, src, dst, { rangeTo: W.maxAbs(dst), onRow: i => { if (stats[i]) stats[i].visible = true; } });
        break;
      }
      case 'qkv': {
        const hd = L.heads[h], cs = fitCell(L.attnIn[0].length + 3 * hd.dk, 24);
        const names = [['W_Q', 'Wq', 'Q', '#22D3EE'], ['W_K', 'Wk', 'K', '#F59E0B'], ['W_V', 'Wv', 'V', '#34D399']];
        const blk = W.S.model.blocks[c.l].heads[h];
        if (F) { saidas = names.map(n => [n[2], n[3]]); names.splice(0, 3, names[Math.min(qual, 2)]); }
        const Xn = mat(ped(L.attnIn, 4, 4), { title: 'X̂ (entrada normalizada)', rowLabels: words(c), cell: cs });
        const Ws = names.map(n => mat(ped(blk[n[1]], 4, 5), { title: `${n[0]} · cabeça ${h + 1}`, tcol: n[3], cell: cs }));
        const Os = names.map(n => mat(ped(hd[n[2]], 4, 5), { title: n[2], tcol: n[3], hidden: true, cell: cs }));
        mulLayout(Xn, Ws, Os);
        let t = 0; names.forEach((_, n) => { t = animMatmul(g, Xn, Ws[n], Os[n], { delay: t, rowMs: n === 0 ? undefined : 420 }); });
        ms = t; break;
      }
      case 'sc': {
        const hd = L.heads[h], cs = fitCell(hd.dk + c.T, 20);
        const Q = mat(ped(hd.Q, 5, 4), { title: `Q · cabeça ${h + 1}`, rowLabels: words(c), tcol: '#22D3EE', cell: cs });
        const Kt = mat(ped(E.transpose(hd.K), 4, 5), { title: 'Kᵀ', colLabels: c.words, colCol: j => W.tokColor(j), tcol: '#F59E0B', cell: cs }); Kt.colLab = 1;
        const S = mat(ped(hd.Ss, 5, 5), { title: `S = Q·Kᵀ / √${hd.dk}`, hidden: true, tcol: '#F472B6', cell: cs });
        mulLayout(Q, [Kt], [S]);
        ms = animMatmul(g, Q, Kt, S); break;
      }
      case 'sm': {
        const hd = L.heads[h], T = F ? Math.min(5, c.T) : c.T;
        const A = F ? corta(hd.A, 5, 5) : hd.A, mvState = { masked: false };
        const S = mat(ped(hd.Ss, 5, 5), { title: 'notas S', rowLabels: words(c), colLabels: c.words, colCol: j => W.tokColor(j), tcol: '#F472B6',
          special: (i, j, v) => (j > i && mvState.masked ? { text: '−∞', bg: '#1B1030', fg: '#7C6A9A' } : null) });
        const P = mat(A, { title: F ? 'A' : `A = softmax por linha · cabeça ${h + 1}`, rowLabels: F ? null : words(c), colLabels: c.words, colCol: j => W.tokColor(j), hidden: true, tcol: '#F472B6', range: 1,
          special: (i, j) => (j > i ? { text: '0', bg: '#121a33', fg: '#4A5578' } : null) });
        if (F) eqRow([S, P], ['→']); else eqAuto([S, P], ['→']);
        const sums = (F ? [] : A).map((r, i) => { const s = W.label(`Σ = ${fmt(r.reduce((a, b) => a + b, 0), 2)}`, { size: 0.28, color: '#A7F3D0', mono: true }); s.position.set(P.right() + 1.0, P.at(i, 0)[1], 0.05); s.visible = false; g.add(s); return s; });
        W.fase(0, 'as notas de cada par de palavras'); W.fase(300, 'a máscara tapa o futuro com −∞'); later(300, () => { mvState.masked = true; S.redraw(); });
        const rowMs = Math.max(600, Math.min(900, 3800 / T));
        for (let i = 0; i < T; i++) { const d = 1300 + i * rowMs; W.fase(d, `softmax: “${c.words[i]}” divide 100% entre ${i ? `${i + 1} palavras` : 'uma palavra só'}`); later(d, () => { W.conta(A[i].map((a, j) => [a, j]).filter(x => x[1] <= i).sort((x, y) => y[0] - x[0]).slice(0, 3).map(([a, j]) => `“${c.words[j]}” ${Math.round(100 * a)}%`).join(' · ')); S.hlRow = i; S.redraw(); P.hlRow = i; P.redraw(); }); for (let j = 0; j <= i; j++) fly(g, S.at(i, j), P.at(i, j), '#F472B6', 0.05 + 0.1 * A[i][j], d, 520); later(d + 540, () => { P.shown[i] = P.shown[i].map(() => 1); P.redraw(); if (sums[i]) sums[i].visible = true; }); }
        ms = 1300 + T * rowMs + 700; later(ms, () => { S.hlRow = P.hlRow = -1; S.redraw(); P.redraw(); W.conta(''); });
        break;
      }
      case 'mix': {
        const hd = L.heads[h], T = F ? Math.min(4, c.T) : c.T, cs = fitCell(T + hd.dk, 20);
        const A = mat(ped(hd.A, 4, 4), { title: F ? 'A' : 'A (pesos da atenção)', rowLabels: words(c), colLabels: c.words, colCol: j => W.tokColor(j), range: 1, tcol: '#F472B6', cell: cs, special: (i, j) => (j > i ? { text: '0', bg: '#121a33', fg: '#4A5578' } : null) });
        const Vm = mat(ped(hd.V, 4, 4), { title: 'V', rowLabels: F ? null : words(c), tcol: '#34D399', cell: cs });
        const O = mat(ped(hd.O, 4, 4), { title: `O = A·V · cabeça ${h + 1}`, hidden: true, tcol: '#34D399', cell: cs });
        mulLayout(A, [Vm], [O]);
        const rowMs = Math.max(1000, Math.min(1300, 5200 / T));
        for (let i = 0; i < T; i++) {
          const d = i * rowMs; W.fase(d, `“${c.words[i]}” junta os valores V, cada um com o seu peso`);
          later(d, () => { W.conta(hd.A[i].map((a, j) => [a, j]).filter(x => x[1] <= i && x[0] > 0.005).sort((x, y) => y[0] - x[0]).slice(0, 3).map(([a, j]) => `${Math.round(100 * a)}% de “${c.words[j]}”`).join(' + ')); A.hlRow = i; A.redraw(); O.hlRow = i; O.redraw(); });
          for (let j = 0; j <= i; j++) { const wgt = hd.A[i][j]; if (wgt < 0.01) continue; fly(g, Vm.at(j, (Vm.cols - 1) / 2), O.at(i, (O.cols - 1) / 2), W.tokColor(j), 0.04 + 0.16 * Math.sqrt(wgt), d + j * Math.min(60, 300 / T), 640); }
          later(d + 940, () => { O.shown[i] = O.shown[i].map(() => 1); O.redraw(); });
        }
        ms = T * rowMs + 800; later(ms, () => { A.hlRow = -1; A.redraw(); O.hlRow = -1; O.redraw(); });
        break;
      }
      case 'wo': {
        const dk = L.heads[0].dk, cs = fitCell(L.concat[0].length + L.attnOut[0].length);
        const Cc = mat(ped(L.concat, 3, 4), { title: 'cabeças coladas', rowLabels: words(c), colLabels: L.concat[0].map((_, j) => (j % dk === 0 ? `c${Math.floor(j / dk) + 1}` : '')), colCol: j => W.HEADCOL[Math.floor(j / dk) % W.HEADCOL.length], cell: cs });
        const Wo = mat(ped(W.S.model.blocks[c.l].Wo, 4, 5), { title: 'W_O', tcol: '#FB923C', cell: cs });
        const D = mat(ped(L.attnOut, 3, 5), { title: 'ΔX da atenção = ·W_O + b_O', hidden: true, tcol: '#FB923C', cell: cs });
        mulLayout(Cc, [Wo], [D]); ms = animMatmul(g, Cc, Wo, D); break;
      }
      case 'r1': case 'r2': {
        const a = id === 'r1' ? L.in : L.mid, b = id === 'r1' ? L.attnOut : L.mlpOut, s2 = id === 'r1' ? L.res1 : L.res2, cs = fitCell(3 * a[0].length);
        const A = mat(ped(a, 3, 8), { title: id === 'r1' ? 'X' : 'X\'', rowLabels: words(c), cell: cs }), B = mat(ped(b, 3, 8), { title: id === 'r1' ? 'ΔX atenção' : 'ΔX MLP', tcol: '#FB923C', cell: cs }), C = mat(ped(s2, 3, 8), { title: id === 'r1' ? 'X\'' : 'saída do bloco', hidden: true, cell: cs });
        eqAuto([A, B, C], ['+', '=']); ms = animAdd(g, A, B, C); break;
      }
      case 'w1': {
        const cs = fitCell(L.mlpIn[0].length + Math.min(NEUR, L.pre[0].length));
        const A = mat(ped(L.mlpIn, 3, 4), { title: 'X̂\'', rowLabels: words(c), cell: cs }), Wm = mat(ped(cut(W.S.model.blocks[c.l].W1), 4, 5), { title: 'W₁' + some(L.pre[0].length), tcol: '#A3E635', cell: cs }), Z = mat(ped(cut(L.pre), 3, 5), { title: 'Z = X̂\'·W₁ + b₁', hidden: true, tcol: '#A3E635', cell: cs });
        mulLayout(A, [Wm], [Z]); ms = animMatmul(g, A, Wm, Z, { rowMs: Math.min(1300, 5600 / c.T) }); break;
      }
      case 'gelu': {
        const PRE = ped(cut(L.pre), 3, 4), HID = ped(cut(L.hidden), 3, 4);
        const Z = mat(PRE, { title: F ? 'Z' : 'Z → GELU(Z)' + some(L.pre[0].length), rowLabels: words(c), tcol: '#A3E635', range: W.maxAbs(PRE), cell: fitCell(PRE[0].length, 20) });
        Z.grp.position.set(0, 0, 0);
        // gráfico da GELU ao lado
        const gs = F ? 0.7 : 1.1, gx = F ? Z.w / 2 - 0.7 : Z.w / 2 + 2.2, gy = F ? -0.8 : -1.4, X = z => gx + 3.3 + z * gs, Y = y => gy + y * gs;
        g.add(W.line([[X(-3), Y(0), 0], [X(3), Y(0), 0]], '#3A4670', { op: 0.8 })); g.add(W.line([[X(0), Y(-0.6), 0], [X(0), Y(3), 0]], '#3A4670', { op: 0.8 }));
        const pts = []; for (let z = -3; z <= 3.001; z += 0.1) pts.push([X(z), Y(E.ACT.gelu(z)), 0]); g.add(W.line(pts, '#A3E635', { op: 1 }));
        sym(g, 'GELU(z)', [X(F ? -0.8 : -1.6), Y(F ? 3.4 : 2.6), 0], 0.5, '#A3E635'); sym(g, 'z', [X(3.3), Y(0.3), 0], 0.4, '#AAB4D0');
        const rowMs = Math.max(860, Math.min(1100, 5200 / c.T));
        ms = animMorph(Z, PRE, HID, { rowMs, dur: 800, rangeTo: W.maxAbs(HID), onRow: i => {
          PRE[i].forEach(z => { const zc = Math.max(-3, Math.min(3, z)); const m = new T3.Mesh(SPH, dotMat(z >= 0 ? '#F97316' : '#3B82F6')); m.scale.setScalar(0.08); g.add(m); tween(0, 800, tt => { const kk = W.ease(tt); m.position.set(X(zc), Y(E.ACT.gelu(zc) * kk), 0.05); }, () => later(400, () => g.remove(m))); });
        } });
        break;
      }
      case 'w2': {
        const cs = fitCell(Math.min(NEUR, L.hidden[0].length) + L.mlpOut[0].length);
        const Hm = mat(ped(cut(L.hidden), 3, 4), { title: 'GELU(Z)', rowLabels: words(c), tcol: '#A3E635', cell: cs }), Wm = mat(ped(W.S.model.blocks[c.l].W2.slice(0, F ? undefined : NEUR), 4, 5), { title: 'W₂' + some(L.hidden[0].length), tcol: '#A3E635', cell: cs }), D = mat(ped(L.mlpOut, 3, 5), { title: 'ΔX da MLP = ·W₂ + b₂', hidden: true, tcol: '#FB923C', cell: cs });
        mulLayout(Hm, [Wm], [D]); ms = animMatmul(g, Hm, Wm, D); break;
      }
      case 'logit': {
        const i = c.T - 1, top = best12(c).slice(0, F ? 5 : 12), cs = fitCell(tr.H[i].length + top.length, 20), ws = top.map(j => V[j]);
        const Hr = mat(ped([tr.H[i]], 1, 4), { title: `h de “${c.words[i]}”`, rowLabels: [c.words[i]], cell: cs });
        const Wt = mat(ped(tr.Wout.map(r => top.map(j => r[j])), 4, 5), { title: `Eᵀ · ${top.length} das ${M.nV()} palavras`, cell: cs, dig: 1, tcol: '#E879F9' });
        const Z = mat([top.map(j => tr.logits[i][j])], { title: 'notas z', colLabels: ws, colSize: 0.32, colRot: true, cell: cs, dig: 1, hidden: true, tcol: '#E879F9' }); Z.colLab = 1;
        mulLayout(Hr, [Wt], [Z]);
        ms = animMatmul(g, Hr, Wt, Z, { rowMs: 3600 }); break;
      }
      case 'prob': {
        // só as 12 maiores, em ordem: com as 30 lado a lado nem as notas nem as palavras ficavam legíveis
        const i = c.T - 1, top = best12(c).slice(0, F ? 6 : 12), p = top.map(j => tr.probs[i][j]), n = top.length, bw = F ? 1.25 : 1.15, base = -1.2, Hmax = F ? 2.4 : 4.4;
        const Z = matView(g, [top.map(j => tr.logits[i][j])], { title: `notas z · as ${n} maiores de ${M.nV()}`, cell: bw, dig: 1, tcol: '#E879F9', shape: false }); Z.grp.position.set(0, base + Hmax + (F ? 2.5 : 3.1), 0);
        sym(g, '↓ softmax', [0, base + Hmax + (F ? 1.45 : 1.9), 0.05], 0.6, '#F472B6');
        W.fase(0, 'cada nota desce e vira uma chance'); W.fase(n * 80 + 700, 'as barras crescem até a chance; juntas, todas somam 100%');
        top.forEach((w, j) => {
          const x = (j - (n - 1) / 2) * bw, b = W.box([x, base, 0], [bw * 0.8, 0.02, 0.3], j === 0 ? '#F472B6' : '#60A5FA', { glow: j === 0 ? 0.6 : 0.25, tip: `${V[w]}: ${fmt(100 * p[j], 1)}%` });
          g.add(b); const l = W.label(V[w], { size: F ? 0.52 : 0.42, color: j === 0 ? '#F9A8D4' : '#A5B4D6', mono: true }); l.position.set(x, base - 0.3, 0.1); l.material.rotation = Math.PI / 2; l.center.set(1, 0.5); g.add(l);
          fly(g, Z.at(0, j), [x, base + 0.1, 0], j === 0 ? '#F472B6' : '#93C5FD', 0.05 + 0.1 * Math.sqrt(p[j]), j * 80, 700);
          tween(j * 80 + 700, 700, t => { const hh = Math.max(0.02, Hmax * p[j] * W.ease(t)); b.scale.y = hh; b.position.y = base + hh / 2; });
          const pc = W.label(p[j] < 0.005 ? '<1%' : `${Math.round(100 * p[j])}%`, { size: j === 0 ? 0.6 : F ? 0.48 : 0.34, color: j === 0 ? '#F9A8D4' : '#8A94B8', mono: true }); pc.position.set(x, base + Hmax * p[j] + 0.4, 0.1); pc.visible = false; g.add(pc); later(j * 80 + 1400, () => { pc.visible = true; });
        });
        // o rótulo girado não entra na medida da cena; esta peça invisível reserva o lugar dele
        const pad = new T3.Mesh(SPH, new T3.MeshBasicMaterial({ visible: false })); pad.scale.setScalar(0.01); pad.position.set(0, base - 0.5 - 0.27 * Math.max(...top.map(w => V[w].length)), 0); g.add(pad);
        ms = n * 80 + 1500;
        break;
      }
    }
    aviso(O_.falta); return ms;
  }

  /* ================= visão geral 2D: a frase atravessando as camadas ================= */
  // Cada camada é um cartão com os seus pesos reais (mapa de cores: laranja +, azul −). A frase (uma faixa com as
  // palavras) anda da esquerda para a direita; ao passar por um cartão ele acende, e a matriz embaixo se transforma
  // nos números reais da frase depois daquela camada.
  const hex2 = (c, a) => c + Math.round(a * 255).toString(16).padStart(2, '0');
  function cardTexture(title, sub, mats, col, baixo) { // baixo: celular em pé, cartão mais baixo com o nome maior e sem o subtítulo
    const Wp = 360, Hp = baixo ? 290 : 460, { cv, g } = W.papel(); cv.width = Wp; cv.height = Hp;
    g.fillStyle = '#0B1124'; g.beginPath(); g.roundRect(4, 4, Wp - 8, Hp - 8, 26); g.fill();
    g.fillStyle = hex2(col, 0.13); g.fill(); g.strokeStyle = col; g.lineWidth = 4; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#FFFFFF'; let ft = baixo ? 66 : 44; g.font = `${ft}px ${SERIF}`; while (baixo && g.measureText(title).width > Wp - 36) g.font = `${--ft}px ${SERIF}`; g.fillText(title, Wp / 2, 52);
    let fs = 31; g.font = `${fs}px Inter,system-ui,sans-serif`; while (fs > 13 && g.measureText(sub).width > Wp - 34) { fs--; g.font = `${fs}px Inter,system-ui,sans-serif`; }
    g.fillStyle = '#C9D3F5'; if (!baixo) g.fillText(sub, Wp / 2, 100);
    const x0 = 22, x1 = Wp - 22, y0 = baixo ? 64 : 132, y1 = Hp - 30, gap = 14, totC = mats.reduce((a, m) => a + m.M[0].length, 0), maxR = Math.max(...mats.map(m => m.M.length));
    const cell = Math.min((x1 - x0 - gap * (mats.length - 1)) / totC, (y1 - y0 - 30) / maxR, 26);
    let x = (Wp - (cell * totC + gap * (mats.length - 1))) / 2;
    mats.forEach(m => {
      const R = m.M.length, Cn = m.M[0].length, range = W.maxAbs(m.M), top = y0 + 30 + ((y1 - y0 - 30) - R * cell) / 2;
      g.fillStyle = col; g.font = `italic ${baixo ? 34 : 24}px ${SERIF}`; g.fillText(m.label, x + Cn * cell / 2, top - 16);
      m.M.forEach((r, i) => r.forEach((v, j) => { g.fillStyle = css(W.valColor(v, range)); g.fillRect(x + j * cell + 0.5, top + i * cell + 0.5, cell - 1, cell - 1); }));
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2; const b = Math.min(7, cell * 0.6);
      [[x - 3, 1], [x + Cn * cell + 3, -1]].forEach(([bx, d]) => { g.beginPath(); g.moveTo(bx + d * b, top - 2); g.lineTo(bx, top - 2); g.lineTo(bx, top + R * cell + 2); g.lineTo(bx + d * b, top + R * cell + 2); g.stroke(); });
      x += Cn * cell + gap;
    });
    const tex = new T3.CanvasTexture(cv); tex.colorSpace = T3.SRGBColorSpace; tex.anisotropy = 8; return tex;
  }
  function stripTexture(ws) {
    const { cv, g } = W.papel(), fs = 40; g.font = `600 ${fs}px "JetBrains Mono",monospace`;
    const wsW = ws.map(w => g.measureText(w).width + 34), Wp = Math.ceil(wsW.reduce((a, b) => a + b + 10, 0) + 30), Hp = 76;
    cv.width = Wp; cv.height = Hp; g.font = `600 ${fs}px "JetBrains Mono",monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#0B1124'; g.strokeStyle = '#FDE68A'; g.lineWidth = 3; g.beginPath(); g.roundRect(2, 2, Wp - 4, Hp - 4, 34); g.fill(); g.stroke();
    let x = 20; ws.forEach((w, i) => { const c = W.tokColor(i); g.fillStyle = hex2(c, 0.22); g.beginPath(); g.roundRect(x, 12, wsW[i], Hp - 24, 22); g.fill(); g.fillStyle = c; g.fillText(w, x + wsW[i] / 2, Hp / 2 + 2); x += wsW[i] + 10; });
    const tex = new T3.CanvasTexture(cv); tex.colorSpace = T3.SRGBColorSpace; return { tex, aspect: Wp / Hp };
  }
  let hook = null;
  const stop = () => { if (hook) W.frameHooks.delete(hook); hook = null; };
  let pileGeom = null, builtPer = 0;
  function pickPer(G) {
    const fr = freeRects(), mh = G.T * G.cs + 2.6, narrow = (innerWidth || 1280) <= 760; let bestS = -1, per = G.N;
    for (let p = narrow ? 2 : 3; p <= G.N; p++) {
      const rows = Math.ceil(G.N / p), w = p * G.cw + (p - 1) * G.gap + 2 * (narrow ? G.side : 1.9), h = rows * (G.chh + G.rowGap) + 2.2 + mh;
      const sc = Math.max(...fr.map(q => Math.min((q.r - q.l) / w, (q.b - q.t) / h)));
      if (sc > bestS * 1.02) { bestS = sc; per = p; }
    }
    return per;
  }
  function buildPile(g, c, fresh) {
    const m = W.S.model, tr = c.tr, B = m.blocks, Lc = B.length, F = !!W.narrowPortrait, cw = 3.4, chh = cw * (F ? 290 : 460) / 360, gap = F ? 0.7 : 1.05;
    const go = (k, l) => () => { if (l != null) W.H.D.ctx.l = l; W.H.stepTo(k); };
    const items = [
      { title: 'Embedding', sub: 'tabela E + posição', mats: [{ M: m.E.slice(1, 9), label: 'E' }], col: '#A78BFA', go: go(K.emb) },
      ...B.flatMap((blk, l) => [
        { title: 'Atenção', sub: `bloco ${l + 1} · cabeça 1`, mats: [['Wq', 'W_Q'], ['Wk', 'W_K'], ['Wv', 'W_V']].map(([n, lb]) => ({ M: blk.heads[0][n], label: lb })), col: '#22D3EE', go: go(K.qkv, l) },
        { title: 'Perceptron', sub: `bloco ${l + 1} · MLP`, mats: [{ M: blk.W1.map(r => r.slice(0, 24)), label: 'W₁' }], col: '#A3E635', go: go(K.w1, l) }]),
      { title: 'Desembedding', sub: `Eᵀ → ${M.nV()} notas`, mats: [{ M: E.transpose(m.E).map(r => r.slice(1, 9)), label: 'Eᵀ' }], col: '#E879F9', go: go(K.logit), far: true },
    ];
    const N = items.length, xs = [], ys = [], glows = [], hov = items.map(() => 0), rowGap = F ? 1.15 : 2.0;
    const T = F ? 1 : c.T, d = tr.X[0].length, cs = Math.min(1.0, 10 / d);
    // Tela larga: uma fileira só. Tela estreita (celular): os cartões quebram em linhas, quantas couberem melhor no espaço livre.
    builtNarrow = (innerWidth || 1280) <= 760;
    const st = stripTexture(c.words), sh = 0.62;
    // quantos cartões por linha: o que deixa tudo maior no espaço livre (conta a faixa da frase, que sai pelos lados)
    pileGeom = { N, T, cs, cw, chh, gap, rowGap, side: 1.9 + st.aspect * sh / 2 };
    const per = pickPer(pileGeom);
    builtPer = per;
    const one = per >= N;
    // posições: uma fileira, ou várias em zigue-zague (as linhas ímpares andam da direita para a esquerda, como uma serpentina)
    let x = 0;
    items.forEach((it, n) => {
      const row = Math.floor(n / per), col = n % per;
      if (one) { if (it.far) x += 1.7; xs.push(x); x += cw + gap; } else xs.push((row % 2 ? per - 1 - col : col) * (cw + gap));
      ys.push(-row * (chh + rowGap));
    });
    items.forEach((it, n) => {
      const x0 = xs[n], y = ys[n];
      const glow = new T3.Mesh(new T3.PlaneGeometry(cw + 0.45, chh + 0.45), new T3.MeshBasicMaterial({ color: it.col, transparent: true, opacity: 0, depthWrite: false }));
      glow.position.set(x0, y, -0.05); g.add(glow); glows.push(glow);
      const card = new T3.Mesh(new T3.PlaneGeometry(cw, chh), new T3.MeshBasicMaterial({ map: cardTexture(it.title, it.sub, it.mats, it.col, F), transparent: true, depthWrite: false }));
      card.position.set(x0, y, 0); g.add(card);
      card.userData = { tip: `${it.title}: clique para ver a conta animada`, onClick: it.go, hover: () => { hov[n] = 1; }, unhover: () => { hov[n] = 0; } };
      W.pickables.push(card);
      if (fresh) pop(card, true, n * 120);
      if (n < N - 1 && !(one && items[n + 1].far) && ys[n + 1] === y) { // seta até o próximo cartão da mesma linha
        const dir = Math.sign(xs[n + 1] - x0), a2 = x0 + dir * (cw / 2 + 0.12), b2 = x0 + dir * (cw / 2 + gap - 0.12);
        g.add(W.line([[a2, y, 0], [b2, y, 0]], '#8A94B8', { op: 0.9 })); g.add(W.line([[b2 - dir * 0.22, y + 0.16, 0], [b2, y, 0], [b2 - dir * 0.22, y - 0.16, 0]], '#8A94B8', { op: 0.9 }));
      }
    });
    let topLab = null;
    const gx0 = Math.min(...xs) - cw / 2, gx1 = Math.max(...xs) + cw / 2, mx = (gx0 + gx1) / 2;
    if (one) {
      // "..." antes do desembedding: modelos de verdade têm muito mais blocos
      for (let dd = 0; dd < 3; dd++) g.add(W.sphere([xs[N - 2] + cw / 2 + 0.75 + dd * 0.42, 0, 0], 0.08, '#FFFFFF', { glow: 1 }));
      // chave sobre os blocos repetidos
      const xa = xs[1] - cw / 2, xb = xs[2 * Lc] + cw / 2, yb = chh / 2 + 0.45, mid = (xa + xb) / 2;
      g.add(W.line([[xa, yb, 0], [xa, yb + 0.3, 0], [mid - 0.3, yb + 0.3, 0], [mid, yb + 0.62, 0], [mid + 0.3, yb + 0.3, 0], [xb, yb + 0.3, 0], [xb, yb, 0]], '#FFFFFF', { op: 0.9 }));
      sym(g, 'Muitas repetições', [mid, yb + 2.25, 0], 1.0); sym(g, `×${Lc} aqui  ·  ×96 no GPT-3`, [mid, yb + 1.3, 0], 0.8, '#AAB4D0');
    } else {
      topLab = sym(g, F ? `os blocos se repetem: ×${Lc} aqui, ×96 no GPT-3` : `Atenção + Perceptron se repetem: ×${Lc} aqui, ×96 no GPT-3`, [mx, chh / 2 + 0.7, 0], F ? 0.7 : 0.42, '#AAB4D0');
    }

    // trilho e faixa da frase: passa por baixo de cada cartão, na ordem
    const drop = chh / 2 + (F ? 0.55 : 0.85), stops = xs.map((xc, n) => [xc, ys[n] - drop]);
    // o caminho: entra pela esquerda, para embaixo de cada cartão e, na troca de linha, desce por fora da borda (sem cruzar cartões)
    const dirOf = n => (n < N - 1 && ys[n + 1] === ys[n] ? Math.sign(xs[n + 1] - xs[n]) : n > 0 && ys[n - 1] === ys[n] ? Math.sign(xs[n] - xs[n - 1]) : 1);
    const pStart = [stops[0][0] - dirOf(0) * (cw / 2 + 1.9), stops[0][1]], pEnd = [stops[N - 1][0] + dirOf(N - 1) * (cw / 2 + 1.9), stops[N - 1][1]];
    const path = [{ p: pStart }];
    stops.forEach((q, n) => {
      path.push({ p: q, stop: n });
      if (n < N - 1 && ys[n + 1] !== ys[n]) { const ex = q[0] + dirOf(n) * (cw / 2 + 0.9); path.push({ p: [ex, q[1]] }, { p: [ex, stops[n + 1][1]] }); }
    });
    path.push({ p: pEnd });
    g.add(W.line(path.map(({ p: [px, py] }) => [px, py, -0.02]), '#3A4670', { op: 0.9 }));
    const yT = Math.min(...stops.map(q => q[1]));
    const strip = new T3.Mesh(new T3.PlaneGeometry(st.aspect * sh, sh), new T3.MeshBasicMaterial({ map: st.tex, transparent: true, depthWrite: false }));
    strip.position.set(pStart[0], pStart[1], 0.05); g.add(strip);

    // a matriz da frase, embaixo e no centro: os números reais depois de cada camada
    const ult = X => (F ? [X[c.T - 1].slice(0, 8)] : X); // no celular em pé, só a linha da última palavra
    const stagesM = [null, tr.X, ...tr.layers.flatMap(Ly => [Ly.res1, Ly.out]), tr.H].map(X => X && ult(X));
    const range = Math.max(...stagesM.slice(1).map(W.maxAbs)), zeros = ult(tr.X).map(r => r.map(() => 0));
    const capY = yT - 1.25;
    const mv = matView(g, zeros, { rowLabels: F ? [c.words[c.T - 1]] : c.words, shape: !F, hidden: true, range, cell: cs, dig: d > 8 ? 1 : 2 });
    mv.grp.position.set(mx, capY - 0.8 - mv.h / 2, 0);
    const p = tr.probs[c.T - 1], best = p.indexOf(Math.max(...p));
    const caps = ['a frase entrando: por enquanto são só palavras', 'X: depois do Embedding (+ posição)',
      ...tr.layers.flatMap((_, l) => [`depois da Atenção do bloco ${l + 1}`, `depois do Perceptron do bloco ${l + 1}`]), 'h: depois da norm final (a última linha vira as notas)']
      .map(t => { const sp = serif(t, 0.85, '#E2E8F0'); sp.position.set(mx, capY - 0.1, 0); sp.visible = false; g.add(sp); return sp; });
    const pred = W.label(`→ próxima palavra: “${V[best]}” · ${Math.round(p[best] * 100)}%`, { size: 0.7, color: '#F9A8D4' });
    pred.position.set(mv.right() + 0.35 + pred.scale.x / 2, mv.at(T - 1, 0)[1], 0.05); pred.visible = false; g.add(pred);
    if (!one) {
      // em várias linhas (celular): legendas e a previsão não podem ser mais largas que os cartões, senão encolhem tudo
      const maxW = gx1 - gx0 + 0.6, fit = sp => { if (sp.scale.x > maxW) { const k = maxW / sp.scale.x; sp.scale.set(sp.scale.x * k, sp.scale.y * k, 1); } };
      caps.forEach(fit); fit(pred); if (topLab) fit(topLab);
      pred.position.set(mx, mv.grp.position.y - mv.h / 2 - 0.75, 0.05);
    }
    const link = W.line([[0, 0, 0], [0, 1, 0]], '#FDE68A', { op: 0.35 }); g.add(link); link.visible = one; // em várias linhas, a linha até a matriz cruzaria os cartões
    const lp = link.geometry.attributes.position;

    // linha do tempo: anda até um cartão, para, a matriz se transforma, segue
    const TRV = 950, PAU = 1500, END = 2600, segs = [], unit = cw + gap; let s0 = 0;
    for (let n = 1; n < path.length; n++) {
      const a = path[n - 1].p, b = path[n].p, dist = Math.hypot(b[0] - a[0], b[1] - a[1]);
      segs.push({ a, b, dur: Math.max(320, TRV * Math.min(1.4, dist / unit)), s: s0 });
      if (path[n].stop != null) { s0 = path[n].stop + 1; segs.push({ a: b, b, dur: PAU, s: s0 }); }
    }
    segs.push({ a: pEnd, b: pEnd, dur: END, s: N });
    const total = segs.reduce((a, q) => a + q.dur, 0);
    let clock = 0, lastNow = 0, cur = -1, morph = null;
    const setStage = (sIdx, now) => {
      cur = sIdx; caps.forEach((sp, n) => { sp.visible = n === sIdx; }); pred.visible = sIdx === N; mv.hlRow = sIdx === N ? T - 1 : -1;
      if (sIdx === 0) { morph = null; mv.vals = zeros.map(r => r.slice()); mv.shown = zeros.map(r => r.map(() => 0)); mv.redraw(); return; }
      morph = { from: mv.vals.map(r => r.slice()), to: stagesM[sIdx], t0: now }; mv.shown = zeros.map(r => r.map(() => 1));
    };
    hook = now => {
      clock += lastNow ? Math.min(100, now - lastNow) * W.S.speed : 0; lastNow = now;
      let e = clock % total, q = segs[0]; for (const sg of segs) { if (e < sg.dur) { q = sg; break; } e -= sg.dur; }
      const k = q.a === q.b ? 1 : W.ease(Math.min(1, e / q.dur)), xx = q.a[0] + (q.b[0] - q.a[0]) * k, yy = q.a[1] + (q.b[1] - q.a[1]) * k;
      strip.position.x = xx; strip.position.y = yy;
      if (q.s !== cur) setStage(q.s, clock);
      if (morph) { const mk = W.ease(Math.min(1, (clock - morph.t0) / 700)); mv.vals = morph.from.map((r, i) => r.map((v, j) => v + (morph.to[i][j] - v) * mk)); mv.redraw(); if (mk >= 1) morph = null; }
      glows.forEach((gl, n) => { const near = Math.max(0, 1 - Math.hypot(xx - stops[n][0], yy - stops[n][1]) / (cw * 0.6)); gl.material.opacity = Math.max(0.28 * hov[n], 0.5 * near); });
      lp.setXYZ(0, xx, yy - sh / 2 - 0.05, 0); lp.setXYZ(1, mx, capY + 0.4, 0); lp.needsUpdate = true; link.geometry.computeBoundingSphere();
    };
    W.frameHooks.add(hook);
  }

  // as mesmas matrizes animadas servem às Camadas dos outros modelos
  W.CAM = { matView, fina, corta, aviso, serif, sym, later, tween, fly, animMatmul, animAdd, animMorph, arruma, freeAspect, flatView, measure, refit, nova: () => { gen++; }, esquece: () => { gen++; lastBox = null; } };

  // os capítulos em fila, um por bloco, para ligar Camadas, Mapa e Espaço (lugar.js)
  W.CAPS = L => { const F = []; CH.forEach((c, k) => { if (!c.blk && !c.fin && k) F.push({ id: c.id, nome: c.name, k, l: 0, reg: 'Entrada' }); }); for (let l = 0; l < L; l++) CH.forEach((c, k) => { if (c.blk) F.push({ id: `b${l + 1}-${c.id}`, nome: c.name, k, l, reg: `Bloco ${l + 1}` }); }); CH.forEach((c, k) => { if (c.fin) F.push({ id: c.id, nome: c.name, k, l: 0, reg: 'Saída' }); }); return F; };

  /* ================= a cena ================= */
  W.dive('camadas', {
    title: c => (CH[c.k].blk ? `Bloco ${c.l + 1} · ${CH[c.k].name}` : CH[c.k].name), color: '#E2E8F0', flat: true, selfFrame: true, grid: false, fitted: true,
    heads: c => ['qkv', 'sc', 'sm', 'mix'].includes(CH[c.k].id), layers: c => !!CH[c.k].blk, fixedLabels: true,
    faq: c => ({ qkv: 'qkv', sc: 'sqrt', sm: 'mask', mix: 'qkv', wo: 'heads', r1: 'residual', r2: 'residual' })[CH[c.k].id] || null,
    // sempre em 2D: o enquadramento é calculado depois que o texto da etapa já está na tela
    view: () => flatView(),
    beforeRender: () => { stop(); gen++; },
    leave: () => { stop(); gen++; lastBox = null; aviso(false); },
    chips(ch) { if (!saidas) return; const s = document.createElement('span'); s.className = 'sep'; saidas.forEach(([n, cor], i) => { const b = document.createElement('button'); b.className = 'chip stage' + (i === qual ? ' on' : ''); b.style.setProperty('--c', cor); b.textContent = n; b.onclick = () => { qual = i; W.H.rerender(); }; ch.append(b); }); ch.append(s); },
    onExplain: () => refit(400),
    rail(c) {
      const k = c.k, it = j => `<button data-k="${j}" class="ri${j === k ? ' on' : j < k ? ' done' : ''}"><i></i><span>${j === k ? '<em>você está aqui</em>' : ''}<b>${W.indiceHtml(CH[j].name)}</b>${j === k ? `<small>${W.indiceHtml(CH[j].sub)}</small>` : ''}</span></button>`;
      let h = '<div class="rk">A CONTA, CAMADA POR CAMADA</div>' + it(0) + it(1) + it(2);
      h += `<div class="rblock${CH[k].blk ? ' on' : ''}"><div class="rbl">Bloco ${c.l + 1} de ${c.tr.layers.length} · cabeça ${c.h + 1}</div>` + CH.map((ch, j) => (ch.blk ? it(j) : '')).join('') + '</div>';
      h += it(K.logit) + it(K.prob);
      return h;
    },
    steps: CH.map(ch => ({ nome: ch.name, reg: ch.blk ? 'Dentro do bloco' : '', txt: STEPS[ch.id].txt, tex: STEPS[ch.id].tex, ana: STEPS[ch.id].ana })),
    build(g, k, fresh, c) {
      stop(); gen++; saidas = null; aviso(false);
      let ms = 0;
      if (k === 0) buildPile(g, c, fresh);
      else ms = build(g, k, c);
      if (W.H.D) W.H.D.animMs = ms;
      measure(g);
    },
    afterRender() {
      const D = W.H.D; if (!D) return;
      // no celular o texto aparece depois de montar a pilha e rouba altura: se outra arrumação couber maior, refaz
      if (D.k === 0 && builtNarrow && pileGeom && builtPer) { if (pickPer(pileGeom) === builtPer) D.repiled = false; else if (!D.repiled) { D.repiled = true; builtPer = 0; W.H.rerender(); return; } }
      if (D.entered) W.fly(flatView(), 800);
      D.entered = true;
    },
  });
})();
