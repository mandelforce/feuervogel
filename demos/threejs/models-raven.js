/* Three.js demo: the Raven Prototype's other look (used by main.js: ?raven=steel; the one in play: models-raven-orb.js), the Ravens' first: half the size of the Black Fortress that was built after it, bare grey metal, never finished. An iron raven in the Feuervogel 3D
   style, from the parts of models.js: serrated wings of steel feathers, twin booms to a slotted tail, four engines, empty turret rings, a prow like a beak. Its nose points along +z, 95 x 68 as the game's
   art; engines and guns are where the game has them.
     ravenKit(): { body, wings [right, left] (hinged at the hull: turn about z, at [side * HINGE, 0]), beak [right, left] (the prow's halves: turn about y at [side * BEAK[0], BEAK[1], BEAK[2]]), throat
       (the fire behind them), eyes, gear (its undercarriage), dock (steps, a fuel cart: they stay on the ground), hose (its feet and theirs stand at PAD below the hull's middle), flames [[x, y, z, size]] (on the wings), mats { skin, hit } } */
import * as THREE from 'three';
import { lin, merge, INK, DARK, GUN, STEEL, box, cyl, rod, axle, rim, skin, tube, fin, paint, both, hash } from './models.js';
import { brushes, tex } from './models-leviathan.js';

const { PI, sin, cos, max, min, abs, hypot } = Math, clamp = (v, a, b) => max(a, min(b, v)), W1 = [1, 1, 1];
const S0 = lin(0x2c3038), S1 = lin(0x434954), S2 = lin(0x626875), S3 = lin(0x838a98), S4 = lin(0xaab1be), LEAD = lin(0x7a3322), ZINC = lin(0x8b8c4c), YEL = lin(0xb98f2e), RUBBER = lin(0x1d1e22);
export const PAD = 10, HINGE = 10.5, BEAK = [6.6, 0, 25];
/* the wing from above, right side: [x, z]; its rear edge runs out in four feathers */
export const WING = [[9.5, 10], [14.6, 10.4], [18, 13.2], [21.4, 8], [27, 6.4], [38, 6.2], [43, 1.6], [47, -1], [46.6, -4.6], [40, -4.8], [37.6, -9.8], [32.4, -6.8], [27.6, -12.6], [22.6, -8.4], [17.4, -11.2], [9.5, -11.2]];
export const wingY = x => 0.9 - 0.045 * (x - 10);
const HULL = [[-28, 6.4, 3.4, -2.2], [-26.6, 9.2, 4.2, -3.2], [-18, 9.8, 5, -4.2], [-11, 11, 5.8, -4.8], [6, 11.2, 6, -5], [10, 10.8, 5.6, -5], [12.4, 9.6, 5, -4.8]], HEAD = [[11.4, 9.4, 5.4, -4.4], [13.4, 10.4, 6.4, -4.6], [17, 10.2, 6.2, -4.6], [22.8, 9, 4.6, -4.2], [25, 7.8, 3.4, -3.6]];
const RINGS = [[9, -14.6], [-9, -14.6]];

