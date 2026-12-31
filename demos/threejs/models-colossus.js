/* Three.js demo: level 2's boss, the Sand Colossus (used by main.js), its front at +z: a crawling fortress with burning eyes behind a plough's blade, in the Feuervogel
   3D style, from the parts of models.js. It keeps the game's outline (96 x 112), its guns' places and the core's (the fight is the game's own).
     colossusKit(front): { hull (deck and sides), sup (what stands on it), belts [right, left], mats { hull, sup, tur, hit (a gun just hit: bright, its paint still seen; plain white, a turret this large blinded the player), belts }, at(k): a gun's height, len }
     front: plough (the standard: a blade), beast (tusks, a jaw of teeth), grille (a furnace's mouth), plain (armour with spare links); in the page ?front=
     colossusGun(k): a gun lying along +x, for a mount: 'core' (the triple turret, the boss's core), 'main', 'aa', 'mortar'
   Every gun can turn all the way round and touches nothing (tests/threejs-demo.mjs turns them): the great turret stands on a high barbette, and its guns sweep over
   the small ones, which stay low.
   Deck, sides and turret roof wear a painted skin (art): one picture with fields for each, and worn plating for everything else, over the parts' own colours. The
   second picture is what glows: the furnace, and cracks in the armour, which main.js lights as the core takes damage (deep red: the enemy's shots are orange). */
import * as THREE from 'three';
import { lin, merge, dressed, belts, INK, DARK, GUN, STEEL, box, cyl, rod, axle, rim, skin, facet, shell, paint, both, hash, stout } from './models.js';
import { brushes, tex } from './models-leviathan.js';

const { PI, sin, cos, max, min, abs, hypot } = Math, clamp = (v, a, b) => max(a, min(b, v)), W1 = [1, 1, 1];
const S1 = lin(0xa18a58), S2 = lin(0xbda671), S3 = lin(0x75613a), S4 = lin(0x43361f), OLIVE = lin(0x4f5737), BONE = lin(0xb9b09a), IRON = lin(0x4a4a4c), RUST = lin(0x63402a), CANVAS = lin(0x6e664a), RED = lin(0x8c2c22);
const DK = 26, TIER = DK + 5, RING = DK + 13, TZ = -6; /* (the deck, the storey on it, the great turret's ring, its place) */
/* It is over half as tall as it is wide, higher than the ship flies (main.js, lowDepth: the ship and the shots are still drawn over it). Its parts were first drawn for a deck at 14.6: T brings a height below the deck up to this one's,
   tall does so with whole parts; raise moves parts up by their height, without stretching them */
const T = DK / 14.6, tall = L => L.map(([g, c, f]) => [g.scale(1, T, 1), c, f]), raise = (L, k) => L.map(([g, c, f]) => { g.computeBoundingBox(); return [g.translate(0, (g.boundingBox.min.y + g.boundingBox.max.y) / 2 * k, 0), c, f]; }), swell = (L, y, k) => L.map(([g, c, f]) => [g.translate(0, -y, 0).scale(1, k, 1).translate(0, y, 0), c, f]);

