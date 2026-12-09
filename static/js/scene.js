/* ==========================================================================
   Midnight city — the 3D background of the portfolio.

   A procedurally built night skyline (Three.js), with rain, distant
   lightning, moving traffic and a glowing AI core floating over the city.
   Scrolling the page flies the camera down into the streets; the mouse
   adds a little parallax. Everything is generated in code — no models or
   images to download apart from three.js itself (static/vendor/).
   ========================================================================== */
import * as THREE from '../vendor/three.module.min.js';

const root = document.documentElement;
const canvas = document.getElementById('scene');
const flashEl = document.getElementById('flash');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = Math.min(window.innerWidth, window.innerHeight) < 700;

// A seeded random generator, so the city looks the same on every visit.
function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !small, powerPreference: 'high-performance' });
  let pixelRatio = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const fogColor = new THREE.Color(0x070b13);
  scene.fog = new THREE.FogExp2(fogColor, small ? 0.0125 : 0.0105);

  const camera = new THREE.PerspectiveCamera(small ? 62 : 55, window.innerWidth / window.innerHeight, 0.5, 1200);

  const uniforms = { uTime: { value: 0 }, uFlash: { value: 0 } };

  /* ------------------------------------------------------------- sky */
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(900, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform float uTime; uniform float uFlash;
        varying vec3 vDir;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
        }
        float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
        void main() {
          float h = clamp(vDir.y, -0.2, 1.0);
          vec3 zenith = vec3(0.006, 0.010, 0.022);
          vec3 horizon = vec3(0.045, 0.075, 0.125);
          vec3 col = mix(horizon, zenith, smoothstep(0.0, 0.5, h));
          col += vec3(0.08, 0.11, 0.16) * exp(-abs(h) * 16.0);          // city glow on the horizon
          vec2 uv = vDir.xz / max(vDir.y + 0.22, 0.06);
          float c = fbm(uv * 1.3 + vec2(uTime * 0.010, uTime * 0.004));
          float clouds = smoothstep(0.42, 0.88, c) * smoothstep(-0.02, 0.22, h);
          col = mix(col, vec3(0.06, 0.085, 0.12), clouds * 0.6);
          col += vec3(0.45, 0.55, 0.75) * uFlash * (0.25 + clouds * 1.1) * smoothstep(-0.05, 0.35, h);
          gl_FragColor = vec4(col, 1.0);
        }`,
    })
  );
  scene.add(sky);

  /* ------------------------------------------------------------ lights */
  const hemi = new THREE.HemisphereLight(0x2a3d5c, 0x05070b, 0.9);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0x8fb4ff, 0.55);
  key.position.set(-60, 120, 40);
  scene.add(key);

  /* --------------------------------------------------------- buildings */
  // Window texture: a tile of windows, some lit (warm or cool), most dark.
  function windowTexture(seed) {
    const rand = rng(seed);
    const cols = 32, rows = 64, cell = 8;
    const c = document.createElement('canvas');
    c.width = cols * cell; c.height = rows * cell;
    const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
    for (let y = 0; y < rows; y++) {
      const floorLit = rand() < 0.16 ? 0.45 : 0.12;            // some floors are busier
      for (let x = 0; x < cols; x++) {
        if (rand() > floorLit) continue;
        const r = rand();
        const col = r < 0.62 ? [255, 196, 120] : r < 0.9 ? [190, 220, 255] : [110, 215, 255];
        const b = 0.35 + rand() * 0.65;
        g.fillStyle = `rgb(${col.map(v => Math.round(v * b)).join(',')})`;
        g.fillRect(x * cell + 2, y * cell + 2, cell - 4, cell - 3);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return tex;
  }

  const sideMat = new THREE.MeshStandardMaterial({
    color: 0x0c121c, roughness: 0.55, metalness: 0.55,
    emissive: 0xffffff, emissiveMap: windowTexture(7), emissiveIntensity: 1.15,
  });
  // Windows are placed by world size (not stretched with the building):
  // the texture coordinates come from each instance's own position.
  sideMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      #if defined( USE_INSTANCING ) && defined( USE_EMISSIVEMAP )
        vec4 bp = instanceMatrix * vec4( position, 1.0 );
        float u = abs( normal.x ) > 0.5 ? bp.z : bp.x;
        vEmissiveMapUv = vec2( u / 34.0, bp.y / 68.0 );
      #endif
    `);
  };
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x070a10, roughness: 0.9, metalness: 0.2 });
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  boxGeo.translate(0, 0.5, 0);
  // BoxGeometry faces: +x, -x, +y (roof), -y, +z, -z
  const materials = [sideMat, sideMat, roofMat, roofMat, sideMat, sideMat];

  const rand = rng(2026);
  const corePos = new THREE.Vector3(small ? 0 : 30, small ? 88 : 50, -60);   // where the AI core floats
  const buildings = [];
  const BLOCK = 16, STREET = 7, STEP = BLOCK + STREET;
  const spanX = small ? 6 : 9, nearZ = 2, farZ = small ? -22 : -28;
  for (let ix = -spanX; ix <= spanX; ix++) {
    for (let iz = farZ; iz <= nearZ; iz++) {
      if (ix === 0) continue;                                    // the main avenue the camera flies along
      const cx = ix * STEP, cz = iz * STEP;
      const centre = Math.exp(-Math.abs(ix) / 4) * (iz < -6 ? 1.0 : 0.6);
      const lots = rand() < 0.35 ? 1 : rand() < 0.6 ? 2 : 4;
      for (let k = 0; k < lots; k++) {
        let w = BLOCK, d = BLOCK, ox = 0, oz = 0;
        if (lots === 2) { w = BLOCK / 2 - 1; ox = (k ? 1 : -1) * BLOCK / 4; }
        if (lots === 4) { w = d = BLOCK / 2 - 1; ox = (k % 2 ? 1 : -1) * BLOCK / 4; oz = (k > 1 ? 1 : -1) * BLOCK / 4; }
        w *= 0.78 + rand() * 0.2; d *= 0.78 + rand() * 0.2;
        let h = 6 + Math.pow(rand(), 2.3) * (55 + centre * 95);
        // keep the sky around the core clear
        if (Math.hypot(cx + ox - corePos.x, cz + oz - corePos.z) < 34) h = Math.min(h, 24);
        buildings.push({ x: cx + ox, z: cz + oz, w, d, h });
      }
    }
  }
  // A ring of very tall towers far away, for the skyline.
  for (let i = 0; i < (small ? 26 : 44); i++) {
    const a = (i / (small ? 26 : 44)) * Math.PI * 1.2 - Math.PI * 1.1;
    const r = 520 + rand() * 120;
    buildings.push({ x: Math.cos(a) * r, z: Math.sin(a) * r - 200, w: 18 + rand() * 20, d: 18 + rand() * 20, h: 60 + rand() * 170 });
  }

  const city = new THREE.InstancedMesh(boxGeo, materials, buildings.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), tint = new THREE.Color();
  buildings.forEach((b, i) => {
    m.compose(new THREE.Vector3(b.x, 0, b.z), q, new THREE.Vector3(b.w, b.h, b.d));
    city.setMatrixAt(i, m);
    tint.setHSL(0.6, 0.15 + rand() * 0.1, 0.5 + rand() * 0.5);
    city.setColorAt(i, tint);
  });
  city.instanceMatrix.needsUpdate = true;
  scene.add(city);

  /* ----------------------------------------------- rooftop warning lights */
  const beacons = buildings.filter(b => b.h > 70);
  const beaconGeo = new THREE.BufferGeometry();
  beaconGeo.setAttribute('position', new THREE.Float32BufferAttribute(beacons.flatMap(b => [b.x, b.h + 1.2, b.z]), 3));
  beaconGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(beacons.map(() => rand() * 6.28), 1));
  const pointsVertex = `
    attribute float aPhase;
    uniform float uTime; uniform float uSize;
    varying float vGlow;
    void main() {
      vGlow = 0.35 + 0.65 * smoothstep(0.6, 1.0, sin(uTime * 2.2 + aPhase));
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = uSize * (300.0 / -mv.z);
      gl_Position = projectionMatrix * mv;
    }`;
  const glowFragment = `
    uniform vec3 uColor;
    varying float vGlow;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.0, d);
      gl_FragColor = vec4(uColor * (0.6 + a), a * vGlow);
    }`;
  scene.add(new THREE.Points(beaconGeo, new THREE.ShaderMaterial({
    uniforms: { uTime: uniforms.uTime, uSize: { value: 5.5 }, uColor: { value: new THREE.Color(1.0, 0.16, 0.14) } },
    vertexShader: pointsVertex, fragmentShader: glowFragment,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  })));

  /* ---------------------------------------------------------- the ground */
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(2400, 2400),
    new THREE.MeshStandardMaterial({ color: 0x06090f, roughness: 0.35, metalness: 0.75 })
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  // Glowing lane lines along the main avenue.
  const laneGeo = new THREE.BufferGeometry();
  const lanes = [];
  for (const x of [-STEP / 2 + 1.2, STEP / 2 - 1.2]) lanes.push(x, 0.05, 60, x, 0.05, farZ * STEP - 40);
  for (let z = 40; z > farZ * STEP; z -= 9) lanes.push(0, 0.05, z, 0, 0.05, z - 4);
  laneGeo.setAttribute('position', new THREE.Float32BufferAttribute(lanes, 3));
  scene.add(new THREE.LineSegments(laneGeo, new THREE.LineBasicMaterial({ color: 0x3a8fc0, transparent: true, opacity: 0.55 })));

  /* ------------------------------------------------------------- traffic */
  // Each car is a light that slides along a street (headlights come towards
  // you, tail lights go away). Moved on the GPU, so it costs nothing.
  const cars = small ? 70 : 140;
  const carGeo = new THREE.BufferGeometry();
  const carPos = [], carData = [];
  const streets = [0, -1.5 * STEP, 1.5 * STEP, -3.5 * STEP, 3.5 * STEP];   // the avenue and 4 side streets
  for (let i = 0; i < cars; i++) {
    const street = streets[Math.floor(rand() * streets.length)];
    const away = rand() < 0.5;
    const laneX = street + (away ? -1 : 1) * (street === 0 ? 2.6 : 1.4);
    carPos.push(laneX, 0.9, 0);
    carData.push(rand() * 700, (away ? -1 : 1) * (14 + rand() * 16), away ? 1 : 0);
  }
  carGeo.setAttribute('position', new THREE.Float32BufferAttribute(carPos, 3));
  carGeo.setAttribute('aCar', new THREE.Float32BufferAttribute(carData, 3));
  scene.add(new THREE.Points(carGeo, new THREE.ShaderMaterial({
    uniforms: { uTime: uniforms.uTime },
    vertexShader: `
      attribute vec3 aCar;
      uniform float uTime;
      varying vec3 vCol;
      void main() {
        float len = 700.0;
        float z = mod(aCar.x + uTime * aCar.y, len) - len + 60.0;
        vCol = aCar.z > 0.5 ? vec3(1.0, 0.18, 0.12) : vec3(1.0, 0.86, 0.62);
        vec4 mv = modelViewMatrix * vec4(position.x, position.y, z, 1.0);
        gl_PointSize = 3.2 * (300.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec3 vCol;
      void main() {
        float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));
        gl_FragColor = vec4(vCol * (0.7 + a), a);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  })));

  /* ------------------------------------------------------------- AI core */
  const core = new THREE.Group();
  core.position.copy(corePos);
  core.scale.setScalar(small ? 0.8 : 1);
  const shell = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(7, 1)),
    new THREE.LineBasicMaterial({ color: 0x8fe0ff, transparent: true, opacity: 0.9, fog: false })
  );
  const shell2 = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.OctahedronGeometry(10, 0)),
    new THREE.LineBasicMaterial({ color: 0x59d0ff, transparent: true, opacity: 0.35, fog: false })
  );
  const heart = new THREE.Mesh(
    new THREE.IcosahedronGeometry(3.4, 4),
    new THREE.ShaderMaterial({
      uniforms, fog: false, transparent: true,
      vertexShader: `
        varying vec3 vN; varying vec3 vV;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform float uTime;
        varying vec3 vN; varying vec3 vV;
        void main() {
          float f = pow(1.0 - max(dot(vN, vV), 0.0), 2.0);
          float pulse = 0.75 + 0.25 * sin(uTime * 1.6);
          vec3 col = mix(vec3(0.75, 0.93, 1.0), vec3(0.25, 0.75, 1.0), f) * (1.1 + f * 1.6) * pulse;
          gl_FragColor = vec4(col, 0.9);
        }`,
    })
  );
  // Soft halo behind the core.
  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = haloCanvas.height = 128;
  const hg = haloCanvas.getContext('2d');
  const grd = hg.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(140,220,255,0.75)');
  grd.addColorStop(0.25, 'rgba(89,208,255,0.25)');
  grd.addColorStop(1, 'rgba(89,208,255,0)');
  hg.fillStyle = grd; hg.fillRect(0, 0, 128, 128);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(haloCanvas), transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, fog: false,
  }));
  halo.scale.set(46, 46, 1);
  // Orbiting data particles.
  const orbitCount = 260;
  const orbitPos = [];
  for (let i = 0; i < orbitCount; i++) {
    const a = rand() * Math.PI * 2, r = 12 + rand() * 4, y = (rand() - 0.5) * 1.6;
    orbitPos.push(Math.cos(a) * r, y, Math.sin(a) * r);
  }
  const orbitGeo = new THREE.BufferGeometry();
  orbitGeo.setAttribute('position', new THREE.Float32BufferAttribute(orbitPos, 3));
  const orbit = new THREE.Points(orbitGeo, new THREE.PointsMaterial({
    color: 0x9fe6ff, size: 0.35, transparent: true, opacity: 0.85, depthWrite: false,
    blending: THREE.AdditiveBlending, fog: false,
  }));
  orbit.rotation.x = 0.42;
  const coreLight = new THREE.PointLight(0x59d0ff, 900, 160, 2);
  core.add(halo, shell2, shell, heart, orbit, coreLight);
  scene.add(core);

  /* ---------------------------------------------------------------- rain */
  const drops = reduceMotion ? 0 : small ? 900 : 1800;
  const rainGeo = new THREE.BufferGeometry();
  const rainSeed = [], rainEnd = [], rainPos = [];
  for (let i = 0; i < drops; i++) {
    const x = (rand() - 0.5) * 120, z = (rand() - 0.5) * 120 - 20, p = rand();
    for (const e of [0, 1]) { rainSeed.push(x, z, p); rainEnd.push(e); rainPos.push(0, 0, 0); }
  }
  rainGeo.setAttribute('position', new THREE.Float32BufferAttribute(rainPos, 3));
  rainGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(rainSeed, 3));
  rainGeo.setAttribute('aEnd', new THREE.Float32BufferAttribute(rainEnd, 1));
  const rainUniforms = { uTime: uniforms.uTime, uOrigin: { value: new THREE.Vector3() }, uFlash: uniforms.uFlash };
  const rain = new THREE.LineSegments(rainGeo, new THREE.ShaderMaterial({
    uniforms: rainUniforms,
    vertexShader: `
      attribute vec3 aSeed; attribute float aEnd;
      uniform float uTime; uniform vec3 uOrigin;
      varying float vA;
      void main() {
        float H = 80.0;
        float y = mod(aSeed.z * H - uTime * 42.0, H) - H * 0.45;
        vec3 p = uOrigin + vec3(aSeed.x + aEnd * 0.35, y - aEnd * 1.8, aSeed.y);
        vA = 1.0 - aEnd;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform float uFlash;
      varying float vA;
      void main() { gl_FragColor = vec4(vec3(0.68, 0.78, 0.92), (0.16 + uFlash * 0.4) * (0.3 + vA)); }`,
    transparent: true, depthWrite: false,
  }));
  rain.frustumCulled = false;
  if (drops) scene.add(rain);

  /* ------------------------------------------------------ camera path */
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const camPath = new THREE.CatmullRomCurve3([
    V(-6, 64, 80), V(-2, 50, 20), V(6, 32, -40), V(-5, 17, -120), V(4, 10, -200), V(-3, 12, -280), V(0, 36, -350),
  ]);
  const lookPath = new THREE.CatmullRomCurve3([
    V(small ? 0 : -28, small ? 40 : 44, -60), V(4, 38, -90), V(0, 22, -140), V(0, 12, -220), V(0, 9, -300), V(0, 18, -380), V(0, 55, -470),
  ]);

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

  /* --------------------------------------------------------- lightning */
  let nextFlash = 4 + Math.random() * 6, flashStart = -10;
  function flashLevel(t) {
    const s = t - flashStart;
    if (s < 0 || s > 0.9) return 0;
    // two quick strikes and a fading glow
    return Math.max(Math.exp(-s * 18) * 1.0, s > 0.16 ? Math.exp(-(s - 0.16) * 9) * 0.75 : 0);
  }

  /* ------------------------------------------------------- render loop */
  const clock = new THREE.Clock();
  const camPos = new THREE.Vector3(), lookAt = new THREE.Vector3();
  let frames = 0, slowFrames = 0, ready = false;

  function frame() {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const dt = Math.min(clock.getDelta(), 0.1);
    const t = clock.elapsedTime;
    uniforms.uTime.value = reduceMotion ? 0 : t;

    // smooth scroll + mouse
    progress += (target - progress) * (1 - Math.exp(-dt * 3.5));
    pointer.sx += (pointer.x - pointer.sx) * (1 - Math.exp(-dt * 2.5));
    pointer.sy += (pointer.y - pointer.sy) * (1 - Math.exp(-dt * 2.5));

    camPath.getPointAt(progress, camPos);
    lookPath.getPointAt(Math.min(1, progress + 0.02), lookAt);
    camPos.x += pointer.sx * 4; camPos.y -= pointer.sy * 2.5;
    camera.position.copy(camPos);
    camera.lookAt(lookAt);
    sky.position.copy(camPos);
    rainUniforms.uOrigin.value.set(camPos.x, camPos.y, camPos.z);

    // the core turns slowly and bobs
    if (!reduceMotion) {
      shell.rotation.y += dt * 0.25; shell.rotation.x += dt * 0.08;
      shell2.rotation.y -= dt * 0.12; shell2.rotation.z += dt * 0.05;
      orbit.rotation.y += dt * 0.35;
      core.position.y = corePos.y + Math.sin(t * 0.8) * 1.2;
    }

    // lightning
    let f = 0;
    if (!reduceMotion) {
      if (t > nextFlash) { flashStart = t; nextFlash = t + 7 + Math.random() * 10; }
      f = flashLevel(t);
    }
    uniforms.uFlash.value = f;
    hemi.intensity = 0.9 + f * 2.2;
    if (flashEl) flashEl.style.opacity = (f * 0.22).toFixed(3);

    // darker veil once the content starts, so the text stays easy to read
    root.style.setProperty('--veil', (0.12 + 0.38 * THREE.MathUtils.smoothstep(progress, 0.02, 0.14)).toFixed(3));

    renderer.render(scene, camera);

    if (!ready) { ready = true; root.classList.add('scene-ready'); }

    // If the device struggles, render fewer pixels.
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
  // No WebGL (very old device or disabled): the CSS night-sky gradient stays.
  root.classList.add('no-webgl');
  console.warn('3D background disabled:', err);
}
