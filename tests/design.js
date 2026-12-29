/* Confere se a interface segue o DESIGN.md: nenhum valor solto no world.css, texto com contraste suficiente
   e as cores de significado iguais no CSS (tokens.css) e no 3D (W.COL, em core.js).
   node tests/design.js */
'use strict';
const fs = require('fs'), path = require('path'), ler = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const semNota = s => s.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')).replace(/@font-face\{[^}]*\}/g, '');
const tokens = semNota(ler('css/tokens.css')), css = semNota(ler('css/world.css')), erros = [];
const T = {}; for (const [, n, v] of tokens.matchAll(/--([\w-]+):([^;}]+)/g)) if (!(n in T)) T[n] = v.trim();

// exceções descritas no DESIGN.md: letra de desenho, ícone feito de caractere, contorno de número e foco na folha clara
const ICONE = /\.ic\b|\.x\b|\.warr|\.tbback|\.swx|\.recenter|\.faqref/, COR_LIVRE = new Set(['#FFFFFF', '#05081488', '#050814', '#0E7490']);
for (const m of css.matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
  const sel = m[1].trim(), linha = css.slice(0, m.index + m[0].indexOf('{')).split('\n').length, ruim = s => erros.push(`world.css:${linha} ${sel.slice(0, 50)} { ${s} }`);
  for (const d of m[2].split(';')) {
    const k = d.slice(0, d.indexOf(':')).trim(), v = d.slice(d.indexOf(':') + 1).trim(); if (!k) continue;
    for (const [h] of v.matchAll(/#[0-9a-f]{6,8}\b/gi)) if (!COR_LIVRE.has(h.toUpperCase())) ruim(`${k}: cor solta ${h}`);
    for (const [, n] of v.matchAll(/var\(--([\w-]+)\)/g)) if (!(n in T) && !['c', 'lc'].includes(n)) ruim(`token --${n} não existe`);
    if (/^(padding|margin)|gap$/.test(k) && !/max\(|env\(/.test(v)) for (const [, n] of v.matchAll(/(?<![\w.])(\d+(?:\.\d+)?)px/g)) if (+n > 0 && +n < 48) ruim(`${k}: espaço solto ${n}px`);
    if (k === 'border-radius' && /\d+px/.test(v)) ruim(`canto solto ${v}`);
    if ((k === 'font-size' || k === 'font') && /[\d.]+px/.test(v) && !/svg/.test(sel) && !ICONE.test(sel)) ruim(`letra solta ${v}`);
  }
}
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
for (const t of ['titulo', 'texto', 'texto-2', 'apoio', 'legenda', 'acao', 'dica', 'aviso', 'aviso-texto']) for (const f of ['fundo', 'painel', 'campo']) { const r = contraste(T[t], T[f]); if (r < 4.5) erros.push(`contraste --${t} sobre --${f}: ${r.toFixed(2)}`); }
for (const f of ['acao', 'atencao', 'dica', 'norma']) { const r = contraste(T.tinta, T[f]); if (r < 4.5) erros.push(`contraste --tinta sobre --${f}: ${r.toFixed(2)}`); }
const col = ler('js/palco/core.js').match(/W\.COL = \{([^}]+)\}/)[1], COL = Object.fromEntries([...col.matchAll(/(\w+): '(#\w+)'/g)].map(m => [m[1], m[2]]));
for (const [a, b] of [['q', 'query'], ['k', 'key'], ['v', 'value'], ['att', 'atencao'], ['mlp', 'mlp'], ['res', 'residual'], ['param', 'parametro'], ['act', 'ativacao'], ['pos', 'posicao'], ['norm', 'norma'], ['logit', 'logits'], ['neg', 'aviso']]) if (COL[a] !== T[b]) erros.push(`W.COL.${a} (${COL[a]}) difere de --${b} (${T[b]})`);
const h = ler('index.html'); if (h.indexOf('tokens.css') < 0 || h.indexOf('tokens.css') > h.indexOf('world.css')) erros.push('index.html: tokens.css precisa vir antes de world.css');

console.log(erros.length ? erros.map(e => '✗ ' + e).join('\n') + `\n\n${erros.length} problemas` : '✓ tokens, contraste e cores em ordem');
process.exit(erros.length ? 1 : 0);
