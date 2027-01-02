/* FEUERVOGEL 89, Three.js demo: the real game, drawn in 3D, flown Vogelfrei style (the 448 px world behind the 224 px screen).
   Not part of the game. The game itself runs in a hidden frame (its own index.html, opened to tests like the lighting demo's copy) and does
   all the playing: the Campaign's levels, their waves, every enemy and boss, scoring, pickups, the next level. bridge.js, run inside it, lets
   this page step it 60 times a second and read it; this page draws what it reads:
     the sea          of levels 1 to 5 (water.js), each level's in its own climate, with the ships' wakes on it (wake.js), a fresh wind over it in the fight with the Iron Leviathan; level 6's harbour
                      is city3d.js's
     the ground       the game's own chunk canvases on a height field (the level plan's terrain kinds; colour on the older hand-made ground),
                      with the plan's buildings, the older ground's houses and the chunks' trees raised
     the enemies      models built by hand, turned (and rolled, or tilted) as the game moves them; what has no model yet the game's own art
                      (drawEnemy / drawBoss into an atlas) on lit, stacked cards that cast real shadows
     the boss         the Iron Leviathan (level 1), the Sand Colossus (level 2), the Night Hammer (level 3), Ravenhold (level 4) and the Winter Wolf (level 5) models too; other bosses as cards
     shots, bullets   models (models-shots.js), a few draws for all, the Arc's lightning and the great laser a mesh each (bolts3d.js); so are pickups and the bosses' beams; marks the game's own drawing (an overlay at the flying height)
     the carrier      Enigma level 1's start, the Graf Zeppelin; explosions, smoke, flashes, the Nova from the game's own events
     the models       in the sprites' size and colours: models.js (the style they share, planes, tanks, truck, boats), models-ground.js (road vehicles,
                      trains, ground defences, the carrier's guns), models-big.js (the carrier), models-leviathan.js (the Iron Leviathan), models-colossus.js (the Sand Colossus), models-hammer.js (the Night Hammer), models-castle.js (Ravenhold), models-wolf.js (the Winter Wolf), models-moth.js (The Moth), models-raven.js and models-raven-orb.js (the Raven Prototype and its other look), models-skyfort.js (the Black Fortress), models-wing.js (the Shadow Wing's six ships), models-small.js (weapon pods, missiles, drones, star shells), models-talon.js (the player's Talons), models-troop.js (the soldiers), models-ship.js (the Feuervogel's versions; the painted ones: models-firehawk.js, models-jaeger.js)
                    the small ones a second time, simpler, for small screens: models-simple.js (?models=simple, or the Picture menu)
     ships            the submarine's own model and its dive, and every ship going down (sea3d.js); the clouds at the top edge (haze.js)
   The showroom (?showroom, showroom.js): every 3D model so far on a turntable, from these same builders, the game started but not played.
   Coordinates: x across the 448 px world, wy = screen y - scroll (the ground's own rows, down the screen positive). In 3D: X = x - 224, Z = wy. */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { makeSea, seaField, RINGS, SEA_LAYER } from './water.js';
import { makeWakes } from './wake.js';
import { createRemains } from './remains.js';
import { subKit, subPose, under, underTime, createWrecks, wreckMats } from './sea3d.js';
import { fighterKit, pfeilKit, heavyKit, bomberKit, sowerKit, tankKit as tankModel, heavyTankKit, alliedTankKit, drillingKit, buechseKit, truckKit, shipKit, HIT, hitMat } from './models.js';
import { FORMS, STANDARD } from './models-ship.js';
import { carrierKit, deckPaint, sailorGeo } from './models-big.js';
import { leviathanKit, bigTurretKit } from './models-leviathan.js';
import { colossusKit, colossusGun } from './models-colossus.js';
import { hammerKit, hammerGun, moon } from './models-hammer.js';
import { wolfKit, wolfGun, DECK as WOLF_DECK, headAt } from './models-wolf.js';
import { wingKit, HINGE as WING_HINGE, TURRET } from './models-wing.js';
import { SMALL, night as ownLight } from './models-small.js';
import { lightShadows, manyShadows } from './net.js';
import { troopKit, tracerGeo, TROOP_LOOKS, HIP, SHOULDER } from './models-troop.js';
import { talonKit, talonPose } from './models-talon.js';
import { shotKits } from './models-shots.js';
import { createRope, createRay } from './bolts3d.js';
import { mothKit, HINGE, BEAT, feelAt } from './models-moth.js';
import { fortressKit, GEAR as SKY_GEAR, BEAK as SKY_BEAK, PROP, ORB as SKY_ORB, CORE, POD, ENGINES, EORB, TINT } from './models-skyfort.js';
import { orbKit } from './models-raven-orb.js';
import { ravenKit, HINGE as RAVEN_HINGE, BEAK, PAD } from './models-raven.js';
import { castleKit, keepKit, keepGun, gateKit, houseKit, bridgeKit, heightAt, FLOOR, ROOF, DRUM, LEAN, TOP, LOOKS, castleLook } from './models-castle.js';
import { casemateKit, storeKit } from './wall3d.js';
import { DEF_KEYS, defModel, mountKit, ftruckKit, acarKit, staffKit, motoKit, locoKit, locoDKit, boxcarKit, ammocarKit, flatcarKit } from './models-ground.js';
import { simpleTank, simpleDef, simpleRv, simpleShip, simpleSub } from './models-simple.js';
import { createHaze } from './haze.js';
import { createLand, landGeos } from './land.js';
import { shapePlace } from './place.js';
import { createTracks } from './tracks3d.js';
import { createConvoy } from './convoy3d.js';
import { createLanding } from './landing3d.js';
import { createBroadside } from './broadside3d.js';
import { createLeviathan } from './leviathan3d.js';
import { createFinale } from './finale3d.js';
import { createColossusFilm } from './colossus-film3d.js';
import { shapeCoast, coastSegs } from './coast.js';
import { shapeWinter, winterSegs } from './winter.js';
import * as gorgeShape from './gorge.js';
import { createGorge } from './gorge3d.js';
import { createSnow } from './snow3d.js';
import { shapeNight, nightSegs, nightParams } from './night.js';
import { createNight } from './night-scenes.js';
import { siteHeight } from './sites.js';
import { coverGeo } from './coast3d.js';
import { shapeForest, forestSegs } from './forest.js';
import { createTower } from './tower3d.js';
import { createCoastWar } from './coastwar3d.js';
import { createWoods } from './woods3d.js';
import { createFortress } from './fortress3d.js';
import { townKit, townHeight, worksKit } from './models-fortress.js';
import { wardAt } from './hill.js';
import { createCanyon, CANYON_LOOKS, STYLES } from './canyon.js';
import { reshape } from './landform.js';
import { createChase } from './chase3d.js';
import { cityPlan } from './city.js';
import { createCity } from './city3d.js';
import { createGoliath } from './goliath3d.js';
import { createRebirth } from './rebirth3d.js';
import { createTitle } from './title3d.js';
import { createTitleMusic } from './title-music.js';
import { createStageMusic } from './stage-music.js'; import { createLevelScore, LEVELS } from './level-scores.js';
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
const LAND = qs.get('land') || document.documentElement.dataset.land; /* (feuervogel3D/index.html, the 3D game's own page, asks for the new land without a ?land=) */
const SHOWROOM = qs.has('showroom'); /* (the showroom: every 3D model so far on a turntable, showroom.js; no game played) */
/* what is remembered on this device (a browser may forbid it) */
function kept(k) { try { return localStorage.getItem('fv3.' + k); } catch { return null; } }
function keep(k, v) { try { localStorage.setItem('fv3.' + k, v); } catch { /* (then for this visit only) */ } }
const opt = {
  level: clamp(parseInt(qs.get('level') || '1', 10) || 1, 1, 6),
  tex: qs.get('tex') === 'smooth' ? 'smooth' : 'pixel',
  water: qs.get('water') === 'painted' ? 'painted' : 'north', /* (the sea of levels 1 to 5: water.js, or the painted one under a tinted sheet) */
  quality: ['high', 'medium', 'low'].includes(qs.get('quality')) ? qs.get('quality') : 'auto',
  bloom: qs.get('bloom') !== '0', shadows: qs.get('shadows') !== '0', clouds: qs.get('clouds') !== '0',
  land: LAND in CANYON_LOOKS || LAND === 'journey' ? LAND : null, style: STYLES.includes(qs.get('style')) ? qs.get('style') : 'relief', /* (?land=journey: five kinds of land one after the other; ?style= how it is drawn) */ /* (?land=red, pale or dusk: the new landscape, a proof on level 2's pass: landform.js, canyon.js) */
  at: Math.max(0, parseInt(qs.get('at') || '0', 10) || 0), /* (?at=3000: start that far along the level) */
  daily: /^\d{4}-\d\d-\d\d$/.test(qs.get('daily') || '') ? qs.get('daily') : null, kit: /^[a-z]+$/.test(qs.get('kit') || '') ? qs.get('kit') : null, /* (?daily=2026-12-24&kit=desert: that day's Daily Sortie, or its desert) */
  loop: qs.get('loop') === '2' ? 1 : 0, /* (?loop=2: the Campaign's second loop, where The Moth flies) */
  raven: qs.get('raven') === 'steel' ? 'steel' : 'orb', /* (?raven=steel: the Raven Prototype's other look, bare steel without the caught power orbs) */
  god: qs.get('god') === '1', sound: qs.get('sound') !== '0', paused: false, fast: false, fps: qs.get('fps') === '1',
  models: ['simple', 'detailed'].includes(qs.get('models')) ? qs.get('models') : kept('models') === 'simple' ? 'simple' : 'detailed', /* (the small things, tanks, ground defences, boats and road vehicles: ?models=simple, models-simple.js, or detailed; remembered when chosen in the menu) */
  letters: qs.has('letters') ? qs.get('letters') === '1' : kept('letters') === '1', /* (a letter in each weapon ball in place of the small weapon: for who cannot tell the colours apart, or on a small screen; remembered) */
};

/* ================= the lag recorder (record.js): Menu, Lag recorder, or the R key */
const lagRec = createRecorder(() => {
  const c = renderer.domElement, gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info');
  return { programs: renderer.info.programs.length, textures: renderer.info.memory.textures, quality: QUALITY[quality].name, scroll: info ? info.scroll : 0, level: curLevel, size: c.width + 'x' + c.height, get device() { return navigator.userAgent + ' | ' + gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) + ' | screen ' + screen.width + 'x' + screen.height + ' at ' + devicePixelRatio + ', water ' + (opt.water) + ', bloom ' + opt.bloom + ', shadows ' + opt.shadows; } };
});
/* a map of model kits, each built when its kind first comes: the recorder notes it */
class KitMap extends Map { constructor(name) { super(); this.name = name; } set(k, v) { if (this.name) lagRec.note('model ' + this.name + ' ' + k); return super.set(k, v); } }

/* the detailed and the simple models of the small things are kept side by side: a kit's place in its map */
const simple = () => opt.models === 'simple', kitId = key => simple() ? key + '~' : key;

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
const worldPass = new RenderPass(scene, camera); composer.addPass(worldPass);
/* the balance of the effects: only what is brighter than BLOOM.at glows. White paint in full light and a hit (models.js, HIT) stay below it; fire, sparks, flames and a shot's bright core are above.
   `overlay`: the marks'; `day`, `night`: how much of the sun the shots take and how much they shine by themselves; `beam`: the bosses' beams, by day and by night; `bolt`: the player's great laser and lightning; `mine`: as `day` and `night`, for the player's own shots, whose white cores are to glow (the enemy's never); the point lights' powers are given where a blast is made */
const BLOOM = { strength: 0.35, radius: 0.45, at: 1, snow: 1.35 }, GAIN = { overlay: 0.95, day: [0.5, 0.36], night: [1, 0.62], beam: [1, 1.35], bolt: [0.95, 0.85], mine: [[0.52, 0.76], [0.85, 1.05]] };
const bloom = new UnrealBloomPass(new THREE.Vector2(2, 2), BLOOM.strength, BLOOM.radius, BLOOM.at);
composer.addPass(bloom);
composer.addPass(new OutputPass());

const hemi = new THREE.HemisphereLight(0xc8dcff, 0x4a3a2a, 1.1);
const sun = new THREE.DirectionalLight(0xfff0d8, 2.4);
sun.castShadow = true; lightShadows(THREE.Object3D); manyShadows(THREE.InstancedMesh, () => new THREE.MeshDepthMaterial());
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -300, right: 300, top: 340, bottom: -340, near: 10, far: 1400 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.6;
scene.add(hemi, sun, sun.target);
/* a pool of point lights for blasts (a fixed count: no shader rebuilds) */
const flashes = [];
for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffa040, 0, 170, 1.6); scene.add(l); flashes.push({ l, t: 1, life: 1, i0: 0 }); }
function flash(x, wy, alt, power, life, color) {
  let f = flashes[0]; for (const q of flashes) if (q.t >= q.life) { f = q; break; } else if (q.life - q.t < f.life - f.t) f = q;
  f.l.position.set(X3(x), alt + 16, wy); f.l.color.set(color || 0xffa040); f.t = 0; f.life = life; f.i0 = power;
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
  canyon: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, flatShading: true, envMapIntensity: 0.35 }),
  leaf: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, envMapIntensity: 0.3 }), /* (level 1's coast: smooth, with normals of its own) */
  tree: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, flatShading: true }),
  hull: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35, flatShading: true, side: THREE.DoubleSide }),
};
const G = { blob: new THREE.IcosahedronGeometry(1, 0), cone: new THREE.ConeGeometry(1, 2.6, 6).translate(0, 0.9, 0) };
for (const g of [G.blob, G.cone]) g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); /* (land.js's trees have parts of their own colour; these are plain) */
/* the player's ship: one of the Feuervogel's versions (models-ship.js: `key`, or ?ship=), nose at -z, in the sprite's size and place; the engines' flames at its nozzles */
/* the laser's charge, shown on the ship itself (the 2D game's ring round it is left out: AIM). The orb in its middle powers the ship and its weapons (the owner): as the laser charges, the teal lines go dark and
   the orb's light runs out along them to the beak, the wing tips and the tail, its halo growing; ready, all of it flares once, softly, then breathes slowly. Overheated, the lines are dark and the orb is dim.
   chargeU: the orb's x and z, how far the light has come (0 to 1), how bright it is; chargeDim: how dark the lines it has not reached are */
const chargeU = { value: new THREE.Vector4(0, 0, 0, 0) }, chargeDim = { value: 0 }; let chargedAt = -1;
function chargeLit(mat) {
  if (mat.userData.charge) return; mat.userData.charge = true;
  mat.onBeforeCompile = s => { s.uniforms.uCharge = chargeU; s.uniforms.uDim = chargeDim; s.vertexShader = 'varying vec2 vShip;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvShip = (modelMatrix * vec4(position, 1.)).xz;');
    s.fragmentShader = 'uniform vec4 uCharge; uniform float uDim; varying vec2 vShip;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 q = diffuseColor.rgb; float teal = smoothstep(.02, .12, q.g - q.r * 1.4) * smoothstep(-.05, .05, q.g - q.b * .9), at = distance(vShip, uCharge.xy) / 19., front = uCharge.z * 1.2, lit = smoothstep(front, front - .2, at), dark = 1. - teal * (1. - lit) * .75 * uDim;
        diffuseColor.rgb *= dark; totalEmissiveRadiance *= dark; totalEmissiveRadiance += vec3(.08, .8, .62) * teal * uCharge.w * lit; }`); };
  mat.customProgramCacheKey = () => 'shipCharge';
}
function playerModel(key = FORMS[qs.get('ship')] ? qs.get('ship') : STANDARD) {
  const g = new THREE.Group(), body = new THREE.Group(), K = FORMS[key].make(B.shipSprite()), mesh = new THREE.Mesh(K.geo, K.mat); g.add(body); chargeLit(K.mat);
  mesh.castShadow = true; mesh.receiveShadow = false; body.add(mesh); if (K.eyes) body.add(new THREE.Mesh(K.eyes, K.eyeMat)); if (K.glow) body.add(new THREE.Mesh(K.glow, K.glowMat));
  const fl = K.flames.map(([x, y, z, k]) => { const c = new THREE.Mesh(new THREE.ConeGeometry(1.1 * k, 7 * k, 8).rotateX(Math.PI / 2).translate(0, 0, 3.5 * k), M.flame); c.position.set(x, y, z); body.add(c); return c; });
  const moving = (K.moving || []).map(({ geo, at, ...o }) => { const m = new THREE.Mesh(geo, K.mat); m.position.set(...at); m.userData = o; m.castShadow = true; body.add(m); return m; });
  g.userData = { body, flames: fl, moving, pose: K.pose && (s => K.pose(moving, K.mat, s)) };
  return g;
}

/* ================= particles: fire (additive) and smoke */
let warming = false; /* (warmUp draws everything once: also what is empty then) */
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
  /* (k: how much of a step: less than 1 in slow motion, colossus-film3d.js) */
  step(dz, flow = 0, k = 1) {
    const ps = this.p;
    for (let i = ps.length - 1; i >= 0; i--) { const q = ps[i]; q.t += k; if (q.t >= q.life) { ps.splice(i, 1); continue; } const d = k === 1 ? q.drag : q.drag ** k; q.x += q.vx * k; q.y += q.vy * k; q.z += q.vz * k; q.vx *= d; q.vy = q.vy * d + q.rise * k; q.vz *= d; q.z += q.air ? dz : flow; }
  }
  write() {
    const ps = this.p, n = ps.length;
    for (let i = 0; i < n; i++) {
      const q = ps[i], f = q.t / q.life, c = q.c(f);
      this.pos[i * 3] = q.x; this.pos[i * 3 + 1] = q.y; this.pos[i * 3 + 2] = q.z;
      this.col[i * 4] = c[0]; this.col[i * 4 + 1] = c[1]; this.col[i * 4 + 2] = c[2]; this.col[i * 4 + 3] = c[3];
      this.size[i] = lerp(q.s0, q.s1, f);
    }
    const g = this.pts.geometry; g.setDrawRange(0, n); this.pts.visible = n > 0 || warming; if (n) for (const k of ['position', 'color', 'size']) { const a = g.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } /* (only what is in use is sent) */
  }
}
const fire = new Particles(2400, true), smoke = new Particles(1600, false);
const fireCol = f => f < 0.18 ? [2, 1.35, 0.6, 0.8] : f < 0.5 ? [2, 0.8, 0.2, 0.9 - (f - 0.18)] : [1.4, 0.36, 0.1, Math.max(0, 1.2 * (1 - f))];
const ballCol = f => [1.1, 0.5, 0.14, 0.6 * (1 - f)];
const sparkCol = f => [3, 1.7, 0.6, 1 - f];
const seekCol = f => [1.7, 0.4, 0.95, 0.75 * (1 - f)];
const smokeCol = night => f => night ? [0.06, 0.06, 0.08, 0.7 * (1 - f)] : [0.16, 0.14, 0.13, 0.62 * (1 - f) * Math.min(1, f * 6)];
const foamCol = f => [0.85, 0.9, 0.95, 0.55 * (1 - f)];

/* ================= the game, in a hidden frame */
const loadEl = document.getElementById('loading'), loadText = document.getElementById('loadText');
const frame = document.createElement('iframe');
frame.title = 'the game (hidden: this page draws it)'; frame.setAttribute('aria-hidden', 'true'); frame.tabIndex = -1;
frame.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;z-index:-1;pointer-events:none;';
stage.appendChild(frame);
let B = null;              /* the bridge, once the game is up */
/* What the player's weapons hit. The shots fly 36 px up, the ground targets stand below them, and the view leans: at the top of the screen a bunker is seen some 15 px
   lower than where the flat game has it, and shots passed over it. So in this page's copy of the game every weapon that is aimed or flies (shots, seekers, laser, Arc)
   meets a target where it is SEEN from the shots' height: fvSeen(e, x, y, part), set up in seenAt below. The 2D game keeps its own test */
const AIM = [
  /* (and each hit is reported: bridge.js, fvHit) */
  ["world.parts.push({ kind: 'spark', layer: 'a', x: s.x, y: s.y, vx: rnd(-0.6, 0.6), vy: rnd(-0.8, 0), life: 7, max: 7, col: '#fff2a8' });", "world.parts.push({ kind: 'spark', layer: 'a', x: s.x, y: s.y, vx: rnd(-0.6, 0.6), vy: rnd(-0.8, 0), life: 7, max: 7, col: '#fff2a8' }); window.fvHit(s);"],
  ['if (c > 8 && !beam && overheatT === 0) {', 'if (false) {'], /* (not an aim: the laser's charge ring, shown on the ship instead: chargeLit) */
  ['if (Math.abs(s.x - e.x) < e.hw + s.w / 2 && Math.abs(s.y - e.y) < e.hh + s.h / 2) {', 'const sn = fvSeen(e, e.x, e.y); if (Math.abs(s.x - sn[0]) < e.hw + s.w / 2 && Math.abs(s.y - sn[1]) < e.hh + s.h / 2) {'],
  ['if (Math.abs(s.x - e.x - p.ox) < p.hw + s.w / 2 && Math.abs(s.y - e.y - p.oy) < p.hh + s.h / 2) { hitPart = p; break; }', 'const sn = fvSeen(e, e.x + p.ox, e.y + p.oy, p); if (Math.abs(s.x - sn[0]) < p.hw + s.w / 2 && Math.abs(s.y - sn[1]) < p.hh + s.h / 2) { hitPart = p; break; }'],
  ['return p ? [e.x + p.ox, e.y + p.oy] : null; }\n  return [e.x, e.y];', 'return p ? fvSeen(e, e.x + p.ox, e.y + p.oy, p) : null; }\n  return fvSeen(e, e.x, e.y);'],
  ['(e.x - s.x) ** 2 + (e.y - s.y) ** 2 < r * r) { svDmgW', '(q => (q[0] - s.x) ** 2 + (q[1] - s.y) ** 2)(fvSeen(e, e.x, e.y)) < r * r) { svDmgW'],
  ['Math.abs(e.x + pt.ox - bx) < pt.hw + half && e.y + pt.oy < top', 'Math.abs(fvSeen(e, e.x + pt.ox, e.y + pt.oy, pt)[0] - bx) < pt.hw + half && e.y + pt.oy < top'],
  ['else if (Math.abs(e.x - bx) < e.hw + half) {', 'else if (Math.abs(fvSeen(e, e.x, e.y)[0] - bx) < e.hw + half) {'],
  ['if (Math.abs(x - e.x - q.ox) < q.hw + 1.5 && Math.abs(y - e.y - q.oy) < q.hh + 2)', 'const sn = fvSeen(e, e.x + q.ox, e.y + q.oy, q); if (Math.abs(x - sn[0]) < q.hw + 1.5 && Math.abs(y - sn[1]) < q.hh + 2)'],
  ['if (e.y < 4 || Math.abs(x - e.x) >= e.hw + 1.5 || Math.abs(y - e.y) >= e.hh + 2) continue;', 'if (e.y < 4 && !e.reach) continue; const sn = fvSeen(e, e.x, e.y); if (Math.abs(x - sn[0]) >= e.hw + 1.5 || Math.abs(y - sn[1]) >= e.hh + 2) continue;'],
  ['const t = e.hw > 10 ? { e, x, y } : { e, x: e.x, y: e.y };', 'const t = e.hw > 10 ? { e, x, y } : { e, x: sn[0], y: sn[1] };'],
  ['const x = e.x + q.ox, y = e.y + q.oy; if (y >= 4 && y < p.y - 16) near.push(', 'const [x, y] = fvSeen(e, e.x + q.ox, e.y + q.oy, q); if (y >= 4 && y < p.y - 16) near.push('],
  ['if (e.y >= 4 && e.y < p.y - 16) near.push({ e, x: e.x, y: e.y, low:', 'const sn = fvSeen(e, e.x, e.y); if ((e.y >= 4 || e.reach) && sn[1] < p.y - 16) near.push({ e, x: sn[0], y: sn[1], low:'],
  ['const d = Math.hypot(e.x - cur.x, e.y - cur.y); if (d < bd) { bd = d; nb = { e, x: e.x, y: e.y }; }', 'const sn = fvSeen(e, e.x, e.y), d = Math.hypot(sn[0] - cur.x, sn[1] - cur.y); if (d < bd) { bd = d; nb = { e, x: sn[0], y: sn[1] }; }'],
  /* what stands just above the flat game's top edge is in sight here. Where the view stands still it can be hit too (e.reach: bridge.js, laReach) */
  ["(e.y < 4 && e.type !== 'boss')", "(e.y < 4 && !e.reach && e.type !== 'boss')"],
  ['(e.y > top || e.y < 4)', '(e.y > top || e.y < 4 && !e.reach)'],
  ["used.has(e) || e.y < 4) continue;", "used.has(e) || e.y < 4 && !e.reach) continue;"],
];
/* offline play: once the game runs, the site's service worker (sw.js) stores all it needs on the device; next time it starts without a network too */
function keepOffline() {
  if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return;
  navigator.serviceWorker.register(new URL('../../sw.js', document.baseURI).href).then(() => navigator.serviceWorker.ready).then(r => { if (navigator.onLine !== false) r.active.postMessage({ keep3d: true }); }).catch(() => {});
}
async function bootGame() {
  const get = u => fetch(u, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(u + ': ' + r.status); return r.text(); });
  let g, bridge, rules, rules2, cityRules;
  try { let night; [g, bridge, night, rules, rules2, cityRules] = await Promise.all([get('../../index.html'), get('./bridge.js'), get('./night-rules.js'), get('./gorge-rules.js'), get('./winter-rules.js'), get('./bridge-city.js')]); bridge = bridge.replace('/* NIGHT RULES */', () => night); }
  catch (e) { loadText.textContent = 'CANNOT LOAD THE GAME: ' + e.message; return; }
  gameStyle(g); /* (its font and its panel frame, for the menu) */
  const swap = (a, b) => { if (!g.includes(a)) console.warn('3D demo: not found in the game:', a); g = g.replace(a, () => b); };
  swap('const LB_TEST = location.protocol', 'const LB_TEST = true || location.protocol'); /* (a test build: the hook, and nothing goes to the leaderboard) */
  swap('(e.castle ? AX(112) : 112)', 'AX(112)'); /* (the Ravens\' duel swings round the middle of this wider world; bridge.js brings the prototypes in there) */
  /* the game paints its ground (still wanted here for its colours) in bands of 16 rows and more, each a hitch on a phone: here in bands of 4, a few a frame, there is time enough before it comes into view */
  swap('Math.max(rows, 16)', 'Math.max(rows, 4)'); swap('lowFX ? 1.6 : 2.6', '1.2');
  for (const [a, b] of AIM) { if (!g.includes(a)) console.warn('3D demo: not found in the game:', a); g = g.split(a).join(b); }
  const base = new URL('../../', document.baseURI).href;
  const tail = `<script>(function go() { if (!window.__sf) { setTimeout(go, 50); return; } window.__sf(${JSON.stringify(bridge).replace(/<\//g, '<\\/')}); window.__sf(${JSON.stringify(rules).replace(/<\//g, '<\\/')}); window.__sf(${JSON.stringify(rules2).replace(/<\//g, '<\\/')}); window.__sf(${JSON.stringify(cityRules).replace(/<\//g, '<\\/')}); })();<\/script>`;
  g = g.replace('<head>', () => `<head><base href="${base}"><script>window.fvSeen = (e, x, y) => [x, y];<\/script>`).replace(/<\/body>(?![\s\S]*<\/body>)/, () => tail + '</body>');
  frame.srcdoc = g;
  loadText.textContent = 'STARTING THE GAME';
  await new Promise(res => { const t = setInterval(() => { const w = frame.contentWindow; if (w && w.FV3B && w.FV3B.ready) { clearInterval(t); res(); } }, 50); });
  B = frame.contentWindow.FV3B; frame.contentWindow.fvSeen = seenAt; frame.contentWindow.fvPart = levPart; frame.contentWindow.fvPose = levPose; frame.contentWindow.fvTower = towSeen; frame.contentWindow.fvGol = goliath.at; B.cityPlan = cityPlan; /* (level 6's new city) */
  if (B.warn.length) console.warn('3D demo bridge:', B.warn);
  setTimeout(keepOffline, 4000); /* (not while the first level is being built) */
  if (SHOWROOM) return;
  hud.setArt(B.uiArt());
  startLevel(opt.level);
}

/* ================= world state */
const groundRoot = new THREE.Group(), playRoot = new THREE.Group(); scene.add(groundRoot, playRoot);
const shoreField = seaField(), sea = { wind: 0, rings: [] }; /* (the sea of levels 1 to 5: the wind 0 .. 1, the rings { x, z, gf } of what fell in) */
const northOn = () => !!sea.on, northAt = (x, wy) => !!sea.on && (curLevel === 1 || !!shoreAt(x, wy)), ownSea = () => curLevel === 1 || (curLevel < 6 && !!(canyon && canyon.land)), /* (levels with this sea: 1, and the new lands of 2 to 5) */ wakes = makeWakes(); /* (the ships' wakes on it: wake.js) */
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
  cards.clear(); covers.clear(); boss3 = fort3 = rail3 = castle3 = wolf3 = sky3 = null; casU.value.set(0, 0, 0); yards.clear(); ravens.clear(); swings.clear(); smalls.clear(); talons.length = 0; talonItems.clear(); troopMen.clear(); troopFell.clear(); troopKind.clear(); docks.length = 0; dustP.clear(); spotsOff(); clouds.length = 0; wakes.clear(); fire.clear(); smoke.clear();
  if (ship) playRoot.add(ship);
  if (carrier3) { carrier3.grp.visible = false; playRoot.add(carrier3.grp); } /* (built once, kept for the next level 1) */
  cvGuns.clear(); planes.clear(); tanks.clear(); trains.clear(); boats.clear(); defs.clear(); rvs.clear(); wrecks.length = 0; remains.reset();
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
/* how far the shore is at a place on the sea, 0 on land and on rivers */
const shoreAt = (x, wy) => { const p = -Math.floor(wy / CH); return shoreField.at(p, clamp(Math.round(x / 2), 0, GW - 1), clamp(Math.floor((wy + p * CH) / 2), 0, 31)); };
/* takes land of less than 14 cells (56 square px) in the sea out of m */
function specks(m, open) {
  const seen = new Uint8Array(m.length); for (let s = 0; s < m.length; s++) { if (seen[s] || !m[s] || !open[s]) continue; const L = [s]; seen[s] = 1; let keep = false;
    for (let k = 0; k < L.length; k++) { const o = L[k], i = o % GW; if (!open[o] || o < GW || o >= m.length - GW) keep = true; for (const [n, ok] of [[o - 1, i > 0], [o + 1, i < GW - 1], [o - GW, o >= GW], [o + GW, o < m.length - GW]]) if (ok && !seen[n] && m[n]) { seen[n] = 1; if (open[n]) L.push(n); else keep = true; } }
    if (!keep && L.length < 14) for (const o of L) m[o] = 0; }
}
/* what is not open sea in chunk p, for the shore field: level 1 as painted; the new lands say it themselves (canyon.seaAt); else what the plan calls sea and is not painted over (a pier, a rig) */
function shoreOf(p, R) {
  if (curLevel === 1 || !R) return R && R.land; if (R.shore) return R.shore; const m = R.shore = new Uint8Array(GW * 32), wy0 = -p * CH;
  for (let j = 0; j < 32; j++) for (let i = 0; i < GW; i++) { const q = j * GW + i, s = canyon && canyon.seaAt(Math.min(W - 1, i * 2), wy0 + j * 2); m[q] = s === null || s === undefined ? (R.open[q] ? R.land[q] : 1) : s ? 0 : 1; }
  if (curLevel === 2) specks(m, R.open); /* (posts and obstacles in the shallows are too small for a surf of their own) */
  return m;
}
/* a chunk's heights before blurring, one per 2 x 2 px cell, 32 rows: base and canopy */
function rawHeights(p, px) {
  const n = GW * 32, base = new Float32Array(n), can = new Float32Array(n), land = new Uint8Array(n), open = new Uint8Array(n); /* (land: painted as land, a pier too, for the sea; open: the plan's sea, or water before the plan begins) */
  const ci = B.chunkInfo(p), PL = ci && ci.plan ? B.plan() : null, wy0 = -p * CH, whole = B.plan();
  for (let j = 0; j < 32; j++) {
    const ly = j * 2, wy = wy0 + ly;
    let P = null, py = 0; const before = !!whole && whole.planY0 - wy < 0;
    if (PL) { py = PL.planY0 - wy; P = PL.plan; if (py >= P.L && P.arena) { py -= P.arena.y0 || 0; P = P.arena; } if (py < 0 || py >= P.L || !P.K) P = null; }
    for (let i = 0; i < GW; i++) {
      const x = Math.min(W - 1, i * 2), o = (ly * W + x) * 4, r = px[o], g = px[o + 1], b = px[o + 2], q = j * GW + i, lum = (r + g + b) / 765;
      land[q] = !(b > r + 14 && b >= g - 6) && r + g + b < 600 ? 1 : 0;
      if (P) {
        const k = P.K[py * P.W + x];
        base[q] = KH[k]; if (KH[k] > 0) land[q] = 1; if (k === KK.SEA || k === KK.SURF) open[q] = 1;
        can[q] = k === KK.WOOD || (curLevel !== 1 && !lvNight && KH[k] > 0 && g > r + 4 && g >= b && r + g + b < 260) ? 0.6 + lum : 0;
      } else if (lvNight) { const wat = before && ownSea(); base[q] = wat ? -6 : 2; if (wat) open[q] = 1; }
      else {
        const wat = b > r + 14 && b >= g - 6;
        base[q] = wat ? -6 : 2.2; if (before) open[q] = 1;
        if (curLevel !== 1 && !wat && g > r + 4 && g >= b && r + g + b < 260) can[q] = 0.6 + lum;
        if (!wat && Math.abs(r - g) < 12 && Math.abs(g - b) < 14 && r + g + b > 240 && r + g + b < 560) base[q] += 2.5;
      }
    }
  }
  return { base, can, land, open };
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
    if ((curLevel === 1 || (curLevel === 2 && ownSea())) && out[j * GW + i] < 1 && (j < 32 ? Bc : C).land[(j % 32) * GW + i]) out[j * GW + i] = 1; /* (what is painted as shore or pier stands out of the opaque sea) */
  }
  return out;
}
/* the height at a world point, from the built chunks (0 where none is built) */
function hAt(x, wy) {
  if (city.on) return city.hAt(x, wy);
  if (tower.up) return tower.hAt(x);
  if (castle3) { const h = castleAt(x, wy); if (h !== null) return h; }
  if (gorge3.state) { const h = gorge3.hAt(x, wy); if (h !== null) return h; }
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
function* terrainSteps(p, Hh) { /* (in parts, as chunkSteps) */
  const wy0 = -p * CH, ni = (W + 2 * XPAD) / 2 + 1, nj = 33, pos = new Float32Array(ni * nj * 3), nor = new Float32Array(ni * nj * 3), uv = new Float32Array(ni * nj * 2), idx = [], bed = [];
  const hh = (i, j) => { let x = i * 2 - XPAD; if (x < 0) x = -x; if (x > W) x = 2 * W - x; return Hh[clamp(j, 0, 32) * GW + clamp(Math.round(x / 2), 0, GW - 1)]; };
  for (let j = 0; j < nj; j++) { if (j === 11 || j === 22) yield; for (let i = 0; i < ni; i++) {
    const x = i * 2 - XPAD, q = j * ni + i, h = hh(i, j);
    pos[q * 3] = X3(x); pos[q * 3 + 1] = h; pos[q * 3 + 2] = wy0 + j * 2;
    const dx = hh(i + 1, j) - hh(i - 1, j), dy = hh(i, j + 1) - hh(i, j - 1), l = Math.hypot(dx / 4, 1, dy / 4);
    nor[q * 3] = -dx / 4 / l; nor[q * 3 + 1] = 1 / l; nor[q * 3 + 2] = -dy / 4 / l;
    uv[q * 2] = x / W; uv[q * 2 + 1] = 1 - (j * 2) / CH;
  } }
  yield;
  for (let j = 0; j < nj - 1; j++) for (let i = 0; i < ni - 1; i++) { const a = j * ni + i, b = a + 1, c = a + ni, d = c + 1; let x = i * 2 - XPAD; if (x < 0) x = -x; if (x > W) x = 2 * W - x;
    const under = curLevel === 1 && Math.max(pos[a * 3 + 1], pos[b * 3 + 1], pos[c * 3 + 1], pos[d * 3 + 1]) < -0.3 && shoreField.at(p, clamp(x >> 1, 0, GW - 1), j) > 8; (under ? bed : idx).push(a, c, b, b, c, d); }
  yield; const land = idx.length; for (const v of bed) idx.push(v); /* (the open sea's bed last: the opaque sea hides it, so it need not be drawn) */
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeBoundingSphere(); g.userData.land = land; return g;
}
/* leave out the sea bed under the opaque sea */
function seaBed(rec) { const g = rec.ter.geometry; g.setDrawRange(0, northOn() ? g.userData.land ?? Infinity : Infinity); }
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
/* the new land's buildings are models (sites.js, village.js), a chunk's in a mesh of their own. The heights differ from house to house, so a packed block steps up and down */
const isVillage = (it, wy) => !!canyon && !!(canyon.land && canyon.land.place) && canyon.over(wy);
function chunkVillage(p) {
  const PL = B.plan(), wy0 = -p * CH, out = []; if (!PL || !canyon) return out;
  for (const it of [...(PL.plan.items || []), ...(PL.plan.built || [])]) { const wy = PL.planY0 - it.y0 - it.h + 1, cy = wy + it.h / 2; if (it.gone || it.t === 'gone' || !(it.w > 1 && it.h > 1) || cy < wy0 || cy >= wy0 + CH || !isVillage(it, cy)) continue; out.push({ x0: it.x0, wy0: wy, w: it.w, h: it.h, ht: siteHeight(it), y: Math.max(0.6, hAt(it.x0 + it.w / 2, cy)), it, fell: B.isDown(it) === 2, hurt: B.isDown(it) === 1, gun: (PL.plan.slots || []).some(s => s.on === 'roof' && s.x > it.x0 && s.x < it.x0 + it.w && s.y > it.y0 && s.y < it.y0 + it.h) }); }
  return out;
}
/* the houses the plan has burning: small flames low between the walls and thin smoke; a house that just fell smokes for a while */
let villageGf = 0;
/* a gun on a roof: how high the roof is */
function roofGun(x, wy) { for (const k of [0, 1, -1]) { const rec = chunks.get(-Math.floor(wy / CH) + k); if (rec && rec.village) for (const b of rec.village.list) if (b.gun && !b.fell && x > b.x0 && x < b.x0 + b.w && wy > b.wy0 && wy < b.wy0 + b.h) return b.y + b.ht; } return 0; }
function villageFires() {
  const gf = info.gf; if (gf === villageGf || gf % 4) return; villageGf = gf;
  const PL = B.plan(); if (canyon && canyon.land && canyon.land.place && PL) for (const f of PL.plan.fires || []) if (f.item < 0) { const wy = PL.planY0 - f.y, sy = wy + info.scroll; if (sy < -50 || sy > view.H + 20) continue; const x = X3(f.x) + rnd(-2, 2), y = hAt(f.x, wy) + 1.5, z = wy + rnd(-2, 2); fire.add({ x, y, z, vx: rnd(-0.03, 0.03), vy: rnd(0.1, 0.24), vz: rnd(-0.05, 0), life: rnd(18, 32), s0: rnd(3.5, 6), s1: 1, c: fireCol, drag: 0.98 }); if (gf % 12 === 0) smoke.add({ x, y: y + 5, z, vx: rnd(0.05, 0.16), vy: rnd(0.14, 0.26), vz: rnd(-0.06, 0.02), life: rnd(80, 120), s0: 5, s1: rnd(16, 26), c: villageSmoke, drag: 0.99 }); }
  for (const rec of chunks.values()) if (rec.village) for (const b of rec.village.list) { const lit = b.it.fire && !b.fell || b.it.burn && !b.fell || b.lit > gf, sy = b.wy0 + info.scroll; if (!lit && !(b.till > gf) || sy < -50 || sy > view.H + 20) continue;
    const x = X3(b.x0 + b.w * rnd(0.3, 0.7)), z = b.wy0 + b.h * rnd(0.3, 0.7); if (lit) fire.add({ x, y: b.y + 2, z, vx: rnd(-0.03, 0.03), vy: rnd(0.08, 0.2), vz: rnd(-0.05, 0), life: rnd(16, 28), s0: rnd(3, 5.5), s1: 1, c: fireCol, drag: 0.98 });
    if (gf % 12 === 0) smoke.add({ x, y: b.y + 6, z, vx: rnd(0.05, 0.16), vy: rnd(0.12, 0.24), vz: rnd(-0.06, 0.02), life: rnd(70, 110), s0: 4, s1: rnd(14, 22), c: villageSmoke, drag: 0.99 }); }
}
const villageSmoke = f => [0.2, 0.175, 0.155, 0.34 * (1 - f) * Math.min(1, f * 5)];
/* the buildings whose middle is in chunk p: the plan's (in plan chunks) and the older ground's houses */
function chunkBuildings(p, px) {
  const wy0 = -p * CH, out = [], ci = B.chunkInfo(p);
  const colAt = (x, wy) => { const ly = clamp(Math.floor(wy - wy0), 0, CH - 1), o = (ly * W + clamp(Math.floor(x), 0, W - 1)) * 4; return [px[o] / 255, px[o + 1] / 255, px[o + 2] / 255]; };
  if (ci && ci.plan) {
    const PL = B.plan();
    if (PL) for (const it of PL.plan.items || []) {
      if (it.t === 'gone' || it.gone || !(it.w > 1 && it.h > 1)) continue;
      const wy = PL.planY0 - it.y0 - it.h + 1, cy = wy + it.h / 2; if (cy < wy0 || cy >= wy0 + CH) continue;
      if (isVillage(it, cy)) continue;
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
/* the new landscape (?land=) */
const canyon = opt.land ? createCanyon({ W, XPAD, CH, clamp, wall: M.canyon, leaf: M.leaf, K: () => KK || B.K(), hAt, chunks: () => chunks }, opt.land === 'journey' ? 'red' : opt.land, opt.style) : null;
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
/* the game's painted ground where it still shows on the new land (streets, quays, the beach): its pixels are smoothed away and its edges kept. Every point takes the mean of the calmest of the four squares it is a corner of
   (a Kuwahara filter); only where paint shows */
function* soften(cv, p) { /* (in parts: see chunkSteps) */
  const R = 3, x2 = cv.getContext('2d'), F = canyon.field, PL = B.plan(); if (!F || !PL) return;
  const st = document.createElement('canvas'); st.width = W; st.height = CH + 2 * R; const g = st.getContext('2d', { willReadFrequently: true }), up = B.chunk(p + 1), dn = B.chunk(p - 1);
  if (up) g.drawImage(up, 0, CH - R, W, R, 0, 0, W, R); else g.drawImage(cv, 0, 0, W, 1, 0, 0, W, R);
  if (dn) g.drawImage(dn, 0, 0, W, R, 0, CH + R, W, R); else g.drawImage(cv, 0, CH - 1, W, 1, 0, CH + R, W, R);
  g.drawImage(cv, 0, R);
  const s = g.getImageData(0, 0, W, CH + 2 * R).data, out = x2.getImageData(0, 0, W, CH), d = out.data, row = y => { const j = Math.floor((PL.planY0 + p * CH - y - F.y0) / 2); return j < 0 ? -1 : Math.min(j, F.h - 1) * F.w; }; let any = false; /* (before the field begins: the open sea, all paint) */
  /* every square of (R + 1) x (R + 1) px is summed once (red, green, blue, the brightness squared), along the rows and then down: the four round a point are then only looked up. Square (i, j) begins at x = i - R, row j of the strip */
  const w = W + R, h = CH + R, n = (R + 1) * (R + 1), L4 = [0, 1, 2, 3].map(() => new Int32Array(w * (CH + 2 * R))), [Lr, Lg, Lb, Lv] = L4;
  for (let y = 0; y < CH + 2 * R; y++) for (let i = 0; i < w; i++) { let r = 0, a = 0, b = 0, v = 0; for (let u = i - R; u <= i; u++) { const o = (y * W + (u < 0 ? 0 : u >= W ? W - 1 : u)) * 4, l = s[o] + s[o + 1] + s[o + 2]; r += s[o]; a += s[o + 1]; b += s[o + 2]; v += l * l; } const q = y * w + i; Lr[q] = r; Lg[q] = a; Lb[q] = b; Lv[q] = v; }
  yield;
  const B4 = [0, 1, 2, 3].map(() => new Int32Array(w * h));
  for (let k = 0; k < 4; k++) { const A = L4[k], S = B4[k]; for (let q = 0; q < w * h; q++) S[q] = A[q] + A[q + w] + A[q + 2 * w] + A[q + 3 * w]; }
  const [Sr, Sg, Sb, Sv] = B4; yield;
  for (let y = 0; y < CH; y++) { if (y === CH / 2) yield; const j = row(y); for (let x = 0; x < W; x++) {
    if (j >= 0 && F.paint[j + (x >> 1)] <= 0.02) continue; any = true; let best = 1e9, t = 0;
    for (let q = 0; q < 4; q++) { const k = (y + (q & 2 ? R : 0)) * w + x + (q & 1 ? R : 0), m = Sr[k] + Sg[k] + Sb[k], e = Sv[k] - m * m / n; if (e < best) { best = e; t = k; } }
    const o = (y * W + x) * 4; d[o] = Sr[t] / n; d[o + 1] = Sg[t] / n; d[o + 2] = Sb[t] / n; } }
  if (any) x2.putImageData(out, 0, 0);
}
/* level 1's islands before the new coast: the game's paint is far brighter than that coast, so here it fades towards the same dry, dusty tones (the shallows, blue, stay as they are) */
const muted = () => curLevel === 1 && !!(canyon && canyon.land && canyon.land.coast);
function mutePx(s) { const d = new Uint8ClampedArray(s); for (let o = 0; o < d.length; o += 4) { const r = s[o], g = s[o + 1], b = s[o + 2]; if (b > r && b > g * 0.92) continue; const l = 0.3 * r + 0.59 * g + 0.11 * b, k = g > r ? 0.72 : 0.8; d[o] = (l + (r - l) * k) * 0.97 + (g > r ? 7 : 0); d[o + 1] = (l + (g - l) * k) * 0.92; d[o + 2] = (l + (b - l) * k) * 0.84; } return d; }
function mute(cv, px) { const x = cv.getContext('2d'), I = x.getImageData(0, 0, cv.width, cv.height); I.data.set(px || mutePx(I.data)); x.putImageData(I, 0, 0); }
function* chunkSteps(p) {
  const c = B.chunk(p); if (!c) return false; lagRec.note('ground ' + p);
  const cv = copyChunk(c), px = cv.getContext('2d').getImageData(0, 0, W, CH).data;
  const rv = c._rv | 0; if (!raw.has(p)) raw.set(p, rawHeights(p, px));
  yield;
  const above = B.chunk(p + 1); if (above && !raw.has(p + 1)) { raw.set(p + 1, rawHeights(p + 1, copyChunk(above).getContext('2d').getImageData(0, 0, W, CH).data)); yield; }
  if (ownSea()) { const a = raw.get(p + 1), b = raw.get(p - 1); const ci = B.chunkInfo(p); yield* shoreField.chunkSteps(p, shoreOf(p + 1, a), shoreOf(p, raw.get(p)), shoreOf(p - 1, b), curLevel === 1 && !(ci && ci.plan)); }
  yield;
  const newLand = canyon && canyon.chunkIn(p), dull = !newLand && muted(); let mpx = null; if (dull) { mpx = mutePx(px); yield; mute(cv, mpx); yield; } const soft = !!(canyon && canyon.land && canyon.land.place && !canyon.land.coast && B.chunkInfo(p) && B.chunkInfo(p).plan); if (soft) { yield* soften(cv, p); yield; }
  let h = chunkHeights(p); const tex = chunkTex(cv), old = h; if (soft) tex.magFilter = THREE.LinearFilter; if (newLand) { yield; h = canyon.heights(p, old, GW); }
  yield;
  const mat = newLand ? canyon.groundMat(tex) : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0 });
  if (lvNight && !newLand) { mat.emissiveMap = tex; mat.emissive = new THREE.Color(1, 1, 1); mat.emissiveIntensity = 0.75; }
  if (curLevel === 4 && !newLand) castleHole(mat);
  const grp = new THREE.Group(), ter = new THREE.Mesh(newLand ? yield* canyon.groundSteps(p, old, GW) : yield* terrainSteps(p, h), mat); ter.receiveShadow = true; ter.castShadow = !!newLand && canyon.casts(p); grp.add(ter);
  const rec = { wet: curLevel === 1 || (ownSea() && shoreOf(p, raw.get(p) || null)?.includes(0)), soft, dull, mpx, grp, ter, tex, cv, rv, h, old, mat, extra: [] }; if (!newLand) seaBed(rec);
  yield;
  if (curLevel === 1 || newLand) chunks.set(p, rec); /* (its heights known from here on: its buildings and plants stand on them) */
  const bl = chunkBuildings(p, px); yield;
  if (bl.length) {
    /* the roofs: this chunk and the ones above and below, stacked, so a roof that crosses a chunk line keeps its paint */
    const st = document.createElement('canvas'); st.width = W; st.height = CH * 3; const sx = st.getContext('2d');
    for (const [k, dy] of [[p + 1, 0], [p, CH], [p - 1, CH * 2]]) { const q = B.chunk(k); if (q) sx.drawImage(q, 0, dy); } if (dull) mute(st);
    const g = buildingsGeo(bl, -(p + 1) * CH, CH * 3);
    if (g) {
      const rt = chunkTex(st), rm = new THREE.MeshStandardMaterial({ map: rt, roughness: 0.85, metalness: 0 });
      if (lvNight) { rm.emissiveMap = rt; rm.emissive = new THREE.Color(1, 1, 1); rm.emissiveIntensity = 0.6; }
      const b = new THREE.Mesh(g, [rm, M.wall]); b.castShadow = b.receiveShadow = true; b.userData.list = bl; grp.add(b); rec.extra.push(rt, rm); rec.bld = b;
    }
  }
  yield;
  if (newLand) { const L = chunkVillage(p); if (L.length) { yield* canyon.buildingSteps(L); for (const b of L) { const d = B.isDown(b.it); if (d === 2) b.fell = true; if (d === 1) b.hurt = true; } /* (hit while they were being built) */ const m = new THREE.Mesh(canyon.buildings(L), canyon.matFor(M.canyon)); m.castShadow = m.receiveShadow = true; grp.add(m); rec.village = { m, list: L }; yield; } }
  if (curLevel === 1 && !newLand) { const w = land.build(p, px, c, rec); while (!w.next().done) yield; }
  else if (newLand) yield* canyon.props(p, rec);
  else { const tr = treesMesh(p, px, c); if (tr) { grp.add(tr); rec.trees = tr; } }
  chunks.set(p, rec); groundRoot.add(grp);
  return true;
}
function buildChunk(p) {
  if (job && job.p === p && !raw.has(p)) job = null; /* (begun, then its heights were dropped as the view moved on: begin again) */
  const j = job && job.p === p ? job.it : chunkSteps(p); if (job && job.p === p) job = null;
  let q; do q = j.next(); while (!q.done); return q.value;
}
let job = null; /* the chunk in work: { p, it } */
/* in play: one part of one chunk a frame, begun a chunk before it comes into view */
function groundWork() {
  if (city.on) { city.work(); return; }
  keepChunks(0);
  if (job && !(B.chunk(job.p) && raw.has(job.p))) job = null; /* (the view jumped on while it was being built) */
  if (!job) { const [lo, hi] = groundSpan(); for (let k = lo; k <= hi + 1; k++) if (!chunks.has(k) && B.chunk(k) && B.chunk(k + 1)) { job = { p: k, it: chunkSteps(k) }; break; } }
  if (job && job.it.next().done) job = null;
}
/* the chunks in view, first and last */
function groundSpan() { const sc = info.scroll; return [-Math.floor((view.H - sc + 80) / CH), -Math.floor((-sc - clamp(rig.b - rig.t - view.H, 0, 900) - 60) / CH)]; }
function dropChunk(p) {
  const c = chunks.get(p); if (!c) return;
  groundRoot.remove(c.grp);
  c.grp.traverse(o => { if (o.geometry && o.geometry !== G.blob && o.geometry !== G.cone && !landGeos.has(o.geometry)) o.geometry.dispose(); });
  c.mat.dispose(); c.tex.dispose(); for (const x of c.extra) x.dispose(); chunks.delete(p); raw.delete(p + 2);
}
/* keep the chunks round the view built; a chunk the game paints again (a crater, a burnt house) is copied again */
function keepChunks(budget) {
  if (city.on) { city.work(budget > 50); return; }
  if (tower.up) return; /* (the ground lies far below) */
  const [lo, hi] = groundSpan(), whole = budget > 0; let smoothed = false;
  for (const k of [...chunks.keys()]) if (k < lo - 1 || k > hi + 2) dropChunk(k);
  for (let k = lo; k <= hi; k++) {
    const rec = chunks.get(k), c = B.chunk(k);
    if (!rec) { if (budget > 0 && c && B.chunk(k + 1) && buildChunk(k)) budget--; continue; }
    if (c && (c._rv | 0) !== rec.rv) { rec.rv = c._rv | 0; rec.cv.getContext('2d').drawImage(c, 0, 0); if (rec.soft) rec.again = soften(rec.cv, k); else { if (rec.dull) mute(rec.cv); rec.tex.needsUpdate = true; } }
    /* (smoothed in parts, one chunk's a frame; the picture on the chip stays the old one until it is done) */
    if (rec.again && !smoothed) { smoothed = !whole; let q; do q = rec.again.next(); while (whole && !q.done); if (q.done) { rec.again = null; rec.tex.needsUpdate = true; } }
  }
}
/* a building of the new land that was shot down, or half (bridge.js, WORKS): its chunk's houses are built anew; what burns goes on burning (villageFires) */
function razed(e) { for (const rec of chunks.values()) { const b = rec.village && rec.village.list.find(q => q.it === e.it); if (!b) continue; const X = X3(e.x), n = Math.min(30, 8 + b.w * b.h / 40); if (e.k === 'raze') { b.fell = true; b.till = info.gf + (e.fuel ? 2400 : 900); b.lit = e.fuel ? info.gf + 1500 : 0; } else { b.hurt = true; b.till = info.gf + 2400; }
  for (let i = 0; i < (e.k === 'raze' ? n : 7); i++) { const u = X + rnd(-0.5, 0.5) * b.w, v = e.wy + rnd(-0.5, 0.5) * b.h; smoke.add({ x: u, y: b.y + rnd(1, b.ht * 0.6), z: v, vx: rnd(-0.5, 0.5), vy: rnd(0.1, 0.5), vz: rnd(-0.5, 0.5), life: rnd(40, 80), s0: rnd(4, 8), s1: rnd(12, 22), c: villageDust, drag: 0.95 }); } rec.village.stale = true; if (e.k === 'raze' && !b.it.sea) scar(b, e); return; } }
/* what the fall does to the ground: fuel and shells tear a crater into the land (chase3d.js digs it), anything else leaves small ones at its edge */
function scar(b, e) { if (!(canyon && canyon.land) || /^(fort|forttower|fortgate|trainshed|glass|gantry|footbridge)$/.test(b.it.part || b.it.style)) return; if (e.fuel) { chase.dig(e.x, e.wy, clamp(e.fuel * 0.42, 9, 15)); return; } const a = rnd(0, TAU), n = b.w * b.h > 400 ? 2 : 1; for (let i = 0; i < n; i++) { const g = a + i * 2.6; remains.hole(e.x + Math.cos(g) * (b.w / 2 + 3), e.wy + Math.sin(g) * (b.h / 2 + 3), rnd(6, 10)); } }
const villageDust = f => [0.62, 0.52, 0.38, 0.4 * (1 - f)];
/* the houses of a chunk drawn anew after a hit: one chunk a frame, the nearest to the ship's row first */
function villageAnew() { for (const rec of chunks.values()) if (rec.village && rec.village.stale) { rec.village.stale = false; rec.village.m.geometry.dispose(); rec.village.m.geometry = canyon.buildings(rec.village.list); return; } }
/* the game's ground damage: buildings in the blast fall, trees there burn away */
function groundDamage(x, wy, r, bare) { /* (bare: no small crater on the spot) */
  if (tower.up || city.on) return;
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
    if (rec.village) { /* a house of the village falls to a heap and stays there */
      const hit = rec.village.list.filter(b => !b.fell && b.it.dmg !== 4 && Math.hypot(Math.max(0, Math.abs(b.x0 + b.w / 2 - x) - b.w / 2), Math.max(0, Math.abs(b.wy0 + b.h / 2 - wy) - b.h / 2)) < r * 0.7);
      if (hit.length) { for (const b of hit) { b.fell = true; b.till = info.gf + 900; explodeAt(b.x0 + b.w / 2, b.wy0 + b.h / 2, b.y + 4, 10, true); } fell = true; rec.village.stale = true; }
    }
    if (rec.trees && !l1) for (const m of rec.trees.children) {
      const L = m.userData.trees, z = new THREE.Matrix4().makeScale(0, 0, 0); let ch = false;
      L.forEach((t, i) => { if (!t.gone && Math.hypot(t.x - x, t.y - wy) < r + 5) { t.gone = true; ch = true; m.setMatrixAt(i, z); } });
      if (ch) m.instanceMatrix.needsUpdate = true;
    }
  }
  if (l1) land.burn(x, wy, r, fell);
  else if (canyon && canyon.over(wy)) { for (const rec of chunks.values()) canyon.burn(rec, x, wy, r); if (!fell && !bare && !chase.craters.some(o => Math.hypot(o.x - x, o.wy - wy) < o.r + 6)) land.crater(x, wy, r); }
}

/* ================= the camera rig: a tilted view of the game's screen; its bottom edge shows the screen's 224 px, its bottom row is the screen's */
const ray = new THREE.Raycaster(), flyPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -FLY), hitV = new THREE.Vector3();
function onFly(nx, ny) { ray.setFromCamera(new THREE.Vector2(nx, ny), camera); return ray.ray.intersectPlane(flyPlane, hitV) ? { x: hitV.x, y: hitV.z } : null; }
/* the view leans forward for the run over the Leviathan's deck, until the horizon is in sight, and back when the ship is gone: by one step a game frame. The width of the view at its lower edge stays, so the ship keeps its size there */
const DIVE = { at: 64 * Math.PI / 180, n: 150, fov: 62, wide: 176, sea: -60 }; /* (a wider lens from closer by: things near and high loom; the sea lies far below) */ let tilt = TILT, lean = 0, hall = 0; /* hall: under a roof (the glacier): the eye lower, looking further ahead */ const LEVI = { at: DIVE.at, fov: DIVE.fov, wide: DIVE.wide };
function leanStep(want, how = LEVI) { /* (how: how far and with what lens; it may change while the view leans: the climb up the tower, tower3d.js) */
  const was = lean, h0 = hall; let same = true; hall = clamp(hall + (want && gorge3.mood.hall ? 1 : -1) / 110, 0, 1); for (const k of ['at', 'fov', 'wide']) if (want && DIVE[k] !== how[k]) { const d = how[k] - DIVE[k], q = { at: 0.006, fov: 0.12, wide: 0.3 }[k]; DIVE[k] = lean === 0 || Math.abs(d) < q ? how[k] : DIVE[k] + Math.sign(d) * q; same = false; }
  lean = clamp(lean + clamp((want ? 1 : 0) - lean, -1 / DIVE.n, 1 / DIVE.n), 0, 1); if (lean === was && hall === h0 && same) return; const k = leanK(); tilt = lerp(TILT, Math.max(TILT, DIVE.at), k) + 0.145 * hall * hall * (3 - 2 * hall); camera.fov = lerp(FOV, DIVE.fov, k); camera.updateProjectionMatrix(); solveRig(); }
/* how high the eye is under the glacier's vault: it depends on the screen's shape (a tall phone looks from further off), and the vault is made as much higher (gorge3d.js) */
let hallFor = '', hallY = 0; function hallEye() { const key = view.H + ' ' + camera.aspect.toFixed(4); if (key === hallFor) return hallY; const t = tilt, l = lean, r = { ...rig }, f = camera.fov, d = { ...DIVE }; Object.assign(DIVE, LEVI); lean = 1; tilt = Math.max(TILT, DIVE.at) + 0.145; camera.fov = DIVE.fov; camera.updateProjectionMatrix(); solveRig(); hallY = FLY + rig.D * Math.cos(tilt); tilt = t; lean = l; Object.assign(rig, r); Object.assign(DIVE, d); camera.fov = f; camera.updateProjectionMatrix(); hallFor = key; return hallY; }
/* the Iron Leviathan goes down once the last shot has been played (until then t is 0 and it lies afloat, burning); t: how far it has got: it lists and settles by the stern; then the deck comes awash; at last it rolls over and slides under, the bow last. (Its order of turns: about its heading first, so that list and trim are the ship's own) */
const LEV_SINK = 1080;
function levSink(o, t) {
  const S = (a, b) => { const u = clamp((t - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); }, h = o.grp.scale.y; o.sunk = t; o.sunkGf = info.gf; o.sink = Math.max(0.001, t / LEV_SINK); o.grp.rotation.order = 'YXZ'; if (o.w) { o.w.dying = true; o.w.sinkT = t; }
  o.deep = h * (2.2 * S(30, 260) + 6.5 * S(200, 600) + 62 * S(560, LEV_SINK)); o.grp.position.y = seaY() - o.deep; o.grp.rotation.x = 0.03 * S(40, 260) + 0.06 * S(230, 640); o.grp.rotation.z = (o.over || (o.over = Math.random() < 0.5 ? 1 : -1)) * (0.1 * S(40, 220) + 0.5 * S(420, 960));
}
const leanK = () => lean * lean * (3 - 2 * lean), seaY = () => DIVE.sea * leanK();
/* level 6's new city, and the boss that comes over it */
const city = createCity({ X3, FLY, B: () => B, info: () => info, scene, camera, lean: () => leanK(), smoke, fire, fireCol, get noise() { return canyon.noise; }, low: () => opt.quality === 'low' });
const goliath = createGoliath({ city, X3, FLY, B: () => B, info: () => info, scroll: () => world3(), fire, smoke, fireCol, scene, onPlane(x, y, z) { const cy = rig.D * Math.cos(tilt), sc = world3(), k = cy / Math.max(8, cy + FLY - y), x0 = B.camX(), y0 = view.H - rig.b + rig.D * Math.sin(tilt); return [x0 + (x + W / 2 - x0) * k, y0 + (z + sc - y0) * k]; } });
function world3() { return B.scrollNow ? B.scrollNow() : info.scroll; }
/* the Leviathan in that run: how it stands in the space below the ship: its scale each way (it is as tall as it should be only here: from straight above, height does not show), how deep its waterline lies */
function levPose(K) { const k = leanK(); return { x: K * (1 - 0.04 * k), y: lerp(1 + (K - 1) * 0.2, 4, k), z: K * (1 + 0.32 * k), up: seaY(), lean: k }; }
/* where something `dep` below the ship's plane at (x, y) of the screen is seen on that plane: [x, y, how large] (the tower's guns and doors: towPut in bridge.js) */
function towSeen(x, dep, y) { const cy = rig.D * Math.cos(tilt), k = cy / (cy + dep), x0 = B.camX(), y0 = view.H - rig.b + rig.D * Math.sin(tilt); return [x0 + (x - x0) * k, y0 + (y - y0) * k, k]; }
/* where a part of it is seen on the plane the ship and all shots fly in, for the rules (bridge.js, placeTankParts): [x, y, how large against its own units]. What is taller than that plane stands in the way where it cuts it */
function levPart(e, p) {
  const s = levPose(e.lv.K), c = Math.cos(e.hd), n = Math.sin(e.hd), lx = p.bx * s.x, ly = p.by * s.z, x = e.x + lx * c - ly * n, y = e.y + lx * n + ly * c; if (p.k === 'tower' || p.k === 'funnel') return [x, y, s.x, s.z]; if (!bossKit) return null;
  const h = s.up + s.y * (p.k === 'core' ? 15.4 : p.k === 'side' ? 6.4 : bossKit.at(p.by)) + (p.k === 'core' || p.k === 'side' ? 0 : 3 * s.x), cy = rig.D * Math.cos(tilt), k = (cy - 1) / (cy + FLY - h), x0 = B.camX(), y0 = view.H - rig.b + rig.D * Math.sin(tilt); return [x0 + (x - x0) * k, y0 + (y - y0) * k, k * s.x, k * s.x];
}
function placeCam(tx, twy, D) { camera.position.set(tx, FLY + D * Math.cos(tilt), twy + D * Math.sin(tilt)); camera.lookAt(tx, FLY, twy); camera.updateMatrixWorld(); }
function solveRig() {
  camera.fov = lerp(FOV, DIVE.fov, leanK()); camera.updateProjectionMatrix();
  let lo = 50, hi = 4000;
  for (let i = 0; i < 40; i++) { const D = (lo + hi) / 2; placeCam(0, 0, D); const a = onFly(-1, -1), b = onFly(1, -1); if (b.x - a.x > lerp(224, DIVE.wide, leanK())) hi = D; else lo = D; }
  rig.D = (lo + hi) / 2; placeCam(0, 0, rig.D);
  const bl = onFly(-1, -1), br = onFly(1, -1), far = { x: 0, y: bl.y - 6000 }, t = onFly(0, 1) || far, tl = onFly(-1, 1) || far, tr = onFly(1, 1) || far; /* (leaning forward it sees over the horizon) */
  Object.assign(rig, { b: bl.y, t: t.y, wB: br.x - bl.x, wT: tr.x - tl.x });
}

/* where on the game's screen a target at (x, y) is seen from the height the shots are drawn at (AIM, above). The height is its model's: a boss's gun its own, anything else the middle of the model; before it is first drawn, the ground's */
const seenV = new THREE.Vector3(), seenBox = new THREE.Box3();
function midOf(o) { if (o.mid === undefined) { o.grp.updateMatrixWorld(true); seenBox.setFromObject(o.grp); o.mid = seenBox.isEmpty() ? 2 : clamp((seenBox.min.y + seenBox.max.y) / 2 - o.grp.position.y, 0, 8); } return o.grp.position.y + o.mid; }
let aimed = null;
function targetY(e, x, wy, part) {
  if (!aimed) aimed = [tanks, defs, rvs, trains, boats, yards, cvGuns]; const id = e.__fv, floor = () => Math.max(hAt(x, wy), 0.3) + 3;
  if (e.type === 'boss') {
    const o = [boss3, fort3, rail3, castle3, wolf3, sky3].find(q => q && q.id === id); if (!o) return e.air ? FLY + 1 : floor();
    const i = e.parts.indexOf(part), all = o.trains ? o.trains.flatMap(t => t.cars.flatMap(c => c.guns)) : o.guns, g = all.find((q, k) => (q.at === undefined ? k : q.at) === i) || (o.engines && o.engines.find(q => q.at === i)), m = g && (g.m && g.m.grp || g.g);
    return m ? m.getWorldPosition(seenV).y + 1.5 : o.trains ? floor() + 6 : o === castle3 ? floor() : o.grp.position.y + (o === sky3 ? 0 : 8);
  }
  if ((!e.ground && !e.surface) || e.spire !== undefined) return FLY + 1; /* (a spire is hit where it cuts the plane) */
  for (let q = 0; q < aimed.length; q++) { const M = aimed[q], o = M.get(id); if (o && o.grp) return midOf(o); }
  const c = cards.get(id); return c ? c.grp.position.y : floor();
}
function seenAt(e, x, y, part) {
  if (e.cl || (e.lv && e.lv.run === 2)) return [x, y]; /* (its parts are kept where they are seen: levPart) */
  const h = targetY(e, x, y - (B.info ? lastScroll : 0), part); if (h === FLY + 1) return [x, y];
  const cy = rig.D * Math.cos(tilt), k = (cy - 1) / (cy + FLY - h), x0 = B.camX(), y0 = view.H - rig.b + rig.D * Math.sin(tilt);
  return [x0 + (x - x0) * k, y0 + (y - y0) * k];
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
/* level 1's coast: what hides a gun there is a thicket, a haystack or a net like those around it (coast3d.js, coverGeo), not the 2D game's picture of one; it shakes just before it falls */
const covers = new Map();
function coverFrame(e) {
  if (!canyon || !canyon.land || !canyon.land.coast) return false; let m = covers.get(e.id); if (!m) { m = new THREE.Mesh(coverGeo(e.cover.k === 'hay' || e.cover.k === 'bush' ? e.cover.k : 'net'), M.leaf); m.castShadow = m.receiveShadow = true; m.rotation.y = e.id * 1.7; playRoot.add(m); covers.set(e.id, m); }
  m.position.set(X3(e.x) + (e.cover.warn ? 0.5 * Math.sin(info.gf * 1.3) : 0), hAt(e.x, e.wy) - 0.3, e.wy); return true;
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
/* the Iron Leviathan: a model of its own (models-leviathan.js): the hull and its upperworks, the reactor's crystal (the boss's core: dim under its petals of armour
   while the turrets shield it; they open, and it pulses, once those are gone; white when hit, dark when dead), its sailors, and its guns: four triple turrets and the carrier's twin AA
   mounts, each where the game has it, turned to the game's aim (p.ang), white when hit, a stub when shot off */
let boss3 = null, bossKit = null;
function leviathan(e) {
  const K = bossKit || (bossKit = leviathanKit()), grp = new THREE.Group(), solidMesh = (g, m) => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; grp.add(q); return q; };
  const hull = [solidMesh(K.hull, K.mat), solidMesh(K.sup, K.mat)], core = new THREE.Mesh(K.core, new THREE.MeshBasicMaterial({ vertexColors: true })), petals = new THREE.InstancedMesh(K.petal, K.mat, K.petals.length); petals.castShadow = petals.receiveShadow = true; petals.frustumCulled = false; hull.push(petals); grp.add(core, petals); playRoot.add(grp);
  const guns = e.bp.map(p => { const main = p.k === 'main', m = aaMount(main ? (K.at(p.y) > 15 ? 'bigHigh' : 'big') : 'heavy'), y = K.at(p.y), stub = new THREE.Mesh(stubGeo, stubMat);
    if (!main) m.grp.scale.setScalar(1.15); m.grp.position.set(p.x, y, p.y);
    stub.scale.setScalar(main ? 2.2 : 1.1); stub.position.set(p.x, y + 0.6, p.y); stub.visible = false;
    const meshes = []; m.grp.traverse(o => { if (o.isMesh) meshes.push([o, o.material]); });
    grp.add(m.grp, stub); return { m, stub, meshes }; });
  const crew = crewMesh(24), side = {}; for (const k of ['port', 'lid', 'gun']) { const m = side[k] = new THREE.InstancedMesh(K.side[k], K.mat, 16); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; grp.add(m); } grp.add(crew);
  return lev3.fit({ id: e.id, grp, sink: 0, hw: 36.6, bow: { y: -115 }, stern: { y: 116 }, e, guns, hull, core, crew, K, petals, side, open: -1 }, solidMesh);
}
const sideTilt = new THREE.Matrix4(), bossHit = new THREE.MeshStandardMaterial({ ...HIT, color: 0x8a8074 }) /* (its skin is a texture this one does not have: a plain warm tone) */, bossHit3 = bossHit.clone(); bossHit3.color.set(0x7a7f86); bossHit3.emissiveIntensity *= 0.25; /* (close up a turret fills much of the screen: a dimmer flash) */
function leviathanGuns(o, e) {
  const W3 = B.lev && B.lev(), gf = info ? info.gf : 0, c = e.core, k = !c || c.dead ? 0 : c.armored ? 0.35 : 1.5 + 0.7 * Math.sin(gf * 0.18);
  if (c && c.hit && (gf & 2)) o.core.material.color.setRGB(...(e.K > 1 ? [1.9, 1.1, 0.6] : [3, 3, 3])); else o.core.material.color.setRGB(0.05 + k * 1.5, 0.02 + k * 0.3, 0.015 + k * 0.05);
  /* the petals: 0 shut .. 1 open, over a good second; the ship's lines of power glow up with them */
  const want = !c || c.armored ? 0 : 1, was = o.open; o.open = was < 0 ? want : was + clamp(want - was, -0.014, 0.014);
  if (o.open !== was) { const k = o.open * o.open * (3 - 2 * o.open), m = new THREE.Matrix4(), t = new THREE.Matrix4(); o.K.petals.forEach(([a, r, y], i) => { m.makeTranslation(0, y, o.K.core0).multiply(t.makeRotationY(a)).multiply(t.makeTranslation(0, 0, r)).multiply(t.makeRotationX(0.52 + k * 1.5)); o.petals.setMatrixAt(i, m); }); o.petals.instanceMatrix.needsUpdate = true; }
  /* the guns in its sides: the ports' lids slide aft, the barrels run out, jump back when they fire (SIDE in bridge.js) */
  { const S = e.side, m = new THREE.Matrix4(), key = S ? S.out + S.sd * 2 + S.rec.reduce((a, b) => a + b, 0) + (W3 ? 1000 * W3.sides.filter(q => q.dead).length : 0) : 0; if (o.sideKey !== key) { o.sideKey = key; let n = 0; for (const s of [-1, 1]) B.SIDE.z.forEach((z, i) => { const k = S && S.sd === s ? S.out : 0, lid = Math.min(1, k * 2.5), run = clamp(k * 1.6 - 0.6, 0, 1), go = run * run * (3 - 2 * run), x = o.K.half(z), turn = s > 0 ? 0 : Math.PI; for (const [q, dx, dz] of [['port', 0, 0], ['lid', 0, -lid * 7.4], ['gun', -22 + go * 22 - (S && k ? S.rec[i] * 8 : 0), 0]]) { const br = q !== 'port' && lev3.broken(W3, s, i); if (br) m.makeRotationY(turn + br[2]).multiply(sideTilt.makeRotationZ(-br[1] * (q === 'lid' ? 2.4 : 1))).setPosition(s * (x + (q === 'lid' ? 1.5 : br[0])), q === 'lid' ? 4 : 6, z + (q === 'lid' ? -5 : 0)); else m.makeRotationY(turn).setPosition(s * (x + dx), 6.4, z + dz); o.side[q].setMatrixAt(n, m); } n++; }); for (const q in o.side) o.side[q].instanceMatrix.needsUpdate = true; }
    if (!e.dying) o.grp.rotation.z = S ? S.roll : 0; }
  o.K.mat.emissiveIntensity = c && c.dead ? 0.15 : 0.7 + o.open * (0.7 + 0.3 * Math.sin(gf * 0.18));
  const fl = e.dying && !(e.K > 1) && (gf >> 2) & 1; for (const q of o.hull) q.material = fl ? bossHit : o.K.mat; /* (dying: the whole ship flashes, as the game's; not close up, where it fills the screen: fire runs along its deck instead, leviathan3d.js) */
  crewSet(o.crew, e.dying ? [] : (e.men || []).map(([x, z], i) => [x, o.K.at(0) - 1.2 + (Math.abs(x) < 16.5 && z > -27 && z < 30 ? 5.4 : 0), z, i % 5 ? 0 : 1]), 0.75);
  (e.bp || []).forEach((p, i) => { const g = o.guns[i]; if (!g) return;
    g.m.grp.visible = !p.dead && !p.off; g.stub.visible = p.dead;
    g.m.yaw.rotation.y = (e.hd || 0) - p.a; /* (the mount's barrels lie along +X; in the hull, turned by -hd, the game's screen angle a is hd - a) */
    for (const [q, mat] of g.meshes) q.material = p.hit && (gf & 2) ? (e.K > 2 ? bossHit3 : bossHit) : mat; });
}

/* the Sand Colossus: a model of its own (models-colossus.js), nothing of its art drawn: the hull, the running tracks (each at the speed of the ground under it), its guns turned to the
   game's aim, bright when hit, a stub when shot off; cracks in its armour that glow brighter as its core is worn down. Boulders and scrub under it are crushed. Beaten, it stays as a burnt wreck */
const lowAll = g => { g.traverse(q => { if (q.material && q.material !== stubMat && !q.material.userData.low) lowDepth(q.material).userData.low = true; }); return g; };
let fort3 = null, fortKit = null;
/* A boss taller than the ship flies (FLY): it is drawn at its full height, but what lies above LOW.y counts for the depth test as if it were squeezed down under the ship and the shots, so these are always seen over it and
   never go into it. LOW.on: 0 in the film shots, where the camera looks along the ground */
const LOW = { y: 18, k: 0.3, on: { value: 1 } };
function lowDepth(m) {
  const was = m.onBeforeCompile, key = m.customProgramCacheKey; m.onBeforeCompile = function (q, r) { if (was) was.call(this, q, r); q.uniforms.uLow = LOW.on;
    q.vertexShader = 'uniform float uLow;\n' + q.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 lw = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        lw = instanceMatrix * lw;
      #endif
      lw = modelMatrix * lw; float up = max(lw.y - ${LOW.y.toFixed(1)}, 0.); lw.y -= up * ${(1 - LOW.k).toFixed(2)} * uLow; vec4 lc = projectionMatrix * viewMatrix * lw; gl_Position.z = lc.z / lc.w * gl_Position.w; }`); };
  m.customProgramCacheKey = () => 'low' + (Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey') && key ? key.call(m) : ''); return m;
}
const FRONTS = ['plough', 'beast', 'grille', 'plain'], QF = new URLSearchParams(location.search).get('front'); /* (?front=: another face for it) */
const fortGuns = {};
function colossus(e) {
  if (!fortKit) { fortKit = colossusKit(FRONTS.includes(QF) ? QF : 'plough'); for (const m of Object.values(fortKit.mats).flat()) lowDepth(m); }
  const K = fortKit, grp = new THREE.Group(), tilt = new THREE.Group(), solidMesh = (g, m, par = tilt) => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; par.add(q); return q; };
  const hull = [[solidMesh(K.hull, K.mats.hull), K.mats.hull], [solidMesh(K.sup, K.mats.sup), K.mats.sup]], belts = K.belts.map((g, i) => solidMesh(g, K.mats.belts[i])); grp.add(tilt); playRoot.add(grp);
  const guns = e.bp.map(p => { const G = fortGuns[p.k] || (fortGuns[p.k] = colossusGun(p.k)), mount = new THREE.Group(), yaw = new THREE.Group(), stub = new THREE.Mesh(stubGeo, stubMat), mat = p.k === 'core' ? K.mats.tur : K.mats.sup;
    mount.add(yaw); mount.position.set(p.x, K.at(p.k), p.y); solidMesh(G.geo, mat, yaw); stub.scale.setScalar(G.stub); stub.position.set(p.x, K.at(p.k) + 0.4, p.y); stub.visible = false; tilt.add(mount, stub);
    return { m: { grp: mount, yaw }, stub, meshes: [[yaw.children[0], mat]] }; });
  return { id: e.id, grp, tilt, hull, belts, guns, K, e, run: [0, 0], last: null, y: null, dead: 0 };
}
/* its guns and its cracks; what moves with the ground: fortDrive */
function colossusGuns(o, e) {
  const gf = info ? info.gf : 0, F = e.fort, hurt = 1 - F.hp, fl = false; /* (beaten, it burns: no flashing) */
  o.e = e; o.K.mats.hull.emissiveIntensity = 0.02 + hurt * 0.6 + (F.last ? 0.35 + 0.3 * Math.sin(gf * 0.16) : 0); o.K.mats.tur.emissiveIntensity = 0.06 + hurt * 0.6 + (F.last ? 0.35 + 0.3 * Math.sin(gf * 0.16) : 0);
  for (const [q, m] of o.hull) q.material = fl ? o.K.mats.hit : m;
  e.bp.forEach((p, i) => { const g = o.guns[i], r = g.m.yaw.rotation, a = e.hd - (p.k === 'core' && F.qa !== null ? F.qa : p.a);
    if (p.k === 'core' && F.qa !== null && g.set) r.y += Math.atan2(Math.sin(a - r.y), Math.cos(a - r.y)) * 0.35; else r.y = a; /* (in its last stand from one of sixteen directions to the next, not in jumps) */ g.set = true;
    g.m.grp.visible = p.k === 'core' ? !F.blown : !p.dead && !p.off; g.stub.visible = p.dead && p.k !== 'core';
    for (const [q, m] of g.meshes) q.material = fl || (p.hit && (gf & 2)) ? o.K.mats.hit : m; });
}
/* the tracks: how far each has run over the ground since the last frame, forwards */
function fortBelts(o, dx, dz, hd, dhd) { const f = -dx * Math.sin(hd) + dz * Math.cos(hd); [1, -1].forEach((s, i) => { o.run[i] += f + s * 39 * dhd; o.K.mats.belts[i].map.offset.y = (o.run[i] / o.K.pitch) % 1; }); }
function fortDrive(o, e) {
  const c = Math.cos(e.hd), s = Math.sin(e.hd), g = (a, b) => Math.max(hAt(e.x + a * c - b * s, e.wy + a * s + b * c), 0.3), H = [[-40, -46], [40, -46], [-40, 46], [40, 46]].map(q => g(...q)), y = Math.max((H[0] + H[1] + H[2] + H[3]) / 4, g(0, 0) - 1.5);
  const F = e.fort; if (F.up > 0) { /* (level 2's hunt: it jumps. Its nose goes up, then down) */ o.y = y + F.up; o.grp.position.set(X3(e.x), o.y, e.wy); o.grp.rotation.y = -e.hd; o.tilt.rotation.x = lerp(o.tilt.rotation.x, F.pitch || 0, 0.25); o.tilt.rotation.z = 0; o.last = { x: e.x, wy: e.wy, hd: e.hd }; return; }
  o.y = o.y === null || F.dip >= 0 && F.dip < 3 ? y : lerp(o.y, y, 0.08); o.grp.position.set(X3(e.x), o.y - (F.dip >= 0 ? 4 * Math.exp(-F.dip / 9) * Math.cos(F.dip / 4) : 0), e.wy); /* (come down: it sinks on its springs, and rises) */ o.grp.rotation.y = -e.hd;
  o.tilt.rotation.x = lerp(o.tilt.rotation.x, clamp(Math.atan2(H[0] + H[1] - H[2] - H[3], 184), -0.06, 0.06), 0.06); o.tilt.rotation.z = lerp(o.tilt.rotation.z, clamp(Math.atan2(H[1] + H[3] - H[0] - H[2], 160), -0.06, 0.06), 0.06);
  const L = o.last; if (L) fortBelts(o, e.x - L.x, e.wy - L.wy, e.hd, e.hd - L.hd); o.last = { x: e.x, wy: e.wy, hd: e.hd };
  crushUnder(e, 47, 57);
  if (e.moving && info.gf % 3 === 0) { const a = rnd(30, 48) * (rnd() < 0.5 ? 1 : -1), b = rnd(-60, -48); smoke.add({ x: X3(e.x + a * c - b * s), y: o.y + 2, z: e.wy + a * s + b * c, vx: rnd(-0.12, 0.12), vy: rnd(0.05, 0.16), vz: rnd(-0.15, 0.05), life: rnd(50, 90), s0: 8, s1: rnd(20, 32), c: sandCol, drag: 0.985 }); }
}
/* its hatches blown open after its jump (bridge.js, COL: nothing fires, its core is soft): steam and fire out of the ring under the great turret; and beaten, the fires on its deck, more and more */
function fortBurn(o, e) {
  const F = e.fort, gf = info.gf; if (o.burnAt === gf) return; o.burnAt = gf; const c = Math.cos(e.hd), s = Math.sin(e.hd), at = (a, b) => [X3(e.x + a * c - b * s), e.wy + a * s + b * c];
  if (F.vent) { for (let i = 0; i < 4; i++) { const a = rnd(0, TAU), [x, z] = at(Math.sin(a) * 21, -6 + Math.cos(a) * 21); if (i > 1) { smoke.add({ x, y: o.y + 40, z, vx: (x - X3(e.x)) * 0.03, vy: rnd(0.6, 1.2), vz: (z - e.wy) * 0.03, life: rnd(12, 22), s0: rnd(5, 9), s1: 2, c: glowCol, drag: 0.94 }); continue; } smoke.add({ x, y: o.y + 40, z, vx: (x - X3(e.x)) * 0.05, vy: rnd(0.8, 1.6), vz: (z - e.wy) * 0.05, life: rnd(26, 46), s0: 4, s1: rnd(14, 24), c: steamCol, drag: 0.94 }); if (i) fire.add({ x, y: o.y + 39, z, vx: 0, vy: rnd(0.3, 0.8), vz: 0, life: rnd(9, 16), s0: 7, s1: 2, c: fireCol, drag: 0.9 }); } return; }
  if (F.die < 0) return; const k = Math.min(1, F.die / 190); /* (more fire the longer it burns) */ for (const [a, b, r] of [[14, -46, 6], [-26, 30, 7], [22, 14, 5], [-13, -40, 6], [0, -6, 16]]) { if (rnd() > 0.25 + 0.5 * k) continue; const [x, z] = at(a + rnd(-r, r), b + rnd(-r, r)); fire.add({ x, y: o.y + 28 + (r > 9 ? 26 : 0), z, vx: rnd(-0.1, 0.1), vy: rnd(0.4, 1.1), vz: rnd(-0.1, 0.1), life: rnd(16, 30), s0: rnd(8, 13), s1: 2, c: fireCol, drag: 0.95 }); }
  if (gf % 3 === 0) { const [x, z] = at(rnd(-26, 26), rnd(-46, 40)); smoke.add({ x, y: o.y + 40, z, vx: rnd(-0.05, 0.2), vy: rnd(0.5, 1), vz: rnd(-0.1, 0), life: rnd(80, 130), s0: 8, s1: rnd(26, 40), c: blackSmoke, drag: 0.988 }); }
}
const steamCol = f => [0.96, 0.94, 0.90, 0.62 * (1 - f)], glowCol = f => [1.3, 0.62 - f * 0.4, 0.1, 0.85 * (1 - f)], sandCol = f => [0.56, 0.45, 0.28, 0.5 * (1 - f) * Math.min(1, f * 6)], stormCol = k => f => [0.72, 0.56, 0.32, 0.42 * k * Math.sin(Math.PI * f)];
/* what stands on the ground under a box half w x l about e, turned with it: flattened to rubble, with a puff of dust */
const crM = new THREE.Matrix4(), crQ = new THREE.Quaternion(), crP = new THREE.Vector3(), crS = new THREE.Vector3();
function crushUnder(e, w, l) {
  const c = Math.cos(e.hd), s = Math.sin(e.hd), p0 = -Math.floor(e.wy / CH); let puffs = 4;
  for (let p = p0 - 2; p <= p0 + 2; p++) { const rec = chunks.get(p); if (!rec) continue;
    if (rec.plants) { const at = rec.plants.m.geometry.attributes.position; let ch = false; /* (the new land's plants are one mesh: canyon.js) */
      for (const t of rec.plants.list) { if (t.gone) continue; const dx = t.x - e.x, dy = t.y - e.wy; if (Math.abs(dx * c + dy * s) > w + t.r * 0.7 || Math.abs(dy * c - dx * s) > l + t.r * 0.7) continue; t.gone = t.flat = ch = true; for (const [lo, hi] of [[t.a, t.b], [t.sa, t.sb]]) for (let i = lo + 1; i < hi; i += 3) at.array[i] = Math.min(at.array[i], t.h + 0.45); if (puffs-- > 0) smoke.add({ x: X3(t.x), y: t.h + 1.5, z: t.y, vx: rnd(-0.3, 0.3), vy: rnd(0.1, 0.3), vz: rnd(-0.3, 0.3), life: rnd(35, 60), s0: 5, s1: rnd(12, 20), c: sandCol, drag: 0.97 }); }
      if (ch) at.needsUpdate = true; }
    if (!rec.trees) continue;
    for (const m of rec.trees.children) { let ch = false; m.userData.trees.forEach((t, i) => { if (t.gone) return; const dx = t.x - e.x, dy = t.y - e.wy; if (Math.abs(dx) > 90 || Math.abs(dy) > 90 || Math.abs(dx * c + dy * s) > w + t.r * 0.7 || Math.abs(dy * c - dx * s) > l + t.r * 0.7) return;
      t.gone = t.flat = ch = true; m.getMatrixAt(i, crM); crM.decompose(crP, crQ, crS); crP.y = hAt(t.x, t.y) + 0.2; crS.set(crS.x * 0.95, 0.45, crS.z * 0.8); m.setMatrixAt(i, crM.compose(crP, crQ, crS));
      if (puffs-- > 0) smoke.add({ x: X3(t.x), y: crP.y + 1.5, z: t.y, vx: rnd(-0.3, 0.3), vy: rnd(0.1, 0.3), vz: rnd(-0.3, 0.3), life: rnd(35, 60), s0: 5, s1: rnd(12, 20), c: sandCol, drag: 0.97 }); });
      if (ch) m.instanceMatrix.needsUpdate = true; } }
}
/* beaten: burnt black, its turret knocked askew, the small guns gone, smoking until it has left the screen */
const fortBurnt = lowDepth(new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x4a423c, roughness: 1, metalness: 0 }));
function fortWreck(o) {
  if (!o.dead) { o.dead = 1; o.tilt.traverse(q => { if (q.isMesh && q.material !== stubMat) q.material = o.belts.includes(q) ? burntMat : fortBurnt; }); o.guns.forEach((g, i) => { const core = o.e.bp[i].k === 'core'; g.m.grp.visible = core; g.stub.visible = !core; if (core) { g.m.grp.rotation.set(0.1, 0, -0.13); g.m.grp.position.y -= 1.6; } }); o.grp.position.y -= 1.2; }
  const e = o.e; if (e.wy + info.scroll > view.H + 110) { playRoot.remove(o.grp); fort3 = null; return; }
  if (o.gf !== info.gf) { o.gf = info.gf; if (info.gf % 4 === 0) smoke.add({ x: X3(e.x) + rnd(-26, 26), y: o.y + rnd(14, 28), z: e.wy + rnd(-36, 30), vx: rnd(-0.05, 0.15), vy: rnd(0.3, 0.55), vz: rnd(-0.05, 0.05), life: rnd(80, 130), s0: 8, s1: rnd(24, 36), c: blackSmoke, drag: 0.988 });
    if (info.gf % 5 === 0) fire.add({ x: X3(e.x) + rnd(-22, 22), y: o.y + 16, z: e.wy + rnd(-30, 26), vx: 0, vy: rnd(0.15, 0.35), vz: 0, life: rnd(14, 24), s0: 6, s1: 1, c: fireCol, drag: 0.9 }); }
}
/* the Night Hammer: a model of its own (models-hammer.js), nothing of its art drawn. Its wheels turn with the way it makes on its rails; its barrel lies in a cradle and recoils in it when it
   fires; while it winds up a shot the rings round the barrel light up one after another, from the breech to the muzzle, dull red to white, and the muzzle glows. Its searchlights are beams
   with a pool of light where the game has it (at flying height: that is where it catches the ship), red once they have. Beaten, it stays on its rails as a burnt wreck */
let rail3 = null, railKit = null;
const railGuns = {}, coilMat = new THREE.MeshBasicMaterial({ color: 0xffffff }), muzzleMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), lensRed = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.3, 0.16) });
const rM = new THREE.Matrix4(), rC = new THREE.Color(), rV = new THREE.Vector3();
function hammer(e) {
  const K = railKit || (railKit = hammerKit()), grp = new THREE.Group(), solidMesh = (g, m, par = grp) => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; par.add(q); return q; };
  const hull = [[solidMesh(K.hull, K.mats.hull), K.mats.hull], [solidMesh(K.sup, K.mats.sup), K.mats.sup]], wheels = new THREE.InstancedMesh(K.wheel, K.mats.sup, K.wheels.length); wheels.frustumCulled = false; wheels.receiveShadow = true; grp.add(wheels); playRoot.add(grp);
  const guns = e.bp.map(p => { const G = railGuns[p.k] || (railGuns[p.k] = hammerGun(p.k)), mount = new THREE.Group(), yaw = new THREE.Group(), stub = new THREE.Mesh(stubGeo, stubMat), mat = K.mats.sup, y = K.at(p.k), meshes = [[solidMesh(G.geo, mat, yaw), mat]];
    mount.add(yaw); mount.position.set(p.x, y, p.y); stub.scale.setScalar(G.stub); stub.position.set(p.x, y + 0.4, p.y); stub.visible = false; grp.add(mount, stub);
    const g = { m: { grp: mount, yaw }, stub, meshes }; if (G.lens) { g.lens = new THREE.Mesh(G.lens, lensOff); yaw.add(g.lens); } if (G.slide) { g.slide = new THREE.Group(); yaw.add(g.slide); meshes.push([solidMesh(G.slide, K.mats.gun, g.slide), K.mats.gun]); } return g; });
  for (const m of [...Object.values(K.mats), lensOff, lensMat, lensRed]) if (!m.userData.low) lowDepth(m).userData.low = true;
  const core = guns[e.bp.findIndex(p => p.k === 'core')], coils = new THREE.InstancedMesh(K.coil, coilMat, K.coils.length), glow = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), muzzleMat); coils.frustumCulled = false;
  K.coils.forEach(([z, r], i) => { coils.setMatrixAt(i, rM.makeScale(1, r, r).setPosition(z, K.axis, 0)); coils.setColorAt(i, rC.setRGB(0.1, 0.02, 0.01)); }); glow.position.set(61, K.axis, 0); glow.visible = false; core.slide.add(coils, glow); lowAll(grp);
  return { id: e.id, grp, hull, wheels, guns, core, coils, glow, K, e, roll: 0, last: null, heat: 0, lock: -1, back: 0, dead: 0 };
}
function hammerGuns(o, e) {
  const gf = info ? info.gf : 0, F = e.rail, fl = e.dying && !F.blown && (gf >> 2) & 1, dt = o.gf === gf ? 0 : 1; o.e = e; o.gf = gf;
  for (const [q, m] of o.hull) q.material = fl ? o.K.mats.hit : m;
  let li = 0; e.bp.forEach((p, i) => { const g = o.guns[i]; g.m.yaw.rotation.y = -p.a; g.m.grp.visible = p.k === 'core' || (!p.dead && !p.off); g.stub.visible = p.dead && p.k !== 'core';
    for (const [q, m] of g.meshes) q.material = fl || (p.hit && (gf & 2)) ? o.K.mats.hit : m;
    if (g.lens) { const s = F.spots[li++]; g.lens.material = !s ? lensOff : s[2] ? lensRed : lensMat; } });
  /* fired: the heat gone from full to nothing (the shell, the Hammer Blow), or the lock-on run out (its quick burst) */
  if (o.heat > 0.9 && F.heat < 0.2) { o.back = o.blow ? 13 : 10; hammerShot(o, e, o.blow ? 2 : 1); } else if (o.lock >= 0 && o.lock <= 2 && F.lock < 0) { o.back = 5; hammerShot(o, e, 0); }
  if (dt) o.back *= 0.93; o.heat = F.heat; o.lock = F.lock; o.blow = F.blow; o.core.m.yaw.rotation.order = 'YZX'; o.core.m.yaw.rotation.z = F.raise || 0; o.core.slide.position.x = -o.back - F.heat * (F.blow ? 2.2 : 1);
  const n = o.K.coils.length, worn = 0.12 + (1 - F.hp) * (0.5 + 0.2 * Math.sin(gf * 0.09)); /* (they never go quite dark, and glow more the more the core is worn down) */
  for (let i = 0; i < n; i++) { const k = clamp(F.heat * (n + 1.5) - i, 0, 1), w = k * F.heat * F.heat, u = o.back > 1 ? o.back / 13 : 0; o.coils.setColorAt(i, rC.setRGB(worn * 0.7 + k * 2.2 + u * 1.6, worn * 0.07 + k * 0.32 + w * 1.5 + u * 0.5, worn * 0.03 + k * 0.05 + w * 0.8 + u * 0.1)); } o.coils.instanceColor.needsUpdate = true;
  o.glow.visible = F.heat > 0.02; if (o.glow.visible) { const h = F.heat, b = h > 0.7 && (gf & 4) ? 1.5 : 1; o.glow.scale.setScalar(1.2 + h * (F.blow ? 5 : 3.4)); muzzleMat.color.setRGB(1.5 * b, (0.3 + h * 0.7) * b, (0.06 + h * h * 0.6) * b); }
  if (F.blown) { o.blown = true; for (const [q] of o.hull) q.material = fortBurnt; for (const g of o.guns) { g.m.grp.visible = false; g.stub.visible = true; } o.glow.visible = false; } /* (the Nova went off inside it: night-scenes.js, film. The barrel lies on the heath) */
}
/* a shot: fire and smoke out of the muzzle and sideways out of the hammer's head, the ground lit */
function hammerShot(o, e, big) {
  const p = e.bp.find(q => q.k === 'core'), c = Math.cos(p.a), s = Math.sin(p.a), x = X3(e.x) + p.x + c * 60, z = e.wy + p.y + s * 60, y = o.grp.position.y + o.K.at('core') + o.K.axis, n = [10, 20, 34][big];
  for (let i = 0; i < n; i++) { const side = i % 3 ? (i & 1 ? 1 : -1) : 0, v = rnd(1, 2.4) * (1 + big * 0.35), a = side ? p.a + side * rnd(1.2, 1.9) : p.a + rnd(-0.16, 0.16), vx = Math.cos(a) * v, vz = Math.sin(a) * v;
    fire.add({ x: x - (side ? c * 5 : 0), y, z: z - (side ? s * 5 : 0), vx, vy: rnd(-0.05, 0.3), vz, life: rnd(10, 18 + big * 5), s0: 5 + big * 2, s1: 2, c: fireCol, drag: 0.9 });
    if (i % 2 === 0) smoke.add({ x, y, z, vx: vx * 0.7, vy: rnd(0.05, 0.3), vz: vz * 0.7, life: rnd(40, 80), s0: 5, s1: rnd(16, 24 + big * 8), c: smokeCol(lvNight), drag: 0.93 }); }
  flash(e.x + p.x + c * 60, e.wy + p.y + s * 60, y, [1300, 2600, 4200][big], 16 + big * 8);
}
function hammerDrive(o, e) {
  const y = Math.max(hAt(e.x - 19, e.wy), hAt(e.x + 19, e.wy), 0.3); o.y = o.y === undefined ? y : lerp(o.y, y, 0.08); o.grp.position.set(X3(e.x), o.y, e.wy);
  const d = o.last === null ? 0 : e.wy - o.last; o.last = e.wy; if (o.last !== null && Math.abs(d) < 60) o.roll += d / 4;
  o.K.wheels.forEach(([x, h, z], i) => o.wheels.setMatrixAt(i, rM.makeRotationX(o.roll + i).setPosition(x, h, z))); o.wheels.instanceMatrix.needsUpdate = true;
  if (Math.abs(d) > 1.1) for (let i = 0; i < 4; i++) { const w = o.K.wheels[Math.floor(rnd(0, o.K.wheels.length))]; fire.add({ x: o.grp.position.x + w[0], y: o.y + 1, z: e.wy + w[2], vx: rnd(-0.7, 0.7), vy: rnd(0.3, 1), vz: d * rnd(0.1, 0.5), life: rnd(10, 20), s0: 1.6, s1: 0.4, c: sparkCol, drag: 0.94, rise: -0.06 }); } /* (thrown back, or braking: sparks off the rails) */
}
function hammerWreck(o) {
  if (!o.dead) { o.dead = 1; o.glow.visible = o.coils.visible = false; o.grp.traverse(q => { if (q.isMesh && q.material !== stubMat) q.material = fortBurnt; }); o.guns.forEach(g => { const core = g === o.core; g.m.grp.visible = core && !o.blown; g.stub.visible = !core || !!o.blown; if (core) { g.m.grp.rotation.set(0.07, 0, -0.05); g.slide.position.x = -6; } }); }
  const e = o.e; if (e.wy + info.scroll > view.H + 170) { playRoot.remove(o.grp); rail3 = null; return; }
  if (o.wgf !== info.gf) { o.wgf = info.gf; const z = rnd(-120, 50); if (info.gf % 4 === 0) smoke.add({ x: X3(e.x) + rnd(-22, 22), y: o.y + rnd(20, 38), z: e.wy + z, vx: rnd(-0.05, 0.15), vy: rnd(0.3, 0.55), vz: rnd(-0.05, 0.05), life: rnd(80, 130), s0: 8, s1: rnd(24, 36), c: blackSmoke, drag: 0.988 });
    if (info.gf % 3 === 0) fire.add({ x: X3(e.x) + rnd(-20, 20), y: o.y + 25, z: e.wy + z, vx: 0, vy: rnd(0.15, 0.35), vz: 0, life: rnd(14, 24), s0: 6, s1: 1, c: fireCol, drag: 0.9 }); }
}
/* the Winter Wolf: two armoured trains (models-wolf.js), nothing of their art drawn. Every car stands on the rails where the game has it and turns with them; the wheels turn with the way it makes. The
   core burns in the locomotive's forehead; it throws its head back and howls before the Wolf Pack's rockets, which leave the rack one by one, and spits fire as the core fires. A train that is
   beaten stays on its rails as a burnt wreck, its cars knocked off them */
let wolf3 = null; const wolfKits = [], wolfGuns = {}, wM = new THREE.Matrix4(), wP = new THREE.Vector3(), wQ = new THREE.Quaternion(), wS = new THREE.Vector3(), wX = new THREE.Vector3(1, 0, 0);
function wolf(e) { const grp = new THREE.Group(); playRoot.add(grp); return { id: e.id, grp, e, trains: e.wolf.map(t => wolfTrain3(e, t, grp)), gf: -1 }; }
function wolfTrain3(e, t, root) {
  const w = t.white ? 1 : 0, K = wolfKits[w] || (wolfKits[w] = wolfKit(w)), grp = new THREE.Group(), glow = c => new THREE.MeshBasicMaterial({ color: c }); root.add(grp); grp.visible = false;
  const T = { grp, K, white: w, roll: 0, howl: 0, jerk: 0, cd: 0, dead: 0, coreMat: glow(0xff5522), eyeMat: glow(0x66ccff), jawMat: glow(0x661105), cars: [] }, put = (par, g, m = K.mats.skin) => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; par.add(q); return q; };
  t.cars.forEach((_, i) => { const c = { grp: new THREE.Group(), guns: [], y: null, last: null, W: i ? K.wheels.car : K.wheels.loco }; grp.add(c.grp); c.hull = [put(c.grp, i ? K.cars[['main', 'rocket', 'aa'][i - 1]] : K.loco)]; c.wheels = new THREE.InstancedMesh(K.wheel, K.mats.skin, c.W.length); c.wheels.frustumCulled = false; c.grp.add(c.wheels);
    if (!i) { T.head = new THREE.Group(); T.head.position.set(...headAt); c.grp.add(T.head); c.hull.push(put(T.head, K.head)); T.core = new THREE.Mesh(K.core, T.coreMat); T.head.add(T.core, new THREE.Mesh(K.eyes, T.eyeMat)); c.grp.add(new THREE.Mesh(K.jaw, T.jawMat)); T.rod = put(c.grp, K.rod); }
    T.cars.push(c); });
  for (const g of t.guns) { const p = e.bp[g.at], k = p.k === 'main' && g.car === 0 ? 'loco' : p.k, key = k + w, G = wolfGuns[key] || (wolfGuns[key] = wolfGun(k, w)), mount = new THREE.Group(), yaw = new THREE.Group(), stub = new THREE.Mesh(stubGeo, stubMat), c = T.cars[g.car];
    const o = { at: g.at, k, x: g.x, z: g.z, m: { grp: mount, yaw }, stub, meshes: [put(yaw, G.geo)] }; mount.position.set(g.x, WOLF_DECK + G.rise, g.z); mount.add(yaw); c.grp.add(mount, stub); c.hull.push(put(c.grp, G.base)); c.hull[c.hull.length - 1].position.copy(mount.position); stub.scale.setScalar(G.stub); stub.position.set(g.x, WOLF_DECK + G.rise + 0.9, g.z); stub.visible = false;
    if (G.lift) { o.lift = new THREE.Group(); o.lift.position.set(G.liftAt[0], G.liftAt[1], 0); const s = new THREE.Group(); s.position.x = -G.liftAt[0]; o.lift.add(s); o.meshes.push(put(s, G.lift)); o.rockets = G.tubes.map(q => { const r = put(s, G.rocket); r.position.set(...q); return r; }); yaw.add(o.lift); T.rack = o; }
    c.guns.push(o); }
  if (!K.mats.hit.userData.low) lowDepth(K.mats.hit).userData.low = true; lowAll(grp); return T;
}
/* the gorge the two trains fight in (gorge-rules.js, gorge3d.js) */
const gorge3 = createGorge({ B: () => B, info: () => info, X3, FLY, W, smoke, fire, camera, eye: hallEye, get noise() { return canyon.noise; }, kit: w => wolfKits[w] || (wolfKits[w] = wolfKit(w)), get burnt() { return fortBurnt; }, headAt, boom: (x, wy, alt, size) => explodeAt(x, wy, alt, size, true) }); playRoot.add(gorge3.root);
const STORM = new THREE.Color(0xdce6f2); let fogWas = null, iceWas = null; const ICE = new THREE.Color(), DAYL = new THREE.Color(0xcfe2f0);
const snow3 = createSnow({ B: () => B, info: () => info, X3, W, smoke, fire, hAt, kit: w => wolfKits[w] || (wolfKits[w] = wolfKit(w)), headAt, run: () => B.SLAB.run });
function wolfFrame(o, e) {
  const gf = info ? info.gf : 0, dt = o.gf === gf ? 0 : 1, fl = e.dying && (gf >> 2) & 1; o.e = e; o.gf = gf;
  e.wolf.forEach((t, ti) => { const T = o.trains[ti], K = T.K; T.grp.visible = t.on && !T.gone; if (!t.on || T.gone) return;
    if (t.dead) { wolfBurn(T); }
    t.cars.forEach(([x, y, a], i) => { const c = T.cars[i], gx = e.x + x, gy = e.wy + y; if (T.dead && c.last !== null) return; /* (a wreck stays where it was hit) */
      const rl = gorge3.railAt(gx, gy), h = rl !== null ? rl + 1.9 : Math.max(hAt(gx, gy), hAt(gx - 6, gy - 12), hAt(gx + 6, gy + 12), 0.3); if (t.st) c.grp.visible = t.st[i]; c.y = c.y === null || rl !== null ? h : lerp(c.y, h, 0.12); c.grp.position.set(X3(gx), c.y, gy); c.grp.rotation.y = -a;
      const d = c.last === null || Math.abs(gy - c.last) > 40 ? 0 : gy - c.last; c.last = gy; if (!i) T.roll += d * (T.white ? -1 : 1) / K.wheels.loco[0][3]; c.d = d;
      c.W.forEach(([wx, wy, wz, r], n) => c.wheels.setMatrixAt(n, wM.compose(wP.set(wx, wy, wz), wQ.setFromAxisAngle(wX, T.roll * K.wheels.loco[0][3] / r), wS.set(r, r, r)))); c.wheels.instanceMatrix.needsUpdate = true; });
    if (T.dead) return;
    T.rod.position.set(0, K.wheels.loco[0][1] - Math.sin(T.roll) * 2, Math.cos(T.roll) * 2);
    const p = e.bp[t.core], hit = p.hit && (gf & 2), hurt = 1 - t.hp, L = T.cars[0].grp, angry = !!t.pack || t.ram || t.hp < 0.5;
    /* the howl: the head goes back for the first 70 frames of the Wolf Pack; a shot of the core jerks it */
    if (dt) { const up = t.pack && t.pack[0] < 74 ? Math.min(1, t.pack[0] / 16) : 0; T.howl = lerp(T.howl, up, 0.16); T.jerk *= 0.86; if (t.ready && t.cd > T.cd + 5) { T.jerk = 1; wolfBreath(T); } T.cd = t.cd; if (t.pack && t.pack[0] > 14 && t.pack[0] < 66 && gf % 3 === 0) wolfBreath(T, 1); }
    T.head.rotation.x = -0.34 * T.howl - 0.12 * T.jerk + Math.sin(gf * 0.05 + ti * 2) * 0.012;
    const b = (0.8 + 0.2 * Math.sin(gf * 0.13 + ti) + hurt * 0.4 + T.jerk * 0.8) * (t.shut ? 0.16 : t.st ? 1.7 : 1); if (hit) T.coreMat.color.setRGB(3, 3, 3); else T.coreMat.color.setRGB(2.1 * b, 0.42 * b + hurt * 0.25, 0.1 * b);
    const f = 0.8 + 0.2 * Math.sin(gf * 0.15); if (angry) T.eyeMat.color.setRGB(2.4 * f, 0.3, 0.14); else T.eyeMat.color.setRGB(0.4 * f, 1.35 * f, 2.2 * f); T.jawMat.color.setRGB(0.35 + (T.howl + T.jerk) * 2.2, 0.05 + (T.howl + T.jerk) * 0.6, 0.02 + T.howl * 0.1);
    for (const c of T.cars) { for (const q of c.hull) q.material = fl ? K.mats.hit : K.mats.skin;
      for (const g of c.guns) { const q = e.bp[g.at], h = fl || (q.hit && (gf & 2)); g.m.yaw.rotation.y = -q.a - c.grp.rotation.y; g.m.grp.visible = !q.dead && !q.off; g.stub.visible = q.dead; for (const m of g.meshes) m.material = h ? K.mats.hit : K.mats.skin;
        if (g.k === 'mortar' && t.av && dt && gf % 2 === 0) { g.m.grp.getWorldPosition(wP); fire.add({ x: wP.x, y: wP.y + 7, z: wP.z, vx: 0, vy: 0.1, vz: 0, life: 9, s0: 7, s1: 3, c: () => [1.6, 0.4, 0.2, 0.6] }); } } }
    if (T.rack) { const r = T.rack, up = t.pack ? 1 : 0; if (dt) r.up = lerp(r.up || 0, up, 0.1); r.lift.rotation.z = (r.up || 0) * 0.85; r.rockets.forEach((q, i) => { q.visible = !t.pack || i >= t.pack[1]; }); }
    if (!dt) return;
    /* steam from the funnel, sparks off the wheels, snow thrown up by the plough */
    if (gf % 4 === 0) { L.localToWorld(wP.copy(K.stack)); smoke.add({ x: wP.x, y: wP.y, z: wP.z, vx: rnd(-0.1, 0.1), vy: rnd(0.2, 0.35), vz: rnd(0.1, 0.3), life: rnd(45, 75), s0: 4, s1: rnd(11, 16), c: smokeCol(lvNight), drag: 0.97 }); }
    if (gf % 3 === 0) { const c = T.cars[gf % 4], w = c.W[Math.floor(rnd(0, c.W.length))]; c.grp.localToWorld(wP.set(w[0], 0.8, w[2])); fire.add({ x: wP.x, y: wP.y, z: wP.z, vx: rnd(-0.5, 0.5), vy: rnd(0.2, 0.7), vz: rnd(-0.6, 0.6), life: rnd(8, 16), s0: 1.5, s1: 0.4, c: sparkCol, drag: 0.94, rise: -0.05 }); }
    if (gf % 3 === 1) { const s = rnd() < 0.5 ? 1 : -1; L.localToWorld(wP.set(s * 14, 2, 19)); smoke.add({ x: wP.x, y: wP.y, z: wP.z, vx: s * rnd(0.3, 0.7), vy: rnd(0.15, 0.4), vz: rnd(-0.2, 0.2), life: rnd(22, 40), s0: 3, s1: rnd(7, 11), c: snowCol, drag: 0.95 }); } });
}
const snowCol = f => [0.86, 0.91, 0.98, 0.5 * (1 - f)], breathCol = f => [0.8, 0.86, 0.95, 0.4 * (1 - f) * Math.min(1, f * 5)];
/* out of its mouth: fire as the core fires, frozen breath while it howls */
function wolfBreath(T, howl) {
  const L = T.cars[0].grp, a = L.rotation.y; L.localToWorld(wP.set(0, 17, 27)); const dx = Math.sin(a), dz = Math.cos(a);
  if (howl) { smoke.add({ x: wP.x + rnd(-2, 2), y: wP.y + 4, z: wP.z, vx: dx * rnd(0.6, 1.4) + rnd(-0.5, 0.5), vy: rnd(0.3, 0.7), vz: dz * rnd(0.6, 1.4), life: rnd(30, 50), s0: 4, s1: rnd(12, 18), c: breathCol, drag: 0.95 }); return; }
  for (let i = 0; i < 12; i++) { const v = rnd(0.8, 2.2), s = rnd(-0.35, 0.35); fire.add({ x: wP.x, y: wP.y, z: wP.z, vx: (dx + s * dz) * v, vy: rnd(-0.05, 0.25), vz: (dz - s * dx) * v, life: rnd(9, 18), s0: rnd(4, 6.5), s1: 1.5, c: fireCol, drag: 0.91 }); }
}
/* a train beaten: burnt, its cars knocked askew off the rails, its head hanging */
function wolfBurn(T) {
  if (T.dead) return; T.dead = 1; T.grp.traverse(q => { if (q.isMesh && q.material !== stubMat) q.material = fortBurnt; }); T.head.rotation.x = 0.1; T.core.visible = false;
  T.cars.forEach((c, i) => { const s = (i & 1 ? 1 : -1) * (T.white ? -1 : 1); c.grp.rotation.order = 'YXZ'; c.grp.rotation.y += s * [0.05, 0.1, 0.07, 0.12][i]; c.grp.rotation.z = s * [0.05, 0.1, 0.14, 0.08][i]; c.grp.position.x += s * [0.5, 2, 1.4, 2.4][i]; c.grp.position.y -= 1;
    c.guns.forEach((g, j) => { const big = g.k === 'main' || g.k === 'loco'; g.m.grp.visible = big; g.stub.visible = !big; if (big) g.m.grp.rotation.set(0.1 * s, 0, 0.09); }); });
}
function wolfSmoulder(o) {
  const live = o.trains.filter(T => T.dead && !T.gone); if (o.wgf === info.gf) return live.length; o.wgf = info.gf;
  for (const T of live) { if (Math.min(...T.cars.map(c => c.grp.position.z)) - 34 + info.scroll > view.H + 60) { T.gone = true; T.grp.visible = false; continue; }
    const c = T.cars[Math.floor(rnd(0, 4))].grp.position; if (info.gf % 5 === 0) smoke.add({ x: c.x + rnd(-8, 8), y: c.y + rnd(17, 26), z: c.z + rnd(-16, 16), vx: rnd(-0.05, 0.15), vy: rnd(0.3, 0.5), vz: rnd(-0.05, 0.05), life: rnd(70, 110), s0: 6, s1: rnd(18, 28), c: blackSmoke, drag: 0.988 });
    if (info.gf % 4 === 0) fire.add({ x: c.x + rnd(-8, 8), y: c.y + 19, z: c.z + rnd(-16, 16), vx: 0, vy: rnd(0.15, 0.35), vz: 0, life: rnd(14, 24), s0: 5, s1: 1, c: fireCol, drag: 0.9 }); }
  return live.length;
}
function wolfWreck(o) { for (const T of o.trains) if (T.grp.visible) wolfBurn(T); if (!wolfSmoulder(o)) { playRoot.remove(o.grp); wolf3 = null; } }
/* the Black Fortress (models-skyfort.js), its art not drawn; its beams are, in the overlay (skyMarks in bridge.js). On its pad it stands on its wheels, runs up its propellers, lifts off and folds them. It flies
   a little under the ship's height, so its deck is where the game's shots are, turns with the game's lean and rolls to that side. An engine shot out stops, burns, and its orb and its conduit go dark; the
   great orb turns from teal to the core's violet as they go. The beak opens as the core charges. Beaten, it breaks along the keel: each half rolls over its wing and falls to the ground */
let sky3 = null, skyK = null; const SKYY = FLY - 10, sP = new THREE.Vector3(), skyDark = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
const orbPaint = (g, R) => { const P = g.attributes.position, C = g.attributes.color, r = g.parameters.radius; for (let i = 0; i < P.count; i++) { const u = clamp((P.getY(i) * 0.95 + P.getZ(i) * 0.3) / r, 0, 1), a = u < 0.72, q = (a ? u / 0.72 : (u - 0.72) / 0.28) ** 2; C.setXYZ(i, ...[0, 1, 2].map(k => lerp(R[a ? 0 : 1][k], R[a ? 1 : 2][k], q))); } C.needsUpdate = true; };
function orbMesh([x, y, z, r], tint, par) {
  const g = new THREE.SphereGeometry(r, 26, 18); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)); orbPaint(g, tint);
  const q = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true })), h = new THREE.Mesh(new THREE.RingGeometry(r * 1.02, r * 1.7, 32, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x2fbf9f, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false })); q.position.set(x, y, z); h.position.y = r * 0.5; q.add(h); par.add(q);
  return { q, h, tint, set(t) { if (this.tint === t) return; this.tint = t; orbPaint(g, t); h.material.color.setHex(t === TINT.violet ? 0x7a50e0 : 0x2fbf9f); h.visible = t !== TINT.out; } };
}
function sky(e) {
  const K = skyK || (skyK = fortressKit()), skin = K.mats.skin, grp = new THREE.Group(), body = new THREE.Group(), glow = c => new THREE.MeshBasicMaterial({ color: c }), hull = []; grp.add(body); playRoot.add(grp);
  /* a half each, turning about the middle of its wing; everything of that side hangs on it */
  const halves = [1, -1].map((s, i) => { const h = new THREE.Group(), g = new THREE.Group(); h.position.x = s * 35; g.position.x = -s * 35; h.add(g); body.add(h); hull.push([mesh3(K.halves[i], skin, g), skin]); const torn = mesh3(K.torn[i], skin, g); torn.visible = false; return { s, h, g, torn }; }), side = x => halves[x < 0 ? 1 : 0].g;
  const eyeMat = glow(0x600a06), feedMat = glow(0x2fbf9f), eyes = mesh3(K.eyes, eyeMat, body, false), feed = mesh3(K.veins[4], feedMat, body, false), great = orbMesh(SKY_ORB, TINT.teal, body), core = orbMesh(CORE, TINT.violet, body); core.h.material.color.setHex(0x7a50e0);
  const gear = mesh3(K.gear, skin, body), beak = [1, -1].map((s, i) => { const b = new THREE.Group(); b.position.set(s * SKY_BEAK[0], SKY_BEAK[1], SKY_BEAK[2]); side(s).add(b); hull.push([mesh3(K.beak[i], skin, b), skin]); return b; }), doors = [1, -1].map((s, i) => { const d = mesh3(K.doors[i], skin, side(s)); return d; });
  const engines = [], guns = [], pods = [];
  e.bp.forEach((p, at) => {
    if (p.k === 'engine') { const i = engines.length, [x, z, y] = ENGINES[i], g = new THREE.Group(), v = glow(0x2fbf9f); g.position.set(x, y, z); side(x).add(g); const m = mesh3(K.engine, skin, g), prop = mesh3(K.prop, skyDark, g), orb = orbMesh(EORB, TINT.teal, g), f = new THREE.Mesh(new THREE.ConeGeometry(3.3, 22, 12).rotateX(-Math.PI / 2).translate(0, 0, -11), orbFlame); prop.position.z = PROP; f.position.z = -16; g.add(f); mesh3(K.veins[i], v, side(x), false); engines.push({ at, g, m, prop, orb, f, v, x, z, rpm: 0, dead: false }); }
    else if (p.k === 'main' || p.k === 'aa') { const G = K.guns[p.k], mount = new THREE.Group(), yaw = new THREE.Group(), stub = new THREE.Mesh(stubGeo, stubMat); mount.position.set(p.x, G.y, p.y); stub.scale.setScalar(G.stub); stub.position.set(p.x, G.y + 0.6, p.y); stub.visible = false; mount.add(yaw); side(p.x).add(mount, stub); const base = mesh3(G.base, skin, side(p.x)); base.position.set(p.x, G.y, p.y); hull.push([base, skin]); guns.push({ at, k: p.k, m: { grp: mount, yaw }, stub, meshes: [mesh3(G.geo, skin, yaw)] }); }
    else if (p.k === 'lance') { const g = new THREE.Group(), lens = new THREE.Mesh(new THREE.CircleGeometry(2, 18), glow(0x9c1c1c)); mesh3(K.pod, skin, g); lens.position.z = 8.75; g.add(lens); g.visible = false; side(p.x).add(g); pods.push({ at, g, lens, s: Math.sign(p.x), out: 0 }); } });
  return { id: e.id, e, K, grp, body, hull, halves, eyes, eyeMat, feed, feedMat, great, core, gear, beak, doors, engines, guns, pods, gf: -1, open: 0, bay: 0, roll: 0, y: null, dead: 0 };
}
const skyPt = (o, par, x, y, z) => par.localToWorld(sP.set(x, y, z));
function skyFrame(o, e) {
  const gf = info ? info.gf : 0, n = o.gf < 0 ? 1 : clamp(gf - o.gf, 0, 8), F = e.sky, K = o.K, die = F.die >= 0, fl = die && F.split < 0 && (gf >> 2) & 1, up = clamp(F.up, 0, 1), run = F.ph === 'parked' ? 0 : F.ph === 'spool' ? clamp(F.pt / 90, 0, 1) : 1; o.gf = gf; o.e = e;
  const live = o.engines.filter(q => !e.bp[q.at].dead).length, k1 = q => 1 - (1 - q) ** n;
  /* where it is: on the pad, lifting, in the air (sagging as its engines go), falling */
  const gy = Math.max(hAt(e.x, e.wy), 0.3) + SKY_GEAR * F.size; o.y = lerp(gy, SKYY - (4 - live) * 0.8 + Math.sin(gf * 0.03) * 0.8, up * up * (3 - 2 * up)); o.gy = gy - SKY_GEAR * F.size;
  o.grp.position.set(X3(e.x), o.y, e.wy); o.grp.scale.setScalar(F.size); o.grp.rotation.y = -F.tilt - (e.hd || 0); o.roll = lerp(o.roll, -F.tilt * 0.9 + (up >= 1 && !die ? Math.sin(gf * 0.021) * 0.012 : 0), k1(0.06)); o.body.rotation.set(up > 0 && up < 1 ? -0.07 * Math.sin(Math.PI * up) : 0, 0, o.roll);
  if (F.ph === 'spool') o.grp.position.x += Math.sin(gf * 1.7) * 0.25 * run;
  for (const [q, m] of o.hull) q.material = fl ? K.mats.hit : m;
  const gr = 1 - clamp((up - 0.25) / 0.5, 0, 1); o.gear.visible = gr > 0.02; o.gear.scale.y = Math.max(0.02, gr);
  /* the engines */
  for (const q of o.engines) { const p = e.bp[q.at], dead = p.dead; if (dead && !q.dead) { q.dead = true; q.m.material = fortBurnt; q.orb.set(TINT.out); q.orb.q.material.color.setScalar(1); q.v.color.setRGB(0.02, 0.025, 0.03); q.f.visible = false; q.g.rotation.x = 0.07; } q.rpm = lerp(q.rpm, dead || die ? 0 : run, k1(dead ? 0.02 : 0.05)); q.prop.rotation.z += n * q.rpm * (q.x < 0 ? 0.83 : -0.83);
    if (dead) continue; q.m.material = fl || (p.hit && (gf & 2)) ? K.mats.hit : K.mats.skin; const b = (0.16 + 0.84 * run) * (0.85 + 0.15 * Math.sin(gf * 0.11 + q.x)); q.orb.q.material.color.setScalar(0.25 + b); q.v.color.setRGB(0.18 * b, 1.05 * b, 0.86 * b); q.f.visible = run > 0.1 && !die; q.f.scale.set(1, 1, run * (0.8 + ((gf >> 1) & 1) * 0.15 + (F.ph === 'lift' ? 0.7 : 0)) * rnd(0.9, 1.1)); }
  /* the orbs, the eyes, the beak */
  const wild = live === 0, hot = Math.max(F.charge, F.fire ? 1 : 0), b = (0.25 + 0.75 * run) * (0.9 + 0.12 * Math.sin(gf * (wild ? 0.3 : 0.09))) * (F.stun && (gf & 6) ? 0.3 : 1); o.great.set(wild ? TINT.violet : TINT.teal); o.great.q.material.color.setScalar(b * (0.55 + live * 0.12 + (wild ? 0.35 : 0) + hot * 0.4)); o.great.h.material.opacity = 0.2 * b; o.great.q.rotation.y += n * 0.01;
  { const c = 0.4 + 1.1 * hot + 0.3 * Math.sin(gf * 0.12) ** 2; if (wild) o.feedMat.color.setRGB(0.75 * c, 0.4 * c, 1.7 * c); else o.feedMat.color.setRGB(0.16 * c * b, 0.9 * c * b, 0.74 * c * b); }
  o.open = lerp(o.open, die ? 0.5 : hot ? 0.35 + 0.65 * hot : F.stun ? 0.6 : 0, k1(0.12)); o.beak.forEach((q, i) => { q.rotation.y = (i ? -1 : 1) * o.open * 0.42; q.rotation.z = (i ? -1 : 1) * o.open * -0.06; });
  o.core.q.visible = F.hp > 0 && !die; o.core.q.scale.setScalar(0.94 + 0.06 * Math.sin(gf * 0.12) + hot * 0.4); o.core.q.material.color.setScalar(F.hit && (gf & 2) ? 3 : (0.35 + 0.65 * run) * (0.95 + 1.1 * hot) * (F.stun && (gf & 4) ? 0.3 : 1)); o.core.h.material.opacity = 0.18 + 0.4 * hot;
  { const c = (0.12 + 0.88 * run) * (0.8 + 0.2 * Math.sin(gf * 0.12) + (4 - live) * 0.22 + hot * 0.8) * (die ? 0.2 : 1); o.eyeMat.color.setRGB(1.7 * c, 0.16 * c, 0.07 * c); }
  /* the guns, the bay, the lances */
  for (const g of o.guns) { const p = e.bp[g.at]; g.m.yaw.rotation.y = -p.a - o.grp.rotation.y; g.m.grp.visible = !p.dead && !p.off; g.stub.visible = p.dead; for (const m of g.meshes) m.material = fl || (p.hit && (gf & 2)) ? K.mats.hit : K.mats.skin; }
  const bay = e.bp.find(p => p.k === 'bay'); o.bay = bay.dead ? 1 : lerp(o.bay, F.bay, k1(0.3)); o.doors.forEach((d, i) => { d.position.x = (i ? -1 : 1) * o.bay * 9.4; d.rotation.z = (i ? 1 : -1) * o.bay * 0.12; d.material = bay.dead ? fortBurnt : fl || (bay.hit && (gf & 2)) ? K.mats.hit : K.mats.skin; });
  for (const q of o.pods) { const p = e.bp[q.at]; q.out = lerp(q.out, p.off ? 0 : 1, k1(0.06)); q.g.visible = q.out > 0.03; q.g.position.set(q.s * POD[0], POD[1] - 3.4 * (1 - q.out), lerp(-8, POD[2], q.out)); const m = q.g.children[0]; m.material = p.dead ? fortBurnt : p.hit && (gf & 2) ? K.mats.hit : K.mats.skin; q.g.rotation.x = p.dead ? 0.5 : 0; q.lens.visible = !p.dead && !die; if (F.lance === 'fire') q.lens.material.color.setRGB(2, 3.2, 3.6); else if (F.lance === 'charge') q.lens.material.color.setRGB(0.4, 1.5 + ((gf & 4) ? 0.8 : 0), 2.2); else q.lens.material.color.setRGB(0.9, 0.08, 0.05); }
  /* the break: each half slides off, rolls over its wing and falls */
  if (F.split >= 0) { const t = F.split, f = clamp(t / 229, 0, 1), drop = o.y - o.gy; if (!o.broken) { o.broken = true; for (const q of [o.eyes, o.feed, o.great.q, o.core.q]) q.visible = false; for (const h of o.halves) h.torn.visible = true; for (const q of o.engines) q.orb.q.visible = q.f.visible = false; skyBurst(o); }
    for (const h of o.halves) { h.h.position.set(h.s * (35 + t * 0.15 + t * t * 0.0006), -(drop - 7.6) * f ** 1.7, t * 0.08 + t * t * 0.0004); h.h.rotation.set(-0.16 * f, -h.s * t * t * 0.00003, -h.s * (0.5 * Math.sin(Math.PI * Math.min(1, f * 1.15)) * (1 - f * 0.55) + 0.04 * f)); } }
  if (n > 0 && o.id !== -1) skySmoke(o, e, F, run);
}
function skyBurst(o) { o.grp.updateMatrixWorld(true); for (let i = 0; i < 70; i++) { const z = rnd(-60, 50), v = rnd(0.6, 2.6), a = rnd(0, TAU); skyPt(o, o.body, 0, rnd(-4, 9), z); fire.add({ x: sP.x, y: sP.y, z: sP.z, vx: Math.cos(a) * v, vy: rnd(0, 1.6), vz: Math.sin(a) * v * 0.6, life: rnd(18, 40), s0: rnd(3, 9), s1: 1, c: i % 3 ? fireCol : sparkCol, drag: 0.94, air: true }); } }
function skySmoke(o, e, F, run) {
  const gf = info.gf, puff = (c, s0, s1, life, vz = 0) => smoke.add({ x: sP.x, y: sP.y, z: sP.z, vx: rnd(-0.12, 0.12), vy: rnd(0.08, 0.3), vz, life, s0, s1, c, drag: 0.97, air: true }), burn = (s0, vz = -0.2) => fire.add({ x: sP.x, y: sP.y, z: sP.z, vx: rnd(-0.12, 0.12), vy: rnd(0.12, 0.4), vz: rnd(vz, 0), life: rnd(14, 26), s0, s1: 1.4, c: fireCol, drag: 0.9, air: true }); o.grp.updateMatrixWorld(true);
  if (F.ph === 'spool' && gf % 2 === 0) { const q = o.engines[gf / 2 & 3]; skyPt(o, q.g, 0, 2, -18); puff(smokeCol(lvNight), 4, rnd(12, 18), rnd(40, 60), -rnd(0.4, 1.2)); }
  if (F.ph === 'lift' && F.pt < 110) for (let i = 0; i < 2; i++) { const a = rnd(0, TAU), c = Math.cos(a), s = Math.sin(a); smoke.add({ x: X3(e.x) + c * 40, y: o.gy + 2, z: e.wy + s * 34, vx: c * rnd(0.8, 2), vy: rnd(0.05, 0.25), vz: s * rnd(0.8, 2), life: rnd(36, 60), s0: 6, s1: rnd(16, 26), c: smokeCol(lvNight), drag: 0.95 }); }
  for (const q of o.engines) if (q.dead && F.split < 0) { if (gf % 3 === 0) { skyPt(o, q.g, rnd(-2, 2), 6, rnd(-10, 4)); puff(blackSmoke, 4, rnd(11, 17), rnd(46, 70), -rnd(0.2, 0.5)); } if (gf % 4 === 1) { skyPt(o, q.g, rnd(-3, 3), 5, rnd(-8, 6)); burn(rnd(3, 6)); } }
  if (F.stun && gf % 3 === 0) { skyPt(o, o.body, rnd(-14, 14), 9, rnd(42, 64)); fire.add({ x: sP.x, y: sP.y, z: sP.z, vx: rnd(-1, 1), vy: rnd(0.2, 0.9), vz: rnd(-1, 1), life: 14, s0: 2, s1: 0.5, c: f => [3, 1.8, 6, 1 - f], drag: 0.95, air: true }); }
  if (F.die >= 0) for (const h of o.halves) for (let i = 0; i < (F.split >= 0 ? 2 : 1); i++) { skyPt(o, h.g, h.s * (F.split >= 0 ? rnd(1, 30) : rnd(4, 80)), 8, rnd(-50, 40)); if (gf & 1) burn(rnd(5, 11)); else puff(blackSmoke, 6, rnd(16, 26), rnd(50, 80)); }
}
/* what is left of it: two burnt halves on the ground (in water they sink) */
function skyWreck(o) {
  if (!o.dead) { o.dead = 1; o.wet = !!B.water(o.e.x, o.e.wy); o.wgf = info.gf; o.sunk = 0; o.grp.traverse(q => { if (q.isMesh && q.material !== stubMat) q.material = fortBurnt; }); for (const q of [...o.pods.map(p => p.lens), ...o.engines.map(q => q.f)]) q.visible = false; for (const q of o.engines) q.orb.q.visible = false; o.gear.visible = false; }
  const e = o.e; if (e.wy + info.scroll > view.H + 190 || o.sunk > 140) { playRoot.remove(o.grp); sky3 = null; return; }
  const n = info.gf - o.wgf; if (n <= 0) return; o.wgf = info.gf; if (o.wet) { o.sunk += n; o.grp.position.y -= n * 0.16; } o.grp.updateMatrixWorld(true);
  for (const h of o.halves) { skyPt(o, h.g, h.s * rnd(2, 60), 7, rnd(-40, 40)); if (info.gf % 4 === 0) smoke.add({ x: sP.x, y: sP.y, z: sP.z, vx: rnd(-0.05, 0.15), vy: rnd(0.3, 0.55), vz: rnd(-0.05, 0.05), life: rnd(80, 130), s0: 7, s1: rnd(22, 34), c: o.wet ? foamCol : blackSmoke, drag: 0.988 }); if (!o.wet && info.gf % 3 === 0) fire.add({ x: sP.x, y: sP.y - 3, z: sP.z, vx: 0, vy: rnd(0.15, 0.35), vz: 0, life: rnd(14, 24), s0: 6, s1: 1, c: fireCol, drag: 0.9 }); }
}
/* Ravenhold: the whole castle (models-castle.js), nothing of its art drawn: the moat, the walls and the yards stand on the game's ground, which is left out under them (castleHole), and everything that
   drives or stands there stands on their heights (hAt asks castleAt). The keep with its raven, and the tower, whose top is where the game has it (it leans with the view); the core is an eye that
   looks where it aims, half shut until its armour opens; the ring round it turns with the Raven's Wheel, and the crows circle. The gates and the houses are models too and leave a ruin.
   Beaten, the tower falls in on itself and the keep burns out; the castle stays until it has left the screen */
let castle3 = null, townK = null, castleK = null, keepK = null;
const casU = { value: new THREE.Vector3() }, keepGuns = {}, yardKits = {}, yards = new Map(), eyeMat = new THREE.MeshBasicMaterial(), pupilMat = new THREE.MeshBasicMaterial({ color: 0x140404 }), crowMat = new THREE.MeshStandardMaterial({ color: 0x15161c, roughness: 0.8, side: THREE.DoubleSide });
const crowGeo = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 2.6, 0.9, 0, 0, -0.9, 0, 0, 0.9, 0, 0, 0, 0, -3.2, -0.9, 0, 0, 0.5, 0, 1, 4.6, 1.5, -0.4, 0.5, 0, -1.2, -0.5, 0, 1, -0.5, 0, -1.2, -4.6, 1.5, -0.4], 3)); g.computeVertexNormals(); return g; })();
const moatGeo = new THREE.PlaneGeometry(W + 2 * XPAD, 32).rotateX(-Math.PI / 2), QC = new URLSearchParams(location.search).get('castle'), moatMat = new THREE.MeshStandardMaterial({ color: castleLook(QC in LOOKS ? QC : 'raven').moat, /* (?castle=: another look for it) */ roughness: 0.42, metalness: 0.1, envMapIntensity: 0.35 }); /* (murky, still) */
function castleHole(m) { /* (casU: the gate's place, and whether there is a castle) */
  m.onBeforeCompile = s => { s.uniforms.uCas = casU; s.vertexShader = 'varying vec2 vCas;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCas = position.xz;');
    s.fragmentShader = 'uniform vec3 uCas; varying vec2 vCas;\n' + s.fragmentShader.replace('#include <map_fragment>', '{ float u = uCas.x - vCas.y; if (uCas.y > .5 && u > -26. && u < 1372. && (abs(vCas.x) < 111. || u < -4. || u > 1344.)) discard; }\n#include <map_fragment>'); };
  m.customProgramCacheKey = () => 'castleHole';
}
function castleAt(x, wy) { return castle3.town ? townHeight(x - W / 2, castle3.gate - wy) : heightAt(x - W / 2, castle3.gate - wy, castle3.tracks); }
/* where a gun or a fort of its stands: the game lets one fort and one gun a side overlap, here they stand 9 and 10 px apart from there; the guns on that spot are smaller */
function castleSpot(e) { if (!castle3 || castle3.town) return null; const u = castle3.gate - e.wy, a = Math.abs(e.x - W / 2); return Math.abs(u - 230) < 3 && Math.abs(a - 82) < 3 ? [-9, 1] : Math.abs(u - 220) < 3 && Math.abs(a - 95) < 3 ? [10, 0.7] : null; }
const mesh3 = (g, m, par, shadow = true) => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = shadow; par.add(q); return q; };
/* a kit's stone, iron and glow, in a group */
function solid3(K, M2, par) { const L = []; if (K.stone) L.push([mesh3(K.stone, M2.stone, par), M2.stone, M2.hitS]); if (K.iron) L.push([mesh3(K.iron, M2.iron, par), M2.iron, M2.hitI]); if (K.glow) mesh3(K.glow, M2.glow, par, false); return L; }
function castle(e) {
  const town = !!e.cas.tower; if (town && !townK) townK = townKit(); const C = town ? townK : castleK && castleK.ruin === e.cas.ruin ? castleK : (castleK = Object.assign(castleKit(e.cas.ruin), { ruin: e.cas.ruin })), K = keepK || (keepK = keepKit()), M2 = K.mats, grp = new THREE.Group(), keep = new THREE.Group(), gate = e.cas.gate;
  C.floors.forEach(f => { const q = mesh3(f.geo, M2.floors[f.k], grp); q.castShadow = false; }); for (const b of C.bins) solid3(b, M2, grp); if (town) mesh3(C.crag, M.leaf, grp);
  const tracks = town ? [] : [-1, 1].map(s => [15, -1358].map((dz, i) => { const x = B.trackX(s, gate + dz); const q = mesh3(C.plank || (C.plank = bridgeKit()), M2.iron, grp); q.position.set(X3(x), FLOOR, dz); return x - W / 2; }));
  if (!town) for (const z of [15, -1358]) { const q = mesh3(moatGeo, moatMat, grp, false); q.position.set(0, -0.6, z); q.receiveShadow = true; }
  grp.position.set(0, 0, gate); playRoot.add(grp); keep.position.set(X3(e.x), 0, e.wy); playRoot.add(keep);
  const hull = solid3(K, M2, keep), shaft = new THREE.Group(), top = new THREE.Group(); shaft.matrixAutoUpdate = false; keep.add(shaft, top); hull.push([mesh3(K.shaft, M2.stone, shaft), M2.stone, M2.hitS]); mesh3(K.shaftGlow, M2.glow, shaft, false);
  hull.push([mesh3(K.top, M2.stone, top), M2.stone, M2.hitS], [mesh3(K.topIron, M2.iron, top), M2.iron, M2.hitI]); const flag = mesh3(K.flag, M2.iron, top, false); flag.position.set(7.4, 9.4, -22);
  if (town) keep.visible = false; const o = { id: e.id, town, half: town ? 212 : 112, gate, tracks, grp, keep, shaft, top, flag, hull, K, M2, e, dead: 0, lid: 0, cleared: new WeakSet() };
  o.guns = e.bp.map((p, i) => { const mount = new THREE.Group(), yaw = new THREE.Group(), stub = new THREE.Mesh(stubGeo, stubMat), up = i > 3; mount.add(yaw); stub.visible = false; (up ? top : keep).add(mount, stub); const at = up ? [p.x - e.cas.t[0], 0.7, p.y - e.cas.t[1]] : [p.x, DRUM, p.y]; mount.position.set(...at); stub.position.set(at[0], at[1] + 0.4, at[2]);
    if (p.k === 'core') { stub.scale.setScalar(2.6); o.rotor = new THREE.Group(); mount.add(o.rotor); mesh3(K.rotor, M2.iron, o.rotor); o.rotorGlow = mesh3(K.rotorGlow, M2.glow, o.rotor, false); const ball = new THREE.Group(); ball.position.y = 0.6; mount.add(ball); o.eye = mesh3(K.eye, eyeMat, ball, false); o.pupil = mesh3(K.pupil, pupilMat, ball, false); o.lids = [0, 1].map(k => { const h = new THREE.Group(); h.rotation.y = k * Math.PI; ball.add(h); return mesh3(K.lid, M2.iron, h); }); o.core = mount; return { m: { grp: mount, yaw: new THREE.Group() }, stub, meshes: o.lids.map(q => [q, M2.iron, M2.hitI]), core: true }; }
    const G = keepGuns[p.k] || (keepGuns[p.k] = keepGun(p.k)); stub.scale.setScalar(G.stub); return { m: { grp: mount, yaw }, stub, meshes: [[mesh3(G.geo, M2.iron, yaw), M2.iron, M2.hitI]] }; });
  o.crows = new THREE.InstancedMesh(crowGeo, crowMat, 12); o.crows.count = 0; o.crows.frustumCulled = false; o.crows.castShadow = true; playRoot.add(o.crows);
  return o;
}
/* the ground under it: its trees and houses go (each chunk once) */
function castleClear(o) {
  casU.value.set(o.gate, 1, 0);
  for (const [p, rec] of chunks) { if (o.cleared.has(rec)) continue; o.cleared.add(rec); const on = (x, wy, m = 2.5) => { const u = o.gate - wy, a = Math.abs(x - W / 2); if (o.town && u < 3) return u > -106 - m && a < 17 + m; return u > -29 - m && u < 1375 + m && (a < o.half + m || u < -4 + m || u > 1344 - m) || o.tracks.some(t => Math.abs(x - W / 2 - t[u < 600 ? 0 : 1]) < 11 && (Math.abs(u + 15) < 20 || Math.abs(u - 1358) < 20)); };
    if (rec.trees) for (const m of rec.trees.children) { let ch = false; m.userData.trees.forEach((t, i) => { if (!t.gone && on(t.x, t.y)) { t.gone = ch = true; m.setMatrixAt(i, crM.makeScale(0, 0, 0)); } }); if (ch) m.instanceMatrix.needsUpdate = true; }
    if (rec.bld) { const L = rec.bld.userData.list, keep = L.filter(b => !on(b.x0 + b.w / 2, b.wy0 + b.h / 2, 8)); if (keep.length !== L.length) { const g = buildingsGeo(keep, -(p + 1) * CH, CH * 3); rec.bld.geometry.dispose(); if (g) { rec.bld.geometry = g; rec.bld.userData.list = keep; } else { rec.grp.remove(rec.bld); rec.bld = null; } } } }
}
function castleGuns(o, e) {
  const gf = info ? info.gf : 0, F = e.cas, fl = e.dying && (gf >> 2) & 1, w = F.wheel, core = e.bp.find(p => p.k === 'core'), k = Math.max(0, F.th), y = lerp(LEAN + 1.2, TOP, k); o.e = e;
  for (const [q, m, h] of o.hull) q.material = fl ? h : m;
  o.top.position.set(F.t[0], y, F.t[1]); o.shaft.matrix.set(1, F.t[0], 0, 0, 0, y - LEAN, 0, LEAN, 0, F.t[1], 1, 0, 0, 0, 0, 1); o.shaft.matrixWorldNeedsUpdate = true;
  o.flag.rotation.y = -0.35 + 0.28 * Math.sin(gf * 0.07) + 0.1 * Math.sin(gf * 0.19);
  e.bp.forEach((p, i) => { const g = o.guns[i]; g.m.yaw.rotation.y = -p.a; g.m.grp.visible = !p.dead && !p.off; g.stub.visible = p.dead; for (const [q, m, h] of g.meshes) q.material = fl || (p.hit && (gf & 2)) ? h : m; });
  /* the eye */
  const open = w ? 1.15 : !F.awake ? 0.12 : F.open ? 0.95 : 0.4; o.lid = lerp(o.lid, open, 0.12); for (const q of o.lids) q.rotation.x = o.lid; o.pupil.rotation.y = -(w ? w[2] : core.a) + Math.PI;
  const b = (w ? 1.6 + 0.7 * Math.sin(gf * 0.3) : F.open ? 1.1 + 0.25 * Math.sin(gf * 0.12) : 0.7) * (core.hit && (gf & 2) ? 2.4 : 1); eyeMat.color.setRGB(2.3 * b, (0.34 + (1 - F.hp) * 0.3) * b, 0.1 * b);
  o.rotor.rotation.y = w ? -w[2] : -F.spin; o.rotorGlow.visible = !!w || F.open;
  o.crows.count = Math.min(12, F.crows.length); F.crows.slice(0, 12).forEach(([x, wy, ph], i) => { const l = o.crowAt && o.crowAt[i], a = l && (l[0] !== x || l[1] !== wy) ? Math.atan2(x - l[0], wy - l[1]) : l ? l[2] : 0; crM.makeRotationY(a).setPosition(X3(x), FLY + 6 + Math.sin(ph) * 1.5, wy); crM.scale(crS.set(1.25, 1 + 1.6 * Math.sin(ph * 2.4), 1.25)); o.crows.setMatrixAt(i, crM); (o.crowAt || (o.crowAt = []))[i] = [x, wy, a]; }); o.crows.instanceMatrix.needsUpdate = true;
}
const yardKit = k => k === 'gate' ? gateKit() : k === 'foundry' || k === 'airfield' ? worksKit(k) : houseKit(k);
/* the gates and the houses: a model each; shot down, a ruin stays */
function yardFrame(e) {
  let o = yards.get(e.id);
  if (!o) { const K = yardKits[e.yard] || (yardKits[e.yard] = yardKit(e.yard)), grp = new THREE.Group(); playRoot.add(grp); o = { K, grp, parts: solid3(K, castle3.M2, grp) }; yards.set(e.id, o); grp.position.set(X3(e.x), castle3.town ? FLOOR + wardAt(e.x - W / 2, castle3.gate - e.wy) : FLOOR, e.wy); }
  o.e = e; for (const [q, m, h] of o.parts) q.material = e.hit > 0 ? h : m;
}
function yardSweep(seen) {
  for (const [id, o] of yards) { if (seen.has(id)) continue; const y = o.e.wy + info.scroll;
    if (y > view.H + 60 || !o.K.ruin) { playRoot.remove(o.grp); yards.delete(id); continue; }
    if (!o.ruin) { o.ruin = true; o.grp.clear(); mesh3(o.K.ruin, fortBurnt, o.grp); o.t0 = info.gf; }
    if (o.gf !== info.gf) { o.gf = info.gf; const age = info.gf - o.t0; if (age < 1500 && info.gf % (age < 300 ? 5 : 11) === 0) smoke.add({ x: o.grp.position.x + rnd(-14, 14), y: FLOOR + 5, z: o.e.wy + rnd(-6, 6), vx: rnd(-0.05, 0.15), vy: rnd(0.25, 0.5), vz: rnd(-0.05, 0.05), life: rnd(60, 110), s0: 6, s1: rnd(16, 26), c: blackSmoke, drag: 0.988 }); if (age < 500 && info.gf % 6 === 0) fire.add({ x: o.grp.position.x + rnd(-14, 14), y: FLOOR + 3, z: o.e.wy + rnd(-6, 6), vx: 0, vy: rnd(0.15, 0.3), vz: 0, life: rnd(14, 24), s0: 5, s1: 1, c: fireCol, drag: 0.9 }); } }
}
/* beaten: nothing of the tower but its stump, the platform lying broken on the roof, the eye out */
function castleWreck(o) {
  if (!o.dead) { o.dead = 1; for (const q of [o.keep, o.top]) q.traverse(m => { if (m.isMesh && m.material !== stubMat) { if (m.material === o.M2.glow) m.visible = false; else m.material = fortBurnt; } }); o.shaft.visible = false; o.crows.visible = false; o.top.position.set(-3, LEAN + 2.6, -5); o.top.rotation.set(0.12, 0.5, -0.1); o.guns.forEach(g => { g.m.grp.visible = false; g.stub.visible = true; }); }
  if (o.gate - 1376 + info.scroll > view.H + 60) { playRoot.remove(o.grp, o.keep, o.crows); castle3 = null; casU.value.set(0, 0, 0); return; }
  if (o.wgf !== info.gf) { o.wgf = info.gf; const e = o.e; if (info.gf % 4 === 0) smoke.add({ x: X3(e.x) + rnd(-26, 26), y: rnd(16, 26), z: e.wy + rnd(-34, 34), vx: rnd(-0.05, 0.15), vy: rnd(0.3, 0.55), vz: rnd(-0.05, 0.05), life: rnd(80, 130), s0: 8, s1: rnd(24, 36), c: blackSmoke, drag: 0.988 });
    if (info.gf % 4 === 0) fire.add({ x: X3(e.x) + rnd(-26, 26), y: 19, z: e.wy + rnd(-30, 30), vx: 0, vy: rnd(0.15, 0.35), vz: 0, life: rnd(14, 24), s0: 6, s1: 1, c: fireCol, drag: 0.9 }); }
}
/* The Ravens' prototypes, on the pad and in the air: The Moth (models-moth.js) and the first, the Raven Prototype (models-raven.js). The Raven's beak opens as it winds up a salvo or a rocket, fire in its throat; its
   eyes smoulder, brighter with each phase; its wings give in a turn; its undercarriage folds away as it climbs off the pad, where the steps and the fuel cart stay behind. The Moth's wings beat, faster with each phase, the hindwings a little behind; its
   feelers sway; the big eyespots open and light up as it winds up its dust and stay lit while they spray. Its engines flicker before a lunge and flare through it. It dives in from above, banks as it swings, turns
   about to break off, and shot down it falls burning, one wing folding, to where the game leaves its crater; there it lies, or sinks */
const ravens = new Map(), dustP = new Particles(900, false), dustCol = f => [0.93, 0.83, 0.6, 0.9 * (1 - f * 0.55)], mothBurnt = new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x5a4a3e, roughness: 1, metalness: 0 }); let mothK = null;
const mothInk = new THREE.MeshBasicMaterial({ color: 0x120c09 }), lit3 = (r, g, b) => new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(r, g, b) });
function mothBuild() {
  const K = mothK || (mothK = mothKit()), grp = new THREE.Group(), body = new THREE.Group(), skins = [], eyeMat = lit3(0.8, 0.45, 0.12), smallMat = lit3(0.8, 0.45, 0.12), flames = []; grp.add(body); playRoot.add(grp);
  const put = (g, par) => { const q = mesh3(g, K.mats.skin, par); skins.push(q); return q; };
  put(K.body, body); const feel = new THREE.Group(); feel.position.set(...feelAt); body.add(feel); put(K.feelers, feel); const lenses = [], slits = [];
  const wings = [1, -1].map((s, i) => { const W2 = ['fore', 'hind'].map(k => { const w = new THREE.Group(), [x, y, z, r] = K.eyes[k], lens = mesh3(K.eye, k === 'fore' ? eyeMat : smallMat, w, false); w.position.x = s * HINGE; body.add(w); put(K[k][i], w); lens.position.set(s * (x - HINGE), y, z); lens.userData.r = r; lens.scale.setScalar(r); lenses.push(lens);
      if (k === 'fore') { const q = mesh3(K.slit, mothInk, w, false); q.position.set(s * (x - HINGE), y + r * 0.42, z); slits.push(q); for (const [a, b, c, n] of K.flames) { const f = new THREE.Mesh(new THREE.ConeGeometry(1.1 * n, 7 * n, 8).rotateX(-Math.PI / 2).translate(0, 0, -3.5 * n), M.flame); f.position.set(s * (a - HINGE), b, c); w.add(f); flames.push(f); } }
      return w; }); return { s, fore: W2[0], hind: W2[1] }; });
  return { K, moth: true, grp, body, skins, feel, wings, lenses, slits, eyeMat, smallMat, flames, lift: 0, skin: K.mats.skin, hot: K.mats.hit, burnt: mothBurnt, open: 0, beat: 0 };
}
const orbFlame = new THREE.MeshBasicMaterial({ color: 0x7af0d0, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
function ravenBuild(look = opt.raven) {
  const orb = look === 'orb', K = ravenKs[orb] || (ravenKs[orb] = orb ? orbKit() : ravenKit()), grp = new THREE.Group(), body = new THREE.Group(), skins = [], flames = [], eyeMat = new THREE.MeshBasicMaterial({ color: 0x400806 }), throatMat = new THREE.MeshBasicMaterial({ color: 0x100402 }); grp.add(body); playRoot.add(grp);
  const put = (g, par) => { const q = mesh3(g, K.mats.skin, par); skins.push(q); return q; };
  put(K.body, body); const gear = put(K.gear, body), glow = [mesh3(K.eyes, eyeMat, body, false), mesh3(K.throat, throatMat, body, false)];
  const wings = [1, -1].map((s, i) => { const w = new THREE.Group(); w.position.x = s * RAVEN_HINGE; body.add(w); put(K.wings[i], w); for (const [x, y, z, k] of K.flames) { const f = new THREE.Mesh(new THREE.ConeGeometry(1.1 * k, 7 * k, 10).rotateX(-Math.PI / 2).translate(0, 0, -3.5 * k), orb ? orbFlame : M.flame); f.position.set(s * (x - RAVEN_HINGE), y, z); w.add(f); flames.push(f); } return { s, g: w }; });
  const beak = [1, -1].map((s, i) => { const b = new THREE.Group(); b.position.set(s * BEAK[0], BEAK[1], BEAK[2]); body.add(b); put(K.beak[i], b); return b; });
  /* the caught orbs: light at the heart, dark at the rim, a halo; and the propellers */
  const orbs = (K.orbs || []).map(([x, y, z, r, c]) => { const g = new THREE.SphereGeometry(r, 24, 16), P = g.attributes.position, C = [], R = K.ORB[c]; for (let i = 0; i < P.count; i++) { const u = clamp((P.getY(i) * 0.95 + P.getZ(i) * 0.3) / r, 0, 1), q = u < 0.72 ? u / 0.72 : (u - 0.72) / 0.28, [a, b] = u < 0.72 ? [R[0], R[1]] : [R[1], R[2]]; for (let k = 0; k < 3; k++) C.push(lerp(a[k], b[k], q * q)); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); const q = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true })), h = new THREE.Mesh(new THREE.RingGeometry(r * 1.02, r * 1.7, 28, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c ? 0x3a7cf0 : 0x2fbf9f, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false })); q.position.set(x, y, z); h.position.y = r * 0.5; q.add(h); body.add(q); return { q, h }; });
  const props = (K.props || []).flatMap(([x, y, z]) => wings.map(w => { const q = mesh3(K.prop, mothInk2, w.g); q.position.set(w.s * (x - RAVEN_HINGE), y, z); return q; }));
  return { orb, orbs, props, K, moth: false, grp, body, skins, flames, wings3: wings, beak, gear, glow, eyeMat, throatMat, skin: K.mats.skin, hot: K.mats.hit, burnt: fortBurnt, open: 0, beat: 0, mouth: 0 };
}
/* the pad's things, on the ground and gone with it; the hose is let go as the engines start */
const docks = []; const ravenKs = {};
function dockBuild(e, K) { const grp = new THREE.Group(); mesh3(K.dock, K.mats.skin, grp); const hose = mesh3(K.hose, mothInk2, grp); grp.position.set(X3(e.x), FLOOR + (e.raven.rise || 0), e.wy); grp.rotation.y = Math.PI; playRoot.add(grp); const d = { grp, hose, wy: e.wy }; docks.push(d); return d; }
const mothInk2 = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
function ravenPose(o, m, n, fold) {
  const T = o.tick = (o.tick || 0) + n, air = m.at !== 'pad' || m.up > 0.02, give = air ? Math.sin(T * 0.05) * 0.018 + 0.02 : 0; o.mouth = lerp(o.mouth, m.die >= 0 ? 0.35 : m.mouth || 0, 1 - 0.82 ** n);
  for (const w of o.wings3) w.g.rotation.z = w.s * (give + (w.s > 0 ? fold : 0)); o.beak.forEach((b, i) => { b.rotation.y = (i ? -1 : 1) * o.mouth * 0.42; });
  const on = m.at === 'pad' ? clamp(m.run, 0, 1) * 0.6 : m.die >= 0 ? 0.05 : 1, hot = Math.max(o.mouth, m.flare), tw = m.weak && Math.sin(T * 0.7) > 0.55 ? 0.3 : 1, k = (0.55 + m.ph * 0.45 + hot * 1.8) * on * tw * (m.blink && (T & 4) ? 0.3 : 1);
  o.eyeMat.color.setRGB(0.12 + 1.5 * k, 0.03 + 0.14 * k, 0.03 + 0.03 * k); o.throatMat.color.setRGB(0.1 + 3.6 * o.mouth * on, 0.03 + 1.3 * o.mouth * on, 0.02 + 0.25 * o.mouth * on);
  o.orbs.forEach(({ q, h }, i) => { const p = (0.75 + 0.2 * Math.sin(T * 0.08 + i * 2) + hot * 0.8) * Math.max(0.35, on) * tw * (m.die >= 0 ? 0.5 : 1); q.material.color.setScalar(p); h.material.opacity = 0.22 * p; q.rotation.y = T * 0.01; });
  o.props.forEach((q, i) => { q.rotation.z += n * (m.at === 'pad' ? m.run : m.die >= 0 ? 0.25 : 1) * (i & 1 ? -0.9 : 0.9); });
  if (o.orb) o.throatMat.color.setRGB(0.03 + 0.7 * o.mouth * on, 0.12 + 3 * o.mouth * on, 0.1 + 2.4 * o.mouth * on);
  const g = m.at === 'pad' ? 1 - clamp((m.up - 0.25) / 0.4, 0, 1) : 0; o.gear.visible = g > 0.02; o.gear.scale.y = Math.max(0.02, g);
}
function ravenFrame(e) {
  const m = e.raven, gf = info.gf; let o = ravens.get(e.id); if (m.tow && m.at === 'pad' && castle3) m.rise = wardAt(0, castle3.gate - e.pad);
  if (!o) { o = m.moth ? mothBuild() : ravenBuild(); ravens.set(e.id, o); if (!o.moth && m.at === 'pad') o.dock = dockBuild(e, o.K); Object.assign(o, { gf: gf - 1, x: e.x, wy: e.wy, bank: 0, pitch: 0, about: m.at === 'duel' ? 0 : 1 }); }
  const n = Math.min(8, gf - o.gf), dx = n > 0 ? (e.x - o.x) / n : 0; o.gf = gf; o.e = e; o.x = e.x; o.wy = e.wy; o.at = m.at;
  const pad = m.at === 'pad', up = pad ? clamp((e.esc - 90) / 150, 0, 1) : 1, run = pad ? clamp((e.esc - 50) / 40, 0, 1) : 1, dying = m.die >= 0, rise = up * up * (3 - 2 * up);
  if (n > 0) { const k = 1 - 0.9 ** n; o.bank = lerp(o.bank, clamp(-dx * 0.2, -0.45, 0.45) * (pad ? 0 : 1), k); o.pitch = lerp(o.pitch, m.flare && !m.flee ? 0.22 * m.flare : 0, k); o.about = clamp(o.about + (m.flee ? n / 50 : 0), 0, 1); }
  /* where: on its pad, climbing off it, or at flying height; in from high above, nose down; about: turning round to leave, banked over */
  const inn = m.at === 'duel' ? Math.max(0, 1 - m.t / 90) : 0, ab = o.about * o.about * (3 - 2 * o.about); let y = pad ? lerp(FLOOR + (o.moth ? 8.6 : PAD), FLY, rise) : FLY + (o.moth ? 2 : info.loops ? -15 : 0) + inn * inn * 46; /* (in the second loop the first hull flies under The Moth, as in the game) */
  let roll = o.bank + (m.flee ? Math.sin(Math.PI * ab) * 0.9 : 0), pitch = o.pitch + inn * 0.35 - (pad ? 0.1 * Math.sin(Math.PI * up) : 0), fold = 0;
  if (dying) { const f = clamp(m.die / 90, 0, 1), gy = Math.max(hAt(e.x, e.wy), 0.5) + 3; y = lerp(FLY, gy, f ** 1.8); roll += f * f * 0.75 + Math.sin(m.die * 0.21) * 0.12 * (1 - f); pitch += 0.3 * Math.sin(Math.PI * f); fold = f * 0.75; }
  if (m.tow) { const q = m.tow; y = pad ? FLOOR + m.rise + (o.moth ? 8.6 : PAD) + q.lift : FLY - q.dep; pitch = q.pitch; roll = q.roll; } /* (level 4's tower: its pad behind the third wall, then round the wall, its belly to the masonry: PRO in bridge.js) */
  o.grp.position.set(X3(e.x), y + (pad || dying ? 0 : Math.sin(gf * 0.045) * 0.7), e.wy); o.grp.rotation.y = m.tow ? m.tow.yaw : Math.PI * ab + (dying ? (m.die / 90) ** 2 * 0.7 : 0); o.body.rotation.set(pitch, 0, roll);
  if (o.moth) mothPose(o, m, n, pad && !e.esc ? 0 : dying ? 0.4 : 1, fold); else { m.up = up; m.run = run; ravenPose(o, m, n, fold); if (o.dock) o.dock.hose.visible = !e.esc; }
  const q = e.hit > 0 && !dying ? o.hot : o.skin; for (const s of o.skins) s.material = q;
  const dark = m.blink && (gf & 4), fl = (0.75 + ((gf >> 1) & 1) * 0.15 + (m.flee ? 1 : m.flare) * 1.1 + (m.at === 'fly' ? 0.6 : 0)) * (o.moth ? 1.25 : 1.5);
  o.flames.forEach((f, i) => { f.visible = run > 0 && !dark && !(dying && (i & 1)) && !(!o.moth && m.weak && i === 3); f.scale.set(1 + m.flare * 0.5, 1 + m.flare * 0.5, Math.max(0.05, fl * run) * rnd(0.9, 1.1)); });
  if (n > 0) ravenSmoke(o, m, e, run);
}
/* the wings, the feelers, the eyes; live: 0 parked, 1 in the air; fold: how far a wing has given way */
function mothPose(o, m, n, live, fold) {
  const T = o.tick = (o.tick || 0) + n; o.beat += n * (0.1 + m.ph * 0.035 + m.flare * 0.1); const A = BEAT * live, b = Math.sin(o.beat) * A, h = Math.sin(o.beat - 0.8) * A * 0.8;
  for (const w of o.wings) { const f = w.s > 0 ? fold : 0; w.fore.rotation.z = w.s * (b + f); w.hind.rotation.z = w.s * (Math.min(h, b + 0.02) + f * 0.8); }
  o.feel.rotation.set(Math.sin(T * 0.06) * 0.06 - m.flare * 0.15, Math.sin(T * 0.037) * 0.05, 0);
  o.open = lerp(o.open, m.dust > 0 ? 1 : 0, 1 - 0.86 ** n); const p = m.dust > 0 && m.dust <= 1 ? 0.65 + 0.35 * Math.sin(T * 0.5) : 1, k = m.die >= 0 ? 0.04 : live ? 1 : 0.35;
  o.eyeMat.color.setRGB((0.85 + o.open * 3.6 * p) * k, (0.45 + o.open * 2.5 * p) * k, (0.1 + o.open * (m.dust > 1 ? 1.3 : 0.6) * p) * k); o.smallMat.color.setRGB((0.8 + o.open) * k, (0.42 + o.open * 0.5) * k, 0.1 * k);
  for (const l of o.lenses) l.scale.setScalar(l.userData.r * (0.84 + 0.16 * o.open)); for (const s of o.slits) s.scale.set(1 - o.open * 0.5, 1, 1 - o.open * 0.5);
}
const rP = new THREE.Vector3();
function ravenSmoke(o, m, e, run) {
  const gf = info.gf, pt = (x, y, z) => { o.body.localToWorld(rP.set(x, y, z)); return rP; }, away = (x, y, z, c, s0, s1, life, vz = 0) => { pt(x, y, z); smoke.add({ x: rP.x, y: rP.y, z: rP.z, vx: rnd(-0.1, 0.1), vy: rnd(0.05, 0.25), vz, life, s0, s1, c, drag: 0.97, air: true }); }, w = o.moth ? 1 : 1.6, top = o.moth ? 2 : 9; o.grp.updateMatrixWorld(true);
  if (run > 0 && m.at !== 'duel' && gf % 3 === 0) for (const f of o.flames) { f.getWorldPosition(rP); smoke.add({ x: rP.x, y: rP.y, z: rP.z + 8, vx: rnd(-0.2, 0.2), vy: rnd(0, 0.1), vz: rnd(0.3, 0.9), life: rnd(26, 44), s0: 3, s1: rnd(8, 12), c: smokeCol(lvNight), drag: 0.95, air: m.at === 'fly' }); }
  if (m.die >= 0) { /* its wings burn, more and more of it */
    for (let i = 0; i < 2 + (m.die > 30 ? 2 : 0); i++) { pt(rnd(4, 24) * w * (i & 1 ? -1 : 1), 1.5, rnd(-8, 6) * w); fire.add({ x: rP.x, y: rP.y, z: rP.z, vx: rnd(-0.12, 0.12), vy: rnd(0.15, 0.45), vz: rnd(-0.3, 0), life: rnd(14, 26), s0: rnd(4, 8), s1: 1.4, c: fireCol, drag: 0.9, air: true }); }
    away(rnd(-18, 18) * w, top, rnd(-10, 6) * w, blackSmoke, 5, rnd(14, 20), rnd(50, 80)); return; }
  if (m.weak || m.hp <= 0.2) { if (gf % 2 === 0) away((gf % 4 ? 11 : 17) * (o.moth ? 1 : -2), top - (o.moth ? 0 : 4), -8 * w, blackSmoke, 3, rnd(9, 13), rnd(36, 56)); if (m.weak && !o.moth && m.at !== 'pad' && gf % 2 === 0) { pt(-35, 2, -6); fire.add({ x: rP.x, y: rP.y, z: rP.z, vx: rnd(-1.2, 1.2), vy: rnd(0, 0.6), vz: rnd(-2, -0.6), life: 14, s0: 1.5, s1: 0.4, c: sparkCol, drag: 0.95, air: true }); } }
  else if (m.ph && gf % (m.ph > 1 ? 5 : 10) === 0) away(rnd(-14, 14) * w, top, rnd(-6, 6) * w, smokeCol(lvNight), 3, 9, rnd(30, 50));
}
/* gone from the game: broken off (or past the edge), or down: a burnt wreck on the ground until that has left the screen; on water it sinks */
function ravensSweep(seen) {
  for (let i = docks.length - 1; i >= 0; i--) if (docks[i].wy + info.scroll > view.H + 80) { playRoot.remove(docks[i].grp); docks.splice(i, 1); }
  for (const [id, o] of ravens) { if (seen.has(id)) continue; const e = o.e, m = e.raven;
    if (m.die < 60 || e.wy + info.scroll > view.H + 50 || o.sunk > 90) { playRoot.remove(o.grp); ravens.delete(id); continue; }
    if (!o.dead) { o.dead = true; o.wet = !!B.water(e.x, e.wy); for (const s of o.skins) s.material = o.burnt; for (const f of o.flames) f.visible = false; for (const l of [...o.lenses || [], ...o.slits || [], ...o.glow || [], ...(o.orbs || []).map(q => q.q)]) l.visible = false; o.sunk = 0; o.gf = info.gf; o.y = o.wet ? 0.6 : Math.max(hAt(e.x, e.wy), 0.5) + 2.4; o.grp.position.y = o.y; o.body.rotation.set(-0.08, 0, 0.16); if (o.wings) o.wings.forEach(w => { w.fore.rotation.z = w.s > 0 ? 0.5 : -0.02; w.hind.rotation.z = w.s > 0 ? 0.3 : 0; }); if (o.wings3) o.wings3.forEach(w => { w.g.rotation.z = w.s > 0 ? 0.32 : -0.03; }); }
    const n = info.gf - o.gf; if (n <= 0) continue; o.gf = info.gf; if (o.wet) { o.sunk += n; o.grp.position.y = o.y - o.sunk * 0.13; }
    const x = o.grp.position.x + rnd(-14, 14), z = e.wy + rnd(-9, 9); if (info.gf % 4 === 0) smoke.add({ x, y: o.y + 4, z, vx: rnd(-0.05, 0.15), vy: rnd(0.3, 0.5), vz: rnd(-0.05, 0.05), life: rnd(70, 110), s0: 5, s1: rnd(16, 26), c: o.wet ? foamCol : blackSmoke, drag: 0.988 });
    if (!o.wet && info.gf % 4 === 0) fire.add({ x, y: o.y + 2, z, vx: 0, vy: rnd(0.15, 0.35), vz: 0, life: rnd(14, 24), s0: 5, s1: 1, c: fireCol, drag: 0.9 }); }
}
/* the Shadow Wing (models-wing.js), the ship of its level. It dives in from high above and climbs away when it leaves, leans into its swing from side to side; its eyes burn, brighter as it winds up; the muzzles that
   will fire glow in the game's colour for what is coming, and each gun kicks back with its own shots; the turret on its back turns with its rings and spirals, the heavy gun after the ship. Hurt, an engine smokes, then
   burns. Shot down, one wing gives way and it spins burning to the ground, where it lies until it leaves the screen, or sinks */
const swings = new Map(), swingKs = [], swGlow = new THREE.SphereGeometry(1, 12, 8), swHalo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const haloTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), q = x.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.35, 'rgba(255,255,255,0.4)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
function swingBuild(v) {
  const V = B.WING_V[v], K = swingKs[v] || (swingKs[v] = wingKit(V, v)), grp = new THREE.Group(), body = new THREE.Group(), skins = [], glow = c => new THREE.MeshBasicMaterial({ color: c }), eyeMat = glow(0xff2a10); grp.add(body); playRoot.add(grp);
  const put = (g, par) => { const q = mesh3(g, K.mats.skin, par); skins.push(q); return q; }, wings = [1, -1].map((s, i) => { const w = new THREE.Group(); w.position.x = s * WING_HINGE; body.add(w); put(K.wings[i], w); return { s, g: w }; }), hang = (o, x, y, z, side = Math.abs(x) <= WING_HINGE ? 0 : Math.sign(x)) => { (side ? wings[side > 0 ? 0 : 1].g : body).add(o); o.position.set(x - side * WING_HINGE, y, z); return o; };
  put(K.body, body); const eyes = mesh3(K.eyes, eyeMat, body, false), turret = put(K.turret, body); turret.position.set(...TURRET);
  const guns = K.guns.map(q => { const g = new THREE.Group(); hang(g, q.x, q.y, q.z, q.side); return { at: q.at, g, m: put(q.geo, g), kick: 0 }; });
  const flames = K.flames.map(([x, y, z, k]) => hang(new THREE.Mesh(new THREE.ConeGeometry(1.7 * k, 10 * k, 12).rotateX(-Math.PI / 2).translate(0, 0, -5 * k), M.flame), x, y, z)), lamps = K.lamps.map(([x, y, z, c]) => { const m = glow(c); return { m, c: new THREE.Color(c), q: hang(new THREE.Mesh(swGlow, m), x, y, z) }; });
  /* the glow at the muzzles about to fire */
  const hotMat = new THREE.MeshBasicMaterial({ color: 0xffffff }), haloMat = new THREE.MeshBasicMaterial({ map: haloTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), tells = [0, 1, 2, 3, 4].map(() => { const t = new THREE.Group(), h = new THREE.Mesh(swHalo, haloMat); t.add(new THREE.Mesh(swGlow, hotMat), h); h.position.y = 1.5; h.scale.setScalar(4); t.visible = false; body.add(t); return t; });
  return { v, V, K, grp, body, skins, wings, eyes, eyeMat, turret, guns, flames, lamps, tells, hotMat, haloMat, bank: 0, yaw: 0, tick: 0 };
}
function swingPose(o, m, n, fold = 0) {
  o.tick += n; const T = o.tick, dead = m.die >= 0, hot = m.tell; for (const w of o.wings) w.g.rotation.z = w.s * (Math.sin(T * 0.05) * 0.014 + (w.s > 0 ? fold : 0));
  const k = (0.75 + 0.2 * Math.sin(T * 0.07) + hot * 1.3 + (m.fire ? 0.6 : 0)) * (dead || (m.hp < 0.25 && Math.sin(T * 0.6) > 0.6) ? 0.15 : 1); o.eyeMat.color.setRGB(1.7 * k, 0.15 * k, 0.06 * k);
  for (const g of o.guns) { const q = m.kicks.filter(c => c[0] === g.at).reduce((a, c) => Math.min(a, c[1]), 99); g.m.position.z = q > 12 ? 0 : -1.7 * (q < 2 ? 1 : 1 - (q - 2) / 10); }
  /* the turret: the heavy gun follows the ship, else it turns slowly; with a ring or a spiral it spins as the shots go out */
  const spin = m.name === 'spiral' && (m.fire || m.tell > 0), heavy = o.V.muz.heavy; if (!dead) { if (spin) o.yaw -= n * 0.05; else if (heavy) o.yaw = turnTo(o.yaw, clamp(Math.PI / 2 - m.aim, -0.6, 0.6), 1 - 0.9 ** n); else o.yaw += n * ((m.name === 'ring' || m.name === 'twin') && m.tell ? 0.09 * (1 - m.tell) : 0.006); } o.turret.rotation.y = o.yaw;
  o.tells.forEach((t, i) => { const at = m.at[i]; t.visible = !!at && !dead; if (!t.visible) return; const [a, b] = at.split(','), g = o.guns.find(q => q.at === at); if (g) t.position.set(a - 50, g.g.position.y, b - 20 + 0.6); else if (heavy && heavy.join() === at) { const r = heavy[1] - 20 - TURRET[2]; t.position.set(Math.sin(o.yaw) * r, TURRET[1] + 3.3, TURRET[2] + Math.cos(o.yaw) * r); } else t.position.set(0, TURRET[1] + 4.4, TURRET[2]); t.scale.setScalar(0.5 + 1.1 * m.tell + 0.25 * Math.sin(T * 0.7)); });
  if (m.tell) { o.haloMat.color.set(m.col).multiplyScalar(0.7 + 0.5 * m.tell); o.hotMat.color.set(m.col).lerp(new THREE.Color(1, 1, 1), 0.6).multiplyScalar(1.3); }
  for (const l of o.lamps) l.m.color.copy(l.c).multiplyScalar(!dead && T % 70 < 40 ? 1.6 : 0.2);
}
function swingFrame(e) {
  const m = e.wing, gf = info.gf; let o = swings.get(e.id); if (!o) { o = swingBuild(m.v); swings.set(e.id, o); Object.assign(o, { gf: gf - 1, x: e.x, out: 0 }); }
  const n = clamp(gf - o.gf, 0, 8), dx = n > 0 ? (e.x - o.x) / n : 0, dying = m.die >= 0; o.gf = gf; o.e = e; o.x = e.x; if (n > 0) { const k = 1 - 0.92 ** n; o.bank = lerp(o.bank, clamp(-dx * 0.3, -0.2, 0.2), k); o.out = lerp(o.out, m.leave ? 1 : 0, 1 - 0.985 ** n); }
  const inn = m.mt ? 0 : clamp((66 - m.y) / 96, 0, 1), up = inn * inn * 44 + o.out * o.out * 40; let size = B.WING_K, y = FLY - 10.6 * size + up + Math.sin(gf * 0.04) * 0.6, roll = o.bank, pitch = inn * 0.3 - o.out * 0.3, fold = 0, yaw = 0;
  if (dying) { const f = clamp(m.die / 90, 0, 1), gy = Math.max(hAt(e.x, e.wy), 0.5) + 3.4 * B.WING_G; o.y0 = o.y0 === undefined ? o.grp.position.y : o.y0; y = lerp(o.y0, gy, f ** 1.9); roll -= f * f * 0.42 + Math.sin(m.die * 0.19) * 0.09 * (1 - f); pitch += 0.26 * Math.sin(Math.PI * f); fold = f * f * 0.62; yaw = f * f * 0.75; size = lerp(size, B.WING_G, 1 - (1 - f) ** 1.6); } /* (bigger the higher it is) */
  o.grp.position.set(X3(e.x), y, e.wy); o.grp.scale.setScalar(size); o.grp.rotation.y = yaw; o.body.rotation.set(pitch, 0, roll); swingPose(o, m, n, fold);
  const q = e.hit > 0 && !dying && (gf & 6) === 0 ? o.K.mats.hit : o.K.mats.skin; /* (a flicker: it is under fire nearly all the time) */ for (const s of o.skins) s.material = q; const fl = (0.85 + ((gf >> 1) & 1) * 0.15 + inn * 0.7 + (m.leave ? 1 : 0)); o.flames.forEach((f, i) => { f.visible = !(dying && i !== 1) && !(m.hp < 0.25 && i === 0); f.scale.set(1, 1, fl * rnd(0.9, 1.1)); });
  if (n > 0) swingSmoke(o, m);
}
function swingSmoke(o, m) {
  const gf = info.gf, at = (x, y, z) => o.body.localToWorld(rP.set(x, y, z)), puff = (c, s0, s1, life, vz = -0.3) => smoke.add({ x: rP.x, y: rP.y, z: rP.z, vx: rnd(-0.1, 0.1), vy: rnd(0.05, 0.25), vz, life, s0, s1, c, drag: 0.97, air: true }), burn = s0 => fire.add({ x: rP.x, y: rP.y, z: rP.z, vx: rnd(-0.12, 0.12), vy: rnd(0.12, 0.4), vz: rnd(-0.4, 0), life: rnd(14, 26), s0, s1: 1.2, c: fireCol, drag: 0.9, air: true }); o.grp.updateMatrixWorld(true);
  if (m.die >= 0) { for (let i = 0; i < 3; i++) { at(rnd(4, 44) * (i ? 1 : -1), 3, rnd(-10, 6)); burn(rnd(4, 9)); } at(rnd(-36, 36), 4, rnd(-10, 4)); puff(blackSmoke, 5, rnd(15, 22), rnd(50, 80)); return; }
  if (gf % 3 === 0) for (const f of o.flames) { f.getWorldPosition(rP); rP.z -= 9; puff(smokeCol(lvNight), 2.4, rnd(6, 9), rnd(20, 34), -rnd(0.5, 1)); }
  if (gf % 5 === 0) for (const f of o.K.fires) { at(...f); burn(rnd(1.6, 3)); if (gf % 10 === 0) puff(blackSmoke, 1.6, 6, rnd(24, 40)); }
  if (m.hp < 0.5 && gf % 3 === 0) { at(-10 + rnd(-1, 1), 5, -9); puff(blackSmoke, 3, rnd(9, 14), rnd(40, 60)); } if (m.hp < 0.25 && gf % 3 === 1) { at(-10 + rnd(-2, 2), 4.6, rnd(-11, -5)); burn(rnd(3, 5)); }
}
function swingsSweep(seen) {
  for (const [id, o] of swings) { if (seen.has(id)) continue; const e = o.e; if (e.wing.die < 60 || e.wy + info.scroll > view.H + 60 || o.sunk > 110) { playRoot.remove(o.grp); swings.delete(id); continue; }
    if (!o.dead) { o.dead = true; o.grp.scale.setScalar(B.WING_G); o.wet = !!B.water(e.x, e.wy); o.sunk = 0; o.gf = info.gf; for (const s of o.skins) s.material = fortBurnt; for (const q of [o.eyes, ...o.flames, ...o.tells, ...o.lamps.map(l => l.q)]) q.visible = false; o.y = o.wet ? 0.8 : Math.max(hAt(e.x, e.wy), 0.5) + 2.6 * B.WING_G; o.grp.position.y = o.y; o.body.rotation.set(-0.05, 0, -0.1); o.wings[0].g.rotation.z = 0.3; o.wings[1].g.rotation.z = -0.05; }
    const n = info.gf - o.gf; if (n <= 0) continue; o.gf = info.gf; if (o.wet) { o.sunk += n; o.grp.position.y = o.y - o.sunk * 0.13; }
    const x = o.grp.position.x + rnd(-24, 24) * B.WING_G, z = e.wy + rnd(-9, 9) * B.WING_G; if (info.gf % 3 === 0) smoke.add({ x, y: o.y + 4, z, vx: rnd(-0.05, 0.15), vy: rnd(0.3, 0.5), vz: rnd(-0.05, 0.05), life: rnd(70, 110), s0: 6, s1: rnd(18, 28), c: o.wet ? foamCol : blackSmoke, drag: 0.988 });
    if (!o.wet && info.gf % 2 === 0) fire.add({ x, y: o.y + 2, z, vx: 0, vy: rnd(0.15, 0.35), vz: 0, life: rnd(14, 24), s0: 6.5, s1: 1, c: fireCol, drag: 0.9 }); }
}
/* the small flyers (models-small.js). The weapon pod turns slowly, its light breathing, and bursts into splinters; a missile fired from the ground climbs to flying height, nose up, trailing smoke; the Black Fortress's
   drones roll into their turns; a star shell streaks up, then swings under its parachute */
const smallKs = new Map(), smalls = new Map(), smallGlow = new THREE.MeshBasicMaterial({ vertexColors: true }), smallHalo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const smallKitFor = key => { if (!smallKs.has(key)) { const K = SMALL[key](); K.key = key; K.haloMat = new THREE.MeshBasicMaterial({ map: haloTex, color: K.halo[0], transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }); smallKs.set(key, K); } return smallKs.get(key); };
function smallBuild(K) {
  const grp = new THREE.Group(), body = new THREE.Group(), mesh = mesh3(K.geo, K.mat, body), glow = mesh3(K.glow, smallGlow, body, false), halo = new THREE.Mesh(smallHalo, K.haloMat); grp.add(body, halo); halo.scale.setScalar(K.halo[1]); halo.position.y = K.key === 'flare' ? 1 : -7; let jet = null;
  if (K.jet) { const k = K.jet[1]; jet = new THREE.Mesh(new THREE.ConeGeometry(1.6 * k, 9 * k, 10).rotateX(-Math.PI / 2).translate(0, 0, -4.5 * k), M.flame); jet.position.z = K.jet[0]; body.add(jet); }
  return { K, grp, body, mesh, glow, halo, jet };
}
function smallFrame(e, list) {
  const gf = info.gf, m = e.small, K = smallKitFor(e.type), T = gf + e.id * 17; let o = smalls.get(e.id);
  if (!o) { o = smallBuild(K); playRoot.add(o.grp); smalls.set(e.id, o); Object.assign(o, { gf: gf - 1, born: gf, h: m.h, bank: 0, rise: e.type === 'missile' && (e.rpg || list.some(q => q.id !== e.id && !q.air && !q.small && Math.hypot(q.x - e.x, q.y - e.y) < 20 + q.hh)) }); }
  const n = clamp(gf - o.gf, 0, 8), dh = n > 0 ? Math.atan2(Math.sin(m.h - o.h), Math.cos(m.h - o.h)) / n : 0; o.gf = gf; o.h = m.h; o.e = e; o.mesh.material = e.hit > 0 ? K.matHit : K.mat; K.mat.emissiveIntensity = lvNight ? 0.9 : 0; if (n > 0) o.bank = lerp(o.bank, clamp(dh * 14, -0.9, 0.9), 1 - 0.8 ** n);
  let y = FLY - (e.type === 'pod' ? 9.5 : 4); o.grp.rotation.y = Math.PI / 2 - m.h; o.halo.rotation.y = m.h - Math.PI / 2;
  if (e.type === 'pod') { o.body.rotation.set(Math.sin(T * 0.031) * 0.14, T * 0.014, Math.cos(T * 0.04) * 0.16); y += Math.sin(T * 0.05); o.halo.scale.setScalar(K.halo[1] * (1 + 0.08 * Math.sin(T * 0.1))); }
  else if (e.type === 'missile') { const f = o.rise ? clamp((gf - o.born) / 34, 0, 1) : 1, g = Math.max(hAt(e.x, e.wy), 0.5) + 5; y = lerp(g, y, f * f * (3 - 2 * f)); o.body.rotation.set(-0.85 * Math.sin(Math.PI * f) * (o.rise ? 1 : 0), 0, T * 0.05); }
  else if (e.type === 'rdrone') o.body.rotation.set(0, 0, o.bank);
  else { const up = m.ft <= 40; o.mesh.visible = !up; y = FLY - 6 + (up ? 0 : Math.max(0, 6 - (m.ft - 40) * 0.1)); o.body.rotation.set(-0.62 + Math.sin(T * 0.03) * 0.1, 0, Math.sin(T * 0.041) * 0.16); o.glow.scale.setScalar(0.85 + rnd(0, 0.3)); o.halo.scale.setScalar(K.halo[1] * rnd(0.9, 1.1)); }
  o.grp.position.set(X3(e.x), y, e.wy); if (o.jet) o.jet.scale.set(1, 1, rnd(0.8, 1.2));
  if (n > 0 && (e.type === 'missile' ? gf % 2 === 0 : e.type === 'flare' && m.ft <= 40)) { o.grp.updateMatrixWorld(true); o.body.localToWorld(rP.set(0, 0, e.type === 'missile' ? -16 : 0)); if (e.type === 'missile') smoke.add({ x: rP.x, y: rP.y, z: rP.z, vx: rnd(-0.08, 0.08), vy: rnd(0, 0.1), vz: rnd(-0.08, 0.08), life: rnd(26, 40), s0: 2.4, s1: 7, c: smokeCol(lvNight), drag: 0.97, air: true }); else fire.add({ x: rP.x, y: rP.y, z: rP.z, vx: rnd(-0.2, 0.2), vy: rnd(-0.2, 0.1), vz: rnd(-0.2, 0.2), life: 16, s0: 2.6, s1: 0.6, c: sparkCol, drag: 0.95, air: true }); }
}
const podCol = [f => [0.3, 2.6, 2, 1 - f], f => [1.5, 0.9, 3.2, 1 - f]];
function smallsSweep(seen) {
  for (const [id, o] of smalls) { if (seen.has(id)) continue; const e = o.e, p = o.grp.position; playRoot.remove(o.grp); smalls.delete(id);
    if (e.type === 'pod' && e.y > 0 && e.y < view.H) for (let i = 0; i < 22; i++) { const a = rnd(0, TAU), v = rnd(0.5, 2.4); fire.add({ x: p.x, y: p.y + rnd(-3, 5), z: p.z, vx: Math.cos(a) * v, vy: rnd(-0.2, 1.1), vz: Math.sin(a) * v, life: rnd(16, 34), s0: rnd(1.4, 3.4), s1: 0.5, c: podCol[i & 1], drag: 0.94, air: true }); } }
}
/* the soldiers (models-troop.js): all of them in a few draws, one for each part (instanced). A man's legs go with the way he makes, so his feet keep to the ground; those on the march keep step; a frightened one runs with
   his arms in the air; a gun's crew hand it its shells, quicker just before it fires; one who gives up waves a white flag. Shot, he falls over; thrown by a blast, he tumbles; out of a plane, he hangs under his parachute */
const MAN = +qs.get('men') || 0.65; /* (a man's size against his model: beside the houses the model's own is a giant's; ?men= tries another) */
const TROOPS = 96, troopMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, emissive: 0xffffff, emissiveIntensity: 0 }), troopMen = new Map(), troopFell = new Map(); let troop3 = null;
troopMat.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance *= vColor.rgb;'); }; troopMat.customProgramCacheKey = () => 'troop';
const tM = new THREE.Matrix4(), tP = new THREE.Matrix4(), tQ = new THREE.Matrix4(), tE = new THREE.Euler(0, 0, 0, 'YXZ');
const TROOP_LOOK = TROOP_LOOKS.includes(qs.get('troops')) ? qs.get('troops') : 'axis'; /* (?troops=allied: the other side's green) */
function troopBuild(look = TROOP_LOOK) {
  const grp = new THREE.Group(), parts = {};
  for (const [k, g] of Object.entries(troopKit(look))) { const m = new THREE.InstancedMesh(g, troopMat, k === 'leg' ? TROOPS * 2 : TROOPS); m.count = 0; m.visible = false; m.castShadow = true; m.frustumCulled = false; grp.add(m); parts[k] = m; }
  return { grp, parts };
}
/* one man into the parts: place, turn (yaw), lean (forward), roll, his legs' and arms' swing, what is in his arms; c: turned about his middle, not his feet */
function troopPut(T, { x, y, z, yaw = 0, lean = 0, roll = 0, legs = 0, splay = 0, arms = 'rifle', swing = 0, flag, c = 0, mg = false }) {
  if (T.parts.man.count + (T.parts.man2 ? T.parts.man2.count : 0) >= TROOPS) return;
  const P = T.parts, put = (k, m) => { const q = P[k]; if (q.count < q.instanceMatrix.count) q.setMatrixAt(q.count++, m); }, sub = (a, b, d, rx, rz = 0) => tQ.copy(tM).multiply(tP.makeRotationFromEuler(tE.set(rx, 0, rz)).setPosition(a, b, d));
  tM.makeRotationFromEuler(tE.set(lean, yaw, roll)).setPosition(x, y, z); tM.multiply(tP.makeScale(MAN, MAN, MAN)); if (c) tM.multiply(tP.makeTranslation(0, -c, 0));
  put(mg && P.man2 ? 'man2' : 'man', tM); put('leg', sub(HIP[0], HIP[1], 0, legs, splay)); put('leg', sub(-HIP[0], HIP[1], 0, -legs, -splay)); put(mg && P.mg && arms === 'rifle' ? 'mg' : arms, sub(0, SHOULDER, 0, swing)); if (flag !== undefined) put('flag', sub(4.2, SHOULDER + 1.5, 0.6, 0.35, flag));
}
const troopClear = T => { for (const q of Object.values(T.parts)) q.count = 0; }, troopSend = T => { for (const q of Object.values(T.parts)) { q.visible = q.count > 0; if (q.visible) q.instanceMatrix.needsUpdate = true; } };
/* which of them are machine gunners: every other one. A man stays what he is: thrown, dead or landed he is a new thing to the game, so he takes over from the one who has just gone from there */
const troopKind = new Map();
function troopKinds(lists) {
  const all = lists.flat(), here = new Set(all.map(e => e.id)), gone = [...troopKind].filter(([id]) => !here.has(id));
  for (const e of all) { let k = troopKind.get(e.id); if (!k) { let b = -1, bd = 20; gone.forEach(([, g], i) => { const d = g ? Math.hypot(g.x - e.x, g.wy - e.wy) : 99; if (d < bd) { bd = d; b = i; } }); k = { mg: b < 0 ? e.id % 2 === 0 : gone[b][1].mg }; if (b >= 0) gone[b][1] = null; troopKind.set(e.id, k); } k.x = e.x; k.wy = e.wy; e.mg = k.mg; }
  for (const id of troopKind.keys()) if (!here.has(id)) troopKind.delete(id);
}
function troopsFrame() {
  const L = B.troops(), gf = info.gf, T = troop3 || (troop3 = troopBuild()), seen = new Set(); if (T.grp.parent !== playRoot) playRoot.add(T.grp);
  troopKinds([L.men, L.thrown, L.chutes, L.dead]); troopClear(T); troopMat.emissiveIntensity = lvNight ? 0.5 : 0.12; const ground = (x, wy) => Math.max(hAt(x, wy), 0.3);
  for (const e of L.men) {
    seen.add(e.id); let o = troopMen.get(e.id); if (!o) troopMen.set(e.id, o = { x: e.x, wy: e.wy, h: e.h, way: e.id * 1.7, y: ground(e.x, e.wy), gf });
    const n = clamp(gf - o.gf, 0, 8), d = Math.hypot(e.x - o.x, e.wy - o.wy), dh = Math.atan2(Math.sin(e.h - o.h), Math.cos(e.h - o.h)), t = gf + e.id * 23, dash = e.k === 'dash', run = e.k === 'run', go = run || dash || e.k === 'walk' || e.k === 'march'; o.gf = gf; o.x = e.x; o.wy = e.wy;
    if (d < 12) o.way += d * (run ? 0.42 : 0.5) / MAN; o.h += dh * (1 - 0.75 ** n); o.y = lerp(o.y, ground(e.x, e.wy), 1 - 0.6 ** n);
    const w = e.k === 'march' ? gf * 0.11 : o.way, legs = go ? Math.sin(w) * (run ? 1 : 0.75) : 0, m = { mg: e.mg, x: X3(e.x), y: o.y + (go ? Math.abs(Math.cos(w)) * 0.4 : 0), z: e.wy + 1, yaw: Math.PI / 2 - o.h, legs, splay: go ? 0 : 0.2, lean: run ? 0.28 : go ? 0.1 : 0 };
    if (e.k === 'flag') Object.assign(m, { arms: 'up', swing: 0, yaw: 0, flag: Math.sin(t * 0.16) * 0.5 });
    else if (run) Object.assign(m, { arms: 'up', swing: Math.sin(w * 2) * 0.45, roll: Math.sin(w) * 0.12 });
    else if (e.crate) Object.assign(m, { arms: 'crate', lean: -0.08 });
    else if (e.k === 'aim') Object.assign(m, { y: o.y, splay: 0.45, lean: -0.12, swing: -0.5 }); /* (he looks up along his rifle) */
    else if (e.k === 'fire') Object.assign(m, { y: o.y, splay: 0.4, lean: 0.16, swing: Math.sin(t * 0.21) * 0.03 }); /* (his rifle at the shoulder: the Landing) */
    else if (e.k === 'gun') { const b = Math.sin(t * (e.cd > 0 && e.cd < 40 ? 0.3 : 0.07)); Object.assign(m, { arms: 'load', swing: b * 0.35, lean: 0.12 + b * 0.12 }); }
    else if (e.k === 'hose') { Object.assign(m, { arms: 'hose', swing: Math.sin(t * 0.2) * 0.08 }); if (n > 0) smoke.add({ x: m.x + Math.cos(o.h) * 6, y: m.y + 5, z: m.z + Math.sin(o.h) * 6, vx: Math.cos(o.h) * 0.6 + rnd(-0.1, 0.1), vy: 0.1, vz: Math.sin(o.h) * 0.6 + rnd(-0.1, 0.1), life: 12, s0: 1.4, s1: 3, c: hoseCol, drag: 0.98, air: true }); }
    else m.swing = go ? Math.sin(w * 2) * 0.1 : Math.sin(t * 0.03) * 0.06;
    troopPut(T, m);
  }
  for (const id of troopMen.keys()) if (!seen.has(id)) troopMen.delete(id);
  for (const q of L.thrown) troopPut(T, { mg: q.mg, x: X3(q.x), y: ground(q.x, q.wy) + 4 + q.z, z: q.wy, yaw: q.id * 2.1, lean: q.a, roll: q.a * 0.3, legs: 0.7, splay: 0.4, arms: 'up', c: 4.5 });
  for (const c of L.chutes) { /* down from the height the planes fly at; the man swings under his canopy */
    const g = ground(c.x, c.wy), y = lerp(FLY - 8, g, c.f), a = Math.sin(c.t * 0.05 + c.ph) * 0.22, x = X3(c.x), yaw = c.ph; troopPut(T, { mg: c.mg, x, y, z: c.wy, yaw, roll: a, legs: Math.sin(c.t * (c.torn ? 0.6 : 0.08)) * (c.torn ? 0.9 : 0.3), splay: 0.15, arms: 'up' });
    const q = T.parts[c.torn ? 'torn' : 'canopy']; if (q.count < TROOPS) q.setMatrixAt(q.count++, tM.makeRotationFromEuler(tE.set(0, yaw, a)).setPosition(x, y, c.wy).multiply(tP.makeScale(MAN, MAN, MAN)).multiply(tP.makeTranslation(0, 14, 0))); }
  const fell = new Set();
  for (const d of L.dead) { fell.add(d.id); if (!troopFell.has(d.id)) troopFell.set(d.id, gf); const f = clamp((gf - troopFell.get(d.id)) / 9, 0, 1); troopPut(T, { mg: d.mg, x: X3(d.x), y: ground(d.x, d.wy) + 1.1 * f, z: d.wy, yaw: d.a, lean: -Math.PI / 2 * f * f, legs: 0.25 + d.pv * 0.15, splay: 0.35, arms: 'up', c: 4 * f }); }
  for (const id of troopFell.keys()) if (!fell.has(id)) troopFell.delete(id);
  troopSend(T);
}
/* the Allies in the war on the ground (bridge.js, WAR), in a kit of their own, and the bunker's tracers: thin and pale with a dark edge (or the sand swallows them), without a glow, low over the ground, so that nobody takes them for a shot that can hit the ship */
let ally3 = null, tracer3 = null; const allyY = new Map(), dustCol2 = f => [0.8, 0.7, 0.5, 0.55 * (1 - f)];
function warFrame() {
  const w1 = B.war(), l1 = B.landing(), w = l1 ? { men: w1 ? [...w1.men, ...l1.men] : l1.men, shots: w1 ? [...w1.shots, ...l1.shots] : l1.shots } : w1; if (!w && !ally3) return;
  allyKit();
  if (ally3.grp.parent !== playRoot) playRoot.add(ally3.grp, tracer3);
  troopClear(ally3); tracer3.count = 0; const gf = info.gf;
  if (w) {
    for (const m of w.men) {
      const g = Math.max(hAt(m.x, m.wy), 0.3), y = allyY.has(m.id) ? lerp(allyY.get(m.id), g, 0.4) : g, s = m.way * 0.5 / MAN, go = m.k === 'walk' || m.k === 'run' || m.k === 'charge', p = { mg: m.mg, x: X3(m.x), y, z: m.wy, yaw: Math.PI / 2 - m.h }; allyY.set(m.id, y);
      if (go) { const run = m.k !== 'walk'; Object.assign(p, { y: y + Math.abs(Math.cos(s)) * 0.4, legs: Math.sin(s) * (run ? 1 : 0.75), lean: run ? 0.35 : 0.1, swing: Math.sin(s * 2) * 0.1 }); }
      else if (m.k === 'cheer') { const j = Math.max(0, Math.sin(gf * 0.17 + m.id * 1.3)); Object.assign(p, { y: y + j * 1.3, arms: 'up', swing: Math.sin(gf * 0.2 + m.id) * 0.4, splay: 0.25, yaw: p.yaw + Math.sin(gf * 0.04 + m.id) * 0.5 }); }
      else if (m.k === 'prone') Object.assign(p, { y: y + 1.3 * MAN, lean: 1.45, swing: -1.35, splay: 0.35, roll: Math.sin(gf * 0.05 + m.id) * 0.04 }); /* (flat behind his rifle) */
      else { const f = clamp((gf - m.t) / 12, 0, 1); Object.assign(p, { y: y + 1.1 * f, lean: Math.PI / 2 * f * f * (m.id % 2 ? 1 : -1), legs: 0.35, splay: 0.35, arms: 'up', c: 4 * f }); }
      troopPut(ally3, p);
    }
    for (const s of w.shots) { if (tracer3.count < 24) tracer3.setMatrixAt(tracer3.count++, tM.makeRotationY(Math.PI / 2 - s.a).setPosition(X3(s.x), Math.max(hAt(s.x, s.wy), 0.3) + 3, s.wy)); if (s.end) smoke.add({ x: X3(s.x), y: hAt(s.x, s.wy) + 1, z: s.wy, vx: rnd(-0.1, 0.1), vy: 0.25, vz: rnd(-0.1, 0.1), life: 16, s0: 1.2, s1: 4, c: dustCol2, drag: 0.95, air: true }); }
  } else allyY.clear();
  troopSend(ally3); tracer3.visible = tracer3.count > 0; if (tracer3.visible) tracer3.instanceMatrix.needsUpdate = true;
}
/* level 2's hunt (bridge.js, CHASE) drawn: chase3d.js */
/* a chunk's ground was dug up: what fell there lies on the new ground */
function settle(p) { const rec = chunks.get(p); if (!rec || !rec.village) return; let ch = false; for (const b of rec.village.list) if (b.fell) { const y = Math.max(0.6, hAt(b.x0 + b.w / 2, b.wy0 + b.h / 2)); if (Math.abs(y - b.y) > 0.5) { b.y = y; ch = true; } } if (ch) { rec.village.m.geometry.dispose(); rec.village.m.geometry = canyon.buildings(rec.village.list); } }
const chase = createChase({ settle, B: () => B, info: () => info, hAt, X3, FLY, W, smoke, fire, flash, explodeAt, groundDamage, splashAt, tankFrame, canyon, chunks, GW, renderer, root: () => playRoot, colossus, colossusGuns, fortDrive, tracerGeo });
const tracks = createTracks({ info: () => info, hAt, X3, wet: (x, wy) => B.water(x, wy) || hAt(x, wy) < 0.4, crush: (x, wy) => { if (canyon && canyon.land && canyon.land.coast) for (const rec of chunks.values()) if (rec.plants) canyon.burn(rec, x, wy, 3); } }), convoy3 = createConvoy({ B: () => B, info: () => info, hAt, X3, FLY, smoke, flash });
/* level 1's landing (bridge.js, LAND) drawn: landing3d.js */
const landing = createLanding({ tankModel: () => { const K = tankKitFor('ally'); return { grp: tankBuild(K).grp, under: K.under }; }, settle, B: () => B, info: () => info, hAt, X3, FLY, W, smoke, fire, flash, groundDamage, splashAt, tankFrame, canyon, chunks, GW, renderer, root: () => playRoot });
/* how near the sea is (1: as always): its waves grow and pass faster, and the ship's shadow comes in under it */
let nearSea = 1;
const lev3 = createLeviathan({ B: () => B, info: () => info, X3, FLY, smoke, fire, hitMat: bossHit, near: k => { nearSea = k; }, flash, splashAt, ground: hAt, pose: levPose, leaning: () => lean, sea: seaY });
/* level 1's last shot: finale3d.js */
const finale = createFinale({ B: () => B, X3, smoke, fire, flash, sea: seaY });
/* level 2's two, as the Sand Colossus comes and as it ends: colossus-film3d.js */
const colFilm = createColossusFilm({ B: () => B, X3, W, hAt, smoke, fire, flash, root: () => playRoot, colossus, colossusGuns, fortBelts, fort: () => fort3, burnt: () => fortBurnt, finSky: () => finale.sky });
addEventListener('pointerdown', () => { if (B && B.finSkip) B.finSkip(); }); addEventListener('keydown', e => { if (B && B.finSkip && !e.repeat) B.finSkip(); });
/* the climb up Ravenhold's tower (tower3d.js). fog: the sky's colours and light by height, null: as the level's own */
const tower = createTower({ B: () => B, info: () => info, X3, FLY, view, camera, scene, groundRoot, playRoot, smoke, fire, cloud: cloudTex, stays: o => o === ship || o === ovMesh || o === heart || o === halo || o.isSprite || talons.some(t => t && (t.grp === o || t === o)) || [...planes.values(), ...ravens.values()].some(q => q.grp === o),
  castleGone() { if (castle3) { playRoot.remove(castle3.crows); castle3 = null; casU.value.set(0, 0, 0); } fortress.reset(); yards.clear(); defs.clear(); rvs.clear(); },
  fog(s, k) { if (!s || !scene.fog || !k) return; scene.fog.color.set(0xa8bfd4).lerp(s.lo, k).lerp(towWhite, s.white); sun.color.copy(s.sun); sun.intensity = lerp(2.5, s.pow * (1 - 0.5 * s.white), k); hemi.color.copy(s.mid).lerp(towWhite, 0.45); hemi.intensity = 1.15; } }), towWhite = new THREE.Color(0xccced2);
const coastWar = createCoastWar({ B: () => B, info: () => info, X3, W, view, hAt, smoke, fire, flash, splashAt, wet: (x, wy) => B.water(x, wy), land: () => canyon && canyon.land, planY0: () => B.plan().planY0, dig: (x, wy, r) => chase.dig(x, wy, r), burn: (x, wy, r) => { for (const rec of chunks.values()) canyon.burn(rec, x, wy, r); } });
const woods = createWoods({ B: () => B, info: () => info, X3, FLY, W, view, hAt, smoke, fire, flash, leaf: M.leaf, hitMat: bossHit, land: () => canyon && canyon.land, planY0: () => B.plan().planY0, char: (x0, a, x1, b, fn) => canyon.char(x0, a, x1, b, fn, renderer), burn: (x, wy, r) => { for (const rec of chunks.values()) canyon.burn(rec, x, wy, r); } });
const fortress = createFortress({ B: () => B, info: () => info, X3, FLY, W, smoke, fire, mats: () => castle3 && castle3.town ? castle3.M2 : null, floorAt: (x, wy) => FLOOR + (castle3 ? wardAt(x - W / 2, castle3.gate - wy) : 0), plane: () => planeKitFor('fighter') });
/* the castle on the hill is seen long before the game has put it there: a stand-in, which it then takes over */
function castleEarly() { const A = B.towAhead && B.towAhead(), f = A && !A.up && B.fort && B.fort(); if (castle3 || !f || f.real) return; const e = B.castle(); e.x = W / 2; e.wy = f.gate - 1120; e.cas.gate = f.gate; castle3 = castle(e); castle3.early = true; castle3.stand = [['gate', 0, 10], ['gate', 0, 432], ['foundry', f.works.foundry.x - W / 2, 0], ['airfield', f.works.airfield.x - W / 2, 0]].map(([k, x, u]) => { const K = yardKits[k] || (yardKits[k] = yardKit(k)), g = new THREE.Group(); if (!u) u = f.gate - f.works[k].wy; solid3(K, castle3.M2, g); g.position.set(x, FLOOR + wardAt(x, u), f.gate - u); playRoot.add(g); return g; }); }
const broadside = createBroadside({ B: () => B, info: () => info, X3, FLY, hAt, smoke, fire, flash, splashAt, groundDamage, dig: (x, wy, r) => chase.dig(x, wy, r), hole: (x, wy, r) => remains.hole(x, wy, r) });
const night3 = createNight({ B: () => B, info: () => info, X3, FLY, scene, camera, canyon: () => canyon, smoke, fire, flash, dig: (x, wy, r) => chase.dig(x, wy, r), gun: () => rail3, burnt: () => fortBurnt, glow: (x, z, y) => { if (info.gf % 3 === 0) flash(x, z, y, 2600, 5); }, get R() { return B.NIGHT.shell; } }); /* (level 3's scenes, and the dive on the Night Hammer) */
const hoseCol = f => [0.75, 0.88, 1, 0.6 * (1 - f)];
/* the Talons, the player's escort drones (models-talon.js). Each flies where the game has it (it is what stops the shots there), but just above the wing, along whose roll it moves, so that the two never touch;
   it is lifted straight toward the eye, so it is still seen where the game has it. A new one swoops down from above and docks in a ring of sparks. One to pick up turns in the air */
const TALON_UP = 7.2; let talonK = null; const talons = [], talonItems = new Map(), talonCol = f => [0.5, 2.6, 2, 1 - f], goldCol = f => [3, 2.1, 0.6, 1 - f];
function talonBuild() {
  const K = talonK || (talonK = Object.assign(talonKit(), { haloMat: new THREE.MeshBasicMaterial({ map: haloTex, color: 0x4ccfae, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }) })), grp = new THREE.Group(), body = new THREE.Group(), mesh = mesh3(K.geo, K.mat, body);
  mesh3(K.glow, smallGlow, body, false); const claws = K.claws.map(c => { const m = mesh3(c.geo, K.mat, body); m.position.set(...c.at); m.userData.side = c.side; return m; }), halo = new THREE.Mesh(smallHalo, K.haloMat), k = K.flame[1], jet = new THREE.Mesh(new THREE.ConeGeometry(1.1 * k, 7 * k, 8).rotateX(Math.PI / 2).translate(0, 0, 3.5 * k), M.flame);
  jet.position.z = K.flame[0]; body.add(jet); halo.scale.setScalar(9); halo.position.y = -2; grp.add(body, halo); return { K, grp, body, mesh, claws, halo, jet };
}
const talonRing = (g, col, n) => { for (let i = 0; i < n; i++) { const a = i * TAU / n; fire.add({ x: g.x, y: g.y, z: g.z, vx: Math.cos(a) * 1.1, vy: 0, vz: Math.sin(a) * 1.1, life: 14, s0: 2.4, s1: 0.5, c: col, drag: 0.93, air: true }); } };
function talonsFrame(p, sc) {
  const T = p ? p.talons : [], gf = info.gf;
  while (talons.length > T.length) playRoot.remove(talons.pop().grp);
  T.forEach((d, i) => {
    let o = talons[i]; if (!o) { o = talons[i] = Object.assign(talonBuild(), { born: gf, gf: gf - 1, x: d.x, y: d.y, turn: 0, speed: 0, kick: 0, dcd: p.dcd, docked: p.alt < 1 || p.y < 0 }); playRoot.add(o.grp); }
    const n = clamp(gf - o.gf, 0, 8), e = 1 - 0.85 ** n, sd = i ? 1 : -1; o.gf = gf;
    if (n > 0) { o.turn = lerp(o.turn, clamp((d.x - o.x) / n / 2.2, -1, 1), e); o.speed = lerp(o.speed, clamp((o.y - d.y) / n / 2.2, -1, 1), e); o.kick *= 0.8 ** n; if (p.dcd > o.dcd) o.kick = 1; o.x = d.x; o.y = d.y; o.dcd = p.dcd; }
    /* the ship's place and roll carry it */
    const roll = ship.userData.body.rotation.z, rel = d.x - p.x, a = gf - o.born, f = o.docked ? 1 : clamp(a / 18, 0, 1), up = TALON_UP + rel * Math.tan(roll) + (1 - f) * (1 - f) * 34, P = o.grp.position;
    P.set(X3(d.x), ship.position.y, d.y - sc); const h = up / Math.max(1, camera.position.y - P.y); P.lerp(camera.position, h);
    o.body.rotation.set(-o.speed * 0.12, 0, lerp(roll, -o.turn * 0.7, 0.35)); o.halo.rotation.z = 0; o.body.position.z = o.kick * 0.7;
    talonPose(o.claws, { turn: o.turn, speed: o.speed, kick: o.kick, t: gf + i * 40 }); o.jet.scale.set(1, 1, 0.7 + 0.35 * Math.max(0, o.speed) + rnd(0, 0.3));
    if (!o.docked && f === 1) { o.docked = true; o.flash = gf; talonRing(P, talonCol, 14); }
    if (p.bonus && !o.bonus) { talonRing(P, goldCol, 16); o.flash = gf; } o.bonus = p.bonus; o.halo.scale.setScalar(9 + 5 * Math.max(0, 1 - (gf - (o.flash === undefined ? -99 : o.flash)) / 12));
    const m = gf - (o.flash === undefined ? -99 : o.flash) < 6 ? o.K.matHit : o.K.mat; o.mesh.material = m; for (const c of o.claws) c.material = m; o.K.mat.emissiveIntensity = lvNight ? 1 : 0.35; o.grp.visible = true;
  });
  const seen = new Set();
  for (const q of info.talonItems) { seen.add(q.id); let o = talonItems.get(q.id); if (!o) { o = talonBuild(); o.jet.visible = false; o.body.scale.setScalar(1.2); playRoot.add(o.grp); talonItems.set(q.id, o); }
    o.grp.position.set(X3(q.x), FLY - 5 + Math.sin(q.t * 0.1), q.y - sc); o.body.rotation.set(0, Math.sin(q.t * 0.035) * 0.7, Math.sin(q.t * 0.05) * 0.4); o.halo.scale.setScalar(15 + 3 * Math.sin(q.t * 0.2)); talonPose(o.claws, { speed: Math.sin(q.t * 0.08), t: q.t }); }
  for (const [id, o] of talonItems) if (!seen.has(id)) { playRoot.remove(o.grp); talonItems.delete(id); }
}
/* the Moth's dust, puff for puff where the game has it */
function dustFrame() { dustP.p.length = 0; for (const [x, wy, t] of B.dust()) dustP.p.push({ x: X3(x), y: FLY, z: wy, t, life: B.DUST.life, s0: 2.6, s1: 6, c: dustCol }); dustP.write(); }
/* the searchlights' beams: a hollow cone of light from the lamp (uA) to the pool (uB, uR wide), and the pool with its thin rim, where the game's catch ends; a star shell has the pool alone */
const spots = [];
const spotShader = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true };
const coneGeo = (() => { const N = 40, p = []; for (let i = 0; i < N; i++) { const a = i / N * TAU, b = (i + 1) / N * TAU; for (const [t, h] of [[a, 0], [a, 1], [b, 1], [a, 0], [b, 1], [b, 0]]) p.push(Math.cos(t), h, Math.sin(t)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return g; })();
function spotPut(i, A, x, z, r, red, k = 1) {
  let s = spots[i]; if (!s) { const u = { uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uR: { value: 26 }, uC: { value: new THREE.Color() } };
    s = spots[i] = { u, cone: new THREE.Mesh(coneGeo, new THREE.ShaderMaterial({ ...spotShader, uniforms: u, vertexShader: 'uniform vec3 uA, uB; uniform float uR; varying float vT, vF; void main(){ vT = position.y; vec3 q = vec3(position.x, 0., position.z), p = mix(uA, uB, vT) + q*mix(3., uR, vT), l = uB - uA; vF = dot(q.xz, normalize(vec2(-l.z, l.x) + 1e-4)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }', fragmentShader: 'uniform vec3 uC; varying float vT, vF; void main(){ gl_FragColor = vec4(uC*mix(.36, .085, sqrt(clamp(vT, 0., 1.)))*smoothstep(1., .35, abs(vF)), 1.); }' /* (vF: across the beam, -1 to 1: it fades to its edges) */ })),
      pool: new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ ...spotShader, uniforms: u, vertexShader: 'uniform vec3 uB; uniform float uR; varying vec2 vP; void main(){ vP = position.xz*uR; gl_Position = projectionMatrix * viewMatrix * vec4(uB + vec3(vP.x, 0., vP.y), 1.); }',
        fragmentShader: 'uniform vec3 uC; uniform float uR; varying vec2 vP; void main(){ float d = length(vP), R = uR - 4., a = smoothstep(uR, R - 3., d)*.13 + smoothstep(R, 0., d)*.09 + smoothstep(1.2, .3, abs(d - R))*.4; if (d > uR) discard; gl_FragColor = vec4(uC*a, 1.); }' })) };
    for (const q of [s.cone, s.pool]) { q.frustumCulled = false; q.renderOrder = 4; scene.add(q); } }
  s.cone.visible = !!A; s.pool.visible = true; if (A) s.u.uA.value.copy(A); s.u.uB.value.set(x, FLY - 3, z); s.u.uR.value = r + 4; if (red) s.u.uC.value.setRGB(1.5 * k, 0.16 * k, 0.09 * k); else s.u.uC.value.setRGB(0.95 * k, 0.9 * k, 0.68 * k);
}
function spotsOff(from = 0) { for (let i = from; i < spots.length; i++) spots[i].cone.visible = spots[i].pool.visible = false; }
function spotsFrame(list) {
  let n = 0;
  if (rail3 && !rail3.dead) { let li = 0; for (const g of rail3.guns) if (g.lens) { const s = rail3.e.rail.spots[li++]; if (!s) continue; g.m.yaw.updateWorldMatrix(true, false); spotPut(n++, g.m.yaw.localToWorld(rV.set(4, 5, 0)), X3(s[0]), s[1], 22, s[2]); } }
  { const q = B.night3 && B.night3(); if (q) for (const l of q.lamps) spotPut(n++, rV.set(X3(l.gx), hAt(l.gx, l.wy) + 6, l.wy), X3(l.x), l.y - info.scroll, B.NIGHT.belt.r, l.red, l.on); }
  for (const e of list) if (e.lit) spotPut(n++, null, X3(e.x), e.wy, e.lit[0], e.lit[1], 0.8);
  spotsOff(n);
}
/* its sandstorm (the game's stormK: how thick; it pushes the ship): sand driven across the whole screen, low clouds and quick streaks */
let sandN = 0; /* (how many of them there have been: for the test) */
function stormFrame() {
  const st = info.storm; if (!st) return; const [k, d] = st;
  for (let i = 0; i < 3; i++) if (rnd() < 0.35 + k) { sandN++; const quick = i === 2, sx = info.cam + 112 + rnd(-190, 190); smoke.add({ x: X3(sx) - d * 40, y: FLY + rnd(-24, quick ? 6 : -4), z: -info.scroll + rnd(-40, view.H + 20), vx: d * (quick ? rnd(5, 8) : rnd(1.6, 3.2)) * (0.4 + k), vy: rnd(-0.05, 0.08), vz: rnd(-0.1, 0.2), life: quick ? rnd(24, 36) : rnd(50, 80), s0: quick ? 8 : 34, s1: quick ? 14 : rnd(50, 74), c: stormCol(quick ? Math.min(1, k * 1.4) : k), drag: 1 }); }
}

/* ================= the carrier: Enigma level 1's start, the Graf Zeppelin
   A model of its own (models-big.js) in the game's native carrier units (1 = a pixel at scale 1; u across, v along, bow up at v = -184; the
   centre line at u = -4), on the outlines the game paints it from: the hull, the flight deck of dark steel plates, the island, the sponsons.
   What lives on its deck comes from the game each frame (B.carrierLive): the parked planes and burnt-out ones as the fighters' models, the crew,
   the lamps, the stubs of guns shot off. The group is scaled by the carrier's scale C.s, as the game scales its picture. */
const CVM = -4, CV_HT = 11, CV_DT = 14;
const cvDeckW = y => { if (y < -160 || y > 174) return 0; let hw = 44; const f = Math.min(1, (y + 160) / 50); hw = Math.min(hw, 28 + 16 * (1 - (1 - f) * (1 - f)));
  let d = -157 - y; if (d > 0) hw -= 3 - Math.sqrt(Math.max(0, 9 - d * d)); d = y - 154; if (d > 0) hw -= 20 - Math.sqrt(Math.max(0, 400 - d * d)); return hw; };
const cvHullW = y => y < -184 ? 0 : y < -104 ? 2 + 38 * (1 - Math.pow(1 - (y + 184) / 80, 2)) : y <= 150 ? 40 : y > 170 ? 0 : 40 - (y - 150) * 0.5;
/* the ships' people, one instanced mesh a ship: crewSet's list of [x, y, z, coat] */
const crewMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), COATS = [0xd8d4c8, 0x5a7ab0, 0x9a8a3c].map(c => new THREE.Color(c)), crewM4 = new THREE.Matrix4(); let crewGeo = null;
function crewMesh(n) { const q = new THREE.InstancedMesh(crewGeo || (crewGeo = sailorGeo()), crewMat, n); q.setColorAt(0, COATS[0]); q.count = 0; q.castShadow = true; q.frustumCulled = false; return q; }
function crewSet(q, list, k) { q.count = Math.min(list.length, q.instanceMatrix.count); for (let i = 0; i < q.count; i++) { const [x, y, z, c] = list[i]; q.setMatrixAt(i, crewM4.makeScale(k, k, k).setPosition(x, y, z)); q.setColorAt(i, COATS[c]); } q.instanceMatrix.needsUpdate = true; q.instanceColor.needsUpdate = true; }
/* An anti-aircraft mount, in native carrier units, its barrels along +X (yaw: rotation.y = -the game's screen angle; pitch: rotation.z raises them).
   heavy: the carrier's deck guns (the game's 'cgun', on the round sponsons): a twin open mount behind a curved shield, on a pedestal ring.
   turret: the island's enclosed 10.5 cm twin turrets. light: a single 2 cm gun on a pedestal with a small shield, in the AA tubs.
   big, bigHigh: the Iron Leviathan's triple turrets, the high ones with longer guns. */
const mountKits = {};
function aaMount(kind) {
  const K = mountKits[kind] || (mountKits[kind] = kind.startsWith('big') ? bigTurretKit(kind === 'bigHigh') : mountKit(kind)), grp = new THREE.Group(), yaw = new THREE.Group(), pitch = new THREE.Group(), mat = kind === 'heavy' ? K.mat.clone() : K.mat; /* (a heavy one can be hit: it goes white alone) */
  const add = (par, g) => { const q = new THREE.Mesh(g, mat); q.castShadow = kind !== 'light'; q.receiveShadow = true; par.add(q); };
  grp.add(yaw); add(grp, K.ring); add(yaw, K.yaw); if (K.pitch) add(pitch, K.pitch); pitch.position.set(K.z, K.y, 0); pitch.rotation.z = kind.startsWith('big') ? 0 : kind === 'turret' ? 0.42 : 0.6; yaw.add(pitch);
  const tips = K.X.map(x => { const t = new THREE.Object3D(); t.position.set(K.len, 0, -x); pitch.add(t); return t; });
  return { grp, yaw, pitch, tips, mats: kind === 'heavy' ? [mat] : null, kind };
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
    flash(v.x + W / 2, v.z, v.y - 6, 700, 8);
  }
  g.cd = e.cd;
}
function cvGunsSweep(seen) { for (const [id, g] of cvGuns) if (!seen.has(id)) { playRoot.remove(g.grp); cvGuns.delete(id); } }

const burntMat = new THREE.MeshStandardMaterial({ color: 0x1c1816, roughness: 1 }), lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.3, 0.2) });
function carrierModel() {
  const K = carrierKit({ M: CVM, HT: CV_HT, DT: CV_DT, deckW: cvDeckW, hullW: cvHullW, GUNS: B.CV.GUNS }), grp = new THREE.Group();
  const tex = new THREE.CanvasTexture(deckPaint({ M: CVM, deckW: cvDeckW }, B.CV.CATS)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  grp.add(new THREE.Mesh(K.steel, K.mat), new THREE.Mesh(K.deck, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78, metalness: 0.15 })));
  /* the guns that turn: the island's four 10.5 cm twin turrets (fore ones facing the bow, aft ones the stern) and a light 2 cm gun in every
     AA tub along both deck edges; all of them track the Feuervogel (carrierFrame) */
  const mounts = [];
  for (const v of [-86, -74, 40, 50]) { const m = aaMount('turret'); m.grp.position.set(46.5, CV_DT + 6, v); m.yaw.rotation.y = v < 0 ? Math.PI / 2 : -Math.PI / 2; grp.add(m.grp); mounts.push(Object.assign(m, { u: 46.5, v, turn: 0.035 })); }
  for (const v of [-100, -20, 44, 90, 140]) if (cvDeckW(v) >= 42) for (const sg of [-1, 1]) { const m = aaMount('light'); m.grp.position.set(CVM + sg * 47, CV_DT - 1, v); m.yaw.rotation.y = sg < 0 ? Math.PI : 0; grp.add(m.grp); mounts.push(Object.assign(m, { u: CVM + sg * 47, v, turn: 0.09 })); }
  const lamps = [43, 55].map(u => { const q = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 6), lampMat); q.position.set(u, CV_DT + 20, -52); grp.add(q); return q; });
  const stubs = B.CV.GUNS.map(([u, v]) => { const q = new THREE.Mesh(stubGeo, stubMat); q.position.set(u, CV_DT - 1.4, v); q.visible = false; grp.add(q); return q; });
  grp.traverse(o => { if (o.isMesh && o.material !== lampMat) { o.castShadow = true; o.receiveShadow = true; } });
  const crew = crewMesh(40); grp.add(crew);
  playRoot.add(grp);
  return { grp, vis: false, mounts, lamps, stubs, crew, parked: [] };
}
/* what lives on the deck, set from the game's numbers `L` (B.carrierLive), all in carrier units */
function carrierLife(o, L) {
  const K = planeKitFor('fighter'), list = [...L.parked.map(q => [q, K.mat]), ...L.burnt.map(q => [q, burntMat])];
  while (o.parked.length < list.length) { const q = new THREE.Mesh(K.geo, K.mat); q.castShadow = q.receiveShadow = true; q.rotation.y = Math.PI; o.grp.add(q); o.parked.push(q); }
  o.parked.forEach((q, i) => { q.visible = i < list.length; if (q.visible) { const [[u, v], m] = list[i]; q.material = m; q.scale.setScalar(L.k); q.position.set(u, CV_DT + planeFoot() * L.k, v); } });
  o.stubs.forEach((q, i) => { q.visible = !!L.gunDead[i]; }); for (const q of o.lamps) q.visible = L.lamp;
  crewSet(o.crew, L.crew.map(([u, v, c]) => [u, CV_DT, v, c]), L.k * 1.25);
}
let foot = null; const planeFoot = () => { if (foot === null) { const g = planeKitFor('fighter').geo; g.computeBoundingBox(); foot = 0.2 - g.boundingBox.min.y; } return foot; }; /* (how high a fighter's middle stands over the deck) */
let carrier3 = null;
function carrierFrame() {
  const C = B.carrier();
  if (!C) { if (carrier3) carrier3.grp.visible = false; return null; }
  if (!carrier3) carrier3 = carrierModel();
  carrierLife(carrier3, B.carrierLive());
  carrier3.grp.visible = true; carrier3.grp.position.set(X3(C.x), 0, C.wy); carrier3.grp.scale.setScalar(C.s);
  carrier3.C = C;
  const p = info.p;
  if (p) for (const m of carrier3.mounts) { /* (each turns toward the Feuervogel at its own pace) */
    const want = Math.atan2((p.y - C.y) / C.s - m.v, (p.x - C.x) / C.s - m.u), cur = -m.yaw.rotation.y;
    let d = want - cur; d = Math.atan2(Math.sin(d), Math.cos(d)); m.yaw.rotation.y = -(cur + clamp(d, -m.turn, m.turn));
  }
  return C;
}

/* ================= the planes: every plane type a model of its own (models.js), nose at +z as the game's nose-south art, flown in 3D
   Turned to the game's heading in one smooth turn (the game steps its art in 16, 32 or 64 headings), rolled into its turns (or by the
   game's own bank, for the bombers and the Sower), its propellers turning where the game draws them; white when hit; a fighter shot down
   spirals down trailing smoke. One mesh a plane and one for its propellers: fewer draws than the stacked cards they replace. */
const planeKit = new KitMap('plane'), planes = new Map();
const propMat = new THREE.MeshBasicMaterial({ color: 0xdcdcd2, transparent: true, opacity: 0.3, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false }); /* (one pass: flat discs look the same, and three.js would choose the shader anew twice for each, every frame) */
const PLANES = { fighter: () => fighterKit(false), fighterL: () => fighterKit(true), pfeil: () => pfeilKit(false), pfeilL: () => pfeilKit(true), heavy: heavyKit, bomber: bomberKit, sower: sowerKit };
function planeKitFor(key) { /* (built by hand: models.js) { geo, mat, matHit, pg (the propellers' discs), tip (a wingtip's distance from the spine) } */
  if (!planeKit.has(key)) planeKit.set(key, PLANES[key] ? PLANES[key]() : null);
  return planeKit.get(key);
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
  if ((D && D.g > 0 || e.arc && Math.abs(e.bank) > 0.35 && info.gf % 2 === 0) && e.crash < 0 && o.vapGf !== info.gf) { o.vapGf = info.gf; o.grp.updateMatrixWorld(true); /* (pulling hard: vapour from the wingtips) */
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
function splashAt(x, wy, size, at = 0) { /* (at: how high the sea is: low over the Leviathan it lies far below) */
  sea.rings.unshift({ x: X3(x), z: wy, gf: info.gf }); if (sea.rings.length > RINGS) sea.rings.length = RINGS;
  const X = X3(x), n = Math.round(size * 2.2);
  for (let i = 0; i < n; i++) { const a = rnd(0, TAU), sp = rnd(0.2, 0.9); fire.add({ x: X, y: at + 0.6, z: wy, vx: Math.cos(a) * sp, vy: rnd(0.9, 1.9), vz: Math.sin(a) * sp, life: rnd(22, 34), s0: rnd(2, 3.5), s1: 1, c: f => [0.9, 0.96, 1, 0.9 * (1 - f)], drag: 0.95, rise: -0.09 }); }
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; smoke.add({ x: X + Math.cos(a) * size * 0.5, y: at + 0.5, z: wy + Math.sin(a) * size * 0.5, vx: Math.cos(a) * 0.25, vy: 0.02, vz: Math.sin(a) * 0.25, life: rnd(40, 60), s0: 3, s1: 8, c: foamCol, drag: 0.95 }); }
  if (size >= 12) { const m = new THREE.Mesh(decalGeo, oilMat); m.position.set(X, at + 0.12, wy); m.scale.setScalar(2); m.renderOrder = 3; playRoot.add(m); wrecks.push({ x: X, y: at + 0.1, wy, t: 0, m, gf: info.gf, oil: true }); }
}
const remains = createRemains({ root: () => playRoot, X3, hAt, smoke, fire, fireCol: f => fireCol(f), blackSmoke, info: () => info, scorch: scorchMat, disc: decalGeo, water: (x, wy) => B.water(x, wy), sand: () => curLevel === 2 });
/* (the bridge's event: a vehicle, gun or car destroyed on the ground; its model goes over to the remains) */
function wreckOf(e) { if (castle3) return; for (const m of [tanks, rvs, defs, trains]) if (m.has(e.id)) { const o = m.get(e.id); m.delete(e.id); remains.add({ ...e, rail: m === trains }, o); return; } if (/truck|tank|acar|staff|moto|flak|bunker|arty|sam|radar/.test(e.t)) remains.add(e, null); }
function wrecksFrame() { remains.frame();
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

/* ================= the tanks: models of their own (models.js: tracks, hull and wheels, turret and guns), in 3D
   The hull follows e.hd, pitches and rolls with the ground and swaps its two track frames as the game does; the turret turns on its own
   (e.ta). White when hit; a turret shot off leaves a stub. Sizes in the game's art pixels, as everything else. */
const tankKit = new KitMap('tank'), tanks = new Map();
const stubGeo = new THREE.CylinderGeometry(2.2, 2.6, 1.2, 10), stubMat = new THREE.MeshStandardMaterial({ color: 0x1c1a18, roughness: 0.9 });
const gunMat = new THREE.MeshStandardMaterial({ color: 0x3a3a3c, roughness: 0.55, metalness: 0.45 });
const TANKS = { tank: tankModel, htank: heavyTankKit, drillG: () => drillingKit(false), drillS: () => drillingKit(true), buechseD: () => buechseKit(false), buechseN: () => buechseKit(true), ally: () => alliedTankKit(false), allyD: () => alliedTankKit(true) };
function tankKitFor(key) { /* (built by hand: models.js) */
  const id = kitId(key), T = simple() ? simpleTank : TANKS; if (!tankKit.has(id)) tankKit.set(id, T[key] ? T[key]() : null);
  return tankKit.get(id);
}
/* one tank, built from its kit: { grp, hull, turret, stub, parts: [[mesh, its own material]] } (the hull's first mesh, for its track frames) */
function tankBuild(K) {
  const grp = new THREE.Group(), turret = new THREE.Group(), parts = [], add = (par, g, m, y = 0) => { const q = new THREE.Mesh(g, m); q.position.y = y; q.castShadow = q.receiveShadow = true; par.add(q); parts.push([q, m]); return q; };
  const hull = add(grp, K.hull, K.hullMat[0]); add(grp, K.wheels, K.wheelMat);
  add(turret, K.tur, K.turMat);
  turret.position.y = K.deck - 0.05; grp.add(turret);
  const stub = new THREE.Mesh(stubGeo, stubMat); stub.position.y = K.deck + 0.4; stub.visible = false; grp.add(stub);
  return { grp, hull, turret, stub, parts };
}
function tankHot(o, K, hot, frame) { for (const [q, m] of o.parts) q.material = hot ? K.hit : m; if (!hot) o.hull.material = K.hullMat[frame]; }
function tankFrame(e) {
  const K = tankKitFor(e.tank); if (!K) return false;
  let o = tanks.get(e.id);
  if (!o || o.K !== K) {
    if (o) playRoot.remove(o.grp);
    const grp = new THREE.Group(), t = tankBuild(K); grp.add(t.grp);
    playRoot.add(grp); o = Object.assign(t, { K, key: e.tank, grp, tilt: t.grp }); tanks.set(e.id, o);
  }
  /* on the ground: its height and slope under the hull (along its heading and across it) */
  const c = Math.cos(e.hdT), sn = Math.sin(e.hdT), g = (dx, dy) => Math.max(hAt(e.x + dx, e.wy + dy), 0.3);
  const hf = g(c * 9, sn * 9), hb = g(-c * 9, -sn * 9), hr = g(-sn * 7, c * 7), hl = g(sn * 7, -c * 7);
  if (city.on) o.grp.scale.setScalar(1 + 0.35 * leanK()); o.grp.position.set(X3(e.x), (hf + hb + hr + hl) / 4 + K.under, e.wy); o.grp.rotation.y = Math.PI / 2 - e.hdT;
  o.tilt.rotation.set(-Math.atan2(hf - hb, 18) * 0.8, 0, Math.atan2(hr - hl, 14) * 0.8, 'XYZ');
  o.turret.rotation.y = e.hdT - e.ta; o.turret.visible = !e.turDead; o.stub.visible = e.turDead;
  if (!e.turDead || e.moving) tracks.roll('t' + e.id, e.x, e.wy, e.hdT, e.tank === 'htank' || e.tank === 'heavy' ? 'htank' : 'tank'); if (curLevel === 1) { land.roll(e, true); land.dust(o, e, 9); }
  if (e.hunt > 0 && o.huntGf !== info.gf) { o.huntGf = info.gf; /* (a hunting tank about to fire: its muzzle glows, brighter and brighter) */
    const a = e.ta, k = 1 - e.hunt / 42; fire.add({ x: X3(e.x) + Math.cos(a) * 15, y: o.grp.position.y + K.deck + 4, z: e.wy + Math.sin(a) * 15, vx: 0, vy: 0.02, vz: 0, life: 7, s0: 4 + k * 6, s1: 2, c: () => [1, 0.35 + 0.4 * k, 0.12, 0.35 + 0.5 * k] }); }
  tankHot(o, K, e.hit > 0, e.moving ? (info.gf >> 3) & 1 : 0);
  return true;
}
function tanksSweep(seen) { for (const [id, o] of tanks) if (!seen.has(id)) { playRoot.remove(o.grp); tanks.delete(id); } }

/* ================= the trains: every car a model of its own (models-ground.js), in 3D
   The steam engine smokes while it runs; the flak car's twin mount turns to the game's aim (e.ga); the tank car is the flatcar carrying the
   3D tank (tankBuild), its turret turned as the game turns it. Turned as the game turns the art (by PI when the train runs up the screen,
   by e.ang on a curve). White when hit; a gun shot off leaves a stub. */
const trainKit = new KitMap('train'), trains = new Map(), CARS = { loco: locoKit, locoD: locoDKit, boxcar: boxcarKit, ammocar: ammocarKit, flatcar: flatcarKit };
const flakPed = new THREE.CylinderGeometry(3.4, 3.8, 1.3, 16).translate(0, 0.65, 0), pedMat = new THREE.MeshStandardMaterial({ color: 0x1e1c1c, roughness: 0.7, metalness: 0.5 }); /* (the flak gun's pedestal) */
function trainKitFor(key) {
  if (trainKit.has(key)) return trainKit.get(key);
  let K = null; if (key === 'tankcar') K = Object.assign({}, trainKitFor('flatcar'), { key, flak: null }); else if (CARS[key]) K = CARS[key]();
  trainKit.set(key, K); return K;
}
/* one car, built from its kit: { grp, gun (the flak gun's yaw group), stub, tank (the tank car's), parts } */
function trainBuild(K) {
  const grp = new THREE.Group(), parts = [], add = (par, g, m) => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; par.add(q); parts.push([q, m]); return q; };
  add(grp, K.geo, K.mat);
  const o = { grp, parts, gun: null, stub: null, tank: null };
  if (K.flak) { /* the twin flak mount (the carrier's: two long barrels behind a curved shield, on a turntable), its barrels along the gun group's +Z */
    add(grp, K.flak.bags, K.mat);
    const gun = new THREE.Group(), m = aaMount('heavy'); gun.position.y = K.deck + 1.3; m.grp.scale.setScalar(0.85);
    add(grp, flakPed, pedMat).position.y = K.deck; m.grp.rotation.y = -Math.PI / 2; gun.add(m.grp); grp.add(gun);
    m.grp.traverse(q => { if (q.isMesh) { q.castShadow = q.receiveShadow = true; parts.push([q, q.material]); } });
    o.gun = gun; o.mount = m; o.stub = new THREE.Mesh(stubGeo, stubMat); o.stub.position.y = K.deck + 0.6; o.stub.visible = false; grp.add(o.stub);
  }
  if (K.key === 'tankcar') {
    const TK = tankKitFor('tank'); if (TK) { const t = tankBuild(TK); t.grp.position.y = K.deck + 0.4; t.grp.scale.setScalar(0.8); grp.add(t.grp); /* (a little smaller than on the ground, so its tracks stand on the car's deck: the game's art overhangs it) */ o.tank = t; o.TK = TK; }
  }
  return o;
}
const trainHit = hitMat();
function trainHot(o, K, hot) { for (const [q, m] of o.parts) q.material = hot ? trainHit : m; if (o.tank) tankHot(o.tank, o.TK, hot, 0); }
function trainFrame(e) {
  const K = trainKitFor(e.car); if (!K) return false;
  let o = trains.get(e.id);
  if (!o || o.key !== e.car || (o.tank && o.TK !== tankKitFor('tank'))) { if (o) playRoot.remove(o.grp); o = Object.assign(trainBuild(K), { key: e.car, lastWy: e.wy }); playRoot.add(o.grp); trains.set(e.id, o); }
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
let ovInk = false, ovWas = true; /* (has the game drawn anything into it this frame? Most frames not, all is models: then nothing is sent to the graphics chip and no empty layer drawn) */
for (const k of ['fillRect', 'strokeRect', 'fill', 'stroke', 'drawImage', 'fillText', 'strokeText', 'putImageData']) { const real = ovx[k]; ovx[k] = function () { ovInk = true; return real.apply(this, arguments); }; }
const ovTex = new THREE.CanvasTexture(ov); ovTex.colorSpace = THREE.SRGBColorSpace; ovTex.magFilter = THREE.NearestFilter; ovTex.minFilter = THREE.LinearFilter; ovTex.generateMipmaps = false;
const ovMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ovTex, transparent: true, alphaTest: 0.04, depthWrite: false, color: new THREE.Color().setScalar(GAIN.overlay), fog: false }));
ovMesh.renderOrder = 8; ovMesh.frustumCulled = false; scene.add(ovMesh);
/* the ship's heart, the only spot a bullet can hit: the game's dot, over everything. Teal, so it belongs to the ship (owner's choice), not the game's red: beside the glowing orange bullets a red one passed for one of them */
const heart = (() => {
  /* smooth, as the ship is: a white middle as wide as the spot that is hit, a teal glow, a soft dark edge that sets it off from the hull */
  const c = document.createElement('canvas'), n = 128; c.width = c.height = n; const g = c.getContext('2d'), q = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  for (const [at, col] of [[0, '#ffffff'], [0.26, '#ffffff'], [0.42, '#5ff5e2'], [0.62, '#19e0c8'], [0.76, 'rgba(10,40,70,0.75)'], [1, 'rgba(10,16,48,0)']]) q.addColorStop(at, col);
  g.fillStyle = q; g.fillRect(0, 0, n, n);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
  m.renderOrder = 8.2; /* (under the enemy's bullets, 8.3: the orb must never hide the one that hits it) */ m.frustumCulled = false; m.visible = false; scene.add(m); return m;
})();
/* the orb's halo as the laser charges; the orb itself keeps its size, as it marks the spot that is hit */
const halo = (() => {
  const c = document.createElement('canvas'), n = 128; c.width = c.height = n; const g = c.getContext('2d'), q = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  for (const [at, k] of [[0, 0.9], [0.35, 0.55], [0.65, 0.18], [1, 0]]) q.addColorStop(at, `rgba(60,235,205,${k})`);
  g.fillStyle = q; g.fillRect(0, 0, n, n); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
  m.renderOrder = 8.1; m.frustumCulled = false; m.visible = false; scene.add(m); return m;
})();

/* ================= everything that is fired (models-shots.js): a few draws for all of it, one for each kind (instanced). The game says where each is (B.shots); they lie at the height of the overlay before them, so what is hit
   is what is seen. Drawn after smoke and fire, the enemy's last of all, so that nothing hides a bullet; they shine by their own paint, alike by day and by night, and stay below what blooms */
const SHOTS = 640, STRANDS = 1400, shotMat = ownLight(1), shotLight = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
const mineMat = ownLight(1); for (const m of [shotMat, mineMat]) { m.transparent = true; m.fog = false; } let shots3 = null;
const sheathMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, fog: false }); /* (the strongest bolts' clear sheath: what is behind them shows) */
const MINE_KINDS = ['dart', 'lance', 'laser', 'seeker', 'bolt', 'streak'];
const FOE_KINDS = ['orb', 'big', 'shell', 'flak', 'rocket', 'salvo', 'mega', 'mine', 'bomb', 'mortar', 'lamp'], ITEM_KINDS = ['medal', 'gem', 'spark', 'S', 'L', 'H', 'A', 'nova', ...['in', 'abc'].flatMap(q => [...'SLHA'].map(w => q + w))], ITEM_LOW = 8, HALO3 = { S: [0.08, 0.32, 0.26], L: [0.15, 0.3, 0.04], H: [0.34, 0.09, 0.21], A: [0.06, 0.15, 0.42], nova: [0.2, 0.12, 0.45], gem: [0.15, 0.1, 0.34] };
function shotBuild() {
  const grp = new THREE.Group(), parts = {}, K = shotKits();
  for (const [k, q] of Object.entries(K)) { const n = k === 'strand' || k === 'glow' ? STRANDS : k === 'mega' || k === 'column' ? 64 : SHOTS, m = new THREE.InstancedMesh(q.geo, k === 'sheath' ? sheathMat : q.light ? shotLight : MINE_KINDS.includes(k) ? mineMat : shotMat, n); m.setColorAt(0, shC.setRGB(1, 1, 1)); m.count = 0; m.visible = false; m.frustumCulled = false; m.renderOrder = ITEM_KINDS.includes(k) ? 7.7 : k === 'halo' ? 7.6 : FOE_KINDS.includes(k) ? 8.3 : q.light ? 7.8 : k === 'sheath' ? 7.85 : 7.9; grp.add(m); parts[k] = m; }
  const rope = createRope(), ray = createRay(); grp.add(rope.mesh, ray.mesh); return { grp, parts, K, rope, ray };
}
const shM = new THREE.Matrix4(), shQ = new THREE.Quaternion(), shE = new THREE.Euler(0, 0, 0, 'YXZ'), shP = new THREE.Vector3(), shS = new THREE.Vector3(), shC = new THREE.Color(), WHITE3 = [1, 1, 1], SHEATH3 = { lance: [0.3, 0.85, 0.06], laser: [0.95, 0.14, 0.45] };
/* one into its kind: place, heading (the game's angle), width, length, colour, and turned about its own axes; h: its height, if not its width's share */
function shotPut(S, k, x, y, z, a, w, l, c = WHITE3, pitch = 0, roll = 0, h = 0) {
  const m = S.parts[k], K = S.K[k]; if (m.count >= m.instanceMatrix.count) return; const s = w / K.w;
  shM.compose(shP.set(x, y, z), shQ.setFromEuler(shE.set(pitch, Math.PI / 2 - a, roll)), shS.set(s, h || s, l / K.l)); m.setMatrixAt(m.count, shM); m.setColorAt(m.count++, shC.setRGB(...c));
}
const shotClear = S => { for (const m of Object.values(S.parts)) m.count = 0; }, shotSend = S => { for (const m of Object.values(S.parts)) { m.visible = m.count > 0; if (m.visible) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } } };
const TAILS = { dart: [0.14, 0.72, 0.56], lance: [0.22, 0.45, 0.06], laser: [0.6, 0.16, 0.36], seeker: [0.9, 0.3, 0.55] }, TEAL3 = [0.45, 1, 0.85], WING3 = [0.6, 0.72, 0.72], FLAME3 = [1.7, 0.75, 0.2];
/* the soft light round the player's shots, by kind; and of each weapon's hits and muzzle: the light, the splinters */
const GLOW3 = { dart: [0.05, 0.42, 0.34], lance: [0.17, 0.42, 0.04], laser: [0.5, 0.09, 0.28], seeker: [0.5, 0.12, 0.3], bolt: [0.08, 0.2, 0.18] };
const HIT3 = { S: [[0.12, 0.85, 0.66], [0.3, 1, 0.8]], L: [[0.4, 0.9, 0.1], [0.62, 1, 0.16]], H: [[1, 0.2, 0.55], [1, 0.3, 0.6]], A: [[0.16, 0.42, 1.2], [0.42, 0.7, 1]], T: [[0.2, 0.4, 0.36], [0.6, 1, 0.9]], B: [[0.2, 0.9, 0.66], [0.6, 1, 0.88]], Z: [[0.4, 0.26, 0.9], [0.68, 0.5, 1]] };
/* a hit: splinters thrown back the way the shot came, and a short light; a Seeker's burst throws them all round, with a ring as wide as its blast. { w, x, y, lv, a, r, t: frames since, seed } */
const HIT_LIFE = 9, HITS = 40, hits3 = [], hz = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
function hitsPose(S, L, px, pz, Y) {
  for (const h of L) {
    const [li, sp] = HIT3[h.w], f = h.t / HIT_LIFE, X = px(h.x), Z = pz(h.y), big = h.w === 'Z' ? 0.6 : 0.8 + 0.14 * Math.min(h.lv, 5), n = h.w === 'Z' ? 3 : h.r ? 9 : 5, g = (1 - f) ** 2, R = 15 * big;
    shotPut(S, 'halo', X, Y + 1, Z, 0, R + 9 * f, R + 9 * f, li.map(v => v * g)); if (h.t < 3) shotPut(S, 'halo', X, Y + 2, Z, 0, 6 * big, 6 * big, [1.3, 1.3, 1.2]);
    for (let i = 0; i < n; i++) { const a = h.r ? i * TAU / n + h.seed : h.a + Math.PI + (hz(i, h.seed) - 0.5) * 2.7, v = (h.r ? h.r * 0.75 : 9 + 9 * hz(i + 9, h.seed)) * big, d = 2 + v * (1 - (1 - f) ** 2), l = (7 + 4 * hz(i + 5, h.seed)) * big * (1 - f * 0.8);
      shotPut(S, 'streak', X + Math.cos(a) * d, Y + 1.5, Z + Math.sin(a) * d, a, 1.5 * big * (1 - f * 0.7), l, h.t < 2 ? [1, 1, 1] : sp); }
    if (h.r) { const q = h.r * 2 * (0.3 + 0.7 * (1 - (1 - f) ** 2)); shotPut(S, 'ring', X, Y + 1, Z, 0, q, q, li.map(v => v * (1 - f))); }
  }
}
/* the flash at the nose as a volley leaves: the Scatter's a fan, the Lance's one long tongue, the Seekers' two, the Arc's a flickering spark */
function muzzlePose(S, m, px, pz, Y, gf) {
  const [li, sp] = HIT3[m.w] || HIT3.S, k = m.w === 'A' ? 0.6 + 0.4 * hz(gf >> 1, 3) : 1 - m.t / 5, big = 0.8 + 0.12 * m.lv, X = px(m.x), Z = pz(m.y - 15), up = -Math.PI / 2;
  shotPut(S, 'halo', X, Y + 2, Z, 0, 22 * big * k, 22 * big * k, li.map(v => v * 0.8 * k)); shotPut(S, 'halo', X, Y + 2.5, Z, 0, 8 * big * k, 8 * big * k, [1.1 * k, 1.1 * k, 1.05 * k]);
  const T = m.w === 'S' ? [[-0.55, 0, 7], [0, 0, 9], [0.55, 0, 7]] : m.w === 'H' ? [[0, -4.5, 8], [0, 4.5, 8]] : m.w === 'A' ? [0, 1, 2, 3].map(i => [(hz(i, gf >> 1) - 0.5) * 3.4, 0, 6]) : [[0, 0, 14], [-0.9, 0, 6], [0.9, 0, 6]];
  for (const [a, dx, l] of T) { const q = up + a, d = l * big * 0.45; shotPut(S, 'streak', X + dx + Math.cos(q) * d, Y + 2, Z + Math.sin(q) * d, q, 1.9 * big * k, l * big * (0.5 + 0.5 * k), m.t < 2 && m.w !== 'A' ? [1, 1, 1] : sp); }
}
/* a list as the bridge gives it; at(x, y) its place in the scene */
function shotsPose(S, L, px, pz, Y) {
  const G = GAIN.beam[+lvNight], thin = 1 / (1 + Math.max(0, L.mine.filter(q => q[0] === 'lance').length - 5) * 0.09); shotClear(S); /* (thin: the super Lance's bolts lie so close that their light would run together into a haze) */
  for (const [k, x, y, a, wide, l, o] of L.mine) {
    const sup = SHEATH3[k] && o.lv > 4, w = sup ? wide * 0.5 : wide; /* (at super level a slim core in a sheath as wide as the bolt) */
    const X = px(x), Z = pz(y), c = Math.cos(a), s = Math.sin(a), back = l * 0.42;
    shotPut(S, k, X, Y, Z, a, w, l, o.wing ? WING3 : o.teal ? TEAL3 : WHITE3, 0, k === 'dart' ? (o.t || 0) * 0.22 + a * 5 : 0, k === 'lance' || k === 'laser' ? 1 : 0);
    { const q = GLOW3[k], v = (o.wing ? 0.6 : 1) * thin; shotPut(S, 'halo', X, Y - 1.2, Z, a, wide * 1.7 + 6, l * 1.35 + 6, [q[0] * v, q[1] * v, q[2] * v]); }
    if (o.tail) shotPut(S, 'tail', X - c * back, Y - 0.6, Z - s * back, a, w * (k === 'seeker' ? 0.7 : 0.8), o.tail + 3, TAILS[k]);
    if (k === 'seeker') shotPut(S, 'jet', X - c * back, Y, Z - s * back, a, w * 0.45, 3 + o.lv + rnd(0, 1.5), FLAME3);
    if (k === 'dart') { const g = Math.max(0, Math.sin((o.t || 0) * 0.3 + a * 9)) ** 6; if (g > 0.05) { shotPut(S, 'halo', X, Y + 1.6, Z, a, 9 * g, 9 * g, [0.8 * g, 1.1 * g, g]); for (const q of [0.8, 0.8 + Math.PI / 2]) shotPut(S, 'streak', X, Y + 1.8, Z, q, 1.1 * g, 9 * g, WHITE3); } } /* (the crystals turn as they fly and flash as a facet catches the light) */
    if (sup) { shotPut(S, 'sheath', X, Y - 0.8, Z, a, wide, l * 1.08, SHEATH3[k]); for (let i = 0; i < 2; i++) { const q = ((o.t * 0.07 + i * 0.5) % 1) - 0.45, sd = i ? 1 : -1; shotPut(S, 'streak', X + c * q * l * 0.9 - s * sd * wide * 0.32, Y + 0.8, Z + s * q * l * 0.9 + c * sd * wide * 0.32, a, 1.1, l * 0.3, [1, 1, 1]); } } /* (light runs up inside it) */
  }
  for (const [k, x, y, a, w, l, o] of L.foe) {
    const X = px(x), Z = pz(y), c = Math.cos(a), s = Math.sin(a), t = o.t || 0, up = Y + (o.up || 0);
    const turn = k === 'mine' ? t * 0.03 : k === 'flak' ? t * 0.12 : a;
    shotPut(S, k, X, up, Z, k === 'orb' || k === 'big' ? 0 : k === 'mega' ? t * 0.04 : turn, w, l, WHITE3, k === 'mortar' ? -(o.dive || 0) * 0.9 : k === 'bomb' ? 0.35 : 0, k === 'rocket' || k === 'salvo' || k === 'shell' ? t * 0.2 : 0);
    if (k === 'rocket' || k === 'salvo') shotPut(S, 'jet', X - c * l * 0.48, up, Z - s * l * 0.48, a, w * 0.7, (k === 'salvo' ? 7 : 5) + rnd(0, 2), FLAME3);
    if (k === 'mine' || k === 'bomb') shotPut(S, 'lamp', X - (k === 'bomb' ? c * l * 0.3 : 0), up + (k === 'mine' ? 2.6 : 2), Z - (k === 'bomb' ? s * l * 0.3 : 0), 0, 1.8, 1.8, o.blink ? [1, 0.2, 0.1] : [0.3, 0.03, 0.02]);
  }
  /* the Arc's lightning and the great laser (bolts3d.js); a light where a strand holds its target, a flare at the laser's root, and where it meets the boss's */
  const gain = GAIN.bolt[+lvNight]; S.rope.pose(L.arcs, px, pz, Y, L.gf, gain); for (const a of L.arcs) if (a.hit) { const e = a.pts[a.pts.length - 1], q = 0.7 + 0.3 * hz(L.gf >> 1, e[0] | 0); shotPut(S, 'halo', px(e[0]), Y + 1.2, pz(e[1]), 0, (a.sup ? 34 : 24) * q, (a.sup ? 34 : 24) * q, [0.06, 0.18, 0.55]); }
  const B3 = L.beam, len = B3 ? Math.max(1, B3.y0 - B3.y1) : 0; S.ray.pose(B3, B3 && px(B3.x), Y + (B3 ? B3.w * 0.3 : 0), B3 && pz(B3.y0), len, gain);
  if (B3) for (const [z, k] of B3.met ? [[0, 1], [len, 1.2]] : [[0, 1]]) { const X = px(B3.x), Z = pz(B3.y0) - z, w = B3.w * k * (0.9 + 0.2 * hz(B3.gf >> 1, 5)); shotPut(S, 'halo', X, Y + 6, Z, 0, w * 2.6, w * 2.6, [0.06 * B3.f, 0.4 * B3.f, 0.32 * B3.f]); shotPut(S, 'halo', X, Y + 6.5, Z, 0, w * 3.4, w * 0.6, [0.5 * B3.f, 0.85 * B3.f, 0.75 * B3.f]);
    for (let i = 0; i < 6; i++) { const a = (z ? Math.PI / 2 : -Math.PI / 2) + (i - 2.5) * 0.42 + (hz(i, B3.gf >> 1) - 0.5) * 0.3, l = w * (0.5 + 0.7 * hz(i + 7, B3.gf >> 1)); shotPut(S, 'streak', X + Math.cos(a) * l * 0.8, Y + 6, Z + Math.sin(a) * l * 0.8, a, 1.6, l, [0.6, 1, 0.86]); } }
  if (L.hits) hitsPose(S, L.hits, px, pz, Y); if (L.muz) muzzlePose(S, L.muz, px, pz, Y, L.gf);
  /* what is picked up: ITEM_LOW under the shots, so that a bullet over it is seen */
  for (const [k, x, y, t, w] of L.items) {
    const X = px(x), Z = pz(y), low = Y - ITEM_LOW, id = k === 'weapon' ? w : k, up = -Math.PI / 2, tilt = Math.sin(t * 0.07) * 0.16;
    if (HALO3[id]) shotPut(S, 'halo', X, low - 1, Z, up, (k === 'gem' ? 26 : 34) + 3 * Math.sin(t * 0.2), 34 + 3 * Math.sin(t * 0.2), HALO3[id]);
    if (k === 'medal') shotPut(S, k, X, low + 2, Z, Math.PI / 2, 9.2, 9.2, WHITE3, 0, t * Math.PI / 16);
    else if (k === 'gem') shotPut(S, k, X, low + 1, Z, t * 0.06, 11, 11, WHITE3, 0.25);
    else if (k === 'spark') shotPut(S, k, X, low + 3, Z, t * 0.08, 5, 5);
    else shotPut(S, id, X, low, Z, Math.PI / 2, 18, 18, WHITE3, tilt, Math.cos(t * 0.05) * 0.12);
    if (k === 'weapon') { /* (the weapon swings a little, never so far that its outline is lost) */
      if (opt.letters) shotPut(S, 'abc' + w, X, low + 4.4, Z, Math.PI / 2, 14, 14, WHITE3, tilt); else shotPut(S, 'in' + w, X, low + 4.4, Z, up + Math.sin(t * 0.045) * 0.3, 14.5, 14.5, WHITE3, 0, Math.sin(t * 0.09) * 0.25);
      shotPut(S, 'glass', X, low + 1.7, Z, Math.PI / 2, 18, 18);
    }
    if (k === 'nova') { const q = (t / 32) % 1; shotPut(S, 'hoop', X, low + 4.7 - q * q * 3.6, Z, Math.PI / 2, 4 + q * 9, 4 + q * 9, [0.8, 0.7, 1], Math.PI / 2); } /* (a ring runs out over it, as the blast does) */
  }
  /* the bosses' beams. The fire laser: columns one in another, dark red to pale yellow, flames licking off both edges, light racing along it; the lances: thin and cyan. They lie so that a bullet beside them stays on top */
  for (const q of L.beams) {
    if (q.env <= 0.02) continue; const X = px(q.x), Z = pz(q.y), c = Math.cos(q.a), s = Math.sin(q.a), w = q.w, gf = L.gf, at = (d, off = 0) => [X + c * d - s * off, Z + s * d + c * off];
    if (q.k === 'lance') { const v = Math.max(0.3, q.env), Q = Y - 1; shotPut(S, 'glow', X, Q - 1, Z, q.a, 10 * v, q.l, [0.03, 0.22 * v, 0.45 * v]); shotPut(S, 'column', X, Q, Z, q.a, 4 * v, q.l, [0.1 * G, 0.68 * G, G]); shotPut(S, 'column', X, Q + 1.2, Z, q.a, 1.7 * v, q.l, [G, G, G]);
      for (let i = 0; i < 24; i++) { const d = i * 30 + (gf * 6) % 30; if (d > q.l) break; const [a, b] = at(d); shotPut(S, 'hoop', a, Q, b, q.a, 7 * v, 7 * v, [0.35 * G, 0.86 * G, G]); } continue; }
    const F0 = 28, Q = Y - 6;
    shotPut(S, 'glow', X + c * F0, Q - 1, Z + s * F0, q.a, w + 9, Math.max(1, q.l - F0), [0.2 * q.env, 0.05 * q.env, 0.02 * q.env]);
    [[w + 4, 0.44, [0.4, 0.02, 0.01]], [w, 0.5, [1, 0.15, 0.01]], [w * 0.68, 0.76, [1, 0.42, 0.03]], [w * 0.34, 1.6, [1, 0.88, 0.46]]].forEach(([v, h, col], i) => { const C3 = col.map(n => n * G), hh = v * h; shotPut(S, 'flare', X + c * 6, Q + i * 0.5, Z + s * 6, q.a, v, F0 - 6, C3, 0, 0, hh); if (q.l > F0) shotPut(S, 'column', X + c * F0, Q + i * 0.5, Z + s * F0, q.a, v, q.l - F0, C3, 0, 0, hh); });
    for (let k = 0; k < 58; k++) { const d = 14 + k * 12 + (gf * 3) % 12; if (d > q.l) break; const n = Math.sin(k * 2.3 + gf * 0.7) * Math.sin(k * 0.9 - gf * 0.4), sd = k & 1 ? 1 : -1, r = Math.min(1, d / F0) * w / 2, [a, b] = at(d, sd * r); shotPut(S, 'jet', a, Q + 1, b, q.a + Math.PI + sd * 0.45, 7, (8 + Math.abs(n) * 14) * q.env, n > 0.3 ? [1.2, 0.8, 0.2] : [1.1, 0.35, 0.06]); }
    for (let i = 0; i < 24; i++) { const d = F0 + i * 30 + (gf * 6) % 30; if (d > q.l) break; const [a, b] = at(d); shotPut(S, 'hoop', a, Q, b, q.a, w * 0.6, w * 1.6, [G, 0.92 * G, 0.62 * G], 0, 0, w * 0.98); }
    if (q.clash) { const [mx, my, R] = q.clash, x0 = px(mx), z0 = pz(my); shotPut(S, 'halo', x0, Y + 9, z0, 0, R * 5, R * 5, [0.5, 0.36, 0.95]); [[1, 0, [1, 0.62, 0.1]], [0.75, 0.42, [1, 0.88, 0.5]], [0.45, 0.8, [1, 1, 1]]].forEach(([v, h, col]) => shotPut(S, 'lamp', x0, Y + R * h, z0, 0, R * 2 * v, R * 2 * v, col.map(n => n * G)));
      for (let j = 0; j < 4; j++) { let a = 0, b = 0; for (let k = 0; k < 5; k++) { const da = (j < 2 ? -1 : 1) * rnd(5, 9), db = rnd(-6, 6); shotPut(S, 'strand', x0 + a, Y + 3, z0 + b, Math.atan2(db, da), 1.3, Math.hypot(da, db), [0.8 * G, 0.7 * G, G]); a += da; b += db; } } }
  }
  shotSend(S);
}
/* by night the player's fire lights the ground: in the weapon's colour, ahead of the ship, drawn toward what is being hit. It has no lamp of its own (one more would cost every surface in the picture): it borrows one of the
   explosions' four while that is dark, and goes without while all burn */
const gunLit = { now: null, k: 0, x: 0, z: 0, w: 'S', lv: 1, on: false };
function gunLight(p, sc) {
  const G = gunLit, m = lvNight && p && p.fires && p.laser !== 'fire' && !p.dead ? G.now : null; if (m) { G.w = m.w; G.lv = m.lv; G.seen = info.gf; } const live = lvNight && p && !p.dead && p.fires && G.seen !== undefined && info.gf - G.seen < 9 && info.gf >= G.seen;
  G.k = lerp(G.k, live ? 1 : 0, 0.18); G.on = false; if (G.k < 0.02 || !p) return;
  const h = hits3.length && hits3[hits3.length - 1], wy = p.y - sc, tx = h ? lerp(p.x, h.x, 0.7) : p.x, tz = h ? lerp(wy, h.wy, 0.7) : wy - 60; if (G.k < 0.1) { G.x = tx; G.z = tz; } G.x = lerp(G.x, tx, 0.2); G.z = lerp(G.z, tz, 0.2);
  const f = flashes.find(q => q.t >= q.life); if (!f) return; const c = HIT3[G.w][1]; f.l.position.set(X3(G.x), FLY - 4, G.z); f.l.color.setRGB(c[0] * c[0], c[1] * c[1], c[2] * c[2]); f.l.intensity = G.k * (800 + 200 * G.lv) * (G.w === 'L' || G.w === 'A' ? 1.5 : 1) * (0.9 + 0.1 * Math.sin(info.gf * 0.9)); G.on = true;
}
const shotGain = () => { const [c, k] = lvNight ? GAIN.night : GAIN.day; shotMat.color.setScalar(c); shotMat.emissiveIntensity = k; const [d, e] = GAIN.mine[+lvNight]; mineMat.color.setScalar(d); mineMat.emissiveIntensity = e; };
function shotsFrame(sc) { const S = shots3 || (shots3 = shotBuild()); if (S.grp.parent !== scene) scene.add(S.grp); shotGain(); const L = B.shots(); L.hits = []; for (let i = hits3.length - 1; i >= 0; i--) { const h = hits3[i], t = info.gf - h.gf; if (t < 0 || t >= HIT_LIFE) hits3.splice(i, 1); else L.hits.push({ ...h, y: h.wy + sc, t }); } gunLit.now = L.muz; shotsPose(S, L, X3, y => y - sc, FLY + 1); }

/* ================= the boats: the PT boat and the destroyer (models.js) and the submarine (sea3d.js), in 3D
   The guns turn as the game aims them (e.ta, the destroyer's after gun e.tb). On the water: a wake at bow and stern while moving, the
   destroyer's funnel smoking; the submarine dives and surfaces as the game's does (under: only its periscope above the water). White when
   hit; a gun shot off leaves a stub. Sunk (the game's wreck: its sinking hull and oil), the model goes down, an oil slick spreading. */
const boatKit = new KitMap('boat'), boats = new Map();
/* each boat's guns: where the game puts them, from the hull's centre, and which aim each follows */
const BOAT = { pt: [[0, 7, 'ta']], destroyer: [[0, 22, 'ta'], [0, -24, 'tb']], sub: null };
function boatKitFor(key) { /* (built by hand: models.js, the submarine sea3d.js; its size the sprite's) */
  const id = kitId(key); if (boatKit.has(id)) return boatKit.get(id);
  let K = null; const A = B.boatSprites(key);
  if (key === 'sub') K = simple() ? simpleSub() : subKit();
  else if (BOAT[key] && A && A.hull) K = (simple() ? simpleShip : shipKit)({ key, len: A.hull.h, wid: A.hull.w, mounts: BOAT[key].map(([x, z, aim]) => ({ x, z, aim })), dive: 0, funnelTop: key === 'destroyer' ? new THREE.Vector3() : null,
    hit: hitMat() });
  boatKit.set(id, K); return K;
}
/* one boat, built from its kit: { grp (turned to the heading), body (rolls and sinks), guns: [{ t, stub, aim }], parts: [[mesh, its own material]] } */
function boatBuild(K) {
  const grp = new THREE.Group(), body = new THREE.Group(), parts = [], add = (par, g, m) => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; par.add(q); parts.push([q, m]); return q; };
  grp.add(body); add(body, K.hull, K.hullMat); add(body, K.sup, K.supMat);
  if (K.fit) add(body, K.fit, K.grey);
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
  if (!o || o.K !== K) { if (o) playRoot.remove(o.grp); o = Object.assign(o && o.key === e.boat ? o : { lx: e.x, lwy: e.wy, sink: null }, boatBuild(K), { K, key: e.boat }); /* (the models changed in the menu: the same boat, where it was in its dive and its turn) */ playRoot.add(o.grp); boats.set(e.id, o); }
  const s = e.mother ? 2 : 1, ph = info.gf * 0.045 + e.id; o.gf = info.gf;
  const P = e.boat === 'sub' ? subPose(Object.assign({ first: o.ug === undefined && !o.e }, e), o) : null, vis = P ? (P.hide ? -1 : 1 + P.y / K.dive) : 1;
  o.grp.scale.setScalar(s); o.grp.visible = vis >= 0;
  o.grp.position.set(X3(e.x), (P ? P.y * s : 0) + Math.sin(ph) * 0.12, e.wy);
  o.grp.rotation.set(0, Math.PI / 2 - e.bh, 0); const dh = Math.atan2(Math.sin(e.bh - (o.lh === undefined ? e.bh : o.lh)), Math.cos(e.bh - (o.lh === undefined ? e.bh : o.lh))); o.lh = e.bh; if (!opt.paused || dh) o.heel = lerp(o.heel || 0, clamp(dh * (e.boat === 'pt' ? 12 : 20), -0.26, 0.26), 0.12); /* (it heels in a turn) */
  o.body.rotation.set(Math.sin(ph * 0.7) * 0.012 + (P ? P.pitch : 0), 0, Math.sin(ph) * 0.025 - (o.heel || 0));
  if (P) for (const q of o.unders) q.visible = P.y < -0.2 || P.pitch !== 0;
  if (o.scope) o.scope.position.y = 4.9 * clamp(1 - vis * 1.6, 0, 1);
  if (P && !(northOn() && curLevel === 1)) P.D = P.R = -1; if (P && o.fxGf !== info.gf) { o.fxGf = info.gf; subWater(e, o, P, K.len * s, K.wid * s, s); }
  for (const g of o.guns) { g.t.rotation.y = e.bh - (g.aim === 'tb' ? e.tb : e.ta); g.t.visible = !e.turDead; g.stub.visible = !!e.turDead; }
  boatHot(o, K, e.hit > 0);
  o.e = e;
  /* on the water: the wake at bow and stern while it moves (the submarine's only where it breaks the surface), the funnel's smoke */
  const mv = Math.hypot(e.x - o.lx, e.wy - o.lwy) > 0.01 || e.boat === 'sub'; o.lx = e.x; o.lwy = e.wy; o.wet = vis > 0.2;
  if (mv && info.gf % 3 === 0 && vis > 0.2 && !northAt(e.x, e.wy)) { const c = Math.cos(e.bh), sn = Math.sin(e.bh), L = K.len * s / 2;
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
function boatSink(id) { const o = boats.get(id); if (!o || o.sink) return; boatHot(o, o.K, false); wreck3.add(o, o.K, info.gf); }
function boatsSweep(seen) {
  for (const [id, o] of boats) {
    if (seen.has(id)) continue;
    if (!o.sink || wreck3.step(o, o.K, info.gf)) { playRoot.remove(o.grp); boats.delete(id); }
  }
  wreck3.debris(info.gf); underTime(info.gf, lvNight);
}

/* ================= the ground defences: the flak guns, the bunker, the AA fort, the armoured cupola, the SAM site, the searchlight, the
   radar, the artillery piece and the pop-up turret: models of their own (models-ground.js), in 3D
   A gun turns as the game aims it (e.ga; the fort's four e.gas), its barrels raised (K.D.elev), recoils (e.rc), and leaves a stub when shot
   off. The radar's antenna turns (e.rot); the searchlight's lamp turns to its beam (e.ba), a cone of light at night; the SAM's rack shows
   the missile gone that it has just fired (e.empty); the pop-up turret rises out of its hatch as its doors slide open (e.st). White when hit. */
const defKit = new KitMap('def'), defs = new Map();
function defKitFor(key) { const id = kitId(key); if (!defKit.has(id)) defKit.set(id, key === 'casemate' ? casemateKit() : key === 'store' ? storeKit() : !DEF_KEYS.includes(key) ? null : simple() ? simpleDef[key]() : defModel(key)); return defKit.get(id); }
const lensMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.55, 1.3) }), lensOff = new THREE.MeshStandardMaterial({ color: 0xb8c4cc, roughness: 0.15, metalness: 0.6 });
const beamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.26, 0.26, 0.21), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true, fog: false });
/* the beam: a cone, its tip at the origin, opening along +Z (one unit long, one wide at the end) */
const beamGeo = (() => { const g = new THREE.ConeGeometry(1, 1, 24, 8, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2), p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = Math.pow(1 - p.getZ(i), 1.6); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k; } /* (bright at the lamp, fading to nothing at the beam's reach: added onto the night, black adds nothing) */
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; })();
/* one defence, built from its kit: { grp, guns: [{ t (turns), p (raised), stub }], parts: [[mesh, its own material]], ... } */
function defBuild(K) {
  const grp = new THREE.Group(), parts = [], o = { grp, guns: [], parts }, add = (par, g, m = K.mat) => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; par.add(q); parts.push([q, m]); return q; };
  const D = K.D; add(grp, K.base);
  if (K.gun) for (const [gx, gz] of D.guns) {
    const t = new THREE.Group(), p = new THREE.Group(); t.position.set(gx, D.gy, gz); grp.add(t); add(t, K.gun);
    p.position.set(0, K.by, K.bz0); p.rotation.x = -D.elev; t.add(p); const full = add(p, K.barrels); if (K.empty) { o.full = full; o.empty = add(p, K.empty); o.empty.visible = false; }
    const stub = new THREE.Mesh(stubGeo, stubMat); stub.scale.setScalar(D.big ? 1.6 : 0.9); stub.position.set(gx, D.gy + 0.3, gz); stub.visible = false; grp.add(stub);
    o.guns.push({ t, p, stub });
  }
  if (K.ant) { add(grp, K.mast); const a = new THREE.Group(); a.position.y = D.bh + 4; grp.add(a); add(a, K.ant); o.ant = a; }
  if (K.lamp) { const l = new THREE.Group(); l.position.y = D.bh + 3.4; grp.add(l); add(l, K.lamp); o.lens = new THREE.Mesh(K.lens, lensOff); l.add(o.lens); o.lamp = l;
    o.beam = new THREE.Mesh(beamGeo, beamMat); o.beam.renderOrder = 6; o.beam.visible = false; o.beam.position.z = 1.9; l.add(o.beam); }
  if (K.pop) { o.doors = [-1, 1].map(sd => { const d = add(grp, K.door); d.rotation.y = sd > 0 ? Math.PI : 0; d.position.set(sd * 3.2, 0.6, 0); d.userData.sd = sd; return d; });
    const t = new THREE.Group(); grp.add(t); add(t, K.pop); const p = new THREE.Group(); p.position.set(0, ...K.popAt); t.add(p); add(p, K.popGun); o.pop = t; o.popGun = p; }
  return o;
}
function defHot(o, K, hot) { for (const [q, m] of o.parts) q.material = hot ? K.hit : m; }
function defFrame(e) {
  const K = defKitFor(e.def); if (!K) return false;
  let o = defs.get(e.id);
  if (!o || o.K !== K) { if (o) playRoot.remove(o.grp); o = Object.assign(defBuild(K), { K, key: e.def }); playRoot.add(o.grp); defs.set(e.id, o); }
  const D = K.D, r = (K.bw || 16) * 0.38, g = (dx, dy) => Math.max(hAt(e.x + dx, e.wy + dy), 0.3);
  const cs = castleSpot(e); if (cs) { o.grp.position.set(X3(e.x), hAt(e.x, e.wy + cs[0]) - 0.2, e.wy + cs[0]); o.grp.scale.setScalar(cs[1]); }
  else if (castle3 && castleAt(e.x, e.wy) !== null) o.grp.position.set(X3(e.x), hAt(e.x, e.wy) - 0.2, e.wy);
  else o.grp.position.set(X3(e.x), (g(0, 0) * 2 + g(r, r) + g(-r, r) + g(r, -r) + g(-r, -r)) / 6 - 0.2, e.wy);
  if (canyon) { const h = roofGun(e.x, e.wy); if (h) o.grp.position.y = h; }
  /* the guns: turned to the game's aim (a south-pointing model turned by PI/2 - a), back by the recoil */
  o.guns.forEach((q, i) => {
    const a = e.def === 'aatower' && e.gas ? (e.gas[i] === undefined ? Math.PI / 2 : e.gas[i]) : e.ga, rc = Array.isArray(e.rc) ? e.rc[i] || 0 : e.rc || 0;
    q.t.rotation.y = Math.PI / 2 - a; q.t.visible = !e.turDead; q.stub.visible = e.turDead;
    const back = rc * (e.def === 'fortgun' ? 0.4 : 0.35), [x0, z0] = D.guns[i];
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

/* ================= the road vehicles: the truck, the fuel truck, the armoured car, the staff car, the motorcycle and sidecar: models of
   their own (models-ground.js), in 3D. They follow e.hd and the ground's slope, bounce a little on their wheels when moving, and go white
   when hit. Sizes in the game's art pixels, as everything else. */
const rvKit = new KitMap('rv'), rvs = new Map(), RVS = { truck: truckKit, ftruck: ftruckKit, acar: acarKit, staff: staffKit, moto: motoKit };
function rvKitFor(key) { const id = kitId(key), R = simple() ? simpleRv : RVS; if (!rvKit.has(id)) rvKit.set(id, R[key] ? R[key]() : null); return rvKit.get(id); }
function rvBuild(K) {
  const grp = new THREE.Group(), tilt = new THREE.Group(), bodyG = new THREE.Group(), parts = [], add = (par, g, m, y = 0) => { const q = new THREE.Mesh(g, m); q.position.y = y; q.castShadow = q.receiveShadow = true; par.add(q); parts.push([q, m]); return q; };
  grp.add(tilt); tilt.add(bodyG); bodyG.position.y = K.lift;
  add(bodyG, K.body, K.bodyMat);
  add(tilt, K.tyres, K.tyreMat);
  return { grp, tilt, bodyG, parts };
}
function rvHot(o, K, hot) { for (const [q, m] of o.parts) q.material = hot ? K.hit : m; }
function rvFrame(e) {
  const K = rvKitFor(e.rv); if (!K) return false;
  let o = rvs.get(e.id);
  if (!o || o.K !== K) { if (o) playRoot.remove(o.grp); o = Object.assign(rvBuild(K), { K, key: e.rv }); playRoot.add(o.grp); rvs.set(e.id, o); }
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
let ship = null, reborn = null, shipBank = 0, lastPX = null, lastPY = null, shipSpeed = 0, shipHeat = 0;
const clouds = [];
function explodeAt(x, wy, alt, size, ground) {
  const X = X3(x), big = size >= 16, n = Math.round(clamp(size * 1.6, 6, 70)), k = clamp(size / 14, 0.5, 1.6);
  for (let i = 0; i < n; i++) { const a = rnd(0, TAU), b = rnd(-1, 1), s = rnd(0.25, big ? 2.4 : 1.4) * k, o = rnd(0.5, 2.5); /* (o: already apart when they start; all in one point, their light would add up to a white disc) */ fire.add({ x: X + Math.cos(a) * s * o, y: alt, z: wy + Math.sin(a) * s * o, vx: Math.cos(a) * s, vy: Math.abs(b) * s * 0.8 + 0.2, vz: Math.sin(a) * s, life: rnd(16, big ? 48 : 30), s0: rnd(4, big ? 13 : 8), s1: rnd(8, big ? 24 : 14), c: fireCol, drag: 0.92, air: !ground }); }
  for (let i = 0; i < n / 3; i++) { const a = rnd(0, TAU), s = rnd(1.5, big ? 4.5 : 3); fire.add({ x: X, y: alt, z: wy, vx: Math.cos(a) * s, vy: rnd(0.5, 2.5), vz: Math.sin(a) * s, life: rnd(12, 28), s0: 1.5, s1: 0.4, c: sparkCol, drag: 0.95, rise: -0.08, air: !ground }); }
  for (let i = 0; i < 4; i++) fire.add({ x: X + rnd(-2, 2) * k, y: alt, z: wy + rnd(-2, 2) * k, vx: rnd(-0.3, 0.3) * k, vy: 0.2, vz: rnd(-0.3, 0.3) * k, life: rnd(12, big ? 30 : 18), s0: 14 * k, s1: 30 * k, c: ballCol, drag: 0.94, air: !ground }); /* (the fireball's soft body, behind the flames) */
  const sc = smokeCol(lvNight);
  for (let i = 0; i < n / 3; i++) { const a = rnd(0, TAU), s = rnd(0.1, big ? 1 : 0.5); smoke.add({ x: X, y: alt + 2, z: wy, vx: Math.cos(a) * s, vy: rnd(0.1, 0.5), vz: Math.sin(a) * s, life: rnd(50, big ? 120 : 80), s0: rnd(5, 9), s1: rnd(16, big ? 38 : 24), c: sc, drag: 0.97, rise: 0.004, air: !ground }); }
  if (size >= 8) flash(x, wy, alt, big ? 3600 : 1600, big ? 26 : 14);
}
/* the Nova as the game draws it (renderMain): four rings one behind the other race out from the ship's middle, violet and pale by turns, 6 pixels a frame, the next 22 behind; a pale flash over the
   whole screen, a shake, and every bullet it wipes out bursts into a violet spark. Here the rings glow, and light the air behind them. They stay where on the screen the ship was, as the game's do */
const novaMat = new THREE.ShaderMaterial({ uniforms: { uK: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 vP; uniform float uK;
void main(){ float d = length(vP), al = min(1., (64. - uK)/30.), a = 0.; vec3 c = vec3(0.), V = vec3(.497, .371, 1.), P = vec3(.807, .716, 1.);
  for (int i = 0; i < 4; i++) { float n = float(i), r = uK*6. - n*22.; if (r <= 0.) continue; float w = 2. - n*.3, e = abs(d - r), k = smoothstep(w + .8, w - .8, e); vec3 q = mod(n, 2.) > .5 ? P : V;
    bool pale = mod(n, 2.) > .5; c = mix(c, q*(pale ? 1.1 : 1.6), k); a = max(a, k); c += q*exp(-e/6.)*(pale ? .16 : .3)*(1. - k); }
  float b = uK*6. - d; if (b > 0.) c += V*exp(-b/45.)*.14;
  gl_FragColor = vec4(c, a)*al; }` });
const novaMesh = new THREE.Mesh(new THREE.PlaneGeometry(800, 800).rotateX(-Math.PI / 2), novaMat); novaMesh.renderOrder = 10; novaMesh.visible = false; scene.add(novaMesh);
const blinkMat = new THREE.ShaderMaterial({ uniforms: { uA: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform float uA; void main(){ gl_FragColor = vec4(.87, .84, 1., uA); }' });
const blinkMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blinkMat); blinkMesh.renderOrder = 20; blinkMesh.frustumCulled = false; blinkMesh.visible = false; scene.add(blinkMesh);
const novaSpark = f => [1.5, 1.1, 3, 1 - f];
function nova(x, wy, shots) {
  flash(x, wy, FLY, 7000, 34, 0xb48cff);
  for (const [bx, bw] of shots.slice(0, 200)) for (let i = 0; i < 3; i++) fire.add({ x: X3(bx), y: FLY, z: bw, vx: i ? rnd(-0.5, 0.5) : 0, vy: 0.1, vz: i ? rnd(-0.6, 0.3) : -0.4, life: rnd(14, 24), s0: i ? 3 : 8, s1: 1, c: novaSpark, drag: 0.94, air: true });
}
function novaFrame() {
  const n = info.nova; novaMesh.visible = !!n; blinkMesh.visible = !!n && n.k < 8; if (!n) return;
  novaMat.uniforms.uK.value = n.k; novaMesh.position.set(X3(n.x), FLY, n.y - info.scroll); blinkMat.uniforms.uA.value = (8 - n.k) / 14;
  if (n.shake > 0.5) { camera.position.x += rnd(-0.5, 0.5) * n.shake; camera.position.z += rnd(-0.5, 0.5) * n.shake; camera.updateMatrixWorld(); }
}

/* ================= a level: the look, then the game's own start */
const DAY = { sun: 0xfff0d8, power: 2.4, sky: 0xc8dcff, ground: 0x4a3a2a, amb: 1.1 };
function setLook(night) {
  lvNight = night; moon.value = night ? 1 : 0;
  bloom.threshold = !night && B && B.snowy() ? BLOOM.snow : BLOOM.at; /* (snow in the sun is brighter than white: it must not glow, or half the picture drowns in haze) */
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
  if (ownSea() && opt.water === 'north' && !SHOWROOM) {
    sea.on = makeSea(night, shoreField, curLevel); water = sea.on.mesh; scene.add(water); for (const c of chunks.values()) seaBed(c); return;
  }
  for (const c of chunks.values()) seaBed(c);
  water = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2),
    new THREE.MeshPhysicalMaterial({ color: night ? 0x0a1830 : 0x1d5a86, transparent: true, opacity: night ? 0.45 : 0.32, roughness: 0.22, metalness: 0, specularIntensity: 0.35, normalMap: waterNormals, normalScale: new THREE.Vector2(0.25, 0.25), envMapIntensity: night ? 0.3 : 0.55, depthWrite: false }));
  water.receiveShadow = true; water.renderOrder = 2; scene.add(water);
}
function startLevel(n) {
  if (waiting) titleOff(); if (score) score.stop(0.4); if (titleNext) B.holdSong(true); opt.level = n; opt.paused = false; menu.close(true); hud.reset();
  loadEl.style.display = 'flex'; loadText.textContent = 'BUILDING LEVEL ' + n;
  /* a frame for the message first: building a level's ground holds the page for a moment */
  setTimeout(() => requestAnimationFrame(() => setTimeout(() => { B.god = opt.god; if (canyon) B.reshape = (S, P, K) => opt.land === 'valley' ? S.level === 1 ? shapeCoast(S, P, K) : S.level === 3 ? shapeNight(S, P, K) : S.forest3 ? shapeForest(S, P, K) : S.level === 5 ? shapeWinter(S, P, K) : shapePlace(S, P, K) : reshape(S, P, K, opt.land === 'journey'); B.land3 = opt.land === 'valley'; B.mainland = coastSegs; B.woodland = forestSegs; B.winterland = winterSegs; B.gorgeShape = gorgeShape; B.night = { segs: nightSegs, params: nightParams }; if (opt.daily) { n = B.daily(opt.daily, opt.kit); opt.level = n; opt.daily = null; } else B.start(n, opt.loop); if (opt.at) { B.jump(opt.at); opt.at = 0; } onLevel(); keepChunks(99);
    /* (the game's sprites first: a model is made from them, once) */
    const t0 = performance.now(), go = () => { if (opt.level !== n) return; const ok = B.artReady(); if (!ok && performance.now() - t0 < 5000) { setTimeout(go, 20); return; } if (ok) warmUp(); loadEl.style.display = 'none'; askStart(); }; go(); }, 0)), 30);
}
/* Behind the loading screen: every enemy's model built and drawn once, with every material it can wear, so that in play none has to be built, sent to
   the graphics chip or have its shader made the moment it first appears (each a visible hitch, the shaders above all in Safari) */
const WARM = [
  [planeKitFor, K => { const g = new THREE.Group(); g.add(new THREE.Mesh(K.geo, K.mat)); if (K.pg) g.add(new THREE.Mesh(K.pg, propMat)); return g; }, ['fighter', 'fighterL', 'pfeil', 'pfeilL', 'heavy', 'bomber', 'sower']],
  [tankKitFor, K => tankBuild(K).grp, ['tank', 'htank', 'drillG', 'drillS', 'buechseD', 'buechseN']], [trainKitFor, K => trainBuild(K).grp, ['loco', 'locoD', 'boxcar', 'ammocar', 'flatcar', 'tankcar']],
  [boatKitFor, K => boatBuild(K).grp, Object.keys(BOAT)], [defKitFor, K => defBuild(K).grp, DEF_KEYS], [rvKitFor, K => rvBuild(K).grp, Object.keys(RVS)], [smallKitFor, K => smallBuild(K).grp, Object.keys(SMALL)], [() => 1, () => talonBuild().grp, ['talon']], [() => 1, () => { const T = troopBuild(); troopPut(T, { x: 0, y: 0, z: 0 }); troopPut(T, { x: 0, y: 0, z: 0, mg: true }); troopSend(T); return T.grp; }, ['troop']]];
const puffMat = new THREE.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, fog: false }); /* (kept: a shader goes with the last material that uses it) */
function allyKit() { if (!ally3) { ally3 = troopBuild('allied'); tracer3 = new THREE.InstancedMesh(tracerGeo(), new THREE.MeshBasicMaterial({ vertexColors: true }), 24); tracer3.frustumCulled = false; tracer3.count = 0; } return tracer3; }
function warmUp() {
  B.warmArt(); chase.warm(); for (const k of ['bush', 'hay', 'net']) coverGeo(k); wakes.warm(renderer);
  const g = new THREE.Group(), mats = new Set([...Object.values(M), ...stackMats, cardMat, bossHit, trainHit, propMat, scorchMat, oilMat, stubMat, gunMat, lensMat, lensOff, burntMat, lampMat, novaMat, blinkMat, ...wreckMats, pedMat]);
  for (const [kit, build, keys] of WARM) for (const k of keys) { const K = kit(k); if (!K) continue; g.add(build(K)); for (const v of Object.values(K)) if (v && v.isMaterial) mats.add(v); }
  const one = new THREE.PlaneGeometry(1, 1); one.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(12).fill(1), 3));
  for (const m of mats) { const q = new THREE.Mesh(one, m); q.castShadow = q.receiveShadow = true; if (m === cardMat) q.customDepthMaterial = cardDepth; g.add(q); }
  /* (all shadows share one material, whose shader is chosen anew where trees and other things follow each other, by whether that next thing has a texture: so each of these orders once) */
  if (canyon && canyon.land) g.add(...canyon.warm(M.canyon).map(m => { const q = new THREE.Mesh(one, m); q.castShadow = !m.transparent; q.receiveShadow = true; return q; }));
  const trees = [gunMat, stackMats[0], null].map(next => {
    const w = new THREE.InstancedMesh(one, M.tree, 1); w.setMatrixAt(0, new THREE.Matrix4()); w.setColorAt(0, new THREE.Color(1, 1, 1)); w.castShadow = w.receiveShadow = true; g.add(w);
    if (next) { const q = new THREE.Mesh(one, next); q.castShadow = true; g.add(q); } return w; });
  /* stand-ins for what the convoys, their tracks and the Landing will show (instanced where they are) */
  for (const o of [...tracks.warm(), ...convoy3.warm(), allyKit(), remains.mesh, wreck3.mesh, ...(curLevel === 1 && canyon && canyon.land && canyon.land.coast ? [...landing.warm(), ...broadside.warm(), ...lev3.warm(), finale.sky] : []), ...(curLevel === 3 && nightLand() ? night3.warm() : []), ...(curLevel === 5 && canyon && canyon.land && canyon.land.winter ? [...gorge3.warm(), ...snow3.warm()] : [])]) {
    const q = o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, o.material, 1) : new THREE.Mesh(o.geometry, o.material); if (o.isInstancedMesh) { q.setMatrixAt(0, new THREE.Matrix4()); if (o.instanceColor || o === wreck3.mesh) q.setColorAt(0, new THREE.Color(1, 1, 1)); trees.push(q); } q.castShadow = o.castShadow; q.receiveShadow = o.receiveShadow; g.add(q); }
  if (curLevel === 1) { const e = B.ship(), o = leviathan(e); leviathanGuns(o, e); playRoot.remove(o.grp); g.add(o.grp, new THREE.Mesh(one, bossHit)); for (const k of ['ally', 'allyD']) { const K = tankKitFor(k); if (K) g.add(tankBuild(K).grp); } }
  if (curLevel === 2) { g.add(...colFilm.warm(), ...[finale.sky, ...lev3.warm()].map(o => new THREE.Mesh(o.geometry, o.material))); const o = colossus(B.fortress()); playRoot.remove(o.grp); mats.add(fortBurnt); g.add(o.grp, new THREE.Mesh(one, o.K.mats.hit), new THREE.Mesh(one, fortBurnt)); } /* (its skin takes a moment to paint: not in the middle of the fight) */
  if (curLevel === 3) { const o = hammer(B.hammer()); playRoot.remove(o.grp); g.add(o.grp, new THREE.Mesh(one, o.K.mats.hit), new THREE.Mesh(one, fortBurnt), new THREE.Mesh(one, lensRed)); spotPut(0, new THREE.Vector3(X3(info.cam + 112), 20, -info.scroll + 100), X3(info.cam + 112), -info.scroll + 200, 22, false); for (const q of [spots[0].cone, spots[0].pool]) g.add(new THREE.Mesh(q.geometry, q.material)); } /* (stand-ins: the beams themselves are put out again before the picture is drawn) */
  if (curLevel === 5) { const e = B.wolf(), o = wolf(e); wolfFrame(o, e); playRoot.remove(o.grp); o.grp.position.set(0, 0, 0); g.add(o.grp, new THREE.Mesh(one, o.trains[0].K.mats.hit), new THREE.Mesh(one, fortBurnt)); }
  if (city.on) { for (const o of city.warm()) { const q = new THREE.Mesh(o.geometry, o.material); q.customDepthMaterial = o.customDepthMaterial; q.castShadow = o.castShadow; q.receiveShadow = o.receiveShadow; g.add(q); } g.add(...goliath.warm()); } else if (curLevel === 6) { const o = sky(B.sky()); playRoot.remove(o.grp); g.add(o.grp, new THREE.Mesh(one, o.K.mats.hit), new THREE.Mesh(one, fortBurnt)); }
  const kept = []; if (curLevel === 4 && canyon && canyon.land && canyon.land.forest) { const T = tower.build(); for (const o of [T.root, T.raven.rv, tower.dome]) { o.traverse(q => kept.push([q, q.visible, q.frustumCulled])); g.add(o); } g.add(...woods.warm()); } /* (the tower takes a moment to build: not at the end of the courtyard) */
  if (curLevel === 4) { const e = B.castle(), o = castle(e); castleGuns(o, e); playRoot.remove(o.grp, o.keep, o.crows); if (o.town) { g.add(...fortress.warm(o.M2)); o.keep.visible = false; } for (const k of o.town ? ['gate', 'foundry', 'airfield'] : ['gate', 'rbarracks', 'barracks', 'chapel', 'armoury', 'rarmoury']) { const K = yardKits[k] || (yardKits[k] = yardKit(k)), q = new THREE.Group(); solid3(K, o.M2, q); g.add(q); } o.crows.count = 1; o.keep.position.set(0, 0, 0); g.add(o.grp, o.keep, o.crows, new THREE.Mesh(one, o.M2.hitS), new THREE.Mesh(one, o.M2.hitI), new THREE.Mesh(one, fortBurnt)); }
  { const o = swingBuild(clamp(curLevel - 1, 0, 5)); playRoot.remove(o.grp); g.add(o.grp, new THREE.Mesh(one, o.K.mats.hit), new THREE.Mesh(one, fortBurnt)); }
  if (B.loops()) { const o = [mothBuild(), ravenBuild()]; for (const q of o) { playRoot.remove(q.grp); g.add(q.grp); } for (const m of [o[0].hot, o[1].hot, mothBurnt, fortBurnt]) g.add(new THREE.Mesh(one, m)); }
  else if (curLevel > 3) { const o = ravenBuild(); playRoot.remove(o.grp); g.add(o.grp, new THREE.Mesh(one, o.hot), new THREE.Mesh(one, fortBurnt)); }
  g.add(new THREE.Sprite(puffMat));
  { const S = shotBuild(); for (const k of Object.keys(S.parts)) shotPut(S, k, 0, 0, 0, 0, 1, 1); shotSend(S); g.add(S.grp); }
  g.traverse(o => { o.visible = true; o.frustumCulled = false; }); g.position.set(X3(info.cam + 112), 5, -info.scroll + view.H * 0.45);
  warming = true; playRoot.add(g); draw(); draw(); warming = false; /* (twice: the first frame's shadows are drawn before the lights are counted, with other shaders) */ playRoot.remove(g); for (const [q, v, f] of kept) { q.visible = v; q.frustumCulled = f; } if (kept.length) tower.reset(); one.dispose(); for (const w of trees) w.dispose();
}
/* the other models of the small things, chosen in the menu: built and drawn once at that moment (the game stands still), so that none has to be in play; what is about takes its new model at the next frame (its kit is another) */
function setModels(m) {
  opt.models = m; keep('models', m); if (!B || !info) return;
  const g = new THREE.Group(); for (const [kit, build, keys] of WARM) if ([tankKitFor, boatKitFor, defKitFor, rvKitFor].includes(kit)) for (const k of keys) { const K = kit(k); if (K) g.add(build(K)); }
  for (const k of curLevel === 1 || curLevel === 2 ? ['ally', 'allyD'] : []) g.add(tankBuild(tankKitFor(k)).grp);
  g.traverse(o => { o.visible = true; o.frustumCulled = false; }); g.position.set(X3(info.cam + 112), 5, -info.scroll + view.H * 0.45); playRoot.add(g); draw(); playRoot.remove(g); draw();
}
const NIGHT_SKY = 0x0b1526, nightLand = () => !!(canyon && canyon.land && canyon.land.night);
function onLevel() {
  hits3.length = 0; info = B.info(); curLevel = info.level; lastScroll = info.scroll; opt.level = curLevel || opt.level;
  if (!KH) { KK = B.K(); KH = kindHeights(KK); }
  sea.wind = 0; sea.rings.length = 0; auto.t = auto.n = auto.slow = auto.good = 0; auto.up = false; auto.wait = 2.5; /* (a level's first moments are slow on any device: they do not count) */
  setLook(info.night); view.H = info.H; lean = 0; tilt = TILT; camera.fov = FOV; camera.updateProjectionMatrix(); solveRig(); resetGround(); if (canyon) canyon.start(B.plan()); shoreField.clear(curLevel === 1 ? 64 : 0); if (curLevel !== 1) makeWater(info.night); /* (now that the land is known) */ if (nightLand()) { scene.background.set(NIGHT_SKY); scene.fog.color.set(NIGHT_SKY); } if (curLevel === 1 || (canyon && canyon.land)) land.reset(); chase.reset(); landing.reset(); broadside.reset(); lev3.reset(); tower.reset(); woods.reset(); fortress.reset(); gorge3.reset(); snow3.reset(); fogWas = iceWas = null; tracks.reset(); convoy3.reset(); wreck3.clear();
  goliath.reset(); city.start(); water.visible = !city.on; if (city.on) scene.fog.color.set(0xcdb898);
  rs = 1989 + curLevel * 77;
}
function readEvents() {
  const ev = B.events; if (!ev.length) return;
  let budget = 14;
  for (const e of ev) {
    if (e.k === 'hit') { if (hits3.some(h => h.w === e.w && !h.r === !e.r && info.gf - h.gf < (e.r ? 5 : 2) && Math.hypot(h.x - e.x, h.wy - e.wy) < (e.r ? 14 : 5))) continue; /* (several at one place at once are one) */ if (hits3.length >= HITS) hits3.shift(); hits3.push({ w: e.w, x: e.x, wy: e.wy, lv: e.lv, a: e.a, r: e.r, gf: info.gf, seed: hits3.length + info.gf % 97 }); }
    else if (e.k === 'boom') { if (budget-- <= 0) continue; const g = e.layer === 'g'; explodeAt(e.x, e.wy, g ? Math.max(0.5, hAt(e.x, e.wy)) + 3 : FLY, e.size, g); }
    else if (e.k === 'dmg') groundDamage(e.x, e.wy, e.r, e.bare);
    else if (e.k === 'raze' || e.k === 'hurt') razed(e);
    else if (e.k === 'wreck') wreckOf(e);
    else if (e.k === 'clang') { for (let i = 0; i < 4; i++) fire.add({ x: X3(e.x), y: FLY - 4, z: e.y - info.scroll, vx: rnd(-0.9, 0.9), vy: rnd(0.2, 0.8), vz: rnd(0, 0.9), life: rnd(6, 12), s0: rnd(1.5, 3), s1: 0.6, c: goldCol, drag: 0.92 }); }
    else if (e.k === 'chip') { const y = Math.max(0.6, hAt(e.x, e.wy)) + siteHeight(e.it) * 0.6; fire.add({ x: X3(e.x), y, z: e.wy, vx: rnd(-0.3, 0.3), vy: rnd(0.2, 0.6), vz: rnd(-0.3, 0.3), life: rnd(5, 9), s0: rnd(3, 5), s1: 1, c: fireCol, drag: 0.9 }); smoke.add({ x: X3(e.x), y, z: e.wy, vx: rnd(-0.3, 0.3), vy: rnd(0.2, 0.5), vz: rnd(-0.2, 0.2), life: rnd(18, 34), s0: 2, s1: rnd(5, 9), c: villageDust, drag: 0.94 }); }
    else if (e.k === 'shell' || e.k === 'gun' || e.k === 'breach') chase.event(e);
    else if (e.k === 'Iblow') lev3.event(e);
    else if (e.k[0] === 'L') landing.event(e);
    else if (e.k[0] === 'Q') broadside.event(e);
    else if (e.k[0] === 'N') night3.event(e);
    else if (e.k === 'Crpg') convoy3.event(e);
    else if (e.k === 'nova') nova(e.x, e.wy, e.shots);
    else if (e.k === 'splash') splashAt(e.x, e.wy, e.size);
    else if (e.k === 'sink') boatSink(e.id);
  }
  ev.length = 0;
}

/* ================= input: into the game's own keys */
const KEYMAP = { ArrowLeft: 'arrowleft', ArrowRight: 'arrowright', ArrowUp: 'arrowup', ArrowDown: 'arrowdown', KeyA: 'arrowleft', KeyD: 'arrowright', KeyW: 'arrowup', KeyS: 'arrowdown' };
/* the sound: a browser lets it start only from a tap or a key, and not from every kind (on an iPhone not as the finger goes down, only as it lifts; nowhere from Esc), and a phone may stop it later
   (a call, another app). So every one of them asks for it, as in the 2D game; once it runs that costs nothing */
function wakeSound() { if (SHOWROOM || !opt.sound || !B) return; try { B.sound(true); } catch (e) { console.warn('3D demo: no sound:', e); } }
for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(ev, wakeSound, { capture: true, passive: true });
/* ================= the title screen (title3d.js, #title in ui.css): when the page opens, and again after GAME OVER and THE END. The level is ready behind it; START flies it.
   START is also the real tap an iPhone wants before a page may make a sound: a finger that steers does not count as one, so without it a player who only steered had no sound until the first Nova.
   Not with ?sound=0 (the tests go straight into the level), unless ?title=1 */
const TITLED = !SHOWROOM && (qs.get('title') === '1' || (opt.sound && qs.get('title') !== '0'));
let waiting = false, titleNext = TITLED, title3 = null, tune3 = null;
const titleEl = Object.assign(document.createElement('div'), { id: 'title', hidden: true });
titleEl.innerHTML = '<h1>FEUERVOGEL 3D</h1><p id="tapHint">' + (matchMedia('(pointer: coarse)').matches ? 'Tap for music' : 'Click for music') + '</p><button type="button" id="startBtn">Start</button><button type="button" id="levelBtn"></button><p id="credit"></p>'; stage.append(titleEl);
const startBtn = titleEl.querySelector('#startBtn'), levelBtn = titleEl.querySelector('#levelBtn');
const titleSize = () => { if (title3) { const r = stage.getBoundingClientRect(); title3.resize(Math.max(1, r.width), Math.max(1, r.height), hud.top); } };
function askStart() {
  if (!titleNext) return; titleNext = false; waiting = true; letGo();
  if (!title3) title3 = createTitle({ ship: playerModel(), art: B.logo(), cloudTex, calm: matchMedia('(prefers-reduced-motion: reduce)').matches });
  title3.scene.environment = scene.environment; worldPass.scene = title3.scene; worldPass.camera = title3.camera; titleSize();
  levelBtn.textContent = 'Level ' + opt.level; levelBtn.setAttribute('aria-label', 'Level ' + opt.level + ': choose another'); titleEl.querySelector('#credit').textContent = '© 1989 MANDELFORCE · ' + B.logo().version;
  titleEl.hidden = false; stage.classList.add('titled'); startBtn.focus({ preventScroll: true });
}
/* its music plays as soon as the browser allows a sound: after GAME OVER at once, on a page just opened from the first tap anywhere (until then a line says so) */
function titleSound() { const a = B.sounds() && B.audio(), v = a ? a.volume : 0; titleEl.querySelector('#tapHint').classList.toggle('on', !a && !!opt.sound && B.audioOn('musicOn')); if (!a) return; if (!tune3) tune3 = createTitleMusic(a.ctx, B.tune()); if (!tune3.on) tune3.start(a.out, v); else tune3.volume(v); }
function titleOff() { if (tune3) tune3.stop(); B.holdSong(false); waiting = false; titleEl.hidden = true; stage.classList.remove('titled'); worldPass.scene = scene; worldPass.camera = camera; if (titleEl.contains(document.activeElement)) document.activeElement.blur(); }
/* each level's score follows what happens in it (B.cue). Paused, it falls silent */
let score = null, scoreOf = '';
function scoreFrame(held) {
  const c = !waiting && B.sounds() && B.cue(), a = c && B.audio(), v = a ? a.volume * 0.7 : 0; if (!a) { if (score && score.on) score.stop(1.2); return; }
  if (c.score !== scoreOf) { if (score && score.on) score.stop(0.6); const L = LEVELS[c.score]; scoreOf = c.score; score = L ? createLevelScore(a.ctx, c.score, Object.fromEntries([L.song, L.boss, L.finale].map(k => [k, B.tune(k)]))) : createStageMusic(a.ctx, B.tune('stage'), B.tune('boss')); } if (!score.on) score.start(a.out, v); else score.volume(v); /* (0.7: so that the shots and bursts are heard through it, as through the game's own songs) */ score.cue(c.part, c.no); score.hold(held);
}
function begin() { if (!waiting) return; titleOff(); wakeSound(); B.playHeld(); last = performance.now(); uiDirty = true; }
/* (a level chosen here starts at once: that was the tap) */
const titleMove = () => (document.activeElement === startBtn ? levelBtn : startBtn).focus(), titlePress = () => (document.activeElement === levelBtn ? levelBtn : startBtn).click();
startBtn.addEventListener('click', begin); levelBtn.addEventListener('click', () => menu.open('level', true));
/* the pause menu's keys while it is open; Enter, Space or Z where the game waits for one (results, continue, game over); else the flight's */
const letGo = () => { if (B) for (const k of Object.values(KEYMAP)) B.keys[k] = false; };
addEventListener('keydown', e => {
  if (SHOWROOM || e.ctrlKey || e.metaKey || e.altKey) return;
  if (menu.page) {
    if (e.code === 'Escape' || e.code === 'KeyP') menu.back(); else if (e.code === 'ArrowDown' || e.code === 'KeyS') menu.move(1); else if (e.code === 'ArrowUp' || e.code === 'KeyW') menu.move(-1); else return;
    e.preventDefault(); return;
  }
  if (!B || loadEl.style.display !== 'none') return;
  if (waiting) { if (e.code === 'Tab') return; if (/^(Enter|NumpadEnter|Space|KeyZ|KeyX)$/.test(e.code)) { if (!e.repeat) titlePress(); } else if (/^(Arrow(Up|Down)|Key[WS])$/.test(e.code)) titleMove(); else if (e.code === 'KeyP' || e.code === 'Escape') menu.open(); else return; e.preventDefault(); return; }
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
renderer.domElement.addEventListener('pointerdown', e => { if (B && B.confirm()) return; if (e.button === 2) { if (B) B.bomb(); return; } drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { renderer.domElement.setPointerCapture(e.pointerId); } catch (err) { /* (not every browser) */ } });
renderer.domElement.addEventListener('pointermove', e => {
  if (!drag || drag.id !== e.pointerId || !B) return;
  const sc = renderer.domElement.getBoundingClientRect().width / 224;
  B.nudge((e.clientX - drag.x) / sc * 1.3, (e.clientY - drag.y) / sc * 1.3); drag.x = e.clientX; drag.y = e.clientY;
});
const endDrag = e => { if (drag && drag.id === e.pointerId) drag = null; };
renderer.domElement.addEventListener('pointerup', endDrag); renderer.domElement.addEventListener('pointercancel', endDrag);
renderer.domElement.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (document.hidden && !SHOWROOM && B && info && !opt.paused && !waiting) menu.open(); });
let padWas = {};
function padInput() {
  if (!B || !navigator.getGamepads) return;
  for (const p of navigator.getGamepads()) if (p) {
    const b = i => p.buttons[i] && p.buttons[i].pressed;
    B.keys.arrowleft = p.axes[0] < -0.3 || b(14); B.keys.arrowright = p.axes[0] > 0.3 || b(15); B.keys.arrowup = p.axes[1] < -0.3 || b(12); B.keys.arrowdown = p.axes[1] > 0.3 || b(13);
    const now = { go: b(0), b: b(1), start: b(9), up: B.keys.arrowup, down: B.keys.arrowdown }, hit = k => now[k] && !padWas[k];
    if (menu.page) { if (hit('up')) menu.move(-1); if (hit('down')) menu.move(1); if (hit('go')) menu.press(); else if (hit('b') || hit('start')) menu.back(); letGo(); }
    else if (waiting) { if (hit('up') || hit('down')) titleMove(); if (hit('go')) titlePress(); else if (hit('start')) begin(); letGo(); }
    else if (hit('start')) menu.open(); else if ((hit('go') || hit('b')) && !B.confirm()) B.bomb();
    padWas = now; return;
  }
}

/* ================= one step: the game's, then what this page keeps of it */
let ending = false, over = false; /* (over: the run ended in GAME OVER, so the same level starts again; else the last level is done, THE END has been shown, and a new game starts at level 1, in the first loop) */
function step() {
  B.god = opt.god;
  const st = B.step(); uiSteps++;
  info = B.info();
  if (info.state === 'title') { if (!ending) { ending = true; const n = over ? opt.level : 1; if (!over) opt.loop = 0; over = false; titleNext = TITLED; startLevel(n); } return; }
  if (st !== 'play' && st !== 'over') return;
  over = info.state === 'over' && !B.ui().won; ending = false;
  const again = curLevel === 6 && info.level === 1 && info.loops > 0; if (again) opt.loop = 1; /* (on into the second loop: a restart stays in it) */
  if (info.level !== curLevel || info.scroll < lastScroll - 50) onLevel();
  if (again) warmUp(); /* (its own enemies, the moth and the raven, among them: made ready while the screen is black, not in play) */
  const dz = -(info.scroll - lastScroll); lastScroll = info.scroll;
  readEvents(); villageAnew();
  sea.wind = clamp(sea.wind + (boss3 && !boss3.sink && !boss3.e.dying ? 1 : -1) / 600, 0, 1); /* (the breeze freshens over 10 s when the Iron Leviathan comes, not for the Shadow Wing, and falls again once it is beaten) */
  if (curLevel === 1) land.step(info.scroll, view.H);
  seaSwing();
  stormFrame();
  { const q = tower.look(); if (q) leanStep(true, q); else leanStep(lev3.over() || city.dive() || !!(B.gw && B.gw() && B.gw().lean)); }
  { const w = B.gw && B.gw(), f = w && !w.held && w.ph !== 'turn' ? w.v : 0; const slow = colFilm.pace() * night3.pace(); fire.step(dz, f, slow); smoke.step(dz, f, slow); if (w && f) for (const q of [fire, smoke]) for (const o of q.p) if (o.air) o.z += f * 0.35; if (curLevel === 5 && canyon && canyon.land) gorge3.idle(info.gf % 60 === 0); } /* (in the gorge the ground goes by though the game's stands still) */
  for (const f of flashes) if (f.t < f.life) f.t++;
  /* the Seekers' trails, curling; and the great laser lights the ground along its way */
  for (const s of B.seekers()) { const q = Math.sin(s.t * 0.55 + s.ph) * 1.7, c = Math.cos(s.a), n = Math.sin(s.a); fire.add({ x: X3(s.x) - c * 4 - n * q, y: FLY, z: s.y - info.scroll - n * 4 + c * q, vx: -n * q * 0.05, vy: 0, vz: c * q * 0.05, life: 9 + 2 * s.lv, s0: 3.4 + 0.3 * s.lv, s1: 1.2, c: seekCol }); }
  if (info.p && info.p.laser === 'fire' && info.gf % 4 === 0) flash(info.p.x, info.p.y - info.scroll - (info.gf % 8 ? 70 : 170), FLY - 14, 1500, 9, 0x4cffc8);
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
    for (const sgn of [-1, 1]) { const lx = sgn * rnd(2, 10) * (e.K || 1), ly = (boss3.bow.y + rnd(0, 30)) * (e.K || 1), vl = sgn * rnd(0.1, 0.35), vf = rnd(0.1, 0.4);
      smoke.add({ x: X3(e.x) + lx * c - ly * s, y: 0.6 + seaY(), z: e.wy + lx * s + ly * c, vx: vl * c - vf * s, vy: 0.02, vz: vl * s + vf * c, life: rnd(50, 90), s0: 4, s1: 14, c: foamCol, drag: 0.98 }); }
  }
}

/* ================= the sea of levels 1 to 5 (water.js): the time, the wind, the rings, and the wakes of the carrier, the boss and the boats (wake.js) */
/* the sea's pattern, turned about the ship while its plane turns (LEV in bridge.js): the angle so far, and what is added so that the point under the ship stays */
const swing = { a: 0, x: 0, y: 0 };
function seaTurn(u) { const w = B.lev && B.lev(); u.uOpen.value = curLevel === 1 && ((w && w.run === 2) || lean > 0) ? 1 : 0; const a = w ? w.yaw : 0; if (a !== swing.a) { if (!w || Math.abs(a - swing.a) > 0.5) { swing.x = swing.y = 0; } else { const z = u.uZoom.value, px = z.y + (X3(W / 2) - z.y) / z.x, py = z.z + (350 - info.scroll - z.z) / z.x, d = k => [Math.cos(k) * px - Math.sin(k) * py, Math.sin(k) * px + Math.cos(k) * py], p0 = d(swing.a), p1 = d(a); swing.x += p0[0] - p1[0]; swing.y += p0[1] - p1[1]; } swing.a = a; } u.uRot.value.set(Math.cos(a), Math.sin(a), swing.x, swing.y); }
/* smoke, fire and the wake it leaves behind swing round with the sea, and grow with the ship as the plane comes down */
const swung = { yaw: 0, K: 1 };
function seaSwing() {
  const w = B.lev && B.lev(), a = w ? swung.yaw - w.yaw : 0, k = w ? w.K / swung.K : 1; swung.yaw = w ? w.yaw : 0; swung.K = w ? w.K : 1; if (!w || w.st !== 'turn' || Math.abs(a) > 0.5) return;
  /* (smoke, and the vapour of the planes in the curve, which so shows how they fly) */ const px = X3(W / 2), pz = 350 - info.scroll, c = Math.cos(a) * k, s = Math.sin(a) * k, dz = (nearSea - 1) * 0.8 * w.sv, go = o => { const x = o.x - px, z = o.z - pz; o.x = px + x * c - z * s; o.z = pz + x * s + z * c + dz; };
  for (const q of [fire, smoke]) for (const o of q.p) go(o); wakes.swing(go, 'boss' + (boss3 ? boss3.id : '') + w.lap, info.gf);
}
function seaFrame() {
  const u = sea.on.mat.uniforms; u.uZoom.value.set(1 + (nearSea - 1) * 0.8, water.position.x, water.position.z); seaTurn(u); u.uT.value = info.gf / 60; u.uWind.value = Math.max(sea.on.breeze, sea.wind * sea.wind * (3 - 2 * sea.wind));
  if (carrier3 && carrier3.grp.visible && carrier3.C) { const C = carrier3.C; wakes.put('carrier', X3(C.x + CVM * C.s), C.wy, 0, -1, 185 * C.s, cvHullW(0) * C.s, 1, info.gf, { steady: 0.15 }); } /* (at sea long before the level starts) */
  if (boss3 && boss3.e && !boss3.sink) { const e = boss3.e; const w = B.lev && B.lev(); wakes.put('boss' + e.id + (w ? (w.st === 'high' ? 'h' : w.lap) : ''), X3(e.x), e.wy, -Math.sin(e.hd), Math.cos(e.hd), boss3.stern.y * boss3.grp.scale.z, boss3.hw * (1 + ((e.K || 1) - 1) * 0.25), !w ? 1 : w.st === 'high' ? 0.55 : (w.st === 'turn' ? clamp(w.t / 50, 0, 1) : 1) * ((w.st === 'turn' ? w.to : w.from) === 'stern' ? 0.3 : 1), info.gf, { tip: 0.2, steady: w && w.st !== 'high' ? 0.35 * e.K : 0, anew: !!w && w.st === 'turn' }); } /* (its stem points down the screen; in the fight it goes astern, up the screen) */
  for (const o of boats.values()) if (o.e && !o.sink && o.gf === info.gf) { const K = boatKitFor(o.key), s = o.grp.scale.x; wakes.put(o.e.id, o.grp.position.x, o.grp.position.z, Math.cos(o.e.bh), Math.sin(o.e.bh), K.len * s / 2, K.wid * s / 2, o.wet ? 1 : 0, info.gf); }
  landing.wakes((...a) => wakes.put(...a)); wakes.draw(renderer, water.position.x, water.position.z - 20 - 400 * lean, 400, view.H + 260 + 800 * lean, info.gf); /* (leaning forward, one sees further) */ u.uWake.value = wakes.rt.texture; u.uBox.value.copy(wakes.box);
  for (let i = 0; i < RINGS; i++) { const q = sea.rings[i], a = q ? (info.gf - q.gf) / 60 : -1; u.uRip.value[i].set(q ? q.x : 0, q ? q.z : 0, a > 5 ? -1 : a); }
}

/* the climb and the dive on the Night Hammer (night-scenes.js: pose): the camera leaves the rig for the ship's back; a wider lens, as close as keeps the ship its size */
let highWas = false; const HIGH = { fov: 62, wide: 205, ahead: 46 };
function highCam(q, sc, H) {
  highWas = true; const p = info.p || { x: W / 2, y: H / 2 }, k = q.k, fov = lerp(FOV, HIGH.fov, k), T = Math.tan(fov * Math.PI / 360), D = lerp(rig.D, HIGH.wide / 2 / (T * camera.aspect), k), up = Math.cos(q.lean), h = B.night3().high, gx = X3(h.gx || W / 2);
  const fx = lerp(X3(view.camX), gx + (X3(p.x) - gx) * 0.8, k), fz = lerp((H - sc) - rig.b, p.y - sc - HIGH.ahead * up, k), fy = FLY + (q.cam === undefined ? q.alt : q.cam); camera.fov = fov; camera.far = 12000; camera.updateProjectionMatrix();
  const s = feelShake() * k; camera.position.set(fx + s, fy + D * Math.cos(q.lean), fz + D * Math.sin(q.lean) + s * 0.6); camera.rotation.set(q.lean - Math.PI / 2, 0, 0); camera.updateMatrixWorld();
}
const feelShake = () => B.shake ? B.shake() * (((info.gf * 7919) % 13) / 6 - 1) * 0.5 : 0;

/* ================= drawing */
function draw() {
  const sc = info.scroll, H = view.H;
  view.camX = lerp(view.camX, info.cam + 112, 0.3);
  const up3 = night3.pose(B.night3 && (B.night3() || {}).high, tilt), upK = up3 ? up3.k : 0, nf = up3 && up3.film ? night3.view() : null; if (nf) { highWas = true; night3.aim(camera, nf); } else if (up3) highCam(up3, sc, H); else { if (highWas) { highWas = false; camera.fov = lerp(FOV, DIVE.fov, leanK()); camera.far = 3000; camera.updateProjectionMatrix(); } placeCam(X3(view.camX), (H - sc) - rig.b, rig.D); } { const w = B.lev && B.lev(); if (w && w.bank) { camera.rotateZ(-0.3 * w.bank); camera.updateMatrixWorld(); } const q = B.gw && B.gw(); if (q && q.bank) { camera.rotateZ(-0.42 * q.bank); camera.updateMatrixWorld(); } } const film = colFilm.view(), shot = film || finale.view(), away = up3 || shot; if (shot) { highWas = true; (film ? colFilm : finale).aim(camera, shot, B.shake ? B.shake() : 0); } /* (the plane turns by itself between two attacks on the Leviathan: the view banks with it) */ novaFrame();
  const cx = X3(view.camX), cz = -sc + H * 0.45;
  sun.target.position.set(cx, 0, cz); { const k = canyon ? canyon.light(cz, sun, hemi, DAY) : 0, [a, b, d] = canyon ? canyon.sunAt(k) : [-260, 420, -220]; const low = 1 / (1 + (nearSea - 1) * 0.75); sun.position.set(cx + a * low, b, cz + d * low); if (canyon) water.visible = (northOn() && curLevel !== 1) || !canyon.gorgeIn(-sc - 160, -sc + H + 60) && !(chase.craters.length && !(canyon.land && canyon.land.coast));  if (canyon && canyon.land) { canyon.uT.value = info.gf / 60; for (const c of chunks.values()) if (c.span) c.span.visible = !B.spanDown(0); } } sun.castShadow = opt.shadows;
  if (up3) water.visible = false; /* (its sheet ends in sight, and the far country has its water painted) */
  scene.fog.near = lerp(rig.D + 120, 1700, upK); scene.fog.far = lerp(rig.D + 1100, 7000, upK); if (city.on) { water.visible = false; city.light(sun, hemi, scene, rig, cx, cz); } const lit0 = [hemi.intensity, sun.intensity]; if (night3.flash > 0) { hemi.intensity += night3.flash * 5; sun.intensity += night3.flash * 2.4; } /* (the great gun fires: for a moment the whole land is lit) */
  finale.skies(scene, shot); colFilm.stage(scene, film); LOW.on.value = film || nf ? 0 : 1; if (film) { sun.target.position.set(film.sun[0], 0, film.sun[1]); sun.position.set(film.sun[0] - 190, 300, film.sun[1] + 230); water.visible = false; } /* (its light falls on what the picture shows, from over the camera's shoulder) */
  water.position.set(cx, seaY(), shot ? shot.eye.z + 900 : cz); if (shot && !film) sun.target.position.z = shot.plane.z; for (const q of clouds) q.s.visible = !shot; if (!northOn()) water.material.normalMap.offset.set(info.gf * 0.0006, info.gf * 0.0011 + sc / 240);
  if (northOn() && curLevel !== 1 && (lean > 0 || ![...chunks.values()].some(c => c.wet))) water.visible = false; /* (no sea in sight: nothing to work out) */
  /* the game's art: enemies and bosses into the atlas, shots and bullets into the overlay */
  { if (gorge3.root.parent !== playRoot) playRoot.add(gorge3.root, snow3.root); const on = curLevel === 5 && gorge3.frame(), q = on && gorge3.state; groundRoot.visible = curLevel === 1 ? !(B.lev && (B.lev() || {}).run === 2) /* (out at sea with the Leviathan: the view leans and turns, and the coast lies far behind) */ : !q || q.held || ((q.ph === 'mouth' || q.ph === 'alpha') && q.u < 160); if (on) { const k = leanK(); sun.position.x = lerp(sun.position.x, cx - 190, k); sun.position.y = lerp(sun.position.y, 400, k); if (q.u > -420 || !q.held) water.visible = false; const G0 = canyon.land.G0, P0 = B.plan().planY0; for (const [n, rec] of chunks) rec.grp.visible = P0 + n * CH < G0; } } /* (where the gorge begins, the game's own ground ends) */
  if (curLevel === 5) { const s = snow3.frame(!!(gorge3.state && gorge3.state.ph !== 'far')); if (s > 0) { scene.fog.near = lerp(scene.fog.near, rig.D - 190, s); scene.fog.far = lerp(scene.fog.far, rig.D + 190, s); } scene.fog.color.copy(fogWas || (fogWas = scene.fog.color.clone())).lerp(STORM, s);
    /* in the ice: dark and blue, the fog closer, and white where the day comes in at the end */
    const m = gorge3.mood, k = gorge3.state ? m.k : 0; if (k > 0 || iceWas) { iceWas = iceWas || { sun: sun.intensity, hemi: hemi.intensity, bg: scene.background.clone() }; ICE.setHex(0x0d3049).lerp(DAYL, m.bright * 0.85); scene.fog.color.lerp(ICE, k); scene.background.copy(iceWas.bg).lerp(ICE, k); scene.fog.near = lerp(scene.fog.near, rig.D - 40, k); scene.fog.far = lerp(scene.fog.far, rig.D + 1000, k); sun.intensity = iceWas.sun * (1 - 0.72 * k * (1 - 0.6 * m.bright)); hemi.intensity = iceWas.hemi * (1 - 0.3 * k); if (!k) iceWas = null; } for (const q of clouds) q.s.visible = k < 0.05; }
  lagRec.mark('models'); const list = B.drawAtlas(actx);
  const CV = carrierFrame(); /* (the carrier first: the guns and planes on its deck stand on its heights) */
  if (ovWas) ovx.clearRect(0, 0, W, ov.height); ovInk = false; B.drawOverlay(ovx, 0, 0);
  if (ovInk) ovTex.needsUpdate = true; ovWas = ovInk; ovMesh.visible = (ovInk || warming) && !away; shotsFrame(sc); shots3.grp.visible = !away;
  ovMesh.scale.set(W, 1, ov.height); ovMesh.position.set(0, FLY + 1, -sc + ov.height / 2);
  lagRec.mark('art');
  const seen = new Set();
  let bossE = null, fortE = null, railE = null, casE = null, wolfE = null, skyE = null;
  for (const e of list) {
    seen.add(e.id);
    if (e.kind === 'fortress') {
      fortE = e; if (!fort3 || fort3.id !== e.id) { if (fort3) playRoot.remove(fort3.grp); fort3 = colossus(e); }
      colossusGuns(fort3, e); fortDrive(fort3, e); fortBurn(fort3, e); continue;
    }
    if (e.kind === 'railgun') {
      railE = e; if (!rail3 || rail3.id !== e.id) { if (rail3) playRoot.remove(rail3.grp); rail3 = hammer(e); }
      hammerDrive(rail3, e); hammerGuns(rail3, e); continue;
    }
    if (e.kind === 'train') {
      wolfE = e; if (!wolf3 || wolf3.id !== e.id) { if (wolf3) playRoot.remove(wolf3.grp); wolf3 = wolf(e); }
      wolfFrame(wolf3, e); wolfSmoulder(wolf3); continue;
    }
    if (e.kind === 'skyfort') {
      skyE = e; if (!sky3 || sky3.id !== e.id) { if (sky3) playRoot.remove(sky3.grp); sky3 = sky(e); }
      skyFrame(sky3, e); continue;
    }
    if (e.dam) continue; /* (the dam's gates: woods3d.js) */
    if (e.kind === 'castle' && e.cas.up) { casE = e; continue; }
    if (e.kind === 'castle' && e.cas.gate !== undefined) {
      casE = e; if (castle3 && castle3.early) { castle3.early = false; castle3.id = e.id; playRoot.remove(...castle3.stand); } if (!castle3 || castle3.id !== e.id) { if (castle3) playRoot.remove(castle3.grp, castle3.keep, castle3.crows); castle3 = castle(e); }
      castleGuns(castle3, e); if (e.cas.tower) castle3.keep.visible = castle3.crows.visible = false; /* (the tower stands behind: tower3d.js) */ continue;
    }
    if (e.raven) { ravenFrame(e); continue; }
    if (e.wing) { swingFrame(e); continue; }
    if (e.small) { smallFrame(e, list); continue; }
    if (e.yard && castle3) { yardFrame(e); continue; }
    if (e.boss && e.kind === 'ship' && e.bp && e.surface && curLevel === 1) {
      bossE = e;
      if (!boss3 || boss3.id !== e.id) { if (boss3) playRoot.remove(boss3.grp); boss3 = leviathan(e); }
      if (boss3) {
        boss3.e = e; leviathanGuns(boss3, e); boss3.grp.position.set(X3(e.x), seaY(), e.wy); boss3.grp.rotation.y = -e.hd; { const w = B.lev && B.lev(); if (w) boss3.w = w; if (e.dying) levSink(boss3, w ? w.sinkT : 0); /* (first where it lies, then its fires there) */ if (w) lev3.ship(boss3, w, info.gf); } /* (the game turns by e.hd on screen, y down: the same turn in 3D, Z down the screen, is -e.hd about Y) */
        continue;
      }
    }
    if (e.onCv === 'gun' && CV) { cvGunFrame(e, CV); continue; }
    let alt = e.air ? FLY + (e.boss ? 8 : 0) : e.surface ? 0.8 : Math.max(hAt(e.x, e.wy), hAt(e.x - e.hw, e.wy), hAt(e.x + e.hw, e.wy), 0.3) + 1.2;
    if (e.onCv && CV) alt = e.onCv === 'gun' ? (CV_DT - 2) * CV.s + 0.4 : lerp(CV_DT * CV.s + planeFoot() * e.k, FLY, Math.min(1, e.cvAir / 30)); /* (on the carrier: the guns on their sponsons, the planes on the deck until they climb away) */
    if (e.car && trainFrame(e)) { const c0 = cards.get(e.id); if (c0) { playRoot.remove(c0.grp); cards.delete(e.id); } continue; }
    if (e.cover && coverFrame(e)) { const c0 = cards.get(e.id); if (c0) { playRoot.remove(c0.grp); cards.delete(e.id); } continue; }
    if (e.def && defFrame(e)) { const c0 = cards.get(e.id); if (c0) { playRoot.remove(c0.grp); cards.delete(e.id); } continue; }
    if (e.rv && rvFrame(e)) { const c0 = cards.get(e.id); if (c0) { playRoot.remove(c0.grp); cards.delete(e.id); } continue; }
    if (e.boat && boatFrame(e)) { const c0 = cards.get(e.id); if (c0) { playRoot.remove(c0.grp); cards.delete(e.id); } continue; }
    if (e.tank && tankFrame(e)) { const c0 = cards.get(e.id); if (c0) { playRoot.remove(c0.grp); cards.delete(e.id); } continue; }
    if (e.rise) alt -= 26 * Math.pow(e.rise / 40, 1.5); if (e.plane && planeFrame(e, e.air || e.onCv ? alt : alt + 0.6)) { const c0 = cards.get(e.id); if (c0) { playRoot.remove(c0.grp); cards.delete(e.id); } continue; }
    let c = cards.get(e.id);
    if (c && (c.sx !== e.sx || c.sy !== e.sy || c.s !== e.s)) { playRoot.remove(c.grp); c = null; }
    if (!c) { c = cardFor(e); cards.set(e.id, c); }
    c.grp.position.set(X3(e.x), alt + (e.air ? 0 : (c.layers.length - 1) * c.gap), e.wy);
    c.grp.rotation.y = -e.hd;
  }
  for (const [id, m] of covers) if (!seen.has(id)) { playRoot.remove(m); covers.delete(id); }
  for (const [id, c] of cards) if (!seen.has(id)) { playRoot.remove(c.grp); cards.delete(id); }
  lagRec.mark('models');
  if (cards.size) for (const e of list) if (cards.has(e.id)) sendSlot(e.sx, e.sy, e.s);
  lagRec.mark('send');
  city.frame(); goliath.frame(); chase.frame(seen); landing.frame(seen); broadside.frame(playRoot); woods.frame(playRoot); coastWar.frame(playRoot); lev3.frame(playRoot); finale.frame(); colFilm.frame(); night3.frame(); for (const v of B.rollers()) tracks.roll('r' + v.id, v.x, v.wy, v.h, v.k); tracks.frame(playRoot); convoy3.frame(playRoot); villageFires();
  cvGunsSweep(seen);
  planesSweep(seen); tanksSweep(seen); trainsSweep(seen); boatsSweep(seen); defsSweep(seen); rvsSweep(seen); wrecksFrame();
  if (boss3 && !bossE) { const o = boss3, n = Math.max(0, info.gf - (o.sunkGf === undefined ? info.gf : o.sunkGf)); if (o.w) lev3.ship(o, o.w, info.gf); /* (it goes on burning and sinking where it lies, after the game has done with it) */ levSink(o, (o.sunk || 0) + n); if (o.sunk > LEV_SINK || !o.sunk || o.e.wy + info.scroll > view.H + 420) { playRoot.remove(o.grp); boss3 = null; } }
  if (fort3 && !fortE) { if (fort3.e.dying) fortWreck(fort3); else { playRoot.remove(fort3.grp); fort3 = null; } }
  if (rail3 && !railE) { if (rail3.e.dying) hammerWreck(rail3); else { playRoot.remove(rail3.grp); rail3 = null; } }
  if (wolf3 && !wolfE) { if (wolf3.e.dying) wolfWreck(wolf3); else { playRoot.remove(wolf3.grp); wolf3 = null; } }
  if (sky3 && !skyE) { if (sky3.e.dying) skyWreck(sky3); else { playRoot.remove(sky3.grp); sky3 = null; } }
  const climbing = tower.frame(); if (climbing) water.visible = false;
  if (canyon && !climbing) castleEarly(); fortress.frame(playRoot, climbing);
  if (castle3) { castleClear(castle3); yardSweep(seen); if (!casE && !castle3.early) castleWreck(castle3); }
  ravensSweep(seen); swingsSweep(seen); smallsSweep(seen); troopsFrame(); warFrame(); dustFrame();
  spotsFrame(list);
  if (northOn()) seaFrame();
  /* the ship */
  const p = info.p;
  if (!ship) { ship = playerModel(); reborn = createRebirth(ship); playRoot.add(ship); }
  if (p) {
    const rb = info.rb, px = rb ? rb.x : p.x, py = rb ? rb.y : p.y, wy = py - sc, dx = lastPX === null || rb ? 0 : px - lastPX; lastPX = px; /* (rb: shot down, its pieces on their way: rebirth3d.js) */ shipBank = lerp(shipBank, clamp(dx / 2.2, -1, 1), 0.15);
    shipSpeed = lerp(shipSpeed, clamp((lastPY === null || rb ? 0 : lastPY - py) / 2.2, -1, 1), 0.12); lastPY = py; shipHeat = lerp(shipHeat, p.fires ? 1 : 0, 0.05);
    if (ship.userData.pose) ship.userData.pose({ turn: shipBank, speed: shipSpeed, heat: shipHeat, t: info.gf });
    const lowY = CV ? CV_DT * CV.s + 2.5 : FLY; /* (on the carrier's deck, then climbing away as the game's altitude rises) */
    reborn.show(rb, warming);
    ship.position.set(X3(px), lerp(lowY, FLY, p.alt) + Math.sin(info.gf * 0.05) * 0.5 * p.alt + (up3 ? up3.alt : 0), wy); ship.rotation.x = up3 ? up3.pitch : 0;
    ship.userData.body.rotation.set(0, -shipBank * 0.15, -shipBank * 0.6, 'YXZ');
    ship.visible = !!rb || !p.dead && !p.out && !(p.inv > 0 && (info.gf >> 2) % 2 && !(gorge3.state && ['quake', 'dive', 'turn', 'out', 'end'].includes(gorge3.state.ph)));
    for (const f of ship.userData.flames) f.scale.set(1, 1, 0.7 + Math.sin(info.gf * 0.9 + f.position.x) * 0.25 + rnd(0, 0.2));
    if (shot) { const q = shot.plane; ship.position.set(q.x, q.y, q.z); ship.rotation.x = q.pitch; ship.userData.body.rotation.set(0, q.yaw, q.roll, 'YXZ'); ship.visible = !shot.gone; }
    if (nf) { const q = nf.ship; ship.position.set(q.x, q.y, q.z); ship.rotation.x = q.pitch; ship.userData.body.rotation.set(0, q.yaw, q.roll, 'YXZ'); ship.visible = !q.gone; }
    engineLight.position.set(X3(px), FLY - 4 + (up3 ? up3.alt : 0), wy + 14); engineLight.intensity = lvNight && ship.visible ? nightLand() ? 420 : 900 : 0;
  } else ship.visible = false;
  const show = !!p && !p.dead && !p.out && p.alt >= 1 && info.state === 'play' && !info.results, c = !p ? 0 : p.laser === 'fire' ? 1 : p.charge, over = !!p && p.laser === 'over';
  if (c < 1) chargedAt = -1; else if (chargedAt < 0) chargedAt = info.gf;
  const age = info.gf - chargedAt, flare = c < 1 ? 0 : Math.exp(-age / 14), breath = c < 1 ? 0 : Math.cos(age * 0.09); /* (ready: one soft flare, then a slow breath) */
  chargeU.value.set(p ? X3(p.x) : 0, p ? p.y - sc : 0, c, c <= 0 ? 0 : c < 1 ? 0.6 : 1.1 + 0.3 * breath + 1.2 * flare); chargeDim.value = over ? 1 : Math.min(1, c * 5);
  heart.visible = show && !away; halo.visible = show && c > 0 && !away;
  if (show) { heart.position.set(X3(p.x), FLY + 1, p.y - sc); heart.material.opacity = over ? 0.7 : 0.94 + 0.06 * Math.sin(info.gf * 0.25); halo.position.copy(heart.position); halo.scale.setScalar(10 + 8 * c + 1.2 * breath + 5 * flare); halo.material.opacity = 0.5 * c + 0.08 * breath + 0.25 * flare; }
  talonsFrame(away ? null : p, sc);
  for (const f of flashes) { const k = f.t >= f.life ? 0 : 1 - f.t / f.life; f.l.intensity = f.i0 * k * k * (lvNight ? 1.6 : 1); }
  gunLight(away ? null : p, sc);
  fire.write(); smoke.write();
  fire.mat.uniforms.scale.value = smoke.mat.uniforms.scale.value = dustP.mat.uniforms.scale.value = renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
  /* the clouds over the strip beyond the game's top edge, where its enemies appear */
  const top = new THREE.Vector3(cx, FLY, -sc).project(camera), f = clamp((1 - top.y) / 2, 0, 0.4); haze.draw(away || city.inside() ? 0 : f * 0.5 + 0.03, lvNight, info.gf); haze.box.style.opacity = 1 - gorge3.mood.k; /* (none in the ice) */
  lagRec.mark('models');
  bloom.enabled = opt.bloom && Q.bloom;
  renderer.info.reset();
  if (sea.on && (curLevel === 1 || water.visible)) { const c = renderer.domElement; sea.on.pass(renderer, scene, camera, c.width, c.height, Math.min(1, Q.sea / renderer.getPixelRatio())); }
  composer.render(); [hemi.intensity, sun.intensity] = lit0; lagRec.mark('gl');
}

/* ================= HUD */
const haze = createHaze(stage, renderer.domElement.nextSibling);
const fpsEl = document.getElementById('fps'), hud = createHud(stage, matchMedia('(pointer: coarse)').matches), projV = new THREE.Vector3();
/* a point of the game's world (screen y, as the game keeps it) in the picture, 0..1 across and down */
const atScreen = (x, y) => { projV.set(X3(x), FLY, y - info.scroll).project(camera); return [(projV.x + 1) / 2, (1 - projV.y) / 2]; };
let uiSteps = 0, frozen = false;
/* what the dive on the Night Hammer needs to show: how high, where on the ground the ship is headed, where the gun is, whether it is time to pull out */
function diveHud() {
  const n = B.night3 && B.night3(), h = n && n.high; if (!h || h.st === 'out' || h.st === 'film') return null; const D = B.NIGHT.dive, sc = info.scroll, at = (x, y, up) => { projV.set(X3(x), up, y - sc).project(camera); return [(projV.x + 1) / 2, (1 - projV.y) / 2]; };
  const gun = at(h.gx, h.gy, 14), rim = at(h.gx + (h.r || 30), h.gy, 14); return { st: h.st, alt: h.alt, top: D.top, open: D.open, floor: D.floor, now: h.open, on: h.on, gun, rim: Math.abs(rim[0] - gun[0]), aim: info.p ? at(info.p.x, info.p.y, 14) : null, gf: info.gf, auto: n.boss && n.boss.dives === 1, last: h.stage === 2, nova: n.novas > 0 };
}
function drawUI() {
  if (!info) return;
  const u = B.ui(), waits = !!(u.results || u.congrats || u.cont > 0 || u.state === 'over');
  hud.draw(u, uiSteps, atScreen, { note: opt.fast && !waits ? 'FAST FORWARD' : '', dive: diveHud() }); uiSteps = 0;
  menu.novas(u.bombs, B.uiArt().nova.c); stage.classList.toggle('busy', waits || u.cine > 0); stage.classList.toggle('cine', u.cine > 0 && !u.cineOver);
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
const audioRow = (id, label, k) => { const on = opt.sound && B.audioOn(k); return { id, label, value: on ? 'ON' : 'OFF', on, act: () => { if (!opt.sound) { opt.sound = true; B.setAudio(k, true); wakeSound(); } else B.setAudio(k, !on); } }; };
function copyReport() {
  const b = menu.root.querySelector('[data-id=copy]'), t = document.getElementById('lagText'), say = s => { const q = menu.root.querySelector('[data-id=copy]'); if (q) q.textContent = s; };
  const old = () => { t.focus(); t.select(); say(document.execCommand('copy') ? 'Copied' : 'Select the text and copy it'); };
  if (navigator.clipboard && b) navigator.clipboard.writeText(lagRec.text).then(() => say('Copied'), old); else old();
}
const showFps = () => { fpsEl.hidden = !opt.fps && !lagRec.on; }; showFps();
const menu = createMenu(stage, {
  onOpen() { opt.paused = true; letGo(); drag = null; },
  onClose() { opt.paused = false; if (waiting) (titleEl.contains(document.activeElement) ? document.activeElement : startBtn).focus(); else if (B) B.resume(); }, /* (closed over the title: back to it) */
  onNova() { if (B && !B.confirm()) B.bomb(); },
  pages: {
    main: { title: 'Menu', rows: () => [
      { id: 'resume', label: waiting ? 'Back to the title' : 'Resume', primary: true, act: () => menu.close() }, ...(waiting ? [] : [{ id: 'freeze', label: 'Freeze for screenshot', act: freeze }]), ...(B ? [audioRow('music', 'Music', 'musicOn'), audioRow('sound', 'Sound', 'sfxOn')] : []), null,
      { id: 'level', label: 'Level', value: String(opt.level), act: () => 'level' }, { id: 'picture', label: 'Picture', act: () => 'picture' }, { id: 'how', label: 'How to play', act: () => 'how' }, { id: 'lag', label: 'Lag recorder', value: lagRec.on ? 'REC' : '', act: () => 'lag' }, null,
      ...(waiting ? [] : [{ id: 'restart', label: 'Restart level', danger: true, act: () => { startLevel(opt.level); } }, ...(TITLED ? [{ id: 'title', label: 'Quit to title', danger: true, act: () => { titleNext = true; startLevel(opt.level); } }] : [])]), { id: 'showroom', label: 'Quit to showroom', danger: true, act: () => { location.search = '?showroom'; } }, { id: 'flat', label: 'Quit to 2D game', danger: true, act: () => { location.href = new URL('../../', document.baseURI).href; } }] }, /* (a Home Screen app has no back button) */
    level: { title: 'Level', rows: () => Object.keys(LEVEL_NAMES).map(n => ({ id: 'l' + n, label: n + ' ' + LEVEL_NAMES[n], primary: +n === opt.level, act: () => { startLevel(+n); } })).concat([null, { id: 'loop', label: 'Second loop', value: opt.loop ? 'ON' : 'OFF', on: !!opt.loop, act: () => { opt.loop = opt.loop ? 0 : 1; } }]) },
    picture: { title: 'Picture', rows: () => [{ id: 'ground', label: 'Ground', value: opt.tex.toUpperCase(), act: setTex }, flag('bloom', 'Bloom', 'bloom'), flag('shadows', 'Shadows', 'shadows'), flag('clouds', 'Clouds', 'clouds'), { id: 'models', label: 'Small models', value: opt.models.toUpperCase(), act: () => setModels(simple() ? 'detailed' : 'simple') }, flag('letters', 'Pickup letters', 'letters', () => { keep('letters', opt.letters ? '1' : '0'); still = 0; }), { id: 'water', label: 'Sea', value: opt.water === 'north' ? 'NORTHERN' : 'PAINTED', act: () => { opt.water = opt.water === 'north' ? 'painted' : 'north'; makeWater(lvNight); } }, flag('fps', 'FPS', 'fps', showFps), { id: 'quality', label: 'Quality', value: opt.quality.toUpperCase(), act: () => { const L = ['auto', 'high', 'medium', 'low']; opt.quality = L[(L.indexOf(opt.quality) + 1) % 4]; auto.held = false; auto.from = -1; setQuality(['auto', 'high'].includes(opt.quality) ? 0 : opt.quality === 'medium' ? 1 : 3); } }, flag('god', 'Immortal', 'god')] },
    lag: { title: 'Lag recorder', get html() { return lagRec.on ? '<p>Recording. Play on where it lags, then come back here and stop.</p>' : lagRec.text ? '<p>Copy this and send it. It holds the frame times and your browser and graphics chip, nothing else.</p><textarea id="lagText" readonly aria-label="Lag report" rows="9"></textarea>' : '<p>It times every frame while you play. Play for a minute or two where it lags, then stop: it writes a short report to send.</p>'; },
      shown() { const t = document.getElementById('lagText'); if (t) t.value = lagRec.text; },
      rows: () => [...(!lagRec.on && lagRec.text ? [{ id: 'copy', label: 'Copy report', primary: true, act: copyReport }] : []), { id: 'rec', label: lagRec.on ? 'Stop and show the report' : lagRec.text ? 'Record again' : 'Start recording', primary: lagRec.on || !lagRec.text, act: () => { if (lagRec.on) { lagRec.stop(); showFps(); } else record(); } }] },
    how: { title: 'How to play', rows: () => [], html: '<p><b>Fly</b>: arrows or WASD, or drag. The guns fire on their own.</p><p><b>Nova</b>: X, Space or right click; on a phone the round button. It clears the bullets and hits everything in view.</p><p><b>Medals</b>: catch the next before the ring runs out, and each is worth more.</p><p><b>Menu</b>: Esc or P. <b>Gamepad</b>: stick, A Nova, Start menu.</p><p><b>F</b> fast forward. <b>L</b> next level.</p>' },
  },
});

/* ================= the quality: how many pixels are drawn, and what is left out, by what the device can keep up with
   dpr: pixels for each point of the screen, at most; sea: the same for the sea's own picture; aa: samples for smooth edges.
   On AUTO it starts high and steps down when the frame rate stays under 50 for a second and a half (under 40: at once). After 20 smooth seconds it tries one step up again; each time
   that turns out too much it waits twice as long before the next try. A phone in its low power mode draws 30 frames a second whatever
   it is given: when all the steps leave it at just that rate, they are taken back and the quality is left alone (one step alone does not tell: a screen
   shows 60 frames or 30, so a gain can stay unseen until the next) */
const QUALITY = [{ name: 'HIGH', dpr: 2, sea: 1, aa: 4, bloom: true }, { name: 'MEDIUM', dpr: 1.5, sea: 0.8, aa: 4, bloom: true }, { name: 'MEDIUM-', dpr: 1.25, sea: 0.65, aa: 2, bloom: true }, { name: 'LOW', dpr: 1, sea: 0.5, aa: 0, bloom: false }];
let quality = 0, Q = QUALITY[0], cpuT = 0;
const auto = { t: 0, n: 0, wait: 1, from: -1, held: false, slow: 0, good: 0, need: 20, up: false };
function setQuality(k) {
  quality = clamp(k, 0, QUALITY.length - 1); Q = QUALITY[quality]; Object.assign(auto, { t: 0, n: 0, wait: 1, slow: 0, good: 0 });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, Q.dpr)); composer.setPixelRatio(renderer.getPixelRatio());
  for (const t of [composer.renderTarget1, composer.renderTarget2]) if (t.samples !== Q.aa) { t.samples = Q.aa; t.dispose(); }
  resize(); if (opt.quality === 'auto') keep('autoQ', quality);
}
function autoQuality(dt) {
  if (opt.quality !== 'auto' || auto.held || SHOWROOM) return;
  if (dt >= 0.1) return; /* (a hitch, or the page was away) */
  if (auto.wait > 0) { auto.wait -= dt; return; }
  auto.t += dt; if (++auto.n < 45) return;
  const ms = auto.t / auto.n * 1000, at30 = ms > 31 && ms < 36; auto.t = auto.n = 0;
  if (ms <= 20 || !at30) auto.from = -1; else if (auto.from < 0) auto.from = quality; /* (from: where it began to draw just 30) */
  if (ms <= 20) {
    auto.slow = 0; auto.good = ms < 18 ? auto.good + ms * 0.045 : 0; if (quality > 0 && auto.good >= auto.need) { auto.up = true; setQuality(quality - 1); } return; }
  auto.good = 0; if (ms < 25 && ++auto.slow < 2) return;
  if (auto.up) { auto.up = false; auto.need = Math.min(160, auto.need * 2); }
  if (quality < QUALITY.length - 1) setQuality(quality + 1);
  else if (auto.from >= 0 && auto.from < quality) { const k = auto.from; auto.from = -1; auto.held = true; setQuality(k); }
}

/* ================= sizing, loop */
function resize() {
  const r = stage.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
  renderer.setSize(w, h, false); composer.setSize(w, h); bloom.resolution.set(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix(); hud.resize(); titleSize();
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
  if (waiting) { const t0 = performance.now(); lagRec.skip(); padInput(); if (waiting) { keepChunks(2); titleSound(); title3.frame(dt); composer.render(); } cpuT += performance.now() - t0; return; }
  const held = opt.paused; scoreFrame(held); if (held) lagRec.skip(); else lagRec.begin(now);
  const t0 = performance.now(); padInput();
  if (!held) { const n = stepsFor(dt) * (opt.fast ? 4 : 1); for (let k = 0; k < n; k++) if (!(B.hold && B.hold())) step(); lagRec.steps(n); }
  lagRec.mark('game');
  /* paused: the world stands still, so after a moment (the ground still being built) the picture is left alone until a key, a tap or a resize (as in the game) */
  if (!held || uiDirty) still = 0; else if (++still > 20) return;
  if (!held) autoQuality(dt);
  if (held) keepChunks(2); else groundWork(); lagRec.mark('ground'); draw();
  if (uiSteps > 0 || uiDirty) { uiDirty = false; drawUI(); } /* (once per step of the game, whatever the screen's rate) */
  lagRec.mark('ui'); lagRec.end();
  cpuT += performance.now() - t0;
}
/* start or stop a recording; stopped, its report opens in the menu */
function record() { if (lagRec.on) { lagRec.stop(); showFps(); menu.open('lag'); } else { lagRec.start(); fpsEl.hidden = false; if (menu.page) menu.close(); } }
/* (AUTO starts where it ended the last time, and is slower to try more: each change makes new pictures to draw into, which can be seen as a hitch) */
if (opt.quality === 'auto' && !SHOWROOM && +kept('autoQ') > 0) { setQuality(+kept('autoQ')); auto.need = 80; }
if (opt.quality !== 'auto' && !SHOWROOM) setQuality({ high: 0, medium: 1, low: 3 }[opt.quality]);
if (SHOWROOM) import('./showroom.js').then(m => m.default({ THREE, scene, camera, renderer, composer, bloom, stage, sun, hemi, get B() { return B; }, get water() { return water; }, loadEl, loadText, resize,
  playerModel, FORMS, STANDARD, planeKitFor, tankKitFor, tankBuild, tankHot, trainKitFor, trainBuild, boatKitFor, boatBuild, boatHot, defKitFor, defBuild, defHot, rvKitFor, rvBuild, rvHot, get models() { return opt.models; }, set models(m) { opt.models = m; }, lensMat, lensOff, carrierModel, aaMount, leviathan, setLook, M, atlas, actx, atlasTex, carrierLife, leviathanGuns, colossus, colossusGuns, fortBelts, hammer, hammerGuns, hammerDrive, castle, castleGuns, wolf, wolfFrame, sky, skyFrame, swingBuild, swingPose, smallKitFor, smallBuild, talonBuild, talonPose, troopBuild, troopPut, troopClear, troopSend, shotBuild, shotsPose, shotGain, mothBuild, mothPose, ravenBuild, ravenPose, CV_DT, playRoot, fire, smoke }));
else requestAnimationFrame(loop);
bootGame();

/* a test hook (tests/threejs-demo.mjs) */
window.__fv3 = { coastWar, LOW, ovMesh, drawUI, hits3, gunLit, flashes, get tune() { return tune3; }, get score() { return score; }, get reborn() { return reborn; }, city, goliath, gorge3, snow3, tower, woods, fortress, lights: () => [hemi.intensity, sun.intensity, night3.flash], covers, landing, broadside, lev3, colFilm, get tilt() { return tilt; }, tracks, convoy3, remains, night3, groundDamage, chargeU, chargeDim, halo, seenAt, targetY, heart, camera, tanks, defs, boats, trains, rvs, groundWork, land, canyon, chase, hAt, atlasTex, actx, kits: (n, k) => !!({ plane: planeKit, tank: tankKit, def: defKit })[n].get(k), rec: lagRec, stepsFor, opt, view, rig, chunks, cards, renderer, get B() { return B; }, get rail3() { return rail3; }, get castle3() { return castle3; }, get wolf3() { return wolf3; }, get sky3() { return sky3; }, swings, smalls, talons, talonItems, get troop3() { return troop3; }, get shots3() { return shots3; }, ov, BLOOM, get ally3() { return ally3; }, get tracer3() { return tracer3; }, troopMen, smoke, fire, ravens, docks, dustP, bloom, yards, castleAt, castleSpot, spots, get info() { return info; }, haze, wreck3, planes, get boss3() { return boss3; }, get fort3() { return fort3; }, wakes, novaMesh, get sandN() { return sandN; }, get ship() { return ship; }, get carrier3() { return carrier3; }, get water() { return water; }, get quality() { return quality; }, setQuality, autoQuality, setModels, sea, shoreField, makeWater, cvGuns, planes, wrecks, fire, tanks, boats, boatKitFor, planeKitFor, defs, defKitFor, rvs, rvKitFor, tankKitFor, trains, trainKitFor, camera, step: n => { for (let i = 0; i < n; i++) step(); }, startLevel, keepChunks, draw, drawUI, hud, menu, get frozen() { return frozen; } };
