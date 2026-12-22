/* Three.js demo: the models built by hand (used by main.js), each in the form of main.js's kits, in place of the ones lofted from the game's sprites.
   Each keeps its sprite's outline, size (1 unit = 1 game pixel), colours and pivot, nose or bow at +z, so aim, hits and shadows stay as they were:
     fighterKit(leader)   the fighter, and its leader (red nose, gold spine, white wingtips)
     tankKit()            the tank: running tracks (a striped belt, two frames), hull and wheels, turret and gun
     truckKit()           the truck: canvas over its hoops, cab, bonnet
     shipKit(K)           the PT boat and the destroyer, chubby and grim, on steel decks: replaces the lofted parts in main.js's kit K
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
/* a rounded cross-section (or plan): `n` points round a squarish oval, e the squareness */
const oval = (n, a, b, e) => Array.from({ length: n }, (_, k) => { const t = (k + 0.5) / n * 2 * PI, c = cos(t), q = sin(t); return [a * Math.sign(c) * pow(abs(c), e), b * Math.sign(q) * pow(abs(q), e)]; });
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
  arc(8.9, 2.9, 2.8, -1, PI / 2, 7); arc(-8.9, 2.9, 2.8, PI / 2, PI + 1, 7); arc(-6.4, 1.9, 1.85, PI + 1, 1.5 * PI, 2); arc(6.4, 1.9, 1.85, -PI / 2, -1, 2);
  const pos = [], uv = [], len = []; let s = 0; for (let i = 0; i <= L.length; i++) { len.push(s); const a = L[i % L.length], b = L[(i + 1) % L.length]; s += hypot(b[0] - a[0], b[1] - a[1]); } const per = round(s / 2.3) / len[L.length];
  for (const sd of [1, -1]) { const xo = sd * 9, xi = sd * 4.5, q = (a, b, c, d, u) => { const T = sd > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c], U = sd > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]; T.forEach((v, i) => { pos.push(...v); uv.push(...u[U[i]]); }); };
    for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length], v0 = len[i] * per, v1 = len[i + 1] * per; q([xi, a[1], a[0]], [xi, b[1], b[0]], [xo, b[1], b[0]], [xo, a[1], a[0]], [[0, v0], [0, v1], [1, v1], [1, v0]]);
      const k = 0.88, m = p => [p[0] * k, 2.9 + (p[1] - 2.9) * 0.78], A = m(a), B = m(b); q([xo, a[1], a[0]], [xo, b[1], b[0]], [xo, B[1], B[0]], [xo, A[1], A[0]], [[0, 0.02], [0, 0.02], [0, 0.02], [0, 0.02]]); } }
  const g = smooth(raw(pos), 0.9); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}
