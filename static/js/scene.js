/* ==========================================================================
   Mech JH — the 3D background of the portfolio.

   The "JH" monogram is built from a few hundred mechanical parts: dark
   gunmetal armour plates with panel lines, bolts, vents and glowing slits,
   spinning gears, and a green energy core that leaks through the seams.

   When the page opens, the parts fly in from everywhere and lock together
   with a clank: sparks, a flash and a little camera shake. Every section of
   the page has its own shape, and when you scroll into it the plates pop
   out, flip, slide across and slam into the new shape:

     JH (top) -> AI (about) -> star (achievements) -> </> (work)
     -> 3D (3D work) -> magnifier (research) -> JH (contact)

   The look is a film one: a low sun behind the machine, warm rim light on
   the metal, orange sparks, anamorphic lens flares, bloom, film grain and a
   teal/orange grade. Everything is built in code with three.js (served from
   static/vendor/); there are no models or images to download.
   ========================================================================== */
import * as THREE from '../vendor/three.module.min.js';
import { EffectComposer } from '../vendor/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../vendor/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from '../vendor/jsm/postprocessing/ShaderPass.js';
import { cutShape, inset, centroid, area } from './mech-shapes.js';

const root = document.documentElement;
const canvas = document.getElementById('scene');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = Math.min(window.innerWidth, window.innerHeight) < 700;

const PANEL = small ? 0.55 : 0.42;   // rough size of one armour panel
const GAP = 0.03;                    // half the seam between panels
const BASE_D = 0.2, BASE_BEV = 0.018, BASE_BS = 0.012;
const TOP_IN = 0.075, TOP_D = 0.04, TOP_BEV = 0.01;
const BASE_FRONT = BASE_D / 2 + BASE_BEV;
const TOP_FRONT = TOP_D + TOP_BEV;
const EMERALD = new THREE.Color(0x2bff88);

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeInOutQuart = (t) => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2);

// Which shape each part of the page shows.
const SECTION_FORMS = [
  ['.hero', 'jh'], ['#about', 'ai'], ['#achievements', 'star'], ['#work', 'code'],
  ['#three-d', 'threeD'], ['#research', 'research'], ['#contact', 'jh'],
];
const FORM_NAMES = ['jh', 'ai', 'star', 'code', 'threeD', 'research'];

const shapeOf = (pts) => {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return s;
};

function gearShape(R, teeth) {
  const s = new THREE.Shape();
  const r0 = R * 0.78, w = (Math.PI * 2) / teeth;
  for (let k = 0; k < teeth; k++) {
    const a = k * w;
    [[r0, a], [R, a + w * 0.18], [R, a + w * 0.45], [r0, a + w * 0.63]].forEach(([r, ang], j) => {
      const x = Math.cos(ang) * r, y = Math.sin(ang) * r;
      if (k === 0 && j === 0) s.moveTo(x, y); else s.lineTo(x, y);
    });
  }
  s.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, R * 0.3, 0, Math.PI * 2, true);
  s.holes.push(hole);
  return s;
}

// Soft textures for the glow and the horizontal lens flares.
function makeTexture(w, h, fn) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = Math.min(1, fn((x + 0.5) / w * 2 - 1, (y + 0.5) / h * 2 - 1));
      const i = (y * w + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(v * 255);
    }
  }
  g.putImageData(img, 0, 0);
  return new THREE.CanvasTexture(cv);
}