/* ---------- the skin: hull and head from above, a wing for either side (the left one was never closed: its ribs show), worn plating, what glows */
const SB = 9, SW = 12; export const AW = 1024, AH = 1024, FIELD = { body: [113, 312, SB], wing0: [132, 186, SW], wing1: [132, 558, SW], wear: [430, 884, SW], hot: [960, 960], eye: [960, 880] };
let skinArt = null;
function art() {
  if (skinArt) return skinArt;
  const { c, x, gc, g, poly, line, inField, plates, rust, soot } = brushes(AW, AH), P = ['#1c1f25', '#363b45', '#565c68', '#737a87', '#949ba8', '#c4cad4'], LEADC = '#6c3022', ZINCC = '#66683c';
  const panel = (a, b, w, l, col, k = 1) => { x.globalAlpha = k; x.fillStyle = col; x.fillRect(a, b, w, l); x.globalAlpha = 1; line([[a, b], [a + w, b], [a + w, b + l], [a, b + l], [a, b]], 'rgba(14,16,22,0.75)', 0.22); for (let i = 0.7; i < w; i += 1.3) for (const q of [0.4, l - 0.4]) { x.fillStyle = 'rgba(20,22,28,0.7)'; x.fillRect(a + i, b + q, 0.24, 0.24); } };
  const weld = (Q, w = 0.4) => { line(Q, 'rgba(40,32,30,0.8)', w); line(Q, 'rgba(210,214,222,0.55)', w * 0.35); }, chalk = Q => line(Q, 'rgba(240,242,246,0.75)', 0.22);
  const brushed = (x0, x1, z0, z1, n, sd) => { for (let i = 0; i < n; i++) { const a = x0 + hash(i, sd) * (x1 - x0), b = z0 + hash(i, sd + 1) * (z1 - z0), l = 0.8 + hash(i, sd + 2) * 2.4; line([[a, b], [a + 0.15, b - l]], i % 2 ? 'rgba(236,240,248,0.22)' : 'rgba(16,18,24,0.24)', 0.14); } };
  inField(...FIELD.body, 226, 624, 0, 0, () => {
    x.fillStyle = P[3]; x.fillRect(-13, -35, 26, 70); for (const s of [1, -1]) poly([[s * 13, 35], [s * 8.4, 35], [s * 8.6, -35], [s * 13, -35]], P[2]);
    plates(-13, 13, -30, 13, 4.33, 6.4, 1.3); brushed(-12, 12, -30, 35, 420, 5);
    panel(3.2, -5.6, 5.6, 6.6, LEADC); panel(-9, 1.6, 4.4, 6.4, ZINCC, 0.9); panel(-8.8, -24.6, 5.4, 5.6, P[4]); panel(4, -25.4, 4.6, 4.4, LEADC, 0.85); panel(-3.4, 6.2, 6.8, 4.6, P[4]);
    poly([[-1.3, -30], [1.3, -30], [1.3, 12.6], [-1.3, 12.6]], P[1]); for (let z = -29; z < 12; z += 3) line([[-1.3, z], [1.3, z]], 'rgba(180,188,200,0.5)', 0.2);
    /* the head: a dark mask round the eyes, a pale brow, strokes like feathers running back */
    poly([[-13, 25.6], [13, 25.6], [13, 12], [-13, 12]], P[2]); for (const s of [1, -1]) { poly([[0, 24.6], [s * 8.4, 24], [s * 10.6, 18.6], [s * 9.4, 14.4], [s * 3.4, 16.6], [0, 15.4]], P[1]); poly([[s * 1, 16.2], [s * 9.8, 14.2], [s * 10.8, 12.2], [s * 1, 13.8]], P[4]); }
    for (let i = 0; i < 110; i++) { const a = hash(i, 31) * 21 - 10.5, b = 12.6 + hash(i, 32) * 12; line([[a, b], [a * 1.05, b - 1.2 - hash(i, 33)]], i % 2 ? 'rgba(228,234,244,0.4)' : 'rgba(12,14,20,0.45)', 0.2); }
    /* the beak: dark, its edge worn bright */
    poly([[-13, 35], [13, 35], [13, 25], [-13, 25]], P[1]); for (const s of [1, -1]) line([[s * 7.6, 25.4], [s * 5.8, 29], [s * 2, 32.6], [0, 33.6]], P[5], 0.6); line([[0, 25], [0, 35]], '#0e1015', 0.4);
    for (const [a, b] of RINGS) { soot(a, b, 6.4, 6.4, 0.6); } weld([[-11, -11], [11, -11]]); weld([[-11, 6], [11, 6]]);
    /* the game's cross */
    x.fillStyle = 'rgba(226,230,236,0.5)'; x.fillRect(-6, -8.8, 12, 2.6); x.fillRect(-1.3, -13, 2.6, 13); x.fillStyle = '#0d0f14'; x.fillRect(-5.6, -8.3, 11.2, 1.6); x.fillRect(-0.8, -12.4, 1.6, 12);
    for (let i = 0; i < 40; i++) rust(hash(i, 1) * 22 - 11, hash(i, 2) * 58 - 28, 1.4 + hash(i, 3) * 4, 0.3 + hash(i, 4) * 0.7, 0.35); soot(0, 26, 6, 4, 0.5);
  });
  [0, 1].forEach(k => inField(...FIELD['wing' + k], 470, 366, 240, k * 372, () => {
    x.fillStyle = P[3]; x.fillRect(8, -16, 42, 32); poly([[8, 16], [50, 16], [50, 0], [43, 4], [38, 6], [21, 6], [8, 7]], P[2]); poly([[8, -5.4], [50, -4], [50, -16], [8, -16]], P[2]);
    plates(8, 50, -16, 16, 5.6, 4.6, 1.3); brushed(8, 49, -15, 16, 420, 41 + k);
    /* the feathers of the rear edge: a shaft each, barbs to either side */
    for (const [a, b, ta, tb] of [[17.4, -3, 17.4, -11.6], [27.4, -3, 27.6, -12.8], [36.6, -2, 37.6, -10], [43, -2, 46.4, -4.8]]) { poly([[a - 4, b], [ta, tb], [a + 4, b]], P[4]); line([[a, b + 1], [ta, tb]], P[0], 0.4); for (let i = 0; i < 9; i++) { const f = i / 9, X = a + (ta - a) * f, Z = b + (tb - b) * f, w = 3.6 * (1 - f); for (const s of [1, -1]) line([[X, Z], [X + s * w, Z - 1.4]], 'rgba(18,20,28,0.6)', 0.2); } }
    line([[9, -1.4], [47, -1.4]], P[0], 0.5); line([[9, -1], [47, -1]], P[5], 0.18); weld([[21.6, 8], [21.6, -8]]); weld([[31, 6], [31, -7]]);
    if (k) { /* open: ribs and stringers over the dark, wires; the edge torn by drill holes */
      panel(22.4, -0.4, 7.4, 5.6, '#0f1116'); for (let i = 0; i < 6; i++) { const a = 23.4 + i * 1.2; line([[a, -0.2], [a, 5]], P[2], 0.36); } for (const z of [1, 3]) line([[22.6, z], [29.6, z]], LEADC, 0.44); line([[22.6, 4.4], [25, 2.4], [27, 3.6], [29.6, 0.6]], '#a8842c', 0.2);
      panel(38.6, -3.6, 5, 4, LEADC); panel(11.4, 2.2, 5, 5, ZINCC, 0.9);
    } else { panel(22.6, 0, 6.8, 5, P[4]); panel(39, -0.8, 4.6, 3.4, ZINCC, 0.9); panel(11.4, -7.4, 5.4, 4.6, LEADC, 0.9); chalk([[23.6, 1], [25.4, 3.8], [28.6, 0.8]]); }
    for (let i = 0; i < 40; i++) rust(9 + hash(i, 51 + k) * 37, hash(i, 53) * 18 - 9, 1 + hash(i, 54) * 3.4, 0.25 + hash(i, 55) * 0.7, 0.35); soot(35, -8, 4, 6, 0.7); soot(19.4, -10, 3.6, 5, 0.7); soot(29.4, 8, 2.4, 3, 0.6);
  }));
  inField(...FIELD.wear, 380, 279, 240, 745, () => { x.fillStyle = '#d6d8dc'; x.fillRect(-17, -13, 34, 26); plates(-17, 17, -13, 13, 3.8, 4.4, 1.2); for (let i = 0; i < 70; i++) { const a = hash(i, 71) * 32 - 16, b = hash(i, 72) * 24 - 11; if (i % 3) rust(a, b, 1 + hash(i, 73) * 3, 0.24 + hash(i, 74) * 0.6, 0.4); else line([[a, b], [a + 1.1, b - 0.6]], 'rgba(255,255,255,0.8)', 0.12); } });
  for (const [f, a, b] of [['hot', '#8a3c10', 'rgb(255,112,24)'], ['eye', '#5a100a', 'rgb(200,24,8)']]) { const [u, v] = FIELD[f]; x.fillStyle = a; x.fillRect(u - 20, v - 20, 40, 40); g.fillStyle = b; g.fillRect(u - 20, v - 20, 40, 40); }
  return skinArt = { map: tex(c), emissiveMap: tex(gc) };
}
/* parts [geometry, colour, field] as one geometry with its places in the picture (field: 'body', 'wing0', 'wing1', 'hot', 'eye'; none: the worn plating) */
export function dressWith(parts) {
  const uv = [], on = ([u, v, s = 1], a, b) => uv.push((u + a * s) / AW, 1 - (v - b * s) / AH);
  const geo = merge(parts.map(([g, c, f], n) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position.array; g.computeBoundingBox(); const m = g.boundingBox.getCenter(new THREE.Vector3()), jx = (hash(n, 1) - 0.5) * 18, jz = (hash(n, 2) - 0.5) * 12;
    for (let i = 0; i < p.length; i += 9) { const a = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]], b = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]], nx = abs(a[1] * b[2] - a[2] * b[1]), ny = abs(a[2] * b[0] - a[0] * b[2]), nz = abs(a[0] * b[1] - a[1] * b[0]), up = ny >= max(nx, nz) * 0.8;
      for (let v = i; v < i + 9; v += 3) { const X = p[v], H = p[v + 1], Z = p[v + 2];
        if (f === 'body') on(FIELD.body, clamp(X, -12, 12), clamp(Z, -34, 34)); else if (f === 'wing0' || f === 'wing1') on(FIELD[f], clamp(abs(X), 9.2, 47.6), clamp(Z, -14.6, 14.6)); else if (f) on(FIELD[f], 0, 0);
        else { const [q, r] = up ? [X - m.x, Z - m.z] : nx > nz ? [Z - m.z, H - m.y] : [X - m.x, H - m.y]; on(FIELD.wear, clamp(q + jx, -15, 15), clamp(r + jz, -10.8, 10.8)); } } }
    return [g, c]; }));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return geo;
}
const dress = dressWith; export const field = (L, f) => { L[0][0].deleteAttribute('color'); L[0] = [L[0][0], W1, f]; return L; };
/* a feather of plate from its root (two points) to its tip, `t` thick, with a shaft along it */
export const blade = (a, b, tip, t, c, r = 0.18) => rim(skin([0, 1].map(i => [a, b, tip].map(p => [p[0], p[1] - (i ? 0 : t), p[2]])), c, 0.3), r);
export const bar = (a, b, w, h, c, k = 1) => { const dx = b[0] - a[0], dz = b[2] - a[2], l = hypot(dx, dz) || 1, nx = dz / l, nz = -dx / l; return skin([[a, 1], [b, k]].map(([p, q]) => [[-w, 0], [-w * 0.6, h], [w * 0.6, h], [w, 0]].map(([u, y]) => [p[0] + nx * u * q / 2, p[1] + y * q, p[2] + nz * u * q / 2])), c, 0.3); };
const ring = ([z, w, top, low]) => [[w * 0.5, top], [w * 0.86, top - (top - low) * 0.14], [w, top - (top - low) * 0.42], [w * 0.94, low + 1.6], [w * 0.6, low], [-w * 0.6, low], [-w * 0.94, low + 1.6], [-w, top - (top - low) * 0.42], [-w * 0.86, top - (top - low) * 0.14], [-w * 0.5, top]].map(([a, b]) => [a, b, z]);
export const mat = o => paint({ ...(o && o.map ? {} : art()), emissive: 0xffffff, emissiveIntensity: 1, ...o, roughness: 0.62, metalness: 0.25 });

