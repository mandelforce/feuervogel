/* FEUERVOGEL 89, Three.js demo: the Enigma Campaign's ground in 3D, flown Vogelfrei style.
   Not part of the game. The level's ground is the game's own (tools/citygen.js at W = 448, built in ground-worker.js);
   everything that flies is a small demo loop, in the spirit of tools/widescroll.html.

   Coordinates: the plan's (x, y): x across the 448 px world, y up the level from its start, 1 px = 1 unit.
   In 3D: X = x - 224, Z = -y, Y is height (sea level 0, the flying plane FLY). */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/* ================= constants */
const W = 448, SW = 224, FLY = 36, SCROLL = 0.4, SPEED = 2.2, CH = 256, PAD = 32, XPAD = 176, TILT = 30 * Math.PI / 180, FOV = 42;
const LEVEL_NAMES = { 1: 'ISLANDS', 2: 'SEA OF SAND', 3: 'THE LONG NIGHT', 4: 'THE IRON FOREST', 5: 'THE WINTER LINE', 6: 'THE HARBOUR CITY' };
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
let rs = 1989;
const rnd = (a = 0, b = 1) => { rs = (rs * 1664525 + 1013904223) >>> 0; return a + (b - a) * rs / 4294967296; };
const X3 = x => x - W / 2, Z3 = y => -y;

/* ================= options */
const qs = new URLSearchParams(location.search);
const opt = {
  level: clamp(parseInt(qs.get('level') || '1', 10) || 1, 1, 6),
  cam: 'prop', tex: qs.get('tex') === 'smooth' ? 'smooth' : 'pixel',
  bloom: qs.get('bloom') !== '0', shadows: qs.get('shadows') !== '0', clouds: qs.get('clouds') !== '0',
  god: qs.get('god') === '1', paused: false, fast: false,
};

/* ================= renderer, scene, post */
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.info.autoReset = false; /* (counted over the whole frame, every pass, and reset in frame()) */
renderer.shadowMap.type = THREE.PCFShadowMap;
stage.insertBefore(renderer.domElement, stage.firstChild);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(FOV, 0.625, 20, 3000);
const rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(2, 2), 0.55, 0.45, 0.92);
composer.addPass(bloom);
composer.addPass(new OutputPass());

/* lights */
const hemi = new THREE.HemisphereLight(0xc8dcff, 0x4a3a2a, 1.1);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d8, 2.4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -300, right: 300, top: 360, bottom: -360, near: 10, far: 1400 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.6;
scene.add(sun, sun.target);
/* a pool of point lights for blasts and muzzle flashes (a fixed count: no shader rebuilds) */
const flashes = [];
for (let i = 0; i < 6; i++) { const l = new THREE.PointLight(0xffa040, 0, 160, 1.6); scene.add(l); flashes.push({ l, t: 0, life: 1, i0: 0 }); }
const flash = (x, y, alt, power, life, color) => {
  let f = flashes[0]; for (const q of flashes) if (q.t >= q.life) { f = q; break; } else if (q.life - q.t < f.life - f.t) f = q;
  f.l.position.set(X3(x), alt + 6, Z3(y)); f.l.color.set(color || 0xffa040); f.t = 0; f.life = life; f.i0 = power;
};
/* searchlights (night): a small pool, given to the nearest searchlight posts */
const beams = [];
for (let i = 0; i < 3; i++) { const s = new THREE.SpotLight(0xdde8ff, 0, 420, 0.16, 0.5, 1.2); scene.add(s, s.target); beams.push(s); }
/* the player's own glow (engine) */
const engineLight = new THREE.PointLight(0xff8a30, 0, 90, 1.6);
scene.add(engineLight);

