/* ==========================================================================
   JH sigil — the 3D background of the portfolio.

   An angular "JH" monogram forged from layers of dark polished metal, with
   emerald circuit traces running across it and glowing green edges. It
   stands over a glowing grid floor, with rising sparks and light rays.
   Scrolling splits the layers apart like an exploded engineering drawing;
   at the end they lock back together. Everything is built in code with
   three.js (served from static/vendor/), with no models to download.
   ========================================================================== */
import * as THREE from '../vendor/three.module.min.js';

const root = document.documentElement;
const canvas = document.getElementById('scene');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = Math.min(window.innerWidth, window.innerHeight) < 700;
const EMERALD = new THREE.Color(0x2bff88);

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* ----------------------------------------------------------- the letters */
function shapeFrom(points) {
  const s = new THREE.Shape();
  points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return s;
}
// Angular J and H, about 3 units tall, with chamfered corners.
const J = shapeFrom([
  [-2.05, 1.5], [-0.45, 1.5], [-0.3, 1.35], [-0.3, 1.15], [-0.6, 1.15], [-0.6, -0.95], [-1.15, -1.5],
  [-1.85, -1.5], [-2.3, -1.05], [-2.3, -0.4], [-1.9, -0.4], [-1.9, -0.88], [-1.68, -1.1], [-1.3, -1.1],
  [-1.0, -0.8], [-1.0, 1.15], [-2.05, 1.15],
]);
const Hs = shapeFrom([
  [0.15, 1.5], [0.55, 1.5], [0.55, 0.22], [1.55, 0.22], [1.55, 1.3], [1.75, 1.5], [2.15, 1.5], [2.15, -1.5],
  [1.75, -1.5], [1.75, -0.18], [0.75, -0.18], [0.75, -1.3], [0.55, -1.5], [0.15, -1.5],
]);
// A sharp diamond frame around the letters.
function diamondFrame(outer, width) {
  const o = shapeFrom([[0, outer], [outer, 0], [0, -outer], [-outer, 0]]);
  const i = outer - width;
  const hole = new THREE.Path();
  hole.moveTo(0, i); hole.lineTo(-i, 0); hole.lineTo(0, -i); hole.lineTo(i, 0); hole.closePath();
  o.holes.push(hole);
  return o;
}