/* ---------- the skin: the deck and the turret's roof seen from above, a side, worn plating; swatches that glow */
const AW = 1024, AH = 1440, S = 6, FIELD = { deck: [300, 366], tur: [288, 954], side: [366, 1370], wear: [806, 600], hot: [1012, 1428], lamp: [988, 1428] };
let skinArt = null;
function art() {
  if (skinArt) return skinArt;
  const { c, x, gc, g, poly, line, inField, plates, rust, soot } = brushes(AW, AH);
  /* camouflage: large ragged patches; sand blown into the corners */
  const patch = (a, b, r, k, col, sd) => poly(Array.from({ length: 22 }, (_, i) => { const t = i / 22 * 2 * PI, q = r * (0.72 + hash(i, sd) * 0.5); return [a + cos(t) * q, b + sin(t) * q * k]; }), col), DEEP = '#3d3220', GREEN = '#4b5334', PALE = '#bfa973', BASE = '#97814f';
  const drift = (a, b, rx, rz, k) => { x.save(); x.translate(a, b); x.scale(rx, rz); const gr = x.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, `rgba(205,184,134,${k})`); gr.addColorStop(1, 'rgba(205,184,134,0)'); x.fillStyle = gr; x.fillRect(-1, -1, 2, 2); x.restore(); };
  /* a crack: a dark ragged line, branching; what burns under it glows */
  const crack = (a, b, t, l, sd, w = 0.5) => { const P = [[a, b]]; for (let i = 0; i < l; i++) { t += (hash(i, sd) - 0.5) * 1.5; a += cos(t) * 1.9; b += sin(t) * 1.9; P.push([a, b]); if (w > 0.35 && i % 3 === 2) crack(a, b, t + (hash(i, sd + 5) < 0.5 ? 1 : -1), 3 + hash(i, sd + 9) * 3, sd + i + 20, w * 0.6); } line(P, '#15100b', w * 1.9); line(P, '#3a120a', w * 0.7); line(P, 'rgba(255,24,6,0.16)', w * 5, g); line(P, 'rgba(255,40,12,0.95)', w * 1.1, g); };
  const cross = (a, b, r) => { x.globalAlpha = 0.8; x.fillStyle = '#cfc7b0'; x.fillRect(a - r, b - r * 0.42, r * 2, r * 0.84); x.fillRect(a - r * 0.42, b - r, r * 0.84, r * 2); x.fillStyle = '#191510'; x.fillRect(a - r * 1.02, b - r * 0.24, r * 2.04, r * 0.48); x.fillRect(a - r * 0.24, b - r * 1.02, r * 0.48, r * 2.04); x.globalAlpha = 1; };

  /* the deck */
  inField(...FIELD.deck, S, 600, 732, 0, 0, () => {
    x.fillStyle = BASE; x.fillRect(-50, -61, 100, 122);
    for (const [a, b, r, k, col] of [[-30, 44, 19, 0.7, DEEP], [27, 30, 16, 1.1, GREEN], [-34, 8, 14, 1.4, GREEN], [36, -4, 15, 1.3, DEEP], [4, 52, 13, 0.6, PALE], [-28, -28, 16, 0.9, DEEP], [24, -46, 19, 0.7, GREEN], [-8, -54, 14, 0.6, PALE], [33, 54, 10, 0.8, DEEP], [-40, 26, 8, 1.6, PALE], [40, -28, 8, 1.4, PALE]]) patch(a, b, r, k, col, a * 3 + b);
    plates(-50, 50, -61, 61, 6.6, 8.6, 1.3);
    for (let i = 0; i < 40; i++) rust(hash(i, 1) * 74 - 37, hash(i, 2) * 112 - 52, 2 + hash(i, 3) * 6, 0.4 + hash(i, 4) * 1.4, 0.25 + hash(i, 5) * 0.4);
    for (let i = 0; i < 26; i++) drift(hash(i, 6) * 76 - 38, hash(i, 7) * 112 - 56, 4 + hash(i, 8) * 9, 2 + hash(i, 9) * 4, 0.4);
    /* round the barbette and the small guns: a dark ring with tick marks, grime; exhaust at the back */
    for (const [a, b, r] of [[0, TZ, 27], [-30, 36, 11], [30, 36, 11], [-26, -40, 8.6], [26, -40, 8.6], [0, -44, 9.4]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fillStyle = 'rgba(24,19,12,0.62)'; x.fill(); x.strokeStyle = '#b5a06c'; x.lineWidth = 0.35; x.stroke(); for (let i = 0; i < r * 2; i++) { const t = i * PI / r; line([[a + sin(t) * (r - 1.3), b + cos(t) * (r - 1.3)], [a + sin(t) * (r - 0.5), b + cos(t) * (r - 0.5)]], 'rgba(200,186,146,0.65)', 0.28); } }
    soot(-14, -50, 14, 12, 0.75); soot(14, -50, 14, 12, 0.75); soot(-30, 50, 9, 9, 0.4); soot(30, 50, 9, 9, 0.4);
    cross(-31, 16, 4.4); cross(31, 16, 4.4);
    for (const s of [1, -1]) { for (let i = 0; i < 5; i++) poly([[s * 31.6, -20 + i * 5], [s * 36, -17.5 + i * 5], [s * 36, -15 + i * 5], [s * 31.6, -17.5 + i * 5]], '#191510'); }
    crack(-22, 24, 2.4, 9, 3); crack(24, 6, 0.4, 7, 14); crack(-29, -8, 3.6, 7, 31); crack(17, 40, 0.9, 7, 47); crack(20, -32, 5.4, 6, 58); crack(-12, 44, 1.4, 6, 71);
  });
  /* the great turret's roof (12 pixels a unit): the camouflage, plates, and on each cheek an Eye of Horus in worn white, painted by its crew */
  inField(...FIELD.tur, 12, 576, 432, 0, 738, () => {
    x.fillStyle = BASE; x.fillRect(-24, -18, 48, 36); for (const [a, b, r, k, col] of [[-15, -10, 9, 0.8, DEEP], [14, -12, 8, 0.8, GREEN], [2, 13, 10, 0.5, DEEP], [20, 8, 7, 0.9, DEEP], [-20, 9, 7, 0.8, GREEN], [0, -4, 6, 1.2, PALE]]) patch(a, b, r, k, col, a * 5 + b + 90);
    for (const [a, b] of [[[-24, 5.4], [24, 5.4]], [[-24, -9], [24, -9]], [[-6.4, -18], [-6.4, 18]], [[6.4, -18], [6.4, 18]]]) { line([a, b], 'rgba(20,14,8,0.8)', 0.26); line([[a[0] + 0.2, a[1] - 0.2], [b[0] + 0.2, b[1] - 0.2]], 'rgba(230,212,166,0.35)', 0.13); } for (let a = -23; a < 24; a += 1.2) for (const b of [4.9, -9.6]) { x.fillStyle = 'rgba(20,14,8,0.6)'; x.fillRect(a, b, 0.24, 0.24); }
    for (const s of [1, -1]) { const E = (P, w) => { line(P.map(([a, b]) => [s * a, b + 0.12]), 'rgba(16,12,8,0.75)', w + 0.55); line(P.map(([a, b]) => [s * a, b]), '#d6ccb2', w); }, C = Array.from({ length: 13 }, (_, i) => i / 12);
      E(C.map(t => [8.4 + t * 9.6, 0.4 + sin(t * PI) * 2.6]), 0.75); E(C.map(t => [8.4 + t * 9.6, 0.4 - sin(t * PI) * 1.7]), 0.6); E(C.map(t => [8 + t * 10.6, 3 + sin(t * PI * 0.9) * 2.1]), 0.85); E([[12.4, -1.3], [12, -4], [11.4, -5.6]], 0.7); E([[14.6, -1], [16, -3.6], [18, -4.8], [19.2, -4], [18.8, -3], [18, -3.3]], 0.6);
      x.fillStyle = '#17110b'; x.beginPath(); x.arc(s * 13.1, 0.7, 1.75, 0, 7); x.fill(); x.fillStyle = '#8c2a1c'; x.beginPath(); x.arc(s * 13.1, 0.7, 1.05, 0, 7); x.fill(); g.fillStyle = 'rgba(255,34,10,0.8)'; g.beginPath(); g.arc(s * 13.1, 0.7, 1, 0, 7); g.fill(); }
    for (let i = 0; i < 22; i++) rust(hash(i, 11) * 42 - 21, hash(i, 12) * 32 - 14, 1.5 + hash(i, 13) * 3, 0.3 + hash(i, 14) * 0.7, 0.45); soot(0, 15, 14, 5, 0.6); for (let i = 0; i < 8; i++) drift(hash(i, 15) * 40 - 20, hash(i, 16) * 30 - 15, 4, 2, 0.35);
    crack(-3, -14, 1.9, 7, 83, 0.36); crack(9, 12, 5.6, 7, 92, 0.36); crack(-12, 11, 3.9, 6, 103, 0.36); crack(3, 2, 4.4, 5, 117, 0.3);
  });
  /* a side: z along, y up from -2 to 20 */
  inField(...FIELD.side, S, 732, 156, 0, 1284, () => { x.fillStyle = '#7d6a40'; x.fillRect(-61, -12, 122, 27); for (const [a, r, col] of [[-48, 9, DEEP], [-20, 11, GREEN], [8, 8, PALE], [30, 10, DEEP], [52, 8, GREEN]]) patch(a, 2, r, 1, col, a + 200); plates(-61, 61, -12, 15, 9, 5, 1.2); for (let i = 0; i < 50; i++) rust(hash(i, 41) * 118 - 59, hash(i, 42) * 16 - 2, 2 + hash(i, 43) * 5, 0.4 + hash(i, 44) * 1.2, 0.55); for (let i = 0; i < 14; i++) drift(i * 9 - 58, -9, 7, 4, 0.7); });
  /* worn plating for the rest, in greys: it only shades the parts' own colours */
  inField(...FIELD.wear, S, 408, 1194, 604, 0, () => { x.fillStyle = '#d9d8d4'; x.fillRect(-34, -100, 68, 200); plates(-34, 34, -100, 100, 4.6, 6.4, 1.2); for (let i = 0; i < 150; i++) { const a = hash(i, 21) * 64 - 32, b = hash(i, 22) * 194 - 96; if (i % 3) rust(a, b, 1.5 + hash(i, 23) * 5, 0.3 + hash(i, 24) * 0.9, 0.45); else line([[a, b], [a + hash(i, 25) * 2.4 - 1.2, b - hash(i, 26) * 1.6]], 'rgba(255,255,255,0.8)', 0.15); } for (let i = 0; i < 24; i++) soot(hash(i, 31) * 64 - 32, hash(i, 32) * 194 - 97, 3 + hash(i, 33) * 5, 3 + hash(i, 34) * 6, 0.24); });
  for (const [f, a, b] of [['hot', '#7a160c', 'rgb(255,30,8)'], ['lamp', '#c9b88a', 'rgb(255,226,160)']]) { const [u, v] = FIELD[f]; x.fillStyle = a; x.fillRect(u - 12, v - 12, 24, 24); g.fillStyle = b; g.fillRect(u - 12, v - 12, 24, 24); }
  return skinArt = { map: tex(c), emissiveMap: tex(gc) };
}
const skinMat = (k, o) => paint({ ...art(), emissive: 0xffffff, emissiveIntensity: k, ...o, roughness: 0.78, metalness: 0.12 });
/* parts [geometry, colour, field] as one geometry with its places in the picture (field: 'hull', 'tur', 'hot' or 'lamp'; none: the worn plating) */
function dress(parts) {
  const uv = [], put = ([u, v]) => uv.push(u / AW, 1 - v / AH), on = ([u, v], k, a, b) => put([u + a * k, v - b * k]);
  parts = parts.map(([g, c, f], n) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position.array; g.computeBoundingBox(); const m = g.boundingBox.getCenter(new THREE.Vector3()), jx = (hash(n, 1) - 0.5) * 16, jz = (hash(n, 2) - 0.5) * 60;
    for (let i = 0; i < p.length; i += 9) { const a = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]], b = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]], nx = abs(a[1] * b[2] - a[2] * b[1]), ny = abs(a[2] * b[0] - a[0] * b[2]), nz = abs(a[0] * b[1] - a[1] * b[0]), up = ny >= max(nx, nz);
      for (let v = i; v < i + 9; v += 3) { const X = p[v], Y = p[v + 1], Z = p[v + 2];
        if (f === 'hull') { if (up) on(FIELD.deck, S, clamp(X, -49, 49), clamp(Z, -60, 60)); else on(FIELD.side, S, clamp(nx > nz ? Z : X, -60, 60), clamp(Y / T - 2, -10, 13)); }
        else if (f === 'tur') on(FIELD.tur, 12, clamp(X, -23.6, 23.6), clamp(Z + 2, -17.6, 17.6));
        else if (f) put(FIELD[f]);
        else { const [q, r] = up ? [X - m.x, Z - m.z] : nx > nz ? [Y - m.y, Z - m.z] : [X - m.x, Y - m.y]; on(FIELD.wear, S, clamp(q + jx, -32, 32), clamp(r + jz, -98, 98)); } } }
    return [g, c]; });
  const geo = dressed(parts, uv); return geo;
}
const field = (L, f) => { L[0][0].deleteAttribute('color'); L[0] = [L[0][0], W1, f]; return L; };
const move = (L, x, y, z, ry = 0) => L.map(([g, c, f]) => [g.rotateY(ry).translate(x, y, z), c, f]);
const hot = (w, h, l, x, y, z, f = 'hot') => [new THREE.BoxGeometry(w, h, l).translate(x, y, z), W1, f];
/* a horn or a tooth: a tapering spike through points [x, y, z, r] */
const horn = (P, c, n = 7) => skin(P.map(([x, y, z, r], i) => { const a = P[max(0, i - 1)], b = P[min(P.length - 1, i + 1)], d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = new THREE.Vector3(0, 1, 0).cross(d); if (u.length() < 0.1) u.set(1, 0, 0); u.normalize(); const w = d.clone().cross(u); return Array.from({ length: n }, (_, k) => { const t = k / n * 2 * PI; return [x + (u.x * cos(t) + w.x * sin(t)) * r, y + (u.y * cos(t) + w.y * sin(t)) * r, z + (u.z * cos(t) + w.z * sin(t)) * r]; }); }), c, 0.8);

