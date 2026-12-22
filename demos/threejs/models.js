/* Three.js demo: the models built by hand (used by main.js), each in the form of main.js's kits, in place of the ones lofted from the game's sprites.
   Each keeps its sprite's outline, size (1 unit = 1 game pixel), colours and pivot, nose or bow at +z, so aim, hits and shadows stay as they were:
     fighterKit(leader)   the fighter, and its leader (red nose, gold spine, white wingtips)
     tankKit()            the tank: running tracks (a striped belt, two frames), hull and wheels, turret and gun
     truckKit()           the truck: canvas over its hoops, cab, bonnet
     shipKit(K)           the PT boat and the destroyer, stout and grim, on steel decks: replaces the lofted parts in main.js's kit K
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
/* a faceted plan: a box with its corners cut, every edge halved (16 points; for patches of paint) */
const facet = (w, zb, zf, cb, cf = cb) => { const P = [[w, zb + cb], [w, zf - cf], [w - cf, zf], [cf - w, zf], [-w, zf - cf], [-w, zb + cb], [cb - w, zb], [w - cb, zb]]; return P.flatMap((p, i) => { const q = P[(i + 1) % 8]; return [p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]]; }); };
/* an armoured shell on such a plan: rings of [height, how wide]; crisp plates with a bevelled shoulder; `lean`: how far its front leans back over its height */
const shell = (plan, y, prof, colour, lean = 0) => { const zs = plan.map(p => p[1]), m = (min(...zs) + max(...zs)) / 2, H = prof[prof.length - 1][0]; return skin(prof.map(([h, k]) => plan.map(([x, z]) => [x * k, y + h, m + (z - m) * k - (z > m ? lean * h / H : 0)])), colour, 0.35); };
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
  arc(9.25, 2.6, 2.4, -0.95, PI / 2, 6); arc(-9.25, 2.6, 2.4, PI / 2, PI + 0.95, 6); arc(-6.9, 1.65, 1.6, PI + 0.95, 1.5 * PI, 2); arc(6.9, 1.65, 1.6, -PI / 2, -0.95, 2);
  const pos = [], uv = [], len = []; let s = 0; for (let i = 0; i <= L.length; i++) { len.push(s); const a = L[i % L.length], b = L[(i + 1) % L.length]; s += hypot(b[0] - a[0], b[1] - a[1]); } const per = round(s / 2) / len[L.length];
  for (const sd of [1, -1]) { const xo = sd * 9, xi = sd * 5.1, q = (a, b, c, d, u) => { const T = sd > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c], U = sd > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]; T.forEach((v, i) => { pos.push(...v); uv.push(...u[U[i]]); }); };
    for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length], v0 = len[i] * per, v1 = len[i + 1] * per; q([xi, a[1], a[0]], [xi, b[1], b[0]], [xo, b[1], b[0]], [xo, a[1], a[0]], [[0, v0], [0, v1], [1, v1], [1, v0]]);
      const k = 0.88, m = p => [p[0] * k, 2.6 + (p[1] - 2.6) * 0.79], A = m(a), B = m(b); q([xo, a[1], a[0]], [xo, b[1], b[0]], [xo, B[1], B[0]], [xo, A[1], A[0]], [[0, 0.02], [0, 0.02], [0, 0.02], [0, 0.02]]); } }
  const g = smooth(raw(pos), 0.9); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}
/* The tank: crisp plates on a toy's proportions, as the game's sprite is drawn: broad tracks, a compact hull, a big turret with bevelled shoulders in brown camouflage,
   a short stout gun, two lamps */
