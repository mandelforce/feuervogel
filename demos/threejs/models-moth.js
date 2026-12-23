/* Three.js demo: The Moth (used by main.js), the Ravens' second prototype: a bomber built like a death's-head moth, in the Feuervogel 3D style, from the parts of models.js. Its nose points
   along +z, 57 x 41 as the game's art; the ringed eyespots that spray the dust, the four engines and the guns are where the game has them.
     mothKit(): { body, feelers (turn about feelAt), fore, hind [right, left] (each wing hinged at the body: turns about z, at [side * HINGE, 0]), eye (a lens, one unit wide, for the places in
       eyes: [x, y, z, radius], the big pair on the forewings, the small on the hindwings), flames [[x, y, z, size]] (on the forewings), mats { skin, hit } }
   The wings beat by up to BEAT either way; nothing touches anything it should not (tests/threejs-moth.mjs). */
import * as THREE from 'three';
import { lin, merge, INK, DARK, GUN, STEEL, box, cyl, rod, rim, skin, tube, paint, both, hash } from './models.js';
import { brushes, tex } from './models-leviathan.js';

const { PI, sin, cos, max, min, abs, atan2, hypot } = Math, clamp = (v, a, b) => max(a, min(b, v)), W1 = [1, 1, 1];
const B0 = lin(0x2a1d13), B1 = lin(0x503822), B2 = lin(0x7c5c39), B3 = lin(0xaa8656), B4 = lin(0xd6bf8c), GOLD = lin(0xa5762f), BONE = lin(0xd9cfb4);
export const HINGE = 3.4, BEAT = 0.1, feelAt = [0, 2.4, 14.4], DUST_EYE = 16; /* (DUST_EYE: how far the big eyespots sit from the middle, as in the game) */
/* the wings' outlines from above, right side: [x, z] */
const FORE = [[3.2, 8.4], [12.5, 9.5], [20.5, 7.5], [26.4, 2.6], [27.6, -1.6], [24.6, -4.2], [17.5, -3.4], [10.5, -2.6], [3.2, -2.4]], HIND = [[3.2, 0], [11.5, -2.6], [18.6, -5.6], [20.6, -11.2], [16.5, -14.2], [10.5, -13.2], [3.2, -9.8]];
const foreY = x => 2.5 - 0.06 * x, hindY = x => 0.7 - 0.05 * x;