/* ---------- the tracks: links with a deep cleat, the texture run along them by main.js */
function linkTex() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d'), R = (k, a, b, w, h) => { x.fillStyle = k; x.fillRect(a, b, w, h); };
  R('#0d0c0c', 0, 0, 64, 64); R('#3b3834', 0, 6, 64, 50); R('#5d564b', 0, 6, 64, 5); R('#26231f', 0, 50, 64, 6); R('#16130f', 19, 6, 4, 50); R('#16130f', 41, 6, 4, 50);
  for (const a of [2, 25, 47]) { R('#2a2723', a, 22, 15, 14); R('#7b7263', a, 19, 15, 4); } for (let i = 0; i < 60; i++) R(i % 3 ? 'rgba(150,124,78,0.35)' : 'rgba(96,54,30,0.5)', hash(i, 1) * 62, 6 + hash(i, 2) * 48, 1 + hash(i, 3) * 5, 1 + hash(i, 4) * 2);
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const PITCH = 5.4;

/* ---------- the fortress */
export function colossusKit(front = 'plough') {
  /* the hull between and over the tracks: a deck out over their inner halves, a glacis falling to the jaw */
  const sec = ([z, w, y, t = 2]) => [[w - 2.4, y], [w, y - 1.2], [w, y - t], [min(w, 29.8), y - t - 0.2], [min(w, 29.8) - 1, 3]].flatMap((p, i, L) => [p]).concat([[min(w, 29.8) - 1, 3], [min(w, 29.8), y - t - 0.2], [w, y - t], [w, y - 1.2], [w - 2.4, y]].map(([a, b]) => [-a, b])).map(([a, b]) => [a, b, z]);
  const hull = field(rim(skin([[-55.6, 25, 10 * T], [-52, 29.6, DK - 0.6], [-49, 29.8, DK], [-48.4, 38, DK], [46.4, 38, DK], [47, 29.8, DK], [50, 28.6, DK - 1.6 * T], [55.4, 25, 8.6 * T]].map(sec), W1, 0.4), 0.7), 'hull');
  const sup = [], add = (...L) => sup.push(...L);
  /* the storey on the deck: sloped plates round the foot of the barbette, vision slits lit from inside, rungs, hatches */
  { const P = [[15, 25.4], [26, 14], [26, -17], [18, -26]], plan = [...P, ...P.slice().reverse().map(([x, z]) => [-x, z])]; add(...rim(shell(plan, DK - 0.4, [[0, 1], [3.6, 0.985], [TIER - DK + 0.4, 0.94]], (i, k) => i > 1 ? S2 : i === 1 ? S3 : k % 3 === 1 ? OLIVE : S1), 0.45));
    add(...both(s => [...[-11, -3, 5].map(z => hot(0.5, 0.8, 3.4, s * 25.9, DK + 2.2, z, 'lamp')), ...[-14, -7, 1, 9].flatMap(z => rim(box(1, 4.2, 1, s * 26.1, DK + 1.8, z, S4), 0.2)), ...[0, 1, 2, 3].map(i => box(0.5, 0.4, 3, s * 26.4, DK + 0.7 + i * 1.1, 11.4, DARK)), hot(5, 0.8, 0.5, s * 6.6, DK + 2.4, 25.3, 'lamp')])); }
  /* the barbette: a high drum of plates, buttressed, with ladders and lit slits */
  const ring = (r, y, n = 20) => Array.from({ length: n }, (_, i) => { const a = (i + 0.5) / n * 2 * PI; return [sin(a) * r, y, TZ + cos(a) * r]; });
  add(...rim(skin([ring(23.4, TIER - 0.3), ring(22.6, TIER + 1.4), ring(20.2, TIER + 2.2), ring(19.6, RING - 1.2), ring(20.6, RING - 0.3)], (i, k) => i === 0 ? (k % 5 === 1 ? OLIVE : S3) : i === 1 ? S2 : i === 3 ? S4 : k % 5 === 2 ? RUST : k % 2 ? S1 : S3, 0.3), 0.35));
  for (let i = 0; i < 10; i++) add(...move([...rim(skin([[19.4, 6.6], [22.9, 1.8]].map(([z, h]) => [[-1, 0], [-1, h], [1, h], [1, 0]].map(([a, b]) => [a, TIER + b, z])), i % 3 ? S1 : OLIVE, 0.3), 0.22), hot(2.6, 0.9, 0.4, 5.6, TIER + 4.8, 19)], 0, 0, TZ, i * PI / 5 + 0.05));

  /* its face: a brow over two burning slits (what stands before it: see front, below) */
  add(...swell([...rim(skin([[27, 13.4, 3.4], [33, 13.6, 5.2], [42, 13, 5], [46.6, 11.4, 1.4]].map(([z, w, h]) => [[w, 0], [w, h * 0.55], [w * 0.62, h], [-w * 0.62, h], [-w, h * 0.55], [-w, 0]].map(([a, b]) => [a, DK - 0.3 + b, z])), (i, k) => k === 2 ? (i === 2 ? S3 : S2) : k === 1 || k === 3 ? (i === 1 ? OLIVE : S1) : S3, 0.3), 0.35),
    ...both(s => [...rim([new THREE.BoxGeometry(9.4, 1.5, 3).rotateZ(-s * 0.12).rotateY(-s * 0.18).translate(s * 7.6, DK + 4.2, 45), S4], 0.3), [new THREE.BoxGeometry(7, 1.2, 1.2).rotateZ(-s * 0.12).rotateY(-s * 0.18).translate(s * 7.4, DK + 2.9, 46.5), W1, 'hot'],
    rod(2.1, 2.1, 1.6, s * 20.6, DK - 0.2, 47.4, DARK, 12), rod(1.6, 1.6, 0.3, s * 20.6, DK - 0.2, 48.9, W1, 12).concat('lamp'),
    ...rim(box(3.4, 2.2, 6, s * 17.6, DK + 0.8, 40, S3), 0.25)])], DK, 1.5));
  /* its front, by `front`: plough (a blade, the standard), beast (tusks, a jaw of teeth), grille (a furnace's mouth behind bars), plain (armour with spare links) */
  const slope = L => L.map(([g, c, f]) => [g.rotateX(0.68).translate(0, 10.9, 52.9), c, f]), addT = (...L) => add(...tall(L));
  if (front !== 'plain') { const P = [[26, 2, 5.6], [36, 2.4, 6.4], [45, 2.2, 5.2], [51, 1.9, 0.6], [57, 1.3, -5.4]].slice(0, front === 'beast' ? 5 : 3); if (front !== 'beast') P.push([48.6, 1.4, 2.4]);
    add(...rim(skin(P.map(([z, w, h]) => [[w, h - 2], [w * 0.5, h], [-w * 0.5, h], [-w, h - 2], [-w * 0.8, h - 4.4], [w * 0.8, h - 4.4]].map(([a, b]) => [a, DK - 0.3 + b, z])), (i, k) => k === 1 ? (front === 'beast' ? BONE : IRON) : k === 0 || k === 2 ? S3 : S4, 0.3), 0.3)); }
  if (front === 'beast') {
    addT(...both(s => [...rim(horn([[27, 12, 45, 2.9], [29.6, 11.6, 50.4, 2.6], [28.2, 10, 55.4, 2], [23.6, 9, 58.6, 1.3], [18.4, 9.2, 59.4, 0.25]].map(([x, y, z, r]) => [s * x, y, z, r]), i => i === 0 ? S4 : i === 1 ? IRON : BONE),0.3)]));
    addT(...rim(skin([[-23, 0.4], [-20, 1], [0, 1.2], [20, 1], [23, 0.4]].map(([x, k]) => [[8.4, 54.6], [8.2, 57 + k * 0.4], [3.4, 58 + k * 0.4], [2, 55]].map(([y, z]) => [x, y, z])), (i, k) => k === 0 ? IRON : S4, 0.3), 0.3), ...[-20, -15, -10, -5, 5, 10, 15, 20, 0].map(x => horn([[x, 7.4, 57, 1.7], [x, 5.4, 59, 1.2], [x, 3, 60.2, 0.2]], (i) => i ? BONE : STEEL, 5)));
  } else if (front === 'grille') {
    addT(...slope([hot(36, 0.4, 5.4, 0, 0.3, 0), ...[-1, 1].flatMap(s => [...rim(box(40, 1.7, 1.3, 0, 0.6, s * 3.3, S4), 0.3), ...rim(box(2, 1.9, 7.6, s * 19.2, 0.6, 0, S3), 0.3)]), ...Array.from({ length: 12 }, (_, i) => box(1.25, 1.1, 6, (i - 5.5) * 3.05, 0.9, 0, i % 4 === 1 ? RUST : IRON))]),
      ...rim(box(47, 3.4, 2.2, 0, 5.4, 56, S4), 0.3), ...Array.from({ length: 11 }, (_, i) => cyl(0.55, 0.55, 0.5, (i - 5) * 4.2, 7.2, 56.2, STEEL, 1, 1, 7)));
  } else if (front === 'plough') { /* a blunt wedge, its edge worn bright, braced to the hull */
    const C = [-30, -20, -8, 0, 8, 20, 30], out = x => 60.6 - abs(x) * 0.13;
    addT(...rim(skin(C.map(x => [[x, 11.4, out(x) - 2.6], [x, 10.6, out(x) - 1.2], [x, 5, out(x) - 1.4], [x, 1.2, out(x) + 1.2], [x, 1, out(x) - 0.6], [x, 5, out(x) - 3]]), (i, k) => k === 2 ? STEEL : k === 0 ? S2 : k === 1 ? (i % 2 ? S1 : S3) : S4, 0.3), 0.4),
      ...[-25, -14, -4.6, 4.6, 14, 25].flatMap(x => rim(box(1.2, 9, 1.4, x, 6.4, out(x) - 0.9, IRON), 0.2)), ...both(s => [...rim(box(2.6, 2.6, 5, s * 12, 7, 54.4, S4), 0.25), ...rim(box(2.6, 2.6, 4, s * 22, 7, 53.6, S4), 0.25)]));
  } else {
    addT(...slope([-15.4, -11, -6.6, -2.2, 2.2, 6.6, 11, 15.4].flatMap((x, i) => [...rim(box(3.7, 1, 4.8, x, 0.6, i === 5 ? 0.5 : 0, i === 2 ? RUST : IRON), 0.2), box(3.7, 0.5, 0.8, x, 1.3, i === 5 ? 0.5 : 0, STEEL)])), ...slope(rim(box(36, 0.9, 0.9, 0, 1, -3.2, S4), 0.2)),
      ...rim(box(46, 4, 2, 0, 5.6, 56, S3), 0.3), ...both(s => [...rim(box(2.2, 3.2, 2.4, s * 14, 5.4, 57.4, IRON), 0.25), ...rim(axle(1.3, 3.4, s * 14, 5.6, 58.4, RED, 10), 0.2)]));
  }

  /* the furnace behind: louvres with the fire under them, two great fans, exhausts, spare links and drums */
  add(...both(s => [hot(9, 0.3, 13, s * 13.4, DK + 0.2, -46.4), ...[0, 1, 2, 3, 4, 5, 6].map(i => box(9.6, 0.9, 1.1, s * 13.4, DK + 0.9, -52 + i * 1.95, i % 3 ? S4 : IRON, 0, 0.5)), ...rim(box(0.9, 1.7, 14.4, s * 18.6, DK + 0.6, -46.4, S1), 0.2), ...rim(box(0.9, 1.7, 14.4, s * 8.9, DK + 0.6, -46.4, S1), 0.2),
    ...move([...rim(cyl(5, 5.3, 1.8, 0, 0.7, 0, S3, 1, 1, 16), 0.25), cyl(4.3, 4.3, 0.12, 0, 1.65, 0, INK, 1, 1, 16), [new THREE.CircleGeometry(2.6, 12).rotateX(-PI / 2).translate(0, 1.76, 0), W1, 'hot'], ...[0, 1, 2, 3, 4, 5].map(i => [new THREE.BoxGeometry(1.5, 0.2, 3.9).rotateZ(0.4).translate(0, 1.95, 2.2).rotateY(i * PI / 3), IRON]), cyl(1, 1.1, 0.7, 0, 2.1, 0, S1, 1, 1, 10)], s * 16.6, DK, -33.4),
    ...[21.4, 26].flatMap(x => [...rim([new THREE.CylinderGeometry(1.7, 1.5, 5, 10).rotateX(-0.9).translate(s * x, DK + 0.6, -52.6), IRON], 0.22), [new THREE.CircleGeometry(1.2, 10).rotateX(-0.9 - PI / 2).rotateX(PI * 0).translate(s * x, DK + 2.2, -54.7), DARK]]),
    ...[0, 1, 2].flatMap(i => rim(axle(1.7, 4.2, s * 34.4, DK + 1.6, -30 + i * 4, i === 1 ? RED : OLIVE, 10), 0.2)), box(5, 0.4, 0.5, s * 34.4, DK + 2.6, -26, DARK),
    ...rim(box(4.6, 2.6, 7.4, s * 34.4, DK + 1.2, 3.4, S3), 0.25), box(4.8, 0.3, 0.6, s * 34.4, DK + 2.6, 1.4, S4), box(4.8, 0.3, 0.6, s * 34.4, DK + 2.6, 5.4, S4), ...rim([new THREE.CylinderGeometry(1.6, 1.6, 8, 9).rotateX(PI / 2).translate(s * 34.6, DK + 1.5, -9), CANVAS], 0.22), ...[-11.4, -6.6].map(z => axle(1.72, 0.5, s * 34.6, DK + 1.5, z, S4, 9).map((q, i) => i ? q : new THREE.CylinderGeometry(1.75, 1.75, 0.5, 9).rotateX(PI / 2).translate(s * 34.6, DK + 1.5, z))),
    ...[20, 22.4, 24.8].map(z => box(4, 0.7, 1.9, s * 34.4, DK + 0.3, z, IRON))]));
  add(...both(s => [cyl(0.18, 0.3, 12, s * 24, DK + 6, -54, DARK, 1, 1, 5), ...rim(skin([[0, 2.2], [3, 1.9], [6.4, 0.3]].map(([q, h], i) => [[-0.12, 0], [-0.12, h], [0.12, h], [0.12, 0]].map(([a, b]) => [s * 24 + a + sin(i) * 0.6, DK + 9.4 + b, -54.4 - q])), RED, 0.4), 0.14)]));

  /* the small guns' stands: drums at the front, tubs for the flak, a pit of plates for the mortar */
  for (const s of [1, -1]) add(...rim(cyl(8.2, 10, 6.6, s * 30, DK + 3, 36, S3, 1, 1, 14), 0.35), ...[0, 1, 2, 3, 4, 5].flatMap(i => rim(box(1.1, 5.4, 1.4, s * 30 + sin(i * PI / 3 + 0.5) * 9.3, DK + 2.4, 36 + cos(i * PI / 3 + 0.5) * 9.3, i % 2 ? S1 : S4), 0.2)), ...rim(cyl(6.6, 7.2, 1.2, s * 26, DK + 0.4, -40, S3, 1, 1, 12), 0.25));
  add(...rim(cyl(7.6, 8.2, 0.9, 0, DK + 0.3, -44, S3, 1, 1, 12), 0.25));

  /* over the tracks: brackets out to the skirts, the skirts' plates (one gone, one bent), wheels below them */
  add(...both(s => [...[-47, -28.6, -10.2, 8.2, 26.6, 45].flatMap(z => rim(box(10.6, 1.4, 2.2, s * 42.7, 13.5 * T, z, S3), 0.22)),
    ...[-37.8, -19.4, -1, 17.4, 35.8].flatMap((z, i) => s > 0 && i === 3 ? [] : [...rim([new THREE.BoxGeometry(0.9, 6.4 * T, 17.2).rotateZ(s < 0 && i === 1 ? -0.16 : 0).translate(s * 47.6, 10.4 * T, z), i % 2 ? S1 : i === 2 ? OLIVE : S3], 0.25), box(1.3, 0.8, 15, s * 47.6, 13.7 * T, z, S2)]),
    ...[-29, -14.5, 0, 14.5, 29].flatMap(z => [axle(6.8, 1, s * 47.4, 7.5, z, S4, 18), axle(5, 1.5, s * 47.4, 7.5, z, S1, 14), axle(1.9, 2, s * 47.4, 7.5, z, S4, 8), ...[0, 1, 2, 3, 4, 5].map(i => axle(0.6, 1.8, s * 47.4, 7.5 + sin(i * PI / 3) * 3.4, z + cos(i * PI / 3) * 3.4, DARK, 6))]), ...[-44.6, 44.6].flatMap(z => [axle(8.4, 1, s * 47.4, 11.2, z, IRON, 14), axle(5.6, 1.4, s * 47.4, 11.2, z, S4, 12), axle(2.6, 1.9, s * 47.4, 11.2, z, S3, 8)])]));

  const g = belts({ W: 48, xi: 30.4, half: 56, r: 11, pitch: PITCH }), p = g.attributes.position, half = p.count / 2, side = k => { const q = new THREE.BufferGeometry(); for (const a of ['position', 'normal', 'uv']) { const A = g.attributes[a]; q.setAttribute(a, new THREE.Float32BufferAttribute(A.array.slice(k * half * A.itemSize, (k + 1) * half * A.itemSize), A.itemSize)); } return q; };
  const beltMat = () => new THREE.MeshStandardMaterial({ map: linkTex(), roughness: 0.85, metalness: 0.25, envMapIntensity: 0.35 });
  return { hull: dress(hull), sup: dress(sup), belts: [side(0), side(1)], pitch: PITCH, mats: { hull: skinMat(0.2), sup: skinMat(0.8), tur: skinMat(0.35), hit: skinMat(1, { color: 0xffe6c4, emissiveMap: null, emissive: 0x8a7a64 }), belts: [beltMat(), beltMat()] }, at: k => k === 'core' ? RING : DK + (k === 'main' ? 6.4 : k === 'aa' ? 1 : 0.7), len: 112 };
}

