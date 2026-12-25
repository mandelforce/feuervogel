/* Feuervogel 3D: the Tower of Ravenhold (level 4 on the new land; its rules: TOW in bridge.js, drawn by tower3d.js), in the castle's own stone and iron (models-castle.js). It stands along +y, its axis at x = z = 0; an angle
   th goes round it from +z towards +x. What is long is built once and stacked.
     sectionKit(v): 200 px of the shaft with radius 100, three kinds: { stone, iron, glow }; tower3d.js scales it to the width there (radiusAt)
     deckKits(): the decks round the shaft, y = 0 at the row of their guns: { guns, hangar, wheel, crown } each { stone, iron, glow }
     partKits(): what can be shot, standing out from the wall along +z at its own radius: { cas, casBarrel, casDead, door (the frame), leaf, doorDead, taa, taaGun, taaDead, vent, ventGlow, ventDead, arm }
     ravenKit(): the iron raven on the top, its back to +z, flying along +y: { body, head, eyes, wing (the right one, its shoulder at 0), gun, heart, cage, tail } and where they hang */
import * as THREE from 'three';
import { lin, merge, INK, DARK, GUN, STEEL, box, cyl, rod, rim, skin, both, hash } from './models.js';
import { lay, glowGeo, lit, drum, merlon, crown, feather, castleMats } from './models-castle.js';
const { PI, sin, cos } = Math, TAU = PI * 2;
const S1 = lin(0xaf9f88), S2 = lin(0xd6c8ac), S3 = lin(0x8a7d6c), S4 = lin(0x5a5753), I1 = lin(0x3a3f4e), I2 = lin(0x5d6679), I3 = lin(0x232631), I4 = lin(0xa3adc0), RED = lin(0x8e211c), GOLD = lin(0xb08a3a), RUST = lin(0x74452c), BRASS = lin(0x9a7a3a), B1 = lin(0x2b2f3c), B2 = lin(0x444b5e), B3 = lin(0x191b23), B4 = lin(0x8b95aa);
const SL = lin(0x3f6078), SL2 = lin(0x5b83a0), LEAF = [0x4f6a2c, 0x7c7a28, 0xa8642a, 0x92382a].map(lin);
const FIRE = [3.2, 1.05, 0.22], LAMP = [2.2, 1.3, 0.48], EMBER = [2.4, 0.4, 0.1];
export const HIGH = 3000, SECTION = 200, radiusAt = h => 114 - 26 * Math.min(1, Math.max(0, h) / HIGH);
/* parts put round the axis: built at angle 0 (on +z, r out), then turned */
const turn = (L, a) => L.map(([g, c, o]) => [(g.index ? g.toNonIndexed() : g).rotateY(a), c, o && { ...o, x: o.x * cos(a) + o.z * sin(a), z: o.z * cos(a) - o.x * sin(a) }]);
const round = (n, f, off = 0) => Array.from({ length: n }, (_, i) => turn(f(i), (i + off) / n * TAU)).flat();
const ringOf = (r0, r1, h, y, c, t = 0.6, n = 40) => drum(r0, r1, h, 0, y, 0, c, t, n), tube = (r, R, y, c) => [new THREE.TorusGeometry(R, r, 8, 48).rotateX(PI / 2).translate(0, y, 0), c];
const kit = (st, ir, gl) => ({ stone: st.length ? lay(st) : null, iron: ir.length ? lay(ir) : null, glow: glowGeo(gl) });

