/* ==========================================================================
   Molten core — the 3D background of the portfolio.

   A crystal of dark polished metal with glowing molten seams, a burning
   core inside, rising embers and drifting smoke. Scrolling the page breaks
   the crystal into floating shards that turn in the light, and it comes
   back together at the end. Everything is generated in code (three.js,
   served from static/vendor/), with no models or images to download.
   ========================================================================== */
import * as THREE from '../vendor/three.module.min.js';

const root = document.documentElement;
const canvas = document.getElementById('scene');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = Math.min(window.innerWidth, window.innerHeight) < 700;

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let pixelRatio = Math.min(window.devicePixelRatio || 1, small ? 1.6 : 1.75);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.1, 200);
  camera.position.set(0, 0, 12);

  const uniforms = { uTime: { value: 0 }, uExplode: { value: 0 }, uHeat: { value: 1 } };

  /* ------------------------------------------- reflections (studio light) */
  // A small "photo studio" is rendered once into an environment map, so the
  // metal shards have soft, realistic reflections to show.
  {
    const env = new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `varying vec3 vP; void main(){
        float h = vP.y;
        vec3 c = mix(vec3(0.05,0.03,0.02), vec3(0.01,0.012,0.02), smoothstep(-0.3,0.8,h));
        c += vec3(0.5,0.18,0.04) * smoothstep(0.2,-0.9,h) * 0.6;   // warm glow from below
        gl_FragColor = vec4(c,1.0); }`,
    })));
    const panel = (w, h, color, pos) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
      m.position.copy(pos); m.lookAt(0, 0, 0); env.add(m);
    };
    panel(10, 4, new THREE.Color(7.0, 6.4, 5.8), new THREE.Vector3(-6, 9, 6));     // key light, top left
    panel(8, 3, new THREE.Color(3.0, 2.8, 2.6), new THREE.Vector3(5, 7, 9));       // soft front light
    panel(3, 12, new THREE.Color(6.0, 2.2, 0.6), new THREE.Vector3(9, 1, -6));     // hot rim, back right
    panel(6, 6, new THREE.Color(0.35, 0.5, 0.9), new THREE.Vector3(-10, -2, 2));   // cool fill, left
    panel(14, 2, new THREE.Color(2.5, 0.9, 0.25), new THREE.Vector3(0, -9, 4));    // floor bounce
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(env, 0.035).texture;
    pmrem.dispose();
  }

  /* ---------------------------------------------------------- background */
  const backdrop = new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `
      uniform float uTime; uniform float uExplode; varying vec3 vP;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<5;i++){ v+=a*noise(p); p=p*2.02+vec2(1.7,9.2); a*=0.5; } return v; }
      void main(){
        vec2 uv = vec2(atan(vP.x, -vP.z), vP.y) * 1.6;
        float smoke = fbm(uv * 1.4 + vec2(uTime * 0.025, -uTime * 0.04));
        smoke = smoothstep(0.35, 0.95, fbm(uv * 2.0 + smoke * 1.6 - vec2(0.0, uTime * 0.05)));
        vec3 col = mix(vec3(0.012,0.008,0.008), vec3(0.03,0.016,0.012), smoothstep(-0.6, 0.6, vP.y));
        col += vec3(0.20,0.06,0.02) * smoke * (0.35 + 0.35 * uExplode);
        col += vec3(0.25,0.08,0.02) * exp(-length(vP.xy - vec2(0.0,-0.2)) * 2.6) * 0.35;
        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
  scene.add(backdrop);

  scene.add(new THREE.AmbientLight(0x2a1a14, 0.6));

  /* ------------------------------------------------------- the crystal */
  const core = new THREE.Group();
  scene.add(core);
  const R = 1.65;

  // Every face of the crystal is its own shard, so it can fly apart.
  const base = new THREE.IcosahedronGeometry(R, small ? 3 : 5).toNonIndexed();
  const pos = base.getAttribute('position');
  const faces = pos.count / 3;
  const centroid = new Float32Array(pos.count * 3), rand3 = new Float32Array(pos.count * 3), bary = new Float32Array(pos.count * 3);
  const rand = rng(2026);
  for (let f = 0; f < faces; f++) {
    let cx = 0, cy = 0, cz = 0;
    for (let k = 0; k < 3; k++) { cx += pos.getX(f * 3 + k); cy += pos.getY(f * 3 + k); cz += pos.getZ(f * 3 + k); }
    cx /= 3; cy /= 3; cz /= 3;
    const r1 = rand(), r2 = rand(), r3 = rand();
    for (let k = 0; k < 3; k++) {
      const i = (f * 3 + k) * 3;
      centroid[i] = cx; centroid[i + 1] = cy; centroid[i + 2] = cz;
      rand3[i] = r1; rand3[i + 1] = r2; rand3[i + 2] = r3;
      bary[i] = k === 0 ? 1 : 0; bary[i + 1] = k === 1 ? 1 : 0; bary[i + 2] = k === 2 ? 1 : 0;
    }
  }
  base.setAttribute('aCentroid', new THREE.BufferAttribute(centroid, 3));
  base.setAttribute('aRand', new THREE.BufferAttribute(rand3, 3));
  base.setAttribute('aBary', new THREE.BufferAttribute(bary, 3));

  const shardMat = new THREE.MeshStandardMaterial({
    color: 0x221814, metalness: 0.95, roughness: 0.18, flatShading: true, envMapIntensity: 1.9,
    side: THREE.DoubleSide,
  });
  shardMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uExplode = uniforms.uExplode;
    shader.uniforms.uHeat = uniforms.uHeat;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uTime; uniform float uExplode;
        attribute vec3 aCentroid; attribute vec3 aRand; attribute vec3 aBary;
        varying vec3 vBary; varying vec3 vRand; varying float vOut;
        vec3 rotAxis(vec3 v, vec3 a, float ang){ float s = sin(ang), c = cos(ang); return v*c + cross(a, v)*s + a*dot(a, v)*(1.0 - c); }`)
      .replace('#include <begin_vertex>', `
        float e = uExplode * (0.55 + aRand.x * 0.9);
        vec3 dir = normalize(aCentroid);
        vec3 axis = normalize(aRand * 2.0 - 1.0 + vec3(0.001));
        float ang = e * (aRand.y * 2.0 - 1.0) * 4.0 + e * uTime * (0.15 + aRand.z * 0.35);
        float drift = sin(uTime * (0.6 + aRand.z) + aRand.x * 6.283) * 0.08 * e;
        vec3 transformed = aCentroid + rotAxis(position - aCentroid, axis, ang)
                         + dir * e * (1.4 + aRand.z * 3.2) + dir * drift;
        vBary = aBary; vRand = aRand; vOut = e;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uTime; uniform float uHeat;
        varying vec3 vBary; varying vec3 vRand; varying float vOut;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float edge = min(vBary.x, min(vBary.y, vBary.z));
        float seam = 1.0 - smoothstep(0.0, 0.045, edge);
        float pulse = 0.55 + 0.45 * sin(uTime * (1.2 + vRand.y * 1.8) + vRand.x * 40.0);
        float hot = seam * (0.35 + 0.65 * pulse) * (0.45 + 0.55 * vRand.z) * uHeat;
        vec3 molten = mix(vec3(1.0, 0.22, 0.03), vec3(1.0, 0.68, 0.22), pulse * vRand.z);
        totalEmissiveRadiance += molten * hot * (2.6 + vOut * 1.4);`);
  };
  const shards = new THREE.Mesh(base, shardMat);
  shards.frustumCulled = false;
  core.add(shards);

  // The burning heart, seen through the seams and when the shards open.
  const heart = new THREE.Mesh(new THREE.SphereGeometry(R * 0.7, small ? 48 : 96, small ? 24 : 48), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      uniform float uTime; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
      float noise(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x), mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x), f.y),
                   mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x), mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x), f.y), f.z); }
      float fbm(vec3 p){ float v=0.0, a=0.5; for(int i=0;i<5;i++){ v+=a*noise(p); p*=2.03; a*=0.5; } return v; }
      void main(){
        vec3 p = vP * 1.6 + vec3(0.0, uTime * 0.25, uTime * 0.12);
        float n = fbm(p + fbm(p * 1.7 - uTime * 0.2));
        float f = pow(1.0 - max(dot(vN, vV), 0.0), 2.0);
        vec3 col = mix(vec3(0.35, 0.03, 0.01), vec3(1.0, 0.35, 0.04), smoothstep(0.35, 0.7, n));
        col = mix(col, vec3(1.0, 0.85, 0.45), smoothstep(0.68, 0.9, n));
        col *= 1.6 + f * 2.0;
        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
  core.add(heart);
  const heartLight = new THREE.PointLight(0xff6a1a, 40, 0, 2);
  core.add(heartLight);

  // Glow around the crystal.
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = glowCanvas.height = 256;
  {
    const g = glowCanvas.getContext('2d');
    const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grd.addColorStop(0, 'rgba(255,150,60,0.55)'); grd.addColorStop(0.3, 'rgba(255,90,20,0.18)'); grd.addColorStop(1, 'rgba(255,60,10,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(glowCanvas), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  glow.scale.setScalar(R * 6);
  glow.renderOrder = -1;
  core.add(glow);

  /* ---------------------------------------------------------------- embers */
  const emberCount = reduceMotion ? 0 : small ? 260 : 620;
  if (emberCount) {
    const seeds = new Float32Array(emberCount * 4);
    for (let i = 0; i < emberCount; i++) {
      seeds[i * 4] = rand() * Math.PI * 2; seeds[i * 4 + 1] = 1.2 + rand() * 5.5;
      seeds[i * 4 + 2] = rand(); seeds[i * 4 + 3] = 0.4 + rand();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(emberCount * 3), 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
    const embers = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { uTime: uniforms.uTime, uScale: { value: renderer.getPixelRatio() * window.innerHeight / 900 } },
      vertexShader: `
        attribute vec4 aSeed; uniform float uTime; uniform float uScale; varying float vA;
        void main(){
          float H = 9.0;
          float y = mod(aSeed.z * H + uTime * 0.45 * aSeed.w, H) - H * 0.5;
          float a = aSeed.x + uTime * 0.12 * aSeed.w + y * 0.25;
          vec3 p = vec3(cos(a) * aSeed.y, y, sin(a) * aSeed.y - 1.5);
          p.x += sin(uTime * 1.3 + aSeed.x * 7.0) * 0.15;
          vA = smoothstep(-H * 0.5, -H * 0.3, y) * (1.0 - smoothstep(H * 0.2, H * 0.5, y))
             * (0.55 + 0.45 * sin(uTime * 6.0 * aSeed.w + aSeed.x * 20.0));
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = (2.0 + 3.0 * aSeed.w) * uScale * (12.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `varying float vA; void main(){
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(mix(vec3(1.0,0.3,0.05), vec3(1.0,0.8,0.4), a) * (1.2 + a), a * vA); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    embers.frustumCulled = false;
    core.add(embers);
  }

  /* --------------------------------------------------- scroll choreography */
  // [page progress, x, y, z, how far apart the shards are, size]
  const keys = small ? [
    [0.00, 0.0, 2.1, 0, 0.03, 0.62],
    [0.12, 0.0, 1.3, -1, 0.5, 0.78],
    [0.35, 0.0, 0.2, -3, 1.0, 0.9],
    [0.65, 0.0, -0.4, -2.5, 0.85, 0.85],
    [0.90, 0.0, 0.6, -1, 0.45, 0.82],
    [1.00, 0.0, 1.2, 0, 0.06, 0.78],
  ] : [
    [0.00, 3.3, 0.1, 0, 0.03, 1.0],
    [0.12, 2.8, 0.0, -1, 0.5, 1.05],
    [0.35, 0.2, 0.0, -3, 1.0, 1.15],
    [0.65, -2.9, 0.2, -2, 0.85, 1.0],
    [0.90, 2.6, 0.0, -1, 0.45, 1.0],
    [1.00, 2.9, 0.2, 0, 0.06, 0.95],
  ];
  function pose(p) {
    let i = 0;
    while (i < keys.length - 2 && p > keys[i + 1][0]) i++;
    const a = keys[i], b = keys[i + 1];
    const t = smooth(a[0], b[0], p);
    return a.map((v, k) => v + (b[k] - v) * t);
  }

  let target = 0, progress = 0, lastScroll = window.scrollY, spin = 0;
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

  /* ------------------------------------------------------- render loop */
  const clock = new THREE.Clock();
  let frames = 0, slowFrames = 0, ready = false;

  function frame() {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const dt = Math.min(clock.getDelta(), 0.1);
    const t = clock.elapsedTime;
    uniforms.uTime.value = reduceMotion ? 8 : t;

    progress += (target - progress) * (1 - Math.exp(-dt * 3.2));
    pointer.sx += (pointer.x - pointer.sx) * (1 - Math.exp(-dt * 2.5));
    pointer.sy += (pointer.y - pointer.sy) * (1 - Math.exp(-dt * 2.5));

    // a quick scroll gives the crystal an extra turn
    const scrolled = Math.abs(window.scrollY - lastScroll);
    lastScroll = window.scrollY;
    spin += (Math.min(scrolled * 0.004, 0.6) - spin) * (1 - Math.exp(-dt * 4));

    const [, x, y, z, explode, size] = pose(progress);
    core.position.set(x, y + (reduceMotion ? 0 : Math.sin(t * 0.8) * 0.08), z);
    core.scale.setScalar(size);
    uniforms.uExplode.value = explode;
    if (!reduceMotion) {
      core.rotation.y += dt * (0.16 + spin);
      core.rotation.x = Math.sin(t * 0.25) * 0.18 + pointer.sy * 0.25;
      core.rotation.z = pointer.sx * -0.12;
    }
    heartLight.intensity = 30 + explode * 70 + Math.sin(t * 2.3) * 6;
    glow.material.opacity = 0.65 + explode * 0.35;
    camera.position.x = pointer.sx * 0.35;
    camera.position.y = -pointer.sy * 0.25;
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
