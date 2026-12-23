/* Three.js demo: the soldiers (used by main.js). On the screen a man is five pixels wide and seen from above, so there is no detail here: a big helmet, round shoulders, legs that stride far out,
   and in his arms one plain thing that tells what he is about. Few faces, every part drawn once for all the men (instanced). Feet at the origin, facing +z.
   LOOKS: 'axis', the enemy's men, two kinds of them side by side: a rifleman (his helmet under a camouflaged cover, a tan pouch) and a machine gunner (a bare dark helmet, belts of brass cartridges over both shoulders,
   his gun with its drum), both in blotched smocks and trousers; 'allied', plain green with a round helmet (nobody in the game yet). No badges.
   troopKit(look) gives the parts: man, man2 (the gunner) and mg (his arms), leg (from the hip), the arms (from the shoulders: rifle, up, load, crate, hose), flag, canopy, torn (a canopy shot through) */
import * as THREE from 'three';
import { lin, merge, INK, GUN, box, cyl, rod, rim, skin, both } from './models.js';

const { PI, sin, cos } = Math, HELM = lin(0x46522f), HELM2 = lin(0x6f7d48), SKIN = lin(0xe2b98c), BOOT = lin(0x2c281f), WOOD = lin(0xa8743f), WOOD2 = lin(0x7a4e28), BRASS = lin(0xf0b83c), BRASS2 = lin(0x4a3a24), CASE = lin(0xb98f42), RUST = lin(0x8a5a3c), RED = lin(0xc03a24), CLOTH = lin(0xdcd8c8), SILK = lin(0xb4b09c), OLIVE = lin(0x6f7852);
const LOOKS = { axis: { coat: 0x8c8a5e, coat2: 0x6c6a48, hand: 0xe2b98c }, allied: { coat: 0xb9c48c, coat2: 0x8c9862, hand: 0xe2b98c } };
export const TROOP_LOOKS = Object.keys(LOOKS);
let COAT, COAT2, HAND, CAMO = null; /* (the look being built; CAMO: its blotches) */
const BLOTCH = [0x9a8762, 0xb89c7c, 0x2f4a30, 0x84983f, 0x4e3a26, 0x7d6a4a, 0x3d5636].map(lin), STEEL = lin(0x2b2a27), STEEL2 = lin(0x4a4842), WOOL = lin(0x5f7078), TAN = lin(0xc8ae6c);
/* blotched cloth: each face of a part one of the colours */
let seed = 1; const cloth = ([g, c]) => { if (!CAMO) return [g, c]; g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, col = []; for (let i = 0; i < n; i += 3) { seed = seed * 16807 % 2147483647; const q = CAMO[seed % CAMO.length]; col.push(...q, ...q, ...q); } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return [g, c]; };
export const HIP = [1.05, 3.1], SHOULDER = 5.3;
const O = 0.5; /* (the dark outline: thick, or it is lost) */
/* round parts: a ball, squeezed; a limb from a to b, thicker at a */
const ball = (x, y, z, rx, ry, rz, c, n = 10) => [new THREE.SphereGeometry(1, n > 8 ? 7 : 5, n > 8 ? 4 : 3).scale(rx, ry, rz).translate(x, y, z), c];
const limb = (a, b, r, r2, c) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length(), P = [[0, -r * 0.7], [r, 0], [r2, l], [0, l + r2 * 0.8]].map(([x, y]) => new THREE.Vector2(x, y));
  return [new THREE.LatheGeometry(P, 5).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(...a), c]; };
const hand = (x, y, z) => ball(x, y, z, 0.75, 0.7, 0.75, HAND, 7);
const arms = (L, R, more) => merge([...[[-1, L], [1, R]].flatMap(([s, p]) => rim(cloth(limb([s * 2, 0.1, 0], p, 0.95, 0.65, COAT)), O)), hand(...L), hand(...R), ...more]);
const gores = (n, r, h, torn) => { const P = []; for (let k = 0; k < n; k++) { if (torn && k % 3 === 0) continue; const at = (a, t) => [sin(a) * sin(t) * r, cos(t) * h, cos(a) * sin(t) * r], a = k * 2 * PI / n, b = (k + 1) * 2 * PI / n; P.push(skin([0.05, 0.7, 1.25, 1.55].map(t => [at(a, t), at(b, t), at(b, t).map(v => v * 0.92), at(a, t).map(v => v * 0.92)]), k % 2 ? SILK : OLIVE, 0.3)); }
  if (!torn) P.push([new THREE.TorusGeometry(r, 0.32, 4, 20).rotateX(PI / 2), INK]); for (const s of [1, -1]) P.push(...[1, -1].map(q => { const g = new THREE.CylinderGeometry(0.16, 0.16, 7.6, 3); g.rotateX(-q * 0.42).rotateZ(-s * 0.42).translate(s * r * 0.42, -3.2, q * r * 0.42); return [g, INK]; })); return merge(P); };