/* a sky for reflections (water, metal) */
function skyEnv(night) {
  const sky = new THREE.Scene();
  const g = new THREE.SphereGeometry(100, 32, 16);
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { top: { value: new THREE.Color(night ? 0x0a1428 : 0x5d8fd8) }, bot: { value: new THREE.Color(night ? 0x02040a : 0xe8eef4) }, sunDir: { value: new THREE.Vector3(-0.5, 0.7, -0.4).normalize() }, sunC: { value: new THREE.Color(night ? 0x4060a0 : 0xfff2d0) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top, bot, sunDir, sunC; varying vec3 vP; void main(){ float h = clamp(vP.y*0.5+0.5,0.,1.); vec3 c = mix(bot, top, pow(h, 0.7)); c += sunC * pow(max(dot(vP, sunDir), 0.), 180.) * 6.; gl_FragColor = vec4(c, 1.); }' });
  sky.add(new THREE.Mesh(g, m));
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(sky, 0.02).texture;
  pm.dispose(); g.dispose(); m.dispose();
  return tex;
}

/* ================= small textures made at start */
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
/* water normals: a tiling sum of waves, as a normal map */
const waterNormals = (() => {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), img = x.createImageData(N, N);
  const hgt = (i, j) => { let s = 0; for (let k = 0; k < 7; k++) { const a = k * 2.399, f = 2 + k * 1.7 | 0, fx = Math.round(Math.cos(a) * f), fy = Math.round(Math.sin(a) * f); s += Math.sin((fx * i + fy * j) / N * TAU + k * 1.3) / (1 + k * 0.6); } return s; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const dx = hgt(i + 1, j) - hgt(i - 1, j), dy = hgt(i, j + 1) - hgt(i, j - 1), n = new THREE.Vector3(-dx * 2.5, -dy * 2.5, 1).normalize(), o = (j * N + i) * 4;
    img.data[o] = (n.x * 0.5 + 0.5) * 255; img.data[o + 1] = (n.y * 0.5 + 0.5) * 255; img.data[o + 2] = (n.z * 0.5 + 0.5) * 255; img.data[o + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 10); return t;
})();
const softDot = canvasTex(64, 64, (x, w) => { const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(0,0,0,0.8)'); g.addColorStop(0.55, 'rgba(10,6,4,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); });
const cloudTex = canvasTex(256, 256, (x, w) => {
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) {
    const cx = w * (0.22 + r() * 0.56), cy = w * (0.3 + r() * 0.4), rr = w * (0.1 + r() * 0.16);
    const g = x.createRadialGradient(cx, cy - rr * 0.2, 0, cx, cy, rr); g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(0.6, 'rgba(240,244,250,0.25)'); g.addColorStop(1, 'rgba(230,236,245,0)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rr, 0, TAU); x.fill();
  }
});

/* ================= materials and shared geometry */
const M = {};
const std = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.7, metalness: 0.15, flatShading: true }, o));
Object.assign(M, {
  ivory: std(0xf4f2e8, { roughness: 0.45, metalness: 0.3 }), red: std(0xd83a2a, { roughness: 0.5 }), orange: std(0xf2701c), dark: std(0x141018, { roughness: 0.3, metalness: 0.6 }),
  glass: std(0x203048, { roughness: 0.08, metalness: 0.9, emissive: 0x0a1a30 }),
  flame: new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.2, 0.8), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }),
  eHull: std(0x56604a), eDark: std(0x2c3228), eBelly: std(0x8a9278), eTrim: std(0xc8a040),
  olive: std(0x5a5a3a), concrete: std(0x8c8a82, { roughness: 0.9, metalness: 0 }), steel: std(0x3a3c40, { roughness: 0.4, metalness: 0.7 }), sand: std(0xa89868, { roughness: 1, metalness: 0 }),
  shipHull: std(0x4a5058, { roughness: 0.6 }), shipDeck: std(0x7a7a70, { roughness: 0.8, metalness: 0 }), shipTop: std(0xb8b8b0, { roughness: 0.6 }),
  lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 2.6) }),
  wreck: std(0x2a2622, { roughness: 1, metalness: 0 }),
  shot: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.9, 0.7) }),
  ebul: new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 1.1, 2.4) }),
  ebulCore: new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 5, 5) }),
  wall: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 }),
  tree: new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, flatShading: true }),
  ring: new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.4, 1.6), transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  scorch: new THREE.MeshBasicMaterial({ map: softDot, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
});
const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 10),
  cone: new THREE.ConeGeometry(1, 1, 6),
  blob: new THREE.IcosahedronGeometry(1, 0),
  shot: new THREE.BoxGeometry(0.8, 0.8, 7),
  ebul: new THREE.IcosahedronGeometry(1.7, 1),
  ring: new THREE.RingGeometry(0.85, 1, 48),
  scorch: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
};
const part = (geo, mat, sx, sy, sz, x = 0, y = 0, z = 0, cast = true) => { const m = new THREE.Mesh(geo, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; return m; };
/* a swept wing: a flat prism from a half outline, mirrored (both halves in one geometry) */
function wingGeo(pts, thick) {
  const s = new THREE.Shape(); pts.forEach(([x, z], i) => i ? s.lineTo(x, z) : s.moveTo(x, z));
  const r = new THREE.Shape(); pts.slice().reverse().forEach(([x, z], i) => i ? r.lineTo(-x, z) : r.moveTo(-x, z));
  const g = new THREE.ExtrudeGeometry([s, r], { depth: thick, bevelEnabled: false });
  g.rotateX(Math.PI / 2); g.translate(0, thick / 2, 0); return g;
}

/* ================= models */
function playerModel() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const fus = new THREE.CylinderGeometry(1.6, 2.4, 18, 8); fus.rotateX(Math.PI / 2);
  body.add(part(fus, M.ivory, 1, 0.8, 1, 0, 0, 1));
  const nose = new THREE.ConeGeometry(1.6, 7, 8); nose.rotateX(-Math.PI / 2);
  body.add(part(nose, M.red, 1, 0.8, 1, 0, 0, -11.5));
  body.add(part(G.blob, M.glass, 1.3, 1.1, 3.2, 0, 1.3, -4));
  body.add(new THREE.Mesh(wingGeo([[0, -4], [13, 6], [13, 8.5], [0, 7]], 0.8), M.red));
  body.add(new THREE.Mesh(wingGeo([[1, -1], [11.5, 6.4], [11.5, 7.4], [1, 5]], 0.9).translate(0, 0.25, 0), M.ivory));
  body.add(new THREE.Mesh(wingGeo([[0, 6], [5.5, 11], [5.5, 12.5], [0, 11]], 0.6).translate(0, 0.6, 0), M.orange));
  const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(5.5, 0); fin.lineTo(6.5, 5); fin.lineTo(4.5, 5); fin.lineTo(0, 0);
  const fg = new THREE.ExtrudeGeometry(fin, { depth: 0.5, bevelEnabled: false }); fg.rotateY(-Math.PI / 2); fg.translate(0.25, 0.5, 4.5);
  body.add(part(fg, M.red, 1, 1, 1));
  for (const sx of [-1.2, 1.2]) body.add(part(G.cyl, M.dark, 0.9, 2, 0.9, sx, -0.2, 10.4).rotateX(Math.PI / 2));
  const fl = []; for (const sx of [-1.2, 1.2]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.9, 6, 8).rotateX(Math.PI / 2).translate(0, 0, 3), M.flame); c.position.set(sx, -0.2, 11.4); body.add(c); fl.push(c); }
  body.traverse(o => { if (o.isMesh && o.material !== M.flame) { o.castShadow = true; } });
  g.userData = { body, flames: fl };
  return g;
}
function fighterModel() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const fus = new THREE.CylinderGeometry(1.4, 1.9, 15, 7); fus.rotateX(Math.PI / 2);
  body.add(part(fus, M.eHull, 1, 0.85, 1));
  const nose = new THREE.ConeGeometry(1.4, 4, 7); nose.rotateX(-Math.PI / 2); body.add(part(nose, M.eDark, 1, 0.85, 1, 0, 0, -9.5));
  body.add(new THREE.Mesh(wingGeo([[0, -3], [12, 0], [12, 3], [0, 4]], 0.7), M.eHull));
  body.add(new THREE.Mesh(wingGeo([[0, 5], [4.5, 6.5], [4.5, 8], [0, 7.5]], 0.5), M.eDark));
  body.add(part(G.blob, M.glass, 1.1, 0.9, 2.2, 0, 1.2, -2.5));
  body.add(part(G.box, M.eTrim, 24, 0.2, 0.8, 0, 0.45, 1.6, false));
  const prop = part(G.box, M.dark, 7, 0.3, 0.4, 0, 0, -11.6, false); body.add(prop);
  body.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.userData = { body, prop };
  return g;
}
function bomberModel() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const fus = new THREE.CylinderGeometry(2.6, 3.2, 30, 8); fus.rotateX(Math.PI / 2);
  body.add(part(fus, M.eHull, 1, 0.85, 1));
  const nose = new THREE.SphereGeometry(2.6, 8, 6, 0, TAU, 0, Math.PI / 2); nose.rotateX(-Math.PI / 2); body.add(part(nose, M.glass, 1, 0.85, 1.4, 0, 0, -15));
  body.add(new THREE.Mesh(wingGeo([[0, -4], [26, 0], [26, 4.5], [0, 5]], 1.1), M.eHull));
  body.add(new THREE.Mesh(wingGeo([[0, 11], [8, 13], [8, 15.5], [0, 15]], 0.7), M.eDark));
  const props = [];
  for (const sx of [-9, 9, -17, 17]) { body.add(part(G.cyl, M.eDark, 1.5, 9, 1.5, sx, -0.4, -1).rotateX(Math.PI / 2)); const p = part(G.box, M.dark, 6.5, 0.3, 0.4, sx, -0.4, -5.8, false); body.add(p); props.push(p); }
  body.add(part(G.box, M.eTrim, 0.8, 0.2, 10, 0, 2.2, 4, false));
  body.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.userData = { body, props };
  return g;
}
/* ground posts: a base and a turret that turns (userData.turret) */
function gunModel(kind) {
  const g = new THREE.Group(); let turret = null, lamp = null, h = 0;
  if (kind === 'aatower') { g.add(part(G.box, M.concrete, 9, 16, 9, 0, 8, 0)); h = 16; }
  if (kind === 'bunker') { g.add(part(G.box, M.concrete, 11, 4.5, 8, 0, 2.2, 0)); g.add(part(G.box, M.dark, 7, 0.9, 0.5, 0, 3.2, -4)); }
  if (kind === 'flak' || kind === 'aatower') {
    const ring = new THREE.TorusGeometry(4.5, 1.2, 5, 12); ring.rotateX(Math.PI / 2); g.add(part(ring, M.sand, 1, 1, 1, 0, h + 0.8, 0));
    turret = new THREE.Group(); turret.position.y = h + 1.6; g.add(turret);
    turret.add(part(G.cyl, M.olive, 2.4, 2.2, 2.4, 0, 0.8, 0));
    for (const sx of [-0.9, 0.9]) turret.add(part(G.cyl, M.steel, 0.35, 8, 0.35, sx, 2, -3.6).rotateX(Math.PI / 2 - 0.5));
  }
  if (kind === 'arty' || kind === 'bunker') {
    turret = new THREE.Group(); turret.position.y = kind === 'bunker' ? 4.5 : 0.5; g.add(turret);
    if (kind === 'arty') { turret.add(part(G.box, M.olive, 7, 2.6, 8, 0, 1.3, 0)); turret.add(part(G.box, M.olive, 6, 1.6, 0.6, 0, 2.4, -3.8)); }
    else turret.add(part(G.cyl, M.concrete, 2.6, 1.6, 2.6, 0, 0.6, 0));
    turret.add(part(G.cyl, M.steel, 0.6, kind === 'arty' ? 13 : 7, 0.6, 0, kind === 'arty' ? 2.4 : 1, kind === 'arty' ? -7.5 : -4).rotateX(Math.PI / 2));
  }
  if (kind === 'search') {
    g.add(part(G.cyl, M.steel, 0.6, 7, 0.6, 0, 3.5, 0)); turret = new THREE.Group(); turret.position.y = 7.5; g.add(turret);
    turret.add(part(G.cyl, M.steel, 2.2, 2.6, 2.2, 0, 0, 0).rotateX(Math.PI / 2 - 0.7));
    lamp = part(G.cyl, M.lamp, 1.8, 0.3, 1.8, 0, 0.9, -1.1, false); lamp.rotation.x = Math.PI / 2 - 0.7; turret.add(lamp);
  }
  if (kind === 'gen') { g.add(part(G.box, M.steel, 10, 6, 7, 0, 3, 0)); g.add(part(G.cyl, M.eTrim, 1.2, 4, 1.2, 3, 7, 0)); }
  if (kind === 'tank') {
    g.add(part(G.box, M.olive, 8, 3, 11, 0, 1.6, 0)); g.add(part(G.box, M.dark, 9.5, 2, 12, 0, 1, 0));
    turret = new THREE.Group(); turret.position.y = 3.2; g.add(turret);
    turret.add(part(G.cyl, M.olive, 3, 1.8, 3, 0, 0.9, 0)); turret.add(part(G.cyl, M.steel, 0.5, 9, 0.5, 0, 1.1, -5.5).rotateX(Math.PI / 2));
  }
  if (kind === 'sub') { const hull = new THREE.CapsuleGeometry(2.6, 30, 4, 8); hull.rotateX(Math.PI / 2); g.add(part(hull, M.steel, 1, 0.6, 1, 0, 0.3, 0)); g.add(part(G.box, M.steel, 2.4, 4, 6, 0, 2.6, -3)); }
  if (kind === 'parked') { const f = fighterModel(); f.position.y = 1.6; g.add(f); }
  g.traverse(o => { if (o.isMesh && o.castShadow !== false) o.castShadow = true; });
  g.userData = { turret, lamp };
  return g;
}
/* a ship from the plan's footprint: a pointed hull, deck and superstructure */
function shipModel(s) {
  const g = new THREE.Group(), vert = s.ori !== 'h', len = vert ? s.h : s.w, beam = vert ? s.w : s.h, bow = s.bow || 1;
  const sh = new THREE.Shape(), b = beam / 2, nb = len * 0.22;
  sh.moveTo(-b, -len / 2); sh.lineTo(b, -len / 2); sh.lineTo(b, len / 2 - nb); sh.quadraticCurveTo(b, len / 2 - nb * 0.2, 0, len / 2); sh.quadraticCurveTo(-b, len / 2 - nb * 0.2, -b, len / 2 - nb); sh.lineTo(-b, -len / 2);
  const hull = new THREE.ExtrudeGeometry(sh, { depth: 3.2, bevelEnabled: true, bevelSize: 0.5, bevelThickness: 0.5, bevelSegments: 1 });
  hull.rotateX(-Math.PI / 2); hull.translate(0, -1.4, 0);
  g.add(part(hull, M.shipHull, 1, 1, 1));
  const deck = new THREE.ShapeGeometry(sh); deck.rotateX(-Math.PI / 2); g.add(part(deck, M.shipDeck, 0.92, 1, 0.92, 0, 2.35, 0, false));
  const big = len > 24;
  g.add(part(G.box, M.shipTop, beam * 0.7, big ? 5 : 3, len * 0.16, 0, big ? 4.6 : 3.6, len * 0.28));
  if (big) { g.add(part(G.cyl, M.dark, 1.2, 4, 1.2, 0, 8, len * 0.22)); for (let k = 0; k < 3; k++) g.add(part(G.box, M.shipDeck, beam * 0.6, 1.2, len * 0.1, 0, 2.9, -len * 0.25 + k * len * 0.14)); }
  /* the hull is drawn bow up (plan +y); turn it to its bow and axis */
  const holder = new THREE.Group(); holder.add(g); g.rotation.y = (vert ? 0 : Math.PI / 2) + (bow < 0 ? Math.PI : 0);
  holder.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return holder;
}

