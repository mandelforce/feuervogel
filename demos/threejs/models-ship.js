/* Three.js demo: the player's Feuervogel (used by main.js), in several versions, nose at -z as the game draws it, each about as large as the sprite.
     FORMS[key]: { name, note, make(sprite) } -> a kit { geo, mat, eyes, eyeMat, glow, glowMat, flames: [[x, y, z, size]...] } (eyes and glow: parts that shine)
       (and, if it moves: moving: [{ geo, at, side, i }], pose(meshes, mat, state): models-jaeger.js)
   STANDARD is the one flown: Jaeger ("an evolution of the original feuervogel", the owner). Kept on purpose: 'blade', the standard before it, and 'sprite', raised from the
   game's own pixel art ("an interesting in-between step that we might need"). The rest are trials. Fly any with ?ship=<key>; all stand in the showroom. */
import * as THREE from 'three';
import { lin, merge, INK, DARK, GUN, STEEL, WHITE, GLASS, GLINT, box, rod, rim, skin, paint, both, face, tube, foil, foilTop, fin, canopy } from './models.js';
import { FIREHAWKS } from './models-firehawk.js';
import { JAEGER2 } from './models-jaeger.js';

const { PI, min } = Math, EYES = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.35, 0.18) });
const V = [0x5638a4, 0x8466dc, 0x36246e, 0xb49cf4].map(lin), G = [0x1f9684, 0x4ccfae, 0x135a54, 0xa4f4d8, 0x0d3836].map(lin), BONE = lin(0xe6e2d6), BONE2 = lin(0xa8a4b4); /* (violet and green: mid, light, dark, bright; the green's deepest) */
/* the parts the trial versions share: all built nose at +z, turned at the end (done) */
const body = (R, C, n = 12) => tube(R, 0, 0, (i, k) => { const u = face(k, n); return u < -0.3 ? C[2] : u > 0.75 ? C[i % 2 ? 1 : 0] : C[i % 2 ? 0 : 1]; }, n, 0.5);
const feather = (x, y, z0, z1, w, lean, a, b, low = G[4]) => skin([[z0, w * 0.7, 0.3, 0], [z0 + (z1 - z0) * 0.55, w, 0.34, 0.5], [z1, 0.12, 0.08, 1]].map(([z, q, h, t]) => [[x + lean * t + q, y, z], [x + lean * t, y + h, z], [x + lean * t - q, y, z], [x + lean * t, y - h, z]]), (j, k) => k > 1 ? low : k ? a : b, 0.3);
const pod = (x, y, z0, z1, r, a = BONE, b = BONE2) => { const m = z1 - z0; return [...rim(skin([[z0, 0.75], [z0 + m * 0.1, 1], [z1 - m * 0.1, 1], [z1, 0.75]].map(([z, k]) => [[1, -0.5], [1, 0.5], [0.55, 0.95], [-0.55, 0.95], [-1, 0.5], [-1, -0.5]].map(([p, q]) => [x + p * r * k, y + q * r * k, z])), (i, k) => i === 1 ? a : b, 0.3), 0.22), rod(r * 0.55, r * 0.5, 1.6, x, y, z1 - 0.1, GUN, 10), rod(r * 0.7, r * 0.7, 0.5, x, y, z1 + 1.1, STEEL, 10)]; };
const nozzle = (x, y, z, r) => [rod(r * 0.8, r, 2.6, x, y, z, GUN, 12), rod(r * 0.7, r * 0.7, 0.1, x, y, z - 0.1, lin(0xffb060), 12)];
const prong = (s, P, C) => rim(skin(P.map(([x, z, w, h]) => [[w, 0], [w * 0.45, h], [-w * 0.45, h], [-w, 0], [0, -h]].map(([a, b]) => [s * x + a, 0.2 + b, z])), (i, k) => k === 1 ? C[3] : k > 2 ? C[2] : C[i % 2], 0.4), 0.3);
const done = (parts, eyes, o = {}) => ({ geo: merge(parts).rotateY(PI), mat: paint(Object.assign({ roughness: 0.5, metalness: 0.2, envMapIntensity: 0.7, emissive: 0x4a34a0, emissiveIntensity: 0.16 }, o.mat)), eyes: eyes && merge(eyes).rotateY(PI), eyeMat: EYES,
  glow: o.glow ? merge(o.glow).rotateY(PI) : null, glowMat: o.glow ? new THREE.MeshBasicMaterial({ color: o.glowCol }) : null, flames: o.flames });

/* ---------- 'blade': a bird of plates: a segmented purple body with a glowing spine, green wings that end in blades, the two white
   guns on them, a long head with red eyes, two tail prongs with the engines between */
