/* Three.js demo: the Black Fortress (used by main.js), level 6's boss: what the Ravens built after their prototype (models-raven-orb.js), twice its size. Near-black steel, a bat's wing with a blood-red
   edge, steel feathers with crystal between them. A great caught orb in iron claws on its back feeds four engines through conduits; each engine has an orb of its own. The prow is a raven's skull: red
   eyes under a brow, and between the halves of its beak the violet core. 204 x 144 as the game's art, nose along +z; engines, guns, bay, core and lance pods are where the game has them.
   The hull comes in two halves, right and left of the keel, for the game breaks it there.
     fortressKit(): { halves [right, left], torn [right, left] (what the break lays bare), engine (one, at the origin; ENGINES has their places), prop (at z PROP), beak [right, left] (at [side * BEAK[0], BEAK[1],
       BEAK[2]], they turn about y), eyes, doors [right, left] (the bay's), veins [one an engine, then the core's], gear, pod, guns { main, aa } each { base, geo, y }, mats { skin, hit } } */
import * as THREE from 'three';
import { lin, merge, INK, DARK, GUN, STEEL, box, cyl, rod, axle, rim, skin, tube, fin, both, hash } from './models.js';
import { brushes, tex } from './models-leviathan.js';
import { blade, bar, mat } from './models-raven.js';
import { claws, shard } from './models-raven-orb.js';

const { PI, sin, cos, max, min, abs, sqrt } = Math, clamp = (v, a, b) => max(a, min(b, v)), W1 = [1, 1, 1];
const S0 = lin(0x15171c), S1 = lin(0x30353f), S2 = lin(0x4a505d), S3 = lin(0x69717f), S4 = lin(0x98a0ae), BLOOD = lin(0x96221b), BRASS = lin(0x8a6636), RUBBER = lin(0x17181b);
export const GEAR = 15, BEAK = [15, 0, 47], PROP = 17, ORB = [0, 14.4, -2, 7], CORE = [0, 7.4, 54, 5], POD = [92, -2.4, 6];
/* [x, z, height of the axis] in the order of the game's parts */
export const ENGINES = [[-40, 10, 1.6], [40, 10, 1.6], [-76, 14, 0.8], [76, 14, 0.8]], EORB = [0, 4.9, -3, 3];
/* the orbs' colours: [deep, mid, light]; caught (teal), the core's violet, burnt out */
export const TINT = { teal: [lin(0x0c4c4a), lin(0x2fbf9f), lin(0xd4fff0)], violet: [lin(0x2a1a5c), lin(0x8a5cf0), lin(0xf0e4ff)], out: [lin(0x08090c), lin(0x14181f), lin(0x39424e)] };
const WING = [[18, 23], [34, 17.5], [72, 10], [101, 2], [102, -9], [90, -6], [84, -21], [71, -13], [62, -27], [48, -17], [36, -29], [18, -30]], wingY = x => 1.6 - 0.022 * (x - 20);
const HULL = [[-64, 7, 4.4, -2.4], [-60, 11, 5.4, -4], [-50, 16, 6.8, -5.6], [-36, 20.6, 8.2, -6.8], [-12, 24.4, 9, -7.4], [14, 24.6, 9, -7.4], [32, 22.4, 8.8, -7], [46, 19, 8, -6]], TIER = [[-52, 5, 9.4, 5], [-46, 8, 10.8, 5], [-18, 9.4, 11.4, 6], [10, 10.4, 11.4, 6], [26, 9, 10.4, 6], [30.4, 7.6, 9.4, 6]];
const ring = ([z, w, top, low]) => [[w * 0.42, top], [w * 0.8, top - (top - low) * 0.1], [w, top - (top - low) * 0.42], [w * 0.92, low + 2.4], [w * 0.55, low], [-w * 0.55, low], [-w * 0.92, low + 2.4], [-w, top - (top - low) * 0.42], [-w * 0.8, top - (top - low) * 0.1], [-w * 0.42, top]].map(([a, b]) => [a, b, z]);

