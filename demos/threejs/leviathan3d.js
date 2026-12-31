/* Feuervogel 3D: the fight with the Iron Leviathan drawn (its rules: LEV in bridge.js): the ship at the size of each run; what is shot off it and how it looks then (torn turrets, guns hanging from their ports, holes in the
   deck, the tower and the funnels that fall over, small fires, smoke); the outlines of what stands in the ship's way; how near the sea is. All of it follows from B.lev(), so a wreck
   stays a wreck through every run. */
import * as THREE from 'three';
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => v < a ? a : v > b ? b : v, { PI } = Math, HOLES = 30;
const pic = (w, h, draw) => { const g = document.createElement('canvas'); g.width = w; g.height = h; draw(g.getContext('2d')); const t = new THREE.CanvasTexture(g); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
/* where shells have gone through the deck, in the order they appear: [x, z, size] */
const SPOTS = [[17, -40, 1], [-19, 8, 0.8], [8, 62, 0.9], [-14, -70, 1.1], [22, 30, 0.8], [-24, 48, 0.9], [25, -66, 0.9], [-9, 90, 0.8], [18, -90, 1], [-26, -36, 0.8], [15, 82, 0.7], [-17, 34, 1], [28, -10, 0.7], [-8, -98, 0.9], [20, 52, 1], [-27, -58, 0.8]];
export function createLeviathan(c) {
  const { X3, FLY, smoke, fire } = c, burnt = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0.15, side: THREE.DoubleSide }), charred = new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x5a5048, roughness: 1 }), V = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), P = new THREE.Vector3();
  let marks = null, was = 0;
  const DARK = f => [0.05 + f * 0.2, 0.046 + f * 0.19, 0.042 + f * 0.18, 0.72 * (1 - f) * Math.min(1, f * 7)], FLAME = f => [1.5 - f * 0.5, 0.72 - f * 0.5, 0.2 - f * 0.16, 0.75 * (1 - f)], STEAM = f => [0.3, 0.29, 0.28, 0.42 * (1 - f) * Math.min(1, f * 6)];
  /* the parts of one ship (main.js, leviathan): fallers, holes, close detail; the stubs of its guns are wrecks */
  function fit(o, mesh) {
    const K = o.K; o.falls = K.falls.map(({ geo, at }) => { const g = new THREE.Group(), m = mesh(geo, K.mat); g.position.set(...at); g.add(m); o.grp.add(g); return { g, m, at }; });
    o.detail = mesh(K.detail, K.mat); o.detail.castShadow = false; o.detail.visible = false; o.holes = new THREE.InstancedMesh(K.hole, burnt, HOLES); o.holes.count = 0; o.holes.frustumCulled = false; o.holes.receiveShadow = true; o.grp.add(o.holes);
    o.guns.forEach((g, i) => { const main = o.e.bp[i].k === 'main'; g.stub.geometry = main ? K.wreck.main : K.wreck.aa; g.stub.material = burnt; g.stub.scale.setScalar(main ? 1 : 1.15); g.stub.rotation.y = i * 2.3; g.stub.castShadow = g.stub.receiveShadow = true; });
    return o;
  }
  const at = (o, x, y, z) => o.grp.localToWorld(V.set(x, y, z));
  const FOAM = f => [0.88, 0.94, 0.97, 0.5 * (1 - f) * Math.min(1, f * 8)], BOIL = f => [0.8, 0.9, 0.95, 0.17 * (1 - f) * Math.min(1, f * 6)], HAZE = f => [0.8, 0.82, 0.82, 0.34 * (1 - f) * Math.min(1, f * 6)];
  /* (what is under water burns no more: steam and foam come up there) */
  const wet = (v, k) => { if (v.y > c.sea() - 1) return false; if (Math.random() < 0.3) smoke.add({ x: v.x + rnd(-4, 4), y: c.sea() + 1, z: v.z + rnd(-4, 4), vx: rnd(-0.1, 0.1), vy: rnd(0.02, 0.2), vz: rnd(-0.1, 0.1), life: rnd(40, 80), s0: 5 * k, s1: rnd(14, 24) * k, c: Math.random() < 0.6 ? FOAM : HAZE, drag: 0.97 }); return true; };
  function burn(o, x, y, z, k) { const v = at(o, x, y, z), s = Math.sqrt(o.grp.scale.x); if (wet(v, s)) return; fire.add({ x: v.x + rnd(-1.5, 1.5) * k * s, y: v.y + 3 * s, z: v.z + rnd(-1.5, 1.5) * k * s, vx: rnd(-0.05, 0.05), vy: rnd(0.08, 0.26), vz: rnd(-0.05, 0.05), life: rnd(14, 26), s0: rnd(7, 11) * k * s, s1: 3, c: FLAME, drag: 0.94 }); }
  function reek(o, x, y, z, k, col = DARK) { const v = at(o, x, y, z), s = Math.sqrt(o.grp.scale.x); if (v.y < c.sea() - 1) return; smoke.add({ x: v.x + rnd(-2, 2) * k, y: v.y + 4 * s, z: v.z + rnd(-2, 2) * k, vx: rnd(0.02, 0.2), vy: rnd(0.12, 0.3), vz: rnd(0.2, 0.6), life: rnd(60, 105), s0: rnd(6, 9) * k * s, s1: rnd(20, 30) * k * s, c: col, drag: 0.985 }); }
  /* a great fire: tongues of flame that climb, and light on what is round them; its smoke stands behind it, so that the flames are seen */
  const TONGUE = f => f < 0.25 ? [2.4, 1.5, 0.6, 0.9] : [2.2 - f, 0.95 - f * 0.75, 0.24 - f * 0.18, 1.15 * (1 - f)];
  function blaze(o, x, y, z, k, gf) { const v = at(o, x, y, z), s = k * Math.sqrt(o.grp.scale.x); if (wet(v, s)) return; for (let i = 0; i < 4; i++) fire.add({ x: v.x + rnd(-6, 6) * s, y: v.y + rnd(0, 4) * s, z: v.z + rnd(-6, 6) * s, vx: rnd(-0.12, 0.16), vy: rnd(0.4, 1.3), vz: rnd(-0.15, 0.15), life: rnd(16, 36), s0: rnd(9, 17) * s, s1: 3 * s, c: TONGUE, drag: 0.97, air: true });
    if (gf % 3 === 0) smoke.add({ x: v.x + rnd(-4, 4) * s, y: v.y + 22 * s, z: v.z - 12 * s, vx: rnd(0.05, 0.3), vy: rnd(0.3, 0.7), vz: rnd(-0.5, -0.1), life: rnd(90, 150), s0: 11 * s, s1: rnd(38, 56) * s, c: PALL, drag: 0.985, air: true }); if (gf % 7 === 0) c.flash(v.x + 224, v.z, v.y + 10, 1500, 10); }
  const PALL = f => [0.045 + f * 0.14, 0.042 + f * 0.13, 0.04 + f * 0.12, 0.7 * (1 - f) * Math.min(1, f * 5)];
  /* one frame of the ship o (main.js calls it after its guns are set) */
  function ship(o, w, gf) {
    const K = w.K, A = c.pose(K), fresh = gf !== was, tick = n => fresh && gf % n === 0; o.grp.scale.set(A.x, A.y, A.z); { const r = 1 + (A.x / A.y - 1) * A.lean /* (from above their height does not show, and made taller they would touch each other) */, q = A.x / A.z; if (o.fitKey !== r + q) { o.fitKey = r + q; o.guns.forEach((g, i) => { const m = o.e.bp[i].k === 'main' ? 1 : 1.15; g.m.grp.scale.set(m, m * r, m * q); g.stub.scale.set(m, m * r, m * q); }); } } /* (its guns stay round) */ o.detail.visible = K > 1.2; const hurt = 1 - w.left; o.K.mat.color.setScalar((1 - 0.42 * hurt) * (1 - 0.5 * clamp(w.dieT / 320, 0, 1)));
    /* the holes: more as it weakens, and one at every gun of its sides that is gone */
    let n = 0; const seat = (x, z, k, a) => { if (n < HOLES) o.holes.setMatrixAt(n++, M.compose(P.set(x, o.K.at(z) > 15 ? 9 : o.K.at(z) - 0.5, z), Q.setFromEuler(E.set(0, a, 0)), S.setScalar(k))); }, many = Math.min(SPOTS.length, Math.floor(hurt * 21)); for (let i = 0; i < many; i++) seat(SPOTS[i][0], SPOTS[i][1], SPOTS[i][2], i * 1.9);
    for (const q of w.sides) if (q.dead) seat(q.s * (o.K.half(c.B().SIDE.z[q.i]) - 4.5), c.B().SIDE.z[q.i], 0.8, q.i); if (o.holes.count !== n) { o.holes.count = n; } o.holes.instanceMatrix.needsUpdate = true; o.holes.visible = n > 0;
    /* the tower and the funnels: they lean when they are hit hard, and fall over to the side */
    [w.tower, ...w.funnels].forEach((q, i) => { const f = o.falls[i], side = (q.fall || 1) * (Math.cos(w.hd) >= 0 ? 1 : -1), t = q.dead ? clamp((gf - q.at) / 64, 0, 1) : 0, a = q.dead ? t * t * (i ? 1.42 : 1.3) + (t === 1 ? 0 : 0.03 * Math.sin(gf)) : q.hp < 0.55 ? 0.06 : 0; f.g.rotation.set(q.dead ? -0.12 * t : 0, q.dead ? 0.25 * t * side : 0, -side * a); f.g.position.y = f.at[1] - 3.4 * t * t; f.g.position.x = side * 3 * t * t; f.fell = t;
      /* standing between the eye and the player's ship, it is seen through */
      const past = w.run === 2 && !q.dead ? clamp((q.y - 335) / 40, 0, 1) : 0; if (past > 0) { f.ghost = f.ghost || Object.assign(o.K.mat.clone(), { transparent: true }); f.ghost.opacity = 1 - 0.75 * past; } f.m.material = q.dead ? charred : q.hit && gf & 2 ? c.hitMat : past ? f.ghost : o.K.mat;
      if (q.dead && t > 0.9 && !f.crash) { f.crash = true; for (let k = 0; k < 14; k++) reek(o, side * rnd(4, 24), 12, f.at[2] + rnd(-6, 6), 1.1); for (let k = 0; k < 16; k++) burn(o, side * rnd(3, 24), 12, f.at[2] + rnd(-5, 5), 1.2); }
      if (q.dead && tick(3)) { burn(o, 0, 14, f.at[2] + rnd(-3, 3), 0.9); } if (q.dead && tick(6)) reek(o, side * rnd(0, 14), 14, f.at[2], 0.9); });
    /* the funnels smoke: grey while they stand */
    if (tick(K > 2 ? 5 : 7)) w.funnels.forEach((q, i) => { if (!q.dead) reek(o, 0, 33.5, -16.5, 0.75, STEAM); });
    /* what was shot off burns low, and smokes; so do some of the holes */
    if (!w.dying || tick(2)) { w.guns.forEach((q, i) => { if (!q.dead) return; const p = o.e.bp[i], main = q.k === 'main', y = o.K.at(p.y) + 2, age = gf - q.at; if ((gf + i * 5) % (main ? 2 : 4) === 0 && fresh) burn(o, p.x, y, p.y, main ? 1.1 : 0.7); if ((gf + i * 7) % (age < 200 ? 3 : main ? 6 : 11) === 0 && fresh) reek(o, p.x, y, p.y, main ? 1 : 0.6); });
      w.sides.forEach((q, i) => { if (q.dead && fresh && (gf + i * 3) % 6 === 0) { const z = c.B().SIDE.z[q.i], x = q.s * (o.K.half(z) + 1); burn(o, x, 7, z, 0.7); if ((gf + i * 3) % 18 === 0) reek(o, x, 7, z, 0.6); } });
      if (many && fresh) { const i = gf % 20; if (i < many && i % 3 !== 1) { burn(o, SPOTS[i][0], 9.6, SPOTS[i][1], 0.8); if (i % 2 && gf % 40 < 20) reek(o, SPOTS[i][0], 9.6, SPOTS[i][1], 0.7); } } }
    /* beaten: it burns from end to end, the smoke stands high over it; foam boils along its sides as it settles, and where it has gone under */
    if (w.dying && fresh) { const T = w.sinkT || 0, low = clamp((T - 150) / 500, 0, 1); for (let i = 0; i < 5; i++) { const z = rnd(-104, 100), x = rnd(-0.85, 0.85) * o.K.half(z); burn(o, x, o.K.at(z) > 15 ? 10 : o.K.at(z) + 1, z, 1.6); if (i === 0) reek(o, x, 11, z, 1.6); }
      for (const [x, z] of [[10, -52], [-8, -84], [-7, 22], [6, 70]]) blaze(o, x, 12, z, 1.1 * Math.min(1, 0.4 + w.dieT / 120), gf + z);
      const edge = clamp((760 - T) / 200, 0, 1), k = Math.sqrt(o.grp.scale.x); if (T > 0 && T < 1040) for (let i = 0; i < 1 + 5 * low; i++) { const rim = Math.random() < edge * 0.75, z = rnd(-112, 114), q = rim ? (Math.random() < 0.5 ? -1 : 1) * rnd(0.98, 1.15) : rnd(-0.9, 0.9), v = at(o, q * o.K.half(z), 6, z); if (!rim && v.y > c.sea() + 2) continue; /* (along its sides, later wherever it has gone under) */
        smoke.add({ x: v.x + rnd(-8, 8), y: c.sea() + 5 * k, z: v.z + rnd(-8, 8), vx: rnd(-0.3, 0.3), vy: 0.02, vz: rnd(-0.3, 0.3), life: rnd(40, 110), s0: rnd(5, 9) * k, s1: rnd(20, 42) * k, c: rim ? FOAM : BOIL, drag: 0.97 }); } }
    was = gf;
  }
  /* the gun i of the side s: whole, or hanging broken out of its port. [how far out, how far down, how far round] */
  const broken = (w, s, i) => { const q = w && w.sides.find(q => q.s === s && q.i === i); return q && q.dead ? [-6 - (i % 3) * 2, 0.34 + (i % 4) * 0.07, (i % 2 ? 1 : -1) * (0.2 + (i % 3) * 0.14)] : null; };
  function build() {
    const flat = (map, o) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); m.renderOrder = o; m.frustumCulled = false; m.visible = false; return m; };
    const edge = round => pic(128, 128, x => { for (const [w, col, dash] of [[13, 'rgba(40,8,4,0.75)', []], [8, '#ff8a32', []], [8, '#2a1208', [11, 11]]]) { x.lineWidth = w; x.strokeStyle = col; x.setLineDash(dash); x.beginPath(); if (round) x.arc(64, 64, 57, 0, 7); else x.rect(7, 7, 114, 114); x.stroke(); } }), ci = edge(true); marks = [ci, ci].map(t => { const m = flat(t, 5.5); m.material.depthTest = true; return m; }); /* (the outline runs round what stands there, and is hidden behind it) */
  }
  /* a part of it blows up. n: how big (a gun of its side, a flak, a big turret or what stands on it, the whole ship): the fire, thrown the way it is open, sparks, a ring that runs out over ship and sea, and pieces that fly off, burning, and fall into the water;
     of a big turret the whole house goes up */
  const BITS = 56, bits = []; let chunks = null, waves = null;
  const BALL = f => f < 0.15 ? [2, 1.5, 0.9, 0.8] : [1.7 - f * 0.8, 0.8 - f * 0.65, 0.22 - f * 0.18, 0.95 * (1 - f)], BLAST = f => f < 0.2 ? [2.2, 1.6, 0.85, 0.95] : [2 - f * 0.9, 0.95 - f * 0.8, 0.3 - f * 0.24, 1.1 * (1 - f)], SPARK = f => [1.8, 1.2 - f * 0.6, 0.5 - f * 0.4, 1 - f], SOOT = f => [0.09 + f * 0.16, 0.08 + f * 0.15, 0.07 + f * 0.14, 0.8 * (1 - f) * Math.min(1, f * f * 14)]; /* (the soot comes after the fire, or it would hide it) */
  function stuff() { chunks = new THREE.InstancedMesh(new THREE.BoxGeometry(2, 0.5, 1.3), new THREE.MeshStandardMaterial({ color: 0x2c2a28, roughness: 0.9 }), BITS); chunks.frustumCulled = false; chunks.count = 0; chunks.castShadow = true;
    const ring = pic(128, 128, x => { const g = x.createRadialGradient(64, 64, 30, 64, 64, 62); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.8, 'rgba(255,200,130,0.12)'); g.addColorStop(0.94, 'rgba(255,240,215,0.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }); waves = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: ring, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); m.renderOrder = 6.5; m.frustumCulled = false; m.visible = false; m.userData.t = 99; return m; }); }
  function event(e) {
    if (!chunks) stuff(); const n = e.n, k = Math.sqrt(e.K) * [0.8, 0.9, 1.2, 2][n - 1], X = X3(e.x), Y = e.up ? FLY : 16, Z = e.wy, w = c.B().lev && c.B().lev(), a = w && e.side ? w.hd + (e.side > 0 ? 0 : PI) : 0, u = e.side ? Math.cos(a) : 0, v = e.side ? Math.sin(a) : 0, lots = [16, 20, 44, 80][n - 1];
    c.flash(e.x, e.wy, Y + 16, [2600, 3000, 7000, 12000][n - 1], [12, 12, 26, 44][n - 1]);
    for (let i = 0; i < lots; i++) { const q = rnd(0, 7), s = rnd(0.2, n > 2 ? 2.6 : 1.5) * k; fire.add({ x: X + rnd(-4, 4) * k, y: Y + rnd(0, 5), z: Z + rnd(-4, 4) * k, vx: Math.cos(q) * s * 0.7 + u * rnd(0.4, 3) * k, vy: rnd(0.2, n > 2 ? 3 : 1.6), vz: Math.sin(q) * s * 0.7 + v * rnd(0.4, 3) * k, life: rnd(16, n > 2 ? 46 : 30), s0: rnd(5, 11) * k, s1: rnd(9, 18) * k, c: BLAST, drag: 0.91, air: true }); }
    for (let i = 0; i < [3, 4, 11, 24][n - 1]; i++) { const q = rnd(0, 7), d = rnd(0, 7) * k; fire.add({ x: X + Math.cos(q) * d + u * 6, y: Y + rnd(2, 8), z: Z + Math.sin(q) * d + v * 6, vx: Math.cos(q) * 0.5 * k + u, vy: rnd(0.3, 1.1), vz: Math.sin(q) * 0.5 * k + v, life: rnd(18, n > 2 ? 40 : 26), s0: rnd(16, 24) * k, s1: rnd(30, 46) * k, c: BALL, drag: 0.93, air: true }); } /* (the ball of fire) */
    for (let i = 0; i < lots / 2; i++) { const q = rnd(0, 7), s = rnd(1.4, 4.2) * k; fire.add({ x: X, y: Y + 3, z: Z, vx: Math.cos(q) * s + u * 2, vy: rnd(0.8, 3.6), vz: Math.sin(q) * s + v * 2, life: rnd(24, 48), s0: 2.4 * k, s1: 0.6, c: SPARK, drag: 0.965, rise: -0.08, air: true }); }
    for (let i = 0; i < lots / 2; i++) { const q = rnd(0, 7), s = rnd(0.1, 1.1) * k; smoke.add({ x: X + rnd(-6, 6) * k, y: Y + rnd(0, 10), z: Z + rnd(-6, 6) * k, vx: Math.cos(q) * s + u, vy: rnd(0.2, 1), vz: Math.sin(q) * s + v, life: rnd(80, 150), s0: rnd(7, 12) * k, s1: rnd(24, 42) * k, c: SOOT, drag: 0.965, rise: 0.003, air: true }); }
    if (n > 1) { const m = waves.reduce((p, q) => q.userData.t > p.userData.t ? q : p); Object.assign(m.userData, { t: 0, r: [0, 30, 64, 150][n - 1] * Math.sqrt(e.K), n: n > 2 ? 30 : 20 }); m.position.set(X, FLY - 2, Z); }
    const throwOff = (size, up, out) => { if (bits.length >= BITS) return; const q = rnd(0, 7), s = rnd(0.5, 1) * out; bits.push({ x: X, y: Y + 4, z: Z, vx: Math.cos(q) * s + u * 1.4, vy: rnd(0.7, 1) * up, vz: Math.sin(q) * s + v * 1.4, a: rnd(0, 7), b: rnd(0, 7), va: rnd(-0.3, 0.3), vb: rnd(-0.3, 0.3), s: size * k * (e.up ? 1.3 : 1) }); };
    for (let i = 0; i < [4, 6, 14, 26][n - 1]; i++) throwOff(rnd(0.8, 2.2), 3, 1.6); if (e.part === 'main') throwOff(5.5, 3.6, 0.7);
  }
  function fly(root, sc) { if (!chunks) return; if (chunks.parent !== root) root.add(chunks, ...waves); const gf = c.info().gf, n = clamp(gf - blown, 0, 6); blown = gf; const sea = c.sea();
    for (const q of bits) for (let i = 0; i < n && !q.gone; i++) { q.vy -= 0.075; q.x += q.vx; q.y += q.vy; q.z += q.vz; q.a += q.va; q.b += q.vb; if (gf % 2 === 0 && q.s > 1.6) { fire.add({ x: q.x, y: q.y, z: q.z, vx: 0, vy: 0.05, vz: 0, life: 12, s0: 2.2 * Math.sqrt(q.s), s1: 1, c: FLAME, drag: 0.9, air: true }); smoke.add({ x: q.x, y: q.y, z: q.z, vx: 0, vy: 0.05, vz: 0, life: rnd(30, 50), s0: 2.4 * Math.sqrt(q.s), s1: 9, c: SOOT, drag: 0.95, air: true }); } if (q.y < sea) { q.gone = true; if (q.s > 5) c.splashAt(q.x + 224, q.z, 12, sea); else if (q.s > 2.5) for (let k = 0; k < 4; k++) smoke.add({ x: q.x + rnd(-2, 2), y: sea + 1, z: q.z + rnd(-2, 2), vx: rnd(-0.15, 0.15), vy: rnd(0.3, 0.9), vz: rnd(-0.15, 0.15), life: rnd(18, 30), s0: 3, s1: 9, c: FOAM, drag: 0.94, rise: -0.04 }); } }
    for (let i = bits.length - 1; i >= 0; i--) if (bits[i].gone) bits.splice(i, 1); chunks.count = bits.length; chunks.visible = bits.length > 0; bits.forEach((q, i) => chunks.setMatrixAt(i, M.compose(P.set(q.x, q.y, q.z), Q.setFromEuler(E.set(q.a, q.b, 0)), S.setScalar(q.s)))); if (bits.length) chunks.instanceMatrix.needsUpdate = true;
    for (const m of waves) { const d = m.userData; if (d.t < 99) d.t += n; const f = d.t / (d.n || 1); m.visible = f < 1; if (m.visible) { m.scale.setScalar(6 + d.r * (1 - (1 - f) ** 2.4)); m.material.opacity = 0.8 * (1 - f) ** 1.3; } } }
  let blown = 0;
  /* is it the run over the deck (and the way there), for which the view leans forward? */
  const over = () => { const w = c.B().lev && c.B().lev(); return !!w && w.run === 2 && w.dieT < c.B().LEV.die; }; /* (beaten, the view comes upright again for the medals) */
  function frame(root) {
    const w = c.B().lev && c.B().lev(), i = c.info(), gf = i.gf, sc = i.scroll; fly(root, sc); if (!w) { if (marks) for (const m of marks) m.visible = false; c.near(1); return; }
    if (!marks) build(); if (marks[0].parent !== root) root.add(...marks); c.near(w.low);
    [w.tower, ...w.funnels].forEach((q, k) => { const m = marks[k]; m.visible = (w.st === 'deck' || w.st === 'side') && !q.dead && !w.dying && q.y > -10; if (!m.visible) return; m.position.set(X3(q.x), FLY, q.y - sc); m.scale.set((q.hw + 2) * 64 / 60, 1, (q.hh + 2) * 64 / 60); m.material.opacity = 0.62 + 0.3 * Math.sin(gf * 0.16); });
  }
  return { fit, ship, frame, event, over, broken, reset() { bits.length = 0; for (const m of waves || []) m.userData.t = 99; }, warm() { if (!marks) build(); if (!chunks) stuff(); return [...marks, chunks, ...waves]; }, get marks() { return marks; }, get bits() { return bits.length; } };
}