function bladeKit() {
  const P = [0x5638a4, 0x8466dc, 0x36246e, 0xb49cf4].map(lin), T = [0x1f9684, 0x4ccfae, 0x135a54, 0xa4f4d8, 0x0d3836].map(lin), BONE = lin(0xe6e2d6), n = 12, parts = [];
  parts.push(...rim(tube([[-12.6, 1.6, 1.3, 0.1], [-10, 2.7, 2], [-6.6, 3.5, 2.5], [-3, 4, 2.8], [1, 4.3, 3], [4.6, 4.2, 2.9], [7.8, 3.4, 2.5], [9.8, 2.4, 2, 0.1]], 0, 0, (i, k) => { const u = face(k, n); return u < -0.3 ? P[2] : u > 0.8 ? P[i % 2 ? 1 : 0] : u > 0.3 ? P[i % 2 ? 0 : 1] : P[i % 2 ? 2 : 0]; }, n, 0.5), 0.4));
  /* (the plates' edges, the spine) */
  for (const [z, w, h] of [[-6.6, 3.5, 2.5], [-3, 4, 2.8], [1, 4.3, 3], [4.6, 4.2, 2.9]]) parts.push(tube([[z - 0.7, w * 0.99, h * 0.99], [z + 0.25, w + 0.4, h + 0.35]], 0, 0, (i, k) => face(k, n) > 0.75 ? P[3] : P[2], n, 0.4));
  parts.push(...rim(fin(0, [[-9.6, 1.6], [-6, 3.6], [-1, 4], [5, 3.9], [8.6, 2.3]], 0.42, (i, k) => k === 0 || k > 3 ? T[2] : T[1]), 0.22), box(0.5, 0.2, 9, 0, 4, 1.6, T[3], 0, 0.02));
  /* the head: a neck, cheeks, a beak; brows over the eyes */
  parts.push(...rim(tube([[8.8, 2.2, 1.9, 0.1], [11, 2.5, 2.1, 0.3], [13.2, 2.75, 2.15, 0.35], [15, 2.2, 1.7, 0.2], [16.8, 1.1, 0.95, 0], [18, 0.25, 0.3, -0.2]], 0, 0, (i, k) => { const u = face(k, n); return i > 3 ? (u > 0 ? DARK : INK) : u < -0.3 ? P[2] : u > 0.75 ? P[3] : i === 2 ? P[3] : P[1]; }, n, 0.5), 0.35),
    ...both(s => [box(0.7, 0.5, 3, s * 1.75, 2, 13, P[2], s * -0.22, 0.1), box(0.8, 0.5, 1, s * 1.15, 2.2, 11.4, lin(0xffc860)), ...rim(fin(s * 2.4, [[12, 0.4], [10.6, 1.8], [7.6, 2.9], [9.4, 0.4]], 0.25, P[1]), 0.2)]));
  const WS = [[2.6, 8.8, -5.6, 1.9, 0], [6, 8.5, -5.4, 1.6, 0.35], [9.6, 6.6, -5.2, 1.25, 0.6], [12.8, 3.9, -5.4, 0.95, 0.7], [15.4, 0.4, -6.2, 0.65, 0.6], [17, -2.8, -7, 0.35, 0.45]];
  for (const s of [1, -1]) {
    parts.push(...rim(foil(WS, s, (i, k) => k > 3 ? T[4] : k === 0 ? T[i % 2 ? 3 : 1] : i === 0 ? (k === 1 ? P[1] : k === 2 ? P[0] : P[2]) : k === 1 ? (i === 1 ? P[0] : T[1]) : k === 2 ? T[0] : T[2]), 0.42));
    /* the blades along its trailing edge, each overlapping the next; ribs over the wing */
    [[4.8, -4.6, -8.6, 1.3], [7.4, -4.4, -11.2, 1.4], [10, -4.4, -9.8, 1.35], [12.4, -4.6, -12, 1.4], [14.6, -5, -9.6, 1.2], [16.5, -4.6, -8.6, 0.9]].forEach(([x, z0, z1, w], i) => { const y = foilTop(WS, min(x, 16)) - 0.35 - (i % 2) * 0.12, zm = z0 + (z1 - z0) * 0.55; parts.push(...rim(skin([[z0 + 1.2, w * 0.7, 0.3], [zm, w, 0.34], [z1, 0.12, 0.08]].map(([z, a, b]) => [[s * x + a, y, z], [s * x, y + b, z], [s * x - a, y, z], [s * x, y - b, z]]), (j, k) => k > 1 ? T[4] : j ? T[k ? 1 : 3] : T[k ? 0 : 2], 0.3), 0.26)); });
    for (const x of [5.6, 12.6, 14.8]) { const a = foilTop(WS, x); parts.push(box(0.35, 0.3, x < 6 ? 9 : 5.4, s * x, a + 0.02, x < 6 ? 1.2 : x < 13 ? -1 : -3, x < 6 ? P[2] : T[2], s * -0.1, 0.03)); }
    /* the gun: a white barrel in its dark cradle */
    const gy = foilTop(WS, 9.6) + 0.55; parts.push(...rim(box(2.1, 1.3, 8.2, s * 8.6, gy - 0.1, -0.2, DARK), 0.22), ...rim(skin([[-3.6, 0.8], [-2.8, 1], [3.6, 1], [4.4, 0.75]].map(([z, k]) => [[1, -0.5], [1, 0.5], [0.55, 0.95], [-0.55, 0.95], [-1, 0.5], [-1, -0.5]].map(([x, y]) => [s * 10.2 + x * k, gy + y * k + 0.1, z])), (i, k) => i === 1 ? BONE : lin(0xa8a4b4), 0.3), 0.22), rod(0.55, 0.5, 1.6, s * 10.2, gy + 0.1, 4.2, GUN, 10), rod(0.7, 0.7, 0.5, s * 10.2, gy + 0.1, 5.4, STEEL, 10), box(2.3, 0.3, 0.6, s * 9.8, gy + 1, -1.6, P[2]));
    /* the tail: a prong each side, an engine's nozzle beside it */
    parts.push(...rim(skin([[1.6, -8.4, 1.5, 1.5], [3, -12, 1.35, 1.2], [4.8, -15, 0.95, 0.8], [6.4, -18, 0.15, 0.15]].map(([x, z, w, h]) => [[w, 0], [w * 0.45, h], [-w * 0.45, h], [-w, 0], [0, -h]].map(([a, b]) => [s * x + a, 0.2 + b, z])), (i, k) => k === 1 ? P[3] : k > 2 ? P[2] : P[i % 2], 0.4), 0.3), rod(0.95, 1.25, 2.6, s * 3, -0.5, -13.4, GUN, 10), rod(0.7, 0.7, 0.1, s * 3, -0.5, -13.5, lin(0xffb060), 10));
  }
  const eyes = merge(both(s => box(0.75, 0.75, 1.3, s * 2.45, 1.25, 13.3, WHITE))).rotateY(PI);
  return { flames: [[-3, -0.5, 13.4, 1], [3, -0.5, 13.4, 1]], geo: merge(parts).rotateY(PI), mat: paint({ roughness: 0.5, metalness: 0.2, envMapIntensity: 0.7, emissive: 0x4a34a0, emissiveIntensity: 0.16 }), eyes, eyeMat: EYES };
}
/* ---------- 'feather': the living bird, nearest to the pixel art: slender, a small head on a long neck, wings of two rows of overlapping feathers fanning outward */
function featherKit() {
  const parts = [...rim(body([[-13, 1, 0.9], [-10, 2, 1.7], [-5, 3, 2.3], [0, 3.5, 2.6], [4, 3.3, 2.5], [7.5, 2.4, 2], [10.5, 1.7, 1.6, 0.3], [12.6, 1.9, 1.7, 0.4], [14.4, 1.8, 1.5, 0.3], [16, 0.9, 0.8, 0], [18, 0.2, 0.25, -0.3]], V, 12), 0.36), rod(0.8, 0.2, 2.6, 0, 0, 15.6, DARK, 8)];
  for (let i = 0; i < 8; i++) parts.push(...rim(feather(0, 2.75 - Math.abs(i - 3) * 0.16, 7.4 - i * 2, 4.2 - i * 2, 1.25, 0, G[1], G[3]), 0.16)); /* (small feathers down the spine) */
  const WS = [[2.2, 7.6, -2.5, 1.5, 0.2], [5.5, 9, -1.5, 1.35, 0.7], [9, 8.2, -0.8, 1.1, 1.1], [12.4, 5.6, -1.4, 0.85, 1.1], [15.2, 1.6, -3.4, 0.6, 0.8], [17, -2.6, -5.4, 0.3, 0.4]];
  for (const s of [1, -1]) {
    parts.push(...rim(foil(WS, s, (i, k) => k > 3 ? G[4] : k === 0 ? G[3] : k === 1 ? G[1] : i < 2 ? V[k === 2 ? 1 : 0] : G[0]), 0.38));
    for (let i = 0; i < 9; i++) { const t = i / 8, x = 3.6 + t * 12.4, z = -0.6 - t * t * 4; parts.push(...rim(feather(s * x, 0.15 + t * 0.35 - (i % 2) * 0.12, z, -8.4 - Math.sin(t * 2.6) * 4.2 + (t > 0.8 ? 1.5 : 0), 1.05, s * (0.3 + t * 1.6), G[i % 2 ? 0 : 1], G[i % 2 ? 1 : 3]), 0.24)); } /* (the long ones) */
    for (let i = 0; i < 7; i++) { const t = i / 6, x = 3.4 + t * 10.6; parts.push(...rim(feather(s * x, foilTop(WS, x) - 0.1, 3.8 - t * 3.4, -2.8 - t * 2.4, 1.05, s * 0.5, i % 2 ? V[0] : V[1], i % 2 ? V[1] : V[3], V[2]), 0.18)); } /* (the short ones over them, violet) */
    parts.push(...pod(s * 9.8, foilTop(WS, 9.8) + 0.9, 1.6, 7.4, 0.8), ...prong(s, [[1, -10, 1.1, 1.1], [2.6, -13, 1, 0.9], [4.6, -16, 0.7, 0.6], [6.2, -18.4, 0.12, 0.12]], V), ...rim(feather(s * 0.9, 0.2, -11, -17.4, 0.9, s * 0.8, V[0], V[3], V[2]), 0.2), ...nozzle(s * 2.6, -0.9, -12.4, 0.95));
  }
  return done(parts, both(s => box(0.6, 0.6, 1.1, s * 1.75, 1.1, 14, WHITE)), { flames: [[-2.6, -0.9, 12.6, 0.85], [2.6, -0.9, 12.6, 0.85]] });
}
/* ---------- 'panzer': stout and armoured, at home among the tanks: a broad hull, short thick wings of slabs, heavy guns, two big engines, bolts and wear */
function panzerKit() {
  const D = [0x4c3a86, 0x6e58b4, 0x2c2256, 0x9484cc].map(lin), T = [0x1c7468, 0x35a48e, 0x124842, 0x7cc8b2, 0x0c2e2c].map(lin), parts = [];
  parts.push(...rim(body([[-11.5, 3.4, 2.4], [-9, 4.6, 3], [-3, 5.6, 3.5], [3, 5.8, 3.6], [7, 4.9, 3.2], [9, 3.4, 2.6]], D, 8), 0.5), ...rim(tube([[8, 3.4, 2.5, 0.2], [11, 3.6, 2.6, 0.3], [14, 3.2, 2.2, 0.1], [16.4, 1.6, 1.2, -0.3], [17.4, 0.6, 0.5, -0.5]], 0, 0, (i, k) => i > 1 ? (face(k, 8) > 0 ? STEEL : GUN) : face(k, 8) > 0.6 ? D[3] : face(k, 8) < -0.3 ? D[2] : D[1], 8, 0.4), 0.42));
  for (const z of [-7, -1.5, 4]) parts.push(...rim(box(7.4 - Math.abs(z) * 0.2, 0.8, 3.6, 0, 3.3, z, z < 0 ? T[1] : T[0]), 0.22), ...both(s => [-1.2, 1.2].map(q => box(0.45, 0.3, 0.45, s * 2.8, 3.8, z + q, STEEL)))); /* (bolted plates over its back) */
  const WS = [[4, 7.4, -7.4, 2.6, -0.2], [9, 7, -7.2, 2.3, 0], [13.4, 3.8, -7.6, 1.8, 0.1], [16.8, -1.4, -8, 1.1, 0]];
  for (const s of [1, -1]) {
    parts.push(...rim(foil(WS, s, (i, k) => k > 3 ? T[4] : k === 0 ? T[3] : i === 0 ? D[k === 1 ? 1 : 0] : k === 1 ? T[1] : k === 2 ? T[0] : T[2]), 0.48));
    [[6.2, -11.4, 2], [10, -12.4, 2], [13.6, -11.6, 1.8], [16.2, -10, 1]].forEach(([x, z1, w], i) => parts.push(...rim(feather(s * x, 0.1, -5.4, z1, w, s * 0.4, T[i % 2 ? 0 : 1], T[i % 2 ? 1 : 3], T[4]), 0.3)));
    const gy = foilTop(WS, 9.8) + 0.9; parts.push(...rim(box(4, 1.6, 7.6, s * 9.8, gy - 0.4, -0.6, GUN), 0.3), ...[-1, 1].flatMap(q => pod(s * 9.8 + q, gy + 0.7, -3.4, 5.4, 0.85)), box(0.8, 0.3, 3.4, s * 14, foilTop(WS, 14) + 0.05, -2.4, lin(0x4c3a30), s * -0.4), box(0.9, 0.3, 2, s * 6.6, foilTop(WS, 6.6) + 0.05, 4, lin(0xd8b020), s * 0.2),
      ...rim(rod(2.1, 2.2, 7.4, s * 3.5, 0.3, -14.4, GUN, 12), 0.36), rod(1.7, 1.7, 0.1, s * 3.5, 0.3, -14.5, lin(0xffb060), 12), rod(2.35, 2.35, 0.9, s * 3.5, 0.3, -11.2, STEEL, 12), ...prong(s, [[6, -8, 1.2, 1.6], [7, -12, 1.1, 1.4], [7.6, -16.8, 0.3, 0.4]], D), box(1.4, 0.7, 3.4, s * 2.1, 2.55, 12.4, D[2], s * -0.2, 0.1));
  }
  return done(parts, both(s => box(0.7, 0.8, 1.6, s * 2.95, 1.5, 12.8, WHITE)), { mat: { roughness: 0.7 }, flames: [[-3.5, 0.3, 14.6, 1.45], [3.5, 0.3, 14.6, 1.45]] });
}
/* ---------- 'jet': half bird, half aeroplane: a pointed nose with a beak's line, a pilot's canopy, intakes, clean swept wings, two fins */
function jetKit() {
  const parts = [...rim(body([[-12.4, 2.6, 1.6], [-8, 3.3, 2.1], [-2, 3.4, 2.4], [4, 3, 2.4], [9, 2.3, 1.9], [13, 1.5, 1.3], [16.4, 0.7, 0.6], [18.4, 0.12, 0.12]], V, 12), 0.38), ...rim(canopy(1.75, 6.4, 1.5, 1.5, 3.8, [-0.35, 0.3]).slice(0, 1)[0], 0.2), ...canopy(1.75, 6.4, 1.5, 1.5, 3.8, [-0.35, 0.3]).slice(1), rod(0.75, 0.1, 3.6, 0, 0, 14.9, DARK, 8), box(1.1, 0.3, 11, 0, 2.35, -4.5, G[1]), box(0.4, 0.34, 11, 0, 2.4, -4.5, G[3])];
  const WS = [[2.6, 6.6, -7.8, 1.5, 0], [6.4, 2.8, -8, 1.2, 0.1], [11, -1.4, -8.4, 0.9, 0.2], [15, -5, -9.4, 0.6, 0.3], [17.4, -7.6, -11, 0.3, 0.35]], CW = [[1.6, 12.2, 8.4, 0.6, 0.6], [4, 10.4, 7.8, 0.45, 0.8], [6, 8.4, 7, 0.22, 0.9]];
  for (const s of [1, -1]) {
    parts.push(...rim(foil(WS, s, (i, k) => k > 3 ? G[4] : k === 0 ? G[3] : i === 0 ? V[k === 1 ? 1 : 0] : k === 1 ? G[1] : k === 2 ? G[0] : V[0]), 0.4), ...rim(foil(CW, s, (i, k) => k > 3 ? G[4] : k < 2 ? G[1] : G[0]), 0.26));
    [[5, -11], [8.4, -12], [11.8, -12.8], [15, -13]].forEach(([x, z1], i) => parts.push(...rim(feather(s * x, 0.05, -6.6, z1, 1.6, s * 0.7, G[i % 2 ? 0 : 1], G[i % 2 ? 1 : 3]), 0.24)));
    parts.push(...rim(skin([[5, 1.5, 1.5], [2, 1.6, 1.7], [-6, 1.6, 1.6], [-12, 1.3, 1.3]].map(([z, w, h]) => [[1, -0.8], [1, 0.5], [0.5, 1], [-0.6, 1], [-1, 0.4], [-1, -0.8]].map(([a, b]) => [s * 3.6 + a * w, b * h, z])), (i, k) => k === 2 ? V[3] : i === 1 ? V[0] : V[1], 0.3), 0.3), box(2.4, 2.2, 0.2, s * 3.6, 0.1, 5.05, DARK), /* (the intakes) */
      ...rim(fin(s * 4.8, [[-6, 1], [-10, 5], [-13.4, 5.4], [-12.4, 1]], 0.3, (i, k) => k === 0 ? V[3] : V[0]), 0.26), ...pod(s * 9.2, foilTop(WS, 9.2) + 0.7, -5.4, 2.6, 0.8), ...pod(s * 16.9, 0.4, -11.4, -4.4, 0.5), ...nozzle(s * 3.4, 0, -14, 1.35), ...prong(s, [[1.2, -11.6, 0.9, 0.8], [2, -14.4, 0.7, 0.6], [2.6, -17.4, 0.1, 0.1]], V), box(0.35, 0.3, 7, s * 6.6, foilTop(WS, 6.6), -2.6, V[2], s * -0.5));
  }
  return done(parts, both(s => box(0.4, 0.5, 1.7, s * 1.45, 0.65, 13, WHITE)), { mat: { roughness: 0.4, metalness: 0.3 }, flames: [[-3.4, 0, 14, 1.1], [3.4, 0, 14, 1.1]] });
}
/* ---------- 'ember': a dark one: near-black violet plates, thin crooked wings like a bat's, seams and wing edges that glow green, long tail streamers */
function emberKit() {
  const D = [0x2e2454, 0x43367a, 0x1a1434, 0x6450a8].map(lin), T = [0x164a48, 0x1f6a62, 0x0d2c2e, 0x2f8a7c, 0x081c1e].map(lin), parts = [], glow = [];
  parts.push(...rim(body([[-12, 1.4, 1.1], [-9, 2.6, 1.8], [-4, 3.6, 2.4], [1, 4, 2.7], [5, 3.6, 2.5], [8.4, 2.4, 1.9], [11, 2.3, 1.8, 0.2], [13.4, 2.4, 1.8, 0.2], [15.6, 1.4, 1.1, 0], [18.2, 0.15, 0.2, -0.3]], D, 10), 0.4), ...both(s => rim(fin(s * 1.9, [[13.4, 0.8], [11.4, 2.6], [7.4, 3.6], [9.6, 1]], 0.26, D[1]), 0.2)));
  for (const [z, w, y] of [[-6.6, 2.4, 2.1], [-3.4, 3, 2.5], [0, 3.3, 2.75], [3.4, 3, 2.65]]) glow.push(...both(s => box(0.28, 0.3, w, s * w * 0.42, y - 0.35, z - 0.6, WHITE, s * 0.75))); glow.push(box(0.4, 0.3, 11.4, 0, 2.7, -0.6, WHITE));
  const WS = [[2.6, 6.4, -4, 1.4, 0.2], [6.6, 10, -3, 1.2, 1.4], [8.4, 10.4, -3.4, 1.1, 1.7], [12.4, 5.2, -5.2, 0.8, 1.2], [15.8, -1, -8, 0.5, 0.4], [17.6, -6.4, -11.6, 0.2, 0]];
  for (const s of [1, -1]) {
    parts.push(...rim(foil(WS, s, (i, k) => k > 3 ? T[4] : k === 0 ? T[3] : i === 0 ? D[1] : k === 1 ? T[1] : k === 2 ? T[0] : T[2]), 0.38), ...rim(feather(s * 7.6, 1.8, 9.4, 13.8, 0.7, s * 0.6, BONE2, BONE), 0.2)); /* (a claw at the wing's bend) */
    [[4.4, -9], [7.6, -12.4], [10.6, -11.2], [13.4, -14], [15.8, -13]].forEach(([x, z1], i) => { const y = foilTop(WS, x) - 0.75; parts.push(...rim(feather(s * x, y, -3.4 - i * 0.7, z1, 1.5, s * 0.6, T[i % 2 ? 0 : 1], T[i % 2 ? 1 : 3], T[4]), 0.26)); glow.push(box(0.2, 0.2, Math.abs(z1 + 4) * 0.8, s * (x + 0.3), y + 0.42, (z1 - 3.4 - i * 0.7) / 2 + 0.6, WHITE, s * -0.07, 0.03)); });
    for (let i = 0; i + 1 < WS.length; i++) { const a = WS[i], c = WS[i + 1], dx = c[0] - a[0], dz = c[1] - a[1], dy = c[4] - a[4], l = Math.hypot(dx, dz, dy), g = new THREE.BoxGeometry(0.34, 0.34, l + 0.1); g.lookAt(new THREE.Vector3(s * dx, dy, dz)).translate(s * (a[0] + c[0]) / 2, (a[4] + c[4]) / 2 + 0.1, (a[1] + c[1]) / 2 + 0.1); glow.push([g, WHITE]); } /* (its leading edge) */
    parts.push(...pod(s * 10.4, foilTop(WS, 10.4) + 0.75, -2.6, 5.4, 0.75, BONE2, lin(0x6c687c)), ...prong(s, [[1.4, -9, 1.1, 1.1], [2.6, -12.4, 0.9, 0.8], [5, -16, 0.6, 0.5], [4.4, -20, 0.1, 0.1]], D), ...nozzle(s * 2.7, -0.7, -11.6, 1));
  }
  return done(parts, both(s => box(0.6, 0.6, 1.8, s * 2.15, 1.1, 13.2, WHITE, s * -0.25)), { mat: { roughness: 0.4, metalness: 0.35 }, glow, glowCol: new THREE.Color(0.35, 1.7, 1.25), flames: [[-2.7, -0.7, 11.8, 0.9], [2.7, -0.7, 11.8, 0.9]] });
}
/* ---------- a second round (owner: "iterations of feather and jet - as well as mixes of those"): put together from one set of parts by `o`:
     body   rings of a round body (tube); wing, wingCol: its sections (foil), 'bird' (green, violet inside) or 'jet' (bright front edge, violet behind)
     long, short: rows of feathers along the wing, { n, x: [from, to], len: t => length, lean: [root, tip], w, lift, violet }; long ones trail behind its back edge, short ones lie on it
     head   'bird' (beak, crest: o.crest) or 'jet' (needle nose); canopy [z, size]; canard: sections; intake [x, z]; fin [x, height, lean]; tail 'fork' | 'fan' | 'stream' | 'stub'
     pods   [[x, z0, z1, r, how high]...]; engines [x, y, z, r]; spine 'feathers' | 'line'; glow: seams that shine */
