/* Transformer 3D — as fotos de mentira que os modelos de visão leem: um lugar pintado por fórmula e uma ou mais figuras em cima.
   A rede recebe a cena em 32 × 32 pontos com 3 cores; a tela mostra a mesma cena, da mesma receita, com mais pontos. Sem DOM. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'), require('./figuras.js'));
  else root.TPC = factory(root.TPE, root.TPF);
})(typeof self !== 'undefined' ? self : this, function (E, F) {
  'use strict';
  const LADO = 32, VAR = 6, range = n => [...Array(n).keys()], lim = v => Math.max(0, Math.min(1, v)), mist = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255), suave = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); };

  /* ================= figuras: cada uma guarda versões menores, para reduzir sem serrilhar ================= */
  const lidas = {}, bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  function figura(nome) {
    if (lidas[nome]) return lidas[nome];
    const [w, h, p, d] = F[nome], P = bytes(p), I = bytes(d), a = new Float32Array(w * h * 4);
    for (let i = 0; i < w * h; i++) { const k = I[i] * 4, o = P[k + 3] / 255; for (let t = 0; t < 3; t++) a[i * 4 + t] = P[k + t] / 255 * o; a[i * 4 + 3] = o; }
    const niveis = [{ w, h, a }]; while (Math.max(niveis[niveis.length - 1].w, niveis[niveis.length - 1].h) > 8) niveis.push(metade(niveis[niveis.length - 1]));
    return (lidas[nome] = { w, h, niveis });
  }
  function metade(n) { const w = Math.ceil(n.w / 2), h = Math.ceil(n.h / 2), a = new Float32Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let t = 0; t < 4; t++) { let s = 0; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) if (y * 2 + j < n.h && x * 2 + i < n.w) s += n.a[((y * 2 + j) * n.w + x * 2 + i) * 4 + t]; a[(y * w + x) * 4 + t] = s / 4; } return { w, h, a }; }
  function amostra(n, u, v, out) { const X = u * n.w - 0.5, Y = v * n.h - 0.5, x = Math.floor(X), y = Math.floor(Y), fx = X - x, fy = Y - y; out[0] = out[1] = out[2] = out[3] = 0; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const a = x + i, b = y + j; if (a < 0 || b < 0 || a >= n.w || b >= n.h) continue; const p = (i ? fx : 1 - fx) * (j ? fy : 1 - fy), k = (b * n.w + a) * 4; for (let t = 0; t < 4; t++) out[t] += p * n.a[k + t]; } return out; }
  // largura e altura da figura quando o lado maior mede s
  const medida = (nome, s) => { const [w, h] = F[nome], m = Math.max(w, h); return [s * w / m, s * h / m]; };

  /* ================= lugares: (x, y) de 0 a 1 → cor. v troca o sol, os morros e as nuvens de lugar ================= */
  const morro = (x, v, b, a, f) => b + a * Math.sin(x * f + v * 1.7) + a * 0.5 * Math.sin(x * f * 2.3 + v * 2.9), disco = (x, y, cx, cy, r, e = 0.012) => 1 - suave(r - e, r + e, Math.hypot(x - cx, y - cy)), nuvem = (x, y, cx, cy, r) => Math.max(disco(x, y, cx, cy, r, 0.02), disco(x, y, cx - r * 1.1, cy + r * 0.3, r * 0.7, 0.02), disco(x, y, cx + r * 1.15, cy + r * 0.25, r * 0.75, 0.02)), solta = (i, v) => { const a = Math.sin(i * 127.1 + v * 311.7) * 43758.5453, b = Math.sin(i * 269.5 + v * 183.3) * 24634.6345; return [a - Math.floor(a), b - Math.floor(b)]; }, H = Object.fromEntries(Object.entries({ ceu1: '#5DB4F5', ceu2: '#CDEBFF', sol: '#FFE27A', branco: '#FFFFFF', morro: '#6DBE5B', grama1: '#8FD35F', grama2: '#4E9F3D', mar1: '#1E88C9', mar2: '#5FC7DE', areia1: '#F7DDA0', areia2: '#E2B766', gelo1: '#A9CBE8', gelo2: '#E8F3FC', neve1: '#FFFFFF', neve2: '#D3E4F4', serra: '#8FAFD0', mata1: '#BFE3B0', mata2: '#2F7A45', mata3: '#1C5633', chao: '#3C6B34', fundo1: '#2BA7DE', fundo2: '#0A3D78', des1: '#FFB45E', des2: '#FFE0A8', duna1: '#E98A45', duna2: '#C4602F', noite1: '#1B1145', noite2: '#4B2A86', planeta: '#F08FC0', cid1: '#7CC4F2', cid2: '#E3F3FD', predio1: '#7F93B8', predio2: '#9FB2D2', rua: '#6B7280', calcada: '#B9C0CC' }).map(([k, s]) => [k, hex(s)]));
  const LUGARES = {
    parque(x, y, v) { let c = mist(H.ceu1, H.ceu2, y / 0.6); c = mist(c, H.sol, disco(x, y, 0.16 + 0.13 * v, 0.17, 0.075)); c = mist(c, H.branco, 0.9 * nuvem(x, y, (0.72 + 0.17 * v) % 1, 0.22, 0.055)); if (y > morro(x, v, 0.52, 0.04, 6)) c = H.morro; const g = morro(x, v + 3, 0.63, 0.015, 5); return y > g ? mist(H.grama1, H.grama2, (y - g) / 0.38) : c; },
    praia(x, y, v) { let c = mist(H.ceu1, H.ceu2, y / 0.45); c = mist(c, H.sol, disco(x, y, 0.84 - 0.13 * v, 0.17, 0.085)); if (y > 0.42) c = mist(H.mar1, H.mar2, (y - 0.42) / 0.2); const a = morro(x, v, 0.62, 0.015, 7); if (y > a - 0.02) c = H.branco; return y > a ? mist(H.areia1, H.areia2, (y - a) / 0.38) : c; },
    neve(x, y, v) { let c = mist(H.gelo1, H.gelo2, y / 0.55); const p = 0.3 + 0.9 * Math.abs(((x * 2.2 + v * 0.31) % 1) - 0.5); if (y > p) c = y < p + 0.09 ? H.neve1 : H.serra; const a = morro(x, v, 0.6, 0.03, 5); if (y > a) c = mist(H.neve1, H.neve2, (y - a) / 0.4); for (let i = 0; i < 16; i++) { const [a1, b1] = solta(i, v); c = mist(c, H.branco, disco(x, y, a1, b1 * 0.6, 0.011)); } return c; },
    floresta(x, y, v) { let c = mist(H.mata1, H.mata2, y / 0.9); const arv = (n, d, topo, base, larg, cor) => { const q = x * n + d, i = Math.floor(q), f = Math.abs(q - i - 0.5), t = topo + 0.07 * Math.sin(i * 2.1 + v); if (y > t && y < base) { const k = (y - t) / (base - t), dente = 0.16 + 0.3 * k + 0.12 * ((k * 3) % 1); if (f < dente * larg) c = cor; } }; arv(6, v * 0.37, 0.12, 0.7, 1, H.mata2); arv(4, v * 0.53 + 0.4, 0.2, 0.74, 1, H.mata3); const a = morro(x, v, 0.7, 0.012, 6); return y > a ? mist(H.grama2, H.chao, (y - a) / 0.3) : c; },
    mar(x, y, v) { let c = mist(H.fundo1, H.fundo2, y); const raio = Math.sin((x + y * 0.45) * 13 + v * 1.9); c = mist(c, H.branco, 0.16 * Math.max(0, raio) * (1 - y)); for (let i = 0; i < 9; i++) { const cx = (i * 0.29 + v * 0.17) % 1, cy = (i * 0.417 + v * 0.11) % 1, r = 0.012 + 0.006 * (i % 3); c = mist(c, H.branco, 0.55 * disco(x, y, cx, cy, r)); } const a = morro(x, v, 0.9, 0.02, 7); return y > a ? mist(H.areia2, H.fundo2, 0.35) : c; },
    deserto(x, y, v) { let c = mist(H.des1, H.des2, y / 0.55); c = mist(c, H.branco, 0.85 * disco(x, y, 0.2 + 0.12 * v, 0.2, 0.085)); if (y > morro(x, v, 0.52, 0.05, 4)) c = H.duna1; const a = morro(x, v + 2, 0.64, 0.04, 5); return y > a ? mist(H.duna1, H.duna2, 0.35 + (y - a) / 0.5) : c; },
    espaco(x, y, v) { let c = mist(H.noite1, H.noite2, lim(y + 0.18 * Math.sin(x * 5 + v))); for (let i = 0; i < 24; i++) { const [a, b] = solta(i, v); c = mist(c, H.branco, 0.9 * disco(x, y, a, b, 0.006 + 0.005 * (i % 3 === 0), 0.006)); } const px = v % 2 ? 0.84 : 0.16, py = 0.16 + 0.03 * v; c = mist(c, H.planeta, disco(x, y, px, py, 0.095)); const an = Math.hypot((x - px) / 0.17, (y - py + (x - px) * 0.3) / 0.035); return mist(c, H.sol, 0.9 * (an > 0.75 && an < 1 ? 1 : 0)); },
    cidade(x, y, v) { let c = mist(H.cid1, H.cid2, y / 0.6); c = mist(c, H.branco, 0.9 * nuvem(x, y, (0.2 + 0.23 * v) % 1, 0.13, 0.045)); [[7, 0.3, H.predio2, 0], [5, 0.38, H.predio1, 0.4]].forEach(([n, t, cor, d]) => { const q = x * n + d + v * 0.6, i = Math.floor(q), f = q - i, topo = t + 0.11 * Math.sin(i * 2.7 + v); if (y > topo && f > 0.06) { c = cor; const jx = (f * 4) % 1, jy = ((y - topo) * 18) % 1; if (jx > 0.35 && jx < 0.75 && jy > 0.35 && jy < 0.75) c = mist(cor, H.sol, 0.7); } }); if (y > 0.63) c = H.calcada; if (y > 0.68) c = y > 0.835 && y < 0.855 && (x * 5 + v * 0.3) % 1 < 0.55 ? H.branco : H.rua; return c; },
  };
  const tela = {}; // o lugar pintado uma vez só por tamanho e variação
  function lugar(nome, v, n) { const k = nome + v + '_' + n; if (tela[k]) return tela[k]; const o = new Float32Array(n * n * 3), f = LUGARES[nome], s = n <= 64 ? 3 : 2; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const q = (y * n + x) * 3; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const c = f((x + (i + 0.5) / s) / n, (y + (j + 0.5) / s) / n, v); for (let t = 0; t < 3; t++) o[q + t] += c[t] / (s * s); } } return (tela[k] = o); }

  /* ================= pintar uma receita: { f: lugar, v: variação, obj: [{ n: figura, x, y, s, vira }] }, medidas em fração da imagem ================= */
  const VOA = { aviao: 1 };
  function pinta(rc, n) {
    const o = Float32Array.from(lugar(rc.f, rc.v, n)), cob = new Float32Array(n * n), px = [0, 0, 0, 0], solto = rc.f === 'mar' || rc.f === 'espaco';
    rc.obj.forEach(b => { const fig = figura(b.n), [w, h] = medida(b.n, b.s), esc = Math.max(fig.w, fig.h) / (b.s * n), nv = fig.niveis[Math.max(0, Math.min(fig.niveis.length - 1, Math.round(Math.log2(Math.max(1, esc)))))];
      if (!solto && !VOA[b.n]) { const cx = b.x + w / 2, cy = b.y + h * 0.97, rx = w * 0.5, ry = Math.max(0.018, h * 0.07); for (let y = Math.max(0, Math.floor((cy - ry) * n)); y < Math.min(n, (cy + ry) * n); y++) for (let x = Math.max(0, Math.floor((cx - rx) * n)); x < Math.min(n, (cx + rx) * n); x++) { const d = Math.hypot(((x + 0.5) / n - cx) / rx, ((y + 0.5) / n - cy) / ry), k = 1 - 0.38 * (1 - suave(0.3, 1, d)); for (let t = 0; t < 3; t++) o[(y * n + x) * 3 + t] *= k; } }
      for (let y = Math.max(0, Math.floor(b.y * n) - 1); y < Math.min(n, (b.y + h) * n + 1); y++) for (let x = Math.max(0, Math.floor(b.x * n) - 1); x < Math.min(n, (b.x + w) * n + 1); x++) { let u = ((x + 0.5) / n - b.x) / w; const v = ((y + 0.5) / n - b.y) / h; if (b.vira) u = 1 - u; amostra(nv, u, v, px); if (px[3] < 0.004) continue; const q = y * n + x; for (let t = 0; t < 3; t++) o[q * 3 + t] = px[t] + o[q * 3 + t] * (1 - px[3]); cob[q] = Math.max(cob[q], px[3]); } });
    return { o, cob };
  }
  // o que a rede lê: 32 linhas de 32 pontos [r, g, b]. A receita vai junto, para a tela desenhar maior; cob diz quanto de cada ponto é figura
  function faz(rc) { const { o, cob } = pinta(rc, LADO), g = range(LADO).map(y => range(LADO).map(x => { const q = (y * LADO + x) * 3; return [o[q], o[q + 1], o[q + 2]]; })); g.foto = rc; g.cob = cob; return g; }
  // corta em pedaços de lado k: uma linha por pedaço, k·k·3 números, com o zero no cinza médio
  const pedacos = (g, k) => { const m = g.length / k, out = []; for (let p = 0; p < m * m; p++) { const y0 = Math.floor(p / m) * k, x0 = (p % m) * k, l = new Array(k * k * 3); for (let y = 0, q = 0; y < k; y++) for (let x = 0; x < k; x++) { const c = g[y0 + y][x0 + x]; l[q++] = c[0] * 2 - 1; l[q++] = c[1] * 2 - 1; l[q++] = c[2] * 2 - 1; } out.push(l); } return out; };
  // quanto de figura há em cada pedaço, de 0 a 1 (menos de 6% conta como vazio)
  const tinta = (g, k) => { const m = LADO / k, c = g.cob || new Float32Array(LADO * LADO); return range(m * m).map(p => { let s = 0; for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) s += c[(Math.floor(p / m) * k + y) * LADO + (p % m) * k + x]; s /= k * k; return s < 0.06 ? 0 : s; }); };
  // troca pedaços de lugar: na casa p entra o pedaço ord[p]
  const mistura = (g, k, ord) => { const m = LADO / k; return range(LADO).map(y => range(LADO).map(x => { const o = ord[Math.floor(y / k) * m + Math.floor(x / k)]; return g[Math.floor(o / m) * k + y % k][(o % m) * k + x % k]; })); };
  // uma figura sozinha, num lugar sorteado da lista
  function uma(n, fundos, rng, o = {}) { const s = (o.min || 0.5) + rng() * ((o.max || 0.78) - (o.min || 0.5)), [w, h] = medida(n, s), f = fundos[Math.floor(rng() * fundos.length)]; return faz({ f, v: Math.floor(rng() * VAR), obj: [{ n, s, x: rng() * (1 - w), y: altura(n, f, h, rng), vira: rng() < 0.5 }] }); }
  // quem tem os pés no chão fica no chão; no mar, no espaço ou voando, pode estar em qualquer altura
  const altura = (n, f, h, rng) => (n === 'aviao' || f === 'mar' || f === 'espaco' ? 0.02 + rng() * (0.96 - h) : Math.max(0.02, 0.74 + rng() * 0.23 - h));
  // põe o centro da figura i em (x, y), sem sair da imagem
  const move = (rc, x, y, i = 0) => { const obj = rc.obj.map(b => Object.assign({}, b)), b = obj[i]; if (b) { const [w, h] = medida(b.n, b.s); b.x = Math.max(0, Math.min(1 - w, x - w / 2)); b.y = Math.max(0, Math.min(1 - h, y - h / 2)); } return Object.assign({}, rc, { obj }); };
  return { LADO, VAR, LUGARES: Object.keys(LUGARES), medida, altura, pinta, faz, pedacos, tinta, mistura, uma, move };
});
