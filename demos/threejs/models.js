/* Three.js demo: the models built by hand (used by main.js), each in the form of main.js's kits, in place of the ones lofted from the game's sprites.
   Each keeps its sprite's outline, size (1 unit = 1 game pixel), colours and pivot, nose or bow at +z, so aim, hits and shadows stay as they were:
     fighterKit(leader)   the fighter, and its leader (red nose, gold spine, white wingtips)
     tankKit()            the tank: running tracks (a striped belt, two frames), hull and wheels, turret and gun
     truckKit()           the truck: canvas over its hoops, cab, bonnet
     shipKit(K)           the PT boat and the destroyer: replaces the lofted parts in main.js's kit K
   Colours are vertex colours; a model's dark outline (rim) is part of its geometry: a slightly larger shell seen from inside, so no extra draw. */
import * as THREE from 'three';

const { PI, sin, cos, min, max, abs, pow, sqrt, hypot, round } = Math;
export const lin = h => new THREE.Color(h).toArray();
const INK = lin(0x120e1a), DARK = lin(0x17171b), GLASS = lin(0x3f79ad), GLINT = lin(0x8cc0e0), WHITE = lin(0xf2f0e6), GUN = lin(0x3a3b42), STEEL = lin(0x767a84);

/* ---------- parts: [geometry, colour] (a geometry with its own colours keeps them) */
export function merge(list) {
  const pos = [], nor = [], col = [];
  for (let [g, c] of list) { g = g.index ? g.toNonIndexed() : g; if (!g.attributes.normal) g.computeVertexNormals(); const n = g.attributes.position.count; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); if (g.attributes.color) col.push(...g.attributes.color.array); else for (let i = 0; i < n; i++) col.push(...c); g.dispose(); }
  return raw(pos, col, nor);
}
function raw(pos, col, nor) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); else g.computeVertexNormals(); return g;
}
const box = (w, h, l, x, y, z, c, ry = 0, rx = 0) => [new THREE.BoxGeometry(w, h, l).rotateX(rx).rotateY(ry).translate(x, y, z), c];
const cyl = (r0, r1, h, x, y, z, c, sx = 1, sz = 1, n = 14) => [new THREE.CylinderGeometry(r0, r1, h, n).scale(sx, 1, sz).translate(x, y, z), c];   /* standing, r0 its top */
const rod = (r0, r1, l, x, y, z, c, n = 10) => [new THREE.CylinderGeometry(r1, r0, l, n).rotateX(PI / 2).translate(x, y, z + l / 2), c];              /* lying, from z forward */
const axle = (r, l, x, y, z, c, n = 12) => [new THREE.CylinderGeometry(r, r, l, n).rotateZ(PI / 2).translate(x, y, z), c];                          /* lying across */
const key = (p, i) => round(p[i] * 50) + ',' + round(p[i + 1] * 50) + ',' + round(p[i + 2] * 50);
/* normals averaged over the faces that meet at less than `crease` (radians): round things round, edges sharp */
function smooth(g, crease = 0.75) {
  const p = g.attributes.position.array, n = p.length / 9, F = [], at = new Map(), k = cos(crease), out = new Float32Array(p.length), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < n; i++) { const o = i * 9; a.fromArray(p, o); b.fromArray(p, o + 3).sub(a); c.fromArray(p, o + 6).sub(a); b.cross(c); const l = b.length() || 1; F.push([b.x, b.y, b.z, l]); for (let v = 0; v < 3; v++) { const q = key(p, o + v * 3); if (!at.has(q)) at.set(q, []); at.get(q).push(i); } }
  for (let i = 0; i < n; i++) for (let v = 0; v < 3; v++) { const o = i * 9 + v * 3, f = F[i]; let x = 0, y = 0, z = 0; for (const j of at.get(key(p, o))) { const q = F[j]; if (f[0] * q[0] + f[1] * q[1] + f[2] * q[2] >= k * f[3] * q[3]) { x += q[0]; y += q[1]; z += q[2]; } } const l = hypot(x, y, z) || 1; out[o] = x / l; out[o + 1] = y / l; out[o + 2] = z / l; }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3)); return g;
}
/* the dark outline of a closed part: the part, `t` larger all round, turned inside out */
function rim([g, c], t = 0.45) {
  t *= 1.7; /* (seen from flying height: about the game's own one-pixel outline) */
  g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position.array, s = smooth(raw(p.slice()), 3.2).attributes.normal.array, pos = [], nor = [];
  for (let i = 0; i < p.length; i += 9) for (const v of [0, 6, 3]) { const o = i + v; pos.push(p[o] + s[o] * t, p[o + 1] + s[o + 1] * t, p[o + 2] + s[o + 2] * t); nor.push(-s[o], -s[o + 1], -s[o + 2]); }
  return [[g, c], [raw(pos, null, nor), INK]];
}
/* a skin over rings of points (same number each, closed), capped at both ends; colour: a function of (ring, side) or one for all */
function skin(rings, colour, crease) {
  const pos = [], col = [], C = typeof colour === 'function' ? colour : () => colour, n = rings[0].length, tri = (a, b, d, k) => { pos.push(...a, ...b, ...d); col.push(...k, ...k, ...k); };
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < n; k++) { const A = rings[i], B = rings[i + 1], j = (k + 1) % n, c = C(i, k); tri(A[k], B[k], B[j], c); tri(A[k], B[j], A[j], c); }
  const E = rings.length - 1; for (let k = 1; k + 1 < n; k++) { tri(rings[0][0], rings[0][k], rings[0][k + 1], C(0, 0)); tri(rings[E][0], rings[E][k + 1], rings[E][k], C(E - 1, 0)); }
  let vol = 0; for (let i = 0; i < pos.length; i += 9) { const [a, b, c, d, e, f, g, h, k] = pos.slice(i, i + 9); vol += a * (e * k - f * h) - b * (d * k - f * g) + c * (d * h - e * g); }
  if (vol < 0) for (let i = 0; i < pos.length; i += 9) for (let v = 0; v < 3; v++) { const q = pos[i + 3 + v]; pos[i + 3 + v] = pos[i + 6 + v]; pos[i + 6 + v] = q; } /* (always outside out) */
  return [smooth(raw(pos, col), crease), null];
}
/* between two outlines ([x, z] each): sides sloped as they differ, a flat top */
const solid = (lo, y0, hi, y1, side, top) => { const [g] = skin([lo.map(([x, z]) => [x, y0, z]), hi.map(([x, z]) => [x, y1, z])], side, 0.3), p = g.attributes.position.array, c = g.attributes.color.array; for (let i = 0; i < p.length; i += 9) if (p[i + 1] === y1 && p[i + 4] === y1 && p[i + 7] === y1) for (let v = 0; v < 9; v++) c[i + v] = top[v % 3]; return [g, side]; };
const paint = (o = {}) => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 0.65, metalness: 0.12, envMapIntensity: 0.45, shadowSide: THREE.FrontSide }, o)); /* (shadowSide: the outline's shell must not shade the model in it) */
const hitMat = () => new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.8 });
const both = f => [1, -1].flatMap(s => { const q = f(s); return q.length && !Array.isArray(q[0]) ? [q] : q; }); /* (one part or a list of them, on either side) */
/* the game's cross: a white field, black bars, lying on a surface at (x, y, z) */
const cross = (x, y, z, s) => [box(s, 0.12, s * 0.62, x, y, z, WHITE), box(s * 0.62, 0.12, s, x, y, z, WHITE), box(s * 1.02, 0.14, s * 0.24, x, y + 0.02, z, DARK), box(s * 0.24, 0.14, s * 1.02, x, y + 0.02, z, DARK)];

