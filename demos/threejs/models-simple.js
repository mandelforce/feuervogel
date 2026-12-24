/* Three.js demo: the small things on the ground and on the water once more, simpler (?models=simple, or Menu, Picture, Models): tanks, ground defences, boats and the road vehicles beside them.
   Why: on a phone a tank is about a thumbnail wide, and what is smaller than a unit (rivets, grilles, tools, rails, patches of camouflage) blurs into noise there. So: few, big, calm shapes; each part one colour; the top of a
   thing clearly lighter than its sides, a turret lighter than its hull; one accent at most; the same dark outline.
   The detailed models (models.js, models-ground.js, sea3d.js) stay as they are. A kit here has the same fields as its detailed one, the same size, pivots, heights and muzzles (tests/threejs-simple.mjs holds one against the
   other), so main.js, the wrecks and the hits do not know which they have. */
import * as THREE from 'three';
import { lin, merge, INK, DARK, GLINT, WHITE, GUN, STEEL, raw, box, cyl, rod, axle, smooth, rim, skin, solid, shell, paint, hitMat, both, belts, shipHull } from './models.js';

const { PI, sin, cos, min, max } = Math, RED = lin(0xa8281e), YEL = lin(0xcaa42c), LAMP = lin(0xffe89a);
/* ---------- the parts */
const oct = (w, zb, zf, cb, cf = cb) => [[w, zb + cb], [w, zf - cf], [w - cf, zf], [cf - w, zf], [-w, zf - cf], [-w, zb + cb], [cb - w, zb], [w - cb, zb]];                    /* a box's plan with its corners cut */
const disc = (rx, rz, z = 0, n = 12) => Array.from({ length: n }, (_, i) => { const a = -(i + 0.5) / n * 2 * PI; return [cos(a) * rx, z + sin(a) * rz]; });                        /* a round one */
const block = (plan, y, h, k, side, top, lean = 0, line = 0.45) => rim(shell(plan, y, [[0, 1], [h * 0.68, (1 + k) / 2 + 0.04], [h, k]], i => i ? top : side, lean), line);       /* armour on such a plan: sides, a broad bevel, the roof */
const flat = (plan, y, c) => { const p = []; for (let i = 1; i + 1 < plan.length; i++) for (const q of [plan[0], plan[i + 1], plan[i]]) p.push(q[0], y, q[1]); const [a, b, d] = [p.slice(0, 3), p.slice(3, 6), p.slice(6, 9)]; if ((b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]) < 0) for (let i = 0; i < p.length; i += 9) for (let v = 0; v < 3; v++) [p[i + 3 + v], p[i + 6 + v]] = [p[i + 6 + v], p[i + 3 + v]]; return [raw(p), c]; }; /* paint on a deck, seen from above */
/* a barrel along +z, z0 to z1: a tube and a thick muzzle with its dark bore */
const barrel = (x, y, z0, z1, r, { k = 1.4, m = 2.4, n = 8, line = 0.3 } = {}) => [...rim(rod(r, r * 0.92, z1 - z0 - m * 0.5, x, y, z0, GUN, n), line), ...rim(rod(r * k, r * k, m, x, y, z1 - m, STEEL, n), line), rod(r * 0.8, r * 0.8, 0.12, x, y, z1 - 0.05, DARK, n)];
/* a wall of sandbags all in one: a round roll of cloth, light and dark by turns */
const SAND = [lin(0xb9a26c), lin(0xa38c58)];
const wall = (R, w, h, y, n = 11, x = 0, z = 0) => {
  const S = [[w, 0], [w, h * 0.55], [w * 0.45, h], [-w * 0.45, h], [-w, h * 0.55], [-w, 0]], N = n * 2, pos = [], col = [], P = (i, k) => { const a = i / N * 2 * PI, q = i % 2 ? 1 : 0.9, r = R + S[k][0] * q; return [x + cos(a) * r, y + S[k][1] * (i % 2 ? 1 : 0.88), z + sin(a) * r]; };
  for (let i = 0; i < N; i++) for (let k = 0; k + 1 < S.length; k++) { const a = P(i, k), b = P(i, k + 1), c = P((i + 1) % N, k + 1), d = P((i + 1) % N, k), t = SAND[(i >> 1) % 2 || (i >> 1) === n - 1 ? 1 : 0]; for (const q of [a, b, c, a, c, d]) { pos.push(...q); col.push(...t); } }
  return rim([smooth(raw(pos, col), 1), null], 0.35);
};

