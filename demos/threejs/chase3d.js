/* Feuervogel 3D: level 2's hunt drawn (its rules: CHASE in bridge.js). The ring that follows the ship and locks, the lane the Colossus is about to come along, the shell, the crater it digs into the land for good (canyon.js: dig), the
   Colossus itself breaking through the ridges, the Allied tanks and their thin pale fire. Ring and lane lie at the flying height, over everything on the ground and under every shot: they show exactly what kills. */
import * as THREE from 'three';

const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const flat = (map, order) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); m.renderOrder = order; m.frustumCulled = false; m.visible = false; return m; };
const EARTH = f => [0.42, 0.29, 0.16, 0.85 * (1 - f)], DUST = f => [0.62, 0.48, 0.3, 0.6 * (1 - f) * Math.min(1, f * 6)], BLACK = f => [0.09, 0.08, 0.075, 0.5 * (1 - f) * Math.min(1, f * 5)], FLAME = f => [1, 0.62 - 0.4 * f, 0.18, 0.9 * (1 - f)], GLARE = f => [1.6, 1.15, 0.6, 1 - f];
export const PIT = { deep: 11, rim: 4.8 };

export function createChase(c) {
  const { X3, FLY, W, hAt, smoke, fire } = c, craters = [], anew = c.canyon ? c.canyon.renewer({ chunks: c.chunks, GW: c.GW, settle: c.settle }) : null; let ring = null, zero, lane, soot, shell, tracer, col = null, last = 0, carved = null, runT = 0;
  function build() {
    const N = 256, circ = (g, r, w, k) => { g.lineWidth = w; g.strokeStyle = k; g.beginPath(); g.arc(N / 2, N / 2, r, 0, TAU); g.stroke(); };
    ring = flat(canvas(N, N, g => { const q = g.createRadialGradient(128, 128, 20, 128, 128, 116); q.addColorStop(0, 'rgba(255,60,20,0.10)'); q.addColorStop(1, 'rgba(255,50,15,0.42)'); g.fillStyle = q; g.beginPath(); g.arc(128, 128, 116, 0, TAU); g.fill(); circ(g, 116, 15, 'rgba(50,8,4,0.75)'); circ(g, 116, 8, '#ff5a26');
      g.lineCap = 'round'; for (let k = 0; k < 4; k++) for (const [w, s] of [[15, 'rgba(50,8,4,0.75)'], [8, '#ffd27a']]) { const a = k * TAU / 4, C = Math.cos(a), S = Math.sin(a); g.lineWidth = w; g.strokeStyle = s; g.beginPath(); g.moveTo(128 + C * 92, 128 + S * 92); g.lineTo(128 + C * 114, 128 + S * 114); g.stroke(); } }), 7.4);
    zero = flat(canvas(N, N, g => { circ(g, 114, 14, 'rgba(50,8,4,0.6)'); circ(g, 114, 7, '#ffe09a'); }), 7.45);
    lane = flat(canvas(256, 128, g => { g.fillStyle = 'rgba(255,50,15,0.13)'; g.fillRect(0, 0, 256, 128); g.fillStyle = 'rgba(50,8,4,0.7)'; g.fillRect(0, 0, 256, 6); g.fillRect(0, 122, 256, 6); g.fillStyle = '#ff5a26'; g.fillRect(0, 1.5, 256, 3); g.fillRect(0, 123.5, 256, 3); g.lineJoin = 'round'; for (const x of [40, 168]) for (const [w, s] of [[15, 'rgba(50,8,4,0.45)'], [8, '#ff8a3c']]) { g.lineWidth = w; g.strokeStyle = s; g.beginPath(); g.moveTo(x, 34); g.lineTo(x + 34, 64); g.lineTo(x, 94); g.stroke(); } }), 7.4);
    lane.material.map.wrapS = THREE.RepeatWrapping;
    soot = canvas(N, N, g => { const q = g.createRadialGradient(128, 128, 0, 128, 128, 126); for (const [a, k] of [[0, 0.86], [0.3, 0.76], [0.46, 0.5], [0.58, 0.26], [1, 0]]) q.addColorStop(a, `rgba(22,15,10,${k})`); g.fillStyle = q; g.fillRect(0, 0, N, N); g.translate(128, 128);
      for (let i = 0; i < 34; i++) { const a = (i * 2.399) % TAU, l = 70 + (i * 37) % 52, w = 0.03 + (i % 5) * 0.012; g.fillStyle = `rgba(26,17,11,${0.16 + (i % 4) * 0.05})`; g.beginPath(); g.moveTo(Math.cos(a - w) * 38, Math.sin(a - w) * 38); g.lineTo(Math.cos(a) * l, Math.sin(a) * l); g.lineTo(Math.cos(a + w) * 38, Math.sin(a + w) * 38); g.fill(); } });
    shell = new THREE.Mesh(new THREE.CapsuleGeometry(2.6, 15, 4, 10).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.1, 0.5), toneMapped: false })); shell.renderOrder = 7.5; shell.visible = false; shell.frustumCulled = false;
    tracer = new THREE.InstancedMesh(c.tracerGeo(), new THREE.MeshBasicMaterial({ vertexColors: true }), 32); tracer.frustumCulled = false; tracer.count = 0;
  }
  function reset() { for (const q of craters) { q.m.removeFromParent(); q.m.geometry.dispose(); } craters.length = 0; if (anew) anew.clear(); carved = null; if (col) { col.grp.removeFromParent(); col = null; } if (ring) for (const m of [ring, zero, lane, shell]) m.visible = false; }
  const later = L => { if (anew) anew.add(L); };

  /* ---------- a crater: a deep bowl, a rim of thrown earth, soot in rays; it smokes for a while */
  function crater(x, wy, r) {
    const n = Math.hypot(x, wy), edge = a => 1 + 0.09 * Math.sin(a * 3 + n) + 0.05 * Math.sin(a * 7 + n * 2), base = hAt(x, wy), R = r * 1.8;
    if (c.canyon && c.canyon.land) c.canyon.pit(x, wy, r * 1.15); if (c.canyon && c.canyon.land) later(c.canyon.dig(x - R, wy - R, x + R, wy + R, (X, Y, h, k) => { const u = Math.hypot(X - x, Y - wy) / (r * edge(Math.atan2(Y - wy, X - x))); if (u > 1.8) return h; const lip = PIT.rim * Math.exp(-(((u - 1) / 0.2) ** 2)) + 0.8 * (1 - ss(1, 1.8, u)) * ss(0.9, 1, u), bowl = u < 0.95 ? -PIT.deep * (1 - ss(0, 0.95, u)) : 0; return Math.max(-0.4, h + (lip + bowl * Math.min(1, (h + 6) / 9)) * k); }, c.renderer));
    const S = 24, g = new THREE.PlaneGeometry(1, 1, S, S).rotateX(-Math.PI / 2), m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: soot, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    m.renderOrder = 1; m.receiveShadow = true; m.frustumCulled = m.visible = false; c.root().add(m); const o = { x, wy, r, m, base, t: 0, laid: false }; craters.push(o); if (craters.length > 12) { const q = craters.shift(); q.m.removeFromParent(); q.m.geometry.dispose(); } return o;
  }
  /* the soot follows the ground once that has been built anew */
  function lay(o) { const g = o.m.geometry, a = g.attributes.position; if (!o.flat) o.flat = a.array.slice(); const k = o.r * 3.6; for (let i = 0; i < a.count; i++) { const x = o.x + o.flat[i * 3] * k, wy = o.wy + o.flat[i * 3 + 2] * k; a.setXYZ(i, X3(x), hAt(clamp(x, 0, W), wy) + 0.35, wy); } a.needsUpdate = true; g.computeVertexNormals(); o.laid = true; }

  /* the fort broken open: its walls fall where they were struck (bridge.js, WORKS); here only the dust that rolls out of it */
  function rubble(e) { const [x, wy] = e.at, y = Math.max(0.5, hAt(clamp(x, 0, W), wy)); for (let k = 0; k < 60; k++) { const a = rnd(TAU), s = rnd(0.6, 2.4); smoke.add({ x: X3(x) + Math.cos(a) * rnd(4, 30), y: y + rnd(1, 8), z: wy + Math.sin(a) * rnd(4, 30), vx: Math.cos(a) * s, vy: rnd(0.05, 0.4), vz: Math.sin(a) * s, life: rnd(50, 100), s0: rnd(6, 11), s1: rnd(18, 32), c: DUST, drag: 0.94, air: true }); } }
  function event(e) {
    const i = c.info(); if (!ring) build();
    if (e.k === 'breach') { rubble(e); return; }
    if (e.k === 'gun') { const x = rnd(150, 300), wy = -i.scroll - 6; c.flash(x, wy, 30, 5200, 16); for (let k = 0; k < 5; k++) fire.add({ x: X3(x) + rnd(-26, 26), y: 20, z: wy - 6, vx: 0, vy: 0, vz: 0.1, life: rnd(12, 20), s0: 60, s1: 20, c: GLARE, drag: 0.9, air: true }); return; }
    if (e.wet) { c.splashAt(e.x, e.wy, 24); return; }
    const X = X3(e.x), y = Math.max(0.5, hAt(e.x, e.wy)); c.groundDamage(e.x, e.wy, e.r, true); for (const rec of c.chunks.values()) if (c.canyon && rec.plants) c.canyon.burn(rec, e.x, e.wy, e.r, true); crater(e.x, e.wy, e.r); c.flash(e.x, e.wy, y + 14, 4200, 24);
    /* the earth goes up in a column and comes down in clods; a ring of dust runs out over the ground */
    for (let k = 0; k < 46; k++) { const a = rnd(TAU), s = rnd(0.3, 2.6); smoke.add({ x: X + Math.cos(a) * s * 3, y: y + 2, z: e.wy + Math.sin(a) * s * 3, vx: Math.cos(a) * s, vy: rnd(0.6, 2), vz: Math.sin(a) * s, life: rnd(40, 80), s0: rnd(4, 8), s1: rnd(12, 26), c: EARTH, drag: 0.95, rise: -0.03, air: true }); }
    for (let k = 0; k < 40; k++) { const a = k / 40 * TAU, s = rnd(2.4, 3.6); smoke.add({ x: X + Math.cos(a) * 14, y: y + 2, z: e.wy + Math.sin(a) * 14, vx: Math.cos(a) * s, vy: 0.08, vz: Math.sin(a) * s, life: rnd(36, 60), s0: 7, s1: 20, c: DUST, drag: 0.93, air: true }); }
    for (let k = 0; k < 4; k++) fire.add({ x: X + rnd(-7, 7), y: y + rnd(2, 10), z: e.wy + rnd(-7, 7), vx: 0, vy: 0.3, vz: 0, life: rnd(16, 30), s0: 24, s1: 50, c: FLAME, drag: 0.92, air: true });
  }

  /* ---------- the Colossus: what stands higher than its tracks is pushed down, bit by bit ahead of it */
  function carve(ch, x0, x1) {
    const wy = ch.wy, n = X => Math.sin(X * 0.13 + wy) * 1.4 + Math.sin(X * 0.31) * 0.8;
    later(c.canyon.dig(x0, wy - 74, x1, wy + 74, (X, Y, h, k) => { const d = Math.abs(Y - wy) + n(X), low = 2 + 0.5 * Math.sin(X * 0.4 + Y * 0.7); let v = d < 52 ? Math.min(h, low) : Math.min(h, low + (d - 52) * 2.4); if (h > 6 && d > 50 && d < 62) v += 2.2; const t = Math.abs(Y - wy); if (t > 31 && t < 47) v -= (1.5 + 0.5 * Math.sign(Math.sin(X * 0.785))) * k; return Math.max(-0.4, v); }, c.renderer));
  }
  function colossusFrame(q, gf) {
    if (!q || q.k === 'warn') { if (col) { col.grp.removeFromParent(); col = null; } carved = null; return; }
    const B = c.B(), e = Object.assign(B.fortress(), { id: 'hunter', x: q.x, wy: q.wy, hd: q.hd, moving: true, dying: false }); for (const p of e.bp) p.a = p.k === 'core' ? q.ang : e.hd + Math.PI / 2;
    { const front = clamp(q.x + q.dir * 96, 0, W), from = q.dir > 0 ? 0 : W; if (carved === null) carved = from;
    if (c.canyon && c.canyon.land && Math.abs(front - carved) > 40 || (front !== carved && (front === 0 || front === W))) { carve(q, Math.min(carved, front), Math.max(carved, front)); /* (the ridge flies apart) */
      for (let k = 0; k < 26; k++) { const x = front - q.dir * rnd(40), wy = q.wy + rnd(-52, 52); smoke.add({ x: X3(x), y: hAt(clamp(x, 0, W), wy) + rnd(2, 10), z: wy, vx: q.dir * rnd(0.4, 2.4), vy: rnd(0.4, 1.5), vz: rnd(-0.9, 0.9), life: rnd(40, 75), s0: rnd(4, 8), s1: rnd(12, 24), c: k % 3 ? DUST : EARTH, drag: 0.95, rise: -0.02 }); } carved = front; } }
    if (!col) { col = c.colossus(e); } c.colossusGuns(col, e); c.fortDrive(col, e);
    if (gf !== runT) { runT = gf; for (let k = 0; k < 4; k++) { const s = k % 2 ? 1 : -1; smoke.add({ x: X3(q.x - q.dir * rnd(48, 60)), y: 4, z: q.wy + s * rnd(28, 48), vx: -q.dir * rnd(0.1, 0.5), vy: rnd(0.1, 0.4), vz: s * rnd(0.05, 0.4), life: rnd(50, 90), s0: 8, s1: rnd(22, 34), c: DUST, drag: 0.98 }); } }
  }

  function frame(seen) {
    const B = c.B(), i = c.info(), gf = i.gf, w = B.chase && B.chase(), leap = B.leap && B.leap(), fresh = gf !== last; last = gf; if (!w && !leap && !ring) return; if (!ring) build();
    const root = c.root(); if (tracer.parent !== root) root.add(ring, zero, lane, shell, tracer); let n = 0; const s = w && w.shell, q = leap || w && w.charge;
    /* dug-up ground, a part a frame */
    if (anew) anew.step();
    ring.visible = zero.visible = !!s; shell.visible = false;
    if (s) { const lock = s.k === 'lock', f = lock ? clamp(s.t / w.lock, 0, 1) : 0, R = w.r * 256 / 232, z = s.y - i.scroll, pop = lock && s.t < 8 && !s.show ? 1.25 - s.t / 32 : 1;
      ring.position.set(X3(s.x), FLY, z); ring.scale.set(2 * R * pop, 1, 2 * R * pop); ring.rotation.y = lock ? Math.PI / 4 : gf * 0.05; ring.material.opacity = lock ? (f > 0.6 && (gf >> 2) & 1 ? 0.7 : 1) : 0.62;
      const k = lock ? 1 - f : 1.5 - 0.5 * clamp(s.t / w.seek, 0, 1); zero.position.copy(ring.position); zero.scale.set(2 * R * k, 1, 2 * R * k); zero.material.opacity = lock ? 1 : 0.45;
      if (lock && s.t > w.lock - 16) { const u = (w.lock - s.t) / 16; shell.visible = true; shell.position.set(X3(s.x) + 40 * u, FLY + 60 * u, z - 330 * u); shell.lookAt(X3(s.x), FLY, z); } }
    lane.visible = !!q && q.leap && (q.k === 'warn' || q.k === 'air'); /* (only where it comes through the air: on the ground its guns are the danger) */
    if (lane.visible) { const m = lane.material, set = q.t > 64 || q.k === 'air', far = q.tx + q.dir * 62, a0 = q.dir > 0 ? 0 : far, a1 = q.dir > 0 ? far : W; m.opacity = (q.k === 'air' ? 1 - 0.6 * q.t / 66 : 0.35 + 0.65 * clamp(q.t / 60, 0, 1)) * (set && (gf >> 2) & 1 ? 0.65 : 1); m.map.repeat.set(5 * q.dir * (a1 - a0) / W, 1); m.map.offset.x = -gf * 0.03 * q.dir * q.dir; lane.position.set(X3((a0 + a1) / 2), FLY, q.y - i.scroll); lane.scale.set(a1 - a0, 1, 96); }
    if (q && q.k === 'warn') {
      if (fresh && gf % 2 === 0) { const e = B.camX() - q.dir * 118, wy = q.wy + rnd(-44, 44); smoke.add({ x: X3(e), y: 30, z: wy, vx: q.dir * rnd(0.2, 1.1), vy: rnd(0.1, 0.5), vz: rnd(-0.2, 0.2), life: rnd(36, 60), s0: 9, s1: rnd(20, 32), c: DUST, drag: 0.97 }); } }
    colossusFrame(q && q.boss ? null : q, gf); /* (its jump in the boss fight: main.js draws the boss itself) */
    { const r = B.rumble && B.rumble(); if (r && fresh) for (let k = 0; k < 2; k++) { const x = B.camX() + rnd(-124, 124), wy = -i.scroll + rnd(-40, 30 + r * 0.6); smoke.add({ x: X3(x), y: hAt(clamp(x, 0, W), wy) + 2, z: wy, vx: rnd(-0.2, 0.2), vy: rnd(0.1, 0.4), vz: rnd(0, 0.4), life: rnd(40, 70), s0: 5, s1: rnd(16, 30), c: DUST, drag: 0.98, air: true }); } } /* (before it comes: the sand starts to dance, from the top of the picture down) */
    if (w) {
      for (const t of w.tanks) { if (t.k === 'away') continue; const dead = t.k === 'dead'; seen.add(t.id); c.tankFrame({ id: t.id, tank: dead ? 'allyD' : 'ally', x: t.x, wy: t.wy, hdT: t.h, ta: t.ta, turDead: false, hit: 0, moving: t.k === 'go' && !t.still });
        if (dead && fresh) { const X = X3(t.x), y = hAt(t.x, t.wy) + 9; if (gf % 4 === 0) smoke.add({ x: X + rnd(-2, 2), y, z: t.wy, vx: 0.12, vy: rnd(0.35, 0.6), vz: -0.05, life: rnd(60, 100), s0: 4, s1: 17, c: BLACK, drag: 0.985, air: true }); if (gf % 3 === 0) fire.add({ x: X + rnd(-3, 3), y: y - 1, z: t.wy + rnd(-3, 3), vx: 0, vy: rnd(0.15, 0.35), vz: 0, life: rnd(10, 18), s0: 6, s1: 1, c: FLAME, drag: 0.9, air: true }); }
        else if (fresh && t.k === 'go' && gf % 5 === 0) smoke.add({ x: X3(t.x) + rnd(-7, 7), y: 1.5, z: t.wy + 12, vx: 0, vy: 0.12, vz: 0.1, life: 34, s0: 3, s1: 10, c: DUST, drag: 0.97, air: true }); }
      for (const t of w.shots) { if (n < 32) tracer.setMatrixAt(n++, new THREE.Matrix4().makeRotationY(Math.PI / 2 - t.a).setPosition(X3(t.x), Math.max(hAt(t.x, t.wy), 0.3) + 6, t.wy)); if (t.end && fresh) smoke.add({ x: X3(t.x), y: hAt(t.x, t.wy) + 4, z: t.wy, vx: 0, vy: 0.25, vz: 0, life: 16, s0: 1.4, s1: 5, c: DUST, drag: 0.95, air: true }); }
    }
    tracer.count = n; tracer.visible = n > 0; if (n) tracer.instanceMatrix.needsUpdate = true;
    for (const o of craters) { if (!o.laid && !(anew && anew.busy)) lay(o); o.m.visible = o.laid && Math.abs(o.wy + i.scroll - i.H / 2) < 400; if (fresh && ++o.t < 500 && gf % 5 === 0) smoke.add({ x: X3(o.x) + rnd(-6, 6), y: hAt(o.x, o.wy) + 1, z: o.wy + rnd(-6, 6), vx: 0.08, vy: rnd(0.25, 0.45), vz: -0.05, life: rnd(60, 110), s0: 5, s1: 18, c: f => { const k = BLACK(f); k[3] *= 0.7 * (1 - o.t / 500); return k; }, drag: 0.985 }); }
  }
  /* a crater of its own, dug by something else (main.js: fuel that blew up) */
  const dig = (x, wy, r) => { if (!ring) build(); crater(x, wy, r); };
  return { event, frame, reset, dig, craters, warm() { if (!ring) build(); }, get busy() { return !!anew && anew.busy; }, get ring() { return ring; }, get lane() { return lane; }, get col() { return col; } };
}
