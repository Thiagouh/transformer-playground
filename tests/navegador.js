/* O que todo teste de tela usa: abrir o Chromium com 3D por software, servir o site sem servidor e esperar o modelo ficar pronto.
   Não é um teste: os outros arquivos desta pasta é que chamam.      (precisa do playwright: npm i -D playwright) */
'use strict';
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const root = path.join(__dirname, '..'), URL_SITE = 'http://app.test/', MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const OUTROS = ['bert', 'original', 'mixtral', 'vit', 'swin', 'detr', 'sam', 'dit', 'whisper', 'clip', 'llava']; // todos menos o GPT

const chrome = () => chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
// onde: uma página ou um contexto do playwright
const serve = onde => onde.route(URL_SITE + '**', r => {
  const f = path.join(root, decodeURIComponent(new URL(r.request().url()).pathname).replace(/^\/$/, '/index.html'));
  return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: MIME[path.extname(f)] || 'application/octet-stream' }) : r.fulfill({ status: 404 });
});
const pronto = (p, timeout = 120000) => p.waitForFunction(() => !document.querySelector('#wstart').disabled, null, { timeout, polling: 100 });
const pastaDeFotos = () => { const d = path.join(__dirname, 'telas'); fs.mkdirSync(d, { recursive: true }); return d; };

module.exports = { root, URL_SITE, OUTROS, chrome, serve, pronto, pastaDeFotos };