export function sectionKit(v) {
  const st = [], ir = [], gl = [], R = 100, H = SECTION; st.push(...ringOf(R, R, H, H / 2, S1, 0.4, 32));
  /* buttresses up the wall, each foot of them stepped; bands of dressed stone between */
  st.push(...round(8, i => [...rim(box(15, H, 11, 0, H / 2, R + 1, i % 2 ? S2 : S3), 0.7), ...rim(box(19, 9, 16, 0, 5, R + 2, S2), 0.6), ...rim(box(17, 5, 14, 0, 104, R + 2, S4), 0.5)]), ...ringOf(R + 3.6, R + 3.6, 7, 4, S2, 0.5, 32), ...ringOf(R + 2, R + 2, 3.4, 104, S4, 0.4, 32));
  /* tall windows, light behind them in some: a pointed arch of stone round each */
  st.push(...round(8, i => [54, 154].flatMap((y, k) => { const on = hash(i * 3 + v, k) < 0.55; gl.push(...(on ? turn([lit(6.4, 24, 0.6, 0, y, R + 0.6, LAMP)], (i + 0.5) / 8 * TAU) : [])); ir.push(...turn([...(on ? [] : [box(7, 25, 0.8, 0, y, R + 0.4, INK)]), box(0.8, 25, 0.7, 0, y, R + 1.1, I3), box(7, 0.8, 0.7, 0, y + 4, R + 1.1, I3), box(7, 0.8, 0.7, 0, y - 5, R + 1.1, I3)], (i + 0.5) / 8 * TAU));
    return [...rim(box(3.4, 29, 4, -5.4, y, R + 1, S2), 0.4), ...rim(box(3.4, 29, 4, 5.4, y, R + 1, S2), 0.4), ...rim(box(16, 3.6, 6, 0, y - 15, R + 1.4, S2), 0.4), ...[-1, 1].map(s => [new THREE.BoxGeometry(11, 3.6, 4.4).rotateZ(-s * 0.72).translate(s * 3.4, y + 17, R + 1), S2])]; }), 0.5));
  if (v === 0) { /* the raven's red cloth, torn at its hem */ ir.push(...round(4, i => [box(17, 1.6, 1.6, 0, 182, R + 8.2, GOLD), box(14, 98, 0.6, 0, 132, R + 7.6, RED), box(1.2, 98, 0.9, -5.6, 132, R + 7.8, GOLD), box(1.2, 98, 0.9, 5.6, 132, R + 7.8, GOLD), ...[-4.8, 0, 4.8].map((x, k) => box(3.6, 7 + 4 * k % 5, 0.6, x, 81, R + 7.6, RED))], 0)); }
  if (v === 1) { /* pipes and a gallery of iron, lamps on it */ ir.push(...round(4, i => [...[-4, 0, 4].map((x, k) => [new THREE.CylinderGeometry(1.7, 1.7, H, 8).translate(x, H / 2, R + 9), k === 1 ? RUST : I2]), ...[30, 90, 150].map(y => box(14, 3, 4, 0, y, R + 9, I3))], 0.5)); ir.push(tube(1.1, R + 12, 118, I2), tube(1.1, R + 12, 112, I2), ...round(32, () => [box(1, 10, 1, 0, 114, R + 12, I3), box(20, 1.4, 11, 0, 108.6, R + 6, I1)])); gl.push(...round(16, () => [[new THREE.IcosahedronGeometry(1.5, 0).translate(0, 121, R + 12), LAMP]])); }
  if (v === 2) { /* arrow lights and spikes against planes */ st.push(...round(16, () => [...rim(skin([-4, 4].map(d => [[d, 60, R], [d, 78, R], [d, 78, R + 13], [d, 72, R + 13]].map(([a, b, c]) => [a, b, c])), S3, 0.3), 0.3)], 0.5)); ir.push(...round(16, () => [[new THREE.ConeGeometry(1.6, 20, 6).rotateX(PI / 2).translate(0, 75, R + 21), I2]], 0.5)); gl.push(...round(8, () => [lit(2, 2, 1, 0, 84, R + 8, EMBER)])); }
  /* creeper on the wall, green below, red above, in the lee of a buttress */
  for (let k = 0; k < 4; k++) { const a0 = hash(k, v + 40) * TAU, y0 = hash(k, v + 41) * 90; for (let j = 0; j < 46; j++) { const f = j / 46, y = y0 + f * 100, a = a0 + (hash(j, k + 7) - 0.5) * (0.34 - 0.2 * f), q = 3.4 + 4 * hash(k, j + 9); st.push([new THREE.IcosahedronGeometry(q, 0).scale(1, 1, 0.4).rotateY(a).translate(sin(a) * (R + 1), y, cos(a) * (R + 1)), LEAF[Math.min(3, Math.floor(f * 2.6 + hash(j, k) * 1.6))]]); } }
  /* turrets that hang from the wall, with roofs of blue slate */
  const turret = (y, a, k) => { const q = [...rim([new THREE.CylinderGeometry(13 * k, 12 * k, 40 * k, 12).translate(0, y, R + 7), S2], 0.6), ...rim([new THREE.ConeGeometry(12.6 * k, 26 * k, 12).rotateX(PI).translate(0, y - 33 * k, R + 7), S3], 0.5), ...rim([new THREE.CylinderGeometry(15 * k, 14 * k, 5 * k, 12).translate(0, y + 20 * k, R + 7), S3], 0.5)]; st.push(...turn(q, a));
    ir.push(...turn([...rim([new THREE.ConeGeometry(16.6 * k, 34 * k, 12).translate(0, y + 39 * k, R + 7), SL], 0.5), [new THREE.CylinderGeometry(8.6 * k, 9.4 * k, 1.4, 12).translate(0, y + 39 * k, R + 7), SL2], cyl(0.6, 0.6, 12 * k, 0, y + 60 * k, R + 7, GOLD), box(4, 12, 0.8, 0, y, R + 7 + 12.6 * k, INK)], a)); gl.push(...turn([lit(2.4, 9, 0.8, 0, y, R + 7.4 + 12.7 * k, LAMP)], a)); };
  if (v !== 1) for (const [y, a, k] of v ? [[128, 0.5, 1], [128, 2.6, 1], [128, 4.7, 1]] : [[60, 1.5, 1.15], [60, 4.7, 1.15]]) turret(y, a, k);
  return kit(st, ir, gl);
}