/* The tank is a toy on purpose, as the game's sprite is: fat dark tracks, a small round body between them, a big domed turret, a stubby gun, two lamps for eyes. */
export function tankKit() {
  const S1 = lin(0xae9450), S2 = lin(0xc9b06e), S3 = lin(0x80693a), S4 = lin(0x4f3f22), LAMP = lin(0xfff0b8), ORANGE = lin(0xffa53c), DECK = 7;
  const spots = (i, k, L) => L.some(([a, b, c, d]) => i >= a && i <= b && k >= c && k <= d); /* (the sprite's brown camouflage: patches of [ring from, to, side from, to]) */
  /* the body: narrow, its nose and tail rounded down between the tracks */
  const hr = [[-11.6, 3.6, 4.6, 3.6], [-10.9, 4.4, 3.2, 6.1], [-9.4, 4.9, 1.8, 7], [-3, 5, 1.6, 7.1], [4, 5, 1.6, 7.1], [7.4, 4.9, 1.7, 6.7], [9.8, 4.6, 2, 5.5], [11.3, 4, 2.6, 4.2], [11.9, 3.2, 3, 3.6]];
  const body = [...rim(skin(hr.map(([z, w, y0, y1]) => oval(16, w, abs(y1 - y0) / 2, 0.55).map(([x, y]) => [x, (y0 + y1) / 2 + y, z])), (i, k) => k > 8 ? S4 : k === 0 || k === 7 || k === 8 ? S3 : spots(i, k, [[4, 4, 1, 2], [5, 6, 5, 6], [1, 2, 4, 6]]) ? S3 : i > 3 ? S2 : S1, 0.95), 0.5)];
  for (let i = 0; i < 4; i++) body.push(box(5.6, 0.3, 0.6, 0, 7.05, -10 + i * 1.15, S4)); /* (the engine's grille) */
  body.push(...both(s => [rod(1.4, 1.4, 1.5, s * 2.9, 5.8, 9.2, INK, 14), rod(1.05, 1.05, 0.2, s * 2.9, 5.8, 10.65, LAMP, 14), rod(0.75, 0.6, 1.7, s * 2.9, 4.9, -13, GUN, 10)]), box(3, 0.7, 0.5, 0, 6.35, 8.6, DARK, 0, 0.5)); /* (the lamps, the driver's slit, the exhausts) */
  /* the wheels: few and big */
  for (const s of [1, -1]) for (const [z, r] of [[-8.9, 1.9], [-4.5, 1.75], [0, 1.75], [4.5, 1.75], [8.9, 1.9]]) { const y = abs(z) > 8 ? 2.9 : 2.05; body.push(axle(r, 0.5, s * 8.95, y, z, S4, 14), axle(r * 0.66, 0.75, s * 8.95, y, z, S1, 12), axle(r * 0.25, 1, s * 8.95, y, z, S4, 8)); }
  /* the turret (its own origin at the ring): a big soft dome, the cupola with its lid, the ball of the mount and the short fat gun */
  const dome = [[0, 0.93], [0.7, 1], [2, 1], [3.2, 0.92], [4.2, 0.76], [4.8, 0.52], [5.05, 0.22]].map(([y, k]) => oval(20, 6 * k, 6.7 * k, 0.86).map(([x, z]) => [x, 0.3 + y, z - 1.6 - (z < 0 ? (1 - k) * 0.4 : 0)]));
  const tur = [...rim(skin(dome, (i, k) => i === 0 ? S4 : i === 1 ? S3 : spots(i, k, [[2, 4, 0, 1], [3, 4, 2, 2], [2, 3, 18, 19], [2, 4, 8, 10], [4, 4, 11, 12], [3, 5, 14, 15], [2, 2, 13, 15]]) ? S3 : i >= 4 ? S2 : k > 7 && k < 15 ? S2 : S1, 1.2), 0.5), ...rim(cyl(2, 2.2, 1.5, -1.9, 5.1, -3.2, S1, 1, 1, 14), 0.3), cyl(1.35, 1.6, 0.45, -1.9, 6.05, -3.2, S2, 1, 1, 14), box(1.5, 0.3, 0.4, -1.9, 6.35, -3.2, S4), box(1.7, 0.7, 0.3, -1.9, 5.2, -1.15, DARK),
    cyl(0.6, 0.7, 0.9, 2.5, 5, -3, S4, 1, 1, 10), [new THREE.SphereGeometry(0.75, 10, 6).translate(2.5, 5.6, -3), ORANGE], cyl(0.1, 0.14, 7, 3.9, 6.6, -5.2, DARK, 1, 1, 5), /* (the lamp, the aerial) */
    ...rim([new THREE.SphereGeometry(2.7, 14, 9).scale(1.1, 0.88, 0.9).translate(0, 2.5, 4.3), S3], 0.4), ...rim(rod(1.5, 1.35, 7.4, 0, 2.5, 5.4, GUN, 14), 0.35), rod(1.62, 1.62, 0.7, 0, 2.5, 8.2, STEEL, 14), ...rim(rod(1.95, 1.95, 2.6, 0, 2.5, 12.6, GUN, 14), 0.35), rod(2.05, 2.05, 0.6, 0, 2.5, 13.3, STEEL, 14), rod(1.2, 1.2, 0.12, 0, 2.5, 15.15, DARK, 12)];
  const mk = t => new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, metalness: 0.2, envMapIntensity: 0.35 }), hull = belts(), mat = paint({ roughness: 0.7 });
  return { hull, hullMat: beltTex.map(mk), wheels: merge(body), wheelMat: mat, tur: merge(tur), turMat: mat, gun: null, cupola: null, body: mat, hit: hitMat(), deck: DECK, under: 0, len: 24, guns: [{ x: 0, z0: 5, z1: 15.2, r: 1.5 }] };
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

