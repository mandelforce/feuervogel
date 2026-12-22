/* FEUERVOGEL 89, Three.js demo: the real game, drawn in 3D, flown Vogelfrei style (the 448 px world behind the 224 px screen).
   Not part of the game. The game itself runs in a hidden frame (its own index.html, opened to tests like the lighting demo's copy) and does
   all the playing: the Campaign's levels, their waves, every enemy and boss, scoring, pickups, the next level. bridge.js, run inside it, lets
   this page step it 60 times a second and read it; this page draws what it reads:
     level 1's sea    the clear water of a northern coast (water.js), a fresh wind over it in the fight with the Iron Leviathan; elsewhere the painted
                      sea under a tinted sheet
     the ground       the game's own chunk canvases on a height field (the level plan's terrain kinds; colour on the older hand-made ground),
                      with the plan's buildings, the older ground's houses and the chunks' trees raised
     the enemies      the planes, tanks and trains lofted in 3D from their own art (loftSprite), turned (and rolled, or tilted) as they move; the rest the game's own art
                      (drawEnemy / drawBoss into an atlas) on lit, stacked cards that cast real shadows
     the boss         the Iron Leviathan (level 1) as a 3D hull lofted from its own outline, its live art as the deck; other bosses as cards
     shots, bullets   the game's own drawing (an overlay at the flying height), glowing
     the carrier      Enigma level 1's start, the Graf Zeppelin lofted in 3D from the game's outlines, its live deck on top
     the ship         the standard Feuervogel, lofted in 3D from the game's own sprite; explosions, smoke, flashes, the Nova from the game's own events
     by hand          the fighter, the tank, the truck, the PT boat, the destroyer: models of their own (models.js), in the sprites' size and colours; the others are
                      lofted from their sprites until they are rebuilt
     ships            boats lofted in 3D; the submarine's own model and its dive, and every ship going down (sea3d.js); the clouds at the top edge (haze.js)
   The showroom (?showroom, showroom.js): every 3D model so far on a turntable, from these same builders, the game started but not played.
   Coordinates: x across the 448 px world, wy = screen y - scroll (the ground's own rows, down the screen positive). In 3D: X = x - 224, Z = wy. */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { makeSea, seaField, SHIPS, RINGS, SEA_LAYER } from './water.js';
import { subKit, subPose, under, underTime, createWrecks, wreckMats } from './sea3d.js';
import { fighterKit, tankKit as tankModel, truckKit, shipKit } from './models.js';
import { createHaze } from './haze.js';
import { createLand, landGeos } from './land.js';
import { createHud } from './hud.js';
import { createMenu, gameStyle } from './menu.js';
import { createRecorder } from './record.js';

/* ================= constants */
const W = 448, FLY = 36, XPAD = 176, FOV = 40, TAU = Math.PI * 2;
const TILT = (parseFloat(new URLSearchParams(location.search).get('tilt')) || 18) * Math.PI / 180; /* (the view's lean from straight down) */
const LEVEL_NAMES = { 1: 'ISLANDS', 2: 'SEA OF SAND', 3: 'THE LONG NIGHT', 4: 'THE IRON FOREST', 5: 'THE WINTER LINE', 6: 'THE HARBOUR CITY' };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
let rs = 1989;
const rnd = (a = 0, b = 1) => { rs = (rs * 1664525 + 1013904223) >>> 0; return a + (b - a) * rs / 4294967296; };
const X3 = x => x - W / 2;

/* ================= options */
const qs = new URLSearchParams(location.search);
const SHOWROOM = qs.has('showroom'); /* (the showroom: every 3D model so far on a turntable, showroom.js; no game played) */
const opt = {
  level: clamp(parseInt(qs.get('level') || '1', 10) || 1, 1, 6),
  tex: qs.get('tex') === 'smooth' ? 'smooth' : 'pixel',
  water: qs.get('water') === 'painted' ? 'painted' : 'north', /* (level 1's sea: water.js, or the painted one under a tinted sheet, as every other level has) */
  quality: ['high', 'medium', 'low'].includes(qs.get('quality')) ? qs.get('quality') : 'auto',
  bloom: qs.get('bloom') !== '0', shadows: qs.get('shadows') !== '0', clouds: qs.get('clouds') !== '0',
  god: qs.get('god') === '1', sound: qs.get('sound') !== '0', paused: false, fast: false, fps: qs.get('fps') === '1',
};

/* ================= the lag recorder (record.js): Menu, Lag recorder, or the R key */
const lagRec = createRecorder(() => {
  const c = renderer.domElement, gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info');
  return { programs: renderer.info.programs.length, textures: renderer.info.memory.textures, quality: QUALITY[quality].name, scroll: info ? info.scroll : 0, level: curLevel, size: c.width + 'x' + c.height, get device() { return navigator.userAgent + ' | ' + gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) + ' | screen ' + screen.width + 'x' + screen.height + ' at ' + devicePixelRatio + ', water ' + (opt.water) + ', bloom ' + opt.bloom + ', shadows ' + opt.shadows; } };
});
/* a map of model kits, each built when its kind first comes: the recorder notes it */
class KitMap extends Map { constructor(name) { super(); this.name = name; } set(k, v) { if (this.name) lagRec.note('model ' + this.name + ' ' + k); return super.set(k, v); } }

/* ================= renderer, scene, post */
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); /* (setQuality below lowers it where the device cannot keep up) */
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.info.autoReset = false; /* (counted over the whole frame, every pass) */
stage.insertBefore(renderer.domElement, stage.firstChild);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(FOV, 0.625, 20, 3000);
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(2, 2), 0.55, 0.45, 0.92);
composer.addPass(bloom);
composer.addPass(new OutputPass());

const hemi = new THREE.HemisphereLight(0xc8dcff, 0x4a3a2a, 1.1);
const sun = new THREE.DirectionalLight(0xfff0d8, 2.4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -300, right: 300, top: 340, bottom: -340, near: 10, far: 1400 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.6;
scene.add(hemi, sun, sun.target);
/* a pool of point lights for blasts (a fixed count: no shader rebuilds) */
const flashes = [];
for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffa040, 0, 170, 1.6); scene.add(l); flashes.push({ l, t: 1, life: 1, i0: 0 }); }
function flash(x, wy, alt, power, life, color) {
  let f = flashes[0]; for (const q of flashes) if (q.t >= q.life) { f = q; break; } else if (q.life - q.t < f.life - f.t) f = q;
  f.l.position.set(X3(x), alt + 6, wy); f.l.color.set(color || 0xffa040); f.t = 0; f.life = life; f.i0 = power;
}
const engineLight = new THREE.PointLight(0xff8a30, 0, 90, 1.6);
scene.add(engineLight);
for (const l of [hemi, sun, engineLight, ...flashes.map(f => f.l)]) l.layers.enable(SEA_LAYER);

function skyEnv(night) {
  const sky = new THREE.Scene(), g = new THREE.SphereGeometry(100, 32, 16);
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { top: { value: new THREE.Color(night ? 0x0a1428 : 0x5d8fd8) }, bot: { value: new THREE.Color(night ? 0x02040a : 0xe8eef4) }, sunDir: { value: new THREE.Vector3(-0.5, 0.7, -0.4).normalize() }, sunC: { value: new THREE.Color(night ? 0x4060a0 : 0xfff2d0) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top, bot, sunDir, sunC; varying vec3 vP; void main(){ float h = clamp(vP.y*0.5+0.5,0.,1.); vec3 c = mix(bot, top, pow(h, 0.7)); c += sunC * pow(max(dot(vP, sunDir), 0.), 180.) * 6.; gl_FragColor = vec4(c, 1.); }' });
  sky.add(new THREE.Mesh(g, m));
  const pm = new THREE.PMREMGenerator(renderer), tex = pm.fromScene(sky, 0.02).texture;
  pm.dispose(); g.dispose(); m.dispose();
  return tex;
}

/* ================= small textures made at start */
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
const cloudTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) { const cx = 256 * (0.22 + r() * 0.56), cy = 256 * (0.3 + r() * 0.4), rr = 256 * (0.1 + r() * 0.16), g = x.createRadialGradient(cx, cy - rr * 0.2, 0, cx, cy, rr); g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(0.6, 'rgba(240,244,250,0.25)'); g.addColorStop(1, 'rgba(230,236,245,0)'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rr, 0, TAU); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();

/* ================= materials, shared geometry */
const M = {
  flame: new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.2, 0.8), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }),
  wall: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 }),
  tree: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, flatShading: true }),
  hull: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35, flatShading: true, side: THREE.DoubleSide }),
  ring: new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.4, 1.6), transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
};
const G = { blob: new THREE.IcosahedronGeometry(1, 0), cone: new THREE.ConeGeometry(1, 2.6, 6).translate(0, 0.9, 0), ring: new THREE.RingGeometry(0.85, 1, 48) };
for (const g of [G.blob, G.cone]) g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); /* (land.js's trees have parts of their own colour; these are plain) */
/* A sprite lofted into a closed 3D mesh (1 unit = 1 pixel, centred, the sprite's down = +Z): each pixel keeps its colour; the height
   comes from height(i, j, e, S), e being the pixel's distance to the outline (up to 4) and S { w, h, cx, top, on }; corners take the mean
   of the pixels round them, so the edges thin to the outline; the underside mirrors the top at 0.55; a rim closes the sides.
   opt: { under (the underside's factor, 0.55; 0 a flat bottom), sharp (edges keep their full height), rimIn (the walls coloured from a pixel that far inside) }.
   Returns { geo, tex, S }. Used for the Feuervogel, the enemy planes and the tanks. */
function loftSprite(src, w, h, height, opt = {}) {
  const UK = opt.under === undefined ? 0.55 : opt.under; /* (the underside: a mirror of the top at this factor; 0 is flat) */
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const cx2 = cv.getContext('2d'); cx2.drawImage(src, 0, 0);
  const px = cx2.getImageData(0, 0, w, h).data, on = (i, j) => i >= 0 && j >= 0 && i < w && j < h && px[(j * w + i) * 4 + 3] > 127;
  /* distance to the outline (a chamfer pass each way) */
  const d = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) d[j * w + i] = on(i, j) ? 99 : 0;
  const at = (i, j) => i < 0 || j < 0 || i >= w || j >= h ? 0 : d[j * w + i];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (d[j * w + i]) d[j * w + i] = Math.min(d[j * w + i], at(i - 1, j) + 1, at(i, j - 1) + 1, at(i - 1, j - 1) + 1.4, at(i + 1, j - 1) + 1.4);
  for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) if (d[j * w + i]) d[j * w + i] = Math.min(d[j * w + i], at(i + 1, j) + 1, at(i, j + 1) + 1, at(i + 1, j + 1) + 1.4, at(i - 1, j + 1) + 1.4);
  let top = h, bot = -1, l = w, r = -1; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (on(i, j)) { top = Math.min(top, j); bot = Math.max(bot, j); l = Math.min(l, i); r = Math.max(r, i); }
  const S = { w, h, cx: (w - 1) / 2, top, bot, l, r, on };
  const ht = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (on(i, j)) ht[j * w + i] = height(i, j, Math.min(d[j * w + i], 4), S);
  const H2 = (i, j) => { let s = 0, n = 0; for (const [a, b] of [[i - 1, j - 1], [i, j - 1], [i - 1, j], [i, j]]) { if (on(a, b)) { s += ht[b * w + a]; n++; } } return !n ? 0 : opt.sharp ? s / n : s / 4 * (n === 4 ? 1 : 0.85); }; /* (sharp: the edges keep their height, walls stand straight) */
  const pos = [], uv = [], idx = [];
  const V = (i, j, y) => { pos.push(i - w / 2, y, j - h / 2); uv.push(i / w, 1 - j / h); return pos.length / 3 - 1; };
  /* top and bottom surfaces: one quad a pixel, the bottom mirrored and wound the other way */
  for (const sg of [1, -1]) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (!on(i, j)) continue;
    const yk = sg > 0 ? 1 : UK, a = V(i, j, sg * H2(i, j) * yk), b = V(i + 1, j, sg * H2(i + 1, j) * yk), c = V(i + 1, j + 1, sg * H2(i + 1, j + 1) * yk), e = V(i, j + 1, sg * H2(i, j + 1) * yk);
    if (sg > 0) idx.push(a, e, b, b, e, c); else idx.push(a, b, e, b, c, e);
  }
  /* the rim: a strip down each edge between a pixel and an empty one */
  const rim = (i0, j0, i1, j1, ui, uj) => {
    const t0 = H2(i0, j0), t1 = H2(i1, j1), u = ui / w, v = 1 - uj / h;
    const a = V(i0, j0, t0), b = V(i1, j1, t1), c = V(i1, j1, -t1 * UK), e = V(i0, j0, -t0 * UK);
    for (const k of [a, b, c, e]) { uv[k * 2] = u; uv[k * 2 + 1] = v; }
    idx.push(a, e, b, b, e, c);
  };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (!on(i, j)) continue; const u = i + 0.5, v = j + 0.5;
    /* (rimIn: the wall takes its colour from a pixel that far inside the outline, not from the outline itself) */
    const inn = (di, dj) => { let k = opt.rimIn || 0; while (k > 0 && !on(i + di * k, j + dj * k)) k--; return [u + di * k, v + dj * k]; };
    if (!on(i, j - 1)) rim(i + 1, j, i, j, ...inn(0, 1));
    if (!on(i, j + 1)) rim(i, j + 1, i + 1, j + 1, ...inn(0, -1));
    if (!on(i - 1, j)) rim(i, j, i, j + 1, ...inn(1, 0));
    if (!on(i + 1, j)) rim(i + 1, j + 1, i + 1, j, ...inn(-1, 0));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  geo.computeVertexNormals();
  const tex = new THREE.CanvasTexture(cv); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace;
  return { geo, tex, S };
}
/* the player's ship: the standard Feuervogel, lofted from the game's own sprite (SPR.playerSet[1], level flight): the wings thicken away
   from their outline, the hull (an ellipse round the spine, as buildFeuervogelT draws it, its middle 16 px below the art's top) and the
   head rise above them. 1 world unit = 1 game pixel, the sprite centred on the ship's position as the game draws it. */
function playerModel() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const sp = B.shipSprite();
  const { geo, tex } = loftSprite(sp.c, sp.w, sp.h, (i, j, e, S) => {
    const hy = S.top + 16, hull = 1 - ((i - S.cx) / 4.6) ** 2 - ((j + 0.5 - hy) / 12) ** 2, head = 1 - ((i - S.cx) / 3) ** 2 - ((j + 0.5 - S.top - 5) / 6) ** 2;
    return 0.35 + e * 0.22 + Math.sqrt(Math.max(0, hull)) * 2.6 + Math.sqrt(Math.max(0, head)) * 1.6;
  });
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0.15, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.12, envMapIntensity: 0.8 });
  const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.receiveShadow = false; body.add(mesh);
  /* the flames: where the game draws them, under the tail at 3 px either side of the spine (drawPlayer: [-3, 12], [3, 13]) */
  const fl = []; for (const [sx, sy] of [[-3, 12], [3, 13]]) { const c = new THREE.Mesh(new THREE.ConeGeometry(1.1, 7, 8).rotateX(Math.PI / 2).translate(0, 0, 3.5), M.flame); c.position.set(sx + 0.5, -0.2, sy + 1); body.add(c); fl.push(c); }
  g.userData = { body, flames: fl };
  return g;
}

/* ================= particles: fire (additive) and smoke */
class Particles {
  constructor(cap, additive) {
    this.cap = cap; this.p = [];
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
    this.pts = new THREE.Points(geo, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = 6; scene.add(this.pts);
  }
  add(o) { if (this.p.length >= this.cap) this.p.shift(); this.p.push(Object.assign({ t: 0, drag: 0.96, rise: 0, s0: 3, s1: 6 }, o)); }
  clear() { this.p.length = 0; }
  step(dz) {
    const ps = this.p;
    for (let i = ps.length - 1; i >= 0; i--) { const q = ps[i]; q.t++; if (q.t >= q.life) { ps.splice(i, 1); continue; } q.x += q.vx; q.y += q.vy; q.z += q.vz; q.vx *= q.drag; q.vy = q.vy * q.drag + q.rise; q.vz *= q.drag; if (q.air) q.z += dz; }
  }
  write() {
    const ps = this.p, n = ps.length;
    for (let i = 0; i < n; i++) {
      const q = ps[i], f = q.t / q.life, c = q.c(f);
      this.pos[i * 3] = q.x; this.pos[i * 3 + 1] = q.y; this.pos[i * 3 + 2] = q.z;
      this.col[i * 4] = c[0]; this.col[i * 4 + 1] = c[1]; this.col[i * 4 + 2] = c[2]; this.col[i * 4 + 3] = c[3];
      this.size[i] = lerp(q.s0, q.s1, f);
    }
    const g = this.pts.geometry; g.setDrawRange(0, n); for (const k of ['position', 'color', 'size']) g.attributes[k].needsUpdate = true;
  }
}
const fire = new Particles(2400, true), smoke = new Particles(1600, false);
const fireCol = f => f < 0.18 ? [6, 5, 3.2, 1] : f < 0.5 ? [5, 1.9, 0.5, 1 - (f - 0.18)] : [2.2, 0.5, 0.15, Math.max(0, 1.4 * (1 - f))];
const sparkCol = f => [6, 3.4, 1.2, 1 - f];
const smokeCol = night => f => night ? [0.06, 0.06, 0.08, 0.7 * (1 - f)] : [0.16, 0.14, 0.13, 0.62 * (1 - f) * Math.min(1, f * 6)];
const foamCol = f => [0.85, 0.9, 0.95, 0.55 * (1 - f)];

/* ================= the game, in a hidden frame */
const loadEl = document.getElementById('loading'), loadText = document.getElementById('loadText');
const frame = document.createElement('iframe');
frame.title = 'the game (hidden: this page draws it)'; frame.setAttribute('aria-hidden', 'true'); frame.tabIndex = -1;
frame.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;z-index:-1;pointer-events:none;';
stage.appendChild(frame);
let B = null;              /* the bridge, once the game is up */
async function bootGame() {
  const get = u => fetch(u, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(u + ': ' + r.status); return r.text(); });
  let g, bridge;
  try { [g, bridge] = await Promise.all([get('../../index.html'), get('./bridge.js')]); }
  catch (e) { loadText.textContent = 'CANNOT LOAD THE GAME: ' + e.message; return; }
  gameStyle(g); /* (its font and its panel frame, for the menu) */
  const swap = (a, b) => { if (!g.includes(a)) console.warn('3D demo: not found in the game:', a); g = g.replace(a, () => b); };
  swap('const LB_TEST = location.protocol', 'const LB_TEST = true || location.protocol'); /* (a test build: the hook, and nothing goes to the leaderboard) */
  const base = new URL('../../', location.href).href;
  const tail = `<script>(function go() { if (!window.__sf) { setTimeout(go, 50); return; } window.__sf(${JSON.stringify(bridge).replace(/<\//g, '<\\/')}); })();<\/script>`;
  g = g.replace('<head>', () => `<head><base href="${base}">`).replace(/<\/body>(?![\s\S]*<\/body>)/, () => tail + '</body>');
  frame.srcdoc = g;
  loadText.textContent = 'STARTING THE GAME';
  await new Promise(res => { const t = setInterval(() => { const w = frame.contentWindow; if (w && w.FV3B && w.FV3B.ready) { clearInterval(t); res(); } }, 50); });
  B = frame.contentWindow.FV3B;
  if (B.warn.length) console.warn('3D demo bridge:', B.warn);
  if (SHOWROOM) return;
  hud.setArt(B.uiArt());
  startLevel(opt.level);
}

/* ================= world state */
const groundRoot = new THREE.Group(), playRoot = new THREE.Group(); scene.add(groundRoot, playRoot);
const shoreField = seaField(), sea = { wind: 0, rings: [] }; /* (level 1's sea: the wind 0 .. 1, the rings { x, z, gf } of what fell in) */
const northOn = () => !!sea.on;
let water = null, lvNight = false, curLevel = 0, info = null, lastScroll = 0;
const view = { camX: W / 2, H: 400 };
const rig = { D: 400, b: -150, t: 250 };
const chunks = new Map();          /* chunk p -> { grp, tex, cv, rv, h, ... } */
const raw = new Map();             /* chunk p -> its unblurred heights, canopy */
const CH = 64, GW = W / 2 + 1;

function resetGround() {
  for (const k of [...chunks.keys()]) dropChunk(k);
  raw.clear(); job = null;
  for (const o of [...playRoot.children]) playRoot.remove(o);
  cards.clear(); boss3 = null; clouds.length = 0; rings.length = 0; fire.clear(); smoke.clear();
  if (ship) playRoot.add(ship);
  if (carrier3) { carrier3.grp.visible = false; playRoot.add(carrier3.grp); } /* (built once, kept for the next level 1) */
  cvGuns.clear(); planes.clear(); tanks.clear(); trains.clear(); boats.clear(); defs.clear(); rvs.clear(); wrecks.length = 0;
}

/* ================= heights: from the plan's terrain kinds, or the colours of the older hand-made ground */
let KH = null, KK = null;
function kindHeights(K) {
  const h = new Float32Array(64).fill(2.2), set = (n, v) => { if (K[n] !== undefined) h[K[n]] = v; };
  set('SEA', -6); set('WATER', -5); set('RIVER', -4.5); set('SURF', -2.5); set('OASIS', -3); set('DITCH', 0.4); set('BEACH', 0.7); set('ICE', 0.25);
  set('RAVINE', -1.2); set('WADI', 0.2); set('CLIFF', 9); set('CRAG', 10); set('LEDGE', 6.5); set('ROCK', 5); set('SLOPE', 4.5); set('WOOD', 2.8); set('BERM', 3.5); set('SPOIL', 3.5); set('TRENCH', 0.6);
  set('ROAD', 2); set('STREET', 2); set('RUNWAY', 2); set('APRON', 2); set('RAIL', 2.1); set('QUAY', 2.4); set('BRIDGE', 2.6); set('RBRIDGE', 2.6);
  return h;
}
function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/* a chunk's heights before blurring, one per 2 x 2 px cell, 32 rows: base and canopy */
function rawHeights(p, px) {
  const n = GW * 32, base = new Float32Array(n), can = new Float32Array(n), land = new Uint8Array(n); /* (land: painted as land, a pier too, for level 1's sea) */
  const ci = B.chunkInfo(p), PL = ci && ci.plan ? B.plan() : null, wy0 = -p * CH;
  for (let j = 0; j < 32; j++) {
    const ly = j * 2, wy = wy0 + ly;
    let P = null, py = 0;
    if (PL) { py = PL.planY0 - wy; P = PL.plan; if (py >= P.L && P.arena) { py -= P.arena.y0 || 0; P = P.arena; } if (py < 0 || py >= P.L || !P.K) P = null; }
    for (let i = 0; i < GW; i++) {
      const x = Math.min(W - 1, i * 2), o = (ly * W + x) * 4, r = px[o], g = px[o + 1], b = px[o + 2], q = j * GW + i, lum = (r + g + b) / 765;
      land[q] = !(b > r + 14 && b >= g - 6) && r + g + b < 600 ? 1 : 0;
      if (P) {
        const k = P.K[py * P.W + x];
        base[q] = KH[k]; if (KH[k] > 0) land[q] = 1;
        can[q] = k === KK.WOOD || (curLevel !== 1 && !lvNight && KH[k] > 0 && g > r + 4 && g >= b && r + g + b < 260) ? 0.6 + lum : 0;
      } else if (lvNight) base[q] = 2;
      else {
        const wat = b > r + 14 && b >= g - 6;
        base[q] = wat ? -6 : 2.2;
        if (curLevel !== 1 && !wat && g > r + 4 && g >= b && r + g + b < 260) can[q] = 0.6 + lum;
        if (!wat && Math.abs(r - g) < 12 && Math.abs(g - b) < 14 && r + g + b > 240 && r + g + b < 560) base[q] += 2.5;
      }
    }
  }
  return { base, can, land };
}
function blurRows(a, w, h, r) {
  const t = new Float32Array(a.length);
  for (let y = 0; y < h; y++) { let s = 0; const o = y * w; for (let x = -r; x <= r; x++) s += a[o + clamp(x, 0, w - 1)]; for (let x = 0; x < w; x++) { t[o + x] = s / (2 * r + 1); s += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; } }
  for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += t[clamp(y, 0, h - 1) * w + x]; for (let y = 0; y < h; y++) { a[y * w + x] = s / (2 * r + 1); s += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x]; } }
}
/* the final heights of chunk p's 33 rows of cells (the last is the next chunk's first): its raw heights with those of the chunks above and below,
   blurred together, so that two chunks agree on the row they share */
function chunkHeights(p) {
  const A = raw.get(p + 1) || raw.get(p), Bc = raw.get(p), C = raw.get(p - 1) || raw.get(p), n = GW * 32, buf = new Float32Array(n * 3), cb = new Float32Array(n * 3);
  buf.set(A.base, 0); buf.set(Bc.base, n); buf.set(C.base, 2 * n); cb.set(A.can, 0); cb.set(Bc.can, n); cb.set(C.can, 2 * n);
  blurRows(buf, GW, 96, 3); blurRows(buf, GW, 96, 2); blurRows(cb, GW, 96, 1);
  const out = new Float32Array(GW * 33), wy0 = -p * CH;
  for (let j = 0; j <= 32; j++) for (let i = 0; i < GW; i++) {
    const q = (32 + j) * GW + i, s = buf[q], wy = wy0 + j * 2, landF = clamp((s + 1) / 3, 0, 1);
    out[j * GW + i] = s + landF * ((vnoise(i / 22, wy / 44) - 0.5) * 4 + (vnoise(i / 7, wy / 14) - 0.5)) + cb[q] * 3.2 + (curLevel === 1 ? land.hill(i * 2, wy, clamp((s - 0.6) / 1.5, 0, 1)) : 0);
    if (curLevel === 1 && out[j * GW + i] < 1 && (j < 32 ? Bc : C).land[(j % 32) * GW + i]) out[j * GW + i] = 1; /* (what is painted as shore or pier stands out of the opaque sea) */
  }
  return out;
}
/* the height at a world point, from the built chunks (0 where none is built) */
function hAt(x, wy) {
  if (x < 0) x = -x; if (x > W) x = 2 * W - x;
  const p = -Math.floor(wy / CH), c = chunks.get(p); if (!c || !c.h) return 0;
  const fi = clamp(x / 2, 0, GW - 1.001), fj = clamp((wy + p * CH) / 2, 0, 31.999), i = fi | 0, j = fj | 0, u = fi - i, v = fj - j, H = c.h;
  return lerp(lerp(H[j * GW + i], H[j * GW + i + 1], u), lerp(H[(j + 1) * GW + i], H[(j + 1) * GW + i + 1], u), v);
}