/* ---------- the fighter */
export function fighterKit(leader) {
  const G = lin(0x4e7048), G2 = lin(0x365238), BELLY = lin(0x8a9a96), W1 = lin(0x7e8e86), W2 = lin(0x5e6c68), PALE = lin(0xa0b0a4), YEL = lin(0xf0c63c), RED = lin(0xb8241c), GOLD = lin(0x946a10), Y = 1.9;
  const nose = leader ? RED : YEL, tipC = leader ? WHITE : YEL;
  /* the fuselage: rings from the tail to the cowling */
  const R = [[-12.3, 0.35, 0.6, 0.6], [-10, 0.75, 0.95, 0.45], [-7, 1.2, 1.35, 0.25], [-4, 1.75, 1.8, 0.1], [-1, 2.2, 2.2, 0], [2, 2.4, 2.3, 0], [5, 2.5, 2.3, -0.05], [6.8, 2.5, 2.25, -0.1], [7.9, 2.35, 2.1, -0.1], [8.6, 1.9, 1.75, -0.1]], N = 12;
  const rings = R.map(([z, w, h, y]) => Array.from({ length: N }, (_, k) => { const a = (k + 0.5) / N * 2 * PI; return [cos(a) * w, Y + y + sin(a) * h, z]; }));
  const fus = skin(rings, (i, k) => { const up = sin((k + 1) / N * 2 * PI); if (i === 7 || (leader && i === 8)) return nose; if (i === 8) return STEEL; if (up < -0.3) return BELLY; if (leader && i < 4 && up > 0.8) return GOLD; return (i * 5 + k * 3) % 7 < 3 ? G2 : G; }, 1.1);
  /* a wing (or tailplane): sections from the root to the tip, [x, front z, back z, thickness, height] */
  const wing = (S, sd, colour) => skin(S.map(([x, f, b, t, y]) => [[f, 0], [f - (f - b) * 0.12, 0.42], [f - (f - b) * 0.38, 0.6], [f - (f - b) * 0.72, 0.36], [b, 0], [f - (f - b) * 0.4, -0.4]].map(([z, q]) => [sd * x, y + q * t, z])), colour, 0.9);
  const WS = [[0.6, 4.3, -4.4, 1.7, 1.1], [4.4, 4.2, -4, 1.45, 1.25], [7.6, 3.9, -3.5, 1.15, 1.4], [10.2, 3.3, -2.8, 0.85, 1.55], [12.2, 2.4, -1.9, 0.6, 1.65], [13.4, 1.1, -0.8, 0.3, 1.7]];
  const top = x => { let i = 1; while (i < WS.length - 1 && WS[i][0] < x) i++; const a = WS[i - 1], b = WS[i], t = (x - a[0]) / (b[0] - a[0]); return a[4] + (b[4] - a[4]) * t + 0.6 * (a[3] + (b[3] - a[3]) * t); };
  const parts = [...rim(fus, 0.4)];
  for (const sd of [1, -1]) {
    parts.push(...rim(wing(WS, sd, (i, k) => i >= 4 ? tipC : k > 3 ? BELLY : i === 0 ? (k < 2 ? G : G2) : i === 3 ? (k < 2 ? G : W2) : (i + (sd > 0 ? 1 : 0)) % 2 ? (k === 1 || k === 2 ? W1 : W2) : (k === 2 ? W2 : W1)), 0.45));
    parts.push(...rim(wing([[0.3, -7.4, -11.2, 0.8, 2.6], [3.6, -7.7, -11, 0.6, 2.65], [5.3, -8.4, -10.6, 0.3, 2.7]], sd, (i, k) => k > 3 ? BELLY : k === 3 ? W2 : i ? PALE : W1), 0.4));
    parts.push(...cross(sd * 8.6, top(8.6) + 0.03, 0.4, 4.6), box(3.6, 0.1, 0.16, sd * 4.9, top(4.9) - 0.36, -2.5, INK), box(0.16, 0.1, 1.5, sd * 6.6, top(6.6) - 0.3, -2.9, INK),
      rod(0.28, 0.22, 2.2, sd * 5.4, 1.35, 3.6, GUN, 6), ...[5.4, 4.4, 3.4].map(z => box(0.6, 0.4, 0.65, sd * 2.45, Y + 0.45, z, DARK)));
  }
  parts.push(...rim(skin([[0, 0.24], [2.6, 0.16]].map(([h, t], i) => [[-7.6 - i * 2, 0], [-9.4 - i * 0.6, t], [-11.9, 0], [-9.4 - i * 0.6, -t]].map(([z, x]) => [x, Y + 1.1 + h, z])), leader ? GOLD : G2, 0.5), 0.3)); /* (the fin) */
  /* the canopy: glass with its frames; the spinner */
  const can = new THREE.SphereGeometry(1, 10, 6, 0, 2 * PI, 0, PI / 2); parts.push([can.scale(1.35, 1.75, 3.1).translate(0, Y + 1.6, -0.6), GLASS], box(0.8, 0.12, 1.5, 0, Y + 3.32, -0.4, GLINT), box(0.22, 0.16, 5.4, 0, Y + 3.3, -0.6, INK), ...[0.9, -1.4].map(z => [new THREE.TorusGeometry(1, 0.1, 4, 10, PI).scale(1.36, 1.74, 1).translate(0, Y + 1.55, z), INK]));
  parts.push([new THREE.CylinderGeometry(0.25, 1.35, 2.2, 10).rotateX(PI / 2).translate(0, Y - 0.1, 9.6), leader ? RED : PALE]);
  const mat = paint({ emissive: 0x5a6a5c, emissiveIntensity: 0 }), matHit = paint({ emissive: 0xffffff, emissiveIntensity: 0.9 });
  return { geo: merge(parts), mat, matHit, pg: new THREE.CircleGeometry(4.3, 16).toNonIndexed().translate(0, Y - 0.1, 9.3), tip: 11 };
}