/* ---------- the skin: a forewing and a hindwing (the left one mirrored), the body from above, worn plating, the hot metal */
const AW = 1024, AH = 512, S = 14, FIELD = { fore: [18, 158], hind: [10, 268], body: [548, 256], wear: [840, 160], hot: [980, 480] };
let skinArt = null;
function art() {
  if (skinArt) return skinArt;
  const { c, x, gc, g, poly, line, inField, plates, rust, soot } = brushes(AW, AH), P = ['#22170e', '#4a3320', '#74532f', '#a07a4c', '#ccb07a', '#e8d9ae'];
  const ring = (a, b, r, col, w) => { x.beginPath(); x.arc(a, b, r, 0, 7); if (w) { x.strokeStyle = col; x.lineWidth = w; x.stroke(); } else { x.fillStyle = col; x.fill(); } };
  /* a jagged band across a wing: from a to b, n teeth of depth d, w wide */
  const zig = (a, b, n, d, w, col, sd) => { const T = [], U = []; for (let i = 0; i <= n * 2; i++) { const f = i / n / 2, q = (i & 1 ? 1 : -1) * d * (0.7 + hash(i, sd) * 0.6), X = a[0] + (b[0] - a[0]) * f, Z = a[1] + (b[1] - a[1]) * f + q; T.push([X, Z + w / 2]); U.push([X, Z - w / 2]); } poly([...T, ...U.reverse()], col); };
  /* scales: short strokes lying from the root outwards, light and dark */
  const scales = (x1, z0, z1, n, sd, lean) => { for (let i = 0; i < n; i++) { const a = hash(i, sd) * x1, b = z0 + hash(i, sd + 1) * (z1 - z0), l = 0.5 + hash(i, sd + 2) * 0.9; line([[a, b], [a + l * 0.5, b - l * lean]], i % 2 ? 'rgba(246,234,202,0.34)' : 'rgba(18,12,8,0.36)', 0.15); } };
  const eyespot = (a, b, r) => { ring(a, b, r * 1.32, 'rgba(24,17,13,0.9)'); ring(a, b, r * 1.09, P[4]); ring(a, b, r, '#1a130f'); ring(a, b, r * 0.8, '#b98d45'); ring(a, b, r * 0.56, '#1a130f'); for (let i = 0; i < 24; i++) { const t = i * PI / 12; line([[a + sin(t) * r * 0.6, b + cos(t) * r * 0.6], [a + sin(t) * r * 0.78, b + cos(t) * r * 0.78]], 'rgba(60,36,14,0.8)', 0.14); } };
  inField(...FIELD.fore, S, 420, 250, 0, 0, () => {
    x.fillStyle = P[2]; x.fillRect(-2, -7, 32, 18);
    poly([[-2, 12], [30, 12], [30, 3], [22, 6.4], [12, 7.4], [-2, 6]], P[1]); poly([[22, 8], [30, 6], [30, -8], [21.4, -8], [23.6, -1], [23, 4]], P[3]); poly([[-2, 6.4], [7, 7], [8.6, 2], [6.4, -7], [-2, -7]], P[3]);
    zig([-1, 5], [29, 3.4], 9, 0.8, 1.1, P[0], 5); zig([-1, 6.7], [29, 5.2], 9, 0.8, 0.6, P[4], 5); zig([-1, -0.4], [29, -1.8], 10, 0.7, 0.9, P[0], 9); zig([-1, -1.9], [29, -3.2], 10, 0.7, 0.5, P[4], 9);
    zig([8, 2], [28, 1], 6, 1.1, 0.7, P[1], 13); poly([[23, -8], [30, -8], [30, 0], [26, -2.6]], P[1]);
    scales(30, -7, 11, 620, 31, 0.3); plates(-2, 30, -7, 11, 5.2, 4.4, 0.9); eyespot(DUST_EYE, 2, 5);
    for (let i = 0; i < 26; i++) rust(hash(i, 1) * 28, hash(i, 2) * 14 - 4, 1 + hash(i, 3) * 2.6, 0.25 + hash(i, 4) * 0.6, 0.35); soot(18, 8, 2.6, 2.4, 0.6);
  });
  inField(...FIELD.hind, S, 330, 260, 0, 252, () => {
    x.fillStyle = P[3]; x.fillRect(-1, -17, 24, 19); poly([[-1, 2], [24, 2], [24, -5], [12, -3], [-1, -1.6]], P[1]); zig([-1, -12], [23, -12.4], 8, 0.7, 1.1, P[0], 21); zig([-1, -13.6], [23, -14], 8, 0.7, 0.6, P[4], 21); zig([-1, -5.4], [23, -7], 8, 0.6, 0.8, P[1], 25);
    scales(23, -17, 2, 420, 41, 0.9); plates(-1, 24, -17, 2, 4.4, 4, 0.9); eyespot(13, -9.6, 3); soot(20, -12, 3, 3, 0.5); soot(11.4, -14, 3, 3, 0.5);
    for (let i = 0; i < 18; i++) rust(hash(i, 51) * 20, hash(i, 52) * 12 - 13, 1 + hash(i, 53) * 2.4, 0.25 + hash(i, 54) * 0.6, 0.35);
  });
  /* the body: pale fur in front, the abdomen banded in gold and black */
  inField(...FIELD.body, S, 170, 512, 463, 0, () => {
    x.fillStyle = P[3]; x.fillRect(-6, -19, 12, 38); for (let i = 0; i < 9; i++) { const z = 1 - i * 2.3; x.fillStyle = i % 2 ? '#a97f3c' : P[4]; x.fillRect(-6, z - 1.25, 12, 1.25); x.fillStyle = P[0]; x.fillRect(-6, z - 2.3, 12, 1.05); }
    x.fillStyle = 'rgba(28,20,15,0.75)'; x.fillRect(-0.9, -19, 1.8, 20); for (const s of [1, -1]) poly([[s * 6, 13], [s * 3.4, 12], [s * 2.6, 6], [s * 3.6, 0], [s * 6, 0]], P[1]);
    for (let i = 0; i < 420; i++) { const a = hash(i, 61) * 11 - 5.5, b = -18 + hash(i, 62) * 36, l = 0.5 + hash(i, 63) * (b > 0 ? 1.2 : 0.4); line([[a, b], [a + a * 0.05, b - l]], i % 2 ? 'rgba(250,240,212,0.45)' : 'rgba(20,13,9,0.42)', 0.14); }
  });
  inField(...FIELD.wear, S, 380, 310, 646, 0, () => { x.fillStyle = '#d8d4cc'; x.fillRect(-14, -12, 28, 24); plates(-14, 14, -12, 12, 3.4, 4, 1.1); for (let i = 0; i < 60; i++) { const a = hash(i, 71) * 27 - 13.5, b = hash(i, 72) * 22 - 10; if (i % 3) rust(a, b, 0.8 + hash(i, 73) * 2.4, 0.2 + hash(i, 74) * 0.5, 0.4); else line([[a, b], [a + 0.9, b - 0.5]], 'rgba(255,255,255,0.75)', 0.1); } });
  const [u, v] = FIELD.hot; x.fillStyle = '#8a3c10'; x.fillRect(u - 20, v - 20, 40, 40); g.fillStyle = 'rgb(255,120,26)'; g.fillRect(u - 20, v - 20, 40, 40);
  return skinArt = { map: tex(c), emissiveMap: tex(gc) };
}
/* parts [geometry, colour, field] as one geometry with its places in the picture (field: 'fore', 'hind', 'body', 'hot'; none, and what stands upright: the worn plating) */
function dress(parts) {
  const uv = [], on = ([u, v], a, b) => uv.push((u + a * S) / AW, 1 - (v - b * S) / AH), E = { fore: [-1, 28.6, -6.4, 10.8], hind: [-0.5, 22.6, -16.8, 0.8], body: [-5.8, 5.8, -18, 18] };
  const geo = merge(parts.map(([g, c, f], n) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position.array; g.computeBoundingBox(); const m = g.boundingBox.getCenter(new THREE.Vector3()), jx = (hash(n, 1) - 0.5) * 16, jz = (hash(n, 2) - 0.5) * 12, q = E[f];
    for (let i = 0; i < p.length; i += 9) { const a = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]], b = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]], nx = abs(a[1] * b[2] - a[2] * b[1]), ny = abs(a[2] * b[0] - a[0] * b[2]), nz = abs(a[0] * b[1] - a[1] * b[0]), up = ny >= max(nx, nz) * 0.8;
      for (let v = i; v < i + 9; v += 3) { const X = p[v], H = p[v + 1], Z = p[v + 2];
        if (q) on(FIELD[f], clamp(f === 'body' ? X : abs(X), q[0], q[1]), clamp(Z, q[2], q[3])); else if (f) on(FIELD.hot, 0, 0);
        else { const [s, r] = up ? [X - m.x, Z - m.z] : nx > nz ? [Z - m.z, H - m.y] : [X - m.x, H - m.y]; on(FIELD.wear, clamp(s + jx, -12.6, 12.6), clamp(r + jz, -10.6, 10.6)); } } }
    return [g, c]; }));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return geo;
}
const field = (L, f) => { L[0][0].deleteAttribute('color'); L[0] = [L[0][0], W1, f]; return L; };
/* a blade of plate from its root (two points) to its tip, `t` thick */
const blade = (a, b, tip, t, c, r = 0.16) => rim(skin([0, 1].map(i => [a, b, tip].map(p => [p[0], p[1] - (i ? 0 : t), p[2]])), c, 0.3), r);
/* a bar from one point to another, w wide, h high, narrowing to k of it */
const bar = (a, b, w, h, c, k = 1) => { const dx = b[0] - a[0], dz = b[2] - a[2], l = hypot(dx, dz) || 1, nx = dz / l, nz = -dx / l; return skin([[a, 1], [b, k]].map(([p, q]) => [[-w, 0], [-w * 0.6, h], [w * 0.6, h], [w, 0]].map(([u, y]) => [p[0] + nx * u * q / 2, p[1] + y * q, p[2] + nz * u * q / 2])), c, 0.3); };
const torus = (r, t, x, y, z, c, n = 26) => [new THREE.TorusGeometry(r, t, 7, n).rotateX(PI / 2).translate(x, y, z), c];
const mat = o => paint({ ...art(), emissive: 0xffffff, emissiveIntensity: 1, ...o, roughness: 0.78, metalness: 0.12 });