/* ================= particles: fire (additive) and smoke */
class Particles {
  constructor(cap, additive) {
    this.cap = cap; this.n = 0; this.p = [];
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(cap * 3); this.col = new Float32Array(cap * 4); this.size = new Float32Array(cap);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { scale: { value: 400 } }, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: 'attribute float size; attribute vec4 color; varying vec4 vC; uniform float scale; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }',
      fragmentShader: additive
        ? 'varying vec4 vC; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = vC.a * pow(max(1. - d, 0.), 1.6); gl_FragColor = vec4(vC.rgb * a, a); }'
        : 'varying vec4 vC; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = vC.a * smoothstep(1., .2, d); gl_FragColor = vec4(vC.rgb, a); }',
    });
    this.pts = new THREE.Points(geo, this.mat); this.pts.frustumCulled = false; scene.add(this.pts);
  }
  add(o) { if (this.p.length >= this.cap) this.p.shift(); this.p.push(Object.assign({ t: 0, drag: 0.96, rise: 0, s0: 3, s1: 6, a0: 1 }, o)); }
  clear() { this.p.length = 0; }
  step() {
    const ps = this.p;
    for (let i = ps.length - 1; i >= 0; i--) {
      const q = ps[i]; q.t++; if (q.t >= q.life) { ps.splice(i, 1); continue; }
      q.x += q.vx; q.y += q.vy; q.z += q.vz; q.vx *= q.drag; q.vy = q.vy * q.drag + q.rise; q.vz *= q.drag;
    }
  }
  write() {
    const ps = this.p, n = ps.length;
    for (let i = 0; i < n; i++) {
      const q = ps[i], f = q.t / q.life, c = q.c(f);
      this.pos[i * 3] = q.x; this.pos[i * 3 + 1] = q.y; this.pos[i * 3 + 2] = q.z;
      this.col[i * 4] = c[0]; this.col[i * 4 + 1] = c[1]; this.col[i * 4 + 2] = c[2]; this.col[i * 4 + 3] = c[3];
      this.size[i] = lerp(q.s0, q.s1, f);
    }
    const g = this.pts.geometry; g.setDrawRange(0, n);
    for (const k of ['position', 'color', 'size']) g.attributes[k].needsUpdate = true;
  }
}
const fire = new Particles(2400, true), smoke = new Particles(1400, false);
const fireCol = f => f < 0.18 ? [6, 5, 3.2, 1] : f < 0.5 ? [5, 1.9, 0.5, 1 - (f - 0.18)] : [2.2, 0.5, 0.15, Math.max(0, 1.4 * (1 - f))];
const sparkCol = f => [6, 3.4, 1.2, 1 - f];
const smokeCol = night => f => night ? [0.06, 0.06, 0.08, 0.7 * (1 - f)] : [0.16, 0.14, 0.13, 0.62 * (1 - f) * Math.min(1, f * 6)];

/* ================= world state */
let lv = null;            /* the level from the worker */
let world = null;         /* this run's ground */
const groundRoot = new THREE.Group(); scene.add(groundRoot);
const playRoot = new THREE.Group(); scene.add(playRoot);
let water = null;
const state = { scroll: 0, camX: W / 2, score: 0, lives: 3, bombs: 3, gf: 0, endT: 0, over: 0 };
const player = { x: W / 2, y: 60, inv: 120, bank: 0, fireT: 0, dead: 0, mesh: null };
let air = [], posts = [], shots = [], ebul = [], decals = [], rings = [], clouds = [];
let waveT = 120, bomberT = 1300;
const rig = { D: 400, b: -150, t: 250, hwB: 112, hwT: 180 };