/* ================= the tanks: tracks with broad links, a plain hull, a big bright turret, one hatch, one thick gun */
let links = null;
function trackMats() {
  if (!links) { const c = document.createElement('canvas'); c.width = 4; c.height = 16; const x = c.getContext('2d'); x.fillStyle = '#1c1c1f'; x.fillRect(0, 0, 4, 16); x.fillStyle = '#3d3e43'; x.fillRect(0, 2, 4, 10);
    links = [0, 0.5].map(o => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.offset.y = o; return t; }); }
  return links.map(t => new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, metalness: 0.2, envMapIntensity: 0.35 }));
}
/* C: [side, light, shade, dark], low: the hull's own colour, darker than the turret; T: the turret { plan, h, k, at: the hatch's place, r: its size }; guns as the detailed kit has them, gy the barrels' height, gk their muzzle */
function tank({ W, L, xi, r, deck, C, T, guns, gy, gk = {}, mantlet, more = [], onHull = [], low = C[0] }) {
  const [S1, S2, S3, S4] = C, w = xi + 0.1, q = L / 12, h = deck / 7.1, mat = paint({ roughness: 0.78 });
  const P = [[11.7, 3.3], [8.2, 6.2], [5.6, 7.1], [-10.2, 7.1], [-11.6, 5.8], [-11.3, 2.2], [-9, 1.4], [9.6, 1.4]].map(([z, y]) => [z * q, y * h]);
  const body = [...rim(skin([-w, w].map(x => P.map(([z, y]) => [x, y, z])), (i, k) => k < 3 ? low : S3, 0.3), 0.45), box(w * 1.5, 0.3, L * 0.34, 0, deck, -L * 0.62, S4), ...both(s => rod(1.25, 1.25, 0.7, s * w * 0.7, 5.8 * h, 9.6 * q, LAMP, 8)), ...onHull];
  for (const s of [1, -1]) for (let i = 0; i < 4; i++) body.push(axle(r * 0.72, 0.6, s * (W - 0.05), r * 0.72 + 0.4, (i - 1.5) * (L - r) * 0.52, S3, 10));
  const tur = [...block(T.plan, 0.2, T.h, T.k, S1, S2, 0, 0.5), ...rim(cyl(T.r * 0.92, T.r, 0.9, T.at[0], T.h + 0.5, T.at[1], S3, 1, 1, 10), 0.25), ...rim(box(mantlet[0], mantlet[1], mantlet[3] - mantlet[2], 0, gy, (mantlet[2] + mantlet[3]) / 2, S3), 0.35), ...guns.flatMap(g => barrel(g.x, gy, mantlet[3] - 0.4, g.z1, g.r * 1.12, gk)), ...more];
  return { hull: belts({ W, xi, half: L, r, pitch: 3.7 }), hullMat: trackMats(), wheels: merge(body), wheelMat: mat, tur: merge(tur), turMat: mat, body: mat, hit: hitMat(), deck, under: 0, len: 2 * L, guns };
}
const TANKS = {
  tank: () => { const C = [0xa88f52, 0xcdb67a, 0x7d683c, 0x473a22].map(lin); return tank({ W: 9, L: 12, xi: 5.1, r: 2.4, deck: 7.1, C, T: { plan: oct(5.9, -7.6, 4.7, 2.3, 2.7), h: 4.1, k: 0.7, at: [-1.6, -2.8], r: 1.9 }, guns: [{ x: 0, z0: 5, z1: 15.7, r: 1.32 }], gy: 2.25, low: lin(0x8c7744), mantlet: [5.2, 2.8, 3.8, 6], more: rim(box(6.4, 2, 1.7, 0, 1.8, -8.1, C[2]), 0.35) }); },
  htank: () => { const C = [0x8b9096, 0xb9bdc2, 0x696d73, 0x3a3d43].map(lin); return tank({ W: 11, L: 15, xi: 6.5, r: 2.9, deck: 8.6, C, T: { plan: oct(7.2, -9.9, 5.7, 2.9, 3.3), h: 4.9, k: 0.72, at: [-2.4, -4], r: 2.3 }, guns: [{ x: 0, z0: 7, z1: 20.6, r: 1.4 }], gy: 2.7, low: lin(0x787d84), gk: { m: 3.2, k: 1.45 }, mantlet: [6.8, 3.4, 4.8, 7.2], more: rim(box(8.4, 2.4, 1.7, 0, 2.2, -10, C[2]), 0.35) }); },
  drill: silver => { const C = (silver ? [0x8d95a0, 0xb9c0ca, 0x6d747f, 0x363a42] : [0x5b626d, 0x828a96, 0x454b55, 0x282b31]).map(lin); /* (its skirts: one long plate over either track) */
    return tank({ W: 12, L: 15, xi: 7, r: 2.8, deck: 8.5, C, T: { plan: oct(9.1, -7.2, 5.1, 2.8, 3), h: 4.6, k: 0.78, at: [-3, -2.4], r: 2.3 }, guns: [-3, 0, 3].map(x => ({ x, z0: 6, z1: 20.4, r: 1.12 })), gy: 2.6, gk: { m: 2, k: 1.12, line: 0.22 }, mantlet: [11, 3.2, 4, 6.8], onHull: both(s => rim(box(2.8, 0.7, 24, s * 9.6, 6.5, -0.2, C[1]), 0.35)) }); },
  buechse: night => { const C = (night ? [0x8a9a6c, 0xb0c092, 0x67764e, 0x34402a] : [0x5e6e3c, 0x86955a, 0x465430, 0x232a18]).map(lin), LENS = lin(0x9ad0f0); /* (the range finder's arms, each one bar with its lens) */
    return tank({ W: 9, L: 18, xi: 5, r: 2.7, deck: 10.1, C, T: { plan: [[5.2, -6.2], [5.7, 0], [2.6, 5.4], [-2.6, 5.4], [-5.7, 0], [-5.2, -6.2]], h: 5.3, k: 0.68, at: [-1.4, -2.8], r: 1.8 }, guns: [{ x: 0, z0: 5, z1: 34, r: 1.15 }], gy: 2.8, gk: { m: 4, k: 1.75 }, mantlet: [4.8, 3.2, 3.6, 6.8], more: both(s => [...rim(box(9, 2.2, 2.4, s * 9, 3.3, -5, C[2], s * 0.2), 0.3), ...rim(cyl(1.7, 1.7, 2.8, s * 13, 3.3, -6, C[0], 1, 1.2, 8), 0.3), box(1.6, 0.3, 1.8, s * 13, 4.8, -6, LENS)]) }); },
  ally: burnt => { const C = [0xae9763, 0xd0bb88, 0x877247, 0x46402b].map(lin), star = (r, y, z) => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * PI / 5, q = i % 2 ? r * 0.42 : r; s[i ? 'lineTo' : 'moveTo'](sin(a) * q, cos(a) * q); } return [new THREE.ShapeGeometry(s).rotateX(-PI / 2).translate(0, y, z), WHITE]; };
    const K = tank({ W: 9, L: 12.5, xi: 5.1, r: 2.5, deck: 8, C, T: { plan: disc(6.4, 6.9, -0.6), h: 5.6, k: 0.62, at: [0, -2.8], r: 1.7 }, guns: [{ x: 0, z0: 6, z1: 16.4, r: 1.05 }], gy: 2.7, low: lin(0x94804f), mantlet: [5.6, 3, 4.8, 6.8], more: [star(2.9, 5.95, 1.1), ...rim(box(6.4, 2.6, 3, 0, 2.6, -8.4, lin(0x5c6838)), 0.35)] });
    if (burnt) { K.turMat = K.wheelMat = K.body = K.wheelMat.clone(); K.wheelMat.color.set(0x6a5a4c); K.hullMat.forEach(m => m.color.set(0x80766e)); } return K; },
};

