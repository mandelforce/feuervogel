/* Feuervogel 3D: the fight with the Iron Leviathan drawn (its rules: LEV in bridge.js): the ship at the size of each run; what is shot off it and how it looks then (torn turrets, guns hanging from their ports, holes in the
   deck, the tower and the funnels that fall over, small fires, smoke); the outlines of what stands in the ship's way; the arrow that says where it comes back; how near the sea is. All of it follows from B.lev(), so a wreck
   stays a wreck through every run. */
import * as THREE from 'three';
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => v < a ? a : v > b ? b : v, { PI } = Math, HOLES = 30;
const pic = (w, h, draw) => { const g = document.createElement('canvas'); g.width = w; g.height = h; draw(g.getContext('2d')); const t = new THREE.CanvasTexture(g); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
/* where shells have gone through the deck, in the order they appear: [x, z, size] */
const SPOTS = [[17, -40, 1], [-19, 8, 0.8], [8, 62, 0.9], [-14, -70, 1.1], [22, 30, 0.8], [-24, 48, 0.9], [25, -66, 0.9], [-9, 90, 0.8], [18, -90, 1], [-26, -36, 0.8], [15, 82, 0.7], [-17, 34, 1], [28, -10, 0.7], [-8, -98, 0.9], [20, 52, 1], [-27, -58, 0.8]];
export function createLeviathan(c) {
  const { X3, FLY, smoke, fire } = c, burnt = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0.15, side: THREE.DoubleSide }), charred = new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x5a5048, roughness: 1 }), V = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), P = new THREE.Vector3();
  let marks = null, arrow = null, was = 0;
  const DARK = f => [0.05 + f * 0.2, 0.046 + f * 0.19, 0.042 + f * 0.18, 0.72 * (1 - f) * Math.min(1, f * 7)], FLAME = f => [1.5 - f * 0.5, 0.72 - f * 0.5, 0.2 - f * 0.16, 0.75 * (1 - f)], STEAM = f => [0.3, 0.29, 0.28, 0.42 * (1 - f) * Math.min(1, f * 6)];
  /* the parts of one ship (main.js, leviathan): fallers, holes, close detail; the stubs of its guns are wrecks */
  function fit(o, mesh) {
    const K = o.K; o.falls = K.falls.map(({ geo, at }) => { const g = new THREE.Group(), m = mesh(geo, K.mat); g.position.set(...at); g.add(m); o.grp.add(g); return { g, m, at }; });
    o.detail = mesh(K.detail, K.mat); o.detail.castShadow = false; o.detail.visible = false; o.holes = new THREE.InstancedMesh(K.hole, burnt, HOLES); o.holes.count = 0; o.holes.frustumCulled = false; o.holes.receiveShadow = true; o.grp.add(o.holes);
    o.guns.forEach((g, i) => { const main = o.e.bp[i].k === 'main'; g.stub.geometry = main ? K.wreck.main : K.wreck.aa; g.stub.material = burnt; g.stub.scale.setScalar(main ? 1 : 1.15); g.stub.rotation.y = i * 2.3; g.stub.castShadow = g.stub.receiveShadow = true; });
    return o;
  }
  const at = (o, x, y, z) => o.grp.localToWorld(V.set(x, y, z));
  function burn(o, x, y, z, k) { const v = at(o, x, y, z), s = Math.sqrt(o.grp.scale.x); fire.add({ x: v.x + rnd(-1.5, 1.5) * k * s, y: v.y + 3 * s, z: v.z + rnd(-1.5, 1.5) * k * s, vx: rnd(-0.05, 0.05), vy: rnd(0.08, 0.26), vz: rnd(-0.05, 0.05), life: rnd(14, 26), s0: rnd(7, 11) * k * s, s1: 3, c: FLAME, drag: 0.94 }); }
  function reek(o, x, y, z, k, col = DARK) { const v = at(o, x, y, z), s = Math.sqrt(o.grp.scale.x); smoke.add({ x: v.x + rnd(-2, 2) * k, y: v.y + 4 * s, z: v.z + rnd(-2, 2) * k, vx: rnd(0.02, 0.2), vy: rnd(0.12, 0.3), vz: rnd(0.2, 0.6), life: rnd(60, 105), s0: rnd(6, 9) * k * s, s1: rnd(20, 30) * k * s, c: col, drag: 0.985 }); }
  /* one frame of the ship o (main.js calls it after its guns are set) */
  function ship(o, w, gf) {
    const K = w.K, A = c.pose(K), fresh = gf !== was && w.st !== 'turn' /* (no trail across the sky while the plane turns) */, tick = n => fresh && w.st !== 'turn' && gf % n === 0; o.grp.scale.set(A.x, A.y, A.z); { const r = A.x / A.y, q = A.x / A.z; if (o.fitKey !== r + q) { o.fitKey = r + q; o.guns.forEach((g, i) => { const m = o.e.bp[i].k === 'main' ? 1 : 1.15; g.m.grp.scale.set(m, m * r, m * q); g.stub.scale.set(m, m * r, m * q); }); } } /* (its guns stay round) */ o.detail.visible = K > 1.2; const hurt = 1 - w.left; o.K.mat.color.setScalar(1 - 0.42 * hurt);
    /* the holes: more as it weakens, and one at every gun of its sides that is gone */
    let n = 0; const seat = (x, z, k, a) => { if (n < HOLES) o.holes.setMatrixAt(n++, M.compose(P.set(x, o.K.at(z) > 15 ? 9 : o.K.at(z) - 0.5, z), Q.setFromEuler(E.set(0, a, 0)), S.setScalar(k))); }, many = Math.min(SPOTS.length, Math.floor(hurt * 21)); for (let i = 0; i < many; i++) seat(SPOTS[i][0], SPOTS[i][1], SPOTS[i][2], i * 1.9);
    for (const q of w.sides) if (q.dead) seat(q.s * (o.K.half(c.B().SIDE.z[q.i]) - 4.5), c.B().SIDE.z[q.i], 0.8, q.i); if (o.holes.count !== n) { o.holes.count = n; } o.holes.instanceMatrix.needsUpdate = true; o.holes.visible = n > 0;
    /* the tower and the funnels: they lean when they are hit hard, and fall over to the side */
    [w.tower, ...w.funnels].forEach((q, i) => { const f = o.falls[i], side = (q.fall || 1) * (Math.cos(w.hd) >= 0 ? 1 : -1), t = q.dead ? clamp((gf - q.at) / 64, 0, 1) : 0, a = q.dead ? t * t * (i ? 1.42 : 1.3) + (t === 1 ? 0 : 0.03 * Math.sin(gf)) : q.hp < 0.55 ? 0.06 : 0; f.g.rotation.set(q.dead ? -0.12 * t : 0, q.dead ? 0.25 * t * side : 0, -side * a); f.g.position.y = f.at[1] - 3.4 * t * t; f.g.position.x = side * 3 * t * t; f.fell = t;
      /* standing between the eye and the player's ship, it is seen through */
      const past = w.run === 3 && !q.dead ? clamp((q.y - 335) / 40, 0, 1) : 0; if (past > 0) { f.ghost = f.ghost || Object.assign(o.K.mat.clone(), { transparent: true }); f.ghost.opacity = 1 - 0.75 * past; } f.m.material = q.dead ? charred : q.hit && gf & 2 ? c.hitMat : past ? f.ghost : o.K.mat;
      if (q.dead && t > 0.9 && !f.crash) { f.crash = true; for (let k = 0; k < 14; k++) reek(o, side * rnd(4, 24), 12, f.at[2] + rnd(-6, 6), 1.1); for (let k = 0; k < 16; k++) burn(o, side * rnd(3, 24), 12, f.at[2] + rnd(-5, 5), 1.2); }
      if (q.dead && tick(3)) { burn(o, 0, 14, f.at[2] + rnd(-3, 3), 0.9); } if (q.dead && tick(6)) reek(o, side * rnd(0, 14), 14, f.at[2], 0.9); });
    /* the funnels smoke: grey while they stand */
    if (tick(K > 2 ? 5 : 7)) w.funnels.forEach((q, i) => { if (!q.dead) reek(o, 0, 33.5, -16.5, 0.75, STEAM); });
    /* what was shot off burns low, and smokes; so do some of the holes */
    if (!w.dying || tick(2)) { w.guns.forEach((q, i) => { if (!q.dead) return; const p = o.e.bp[i], main = q.k === 'main', y = o.K.at(p.y) + 2, age = gf - q.at; if ((gf + i * 5) % (main ? 2 : 4) === 0 && fresh) burn(o, p.x, y, p.y, main ? 1.1 : 0.7); if ((gf + i * 7) % (age < 200 ? 3 : main ? 6 : 11) === 0 && fresh) reek(o, p.x, y, p.y, main ? 1 : 0.6); });
      w.sides.forEach((q, i) => { if (q.dead && fresh && (gf + i * 3) % 6 === 0) { const z = c.B().SIDE.z[q.i], x = q.s * (o.K.half(z) + 1); burn(o, x, 7, z, 0.7); if ((gf + i * 3) % 18 === 0) reek(o, x, 7, z, 0.6); } });
      if (many && fresh) { const i = gf % 20; if (i < many && i % 3 !== 1) { burn(o, SPOTS[i][0], 9.6, SPOTS[i][1], 0.8); if (i % 2 && gf % 40 < 20) reek(o, SPOTS[i][0], 9.6, SPOTS[i][1], 0.7); } } }
    if (w.dying && fresh) for (let i = 0; i < 3; i++) { const z = rnd(-104, 100), x = rnd(-0.85, 0.85) * o.K.half(z); burn(o, x, o.K.at(z) > 15 ? 10 : o.K.at(z) + 1, z, 1.5); if (i === 0) reek(o, x, 11, z, 1.3); }
    was = gf;
  }
  /* the gun i of the side s: whole, or hanging broken out of its port. [how far out, how far down, how far round] */
  const broken = (w, s, i) => { const q = w && w.sides.find(q => q.s === s && q.i === i); return q && q.dead ? [-6 - (i % 3) * 2, 0.34 + (i % 4) * 0.07, (i % 2 ? 1 : -1) * (0.2 + (i % 3) * 0.14)] : null; };
  function build() {
    const flat = (map, o) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); m.renderOrder = o; m.frustumCulled = false; m.visible = false; return m; };
    const edge = round => pic(128, 128, x => { for (const [w, col, dash] of [[13, 'rgba(40,8,4,0.75)', []], [8, '#ff8a32', []], [8, '#2a1208', [11, 11]]]) { x.lineWidth = w; x.strokeStyle = col; x.setLineDash(dash); x.beginPath(); if (round) x.arc(64, 64, 57, 0, 7); else x.rect(7, 7, 114, 114); x.stroke(); } }), ci = edge(true); marks = [ci, ci].map(t => { const m = flat(t, 5.5); m.material.depthTest = true; return m; }); /* (the outline runs round what stands there, and is hidden behind it) */
    const ch = pic(128, 64, x => { x.lineJoin = 'round'; for (const [w, col] of [[20, 'rgba(50,8,4,0.8)'], [11, '#ffffff']]) { x.lineWidth = w; x.strokeStyle = col; x.beginPath(); x.moveTo(14, 14); x.lineTo(64, 48); x.lineTo(114, 14); x.stroke(); } }); arrow = [0, 1, 2].map(() => flat(ch, 7.2));
  }
  /* is it the run over the deck (and the way there), for which the view leans forward? */
  const over = () => { const w = c.B().lev && c.B().lev(); return !!w && w.run === 3; };
  function frame(root) {
    const w = c.B().lev && c.B().lev(), i = c.info(), gf = i.gf, sc = i.scroll; if (!w) { if (marks) for (const m of [...marks, ...arrow]) m.visible = false; c.near(1); return; }
    if (!marks) build(); if (marks[0].parent !== root) root.add(...marks, ...arrow); c.near(w.low);
    [w.tower, ...w.funnels].forEach((q, k) => { const m = marks[k]; m.visible = (w.st === 'deck' || w.st === 'side') && !q.dead && !w.dying && q.y > -10; if (!m.visible) return; m.position.set(X3(q.x), FLY, q.y - sc); m.scale.set((q.hw + 2) * 64 / 60, 1, (q.hh + 2) * 64 / 60); m.material.opacity = 0.62 + 0.3 * Math.sin(gf * 0.16); });
    arrow.forEach((m, k) => { m.visible = !!w.warn; if (!w.warn) return; const p = (w.warn.t / 9 - k) % 4; m.position.set(X3(w.warn.x), FLY, 40 + k * 13 - sc); m.scale.set(17, 1, 8.5); m.material.color.setRGB(1, 0.42, 0.14); m.material.opacity = p >= 0 && p < 2 ? 1 : 0.3; });
  }
  return { fit, ship, frame, over, broken, warm() { if (!marks) build(); return [...marks, ...arrow]; }, get marks() { return marks; }, get arrow() { return arrow; } };
}
