/* Transformer 3D — enquadramento e rótulos. Duas garantias valem para toda cena 3D:
   1. ao entrar, o conteúdo inteiro cabe na parte da tela que os painéis não cobrem (W.fitView);
   2. dois rótulos nunca ficam um em cima do outro (declutter).
   As regras estão em docs/politica-3d.md e são conferidas por tests/visual.js. */
(function () {
  'use strict';
  const { T3, $ } = W;

  /* ---------- a parte livre da tela ---------- */
  const rectOf = s => {
    const e = document.querySelector(s); if (!e || e.hidden) return null;
    const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 ? r : null;
  };
  // retângulos livres candidatos; quem enquadra fica com aquele em que o conteúdo aparece maior
  W.freeRects = () => {
    const w = innerWidth, h = innerHeight, map = document.body.dataset.scene === 'map';
    const top = Math.max(...['#topbar', '#chips'].map(s => (rectOf(s) || { bottom: 0 }).bottom), 56) + 12;
    const bar = rectOf(map ? '.hud.bc.map-only' : '.hud.bc.dive-only'), bottom = (bar ? bar.top : h - 80) - 12;
    let out = [{ l: 16, t: top, r: w - 16, b: bottom }];
    // cada painel divide cada candidato em faixas: à esquerda, à direita, acima e abaixo dele
    (map ? ['#card', '#insetbox'] : ['#rail', '#narr', '#faqref', '#lugar']).forEach(s => {
      const p = rectOf(s); if (!p) return; const m = 14;
      out = out.flatMap(q => (p.left >= q.r || p.right <= q.l || p.top >= q.b || p.bottom <= q.t ? [q] : [
        { l: q.l, t: q.t, r: Math.min(q.r, p.left - m), b: q.b }, { l: Math.max(q.l, p.right + m), t: q.t, r: q.r, b: q.b },
        { l: q.l, t: q.t, r: q.r, b: Math.min(q.b, p.top - m) }, { l: q.l, t: Math.max(q.t, p.bottom + m), r: q.r, b: q.b }]))
        .filter(q => q.r - q.l > 150 && q.b - q.t > 110);
    });
    return out.length ? out : [{ l: 10, t: top, r: w - 10, b: Math.max(top + 120, bottom) }];
  };

  /* ---------- pontos que precisam caber ---------- */
  const v = new T3.Vector3(), s3 = new T3.Vector3();
  function shown(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }
  function pointsOf(objs) {
    const P = [];
    objs.forEach(root => {
      root.updateWorldMatrix(true, true);
      root.traverse(o => {
        if (o.userData.nofit || !(o.isSprite || o.isMesh || o.isLine || o.isLineSegments) || !shown(o)) return;
        for (let q = o.parent; q; q = q.parent) if (q.userData.nofit) return;
        if (o.isSprite) { v.setFromMatrixPosition(o.matrixWorld); s3.setFromMatrixScale(o.matrixWorld); const c = o.userData.c0 || o.center; P.push({ x: v.x, y: v.y, z: v.z, a: -c.x * s3.x, b: (1 - c.x) * s3.x, c: -c.y * s3.y, d: (1 - c.y) * s3.y }); return; }
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox; if (!bb || bb.isEmpty()) return;
        for (let k = 0; k < 8; k++) { v.set(k & 1 ? bb.max.x : bb.min.x, k & 2 ? bb.max.y : bb.min.y, k & 4 ? bb.max.z : bb.min.z).applyMatrix4(o.matrixWorld); if (Number.isFinite(v.x + v.y + v.z)) P.push({ x: v.x, y: v.y, z: v.z, a: 0, b: 0, c: 0, d: 0 }); }
      });
    });
    return P;
  }

  W.pointsOf = objs => pointsOf([].concat(objs));

  /* ---------- a câmera que faz tudo caber ---------- */
  // Mantém o ângulo pedido e procura alvo e distância: projeta os pontos, compara com o retângulo livre, corrige, repete.
  W.fitView = (objs, th, ph, o = {}) => {
    const P = o.points || W.pointsOf(objs); if (!P.length) return null;
    const flat = W.isFlat(), H = innerHeight, Wd = innerWidth, tan = Math.tan(W.camera.fov * Math.PI / 360);
    const a = flat ? 0 : th, b = flat ? Math.PI / 2 : ph, sp = Math.sin(b), cp = Math.cos(b);
    const back = [sp * Math.sin(a), cp, sp * Math.cos(a)], right = [Math.cos(a), 0, -Math.sin(a)], up = [-cp * Math.sin(a), sp, -cp * Math.cos(a)];
    const Q = P.map(p => ({ x: p.x * right[0] + p.z * right[2], y: p.x * up[0] + p.y * up[1] + p.z * up[2], z: p.x * back[0] + p.y * back[1] + p.z * back[2], p }));
    const mid = k => (Math.min(...Q.map(q => q[k])) + Math.max(...Q.map(q => q[k]))) / 2, span = k => Math.max(...Q.map(q => q[k])) - Math.min(...Q.map(q => q[k]));
    let best = null;
    (o.rects || W.freeRects()).forEach(R => {
      const cx = (R.l + R.r) / 2 - Wd / 2, cy = H / 2 - (R.t + R.b) / 2, fw = (R.r - R.l) * (o.fill || 0.94), fh = (R.b - R.t) * (o.fill || 0.94), tz = mid('z');
      let tx = mid('x'), ty = mid('y');
      // para uma distância, centraliza o conteúdo no retângulo e devolve o quanto ele passa do tamanho (1 = cabe justo)
      const over = r => {
        let f = 9;
        for (let n = 0; n < 5; n++) {
          let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
          Q.forEach(q => { const k = flat ? H / r : H / (2 * tan * Math.max(0.2, r - (q.z - tz))), x = q.x - tx, y = q.y - ty; x0 = Math.min(x0, (x + q.p.a) * k); x1 = Math.max(x1, (x + q.p.b) * k); y0 = Math.min(y0, (y + q.p.c) * k); y1 = Math.max(y1, (y + q.p.d) * k); });
          const px = flat ? r / H : 2 * tan * r / H; tx += ((x0 + x1) / 2 - cx) * px; ty += ((y0 + y1) / 2 - cy) * px; f = Math.max((x1 - x0) / fw, (y1 - y0) / fh);
        }
        return f;
      };
      // perto demais a perspectiva exagera o que está na frente: nunca menos que 1,2 vez o tamanho do conteúdo
      const size = Math.max(span('x'), span('y'), span('z'));
      let lo = Math.max(o.min || 5, flat ? 0 : span('z') / 2 + 1, flat ? 0 : size * (o.near || 1.2)), hi = 400, r = lo;
      if (over(lo) > 1) { for (let n = 0; n < 16; n++) { r = (lo + hi) / 2; if (over(r) > 1) lo = r; else hi = r; } r = hi; }
      over(r); over(r);
      if (!best || r < best.r) best = { r, t: new T3.Vector3(tx * right[0] + ty * up[0] + tz * back[0], ty * up[1] + tz * back[1], tx * right[2] + ty * up[2] + tz * back[2]) };
    });
    return { t: best.t, r: best.r, th, ph };
  };
  // a cena atual pode oferecer refit(ms); chamado quando a tela ou um painel muda de tamanho
  let rt = null;
  W.refit = (ms = 500) => { if (W.cur && W.cur.refit && !W.C.touched) W.cur.refit(ms); };
  W.recenter = () => { W.C.touched = false; if (W.cur && W.cur.recenter) W.cur.recenter(); else W.refit(600); };
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => W.refit(300), 200); });
  document.querySelectorAll('.recenter').forEach(b => { b.onclick = () => {
    W.recenter(); // com a cena já enquadrada nada anda na tela: o anel confirma que o clique valeu
    b.animate([{ boxShadow: '0 0 0 0 var(--acao)' }, { boxShadow: '0 0 0 8px transparent' }], { duration: W.calm() ? 1 : 240, easing: 'ease-out' });
  }; });

  /* ---------- retrato: um grupo 3D desenhado uma vez só, com a luz do palco, e copiado para um canvas da página ----------
     É uma imagem parada: não custa nada nos quadros seguintes. Chame dentro de um quadro (W.frameHooks), antes de o palco ser desenhado por cima. */
  W.retrato = (g, cv, th, ph) => {
    const r = W.renderer, s = W.scene, pr = r.getPixelRatio(), w = cv.width / pr, h = cv.height / pr, cam = new T3.PerspectiveCamera(30, w / h, 0.1, 800), some = s.children.filter(o => o.visible && !o.isLight), fundo = s.background, nevoa = s.fog, [perto, longe] = [nevoa.near, nevoa.far];
    s.add(g); const L = pointsOf([g]); if (!L.length) { s.remove(g); return; }
    const sp = Math.sin(ph), cp = Math.cos(ph), tras = new T3.Vector3(sp * Math.sin(th), cp, sp * Math.cos(th)), dir = new T3.Vector3(Math.cos(th), 0, -Math.sin(th)), cima = new T3.Vector3().crossVectors(tras, dir), tan = Math.tan(Math.PI / 12);
    const Q = L.map(p => { v.set(p.x, p.y, p.z); return { x: v.dot(dir), y: v.dot(cima), z: v.dot(tras), p }; }), lado = k => [Math.min(...Q.map(q => q[k])), Math.max(...Q.map(q => q[k]))], [zx, zy, zz] = ['x', 'y', 'z'].map(k => lado(k).reduce((a, b) => (a + b) / 2));
    let cx = zx, cy = zy, d = 20; // centraliza e aproxima até encostar na borda; quatro voltas bastam
    for (let n = 0; n < 12; n++) { let a = 9e9, b = -9e9, c = 9e9, e = -9e9; Q.forEach(q => { const k = 1 / (tan * Math.max(0.5, d - (q.z - zz))); a = Math.min(a, (q.x + q.p.a - cx) * k); b = Math.max(b, (q.x + q.p.b - cx) * k); c = Math.min(c, (q.y + q.p.c - cy) * k); e = Math.max(e, (q.y + q.p.d - cy) * k); }); cx += (a + b) / 2 * tan * d; cy += (c + e) / 2 * tan * d; d *= 0.5 + 0.5 * Math.max((b - a) / (2 * w / h), (e - c) / 2) / 0.92; }
    const alvo = dir.clone().multiplyScalar(cx).addScaledVector(cima, cy).addScaledVector(tras, zz); cam.position.copy(alvo).addScaledVector(tras, d); cam.lookAt(alvo); cam.updateMatrixWorld();
    some.forEach(o => { o.visible = false; }); s.background = new T3.Color('#0B1124'); nevoa.near = 1e4; nevoa.far = 2e4; /* longe, e não nula: sem névoa, cada material pediria outro shader */
    r.setScissorTest(true); r.setViewport(0, 0, w, h); r.setScissor(0, 0, w, h);
    try { r.render(s, cam); const c = cv.getContext('2d'), D = r.domElement; c.clearRect(0, 0, cv.width, cv.height); if (D) c.drawImage(D, 0, D.height - cv.height, cv.width, cv.height, 0, 0, cv.width, cv.height); }
    finally { r.setScissorTest(false); r.setViewport(0, 0, innerWidth, innerHeight); some.forEach(o => { o.visible = true; }); s.background = fundo; nevoa.near = perto; nevoa.far = longe; s.remove(g); }
  };

  /* ---------- nota de rodapé da cena (projeção usada, escala): texto da página, não um objeto 3D ---------- */
  W.note = t => { const e = $('#dnote'); e.textContent = t || ''; e.hidden = !t; };

  /* ---------- rótulos que se desviam uns dos outros ---------- */
  // O rótulo mais importante fica no lugar; os outros procuram a posição livre mais próxima. Sem lugar, o menos importante some.
  const TRY = [[0, 0], [0, 0.8], [0, -0.8], [0, 1.5], [0, -1.5], [0.55, 0.45], [-0.55, 0.45], [0.55, -0.45], [-0.55, -0.45], [1.05, 0], [-1.05, 0], [0.6, 1.3], [-0.6, 1.3], [0.6, -1.3], [-0.6, -1.3], [0, 2.3], [0, -2.3], [1.05, 1], [-1.05, 1], [0, 3.1]];
  let tick = 0, live = [];
  function layout() {
    const cam = W.activeCam(), w = innerWidth, h = innerHeight, flat = cam.isOrthographicCamera; cam.updateMatrixWorld(); live = [];
    W.root.traverse(o => {
      if (!o.isSprite || !o.userData.text || o.material.rotation || !shown(o)) return;
      const u = o.userData; if (!u.c0) { u.c0 = o.center.clone(); u.c1 = o.center.clone(); }
      v.setFromMatrixPosition(o.matrixWorld); s3.setFromMatrixScale(o.matrixWorld);
      const d = -v.clone().applyMatrix4(cam.matrixWorldInverse).z; if (d < 0.2) return;
      const k = flat ? h / (cam.top - cam.bottom) : h / (2 * Math.tan(cam.fov * Math.PI / 360) * d); v.project(cam);
      const W2 = s3.x * k, H2 = s3.y * k, x = (v.x + 1) / 2 * w - u.c0.x * W2, y = (1 - v.y) / 2 * h - (1 - u.c0.y) * H2;
      if (x > w || y > h || x + W2 < 0 || y + H2 < 0) return;
      live.push({ o, x: x + W2 * 0.04, y: y + H2 * (u.cheio ? 0.02 : 0.17), w: W2 * 0.92, h: H2 * (u.cheio ? 0.96 : 0.66), p: (u.pri || 0) * 1000 + H2 - (u.dx || u.dy ? 1 : 0) });
    });
    live.sort((a, b) => b.p - a.p); const used = [];
    live.forEach(l => {
      const u = l.o.userData, small = l.h < 5; let ok = null;
      if (!small) for (const [dx, dy] of TRY) { const x = l.x + dx * l.w, y = l.y - dy * l.h; if (dx && (x < 4 || x + l.w > w - 4)) continue; /* o desvio não empurra o nome para fora da tela */ if (!used.some(q => x < q.x + q.w && x + l.w > q.x && y < q.y + q.h && y + l.h > q.y)) { ok = [dx, dy]; used.push({ x, y, w: l.w, h: l.h }); break; } }
      l.o.material.visible = !!ok; if (ok) { u.dx = ok[0]; u.dy = ok[1]; u.c1.set(u.c0.x - ok[0] * 0.92, u.c0.y - ok[1] * 0.66); }
    });
  }
  W.frameHooks.add(() => {
    const k = document.body.dataset.scene; if (k !== 'map' && k !== 'dive') return;
    if (W.cur && W.cur.def && W.cur.def.fixedLabels) return;
    if (tick++ % 6 === 0) layout();
    live.forEach(l => { const u = l.o.userData; if (u.c1) l.o.center.lerp(u.c1, 0.35); });
  });

  /* ---------- painel de texto com rolagem: avisa que tem mais embaixo ---------- */
  // No celular o #narr e o #card têm altura máxima e rolam; sem aviso, a analogia e o quiz ficavam escondidos.
  // Enquanto houver texto abaixo da borda, a borda de baixo some num degradê (classe .more).
  (function () {
    const upd = e => { e.classList.toggle('more', e.scrollHeight - e.clientHeight - e.scrollTop > 6); };
    ['#narr', '#card'].forEach(s => {
      const e = document.querySelector(s); if (!e) return;
      const u = () => upd(e); // a linha do tempo tem altura fixa e muda dezenas de vezes por segundo: não vale medir o quadro por causa dela
      e.addEventListener('scroll', u, { passive: true }); addEventListener('resize', u);
      new MutationObserver(L => { if (L.some(m => !m.target.closest || !m.target.closest('#tempo'))) requestAnimationFrame(u); }).observe(e, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
      if (window.ResizeObserver) new ResizeObserver(u).observe(e);
    });
  })();
})();