export function tankKit() {
  const S1 = lin(0xae9450), S2 = lin(0xc6ae6e), S3 = lin(0x80693a), S4 = lin(0x4f3f22), LAMP = lin(0xfff0b8), ORANGE = lin(0xffa53c), WOOD = lin(0x7a5630), DECK = 7.1;
  const spots = (i, k, L) => L.some(([a, b, c, d]) => i >= a && i <= b && k >= c && k <= d); /* (camouflage: patches of [ring from, to, side from, to]) */
  /* the hull: its side profile in four slices across; the glacis slopes, the deck is flat */
  const P = [[11.7, 3.3], [10.2, 4.7], [8.2, 6.2], [5.6, DECK], [0, DECK], [-5, DECK], [-10.2, DECK], [-11.6, 5.8], [-11.3, 2.4], [-9, 1.4], [9, 1.4], [11, 2.2]], body = [];
  body.push(...rim(skin([-5.2, -2, 1.6, 5.2].map(x => P.map(([z, y]) => [x, y, z])), (i, k) => k > 7 ? S4 : k === 7 || spots(i, k, [[0, 0, 0, 1], [1, 1, 2, 2], [2, 2, 1, 3], [0, 0, 4, 5], [2, 2, 5, 5]]) ? S3 : k < 3 ? S2 : S1, 0.3), 0.45), ...both(s => rim(box(1.1, 0.35, 19.6, s * 5.6, 5.25, -0.4, S3), 0.25)));
  for (let i = 0; i < 5; i++) body.push(...both(s => box(3.3, 0.22, 0.5, s * 2.3, DECK, -9.7 + i * 0.95, DARK))); /* (the engine's grilles) */
  body.push(...both(s => [rod(1.12, 1.12, 1.3, s * 3.6, 5.9, 8.8, INK, 12), rod(0.82, 0.82, 0.2, s * 3.6, 5.9, 10.02, LAMP, 12), box(2.2, 0.3, 1.7, s * 2.6, 6.75, 6.9, S1, 0, 0.32), box(1.5, 0.4, 0.3, s * 2.6, 6.6, 7.85, DARK, 0, 0.32)]), ...[-1.7, 0, 1.7].map(x => box(1.3, 0.45, 1.4, x, 4.75, 10.35, GUN, 0, 0.77)), /* (the lamps, hatches, spare links) */
    axle(0.95, 6.4, 0, 5, -12.1, S4, 10), box(0.5, 0.5, 6.5, 5.7, 5.6, 0.6, WOOD), box(1, 0.4, 1.3, 5.7, 5.6, 4.4, STEEL), box(1, 1.2, 2.2, -5.7, 5.9, -5.5, S3), box(0.4, 0.4, 5, -5.7, 5.6, 1.4, STEEL)); /* (the exhaust, tools, a box) */
  /* the wheels */
  for (const s of [1, -1]) for (const [z, r] of [[-9.25, 1.7], [-5.6, 1.5], [-1.9, 1.5], [1.9, 1.5], [5.6, 1.5], [9.25, 1.7]]) { const y = abs(z) > 9 ? 2.6 : 1.8; body.push(axle(r, 0.5, s * 8.95, y, z, S4, 14), axle(r * 0.68, 0.75, s * 8.95, y, z, S1, 12), axle(r * 0.27, 1, s * 8.95, y, z, S4, 8)); }
  /* the turret (its own origin at the ring): plates with a bevelled shoulder, the bin behind, the cupola with its slits, the mantlet and the gun */
  const X = -2, Z = -3.2, tur = [cyl(5.2, 5.4, 0.5, 0, 0.2, -1.2, S4, 1, 1, 18),
    ...rim(shell(facet(5.9, -7.6, 4.7, 2.3, 2.7), 0.35, [[0, 0.95], [0.9, 1], [2.5, 0.95], [3.6, 0.8], [4.1, 0.62]], (i, k) => i === 0 ? S3 : spots(i, k, [[1, 2, 0, 1], [1, 3, 5, 6], [2, 3, 10, 11], [1, 2, 9, 9], [1, 1, 13, 14], [3, 3, 14, 15]]) ? S3 : i > 1 ? S2 : S1), 0.45),
    ...rim(box(6, 2, 1.7, 0, 1.8, -8.1, S3), 0.3), ...rim(cyl(1.7, 1.95, 1.3, X, 4.7, Z, S1, 1, 1, 14), 0.2), cyl(1.2, 1.35, 0.35, X, 5.5, Z, S2, 1, 1, 12), box(1.3, 0.25, 0.35, X, 5.7, Z, S4), ...Array.from({ length: 6 }, (_, i) => box(0.75, 0.4, 0.3, X + sin(i * PI / 3) * 1.8, 4.9, Z + cos(i * PI / 3) * 1.8, DARK, i * PI / 3)),
    box(1.9, 0.25, 2, 1.9, 4.5, -3.4, S1), box(0.25, 0.3, 2, 1.9, 4.55, -3.4, S4), cyl(0.5, 0.6, 0.6, 2.6, 4.4, -0.4, S4, 1, 1, 8), [new THREE.SphereGeometry(0.6, 10, 6).translate(2.6, 4.9, -0.4), ORANGE], cyl(0.09, 0.13, 5.5, 3.8, 5.6, -5.6, DARK, 1, 1, 5), /* (the hatch, the lamp, the aerial) */
    ...rim(shell(facet(3, 3.7, 6, 0.8), 0.9, [[0, 0.85], [0.6, 1], [2.1, 1], [2.7, 0.85]], S3), 0.3), rod(1.75, 1.55, 1.8, 0, 2.25, 5.7, S1, 14), ...rim(rod(1.32, 1.15, 7.4, 0, 2.25, 6.2, GUN, 14), 0.3), ...rim(rod(1.68, 1.68, 2.4, 0, 2.25, 13.3, GUN, 14), 0.3), rod(1.77, 1.77, 0.5, 0, 2.25, 14, STEEL, 14), rod(1, 1, 0.12, 0, 2.25, 15.68, DARK, 12)];
  const mk = t => new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, metalness: 0.2, envMapIntensity: 0.35 }), hull = belts(), mat = paint({ roughness: 0.72 });
  return { hull, hullMat: beltTex.map(mk), wheels: merge(body), wheelMat: mat, tur: merge(tur), turMat: mat, gun: null, cupola: null, body: mat, hit: hitMat(), deck: DECK, under: 0, len: 24, guns: [{ x: 0, z0: 5, z1: 15.7, r: 1.32 }] };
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