/* a deck's stone ring, growing out of the wall on corbels: its floor at y, from the wall to R */
const corbels = (st, n, r0, R, y, c = S3) => st.push(...round(n, i => rim(skin([-3.6, 3.6].map(d => [[d, y - 40, r0 - 4], [d, y - 40, r0 + 2], [d, y - 9, R - 3], [d, y, R - 1], [d, y, r0 - 4]]), i % 2 ? c : S2, 0.3), 0.4)));
export function deckKits() {
  const out = {};
  { const st = [], ir = [], gl = []; corbels(st, 24, 104, 134, -14); st.push(...ringOf(136, 134, 6, -11, S2), ...ringOf(120, 120, 24, 4, S1), ...ringOf(134, 134, 5, 17, S3), ...crown(129, 0, 20, 0, 48, S2, 1.6)); /* twelve chambers in it; the wall between them */
    st.push(...round(12, () => [...rim(box(14, 26, 18, 0, 3, 124, S2), 0.6), ...rim(box(17, 5, 21, 0, 18, 124.6, S3), 0.5)], 0.5)); ir.push(...round(12, () => [box(8, 14, 0.8, 0, 3, 133.6, RED), box(9.4, 1.4, 1.2, 0, 10, 133.8, GOLD)], 0.5), tube(2, 137, -14, I2)); gl.push(...round(12, () => [lit(2.4, 2.4, 1, 0, -11.4, 136, LAMP)], 0.5)); /* the magazine's chimneys */
    ir.push(...round(6, () => [[new THREE.CylinderGeometry(4, 5, 34, 12).translate(0, 36, 112), I1], [new THREE.TorusGeometry(4.4, 1, 6, 14).rotateX(PI / 2).translate(0, 53, 112), I2]], 0.25)); out.guns = kit(st, ir, gl); }
  { const st = [], ir = [], gl = []; corbels(st, 20, 102, 126, -26); st.push(...ringOf(128, 126, 7, -23, S2), ...ringOf(114, 114, 66, 14, S1), ...ringOf(128, 118, 8, 50, S3)); /* a block over each door, a platform before it */
    st.push(...round(4, () => [...rim(box(13, 62, 26, -34, 8, 114, S2), 0.8), ...rim(box(13, 62, 26, 34, 8, 114, S2), 0.8), ...rim(box(86, 12, 28, 0, 32, 114, S3), 0.8), merlon(-24, 38, 124, 0, S2, 2), merlon(-8, 38, 124, 0, S2, 2), merlon(8, 38, 124, 0, S2, 2), merlon(24, 38, 124, 0, S2, 2)].flat().filter(q => Array.isArray(q) && q[0].isBufferGeometry)));
    ir.push(...round(4, () => [...rim(box(56, 3, 30, 0, -20, 136, I1), 0.5), ...[-20, 0, 20].map(x => box(1.6, 3.4, 30, x, -19.6, 136, GOLD)), ...[-24, 24].map(x => [new THREE.BoxGeometry(2, 34, 2).rotateX(0.85).translate(x, -32, 134), I2]), box(60, 3, 3, 0, 24, 128.6, I2)])); gl.push(...round(4, () => [-25, -12, 0, 12, 25].map(x => lit(1.8, 1.2, 1.8, x, -17.8, 149, LAMP)))); gl.push(...round(4, () => [lit(3, 3, 1, -34, 26, 128, EMBER), lit(3, 3, 1, 34, 26, 128, EMBER)])); out.hangar = kit(st, ir, gl); }
  { const st = [], ir = [], gl = []; st.push(...ringOf(106, 106, 40, 0, S4)); ir.push(...ringOf(112, 112, 9, 26, I1), ...ringOf(112, 112, 9, -26, I1), tube(3, 114, 26, RUST), tube(3, 114, -26, RUST), ...round(24, i => [...rim(box(5, 46, 6, 0, 0, 110, i % 3 ? I2 : I1), 0.5)])); gl.push(...round(24, () => [lit(8, 30, 1, 0, 0, 106.6, [1.9, 0.5, 0.1])], 0.5)); out.wheel = kit(st, ir, gl); }
  { const st = [], ir = [], gl = []; corbels(st, 20, 88, 112, -40); st.push(...ringOf(114, 112, 9, -36, S2), ...ringOf(112, 114, 3, -30, S4), ...crown(109, 0, -30, 0, 30, S2, 2.2), ...ringOf(60, 78, 50, -8, S1), ...ringOf(64, 62, 6, 19, S2)); /* the perch: a cage of iron horns round the top */
    ir.push(...round(10, i => [[new THREE.ConeGeometry(4.4, 90, 7).rotateX(-0.42).translate(0, 8, 92), i % 2 ? I2 : I1]], 0.5), tube(3, 92, 6, I2)); gl.push(...round(10, () => [[new THREE.IcosahedronGeometry(4, 0).translate(0, -24, 100), FIRE]])); out.crown = kit(st, ir, gl); }
  return out;
}
/* one of the fire wheels: a ring of iron with two arms, 180 degrees apart; a nozzle all along the outer beam (up, down: how far the curtain reaches from the ring) */
export function wheelKit() {
  const ir = [], gl = []; ir.push(tube(4.6, 119, 0, I1), tube(1.6, 125, 0, RUST), ...round(20, () => [...rim(box(4, 13, 8, 0, 0, 119, I2), 0.4)]), ...round(2, () => [...rim(box(12, 11, 54, 0, 0, 144, I1), 0.8), box(4, 14, 50, 0, 0, 143, RUST), ...rim(box(18, 18, 9, 0, 0, 170, I2), 0.8)]));
  gl.push(...round(2, () => [lit(13, 2.4, 2, 0, 0, 158, FIRE), lit(13, 2.4, 2, 0, 0, 146, FIRE), lit(13, 2.4, 2, 0, 0, 134, FIRE)])); return kit([], ir, gl);
}

