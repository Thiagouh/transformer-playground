/* Transformer 3D — o palco: luz, fundo, chão e materiais que toda cena 3D usa (regras 16 a 20 de docs/politica-3d.md).
   Nada aqui muda um número nem a cor que ele tem: a luz só mostra melhor onde cada bloco começa e acaba.
   Tudo é feito no material (sem textura, sem passe extra de tela), para caber em celular fraco. */
(function () {
  'use strict';
  const { T3 } = W, scene = W.scene, U = (W.UT = { t: { value: 0 } }); // relógio dos brilhos e das tropas; parado para quem pede menos movimento e enquanto a conta está pausada

  /* ---------- luz: principal de cima, contorno frio por trás ---------- */
  scene.traverse(o => { if (o.isHemisphereLight) { o.color.set('#D6E4FF'); o.groundColor.set('#141B38'); o.intensity = 1.0; } if (o.isDirectionalLight) { o.intensity = 1.7; o.position.set(-18, 34, 30); } });
  const contorno = new T3.DirectionalLight('#7FA6FF', 1.1); contorno.position.set(26, 14, -30); scene.add(contorno);

  /* ---------- fundo: horizonte claro, alto escuro. É o primeiro desenho do quadro e cobre a tela inteira ---------- */
  const TELA = 'vec3 tela(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, 1e-6), vec3(.41667)) - .055, step(.0031308, c)); }\n'; // luz linear para a cor da tela (sRGB)
  // A cor sai em poucos pontos da tela (os vértices) e a placa de vídeo só mistura: conta por ponto da tela custaria mais que todos os cubos juntos.
  const ceu = new T3.Mesh(new T3.PlaneGeometry(2, 2, 28, 32), new T3.ShaderMaterial({
    depthTest: false, depthWrite: false, fog: false,
    uniforms: { inv: { value: new T3.Matrix4() }, cor: { value: new T3.Color('#22D3EE') }, foco: { value: new T3.Vector3(0, 0, 20) } },
    vertexShader: TELA + `varying vec3 c; uniform mat4 inv; uniform vec3 cor, foco;
      void main(){
        vec2 p = position.xy; vec3 baixo = vec3(.0062, .0098, .0250), alto = vec3(.0014, .0022, .0060); // valores em luz linear
        vec4 a = inv * vec4(p, 1.0, 1.0); vec3 raio = normalize(a.xyz / a.w - cameraPosition); float h = raio.y; c = mix(baixo, alto, smoothstep(-.04, .55, h)); c = mix(c, alto * 1.4, 1.0 - smoothstep(-.7, .0, h)); c += cor * .010 * exp(-h * h * 49.0);
          if (h < -.01) { float d = length(cameraPosition.xz - raio.xz * (cameraPosition.y + 1.25) / h - foco.xy) / (foco.z * .62); c += cor * .012 * exp(-d * d); } // o halo no chão, em volta do que se olha
        c = tela(c); gl_Position = vec4(p, 1.0, 1.0);
      }`,
    fragmentShader: 'varying vec3 c; void main(){ gl_FragColor = vec4(c + (fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .0058)))) - .5) / 255.0, 1.0); }' })); // o grão evita que o degradê escuro apareça em faixas
  ceu.frustumCulled = false; ceu.renderOrder = -1000; ceu.userData.nofit = true; ceu.raycast = () => {}; scene.add(ceu);
  scene.fog.color.set('#0A1022');

  /* ---------- chão: linhas que somem com a distância (a grade antiga virava listras no horizonte) e um halo na cor da cena ---------- */
  scene.remove(W.grid); W.grid.geometry.dispose(); W.grid.material.dispose();
  // São linhas de verdade, e não um plano: só gasta o ponto da tela que a linha ocupa. O sumiço é calculado em cada vértice.
  const LIN = []; [[10, 26], [2, 36]].forEach(([passo, n]) => { for (let i = -n; i <= n; i++) for (let k = -10; k < 10; k++) for (const v of [0, 1]) LIN.push([i, (k + v) / 10, passo], [i, (k + v) / 10, -passo]); });
  const traco = []; for (let i = 0; i < LIN.length; i += 4) traco.push(...LIN[i], ...LIN[i + 2], ...LIN[i + 1], ...LIN[i + 3]);
  const geo = new T3.BufferGeometry(); geo.setAttribute('position', new T3.Float32BufferAttribute(traco, 3)); // (qual linha, onde nela, distância entre linhas; negativa = no outro sentido)
  const GROSSAS = 53 * 20 * 4; // vértices das linhas de 10 em 10, que vêm primeiro
  const chao = (W.grid = new T3.LineSegments(geo, new T3.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, blending: T3.AdditiveBlending,
    uniforms: { foco: ceu.material.uniforms.foco, cor: ceu.material.uniforms.cor },
    vertexShader: TELA + `varying vec3 c; uniform vec3 foco, cor;
      void main(){ float s = abs(position.z), fina = step(s, 5.0), raio = foco.z, tam = min(raio * 2.8, mix(260.0, 72.0, fina)); vec2 f = position.z > 0.0 ? foco.xy : foco.yx, l = vec2((position.x + floor(f.x / s + .5)) * s, f.y + position.y * tam), w = position.z > 0.0 ? l : l.yx;
        vec4 q = viewMatrix * vec4(w.x, -1.25, w.y, 1.0); float d = length(l - f), u = min(1.0, d / tam), junto = s / max(.001, length(q.xyz) * .0016 * length(q.xyz) / max(1.0, abs(cameraPosition.y + 1.25))); // quantos pontos separam uma linha da outra
        c = tela(mix(vec3(.030, .046, .115), cor * .30, .30)) * mix(.30 * exp(-.93 * d / raio), .13 * exp(-1.75 * d / raio), fina) * (1.0 - u * u * u) * smoothstep(1.5, 5.0, junto);
        gl_Position = projectionMatrix * q; }`,
    fragmentShader: 'varying vec3 c; void main(){ gl_FragColor = vec4(c, 1.0); }' })));
  chao.renderOrder = -900; chao.frustumCulled = false; chao.userData.nofit = true; chao.raycast = () => {}; scene.add(chao);

  /* ---------- a cor da cena passa devagar de um lugar para o outro ---------- */
  const alvo = new T3.Color('#22D3EE'), atual = alvo.clone();
  W.tomDaCena = c => { alvo.set(c || '#22D3EE'); };
  // Aparelho que não acompanha, medido durante uns 2 s. Acima de 22 ms por quadro: sai só o degradê do céu, que sem placa de vídeo é metade do custo do quadro.
  // Ainda acima de 30 ms: saem a luz de contorno e as linhas finas, e a imagem fica com menos pontos.
  // Os números, as cores e os passos continuam os mesmos. Não volta sozinho, para a tela não ficar mudando. localStorage 't3-luz' = 'cheia' ou 'leve' fixa a escolha.
  let leve = false, semCeu = false, media = 0, conta = 0, fixa = null; try { fixa = localStorage.getItem('t3-luz'); } catch (e) { /* ok */ }
  const tiraCeu = () => { semCeu = true; ceu.visible = false; scene.background = new T3.Color('#0A1022'); conta = 0; };
  W.palcoLeve = () => { if (leve) return; leve = true; tiraCeu(); contorno.visible = false; const r = W.renderer; r.setPixelRatio(Math.max(1, r.getPixelRatio() * 0.75)); r.setSize(innerWidth, innerHeight, false); };
  const vigia = dt => { if (leve || fixa === 'cheia') return; if (fixa === 'leve') { W.palcoLeve(); return; } if (document.hidden || dt <= 0) return; if (W.treinando()) { conta = 0; media = 0; return; } /* lento por causa do treino não é aparelho lento */ media += (dt - media) * 0.03; if (++conta > 150 && media > 0.022) { if (semCeu || media > 0.045) { if (media > 0.03) W.palcoLeve(); } else tiraCeu(); } };
  W.antesDeDesenhar = (cam, dt) => {
    if (!W.calm() && !W.tempo.pausado) U.t.value += dt * (W.S.speed || 1);
    atual.lerp(alvo, W.calm() ? 1 : Math.min(1, dt * 3)); ceu.material.uniforms.cor.value.copy(atual);
    const u = ceu.material.uniforms; ceu.visible = !semCeu && !W.isFlat() && !W.treinando(); // no plano 2D o fundo é liso; durante o treino o processador é do treino u.inv.value.copy(cam.matrixWorld).multiply(cam.projectionMatrixInverse);
    u.foco.value.set(W.C.t.x, W.C.t.z, Math.max(9, Math.min(90, W.C.r)));
    chao.geometry.setDrawRange(0, W.C.r > 48 || leve || W.treinando() ? GROSSAS : Infinity); // de longe as linhas finas não aparecem: nem são enviadas
    vigia(dt);
  };

  /* ---------- bloco com quina: a face dobra de leve perto da borda e pega luz ali ----------
     Só no fragmento, com a coordenada da própria face; de longe, quando a quina teria menos de um ponto na tela, ela se apaga e não cintila. */
  const VARY = 'varying vec2 vFace;\n';
  W.chanfro = (mat, o = {}) => {
    const antes = o.extra;
    mat.onBeforeCompile = s => {
      if (o.uniforms) Object.assign(s.uniforms, o.uniforms);
      s.vertexShader = VARY + (o.vpars || '') + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n  vFace = uv * 2.0 - 1.0;\n${o.vert || ''}`);
      s.fragmentShader = VARY + (o.fpars || '') + s.fragmentShader
        .replace('#include <color_fragment>', mat.vertexColors ? 'diffuseColor.rgb *= vColor * vColor;' : '#include <color_fragment>') // blocos() guarda a raiz da cor, para os tons escuros caberem em um byte
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vFace), s1 = dFdy(vFace);
  float det = s0.x * s1.y - s1.x * s0.y, quina = 0.0, fresta = 0.0;
  if (abs(det) > 1e-9) {
    vec3 tu = (q0 * s1.y - q1 * s0.y) / det, tv = (q1 * s0.x - q0 * s1.x) / det; // do meio da face até a borda, no espaço da câmera
    float hu = length(tu), hv = length(tv), larg = min(0.075, 0.2 * min(hu, hv)); vec2 b = vec2((1.0 - abs(vFace.x)) * hu, (1.0 - abs(vFace.y)) * hv);
    float pt = max(length(q0), length(q1)), ver = smoothstep(0.35, 1.3, larg / max(pt, 1e-5));
    vec2 k = (1.0 - smoothstep(vec2(0.0), vec2(larg), b)) * ver;
    normal = normalize(normal + (tu / hu) * sign(vFace.x) * k.x * 0.85 + (tv / hv) * sign(vFace.y) * k.y * 0.85);
    quina = max(k.x, k.y); fresta = (1.0 - smoothstep(0.0, larg * 0.35, min(b.x, b.y))) * ver;
  }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${o.brilho || ''}`)
        .replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * quina * 0.22 * max(0.0, normal.y); outgoingLight *= 1.0 - 0.45 * fresta;\n${antes || ''}\n#include <opaque_fragment>`);
    };
    mat.customProgramCacheKey = () => 'chanfro' + (o.nome || ''); return mat;
  };

  /* ---------- plataforma: vidro escuro com a borda acesa e a sombra do que está em cima ---------- */
  W.placa = (w, h, d, cor, o = {}) => {
    const u = { cor: { value: new T3.Color(cor) }, forca: { value: o.forca == null ? 1 : o.forca }, tam: { value: new T3.Vector2(w / 2, d / 2) }, sombra: { value: new T3.Vector2(o.sombra == null ? w * 0.44 : o.sombra, o.fundo || 0.55) }, opacity: { value: 1 }, meio: { value: o.meio || 0 } };
    const m = new T3.Mesh(new T3.BoxGeometry(w, h, d), new T3.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u,
      vertexShader: 'varying vec3 l, n; varying float dist; void main(){ l = position; n = normal; vec4 q = modelViewMatrix * vec4(position, 1.0); dist = -q.z; gl_Position = projectionMatrix * q; }',
      fragmentShader: `varying vec3 l, n; varying float dist; uniform vec3 cor; uniform float forca, opacity, meio; uniform vec2 tam, sombra;
        void main(){
          vec2 b = tam - abs(l.xz); float e = min(b.x, b.y), px = max(fwidth(e), 1e-4), fio = 1.0 - smoothstep(0.02, 0.02 + max(0.035, px * 1.2), e), halo = exp(-e * 2.6);
          vec3 c = mix(vec3(.0060, .0095, .0240), cor * .16, .42) + cor * (.20 * halo + .85 * fio) * forca; float a = .80 + .20 * fio;
          if (n.y > .5) { vec2 q = max(abs(l.xz - vec2(0.0, meio)) - sombra, 0.0); c *= 1.0 - .62 * exp(-dot(q, q) * 3.2); } else { c = cor * .34 * forca; a = .9; }
          gl_FragColor = vec4(c, a * opacity);
          #include <colorspace_fragment>
        }` }));
    Object.defineProperty(m.material, 'opacity', { get: () => u.opacity.value, set: v => { u.opacity.value = v; } }); // quem apaga a estação mexe na opacidade, como em qualquer material
    m.material.userData.forca = u.forca; m.userData.placa = { w, h, d }; return m;
  };

  /* ---------- caminho: o brilho corre no sentido em que os números andam ---------- */
  W.corrente = (color, op, len) => {
    const u = { cor: { value: new T3.Color(color) }, opacity: { value: op }, len: { value: len || 20 }, t: U.t };
    const m = new T3.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u,
      vertexShader: 'varying vec2 q; varying vec3 n, v; void main(){ q = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
      fragmentShader: `varying vec2 q; varying vec3 n, v; uniform vec3 cor; uniform float opacity, len, t;
        void main(){ float f = fract(q.x * len / 7.0 - t * .32), onda = exp(-pow((1.0 - f) * 5.0, 1.4)) * (1.0 - smoothstep(.94, 1.0, f)), luz = .45 + .55 * max(0.0, dot(n, v)); gl_FragColor = vec4(cor * luz * .72 + (cor * .8 + .25) * onda * .8, opacity);
          #include <colorspace_fragment>
        }` });
    Object.defineProperty(m, 'opacity', { get: () => u.opacity.value, set: x => { u.opacity.value = x; } }); return m;
  };

  /* ---------- halo: um brilho macio atrás do que está em movimento ---------- */
  const PONTO = new T3.BufferGeometry(); PONTO.setAttribute('position', new T3.BufferAttribute(new Float32Array(3), 3)); // um ponto só, dividido por todos os halos
  let hx = null; const haloTex = () => { if (hx) return hx; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(0.25, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return (hx = new T3.CanvasTexture(c)); };
W.halo = (cor, tam, op = 0.5) => { const s = new T3.Points(PONTO, new T3.PointsMaterial({ map: haloTex(), color: cor, size: tam, transparent: true, opacity: op, depthWrite: false, blending: T3.AdditiveBlending, fog: false })); s.frustumCulled = false; s.userData.nofit = true; s.raycast = () => {}; return s; };
})();