/* the height field */
function hAt(x, y) {
  if (!lv) return 0;
  if (x < 0) x = -x; if (x > W) x = 2 * W - x;
  const GW = lv.GW, GH = lv.GH, fi = clamp(x / 2, 0, GW - 1.001), fj = clamp(y / 2, 0, GH - 1.001), i = fi | 0, j = fj | 0, u = fi - i, v = fj - j, H = lv.height;
  const a = H[j * GW + i], b = H[j * GW + i + 1], c = H[(j + 1) * GW + i], d = H[(j + 1) * GW + i + 1];
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
/* the painted colour at a plan point, 0..1 */
function colAt(x, y) {
  x = clamp(Math.floor(x), 0, W - 1); y = clamp(Math.floor(y), 0, lv.L - 1);
  const o = ((lv.fullL - 1 - y) * W + x) * 4, d = lv.rgba;
  return [d[o] / 255, d[o + 1] / 255, d[o + 2] / 255];
}

/* ================= ground chunks */
const chunks = new Map();
function chunkTexture(k) {
  const r0 = k * CH - PAD, rows = CH + 2 * PAD, data = new Uint8Array(W * rows * 4), src = lv.rgba;
  for (let r = 0; r < rows; r++) {
    const py = clamp(r0 + r, 0, lv.L - 1), so = (lv.fullL - 1 - py) * W * 4;
    data.set(src.subarray(so, so + W * 4), r * W * 4);
  }
  const t = new THREE.DataTexture(data, W, rows, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.MirroredRepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
  t.magFilter = opt.tex === 'pixel' ? THREE.NearestFilter : THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.needsUpdate = true;
  return { t, r0, rows };
}
function terrainGeo(k, r0, rows) {
  const j0 = k * CH / 2, j1 = Math.min((k + 1) * CH / 2, lv.GH - 1), nj = j1 - j0 + 1, x0 = -XPAD, ni = (W + 2 * XPAD) / 2 + 1;
  const pos = new Float32Array(ni * nj * 3), nor = new Float32Array(ni * nj * 3), uv = new Float32Array(ni * nj * 2), idx = [];
  for (let j = 0; j < nj; j++) for (let i = 0; i < ni; i++) {
    const x = x0 + i * 2, y = (j0 + j) * 2, q = j * ni + i, h = hAt(x, y);
    pos[q * 3] = X3(x); pos[q * 3 + 1] = h; pos[q * 3 + 2] = Z3(y);
    const dx = hAt(x + 2, y) - hAt(x - 2, y), dy = hAt(x, y + 2) - hAt(x, y - 2), n = new THREE.Vector3(-dx / 4, 1, dy / 4).normalize();
    nor[q * 3] = n.x; nor[q * 3 + 1] = n.y; nor[q * 3 + 2] = n.z;
    uv[q * 2] = x / W; uv[q * 2 + 1] = (y - r0) / rows;
  }
  for (let j = 0; j < nj - 1; j++) for (let i = 0; i < ni - 1; i++) { const a = j * ni + i, b = a + 1, c = a + ni, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeBoundingSphere();
  return g;
}
/* how tall each kind of building stands */
const BH = { house: 5, farmhouse: 5.5, farm: 5, barn: 6.5, church: 9, works: 8, terrace: 7.5, civic: 10, station: 7, cube: 6, store: 6, block: 12, shed: 3, monument: 13 };
const PLASTER = { house: [0.85, 0.8, 0.7], farmhouse: [0.86, 0.8, 0.68], farm: [0.66, 0.45, 0.3], barn: [0.6, 0.38, 0.24], church: [0.86, 0.83, 0.77], works: [0.55, 0.52, 0.5], station: [0.62, 0.5, 0.42], store: [0.6, 0.57, 0.52], shed: [0.5, 0.42, 0.34], terrace: [0.76, 0.68, 0.58], block: [0.7, 0.66, 0.6], civic: [0.8, 0.76, 0.66], monument: [0.78, 0.75, 0.68], cube: [0.82, 0.8, 0.74] };
function buildingsGeo(items, r0, rows) {
  const rp = [], ru = [], wp = [], wc = [];
  const UV = (x, y) => [x / W, (y - r0) / rows];
  const quadR = (a, b, c, d) => { for (const p of [a, b, c, a, c, d]) { rp.push(p[0], p[1], p[2]); ru.push(...UV(p[3], p[4])); } };
  const triR = (a, b, c) => { for (const p of [a, b, c]) { rp.push(p[0], p[1], p[2]); ru.push(...UV(p[3], p[4])); } };
  const quadW = (a, b, c, d, col) => { for (const p of [a, b, c, a, c, d]) { wp.push(p[0], p[1], p[2]); wc.push(...col); } };
  const triW = (a, b, c, col) => { for (const p of [a, b, c]) { wp.push(p[0], p[1], p[2]); wc.push(...col); } };
  for (const it of items) {
    if (it.gone || !(it.w > 1 && it.h > 1)) continue;
    const x0 = it.x0, x1 = it.x0 + it.w, y0 = it.y0, y1 = it.y0 + it.h, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    let ht = (BH[it.t] || 6) * (0.85 + ((it.seed * 37) % 10) / 30);
    if (it.t === 'church' && it.part === 'tower') ht = 18;
    if (it.t === 'block' || it.t === 'civic') ht += Math.min(it.w, it.h) * 0.15;
    const base = Math.min(hAt(x0, y0), hAt(x1, y0), hAt(x0, y1), hAt(x1, y1), hAt(cx, cy)) - 0.6, top = Math.max(hAt(cx, cy), base + 0.6) + ht;
    const pc = PLASTER[it.t] || [0.75, 0.72, 0.66], rc = colAt(cx, cy), night = lv.night ? 0.3 : 1;
    const col = [lerp(pc[0], rc[0], 0.2) * night, lerp(pc[1], rc[1], 0.2) * night, lerp(pc[2], rc[2], 0.2) * night];
    const P = (x, y, h) => [X3(x), h, Z3(y), x, y];
    const gable = it.style === 'gable' || (/house|farm|barn|church|terrace/.test(it.t) && it.part !== 'tower' && Math.min(it.w, it.h) < 14);
    const ridgeV = it.h >= it.w, rh = gable ? Math.min(it.w, it.h) * 0.42 : 0;
    /* walls */
    const A = P(x0, y0, base), B = P(x1, y0, base), C = P(x1, y1, base), D = P(x0, y1, base);
    const At = P(x0, y0, top), Bt = P(x1, y0, top), Ct = P(x1, y1, top), Dt = P(x0, y1, top);
    quadW(A, B, Bt, At, col); quadW(B, C, Ct, Bt, col); quadW(C, D, Dt, Ct, col); quadW(D, A, At, Dt, col);
    if (!gable) { quadR(At, Bt, Ct, Dt); continue; }
    if (ridgeV) { /* the ridge runs along y; gables at y0 and y1 */
      const R0 = P(cx, y0, top + rh), R1 = P(cx, y1, top + rh);
      quadR(At, R0, R1, Dt); quadR(R0, Bt, Ct, R1);
      triW(At, Bt, R0, col); triW(Ct, Dt, R1, col);
    } else {
      const R0 = P(x0, cy, top + rh), R1 = P(x1, cy, top + rh);
      quadR(At, Bt, R1, R0); quadR(R0, R1, Ct, Dt);
      triW(Bt, Ct, R1, col); triW(Dt, At, R0, col);
    }
  }
  if (!rp.length && !wp.length) return null;
  const g = new THREE.BufferGeometry();
  const n = rp.length / 3, m = wp.length / 3;
  const pos = new Float32Array((n + m) * 3); pos.set(rp); pos.set(wp, n * 3);
  const uv = new Float32Array((n + m) * 2); uv.set(ru);
  const cc = new Float32Array((n + m) * 3); cc.fill(1, 0, n * 3); cc.set(wc, n * 3);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(cc, 3));
  g.addGroup(0, n, 0); g.addGroup(n, m, 1);
  g.computeVertexNormals();
  return g;
}
/* trees: the plan's own, and where the land is painted as wood with none in the plan, a stand of them */
function treesMesh(k) {
  const y0 = k * CH, y1 = (k + 1) * CH, list = [];
  const occ = new Set(), key = (x, y) => (x >> 3) + ',' + (y >> 3);
  for (const t of lv.trees) if (t.y >= y0 && t.y < y1) { list.push({ x: t.x, y: t.y, r: Math.max(1.6, t.r), kind: t.fruit ? 2 : 1 }); occ.add(key(t.x, t.y)); }
  const GW = lv.GW, cm = lv.canopy, step = 5;
  for (let y = y0; y < Math.min(y1, lv.L); y += step) for (let x = 2; x < W - 2; x += step) {
    const jx = x + ((x * 7 + y * 13) % 5) - 2, jy = y + ((x * 11 + y * 3) % 5) - 2, q = (jy >> 1) * GW + (jx >> 1);
    if (cm[q] < 4 || occ.has(key(jx, jy))) continue;
    if (((jx * 92821 + jy * 68917) >>> 0) % 7 > 4) continue;
    list.push({ x: jx, y: jy, r: 2.6 + ((jx * 31 + jy * 17) % 7) * 0.25, kind: 0 });
  }
  if (!list.length) return null;
  const conifer = lv.level === 4 || lv.level === 5;
  const geo = conifer ? new THREE.ConeGeometry(1, 2.6, 6).translate(0, 0.9, 0) : G.blob;
  const mesh = new THREE.InstancedMesh(geo, M.tree, list.length);
  const m4 = new THREE.Matrix4(), c = new THREE.Color(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
  list.forEach((t, i) => {
    const h = hAt(t.x, t.y), r = t.r * 1.15;
    p.set(X3(t.x), h + (conifer ? 0 : r * 0.75), Z3(t.y)); e.set(0, (t.x * 1.7 + t.y) % TAU, 0); q.setFromEuler(e); s.set(r, conifer ? r * 1.25 : r * 0.9, r);
    m4.compose(p, q, s); mesh.setMatrixAt(i, m4);
    const pc = colAt(t.x, t.y), lift = lv.night ? 1.0 : 1.15; c.setRGB(pc[0] * lift, pc[1] * lift, pc[2] * lift, THREE.SRGBColorSpace); mesh.setColorAt(i, c);
  });
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}
function buildChunk(k) {
  const { t, r0, rows } = chunkTexture(k);
  const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.92, metalness: 0 });
  if (lv.night) { mat.emissiveMap = t; mat.emissive = new THREE.Color(1, 1, 1); mat.emissiveIntensity = 0.75; }
  const grp = new THREE.Group();
  const ter = new THREE.Mesh(terrainGeo(k, r0, rows), mat); ter.receiveShadow = true; grp.add(ter);
  const items = lv.items.filter(it => { const cy = it.y0 + it.h / 2; return cy >= k * CH && cy < (k + 1) * CH; });
  const bg = buildingsGeo(items, r0, rows);
  if (bg) { const b = new THREE.Mesh(bg, [mat, M.wall]); b.castShadow = b.receiveShadow = true; grp.add(b); }
  const tr = treesMesh(k); if (tr) grp.add(tr);
  groundRoot.add(grp);
  chunks.set(k, { grp, mat, tex: t });
}
function dropChunk(k) {
  const c = chunks.get(k); if (!c) return;
  groundRoot.remove(c.grp);
  c.grp.traverse(o => { if (o.geometry && !Object.values(G).includes(o.geometry)) o.geometry.dispose(); });
  c.mat.dispose(); c.tex.dispose(); chunks.delete(k);
}
function keepChunks(budget) {
  const lo = Math.floor((state.scroll - 80) / CH), hi = Math.floor((state.scroll + rig.t - rig.b + 120) / CH), last = Math.ceil(lv.L / CH) - 1;
  for (const k of [...chunks.keys()]) if (k < lo - 1 || k > hi + 1) dropChunk(k);
  for (let k = Math.max(0, lo); k <= Math.min(last, hi + 1) && budget > 0; k++) if (!chunks.has(k)) { buildChunk(k); budget--; }
}

/* ================= the camera rig: a tilted view whose bottom edge shows 224 px of the flying plane */
const ray = new THREE.Raycaster(), flyPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -FLY), hit = new THREE.Vector3();
function onFly(nx, ny) { ray.setFromCamera(new THREE.Vector2(nx, ny), camera); return ray.ray.intersectPlane(flyPlane, hit) ? { x: hit.x, y: -hit.z } : null; }
function placeCam(tx, ty, D) { camera.position.set(tx, FLY + D * Math.cos(TILT), Z3(ty) + D * Math.sin(TILT)); camera.lookAt(tx, FLY, Z3(ty)); camera.updateMatrixWorld(); }
function solveRig() {
  let lo = 50, hi = 4000;
  for (let i = 0; i < 40; i++) { const D = (lo + hi) / 2; placeCam(0, 0, D); const a = onFly(-1, -1), b = onFly(1, -1); if (b.x - a.x > SW) hi = D; else lo = D; }
  rig.D = (lo + hi) / 2; placeCam(0, 0, rig.D);
  const bl = onFly(-1, -1), br = onFly(1, -1), tl = onFly(-1, 1), tr = onFly(1, 1);
  Object.assign(rig, { b: bl.y, t: tl.y, hwB: (br.x - bl.x) / 2, hwT: (tr.x - tl.x) / 2 });
}
/* the view's half width on the flying plane at plan row y */
const halfAt = y => lerp(rig.hwB, rig.hwT, clamp((y - state.scroll) / (rig.t - rig.b), 0, 1.4));
const inView = (x, y, m = 0) => y > state.scroll - m && y < state.scroll + rig.t - rig.b + m && Math.abs(x - state.camX) < halfAt(y) + m;
function camTarget() {
  const span = W - SW;
  if (opt.cam === 'off') return W / 2;
  if (opt.cam === 'prop') return SW / 2 + (player.x - 8) / (W - 16) * span;
  const Mg = 72, sx = player.x - (state.camX - SW / 2);
  const left = sx < Mg ? player.x - Mg : sx > SW - Mg ? player.x - (SW - Mg) : state.camX - SW / 2;
  return clamp(left, 0, span) + SW / 2;
}