export function partKits() {
  const K = {}, one = (ir, gl = []) => ({ iron: lay(ir), glow: glowGeo(gl) }), P = (a, b, c, d, e, f, q) => rim(box(a, b, c, d, e, f, q), 0.5);
  K.cas = one([...P(21, 19, 12, 0, 0, -3, I1), ...rim(skin([-10, 10].map(x => [[x, -9, 2], [x, -9, 7], [x, 0, 10], [x, 9, 6], [x, 9, 2]]), I2, 0.4), 0.4), box(23, 2.4, 15, 0, 10.4, 0, I3), ...[-7.6, 7.6].flatMap(x => [-5, 5].map(y => box(1.8, 1.8, 1, x, y, 8.8, I4)))], [lit(15, 1.4, 1, 0, 6.6, 8.4, EMBER)]);
  K.casBarrel = one([-4.2, 4.2].flatMap(x => [...rim([new THREE.CylinderGeometry(2.3, 2.6, 21, 12).rotateX(PI / 2).translate(x, 0, 13), GUN], 0.3), [new THREE.CylinderGeometry(3.1, 3.1, 4.4, 12).rotateX(PI / 2).translate(x, 0, 22), STEEL], [new THREE.CylinderGeometry(1.6, 1.6, 0.6, 12).rotateX(PI / 2).translate(x, 0, 24.3), INK]]));
  K.casDead = one([box(19, 17, 8, 0, 0, -6, INK), [new THREE.BoxGeometry(18, 7, 3).rotateZ(0.5).rotateX(0.4).translate(-3, -6, 4), I3], [new THREE.CylinderGeometry(2.2, 2.6, 15, 8).rotateZ(0.9).rotateY(0.6).translate(6, -3, 6), DARK]], [lit(11, 8, 1, 1, 2, -1.8, [1.7, 0.45, 0.08])]);
  K.door = one([...P(3, 38, 5, -28, 0, 0, I1), ...P(3, 38, 5, 28, 0, 0, I1), ...P(60, 5, 6, 0, 20, 0, I2), box(54, 37, 1, 0, 0, -16, INK), box(54, 2, 16, 0, -18, -8, I3), ...[-18, 0, 18].map(x => box(1.6, 36, 1.6, x, 0, -14, I2))], [lit(50, 2, 1, 0, 14, -14, LAMP), lit(50, 2, 1, 0, 4, -14.6, [1.5, 0.8, 0.3]), lit(1.4, 30, 1, -25, 0, -13, LAMP), lit(1.4, 30, 1, 25, 0, -13, LAMP)]);
  K.leaf = one([...P(26.5, 36, 3.4, 0, 0, 0, I1), ...[-12, 0, 12].map(y => box(25, 2, 1.4, 0, y, 2, I2)), [new THREE.BoxGeometry(33, 2.2, 1.2).rotateZ(0.9).translate(0, 0, 1.9), RUST], ...Array.from({ length: 5 }, (_, i) => [new THREE.BoxGeometry(3, 5, 0.6).rotateZ(-0.7).translate(-10 + i * 5, -15, 1.9), i % 2 ? GOLD : INK])]);
  K.doorDead = one([box(54, 37, 1, 0, 0, -12, INK), [new THREE.BoxGeometry(24, 30, 3).rotateZ(0.42).rotateY(0.5).translate(-15, -5, 2), I3], [new THREE.BoxGeometry(21, 22, 3).rotateZ(-0.6).rotateX(0.5).translate(15, -9, 4), B3], ...P(60, 5, 6, 0, 20, 0, I3)], [lit(38, 20, 1, 0, 0, -9, [2, 0.6, 0.1])]);
  K.taa = one([...rim(cyl(9, 11, 5, 0, -7, 0, S3), 0.4), ...rim(cyl(7, 8, 6, 0, -3, 0, I1), 0.4)]);
  K.taaGun = one([...P(9, 7, 9, 0, 0, 0, I2), ...[-2.6, 2.6].flatMap(x => [[new THREE.CylinderGeometry(1, 1.2, 17, 8).rotateX(PI / 2).translate(x, 0, 11), GUN], [new THREE.CylinderGeometry(1.7, 1.7, 3, 8).rotateX(PI / 2).translate(x, 0, 18), STEEL]])], [lit(3, 1.4, 1, 0, 2, 4.8, EMBER)]);
  K.taaDead = one([...rim(cyl(9, 11, 5, 0, -7, 0, S4), 0.4), [new THREE.BoxGeometry(9, 5, 8).rotateZ(0.5).rotateY(0.6).translate(1, -2, 1), DARK]], [lit(5, 2, 4, 0, -3.6, 1, [1.6, 0.4, 0.08])]);
  K.vent = one([...rim([new THREE.CylinderGeometry(14, 17, 13, 10).rotateX(PI / 2), I1], 0.6), [new THREE.TorusGeometry(13, 2.2, 6, 20).translate(0, 0, 7), I2], ...[-7, 0, 7].map(x => box(2.2, 23, 2.4, x, 0, 7, I3)), ...round(6, () => []).concat(Array.from({ length: 6 }, (_, i) => box(2.4, 2.4, 2, 13 * sin(i * TAU / 6), 13 * cos(i * TAU / 6), 8.6, I4)))]);
  K.ventGlow = new THREE.CircleGeometry(12, 18).translate(0, 0, 6.2);
  K.ventDead = one([...rim([new THREE.CylinderGeometry(13, 17, 9, 10).rotateX(PI / 2), B3], 0.6), [new THREE.TorusGeometry(12, 2.2, 5, 12, 4).rotateZ(1).rotateX(0.3).translate(0, 0, 5), I3]], [lit(9, 9, 1, 0, 0, 4.4, [1.4, 0.34, 0.06])]);
  return K;
}