/* ---------- the skin: the hull from above, one wing (both sides use it), worn plating, what glows */
const AW = 1290, AH = 1220, F = { body: [226, 610, 8], wing: [344, 240, 9], wear: [660, 760, 12], teal: [950, 700], eye: [950, 800], ember: [950, 900] };
let skinArt = null;
function art() {
  if (skinArt) return skinArt;
  const { c, x, gc, g, poly, line, inField, plates, rust, soot } = brushes(AW, AH), P = ['#0a0b0e', '#242830', '#3a3f4a', '#505764', '#6c7482', '#a0a8b6'];
  const splinter = (x0, x1, z0, z1, n, sd) => { x.fillStyle = P[2]; x.fillRect(x0, z0, x1 - x0, z1 - z0); for (let i = 0; i < n; i++) { const a = x0 + hash(i, sd) * (x1 - x0), b = z0 + hash(i, sd + 1) * (z1 - z0), w = 4 + hash(i, sd + 2) * 8, l = 6 + hash(i, sd + 3) * 12; poly([[a - w, b - l * 0.3], [a + w * 0.4, b - l], [a + w, b + l * 0.4], [a - w * 0.3, b + l]], [P[1], P[3], '#33303a'][i % 3]); } };
  const cross = (a, b, s) => { for (const [w, col] of [[0.62, '#dcdee2'], [0.4, '#0d0f12']]) { const q = s * w * 0.62, r = s + (w > 0.5 ? 0.5 : 0); x.fillStyle = col; x.fillRect(a - r, b - q, r * 2, q * 2); x.fillRect(a - q, b - r, q * 2, r * 2); } };
  const weld = Q => { line(Q, 'rgba(8,8,10,0.8)', 0.6); line(Q, 'rgba(150,158,172,0.5)', 0.2); }, claw = (a, b, l, d) => { for (let i = 0; i < 3; i++) line([[a + i * 1.5, b], [a + i * 1.5 + d, b - l]], 'rgba(170,178,192,0.55)', 0.3); };
  inField(...F.body, 440, 1204, 6, 6, () => {
    splinter(-27, 27, -75, 75, 60, 3); plates(-27, 27, -74, 75, 4.5, 7, 1.4);
    poly([[-3, -62], [3, -62], [3, 30], [-3, 30]], P[1]); for (let z = -60; z < 30; z += 4) line([[-3, z], [3, z]], 'rgba(150,158,172,0.4)', 0.24);
    for (const z of [-44, -20, 14, 31]) weld([[-26, z], [26, z]]); soot(0, -2, 17, 17, 0.8); for (let i = 0; i < 16; i++) { const t = i * PI / 8; line([[sin(t) * 10.6, -2 + cos(t) * 10.6], [sin(t) * 14, -2 + cos(t) * 14]], 'rgba(170,178,192,0.45)', 0.3); }
    for (const s of [1, -1]) { soot(s * 22, -30, 13, 13, 0.6); poly([[s * 20, 45], [s * 5, 47], [s * 4, 43], [s * 20, 40]], '#5c1612'); for (let i = 0; i < 9; i++) line([[s * (6 + i * 1.6), 45.4 - i * 0.2], [s * (6.4 + i * 1.8), 39.6]], i % 2 ? 'rgba(200,206,216,0.4)' : P[0], 0.3); claw(s * 16, 8, 8, s); }
    poly([[-27, 75], [27, 75], [27, 47], [-27, 47]], P[1]); for (const s of [1, -1]) { line([[s * 17, 50], [s * 14.6, 58], [s * 9.6, 66], [s * 1.6, 73]], P[5], 0.9); for (let i = 0; i < 26; i++) { const a = s * (3 + hash(i, 31) * 13), b = 50 + hash(i, 32) * 18; line([[a, b], [a * 1.04, b - 2.4]], i % 2 ? 'rgba(190,198,212,0.35)' : 'rgba(0,0,0,0.5)', 0.24); } }
    for (let i = 0; i < 70; i++) rust(hash(i, 1) * 48 - 24, hash(i, 2) * 130 - 62, 2 + hash(i, 3) * 6, 0.4 + hash(i, 4) * 0.8, 0.3);
  });
  inField(...F.wing, 836, 500, 450, 6, () => {
    splinter(12, 105, -33, 26, 60, 21); plates(12, 105, -33, 26, 6, 5.4, 1.4);
    /* the blood-red edge in front, torn into teeth */
    const E = [[12, 25], [34, 17.8], [72, 10.3], [102, 2.2]], T = []; for (let i = 0; i < 30; i++) { const a = 102 - i * 3, z = a > 72 ? 10 - (a - 72) * 0.276 : a > 34 ? 17.5 - (a - 34) * 0.197 : 23 - (a - 18) * 0.344; T.push([a, z - (i & 1 ? 2 : 4.6)]); } poly([...E, ...T], '#741712'); line(T, P[0], 0.4); line(E.map(([a, z]) => [a, z - 0.7]), '#b03a2c', 0.4);
    for (const a of [30, 49, 66, 86]) weld([[a, 16], [a, -26]]); line([[20, -8], [100, -5]], P[0], 0.7); line([[20, -7.4], [100, -4.4]], P[4], 0.22);
    for (const [a, ta, tb] of [[36, 36, -29], [60, 62, -27], [81, 84, -21], [97, 102, -9]]) for (let i = 0; i < 12; i++) { const f = i / 12, X = a + (ta - a) * f, Z = -6 + (tb + 6) * f, w = 6 * (1 - f); for (const s of [1, -1]) line([[X, Z], [X + s * w, Z - 1.8]], i % 2 ? 'rgba(160,168,182,0.3)' : 'rgba(0,0,0,0.55)', 0.26); }
    cross(58, -13, 4.4); soot(40, -12, 8, 12, 0.7); soot(76, -8, 8, 11, 0.7); claw(88, -2, 6, 1.4); for (let i = 0; i < 60; i++) rust(18 + hash(i, 51) * 82, hash(i, 53) * 34 - 20, 1.6 + hash(i, 54) * 5, 0.3 + hash(i, 55) * 0.8, 0.3);
  });
  inField(...F.wear, 408, 312, 456, 604, () => { x.fillStyle = '#d2d5da'; x.fillRect(-17, -13, 34, 26); plates(-17, 17, -13, 13, 3.8, 4.4, 1.2); for (let i = 0; i < 60; i++) { const a = hash(i, 71) * 32 - 16, b = hash(i, 72) * 24 - 11; if (i % 3) rust(a, b, 1 + hash(i, 73) * 2.4, 0.24 + hash(i, 74) * 0.6, 0.35); else line([[a, b], [a + 1.2, b - 0.6]], 'rgba(255,255,255,0.8)', 0.14); } });
  for (const [f, a, b] of [['teal', '#1c7a70', 'rgb(46,190,160)'], ['eye', '#5a100a', 'rgb(210,24,8)'], ['ember', '#4a1408', 'rgb(230,70,10)']]) { const [u, v] = F[f]; x.fillStyle = a; x.fillRect(u - 20, v - 20, 40, 40); g.fillStyle = b; g.fillRect(u - 20, v - 20, 40, 40); }
  return skinArt = { map: tex(c), emissiveMap: tex(gc) };
}
/* parts [geometry, colour, field] as one geometry with its places in the picture */
function dress(parts) {
  const uv = [], on = ([u, v, s = 1], a, b) => uv.push((u + a * s) / AW, 1 - (v - b * s) / AH);
  const geo = merge(parts.map(([g, c, f], n) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position.array; g.computeBoundingBox(); const m = g.boundingBox.getCenter(new THREE.Vector3()), jx = (hash(n, 1) - 0.5) * 18, jz = (hash(n, 2) - 0.5) * 12;
    for (let i = 0; i < p.length; i += 9) { const a = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]], b = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]], nx = abs(a[1] * b[2] - a[2] * b[1]), ny = abs(a[2] * b[0] - a[0] * b[2]), nz = abs(a[0] * b[1] - a[1] * b[0]), up = ny >= max(nx, nz) * 0.8;
      for (let v = i; v < i + 9; v += 3) { const X = p[v], H = p[v + 1], Z = p[v + 2];
        if (f === 'body') on(F.body, clamp(X, -26, 26), clamp(Z, -74, 74)); else if (f === 'wing') on(F.wing, clamp(abs(X), 14, 103), clamp(Z, -30, 24)); else if (f) on(F[f], 0, 0);
        else { const [q, r] = up ? [X - m.x, Z - m.z] : nx > nz ? [Z - m.z, H - m.y] : [X - m.x, H - m.y]; on(F.wear, clamp(q + jx, -15, 15), clamp(r + jz, -10.8, 10.8)); } } }
    return [g, c]; }));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return geo;
}
const field = (L, f) => { L[0][0].deleteAttribute('color'); L[0] = [L[0][0], W1, f]; return L; };
/* the triangles of a geometry on one side of the keel: the cut runs along the plates' edges, ragged */
function halve(g, s) {
  const p = g.attributes.position.array, keep = []; for (let i = 0; i < p.length / 3; i += 3) if ((p[i * 3] + p[i * 3 + 3] + p[i * 3 + 6]) * s > 0 || (s > 0 && p[i * 3] + p[i * 3 + 3] + p[i * 3 + 6] === 0)) keep.push(i, i + 1, i + 2);
  const o = new THREE.BufferGeometry(); for (const k in g.attributes) { const a = g.attributes[k], n = a.itemSize, q = new Float32Array(keep.length * n); keep.forEach((v, i) => { for (let j = 0; j < n; j++) q[i * n + j] = a.array[v * n + j]; }); o.setAttribute(k, new THREE.BufferAttribute(q, n)); } return o;
}
/* a conduit's light along points [x, y, z], and the iron trough it lies in */
const vein = (P, r = 0.6) => [new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.05), 8 * P.length, r, 5), W1];
const trough = (P, w = 1.9) => P.slice(1).flatMap((b, i) => rim(bar([P[i][0], P[i][1] - 0.9, P[i][2]], [b[0], b[1] - 0.9, b[2]], w, 0.9, S0), 0.18));

