/* Feuervogel 3D: the Broadside drawn (its rules: BROAD in bridge.js). Heavy shells from a ship beyond the edge of the screen: a ring for each where it will strike, at the ship's own height and exactly as wide as it kills,
   filling up until the shell is there; the shell itself for its last moments; the column of water, bright while it kills, then a pale curtain that sinks back and stops bullets as long as it stands. */
import * as THREE from 'three';
const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => v < a ? a : v > b ? b : v, ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, N = 72;
const disc = draw => { const g = document.createElement('canvas'); g.width = g.height = 128; draw(g.getContext('2d')); const t = new THREE.CanvasTexture(g); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
/* water thrown up, seen from above: jets out of a bright middle, torn into drops at their ends */
function splashMap() {
  const g = document.createElement('canvas'); g.width = g.height = 256; const x = g.getContext('2d'), h = i => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); }; x.translate(128, 128);
  const mist = x.createRadialGradient(0, 0, 8, 0, 0, 104); mist.addColorStop(0, 'rgba(255,255,255,0.75)'); mist.addColorStop(0.45, 'rgba(255,255,255,0.34)'); mist.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = mist; x.fillRect(-128, -128, 256, 256);
  for (let i = 0; i < 54; i++) { const a = i / 54 * TAU + h(i) * 0.16, l = 56 + 64 * h(i + 90), w = 3 + 7 * h(i + 200), c = Math.cos(a), s = Math.sin(a), q = x.createLinearGradient(0, 0, c * l, s * l); q.addColorStop(0, 'rgba(255,255,255,0.75)'); q.addColorStop(0.6, 'rgba(255,255,255,0.5)'); q.addColorStop(1, 'rgba(255,255,255,0.05)'); x.fillStyle = q;
    x.beginPath(); x.moveTo(-s * w * 0.5, c * w * 0.5); x.quadraticCurveTo(c * l * 0.55 - s * w, s * l * 0.55 + c * w, c * l, s * l); x.quadraticCurveTo(c * l * 0.55 + s * w, s * l * 0.55 - c * w, s * w * 0.5, -c * w * 0.5); x.fill();
    for (let k = 0; k < 2; k++) { const d = l * (0.86 + 0.2 * h(i * 3 + k)), e = a + (h(i * 5 + k) - 0.5) * 0.12; x.fillStyle = 'rgba(255,255,255,0.7)'; x.beginPath(); x.arc(Math.cos(e) * Math.min(d, 122), Math.sin(e) * Math.min(d, 122), 0.8 + 1.8 * h(i * 7 + k), 0, TAU); x.fill(); } }
  const t = new THREE.CanvasTexture(g); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/* a column: the same splash in sheets one above the other, from the foam on the sea to the crown. [height, width, light, strength] */