/* ---------- the PT boat and the destroyer: warships a little too stout, and grim: full hulls, big turrets of bevelled plates with short stout barrels, a stepped bridge
   with lit windows under a brow; dark steel decks, some rust and soot, no wood */
const N = { side: lin(0x5d666d), low: lin(0x434b51), keel: lin(0x4a2622), edge: lin(0x8b959b), steel: lin(0x4b5358), house: lin(0x7b858b), roof: lin(0x687278), tur: lin(0x69737a), turTop: lin(0x89949a), turLow: lin(0x4d565c), rust: lin(0x5f3d2b), rust2: lin(0x4c3a30), amber: lin(0xffb24a), red: lin(0x8f2c22), white: lin(0xb9bdb9) };
const PLATE = [0x454c51, 0x4d555a, 0x3e454a, 0x52595d].map(lin), SEAM = lin(0x2b3034), hash = (a, b) => { const v = sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
/* a stout barrel: a sleeve, the tube, the muzzle with its bore */
const stout = (x, y, z, l, r) => [rod(r * 1.4, r * 1.25, l * 0.26, x, y, z, N.turLow, 12), ...rim(rod(r, r * 0.95, l * 0.85, x, y, z, GUN, 12), 0.22), ...rim(rod(r * 1.28, r * 1.28, l * 0.2, x, y, z + l * 0.8, GUN, 12), 0.2), rod(r * 1.34, r * 1.34, l * 0.045, x, y, z + l * 0.86, STEEL, 12), rod(r * 0.75, r * 0.75, 0.12, x, y, z + l * 0.995, DARK, 10)];
/* a turret of bevelled plates on its ring (the PT boat's is small and has one barrel: the game fires single shells from it), `R` half its width: a hatch, a cupola, the range finder's arms, sleeves for the barrels */
function turret(R, H, barrels) {
  const zf = R * 0.86, zb = -R * 1.12;
  return merge([cyl(R * 0.86, R * 0.92, 1.5, 0, -0.15, -R * 0.12, DARK, 1, 1, 20), ...rim(shell(facet(R, zb, zf, R * 0.42, R * 0.46), 0.5, [[0, 0.95], [H * 0.2, 1], [H * 0.6, 0.95], [H * 0.87, 0.8], [H, 0.62]], (i, k) => i === 0 ? (hash(k, R) < 0.2 ? N.rust2 : N.turLow) : i === 1 ? (k % 4 === 1 ? N.turLow : N.tur) : i === 2 ? (k > 1 && k < 8 ? N.turTop : N.tur) : N.turTop, R * 0.12), R > 4 ? 0.4 : 0.28),
    cyl(R * 0.23, R * 0.27, 0.7, -R * 0.36, H + 0.65, -R * 0.38, N.tur, 1, 1, 12), box(R * 0.26, 0.2, 0.35, -R * 0.36, H + 1.05, -R * 0.38, DARK), box(R * 0.36, 0.25, R * 0.36, R * 0.28, H + 0.6, -R * 0.42, N.roof), box(R * 0.06, 0.3, R * 0.36, R * 0.28, H + 0.62, -R * 0.42, DARK), ...both(s => box(R * 0.26, 0.6, R * 0.22, s * R * 0.98, H * 0.58 + 0.5, -R * 0.55, N.turLow)),
    ...barrels.flatMap(([x, r, l]) => [box(r * 3, r * 2.7, R * 0.3, x, H * 0.44 + 0.5, R * 0.8, N.turLow), ...stout(x, H * 0.44 + 0.5, R * 0.86, l, r)])]);
}
/* a hull: a full bow, a rounded stern, a little wider below the deck's edge; half its width at u (-1 stern to 1 bow); the deck in steel plates */
function shipHull(HL, HW, dk, sheer, o) {
  const half = u => HW * (u > o.sh ? pow(max(0, 1 - pow((u - o.sh) / (1 - o.sh), 1.85)), 0.77) : u < o.st ? pow(max(0, 1 - pow((o.st - u) / (1 + o.st), 2.3) * 0.68), 0.5) : 1);
  const deckY = z => { const f = (z / HL + 1) / 2; return dk + (f > 0.55 ? sheer * pow((f - 0.55) / 0.45, 2) : 0); }, E = o.ink, B = 0.965;
  const sec = z => { const w = half(z / HL), g = w * B, y = deckY(z); return [[0, y], [max(0, g - E - 1) * 0.36, y], [max(0, g - E - 1) * 0.72, y], [max(0, g - E - 1), y], [max(0, g - E - 0.7), y + 0.75], [max(0, g - E), y + 0.8], [g, y + 0.45], [w, y * 0.55], [w * 0.97, 0.4], [w * 0.9, 0], [w * 0.55, -1.6], [0, -2]]; };
  const pos = [], col = [], quad = (a, b, c, d, k) => { for (const q of [a, b, c, a, c, d]) { pos.push(...q); col.push(...k); } }, K = [0, 0, 0, N.edge, N.edge, INK, N.side, N.low, N.keel, N.keel, N.keel], P = o.plate;
  for (let i = 0; i < o.n; i++) { const z0 = -HL + 2 * HL * i / o.n, z1 = -HL + 2 * HL * (i + 1) / o.n, A = sec(z0), C = sec(z1);
    for (let k = 0; k + 1 < A.length; k++) for (const s of [1, -1]) {
      const h = hash(Math.floor(i / P) + k * 7, s * 3 + o.n), c = k < 3 ? (i % P === 0 ? SEAM : k === 2 && hash(i, s * 5 + 1) < 0.14 ? N.rust2 : PLATE[Math.floor(h * 4)]) : k === 6 && hash(i, s) < 0.07 ? N.rust2 : k === 7 && hash(i, s) < 0.2 ? N.rust2 : K[k];
      const a = [s * A[k][0], A[k][1], z0], b = [s * C[k][0], C[k][1], z1], e = [s * C[k + 1][0], C[k + 1][1], z1], d = [s * A[k + 1][0], A[k + 1][1], z0]; if (s > 0) quad(a, b, e, d, c); else quad(a, d, e, b, c); } }
  const A = sec(-HL); for (let k = 0; k + 1 < A.length; k++) quad([A[k][0], A[k][1], -HL], [A[k + 1][0], A[k + 1][1], -HL], [-A[k + 1][0], A[k + 1][1], -HL], [-A[k][0], A[k][1], -HL], K[max(6, k)]);
  { const w = half(-1) * B, y = deckY(-HL) + 0.82; quad([-w, y, -HL], [-w, y, -HL + E], [w, y, -HL + E], [w, y, -HL], INK); }
  return { part: [smooth(raw(pos, col), 0.55), null], half: z => half(z / HL) * B, deckY };
}
export function shipKit(K) {
  const big = K.key === 'destroyer', mat = paint({ roughness: 0.7, metalness: 0.25 }), Y = big ? 3.4 : 2.1, sup = [], fit = [];
  const H = big ? shipHull(40, 14, 3.4, 2, { n: 60, sh: 0.29, st: -0.7, ink: 1.3, plate: 5 }) : shipHull(17.5, 6.1, 2.1, 1, { n: 30, sh: 0.06, st: -0.6, ink: 1, plate: 4 });
  const block = (w, z0, z1, c, y, h, k, lean, top) => rim(shell(facet(w, z0, z1, c, c * 1.3), y, [[0, 1], [h * 0.8, (1 + k) / 2 + 0.02], [h, k]], (i, j) => i ? top : hash(j, w) < 0.08 ? N.rust2 : j % 4 === 1 ? N.steel : N.house, lean), 0.4); /* (a deckhouse of plates, its front leaning back) */
  const windows = (w, y, z, lean) => [box(w * 2 + 0.9, 1.5, 0.3, 0, y, z - 0.08, INK, 0, -lean), ...both(s => [0.28, 0.76].map(q => [new THREE.BoxGeometry(w * 0.4, 0.85, 0.4).rotateZ(s * 0.13).rotateX(-lean).translate(s * w * q, y + (q - 0.5) * 0.3, z), N.amber])), box(w * 2 + 1.5, 0.35, 1.1, 0, y + 1, z - 0.15, N.turLow)]; /* (a lit row of windows under a brow) */
  const rail = (z0, z1, st) => both(s => { const L = []; for (let z = z0; z < z1; z += st) { const a = H.half(z) - 1.3, b = H.half(z + st) - 1.3, y = H.deckY(z) + 1.75, l = hypot(st, b - a); if (b < 0.6) break; L.push(box(0.2, 0.2, l, s * (a + b) / 2, y, z + st / 2, N.edge, s * Math.atan2(b - a, st)), box(0.2, 1.2, 0.2, s * a, y - 0.55, z, N.turLow)); } return L; });
  const tube = (r, l, x, y, z) => [...rim([new THREE.CylinderGeometry(r, r, l, 10).rotateX(PI / 2).translate(x, y, z), N.turLow], 0.25), rod(r * 0.8, r * 0.8, 0.1, x, y, z + l / 2, N.red, 10)];
  if (big) {
    sup.push(...block(6.5, -3.8, 12.9, 1.9, Y - 0.2, 3.1, 0.94, 0.3, N.roof), ...block(5.1, 0.4, 11.4, 1.8, Y + 2.8, 3.5, 0.9, 1.1, N.turTop), ...windows(3.1, Y + 4.7, 10.7, 0.3), box(12.6, 0.4, 2.6, 0, Y + 4.9, 5.2, N.roof), ...both(s => box(0.3, 0.8, 4.4, s * 4.95, Y + 4.7, 6, N.amber)), cyl(1.5, 1.7, 1.2, 0, Y + 6.8, 5.6, N.tur, 1, 1, 14), box(5.2, 0.7, 0.9, 0, Y + 7.6, 5.6, N.turLow), /* (the bridge, its wings, the range finder) */
      cyl(1, 1, 1, 0, Y + 3.3, -1.9, N.steel), cyl(0.85, 0.85, 0.2, 0, Y + 3.85, -1.9, N.amber, 1, 1, 12), /* (the searchlight) */
      box(8, 1.4, 9.6, 0, Y + 0.6, -8.7, N.steel), ...rim(cyl(1, 1.12, 7.2, 0, Y + 3.5, -8.6, N.house, 3.6, 4.3, 20), 0.4), cyl(1.04, 1.05, 0.9, 0, Y + 5.4, -8.6, N.red, 3.7, 4.4, 20), cyl(1.12, 1.05, 1.2, 0, Y + 7.3, -8.6, DARK, 3.7, 4.4, 20), cyl(0.82, 0.82, 0.1, 0, Y + 7.95, -8.6, INK, 3.7, 4.4, 20), /* (the funnel, sooty) */
      ...both(s => [...tube(0.9, 8, s * 8.4, Y + 1.4, -9), box(2, 0.6, 1, s * 8.4, Y + 0.4, -11.4, N.steel), box(2, 0.6, 1, s * 8.4, Y + 0.4, -6.6, N.steel), cyl(1, 1.2, 1.2, s * 8.9, Y + 0.7, 2, N.tur, 1, 1, 10), rod(0.36, 0.36, 3.2, s * 8.9, Y + 1.6, 1.8, GUN, 8), ...[0, 1, 2].map(i => axle(0.8, 1.8, s * 5, Y + 0.9, -36 + i * 1.9, i % 2 ? N.turLow : N.rust2, 10))])); /* (torpedoes, light guns, depth charges) */
    fit.push(cyl(0.24, 0.42, 11, 0, Y + 9.5, 0.7, N.turLow, 1, 1, 6), box(6.6, 0.36, 0.36, 0, Y + 12, 0.7, N.turLow), box(4, 0.36, 0.36, 0, Y + 13.7, 0.7, N.turLow), [new THREE.SphereGeometry(0.6, 8, 6).translate(0, Y + 15.3, 0.7), N.red], cyl(1.2, 1.3, 0.6, 0, H.deckY(33) + 0.3, 33, N.turLow, 1, 1, 12), ...both(s => box(0.4, 0.35, 3.8, s * 1.3, H.deckY(35) + 0.2, 35.2, DARK, s * 0.2)), ...rail(-36, 33, 3.6));
    K.funnelTop.set(0, Y + 8.4, -8.6);
  } else {
    sup.push(...block(3.6, -6.4, 2.5, 1.1, Y - 0.2, 3.2, 0.88, 0.9, N.turTop), ...windows(2.05, Y + 1.9, 2.05, 0.3), ...both(s => box(0.3, 0.7, 2.4, s * 3.45, Y + 1.8, -1, N.amber)), box(1.8, 0.25, 1.8, -0.9, Y + 3.1, -3.8, N.roof), /* (the wheelhouse, its hatch) */
      ...rim(cyl(1, 1.1, 2.2, 0, Y + 1, -9.2, N.house, 1.4, 1.6, 14), 0.25), cyl(1.1, 1.04, 0.7, 0, Y + 2.3, -9.2, DARK, 1.4, 1.6, 14), ...both(s => [...tube(0.7, 7, s * 3.8, Y + 0.85, -8.6), cyl(0.7, 0.7, 1.1, s * 1.7, Y + 0.6, -13.8, s > 0 ? N.rust2 : N.turLow, 1, 1, 10)]));
    fit.push(cyl(0.13, 0.2, 5, 1.2, Y + 5.3, -4.2, DARK, 1, 1, 5), box(2.6, 0.2, 0.2, 1.2, Y + 6.6, -4.2, DARK), [new THREE.SphereGeometry(0.5, 8, 6).translate(-1.4, Y + 3.4, -1.4), N.red], ...rail(-15, 8, 3));
  }
  return Object.assign(K, { hull: merge([H.part]), hullMat: mat, sup: merge(sup), supMat: mat, grey: mat, fit: merge(fit), cap: null, gun: big ? turret(5.7, 4, [[-2.2, 1.02, 9.6], [2.2, 1.02, 9.6]]) : turret(2.55, 2.1, [[0, 0.72, 6.2]]), gunMat: mat, barrels: null, nBarrels: big ? 2 : 1, mounts: K.mounts.map(m => Object.assign({}, m, { y: H.deckY(m.z) + 0.7 })) });
}
