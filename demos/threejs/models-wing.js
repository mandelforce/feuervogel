/* Three.js demo: the Shadow Wing (used by main.js), the mini boss in the middle of each level: a flying wing as wide as the game's art (100 x 40, nose along +z), narrow red eyes in its leading edge, buried jets,
   steel feathers along its rear. Six ships, one a level, each from the game's own recipe (WING_V: outline, engines, where every shot leaves) and a look of its own here (LOOK): bare grey; DUST, sand-coloured, big
   filters, tail booms on its tips; NIGHT, a bat; IRON, three engines and a heavy gun, splinter camouflage; FROST, white, on long skis; EMBER, burnt black, gun nacelles, still smouldering.
     wingKit(V, i): { body, wings [right, left] (hinged at the hull: turn about z, at [side * HINGE, 0]), eyes, turret (on the back, turns about y at TURRET), guns [{ at: the game's muzzle 'x,y', side (0: the body,
       1, -1: that wing), x, y, z, geo }] (each with its muzzle at its own origin, so it can kick back), flames [[x, y, z, size]], fires [[x, y, z]], lamps [[x, y, z, colour]], mats { skin, hit } } */
import * as THREE from 'three';
import { lin, merge, INK, DARK, GLASS, GUN, box, cyl, rod, rim, skin, tube, fin, both, hash } from './models.js';
import { brushes, tex } from './models-leviathan.js';
import { blade, bar, mat } from './models-raven.js';

const { PI, sin, cos, max, min, abs } = Math, clamp = (v, a, b) => max(a, min(b, v)), W1 = [1, 1, 1], RED = lin(0xb03026);
export const HINGE = 14, TURRET = [0, 5, 1];
/* the paint, dark to light, and the colour of its edges */
const LOOK = [
  { P: ['#1a1d22', '#3f4650', '#5c6570', '#7a8490', '#9da7b2', '#c6cdd5'], acc: '#8c2a22' }, { P: ['#2a2118', '#6e5a38', '#947c4d', '#b59c68', '#cfb886', '#e8d8ae'], acc: '#7c3a1c' }, { P: ['#07080d', '#161b2a', '#232b40', '#323d57', '#475676', '#7486a8'], acc: '#7a1a1e' },
  { P: ['#14170f', '#363c26', '#4e5636', '#69714a', '#878e64', '#adb38b'], acc: '#8a6a2a' }, { P: ['#3a424e', '#8a96a4', '#b2bcc8', '#d2dae2', '#e8eef3', '#fbfdff'], acc: '#b8322a' }, { P: ['#0b0808', '#231a18', '#382923', '#503a31', '#725347', '#977060'], acc: '#b8481a' }];

/* ---------- the wing's shape: at x (from the middle) its front and rear edge, from the game's outline, its top and its underside */
const line2 = (P, x) => { let i = 1; while (i < P.length - 1 && P[i][0] < x) i++; const [a, b] = [P[i - 1], P[i]]; return a[1] + (b[1] - a[1]) * clamp((x - a[0]) / (b[0] - a[0] || 1), 0, 1); };
const TOP = [[0, 5], [3, 4.9], [8, 4.3], [14, 3.5], [20, 2.8], [28, 2.2], [36, 1.7], [43, 1.3], [49, 0.7]], SEC = [[0, 0], [0.06, 0.5], [0.22, 0.94], [0.45, 1], [0.72, 0.68], [1, 0.1], [1, -0.12], [0.7, -0.5], [0.3, -0.75], [0.05, -0.36]];
function shape(V, lift) {
  const R = V.look.hull.filter(p => p[0] >= 50).map(([x, y]) => [x - 50, y - 20]), F = [[0, R[0][1]], [49, R[1][1]]], B = R.slice(2).sort((a, b) => a[0] - b[0]), front = x => line2(F, max(abs(x), 3)), back = x => line2(B, abs(x)), mid = x => max(0, abs(x) - HINGE) * lift, top = x => line2(TOP, abs(x));
  const sec = x => SEC.map(([s, h]) => [x, mid(x) + top(x) * h, front(x) + (back(x) - front(x)) * s]);
  return { front, back, mid, sec, y: (x, z) => mid(x) + top(x) * line2(SEC.slice(0, 6), clamp((front(x) - z) / (front(x) - back(x)), 0, 1)) };
}