/* ---------- the tank */
let beltTex = null;
function belts() { /* the tracks: a belt of links round the wheels, the texture along it; two frames, half a link apart */
  if (!beltTex) { const c = document.createElement('canvas'); c.width = 4; c.height = 16; const x = c.getContext('2d'); x.fillStyle = '#131316'; x.fillRect(0, 0, 4, 16); x.fillStyle = '#3a3b41'; x.fillRect(0, 2, 4, 7); x.fillStyle = '#54565e'; x.fillRect(0, 3, 4, 2);
    beltTex = [0, 0.5].map(o => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.offset.y = o; return t; }); }
  const L = [], arc = (z, y, r, a0, a1, n) => { for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; L.push([z + cos(a) * r, y + sin(a) * r]); } };
  arc(9.6, 2.35, 2.05, -0.9, PI / 2, 5); arc(-9.6, 2.35, 2.05, PI / 2, PI + 0.9, 5); arc(-7.4, 1.4, 1.35, PI + 0.9, 1.5 * PI, 2); arc(7.4, 1.4, 1.35, -PI / 2, -0.9, 2);
  const pos = [], uv = [], len = []; let s = 0; for (let i = 0; i <= L.length; i++) { len.push(s); const a = L[i % L.length], b = L[(i + 1) % L.length]; s += hypot(b[0] - a[0], b[1] - a[1]); } const per = round(s / 1.7) / len[L.length];
  for (const sd of [1, -1]) { const xo = sd * 9, xi = sd * 5.7, q = (a, b, c, d, u) => { const T = sd > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c], U = sd > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]; T.forEach((v, i) => { pos.push(...v); uv.push(...u[U[i]]); }); };
    for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length], v0 = len[i] * per, v1 = len[i + 1] * per; q([xi, a[1], a[0]], [xi, b[1], b[0]], [xo, b[1], b[0]], [xo, a[1], a[0]], [[0, v0], [0, v1], [1, v1], [1, v0]]);
      const k = 0.88, m = p => [p[0] * k, 2.1 + (p[1] - 2.1) * 0.8], A = m(a), B = m(b); q([xo, a[1], a[0]], [xo, b[1], b[0]], [xo, B[1], B[0]], [xo, A[1], A[0]], [[0, 0.02], [0, 0.02], [0, 0.02], [0, 0.02]]); } }
  const g = smooth(raw(pos), 0.9); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}