const across = (WS, x, q) => { let i = 1; while (i < WS.length - 1 && WS[i][0] < x) i++; const a = WS[i - 1], b = WS[i]; return a[q] + (b[q] - a[q]) * (x - a[0]) / (b[0] - a[0]); };
function mixKit(o) {
  const parts = [...rim(body(o.body, V, 12), 0.37)], glow = [], WS = o.wing, top = z => { let i = 1; const R = o.body; while (i < R.length - 1 && R[i][0] < z) i++; const a = R[i - 1], b = R[i], t = (z - a[0]) / (b[0] - a[0]); return a[2] + (b[2] - a[2]) * t + (a[3] || 0) + ((b[3] || 0) - (a[3] || 0)) * t; };
  if (o.spine === 'feathers') for (let i = 0; i < 8; i++) { const z = 6.4 - i * 1.9; parts.push(...rim(feather(0, top(z - 1) + 0.12, z, z - 3.1, 1.2, 0, G[1], G[3]), 0.16)); }
  else parts.push(box(1, 0.4, o.line[1] - o.line[0], 0, top((o.line[0] + o.line[1]) / 2) + 0.05, (o.line[0] + o.line[1]) / 2, G[1]), box(0.4, 0.46, o.line[1] - o.line[0], 0, top((o.line[0] + o.line[1]) / 2) + 0.08, (o.line[0] + o.line[1]) / 2, G[3]));
  parts.push(o.head === 'bird' ? rod(0.75, 0.15, 2.7, 0, -0.1, 15.5, DARK, 8) : rod(0.62, 0.1, 3.4, 0, 0, 15, DARK, 8));
  if (o.crest) for (const [x, l, y] of [[0, 5.4, 2.5], [1.1, 4.4, 2.1], [-1.1, 4.4, 2.1]]) parts.push(...rim(feather(x, y, 13.4, 13.4 - l, 0.7, x * 0.9, G[1], G[3]), 0.18));
  if (o.canopy) { const [z, k] = o.canopy, C = canopy(top(z) - 0.55, z, 1.45 * k, 1.55 * k, 3.5 * k, [-0.35, 0.3]); parts.push(...rim(C[0], 0.2), ...C.slice(1)); }
  const E = o.engines;
  if (o.glow) for (const z of [4, 1, -2, -5]) glow.push(...both(s => box(0.3, 0.3, 2.2, s * 1.55, top(z) - 0.12, z, WHITE, s * 0.7))); /* (seams over its back) */
  for (const s of [1, -1]) {
    parts.push(...rim(foil(WS, s, (i, k) => k > 3 ? G[4] : k === 0 ? G[3] : o.wingCol === 'jet' ? (i === 0 ? V[k === 1 ? 1 : 0] : k === 1 ? G[1] : k === 2 ? G[0] : V[0]) : k === 1 ? G[1] : i < 2 ? V[k === 2 ? 1 : 0] : G[0]), 0.38));
    if (o.canard) parts.push(...rim(foil(o.canard, s, (i, k) => k > 3 ? G[4] : k < 2 ? G[1] : G[0]), 0.26));
    if (o.canardF) for (let i = 0; i < 4; i++) parts.push(...rim(feather(s * (2 + i * 1.15), 0.9, 11.4 - i * 0.5, 7 - i * 0.2, 0.9, s * 1, G[i % 2], G[i % 2 ? 3 : 1]), 0.2)); /* (canards of feathers) */
    for (const [R, over] of [[o.long, 0], [o.short, 1]]) if (R) for (let i = 0; i < R.n; i++) { const t = i / (R.n - 1), x = R.x[0] + (R.x[1] - R.x[0]) * t, b = across(WS, x, 2), c = across(WS, x, 1) - b, l = R.len(t), z0 = over ? b + c * 0.62 : b + Math.min(2.4, c * 0.4), C = over || R.violet ? V : G;
      parts.push(...rim(feather(s * x, over ? foilTop(WS, x) - 0.05 : across(WS, x, 4) + 0.02 - (i % 2) * 0.12 + (R.lift || 0) * t, z0, z0 - l, R.w, s * (R.lean[0] + (R.lean[1] - R.lean[0]) * t), i % 2 ? C[0] : C[1], i % 2 ? C[1] : C[3], over ? V[2] : G[4]), over ? 0.18 : 0.24));
      if (o.glow && !over && i % 2 === 0) glow.push(box(0.3, 0.24, l * 0.5, s * (x + (R.lean[0] + (R.lean[1] - R.lean[0]) * t) * 0.55), across(WS, x, 4) + 0.4 + (R.lift || 0) * t, z0 - l * 0.6, WHITE, s * -0.12, 0.05)); }
    for (const [x, z0, z1, r, up] of o.pods) parts.push(...pod(s * x, foilTop(WS, Math.min(x, WS[WS.length - 1][0])) + up, z0, z1, r));
    if (o.intake) { const [x, z] = o.intake, l = z - E[2]; parts.push(...rim(skin([[z, 1.45, 1.4], [z - 2.6, 1.55, 1.65], [E[2] + l * 0.3, 1.5, 1.55], [E[2] + 2, 1.25, 1.3]].map(([q, w, h]) => [[1, -0.8], [1, 0.5], [0.5, 1], [-0.6, 1], [-1, 0.4], [-1, -0.8]].map(([a, b]) => [s * x + a * w, b * h, q])), (i, k) => k === 2 ? V[3] : i === 1 ? V[0] : V[1], 0.3), 0.3), box(2.2, 2, 0.2, s * x, 0.1, z + 0.05, DARK)); }
    if (o.fin) { const [x, h, z, lean] = o.fin; parts.push(...rim(skin([-0.28, 0.28].map(q => [[z, 0.9], [z - 4, h], [z - 7, h + 0.4], [z - 6.2, 0.9]].map(([w, y]) => [s * (x + (y - 0.9) * lean) + q, y, w])), (i, k) => k === 0 ? V[3] : G[1], 0.4), 0.26)); }
    if (o.tail === 'fork') parts.push(...prong(s, [[1, -10, 1.1, 1.1], [2.6, -13, 1, 0.9], [4.6, -15.8, 0.7, 0.6], [6.2, -18, 0.12, 0.12]], V), ...rim(feather(s * 0.9, 0.2, -11, -17, 0.9, s * 0.8, V[0], V[3], V[2]), 0.2));
    else if (o.tail === 'stub') parts.push(...prong(s, [[1.2, -11.4, 0.9, 0.8], [2, -14.2, 0.7, 0.6], [2.6, -17.2, 0.1, 0.1]], V));
    else if (o.tail === 'fan') [[0.8, 0.3, -17.8], [1.5, 2.1, -17.6], [2.2, 4.1, -16.8], [2.8, 6, -15.4]].forEach(([x, l, z1], i) => parts.push(...rim(feather(s * x, 0.7 - i * 0.18, -9.4, z1, 1.15, s * l, i % 2 ? G[0] : V[1], i % 2 ? G[1] : V[3], V[2]), 0.22)));
    else if (o.tail === 'stream') { parts.push(...prong(s, [[1.2, -9.4, 1, 1], [3.4, -12.4, 0.8, 0.8], [4.2, -15, 0.55, 0.5], [3, -18.2, 0.1, 0.1]], V), ...rim(feather(s * 0.7, 0.4, -10.4, -18, 0.8, 0, G[0], G[3], V[2]), 0.2)); if (o.glow) glow.push(box(0.3, 0.3, 3, s * 2.4, 1.05, -11, WHITE, s * 2.5)); }
    parts.push(...nozzle(s * E[0], E[1], E[2], E[3]));
    if (o.glow) for (let i = 0; i + 1 < WS.length; i++) { const a = WS[i], c = WS[i + 1], dx = c[0] - a[0], dz = c[1] - a[1], dy = c[4] - a[4], g = new THREE.BoxGeometry(0.5, 0.5, Math.hypot(dx, dz, dy) + 0.1); g.lookAt(new THREE.Vector3(s * dx, dy, dz)).translate(s * (a[0] + c[0]) / 2, (a[4] + c[4]) / 2 + 0.12, (a[1] + c[1]) / 2 + 0.1); glow.push([g, WHITE]); }
  }
  const ey = o.head === 'bird' ? [1.75, 1.1, 14, 1.1] : [1.4, 0.65, 13, 1.7];
  return done(parts, both(s => box(0.55, 0.55, ey[3], s * ey[0], ey[1], ey[2], WHITE)), { mat: { roughness: 0.45, metalness: 0.22 }, glow: glow.length ? glow : null, glowCol: new THREE.Color(2.3, 0.75, 0.14), flames: [[-E[0], E[1], -E[2], E[3] * 0.85], [E[0], E[1], -E[2], E[3] * 0.85]] });
}
const BIRD = [[-13, 1, 0.9], [-10, 2, 1.7], [-5, 3, 2.3], [0, 3.5, 2.6], [4, 3.3, 2.5], [7.5, 2.4, 2], [10.5, 1.7, 1.6, 0.3], [12.6, 1.9, 1.7, 0.4], [14.4, 1.8, 1.5, 0.3], [16, 0.9, 0.8, 0], [18, 0.2, 0.25, -0.3]];
const STOUT = [[-13, 1.2, 1], [-10, 2.4, 1.9], [-5, 3.7, 2.6], [0, 4.1, 2.9], [4, 3.9, 2.8], [7.5, 3, 2.3, 0.1], [10.5, 2.3, 1.9, 0.3], [12.8, 2.3, 1.9, 0.4], [14.6, 2, 1.6, 0.2], [16.2, 1, 0.9, -0.1], [18, 0.2, 0.25, -0.5]];
const NEEDLE = [[-12.4, 2.4, 1.5], [-8, 3, 2], [-2, 3.1, 2.3], [4, 2.7, 2.3], [9, 2.1, 1.8], [13, 1.4, 1.25], [16.4, 0.7, 0.6], [18.4, 0.12, 0.12]];
const FALCON = [[-13, 1.4, 1.1], [-9, 2.6, 1.9], [-3, 3.2, 2.4], [3, 3, 2.4], [7.5, 2.4, 2], [10.6, 1.9, 1.7, 0.2], [12.8, 1.9, 1.6, 0.3], [14.6, 1.6, 1.3, 0.2], [16.2, 0.8, 0.7, 0], [18.2, 0.15, 0.2, -0.2]];
/* the wings: the falcon's crooked one, the eagle's broad one, the bow of the first 'feather'; a swallow's swept one, a delta, one swept forward */
const W = {
  falcon: [[2.2, 7.4, -1.5, 1.4, 0.2], [5.4, 9.4, -0.4, 1.3, 0.9], [8, 9.2, 0.6, 1.1, 1.3], [11.6, 4.6, -2, 0.85, 1.1], [14.8, -2.2, -6.2, 0.55, 0.6], [16.8, -7.6, -9.6, 0.25, 0.2]],
  eagle: [[2.6, 8.4, -2, 1.7, 0.2], [6, 9.4, -0.6, 1.5, 0.7], [10, 9, 0.6, 1.25, 1.1], [13.6, 7, 1, 0.95, 1.2], [15.4, 4.4, 0.8, 0.6, 1.1]],
  bow: [[2.2, 7.6, -2.5, 1.5, 0.2], [5.5, 9, -1.5, 1.35, 0.7], [9, 8.2, -0.8, 1.1, 1.1], [12.4, 5.6, -1.4, 0.85, 1.1], [15.2, 1.6, -3.4, 0.6, 0.8], [17, -2.6, -5.4, 0.3, 0.4]],
  swept: [[2.6, 6.6, -5.8, 1.5, 0], [6.4, 3.4, -5.6, 1.2, 0.15], [11, -0.4, -6, 0.9, 0.35], [15, -4, -7.4, 0.6, 0.5], [17.4, -7, -9.4, 0.3, 0.5]],
  delta: [[2.4, 9.4, -9.4, 1.5, 0], [6, 4.4, -9.6, 1.2, 0.1], [11, -2, -10, 0.85, 0.2], [15.4, -7.4, -10.8, 0.5, 0.25], [17.2, -9.6, -11.6, 0.25, 0.25]],
  forward: [[2.6, 1.6, -9, 1.5, 0], [6.6, 1.4, -6.6, 1.2, 0.2], [11, 2.4, -3.2, 0.9, 0.5], [15, 4, 0, 0.6, 0.8], [17.2, 5.4, 2.4, 0.3, 0.9]],
};
const CAN = [[1.6, 12.2, 8.4, 0.6, 0.6], [4, 10.4, 7.8, 0.45, 0.8], [6, 8.4, 7, 0.22, 0.9]], sin = Math.sin;
const MIX = {
  falcon: { body: FALCON, head: 'bird', spine: 'feathers', wing: W.falcon, long: { n: 10, x: [3.4, 16.2], len: t => 7.4 + 2.6 * sin(t * 2.4), lean: [0.2, 1], w: 0.95 }, short: { n: 8, x: [3.4, 14.2], len: t => 5.4 - t * 1.6, lean: [0.4, 0.8], w: 0.95 }, pods: [[9.4, 2, 7.6, 0.75, 0.75]], engines: [2.4, -0.8, -12.4, 0.95], tail: 'fork' },
  eagle: { body: STOUT, head: 'bird', crest: true, spine: 'feathers', wing: W.eagle, long: { n: 8, x: [3.8, 14.2], len: t => 8.6 + 2.4 * sin(t * 2.4), lean: [-0.4, 3], w: 1.05, lift: 0.5 }, short: { n: 7, x: [3.8, 13.8], len: t => 6.2 - t, lean: [0.3, 0.9], w: 1.15 }, pods: [[9, 2.6, 9.4, 0.95, 0.85]], engines: [2.9, -1, -12, 1.05], tail: 'fan' },
  phoenix: { body: BIRD, head: 'bird', crest: true, spine: 'feathers', glow: true, wing: W.bow, long: { n: 9, x: [3.6, 16.2], len: t => 7.4 + 4.4 * sin(t * 2.8), lean: [0.3, 1.2], w: 1.05, lift: 0.3 }, short: { n: 7, x: [3.4, 14], len: t => 6 - t * 1.6, lean: [0.5, 0.5], w: 1.05 }, pods: [[9.8, 1.8, 7.4, 0.75, 0.85]], engines: [2.4, -0.9, -12, 0.95], tail: 'stream' },
  swallow: { body: NEEDLE, head: 'jet', line: [-11, 1.6], spine: 'line', canopy: [6.8, 1], wing: W.delta, wingCol: 'jet', canard: [[1.6, 11.8, 8.6, 0.5, 0.5], [3.6, 10, 8, 0.35, 0.6], [5, 8.4, 7.4, 0.2, 0.7]], long: null, intake: [3.2, 4.6], pods: [[8.4, -5.4, 1.6, 0.75, 0.6]], engines: [3, 0, -14.4, 1.3], fin: [3.6, 5.2, -6.4, 0.55], tail: 'stub' },
  hawk: { body: FALCON, head: 'bird', line: [-11, 1.4], spine: 'line', canopy: [6.6, 1.05], wing: W.swept, wingCol: 'jet', canard: CAN, long: { n: 5, x: [5, 15.6], len: t => 6.6 - t * 0.8, lean: [0.5, 0.9], w: 1.45 }, intake: [3.7, 4], pods: [[8, -3.6, 3.6, 0.8, 0.7], [11.4, -5, 1.4, 0.7, 0.6]], engines: [3.4, 0, -14, 1.4], fin: [4.8, 4.6, -6, 0.2], tail: 'fork' },
  shrike: { body: NEEDLE, head: 'jet', line: [-11, 1.6], spine: 'line', canopy: [6.8, 1], wing: W.forward, wingCol: 'jet', canard: CAN, long: { n: 5, x: [4.8, 14.4], len: t => 6 - t * 2, lean: [0.2, -0.4], w: 1.4 }, intake: [3.4, 5], pods: [[9, -2.4, 4.8, 0.8, 0.7], [17, 0.4, 7, 0.5, 0]], engines: [3.2, 0, -14, 1.3], fin: [4.4, 5.4, -6.4, 0.45], tail: 'stub' },
  jetbird: { body: NEEDLE, head: 'jet', line: [-11, 1.6], spine: 'line', canopy: [6.8, 1], wing: W.swept, wingCol: 'jet', canard: CAN, long: { n: 9, x: [4.8, 16.4], len: t => 6.8 + 1.4 * sin(t * 2.6), lean: [0.3, 1.1], w: 1 }, short: { n: 7, x: [5.6, 14.4], len: t => 5.6 - t * 2, lean: [0.4, 0.8], w: 0.95 }, intake: [3.4, 5], pods: [[9.2, -1.8, 5, 0.75, 0.9]], engines: [3.2, 0, -14, 1.3], fin: [4.6, 4.8, -6.2, 0.3], tail: 'stub' },
  birdjet: { body: BIRD, head: 'bird', spine: 'feathers', wing: W.falcon, wingCol: 'jet', canardF: true, long: { n: 6, x: [4.4, 15.8], len: t => 8 - t * 1.4, lean: [0.3, 0.8], w: 1.4 }, intake: [3.4, 3.4], pods: [[9.4, 1.6, 7.8, 0.8, 0.75]], engines: [3.2, 0, -13.4, 1.3], fin: [4.4, 4.2, -5.6, 0.4], tail: 'fork' },
  firehawk: { body: FALCON, head: 'bird', line: [-11, 2.4], spine: 'line', canopy: [7, 0.95], glow: true, wing: W.falcon, wingCol: 'jet', canard: CAN, long: { n: 9, x: [3.8, 16.2], len: t => 7 + 2.6 * sin(t * 2.4), lean: [0.3, 1], w: 1.05 }, short: { n: 6, x: [4.6, 13.4], len: t => 5.4 - t * 1.4, lean: [0.4, 0.7], w: 1.05 }, intake: [3.3, 3.6], pods: [[9.4, 1.6, 7.8, 0.75, 0.75]], engines: [3.1, 0, -13.4, 1.25], tail: 'fan' },
};
/* A sprite lofted into a closed 3D mesh (1 unit = 1 pixel, centred, the sprite's down = +Z): each pixel keeps its colour; the height
   comes from height(i, j, e, S), e being the pixel's distance to the outline (up to 4) and S { w, h, cx, top, on }; corners take the mean
   of the pixels round them, so the edges thin to the outline; the underside mirrors the top at 0.55; a rim closes the sides.
   opt: { under (the underside's factor, 0.55; 0 a flat bottom), sharp (edges keep their full height), rimIn (the walls coloured from a pixel that far inside) }.
   Returns { geo, tex, S }. (All models were made this way once; kept for the Feuervogel's 'sprite' version.) */