/* ================= level setup */
const loadEl = document.getElementById('loading'), loadText = document.getElementById('loadText');
const worker = new Worker('./ground-worker.js');
const cache = new Map();
let pending = null;
function requestLevel(n) {
  if (cache.has(n)) return Promise.resolve(cache.get(n));
  if (pending && pending.n === n) return pending.p;
  const p = new Promise((res, rej) => {
    const prev = worker.onmessage;
    worker.onmessage = e => {
      const d = e.data;
      if (d.type === 'progress') { if (!lv || lv.level !== n || loadEl.style.display !== 'none') loadText.textContent = d.text; return; }
      worker.onmessage = prev; pending = null;
      if (d.type === 'error') return rej(new Error(d.text));
      cache.clear(); cache.set(n, d); res(d);
    };
    worker.postMessage({ level: n });
  });
  pending = { n, p };
  return p;
}
async function startLevel(n) {
  opt.level = n; document.getElementById('selLevel').value = String(n);
  loadEl.style.display = 'flex'; loadText.textContent = 'BUILDING LEVEL ' + n;
  let d;
  try { d = await requestLevel(n); } catch (e) { loadText.textContent = 'CANNOT BUILD LEVEL ' + n + ': ' + e.message; return; }
  setupLevel(d);
  loadEl.style.display = 'none';
  toast('LEVEL ' + n, LEVEL_NAMES[n] + ' · VOGELFREI 448');
}
function clearPlay() {
  for (const k of [...chunks.keys()]) dropChunk(k);
  for (const o of [...playRoot.children]) playRoot.remove(o);
  air = []; posts = []; shots = []; ebul = []; decals = []; rings = []; clouds = [];
  fire.clear(); smoke.clear();
}
function setupLevel(d) {
  clearPlay();
  lv = d;
  rs = 1989 + d.level * 77;
  const night = d.night;
  scene.background = new THREE.Color(night ? 0x05070d : 0x9db8d0);
  scene.fog = new THREE.Fog(night ? 0x05070d : 0xa8bfd4, 900, 1700); /* (the near and far are set from the camera's distance each frame) */
  scene.environment = skyEnv(night);
  hemi.color.set(night ? 0x2a3a66 : 0xc8dcff); hemi.groundColor.set(night ? 0x0a0806 : 0x4a3a2a); hemi.intensity = night ? 0.35 : 1.1;
  sun.color.set(night ? 0x8aa0ff : 0xfff0d8); sun.intensity = night ? 0.45 : 2.4;
  engineLight.intensity = night ? 900 : 0;
  if (water) { scene.remove(water); water.geometry.dispose(); water.material.dispose(); }
  water = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2),
    new THREE.MeshPhysicalMaterial({ color: night ? 0x0a1830 : 0x1d5a86, transparent: true, opacity: night ? 0.45 : 0.32, roughness: 0.22, metalness: 0, specularIntensity: 0.35, normalMap: waterNormals, normalScale: new THREE.Vector2(0.25, 0.25), envMapIntensity: night ? 0.3 : 0.55, depthWrite: false }));
  water.receiveShadow = true; water.renderOrder = 2; scene.add(water);
  Object.assign(state, { scroll: 0, camX: W / 2, gf: 0, endT: 0, over: 0 });
  Object.assign(player, { x: W / 2, y: 60, inv: 150, dead: 0, fireT: 0, bank: 0 });
  if (!player.mesh) player.mesh = playerModel();
  playRoot.add(player.mesh);
  /* ground targets: the plan's gun slots and its ships */
  const HP = { flak: 4, aatower: 9, bunker: 9, arty: 7, search: 3, gen: 5, parked: 3, tank: 6, sub: 10 };
  for (const s of lv.slots) {
    if (!HP[s.kind]) continue;
    const m = gunModel(s.kind), h = s.kind === 'sub' ? 0 : Math.max(0, hAt(s.x, s.y));
    m.position.set(X3(s.x), h, Z3(s.y)); if (s.kind === 'sub') m.rotation.y = (s.h || 0) > (s.w || 0) ? 0 : Math.PI / 2;
    playRoot.add(m);
    posts.push({ kind: s.kind, x: s.x, y: s.y, gh: h, hp: HP[s.kind], r: s.kind === 'sub' ? 10 : 7, shoots: /flak|aatower|bunker|arty|tank/.test(s.kind), cd: 60 + rnd(0, 90), mesh: m, dead: false, score: 300 });
  }
  for (const s of lv.ships.concat(lv.boats.map(b => Object.assign({ kind: 'boat', ori: b.h > b.w ? 'v' : 'h', bow: 1 }, b)))) {
    const m = shipModel(s), cx = s.x0 + s.w / 2, cy = s.y0 + s.h / 2;
    m.position.set(X3(cx), 0, Z3(cy)); playRoot.add(m);
    posts.push({ kind: 'ship', x: cx, y: cy, gh: 0, hp: s.kind === 'boat' ? 4 : 18, r: Math.max(s.w, s.h) / 2, shoots: s.kind !== 'boat', cd: 90 + rnd(0, 90), mesh: m, dead: false, score: s.kind === 'boat' ? 200 : 800, sink: 0 });
  }
  air = []; waveT = 150; bomberT = 1100;
  solveRig(); keepChunks(99); hud(true);
}

/* ================= spawning */
function spawnFighter(x, y, path, delay) { const m = fighterModel(); m.visible = false; playRoot.add(m); air.push({ kind: 'fighter', x, y, vx: 0, vy: 0, hp: 2, r: 9, t: -delay, path, mesh: m, fired: false, score: 100 }); }
function wave() {
  const top = state.scroll + rig.t - rig.b + 30, kind = Math.floor(rnd(0, 4));
  if (kind === 0) { /* a column diving down, weaving */
    const x = clamp(player.x + rnd(-80, 80), 30, W - 30);
    for (let i = 0; i < 5; i++) spawnFighter(x, top, { type: 'dive', x0: x, amp: rnd(20, 40), ph: rnd(0, TAU) }, i * 14);
  } else if (kind === 1) { /* a sweep from the side, beyond the screen's edge (the wide world) */
    const fromLeft = rnd() < 0.5, y = state.scroll + (rig.t - rig.b) * rnd(0.55, 0.8);
    for (let i = 0; i < 6; i++) spawnFighter(fromLeft ? -20 : W + 20, y, { type: 'sweep', dir: fromLeft ? 1 : -1, y0: y - state.scroll, curve: rnd(0.4, 0.8) }, i * 12);
  } else if (kind === 2) { /* a V, slow, firing */
    const x = clamp(state.camX + rnd(-60, 60), 50, W - 50);
    [[0, 0], [-16, 14], [16, 14], [-32, 28], [32, 28]].forEach(([dx, dy], i) => spawnFighter(x + dx, top + dy, { type: 'v', x0: x + dx, hold: 160 + rnd(0, 60) }, 0));
  } else { /* a pincer: two lines from the top corners of the view */
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) spawnFighter(state.camX + s * (halfAt(top) + 10), top, { type: 'pincer', s }, i * 12);
  }
}
function spawnBomber() {
  const m = bomberModel(); playRoot.add(m);
  air.push({ kind: 'bomber', x: clamp(state.camX + rnd(-50, 50), 60, W - 60), y: state.scroll + rig.t - rig.b + 50, vx: 0, vy: 0, hp: 40, r: 18, t: 0, path: { type: 'bomber' }, mesh: m, fireT: 80, score: 1500 });
}