function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  let pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x03090a, 0.03);
  const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.1, 200);
  camera.position.set(0, 0.6, 13);

  // The low sun sits just behind the machine.
  const SUN = (small ? new THREE.Vector3(0.05, 0.21, -1) : new THREE.Vector3(0.36, 0.07, -1)).normalize();
  const uniforms = { uTime: { value: 0 }, uSun: { value: SUN }, uAct: { value: 0 } };

  /* --------------------------------------------- reflections on the metal */
  {
    const env = new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, uniforms,
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `uniform vec3 uSun; varying vec3 vP; void main(){
        vec3 c = mix(vec3(0.03,0.05,0.05), vec3(0.01,0.015,0.02), smoothstep(-0.2,0.8,vP.y));
        c += vec3(0.5,0.22,0.08) * exp(-abs(vP.y - 0.03) * 7.0) * 0.5;
        c += vec3(0.05,0.3,0.16) * smoothstep(0.1,-0.9,vP.y) * 0.4;
        gl_FragColor = vec4(c,1.0); }`,
    })));
    const panel = (w, h, color, pos) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
      m.position.copy(pos); m.lookAt(0, 0, 0); env.add(m);
    };
    panel(7, 3, new THREE.Color(7, 3.6, 1.6), SUN.clone().multiplyScalar(11));          // the sun, warm
    panel(11, 2, new THREE.Color(1.1, 1.9, 2.4), new THREE.Vector3(-5, 9, 6));          // cool sky, top left
    panel(9, 0.6, new THREE.Color(3, 3, 3), new THREE.Vector3(2, 7, 9));                // crisp strip light
    panel(10, 6, new THREE.Color(0.3, 0.36, 0.38), new THREE.Vector3(4, 2, 10));        // soft front fill
    panel(14, 2, new THREE.Color(0.2, 1.4, 0.7), new THREE.Vector3(0, -9, 4));          // green bounce from the floor
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(env, 0.02).texture;
    pmrem.dispose();
  }

  /* ---------------------------------------------------------- the sky */
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(80, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `
      uniform float uTime; uniform vec3 uSun; varying vec3 vP;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<5;i++){ v+=a*noise(p); p=p*2.02+vec2(1.7,9.2); a*=0.5; } return v; }
      void main(){
        vec3 d = normalize(vP);
        vec3 col = mix(vec3(0.010,0.026,0.024), vec3(0.003,0.007,0.009), smoothstep(-0.1, 0.6, d.y));
        col += vec3(0.20,0.085,0.03) * exp(-abs(d.y - 0.02) * 12.0) * 0.14;   // warm horizon
        float s = max(dot(d, uSun), 0.0);
        col += vec3(1.0,0.5,0.2) * pow(s, 14.0) * 0.1;                        // haze around the sun
        col += vec3(1.6,0.95,0.5) * pow(s, 220.0) * 0.32;                     // glow
        col += vec3(3.2,2.4,1.5) * pow(s, 4000.0);                            // the sun itself
        vec2 uv = vec2(atan(d.x, -d.z), d.y) * 1.6;
        float m = smoothstep(0.45, 0.95, fbm(uv * 1.7 + vec2(uTime * 0.015, -uTime * 0.01) + fbm(uv * 3.1 - uTime * 0.015)));
        col += mix(vec3(0.015,0.06,0.05), vec3(0.4,0.17,0.06), pow(s, 14.0)) * m * 0.45;  // smoke, lit warm near the sun
        gl_FragColor = vec4(col, 1.0);
      }`,
  })));

  /* --------------------------------------------------- the wet grid floor */
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `
      uniform float uTime; uniform vec3 uSun; uniform float uAct; varying vec3 vW;
      float grid(vec2 p, float w){ vec2 g = abs(fract(p - 0.5) - 0.5) / fwidth(p); return 1.0 - min(min(g.x, g.y) * w, 1.0); }
      void main(){
        vec2 p = vW.xz;
        float d = length(p - vec2(0.0, -2.0));
        float fine = grid(p, 1.0) * 0.22;
        float big = grid(p * 0.2, 0.7) * 0.6;
        float sweep = smoothstep(0.0, 0.6, 1.0 - abs(fract(d * 0.08 - uTime * 0.12) - 0.5) * 2.0);
        float fade = exp(-d * 0.07);
        vec3 col = vec3(0.12, 0.85, 0.45) * (fine + big * (0.6 + 0.7 * sweep)) * fade * 0.7;
        vec3 R = reflect(normalize(vW - cameraPosition), vec3(0.0, 1.0, 0.0));
        float gl = max(dot(R, uSun), 0.0);
        col += vec3(1.0, 0.5, 0.2) * (pow(gl, 40.0) * 0.45 + pow(gl, 8.0) * 0.05) * fade;   // sun on the wet floor
        col += vec3(0.05, 0.35, 0.2) * exp(-d * 0.45) * (0.5 + uAct);
        gl_FragColor = vec4(col, clamp(fade * 1.4, 0.0, 1.0));
      }`,
  }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.7;
  scene.add(floor);

  /* ------------------------------------------------------------ lights */
  scene.add(new THREE.AmbientLight(0x0e1f1c, 0.6));
  const rim = new THREE.DirectionalLight(0xffb27a, 2.6);
  rim.position.copy(SUN).multiplyScalar(10).add(new THREE.Vector3(0, 2, 0));
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0x8fd0ff, 0.55);
  fill.position.set(-6, 4, 8);
  scene.add(fill);
  const top = new THREE.DirectionalLight(0xffffff, 0.45);
  top.position.set(1, 8, 4);
  scene.add(top);

  /* -------------------------------------------------------- the machine */
  const rand = rng(2026);
  const mech = new THREE.Group();
  scene.add(mech);

  // The body of each panel: dark gunmetal, with worn bright metal on the edges.
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x23292c, metalness: 0.9, roughness: 0.44, envMapIntensity: 1.0 });
  baseMat.onBeforeCompile = (sh) => {
    sh.uniforms.uFront = { value: BASE_FRONT };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLocal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uFront; varying vec3 vLocal;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float side = 1.0 - step(uFront - 0.003, vLocal.z);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 2.2 + 0.05, side * 0.55);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.26, side);`);
  };

  // The raised plate on top of each panel: brushed metal in a few finishes,
  // some with a vent grille, some with a glowing slit.
  const TOP_COLORS = [0x4a5257, 0x343b3f, 0x24352b, 0x7d878d, 0x0f3d27];
  const TOP_WEIGHTS = [0.36, 0.26, 0.2, 0.12, 0.06];
  const topMats = new Map();
  function topMaterial(color, type) {
    const key = color + ':' + type;
    if (topMats.has(key)) return topMats.get(key);
    const m = new THREE.MeshStandardMaterial({ color, metalness: 0.9, roughness: 0.34, envMapIntensity: 1.15 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uniforms.uTime;
      sh.uniforms.uFront = { value: TOP_FRONT };
      sh.uniforms.uType = { value: type };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vLocal;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform float uTime; uniform float uFront; uniform float uType; varying vec3 vLocal;
          float hh(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
          float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
            return mix(mix(hh(i),hh(i+vec2(1,0)),f.x), mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x), f.y); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float front = step(uFront - 0.003, vLocal.z);
          float side = 1.0 - front;
          vec2 q = vLocal.xy;
          float brush = vn(q * vec2(30.0, 700.0));
          float fy = fract(q.y / 0.034);
          float vents = (uType > 0.5 && uType < 1.5) ? front * step(abs(q.x), 0.1) * step(abs(q.y), 0.068)
            * smoothstep(0.3, 0.4, fy) * (1.0 - smoothstep(0.7, 0.8, fy)) : 0.0;
          float slit = (uType > 1.5) ? front * step(abs(q.x), 0.09) * (1.0 - smoothstep(0.012, 0.02, abs(q.y))) : 0.0;
          diffuseColor.rgb *= (0.88 + 0.24 * brush) * (1.0 - 0.85 * vents) * (1.0 - 0.95 * slit);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.8 + 0.05, side * 0.5);`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor = mix(clamp(roughnessFactor * (0.75 + 0.5 * brush) + 0.3 * vents, 0.1, 1.0), 0.25, side);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float pulse = 0.6 + 0.4 * sin(uTime * 2.4 + vLocal.x * 20.0);
          totalEmissiveRadiance += vec3(0.17, 1.0, 0.53) * (slit * 3.5 + vents * 0.9) * pulse;`);
    };
    topMats.set(key, m);
    return m;
  }

  // Cut every shape into panels and build their 3D parts once.
  const forms = {};
  let K = 0;
  for (const name of FORM_NAMES) {
    const { panels, core } = cutShape(name, PANEL, rand);
    const pieces = panels.map((poly) => {
      const [cx, cy] = centroid(poly);
      const local = poly.map(([x, y]) => [x - cx, y - cy]);
      const baseP = inset(local, GAP) || local;
      const topP = inset(local, TOP_IN);
      const base = new THREE.ExtrudeGeometry(shapeOf(baseP), {
        depth: BASE_D, bevelEnabled: true, bevelThickness: BASE_BEV, bevelSize: BASE_BS, bevelSegments: 1, curveSegments: 1,
      });
      base.translate(0, 0, -BASE_D / 2);
      let top = null, bolts = [], gear = 0;
      if (topP && area(topP) > 0.006) {
        top = new THREE.ExtrudeGeometry(shapeOf(topP), {
          depth: TOP_D, bevelEnabled: true, bevelThickness: TOP_BEV, bevelSize: TOP_BEV, bevelSegments: 1, curveSegments: 1,
        });
        const inner = inset(local, TOP_IN + 0.045);
        if (inner && area(topP) > 0.03) {
          const n = Math.min(4, inner.length), step = inner.length / n;
          for (let k = 0; k < n; k++) bolts.push(inner[Math.floor(k * step)]);
        }
        if (area(topP) > 0.05 && rand() < 0.2) gear = Math.min(0.13, Math.sqrt(area(topP)) * 0.3);
      }
      let r = rand(), color = TOP_COLORS[0];
      for (let k = 0; k < TOP_COLORS.length; k++) { if (r < TOP_WEIGHTS[k]) { color = TOP_COLORS[k]; break; } r -= TOP_WEIGHTS[k]; }
      const t = rand(), type = gear ? 0 : t < 0.14 ? 1 : t < 0.27 ? 2 : 0;
      return {
        x: cx, y: cy, z: (rand() - 0.5) * 0.02 + (rand() < 0.14 ? 0.06 : 0),
        rx: (rand() - 0.5) * 0.06, ry: (rand() - 0.5) * 0.06,
        base, top, topMat: top ? topMaterial(color, type) : null, bolts, gear,
      };
    });
    // parts are handed out left to right, so each travels a sensible distance
    pieces.sort((p, q) => (p.x + p.y * 0.23) - (q.x + q.y * 0.23));
    const coreGeo = new THREE.ExtrudeGeometry(core.map((p) => inset(p, GAP + 0.012)).filter(Boolean).map(shapeOf), { depth: 0.06, bevelEnabled: false });
    coreGeo.translate(0, 0, -BASE_D / 2 - 0.05);
    let minX = Infinity, maxX = -Infinity;
    for (const p of pieces) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); }
    forms[name] = { pieces, coreGeo, minX, maxX };
    K = Math.max(K, pieces.length);
  }
  // Which panel of each shape every moving part becomes (-1: tucked away inside).
  for (const name of FORM_NAMES) {
    const f = forms[name], M = f.pieces.length;
    f.slotPiece = new Int16Array(K).fill(-1);
    for (let j = 0; j < M; j++) f.slotPiece[M === 1 ? 0 : Math.round((j * (K - 1)) / (M - 1))] = j;
  }
  canvas.dataset.parts = String(K);

  // The moving parts. Each one swaps to its new panel halfway through a
  // change, while it is shrunk and spinning, so the swap can't be seen.
  const slots = [];
  for (let i = 0; i < K; i++) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(forms.jh.pieces[0].base, baseMat);
    const top = new THREE.Mesh(forms.jh.pieces[0].base, baseMat);
    top.position.z = BASE_FRONT - 0.004;
    g.add(base, top);
    g.visible = false;
    mech.add(g);
    slots.push({ g, base, top, form: null, piece: -1 });
  }
  function setPiece(i, name, j) {
    const s = slots[i];
    if (j < 0 || (s.form === name && s.piece === j)) return;
    s.form = name; s.piece = j;
    const p = forms[name].pieces[j];
    s.base.geometry = p.base;
    if (p.top) { s.top.geometry = p.top; s.top.material = p.topMat; s.top.visible = true; } else s.top.visible = false;
  }

  // Bolts on the plates and gears set into some of them.
  const BOLT_Z = BASE_FRONT - 0.004 + TOP_FRONT;
  const boltGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.018, 6);
  boltGeo.rotateX(Math.PI / 2);
  boltGeo.translate(0, 0, 0.007);
  const bolts = new THREE.InstancedMesh(boltGeo, new THREE.MeshStandardMaterial({ color: 0xaab2b6, metalness: 1, roughness: 0.3 }), K * 4);
  bolts.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  bolts.frustumCulled = false;
  mech.add(bolts);
  const gearGeo = new THREE.ExtrudeGeometry(gearShape(1, 12), {
    depth: 0.16, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1, curveSegments: 10,
  });
  const gears = new THREE.InstancedMesh(gearGeo, new THREE.MeshStandardMaterial({ color: 0x9aa3a8, metalness: 1, roughness: 0.26 }), K);
  gears.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  gears.frustumCulled = false;
  mech.add(gears);
  const gearSpin = new Float32Array(K);
  const gearDir = new Float32Array(K).map(() => (rand() < 0.5 ? -1 : 1) * (0.7 + rand() * 0.6));

  // The energy core behind the panels; it shows through the seams.
  const coreMat = new THREE.MeshStandardMaterial({ color: 0x041a0e, emissive: EMERALD, emissiveIntensity: 1.8, metalness: 0.2, roughness: 0.6 });
  const core = new THREE.Mesh(forms.jh.coreGeo, coreMat);
  core.userData.form = 'jh';
  mech.add(core);
  const coreLight = new THREE.PointLight(0x2bff88, 3, 0, 2);
  coreLight.position.z = -0.15;
  mech.add(coreLight);
  const glowTex = makeTexture(128, 128, (x, y) => Math.exp(-(x * x + y * y) * 4.5));
  const coreGlow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    map: glowTex, color: EMERALD.clone(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  coreGlow.position.z = -0.55;
  coreGlow.scale.set(6.4, 4.6, 1);
  mech.add(coreGlow);

  // Anamorphic lens flares: one on the core, one on the sun.
  const streakTex = makeTexture(512, 64, (x, y) => Math.exp(-Math.abs(x) * 3.2) * Math.exp(-y * y * 14) + Math.exp(-(x * x * 60 + y * y * 30)) * 0.8);
  const flareMat = (c) => new THREE.MeshBasicMaterial({
    map: streakTex, color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false,
  });
  const coreFlare = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), flareMat(new THREE.Color(0x40ffd0)));
  coreFlare.renderOrder = 10;
  scene.add(coreFlare);
  const sunFlare = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), flareMat(new THREE.Color(0.55, 0.75, 1.0)));
  sunFlare.renderOrder = 10;
  scene.add(sunFlare);

  /* ------------------------------------------------------------ sparks */
  // Hot metal sparks drawn as short streaks, with gravity and a bounce.
  const SP = reduceMotion ? 0 : small ? 260 : 600;
  const spP = new Float32Array(SP * 3), spV = new Float32Array(SP * 3), spLife = new Float32Array(SP), spMax = new Float32Array(SP).fill(1);
  const spGeo = new THREE.BufferGeometry();
  const spPos = new THREE.BufferAttribute(new Float32Array(SP * 6), 3).setUsage(THREE.DynamicDrawUsage);
  const spCol = new THREE.BufferAttribute(new Float32Array(SP * 6), 3).setUsage(THREE.DynamicDrawUsage);
  spGeo.setAttribute('position', spPos);
  spGeo.setAttribute('color', spCol);
  const sparkLines = new THREE.LineSegments(spGeo, new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  sparkLines.frustumCulled = false;
  if (SP) scene.add(sparkLines);
  let spNext = 0;
  function emit(w, n, power) {
    for (let k = 0; k < n && SP; k++) {
      const i = spNext++ % SP, i3 = i * 3;
      spP[i3] = w.x + (Math.random() - 0.5) * 0.08; spP[i3 + 1] = w.y + (Math.random() - 0.5) * 0.08; spP[i3 + 2] = w.z + 0.05;
      const sp = (2.2 + Math.random() * 3.2) * power;
      spV[i3] = (Math.random() - 0.5) * 2 * sp; spV[i3 + 1] = (0.3 + Math.random() * 1.1) * sp; spV[i3 + 2] = (Math.random() - 0.25) * 1.4 * sp;
      spLife[i] = spMax[i] = 0.45 + Math.random() * 0.65;
    }
  }
  function updateSparks(dt) {
    const pos = spPos.array, c = spCol.array;
    for (let i = 0; i < SP; i++) {
      const i3 = i * 3, i6 = i * 6;
      if (spLife[i] <= 0) { for (let k = 0; k < 6; k++) { pos[i6 + k] = 0; c[i6 + k] = 0; } continue; }
      spLife[i] -= dt;
      const drag = Math.exp(-1.6 * dt);
      spV[i3 + 1] -= 7.5 * dt;
      spV[i3] *= drag; spV[i3 + 1] *= drag; spV[i3 + 2] *= drag;
      spP[i3] += spV[i3] * dt; spP[i3 + 1] += spV[i3 + 1] * dt; spP[i3 + 2] += spV[i3 + 2] * dt;
      if (spP[i3 + 1] < -2.7) { spP[i3 + 1] = -2.7; spV[i3 + 1] *= -0.35; spV[i3] *= 0.6; spV[i3 + 2] *= 0.6; }
      pos[i6] = spP[i3]; pos[i6 + 1] = spP[i3 + 1]; pos[i6 + 2] = spP[i3 + 2];
      pos[i6 + 3] = spP[i3] - spV[i3] * 0.045; pos[i6 + 4] = spP[i3 + 1] - spV[i3 + 1] * 0.045; pos[i6 + 5] = spP[i3 + 2] - spV[i3 + 2] * 0.045;
      const f = Math.max(0, spLife[i] / spMax[i]);
      const r = 0.4 + 2.8 * f, g = 0.12 + 2.2 * f * f, b = 0.03 + 1.3 * f * f * f;
      c[i6] = r; c[i6 + 1] = g; c[i6 + 2] = b;
      c[i6 + 3] = r * 0.12; c[i6 + 4] = g * 0.12; c[i6 + 5] = b * 0.12;
    }
    spPos.needsUpdate = true; spCol.needsUpdate = true;
  }

  /* -------------------------------------------------------------- dust */
  const dustCount = reduceMotion ? 0 : small ? 160 : 380;
  if (dustCount) {
    const seeds = new Float32Array(dustCount * 4);
    for (let i = 0; i < dustCount; i++) {
      seeds[i * 4] = (rand() - 0.5) * 18; seeds[i * 4 + 1] = (rand() - 0.5) * 10 - 2;
      seeds[i * 4 + 2] = rand(); seeds[i * 4 + 3] = 0.3 + rand();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(dustCount * 3), 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
    const dust = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { uTime: uniforms.uTime, uScale: { value: pixelRatio * window.innerHeight / 900 } },
      vertexShader: `
        attribute vec4 aSeed; uniform float uTime; uniform float uScale; varying float vA; varying float vWarm;
        void main(){
          float H = 9.0;
          float y = mod(aSeed.z * H + uTime * 0.16 * aSeed.w, H) - 2.7;
          vec3 p = vec3(aSeed.x + sin(uTime * 0.3 + aSeed.z * 30.0) * 0.3, y, aSeed.y);
          vA = smoothstep(-2.7, -1.8, y) * (1.0 - smoothstep(3.6, 6.3, y)) * (0.55 + 0.45 * sin(uTime * 1.3 * aSeed.w + aSeed.z * 50.0));
          vWarm = step(0.45, fract(aSeed.z * 7.0));
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = (1.2 + 2.0 * aSeed.w) * uScale * (13.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `varying float vA; varying float vWarm; void main(){
        float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));
        vec3 c = mix(vec3(0.15,0.9,0.5), vec3(1.0,0.6,0.3), vWarm);
        gl_FragColor = vec4(c * (0.6 + a), a * vA * 0.7); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    dust.frustumCulled = false;
    scene.add(dust);
  }

  /* ------------------------------------------------- post (the film look) */
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: small ? 0 : 4 });
  const composer = new EffectComposer(renderer, target);
  composer.setPixelRatio(pixelRatio);
  composer.setSize(window.innerWidth, window.innerHeight);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.6, 0.4, 0.9);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uFlash: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform float uTime; uniform float uFlash; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uTime * 7.13) * 43758.5453); }
      void main(){
        vec2 d = vUv - 0.5;
        float r2 = dot(d, d);
        vec2 off = d * r2 * 0.012;                                     // a touch of lens fringing at the edges
        vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
        float l = dot(col, vec3(0.299, 0.587, 0.114));
        col = mix(col * vec3(0.94, 1.0, 1.04), col * vec3(1.05, 1.0, 0.93), smoothstep(0.2, 0.75, l));  // teal shadows, warm highlights
        col *= mix(1.0, 0.74, smoothstep(0.18, 0.62, r2 * 1.9));       // vignette
        col += (h(vUv * 911.0) - 0.5) * 0.045;                         // film grain
        col += uFlash * 0.05 * vec3(0.7, 1.0, 0.85);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  composer.addPass(grade);

  /* ------------------------------------------------- moving the parts */
  const P0 = new Float32Array(K * 3), P1 = new Float32Array(K * 3);
  const Q0 = new Float32Array(K * 4), Q1 = new Float32Array(K * 4);
  const S0 = new Float32Array(K), S1 = new Float32Array(K);
  const delay = new Float32Array(K), turns = new Float32Array(K), lift = new Float32Array(K);
  const swX = new Float32Array(K), swY = new Float32Array(K), prevS = new Float32Array(K).fill(1);
  const axisK = new Uint8Array(K), idleSeed = new Float32Array(K).map(() => rand());
  const targetPiece = new Int16Array(K).fill(-1);
  const AXES = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(Math.SQRT1_2, Math.SQRT1_2, 0)];
  let T0 = 0, DUR = 1, END = 0, locked = true, intro = false, current = null;

  const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion();
  const _qf = new THREE.Quaternion(), _e = new THREE.Euler(), _sv = new THREE.Vector3(), _w = new THREE.Vector3();
  const _gl = new THREE.Matrix4(), _gm = new THREE.Matrix4(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  let _s = 1, _sc = 1;

  // Where part i is at time `now`: it pops out towards the camera, flips
  // over, swings across, and slams into its new place.
  function poseAt(i, now) {
    const s = clamp01((now - T0 - delay[i]) / DUR);
    const e = easeInOutCubic(s), i3 = i * 3;
    _p.set(P0[i3] + (P1[i3] - P0[i3]) * e, P0[i3 + 1] + (P1[i3 + 1] - P0[i3 + 1]) * e, P0[i3 + 2] + (P1[i3 + 2] - P0[i3 + 2]) * e);
    _qa.fromArray(Q0, i * 4); _qb.fromArray(Q1, i * 4);
    _q.slerpQuaternions(_qa, _qb, e);
    _sc = S0[i] + (S1[i] - S0[i]) * e;
    if (s > 0 && s < 1) {
      const arc = Math.sin(Math.PI * s);
      _p.z += lift[i] * smooth(0, 0.22, s) * (1 - smooth(0.7, 0.97, s));
      _p.x += swX[i] * arc; _p.y += swY[i] * arc;
      if (s > 0.84) _p.z -= 0.07 * Math.sin(Math.PI * (s - 0.84) / 0.16);
      _qf.setFromAxisAngle(AXES[axisK[i]], turns[i] * Math.PI * 2 * easeInOutQuart(clamp01((s - 0.06) / 0.8)));
      _q.multiply(_qf);
      _sc *= 1 - 0.32 * arc;
    }
    _s = s;
  }

  function transformTo(name, now, fromNowhere) {
    const f = forms[name];
    for (let i = 0; i < K; i++) {
      const j = f.slotPiece[i], p = j >= 0 ? f.pieces[j] : null;
      if (fromNowhere) {
        // start far away, all around, tumbling
        const r = 6 + rand() * 8;
        _sv.set(rand() * 2 - 1, rand() * 1.6 - 0.6, rand() * 1.6 - 1).normalize().multiplyScalar(r);
        _sv.toArray(P0, i * 3);
        _qa.setFromEuler(_e.set(rand() * 6.3, rand() * 6.3, rand() * 6.3)).toArray(Q0, i * 4);
        S0[i] = p ? 1 : 0.001;
        setPiece(i, name, j);
      } else {
        poseAt(i, now);
        _p.toArray(P0, i * 3); _q.toArray(Q0, i * 4); S0[i] = _sc;
      }
      if (p) {
        P1[i * 3] = p.x; P1[i * 3 + 1] = p.y; P1[i * 3 + 2] = p.z;
        _qb.setFromEuler(_e.set(p.rx, p.ry, 0)).toArray(Q1, i * 4);
        S1[i] = 1;
      } else {
        // not needed in this shape: fold away into the core
        P1[i * 3] = P0[i * 3] * 0.3; P1[i * 3 + 1] = P0[i * 3 + 1] * 0.3; P1[i * 3 + 2] = -0.3;
        _qb.copy(_qa.fromArray(Q0, i * 4)).toArray(Q1, i * 4);
        S1[i] = 0.001;
      }
      targetPiece[i] = j;
      const tx = p ? p.x : P0[i * 3];
      if (fromNowhere) {
        delay[i] = (Math.hypot(P1[i * 3], P1[i * 3 + 1]) / 2.6) * 0.9 + rand() * 0.35;
        axisK[i] = Math.floor(rand() * 4);
        turns[i] = (rand() < 0.5 ? -1 : 1) * (1 + Math.floor(rand() * 2));
        lift[i] = 0; swX[i] = 0; swY[i] = 0;
      } else {
        delay[i] = (0.62 * (tx - f.minX)) / Math.max(0.01, f.maxX - f.minX) + rand() * 0.22;
        axisK[i] = Math.floor(rand() * 3);
        turns[i] = (rand() < 0.5 ? -1 : 1) * (rand() < 0.8 ? 1 : 2);
        lift[i] = 0.5 + rand() * 1.0;
        swX[i] = (rand() - 0.5) * 1.2; swY[i] = (rand() - 0.5) * 1.2;
      }
      prevS[i] = 0;
    }
    DUR = fromNowhere ? 1.15 : 0.95;
    T0 = reduceMotion ? now - 10 : now;
    let maxDelay = 0;
    for (let i = 0; i < K; i++) maxDelay = Math.max(maxDelay, delay[i]);
    END = T0 + DUR + maxDelay;
    locked = reduceMotion;
    intro = fromNowhere;
    current = name;
  }

  /* --------------------------------------------- where it sits on the page */
  // [page progress, x, y, z, turn (radians), size]
  const keys = small ? [
    [0.00, 0.0, 2.15, 0, -0.3, 0.5],
    [0.12, 0.0, 1.6, -1.2, -0.5, 0.52],
    [0.35, 0.0, 2.6, -3.0, -0.6, 0.58],
    [0.65, 0.0, 2.6, -3.0, 0.5, 0.58],
    [0.90, 0.0, 1.7, -1.2, 0.35, 0.5],
    [1.00, 0.0, 2.3, 0, -0.2, 0.44],
  ] : [
    [0.00, 3.7, 0.3, 0, -0.42, 0.88],
    [0.12, 3.6, 0.9, -1.2, -0.55, 0.85],
    [0.35, 3.4, 0.8, -3.0, -0.62, 0.95],
    [0.65, 3.6, 0.8, -3.0, -0.5, 0.95],
    [0.90, 3.5, 1.8, -1.2, -0.35, 0.74],
    [1.00, 3.7, 2.0, 0, -0.35, 0.68],
  ];
  function place(p) {
    let i = 0;
    while (i < keys.length - 2 && p > keys[i + 1][0]) i++;
    const a = keys[i], b = keys[i + 1];
    const t = smooth(a[0], b[0], p);
    return a.map((v, k) => v + (b[k] - v) * t);
  }

  const sections = SECTION_FORMS.map(([sel, f]) => [document.querySelector(sel), f]).filter(([el]) => el);
  function sectionForm() {
    const line = window.innerHeight * 0.45;
    let f = 'jh';
    for (const [el, name] of sections) if (el.getBoundingClientRect().top < line) f = name;
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4 && sections.length) f = sections[sections.length - 1][1];
    return f;
  }

  let scrollTarget = 0, progress = 0;
  function readScroll() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    scrollTarget = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
  }
  window.addEventListener('scroll', readScroll, { passive: true });
  readScroll();
  progress = scrollTarget;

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
    composer.setPixelRatio(pixelRatio);
    composer.setSize(window.innerWidth, window.innerHeight);
  }
  window.addEventListener('resize', resize);

  /* ------------------------------------------------------ render loop */
  const clock = new THREE.Clock();
  let frames = 0, slowFrames = 0, ready = false;
  let wanted = null, wantedSince = 0, lastCheck = -1;
  let act = 0, shake = 0, flash = 0, nextWeld = 2.5;

  function frame() {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const dt = Math.min(clock.getDelta(), 0.1);
    const now = clock.elapsedTime;
    uniforms.uTime.value = reduceMotion ? 6 : now;

    // pick the shape for the section on screen, once the scroll settles a little
    if (now - lastCheck > 0.12) {
      lastCheck = now;
      const f = sectionForm();
      if (current === null) transformTo(f, now + 0.25, true);
      if (f !== wanted) { wanted = f; wantedSince = now; }
    }
    if (wanted !== current && now - wantedSince > 0.18) transformTo(wanted, now, false);

    progress += (scrollTarget - progress) * (1 - Math.exp(-dt * 3.0));
    pointer.sx += (pointer.x - pointer.sx) * (1 - Math.exp(-dt * 2.5));
    pointer.sy += (pointer.y - pointer.sy) * (1 - Math.exp(-dt * 2.5));

    const [, x, y, z, turn, size] = place(progress);
    const bob = reduceMotion ? 0 : Math.sin(now * 0.8) * 0.06;
    mech.position.set(x, y + bob, z);
    mech.scale.setScalar(size);
    mech.rotation.set(-0.06 + pointer.sy * 0.15 + (reduceMotion ? 0 : Math.sin(now * 0.35) * 0.035),
      turn + pointer.sx * 0.28 + (reduceMotion ? 0 : Math.sin(now * 0.25) * 0.07), 0);
    mech.updateMatrixWorld();

    // the parts
    let moving = 0;
    for (let i = 0; i < K; i++) {
      const sl = slots[i];
      poseAt(i, now);
      if (_s > 0 && _s < 1) moving++;
      if ((_s >= 0.5 || S0[i] < 0.05) && targetPiece[i] >= 0) setPiece(i, current, targetPiece[i]);
      if (!reduceMotion && _s >= 1 && targetPiece[i] >= 0) {
        // now and then a panel pops out, spins round once and sets back in
        const ph = (now * 0.045 + idleSeed[i]) % 1;
        if (ph < 0.03) {
          const k = ph / 0.03;
          _p.z += 0.14 * Math.sin(Math.PI * k);
          _qf.setFromAxisAngle(AXES[2], Math.PI * 2 * smooth(0.15, 0.85, k));
          _q.multiply(_qf);
        }
      }
      if (prevS[i] < 0.97 && _s >= 0.97 && targetPiece[i] >= 0 && Math.random() < (intro ? 0.45 : 0.3)) {
        emit(_w.copy(_p).applyMatrix4(mech.matrixWorld), 4, 0.8);
      }
      prevS[i] = _s;
      sl.g.position.copy(_p);
      sl.g.quaternion.copy(_q);
      sl.g.scale.setScalar(Math.max(_sc, 1e-4));
      sl.g.visible = _sc > 0.012 && sl.piece >= 0;
      sl.g.updateMatrix();
      const p = sl.g.visible ? forms[sl.form].pieces[sl.piece] : null;
      for (let k = 0; k < 4; k++) {
        if (p && k < p.bolts.length && sl.top.visible) {
          _gl.makeTranslation(p.bolts[k][0], p.bolts[k][1], BOLT_Z);
          _gm.multiplyMatrices(sl.g.matrix, _gl);
          bolts.setMatrixAt(i * 4 + k, _gm);
        } else bolts.setMatrixAt(i * 4 + k, ZERO);
      }
      if (p && p.gear) {
        gearSpin[i] += dt * (1.2 + 10 * act) * gearDir[i];
        _gl.makeRotationZ(gearSpin[i]);
        _gl.scale(_sv.set(p.gear, p.gear, p.gear));
        _gl.setPosition(0, 0, BOLT_Z);
        _gm.multiplyMatrices(sl.g.matrix, _gl);
        gears.setMatrixAt(i, _gm);
      } else gears.setMatrixAt(i, ZERO);
    }
    bolts.instanceMatrix.needsUpdate = true;
    gears.instanceMatrix.needsUpdate = true;

    // the core dims and reshapes halfway through each change
    const gp = locked ? 1 : clamp01((now - T0) / Math.max(0.01, END - T0));
    if (gp >= 0.45 && core.userData.form !== current) { core.geometry = forms[current].coreGeo; core.userData.form = current; }
    const coreOn = locked ? 1 : Math.max(1 - smooth(0, 0.12, gp), smooth(0.86, 1, gp));
    coreMat.emissiveIntensity = (1.5 + 0.5 * Math.sin(now * 2.0)) * coreOn + 3 * flash;
    core.visible = coreOn > 0.02;

    // clank: every part has landed
    if (!locked && now >= END) {
      locked = true;
      if (!reduceMotion) {
        shake = intro ? 1 : 0.5;
        flash = 1;
        for (let b = 0; b < (intro ? 7 : 4); b++) {
          const s = slots[Math.floor(Math.random() * K)];
          if (s.g.visible) emit(_w.copy(s.g.position).setZ(s.g.position.z + 0.15).applyMatrix4(mech.matrixWorld), small ? 8 : 14, 1.1);
        }
      }
    }
    // a little welding spray now and then
    if (!reduceMotion && locked && now > nextWeld) {
      nextWeld = now + 1.2 + Math.random() * 2.5;
      const s = slots[Math.floor(Math.random() * K)];
      if (s.g.visible) emit(_w.copy(s.g.position).setZ(s.g.position.z + 0.12).applyMatrix4(mech.matrixWorld), 4, 0.6);
    }

    act += ((moving > 0 ? 1 : 0) - act) * (1 - Math.exp(-dt * 4));
    shake *= Math.exp(-dt * 5);
    flash *= Math.exp(-dt * 3.2);
    uniforms.uAct.value = act;
    if (SP) updateSparks(dt);

    coreLight.intensity = 3 + 14 * act + 20 * flash;
    coreGlow.material.color.copy(EMERALD).multiplyScalar(0.22 + 0.55 * act + 0.9 * flash);

    // camera: a slow handheld drift, plus a kick on each clank
    const hx = reduceMotion ? 0 : Math.sin(now * 0.9) * 0.025 + Math.sin(now * 2.3) * 0.012;
    const hy = reduceMotion ? 0 : Math.sin(now * 1.1 + 1.0) * 0.02;
    const kx = shake * 0.1 * Math.sin(now * 53.0), ky = shake * 0.08 * Math.sin(now * 61.0 + 1.3);
    camera.position.set(pointer.sx * 0.4 + hx + kx, 0.6 - pointer.sy * 0.25 + hy + ky, 13);
    camera.lookAt(kx * 0.5, ky * 0.5, -1);

    // flares sit on the core and on the sun, always facing the lens
    _w.set(0, 0, 0.3).applyMatrix4(mech.matrixWorld);
    coreFlare.position.copy(_w);
    coreFlare.quaternion.copy(camera.quaternion);
    coreFlare.scale.set(6 * size, 0.22 * size, 1);
    coreFlare.material.color.setRGB(0.25, 1.0, 0.8).multiplyScalar(0.1 + 0.4 * act + 2.2 * flash);
    sunFlare.position.copy(camera.position).addScaledVector(SUN, 60);
    sunFlare.quaternion.copy(camera.quaternion);
    sunFlare.scale.set(34, 1.1, 1);
    sunFlare.material.color.setRGB(0.55, 0.75, 1.0).multiplyScalar(0.28 + 0.35 * flash);

    renderer.toneMappingExposure = 1.0 + 0.18 * flash;
    grade.uniforms.uTime.value = now;
    grade.uniforms.uFlash.value = flash;

    root.style.setProperty('--veil', (0.1 + 0.4 * smooth(0.02, 0.14, progress)).toFixed(3));
    composer.render(dt);
    if (!ready) { ready = true; root.classList.add('scene-ready'); }

    frames++;
    if (dt > 0.045) slowFrames++;
    if (frames === 120) {
      if (slowFrames > 50) {
        if (pixelRatio > 1) { pixelRatio = 1; renderer.setPixelRatio(1); resize(); }
        else bloom.enabled = false;
      }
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
