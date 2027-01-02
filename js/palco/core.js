/* Transformer 3D — núcleo: renderizador, câmera, primitivas 3D (setas, planos, barras, rótulos),
   LaTeX (MathJax), animações, seleção de objetos e gerenciador de cenas.
   Os números vêm sempre do motor (engine.js); a cena só desenha. */
(function () {
  'use strict';
  const E = window.TPE, M = window.TPM, L = window.TPL, T3 = window.THREE;
  const $ = s => document.querySelector(s);
  const W = (window.W = { E, M, L, AG: window.TPAG, T3, $, scenes: {}, S: { text: 'o gato bebeu', model: null, speed: 1, explain: true, tok: 2, layer: 0, head: 0 }, FLAGS: Object.assign({}, E.DEFAULT_FLAGS) });

  /* ---------- cores ---------- */
  W.COL = { text: '#94A3B8', param: '#A78BFA', act: '#60A5FA', x: '#E2E8F0', pos: '#FACC15', q: '#22D3EE', k: '#F59E0B', v: '#34D399', att: '#F472B6', res: '#FB923C', norm: '#C4B5FD', mlp: '#A3E635', logit: '#E879F9', prob: '#F472B6', neg: '#F87171', grad: '#F87171' };
  const POS = new T3.Color('#F97316'), NEG = new T3.Color('#3B82F6'), DARK = new T3.Color('#1A2340');
  W.DARK = DARK;
  W.valColor = (v, range) => { if (!Number.isFinite(v)) return new T3.Color('#3a0d16'); const t = Math.min(1, Math.abs(v) / (range || 1)); return DARK.clone().lerp(v >= 0 ? POS : NEG, 0.15 + 0.85 * Math.sqrt(t)); };
  W.fmt = (x, d = 2) => E.fmt(x, d).replace('.', ','); // número na tela: vírgula, como se escreve em português
  W.virgula = tex => tex.replace(/(\d),(?=\d)/g, '$1{,}'); // no LaTeX, a vírgula solta ganharia um espaço
  W.tokColor = i => ['#22D3EE', '#F59E0B', '#34D399', '#F472B6', '#A78BFA', '#FB923C', '#60A5FA', '#FACC15'][i % 8];

  /* ---------- movimento ---------- */
  // Quem pede menos movimento no sistema recebe o mesmo conteúdo sem voo de câmera nem objetos viajando: a cena já aparece no estado final.
  const calm = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  W.calm = () => !!(calm && calm.matches);

  // Troca de texto num painel: cada parte já chega legível, a 6 px do lugar, na ordem de leitura. O título não espera.
  // Clique novo cancela o que estava no meio e recomeça: nada entra em fila. Usa os tempos de tokens.css.
  W.chega = (...parts) => {
    const css = getComputedStyle(document.documentElement), ms = parseFloat(css.getPropertyValue('--m-passo')) || 240, easing = css.getPropertyValue('--ease-out').trim() || 'ease-out';
    parts.filter(e => e && !e.hidden && e.animate).forEach((e, i) => {
      e.getAnimations().forEach(a => { if (a.id === 'chega') a.cancel(); });
      const from = W.calm() ? { opacity: 0.35 } : { opacity: 0.35, transform: 'translateY(6px)' };
      e.animate([from, W.calm() ? { opacity: 1 } : { opacity: 1, transform: 'none' }], { id: 'chega', duration: ms, delay: i * 40, easing, fill: 'backwards' });
    });
  };

  /* ---------- cena ---------- */
  const canvas = $('#world');
  // sem WebGL (placa bloqueada, navegador antigo) as páginas 2D continuam funcionando; só o 3D avisa que não abriu
  let renderer;
  try { renderer = new T3.WebGLRenderer({ canvas, antialias: true }); } catch (e) {
    W.no3d = true; document.body.classList.add('no3d'); const nop = () => {};
    renderer = { setPixelRatio: nop, setSize: nop, render: nop, setScissorTest: nop, setViewport: nop, setScissor: nop };
  }
  W.renderer = renderer;
  if (renderer.debug) renderer.debug.checkShaderErrors = false; // perguntar à placa se cada shader deu certo faz o navegador parar e esperar por ela
  // o navegador pode tomar a placa de vídeo de volta (muitas abas, celular em segundo plano): avisa e se recupera sozinho
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); document.body.classList.add('gllost'); });
  canvas.addEventListener('webglcontextrestored', () => document.body.classList.remove('gllost'));
  // celular / tela de toque: menos pixels por quadro (o desenho fica um pouco menos nítido, mas bem mais leve)
  W.mobile = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches) || Math.min(screen.width || 9999, screen.height || 9999) < 700;
  renderer.setPixelRatio(Math.min(W.mobile ? 1.5 : 2, window.devicePixelRatio || 1));
  if (W.mobile) document.documentElement.classList.add('mobile');
  const scene = (W.scene = new T3.Scene());
  const BG = new T3.Color('#070B16');
  scene.background = BG; scene.fog = new T3.Fog(BG, 30, 120);
  const camera = (W.camera = new T3.PerspectiveCamera(46, 1, 0.1, 800));
  scene.add(new T3.HemisphereLight('#cfe3ff', '#0b1020', 1.1));
  const sun = new T3.DirectionalLight('#ffffff', 1.4); sun.position.set(-20, 40, 30); scene.add(sun);
  W.grid = new T3.GridHelper(900, 450, '#1E2A4A', '#121A33'); W.grid.position.y = -1.25; scene.add(W.grid);
  W.root = new T3.Group(); scene.add(W.root);
  { // céu estrelado discreto (só decoração de fundo)
    const n = 1400, pos = new Float32Array(n * 3), rng = E.mulberry32(42);
    for (let i = 0; i < n; i++) { const th = rng() * Math.PI * 2, ph = Math.acos(rng() * 0.9), r = 380 + rng() * 60; pos[i * 3] = r * Math.sin(ph) * Math.cos(th); pos[i * 3 + 1] = r * Math.cos(ph) - 20; pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th); }
    const geo = new T3.BufferGeometry(); geo.setAttribute('position', new T3.BufferAttribute(pos, 3));
    const stars = new T3.Points(geo, new T3.PointsMaterial({ color: '#8EA2D8', size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0.55, fog: false }));
    scene.add(stars); W.frameHooks = W.frameHooks || new Set(); W.stars = stars;
  }
  // janela 3D secundária (espaço vetorial em miniatura), desenhada no mesmo canvas com scissor
  const IN = (W.inset = { scene: new T3.Scene(), camera: new T3.PerspectiveCamera(42, 1, 0.1, 200), group: new T3.Group(), active: false, yaw: 0.7, r: 9 });
  IN.scene.background = new T3.Color('#0A1024'); IN.scene.add(new T3.HemisphereLight('#cfe3ff', '#0b1020', 1.2)); const s2 = new T3.DirectionalLight('#fff', 1.2); s2.position.set(-5, 10, 8); IN.scene.add(s2); IN.scene.add(IN.group);
  const ig = new T3.GridHelper(12, 12, '#26335C', '#18213F'); ig.position.y = -4; IN.scene.add(ig);
  // Em tela em pé (celular), o campo de visão vertical aumenta para que a largura vista continue parecida com a de uma tela deitada;
  // assim os enquadramentos pensados para o computador continuam cabendo.
  function resize() { renderer.setSize(innerWidth, innerHeight, false); const a = innerWidth / innerHeight; camera.aspect = a;
    camera.fov = a >= 1 ? 46 : Math.min(76, 2 * Math.atan(Math.tan(23 * Math.PI / 180) / Math.max(0.45, a)) * 180 / Math.PI); camera.updateProjectionMatrix();
    document.body.classList.toggle('portrait', a < 1); W.narrowPortrait = innerWidth <= 640 && a < 1; W.celular = W.narrowPortrait || (innerHeight <= 500 && a > 1); } // celular: em pé ou deitado
  addEventListener('resize', resize); resize();

  /* ---------- câmera orbital ---------- */
  const C = (W.C = { t: new T3.Vector3(0, 2, 0), r: 18, th: -0.8, ph: 1.1 });
  function applyCam() {
    const sp = Math.sin(C.ph);
    camera.position.set(C.t.x + C.r * sp * Math.sin(C.th), C.t.y + C.r * Math.cos(C.ph), C.t.z + C.r * sp * Math.cos(C.th));
    camera.lookAt(C.t); scene.fog.near = C.r + 45; scene.fog.far = C.r + 190; // névoa a uma distância fixa além do alvo: aproximar não escurece mais as bordas
    const flat = W.isFlat(); W.grid.visible = !flat && W.gridWanted !== false; if (W.stars) W.stars.visible = !flat;
    if (flat) { const h = C.r * 0.5, a = innerWidth / innerHeight; Object.assign(ortho, { left: -h * a, right: h * a, top: h, bottom: -h }); ortho.position.set(C.t.x, C.t.y, C.t.z + 300); ortho.lookAt(C.t); ortho.updateProjectionMatrix(); scene.fog.near = 1e4; scene.fog.far = 2e4; }
  }
  // modo 2D: câmera ortográfica de frente, sem perspectiva, nas cenas que fazem sentido de frente
  const ortho = (W.ortho = new T3.OrthographicCamera(-10, 10, 10, -10, 0.1, 1200));
  W.isFlat = () => !!(W.cur && W.cur.kind === 'dive' && (W.cur.flat || (W.S.flat && !W.cur.no2d)));
  W.activeCam = () => (W.isFlat() ? ortho : camera);
  let flight = null;
  // W.C.touched: a pessoa mexeu na câmera depois do último voo; nesse caso ninguém reenquadra sozinho
  W.fly = (to, dur = 1300) => {
    C.touched = C.look = false; C.goal = to; vel.set(0, 0, 0); // o resto do impulso do teclado não pode cancelar o voo
    const from = { t: C.t.clone(), r: C.r, th: C.th, ph: C.ph }, t0 = performance.now();
    let dth = to.th - from.th; while (dth > Math.PI) dth -= 2 * Math.PI; while (dth < -Math.PI) dth += 2 * Math.PI;
    // duração e curva fixadas na partida: mudar a velocidade no meio do voo não faz a câmera pular. Se ela já vinha em movimento, só desacelera (não freia e arranca de novo).
    const ms = W.calm() ? 1 : dur / W.S.speed, moving = !!flight;
    // viagem longa: a câmera recua no meio, mostra de onde sai e aonde chega, e só então aproxima. O alvo chega um pouco antes da distância, para o olho já ter onde pousar.
    const longe = W.isFlat() ? 0 : from.t.distanceTo(to.t), arco = Math.min(longe * 0.3, Math.max(from.r, to.r) * 0.55), curva = k => (moving ? 1 - Math.pow(1 - k, 3) : k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
    flight = now => { const u = Math.max(0, Math.min(1, (now - t0) / ms)), k = curva(Math.min(1, u * 1.1)), kr = curva(u);
      C.t.lerpVectors(from.t, to.t, k); C.r = from.r + (to.r - from.r) * kr + arco * Math.pow(Math.sin(Math.PI * kr), 2); C.th = from.th + dth * kr; C.ph = from.ph + (to.ph - from.ph) * kr; if (u >= 1) flight = null; };
  };
  W.view = (t, r, th = -0.5, ph = 1.15) => ({ t: new T3.Vector3(...t), r, th, ph });
  // Mouse e toque. Um dedo (ou o mouse) gira no 3D e move no 2D; dois dedos fazem pinça (zoom) e deslocam a vista.
  let drag = null, solto = null; // solto: ao largar no meio do gesto, a cena ainda gira um pouco e para sozinha
  const pts = new Map(); let pinch = null;
  const rectOf = () => { const r = canvas.getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width || innerWidth, h: r.height || innerHeight }; };
  // zoom com o ponto (cx, cy) da tela parado; f < 1 aproxima
  function zoomAt(cx, cy, f) {
    flight = null; C.touched = true; const R = rectOf();
    if (W.isFlat()) { // 2D: o ponto sob o ponteiro fica parado enquanto o zoom muda
      const nx = ((cx - R.l) / R.w) * 2 - 1, ny = -((cy - R.t) / R.h) * 2 + 1, a = R.w / R.h, nr = Math.max(1.5, Math.min(300, C.r * f));
      if (Number.isFinite(nx + ny)) { C.t.x += nx * (C.r - nr) * 0.5 * a; C.t.y += ny * (C.r - nr) * 0.5; } C.r = nr; return;
    }
    const ndc = new T3.Vector2(Math.max(-1, Math.min(1, ((cx - R.l) / R.w) * 2 - 1)), Math.max(-1, Math.min(1, -((cy - R.t) / R.h) * 2 + 1)));
    const ray = new T3.Raycaster(); ray.setFromCamera(ndc, camera);
    const P = camera.position.clone().addScaledVector(ray.ray.direction, C.r), nr = Math.max(4, Math.min(300, C.r * f));
    if (f < 1 && C.r <= 4.01) { const fwd = new T3.Vector3().subVectors(C.t, camera.position).normalize(); C.t.addScaledVector(fwd, 4 * (1 - f) * 2.5); return; }
    const k = nr / C.r; if (Number.isFinite(P.x + P.y + P.z)) C.t.lerp(P, 1 - k); C.r = nr;
  }
  // desloca a vista acompanhando o dedo/ponteiro (dx, dy em pixels)
  function panBy(dx, dy) {
    C.touched = true;
    if (W.isFlat()) { const k = C.r / rectOf().h; C.t.x -= dx * k; C.t.y += dy * k; return; }
    const k = C.r * 0.0016, right = new T3.Vector3().subVectors(camera.position, C.t).cross(camera.up).normalize(); C.t.addScaledVector(right, dx * k); C.t.y += dy * k;
  }
  // Anda pela cena: para a frente na direção em que se olha, e para os lados. A câmera e o alvo andam juntos, então nada trava no alvo.
  // Olhando para baixo, descer termina na altura dos olhos: dali em diante anda rente ao chão, sem furá-lo. Perto do chão o passo é menor.
  const EYE = 2;
  function walkBy(ahead, side) {
    applyCam(); const floor = W.grid.visible, y = camera.position.y, reach = floor ? Math.min(C.r, Math.max(18, y * 1.4)) : C.r, k = Math.max(6, Math.min(40, reach * 0.55)) * 0.003;
    const fwd = new T3.Vector3().subVectors(C.t, camera.position).normalize(), move = fwd.clone().multiplyScalar(ahead * k);
    if (floor && move.y < 0 && y + move.y < EYE) { const len = move.length(), dy = Math.min(0, EYE - y), h = Math.sqrt(len * len - dy * dy) * Math.sign(ahead); move.set(-Math.sin(C.th) * h, dy, -Math.cos(C.th) * h); }
    C.t.add(move).addScaledVector(fwd.cross(camera.up).normalize(), side * k); C.touched = C.look = true; applyCam();
  }
  // Gira. Depois de andar (C.look), quem gira é o olhar, com a câmera parada no lugar; antes disso, ela dá a volta no alvo.
  function turnBy(dx, dy) {
    applyCam(); const eye = camera.position.clone(); C.touched = true; C.th -= dx * 0.005; C.ph = Math.max(0.12, Math.min(1.55, C.ph - dy * 0.005));
    if (C.look) { applyCam(); C.t.add(eye.sub(camera.position)); }
  }
  const two = () => { const [a, b] = [...pts.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  canvas.addEventListener('pointerdown', e => {
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* ok */ } flight = solto = null;
    if (pts.size === 1) drag = { x: e.clientX, y: e.clientY, b: e.button, moved: 0, touch: e.pointerType === 'touch' };
    else if (pts.size === 2) { pinch = two(); if (drag) drag.moved = 999; $('#tip').hidden = true; }
  });
  canvas.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (p) { p.x = e.clientX; p.y = e.clientY; }
    if (pinch && pts.size >= 2) { const n = two(); zoomAt(n.x, n.y, pinch.d / n.d); panBy(n.x - pinch.x, n.y - pinch.y); pinch = n; return; }
    if (drag && p) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
      if (drag.touch && drag.moved < 8) return; // um toque com o dedo tremendo ainda conta como clique
      if (W.isFlat() || drag.b === 2) panBy(dx, dy);
      else { turnBy(dx, dy); const ms = Math.max(4, e.timeStamp - (drag.t || e.timeStamp - 16)); drag.vx = 0.6 * (drag.vx || 0) + 0.4 * dx / ms; drag.vy = 0.6 * (drag.vy || 0) + 0.4 * dy / ms; drag.t = e.timeStamp; drag.ms = Math.min(300, ms); drag.gira = true; }
    } else if (!drag && e.pointerType !== 'touch') hover(e);
  });
  const lift = e => {
    const had = pts.has(e.pointerId); pts.delete(e.pointerId);
    if (pts.size === 1) { pinch = null; const [q] = [...pts.values()]; if (drag) { drag.x = q.x; drag.y = q.y; } return; }
    if (pts.size === 0) { pinch = null; if (had && e.type === 'pointerup' && drag && drag.moved < (drag.touch ? 12 : 5)) click(e); else if (had && e.type === 'pointerup' && drag && drag.gira && !W.calm() && e.timeStamp - drag.t < Math.max(80, drag.ms * 1.2)) solto = { x: clamp(drag.vx, 1.6), y: clamp(drag.vy, 1.6) }; drag = null; }
  };
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  // roda do mouse: aproxima na direção do ponteiro; perto do limite, continua andando para a frente em vez de travar.
  // touchpad: dois dedos andam pela cena (para cima = frente, para a direita = direita, na rolagem natural); no 2D, que não tem frente, movem a vista. A pinça aproxima e afasta. (Um dedo arrastando gira: é o mesmo caminho do mouse.)
  const kindOf = TPL.wheelKind(), clamp = (v, m) => Math.max(-m, Math.min(m, v));
  canvas.addEventListener('wheel', e => {
    e.preventDefault(); const kind = kindOf(e, e.timeStamp);
    if (kind === 'pad') { flight = null; $('#tip').hidden = true; if (W.isFlat()) panBy(-e.deltaX, -e.deltaY); else walkBy(e.deltaY, -e.deltaX); }
    else if (kind === 'pinch') zoomAt(e.clientX, e.clientY, Math.exp(clamp(e.deltaY, 25) * 0.01));
    else zoomAt(e.clientX, e.clientY, Math.pow(1.0015, clamp(e.deltaY, 400)));
  }, { passive: false });
  // Safari no Mac: a pinça do touchpad vem em eventos próprios. No iPhone eles também existem, mas lá quem manda são os dedos na tela (pts).
  let gs = 1;
  canvas.addEventListener('gesturestart', e => { e.preventDefault(); gs = e.scale || 1; });
  canvas.addEventListener('gesturechange', e => { e.preventDefault(); if (!pts.size && e.scale > 0) { zoomAt(e.clientX, e.clientY, gs / e.scale); gs = e.scale; } });
  const keys = new Set(), MOVE = new Set(['w', 'a', 's', 'd', 'q', 'e', 'r', 'arrowup', 'arrowdown', 'shift']), vel = new T3.Vector3();
  const flying = () => /^(map|dive)$/.test(document.body.dataset.scene) && !W.isFlat(); // no 3D dá para subir e descer; no 2D e nas páginas, Espaço continua tocando os passos
  let tabbed = false; addEventListener('pointerdown', () => { tabbed = false; }, true); // o foco atual veio do Tab ou de um clique?
  addEventListener('keydown', e => {
    if (e.key === 'Tab') { tabbed = true; keys.clear(); return; } // Shift + Tab navega pelos botões, não desce
    if (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) { keys.clear(); return; }
    // quem navega com Tab espera que Espaço e Enter acionem o botão em foco, não o atalho da cena. Depois de um clique, o Espaço é da cena.
    const act = document.activeElement, k = e.key.toLowerCase(); if ((k === ' ' || k === 'enter') && tabbed && act && act.matches('button,a,summary,[role=button],[role=tab]')) return;
    if (k === '+') { keys.delete('shift'); vel.set(0, 0, 0); } // em muitos teclados o + precisa do Shift: aqui ele é zoom, não descida
    if (k === 'f') toggleFull(); else if (k === 'i') W.toggleExplain();
    else if (k === ' ' && flying()) { keys.add(k); e.preventDefault(); }
    else if (k === 'p') { if (!e.repeat && W.cur && W.cur.key) W.cur.key({ key: ' ' }); }
    else if (W.cur && W.cur.key && W.cur.key(e)) e.preventDefault();
    else if (MOVE.has(k)) { keys.add(k); if (k.startsWith('arrow')) e.preventDefault(); }
  });
  addEventListener('keyup', e => { const k = e.key.toLowerCase(); if (k === ' ' && keys.has(k)) e.preventDefault(); keys.delete(k); }); // sem isto, soltar o Espaço clicaria no último botão usado (Firefox)
  addEventListener('blur', () => keys.clear());
  // voo livre: W/↑ para a frente (na direção em que se olha), S/↓ para trás, A/D para os lados, Espaço (ou E) sobe, Shift (ou Q) desce, R corre.
  // A velocidade sobe e desce suavemente e não depende do zoom, então dá para atravessar a cena inteira só com o teclado.
  const LOW = 0; // descer para aqui, logo acima da grade
  const PASSO = 1.35, CORRE = 2.2; // velocidade do teclado: o Thiago pediu um pouco mais; correr multiplica o passo
  function walk(dt) {
    const flat = document.body.dataset.scene === 'dive' && W.isFlat(), on = flying(), run = keys.has('r');
    const want = new T3.Vector3();
    if (flat && keys.size) { // 2D: W A S D / ↑ ↓ andam pelo plano, E aproxima, Q afasta
      if (keys.has('w') || keys.has('arrowup')) want.y += 1; if (keys.has('s') || keys.has('arrowdown')) want.y -= 1;
      if (keys.has('d')) want.x += 1; if (keys.has('a')) want.x -= 1;
      if (want.lengthSq() > 0) want.normalize().multiplyScalar(C.r * 0.75 * PASSO * (run || keys.has('shift') ? 1.85 : 1));
      const z = (keys.has('q') ? 1 : 0) - (keys.has('e') ? 1 : 0); if (z) { C.r = Math.max(1.5, Math.min(300, C.r * Math.exp(z * dt * 1.4 * (run || keys.has('shift') ? 2 : 1)))); flight = null; C.touched = true; }
    }
    if (on && keys.size) {
      const fwd = new T3.Vector3().subVectors(C.t, camera.position).normalize(), flatF = fwd.clone(); flatF.y = 0; flatF.normalize();
      const right = new T3.Vector3().crossVectors(flatF, camera.up).normalize();
      if (keys.has('w') || keys.has('arrowup')) want.add(fwd); if (keys.has('s') || keys.has('arrowdown')) want.sub(fwd);
      if (keys.has('d')) want.add(right); if (keys.has('a')) want.sub(right);
      want.y += (keys.has(' ') || keys.has('e') ? 1 : 0) - (keys.has('shift') || keys.has('q') ? 1 : 0);
      if (want.lengthSq() > 0) want.normalize().multiplyScalar(Math.max(6, Math.min(40, C.r * 0.55)) * PASSO * (run ? CORRE : 1));
    }
    vel.lerp(want, Math.min(1, dt * (want.lengthSq() ? 6 : 9)));
    if (vel.lengthSq() < 1e-4) { vel.set(0, 0, 0); return; }
    const step = vel.clone().multiplyScalar(dt), y = camera.position.y;
    if (on && W.grid.visible && step.y < 0) step.y = Math.max(step.y, Math.min(0, LOW - y)); // o chão segura a descida; andar para os lados continua
    C.t.add(step); flight = null; C.touched = true; if (on) C.look = true; // depois de andar, arrastar muda o olhar com a câmera no lugar
  }
  function toggleFull() { if (document.fullscreenElement) document.exitFullscreen(); else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); }
  W.toggleFull = toggleFull;

  // botão de tocar/pausar: o desenho e o nome lido pelo leitor de tela mudam juntos
  W.playIcon = (b, on, name = 'Tocar os passos') => { if (!b) return; b.textContent = on ? '❚❚' : '▶'; b.setAttribute('aria-label', on ? 'Pausar' : name); };
  // desenho SVG clicável que também funciona pelo teclado. Depois de redesenhar, o foco volta para a mesma peça.
  let pressed = null;
  W.press = (g, name, f) => {
    g.setAttribute('role', 'button'); g.setAttribute('tabindex', '0'); g.setAttribute('aria-label', name); g.dataset.press = name; g.style.cursor = 'pointer';
    g.addEventListener('click', f);
    g.addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); e.stopPropagation(); pressed = name; f(e); W.refocus(); });
    return g;
  };
  W.refocus = () => { if (!pressed || document.activeElement !== document.body) return; const g = [...document.querySelectorAll('[data-press]')].find(x => x.dataset.press === pressed); if (g) g.focus(); };

  /* ---------- primitivas ---------- */
  // Canvas que vira textura. Fica na memória do computador, não na da placa: enviar um que mora na placa obriga o navegador a trazê-lo de volta antes, e a tela para.
  W.papel = () => { const cv = document.createElement('canvas'); return { cv, g: cv.getContext('2d', { willReadFrequently: true }) }; };
  // Escreve um texto num canvas com o índice de W_Q, b_O… no lugar de índice. Devolve a largura; com x = null só mede. `fonte(px)` dá a fonte num tamanho
  W.escreve = (g, text, x, y, fs, fonte) => { let u = 0; W.L.indices(text).forEach(([s, baixo]) => { g.font = fonte(baixo ? fs * 0.66 : fs); if (x != null) g.fillText(s, x + u, y + (baixo ? fs * 0.24 : 0)); u += g.measureText(s).width; }); return u; };
  // o.img: um canvas pequeno desenhado antes do texto (o pedaço da imagem a que o nome se refere); a altura do rótulo cresce com ele
  W.label = (text, o = {}) => {
    const fs = 64, pad = 18, alto = fs + pad * 2, ki = o.img ? o.imgk || 1.5 : 1, foto = o.img ? alto * ki : 0, { cv, g: ctx } = W.papel();
    const font = q => `${o.weight || 600} ${q}px ${o.mono ? '"JetBrains Mono",monospace' : 'Inter,system-ui,sans-serif'}`;
    const w = Math.ceil(W.escreve(ctx, text, null, 0, fs, font)) + pad * 2 + foto; cv.width = w; cv.height = alto * ki;
    if (o.bg) { ctx.fillStyle = o.bg; ctx.beginPath(); ctx.roundRect(0, 0, w, cv.height, 22); ctx.fill(); }
    if (o.img) { const m = 6; ctx.save(); ctx.beginPath(); ctx.roundRect(m, m, foto - m * 2, foto - m * 2, 16); ctx.save(); ctx.clip(); ctx.drawImage(o.img, m, m, foto - m * 2, foto - m * 2); ctx.restore(); ctx.lineWidth = 6; ctx.strokeStyle = o.color || '#EAF0FF'; ctx.stroke(); ctx.restore(); }
    ctx.fillStyle = o.color || '#EAF0FF'; ctx.textBaseline = 'middle'; W.escreve(ctx, text, foto + pad, cv.height / 2 + 2, fs, font);
    const tex = new T3.CanvasTexture(cv); tex.colorSpace = T3.SRGBColorSpace; tex.anisotropy = 4;
    const sp = new T3.Sprite(new T3.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: o.depthTest !== false, fog: o.fog !== false }));
    const h = (o.size || 0.5) * ki; sp.scale.set(h * w / cv.height, h, 1); sp.renderOrder = 5; sp.userData.text = text; if (o.img) { sp.userData.cheio = true; if (o.naFoto) sp.center.x = foto / 2 / w; } // naFoto: quem fica sobre o ponto é a miniatura, e o nome sai para o lado
    if (o.at) sp.position.set(...o.at);
    return sp;
  };
  const SHAFT = new T3.CylinderGeometry(1, 1, 1, 14), HEAD = new T3.ConeGeometry(1, 1, 18), UP = new T3.Vector3(0, 1, 0);
  W.arrow = (a, b, color, o = {}) => {
    const g = new T3.Group(), mat = new T3.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: o.glow ?? 0.35, roughness: 0.35, transparent: true, opacity: o.op ?? 1 });
    const sh = new T3.Mesh(SHAFT, mat), hd = new T3.Mesh(HEAD, mat); g.add(sh, hd);
    let lab = null; if (o.label) { lab = W.label(o.label, { size: o.lsize || 0.42, color: o.lcol || color, mono: true }); g.add(lab); }
    const r = o.r || 0.045;
    g.userData.set = (A, B) => {
      A = new T3.Vector3(...A); B = new T3.Vector3(...B); const d = B.clone().sub(A), len = d.length(); g.visible = len > 1e-4; if (!g.visible) return;
      const dir = d.clone().normalize(), hl = Math.min(o.head || 0.34, len * 0.4), hr = r * 3, q = new T3.Quaternion().setFromUnitVectors(UP, dir);
      sh.position.copy(A).addScaledVector(dir, (len - hl) / 2); sh.scale.set(r, Math.max(1e-3, len - hl), r); sh.quaternion.copy(q);
      hd.position.copy(A).addScaledVector(dir, len - hl / 2); hd.scale.set(hr, hl, hr); hd.quaternion.copy(q);
      if (lab && o.lmid) { const n = new T3.Vector3(-dir.y, dir.x, 0).normalize(); if (n.y < 0) n.negate(); lab.position.copy(A).add(B).multiplyScalar(0.5).addScaledVector(n, 0.3 + 0.55 * Math.abs(n.x)); lab.material.depthTest = false; lab.renderOrder = 5; } // ao lado do meio da seta: não disputa a ponta com outro rótulo
      else if (lab && o.foge) { // o.foge: de onde chega outra seta na mesma ponta; o nome fica do lado livre
        const u = B.clone().sub(new T3.Vector3(...o.foge)), t = u.length() > 1e-4 ? dir.clone().add(u.normalize()) : dir.clone(); t.z = 0; if (t.length() < 0.7) t.set(Math.abs(dir.y) > 0.5 ? 1 : -dir.y, Math.abs(dir.y) > 0.5 ? 0 : 1, 0); t.normalize(); lab.position.copy(B).addScaledVector(t, 0.34); lab.position.x += t.x * lab.scale.x / 2;
      } else if (lab) lab.position.copy(B).addScaledVector(dir, 0.35).add(new T3.Vector3(0, dir.y < -0.5 ? -0.2 : 0.25, 0));
    };
    g.userData.set(a, b); g.userData.mat = mat; if (o.tip || o.onClick) { sh.userData.tip = hd.userData.tip = o.tip; if (o.onClick) sh.userData.onClick = hd.userData.onClick = o.onClick; W.pickables.push(sh, hd); }
    return g;
  };
  W.sphere = (p, r, color, o = {}) => { const m = new T3.Mesh(new T3.SphereGeometry(r, 20, 14), new T3.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: o.glow ?? 0.3, roughness: 0.4, transparent: true, opacity: o.op ?? 1 })); m.position.set(...p); if (o.tip) { m.userData.tip = o.tip; W.pickables.push(m); } if (o.onClick) { m.userData.onClick = o.onClick; W.pickables.push(m); } return m; };
  // muitos pontinhos numa peça só (o vocabulário inteiro ao fundo). `set(p => [x, y, z])` recebe o índice de cada ponto
  W.cloud = (n, colorOf, size = 0.16, op = 0.75) => { const geo = new T3.BufferGeometry(), P = new Float32Array(n * 3), C = new Float32Array(n * 3), c = new T3.Color(); for (let i = 0; i < n; i++) { c.set(colorOf(i)); C.set([c.r, c.g, c.b], i * 3); }
    geo.setAttribute('position', new T3.BufferAttribute(P, 3)); geo.setAttribute('color', new T3.BufferAttribute(C, 3)); const m = new T3.Points(geo, new T3.PointsMaterial({ size, map: bolinha(), vertexColors: true, transparent: true, opacity: op, alphaTest: 0.3, depthWrite: false })); m.frustumCulled = false; m.userData.nofit = true;
    m.set = at => { for (let i = 0; i < n; i++) P.set(at(i), i * 3); geo.attributes.position.needsUpdate = true; return m; }; return m; };
  const bolinha = () => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.beginPath(); x.arc(16, 16, 15, 0, 7); x.fill(); return new T3.CanvasTexture(c); };
  W.line = (pts, color, o = {}) => { const geo = new T3.BufferGeometry().setFromPoints(pts.map(p => new T3.Vector3(...p))); const mat = o.dash ? new T3.LineDashedMaterial({ color, dashSize: o.dash, gapSize: o.dash * 0.7, transparent: true, opacity: o.op ?? 0.9 }) : new T3.LineBasicMaterial({ color, transparent: true, opacity: o.op ?? 0.9 }); const l = new T3.Line(geo, mat); if (o.dash) l.computeLineDistances(); return l; };
  // muitas ligações retas numa peça só: [[de, até, cor, opacidade]]. Uma linha por ligação seriam centenas de desenhos por quadro
  W.feixe = L => { const P = new Float32Array(L.length * 6), K = new Float32Array(L.length * 8), c = new T3.Color(); L.forEach(([a, b, cor, op], i) => { P.set([...a, ...b], i * 6); c.set(cor); K.set([c.r, c.g, c.b, op, c.r, c.g, c.b, op], i * 8); });
    const geo = new T3.BufferGeometry(); geo.setAttribute('position', new T3.BufferAttribute(P, 3)); geo.setAttribute('color', new T3.BufferAttribute(K, 4)); return new T3.LineSegments(geo, new T3.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })); };
  W.box = (p, s, color, o = {}) => { const mat = W.chanfro(new T3.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: o.glow ?? 0.25, roughness: 0.42, transparent: true, opacity: o.op ?? 1 })); const m = new T3.Mesh(BOXG, mat); m.position.set(...p); m.scale.set(...s); if (o.tip) { m.userData.tip = o.tip; W.pickables.push(m); } if (o.onClick) { m.userData.onClick = o.onClick; W.pickables.push(m); } return m; };
  const BOXG = new T3.BoxGeometry(1, 1, 1);
  W.bar = (x, z, h, color, o = {}) => { const hh = Math.max(0.02, Math.abs(h)), base = o.base || 0; return W.box([x, base + (h >= 0 ? hh / 2 : -hh / 2), z], [o.w || 0.5, hh, o.d || 0.5], color, o); };
  // plano com grade (orientação: 'xy' vertical, 'xz' horizontal)
  W.plane = (size, color, o = {}) => {
    const g = new T3.Group(), pl = new T3.Mesh(new T3.PlaneGeometry(size, size), new T3.MeshBasicMaterial({ color, transparent: true, opacity: o.op ?? 0.07, side: T3.DoubleSide, depthWrite: false }));
    const gr = new T3.GridHelper(size, o.div || 8, color, color); gr.material.transparent = true; gr.material.opacity = 0.22; gr.rotation.x = Math.PI / 2;
    g.add(pl, gr);
    [[-size / 2, 0, size / 2, 0], [0, -size / 2, 0, size / 2]].forEach(([a, b, c, d]) => g.add(W.line([[a, b, 0.001], [c, d, 0.001]], color, { op: 0.6 })));
    const fr = new T3.LineSegments(new T3.EdgesGeometry(new T3.PlaneGeometry(size, size)), new T3.LineBasicMaterial({ color, transparent: true, opacity: 0.5 })); g.add(fr);
    if (o.orient === 'xz') g.rotation.x = -Math.PI / 2;
    return g;
  };
  W.maxAbs = Mx => Math.max(1e-9, ...Mx.flat(Infinity).filter(Number.isFinite).map(Math.abs));

  /* ---------- animação ---------- */
  // As animações das cenas seguem um relógio próprio, que a pessoa pode parar, acelerar e arrastar (linha do tempo, em dives.js).
  // `avanca` anda evento por evento, na ordem certa: pular para o meio dá o mesmo quadro que esperar até lá.
  const anims = [], tempo = (W.tempo = { t: 0, pausado: false, livre: false }); // livre: com movimento reduzido, a cena é montada inteira e a linha do tempo a leva direto ao fim
  W.anim = (dur, step, done, delay = 0) => { const ja = W.calm() && !tempo.livre, a = { t0: tempo.t + (ja ? 0 : delay), dur: ja ? 1 : Math.max(1, dur), step, done }; step(0); anims.push(a); return a; };
  W.clearAnims = () => { anims.splice(0).forEach(a => { a.step(1); a.done && a.done(); }); tempo.pausado = false; };
  tempo.fim = () => anims.reduce((m, a) => Math.max(m, a.t0 + a.dur), tempo.t);
  tempo.avanca = ate => {
    for (let voltas = 0; voltas < 20000; voltas++) {
      let k = -1, fim = Infinity; anims.forEach((a, i) => { const f = a.t0 + a.dur; if (f <= ate && f < fim) { fim = f; k = i; } }); if (k < 0) break;
      const a = anims[k]; anims.splice(k, 1); tempo.t = Math.max(tempo.t, fim); a.step(1); a.done && a.done();
    }
    tempo.t = Math.max(tempo.t, ate); anims.slice().forEach(a => { if (tempo.t >= a.t0) a.step(Math.min(1, (tempo.t - a.t0) / a.dur)); });
  };
  const ease = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  W.ease = ease;
  W.frameHooks = W.frameHooks || new Set();

  /* ---------- seleção ---------- */
  W.pickables = [];
  const ray = new T3.Raycaster(), ptr = new T3.Vector2(); ray.layers.enableAll(); // no mapa do GPT os cubos de longe são desenhados juntos (map.js), mas continuam clicáveis um a um
  function pick(e) {
    ptr.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ptr, W.activeCam());
    const objs = W.pickables.filter(o => o.visible && o.parent && (!o.material || o.material.opacity > 0.15) && isShown(o));
    const L = ray.intersectObjects(objs, false); return L.find(h => h.object.material && h.object.material.depthTest === false && h.object.userData.onClick) || L[0] || null; // o botão desenhado por cima de tudo também recebe o clique primeiro, mesmo com outra peça na frente dele
  }
  function isShown(o) { while (o) { if (!o.visible) return false; o = o.parent; } return true; }
  let hovered = null;
  function hover(e) {
    const hit = pick(e), o = hit && hit.object, tip = $('#tip');
    if (hovered && hovered !== o && hovered.userData.unhover) hovered.userData.unhover();
    hovered = o;
    if (!o) { tip.hidden = true; canvas.style.cursor = 'grab'; return; }
    canvas.style.cursor = o.userData.onClick || o.userData.enter || o.userData.info ? 'pointer' : 'help';
    if (o.userData.hover) o.userData.hover();
    const t = typeof o.userData.tip === 'function' ? o.userData.tip(hit) : o.userData.tip;
    tip.hidden = !t; tip.textContent = t || ''; tip.style.left = e.clientX + 14 + 'px'; tip.style.top = e.clientY + 14 + 'px';
  }
  function click(e) {
    let hit = pick(e);
    if (!hit && e.pointerType === 'touch') for (let a = 0; a < 8 && !hit; a++) hit = pick({ clientX: e.clientX + 14 * Math.cos(a * Math.PI / 4), clientY: e.clientY + 14 * Math.sin(a * Math.PI / 4) }); // o dedo é largo: vale a peça mais perto
    if (hit && hit.object.userData.onClick) { $('#tip').hidden = true; hit.object.userData.onClick(hit.object, hit); }
  }

  /* ---------- LaTeX ---------- */
  W.tex = (el, tex) => {
    if (tex) tex = W.virgula(tex);
    el.dataset.tex = tex;
    if (!tex) { el.replaceChildren(); return; }
    if (window.MathJax && MathJax.tex2svgPromise) MathJax.tex2svgPromise(tex, { display: true }).then(n => { if (el.dataset.tex !== tex) return; n.removeAttribute('tabindex'); n.setAttribute('role', 'img'); n.setAttribute('aria-label', 'fórmula: ' + tex); el.replaceChildren(n); W.texFit(el); }) // a fórmula não é um botão: sai da ordem do Tab e ganha um nome
     .catch(() => { el.textContent = tex; });
    else el.textContent = tex.replace(/\\[a-zA-Z]+/g, ' ').replace(/[{}]/g, '');
  };
  // fórmula mais larga que a caixa (celular): encolhe até 72%; se ainda não couber, rola para o lado com um degradê na borda avisando que tem mais
  W.texFit = el => requestAnimationFrame(() => {
    const n = el.firstElementChild; if (!n || !n.style) return; n.style.fontSize = ''; el.classList.remove('texmore');
    const wd = () => { const v = n.querySelector('svg'); return v ? v.getBoundingClientRect().width : 0; }, cw = el.clientWidth, sw = wd(); if (!cw || sw <= cw + 1) return;
    const k = Math.max(0.72, (cw - 2) / sw); n.style.fontSize = Math.floor(k * 100) + '%';
    requestAnimationFrame(() => { if (wd() > el.clientWidth + 1) el.classList.add('texmore'); });
  });
  addEventListener('mathjax-ready', () => document.querySelectorAll('[data-tex]').forEach(el => W.tex(el, el.dataset.tex)));

  /* ---------- dados do modelo ---------- */
  // textos escritos para o modelo mini (d=4, 2 cabeças, 2 blocos, MLP 4→8) se ajustam ao tamanho atual
  W.outro = () => !!W.modelo && W.modelo !== 'gpt'; // a tela é de outro tipo de Transformer (modelos.js)
  W.dimText = t => { if (typeof t !== 'string' || !W.S.model || W.outro()) return t; const { d, H, L, dff } = W.S.model.cfg; if (d === 4 && H === 2 && L === 2 && dff === 8) return t;
    // uma passada só: trocar em cadeia fazia "(4)" virar "(8)" e depois "(32)" no modelo médio
    const R = [[/^4 (números|coordenadas|dimensões|entradas|características)$/, m => `${d} ${m.slice(2)}`], [/^4D$/, () => `${d}D`], [/^4×2$/, () => `${d}×2`], [/^\(4\)$/, () => `(${d})`], [/^\(8\)$/, () => `(${dff})`],
      [/^8 (neurônios|detectores|valores)$/, m => `${dff} ${m.slice(2)}`], [/^(duas|2) cabeças$/, () => `${H} cabeças`], [/^2 blocos$/, () => `${L} blocos`], [/^4 → 8$/, () => `${d} → ${dff}`], [/^8 → 4$/, () => `${dff} → ${d}`]];
    return t.replace(/\b4 (?:números|coordenadas|dimensões|entradas|características)|\b4D\b|\b4×2\b|\(4\)|\(8\)|\b8 (?:neurônios|detectores|valores)|\bduas cabeças|\b2 cabeças|\b2 blocos|4 → 8|8 → 4/g, m => { const r = R.find(([re]) => re.test(m)); return r ? r[1](m) : m; }); };
  W.dimTex = t => { if (typeof t !== 'string' || !W.S.model || W.outro()) return t; const d = W.S.model.cfg.d; if (d === 4) return t; return t.replace(/\\mathbb\{R\}\^4/g, `\\mathbb{R}^{${d}}`).replace(/\\mathbb\{R\}\^\{4(?!\d)/g, `\\mathbb{R}^{${d}`).replace(/30\\times 4/g, `30\\times ${d}`); };
  // palavra fora do vocabulário → palavra do vocabulário mais parecida (sem acento ou até 1-2 letras de diferença); '' = remover; null = nenhuma
  // texto de página com índice de verdade em “W_Q”: num elemento, ou como HTML (o texto já vem pronto para a página)
  W.poeTexto = (e, s) => { const L = W.L.indices(s == null ? '' : s); if (L.length < 2) { e.textContent = s; return; } e.replaceChildren(...L.map(([q, baixo]) => { if (!baixo) return document.createTextNode(q); const b = document.createElement('sub'); b.textContent = q; return b; })); };
  // analogia com dois campos: o que ela diz e onde falha (Glynn, passo 5). Aceita texto solto (analogia antiga, ainda sem o limite) ou { diz, falha }.
  W.anaDe = a => (a == null || a === '' ? null : typeof a === 'string' ? { diz: a, falha: '' } : { diz: a.diz || '', falha: a.falha || '' });
  W.poeAna = (e, a, f = s => s) => { const A = W.anaDe(a); e.replaceChildren(); if (!A) return; const d = document.createElement('span'); W.poeTexto(d, f(A.diz)); e.append(d); if (A.falha) { const q = document.createElement('span'); q.className = 'anafalha'; const b = document.createElement('b'); b.textContent = 'ONDE A COMPARAÇÃO FALHA'; const t = document.createElement('span'); W.poeTexto(t, f(A.falha)); q.append(b, ' ', t); e.append(q); } };
  // o mesmo num <text> de SVG, onde <sub> não aparece: a letra desce num tspan, e a seguinte volta à linha
  W.poeSvg = (t, s) => { const L = W.L.indices(s == null ? '' : s), fs = +t.getAttribute('font-size') || 14; let desceu = 0; t.textContent = ''; if (L.length < 2) { t.textContent = s; return; } L.forEach(([q, baixo]) => { const e = document.createElementNS('http://www.w3.org/2000/svg', 'tspan'), dy = baixo ? fs * 0.25 : 0; e.textContent = q; if (baixo) e.setAttribute('font-size', fs * 0.72); if (dy !== desceu) e.setAttribute('dy', dy - desceu); desceu = dy; t.appendChild(e); }); };
  W.indiceHtml = s => W.L.indices(s).map(([q, baixo]) => (baixo ? `<sub>${q}</sub>` : q)).join('');
  W.esc = w => String(w).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const plain = w => w.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const lev = (a, b) => { const r = Array.from({ length: b.length + 1 }, (_, j) => j); for (let i = 1; i <= a.length; i++) { let pr = r[0]; r[0] = i; for (let j = 1; j <= b.length; j++) { const t = r[j]; r[j] = Math.min(r[j] + 1, r[j - 1] + 1, pr + (a[i - 1] === b[j - 1] ? 0 : 1)); pr = t; } } return r[b.length]; };
  // sinônimos e flexões comuns que a distância de letras não pega (chave sem acento)
  const SYN = { cao: 'cachorro', caes: 'cachorro', cachorra: 'cachorro', cadela: 'cachorro', cachorrinho: 'cachorro', gatinho: 'gato', gata: 'gato', gatas: 'gato', garoto: 'menino', moleque: 'menino', garota: 'menina', um: 'o', uma: 'a', os: 'o', as: 'a', bebia: 'bebeu', tomou: 'bebeu', comia: 'comeu', comem: 'comeu', grana: 'dinheiro', jardim: 'parque', agua: 'água', racao: 'ração', praca: 'praça', peixinho: 'peixe' };
  W.suggestWord = w => {
    if (/^[!?;]$/.test(w)) return '.'; if (/^[,:]$/.test(w)) return '';
    const syn = SYN[plain(w)]; if (syn && M.ID[syn] < M.nV()) return syn;
    const voc = M.VOCAB.slice(1, M.nV()).filter(v => /[a-zà-ú]/.test(v)), pw = plain(w);
    const same = voc.filter(v => plain(v) === pw); if (same.length === 1) return same[0];
    const lim = pw.length <= 3 ? 0 : pw.length <= 5 ? 1 : 2; if (!lim) return null;
    let best = null, bd = Infinity, tie = false;
    voc.forEach(v => { const dd = lev(pw, plain(v)); if (dd < bd) { bd = dd; best = v; tie = false; } else if (dd === bd) tie = true; });
    return bd <= lim && !tie ? best : null;
  };
  // linhas do vocabulário para uma tela em que ele inteiro não cabe: as da frase, as pedidas e uma amostra variada
  W.vis = (first = [], n = 30) => L.pickRows(W.S.model.cfg.V, W.S.ids.concat(first), M.MOSTRA, n);
  W.fixWord = (text, from, to) => E.wordTokenize(text).map(t => (t === from ? to : t)).filter(Boolean).join(' ');
  let lastText = 'o gato bebeu';
  W.compute = () => {
    const fr = L.sentence(W.S.text, lastText, M.encode); W.S.text = lastText = fr.text; // sem palavra nenhuma não há o que calcular: volta a frase anterior
    const all = M.encode(W.S.text), toks = all.slice(-M.CFG.T);
    const unk = [...new Set(all.filter(t => !t.known).map(t => t.word))], cut = all.length - toks.length, wn = $('#sentwarn');
    if (wn) { const parts = []; if (fr.empty) parts.push('A frase ficou vazia, então voltei para a anterior. Escreva pelo menos uma palavra.'); if (unk.length) { parts.push(`Fora do vocabulário (viram <b>&lt;unk&gt;</b>, o modelo não sabe nada delas): ${unk.map(w => `<b>${W.esc(w)}</b>`).join(', ')}.`);
      const fx = unk.map(w => [w, W.suggestWord(w)]).filter(f => f[1] != null);
      if (fx.length) parts.push(`Trocar: ${fx.map(([a, b]) => `<button class="sfix" data-from="${W.esc(a)}" data-to="${W.esc(b)}">${W.esc(a)} → ${b ? W.esc(b) : '<i>remover</i>'}</button>`).join(' ')}`); } if (cut > 0) parts.push(`O contexto máximo é ${M.CFG.T} tokens: ${cut === 1 ? 'a primeira palavra ficou' : `as ${cut} primeiras palavras ficaram`} de fora.`); if (unk.length) parts.push('<button class="sfix svoc">ver as palavras que ele conhece</button>'); wn.innerHTML = parts.length ? '<button class="swx" aria-label="Fechar o aviso">×</button>' + parts.join('<br>') : ''; wn.hidden = !parts.length; }
    W.S.toks = toks; W.S.ids = toks.map(t => t.id); W.S.words = toks.map(t => t.word);
    W.S.tok = Math.min(W.S.tok, Math.max(0, toks.length - 1));
    W.S.tr = toks.length ? E.forward(W.S.model, W.S.ids, W.FLAGS) : null;
    return W.S.tr;
  };

  /* ---------- memória ---------- */
  // Tirar um objeto da cena não libera a placa de vídeo: geometria, material e textura precisam de dispose().
  // Descartar algo que ainda é usado em outro lugar não quebra nada: o three.js reenvia no próximo desenho.
  // O programa da placa de vídeo (o shader já compilado) fica: descartar o último material que o usa faria a próxima tela compilar tudo de novo, e isso travava
  // cada troca de passo e cada quadro do filme do treino. Basta um material de cada programa sem dispose(); são poucas dezenas, por mais que se navegue.
  let vivos = new Set(); canvas.addEventListener('webglcontextrestored', () => { vivos = new Set(); });
  const solta = m => { const p = W.no3d ? null : renderer.properties.get(m).programs, novos = p ? [...p.keys()].filter(k => !vivos.has(k)) : []; if (novos.length) novos.forEach(k => vivos.add(k)); else m.dispose(); };
  W.clear = g => {
    g.traverse(o => { if (o.geometry && !o.isSprite) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.map) m.map.dispose(); solta(m); }); });
    g.clear();
  };

  /* ---------- gerenciador de cenas ---------- */
  W.cur = null;
  W.open = (name, opts = {}) => {
    if (W.cur && W.cur.leave) W.cur.leave();
    W.clearAnims(); pinturas.clear(); W.clear(W.root); W.pickables = []; $('#tip').hidden = true; if ($('#faqref')) $('#faqref').hidden = true;
    const sc = W.scenes[name]; W.cur = sc; W.curName = name; W.curOpts = opts; W.curStep = null;
    document.body.dataset.scene = sc.kind || 'dive'; document.body.dataset.name = W.curName || '';
    sc.enter(opts);
    document.body.classList.toggle('flat', W.isFlat());
    if (W.updateNav) W.updateNav();
    W.updateBack();
  };
  // histórico: entrar numa cena guarda de onde viemos; "voltar" retorna ao mesmo passo
  W.hist = [];
  W.push = (name, opts = {}) => { if (W.curName === 'mapa' && W.mapState) W.mapReturn = { cur: W.mapState.cur }; W.hist.push({ name: W.curName, opts: Object.assign({}, W.curOpts, { step: W.curStep ? W.curStep() : 0, tok: W.S.tok }), url: W.links ? W.links.atual() : null }); W.open(name, opts); }; // url: o voltar do navegador reconhece por ela de onde a pessoa veio
  const parada = () => (W.curName === 'm_mapa' ? W.curStep && W.curStep() > 0 : W.curName === 'mapa' && W.mapState.cur >= 0); // no mapa, de perto de uma parada
  W.back = () => { const h = W.hist.pop(); if (!h && parada()) { if (W.curName === 'mapa') W.mapState.go(-1); else W.H.stepTo(0); return; } if (!h) { W.open(W.outro() ? 'm_mapa' : 'mapa'); return; } if (h.name === 'inicio') { W.inicio(); return; } W.open(h.name, h.opts); };
  // todo botão de voltar diz para onde leva: o lugar de onde a pessoa veio (sem histórico, o mapa)
  const DESTINO = { inicio: 'ao início', intro: 'à história', historia: 'à história', comparar: 'à comparação', mapa: 'ao mapa', camadas: 'às camadas', camada: 'à camada', espaco: 'ao espaço', treino: 'ao treino', lab: 'ao laboratório', avancado: 'ao avançado', faq: 'às dúvidas' };
  W.updateBack = () => {
    const h = W.hist[W.hist.length - 1], perto = parada(), s = 'Voltar ' + (h ? DESTINO[h.name.replace(/^m_/, '')] || 'à etapa' : perto ? 'à visão geral' : 'ao mapa'), tipo = document.body.dataset.scene;
    document.querySelectorAll('.fbackb').forEach(b => { b.querySelector('span').textContent = s.slice(7); b.setAttribute('aria-label', s); b.title = s + ' (Esc)'; });
    $('#back span').textContent = s.toLowerCase(); $('#back').setAttribute('aria-label', s); $('#back').title = s + ' (Esc)';
    $('#back').hidden = !(tipo === 'dive' || tipo === 'map') || (/^(m_)?mapa$/.test(W.curName) && !h && !perto); // na visão geral, sem ter vindo de outro lugar, não há para onde voltar
  };
  W.toggleExplain = () => { W.S.explain = !W.S.explain; $('#info').setAttribute('aria-pressed', W.S.explain); document.body.classList.toggle('noexplain', !W.S.explain); $('#info').classList.toggle('on', W.S.explain); if (W.cur && W.cur.onExplain) W.cur.onExplain(); };

  /* ---------- pinturas em textura ---------- */
  // Quem pinta um canvas pede aqui e pinta uma vez só por quadro, com tudo que mudou desde o último, por mais números que tenham chegado juntos.
  // Tabela nova informa quantos pontos tem (f.peso): uma cena com sete tabelas grandes as pinta em alguns quadros, em vez de prender um só.
  const pinturas = new Set(), CABE = 1e6; W.antesDoQuadro = f => { pinturas.add(f); };
  const pintaTudo = () => { if (!pinturas.size) return; const L = [...pinturas]; pinturas.clear(); let soma = 0; L.forEach(f => { const p = f.peso || 0; if (p && soma && soma + p > CABE) { pinturas.add(f); return; } soma += p; f(); }); };
  // Envia para a placa de vídeo só os retângulos [x, y, largura, altura] do canvas que mudaram. Devolve false quando o melhor é enviar tudo.
  const { cv: retalho, g: rg } = W.papel();
  W.remenda = (tex, R) => {
    if (W.no3d) return false; const p = renderer.properties.get(tex), cv = tex.image, area = R.reduce((s, r) => s + r[2] * r[3], 0); if (!p.__webglTexture || p.__version !== tex.version || area > cv.width * cv.height * 0.5) return false;
    const gl = renderer.getContext(); if (gl.isContextLost()) return false;
    renderer.state.activeTexture(gl.TEXTURE0); renderer.state.bindTexture(gl.TEXTURE_2D, p.__webglTexture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    R.forEach(([x, y, w, h]) => { retalho.width = w; retalho.height = h; rg.drawImage(cv, -x, -y); gl.texSubImage2D(gl.TEXTURE_2D, 0, x, cv.height - y - h, gl.RGBA, gl.UNSIGNED_BYTE, retalho); });
    gl.generateMipmap(gl.TEXTURE_2D); return true;
  };

  // Um shader só é montado quando a primeira peça dele aparece, e a tela para enquanto a placa o monta. Os mais comuns são pedidos aqui, com o site abrindo:
  // a placa os prepara enquanto a pessoa lê o começo. Os materiais ficam guardados, senão o three.js jogaria os shaders fora.
  const quentes = [];
  function aquece() {
    if (W.no3d) return; quentes.length = 0; const tela = new T3.DataTexture(new Uint8Array(4), 1, 1), chapa = new T3.PlaneGeometry(), traco = new T3.BufferGeometry().setAttribute('position', new T3.BufferAttribute(new Float32Array(6), 3)), t = { transparent: true };
    tela.colorSpace = T3.SRGBColorSpace; traco.setAttribute('color', new T3.BufferAttribute(new Float32Array(6), 3));
    const B = o => new T3.MeshBasicMaterial(Object.assign({}, t, o)), dois = { side: T3.DoubleSide }, L = o => new T3.LineBasicMaterial(Object.assign({}, t, o)), inst = m => { const q = new T3.InstancedMesh(chapa, m, 1); q.setColorAt(0, BG); return q; };
    const comuns = () => [new T3.Mesh(chapa, B()), new T3.Mesh(chapa, B(dois)), new T3.Mesh(chapa, new T3.MeshStandardMaterial(t)), new T3.Line(traco, L()), new T3.Line(traco, L({ vertexColors: true, toneMapped: false })), new T3.Line(traco, new T3.LineDashedMaterial(t)), new T3.Sprite(new T3.SpriteMaterial({ map: tela, transparent: true }))];
    const so = [new T3.Mesh(chapa, B({ map: tela })), new T3.Mesh(chapa, B({ map: tela, side: T3.DoubleSide })), new T3.Mesh(chapa, B({ map: tela, transparent: false })), new T3.Mesh(chapa, B({ side: T3.DoubleSide, toneMapped: false })), inst(B()), inst(B({ transparent: false }))];
    [[scene, camera, comuns().concat(so)], [IN.scene, IN.camera, comuns()]].forEach(([s, c, L]) => { const g = new T3.Group(); g.add(...L); quentes.push(g); renderer.compile(g, c, s); });
  }
  if (document.readyState === 'complete') aquece(); else addEventListener('load', () => setTimeout(aquece, 60)); canvas.addEventListener('webglcontextrestored', () => setTimeout(aquece, 60));

  /* ---------- laço ---------- */
  let last = performance.now(), pulo = false; W.treinou = -1e9; W.treinando = () => performance.now() - W.treinou < 250; // quem treina uma rede marca aqui a hora de cada pedaço
  const PAGE2D = new Set(['story', 'layer', 'faq', 'lab']); // páginas que cobrem a tela: não gasta GPU desenhando atrás delas
  function loop(now) {
    requestAnimationFrame(loop); // agenda antes: um erro num quadro não congela o site
    const passou = Math.max(0, now - last), dt = Math.min(0.05, passou / 1000); last = now;
    walk(dt); if (solto) { if (flight || Math.hypot(solto.x, solto.y) < 0.02) solto = null; else { turnBy(solto.x * dt * 1000, solto.y * dt * 1000); const f = Math.exp(-dt * 7); solto.x *= f; solto.y *= f; } } if (flight) flight(now); if (!tempo.pausado) tempo.avanca(tempo.t + Math.min(400, passou) * W.S.speed); W.frameHooks.forEach(f => f(now, dt)); applyCam();
    if (PAGE2D.has(document.body.dataset.scene)) return;
    if (W.treinando() && (pulo = !pulo)) return; // durante o treino, metade dos quadros: sobra processador para ele acabar antes
    const cam = W.activeCam(); cam.updateMatrixWorld(); pintaTudo(); if (W.antesDeDesenhar) W.antesDeDesenhar(cam, dt); renderer.render(scene, cam);
    if (!IN.active) return;
    const r = $('#insetbox').getBoundingClientRect(); if (r.width <= 10) return;
    const x = r.left, y = innerHeight - r.bottom; if (!W.calm()) IN.yaw += dt * 0.25;
    IN.camera.aspect = r.width / r.height; IN.camera.updateProjectionMatrix();
    IN.camera.position.set(Math.sin(IN.yaw) * IN.r, IN.r * 0.45, Math.cos(IN.yaw) * IN.r); IN.camera.lookAt(0, 0, 0);
    renderer.setScissorTest(true); renderer.setViewport(x, y, r.width, r.height); renderer.setScissor(x, y, r.width, r.height);
    renderer.render(IN.scene, IN.camera);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
  }
  requestAnimationFrame(loop);
})();
