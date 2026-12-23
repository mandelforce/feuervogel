/* Three.js demo: the small things that fly (used by main.js), in the sizes of the game's art, nose along +z:
     pod      the weapon pod: a violet alien shell in six petals, held by a steel hoop, light and a teal crystal inside
     missile  a stout homing rocket: red warhead, yellow band, four fins
     rdrone   the Black Fortress's drone: a little iron raven with a caught violet orb on its back
     flare    a star shell under its parachute (the light at the origin)
   Each kit: { geo, glow (geometry that shines: its colours are light), mat, matHit, night (how much of its paint shows in the dark), halo [colour, radius], jet [z, size] or null } */
import * as THREE from 'three';
import { lin, merge, INK, DARK, GUN, STEEL, WHITE, box, cyl, rod, rim, skin, tube, fin, paint, both } from './models.js';

const { PI, sin, cos } = Math, lit = (h, k) => lin(h).map(v => v * k);
/* (its own light at night takes the colour of the paint, so the plates and outlines still show) */
const night = k => { const m = paint({ emissive: 0xffffff, emissiveIntensity: 0 }); m.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n  totalEmissiveRadiance *= vColor.rgb * ${k.toFixed(2)};`); }; m.customProgramCacheKey = () => 'small' + k; return m; };
const kit = (parts, glow, o) => ({ geo: merge(parts), glow: merge(glow), mat: night(o.night), matHit: paint({ emissive: 0xffffff, emissiveIntensity: 0.9 }), jet: null, ...o });
/* a crystal standing at (x, z), leaning by (dx, dz) at its tip */
const crystal = (x, y, z, r, h, dx, dz, c, c2) => skin([[0, 0.7], [0.35, 1], [1, 0.05]].map(([t, k]) => Array.from({ length: 6 }, (_, i) => { const a = i * PI / 3; return [x + dx * t + sin(a) * r * k, y + h * t, z + dz * t + cos(a) * r * k]; })), (i, k) => k % 2 ? c : c2, 0.3);

function podKit() {
  const V = [0x4a3598, 0x6b50bd, 0x8b70dc].map(lin), P = [], G = [], R = [8.4, 8, 9.6];
  /* the petals: each a bent plate with a ridge along it, thick at the edge */
  for (let k = 0; k < 6; k++) { const m = k * PI / 3 + PI / 6; P.push(...rim(skin([[0.5, 0.15], [0.8, 0.3], [1.2, 0.36], [1.6, 0.38], [2.05, 0.34], [2.6, 0.16]].map(([t, w]) => [[-w, 1], [0, 1.07], [w, 1], [w * 0.8, 0.82], [-w * 0.8, 0.82]].map(([a, q]) => [sin(m + a) * sin(t) * R[0] * q, cos(t) * R[1] * q, cos(m + a) * sin(t) * R[2] * q])), (i, j) => j > 1 ? DARK : V[(i + j) % 2 + (i < 2 ? 1 : 0)], 0.3), 0.32));
    P.push(...rim(cyl(0.7, 0.9, 1.2, sin(m) * R[0] * 1.02, 0.4, cos(m) * R[2] * 1.02, STEEL, 1, 1, 8), 0.16)); }
  P.push(...rim([new THREE.TorusGeometry(1, 0.075, 6, 40).rotateX(PI / 2).scale(R[0] * 1.03, 8, R[2] * 1.03), STEEL], 0.18));
  G.push([new THREE.IcosahedronGeometry(1, 2).scale(R[0] * 0.74, R[1] * 0.74, R[2] * 0.74), lit(0x2fbf9f, 1.3)], crystal(0, 4.6, 0, 2.2, 5, 0, 0, lit(0x9cffe4, 1.5), lit(0x3fd8b4, 1.4)), ...[0, 1, 2, 3, 4].map(i => { const a = i * PI * 0.4 + 0.3; return crystal(sin(a) * 2.3, 4.6, cos(a) * 2.5, 1.1, 3, sin(a) * 1.4, cos(a) * 1.4, lit(0x5ff0cc, 1.3), lit(0x2aa88c, 1.3)); }));
  return kit(P, G, { night: 0.8, halo: [0x35c8a8, 19] });
}
function missileKit() {
  const BODY = lin(0x4a4f58), LIGHT = lin(0x7d848f), RED = lin(0xb8281c), YEL = lin(0xe8b830), n = 14;
  const P = [...rim(tube([[-8.4, 2.1, 2.1], [-7, 2.7, 2.7], [-1, 2.8, 2.8], [0.6, 2.8, 2.8], [3.6, 2.8, 2.8], [5.4, 2.6, 2.6], [7.4, 1.7, 1.7], [8.8, 0.4, 0.4]], 0, 0, (i, k) => i > 3 ? RED : i === 2 ? YEL : k % 7 < 3 ? LIGHT : BODY, n), 0.34), ...rim(rod(2.2, 1.7, 1.6, 0, 0, -9.8, DARK, n), 0.2),
    ...[-3.4, 3.8].map(z => [new THREE.TorusGeometry(2.86, 0.2, 5, 18).translate(0, 0, z), INK]), box(0.7, 0.3, 5, 0, 2.75, -4, INK)];
  for (let i = 0; i < 4; i++) for (const [g, c] of rim(fin(0, [[-9.4, 2], [-9.8, 5.2], [-7.8, 5.2], [-4, 2.2]], 0.34, RED), 0.24)) P.push([g.rotateZ(PI / 4 + i * PI / 2), c]);
  for (let i = 0; i < 4; i++) for (const [g, c] of rim(fin(0, [[2, 2.4], [2, 3.8], [3, 3.8], [4.6, 2.4]], 0.26, STEEL), 0.16)) P.push([g.rotateZ(PI / 4 + i * PI / 2), c]);
  return kit(P, [[new THREE.CircleGeometry(1.5, 14).rotateY(PI).translate(0, 0, -9.85), [4, 2, 0.6]]], { night: 0.7, halo: [0xffb020, 14], jet: [-9.6, 1] });
}
function droneKit() {
  const A = lin(0x353b46), B = lin(0x59616f), C = lin(0x838c9a), RED = lin(0x9c241c);
  const P = [...rim(tube([[-5.4, 0.7, 0.7], [-3, 1.5, 1.3], [0.4, 2.1, 1.8], [3, 1.6, 1.4], [5, 0.9, 0.9], [6.6, 0.2, 0.25, -0.3]], 0, 0, (i, k) => i > 3 ? DARK : k % 3 ? B : A, 10), 0.28), ...both(s => [
    ...[[[1, 2.6], [6.4, 0.6], [5.6, -1.6], [1, -1.8], C], [[1, 0], [6, -1.6], [4.2, -6.4], [1.4, -2.6], B]].flatMap(([a, b, c, d, col], i) => rim(skin([0, 1].map(q => [a, b, c, d].map(([x, z]) => [s * x, 0.5 - i * 0.4 + q * 0.6 + x * 0.12, z])), col, 0.3), 0.26)),
    ...rim(skin([0, 1].map(q => [[5.2, 1.1], [6.9, 0.5], [6.2, -2.2], [5, -1.4]].map(([x, z]) => [s * x, 0.95 + q * 0.7, z])), RED, 0.3), 0.18), rod(0.36, 0.3, 2.6, s * 2.6, -0.2, 1.6, GUN, 8)]),
    ...rim(cyl(2, 2.3, 0.8, 0, 1.4, -0.4, A, 1, 1, 14), 0.18), ...[0, 1, 2, 3].map(i => { const a = PI / 4 + i * PI / 2; return cyl(0.16, 0.34, 1.8, sin(a) * 1.75, 2.3, -0.4 + cos(a) * 1.75, C, 1, 1, 6); })];
  return kit(P, [[new THREE.SphereGeometry(1.75, 16, 12).translate(0, 2.2, -0.4), lit(0x8a5cf0, 1.7)], [new THREE.SphereGeometry(0.9, 10, 8).translate(0, 3.25, -0.2), lit(0xe0d0ff, 1.5)], ...both(s => box(0.9, 0.3, 0.5, s * 0.9, 1, 4, [2.6, 0.2, 0.1], s * 0.5))], { night: 0.8, halo: [0x7a50e0, 9], jet: [-5.4, 0.55] });
}
function flareKit() {
  const Y = 11, P = [], N = 10; /* the canopy: ten gores, every other one red */
  for (let k = 0; k < N; k++) { const a = k * 2 * PI / N, b = (k + 1) * 2 * PI / N, at = (t, q, u) => [sin(u) * sin(t) * 6.4 * q, Y + cos(t) * 4.6 * q, cos(u) * sin(t) * 6.4 * q]; P.push(skin([0.06, 0.55, 1.05, 1.5].map(t => [at(t, 1, a), at(t, 1.07, (a + b) / 2), at(t, 1, b), at(t, 0.9, b), at(t, 0.9, a)]), k % 2 ? lin(0xc0564a) : WHITE, 0.3));
    if (k % 2) { const p = [sin(a) * 6.2, Y + 0.3, cos(a) * 6.2], g = new THREE.CylinderGeometry(0.09, 0.09, Math.hypot(...p), 4).translate(0, Math.hypot(...p) / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...p).normalize())); P.push([g, INK]); } }
  P.push([new THREE.TorusGeometry(6.4, 0.24, 5, 30).rotateX(PI / 2).translate(0, Y + 0.3, 0), INK], ...rim(cyl(1, 1.2, 2, 0, 1.6, 0, GUN, 1, 1, 10), 0.18));
  return kit(P, [[new THREE.SphereGeometry(2, 14, 10), [3.4, 3, 2]]], { night: 0.5, halo: [0xfff0b0, 16] });
}
export { night, lit };
export const SMALL = { pod: podKit, missile: missileKit, rdrone: droneKit, flare: flareKit };