const SHEETS = [[0.01, 1.5, 0.62, 0.55], [0.2, 0.92, 0.6, 0.8], [0.45, 0.84, 0.74, 0.8], [0.72, 0.9, 0.9, 0.8], [1, 1.02, 1.06, 0.75]];
export function createBroadside(c) {
  const { X3, FLY, smoke, fire } = c, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(); let ring = null, fill, col, shell, fade, last = 0;
  const SPRAY = f => [0.93, 0.97, 1, 0.85 * (1 - f)], FOAM = f => [0.9, 0.96, 1, 0.5 * (1 - f)], GLOW = f => [1.5 - f * 0.6, 0.85 - f * 0.5, 0.35 - f * 0.25, 0.6 * (1 - f)];
  function build() {
    const plane = () => new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), mark = (map, order) => { const m = new THREE.InstancedMesh(plane(), new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }), N); m.renderOrder = order; return m; };
    ring = mark(disc(g => { for (const [w, s] of [[12, 'rgba(50,8,4,0.7)'], [6.5, '#ffffff']]) { g.lineWidth = w; g.strokeStyle = s; g.beginPath(); g.arc(64, 64, 57, 0, TAU); g.stroke(); } }), 7.1);
    fill = mark(disc(g => { g.fillStyle = 'rgba(255,60,20,0.3)'; g.beginPath(); g.arc(64, 64, 62, 0, TAU); g.fill(); }), 7);
    const water = new THREE.MeshBasicMaterial({ map: splashMap(), transparent: true, depthWrite: false, toneMapped: false }); /* (each sheet with a strength of its own) */
    water.onBeforeCompile = q => { q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute float aF; varying float vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = aF;'); q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vF;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vF;'); };
    col = new THREE.InstancedMesh(plane(), water, N * SHEETS.length); col.renderOrder = 6; fade = new THREE.InstancedBufferAttribute(new Float32Array(N * SHEETS.length).fill(1), 1); col.geometry.setAttribute('aF', fade);
    shell = new THREE.InstancedMesh(new THREE.CapsuleGeometry(1.3, 6, 4, 8), new THREE.MeshStandardMaterial({ color: 0x30343a, roughness: 0.5, metalness: 0.4 }), N);
    for (const m of [ring, fill, col, shell]) { m.frustumCulled = false; m.count = 0; m.visible = false; m.setColorAt(0, C.set(1, 1, 1)); }
  }
  const put = (m, x, y, z, sx, sy, r, g, b, turn = 0, lean = 0) => { if (m.count >= m.instanceMatrix.count) return; m.setMatrixAt(m.count, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(lean, turn, 0)), S.set(sx, sy, sx))); m.setColorAt(m.count++, C.setRGB(r, g, b)); };
  function frame(root) {
    const w = c.B().shells && c.B().shells(); if (!w) { if (ring) for (const m of [ring, fill, col, shell]) m.visible = false; return; } if (!ring) build(); if (ring.parent !== root) root.add(ring, fill, col, shell); const gf = c.info().gf, sc = c.info().scroll; for (const m of [ring, fill, col, shell]) m.count = 0;
    for (const m of w.marks) { if (m.t < 0) continue; const u = clamp(m.t / m.n, 0, 1), left = m.n - m.t, hot = left < 14 && (gf >> 1) & 1, x = X3(m.x), k = m.r * 64 / 57, pop = 1 + 0.5 * (1 - ss(0, 9, m.t)); put(ring, x, FLY, m.wy, k * pop, 1, 1, hot ? 0.75 : m.free ? 0.62 : 0.3, hot ? 0.5 : m.free ? 0.2 : 0.1); put(fill, x, FLY, m.wy, m.r * 64 / 62 * Math.sqrt(u), 1, 1, 1, 1);
      if (left < 16 && !m.flat) put(shell, x, 2 + left * 11, m.wy - left * 5, 1, 1, 1, 1, 1, 0, -0.42); }
    for (const q of w.cols) { if (q.land) continue; const t = q.t, up = t < 9 ? 1 - (1 - t / 9) ** 3 : 1, sink = ss(40, w.stand, t), h = 58 * up * (1 - 0.92 * sink), hot = t < w.kill ? 1 : 0;
      SHEETS.forEach(([y, wd, l, f], k) => { if (col.count >= N * SHEETS.length) return; const light = l * (hot ? 1.12 : 0.93), size = q.r * wd * (k ? (0.55 + 0.6 * up) * (1 + 0.35 * sink) : 0.7 + 0.5 * ss(0, 30, t)); fade.array[col.count] = f * (hot ? 1 : 0.8 - 0.12 * ss(w.kill, 40, t)) * (1 - ss(k ? 44 : 58, w.stand, t)); put(col, X3(q.x), 0.7 + y * h, q.wy, size, 1, light * 0.95, light, light * 1.03, q.x * 1.7 + q.wy + k * 2.1 + t * 0.002 * (k % 2 ? 1 : -1)); }); }
    fade.needsUpdate = true;
    for (const m of [ring, fill, col, shell]) { m.visible = m.count > 0; if (m.visible) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } }
    if (gf !== last && gf % 3 === 0) for (const q of w.cols) if (!q.land && q.t > 10 && q.t < w.stand) smoke.add({ x: X3(q.x) + rnd(-9, 9), y: rnd(10, 44), z: q.wy + rnd(-8, 8), vx: rnd(-0.12, 0.12), vy: -rnd(0.2, 0.5), vz: rnd(-0.1, 0.1), life: rnd(18, 30), s0: 3, s1: 8, c: FOAM, drag: 0.98, air: true }); last = gf;
  }
  /* a gun of the ship's side: the flash, a tongue of flame, and the powder smoke that rolls out over the water */
  const POWDER = f => [0.62 + 0.1 * f, 0.6 + 0.1 * f, 0.56 + 0.12 * f, 0.5 * (1 - f)], EARTH = f => [0.3 + 0.12 * f, 0.23 + 0.1 * f, 0.15 + 0.08 * f, 0.8 * (1 - f)], DUST = f => [0.56, 0.48, 0.36, 0.5 * (1 - f) * Math.min(1, f * 8)], CLOD = f => [0.12, 0.085, 0.055, Math.min(1, 3 * (1 - f))];
  function gun(e) { const Y = e.up ? c.FLY : 8, X = X3(e.x), u = Math.cos(e.a), v = Math.sin(e.a); c.flash(e.x, e.wy, Y + 8, 2200, 9);
    for (let i = 0; i < 7; i++) { const s = rnd(0.4, 1.9), w = rnd(-0.22, 0.22); fire.add({ x: X + u * i, y: Y, z: e.wy + v * i, vx: (u - v * w) * s, vy: rnd(0, 0.15), vz: (v + u * w) * s, life: rnd(7, 14), s0: rnd(4, 8), s1: 2, c: GLOW, drag: 0.88 }); }
    for (let i = 0; i < 12; i++) { const s = rnd(0.2, 1.5), w = rnd(-0.35, 0.35); smoke.add({ x: X + u * rnd(0, 8), y: Y, z: e.wy + v * rnd(0, 8), vx: (u - v * w) * s, vy: rnd(0.02, 0.14), vz: (v + u * w) * s, life: rnd(50, 95), s0: rnd(4, 7), s1: rnd(16, 27), c: POWDER, drag: 0.93 }); } }
  /* a big turret fires its heavy shells: a sheet of flame, the shells on their way up, a bank of smoke */
  function heavy(e) { const Y = e.up ? c.FLY : 14, X = X3(e.x), u = Math.cos(e.a), v = Math.sin(e.a), k = 0.75 + 0.35 * e.size; c.flash(e.x, e.wy, Y + 14, 5200, 16);
    for (let i = 0; i < 22; i++) { const s = rnd(0.6, 3.4) * k, w = rnd(-0.3, 0.3), d = rnd(4, 16) * k; fire.add({ x: X + u * d, y: Y + rnd(0, 4), z: e.wy + v * d, vx: (u - v * w) * s, vy: rnd(0.1, 0.6), vz: (v + u * w) * s, life: rnd(12, 24), s0: rnd(7, 13) * k, s1: 4, c: GLOW, drag: 0.88, air: true }); }
    for (const q of [-1, 1]) for (let i = 0; i < 5; i++) fire.add({ x: X + u * 8 - v * q * 4, y: Y + 3 + i * 1.6, z: e.wy + v * 8 + u * q * 4, vx: u * (2.6 + i * 0.1), vy: 2.4 + i * 0.12, vz: v * (2.6 + i * 0.1), life: 34, s0: 3.4 - i * 0.4, s1: 1, c: GLOW, drag: 0.995, rise: -0.03, air: true });
    for (let i = 0; i < 22; i++) { const s = rnd(0.2, 2.2) * k, w = rnd(-0.6, 0.6); smoke.add({ x: X + u * rnd(0, 14), y: Y, z: e.wy + v * rnd(0, 14), vx: (u - v * w) * s, vy: rnd(0.05, 0.3), vz: (v + u * w) * s, life: rnd(60, 120), s0: rnd(7, 11) * k, s1: rnd(24, 38) * k, c: POWDER, drag: 0.93, air: true }); } }
  /* on land: the crater, earth thrown up in a fan, clods that fall back, and dust that drifts off */
  function land(e) { const X = X3(e.x), y = Math.max(0.6, c.hAt(e.x, e.wy)); if (e.big) c.dig(e.x, e.wy, e.r * 0.8); else c.hole(e.x, e.wy, e.r * 0.75); c.groundDamage(e.x, e.wy, e.r, true); c.flash(e.x, e.wy, 12, 1800, 8);
    for (let i = 0; i < 6; i++) fire.add({ x: X + rnd(-3, 3), y: y + 2, z: e.wy + rnd(-3, 3), vx: rnd(-0.5, 0.5), vy: rnd(0.3, 1), vz: rnd(-0.5, 0.5), life: rnd(6, 12), s0: rnd(5, 9), s1: 2, c: GLOW, drag: 0.9 });
    for (let i = 0; i < 16; i++) { const a = rnd(0, TAU), s = rnd(0.1, 0.75); smoke.add({ x: X + Math.cos(a) * 3, y: y + rnd(1, 5), z: e.wy + Math.sin(a) * 3, vx: Math.cos(a) * s, vy: rnd(0.7, 2.1), vz: Math.sin(a) * s, life: rnd(26, 48), s0: rnd(2.5, 5), s1: rnd(7, 12), c: EARTH, drag: 0.95, rise: -0.06 }); }
    for (let i = 0; i < 16; i++) { const a = rnd(0, TAU), s = rnd(0.35, 1.25); smoke.add({ x: X, y: y + 3, z: e.wy, vx: Math.cos(a) * s, vy: rnd(1, 2.4), vz: Math.sin(a) * s, life: rnd(28, 46), s0: rnd(1.2, 3), s1: 1, c: CLOD, drag: 0.985, rise: -0.09 }); }
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + rnd(-0.2, 0.2), s = rnd(0.25, 0.6); smoke.add({ x: X + Math.cos(a) * e.r * 0.6, y: y + 1.5, z: e.wy + Math.sin(a) * e.r * 0.6, vx: Math.cos(a) * s, vy: rnd(0.02, 0.12), vz: Math.sin(a) * s, life: rnd(70, 130), s0: rnd(4, 7), s1: rnd(14, 22), c: DUST, drag: 0.955 }); } }
  function event(e) { const dz = 1.4 * ((c.B().shells && c.B().shells() || {}).drift || 0); /* (what is thrown up goes by with the sea) */
    if (e.k === 'Qfire') { const z = -c.info().scroll - 26; for (let i = 0; i < 4; i++) { const x = X3(e.x) + (i - 1.5) * 34; c.flash(e.x + (i - 1.5) * 34, z, 30, 4200, 16); for (let k = 0; k < 7; k++) fire.add({ x: x + rnd(-8, 8), y: rnd(6, 30), z: z + rnd(-6, 8), vx: rnd(-0.2, 0.2), vy: rnd(0, 0.3), vz: rnd(0.2, 1.1), life: rnd(12, 24), s0: rnd(12, 22), s1: 30, c: GLOW, drag: 0.92, air: true }); } }
    else if (e.k === 'Qgun') gun(e); else if (e.k === 'Qheavy') heavy(e); else if (e.k === 'Qland') land(e);
    else if (e.k === 'Qhit') { const X = X3(e.x); if (e.big) c.splashAt(e.x, e.wy, 6); for (let i = 0; i < 12; i++) { const a = rnd(0, TAU), s = rnd(0.25, 0.8); fire.add({ x: X + Math.cos(a) * 8, y: rnd(2, 30), z: e.wy + Math.sin(a) * 8, vx: Math.cos(a) * s, vy: rnd(1, 2.6), vz: Math.sin(a) * s + dz, life: rnd(26, 44), s0: rnd(2, 4.5), s1: 1.5, c: SPRAY, drag: 0.965, rise: -0.085, air: true }); } for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + e.x; smoke.add({ x: X + Math.cos(a) * 12, y: 0.6, z: e.wy + Math.sin(a) * 12, vx: Math.cos(a) * 0.3, vy: 0.02, vz: Math.sin(a) * 0.3 + dz, life: rnd(50, 80), s0: 5, s1: 14, c: FOAM, drag: 0.95 }); } }
  }
  function reset() { if (ring) for (const m of [ring, fill, col, shell]) m.visible = false; }
  function warm() { if (!ring) build(); return [ring, fill, col, shell]; } /* (as in landing3d.js) */
  return { frame, event, reset, warm, get rings() { return ring; }, get columns() { return col; } };
}
