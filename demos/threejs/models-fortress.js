/* Feuervogel 3D: Ravenhold as a fortress town (level 4 on the new land; used by main.js and fortress3d.js), in the stone, iron and slate of models-castle.js. It is as wide as the level: a gatehouse and a front of drum
   towers over the ditch, the lower town, the second wall, the inner ward (the foundry on the left, the airfield on the right, two spires between), the third wall, and the court at the Tower's foot. Each ward lies on
   terraces (hill.js): what is long and lies along the hill bends with it, a house stands level.
     townKit(): { bins, floors, mats, crag } as castleKit gives them; townHeight(x, u): how high it stands there (null: outside)
     spireKit(): { stone, iron, glow, stump }: a tall tower along +y; worksKit(k): 'foundry', 'airfield' { stone, iron, glow, ruin }; planeKit(): one parked fighter
   Places: x from the middle, z = -u, u behind the gate. */
import * as THREE from 'three';
import { lin, INK, DARK, STEEL, box, cyl, rod, rim, skin, both, hash } from './models.js';
import { lay, glowGeo, lit, drum, merlon, crown, raven, castleMats, FLOOR, WALL } from './models-castle.js';
import { HALF, TERRACE, GORGE, wardAt } from './hill.js';
const { PI, sin, cos, abs, max, min, round, floor, hypot } = Math;
const S1 = lin(0xb4aea4), S2 = lin(0xd2ccc0), S3 = lin(0x8d8981), S4 = lin(0x5f5c58), SL = lin(0x3f6078), SL2 = lin(0x5b83a0), TILE = lin(0x7c4334), TILE2 = lin(0x9c5a42), I1 = lin(0x3a3f4e), I2 = lin(0x5d6679), I3 = lin(0x232631), I4 = lin(0xa3adc0), RED = lin(0x8e211c), GOLD = lin(0xb08a3a), WOOD = lin(0x6b4a2c), WOOD2 = lin(0x4d3520), RUST = lin(0x74452c), PLASTER = [0xb9a888, 0xa99a86, 0xc2b7a2, 0x9b8a74].map(lin);
const LAMP = [2.2, 1.3, 0.48], FIRE = [3.2, 1.05, 0.22];
const IN = HALF - 21, OUT = HALF; /* the curtain wall */
/* where the game's guns stand (bridge.js, fortMove): forts in the wall, guns on its walk, pop-up guns in the lower town */
export const FORTS = [[196, 12], [196, 432], [186, 230], [186, 690]], GUNS = [110, 330, 530, 770], DRUMS = [72, 134];
export const SPIRES = [[-92, 588], [92, 588]], FOUNDRY = [-138, 716], AIRFIELD = [150, 742], RUNWAY = [118, 176, 474, 884];
const inFort = (x, u, m = 0) => FORTS.some(([a, b]) => abs(abs(x) - a) < 19.6 + m && abs(u - b) < 19.6 + m), onGun = (x, u, m) => GUNS.some(g => hypot(abs(x) - 201, u - g) < 13.6 + m);
const CROSS = [[0, 22, 34], [419, 445, 34], [900, 922, 17]];
export function townHeight(x, u) {
  if (u < GORGE - 8 || u > 1372) return null; const a = abs(x); if (u < -4) return a < 14.6 ? FLOOR : null; if (a > OUT) return null; const g = wardAt(x, u);
  if (inFort(x, u, 0.6)) return FLOOR + g; if (a > IN - 1.4 || onGun(x, u, 0.8)) return WALL + g; if (CROSS.some(([p, q, d]) => u >= p && u < q && a > d)) return WALL + wardAt(60, u) * (u < 30 ? 0 : 0.5); return FLOOR + g;
}
/* what no house may stand on: the road, the guns' places, the tanks' beats, the inner ward's great works */
const FREE = [[42, 120], [125, 120], [42, 210], [125, 210], [42, 300], [125, 300]];
const taken = (x, u, r) => { const a = abs(x); if (a < 24 + r || a > IN - 8 - r) return true; if (u < 40 + r || (u > 400 - r && u < 462 + r) || u > 886 - r || TERRACE.some(t => abs(u - t) < 7 + r)) return true; if (inFort(x, u, 8 + r)) return true; if (u < 419) return FREE.some(([p, q]) => hypot(a - p, u - q) < 17 + r) || [165, 255].some(t => abs(u - t) < 9 + r);
  if (SPIRES.some(([p, q]) => hypot(x - p, u - q) < 27 + r)) return true; if (x > RUNWAY[0] - 10 - r) return true; if (abs(x - FOUNDRY[0]) < 44 + r && abs(u - FOUNDRY[1]) < 50 + r) return true; return [500, 700].some(t => abs(u - t) < 9 + r && a < 80); };
