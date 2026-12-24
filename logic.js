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

  // Linhas da visão geral do mapa. Deitada: entrada, um bloco por linha, saída. Em pé (fold): cada bloco vira duas linhas,
  // “conversar” (até o Residual 1) e “pensar” (da Norm 2 em diante), senão as estações ficam pequenas demais no celular.
  function mapRows(stations, regionOf, fold) {
    const rows = [];
    stations.forEach((st, k) => {
      const region = regionOf(st, k), last = rows[rows.length - 1];
      if (!last || last.region !== region || (fold && /Norm 2/.test(st.name))) rows.push({ region, items: [k] }); else last.items.push(k);
    });
    return rows;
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

  return { wheelKind, paramCount, pickRows, place, filmSteps, turn, sentence, mapRows, wrapText };
});
