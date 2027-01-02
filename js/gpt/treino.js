/* Transformer 3D — "Treino": o filme do aprendizado. O treino que rodou na abertura guardou retratos do modelo (W.S.train.film);
   uma linha do tempo única, com a curva de erro real, comanda as quatro cenas. Nada é ilustrativo: até a montanha do erro
   é calculada com o modelo e as frases de treino. */
(function () {
  'use strict';
  const { E, M, T3 } = W, N = window.TPN, V = M.VOCAB, COL = W.COL, fmt = W.fmt, { txt } = W.H, range = n => [...Array(n).keys()];
  const lines = () => M.corpus(), OK = '#4ADE80', BAD = '#F87171';
  const S = { f: null, play: false, line: 0, word: 'gato', film: null, drop: null };
  let fonte = null; // o filme de outro modelo (modelos.js); null = o do GPT
  const doTreino = () => fonte || W.S.train, film = () => (doTreino() && doTreino().film) || null, retrato = () => innerWidth <= 760 && innerHeight > innerWidth;
  const at = () => Math.max(0, Math.min(film().length - 1, S.f)), mix = (a, b, t) => '#' + new T3.Color(a).lerp(new T3.Color(b), Math.max(0, Math.min(1, t))).getHexString();
  const pct = p => fmt(p * 100, p > 0 && p < 0.01 ? 1 : 0) + '%';
  let upd = null, bar = null, calc = null; // o que a cena atual redesenha quando o tempo anda; a barra; a conta da montanha em andamento

  function countParams() { const m = W.S.model; let n = 0; const walk = o => { if (Array.isArray(o)) o.forEach(walk); else if (typeof o === 'number') n++; else if (o && typeof o === 'object') Object.entries(o).forEach(([k, v]) => { if (k !== 'cfg' && !(k === 'Wout' && W.FLAGS.tie)) walk(v); }); }; walk(m); return n.toLocaleString('pt-BR'); }

  /* ---------- linha do tempo ---------- */
  const stepAt = f => { const F = film(), i = Math.floor(f), a = F[i], b = F[Math.min(F.length - 1, i + 1)]; return Math.round(a.step + (b.step - a.step) * (f - i)); };
  const lossAt = f => { const L = doTreino().losses; return L[Math.min(L.length - 1, stepAt(f))]; };
  function setF(f, user) { S.f = Math.max(0, Math.min(film().length - 1, f)); if (user) S.play = false; if (upd) upd(at()); if (bar) bar(); }
  function hook(now, dt) { if (!S.play || !film()) return; const f = S.f + dt * 5 * W.S.speed; if (f >= film().length - 1) { S.play = false; setF(film().length - 1); } else setF(f); }
  function playFilm() { if (!S.play && S.f >= film().length - 1) S.f = 0; S.play = !S.play; if (S.play && W.calm()) { S.play = false; setF(film().length - 1); return; } setF(S.f); }
  function timeline(ch) {
    const F = film(), L = doTreino().losses, w = 260, h = 34, mx = Math.max(...L), X = s => s / (L.length - 1) * w, Y = l => h - 2 - l / mx * (h - 5), d = document.createElement('div'); d.className = 'tline'; d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Linha do tempo do treino');
    d.innerHTML = `<button class="tplay"></button><div class="tcurve"><svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="${L.map((l, k) => (k ? 'L' : 'M') + X(k).toFixed(1) + ' ' + Y(l).toFixed(1)).join(' ')}" fill="none" stroke="#F87171" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg><i></i><input type="range" min="0" max="1000" step="1" aria-label="passo do treino"></div><output></output>`;
    const b = d.querySelector('.tplay'), r = d.querySelector('input'), o = d.querySelector('output'), i = d.querySelector('i');
    b.onclick = playFilm; r.oninput = () => { const s = r.value / 1000 * (L.length); let k = F.findIndex(q => q.step >= s); if (k < 1) k = 1; const a = F[k - 1].step, c = F[k].step; setF(k - 1 + Math.max(0, Math.min(1, (s - a) / (c - a))), true); };
    bar = () => { const s = stepAt(at()); if (document.activeElement !== r || S.play) r.value = s / L.length * 1000; b.textContent = S.play ? '❚❚' : '▶'; b.setAttribute('aria-label', S.play ? 'pausar o treino' : 'rodar o treino'); i.style.left = s / L.length * 100 + '%'; o.innerHTML = `passo <b>${s}</b> · erro <b>${fmt(lossAt(at()), 2)}</b>`; r.setAttribute('aria-valuetext', `passo ${s}, erro ${fmt(lossAt(at()), 2)}`); };
    ch.append(d); bar();
  }
  const chip = (ch, s, fn, on) => { const b = document.createElement('button'); b.className = 'chip stage' + (on ? ' on' : ''); b.textContent = s; b.onclick = fn; ch.append(b); return b; };

  /* ---------- 1. o jogo de adivinhar ---------- */
  let gc = null;
  function guesses() { const F = film(), key = S.line; if (gc && gc.key === key && gc.F === F) return gc; const pr = M.trainingPairs(lines()[S.line % lines().length])[0]; gc = { key, F, x: pr.x, y: pr.y, P: F.map(f => E.forward(f.model, pr.x, W.FLAGS).probs.map((p, i) => { const b = p.indexOf(Math.max(...p)); return { p: p[pr.y[i]], b, pb: p[b] }; })) }; return gc; }
  function jogo(g) {
    const G = guesses(), n = G.x.length, ph = retrato(), z = ph ? 1.45 : 1, DX = ph ? 2.3 : 2.5, DZ = 0.5, H0 = 4.2, X = i => (i - (n - 1) / 2) * DX, F = G.P.length;
    // cada fileira é um retrato do treino; a da frente é o agora, e o passado recua para o fundo
    const past = new T3.Group(); g.add(past); const rows = G.P.map((R, f) => { const q = new T3.Group(); q.position.z = f * DZ; R.forEach((c, i) => { const b = W.bar(X(i), 0, Math.max(0.03, c.p * H0), mix(BAD, OK, c.p * 1.15), { w: 1.3, d: DZ * 0.82 }); q.add(b); }); q.userData.nofit = true; past.add(q); return q; });
    const box = W.box([0, H0 / 2, 0], [(n - 1) * DX + 1.4, H0, 0.1], '#000000', { op: 0 }); box.material.visible = false; g.add(box);
    G.x.forEach((id, i) => { txt(g, V[id], [X(i), -0.55, 0.5], { size: 0.5 * z, weight: 700, color: '#C9D3F5' }).userData.pri = 4; txt(g, `certo: ${V[G.y[i]]}`, [X(i), -1.25 - (ph && i % 2 ? 0.6 : 0), 0.5], { size: 0.38 * z, color: OK }).userData.pri = 3; });
    g.add(W.line([[X(0) - 1, 0, 0.35], [X(n - 1) + 1, 0, 0.35]], '#5A6488')); let shown = -1, dyn = new T3.Group(); g.add(dyn);
    return f => {
      past.position.z = -f * DZ; const k = Math.round(f); rows.forEach((q, r) => { q.visible = r <= k; const a = Math.min(1, (k - r) / 14); q.children.forEach(b => { b.material.opacity = r === k ? 1 : 0.55 * (1 - a) + 0.12; }); });
      if (k === shown) return; shown = k; W.clear(dyn); G.P[k].forEach((c, i) => { const ok = c.b === G.y[i], y = c.p * H0; txt(dyn, `${V[c.b]}`, [X(i), y + 0.95 + (ph && i % 2 ? 0.75 : 0), 0.4], { size: 0.52 * z, weight: 800, color: ok ? OK : '#FCA5A5' }).userData.pri = 6; txt(dyn, pct(c.pb), [X(i), y + 0.42 + (ph && i % 2 ? 0.75 : 0), 0.4], { size: 0.36 * z, color: '#EAF0FF' }).userData.pri = 5; });
    };
  }

  /* ---------- 2. a montanha do erro, de verdade ---------- */
  const GN = 23; let mt = null;
  function mountain() { // prepara a conta; quem chama avança em fatias, para a tela não travar
    const F = film(); if (mt && mt.F === F) return mt;
    const s = N.slice(F.map(f => f.model)), xs = s.path.map(p => p[0]), ys = s.path.map(p => p[1]), ax = (v, m) => { const a = Math.min(...v), b = Math.max(...v), c = Math.max(b - a, 1e-6); return [a - c * m, b + c * m]; }, A = ax(xs, 0.22), B = ax(ys, 0.35);
    return (mt = { F, s, A, B, Z: new Float64Array(GN * GN), i: 0, pairs: M.trainingPairs(M.corpus().join('\n')), get done() { return this.i >= GN * GN; }, step() { const c = this.i % GN, r = Math.floor(this.i / GN); this.Z[this.i] = N.lossOf(s.at(A[0] + (A[1] - A[0]) * c / (GN - 1), B[0] + (B[1] - B[0]) * r / (GN - 1)), this.pairs, W.FLAGS); this.i++; } });
  }
  const SZ = 11, HT = 5;
  function relevo(m) { // coordenadas da fatia → posição na cena; altura por interpolação da grade
    const lo = Math.min(...m.Z), hi = Math.min(Math.max(...m.Z), 5), h = l => (Math.min(l, hi) - lo) / (hi - lo) * HT;
    const u = a => (a - m.A[0]) / (m.A[1] - m.A[0]), v = b => (b - m.B[0]) / (m.B[1] - m.B[0]);
    const loss = (a, b) => { const x = Math.max(0, Math.min(GN - 1.001, u(a) * (GN - 1))), y = Math.max(0, Math.min(GN - 1.001, v(b) * (GN - 1))), i = Math.floor(x), j = Math.floor(y), p = x - i, q = y - j, z = (r, c) => m.Z[r * GN + c]; return (1 - q) * ((1 - p) * z(j, i) + p * z(j, i + 1)) + q * ((1 - p) * z(j + 1, i) + p * z(j + 1, i + 1)); };
    return { lo, hi, h, loss, pos: (a, b, up = 0) => [(u(a) - 0.5) * SZ, h(loss(a, b)) + up, (v(b) - 0.5) * SZ], inv: (x, z) => [m.A[0] + (x / SZ + 0.5) * (m.A[1] - m.A[0]), m.B[0] + (z / SZ + 0.5) * (m.B[1] - m.B[0])] };
  }
  // o lado de onde o caminho inteiro aparece: para cada ângulo, conta os pontos que uma crista esconde
  function melhorLado(m, ph) {
    if (m.lado && m.lado.ph === ph) return m.lado.th; const R = relevo(m), pts = m.s.path.map(([a, b]) => R.pos(a, b, 0.4)), up = Math.cos(ph) / Math.sin(ph); let best = [1e9, 0];
    for (let q = 0; q < 24; q++) { const th = q / 24 * Math.PI * 2, dx = Math.sin(th), dz = Math.cos(th); let hid = 0; pts.forEach(p => { for (let t = 0.5; t < SZ * 1.5; t += 0.4) { const x = p[0] + dx * t, z = p[2] + dz * t; if (Math.abs(x) > SZ / 2 || Math.abs(z) > SZ / 2) break; const [a, b] = R.inv(x, z); if (R.h(R.loss(a, b)) > p[1] + up * t) { hid++; break; } } });
      const a = pts[0], b = pts[pts.length - 1], frente = (a[0] - b[0]) * dx + (a[2] - b[2]) * dz, score = hid * 10 + Math.abs(frente) * 0.3; if (score < best[0]) best = [score, th]; } // sem crista na frente e com o caminho de lado, não de ponta
    m.lado = { ph, th: best[1] }; return best[1];
  }
  const PR = 'o gato bebeu', opina = model => { const ids = M.encode(PR).map(t => t.id), p = E.forward(model, ids, W.FLAGS).probs[ids.length - 1], b = p.indexOf(Math.max(...p)); return `“${PR} ${V[b]}” ${pct(p[b])}`; };
  function montanha(g, fresh) {
    const m = mountain(), z = retrato() ? 1.5 : 1;
    if (!m.done) { const base = W.plane(SZ, COL.grad, { orient: 'xz', div: 11 }); g.add(base); const l = txt(g, 'calculando a montanha…', [0, 2, 0], { size: 0.6 * z }); l.userData.pri = 9; const T = calc = {}; const go = () => { if (calc !== T || !film() || mt !== m) return; const t0 = performance.now(); while (!m.done && performance.now() - t0 < 26) m.step(); if (m.done) { calc = null; W.H.refaz(); } else setTimeout(go, 0); }; setTimeout(go, 20); return null; }
    const R = relevo(m), geo = new T3.PlaneGeometry(SZ, SZ, GN - 1, GN - 1), P = geo.attributes.position, col = new Float32Array(P.count * 3), C = [new T3.Color('#0F766E'), new T3.Color('#1D4ED8'), new T3.Color('#7C3AED'), new T3.Color('#F87171')], c = new T3.Color(); geo.rotateX(-Math.PI / 2);
    for (let i = 0; i < P.count; i++) { const [a, b] = R.inv(P.getX(i), P.getZ(i)), y = R.h(R.loss(a, b)); P.setY(i, y); const t = Math.pow(y / HT, 0.7) * 2.999, k = Math.floor(t); c.copy(C[k]).lerp(C[k + 1], t - k); col.set([c.r, c.g, c.b], i * 3); } geo.setAttribute('color', new T3.BufferAttribute(col, 3)); geo.computeVertexNormals();
    const mesh = new T3.Mesh(geo, new T3.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: T3.DoubleSide, transparent: true, opacity: 0.94 })); g.add(mesh);
    const wire = new T3.Mesh(geo.clone(), new T3.MeshBasicMaterial({ color: '#C9D3F5', wireframe: true, transparent: true, opacity: 0.1 })); wire.position.y = 0.01; g.add(wire);
    mesh.userData.tip = 'clique para soltar uma bola aqui'; mesh.userData.onClick = (_, hit) => { if (!hit) return; const p = g.worldToLocal(hit.point.clone()); S.play = false; solta(...R.inv(p.x, p.z)); }; W.pickables.push(mesh);
    const path = m.s.path.map(([a, b]) => R.pos(a, b, 0.13)), curve = new T3.CatmullRomCurve3(path.map(p => new T3.Vector3(...p))), tb = new T3.Mesh(new T3.TubeGeometry(curve, 200, 0.06, 7), new T3.MeshBasicMaterial({ color: '#FDE68A' })); g.add(tb);
    const ball = W.sphere(path[0], 0.27, '#FFFFFF', { glow: 0.9 }); g.add(ball); const L0 = txt(g, 'começo: pesos sorteados', [path[0][0], path[0][1] + 1.3, path[0][2]], { size: 0.56 * z, mono: false, weight: 700, color: '#FDE68A', depthTest: false }); L0.userData.pri = 5;
    const e = path[path.length - 1], L1 = txt(g, 'fim do treino', [e[0], e[1] + 1.3, e[2]], { size: 0.56 * z, mono: false, weight: 700, color: OK, depthTest: false }); L1.userData.pri = 5; g.add(W.line([e, [e[0], e[1] + 1, e[2]]], OK)); g.add(W.line([path[0], [path[0][0], path[0][1] + 1, path[0][2]]], '#FDE68A'));
    const own = new T3.Group(); g.add(own);
    function solta(a, b, still) { // desce a mesma superfície pela inclinação, a partir de onde a pessoa clicou
      W.clear(own); const da = (m.A[1] - m.A[0]) / GN / 2, db = (m.B[1] - m.B[0]) / GN / 2, way = [[a, b]]; let x = a, y = b, va = 0, vb = 0;
      for (let k = 0; k < 160; k++) { const ga = (R.loss(x + da, y) - R.loss(x - da, y)) / 2 * (GN - 1) / SZ, gb = (R.loss(x, y + db) - R.loss(x, y - db)) / 2 * (GN - 1) / SZ; va = va * 0.8 - ga; vb = vb * 0.8 - gb; x = Math.max(m.A[0], Math.min(m.A[1], x + va * da * 0.35)); y = Math.max(m.B[0], Math.min(m.B[1], y + vb * db * 0.35)); way.push([x, y]); }
      S.drop = [a, b]; const Q = way.map(([p, q]) => R.pos(p, q, 0.16)), b2 = W.sphere(Q[0], 0.27, '#F472B6', { glow: 0.9 }), ln = W.line(Q, '#F9A8D4', { op: 0.9 }); own.add(b2, ln);
      const tag = (p, s, t) => { const l = txt(own, s, [p[0], p[1] + t, p[2]], { size: 0.6 * z, weight: 700, color: '#F9A8D4', bg: '#0B1124DD', depthTest: false }); l.userData.pri = 8; }; tag(Q[0], opina(m.s.at(a, b)), 1);
      const fim = () => { b2.position.set(...Q[160]); tag(Q[160], opina(m.s.at(x, y)), -1.1); }; if (still) { fim(); return; }
      ln.geometry.setDrawRange(0, 0); let dead = false; W.anim(2600, t => { if (!own.parent) dead = true; if (dead) return; const k = Math.min(160, Math.floor(W.ease(t) * 160)); b2.position.set(...Q[k]); ln.geometry.setDrawRange(0, k + 1); }, () => { if (!dead) fim(); });
    }
    S.solta = solta; S.R = R; if (S.drop) solta(S.drop[0], S.drop[1], true);
    W.note(`Fatia real do erro: as duas direções em que o modelo mais andou (${fmt(m.s.kept * 100, 0)}% do caminho cabe nelas). O modelo tem ${countParams()} direções.`);
    const base = path; return f => { const i = Math.floor(f), q = f - i, a = base[i], b = base[Math.min(base.length - 1, i + 1)]; ball.position.set(...a.map((v, k) => v + (b[k] - v) * q)); ball.position.y += 0.14; };
  }

  /* ---------- 3. os pesos mudando ---------- */
  function mats(md) { // todas as matrizes em pé: [nome, linhas × colunas, leitura, receita]; as estreitas ficam lado a lado
    const out = [];
    const vis = W.vis(), tudo = vis.length === md.E.length;
    out.push([{ n: tudo ? 'E: um vetor por palavra' : `E: ${vis.length} das ${md.E.length} palavras`, M: m => vis.map(w => m.E[w]), t: 1, rc: (r, c) => W.R.E(vis[r], c) }, { n: 'P: posições', M: m => m.P, t: 1, rc: (r, c) => W.R.P(r, c) }]);
    md.blocks.forEach((b, l) => { const row = []; b.heads.forEach((_, h) => ['q', 'k', 'v'].forEach((k, q) => row.push({ n: q === 1 ? (md.cfg.H > 2 ? `c${h + 1}` : `cabeça ${h + 1}: Q K V`) : '', gap: q === 2 ? 1.2 : 0.35, M: m => m.blocks[l].heads[h]['W' + k], rc: (r, c) => W.R.W_(l, h, k.toUpperCase(), r, c) })));
      row.push({ n: 'W_O', M: m => m.blocks[l].Wo, t: 1, rc: (r, c) => W.R.Wo(l, r, c) }, { n: 'W₁ da MLP', M: m => m.blocks[l].W1, rc: (r, c) => W.R.W1(l, r, c) }, { n: 'W₂ da MLP', M: m => m.blocks[l].W2, t: 1, rc: (r, c) => W.R.W2(l, r, c) }); row.l = l; out.push(row); });
    return out;
  }
  function pesos(g) {
    const F = film(), md = W.S.model, rows = mats(md), d = md.cfg.d, u = 0.62 / Math.sqrt(d / 4), z = (retrato() ? 1.5 : 1) * 1.35, tiles = [], first = F[0].model; let far = 1e-9, mx = 1e-9;
    const widths = rows.map(r => r.reduce((s, t) => { const A = t.M(md); t.R = t.t ? A[0].length : A.length; t.C = t.t ? A.length : A[0].length; return s + t.C * u + (t.gap == null ? 1.2 : t.gap); }, -1.2)), Wm = Math.max(...widths), pitch = d * u + 1.7;
    rows.forEach((r, ri) => { let x = -widths[ri] / 2; const zz = (ri - (rows.length - 1) / 2) * pitch;
      txt(g, r.l == null ? 'entrada' : `bloco ${r.l + 1}`, [-Wm / 2 - 1.5, 0.2, zz], { size: 0.46 * z, mono: false, weight: 700, color: '#EAF0FF' }).userData.pri = 5;
      r.forEach(t => { const w = t.C * u, h = t.R * u, cx = x + w / 2, floor = new T3.Mesh(new T3.PlaneGeometry(w + 0.12, h + 0.12), new T3.MeshBasicMaterial({ color: '#141C3C' })); floor.rotation.x = -Math.PI / 2; floor.position.set(cx, -0.01, zz); g.add(floor);
        const im = new T3.InstancedMesh(new T3.BoxGeometry(u * 0.9, 1, u * 0.9), new T3.MeshStandardMaterial({ roughness: 0.5, emissive: '#FFFFFF', emissiveIntensity: 0.05 }), t.R * t.C); im.userData.nofit = true; im.frustumCulled = false; g.add(im); const A1 = t.M(md), A0 = t.M(first), read = (A, i, j) => (t.t ? A[j][i] : A[i][j]);
        const cell = id => { const i = Math.floor(id / t.C), j = id % t.C; return t.t ? [j, i] : [i, j]; }; im.userData.onClick = (_, hit) => { if (hit && hit.instanceId != null) W.inspect(t.rc(...cell(hit.instanceId))); }; im.userData.tip = hit => { if (!hit || hit.instanceId == null) return ''; const [r, c] = cell(hit.instanceId), a = A0[r][c], b = t.M(F[Math.round(at())].model)[r][c]; return `começou em ${fmt(a, 2)}, agora ${fmt(b, 2)} · clique para ver por dentro`; }; W.pickables.push(im);
        for (let i = 0; i < t.R; i++) for (let j = 0; j < t.C; j++) { far = Math.max(far, ...F.map(f => Math.abs(read(t.M(f.model), i, j) - read(A0, i, j)))); mx = Math.max(mx, Math.abs(read(A1, i, j))); }
        if (t.n) txt(g, t.n, [cx, 0.05, zz + h / 2 + 0.55], { size: 0.4 * z, mono: false, color: '#A5B4D6' });
        tiles.push({ t, im, x0: cx - w / 2 + u / 2, z0: zz - h / 2 + u / 2, A0, read }); x += w + (t.gap == null ? 1.2 : t.gap); }); });
    const m4 = new T3.Matrix4(), c = new T3.Color(), top = 3.2; mx *= 0.7;
    return f => { const i = Math.floor(f), q = f - i, Fa = F[i].model, Fb = F[Math.min(F.length - 1, i + 1)].model;
      tiles.forEach(({ t, im, x0, z0, A0, read }) => { const A = t.M(Fa), B = t.M(Fb); for (let r = 0; r < t.R; r++) for (let k = 0; k < t.C; k++) { const a = read(A, r, k), v = a + (read(B, r, k) - a) * q, h = 0.05 + Math.abs(v - read(A0, r, k)) / far * top, id = r * t.C + k; m4.makeScale(1, h, 1); m4.setPosition(x0 + k * u, h / 2, z0 + r * u); im.setMatrixAt(id, m4); im.setColorAt(id, c.set(W.valColor(v, mx))); } im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; im.boundingSphere = null; }); };
  }

  /* ---------- 4. as palavras se organizam ---------- */
  const tema = (...n) => M.GRUPOS.filter(g => n.includes(g[0])).flatMap(g => g[1]);
  const GRUPO = [['bichos e gente', '#22D3EE', tema('bichos', 'gente', 'profissões')], ['ações', '#FB923C', tema('ações')], ['de comer e beber', '#A3E635', tema('comida e bebida')], ['lugares', '#FACC15', tema('lugares')]];
  const COR = {}; GRUPO.forEach(g => g[2].forEach(w => { if (!COR[w]) COR[w] = g[1]; }));
  const corDe = w => COR[w] || '#64748B';
  function palavras(g) {
    const F = film(), end = F[F.length - 1].model.E, todas = range(M.nV()).filter(i => i), perto = (A, i) => todas.filter(j => j !== i).map(j => [j, E.cosine(A[i], A[j])]).sort((a, b) => b[1] - a[1]), eu = M.ID[S.word] < M.nV() ? M.ID[S.word] : (S.word = 'gato', M.ID.gato), ids = W.vis([eu].concat(perto(end, eu).slice(0, 5).map(q => q[0])), retrato() ? 22 : 32).filter(i => i), pca = E.pca(todas.map(i => end[i]), 3), mean = end[0].map((_, d) => todas.reduce((s, i) => s + end[i][d], 0) / todas.length), z = retrato() ? 1.4 : 1;
    const P3 = v => range(3).map(k => (pca.components[k] ? E.dot(v.map((x, d) => x - mean[d]), pca.components[k]) : 0)), all = F.map(f => f.model.E.map(P3)), R = 5 / Math.max(1e-9, ...all.flatMap(A => todas.map(i => Math.hypot(...A[i])))), at3 = (f, i) => { const k = Math.floor(f), q = f - k, a = all[k][i], b = all[Math.min(F.length - 1, k + 1)][i]; return a.map((v, d) => (v + (b[d] - v) * q) * R); };
    // as que não têm nome na tela também se mexem: viram pontinhos da cor do grupo
    const fora = todas.filter(i => !ids.includes(i)), nuvem = fora.length ? W.cloud(fora.length, i => corDe(V[fora[i]]), 0.2, 0.55) : null; if (nuvem) g.add(nuvem);
    W.H.axes3(g, 5.5); const it = ids.map(i => { const col = corDe(V[i]), key = V[i] === S.word, known = col !== '#64748B', s = W.sphere([0, 0, 0], key ? 0.24 : known ? 0.17 : 0.09, key ? '#FFFFFF' : col, { op: known || key ? 1 : 0.6, tip: `“${V[i]}” · clique para ver as vizinhas`, onClick: () => { S.word = V[i]; W.H.rerender(false); } }), l = txt(g, V[i], [0, 0, 0], { size: (key ? 0.6 : known ? 0.44 : 0.3) * z, weight: known ? 700 : 500, color: key ? '#FFFFFF' : known ? col : '#7D88AF' }); l.userData.pri = key ? 9 : known ? 4 : 0;
      const tr = W.line(all.map(A => A[i].map(x => x * R)), key ? '#FFFFFF' : col, { op: key ? 0.7 : known ? 0.28 : 0 }); g.add(s, tr); [s, l, tr].forEach(o => { o.userData.nofit = true; }); return { i, s, l, tr, key }; });
    F.map((_, f) => f).filter(f => f % Math.ceil(F.length / 6) === 0 || f === F.length - 1).forEach(f => ids.forEach(i => { if (V[i].length < 4) return; const p = at3(f, i), b = W.box([p[0], p[1] + 0.35, p[2]], [V[i].length * 0.26 * z, 1, 0.1], '#000', { op: 0 }); b.material.visible = false; g.add(b); })); // só para o enquadramento: onde as palavras passam, do começo ao fim
    const dyn = new T3.Group(); dyn.userData.nofit = true; g.add(dyn); const me = M.ID[S.word]; let shown = -1;
    return f => { if (nuvem) nuvem.set(i => at3(f, fora[i])); it.forEach(o => { const p = at3(f, o.i); o.s.position.set(...p); o.l.position.set(p[0], p[1] + (o.key ? 0.55 : 0.38), p[2]); o.tr.geometry.setDrawRange(0, Math.floor(f) + 1); });
      W.clear(dyn); const A = F[Math.round(f)].model.E, near = perto(A, me).slice(0, 3); near.forEach(([i, c]) => dyn.add(W.line([at3(f, me), at3(f, i)], '#FDE68A', { op: 0.35 + 0.6 * Math.max(0, c) })));
      const k = near.map(q => q[0]).join(); if (k !== shown) { shown = k; W.note(`vizinhas de “${S.word}” agora: ${near.map(q => V[q[0]]).join(', ')} · 3 das ${end[0].length} direções (PCA)`); } };
  }

  /* ---------- a cena ---------- */
  const CENAS = [['adivinhar', jogo], ['descer o erro', montanha], ['mexer nos pesos', pesos], ['organizar as palavras', palavras]];
  W.dive('treino', {
    title: 'Como ele aprendeu?', color: COL.grad, grid: false,
    view: c => [{ th: -0.32, ph: 1.18 }, mt && mt.done && mt.F === film() ? { th: melhorLado(mt, 0.92), ph: 0.92 } : { th: 0.6, ph: 0.92 }, { th: -0.12, ph: 0.72 }, { th: -0.5, ph: 1.2 }][c.k],
    steps: [
      { txt: () => `O treino é um jogo de adivinhar a próxima palavra. A fila da frente é o palpite no passo atual; as de trás são o passado. Barra alta e verde: boa chance para a palavra certa. Rode o tempo ali em cima.`, tex: '\\text{erro} = -\\ln\\,(\\text{chance da palavra certa})', ana: { diz: 'Uma prova repetida centenas de vezes: chuta, vê a resposta, corrige um pouquinho. A primeira barra nunca chega ao topo, porque depois de “o” ou “a” cabem várias palavras.', falha: 'Numa prova, você pode entender a regra. Aqui o modelo não aprende regras escritas: só ajusta os pesos para a resposta certa ficar um pouco mais provável.' } },
      { txt: 'Cada ponto do chão é um modelo com outros pesos, e a altura é o erro dele. Treinar é descer: a linha amarela é o caminho que este modelo fez. Clique na montanha para soltar uma bola e ver o que um modelo dali responderia.', tex: 'w \\leftarrow w - \\eta\\,\\frac{\\partial\\,\\text{erro}}{\\partial w}', ana: { diz: 'Descer um morro no escuro, sentindo a inclinação do chão com os pés.', falha: 'Você sente o chão em volta dos pés. A rede calcula a inclinação exata em centenas de direções de uma vez (o gradiente) e dá um passo do tamanho que a taxa de aprendizado manda.' } },
      { txt: () => `${M.nV() > 60 ? `O modelo tem ${countParams()} pesos. Aqui estão todos, menos parte da tabela E, que mostra 30 palavras.` : `Estes são os ${countParams()} pesos do modelo, todos.`} No passo 0 está tudo plano: são números sorteados. A torre cresce quanto mais aquele peso se afastou do sorteio, e a cor mostra o valor. Clique num peso para ver a história dele.`, tex: '\\text{altura} = |\\,w_{\\text{agora}} - w_{\\text{sorteado}}\\,|', ana: { diz: 'Uma mesa de som com centenas de botões: o treino gira todos um pouquinho por vez. (O GPT-3 tem 175 bilhões.)', falha: 'Ninguém gira os botões ouvindo o som: cada um é girado na direção que a conta do gradiente manda, todos juntos.' } },
      { txt: 'Ninguém contou ao modelo o que é bicho, comida ou ação. No começo as palavras estão espalhadas ao acaso; de tanto acertar a próxima, as que são usadas do mesmo jeito costumam acabar perto. Clique numa palavra para ver as vizinhas.', tex: '', ana: { diz: 'Convidados que não se conhecem e, no fim da festa, formaram grupinhos.', falha: 'Os convidados escolhem os amigos; as palavras não escolhem nada. Elas se agrupam porque aparecem em frases parecidas.' }, act: { label: 'Ver como o erro volta pelas camadas ▸', fn: () => W.push('avancado', { tab: 'retro' }) } },
    ],
    enter() { W.frameHooks.add(hook); const F = film(); if (F !== S.film) { S.film = F; S.f = null; S.drop = null; gc = null; } },
    leave() { W.frameHooks.delete(hook); S.play = false; upd = bar = calc = null; },
    build(g, k, fresh) {
      upd = null; calc = null; if (!film()) { txt(g, 'os pesos deste modelo foram escritos à mão: não houve treino', [0, 4, 0], { size: 0.5, mono: false }); return; }
      if (S.f == null) S.f = film().length - 1; upd = CENAS[k][1](g, fresh); if (upd) upd(at());
    },
    chips(ch, c) {
      if (!film()) return; timeline(ch);
      if (c.k === 0) chip(ch, 'outra frase', () => { S.line = (S.line + 1) % lines().length; W.H.rerender(false); });
      if (c.k === 1 && mt && mt.done && mt.F === film()) { chip(ch, 'soltar bola longe', () => { const m = mt, q = (S.sorte = ((S.sorte || 0) + 1) % 4), u = [[0.95, 0.05], [0.05, 0.93], [0.93, 0.95], [0.04, 0.05]][q]; S.solta(m.A[0] + (m.A[1] - m.A[0]) * u[0], m.B[0] + (m.B[1] - m.B[0]) * u[1]); }); }
      if (c.k === 3) GRUPO.forEach(([n, col]) => { const s = document.createElement('span'); s.className = 'tleg'; s.innerHTML = `<i style="background:${col}"></i>${n}`; ch.append(s); });
    },
    // ao chegar num passo, o filme roda uma vez sozinho do começo
    afterRender(c, fresh) { if (!fresh || !film() || W.calm() || (c.k === 1 && !(mt && mt.done))) return; S.f = 0; S.play = true; setF(0); },
  });
  // o Treino dos outros modelos usa a mesma linha do tempo, com o filme deles
  const abre = f => { fonte = f; S.f = f.film.length - 1; S.play = false; W.frameHooks.add(hook); }, fecha = () => { W.frameHooks.delete(hook); S.play = false; upd = bar = null; fonte = null; };
  W.treino = { S, setF, mountain, abre, fecha, timeline, at, desenha: f => { upd = f; if (f) f(at()); }, roda: () => { S.f = 0; S.play = true; setF(0); } };
})();