/* a lens: bright in the middle, darker to its edge, with spokes like an iris */
function iris() { const g = new THREE.SphereGeometry(1, 40, 8, 0, 2 * PI, 0, PI / 2).scale(1, 0.42, 1).toNonIndexed(), p = g.attributes.position.array, c = []; for (let i = 0; i < p.length; i += 9) { const X = (p[i] + p[i + 3] + p[i + 6]) / 3, Z = (p[i + 2] + p[i + 5] + p[i + 8]) / 3, d = hypot(X, Z), k = d < 0.38 ? 1.25 : d > 0.86 ? 0.3 : (Math.floor((atan2(X, Z) + PI) / PI * 10 + 0.01) & 1 ? 0.95 : 0.5); for (let v = 0; v < 3; v++) c.push(k, k * (d < 0.38 ? 1 : 0.86), k * (d < 0.38 ? 1 : 0.7)); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; }

export function mothKit() {
  /* ---------- the wings: a bevelled plate each, a steel spar along the front, ribs from the root, a fringe of blades behind; a turret-like ring round each eyespot */
  const wing = (P, y, s, f) => field(rim(skin([[f === 'fore' ? -1.5 : -0.7, 0.95], [-0.4, 1], [0, 1], [0.5, 0.965]].map(([h, k]) => P.map(([x, z]) => { const X = HINGE + (x - HINGE) * k; return [s * X, y(X) + h, z * k + (1 - k) * (f === 'fore' ? 2.6 : -7)]; })), W1, 0.35), 0.42), f);
  const pod = (s, x, z0, z1, y, r) => [...rim(tube([[z1 + 0.6, r * 0.62, r * 0.62], [z1 + 0.2, r * 0.86, r * 0.86], [z1 - 1.6, r, r], [z0 + 3.4, r, r], [z0 + 1.6, r * 0.86, r * 0.86]], s * x, y, (i, k) => i === 1 ? B4 : k % 4 === 0 ? B2 : B3, 14), 0.28), [new THREE.CylinderGeometry(r * 0.56, r * 0.56, 0.4, 12).rotateX(PI / 2).translate(s * x, y, z1 + 0.6), INK],
    ...rim(rod(r * 1.12, r * 0.92, 2.2, s * x, y, z0, DARK, 14), 0.26), [new THREE.TorusGeometry(r * 0.92, 0.34, 6, 18).translate(s * x, y, z0 - 0.1), W1, 'hot'], [new THREE.CircleGeometry(r * 0.9, 14).rotateY(PI).translate(s * x, y, z0 - 0.05), W1, 'hot'], ...rim(box(0.9, 4.4, 1.9, s * x, y + r + 1.2, z1 - (x > 15 ? 2.6 : 1.6), B1), 0.16)];
  const fore = s => { const at = (x, z, h = 0.5) => [s * x, foreY(x) + h, z], L = [...wing(FORE, foreY, s, 'fore')];
    /* the spar, thinner towards the tip */
    const F = [[3.4, 8.1], [12.4, 9.2], [20.3, 7.2], [26, 2.7]]; for (let i = 0; i < 3; i++) L.push(...rim(bar(at(...F[i], 0.1), at(...F[i + 1], 0.1), 1.7 - i * 0.35, 1.2 - i * 0.2, i % 2 ? B2 : B3, 0.82), 0.18)); for (const [x, z] of F.slice(1, 3)) L.push(...rim(cyl(0.75, 0.9, 1.1, s * x, foreY(x) + 0.8, z - 0.1, STEEL, 1, 1, 10), 0.14));
    for (const [a, b] of [[[4, 5.4], [11.2, 5.6]], [[4, 1.4], [10.8, 0.6]], [[21.4, 3.4], [26, 0.6]], [[20.6, -0.4], [24.4, -3.4]], [[4, -0.6], [16.4, -2.8]]]) L.push(bar(at(...a, 0.4), at(...b, 0.4), 0.75, 0.42, B1, 0.6));
    /* the fringe behind: blades over the hindwing, long and short by turns */
    for (let i = 0; i < 8; i++) { const x = 7.6 + i * 2.35, z = -2.5 - max(0, x - 10) * 0.115; L.push(...blade(at(x - 1.25, z + 0.9, 0.6), at(x + 1.25, z + 0.7, 0.6), at(x + 0.9, z - 1.5 - (i & 1) * 0.9, 0.1), 0.6, [B4, B1, B3, B0][i % 4])); }
    for (let i = 0; i < 3; i++) { const z = 0.9 - i * 1.9, x = 26.6 + (i === 0 ? 0 : i === 1 ? 0.4 : -0.8); L.push(...blade(at(x - 1.6, z + 1.3), at(x - 1.6, z - 1.1), at(x + 1.1, z - 1.6, 0), 0.6, [B3, B1, B4][i])); }
    /* the eyespot's housing: a gold ring in a dark one, eight bolts, a hood of plate over its front half */
    const y = foreY(DUST_EYE) + 0.5; L.push(...rim(cyl(5, 5.4, 0.7, s * DUST_EYE, y + 0.2, 2, B0, 1, 1, 28), 0.2), ...rim(torus(4.05, 0.62, s * DUST_EYE, y + 0.75, 2, GOLD), 0.16), cyl(3.4, 3.4, 0.3, s * DUST_EYE, y + 0.5, 2, INK, 1, 1, 22), ...Array.from({ length: 8 }, (_, i) => { const a = (i + 0.5) * PI / 4; return cyl(0.28, 0.32, 0.4, s * DUST_EYE + sin(a) * 4.95, y + 0.72, 2 + cos(a) * 4.95, STEEL, 1, 1, 6); }));
    /* the engines under it, their pylons; the twin guns */
    L.push(...pod(s, 20.2, -13.6, -0.4, -5.4, 2.7), ...pod(s, 11.3, -18.4, 0.6, -5.2, 2.8), ...rim(box(3, 1.8, 5.4, s * 18, 0.1, 6.2, B1), 0.2), ...[-0.75, 0.75].flatMap(d => [...rim(rod(0.52, 0.46, 4.6, s * 18 + d, 0.2, 7.2, GUN, 9), 0.12), rod(0.62, 0.62, 0.9, s * 18 + d, 0.2, 11, DARK, 9)]));
    return dress(L); };
  const hind = s => { const at = (x, z, h = 0.5) => [s * x, hindY(x) + h, z], L = [...wing(HIND, hindY, s, 'hind')];
    for (const [a, b] of [[[4, -3.4], [10, -8]], [[4, -6.4], [10.4, -11.4]], [[15.6, -8], [19.4, -7.2]], [[14.8, -11.6], [17, -13.4]]]) L.push(bar(at(...a, 0.4), at(...b, 0.4), 0.7, 0.4, B1, 0.6));
    for (let i = 0; i < 8; i++) { const f = i / 7, x = 5.4 + f * 14.4, z = f < 0.45 ? -10.7 - f * 5.6 : -13.3 - (f < 0.75 ? 0.6 : -(f - 0.75) * 8.6); L.push(...blade(at(x - 1.1, z + 0.8), at(x + 1.1, z + 0.6), at(x + 0.6, z - 1.3 - (i & 1) * 0.6, 0), 0.6, [B1, B4, B0, B3][i % 4])); }
    const y = hindY(13) + 0.5; L.push(...rim(torus(2.35, 0.45, s * 13, y + 0.3, -9.6, GOLD, 20), 0.14), cyl(1.95, 1.95, 0.3, s * 13, y + 0.2, -9.6, INK, 1, 1, 16));
    return dress(L); };

  /* ---------- the body: the abdomen in rings, each over the next, a stinger; the thorax under a pelt of blades with the death's head on its back; the head */
  const body = [];
  for (let i = 6; i >= 0; i--) { const z = 0.6 - i * 2.45, w = [4.1, 4.1, 3.9, 3.5, 3, 2.4, 1.8][i]; body.push(...field(rim(tube([[z - 2.6, w * 0.8, w * 0.72], [z - 2.1, w * 0.99, w * 0.9], [z - 0.2, w * 0.94, w * 0.86], [z + 0.9, w * 0.74, w * 0.68]], 0, 1.7, W1, 14), 0.24), 'body')); }
  body.push(...rim(rod(0.75, 1.2, 2.6, 0, 1.7, -18.4, DARK, 10), 0.18), ...both(s => rod(0.32, 0.32, 1.6, s * 0.45, 1.8, -19.6, GUN, 7)));
  body.push(...field(rim(tube([[-1.4, 3.6, 3], [0.4, 4.9, 4.2, 0.2], [4.4, 5.2, 4.6, 0.3], [8.4, 4.6, 4.2, 0.2], [11, 3.4, 3.2]], 0, 1.8, W1, 16), 0.34), 'body'));
  /* the pelt: rows of blades laid back, longest at the shoulders, bare over the skull */
  for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) { const t = (i - 4) * 0.36, X = 4.6 + (r === 0 ? -0.7 : 0.2), z = 10.8 - r * 3.1 - abs(t) * 0.7; if (r > 0 && r < 3 && abs(i - 4) < 2) continue; const px = q => sin(q) * X, py = q => 2 + cos(q) * (4.2 - (r === 0 ? 0.7 : 0)), l = 3.6 + (r === 3 ? 1.6 : 0) + hash(i, r) * 1.2;
    body.push(...blade([px(t - 0.2), py(t - 0.2) + 0.3, z], [px(t + 0.2), py(t + 0.2) + 0.3, z], [px(t) * 1.3, py(t) + 0.9, z - l], 0.7, [B4, B3, B2, B1][(i * 3 + r) % 4], 0.13)); }
  /* the death's head: brow towards the tail, so that it looks at you as the Moth comes down the screen */
  const sy = 6.5; body.push(...rim([new THREE.SphereGeometry(1, 16, 8, 0, 2 * PI, 0, PI / 2).scale(2.7, 1.3, 2.5).translate(0, sy, 3.4), BONE], 0.24), ...rim(skin([[5, 1.75, 0.9], [7.2, 1.35, 0.7]].map(([z, w, h]) => [[-w, sy - 0.2, z], [-w * 0.8, sy + h, z], [w * 0.8, sy + h, z], [w, sy - 0.2, z]]), BONE, 0.3), 0.22),
    ...both(s => [[new THREE.SphereGeometry(1, 12, 8).scale(0.86, 0.5, 0.92).translate(s * 1.15, sy + 0.84, 4.5), INK], box(0.9, 0.5, 0.5, s * 2.1, sy + 0.4, 5, BONE, s * 0.5)]), [new THREE.ConeGeometry(0.42, 0.9, 3).rotateX(-PI / 2).scale(1, 0.5, 1).translate(0, sy + 0.92, 5.7), INK], ...[-0.9, -0.45, 0, 0.45, 0.9].map(q => box(0.12, 0.4, 1, q, sy + 0.62, 6.9, INK)), box(2.2, 0.36, 0.16, 0, sy + 0.66, 6.6, INK));
  /* the head: two compound eyes of dull red glass in dark cups, a brow of plate, cheek guns' housing, the trunk: its nose gun */
  body.push(...rim(tube([[10.2, 2.6, 2.4], [12, 3.1, 2.7], [14, 2.5, 2.2], [15.2, 1.2, 1.2]], 0, 1.5, (i, k) => k % 3 ? B2 : B1, 12), 0.28), ...both(s => [...rim([new THREE.IcosahedronGeometry(1.95, 1).scale(0.9, 0.95, 1.15).translate(s * 2.5, 2.4, 12.9), lin(0x7a1510)], 0.24), ...rim([new THREE.TorusGeometry(1.75, 0.3, 6, 16).rotateY(PI / 2).rotateY(s * -0.45).translate(s * 2.1, 2.3, 12.6), GOLD], 0.12), ...blade([s * 0.2, 4.4, 11.4], [s * 2.6, 4.2, 11.4], [s * 0.9, 3.7, 14.8], 0.5, B4, 0.13), box(0.36, 0.2, 0.8, s * 2.9, 4.05, 13.5, lin(0xf2a08c))]),
    ...rim(rod(0.85, 0.7, 3.4, 0, 0.6, 14.4, GUN, 10), 0.16), rod(0.95, 0.95, 0.8, 0, 0.6, 17, DARK, 10), ...rim(box(2.4, 1.6, 2.4, 0, 0.4, 14, B1), 0.16));
  /* six legs folded under it: the undercarriage */
  body.push(...both(s => [8, 4.6, 1.2].flatMap((z, i) => [bar([s * 2.6, -2, z], [s * 5.2, -3.6, z - 0.6 - i * 0.6], 0.8, 0.8, B1, 0.8), bar([s * 5.2, -3.6, z - 0.6 - i * 0.6], [s * 3.6, -5.2, z - 2.4 - i * 0.6], 0.6, 0.6, DARK, 0.7)])));

  /* the feelers: a bent stem each with combs on either side, long in the middle */
  const feelers = both(s => { const L = [], n = 9, pt = f => [s * (1.2 + 5.8 * f), 2.4 + 0.9 * sin(f * 2.4), 14.6 + 6 * f - 1.2 * f * f * f]; for (let i = 0; i < n; i++) { const a = pt(i / n), b = pt((i + 1) / n), t = atan2(b[0] - a[0], b[2] - a[2]), l = 2.3 * sin(PI * min(1, 0.16 + i / n)) ** 0.7; L.push(...rim(bar(a, b, 0.75 - i * 0.05, 0.5, B4), 0.13)); if (i) for (const q of [1, -1]) { const u = t + q * 1.05; L.push(...rim(bar([a[0], a[1] + 0.05, a[2]], [a[0] + sin(u) * l, a[1] + 0.1, a[2] + cos(u) * l], 0.5, 0.34, i % 2 ? B3 : B4, 0.5), 0.1)); } } return L; });
  const off = [-feelAt[0], -feelAt[1], -feelAt[2]];
  return { body: dress(body), feelers: dress(feelers).translate(...off), fore: [1, -1].map(s => fore(s).translate(-s * HINGE, 0, 0)), hind: [1, -1].map(s => hind(s).translate(-s * HINGE, 0, 0)),
    eye: iris(), slit: merge([[new THREE.BoxGeometry(2.4, 0.3, 0.62), INK], [new THREE.BoxGeometry(0.62, 0.3, 2.4), INK]]), eyes: { fore: [DUST_EYE, foreY(DUST_EYE) + 1.1, 2, 3], hind: [13, hindY(13) + 0.75, -9.6, 1.55] },
    flames: [[20.2, -5.4, -13.8, 1.5], [11.3, -5.2, -18.6, 1.5]], mats: { skin: mat(), hit: mat({ color: 0xffe6c4, emissiveMap: null, emissive: 0x8a7a62 }) } };
}
