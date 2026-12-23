/* Three.js demo: the Talon, the Feuervogel's escort drone (used by main.js), in the size of the game's art and the look of Jaeger Mk II, nose at -z:
   a hooked black beak, a pale brow, a violet gem in a steel ring, and round it a claw: two crooked steel talons with crystal edges, a violet feather inside each.
   It moves (pose): the claw spreads when it slows and folds when it speeds up, and snaps shut a little with every shot.
   talonKit() gives { geo, mat, matHit, glow, claws [{ geo, at, side, k }], flame [z, size] } */
import * as THREE from 'three';
import { lin, merge, paint, INK, DARK, GUN, STEEL, box, rod, rim, skin, tube, both } from './models.js';
import { night, lit } from './models-small.js';

const { PI, min, max, hypot } = Math, clamp = (v, a, b) => max(a, min(b, v));
const VIO = [0x36246e, 0x5638a4, 0x8466dc, 0xc4b0ff].map(lin), TEAL = [0x14605c, 0x21988a, 0x4ccfae, 0xb4fae2].map(lin), PALE = lin(0xd9ccff), PALE2 = lin(0x9d86e4), HULL = lin(0x43506a), HULL2 = lin(0x6f7f9c), STEELD = lin(0x2b3448);
/* a blade along a bent line (root, elbow, tip: [x, z]): two bevels on top, the first the outer one, `w` its half width, C(i, side) its colours */
function blade(A, B, D, w, h, C, sag) {
  const at = t => [0, 1].map(i => (1 - t) ** 2 * A[i] + 2 * t * (1 - t) * (2 * B[i] - (A[i] + D[i]) / 2) + t * t * D[i]);
  return skin([0, 0.16, 0.34, 0.52, 0.7, 0.86, 1].map(t => { const [x, z] = at(t), [x0, z0] = at(max(0, t - 0.02)), [x1, z1] = at(min(1, t + 0.02)), l = hypot(x1 - x0, z1 - z0), sg = A[0] < 0 ? 1 : -1, nx = sg * (z1 - z0) / l, nz = -sg * (x1 - x0) / l, q = w * (t < 0.4 ? 0.8 + 0.5 * t : max(0.04, 1 - ((t - 0.4) / 0.6) ** 1.35)), y = -sag * t * t;
    return [[1, 0], [0.62, 0.62], [0, 1], [-1, 0], [0, -0.7]].map(([a, b]) => [x + nx * q * a, y + h * b * (1 - t * 0.6), z + nz * q * a]); }), C, 0.3);
}
export function talonKit() {
  const body = [...rim(tube([[-2.9, 0.9, 0.8], [-1.8, 1.35, 1.1], [0.2, 1.75, 1.25], [2, 1.5, 1.25], [3.3, 1.05, 1.05, 0.1], [4.3, 0.95, 0.9, 0.1]], 0, 0, (i, k) => i > 2 ? (k % 5 < 3 ? PALE : PALE2) : k % 2 ? VIO[2] : VIO[1], 10), 0.24),
    ...rim(tube([[4.2, 0.8, 0.8, 0.1], [5.2, 0.6, 0.62, 0], [6.2, 0.32, 0.38, -0.3], [6.9, 0.05, 0.08, -0.8]], 0, 0, INK, 8), 0.16),
    ...rim(rod(1, 1.15, 0.9, 0, 0, -3.1, STEEL, 12), 0.16), rod(0.5, 0.44, 1.8, 0, -0.95, 4.4, GUN, 10), rod(0.56, 0.56, 0.4, 0, -0.95, 5.5, STEEL, 10),
    ...rim([new THREE.TorusGeometry(1.25, 0.26, 6, 16).rotateX(PI / 2).translate(0, 1.15, -0.1), STEEL], 0.14),
    ...both(s => [...rim(rod(0.75, 0.75, 1.5, s * 1.75, 0.1, 0.4, DARK, 8), 0.14), box(0.2, 0.2, 1.4, s * 0.5, 1.28, 3.1, VIO[0])])];
  const glow = [[new THREE.OctahedronGeometry(1.05, 1).scale(1, 0.85, 1.25).translate(0, 1.35, -0.1), lit(0x9a6cff, 1.8)], ...both(s => box(0.75, 0.2, 0.3, s * 0.55, 1.05, 4, lit(0x6cffd8, 2.2), s * 0.5)), [new THREE.CircleGeometry(0.72, 12).rotateY(PI).translate(0, 0, -3.6), [4, 2, 0.8]]];
  const claws = [];
  for (const s of [1, -1]) {
    const at = [s * 1.3, 0.1, 1.6], P = [
      ...rim(blade([s * 1.1, 2.7], [s * 5.1, -1], [s * 4.5, -7.2], 1.65, 0.8, (i, k) => k === 4 || k === 3 ? DARK : i > 4 ? TEAL[3] : k === 0 ? TEAL[i % 2 ? 2 : 3] : k === 1 ? (i % 2 ? HULL2 : HULL) : i % 2 ? HULL : STEELD, 0.7), 0.24),
      ...rim(blade([s * 0.9, 0.2], [s * 2.7, -2.2], [s * 2.3, -6], 0.95, 0.5, (i, k) => k > 2 ? DARK : i > 4 ? VIO[3] : k < 2 ? VIO[2] : VIO[1], 0.4).map((g, i) => i ? g : g.translate(0, -0.35, 0)), 0.2)];
    claws.push({ geo: merge(P).translate(-at[0], -at[1], -at[2]).rotateY(PI), at: [-at[0], at[1], -at[2]], side: -s });
  }
  return { geo: merge(body).rotateY(PI), glow: merge(glow).rotateY(PI), mat: night(0.6), matHit: paint({ emissive: 0xffd060, emissiveIntensity: 0.5 }), claws, flame: [3.4, 0.62] };
}
/* the claws at a moment: turn (-1 left .. 1 right), speed (-1 falling back .. 1 dashing ahead), kick (1 as it fires, falling to 0), t (frames) */
export function talonPose(claws, { turn = 0, speed = 0, kick = 0, t = 0 }) {
  for (const m of claws) { const s = m.userData.side; m.rotation.y = s * clamp(0.1 - speed * 0.3 - turn * s * 0.16 - kick * 0.2 + Math.sin(t * 0.07 + s) * 0.03, -0.24, 0.42); }
}
