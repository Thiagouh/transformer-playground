/* Transformer 3D — o palco: luz, fundo, chão e materiais que toda cena 3D usa (regras 16 a 20 de docs/politica-3d.md).
   Nada aqui muda um número nem a cor que ele tem: a luz só mostra melhor onde cada bloco começa e acaba.
   Tudo é feito no material (sem textura, sem passe extra de tela), para caber em celular fraco. */
(function () {
  'use strict';
  const { T3 } = W, scene = W.scene, U = (W.UT = { t: { value: 0 } }); // relógio dos brilhos; parado para quem pede menos movimento

  /* ---------- luz: principal de cima, contorno frio por trás ---------- */
  scene.traverse(o => { if (o.isHemisphereLight) { o.color.set('#D6E4FF'); o.groundColor.set('#141B38'); o.intensity = 1.0; } if (o.isDirectionalLight) { o.intensity = 1.7; o.position.set(-18, 34, 30); } });
  const contorno = new T3.DirectionalLight('#7FA6FF', 1.1); contorno.position.set(26, 14, -30); scene.add(contorno);

  /* ---------- fundo: horizonte claro, alto escuro. É o primeiro desenho do quadro e cobre a tela inteira ---------- */
  const ceu = new T3.Mesh(new T3.PlaneGeometry(2, 2), new T3.ShaderMaterial({
    depthTest: false, depthWrite: false, fog: false,
    uniforms: { inv: { value: new T3.Matrix4() }, plano: { value: 0 }, cor: { value: new T3.Color('#22D3EE') }, asp: { value: 1 } },
    vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }',
    fragmentShader: `varying vec2 p; uniform mat4 inv; uniform float plano, asp; uniform vec3 cor;
      float ruido(vec2 q){ return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec3 baixo = vec3(.0062, .0098, .0250), alto = vec3(.0014, .0022, .0060), c; // valores em luz linear
        if (plano > .5) { float d = length(p * vec2(min(asp, 1.6), 1.0) * .62); c = mix(vec3(.0050, .0076, .0190), vec3(.0016, .0026, .0070), smoothstep(.0, 1.05, d)); }
        else { vec4 a = inv * vec4(p, 1.0, 1.0); vec3 r = normalize(a.xyz / a.w - cameraPosition); float h = r.y; c = mix(baixo, alto, smoothstep(-.04, .55, h)); c = mix(c, alto * 1.4, smoothstep(.0, -.7, h)); c += cor * .010 * exp(-pow(h * 7.0, 2.0)); }
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
        gl_FragColor.rgb += (ruido(gl_FragCoord.xy) - .5) / 255.0; // sem isto o degradê escuro aparece em faixas
      }` }));
  ceu.frustumCulled = false; ceu.renderOrder = -1000; ceu.userData.nofit = true; ceu.raycast = () => {}; scene.add(ceu);
  scene.fog.color.set('#0A1022');

  /* ---------- chão: linhas que somem com a distância (a grade antiga virava listras no horizonte) e um halo na cor da cena ---------- */
  scene.remove(W.grid); W.grid.geometry.dispose(); W.grid.material.dispose();
  const chao = (W.grid = new T3.Mesh(new T3.PlaneGeometry(1600, 1600), new T3.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { foco: { value: new T3.Vector2() }, raio: { value: 20 }, cor: { value: new T3.Color('#22D3EE') } },
    vertexShader: 'varying vec3 w; void main(){ vec4 q = modelMatrix * vec4(position, 1.0); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }',
    fragmentShader: `varying vec3 w; uniform vec2 foco; uniform float raio; uniform vec3 cor;
      float linha(vec2 p, float passo){ vec2 q = p / passo, l = fwidth(q) + 1e-5, d = abs(fract(q - .5) - .5) / l; float some = 1.0 - smoothstep(.22, .6, max(l.x, l.y)); return (1.0 - min(min(d.x, d.y), 1.0)) * some; }
      void main(){
        float d = length(w.xz - foco), perto = exp(-d / (raio * 1.5)), halo = exp(-pow(d / (raio * .62), 2.0));
        float g = linha(w.xz, 2.0) * .20 * exp(-d / (raio * .8)) + linha(w.xz, 10.0) * .42 * perto;
        vec3 c = mix(vec3(.030, .046, .115), cor * .30, .30) * g + cor * .030 * halo;
        gl_FragColor = vec4(c, clamp(g + halo * .35, 0.0, 1.0));
        #include <colorspace_fragment>
      }` })));
  chao.rotation.x = -Math.PI / 2; chao.position.y = -1.25; chao.renderOrder = -900; chao.userData.nofit = true; chao.raycast = () => {}; scene.add(chao);

  /* ---------- a cor da cena passa devagar de um lugar para o outro ---------- */
  const alvo = new T3.Color('#22D3EE'), atual = alvo.clone();
  W.tomDaCena = c => { alvo.set(c || '#22D3EE'); };
  W.antesDeDesenhar = (cam, dt) => {
    if (!W.calm()) U.t.value += dt * (W.S.speed || 1);
    atual.lerp(alvo, W.calm() ? 1 : Math.min(1, dt * 3)); ceu.material.uniforms.cor.value.copy(atual); chao.material.uniforms.cor.value.copy(atual);
    const u = ceu.material.uniforms; u.plano.value = W.isFlat() ? 1 : 0; u.asp.value = innerWidth / innerHeight; u.inv.value.copy(cam.matrixWorld).multiply(cam.projectionMatrixInverse);
    chao.material.uniforms.foco.value.set(W.C.t.x, W.C.t.z); chao.material.uniforms.raio.value = Math.max(9, Math.min(90, W.C.r));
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
    m.material.userData.forca = u.forca; return m;
  };

  /* ---------- caminho: o brilho corre no sentido em que os números andam ---------- */
  W.corrente = (color, op, len) => {
    const u = { cor: { value: new T3.Color(color) }, opacity: { value: op }, len: { value: len || 20 }, t: U.t };
    const m = new T3.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u,
      vertexShader: 'varying vec2 q; varying vec3 n, v; void main(){ q = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
      fragmentShader: `varying vec2 q; varying vec3 n, v; uniform vec3 cor; uniform float opacity, len, t;
        void main(){ float f = fract(q.x * len / 7.0 - t * .32), onda = exp(-pow((1.0 - f) * 5.0, 1.4)) + .0, luz = .45 + .55 * max(0.0, dot(n, v)); gl_FragColor = vec4(cor * luz * .72 + (cor * .8 + .25) * onda * .8, opacity);
          #include <colorspace_fragment>
        }` });
    Object.defineProperty(m, 'opacity', { get: () => u.opacity.value, set: x => { u.opacity.value = x; } }); return m;
  };

  /* ---------- halo: um brilho macio atrás do que está em movimento ---------- */
  const PONTO = new T3.BufferGeometry(); PONTO.setAttribute('position', new T3.BufferAttribute(new Float32Array(3), 3)); // um ponto só, dividido por todos os halos
  let hx = null; const haloTex = () => { if (hx) return hx; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(0.25, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return (hx = new T3.CanvasTexture(c)); };
W.halo = (cor, tam, op = 0.5) => { const s = new T3.Points(PONTO, new T3.PointsMaterial({ map: haloTex(), color: cor, size: tam, transparent: true, opacity: op, depthWrite: false, blending: T3.AdditiveBlending, fog: false })); s.frustumCulled = false; s.userData.nofit = true; s.raycast = () => {}; return s; };
})();
