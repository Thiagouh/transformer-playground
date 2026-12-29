/* Transformer 3D — peças do mapa dos outros modelos (modelos.js): matriz em pé, atenção em relevo, imagem, fichas de palavras, barras.
   Cada peça diz o próprio tamanho (w, h) e se desenha com a base em y = 0 e o meio em x = 0. Quem monta a estação decide o lugar.
   Uma peça inteira é uma malha só (blocos), para a cena com milhares de números continuar leve. */
(function () {
  'use strict';
  const { T3 } = W, { txt } = W.H, range = n => [...Array(n).keys()], retrato = () => innerWidth <= 760 && innerHeight > innerWidth;
  const larg = (s, size) => String(s).length * size * 0.56 + size * 0.5; // largura aproximada de um rótulo

  /* ---------- muitos blocos numa malha só ---------- */
  const CUBO = new T3.BoxGeometry(1, 1, 1).toNonIndexed(), CP = CUBO.attributes.position.array, CN = CUBO.attributes.normal.array, CU = CUBO.attributes.uv.array, NV = CP.length / 3;
  const ONDA = { nome: 'onda', vpars: 'attribute vec4 onde; uniform float onda; varying float vNovo;\n', fpars: 'varying float vNovo; uniform float luz;\n',
    vert: 'float kk = clamp((onda - onde.w) * 7.0, 0.0, 1.0), ks = 1.0 - pow(1.0 - kk, 3.0); vNovo = kk <= 0.0 ? 0.0 : exp(-max(0.0, onda - onde.w - 0.1) * 20.0) * step(onda, 1.3); transformed = mix(onde.xyz, transformed, ks) + vec3(0.0, 0.0, (1.0 - ks) * 1.1);', extra: 'outgoingLight = outgoingLight * luz * (1.0 + 1.1 * vNovo) + 0.05 * vNovo;' };
  const LISO = { nome: 'liso', fpars: 'uniform float luz;\n', extra: 'outgoingLight *= luz;' };
  // L: [{ x, y, z, w, h, d, c, tip, click }] com (x, y, z) no centro do bloco
  function blocos(g, L, o = {}) {
    if (!L.length) return null;
    const P = new Float32Array(L.length * NV * 3), N = new Int8Array(P.length), C = new Uint8Array(P.length), F = new Uint8Array(L.length * NV * 2), cor = new T3.Color(), nasce = o.onda ? new Float32Array(L.length * NV * 4) : null;
    L.forEach((b, i) => { cor.set(b.c); const s = [b.w, b.h, b.d], p = [b.x, b.y, b.z]; for (let v = 0; v < NV; v++) for (let a = 0; a < 3; a++) { const q = (i * NV + v) * 3 + a; P[q] = p[a] + CP[v * 3 + a] * s[a]; N[q] = CN[v * 3 + a] * 127; C[q] = Math.round(255 * Math.sqrt(Math.min(1, [cor.r, cor.g, cor.b][a]))); }
      for (let v = 0; v < NV; v++) { const q = i * NV + v; F[q * 2] = CU[v * 2] * 255; F[q * 2 + 1] = CU[v * 2 + 1] * 255; if (nasce) nasce.set([b.x, b.y, b.z - b.d / 2, b.t || 0], q * 4); } });
    const geo = new T3.BufferGeometry(); geo.setAttribute('position', new T3.BufferAttribute(P, 3)); geo.setAttribute('normal', new T3.BufferAttribute(N, 3, true)); geo.setAttribute('color', new T3.BufferAttribute(C, 3, true)); geo.setAttribute('uv', new T3.BufferAttribute(F, 2, true)); if (nasce) geo.setAttribute('onde', new T3.BufferAttribute(nasce, 4)); // bytes no lugar de números de 4 bytes: menos da metade da memória
    const mat = new T3.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, transparent: o.op != null, opacity: o.op == null ? 1 : o.op });
    const uni = { luz: { value: o.luz == null ? 1 : o.luz } }; if (nasce) uni.onda = { value: 9 };
    W.chanfro(mat, Object.assign({ uniforms: uni, brilho: '  totalEmissiveRadiance += diffuseColor.rgb * 0.3;' }, nasce ? ONDA : LISO)); // cada bloco brilha um pouco na própria cor, como os cubos do site
    mat.userData.uni = uni;
    const m = new T3.Mesh(geo, mat); g.add(m);
    if (L.some(b => b.tip || b.click)) { const de = hit => L[Math.floor(hit.faceIndex * 3 / NV)]; m.userData.tip = hit => { const b = de(hit); return typeof b.tip === 'function' ? b.tip() : b.tip || ''; }; if (L.some(b => b.click)) m.userData.onClick = (_, hit) => { const b = de(hit); if (b.click) b.click(); }; W.pickables.push(m); }
    return m;
  }
  // De longe, uma tabela é uma caixa só com os números pintados na frente: mesma cara, 12 triângulos no lugar de milhares. cor(i, j) = coluna i, número j (de baixo para cima)
  function chapa(g, T, d, cx, c, y0, luz, cor) {
    const px = Math.max(6, Math.min(20, Math.round(256 / Math.max(T, d)))), cv = document.createElement('canvas'), x = cv.getContext('2d'), w = T * cx, h = d * c, e = Math.min(cx, 0.4); cv.width = T * px; cv.height = d * px; x.fillStyle = '#070B16'; x.fillRect(0, 0, cv.width, cv.height);
    const fx = Math.max(1, Math.round(px * 0.14)), fy = Math.max(1, Math.round(px * 0.12)); for (let i = 0; i < T; i++) for (let j = 0; j < d; j++) { x.fillStyle = cor(i, j).getStyle(); x.fillRect(i * px, (d - 1 - j) * px, px - fx, px - fy); }
    const map = new T3.CanvasTexture(cv), geo = new T3.BoxGeometry(w - cx * 0.14, h - c * 0.12, e), uv = geo.attributes.uv; map.colorSpace = T3.SRGBColorSpace; map.anisotropy = 4;
    for (let v = 0; v < 16; v++) { if (v < 8) uv.setX(v, (v < 4 ? T - 0.55 : 0.45) / T); else uv.setY(v, (v < 12 ? d - 0.45 : 0.55) / d); } // lados e topo continuam a cor da borda
    const m = new T3.Mesh(geo, new T3.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#FFFFFF', emissiveIntensity: 0.3 * luz, roughness: 0.42 })); m.material.color.setScalar(luz); m.position.set(0, y0 + h / 2, 0); g.add(m); return m;
  }
  // caixa invisível: conta no enquadramento, não aparece
  function reserva(g, x, y, z, w, h) { const b = W.box([x, y, z], [w, h, 0.05], '#000', { op: 0 }); b.material.visible = false; g.add(b); }
  // rótulo em pé (lido de baixo para cima), embaixo de uma coluna estreita
  function emPe(g, s, x, y, z, size, color) { const l = txt(g, s, [x, y, z], { size, color, weight: 600 }); l.material.rotation = Math.PI / 2; const w = l.scale.x; l.position.y = y - w / 2; l.userData.nofit = true; reserva(g, x, y - w / 2, z, size, w); return l; }
  const moldura = (g, x, y, w, h, z, color, op = 1) => g.add(W.line([[x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z], [x - w / 2, y - h / 2, z]], color, { op }));
  const titulo = (g, D, s, y, cor) => { if (!D.det || !s) return; const l = txt(g, s, [0, y + 0.42, 0], { size: 0.42 * D.z, mono: false, weight: 700, color: cor || '#EAF0FF' }); l.userData.pri = 6; l.renderOrder = 7; };
  const comTitulo = (p, o) => { ['nome', 'cor', 'sel'].forEach(k => { if (p[k] == null) p[k] = o[k]; }); p.w = Math.max(p.w, o.nome ? larg(o.nome, 0.42) : 0); return p; };

  /* ---------- matriz em pé: uma coluna por vetor (palavra, pedaço, consulta), um bloco por número ---------- */
  function mat(M, o = {}) {
    const T = M.length, d = M[0].length, c = o.c || Math.max(d > 64 ? 6.4 / d : 0.1, Math.min(0.3, 3.4 / d)), cx = o.cx || Math.max(c, Math.min(0.62, 5 / T)), R = o.R || W.maxAbs(M), nm = o.nomes, um = o.um || 'número', cab = nm && !o.mudo && T <= 18 ? Math.min(2.2, Math.max(...nm.map(s => larg(s, Math.min(0.32, cx * 0.8))))) : 0;
    return comTitulo({ w: T * cx, h: d * c + cab, f(g, D) {
      if (!D.det) { chapa(g, T, d, cx, c, cab, D.luz == null ? 1 : D.luz, (i, j) => W.valColor(M[i][j], R)); return; }
      const y0 = cab, L = []; M.forEach((v, i) => { const on = o.sel == null || o.sel === i || !D.det; v.forEach((u, j) => { const cor = W.valColor(u, R); L.push({ x: (i - (T - 1) / 2) * cx, y: y0 + (j + 0.5) * c, z: 0, w: cx * 0.86, h: c * 0.88, d: Math.min(cx, 0.4), t: 0.82 * (T > 1 ? i / (T - 1) : 0) + 0.04 * j / d, c: on ? cor : cor.lerp(W.DARK, 0.12), tip: () => `${nm ? `“${nm[i]}” · ` : ''}${um} ${j + 1} = ${W.fmt(u, 3)}`, click: o.click ? () => o.click(i) : null }); }); });
      D.onda = blocos(g, L, { luz: D.luz, onda: D.det && D.fresh }); if (o.sel != null && D.det) moldura(g, (o.sel - (T - 1) / 2) * cx, y0 + d * c / 2, cx, d * c, 0.24, '#FDE68A');
      if (nm && D.det && cab) nm.forEach((s, i) => emPe(g, s, (i - (T - 1) / 2) * cx, y0 - 0.08, 0.1, Math.min(0.32, cx * 0.8), o.sel === i ? '#FDE68A' : (o.cores ? o.cores(i) : '#C9D3F5')));
      titulo(g, D, o.nome, y0 + d * c, o.cor);
    }, tipo: 'mat', n: T, porta: i => [(i - (T - 1) / 2) * cx, cab + d * c, 0.3], pe: i => [(i - (T - 1) / 2) * cx, cab + d * c * 0.5, 0.5] }, o);
  }

  /* ---------- atenção: linha = quem pergunta, coluna = para quem olha; quanto maior o peso, mais o bloco salta ---------- */
  function att(A, o = {}) {
    const n = A.length, k = A[0].length, c = o.c || Math.min(0.56, 3.8 / Math.max(n, k)), ch = o.alto || c /* linha mais alta que larga: poucas palavras, muitos momentos */, s = Math.min(0.32, c * 0.8), sq = o.alto ? Math.min(0.55, ch * 0.5) : s, q = o.q, kn = o.k, eq = q && !o.mudo ? Math.max(...q.map(x => larg(x, sq))) + 0.1 : 0, sob = 0.12 + 0.55 * Math.max(...A[n - 1]), ek = kn && !o.mudo ? Math.max(...kn.map(x => larg(x, s))) + sob : 0, esc = new T3.Color('#1A2340');
    return comTitulo({ w: k * c + eq, h: n * ch + ek, f(g, D) {
      const cor = new T3.Color(D.corA || o.corA || '#F472B6'); // na pista, o brilho tem a cor da cabeça
      if (!D.det && n * k > 100) { const q = new T3.Group(); q.position.x = eq / 2; g.add(q); chapa(q, k, n, c, ch, ek, D.luz == null ? 1 : D.luz, (j, i) => (o.m && o.m(n - 1 - i, j) ? new T3.Color('#0B0F1E') : esc.clone().lerp(cor, Math.pow(A[n - 1 - i][j], 0.6)))); return; }
      const x0 = -(k * c) / 2 + eq / 2, y0 = ek, L = []; A.forEach((r, i) => r.forEach((a, j) => { const on = o.sel == null || o.sel === i || !D.det, dp = 0.06 + 1.1 * a, proib = o.m && o.m(i, j), cc = proib ? new T3.Color('#0B0F1E') : esc.clone().lerp(cor, Math.pow(a, 0.6)); L.push({ x: x0 + (j + 0.5) * c, y: y0 + (n - i - 0.5) * ch, z: dp / 2, w: c * 0.9, h: ch * 0.9, d: dp, t: 0.82 * (n > 1 ? i / (n - 1) : 0) + 0.04 * j / k, c: on ? cc : cc.lerp(W.DARK, 0.12), tip: () => `${q ? `“${q[i]}”` : `linha ${i + 1}`} → ${kn ? `“${kn[j]}”` : `coluna ${j + 1}`}: ${proib ? 'proibido olhar' : W.svg.pct(a)}`, click: o.click ? () => o.click(i) : null }); }));
      D.onda = blocos(g, L, { luz: D.luz, onda: D.det && D.fresh }); if (o.sel != null && D.det) moldura(g, x0 + k * c / 2, y0 + (n - o.sel - 0.5) * ch, k * c, ch, 0.1, '#FDE68A');
      if (D.det && q && !o.mudo) q.forEach((t, i) => { const l = txt(g, t, [x0 - 0.12, y0 + (n - i - 0.5) * ch, 0.05], { size: sq, color: o.sel === i ? '#FDE68A' : '#C9D3F5' }); l.center.set(1, 0.5); });
      if (D.det && kn && !o.mudo) kn.forEach((t, j) => emPe(g, t, x0 + (j + 0.5) * c, y0 - sob, 0.05, s, '#C9D3F5'));
      const g2 = new T3.Group(); g2.position.x = x0 + k * c / 2; g.add(g2); titulo(g2, D, o.nome, y0 + n * ch, o.cor || '#F472B6');
    }, tipo: 'att', n, colhe: (g, t0, calada) => { // a linha acompanhada puxa de cada coluna o quanto olhou para ela; sem ninguém acompanhado, vale a do olhar mais forte
      const lin = o.sel != null ? o.sel : A.reduce((b, r, i) => (Math.max(...r) > Math.max(...A[b]) ? i : b), 0), A1 = A[lin], x0 = -(k * c) / 2 + eq / 2, y = ek + (n - lin - 0.5) * ch, L = A1.map((a, j) => [a, j]).filter(([a, j]) => a > 0.03 && !(o.m && o.m(lin, j))).sort((a, b) => b[0] - a[0]).slice(0, 8), diz = L.slice(0, 3).map(([a, j]) => `${W.svg.pct(a)} ${kn ? `de “${kn[j]}”` : `da coluna ${j + 1}`}`).join(' + ');
      if (!calada) { W.fase(t0, `${q ? `“${q[lin]}”` : `linha ${lin + 1}`} recolhe das outras; brilho é peso`, true); W.anim(1, () => {}, () => W.conta(diz), t0); W.anim(1, () => {}, () => W.conta(''), t0 + 2100); }
      L.forEach(([a, j], i) => { const x = x0 + (j + 0.5) * c, z = 0.35 + 1.1 * a, h = W.halo(i ? '#F9A8D4' : '#FDE68A', 0.35 + 1.5 * Math.sqrt(a), 0.95); h.visible = false; g.add(h); W.anim(1500, u => { h.visible = u > 0 && u < 1; const s1 = W.ease(Math.min(1, u / 0.35)), s2 = W.ease(Math.max(0, (u - 0.35) / 0.65)); h.position.set(x + (x0 - 0.3 - x) * s2, y - 0.9 * ch * n * 0.12 * (1 - s1), z + Math.sin(Math.PI * s2) * 0.6); }, () => { h.visible = false; }, t0 + i * 90); });
      return t0 + 2200;
    }, porta: i => [-(k * c) / 2 + eq / 2, ek + (n - i - 0.5) * ch, 0.2] }, o);
  }

  /* ---------- imagem: um bloco por pixel; aceso salta ---------- */
  const corPx = v => (Array.isArray(v) ? (v[0] + v[1] + v[2] > 0.05 ? new T3.Color().setRGB(v[0], v[1], v[2], T3.SRGBColorSpace) : new T3.Color('#131B38')) : new T3.Color(v ? '#EAF0FF' : '#18224A'));
  /* ---------- foto: a cena desenhada com mais pontos do que a rede lê; uma tela por imagem, guardada na própria imagem ---------- */
  const FOTO = 320;
  // na pista de uma cabeça, a foto vai do escuro (onde ela menos olha) ao aceso na cor da cabeça (onde mais olha); o quanto o bloco salta continua sendo o peso de verdade
  const luzDe = (w, cor) => { const u = Math.pow(w, 2.2); return ['#' + new T3.Color('#070B16').lerp(new T3.Color(cor), u).getHexString(), 0.74 - 0.24 * u]; };
  function telaDe(px) { if (px.tela) return px.tela; const { o } = window.TPC.pinta(px.foto, FOTO), c = document.createElement('canvas'), x = c.getContext('2d'), d = x.createImageData(FOTO, FOTO); c.width = c.height = FOTO; for (let i = 0; i < FOTO * FOTO; i++) { for (let t = 0; t < 3; t++) d.data[i * 4 + t] = o[i * 3 + t] * 255; d.data[i * 4 + 3] = 255; } x.putImageData(d, 0, 0); return (px.tela = c); }
  const urlDe = px => px.url || (px.url = telaDe(px).toDataURL('image/jpeg', 0.92));
  // um pedaço só, num canvas de 64 pontos, guardado na própria imagem
  function retalho(px, p, np) { const m = px.retalhos || (px.retalhos = {}), k = np + ':' + p; if (m[k]) return m[k]; const c = document.createElement('canvas'), l = FOTO / np; c.width = c.height = 64; c.getContext('2d').drawImage(telaDe(px), (p % np) * l, Math.floor(p / np) * l, l, l, 0, 0, 64, 64); return (m[k] = c); }
  // o pedaço que está olhando, ampliado: fica ao lado da imagem, com a mesma moldura amarela que ele tem lá dentro
  function pedaco(px, p, o = {}) {
    const l = o.h || 2.1, np = px.length / o.corte; return comTitulo({ w: Math.max(l, 3.4), h: l, f(g, D) {
      const tx = new T3.CanvasTexture(retalho(px, p, np)); tx.colorSpace = T3.SRGBColorSpace; g.add(W.box([0, l / 2, 0.11], [l, l, 0.22], '#2A3560', { tip: `pedaço ${p + 1}, ampliado` })); const m = new T3.Mesh(new T3.PlaneGeometry(l * 0.94, l * 0.94), new T3.MeshBasicMaterial({ map: tx })); m.position.set(0, l / 2, 0.24); g.add(m); [0, 0.04, 0.08].forEach(e => moldura(g, 0, l / 2, l + e, l + e, 0.26, '#FDE68A')); titulo(g, D, o.nome, l, '#FDE68A');
    } }, o);
  }
  // Uma placa por pedaço, com o seu recorte da foto na frente. calor pinta de rosa e levanta; cor tinge (as janelas do Swin); fila põe os pedaços em ordem de leitura, em duas linhas
  function foto(px, o = {}) {
    const n = px.length, k = o.corte || (o.clicaPx ? 4 : n), np = n / k, tot = np * np, fila = o.fila, gap = o.corte ? (fila ? 0.12 : 0.1) : 0, H = o.h || 4, s = fila ? o.fila : H / np, FC = tot / 2, larguraT = fila ? FC * s : H + gap * (np - 1), altura = fila ? 2 * s : larguraT, mx = o.calor ? Math.max(1e-9, ...o.calor) : 1, mn = o.calor ? Math.min(...o.calor) : 0, X = p => (fila ? (p % FC + 0.5) * s - larguraT / 2 : (p % np) * (s + gap) + s / 2 - larguraT / 2), Y = p => (fila ? (p < FC ? 1.5 : 0.5) * s : altura - Math.floor(p / np) * (s + gap) - s / 2), m = fila ? s - gap : s;
    return comTitulo({ w: larguraT, h: altura, f(g, D) {
      const peso = p => (o.calor ? o.calor[p] / mx : 0), fundo = p => (o.corte ? 0.22 : 0.08) + peso(p) * 1.1, L = range(tot).map(p => ({ x: X(p), y: Y(p), z: fundo(p) / 2, w: m, h: m, d: fundo(p), c: new T3.Color('#2A3560').lerp(new T3.Color(D.corA || '#F472B6'), 0.8 * peso(p)), tip: () => (o.dica ? o.dica(p) : o.corte ? `pedaço ${p + 1}${o.calor ? `: ${W.svg.pct(o.calor[p])}` : ''}${o.click ? ' · clique para acompanhar' : ''}` : o.clicaPx ? 'trazer para cá' : ''), click: o.clicaPx ? () => o.clicaPx((Math.floor(p / np) + 0.5) / np, (p % np + 0.5) / np) : o.click ? () => o.click(p) : null })); const placas = blocos(g, L); if (!o.corte) { placas.material.colorWrite = placas.material.depthWrite = false; g.add(W.box([0, altura / 2, 0.11], [larguraT, altura, 0.22], '#2A3560')); } // sem cortes: um corpo só; as placas ficam invisíveis e só recebem o clique
      const pos = [], uv = [], tin = []; if (!o.corte) { const a = larguraT / 2, z = 0.25; [[-a, 0, 0, 0], [a, 0, 1, 0], [a, altura, 1, 1], [-a, 0, 0, 0], [a, altura, 1, 1], [-a, altura, 0, 1]].forEach(q => { pos.push(q[0], q[1], z); uv.push(q[2], q[3]); }); } else range(tot).forEach(p => { const x = X(p), y = Y(p), z = fundo(p) + 0.03, a = m / 2, u = (p % np) / np, v = 1 - Math.floor(p / np) / np, e = 1 / np, quad = [[x - a, y - a, u, v - e], [x + a, y - a, u + e, v - e], [x + a, y + a, u + e, v], [x - a, y - a, u, v - e], [x + a, y + a, u + e, v], [x - a, y + a, u, v]], ap = o.apaga && o.apaga(p), cj = o.cor && o.cor(p), t = ap ? ['#070B16', 0.8] : o.calor && D.corA ? p === o.sel ? null /* quem olha fica com a cor de verdade, dentro da moldura */ : luzDe((o.calor[p] - mn) / Math.max(1e-9, mx - mn), D.corA) : o.calor ? ['#F472B6', 0.72 * peso(p)] : cj ? [cj, 0.42] : null, c = t && new T3.Color(t[0]); quad.forEach(q => { pos.push(q[0], q[1], z); uv.push(q[2], q[3]); if (c) tin.push([q[0], q[1], z + 0.03, c.r, c.g, c.b, t[1]]); }); });
      const geo = new T3.BufferGeometry(); geo.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); const tx3 = new T3.CanvasTexture(telaDe(px)); tx3.colorSpace = T3.SRGBColorSpace; tx3.anisotropy = 4; g.add(new T3.Mesh(geo, new T3.MeshBasicMaterial({ map: tx3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 })));
      if (tin.length) { const q = new T3.BufferGeometry(); q.setAttribute('position', new T3.Float32BufferAttribute(tin.flatMap(t => t.slice(0, 3)), 3)); q.setAttribute('color', new T3.Float32BufferAttribute(tin.flatMap(t => t.slice(3)), 4)); g.add(new T3.Mesh(q, new T3.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -16 }))); }
      if (o.sel != null && o.corte) moldura(g, X(o.sel), Y(o.sel), m + 0.06, m + 0.06, fundo(o.sel) + 0.08, '#FDE68A');
      caixasEm(g, D, o.caixas, larguraT, 0.34); guiasEm(g, D, o.guias, larguraT, 0.4); maoEm(g, D, o.mao, larguraT, 0.5); titulo(g, D, o.nome, altura, o.cor0);
    } }, o);
  }
  // mao: [{ x, y, cor }], os lugares da foto em que a mão toca; só na parada aberta
  // guias: as duas medidas do clique, da borda até ele, com a porcentagem escrita na borda
  const guiasEm = (g, D, p, lado, z) => { if (!p || !D.det) return; const x = (p.x - 0.5) * lado, y = lado - p.y * lado, cor = '#FACC15'; [[[-lado / 2, y, z], [x, y, z]], [[x, lado, z], [x, y, z]]].forEach(l => tubo(g, l, cor, 0.035, 0.95, { seg: 2 })); [[W.svg.pct(p.x), -lado / 2, y], [W.svg.pct(p.y), x, lado]].forEach(([t, a, b]) => { const l = txt(g, t, [a, b, z + 0.1], { size: 0.34 * D.z, color: '#070B16', bg: cor, weight: 700 }); l.userData.pri = 7; l.material.depthTest = false; l.renderOrder = 8; }); };
  const maoEm = (g, D, L, lado, z) => { if (L && D.det) W.MAO.sempre(g, L.map(p => [(p.x - 0.5) * lado, lado - p.y * lado, p.cor]), z, lado * 0.36); };
  const caixasEm = (g, D, L, lado, z0) => (L || []).forEach(({ caixa: [cx, cy, w, h], cor, txt: t, tr }, q) => { const x = (cx - 0.5) * lado, y = lado - cy * lado, z = z0 + q * 0.02; if (tr) { g.add(W.line([[x - w * lado / 2, y - h * lado / 2, z], [x + w * lado / 2, y - h * lado / 2, z], [x + w * lado / 2, y + h * lado / 2, z], [x - w * lado / 2, y + h * lado / 2, z], [x - w * lado / 2, y - h * lado / 2, z]], cor, { dash: 0.12 })); } else [0, 0.035, 0.07].forEach(e => moldura(g, x, y, w * lado + e, h * lado + e, z, cor)); if (t && D.det) { const l = txt(g, t, [x, Math.min(lado + 0.1, y + h * lado / 2 + 0.24), z + 0.1], { size: 0.32 * D.z, color: '#070B16', bg: cor, weight: 700 }); l.userData.pri = 7; l.material.depthTest = false; l.renderOrder = 8; } });
  // corte: linhas a cada tantos pixels · caixas: [{ caixa: [cx, cy, w, h] em fração da imagem, cor, txt }] · calor: um peso por pedaço
  function img(px, o = {}) {
    if (px.foto && !o.pontos) return foto(px, o);
    const n = px.length, H = o.h || 4, u = H / n, k = o.corte, gap = k ? 0.12 : 0, np = k ? n / k : 1, lado = H + gap * (np - 1), at = i => (k ? Math.floor(i / k) * gap : 0) + (i + 0.5) * u - lado / 2, mx = o.calor ? Math.max(1e-9, ...o.calor) : 1;
    return comTitulo({ w: lado, h: lado, f(g, D) {
      const L = []; px.forEach((r, y) => r.forEach((v, x) => { const on = Array.isArray(v) ? v[0] + v[1] + v[2] > 0.05 : v, p = k ? Math.floor(y / k) * np + Math.floor(x / k) : 0, w = o.calor ? o.calor[p] / mx : 0, dp = (on ? 0.4 : 0.16) + (o.calor ? w * 1.1 : 0), c = corPx(v); if (o.calor) c.lerp(new T3.Color(D.corA || '#F472B6'), 0.75 * w); if (o.cor) { const q = o.cor(p); if (q) c.lerp(new T3.Color(q), on ? 0.25 : 0.4); } if (o.apaga && o.apaga(p)) c.lerp(new T3.Color('#070B16'), 0.75);
        L.push({ x: at(x), y: lado / 2 - at(y), z: dp / 2, w: u * 0.92, h: u * 0.92, d: dp, c, tip: () => (o.dica ? o.dica(y, x, p) : k ? `pedaço ${p + 1}${o.calor ? `: ${W.svg.pct(o.calor[p])}` : ''}${o.click ? ' · clique para acompanhar' : ''}` : o.clicaPx ? (on ? 'apagar' : 'acender') : `linha ${y + 1}, coluna ${x + 1}`), click: o.clicaPx ? () => o.clicaPx(y, x) : o.click ? () => o.click(p) : null }); }));
      blocos(g, L, { luz: D.luz }); if (o.sel != null && k) { const y = Math.floor(o.sel / np), x = o.sel % np, s = k * u, a = q => q * (s + gap) + s / 2 - lado / 2; moldura(g, a(x), lado / 2 - a(y), s + 0.06, s + 0.06, 0.5 + (o.calor ? 1.1 * o.calor[o.sel] / mx : 0), '#FDE68A'); }
      caixasEm(g, D, o.caixas, lado, 0.62); maoEm(g, D, o.mao, lado, 0.75);
      titulo(g, D, o.nome, lado, o.cor0);
    } }, o);
  }

  /* ---------- fichas: as palavras (ou peças) numa lista, de cima para baixo ---------- */
  function fichas(nomes, o = {}) {
    const s = 0.4, rh = Math.min(0.66, 5 / nomes.length), w = Math.max(1.5, ...nomes.map(t => larg(t, Math.min(s, rh * 0.66)))) + 0.2;
    return comTitulo({ w, h: nomes.length * rh, f(g, D) {
      const n = nomes.length; nomes.forEach((t, i) => { const y = (n - i - 0.5) * rh, on = o.sel === i, col = o.cores ? o.cores(i) : W.tokColor(i); const b = W.box([0, y, 0], [w, rh * 0.84, 0.34], col, { op: on ? 1 : 0.42, glow: on ? 0.5 : 0.2, tip: o.dica ? o.dica(i) : t, onClick: o.click ? () => o.click(i) : null }); g.add(b); if (D.det || o.sempre) { const l = txt(g, t, [0, y, 0.24], { size: Math.min(s, rh * 0.66), weight: 700, color: '#FFFFFF' }); l.userData.pri = 5; l.renderOrder = 7; if (D.det) l.material.depthTest = false; } });
      titulo(g, D, o.nome, n * rh, o.cor);
    } }, o);
  }

  // uma face plana pintada em canvas, no grupo g; pinta(contexto, largura, altura)
  function face(g, w, h, z, px, pinta) { const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w); pinta(c.getContext('2d'), c.width, c.height); const t = new T3.CanvasTexture(c), m = new T3.Mesh(new T3.PlaneGeometry(w, h), new T3.MeshBasicMaterial({ map: t, transparent: true })); t.colorSpace = T3.SRGBColorSpace; t.anisotropy = 8; m.position.z = z; g.add(m); return m; }
  /* ---------- cartas: cada ficha com o desenho do que ela é ou vai virar. L: [{ nome, cor, tela (canvas quadrado), papel }] · mini: sem o papel · cols: quantas por linha ---------- */
  function cartas(L, o = {}) {
    const cols = Math.min(L.length, o.cols || (retrato() ? 2 : L.length)), lin = Math.ceil(L.length / cols), w1 = o.mini ? 1.25 : 2.5, im = o.mini ? 1 : 1.9, h1 = o.mini ? 1.5 : 3.5, vao = 0.16, w = cols * (w1 + vao) - vao, h = lin * (h1 + vao) - vao;
    return comTitulo({ w, h, f(g, D) {
      L.forEach((c, i) => {
        const x = -w / 2 + w1 / 2 + (i % cols) * (w1 + vao), y = h - Math.floor(i / cols) * (h1 + vao) - h1 / 2, q = new T3.Group(); q.position.set(x, y, 0); g.add(q);
        q.add(W.box([0, 0, 0], [w1, h1, 0.2], '#141C3C', { glow: 0.12, tip: c.papel ? `${c.nome}: ${c.papel}` : c.nome, onClick: o.click ? () => o.click(i) : null })); moldura(q, 0, 0, w1, h1, 0.12, o.sel === i ? '#FDE68A' : c.cor);
        // desenho e texto na mesma pintura: nada afunda na carta quando a câmera olha de lado
        const u = 512 / w1; face(q, w1, h1, 0.13, 512, (k, W0, H0) => {
          k.drawImage(c.tela, (w1 - im) / 2 * u, 0.12 * u, im * u, im * u); k.textAlign = 'center'; k.textBaseline = 'middle'; const poe = (t, py, tam, cor, peso) => { k.font = `${peso} ${tam * u}px Inter, sans-serif`; k.fillStyle = cor; k.fillText(t, W0 / 2, py * u, W0 - 0.16 * u); };
          poe(c.nome, im + (o.mini ? 0.3 : 0.36), o.mini ? 0.27 : 0.42, c.cor, 800); if (!o.mini && c.papel) W.L.wrapText(c.papel, 16).slice(0, 3).forEach((t, n) => poe(t, im + 0.76 + n * 0.31, 0.28, '#EAF0FF', 500));
        });
      }); titulo(g, D, o.nome, h, o.cor);
    } }, o);
  }
  /* ---------- medidor: um valor de 0 a 1 num ponteiro ---------- */
  function pintaMedidor(x, l, v, cor) { // v nulo: ainda sem valor
    const cx = l / 2, cy = l * 0.66, r = l * 0.36, arco = (a, b, c) => { x.beginPath(); x.strokeStyle = c; x.lineWidth = l * 0.13; x.lineCap = 'butt'; x.arc(cx, cy, r, Math.PI * (1 + a), Math.PI * (1 + b)); x.stroke(); };
    x.clearRect(0, 0, l, l); arco(0, 1, '#2A3560'); if (v == null) { x.fillStyle = '#C9D3F5'; x.font = `800 ${l * 0.34}px Inter, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', cx, cy - l * 0.02); return; }
    if (v > 0) arco(0, Math.min(1, v), cor); const a = Math.PI * (1 + Math.min(1, v)); x.beginPath(); x.strokeStyle = '#FFFFFF'; x.lineCap = 'round'; x.lineWidth = l * 0.035; x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * r * 1.05, cy + Math.sin(a) * r * 1.05); x.stroke(); x.beginPath(); x.fillStyle = '#FFFFFF'; x.arc(cx, cy, l * 0.05, 0, 7); x.fill();
    x.font = `800 ${l * 0.17}px Inter, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(W.fmt(v), cx, cy + l * 0.2);
  }
  function medidor(v, o = {}) {
    const l = o.lado || 2.4; return comTitulo({ w: l, h: l * 0.92, f(g, D) {
      const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 256; const t = new T3.CanvasTexture(c), m = new T3.Mesh(new T3.PlaneGeometry(l, l), new T3.MeshBasicMaterial({ map: t, transparent: true })); t.colorSpace = T3.SRGBColorSpace; m.position.set(0, l * 0.42, 0.1); g.add(m);
      const poe = k => { pintaMedidor(x, 256, v * k, o.cor || '#4ADE80'); t.needsUpdate = true; }; poe(1); if (D.det && D.fresh) W.anim(900, k => poe(W.ease(k)), null, (D.t0 || 0) + 500); titulo(g, D, o.nome, l * 0.86, o.cor0);
    } }, o);
  }

  /* ---------- barras deitadas: [[nome, valor de 0 a 1, cor?]] ---------- */
  function barras(L, o = {}) {
    const s = o.s || 0.42, rh = o.rh || 0.72, bw = o.bw || 2.6, nw = Math.max(...L.map(r => larg(r[0], s))), pw = 1.3;
    return comTitulo({ w: nw + bw + pw, h: L.length * rh, f(g, D) {
      const x0 = -(nw + bw + pw) / 2 + nw, n = L.length; L.forEach(([t, v, cor], i) => { const y = (n - i - 0.5) * rh, w = Math.max(0.04, Math.min(1, v) * bw), col = cor || (i ? '#475580' : o.cor || '#4ADE80'); g.add(W.box([x0 + bw / 2, y, -0.12], [bw, rh * 0.56, 0.08], '#141C3C', { glow: 0.1 })); const b = W.box([x0 + w / 2, y, 0.14], [w, rh * 0.6, 0.42], col, { glow: i && !cor ? 0.12 : 0.45, tip: `${t}: ${W.svg.pct(v)}` }); g.add(b); if (D.fresh) W.anim(600, q => { const e = Math.max(0.01, W.ease(q)); b.scale.x = w * e; b.position.x = x0 + w * e / 2; }, null, 200 + i * 90);
        if (!D.det) return; const a = txt(g, t, [x0 - 0.14, y, 0.2], { size: s, weight: i ? 500 : 800, color: i && !cor ? '#C9D3F5' : col }); a.center.set(1, 0.5); a.userData.pri = 5; const p = txt(g, o.fmt ? o.fmt(v) : W.svg.pct(v), [x0 + w + 0.12, y, 0.3], { size: s * 0.9, color: '#EAF0FF' }); p.center.set(0, 0.5); p.userData.pri = 5; });
      titulo(g, D, o.nome, n * rh, o.cor);
    } }, o);
  }
  /* ---------- placar: uma linha por exemplo, com a chance dada à resposta certa: [[frase, certa, chance da certa, palpite, chance do palpite]] ---------- */
  function placar(L, o = {}) {
    // na tela em pé, a resposta desce para uma linha própria, embaixo da barra
    const pe = innerHeight > innerWidth, s = 0.44, rh = pe ? 2.2 : 1.6, bw = 3.2, y1 = pe ? 0.72 : 0.42, y2 = pe ? 0.06 : -0.24, fala = ([, ce, p, ch]) => (pe ? (ce === ch ? ce : `chute: ${ch}`) : `${ce} ${W.svg.pct(p)}${ce === ch ? '' : ` · chute: ${ch}`}`);
    const w = Math.max(pe ? 5 : 7.4, ...L.map(r => larg(r[0], s)), ...L.map(r => larg(fala(r), s * 0.86) + (pe ? 0 : 3.6)));
    return comTitulo({ w, h: L.length * rh, f(g, D) { const n = L.length; L.forEach((r, i) => { const [fr, ce, p, ch] = r, y = (n - i - 0.5) * rh, x0 = -w / 2, col = ce === ch ? '#4ADE80' : '#F87171', diz = (t, x, yy, sz, c, pw) => { const l = txt(g, t, [x, yy, 0.2], { size: sz, weight: pw || 500, color: c }); l.center.set(0, 0.5); l.userData.pri = 5; }; diz(fr, x0, y + y1, s, '#EAF0FF', 600); g.add(W.box([x0 + bw / 2, y + y2, -0.1], [bw, 0.34, 0.08], '#141C3C', { glow: 0.1 })); g.add(W.box([x0 + Math.max(0.05, p * bw) / 2, y + y2, 0.12], [Math.max(0.05, p * bw), 0.36, 0.4], col, { glow: 0.45, tip: `chance dada a “${ce}”: ${W.svg.pct(p)}` })); if (pe) { diz(W.svg.pct(p), x0 + bw + 0.2, y + y2, s * 0.86, col); diz(fala(r), x0, y - 0.6, s * 0.86, col); } else diz(fala(r), x0 + bw + 0.2, y + y2, s * 0.86, col); }); titulo(g, D, o.nome, n * rh, o.cor); } }, o);
  }
  /* ---------- cartão: uma imagem com até duas linhas de texto embaixo: [[texto, cor]] ---------- */
  function cartao(px, L, o = {}) {
    const p = img(px, Object.assign({ h: 3.4 }, o)), s = retrato() ? 0.44 : 0.5, w = Math.max(p.w, ...L.map(l => larg(l[0], s))) + 0.3, b = L.length * 0.72 + 0.2;
    return { w, h: p.h + b, f(g, D) { const q = new T3.Group(); q.position.y = b; g.add(q); p.f(q, D); L.forEach(([t, c], i) => { txt(g, t, [0, b - 0.5 - i * 0.72, 0.2], { size: s, weight: i ? 600 : 800, color: c, depthTest: false }).userData.pri = 6; }); } };
  }
  const sinal = s => ({ w: 0.8, h: 1, sinal: s, f(g, D) { if (D.det) txt(g, D.empilha && s === '→' ? '↓' : s, [0, 0.5, 0], { size: 0.8, mono: false, color: '#8A94B8' }); } });
  const livre = (w, h, f) => ({ w, h, f });

  /* ---------- tropa: um pontinho por palavra ou pedaço, todos andando juntos na formação da frase ou da imagem; o acompanhado é amarelo ----------
     { n, cols, sel, antes, foto }: antes = quantos vêm na frente, fora da grade ([CLS]) · foto = a imagem de onde saíram: aí cada um é um quadradinho com a cor do seu pedaço, e a grade anda de frente para a câmera */
  /* A tropa é a própria entrada andando: a imagem já cortada nos pedaços que a rede lê, a frase palavra por palavra, o som em faixas de tempo. Quem se acompanha leva a moldura amarela.
     t: { n, cols, antes (quantos vêm antes, como o [CLS]), foto (imagem), som (espectro), nomes (textos; com foto, os que passam de cols² são palavras ao lado dela), sel } */
  const PT = 128, desenhos = new WeakMap(); // PT: pontos do desenho por unidade do mapa
  function desenho(t) {
    if (desenhos.has(t)) return desenhos.get(t);
    const a = t.antes || 0, { cv, g: x } = W.papel(), H = t.icones ? 1.24 : t.foto ? 1.7 : t.som ? 0.95 : 0.56, C = [], fonte = '700 48px Inter, sans-serif', ficha = (i, s, X, Y) => { x.font = fonte; const w = x.measureText(s).width / PT + 0.26; C.push({ i, s, x: X, y: Y, w, h: 0.5 }); return w + 0.08; };
    let X = 0.06, k = 0; for (; k < a; k++) X += ficha(k, (t.nomes || [])[k] || '[CLS]', X, H / 2 - 0.25);
    if (t.foto) { const u = (H - 0.12) / t.cols; range(t.cols * t.cols).forEach(j => C.push({ i: a + j, j, x: X + (j % t.cols) * u, y: 0.06 + Math.floor(j / t.cols) * u, w: u, h: u })); X += u * t.cols + 0.1; k = a + t.cols * t.cols; }
    if (t.som) { const n = t.n - a, u = 3.4 / n; range(n).forEach(j => C.push({ i: a + j, som: j, x: X + j * u, y: 0.06, w: u, h: H - 0.12 })); X += 3.4; k = t.n; }
    if (t.icones) { t.icones.forEach((tela, i) => C.push({ i, tela, x: X + i * 1.12, y: 0.06, w: 1.06, h: H - 0.12 })); X += t.icones.length * 1.12; k = t.n; }
    if (k < t.n) { const L = t.foto ? 3 : 1, por = Math.ceil((t.n - k) / L), X0 = X; for (let l = 0; k < t.n; l++) { let q = X0; for (let c = 0; c < por && k < t.n; c++, k++) q += ficha(k, String((t.nomes || [])[k] || '·'), q, t.foto ? 0.06 + l * 0.54 : (H - 0.5) / 2); X = Math.max(X, q); } }
    const w = X + 0.06; cv.width = Math.ceil(w * PT); cv.height = Math.ceil(H * PT); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = fonte;
    const caixa = (c, e) => { x.beginPath(); x.roundRect((c.x + e) * PT, (c.y + e) * PT, (c.w - 2 * e) * PT, (c.h - 2 * e) * PT, Math.min(c.w, c.h) * PT * 0.16); }, foto = t.foto && telaDe(t.foto), p = t.foto && foto.width / t.cols, passo = t.som && t.som.length / (t.n - a);
    C.forEach(c => { const e = c.s ? 0.02 : c.tela ? 0.03 : c.w * 0.05; x.save(); caixa(c, e); if (c.tela) { x.fillStyle = '#0B1124'; x.fill(); const l = 0.8, m = (c.w - l) / 2, nm = String(t.nomes[c.i]); x.drawImage(c.tela, (c.x + m) * PT, (c.y + 0.06) * PT, l * PT, l * PT); x.font = '700 27px Inter, sans-serif'; x.fillStyle = '#FFFFFF'; x.fillText(nm, (c.x + c.w / 2) * PT, (c.y + c.h - 0.13) * PT, (c.w - 0.1) * PT); } else if (c.s) { x.fillStyle = c.i === t.sel ? '#3A3414' : '#1B2550'; x.fill(); x.fillStyle = '#FFFFFF'; x.fillText(c.s, (c.x + c.w / 2) * PT, (c.y + c.h / 2) * PT + 3); } else { x.clip(); if (c.j != null) x.drawImage(foto, (c.j % t.cols) * p, Math.floor(c.j / t.cols) * p, p, p, c.x * PT, c.y * PT, c.w * PT, c.h * PT); else { const l = t.som[Math.floor(c.som * passo)], h = c.h / l.length; l.forEach((v, q) => { x.fillStyle = '#' + brasa(Math.max(0, Math.min(1, (v + 1) / 2))).getHexString(); x.fillRect(c.x * PT, (c.y + c.h - (q + 1) * h) * PT, c.w * PT, h * PT + 1); }); } } x.restore(); });
    const s = C.find(c => c.i === t.sel); if (s) { x.lineWidth = 8; x.strokeStyle = '#FDE047'; caixa(s, s.s ? 0.035 : 0); x.stroke(); }
    const d = { cv, w, h: H }; desenhos.set(t, d); return d;
  }
  function tropa(g, t, esc = 1) {
    const d = desenho(t), map = d.map || (d.map = new T3.CanvasTexture(d.cv)), h = d.h * esc, m = new T3.Mesh(new T3.PlaneGeometry(d.w * esc, h), new T3.MeshBasicMaterial({ map, alphaTest: 0.4, side: T3.DoubleSide })); map.colorSpace = T3.SRGBColorSpace; map.anisotropy = 4;
    m.geometry.translate(0, h / 2, 0); m.geometry.rotateX(-0.2); Object.assign(m.userData, { nofit: true, tropa: true, alto: h }); m.frustumCulled = false; g.add(m); return m;
  }

  /* ---------- tubos ---------- */
  const curva = (a, m, b) => range(25).map(q => { const t = q / 24; return a.map((_, x) => (1 - t) * (1 - t) * a[x] + 2 * t * (1 - t) * m[x] + t * t * b[x]); });
  function tubo(g, P, color, w, op, o = {}) {
    const m = new T3.Mesh(new T3.TubeGeometry(new T3.CatmullRomCurve3(P.map(p => new T3.Vector3(...p)), false, 'catmullrom', 0.1), o.seg || 28, w, o.lados || 7), o.corre ? W.corrente(color, op, o.corre) : new T3.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false })); g.add(m);
    if (o.delay != null) { const n = m.geometry.index.count; W.anim(o.ms || 700, t => m.geometry.setDrawRange(0, Math.max(0, Math.floor(n * W.ease(t) / 3) * 3)), null, o.delay); } return m;
  }

  // junta peças numa fileira (ou em várias, no celular em pé), centradas na altura
  function fileira(pecas, max = Infinity, gap = 0.75) {
    const L = [[]]; let x = 0; pecas.forEach(p => { if (L[L.length - 1].length && x + p.w > max && !p.sinal) { L.push([]); x = 0; } L[L.length - 1].push(p); x += p.w + gap; });
    const ws = L.map(l => l.reduce((s, p) => s + p.w + gap, -gap)), hs = L.map(l => Math.max(...l.map(p => p.h)) + 1), w = Math.max(...ws), h = hs.reduce((a, b) => a + b, 0), lugar = i => { let px = -ws[0] / 2; for (let j = 0; j < i; j++) px += L[0][j].w + gap; const p = L[0][i]; return p && { x: px + p.w / 2, w: p.w, topo: h - hs[0] + (hs[0] - 1 + p.h) / 2 }; }; // lugar: onde fica a peça i da primeira linha
    return { w, h, lugar, f(g, D) {
      const conta = !!(D.det && D.fresh && D.conta), C = []; let y = h, t = D.t0 || 0, ante = null;
      L.forEach((l, r) => { y -= hs[r]; let px = -ws[r] / 2; l.forEach((p, i) => {
        const q = new T3.Group(), E = Object.assign({}, D, { empilha: L.length > 1 && i === l.length - 1 && r < L.length - 1 }); q.position.set(px + p.w / 2, y + (hs[r] - 1 - p.h) / 2, 0); g.add(q); px += p.w + gap; p.f(q, E);
        if (!conta) { if (D.fresh) { q.scale.setScalar(0.01); W.anim(420, u => q.scale.setScalar(Math.max(0.01, W.ease(u))), null, 120 * i + 200 * r); } return; }
        // a conta em ordem: cada peça surge palavra por palavra (ou linha por linha), e o que surge vem do que já estava lá
        if (p.sinal) { q.scale.setScalar(0.01); W.anim(260, u => q.scale.setScalar(Math.max(0.01, W.ease(u))), null, t); t += 160; return; }
        const ms = E.onda ? Math.min(1700, 520 + 110 * (p.n || 6)) : 480, liga = ante && p.porta && ante.p.n === p.n && !D.pista ? ante : null, t0 = t + (liga ? 300 : 0), nome = p.nome || p.chama || 'a etapa';
        if (!D.calada) W.fase(t, (D.pista || '') + (p.tipo !== 'att' && !C.length ? `entra: ${nome}` : p.tipo === 'att' ? `${nome}: linha é quem olha; alto é olhar forte` : `surge: ${nome}${p.tipo === 'mat' && p.n > 1 ? ', coluna por coluna' : ''}`));
        if (E.onda) { const u = E.onda.material.userData.uni.onda, resto = q.children.filter(o => o !== E.onda); u.value = 0; resto.forEach(o => { o.visible = false; }); W.anim(1, () => {}, () => resto.forEach(o => { o.visible = true; }), t0); W.anim(ms, k => { u.value = k * 1.12; }, () => { u.value = 9; }, t0); }
        else { q.scale.setScalar(0.01); W.anim(ms, k => q.scale.setScalar(Math.max(0.01, W.ease(k))), null, t0); }
        if (liga) range(p.n).forEach(k => faisca(g, liga.q, liga.p.porta(k), q, p.porta(k), p.cor || '#BFD4FF', t0 - 300 + ms * 0.8 * (p.n > 1 ? k / (p.n - 1) : 0), 480));
        C.push(p); if (p.porta) ante = { p, q }; t = t0 + ms * 0.92; if (p.colhe) t = p.colhe(q, t + 120, D.calada);
      }); });
      if (conta && C.length) D.fim = t + 300;
    } };
  }
  /* ---------- pistas: as cabeças de uma atenção trabalhando ao mesmo tempo, uma pista por cabeça, em degraus (a de cima fica atrás, para nada se cobrir) ----------
     antes: as peças que todas recebem · L: [{ nome, cor, pecas, on, dica, click }] · on = a cabeça acompanhada · o.vira: a fileira anda para a esquerda, então a entrada fica à direita. o.passo e o.y0: a altura das pistas da parada vizinha, para o trilho seguir reto. Devolve também onde cada pista passa (ys, zs, x0, x1), para o caminho do mapa se abrir nelas */
  function pistas(antes, L, o = {}) {
    const n = L.length, pe = o.pe, alt = Math.min(11, 5.4 + 1.6 * n), F = L.map(l => fileira(l.pecas)), sinalH = 1.05, hF = Math.max(...F.map(f => f.h)) - (L.some(l => l.pecas.some(p => p.nome)) ? 0 : 0.8), wF = Math.max(...F.map(f => f.w)), passo = o.passo || Math.min(alt / n, hF + sinalH), e = Math.min(1, (passo - sinalH) / hF), wl = Math.max(wF * e, larg('cabeça 1', 0.5)) + 0.5, dz = Math.min(1.4, 3.6 / Math.max(1, n - 1));
    const A = antes.length ? fileira(antes.filter(p => !p.sinal), pe ? 9 : 20) : null, vao = 2.2 + 0.4 * n, w = !A ? wl : pe ? Math.max(wl, A.w) : A.w + vao + wl, hl = passo * n, h = !A ? hl + (o.y0 || 0) : pe ? hl + A.h : Math.max(hl, A.h), lado = o.vira ? -1 : 1, xl = A && !pe ? lado * (w / 2 - wl / 2) : 0, y0 = o.y0 != null ? o.y0 : A && !pe ? (h - hl) / 2 : 0, ys = L.map((_, i) => y0 + (n - 1 - i) * passo + sinalH), zs = L.map((_, i) => -(n - 1 - i) * dz);
    const porto = (i, nome) => { const j = L[i].pecas.findIndex(p => p.nome === nome), q = j < 0 ? null : F[i].lugar(j); return q && { x: xl + q.x * e, w: q.w * e, y: ys[i] + q.topo * e, z: zs[i] }; }; // onde uma ligação de fora encosta na peça
    return { w, h, ys, zs, passo, y0, porto, x0: xl - wl / 2, x1: xl + wl / 2, f(g, D) {
      const conta = !!(D.det && D.fresh && D.conta), ya = A && pe ? hl + 0.2 : 0, /* a entrada fica no chão, em cima do caminho que se abre logo depois dela */ xa = !A || pe ? 0 : lado * (-w / 2 + A.w / 2), tz = Math.min(1.9, ...L.flatMap(l => l.pecas.filter(p => p.nome).map((p, _, a) => Math.max(1, (p.w * (a.length > 1 ? 1 : 1.7) + 0.5) / larg(p.nome, 0.42))))); let t = 0, fim = 0;
      if (A) { const q = new T3.Group(), E = Object.assign({}, D); q.position.set(xa, ya, pe ? zs[0] : 0); g.add(q); A.f(q, E); if (E.fim) fim = t = E.fim - 100; }
      const voz = Math.max(0, L.findIndex(l => l.on)); if (conta) W.fase(t, `a mesma entrada vai para as ${n} cabeças`, true);
      L.forEach((l, i) => {
        const cor = l.cor, q = new T3.Group(), c = new T3.Group(), chao = W.placa(wl, 0.1, 1.3, cor, { forca: D.det ? (l.on ? 1 : 0.5) : 0.7, sombra: wl * 0.42, fundo: 0.3 }); q.position.set(xl, ys[i], zs[i]); g.add(q); chao.position.set(0, -0.06, 0.25); q.add(chao); if (l.dica) { chao.userData.tip = l.dica; if (l.click) chao.userData.onClick = l.click; W.pickables.push(chao); }
        if (D.det) { const s = txt(q, l.nome, [-wl / 2 + larg(l.nome, 0.46 * Math.min(1.5, D.z)) / 2, -0.42, 0.95], Object.assign({ size: 0.46 * Math.min(1.5, D.z), mono: false, weight: 700 }, l.on ? { color: '#070B16', bg: cor } : { color: cor })); s.userData.pri = 8; s.material.depthTest = false; s.renderOrder = 9; if (l.click) { s.userData.tip = l.dica; s.userData.onClick = l.click; W.pickables.push(s); } }
        c.scale.setScalar(e); q.add(c); const E = Object.assign({}, D, { z: D.z * Math.max(1, Math.min(tz, 0.9 / e)), t0: conta ? t + 420 : 0, pista: `nas ${n} cabeças · `, calada: i !== voz, corA: cor }); F[i].f(c, E); if (E.fim) fim = Math.max(fim, E.fim);
        // o caminho do mapa já se abre nas pistas: aqui só passa um brilho por cabeça, para não desenhar a mesma ligação duas vezes
        if (A && conta) { const de = new T3.Group(), para = new T3.Group(); de.position.set(xa, ya + A.h / 2 - 0.5, 0.3); para.position.set(xl, ys[i] + hF * e / 2, zs[i]); faisca(g, de, [0, 0, 0], para, [0, 0, 0], cor, t, 620); }
      });
      if (conta) D.fim = fim;
    } };
  }
  /* ---------- uma soma de vetores de perto: uma coluna por vetor, um número por linha. V: [[números, nome, cor, sinal antes dela]]; as que vêm de '=' em diante são resultado e surgem linha por linha ----------
     o.vetor = o índice de quem está na conta, para a moldura amarela */
  function vetores(V, o = {}) {
    const d = Math.min(8, V[0][0].length), ch = 0.62, cw = 1.75, vao = 0.75, /* 8 números que se leem valem mais que 32 que não: a legenda diz que são só os de baixo da tabela */ n = V.length, w = n * cw + (n - 1) * vao, R = W.maxAbs(V.map(v => v[0])), de = V.findIndex(v => v[3] === '='), X = i => -w / 2 + cw / 2 + i * (cw + vao), h = d * ch, sobra = V[0][0].length - d;
    return { w, h: h + (sobra ? 0.5 : 0), tipo: 'vetores', V, n, f(g, D) {
      const b = sobra ? 0.5 : 0; if (!D.det) { V.forEach((v, i) => { const q = new T3.Group(); q.position.x = X(i); g.add(q); chapa(q, 1, d, cw, ch, b, D.luz == null ? 1 : D.luz, (_, j) => W.valColor(v[0][j], R)); }); return; }
      const px = 46, pw = Math.round(px * cw / ch), cv = document.createElement('canvas'), x = cv.getContext('2d'); cv.width = pw * n; cv.height = px * d; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 ${px * 0.62}px Inter, sans-serif`;
      V.forEach((v, i) => { for (let j = 0; j < d; j++) { x.fillStyle = W.valColor(v[0][j], R).getStyle(); x.fillRect(i * pw + 2, (d - 1 - j) * px + 2, pw - 4, px - 4); x.fillStyle = '#FFFFFF'; x.fillText(W.fmt(v[0][j]), (i + 0.5) * pw, (d - 0.5 - j) * px + 2); } });
      const map = new T3.CanvasTexture(cv), mat = new T3.MeshBasicMaterial({ map, transparent: true }), res = []; map.colorSpace = T3.SRGBColorSpace; map.anisotropy = 4;
      V.forEach((v, i) => { g.add(W.box([X(i), b + h / 2, 0], [cw, h, 0.3], '#141C3C', { glow: 0.1 })); const pos = [], uv = []; range(d).forEach(k => { const j = d - 1 - k, y0 = b + j * ch, y1 = y0 + ch, a = X(i) - cw / 2, c = a + cw, u0 = i / n, u1 = (i + 1) / n, v0 = j / d, v1 = (j + 1) / d; [[a, y0, u0, v0], [c, y0, u1, v0], [c, y1, u1, v1], [a, y0, u0, v0], [c, y1, u1, v1], [a, y1, u0, v1]].forEach(q => { pos.push(q[0], q[1], 0.17); uv.push(q[2], q[3]); }); }); // de cima para baixo, na ordem em que surgem
        const q = new T3.BufferGeometry(); q.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); const m = new T3.Mesh(q, mat); m.userData.tip = t => { const j = d - 1 - Math.floor(t.faceIndex / 2); return `${v[1]} · número ${j + 1} = ${W.fmt(v[0][j], 3)}`; }; W.pickables.push(m); g.add(m); if (de >= 0 && i >= de) res.push(m);
        const l = txt(g, v[1], [X(i), b + h + 0.36, 0.1], { size: Math.min(0.42 * D.z, (cw + vao * 0.8) / (Math.max(...V.map(q => q[1].length)) * 0.56)), mono: false, weight: 700, color: v[2] }); l.userData.pri = 6; l.renderOrder = 7; if (v[3]) txt(g, v[3], [X(i) - (cw + vao) / 2, b + h / 2, 0.2], { size: 0.72, mono: false, weight: 700, color: '#EAF0FF' }).userData.pri = 7; });
      const e = de < 0 ? n : de; moldura(g, (X(0) + X(e - 1)) / 2, b + h / 2, X(e - 1) - X(0) + cw + 0.16, h + 0.16, 0.2, '#FDE68A', 0.75); if (sobra) txt(g, `os ${d} números de baixo, de ${d + sobra}`, [0, 0.12, 0.3], { size: 0.36 * D.z, mono: false, color: '#A9B4D6' }).userData.pri = 4;
      g.userData.res = res;
    }, colhe(g, t0, calada) { // a conta, um número por vez
      const res = g.userData.res || [], ms = 190, marca = W.box([0, 0, 0.19], [w + 0.2, ch, 0.02], '#FDE68A', { op: 0.22 }); marca.visible = false; g.add(marca); const b = sobra ? 0.5 : 0;
      if (!calada) W.fase(t0, `soma${o.de ? ` ${o.de}` : ''}: número com número`, true);
      W.anim(ms * d, u => { const k = Math.min(d, Math.floor(u * d + 1e-6)), j = d - 1 - Math.min(k, d - 1); res.forEach((m, i) => m.geometry.setDrawRange(0, (i ? (u >= 1 ? d : 0) : k) * 6)); marca.visible = u > 0 && u < 1; marca.position.y = b + (j + 0.5) * ch; if (!calada && marca.visible) W.conta(`número ${j + 1}: ${V.slice(0, de).map(v => W.fmt(v[0][j])).join(' + ')} = ${W.fmt(V[de][0][j])}`); }, () => { marca.visible = false; res.forEach(m => m.geometry.setDrawRange(0, Infinity)); if (!calada) W.conta(''); }, t0);
      return t0 + ms * d + 200;
    } };
  }
  /* ---------- contas em ordem: cada uma com o seu número e o seu título; lado a lado no computador, uma embaixo da outra em pé. L: [{ nome, pecas, pe (o que são linhas e colunas) }] ---------- */
  // o.grade: [[0, 1], [2]] empilha as contas em colunas, para a parada caber maior na tela
  function contas(L, o = {}) {
    if (o.grade) { const C = o.grade.map(c => contas(c.map(i => L[i]), { pe: true })), vao = 1.5, w = C.reduce((a, c) => a + c.w + vao, -vao), h = Math.max(...C.map(c => c.h)); return { w, h, f(g, D) { let x = -w / 2, t = D.t0 || 0; C.forEach(c => { const q = new T3.Group(), E = Object.assign({}, D, { t0: t }); q.position.set(x + c.w / 2, (h - c.h) / 2, 0); x += c.w + vao; g.add(q); c.f(q, E); if (E.fim) t = D.fim = E.fim; }); } }; }
    const F = L.map(l => fileira(l.pecas, Infinity, 0.5)), topo = 0.95, base = 1, vao = o.pe ? 0.5 : 1.7, W1 = F.map((f, i) => Math.max(f.w, larg(L[i].nome, 0.5))), H1 = F.map(f => f.h + topo + base), w = o.pe ? Math.max(...W1) : W1.reduce((a, b) => a + b + vao, -vao), h = o.pe ? H1.reduce((a, b) => a + b + vao, -vao) : Math.max(...H1);
    return { w, h, f(g, D) {
      let x = -w / 2, y = h, t = D.t0 || 0, fim = 0; F.forEach((f, i) => {
        const q = new T3.Group(); if (o.pe) { y -= H1[i]; q.position.set(0, y + base, 0); y -= vao; } else { q.position.set(x + W1[i] / 2, base, 0); x += W1[i] + vao; } g.add(q); const E = Object.assign({}, D, { t0: t }); f.f(q, E); if (E.fim) { t = E.fim + 150; fim = E.fim; }
        if (!D.det) return; const s = Math.min(0.5 * D.z, (W1[i] + 0.8) / (L[i].nome.length * 0.56)), a = txt(q, L[i].nome, [0, f.h + 0.45, 0], { size: s, mono: false, weight: 800, color: '#FFFFFF' }); a.userData.pri = 8; a.renderOrder = 7; if (L[i].pe) txt(q, L[i].pe, [0, -0.6, 0.6], { size: Math.min(0.34 * D.z, (W1[i] + 0.8) / (L[i].pe.length * 0.52)), mono: false, color: '#A9B4D6' }).userData.pri = 5;
      }); if (fim) D.fim = fim;
    } };
  }
  // seta com o que acontece no caminho escrito em cima: W_O, ReLU…
  const seta = s => ({ w: Math.max(1, larg(s, 0.5)), h: 1.1, sinal: '→', f(g, D) { if (!D.det) return; txt(g, '→', [0, 0.4, 0], { size: 0.8, mono: false, color: '#8A94B8' }); txt(g, s, [0, 1, 0], { size: 0.4 * D.z, mono: false, weight: 700, color: '#C9D3F5' }).userData.pri = 5; } });
  // as cabeças coladas numa tabela só: a barra ao lado diz de que cabeça veio cada faixa de números
  function coladas(M, cores, o = {}) {
    const p = mat(M, o), d = M[0].length, dh = d / cores.length; return Object.assign({}, p, { w: p.w + 0.5, f(g, D) { const q = new T3.Group(); p.f(q, D); q.children.slice().forEach(m => { m.position.x += 0.25; g.add(m); }); const topo = p.porta(0)[1], pe = topo - d * (topo - p.pe(0)[1]) * 2 / d, u = (topo - pe) / d; cores.forEach((cor, i) => g.add(W.box([-p.w / 2 - 0.02, pe + (i + 0.5) * dh * u, 0.1], [0.2, dh * u * 0.94, 0.3], cor, { glow: 0.5, tip: `veio da cabeça ${i + 1}` }))); } });
  }
  // um brilho que sai de uma peça e vira a coluna da outra
  function faisca(g, qa, a, qb, b, cor, delay, dur) {
    const h = W.halo(cor, 0.8, 0.95), A = qa.position.clone().add(new T3.Vector3(...a)), B = qb.position.clone().add(new T3.Vector3(...b)), alto = 0.4 + A.distanceTo(B) * 0.12; h.visible = false; g.add(h);
    W.anim(dur, k => { h.visible = k > 0 && k < 1; const u = W.ease(k); h.position.lerpVectors(A, B, u); h.position.y += Math.sin(Math.PI * u) * alto; h.position.z += 0.3 + Math.sin(Math.PI * u) * 0.8; }, () => { h.visible = false; }, delay);
  }

  /* ---------- peças do SAM, do DiT e do Whisper ---------- */
  // uma imagem que não veio de uma receita de cena: amplia os 32 × 32 pontos com suavidade
  function pintada(g) { const n = g.length, a = document.createElement('canvas'), b = document.createElement('canvas'), x = a.getContext('2d'), y = b.getContext('2d'), d = x.createImageData(n, n); a.width = a.height = n; b.width = b.height = FOTO; g.forEach((l, i) => l.forEach((p, j) => { const q = (i * n + j) * 4; for (let t = 0; t < 3; t++) d.data[q + t] = 255 * Math.max(0, Math.min(1, p[t])); d.data[q + 3] = 255; })); x.putImageData(d, 0, 0); y.imageSmoothingEnabled = true; y.imageSmoothingQuality = 'high'; y.drawImage(a, 0, 0, FOTO, FOTO); const px = g.map(l => l); px.foto = {}; px.tela = b; return px; }
  // recorte: o que está dentro da máscara fica aceso, com contorno na cor dada. z = notas numa grade menor, ampliadas ponto a ponto. L aceita várias máscaras: [[notas, cor]]
  function recorte(px, L, o = {}) {
    const N = FOTO, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = N; x.drawImage(telaDe(px), 0, 0); const im = x.getImageData(0, 0, N, N), D = im.data, den = new Uint8Array(N * N), cor = new T3.Color();
    L.forEach(([z, hexa], q) => { const n = Math.sqrt(z.length), at = (i, j) => z[Math.max(0, Math.min(n - 1, i)) * n + Math.max(0, Math.min(n - 1, j))]; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const v = (i + 0.5) / N * n - 0.5, u = (j + 0.5) / N * n - 0.5, a = Math.floor(v), b = Math.floor(u), f = v - a, h = u - b; if ((at(a, b) * (1 - h) + at(a, b + 1) * h) * (1 - f) + (at(a + 1, b) * (1 - h) + at(a + 1, b + 1) * h) * f > 0) den[i * N + j] = q + 1; } });
    const tons = L.map(([, h]) => { cor.set(h); const s = cor.getHexString(); return [0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16)); });
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const p = i * N + j, q = p * 4, m = den[p]; let borda = false; if (m) for (const [a, b] of [[-3, 0], [3, 0], [0, -3], [0, 3]]) { const y = i + a, w = j + b; if (y < 0 || w < 0 || y >= N || w >= N || den[y * N + w] !== m) { borda = true; break; } } for (let t = 0; t < 3; t++) D[q + t] = borda ? tons[m - 1][t] : m ? D[q + t] * (1 - (o.tinge || 0)) + tons[m - 1][t] * (o.tinge || 0) : D[q + t] * (o.fundo == null ? 0.3 : o.fundo); }
    x.putImageData(im, 0, 0); const r = px.map(l => l); r.foto = px.foto; r.tela = c; return r;
  }
  // espectrograma em relevo: o tempo anda para a direita, os agudos ficam em cima, e o som forte salta. calor: um peso por quadro (acende onde alguém está ouvindo)
  const brasa = v => { const a = new T3.Color('#141B3A'), b = new T3.Color('#C2410C'), c = new T3.Color('#FDE68A'); return v < 0.55 ? a.lerp(b, v / 0.55) : b.lerp(c, (v - 0.55) / 0.45); };
  function relevo(M, o = {}) {
    const n = M.length, k = M[0].length, L = o.w || 7.4, u = L / n, a = (o.h || 3) / k, mx = o.calor ? Math.max(...o.calor) : 1;
    return comTitulo({ w: L, h: k * a, f(g, D) { const Q = []; M.forEach((l, i) => l.forEach((v, j) => { const e = Math.max(0, Math.min(1, (v + 1) / 2)), w = o.calor ? o.calor[Math.floor(i / n * o.calor.length)] / mx : 1, d = 0.06 + 0.85 * e * e, c = brasa(e); if (o.calor) c.lerp(new T3.Color('#0B1124'), 0.82 * (1 - w)); Q.push({ x: (i - (n - 1) / 2) * u, y: (j + 0.5) * a, z: d / 2, w: u * 0.94, h: a * 0.92, d, t: 0.85 * i / n, c, tip: () => `quadro ${i + 1}, faixa ${j + 1}`, click: o.click ? () => o.click(i) : null }); })); D.onda = blocos(g, Q, { luz: D.luz, onda: D.det && D.fresh }); if (o.sel != null && D.det) moldura(g, (o.sel - (n - 1) / 2) * u, k * a / 2, u * 1.3, k * a, 1, '#FDE68A'); titulo(g, D, o.nome, k * a, o.cor); }, n }, o);
  }
  // a onda do som: uma barra por trecho, com a altura do ponto mais forte
  function onda(y, o = {}) { const n = o.n || 90, L = o.w || 6.4, H = o.h || 2.6, p = Math.floor(y.length / n), A = range(n).map(i => { let m = 0; for (let j = i * p; j < (i + 1) * p; j++) m = Math.max(m, Math.abs(y[j])); return m; }), mx = Math.max(1e-6, ...A); return comTitulo({ w: L, h: H, f(g, D) { D.onda = blocos(g, A.map((v, i) => ({ x: (i - (n - 1) / 2) * L / n, y: H / 2, z: 0.1, w: L / n * 0.62, h: Math.max(0.04, v / mx * H), d: 0.22, t: 0.85 * i / n, c: new T3.Color(o.corA || '#38BDF8') })), { luz: D.luz, onda: D.det && D.fresh }); titulo(g, D, o.nome, H, o.cor); }, n }, o); }

  W.P3 = { retalho, telaDe, pintada, recorte, relevo, onda, brasa, blocos, mat, att, img, pedaco, face, cartas, medidor, pintaMedidor, urlDe, fichas, barras, placar, cartao, sinal, livre, tropa, desenho, tubo, curva, moldura, reserva, emPe, fileira, pistas, vetores, contas, seta, coladas, retrato, larg, corPx };
})();