/* ================= ground chunks: the game's own canvases */
function copyChunk(c) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = CH; cv.getContext('2d', { willReadFrequently: true }).drawImage(c, 0, 0); return cv;
}
function chunkTex(cv) {
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.MirroredRepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
  t.magFilter = opt.tex === 'pixel' ? THREE.NearestFilter : THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
function terrainGeo(p, Hh) {
  const wy0 = -p * CH, ni = (W + 2 * XPAD) / 2 + 1, nj = 33, pos = new Float32Array(ni * nj * 3), nor = new Float32Array(ni * nj * 3), uv = new Float32Array(ni * nj * 2), idx = [], bed = [];
  const hh = (i, j) => { let x = i * 2 - XPAD; if (x < 0) x = -x; if (x > W) x = 2 * W - x; return Hh[clamp(j, 0, 32) * GW + clamp(Math.round(x / 2), 0, GW - 1)]; };
  for (let j = 0; j < nj; j++) for (let i = 0; i < ni; i++) {
    const x = i * 2 - XPAD, q = j * ni + i, h = hh(i, j);
    pos[q * 3] = X3(x); pos[q * 3 + 1] = h; pos[q * 3 + 2] = wy0 + j * 2;
    const dx = hh(i + 1, j) - hh(i - 1, j), dy = hh(i, j + 1) - hh(i, j - 1), l = Math.hypot(dx / 4, 1, dy / 4);
    nor[q * 3] = -dx / 4 / l; nor[q * 3 + 1] = 1 / l; nor[q * 3 + 2] = -dy / 4 / l;
    uv[q * 2] = x / W; uv[q * 2 + 1] = 1 - (j * 2) / CH;
  }
  for (let j = 0; j < nj - 1; j++) for (let i = 0; i < ni - 1; i++) { const a = j * ni + i, b = a + 1, c = a + ni, d = c + 1; let x = i * 2 - XPAD; if (x < 0) x = -x; if (x > W) x = 2 * W - x;
    const under = curLevel === 1 && Math.max(pos[a * 3 + 1], pos[b * 3 + 1], pos[c * 3 + 1], pos[d * 3 + 1]) < -0.3 && shoreField.at(p, clamp(x >> 1, 0, GW - 1), j) > 8; (under ? bed : idx).push(a, c, b, b, c, d); }
  const land = idx.length; for (const v of bed) idx.push(v); /* (the open sea's bed last: the opaque sea hides it, so it need not be drawn) */
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeBoundingSphere(); g.userData.land = land; return g;
}
/* leave out the sea bed under the opaque sea */
function seaBed(rec) { const g = rec.ter.geometry; g.setDrawRange(0, northOn() ? g.userData.land : Infinity); }
const BH = { house: 5, farmhouse: 5.5, farm: 5, barn: 6.5, church: 9, works: 8, terrace: 7.5, civic: 10, station: 7, cube: 6, store: 6, block: 12, shed: 3, monument: 13 };
const PLASTER = { house: [0.85, 0.8, 0.7], farmhouse: [0.86, 0.8, 0.68], farm: [0.66, 0.45, 0.3], barn: [0.6, 0.38, 0.24], church: [0.86, 0.83, 0.77], works: [0.55, 0.52, 0.5], station: [0.62, 0.5, 0.42], store: [0.6, 0.57, 0.52], shed: [0.5, 0.42, 0.34], terrace: [0.76, 0.68, 0.58], block: [0.7, 0.66, 0.6], civic: [0.8, 0.76, 0.66], monument: [0.78, 0.75, 0.68], cube: [0.82, 0.8, 0.74] };
/* buildings: boxes with flat or gable roofs; the roof carries the painted roof (the stacked canvas of this chunk and its neighbours) */
function buildingsGeo(list, sy0, sh) {
  const rp = [], ru = [], wp = [], wc = [];
  const UV = (x, wy) => [x / W, 1 - (wy - sy0) / sh];
  const quadR = (a, b, c, d) => { for (const p of [a, b, c, a, c, d]) { rp.push(p[0], p[1], p[2]); ru.push(...UV(p[3], p[4])); } };
  const quadW = (a, b, c, d, col) => { for (const p of [a, b, c, a, c, d]) { wp.push(p[0], p[1], p[2]); wc.push(...col); } };
  const triW = (a, b, c, col) => { for (const p of [a, b, c]) { wp.push(p[0], p[1], p[2]); wc.push(...col); } };
  for (const it of list) {
    const x0 = it.x0, x1 = it.x0 + it.w, y0 = it.wy0, y1 = it.wy0 + it.h, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const base = Math.min(hAt(x0, y0), hAt(x1, y0), hAt(x0, y1), hAt(x1, y1), hAt(cx, cy)) - 0.6, top = Math.max(hAt(cx, cy), base + 0.6) + it.ht;
    const nk = lvNight ? 0.3 : 1, col = [it.col[0] * nk, it.col[1] * nk, it.col[2] * nk];
    const P = (x, wy, h) => [X3(x), h, wy, x, wy];
    const A = P(x0, y1, base), Bq = P(x1, y1, base), C = P(x1, y0, base), D = P(x0, y0, base);
    const At = P(x0, y1, top), Bt = P(x1, y1, top), Ct = P(x1, y0, top), Dt = P(x0, y0, top);
    quadW(A, Bq, Bt, At, col); quadW(Bq, C, Ct, Bt, col); quadW(C, D, Dt, Ct, col); quadW(D, A, At, Dt, col);
    if (!it.gable) { quadR(At, Bt, Ct, Dt); continue; }
    const rh = Math.min(it.w, it.h) * 0.42;
    if (it.h >= it.w) { const R1 = P(cx, y1, top + rh), R0 = P(cx, y0, top + rh); quadR(At, R1, R0, Dt); quadR(R1, Bt, Ct, R0); triW(At, Bt, R1, col); triW(Ct, Dt, R0, col); }
    else { const R0 = P(x0, cy, top + rh), R1 = P(x1, cy, top + rh); quadR(At, Bt, R1, R0); quadR(R0, R1, Ct, Dt); triW(Bt, Ct, R1, col); triW(Dt, At, R0, col); }
  }
  if (!rp.length) return null;
  const n = rp.length / 3, m = wp.length / 3, g = new THREE.BufferGeometry();
  const pos = new Float32Array((n + m) * 3); pos.set(rp); pos.set(wp, n * 3);
  const uv = new Float32Array((n + m) * 2); uv.set(ru);
  const cc = new Float32Array((n + m) * 3); cc.fill(1, 0, n * 3); cc.set(wc, n * 3);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(cc, 3));
  g.addGroup(0, n, 0); g.addGroup(n, m, 1); g.computeVertexNormals();
  return g;
}
/* the buildings whose middle is in chunk p: the plan's (in plan chunks) and the older ground's houses */
function chunkBuildings(p, px) {
  const wy0 = -p * CH, out = [], ci = B.chunkInfo(p);
  const colAt = (x, wy) => { const ly = clamp(Math.floor(wy - wy0), 0, CH - 1), o = (ly * W + clamp(Math.floor(x), 0, W - 1)) * 4; return [px[o] / 255, px[o + 1] / 255, px[o + 2] / 255]; };
  if (ci && ci.plan) {
    const PL = B.plan();
    if (PL) for (const it of PL.plan.items || []) {
      if (it.t === 'gone' || it.gone || !(it.w > 1 && it.h > 1)) continue;
      const wy = PL.planY0 - it.y0 - it.h + 1, cy = wy + it.h / 2; if (cy < wy0 || cy >= wy0 + CH) continue;
      let ht = (BH[it.t] || 6) * (0.85 + (((it.seed | 0) * 37) % 10) / 30);
      if (it.t === 'church' && it.part === 'tower') ht = 18;
      if (it.t === 'block' || it.t === 'civic') ht += Math.min(it.w, it.h) * 0.15;
      const pc = PLASTER[it.t] || [0.75, 0.72, 0.66], rc = colAt(it.x0 + it.w / 2, cy);
      out.push({ x0: it.x0, wy0: wy, w: it.w, h: it.h, ht, gable: it.style === 'gable' || (/house|farm|barn|church|terrace/.test(it.t) && it.part !== 'tower' && Math.min(it.w, it.h) < 14), col: pc.map((v, k) => lerp(v, rc[k], 0.2)) });
    }
  } else for (const [hx, hy, hw = 18, hh = 14] of (B.houses(p) || [])) {
    if (hy < wy0 || hy >= wy0 + CH) continue;
    const rc = colAt(hx, hy);
    out.push({ x0: hx - hw / 2, wy0: hy - hh / 2, w: hw, h: hh, ht: 5, gable: true, col: [lerp(0.85, rc[0], 0.2), lerp(0.8, rc[1], 0.2), lerp(0.7, rc[2], 0.2)] });
  }
  return out;
}
/* level 1's countryside (land.js): trees, hedges, deco, hills, and what the fight leaves on the ground */
const land = createLand({ W, CH, hash, vnoise, clamp, rnd, hAt, smoke, wall: M.wall, tree: M.tree, chunks, root: () => playRoot, B: () => B, K: () => KK, gf: () => info ? info.gf : 0 });
/* trees: the chunk's own list of the trees it painted, and more where it shows wood with no tree listed (level 1's: land.js) */
function treesMesh(p, px, c) {
  const wy0 = -p * CH, list = [], occ = new Set(), key = (x, y) => (x >> 3) + ',' + (y >> 3);
  for (const t of (c.trees || [])) { if (t.y < wy0 || t.y >= wy0 + CH || t.ghost) continue; const r = Math.max(1.8, (t.r || (t.s && t.s.w ? t.s.w / 2.4 : 3))); list.push({ x: t.x, y: t.y, r, k: 'blob' }); occ.add(key(t.x | 0, t.y | 0)); }
  const R = raw.get(p);
  if (R) for (let ly = 2; ly < CH; ly += 5) for (let x = 2; x < W - 2; x += 5) {
    const jx = x + ((x * 7 + ly * 13) % 5) - 2, jy = clamp(ly + ((x * 11 + ly * 3) % 5) - 2, 0, CH - 1), q = (jy >> 1) * GW + (jx >> 1);
    if (R.can[q] < 0.6 || occ.has(key(jx, wy0 + jy)) || ((jx * 92821 + (wy0 + jy) * 68917) >>> 0) % 7 > 4) continue;
    list.push({ x: jx, y: wy0 + jy, r: 2.6 + ((jx * 31 + jy * 17) % 7) * 0.25, k: 'cone' });
  }
  if (!list.length) return null;
  const grp = new THREE.Group(), m4 = new THREE.Matrix4(), col = new THREE.Color(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pp = new THREE.Vector3(), e = new THREE.Euler();
  const conifer = curLevel === 4 || curLevel === 5;
  for (const kind of ['blob', 'cone']) {
    const L = list.filter(t => t.k === kind); if (!L.length) continue;
    const cone = kind === 'cone' && conifer, mesh = new THREE.InstancedMesh(cone ? G.cone : G.blob, M.tree, L.length);
    L.forEach((t, i) => {
      const h = hAt(t.x, t.y), r = t.r * 1.15;
      pp.set(X3(t.x), h + (cone ? 0 : r * 0.75), t.y); e.set(0, (t.x * 1.7 + t.y) % TAU, 0); q.setFromEuler(e); s.set(r, cone ? r * 1.25 : r * 0.9, r);
      m4.compose(pp, q, s); mesh.setMatrixAt(i, m4);
      const o = (clamp(Math.floor(t.y - wy0), 0, CH - 1) * W + clamp(t.x | 0, 0, W - 1)) * 4, lift = lvNight ? 1 : 1.12;
      col.setRGB(px[o] / 255 * lift, px[o + 1] / 255 * lift, px[o + 2] / 255 * lift, THREE.SRGBColorSpace); mesh.setColorAt(i, col);
    });
    mesh.castShadow = mesh.receiveShadow = true; mesh.userData.trees = L; grp.add(mesh);
  }
  return grp;
}
/* one chunk's ground, built in parts (yield), so that in play no frame has to take all of it */
function* chunkSteps(p) {
  const c = B.chunk(p); if (!c) return false; lagRec.note('ground ' + p);
  const cv = copyChunk(c), px = cv.getContext('2d').getImageData(0, 0, W, CH).data;
  const rv = c._rv | 0; if (!raw.has(p)) raw.set(p, rawHeights(p, px));
  yield;
  const above = B.chunk(p + 1); if (above && !raw.has(p + 1)) raw.set(p + 1, rawHeights(p + 1, copyChunk(above).getContext('2d').getImageData(0, 0, W, CH).data));
  if (curLevel === 1) { const a = raw.get(p + 1), b = raw.get(p - 1); const ci = B.chunkInfo(p); shoreField.setChunk(p, a && a.land, raw.get(p).land, b && b.land, !(ci && ci.plan)); }
  yield;
  const h = chunkHeights(p), tex = chunkTex(cv);
  yield;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0 });
  if (lvNight) { mat.emissiveMap = tex; mat.emissive = new THREE.Color(1, 1, 1); mat.emissiveIntensity = 0.75; }
  const grp = new THREE.Group(), ter = new THREE.Mesh(terrainGeo(p, h), mat); ter.receiveShadow = true; grp.add(ter);
  const rec = { grp, ter, tex, cv, rv, h, mat, extra: [] }; seaBed(rec);
  yield;
  if (curLevel === 1) chunks.set(p, rec); /* (its heights known from here on: its buildings and plants stand on them) */
  const bl = chunkBuildings(p, px);
  if (bl.length) {
    /* the roofs: this chunk and the ones above and below, stacked, so a roof that crosses a chunk line keeps its paint */
    const st = document.createElement('canvas'); st.width = W; st.height = CH * 3; const sx = st.getContext('2d');
    for (const [k, dy] of [[p + 1, 0], [p, CH], [p - 1, CH * 2]]) { const q = B.chunk(k); if (q) sx.drawImage(q, 0, dy); }
    const g = buildingsGeo(bl, -(p + 1) * CH, CH * 3);
    if (g) {
      const rt = chunkTex(st), rm = new THREE.MeshStandardMaterial({ map: rt, roughness: 0.85, metalness: 0 });
      if (lvNight) { rm.emissiveMap = rt; rm.emissive = new THREE.Color(1, 1, 1); rm.emissiveIntensity = 0.6; }
      const b = new THREE.Mesh(g, [rm, M.wall]); b.castShadow = b.receiveShadow = true; b.userData.list = bl; grp.add(b); rec.extra.push(rt, rm); rec.bld = b;
    }
  }
  yield;
  if (curLevel === 1) { const w = land.build(p, px, c, rec); while (!w.next().done) yield; }
  else { const tr = treesMesh(p, px, c); if (tr) { grp.add(tr); rec.trees = tr; } }
  chunks.set(p, rec); groundRoot.add(grp);
  return true;
}
function buildChunk(p) {
  const j = job && job.p === p ? job.it : chunkSteps(p); if (job && job.p === p) job = null;
  let q; do q = j.next(); while (!q.done); return q.value;
}
let job = null; /* the chunk in work: { p, it } */
/* in play: one part of one chunk a frame, begun a chunk before it comes into view */
function groundWork() {
  keepChunks(0);
  if (job && !(B.chunk(job.p) && raw.has(job.p))) job = null; /* (the view jumped on while it was being built) */
  if (!job) { const [lo, hi] = groundSpan(); for (let k = lo; k <= hi + 1; k++) if (!chunks.has(k) && B.chunk(k) && B.chunk(k + 1)) { job = { p: k, it: chunkSteps(k) }; break; } }
  if (job && job.it.next().done) job = null;
}
/* the chunks in view, first and last */
function groundSpan() { const sc = info.scroll; return [-Math.floor((view.H - sc + 80) / CH), -Math.floor((-sc - Math.max(0, rig.b - rig.t - view.H) - 60) / CH)]; }
function dropChunk(p) {
  const c = chunks.get(p); if (!c) return;
  groundRoot.remove(c.grp);
  c.grp.traverse(o => { if (o.geometry && o.geometry !== G.blob && o.geometry !== G.cone && !landGeos.has(o.geometry)) o.geometry.dispose(); });
  c.mat.dispose(); c.tex.dispose(); for (const x of c.extra) x.dispose(); chunks.delete(p); raw.delete(p + 2);
}
/* keep the chunks round the view built; a chunk the game paints again (a crater, a burnt house) is copied again */
function keepChunks(budget) {
  const [lo, hi] = groundSpan();
  for (const k of [...chunks.keys()]) if (k < lo - 1 || k > hi + 2) dropChunk(k);
  for (let k = lo; k <= hi; k++) {
    const rec = chunks.get(k), c = B.chunk(k);
    if (!rec) { if (budget > 0 && c && B.chunk(k + 1) && buildChunk(k)) budget--; continue; }
    if (c && (c._rv | 0) !== rec.rv) { rec.rv = c._rv | 0; rec.cv.getContext('2d').drawImage(c, 0, 0); rec.tex.needsUpdate = true; }
  }
}
/* the game's ground damage: buildings in the blast fall, trees there burn away */
function groundDamage(x, wy, r) {
  const l1 = curLevel === 1; let fell = false;
  for (const [p, rec] of chunks) {
    if (Math.abs(-p * CH + CH / 2 - wy) > CH + r) continue;
    if (rec.bld) {
      const L = rec.bld.userData.list, keep = L.filter(b => Math.hypot(b.x0 + b.w / 2 - x, b.wy0 + b.h / 2 - wy) > r + 8);
      if (keep.length !== L.length) {
        for (const b of L) if (!keep.includes(b)) explodeAt(b.x0 + b.w / 2, b.wy0 + b.h / 2, hAt(b.x0, b.wy0) + 4, 10, true);
        fell = true; if (l1) land.ruin(rec, L.filter(b => !keep.includes(b)));
        const g = buildingsGeo(keep, -(p + 1) * CH, CH * 3); rec.bld.geometry.dispose();
        if (g) { rec.bld.geometry = g; rec.bld.userData.list = keep; } else { rec.grp.remove(rec.bld); rec.bld = null; }
      }
    }
    if (rec.trees && !l1) for (const m of rec.trees.children) {
      const L = m.userData.trees, z = new THREE.Matrix4().makeScale(0, 0, 0); let ch = false;
      L.forEach((t, i) => { if (!t.gone && Math.hypot(t.x - x, t.y - wy) < r + 5) { t.gone = true; ch = true; m.setMatrixAt(i, z); } });
      if (ch) m.instanceMatrix.needsUpdate = true;
    }
  }
  if (l1) land.burn(x, wy, r, fell);
}

/* ================= the camera rig: a tilted view of the game's screen; its bottom edge shows the screen's 224 px, its bottom row is the screen's */
const ray = new THREE.Raycaster(), flyPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -FLY), hitV = new THREE.Vector3();
function onFly(nx, ny) { ray.setFromCamera(new THREE.Vector2(nx, ny), camera); return ray.ray.intersectPlane(flyPlane, hitV) ? { x: hitV.x, y: hitV.z } : null; }
function placeCam(tx, twy, D) { camera.position.set(tx, FLY + D * Math.cos(TILT), twy + D * Math.sin(TILT)); camera.lookAt(tx, FLY, twy); camera.updateMatrixWorld(); }
function solveRig() {
  let lo = 50, hi = 4000;
  for (let i = 0; i < 40; i++) { const D = (lo + hi) / 2; placeCam(0, 0, D); const a = onFly(-1, -1), b = onFly(1, -1); if (b.x - a.x > 224) hi = D; else lo = D; }
  rig.D = (lo + hi) / 2; placeCam(0, 0, rig.D);
  const bl = onFly(-1, -1), br = onFly(1, -1), t = onFly(0, 1), tl = onFly(-1, 1), tr = onFly(1, 1);
  Object.assign(rig, { b: bl.y, t: t.y, wB: br.x - bl.x, wT: tr.x - tl.x });
}

/* ================= enemies: the game's own art on cards */
const atlas = document.createElement('canvas'); atlas.width = atlas.height = 1024;
const actx = atlas.getContext('2d', { willReadFrequently: true });
const atlasTex = new THREE.CanvasTexture(atlas); atlasTex.colorSpace = THREE.SRGBColorSpace; atlasTex.magFilter = THREE.NearestFilter; atlasTex.minFilter = THREE.LinearFilter; atlasTex.generateMipmaps = false;
/* The atlas is 4 MB, and what is worn of it mostly soldiers and crates of 64 x 64: only the slots in use are sent to the graphics chip, and only when
   their picture has changed (compared with what was last sent there) */
const slotSent = new Map(), slotBox = new THREE.Box2(new THREE.Vector2(0, 0), new THREE.Vector2()), slotAt = new THREE.Vector2();
function sendSlot(sx, sy, s) {
  const k = sy * 1024 + sx, d = actx.getImageData(sx, sy, s, s).data, px = new Uint32Array(d.buffer); let o = slotSent.get(k);
  if (o && o.s === s) { let i = 0; const q = o.px; while (i < px.length && q[i] === px[i]) i++; if (i === px.length) return false; } else { if (o) o.tex.dispose(); o = { s, tex: new THREE.DataTexture(null, s, s) }; slotSent.set(k, o); }
  o.px = px; o.tex.image.data = new Uint8Array(d.buffer); slotBox.max.set(s, s);
  renderer.copyTextureToTexture(o.tex, atlasTex, slotBox, slotAt.set(sx, 1024 - sy - s)); return true; /* (the texture's rows run from the bottom) */
}
const cardMat = new THREE.MeshStandardMaterial({ map: atlasTex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.2 });
const cardDepth = new THREE.MeshDepthMaterial({ map: atlasTex, alphaTest: 0.5, depthPacking: THREE.RGBADepthPacking });
const stackMats = [0.62, 0.45, 0.32, 0.24, 0.18].map(k => new THREE.MeshStandardMaterial({ map: atlasTex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8, metalness: 0.1, color: new THREE.Color(k, k, k * 1.05) }));
const slotGeo = new Map();
function cardGeo(sx, sy, s) {
  const k = sx + ',' + sy + ',' + s; if (slotGeo.has(k)) return slotGeo.get(k);
  const g = new THREE.PlaneGeometry(s, s); g.rotateX(-Math.PI / 2);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (sx + uv.getX(i) * s) / 1024, 1 - (sy + (1 - uv.getY(i)) * s) / 1024);
  slotGeo.set(k, g); return g;
}
const cards = new Map();   /* an enemy's id -> its stacked card */
const LAYERS = { small: [0.6, 3], big: [0.9, 4], boss: [1.4, 5] };
function cardFor(e) {
  const cls = e.boss ? 'boss' : e.s >= 128 ? 'big' : 'small', [gap, n] = LAYERS[cls], grp = new THREE.Group(), layers = [];
  for (let k = 0; k < n; k++) {
    const m = new THREE.Mesh(cardGeo(e.sx, e.sy, e.s), k ? stackMats[k - 1] : cardMat);
    m.position.y = -k * gap; m.scale.setScalar(1 - k * 0.012); m.castShadow = k === 0; m.receiveShadow = k === 0;
    if (k === 0) m.customDepthMaterial = cardDepth;
    grp.add(m); layers.push(m);
  }
  playRoot.add(grp);
  return { grp, layers, gap, sx: e.sx, sy: e.sy, s: e.s };
}
/* the Iron Leviathan: a hull lofted from its own outline in the atlas, the live art its deck */
let boss3 = null;
function leviathan(e) {
  const d = actx.getImageData(e.sx, e.sy, e.s, e.s).data, s = e.s, rows = [], K = {};
  for (let y = 0; y < s; y += 2) { let l = -1, r = -1; for (let x = 0; x < s; x++) if (d[(y * s + x) * 4 + 3] > 128) { if (l < 0) l = x; r = x; } if (l >= 0 && r - l > 3) rows.push({ y: y - s / 2, l: l - s / 2, r: r - s / 2 + 1 }); }
  if (rows.length < 8) return null;
  const DH = 9, pos = [], col = [], dpos = [], duv = [];
  const U = (x, y) => [(e.sx + s / 2 + x) / 1024, 1 - (e.sy + s / 2 + y) / 1024];
  const BANDS = [[DH, 0.9, [0.2, 0.22, 0.26]], [0.9, -0.4, [0.42, 0.1, 0.08]], [-0.4, -3, [0.08, 0.08, 0.1]]];
  const tri = (a, b, c, cc) => { for (const p of [a, b, c]) { pos.push(...p); col.push(...cc); } };
  const tuck = h => 1 - (DH - h) * 0.02; /* the sides lean in a little below the deck */
  for (let i = 0; i < rows.length - 1; i++) {
    const a = rows[i], b = rows[i + 1];
    for (const [ys, ye, cc] of BANDS) {
      tri([a.l * tuck(ys), ys, a.y], [a.l * tuck(ye), ye, a.y], [b.l * tuck(ys), ys, b.y], cc); tri([b.l * tuck(ys), ys, b.y], [a.l * tuck(ye), ye, a.y], [b.l * tuck(ye), ye, b.y], cc);
      tri([a.r * tuck(ys), ys, a.y], [b.r * tuck(ys), ys, b.y], [a.r * tuck(ye), ye, a.y], cc); tri([b.r * tuck(ys), ys, b.y], [b.r * tuck(ye), ye, b.y], [a.r * tuck(ye), ye, a.y], cc);
    }
  }
  for (const r of [rows[0], rows[rows.length - 1]]) for (const [ys, ye, cc] of BANDS) { tri([r.l, ys, r.y], [r.r, ys, r.y], [r.l, ye, r.y], cc); tri([r.r, ys, r.y], [r.r, ye, r.y], [r.l, ye, r.y], cc); }
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); hg.computeVertexNormals();
  /* the deck: a height field over the art, a pixel a cell, the live art on its top and its walls. Raised as a destroyer's amidships: the
     deckhouse between the AA guns, the bridge on it forward, the funnel; the inner turret of each pair on a barbette, firing over the outer */
  const inside = (x, y) => { const j = y + s / 2; if (j < 0 || j >= s) return false; const o = (j * s + x + s / 2) * 4; return x >= -s / 2 && x < s / 2 && d[o + 3] > 128; };
  const hgt = (x, y) => { const cx = x + 0.5, cy = y + 0.5;
    if ((cx + 0.5) ** 2 + (cy + 36) ** 2 <= 30) return DH + 13; /* (the funnel) */
    if (cx >= -12 && cx <= 11 && cy >= 2 && cy <= 22) return DH + 9.5; /* (the bridge) */
    if (cx >= -17 && cx <= 16 && cy >= -27 && cy <= 29) return DH + 5; /* (the deckhouse) */
    if ((cx - 0.5) ** 2 + (cy + 60) ** 2 <= 90 || (cx - 0.5) ** 2 + (cy - 52) ** 2 <= 90) return DH + 3; /* (the barbettes) */
    return DH; };
  K.hgt = hgt;
  const quad = (p0, p1, p2, p3, u) => { for (const q of [p0, p1, p2, p0, p2, p3]) { dpos.push(...q); duv.push(...u); } };
  for (let y = -s / 2; y < s / 2; y++) for (let x = -s / 2; x < s / 2; x++) {
    if (!inside(x, y)) continue; const h = hgt(x, y);
    /* (its top: one quad for a row's run of the same height, begun at the run's first cell) */
    let x1 = x + 1; if (x === -s / 2 || !inside(x - 1, y) || hgt(x - 1, y) !== h) while (inside(x1, y) && hgt(x1, y) === h) x1++; else x1 = x;
    if (x1 > x) for (const q of [[x, h, y], [x, h, y + 1], [x1, h, y + 1], [x, h, y], [x1, h, y + 1], [x1, h, y]]) { dpos.push(...q); duv.push(...U(q[0], q[2])); }
    const uc = U(x + 0.5, y + 0.5);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { /* (a wall where the neighbour is lower: coloured from this cell's pixel) */
      const hn = inside(x + dx, y + dy) ? hgt(x + dx, y + dy) : DH; if (hn >= h - 0.01) continue;
      const ex = dx > 0 ? x + 1 : dx < 0 ? x : null, ey = dy > 0 ? y + 1 : dy < 0 ? y : null;
      if (ex !== null) quad([ex, hn, y + (dx > 0 ? 1 : 0)], [ex, h, y + (dx > 0 ? 1 : 0)], [ex, h, y + (dx > 0 ? 0 : 1)], [ex, hn, y + (dx > 0 ? 0 : 1)], uc);
      else quad([x + (dy > 0 ? 0 : 1), hn, ey], [x + (dy > 0 ? 0 : 1), h, ey], [x + (dy > 0 ? 1 : 0), h, ey], [x + (dy > 0 ? 1 : 0), hn, ey], uc);
    }
  }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(dpos, 3)); dg.setAttribute('uv', new THREE.Float32BufferAttribute(duv, 2)); dg.computeVertexNormals();
  const grp = new THREE.Group(), hull = new THREE.Mesh(hg, M.hull), deck = new THREE.Mesh(dg, bossDeck);
  hull.castShadow = deck.castShadow = true; hull.receiveShadow = deck.receiveShadow = true;
  grp.add(hull, deck); playRoot.add(grp);
  /* its guns: the carrier's own 3D mounts, in the same navy's style. The four main turrets are the carrier's enclosed twin turrets made
     large, the four AA guns its open twin mounts; each stands on the deck where the game has it, turns to the game's aim (p.ang), goes
     white when hit and leaves a stub when shot off */
  const guns = (e.bp || []).map(p => { const main = p.k === 'main', m = aaMount(main ? 'turret' : 'heavy'), sc = main ? 2.6 : 1.15, stub = new THREE.Mesh(stubGeo, stubMat);
    m.grp.scale.setScalar(sc); m.grp.position.set(p.x, hgt(Math.floor(p.x), Math.floor(p.y)) - 0.1, p.y); if (main) m.pitch.rotation.z = 0.1;
    stub.scale.setScalar(main ? 2.2 : 1.1); stub.position.set(p.x, hgt(Math.floor(p.x), Math.floor(p.y)) + 0.5, p.y); stub.visible = false;
    const meshes = []; m.grp.traverse(o => { if (o.isMesh) meshes.push([o, o.material]); });
    grp.add(m.grp, stub); return { m, stub, meshes }; });
  return { id: e.id, grp, sink: 0, hw: Math.max(...rows.map(r => (r.r - r.l) / 2)), bow: rows[0], stern: rows[rows.length - 1], e, guns };
}
const bossDeck = new THREE.MeshStandardMaterial({ map: atlasTex, roughness: 0.55, metalness: 0.3, side: THREE.DoubleSide });
const bossHit = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.8 });
function leviathanGuns(o, e) {
  (e.bp || []).forEach((p, i) => { const g = o.guns[i]; if (!g) return;
    g.m.grp.visible = !p.dead && !p.off; g.stub.visible = p.dead;
    g.m.yaw.rotation.y = (e.hd || 0) - p.a; /* (the mount's barrels lie along +X; in the hull, turned by -hd, the game's screen angle a is hd - a) */
    for (const [q, mat] of g.meshes) q.material = p.hit && (info.gf & 2) ? bossHit : mat; });
}

