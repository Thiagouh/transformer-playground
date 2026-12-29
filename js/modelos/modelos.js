/* Transformer 3D — os outros tipos de Transformer. Cada modelo (mod_*.js) tem mapa 3D, Camadas, Espaço, Treino, Laboratório, Avançado
   e Dúvidas próprios; aqui fica o que é comum: a escolha do modelo, o treino ao abrir e as quatro cenas que desenham o que cada um descreve.
   O GPT é o modelo principal do site e continua com as cenas dele. As redes estão em redes.js e as peças 3D em pecas3d.js. */
(function () {
  'use strict';
  const { E, T3, $ } = W, R = window.TPR, K = W.kit, C = W.CAM, { txt, pop } = W.H, P = W.P3, range = n => [...Array(n).keys()], { pct } = W.svg, fmt = (x, d = 2) => W.fmt(x, d).replace('.', ',');
  const big = n => Math.round(n).toLocaleString('pt-BR'), MODELOS = (W.MODELOS = {}), GPT = { id: 'gpt', nome: 'GPT', ano: 2018, fam: 'texto', cor: '#22D3EE', faz: 'escreve a próxima palavra' };
  const FAM = [['texto', 'Texto'], ['imagem', 'Imagem'], ['som', 'Som'], ['os dois', 'Texto e imagem']], ORDEM = ['gpt', 'bert', 'original', 'mixtral', 'vit', 'swin', 'detr', 'sam', 'dit', 'whisper', 'clip', 'llava'];
  W.modelo = 'gpt';
  const mod = () => MODELOS[W.modelo];

  /* ================= registro ================= */
  // def: nome, ano, fam, cor, faz, cria() · S (estado: frase, imagem, palavra…) · dados(net, S) · chips · mapa · camadas · espaco · treino · lab · avancado · faq
  W.novoModelo = (id, def) => {
    if (!FAM.some(f => f[0] === def.fam)) throw new Error(`${id}: a família “${def.fam}” não existe em FAM, e o modelo sumiria da lista`);
    const m = (MODELOS[id] = Object.assign({ id, memo: {} }, def));
    ['lab', 'avancado'].forEach(s => { Object.values(m[s]).forEach(b => { b.col = b.col || m.cor; if (!b.ctl) b.ctl = () => {}; }); K.sets[`${id}:${s}`] = { T: m[s], tab: Object.keys(m[s])[0], name: (s === 'lab' ? 'Bancadas do ' : 'Temas avançados do ') + m.nome }; });
    m.faq.forEach(f => { W.faqTitles[f.id] = f.q; f.body = f.body || (() => { const d = document.createElement('div'); d.innerHTML = f.html; d.querySelectorAll('[data-vai]').forEach(b => { b.className = 'fgo'; b.onclick = () => W.abreSecao(b.dataset.vai, b.dataset.tab ? { tab: b.dataset.tab } : {}); }); d.querySelectorAll('[data-rota]').forEach(b => { b.className = 'fgo'; b.onclick = () => W.rota(b.dataset.rota, W.curName ? { name: W.curName, opts: Object.assign({}, W.curOpts, { q: f.id }) } : null); }); return d; }); });
    return m;
  };
  // o que as telas recebem: a rede, o estado e as contas da entrada atual (refeitas só quando a entrada muda)
  const memo = (m, k, f) => { const ch = JSON.stringify(m.S, (_, v) => (v && v.foto) || v); if (m.memo.ch !== ch) m.memo = { ch }; return k in m.memo ? m.memo[k] : (m.memo[k] = f()); };
  function ctx() { const m = mod(); return { m, net: m.net, S: m.S, r: memo(m, 'r', () => m.dados(m.net, m.S)), muda: W.muda }; }
  W.muda = o => { Object.assign(mod().S, o); const s = document.body.dataset.scene; if (s === 'lab') K.draw(); else if (s === 'story') W.historia.render(); else W.H.rerender(); };
  const parte = k => { const m = mod(); return memo(m, k, () => m[k](ctx())); };
  W.mctx = ctx;

  /* ================= treino ao abrir ================= */
  // cada rede treina na primeira visita e fica guardada. Trocar de modelo no meio pausa; ao voltar, continua de onde parou.
  let vez = 0;
  const pronto = m => !!(m.net && m.net.trainer.done), suave = L => { let s = L[0]; return L.map(v => (s = s * 0.93 + v * 0.07)); };
  W.espera = { nome: null, o: null };
  function treina(m, cb) {
    const eu = ++vez, box = $('#mespera'); box.style.setProperty('--c', m.cor);
    $('#mek').textContent = m.nome + ' · ' + m.ano; $('#meh').textContent = m.treinando; $('#mel').textContent = 'preparando…'; $('#mec').innerHTML = '';
    let visto = 0; const mostra = t => { const L = t.losses, agora = performance.now(); if (!t.done && agora - visto < 120) return; visto = agora; $('#meb').style.transform = `scaleX(${t.k / t.steps})`; if (L.length < 3) return; const s = suave(L), mx = Math.max(...s); $('#mec').innerHTML = `<path d="${s.map((v, i) => `${i ? 'L' : 'M'}${(i / t.steps * 300).toFixed(1)} ${(58 - v / mx * 54).toFixed(1)}`).join(' ')}" fill="none" stroke="#F87171" stroke-width="2" vector-effect="non-scaling-stroke"/>`; $('#mel').textContent = `passo ${t.k} de ${t.steps} · erro ${fmt(s[0])} → ${fmt(s[s.length - 1])}`; };
    const placa = (t, antes) => { const s = suave(m.net.perdas); m.placa = `treinado ${antes ? 'neste navegador, numa visita anterior' : 'agora no navegador'} · ${t.steps} passos · erro ${fmt(s[0])} → ${fmt(s[s.length - 1])}`; $('#badge').textContent = m.placa; box.hidden = true; cb(); };
    const tick = () => {
      if (eu !== vez) return; const t = m.net.trainer, t0 = (W.treinou = performance.now()); while (!t.done && performance.now() - t0 < 32) t.step();
      mostra(t); if (!t.done) { W.jaVolto(tick); return; }
      W.guarda.poe(m.id, m.digital, { w: m.net.vetor(), filme: m.net.filme, perdas: m.net.perdas }); placa(t);
    };
    const comeca = () => { if (eu !== vez) return; box.hidden = false; mostra(m.net.trainer); setTimeout(tick, 30); };
    // o primeiro passo do treino vira a digital: só serve o que foi salvo por uma rede que começa igual a esta
    const procura = () => {
      if (eu !== vez) return; if (!m.net) m.net = m.cria(); const net = m.net, t = net.trainer; if (t.k > 1) { comeca(); return; } // pausado no meio: continua
      if (!t.k) t.step(); m.digital = W.guarda.digital(net.vetor(), net.perdas, t.steps, R.treino.toString());
      W.guarda.le(m.id, m.digital).then(d => {
        if (eu !== vez || m.net !== net) return; if (!d || t.k > 1) { comeca(); return; }
        net.poe(d.w); net.filme.splice(0, net.filme.length, ...d.filme); net.perdas.splice(0, net.perdas.length, ...d.perdas); t.k = t.steps; t.done = true; placa(t, true);
      });
    };
    setTimeout(procura, 0);
  }
  W.scenes.m_espera = { kind: 'espera', enter() { const m = mod(), { nome, o } = W.espera, vai = () => W.open(nome, typeof o === 'function' ? o() : o); if (pronto(m)) { setTimeout(vai, 0); return; } W.fly(W.view([0, 4, 0], 26, -0.4, 1.1), 1); treina(m, vai); }, leave() { vez++; $('#mespera').hidden = true; }, key(e) { if (e.key === 'Escape') { W.usaModelo('gpt'); return true; } return false; } };

  // apaga o que estava guardado e treina outra vez, na mesma tela. O GPT tem o caminho dele (boot.js).
  W.treinaDeNovo = () => { const m = mod(); if (!m) { W.retreinaGPT(); return; } const nome = W.curName === 'm_espera' ? W.espera.nome : W.curName, o = Object.assign({}, W.curOpts); W.guarda.tira(m.id); vez++; m.net = null; m.memo = {}; W.espera = { nome, o }; W.hist = []; W.open('m_espera'); };

  /* ================= escolher o modelo e as seções ================= */
  const CENA = { historia: 'm_historia', mapa: 'm_mapa', camadas: 'm_camadas', espaco: 'm_espaco', treino: 'm_treino', lab: 'm_lab', avancado: 'm_avancado' };
  // o pode ser uma função, para quem chega por um link: o número da parada só se sabe com a rede treinada
  const abre = (nome, o = {}, guarda) => { if (typeof o === 'function' && pronto(mod())) o = o(); if (!pronto(mod())) { W.espera = { nome, o }; W.hist = []; W.open('m_espera'); } else if (guarda && W.curName !== 'm_espera') W.push(nome, o); else W.open(nome, o); };
  W.abreSecao = (s, o = {}) => { const n = CENA[s]; if (s === 'faq') { W.faq(o.q); return; } if (s === 'mapa' && o.step == null) { if (W.curName !== n) { W.hist = []; abre(n, o); } return; } if (W.curName !== n || o.step != null || o.tab) abre(n, o, true); };
  W.abreEm = (s, o) => abre(CENA[s], o); W.pronto = () => pronto(mod());
  // nome de cada parada, na ordem dos passos (o passo 0 do mapa é a visão geral); espaço e treino não têm nome
  W.paradas = s => (s === 'mapa' ? [''].concat(estacoes(parte('mapa')).map(q => q.id)) : s === 'camadas' ? parte('camadas').map(q => q.id) : null);
  W.usaModelo = (id, abrir = true) => {
    vez++; W.modelo = id; W.hist = []; document.body.dataset.modelo = id; const m = MODELOS[id] || GPT; $('#bqual b').textContent = innerWidth <= 640 && m.curto ? m.curto : m.nome; $('#bqual').style.setProperty('--c', m.cor); painel(false);
    $('#badge').textContent = m === GPT ? W.placaGPT : m.placa || '';
    document.querySelectorAll('#qlista button, #wtipos button').forEach(b => { b.classList.toggle('on', b.dataset.id === id); b.setAttribute('aria-pressed', b.dataset.id === id); });
    if (abrir && m === GPT && !W.S.model) { W.esperaGPT(); return; }
    if (abrir) { document.body.classList.remove('welcome'); $('#welcome').classList.add('gone'); if (m === GPT) W.open('mapa'); else abre('m_mapa'); }
  };
  // um desenho pequeno por modelo: o que entra e o que sai
  const SINAL = {
    gpt: '<path d="M4 20h9M17 20h9M30 20h9"/><path class="f" d="M43 14h11v12H43z"/><path d="M34 14c4-8 10-8 14-3"/>', bert: '<path d="M4 20h11M43 20h11"/><path class="f" d="M22 14h14v12H22z"/><path d="M9 14c4-8 12-8 16-2M49 14c-4-8-12-8-16-2"/>',
    original: '<path d="M6 6h16v24H6zM36 6h16v24H36z"/><path class="g" d="M22 18h14m-4-4 4 4-4 4"/>', mixtral: '<path d="M29 4v7"/><path d="M5 20h8v10H5zM18 20h8v10h-8zM45 20h8v10h-8z"/><path class="f" d="M32 20h8v10h-8z"/><path class="g" d="M29 11l7 9"/>',
    vit: '<path d="M4 5h26v26H4zM4 18h26M17 5v26"/><path class="g" d="M34 18h7"/><path class="f" d="M45 13h10v10H45z"/>', swin: '<path d="M4 5h26v26H4zM4 18h26M17 5v26"/><path class="g" d="M10.500 11.500h13v13h-13z"/><path class="f" d="M40 11h14v14H40z"/>',
    detr: '<path d="M10 5h38v26H10z"/><path class="g" d="M15 10h12v13H15z"/><path class="f" d="M34 16h9v10h-9z"/>', clip: '<path d="M4 6h13v11H4zM4 24h13M4 29h9"/><path class="g" d="M20 12l14 4M20 26l14-5"/><path class="f" d="M38 11h15v15H38z"/>',
    sam: '<path d="M4 5h26v26H4z"/><path class="g" d="M10 23c-2-8 4-13 9-11s7 7 5 11z"/><path d="M17 18l-3-3M17 18v-5M17 18h-5"/><path class="f" d="M38 25c-2-8 4-13 9-11s7 7 5 11z"/>', dit: '<path d="M6 8h2M12 13h2M7 19h2M15 7h2M17 21h2M10 26h2M20 14h2M22 27h2M5 30h2M19 31h2M23 7h2"/><path class="g" d="M28 18h7m-4-4 4 4-4 4"/><path class="f" d="M40 10h15v16H40z"/>',
    whisper: '<path d="M4 18h2M8 13v10M12 7v22M16 12v12M20 15v6M24 9v18M28 16v4"/><path class="g" d="M32 18h6"/><path class="f" d="M42 11h13v5H42zM42 20h9v5h-9z"/>', llava: '<path d="M4 6h17v17H4z"/><path class="g" d="M23 15h7"/><path class="f" d="M33 6h21v13H42l-5 5v-5h-4z"/><path d="M7 30h20"/>',
  };
  const cartao = id => { const m = MODELOS[id] || GPT; return `<button data-id="${id}" style="--c:${m.cor}"><svg viewBox="0 0 58 36" aria-hidden="true">${SINAL[id]}</svg><span><b>${m.nome}</b><small>${m.ano} · ${m.faz}</small></span></button>`; };
  function painel(on) { const p = $('#qpanel'); p.hidden = !on; $('#bqual').setAttribute('aria-expanded', on); if (on) { const b = p.querySelector('.on') || p.querySelector('button'); if (b) b.focus({ preventScroll: true }); } }
  W.montaModelos = () => { // depois que todos os modelos se registraram
    const grupos = FAM.map(([f, n]) => `<div class="qg"><h3>${n}</h3>${ORDEM.filter(id => (MODELOS[id] || GPT).fam === f).map(cartao).join('')}</div>`).join('');
    $('#qlista').innerHTML = grupos; $('#wtipos').innerHTML = grupos; document.querySelectorAll('#qlista button, #wtipos button').forEach(b => { b.onclick = () => W.usaModelo(b.dataset.id); });
    $('#bqual').onclick = e => { e.stopPropagation(); painel($('#qpanel').hidden); }; $('#qclose').onclick = () => { painel(false); $('#bqual').focus(); };
    document.addEventListener('click', e => { if (!$('#qpanel').hidden && !$('#qpanel').contains(e.target)) painel(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#qpanel').hidden) { painel(false); $('#bqual').focus(); e.stopPropagation(); } }, true);
    W.usaModelo('gpt', false);
  };

  /* ================= botões de cima ================= */
  const chip = (ch, s, fn, on, cor) => { const b = document.createElement('button'); b.className = 'chip stage' + (on ? ' on' : ''); if (cor) b.style.setProperty('--c', cor); b.textContent = s; b.onclick = fn; ch.append(b); return b; };
  W.mchip = chip;
  const sep = ch => { const s = document.createElement('span'); s.className = 'sep'; ch.append(s); };
  function chips(ch, secao, cab, seguir = '') { const m = mod(), c = ctx(); if (m.chips) m.chips(ch, c, secao); if (cab && m.cabecas > 1) { if (ch.children.length) sep(ch); range(m.cabecas).forEach(h => chip(ch, `${seguir}cabeça ${h + 1}`, () => W.muda({ h }), m.S.h === h, seguir ? corCab(h) : '#F472B6')); } }
  const corCab = h => W.HEADCOL[h % W.HEADCOL.length];
  const it = (j, k, nome, sub) => `<button data-k="${j}" class="ri${j === k ? ' on' : j < k ? ' done' : ''}"><i></i><span>${j === k ? '<em>você está aqui</em>' : ''}<b>${W.indiceHtml(nome)}</b>${sub && j === k ? `<small>${W.indiceHtml(sub)}</small>` : ''}</span></button>`;
  // lista lateral: os itens com a mesma região ficam juntos numa caixa
  function lista(L, k, de = 0) { let h = '', reg = null; L.forEach((s, i) => { if (s.reg !== reg) { if (reg) h += '</div>'; reg = s.reg; if (reg) h += `<div class="rblock${L.some((q, j) => q.reg === reg && j + de === k) ? ' on' : ''}"><div class="rbl">${reg}</div>`; } h += it(i + de, k, s.nome, s.sub); }); return h + (reg ? '</div>' : ''); }

  /* ================= MAPA ================= */
  // m.mapa(c) devolve { txt, faixas: [[estação…]…], pontes?, juntas? }. Estação: { id, nome, sub, reg, cor, pecas, txt, tex, ana, cap, extra }
  // pistas: [[peças da cabeça 1], [peças da cabeça 2]…] abre a parada em pistas paralelas; aí pecas é o que todas recebem. Paradas vizinhas com a mesma zona ficam no mesmo trecho aberto do caminho
  // contas: [{ nome, pecas, pe }…] mostra a parada como contas numeradas, em ordem (P.contas)
  const estacoes = M => M.faixas.flat();
  const emPe = () => innerWidth <= 1000 && innerHeight > innerWidth; // celular ou tablet em pé: mais fileiras, mais estreitas
  const VG = () => ({ th: emPe() ? -0.12 : -0.24, ph: emPe() ? 0.7 : 0.76 });
  // Fila que dobra como dominó: uma fileira vai, a de baixo volta, e o caminho nunca salta. Escolhe a largura em que a cena aparece maior.
  const monta = (s, max, pe, vira, nivel) => { if (s.contas) return P.contas(s.contas, { pe, grade: pe ? s.grade : null }); if (!s.pistas) return P.fileira(s.pecas, max); const m = mod(); return P.pistas(s.pecas || [], s.pistas.map((pecas, h) => { const pode = h < m.cabecas; return { nome: `cabeça ${h + 1}`, cor: corCab(h), pecas, on: m.S.h === h, dica: `cabeça ${h + 1}${pode && m.S.h !== h ? ': acompanhar esta' : ''}`, click: pode ? () => W.muda({ h }) : null }; }), Object.assign({ pe, vira }, nivel)); };
  function arruma(M) {
    const ret = emPe(), max = ret ? 9 : 27, F = M.faixas.map(L => { // paradas da mesma zona dividem a altura das pistas: o trilho de cada cabeça segue reto de uma para a outra
      const N = L.map(s => ({ s, f: monta(s, max, ret) })); N.forEach((q, i) => { if (!q.s.pistas || (i && N[i - 1].s.pistas && N[i - 1].s.zona === q.s.zona)) return; let j = i; while (N[j + 1] && N[j + 1].s.pistas && N[j + 1].s.zona === q.s.zona) j++; const Z = N.slice(i, j + 1), nivel = { passo: Math.max(...Z.map(z => z.f.passo)), y0: Math.max(...Z.map(z => z.f.y0)) }; Z.forEach(z => { z.nivel = nivel; z.f = monta(z.s, max, ret, false, nivel); }); });
      return N.map(({ s, f, nivel }) => ({ s, f, nivel, w: Math.max(f.w + (s.pistas ? 1.6 + 0.6 * s.pistas.length : 1.4), 3.4), h: f.h })); }), gap = 1.6, H = Math.max(...F.flat().map(q => q.h)), passo = Math.max(7.2, H * 1.72);
    const lado = M.juntas && !ret ? F.pop() : null, wl = lado ? lado.reduce((a, q) => a + q.w + gap, 3) : 0, v = VG(), aw = ret ? innerWidth - 24 : Math.max(300, innerWidth - 440), ah = ret ? innerHeight * 0.46 : Math.max(240, innerHeight - 210); // o lugar livre da visão geral, sempre o mesmo: a fila não pode mudar de forma quando o texto ao lado muda
    let bom = null; const um = Math.max(...F.flat().map(q => q.w)), tudo = Math.max(...F.map(L => L.reduce((a, q) => a + q.w + gap, -gap)));
    for (let n = 0; n <= 30; n++) {
      const alvo = um + (tudo - um) * n / 30 + 0.01, G = F.map(L => { const g = [[]]; let x = 0; L.forEach(q => { if (x && x + q.w > alvo) { g.push([]); x = 0; } g[g.length - 1].push(q); x += q.w + gap; }); return g; }), w = Math.max(...G.flat().map(l => l.reduce((a, q) => a + q.w + gap, -gap))), nl = G.reduce((a, g) => a + g.length, 0), fundo = (nl - 1) * passo;
      const e = Math.min(aw / ((w + wl) * Math.cos(v.th) + fundo * Math.abs(Math.sin(v.th)) + 3), ah / (fundo * Math.cos(v.ph) + H * Math.sin(v.ph) + 2)); if (!bom || e > bom.e * 1.01) bom = { e, G, w, nl };
    }
    const { G, w } = bom, z0 = -(bom.nl - 1) * passo / 2, x0 = -(w + wl) / 2; let l = 0; const caminhos = [], nos = [];
    G.forEach(g => { const pts = []; g.forEach((lin, i) => { const ida = i % 2 === 0, soma = lin.reduce((a, q) => a + q.w, 0), folga = lin.length > 1 && i < g.length - 1 ? (w - soma) / (lin.length - 1) : gap, z = z0 + l * passo; let x = 0; lin.forEach((q, j) => { q.x = x0 + (ida ? x + q.w / 2 : w - x - q.w / 2); q.z = z; q.ida = ida; x += q.w + folga; nos.push(q); const sd = ida ? 1 : -1; if (!j && i) pts.push([q.x - sd * (q.w / 2 + 1.1), 0.2, z + 1.75]); pts.push([q.x, 0.2, z + 1.75]); /* reto até depois da parada: só então a curva */ if (j === lin.length - 1 && i < g.length - 1) { const b = q.x + sd * (q.w / 2 + 1.5); pts.push([q.x + sd * (q.w / 2 + 1.1), 0.2, z + 1.75], [b, 0.2, z + 1.75 + passo * 0.25], [b, 0.2, z + 1.75 + passo * 0.75]); } }); l++; }); caminhos.push(pts); });
    if (lado) { let x = x0 + w + 3 + gap; const pts = []; lado.forEach(q => { q.x = x + q.w / 2; q.z = 0; q.ida = true; x += q.w + gap; nos.push(q); pts.push([q.x, 0.2, 1.75]); }); caminhos.forEach(c => { const f = c[c.length - 1]; c.push([x0 + w + 1.5, 0.2, f[2]], [pts[0][0] - lado[0].w / 2 - 0.5, 0.2, 1.75], pts[0]); }); if (pts.length > 1) caminhos.push(pts); }
    nos.forEach(q => { if (q.s.pistas && !q.ida && !ret) q.f = monta(q.s, max, ret, true, q.nivel); });
    const todas = estacoes(M); return { nos: todas.map(s => nos.find(q => q.s === s)), caminhos, H, w: w + wl };
  }
  const entra = s => { const i = parte('camadas').findIndex(q => q.id === s.cap); W.abreSecao('camadas', { step: Math.max(0, i) }); };
  // quem passa por uma parada: a tropa da fileira dela (no Swin, depois da fusão são menos pedaços)
  const tropaDe = (M, s) => { const i = M.faixas.findIndex(L => L.includes(s)), pos = i < 0 ? -1 : M.faixas[i].indexOf(s); let t = (M.tropas || [])[i]; while (t && t.depois && pos >= M.faixas[i].findIndex(q => q.id === t.depois.id)) t = t.depois; return t; };
  const fases = t => (t ? [t, ...fases(t.depois)] : []); // a tropa pode mudar no caminho: depois: { id da parada, … }, uma dentro da outra
  // de perto, a tropa leva uma plaquinha que diz o que ela é
  const cumprimento = c => c.slice(1).reduce((a, p, i) => a + Math.hypot(...p.map((x, d) => x - c[i][d])), 0);
  const limpaTropa = () => { const sv = $('#ntodos svg'); sv.setAttribute('viewBox', '0 0 44 12'); sv.removeAttribute('style'); };
  function avisaTropa(M, s) {
    const t = s ? tropaDe(M, s) : (M.tropas || [])[0], el = $('#ntodos'); el.hidden = !t; if (!t) return;
    const sv = el.querySelector('svg'), d = (t.foto || t.som || t.icones) && P.desenho(t); // o mesmo desenho que anda no chão, ao lado da frase que o explica
    if (d) { const h = Math.min(44, 90 * d.h / d.w), w = h * d.w / d.h; sv.setAttribute('viewBox', `0 0 ${w} ${h}`); Object.assign(sv.style, { width: w + 'px', height: h + 'px' }); sv.innerHTML = `<image href="${d.url || (d.url = d.cv.toDataURL())}" width="${w}" height="${h}"/>`; } else { limpaTropa(); sv.innerHTML = range(5).map(i => `<circle cx="${4 + i * 9}" cy="6" r="${i === 2 && t.sel != null ? 4 : 2.8}" fill="${i === 2 && t.sel != null ? '#FDE68A' : '#FFFFFF'}"/>`).join(''); }
    el.querySelector('span').textContent = `${t.foto ? 'No chão anda a imagem, já cortada. ' : t.som ? 'No chão anda o som, em faixas de tempo. ' : t.icones ? '' : 'No chão, cada ficha é um vetor. '}${t.todos}${t.um && !W.narrowPortrait ? ` Na moldura amarela, o que você acompanha: ${t.um}.` : ''}`; if (s && s.nota) { const e = document.createElement('em'); e.textContent = ' ' + s.nota; el.querySelector('span').append(e); }
    if (s && s.pistas) { const e = document.createElement('em'); e.textContent = ` As ${s.pistas.length} cabeças trabalham ao mesmo tempo, cada uma na sua pista.`; el.querySelector('span').append(e); }
  }
  let pulsos = null, vigia = null; const paraPulsos = () => { [pulsos, vigia].forEach(f => f && W.frameHooks.delete(f)); pulsos = vigia = null; };
  const montados = new Set();
  W.dive('m_mapa', {
    get color() { return mod().cor; }, no2d: true, anda: true, passagem: true, title: c => { const M = parte('mapa'), s = estacoes(M)[c.k - 1]; return s ? s.nome : `${mod().nome}: o mapa inteiro`; },
    view: c => (c.k ? { th: -0.22, ph: 1.36 } : VG()),
    rail: c => '<div class="rk">O CAMINHO</div>' + it(0, c.k, 'Visão geral') + lista(estacoes(parte('mapa')), c.k, 1),
    steps() { const M = parte('mapa'); return [{ nome: 'Visão geral', txt: M.txt, tex: M.tex, ana: M.ana, act: W.HISTORIAS[W.modelo] ? { label: 'Começar pela história ▸', curto: 'História ▸', fn: () => W.abreSecao('historia') } : null }].concat(estacoes(M).map(s => ({ nome: s.nome, reg: s.reg, txt: s.txt, tex: s.tex, ana: s.ana || null, pede: s.pede || null, act: s.cap ? { label: 'Entrar nesta camada ▸', curto: 'Entrar ▸', fn: () => entra(s) } : null }))); },
    chips(ch, c) { const s = estacoes(parte('mapa'))[c.k - 1]; chips(ch, 'mapa', !!(s && s.pistas), 'seguir '); }, // o mapa mostra todas as cabeças; o botão escolhe a que fica em destaque e a que abre em Camadas
    faq: c => { const s = estacoes(parte('mapa'))[c.k - 1]; return (s && s.faq) || mod().faq[0].id; },
    leave() { paraPulsos(); limpaTropa(); $('#ntodos').hidden = true; },
    // a montagem toca na primeira visita a cada modelo; depois o mapa já aparece pronto, e a linha do tempo serve para rever
    afterRender(c, fresh) { if (c.k || !fresh) return; const id = W.modelo; if (montados.has(id)) W.tempo.avanca(W.tempo.fim() + 1); montados.add(id); },
    build(g, k, fresh) {
      const M = parte('mapa'), A = arruma(M), pousa = [], ret = emPe(), z = ret ? 1.3 : 1, foco = k ? A.nos[k - 1] : null, tam = Math.min(1.9, Math.max(0.9, A.w * (ret ? 0.045 : 0.032))), resto = []; paraPulsos(); avisaTropa(M, foco && foco.s);
      A.nos.forEach((n, i) => {
        const s = n.s, eu = n === foco, f = eu && s.grade ? P.contas(s.contas, { grade: s.grade }) : !eu || s.pistas || s.contas ? n.f : ret ? [9, 13, 18].map(x => P.fileira(s.pecas, x)).reduce((a, b) => (Math.max(b.w / 1.9, b.h + 1.5) < Math.max(a.w / 1.9, a.h + 1.5) ? b : a)) : n.w > 15 ? P.fileira(s.pecas, 13) : n.f, // em pé, o palco é mais largo que alto: vale a arrumação que deixa as peças maiores. // de perto, uma fila comprida vira duas: as peças ficam quase do dobro do tamanho
          q = new T3.Group(), cor = s.cor || mod().cor; q.position.set(n.x, 0, n.z); g.add(q); if (foco && !eu) q.userData.nofit = true;
        const chao = W.placa(eu ? Math.max(3.4, f.w + 1.4) : n.w, 0.12, 4.2, cor, { forca: eu ? (s.pistas ? 0.3 : 1) : foco ? 0.26 : 0.62, meio: -0.2 }); chao.position.z = 0.2; q.add(chao);
        if (!foco || Math.abs(n.z - foco.z) < 1) { // de perto, as outras fileiras deixam só o chão: atrás e na frente elas embaralhariam a leitura
          const zz = eu && (s.pistas || s.contas) ? z * Math.max(1, Math.min(1.7, Math.max(f.w / (ret ? 9 : 13), f.h / (ret ? 14 : 9)))) : z, c = new T3.Group(); c.position.y = 0.35; q.add(c); const Dp = { det: eu, z: zz, fresh: fresh && eu, conta: true, luz: foco && !eu ? 0.4 : 1 }; f.f(c, Dp); if (Dp.fim && W.H.D) W.H.D.animMs = Dp.fim; if (eu && s.extra) s.extra(c, { det: true, z, fresh }); if (!foco && fresh) pousa.push({ s, c });
          if (eu && s.cap) { const b = W.label('entrar ▸', { size: 0.5 * zz, color: '#04121A', bg: cor, weight: 700 }); b.position.set(0, f.h + (s.grade ? 0.95 : 0.55) * zz, 0.3); b.material.depthTest = false; b.renderOrder = 20; Object.assign(b.userData, { tip: `entrar na camada: ${s.nome}`, onClick: () => entra(s), pri: 8 }); W.pickables.push(b); c.add(b); } }
        else resto.push(() => { const c = new T3.Group(); c.position.y = 0.35; q.add(c); n.f.f(c, { det: false, z }); return c; });
        const nome = () => { const cabe = l => (n.w + 1.2) / (Math.max(...l.map(x => x.length)) * 0.58), pal = s.nome.split(' '), dois = pal.slice(1).map((_, i) => [pal.slice(0, i + 1).join(' '), pal.slice(i + 1).join(' ')]).sort((a, b) => cabe(b) - cabe(a))[0], L = dois && cabe([s.nome]) < tam * 0.8 ? dois : [s.nome], t = Math.min(tam, cabe(L)); L.forEach((l, i) => { const r = txt(q, l, [0, 0.5, 2.8 - (L.length - 1 - i) * t * 1.35], { size: t, mono: false, weight: 700, color: cor }); r.userData.pri = 6; r.material.depthTest = false; r.renderOrder = 8; }); }; // nome comprido vai em duas linhas, para continuar grande
        if (!foco) { if (!ret) nome(); } else if (!eu) resto.push(nome);
        // chão, peças e nome: clicar em qualquer um leva até a parada
        const liga = () => { const ja = new Set(W.pickables); (eu ? [chao] : [q]).forEach(r => r.traverse(o => { if (!o.isMesh && !o.isSprite) return; o.userData.tip = `${s.nome}: ver de perto`; o.userData.onClick = () => W.H.stepTo(i + 1); if (!ja.has(o)) W.pickables.push(o); })); };
        if (!eu) { const alvo = W.box([0, n.h / 2 + 0.35, 0], [n.w, n.h + 0.7, 0.8], cor); alvo.material.visible = false; alvo.userData.nofit = true; q.add(alvo); } // vão entre as peças também conta como clique nela
        if (!eu) liga(); if (foco) resto.push(liga);
      });
      // visão geral: as peças de cada bloco pousam no lugar, na ordem em que a conta passa por elas
      if (pousa.length) {
        const B = []; pousa.forEach(p => { const reg = (p.s.reg || p.s.nome).split(':')[0], u = B[B.length - 1]; if (u && u.reg === reg) u.L.push(p); else B.push({ reg, L: [p] }); });
        const ms = Math.min(1000, 5600 / B.length); B.forEach((b, i) => { W.fase(i * ms, b.reg, true); W.anim(ms, k => { if (k > 0 && k < 1) W.conta(b.L.map(p => p.s.nome).join(' → ')); }, null, i * ms);
          b.L.forEach(({ c }, j) => W.anim(460, k => { const e = 1 - Math.pow(1 - k, 3); c.visible = k > 0; c.position.y = 0.35 + 3.2 * (1 - e); }, null, i * ms + j * (ms * 0.6) / b.L.length)); });
      }
      // visão geral em pé: um nome grande por bloco. O nome de cada parada (3 px na tela) aparece ao chegar perto dela
      if (!foco && ret) {
        const T = []; A.nos.forEach((n, i) => { const u = T[T.length - 1], reg = (n.s.reg || n.s.nome).split(':')[0]; if (u && u.reg === reg && Math.abs(u.z - n.z) < 1) { u.a = Math.min(u.a, n.x - n.w / 2); u.b = Math.max(u.b, n.x + n.w / 2); } else T.push({ reg, i, z: n.z, a: n.x - n.w / 2, b: n.x + n.w / 2, cor: n.s.cor || mod().cor }); });
        const alvo = 23 * (A.w + 3) / (innerWidth - 24);
        T.filter(q => !T.some(r => r !== q && r.reg === q.reg && (r.b - r.a > q.b - q.a || (r.b - r.a === q.b - q.a && T.indexOf(r) < T.indexOf(q))))).forEach(q => { const r = txt(g, q.reg, [(q.a + q.b) / 2, 0.5, q.z + 3.4], { size: alvo, mono: false, weight: 700, color: '#EAF0FF' }); Object.assign(r.userData, { pri: 9, tip: `${q.reg}: ver de perto`, onClick: () => W.H.stepTo(q.i + 1) }); W.pickables.push(r); r.material.depthTest = false; r.renderOrder = 8; });
      }
      // quem se afasta da parada, ou olha para outro lado, vê o mapa inteiro de novo: plataforma vazia parece defeito
      if (resto.length) { vigia = () => { const C = W.C, m = C.goal; if (!C.touched || !m || (C.r < m.r * 1.3 && C.t.distanceTo(m.t) < 5)) return; W.frameHooks.delete(vigia); const L = resto.map(f => f()).filter(Boolean); W.anim(350, t => L.forEach(c => c.scale.setScalar(Math.max(0.01, W.ease(t))))); }; W.frameHooks.add(vigia); }
      // o caminho no chão, com os números andando por ele
      // onde a atenção se abre: cada trecho [de, ate] do caminho tem uma curva por cabeça, que sai do chão, passa pela sua pista e volta a se juntar
      const abre = (cv, i) => {
        const Z = [], L = M.faixas[i] ? M.faixas[i].map(s => A.nos.find(q => q.s === s)) : []; L.forEach((q, j) => { if (!q.f.ys) return; const u = Z[Z.length - 1]; if (u && u.fim === j - 1 && u.zona === q.s.zona && u.n === q.f.ys.length) { u.L.push(q); u.fim = j; } else Z.push({ zona: q.s.zona, n: q.f.ys.length, L: [q], fim: j }); });
        if (!Z.length) return Z; const am = range(1200).map(k => [k / 1199, cv.getPointAt(k / 1199)]), perto = (x, z) => am.reduce((a, b) => (Math.hypot(b[1].x - x, b[1].z - z) < Math.hypot(a[1].x - x, a[1].z - z) ? b : a))[0], borda = (q, sai) => q.x + (q.ida === sai ? q.f.x1 : q.f.x0), rampa = n => 1.8 + 0.35 * n, /* sai reto da pista e só depois desce até o nó: a de cima passa por fora, e nenhuma cruza a outra */ sobe = (a, no, m = 7) => range(m).map(k => { const u = (k + 1) / (m + 1), v = 1 - u; return new T3.Vector3(v * v * a.x + (1 - v * v) * no.x, (1 - u * u) * a.y + u * u * no.y, a.z + (no.z - a.z) * u); });
        // de perto, as outras fileiras são só chão: um caminho simples basta
        return Z.filter(({ L: N }) => !foco || N.some(q => Math.abs(q.z - foco.z) < 1)).map(({ L: N, n }) => { const p0 = N[0], p1 = N[N.length - 1], s = q => (q.ida ? 1 : -1), de = perto(borda(p0, false) - s(p0) * rampa(n), p0.z + 1.75), ate = perto(borda(p1, true) + s(p1) * rampa(n), p1.z + 1.75);
          return { de, ate, curvas: range(n).map(h => { const ini = cv.getPointAt(de), fim = cv.getPointAt(ate), pts = [ini]; N.forEach((q, j) => { const y = q.f.ys[h] + 0.4, z = q.z + q.f.zs[h] + 0.95, a = new T3.Vector3(borda(q, false), y, z), b = new T3.Vector3(borda(q, true), y, z), v = N[j - 1];
            if (!v) pts.push(...sobe(a, ini).reverse());
            else if (Math.abs(v.z - q.z) > 1) { const u0 = perto(borda(v, true) + s(v) * 0.6, v.z + 1.75), u1 = perto(a.x - s(q) * 0.6, q.z + 1.75), m = Math.max(2, Math.round((u1 - u0) * cv.getLength() / 1.5)); range(m + 1).forEach(k => { const c = cv.getPointAt(u0 + (u1 - u0) * k / m); pts.push(new T3.Vector3(c.x, y, c.z + q.f.zs[h] - 0.8)); }); } // de uma fileira para outra, as pistas fazem a curva sem descer
            pts.push(a, b); }); pts.push(...sobe(pts[pts.length - 1], fim), fim); return new T3.CatmullRomCurve3(pts, false, 'catmullrom', 0.12); }) }; });
      };
      const vias = A.caminhos.filter(c => c.length > 1).map((c, i) => { const cor = (M.cores || [])[i] || mod().cor, cv = new T3.CatmullRomCurve3(c.map(p => new T3.Vector3(...p)), false, 'catmullrom', 0.08), zonas = abre(cv, i), poe = (c, cor, w, seg) => { const t = P.tubo(g, c, cor, w, 0.95, { seg, lados: 5, corre: cumprimento(c) }); t.renderOrder = 3; /* por cima das plataformas, que são de vidro e apagavam a cor */ if (foco) t.userData.nofit = true; }, tam = cv.getLength();
        if (!zonas.length) poe(c, cor, 0.08, Math.max(60, c.length * 8)); else { let u = 0; zonas.concat({ de: 1, ate: 1, curvas: [] }).forEach(z => { if (z.de - u > 1e-3) { const m = Math.max(2, Math.ceil((z.de - u) * tam / 0.9)), u0 = u; poe(range(m + 1).map(k => cv.getPointAt(Math.min(1, u0 + (z.de - u0) * k / m) /* a conta às vezes passa de 1 por um fio, e a curva não tem ponto depois do fim */).toArray()), cor, 0.08, m); } z.curvas.forEach((q, h) => poe(q.points.map(p => p.toArray()), corCab(h), 0.07, q.points.length * 7)); [z.de, z.ate].forEach(u => { if (z.curvas.length) { const p = cv.getPointAt(u), no = W.sphere([p.x, p.y, p.z], 0.2, '#EAF0FF', { glow: 0.8 }); if (foco) no.userData.nofit = true; g.add(no); } }); /* o nó marca onde as pistas se separam e onde se juntam */ u = z.ate; }); }
        const tr = (M.tropas || [])[i], muda = fases(tr).slice(1).map(f => { const d = A.nos.find(n => n.s.id === f.id); return range(400).map(q => q / 399).sort((a, b) => { const e = u => { const p = cv.getPointAt(u); return Math.hypot(p.x - d.x, p.z - d.z - 1.75); }; return e(a) - e(b); })[0]; }); return { cv, len: cv.getLength(), cor, tropa: tr, muda, zonas }; });
      // atenção cruzada: a leitura da outra fileira passa por cima de tudo, desce entre K e V e entra nos dois, em cada cabeça. Nunca encosta no Q, que vem de quem pergunta
      const ponteKV = (p, a, b) => {
        const n = b.f.ys.length, em = q => [b.x + q.x, b.z + q.z], K = range(n).map(h => b.f.porto(h, 'K')), V = range(n).map(h => b.f.porto(h, 'V')), Y = q => q.y + 0.35, cor = p.cor, faz = (pts, w, seg) => { const t = P.tubo(g, pts, cor, w, 0.9, Object.assign({ seg }, fresh && !foco ? { delay: 500, ms: 1200 } : {})); t.renderOrder = 4; t.userData.ponte = range(n).map(h => { const q = b.f.porto(h, 'Q'); return { x: b.x + q.x, w: q.w, y0: q.y - 1 + 0.35, y1: q.y + 0.35, z: b.z + q.z }; }); /* onde está cada Q: o teste confere que a linha não passa por cima */ if (foco) t.userData.nofit = true; return t; };
        const meio = range(n).map(h => { const x = b.x + (K[h].x + K[h].w / 2 + V[h].x - V[h].w / 2) / 2; return [x, Y(K[h]) + 0.62, b.z + K[h].z + 0.35]; }), zz = z * Math.max(1, Math.min(1.7, Math.max(b.f.w / (ret ? 9 : 13), b.f.h / (ret ? 14 : 9)))), alto = foco && ret ? meio[0][1] + 0.3 /* em pé a entrada fica em cima: a linha passa entre ela e a primeira cabeça */ : foco ? Math.max(meio[0][1] + 1, b.f.h + 0.35 + 1.25 * zz) : meio[0][1] + 1.1, sai = [a.x, a.h * 0.8, a.z], arco = (ate, y) => P.curva(sai, [(sai[0] + ate[0]) / 2, y, (a.z + ate[2]) / 2], ate), fim = [meio[0][0], alto, meio[0][2]];
        // de perto, a linha chega pelo lado, por cima de tudo, saindo do desenho do que foi lido; o resto do caminho só aparece para quem se afasta, porque subiria por trás do Q
        const it = M.faixas.findIndex(L => L.includes(a.s)), t = (M.tropas || [])[it], em1 = (ret ? 0.6 : 0.8) * zz, wi = foco && t ? P.desenho(t).w * em1 : 0, lado = (foco && ret) || a.x > b.x + b.w / 2 ? 1 : -1, xi = lado < 0 ? Math.min(b.x - b.f.w / 2 + wi, fim[0] - 2) : Math.max(b.x + b.f.w / 2 - wi, fim[0] + 2), ini = [xi, alto, fim[2]], curva = foco ? [ini, [(xi + fim[0]) / 2, alto, fim[2]], [fim[0] + lado * 0.5, alto, fim[2]], fim] : arco(fim, Math.max(alto, a.h + 1.4) + 2.2), tronco = curva.concat(meio); if (foco) resto.push(() => { faz(arco(ini, Math.max(alto, a.h) + 3), 0.07, 40); });
        faz(tronco, foco ? 0.07 : 0.1, 90);
        range(n).forEach(h => [K[h], V[h]].forEach(q => { const [x, z] = em(q), px = x + (x < meio[h][0] ? 1 : -1) * q.w * 0.22, fim = Y(q) - 0.28; faz([meio[h], [px, meio[h][1], z + 0.2], [px, fim + 0.2, z + 0.2]], foco ? 0.055 : 0.08, 24); const c = new T3.Mesh(new T3.ConeGeometry(0.17, 0.34, 14), new T3.MeshBasicMaterial({ color: cor })); c.rotation.x = Math.PI; c.position.set(px, fim + 0.1, z + 0.2); c.renderOrder = 4; if (foco) c.userData.nofit = true; g.add(c); }));
        vias.push({ cv: new T3.CatmullRomCurve3(tronco.map(q => new T3.Vector3(...q)), false, 'catmullrom', 0.1), len: 22, cor, tropa: t, esc: 0.6 });
        let yl = alto; if (foco && t) { const q = P.tropa(g, t, em1); q.position.set(xi + lado * wi / 2, alto - q.userData.alto / 2, fim[2]); q.userData.ambiente = true; q.userData.tropa = false; yl = alto + q.userData.alto / 2; }
        const l = foco ? txt(g, p.diz || p.nome, [xi + lado * wi / 2, yl + 0.32 * zz, fim[2]], { size: 0.42 * zz, mono: false, weight: 700, color: cor }) : txt(g, p.nome, [curva[12][0], curva[12][1] + 0.5, curva[12][2]], { size: tam * 0.8, mono: false, weight: 700, color: cor }); if (foco) { l.renderOrder = 8; l.material.depthTest = false; } l.userData.pri = foco ? 7 : 5;
      };
      (M.pontes || []).forEach(p => { if (foco && p.para !== foco.s.id) return; /* de perto, só a ponte que chega aqui: as outras passam na frente da câmera */ const a = A.nos.find(n => n.s.id === p.de), b = A.nos.find(n => n.s.id === p.para); if (b.f.porto && b.f.porto(0, 'K')) { ponteKV(p, a, b); return; } const y = Math.max(a.h, b.h) + 0.6, pts = P.curva([a.x, a.h * 0.55, a.z], [(a.x + b.x) / 2, y + 2.4, (a.z + b.z) / 2], [b.x, b.h * 0.8, b.z]), t = P.tubo(g, pts, p.cor, 0.12, 0.8, fresh && !foco ? { delay: 500, ms: 1200 } : {}); if (foco) t.userData.nofit = true; vias.push({ cv: new T3.CatmullRomCurve3(pts.map(q => new T3.Vector3(...q))), len: 22, cor: p.cor }); if (!foco && p.nome) txt(g, p.nome, [(a.x + b.x) / 2, (y + 2.4) * 0.62 + 1, (a.z + b.z) / 2], { size: tam * 0.8, mono: false, weight: 700, color: p.cor }).userData.pri = 5; });
      // em cada fileira anda a tropa inteira: a frase toda, ou a imagem toda, passa junta por cada parada
      if (!W.calm()) {
        const L = vias.flatMap(v => { const F = fases(v.tropa); return range(Math.max(1, Math.round(v.len / 22))).map((i, _, a) => {
          const e = (foco ? 1 : 1.5 * z) * (v.esc || 1), nh = Math.max(0, ...(v.zonas || []).map(z => z.curvas.length)), m = F.length ? F.map(t => P.tropa(g, t, e)) : [W.sphere([0, 0, 0], 0.2, '#FFFFFF', { glow: 0.9 })]; if (!F.length) { m[0].userData.nofit = true; g.add(m[0]); }
          const eq = F.map(t => range(nh).map(() => { const q = P.tropa(g, t, e * 0.72); q.visible = false; q.userData.ambiente = true; return q; })); return { m, eq, v, d: i / a.length }; }); });
        const t0 = W.UT.t.value; L.forEach(p => p.m.forEach(m => { m.userData.ambiente = true; })); pulsos = () => L.forEach(p => {
          const u = ((W.UT.t.value - t0) * 6 / p.v.len + p.d) % 1, f = (p.v.tropa && p.v.muda || []).filter(c => u >= c).length, z = (p.v.zonas || []).find(z => u > z.de && u < z.ate); p.m.forEach((m, i) => { m.visible = i === f && !z; });
          p.eq.forEach((G, w) => G.forEach((q, h) => { const c = z && w === f && z.curvas[h]; q.visible = !!c; if (!c) return; const k = (u - z.de) / (z.ate - z.de); q.position.copy(c.getPointAt(k)); q.position.y += 0.12; })); // na atenção, a tropa inteira passa por todas as pistas ao mesmo tempo
          const b = p.m[f]; b.position.copy(p.v.cv.getPointAt(u)); b.position.y += 0.12; }); pulsos(t0); W.frameHooks.add(pulsos);
      }
    },
  });

  // miniatura do pedaço de imagem a que um nome (“p5”, “2,3”) se refere: o modelo diz com `retalho(c)` → { px, np (pedaços por lado), de(nome) → índice ou -1 }
  W.miniatura = nome => { const m = MODELOS[W.modelo]; if (!nome || !m || !m.retalho || !m.net) return null; const q = m.retalho(ctx()), p = q.de(nome); return p < 0 ? null : P.retalho(q.px, p, typeof q.np === 'function' ? q.np(nome) : q.np); };
  // o que liga as seções (lugar.js): as três listas e o retrato de uma parada, com as mesmas peças do mapa
  W.partes = () => ({ P: estacoes(parte('mapa')), C: parte('camadas'), S: parte('espaco') });
  W.guardaPorEntrada = (k, f) => memo(mod(), k, f);
  W.retratoParada = k => { const s = estacoes(parte('mapa'))[k], g = new T3.Group(), c = new T3.Group(), f = monta(s, 13), chao = W.placa(Math.max(3.4, f.w + 1.4), 0.12, 4.2, s.cor || mod().cor, { meio: -0.2 }), antes = W.pickables; W.pickables = []; chao.position.z = 0.2; c.position.y = 0.35; g.add(chao, c); f.f(c, { det: true, z: 1, fresh: false }); if (s.extra) s.extra(c, { det: true, z: 1, fresh: false }); W.pickables = antes; return { g, th: -0.22, ph: 1.3 }; };

  /* ================= CAMADAS ================= */
  // m.camadas(c) devolve [{ id, nome, sub, reg, txt, tex, ana, f(O) }]; f desenha com a oficina: matrizes lado a lado e a conta animada
  const COLS = 16, par = { id: '', i: 0, nomes: null }; // par: qual saída aparece quando só cabe uma (celular)
  const { corta } = C; // no celular em pé cada conta mostra só um pedaço da matriz (layers.js)
  function oficina(g) {
    const F = !!W.celular, A = C.arruma(g, { junto: F }), O = { g, C, A, ms: 0, fino: F };
    const mv = (M, o = {}) => {
      if (!F || o.livre) return C.matView(g, M, Object.assign({ tsize: M[0].length > 10 ? 0.95 : 0.66 }, o));
      return C.fina(g, M, o, O);
    };
    O.mv = mv; O.corta = (M, L, K) => (F ? corta(M, L, K) : M);
    const rot = (nm, cs) => (nm ? { colLabels: nm, colRot: true, colSize: Math.min(0.34, cs * 0.7), colCol: () => '#C9D3F5' } : {}), lin = nm => (nm ? { rowLabels: nm, rowCol: '#C9D3F5' } : {});
    O.rot = rot; O.lin = lin;
    // cada pixel ou pedaço é uma célula colorida, sem número
    // a foto inteira, com os pontos dela (não os 32 × 32 que a rede lê); grp aceita desenho por cima
    O.foto = (px, o = {}) => { const lado = o.lado || 4, m = mv(range(8).map(() => range(8).map(() => 0)), Object.assign({ livre: true, cell: lado / 8, shape: false, special: () => ({ bg: '#0B1124', text: '' }) }, o)), t = new T3.CanvasTexture(P.telaDe(px)), q = new T3.Mesh(new T3.PlaneGeometry(lado, lado), new T3.MeshBasicMaterial({ map: t })); t.colorSpace = T3.SRGBColorSpace; q.position.z = 0.008; m.grp.add(q); return m; };
    O.imagem = (px, o = {}) => mv(px.map(r => r.map(v => (Array.isArray(v) ? v[0] + v[1] + v[2] : v))), Object.assign({ livre: true, cell: Math.min(0.5, 5 / px.length), special: (i, j) => ({ bg: '#' + P.corPx(px[i][j]).getHexString(), text: '' }) }, o));
    O.soma = (a, b, r, n, o = {}) => { if (F) [a, b, r] = [a, b, r].map(M => corta(M, 3, 8)); const cs = A.fitCell(a[0].length * 3, 34), m = [[a, n[0]], [b, n[1]], [r, n[2]]].map(([M, t], i) => mv(M, Object.assign({ title: t, cell: cs, hidden: i === 2, tcol: (o.cor || [])[i] }, i === 0 || a[0].length > 8 ? lin(o.nomes) : {}))); A.eqAuto(m, ['+', '=']); O.ms = C.animAdd(g, m[0], m[1], m[2]); return m; };
    // X vezes uma ou mais matrizes de pesos: pares = [[W, nome, saída, nome, cor]]
    O.mul = (x, xn, pares, o = {}) => {
      if (F) { // uma saída por vez (os botões Q, K, V trocam), e só o canto de cada matriz
        if (pares.length > 1) { O.pares = pares.map(p => [p[3], p[4]]); pares = [pares[Math.min(par.i, pares.length - 1)]]; }
        const k = Math.min(4, x[0].length); x = corta(x, x.length > 1 ? 4 : 1, k); pares = pares.map(p => [corta(p[0], k, 5), p[1], corta(p[2], 4, 5), p[3], p[4]]); }
      const cs = o.cs || A.fitCell(x[0].length + pares.reduce((s, p) => s + p[0][0].length, 0), 25), X = mv(x, Object.assign({ title: xn, cell: cs }, lin(o.nomes), o.x || {})), Ws = pares.map(p => mv(p[0], Object.assign({ title: p[1], tcol: p[4], cell: cs }, o.w || {}))), Rs = pares.map(p => mv(p[2], Object.assign({ title: p[3], tcol: p[4], cell: cs, hidden: true }, o.r || {}))); if (o.colLab) Ws.forEach(w => { w.colLab = 1; }); A.mulLayout(X, Ws, Rs); let t = 0; pares.forEach((_, i) => { t = C.animMatmul(g, X, Ws[i], Rs[i], { delay: t, rowMs: i ? 380 : o.rowMs }); }); O.ms = t; return { X, Ws, Rs }; };
    O.nota = (Q, Kt, S, o = {}) => { const cs = o.cs || A.fitCell(Q[0].length + S[0].length, 20); return O.mul(Q, o.qn || 'Q', [[Kt, o.kn || 'Kᵀ', S, o.sn || `Q·Kᵀ / √${Q[0].length}`, '#F472B6']], { cs, nomes: o.q, w: rot(o.k, cs) }); };
    const prob = { text: '−∞', bg: '#1B1030', fg: '#7C6A9A' }, zero = { text: '0', bg: '#121a33', fg: '#4A5578' };
    O.soft = (S, a, o = {}) => { if (F) { S = corta(S, 4, 8); a = corta(a, 4, 8); }
      const cs = A.fitCell(S[0].length * 2, 24), st = { m: false }, no = (i, j) => o.m && o.m(i, j), s = mv(S, Object.assign({ title: o.tn || (o.m ? 'notas, com a máscara' : 'notas'), cell: cs, tcol: '#F472B6', special: (i, j) => (st.m && no(i, j) ? prob : null) }, lin(o.q), rot(o.k, cs))), p = mv(a, Object.assign({ title: o.parcial ? 'pesos: as maiores colunas' : 'pesos: cada linha soma 1', cell: cs, tcol: '#F472B6', hidden: true, range: 1, special: (i, j) => (no(i, j) ? zero : null) }, S[0].length > 6 || F ? lin(o.q) : {}, F && o.k && Math.max(...o.k.map(s => s.length)) > 5 ? {} : rot(o.k, cs))); A.eqAuto([s, p], ['→']);
      if (o.m) W.fase(300, 'a máscara apaga o que não pode ser visto'); else W.fase(0, 'as notas ainda não somam nada'); C.later(300, () => { st.m = true; s.redraw(); }); const rm = Math.max(600, Math.min(900, 3800 / S.length)); S.forEach((_, i) => { const d = 1100 + i * rm; W.fase(d, `softmax: ${o.q ? `“${o.q[i]}”` : `a linha ${i + 1}`} divide 100% entre ${o.m ? 'os que pode ver' : 'todos'}`); C.later(d, () => { { const g = a[i].indexOf(Math.max(...a[i])); W.conta(`maior nota ${W.fmt(S[i][g])} → ${pct(a[i][g])}`); } s.hlRow = p.hlRow = i; s.redraw(); p.redraw(); }); a[i].forEach((v, j) => { if (v > 0.03) C.fly(g, s.at(i, j), p.at(i, j), '#F472B6', 0.05 + 0.1 * v, d, 520); }); C.later(d + 540, () => { p.shown[i] = p.shown[i].map(() => 1); p.redraw(); }); }); O.ms = 1100 + S.length * rm + 700; C.later(O.ms, () => { s.hlRow = p.hlRow = -1; s.redraw(); p.redraw(); });
    };
    O.mistura = (a, V, r, o = {}) => { if (F) { a = corta(a, 4, 4); V = corta(V, 4, 4); r = corta(r, 4, 4); }
      const cs = A.fitCell(a[0].length + V[0].length, 20), a1 = mv(a, Object.assign({ title: 'pesos', cell: cs, range: 1, tcol: '#F472B6', special: (i, j) => (o.m && o.m(i, j) ? zero : null) }, lin(o.q))), v = mv(V, Object.assign({ title: 'V', cell: cs, tcol: '#34D399' }, lin(o.k))), s = mv(r, { title: 'pesos · V', cell: cs, tcol: '#34D399', hidden: true }); A.mulLayout(a1, [v], [s]);
      const rm = Math.max(1000, Math.min(1300, 5200 / a.length)); a.forEach((l, i) => { const d = i * rm; W.fase(d, `${o.q ? `“${o.q[i]}”` : `linha ${i + 1}`} junta os valores V, cada um com o seu peso`); C.later(d, () => { { const L = l.map((v, j) => [v, j]).sort((x, y) => y[0] - x[0]).slice(0, 3).filter(x => x[0] > 0.005); W.conta(L.map(([v, j]) => `${pct(v)} de ${o.k ? `“${o.k[j]}”` : `V${j + 1}`}`).join(' + ')); } a1.hlRow = s.hlRow = i; a1.redraw(); s.redraw(); }); l.forEach((p, j) => { if (p > 0.03) C.fly(g, v.at(j, (v.cols - 1) / 2), s.at(i, (s.cols - 1) / 2), W.tokColor(j), 0.04 + 0.16 * Math.sqrt(p), d + j * Math.min(50, 300 / l.length), 640); }); C.later(d + 940, () => { s.shown[i] = s.shown[i].map(() => 1); s.redraw(); }); }); O.ms = a.length * rm + 1000; C.later(O.ms, () => { a1.hlRow = s.hlRow = -1; a1.redraw(); s.redraw(); });
    };
    // uma matriz vira outra no lugar, linha por linha (norma, ativação, giro)
    O.vira = (a, b, n, o = {}) => { if (F) { a = corta(a, 5, 8); b = corta(b, 5, 8); } const cs = A.fitCell(a[0].length * 2, 30), m1 = mv(a, Object.assign({ title: n[0], cell: cs }, lin(o.nomes))), m2 = mv(a, Object.assign({ title: n[1], cell: cs, tcol: o.cor, range: W.maxAbs(a) }, a[0].length > 8 ? lin(o.nomes) : {})); A.eqAuto([m1, m2], [o.sinal || '→']); O.ms = C.animMorph(m2, a, b, { rangeTo: W.maxAbs(b) }); return [m1, m2]; };
    // matrizes lado a lado, com sinais; as marcadas surgem linha por linha
    O.lado = (L, sinais) => { if (F) L = L.map(q => Object.assign({}, q, { M: corta(q.M, L.length > 2 ? 3 : L.length > 1 ? 5 : 9, 8) })); const cs = A.fitCell(L.reduce((s, q) => s + q.M[0].length, 0), 30), m = L.map(q => mv(q.M, Object.assign({ title: q.n, tcol: q.cor, cell: q.cs || cs, hidden: q.surge }, lin(q.nomes), q.o || {}))); A.eqAuto(m, sinais); let t = 200; const uma = L.filter(q => q.surge).length === 1, ln = (L.find(q => q.nomes) || {}).nomes || []; L.forEach((q, i) => { if (!q.surge) return; W.fase(t === 200 ? 0 : t, `surge ${q.n || 'o resultado'}`); m[i].shown.forEach((_, l) => { if (uma && l && ln[l]) W.fase(t, `surge ${q.n || 'o resultado'}: “${ln[l]}”`); C.later(t, () => { m[i].shown[l] = m[i].shown[l].map(() => 1); m[i].redraw(); }); t += Math.min(300, 2400 / m[i].rows); }); }); O.ms = t; return m; };
    // notas em cima, chances embaixo, na mesma coluna
    O.chances = (z, p, nm) => { if (F) [z, p, nm] = [z, p, nm].map(l => l.slice(0, 5)); const cs = 0.75, a = mv([z], Object.assign({ cell: cs, shape: false }, rot(nm, cs))), b = mv([p], { cell: cs, shape: false, range: 1, hidden: true, special: (i, j, v) => ({ text: pct(v) }) }); b.grp.position.y = -2; { const h = Math.max(...nm.map(s => s.length)) * Math.min(0.34, cs * 0.7) * 0.66; P.reserva(g, 0, cs / 2 + h / 2 + 0.1, 0, 0.1, h); } O.rotulo('notas', [-a.w / 2 - 1.3, 0, 0], 0.7, '#E879F9'); O.rotulo('chances', [-a.w / 2 - 1.5, -2, 0], 0.7, '#4ADE80'); W.fase(0, 'cada nota vira uma chance'); p.forEach((_, j) => { W.fase(250 + j * 130, `“${nm[j]}”: nota ${W.fmt(z[j])} → ${pct(p[j])}`); C.fly(g, a.at(0, j), b.at(0, j), '#FDE68A', 0.07, 250 + j * 130, 500, () => b.reveal(0, j)); }); O.ms = 900 + p.length * 130; };
    O.rotulo = (s, p, size = 0.5, cor = '#C9D3F5') => C.sym(g, s, p, size, cor);
    return O;
  }
  /* ================= a tabela inteira (celular) ================= */
  // Folha que sobe da borda de baixo com todos os números de uma matriz; rola para os lados e para baixo, com os nomes das linhas presos.
  const folha = $('#folha'); let aberta = 0;
  W.folha = ({ nome, M, linhas: L, colunas: Co, cor, total, special, range: rg }) => {
    const mx = rg || W.maxAbs(M), nc = M[0].length, cel = (v, i, j) => { const s = (special && special(i, j, v)) || {}, bg = s.bg || '#' + W.valColor(v, mx).getHexString(); return `<td style="background:${bg}${s.fg ? `;color:${s.fg}` : ''}">${s.text != null ? s.text : fmt(v)}</td>`; };
    $('#folhat').textContent = nome; $('#folhat').style.color = cor || '';
    $('#folhas').textContent = `${M.length} ${M.length > 1 ? 'linhas' : 'linha'} × ${total > nc ? `${nc} das ${total}` : nc} colunas${nc > 6 || M.length > 9 ? ' · arraste para ver o resto' : ''}`;
    $('#folham').innerHTML = `<table><thead><tr><th></th>${range(nc).map(j => `<th>${W.esc((Co && Co[j]) || String(j + 1))}</th>`).join('')}</tr></thead><tbody>${M.map((l, i) => `<tr><th>${W.esc((L && L[i]) || String(i + 1))}</th>${l.map((v, j) => cel(v, i, j)).join('')}</tr>`).join('')}</tbody></table>`;
    folha.showModal(); aberta = performance.now(); $('#folham').scrollTo(0, 0);
  };
  $('#folhax').onclick = () => folha.close();
  folha.addEventListener('click', e => { if (e.target === folha && performance.now() - aberta > 350) folha.close(); }); // toque fora; o clique do próprio toque que abriu chega logo depois e não conta
  folha.addEventListener('keydown', e => e.stopPropagation()); // as setas rolam a tabela, não mudam a etapa

  // a cabeça escolhida só muda as contas de dentro da atenção; nas outras etapas o botão não faria nada
  const usaCabeca = s => !!s && /(^|-)(qkv|kv|nota|soft|mist)$/.test(s.id) || /cabeça \d/.test((s && s.sub) || '');
  W.dive('m_camadas', {
    get color() { return mod().cor; }, flat: true, selfFrame: true, grid: false, fixedLabels: true,
    title: c => { const L = parte('camadas'), s = L[c.k]; return s.nome; }, view: () => C.flatView(), beforeRender: () => C.nova(), leave() { C.esquece(); $('#ntodos').hidden = true; }, onExplain: () => C.refit(400),
    enter(c) { c.k = W.H.D.k = Math.min(c.k, parte('camadas').length - 1); },
    rail: c => '<div class="rk">A CONTA, CAMADA POR CAMADA</div>' + lista(parte('camadas'), c.k), chips(ch) { if (par.nomes) { par.nomes.forEach(([n, cor], i) => chip(ch, n, () => { par.i = i; W.H.rerender(); }, i === par.i, cor)); sep(ch); } chips(ch, 'camadas', usaCabeca(parte('camadas')[W.H.D.k])); }, faq: c => parte('camadas')[c.k].faq || null,
    steps: () => parte('camadas').map(s => ({ nome: s.nome, reg: s.reg, txt: s.txt, tex: s.tex, ana: s.ana || null })),
    build(g, k) { C.nova(); const id = W.modelo + k; if (par.id !== id) { par.id = id; par.i = 0; } const O = oficina(g); parte('camadas')[k].f(O); par.nomes = O.pares || null; C.aviso(O.falta); if (W.H.D) W.H.D.animMs = O.ms; C.measure(g); },
    afterRender() { const D = W.H.D; if (!D) return; if (D.entered) W.fly(C.flatView(), 800); D.entered = true; },
  });

  /* ================= ESPAÇO ================= */
  // m.espaco(c) devolve [{ nome, sub, reg, onde (de que camadas saem estes vetores: elos, em logic.js), txt, tex, ana, grupo, pts: [{ v, de, nome, cor, r, pri, tip, click, selo (nome do pedaço, só a miniatura) }], nuvem, liga }]
  // Etapas do mesmo grupo usam as mesmas 3 direções (PCA de tudo que aparece nelas), para o movimento entre elas ser de verdade.
  function direcoes(L, grupo) { return memo(mod(), 'pca:' + grupo, () => { const V = L.filter(s => (s.grupo || 0) === grupo).flatMap(s => s.pts.flatMap(p => (p.de ? [p.v, p.de] : [p.v])).concat((s.nuvem || []).map(p => p.v))), p = E.pca(V, 3), m = V[0].map((_, d) => V.reduce((a, v) => a + v[d], 0) / V.length), cs = p.components; return { d: V[0].length, ex: p.explained.slice(0, 3).reduce((a, b) => a + b, 0), P: v => { const u = v.map((x, d) => x - m[d]); return range(3).map(k => (cs[k] ? E.dot(u, cs[k]) : 0)); } }; }); }
  W.dive('m_espaco', {
    get color() { return mod().cor; }, no2d: true, title: c => `Espaço · ${parte('espaco')[c.k].nome}`, view: () => ({ th: -0.5, ph: 1.2 }), rail: c => '<div class="rk">O ESPAÇO DOS VETORES</div>' + lista(parte('espaco'), c.k),
    steps: () => parte('espaco').map(s => ({ nome: s.nome, reg: s.reg, txt: s.txt, tex: s.tex || '', ana: s.ana || null })), chips: ch => chips(ch, 'espaco'), faq: c => parte('espaco')[c.k].faq || null,
    build(g, k, fresh) {
      const L = parte('espaco'), s = L[k], D = direcoes(L, s.grupo || 0), z = P.retrato() ? 1.35 : 1, b = new T3.Group(); b.position.y = 5; g.add(b); W.H.axes3(b, 5.6);
      const todos = s.pts.flatMap(p => (p.de ? [p.v, p.de] : [p.v])).concat((s.nuvem || []).map(p => p.v)), e = 5.2 / Math.max(1e-9, ...todos.map(v => Math.hypot(...D.P(v)))), at = v => D.P(v).map(x => x * e);
      if (s.nuvem && s.nuvem.length) { const Q = s.nuvem.map(p => at(p.v)), lo = [0, 1, 2].map(d => Math.min(...Q.map(q => q[d]))), hi = [0, 1, 2].map(d => Math.max(...Q.map(q => q[d]))); [lo, hi].forEach(([x, y, w]) => P.reserva(b, x, y, w, 0.6, 0.6)); P.reserva(b, (lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, 0, hi[0] - lo[0] + 0.6, hi[1] - lo[1] + 0.6); } // a nuvem inteira entra no enquadramento
      if (s.nuvem && s.nuvem.length) b.add(W.cloud(s.nuvem.length, i => s.nuvem[i].cor || '#64748B', 0.24, 0.7).set(i => at(s.nuvem[i].v)));
      s.pts.forEach((p, i) => { const q = at(p.v), r = p.r || 0.2, vem = p.de && at(p.de), mi = W.miniatura(p.nome), sobe = (vem && vem[1] > q[1] + 0.12 ? -1 : 1) * (r + (mi ? 0.4 * z : 0.26)) /* o nome fica do lado de onde a seta não chega */, bola = W.sphere(q, r, p.cor || W.tokColor(i), { glow: 0.45, tip: p.tip || p.nome, onClick: p.click }); b.add(bola); const se = !p.nome && p.selo ? W.miniatura(p.selo) : null; if (se) { const N = 72, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = N; x.fillStyle = p.cor || W.tokColor(i); x.fillRect(0, 0, N, N); x.drawImage(se, 5, 5, N - 10, N - 10); const t = new T3.CanvasTexture(c); t.colorSpace = T3.SRGBColorSpace; const m = new T3.Sprite(new T3.SpriteMaterial({ map: t, depthTest: false })); m.position.set(...q); m.scale.setScalar(r * 3); m.renderOrder = 1; Object.assign(m.userData, { selo: true, tip: p.tip, onClick: p.click }); if (p.tip || p.click) W.pickables.push(m); b.add(m); } /* selo: sem nome escrito, mas com o pedaço à vista */ let l = null; if (p.nome) { l = txt(b, p.nome, [q[0], q[1] + sobe, q[2]], { size: (p.tam || 0.44) * z, weight: 700, color: p.cor || W.tokColor(i), img: mi, naFoto: true, depthTest: false, bg: s.pts.some(p => p.selo) ? 'rgba(8,12,24,.82)' : null }); /* entre miniaturas, o nome precisa de fundo */ l.renderOrder = 6; l.userData.pri = p.pri == null ? 4 : p.pri; }
        if (p.de) { const a = at(p.de); if (Math.hypot(...a.map((x, d) => x - q[d])) > 0.12) { W.H.grow(b, a, q, '#FACC15', { r: 0.03, head: 0.2, op: 0.85 }, fresh, i * 40); b.add(W.sphere(a, r * 0.5, p.cor || W.tokColor(i), { op: 0.35, glow: 0.1 })); } if (fresh) W.anim(750, t => { const u = W.ease(t), c = a.map((x, d) => x + (q[d] - x) * u); bola.position.set(...c); if (l) l.position.set(c[0], c[1] + sobe, c[2]); }, null, i * 40); } else if (fresh) pop(bola, true, i * 30); });
      (s.liga || []).forEach(([i, j, cor, op]) => b.add(W.line([at(s.pts[i].v), at(s.pts[j].v)], cor || '#FDE68A', { op: op == null ? 0.7 : op })));
      W.note(`3 das ${D.d} direções (PCA), que guardam ${pct(Math.min(1, D.ex))} das diferenças${s.pts.some(p => p.de) ? ' · seta amarela: de onde o vetor veio' : ''}`);
    },
  });

  /* ================= TREINO ================= */
  // m.treino(c) devolve [{ nome, txt, tex, ana, view, chips, pecas(net, i) }]. O filme guarda os pesos; uma segunda rede (sombra) os recebe de volta.
  W.dive('m_treino', {
    get color() { return mod().cor; }, no2d: true, title: c => `Treino · ${parte('treino')[c.k].nome}`, view: c => parte('treino')[c.k].view || { th: -0.24, ph: 1.24 }, grid: false,
    rail: c => '<div class="rk">COMO APRENDEU</div>' + lista(parte('treino'), c.k), steps: () => parte('treino').map(s => ({ nome: s.nome, reg: s.reg, txt: s.txt, tex: s.tex || '', ana: s.ana || null })), faq: c => parte('treino')[c.k].faq || null,
    enter() { const m = mod(); if (!m.sombra) m.sombra = m.cria(); W.treino.abre({ film: m.net.filme, losses: (m.curva = m.curva || suave(m.net.perdas)) }); }, leave() { W.treino.fecha(); },
    build(g, k) {
      const m = mod(), s = parte('treino')[k], z = P.retrato() ? 1.3 : 1, dyn = new T3.Group(); g.add(dyn); let ult = -1, larg = 0; const antes = W.pickables.slice();
      const poe = f => { const i = Math.round(f); if (i === ult) return; ult = i; W.clear(dyn); W.pickables = antes.slice(); const q = P.fileira(s.pecas(m.sombra.poe(m.net.filme[i].w), i), P.retrato() ? 9 : 24); q.f(dyn, { det: true, z, fresh: false }); if (larg && q.w > larg * 1.02) W.remede(); larg = Math.max(larg, q.w); }; // o palpite cresce durante o filme: a câmera abre, para a frase não sair da tela
      W.treino.S.play = false; W.treino.desenha(poe);
    },
    chips(ch, c) { W.treino.timeline(ch); const s = parte('treino')[c.k]; if (s.chips) s.chips(ch, ctx()); if (s.cab && mod().cabecas > 1) range(mod().cabecas).forEach(h => chip(ch, `cabeça ${h + 1}`, () => W.muda({ h }), mod().S.h === h, '#F472B6')); },
    afterRender(c, fresh) { if (fresh && !W.calm()) W.treino.roda(); },
  });

  /* ================= LABORATÓRIO E AVANÇADO ================= */
  W.scenes.m_lab = K.page(() => W.modelo + ':lab'); W.scenes.m_avancado = K.page(() => W.modelo + ':avancado');

  /* ================= um bloco de Transformer, para o mapa e para as Camadas ================= */
  // o: { id, reg, nomes (quem pergunta), kn (quem responde), g (grupo), h, causal, cruz, quem ('palavra'), lin (linhas mostradas nas contas), sel, cor }
  const deEle = quem => /^(pedaço|momento)$/.test(quem); // “cada pedaço… sozinho”, “cada região… sozinha”
  const linhas = (t, idx) => idx.map(i => R.linha(t, i)), corte = M => M.map(r => r.slice(0, COLS)), neur = n => (n > COLS ? ` · ${COLS} de ${n}` : '');
  function pecasDe(r, o) {
    const g = o.g || 0, G = (o.cruz ? r.cgr : r.gr)[g], q = G.q, k = G.k, H = (o.cruz ? r.cheads : r.heads)[o.h || 0], post = r.b.c.post, ent = o.cruz ? r.nc : r.n1, X0 = o.cruz ? r.mid : r.x, fim = o.cruz ? r.cmid : r.mid, dlt = o.cruz ? r.cout : r.att;
    return { q, k, H, post, ent, X0, fim, dlt, hs: o.cruz ? r.cheads : r.heads, W: (o.cruz ? r.b.cruz : r.b.att) };
  }
  const proib = (r, o) => { const G = (o.cruz ? r.cgr : r.gr)[o.g || 0]; return o.causal ? (i, j) => j > i : G.m ? (i, j) => !!G.m[i * G.k.length + j] : null; };
  // a conta 2 de todo bloco: o vetor que já existia mais o que chegou, número com número, só em quem a pessoa acompanha
  const magra = (T, d, w = 3.2) => ({ cx: Math.min(0.55, w / T), c: Math.min(0.6, (emPe() ? 3.4 : 5) / d) }), nele = (quem, s) => `${deEle(quem) ? 'no' : 'na'} ${s === '[CLS]' ? 'peça [CLS]'.slice(deEle(quem) ? 5 : 0) : `${quem} ${/^[\d, sc]+$/.test(s) ? s : `“${s}”`}`}`, tabelaDiz = quem => `cada coluna é ${deEle(quem) ? 'um' : 'uma'} ${quem}; cada linha, um número`;
  const somaDe = W.somaDe = (a, b, fim, nome, cor, post, quem, so) => ({ nome: `${so ? 'soma' : '2 · soma'} ${quem}`, pe: post ? 'a norma só ajeita a escala do resultado' : '', pecas: [P.vetores([[a, 'antes', '#E2E8F0'], [b, nome, cor, '+'], [post ? a.map((v, i) => v + b[i]) : fim, post ? 'soma' : 'depois', '#FB923C', '=']].concat(post ? [[fim, 'depois', '#FDE68A', '→']] : []), { de: quem })] });
  // estações do mapa: Q, K e V · atenção · soma · rede densa
  W.estBloco = (r, o) => {
    const p = pecasDe(r, o), nm = o.nomes, kn = o.kn || nm, A = p.hs.map((_, h) => R.A(r, h, o.g || 0, o.cruz)), sel = o.sel, cl = o.click, id = o.id, h = o.h || 0, quem = o.quem || 'palavra', cores = o.cores, n = p.hs.length, colas = n > 2 ? `O_1|\\dots|O_${n}` : 'O_1|O_2', mudo = n > 2 || Math.max(nm.length, kn.length) > 10, out = []; // mudo: os nomes ficariam ilegíveis na pista; continuam na dica do mouse
    const S = { nomes: nm, sel, click: cl, cores }, SK = o.cruz ? { nomes: kn, cores: o.coresK } : S, fina = (M, d) => ({ cx: Math.min(0.62, 3.8 / M.length), c: Math.min(0.42, 3.4 / d) }); // tabelas estreitas e altas: entrada, Q, K e V cabem juntas de perto, com qualquer número de colunas
    const k = sel == null ? 0 : sel, S1 = Object.assign({}, S, { sel: k, mudo: true });
    out.push({ id: id + '-qkv', nome: o.cruz ? 'Pergunta de um lado, resposta do outro' : 'Q, K e V', sub: `${n} cabeças ao mesmo tempo`, zona: id, reg: o.reg, cor: '#22D3EE', cap: id + '-qkv', txt: o.tqkv || `Cada ${quem} vira três vetores menores: o que procura (Q), como se apresenta (K) e o que entrega (V).`, tex: o.cruz ? 'Q = X_{dec}W_Q,\\ \\ K = X_{enc}W_K,\\ \\ V = X_{enc}W_V' : 'Q = XW_Q,\\quad K = XW_K,\\quad V = XW_V', ana: o.aqkv,
      pecas: [P.mat(linhas(p.ent, p.q), Object.assign({ nome: 'entrada', cor: '#E2E8F0' }, fina(p.q, p.ent.c), S))],
      pistas: p.hs.map(H => [P.mat(linhas(H.Q, p.q), Object.assign({ nome: 'Q', cor: '#22D3EE', mudo }, fina(p.q, H.Q.c), S)), P.mat(linhas(H.K, p.k), Object.assign({ nome: 'K', cor: '#F59E0B', mudo }, fina(p.k, H.K.c), SK)), P.mat(linhas(H.V, p.k), Object.assign({ nome: 'V', cor: '#34D399', mudo }, fina(p.k, H.K.c), SK))]) });
    out.push({ id: id + '-at', nome: o.nomeAt || 'Atenção', sub: 'quem olha para quem', zona: id, reg: o.reg, cor: '#F472B6', cap: id + '-soft', faq: o.faqAt, txt: o.tat || `Cada linha é uma ${quem} olhando. Quanto mais o bloco salta, mais ela presta atenção ali.`, tex: 'A = \\operatorname{softmax}\\!\\left(\\frac{QK^\\top}{\\sqrt{d_k}}\\right)', ana: o.aat,
      pecas: [], pistas: A.map(a => [P.att(a, { q: nm, k: kn, sel, click: cl, chama: 'atenção', m: proib(r, o), mudo })]) });
    out.push({ id: id + '-soma', nome: 'Mistura e soma', sub: p.post ? 'soma e depois normaliza' : 'soma ao que já havia', reg: o.reg, cor: '#FB923C', cap: id + '-mist', txt: `São duas contas. 1: os números das ${n} cabeças são colados, e a matriz W_O mistura tudo. 2: ${o.tsoma ? o.tsoma[0].toLowerCase() + o.tsoma.slice(1) : `o que chegou é somado ao vetor que cada ${quem} já tinha${p.post ? ', e só depois vem a normalização' : ''}.`}`, tex: p.post ? "X' = \\operatorname{LN}(X + [" + colas + ']\\,W_O)' : "X' = X + [" + colas + ']\\,W_O',
      pecas: [], contas: [{ nome: '1 · junta as cabeças', pe: tabelaDiz(quem), pecas: [P.coladas(linhas({ c: p.hs[0].O.c * n, d: catDe(p.hs), r: 0 }, p.q), range(n).map(corCab), Object.assign({ nome: `as ${n} cabeças`, cor: '#E2E8F0' }, magra(p.q.length, p.hs[0].O.c * n), S1)), P.seta(r.bruta ? 'W_O · α' : 'W_O'), P.mat(linhas(p.dlt, p.q), Object.assign({ nome: 'o que chegou', cor: '#F472B6' }, magra(p.q.length, p.dlt.c), S1))] }, somaDe(linhas(p.X0, p.q)[k], linhas(p.dlt, p.q)[k], linhas(p.fim, p.q)[k], 'chegou', '#F472B6', p.post, nele(quem, nm[k]))] });
    if (!o.semMlp) out.push(W.estMlp(r, o)); return out;
  };
  const NA = { relu: 'ReLU', gelu: 'GELU', swiglu: 'SwiGLU' };
  W.estMlp = (r, o) => { const q = r.gr[o.g || 0].q, k = o.sel == null ? 0 : o.sel, S = { nomes: o.nomes, sel: k, click: o.click, cores: o.cores, mudo: true }, c = r.b.c, quem = o.quem || 'palavra'; return { id: o.id + '-mlp', nome: 'Rede densa', sub: `${c.d} → ${c.dff} → ${c.d}`, reg: o.reg, cor: '#A3E635', cap: o.id + '-w1', txt: `São duas contas. 1: cada ${quem} passa ${deEle(quem) ? 'sozinho' : 'sozinha'} por uma rede pequena, que abre para ${c.dff} números, corta com ${NA[c.ativ]} e volta para ${c.d}. 2: a resposta é somada ao vetor que já existia.`, tex: c.post ? "X'' = \\operatorname{LN}(X' + \\operatorname{MLP}(X'))" : "X'' = X' + \\operatorname{MLP}(\\hat X')", ana: 'Depois da conversa em grupo, cada um pensa por conta própria.', pecas: [], contas: [{ nome: '1 · cada um pensa sozinho', pe: tabelaDiz(quem), pecas: [P.mat(linhas(r.n2, q), Object.assign({ nome: 'entrada', cor: '#E2E8F0' }, magra(q.length, c.d, 2.5), S)), P.seta(NA[c.ativ]), P.mat(linhas(r.hid, q), Object.assign({ nome: `${c.dff} neurônios`, cor: '#A3E635' }, magra(q.length, c.dff, 2.5), S)), P.sinal('→'), P.mat(linhas(r.mlp, q), Object.assign({ nome: 'resposta', cor: '#A3E635' }, magra(q.length, c.d, 2.5), S))] }, somaDe(R.linha(r.b.cruz ? r.cmid : r.mid, q[k]), R.linha(r.mlp, q[k]), R.linha(r.out, q[k]), 'resposta', '#A3E635', c.post, nele(quem, o.nomes[k]))] }; };
  // capítulos das Camadas para o mesmo bloco, conta por conta
  W.capBloco = (r, o) => {
    const p = pecasDe(r, o), kl = o.kl || range((o.cruz ? p.k : p.q).length), KK = kl.map(i => p.k[i]), pouco = KK.length < p.k.length ? ` Nas colunas, as ${KK.length} mais olhadas de ${p.k.length}.` : '', lin = o.lin || range(Math.min(8, p.q.length)), q = lin.map(i => p.q[i]), qn = lin.map(i => o.nomes[i]), kn = kl.map(i => (o.kn || o.nomes)[i]), h = o.h || 0, Wh = p.W.heads[h], dh = r.b.c.dh, d = r.b.c.d, id = o.id, reg = o.reg, quem = o.quem || 'palavra', no = proib(r, o), m = no ? (i, j) => no(lin[i], kl[j]) : null, post = p.post, c = r.b.c, out = [];
    const cap = (x, nome, sub, txt, tex, f, e = {}) => out.push(Object.assign({ id: `${id}-${x}`, nome, sub, reg, txt, tex, f }, e)), arr = R.arr, alguns = lin.length < p.q.length ? ` Aqui aparecem ${lin.length} das ${p.q.length} linhas.` : '';
    const norma = c.rms ? 'RMSNorm' : 'LayerNorm', texN = c.rms ? '\\hat x = \\gamma\\,\\frac{x}{\\sqrt{\\text{média}(x^2)}}' : '\\hat x = \\gamma\\,\\frac{x-\\mu}{\\sigma}+\\beta';
    if (!post) cap('n1', 'Norma', norma, `Antes da atenção, os números de cada ${quem} voltam para uma escala parecida.${alguns}`, texN, O => O.vira(linhas(p.X0, q), linhas(p.ent, q), ['X', norma], { nomes: qn, cor: '#C4B5FD' }));
    const Xq = o.pq ? AGsoma(linhas(p.ent, q), linhas(o.pq, q)) : linhas(p.ent, q), kq = o.cruz ? KK.slice(0, 8) : q, knq = o.cruz ? kn.slice(0, 8) : qn, Xk = linhas(o.cruz ? o.mem : p.ent, kq), Xkp = o.pk ? AGsoma(Xk, linhas(o.pk, kq)) : Xk, mm = E.matmul, Qr = mm(Xq, arr(Wh.Wq)), Kr = mm(Xkp, arr(Wh.Wk)), mais = o.pq ? ' + posição' : '';
    if (o.cruz) { cap('qkv', 'Q sai do decoder', `cabeça ${h + 1}`, `As perguntas (Q) saem de quem está ${o.fazendo || 'escrevendo'}.`, 'Q = X_{dec}\\,W_Q', O => O.mul(Xq, 'decoder' + mais, [[arr(Wh.Wq), 'W_Q', Qr, 'Q', '#22D3EE']], { nomes: qn }));
      cap('kv', 'K e V saem do encoder', `cabeça ${h + 1}`, `As etiquetas (K) e os conteúdos (V) saem de quem ${o.lido || 'foi lido'}: é outra sequência.`, 'K = X_{enc}\\,W_K,\\quad V = X_{enc}\\,W_V', O => (o.pk ? O.mul(Xkp, 'encoder + posição', [[arr(Wh.Wk), 'W_K', Kr, 'K', '#F59E0B']], { nomes: knq }) : O.mul(Xk, 'encoder', [[arr(Wh.Wk), 'W_K', Kr, 'K', '#F59E0B'], [arr(Wh.Wv), 'W_V', linhas(p.H.V, kq), 'V', '#34D399']], { nomes: knq })));
    } else if (o.pq) { cap('qkv', 'Q e K, com a posição', `cabeça ${h + 1}`, `A posição é somada só para fazer Q e K. O conteúdo (V) sai do vetor puro.`, 'Q = (X+P)\\,W_Q,\\quad K = (X+P)\\,W_K', O => O.mul(Xq, 'X + posição', [[arr(Wh.Wq), 'W_Q', Qr, 'Q', '#22D3EE'], [arr(Wh.Wk), 'W_K', Kr, 'K', '#F59E0B']], { nomes: qn }));
    } else cap('qkv', 'Q, K e V', `cabeça ${h + 1}`, `Três multiplicações com a mesma entrada. Cada ${quem} ganha uma pergunta (Q), uma etiqueta (K) e um conteúdo (V).${post ? alguns : ''}`, `Q = XW_Q,\\ \\ K = XW_K,\\ \\ V = XW_V \\qquad ${d} \\to ${dh}`, O => O.mul(Xq, post ? 'X' : 'X normalizado', [[arr(Wh.Wq), 'W_Q', Qr, 'Q', '#22D3EE'], [arr(Wh.Wk), 'W_K', Kr, 'K', '#F59E0B'], [arr(Wh.Wv), 'W_V', linhas(p.H.V, q), 'V', '#34D399']], { nomes: qn }));
    if (o.antesNota) o.antesNota(cap, { lin, q, qn, Qr, Kr, h });
    const Q = linhas(p.H.Q, q), Ka = linhas(p.H.K, KK), bruto = mm(Q, E.transpose(Ka)).map(l => l.map(v => v / Math.sqrt(dh))), a = R.A(r, h, o.g || 0, o.cruz), Al = lin.map(i => kl.map(j => a[i][j])), Sf = R.Smat(r, h, o.g || 0, o.cruz), Sl = lin.map((i, x) => kl.map((z, j) => (Number.isFinite(Sf[i][z]) ? Sf[i][z] : bruto[x][j])));
    cap('nota', 'Notas', 'Q contra K', o.cruz ? 'Cada pergunta do decoder é comparada com cada etiqueta do encoder.' + pouco : `Cada pergunta é comparada com cada etiqueta. Nota alta: combinam.${pouco}`, `S = \\frac{QK^\\top}{\\sqrt{${dh}}}`, O => O.nota(Q, E.transpose(Ka), bruto, { q: qn, k: kn }), { faq: o.faqNota });
    if (o.depoisNota) o.depoisNota(cap, { lin, bruto, Sl, qn, kn, h });
    cap('soft', no ? 'Máscara e softmax' : 'Softmax', 'notas viram pesos', no ? o.tmask || 'O futuro é proibido: essas notas viram −∞. O softmax transforma as outras em pesos que somam 1.' : `Sem máscara: cada ${quem} pode olhar para ${o.cruz ? 'toda a entrada' : deEle(quem) ? 'todos, antes e depois dele' : 'todas, antes e depois dela'}. ${pouco ? 'Contando as colunas que não aparecem, cada linha soma 1.' : 'Cada linha soma 1.'}`, 'A_{ij} = \\frac{e^{S_{ij}}}{\\sum_k e^{S_{ik}}}', O => O.soft(Sl, Al, { q: qn, k: kn, m, parcial: !!pouco }), { faq: o.faqAt });
    cap('mist', 'Mistura', 'pesos vezes V', `Cada ${quem} leva uma média dos V, na proporção dos próprios pesos.${pouco && ' As colunas que não aparecem também entram na conta.'}`, 'O = A\\,V', O => O.mistura(Al, linhas(p.H.V, KK), linhas(p.H.O, q), { q: qn, k: kn, m }));
    const cat = linhas(o.cruz ? { c: dh * p.hs.length, d: catDe(p.hs), r: 0 } : r.cat, q);
    cap('junta', 'Junta as cabeças', 'W_O', `As ${p.hs.length} cabeças são coladas lado a lado e misturadas por W_O.`, `\\Delta = [O_1\\,|\\dots|\\,O_{${p.hs.length}}]\\,W_O${p.W.bo ? ' + b' : ''}`, O => O.mul(cat, 'cabeças coladas', [[arr(p.W.Wo), 'W_O', linhas(p.dlt, q), 'ajuste', '#F472B6']], { nomes: qn }));
    const s1 = AGsoma(linhas(p.X0, q), linhas(p.dlt, q)); cap('soma', 'Soma', 'conexão residual', 'O ajuste é somado ao vetor que entrou. Nada é apagado.', "X' = X + \\Delta", O => O.soma(linhas(p.X0, q), linhas(p.dlt, q), s1, ['X', 'ajuste', post ? 'soma' : "X'"], { nomes: qn }));
    if (post) cap('n1', 'Norma depois da soma', norma, 'Aqui a normalização vem depois da soma, como no artigo de 2017.', texN, O => O.vira(s1, linhas(p.fim, q), ['soma', norma], { nomes: qn, cor: '#C4B5FD' }));
    if (o.semMlp) return out;
    const x2 = o.antesMlp || (r.b.cruz ? r.cmid : r.mid);
    if (!post) cap('n2', 'Norma 2', norma, 'Mais uma normalização, antes da rede densa.', texN, O => O.vira(linhas(x2, q), linhas(r.n2, q), ["X'", norma], { nomes: qn, cor: '#C4B5FD' }));
    if (o.esp) { o.esp(cap, { q, qn, lin }); return out; }
    const W1 = arr(r.b.mlp.W1), W2 = arr(r.b.mlp.W2), at = NA[c.ativ];
    cap('w1', 'Rede densa abre', `${d} → ${c.dff}`, `Cada ${quem} é tratad${deEle(quem) ? 'o' : 'a'} sozinh${deEle(quem) ? 'o' : 'a'}: ${d} números viram ${c.dff}, um por neurônio.`, 'Z = XW_1 + b_1', O => O.mul(linhas(r.n2, q), 'entrada', [[corte(W1), 'W₁' + neur(c.dff), corte(linhas(r.z, q)), 'Z', '#A3E635']], { nomes: qn }));
    cap('ativ', at, 'a dobra', c.ativ === 'relu' ? 'ReLU: o que é negativo vira zero, o resto passa igual.' : 'GELU: o que é negativo quase some, o que é positivo passa.', c.ativ === 'relu' ? '\\operatorname{ReLU}(z) = \\max(0, z)' : '\\operatorname{GELU}(z) = z\\,\\Phi(z)', O => O.vira(corte(linhas(r.z, q)), corte(linhas(r.hid, q)), ['Z' + neur(c.dff), at], { nomes: qn, cor: '#A3E635' }));
    cap('w2', 'Rede densa fecha', `${c.dff} → ${d}`, `Os neurônios votam e o vetor volta a ter ${d} números.`, '\\Delta = HW_2 + b_2', O => O.mul(corte(linhas(r.hid, q)), 'H' + neur(c.dff), [[W2.slice(0, COLS), 'W₂', linhas(r.mlp, q), 'ajuste', '#A3E635']], { nomes: qn }));
    const s2 = AGsoma(linhas(x2, q), linhas(r.mlp, q)); cap('soma2', post ? 'Soma e norma' : 'Soma 2', 'fim do bloco', post ? 'Mais uma soma, e a normalização fecha o bloco. Na tela, a soma.' : 'Mais uma soma, e o bloco acabou.', post ? 'X_{saída} = \\operatorname{LN}(X + \\Delta)' : "X_{saída} = X' + \\Delta", O => O.soma(linhas(x2, q), linhas(r.mlp, q), s2, ['X', 'ajuste', 'soma'], { nomes: qn }));
    return out;
  };
  const AGsoma = (a, b) => a.map((r, i) => r.map((v, j) => v + b[i][j]));
  const catDe = hs => { const n = hs[0].O.r, c = hs[0].O.c, H = hs.length, o = new Float64Array(n * c * H); hs.forEach((h, k) => { for (let i = 0; i < n; i++) for (let t = 0; t < c; t++) o[i * c * H + k * c + t] = h.O.d[i * c + t]; }); return o; };
  W.mutil = { linhas, soma: AGsoma, corte, big, fmt, range };

  /* ================= peças das bancadas 2D ================= */
  const { el, vcol, mix } = W.svg, box = (...a) => K.box(...a), tx = (...a) => K.tx(...a);
  const U = (W.MB = {
    // imagem: clique num pixel (toca) ou num pedaço (pedaco)
    img(g, px, x, y, lado, o = {}) { if (px.foto) return U.foto(g, px, x, y, lado, o); const n = px.length, u = lado / n, k = o.corte, np = k ? n / k : 1; box(g, x - 3, y - 3, lado + 6, lado + 6, { fill: '#0B1124', stroke: o.borda || '#2A3560', rx: 8 });
      px.forEach((r, i) => r.forEach((v, j) => { const p = k ? (i / k | 0) * np + (j / k | 0) : 0, c = '#' + P.corPx(v).getHexString(), q = box(g, x + j * u + 0.6, y + i * u + 0.6, u - 1.2, u - 1.2, { fill: o.cor ? o.cor(p, c, i, j) : c, rx: Math.min(3, u / 5) }); if (o.toca) K.click(q, () => o.toca(i, j), `pixel ${i + 1}, ${j + 1}`); }));
      if (k) range(np + 1).forEach(i => { const s = i * k * u; el('path', { d: `M ${x + s} ${y} v ${lado} M ${x} ${y + s} h ${lado}`, stroke: '#070B16', 'stroke-width': 2.5 }, g); });
      if (o.pedaco) range(np * np).forEach(p => { const s = k * u, q = box(g, x + (p % np) * s, y + (p / np | 0) * s, s, s, { fill: 'transparent', stroke: o.sel === p ? '#FDE68A' : 'none', 'stroke-width': 3, rx: 4 }); K.click(q, () => o.pedaco(p), `pedaço ${p + 1}`); });
      return y + lado; },
    // bancada “Montar a cena”, do ViT e do Swin: a pessoa escolhe a figura, o lugar e o tamanho, e leva a figura com um clique
    montar(o) { const FC = window.TPC, S = () => W.mctx().S, rc = () => S().g.foto, poe = (r, m = {}) => W.muda(Object.assign({ g: FC.faz(r) }, m)), troca = m => { const r = rc(), b = r.obj[0] || { n: o.figs[S().k][0], s: 0.6, x: 0.2, y: 0.3 }, [w, h] = FC.medida(b.n, b.s), n = Object.assign({}, b, m); return FC.move(Object.assign({}, r, { obj: [n] }), b.x + w / 2, b.y + h / 2); };
      return { name: 'Montar a cena', q: 'Clique na imagem para levar a figura até lá. Ele ainda reconhece?', foot: o.foot, ctl(k) { K.choose(k, 'figura', o.figs.map((f, i) => [i, f[1]]), () => S().k, v => poe(troca({ n: o.figs[+v][0] }), { k: +v })); K.choose(k, 'lugar', FC.LUGARES.map((l, i) => [i, l.replace('espaco', 'espaço')]), () => FC.LUGARES.indexOf(rc().f), v => poe(Object.assign({}, rc(), { f: FC.LUGARES[v] }))); K.slider(k, { id: 'mts', label: 'tamanho', min: 25, max: 95, step: 5, get: () => Math.round(((rc().obj[0] || {}).s || 0.6) * 100), set: v => poe(troca({ s: v / 100 })), show: v => v + '%' }); K.btn(k, 'virar', () => poe(troca({ vira: !(rc().obj[0] || {}).vira }))); K.btn(k, 'só o lugar', () => poe(Object.assign({}, rc(), { obj: [] }))); K.btn(k, 'sortear', () => o.sorteia(S()), true); },
        draw(g) { const { r, S: s } = W.mctx(), n = K.narrow(), l = n ? 440 : 390, x = n ? 40 : 60, i = R.argmax(r.probs), tem = s.g.foto.obj.length; U.img(g, s.g, x, 24, l, { corte: o.corte, toca: (a, b) => poe(FC.move(tem ? rc() : troca({}), b, a)) }); const x2 = n ? 40 : 540, y2 = n ? l + 70 : 50; tx(g, tem ? `ele acha que é: ${o.figs[i][1]}` : 'sem figura nenhuma: ele chuta mesmo assim', x2, y2, { anchor: 'start', size: 18, weight: 800, fill: !tem ? '#FDE68A' : i === s.k ? '#4ADE80' : '#F87171' }); U.barras(g, o.figs.map((f, k) => [f[1], r.probs[k], o.cores[k]]), x2, y2 + 24, n ? 440 : 500, { rh: 48, plain: true, lw: 120 * K.F() }); } }; },
    // a foto inteira. toca(y, x) recebe o lugar do clique, de 0 a 1; tinge(p) devolve [cor, força] para o pedaço p; ordem[p] diz qual pedaço aparece na casa p
    foto(g, px, x, y, lado, o = {}) { const n = px.length, k = o.corte, np = k ? n / k : 1, s = lado / np, url = P.urlDe(px), im = (pai, a) => { const e = el('image', Object.assign({ preserveAspectRatio: 'none' }, a), pai); e.setAttribute('href', url); return e; }; box(g, x - 3, y - 3, lado + 6, lado + 6, { fill: '#0B1124', stroke: o.borda || '#2A3560', 'stroke-width': o.borda ? 3 : 1, rx: 6 });
      if (o.ordem) o.ordem.forEach((q, p) => im(el('svg', { x: x + (p % np) * s, y: y + (p / np | 0) * s, width: s, height: s, viewBox: `${q % np} ${q / np | 0} 1 1` }, g), { x: 0, y: 0, width: np, height: np })); else im(g, { x, y, width: lado, height: lado });
      if (o.tinge) range(np * np).forEach(p => { const t = o.tinge(p); if (t) box(g, x + (p % np) * s, y + (p / np | 0) * s, s, s, { fill: t[0], opacity: t[1], rx: 0 }); });
      if (k) range(np + 1).forEach(i => el('path', { d: `M ${x + i * s} ${y} v ${lado} M ${x} ${y + i * s} h ${lado}`, stroke: '#070B16', 'stroke-width': np > 4 ? 1.5 : 2.5 }, g));
      if (o.sel != null && k && !o.pedaco) box(g, x + (o.sel % np) * s, y + (o.sel / np | 0) * s, s, s, { fill: 'transparent', stroke: '#FDE68A', 'stroke-width': 3, rx: 2 });
      if (o.pedaco) range(np * np).forEach(p => { const q = box(g, x + (p % np) * s, y + (p / np | 0) * s, s, s, { fill: 'transparent', stroke: o.sel === p ? '#FDE68A' : 'none', 'stroke-width': 3, rx: 2 }); K.click(q, () => o.pedaco(p), `pedaço ${p + 1}`); });
      if (o.toca) range(64).forEach(p => K.click(box(g, x + (p % 8) * lado / 8, y + (p >> 3) * lado / 8, lado / 8, lado / 8, { fill: 'transparent', rx: 0 }), () => o.toca(((p >> 3) + 0.5) / 8, (p % 8 + 0.5) / 8), `linha ${(p >> 3) + 1}, coluna ${p % 8 + 1}`));
      return y + lado; },
    caixa(pai, [cx, cy, w, h], x, y, lado, cor, s, o = {}) { const g = el('g', { 'pointer-events': 'none' }, pai), X = x + (cx - w / 2) * lado, Y = y + (cy - h / 2) * lado; box(g, X, Y, w * lado, h * lado, { fill: 'none', stroke: cor, 'stroke-width': o.w || 3, 'stroke-dasharray': o.tr ? '7 5' : 'none', rx: 3 }); if (s) { const f = 12.5 * K.F(), L = s.length * f * 0.58 + 10, yy = Y < y + 22 ? Y + h * lado + 1 : Y - f - 7; box(g, Math.min(X, x + lado - L), yy, L, f + 6, { fill: cor, rx: 4 }); tx(g, s, Math.min(X, x + lado - L) + L / 2, yy + f / 2 + 4, { size: 12.5, weight: 700, fill: '#070B16' }); } },
    // mapa de calor com nomes: linha = quem olha
    calor(g, M, x, y, cs, o = {}) { const mx = o.max || Math.max(1e-9, ...M.flat().map(Math.abs)); M.forEach((r, i) => r.forEach((v, j) => { const q = box(g, x + j * cs, y + i * cs, cs - 1.5, cs - 1.5, { fill: o.div ? vcol(v, mx) : mix('#111833', o.cor || '#F472B6', Math.pow(Math.max(0, v) / mx, 0.7)), rx: Math.min(4, cs / 6), stroke: o.marca && o.marca(i, j) ? '#FDE68A' : 'none', 'stroke-width': 2.5 }); if (o.click) K.click(q, () => o.click(i, j), `${o.ln ? o.ln[i] : i + 1}, ${o.cn ? o.cn[j] : j + 1}: ${o.f ? o.f(v) : pct(v)}`); else if (o.f || o.ln) el('title', {}, q).textContent = `${o.ln ? o.ln[i] : ''} → ${o.cn ? o.cn[j] : ''}: ${o.f ? o.f(v) : pct(v)}`; if (o.num) tx(g, o.f ? o.f(v) : pct(v), x + (j + 0.5) * cs - 0.7, y + (i + 0.5) * cs, { size: Math.min(13, cs * 0.3 / K.F()), mono: true, fill: '#FFFFFF' }).setAttribute('pointer-events', 'none'); }));
      if (o.ln) o.ln.forEach((s, i) => tx(g, s, x - 7, y + (i + 0.5) * cs, { anchor: 'end', size: Math.min(13, cs * 0.6 / K.F()), mono: true, fill: o.sl === i ? '#FDE68A' : '#C9D3F5' })); if (o.cn) o.cn.forEach((s, j) => { const X = x + (j + 0.5) * cs, t = tx(g, s, X, y - 7, { anchor: 'start', size: Math.min(13, cs * 0.6 / K.F()), mono: true, fill: '#C9D3F5' }); if (s.length * 0.6 * Math.min(13 * K.F(), cs * 0.6) > cs - 3) t.setAttribute('transform', `rotate(${K.narrow() ? -90 : -55} ${X} ${y - 7})`); else t.setAttribute('text-anchor', 'middle'); }); return y + M.length * cs; },
    // fichas de palavras clicáveis; devolve o x do meio de cada uma e o y de baixo
    fichas(g, L, x, y, w, o = {}) { const F = K.F(), s = o.size || 15, X = []; let px = x, py = y, h = 38; L.forEach((t, i) => { const lw = Math.max(34, String(t).length * s * F * 0.61 + 20); if (px + lw > x + w && px > x) { px = x; py += h + (o.gy || 10); } const col = o.cor ? o.cor(i) : W.tokColor(i), b = K.tok(g, t, px + lw / 2, py, lw, { col, tcol: '#EAF0FF', fill: o.fundo ? o.fundo(i) : o.on && o.on(i) ? mix('#0D1430', col, 0.45) : '#0D1430', on: o.on && o.on(i), size: s, op: o.op ? o.op(i) : null }); if (o.click) K.click(b, () => o.click(i), o.dica ? o.dica(i) : String(t)); X.push([px + lw / 2, py, lw]); px += lw + 7; }); return { X, y: py + h }; },
    // lente: uma faixa de 100% por ponto do caminho, dividida entre as classes. L = [{ nome, probs }]
    lente(g, L, nomes, cores, x, y, w, o = {}) { const n = K.narrow(), rh = o.rh || 62, ty = n ? 9 : 11, alt = rh - (n ? 24 : 32); let px = x; nomes.forEach((s, i) => { box(g, px, y - 6, 12, 12, { fill: cores[i], rx: 3 }); tx(g, s, px + 18, y, { anchor: 'start', size: 13, fill: '#C9D3F5' }); px += 34 + s.length * 7.6 * K.F(); }); y += 18;
      L.forEach((e, k) => { const yy = y + k * rh, q = el('g', {}, g), fim = k === L.length - 1; if (W.historia.fresco && document.body.dataset.scene === 'story') { q.classList.add('sa'); q.style.animationDelay = k * 260 + 'ms'; } tx(q, fim ? e.nome + ': a resposta' : e.nome, x, yy + ty, { anchor: 'start', size: 13.5, weight: 700, fill: fim ? '#EAF0FF' : '#8A94B8' }); if (o.lado) tx(q, o.lado[k], x + w, yy + ty, { anchor: 'end', size: 13.5, mono: true, fill: '#C9D3F5' });
        let X = x; e.probs.forEach((p, i) => { el('title', {}, box(q, X, yy + ty * 2, Math.max(0.5, w * p - 2), alt, { fill: cores[i], rx: 4 })).textContent = `${e.nome}: ${nomes[i]} ${pct(p)}`; const s = pct(p); if (w * p > s.length * 9 * K.F() + 10) tx(q, s, X + w * p / 2 - 1, yy + ty * 2 + alt / 2, { size: 13.5, weight: 700, mono: true, fill: '#070B16' }); X += w * p; }); }); return y + L.length * rh; },
    barras: (g, L, x, y, w, o) => K.bars(g, L, x, y, w, o),
    // tabela "daqui × do artigo": linhas = [o quê, aqui, no artigo, igual?]
    tabela(ref, linhas, nota) {
      const PP = W.paper; return { folha: true, name: 'Do mini ao real', q: `O que este ${ref.nome} tem de igual e de diferente do publicado?`, foot: nota, refs: ref.refs, ctl() {}, draw(g) {
        const n = K.narrow(), S = K.SW(), bg = PP.sheet(g, 100), x0 = n ? 14 : 70, x1 = S - x0, rh = n ? 36 : 31, X = n ? [x0, 330, x1 - 22] : [x0, 640, 930], st = PP.st, ln = (y, w) => el('line', { x1: x0, x2: x1, y1: y, y2: y, stroke: PP.INK, 'stroke-width': w }, g), L = linhas(W.mctx().net);
        let y = PP.para(g, `Tabela 1: a miniatura deste site ao lado ${/^o /.test(ref.real) ? 'd' + ref.real : 'de ' + ref.real}.`, x0, 30, x1 - x0, { size: 14 }) + 4; ln(y, 2); y += rh / 2 + 3; ['aqui', ref.curto].forEach((s, i) => st(g, s, X[i + 1], y, { anchor: 'end', size: n ? 13 : 14.5, weight: 700 })); y += rh / 2 + 3; ln(y, 1);
        L.forEach((r, i) => { const yy = y + (i + 0.5) * rh; [r[0], r[1], r[2]].forEach((s, k) => st(g, String(s), X[k], yy, { anchor: k ? 'end' : 'start', size: n ? 12 : 14.5, weight: k === 1 ? 700 : 500 })); const mk = [['=', '#047857'], ['↕', '#1D4ED8'], ['≠', '#B91C1C']][r[3]]; st(g, mk[0], n ? x1 : X[2] + 40, yy, { anchor: n ? 'end' : 'middle', size: 16, weight: 700, fill: mk[1] }); }); y += L.length * rh + 8; ln(y, 2); y += 24;
        [['=', '#047857', 'igual'], ['↕', '#1D4ED8', 'só muda o tamanho'], ['≠', '#B91C1C', 'diferente']].forEach(([s, c, t], i) => { const xx = x0 + i * (n ? 150 : 200); st(g, s, xx + 6, y, { size: 16, weight: 700, fill: c }); st(g, t, xx + 22, y, { anchor: 'start', size: 13 }); }); bg.setAttribute('height', y + 22);
      } };
    },
    /* desenho no estilo do paper: cols = colunas de caixas, de baixo para cima. Caixa: { k, t: [linhas], c: cor } ou { soma: 1 }; blocos: { col, de, ate, n } cercam um trecho repetido.
       setas = [[colA, iA, colB, iB, texto?]] ligam caixas de colunas diferentes. pecas[k] = { en, pt, tex, s, vai } aparece ao lado quando a caixa é escolhida */
    figura(o) {
      const PP = W.paper, S = { sel: o.ini }, ordem = o.cols.flatMap(c => c.map(q => q.k)).filter(k => k && o.pecas[k]).filter((k, i, a) => a.indexOf(k) === i);
      return { folha: true, name: 'Figura do paper', q: o.q, foot: o.foot, refs: o.refs, ctl(c) { K.btn(c, 'ver esta parte no mapa', () => { const L = estacoes(parte('mapa')), i = L.findIndex(s => s.id === (o.pecas[S.sel] || {}).vai); W.abreSecao('mapa', { step: i + 1 }); }, true); }, play() { PP.step(S, ordem, 1900); },
        draw(g) {
          const n = K.narrow(), F = K.F(), bg = PP.sheet(g, 100), nc = o.cols.length, LG = 520, cw = LG / nc, bw = Math.min(196, cw - (nc > 1 ? 44 : 60)), H = q => (q.soma ? 18 : q.img ? 62 : 14 + 17 * F * q.t.length), gap = 16, extra = (i, j) => ((o.blocos || []).some(b => b.col === i && b.ate === j) ? 14 * F : 0), alt = (c, i) => c.reduce((s, q, j) => s + H(q) + gap + extra(i, j), -gap), Hm = Math.max(...o.cols.map(alt)), y0 = 44, pos = o.cols.map((c, i) => { let y = y0 + Hm; const cx = 10 + cw * (i + 0.5); return c.map((q, j) => { y -= H(q); const r = { x: cx, y, h: H(q), w: q.soma ? 18 : bw }; y -= gap + extra(i, j); return r; }); });
          (o.blocos || []).forEach(b => { const a = pos[b.col][b.de], z = pos[b.col][b.ate]; box(g, a.x - bw / 2 - 16, z.y - 9, bw + 32, a.y + a.h - z.y + 18, { fill: '#E6E9F2', stroke: PP.INK, 'stroke-width': 1.4, rx: 14 }); PP.st(g, b.n, a.x + bw / 2 + 12, z.y - 19, { anchor: 'end', size: 15, it: true }); });
          pos.forEach(c => c.forEach((p, i) => { if (i) PP.arrow(g, [[p.x, c[i - 1].y], [p.x, p.y + p.h + 1]]); }));
          o.cols.forEach((c, i) => c.forEach((q, j) => { if (!q.soma || q.de == null) return; const p = pos[i][j], a = pos[i][q.de], yb = a.y + a.h + gap / 2, xs = p.x - bw / 2 - 8; PP.arrow(g, [[p.x, yb], [xs, yb], [xs, p.y + 9], [p.x - 10, p.y + 9]], { col: '#C2410C', w: 1.8 }); }));
          (o.setas || []).forEach(([a, i, b, j, dx]) => { const p = pos[a][i], q = pos[b][j], s = b > a ? 1 : -1, xm = q.x - s * (bw / 2 + (dx || 22)); PP.arrow(g, [[p.x + s * p.w / 2, p.y + p.h / 2], [xm, p.y + p.h / 2], [xm, q.y + q.h / 2], [q.x - s * (q.w / 2 + 1), q.y + q.h / 2]], { col: '#1D4ED8', w: 2 }); });
          o.cols.forEach((c, i) => c.forEach((q, j) => { const p = pos[i][j]; if (q.soma) { el('circle', { cx: p.x, cy: p.y + 9, r: 9, fill: '#FFFFFF', stroke: PP.INK, 'stroke-width': 1.5 }, g); el('path', { d: `M ${p.x - 5} ${p.y + 9} h 10 M ${p.x} ${p.y + 4} v 10`, stroke: PP.INK, 'stroke-width': 1.5 }, g); return; } PP.node(g, S, q.k, q.t, p.x, p.y, bw, p.h, q.c, q.t.join(' ')); }));
          (o.topo || []).forEach((s, i) => PP.st(g, s, 10 + cw * (i + 0.5), pos[i][pos[i].length - 1].y - 16, { it: true, size: 14 })); (o.base || []).forEach((s, i) => PP.st(g, s, 10 + cw * (i + 0.5), y0 + Hm + 18, { it: true, size: 14 }));
          const cap = PP.para(g, o.legenda, 20, y0 + Hm + 48, n ? 480 : 500, { size: 13 }), Q = o.pecas[S.sel], x = n ? 20 : 566, w = n ? 480 : 506; let y = n ? cap + 24 : 34; if (n) el('line', { x1: x, x2: x + w, y1: cap, y2: cap, stroke: PP.RULE }, g);
          PP.st(g, Q.en, x, y, { anchor: 'start', size: n ? 20 : 23, weight: 700 }); PP.st(g, Q.pt, x, y + 28 * F, { anchor: 'start', size: 15, it: true, fill: PP.SOFT }); y += 58 * F; [].concat(Q.tex || []).forEach(s => { y = PP.formula(g, s, x, y, w) + 14; }); y = PP.para(g, Q.s, x, y + 16, w, { size: 15 });
          const fim = Math.max(cap, y) + 6; if (!n) el('line', { x1: 542, x2: 542, y1: 24, y2: fim - 20, stroke: PP.RULE }, g); bg.setAttribute('height', fim);
        } };
    },
  });
})();