export function fortressKit() {
  const H = [...field(rim(skin(HULL.map(ring), W1, 0.35), 0.7), 'body'), ...field(rim(skin(TIER.map(ring), W1, 0.35), 0.55), 'body')];
  /* the spine: plates like a dragon's, tallest in the middle; the great orb's socket and claws */
  for (let i = 0; i < 6; i++) { const z = -48 + i * 5.6, y = [9.2, 10.6, 11, 11.2, 11.3, 11.3][i], h = [1.6, 2.4, 3.2, 3.6, 3.2, 2.4][i]; H.push(...rim(skin([-0.7, 0.7].map(q => [[z - 3.6, y + h], [z - 1, y + h * 0.7], [z + 3.4, y], [z - 2, y - 0.3]].map(([a, b]) => [q, b, a])), i % 2 ? S3 : S4, 0.3), 0.24)); }
  const [ox, oy, oz, or] = ORB; H.push(...rim(cyl(or * 1.44, or * 1.56, 2.6, ox, oy - or * 0.55, oz, S1, 1, 1, 28), 0.36), [new THREE.TorusGeometry(or * 1.17, 0.42, 6, 32).rotateX(PI / 2).translate(ox, oy - or * 0.55 + 1.35, oz), W1, 'teal'], ...Array.from({ length: 16 }, (_, i) => { const t = i * PI / 8; return cyl(0.36, 0.42, 0.6, sin(t) * or * 1.37, oy - or * 0.55 + 1.5, oz + cos(t) * or * 1.37, S4, 1, 1, 6); }), ...claws(ox, oy, oz, or, 8, S2));
  /* shoulders: louvred vents, bolted armour, the turrets' barbettes, hackles over the neck */
  H.push(...both(s => [...rim(box(5.6, 1.4, 12, s * 16.6, 9, 10, S2), 0.26), ...[0, 1, 2, 3, 4].map(i => box(4.4, 0.4, 1, s * 16.6, 9.7, 5.6 + i * 2.2, i % 2 ? BRASS : INK)), ...rim(cyl(8.6, 9.4, 3, s * 22, 7.6, -30, S1, 1, 1, 24), 0.32), ...Array.from({ length: 12 }, (_, i) => { const t = i * PI / 6; return cyl(0.4, 0.44, 0.5, s * 22 + sin(t) * 7.8, 9.2, -30 + cos(t) * 7.8, S4, 1, 1, 6); }),
    ...[[14, 34, 17, 23, 9.6], [17.5, 36, 22, 26, 8.6], [20, 38.5, 25.4, 30, 6.4], [20.4, 43, 26, 36, 3.6]].flatMap(([a, z, tx, tz, y], i) => blade([s * (a - 2.4), y + 0.6, z], [s * (a + 2.2), y - 0.5, z - 0.6], [s * tx, y + 0.8, tz], 1.3, [S3, S2, S4, S2][i], 0.26)),
    /* the claws at the wing's roots */
    ...rim(skin([[20, 26, 2.4], [22.4, 31, 1.7], [21.6, 36, 0.2]].map(([a, z, w]) => [[-w, -1.4], [-w, 1.6], [w, 1.6], [w, -1.4]].map(([p, q]) => [s * (a + p), q * w / 2.4 + 0.6, z])), S4, 0.3), 0.26)]));
  /* the bay: a pit with ribs, a frame round it */
  H.push(box(23, 0.3, 14.6, 0, 8.85, 39.6, INK), ...[-8, -4, 0, 4, 8].map(a => box(0.8, 0.5, 14, a, 8.9, 39.6, S2)), ...rim(box(25.4, 1.2, 1.2, 0, 9, 31.7, S2), 0.2), ...rim(box(25.4, 1.2, 1.2, 0, 9, 47.5, S2), 0.2));
  /* the skull: a brow over the eyes, the core's cradle behind the beak */
  H.push(...field(rim(skin([[45.6, 19, 8.4, -6], [49, 17.4, 7.4, -5.6], [51.6, 15.4, 3.4, -5.2]].map(ring), W1, 0.35), 0.5), 'body'), ...rim(cyl(7.2, 7.8, 2.4, 0, 2.6, 54, S1, 1, 1, 24), 0.3), ...claws(CORE[0], CORE[1] - 0.6, CORE[2], CORE[3] * 0.98, 4, S2), ...rim(box(11, 4, 3, 0, 1, 60, S0), 0.2));
  const eyes = merge(both(s => [skin([0, 0.5].map(h => [[5.8, 7.6, 49.4], [15.4, 5.6, 47], [14.8, 4.6, 50.6], [7, 5.6, 52.4]].map(([a, y, z]) => [s * a, y + 0.8 + h, z])), W1, 0.3)]));
  H.push(...both(s => [...rim(skin([0, 0.5].map(h => [[5, 7.8, 48.8], [16.6, 5.4, 45.8], [16, 4, 51.6], [6.2, 5.2, 53.4]].map(([a, y, z]) => [s * a, y + 0.4 + h, z])), DARK, 0.3), 0.22), ...rim(bar([s * 3.6, 8.4, 49.4], [s * 18.4, 6, 45.4], 2.6, 1.9, S3), 0.28), ...blade([s * 14, 7.4, 46.8], [s * 18, 6.2, 45.4], [s * 23.4, 8, 39], 1.2, S4, 0.26)]));

  /* ---------- the tail: booms, a stabiliser with slots, four fins, a gunner's dome */
  H.push(...both(s => [...rim(tube([[-10, 3.8, 3.8], [-26, 3.8, 3.8], [-52, 3.2, 3.2], [-63, 2.6, 2.6]], s * 33, 0.6, (i, k) => k % 3 ? S2 : S1, 14), 0.44), ...[-34, -42, -50, -58].map(z => [new THREE.TorusGeometry(3.6 - (z < -48 ? 0.5 : 0), 0.34, 5, 18).translate(s * 33, 0.6, z), S4]), ...rim(fin(s * 33, [[-71, 1], [-71.4, 10], [-66, 11.4], [-55, 3.6], [-54, 1]], 0.7, S2), 0.32), ...rim(fin(s * 45, [[-71.4, 0], [-71.6, 6.6], [-67.6, 7.4], [-60.6, 2.4], [-60, 0]], 0.6, BLOOD), 0.3), ...[shard([s * 33, 10.6, -66], [s * 33, 11.6, -73], 1, 0.9)]]),
    ...both(s => rim(skin([[0, 0.965], [0.9, 1], [2.1, 0.97]].map(([y, k]) => [[0.1, -58.8], [14, -58.4], [40, -59.6], [46, -64], [46, -71], [4, -71], [2, -69], [5, -66], [1, -63]].map(([a, z]) => [s * (a < 6 ? a : a * k), 0.4 + y, -65 + (z + 65) * k])), (i, k) => i === 1 ? S3 : S2, 0.3), 0.44)), ...both(s => [10, 19, 27, 39.4].flatMap((a, i) => [...rim(box(5, 0.5, 4, s * a, 2.7, -65.4, S1), 0.16), box(4, 0.4, 3, s * a, 2.95, -65.4, INK), ...[0, 1].map(j => box(4, 0.3, 0.5, s * a, 3.1, -66.2 + j * 1.6, (i + j) % 3 ? S4 : BLOOD))])),
    ...rim([new THREE.SphereGeometry(3.4, 14, 9).translate(0, 3.4, -65), lin(0x202a34)], 0.26), ...[0, 1].map(i => [new THREE.TorusGeometry(3.46, 0.26, 5, 20).rotateY(i * PI / 2).translate(0, 3.4, -65), S4]), ...both(s => rod(0.5, 0.5, 4.4, s * 1.3, 3.8, -71.6, GUN, 8)));

  /* ---------- the wings: one great plate a side, a spar, feathers of steel and crystal, flak towers, the hatches of the lances */
  const IN = [[9.4, 11.4, -2], [15, 9.8, -2], [21, 8.6, -1], [25.6, 4.2, 0], [34, 3.2, 1]], OUT = [[9.6, 11.2, 4], [13, 10.2, 13], [20.4, 8.6, 16], [25.6, 4.2, 13], [47, 3, 10], [70, 2.6, 8]], FEED = [[5, 12, 7.4], [8.6, 10.8, 20], [14.6, 9.2, 29], [15.4, 9, 40], [13, 8.6, 46]];
  H.push(...both(s => { const at = (a, z, h = 1.2) => [s * a, wingY(a) + h, z], L = field(rim(skin([[-2.8, 0.965], [-1.3, 1], [0.6, 1], [1.5, 0.975]].map(([h, k]) => WING.map(([a, z]) => { const X = 18 + (a - 18) * k; return [s * X, wingY(X) + h * (1 - (X - 18) * 0.004), z * k]; })), W1, 0.35), 0.7), 'wing');
    const E = [[24, 20], [34, 17], [52, 13.4], [70, 9.8], [84, 6], [99, 1.8]]; E.slice(1).forEach((b, i) => { if (i === 0 || i === 2 || i === 4) L.push(...rim(bar(at(...E[i], 0.2), at(...b, 0.2), 2.6, 1.7, [BLOOD, S2, BLOOD, S2, BLOOD][i], i === 4 ? 0.7 : 1), 0.26)); });
    [[24, -22, -34, 5], [35, -20, -33, 5], [49, -11, -22, 4], [61, -17, -32, 5], [73, -8, -18, 4], [83, -12, -25, 4.4], [96, -3, -13, 3.6]].forEach(([a, z, tz, w]) => { for (const [d, k, q] of [[-1, 0.62, 0], [1, 0.66, 1], [0, 1, 2]]) { const X = a + d * w * 0.8; L.push(...blade(at(X - w * 0.6, z + 1, 1.7 + q * 0.16), at(X + w * 0.6, z + 1, 1.7 + q * 0.16), at(X + 1 + d * 0.8, z + (tz - z) * k, 1.1), 1, [S3, S2, S4][q], 0.26)); if (q === 2) L.push(bar(at(X, z + 0.6, 2), at(X + 0.8, z + (tz - z) * 0.8, 1.5), 0.7, 0.45, S1, 0.5)); } });
    for (const [a, z, tz] of [[30, -24, -36], [43, -17, -28], [55, -16, -30], [67, -14, -27], [78, -14, -27], [90, -5, -17]]) L.push(shard(at(a, z, 1.6), at(a + 1, tz, 1.4), 1.5, 1.2), ...rim(box(3.6, 1.3, 2, s * a, wingY(a) + 1.9, z + 0.4, S1), 0.2)); L.push(shard(at(97, -2, 1.4), at(104, -11.4, 1.6), 1.4, 1.1));
    for (const [a, z] of [[56, -4], [88, 0]]) L.push(...rim(cyl(3.6, 4.7, 7.6 - wingY(a), s * a, 3.8 + wingY(a) / 2, z, S2, 1, 1, 16), 0.28), ...[0, 1, 2, 3, 4, 5].map(i => bar([s * a + sin(i * PI / 3) * 5, wingY(a) + 1.2, z + cos(i * PI / 3) * 5], [s * a + sin(i * PI / 3) * 3.7, 6.6, z + cos(i * PI / 3) * 3.7], 0.7, 0.6, S4)));
    L.push(...rim(box(7.4, 3.4, 13, s * POD[0], wingY(92) - 3, -3, S1), 0.28)); const m = P => P.map(([a, y, z]) => [s * a, y, z]); L.push(...trough(m(IN)), ...trough(m(OUT)), ...trough(m(FEED), 1.6)); return L; }));
  const hull = dress(H), m = (P, s) => P.map(([a, y, z]) => [s * a, y, z]), veins = [merge([vein(m(IN, -1))]), merge([vein(m(IN, 1))]), merge([vein(m(OUT, -1))]), merge([vein(m(OUT, 1))]), merge([vein(m(FEED, 1), 0.46), vein(m(FEED, -1), 0.46)])];

  /* ---------- an engine: a cowl with cooling gills, an orb let into its back, the burner */
  const EN = [...rim(tube([[15.4, 5.4, 5.4], [14.4, 6.7, 6.7], [8, 6.7, 6.7], [7.4, 5.9, 5.9], [-8, 5.6, 5.6], [-13, 4.6, 4.6]], 0, 0, (i, k) => i < 1 ? BLOOD : i < 3 ? (k % 2 ? S3 : S2) : k % 4 ? S2 : S1, 18), 0.44), ...rim(rod(5, 5, 0.6, 0, 0, 14.8, INK, 18), 0.01), ...Array.from({ length: 9 }, (_, i) => { const t = i * 2 * PI / 9; return box(1.2, 1.2, 0.8, sin(t) * 3.4, cos(t) * 3.4, 15.5, S4); }), ...[-3, -1.5, 1.5, 3].map(a => bar([a, 6.2, 7], [a, 5.2, 2.4], 0.9, 0.7, BRASS)), ...[4.6, -8.4].map(z => [new THREE.TorusGeometry(5.8, 0.36, 5, 20).translate(0, 0, z), S4]),
    ...rim(cyl(3.9, 4.4, 1.4, 0, 5, -3, S1, 1, 1, 18), 0.2), ...claws(EORB[0], EORB[1], EORB[2], EORB[3] * 0.92, 4, S3), ...rim(rod(5, 4, 3.4, 0, 0, -16, DARK, 18), 0.34), [new THREE.TorusGeometry(4.1, 0.5, 6, 22).translate(0, 0, -16.1), W1, 'teal'], [new THREE.CircleGeometry(3.9, 18).rotateY(PI).translate(0, 0, -16.05), W1, 'teal']];
  const prop = merge([...rim([new THREE.ConeGeometry(1.9, 4.4, 14).rotateX(PI / 2).translate(0, 0, 1.4), BLOOD], 0.22), ...[0, 1, 2, 3].map(i => { const g = skin([[1.2, 0.8], [5, 1.25], [9, 0.6]].map(([y, w]) => [[-w, y, -0.24], [w, y, 0.24], [w, y, 0.4], [-w, y, 0]]), (a, k) => a === 1 ? DARK : DARK, 0.3); g[0].rotateZ(i * PI / 2); return g; })]);

  /* ---------- the beak: each half a hooked wedge hollowed out round the core */
  const beak = [1, -1].map(s => { const R = [[50.6, 7.2, 16.6, 5.4, -5], [56, 7, 15.4, 5.8, -4.6], [60, 4.4, 13.2, 5.4, -4.2], [65.4, 0.5, 9.4, 4, -3.4], [69.6, 0.2, 5.2, 2, -2.8], [72.4, 0.1, 1.5, -0.6, -2.6]].map(([z, i, o, t, l]) => [[i, t - 1], [i + (o - i) * 0.45, t], [o, (t + l) * 0.5 + 0.6], [i + (o - i) * 0.8, l], [i, l]].map(([a, b]) => [s * a, b, z]));
    return dress([...field(rim(skin(R, W1, 0.35), 0.6), 'body'), ...rim(bar([s * 12, 5.6, 53], [s * 4.4, 4, 65.6], 2, 1.2, S3, 0.5), 0.24), ...[[57.4, 11], [61, 8.4]].map(([z, a]) => box(3, 0.5, 0.8, s * a, 5.5 - (z - 57) * 0.14, z, INK, s * 0.6)), ...[0, 1, 2].map(i => rim([new THREE.ConeGeometry(0.8, 2.8, 5).rotateX(PI).translate(s * (13.4 - i * 2.8), -4, 56 + i * 4.4), S4], 0.14)).flat(), ...rim(cyl(2, 2.2, 1.6, s * 14.6, 5, 51.6, S4, 1, 1, 14), 0.2)]).translate(-s * BEAK[0], -BEAK[1], -BEAK[2]); });
  const doors = [1, -1].map(s => dress([...rim(box(11.2, 0.8, 14.4, s * 5.75, 9.7, 39.6, S2), 0.2), ...[-4.6, 0, 4.6].map(z => box(10.6, 0.5, 0.8, s * 5.75, 10.2, 39.6 + z, S3)), box(0.7, 0.4, 14, s * 0.7, 10.2, 39.6, BLOOD)]));

  /* ---------- the guns: a domed turret with two heavy barrels, a flak dome with two light ones; both along +x */
  const X = L => L.map(([g, c, f]) => [g.rotateY(PI / 2), c, f]);
  const guns = {
    main: { y: 9.4, stub: 3.2, base: dress(rim(cyl(6.6, 7, 0.9, 0, 0, 0, S1, 1, 1, 22), 0.2)), geo: dress(X([...rim(skin([[0.5, 5.4, 6.4], [3, 5.4, 6], [5.4, 3.6, 3.4]].map(([y, w, l]) => [[-w, -l * 0.5], [-w * 0.7, l * 0.7], [w * 0.7, l * 0.7], [w, -l * 0.5], [w * 0.6, -l], [-w * 0.6, -l]].map(([a, z]) => [a, y, z])), (i, k) => k % 2 ? S3 : S2, 0.35), 0.32), ...rim(cyl(1.3, 1.5, 1, 0, 5.8, -1.6, BLOOD, 1, 1, 10), 0.16), ...both(s => [...rim(rod(1.25, 1.05, 8.4, s * 2.2, 4.3, 3.6, GUN, 12), 0.2), ...rim(rod(1.5, 1.5, 2.2, s * 2.2, 4.3, 11.4, DARK, 12), 0.18), [new THREE.CircleGeometry(0.85, 12).translate(s * 2.2, 4.3, 13.62), INK], ...rim(box(2.7, 2.4, 2.2, s * 2.2, 4.2, 4.4, S1), 0.16)])])) },
    aa: { y: 7.7, stub: 1.7, base: dress(rim(cyl(3.5, 3.7, 0.6, 0, 0, 0, S1, 1, 1, 16), 0.16)), geo: dress(X([[new THREE.SphereGeometry(2.8, 16, 7, 0, PI * 2, 0, PI / 2).translate(0, 0.5, 0), lin(0x202a34)], ...[0, 1].map(i => [new THREE.TorusGeometry(2.84, 0.22, 5, 18, PI).rotateY(i * PI / 2).translate(0, 0.5, 0), S4]), ...rim(cyl(3, 3.1, 0.7, 0, 0.5, 0, S2, 1, 1, 16), 0.16), ...both(s => [...rim(rod(0.6, 0.52, 5.4, s * 1.1, 2.2, 1.6, GUN, 9), 0.13), rod(0.78, 0.78, 1.1, s * 1.1, 2.2, 6.6, DARK, 9)])])) },
  };
  /* ---------- a lance: rings round a tube, a lens in front (lit by main.js) */
  const pod = dress([...rim(tube([[8.6, 2.4, 2.4], [7.6, 3.3, 3.3], [-6, 3.3, 3.3], [-9, 2, 2]], 0, 0, (i, k) => k % 2 ? S3 : S2, 14), 0.3), ...[-3.6, 0, 3.6].map(z => [new THREE.TorusGeometry(3.6, 0.5, 6, 20).translate(0, 0, z), S4]), ...rim(fin(0, [[-8, 2], [-9, 5.4], [-4, 3]], 0.5, BLOOD), 0.16)]);
  /* ---------- on its pad: four legs with twin wheels, chocks */
  const leg = (a, z, r) => [...rim(box(2.2, 8, 2.2, a, -8.4, z, S2), 0.26), ...rim(rod(0.7, 0.7, 7, a, -7.4, z - 7, S3, 8), 0.16), ...both(s => [...rim(axle(r, 2.2, a + s * 2.4, -GEAR + r, z, RUBBER, 18), 0.26), axle(r * 0.45, 2.5, a + s * 2.4, -GEAR + r, z, S4, 10)])], gear = dress([...both(s => [...leg(s * 40, 4, 3.2), ...leg(s * 14, -34, 2.6)]), ...leg(0, 34, 2.8)]);
  /* ---------- the break: bulkheads, burning decks, girders that stick out */
  const torn = [1, -1].map(s => { const L = [box(1, 13, 100, s * 2.2, 1, -8, INK)]; for (let i = 0; i < 26; i++) { const z = -60 + i * 4.1, h = 5 + sqrt(max(0, 1 - ((z + 6) / 66) ** 2)) * 8; L.push(box(1.4 + hash(i, s + 5) * 6, 0.9, 1, s * (1 - hash(i, s + 5) * 1.6), -5 + hash(i, s + 6) * 12, z, i % 3 ? S3 : LEADC, (hash(i, 8) - 0.5) * 0.8), box(1.6, h, 0.8, s * 1.4, 1, z, S1)); if (i % 2) L.push([new THREE.BoxGeometry(0.6, 2.6 + hash(i, 9) * 3, 2.8).translate(s * 1.6, -3 + hash(i, 10) * 8, z + 2), W1, 'ember']); } return dress(L); });
  return { halves: [1, -1].map(s => halve(hull, s)), torn, engine: dress(EN), prop, beak, eyes, doors, veins, gear, pod, guns, mats: { skin: mat({ ...art() }), hit: mat({ map: art().map, color: 0xffe6c4, emissiveMap: null, emissive: 0x8a8272 }) } };
}
const LEADC = lin(0x6a2a1c);
