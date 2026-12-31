/* Feuervogel 3D: The Landing drawn (its rules: LAND in bridge.js, its ground: coast.js). The landing craft with the men in them, the two heavy guns in the chalk, the lane a shell is about to take (it lies at the flying
   height and shows exactly what kills), the shell, the columns of water, the cliff coming down for good, the ring under the Shadow Wing. */
import * as THREE from 'three';
import { slabBox } from './coast3d.js';
import { craftParts, bigGeo } from './beach3d.js';
import { KIND, casemateGeo, gunGeo, chalkGeo, splitGeo, surfaceMat } from './casemate3d.js';
import { h2 } from './landform.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, lin = h => new THREE.Color(h).toArray(), mul = (k, f) => k.map(v => v * f);
const CHALK = f => [0.86, 0.84, 0.77, 0.62 * (1 - f) * Math.min(1, f * 8)], CHALK2 = f => [0.7, 0.67, 0.59, 0.8 * (1 - f)], SPRAY = f => [0.86, 0.93, 0.95, 0.85 * (1 - f)], BLACK = f => [0.09, 0.085, 0.08, 0.5 * (1 - f) * Math.min(1, f * 5)], FLAME = f => [1, 0.62 - 0.4 * f, 0.18, 0.9 * (1 - f)], GLARE = f => [1.7, 1.25, 0.65, 1 - f], DUST = f => [0.5, 0.42, 0.31, 0.45 * (1 - f)];
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const flat = (map, order) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); m.renderOrder = order; m.frustumCulled = false; m.visible = false; return m; };

