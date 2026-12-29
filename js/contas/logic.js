/* Transformer 3D — regras da interface sem desenho: funções puras, testadas em tests/run.js.
   Aqui mora o que já quebrou o site uma vez (frase vazia, treino trocado no meio, reprodução que não parava). */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.TPL = factory(); })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Senha de vez: cada ação nova invalida as anteriores. Um timer, um treino ou uma animação só age se ainda for a vez dele.
  function turn() { let n = 0; return { next: () => ++n, valid: t => t === n, cancel: () => { n++; } }; }

  // Frase digitada → frase que o modelo pode usar. Sem nenhuma palavra não há o que prever: fica a anterior.
  function sentence(typed, previous, encode) {
    const text = String(typed == null ? '' : typed).trim().replace(/\s+/g, ' ');
    return text && encode(text).length ? { text, empty: false } : { text: previous, empty: true };
  }

  // Visão geral do mapa: uma fila só, que dobra como dominó. A fileira de cima vai para a direita, a peça da curva fica entre
  // as duas fileiras, e a de baixo volta para a esquerda, a partir de onde a de cima parou.
  // xs: posição de cada estação na fila reta · rows: quantas fileiras · pitch: distância entre fileiras · canTurn(k): a estação k
  // pode ser a da curva? (as muito grandes bateriam nas vizinhas). Devolve { at: [{ x, z, row, turn }], w, rows }.
  function domino(xs, rows, pitch, canTurn = () => true) {
    const n = xs.length; let turns = [0], w = xs[n - 1] - xs[0];
    // escolhe as curvas que deixam a fileira mais longa o mais curta possível: best[k] = menor largura de uma fila que termina numa curva em k
    let best = xs.map((x, k) => (k ? null : { w: 0, t: [0] }));
    const step = k => best.reduce((m, b, j) => { if (!b || j >= k) return m; const c = Math.max(b.w, xs[k] - xs[j]); return !m || c < m.w - 1e-9 ? { w: c, t: b.t.concat(k) } : m; }, null);
    for (let r = 1; r <= rows; r++) {
      const end = step(n - 1); if (end && end.w < w - 1e-9) { w = end.w; turns = end.t.slice(0, -1); }
      best = xs.map((x, k) => (k > 0 && k < n - 1 && canTurn(k) ? step(k) : null));
    }
    const at = []; let r = 0;
    for (let k = 0; k < n; k++) {
      while (r + 1 < turns.length && k > turns[r + 1]) r++;
      const from = turns[r], to = turns[r + 1], last = to == null, d = xs[k] - xs[from], u = last ? d : d * w / (xs[to] - xs[from]); // toda fileira que faz curva vai de borda a borda
      const turn = !last && k === to; at.push({ x: r % 2 ? w - u : u, z: (r + (turn ? 0.5 : 0)) * pitch, row: r, turn });
    }
    return { at, w, rows: turns.length };
  }
  // Quantas fileiras deixam a fila maior na tela. o: { pitch, depth, high, tilt } da cena e { aw, ah } da área livre.
  function dominoFit(xs, o) {
    let best = null, bs = -1;
    for (let r = 1; r <= Math.max(1, Math.floor(xs.length / 3)); r++) {
      const d = domino(xs, r, o.pitch, o.canTurn), sc = Math.min(o.aw / (d.w + 8), o.ah / (((d.rows - 1) * o.pitch + o.depth) * Math.cos(o.tilt) + o.high * Math.sin(o.tilt)));
      if (sc > bs * 1.02) { bs = sc; best = d; }
    }
    return best;
  }

  // Quebra um texto em linhas de até `max` letras, sem partir palavras (o SVG não quebra linha sozinho).
  function wrapText(s, max) {
    const out = []; let line = '';
    String(s).split(' ').forEach(w => { if (line && (line + ' ' + w).length > max) { out.push(line); line = w; } else line = line ? line + ' ' + w : w; });
    if (line) out.push(line);
    return out;
  }

  // Que lugar um número ocupa na tabela dele: posição do maior para o menor, limites e o recorte (até `mr` linhas × `mc` colunas) em volta da célula.
  function place(M, r, c, mr = 8, mc = 12) {
    const all = [].concat(...M).filter(Number.isFinite), v = M[r][c], cut = (n, at, max) => { const a = n <= max ? 0 : Math.max(0, Math.min(n - max, at - (max >> 1))); return [a, Math.min(n, a + max)]; };
    return { v, all, rank: 1 + all.filter(x => x > v).length, n: all.length, min: Math.min(...all), max: Math.max(...all), rows: cut(M.length, r, mr), cols: cut(M[0].length, c, mc) };
  }

  // Quais linhas de uma tabela enorme mostrar: primeiro as obrigatórias, depois a lista de reserva, até `max`. Na ordem da tabela. Cabendo tudo, mostra tudo.
  function pickRows(total, must, fill, max) {
    if (total <= max) return Array.from({ length: total }, (_, i) => i);
    const s = new Set(); [must, fill].forEach(a => a.forEach(i => { if (i >= 0 && i < total && s.size < max) s.add(i); })); for (let i = 0; s.size < max; i++) s.add(i);
    return [...s].sort((a, b) => a - b);
  }

  // Passos em que o treino tira um retrato do modelo: muitos no começo, quando tudo muda rápido.
  function filmSteps(steps) { const out = []; for (let k = 0; k < steps; k += k < 20 ? 2 : k < 100 ? 8 : k < 500 ? 25 : 50) out.push(k); return out.concat(steps); }

  // Dois dedos no touchpad e roda do mouse chegam ao navegador como o mesmo evento (wheel). Esta função diz qual foi:
  // 'pinch' (pinça, ou Ctrl + roda), 'pad' (dois dedos deslizando) ou 'mouse' (roda).
  // A roda anda em dentes: um eixo só, em linhas ou em múltiplos de 120 no wheelDelta. O touchpad manda valores quebrados e mistura os eixos.
  // Reconhecido o touchpad, o gesto inteiro (eventos com menos de 250 ms entre si) continua sendo dele, mesmo que um valor caia em 120.
  function wheelKind() {
    let last = -Infinity, pad = false;
    return (e, now) => {
      const cont = now - last < 250; last = now;
      if (e.ctrlKey) { pad = false; return 'pinch'; }
      if (e.deltaMode) { pad = false; return 'mouse'; }
      if (cont && pad) return 'pad';
      const wx = e.wheelDeltaX, wy = e.wheelDeltaY, both = !!(e.deltaX && e.deltaY), w = Math.abs(wx || wy || 0);
      const notch = w ? w % 120 === 0 : Math.abs(e.deltaY) >= 50;
      pad = both || !notch; return pad ? 'pad' : 'mouse';
    };
  }

  // Quantos parâmetros cada peça de um Transformer estilo GPT-2 tem. att, ffn e norm são de um bloco (norm: uma das duas).
  function paramCount({ V, d, H, dh, dff, L, T, qkvBias, outBias }) {
    const p = { emb: V * d, pos: T * d, norm: 2 * d, att: 3 * H * dh * (d + (qkvBias ? 1 : 0)) + H * dh * d + d, ffn: d * dff + dff + dff * d + d, normf: 2 * d, out: outBias ? V : 0 };
    p.block = 2 * p.norm + p.att + p.ffn; p.total = p.emb + p.pos + L * p.block + p.normf + p.out; return p;
  }

  // n itens espalhados por igual na lista: uma amostra que passa por todos os tipos de frase, e é sempre a mesma.
  function espalha(lista, n) { return lista.length <= n ? lista : Array.from({ length: n }, (_, i) => lista[Math.floor(i * lista.length / n)]); }

  // Lê a curva de erro de um peso. pts: [valor, erro], em passos iguais, com o valor aprendido no meio.
  // fundo e lo: onde a curva é mais baixa (entre dois pontos, por uma parábola). borda: o fundo está fora do trecho medido.
  function vale(pts) {
    const Y = pts.map(p => p[1]), meio = (pts.length - 1) / 2, here = Y[meio], k = Y.indexOf(Math.min(...Y)), borda = k === 0 || k === pts.length - 1; let fundo = pts[k][0], lo = Y[k];
    if (!borda) { const a = Y[k - 1], c = Y[k + 1], curva = a - 2 * lo + c; if (curva > 0) { const t = (a - c) / (2 * curva); fundo += t * (pts[1][0] - pts[0][0]); lo -= (a - c) * t / 4; } }
    const amp = Math.max(...Y) - lo, desvio = Math.abs(fundo - pts[meio][0]) / (pts[pts.length - 1][0] - pts[meio][0]), perto = desvio < 0.06;
    return { here, fundo, lo, borda, desvio, perto, gain: Math.max(0, here - lo), flat: amp < 0.12, marca: !borda && !perto && amp >= 0.02 };
  }

  /* ---------- páginas ----------
     Uma página é um modelo numa seção (#vit-mapa, #gpt-lab, #comparar). Mudar de parada, aba, passo ou dúvida continua na mesma página:
     só a troca de página entra no histórico do navegador e muda o título da aba. */
  const SECOES = { historia: 'História', mapa: 'Mapa', camadas: 'Camadas', camada: 'Camada', cena: 'Etapa', espaco: 'Espaço', treino: 'Treino', lab: 'Laboratório', avancado: 'Avançado', duvidas: 'Dúvidas', comparar: 'Comparar' };
  const CENAS3D = new Set(['tradutor3d', 'gpt3d', 'bert3d', 'vit3d', 'moe3d']); // cenas que pertencem ao Avançado

  // nome da cena → seção da barra; null quando a cena é uma etapa aberta a partir de outra seção
  function secaoDe(cena) {
    const n = String(cena || '').replace(/^m_/, ''); if (n === 'intro') return 'historia'; if (n === 'faq') return 'duvidas'; if (CENAS3D.has(n)) return 'avancado';
    return n in SECOES && n !== 'camada' && n !== 'cena' ? n : null;
  }
  // endereço → página. Numa cena 3D os dois últimos números são o bloco e o passo: o nome dela faz parte da página
  function pagina(h) {
    const P = String(h || '').split('-'); if (P[0] === 'comparar') return 'comparar'; return P[1] === 'cena' ? P.slice(0, -2).join('-') : P.slice(0, 2).join('-');
  }
  // endereço → título da aba do navegador
  function titulo(h, nomeDe) {
    const [m, s] = String(h || '').split('-'), site = 'Transformer 3D'; if (!m) return site; if (m === 'comparar') return `Comparar modelos · ${site}`;
    return `${SECOES[s] || SECOES.mapa} · ${nomeDe(m)} · ${site}`;
  }

  /* Onde uma camada fica no mapa, e que passo do Espaço mostra os vetores dela.
     P: paradas do mapa [{ id, cap }] (cap = camada que a parada abre) · C: camadas [{ id, reg }] · S: passos do Espaço [{ onde }]
     onde: 'pos' (os vetores que saem dessa camada), 'b1-n1..b1-soma2' (os que saem da última; as do meio trabalham para eles)
     ou { cam, cobre, parada }, para os casos especiais. Sem onde, o passo não é um lugar do modelo: é um experimento.
     Devolve índices; -1 quer dizer que não há correspondência, e a tela não mostra nenhuma. */
  function elos(P, C, S) {
    const ic = id => { const i = C.findIndex(c => c.id === id); if (i < 0) throw new Error('camada que não existe: ' + id); return i; };
    const caps = P.map(p => (p.cap ? ic(p.cap) : -1)), ult = f => caps.reduce((a, c, k) => (c >= 0 && f(c) && (a < 0 || c >= caps[a]) ? k : a), -1);
    const par = C.map((c, i) => {
      const igual = ult(x => x === i); if (igual >= 0) return igual;
      const antes = ult(x => x < i), prox = Math.min(...caps.filter(x => x > i)), dep = Number.isFinite(prox) ? ult(x => x === prox) : -1, perto = k => k >= 0 && C[caps[k]].reg === c.reg;
      const m = /^(?:(.+)-)?([^-]+)$/.exec(c.id), qkv = C.findIndex(q => q.id === (m[1] ? m[1] + '-' : '') + 'qkv');
      if (dep >= 0 && (/^(nota|vies|n2|m1|m2)$/.test(m[2]) || (m[2] === 'n1' && qkv > i))) return dep; // prepara a conta seguinte
      return perto(antes) ? antes : perto(dep) ? dep : -1;
    });
    const passos = S.map(s => { let o = s.onde; if (!o) return null; if (typeof o === 'string') { const f = o.split('..'); o = { cam: f[f.length - 1], cobre: [f] }; }
      const cam = ic(o.cam), p = o.parada ? P.findIndex(q => q.id === o.parada) : par[cam]; if (o.parada && p < 0) throw new Error('parada que não existe: ' + o.parada);
      return { cam, par: p, cobre: (o.cobre || [[o.cam]]).map(f => [ic(f[0]), ic(f[f.length - 1])]) }; });
    const esp = C.map((_, i) => passos.findIndex(s => s && s.cobre.some(([a, b]) => a <= i && i <= b)));
    // de onde os vetores chegam: o último passo que já aconteceu quando esta camada começa
    const chega = C.map((_, i) => passos.reduce((a, s, k) => (s && s.cobre.length && s.cam <= i && (a < 0 || s.cam > passos[a].cam) ? k : a), -1));
    return { par, passos, esp, chega, cap: caps };
  }

  // “W_Q” → [['W', false], ['Q', true]]: o que vem depois do _ de W, b, h ou O é índice, escrito menor e mais baixo
  function indices(s) { const L = []; let a = 0; for (const m of String(s).matchAll(/(?<![\p{L}\d_])([WbhO])_([A-Za-z]{1,3}\d?|\d)(?![\p{L}\d_])/gu)) { L.push([s.slice(a, m.index) + m[1], false], [m[2], true]); a = m.index + m[0].length; } if (a < String(s).length || !L.length) L.push([String(s).slice(a), false]); return L; }

  /* A lente da barra de passos. d: distância até o ponteiro (com sinal); lado: quanto sobra da barra daquele lado.
     Devolve o deslocamento e o aumento. Quem está perto se afasta, o resto se junta um pouco, a ponta não sai do lugar e a ordem nunca muda. */
  function lente(d, lado, larg, zoom) {
    if (lado <= 0) return { d: 0, s: 1 };
    const a = Math.min(Math.abs(d), lado), wT = larg * Math.tanh(lado / larg); let c = (lado - zoom * wT) / (lado - wT), m = zoom;
    if (!(c >= 0.5)) { c = 0.5; m = (lado + wT) / (2 * wT); } // perto da ponta há menos espaço: aumenta menos
    const h = c * a + (m - c) * larg * Math.tanh(a / larg);
    return { d: Math.sign(d) * (h - a), s: c + (m - c) / Math.cosh(a / larg) ** 2 };
  }

  return { indices, elos, SECOES, secaoDe, pagina, titulo, espalha, vale, wheelKind, pickRows, place, filmSteps, turn, sentence, domino, dominoFit, lente, wrapText, paramCount };
});