function loftSprite(src, w, h, height, opt = {}) {
  const UK = opt.under === undefined ? 0.55 : opt.under; /* (the underside: a mirror of the top at this factor; 0 is flat) */
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const cx2 = cv.getContext('2d'); cx2.drawImage(src, 0, 0);
  const px = cx2.getImageData(0, 0, w, h).data, on = (i, j) => i >= 0 && j >= 0 && i < w && j < h && px[(j * w + i) * 4 + 3] > 127;
  /* distance to the outline (a chamfer pass each way) */
  const d = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) d[j * w + i] = on(i, j) ? 99 : 0;
  const at = (i, j) => i < 0 || j < 0 || i >= w || j >= h ? 0 : d[j * w + i];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (d[j * w + i]) d[j * w + i] = Math.min(d[j * w + i], at(i - 1, j) + 1, at(i, j - 1) + 1, at(i - 1, j - 1) + 1.4, at(i + 1, j - 1) + 1.4);
  for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) if (d[j * w + i]) d[j * w + i] = Math.min(d[j * w + i], at(i + 1, j) + 1, at(i, j + 1) + 1, at(i + 1, j + 1) + 1.4, at(i - 1, j + 1) + 1.4);
  let top = h, bot = -1, l = w, r = -1; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (on(i, j)) { top = Math.min(top, j); bot = Math.max(bot, j); l = Math.min(l, i); r = Math.max(r, i); }
  const S = { w, h, cx: (w - 1) / 2, top, bot, l, r, on };
  const ht = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (on(i, j)) ht[j * w + i] = height(i, j, Math.min(d[j * w + i], 4), S);
  const H2 = (i, j) => { let s = 0, n = 0; for (const [a, b] of [[i - 1, j - 1], [i, j - 1], [i - 1, j], [i, j]]) { if (on(a, b)) { s += ht[b * w + a]; n++; } } return !n ? 0 : opt.sharp ? s / n : s / 4 * (n === 4 ? 1 : 0.85); }; /* (sharp: the edges keep their height, walls stand straight) */
  const pos = [], uv = [], idx = [];
  const V = (i, j, y) => { pos.push(i - w / 2, y, j - h / 2); uv.push(i / w, 1 - j / h); return pos.length / 3 - 1; };
  /* top and bottom surfaces: one quad a pixel, the bottom mirrored and wound the other way */
  for (const sg of [1, -1]) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (!on(i, j)) continue;
    const yk = sg > 0 ? 1 : UK, a = V(i, j, sg * H2(i, j) * yk), b = V(i + 1, j, sg * H2(i + 1, j) * yk), c = V(i + 1, j + 1, sg * H2(i + 1, j + 1) * yk), e = V(i, j + 1, sg * H2(i, j + 1) * yk);
    if (sg > 0) idx.push(a, e, b, b, e, c); else idx.push(a, b, e, b, c, e);
  }
  /* the rim: a strip down each edge between a pixel and an empty one */
  const rim = (i0, j0, i1, j1, ui, uj) => {
    const t0 = H2(i0, j0), t1 = H2(i1, j1), u = ui / w, v = 1 - uj / h;
    const a = V(i0, j0, t0), b = V(i1, j1, t1), c = V(i1, j1, -t1 * UK), e = V(i0, j0, -t0 * UK);
    for (const k of [a, b, c, e]) { uv[k * 2] = u; uv[k * 2 + 1] = v; }
    idx.push(a, e, b, b, e, c);
  };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (!on(i, j)) continue; const u = i + 0.5, v = j + 0.5;
    /* (rimIn: the wall takes its colour from a pixel that far inside the outline, not from the outline itself) */
    const inn = (di, dj) => { let k = opt.rimIn || 0; while (k > 0 && !on(i + di * k, j + dj * k)) k--; return [u + di * k, v + dj * k]; };
    if (!on(i, j - 1)) rim(i + 1, j, i, j, ...inn(0, 1));
    if (!on(i, j + 1)) rim(i, j + 1, i + 1, j + 1, ...inn(0, -1));
    if (!on(i - 1, j)) rim(i, j, i, j + 1, ...inn(1, 0));
    if (!on(i + 1, j)) rim(i + 1, j + 1, i + 1, j, ...inn(-1, 0));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  geo.computeVertexNormals();
  const tex = new THREE.CanvasTexture(cv); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace;
  return { geo, tex, S };
}
/* ---------- 'sprite': the version before: the game's own sprite (SPR.playerSet[1], level flight) lofted: the wings thicken away from their outline,
   the hull (an ellipse round the spine, as buildFeuervogelT draws it, its middle 16 px below the art's top) and the head rise above them */
