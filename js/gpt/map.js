/* Transformer 3D — o MAPA: o forward inteiro como um terreno de estações.
   Clique no rótulo "entrar" de uma estação para abrir a cena 3D daquela etapa. */
(function () {
  'use strict';
  const { E, M, T3 } = W, V = M.VOCAB, COL = W.COL, $ = W.$, fmt = W.fmt, label = W.label;
  const DARK = W.DARK, valColor = W.valColor, BOX = new T3.BoxGeometry(0.62, 0.62, 0.62), BALL = new T3.SphereGeometry(0.12, 10, 8);
  const FLAGS = W.FLAGS;
  const S = { cur: -1, stations: [], playing: false, sel: null, zoom: 1, get speed() { return W.S.speed; }, get model() { return W.S.model; }, get text() { return W.S.text; }, set text(v) { W.S.text = v; } };
  /* ============ construção das estações a partir do forward ============ */
  const DX = 8, SY = 0.82; let TZ = 1.05;
  let T = 3;
  const tz = i => (i - (T - 1) / 2) * TZ;
  const maxAbs = Mx => Math.max(1e-9, ...Mx.flat().filter(Number.isFinite).map(Math.abs));

  function newStation(def) {
    const st = Object.assign({ group: new T3.Group(), cubes: [], cells: {}, flows: [], labels: [], extras: [], top: 4 }, def);
    st.group.position.x = st.x; W.root.add(st.group); return st;
  }
  function addCube(st, key, pos, value, range, info, o = {}) {
    const mat = W.chanfro(new T3.MeshStandardMaterial({ color: o.color || valColor(value, range), roughness: 0.42, metalness: 0.05, transparent: true }));
    mat.emissive = mat.color.clone().multiplyScalar(0.28);
    const m = new T3.Mesh(o.geo || BOX, mat); m.position.set(...pos); if (o.scale) m.scale.set(...o.scale);
    if (o.num && W.S.num) { m.scale.set(1, 1, 1.9); const f = new T3.Mesh(FACE, new T3.MeshBasicMaterial({ map: numTex(value), transparent: true, depthWrite: false })); f.rotation.y = -Math.PI / 2; f.position.set(-0.315, 0, 0); f.raycast = () => {}; m.add(f); }
    m.userData = { st, key, value, info, base: m.scale.clone(), pos: m.position.clone() };
    st.group.add(m); st.cubes.push(m); st.cells[key] = m;
    m.userData.tip = () => tipOf(st, key, m.userData.value); m.userData.onClick = () => selectCell(m); W.pickables.push(m);
    return m;
  }
  // número desenhado numa textura, colado na face do bloco que olha para a câmera
  const FACE = new T3.PlaneGeometry(0.6, 0.6), numCache = new Map();
  function numTex(v) {
    const k = fmt(v, 2); if (numCache.has(k)) return numCache.get(k);
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const g = cv.getContext('2d');
    g.font = '700 74px "JetBrains Mono",monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 10; g.strokeStyle = 'rgba(5,8,20,.85)'; g.strokeText(k, 128, 68); g.fillStyle = '#FFFFFF'; g.fillText(k, 128, 68);
    const t = new T3.CanvasTexture(cv); t.colorSpace = T3.SRGBColorSpace; t.anisotropy = 4; numCache.set(k, t); return t;
  }
  function slab(st, name, Mx, info, o = {}) { // Mx: T×D ; tokens no eixo z, dimensões no eixo y
    const range = o.range || maxAbs(Mx), y0 = o.y0 || 0;
    const wr = o.wrap && Mx[0].length > o.wrap ? o.wrap : 0, nc = wr ? Math.ceil(Mx[0].length / wr) : 1, dx = W.S.num ? 1.25 : 0.72;
    Mx.forEach((row, i) => row.forEach((v, j) => addCube(st, `${name}:${i}:${j}`, [(o.x || 0) + (wr ? (Math.floor(j / wr) - (nc - 1) / 2) * dx : 0), y0 + (wr ? j % wr : j) * SY, tz(i) + (o.z || 0)], v, range, () => info(i, j), { num: true })));
    return y0 + ((wr || Mx[0].length) - 1) * SY;
  }
  function board(st, y0, y1, color, o = {}) { // placa translúcida atrás da coluna, identidade da etapa
    const zr = (T - 1) / 2 * TZ + 0.6, g = new T3.PlaneGeometry(2 * zr, y1 - y0 + 1.1);
    const m = new T3.Mesh(g, new T3.MeshBasicMaterial({ color, transparent: true, opacity: 0.1, side: T3.DoubleSide, depthWrite: false }));
    m.rotation.y = Math.PI / 2; m.position.set((o.x || 0) + 0.42, (y0 + y1) / 2, o.z || 0); st.group.add(m); st.extras.push(m);
    const fr = new T3.LineSegments(new T3.EdgesGeometry(g), new T3.LineBasicMaterial({ color, transparent: true, opacity: 0.55 })); fr.rotation.y = Math.PI / 2; fr.position.copy(m.position); st.group.add(fr); st.extras.push(fr);
  }
  function platform(st, w, color) {
    st.half = w / 2;
    const zr = (T - 1) / 2 * TZ + 1.2, m = W.placa(w, 0.08, 2 * zr, color, { sombra: 0.35, fundo: zr - 0.9 }); m.position.set(0, -1.05, 0); st.group.add(m); st.extras.push(m);
  }
  function title(st, text, sub, color, y) {
    const a = label(`${st.index + 1}. ${text}`, { size: 0.62, color }); a.userData.pri = 2; a.position.set(0, y + 2.3, 0); st.titleY = y + 2.3; st.group.add(a); st.labels.push(a);
    if (sub) { const b = label(sub, { size: 0.36, color: '#8A94B8', mono: true }); b.userData.pri = 1; b.position.set(0, y + 1.68, 0); st.group.add(b); st.labels.push(b); }
  }
  function tokenLabels(st, words, y = -0.75, x = 0) { words.forEach((w, i) => { const l = label(w, { size: 0.36, color: '#C9D3F5', mono: true }); l.position.set(x - 0.2, y, tz(i)); st.group.add(l); st.labels.push(l); }); }
  const HEADCOL = W.HEADCOL = ['#38BDF8', '#F472B6', '#A3E635', '#FBBF24', '#C084FC', '#2DD4BF', '#FB7185', '#818CF8'];
  function lanePad(st, w, z0, h) { // piso de uma pista (uma cabeça)
    const lw = T * TZ + 1.2, m = W.placa(w, 0.08, lw, HEADCOL[h % HEADCOL.length], { sombra: Math.max(0.35, w / 2 - 1.1), fundo: lw / 2 - 0.7 }); m.position.set(0, -1.05, z0); st.group.add(m); st.extras.push(m);
  }
  const flow = (st, fromSt, fromKey, toKey, w = 1) => st.flows.push({ from: fromSt, fk: fromKey, tk: toKey, w });

  // rótulos das estações vizinhas só atrapalham quem está olhando uma: ficam só na visão geral
  function build() {
    W.clear(W.root); S.stations = []; S.sel = null; REGL = []; S.floors = [];
    const toks = M.encode(S.text).slice(-M.CFG.T); if (!toks.length) return;
    const ids = toks.map(t => t.id), words = toks.map(t => t.word); T = ids.length; TZ = W.S.num ? 1.6 : 1.05;
    const tr = E.forward(S.model, ids, FLAGS); S.tr = tr; S.words = words;
    const CF = S.model.cfg, D = CF.d, H = CF.H, DH = CF.dh, FF = CF.dff, rg = n => [...Array(n).keys()];
    const laneW = T * TZ + 1.7, laneZ = h => (h - (H - 1) / 2) * laneW; S.spanZ = Math.max(H * laneW, (T - 1) * TZ + 5); S.laneZ = laneZ; S.H = H;
    let x = 0; const ST = S.stations;
    const add = (def, w = DX) => { const st = newStation(Object.assign({ x, index: ST.length }, def)); ST.push(st); x += w; return st; };
    const dl = j => `d${j}`, wd = i => `“${words[i]}”`;

    // 1. Texto
    const s0 = add({ name: 'Texto', color: COL.text, text: `A frase é cortada em tokens (aqui, palavras) e cada token vira um número: seu ID no vocabulário de ${S.model.cfg.V} palavras. Palavras fora do vocabulário viram <unk> (ID 0).`, formula: `"${S.text.trim()}" → [${ids.join(', ')}]`, dims: `${T} IDs`, lab: 'tokens' });
    words.forEach((w, i) => { const unk = !toks[i].known; const l = label(w, { size: T > 4 ? 0.4 : 0.62, mono: true, color: unk ? '#FCA5A5' : '#EAF0FF', bg: unk ? '#4C1D24DD' : '#18213FCC' }); l.position.set(0, 1.2, tz(i)); s0.group.add(l); s0.labels.push(l); const n = label(unk ? 'ID 0 · <unk>' : `ID ${ids[i]}`, { size: 0.34, mono: true, color: unk ? '#FCA5A5' : '#8A94B8' }); n.position.set(0, 0.45, tz(i)); s0.group.add(n); s0.labels.push(n);
      addCube(s0, `id:${i}:0`, [0, -0.2, tz(i)], ids[i], S.model.cfg.V, () => `Token ${wd(i)} → ID ${ids[i]}. Um ID é só um endereço: não carrega significado.`, { color: new T3.Color('#334155'), scale: [0.5, 0.5, 0.5] }); });
    platform(s0, 3, COL.text); title(s0, 'Texto → tokens', `${T} tokens`, COL.text, 1.8);

    // 2. Vocabulário (matriz E)
    const Em = S.model.E, er = maxAbs(Em), nV = Em.length, vis = W.vis(), pouco = vis.length < nV, vz = k => (vis.indexOf(k) - (vis.length - 1) / 2) * 0.62;
    const s1 = add({ name: 'Tabela de embeddings', color: COL.param, text: `A matriz E tem uma linha de ${D} números para cada palavra do vocabulário. Esses números são parâmetros aprendidos no treino.${pouco ? ` São linhas demais para desenhar: aqui estão ${vis.length} delas, com as da frase acesas.` : ''}`, formula: `E: ${nV}×${D}`, dims: `${nV}×${D}`, lab: 'embeddings', wide: true });
    vis.forEach(k => Em[k].forEach((v, j) => { const used = ids.includes(k); addCube(s1, `E:${k}:${j}`, [0, j * SY, vz(k)], v, er, () => `E[${k} “${V[k]}”][d${j}] = ${fmt(v, 3)}  (parâmetro treinável)`, { scale: [0.85, 0.85, 0.85] }).userData.dim = !used; }));
    V.forEach((w, k) => { if (!ids.includes(k)) return; const l = label(w, { size: 0.3, mono: true, color: '#EAF0FF' }); l.position.set(-0.2, -0.7, vz(k)); s1.group.add(l); s1.labels.push(l); });
    platform(s1, 3, COL.param); title(s1, 'Vocabulário: matriz E', pouco ? `${vis.length} das ${nV} palavras × ${D} dimensões` : `${nV} palavras × ${D} dimensões`, COL.param, (D - 1) * SY);

    // 3. Busca do embedding
    const s2 = add({ name: 'Embedding', color: COL.act, text: `Cada ID seleciona a sua linha de E. A partir daqui cada token é um vetor de ${D} números, uma coluna de cubos.`, formula: 'X₀[i] = E[id_i]', dims: `${T}×${D}`, lab: 'embeddings' });
    let top = slab(s2, 'X0', tr.X0, (i, j) => `X₀[${wd(i)}][d${j}] = E[${ids[i]}][${j}] = ${fmt(tr.X0[i][j], 3)}`);
    tr.X0.forEach((r, i) => r.forEach((_, j) => flow(s2, s1, `E:${ids[i]}:${j}`, `X0:${i}:${j}`)));
    board(s2, 0, top, COL.act); platform(s2, 3, COL.act); title(s2, 'Embeddings X₀', `${T}×${D}`, COL.act, top); tokenLabels(s2, words);

    // 4. Posição
    const s3 = add({ name: 'Posição', color: COL.pos, text: 'Um vetor que depende só da posição (0, 1, 2…). Sem ele, a atenção não saberia a ordem das palavras.', formula: 'P[pos]', dims: `${T}×${D}`, lab: 'posicao' });
    top = slab(s3, 'P', tr.P, (i, j) => `P[posição ${i}][d${j}] = ${fmt(tr.P[i][j], 3)}  (parâmetro treinável)`);
    board(s3, 0, top, COL.pos); platform(s3, 3, COL.pos); title(s3, 'Posição P', `${T}×${D}`, COL.pos, top);

    // 5. Soma
    const s4 = add({ name: 'Entrada X', color: COL.act, text: 'Embedding e posição são somados, coordenada por coordenada. Esta é a entrada do primeiro bloco.', formula: 'X = X₀ + P', dims: `${T}×${D}`, lab: 'posicao' });
    top = slab(s4, 'X', tr.X, (i, j) => `X[${wd(i)}][d${j}] = X₀ + P = ${fmt(tr.X0[i][j], 3)} + ${fmt(tr.P[i][j], 3)} = ${fmt(tr.X[i][j], 3)}`);
    tr.X.forEach((r, i) => r.forEach((_, j) => { flow(s4, s2, `X0:${i}:${j}`, `X:${i}:${j}`); flow(s4, s3, `P:${i}:${j}`, `X:${i}:${j}`); }));
    board(s4, 0, top, COL.act); platform(s4, 3, COL.act); title(s4, 'X = X₀ + P', `${T}×${D}`, COL.act, top); tokenLabels(s4, words);

    let prev = s4, prevKey = 'X'; const lanes = []; S.lanesList = lanes;
    tr.layers.forEach((L, l) => {
      const B = `Bloco ${l + 1}`, blk = S.model.blocks[l];
      const blockStart = x;
      // Norm 1
      const n1 = add({ name: `${B} · Norm 1`, block: l, color: COL.norm, text: `Cada token é recentralizado e reescalado sozinho: subtrai a média das suas ${D} coordenadas e divide pelo desvio padrão.`, formula: 'x̂ = (x − μ) / σ · γ + β', dims: `${T}×${D}`, lab: 'norm' });
      top = slab(n1, 'N', L.attnIn, (i, j) => { const r = L.ln1.rows[i]; return `Norm[${wd(i)}][d${j}] = (x − μ)/σ·γ + β = (${fmt(L.in[i][j], 3)} − ${fmt(r.mean, 3)}) / ${fmt(r.std, 3)} · ${fmt(blk.ln1.g[j])} + ${fmt(blk.ln1.b[j])} = ${fmt(L.attnIn[i][j], 3)}`; });
      L.attnIn.forEach((r, i) => r.forEach((_, j) => rg(D).forEach(k => flow(n1, prev, `${prevKey}:${i}:${k}`, `N:${i}:${j}`, 0.35))));
      board(n1, 0, top, COL.norm); platform(n1, 3, COL.norm); title(n1, `${B} · Norm 1`, 'por token', COL.norm, top);

      // Q K V
      const qkv = add({ name: `${B} · Q, K, V`, block: l, color: COL.q, text: `Cada uma das ${H} cabeças faz três projeções do mesmo vetor. Query: o que o token procura. Key: como ele é encontrado. Value: o que ele transmite. As cabeças não dependem umas das outras: rodam ao mesmo tempo, cada uma na sua pista.`, formula: 'Q = X·W_Q   K = X·W_K   V = X·W_V', dims: `${H} cabeças × (Q, K, V) × ${T}×${DH}`, lab: 'atencao' });
      const gapY = DH * SY + 0.95; let yy = 2 * gapY + (DH - 1) * SY;
      L.heads.forEach((hd, h) => { const z0 = laneZ(h);
        ['Q', 'K', 'V'].forEach((nm, p) => {
          const Mx = hd[nm], Wm = blk.heads[h]['W' + nm.toLowerCase()], col = { Q: COL.q, K: COL.k, V: COL.v }[nm], y0 = p * gapY;
          slab(qkv, `${nm}${h}`, Mx, (i, j) => `${nm}${h + 1}[${wd(i)}][${j}] = Σ_d x_d·W_${nm}[d][${j}] = ${L.attnIn[i].map((v, d) => `${fmt(v)}·${fmt(Wm[d][j])}`).join(' + ')} = ${fmt(Mx[i][j], 3)}`, { y0, z: z0 });
          Mx.forEach((r, i) => r.forEach((_, j) => rg(D).forEach(d => flow(qkv, n1, `N:${i}:${d}`, `${nm}${h}:${i}:${j}`, 0.3))));
          board(qkv, y0, y0 + (DH - 1) * SY, col, { z: z0 });
          const lb = label(`${nm}${h + 1}`, { size: 0.36, color: col, weight: 700 }); lb.position.set(0, y0 + (DH - 1) * SY + 0.72, z0); qkv.group.add(lb); qkv.labels.push(lb);
        });
        lanePad(qkv, 3, z0, h);
        const hl = label(`cabeça ${h + 1}`, { size: 0.5, color: HEADCOL[h % HEADCOL.length], weight: 800 }); hl.position.set(0, yy + 1.05, z0); qkv.group.add(hl); qkv.labels.push(hl); });
      qkv.half = 1.5; qkv.lanes = true;
      title(qkv, `${B} · Q, K, V`, `${H} cabeças em paralelo · cada uma na sua pista`, COL.q, yy + 1.4);

      // Atenção (pisos T×T)
      const att = add({ name: `${B} · Atenção`, block: l, color: COL.att, text: 'Cada Query é comparada com as Keys dos tokens anteriores. O softmax transforma os scores em pesos que somam 1. Altura do pilar = quanto o token da fileira olha para o token da coluna. O futuro é proibido (máscara).', formula: 'A = softmax(Q·Kᵀ/√2 + máscara)', dims: `${H} × ${T}×${T}`, lab: 'atencao' }, DX + 2);
      L.heads.forEach((hd, h) => {
        const z0 = laneZ(h), kx = k => (k - (T - 1) / 2) * 0.62;
        hd.A.forEach((row, q) => row.forEach((a, k) => {
          const masked = hd.Sm[q][k] === -Infinity, hgt = masked ? 0.04 : 0.06 + a * 3.2;
          const m = addCube(att, `A${h}:${q}:${k}`, [kx(k), -1 + hgt / 2, tz(q) + z0], a, 1, () => masked ? `Cabeça ${h + 1}: ${wd(q)} não pode ver ${wd(k)} (futuro). Score + (−∞) → e^(−∞) = 0.` : `Cabeça ${h + 1}: ${wd(q)} → ${wd(k)}\nscore = q·k/√2 = ${fmt(hd.Ss[q][k], 3)}\npeso = e^score / Σ = ${fmt(a, 3)}  (linha soma 1)`,
            { color: masked ? new T3.Color('#4C1D24') : DARK.clone().lerp(new T3.Color(COL.att), 0.25 + 0.75 * a), scale: [0.88, hgt / 0.62, 0.88] });
          m.userData.row = q; m.userData.head = h;
          m.userData.hover = () => att.cubes.forEach(o => { if (o.userData.head === h && o.userData.row === q) o.material.emissiveIntensity = 2.2; else if (o.userData.head === h) o.material.opacity = 0.25; });
          m.userData.unhover = () => att.cubes.forEach(o => { o.material.emissiveIntensity = 1; o.material.opacity = 1; });
          if (!masked) { rg(DH).forEach(d => { flow(att, qkv, `Q${h}:${q}:${d}`, `A${h}:${q}:${k}`, 0.4); flow(att, qkv, `K${h}:${k}:${d}`, `A${h}:${q}:${k}`, 0.4); }); }
        }));
        const hl = label(`cabeça ${h + 1}`, { size: 0.5, color: HEADCOL[h % HEADCOL.length], weight: 800 }); hl.position.set(0, 3.0, z0); att.group.add(hl); att.labels.push(hl);
        words.forEach((w, k) => { const l2 = label(w, { size: 0.24, mono: true, color: '#8A94B8' }); l2.position.set(kx(k), -0.85, z0 - ((T - 1) / 2 * TZ + 0.7)); att.group.add(l2); att.labels.push(l2); });
        words.forEach((w, i) => { const l2 = label(w, { size: 0.24, mono: true, color: '#C9D3F5' }); l2.position.set(-(T * 0.31) - 0.8, -0.85, z0 + tz(i)); att.group.add(l2); att.labels.push(l2); });
        lanePad(att, T * 0.62 + 2.2, z0, h);
      });
      att.half = T * 0.31 + 1.1; att.lanes = true; title(att, `${B} · Atenção`, 'pilar = peso de atenção · uma grade por cabeça', COL.att, 3.6);

      // Mistura dos Values
      const mix = add({ name: `${B} · Mistura dos Values`, block: l, color: COL.v, text: 'Cada token recebe uma média dos Values dos tokens que ele pode ver, ponderada pelos pesos de atenção. É aqui que a informação viaja entre palavras. A atenção não escolhe o próximo token: ela atualiza os tokens que já existem.', formula: 'O = A · V', dims: `${H} × ${T}×${DH}`, lab: 'atencao' });
      L.heads.forEach((hd, h) => { const z0 = laneZ(h);
        top = slab(mix, `O${h}`, hd.O, (i, c) => `O${h + 1}[${wd(i)}][${c}] = Σ_k A[i][k]·V[k][${c}] = ${hd.A[i].map((a, k) => (a > 1e-9 ? `${fmt(a)}·${fmt(hd.V[k][c])}` : null)).filter(Boolean).join(' + ')} = ${fmt(hd.O[i][c], 3)}`, { z: z0 });
        hd.O.forEach((r, i) => r.forEach((_, c) => hd.A[i].forEach((a, k) => { if (a > 1e-6) flow(mix, qkv, `V${h}:${k}:${c}`, `O${h}:${i}:${c}`, a); })));
        board(mix, 0, top, COL.v, { z: z0 }); lanePad(mix, 3, z0, h);
        const hl = label(`O${h + 1}`, { size: 0.42, color: HEADCOL[h % HEADCOL.length], weight: 800 }); hl.position.set(0, top + 0.8, z0); mix.group.add(hl); mix.labels.push(hl); });
      mix.half = 1.5; mix.lanes = true; title(mix, `${B} · Mistura dos Values`, `uma saída por cabeça · ${T}×${DH} cada`, COL.v, top + 0.6);

      // Projeção W_O
      const wo = add({ name: `${B} · Projeção W_O`, block: l, color: COL.act, text: `As pistas se juntam: as saídas das ${H} cabeças são coladas lado a lado (${H} × ${DH} = ${H * DH} números) e misturadas por uma matriz W_O de volta para ${D} dimensões.`, formula: 'Atn = [O₁ | … | O_H] · W_O + b', dims: `${T}×${D}`, lab: 'atencao' });
      top = slab(wo, 'W', L.attnOut, (i, j) => `Atn[${wd(i)}][d${j}] = Σ_c O[c]·W_O[c][${j}] + b = ${L.concat[i].map((v, c) => `${fmt(v)}·${fmt(blk.Wo[c][j])}`).join(' + ')} + ${fmt(blk.bo[j])} = ${fmt(L.attnOut[i][j], 3)}`);
      L.attnOut.forEach((r, i) => r.forEach((_, j) => rg(H * DH).forEach(c => flow(wo, mix, `O${Math.floor(c / DH)}:${i}:${c % DH}`, `W:${i}:${j}`, 0.35))));
      lanes.push({ from: n1, a: qkv, b: mix, to: wo });
      board(wo, 0, top, COL.act); platform(wo, 3, COL.act); title(wo, `${B} · W_O`, `${T}×${D}`, COL.act, top);

      // Residual 1
      const r1 = add({ name: `${B} · Residual 1`, block: l, color: COL.res, text: 'A saída da atenção não substitui o vetor: ela é somada a ele. O caminho laranja carrega o vetor original por cima da atenção.', formula: 'x ← x + Atn(x)', dims: `${T}×${D}`, lab: 'residual' });
      top = slab(r1, 'R', L.res1, (i, j) => `x + Atn(x) = ${fmt(L.in[i][j], 3)} + ${fmt(L.attnOut[i][j], 3)} = ${fmt(L.res1[i][j], 3)}`);
      L.res1.forEach((r, i) => r.forEach((_, j) => { flow(r1, prev, `${prevKey}:${i}:${j}`, `R:${i}:${j}`); flow(r1, wo, `W:${i}:${j}`, `R:${i}:${j}`); }));
      r1.highway = [prev.x, r1.x];
      board(r1, 0, top, COL.res); platform(r1, 3, COL.res); title(r1, `${B} · + residual`, `${T}×${D}`, COL.res, top); tokenLabels(r1, words);

      // Norm 2
      const n2 = add({ name: `${B} · Norm 2`, block: l, color: COL.norm, text: 'Mesma normalização, com parâmetros próprios, antes da rede densa.', formula: 'x̂ = (x − μ) / σ · γ + β', dims: `${T}×${D}`, lab: 'norm' });
      top = slab(n2, 'N2', L.mlpIn, (i, j) => { const r = L.ln2.rows[i]; return `(x − μ)/σ·γ + β = (${fmt(L.mid[i][j], 3)} − ${fmt(r.mean, 3)}) / ${fmt(r.std, 3)} · ${fmt(blk.ln2.g[j])} + ${fmt(blk.ln2.b[j])} = ${fmt(L.mlpIn[i][j], 3)}`; });
      L.mlpIn.forEach((r, i) => r.forEach((_, j) => rg(D).forEach(k => flow(n2, r1, `R:${i}:${k}`, `N2:${i}:${j}`, 0.35))));
      board(n2, 0, top, COL.norm); platform(n2, 3, COL.norm); title(n2, `${B} · Norm 2`, 'por token', COL.norm, top);

      // MLP: expansão
      const up = add({ name: `${B} · MLP (expansão)`, block: l, color: COL.mlp, text: `Uma rede densa comum, aplicada a cada token separadamente. Primeiro cada um dos ${FF} neurônios calcula uma soma ponderada z (coluna da esquerda). Depois a GELU decide quanto passa: z positivo passa quase inteiro, z negativo é quase apagado (coluna da direita). Cada neurônio funciona como um detector que acende ou não.`, formula: 'h = GELU(x·W₁ + b₁)', dims: `${T}×${FF}`, lab: 'mlp' });
      const zOff = T * TZ / 2 + 1.1;
      slab(up, 'Hz', L.pre, (i, j) => `z = Σ x·W₁ + b₁ = ${L.mlpIn[i].map((v, d) => `${fmt(v)}·${fmt(blk.W1[d][j])}`).join(' + ')} + ${fmt(blk.b1[j])} = ${fmt(L.pre[i][j], 3)}  (antes da ativação)`, { z: -zOff, wrap: 8 });
      top = slab(up, 'H', L.hidden, (i, j) => `GELU(z) = GELU(${fmt(L.pre[i][j], 3)}) = ${fmt(L.hidden[i][j], 3)}${L.pre[i][j] < 0 ? '  ← negativo: quase apagado' : '  ← positivo: passa'}`, { z: zOff, wrap: 8 });
      L.hidden.forEach((r, i) => r.forEach((_, j) => { rg(D).forEach(k => flow(up, n2, `N2:${i}:${k}`, `Hz:${i}:${j}`, 0.3)); flow(up, up, `Hz:${i}:${j}`, `H:${i}:${j}`, 0.8); }));
      const wh = Math.max(0, Math.ceil(FF / 8) - 1) / 2 * (W.S.num ? 1.25 : 0.72); board(up, 0, top, COL.mlp, { z: -zOff, x: wh }); board(up, 0, top, COL.mlp, { z: zOff, x: wh });
      { const gp = new T3.Group(); gp.position.set(0, top / 2, 0); const pts = []; for (let t = -2.5; t <= 2.5; t += 0.1) pts.push([0, E.ACT.gelu(t) * 0.5, t * 0.5]); gp.add(W.line(pts, '#D9F99D', { op: 1 })); gp.add(W.line([[0, 0, -1.3], [0, 0, 1.3]], '#5A6488')); gp.add(W.line([[0, -0.4, 0], [0, 1.4, 0]], '#5A6488')); up.group.add(gp); up.extras.push(gp);
        [['z = x·W₁ + b₁', -zOff, top + 0.85], ['GELU', 0, top / 2 + 1.9], ['h = GELU(z)', zOff, top + 0.85]].forEach(([t, zz, yy2]) => { const l2 = label(t, { size: 0.38, color: '#D9F99D', weight: 700 }); l2.position.set(0, yy2, zz); up.group.add(l2); up.labels.push(l2); }); }
      { const m = W.placa(3 + Math.max(0, FF / 8 - 1) * (W.S.num ? 1.25 : 0.72), 0.08, 2 * zOff + T * TZ + 1.4, COL.mlp); m.position.set(0, -1.05, 0); up.group.add(m); up.extras.push(m); } up.half = 1.5; title(up, `${B} · MLP ${D} → ${FF}`, `${FF} neurônios por palavra · ${T}×${FF}`, COL.mlp, top + 1.1);

      // MLP: projeção
      const down = add({ name: `${B} · MLP (projeção)`, block: l, color: COL.mlp, text: `A camada oculta volta para ${D} dimensões, para poder ser somada ao caminho residual.`, formula: 'MLP(x) = h·W₂ + b₂', dims: `${T}×${D}`, lab: 'mlp' });
      top = slab(down, 'D', L.mlpOut, (i, j) => `Σ h·W₂ + b₂ = ${fmt(L.mlpOut[i][j], 3)}  (${FF} termos)`);
      L.mlpOut.forEach((r, i) => r.forEach((_, j) => rg(FF).forEach(k => flow(down, up, `H:${i}:${k}`, `D:${i}:${j}`, 0.25))));
      board(down, 0, top, COL.mlp); platform(down, 3, COL.mlp); title(down, `${B} · MLP ${FF} → ${D}`, `${T}×${D}`, COL.mlp, top);

      // Residual 2
      const r2 = add({ name: `${B} · Residual 2`, block: l, color: COL.res, text: `Somamos o ajuste da MLP ao caminho residual. Esta é a saída do ${B.toLowerCase()}${l < tr.layers.length - 1 ? ', que entra no próximo bloco' : ''}.`, formula: 'x ← x + MLP(x)', dims: `${T}×${D}`, lab: 'residual' });
      top = slab(r2, 'R2', L.out, (i, j) => `x + MLP(x) = ${fmt(L.mid[i][j], 3)} + ${fmt(L.mlpOut[i][j], 3)} = ${fmt(L.out[i][j], 3)}`);
      L.out.forEach((r, i) => r.forEach((_, j) => { flow(r2, r1, `R:${i}:${j}`, `R2:${i}:${j}`); flow(r2, down, `D:${i}:${j}`, `R2:${i}:${j}`); }));
      r2.highway = [r1.x, r2.x];
      board(r2, 0, top, COL.res); platform(r2, 3, COL.res); title(r2, `Saída do ${B.toLowerCase()}`, `${T}×${D}`, COL.res, top); tokenLabels(r2, words);
      prev = r2; prevKey = 'R2';
      // faixa do bloco no chão
      const bl = new T3.Mesh(new T3.PlaneGeometry(x - blockStart - 1, S.spanZ), new T3.MeshBasicMaterial({ color: '#8B5CF6', transparent: true, opacity: 0.05, depthWrite: false }));
      bl.rotation.x = -Math.PI / 2; bl.position.set((blockStart + x - DX) / 2, -1.2, 0); W.root.add(bl); S.floors.push(bl);
    });

    // Norm final
    const nf = add({ name: 'Norm final', color: COL.norm, text: 'Uma última normalização. Daqui em diante só importa a última coluna: ela carrega tudo o que o modelo juntou sobre a frase para prever a próxima palavra.', formula: 'h = Norm(x)', dims: `${T}×${D}`, lab: 'norm' });
    top = slab(nf, 'F', tr.H, (i, j) => `h[${wd(i)}][d${j}] = ${fmt(tr.H[i][j], 3)}`);
    tr.H.forEach((r, i) => r.forEach((_, j) => rg(D).forEach(k => flow(nf, prev, `${prevKey}:${i}:${k}`, `F:${i}:${j}`, 0.35))));
    nf.cubes.forEach(c => { const i = +c.userData.key.split(':')[1]; if (i !== T - 1) c.userData.soft = true; });
    board(nf, 0, top, COL.norm); platform(nf, 3, COL.norm); title(nf, 'Norm final', 'só a última coluna segue', COL.norm, top); tokenLabels(nf, words);

    // Logits
    const last = T - 1, z = tr.logits[last], zr = maxAbs([z]), order = z.map((v, k) => k).sort((a, b) => z[b] - z[a]), tops = W.L.pickRows(nV, order.slice(0, 30), [], 30), bz = k => (tops.indexOf(k) - (tops.length - 1) / 2) * 0.62;
    x += 3; const lg = add({ name: 'Logits', color: COL.logit, text: `O vetor final do último token (${wd(last)}) é comparado, por produto escalar, com o vetor de cada palavra do vocabulário. Resultado: um score (logit) por palavra. Logits não são probabilidades: podem ser negativos.${pouco ? ` Aqui estão as ${tops.length} maiores notas.` : ''}`, formula: 'z = h · Eᵀ + b', dims: `1×${nV}`, lab: 'lmhead', wide: true });
    tops.forEach(k => { const v = z[k], hgt = Math.max(0.05, Math.abs(v) / zr * 3); addCube(lg, `Z:0:${k}`, [0, (v >= 0 ? hgt / 2 : -hgt / 2) + 0.3, bz(k)], v, zr, () => `logit(“${V[k]}”) = h · E[“${V[k]}”] + b = ${tr.H[last].map((hv, d) => `${fmt(hv)}·${fmt(tr.Wout[d][k])}`).join(' + ')} + ${fmt(S.model.bout[k])} = ${fmt(v, 3)}`, { color: v >= 0 ? new T3.Color(COL.logit) : new T3.Color('#6D3A7A'), scale: [0.8, hgt / 0.62, 0.8] }); rg(D).forEach(d => flow(lg, nf, `F:${last}:${d}`, `Z:0:${k}`, 0.3)); });
    order.slice(0, 5).forEach(k => { const l2 = label(V[k], { size: 0.34, mono: true, color: '#F5D0FE' }); l2.position.set(0, Math.max(0.3, Math.abs(z[k]) / zr * 3 + 0.8), bz(k)); lg.group.add(l2); lg.labels.push(l2); l2.userData.resposta = true; });
    platform(lg, 3, COL.logit); title(lg, 'Logits (LM Head)', pouco ? `as ${tops.length} maiores notas, de ${nV} palavras` : `uma pontuação para cada uma das ${nV} palavras`, COL.logit, 3.4);

    // Probabilidades
    const p = tr.probs[last], best = order[0];
    x += 4; const pr = add({ name: 'Próximo token', color: COL.prob, text: `O softmax transforma os logits em probabilidades que somam 1. Escolhendo a mais provável (greedy), o modelo prevê “${V[best]}”. Clique no rótulo para acrescentá-lo à frase e rodar tudo de novo.`, formula: 'p = softmax(z) = e^z / Σ e^z', dims: `1×${nV}`, lab: 'geracao', wide: true });
    // só as 12 mais prováveis: com 30 numa fila, quase todas eram placas sem altura, e a segunda sumia atrás da primeira
    const tp = tops.filter(k => order.indexOf(k) < 12), vao = tp.length > 12 ? 0.62 : 1.05, bp = k => (tp.indexOf(k) - (tp.length - 1) / 2) * vao;
    const ssum = z.reduce((a, v) => a + Math.exp(v - z[best]), 0);
    tp.forEach(k => { const v = p[k], hgt = Math.max(0.03, v * 5); addCube(pr, `Pb:0:${k}`, [0, hgt / 2 - 0.9, bp(k)], v, 1, () => `p(“${V[k]}”) = e^z / Σ e^z = e^(${fmt(z[k], 2)}) / Σ = ${fmt(Math.exp(z[k] - z[best]) / ssum, 4)} = ${fmt(v * 100, 1)}%`, { color: k === best ? new T3.Color('#FDF2F8') : DARK.clone().lerp(new T3.Color(COL.prob), 0.3 + 0.7 * Math.sqrt(v)), scale: [0.8, hgt / 0.62, 0.8] }); flow(pr, lg, `Z:0:${k}`, `Pb:0:${k}`, 0.5); });
    order.slice(1, 4).forEach(k => { const l2 = label(`${V[k]} ${fmt(p[k] * 100, 0)}%`, { size: 0.5, mono: true, color: '#F9A8D4', bg: 'rgba(11,17,36,.86)', depthTest: false }); l2.position.set(0, p[k] * 5 - 0.45, bp(k)); l2.userData.pri = 1; pr.group.add(l2); pr.labels.push(l2); l2.userData.resposta = true; });
    const win = label(`+ ${V[best]}  ${fmt(p[best] * 100, 0)}%`, { size: 0.8, mono: true, color: '#0B1020', bg: '#F472B6', weight: 700 }); win.position.set(0, p[best] * 5 - 0.2, bp(best)); Object.assign(win.userData, { tip: `acrescentar “${V[best]}” à frase`, onClick: () => appendToken(V[best]), pri: 2, resposta: true }); W.pickables.push(win); pr.group.add(win); pr.labels.push(win); pr.win = win;
    platform(pr, 3, COL.prob); title(pr, 'Próximo token', pouco ? `as ${tp.length} mais prováveis, de ${nV} palavras` : 'softmax sobre o vocabulário', COL.prob, 4.6);

    // estradas residuais (caminho laranja por cima de cada sub-camada)
    S.stations.forEach(st => { if (!st.highway) return; const [a, b] = st.highway, yh = 4.1, g = new T3.Group();
      for (let i = 0; i < T; i++) { const pts = [new T3.Vector3(a + 0.2, 3 * SY, tz(i)), new T3.Vector3(a + 0.8, yh, tz(i)), new T3.Vector3(b - 0.8, yh, tz(i)), new T3.Vector3(b - 0.2, 3 * SY, tz(i))]; const ln = new T3.Line(new T3.BufferGeometry().setFromPoints(new T3.CatmullRomCurve3(pts).getPoints(30)), new T3.LineDashedMaterial({ color: COL.res, dashSize: 0.3, gapSize: 0.2, transparent: true, opacity: 0.8 })); ln.computeLineDistances(); g.add(ln); }
      W.root.add(g); st.extras.push(g); st.hwGroup = g; });
    S.stations.forEach(st => { st.top = Math.max(2.5, ...st.cubes.map(c => c.position.y)); });
    { const Vn = nV, pOf = n => /Tabela/.test(n) ? Vn * D : /^Posição/.test(n) ? M.CFG.T * D : /Norm/.test(n) ? 2 * D : /Q, K, V/.test(n) ? 3 * H * D * DH : /W_O/.test(n) ? D * D + D : /expansão/.test(n) ? D * FF + FF : /projeção\)/.test(n) ? FF * D + D : /Logits/.test(n) ? Vn : 0;
      let acc = 0; S.stations.forEach(st => { st.params = pOf(st.name); acc += st.params; st.acc = acc; }); S.totalParams = acc; }
    S.length = x;
    setVisibility(true);
    pontos();
  }

  /* ============ visibilidade e animação ============ */
  function setVisibility() {
    REGL.forEach(l => { l.visible = S.cur === -1; });
    S.stations.forEach((st, k) => {
      const on = k <= S.cur || S.cur === -1, focus = k === S.cur;
      const m = focus ? st.malha : malhaDe(st), op = on ? (S.cur === -1 ? 1 : st.lanes || S.stations[S.cur].lanes ? 0.14 : 0.4) : 0.06; if (m) { m.visible = !focus; m.material.opacity = op; m.material.depthWrite = op > 0.5; }
      st.cubes.forEach(c => c.layers.set(m && !focus ? 1 : 0));
      st.cubes.forEach(c => { c.material.opacity = on ? (c.userData.dim || c.userData.soft ? 0.28 : 1) * (S.cur === -1 || focus ? 1 : c.userData.st.lanes || S.stations[S.cur].lanes ? 0.14 : 0.4) : 0.06; c.children.forEach(f => { f.visible = on; }); });
      st.labels.forEach(l => { l.visible = focus; });
      st.extras.forEach(e => { e.visible = true; if (e.material) { if (e.material.userData.op == null) e.material.userData.op = e.material.opacity; e.material.opacity = on ? e.material.userData.op * (S.cur === -1 || focus ? 1 : 0.25) : 0.04; } });
      if (st.hwGroup) st.hwGroup.visible = S.cur !== -1 && on;
      if (st.short) st.short.visible = S.cur === -1;
      if (focus) st.cubes.forEach(c => { c.material.emissiveIntensity = 1; });
    });
  }
  /* De longe, os cubos de uma estação são uma malha só (um desenho no lugar de dezenas). De perto, cada cubo volta a ser um objeto, para acender, crescer e ser clicado.
     Os cubos que a malha substitui ficam na camada 1, que a câmera não desenha e o ponteiro ainda enxerga. */
  function malhaDe(st) {
    if (st.malha || W.S.num) return st.malha; const n = st.cubes.length; if (!n) return null;
    const m = new T3.InstancedMesh(BOX, W.chanfro(new T3.MeshStandardMaterial({ roughness: 0.42, metalness: 0.05, transparent: true }), { nome: 'longe', brilho: 'totalEmissiveRadiance += diffuseColor.rgb * 0.28;' }), n), M4 = new T3.Matrix4(), q = new T3.Quaternion(), c = new T3.Color();
    st.cubes.forEach((o, i) => { m.setMatrixAt(i, M4.compose(o.position, q, o.userData.base)); c.copy(o.material.color); if (o.userData.dim || o.userData.soft) c.lerp(DARK, 0.45).multiplyScalar(0.45); m.setColorAt(i, c); });
    m.frustumCulled = false; m.userData.nofit = true; m.raycast = () => {}; st.group.add(m); return (st.malha = m);
  }
  const anims = []; const pool = [];
  function particle(color) { const m = pool.pop() || new T3.Mesh(BALL, new T3.MeshBasicMaterial({ transparent: true, blending: T3.AdditiveBlending, depthWrite: false })); m.material.color.set(color); m.visible = true; W.scene.add(m); return m; }
  /* A conta de uma parada, em etapas (relógio W.tempo: dá para parar, voltar e arrastar). As peças surgem na ordem em que a conta
     acontece: palavra por palavra, ou Q, K e V, ou antes e depois da GELU. Quem sai junto chega junto. */
  const PILAR = { A: -1, Z: 0.3, P: -0.9 }; // onde fica o pé das barras: elas crescem dali, não do meio
  const partes = c => { const [n, i, j] = c.userData.key.split(':'); return [n, +i, +j]; };
  function etapas(st) { // devolve [de que etapa é o cubo, frase de cada etapa]
    const w = i => `“${S.words[i]}”`, nm = st.name, porPalavra = f => [c => partes(c)[1], S.words.map((_, i) => f(w(i), i))];
    if (/^Texto/.test(nm)) return porPalavra(q => `${q} vira um número: o seu endereço no vocabulário`);
    if (/^Tabela/.test(nm)) return [() => 0, ['cada linha é uma palavra; as da frase estão acesas']];
    if (/^Embedding/.test(nm)) return porPalavra(q => `${q} busca a sua linha na tabela`);
    if (/^Posição/.test(nm)) return porPalavra((q, i) => `o lugar ${i + 1} da frase tem o seu próprio vetor`);
    if (/^Entrada X/.test(nm)) return porPalavra(q => `${q}: significado + lugar na frase`);
    if (/Norm/.test(nm)) return porPalavra(q => `${q} é posta na mesma escala das outras`);
    if (/Q, K, V/.test(nm)) return [c => 'QKV'.indexOf(partes(c)[0][0]), ['Q: o que cada palavra procura', 'K: como cada palavra é encontrada', 'V: o que cada palavra entrega']];
    if (/Atenção/.test(nm)) return porPalavra((q, i) => (i ? `${q} olha para si e para quem veio antes` : `${q} é a primeira: só pode olhar para si`));
    if (/Mistura/.test(nm)) return porPalavra(q => `${q} junta os valores V, conforme os pesos`);
    if (/W_O/.test(nm)) return porPalavra(q => `${q}: as cabeças se juntam num vetor só`);
    if (/Residual/.test(nm)) return porPalavra(q => `${q}: o que já era + o que aprendeu agora`);
    if (/expansão/.test(nm)) return [c => (partes(c)[0] === 'Hz' ? 0 : 1), ['cada neurônio faz a sua soma', 'a GELU quase apaga o que é negativo']];
    if (/projeção/.test(nm)) return porPalavra(q => `${q} volta ao tamanho de antes`);
    if (/Logits/.test(nm)) return [() => 0, ['cada palavra do vocabulário recebe uma nota']];
    return [() => 0, ['as notas viram chances que somam 100%']];
  }
  // a conta escrita, com os números dela; soma comprida mostra o começo e o resultado
  function contaCurta(c) {
    const L = String(c.userData.info()).split('\n'), t = (L[L.length - 1]).replace(/  .*$/, '');
    return t.split(' = ').map(p => { const q = p.split(' + '); return q.length > 3 ? `${q.slice(0, 2).join(' + ')} + …` : p; }).join(' = ');
  }
  const acaso = n => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }; // “sorte” que se repete: voltar a barra dá o mesmo quadro
  function animateStation(st, ligeiro) {
    const [de, frases] = etapas(st), rm = frases.length > 1 ? Math.min(1100, (ligeiro ? 3200 : 5200) / frases.length) : 1300, voo = 620, por = frases.map(() => []), zero = new T3.Matrix4().makeScale(0, 0, 0);
    st.cubes.forEach(c => { const g = de(c); (por[g] || por[0]).push(c); });
    // os pontos de luz são uma malha só: um desenho por quadro, sejam 10 ou 600
    const passo = Math.max(1, Math.ceil(st.flows.length / 600)), F = st.flows.filter((f, k) => k % passo === 0 && f.from.cells[f.fk] && st.cells[f.tk]);
    if (F.length) {
      const m = new T3.InstancedMesh(BALL, new T3.MeshBasicMaterial({ transparent: true, blending: T3.AdditiveBlending, depthWrite: false }), F.length), cor = new T3.Color(), M4 = new T3.Matrix4(); m.frustumCulled = false; m.userData.nofit = true; m.raycast = () => {};
      const L = F.map((f, k) => { const a = f.from.cells[f.fk].userData.pos.clone(), b = st.cells[f.tk].userData.pos.clone(), w = Math.min(1, f.w); a.x += f.from.x - st.x; const meio = a.clone().lerp(b, 0.5); meio.y += 1.5 + acaso(k) * 1.5; m.setColorAt(k, cor.set(f.from.color).multiplyScalar(0.35 + 0.65 * w)); return { a, b, meio, r: 0.6 + 1.2 * w, t: Math.max(0, de(st.cells[f.tk])) * rm + acaso(k + 0.5) * Math.min(260, rm * 0.3) }; });
      st.group.add(m); const fim = Math.max(...L.map(q => q.t)) + voo;
      W.anim(fim, k => { const t = k * fim; m.visible = k < 1; L.forEach((q, i) => { const u = (t - q.t) / voo; if (u <= 0 || u >= 1) { m.setMatrixAt(i, zero); return; } const v = 1 - u, at = e => v * v * q.a[e] + 2 * u * v * q.meio[e] + u * u * q.b[e]; m.setMatrixAt(i, M4.makeScale(q.r, q.r, q.r).setPosition(at('x'), at('y'), at('z'))); }); m.instanceMatrix.needsUpdate = true; }, () => { st.group.remove(m); m.material.dispose(); m.dispose(); });
    }
    por.forEach((L, g) => {
      const t0 = g * rm + (st.flows.length ? voo - 120 : 0), solta = Math.min(18, 320 / Math.max(1, L.length));
      W.fase(g * rm, frases[g]);
      const vivo = L.filter(c => !c.userData.dim && Number.isFinite(c.userData.value)).sort((a, b) => Math.abs(b.userData.value) - Math.abs(a.userData.value))[0];
      if (vivo) W.anim(rm, k => { if (k > 0 && k < 1) W.conta(contaCurta(vivo)); }, null, g * rm);
      L.forEach((c, n) => {
        const b = c.userData.base, p = c.userData.pos, pe = PILAR[c.userData.key[0] === 'P' && c.userData.key[1] !== 'b' ? '' : c.userData.key[0]], barra = pe != null;
        W.anim(barra ? 520 : 380, k => {
          c.visible = k > 0; if (!k) return;
          if (barra) { const e = 1 - Math.pow(1 - k, 3); c.scale.set(b.x, Math.max(0.001, b.y * e), b.z); c.position.y = pe + (p.y - pe) * e; }
          else { const s2 = k < 1 ? 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2) : 1; c.scale.set(b.x * s2, b.y * s2, b.z * s2); }
          c.material.emissiveIntensity = 1 + 1.6 * (1 - k); // nasce aceso e assenta: o olho acha o que acabou de mudar
        }, () => { c.visible = true; c.scale.copy(b); c.position.copy(p); c.material.emissiveIntensity = 1; }, t0 + n * solta);
      });
    });
    const fim = (frases.length - 1) * rm + voo + 700, L = st.labels.filter(l => l.userData.resposta); // a resposta só aparece depois da conta
    if (L.length) W.anim(1, k => L.forEach(l => { l.visible = k >= 1 && st === S.stations[S.cur]; }), null, fim); else W.anim(1, () => {}, null, fim);
  }
  // abre a linha do tempo da parada; `anda`: a conta acontece agora. Sem isso ela já chega pronta, e a barra serve para rever
  function conta(st, anda) {
    const ligeiro = S.playing, refaz = () => { unhl(); const p = W.tempo.pausado; W.clearAnims(); W.tempo.pausado = p; W.linha.recomeca(); };
    W.linha.abre({ monta: () => animateStation(st, ligeiro), refaz, repete: () => { pause(); refaz(); renderHud(); }, para: () => { if (S.playing) { pause(); renderHud(); } } }, $('#cfaq'));
    if (!anda) W.linha.fim(); return W.linha.dura();
  }
  function runAnims(now) {
    for (let k = anims.length - 1; k >= 0; k--) { const a = anims[k]; if (now < a.t0) continue; const t = Math.min(1, (now - a.t0) / a.dur); a.step(t); if (t >= 1) { a.done && a.done(); anims.splice(k, 1); } }
  }
  function clearAnims() { anims.splice(0).forEach(a => a.done && a.done()); }

  /* ============ navegação entre estações ============ */
  // a câmera de uma estação: o ângulo é fixo, alvo e distância saem do que precisa caber entre os painéis (ver frame.js)
  function viewOf(st) {
    renderHud();
    const th = st.lanes ? -1.05 : -0.78, ph = st.lanes ? 1.02 : 1.12;
    const big = st.cubes.filter(c => !c.userData.dim), objs = (st.wide ? st.cubes : big).concat(st.labels), seen = objs.map(o => o.visible);
    objs.forEach(o => { o.visible = true; }); // durante a animação de entrada alguns ainda estão escondidos ou encolhidos
    const sc = st.cubes.map(c => [c.scale.clone(), c.position.clone(), c.visible]); st.cubes.forEach(c => { c.scale.copy(c.userData.base); c.position.copy(c.userData.pos); c.visible = true; });
    const v = atHome(() => W.fitView(objs, th, ph, { min: 13 })) || W.view([st.x, 2, 0], 14, th, ph);
    st.cubes.forEach((c, k) => { c.scale.copy(sc[k][0]); c.position.copy(sc[k][1]); c.visible = sc[k][2]; }); objs.forEach((o, k) => { o.visible = seen[k]; });
    v.r *= S.zoom; return v;
  }
  function overview() {
    renderHud();
    const objs = S.stations.map(st => st.group).concat(REGL), v = atHome(() => W.fitView(objs, 0, tilt(), { fill: 0.98, near: 0.7 })) || W.view([40, 0, 20], 90, 0, 0.8);
    v.r *= S.zoom;
    return v;
  }
  let playTimer = null;
  // quem navega à mão assume o controle: a reprodução automática para, em vez de levar a pessoa embora logo depois
  function pause() { clearTimeout(playTimer); S.playing = false; }
  const goBy = (k, animate) => { pause(); return go(k, animate); };
  function go(k, animate = true) {
    if (!S.stations.length) return;
    k = Math.max(-1, Math.min(S.stations.length - 1, k));
    const forward = k > Math.max(-1, S.cur); // chegar a uma parada mais à frente, por seta, ponto ou clique, mostra a conta
    S.cur = k; S.sel = null; clearAnims(); W.clearAnims(); W.linha.fecha(); setRows(k === -1, 900); setVisibility();
    if (k === -1) { W.tomDaCena(); W.fly(overview(), 1600); renderHud(); return; }
    const st = S.stations[k]; W.tomDaCena(st.color); W.fly(viewOf(st));
    renderHud(); const dur = conta(st, animate && forward); W.refit(900); // com a linha do tempo o quadro muda de altura
    return dur;
  }
  function togglePlay() {
    S.playing = !S.playing; clearTimeout(playTimer);
    if (S.playing) { if (S.cur >= S.stations.length - 1) go(-1, false); const tick = () => { if (!S.playing) return; if (S.cur >= S.stations.length - 1) { S.playing = false; renderHud(); return; } const d = go(S.cur + 1, true) || 800; playTimer = setTimeout(tick, (d + 1400) / S.speed); }; tick(); }
    renderHud();
  }

  /* ============ portais: cada estação leva a uma cena ============ */
  function diveOf(st) {
    const n = st.name;
    if (/Texto|Tabela|^Embedding/.test(n)) return 'lookup';
    if (/Posição|Entrada X/.test(n)) return 'posicao';
    if (/Norm/.test(n)) return 'norm';
    if (/Q, K, V/.test(n)) return 'qkv';
    if (/Atenção/.test(n)) return 'qk';
    if (/Mistura|W_O/.test(n)) return 'values';
    if (/Residual/.test(n)) return 'residual';
    if (/MLP/.test(n)) return 'mlp';
    return 'lmhead';
  }
  function enter(st) { S.playing = false; clearTimeout(playTimer); const k = S.stations.indexOf(st); W.mapReturn = { cur: k }; if (W.layerOf) W.push('camada', Object.assign({ layer: st.block || 0, st: k }, W.layerOf(st))); else W.push(diveOf(st), { layer: st.block || 0, final: /Norm final/.test(st.name), norm2: /Norm 2/.test(st.name) }); }
  /* ============ regiões, dicas e receitas ============ */
  let REG = [], REGCOL = [], REGL = [];
  const regionOf = (st, k) => (st.block != null ? st.block + 1 : k < 5 ? 0 : REG.length - 1);
  function setRegions() { const L = S.model.cfg.L; REG = ['1 · Palavras viram números'].concat([...Array(L).keys()].map(l => `${l + 2} · Bloco ${l + 1}: ${l ? 'de novo, com mais contexto' : 'conversar e pensar'}`), [`${L + 2} · Escolher a próxima palavra`]); REGCOL = ['#60A5FA'].concat([...Array(L).keys()].map(l => ['#A78BFA', '#C084FC', '#818CF8', '#E879F9'][l % 4]), ['#F472B6']); }
  /* visão geral: uma fila só, dobrada como dominó (contas em logic.js). A cor do fio diz de que bloco é cada trecho.
     Só as estações mudam de lugar; estradas e pisos do caminho reto somem enquanto isso. */
  let straight = [], rowsOn = false;
  const st0 = o => { straight.push(o); o.visible = !rowsOn; };
  const rowW = () => Math.min(S.spanZ, 12), rowGap = () => { const h = S.stations.map(st => st.top).sort((a, b) => a - b); return Math.max(5.5, 1.3 * h[Math.floor(h.length * 0.8)]) + 3; }; // pilhas mais altas (modelo grande) pedem fileiras mais afastadas; o 3 é o lugar do nome do bloco
  const tilt = () => (innerHeight > innerWidth ? 0.45 : 0.78);
  const big = k => !!S.stations[k] && /expansão/.test(S.stations[k].name);
  const plan = () => W.L.dominoFit(S.stations.map(st => st.x), { pitch: rowW() + rowGap(), depth: rowW() + 4, high: Math.max(...S.stations.map(st => st.top)), tilt: tilt(), canTurn: k => !big(k - 1) && !big(k) && !big(k + 1), aw: innerWidth, ah: Math.max(120, innerHeight - (innerWidth <= 640 ? 230 : 170)) });
  let SNAKE = null;
  const SHORT = [[/Tabela/, 'Tabela E'], [/Mistura/, 'Mistura'], [/W_O/, 'W_O'], [/expansão/, 'MLP: abre'], [/projeção/, 'MLP: fecha']];
  const homeOf = (st, k) => (rowsOn ? [SNAKE.at[k].x, SNAKE.at[k].z] : [st.x, 0]);
  function setRows(on, ms) {
    if (on === rowsOn && ms) return; rowsOn = on;
    straight.forEach(o => { o.visible = !on; });
    S.stations.forEach(st => { st.group.scale.z = !on ? 1 : st.wide ? 0.5 : st.lanes ? rowW() / S.spanZ : 1; }); // a tabela e as notas têm 30 fileiras: encolhem para caber na linha
    S.stations.forEach((st, k) => { const [x, z] = homeOf(st, k), p = st.group.position, a = [p.x, p.z]; st.home = [x, z]; if (!ms) p.set(x, 0, z); else anims.push({ t0: performance.now(), dur: ms, step: t => { const e = W.ease(t); p.set(a[0] + (x - a[0]) * e, 0, a[1] + (z - a[1]) * e); }, done: () => p.set(x, 0, z) }); }); // done também roda se outra animação interromper esta: ninguém fica parado no meio do caminho
  }
  const atHome = f => { const now = S.stations.map(st => st.group.position.clone()); S.stations.forEach(st => { if (st.home) st.group.position.set(st.home[0], 0, st.home[1]); }); const v = f(); S.stations.forEach((st, k) => st.group.position.copy(now[k])); return v; };
  function addShort() {
    S.stations.forEach((st, k) => { const s = SHORT.find(q => q[0].test(st.name)), l = label(s ? s[1] : st.name.replace(/^Bloco \d+ · /, ''), { size: 1.7, color: st.color, weight: 700 });
      // o rótulo fica acima do cubo que aparece mais alto na tela (a câmera vê de cima, então o que está no fundo sobe)
      const sz = st.wide ? 0.5 : st.lanes ? rowW() / S.spanZ : 1, cz = st.cubes.map(c => c.position.z * sz), z0 = Math.min(0, ...cz), up = Math.max(st.top, ...st.cubes.map((c, j) => c.position.y - cz[j] + z0));
      l.position.set(0, up + 1.7, z0 / sz); Object.assign(l.userData, { pri: 2, tip: `ir para: ${st.name}`, onClick: () => goBy(k) }); W.pickables.push(l); l.visible = S.cur === -1; st.group.add(l); st.short = l;
      st.extras.filter(e => e.userData.placa).forEach(e => { Object.assign(e.userData, { tip: `ir para: ${st.name}`, onClick: () => { if (S.cur !== k) goBy(k); } }); W.pickables.push(e); }); });
    // o fio da fila: passa por todas as estações, faz a curva junto com elas e tem uma seta em cada vão
    const A = SNAKE.at, y = -1, V3 = (x, z) => new T3.Vector3(x, y, z);
    const arc = (p, q, t) => (q.turn ? V3(p.x + (q.x - p.x) * Math.sin(t * Math.PI / 2), p.z + (q.z - p.z) * (1 - Math.cos(t * Math.PI / 2))) : p.turn ? V3(q.x + (p.x - q.x) * Math.cos(t * Math.PI / 2), p.z + (q.z - p.z) * Math.sin(t * Math.PI / 2)) : V3(p.x + (q.x - p.x) * t, p.z));
    REG.forEach((_, r) => {
      const mat = new T3.MeshBasicMaterial({ color: REGCOL[r], transparent: true, opacity: 0.85 }), g = new T3.Group();
      S.stations.forEach((st, k) => { if (!k || regionOf(st, k) !== r) return; const p = A[k - 1], q = A[k], bend = p.turn || q.turn, pts = [...Array(bend ? 13 : 2).keys()].map((i, _j, a) => arc(p, q, i / (a.length - 1)));
        g.add(new T3.Mesh(new T3.TubeGeometry(new T3.CatmullRomCurve3(pts), bend ? 24 : 1, 0.13, 6), mat));
        const c = new T3.Mesh(new T3.ConeGeometry(0.42, 1.1, 14), mat), m = arc(p, q, 0.5); c.position.copy(m); c.quaternion.setFromUnitVectors(new T3.Vector3(0, 1, 0), arc(p, q, 0.52).sub(arc(p, q, 0.48)).normalize()); g.add(c); });
      g.visible = rowsOn; W.root.add(g); REGL.push(g);
    });
  }
  function addRegions() {
    setRegions(); SNAKE = plan(); rowsOn = false; straight = S.floors.slice();
    const zf = S.spanZ / 2 + 1.4;
    REG.forEach((name, r) => {
      const sts = S.stations.filter((st, k) => regionOf(st, k) === r); if (!sts.length) return;
      const x0 = sts[0].x - 2.5, x1 = sts[sts.length - 1].x + 2.5, cx = (x0 + x1) / 2;
      const pl = new T3.Mesh(new T3.PlaneGeometry(x1 - x0, S.spanZ + 2), new T3.MeshBasicMaterial({ color: REGCOL[r], transparent: true, opacity: 0.05, depthWrite: false })); pl.rotation.x = -Math.PI / 2; pl.position.set(cx, -1.22, 0.6); W.root.add(pl); st0(pl);
      const lb = label(r === 0 ? 'Entrada' : r === REG.length - 1 ? 'Saída' : `Bloco ${r}`, { size: 3.4, color: REGCOL[r], weight: 800 }); const h0 = SNAKE.at[S.stations.indexOf(sts[0])]; lb.position.set(h0.x, 0, h0.z + rowW() / 2 + 2.4); const stem = W.line([[h0.x, -1, h0.z], [h0.x, -1, h0.z + rowW() / 2 + 0.7]], REGCOL[r], { op: 0.9 }); stem.visible = lb.visible; W.root.add(stem); REGL.push(stem); // haste: liga o nome à estação em que o trecho começa
      lb.material.depthTest = false; lb.renderOrder = 15; lb.userData.pri = 3; lb.visible = S.cur === -1; W.root.add(lb); REGL.push(lb);
    });
  }
  const DN = ['d1', 'd2', 'd3', 'd4'];
  function tipOf(st, key, v) {
    const [nm, a, b] = key.split(':'), i = +a, j = +b, w = S.words || W.S.words;
    if (nm === 'E') return `tabela E · “${V[i]}”, coordenada ${j + 1} = ${fmt(v, 3)}`;
    if (nm === 'Z' || nm === 'Pb') return `“${V[j]}” · ${nm === 'Z' ? 'nota ' + fmt(v, 3) : fmt(v * 100, 1) + '%'} · clique`;
    if (/^A\d/.test(nm)) return `cabeça ${+nm.slice(1) + 1}: “${w[i]}” olha para “${w[j]}” com peso ${fmt(v, 3)} · clique`;
    if (nm === 'id') return `“${w[i]}” → ID ${v}`;
    return `“${w[i]}” · ${nm === 'H' || nm === 'Hz' ? 'neurônio ' + (j + 1) + (nm === 'Hz' ? ' (z)' : ' (após GELU)') : 'coordenada ' + (j + 1)} = ${fmt(v, 3)} · clique`;
  }
  function recipeFor(st, key) {
    const [nm, a, b] = key.split(':'), i = +a, j = +b, l = st.block || 0, R = W.R;
    if (nm === 'id' || nm === 'X0') return R.emb(i);
    if (nm === 'E') return R.E(i, j);
    if (nm === 'P') return R.P(i, j);
    if (nm === 'X') return R.xsum(i, j);
    if (nm === 'N') return R.norm(l, 1, i);
    if (nm === 'N2') return R.norm(l, 2, i);
    if (nm === 'F') return R.norm(l, 'f', i);
    if (/^[QKV]\d+$/.test(nm)) return R.qkv(l, +nm.slice(1), nm[0], i, j);
    if (/^A\d+$/.test(nm)) return R.attn(l, +nm.slice(1), i, j);
    if (/^O\d+$/.test(nm)) return R.mix(l, +nm.slice(1), i, j);
    if (nm === 'Hz') return R.hidden(l, i, j);
    if (nm === 'W') return R.wo(l, i, j);
    if (nm === 'R') return R.res(l, 1, i, j);
    if (nm === 'R2') return R.res(l, 2, i, j);
    if (nm === 'H') return R.hidden(l, i, j);
    if (nm === 'D') return R.mlpOut(l, i, j);
    if (nm === 'Z') return R.logit(j);
    if (nm === 'Pb') return R.probs(j);
    return null;
  }
  const ANA = {
    'Texto': { diz: 'Como um RG: cada palavra ganha um número de identificação. O número não diz nada sobre ela.', falha: 'Um RG é dado por alguém e não muda. Os números da tabela começam sorteados e o treino os ajusta; ninguém escolheu o que cada um quer dizer.' },
    'Tabela': { diz: 'O cadastro: para cada palavra, algumas características numéricas aprendidas no treino.', falha: 'Um RG é dado por alguém e não muda. Os números da tabela começam sorteados e o treino os ajusta; ninguém escolheu o que cada um quer dizer.' },
    'Embedding': { diz: 'Cada palavra ganha um endereço num mapa de significados.', falha: 'Num mapa, cada eixo tem nome e o endereço é fixo. Aqui os eixos não têm nome, e o endereço da palavra ainda muda a cada camada, conforme a frase.' },
    'Posição': { diz: 'Numerar as cadeiras de uma fila.', falha: 'A cadeira não muda a pessoa. Aqui a posição é somada aos números da palavra: a mesma palavra em outra posição vira outro vetor, e dali em diante a rede não separa mais as duas coisas.' },
    'Entrada X': { diz: 'A mesma pessoa em outra cadeira fica em outro lugar da sala.', falha: 'A cadeira não muda a pessoa. Aqui a posição é somada aos números da palavra: a mesma palavra em outra posição vira outro vetor, e dali em diante a rede não separa mais as duas coisas.' },
    'Norm': { diz: 'O volume automático: ajusta cada palavra para um nível padrão.', falha: 'O volume só muda o tamanho. A norma também tira a média dos números e depois aplica dois ajustes aprendidos (γ e β), que mudam um pouco a forma.' },
    'Q, K, V': { diz: 'Classificados: Query = a busca, Key = a etiqueta do anúncio, Value = o produto.', falha: 'Nos classificados, você leva um anúncio só. Aqui a palavra leva um pouco de todos os produtos ao mesmo tempo, na proporção das notas; e buscas e etiquetas são números aprendidos, não palavras.' },
    'Atenção': { diz: 'Pizza de atenção: cada palavra divide 100% entre ela e as anteriores.', falha: 'Numa pizza, alguém pode ficar sem fatia. Aqui, no softmax, toda palavra anterior ganha uma fatia, mesmo que mínima; só as do futuro ficam com zero, porque são tapadas. E cada cabeça tem a sua pizza.' },
    'Mistura': { diz: 'Um smoothie: cada palavra recebe uma mistura das frutas (Values) das outras.', falha: 'No smoothie entram as frutas inteiras. Aqui entram os Values, que são vetores calculados a partir das palavras, e cada cabeça faz o seu smoothie.' },
    'W_O': { diz: 'Juntar as anotações de todos os leitores (cabeças) num único resumo.', falha: 'Não é um resumo em palavras: W_O é uma tabela de pesos que mistura os números de todas as cabeças e pode dar mais peso a uma que a outra.' },
    'Residual': { diz: 'Caderno de rascunho: escreve-se na margem, sem apagar o que estava lá.', falha: 'No caderno, a anotação fica separada do que já estava escrito. Aqui o ajuste é somado número a número, e depois não dá para separar o que veio de cada etapa.' },
    'MLP (expansão)': { diz: 'Cada palavra pensa sozinha: um painel de detectores, cada um acende ou não.', falha: 'Uma lâmpada acende ou apaga. Aqui cada detector dá um número contínuo, e o que ele detecta quase nunca tem um nome só: muitos reagem a várias coisas.' },
    'MLP (projeção)': { diz: 'O que os detectores acenderam vira um pequeno ajuste no vetor da palavra.', falha: 'Não é uma votação com contagem: cada detector multiplica o seu número por pesos, e tudo é somado, inclusive os que puxam para o lado contrário.' },
    'Logits': { diz: 'Nota de compatibilidade entre o resumo da frase e cada palavra do dicionário.', falha: 'A ficha de cada palavra é a mesma linha da tabela de entrada, e a comparação é um produto escalar: mede direção e tamanho, não sentido.' },
    'Próximo token': { diz: 'Uma roleta: a fatia de cada palavra depende da sua nota.', falha: 'A roleta só gira quando a escolha é por sorteio. Se o modelo sempre pega a maior nota, a maior fatia ganha toda vez.' },
  };
  const anaOf = st => { const k = Object.keys(ANA).find(k => st.name.includes(k)); return k ? ANA[k] : ''; };

  function addPortals() {
    S.stations.forEach(st => {
      const cy = Math.max(-1, ...st.cubes.map(c => c.position.y)), y = Math.max(st.titleY || st.top + 1.5, cy + 1.6) + 0.85;
      const p = label('entrar ▸', { size: 0.42, color: '#04121A', bg: st.color, weight: 700 }); p.position.set(0, y, 0);
      p.material.depthTest = false; p.renderOrder = 20; // sempre visível, mesmo com cubos na frente
      Object.assign(p.userData, { tip: `abrir a cena: ${st.name}`, onClick: () => enter(st), enter: true, pri: 4 }); W.pickables.push(p); st.group.add(p); st.labels.push(p);
    });
  }

  /* ============ interação ============ */
  function selectCell(m) {
    const k = S.stations.indexOf(m.userData.st); pause(); S.sel = m;
    if (S.cur === -1) { goBy(k); return; } // na visão geral, clicar na peça leva até a etapa dela
    if (k !== S.cur) { S.cur = k; setVisibility(); W.fly(viewOf(m.userData.st)); }
    if (!W.S.explain) W.toggleExplain();
    renderHud();
  }
  function appendToken(w) {
    let words = M.encode(W.S.text).map(t => t.word).concat(w);
    if (words.length > M.CFG.T) words = words.slice(words.length - M.CFG.T);
    W.S.text = words.join(' '); $('#sent').value = W.S.text; W.compute();
    build(); addPortals(); addRegions(); addRoad(); addShort(); addHover(); S.cur = -1; go(-1); clearTimeout(playTimer); playTimer = setTimeout(() => { if (W.curName === 'mapa' && !S.playing) togglePlay(); }, 900); // se a pessoa sair antes, nada toca escondido
  }
  const pontos = () => W.passos('#dots', S.stations.map((st, k) => ({ nome: st.name, reg: REG[regionOf(st, k)], cor: st.color, sep: k > 0 && regionOf(st, k) !== regionOf(S.stations[k - 1], k - 1), texto: () => st.text })), S.cur, k => goBy(k, k === S.cur + 1));
  function renderHud() {
    const st = S.stations[S.cur]; W.updateBack();
    W.poeTexto($('#stname'), S.cur === -1 ? (W.narrowPortrait ? 'Toque em ▶ ou numa estação' : 'Visão geral · aperte ▶ ou clique numa estação') : st.name);
    $('#streg').textContent = S.cur === -1 ? '' : REG[regionOf(st, S.cur)];
    $('#stnum').textContent = S.cur === -1 ? '' : `${S.cur + 1}/${S.stations.length}`;
    const nx = S.stations[S.cur + 1]; W.poeTexto($('#stnext'), nx ? `próxima → ${nx.name}` : 'fim: a palavra foi escolhida');
    updateInset();
    W.playIcon($('#play'), S.playing, 'Percorrer o mapa');
    pontos();
    $('#prev').disabled = S.cur < 0; $('#next').disabled = S.cur >= S.stations.length - 1;
    const card = $('#card');
    if (!W.S.explain || S.cur < 0) { card.hidden = true; S.lido = null; return; }
    card.hidden = false;
    $('#ck').textContent = st.block != null ? `Bloco ${st.block + 1}` : (S.cur < 5 ? 'Entrada' : 'Saída');
    W.poeTexto($('#ct'), st.name); $('#ct').style.color = st.color;
    W.poeTexto($('#cx'), st.text); W.tex($('#cf'), st.tex || ''); $('#cd').textContent = st.dims;
    { const fq = /Q, K, V|Atenção|Mistura|W_O/.test(st.name) ? 'qkv' : /Residual/.test(st.name) ? 'residual' : null; $('#cfaq').innerHTML = fq && W.faqPill ? W.faqPill(fq) : ''; }
    $('#cpar').innerHTML = `<b>${st.params ? st.params.toLocaleString('pt-BR') : 0}</b> parâmetros nesta etapa${st.params ? '' : ' (só faz contas com o que já existe)'} · acumulado <b>${st.acc.toLocaleString('pt-BR')}</b> de ${S.totalParams.toLocaleString('pt-BR')}<i style="width:${100 * st.acc / S.totalParams}%"></i>`;
    $('#cpar').title = 'Parâmetros = números aprendidos no treino. Eles não dependem do tamanho da frase: a frase muda só o tamanho das ativações (T × d).';
    $('#cana').hidden = !anaOf(st); W.poeAna($('#canat'), anaOf(st));
    if (S.lido !== S.cur) { S.lido = S.cur; W.chega($('#ct'), $('#cx'), $('#cf'), $('#cana')); }
    const rc = S.sel && S.sel.userData.st === st ? recipeFor(st, S.sel.userData.key) : null;
    $('#cin').hidden = !rc; $('#cin').onclick = () => { W.mapReturn = { cur: S.cur }; W.inspect(rc); };
    const cell = $('#ccell');
    if (S.sel && S.sel.userData.st === st) { cell.hidden = false; $('#ccv').textContent = S.sel.userData.info(); } else cell.hidden = true;
    $('#center').onclick = () => enter(st);
    $('#center').style.background = st.color;
  }
  const setNum = () => { $('#bnum').textContent = W.S.num ? 'cubos: números' : 'cubos: cores'; $('#bnum').classList.toggle('on', !!W.S.num); };
  try { W.S.num = localStorage.getItem('t3-num') === '1'; } catch (e) {}
  $('#bnum').onclick = () => { W.S.num = !W.S.num; try { localStorage.setItem('t3-num', W.S.num ? '1' : '0'); } catch (e) {} setNum(); if (W.curName !== 'mapa') return; again(600); };
  // refaz o mapa sem sair do lugar (trocou o desenho dos números ou virou o celular)
  function again(ms) { const k = S.cur; build(); addPortals(); addRegions(); addRoad(); addShort(); addHover(); S.stations.forEach(st => { st.tex = texOf(st); }); S.cur = k; setRows(k === -1, 0); setVisibility(); W.fly(k >= 0 ? viewOf(S.stations[k]) : overview(), ms); renderHud(); }
  setNum();
  $('#prev').onclick = () => goBy(S.cur - 1, false); $('#next').onclick = () => goBy(S.cur + 1, true); $('#play').onclick = togglePlay;
  $('#cclose').onclick = () => { if (W.S.explain) W.toggleExplain(); };

  // LaTeX de cada estação
  const TEX = {
    'Texto': () => `\\text{tokens} \\to [\\,${S.tr ? W.S.ids.join(',\\ ') : ''}\\,]`,
    'Tabela de embeddings': 'E \\in \\mathbb{R}^{|V| \\times d} = \\mathbb{R}^{30\\times 4}',
    'Embedding': 'X_0[i] = E[\\,\\mathrm{id}_i\\,]',
    'Posição': 'P[\\mathrm{pos}] \\in \\mathbb{R}^{4}',
    'Entrada X': 'X = X_0 + P',
    'Norm': '\\hat{x} = \\gamma \\odot \\frac{x-\\mu}{\\sqrt{\\sigma^2+\\varepsilon}} + \\beta',
    'Q, K, V': '\\cy{Q}=X W_Q \\quad \\am{K}=X W_K \\quad \\gr{V}=X W_V',
    'Atenção': '\\pk{A} = \\operatorname{softmax}\\!\\left(\\frac{\\cy{Q}\\am{K}^{\\top}}{\\sqrt{d_k}} + M\\right)',
    'Mistura': '\\mathrm{O} = \\pk{A}\\,\\gr{V}',
    'W_O': '\\mathrm{Atn} = [\\,O_1 \\,|\\, O_2\\,]\\,W_O + b_O',
    'Residual': 'x \\leftarrow x + F(x)',
    'MLP (expansão)': 'h = \\operatorname{GELU}(x W_1 + b_1)',
    'MLP (projeção)': '\\mathrm{MLP}(x) = h W_2 + b_2',
    'Logits': 'z_k = h \\cdot e_k + b_k',
    'Próximo token': 'p_k = \\frac{e^{z_k}}{\\sum_j e^{z_j}}',
  };
  function texOf(st) { const k = Object.keys(TEX).find(k => st.name.includes(k)) || Object.keys(TEX).find(k => st.name.startsWith(k)); const d = S.model.cfg.d; const tx = k && typeof TEX[k] === 'function' ? TEX[k]() : TEX[k]; return k ? tx.replace('30\\times 4', `${S.model.cfg.V}\\times ${d}`).replace('\\mathbb{R}^{4}', `\\mathbb{R}^{${d}}`).replace('O_1 \\,|\\, O_2', S.model.cfg.H > 2 ? 'O_1 \\,|\\, \\cdots \\,|\\, O_{' + S.model.cfg.H + '}' : 'O_1 \\,|\\, O_2') : ''; }

  /* ============ estrada com setas: a ordem das estações ============ */
  let chevrons = [];
  const CHEV = new T3.ConeGeometry(0.26, 0.55, 3);
  function ribbon(pts, w, color, op) { for (let n = 0; n < pts.length - 1; n++) { const [ax, az] = pts[n], [bx, bz] = pts[n + 1], len = Math.hypot(bx - ax, bz - az); if (len < 0.05) continue;
    const m = new T3.Mesh(new T3.PlaneGeometry(len + w * 0.5, w), new T3.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false })); m.rotation.order = 'YXZ'; m.rotation.y = -Math.atan2(bz - az, bx - ax); m.rotation.x = -Math.PI / 2; m.position.set((ax + bx) / 2, -1.0, (az + bz) / 2); W.root.add(m); st0(m); } }
  function chev(pts, color, k) { for (let n = 0; n < pts.length - 1; n++) for (let q = 0; q < 2; q++) { const m = new T3.Mesh(CHEV, new T3.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 })); m.userData.ambiente = true; m.rotation.order = 'YXZ'; m.rotation.y = -Math.atan2(pts[n + 1][1] - pts[n][1], pts[n + 1][0] - pts[n][0]); m.rotation.z = -Math.PI / 2; m.scale.set(1, 1, 0.25); W.root.add(m); st0(m); chevrons.push({ m, a: pts[n], b: pts[n + 1], off: q / 2, k }); } }
  function addRoad() {
    chevrons = [];
    for (let k = 0; k < S.stations.length - 1; k++) {
      const a = S.stations[k], b = S.stations[k + 1]; if (b.lanes) continue;
      if (a.lanes) continue;
      const x0 = a.x + (a.half || 1.5) + 0.2, x1 = b.x - (b.half || 1.5) - 0.2; if (x1 - x0 < 0.6) continue;
      ribbon([[x0, 0], [x1, 0]], 0.5, b.color, 0.12); chev([[x0, 0], [x1, 0]], b.color, k);
    }
    (S.lanesList || []).forEach(ln => { const kq = S.stations.indexOf(ln.a), ko = S.stations.indexOf(ln.to);
      for (let h = 0; h < S.H; h++) { const z = S.laneZ(h), col = W.HEADCOL[h % W.HEADCOL.length];
        const p = [[ln.from.x + 1.7, 0], [ln.a.x - 2.2, z], [ln.b.x + 2.0, z], [ln.to.x - 1.7, 0]];
        ribbon(p, 0.45, col, 0.22); chev(p.slice(0, 2), col, kq - 1); chev([p[1], p[2]], col, kq); chev(p.slice(2), col, ko - 1); } });
  }
  function roadHook(now) { if (W.calm()) now = 0; chevrons.forEach(c => { const t = (now / 2600 + c.off) % 1; c.m.position.set(c.a[0] + (c.b[0] - c.a[0]) * t, -0.95, c.a[1] + (c.b[1] - c.a[1]) * t); c.m.material.opacity = (c.k < S.cur || S.cur === -1 ? 0.85 : c.k === S.cur ? 1 : 0.15) * Math.sin(Math.PI * t); }); }

  /* ============ passar o mouse: de onde vem este número? ============ */
  let HL = null;
  function addHover() {
    S.stations.forEach(st => st.cubes.forEach(m => {
      const h0 = m.userData.hover, u0 = m.userData.unhover;
      m.userData.hover = () => { if (h0) h0(); if (!HL || HL.m !== m) hl(m); };
      m.userData.unhover = () => { if (u0) u0(); unhl(); };
    }));
  }
  function hl(m) {
    unhl(); if (S.cur === -1) return;
    const st = m.userData.st, key = m.userData.key, seen = new Set(), srcs = [];
    st.flows.forEach(f => { if (f.tk !== key) return; const c = f.from.cells[f.fk]; if (!c || seen.has(c)) return; seen.add(c); srcs.push({ c, col: f.from.color }); });
    const g = new T3.Group(); W.root.add(g); HL = { m, srcs, g, timers: [] };
    const tp = m.getWorldPosition(new T3.Vector3());
    srcs.forEach(s => { s.c.layers.enable(0); s.c.material.emissiveIntensity = 2.8; s.c.scale.copy(s.c.userData.base).multiplyScalar(1.22); const sp = s.c.getWorldPosition(new T3.Vector3()); g.add(W.line([[sp.x, sp.y, sp.z], [tp.x, tp.y, tp.z]], s.col, { op: 0.55, dash: 0.15 })); });
    m.material.emissiveIntensity = 2.8; m.scale.copy(m.userData.base).multiplyScalar(1.3);
    const run = () => { if (!HL || HL.m !== m) return; calcAnim(m, srcs, g, tp); };
    HL.timers.push(setTimeout(run, 380)); HL.timers.push(setInterval(run, 2600));
  }
  function calcAnim(m, srcs, g, tp) {
    if (W.calm()) return; // sem partículas; as linhas de origem continuam acesas
    const now = performance.now();
    srcs.forEach((s, n) => {
      const a = s.c.getWorldPosition(new T3.Vector3()), mid = a.clone().lerp(tp, 0.5); mid.y += 1 + Math.random();
      const p = particle(s.col); p.scale.setScalar(1.3); p.position.copy(a); const t0 = now + n * 70;
      anims.push({ t0, dur: 700, step: k => { const u = 1 - k; p.position.set(u * u * a.x + 2 * u * k * mid.x + k * k * tp.x, u * u * a.y + 2 * u * k * mid.y + k * k * tp.y, u * u * a.z + 2 * u * k * mid.z + k * k * tp.z); }, done: () => { p.visible = false; W.scene.remove(p); pool.push(p); } });
    });
    const tEnd = now + srcs.length * 70 + 700, base = m.userData.base.clone();
    anims.push({ t0: tEnd, dur: 450, step: k => { const s2 = 1.3 + 0.35 * Math.sin(Math.PI * k); m.scale.set(base.x * s2, base.y * s2, base.z * s2); }, done: () => { if (HL && HL.m === m) m.scale.copy(base).multiplyScalar(1.3); } });
    if (!HL.lbl) { const info = String(m.userData.info()).split('\n'), first = info[0].length > 70 ? info[0].slice(0, 68) + '…' : info[0];
      const l = label(`${srcs.length ? srcs.length + ' entradas → ' : ''}${fmt(m.userData.value, 3)}`, { size: 0.42, color: '#0B1020', bg: '#FDE68A', weight: 700, depthTest: false }); l.position.copy(tp).add(new T3.Vector3(0, 1.0, 0)); l.visible = false; g.add(l); HL.lbl = l;
      anims.push({ t0: tEnd, dur: 1, step: () => {}, done: () => { l.visible = true; } }); }
  }
  function unhl() {
    if (!HL) return; HL.timers.forEach(t => { clearTimeout(t); clearInterval(t); });
    HL.srcs.forEach(s => { const e = s.c.userData.st; if (e.malha && e.malha.visible) s.c.layers.set(1); s.c.material.emissiveIntensity = 1; s.c.scale.copy(s.c.userData.base); }); HL.m.material.emissiveIntensity = 1; HL.m.scale.copy(HL.m.userData.base);
    W.root.remove(HL.g); HL = null;
  }

  /* ============ mini espaço vetorial no canto ============ */
  let projCache = null;
  function proj() {
    if (projCache && projCache.tr === S.tr) return projCache.p;
    const tr = S.tr, fit = W.S.model.E.slice(1).concat(tr.X0, tr.X, ...tr.layers.flatMap(L => [L.attnIn, L.res1, L.mlpIn, L.out]), tr.H);
    projCache = { tr, p: W.H.linProj(fit, 1) }; return projCache.p;
  }
  function insetSpec(st) {
    const tr = S.tr, n = st.name, l = st.block || 0, L = tr.layers[l], last = T - 1, words = S.words, P = proj();
    const toks = (M2, col) => M2.map((v, i) => ({ v, col: col || W.tokColor(i), label: words[i], strong: i === last }));
    const delta = (A, B, title) => ({ kind: '4d', title, items: B.map((v, i) => ({ v, from: A[i], col: W.tokColor(i), label: words[i], strong: i === last })) });
    if (/Texto|Tabela/.test(n)) return { kind: 'vocab', title: 'vocabulário: cada palavra é um ponto' };
    if (/^Embedding/.test(n)) return { kind: '4d', title: 'cada token vira um vetor (seta)', items: toks(tr.X0) };
    if (/^Posição/.test(n)) return { kind: '4d', title: 'vetores de posição', items: toks(tr.P, COL.pos) };
    if (/Entrada X/.test(n)) return delta(tr.X0, tr.X, 'X₀ + P: cada token é empurrado pela posição');
    if (/Norm final/.test(n)) return delta(tr.layers[tr.layers.length - 1].out, tr.H, 'normalização final: reescala');
    if (/Norm 1/.test(n)) return delta(L.in, L.attnIn, 'normalização: todo vetor fica do mesmo “tamanho”');
    if (/Norm 2/.test(n)) return delta(L.mid, L.mlpIn, 'normalização antes da MLP');
    if (/Q, K, V/.test(n)) return { kind: '2d', title: 'cabeça 1: Queries (ciano) e Keys (âmbar)', items: L.heads[0].Q.map((v, i) => ({ v, col: COL.q, label: 'q ' + words[i], strong: i === last })).concat(L.heads[0].K.map((v, i) => ({ v, col: COL.k, label: 'k ' + words[i] }))) };
    if (/Atenção/.test(n)) { const hd = L.heads[0]; return { kind: '2d', title: `cabeça 1: “${words[last]}” compara sua Query com as Keys`, items: hd.K.map((v, i) => ({ v, col: COL.k, label: `k ${words[i]} · ${fmt(hd.A[last][i] * 100, 0)}%`, op: 0.25 + 0.75 * hd.A[last][i] })).concat([{ v: hd.Q[last], col: COL.q, label: 'q ' + words[last], strong: true }]) }; }
    if (/Mistura/.test(n)) { const hd = L.heads[0]; return { kind: '2d', title: 'cabeça 1: Values (verde) e a média ponderada (rosa)', items: hd.V.map((v, i) => ({ v, col: COL.v, label: 'v ' + words[i], op: 0.5 })).concat([{ v: hd.O[last], col: COL.att, label: 'O ' + words[last], strong: true }]) }; }
    if (/W_O/.test(n)) return { kind: '4d', title: 'ajustes ΔE propostos pela atenção', items: toks(L.attnOut, COL.att) };
    if (/Residual 1/.test(n)) return delta(L.in, L.res1, 'x + ΔE(atenção): o contexto empurra cada palavra');
    if (/MLP \(expansão\)/.test(n)) return { kind: 'own', title: `${L.hidden[0].length} neurônios por token (projeção de ${L.hidden[0].length}D)`, items: toks(L.hidden) };
    if (/MLP \(projeção\)/.test(n)) return { kind: '4d', title: 'ajustes ΔE propostos pela MLP', items: toks(L.mlpOut, COL.mlp) };
    if (/Residual 2/.test(n)) return delta(L.mid, L.out, 'x + ΔE(MLP)');
    return { kind: 'final', title: 'o vetor final aponta para a próxima palavra' };
  }
  function drawInset() {
    const IN = W.inset, box = $('#insetbox'), st = S.stations[S.cur];
    if (!st || W.curName !== 'mapa') { IN.active = false; box.hidden = true; IN.st = null; return; }
    IN.active = true; box.hidden = false; if (IN.st === st) return; IN.st = st; W.clear(IN.group);
    const sp = insetSpec(st), P = proj(); $('#insett').textContent = sp.title;
    const add = (a, b, col, o) => IN.group.add(W.arrow(a, b, col, Object.assign({ r: 0.07, lsize: 0.7, head: 0.5 }, o)));
    const lab = (t, p, col, size = 0.6) => { const l = label(t, { size, color: col, mono: true }); l.position.set(...p); IN.group.add(l); };
    [[5, 0, 0], [0, 5, 0], [0, 0, 5]].forEach(a => IN.group.add(W.line([a.map(x => -x), a], '#3A4670', { op: 0.7, dash: 0.3 })));
    IN.group.children.forEach(o => { o.userData.nofit = true; });
    const Em = W.S.model.E;
    if (sp.kind === 'vocab' || sp.kind === 'final') {
      const ids = new Set(S.tr.ids), z = S.tr.logits[T - 1], best = z.indexOf(Math.max(...z)), pts = Em.slice(1).map(P.P), f = 4.2 / Math.max(...pts.map(p => Math.hypot(...p)));
      const mostra = new Set(W.vis()); Em.forEach((e, w) => { if (!w) return; const p = P.P(e).map(x => x * f), hi = sp.kind === 'vocab' ? ids.has(w) : w === best; if (!hi && !mostra.has(w)) return; IN.group.add(W.sphere(p, hi ? 0.22 : 0.13, hi ? '#FDE68A' : '#7C8DC0', { op: hi ? 1 : 0.7 })); if (hi || sp.kind === 'vocab') lab(V[w], [p[0], p[1] + 0.45, p[2]], hi ? '#FDE68A' : '#8A94B8', hi ? 0.7 : 0.45); });
      if (sp.kind === 'final') { const h = P.P(S.tr.H[T - 1]), fh = 4.6 / Math.hypot(...h); add([0, 0, 0], h.map(x => x * fh), '#FFFFFF', { r: 0.1, label: 'h ' + S.words[T - 1] }); }
      return;
    }
    let pr;
    if (sp.kind === '2d') { const m = Math.max(...sp.items.map(it => Math.hypot(...it.v))); pr = v => [v[0] * 4.5 / m, v[1] * 4.5 / m, 0]; const pl = W.plane(10, '#334155', { div: 10 }); pl.userData.nofit = true; IN.group.add(pl); }
    else if (sp.kind === 'own') { const p2 = W.H.linProj(sp.items.map(it => it.v), 1), m = Math.max(1e-9, ...sp.items.map(it => Math.hypot(...p2.P(it.v)))); pr = v => p2.P(v).map(x => x * 4.5 / m); }
    else { const all = sp.items.flatMap(it => [it.v].concat(it.from ? [it.from] : [])), m = Math.max(...all.map(v => Math.hypot(...P.P(v)))); pr = v => P.P(v).map(x => x * 4.5 / m); }
    sp.items.forEach(it => {
      if (it.from) { IN.group.add(W.arrow([0, 0, 0], pr(it.from), it.col, { r: 0.04, op: 0.25 })); add(pr(it.from), pr(it.v), '#FDE68A', { r: 0.05, glow: 0.8 }); }
      add([0, 0, 0], pr(it.v), it.col, { r: it.strong ? 0.1 : 0.06, op: it.op ?? (it.strong ? 1 : 0.75), label: it.label, lsize: it.strong ? 0.8 : 0.6 });
    });
  }
  function updateInset() { drawInset(); if (W.inset.active) fitInset(); }
  // distância da câmera do minimapa: tudo (setas e nomes) cabe em qualquer giro
  function fitInset() {
    const IN = W.inset, b = $('#insetbox').getBoundingClientRect(); let R = 3;
    W.pointsOf(IN.group).forEach(p => { R = Math.max(R, Math.hypot(p.x, p.z) + Math.max(-p.a, p.b), Math.abs(p.y) * 1.15 + p.d); });
    const t = Math.tan(21 * Math.PI / 180), asp = b.width > 10 ? b.width / b.height : 1.3; IN.r = R * 0.9 / Math.sin(Math.atan(t * Math.min(1, asp)));
  }
  { // minimapa redimensionável: alça no canto superior direito
    const box = $('#insetbox'), grip = $('#insetgrip'); let rs = null; W.insetResized = false;
    const apply = (w, h) => { w = Math.max(220, Math.min(innerWidth * 0.75, w)); h = Math.max(170, Math.min(innerHeight * 0.75, h)); box.style.width = w + 'px'; box.style.height = h + 'px'; return [w, h]; };
    try { const sv = JSON.parse(localStorage.getItem('t3-inset') || 'null'); if (sv) apply(sv[0], sv[1]); } catch (e) { /* ok */ }
    grip.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); const r = box.getBoundingClientRect(); rs = { x: e.clientX, y: e.clientY, w: r.width, h: r.height }; grip.setPointerCapture(e.pointerId); });
    grip.addEventListener('pointermove', e => { if (!rs) return; apply(rs.w + e.clientX - rs.x, rs.h - (e.clientY - rs.y)); });
    grip.addEventListener('pointerup', e => { if (!rs) return; rs = null; W.insetResized = true; setTimeout(() => { W.insetResized = false; }, 50); const r = box.getBoundingClientRect(); try { localStorage.setItem('t3-inset', JSON.stringify([r.width, r.height])); } catch (er) { /* ok */ } });
    grip.addEventListener('click', e => e.stopPropagation());
  }
  $('#insetbox').addEventListener('keydown', e => { if (e.target === $('#insetbox') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); $('#insetbox').click(); } });
  $('#insetbox').onclick = () => { if (W.insetResized) return; const k = S.cur, st = S.stations[k]; let step = 1; if (/Entrada X|Posição/.test(st.name)) step = 2; else if (st.block != null) step = 3 + st.block * 2 + (/MLP|Residual 2|Norm 2/.test(st.name) ? 1 : 0); else if (k > 5) step = 7; else if (k < 2) step = 0; W.mapReturn = { cur: k }; W.push('espaco', { step }); };

  W.scenes.mapa = {
    kind: 'map',
    enter(o = {}) {
      W.grid.visible = true; W.gridWanted = true;
      W.frameHooks.add(runAnims); W.frameHooks.add(roadHook);
      build(); addPortals(); addRegions(); addRoad(); addShort(); addHover(); S.stations.forEach(st => { st.tex = texOf(st); });
      W.curOpts = {};
      setRows(!!o.intro || !(W.mapReturn && W.mapReturn.cur >= 0), 0); if (o.intro) { S.cur = -1; setVisibility(); const ov = overview(); W.C.touched = false; W.C.t.copy(ov.t); W.C.r = ov.r; W.C.th = ov.th; W.C.ph = ov.ph; S.cur = -1; setVisibility(); renderHud(); setTimeout(() => { if (W.curName === 'mapa' && S.cur === -1) go(0, true); }, 700); }
      else { const k = W.mapReturn ? W.mapReturn.cur : -1; S.cur = k; setVisibility(); if (k >= 0) { renderHud(); conta(S.stations[k], false); W.fly(viewOf(S.stations[k]), 1200); } else W.fly(overview(), 1200); renderHud(); }
    },
    leave() { W.frameHooks.delete(runAnims); W.frameHooks.delete(roadHook); unhl(); W.inset.active = false; $('#insetbox').hidden = true; clearAnims(); W.clearAnims(); W.linha.fecha(); S.playing = false; clearTimeout(playTimer); $('#card').hidden = true; },
    onExplain() { renderHud(); W.refit(500); },
    refit(ms) { if (SNAKE && SNAKE.rows !== plan().rows) { again(ms); return; } // a tela mudou de forma: a fila dobra em outro lugar
      W.fly(S.cur >= 0 ? viewOf(S.stations[S.cur]) : overview(), ms); },
    recenter() { S.zoom = 1; this.refit(600); },
    rebuild() { build(); addPortals(); addRegions(); addRoad(); addShort(); addHover(); S.stations.forEach(st => { st.tex = texOf(st); }); S.cur = -1; go(-1); },
    key(e) {
      if (e.key === '.' || e.key === ',') return W.linha.pula(e.key === '.' ? 1 : -1);
      if (e.key === 'ArrowRight') { goBy(S.cur + 1, true); return true; } if (e.key === 'ArrowLeft') { goBy(S.cur - 1, true); return true; }
      if (e.key === '+' || e.key === '-') { S.zoom = Math.max(0.35, Math.min(3, S.zoom * (e.key === '+' ? 0.8 : 1.25))); if (S.cur >= 0) W.fly(viewOf(S.stations[S.cur]), 350); else W.fly(overview(), 350); return true; }
      if (e.key === ' ') { togglePlay(); return true; } if (e.key === 'Enter' && S.cur >= 0) { enter(S.stations[S.cur]); return true; }
      if (e.key === 'Escape') { if (W.S.explain) W.toggleExplain(); return true; } return false;
    },
  };
  W.mapState = S; S.go = k => goBy(k);
  // uma parada sozinha, para o retrato (lugar.js): monta o mapa fora da tela, uma vez por frase e modelo
  let fora = null;
  S.largaRetrato = () => { if (fora) W.clear(fora.root); fora = null; };
  S.retrato = k => {
    if (!fora || fora.tr !== W.S.tr) {
      S.largaRetrato(); const antes = [W.root, W.pickables, S.cur, REGL, S.floors]; W.root = new T3.Group(); W.pickables = [];
      try { S.cur = -1; build(); fora = { root: W.root, st: S.stations, tr: W.S.tr }; } finally { [W.root, W.pickables, S.cur, REGL, S.floors] = antes; }
    }
    const st = fora.st[k]; fora.root.children.forEach(c => { c.visible = c === st.group; }); st.cubes.forEach(c => { c.layers.set(0); c.visible = true; c.material.opacity = c.userData.dim || c.userData.soft ? 0.28 : 1; }); st.labels.forEach(l => { l.visible = false; }); if (st.malha) st.malha.visible = false;
    return { g: fora.root, th: st.lanes ? -1.05 : -0.78, ph: st.lanes ? 1.02 : 1.12 };
  };
})();