/* ================= the ground defences */
const CON = [0x7f7c73, 0x98948a, 0x65625c, 0x4b4a47].map(lin), HOLE = lin(0x2a2b30), GREY = [0x6e737c, 0x9aa0a9, 0x50555e, 0x2f3238].map(lin), OLIVE = lin(0x66724f), EARTH = lin(0x453824);
const defence = (key, D, base, bw, G, o = {}) => Object.assign({ key, D: Object.assign({ guns: G ? [[0, 0]] : [], gy: 0.4, elev: 0 }, D), hit: hitMat(), mat: paint({ roughness: 0.82, metalness: 0.08 }), base: base && merge(base), bw }, G ? { gun: merge(G.yaw), barrels: merge(G.pitch), by: G.y, bz0: G.z, nBar: G.X.length } : {}, o);
/* the flak: a turntable, a shield of two plates, thick barrels from one cradle */
function flakGun(n, L = 14.4, C = GREY) {
  const X = n === 1 ? [0] : n === 2 ? [-1.75, 1.75] : [-3.3, -1.1, 1.1, 3.3], r = n === 1 ? 1.15 : n === 2 ? 0.85 : 0.66, w = n === 4 ? 4.4 : n === 2 ? 2.9 : 1.9, len = L + 0.8;
  return { y: 3.3, z: -0.8, X, yaw: [...rim(cyl(4, 4.3, 0.9, 0, 0.5, 0, C[2], 1, 1, 12), 0.35), ...both(s => rim(box(5.4 - w * 0.4, 4, 0.9, s * (w * 0.8 + 2.1), 2.9, 1.8, C[1], s * 0.28, 0.12), 0.35))],
    pitch: [...rim(box(w * 2 - 0.6, 2, 4.4, 0, 0, -0.5, C[0]), 0.35), ...X.flatMap(x => barrel(x, 0, 1, len, r, { m: 2, n: 7, k: 1.35, line: n > 1 ? 0.2 : 0.3 }))] };
}
/* an armoured dome with its guns */
function domeGun({ R, zb, zf, H, X, r, L, C = GREY, y, n = 12 }) {
  const m = (zb + zf) / 2, plan = disc(R, (zf - zb) / 2, m, n), w = max(...X) + r + 1, z = zf - 0.6, len = L - z;
  return { y, z, X, yaw: [...rim(shell(plan, 0, [[0, 1], [H * 0.45, 0.97], [H * 0.85, 0.7], [H, 0.42]], i => i > 0 ? C[1] : C[0], 0), 0.45), flat(disc(R * 0.24, R * 0.24, m - R * 0.1, 8), H + 0.1, C[2]), ...rim(box(w * 2, r * 2 + 1.4, R * 0.5, 0, y, zf - R * 0.12, C[2]), 0.35)],
    pitch: X.flatMap(x => barrel(x, 0, 0, len + 0.04, r * 1.08, { m: r * 2.8, k: 1.45, line: r < 1 ? 0.22 : 0.35 })) };
}
const pit = () => [flat(disc(11.5, 11.5, 0, 14), 0.4, EARTH), ...wall(11.1, 1.75, 3, 0)], crate = (x, y, z, w, h, l, ry) => rim(box(w, h, l, 0, 0, 0, OLIVE, ry).map((g, i) => i ? g : g.translate(x, y + h / 2, z)), 0.3);
const stand = (w, c, h, k, side, top, y = 0) => rim(solid(oct(w, -w, w, c), y, oct(w * k, -w * k, w * k, c), y + h, side, top), 0.45);
const DEFS = {
  flak: () => defence('flak', { elev: 0.75 }, pit(), 26, flakGun(1)),
  flak2: () => defence('flak2', { elev: 0.75 }, pit(), 26, flakGun(2)),
  flak4: () => defence('flak4', { elev: 0.75 }, pit(), 26, flakGun(4)),
  flakZ: () => defence('flakZ', { elev: 0.7 }, [...pit(), ...crate(8.2, 2.2, -8.4, 4.6, 2.2, 3.6, 0), ...crate(-8.4, 2.2, 5.4, 4.6, 2.2, 3.4, 0)], 26, flakGun(2, 16.4, [0x868c96, 0xb0b6be, 0x5e636c, 0x33363c].map(lin))),
  bunker: () => defence('bunker', { gy: 6, elev: 0.06 }, [...stand(12.3, 3, 6, 0.93, CON[2], CON[1]), flat(disc(8.2, 8.2, 0, 14), 6.12, CON[3]), ...[0, 1, 2, 3].map(q => { const [g, c] = box(9, 1.6, 0.5, 0, 3.4, 11.9, INK); return [g.rotateY(q * PI / 2), c]; })], 26, domeGun({ R: 6.6, zb: -7.6, zf: 5.2, H: 4.4, X: [0], r: 1.45, L: 15.8, y: 2.1 })),
  aatower() {
    const b = [...stand(19.4, 1.5, 11.6, 0.965, CON[2], CON[0]), ...rim(solid(oct(19.4, -19.4, 19.4, 1.5), 11.4, oct(19.4, -19.4, 19.4, 1.5), 13, CON[0], CON[1]), 0.5), flat(oct(17.4, -17.4, 17.4, 1.2), 13.1, CON[2]), ...[0, 1, 2, 3].flatMap(q => [-8.5, 8.5].map(x => { const [g, c] = box(8, 2.2, 0.5, x, 7, 19.1, INK); return [g.rotateY(q * PI / 2), c]; })), ...block(oct(4.8, -4.8, 4.8, 1.4), 13, 3.6, 0.85, GREY[0], GREY[1])];
    for (const [x, z] of [[-12, -12], [12, -12], [-12, 12], [12, 12]]) b.push(...wall(6, 0.95, 1.5, 13, 8, x, z));
    return defence('aatower', { guns: [[-12, -12], [12, -12], [-12, 12], [12, 12]], gy: 13, elev: 0.6 }, b, 40, domeGun({ R: 4.5, zb: -5, zf: 3.7, H: 3.8, X: [-1.5, 1.5], r: 0.62, L: 12.8, y: 1.9, n: 10 }));
  },
  fortgun: () => defence('fortgun', { gy: 5, elev: 0.05, big: true }, [...stand(16.4, 6.6, 4.8, 0.94, CON[2], CON[1]), flat(disc(12, 12, 0, 16), 4.92, CON[3])], 34, domeGun({ R: 9.5, zb: -12.5, zf: 8.4, H: 6.8, X: [0], r: 2.2, L: 21.8, y: 3.2, C: [0x7c828c, 0xaab0ba, 0x5a5f69, 0x34373e].map(lin), n: 14 })),
  sam() {
    const b = [...stand(15.4, 5, 1.3, 0.97, CON[2], CON[1]), flat(disc(11, 11, 0, 16), 1.42, CON[3]), ...crate(-9.8, 1.3, -10, 5.4, 2.4, 4.6, 0.15)], MIS = lin(0xc4c0b0);
    const yaw = [...rim(cyl(6.4, 6.8, 1.1, 0, 0.6, -2, GREY[3], 1, 1, 14), 0.35), ...rim(solid(oct(6, -16, -9.4, 1.8), 0.4, oct(4.6, -15, -10.4, 1.4), 4.4, GREY[0], GREY[1]), 0.45), ...both(s => rim(box(1.2, 4, 9, s * 7.6, 2.2, -3, GREY[2]), 0.3))];
    const mis = x => [...rim(rod(1.9, 1.9, 18, x, 1.9, 0, MIS, 8), 0.3), [new THREE.ConeGeometry(1.9, 4.4, 8).rotateX(PI / 2).translate(x, 1.9, 20.2), RED], box(4.2, 0.4, 3, x, 1.9, 1.8, GREY[3])], rack = () => [...rim(box(15.4, 1, 19, 0, -0.5, 9.6, GREY[0]), 0.35), ...rim(box(15.6, 3, 1.4, 0, 0.8, -0.9, GREY[1]), 0.35)], fit = X => merge([...rack(), ...X.flatMap(mis)]).scale(1, 1, 0.98);
    return defence('sam', { gy: 1.3, elev: 0.3 }, b, 32, { yaw, pitch: [[fit([-5, 0, 5]), null]], y: 3.9, z: -4.6, X: [-5, 0, 5] }, { empty: fit([0, 5]) });
  },
  search() {
    const K = defence('search', { bh: 2.2 }, [...rim(cyl(6, 6.4, 1.4, 0, 0.8, 0, CON[0], 1, 1, 12), 0.45), ...rim(cyl(3.4, 4, 0.9, 0, 1.9, 0, GREY[2], 1, 1, 10), 0.3)], 14, null);
    K.lamp = merge([...rim(rod(2.6, 3.3, 4.1, 0, 0, -2, GREY[0], 12), 0.4), ...both(s => rim(box(0.9, 3.4, 1.8, s * 3.7, -1.2, 0, GREY[2]), 0.25))]); K.lens = new THREE.CircleGeometry(2.75, 16).translate(0, 0, 2.15); return K;
  },
  radar() { /* the antenna: one bent plate in three leaves, a light frame's edge above */
    const K = defence('radar', { bh: 4.5 }, [...stand(10.4, 1.6, 4.5, 0.96, CON[2], CON[1]), flat(disc(5.4, 5.4, 0, 12), 4.62, CON[3]), box(6, 2, 0.5, 0, 2.6, 10.2, INK)], 24, null);
    K.ant = merge([...[[-6.2, 0.3], [0, 0], [6.2, -0.3]].flatMap(([x, a]) => { const z = -2.4 + (x / 9.4) ** 2 * 1.4; return [...rim(box(6.4, 6, 0.7, 0, 0, 0, GREY[0], a).map((g, i) => i ? g : g.translate(x, 4.3, z)), 0.3), box(6.4, 0.8, 1.2, 0, 0, 0, GREY[1], a).map((g, i) => i ? g : g.translate(x, 7.3, z))]; }), box(0.8, 0.8, 5, 0, 1.4, 1.2, GREY[2]), ...rim(box(1.6, 1.6, 1.6, 0, 1.8, 3.6, RED), 0.25)]);
    K.mast = merge(rim(cyl(1.2, 2.2, 4, 0, 6.5, 0, GREY[2], 1, 1, 8), 0.35)); return K;
  },
  arty() {
    const O = [0x66724f, 0x90a078, 0x4a5439].map(lin), S = [[1.6, 0], [1.6, 1.7], [0.7, 3], [-0.7, 3], [-1.6, 1.7], [-1.6, 0]], N = 9, half = rim(skin(Array.from({ length: N }, (_, i) => { const a = PI + (i / (N - 1) * 1.04 - 0.02) * PI; return S.map(([d, y]) => [cos(a) * (10.1 + d), y, -0.6 + sin(a) * (7.9 + d)]); }), i => SAND[i % 2], 0.9), 0.35);
    const b = [...half, ...both(s => [...rim(box(1.5, 1, 9, 0, 0, 0, O[2], s * -0.42).map((g, i) => i ? g : g.translate(s * 3, 1, -3.4)), 0.3), ...rim(axle(2.6, 1.8, s * 5.6, 2.6, 4.4, DARK, 12), 0.2), axle(1.6, 2.1, s * 5.6, 2.6, 4.4, O[0], 10)])];
    return defence('arty', { guns: [[0, 2]], gy: 2.6, elev: 0.2 }, b, 24, { y: 0.8, z: 0, X: [0], yaw: both(s => rim(box(4, 5.4, 0.9, s * 3, 1.5, 1.1, O[1], s * 0.24, -0.16), 0.35)), pitch: [...rim(box(2.8, 2.6, 4, 0, 0, -1.4, O[0]), 0.35), ...barrel(0, 0, 0, 14.65, 1.35, { m: 2.6 })] });
  },
  popup() {
    const K = defence('popup', {}, [...rim(cyl(8.4, 8.7, 0.4, 0, 0.2, 0, YEL, 1, 1, 16), 0.2), flat(disc(6.4, 6.4, 0, 14), 0.44, INK)], 17, null), G = domeGun({ R: 5.5, zb: -5.6, zf: 5, H: 4.8, X: [-1.5, 1.5], r: 0.75, L: 13, y: 2.6 });
    K.door = merge([...rim(box(6, 0.7, 10, 0, 0, 0, GREY[0]), 0.3), box(1, 0.2, 9.6, 2.3, 0.42, 0, YEL)]); K.pop = merge([cyl(5.3, 5.3, 2.4, 0, -0.4, 0, GREY[3], 1, 1, 12), ...G.yaw]); K.popGun = merge(G.pitch); K.popAt = [G.y, G.z]; return K;
  },
};