function spriteKit(sp) {
  const { geo, tex } = loftSprite(sp.c, sp.w, sp.h, (i, j, e, S) => {
    const hy = S.top + 16, hull = 1 - ((i - S.cx) / 4.6) ** 2 - ((j + 0.5 - hy) / 12) ** 2, head = 1 - ((i - S.cx) / 3) ** 2 - ((j + 0.5 - S.top - 5) / 6) ** 2;
    return 0.35 + e * 0.22 + Math.sqrt(Math.max(0, hull)) * 2.6 + Math.sqrt(Math.max(0, head)) * 1.6;
  });
  return { geo, mat: new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0.15, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.12, envMapIntensity: 0.8 }), flames: [[-2.5, -0.2, 13, 1], [3.5, -0.2, 14, 1]] }; /* (the flames where the game draws them) */
}

export const STANDARD = 'jaeger2';
export const FORMS = {
  jaeger2: JAEGER2, /* (models-jaeger.js) */
  blade: { name: 'FEUERVOGEL (PLATES)', make: bladeKit, note: "The standard Feuervogel before Jaeger, built by hand in the sprite's size and colours: a plated violet body with a teal spine, a long head with red eyes, wings that end in blades, the two white guns, a forked tail with the engines between." },
  sprite: { name: 'FEUERVOGEL (PIXEL ART)', make: spriteKit, note: "The Feuervogel before it was rebuilt: the game's own 37 x 38 sprite raised into 3D, its wings thickening away from their outline, the hull and the head rising over the spine. Kept as the step between the 2D game and the new model." },
  feather: { name: 'FEATHER', trial: true, make: featherKit, note: 'The living bird, nearest to the pixel art: slender, a small head on a long neck, two rows of overlapping feathers.' },
  panzer: { name: 'PANZER', trial: true, make: panzerKit, note: 'Stout and armoured, at home among the tanks: bolted plates, short thick wings, two guns a side, two big engines.' },
  jet: { name: 'JET', trial: true, make: jetKit, note: "Half bird, half aeroplane: a pilot's canopy, intakes, clean swept wings, two fins." },
  ember: { name: 'EMBER', trial: true, make: emberKit, note: 'The dark one: near-black plates, crooked wings with claws, and seams that glow green.' },
  falcon: { name: 'FEATHER 1: FALCON', trial: true, make: () => mixKit(MIX.falcon), note: 'Feather, faster: crooked wings swept back like a falcon in a dive, long narrow feathers.' },
  eagle: { name: 'FEATHER 2: EAGLE', trial: true, make: () => mixKit(MIX.eagle), note: 'Feather, stronger: a full body with a crest, broad wings with spread fingers, a tail fan, bigger guns.' },
  phoenix: { name: 'FEATHER 3: PHOENIX', trial: true, make: () => mixKit(MIX.phoenix), note: 'Feather, burning: a crest, tail streamers, wing edges, quills and seams that glow like embers.' },
  swallow: { name: 'JET 1: SWALLOW', trial: true, make: () => mixKit(MIX.swallow), note: 'Jet, purer: a clean delta wing without feathers, slanted fins, small canards.' },
  hawk: { name: 'JET 2: HAWK', trial: true, make: () => mixKit(MIX.hawk), note: "Jet, more bird: a bird's head before the cockpit, blades behind the wing, a forked tail, four guns." },
  shrike: { name: 'JET 3: SHRIKE', trial: true, make: () => mixKit(MIX.shrike), note: 'Jet, bolder: wings swept forward, guns at their tips.' },
  jetbird: { name: 'MIX 1: JET BODY, FEATHER WINGS', trial: true, make: () => mixKit(MIX.jetbird), note: 'The jet with its cockpit, intakes and fins, on wings of two rows of feathers.' },
  birdjet: { name: 'MIX 2: BIRD BODY, JET ENGINES', trial: true, make: () => mixKit(MIX.birdjet), note: 'The feathered bird with intakes, engines and fins, broad blades on crooked wings, canards of feathers.' },
  firehawk: { name: 'MIX 3: FIREHAWK', trial: true, make: () => mixKit(MIX.firehawk), note: "Both at once: a bird's head and tail fan, a cockpit and intakes, feathered crooked wings with glowing edges." },
  ...FIREHAWKS, /* (with a painted skin: models-firehawk.js) */
};
