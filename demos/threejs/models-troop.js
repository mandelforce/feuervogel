/* Three.js demo: the soldiers (used by main.js). On the screen a man is five pixels wide and seen from above, so there is no detail here: a big helmet, round shoulders, legs that stride far out,
   and in his arms one plain thing that tells what he is about. Few faces, every part drawn once for all the men (instanced). Feet at the origin, facing +z.
   LOOKS: 'allied' (field green, round helmet) and three trials for the soldiers of the Raven clan: 'guard' (iron shoulders, a red comb on a beaked helmet, a short red cape), 'acolyte' (a hooded cloak of feathers, a
   bone beak for a mask), 'orb' (a violet power orb on his back that feeds his gun).
   troopKit(look) gives the parts: man, leg (from the hip), the arms (from the shoulders: rifle, up, load, crate, hose), flag, canopy, torn (a canopy shot through) */
import * as THREE from 'three';
import { lin, merge, INK, GUN, box, cyl, rod, rim, skin, both } from './models.js';

const { PI, sin, cos } = Math, HELM = lin(0x46522f), HELM2 = lin(0x6f7d48), SKIN = lin(0xe2b98c), BOOT = lin(0x2c281f), IRON = lin(0x5d6679), IRON2 = lin(0xa3adc0), IRON0 = lin(0x343a48), BLOOD = lin(0xb0261c), BONE = lin(0xe6dcc0), glowing = h => lin(h).map(v => v * 2.6), WOOD = lin(0xa8743f), WOOD2 = lin(0x7a4e28), BRASS = lin(0xf0b83c), RED = lin(0xc03a24), CLOTH = lin(0xdcd8c8), SILK = lin(0xb4b09c), OLIVE = lin(0x6f7852);
const LOOKS = {
  allied: { coat: 0xb9c48c, coat2: 0x8c9862, hand: 0xe2b98c }, guard: { coat: 0x6a7388, coat2: 0x3f4656, hand: 0x3a3f4e }, acolyte: { coat: 0x5a4a5c, coat2: 0x3a3040, hand: 0xe6dcc0 }, orb: { coat: 0x6c6490, coat2: 0x413c5c, hand: 0x3a3f4e },
};
export const TROOP_LOOKS = Object.keys(LOOKS);
let COAT, COAT2, HAND; /* (the look being built) */
export const HIP = [1.05, 3.1], SHOULDER = 5.3;
const O = 0.5; /* (the dark outline: thick, or it is lost) */
/* round parts: a ball, squeezed; a limb from a to b, thicker at a */
const ball = (x, y, z, rx, ry, rz, c, n = 10) => [new THREE.SphereGeometry(1, n > 8 ? 7 : 5, n > 8 ? 4 : 3).scale(rx, ry, rz).translate(x, y, z), c];
const limb = (a, b, r, r2, c) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length(), P = [[0, -r * 0.7], [r, 0], [r2, l], [0, l + r2 * 0.8]].map(([x, y]) => new THREE.Vector2(x, y));
  return [new THREE.LatheGeometry(P, 5).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(...a), c]; };
const hand = (x, y, z) => ball(x, y, z, 0.75, 0.7, 0.75, HAND, 7);
const arms = (L, R, more) => merge([...[[-1, L], [1, R]].flatMap(([s, p]) => rim(limb([s * 2, 0.1, 0], p, 0.95, 0.65, COAT), O)), hand(...L), hand(...R), ...more]);
const gores = (n, r, h, torn) => { const P = []; for (let k = 0; k < n; k++) { if (torn && k % 3 === 0) continue; const at = (a, t) => [sin(a) * sin(t) * r, cos(t) * h, cos(a) * sin(t) * r], a = k * 2 * PI / n, b = (k + 1) * 2 * PI / n; P.push(skin([0.05, 0.7, 1.25, 1.55].map(t => [at(a, t), at(b, t), at(b, t).map(v => v * 0.92), at(a, t).map(v => v * 0.92)]), k % 2 ? SILK : OLIVE, 0.3)); }
  if (!torn) P.push([new THREE.TorusGeometry(r, 0.32, 4, 20).rotateX(PI / 2), INK]); for (const s of [1, -1]) P.push(...[1, -1].map(q => { const g = new THREE.CylinderGeometry(0.16, 0.16, 7.6, 3); g.rotateX(-q * 0.42).rotateZ(-s * 0.42).translate(s * r * 0.42, -3.2, q * r * 0.42); return [g, INK]; })); return merge(P); };