export function tankKit() {
  const S1 = lin(0xb09858), S2 = lin(0xd4c08a), S3 = lin(0x86703e), S4 = lin(0x5c4a26), WOOD = lin(0x7a5630), DECK = 7.2;
  /* the hull: side profile front to back, across its width; above the tracks a little wider */
  const prof = (w, P) => skin([-w, w].map(x => P.map(([z, y]) => [x, y, z])), S1, 0.3);
  const tint = ([g]) => { const p = g.attributes.position.array, n = g.attributes.normal.array, c = g.attributes.color.array; for (let i = 0; i < p.length; i += 9) { const k = n[i + 1] > 0.95 ? (p[i + 2] + p[i + 5] + p[i + 8] > 9 ? S2 : S1) : n[i + 1] > 0.4 ? S2 : n[i + 1] > -0.2 ? S3 : S4; for (let v = 0; v < 9; v++) c[i + v] = k[v % 3]; } return [g, S1]; };
  const body = [...rim(tint(prof(5.6, [[11.6, 3.4], [8.2, 5.9], [6.4, 6.3], [5.4, DECK], [-10.4, DECK - 0.1], [-11.7, 6], [-11.4, 2.4], [-9, 1.4], [9, 1.4], [11, 2.2]])), 0.45), ...both(s => rim(box(1.3, 0.35, 21.4, s * 6.1, 4.75, -0.2, S1), 0.3))];
  for (let i = 0; i < 6; i++) body.push(box(3.6, 0.2, 0.42, 2.4, DECK, -9.6 + i * 0.85, DARK), box(3.6, 0.2, 0.42, -2.4, DECK, -9.6 + i * 0.85, DARK)); /* (the engine's grilles) */
  body.push(box(9.8, 0.12, 0.2, 0, DECK, -4.3, S4), box(0.2, 0.12, 5.4, 0, DECK, -7.3, S4), ...both(s => [box(2.4, 0.3, 1.9, s * 3, 6.4, 7.2, S1, 0, 0.12), box(1.5, 0.35, 0.3, s * 3, 6.55, 8.2, DARK, 0, 0.3), axle(0.75, 0.8, s * 4.6, 6.3, 9.5, S3, 8), box(0.9, 0.7, 0.2, s * 4.6, 6.3, 10.2, lin(0xe8dca0))]),
    rod(0.7, 0.7, 7.4, 0, 6.2, -12.4, DARK, 10), box(5.8, 0.5, 1.5, 0, 5, 10, GUN, 0, 0.64), ...[-2, 0, 2].map(x => box(0.25, 0.7, 1.7, x, 5.05, 10.05, DARK, 0, 0.64)), /* (the exhaust's place, spare links on the glacis) */
    box(0.45, 0.45, 7, 6.2, 5.2, 1.6, WOOD), box(1.2, 0.35, 1.3, 6.2, 5.2, 5.5, STEEL), box(1, 1.2, 2, -6.2, 5.5, -7, S3), box(1, 1.2, 2, -6.2, 5.5, -4.7, S3), box(0.35, 0.35, 5, -6.2, 5.1, 2.5, STEEL));
  body[body.findIndex(q => q[1] === DARK && q[0].type === 'CylinderGeometry')] = axle(0.85, 7, 0, 5.2, -12.2, S4, 10); /* (the exhaust lies across the back) */
  /* the wheels on the outside of each track */
  for (const s of [1, -1]) { for (let i = 0; i < 6; i++) { const z = -7 + i * 2.8; body.push(axle(1.32, 0.5, s * 8.95, 1.6, z, DARK, 12), axle(0.95, 0.7, s * 8.95, 1.6, z, S1, 10), axle(0.35, 0.9, s * 8.95, 1.6, z, S4, 6)); } for (const z of [9.6, -9.6]) body.push(axle(1.55, 0.5, s * 8.9, 2.35, z, S3, 10), axle(0.6, 0.8, s * 8.9, 2.35, z, S1, 8)); }
  /* the turret (its own origin at the ring): a faceted horseshoe, the stowage bin behind, cupola, hatch, mantlet and the long gun */
  const lo = [[-3.6, 4.9], [3.6, 4.9], [5.6, 2], [5.6, -4], [4, -6.6], [-4, -6.6], [-5.6, -4], [-5.6, 2]], hi = lo.map(([x, z]) => [x * 0.8, z > 3 ? 3.7 : z < -5 ? -6 : z * 0.95]), tur = [cyl(5, 5.2, 0.5, 0, 0.2, -0.8, S4, 1, 1, 18), ...rim(solid(lo, 0.4, hi, 3.7, S1, S2), 0.45), ...rim(box(6.6, 2.2, 2.2, 0, 1.9, -7.5, S3), 0.35)];
  tur.push(cyl(1.6, 1.8, 1.1, -1.9, 4.2, -3.2, S1), cyl(1.15, 1.15, 0.2, -1.9, 4.8, -3.2, S3, 1, 1, 12), ...Array.from({ length: 6 }, (_, i) => box(0.7, 0.4, 0.3, -1.9 + sin(i * PI / 3) * 1.65, 4.3, -3.2 + cos(i * PI / 3) * 1.65, DARK, i * PI / 3)),
    box(2, 0.25, 2.2, 2.1, 3.8, -2.6, S1), box(0.25, 0.3, 2.2, 2.1, 3.85, -2.6, S4), cyl(0.55, 0.65, 0.5, 1.5, 3.9, 1.6, S3, 1, 1, 8), box(0.18, 0.1, 5.2, 0, 3.72, 0.4, S3), ...both(s => [0, 1].map(i => rod(0.38, 0.38, 1.2, s * 5, 2.7 + i * 0.1, 1 + i * 0.95, GUN, 6))),
    box(5.4, 2.5, 1.3, 0, 1.9, 4.8, S3), rod(1.65, 1.4, 2.2, 0, 1.9, 5, S1, 12), ...rim(rod(1.15, 0.95, 7.6, 0, 1.9, 6.6, GUN, 12), 0.25), ...rim(rod(1.45, 1.45, 2.4, 0, 1.9, 13.9, GUN, 12), 0.25), box(3.5, 1, 0.55, 0, 1.9, 15.1, DARK), rod(0.8, 0.8, 0.12, 0, 1.9, 16.5, DARK, 10), rod(0.3, 0.3, 2.2, 1.9, 2.1, 5.3, GUN, 6));
  const mk = t => new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, metalness: 0.2, envMapIntensity: 0.35 }), hull = belts(), mat = paint({ roughness: 0.75 });
  return { hull, hullMat: beltTex.map(mk), wheels: merge(body), wheelMat: mat, tur: merge(tur), turMat: mat, gun: null, cupola: null, body: mat, hit: hitMat(), deck: DECK, under: 0, len: 24, guns: [{ x: 0, z0: 5, z1: 16.4, r: 1.15 }] };
}