/* ================= combat */
function aimShot(x, y, sp, spread = 0, alt = FLY) {
  const a = Math.atan2(player.y - y, player.x - x) + spread;
  ebul.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + SCROLL, alt, t: 0 });
}
function explode(x, y, alt, big, ground) {
  const X = X3(x), Z = Z3(y), n = big ? 70 : 28;
  for (let i = 0; i < n; i++) {
    const a = rnd(0, TAU), b = rnd(-1, 1), s = rnd(0.25, big ? 2.6 : 1.5);
    fire.add({ x: X, y: alt, z: Z, vx: Math.cos(a) * s, vy: Math.abs(b) * s * 0.8 + 0.2, vz: Math.sin(a) * s, life: rnd(18, big ? 50 : 32), s0: rnd(4, big ? 11 : 7), s1: rnd(8, big ? 22 : 12), c: fireCol, drag: 0.92 });
  }
  for (let i = 0; i < (big ? 26 : 10); i++) {
    const a = rnd(0, TAU), s = rnd(1.5, big ? 4.5 : 3);
    fire.add({ x: X, y: alt, z: Z, vx: Math.cos(a) * s, vy: rnd(0.5, 2.5), vz: Math.sin(a) * s, life: rnd(14, 30), s0: 1.6, s1: 0.4, c: sparkCol, drag: 0.95, rise: -0.08 });
  }
  const sc = smokeCol(lv && lv.night);
  for (let i = 0; i < (big ? 22 : 8); i++) {
    const a = rnd(0, TAU), s = rnd(0.1, big ? 1.1 : 0.6);
    smoke.add({ x: X, y: alt + 2, z: Z, vx: Math.cos(a) * s, vy: rnd(0.1, 0.5), vz: Math.sin(a) * s, life: rnd(50, big ? 120 : 80), s0: rnd(6, 10), s1: rnd(18, big ? 40 : 26), c: sc, drag: 0.97, rise: 0.004 });
  }
  flash(x, y, alt, big ? 9000 : 3500, big ? 26 : 14);
  if (ground) {
    const d = new THREE.Mesh(G.scorch, M.scorch); const s = big ? 30 : 16; d.scale.set(s, 1, s); d.position.set(X, Math.max(0.2, hAt(x, y) + 0.25), Z); d.rotation.y = rnd(0, TAU); d.renderOrder = 1; playRoot.add(d); decals.push(d);
  }
}
function nova() {
  if (state.bombs <= 0 || player.dead) return;
  state.bombs--; hud(true);
  const x = player.x, y = player.y + 70;
  rings.push({ x, y, t: 0, mesh: (() => { const m = new THREE.Mesh(G.ring, M.ring.clone()); m.rotation.x = -Math.PI / 2; m.position.set(X3(x), FLY - 4, Z3(y)); playRoot.add(m); return m; })() });
  for (let i = 0; i < 6; i++) setTimeoutF(i * 5, () => explode(x + rnd(-50, 50), y + rnd(-40, 50), rnd(6, FLY), true, true));
  flash(x, y, FLY, 30000, 40, 0xfff0d0);
  ebul.length = 0;
  for (const e of air) if (Math.hypot(e.x - x, e.y - y) < 130) e.hp -= 30;
  for (const p of posts) if (!p.dead && Math.hypot(p.x - x, p.y - y) < 110) p.hp -= 30;
}
const later = [];
function setTimeoutF(n, f) { later.push({ n, f }); }
function killAir(e) {
  e.dead = true; playRoot.remove(e.mesh); state.score += e.score;
  explode(e.x, e.y, FLY, e.kind === 'bomber', false);
  if (e.kind === 'bomber') for (let i = 1; i < 5; i++) setTimeoutF(i * 7, () => explode(e.x + rnd(-20, 20), e.y + rnd(-14, 14), FLY - i * 3, true, false));
}
function killPost(p) {
  p.dead = true; state.score += p.score;
  explode(p.x, p.y, p.gh + 4, p.kind === 'ship' || p.kind === 'aatower', true);
  if (p.kind === 'ship') { p.sink = 1; }
  else { p.mesh.traverse(o => { if (o.isMesh) o.material = M.wreck; }); p.mesh.scale.y = 0.45; if (p.mesh.userData.turret) p.mesh.userData.turret.rotation.z = 0.5; }
  p.smoke = 240;
}
function hitPlayer() {
  if (opt.god || player.inv > 0 || player.dead) return;
  explode(player.x, player.y, FLY, true, false);
  player.dead = 90; player.mesh.visible = false; state.lives--; hud(true);
  ebul.length = 0;
}

/* ================= input */
const keys = {};
addEventListener('keydown', e => {
  if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return;
  keys[e.code] = true;
  if (e.code === 'KeyX') nova();
  else if (e.code === 'KeyP' || e.code === 'Escape') { opt.paused = !opt.paused; toast(opt.paused ? 'PAUSED' : ''); }
  else if (e.code === 'KeyF') { opt.fast = !opt.fast; toast(opt.fast ? 'FAST FORWARD' : ''); }
  else if (e.code === 'KeyC') setCam({ prop: 'push', push: 'off', off: 'prop' }[opt.cam]);
  else if (e.code === 'KeyL') startLevel(opt.level % 6 + 1);
  if (/^Arrow|^Space$/.test(e.code)) e.preventDefault();
});
addEventListener('keyup', e => { keys[e.code] = false; });
let drag = null, touchFire = false;
renderer.domElement.addEventListener('pointerdown', e => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; touchFire = e.pointerType !== 'mouse' || touchFire; try { renderer.domElement.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } });
renderer.domElement.addEventListener('pointermove', e => {
  if (!drag || drag.id !== e.pointerId) return;
  const sc = renderer.domElement.getBoundingClientRect().width / SW;
  player.x += (e.clientX - drag.x) / sc * 1.3; player.y -= (e.clientY - drag.y) / sc * 1.3; drag.x = e.clientX; drag.y = e.clientY;
});
const endDrag = e => { if (drag && drag.id === e.pointerId) drag = null; };
renderer.domElement.addEventListener('pointerup', endDrag); renderer.domElement.addEventListener('pointercancel', endDrag);
renderer.domElement.addEventListener('dblclick', nova);
document.addEventListener('visibilitychange', () => { if (document.hidden) opt.paused = true; });
function padInput() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) if (p) {
    const ax = Math.abs(p.axes[0]) > 0.2 ? p.axes[0] : 0, ay = Math.abs(p.axes[1]) > 0.2 ? p.axes[1] : 0;
    const b = i => p.buttons[i] && p.buttons[i].pressed;
    return { dx: ax + (b(15) ? 1 : 0) - (b(14) ? 1 : 0), dy: -ay + (b(12) ? 1 : 0) - (b(13) ? 1 : 0), fire: b(0) || b(7), bomb: b(1) };
  }
  return null;
}