const gable = (w, l, y, h, c, c2) => rim(skin([-1, 1].map(s => [[w, y], [0, y + h], [-w, y]].map(([a, b]) => [a, b, s * l])), (i, q) => q === 0 ? c : q === 1 ? c2 : S4, 0.3), 0.35);
/* a town house, its door to +z: plaster over stone, a steep roof, a chimney, a dormer */
function house(w, l, h, s) {
  const st = [], ir = [], gl = [], p = PLASTER[floor(hash(s, 1) * 4)], blue = hash(s, 2) < 0.62, R = blue ? SL : TILE, R2 = blue ? SL2 : TILE2;
  st.push(...rim(box(w, h + 4, l, 0, h / 2 - 2, 0, p), 0.4), box(w + 0.6, 2.4, l + 0.6, 0, 0.6, 0, S4)); ir.push(...gable(w / 2 + 1.4, l / 2 + 1.2, h - 0.2, w * 0.42, R, R2), ...rim(box(2.2, 5, 2.2, w * 0.24, h + w * 0.34, -l * 0.24, S4), 0.22), box(0.8, 0.8, l + 2.8, 0, h + w * 0.42 + 0.1, 0, I3));
  for (const x of [-w * 0.27, w * 0.27]) { (hash(s, x) < 0.7 ? gl : ir).push(hash(s, x) < 0.7 ? lit(1.8, 2.4, 0.4, x, h * 0.62, l / 2 + 0.1, LAMP) : box(1.8, 2.4, 0.4, x, h * 0.62, l / 2 + 0.1, INK)); ir.push(box(0.8, h, 0.5, x * 1.75, h / 2, l / 2 + 0.1, WOOD2)); } ir.push(box(2.6, 4.2, 0.5, 0, 2.1, l / 2 + 0.2, WOOD2), box(w, 0.7, 0.5, 0, h * 0.42, l / 2 + 0.1, WOOD2));
  if (l > 15) { ir.push(...gable(2.6, 2.6, 0, 2.6, R2, R).map(([g, c]) => [g.rotateY(PI / 2).translate(w * 0.3, h + 1.8, 0), c])); gl.push(lit(0.4, 1.4, 1.6, w * 0.3 + 2.8, h + 1.5, 0, LAMP)); }
  return { st, ir, gl };
}
const BIN = 236;
export function townKit() {
  const stone = [], iron = [], glow = [], bin = u => max(0, min(5, floor((u + 30) / BIN))), to = (A, u, L) => (A[bin(u)] || (A[bin(u)] = [])).push(...L), st = (u, ...L) => to(stone, u, L), ir = (u, ...L) => to(iron, u, L), gl = (u, ...L) => to(glow, u, L);
  /* bent with the hill: every point goes up by the terrace under it (kept clear of the step itself) */
  const bend = (L, x, u0, u1) => { for (const [g] of L) { const P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, P.getY(i) + wardAt(x, max(u0 + 2, min(u1 - 2, -P.getZ(i))))); } return L; };
  const lift = (L, y) => { for (const [g] of L) g.translate(0, y, 0); return L; }, at = (K, x, u, turn = 0) => { const y = FLOOR + wardAt(x, u), m = L => L.map(([g, c, o]) => [g.rotateY(turn).translate(x, y, -u), c, o]); st(u, ...m(K.st)); ir(u, ...m(K.ir)); gl(u, ...m(K.gl)); };
  const teeth = (x0, u0, x1, u1, y, c = S2) => { const l = hypot(x1 - x0, u1 - u0), n = max(1, round(l / 7.6)), a = Math.atan2(x1 - x0, u1 - u0) + PI / 2, L = []; for (let i = 0; i < n; i++) { const f = (i + 0.5) / n, x = x0 + (x1 - x0) * f, u = u0 + (u1 - u0) * f; if (onGun(x, u, 1) || inFort(x, u, 1.5)) continue; L.push(...merlon(x, y, -u, a, hash(i, round(x)) < 0.3 ? S1 : c)); } return L; };
  const cuts = [30, ...TERRACE, 1345];
  for (const s of [1, -1]) {
    /* the curtain wall, cut at every terrace; its outer skin goes deep down the rock */
    for (let i = 0; i + 1 < cuts.length; i++) { const A = cuts[i], B = cuts[i + 1]; for (let u = A; u < B - 1;) { const v = min(B, u + 90), cx = s * (IN + OUT) / 2, l = v - u, m = (u + v) / 2, fort = FORTS.some(([, q]) => q > u - 18 && q < v + 18), w = fort ? 9 : OUT - IN, X = fort ? s * (OUT - 4.5) : cx; st(m, ...bend([...rim(box(w, WALL + 9, l, X, (WALL - 9) / 2, -m, S1), 0.5), box(w - 2.4, 0.3, l - 1, X, WALL + 0.05, -m, S3), ...teeth(s * (OUT - 1.4), u, s * (OUT - 1.4), v, WALL), ...(fort ? [] : teeth(s * (IN + 1.4), u, s * (IN + 1.4), v, WALL))], s * 200, A, B)); u = v; } }
    for (let u = 62; u < 1300; u += 46) if (!inFort(s * 190, u, 8) && !onGun(s * 192, u, 4)) st(u, ...lift(rim(skin([-2.6, 2.6].map(d => [[IN + 0.5, -3], [IN - 4.4, -3], [IN - 3.4, 6], [IN - 0.8, 12.6], [IN + 0.5, 12.6]].map(([x, y]) => [s * x, y, d - u])), S3, 0.3), 0.3), wardAt(s * 190, u)));
    for (const u of GUNS) st(u, ...lift([...drum(13.6, 11.2, 9, s * 201, WALL - 4.4, -u, S3, 0.4, 20), ...drum(13.9, 13.9, 1, s * 201, WALL - 0.4, -u, S2, 0.3, 20)], wardAt(200, u)));
    for (const [x, u] of FORTS) st(u, ...lift(rim(box(41, 6.6, 41, s * x, FLOOR - 2.9, -u, S4), 0.4), wardAt(x, u)));
    /* round towers that stand out of the wall over the rock, with roofs of slate */
    for (const [u, k] of [[300, 1], [570, 1.15], [850, 1.15], [1010, 1], [1180, 1.2], [1330, 1.3]]) { const y = wardAt(200, u) - 4, x = s * 209; st(u, ...lift([...drum(13 * k, 15 * k, 30, x, 4, -u, S1, 0.5), ...drum(15 * k, 13.4 * k, 2.4, x, 19.6, -u, S2), ...crown(13.8 * k, x, 20.6, -u, 12, S2)], y)); ir(u, ...lift([...rim([new THREE.ConeGeometry(12 * k, 10, 16).translate(x, 26, -u), SL], 0.4), [new THREE.CylinderGeometry(6.2 * k, 6.7 * k, 0.6, 16).translate(x, 26, -u), SL2]], y)); }
    /* the cross walls: the front, with its drum towers; the second; the third */
    CROSS.forEach(([a, b, d], i) => { const y = i ? wardAt(60, (a + b) / 2) * 0.5 : 0, e = i < 2 ? 176 : IN, m = (a + b) / 2, L = [...rim(box(e - d, WALL + 9, b - a, s * (d + e) / 2, (WALL - 9) / 2, -m, S1), 0.5), box(e - d - 1, 0.3, b - a - 2.4, s * (d + e) / 2, WALL + 0.05, -m, S3), ...teeth(s * d, a + 1.4, s * e, a + 1.4, WALL), ...teeth(s * d, b - 1.4, s * e, b - 1.4, WALL)]; st(m, ...lift(L, y));
      const D = i === 0 ? DRUMS : i === 1 ? [148] : [60, 124]; for (const x of D) { st(m, ...lift([...drum(14, 16.4, 34, s * x, 4, -m, S1, 0.5), ...drum(16, 14.4, 2.6, s * x, 21.6, -m, S2), ...crown(14.8, s * x, 22.6, -m, 13, S2)], y - 3)); if (i !== 1) ir(m, ...lift([...rim([new THREE.ConeGeometry(12.6, 10, 16).translate(s * x, 28, -m), SL], 0.4), [new THREE.CylinderGeometry(6.6, 7.1, 0.6, 16).translate(s * x, 28, -m), SL2]], y - 3)); gl(m, ...lift([lit(1.8, 5, 0.8, s * x, 9, -m + 15.4, LAMP)], y)); }
      for (const x of i === 0 ? [46, 103, 160] : i === 1 ? [70, 100, 126] : [36, 92, 160]) { const z = -a + 1; ir(m, ...lift([box(8.4, 0.7, 0.9, s * x, 14, z, GOLD), box(7.4, 12.4, 0.35, s * x, 7.8, z, RED), box(0.7, 12.4, 0.5, s * x - 3, 7.8, z, GOLD), box(0.7, 12.4, 0.5, s * x + 3, 7.8, z, GOLD)], y)); } });
    /* the third wall's gateway */
    st(911, ...lift([...rim(box(6.6, 27, 25, s * 15.4, 6.6, -911, S3), 0.5), ...rim(box(8.4, 2, 27, s * 15.4, 20.6, -911, S2), 0.4)], 3)); ir(911, ...raven(s * 15.4, 24.6, -904, 1.25));
    /* the terraces' retaining walls, a parapet on them, stairs beside the ramp */
    for (const t of [215, 655]) { const h = wardAt(60, t + 3), x0 = 31, x1 = IN; st(t, ...rim(box(x1 - x0, h + 4, 4, s * (x0 + x1) / 2, FLOOR + h / 2 - 2, -t - 1, S3), 0.4), ...rim(box(x1 - x0, 1.8, 1.6, s * (x0 + x1) / 2, FLOOR + h + 0.9, -t + 0.6, S2), 0.25)); for (let x = x0 + 8; x < x1 - 4; x += 17) st(t, ...rim(box(3.4, h + 5, 3, s * x, FLOOR + h / 2 - 1, -t + 2, S2), 0.3)); for (let k = 0; k < 7; k++) st(t, box(10, h * (k + 1) / 7 + 1, 2.2, s * 36.5, FLOOR + h * (k + 1) / 14 - 0.5, -t + 15 - k * 2.2, k % 2 ? S2 : S1)); for (const x of [30, 44]) st(t, ...rim(box(2.4, h + 3, 17, s * x, FLOOR + h / 2, -t + 8, S3), 0.25)); }
    /* braziers along the road */
    for (const u of [36, 130, 300, 402, 470, 610, 800, 940, 1080]) { const y = wardAt(0, u), x = s * 20; ir(u, ...lift([...rim(cyl(2.6, 1.5, 2.2, x, FLOOR + 4.4, -u, I1, 1, 1, 10), 0.22), cyl(0.5, 0.9, 3.6, x, FLOOR + 1.6, -u, I3, 1, 1, 6)], y)); gl(u, ...lift([[new THREE.IcosahedronGeometry(1.7, 0).scale(1, 0.55, 1).translate(x, FLOOR + 5.6, -u), [2.6, 0.95, 0.2]]], y)); }
    /* the viaduct over the gorge: its parapets, piers with cutwaters, an arch between each two */
    st(-15, ...rim(box(2.2, 4.6, -GORGE + 6, s * 14, FLOOR + 1, (-GORGE - 2) / 2 + 2, S2), 0.35)); for (let i = 0; i < 4; i++) { const z = 16 + i * 25; st(-15, ...rim(box(3.4, 7, 4, s * 14.4, FLOOR + 2.4, z, S1), 0.3)); if (i % 2) gl(-15, lit(1.6, 1.8, 1.6, s * 14.4, FLOOR + 7, z, LAMP)); }
    /* the front's foot: buttresses down the rock */
    for (const x of [30, 52, 96, 118, 160, 182]) st(-3, ...rim(skin([-3.4, 3.4].map(d => [[-4, 2], [-1, -44], [13, -44], [3, 2]].map(([z, y]) => [s * x + d, y, z])), S3, 0.3), 0.35));
  }
  /* the back wall, the bridge */
  st(1340, ...rim(box(IN * 2, WALL + 9, 18, 0, (WALL - 9) / 2, -1340, S1), 0.5), ...teeth(-IN, 1332, IN, 1332, WALL)); for (let u = -GORGE + 4; u > 3; u -= 4) st(-15, box(27, 1.6, 3.7, 0, FLOOR - 0.8, u - 2, hash(round(u), 3) < 0.5 ? S3 : S4)); for (let i = 0; i < 4; i++) { const z = 16 + i * 25; st(-15, ...rim(box(26, 64, 6.4, 0, FLOOR - 33.6, z, S1), 0.5), ...rim(box(29, 3, 8.4, 0, FLOOR - 16, z, S2), 0.4)); if (i < 3) for (const s of [1, -1]) st(-15, ...rim(skin([10.4, 13].map(x => [[z + 3, -1.6], [z + 3, -15], [z + 6, -8], [z + 12.5, -5], [z + 19, -8], [z + 22, -15], [z + 22, -1.6]].map(([q, y]) => [s * x, FLOOR + y, q])), S2, 0.2), 0.3)); }
  /* the houses: rows along the lanes, close together, no two alike */
  let n = 0; for (let u = 52; u < 886; u += 24) for (let x = -180; x <= 180; x += 23) { const k = n++, w = 13 + 6 * hash(k, 11), l = 12 + 7 * hash(k, 12), X = x + 5 * (hash(k, 13) - 0.5), U = u + 5 * (hash(k, 14) - 0.5); if (taken(X, U, max(w, l) / 2 + 0.6) || hash(k, 15) < 0.08) continue; const t = hash(k, 16) < 0.5 ? 0 : PI / 2; at(house(w, l, 6.5 + 4 * hash(k, 17), k), X, U, t * (hash(k, 18) < 0.5 ? 1 : -1)); }
  /* the market well and the square's raven */
  st(140, ...drum(6, 6.6, 3.4, -84, FLOOR + 1.4, -165, S2, 0.35, 16), cyl(4, 4, 0.3, -84, FLOOR + 3.1, -165, INK, 1, 1, 16)); { const y = wardAt(0, 490); for (const s of [1, -1]) { st(490, ...rim(box(9, 7, 9, s * 32, FLOOR + y + 3, -478, S1), 0.35)); ir(490, ...raven(s * 32, FLOOR + y + 6.4, -475, 1.7)); } }
  /* the runway: concrete slabs, a dashed line, lights, sandbags */
  { const [a, b, u0, u1] = RUNWAY, w = b - a, cx = (a + b) / 2; for (const [p, q] of [[u0, 651], [659, u1]]) for (let u = p; u < q - 1; u += 14) { const v = min(q, u + 14), m = (u + v) / 2, y = FLOOR + wardAt(cx, m) + 0.5; for (let i = 0; i < 4; i++) st(m, box(w / 4 - 0.4, 0.8, v - u - 0.4, a + (i + 0.5) * w / 4, y, -m, hash(i, round(u)) < 0.5 ? S3 : lin(0x7e7b76))); if (round(u / 14) % 2) ir(m, box(1.6, 0.2, 8, cx, y + 0.55, -m, S2)); for (const x of [a - 2, b + 2]) gl(m, lit(1, 1, 1, x, y + 1, -m, LAMP)); } }
  const L = [[-3, 419, 0], [419, 911, 1], [911, 1345, 2]].map(([a, b, k]) => { const g = new THREE.PlaneGeometry(IN * 2, b - a, 48, max(8, round((b - a) / 3))).rotateX(-PI / 2).translate(0, FLOOR, -(a + b) / 2), P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) { P.setY(i, FLOOR + wardAt(P.getX(i), -P.getZ(i))); U.setXY(i, U.getX(i) * IN * 2 / 180 - (IN * 2 / 180 - 1) / 2, U.getY(i) * (b - a) / 200); } g.computeVertexNormals(); return { geo: g, k }; });
  return { bins: Array.from({ length: 6 }, (_, i) => ({ stone: lay(stone[i] || []), iron: iron[i] ? lay(iron[i]) : null, glow: glowGeo(glow[i] || []) })), floors: L, mats: castleMats(), crag: cragGeo() };
}
/* the rock the walls stand on: crags that go down on either side and behind, ledge under ledge, grass on them */
function cragGeo() {
  const P = [], C = [], I = [], M = 15, ro = [0.30, 0.29, 0.285], dk = [0.10, 0.10, 0.115], gr = [0.075, 0.085, 0.036];
  for (const s of [-1, 1]) { const base = P.length / 3; let n = 0; for (let u = -34; u <= 1560; u += 13, n++) for (let i = 0; i <= M; i++) { const f = i / M, back = max(0, u - 1350), step = floor(f * 5 + hash(round(u / 39), 7) * 0.8) / 5, r = hash(n, i + (s > 0 ? 40 : 0)); const x = HALF - 2 - min(150, back * 0.8) + (step * 0.7 + f * 0.3) * 150 + (i ? 13 * (r - 0.5) : 0), y = i ? wardAt(200, u) + 2 - f * 290 - back * 0.9 + 9 * (hash(i, n + 9) - 0.5) : FLOOR - 3 + wardAt(200, u) - back; P.push(s * x, y, -u + (i ? 9 * (hash(n, i + 77) - 0.5) : 0)); const ledge = f * 5 % 1 < 0.26 && r > 0.62, k = 0.5 + 0.95 * hash(n * 3, i); C.push(...(ledge ? gr : ro.map((v, j) => v * k * 0.8 + dk[j] * 0.3)).map(v => v * (1 - 0.35 * f))); if (n && i) { const a = base + n * (M + 1) + i, q = [a - M - 2, a - 1, a - M - 1, a - M - 1, a - 1, a]; I.push(...(s > 0 ? q.reverse() : q)); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); const q = g.toNonIndexed(); q.computeVertexNormals(); return q;
}
/* a spire: far higher than the ship flies */
export const SPIRE = { h: 128, r: 15 };
export function spireKit() {
  const st = [], ir = [], gl = [], H = SPIRE.h, R = SPIRE.r, turn = (L, a) => L.map(([g, c]) => [g.rotateY(a), c]); st.push(...drum(R + 5, R + 7, 12, 0, 3, 0, S3, 0.5, 20), ...drum(R, R + 2.4, H - 8, 0, H / 2 - 4, 0, S1, 0.5, 20)); for (const y of [30, 62]) st.push(...drum(R + 2.6, R + 2.6, 2.6, 0, y, 0, S2, 0.4, 20));
  st.push(...drum(R + 7, R + 1, 9, 0, H - 28, 0, S3, 0.5, 20), ...drum(R + 7, R + 7, 5, 0, H - 21, 0, S2, 0.5, 20), ...crown(R + 5.8, 0, H - 18.6, 0, 14, S2, 1.1)); ir.push(...rim([new THREE.ConeGeometry(R + 1.5, 38, 18).translate(0, H + 8, 0), SL], 0.6), ...[0.3, 0.62].map(k => [new THREE.CylinderGeometry((R + 1.5) * k + 0.3, (R + 1.5) * k + 0.9, 1, 18).translate(0, H + 27 - 38 * k, 0), SL2]), cyl(0.6, 0.6, 12, 0, H + 31, 0, GOLD), ...[0, 1, 2, 3].flatMap(i => turn([...rim(cyl(1.6, 2, 13, 0, 0, 0, I2, 1, 1, 10), 0.3).map(([g, c]) => [g.rotateX(PI / 2).translate(0, H - 16, R + 10), c]), box(7, 5, 8, 0, H - 16.5, R + 2, I1)], i * PI / 2 + PI / 4)));
  for (let i = 0; i < 6; i++) for (const y of [20, 46, 78]) gl.push(...turn([lit(2.4, 8, 0.8, 0, y, R + 2.2, LAMP)], i * PI / 3 + (y > 40 ? 0.5 : 0))); for (const a of [0, PI]) ir.push(...turn([box(9, 1.2, 1.2, 0, H - 32, R + 5, GOLD), box(7.6, 44, 0.5, 0, H - 55, R + 4.4, RED), box(0.9, 44, 0.7, -2.9, H - 55, R + 4.6, GOLD), box(0.9, 44, 0.7, 2.9, H - 55, R + 4.6, GOLD)], a));
  const sm = [...drum(R + 5, R + 7, 12, 0, 3, 0, S3, 0.5, 20), ...drum(R - 1, R + 2, 9, 0, 12, 0, S4, 0.5, 11), cyl(R - 4, R - 4, 1, 0, 16.8, 0, INK, 1, 1, 14)]; for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 12 + 9 * hash(i, 3), q = 2 + 3 * hash(i, 4); sm.push([new THREE.BoxGeometry(q, q, q * 1.3).rotateY(a).rotateX(i).translate(cos(a) * r, 9 + 6 * hash(i, 5) * (r < 16 ? 1.2 : 0.2), sin(a) * r), i % 2 ? S3 : S4]); }
  /* fallen: broken drums of it in a row along +z */
  const fl = []; for (let i = 0; i < 6; i++) { const z = 26 + i * 17, l = 13 - i * 0.5; fl.push(...rim([new THREE.CylinderGeometry(R - i * 0.6, R - i * 0.5, l, 16).rotateX(PI / 2).rotateY((hash(i, 21) - 0.5) * 0.5).translate((hash(i, 22) - 0.5) * 7, 5.5 - i * 0.3, z), i % 2 ? S1 : S3], 0.5)); for (let k = 0; k < 7; k++) { const q = 2 + 3.4 * hash(i, k); fl.push([new THREE.BoxGeometry(q, q, q).rotateY(k).rotateZ(k * 2).translate((hash(k, i + 30) - 0.5) * 48, 1.5, z + (hash(k, i + 31) - 0.5) * 16), k % 2 ? S3 : S4]); } }
  return { stone: lay(st), iron: lay(ir), glow: glowGeo(gl), stump: lay(sm), fallen: lay(fl) };
}
export function worksKit(k) {
  const st = [], ir = [], gl = [], rub = (w, l, m) => Array.from({ length: m }, (_, i) => { const q = 3 + 6 * hash(i, 61); return [new THREE.BoxGeometry(q, q * 0.7, q * 1.2).rotateY(i * 1.7).rotateX(i * 0.6).translate((hash(i, 62) - 0.5) * w, 1.4 + 2 * hash(i, 64), (hash(i, 63) - 0.5) * l), i % 3 ? S4 : RUST]; });
  if (k === 'foundry') { /* a long hall with a saw-tooth roof, its furnace doors to the road, three chimneys behind, tubes to the Tower */
    st.push(...rim(box(70, 14, 58, 0, 5, 0, S3), 0.6), ...rim(box(24, 19, 18, 18, 7, 20, S1), 0.5)); for (let i = 0; i < 5; i++) { const z = 23 - i * 11.6; ir.push(...rim(skin([-35, 35].map(x => [[x, 12, z + 5.4], [x, 19.5, z - 5], [x, 12, z - 5.6]]), i % 2 ? I1 : I2, 0.3), 0.4)); gl.push(...[-26, -13, 0, 13, 26].map(x => lit(9, 0.6, 5, x, 16.6, z + 0.8, [1.5, 0.72, 0.2]))); }
    for (const [x, z, r] of [[-24, -36, 6], [-4, -38, 7], [17, -36, 6]]) { st.push(...drum(r * 0.78, r + 1.4, 27, x, 11, z, lin(0x8b5040), 0.4, 16), ...drum(r + 0.8, r, 2.4, x, 25.6, z, S3, 0.3, 16)); gl.push([new THREE.CylinderGeometry(r * 0.6, r * 0.6, 0.6, 12).translate(x, 27, z), [2.6, 0.7, 0.15]]); }
    for (const x of [-22, -7]) { ir.push(...rim(box(12, 11, 2, x, 4.4, 29.6, I3), 0.4)); gl.push(lit(8.4, 7.4, 1, x, 4, 30.6, FIRE)); } ir.push(...[36, 41].map(x => [new THREE.CylinderGeometry(2.1, 2.1, 84, 10).rotateX(PI / 2).translate(x, 4, -26), x > 38 ? RUST : I2]), ...both(s => rim(cyl(5, 5, 11, s * 9 + 18, 19, 20, I2, 1, 1, 14), 0.4)));
    for (let i = 0; i < 12; i++) ir.push(rod(1, 1, 9, -34 + (i % 6) * 2.4, 1 + floor(i / 6) * 2, 38, i % 2 ? RUST : I4, 6));
    return { stone: lay(st), iron: lay(ir), glow: glowGeo(gl), ruin: lay([...rim(box(72, 5, 5, 0, 1, 27, S4), 0.4), ...rim(box(5, 9, 52, -33, 2, 0, S4), 0.4), ...rim(box(5, 6, 40, 33, 1, 4, S4), 0.4), ...drum(6, 7, 9, -4, 3, -38, S4, 0.4, 11), ...rub(64, 54, 40)]) }; }
  /* the airfield: a hangar of ribbed iron with its doors open to the runway, a control tower with a lamp */
  const arc = (r, z0, z1) => skin([z0, z1].map(z => Array.from({ length: 11 }, (_, i) => { const a = PI * i / 10; return [cos(a) * r, sin(a) * r * 0.78, z]; })), (i, q) => q % 2 ? I2 : I1, 0.3); for (const s of [-1, 1]) { ir.push(...rim(arc(17, -17, 17), 0.5).map(([g, c]) => [g.translate(s * 18 - 2, 0, 0), c]), box(25, 11, 0.6, s * 18 - 2, 5, 17.4, INK)); gl.push(lit(20, 0.7, 0.6, s * 18 - 2, 11, 17.8, LAMP)); st.push(...rim(box(4, 15, 36, s * 36 - 2, 5, 0, S3), 0.4)); }
  st.push(...rim(box(12, 22, 12, 27, 9, 24, S1), 0.5), ...rim(box(15, 2, 15, 27, 20.4, 24, S2), 0.4)); ir.push(...rim(box(12.6, 1.4, 12.6, 27, 26.4, 24, SL), 0.3), cyl(0.4, 0.4, 5, 27, 29, 24, I4)); gl.push(lit(11, 3.6, 11, 27, 23.4, 24, [1.3, 0.95, 0.5]));
  return { stone: lay(st), iron: lay(ir), glow: glowGeo(gl), ruin: lay([...rim(box(4, 7, 34, -38, 2, 0, S4), 0.4), ...rim(box(4, 5, 30, 34, 1, 0, S4), 0.4), ...rim(box(11, 7, 11, 27, 2, 24, S4), 0.4), ...[-14, -4, 8, 15].map(z => [new THREE.TorusGeometry(15, 0.7, 5, 14, PI * 0.8).rotateZ(0.2).translate(z > 0 ? 14 : -18, 0, z), RUST]), ...rub(62, 34, 26)]) };
}
