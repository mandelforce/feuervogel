/* Feuervogel 3D: the climb up the Tower of Ravenhold drawn (its rules: TOW in bridge.js; its models: models-tower.js). While the castle is flown over the tower stands upright behind it and the view leans forward. Then the
   plane pulls up: castle, valley and tower turn together through a right angle about the plane (tipped), until up the tower is up the screen. From there on the tower turns under the plane as it flies round it (phi), the
   valley sinks away, and the sky turns with it: a storm low down, a bank of cloud to break through, evening light above. */
import * as THREE from 'three';
import { FOOT } from './hill.js';
import { sectionKit, deckKits, wheelKit, partKits, ravenKit, radiusAt, SECTION, HIGH, WING, HEAD, HEART } from './models-tower.js';
import { castleMats } from './models-castle.js';
const { PI, sin, cos } = Math, TAU = PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, rnd = (a, b) => a + Math.random() * (b - a);
const col = h => new THREE.Color(h), pic = (w, h, draw) => { const g = document.createElement('canvas'); g.width = w; g.height = h; draw(g.getContext('2d')); const t = new THREE.CanvasTexture(g); t.colorSpace = THREE.SRGBColorSpace; return t; };
/* the sky by height: its colour at the horizon, half way, overhead; the light; how much of the storm and of the evening there is */
const SKY = [{ h: 0, lo: 0xa8bfd4, mid: 0x7f98b4, hi: 0x4c6a8e, sun: 0xfff0d8, pow: 2.5, gold: 0 }, { h: 1500, lo: 0x7f8fa4, mid: 0x5d6f88, hi: 0x3a4c68, sun: 0xe8ecf6, pow: 2.3, gold: 0 }, { h: 2450, lo: 0xa9b0ba, mid: 0x8c96a6, hi: 0x6a7890, sun: 0xf0ece4, pow: 2.3, gold: 0.1 }, { h: 2800, lo: 0xf2b27a, mid: 0xb98aa0, hi: 0x4a5c9c, sun: 0xffc890, pow: 3.1, gold: 1 }, { h: 9000, lo: 0xf2b27a, mid: 0xb98aa0, hi: 0x4a5c9c, sun: 0xffc890, pow: 3.1, gold: 1 }].map(o => ({ ...o, lo: col(o.lo), mid: col(o.mid), hi: col(o.hi), sun: col(o.sun) }));
const TOP_AT = 2800, PATTERN = [1, 0, 2, 1, 0, 1, 2, 0, 1, 0, 2, 1, 0, 2, 1], BASE = -8;
const LOOKS = { hill: { at: 47 * PI / 180, fov: 54, wide: 206 }, /* (up the hill: the castle looms ahead) */ lead: { at: 47 * PI / 180, fov: 58, wide: 196 }, climb: { at: 27 * PI / 180, fov: 50, wide: 204 }, raven: { at: 20 * PI / 180, fov: 48, wide: 214 } };
export function createTower(c) {
  const { X3, FLY, smoke, fire, scene, groundRoot, playRoot } = c; let S = null, st = 'none', kept = null, tick = -1, sunk = 0, seenJ = [], T = new THREE.Matrix4(), turnBack = new THREE.Matrix3();
  const m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), V = new THREE.Vector3(), tipRoot = new THREE.Group(); tipRoot.matrixAutoUpdate = false;
  const mesh = (g, m, par, sh = true) => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = sh; par.add(q); return q; };
  const solid = (K, M, par) => { const L = []; if (K.stone) L.push([mesh(K.stone, M.stone, par), M.stone, M.hitS]); if (K.iron) L.push([mesh(K.iron, M.iron, par), M.iron, M.hitI]); if (K.glow) mesh(K.glow, M.glow, par, false); return L; };
  const burnt = new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x55483e, roughness: 1 });
  /* the sky: a dome round the eye, turned as the world is */
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1500, 40, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false, uniforms: { uR: { value: new THREE.Matrix3() }, uPhi: { value: 0 }, uLo: { value: col(0) }, uMid: { value: col(0) }, uHi: { value: col(0) }, uGold: { value: 0 }, uWhite: { value: 0 }, uAlt: { value: 0 }, uT: { value: 0 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vD; uniform mat3 uR; uniform float uPhi, uGold, uWhite, uAlt, uT; uniform vec3 uLo, uMid, uHi;
      float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + vec2(1., 1.)), f.x), f.y); }
      float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * n2(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
      float loopF(float az, float y, float k, float s){ float u = az / 6.2831853; float w = smoothstep(.88, 1., u); return mix(fbm(vec2(u * k + s, y)), fbm(vec2((u - 1.) * k + s, y)), w); }
      void main(){ vec3 d = normalize(uR * vD); float e = asin(clamp(d.y, -1., 1.)), az = mod(atan(d.x, -d.z) + uPhi + 9.424778, 6.2831853);
        vec3 c = mix(uLo, uMid, smoothstep(0., .42, e)); c = mix(c, uHi, smoothstep(.34, 1.15, e));
        /* the clouds: torn storm cloud, or long lit bars in the evening */
        float cl = loopF(az, e * 5. + uT * .004, 11., 3.), bar = loopF(az, e * 15., 6., 11.); float storm = smoothstep(.42, .72, cl) * (1. - uGold); c = mix(c, uMid * .62, storm * .75); c += vec3(.16) * smoothstep(.66, .85, cl) * (1. - uGold);
        c = mix(c, vec3(1.0, .66, .47), uGold * smoothstep(.52, .74, bar) * smoothstep(.85, .1, e) * .8);
        /* the evening sun, low on one side */
        float da = abs(az - 2.2); float g = exp(-(da * da * 3. + (e - .2) * (e - .2) * 9.)); c += uGold * vec3(.9, .42, .12) * g * .8; c += uGold * vec3(3., 2., 1.) * smoothstep(.052, .04, length(vec2(da, e - .2)));
        /* the mountains, three ranges, sinking as one climbs */
        float low = -uAlt * .34; for (int i = 0; i < 3; i++) { float f = float(i), r = low + .15 - f * .085 + (.17 - f * .03) * (abs(loopF(az, f * 3.7, 13. + f * 6., f * 17.) * 2. - 1.) * -1.3 + .75); float in_ = smoothstep(r + .004, r - .004, e); vec3 rock = mix(uLo * .74, vec3(.10, .15, .15), .32 + f * .3); rock = mix(rock, vec3(.86, .9, .95) * (uLo + .15), smoothstep(-.045, -.004, e - r) * step(.5, n2(vec2(az * 90., e * 130.)) + .22 - f * .2)); c = mix(c, rock, in_ * (1. - smoothstep(.75, .95, uAlt))); }
        /* above the clouds: a sea of them, lit from the side */
        float sea = smoothstep(.80, .95, uAlt) * smoothstep(.06, -.03, e + .05 * (cl - .5)); float b = loopF(az, e * 16., 30., 5.); c = mix(c, mix(vec3(.55, .42, .55), vec3(1.05, .78, .6), smoothstep(.3, .7, b) * (.5 + .5 * g)), sea);
        c = mix(c, vec3(.8, .81, .83), uWhite); gl_FragColor = vec4(c, 1.); }` })); dome.frustumCulled = false; dome.renderOrder = -100; dome.visible = false;
  /* a curtain of fire: a sheet whose flames run from its foot (v = 0) */
  const flameMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uOn: { value: 0 } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vU; uniform float uT, uOn; float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + vec2(1., 1.)), f.x), f.y); }
      void main(){ float v = vU.y / max(uOn, .02), x = abs(vU.x - .5) * 2.; float n = n2(vec2(vU.x * 5., vU.y * 9. - uT * 7.)) * .6 + n2(vec2(vU.x * 11., vU.y * 21. - uT * 13.)) * .4; float a = smoothstep(1., .55, x + (n - .5) * .9) * smoothstep(1., .86, v + (n - .5) * .16); if (uOn < .98) a *= .8; vec3 c = mix(vec3(.55, .07, .01), vec3(1.15, .5, .12), smoothstep(.3, .95, a * (.45 + n * .8))); gl_FragColor = vec4(c * a, a); }` });
  const chev = pic(128, 64, x => { x.lineJoin = 'round'; for (const [w, k] of [[20, 'rgba(50,8,4,0.8)'], [11, '#ffffff']]) { x.lineWidth = w; x.strokeStyle = k; x.beginPath(); x.moveTo(14, 14); x.lineTo(64, 48); x.lineTo(114, 14); x.stroke(); } });
  const flat = (map, o) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); m.renderOrder = o; m.frustumCulled = false; m.visible = false; return m; };
  function build() {
    if (S) return S; const M = castleMats(), root = new THREE.Group(), spin = new THREE.Group(), body = new THREE.Group(); root.matrixAutoUpdate = false; root.add(spin); spin.add(body); S = { M, root, spin, body, secs: [], decks: {}, parts: [], arrows: [], hints: [], rocks: [], puffs: [] };
    const KT = [0, 1, 2].map(sectionKit); for (let i = 0; i * SECTION < TOP_AT; i++) { const g = new THREE.Group(), h = i * SECTION, r = radiusAt(h + 100) / 100; solid(KT[PATTERN[i % PATTERN.length]], M, g); g.position.y = h + BASE; g.scale.set(r, 1, r); g.rotation.y = i * 0.13; body.add(g); S.secs.push({ g, h }); }
    const DK = deckKits(), D = c.B().TOW.decks; for (const [k, d] of [['guns', D[0]], ['hangar', D[1]], ['wheel', D[2]], ['crown', D[3]]]) { const g = new THREE.Group(), L = solid(DK[k], M, g); g.position.y = k === 'crown' ? TOP_AT + 26 : d.h; body.add(g); S.decks[k] = { g, L, h: d.h }; }
    /* the foot of the tower: a stepped rock of stone on which it stands */
    { const f = new THREE.Group(), q = DK.guns; for (const [s, y] of [[1.28, 14], [1.14, 46]]) { const m = mesh(q.stone, M.stone, f); m.scale.set(s, 1.5, s); m.position.y = y; } body.add(f); S.foot = f; }
    /* the two wheels, their curtains of fire */
    const WK = wheelKit(); S.wheels = [-1, 1].map(s => { const g = new THREE.Group(); solid(WK, M, g); g.position.y = D[2].h + s * 26; body.add(g); const L = s < 0 ? 215 : 190, sheets = [0, PI].flatMap(a => [0, 1].map(k => { const w = k ? 20 : 26, geo = new THREE.PlaneGeometry(w, L, 1, 12).translate(0, L / 2, 0); if (s < 0) geo.rotateZ(PI); if (!k) geo.rotateY(PI / 2); geo.translate(0, s * 8, k ? 142 : 144).rotateY(a); const m = mesh(geo, flameMat, g, false); m.renderOrder = 7; return m; })); return { g, sheets, s }; });
    const PK = partKits(); S.ventMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1, 0.25) }); S.PK = PK;
    for (const q of c.B().TOW.plan) { if (q.d === 3) { S.parts.push(null); continue; } const piv = new THREE.Group(), g = new THREE.Group(), live = new THREE.Group(), dead = new THREE.Group(); piv.add(g); g.add(live, dead); piv.position.y = q.h; g.position.z = { cas: 134, door: 129, taa: 128, vent: 119 }[q.k]; body.add(piv); const o = { q, piv, g, live, dead, skins: [] };
      if (q.k === 'cas') { o.skins.push(...solid(PK.cas, M, live)); o.gun = new THREE.Group(); live.add(o.gun); o.skins.push(...solid(PK.casBarrel, M, o.gun)); solid(PK.casDead, { ...M, iron: burnt }, dead); }
      if (q.k === 'door') { o.skins.push(...solid(PK.door, M, live)); o.leaves = [-1, 1].map(s => { const l = new THREE.Group(); l.position.x = s * 13.3; l.scale.x = s; live.add(l); o.skins.push(...solid(PK.leaf, M, l)); return l; }); solid(PK.doorDead, { ...M, iron: burnt }, dead); }
      if (q.k === 'taa') { o.skins.push(...solid(PK.taa, M, live)); o.gun = new THREE.Group(); live.add(o.gun); o.skins.push(...solid(PK.taaGun, M, o.gun)); solid(PK.taaDead, { ...M, iron: burnt }, dead); }
      if (q.k === 'vent') { o.skins.push(...solid(PK.vent, M, live)); mesh(PK.ventGlow, S.ventMat, live, false); solid(PK.ventDead, { ...M, iron: burnt }, dead); }
      dead.visible = false; S.parts.push(o); }
    /* the raven */
    const RK = ravenKit(), rv = new THREE.Group(), bird = new THREE.Group(); rv.add(bird); const part = (geo, par, m = M.iron) => { const q = mesh(geo, m, par); S.birdSkin.push(q); return q; }; S.birdSkin = []; part(RK.body, bird); const tail = new THREE.Group(); tail.position.set(0, -42, -7); part(RK.tail, tail); bird.add(tail);
    const head = new THREE.Group(); head.position.set(0, HEAD[1] + 4, 9); head.scale.setScalar(1.35); { const g = new THREE.Group(); g.quaternion.set(0, Math.SQRT1_2, Math.SQRT1_2, 0); head.add(g); part(RK.head, g); S.eyeMat = new THREE.MeshBasicMaterial({ vertexColors: true }); mesh(RK.eyes, S.eyeMat, g, false); } /* (it looks the way it flies: down the tower) */ bird.add(head); const wings = [1, -1].map(s => { const w = new THREE.Group(), f = new THREE.Group(); w.position.set(s * WING[0], WING[1], WING[2]); w.scale.x = s; w.add(f); part(RK.wing, f); bird.add(w); return { w: f, s }; });
    S.heartMat = new THREE.MeshBasicMaterial({ color: 0xffffff }); const heart = mesh(RK.heart, S.heartMat, bird, false); heart.position.set(...HEART); const cage = new THREE.Group(); cage.position.set(HEART[0], HEART[1], HEART[2] - 2); part(RK.cage, cage); bird.add(cage);
    const guns = c.B().TOW.plan.filter(q => q.k === 'wing').map(q => { const g = new THREE.Group(); g.position.set(q.x, q.y, 12); const L = [mesh(RK.gun, M.iron, g)]; L[0].rotation.x = -PI / 2; bird.add(g); return { g, m: L[0], q }; }); S.raven = { rv, bird, head, tail, wings, heart, cage, guns }; rv.rotation.order = 'YXZ'; rv.visible = false;
    for (let i = 0; i < 3; i++) S.arrows.push(flat(chev, 7.2)); for (let i = 0; i < 6; i++) S.hints.push(flat(chev, 7.2));
    const rockGeo = new THREE.IcosahedronGeometry(1, 1), P = rockGeo.attributes.position; for (let i = 0; i < P.count; i++) { V.fromBufferAttribute(P, i); const k = 0.72 + 0.4 * Math.abs(sin(V.x * 5 + V.y * 9 + V.z * 7)); P.setXYZ(i, V.x * k, V.y * k, V.z * k); } rockGeo.computeVertexNormals(); S.rockMat = new THREE.MeshStandardMaterial({ color: 0x9b958b, roughness: 0.95, flatShading: true });
    for (let i = 0; i < 9; i++) { const m = mesh(rockGeo, S.rockMat, new THREE.Group()); m.parent.remove(m); m.visible = false; S.rocks.push({ m, w: flat(chev, 7.2) }); }
    for (let i = 0; i < 30; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: c.cloud, transparent: true, depthWrite: false, fog: false })); s.renderOrder = 1; s.visible = false; S.puffs.push({ s, th: rnd(0, TAU), h: -999, r: 200, z: 200, k: 1 }); }
    return S;
  }
  const sky = { lo: col(0), mid: col(0), hi: col(0), sun: col(0), pow: 2.4, gold: 0, white: 0 };
  function skyAt(h) { let i = 0; while (i < SKY.length - 2 && h > SKY[i + 1].h) i++; const a = SKY[i], b = SKY[i + 1], u = ss(a.h, b.h, h); for (const k of ['lo', 'mid', 'hi', 'sun']) sky[k].copy(a[k]).lerp(b[k], u); sky.pow = lerp(a.pow, b.pow, u); sky.gold = lerp(a.gold, b.gold, u); sky.white = 0.94 * ss(2400, 2560, h) * (1 - ss(2640, 2800, h)); return sky; }
  /* the world turned about the plane: a: how far, f: how far it has flown on, up: how far it has climbed */
  function tipped(zp, a, f, up) { return T.makeTranslation(0, FLY, zp).multiply(m1.makeRotationX(-a)).multiply(m1.makeTranslation(0, -FLY - up, -(zp - f))); }
  function take() { /* what stands on the ground goes with it */
    kept = [...playRoot.children].filter(o => (o.isGroup || (o.isMesh && !o.isInstancedMesh)) && !c.stays(o) && o.position.y < 24 && Math.abs(o.position.z) > 1); for (const o of kept) tipRoot.add(o); }
  const blackSmoke = f => [0.09, 0.085, 0.09, 0.66 * (1 - f) * Math.min(1, f * 6)], dust = f => [0.55, 0.5, 0.45, 0.5 * (1 - f) * Math.min(1, f * 5)], flame = f => [1.9 - f * 0.6, 0.85 - f * 0.6, 0.2 - f * 0.16, 0.8 * (1 - f)];
  function setup() { build(); if (S.root.parent !== scene) { scene.add(S.root, dome, tipRoot, S.raven.rv, ...S.arrows, ...S.hints, ...S.rocks.flatMap(r => [r.m, r.w]), ...S.puffs.map(p => p.s)); } }
  function stand(wy) { S.root.matrix.copy(T).multiply(m2.makeTranslation(0, 0, wy)); S.root.matrixWorldNeedsUpdate = true; groundRoot.matrixAutoUpdate = false; groundRoot.matrix.copy(T); groundRoot.matrixWorldNeedsUpdate = true; tipRoot.matrix.copy(T); tipRoot.matrixWorldNeedsUpdate = true; turnBack.setFromMatrix4(T).transpose(); dome.material.uniforms.uR.value.copy(turnBack); }
  function reset() { st = 'none'; sunk = 0; if (S) { for (const o of [S.root, dome, tipRoot, S.raven.rv, ...S.arrows, ...S.hints, ...S.rocks.flatMap(r => [r.m, r.w]), ...S.puffs.map(p => p.s)]) scene.remove(o); for (const p of S.puffs) p.h = -999; } tipRoot.clear(); kept = null; dome.visible = false; T.identity(); groundRoot.matrix.identity(); groundRoot.matrixAutoUpdate = true; groundRoot.visible = true; c.fog(null); }
  let far = null, wyT = 0, last = null;
  /* one frame. Returns true while the climb owns the picture (no ground, no water) */
  function frame() {
    const B = c.B(), i = c.info(), gf = i.gf, sc = i.scroll, A = B.towAhead && B.towAhead(), w = B.tow && B.tow(), fresh = gf !== tick; tick = gf;
    if (!A && !w) { if (st === 'climb' || st === 'after') { st = 'after'; if (last) paint(last, i, fresh); return true; } if (st !== 'none') reset(); return false; }
    if (A && !w) { if (A.y < -2420) return false; if (st === 'none') { st = 'ahead'; setup(); } wyT = A.wy; T.identity(); stand(wyT); S.spin.rotation.y = 0; S.raven.rv.visible = false; dome.visible = true; dome.position.copy(c.camera.position); light(0, 0, gf, 0.0); for (const p of S.parts) if (p) p.piv.visible = true; cull(-300, HIGH); pose(null, gf); return false; }
    if (st !== 'climb') { setup(); st = 'climb'; take(); far = null; c.castleGone(); }
    last = w; paint(w, i, fresh); return true;
  }
  function light(h, phi, gf, k) { const s = skyAt(h), u = dome.material.uniforms; u.uLo.value.copy(s.lo); u.uMid.value.copy(s.mid); u.uHi.value.copy(s.hi); u.uGold.value = s.gold; u.uWhite.value = s.white; u.uAlt.value = clamp(h / HIGH, 0, 1); u.uPhi.value = phi; u.uT.value = gf; c.fog(s, k); }
  function cull(lo, hi) { for (const q of S.secs) q.g.visible = q.h + SECTION > lo && q.h < hi; for (const q of Object.values(S.decks)) q.g.visible = q.h + 120 > lo && q.h - 120 < hi; S.foot.visible = lo < 120; }
  function pose(w, gf) {
    flameMat.uniforms.uT.value = gf / 60; const hot = w && w.st === 'deck' && w.n === 2 && w.arms.length ? w.arms[0].hot : 0; flameMat.uniforms.uOn.value = Math.max(hot, w && w.n === 2 && w.st === 'deck' ? 0.06 : 0);
    S.wheels.forEach((q, k) => { q.g.rotation.y = w ? w.wheel + k * PI / 2 : k * PI / 2; q.sheets.forEach((s, j) => { const a = (j < 2 ? 0 : PI) + q.g.rotation.y - (w ? w.phi : 0); s.visible = hot > 0.01 && cos(a) > 0.45 && !(w.cold && j > 1); }); q.g.visible = S.decks.wheel.g.visible; });
    S.parts.forEach((o, k) => { if (!o) return; const p = w && w.parts[k], q = o.q; o.piv.visible = o.piv.visible && S.decks[['guns', 'hangar', 'wheel'][q.d]].g.visible; o.piv.rotation.y = q.th + (q.k === 'vent' && w ? w.counter : 0); if (!o.piv.visible) { o.piv.visible = true; if (!S.decks[['guns', 'hangar', 'wheel'][q.d]].g.visible) { o.piv.visible = false; } } if (!p) { o.live.visible = true; o.dead.visible = false; return; }
      o.live.visible = !p.dead; o.dead.visible = p.dead; const hit = p.hit > 0 && gf & 2; if (o.hit !== hit) { o.hit = hit; for (const [m, a, b] of o.skins) m.material = hit ? b : a; } const kick = p.kick ? clamp(1 - (gf - p.kick) / 14, 0, 1) : 0; if (o.gun) { o.gun.position.z = -7 * kick; if (q.k === 'cas') o.gun.rotation.x = 0.25; } if (o.leaves) o.leaves.forEach((l, s) => { l.position.x = (s ? 1 : -1) * (13.3 + 25 * p.open); }); });
  }
  function paint(w, i, fresh) {
    const gf = i.gf, sc = i.scroll, B = c.B(), TW = B.TOW, H = c.view.H, zp = TW.row - w.sc0, X0 = zp - wyT, u = w.st === 'tip' ? clamp(w.t / TW.tip, 0, 1) : 1, e = u * u * (3 - 2 * u); tipped(zp, PI / 2 * e, (X0 - TW.axis) * ss(0, 0.9, u), (w.wy0 - zp - 36) * Math.pow(u, 1.7));
    if (st === 'after') { sunk += fresh ? 2 + sunk * 0.012 : 0; } else sunk = w.fall ? Math.pow(w.fall / 40, 2) * 9 : 0;
    stand(wyT); S.spin.rotation.y = -w.phi; S.spin.position.y = -sunk; S.spin.rotation.x = -Math.min(0.12, sunk * 0.0002); S.spin.position.x = w.fall || st === 'after' ? 2.2 * sin(gf * 1.9) * Math.exp(-sunk / 600) : 0; S.root.visible = sunk < 2600;
    groundRoot.visible = tipRoot.visible = w.st === 'tip'; dome.visible = true; dome.position.copy(c.camera.position);
    const h = Math.max(0, w.wy0 - (H * 0.4 - sc)), hh = w.st === 'tip' ? h * e : h; light(hh, w.phi, gf, u); cull(w.st === 'tip' ? -300 : h - 420 + sunk, h + 1500 + sunk); pose(w, gf); raven(w, gf, sc, fresh);
    /* what burns: decks that are done with, parts shot off; the falling tower's dust */
    const put = (th, hy, r, f) => { V.set(sin(th) * r, hy, cos(th) * r).applyMatrix4(S.spin.matrixWorld); if (V.y > -150 && V.z + sc < H + 40 && V.z + sc > -260) f(V); }, reek = (v, k, cc = blackSmoke) => smoke.add({ x: v.x + rnd(-4, 4), y: v.y + 3, z: v.z, vx: rnd(-0.1, 0.1), vy: rnd(0.05, 0.3), vz: rnd(-0.9, -0.4), life: rnd(50, 95), s0: 7 * k, s1: rnd(20, 32) * k, c: cc, drag: 0.985 }), burn = (v, k) => fire.add({ x: v.x + rnd(-5, 5) * k, y: v.y + 2, z: v.z + rnd(-3, 3), vx: rnd(-0.1, 0.1), vy: rnd(0.05, 0.3), vz: rnd(-0.7, -0.2), life: rnd(16, 30), s0: rnd(8, 13) * k, s1: 2, c: flame, drag: 0.95 });
    if (fresh) { w.parts.forEach((p, k) => { if (!p.dead || p.d === 3 || w.fall > 60) return; const a = p.th + (p.k === 'vent' ? w.counter : 0); if (cos(a - w.phi) < 0.05) return; if ((gf + k * 3) % 5 === 0) put(a, p.h, p.r + 4, v => burn(v, p.k === 'door' ? 1.6 : 1)); if ((gf + k * 7) % 11 === 0) put(a, p.h + 6, p.r + 6, v => reek(v, p.k === 'door' ? 1.3 : 0.9)); });
      if (w.fall || (st === 'after' && sunk < 2600)) for (let k = 0; k < 4; k++) put(w.phi + rnd(-1.3, 1.3), h + rnd(-260, 330) + sunk, 105, v => (k ? reek(v, 2.2, dust) : burn(v, 2)));
      if (w.st === 'climb' && gf % 9 === 0) put(w.phi + rnd(-1.2, 1.2), h + 330, 112, v => reek(v, 0.7, dust)); }
    /* rocks, and where they will come down */
    S.rocks.forEach((r, k) => { const o = st === 'after' ? null : w.rocks[k]; r.m.visible = !!o && o.t >= 42; r.w.visible = !!o && o.t < 50; if (!o) return; r.m.position.set(X3(o.x), FLY, o.y - sc); r.m.scale.setScalar(o.r * 1.15); r.m.rotation.set(o.a, o.a * 0.7, o.id); r.w.position.set(X3(o.x), FLY, 34 + (o.t % 14) * 0.7 - sc); r.w.scale.set(o.r, 1, o.r * 0.5); r.w.material.color.setRGB(1, 0.5, 0.18); r.w.material.opacity = 0.5 + 0.4 * sin(gf * 0.4); if (fresh && o.t < 42 && gf % 3 === 0) smoke.add({ x: X3(o.x) + rnd(-8, 8), y: FLY - 8, z: 6 - sc, vx: rnd(-0.1, 0.1), vy: 0, vz: rnd(0.4, 1.2), life: rnd(20, 40), s0: 4, s1: 12, c: dust, drag: 0.97 }); });
    /* round which side the next target is */
    S.hints.forEach((m, k) => { const s = k < 3 ? -1 : 1, on = w.hint === s && st !== 'after'; m.visible = on; if (!on) return; const p = (gf / 8 - (k % 3)) % 3; m.position.set(s * (70 + (k % 3) * 10), FLY, 240 - sc); m.rotation.y = s * PI / 2; m.scale.set(14, 1, 7); m.material.color.setRGB(1, 0.72, 0.25); m.material.opacity = p >= 0 && p < 1.4 ? 1 : 0.35; });
    S.arrows.forEach((m, k) => { const q = w.warn; m.visible = !!q && st !== 'after'; if (!m.visible) return; const p = (q.t / 6 - k) % 4; m.position.set(X3(q.x), FLY, 190 + k * 60 - sc); m.scale.set(26, 1, 13); m.material.color.setRGB(1, 0.3, 0.12); m.material.opacity = p >= 0 && p < 2 ? 1 : 0.35; });
    clouds(w, h, sc, H, fresh, u);
  }
  /* clouds that hang round the tower: they pass, and turn with it. None before the plane */
  function clouds(w, h, sc, H, fresh, u) {
    const thick = ss(2380, 2560, h) * (1 - ss(2700, 2860, h)); S.puffs.forEach((p, k) => { const y = w.wy0 - p.h + sc; if (p.h < 0 || y > H + 170 || y < -900) { p.h = p.h < 0 ? w.wy0 + sc - rnd(-700, H) : w.wy0 + sc + rnd(300, 800); p.th = rnd(0, TAU); p.r = rnd(150, 480); p.z = rnd(110, 260); p.k = rnd(0.35, 0.8); }
      const a = p.th - w.phi, x = sin(a) * p.r, up = cos(a) * p.r - TW_AXIS, front = ss(-20, -70, up); p.s.visible = u > 0.5 && (k < 13 || thick > 0.05 || h > 2700); p.s.position.set(x, FLY + up, y - sc); p.s.scale.set(p.z * (1 + thick), p.z * 0.6 * (1 + thick), 1); p.s.material.opacity = p.k * front * (0.5 + 0.5 * thick) * ss(0.5, 1, u); p.s.material.color.copy(sky.lo).lerp(WHITE, 0.35 + 0.3 * (1 - sky.gold)); });
  }
  const WHITE = col(0xffffff), TW_AXIS = 140;
  function raven(w, gf, sc, fresh) {
    const R = w.raven, q = S.raven, y = R.free ? R.y : w.wy0 - 2960 + sc; q.rv.visible = st !== 'after' && (w.n === 3 || w.wy0 + sc > 2300) && y < 640 && !(w.dying && w.dying < 30); if (!q.rv.visible) return;
    const dep = 100; q.rv.position.set(R.x, FLY - dep, y - sc); q.rv.rotation.set(-PI / 2 - (w.fall ? w.fall * 0.004 : 0), PI, 0); /* (head down the screen, its back to the eye) */ q.bird.rotation.set(0, w.fall ? w.fall * 0.012 : 0, (R.lean || 0) * 0.5 + (w.fall ? w.fall * 0.01 : 0));
    const fan = R.fan ? clamp(1 - Math.abs(gf - R.fan - 45) / 45, 0, 1) : 0, beat = R.free ? 0.42 * sin(gf * 0.13) : 0.1 * sin(gf * 0.045) - 0.18 + 0.5 * fan;
    for (const o of q.wings) { o.w.rotation.y = -beat; o.w.rotation.z = -0.35 * fan + 0.05 * sin(gf * 0.03) - (w.fall ? Math.min(0.9, w.fall * 0.01) : 0); } q.head.rotation.set(0.16 * sin(gf * 0.021) + 0.2, 0.25 * sin(gf * 0.017), 0); q.tail.rotation.x = 0.1 * sin(gf * 0.05);
    const hit = w.parts.some(p => p.k === 'wing' && p.hit > 0), open = R.free; q.guns.forEach((g, j) => { const p = w.parts.find(x => x.k === 'wing' && x.i === j); g.g.visible = !p.dead; g.m.material = p.hit > 0 && gf & 2 ? S.M.hitI : S.M.iron; const kick = p.kick ? clamp(1 - (gf - p.kick) / 14, 0, 1) : 0; const x0 = -p.x0, s = Math.sign(x0), a = q.wings[s > 0 ? 0 : 1], ry = a.w.rotation.y * s; g.g.position.set(s * WING[0] + (x0 - s * WING[0]) * cos(ry), p.y0, 15 - (x0 - s * WING[0]) * sin(ry) - 5 * kick); if (p.dead && fresh && gf % 5 === j) { V.set(x0, p.y0, 12); q.bird.localToWorld(V); fire.add({ x: V.x, y: V.y, z: V.z, vx: rnd(-0.2, 0.2), vy: 0.1, vz: rnd(-0.8, -0.2), life: rnd(14, 26), s0: 9, s1: 2, c: flame, drag: 0.95 }); if (gf % 10 === j) smoke.add({ x: V.x, y: V.y, z: V.z, vx: rnd(-0.1, 0.1), vy: 0.1, vz: rnd(-1.1, -0.5), life: rnd(40, 70), s0: 5, s1: 20, c: blackSmoke, drag: 0.985 }); } });
    const flash = w.fall && (gf >> 2) & 1; for (const m of S.birdSkin) m.material = flash ? S.M.hitI : S.M.iron; const b = (open ? 1.25 + 0.4 * sin(gf * 0.2) : 0.35); S.heartMat.color.setRGB(1.7 * b, 0.36 * b, 0.1 * b); q.cage.visible = !open; S.eyeMat.color.setScalar(open ? 1.5 : 1);
    if (R.free && fresh && gf % 3 === 0 && !w.fall) { const s = gf % 2 ? 1 : -1; fire.add({ x: R.x + s * rnd(60, 105), y: FLY - dep, z: y - sc - rnd(10, 40), vx: 0, vy: 0, vz: -rnd(0.3, 0.9), life: rnd(14, 24), s0: 5, s1: 1, c: flame, drag: 0.96 }); }
  }
  /* where the tower's wall is, for blasts */
  function hAt(x) { const a = Math.abs(x - 224); return a < 100 ? FLY - TW_AXIS + Math.sqrt(12100 - a * a) : -140; }
  return { dome, frame, reset, hAt, build, get up() { return st === 'climb' || st === 'after'; }, get st() { return st; }, look() { const A = c.B().towAhead && c.B().towAhead(); if (st === 'climb') return last && last.n === 3 ? LOOKS.raven : last && last.st === 'tip' && last.t < 70 ? LOOKS.lead : LOOKS.climb; if (st === 'after') return LOOKS.raven; return A && A.breach && A.y > -760 ? LOOKS.lead : A && c.B().hill() > FOOT - 190 ? LOOKS.hill : null; }, get S() { return S; } };
}