/* ================= one simulation step (60 per second) */
let padBomb = false;
function step() {
  state.gf++;
  for (let i = later.length - 1; i >= 0; i--) if (--later[i].n <= 0) { const f = later[i].f; later.splice(i, 1); f(); }
  const span = rig.t - rig.b, endAt = lv.L - span - 8;
  if (state.scroll < endAt) state.scroll += SCROLL; else if (!state.endT) { state.endT = 1; toast('LEVEL ' + opt.level + ' CLEAR', 'SCORE ' + state.score); }
  if (state.endT && ++state.endT > 200) { startLevel(opt.level % 6 + 1); state.endT = 0; return; }
  player.y += SCROLL;
  /* the player */
  const pad = padInput();
  if (!player.dead) {
    let dx = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0), dy = (keys.ArrowUp || keys.KeyW ? 1 : 0) - (keys.ArrowDown || keys.KeyS ? 1 : 0);
    if (pad) { dx += pad.dx; dy += pad.dy; if (pad.bomb && !padBomb) nova(); padBomb = pad.bomb; }
    const l = Math.hypot(dx, dy) || 1, sp = SPEED / Math.max(1, l);
    const ox = player.x;
    player.x += dx * sp; player.y += dy * sp;
    player.y = clamp(player.y, state.scroll + 14, state.scroll + span - 70);
    const hw = halfAt(player.y) - 10;
    player.x = clamp(player.x, 10, W - 10);
    if (opt.cam === 'off') player.x = clamp(player.x, state.camX - hw, state.camX + hw); /* (the other two cameras keep the ship on screen by themselves) */
    player.bank = lerp(player.bank, clamp((player.x - ox) / SPEED, -1, 1), 0.12);
    const firing = keys.KeyZ || keys.Space || touchFire || (pad && pad.fire) || qs.get('autofire') === '1';
    if (firing && --player.fireT <= 0) {
      player.fireT = 5;
      for (const sx of [-4, 4]) shots.push({ x: player.x + sx, y: player.y + 10, vx: sx * 0.03, vy: 7 });
      if (state.gf % 10 < 5) flash(player.x, player.y + 12, FLY, 600, 4, 0xffd080);
    }
    if (player.inv > 0) player.inv--;
  } else if (--player.dead <= 0) {
    if (state.lives <= 0) { state.lives = 3; state.bombs = 3; state.score = 0; toast('GAME OVER', 'THE DEMO FLIES ON'); }
    player.dead = 0; player.inv = 150; player.x = state.camX; player.y = state.scroll + 50; state.bombs = Math.max(state.bombs, 2); player.mesh.visible = true; hud(true);
  }
  /* the camera follows the ship across the wide world */
  state.camX = lerp(state.camX, camTarget(), opt.cam === 'off' ? 1 : 0.25);
  /* waves */
  if (!state.endT) {
    if (--waveT <= 0) { wave(); waveT = 200 + rnd(0, 140); }
    if (--bomberT <= 0) { spawnBomber(); bomberT = 1500 + rnd(0, 600); }
  }
  /* shots */
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i]; s.x += s.vx; s.y += s.vy;
    let gone = s.y > state.scroll + span + 40;
    for (const e of air) if (!gone && !e.dead && e.t >= 0 && Math.abs(e.x - s.x) < e.r && Math.abs(e.y - s.y) < e.r) { e.hp--; e.hit = 4; gone = true; if (e.hp <= 0) killAir(e); else fire.add({ x: X3(s.x), y: FLY, z: Z3(s.y), vx: 0, vy: 0.3, vz: 0, life: 8, s0: 5, s1: 2, c: sparkCol }); }
    for (const p of posts) if (!gone && !p.dead && Math.abs(p.x - s.x) < p.r && Math.abs(p.y - s.y) < p.r && inView(p.x, p.y)) { p.hp--; p.hit = 4; gone = true; if (p.hp <= 0) killPost(p); }
    if (gone) shots.splice(i, 1);
  }
  /* air */
  for (const e of air) {
    if (e.dead) continue;
    e.t++; if (e.t < 0) continue;
    e.mesh.visible = true;
    const P = e.path, ox = e.x, oy = e.y - SCROLL;
    if (P.type === 'dive') { e.y += SCROLL - 1.5; e.x = P.x0 + Math.sin(e.t * 0.035 + P.ph) * P.amp; if (!e.fired && e.y < player.y + 150) { e.fired = true; aimShot(e.x, e.y, 1.6); } }
    else if (P.type === 'sweep') { e.x += P.dir * 2.1; e.y = state.scroll + P.y0 - Math.sin(e.t * 0.012) * 90 * P.curve; if (!e.fired && Math.abs(e.x - state.camX) < 60) { e.fired = true; aimShot(e.x, e.y, 1.5); } }
    else if (P.type === 'v') { if (e.t < P.hold) { e.y += SCROLL - 0.7; if (e.t % 70 === 40 && inView(e.x, e.y)) aimShot(e.x, e.y, 1.4); } else { e.y += SCROLL - 2.2; e.x += (e.x - P.x0 >= 0 ? 1 : -1) * 0.8; } }
    else if (P.type === 'pincer') { const tx = player.x + P.s * 20; e.x += clamp(tx - e.x, -1.6, 1.6); e.y += SCROLL - 1.7; if (!e.fired && e.t > 50) { e.fired = true; aimShot(e.x, e.y, 1.5); } }
    else if (P.type === 'bomber') {
      e.y += SCROLL - 0.35; e.x += (state.camX - e.x) * 0.004;
      if (--e.fireT <= 0 && inView(e.x, e.y)) { e.fireT = 70; for (let k = -2; k <= 2; k++) aimShot(e.x, e.y - 10, 1.3, k * 0.18); }
    }
    e.vx = e.x - ox; e.vy = (e.y - SCROLL) - oy;
    if (e.y < state.scroll - 40 || e.x < -60 || e.x > W + 60) { e.dead = true; playRoot.remove(e.mesh); continue; }
    if (e.hp <= 0) { killAir(e); continue; }
    if (!player.dead && Math.abs(e.x - player.x) < e.r * 0.7 && Math.abs(e.y - player.y) < e.r * 0.7) { hitPlayer(); if (e.kind === 'fighter') killAir(e); }
  }
  air = air.filter(e => !e.dead);
  /* ground targets */
  for (const p of posts) {
    if (p.dead) {
      if (p.smoke > 0) { p.smoke--; if (p.smoke % 6 === 0) smoke.add({ x: X3(p.x) + rnd(-2, 2), y: p.gh + 4, z: Z3(p.y) + rnd(-2, 2), vx: 0.05, vy: 0.35, vz: -0.08, life: 110, s0: 5, s1: 22, c: smokeCol(lv.night), drag: 0.99 }); if (p.smoke % 9 === 0) fire.add({ x: X3(p.x), y: p.gh + 3, z: Z3(p.y), vx: rnd(-0.1, 0.1), vy: 0.3, vz: 0, life: 22, s0: 5, s1: 2, c: fireCol }); }
      if (p.sink) { p.sink++; p.mesh.position.y = -p.sink * 0.025; p.mesh.rotation.z = Math.min(0.25, p.sink * 0.002); }
      continue;
    }
    if (p.hp <= 0) { killPost(p); continue; }
    const vis = inView(p.x, p.y, -6), t = p.mesh.userData.turret;
    if (t) { const want = Math.atan2(-(X3(player.x) - X3(p.x)), -(Z3(player.y) - Z3(p.y))); let d = want - t.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); t.rotation.y += clamp(d, -0.05, 0.05); }
    if (p.shoots && vis && !player.dead && --p.cd <= 0) {
      p.cd = p.kind === 'ship' ? 100 : p.kind === 'aatower' ? 80 : 120 + rnd(0, 60);
      if (Math.hypot(player.x - p.x, player.y - p.y) > 40) {
        if (p.kind === 'arty' || p.kind === 'ship') for (let k = -1; k <= 1; k++) aimShot(p.x, p.y, 1.2, k * 0.2, p.gh + 6);
        else aimShot(p.x, p.y, 1.5, 0, p.gh + (p.kind === 'aatower' ? 18 : 5));
        flash(p.x, p.y, p.gh + 6, 1200, 6, 0xffc070);
      }
    }
    if (p.y < state.scroll - 120 && !p.gone) { p.gone = true; }
  }
  /* enemy bullets */
  for (let i = ebul.length - 1; i >= 0; i--) {
    const b = ebul[i]; b.x += b.vx; b.y += b.vy; b.t++; if (b.alt < FLY) b.alt = Math.min(FLY, b.alt + 1.4);
    if (!inView(b.x, b.y, 30)) { ebul.splice(i, 1); continue; }
    if (b.alt >= FLY - 3 && !player.dead && Math.abs(b.x - player.x) < 3.2 && Math.abs(b.y - player.y) < 3.2) { ebul.splice(i, 1); hitPlayer(); }
  }
  /* blasts */
  for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.t++; const s = 8 + r.t * 5; r.mesh.scale.set(s, s, 1); r.mesh.material.opacity = Math.max(0, 1 - r.t / 34); if (r.t > 34) { playRoot.remove(r.mesh); r.mesh.material.dispose(); rings.splice(i, 1); } }
  for (let i = decals.length - 1; i >= 0; i--) if (-decals[i].position.z < state.scroll - 200) { playRoot.remove(decals[i]); decals.splice(i, 1); }
  for (const p of posts) if (p.gone && p.mesh.parent && !p.removed) { p.removed = true; playRoot.remove(p.mesh); }
  fire.step(); smoke.step();
  for (const f of flashes) if (f.t < f.life) f.t++;
  /* clouds: a few drifting banks above the flight, in the wide world */
  if (opt.clouds && state.gf % 150 === 0 && clouds.length < 9) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: lv.night ? 0.14 : 0.34, depthWrite: false, fog: false, color: lv.night ? 0x5a6a8a : 0xffffff }));
    const sz = rnd(140, 240); s.scale.set(sz, sz * 0.62, 1); s.position.set(X3(rnd(-40, W + 40)), FLY + rnd(55, 95), Z3(state.scroll + span + rnd(80, 300))); s.renderOrder = 5;
    playRoot.add(s); clouds.push({ s, vx: rnd(-0.15, 0.15) });
  }
  for (let i = clouds.length - 1; i >= 0; i--) { const c = clouds[i]; c.s.position.x += c.vx; c.s.position.z += 0.12; c.s.visible = opt.clouds; if (-c.s.position.z < state.scroll - 220) { playRoot.remove(c.s); c.s.material.dispose(); clouds.splice(i, 1); } }
}