/* ---------- the truck */
export function truckKit() {
  const C1 = lin(0x878767), C2 = lin(0x6a6a51), C3 = lin(0x4b4b35), P1 = lin(0x9ea670), P2 = lin(0x77824e), P3 = lin(0x56603a), WOOD = lin(0x7c6844), W2 = lin(0x5e4e34), LAMP = lin(0xffe89a), UP = 2.2; /* (the body's own origin is UP above the ground) */
  const arch = (w, y0, h, z) => { const p = [[w, y0, z]]; for (let i = 0; i <= 8; i++) { const a = i / 8 * PI, c = cos(a), s = sin(a); p.push([w * Math.sign(c) * pow(abs(c), 0.55), y0 + h * (0.45 + 0.55 * pow(s, 0.7)), z]); } p.push([-w, y0, z]); return p; };
  /* the canvas: hoops standing out, the cloth sagging between them */
  const Z = [], n = 5, z0 = -12.4, z1 = 2; for (let i = 0; i <= n * 2; i++) Z.push([z0 + (z1 - z0) * i / (n * 2), i % 2]);
  const tarp = skin(Z.map(([z, sag]) => arch(sag ? 4.75 : 5.1, 2.1, sag ? 6.2 : 6.75, z)), (i, k) => k > 3 && k < 6 ? (i % 2 ? C1 : C2) : i % 4 === 0 || i % 4 === 3 ? C2 : C1, 0.5), parts = [...rim(tarp, 0.45)];
  for (let i = 0; i <= n; i++) { const z = z0 + (z1 - z0) * i / n; parts.push(box(6.6, 0.16, 0.4, 0, 8.86, z + (i ? -0.1 : 0.2), C3)); }
  parts.push(box(6.4, 4.2, 0.2, 0, 4.7, -12.75, DARK), ...rim(box(10, 1.7, 14.6, 0, 1.2, -5.2, WOOD), 0.4), ...both(s => [-10, -6.2, -2.4, 1.2].map(z => box(0.3, 1.9, 0.5, s * 5.15, 1.2, z, W2))), ...both(s => [box(0.12, 0.2, 14.2, s * 5.08, 1.2, -5.2, W2)]), box(7.4, 1.2, 0.3, 0, 1.2, -12.7, W2), ...both(s => box(0.8, 0.5, 0.2, s * 4.2, 0.5, -12.8, lin(0xb8241c))));
  /* the cab: doors, a rounded roof, split windscreen; the bonnet, its louvres and grille; wings over the front wheels, lamps, bumper, spare wheel */
  parts.push(...rim(solid([[-4.7, 7.3], [4.7, 7.3], [4.8, 2.4], [-4.8, 2.4]], 0.2, [[-4.6, 7.1], [4.6, 7.1], [4.7, 2.4], [-4.7, 2.4]], 3.8, P2, P2), 0.4), ...rim(solid([[-4.6, 7.1], [4.6, 7.1], [4.7, 2.4], [-4.7, 2.4]], 3.8, [[-3.9, 5.9], [3.9, 5.9], [4, 2.7], [-4, 2.7]], 6.7, P2, P1), 0.4),
    ...both(s => [box(3.5, 1.9, 0.14, s * 2.05, 5.25, 6.65, GLINT, 0, -0.42), box(0.14, 1.6, 2.3, s * 4.42, 5.2, 4.6, GLASS, 0), box(0.7, 0.9, 0.2, s * 5.4, 4.9, 6.6, DARK), box(0.14, 0.14, 1, s * 4.75, 3, 3.6, DARK)]), box(5.6, 0.14, 2.2, 0, 6.76, 4.3, P2), box(2, 0.2, 1.4, 0, 6.85, 4.3, P3));
  const hood = z => [[3.3, 0.4, z], [3.35, 2.6, z], [2.5, 3.6, z], [0, 3.95, z], [-2.5, 3.6, z], [-3.35, 2.6, z], [-3.3, 0.4, z]];
  parts.push(...rim(skin([hood(7), hood(12.2).map(([x, y, z]) => [x * 0.86, y * 0.93, z])], (i, k) => k === 2 || k === 3 ? P1 : P2, 0.35), 0.4), box(0.16, 0.12, 5, 0, 3.85, 9.6, P3, 0, 0.05), ...both(s => [8.4, 9.3, 10.2].map(z => box(0.2, 1.1, 0.35, s * 3.15, 1.9, z, P3))), box(4.2, 2.6, 0.25, 0, 2, 12.45, DARK), ...[-1.4, -0.7, 0, 0.7, 1.4].map(x => box(0.2, 2.5, 0.2, x, 2, 12.6, STEEL)),
    ...both(s => [...rim(skin([-3.3, -2.4, -0.9, 0.9, 2.4, 3.3].map((z, i) => { const y = [0.2, 1.5, 2.3, 2.3, 1.5, 0.3][i]; return [[s * 3.2, y - 0.5, 7.5 + z], [s * 5.9, y - 0.5, 7.5 + z], [s * 5.9, y - 0.1, 7.5 + z], [s * 3.2, y + 0.1, 7.5 + z]]; }), P2, 0.7), 0.35), cyl(0.85, 0.7, 1.1, s * 4.5, 2.2, 11.6, P3, 1, 1, 10), rod(0.85, 0.85, 0.7, s * 4.5, 2.35, 11.75, LAMP, 10), box(0.7, 0.6, 2.4, s * 3, -0.2, 11.9, GUN)]), box(10.4, 0.9, 0.7, 0, 0, 12.9, GUN));
  /* the wheels, and the frame under it all (standing on the ground: they do not bounce with the body) */
  const run = [box(2.2, 1, 22, 0, 2, -0.4, DARK), ...[-5.6, 7.5].flatMap(z => [axle(0.4, 10, 0, 2.3, z, DARK, 6), ...both(s => [axle(2.35, 1.7, s * 5.2, 2.35, z, DARK, 16), axle(1.25, 1.85, s * 5.2, 2.35, z, P2, 10), axle(0.5, 2.05, s * 5.2, 2.35, z, P3, 6)])]), box(1.6, 1.5, 3, 4.6, 2.1, -0.6, P3), box(1.6, 1.2, 2.2, -4.6, 2.1, -0.6, P3)];
  const mat = paint({ roughness: 0.8, metalness: 0.06 });
  return { key: 'truck', R: { clear: UP }, L: 26, hit: hitMat(), body: merge(parts), bodyMat: mat, tyres: merge(run), tyreMat: mat, hubs: null, chassis: null, gun: null, lift: UP };
}