/* ---------- the skin: the whole wing from above, worn plating, what glows */
const AW = 960, AH = 740, F = { hull: [480, 204, 9], wear: [230, 570, 12], hot: [540, 460], ember: [640, 460] };
function art(i, V) {
  const { c, x, gc, g, poly, line, inField, plates, rust, soot } = brushes(AW, AH), { P, acc } = LOOK[i], S = shape(V, 0);
  const blob = (a, b, r, q, sd, col) => poly(Array.from({ length: 11 }, (_, k) => { const t = k * 2 * PI / 11, m = 0.6 + hash(k, sd) * 0.6; return [a + cos(t) * r * m, b + sin(t) * q * m]; }), col);
  const cross = (a, b, s) => { for (const [w, col] of [[0.62, '#e4e6e8'], [0.4, '#0d0f12']]) { const q = s * w * 0.62, r = s + (w > 0.5 ? 0.5 : 0); x.fillStyle = col; x.fillRect(a - r, b - q, r * 2, q * 2); x.fillRect(a - q, b - r, q * 2, r * 2); } };
  inField(...F.hull, 940, 400, 10, 4, () => {
    x.fillStyle = P[3]; x.fillRect(-53, -23, 106, 46);
    if (i === 3) for (let k = 0; k < 46; k++) { const a = -50 + hash(k, 1) * 100, b = -16 + hash(k, 2) * 34, w = 3 + hash(k, 3) * 5, l = 4 + hash(k, 4) * 7; poly([[a - w, b - l * 0.3], [a + w * 0.4, b - l], [a + w, b + l * 0.4], [a - w * 0.3, b + l]], [P[1], P[2], P[4], '#3b3a24'][k % 4]); }
    else if (i === 1) for (let k = 0; k < 13; k++) { const a = -58 + k * 9.2, L = [], R = []; for (let j = 0; j <= 12; j++) { const z = -22 + j * 3.6, m = a + j * 1.1 + sin(j * 0.9 + k) * 1.8; L.push([m - 1.6 - hash(k, j) * 1.5, z]); R.unshift([m + 1.6 + hash(j, k) * 1.5, z]); } poly([...L, ...R], [P[2], P[1], P[4]][k % 3]); }
    else for (let k = 0; k < 44; k++) blob(-50 + hash(k, 11) * 100, -16 + hash(k, 12) * 34, 3.4 + hash(k, 13) * 5, 2 + hash(k, 14) * 3.6, k, [P[2], P[4], P[2], P[1]][i === 4 ? k % 3 : k % 4]);
    plates(-52, 52, -22, 20, 5.2, 4.6, 1.5);
    /* the feathers: barbs that run back from the wing's middle */
    for (let k = 0; k < 150; k++) { const a = -47 + hash(k, 21) * 94, f = S.front(a), b = S.back(a), z = b + (f - b) * (0.08 + hash(k, 22) * 0.5); line([[a, z], [a + (a > 0 ? 0.7 : -0.7), z - 1.6]], k % 2 ? 'rgba(236,240,248,0.24)' : 'rgba(6,8,12,0.42)', 0.24); }
    /* the front edge: dark, then a strip of the ship's own colour, its paint chipped */
    for (const s of [1, -1]) { const E = (d, n = 24) => Array.from({ length: n + 1 }, (_, k) => { const a = 3 + k * 46 / n; return [s * a, S.front(a) - d * (1 - k / n * 0.55)]; }); line(E(0.9), P[0], 2.4); line(E(2.7), acc, 1.15); if (i === 2) line(E(2.7), 'rgb(150,18,12)', 1, g); /* (seen in the dark) */ line(E(3.5), P[0], 0.3); for (let k = 0; k < 26; k++) { const a = 3 + hash(k, 31) * 45; line([[s * a, S.front(a) - 2.4], [s * a + 0.5, S.front(a) - 3]], P[5], 0.24); }
      /* the control flaps along the rear, the wing's joints */
      for (const [a, b] of [[17, 27], [28, 38]]) { const q = t => [s * t, S.back(t) + 2.6]; line([[s * a, S.back(a)], q(a), q(b), [s * b, S.back(b)]], P[0], 0.4); line([q(a + 0.4), q(b - 0.4)], P[5], 0.16); }
      for (const a of [22, 33, 42]) { line([[s * a, S.front(a) - 3.6], [s * a, S.back(a) + 0.8]], 'rgba(6,8,10,0.75)', 0.42); line([[s * a + 0.3, S.front(a) - 3.6], [s * a + 0.3, S.back(a) + 0.8]], 'rgba(220,226,236,0.3)', 0.14); } }
    if (i === 2) for (const s of [1, -1]) for (const [a, b] of [[14, 6], [29, -8], [48, -17]]) line([[s * 12, 8], [s * (a + 12) / 2, (b + 9) / 2 + 1], [s * a, b]], P[4], 0.5); /* (a bat's fingers) */
    if (i === 4) { for (const s of [1, -1]) poly([[s * 40.6, 0], [s * 46.8, 0], [s * 46.8, -22], [s * 40.6, -22]], acc); for (let k = 0; k < 90; k++) { const a = -48 + hash(k, 41) * 96, b = S.front(a) - 1 - hash(k, 42) * 5; blob(a, b, 0.7 + hash(k, 43) * 1.4, 0.4 + hash(k, 44) * 0.6, k + 60, 'rgba(255,255,255,0.8)'); } }
    if (i === 5) for (let k = 0; k < 15; k++) { let a = -44 + k * 6.2 + hash(k, 51) * 3, b = S.back(a) + 2 + hash(k, 52) * 6; const Q = [[a, b]]; for (let j = 0; j < 5; j++) Q.push([a += hash(k, j + 53) * 3.4 - 1.2, b += 0.6 + hash(j, k + 53) * 1.3]); soot(a, b, 6, 4, 0.7); line(Q, '#0a0504', 0.9); line(Q, '#d8501a', 0.34); line(Q, 'rgba(255,86,16,0.2)', 1.6, g); line(Q, 'rgb(255,120,30)', 0.34, g); }
    for (const [a, b] of [...V.look.marks || [], ...V.look.dim || []]) cross(a - 50, max(b - 20, S.back(a - 50) + 5.6), 2.8);
    for (const [a, b] of V.look.pods) soot(a - 50, b - 28, 4.6, 6, 0.9); soot(0, 1, 7.4, 7.4, 0.6); for (const [a, b] of V.muz.burst) soot(a - 50, b - 21, 2.6, 4, 0.6);
    for (let k = 0; k < 46; k++) { const a = -46 + hash(k, 61) * 92; rust(a, S.front(a) - 3 - hash(k, 62) * 6, 1 + hash(k, 63) * 3.4, 0.25 + hash(k, 64) * 0.6, i === 4 ? 0.2 : 0.4); }
  });
  inField(...F.wear, 440, 320, 10, 410, () => { x.fillStyle = '#d6d9dd'; x.fillRect(-19, -14, 38, 28); plates(-19, 19, -14, 14, 3.8, 4.4, 1.2); for (let k = 0; k < 60; k++) { const a = hash(k, 71) * 32 - 16, b = hash(k, 72) * 24 - 11; if (k % 3) rust(a, b, 1 + hash(k, 73) * 2.4, 0.24 + hash(k, 74) * 0.6, 0.35); else line([[a, b], [a + 1.2, b - 0.6]], 'rgba(255,255,255,0.8)', 0.14); } });
  for (const [f, a, b] of [['hot', '#7a3410', 'rgb(255,120,34)'], ['ember', '#4a1408', 'rgb(240,80,14)']]) { const [u, v] = F[f]; x.fillStyle = a; x.fillRect(u - 20, v - 20, 40, 40); g.fillStyle = b; g.fillRect(u - 20, v - 20, 40, 40); }
  return { map: tex(c), emissiveMap: tex(gc) };
}
/* parts [geometry, colour, field] as one geometry with its places in the picture */
function dress(parts) {
  const uv = [], on = ([u, v, s = 1], a, b) => uv.push((u + a * s) / AW, 1 - (v - b * s) / AH);
  const geo = merge(parts.map(([g, c, f], n) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position.array; g.computeBoundingBox(); const m = g.boundingBox.getCenter(new THREE.Vector3()), jx = (hash(n, 1) - 0.5) * 14, jz = (hash(n, 2) - 0.5) * 10;
    for (let i = 0; i < p.length; i += 9) { const a = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]], b = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]], nx = abs(a[1] * b[2] - a[2] * b[1]), ny = abs(a[2] * b[0] - a[0] * b[2]), nz = abs(a[0] * b[1] - a[1] * b[0]), up = ny >= max(nx, nz) * 0.8;
      for (let v = i; v < i + 9; v += 3) { const X = p[v], H = p[v + 1], Z = p[v + 2];
        if (f === 'hull') on(F.hull, clamp(X, -51, 51), clamp(Z, -20.6, 20)); else if (f) on(F[f], 0, 0);
        else { const [q, r] = up ? [X - m.x, Z - m.z] : nx > nz ? [Z - m.z, H - m.y] : [X - m.x, H - m.y]; on(F.wear, clamp(q + jx, -16, 16), clamp(r + jz, -11.4, 11.4)); } } }
    return [g, c]; }));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return geo;
}
const field = (L, f) => { L[0][0].deleteAttribute('color'); L[0] = [L[0][0], W1, f]; return L; };
/* a gun, its muzzle at the origin, `l` long */
const gun = (r, l) => dress([...rim(rod(r * 1.4, r * 1.25, l * 0.5, 0, 0, -l, DARK, 14), 0.2), ...rim(rod(r, r * 0.94, l * 0.62, 0, 0, -l * 0.62, GUN, 14), 0.2), ...rim(rod(r * 1.28, r * 1.28, min(2, l * 0.3), 0, 0, -min(2, l * 0.3), GUN, 14), 0.2), [new THREE.CircleGeometry(r * 0.72, 14).translate(0, 0, 0.03), INK]]);

