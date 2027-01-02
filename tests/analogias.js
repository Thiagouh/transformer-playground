/* Toda analogia diz onde falha (Glynn, Teaching With Analogies, passo 5): no código ela é { diz, falha }, e a tela mostra as duas partes.
   Lê os arquivos, sem navegador. Os modelos já revisados não podem ter analogia em texto solto; os outros aparecem na contagem do que falta.
   node tests/analogias.js */
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), ler = f => fs.readFileSync(path.join(root, f), 'utf8');
const REVISADOS = ['sam', 'mixtral', 'dit', 'whisper', 'llava', 'bert', 'original', 'vit', 'swin', 'detr', 'clip', 'gpt']; // cresce a cada modelo revisado
const hist = ler('js/modelos/historias.js'), blocos = {}; hist.split(/(?=\n  W\.HISTORIAS\.)/).forEach(b => { const m = b.match(/^\n  W\.HISTORIAS\.(\w+)/); if (m) blocos[m[1]] = b; });
const modelos = fs.readdirSync(path.join(root, 'js/modelos')).filter(f => /^mod_\w+\.js$/.test(f)).map(f => f.slice(4, -3));
const fontes = id => id === 'gpt' ? fs.readdirSync(path.join(root, 'js/gpt')).map(f => ler('js/gpt/' + f)).join('\n') : ler(`js/modelos/mod_${id}.js`) + (blocos[id] || '');
// texto solto: ana: '…', ana: `…`, ana: "…", itens de ana: ['…', …] e o segundo argumento de jogo('…', '…')
const soltas = s => (s.match(/\bana: ?['"`]/g) || []).length + [...s.matchAll(/\bana: ?\[([^\]]*)\]/g)].reduce((t, m) => t + (m[1].match(/(^|,)\s*['"`]/g) || []).length, 0) + (s.match(/\bjogo\('(?:[^'\\]|\\.)*', ?['`]/g) || []).length;
const comLimite = s => (s.match(/\bana: ?\{ ?diz:/g) || []).length, semFalha = s => [...s.matchAll(/\bana: ?\{ ?diz:((?:[^{}]|\{[^{}]*\})*)\}/g)].filter(m => !/\bfalha:/.test(m[1])).length;
const erros = [], linhas = [];
['gpt', ...modelos].forEach(id => { const s = fontes(id), a = soltas(s), b = comLimite(s), c = semFalha(s); linhas.push(`${id.padEnd(9)} ${String(b).padStart(3)} com limite, ${String(a).padStart(3)} sem`); if (REVISADOS.includes(id) && (a || c)) erros.push(`${id}: ${a + c} analogias sem dizer onde falham`); });
console.log(linhas.join('\n'));
console.log(erros.length ? erros.map(e => '✗ ' + e).join('\n') : `✓ os modelos revisados (${REVISADOS.join(', ')}) dizem onde cada analogia falha`); process.exit(erros.length ? 1 : 0);