/* ================= the carrier: Enigma level 1's start, the Graf Zeppelin
   A 3D model in the game's native carrier units (1 = a pixel at scale 1; u across, v along, bow up at v = -184; the centre line at u = -4),
   lofted from the same outlines the game paints it from (carrierPaint: the hull, the "zeppelin" flight deck, the island to starboard,
   the gun sponsons and AA tubs), with heights and side detail from the ship's plans: a grey hull with rows of scuttles, boat bays and a
   red boot topping, the flight deck overhanging a rounded stern, the island with its bridge, tripod mast, director domes and the big
   domed funnel. Every top face wears the game's live deck (drawCarrier: the painted deck, parked planes, crew, lights, wrecked guns).
   The group is scaled by the carrier's scale C.s, as the game scales its picture (large on the deck, shrinking as the ship climbs away). */
const CVM = -4, CV_HT = 11, CV_DT = 14, CV_CW = 320, CV_CH = 800;
const cvDeckW = y => { if (y < -160 || y > 174) return 0; let hw = 44; const f = Math.min(1, (y + 160) / 50); hw = Math.min(hw, 28 + 16 * (1 - (1 - f) * (1 - f)));
  let d = -157 - y; if (d > 0) hw -= 3 - Math.sqrt(Math.max(0, 9 - d * d)); d = y - 154; if (d > 0) hw -= 20 - Math.sqrt(Math.max(0, 400 - d * d)); return hw; };
const cvHullW = y => y < -184 ? 0 : y < -104 ? 2 + 38 * (1 - Math.pow(1 - (y + 184) / 80, 2)) : y <= 150 ? 40 : y > 170 ? 0 : 40 - (y - 150) * 0.5;
const cvCanvas = document.createElement('canvas'); cvCanvas.width = CV_CW; cvCanvas.height = CV_CH;
const cvx = cvCanvas.getContext('2d');
const cvTex = new THREE.CanvasTexture(cvCanvas); cvTex.colorSpace = THREE.SRGBColorSpace; cvTex.magFilter = THREE.NearestFilter; cvTex.minFilter = THREE.LinearFilter; cvTex.generateMipmaps = false;
/* the hull's side: scuttles in two rows, boat bays and casemate openings amidships, the waterline and the red boot topping (V: 0 the keel side, 1 the hull top) */
function cvSideTex() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 64; const x = c.getContext('2d'), R = mulberry(77);
  const g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, '#d4d8dc'); g.addColorStop(0.7, '#aeb3b9'); g.addColorStop(1, '#9ca1a8'); x.fillStyle = g; x.fillRect(0, 0, 1024, 64);
  x.fillStyle = '#5a2c2a'; x.fillRect(0, 52, 1024, 12); x.fillStyle = '#1a1c20'; x.fillRect(0, 50, 1024, 2.5); /* (V 0.19 is the waterline: y 0 of -3 ... 11) */
  x.fillStyle = '#e8ecee'; x.fillRect(0, 0, 1024, 2); x.fillStyle = '#6a6e74'; x.fillRect(0, 2, 1024, 1);
  for (const [y0, pr] of [[10, 0.75], [18, 0.6], [30, 0.35]]) for (let i = 30; i < 1000; i += 7) if (R() < pr) { x.fillStyle = '#26292e'; x.fillRect(i, y0, 2, 2); }
  for (const [a, b] of [[250, 330], [345, 430], [445, 520], [560, 640], [655, 730]]) { x.fillStyle = '#3a3e44'; x.fillRect(a, 20, b - a, 9); x.fillStyle = '#c8ccd0'; for (let i = a + 6; i < b - 10; i += 22) x.fillRect(i, 22, 14, 4); } /* the boat bays, a launch in each */
  for (const a of [180, 820, 900]) { x.fillStyle = '#4a4e54'; x.fillRect(a, 24, 24, 10); x.fillStyle = '#2a2c30'; x.fillRect(a + 10, 28, 16, 2); } /* casemates, a barrel each */
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
/* An anti-aircraft mount, in native carrier units, its barrels along +X (yaw: rotation.y = -the game's screen angle; pitch: rotation.z raises them).
   heavy: the carrier's deck guns (the game's 'cgun', on the round sponsons): a twin open mount behind a curved shield, on a pedestal ring.
   turret: the island's enclosed 10.5 cm twin turrets. light: a single 2 cm gun on a pedestal with a small shield, in the AA tubs. */
const AAM = {
  steel: new THREE.MeshStandardMaterial({ color: 0x8a9098, roughness: 0.55, metalness: 0.4, side: THREE.DoubleSide }),
  dark: new THREE.MeshStandardMaterial({ color: 0x2e3238, roughness: 0.45, metalness: 0.6 }),
  ring: new THREE.MeshStandardMaterial({ color: 0x4a4e56, roughness: 0.6, metalness: 0.4 }),
};
function aaMount(kind) {
  const grp = new THREE.Group(), yaw = new THREE.Group(), pitch = new THREE.Group(); grp.add(yaw);
  const steel = kind === 'heavy' ? AAM.steel.clone() : AAM.steel, dark = kind === 'heavy' ? AAM.dark.clone() : AAM.dark, tips = [];
  /* (parts are gathered by parent and material and merged into one mesh each at the end: a mount costs three draws, not ten) */
  const parts = new Map(), put = (g, m, x, y, z, par = yaw) => { const k = par.uuid + m.uuid; if (!parts.has(k)) parts.set(k, { par, m, gs: [] }); const q = g.index ? g.toNonIndexed() : g; q.translate(x, y, z); parts.get(k).gs.push(q); };
  const barrel = (len, r, z, brake) => { put(new THREE.CylinderGeometry(r, r * 1.15, len, 8).rotateZ(-Math.PI / 2), dark, len / 2, 0, z, pitch);
    if (brake) put(new THREE.CylinderGeometry(r * 1.6, r * 1.6, 1, 8).rotateZ(-Math.PI / 2), dark, len, 0, z, pitch);
    const t = new THREE.Object3D(); t.position.set(len + 0.6, 0, z); pitch.add(t); tips.push(t); };
  if (kind === 'heavy') {
    put(new THREE.CylinderGeometry(5.2, 5.6, 1.2, 20), AAM.ring, 0, 0.6, 0, grp);
    put(new THREE.CylinderGeometry(3.6, 4.2, 2.2, 16), steel, 0, 2.3, 0);
    put(new THREE.CylinderGeometry(4.6, 4.6, 3.4, 16, 1, true, Math.PI / 2 - 0.9, 1.8), steel, 0, 2.9, 0); /* (the shield: an arc round the front, +X) */
    put(new THREE.BoxGeometry(2.2, 1.6, 3.6), steel, -2.6, 2.6, 0);
    pitch.position.set(1.2, 3.2, 0); pitch.rotation.z = 0.55; yaw.add(pitch);
    barrel(9, 0.45, -1.1, true); barrel(9, 0.45, 1.1, true);
  } else if (kind === 'turret') {
    put(new THREE.CylinderGeometry(3.2, 3.4, 0.8, 14), AAM.ring, 0, 0.4, 0, grp);
    const g = new THREE.BoxGeometry(6.4, 2.6, 5.4); const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0 && p.getX(i) > 0) p.setX(i, p.getX(i) - 1.4); g.computeVertexNormals(); /* (the house slopes back at its front) */
    put(g, steel, 0, 2.1, 0);
    pitch.position.set(2.4, 2.2, 0); pitch.rotation.z = 0.42; yaw.add(pitch);
    barrel(8, 0.42, -1.1, false); barrel(8, 0.42, 1.1, false);
  } else {
    put(new THREE.CylinderGeometry(0.9, 1.3, 1.8, 8), AAM.ring, 0, 0.9, 0, grp);
    put(new THREE.BoxGeometry(0.4, 2, 2.8), steel, 1.1, 2.4, 0);
    pitch.position.set(0, 2.2, 0); pitch.rotation.z = 0.6; yaw.add(pitch);
    put(new THREE.BoxGeometry(2.4, 1, 1), dark, 0.2, 0, 0, pitch);
    barrel(5, 0.22, 0, false);
  }
  for (const { par, m, gs } of parts.values()) {
    const n = gs.reduce((a, g) => a + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
    for (const g of gs) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; g.dispose(); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    const mesh = new THREE.Mesh(geo, m); mesh.castShadow = kind !== 'light'; mesh.receiveShadow = true; par.add(mesh);
  }
  return { grp, yaw, pitch, tips, mats: kind === 'heavy' ? [steel, dark] : null, kind };
}
/* the game's deck guns, one 3D mount each: on the sponson, turned to the game's aim (e.ga), white when hit, a muzzle flash when it fires */
const cvGuns = new Map();
function cvGunFrame(e, C) {
  let g = cvGuns.get(e.id);
  if (!g) { g = aaMount('heavy'); playRoot.add(g.grp); cvGuns.set(e.id, g); g.cd = e.cd; }
  g.grp.position.set(X3(e.x), (CV_DT - 2) * C.s, e.wy); g.grp.scale.setScalar(C.s);
  g.yaw.rotation.y = -e.ga;
  const hot = e.hit > 0 ? 0.9 : 0; for (const m of g.mats) { m.emissive.setScalar(hot); }
  if (e.cd > g.cd + 5) { /* (its cooldown has just been reset: it fired) */
    const v = new THREE.Vector3();
    for (const t of g.tips) { t.getWorldPosition(v); for (let i = 0; i < 6; i++) fire.add({ x: v.x, y: v.y, z: v.z, vx: Math.cos(e.ga) * rnd(0.4, 1.4) + rnd(-0.3, 0.3), vy: rnd(0.1, 0.7), vz: Math.sin(e.ga) * rnd(0.4, 1.4) + rnd(-0.3, 0.3), life: rnd(6, 12), s0: 3, s1: 1, c: sparkCol, drag: 0.85 });
      smoke.add({ x: v.x, y: v.y, z: v.z, vx: Math.cos(e.ga) * 0.3, vy: 0.2, vz: Math.sin(e.ga) * 0.3, life: rnd(30, 50), s0: 3, s1: 10, c: smokeCol(lvNight), drag: 0.96 }); }
    flash(v.x + W / 2, v.z, v.y - 6, 1800, 8);
  }
  g.cd = e.cd;
}
function cvGunsSweep(seen) { for (const [id, g] of cvGuns) if (!seen.has(id)) { playRoot.remove(g.grp); cvGuns.delete(id); } }

function carrierModel() {
  const tops = { p: [], uv: [] }, sides = { p: [], c: [] }, hullS = { p: [], uv: [] };
  const TUV = (u, v) => [(CV_CW / 2 + u) / CV_CW, 1 - (CV_CH / 2 + v) / CV_CH];
  const top = (a, b, c, d, y) => { for (const q of [a, b, c, a, c, d]) { tops.p.push(q[0], y, q[1]); tops.uv.push(...TUV(q[0], q[1])); } };
  const COL = { grey: [0.62, 0.65, 0.69], dark: [0.3, 0.32, 0.36], deckEdge: [0.42, 0.44, 0.48], win: [0.09, 0.11, 0.14] };
  const wall = (x0, z0, x1, z1, y0, y1, col, col2) => { const c2 = col2 || col; for (const [x, y, z, c] of [[x0, y0, z0, col], [x1, y0, z1, col], [x1, y1, z1, c2], [x0, y0, z0, col], [x1, y1, z1, c2], [x0, y1, z0, c2]]) { sides.p.push(x, y, z); sides.c.push(...c); } };
  const box = (u0, v0, u1, v1, y0, y1, col = COL.grey, band) => {
    top([u0, v0], [u1, v0], [u1, v1], [u0, v1], y1);
    const W4 = [[u0, v0, u1, v0], [u1, v0, u1, v1], [u1, v1, u0, v1], [u0, v1, u0, v0]];
    for (const [a, b, c, d] of W4) { if (band) { wall(a, b, c, d, y0, band[0], col); wall(a, b, c, d, band[0], band[1], COL.win); wall(a, b, c, d, band[1], y1, col); } else wall(a, b, c, d, y0, y1, col); }
  };
  /* the hull: its outline from the bow to the stern, sides tucked in a little at the waterline */
  const hv = []; for (let v = -184; v <= 170; v += 2) hv.push(v);
  for (let i = 0; i < hv.length - 1; i++) {
    const va = hv[i], vb = hv[i + 1], wa = cvHullW(va), wb = cvHullW(vb), yb = -3, yt = CV_HT;
    top([CVM - wa, va], [CVM + wa, va], [CVM + wb, vb], [CVM - wb, vb], yt);
    for (const sg of [-1, 1]) {
      const U0 = (va + 184) / 372, U1 = (vb + 184) / 372, q = [[CVM + sg * wa * 0.9, yb, va, U0, 0], [CVM + sg * wb * 0.9, yb, vb, U1, 0], [CVM + sg * wb, yt, vb, U1, 1], [CVM + sg * wa, yt, va, U0, 1]];
      for (const k of [0, 1, 2, 0, 2, 3]) { const z = q[k]; hullS.p.push(z[0], z[1], z[2]); hullS.uv.push(z[3], z[4]); }
    }
  }
  { const w = cvHullW(170); wall(CVM - w, 170, CVM + w, 170, -3, CV_HT, COL.grey); } /* the transom */
  /* the flight deck: a slab over the hull, wider than it, rounded at the stern */
  const dv = []; for (let v = -160; v <= 174; v += 2) dv.push(v);
  for (let i = 0; i < dv.length - 1; i++) {
    const va = dv[i], vb = dv[i + 1], wa = cvDeckW(va), wb = cvDeckW(vb); if (wa <= 0 && wb <= 0) continue;
    top([CVM - wa, va], [CVM + wa, va], [CVM + wb, vb], [CVM - wb, vb], CV_DT);
    wall(CVM - wa, va, CVM - wb, vb, CV_HT - 0.5, CV_DT, COL.dark, COL.deckEdge); wall(CVM + wa, va, CVM + wb, vb, CV_HT - 0.5, CV_DT, COL.dark, COL.deckEdge);
  }
  { const w = cvDeckW(-160); wall(CVM - w, -160, CVM + w, -160, CV_HT - 0.5, CV_DT, COL.dark, COL.deckEdge); }
  /* the deck guns' round sponsons (on struts below the deck edge) and the light AA tubs along both edges */
  const disc = (cu, cv, r, y0, y1, n = 14) => { for (let k = 0; k < n; k++) { const a0 = k / n * TAU, a1 = (k + 1) / n * TAU, p0 = [cu + Math.cos(a0) * r, cv + Math.sin(a0) * r], p1 = [cu + Math.cos(a1) * r, cv + Math.sin(a1) * r];
    for (const q of [[cu, cv], p1, p0]) { tops.p.push(q[0], y1, q[1]); tops.uv.push(...TUV(q[0], q[1])); } wall(p0[0], p0[1], p1[0], p1[1], y0, y1, COL.grey, COL.deckEdge); } };
  for (const [u, v] of B.CV.GUNS) { const e = Math.min(40, cvDeckW(v) - 2); disc(u, v, 8, CV_DT - 7, CV_DT - 2); const a = u > 0 ? CVM + e : u, b = u > 0 ? u : CVM - e; box(Math.min(a, b), v - 3, Math.max(a, b), v + 3, CV_DT - 6, CV_DT - 2.5, COL.dark); }
  for (const v of [-100, -20, 44, 90, 140]) if (cvDeckW(v) >= 42) for (const sg of [-1, 1]) disc(CVM + sg * 47, v, 5, CV_DT - 4, CV_DT - 1, 10);
  /* the island, to starboard: platforms fore and aft with the twin 10.5 cm mounts, the long block, the bridge with its wings */
  const I = CV_DT;
  box(40, -92, 54, -66, I, I + 5); box(40, 34, 54, 56, I, I + 5);
  for (const v of [-86, -74, 40, 50]) box(43, v - 3.5, 50, v + 3.5, I + 5, I + 6, COL.dark); /* (the twin mounts' barbettes: their turrets are aaMount's, below) */
  box(40, -62, 56, 32, I, I + 10, COL.grey, [I + 6.5, I + 7.5]);
  box(41, -58, 55, -40, I + 10, I + 16, COL.grey, [I + 13.5, I + 15]);
  box(38, -54, 41, -50, I + 13, I + 14.5); box(55, -54, 58, -50, I + 13, I + 14.5);
  box(46, -44, 50, -38, I + 16, I + 18, COL.dark);
  const geo = (b, uvKey, colKey) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); if (uvKey) g.setAttribute('uv', new THREE.Float32BufferAttribute(b[uvKey], 2)); if (colKey) g.setAttribute('color', new THREE.Float32BufferAttribute(b[colKey], 3)); g.computeVertexNormals(); return g; };
  const grp = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: 0x9ca1a8, roughness: 0.6, metalness: 0.3, side: THREE.DoubleSide });
  const mTop = new THREE.MeshStandardMaterial({ map: cvTex, roughness: 0.8, metalness: 0.05, side: THREE.DoubleSide });
  const mSide = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.25, side: THREE.DoubleSide });
  const mHull = new THREE.MeshStandardMaterial({ map: cvSideTex(), roughness: 0.55, metalness: 0.2, side: THREE.DoubleSide });
  grp.add(new THREE.Mesh(geo(tops, 'uv'), mTop), new THREE.Mesh(geo(sides, null, 'c'), mSide), new THREE.Mesh(geo(hullS, 'uv'), mHull));
  const add = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); grp.add(o); return o; };
  /* the funnel: an oval trunk under the big dome (the Graf Zeppelin's hood), its smoke opening aft; the director domes fore and aft */
  const fun = add(new THREE.CylinderGeometry(1, 1, 8, 24), steel, 48, I + 14, 8); fun.scale.set(7, 1, 14);
  const dome = add(new THREE.SphereGeometry(1, 24, 12, 0, TAU, 0, Math.PI / 2), steel, 48, I + 18, 8); dome.scale.set(7, 10, 14);
  add(new THREE.CylinderGeometry(2.2, 2.2, 1.2, 12), new THREE.MeshStandardMaterial({ color: 0x141418, roughness: 0.9 }), 48, I + 27, 13);
  for (const [v, r, y] of [[-30, 5, I + 10], [25, 4.5, I + 10]]) { add(new THREE.CylinderGeometry(r, r, 2, 16), steel, 48, y + 1, v); add(new THREE.SphereGeometry(r, 16, 8, 0, TAU, 0, Math.PI / 2), steel, 48, y + 2, v); }
  /* the mast: a tall pole with a yard and a lookout top, stays to the island */
  add(new THREE.CylinderGeometry(0.55, 0.8, 26, 8), steel, 48, I + 31, -41);
  add(new THREE.BoxGeometry(20, 0.5, 0.6), steel, 48, I + 38, -41);
  add(new THREE.CylinderGeometry(2.2, 2, 1.6, 10), steel, 48, I + 32, -41);
  /* the guns that turn: the island's four 10.5 cm twin turrets (fore ones facing the bow, aft ones the stern) and a light 2 cm gun in every
     AA tub along both deck edges; all of them track the Feuervogel (carrierFrame) */
  const mounts = [];
  for (const v of [-86, -74, 40, 50]) { const m = aaMount('turret'); m.grp.position.set(46.5, I + 6, v); m.yaw.rotation.y = v < 0 ? Math.PI / 2 : -Math.PI / 2; grp.add(m.grp); mounts.push(Object.assign(m, { u: 46.5, v, turn: 0.035 })); }
  for (const v of [-100, -20, 44, 90, 140]) if (cvDeckW(v) >= 42) for (const sg of [-1, 1]) { const m = aaMount('light'); m.grp.position.set(CVM + sg * 47, CV_DT - 1, v); m.yaw.rotation.y = sg < 0 ? Math.PI : 0; grp.add(m.grp); mounts.push(Object.assign(m, { u: CVM + sg * 47, v, turn: 0.09 })); }
  grp.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  playRoot.add(grp);
  return { grp, vis: false, mounts };
}
let carrier3 = null;
function carrierFrame() {
  const C = B.carrier();
  if (!C) { if (carrier3) carrier3.grp.visible = false; return null; }
  if (!carrier3) carrier3 = carrierModel();
  B.drawCarrier(cvx, CV_CW, CV_CH); if (info.gf % 2 === 0 || !cvTex.version) cvTex.needsUpdate = true;
  cvTex.repeat.set(C.s, C.s); cvTex.offset.set((1 - C.s) * 0.5, (1 - C.s) * 0.5);
  carrier3.grp.visible = true; carrier3.grp.position.set(X3(C.x), 0, C.wy); carrier3.grp.scale.setScalar(C.s);
  carrier3.C = C;
  const p = info.p;
  if (p) for (const m of carrier3.mounts) { /* (each turns toward the Feuervogel at its own pace) */
    const want = Math.atan2((p.y - C.y) / C.s - m.v, (p.x - C.x) / C.s - m.u), cur = -m.yaw.rotation.y;
    let d = want - cur; d = Math.atan2(Math.sin(d), Math.cos(d)); m.yaw.rotation.y = -(cur + clamp(d, -m.turn, m.turn));
  }
  return C;
}

/* ================= the planes: every plane type lofted from its own nose-south art (the game's sprite), then flown in 3D
   Turned to the game's heading in one smooth turn (the game steps its art in 16, 32 or 64 headings), rolled into its turns (or by the
   game's own bank, for the bombers and the Sower), its propellers turning where the game draws them; white when hit; a fighter shot down
   spirals down trailing smoke. One mesh a plane and one for its propellers: fewer draws than the stacked cards they replace. */