/* the iron raven: 230 from wing tip to wing tip */
export const WING = [17, 16, 4], HEAD = [0, 34, 12], HEART = [0, -14, 21];
export function ravenKit() {
  const hull = (L, c, t = 0.6) => rim(skin(L.map(([y, w, d, z]) => Array.from({ length: 12 }, (_, i) => { const a = (i + 0.5) / 12 * TAU; return [sin(a) * w, y, z + cos(a) * d]; })), c, t), 0.5), P = (a, b, c, d, e, f, q) => rim(box(a, b, c, d, e, f, q), 0.4), K = {};
  /* the body: plates one over the other like feathers, open between the wings, where the heart hangs in its cage */
  const plates = Array.from({ length: 5 }, (_, r) => Array.from({ length: 7 }, (_, i) => { const a = (i - 3) * 0.44, y = 24 - r * 13, w = 21 - Math.abs(r - 1.6) * 2.6; if (Math.abs(i - 3) < 2 && r > 1 && r < 4) return null; return rim([new THREE.BoxGeometry(10.5, 16, 2).rotateX(-0.16).translate(0, 0, w * 0.86).rotateY(a).translate(0, y, 0), (i + r) % 2 ? B1 : B2], 0.3); })).flat().filter(Boolean).flat();
  K.body = lay([...hull([[-46, 6, 5, -4], [-34, 13, 11, -2], [-14, 19, 15, 0], [8, 21, 17, 0], [24, 17, 14, 1], [36, 10, 10, 5]], B3), ...plates, ...both(s => [...P(9, 13, 11, s * 17, 16, 2, B2), [new THREE.CylinderGeometry(3.4, 4.2, 22, 8).rotateX(-0.5).translate(s * 10, -30, -14), I2], ...[-1, 0, 1].map(k => [new THREE.ConeGeometry(1.9, 15, 6).rotateX(-PI / 2 - 0.7).rotateY(k * 0.45).translate(s * 10 + k * 3, -40, -24), I4])])]);
  K.tail = lay([-2, -1, 0, 1, 2].flatMap(k => feather(56 - 6 * Math.abs(k), 7, [0, 0, 0], 0, 0, k % 2 ? B2 : B1, 1.4).map(([g, c]) => [g.rotateX(PI / 2).rotateZ(-PI / 2 + k * 0.2).translate(k * 3, 0, -k * k), c])));
  /* the head: a heavy straight beak, a beard of small blades, a brow over each eye */
  K.head = lay([...hull([[-9, 9, 8, -2], [0, 11, 11, 0], [9, 10, 11, 2], [16, 6, 7, 2]], B1), ...rim(skin([[8, 5.6, 5.4], [18, 4.4, 4.4], [29, 2.4, 2.6], [35, 0.6, 0.8]].map(([z, w, h]) => [[-w, 4, z], [0, 4 + h, z], [w, 4, z], [w * 0.8, 3, z], [-w * 0.8, 3, z]]), I3, 0.3), 0.3), ...rim(skin([[8, 4.4], [18, 3.4], [28, 1.4]].map(([z, w]) => [[-w, 1.6, z], [w, 1.6, z], [w * 0.6, -1.6 + z * 0.06, z], [-w * 0.6, -1.6 + z * 0.06, z]]), I1, 0.3), 0.3), ...both(s => [[new THREE.BoxGeometry(7, 2, 9).rotateZ(-s * 0.45).rotateY(s * 0.5).translate(s * 7, 11, 9), B2]]), ...Array.from({ length: 7 }, (_, i) => [new THREE.ConeGeometry(1.8, 13, 4).rotateX(-2.7).translate((i - 3) * 2.7, -11, 7 - Math.abs(i - 3)), i % 2 ? B2 : B1])]);
  K.eyes = glowGeo([-1, 1].map(s => [new THREE.SphereGeometry(2.3, 10, 8).translate(s * 8, 7.6, 9.4), [3.4, 0.5, 0.1]]));
  /* the right wing: an arm of iron, coverts, eleven long feathers, spread out and down */
  const arm = [[0, 0], [38, 13], [72, 6]], beam = (a, b, r, c) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return rim([new THREE.CylinderGeometry(r * 0.8, r, l + 4, 8).rotateZ(Math.atan2(dy, dx) - PI / 2).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0), c], 0.4); }, fe = (x, y, l, w, a, z, c) => feather(l, w, [0, 0, 0], 0, 0, c, 1.2).map(([g, q]) => [g.rotateX(PI / 2).rotateZ(a).translate(x, y, z), q]);
  const W = []; for (let i = 0; i < 12; i++) { const f = i / 11, s = f * 2, k = s < 1 ? 0 : 1, u = s - k > 1 ? 1 : s - k, x = arm[k][0] + (arm[k + 1][0] - arm[k][0]) * u, y = arm[k][1] + (arm[k + 1][1] - arm[k][1]) * u; W.push(...fe(x, y, 46 + 14 * f, 6.4, -1.5 + 1.32 * f * f, -2.4 + i * 0.12, i % 2 ? B1 : B2)); if (i < 11) W.push(...fe(x, y + 1, 25 + 6 * f, 5.4, -1.45 + 1.2 * f * f, 1.2 + i * 0.1, i % 2 ? B2 : I1)); }
  K.wing = lay([...W, ...beam(arm[0], arm[1], 5, I1), ...beam(arm[1], arm[2], 4, I2), ...rim([new THREE.CylinderGeometry(6, 6, 9, 12).rotateX(PI / 2).translate(38, 13, 1), I2], 0.4), ...rim([new THREE.CylinderGeometry(7, 7, 11, 12).rotateX(PI / 2), I2], 0.4)]);
  K.gun = lay([...rim([new THREE.CylinderGeometry(9, 10, 9, 14).rotateX(PI / 2), I1], 0.5), ...P(12, 10, 8, 0, 0, 6, I2), ...[-3, 3].flatMap(x => [[new THREE.CylinderGeometry(1.7, 2, 19, 10).rotateX(PI / 2).translate(x, 0, 16), GUN], [new THREE.CylinderGeometry(2.6, 2.6, 4, 10).rotateX(PI / 2).translate(x, 0, 24), STEEL]])]);
  K.heart = new THREE.IcosahedronGeometry(10.5, 2); K.cage = lay([...Array.from({ length: 5 }, (_, i) => [new THREE.TorusGeometry(13.5, 1.5, 6, 18, PI).rotateX(PI / 2).rotateZ(0).translate(0, -11 + i * 5.5, 0), i % 2 ? I2 : I4])]);
  return K;
}
