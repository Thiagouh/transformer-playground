/* Transformer 3D — a mão que toca: mostra, sem palavras, que o clique é da pessoa. O desenho é do Fluent Emoji (Microsoft, licença MIT; docs/licencas.md). */
(function () {
  'use strict';
  const { T3 } = W, TRACO = [
    ['M11.4375 24.3125C9.71139 20.0968 5.73434 18.4737 4.85934 17.5675C3.98434 16.6612 3.88613 14.9733 4.85934 13.9375C6.11716 12.5987 7.42839 12.9428 8.95312 13.8437C9.46875 14.1484 11.1719 15.2812 11.1719 15.2812V5.03124C11.1719 2.92187 12.4337 1.98999 13.5937 1.98999C14.7537 1.98999 16.1562 3.15624 16.1562 5.03124L16.1562 8.99999C16.1562 8.99999 16.7675 7.68749 18.5644 7.68749C20.3612 7.68749 20.875 9.31249 20.875 9.31249C20.875 9.31249 21.2578 8.46094 22.9297 8.46094C24.5078 8.46094 25.1719 10.1094 25.1719 10.1094C25.1719 10.1094 25.7422 9.50781 27.1484 9.50781C28.2266 9.50781 30.125 11.0312 30.125 12.6719C30.125 19.7624 29.4233 29.99 20.03 29.99C17.54 30 13.1636 28.5282 11.4375 24.3125Z', '#FFC83D'],
    ['M12.1563 5.98438C12.1563 3.72255 12.6559 2.46731 13.0796 2.05127C12.0898 2.28963 11.1719 3.23216 11.1719 5.03125V13.9063C11.1822 14.4855 11.1875 15.0011 11.1875 15.3984C11.1875 16.1953 12.1563 16.2578 12.1563 15.3984L12.1563 5.98438Z', '#D67D00'],
    ['M16.1562 8.99999L16.1484 12.5156C16.1484 12.7918 16.3723 13.0156 16.6484 13.0156C16.9246 13.0156 17.1484 12.7918 17.1484 12.5156L17.1484 8.02396C16.4297 8.41284 16.1562 8.99999 16.1562 8.99999Z', '#D67D00'],
    ['M20.875 9.31252C20.875 9.31252 21.0853 8.84468 21.875 8.60254V11.5313C21.875 11.8074 21.6511 12.0313 21.375 12.0313C21.0989 12.0313 20.875 11.8074 20.875 11.5313L20.875 9.31252Z', '#D67D00'],
    ['M25.1719 10.1094C25.1719 10.1094 25.1693 10.1029 25.1641 10.0909V13.5C25.1641 13.7761 25.3879 14 25.6641 14C25.9402 14 26.1641 13.7761 26.1641 13.5L26.1641 9.62134C25.4693 9.79567 25.1719 10.1094 25.1719 10.1094Z', '#D67D00'],
  ], PX = 13.6, PY = 2, /* a ponta do dedo, na folha de 32 do desenho */ GIRO = 0.32, VOLTA = 2.8;
  const faixa = (u, a, b) => Math.max(0, Math.min(1, (u - a) / (b - a)));
  // u de 0 a 1: a mão vem, aperta, solta e se afasta. longe: 0 na foto, 1 afastada · aperto: 1 no fundo do toque · onda: a roda que abre a partir do dedo
  const pose = u => ({ longe: 1 - W.ease(faixa(u, 0, 0.24)) + W.ease(faixa(u, 0.5, 0.74)), aperto: faixa(u, 0.22, 0.3) - faixa(u, 0.34, 0.44), onda: faixa(u, 0.28, 0.72) });
  let tex = null;
  const textura = () => { if (tex) return tex; const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 256; x.scale(8, 8); x.lineJoin = 'round'; x.strokeStyle = '#070B16'; x.lineWidth = 1.6; x.stroke(new Path2D(TRACO[0][0])); TRACO.forEach(([d, cor]) => { x.fillStyle = cor; x.fill(new Path2D(d)); }); tex = new T3.CanvasTexture(c); tex.colorSpace = T3.SRGBColorSpace; return tex; };
  // a mão e a roda, no grupo g; devolve poe([x, y], cor, u)
  function monta(g, z, tam) {
    const m = new T3.Sprite(new T3.SpriteMaterial({ map: textura(), transparent: true, depthTest: false, depthWrite: false, rotation: GIRO, fog: false })), r = new T3.Mesh(new T3.RingGeometry(0.8, 1, 40), new T3.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, side: T3.DoubleSide, fog: false }));
    m.center.set(PX / 32, 1 - PY / 32); m.renderOrder = 10; r.renderOrder = 7; m.userData.nofit = r.userData.nofit = true; m.frustumCulled = false; g.add(r, m);
    return { m, poe(p, cor, u) { const q = pose(u), s = tam * (1 - 0.12 * q.aperto); m.position.set(p[0] + 0.34 * tam * q.longe, p[1] - 0.3 * tam * q.longe, z + 0.02); m.scale.set(s, s, 1); r.position.set(p[0], p[1], z); r.scale.setScalar(tam * (0.08 + 0.42 * q.onda)); r.material.color.set(cor); r.material.opacity = q.onda > 0 ? 0.95 * (1 - q.onda) : 0; m.updateMatrixWorld(); r.updateMatrixWorld(); } };
  }
  W.MAO = {
    // num canvas 2D, com a ponta do dedo em (x, y)
    pinta(c, x, y, tam) { c.save(); c.translate(x, y); c.rotate(-GIRO); c.scale(tam / 32, tam / 32); c.translate(-PX, -PY); c.lineJoin = 'round'; c.strokeStyle = '#070B16'; c.lineWidth = 1.6; c.stroke(new Path2D(TRACO[0][0])); TRACO.forEach(([d, cor]) => { c.fillStyle = cor; c.fill(new Path2D(d)); }); c.restore(); },
    // no mapa: repete enquanto a parada está à vista; com vários cliques, vai de um ao outro. Com movimento reduzido, fica parada com o dedo na foto
    sempre(g, L, z, tam) { if (!L.length) return; const h = monta(g, z, tam), anda = () => { const t = W.UT.t.value / VOLTA + 0.4, p = L[Math.floor(t) % L.length]; h.poe(p, p[2], t % 1); }; anda(); h.m.onBeforeRender = anda; },
    // numa conta: um toque só, na linha do tempo
    uma(g, p, z, tam, dur = 1100, delay = 0) { const h = monta(g, z, tam); W.anim(dur, u => h.poe(p, p[2], u), null, delay); },
    // em SVG: o movimento é do CSS (.mao)
    svg(g, x, y, tam, cor) { const { el } = W.svg, a = el('g', { transform: `translate(${x} ${y})`, class: 'mao', 'pointer-events': 'none' }, g); el('circle', { r: tam * 0.42, fill: 'none', stroke: cor, 'stroke-width': 4, class: 'mao-onda' }, a); const b = el('g', { transform: `rotate(${(-GIRO * 180 / Math.PI).toFixed(1)}) scale(${tam / 32})` }, a), c = el('g', { transform: `translate(${-PX} ${-PY})` }, el('g', { class: 'mao-dedo' }, b)); /* o CSS mexe só no dedo, na medida da folha de 32 */ el('path', { d: TRACO[0][0], fill: 'none', stroke: '#070B16', 'stroke-width': 1.6, 'stroke-linejoin': 'round' }, c); TRACO.forEach(([d, fill]) => el('path', { d, fill }, c)); },
  };
})();
