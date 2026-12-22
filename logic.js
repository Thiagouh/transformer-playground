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

  return { turn, sentence, mapRows, wrapText };
});