const planeKit = new KitMap('plane'), planes = new Map();
const propMat = new THREE.MeshBasicMaterial({ color: 0xdcdcd2, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false });
function planeKitFor(key) {
  if (planeKit.has(key)) return planeKit.get(key);
  if (key === 'fighter' || key === 'fighterL') { const K = fighterKit(key === 'fighterL'); planeKit.set(key, K); return K; } /* (built by hand: models.js) */
  const sp = B.planeSprite(key); if (!sp) { planeKit.set(key, null); return null; }
  const props = B.planeProps(key), cy = sp.h / 2 - 0.5;
  const { geo, tex, S: PS } = loftSprite(sp.c, sp.w, sp.h, (i, j, e, S) => {
    const span = S.r - S.l + 1, fw = Math.max(2, span * 0.1), fh = Math.max(1.5, span * 0.085), t = clamp((j - S.top) / Math.max(1, S.bot - S.top), 0, 1);
    let hgt = 0.25 + e * 0.16 + Math.sqrt(Math.max(0, 1 - ((i - S.cx) / fw) ** 2)) * fh * Math.sqrt(Math.sin(Math.PI * (0.08 + 0.84 * t)));
    for (const [ox, oy] of props) if (ox) { const k = 1 - ((i - S.cx - ox) / 2.2) ** 2; if (k > 0 && j > cy + oy - 9 && j <= cy + oy) hgt += Math.sqrt(k) * 1.3; } /* (the engine nacelles) */
    return hgt;
  });
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, metalness: 0.1, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0, envMapIntensity: 0.45 });
  const matHit = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.2, emissive: 0xffffff, emissiveIntensity: 0.9 });
  let pg = null;
  if (props.length) { const pos = []; for (const [ox, oy, r] of props) { const c = new THREE.CircleGeometry(r, 14).toNonIndexed(); c.translate(ox, 0.3, oy + 0.5); pos.push(...c.attributes.position.array); c.dispose(); }
    pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); }
  const K = { geo, mat, matHit, pg, tip: (PS.r - PS.l + 1) / 2 * 0.78 }; planeKit.set(key, K); return K; /* (tip: a wingtip's distance from the spine) */
}
const vapCol = f => [0.9, 0.94, 1, 0.42 * (1 - f)];
function planeFrame(e, alt) {
  const K = planeKitFor(e.plane); if (!K) return false;
  let o = planes.get(e.id);
  if (!o || o.key !== e.plane) {
    if (o) playRoot.remove(o.grp);
    const grp = new THREE.Group(), body = new THREE.Group(), mesh = new THREE.Mesh(K.geo, K.mat); grp.add(body); body.add(mesh);
    mesh.castShadow = true; mesh.receiveShadow = true;
    if (K.pg) { const pm = new THREE.Mesh(K.pg, propMat); pm.renderOrder = 7; body.add(pm); }
    playRoot.add(grp); o = { key: e.plane, grp, body, mesh, bank: 0, lastH: e.h }; planes.set(e.id, o);
  }
  let y = alt, roll = 0;
  if (e.crash >= 0) { /* shot down: it spirals to the ground, smoking (the game shrinks its art over 85 frames) */
    const f = Math.min(1, e.crash / 85); y = lerp(alt, Math.max(hAt(e.x, e.wy), 0.5) + 2, f * f); roll = e.crash * 0.16;
    if (info.gf % 3 === 0) smoke.add({ x: X3(e.x), y, z: e.wy, vx: rnd(-0.1, 0.1), vy: 0.15, vz: rnd(-0.1, 0.1), life: rnd(40, 70), s0: 3, s1: 12, c: smokeCol(lvNight), drag: 0.97, air: true });
  }
  const dh = Math.atan2(Math.sin(e.h - o.lastH), Math.cos(e.h - o.lastH)); o.lastH = e.h;
  o.bank = lerp(o.bank, e.bank ? e.bank * 0.5 : clamp(dh * 14, -0.85, 0.85), 0.2);
  /* its height above the ship's (a diving plane's: the game side's numbers; any other comes down out of the sky as it enters at the top), its nose down or up, its roll */
  let up = 0, pitch = 0; const D = e.dv;
  up = e.z; if (D) { pitch = D.p; roll += D.r; if (e.crash >= 0) { up *= Math.max(0, 1 - e.crash / 60); pitch = 0; } o.bank *= 0.5; }
  else if (e.air && !e.onCv && e.crash < 0 && Math.sin(e.h) > 0.3 && /^fighter/.test(e.plane)) { const f = clamp((70 - e.y) / 110, 0, 1); pitch = 0.5 * Math.min(1, f * 1.6) * Math.min(1, (1.02 - f) * 4); }
  if (e.crash >= 0 && !D) up *= Math.max(0, 1 - e.crash / 60);
  if (!D && e.crash < 0 && e.evade) { pitch -= e.evade * 0.35; roll += e.evade * (e.id % 2 ? 0.7 : -0.7); } /* (it pulls up and over another, banking) */
  o.grp.position.set(X3(e.x), y + up, e.wy); o.grp.rotation.y = Math.PI / 2 - e.h; o.grp.scale.setScalar(e.k);
  o.body.rotation.set(pitch, 0, o.bank + roll); /* (nose down first, then rolled about its own length) */
  if (D && e.crash < 0 && D.g > 0 && o.vapGf !== info.gf) { o.vapGf = info.gf; o.grp.updateMatrixWorld(true); /* (pulling hard: vapour from the wingtips) */
    for (const sd of [1, -1]) { const v = new THREE.Vector3(sd * K.tip, 0.8, 0); o.body.localToWorld(v); smoke.add({ x: v.x, y: v.y, z: v.z, vx: 0, vy: 0, vz: 0, life: 34, s0: 2, s1: 4.4, c: vapCol, drag: 1, air: true }); } }
  if (e.crash >= 0 && o.lastCt !== e.crash) { /* shot down: its wings burn (one at once, the other from frame 25, as the game's flames), then it hits the ground */
    o.lastCt = e.crash; o.grp.updateMatrixWorld(true);
    for (const sd of [1, -1]) {
      if (sd < 0 && e.crash <= 25) continue;
      const v = new THREE.Vector3(-sd * K.tip, 0.8, 0.5); o.body.localToWorld(v);
      for (let k = 0; k < 3; k++) fire.add({ x: v.x + rnd(-0.7, 0.7), y: v.y, z: v.z + rnd(-0.7, 0.7), vx: rnd(-0.12, 0.12), vy: rnd(0.08, 0.3), vz: rnd(-0.12, 0.12), life: rnd(14, 24), s0: rnd(4, 6) * e.k, s1: 1.2, c: fireCol, drag: 0.9, air: true });
      if (info.gf % 2 === 0) smoke.add({ x: v.x, y: v.y + 1, z: v.z, vx: rnd(-0.08, 0.08), vy: rnd(0.15, 0.3), vz: rnd(-0.08, 0.08), life: rnd(40, 65), s0: 3, s1: 11, c: blackSmoke, drag: 0.97, air: true });
    }
    o.ex = e.x; o.ewy = e.wy;
  }
  o.mesh.material = e.hit > 0 ? K.matHit : K.mat;
  K.mat.emissiveIntensity = lvNight ? 0.3 : 0;
  return true;
}
/* a plane's wreck where it hit the ground (the game's crater smokes for 160 frames): a scorch mark, a fire dying down, a column of smoke;
   and the splash where one goes into the sea (the game's splash: spray, foam, an oil slick) */
const blackSmoke = f => lvNight ? [0.03, 0.03, 0.04, 0.75 * (1 - f)] : [0.07, 0.065, 0.06, 0.7 * (1 - f) * Math.min(1, f * 8)];
const decalTex = (inner, outer) => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, inner); g.addColorStop(0.55, inner); g.addColorStop(1, outer); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const scorchMat = new THREE.MeshBasicMaterial({ map: decalTex('rgba(16,12,10,0.85)', 'rgba(16,12,10,0)'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
/* oil on the water: a thin film, uneven at its edge, a faint play of colours in it */
const oilTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const blob = (n, d, r0, r1, col) => { for (let i = 0; i < n; i++) { const a = r() * TAU, q = Math.sqrt(r()) * d, cx = 64 + Math.cos(a) * q, cy = 64 + Math.sin(a) * q, rr = r0 + r() * (r1 - r0), g = x.createRadialGradient(cx, cy, 0, cx, cy, rr), k = typeof col === 'function' ? col() : col; g.addColorStop(0, `rgba(${k})`); g.addColorStop(1, `rgba(${k.replace(/[^,]+$/, '0')})`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); } };
  blob(26, 38, 9, 24, '28,34,42,0.2'); const hues = ['150,90,170,0.2', '70,150,160,0.2', '190,160,80,0.16', '90,110,190,0.18']; x.globalCompositeOperation = 'source-atop'; blob(24, 46, 5, 15, () => hues[Math.floor(r() * 4)]);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const oilMat = new THREE.MeshStandardMaterial({ map: oilTex, transparent: true, opacity: 0.8, depthWrite: false, roughness: 0.3, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
const decalGeo = new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2);
const wrecks = [];
function wreckAt(x, wy) {
  const y = Math.max(hAt(x, wy), 0.3), m = new THREE.Mesh(decalGeo, scorchMat); m.position.set(X3(x), y + 0.15, wy); m.scale.setScalar(rnd(6, 8)); m.renderOrder = 3; playRoot.add(m);
  wrecks.push({ x: X3(x), y, wy, t: 0, m, gf: info.gf });
}
function splashAt(x, wy, size) {
  sea.rings.unshift({ x: X3(x), z: wy, gf: info.gf }); if (sea.rings.length > RINGS) sea.rings.length = RINGS;
  const X = X3(x), n = Math.round(size * 2.2);
  for (let i = 0; i < n; i++) { const a = rnd(0, TAU), sp = rnd(0.2, 0.9); fire.add({ x: X, y: 0.6, z: wy, vx: Math.cos(a) * sp, vy: rnd(0.9, 1.9), vz: Math.sin(a) * sp, life: rnd(22, 34), s0: rnd(2, 3.5), s1: 1, c: f => [0.9, 0.96, 1, 0.9 * (1 - f)], drag: 0.95, rise: -0.09 }); }
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; smoke.add({ x: X + Math.cos(a) * size * 0.5, y: 0.5, z: wy + Math.sin(a) * size * 0.5, vx: Math.cos(a) * 0.25, vy: 0.02, vz: Math.sin(a) * 0.25, life: rnd(40, 60), s0: 3, s1: 8, c: foamCol, drag: 0.95 }); }
  if (size >= 12) { const m = new THREE.Mesh(decalGeo, oilMat); m.position.set(X, 0.12, wy); m.scale.setScalar(2); m.renderOrder = 3; playRoot.add(m); wrecks.push({ x: X, y: 0.1, wy, t: 0, m, gf: info.gf, oil: true }); }
}
function wrecksFrame() {
  for (let i = wrecks.length - 1; i >= 0; i--) {
    const w = wrecks[i], n = info.gf - w.gf; w.gf = info.gf; if (n <= 0) continue; w.t += n;
    if (w.oil) { w.m.scale.setScalar(Math.min(w.r || 9, 2 + w.t * 0.08)); }
    else if (w.t < 160) {
      if (w.t % 3 === 0) smoke.add({ x: w.x + rnd(-1.5, 1.5), y: w.y + 1, z: w.wy + rnd(-1.5, 1.5), vx: rnd(-0.05, 0.05), vy: rnd(0.3, 0.5), vz: rnd(-0.05, 0.05), life: rnd(70, 110), s0: 4, s1: 16, c: blackSmoke, drag: 0.985 });
      if (w.t < 100 && w.t % 2 === 0) fire.add({ x: w.x + rnd(-2, 2), y: w.y + 0.8, z: w.wy + rnd(-2, 2), vx: 0, vy: rnd(0.1, 0.3), vz: 0, life: rnd(10, 18), s0: 4 * (1 - w.t / 100) + 1, s1: 1, c: fireCol, drag: 0.9 });
    }
    if (w.t > 1500) { playRoot.remove(w.m); wrecks.splice(i, 1); }
  }
}
function planesSweep(seen) { for (const [id, o] of planes) if (!seen.has(id)) {
  if (o.lastCt >= 70 && !B.water(o.ex, o.ewy)) wreckAt(o.ex, o.ewy); /* gone after burning down to the ground: it hit, and its wreck burns there */
  playRoot.remove(o.grp); planes.delete(id); } }

/* ================= the tanks: lofted from their own nose-south art (the game's sprites), at a tank's real proportions, in 3D
   Built to a heavy tank's proportions (the Tiger I's: tracks a sixth of the hull's length high, the superstructure's deck at about 0.3 of
   it, the turret another 0.15). The hull's art (its camouflage, hatches, grilles) covers its top: the dark columns down each side are the
   tracks, a low run with rounded ends and road wheels along the outside; between them the superstructure stands up to the deck, its front
   a sloped glacis. The turret is a box with sloped sides, the art on its roof; its gun is cut out of the art and made a round barrel (the
   Drilling's three, each one) with a mantlet and a muzzle brake; a cupola on the roof. The hull follows e.hd, pitches and rolls with the
   ground and swaps its two track frames as the game does; the turret turns on its own (e.ta). White when hit; a turret shot off leaves a
   stub. Sizes in the art's own pixels, as everything else. */
const tankKit = new KitMap('tank'), tanks = new Map();
const stubGeo = new THREE.CylinderGeometry(2.2, 2.6, 1.2, 10), stubMat = new THREE.MeshStandardMaterial({ color: 0x1c1a18, roughness: 0.9 });
const gunMat = new THREE.MeshStandardMaterial({ color: 0x3a3a3c, roughness: 0.55, metalness: 0.45 });
const wheelMat = new THREE.MeshStandardMaterial({ color: 0x34322e, roughness: 0.8, metalness: 0.3 });
/* geometries merged into one (position and normal; the parts already placed) */
function mergeGeo(gs) {
  const n = gs.reduce((a, g) => a + (g.index ? g.index.count : g.attributes.position.count), 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
  for (let g of gs) { if (g.index) g = g.toNonIndexed(); pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); return m;
}
/* the art's pixels: on, its brightness, the mean colour of a set */
function artPx(s) { const c = document.createElement('canvas'); c.width = s.w; c.height = s.h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(s.c, 0, 0); return { c, x, d: x.getImageData(0, 0, s.w, s.h).data, w: s.w, h: s.h }; }
const pxOn = (P, i, j) => i >= 0 && j >= 0 && i < P.w && j < P.h && P.d[(j * P.w + i) * 4 + 3] > 127;
const pxLum = (P, i, j) => { const o = (j * P.w + i) * 4; return 0.3 * P.d[o] + 0.59 * P.d[o + 1] + 0.11 * P.d[o + 2]; };
/* a turret's art split into its body and its gun(s). The gun is found from its muzzle end (+j): the rows about as narrow as the last
   ones (a muzzle brake allowed for) are the barrels; inside them, the columns that are mostly light are the barrels' own, the dark ones
   the lines between them (the Drilling's three barrels are drawn as one block). The gun rows are cleared from the art (the body is
   lofted, the barrels become cylinders); a gun shorter than minLen rows is left in the art. Returns { c (the body's art), body: { top, bot, l, r }, guns: [{ x, z0, z1, r }] }, in pixels
   from the art's centre. */
function splitGun(s, minLen = 3) {
  const P = artPx(s), rows = [];
  for (let j = 0; j < P.h; j++) { let n = 0, l = -1, r = -1; for (let i = 0; i < P.w; i++) if (pxOn(P, i, j)) { n++; if (l < 0) l = i; r = i; } rows.push({ n, l, r }); }
  const top = rows.findIndex(q => q.n > 0); let end = P.h - 1; while (end > top && !rows[end].n) end--;
  const wmax = Math.max(...rows.map(q => q.n)), tip = [];
  for (let j = end; j > top && rows[j].n < wmax * 0.75; j--) tip.push(rows[j].n); /* (the gun's width: the median row from the muzzle back to the body) */
  tip.sort((a, b) => a - b); const gw = tip[tip.length >> 1] || rows[end].n;
  let bot = end; while (bot > top && rows[bot].n <= Math.max(gw * 1.4, gw + 3) && rows[bot].n < wmax * 0.8) bot--;
  const guns = [];
  if (end - bot >= minLen) {
    let l = P.w, r = -1; for (let j = bot + 1; j <= end; j++) { l = Math.min(l, rows[j].l); r = Math.max(r, rows[j].r); }
    const light = []; for (let i = l; i <= r; i++) { let k = 0, n = 0; for (let j = bot + 1; j <= end; j++) if (pxOn(P, i, j)) { n++; if (pxLum(P, i, j) >= 70) k++; } light.push(n && k / (end - bot) >= 0.5); }
    for (let i = 0; i < light.length;) { if (!light[i]) { i++; continue; } const a = i; while (i < light.length && light[i]) i++; guns.push({ x: l + (a + i) / 2 - P.w / 2, r: Math.max(0.6, (i - a + 1) * 0.36) }); }
    if (!guns.length) { /* (barrels drawn dark, as the flak gun's: the columns that are on, between gaps) */
      for (let i = l; i <= r;) { let n = 0; for (let j = bot + 1; j <= end; j++) if (pxOn(P, i, j)) n++; if (n < (end - bot) * 0.5) { i++; continue; }
        const a = i; i++; while (i <= r) { let m = 0; for (let j = bot + 1; j <= end; j++) if (pxOn(P, i, j)) m++; if (m < (end - bot) * 0.5) break; i++; }
        guns.push({ x: (a + i) / 2 - P.w / 2, r: Math.max(0.5, (i - a) * 0.4) }); }
    }
    if (!guns.length) guns.push({ x: (l + r + 1) / 2 - P.w / 2, r: Math.max(0.6, (r - l + 1) * 0.42) });
    for (const g of guns) { g.z0 = bot + 1 - P.h / 2; g.z1 = end + 1 - P.h / 2; }
    P.x.clearRect(0, bot + 1, P.w, P.h - bot - 1);
  }
  let l = P.w, r = -1; for (let j = top; j <= bot; j++) if (rows[j].n) { l = Math.min(l, rows[j].l); r = Math.max(r, rows[j].r); }
  return { c: P.c, body: { top: top - P.h / 2, bot: bot + 1 - P.h / 2, l: l - P.w / 2, r: r + 1 - P.w / 2 }, guns };
}
function tankKitFor(key) {
  if (tankKit.has(key)) return tankKit.get(key);
  if (key === 'tank') { const K = tankModel(); tankKit.set(key, K); return K; } /* (built by hand: models.js) */
  const T = B.tankSprites(key); if (!T || !T.h0 || !T.t) { tankKit.set(key, null); return null; }
  /* the hull: its length sets every height; the tracks are the dark columns at its sides */
  const P = artPx(T.h0); let top = P.h, bot = -1, l = P.w, r = -1;
  for (let j = 0; j < P.h; j++) for (let i = 0; i < P.w; i++) if (pxOn(P, i, j)) { top = Math.min(top, j); bot = Math.max(bot, j); l = Math.min(l, i); r = Math.max(r, i); }
  const L = bot - top + 1, Wd = r - l + 1, dark = i => { let n = 0, k = 0; for (let j = top; j <= bot; j++) if (pxOn(P, i, j)) { n++; if (pxLum(P, i, j) < 70) k++; } return n ? k / n : 0; };
  let tw = 0; while (tw < Wd * 0.3 && (dark(l + tw) > 0.45 || dark(r - tw) > 0.45)) tw++;
  tw = clamp(tw || Math.round(Wd * 0.18), 2, Math.round(Wd * 0.3));
  const HT = L * 0.17, HD = L * 0.3, rEnd = HT * 0.9, glacis = L * 0.24, front = bot + 1, back = top;
  const hullH = (i, j) => {
    const inTrack = i < l + tw || i > r - tw, zf = front - (j + 0.5), zb = (j + 0.5) - back;
    if (inTrack) { const d = Math.min(zf, zb); return d >= rEnd ? HT : HT * (0.35 + 0.65 * Math.sqrt(Math.max(0, 1 - ((rEnd - d) / rEnd) ** 2))); }
    let h = HD; if (zf < glacis) h = lerp(HT * 1.05, HD, zf / glacis); if (zb < L * 0.06) h = Math.min(h, lerp(HD * 0.86, HD, zb / (L * 0.06)));
    return h;
  };
  const opts = { under: 0, sharp: true, rimIn: 2 };
  const hullGeo = loftSprite(T.h0.c, T.h0.w, T.h0.h, (i, j) => hullH(i, j), opts), hull1 = loftSprite(T.h1.c, T.h1.w, T.h1.h, () => 1, opts);
  hull1.geo.dispose();
  /* road wheels down each side (and a drive sprocket at the front, an idler at the back), on the outside of the tracks */
  const wr = HT * 0.36, wheels = [], cx = P.w / 2, cz = P.h / 2, zA = back + rEnd * 0.9 - cz, zB = front - rEnd * 0.9 - cz, nW = Math.max(3, Math.round((zB - zA) / (wr * 2.15)) + 1);
  for (const sx of [l - 0.25 - cx, r + 1.25 - cx]) {
    for (let k = 0; k < nW; k++) { const z = lerp(zA, zB, k / (nW - 1)); wheels.push(new THREE.CylinderGeometry(wr, wr, 0.7, 12).rotateZ(Math.PI / 2).translate(sx, wr + 0.15, z), new THREE.CylinderGeometry(wr * 0.4, wr * 0.4, 0.9, 8).rotateZ(Math.PI / 2).translate(sx + Math.sign(sx) * 0.12, wr + 0.15, z)); }
    wheels.push(new THREE.CylinderGeometry(wr * 0.8, wr * 0.8, 0.8, 10).rotateZ(Math.PI / 2).translate(sx, HT * 0.62, front - cz - rEnd * 0.55));
    wheels.push(new THREE.CylinderGeometry(wr * 0.75, wr * 0.75, 0.8, 10).rotateZ(Math.PI / 2).translate(sx, HT * 0.62, back - cz + rEnd * 0.55));
  }
  /* the turret: a box with sloped sides, the art on its roof, the guns as barrels */
  const TH = L * 0.15, tS = splitGun(T.t);
  const tur = loftSprite(tS.c, T.t.w, T.t.h, (i, j, e) => TH * (e <= 1 ? 0.84 : 1), opts);
  const B2 = tS.body, gy = TH * 0.5, gunParts = [];
  let guns = tS.guns;
  let bTur = null;
  if (T.b) { const bS = splitGun(T.b, 10); bTur = loftSprite(bS.c, T.b.w, T.b.h, (i, j, e) => TH * 0.5 * (e <= 1 ? 0.8 : 1), opts); guns = guns.concat(bS.guns.map(g => Object.assign(g, { r: Math.max(g.r, 0.9) }))); }
  if (!guns.length) guns = [{ x: 0, z0: B2.bot, z1: B2.bot + L * 0.35, r: 0.8 }];
  for (const g of guns) {
    const len = g.z1 - g.z0 + 1.5;
    gunParts.push(new THREE.CylinderGeometry(g.r, g.r * 1.2, len, 10).rotateX(Math.PI / 2).translate(g.x, gy, g.z0 - 1.5 + len / 2));
    if (len > 6) gunParts.push(new THREE.CylinderGeometry(g.r * 1.55, g.r * 1.55, Math.max(1.2, len * 0.09), 10).rotateX(Math.PI / 2).translate(g.x, gy, g.z1 - 0.2));
  }
  const gx0 = Math.min(...guns.map(g => g.x - g.r)), gx1 = Math.max(...guns.map(g => g.x + g.r));
  gunParts.push(new THREE.BoxGeometry(gx1 - gx0 + 2.4, TH * 0.72, 2).translate((gx0 + gx1) / 2, gy, B2.bot + 0.2)); /* (the mantlet) */
  const cupR = Math.max(1.2, (B2.r - B2.l) * 0.15), cupola = new THREE.CylinderGeometry(cupR, cupR * 1.1, TH * 0.32, 14).translate(B2.l + (B2.r - B2.l) * 0.27, TH + TH * 0.16 - 0.1, B2.top + (B2.bot - B2.top) * 0.3);
  /* the parts' colours: the art's own mean hull colour for the cupola and the mantlet */
  const mk = tex => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75, metalness: 0.15, envMapIntensity: 0.4 });
  let mr = 0, mg = 0, mb = 0, mn = 0; const TP = artPx({ c: tS.c, w: T.t.w, h: T.t.h }); for (let j = 0; j < TP.h; j++) for (let i = 0; i < TP.w; i++) if (pxOn(TP, i, j)) { const o = (j * TP.w + i) * 4; mr += TP.d[o]; mg += TP.d[o + 1]; mb += TP.d[o + 2]; mn++; }
  const body = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(mr / mn / 255, mg / mn / 255, mb / mn / 255, THREE.SRGBColorSpace), roughness: 0.75, metalness: 0.15 });
  const K = { hull: hullGeo.geo, hullMat: [mk(hullGeo.tex), mk(hull1.tex)], tur: tur.geo, turMat: mk(tur.tex), wheels: mergeGeo(wheels), gun: mergeGeo(gunParts), cupola, body,
    hit: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.8 }), deck: HD, under: 0, len: L, guns };
  if (bTur) { K.bg = bTur.geo; K.bMat = mk(bTur.tex); }
  tankKit.set(key, K); return K;
}
/* one tank, built from its kit: { grp, hull, turret, stub, parts: [[mesh, its own material]] } (the hull's first mesh, for its track frames) */
function tankBuild(K) {
  const grp = new THREE.Group(), turret = new THREE.Group(), parts = [], add = (par, g, m, y = 0) => { const q = new THREE.Mesh(g, m); q.position.y = y; q.castShadow = q.receiveShadow = true; par.add(q); parts.push([q, m]); return q; };
  const hull = add(grp, K.hull, K.hullMat[0]); add(grp, K.wheels, K.wheelMat || wheelMat);
  add(turret, K.tur, K.turMat); if (K.gun) add(turret, K.gun, gunMat); if (K.cupola) add(turret, K.cupola, K.body);
  if (K.bg) add(turret, K.bg, K.bMat, K.deck * 0.5 - 0.6);
  turret.position.y = K.deck - 0.05; grp.add(turret);
  const stub = new THREE.Mesh(stubGeo, stubMat); stub.position.y = K.deck + 0.4; stub.visible = false; grp.add(stub);
  return { grp, hull, turret, stub, parts };
}
function tankHot(o, K, hot, frame) { for (const [q, m] of o.parts) q.material = hot ? K.hit : m; if (!hot) o.hull.material = K.hullMat[frame]; }
function tankFrame(e) {
  const K = tankKitFor(e.tank); if (!K) return false;
  let o = tanks.get(e.id);
  if (!o || o.key !== e.tank) {
    if (o) playRoot.remove(o.grp);
    const grp = new THREE.Group(), t = tankBuild(K); grp.add(t.grp);
    playRoot.add(grp); o = Object.assign(t, { key: e.tank, grp, tilt: t.grp }); tanks.set(e.id, o);
  }
  /* on the ground: its height and slope under the hull (along its heading and across it) */
  const c = Math.cos(e.hdT), sn = Math.sin(e.hdT), g = (dx, dy) => Math.max(hAt(e.x + dx, e.wy + dy), 0.3);
  const hf = g(c * 9, sn * 9), hb = g(-c * 9, -sn * 9), hr = g(-sn * 7, c * 7), hl = g(sn * 7, -c * 7);
  o.grp.position.set(X3(e.x), (hf + hb + hr + hl) / 4 + K.under, e.wy); o.grp.rotation.y = Math.PI / 2 - e.hdT;
  o.tilt.rotation.set(-Math.atan2(hf - hb, 18) * 0.8, 0, Math.atan2(hr - hl, 14) * 0.8, 'XYZ');
  o.turret.rotation.y = e.hdT - e.ta; o.turret.visible = !e.turDead; o.stub.visible = e.turDead;
  if (curLevel === 1) { land.roll(e, true); land.dust(o, e, 9); }
  if (e.hunt > 0 && o.huntGf !== info.gf) { o.huntGf = info.gf; /* (a hunting tank about to fire: its muzzle glows, brighter and brighter) */
    const a = e.ta, k = 1 - e.hunt / 42; fire.add({ x: X3(e.x) + Math.cos(a) * 15, y: o.grp.position.y + K.deck + 4, z: e.wy + Math.sin(a) * 15, vx: 0, vy: 0.02, vz: 0, life: 7, s0: 4 + k * 6, s1: 2, c: () => [1, 0.35 + 0.4 * k, 0.12, 0.35 + 0.5 * k] }); }
  tankHot(o, K, e.hit > 0, e.moving ? (info.gf >> 3) & 1 : 0);
  return true;
}
function tanksSweep(seen) { for (const [id, o] of tanks) if (!seen.has(id)) { playRoot.remove(o.grp); tanks.delete(id); } }