/* ---------- the PT boat and the destroyer */
const N = { side: lin(0x737c82), low: lin(0x4f585e), keel: lin(0x55302c), edge: lin(0xa9b0b3), wood: lin(0x9c8557), wood2: lin(0x86704a), steel: lin(0x626b71), house: lin(0x9aa2a5), roof: lin(0x858e92), tur: lin(0x7a8488), turTop: lin(0x959ea1), brass: lin(0xa08a4a), white: lin(0xd2d4d0), red: lin(0x8a3428) };
/* a barrel: its sleeve, the tube, the muzzle's ring and bore */
const barrel = (x, y, z, l, r) => [rod(r * 1.45, r * 1.3, l * 0.3, x, y, z, N.tur), rod(r, r * 0.86, l, x, y, z, GUN), rod(r * 1.15, r * 1.15, l * 0.1, x, y, z + l * 0.93, GUN), rod(r * 0.6, r * 0.6, 0.1, x, y, z + l * 1.03, DARK)];
function gunhouse() { /* the destroyer's: faceted, sloped, on its ring */
  const lo = [[-3.6, 4.4], [3.6, 4.4], [5, 1.6], [4.6, -4], [2.6, -5.4], [-2.6, -5.4], [-4.6, -4], [-5, 1.6]], hi = lo.map(([x, z]) => [x * 0.78, z > 0 ? z * 0.56 : z * 0.88]);
  return merge([cyl(4.6, 4.9, 0.8, 0, 0.4, -0.3, N.low, 1, 1, 24), ...rim(solid(lo, 0.7, hi, 3.7, N.tur, N.turTop), 0.4), box(1.5, 0.45, 1.5, 1.6, 3.85, -2.6, N.roof), cyl(0.7, 0.8, 0.6, -1.7, 3.95, -2, N.house, 1, 1, 10), box(7.6, 0.55, 0.8, 0, 3.6, -3.9, N.low), ...both(s => box(0.5, 0.5, 0.7, s * 4.1, 3, -3.9, DARK)), ...both(s => barrel(s * 2.1, 1.9, 3.1, 10.8, 0.9))]);
}
function twinMount() { /* the PT boat's: an open mount behind a sloped shield, the gunner's seat, ammunition boxes */
  const plate = (a, b, c, d, k) => skin([[a, b, c, d], [a, b, c, d].map(([x, y, z]) => [x * 0.93, y, z - 0.28])], k, 0.3);
  return merge([cyl(2.6, 2.9, 0.6, 0, 0.3, 0, N.low, 1, 1, 20), cyl(1.3, 1.6, 1.2, 0, 1, -0.2, N.steel, 1, 1, 12), box(3.6, 1.5, 2.6, 0, 1.6, 0.6, GUN), plate([-3, 0.4, 2.4], [3, 0.4, 2.4], [2.5, 3.2, 1.3], [-2.5, 3.2, 1.3], N.turTop),
    ...both(s => [plate([s * 3, 0.4, 2.4], [s * 3.6, 0.4, -1.2], [s * 3, 2.9, -1.2], [s * 2.5, 3.2, 1.3], N.tur), box(0.9, 0.9, 1.2, s * 2.3, 1.6, -0.4, N.brass)]), box(5.4, 0.35, 0.5, 0, 3.2, 1.2, INK), box(1.5, 0.3, 1.2, 0, 1.5, -2.2, DARK), box(1.5, 1.1, 0.3, 0, 2, -2.8, DARK), ...both(s => barrel(s * 1.5, 1.7, 1.7, 8.4, 0.85))]);
}
/* a hull: a cross-section a row from the deck's middle to the keel; half its width at u (-1 stern to 1 bow) */
function shipHull(HL, HW, dk, sheer, o) {
  const half = u => HW * (u > o.sh ? pow(max(0, 1 - pow((u - o.sh) / (1 - o.sh), 1.75)), 0.85) : u < -0.72 ? 1 - o.tuck * pow((-0.72 - u) / 0.28, 2) : 1);
  const deckY = z => { const f = (z / HL + 1) / 2; return dk + (f > 0.55 ? sheer * pow((f - 0.55) / 0.45, 2) : 0); }, E = o.ink;
  const sec = z => { const w = half(z / HL), y = deckY(z); return [[0, y], [max(0, w - E - 1), y], [max(0, w - E - 0.85), y + 0.55], [max(0, w - E), y + 0.6], [w, y + 0.35], [w * 0.97, y * 0.5 + 0.2], [w * 0.92, 0.5], [w * 0.9, 0], [w * 0.55, -1.6], [0, -2]]; };
  const K = [null, N.edge, N.edge, INK, N.side, N.side, N.low, N.keel, N.keel], pos = [], col = [], quad = (a, b, c, d, k) => { for (const q of [a, b, c, a, c, d]) { pos.push(...q); col.push(...k); } };
  for (let i = 0; i < o.n; i++) { const z0 = -HL + 2 * HL * i / o.n, z1 = -HL + 2 * HL * (i + 1) / o.n, A = sec(z0), B = sec(z1);
    for (let k = 0; k + 1 < A.length; k++) { const c = K[k] || (z0 > HL * o.fore ? N.steel : i % 2 ? N.wood : N.wood2);
      for (const s of [1, -1]) { const a = [s * A[k][0], A[k][1], z0], b = [s * B[k][0], B[k][1], z1], e = [s * B[k + 1][0], B[k + 1][1], z1], d = [s * A[k + 1][0], A[k + 1][1], z0]; if (s > 0) quad(a, b, e, d, c); else quad(a, d, e, b, c); } } }
  const A = sec(-HL); for (let k = 0; k + 1 < A.length; k++) quad([A[k][0], A[k][1], -HL], [A[k + 1][0], A[k + 1][1], -HL], [-A[k + 1][0], A[k + 1][1], -HL], [-A[k][0], A[k][1], -HL], K[max(3, k)]);
  { const w = half(-1), y = deckY(-HL) + 0.62; quad([-w, y, -HL], [-w, y, -HL + E], [w, y, -HL + E], [w, y, -HL], INK); } /* (the dark edge across the stern) */
  return { part: [smooth(raw(pos, col), 0.4), null], half: z => half(z / HL), deckY };
}
export function shipKit(K) {
  const big = K.key === 'destroyer', mat = paint({ roughness: 0.6, metalness: 0.18 }), Y = big ? 3.4 : 2.1, sup = [], fit = [];
  const H = big ? shipHull(40, 13.8, 3.4, 1.8, { n: 60, sh: 0.3, tuck: 0.3, fore: 0.45, ink: 1.25 }) : shipHull(17.5, 6, 2.1, 0.9, { n: 28, sh: 0.1, tuck: 0.14, fore: 0.42, ink: 1 });
  const rail = (z0, z1, st) => both(s => { for (let z = z0; z < z1; z += st) { const a = H.half(z) - 1.5, b = H.half(z + st) - 1.5, y = H.deckY(z) + 1.45, l = hypot(st, b - a); if (b < 0.6) break; fit.push(box(0.16, 0.16, l, s * (a + b) / 2, y, z + st / 2, N.white, s * Math.atan2(b - a, st)), box(0.16, 1, 0.16, s * a, y - 0.45, z, N.white)); } return []; });
  if (big) {
    const oct = (w, z0, z1, c, k = 1) => [[-w + c, z1], [w - c, z1], [w, z1 - c * 1.4], [w, z0 + c], [w - c, z0], [-w + c, z0], [-w, z0 + c], [-w, z1 - c * 1.4]].map(([x, z]) => [x * k, z]);
    sup.push(...rim(solid(oct(5.6, -4, 12, 1.6), Y - 0.1, oct(5.6, -4, 12, 1.6, 0.96), Y + 2.8, N.house, N.roof), 0.35), ...rim(solid(oct(4.4, 1.5, 10.5, 1.6), Y + 2.7, oct(4.4, 1.5, 10.5, 1.6, 0.94), Y + 5.4, N.house, N.roof), 0.35), box(5.4, 0.9, 0.3, 0, Y + 4.4, 10.7, GLASS), ...both(s => box(0.3, 0.9, 5, s * 4.5, Y + 4.4, 6, GLASS)), box(12.4, 0.35, 2.4, 0, Y + 4.6, 5, N.roof), box(6.4, 0.3, 6, 0, Y + 5.5, 5.8, N.edge),
      cyl(1.3, 1.5, 1.2, 0, Y + 6.2, 7.4, N.house), box(4.8, 0.55, 0.7, 0, Y + 6.9, 7.4, N.low), cyl(1, 1, 0.9, 0, Y + 3.3, -2.6, N.steel), cyl(0.9, 0.9, 0.2, 0, Y + 3.8, -2.6, N.white, 1, 1, 12), /* (range finder, searchlight) */
      ...rim(cyl(1, 1.12, 7, 0, Y + 3.5, -8.4, N.house, 3, 4, 20), 0.35), cyl(1.05, 1.05, 0.7, 0, Y + 5.6, -8.4, N.red, 3.1, 4.1, 20), cyl(1.12, 1.06, 0.9, 0, Y + 7.3, -8.4, DARK, 3.1, 4.1, 20), box(7, 1.6, 9, 0, Y + 0.7, -8.4, N.steel),
      ...both(s => [cyl(0.75, 0.75, 1.4, s * 4.6, Y + 1.3, -5, N.house, 1, 1, 10), ...rim([new THREE.SphereGeometry(1, 10, 6).scale(1.15, 0.8, 3.2).translate(s * 8.2, Y + 1.7, -7.5), N.white], 0.3), box(1.3, 0.2, 4.6, s * 8.2, Y + 2.5, -7.5, N.wood), box(0.25, 2, 0.25, s * 7, Y + 1, -5.6, N.steel), box(0.25, 2, 0.25, s * 7, Y + 1, -9.4, N.steel), ...[0, 1, 2].map(i => axle(0.6, 1.5, s * 4.6, Y + 0.7, -35.4 + i * 1.5, DARK, 8))]), /* (the boats, depth charges) */
      ...[-2.1, -0.7, 0.7, 2.1].map(x => rod(0.62, 0.62, 5.6, x, Y + 1.3, -18.4, N.low, 8)), cyl(2.6, 2.6, 0.6, 0, Y + 0.4, -15.5, N.steel)); /* (the torpedo tubes) */
    fit.push(cyl(0.2, 0.36, 13, 0, Y + 9, 0.6, N.steel, 1, 1, 6), box(7, 0.3, 0.3, 0, Y + 12.4, 0.6, N.steel), box(4.4, 0.3, 0.3, 0, Y + 14, 0.6, N.steel), cyl(1, 1.1, 0.7, 0, Y + 10, 0.6, N.house), box(1.6, 0.4, 1.4, 0, 5.2, 33, DARK), ...both(s => box(0.3, 0.25, 4, s, 4.95, 35, DARK))); rail(-37, 34, 3.4);
    K.funnelTop.set(0, Y + 8, -8.4);
  } else {
    sup.push(...rim(solid([[-3, 3.2], [3, 3.2], [3.4, 1.8], [3.2, -4.6], [-3.2, -4.6], [-3.4, 1.8]], Y - 0.1, [[-2.5, 1.9], [2.5, 1.9], [2.8, 1], [2.8, -4], [-2.8, -4], [-2.8, 1]], Y + 2.5, N.house, N.roof), 0.35), box(4.6, 1.1, 0.25, 0, Y + 1.75, 2.5, GLINT, 0, -0.45), ...both(s => box(0.3, 0.8, 2.6, s * 3.12, Y + 1.6, -0.6, GLASS)), box(4.2, 0.2, 3.2, 0, Y + 2.6, -2.1, N.edge),
      box(3, 0.7, 3, 0, Y + 0.3, -7.6, N.steel), box(2.2, 0.15, 2.2, 0, Y + 0.7, -7.6, DARK), ...both(s => [...rim([new THREE.CylinderGeometry(0.7, 0.7, 9, 10).rotateX(PI / 2).rotateY(s * 0.04).translate(s * 4, Y + 0.8, -6), N.low], 0.2), cyl(0.6, 0.6, 1, s * 2.4, Y + 0.5, -13.4, DARK, 1, 1, 10)]));
    fit.push(cyl(0.13, 0.2, 5, 0, Y + 5, -2.8, N.steel, 1, 1, 6), box(3, 0.2, 0.2, 0, Y + 6.4, -2.8, N.steel), cyl(0.5, 0.5, 0.6, 1.4, Y + 3, 0.4, N.white, 1, 1, 10)); rail(-16, 11, 3);
  }
  return Object.assign(K, { hull: merge([H.part]), hullMat: mat, sup: merge(sup), supMat: mat, grey: mat, fit: merge(fit), cap: null, gun: big ? gunhouse() : twinMount(), gunMat: mat, barrels: null, nBarrels: 2, mounts: K.mounts.map(m => Object.assign({}, m, { y: H.deckY(m.z) - 0.05 })) });
}