/* ---------- the PT boat and the destroyer: chubby and grim. Fat round hulls, big domed turrets with stubby barrels, a bridge that scowls; dark steel plates,
   rust and soot, no wood */
const N = { side: lin(0x5d666d), low: lin(0x434b51), keel: lin(0x4a2622), edge: lin(0x8b959b), steel: lin(0x4b5358), house: lin(0x7b858b), roof: lin(0x687278), tur: lin(0x69737a), turTop: lin(0x89949a), turLow: lin(0x4d565c), rust: lin(0x5f3d2b), rust2: lin(0x4c3a30), amber: lin(0xffb24a), red: lin(0x8f2c22), white: lin(0xb9bdb9) };
const PLATE = [0x454c51, 0x4d555a, 0x3e454a, 0x52595d].map(lin), SEAM = lin(0x2b3034), hash = (a, b) => { const v = sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
/* a stubby barrel: a fat sleeve, a short tube, a big muzzle with its bore */
const stub = (x, y, z, l, r) => [rod(r * 1.3, r * 1.2, l * 0.3, x, y, z, N.turLow, 12), ...rim(rod(r, r, l * 0.8, x, y, z, GUN, 12), 0.25), ...rim(rod(r * 1.35, r * 1.35, l * 0.26, x, y, z + l * 0.76, GUN, 12), 0.25), rod(r * 1.42, r * 1.42, l * 0.06, x, y, z + l * 0.84, STEEL, 12), rod(r * 0.8, r * 0.8, 0.12, x, y, z + l * 1.02, DARK, 10)];
/* a domed turret, `R` its radius: the dome with its rust, two balls for the barrels, hatch and sight */
function dome(R, H, barrels) {
  const prof = [[0, 0.95], [0.14, 1.02], [0.42, 1], [0.68, 0.88], [0.86, 0.68], [0.97, 0.42], [1, 0.18]].map(([y, k]) => oval(20, R * k, R * 1.06 * k, 0.88).map(([x, z]) => [x, 0.35 + y * H, z - R * 0.14]));
  return merge([cyl(R * 0.98, R * 1.02, 0.5, 0, 0.25, -R * 0.14, DARK, 1, 1, 20), ...rim(skin(prof, (i, k) => i === 0 ? N.turLow : i === 1 && hash(i, k + R) < 0.3 ? N.rust2 : i === 5 || (i === 3 && k % 5 === 0) ? N.tur : i >= 3 ? N.turTop : k > 8 && k < 14 ? N.turTop : N.tur, 1.2), 0.45),
    cyl(R * 0.27, R * 0.31, 0.7, -R * 0.33, H + 0.2, -R * 0.35, N.tur, 1, 1, 12), box(R * 0.3, 0.25, 0.4, -R * 0.33, H + 0.65, -R * 0.35, DARK), box(R * 0.3, 0.7, R * 0.3, R * 0.38, H * 0.93 + 0.2, -R * 0.3, N.turLow), box(R * 0.24, 0.35, 0.2, R * 0.38, H * 0.93 + 0.3, -R * 0.13, N.amber),
    ...barrels.flatMap(([x, r, l]) => [[new THREE.SphereGeometry(r * 1.75, 10, 7).translate(x, H * 0.45, R * 0.66), N.turLow], ...stub(x, H * 0.45, R * 0.8, l, r)])]);
}
/* two slanted, lit windows that frown (the inner ends low), on a front that leans back */
const scowl = (w, x, y, z, lean) => both(s => [[new THREE.BoxGeometry(w + 0.7, 1.75, 0.25).rotateZ(s * 0.3).rotateX(-lean).translate(s * x, y - 0.03, z - 0.05), INK], [new THREE.BoxGeometry(w, 1.05, 0.4).rotateZ(s * 0.3).rotateX(-lean).translate(s * x, y, z), N.amber]]);
/* a hull: round at both ends, bulging below the deck's edge; half its width at u (-1 stern to 1 bow); the deck in steel plates */
function shipHull(HL, HW, dk, sheer, o) {
  const half = u => HW * (u > o.sh ? pow(max(0, 1 - pow((u - o.sh) / (1 - o.sh), 2)), 0.68) : u < o.st ? pow(max(0, 1 - pow((o.st - u) / (1 + o.st), 2.6) * 0.86), 0.5) : 1);
  const deckY = z => { const f = (z / HL + 1) / 2; return dk + (f > 0.55 ? sheer * pow((f - 0.55) / 0.45, 2) : 0); }, E = o.ink, B = 0.94;
  const sec = z => { const w = half(z / HL), g = w * B, y = deckY(z); return [[0, y], [max(0, g - E - 1) * 0.36, y], [max(0, g - E - 1) * 0.72, y], [max(0, g - E - 1), y], [max(0, g - E - 0.7), y + 0.75], [max(0, g - E), y + 0.8], [g, y + 0.45], [w, y * 0.55], [w * 0.97, 0.4], [w * 0.9, 0], [w * 0.55, -1.6], [0, -2]]; };
  const pos = [], col = [], quad = (a, b, c, d, k) => { for (const q of [a, b, c, a, c, d]) { pos.push(...q); col.push(...k); } }, K = [0, 0, 0, N.edge, N.edge, INK, N.side, N.low, N.keel, N.keel, N.keel], P = o.plate;
  for (let i = 0; i < o.n; i++) { const z0 = -HL + 2 * HL * i / o.n, z1 = -HL + 2 * HL * (i + 1) / o.n, A = sec(z0), C = sec(z1);
    for (let k = 0; k + 1 < A.length; k++) for (const s of [1, -1]) {
      const h = hash(Math.floor(i / P) + k * 7, s * 3 + o.n), c = k < 3 ? (i % P === 0 ? SEAM : k === 2 && hash(i, s * 5 + 1) < 0.2 ? N.rust2 : PLATE[Math.floor(h * 4)]) : k === 6 && hash(i, s) < 0.13 ? N.rust : k === 7 && hash(i, s) < 0.3 ? N.rust2 : K[k];
      const a = [s * A[k][0], A[k][1], z0], b = [s * C[k][0], C[k][1], z1], e = [s * C[k + 1][0], C[k + 1][1], z1], d = [s * A[k + 1][0], A[k + 1][1], z0]; if (s > 0) quad(a, b, e, d, c); else quad(a, d, e, b, c); } }
  const A = sec(-HL); for (let k = 0; k + 1 < A.length; k++) quad([A[k][0], A[k][1], -HL], [A[k + 1][0], A[k + 1][1], -HL], [-A[k + 1][0], A[k + 1][1], -HL], [-A[k][0], A[k][1], -HL], K[max(6, k)]);
  { const w = half(-1) * B, y = deckY(-HL) + 0.82; quad([-w, y, -HL], [-w, y, -HL + E], [w, y, -HL + E], [w, y, -HL], INK); }
  return { part: [smooth(raw(pos, col), 0.55), null], half: z => half(z / HL) * B, deckY };
}
export function shipKit(K) {
  const big = K.key === 'destroyer', mat = paint({ roughness: 0.7, metalness: 0.25 }), Y = big ? 3.4 : 2.1, sup = [], fit = [];
  const H = big ? shipHull(40, 14, 3.4, 2, { n: 60, sh: 0.28, st: -0.62, ink: 1.3, plate: 5 }) : shipHull(17.5, 6.1, 2.1, 1, { n: 30, sh: 0.02, st: -0.5, ink: 1, plate: 4 });
  const block = (w, z0, z1, y0, y1, k, lean, side, top) => rim(skin([[0, 1], [0.75, (1 + k) / 2 + 0.03], [1, k]].map(([t, q]) => oval(16, w * q, (z1 - z0) / 2 * q, 0.6).map(([x, z]) => [x, y0 + (y1 - y0) * t, (z0 + z1) / 2 + z - (z > 0 ? lean * t : 0)])), (i, j) => i ? top : hash(j, w) < 0.1 ? N.rust : side, 0.8), 0.45); /* (a rounded block, its front leaning back) */
  if (big) {
    sup.push(...block(7.2, -3.5, 13.5, Y - 0.2, Y + 3.2, 0.92, 0.6, N.house, N.roof), ...block(5.7, -0.5, 12, Y + 3, Y + 7.2, 0.84, 2.4, N.house, N.turTop), ...scowl(3.2, 2.35, Y + 5.3, 10.2, 0.72), ...both(s => box(2.6, 0.8, 3, s * 6.3, Y + 4.4, 5, N.roof)), cyl(1.7, 1.9, 1.1, 0, Y + 7.6, 4.4, N.tur, 1, 1, 14), box(5.6, 0.8, 1, 0, Y + 8.4, 4.4, N.turLow), /* (the bridge, the range finder) */
      ...rim(cyl(1, 1.12, 7.2, 0, Y + 3.4, -8.6, N.house, 4.2, 4.6, 18), 0.45), cyl(1.03, 1.05, 1, 0, Y + 5.2, -8.6, N.red, 4.3, 4.7, 18), cyl(1.1, 1.04, 1.3, 0, Y + 7.2, -8.6, DARK, 4.3, 4.7, 18), cyl(0.8, 0.8, 0.1, 0, Y + 7.9, -8.6, INK, 4.3, 4.7, 18), /* (the funnel, sooty) */
      ...both(s => [...rim([new THREE.CylinderGeometry(1, 1, 8, 10).rotateX(PI / 2).translate(s * 8.6, Y + 1.5, -9), N.turLow], 0.35), rod(0.8, 0.8, 0.1, s * 8.6, Y + 1.5, -4.95, N.red, 10), cyl(1.1, 1.3, 1.2, s * 8.8, Y + 0.7, 2, N.tur, 1, 1, 10), rod(0.4, 0.4, 3, s * 8.8, Y + 1.6, 2, GUN, 8), ...[0, 1, 2].map(i => cyl(0.95, 0.95, 1.2, s * 5.6, Y + 0.7, -36 + i * 2.1, i % 2 ? N.turLow : N.rust, 1, 1, 10))])); /* (torpedoes, light guns, depth charges) */
    fit.push(cyl(0.3, 0.5, 9, 0, Y + 10.5, 0.8, N.turLow, 1, 1, 6), box(6.4, 0.45, 0.45, 0, Y + 12.6, 0.8, N.turLow), [new THREE.SphereGeometry(0.8, 8, 6).translate(0, Y + 15, 0.8), N.red], cyl(1.5, 1.6, 0.6, 0, H.deckY(33) + 0.3, 33, N.turLow, 1, 1, 12), ...both(s => box(0.5, 0.4, 3.6, s * 1.6, H.deckY(35) + 0.25, 35.2, DARK, s * 0.25)));
    K.funnelTop.set(0, Y + 8.4, -8.6);
  } else {
    sup.push(...block(4, -6.8, 2.3, Y - 0.2, Y + 3.7, 0.84, 1.5, N.house, N.turTop), ...scowl(2.1, 1.6, Y + 2.25, 1.55, 0.6), ...rim(cyl(1, 1.1, 2.6, 0, Y + 1.2, -9.6, N.house, 1.7, 1.7, 14), 0.3), cyl(1.12, 1.05, 0.8, 0, Y + 2.7, -9.6, DARK, 1.7, 1.7, 14), ...both(s => [...rim([new THREE.CylinderGeometry(0.75, 0.75, 6, 10).rotateX(PI / 2).translate(s * 3.6, Y + 0.9, -10), N.turLow], 0.25), rod(0.6, 0.6, 0.1, s * 3.6, Y + 0.9, -6.95, N.red, 10)]), cyl(0.9, 0.9, 1.1, 0, Y + 0.6, -14, N.rust, 1, 1, 10));
    fit.push(cyl(0.14, 0.22, 5, -1.6, Y + 5.6, -4, DARK, 1, 1, 5), [new THREE.SphereGeometry(0.65, 8, 6).translate(1.5, Y + 4.1, -3.4), N.red]);
  }
  return Object.assign(K, { hull: merge([H.part]), hullMat: mat, sup: merge(sup), supMat: mat, grey: mat, fit: merge(fit), cap: null, gun: big ? dome(6.3, 4.6, [[-2.3, 1.2, 8.4], [2.3, 1.2, 8.4]]) : dome(3.9, 3.2, [[-1.45, 0.85, 6.4], [1.45, 0.85, 6.4]]), gunMat: mat, barrels: null, nBarrels: 2, mounts: K.mounts.map(m => Object.assign({}, m, { y: H.deckY(m.z) - 0.05 })) });
}