/* ================= the trains: every car lofted from its own nose-south art (the game's sprites) on an underframe with wheels, in 3D
   Each car's art is its roof or deck; its height, from a profile per car, at a train's proportions (the cars' widths are the art's):
     loco      the steam engine: the coal tender, the cab and its roof, the round boiler with its domes and the tall stack, the cowcatcher;
               big driving wheels (smoke from the stack while it runs)
     locoD     the armoured diesel: its hood bevelled at the edges, its gun boxes raised
     boxcar, ammocar   a van with a curved roof
     flatcar   a low deck with the sandbag ring round its flak gun; the gun (the game's own art, its barrels made round and raised) turns
               to the game's aim (e.ga)
     tankcar   the flatcar carrying the 3D tank (tankBuild), its turret turned as the game turns it
   Turned as the game turns the art (by PI when the train runs up the screen, by e.ang on a curve). White when hit; a gun shot off leaves
   a stub. */
const trainKit = new KitMap('train'), trains = new Map();
const flakPed = new THREE.CylinderGeometry(3.4, 3.8, 1.3, 16).translate(0, 0.65, 0); /* (the flak gun's pedestal) */
const TR = { y0: 2.6, under: new THREE.MeshStandardMaterial({ color: 0x1e1c1c, roughness: 0.7, metalness: 0.5 }) };
function carProfile(key, P) {
  const w = P.w, h = P.h, cx = w / 2, on = (i, j) => pxOn(P, i, j), dark = (i, j) => pxLum(P, i, j) < 45;
  if (key === 'loco') return (i, j, e) => {
    if (j < 12) return i < 2 || i > 13 ? 1.2 : e <= 1 ? 7.6 : 8 + (dark(i, j) ? 0.5 : 0);               /* the tender, coal heaped in it */
    if (j < 21) return i < 1 || i > 14 ? 1.2 : 11;                                                     /* the cab's roof */
    return j >= 39 ? 0.8 : 1.2;   /* the running boards under the boiler (round, built apart: trainKitFor), the cowcatcher */
  };
  if (key === 'locoD') return (i, j, e) => { const gun = i >= 5 && i <= 10 && ((j >= 8 && j < 12) || (j >= 24 && j < 28)); return gun ? 10.5 : e <= 1 ? 7 : e <= 2 ? 8.2 : 8.8; };
  if (key === 'boxcar' || key === 'ammocar') return (i, j, e) => i < 1 || i > w - 2 ? 0 : e <= 1 ? 9.4 : 9.6 + 1.1 * (1 - ((i + 0.5 - cx) / 6) ** 2);
  return (i, j, e) => i < 1 || i > w - 2 ? 0 : e <= 1 ? 1.4 : 1; /* the flatcar: a flat deck, a lip round its edge (the sandbags and the gun are built apart) */
}
function trainKitFor(key) {
  if (trainKit.has(key)) return trainKit.get(key);
  if (key === 'tankcar') { const F = trainKitFor('flatcar'), K = F && Object.assign({}, F, { key, flak: null }); trainKit.set(key, K); return K; } /* (the flatcar, a tank on it) */
  const sp = B.trainSprite(key); if (!sp) { trainKit.set(key, null); return null; }
  const P = artPx(sp), w = sp.w, h = sp.h, y0 = TR.y0;
  const body = loftSprite(sp.c, w, h, carProfile(key, P), { under: 0, sharp: true, rimIn: 2 }); body.geo.translate(0, y0, 0);
  /* the underframe, and the wheels at the art's own axles (the steam engine's big drivers) */
  const parts = [new THREE.BoxGeometry(w - 5, y0 - 1.2, h - 5).translate(0, (y0 + 1.2) / 2, 0)], z = j => j - h / 2, wx = w / 2 - 0.9;
  const axle = (j, r) => { for (const sx of [-wx, wx]) parts.push(new THREE.CylinderGeometry(r, r, 0.8, 12).rotateZ(Math.PI / 2).translate(sx, r, z(j))); };
  if (key === 'loco') { for (const j of [24, 30, 36]) axle(j, 2.6); for (const j of [3, 9]) axle(j, 1.5); }
  else if (key === 'locoD') for (const j of [5, 12, 28, 35]) axle(j, 1.7);
  else for (let j = 5.5; j < h - 3; j += 10) axle(j, 1.5);
  const K = { key, geo: body.geo, mat: new THREE.MeshStandardMaterial({ map: body.tex, roughness: 0.7, metalness: 0.2, envMapIntensity: 0.4 }), under: mergeGeo(parts), deck: y0 + 1, w, h };
  if (key === 'loco') { /* the boiler, its bands, the domes and the stack: round, coloured from the art */
    const col = (i0, j0, i1, j1) => { let r = 0, g = 0, b = 0, n = 0; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (pxOn(P, i, j)) { const q = (j * w + i) * 4; r += P.d[q]; g += P.d[q + 1]; b += P.d[q + 2]; n++; } return new THREE.Color().setRGB(r / n / 255, g / n / 255, b / n / 255, THREE.SRGBColorSpace); };
    const mat = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, metalness: 0.55, envMapIntensity: 0.6 });
    const R = 4.6, cy = y0 + 1.2 + R - 0.4, zz = (a, b) => [z(a), z(b)], [za, zb] = zz(21, 40);
    const iron = [new THREE.CylinderGeometry(R, R, zb - za, 22).rotateX(Math.PI / 2).translate(0, cy, (za + zb) / 2), new THREE.CylinderGeometry(1.1, 1.6, 4.2, 12).translate(0, cy + R + 1.4, z(37.5)), new THREE.CylinderGeometry(1.4, 1.6, 1.6, 12).translate(0, cy + R + 0.2, z(32.5)), new THREE.SphereGeometry(1.4, 12, 6, 0, TAU, 0, Math.PI / 2).translate(0, cy + R + 1, z(32.5))];
    const band = [25, 30, 35].map(j => new THREE.CylinderGeometry(R + 0.15, R + 0.15, 0.7, 22).rotateX(Math.PI / 2).translate(0, cy, z(j + 0.5))).concat([new THREE.CylinderGeometry(R + 0.1, R + 0.1, 0.8, 22).rotateX(Math.PI / 2).translate(0, cy, zb - 0.3)]);
    const gold = [new THREE.CylinderGeometry(1.8, 2, 2, 14).translate(0, cy + R + 0.4, z(27.5)), new THREE.SphereGeometry(1.8, 14, 7, 0, TAU, 0, Math.PI / 2).translate(0, cy + R + 1.4, z(27.5))];
    K.boiler = [[mergeGeo(iron), mat(col(4, 22, 11, 24))], [mergeGeo(band), mat(col(3, 25, 12, 25))], [mergeGeo(gold), mat(col(7, 26, 9, 28))]];
    K.stack = new THREE.Vector3(0, cy + R + 3.8, z(37.5));
  }
  if (key === 'flatcar') { /* the flak position: a ring of sandbags (in the art's sand colour), round the twin gun (built in trainBuild) */
    let r = 0, g = 0, bl = 0, n = 0; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { if (!pxOn(P, i, j)) continue; const q = (j * w + i) * 4, d = P.d; if (d[q] > d[q + 2] + 30 && d[q + 1] > d[q + 2] + 10) { r += d[q]; g += d[q + 1]; bl += d[q + 2]; n++; } }
    const sand = n ? new THREE.Color().setRGB(r / n / 255, g / n / 255, bl / n / 255, THREE.SRGBColorSpace) : new THREE.Color(0xc8b07a), bags = [], RR = 5.2, NB = 10;
    for (let k = 0; k < NB; k++) { /* (one course of chunky, low-poly bags: a parapet that reads as sandbags without counting them) */
      const an = k / NB * TAU, bag = new THREE.CapsuleGeometry(0.85, 2.1, 1, 6).rotateZ(Math.PI / 2).scale(1, 0.85, 1.1);
      bag.rotateY(-an + Math.PI / 2).translate(Math.cos(an) * RR, y0 + 1 + 0.72, Math.sin(an) * RR * 1.12); bags.push(bag);
    }
    K.flak = { bags: mergeGeo(bags), bagMat: new THREE.MeshStandardMaterial({ color: sand, roughness: 0.95, metalness: 0, flatShading: true }) };
  }
  trainKit.set(key, K); return K;
}
/* one car, built from its kit: { grp, gun (the flak gun's yaw group), stub, tank (the tank car's), parts } */
function trainBuild(K) {
  const grp = new THREE.Group(), parts = [], add = (par, g, m) => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; par.add(q); parts.push([q, m]); return q; };
  add(grp, K.geo, K.mat); add(grp, K.under, TR.under);
  if (K.boiler) for (const [g, m] of K.boiler) add(grp, g, m);
  const o = { grp, parts, gun: null, stub: null, tank: null };
  if (K.flak) { /* the twin flak mount (the carrier's: two long barrels behind a curved shield, on a turntable), its barrels along the gun group's +Z */
    add(grp, K.flak.bags, K.flak.bagMat);
    const gun = new THREE.Group(), m = aaMount('heavy'); gun.position.y = K.deck + 1.3; m.grp.scale.setScalar(0.85);
    add(grp, flakPed, TR.under).position.y = K.deck; m.grp.rotation.y = -Math.PI / 2; gun.add(m.grp); grp.add(gun);
    m.grp.traverse(q => { if (q.isMesh) { q.castShadow = q.receiveShadow = true; parts.push([q, q.material]); } });
    o.gun = gun; o.mount = m; o.stub = new THREE.Mesh(stubGeo, stubMat); o.stub.position.y = K.deck + 0.6; o.stub.visible = false; grp.add(o.stub);
  }
  if (K.key === 'tankcar') {
    const TK = tankKitFor('tank'); if (TK) { const t = tankBuild(TK); t.grp.position.y = K.deck + 0.4; t.grp.scale.setScalar(0.8); grp.add(t.grp); /* (a little smaller than on the ground, so its tracks stand on the car's deck: the game's art overhangs it) */ o.tank = t; o.TK = TK; }
  }
  return o;
}
const trainHit = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.8 });
function trainHot(o, K, hot) { for (const [q, m] of o.parts) q.material = hot ? trainHit : m; if (o.tank) tankHot(o.tank, o.TK, hot, 0); }
function trainFrame(e) {
  const K = trainKitFor(e.car); if (!K) return false;
  let o = trains.get(e.id);
  if (!o || o.key !== e.car) { if (o) playRoot.remove(o.grp); o = Object.assign(trainBuild(K), { key: e.car, lastWy: e.wy }); playRoot.add(o.grp); trains.set(e.id, o); }
  const a = (e.up ? Math.PI : 0) + e.ang;
  o.grp.position.set(X3(e.x), Math.max(hAt(e.x, e.wy), 0.3), e.wy); o.grp.rotation.y = -a;
  if (o.gun) { o.gun.rotation.y = Math.PI / 2 - e.ga + a; o.gun.visible = !e.turDead; o.stub.visible = e.turDead; }
  if (o.tank) { o.tank.turret.rotation.y = Math.PI / 2 - e.ta + a; o.tank.turret.visible = !e.turDead; o.tank.stub.visible = e.turDead; }
  trainHot(o, K, e.hit > 0);
  const moved = Math.abs(e.wy - o.lastWy) > 0.05; o.lastWy = e.wy;
  if (K.stack && moved && info.gf % 5 === 0) { const v = K.stack.clone(); o.grp.localToWorld(v); smoke.add({ x: v.x, y: v.y, z: v.z, vx: rnd(-0.1, 0.1), vy: rnd(0.25, 0.4), vz: rnd(-0.1, 0.1), life: rnd(50, 80), s0: 4, s1: 14, c: smokeCol(lvNight), drag: 0.97, air: true }); }
  return true;
}
function trainsSweep(seen) { for (const [id, o] of trains) if (!seen.has(id)) { playRoot.remove(o.grp); trains.delete(id); } }

/* the overlay: shots, bullets, pickups, drawn by the game, at the flying height */
const ov = document.createElement('canvas'); ov.width = W; ov.height = 512;
const ovx = ov.getContext('2d');
const ovTex = new THREE.CanvasTexture(ov); ovTex.colorSpace = THREE.SRGBColorSpace; ovTex.magFilter = THREE.NearestFilter; ovTex.minFilter = THREE.LinearFilter; ovTex.generateMipmaps = false;
const ovMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ovTex, transparent: true, alphaTest: 0.04, depthWrite: false, color: new THREE.Color(1.7, 1.7, 1.7), fog: false }));
ovMesh.renderOrder = 8; ovMesh.frustumCulled = false; scene.add(ovMesh);

/* ================= the boats: the PT boat, the destroyer and the submarine, lofted from their own bow-south art (the game's sprites), in 3D
   The hull is the art lofted to its deck (the freeboard, rising to the bow; the hull's outline a little higher, a bulwark), its bottom
   a mirror of the deck below the waterline; the superstructure is the art's own boxes (the PT boat's cabin, the destroyer's deckhouse and
   bridge, the submarine's conning tower) lofted again on the deck. The destroyer has its oval funnel and a mast, the submarine a periscope.
   The guns are the game's gun art: the mount lofted, the barrels cut out of it and made round (splitGun), each turning as the game aims
   it (e.ta, the destroyer's after gun e.tb). On the water: a wake at bow and stern while moving, the destroyer's funnel smoking; the
   submarine dives and surfaces as the game's does (under: only its periscope above the water). White when hit; a gun shot off leaves a
   stub. Sunk (the game's wreck: its sinking hull and oil), the model tips by the bow or the stern and goes down, an oil slick spreading. */
const boatKit = new KitMap('boat'), boats = new Map();
/* each boat's heights, in the art's pixels: the deck, its rise to the bow, the hull's depth below the water (a mirror of the deck at
   `under`); its superstructure where the game's art paints it ([i, j, w, h, height above the deck]); its guns (where the game puts
   them, from the hull's centre, and which aim each follows); the destroyer's funnel ([i, j, rx, ry, height]) and mast ([i, j, height]),
   the submarine's periscope and how deep it dives */
const BOAT = {
  pt: { deck: 2.1, sheer: 0.7, under: 0.5, boxes: [[3, 10, 6, 8, 2.2]], guns: [[0, 7, 'ta']], gunH: 2.3, barrels: [-1.6, 1.6] },
  destroyer: { deck: 3.4, sheer: 1.8, under: 0.55, boxes: [[9, 32, 10, 16, 2.8], [10, 40, 8, 6, 5.4]], guns: [[0, 22, 'ta'], [0, -24, 'tb']], gunH: 2.8, barrels: [-2.1, 2.1], funnel: [14, 28, 3, 4, 7], mast: [14, 38, 14] },
  sub: null,
};
function boatKitFor(key) {
  if (boatKit.has(key)) return boatKit.get(key);
  if (key === 'sub') { const K = subKit(); boatKit.set(key, K); return K; } /* (a model of its own: sea3d.js) */
  const P0 = BOAT[key], A = B.boatSprites(key); if (!P0 || !A || !A.hull) { boatKit.set(key, null); return null; }
  const s = A.hull, w = s.w, h = s.h, cx = w / 2, cz = h / 2;
  const deckAt = j => { const f = (j + 0.5) / h; return P0.deck + (f > 0.65 ? P0.sheer * ((f - 0.65) / 0.35) ** 2 : 0); }; /* (the bow is +j, south) */
  const mk = tex => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62, metalness: 0.25, envMapIntensity: 0.5 });
  const hull = loftSprite(s.c, w, h, (i, j, e) => deckAt(j) + (e <= 1 ? 0.45 : 0), { under: P0.under, sharp: true, rimIn: 1 });
  /* the superstructure: the art inside its boxes, lofted on the deck (the highest box over a pixel sets its height) */
  const P = artPx(s), boxH = (i, j) => { let y = 0; for (const [bi, bj, bw, bh, by] of P0.boxes) if (i >= bi && i < bi + bw && j >= bj && j < bj + bh) y = Math.max(y, by); return y; };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (!boxH(i, j)) P.x.clearRect(i, j, 1, 1);
  const supDeck = Math.min(...P0.boxes.map(([, bj, , bh]) => deckAt(bj + bh / 2)));
  const sup = loftSprite(P.c, w, h, (i, j) => boxH(i, j), { under: 0, sharp: true, rimIn: 1 });
  sup.geo.translate(0, supDeck - 0.05, 0);
  /* the colour of the hull (the art's mean) for the funnel, the mast and the periscope */
  const HP = artPx(s); let mr = 0, mg = 0, mb = 0, mn = 0; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (pxOn(HP, i, j) && !boxH(i, j)) { const o = (j * w + i) * 4; if (HP.d[o] + HP.d[o + 1] + HP.d[o + 2] < 3 * 70 || Math.abs(HP.d[o] - HP.d[o + 2]) > 30) continue; mr += HP.d[o]; mg += HP.d[o + 1]; mb += HP.d[o + 2]; mn++; }
  const grey = mn ? new THREE.Color().setRGB(mr / mn / 255 * 0.72, mg / mn / 255 * 0.72, mb / mn / 255 * 0.72, THREE.SRGBColorSpace) : new THREE.Color(0x4c5864);
  const fittings = [], caps = [];
  if (P0.funnel) { const [fi, fj, rx, ry, fh] = P0.funnel, y0 = supDeck;
    fittings.push(new THREE.CylinderGeometry(1, 1.06, fh, 18).scale(rx, 1, ry).translate(fi - cx, y0 + fh / 2, fj - cz));
    caps.push(new THREE.CylinderGeometry(1, 1, 1.1, 18).scale(rx * 1.04, 1, ry * 1.04).translate(fi - cx, y0 + fh + 0.5, fj - cz)); }
  if (P0.mast) { const [mi, mj, mh] = P0.mast, y0 = supDeck + boxH(mi, mj);
    fittings.push(new THREE.CylinderGeometry(0.22, 0.34, mh, 6).translate(mi - cx, y0 + mh / 2, mj - cz), new THREE.BoxGeometry(7, 0.3, 0.3).translate(mi - cx, y0 + mh * 0.72, mj - cz)); }
  /* the guns: the mount from the gun's art, its barrels round */
  const gS = splitGun(A.gun), gTH = P0.gunH, gun = loftSprite(gS.c, A.gun.w, A.gun.h, (i, j, e) => gTH * (e <= 1 ? 0.78 : 1), { under: 0, sharp: true, rimIn: 1 });
  gun.geo.computeBoundingBox(); { const q = gun.geo.boundingBox; gun.geo.translate(-(q.min.x + q.max.x) / 2, 0, 0); } /* (the art's mount lies half a pixel off its pivot: centred, so the pair sits in its middle) */
  const g0 = gS.guns[0] || { z0: 2, z1: 9 }, bl = g0.z1 - g0.z0 + 0.5; /* (the barrels where the game draws them: 1 px lines either side of the mount's middle, too thin for splitGun to tell apart) */
  const barrels = P0.barrels.map(x => new THREE.CylinderGeometry(0.84, 1, bl, 12).rotateX(Math.PI / 2).translate(x, gTH * 0.45, g0.z0 - 0.5 + bl / 2));
  const K = { key, len: h, wid: w, hull: hull.geo, hullMat: mk(hull.tex), sup: sup.geo, supMat: mk(sup.tex), grey: new THREE.MeshStandardMaterial({ color: grey, roughness: 0.6, metalness: 0.3 }),
    fit: fittings.length ? mergeGeo(fittings) : null, cap: caps.length ? mergeGeo(caps) : null, gun: gun.geo, gunMat: mk(gun.tex), barrels: barrels.length ? mergeGeo(barrels) : null, nBarrels: barrels.length,
    mounts: P0.guns.map(([gx, gz, aim]) => ({ x: gx, z: gz, y: deckAt(cz + gz) - 0.05, aim })), dive: P0.dive || 0,
    funnelTop: P0.funnel ? new THREE.Vector3(P0.funnel[0] - cx, supDeck + P0.funnel[4] + 1, P0.funnel[1] - cz) : null,
    hit: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.8 }) };
  shipKit(K); boatKit.set(key, K); return K; /* (the hull, the superstructure and the turrets built by hand: models.js) */
}
const capMat = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.9 });
/* one boat, built from its kit: { grp (turned to the heading), body (rolls and sinks), guns: [{ t, stub, aim }], parts: [[mesh, its own material]] } */
function boatBuild(K) {
  const grp = new THREE.Group(), body = new THREE.Group(), parts = [], add = (par, g, m) => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; par.add(q); parts.push([q, m]); return q; };
  grp.add(body); add(body, K.hull, K.hullMat); add(body, K.sup, K.supMat);
  if (K.fit) add(body, K.fit, K.grey); if (K.cap) add(body, K.cap, capMat);
  const scope = K.scope ? add(body, K.scope, K.grey) : null;
  const guns = K.mounts.map(m => { const t = new THREE.Group(); add(t, K.gun, K.gunMat); if (K.barrels) add(t, K.barrels, gunMat); t.position.set(m.x, m.y, m.z); body.add(t);
    const stub = new THREE.Mesh(stubGeo, stubMat); stub.scale.setScalar(0.7); stub.position.set(m.x, m.y + 0.3, m.z); stub.visible = false; body.add(stub); return { t, stub, aim: m.aim }; });
  const unders = parts.map(([q]) => under(q)); /* (what is under the surface shows through it) */
  return { grp, body, guns, parts, scope, unders };
}
function boatHot(o, K, hot) { for (const [q, m] of o.parts) q.material = hot ? K.hit : m; }
function boatFrame(e) {
  const K = boatKitFor(e.boat); if (!K) return false;
  let o = boats.get(e.id);
  if (!o || o.key !== e.boat) { if (o) playRoot.remove(o.grp); o = Object.assign(boatBuild(K), { key: e.boat, lx: e.x, lwy: e.wy, sink: null }); playRoot.add(o.grp); boats.set(e.id, o); }
  const s = e.mother ? 2 : 1, ph = info.gf * 0.045 + e.id; o.gf = info.gf;
  const P = e.boat === 'sub' ? subPose(Object.assign({ first: o.ug === undefined && !o.e }, e), o) : null, vis = P ? (P.hide ? -1 : 1 + P.y / K.dive) : 1;
  o.grp.scale.setScalar(s); o.grp.visible = vis >= 0;
  o.grp.position.set(X3(e.x), (P ? P.y * s : 0) + Math.sin(ph) * 0.12, e.wy);
  o.grp.rotation.set(0, Math.PI / 2 - e.bh, 0); const dh = Math.atan2(Math.sin(e.bh - (o.lh === undefined ? e.bh : o.lh)), Math.cos(e.bh - (o.lh === undefined ? e.bh : o.lh))); o.lh = e.bh; if (!opt.paused || dh) o.heel = lerp(o.heel || 0, clamp(dh * (e.boat === 'pt' ? 12 : 20), -0.26, 0.26), 0.12); /* (it heels in a turn) */
  o.body.rotation.set(Math.sin(ph * 0.7) * 0.012 + (P ? P.pitch : 0), 0, Math.sin(ph) * 0.025 - (o.heel || 0));
  if (P) for (const q of o.unders) q.visible = P.y < -0.2 || P.pitch !== 0;
  if (o.scope) o.scope.position.y = 4.9 * clamp(1 - vis * 1.6, 0, 1);
  if (P && !northOn()) P.D = P.R = -1; if (P && o.fxGf !== info.gf) { o.fxGf = info.gf; subWater(e, o, P, K.len * s, K.wid * s, s); }
  for (const g of o.guns) { g.t.rotation.y = e.bh - (g.aim === 'tb' ? e.tb : e.ta); g.t.visible = !e.turDead; g.stub.visible = !!e.turDead; }
  boatHot(o, K, e.hit > 0);
  o.e = e;
  /* on the water: the wake at bow and stern while it moves (the submarine's only where it breaks the surface), the funnel's smoke */
  const mv = Math.hypot(e.x - o.lx, e.wy - o.lwy) > 0.01 || e.boat === 'sub'; o.lx = e.x; o.lwy = e.wy; if (!opt.paused) o.wk = lerp(o.wk || 0, mv && vis > 0.2 ? 1 : 0, 0.05);
  if (mv && info.gf % 3 === 0 && vis > 0.2 && !northOn()) { const c = Math.cos(e.bh), sn = Math.sin(e.bh), L = K.len * s / 2;
    for (const [k, sp] of [[0.92, 1], [-1.02, 2.2]]) { const a = rnd(-1, 1) * K.wid * s * 0.3; smoke.add({ x: X3(e.x) + c * L * k - sn * a, y: 0.4, z: e.wy + sn * L * k + c * a, vx: -sn * Math.sign(a) * 0.06, vy: 0.01, vz: c * Math.sign(a) * 0.06, life: rnd(30, 50), s0: 2 * sp * s, s1: 6 * sp * s, c: foamCol, drag: 0.97 }); } }
  if (e.boat === 'sub' && vis <= 0.02 && vis >= 0 && info.gf % 5 === 0) smoke.add({ x: X3(e.x) + Math.cos(e.bh) * 2, y: 0.4, z: e.wy + Math.sin(e.bh) * 2, vx: 0, vy: 0.01, vz: 0, life: 40, s0: 1.2, s1: 3.5, c: foamCol, drag: 0.97 });
  if (K.funnelTop && info.gf % 5 === 0) { const v = K.funnelTop.clone(); o.body.localToWorld(v); smoke.add({ x: v.x, y: v.y, z: v.z, vx: rnd(-0.05, 0.05), vy: rnd(0.2, 0.3), vz: rnd(-0.05, 0.05) - 0.08, life: rnd(60, 90), s0: 2.5, s1: 10, c: smokeCol(lvNight), drag: 0.98, air: true }); }
  return true;
}
/* the water round a diving or surfacing submarine: the vents blow along its sides as it goes down, the sea closes over deck and tower; coming up, bubbles
   first, then the bow throws up spray and the water runs off the deck */