/* the steel helmet, its rim drawn down and out over the ears and the neck */
const helmet = c => skin([[6.5, 1.95, 2.25, -0.25], [6.95, 1.62, 1.85, 0], [7.9, 1.4, 1.6, 0.1], [8.5, 0.6, 0.7, 0.1]].map(([y, a, b, z]) => Array.from({ length: 9 }, (_, i) => { const t = i * 2 * PI / 9; return [sin(t) * a, y + (y < 6.6 ? cos(t) * 0.35 : 0), cos(t) * b + z]; })), c, 0.9);
const torso = () => [...rim(cloth(ball(0, 4.7, 0, 2.45, 2, 1.6, COAT, 12)), O), ...rim(cloth(ball(0, 3.4, 0, 1.95, 1.4, 1.5, COAT2, 10)), O), ball(0, 6.4, 0.4, 0.95, 0.95, 0.95, SKIN, 8)];
/* a belt of cartridges: up the back, over the shoulder, down the chest */
const belt = s => { const P = [[1.75, 4.6, -1.75], [2.05, 6.1, -1], [2.1, 6.55, 0.1], [2, 6.25, 0.9], [1.8, 5.5, 1.6], [1.6, 4.6, 1.95], [1.45, 3.8, 2.05], [1.35, 3, 2]]; return rim(skin(P.map(([x, y, z], i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(7, i + 1)], l = Math.hypot(b[1] - a[1], b[2] - a[2]), ny = (b[2] - a[2]) / l, nz = -(b[1] - a[1]) / l; return [[0.5, 0], [0.5, 0.35], [-0.5, 0.35], [-0.5, 0]].map(([u, v]) => [s * x + u, y + ny * v, z + nz * v]); }), (i, k) => i % 2 ? CASE : BRASS2, 0.2), 0.2); };
export function troopKit(look = 'axis') {
  const L = LOOKS[look], axis = look === 'axis'; [COAT, COAT2, HAND] = [L.coat, L.coat2, L.hand].map(lin); CAMO = axis ? BLOTCH : null; seed = 7;
  const men = axis ? {
    man: merge([...torso(), ...rim(cloth(helmet(COAT)), O), ...rim(box(1.7, 1.5, 0.8, -1, 3.5, 1.7, TAN), 0.25), ...rim(ball(0, 4.6, -1.7, 1.2, 1.1, 0.7, WOOL, 8), 0.3)]),
    man2: merge([...torso(), ...rim(helmet((i, k) => i > 1 || k % 9 < 3 ? STEEL2 : STEEL), O), box(1.9, 0.6, 1.9, 0, 6.05, 0.2, WOOL), ...both(belt), ...rim(box(1.1, 1.8, 2.2, -2.6, 3.4, -0.6, RUST), 0.25)]),
    mg: arms([-1.3, -0.6, 3.2], [2.2, -0.9, 1.9], [...rim(rod(0.68, 0.5, 8.4, 0, 0, 0, GUN, 6).map((g, i) => i ? g : g.rotateY(-0.6).translate(-0.9, 0, 4.6)), 0.3), ...rim(cyl(1.05, 1.05, 1.1, 0.2, -0.2, 3.2, STEEL2, 1, 1, 7), 0.25), box(1, 1.1, 2.6, 2, -0.3, 0.9, WOOD2, -0.6)]),
  } : { man: merge([...torso(), ...rim(ball(0, 4.9, -1.6, 1.25, 1.2, 0.8, WOOD, 8), 0.3), ...rim([new THREE.SphereGeometry(1, 8, 3, 0, 2 * PI, 0, PI * 0.56).scale(1.6, 1.6, 1.8).translate(0, 6.8, 0.2), HELM], O), ball(-0.35, 7.9, 0.35, 0.75, 0.55, 0.8, HELM2, 8)]) };
  return {
    ...men,
    leg: merge([...rim(cloth(limb([0, 0, 0], [0, -2.3, 0], 0.95, 0.65, COAT2)), O), ...rim(ball(0, -2.6, 0.35, 0.75, 0.6, 1.25, BOOT, 8), 0.3)]),
    rifle: arms([-1.3, -0.6, 3.2], [2.2, -0.9, 1.9], [...rim(rod(0.5, 0.42, 6.4, 0, 0, 0, GUN, 6).map((g, i) => i ? g : g.rotateY(-0.75).translate(-0.6, -0.2, 3.9)), 0.28), box(1.4, 1.3, 2.8, 2.1, -0.5, 1.5, WOOD, -0.75)]),
    up: arms([-4.2, 2.6, 0.6], [4.2, 2.6, 0.6], []),
    load: arms([-1.1, -0.6, 2.7], [1.1, -0.6, 2.7], rim(rod(0.95, 0.35, 4.2, 0, -0.1, 3.3, BRASS, 7).map((g, i) => i ? g : g.rotateY(PI / 2).translate(-3.3, 0, 3.3)), 0.3)),
    crate: arms([-1.7, -0.6, 2.2], [1.7, -0.6, 2.2], [...rim(box(4.4, 2.8, 3, 0, 0.2, 3.4, WOOD), O), box(4.5, 0.3, 0.7, 0, 1.6, 3.4, WOOD2)]),
    hose: arms([-0.7, -0.8, 2.6], [0.9, -0.9, 1.6], [...rim(rod(0.75, 0.5, 4, 0, -0.6, 3.6, RED, 7), 0.3), box(0.9, 0.9, 0.9, 0, -0.6, 5.8, BRASS)]),
    flag: merge([cyl(0.28, 0.28, 8, 0, 4, 0, BOOT, 1, 1, 5), ...rim(skin([[0, 0], [2.4, 0.7], [4.8, -0.2], [6.6, 0.5]].map(([x, y]) => [[x, 7.6 + y, -1.4], [x, 7.9 + y, 1.6], [x, 7.6 + y, 1.6], [x, 7.3 + y, -1.4]]), CLOTH, 0.3), 0.3)]),
    canopy: gores(10, 7, 4.4), torn: gores(10, 5, 6.5, true),
  };
}