export function ravenKit() {
  /* ---------- the hull: a long armoured body with a spine of plates, the empty turret rings, intakes; the head on its neck behind a ruff of blades */
  const body = [...field(rim(skin(HULL.map(ring), W1, 0.35), 0.5), 'body'), ...field(rim(skin(HEAD.map(ring), W1, 0.35), 0.5), 'body')];
  for (let i = 0; i < 7; i++) { const z = 9.4 - i * 5.4, y = [5.8, 5.9, 5.8, 5.7, 5.3, 4.9, 4.6][i]; if (i === 2 || i === 3) continue; body.push(...rim(skin([[0, 1.5], [1.1, 0.9]].map(([h, w]) => [[-w, z - 2], [-w * 0.9, z + 1.2], [0, z + 2.2], [w * 0.9, z + 1.2], [w, z - 2]].map(([a, b]) => [a, y + h - 0.2, b])), i % 2 ? S3 : S2, 0.3), 0.18)); }
  for (const [a, z] of RINGS) body.push(...rim(cyl(5, 5.4, 1.2, a, 4.9, z, S1, 1, 1, 24), 0.26), cyl(4.1, 4.1, 0.3, a, 5.45, z, INK, 1, 1, 22), ...rim(cyl(1.7, 1.9, 0.8, a, 5.5, z, S0, 1, 1, 12), 0.16), ...Array.from({ length: 10 }, (_, i) => { const t = i * PI / 5; return cyl(0.3, 0.34, 0.5, a + sin(t) * 4.6, 5.7, z + cos(t) * 4.6, S4, 1, 1, 6); }), ...[0, 1, 2].map(i => box(0.4, 0.3, 3.6, a + sin(i * 2.094) * 2.6, 5.6, z + cos(i * 2.094) * 2.6, LEAD, i * 2.094)));
  body.push(...both(s => [...rim(box(1.7, 1.4, 5.6, s * 9, 4.6, 1.4, S1), 0.2), ...[0, 1, 2].map(i => box(1.9, 0.3, 0.5, s * 9, 5.35, -0.4 + i * 1.6, INK)), ...rim(box(3, 0.8, 1.7, s * 4.6, 6.1, 9.8, S2, s * 0.12), 0.16),
    /* the ruff: hackles laid back over the shoulders */
    ...[[2.4, 13.4, 1.8, 7.8, 6.4], [5, 13.6, 5.4, 7.2, 6.2], [7.6, 13.6, 9.2, 7.4, 5.4], [9.6, 13.8, 12.2, 8.6, 4], [10.2, 15.4, 13.4, 11.4, 2.4], [10, 19.4, 12.4, 15, 1.4]].flatMap(([a, z, tx, tz, y], i) => blade([s * (a - 1.6), y + 0.4, z], [s * (a + 1.4), y, z - 0.3], [s * tx, y + 0.5, tz], 0.9, [S2, S4, S3, S1, S3, S2][i])),
    /* the brow over the eye; a bolt-on cheek plate; pitot tubes */
    ...rim(skin([[1.2, 5.9, 18.4, 1.5], [9.6, 5.1, 15.6, 1.1]].map(([a, h, z, w]) => [[h, z + w], [h + 1.1, z - 0.2], [h + 0.5, z - w * 1.3], [h - 1, z - 0.4]].map(([y, q]) => [s * a, y, q])), S4, 0.3), 0.22), ...rim(box(0.8, 3.4, 5, s * 10, 0, 18, LEAD, s * -0.1), 0.2), rod(0.16, 0.12, 5, s * 8.2, -1, 24, S4, 6)]));
  body.push(box(0.9, 0.7, 6, 0, 5.9, 20.4, S3), ...rim(box(2.6, 1, 2.2, 0, 6.2, 15.6, S1), 0.18));
  const slope = (a, z) => 7.15 - (z - 17) * 0.29 - abs(a) * 0.06; /* (the forehead's height) */
  const eyes = merge(both(s => [skin([0, 0.35].map(h => [[1.3, 18.8], [7.6, 16.9], [7, 20.6], [1.5, 22.6]].map(([a, z]) => [s * a, slope(a, z) - 0.55 + h, z])), W1, 0.3)]));
  body.push(...both(s => [...rim(skin([0, 0.3].map(h => [[0.8, 18.2], [8.4, 16.1], [7.7, 21.2], [0.9, 23.4]].map(([a, z]) => [s * a, slope(a, z) - 0.62 + h, z])), DARK, 0.3), 0.16), bar([s * 4.2, slope(4.2, 17.6) - 0.1, 17.6], [s * 4.2, slope(4.2, 21.9) - 0.1, 21.9], 0.42, 0.3, S2), bar([s * 1.2, slope(1.2, 20.6) - 0.1, 20.6], [s * 7.4, slope(7.4, 18.8) - 0.1, 18.8], 0.36, 0.3, S2)]));
  /* the throat: a gun between the halves of the beak */
  body.push(...rim(rod(1.1, 0.9, 6, 0, -0.6, 22.6, GUN, 12), 0.2), rod(1.25, 1.25, 1, 0, -0.6, 27.6, DARK, 12));
  const throat = [[new THREE.BoxGeometry(9.6, 4, 0.8).translate(0, -0.2, 24.9), W1], [new THREE.CircleGeometry(0.8, 12).translate(0, -0.6, 28.7), W1]];
  /* the beak: each half a bevelled wedge, a lip of bright steel, a nostril */
  const beak = [1, -1].map(s => { const R = [[24.4, 7.7, 3.7, -3.7], [27.4, 6.8, 3.2, -3.3], [30.6, 4.4, 2.2, -2.6], [33.4, 1.2, 0.6, -1.4]].map(([z, w, t, l]) => [[0.1, t], [w * 0.62, t - 0.5], [w, (t + l) * 0.5 + 0.4], [w * 0.8, l], [0.1, l]].map(([a, b]) => [s * a, b, z]));
    return dress([...field(rim(skin(R, W1, 0.35), 0.4), 'body'), ...[[27.2, 0.5], [29.8, 0.4]].flatMap(([z, r]) => [box(1.6, 0.4, r, s * (z < 28 ? 4 : 2.8), z < 28 ? 2.8 : 2, z, INK, s * 0.5)]), ...rim(bar([s * 0.9, 3.5, 24.8], [s * 0.6, 1.2, 32], 1.1, 0.7, S3, 0.6), 0.14)]).translate(-s * BEAK[0], -BEAK[1], -BEAK[2]); });

  /* ---------- the tail: twin booms, the slotted stabiliser, fins at its ends; one still in red lead */
  body.push(...both(s => [...rim(tube([[-30, 1.7, 1.7], [-27, 2.2, 2.2], [-16, 2.4, 2.6], [-9, 2.4, 2.6]], s * 14.6, 1, (i, k) => k % 3 ? S3 : S2, 12), 0.3), ...[-24.4, -19.6, -14.8].map(z => [new THREE.TorusGeometry(2.55, 0.26, 5, 16).translate(s * 14.6, 1, z), S1]),
    ...rim(fin(s * 19.2, [[-33.6, 1], [-33.8, 6], [-30.6, 6.6], [-26.4, 2.6], [-26.2, 1]], 0.45, s > 0 ? S3 : LEAD), 0.22), ...rim(box(3.4, 1.7, 5.6, s * 19.4, 1.4, -30.2, S2), 0.22)]),
    ...rim(skin([[0, 0.96], [0.7, 1], [1.6, 0.97]].map(([y, k]) => [[14, -26.8], [18.6, -27.4], [22, -31], [22, -33.6], [-22, -33.6], [-22, -31], [-18.6, -27.4], [-14, -26.8]].map(([a, z]) => [a * k, 0.8 + y, -30 + (z + 30) * k])), (i, k) => i === 1 ? S4 : S2, 0.3), 0.32),
    ...[-7.4, -2.5, 2.5, 7.4].flatMap((a, i) => [...rim(box(3.4, 0.4, 2.6, a, 2.45, -30.2, S1), 0.12), box(2.7, 0.3, 1.9, a, 2.7, -30.2, INK), ...[0, 1].map(j => box(2.7, 0.2, 0.3, a, 2.85, -30.7 + j, i === 1 ? LEAD : S3))]), ...rim(rod(1.4, 1.1, 5, 0, 0.6, -32.6, S1, 10), 0.2));

  /* ---------- the wings: a plate, a spar in front, feathers behind, four engines riding on them, a pair of guns each */
  const engine = (s, a, z0, z1, y, r, bare) => [...rim(tube([[z1, r * 0.5, r * 0.5], [z1 - 1, r * 0.84, r * 0.84], [z1 - 3, r, r], [z0 + 6, r, r], [z0 + 2.4, r * 0.84, r * 0.84]], s * a, y, (i, k) => i === 1 ? S1 : i === 2 && bare ? LEAD : k % 4 === 0 ? S2 : S3, 16), 0.32), ...rim([new THREE.ConeGeometry(r * 0.44, 2, 12).rotateX(PI / 2).translate(s * a, y, z1 + 0.6), DARK], 0.16), box(1.1, 0.3, 1.1, s * a, y + r * 0.86, z1 - 1.6, INK),
    ...rim(rod(r * 0.98, r * 0.82, 3, s * a, y, z0, DARK, 14), 0.26), [new THREE.TorusGeometry(r * 0.8, 0.34, 6, 18).translate(s * a, y, z0 - 0.1), W1, 'hot'], [new THREE.CircleGeometry(r * 0.8, 14).rotateY(PI).translate(s * a, y, z0 - 0.05), W1, 'hot'],
    ...[0, 1, 2].map(i => [new THREE.TorusGeometry(r + 0.08, 0.2, 5, 18).translate(s * a, y, z1 - 4 - i * (z1 - z0 - 9) / 2), S1]), ...(bare ? [0, 1, 2, 3].map(i => box(0.5, 0.5, 3, s * (a - 1.5 + i), y + r * 0.92 - abs(i - 1.5) * 0.3, z1 - 6.6, i % 2 ? YEL : STEEL)) : []), ...rim(cyl(0.5, 0.6, 1.4, s * (a - 1), y + r + 0.2, z0 + 4.6, S1, 1, 1, 8), 0.12)];
  const wing = s => { const at = (a, z, h = 0.9) => [s * a, wingY(a) + h, z], f = s > 0 ? 'wing0' : 'wing1';
    const L = field(rim(skin([[-1.9, 0.95], [-0.9, 1], [0.3, 1], [1, 0.965]].map(([h, k]) => WING.map(([a, z]) => { const X = HINGE + (a - HINGE) * k; return [s * X, wingY(X) + h * (1 - (X - 10) * 0.012), z * k]; })), W1, 0.35), 0.5), f);
    /* the spar in front, plate over plate; the tip's hook */
    const F = [[21.8, 7.6], [27, 6.1], [32, 6]]; for (let i = 0; i < 2; i++) L.push(...rim(bar(at(...F[i], 0), at(...F[i + 1], 0), 1.8, 1.4, i ? S3 : S4, 0.9), 0.18)); L.push(...rim(bar(at(38.6, 5.4, 0), at(46.4, -1.2, 0), 1.7, 1.3, S4, 0.6), 0.18), ...blade(at(44, 0.6, 0.6), at(45.6, -3.4, 0.6), at(47.6, -2.2, 1.6), 0.8, S3));
    /* the feathers: over each point of the rear edge three blades, the middle one longest; the left wing lacks two */
    [[17.2, -5, -11.4, 2.6], [27.4, -5, -12.8, 3], [37, -3.6, -10, 2.8], [43.4, -2.4, -5.4, 2]].forEach(([a, z, tz, w], n) => { for (const [d, k, q] of [[-1, 0.62, 0], [1, 0.66, 1], [0, 1, 2]]) { if (s < 0 && ((n === 1 && q === 1) || (n === 2 && q === 0))) { L.push(bar(at(a + d * w * 0.7, z, 0.6), at(a + d * w * 0.8, z + (tz - z) * 0.7, 0.4), 0.5, 0.4, LEAD)); continue; } const X = a + d * w * 0.8; L.push(...blade(at(X - w * 0.62, z + 0.6, 1.1 + q * 0.12), at(X + w * 0.62, z + 0.6, 1.1 + q * 0.12), at(X + d * 0.5, z + (tz - z) * k, 0.8), 0.7, [S3, S2, S4][q])); if (q === 2) L.push(bar(at(X, z + 0.4, 1.3), at(X, z + (tz - z) * 0.8, 1), 0.5, 0.35, S1, 0.5)); } });
    /* ribs, a small turret's ring with nothing in it */
    L.push(bar(at(21.6, 6.6), at(21.6, -4.6), 0.7, 0.4, S1), bar(at(31, 5.4), at(31, -4), 0.7, 0.35, S1), ...rim(cyl(2.7, 3, 0.8, s * 25.4, wingY(25.4) + 1, -1.4, S1, 1, 1, 18), 0.18), cyl(2, 2, 0.2, s * 25.4, wingY(25.4) + 1.42, -1.4, INK, 1, 1, 16), box(0.4, 0.3, 4.4, s * 25.4, wingY(25.4) + 1.5, -1.4, S3, 0.7), ...(s < 0 ? [box(3, 0.3, 2, -13.4, 2.1, -4, ZINC)] : []));
    L.push(...engine(s, 35.2, -4, 13.4, 1.4, 3.3, s < 0), ...engine(s, 19.8, -9.6, 13.4, -3.4, 2.7, false), ...rim(box(3, 1.6, 5, s * 28.9, 0, 6.6, S1), 0.2), ...[-0.75, 0.75].flatMap(d => [...rim(rod(0.55, 0.48, 5.2, s * 28.9 + d, 0, 7.4, GUN, 9), 0.12), rod(0.68, 0.68, 1, s * 28.9 + d, 0, 11.8, DARK, 9)]));
    return dress(L).translate(-s * HINGE, 0, 0); };

  /* ---------- on the ground: the undercarriage; steps to the wings, a fuel cart, its hose, a trestle of tools (nose along +z here too) */
  const leg = (a, z, r) => [...rim(box(1.3, 6, 1.3, a, -6, z, S2), 0.18), ...both(s => [...rim(axle(r, 1.4, a + s * 1.5, -10 + r, z, RUBBER, 16), 0.18), axle(r * 0.45, 1.6, a + s * 1.5, -10 + r, z, S4, 10)])];
  const gear = [...both(s => leg(s * 14.6, -2, 2.1)), ...leg(0, 17, 1.7)];
  const steps = s => { const L = []; for (let i = 0; i < 6; i++) L.push(...rim(box(5, 0.5, 1.6, s * 27.5, 1.2 + i * 1.5, -28.6 + i * 1.7, i % 2 ? S2 : S3), 0.12)); for (const d of [-2.5, 2.5]) L.push(...rim(skin([[0, -29.6], [9.2, -19.6]].map(([y, z]) => [[-0.25, y], [0.25, y], [0.25, y + 1], [-0.25, y + 1]].map(([a, b]) => [s * 27.5 + d + a, b, z])), YEL, 0.3), 0.14), box(0.4, 8.6, 0.4, s * 27.5 + d, 4.4, -20, YEL), ...[0, 1].map(j => box(0.3, 4, 0.3, s * 27.5 + d, 6 + j * 4.4, -25.6 + j * 5.2, YEL))); L.push(...[-1, 1].map(d => axle(0.9, 0.5, s * 27.5 + d * 2.9, 0.9, -28, RUBBER, 10))); return L; };
  const hose = [[-3, 2.2, -47], [-9, 0.6, -45.4], [-15.6, 0.5, -41], [-15, 0.5, -35], [-9, 0.7, -31], [-7.6, 3, -26.6], [-7, 6.4, -24.2]];
  const dock = [...steps(1), ...steps(-1), ...rim(rod(3, 3, 11, 5, 4.6, -52, ZINC, 16), 0.3), ...[-50, -47, -44].map(z => [new THREE.TorusGeometry(3.05, 0.25, 5, 16).translate(5, 4.6, z), S1]), ...rim(box(6.4, 1, 13, 5, 1.8, -46.6, S1), 0.2), ...[-50.6, -43].flatMap(z => both(s => axle(1.3, 0.9, 5 + s * 3.4, 1.3, z, RUBBER, 12))), ...rim(box(3, 2.4, 2, -0.6, 3, -47.4, S2), 0.18),
    ...rim(box(6, 0.5, 3, -30, 3.4, -36, S3), 0.16), ...both(s => box(0.4, 3.2, 2.4, -30 + s * 2.4, 1.6, -36, S1)), box(1.6, 0.8, 1, -31, 4, -36, LEAD), box(2.2, 0.4, 0.4, -28.6, 3.9, -36.4, STEEL, 0.5)];
  return { body: dress(body), wings: [1, -1].map(wing), beak, throat: merge(throat), eyes, gear: dress(gear), dock: dress(dock), hose: merge([[new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hose.map(p => new THREE.Vector3(...p))), 40, 0.42, 6), RUBBER]]), flames: [[19.8, -3.4, -9.8, 1.8], [35.2, 1.4, -4.2, 2]], mats: { skin: mat(), hit: mat({ color: 0xffe6c4, emissiveMap: null, emissive: 0x8a8272 }) } };
}