function subWater(e, o, P, L, wd, s) {
  const x = X3(e.x), z = e.wy, a = e.bh, c = Math.cos(a), n = Math.sin(a), at = (l, w) => [x + c * l - n * w, z + n * l + c * w], gf = info.gf;
  if (P.D >= 0 && P.D < 100) {
    if (P.D < 34 && gf % 2 === 0) for (const sd of [-1, 1]) { const [px, pz] = at(rnd(-0.32, 0.32) * L, sd * wd * 0.36); wreck3.jet(px, pz, 2, 0.75 * s, 0.4); }
    if (P.D < 72 && gf % 2 === 0) wreck3.boil(x, z, wd * 0.5, L * 0.46 * (1 - P.D / 110), a, 3, 0.9 * s);
    if (P.D === 52) { sea.rings.unshift({ x, z, gf }); if (sea.rings.length > RINGS) sea.rings.length = RINGS; wreck3.boil(x, z, wd * 0.6, L * 0.2, a, 12, 1.3 * s); }
  } else if (P.R >= 0) {
    if (P.R < 62 && gf % 3 === 0) wreck3.boil(x, z, wd * 0.35, L * 0.3, a, 1, 0.6 * s);
    if (P.R === 58) { const [px, pz] = at(L * 0.4, 0); sea.rings.unshift({ x, z, gf }); if (sea.rings.length > RINGS) sea.rings.length = RINGS; wreck3.jet(px, pz, 24, 1.25 * s, 2.4 * s); }
    if (P.R > 58 && gf % 2 === 0) wreck3.boil(x, z, wd * 0.62, L * 0.48, a, 3, s);
    if (P.R > 72 && gf % 2 === 0) for (const sd of [-1, 1]) { const [px, pz] = at(rnd(-0.45, 0.45) * L, sd * wd * 0.42); wreck3.jet(px, pz, 1, 0.35, 0.3); }
  }
}
/* a boat sunk (the game's wreck): it burns, fills and goes down as sea3d.js has it: a destroyer breaks in two, the others go by one end; debris and a film of oil stay */
const wreck3 = createWrecks({ root: playRoot, fire, smoke, fireCol, rnd, isNight: () => lvNight,
  ring: (x, z) => { sea.rings.unshift({ x, z, gf: info.gf }); if (sea.rings.length > RINGS) sea.rings.length = RINGS; },
  blast: (x, z, size) => explodeAt(x + W / 2, z, 4, size, true),
  oil: (x, z, r) => { const m = new THREE.Mesh(decalGeo, oilMat); m.position.set(x, 0.12, z); m.rotation.y = rnd(0, TAU); m.scale.setScalar(2); m.renderOrder = 3; playRoot.add(m); wrecks.push({ x, y: 0.1, wy: z, t: 0, m, gf: info.gf, oil: true, r }); } });
function boatSink(id) { const o = boats.get(id); if (!o || o.sink) return; boatHot(o, boatKitFor(o.key), false); wreck3.add(o, boatKitFor(o.key), info.gf); }
function boatsSweep(seen) {
  for (const [id, o] of boats) {
    if (seen.has(id)) continue;
    if (!o.sink || wreck3.step(o, boatKitFor(o.key), info.gf)) { playRoot.remove(o.grp); boats.delete(id); }
  }
  wreck3.debris(info.gf); underTime(info.gf, lvNight);
}

/* ================= the ground defences: the flak guns, the bunker, the AA fort, the armoured cupola, the SAM site, the searchlight, the
   radar, the artillery piece and the pop-up turret, lofted from their own art (the game's live sprites, the Enigma Run's where it has them)
   The base is its art lofted by what each pixel shows: sandbags stand up, crates and kit half as high, the pit's floor and the dark gun
   rings stay low; concrete stands as a block (the AA fort as the 14 px tower the game extrudes it as). The gun is its own art: the mount
   lofted, the barrels cut out (splitGun) and made round, raised to the sky on the AA guns, near level on the cannon; it turns as the game
   aims it (e.ga; the fort's four e.gas), recoils (e.rc), and leaves a stub when shot off. The radar's antenna turns (e.rot); the
   searchlight's lamp turns to its beam (e.ba), a cone of light at night; the artillery piece's long barrel is drawn as the game draws it;
   the pop-up turret rises out of its hatch as its doors slide open (e.st). White when hit. */
const defKit = new KitMap('def'), defs = new Map();
/* each kind's heights, in the art's pixels: the base (`pit`: sandbags by brightness; `block`: a slab of this height; `tower`); where the
   guns stand ([x, z] from the middle) and how high; the gun's mount height (th), its barrels' elevation, their length beyond the art */
const DEF = {
  flak: { base: 'pit', guns: [[0, 0]], gy: 0.4, th: 3, elev: 0.75 },
  flak2: { base: 'pit', guns: [[0, 0]], gy: 0.4, th: 3, elev: 0.75 },
  flak4: { base: 'pit', guns: [[0, 0]], gy: 0.4, th: 3, elev: 0.75 },
  flakZ: { base: 'pit', guns: [[0, 0]], gy: 0.4, th: 3, elev: 0.7 },
  bunker: { base: 'block', bh: 6, guns: [[0, 0]], gy: 6, th: 3.4, elev: 0.06 },
  aatower: { base: 'tower', bh: 14, guns: [[-12, -12], [12, -12], [-12, 12], [12, 12]], gy: 12.9, th: 3.6, dome: true, elev: 0.6 }, /* (its turrets domed like the cupola's: owner, "a rounded turret hull") */
  fortgun: { base: 'block', bh: 5, guns: [[0, 0]], gy: 5, th: 6, dome: true, big: true, elev: 0.05 },
  sam: { base: 'pad', bh: 1.3, guns: [[0, 0]], gy: 1.3, th: 2.2, elev: 0.3, rack: true },
  search: { base: 'block', bh: 2.2 },
  radar: { base: 'block', bh: 4.5 },
  arty: { base: 'pit', guns: [], gy: 0.4 },
  popup: { base: null },
};
const defAt = (P, i, j) => { const o = (j * P.w + i) * 4; return [P.d[o], P.d[o + 1], P.d[o + 2]]; };
function defKitFor(key) {
  if (defKit.has(key)) return defKit.get(key);
  const D = DEF[key], A = B.defSprites(key); if (!D || !A) { defKit.set(key, null); return null; }
  const mk = tex => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78, metalness: 0.12, envMapIntensity: 0.4 });
  const opts = { under: 0, sharp: true, rimIn: 1 }, K = { key, D, hit: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.8 }) };
  if (A.base) {
    const s = A.base, P = artPx(s), cx = s.w / 2, cy = s.h / 2;
    const hgt = (i, j, e) => {
      const [r, g, b] = defAt(P, i, j), lum = 0.3 * r + 0.59 * g + 0.11 * b, sand = r > g && g > b && r - b > 28 && lum > 95, rr = Math.hypot(i + 0.5 - cx, j + 0.5 - cy);
      if (D.base === 'pit') return sand ? (e <= 1 ? 2.4 : 3.3) : lum > 60 && rr > s.w * 0.3 ? 1.7 : 0.35; /* (sandbags; crates and kit at the rim; the pit's floor) */
      if (D.base === 'pad') return lum < 45 ? D.bh * 0.6 : D.bh + (rr > s.w * 0.34 && lum > 70 && !sand ? 1.4 : 0);
      if (D.base === 'tower') { const ax = Math.abs(i + 0.5 - cx), az = Math.abs(j + 0.5 - cy); if (ax < 6 && az < 6) return D.bh + 2.4; if (Math.hypot(ax - 12, az - 12) < 4.6 && lum < 80) return D.bh - 1.2; return sand ? D.bh + 1.2 : D.bh * (e <= 1 ? 0.97 : 1); }
      return D.bh * (e <= 1 ? 0.88 : 1);
    };
    if (D.base === 'tower') { /* the AA fort: its deck a slab (the art on top) on a concrete block, its sides painted as concrete (fortWall) */
      const slab = 1.6, lift = D.bh - slab, L = loftSprite(s.c, s.w, s.h, (i, j, e) => Math.max(0.3, hgt(i, j, e) - lift), opts); L.geo.translate(0, lift, 0);
      K.base = L.geo; K.baseMat = mk(L.tex); K.bw = s.w;
      let mr = 0, mg = 0, mb = 0, mn = 0; for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) if (pxOn(P, i, j)) { const [r, g, b] = defAt(P, i, j); if (Math.abs(r - b) > 25 || r + g + b < 150) continue; mr += r; mg += g; mb += b; mn++; }
      const deck = mn ? [mr / mn, mg / mn, mb / mn] : [120, 124, 130], grey = deck.map((v, k) => v * 0.35 + [158, 154, 144][k] * 0.65); /* (the deck's grey, warmed toward a concrete's) */
      K.walls = new THREE.BoxGeometry(s.w - 0.1, lift + 0.05, s.h - 0.1).translate(0, lift / 2, 0); K.wallMat = fortWall(grey, s.w, Math.round(lift));
    } else { const L = loftSprite(s.c, s.w, s.h, hgt, opts); K.base = L.geo; K.baseMat = mk(L.tex); K.bw = s.w; }
  }
  if (D.rack && A.gun) { /* the launcher's missiles: each white column of the art a round missile with its red nose, the rest of the rack lofted */
    const mk2 = s2 => { const P = artPx(s2), lit = (i, j) => pxOn(P, i, j) && pxLum(P, i, j) > 120;
      /* the missiles' columns: the runs of light pixels on the lowest row that has two or more of them (just above the noses), each run one missile */
      let jr = -1, runs = [];
      for (let j = P.h - 1; j >= 0 && jr < 0; j--) { const rr = []; for (let i = 0; i < P.w;) { if (!lit(i, j)) { i++; continue; } const a = i; while (i < P.w && lit(i, j)) i++; if (i - a >= 2) rr.push({ i0: a, i1: i - 1 }); } if (rr.length >= 2) { jr = j; runs = rr; } }
      /* up the rack while the dark gap between two missiles holds (the frame's bands across it, up to 3 rows, allowed) */
      let top = jr; if (runs.length >= 2) { const sep = runs[0].i1 + 1; let lt = 0; for (let j = jr; j >= 0; j--) { if (pxOn(P, sep, j) && pxLum(P, sep, j) >= 60) { if (++lt > 3) break; } else { lt = 0; top = j; } } }
      const parts = [], noses = [];
      for (const r of runs) { const c = (r.i0 + r.i1) >> 1; let bot = jr; while (bot + 1 < P.h && pxOn(P, c, bot + 1)) bot++;
        const rr = (r.i1 - r.i0 + 1) / 2 * 0.9, x = (r.i0 + r.i1 + 1) / 2 - P.w / 2, z0 = top - P.h / 2, z1 = bot + 1 - P.h / 2, zn = Math.max(z0 + 2, z1 - 3);
        parts.push(new THREE.CylinderGeometry(rr, rr, zn - z0, 10).rotateX(Math.PI / 2).translate(x, 0, (z0 + zn) / 2)); noses.push(new THREE.ConeGeometry(rr, z1 - zn, 10).rotateX(Math.PI / 2).translate(x, 0, (zn + z1) / 2));
        for (let j = top; j <= bot; j++) P.x.clearRect(r.i0, j, r.i1 - r.i0 + 1, 1); }
      for (let j = top; j < P.h; j++) for (let i = 0; i < P.w; i++) if (j > jr) P.x.clearRect(i, j, 1, 1); /* (the noses' pixels and the gaps between them) */
      const L = loftSprite(P.c, s2.w, s2.h, (i, j, e) => D.th * (e <= 1 ? 0.8 : 1), opts);
      const rm = mk(L.tex); rm.color.setScalar(0.7); /* (the rack's white art toned down: lit by the sun it would bloom) */
      return { rack: L.geo, mat: rm, mis: parts.length ? mergeGeo(parts) : null, nose: noses.length ? mergeGeo(noses) : null, z0: top - P.h / 2 }; };
    K.racks = [mk2(A.gun), A.gun2 ? mk2(A.gun2) : null];
  } else if (A.gun && key !== 'radar') {
    const gs = splitGun(A.gun), TH = D.th;
    let guns = gs.guns; if (!guns.length) guns = [{ x: 0, z0: 2, z1: 12, r: 0.7 }];
    { /* the barrels below the mount: from the muzzle up, every row with no light pixel in it (the barrels are drawn dark, the mount lit).
         They are cut out of the art (or they would lie flat in the lofted mount, under the round ones), and as one dark block they show
         apart only at their muzzles: two or more tips on the last row are that many barrels */
      const P = artPx(A.gun), lit = j => { for (let i = 0; i < P.w; i++) if (pxOn(P, i, j) && pxLum(P, i, j) > 120) return true; return false; }, any = j => { for (let i = 0; i < P.w; i++) if (pxOn(P, i, j)) return true; return false; };
      let jm = P.h - 1; while (jm > 0 && !any(jm)) jm--;
      let jt = jm; while (jt > 0 && any(jt - 1) && !lit(jt - 1)) jt--;
      const tips = []; for (let i = 0; i < P.w;) { if (!pxOn(P, i, jm)) { i++; continue; } const a0 = i; while (i < P.w && pxOn(P, i, jm)) i++; tips.push((a0 + i) / 2 - P.w / 2); }
      if (jm - jt >= 4) {
        const z0 = jt - P.h / 2, z1 = jm + 1 - P.h / 2, gx = gs.c.getContext('2d'); gx.clearRect(0, jt, P.w, P.h - jt);
        guns = tips.length >= 2 ? tips.map(x => ({ x, z0, z1, r: tips.length > 2 ? 0.5 : 0.6 })) : guns.map(q => Object.assign({}, q, { z0, z1 }));
      } else if (tips.length >= 2 && tips.length > guns.length) { const z0 = Math.min(...guns.map(q => q.z0)), z1 = Math.max(...guns.map(q => q.z1)); guns = tips.map(x => ({ x, z0, z1, r: tips.length > 2 ? 0.5 : 0.6 })); }
    }
    const g = loftSprite(gs.c, A.gun.w, A.gun.h, (i, j, e) => D.dome ? TH * Math.sqrt(Math.min(1, (e + 0.3) / 4)) : TH * (e <= 1 ? 0.8 : 1), opts);
    K.gun = g.geo; K.gunMat = mk(g.tex);
    /* the barrels, from their breech (z0, the pivot they are raised about) */
    const z0 = Math.min(...guns.map(q => q.z0)), parts = [];
    for (const q of guns) { const len = q.z1 - q.z0 + 1.2, r = Math.min(q.r, D.big ? 2.2 : 0.9); parts.push(new THREE.CylinderGeometry(r, r * 1.15, len, 8).rotateX(Math.PI / 2).translate(q.x, 0, q.z0 - z0 - 1.2 + len / 2)); }
    K.barrels = mergeGeo(parts); K.bz0 = z0; K.by = TH * (D.dome && !D.big ? 0.4 : 0.55);
    if (A.gun2) { const g2 = splitGun(A.gun2), l2 = loftSprite(g2.c, A.gun2.w, A.gun2.h, (i, j, e) => TH * (e <= 1 ? 0.8 : 1), opts); K.gun2 = l2.geo; K.gun2Mat = mk(l2.tex); }
  }
  if (key === 'radar' && A.gun) { /* the antenna: a frame as wide as the art's bar, standing up, facing its way */
    const P = artPx(A.gun); let l = P.w, r = -1; for (let j = 0; j < P.h; j++) for (let i = 0; i < P.w; i++) if (pxOn(P, i, j)) { l = Math.min(l, i); r = Math.max(r, i); }
    const bw = r - l + 1; K.ant = mergeGeo([new THREE.BoxGeometry(bw, 6, 0.8).translate(0, 4, 0), new THREE.BoxGeometry(bw * 0.9, 0.5, 2.4).translate(0, 1.2, -0.8), new THREE.CylinderGeometry(0.6, 0.8, 2, 6).translate(0, 0.6, -1)]);
    K.mast = new THREE.CylinderGeometry(0.9, 1.2, 4, 8).translate(0, D.bh + 2, 0);
  }
  if (key === 'search') { /* the lamp: a drum on a yoke, its lens at the front (+Z), the beam a cone of light from it */
    K.lamp = mergeGeo([new THREE.CylinderGeometry(2.4, 2.7, 3.6, 14).rotateX(Math.PI / 2), new THREE.BoxGeometry(0.7, 2.6, 1.2).translate(-3, -1.1, 0), new THREE.BoxGeometry(0.7, 2.6, 1.2).translate(3, -1.1, 0)]);
    K.lens = new THREE.CircleGeometry(2.1, 16).translate(0, 0, 1.85);
  }
  if (key === 'arty') { /* the gun as the game draws it: a 3 px barrel 14 px long from 2 px below the middle, behind a shield */
    K.artyGun = mergeGeo([new THREE.CylinderGeometry(1.05, 1.3, 15, 10).rotateX(Math.PI / 2).translate(0, 0, 6.5), new THREE.CylinderGeometry(1.5, 1.5, 1.6, 10).rotateX(Math.PI / 2).translate(0, 0, 14)]);
    K.shield = new THREE.BoxGeometry(8, 3.4, 0.6).translate(0, 0.6, 1.6);
  }
  if (key === 'popup') { /* the hatch: a dark ring with its hazard marks, two doors that slide apart, a round turret that rises with its twin barrels */
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#141416'; x.beginPath(); x.arc(32, 32, 32, 0, TAU); x.fill();
    for (let a = 0; a < 12; a++) { x.strokeStyle = a % 2 ? '#e8c040' : '#1a1a1e'; x.lineWidth = 6; x.beginPath(); x.arc(32, 32, 28, a * TAU / 12, (a + 1) * TAU / 12); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    K.ringMat = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    K.ring = new THREE.CircleGeometry(8.5, 28).rotateX(-Math.PI / 2);
    K.door = new THREE.BoxGeometry(6, 0.7, 10); K.doorMat = new THREE.MeshStandardMaterial({ color: 0x4a4e56, roughness: 0.6, metalness: 0.4 });
    K.pop = mergeGeo([new THREE.CylinderGeometry(5.6, 6, 4, 18).translate(0, 2, 0), new THREE.SphereGeometry(5.6, 18, 8, 0, TAU, 0, Math.PI / 2).scale(1, 0.45, 1).translate(0, 4, 0)]);
    K.popMat = new THREE.MeshStandardMaterial({ color: 0x5a616c, roughness: 0.55, metalness: 0.45 });
    K.popGun = mergeGeo([-1.4, 1.4].map(px => new THREE.CylinderGeometry(0.6, 0.7, 10, 8).rotateX(Math.PI / 2).translate(px, 0, 5)));
  }
  defKit.set(key, K); return K;
}
const misMat = new THREE.MeshStandardMaterial({ color: 0xa8a498, roughness: 0.5, metalness: 0.1 }), noseMat = new THREE.MeshStandardMaterial({ color: 0xc83a2a, roughness: 0.5 });
/* the AA fort's sides: weathered concrete, one texel a pixel as the game's art, in the deck's grey warmed toward a concrete's: stains
   running down from the parapet, a damp plinth, two observation slits, the hazard stripe kept as a band along the top */
function fortWall(grey, w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); let rs2 = 7;
  const r = () => { rs2 = (rs2 * 16807) % 2147483647; return rs2 / 2147483647; }, px = (i, j, k, a = 1) => { x.fillStyle = `rgba(${grey.map(v => Math.round(Math.max(0, Math.min(255, v * k)))).join(',')},${a})`; x.fillRect(i, j, 1, 1); };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { /* the concrete: its grey, speckled, a little lighter at the top (the light falls from above) */
    px(i, j, 0.72 + r() * 0.14 + (1 - j / h) * 0.06);
  }
  for (let i = 0; i < w; i++) { px(i, h - 1, 0.5); px(i, h - 2, 0.58); if (r() < 0.5) px(i, h - 3, 0.62); }
  for (let n = 0; n < 10; n++) { const i = Math.floor(r() * w), L = 2 + Math.floor(r() * h * 0.7); for (let j = 1; j < L; j++) px(i, j, 0.6, 0.55 * (1 - j / L)); }
  for (let i = 0; i < w; i++) { x.fillStyle = ((i >> 1) & 1) ? '#c8a41c' : '#1a1a1e'; x.fillRect(i, 0, 1, 1); }
  for (const sx of [Math.round(w * 0.22), Math.round(w * 0.62)]) { x.fillStyle = '#0c0c0e'; x.fillRect(sx, Math.round(h * 0.35), Math.round(w * 0.16), 2); px(sx, Math.round(h * 0.35) - 1, 0.6); x.fillStyle = 'rgba(255,255,255,0.12)'; x.fillRect(sx, Math.round(h * 0.35) + 2, Math.round(w * 0.16), 1); }
  const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.92, metalness: 0.02 });
}
const lensMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.55, 1.3) }), lensOff = new THREE.MeshStandardMaterial({ color: 0xb8c4cc, roughness: 0.15, metalness: 0.6 });
const beamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.26, 0.26, 0.21), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
/* the beam: a cone, its tip at the origin, opening along +Z (one unit long, one wide at the end) */
const beamGeo = (() => { const g = new THREE.ConeGeometry(1, 1, 24, 8, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2), p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = Math.pow(1 - p.getZ(i), 1.6); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k; } /* (bright at the lamp, fading to nothing at the beam's reach: added onto the night, black adds nothing) */
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; })();
/* one defence, built from its kit: { grp, guns: [{ t (turns), p (raised), stub }], parts: [[mesh, its own material]], ... } */
function defBuild(K) {
  const grp = new THREE.Group(), parts = [], o = { grp, guns: [], parts }, add = (par, g, m) => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; par.add(q); parts.push([q, m]); return q; };
  const D = K.D;
  if (K.base) add(grp, K.base, K.baseMat);
  if (K.walls) add(grp, K.walls, K.wallMat);
  if (K.gun) for (const [gx, gz] of D.guns) {
    const t = new THREE.Group(), p = new THREE.Group(); t.position.set(gx, D.gy, gz); grp.add(t);
    const body = add(t, K.gun, K.gunMat); if (K.gun2) { o.full = body; o.empty = add(t, K.gun2, K.gun2Mat); o.empty.visible = false; }
    p.position.set(0, K.by, K.bz0); p.rotation.x = -D.elev; t.add(p); add(p, K.barrels, gunMat);
    const stub = new THREE.Mesh(stubGeo, stubMat); stub.scale.setScalar(D.big ? 1.6 : 0.9); stub.position.set(gx, D.gy + 0.3, gz); stub.visible = false; grp.add(stub);
    o.guns.push({ t, p, stub });
  }
  if (K.racks) { const t = new THREE.Group(); t.position.set(0, D.gy, 0); grp.add(t);
    const rk = K.racks.map(R => { if (!R) return null; const g = new THREE.Group(); t.add(g); add(g, R.rack, R.mat); const p = new THREE.Group(); p.position.set(0, D.th + 1.1, R.z0); p.rotation.x = -D.elev; g.add(p);
      if (R.mis) { const m = add(p, R.mis, misMat); m.position.z = -R.z0; } if (R.nose) { const m = add(p, R.nose, noseMat); m.position.z = -R.z0; } return g; });
    o.full = rk[0]; o.empty = rk[1]; if (o.empty) o.empty.visible = false;
    const stub = new THREE.Mesh(stubGeo, stubMat); stub.position.set(0, D.gy + 0.3, 0); stub.visible = false; grp.add(stub); o.guns.push({ t, p: null, stub }); }
  if (K.ant) { add(grp, K.mast, gunMat); const a = new THREE.Group(); a.position.y = D.bh + 4; grp.add(a); add(a, K.ant, gunMat); o.ant = a; }
  if (K.lamp) { const l = new THREE.Group(); l.position.y = D.bh + 2.8; grp.add(l); add(l, K.lamp, gunMat); o.lens = new THREE.Mesh(K.lens, lensOff); l.add(o.lens); o.lamp = l;
    o.beam = new THREE.Mesh(beamGeo, beamMat); o.beam.renderOrder = 6; o.beam.visible = false; o.beam.position.z = 1.9; l.add(o.beam); }
  if (K.artyGun) { const t = new THREE.Group(); t.position.set(0, 2.6, 2); grp.add(t); const p = new THREE.Group(); p.rotation.x = -0.2; t.add(p); add(p, K.artyGun, gunMat); add(t, K.shield, K.baseMat || gunMat);
    const stub = new THREE.Mesh(stubGeo, stubMat); stub.position.set(0, 1, 2); stub.visible = false; grp.add(stub); o.guns.push({ t, p, stub }); }
  if (K.pop) { const ring = new THREE.Mesh(K.ring, K.ringMat); ring.position.y = 0.25; ring.renderOrder = 3; grp.add(ring);
    o.doors = [-1, 1].map(sd => { const d = add(grp, K.door, K.doorMat); d.position.set(sd * 3.2, 0.4, 0); d.userData.sd = sd; return d; });
    const t = new THREE.Group(); grp.add(t); add(t, K.pop, K.popMat); const p = new THREE.Group(); p.position.y = 3.2; t.add(p); add(p, K.popGun, gunMat); o.pop = t; o.popGun = p; }
  return o;
}
function defHot(o, K, hot) { for (const [q, m] of o.parts) q.material = hot ? K.hit : m; }
function defFrame(e) {
  const K = defKitFor(e.def); if (!K) return false;
  let o = defs.get(e.id);
  if (!o || o.key !== e.def) { if (o) playRoot.remove(o.grp); o = Object.assign(defBuild(K), { key: e.def }); playRoot.add(o.grp); defs.set(e.id, o); }
  const D = K.D, r = (K.bw || 16) * 0.38, g = (dx, dy) => Math.max(hAt(e.x + dx, e.wy + dy), 0.3);
  o.grp.position.set(X3(e.x), (g(0, 0) * 2 + g(r, r) + g(-r, r) + g(r, -r) + g(-r, -r)) / 6 - 0.2, e.wy);
  /* the guns: turned to the game's aim (a south-pointing model turned by PI/2 - a), back by the recoil */
  o.guns.forEach((q, i) => {
    const a = e.def === 'aatower' && e.gas ? (e.gas[i] === undefined ? Math.PI / 2 : e.gas[i]) : e.ga, rc = Array.isArray(e.rc) ? e.rc[i] || 0 : e.rc || 0;
    q.t.rotation.y = Math.PI / 2 - a; q.t.visible = !e.turDead; q.stub.visible = e.turDead;
    const back = rc * (e.def === 'fortgun' ? 0.4 : 0.35), x0 = e.def === 'arty' ? 0 : D.guns[i][0], z0 = e.def === 'arty' ? 2 : D.guns[i][1];
    q.t.position.x = x0 - Math.cos(a) * back; q.t.position.z = z0 - Math.sin(a) * back;
  });
  if (o.empty) { o.empty.visible = e.empty; o.full.visible = !e.empty; }
  if (o.ant) o.ant.rotation.y = Math.PI / 2 - e.rot;
  if (o.lamp) { o.lamp.rotation.set(0, 0, 0); o.lamp.rotation.order = 'YXZ'; o.lamp.rotation.y = Math.PI / 2 - e.ba; o.lamp.rotation.x = -0.24; /* (raised to meet the planes' height, 36 px, at the beam's 150 px reach) */
    const lit = lvNight && !e.off; o.lens.material = lit ? lensMat : lensOff; o.beam.visible = lit;
    if (lit) { const len = 150 / Math.cos(0.24); o.beam.scale.set(len * Math.tan(0.2), len * Math.tan(0.2), len); } }
  if (o.pop) { /* the doors slide 6 px apart as it rises (18 frames), the turret comes up from under them; the barrels show once it is well up */
    const f = e.st === 'rise' ? 1 - e.stT / 18 : e.st === 'sink' ? e.stT / 18 : e.st === 'up' ? 1 : 0;
    for (const d of o.doors) d.position.x = d.userData.sd * (3.2 + f * 6);
    o.pop.position.y = lerp(-7.5, -1.2, f); o.pop.visible = f > 0; o.popGun.visible = f > 0.6; o.pop.rotation.y = Math.PI / 2 - e.ga; o.popGun.rotation.x = -0.15;
    o.popGun.scale.set(1, 1, Math.max(0.1, f)); }
  defHot(o, K, e.hit > 0);
  return true;
}
function defsSweep(seen) { for (const [id, o] of defs) if (!seen.has(id)) { playRoot.remove(o.grp); defs.delete(id); } }