export function createLanding(c) {
  const { X3, FLY, W, hAt, smoke, fire } = c, boats = new Map(), anew = c.canyon ? c.canyon.renewer({ chunks: c.chunks, GW: c.GW, settle: c.settle }) : null; let K = null, guns = [], last = 0, lanes, shells, ring, good, shade;
  /* what a boat carries is what is seen in it. A landing craft: six ranks of two men, wide pale helmets, packs, rifles over the shoulder; every rank that has gone ashore is gone from it (ranks: how many are left, the foremost go first).
     A big craft: its deck lies open from bow to bridge, and the tanks on it are the very ones that will drive off (deckOf) */
  const SMALL = 1.35, rankZ = i => -8.6 + i * 2.75;
  function small(open, ranks) {
    const B = craftParts(open, false), T = B.T, HELM = lin(0xb9a878), RIM = lin(0xe6d9ae), COAT = lin(0x8f7a4c), PACK = lin(0x5d5a34), GUN = lin(0x1c1a18); B.as(KIND.plain);
    for (let i = 6 - ranks; i < 6; i++) for (const s of [-1, 1]) { const x = s * 1.75 + 0.3 * (h2(i, s + 2) - 0.5), z = rankZ(i) + 0.4 * (h2(i, s + 5) - 0.5), t = 0.85 + 0.3 * h2(i, s + 8), a = 0.5 * (h2(i, s + 9) - 0.5); T.lump(x, 1.8, z, 1.2, 1.7, mul(COAT, 0.6 * t), mul(COAT, t), i + s, x, 0, z, 0); slabBox(T, x - 0.7, 2.2, z + 0.75, x + 0.7, 3.6, z + 1.45, mul(PACK, 0.8), PACK); T.rod([x - 0.75, 3.7, z + 1.1], [x + 0.75, 3.7, z + 1.1], 0.32, 0.32, mul(COAT, 1.15), 5); T.rod([x, 4.05, z], [x, 4.2, z], 1.2, 1.16, mul(RIM, t), 10); T.lump(x, 4.15, z, 0.92, 0.8, mul(HELM, 0.75 * t), mul(HELM, t), i + 3, x, 3.6, z, 0); T.rod([x + s * 0.95, 3.2, z + 1.1], [x + s * (1.15 + a), 4.7, z - 1.7], 0.18, 0.13, GUN, 4); }
    return B.geo();
  }
  /* the tanks still on a big craft's deck */
  function deckOf(m, b) { const spots = c.B().LAND.deck[b.full]; if (!m.userData.tanks) m.userData.tanks = spots.map(([x, z]) => { const g = new THREE.Group(), t = c.tankModel(); g.add(t.grp); g.position.set(x, 1 + t.under, z); g.rotation.y = Math.PI; m.add(g); return g; }); m.userData.tanks.forEach((g, i) => { g.visible = i >= b.full - b.load; }); }
  function kit() {
    if (K) return K;
    const mat = surfaceMat();
    K = { mat, small: [small(false, 6), ...[0, 1, 2, 3, 4, 5, 6].map(n => small(true, n)), small(false, 0)], big: [bigGeo(false), bigGeo(true)] };
    const lane = canvas(256, 64, g => { g.fillStyle = 'rgba(255,50,15,0.20)'; g.fillRect(0, 0, 256, 64); g.fillStyle = 'rgba(50,8,4,0.75)'; g.fillRect(0, 0, 256, 7); g.fillRect(0, 57, 256, 7); g.fillStyle = '#ff5a26'; g.fillRect(0, 1.5, 256, 3.6); g.fillRect(0, 58.9, 256, 3.6); g.lineJoin = 'round'; for (const x of [38, 166]) for (const [w, s] of [[12, 'rgba(50,8,4,0.45)'], [6, '#ff9a4a']]) { g.lineWidth = w; g.strokeStyle = s; g.beginPath(); g.moveTo(x, 17); g.lineTo(x + 20, 32); g.lineTo(x, 47); g.stroke(); } });
    lanes = [0, 1].map(() => { const t = lane.clone(); t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; return flat(t, 7); });
    shells = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(2.5, 12, 4, 10).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.1, 0.5), toneMapped: false })); m.renderOrder = 7.5; m.visible = m.frustumCulled = false; return m; });
    /* how far the Wing's aim is spoilt: a green disc that grows in the ring, a whole green ring when the tank is saved */
    good = flat(canvas(128, 128, g => { g.fillStyle = 'rgba(70,255,190,0.34)'; g.beginPath(); g.arc(64, 64, 56, 0, TAU); g.fill(); for (const [w, s] of [[13, 'rgba(6,50,38,0.8)'], [7, '#7dffd6']]) { g.lineWidth = w; g.strokeStyle = s; g.beginPath(); g.arc(64, 64, 55, 0, TAU); g.stroke(); } }), 7.3);
    ring = flat(canvas(128, 128, g => { g.fillStyle = 'rgba(255,50,15,0.25)'; g.beginPath(); g.arc(64, 64, 56, 0, TAU); g.fill(); for (const [w, s] of [[11, 'rgba(50,8,4,0.75)'], [6, '#ff5a26']]) { g.lineWidth = w; g.strokeStyle = s; g.beginPath(); g.arc(64, 64, 56, 0, TAU); g.stroke(); for (let k = 0; k < 4; k++) { const a = k * TAU / 4, C = Math.cos(a), S = Math.sin(a); g.beginPath(); g.moveTo(64 + C * 34, 64 + S * 34); g.lineTo(64 + C * 54, 64 + S * 54); g.stroke(); } } }), 7.2);
    /* the Shadow Wing's shadow, seen before it is: a broad swept wing, soft at the edges */
    shade = flat(canvas(256, 256, g => { g.filter = 'blur(3px)'; g.fillStyle = '#05070c'; g.beginPath(); g.moveTo(128, 44); g.lineTo(150, 84); g.lineTo(246, 158); g.lineTo(240, 182); g.lineTo(168, 152); g.lineTo(146, 192); g.lineTo(128, 172); g.lineTo(110, 192); g.lineTo(88, 152); g.lineTo(16, 182); g.lineTo(10, 158); g.lineTo(106, 84); g.closePath(); g.fill(); }), 6.2);
    return K;
  }
  const BIG = 1.4; /* a gun in the chalk: a concrete front let into the cliff, the dark embrasure, a long barrel with its brake; above, the block of chalk that is cracked through */
  function gunBuild(g) {
    const root = new THREE.Group(), base = new THREE.Mesh(casemateGeo(g.s || 1), surfaceMat()); base.castShadow = base.receiveShadow = true; root.add(base);
    const gun = new THREE.Mesh(gunGeo(), surfaceMat()); gun.castShadow = gun.receiveShadow = true; gun.position.set(0, 7, 0); root.add(gun);
    /* the chalk: three blocks leaning out over the gallery, dark splits between them that widen */
    const slabs = [[-12, 13, 0.02], [1, 14, -0.03], [14, 12, 0.05]].map(([x, w, a], i) => { const m = new THREE.Mesh(chalkGeo(w, i + (g.s > 0 ? 3 : 0)), surfaceMat()); m.castShadow = m.receiveShadow = true; m.position.set((g.cx - g.x) / BIG + x * 1.15, 17, -12); m.rotation.z = a; m.userData = { x: m.position.x, a, i }; root.add(m); return m; });
    const split = new THREE.Mesh(splitGeo([[-6.4, 1], [8.7, 2]]), K.mat); root.add(split);
    split.position.x = (g.cx - g.x) / BIG; root.scale.setScalar(BIG); return { root, gun, slabs, split, base, kick: 0, fall: -1 };
  }
  function reset() { for (const m of boats.values()) m.removeFromParent(); boats.clear(); for (const g of guns) g.root.removeFromParent(); guns = []; if (anew) anew.clear(); if (K) for (const m of [...lanes, ...shells, ring, good, shade]) m.visible = false; }
  const put = (P, n, f) => { for (let k = 0; k < n; k++) P.add(f(k)); };

  function event(e) {
    kit(); const i = c.info(), X = X3(e.x || 0), y = e.k === 'Lbolt' ? 0 : Math.max(0.4, hAt(clamp(e.x || 0, 0, W), e.wy || 0)), o = guns[e.i];
    if (e.k === 'Lfire' && o) { o.kick = 1; const a = e.a, dx = Math.cos(a), dz = Math.sin(a), mx = o.root.position.x + dx * 48, mz = o.root.position.z + dz * 48; c.flash(mx + W / 2, mz, 14, 5200, 18); put(fire, 12, () => ({ x: mx + rnd(-2, 2), y: 9, z: mz + rnd(-2, 2), vx: dx * rnd(0.6, 3), vy: rnd(0, 0.4), vz: dz * rnd(0.6, 3), life: rnd(9, 18), s0: rnd(9, 16), s1: 4, c: GLARE, drag: 0.86, air: true })); put(smoke, 18, k => ({ x: mx, y: 8, z: mz, vx: dx * rnd(0.4, 1.8) + rnd(-0.7, 0.7), vy: rnd(0.1, 0.5), vz: dz * rnd(0.4, 1.8) + rnd(-0.5, 0.5), life: rnd(40, 80), s0: 5, s1: rnd(14, 26), c: k % 3 ? CHALK : BLACK, drag: 0.94, air: true })); }
    else if (e.k === 'Lcol') { c.splashAt(e.x, e.wy, 15); put(fire, 34, k => { const a = rnd(TAU), s = rnd(0.05, 0.45); return { x: X + Math.cos(a) * 3, y: 1, z: e.wy + Math.sin(a) * 3, vx: Math.cos(a) * s, vy: rnd(1.1, 3), vz: Math.sin(a) * s, life: rnd(34, 58), s0: rnd(4, 8), s1: rnd(7, 13), c: SPRAY, drag: 0.965, rise: -0.075, air: true }; }); }
    else if (e.k === 'Lsink') { c.splashAt(e.x, e.wy, e.big ? 22 : 13); }
    else if (e.k === 'Lmuz') { c.flash(e.x, e.wy, y + 8, 900, 6); put(fire, 3, () => ({ x: X, y: y + 7, z: e.wy, vx: rnd(-0.4, 0.4), vy: 0.1, vz: rnd(-0.4, 0.4), life: 8, s0: 6, s1: 2, c: GLARE, drag: 0.85, air: true })); }
    else if (e.k === 'Lhit') { c.flash(e.x, e.wy, y + 8, 1500, 9); put(fire, 7, () => { const a = rnd(TAU), s = rnd(0.3, 1.2); return { x: X, y: y + 8, z: e.wy, vx: Math.cos(a) * s, vy: rnd(0.2, 0.9), vz: Math.sin(a) * s, life: rnd(9, 18), s0: rnd(4, 9), s1: 1.5, c: GLARE, drag: 0.88, air: true }; }); put(smoke, 6, () => ({ x: X + rnd(-4, 4), y: y + 7, z: e.wy + rnd(-4, 4), vx: rnd(-0.4, 0.4), vy: rnd(0.2, 0.6), vz: rnd(-0.4, 0.4), life: rnd(30, 60), s0: 4, s1: 14, c: BLACK, drag: 0.95, air: true })); }
    else if (e.k === 'Lcrack' && o) { put(smoke, 14, () => ({ x: X + rnd(-18, 18), y: rnd(12, 22), z: e.wy + rnd(2, 14), vx: rnd(-0.3, 0.3), vy: rnd(-0.2, 0.3), vz: rnd(0.2, 1), life: rnd(36, 70), s0: rnd(3, 6), s1: rnd(12, 20), c: CHALK, drag: 0.95, rise: -0.02, air: true })); }
    else if (e.k === 'Lgun') { put(fire, 10, () => ({ x: X + rnd(-9, 9), y: rnd(6, 13), z: e.wy + rnd(0, 10), vx: rnd(-0.5, 0.5), vy: rnd(0.2, 0.9), vz: rnd(0.4, 1.6), life: rnd(20, 40), s0: rnd(12, 22), s1: 30, c: FLAME, drag: 0.92, air: true })); }
    else if (e.k === 'Lbolt') { put(fire, 16, k => { const u = k / 15, sz = i.scroll; return { x: X3(e.x + (e.tx - e.x) * u) + rnd(-1, 1), y: FLY * (1 - u) + 4, z: (e.y - sz) * (1 - u) + e.wy * u, vx: 0, vy: 0, vz: 0, life: rnd(8, 15), s0: 6, s1: 2, c: GLARE, drag: 0.9, air: true }; }); }
    else if (e.k === 'Lcliff') { c.flash(e.x, e.wy, 24, 5200, 26); if (o) { o.fall = 0; o.t0 = i.gf; }
      /* the land itself: the cliff behind the gun gone, a fan of rubble over what stood before it */
      const gx = e.x, gy = e.wy; if (c.canyon && c.canyon.land) { c.canyon.pit(gx, gy, 30); anew.add(c.canyon.dig(gx - 56, gy - 44, gx + 56, gy + 46, (x, wy, h) => { const dx = Math.abs(x - gx) + 5 * Math.sin(wy * 0.21 + x * 0.1), dn = wy - gy; if (dx > 54) return h; const side = 1 - ss(32, 52, dx), lump = 1.7 * Math.sin(x * 0.7) * Math.sin(wy * 0.6 + x * 0.2) + 1.2 * Math.sin(x * 0.31 + wy * 0.43); const want = dn < -30 + dx * 0.4 ? h : (15.5 - (dn + 30) * 0.2) * side + 2 * (1 - side) + lump * side; return dn > 42 - dx * 0.5 ? h : dn < 0 ? Math.min(h, h * (1 - side) + want * side) : Math.max(h, want * (1 - ss(18, 42, dn + dx * 0.4))); }, c.renderer)); }
      c.groundDamage(gx, gy + 14, 30, true);
      put(smoke, 90, k => { const a = rnd(-0.2, Math.PI + 0.2), s = rnd(0.4, 3); return { x: X + rnd(-40, 40), y: rnd(3, 22), z: gy + rnd(-10, 14), vx: Math.cos(a) * s, vy: rnd(0, 0.7), vz: Math.sin(a) * s, life: rnd(70, 150), s0: rnd(7, 13), s1: rnd(24, 44), c: k % 4 ? CHALK : CHALK2, drag: 0.955, air: true }; });
      put(smoke, 60, () => { const s = rnd(0.8, 2.6); return { x: X + rnd(-38, 38), y: rnd(12, 24), z: gy + rnd(-14, 4), vx: rnd(-0.9, 0.9), vy: rnd(0.2, 1.4), vz: s, life: rnd(30, 55), s0: rnd(2, 4.5), s1: rnd(1.5, 3), c: () => [0.8, 0.78, 0.71, 1], drag: 0.985, rise: -0.07, air: true }; }); }
  }

  function frame(seen) {
    const w = c.B().landing && c.B().landing(), i = c.info(), gf = i.gf, fresh = gf !== last, sc = i.scroll; last = gf; if (!w) { if (K && (boats.size || guns.length)) reset(); return null; } kit(); const root = c.root(); if (ring.parent !== root) root.add(ring, good, shade, ...lanes, ...shells);
    if (anew) anew.step();
    /* boats */
    const here = new Set(); for (const b of w.boats) { here.add(b.id); const open = b.k === 'land' && b.t > 14, geo = b.big ? K.big[open ? 1 : 0] : K.small[b.k === 'back' && b.t > 30 ? 8 : open || b.load < 6 ? 1 + b.load : 0]; let m = boats.get(b.id); if (!m) { m = new THREE.Mesh(geo, K.mat); m.castShadow = m.receiveShadow = true; root.add(m); boats.set(b.id, m); } if (m.geometry !== geo) m.geometry = geo; if (b.big) deckOf(m, b); else m.scale.setScalar(SMALL);
      const s = b.k === 'sunk' ? clamp(b.t / 200, 0, 1) : 0; m.position.set(X3(b.x), 0.6 + Math.sin(gf * 0.06 + b.tx) * 0.35 * (b.k === 'go' || b.k === 'sail' ? 1 : 0) - s * s * (b.big ? 14 : 9), b.wy); m.rotation.set((b.k === 'go' || b.k === 'sail' ? Math.sin(gf * 0.05 + b.tx) * 0.03 - 0.03 : 0) + s * 0.5, b.h, s * 0.45 * (b.tx % 2 ? 1 : -1));
      if (fresh && b.k === 'sunk' && b.t < 210 && gf % 3 === 0) { smoke.add({ x: X3(b.x) + rnd(-3, 3), y: 4, z: b.wy + rnd(-6, 6), vx: 0.12, vy: rnd(0.3, 0.6), vz: -0.05, life: rnd(60, 100), s0: 5, s1: 18, c: BLACK, drag: 0.985 }); if (b.t < 130) fire.add({ x: X3(b.x) + rnd(-3, 3), y: 3, z: b.wy + rnd(-7, 7), vx: 0, vy: 0.25, vz: 0, life: 14, s0: 6, s1: 1, c: FLAME, drag: 0.9 }); }
      if (fresh && (b.k === 'go' || b.k === 'sail') && gf % 4 === 0) for (const q of [-1, 1]) smoke.add({ x: X3(b.x) + q * (b.big ? 20 : 5.4), y: 0.6, z: b.wy - (b.big ? 32 : 14), vx: q * 0.28, vy: 0.12, vz: 0.05, life: 26, s0: 1.6, s1: 5, c: SPRAY, drag: 0.95 }); }
    for (const [id, m] of boats) if (!here.has(id)) { m.removeFromParent(); boats.delete(id); }
    /* the guns and their lanes */
    if (guns.length !== w.guns.length) { for (const g of guns) g.root.removeFromParent(); guns = w.guns.map(gunBuild); guns.forEach((o, k) => { const g = w.guns[k]; o.root.position.set(X3(g.x), 0, g.wy); root.add(o.root); }); }
    w.guns.forEach((g, k) => { const o = guns[k], on = Math.abs(g.wy + sc - i.H / 2) < 420; o.root.visible = on; const L = lanes[k], S = shells[k]; L.visible = S.visible = false; if (!on) return;
      o.kick *= fresh ? 0.9 : 1; o.gun.rotation.y = Math.PI / 2 - g.a; o.gun.position.set(-Math.cos(g.a) * o.kick * 7, 7, -Math.sin(g.a) * o.kick * 7); for (const [m, h] of [[o.gun, g.hit], ...o.slabs.map(q => [q, g.chit])]) { m.material.emissive.setRGB(0.55, 0.42, 0.25); m.material.emissiveIntensity = h > 0 ? 0.75 : 0; }
      if (g.out === 'cliff') { if (fresh && o.fall >= 0 && o.fall < 60) { o.fall++; for (const m of o.slabs) { const u = o.fall; m.position.y -= 0.02 * u + 0.1; m.position.z += 0.55 + m.userData.i * 0.08; m.rotation.x += 0.045; } o.gun.position.y -= o.fall * 0.3; if (o.fall > 14) { o.gun.visible = o.base.visible = false; } } o.split.visible = false; if (o.fall >= 60 || gf - (o.t0 || 0) > 75) o.root.visible = false; if (o.fall > 14) o.gun.visible = o.base.visible = false; }
      else { const cr = g.crack; o.slabs.forEach((m, q) => { m.position.x = m.userData.x + (q - 1) * cr * 1.1 + (g.chit > 0 && fresh ? rnd(-0.3, 0.3) : 0); m.position.z = -12 + cr * 1.6; m.rotation.x = cr * 0.07; }); o.split.scale.set(1 + cr * 0.05, 1, 1 + cr * 0.1);
        if (g.out) { o.gun.rotation.x = 0.22; if (fresh && gf % 4 === 0) { smoke.add({ x: o.root.position.x + rnd(-6, 6), y: 10, z: g.wy + 4, vx: 0.15, vy: rnd(0.35, 0.65), vz: rnd(0, 0.15), life: rnd(80, 130), s0: 7, s1: 24, c: BLACK, drag: 0.985, air: true }); fire.add({ x: o.root.position.x + rnd(-7, 7), y: 6, z: g.wy + 2, vx: 0, vy: 0.3, vz: 0.05, life: rnd(12, 20), s0: 8, s1: 2, c: FLAME, drag: 0.9, air: true }); } }
        else if (fresh && cr && gf % (cr > 1 ? 7 : 16) === 0) smoke.add({ x: o.root.position.x + rnd(-17, 17), y: 15, z: g.wy + 2, vx: rnd(-0.1, 0.1), vy: -0.15, vz: 0.3, life: 40, s0: 2, s1: 8, c: CHALK, drag: 0.96, air: true }); }
      if ((g.k === 'turn' && g.t > 14 || g.k === 'lock' || g.k === 'fire') && !g.out) { const lock = g.k !== 'turn', u = g.k === 'turn' ? ss(14, 60, g.t) : 1, a = g.k === 'fire' ? g.s : 0, len = Math.max(1, g.L * (g.k === 'turn' ? 0.35 + 0.65 * u : 1) - a), md = a + len / 2, dx = Math.cos(g.a), dz = Math.sin(g.a); L.visible = true; L.position.set(X3(g.mx + dx * md), FLY, g.my + dz * md - sc); L.rotation.y = -g.a; L.scale.set(len, 1, 2 * c.B().LAND.hw); L.material.map.repeat.set(len / 88, 1); L.material.map.offset.x = -gf * (lock ? 0.05 : 0.02); L.material.opacity = !lock ? 0.2 + 0.25 * u : (g.k === 'lock' && g.t > 34 && (gf >> 2) & 1) ? 0.6 : 1; }
      if (g.k === 'fire') { S.visible = true; S.position.set(X3(g.mx + Math.cos(g.a) * g.s), FLY, g.my + Math.sin(g.a) * g.s - sc); S.rotation.y = Math.PI / 2 - g.a; if (fresh) smoke.add({ x: S.position.x, y: FLY - 2, z: S.position.z, vx: 0, vy: 0, vz: 0, life: 26, s0: 4, s1: 9, c: CHALK, drag: 0.9, air: true }); } });
    /* the Allies' tanks */
    for (const t of w.tanks) { const dead = t.k === 'dead'; seen.add(t.id); c.tankFrame({ id: t.id, tank: dead ? 'allyD' : 'ally', x: t.x, wy: t.wy, hdT: t.h, ta: t.ta, turDead: false, hit: 0, moving: !dead && !t.still }); if (!fresh) continue; const X = X3(t.x), y = hAt(t.x, t.wy);
      if (dead) { if (gf % 5 === t.i % 5) { smoke.add({ x: X + rnd(-2, 2), y: y + 9, z: t.wy, vx: 0.12, vy: rnd(0.35, 0.6), vz: -0.05, life: rnd(60, 100), s0: 4, s1: 17, c: BLACK, drag: 0.985, air: true }); fire.add({ x: X + rnd(-3, 3), y: y + 8, z: t.wy + rnd(-3, 3), vx: 0, vy: rnd(0.15, 0.35), vz: 0, life: rnd(10, 18), s0: 5, s1: 1, c: FLAME, drag: 0.9, air: true }); } }
      else if (t.hp < 3 && gf % (t.hp < 2 ? 5 : 11) === 0) smoke.add({ x: X + rnd(-2, 2), y: y + 9, z: t.wy + 5, vx: 0.1, vy: rnd(0.3, 0.5), vz: 0, life: rnd(40, 70), s0: 2.5, s1: 10, c: BLACK, drag: 0.98, air: true }); /* (hit, not lost) */
      else if (!t.still && gf % 5 === t.i % 5) smoke.add({ x: X + rnd(-7, 7), y: y + 1.5, z: t.wy + 12, vx: 0, vy: 0.12, vz: 0.1, life: 34, s0: 3, s1: 9, c: DUST, drag: 0.97, air: true }); }
    shade.visible = !!w.shadow; if (shade.visible) { shade.position.set(X3(w.shadow.x), 12, w.shadow.wy); shade.rotation.y = w.shadow.a; shade.scale.set(380, 1, 290); shade.material.opacity = 0.85; }
    ring.visible = !!w.mark && w.mark.x !== undefined; if (ring.visible) { const u = clamp(w.mark.t / c.B().LAND.mark, 0, 1), R = c.B().LAND.bomb * 64 / 56 * (1.35 - 0.35 * ss(0, 0.5, u)); ring.position.set(X3(w.mark.x), FLY, w.mark.y - sc); ring.scale.set(2 * R, 1, 2 * R); ring.rotation.y = u > 0.55 ? Math.PI / 4 : gf * 0.06; ring.material.opacity = u > 0.7 && (gf >> 2) & 1 ? 0.65 : 0.5 + 0.5 * u; const q = w.mark.good; good.visible = q > 0.05; if (good.visible) { const G = 2 * R * (0.2 + 0.8 * q); good.position.copy(ring.position); good.position.y += 0.2; good.scale.set(G, 1, G); good.material.opacity = 0.9; if (q === 1) ring.material.opacity *= 0.35; } } else good.visible = false;
    return w;
  }
  /* their wakes (sea3d.js) */
  const wakes = put2 => { const w = c.B().landing && c.B().landing(); if (w) for (const b of w.boats) if (b.k !== 'sunk') put2(b.id, X3(b.x), b.wy, (b.k === 'back' ? 1 : -1) * Math.sin(b.h), (b.k === 'back' ? 1 : -1) * Math.cos(b.h), b.big ? 36 : 17, b.big ? 19 : 6, 1, c.info().gf); };
  /* all it can show, for main.js to draw once behind the loading screen */
  function warm() { kit(); const g = gunBuild({ x: 0, cx: 0 }), L = [...K.small, ...K.big].map(q => new THREE.Mesh(q, K.mat)); L.forEach(m => { m.castShadow = m.receiveShadow = true; }); g.root.traverse(o => { if (o.isMesh) L.push(o); }); return [...L, ...lanes, ...shells, ring, good, shade]; }
  return { event, frame, reset, wakes, warm, get guns() { return guns; }, get boats() { return boats; }, get lanes() { return lanes; }, get ring() { return ring; } };
}