/* ================= the boats: a plain hull with one light band along its edge, a dark deck, big upperworks with one lit window, turrets as on the tanks */
const N = { side: lin(0x616c73), low: lin(0x3f474d), keel: lin(0x4a2622), edge: lin(0x9aa4aa), deck: lin(0x454c51), house: lin(0x737d83), roof: lin(0x98a2a8), tur: lin(0x69737a), amber: lin(0xffb24a), red: lin(0x8f2c22) };
/* over cross-sections [[x, y], ...] from the middle of the deck down to the keel, at each z; colour by side */
function hull(Z, sec, cols) {
  const pos = [], col = [], quad = (a, b, c, d, k) => { for (const q of [a, b, c, a, c, d]) { pos.push(...q); col.push(...k); } };
  for (let i = 0; i + 1 < Z.length; i++) { const A = sec(Z[i]), B = sec(Z[i + 1]); for (let k = 0; k + 1 < A.length; k++) for (const s of [1, -1]) { const a = [s * A[k][0], A[k][1], Z[i]], b = [s * B[k][0], B[k][1], Z[i + 1]], e = [s * B[k + 1][0], B[k + 1][1], Z[i + 1]], d = [s * A[k + 1][0], A[k + 1][1], Z[i]]; if (s > 0) quad(a, b, e, d, cols[k]); else quad(a, d, e, b, cols[k]); } }
  const A = sec(Z[0]), z = Z[0]; for (let k = 0; k + 1 < A.length; k++) quad([A[k][0], A[k][1], z], [A[k + 1][0], A[k + 1][1], z], [-A[k + 1][0], A[k + 1][1], z], [-A[k][0], A[k][1], z], cols[max(k, 2)]);
  return [smooth(raw(pos, col), 0.6), null];
}
function shipTurret(R, H, barrels) { const y = H * 0.44 + 0.5; return merge([...block(oct(R, -R * 1.12, R * 0.86, R * 0.45), 0, H + 0.5, 0.72, N.tur, N.roof, 0, R > 4 ? 0.45 : 0.3), ...barrels.flatMap(([x, r, l]) => barrel(x, y, R * 0.5, R * 0.86 + l, r * 1.12, { m: l * 0.22, line: R > 4 ? 0.3 : 0.22 }))]); }
function ship(K) {
  const big = K.key === 'destroyer', mat = paint({ roughness: 0.75, metalness: 0.18 }), Y = big ? 3.4 : 2.1, HL = big ? 40 : 17.5, E = big ? 2 : 1.35, sup = [];
  const H = big ? shipHull(40, 14, 3.4, 2, { n: 2, sh: 0.29, st: -0.7, ink: 1.3, plate: 5 }) : shipHull(17.5, 6.1, 2.1, 1, { n: 2, sh: 0.06, st: -0.6, ink: 1, plate: 4 }); H.part[0].dispose(); /* (its lines are the detailed ship's) */
  const Z = [-1, -0.94, -0.82, -0.6, -0.3, 0, 0.2, 0.4, 0.58, 0.72, 0.84, 0.92, 0.97, 1].map(u => u * HL);
  const sec = z => { const g = H.half(z), w = g / 0.965, y = H.deckY(z); return [[0, y], [max(0, g - E), y], [max(0, g - E), y + 0.8], [g, y + 0.6], [w, y * 0.5], [w * 0.9, 0], [w * 0.55, -1.6], [0, -2]]; };
  if (big) {
    sup.push(...block(oct(6.5, -3.8, 12.9, 1.9, 2.5), Y, 3, 0.95, N.house, N.house), ...block(oct(5.1, 0.4, 11.4, 1.8, 2.4), Y + 2.8, 3.6, 0.86, N.house, N.roof, 0.8), box(7, 1.3, 0.6, 0, Y + 4.7, 10.8, N.amber), ...rim(box(6, 1.2, 1.6, 0, Y + 7, 5.4, N.tur), 0.3), /* (the bridge, its window, the range finder) */
      ...rim(cyl(1, 1.12, 7.6, 0, Y + 3.7, -8.6, N.house, 3.6, 4.3, 14), 0.45), cyl(1.05, 1.06, 1.4, 0, Y + 5.2, -8.6, N.red, 3.7, 4.4, 14), flat(disc(2.9, 3.5, -8.6, 12), Y + 7.65, INK), /* (the funnel) */
      ...both(s => rim(rod(1.15, 1.15, 9, s * 8.4, Y + 1.3, -13, N.tur, 8), 0.3)), ...rim(cyl(0.4, 0.6, 9, 0, Y + 9, 0.7, N.low, 1, 1, 6), 0.2), box(6, 0.6, 0.6, 0, Y + 12, 0.7, N.low));
    K.funnelTop.set(0, Y + 8.4, -8.6);
  } else sup.push(...block(oct(3.6, -6.4, 2.5, 1.1, 1.5), Y - 0.1, 3.3, 0.84, N.house, N.roof, 0.7), box(5, 1.1, 0.5, 0, Y + 1.9, 2.05, N.amber), ...rim(cyl(1.6, 1.8, 2.4, 0, Y + 1.1, -9.4, N.house, 1, 1.15, 10), 0.3), flat(disc(1.2, 1.4, -9.4, 8), Y + 2.35, INK), ...both(s => rim(rod(0.85, 0.85, 7, s * 3.8, Y + 0.9, -12.1, N.tur, 8), 0.25)));
  return Object.assign(K, { hull: merge(rim(hull(Z, sec, [N.deck, INK, N.edge, N.side, N.low, N.keel, N.keel]), 0.3)), hullMat: mat, sup: merge(sup), supMat: mat, grey: mat, fit: null, gun: big ? shipTurret(5.7, 4, [[-2.2, 1.02, 9.6], [2.2, 1.02, 9.6]]) : shipTurret(2.55, 2.1, [[0, 0.72, 6.2]]), gunMat: mat, barrels: null, nBarrels: big ? 2 : 1, mounts: K.mounts.map(m => Object.assign({}, m, { y: H.deckY(m.z) + 0.7 })) });
}
/* the submarine: the same boat as sea3d.js has, its hull in fewer pieces, one plain tower, no wires or rails */
function sub() {
  const HL = 21.5, st = x => { x = min(1, max(0, x)); return x * x * (3 - 2 * x); }, Z = [-1, -0.97, -0.88, -0.7, -0.4, 0, 0.3, 0.55, 0.75, 0.88, 0.96, 1].map(u => u * HL), Y = 1.7;
  const sec = z => { const u = z / HL, w = 2.75 * Math.pow(max(0.0015, 1 - Math.pow(Math.abs(u), z > 0 ? 2.5 : 3.2)), 0.62), t = 1.35 * st(1.25 - Math.abs(z + 1) / 11), dk = min(1.45, w * 0.8), top = 1.75 + 0.5 * st((z - 11) / 10); return [[0, top], [dk, top], [w * 0.86, 0.95], [w + t, -0.1], [w * 0.95 + t * 0.6, -1.5], [w * 0.5, -2.5], [0, -2.8]]; };
  const h = merge([...rim(hull(Z, sec, [N.deck, N.edge, N.side, N.low, N.keel, N.keel].map((c, i) => i > 3 ? lin(0x2c3338) : c)), 0.42), box(5.6, 0.3, 1.7, 0, -0.5, 16.5, N.low), box(5.6, 0.3, 1.7, 0, -0.9, -17.5, N.low)]);
  const sup = merge([...rim(cyl(1.55, 1.75, 3.6, 0, Y + 1.75, 1.6, N.house, 1, 1.95, 12), 0.35), flat(disc(1.2, 2.4, 1.6, 10), Y + 3.62, DARK), box(1.9, 0.7, 0.5, 0, Y + 2.7, 4.75, N.amber), ...rim(cyl(1.5, 1.35, 1.9, 0, Y + 0.95, -3.4, N.roof, 1, 1.7, 10), 0.3)]);
  const scope = merge([cyl(0.28, 0.32, 6, 0.35, Y + 1.4, 1.8, N.edge, 1, 1, 6), box(0.6, 0.5, 0.7, 0.35, Y + 4.5, 1.9, DARK)]), gun = merge(rim(box(1.8, 1.4, 2, 0, 0.7, 0, N.tur), 0.3)), barrels = new THREE.CylinderGeometry(0.4, 0.45, 5, 7).rotateX(PI / 2).translate(0, 1, 3);
  for (const g of [h, sup, scope]) { g.scale(1.42, 1.15, 1); g.computeVertexNormals(); } gun.scale(1.3, 1.15, 1.2); barrels.scale(1.5, 1.2, 1.1);
  const mat = paint({ roughness: 0.6, metalness: 0.25 });
  return { key: 'sub', len: 43, wid: 11, hull: h, hullMat: mat, sup, supMat: mat, grey: mat, fit: null, scope, gun, gunMat: mat, barrels, nBarrels: 1, mounts: [{ x: 0, z: 10, y: 2, aim: 'ta' }], dive: 9.6, funnelTop: null, hit: hitMat() };
}

