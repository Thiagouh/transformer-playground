/* Confere a organização do repositório, sem abrir navegador: toda peça do site está no index.html, na ordem certa, e na tabela do guia técnico;
   as contas (js/contas) não dependem da tela; nenhum id se repete; os caminhos são relativos (o GitHub Pages serve numa subpasta).
   node tests/estrutura.js */
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), ler = f => fs.readFileSync(path.join(root, f), 'utf8'), erros = [];
const PASTAS = ['contas', 'palco', 'gpt', 'modelos', 'site'], html = ler('index.html'), guia = ler('docs/desenvolvimento.md');
const noDisco = PASTAS.flatMap(d => fs.readdirSync(path.join(root, 'js', d)).map(f => `js/${d}/${f}`)), scripts = [...html.matchAll(/<script src="(js\/[^"]+)"/g)].map(m => m[1]);
const soltos = fs.readdirSync(root).filter(f => /\.(js|css)$/.test(f)); if (soltos.length) erros.push(`na raiz só fica o index.html; mova: ${soltos.join(', ')}`);
fs.readdirSync(path.join(root, 'js')).filter(d => !PASTAS.includes(d)).forEach(d => erros.push(`js/${d}: pasta que o guia não conhece`));
noDisco.filter(f => !scripts.includes(f)).forEach(f => erros.push(`${f} existe e não está no index.html`));
scripts.filter(f => !noDisco.includes(f)).forEach(f => erros.push(`${f} está no index.html e não existe`));
scripts.filter((f, i) => scripts.indexOf(f) !== i).forEach(f => erros.push(`${f} aparece duas vezes no index.html`));
noDisco.filter(f => !/\/mod_/.test(f) && !guia.includes('`' + path.basename(f) + '`')).forEach(f => erros.push(`${f} falta na tabela de docs/desenvolvimento.md`));

// ordem de carga: quem é usado vem antes; core.js abre o W, e boot.js, que põe tudo para andar, é o último
const pos = f => scripts.findIndex(s => s.endsWith('/' + f));
scripts.filter(f => f.startsWith('js/contas/')).forEach(f => {
  const s = ler(f); for (const [, d] of s.matchAll(/require\('\.\/([\w.]+)'\)/g)) if (pos(d) > scripts.indexOf(f)) erros.push(`${f} precisa de ${d}, que carrega depois`);
  if (/\bdocument\.(querySelector|getElementById|body|addEventListener)\b|\bTHREE\b/.test(s)) erros.push(`${f} está em contas/ e mexe na tela: contas não desenham`);
});
scripts.forEach((f, i) => { if (/^js\/(palco|gpt|modelos|site)\//.test(f) && i < pos('core.js')) erros.push(`${f} carrega antes de core.js`); });
if (scripts[scripts.length - 1] !== 'js/site/boot.js') erros.push('boot.js precisa ser o último');

const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]); [...new Set(ids.filter((x, i) => ids.indexOf(x) !== i))].forEach(x => erros.push(`id repetido no index.html: ${x}`));
for (const [, u] of html.matchAll(/(?:src|href)="([^"]+)"/g)) { if (u[0] === '/') erros.push(`caminho absoluto no index.html: ${u}`); else if (!/^(https:|data:)/.test(u) && !fs.existsSync(path.join(root, u))) erros.push(`${u} não existe`); }

console.log(erros.length ? erros.map(e => '✗ ' + e).join('\n') + `\n\n${erros.length} problemas` : `✓ ${scripts.length} arquivos no lugar, na ordem e no guia`); process.exit(erros.length ? 1 : 0);