/* ================= the road vehicles: the truck, the armoured car, the motorcycle and sidecar, the staff car and the fuel truck, lofted
   from their own nose-south art (the game's sprites, the Enigma Run's own) at their real proportions, in 3D
   Each is cut along its length into what it is: the truck's canvas-covered load bed (an arched tarp), its cab and bonnet; the fuel
   truck's tank; the armoured car's sloped hull, its turret and gun; the staff car's open body, its seats low, its windscreen up. The art's
   wheels (the dark bulges past the body's sides) are cut out of it and made round wheels on axles under a dark chassis, the body riding
   above them; the motorcycle is lofted whole, rider and sidecar standing up. They follow e.hd and the ground's slope, bounce a little when
   moving, and go white when hit. Sizes in the art's own pixels, as everything else. */
const rvKit = new KitMap('rv'), rvs = new Map();
const tyreMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.92 }), hubMat = new THREE.MeshStandardMaterial({ color: 0x5a5c58, roughness: 0.6, metalness: 0.4 });
/* per type: the parts along its length (t from the back, 0, to the nose, 1: [t0, t1, height, arch]), the wheels' share of the length */
const RV = {
  truck: { secs: [[0, 0.6, 9.4, 0.22], [0.6, 0.79, 7.6, 0.08], [0.79, 0.83, 6.2, 0], [0.83, 1, 4.6, 0.12]], clear: 2.2 },
  ftruck: { secs: [[0, 0.61, 8.2, 0.4], [0.61, 0.79, 7.6, 0.08], [0.79, 0.83, 6.2, 0], [0.83, 1, 4.6, 0.12]], clear: 2.2 },
  acar: { secs: [[0, 0.1, 4.6, 0.1], [0.1, 0.78, 5.6, 0.1], [0.78, 1, 5.6, 0.1]], glacis: [0.78, 3.4], tur: [0.12, 0.42, 8.8], gun: [0.42, 0.92], clear: 1.8 },
  staff: { secs: [[0, 1, 4.2, 0]], open: true, smooth: true, clear: 1.6 },
  moto: { whole: true, smooth: true, clear: 0 },
};
function rvKitFor(key) {
  if (rvKit.has(key)) return rvKit.get(key);
  if (key === 'truck') { const K = truckKit(); rvKit.set(key, K); return K; } /* (built by hand: models.js) */
  const R = RV[key], s = B.rvSprite(key); if (!R || !s) { rvKit.set(key, null); return null; }
  const P = artPx(s); let top = P.h, bot = -1;
  const rows = []; for (let j = 0; j < P.h; j++) { let l = -1, r = -1; for (let i = 0; i < P.w; i++) if (pxOn(P, i, j)) { if (l < 0) l = i; r = i; } rows.push({ l, r, n: l < 0 ? 0 : r - l + 1 }); if (l >= 0) { top = Math.min(top, j); bot = Math.max(bot, j); } }
  const L = bot - top + 1, cz = P.h / 2, cx = P.w / 2, tOf = j => (j + 0.5 - top) / L, K = { key, R, L, hit: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.8 }) };
  const mk = tex => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, metalness: 0.1, envMapIntensity: 0.4 });
  /* the body's own width: the narrowest of the full rows; rows wider than it carry the wheels, cut out of the art */
  const full = rows.filter(q => q.n > 0).map(q => q.n).sort((a, b) => a - b), bw = full[Math.floor(full.length * 0.3)] || P.w;
  const wheels = [];
  if (!R.whole) {
    let runs = [], cur = null;
    for (let j = top; j <= bot; j++) { const wide = rows[j].n > bw + 1; if (wide && !cur) cur = { a: j, b: j, l: rows[j].l, r: rows[j].r }; else if (wide) { cur.b = j; cur.l = Math.min(cur.l, rows[j].l); cur.r = Math.max(cur.r, rows[j].r); } else if (cur) { runs.push(cur); cur = null; } }
    if (cur) runs.push(cur);
    runs = runs.filter(q => q.b - q.a >= 1);
    const mid = rows.slice(top, bot + 1).filter(q => q.n === bw)[0] || rows[top + (L >> 1)], bl = mid.l, br = mid.r;
    for (const q of runs) { /* (the bulges past the body's sides go; the wheel is set where they were) */
      for (let j = q.a; j <= q.b; j++) { P.x.clearRect(0, j, bl, 1); P.x.clearRect(br + 1, j, P.w - br - 1, 1); }
      wheels.push({ z: (q.a + q.b + 1) / 2 - cz, r: Math.min((q.b - q.a + 1) / 2 + 0.3, L * 0.1), xl: bl - cx, xr: br + 1 - cx });
    }
    if (!wheels.length) for (const t of [0.2, 0.8]) wheels.push({ z: top + t * L - cz, r: L * 0.08, xl: bl - cx, xr: br + 1 - cx });
    K.bl = bl - cx; K.br = br + 1 - cx;
  }
  const W2 = (K.br - K.bl) / 2 || P.w / 4, xm = ((K.br || 0) + (K.bl || 0)) / 2;
  let height;
  if (R.whole) { /* the motorcycle: its wheels and frame low, the rider and the sidecar's body up */
    height = (i, j, e) => { const l = pxLum(P, i, j); return l < 40 ? 2.6 : l > 120 ? 5.4 : 3.8; };
  } else height = (i, j, e) => {
    const t = tOf(j), sec = R.secs.find(q => t >= q[0] && t < q[1]) || R.secs[R.secs.length - 1], u = clamp((i + 0.5 - cx - xm) / W2, -1, 1);
    let h = sec[2] * (1 - sec[3] * u * u); if (R.glacis && t > R.glacis[0]) h = lerp(h, R.glacis[1], (t - R.glacis[0]) / (1 - R.glacis[0])); if (e <= 1) h *= 0.92;
    if (R.open) { const l = pxLum(P, i, j), [r0, g0, b0] = defAt(P, i, j); if (b0 > r0 + 40 && b0 > 150) h = 6.2; else if (e > 1) h = 2.6; }
    if (R.tur && t >= R.tur[0] && t < R.tur[1] && Math.abs(u) < 0.66) h = R.tur[2] * (Math.abs(u) > 0.5 || t < R.tur[0] + 0.04 || t > R.tur[1] - 0.04 ? 0.88 : 1);
    return h;
  };
  if (R.smooth) { /* (the open car's seats and the motorcycle's rider: their heights eased into their neighbours', no spikes) */
    const h0 = new Float32Array(P.w * P.h), h1 = new Float32Array(P.w * P.h), E = (i, j) => { let d = 4; for (let k = 1; k <= 4; k++) if (!pxOn(P, i - k, j) || !pxOn(P, i + k, j) || !pxOn(P, i, j - k) || !pxOn(P, i, j + k)) { d = k - 1; break; } return d; };
    for (let j = 0; j < P.h; j++) for (let i = 0; i < P.w; i++) if (pxOn(P, i, j)) h0[j * P.w + i] = height(i, j, E(i, j));
    for (let j = 0; j < P.h; j++) for (let i = 0; i < P.w; i++) { if (!pxOn(P, i, j)) continue; let a = 0, n = 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (pxOn(P, i + di, j + dj)) { a += h0[(j + dj) * P.w + i + di] * (di || dj ? 1 : 2); n += di || dj ? 1 : 2; } h1[j * P.w + i] = a / n; }
    const hs = h1; height = (i, j) => hs[j * P.w + i];
  }
  const body = loftSprite(P.c, P.w, P.h, height, { under: 0, sharp: true, rimIn: 2 });
  K.body = body.geo; K.bodyMat = mk(body.tex);
  const parts = [], hubs = [];
  for (const w of wheels) for (const x of [w.xl + 0.6, w.xr - 0.6]) { parts.push(new THREE.CylinderGeometry(w.r, w.r, 1.6, 14).rotateZ(Math.PI / 2).translate(x, w.r, w.z)); hubs.push(new THREE.CylinderGeometry(w.r * 0.45, w.r * 0.45, 1.75, 10).rotateZ(Math.PI / 2).translate(x, w.r, w.z)); }
  K.tyres = parts.length ? mergeGeo(parts) : null; K.hubs = hubs.length ? mergeGeo(hubs) : null;
  K.lift = R.clear; /* (the body rides above its wheels; under it a dark chassis) */
  if (!R.whole) K.chassis = new THREE.BoxGeometry(K.br - K.bl - 2.4, R.clear + 0.4, L * 0.86).translate(xm, (R.clear + 0.4) / 2, top + L / 2 - cz);
  if (R.gun) { const z0 = top + R.gun[0] * L - cz, z1 = top + R.gun[1] * L - cz, len = z1 - z0; K.gun = new THREE.CylinderGeometry(0.55, 0.6, len, 8).rotateX(Math.PI / 2).translate(xm, R.clear + R.tur[2] * 0.82, z0 + len / 2); }
  rvKit.set(key, K); return K;
}
function rvBuild(K) {
  const grp = new THREE.Group(), tilt = new THREE.Group(), bodyG = new THREE.Group(), parts = [], add = (par, g, m, y = 0) => { const q = new THREE.Mesh(g, m); q.position.y = y; q.castShadow = q.receiveShadow = true; par.add(q); parts.push([q, m]); return q; };
  grp.add(tilt); tilt.add(bodyG); bodyG.position.y = K.lift;
  add(bodyG, K.body, K.bodyMat);
  if (K.tyres) add(tilt, K.tyres, K.tyreMat || tyreMat); if (K.hubs) add(tilt, K.hubs, hubMat); if (K.chassis) add(tilt, K.chassis, tyreMat);
  if (K.gun) add(tilt, K.gun, gunMat);
  return { grp, tilt, bodyG, parts };
}
function rvHot(o, K, hot) { for (const [q, m] of o.parts) q.material = hot ? K.hit : m; }
function rvFrame(e) {
  const K = rvKitFor(e.rv); if (!K) return false;
  let o = rvs.get(e.id);
  if (!o || o.key !== e.rv) { if (o) playRoot.remove(o.grp); o = Object.assign(rvBuild(K), { key: e.rv }); playRoot.add(o.grp); rvs.set(e.id, o); }
  const c = Math.cos(e.hdT), sn = Math.sin(e.hdT), hl = K.L * 0.4, g = (dx, dy) => Math.max(hAt(e.x + dx, e.wy + dy), 0.3);
  const hf = g(c * hl, sn * hl), hb = g(-c * hl, -sn * hl), hr = g(-sn * 5, c * 5), hL = g(sn * 5, -c * 5);
  o.grp.position.set(X3(e.x), (hf + hb + hr + hL) / 4 - 0.1, e.wy); o.grp.rotation.y = Math.PI / 2 - e.hdT;
  o.tilt.rotation.set(-Math.atan2(hf - hb, hl * 2) * 0.8, 0, Math.atan2(hr - hL, 10) * 0.8, 'XYZ');
  const ph = (info.gf + e.id * 7) * 0.45; o.bodyG.position.y = K.lift + (e.moving ? Math.sin(ph) * 0.12 : 0); o.bodyG.rotation.z = e.moving ? Math.sin(ph * 0.7) * 0.015 : 0;
  if (curLevel === 1) { land.roll(e, false); land.dust(o, e, K.L * 0.5); }
  rvHot(o, K, e.hit > 0);
  return true;
}
function rvsSweep(seen) { for (const [id, o] of rvs) if (!seen.has(id)) { playRoot.remove(o.grp); rvs.delete(id); } }

/* ================= the ship, effects */
let ship = null, shipBank = 0, lastPX = null;
const rings = [], clouds = [];
function explodeAt(x, wy, alt, size, ground) {
  const X = X3(x), big = size >= 16, n = Math.round(clamp(size * 1.6, 6, 70)), k = clamp(size / 14, 0.5, 1.6);
  for (let i = 0; i < n; i++) { const a = rnd(0, TAU), b = rnd(-1, 1), s = rnd(0.25, big ? 2.4 : 1.4) * k; fire.add({ x: X, y: alt, z: wy, vx: Math.cos(a) * s, vy: Math.abs(b) * s * 0.8 + 0.2, vz: Math.sin(a) * s, life: rnd(16, big ? 48 : 30), s0: rnd(3, big ? 10 : 6), s1: rnd(6, big ? 20 : 11), c: fireCol, drag: 0.92, air: !ground }); }
  for (let i = 0; i < n / 3; i++) { const a = rnd(0, TAU), s = rnd(1.5, big ? 4.5 : 3); fire.add({ x: X, y: alt, z: wy, vx: Math.cos(a) * s, vy: rnd(0.5, 2.5), vz: Math.sin(a) * s, life: rnd(12, 28), s0: 1.5, s1: 0.4, c: sparkCol, drag: 0.95, rise: -0.08, air: !ground }); }
  const sc = smokeCol(lvNight);
  for (let i = 0; i < n / 3; i++) { const a = rnd(0, TAU), s = rnd(0.1, big ? 1 : 0.5); smoke.add({ x: X, y: alt + 2, z: wy, vx: Math.cos(a) * s, vy: rnd(0.1, 0.5), vz: Math.sin(a) * s, life: rnd(50, big ? 120 : 80), s0: rnd(5, 9), s1: rnd(16, big ? 38 : 24), c: sc, drag: 0.97, rise: 0.004, air: !ground }); }
  if (size >= 8) flash(x, wy, alt, big ? 9000 : 3500, big ? 26 : 14);
}
function nova(x, wy) {
  const m = new THREE.Mesh(G.ring, M.ring.clone()); m.rotation.x = -Math.PI / 2; m.position.set(X3(x), FLY - 4, wy - 60); playRoot.add(m); rings.push({ m, t: 0 });
  flash(x, wy - 60, FLY, 30000, 40, 0xfff0d0);
}

/* ================= a level: the look, then the game's own start */
function setLook(night) {
  lvNight = night;
  scene.background = new THREE.Color(night ? 0x05070d : 0x9db8d0);
  scene.fog = new THREE.Fog(night ? 0x05070d : 0xa8bfd4, 900, 1700);
  if (scene.environment) scene.environment.dispose();
  scene.environment = skyEnv(night);
  hemi.color.set(night ? 0x2a3a66 : 0xc8dcff); hemi.groundColor.set(night ? 0x0a0806 : 0x4a3a2a); hemi.intensity = night ? 0.35 : 1.1;
  sun.color.set(night ? 0x8aa0ff : 0xfff0d8); sun.intensity = night ? 0.45 : 2.4;
  for (const m of [cardMat, ...stackMats]) { m.emissive = new THREE.Color(night ? 0x505050 : 0x000000); m.emissiveMap = night ? atlasTex : null; m.needsUpdate = true; }
  makeWater(night);
}
function makeWater(night) {
  if (water) { scene.remove(water); if (sea.on) sea.on.dispose(); else { water.geometry.dispose(); water.material.dispose(); } sea.on = null; }
  if (curLevel === 1 && opt.water === 'north' && !SHOWROOM) {
    sea.on = makeSea(night, shoreField); water = sea.on.mesh; scene.add(water); for (const c of chunks.values()) seaBed(c); return;
  }
  for (const c of chunks.values()) seaBed(c);
  water = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2),
    new THREE.MeshPhysicalMaterial({ color: night ? 0x0a1830 : 0x1d5a86, transparent: true, opacity: night ? 0.45 : 0.32, roughness: 0.22, metalness: 0, specularIntensity: 0.35, normalMap: waterNormals, normalScale: new THREE.Vector2(0.25, 0.25), envMapIntensity: night ? 0.3 : 0.55, depthWrite: false }));
  water.receiveShadow = true; water.renderOrder = 2; scene.add(water);
}
function startLevel(n) {
  opt.level = n; opt.paused = false; menu.close(true); hud.reset();
  loadEl.style.display = 'flex'; loadText.textContent = 'BUILDING LEVEL ' + n;
  /* a frame for the message first: building a level's ground holds the page for a moment */
  setTimeout(() => requestAnimationFrame(() => setTimeout(() => { B.god = opt.god; B.start(n); onLevel(); keepChunks(99);
    /* (the game's sprites first: a model is made from them, once) */
    const t0 = performance.now(), go = () => { if (opt.level !== n) return; const ok = B.artReady(); if (!ok && performance.now() - t0 < 5000) { setTimeout(go, 20); return; } if (ok) warmUp(); loadEl.style.display = 'none'; }; go(); }, 0)), 30);
}
/* Behind the loading screen: every enemy's model built and drawn once, with every material it can wear, so that in play none has to be built, sent to
   the graphics chip or have its shader made the moment it first appears (each a visible hitch, the shaders above all in Safari) */
const WARM = [
  [planeKitFor, K => { const g = new THREE.Group(); g.add(new THREE.Mesh(K.geo, K.mat)); if (K.pg) g.add(new THREE.Mesh(K.pg, propMat)); return g; }, ['fighter', 'fighterL', 'pfeil', 'pfeilL', 'heavy', 'bomber', 'sower']],
  [tankKitFor, K => tankBuild(K).grp, ['tank', 'htank', 'drillG', 'drillS', 'buechseD', 'buechseN']], [trainKitFor, K => trainBuild(K).grp, ['loco', 'locoD', 'boxcar', 'ammocar', 'flatcar', 'tankcar']],
  [boatKitFor, K => boatBuild(K).grp, Object.keys(BOAT)], [defKitFor, K => defBuild(K).grp, Object.keys(DEF)], [rvKitFor, K => rvBuild(K).grp, Object.keys(RV)]];
const puffMat = new THREE.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, fog: false }); /* (kept: a shader goes with the last material that uses it) */
function warmUp() {
  const g = new THREE.Group(), mats = new Set([...Object.values(M), ...Object.values(AAM), ...stackMats, cardMat, bossDeck, bossHit, trainHit, propMat, scorchMat, oilMat, stubMat, gunMat, wheelMat, misMat, noseMat, lensMat, lensOff, capMat, ...wreckMats, tyreMat, hubMat, TR.under]);
  for (const [kit, build, keys] of WARM) for (const k of keys) { const K = kit(k); if (!K) continue; g.add(build(K)); for (const v of Object.values(K)) if (v && v.isMaterial) mats.add(v); }
  const one = new THREE.PlaneGeometry(1, 1); one.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(12).fill(1), 3));
  for (const m of mats) { const q = new THREE.Mesh(one, m); q.castShadow = q.receiveShadow = true; if (m === cardMat) q.customDepthMaterial = cardDepth; g.add(q); }
  /* (all shadows share one material, whose shader is chosen anew where trees and other things follow each other, by whether that next thing has a texture: so each of these orders once) */
  const woods = [gunMat, bossDeck, null].map(next => {
    const w = new THREE.InstancedMesh(one, M.tree, 1); w.setMatrixAt(0, new THREE.Matrix4()); w.setColorAt(0, new THREE.Color(1, 1, 1)); w.castShadow = w.receiveShadow = true; g.add(w);
    if (next) { const q = new THREE.Mesh(one, next); q.castShadow = true; g.add(q); } return w; });
  g.add(new THREE.Sprite(puffMat));
  g.traverse(o => { o.visible = true; o.frustumCulled = false; }); g.position.set(X3(info.cam + 112), 5, -info.scroll + view.H * 0.45);
  playRoot.add(g); draw(); draw(); /* (twice: the first frame's shadows are drawn before the lights are counted, with other shaders) */ playRoot.remove(g); one.dispose(); for (const w of woods) w.dispose();
}
function onLevel() {
  info = B.info(); curLevel = info.level; lastScroll = info.scroll; opt.level = curLevel || opt.level;
  if (!KH) { KK = B.K(); KH = kindHeights(KK); }
  sea.wind = 0; sea.rings.length = 0; auto.t = auto.n = 0; auto.wait = 2.5; /* (a level's first moments are slow on any device: they do not count) */
  setLook(info.night); view.H = info.H; solveRig(); resetGround(); if (curLevel === 1) land.reset(); wreck3.clear();
  rs = 1989 + curLevel * 77;
}
function readEvents() {
  const ev = B.events; if (!ev.length) return;
  let budget = 14;
  for (const e of ev) {
    if (e.k === 'boom') { if (budget-- <= 0) continue; const g = e.layer === 'g'; explodeAt(e.x, e.wy, g ? Math.max(0.5, hAt(e.x, e.wy)) + 3 : FLY, e.size, g); }
    else if (e.k === 'dmg') groundDamage(e.x, e.wy, e.r);
    else if (e.k === 'nova') nova(e.x, e.wy);
    else if (e.k === 'splash') splashAt(e.x, e.wy, e.size);
    else if (e.k === 'sink') boatSink(e.id);
  }
  ev.length = 0;
}

/* ================= input: into the game's own keys */
const KEYMAP = { ArrowLeft: 'arrowleft', ArrowRight: 'arrowright', ArrowUp: 'arrowup', ArrowDown: 'arrowdown', KeyA: 'arrowleft', KeyD: 'arrowright', KeyW: 'arrowup', KeyS: 'arrowdown' };
let soundOn = false;
function wakeSound() { if (soundOn || !opt.sound || !B) return; soundOn = true; try { B.sound(true); } catch (e) { soundOn = false; } }
/* the pause menu's keys while it is open; Enter, Space or Z where the game waits for one (results, continue, game over); else the flight's */
const letGo = () => { if (B) for (const k of Object.values(KEYMAP)) B.keys[k] = false; };
addEventListener('keydown', e => {
  if (SHOWROOM || e.ctrlKey || e.metaKey || e.altKey) return;
  wakeSound();
  if (menu.page) {
    if (e.code === 'Escape' || e.code === 'KeyP') menu.back(); else if (e.code === 'ArrowDown' || e.code === 'KeyS') menu.move(1); else if (e.code === 'ArrowUp' || e.code === 'KeyW') menu.move(-1); else return;
    e.preventDefault(); return;
  }
  if (!B || loadEl.style.display !== 'none') return;
  if (/^Arrow|^Space$/.test(e.code)) e.preventDefault();
  if (KEYMAP[e.code]) B.keys[KEYMAP[e.code]] = true;
  if (e.repeat) return;
  if (/^(Enter|NumpadEnter|Space|KeyZ)$/.test(e.code) && B.confirm()) return;
  if (e.code === 'KeyX' || e.code === 'Space') B.bomb();
  else if (e.code === 'KeyP' || e.code === 'Escape') menu.open();
  else if (e.code === 'KeyF') opt.fast = !opt.fast;
  else if (e.code === 'KeyR' && !e.metaKey && !e.ctrlKey) record();
  else if (e.code === 'KeyL') startLevel(opt.level % 6 + 1);
});
addEventListener('keyup', e => { if (KEYMAP[e.code] && B) B.keys[KEYMAP[e.code]] = false; });
let drag = null;
renderer.domElement.addEventListener('pointerdown', e => { wakeSound(); if (B && B.confirm()) return; if (e.button === 2) { if (B) B.bomb(); return; } drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { renderer.domElement.setPointerCapture(e.pointerId); } catch (err) { /* (not every browser) */ } });
renderer.domElement.addEventListener('pointermove', e => {
  if (!drag || drag.id !== e.pointerId || !B) return;
  const sc = renderer.domElement.getBoundingClientRect().width / 224;
  B.nudge((e.clientX - drag.x) / sc * 1.3, (e.clientY - drag.y) / sc * 1.3); drag.x = e.clientX; drag.y = e.clientY;
});
const endDrag = e => { if (drag && drag.id === e.pointerId) drag = null; };
renderer.domElement.addEventListener('pointerup', endDrag); renderer.domElement.addEventListener('pointercancel', endDrag);
renderer.domElement.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (document.hidden && !SHOWROOM && B && info && !opt.paused) menu.open(); });
let padWas = {};
function padInput() {
  if (!B || !navigator.getGamepads) return;
  for (const p of navigator.getGamepads()) if (p) {
    const b = i => p.buttons[i] && p.buttons[i].pressed;
    B.keys.arrowleft = p.axes[0] < -0.3 || b(14); B.keys.arrowright = p.axes[0] > 0.3 || b(15); B.keys.arrowup = p.axes[1] < -0.3 || b(12); B.keys.arrowdown = p.axes[1] > 0.3 || b(13);
    const now = { go: b(0), b: b(1), start: b(9), up: B.keys.arrowup, down: B.keys.arrowdown }, hit = k => now[k] && !padWas[k];
    if (menu.page) { if (hit('up')) menu.move(-1); if (hit('down')) menu.move(1); if (hit('go')) menu.press(); else if (hit('b') || hit('start')) menu.back(); letGo(); }
    else if (hit('start')) menu.open(); else if ((hit('go') || hit('b')) && !B.confirm()) B.bomb();
    padWas = now; return;
  }
}