/* ================= the road vehicles: one body, one roof, one windscreen, big wheels */
const rv = (key, L, lift, body, run) => { const mat = paint({ roughness: 0.82, metalness: 0.06 }); return { key, R: { clear: lift }, L, lift, hit: hitMat(), body: merge(body), bodyMat: mat, tyres: merge(run), tyreMat: mat }; };
const wheels = (X, Z, r, c, w = 1.8) => Z.flatMap(z => both(s => [axle(r, w, s * X, r, z, DARK, 12), axle(r * 0.55, w + 0.2, s * X, r, z, c, 8)]));
/* a lorry's front: the cab, its windscreen, the bonnet with two lamps, wings over the wheels */
const lorry = (P1, P2, P3) => [...block([[4.7, 2.4], [4.7, 7.2], [-4.7, 7.2], [-4.7, 2.4]], 0.2, 6.5, 0.86, P2, P1, 0.9), box(7.4, 2, 0.4, 0, 4.9, 6.9, GLINT, 0, -0.3), ...rim(solid([[-3.4, 7], [3.4, 7], [3, 12.4], [-3, 12.4]].reverse(), 0.2, [[-2.8, 7], [2.8, 7], [2.4, 12.1], [-2.4, 12.1]].reverse(), 3.8, P2, P1), 0.4), ...both(s => [...rim(box(2.6, 1.1, 5.8, s * 4.5, 1.8, 7.6, P3), 0.35), rod(0.95, 0.95, 0.8, s * 4.4, 2.4, 10.6, LAMP, 8)]), box(10.2, 1, 0.8, 0, 0.1, 12.9, GUN)];
const RVS = {
  truck() {
    const P = [0x98a06e, 0x77824e, 0x4f5936].map(lin), C1 = lin(0xa09f7e), C2 = lin(0x74745a), arch = z => [[5.1, 2], [5.1, 6], [3.4, 8.6], [-3.4, 8.6], [-5.1, 6], [-5.1, 2]].map(([x, y]) => [x, y, z]);
    return rv('truck', 26, 2.2, [...rim(skin([arch(-12.6), arch(2)], (i, k) => k === 2 ? C1 : k === 5 ? DARK : C2, 0.3), 0.45), ...[-7.8, -2.8].map(z => box(6.8, 0.3, 0.9, 0, 8.65, z, C2)), ...rim(box(10, 1.7, 14.6, 0, 1.2, -5.2, lin(0x6a5838)), 0.4), ...lorry(...P)], [box(3, 1, 21, 0, 2, -0.4, DARK), ...wheels(5.1, [-5.6, 7.5], 2.35, P[1])]);
  },
  ftruck() {
    const P = [0x7d8a70, 0x66725c, 0x434d3e].map(lin), T = [0xb4bbc4, 0x8a929e, 0x656d79].map(lin), n = 10, ring = (z, k) => Array.from({ length: n }, (_, i) => { const a = (i + 0.5) / n * 2 * PI; return [cos(a) * 5.05 * k, 4.7 + sin(a) * 3.55 * k, z]; });
    return rv('ftruck', 26, 2.2, [...rim(skin([ring(-12.6, 0.84), ring(-11.8, 1), ring(1.4, 1), ring(2.1, 0.84)], (i, k) => sin((k + 1) / n * 2 * PI) > 0.75 ? T[0] : sin((k + 1) / n * 2 * PI) < 0 ? T[2] : T[1], 0.8), 0.45), box(4.4, 0.3, 2.6, 0, 8.25, -2.2, RED), ...rim(cyl(1.5, 1.6, 0.9, 0, 8.4, -8.6, T[2], 1, 1, 8), 0.3), box(8.6, 1.4, 14.6, 0, 1, -5.2, P[2]), ...lorry(...P)], [box(3, 1, 21, 0, 2, -0.4, DARK), ...wheels(5.1, [-5.6, 7.5], 2.35, P[1])]);
  },
  acar() {
    const C = [0x66724f, 0x93a17a, 0x4a5439, 0x2e3524].map(lin), lo = [[-5, -9.7], [5, -9.7], [6, -7], [6, 7.2], [4, 11.6], [-4, 11.6], [-6, 7.2], [-6, -7]], tz = -3.4;
    return rv('acar', 23, 1.8, [...rim(solid(lo.map(([x, z]) => [x * 0.92, z * 0.96]), 0.3, lo, 2.2, C[2], C[2]), 0.4), ...rim(solid(lo, 2.2, [[-3.4, -8.4], [3.4, -8.4], [4.1, -6.6], [4.1, 5], [2.9, 6.6], [-2.9, 6.6], [-4.1, 5], [-4.1, -6.6]], 5.2, C[0], C[0]), 0.4), box(3.6, 0.9, 0.4, 0, 4, 8.4, DARK, 0, -0.95), ...both(s => rod(1, 1, 0.8, s * 4, 3, 9.6, LAMP, 8)),
      ...block(oct(4, tz - 4, tz + 4, 1.6), 5.1, 2.7, 0.78, C[0], C[1]), flat(disc(1.3, 1.3, tz - 0.8, 8), 7.95, C[2]), ...barrel(0.3, 6.4, tz + 3, tz + 14.5, 0.75, { m: 1.6, line: 0.25 })], [box(6, 1.2, 17, 0, 2, 0.6, DARK), ...wheels(6.35, [-7, -2.7, 2.9, 7.2], 2.1, C[0], 1.6)]);
  },
  staff() {
    const B1 = lin(0x3a3d46), B2 = lin(0x565a65), CH = lin(0xb4bcc6), COAT = lin(0x5c6a4c), CAP = lin(0x7c8c70), SEAT = lin(0x5a3a26), X = 0.5, side = [[-4.4, -9.6], [4.4, -9.6], [4.9, -7], [4.9, 2.6], [3.4, 10], [-3.4, 10], [-4.9, 2.6], [-4.9, -7]];
    const man = (x, z) => [...rim(box(2.6, 2, 1.8, x, 4.3, z, COAT), 0.25), cyl(1.15, 1.25, 1.3, x, 6, z, CAP, 1, 1, 8)];
    return rv('staff', 22, 1.6, [...rim(solid(side, 0.2, side.map(([x, z]) => [x * 0.96, z]), 2.9, B1, SEAT), 0.4), ...rim(solid([[-3.7, 2.6], [3.7, 2.6], [2.8, 10], [-2.8, 10]].reverse(), 2.6, [[-2.6, 2.6], [2.6, 2.6], [2, 9.8], [-2, 9.8]].reverse(), 4.4, B1, B2), 0.4), box(8, 2.3, 0.4, 0, 4.7, 2.3, GLINT, 0, -0.35), ...man(-2, -0.4), ...man(2, -0.4), ...man(1.9, -4.8), ...rim(box(8.8, 1.8, 2.8, 0, 3.6, -8, lin(0x6e6e70)), 0.35), box(4, 2.6, 0.7, 0, 2.2, 10.1, CH),
      ...both(s => [...rim(box(2.5, 0.9, 6.4, s * 4.9, 2.6, 6.3, B2), 0.35), ...rim(box(2.5, 0.9, 6, s * 4.9, 2.6, -6.5, B2), 0.35), rod(1, 1, 0.8, s * 3.6, 3.2, 9.6, LAMP, 8)]), box(8.8, 0.7, 0.8, 0, 0.6, 10.7, CH)].map(([g, c]) => [g.translate(X, 0, 0), c]), [box(6, 0.9, 17, 0, 1.7, 0, DARK), ...wheels(5.3, [6.3, -6.5], 1.95, CH, 1.4)].map(([g, c]) => [g.translate(X, 0, 0), c]));
  },
  moto() {
    const C = [0x6b7a56, 0x93a47a, 0x4a553c].map(lin), HEL = lin(0x98a0a8), COAT = lin(0x66745a), X = -3.4, SX = 3.8, man = (x, y, z) => [...rim(box(3, 2.4, 2, x, y + 1.2, z, COAT), 0.25), [new THREE.SphereGeometry(1.35, 8, 4, 0, 2 * PI, 0, PI / 2).translate(x, y + 2.7, z), HEL], cyl(1.4, 1.4, 0.4, x, y + 2.6, z, HEL, 1, 1, 8)];
    return rv('moto', 20, 0, [...man(X, 3.6, -2), ...man(SX, 2.9, -1.2), ...both(s => box(0.8, 0.8, 4.4, X + s * 1.6, 5, 0.6, COAT, s * 0.1)), box(5.2, 0.5, 0.5, X, 4.6, 2.9, GUN), ...rim(box(2.2, 1.7, 4.4, X, 3.2, 0.9, C[1]), 0.25), rod(0.95, 0.95, 0.9, X, 4.1, 3.4, LAMP, 8), box(1, 2.2, 9, X, 1.9, 0, GUN), ...[7.9, -6.6].map(z => box(1.5, 0.4, 3.6, X, 3.7, z, C[1])),
      ...rim(solid([[-2, -5], [2, -5], [2.4, 1.4], [0.6, 7.8], [-0.6, 7.8], [-2.4, 1.4]].map(([x, z]) => [SX + x, z]), 1.1, [[-2.6, -5], [2.6, -5], [3, 1.4], [0.7, 7.8], [-0.7, 7.8], [-3, 1.4]].map(([x, z]) => [SX + x, z]), 3.9, C[2], C[0]), 0.35), ...rim(rod(0.5, 0.42, 5.4, SX + 0.2, 5, 0.8, GUN, 6), 0.2), box(5, 0.6, 0.6, 0.4, 1.9, -1, GUN)],
    [...[7.9, -6.6].map(z => axle(1.75, 1, X, 1.75, z, DARK, 12)), axle(1.6, 0.9, SX + 3.4, 1.6, -2.2, DARK, 12), axle(0.8, 1.2, SX + 3.4, 1.6, -2.2, STEEL, 8)]);
  },
};
/* the kits by main.js's keys */
export const simpleTank = { tank: TANKS.tank, htank: TANKS.htank, drillG: () => TANKS.drill(false), drillS: () => TANKS.drill(true), buechseD: () => TANKS.buechse(false), buechseN: () => TANKS.buechse(true), ally: () => TANKS.ally(false), allyD: () => TANKS.ally(true) };
export const simpleDef = DEFS, simpleRv = RVS, simpleShip = ship, simpleSub = sub;