export function wingKit(V, i) {
  const L = V.look, { P, acc } = LOOK[i], [C0, C1, C2, C3, C4, C5] = P.map(h => lin(h)), ACC = lin(acc), S = shape(V, i === 2 ? 0.05 : -0.025), B = [], W = { 1: [], '-1': [] }, on = x => abs(x) <= HINGE ? B : W[x > 0 ? 1 : -1], flames = [], fires = [], lamps = [], guns = [];
  B.push(...field(rim(skin([-14, -8, -3, 0, 3, 8, 14].map(S.sec), W1, 0.3), 0.5), 'hull'));
  for (const s of [1, -1]) { const D = W[s];
    D.push(...field(rim(skin([13.4, 20, 28, 36, 43, 47.4, 49].map(x => S.sec(s * x)), W1, 0.3), 0.5), 'hull'));
    /* the rear edge: steel feathers, each over the next; the wing's root strap */
    for (let k = 0; k < 10; k++) { const a = 15.5 + k * 3.2, z = S.back(a), y = S.mid(a) + 0.5; D.push(...blade([s * (a - 1.6), y + 0.5, z + 2.6], [s * (a + 1.7), y + 0.3, z + 2.4], [s * (a + 0.9), y, z - 1.5 - (k % 3) * 0.5], 0.7, [C2, C4, C3][k % 3], 0.2)); }
    for (let k = 0; k < 5; k++) { const t = 0.14 + k * 0.17, z = S.front(14) + (S.back(14) - S.front(14)) * t; B.push(cyl(0.42, 0.48, 0.5, s * 13, S.y(13, z) + 0.2, z, C5, 1, 1, 6)); }
    /* plates along the front edge */
    for (const [a, b, c] of [[15, 21.5, C3], [23, 30, C2], [31.5, 39.5, C3]]) D.push(...rim(bar([s * a, S.y(a, S.front(a) - 2.4) - 0.1, S.front(a) - 2.4], [s * b, S.y(b, S.front(b) - 2.2) - 0.1, S.front(b) - 2.2], 2.6, 0.7, c, 0.8), 0.2));
    /* the brow over the eye */
    B.push(...rim(bar([s * 2.8, S.y(3, 11.4) + 0.4, 12], [s * 12, S.y(12, 7.6) + 0.4, 7.8], 2, 1.3, C1, 0.8), 0.24), ...blade([s * 11.4, S.y(11, 9) + 1, 10.6], [s * 12.6, S.y(12, 8) + 0.8, 8], [s * 18, S.y(16, 5) + 1.4, 3.4], 1, C4, 0.22));
  }
  const eyes = merge(both(s => [skin([0, 0.6].map(h => [[3.6, 15.2], [12, 11.3], [11.2, 9], [4.4, 12.6]].map(([a, z]) => [s * a, S.y(a, z) + 0.35 + h, z])), W1, 0.3)]));
  /* the spine: a ridge of plates from the turret back */
  if (L.pods.length < 3) for (let k = 0; k < 3; k++) B.push(...rim(skin([-1.6 + k * 0.3, 1.6 - k * 0.3].map(a => [[-4 - k * 2.8, 1.6], [-5.6 - k * 2.8, 1.2], [-7.6 - k * 2.8, 0], [-3.6 - k * 2.8, -0.6]].map(([z, h]) => [a, S.y(0, z) + h, z])), k % 2 ? C2 : C4, 0.3), 0.2));
  /* the nose: a glazed cockpit under steel ribs */
  { const z = 11, y = S.y(0, z) - 0.5; B.push(...rim(cyl(3.3, 3.7, 0.8, 0, y + 0.3, z, C1, 1, 1, 18), 0.2), [new THREE.SphereGeometry(1, 16, 7, 0, PI * 2, 0, PI / 2).scale(3, 1.9, 3.2).translate(0, y + 0.5, z), GLASS], ...[0, 1, 2].map(k => [new THREE.TorusGeometry(1, 0.07, 4, 16, PI).scale(3.06, 1.96, 3.06).rotateY(k * PI / 3).translate(0, y + 0.5, z), C0])); }
  /* the engines: a cowl, its intake's grille, a glowing ring at the rear; DUST wears filters on them */
  for (const [px, py] of L.pods) { const x = px - 50, w = L.podRx || 3.2, mid = !x, z = mid ? -8.6 : py - 20, y = mid ? 1.9 : 2.4, D = on(x);
    D.push(...rim(tube([[z + (mid ? 3.6 : 5), w * 0.72, 1.9], [z + (mid ? 3 : 4.2), w, 2.7], [z - 1, w, 2.7], [z - 3.6, w * 0.84, 2.2], [z - 5.2, w * 0.72, 1.9]], x, y, (a, k) => a === 0 ? ACC : k % 3 ? C2 : C1, 16), 0.34), ...rim(rod(w * 0.7, w * 0.62, 1.8, x, y, z - 6.6, DARK, 16), 0.22), [new THREE.TorusGeometry(w * 0.6, 0.34, 6, 20).translate(x, y, z - 6.7), W1, 'hot'], [new THREE.CircleGeometry(w * 0.55, 16).rotateY(PI).translate(x, y, z - 6.62), W1, 'hot'],
      ...[-1, 0, 1].map(k => box(w * 0.3, 0.4, 3, x + k * w * 0.42, y + 2.6 - abs(k) * 0.35, z + 1, k ? C0 : C4)));
    if (L.filters) D.push(...rim(cyl(w * 0.86, w * 0.94, 1.6, x, y + 2.9, z - 1.2, C1, 1, 1, 16), 0.22), ...Array.from({ length: 10 }, (_, k) => box(0.5, 1.3, 0.5, x + sin(k * PI / 5) * w * 0.92, y + 2.9, z - 1.2 + cos(k * PI / 5) * w * 0.92, C4, k * PI / 5)), cyl(w * 0.5, w * 0.6, 0.6, x, y + 3.9, z - 1.2, C3, 1, 1, 12));
    flames.push([x, y, z - 6.6, w / 3.2]); }
  /* DUST: booms on the wing tips with a fin each */
  for (const [bx, by, bw, bh] of L.booms || []) { const x = (bx + bw / 2 - 50) * 0.99, s = Math.sign(x), y = S.mid(x) + 0.4; W[s].push(...rim(tube([[by + bh - 11, 1.4, 1.2], [by + bh - 13, 2.5, 2], [by + bh - 20, 2.4, 1.9], [by - 19, 1.7, 1.5], [by - 20, 1.2, 1]], x, y, (a, k) => k % 3 ? C3 : C2, 12), 0.34), ...rim(fin(x, [[-20.4, 1], [-20.8, 6.2], [-17.6, 7], [-12.4, 1.6]].map(([z, h]) => [z, y + h]), 0.5, C2), 0.26), ...rim(fin(x, [[-20.7, 4.4], [-20.8, 6.4], [-17.6, 7.2], [-15.8, 5.4]].map(([z, h]) => [z, y + h]), 0.6, ACC), 0.1), box(2.6, 0.4, 0.8, x, y + 2, -14, C5)); }
  /* FROST: long skis with a keel, struts, ice along their edges */
  for (const [fx, fy, rx, rz] of L.floats || []) { const x = fx - 50, s = Math.sign(x), z = fy - 20, y = -0.3; W[s].push(...rim(tube([[z + rz + 0.6, 0.9, 0.7, 1.4], [z + rz - 1.6, 2.5, 2.2, 0.6], [z + rz * 0.4, rx * 0.8, 3], [z - rz * 0.4, rx * 0.78, 2.9], [z - rz * 0.85, 2, 1.9], [z - rz - 0.4, 0.8, 0.8]], x, y, (a, k) => k % 4 === 1 ? C5 : k % 2 ? C4 : C3, 14), 0.4), ...[-7, 0, 6].map(q => [new THREE.TorusGeometry(1, 0.14, 5, 18).scale(rx * (q ? 0.8 : 0.84), 3, 2).translate(x, y, z + q), C1]), ...rim(box(1.1, 0.8, 17, x + s * 0.6, y + 2.9, z, ACC), 0.2), ...[0, 1, 2, 3, 4, 5].map(k => [new THREE.ConeGeometry(0.4, 1.6 + hash(k, s) * 1.6, 5).rotateX(PI).translate(x + s * 2.9, y - 1.4, z - 9 + k * 3.6), C5])); }
  /* EMBER: nacelles under the guns, straps round them */
  for (const [nx, ny] of L.nacelles || []) { const x = nx - 50, s = Math.sign(x), z = ny - 20, y = 1.2; W[s].push(...rim(tube([[z + 10.4, 2.2, 2.2], [z + 8, 3.6, 3.2], [z - 5, 4, 3.6], [z - 8, 2.6, 2.4]], x, y, (a, k) => k % 3 ? C2 : C3, 14), 0.4), ...[-4, 1, 6].map(q => [new THREE.TorusGeometry(1, 0.13, 5, 20).scale(3.95, 3.6, 3).translate(x, y, z + q), q === 1 ? ACC : C5]), ...[-1, 1].map(k => box(0.8, 0.5, 5, x + k * 1.6, y + 3.2, z - 1.4, C0)), box(0.7, 0.5, 4, x, y + 3.6, z - 1.2, W1)); W[s][W[s].length - 1].push('ember'); }
  /* a gunner's dome behind either cannon */
  if (!L.noTurrets) for (const s of [1, -1]) { const y = S.y(18, 0); W[s].push(...rim(cyl(2.8, 3.2, 1.2, s * 18, y + 0.3, -0.4, C1, 1, 1, 16), 0.24), [new THREE.SphereGeometry(2.3, 14, 7, 0, PI * 2, 0, PI / 2).translate(s * 18, y + 0.8, -0.4), GLASS], ...[0, 1].map(k => [new THREE.TorusGeometry(2.34, 0.2, 5, 16, PI).rotateY(k * PI / 2).translate(s * 18, y + 0.8, -0.4), C0])); }
  /* IRON: more armour bolted on */
  if (i === 3) for (const s of [1, -1]) for (const [a, z, w, l] of [[24, -2.6, 4.6, 5], [38, -7.4, 4.4, 4.2]]) { const y = S.y(a, z) + 0.2; W[s].push(...rim(box(w, 0.9, l, s * a, y, z, C2), 0.24), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([p, q]) => cyl(0.36, 0.4, 0.4, s * a + p * (w / 2 - 0.7), y + 0.6, z + q * (l / 2 - 0.7), C5, 1, 1, 6))); }
  /* every gun ends where the game's shots start */
  const G = new Map(), put = (name, r, l, y) => { for (const [a, b] of V.muz[name] ? (V.muz[name][0].length ? V.muz[name] : [V.muz[name]]) : []) { const key = a + ',' + b; if (G.has(key)) continue; const x = a - 50, z = b - 20; G.set(key, 1); guns.push({ at: key, side: abs(x) <= HINGE ? 0 : Math.sign(x), x, y: y(x, z), z, geo: gun(r, l) }); } };
  if (L.nacelles) put('lanes', 1.7, 5, () => 1.2); else if (L.floats) put('lanes', 1.35, 5, () => 0.4);
  put('burst', 1.5, 10.4, x => S.y(x, 4) + (L.floats ? 2 : 0.9)); put('nose', 1.35, 6, () => 1.5); put('ports', 0.95, 5.4, (x, z) => S.mid(x) + 0.5);
  if (!L.nacelles) for (const s of [1, -1]) { const y = S.y(18, 4); W[s].push(...rim(box(5, 2.4, 6.4, s * 18, y + 0.3, 3.8, C2), 0.26), box(3.4, 0.4, 4.6, s * 18, y + 1.6, 3.4, C4)); }
  for (const q of guns) if (V.muz.ports && V.muz.ports.some(m => m + '' === q.at) && q.side) on(q.x).push(...rim(box(3.2, 2, 3.6, q.x, q.y + 0.2, q.z - 4.6, C2), 0.22));
  /* the turret on its back: with the heavy gun, or a crown of eight short barrels for its rings of shots */
  const T = [...rim(cyl(3.9, 4.3, 1.3, 0, 0.6, 0, C1, 1, 1, 24), 0.26), ...rim(skin([[1.2, 3.5], [2.7, 3.3], [3.9, 1.9]].map(([y, r]) => Array.from({ length: 8 }, (_, k) => [sin((k + 0.5) * PI / 4) * r, y, cos((k + 0.5) * PI / 4) * r])), (a, k) => k % 2 ? C2 : C3, 0.3), 0.26), cyl(0.9, 1, 0.5, 0, 4.1, 0, RED, 1, 1, 10)];
  if (V.muz.heavy) { const z = V.muz.heavy[1] - 20 - TURRET[2]; T.push(...rim(box(4.6, 2.8, 2.6, 0, 3, 2.8, C2), 0.22), ...rim(rod(1.7, 1.55, z - 2.6, 0, 3.3, 2.6, GUN, 14), 0.22), ...rim(rod(2.1, 2.1, 2, 0, 3.3, z - 2, DARK, 14), 0.2), [new THREE.CircleGeometry(1.2, 14).translate(0, 3.3, z + 0.03), INK]); }
  else for (let k = 0; k < 8; k++) { const a = k * PI / 4, q = rim(rod(0.85, 0.8, 2.4, 0, 2, 2.9, GUN, 10), 0.16); q.push([new THREE.CircleGeometry(0.55, 10).translate(0, 2, 5.33), INK]); T.push(...q.map(([g, c]) => [g.rotateY(a), c])); }
  for (const [a, b] of L.fires || []) { const x = a + 1 - 50, z = b - 20, y = S.y(x, z); on(x).push(...rim(cyl(2.1, 2.6, 0.5, x, y + 0.1, z, INK, 1.2, 1, 7), 0.1), [new THREE.CylinderGeometry(1.5, 1.7, 0.4, 7).scale(1.2, 1, 1).translate(x, y + 0.3, z), W1, 'ember'], ...[0, 1, 2, 3, 4].map(k => blade([x + sin(k * 1.26) * 1.7, y + 0.2, z + cos(k * 1.26) * 1.7], [x + sin(k * 1.26 + 0.6) * 1.9, y + 0.2, z + cos(k * 1.26 + 0.6) * 1.9], [x + sin(k * 1.26 + 0.3) * 3, y + 1.5, z + cos(k * 1.26 + 0.3) * 3], 0.3, C3, 0.12)).flat()); fires.push([x, y + 0.6, z]); }
  (L.lights || []).forEach(([a, b], k) => { const x = a + 1 - 50, z = b - 19; lamps.push([x * 0.985, S.mid(x) + 1.1, z, k ? 0x30ff60 : 0xff3030]); });
  const A = art(i, V); return { body: dress(B), wings: [1, -1].map(s => dress(W[s]).translate(-s * HINGE, 0, 0)), eyes, turret: dress(T), guns, flames, fires, lamps, mats: { skin: mat({ ...A }), hit: mat({ map: A.map, emissiveMap: null, color: 0xffe6c4, emissive: 0x8a8272 }) } };
}