/* ================= drawing */
const shotMesh = new THREE.InstancedMesh(G.shot, M.shot, 240), ebulMesh = new THREE.InstancedMesh(G.ebul, M.ebul, 400), ebulCore = new THREE.InstancedMesh(G.ebul, M.ebulCore, 400);
for (const m of [shotMesh, ebulMesh, ebulCore]) { m.frustumCulled = false; m.count = 0; scene.add(m); }
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
function draw(dt) {
  const span = rig.t - rig.b, sy = state.scroll;
  placeCam(X3(state.camX), sy - rig.b, rig.D);
  /* the sun's shadow box follows the view */
  const cx = X3(state.camX), cz = Z3(sy + span * 0.45);
  sun.target.position.set(cx, 0, cz); sun.position.set(cx - 260, 420, cz - 220);
  sun.castShadow = opt.shadows;
  if (scene.fog) { scene.fog.near = rig.D + 120; scene.fog.far = rig.D + 1100; }
  if (water) { water.position.set(cx, 0, cz); water.material.normalMap.offset.set(state.gf * 0.0006, -state.gf * 0.0011 - sy / 240); }
  /* the player */
  const pm = player.mesh;
  if (pm) {
    pm.position.set(X3(player.x), FLY + Math.sin(state.gf * 0.05) * 0.6, Z3(player.y));
    _e.set(0, -player.bank * 0.15, -player.bank * 0.6); pm.userData.body.rotation.copy(_e);
    pm.visible = !player.dead && !(player.inv > 0 && (state.gf >> 2) % 2);
    for (const f of pm.userData.flames) f.scale.set(1, 1, 0.7 + Math.sin(state.gf * 0.9 + f.position.x) * 0.25 + rnd(0, 0.2));
    engineLight.position.set(X3(player.x), FLY - 4, Z3(player.y - 14)); engineLight.intensity = lv.night && !player.dead ? 900 : 0;
  }
  /* air */
  for (const e of air) {
    if (e.t < 0) continue;
    const m = e.mesh; m.position.set(X3(e.x), FLY + (e.kind === 'bomber' ? 4 : 0), Z3(e.y));
    const vx = e.vx, vy = e.vy, sp = Math.hypot(vx, vy);
    if (sp > 0.05) { const yaw = Math.atan2(-vx, vy); let d = yaw - m.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); m.rotation.y += d * 0.2; }
    m.userData.body.rotation.z = lerp(m.userData.body.rotation.z, clamp(-(e.vx) * 0.5, -0.9, 0.9) * (Math.cos(m.rotation.y) < 0 ? -1 : 1), 0.1);
    if (m.userData.prop) m.userData.prop.rotation.z += 0.9;
    if (m.userData.props) for (const p of m.userData.props) p.rotation.z += 0.8;
    if (e.hit) { e.hit--; m.userData.body.position.y = e.hit % 2 ? 0.6 : 0; }
  }
  /* shots and bullets */
  shotMesh.count = Math.min(shots.length, 240);
  for (let i = 0; i < shotMesh.count; i++) { const s = shots[i]; _p.set(X3(s.x), FLY, Z3(s.y)); _m.makeTranslation(_p.x, _p.y, _p.z); shotMesh.setMatrixAt(i, _m); }
  shotMesh.instanceMatrix.needsUpdate = true;
  const n = Math.min(ebul.length, 400); ebulMesh.count = ebulCore.count = n;
  for (let i = 0; i < n; i++) {
    const b = ebul[i], pulse = 1 + Math.sin((state.gf + i * 7) * 0.4) * 0.15;
    _p.set(X3(b.x), b.alt, Z3(b.y)); _s.set(pulse, pulse, pulse); _m.compose(_p, _q, _s); ebulMesh.setMatrixAt(i, _m);
    _s.setScalar(0.5); _m.compose(_p, _q, _s); ebulCore.setMatrixAt(i, _m);
  }
  ebulMesh.instanceMatrix.needsUpdate = ebulCore.instanceMatrix.needsUpdate = true;
  /* lights */
  for (const f of flashes) { const k = f.t >= f.life ? 0 : 1 - f.t / f.life; f.l.intensity = f.i0 * k * k * (lv.night ? 1.6 : 1); }
  if (lv.night) {
    const near = posts.filter(p => p.kind === 'search' && !p.dead && Math.abs(p.y - sy - span / 2) < span).sort((a, b) => Math.abs(a.y - sy - span / 2) - Math.abs(b.y - sy - span / 2));
    beams.forEach((s, i) => {
      const p = near[i]; if (!p) { s.intensity = 0; return; }
      const sweep = Math.sin(state.gf * 0.012 + i * 2.1) * 60, tx = p.x + sweep, ty = p.y + 60 + Math.cos(state.gf * 0.009 + i) * 40;
      s.position.set(X3(p.x), p.gh + 9, Z3(p.y)); s.target.position.set(X3(tx), FLY, Z3(ty)); s.intensity = 60000;
      const t = p.mesh.userData.turret; if (t) t.rotation.y = Math.atan2(-(X3(tx) - X3(p.x)), -(Z3(ty) - Z3(p.y)));
    });
  } else beams.forEach(s => { s.intensity = 0; });
  fire.write(); smoke.write();
  const sc = renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
  fire.mat.uniforms.scale.value = smoke.mat.uniforms.scale.value = sc;
  bloom.enabled = opt.bloom;
  renderer.info.reset();
  composer.render(dt);
}

/* ================= HUD */
const $ = id => document.getElementById(id);
const msgEl = $('msg');
let msgT = 0;
function toast(s, sub) { msgEl.innerHTML = s ? s + (sub ? '<small>' + sub + '</small>' : '') : ''; msgEl.style.opacity = s ? 1 : 0; msgT = s ? 180 : 0; }
let hudLast = '';
function hud(force) {
  const s = state.score + '|' + state.lives + '|' + state.bombs + '|' + opt.level;
  if (!force && s === hudLast) return; hudLast = s;
  $('score').textContent = state.score; $('lives').textContent = Math.max(0, state.lives); $('bombs').textContent = state.bombs; $('lvl').textContent = 'LEVEL ' + opt.level + ' · ' + LEVEL_NAMES[opt.level];
}
function setCam(m) { opt.cam = m; $('selCam').value = m; $('cam').textContent = 'CAMERA: ' + { prop: 'PROPORTIONAL', push: 'EDGE PUSH', off: 'OFF (224)' }[m]; }
$('panelBtn').onclick = () => { $('panel').classList.toggle('open'); };
$('btnClose').onclick = () => { $('panel').classList.remove('open'); };
$('btnRestart').onclick = () => { $('panel').classList.remove('open'); state.score = 0; state.lives = 3; state.bombs = 3; startLevel(opt.level); };
$('selLevel').onchange = e => { $('panel').classList.remove('open'); startLevel(+e.target.value); };
$('selCam').onchange = e => setCam(e.target.value);
$('selTex').value = opt.tex;
$('selTex').onchange = e => { opt.tex = e.target.value; for (const c of chunks.values()) { c.tex.magFilter = opt.tex === 'pixel' ? THREE.NearestFilter : THREE.LinearFilter; c.tex.needsUpdate = true; } };
for (const [id, k] of [['ckBloom', 'bloom'], ['ckShadow', 'shadows'], ['ckClouds', 'clouds'], ['ckGod', 'god']]) { $(id).checked = opt[k]; $(id).onchange = e => { opt[k] = e.target.checked; }; }
setCam(opt.cam);

/* ================= sizing, loop */
function resize() {
  const r = stage.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
  renderer.setSize(w, h, false); composer.setSize(w, h); bloom.resolution.set(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  solveRig();
}
addEventListener('resize', resize);
resize();

let last = performance.now(), acc = 0, fpsN = 0, fpsT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  fpsN++; fpsT += dt; if (fpsT > 0.5) { $('fps').textContent = Math.round(fpsN / fpsT) + ' FPS · ' + renderer.info.render.calls + ' DRAWS'; fpsN = 0; fpsT = 0; }
  if (!lv || loadEl.style.display !== 'none') return;
  if (!opt.paused) {
    acc += dt; let n = 0;
    const steps = opt.fast ? 4 : 1;
    while (acc >= 1 / 60 && n < 5 * steps) { for (let k = 0; k < steps; k++) step(); acc -= 1 / 60; n++; }
    if (acc > 0.1) acc = 0;
  }
  if (msgT > 0 && !opt.paused && --msgT === 0) msgEl.style.opacity = 0;
  keepChunks(1);
  hud();
  draw(dt);
}
requestAnimationFrame(frame);
startLevel(opt.level);

/* a test hook (tests/threejs-demo.mjs): the state, a way to step without the clock */
window.__fv3 = { rig, camera, state, player, opt, get lv() { return lv; }, get air() { return air; }, get posts() { return posts; }, chunks, renderer, step: n => { for (let i = 0; i < n; i++) step(); }, hitTest: () => hitPlayer(), startLevel };