/* ================= one step: the game's, then what this page keeps of it */
let ending = false, over = false; /* (over: the run ended in GAME OVER, so the same level starts again; else the last level is done) */
function step() {
  B.god = opt.god;
  const st = B.step(); uiSteps++;
  info = B.info();
  if (info.state === 'title') { if (!ending) { ending = true; const n = over ? opt.level : 1; over = false; startLevel(n); } return; }
  if (st !== 'play' && st !== 'over') return;
  over = info.state === 'over'; ending = false;
  if (info.level !== curLevel || info.scroll < lastScroll - 50) onLevel();
  const dz = -(info.scroll - lastScroll); lastScroll = info.scroll;
  readEvents();
  sea.wind = clamp(sea.wind + (boss3 && !boss3.sink && !boss3.e.dying ? 1 : -1) / 600, 0, 1); /* (the breeze freshens over 10 s when the Iron Leviathan comes, not for the Shadow Wing, and falls again once it is beaten) */
  if (curLevel === 1) land.step(info.scroll, view.H);
  fire.step(dz); smoke.step(dz);
  for (const f of flashes) if (f.t < f.life) f.t++;
  for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.t++; const s = 8 + r.t * 5; r.m.scale.set(s, s, 1); r.m.material.opacity = Math.max(0, 1 - r.t / 34); r.m.position.z += dz; if (r.t > 34) { playRoot.remove(r.m); r.m.material.dispose(); rings.splice(i, 1); } }
  if (opt.clouds && info.gf % 150 === 0 && clouds.length < 9) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: lvNight ? 0.14 : 0.34, depthWrite: false, fog: false, color: lvNight ? 0x5a6a8a : 0xffffff }));
    const sz = rnd(140, 240); s.scale.set(sz, sz * 0.62, 1); s.position.set(X3(rnd(-40, W + 40)), FLY + rnd(55, 95), -info.scroll - rnd(150, 400)); s.renderOrder = 9;
    playRoot.add(s); clouds.push({ s, vx: rnd(-0.15, 0.15) });
  }
  for (let i = clouds.length - 1; i >= 0; i--) {
    const c = clouds[i], f = (c.s.position.z + info.scroll) / view.H; /* (where it is down the screen: it thins out before it can cover the ship) */
    c.s.position.x += c.vx; c.s.position.z += 0.1; c.s.visible = opt.clouds; c.s.material.opacity = (lvNight ? 0.14 : 0.34) * clamp(1.6 - f * 2.4, 0, 1);
    if (f > 0.75) { playRoot.remove(c.s); c.s.material.dispose(); clouds.splice(i, 1); }
  }
  /* the carrier: its bow wave, the foam along its hull and its wake, and the funnel's smoke */
  if (carrier3 && carrier3.grp.visible && carrier3.C) {
    const C = carrier3.C, P = (u, v, y) => [X3(C.x + u * C.s), y * C.s, C.wy + v * C.s];
    if (info.gf % 2 === 0 && !northOn()) {
      { const [x, y, z] = P(CVM + rnd(-3, 3), -185, 0.4); smoke.add({ x, y, z, vx: rnd(-0.5, 0.5), vy: 0.02, vz: rnd(0, 0.3), life: rnd(40, 70), s0: 5, s1: 18, c: foamCol, drag: 0.97 }); }
      for (const sg of [-1, 1]) { const v = rnd(-160, 165), [x, y, z] = P(CVM + sg * (cvHullW(v) + 1), v, 0.4); smoke.add({ x, y, z, vx: sg * rnd(0.1, 0.4), vy: 0.01, vz: rnd(0.1, 0.4), life: rnd(40, 80), s0: 4, s1: 14, c: foamCol, drag: 0.98 }); }
      { const [x, y, z] = P(CVM + rnd(-30, 30), 172, 0.4); smoke.add({ x, y, z, vx: rnd(-0.2, 0.2), vy: 0.01, vz: rnd(0.2, 0.6), life: rnd(60, 110), s0: 8, s1: 26, c: foamCol, drag: 0.985 }); }
    }
    if (info.gf % 5 === 0) { const [x, y, z] = P(48 + rnd(-1.5, 1.5), 13, CV_DT + 27); smoke.add({ x, y, z, vx: rnd(-0.1, 0.1), vy: rnd(0.3, 0.6), vz: rnd(0.4, 0.8), life: rnd(60, 100), s0: 5, s1: 22, c: smokeCol(lvNight), drag: 0.985, rise: 0.003 }); }
  }
  /* the boss's hull: foam at the bow and along its sides */
  if (boss3 && !boss3.sink && info.gf % 3 === 0 && !northOn()) {
    const e = boss3.e, c = Math.cos(e.hd), s = Math.sin(e.hd); /* (foam at the bow and along the sides, turned with the hull) */
    for (const sgn of [-1, 1]) { const lx = sgn * rnd(2, 10), ly = boss3.bow.y + rnd(0, 30), vl = sgn * rnd(0.1, 0.35), vf = rnd(0.1, 0.4);
      smoke.add({ x: X3(e.x) + lx * c - ly * s, y: 0.6, z: e.wy + lx * s + ly * c, vx: vl * c - vf * s, vy: 0.02, vz: vl * s + vf * c, life: rnd(50, 90), s0: 4, s1: 14, c: foamCol, drag: 0.98 }); }
  }
}

/* ================= level 1's sea (water.js): the time, the wind, the rings, and the wakes of the carrier, the boss and the nearest boats */
function seaFrame() {
  const u = sea.on.mat.uniforms, S = []; u.uT.value = info.gf / 60; u.uWind.value = sea.wind * sea.wind * (3 - 2 * sea.wind);
  if (carrier3 && carrier3.grp.visible && carrier3.C) { const C = carrier3.C; S.push([X3(C.x + CVM * C.s), C.wy, 185 * C.s, cvHullW(0) * C.s, 0, -1]); }
  if (boss3 && boss3.e && !boss3.sink) { const e = boss3.e; S.push([X3(e.x), e.wy, boss3.stern.y, boss3.hw, -Math.sin(e.hd), Math.cos(e.hd)]); } /* (its stem points down the screen: the last row of its outline) */
  const mid = water.position.z;
  for (const o of [...boats.values()].filter(q => q.wk > 0.02 && !q.sink).sort((a, b) => Math.abs(a.grp.position.z - mid) - Math.abs(b.grp.position.z - mid))) { const K = boatKitFor(o.key), s = o.grp.scale.x; S.push([o.grp.position.x, o.grp.position.z, K.len * s / 2, K.wid * s / 2, Math.cos(o.e.bh) * o.wk, Math.sin(o.e.bh) * o.wk]); }
  for (let i = 0; i < SHIPS; i++) { const q = S[i]; if (q) u.uShip.value[i].set(q[0], q[1], q[2], q[3]); u.uHead.value[i].set(q ? q[4] : 0, q ? q[5] : 0); }
  for (let i = 0; i < RINGS; i++) { const q = sea.rings[i], a = q ? (info.gf - q.gf) / 60 : -1; u.uRip.value[i].set(q ? q.x : 0, q ? q.z : 0, a > 5 ? -1 : a); }
}

/* ================= drawing */
function draw() {
  const sc = info.scroll, H = view.H;
  view.camX = lerp(view.camX, info.cam + 112, 0.3);
  placeCam(X3(view.camX), (H - sc) - rig.b, rig.D);
  const cx = X3(view.camX), cz = -sc + H * 0.45;
  sun.target.position.set(cx, 0, cz); sun.position.set(cx - 260, 420, cz - 220); sun.castShadow = opt.shadows;
  scene.fog.near = rig.D + 120; scene.fog.far = rig.D + 1100;
  water.position.set(cx, 0, cz); if (!northOn()) water.material.normalMap.offset.set(info.gf * 0.0006, info.gf * 0.0011 + sc / 240);
  /* the game's art: enemies and bosses into the atlas, shots and bullets into the overlay */
  lagRec.mark('models'); const list = B.drawAtlas(actx);
  const CV = carrierFrame(); /* (the carrier first: the guns and planes on its deck stand on its heights) */
  ovx.clearRect(0, 0, W, ov.height); B.drawOverlay(ovx, 0, 0);
  ovTex.needsUpdate = true;
  ovMesh.scale.set(W, 1, ov.height); ovMesh.position.set(0, FLY + 1, -sc + ov.height / 2);
  lagRec.mark('art');
  const seen = new Set();
  let bossE = null;
  for (const e of list) {
    seen.add(e.id);
    if (e.boss && e.surface && curLevel === 1) {
      bossE = e;
      if (!boss3 || boss3.id !== e.id) { if (boss3) playRoot.remove(boss3.grp); boss3 = leviathan(e); }
      if (boss3) {
        boss3.e = e; leviathanGuns(boss3, e); boss3.grp.position.set(X3(e.x), 0, e.wy); boss3.grp.rotation.y = -e.hd; /* (the game turns by e.hd on screen, y down: the same turn in 3D, Z down the screen, is -e.hd about Y) */
        if (e.dying) { boss3.sink = Math.min(1, boss3.sink + 0.002); boss3.grp.position.y = -boss3.sink * 9; boss3.grp.rotation.z = boss3.sink * 0.22; }
        continue;
      }
    }
    if (e.onCv === 'gun' && CV) { cvGunFrame(e, CV); continue; }
    let alt = e.air ? FLY + (e.boss ? 8 : 0) : e.surface ? 0.8 : Math.max(hAt(e.x, e.wy), hAt(e.x - e.hw, e.wy), hAt(e.x + e.hw, e.wy), 0.3) + 1.2;
    if (e.onCv && CV) alt = e.onCv === 'gun' ? (CV_DT - 2) * CV.s + 0.4 : lerp(CV_DT * CV.s + 0.4, FLY, Math.min(1, e.cvAir / 30)); /* (on the carrier: the guns on their sponsons, the planes on the deck until they climb away) */
    if (e.car && trainFrame(e)) { const c0 = cards.get(e.id); if (c0) { playRoot.remove(c0.grp); cards.delete(e.id); } continue; }
    if (e.def && defFrame(e)) { const c0 = cards.get(e.id); if (c0) { playRoot.remove(c0.grp); cards.delete(e.id); } continue; }
    if (e.rv && rvFrame(e)) { const c0 = cards.get(e.id); if (c0) { playRoot.remove(c0.grp); cards.delete(e.id); } continue; }
    if (e.boat && boatFrame(e)) { const c0 = cards.get(e.id); if (c0) { playRoot.remove(c0.grp); cards.delete(e.id); } continue; }
    if (e.tank && tankFrame(e)) { const c0 = cards.get(e.id); if (c0) { playRoot.remove(c0.grp); cards.delete(e.id); } continue; }
    if (e.plane && planeFrame(e, e.air || e.onCv ? alt : alt + 0.6)) { const c0 = cards.get(e.id); if (c0) { playRoot.remove(c0.grp); cards.delete(e.id); } continue; }
    let c = cards.get(e.id);
    if (c && (c.sx !== e.sx || c.sy !== e.sy || c.s !== e.s)) { playRoot.remove(c.grp); c = null; }
    if (!c) { c = cardFor(e); cards.set(e.id, c); }
    c.grp.position.set(X3(e.x), alt + (e.air ? 0 : (c.layers.length - 1) * c.gap), e.wy);
    c.grp.rotation.y = -e.hd;
  }
  for (const [id, c] of cards) if (!seen.has(id)) { playRoot.remove(c.grp); cards.delete(id); }
  lagRec.mark('models');
  if (cards.size || boss3) for (const e of list) if (cards.has(e.id) || (boss3 && boss3.id === e.id)) sendSlot(e.sx, e.sy, e.s);
  lagRec.mark('send');
  cvGunsSweep(seen);
  planesSweep(seen); tanksSweep(seen); trainsSweep(seen); boatsSweep(seen); defsSweep(seen); rvsSweep(seen); wrecksFrame();
  if (boss3 && !bossE) { boss3.sink = Math.max(boss3.sink, 0.01); boss3.grp.position.y -= 0.05; if (boss3.grp.position.y < -14) { playRoot.remove(boss3.grp); boss3 = null; } }
  if (northOn()) seaFrame();
  /* the ship */
  const p = info.p;
  if (!ship) { ship = playerModel(); playRoot.add(ship); }
  if (p) {
    const wy = p.y - sc, dx = lastPX === null ? 0 : p.x - lastPX; lastPX = p.x; shipBank = lerp(shipBank, clamp(dx / 2.2, -1, 1), 0.15);
    const lowY = CV ? CV_DT * CV.s + 2.5 : FLY; /* (on the carrier's deck, then climbing away as the game's altitude rises) */
    ship.position.set(X3(p.x), lerp(lowY, FLY, p.alt) + Math.sin(info.gf * 0.05) * 0.5 * p.alt, wy);
    ship.userData.body.rotation.set(0, -shipBank * 0.15, -shipBank * 0.6, 'YXZ');
    ship.visible = !p.dead && !p.out && !(p.inv > 0 && (info.gf >> 2) % 2);
    for (const f of ship.userData.flames) f.scale.set(1, 1, 0.7 + Math.sin(info.gf * 0.9 + f.position.x) * 0.25 + rnd(0, 0.2));
    engineLight.position.set(X3(p.x), FLY - 4, wy + 14); engineLight.intensity = lvNight && ship.visible ? 900 : 0;
  } else ship.visible = false;
  for (const f of flashes) { const k = f.t >= f.life ? 0 : 1 - f.t / f.life; f.l.intensity = f.i0 * k * k * (lvNight ? 1.6 : 1); }
  fire.write(); smoke.write();
  fire.mat.uniforms.scale.value = smoke.mat.uniforms.scale.value = renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
  /* the clouds over the strip beyond the game's top edge, where its enemies appear */
  const top = new THREE.Vector3(cx, FLY, -sc).project(camera), f = clamp((1 - top.y) / 2, 0, 0.4); haze.draw(f * 0.5 + 0.03, lvNight, info.gf);
  lagRec.mark('models');
  bloom.enabled = opt.bloom && Q.bloom;
  renderer.info.reset();
  if (sea.on) { const c = renderer.domElement; sea.on.pass(renderer, scene, camera, c.width, c.height, Math.min(1, Q.sea / renderer.getPixelRatio())); }
  composer.render(); lagRec.mark('gl');
}

/* ================= HUD */
const haze = createHaze(stage, renderer.domElement.nextSibling);
const fpsEl = document.getElementById('fps'), hud = createHud(stage, matchMedia('(pointer: coarse)').matches), projV = new THREE.Vector3();
/* a point of the game's world (screen y, as the game keeps it) in the picture, 0..1 across and down */
const atScreen = (x, y) => { projV.set(X3(x), FLY, y - info.scroll).project(camera); return [(projV.x + 1) / 2, (1 - projV.y) / 2]; };
let uiSteps = 0, frozen = false;
function drawUI() {
  if (!info) return;
  const u = B.ui(), waits = !!(u.results || u.congrats || u.cont > 0 || u.state === 'over');
  hud.draw(u, uiSteps, atScreen, { note: opt.fast && !waits ? 'FAST FORWARD' : '' }); uiSteps = 0;
  menu.novas(u.bombs, B.uiArt().nova.c); stage.classList.toggle('busy', waits);
}
/* Freeze for a screenshot, as in the game: the menu and the buttons go, the game stands still; the next tap or key flies on */
function freeze() {
  menu.close(true); frozen = true; stage.classList.add('frozen'); const t0 = performance.now();
  const off = e => { e.stopPropagation(); e.preventDefault(); if (performance.now() - t0 < 500) return; removeEventListener('pointerdown', off, true); removeEventListener('keydown', off, true); frozen = false; stage.classList.remove('frozen'); opt.paused = false; B.resume(); };
  addEventListener('pointerdown', off, true); addEventListener('keydown', off, true);
}
const flag = (id, label, k, then) => ({ id, label, value: opt[k] ? 'ON' : 'OFF', on: opt[k], act: () => { opt[k] = !opt[k]; if (then) then(); } });
const setTex = () => { opt.tex = opt.tex === 'pixel' ? 'smooth' : 'pixel'; for (const c of chunks.values()) { c.tex.magFilter = opt.tex === 'pixel' ? THREE.NearestFilter : THREE.LinearFilter; c.tex.needsUpdate = true; } };
/* Music and Sound; with the sound off altogether (?sound=0) either one turns it on first, as the game's menu does */
const audioRow = (id, label, k) => { const on = opt.sound && B.audioOn(k); return { id, label, value: on ? 'ON' : 'OFF', on, act: () => { if (!opt.sound) { opt.sound = true; soundOn = false; B.setAudio(k, true); wakeSound(); } else B.setAudio(k, !on); } }; };
function copyReport() {
  const b = menu.root.querySelector('[data-id=copy]'), t = document.getElementById('lagText'), say = s => { const q = menu.root.querySelector('[data-id=copy]'); if (q) q.textContent = s; };
  const old = () => { t.focus(); t.select(); say(document.execCommand('copy') ? 'Copied' : 'Select the text and copy it'); };
  if (navigator.clipboard && b) navigator.clipboard.writeText(lagRec.text).then(() => say('Copied'), old); else old();
}
const showFps = () => { fpsEl.hidden = !opt.fps && !lagRec.on; }; showFps();
const menu = createMenu(stage, {
  onOpen() { opt.paused = true; letGo(); drag = null; },
  onClose() { opt.paused = false; if (B) B.resume(); },
  onNova() { wakeSound(); if (B && !B.confirm()) B.bomb(); },
  pages: {
    main: { title: 'Menu', rows: () => [
      { id: 'resume', label: 'Resume', primary: true, act: () => menu.close() }, { id: 'freeze', label: 'Freeze for screenshot', act: freeze }, ...(B ? [audioRow('music', 'Music', 'musicOn'), audioRow('sound', 'Sound', 'sfxOn')] : []), null,
      { id: 'level', label: 'Level', value: String(opt.level), act: () => 'level' }, { id: 'picture', label: 'Picture', act: () => 'picture' }, { id: 'how', label: 'How to play', act: () => 'how' }, { id: 'lag', label: 'Lag recorder', value: lagRec.on ? 'REC' : '', act: () => 'lag' }, null,
      { id: 'restart', label: 'Restart level', danger: true, act: () => { startLevel(opt.level); } }, { id: 'showroom', label: 'Quit to showroom', danger: true, act: () => { location.search = '?showroom'; } }] },
    level: { title: 'Level', rows: () => Object.keys(LEVEL_NAMES).map(n => ({ id: 'l' + n, label: n + ' ' + LEVEL_NAMES[n], primary: +n === opt.level, act: () => { startLevel(+n); } })) },
    picture: { title: 'Picture', rows: () => [{ id: 'ground', label: 'Ground', value: opt.tex.toUpperCase(), act: setTex }, flag('bloom', 'Bloom', 'bloom'), flag('shadows', 'Shadows', 'shadows'), flag('clouds', 'Clouds', 'clouds'), { id: 'water', label: 'Level 1 sea', value: opt.water === 'north' ? 'NORTHERN' : 'PAINTED', act: () => { opt.water = opt.water === 'north' ? 'painted' : 'north'; makeWater(lvNight); } }, flag('fps', 'FPS', 'fps', showFps), { id: 'quality', label: 'Quality', value: opt.quality.toUpperCase(), act: () => { const L = ['auto', 'high', 'medium', 'low']; opt.quality = L[(L.indexOf(opt.quality) + 1) % 4]; auto.held = false; auto.from = -1; setQuality(['auto', 'high'].includes(opt.quality) ? 0 : opt.quality === 'medium' ? 1 : 3); } }, flag('god', 'Immortal', 'god')] },
    lag: { title: 'Lag recorder', get html() { return lagRec.on ? '<p>Recording. Play on where it lags, then come back here and stop.</p>' : lagRec.text ? '<p>Copy this and send it. It holds the frame times and your browser and graphics chip, nothing else.</p><textarea id="lagText" readonly aria-label="Lag report" rows="9"></textarea>' : '<p>It times every frame while you play. Play for a minute or two where it lags, then stop: it writes a short report to send.</p>'; },
      shown() { const t = document.getElementById('lagText'); if (t) t.value = lagRec.text; },
      rows: () => [...(!lagRec.on && lagRec.text ? [{ id: 'copy', label: 'Copy report', primary: true, act: copyReport }] : []), { id: 'rec', label: lagRec.on ? 'Stop and show the report' : lagRec.text ? 'Record again' : 'Start recording', primary: lagRec.on || !lagRec.text, act: () => { if (lagRec.on) { lagRec.stop(); showFps(); } else record(); } }] },
    how: { title: 'How to play', rows: () => [], html: '<p><b>Fly</b>: arrows or WASD, or drag. The guns fire on their own.</p><p><b>Nova</b>: X, Space or right click; on a phone the round button. It clears the bullets and hits everything in view.</p><p><b>Medals</b>: catch the next before the ring runs out, and each is worth more.</p><p><b>Menu</b>: Esc or P. <b>Gamepad</b>: stick, A Nova, Start menu.</p><p><b>F</b> fast forward. <b>L</b> next level.</p>' },
  },
});

/* ================= the quality: how many pixels are drawn, and what is left out, by what the device can keep up with
   dpr: pixels for each point of the screen, at most; sea: the same for the sea's own picture; aa: samples for smooth edges.
   On AUTO it starts high and steps down when the frame rate stays under 50 for most of a second. A phone in its low power mode draws 30 frames a second whatever
   it is given: when all the steps leave it at just that rate, they are taken back and the quality is left alone (one step alone does not tell: a screen
   shows 60 frames or 30, so a gain can stay unseen until the next) */
const QUALITY = [{ name: 'HIGH', dpr: 2, sea: 1, aa: 4, bloom: true }, { name: 'MEDIUM', dpr: 1.5, sea: 0.8, aa: 4, bloom: true }, { name: 'MEDIUM-', dpr: 1.25, sea: 0.65, aa: 2, bloom: true }, { name: 'LOW', dpr: 1, sea: 0.5, aa: 0, bloom: false }];
let quality = 0, Q = QUALITY[0], cpuT = 0;
const auto = { t: 0, n: 0, wait: 1, from: -1, held: false };
function setQuality(k) {
  quality = clamp(k, 0, QUALITY.length - 1); Q = QUALITY[quality]; Object.assign(auto, { t: 0, n: 0, wait: 1 });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, Q.dpr)); composer.setPixelRatio(renderer.getPixelRatio());
  for (const t of [composer.renderTarget1, composer.renderTarget2]) if (t.samples !== Q.aa) { t.samples = Q.aa; t.dispose(); }
  resize();
}
function autoQuality(dt) {
  if (opt.quality !== 'auto' || auto.held || SHOWROOM) return;
  if (dt >= 0.1) return; /* (a hitch, or the page was away) */
  if (auto.wait > 0) { auto.wait -= dt; return; }
  auto.t += dt; if (++auto.n < 45) return;
  const ms = auto.t / auto.n * 1000, at30 = ms > 31 && ms < 36; auto.t = auto.n = 0;
  if (ms <= 20 || !at30) auto.from = -1; else if (auto.from < 0) auto.from = quality; /* (from: where it began to draw just 30) */
  if (ms <= 20) return;
  if (quality < QUALITY.length - 1) setQuality(quality + 1);
  else if (auto.from >= 0 && auto.from < quality) { const k = auto.from; auto.from = -1; auto.held = true; setQuality(k); }
}

/* ================= sizing, loop */
function resize() {
  const r = stage.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
  renderer.setSize(w, h, false); composer.setSize(w, h); bloom.resolution.set(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix(); hud.resize();
  if (B && info) { info = B.info(); view.H = info.H; }
  solveRig(); uiDirty = true;
}
addEventListener('resize', () => setTimeout(resize, 80));
let uiDirty = true;
resize();
for (const ev of ['pointerdown', 'pointerup', 'keydown', 'click']) addEventListener(ev, () => { still = 0; }, { capture: true, passive: true });
let still = 0, last = performance.now(), fpsN = 0, fpsT = 0;
/* how many steps of the game this frame gets. The browser's clock is rough (Safari's is in whole milliseconds), so counting time against 1/60 s gives none in one
   frame and two in the next on a steady 60 a second screen: a stutter. So: the nearest whole number for the frame, and what is left over is made up
   only when it has grown to most of a step. A faster screen (120) gets a step every other frame */
let owed = 0;
function stepsFor(dt) {
  const d = dt * 60; owed += d; let n = d > 0.75 ? Math.round(d) : Math.floor(owed + 0.25);
  if (d > 0.75) { if (owed - n > 0.75) n++; else if (owed - n < -0.75) n--; }
  n = clamp(n, 0, 4); owed = d > 3 ? 0 : clamp(owed - n, -1, 1); return n; /* (after a long gap the game goes on from there, not faster) */
}
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  fpsN++; fpsT += dt; if (fpsT > 0.5) { const c = renderer.domElement; fpsEl.textContent = (lagRec.on ? 'REC · ' : '') + Math.round(fpsN / fpsT) + ' FPS · ' + renderer.info.render.calls + ' DRAWS · ' + c.width + 'x' + c.height + ' ' + QUALITY[quality].name + ' · CPU ' + (cpuT / fpsN).toFixed(1) + ' MS'; fpsN = 0; fpsT = 0; cpuT = 0; }
  if (!B || !info || loadEl.style.display !== 'none') { lagRec.skip(); return; }
  if (opt.paused) lagRec.skip(); else lagRec.begin(now);
  const t0 = performance.now(); padInput();
  if (!opt.paused) { const n = stepsFor(dt) * (opt.fast ? 4 : 1); for (let k = 0; k < n; k++) step(); lagRec.steps(n); }
  lagRec.mark('game');
  /* paused: the world stands still, so after a moment (the ground still being built) the picture is left alone until a key, a tap or a resize (as in the game) */
  if (!opt.paused || uiDirty) still = 0; else if (++still > 20) return;
  if (!opt.paused) autoQuality(dt);
  if (opt.paused) keepChunks(2); else groundWork(); lagRec.mark('ground'); draw();
  if (uiSteps > 0 || uiDirty) { uiDirty = false; drawUI(); } /* (once per step of the game, whatever the screen's rate) */
  lagRec.mark('ui'); lagRec.end();
  cpuT += performance.now() - t0;
}
/* start or stop a recording; stopped, its report opens in the menu */
function record() { if (lagRec.on) { lagRec.stop(); showFps(); menu.open('lag'); } else { lagRec.start(); fpsEl.hidden = false; if (menu.page) menu.close(); } }
if (opt.quality !== 'auto' && !SHOWROOM) setQuality({ high: 0, medium: 1, low: 3 }[opt.quality]);
if (SHOWROOM) import('./showroom.js').then(m => m.default({ THREE, scene, camera, renderer, composer, bloom, stage, sun, hemi, get B() { return B; }, get water() { return water; }, loadEl, loadText, resize,
  loftSprite, playerModel, planeKitFor, tankKitFor, tankBuild, tankHot, trainKitFor, trainBuild, boatKitFor, boatBuild, boatHot, defKitFor, defBuild, defHot, rvKitFor, rvBuild, rvHot, lensMat, lensOff, carrierModel, aaMount, leviathan, setLook, M, atlas, actx, atlasTex, cvx, cvTex, CV_CW, CV_CH, CV_DT, playRoot, fire, smoke }));
else requestAnimationFrame(loop);
bootGame();

/* a test hook (tests/threejs-demo.mjs) */
window.__fv3 = { groundWork, land, hAt, atlasTex, actx, kits: (n, k) => !!({ plane: planeKit, tank: tankKit, def: defKit })[n].get(k), rec: lagRec, stepsFor, opt, view, rig, chunks, cards, renderer, get B() { return B; }, get info() { return info; }, haze, wreck3, planes, get boss3() { return boss3; }, get ship() { return ship; }, get carrier3() { return carrier3; }, get water() { return water; }, get quality() { return quality; }, setQuality, autoQuality, sea, shoreField, makeWater, cvGuns, planes, wrecks, fire, tanks, boats, boatKitFor, planeKitFor, defs, defKitFor, rvs, rvKitFor, tankKitFor, trains, trainKitFor, camera, step: n => { for (let i = 0; i < n; i++) step(); }, startLevel, keepChunks, draw, drawUI, hud, menu, get frozen() { return frozen; } };