/* what the clan's men wear over the body */
const helmet = (c, y = 6.8) => [new THREE.SphereGeometry(1, 8, 3, 0, 2 * PI, 0, PI * 0.56).scale(1.6, 1.7, 1.8).translate(0, y, 0.2), c];
const beak = (c, l, r = 0.8) => rim(limb([0, 6.7, 1.3], [0, 5.9, 1.3 + l], r, 0.12, c), 0.3);
const cape = (y0, y1, w, z, c, n = 5) => rim(skin([[y0, 1.7, -0.9], [(y0 + y1) / 2, (1.7 + w) / 2, z * 0.6], [y1, w, z]].map(([y, q, d], j) => { const T = [...Array(n)].map((_, i) => (i / (n - 1) * 2 - 1)); return [...T.map(t => [t * q, y + (j === 2 && Math.abs(Math.round((t + 1) * (n - 1) / 2)) % 2 ? 1 : 0), d + t * t * q * 0.45]), ...T.reverse().map(t => [t * q, y, d - 0.5 + t * t * q * 0.45])]; }), c, 0.3), O);
const DRESS = {
  guard: () => [...both(s => rim(ball(s * 2.2, 5.6, 0, 1.35, 1, 1.5, IRON2, 9), O)), ...rim(helmet(IRON), O), ...beak(IRON2, 1.9), ...rim(box(0.8, 1.5, 4, 0, 8.5, -0.3, BLOOD), 0.3), ...cape(5.9, 2.4, 2.3, -2.6, BLOOD)],
  acolyte: () => [...cape(6.2, 0.9, 3.3, -3.4, (i, k) => k % 2 ? IRON0 : lin(0x5c5468), 7), ...both(s => rim(limb([s * 1.5, 6, 0.2], [s * 2.6, 2.4, 0], 0.9, 1.1, lin(0x4a4254)), O)), ...rim(ball(0, 6.9, 0, 1.7, 1.7, 1.9, lin(0x5c5468), 10), O), ...rim(limb([0, 7.4, -1], [0, 6.6, -3.6], 1.1, 0.2, lin(0x4a4254)), 0.4), ...rim([new THREE.TorusGeometry(1.5, 0.3, 4, 8).rotateX(0.5).translate(0, 6.9, 0.9), BLOOD], 0.12), ball(0, 6.7, 1.2, 1, 1, 0.9, BONE, 8), ...beak(BONE, 2.8, 0.7)],
  orb: () => [...rim(helmet(IRON0), O), ...beak(IRON, 1.2, 0.9), ...both(s => ball(s * 0.75, 7, 1.75, 0.42, 0.36, 0.36, glowing(0x9a6cff), 6)), ...both(s => rim(ball(s * 2.1, 5.5, 0, 1.1, 0.8, 1.2, IRON, 8), O)),
    ...rim([new THREE.TorusGeometry(1.75, 0.42, 4, 9).rotateX(PI / 2 - 0.5).translate(0, 6, -2.5), IRON2], 0.25), ball(0, 6.1, -2.5, 1.5, 1.5, 1.5, glowing(0x7a48f0), 10), ball(-0.3, 7.2, -2.2, 0.6, 0.45, 0.6, glowing(0xd8c4ff), 6)],
};
export function troopKit(look = 'allied') {
  const L = LOOKS[look]; [COAT, COAT2, HAND] = [L.coat, L.coat2, L.hand].map(lin); const clan = DRESS[look], shot = look === 'orb' ? [ball(-2.9, -0.2, 6.4, 0.75, 0.75, 0.75, glowing(0x9a6cff), 7)] : [];
  return {
    man: merge(clan ? [...rim(ball(0, 4.7, 0, 2.45, 2, 1.6, COAT, 12), O), ...rim(ball(0, 3.5, 0, 1.75, 1.2, 1.35, COAT2, 10), O), ...clan()] : [...rim(ball(0, 4.7, 0, 2.45, 2, 1.6, COAT, 12), O), ...rim(ball(0, 3.5, 0, 1.75, 1.2, 1.35, COAT2, 10), O), ...rim(ball(0, 4.9, -1.6, 1.25, 1.2, 0.8, WOOD, 8), 0.3), ball(0, 6.4, 0.4, 0.95, 0.95, 0.95, SKIN, 8),
      ...rim([new THREE.SphereGeometry(1, 8, 3, 0, 2 * PI, 0, PI * 0.56).scale(1.6, 1.6, 1.8).translate(0, 6.8, 0.2), HELM], O), ball(-0.35, 7.9, 0.35, 0.75, 0.55, 0.8, HELM2, 8)]),
    leg: merge([...rim(limb([0, 0, 0], [0, -2.3, 0], 0.95, 0.65, COAT2), O), ...rim(ball(0, -2.6, 0.35, 0.75, 0.6, 1.25, BOOT, 8), 0.3)]),
    rifle: arms([-1.3, -0.6, 3.2], [2.2, -0.9, 1.9], [...rim(rod(0.5, 0.42, 6.4, 0, 0, 0, GUN, 6).map((g, i) => i ? g : g.rotateY(-0.75).translate(-0.6, -0.2, 3.9)), 0.28), box(1.4, 1.3, 2.8, 2.1, -0.5, 1.5, clan ? IRON : WOOD, -0.75), ...shot]),
    up: arms([-4.2, 2.6, 0.6], [4.2, 2.6, 0.6], []),
    load: arms([-1.1, -0.6, 2.7], [1.1, -0.6, 2.7], rim(rod(0.95, 0.35, 4.2, 0, -0.1, 3.3, BRASS, 7).map((g, i) => i ? g : g.rotateY(PI / 2).translate(-3.3, 0, 3.3)), 0.3)),
    crate: arms([-1.7, -0.6, 2.2], [1.7, -0.6, 2.2], [...rim(box(4.4, 2.8, 3, 0, 0.2, 3.4, WOOD), O), box(4.5, 0.3, 0.7, 0, 1.6, 3.4, WOOD2)]),
    hose: arms([-0.7, -0.8, 2.6], [0.9, -0.9, 1.6], [...rim(rod(0.75, 0.5, 4, 0, -0.6, 3.6, RED, 7), 0.3), box(0.9, 0.9, 0.9, 0, -0.6, 5.8, BRASS)]),
    flag: merge([cyl(0.28, 0.28, 8, 0, 4, 0, BOOT, 1, 1, 5), ...rim(skin([[0, 0], [2.4, 0.7], [4.8, -0.2], [6.6, 0.5]].map(([x, y]) => [[x, 7.6 + y, -1.4], [x, 7.9 + y, 1.6], [x, 7.6 + y, 1.6], [x, 7.3 + y, -1.4]]), CLOTH, 0.3), 0.3)]),
    canopy: gores(10, 7, 4.4), torn: gores(10, 5, 6.5, true),
  };
}