function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let pixelRatio = Math.min(window.devicePixelRatio || 1, small ? 1.6 : 1.75);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x020604, 0.035);
  const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.1, 200);
  camera.position.set(0, 0.6, 13);

  const uniforms = { uTime: { value: 0 }, uSplit: { value: 0 }, uPulse: { value: 1 } };

  /* --------------------------------------------- studio reflections */
  {
    const env = new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `varying vec3 vP; void main(){
        vec3 c = mix(vec3(0.02,0.035,0.03), vec3(0.008,0.012,0.012), smoothstep(-0.3,0.8,vP.y));
        c += vec3(0.05,0.35,0.18) * smoothstep(0.1,-0.9,vP.y) * 0.5;
        gl_FragColor = vec4(c,1.0); }`,
    })));
    const panel = (w, h, color, x, y, z) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
    };
    panel(12, 2, new THREE.Color(3.2, 3.4, 3.3), -5, 9, 7);      // cool key light, top left
    panel(3, 14, new THREE.Color(0.6, 4.5, 2.2), 10, 1, -5);     // emerald rim, back right
    panel(6, 1.5, new THREE.Color(1.6, 1.8, 1.7), 6, 6, 9);      // soft front light
    panel(14, 2, new THREE.Color(0.3, 2.0, 1.0), 0, -9, 4);      // green bounce from the floor
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(env, 0.03).texture;
    pmrem.dispose();
  }

  /* --------------------------------------------------------- backdrop */
  const backdrop = new THREE.Mesh(new THREE.SphereGeometry(80, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `
      uniform float uTime; uniform float uSplit; varying vec3 vP;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<5;i++){ v+=a*noise(p); p=p*2.02+vec2(1.7,9.2); a*=0.5; } return v; }
      void main(){
        vec2 uv = vec2(atan(vP.x, -vP.z), vP.y) * 1.5;
        float mist = smoothstep(0.4, 0.95, fbm(uv * 1.8 + vec2(uTime * 0.02, -uTime * 0.03) + fbm(uv * 3.0 - uTime * 0.02)));
        vec3 col = mix(vec3(0.004,0.012,0.009), vec3(0.01,0.03,0.022), smoothstep(-0.4, 0.5, vP.y));
        col += vec3(0.03,0.16,0.09) * mist * (0.5 + 0.3 * uSplit);
        // light shafts from above
        float shafts = pow(max(0.0, sin(uv.x * 7.0 + 1.3) * sin(uv.x * 3.1 - 0.4)), 6.0) * smoothstep(0.0, 0.7, vP.y);
        col += vec3(0.04,0.22,0.12) * shafts * 0.6;
        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
  scene.add(backdrop);
  scene.add(new THREE.AmbientLight(0x10241a, 0.7));

  /* ---------------------------------------------------- the grid floor */
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `
      uniform float uTime; uniform float uSplit; varying vec3 vW;
      float grid(vec2 p, float w){ vec2 g = abs(fract(p - 0.5) - 0.5) / fwidth(p); return 1.0 - min(min(g.x, g.y) * w, 1.0); }
      void main(){
        vec2 p = vW.xz;
        float d = length(p - vec2(0.0, -2.0));
        float fine = grid(p * 1.0, 1.0) * 0.35;
        float big = grid(p * 0.2, 0.7);
        float sweep = smoothstep(0.0, 0.6, 1.0 - abs(fract(d * 0.08 - uTime * 0.12) - 0.5) * 2.0);
        float fade = exp(-d * 0.07);
        vec3 col = vec3(0.17, 1.0, 0.53) * (fine + big * (0.6 + 0.8 * sweep)) * fade;
        col += vec3(0.06, 0.45, 0.24) * exp(-d * 0.45) * (0.6 + 0.6 * uSplit);   // glow under the sigil
        gl_FragColor = vec4(col, clamp(fade * 1.4, 0.0, 1.0));
      }`,
  }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.7;
  scene.add(floor);

  /* ---------------------------------------------------- the JH sigil */
  const sigil = new THREE.Group();
  scene.add(sigil);

  // Dark polished metal with emerald circuit traces that pulse along it.
  const capMat = new THREE.MeshStandardMaterial({ color: 0x0a100d, metalness: 1.0, roughness: 0.3, envMapIntensity: 1.25 });
  capMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uPulse = uniforms.uPulse;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLocal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uTime; uniform float uPulse; varying vec3 vLocal;
        float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
        float circuit(vec2 p){
          vec2 g = p * 5.5; vec2 id = floor(g), f = fract(g); float h = h2(id);
          float horiz = 1.0 - smoothstep(0.035, 0.075, abs(f.y - 0.5));
          float vert = 1.0 - smoothstep(0.035, 0.075, abs(f.x - 0.5));
          float pad = 1.0 - smoothstep(0.07, 0.12, length(f - 0.5));
          return h > 0.62 ? horiz : (h > 0.32 ? vert : (h > 0.22 ? pad : 0.0));
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float c = circuit(vLocal.xy);
        float flow = smoothstep(0.75, 1.0, fract((vLocal.x * 0.6 + vLocal.y * 0.35) * 0.9 - uTime * 0.35));
        totalEmissiveRadiance += vec3(0.17, 1.0, 0.53) * c * (0.45 + 2.2 * flow) * uPulse;`);
  };
  const edgeMat = new THREE.MeshStandardMaterial({
    color: 0x04140b, emissive: EMERALD, emissiveIntensity: 1.6, metalness: 0.4, roughness: 0.35,
  });

  const LAYERS = 5, THICK = 0.13, GAP = 0.035;
  const letterGeo = new THREE.ExtrudeGeometry([J, Hs], {
    depth: THICK, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.022, bevelSegments: 2, curveSegments: 1,
  });
  letterGeo.computeBoundingBox();
  const bb = letterGeo.boundingBox;
  letterGeo.translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, -THICK / 2);
  const layers = [];
  for (let i = 0; i < LAYERS; i++) {
    const mesh = new THREE.Mesh(letterGeo, [capMat, edgeMat]);
    sigil.add(mesh);
    layers.push(mesh);
  }

  // Diamond frames behind the letters.
  const frameMat = [capMat, new THREE.MeshStandardMaterial({ color: 0x04140b, emissive: EMERALD, emissiveIntensity: 1.2, metalness: 0.4, roughness: 0.35 })];
  const frameGeo = new THREE.ExtrudeGeometry(diamondFrame(3.1, 0.16), { depth: 0.08, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 });
  frameGeo.translate(0, 0, -0.04);
  const diamond = new THREE.Mesh(frameGeo, frameMat);
  diamond.position.z = -0.9;
  sigil.add(diamond);
  const frame2Geo = new THREE.ExtrudeGeometry(diamondFrame(3.7, 0.05), { depth: 0.04, bevelEnabled: false });
  const diamond2 = new THREE.Mesh(frame2Geo, frameMat);
  diamond2.position.z = -1.6;
  diamond2.rotation.z = Math.PI / 4;
  sigil.add(diamond2);

  // Green light between the layers, brighter when they open.
  const innerLight = new THREE.PointLight(0x2bff88, 6, 0, 2);
  sigil.add(innerLight);

  // Light rays bursting from behind the sigil.
  const rays = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `
      uniform float uTime; uniform float uSplit; varying vec2 vUv;
      float hash(float n){ return fract(sin(n) * 43758.5453); }
      void main(){
        vec2 p = vUv - 0.5; float r = length(p); float a = atan(p.y, p.x);
        float k = 22.0; float id = floor((a + 3.14159) / 6.28318 * k);
        float ray = pow(max(0.0, cos((a + 3.14159) / 6.28318 * k * 6.28318)), 18.0) * (0.35 + 0.65 * hash(id));
        ray *= 0.6 + 0.4 * sin(uTime * (0.8 + hash(id + 3.0)) + id);
        float fall = smoothstep(0.5, 0.06, r) * smoothstep(0.02, 0.12, r);
        vec3 col = vec3(0.17, 1.0, 0.53) * ray * fall * (0.22 + 0.25 * uSplit);
        col += vec3(0.1, 0.6, 0.32) * smoothstep(0.32, 0.0, r) * 0.22;
        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
  rays.position.z = -2.2;
  sigil.add(rays);

  /* --------------------------------------------------------- sparks */
  const sparkCount = reduceMotion ? 0 : small ? 280 : 700;
  if (sparkCount) {
    const rand = rng(77);
    const seeds = new Float32Array(sparkCount * 4);
    for (let i = 0; i < sparkCount; i++) {
      seeds[i * 4] = (rand() - 0.5) * 16; seeds[i * 4 + 1] = (rand() - 0.5) * 10 - 2;
      seeds[i * 4 + 2] = rand(); seeds[i * 4 + 3] = 0.4 + rand();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sparkCount * 3), 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
    const sparks = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { uTime: uniforms.uTime, uScale: { value: renderer.getPixelRatio() * window.innerHeight / 900 } },
      vertexShader: `
        attribute vec4 aSeed; uniform float uTime; uniform float uScale; varying float vA;
        void main(){
          float H = 8.0;
          float y = mod(aSeed.z * H + uTime * 0.5 * aSeed.w, H) - 2.7;
          vec3 p = vec3(aSeed.x + sin(uTime * 0.7 + aSeed.z * 30.0) * 0.12, y, aSeed.y);
          vA = smoothstep(-2.7, -2.0, y) * (1.0 - smoothstep(3.0, 5.3, y)) * (0.5 + 0.5 * sin(uTime * 5.0 * aSeed.w + aSeed.z * 50.0));
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = (1.6 + 2.6 * aSeed.w) * uScale * (13.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `varying float vA; void main(){
        float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));
        gl_FragColor = vec4(mix(vec3(0.1,0.9,0.45), vec3(0.75,1.0,0.85), a) * (1.1 + a), a * vA); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    sparks.frustumCulled = false;
    scene.add(sparks);
  }

  /* --------------------------------------------- scroll choreography */
  // [page progress, x, y, z, turn (radians), layers apart 0..1, size]
  const keys = small ? [
    [0.00, 0.0, 2.15, 0, -0.32, 0.0, 0.5],
    [0.12, 0.0, 1.5, -1, -0.55, 0.6, 0.55],
    [0.35, 0.0, 0.6, -2.5, -0.65, 1.0, 0.62],
    [0.65, 0.0, 0.2, -2.5, 0.6, 0.85, 0.6],
    [0.90, 0.0, 1.6, -1, 0.4, 0.4, 0.5],
    [1.00, 0.0, 2.3, 0, -0.2, 0.0, 0.44],
  ] : [
    [0.00, 3.7, 0.3, 0, -0.42, 0.0, 0.78],
    [0.12, 3.2, 0.2, -1, -0.6, 0.6, 0.82],
    [0.35, 0.6, 0.2, -3, -0.7, 1.0, 0.95],
    [0.65, -3.0, 0.3, -2, 0.6, 0.85, 0.9],
    [0.90, 3.3, 1.0, -1, 0.35, 0.35, 0.74],
    [1.00, 3.6, 1.2, 0, -0.35, 0.0, 0.68],
  ];
  function pose(p) {
    let i = 0;
    while (i < keys.length - 2 && p > keys[i + 1][0]) i++;
    const a = keys[i], b = keys[i + 1];
    const t = smooth(a[0], b[0], p);
    return a.map((v, k) => v + (b[k] - v) * t);
  }

  let target = 0, progress = 0;
  function readScroll() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    target = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
  }
  window.addEventListener('scroll', readScroll, { passive: true });
  readScroll();
  progress = target;

  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  }
  window.addEventListener('resize', resize);

  /* ------------------------------------------------------ render loop */
  const clock = new THREE.Clock();
  let frames = 0, slowFrames = 0, ready = false;

  function frame() {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const dt = Math.min(clock.getDelta(), 0.1);
    const t = clock.elapsedTime;
    uniforms.uTime.value = reduceMotion ? 6 : t;

    progress += (target - progress) * (1 - Math.exp(-dt * 3.0));
    pointer.sx += (pointer.x - pointer.sx) * (1 - Math.exp(-dt * 2.5));
    pointer.sy += (pointer.y - pointer.sy) * (1 - Math.exp(-dt * 2.5));

    const [, x, y, z, turn, split, size] = pose(progress);
    const bob = reduceMotion ? 0 : Math.sin(t * 0.8) * 0.07;
    sigil.position.set(x, y + bob, z);
    sigil.scale.setScalar(size);
    sigil.rotation.set(-0.08 + pointer.sy * 0.18 + (reduceMotion ? 0 : Math.sin(t * 0.35) * 0.04),
      turn + pointer.sx * 0.3 + (reduceMotion ? 0 : Math.sin(t * 0.25) * 0.08), 0);
    uniforms.uSplit.value = split;

    // the layers slide apart along their depth, each with its own small turn
    const mid = (LAYERS - 1) / 2;
    layers.forEach((m, i) => {
      const k = i - mid;
      const wave = reduceMotion ? 0 : Math.sin(t * 1.1 + i * 0.9) * 0.06 * split;
      m.position.set(k * 0.5 * split, k * 0.28 * split + wave, k * (THICK + GAP) + k * 0.75 * split);
      m.rotation.set(0, k * 0.06 * split, k * 0.04 * split);
    });
    diamond.rotation.z = (reduceMotion ? 0 : t * 0.12) + split * 0.6;
    diamond.position.z = -0.9 - split * 2.4;
    diamond2.rotation.z = Math.PI / 4 - (reduceMotion ? 0 : t * 0.07) - split * 0.4;
    diamond2.position.z = -1.6 - split * 3.2;
    innerLight.intensity = 4 + split * 26;
    uniforms.uPulse.value = 0.85 + 0.15 * Math.sin(t * 2.0);

    camera.position.x = pointer.sx * 0.4;
    camera.position.y = 0.6 - pointer.sy * 0.25;
    camera.lookAt(0, 0, -1);

    root.style.setProperty('--veil', (0.1 + 0.4 * smooth(0.02, 0.14, progress)).toFixed(3));
    renderer.render(scene, camera);
    if (!ready) { ready = true; root.classList.add('scene-ready'); }

    frames++;
    if (dt > 0.045) slowFrames++;
    if (frames === 120) {
      if (slowFrames > 50 && pixelRatio > 1) { pixelRatio = 1; renderer.setPixelRatio(1); resize(); }
      frames = 0; slowFrames = 0;
    }
  }
  frame();
}

try {
  start();
} catch (err) {
  root.classList.add('no-webgl');
  console.warn('3D background disabled:', err);
}