/* ---------- its guns, built along +z, handed over lying along +x: { geo, tips [[along, up, across]], stub: how big what is left of it is } */
export function colossusGun(kind) {
  let L, tips;
  if (kind === 'core') { /* the great turret: a wedge of armour, three heavy guns in one mantlet, a bustle with the crew's gear, the range finder's ears */
    const P = [[8.6, 15.4], [16.8, 9.6], [20.6, 1], [19.6, -10], [12.6, -18.6]], plan = [...P, ...P.slice().reverse().map(([x, z]) => [-x, z])], X = [-6, 0, 6], Y = 8.4, UP = 0.48;
    L = [...field(rim(shell(plan, 0.6, [[0, 0.93], [3.9, 1], [9.6, 0.94], [14, 0.72]], W1, 2.6), 0.6), 'tur'), cyl(18.6, 19.4, 1, 0, 0.2, 0, DARK, 1, 1, 24),
      ...rim(skin([[12, 10.2, 8.6], [15.6, 9.6, 7.8], [18, 8.6, 6]].map(([z, w, h]) => [[w, Y - h / 2], [w, Y + h / 2 - 0.8], [w - 1, Y + h / 2], [1 - w, Y + h / 2], [-w, Y + h / 2 - 0.8], [-w, Y - h / 2]].map(([a, b]) => [a, b, z])), (i, k) => k === 2 ? S3 : S4, 0.3), 0.3),
      ...X.flatMap(x => [...rim(rod(2.9, 2.6, 4.6, x, Y, 16.4, CANVAS, 12), 0.25), ...stout(x, Y, 19, 21.8, 2), ...rim(rod(2.45, 2.45, 1.4, x, Y, 29, IRON, 12), 0.2)]),
      ...raise([...rim(box(17, 6.2, 3.6, 0, 4.4, -18.4, S3), 0.3), ...[-5.6, 0, 5.6].flatMap((x, i) => rim(axle(1.5, 4.8, x, 7.4, -18.4, i === 1 ? OLIVE : CANVAS, 9), 0.2)), ...both(s => [...rim(skin([[17.4, 2.2], [21.4, 1.7], [23, 1.1]].map(([x, r]) => [[-r, -r], [-r, r], [r, r], [r, -r]].map(([a, b]) => [s * x, 5.4 + b * 0.8, -7 + a])), i => i ? S3 : S1, 0.3), 0.25), rod(0.9, 0.9, 0.3, s * 21.6, 5.4, -5.4, W1, 10).concat('hot'),
        ...[0, 1, 2].map(i => rod(0.7, 0.7, 2, s * (17.6 - i * 1.6), 7, 7.4 + i * 1.3, GUN, 7)), ...[-3.6, 0].map(z => box(0.7, 2.4, 2.8, s * 20.2, 4.6, z + 0.6, IRON))]),
      ...rim(cyl(3, 3.4, 1.4, -8.6, 10, -6, S1, 1, 1, 14), 0.25), cyl(2.1, 2.3, 0.4, -8.6, 10.9, -6, S3, 1, 1, 12), ...[0, 1, 2, 3, 4, 5].map(i => hot(0.9, 0.5, 0.4, -8.6 + sin(i * PI / 3) * 3.2, 10.2, -6 + cos(i * PI / 3) * 3.2)), ...rim(box(4.4, 0.5, 4.4, 8.6, 9.8, -7, S3), 0.2), box(0.5, 0.35, 4.4, 8.6, 10.1, -7, S4), ...rim(cyl(1.3, 1.5, 0.9, 0, 10.2, -10, IRON, 1, 1, 10), 0.2), cyl(0.12, 0.2, 2.8, 13, 9.4, -11, DARK, 1, 1, 5)], UP)];
    tips = X.map(x => [41, Y, x]);
  } else if (kind === 'main') { /* a squat turret with one stubby gun */
    L = [cyl(6.4, 6.8, 0.7, 0, 0.1, -0.6, DARK, 1, 1, 18), ...rim(shell(facet(7, -7.6, 5.4, 2.8, 3.2), 0.4, [[0, 0.94], [1.8, 1], [5, 0.94], [7.5, 0.7]], (i, k) => i === 0 ? S4 : k % 7 === 2 || k === 11 ? OLIVE : i > 1 ? S2 : S1, 1), 0.35), ...rim(shell(facet(3.4, 3.8, 6.8, 0.9), 1, [[0, 0.86], [0.9, 1], [4.6, 1], [5.4, 0.86]], S3), 0.25), ...stout(0, 4.1, 5.6, 9.2, 1.9),
      ...raise([...rim(cyl(1.7, 1.9, 0.5, -2.4, 5.8, -3, S3, 1, 1, 12), 0.18), box(2.2, 0.3, 2.2, 2.4, 5.7, -3, S3), ...rim(box(6.6, 2, 1.6, 0, 2.4, -8, S3), 0.22), hot(1.7, 0.5, 0.4, -2.4, 5.8, -1.1)], 0.39)];
    tips = [[14.8, 4.1, 0]];
  } else if (kind === 'aa') { /* a flak twin behind an open shield */
    L = [cyl(3.4, 3.8, 0.8, 0, 0.2, 0, DARK, 1, 1, 14), ...rim(cyl(1.6, 2.4, 2.4, 0, 1.4, 0, S4, 1, 1, 10), 0.2), ...rim(skin([[-4.8, 0.3], [-2.6, 1.7], [2.6, 1.7], [4.8, 0.3]].map(([x, z]) => [[1, z], [5.6, z - 1.3], [5.6, z - 1.9], [1, z - 0.7]].map(([y, q]) => [x, y, q])), i => i === 1 ? S1 : OLIVE, 0.3), 0.22), ...rim(box(3.8, 1.8, 3.6, 0, 3.4, -1.6, IRON), 0.2),
      ...both(s => [...stout(s * 1.5, 0, 0, 9, 0.75).map(([g, c]) => [g.rotateX(-0.22).translate(0, 3.6, 0.2), c]), ...rim(box(1.4, 1.9, 2.4, s * 3.1, 3, -2.6, S3), 0.18)])];
    tips = [[9, 5.6, -1.5], [9, 5.6, 1.5]];
  } else { /* the mortar: a fat short barrel looking up out of its cradle */
    L = [cyl(5, 5.4, 0.8, 0, 0.2, 0, DARK, 1, 1, 16), ...both(s => rim(skin([[-2.9, 0.6], [0.6, 5], [3, 0.6]].map(([z, h]) => [[-0.7, 0.4], [-0.7, h], [0.7, h], [0.7, 0.4]].map(([a, b]) => [s * 3.4 + a, b, z])), S1, 0.3), 0.22)), ...rim([new THREE.CylinderGeometry(2.4, 2.7, 8.4, 14).rotateX(0.92).translate(0, 4.2, 1.2), IRON], 0.28), ...rim([new THREE.CylinderGeometry(2.8, 2.8, 1.5, 14).rotateX(0.92).translate(0, 6.3, 4), S3], 0.25), [new THREE.CylinderGeometry(1.8, 1.8, 0.2, 12).rotateX(0.92).translate(0, 6.85, 4.7), INK], ...rim(axle(1.1, 7.6, 0, 3.4, 0.2, S4, 10), 0.18), ...rim(box(4, 1.4, 2, 0, 1.1, -4, OLIVE), 0.2)];
    tips = [[5, 7, 0]];
  }
  return { geo: dress(L).rotateY(PI / 2), tips, stub: { core: 3.4, main: 1.9, aa: 1.2, mortar: 1.5 }[kind] };
}
