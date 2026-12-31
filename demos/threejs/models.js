/* Three.js demo: the models built by hand (used by main.js), each in the form of main.js's kits.
   Each keeps its sprite's outline, size (1 unit = 1 game pixel), colours and pivot, nose or bow at +z, so aim, hits and shadows stay as they were:
     fighterKit(leader)   the fighter, and its leader (red nose, gold spine, white wingtips)
     pfeilKit(leader), heavyKit(), bomberKit(), sowerKit()   the other planes, from the same parts (tube, foil, canopy, fin)
     tankKit()            the tank: running tracks (a striped belt, two frames), hull and wheels, turret and gun
     heavyTankKit(), drillingKit(silver), buechseKit(night)   the bigger tanks (panzer: their common parts)
     alliedTankKit(burnt) the Allies' tank (the war on the ground)
     truckKit()           the truck: canvas over its hoops, cab, bonnet
     shipKit(K)           the PT boat and the destroyer, stout and grim, on steel decks: fills in main.js's kit K
   The rest use these parts: models-ground.js (road vehicles, trains, ground defences), models-big.js (the carrier), models-leviathan.js (the Iron Leviathan), models-colossus.js (the Sand Colossus), models-ship.js (the Feuervogel), models-firehawk.js (its painted versions).
   THE FEUERVOGEL 3D STYLE (owner), for every model: crisp plates with bevelled edges on proportions a little too stout, as the pixel art has them: big turrets, short
   thick guns, broad tracks, full hulls. Real details (hatches, grilles, lamps, tools), worn military colours in large patches, a dark outline; grim, never shiny
   or toy-round, no wood on decks. The outline and size of the sprite stay, so that what is seen is what is hit.
   Colours are vertex colours; a model's dark outline (rim) is part of its geometry: a slightly larger shell seen from inside, so no extra draw. */
import * as THREE from 'three';

const { PI, sin, cos, min, max, abs, pow, sqrt, hypot, round } = Math;
export const lin = h => new THREE.Color(h).toArray();
const INK = lin(0x120e1a), DARK = lin(0x17171b), GLASS = lin(0x3f79ad), GLINT = lin(0x8cc0e0), WHITE = lin(0xf2f0e6), GUN = lin(0x3a3b42), STEEL = lin(0x767a84);

/* ---------- parts: [geometry, colour] (a geometry with its own colours keeps them) */
/* (the outlines' shells last: inside out, they never throw a shadow, and the shadow map is spared them: net.js, lightShadows) */
export function merge(list) {
  const shell = list.filter(q => q[0].userData.shell); if (shell.length) list = [...list.filter(q => !q[0].userData.shell), ...shell]; let own = 0;
  const pos = [], nor = [], col = [];
  for (let [g, c] of list) { g = g.index ? g.toNonIndexed() : g; if (!g.attributes.normal) g.computeVertexNormals(); const n = g.attributes.position.count; if (!g.userData.shell) own += n; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); if (g.attributes.color) col.push(...g.attributes.color.array); else for (let i = 0; i < n; i++) col.push(...c); g.dispose(); }
  const g = raw(pos, col, nor); if (shell.length && own) g.userData.shadow = { start: 0, count: own }; return g;
}
/* the same parts, higher: f(y) says how high a height comes. A plate, a box, a standing cylinder is stretched between its new foot and top; what is round and lies (a barrel, an axle, a ball) keeps its shape and only
   moves up; an outline goes with the part before it */
export function taller(list, f) {
  let was = null; return list.map(q => { const g = q[0]; if (!g.userData.shell) { g.computeBoundingBox(); const a = g.boundingBox.min.y, b = g.boundingBox.max.y, h = g.parameters && g.parameters.height, round = /Cylinder|Cone|Sphere|Torus/.test(g.type) && !(h && abs(b - a - h) < 0.01), m = (a + b) / 2;
    was = round || b - a < 0.01 ? [1, f(m) - m] : [(f(b) - f(a)) / (b - a), f(a) - a * (f(b) - f(a)) / (b - a)]; }
    if (was) { g.scale(1, was[0], 1).translate(0, was[1], 0); if (was[0] !== 1 && !g.index && !/Cylinder|Cone|Sphere/.test(g.type) && !g.userData.shell && g.attributes.normal) g.normalizeNormals(); } return q; });
}
/* parts with places in a picture: uv holds two numbers for each point, in the order of the parts; merge puts the outlines' shells last, so their places go there with them */
export function dressed(parts, uv) {
  let at = 0; const own = [], shell = []; for (const [g] of parts) { const n = 2 * (g.index ? g.index.count : g.attributes.position.count), to = g.userData.shell ? shell : own; for (let i = 0; i < n; i++) to.push(uv[at + i]); at += n; }
  const geo = merge(parts); geo.setAttribute('uv', new THREE.Float32BufferAttribute(own.concat(shell), 2)); return geo;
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
  const out = raw(pos, null, nor); out.userData.shell = true; return [[g, c], [out, INK]];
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
/* hit: the model's own paint lit up warm, below what blooms (main.js, BLOOM), so that steady fire does not turn it into a white lamp */
const HIT = { emissive: 0xffe6c4, emissiveIntensity: 0.32 }, hitMat = () => { const m = paint(HIT); m.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance *= 0.3 + 1.5 * vColor.rgb;'); }; m.customProgramCacheKey = () => 'hit'; return m; }; /* (it takes the colour of the paint: outlines and markings still show under steady fire) */
const both = f => [1, -1].flatMap(s => { const q = f(s); return q.length && !Array.isArray(q[0]) ? [q] : q; }); /* (one part or a list of them, on either side) */
/* the game's cross: a white field, black bars, lying on a surface at (x, y, z) */
const cross = (x, y, z, s) => [box(s, 0.12, s * 0.62, x, y, z, WHITE), box(s * 0.62, 0.12, s, x, y, z, WHITE), box(s * 1.02, 0.14, s * 0.24, x, y + 0.02, z, DARK), box(s * 0.24, 0.14, s * 1.02, x, y + 0.02, z, DARK)];

/* ---------- the planes' parts: a round body, a wing, a canopy, a spinner; a plane of them */
const face = (k, n) => sin((k + 1) / n * 2 * PI); /* (which way side k of a round body of n sides looks: 1 up, -1 down) */
const tube = (R, x, y, colour, n = 12, crease = 1.1) => skin(R.map(([z, w, h, dy = 0]) => Array.from({ length: n }, (_, k) => { const a = (k + 0.5) / n * 2 * PI; return [x + cos(a) * w, y + dy + sin(a) * h, z]; })), colour, crease); /* rings of [z, half width, half height, how much higher] */
/* a wing (or tailplane): sections from the root to the tip, [x, front z, back z, thickness, height]; sides 0-3 are its top from front to back, 4 and 5 below */
const foil = (S, sd, colour) => skin(S.map(([x, f, b, t, y]) => [[f, 0], [f - (f - b) * 0.12, 0.42], [f - (f - b) * 0.38, 0.6], [f - (f - b) * 0.72, 0.36], [b, 0], [f - (f - b) * 0.4, -0.4]].map(([z, q]) => [sd * x, y + q * t, z])), colour, 0.9);
const foilTop = (S, x) => { let i = 1; while (i < S.length - 1 && S[i][0] < x) i++; const a = S[i - 1], b = S[i], t = (x - a[0]) / (b[0] - a[0]); return a[4] + (b[4] - a[4]) * t + 0.6 * (a[3] + (b[3] - a[3]) * t); };
const canopy = (y, z, w, h, l, frames, bar = 0.22) => [[new THREE.SphereGeometry(1, 12, 6, 0, 2 * PI, 0, PI / 2).scale(w, h, l).translate(0, y, z), GLASS], box(w * 0.6, 0.12, l * 0.48, w * 0.12, y + h - 0.03, z + l * 0.06, GLINT), box(bar, 0.16, l * 1.7, 0, y + h - 0.05, z, INK), ...frames.map(t => { const k = sqrt(1 - t * t) + 0.02; return [new THREE.TorusGeometry(1, 0.1 / min(w, h) * (bar / 0.22), 4, 10, PI).scale(w * k, h * k, 1).translate(0, y, z + t * l), INK]; })];
const spinner = (x, y, z, r, l, c) => [new THREE.CylinderGeometry(r * 0.2, r, abs(l), 12).rotateX(l > 0 ? PI / 2 : -PI / 2).translate(x, y, z + l / 2), c];
/* a fin: its outline [z, y] seen from the side, `t` thick, standing at x */
const fin = (x, P, t, c) => skin([-t, t].map(q => P.map(([z, y]) => [x + q, y, z])), c, 0.4);
const plane = (parts, props, tip) => {
  const pos = []; for (const [x, y, z, r] of props) pos.push(...new THREE.CircleGeometry(r, 16).toNonIndexed().translate(x, y, z).attributes.position.array);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return { geo: merge(parts), mat: paint({ emissive: 0x5a6a5c, emissiveIntensity: 0 }), matHit: hitMat(), pg, tip };
};
const AIR = { G: lin(0x4e7048), G2: lin(0x365238), G3: lin(0x6a9060), BELLY: lin(0x8a9a96), W1: lin(0x7e8e86), W2: lin(0x5e6c68), YEL: lin(0xf0c63c) }; /* (the fighters' greens and greys) */
/* ---------- the fighter */
export function fighterKit(leader) {
  const G = lin(0x4e7048), G2 = lin(0x365238), BELLY = lin(0x8a9a96), W1 = lin(0x7e8e86), W2 = lin(0x5e6c68), PALE = lin(0xa0b0a4), YEL = lin(0xf0c63c), RED = lin(0xb8241c), GOLD = lin(0x946a10), Y = 1.9;
  const nose = leader ? RED : YEL, tipC = leader ? WHITE : YEL;
  /* the fuselage: rings from the tail to the cowling */
  const R = [[-12.3, 0.35, 0.6, 0.6], [-10, 0.75, 0.95, 0.45], [-7, 1.2, 1.35, 0.25], [-4, 1.75, 1.8, 0.1], [-1, 2.2, 2.2, 0], [2, 2.4, 2.3, 0], [5, 2.5, 2.3, -0.05], [6.8, 2.5, 2.25, -0.1], [7.9, 2.35, 2.1, -0.1], [8.6, 1.9, 1.75, -0.1]], N = 12;
  const rings = R.map(([z, w, h, y]) => Array.from({ length: N }, (_, k) => { const a = (k + 0.5) / N * 2 * PI; return [cos(a) * w, Y + y + sin(a) * h, z]; }));
  const fus = skin(rings, (i, k) => { const up = sin((k + 1) / N * 2 * PI); if (i === 7 || (leader && i === 8)) return nose; if (i === 8) return STEEL; if (up < -0.3) return BELLY; if (leader && i < 4 && up > 0.8) return GOLD; return (i * 5 + k * 3) % 7 < 3 ? G2 : G; }, 1.1);
  const WS = [[0.6, 4.3, -4.4, 1.7, 1.1], [4.4, 4.2, -4, 1.45, 1.25], [7.6, 3.9, -3.5, 1.15, 1.4], [10.2, 3.3, -2.8, 0.85, 1.55], [12.2, 2.4, -1.9, 0.6, 1.65], [13.4, 1.1, -0.8, 0.3, 1.7]];
  const parts = [...rim(fus, 0.4)];
  for (const sd of [1, -1]) {
    parts.push(...rim(foil(WS, sd, (i, k) => i >= 4 ? tipC : k > 3 ? BELLY : i === 0 ? (k < 2 ? G : G2) : i === 3 ? (k < 2 ? G : W2) : (i + (sd > 0 ? 1 : 0)) % 2 ? (k === 1 || k === 2 ? W1 : W2) : (k === 2 ? W2 : W1)), 0.45));
    parts.push(...rim(foil([[0.3, -7.4, -11.2, 0.8, 2.6], [3.6, -7.7, -11, 0.6, 2.65], [5.3, -8.4, -10.6, 0.3, 2.7]], sd, (i, k) => k > 3 ? BELLY : k === 3 ? W2 : i ? PALE : W1), 0.4));
    parts.push(...cross(sd * 8.6, foilTop(WS, 8.6) + 0.03, 0.4, 4.6), box(3.6, 0.1, 0.16, sd * 4.9, foilTop(WS, 4.9) - 0.36, -2.5, INK), box(0.16, 0.1, 1.5, sd * 6.6, foilTop(WS, 6.6) - 0.3, -2.9, INK),
      rod(0.28, 0.22, 2.2, sd * 5.4, 1.35, 3.6, GUN, 6), ...[5.4, 4.4, 3.4].map(z => box(0.6, 0.4, 0.65, sd * 2.45, Y + 0.45, z, DARK)));
  }
  parts.push(...rim(skin([[0, 0.24], [2.6, 0.16]].map(([h, t], i) => [[-7.6 - i * 2, 0], [-9.4 - i * 0.6, t], [-11.9, 0], [-9.4 - i * 0.6, -t]].map(([z, x]) => [x, Y + 1.1 + h, z])), leader ? GOLD : G2, 0.5), 0.3)); /* (the fin) */
  /* the canopy: glass with its frames; the spinner */
  const can = new THREE.SphereGeometry(1, 10, 6, 0, 2 * PI, 0, PI / 2); parts.push([can.scale(1.35, 1.75, 3.1).translate(0, Y + 1.6, -0.6), GLASS], box(0.8, 0.12, 1.5, 0, Y + 3.32, -0.4, GLINT), box(0.22, 0.16, 5.4, 0, Y + 3.3, -0.6, INK), ...[0.9, -1.4].map(z => [new THREE.TorusGeometry(1, 0.1, 4, 10, PI).scale(1.36, 1.74, 1).translate(0, Y + 1.55, z), INK]));
  parts.push([new THREE.CylinderGeometry(0.25, 1.35, 2.2, 10).rotateX(PI / 2).translate(0, Y - 0.1, 9.6), leader ? RED : PALE]);
  return plane(parts, [[0, Y - 0.1, 9.3, 4.3]], 11);
}
/* the Pfeil: long, a propeller at either end, a cross-shaped tail; the leader with yellow bands */
export function pfeilKit(leader) {
  const { G, G2, G3, BELLY, W1, W2, YEL } = AIR, Y = 2.3, parts = [], n = 12;
  const R = [[-16.2, 1, 1, 0.3], [-14, 1.55, 1.6, 0.2], [-10.5, 2, 2.05, 0.1], [-6, 2.35, 2.4], [-1, 2.5, 2.5], [4, 2.5, 2.45], [7.6, 2.4, 2.35], [9.8, 2.25, 2.2], [12.6, 2, 2], [14.2, 1.6, 1.6]];
  parts.push(...rim(tube(R, 0, Y, (i, k) => { const u = face(k, n); return leader && i === 6 ? YEL : i === 8 ? STEEL : u < -0.3 ? BELLY : (i * 5 + k * 3) % 7 < 3 ? G2 : i < 4 && u > 0.6 ? G3 : G; }), 0.4), spinner(0, Y, 14.2, 1.5, 3, YEL), spinner(0, Y + 0.3, -16.2, 0.95, -1.5, YEL));
  const WS = [[1.4, 5.4, -6.4, 1.8, 1.4], [4.2, 4.5, -5.9, 1.55, 1.5], [6.6, 3.7, -5.4, 1.25, 1.6], [9.6, 2.7, -5, 0.95, 1.75], [12.6, 1.8, -4.6, 0.7, 1.9], [13.9, 1.3, -4.3, 0.5, 1.97], [15.2, 0.1, -3.4, 0.28, 2]];
  for (const sd of [1, -1]) {
    parts.push(...rim(foil(WS, sd, (i, k) => leader && i === 1 ? YEL : k > 3 ? BELLY : i === 5 ? YEL : i === 4 ? (k < 2 ? G3 : G) : i === 0 ? (k < 2 ? G : G2) : (i + k) % 3 ? W1 : W2), 0.45), ...cross(sd * 9.7, foilTop(WS, 9.7) + 0.05, -1.3, 4.8));
    parts.push(...rim(foil([[0.8, -7.6, -12.6, 0.9, 2.7], [4.4, -8.6, -12.2, 0.65, 2.8], [6.9, -9.6, -11.8, 0.3, 2.85]], sd, (i, k) => leader && i ? YEL : k > 3 ? BELLY : k > 1 ? W2 : W1), 0.4));
    parts.push(box(4, 0.1, 0.16, sd * 6, foilTop(WS, 6) - 0.34, -3.9, INK), rod(0.3, 0.24, 2.6, sd * 5.4, 1.7, 3.4, GUN, 6), box(0.7, 0.9, 3, sd * 2.3, Y + 0.7, 8.6, DARK), ...[6.6, 5.6, 4.6].map(z => box(0.6, 0.4, 0.65, sd * 2.45, Y + 0.6, z, DARK)));
  }
  parts.push(...rim(fin(0, [[-9.2, Y + 1.7], [-11.6, Y + 4.6], [-13.8, Y + 4.8], [-14.6, Y + 1.4]], 0.24, leader ? YEL : G2), 0.3), ...rim(fin(0, [[-10.4, Y - 1.6], [-12.4, Y - 3.6], [-14, Y - 3.6], [-14.4, Y - 1.2]], 0.24, G2), 0.3), ...canopy(Y + 1.75, 1.2, 1.4, 1.75, 3.7, [0.45, -0.3]), box(1.6, 0.9, 3.2, 0, Y + 2.3, -5.4, G2));
  return plane(parts, [[0, Y, 14.9, 4.6], [0, Y + 0.3, -16.7, 4.3]], 12.4);
}
/* the heavy fighter: two long engines, a slim body between them, a twin tail */
export function heavyKit() {
  const { G, G2, G3, BELLY, W1, W2, YEL } = AIR, Y = 2.2, parts = [], n = 12, camo = (i, k) => { const u = face(k, n); return u < -0.3 ? BELLY : (i * 5 + k * 3) % 7 < 3 ? G2 : u > 0.8 ? G3 : G; };
  parts.push(...rim(tube([[-15.8, 0.8, 0.8, 0.4], [-11, 1.2, 1.3, 0.3], [-6, 1.75, 1.9, 0.1], [0, 2.05, 2.2], [6, 2, 2.05], [10.5, 1.7, 1.7, -0.1], [13.2, 1.1, 1.15, -0.2], [14.2, 0.55, 0.6, -0.25]], 0, Y, camo), 0.4), ...canopy(Y + 1.35, -0.8, 1.3, 1.6, 4.9, [0.55, 0.1, -0.4]));
  const WS = [[1, 4.8, -6, 1.7, 1.5], [5, 4.7, -6, 1.6, 1.55], [9.8, 3.7, -5.2, 1.3, 1.65], [13.4, 2.8, -4.7, 1, 1.8], [16.6, 2, -4.3, 0.75, 1.95], [17.9, 1.5, -4, 0.5, 2], [19.2, 0.3, -3, 0.28, 2.05]];
  for (const sd of [1, -1]) {
    parts.push(...rim(foil(WS, sd, (i, k) => k > 3 ? BELLY : i === 5 ? YEL : i === 4 ? (k < 2 ? G3 : G) : i < 2 ? (k % 2 ? G : G2) : (i + k) % 3 ? W1 : W2), 0.45), ...cross(sd * 13.6, foilTop(WS, 13.6) + 0.05, -1.1, 4.8), box(4.6, 0.1, 0.16, sd * 13.4, foilTop(WS, 13.4) - 0.34, -3.6, INK));
    parts.push(...rim(tube([[-9.4, 0.5, 0.6, 0.5], [-7, 1.3, 1.4, 0.4], [-2, 2, 1.95, 0.3], [4, 2.2, 2.1, 0.2], [8.6, 2.15, 2.05, 0.1], [9.6, 2.1, 2, 0.1], [10.8, 1.6, 1.6, 0.1]], sd * 7.2, Y, (i, k) => i === 4 ? STEEL : camo(i + 1, k)), 0.4), spinner(sd * 7.2, Y + 0.1, 10.8, 1.45, 2.6, YEL));
    for (const q of [1, -1]) parts.push(...[7.2, 6.2, 5.2].map(z => box(0.6, 0.4, 0.65, sd * 7.2 + q * 2.1, Y + 0.9, z, DARK)));
    parts.push(box(1.7, 0.5, 2.4, sd * 7.2, Y + 2.2, 0.6, G2), ...rim(foil([[0.4, -10.9, -15.6, 0.8, 2.6], [5, -11, -15.4, 0.65, 2.65], [8.9, -11.2, -15.2, 0.5, 2.7]], sd, (i, k) => k > 3 ? BELLY : k > 1 ? W2 : W1), 0.35), ...rim(fin(sd * 9.1, [[-10, 2.2], [-11.4, 5], [-15.4, 5.2], [-16.7, 3], [-15.8, 1], [-11.2, 0.9]], 0.3, G), 0.3), rod(0.26, 0.22, 2.4, sd * 0.8, Y - 0.1, 12.6, GUN, 6));
  }
  return plane(parts, [-1, 1].map(s => [s * 7.2, Y + 0.1, 11.3, 4.4]), 15.6);
}
/* the bomber: four engines, a deep body with a glazed nose, a turret on its back, a twin tail */
export function bomberKit() {
  const O1 = lin(0x5d6838), O2 = lin(0x788048), O3 = lin(0x434c28), UNDER = lin(0x5a604c), Y = 3, parts = [], n = 14, camo = (i, k, u) => u < -0.35 ? UNDER : ((i * 2 - k) % 7 + 7) % 7 < 2 ? O3 : u > 0.75 ? O2 : O1;
  parts.push(...rim(tube([[-20.4, 0.9, 1, 1], [-16, 1.9, 2.1, 0.7], [-10, 2.9, 3, 0.3], [-3, 3.75, 3.6, 0.05], [4, 3.95, 3.7], [9.4, 3.8, 3.5], [12.4, 3.3, 3.05, -0.1], [15, 2.4, 2.2, -0.25], [16.9, 1, 1, -0.35]], 0, Y, (i, k) => i > 4 && face(k, n) > -0.6 ? (k % 3 === 1 ? GLINT : GLASS) : camo(i, k, face(k, n)), n), 0.45));
  for (const [z, w, h, y] of [[9.4, 3.85, 3.55, 0], [12.4, 3.35, 3.1, -0.1], [15, 2.45, 2.25, -0.25]]) parts.push([new THREE.TorusGeometry(1, 0.05, 4, 16).scale(w, h, 3).translate(0, Y + y, z), INK]); /* (the nose's frames) */
  parts.push(box(0.3, 0.3, 6.4, 0, Y + 2.95, 12.2, INK, 0, 0.3), ...canopy(Y + 2.9, 5.2, 2.1, 1.9, 3.5, [0.4, -0.3], 0.3));
  parts.push(cyl(2, 2.2, 0.8, 0, Y + 3.2, -7.6, O3, 1, 1, 14), ...rim([new THREE.SphereGeometry(1.75, 12, 6, 0, 2 * PI, 0, PI / 2).translate(0, Y + 3.5, -7.6), GLASS], 0.25), box(1.2, 0.12, 1.2, 0.2, Y + 5.2, -7.6, GLINT), ...both(s => rod(0.26, 0.26, 3, s * 0.7, Y + 4.1, -11.6, GUN, 6))); /* (the turret) */
  const WS = [[2, 1.2, -8.4, 2.3, 2.5], [8, 0.9, -8.2, 2, 2.6], [13, 0.4, -7.9, 1.65, 2.8], [17.4, 0, -7.5, 1.35, 3], [22, -0.6, -7, 1, 3.2], [25.4, -1.5, -6.4, 0.65, 3.35], [27.7, -3, -5.2, 0.3, 3.45]];
  for (const sd of [1, -1]) {
    parts.push(...rim(foil(WS, sd, (i, k) => k > 3 ? UNDER : (((sd > 0 ? i - k : i + k) % 4) + 4) % 4 === 0 ? O3 : k === 1 ? O2 : O1), 0.45), ...cross(sd * 20.6, foilTop(WS, 20.6) + 0.05, -3.8, 5), box(8, 0.12, 0.2, sd * 20.6, foilTop(WS, 20.6) - 0.45, -6.3, INK));
    for (const [x, zb, w] of [[9, -11.6, 1.85], [17, -10.6, 1.75]]) { const y = foilTop(WS, x) - 0.5;
      parts.push(...rim(tube([[zb, 0.4, 0.5, 0], [zb + 3.4, w * 0.75, w * 0.7], [-3, w, w * 0.95], [2.6, w * 1.05, w], [3.4, w, w * 0.95], [4.2, w * 0.7, w * 0.7]], sd * x, y, (i, k) => i === 3 ? DARK : camo(i, k, face(k, 12))), 0.35), spinner(sd * x, y, 4.2, w * 0.6, 1.4, O3), ...both(q => box(0.4, 0.4, 2.4, sd * x + q * w, y + 0.4, 0.8, lin(0x4a3424)))); }
    parts.push(...rim(foil([[1, -15.2, -20.6, 1.1, 4], [7, -15.3, -20.6, 0.9, 4.05], [12.2, -15.6, -20.4, 0.7, 4.1]], sd, (i, k) => k > 3 ? UNDER : k === 1 ? O2 : k === 3 ? O3 : O1), 0.4), ...rim(fin(sd * 12.6, [[-13.7, 3.6], [-15.2, 7], [-19.6, 7.4], [-21.6, 4.6], [-20.6, 2], [-15.2, 1.8]], 0.4, O2), 0.35));
  }
  return plane(parts, [-17, -9, 9, 17].map(x => [x, foilTop(WS, abs(x)) - 0.5, 4.9, 4]), 22);
}
/* the Sower: a big twin-engined bomber in splinter camouflage, a long glazed roof. The game draws it nose up (it flies the player's way): built nose to +z, then turned */
export function sowerKit() {
  const K1 = lin(0x8d8a78), K2 = lin(0xa5a18b), D1 = lin(0x5f605a), D2 = lin(0x45474a), UNDER = lin(0x5c6064), YEL = AIR.YEL, Y = 3.8, parts = [], n = 14;
  const splinter = (i, k, sd = 1) => { const q = (((sd > 0 ? i - k : i + k + 1) % 5) + 5) % 5; return q < 2 ? D1 : q === 2 && k === 1 ? K2 : K1; }; /* (slanted bands) */
  parts.push(...rim(tube([[-37.6, 0.8, 0.9, 1.3], [-30, 1.9, 2.1, 1], [-21, 3.2, 3.3, 0.5], [-11, 4.3, 4.3, 0.15], [-2, 5, 4.9], [8, 5.5, 5.1], [18, 5.6, 5.1], [27, 5.5, 4.9], [32.4, 4.8, 4.3, -0.1], [36.2, 3.3, 3, -0.2], [38.4, 1.2, 1.2, -0.3]], 0, Y, (i, k) => { const u = face(k, n); return u < -0.35 ? UNDER : i > 7 ? (i === 8 ? D1 : K1) : splinter(i, (k >> 1) + 1); }, n), 0.5));
  parts.push(...canopy(Y + 3.8, 15.4, 3.5, 3.1, 11.4, [0.72, 0.42, 0.1, -0.22, -0.55], 0.34), ...both(s => [rod(0.32, 0.26, 3.4, s * 1.5, Y + 1.4, 35.6, GUN, 6), box(0.24, 0.24, 15, s * 1.75, Y + 6.45, 15.6, INK)]), ...both(s => rod(0.26, 0.26, 3.6, s * 0.7, Y + 5.2, 0.6, GUN, 6)), cyl(0.14, 0.2, 3.6, 0, Y + 6, -3.6, DARK, 1, 1, 5));
  const WS = [[4, 19, -5, 3.2, 3.2], [12, 18.6, -4.7, 2.9, 3.3], [18.6, 18, -4.2, 2.5, 3.45], [27.4, 16.6, -3.2, 2.1, 3.7], [34, 14.8, -2.2, 1.65, 3.95], [40.4, 12.6, -1, 1.2, 4.2], [46, 10.2, 0.6, 0.8, 4.4], [49.6, 8.2, 2.2, 0.5, 4.55], [51.2, 6.4, 4, 0.25, 4.6]];
  for (const sd of [1, -1]) { const X = sd * 23, NY = Y + 0.5;
    parts.push(...rim(foil(WS, sd, (i, k) => k > 3 ? UNDER : splinter(i, k, sd)), 0.5), box(12, 0.14, 0.24, sd * 36, foilTop(WS, 36) - 0.85, -0.1, INK), box(9, 0.14, 0.24, sd * 12, foilTop(WS, 12) - 1.4, -1.9, INK), box(1.8, 0.4, 0.7, sd * 34.6, foilTop(WS, 34.6) - 0.62, 13.7, WHITE));
    parts.push(...rim(tube([[-9, 2.6, 1.7, 0], [-6, 3.7, 2.8], [1, 4.3, 3.7], [12, 4.5, 4], [22, 4.4, 4], [26, 4.3, 3.9], [27.6, 4.2, 3.8], [29.4, 3, 2.8]], X, NY, (i, k) => i === 0 ? D2 : i === 5 ? DARK : face(k, n) < -0.35 ? UNDER : splinter(i + 1, k >> 1, sd), n), 0.45), spinner(X, NY, 29.4, 2.2, 4.4, YEL), ...both(q => [0, 1, 2, 3].map(i => box(0.8, 0.6, 1.3, X + q * 4.2, NY + 1.2, 16.4 + i * 1.9, lin(0x5a3626)))), box(4.6, 0.5, 1.8, X, NY + 2.5, -5.4, DARK), box(3.4, 0.7, 4.4, X, NY + 3.8, 8, D1));
    parts.push(...rim(foil([[1.4, -26.4, -35.6, 1.5, 4.6], [8, -26.9, -35.4, 1.2, 4.7], [14.6, -28.2, -34.6, 0.85, 4.8], [18.8, -29.8, -33.4, 0.5, 4.9], [20.6, -31, -32.4, 0.25, 4.95]], sd, (i, k) => k > 3 ? UNDER : splinter(i + 1, k, sd)), 0.45), box(11, 0.12, 0.22, sd * 9, 5.1, -33, INK));
  }
  parts.push(...rim(fin(0, [[-25.4, Y + 3], [-30, Y + 8.6], [-35.4, Y + 9.2], [-38, Y + 5], [-37.6, Y + 1.6]], 0.42, D1), 0.35));
  const K = plane(parts, [-23, 23].map(x => [x, Y + 0.5, 31, 8]), 40); K.geo.rotateY(PI); K.pg.rotateY(PI); return K;
}

/* ---------- the tank */
let beltTex = null;
export function belts({ W = 9, xi = 5.1, half = 12, r = 2.4, pitch = 2 } = {}) { /* the tracks: a belt of links round the wheels, the texture along it; two frames, half a link apart */
  if (!beltTex) { const c = document.createElement('canvas'); c.width = 4; c.height = 16; const x = c.getContext('2d'); x.fillStyle = '#131316'; x.fillRect(0, 0, 4, 16); x.fillStyle = '#3a3b41'; x.fillRect(0, 2, 4, 7); x.fillStyle = '#54565e'; x.fillRect(0, 3, 4, 2);
    beltTex = [0, 0.5].map(o => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.offset.y = o; return t; }); }
  const L = [], arc = (z, y, r, a0, a1, n) => { for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; L.push([z + cos(a) * r, y + sin(a) * r]); } };
  const ze = half - r - 0.35, zl = ze - r * 0.98, ye = r + 0.2, rl = r * 0.667, yl = rl + 0.05;
  arc(ze, ye, r, -0.95, PI / 2, 6); arc(-ze, ye, r, PI / 2, PI + 0.95, 6); arc(-zl, yl, rl, PI + 0.95, 1.5 * PI, 2); arc(zl, yl, rl, -PI / 2, -0.95, 2);
  const pos = [], uv = [], len = []; let s = 0; for (let i = 0; i <= L.length; i++) { len.push(s); const a = L[i % L.length], b = L[(i + 1) % L.length]; s += hypot(b[0] - a[0], b[1] - a[1]); } const per = round(s / pitch) / len[L.length];
  for (const sd of [1, -1]) { const xo = sd * W, xn = sd * xi, q = (a, b, c, d, u) => { const T = sd < 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c], U = sd < 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]; T.forEach((v, i) => { pos.push(...v); uv.push(...u[U[i]]); }); };
    for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length], v0 = len[i] * per, v1 = len[i + 1] * per; q([xn, a[1], a[0]], [xn, b[1], b[0]], [xo, b[1], b[0]], [xo, a[1], a[0]], [[0, v0], [0, v1], [1, v1], [1, v0]]);
      const k = 0.88, m = p => [p[0] * k, ye + (p[1] - ye) * 0.79], A = m(a), B = m(b); q([xo, a[1], a[0]], [xo, b[1], b[0]], [xo, B[1], B[0]], [xo, A[1], A[0]], [[0, 0.02], [0, 0.02], [0, 0.02], [0, 0.02]]); } }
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
  return { hull, hullMat: beltTex.map(mk), wheels: merge(body), wheelMat: mat, tur: merge(tur), turMat: mat, body: mat, hit: hitMat(), deck: DECK, under: 0, len: 24, guns: [{ x: 0, z0: 5, z1: 15.7, r: 1.32 }] };
}

/* the bigger tanks' common parts: tracks, hull, wheels, lamps, grilles; `C` its colours [side, light, shade, dark], W and L half its width and length */
const cupola = (x, y, z, r, C, slit = DARK) => [...rim(cyl(r, r * 1.14, 1.4, x, y + 0.6, z, C[0], 1, 1, 14), 0.22), cyl(r * 0.7, r * 0.8, 0.35, x, y + 1.45, z, C[1], 1, 1, 12), box(r * 0.75, 0.25, 0.38, x, y + 1.7, z, C[3]), ...Array.from({ length: 6 }, (_, i) => box(r * 0.45, 0.42, 0.32, x + sin(i * PI / 3) * r * 1.06, y + 0.85, z + cos(i * PI / 3) * r * 1.06, slit, i * PI / 3))];
const hatch = (x, y, z, w, l, C) => [box(w, 0.28, l, x, y, z, C[0]), box(0.28, 0.34, l, x, y + 0.03, z, C[3])];
/* a gun along +z: the tube, a collar part of the way, a muzzle brake with its bore */
const cannon = (x, y, z0, z1, r, { collar = 0, brake = 2.6, k = 1.3, band = STEEL } = {}) => [...rim(rod(r, r * 0.88, z1 - brake - z0 + 0.3, x, y, z0, GUN, 14), 0.3), ...(collar ? [rod(r * 1.25, r * 1.25, 1, x, y, collar, band, 14)] : []), ...rim(rod(r * k, r * k, brake, x, y, z1 - brake, GUN, 14), 0.28), rod(r * k * 1.06, r * k * 1.06, 0.5, x, y, z1 - brake * 0.72, STEEL, 14), rod(r * 0.75, r * 0.75, 0.12, x, y, z1 - 0.05, DARK, 12)];
function panzer(o) {
  const { W, L, xi, r, deck, C, lamp, spots = () => null } = o, [S1, S2, S3, S4] = C, w = xi + 0.1, q = L / 12, h = deck / 7.1, hull = belts({ W, xi, half: L, r, pitch: 2.2 }), mat = paint({ roughness: 0.72 });
  const P = [[11.7, 3.3], [10.2, 4.7], [8.2, 6.2], [5.6, 7.1], [0, 7.1], [-5, 7.1], [-10.2, 7.1], [-11.6, 5.8], [-11.3, 2.4], [-9, 1.4], [9, 1.4], [11, 2.2]].map(([z, y]) => [z * q, y * h]);
  const body = [...rim(skin([-w, -w * 0.4, w * 0.3, w].map(x => P.map(([z, y]) => [x, y, z])), (i, k) => k > 7 ? S4 : spots(i, k) || (k === 7 ? S3 : k < 3 ? S2 : S1), 0.3), 0.45)];
  const lx = w * 0.72, ye = r + 0.2, ze = L - r - 0.35, rm = r * 0.63, n = o.wheels, span = ze - r * 1.5;
  body.push(...both(s => [rod(1.2, 1.2, 1.4, s * lx, 5.9 * h, 8.9 * q, INK, 12), rod(0.88, 0.88, 0.2, s * lx, 5.9 * h, 8.9 * q + 1.32, lamp, 12), box(w * 0.42, 0.3, 1.8, s * w * 0.48, 6.75 * h, 6.8 * q, S1, 0, 0.32), box(w * 0.28, 0.42, 0.3, s * w * 0.48, 6.55 * h, 7.95 * q, DARK, 0, 0.32), box(1, 0.6, 0.5, s * lx, 6.2 * h, -11.6 * q, lin(0xd8551c))]));
  for (const s of [1, -1]) { const wheel = (z, y, R) => body.push(axle(R, 0.5, s * (W - 0.05), y, z, S4, 14), axle(R * 0.68, 0.75, s * (W - 0.05), y, z, S1, 12), axle(R * 0.27, 1, s * (W - 0.05), y, z, S4, 8)); wheel(ze, ye, r * 0.71); wheel(-ze, ye, r * 0.71); for (let i = 0; i < n; i++) wheel(-span + 2 * span * i / (n - 1), rm + 0.3, rm); }
  body.push(...o.fit(q, h, w));
  const mk = t => new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, metalness: 0.2, envMapIntensity: 0.35 });
  return { hull, hullMat: beltTex.map(mk), wheels: merge(body), wheelMat: mat, tur: merge(o.turret), turMat: mat, body: mat, hit: hitMat(), deck, under: 0, len: 2 * L, guns: o.guns };
}
/* the heavy tank: broad, pale grey, a long gun with a double muzzle brake */
export function heavyTankKit() {
  const C = [0x94989e, 0xb4b8bd, 0x70747a, 0x3c3f45].map(lin), WOOD = lin(0x6e5236), dirt = (i, k, L) => L.some(([a, b, c, d]) => i >= a && i <= b && k >= c && k <= d);
  const turret = [cyl(6.6, 6.8, 0.5, 0, 0.2, -1.6, C[3], 1, 1, 20), ...rim(shell(facet(7.2, -9.9, 5.7, 2.9, 3.3), 0.35, [[0, 0.95], [1.1, 1], [3, 0.95], [4.3, 0.81], [4.9, 0.65]], (i, k) => i === 0 ? C[2] : dirt(i, k, [[1, 2, 1, 2], [2, 3, 5, 6], [1, 3, 10, 11], [1, 1, 14, 15]]) ? C[2] : i > 1 ? C[1] : C[0]), 0.45), ...rim(box(8, 2.4, 1.6, 0, 2.2, -10, C[2]), 0.3),
    ...cupola(-3, 4.9, -4.4, 2.1, C), ...hatch(2.5, 5.35, -4.6, 2.4, 2.4, C), cyl(0.55, 0.65, 0.7, 3.4, 5.4, -0.6, C[3], 1, 1, 8), [new THREE.SphereGeometry(0.65, 10, 6).translate(3.4, 5.95, -0.6), lin(0xffa53c)], cyl(0.1, 0.14, 6.5, 4.8, 7, -7.4, DARK, 1, 1, 5), ...both(s => [0, 1, 2].map(i => rod(0.42, 0.42, 1.4, s * 6.7, 3.3, 0.2 + i * 1.05, GUN, 6))),
    ...rim(shell(facet(3.8, 4.6, 7.2, 1), 1, [[0, 0.85], [0.7, 1], [2.6, 1], [3.3, 0.85]], C[2]), 0.3), rod(2.1, 1.85, 2.2, 0, 2.7, 6.9, C[0], 14), ...cannon(0, 2.7, 7.4, 20.6, 1.4, { collar: 12, brake: 1.5, k: 1.45 }), ...rim(rod(1.95, 1.95, 1.1, 0, 2.7, 16.9, GUN, 14), 0.25)];
  return panzer({ W: 11, L: 15, xi: 6.5, r: 2.9, deck: 8.6, C, lamp: lin(0xfff0a8), wheels: 5, spots: (i, k) => dirt(i, k, [[0, 0, 1, 2], [2, 2, 4, 4], [1, 1, 6, 6]]) ? C[2] : null, turret, guns: [{ x: 0, z0: 7, z1: 20.6, r: 1.4 }],
    fit: (q, h, w) => [...[0, 1, 2, 3, 4].flatMap(i => both(s => box(w * 0.7, 0.24, 0.6, s * w * 0.46, 8.6, -12.4 + i * 1.15, DARK))), ...both(s => [...rim(box(1.5, 0.4, 25, s * 7.2, 6.5, -0.4, C[2]), 0.25), ...rim([new THREE.CylinderGeometry(1, 1, 3, 12).translate(s * 2.8, 8, -15), C[3]], 0.2)]), ...[-2.4, -0.8, 0.8, 2.4].map(x => box(1.3, 0.5, 1.6, x, 5.8, 12.9, GUN, 0, 0.77)), box(0.55, 0.55, 8, 7.2, 7, 1, WOOD), box(1.1, 0.45, 1.5, 7.2, 7, 5.6, STEEL), box(1.3, 1.3, 2.8, -7.2, 7.3, -6.6, C[0]), box(0.45, 0.45, 6, -7.2, 7, 2.2, STEEL)] });
}
/* the Drilling: low and wide, skirts over its tracks, three guns side by side in one collar */
export function drillingKit(silver) {
  const C = (silver ? [0x8d95a0, 0xb3bac4, 0x6d747f, 0x363a42] : [0x5b626d, 0x7a828d, 0x454b55, 0x282b31]).map(lin), LENS = lin(0x86c4ea), PALE = lin(silver ? 0xd6dce2 : 0x9aa1ab), patch = (i, k, L) => L.some(([a, b, c, d]) => i >= a && i <= b && k >= c && k <= d);
  const turret = [cyl(6.6, 6.9, 0.6, 0, 0.2, -0.6, C[3], 1, 1, 20), ...rim(shell(facet(9.1, -7.2, 5.1, 2.8, 3), 0.35, [[0, 0.95], [1.1, 1], [2.9, 0.96], [4.1, 0.84], [4.6, 0.7]], (i, k) => i === 0 ? C[2] : patch(i, k, [[1, 2, 2, 3], [2, 3, 6, 7], [1, 3, 11, 12], [1, 1, 15, 15]]) ? C[2] : i > 1 ? C[1] : C[0]), 0.45),
    ...cupola(-3, 4.6, -2.8, 2.2, C, LENS), ...hatch(3.4, 5.05, -3.4, 2.6, 2.6, C), box(2.8, 0.6, 1.2, 3.6, 5.1, 0.4, C[3]), box(2.2, 0.35, 0.3, 3.6, 5.2, 1.05, LENS), cyl(0.1, 0.14, 7, 6.4, 6.8, -5.4, DARK, 1, 1, 5), ...both(s => [...rim(box(1.6, 1.5, 3.4, s * 8.6, 2.6, -1.6, C[2]), 0.25), box(1.2, 0.8, 0.3, s * 8.7, 2.7, 0.2, LENS)]),
    ...rim(shell(facet(5.8, 4, 6.8, 1.1), 0.9, [[0, 0.88], [0.7, 1], [2.7, 1], [3.4, 0.88]], C[2]), 0.3), ...[-3, 0, 3].flatMap(x => [rod(1.45, 1.3, 1.6, x, 2.6, 6.6, C[0], 12), ...rim(rod(1.12, 1.02, 11, x, 2.6, 7, GUN, 12), 0.22), rod(1.22, 1.22, 0.5, x, 2.6, 12.4, STEEL, 12), rod(1.25, 1.25, 1.8, x, 2.6, 18.6, GUN, 12), rod(0.8, 0.8, 0.12, x, 2.6, 20.35, DARK, 10)]), ...rim(shell(facet(4.9, 16, 18.8, 0.7), 1.1, [[0, 0.92], [0.6, 1], [2.4, 1], [3, 0.92]], C[2]), 0.3), box(8.6, 0.2, 0.6, 0, 4.15, 16.7, PALE)];
  return panzer({ W: 12, L: 15, xi: 7, r: 2.8, deck: 8.5, C, lamp: LENS, wheels: 5, spots: (i, k) => patch(i, k, [[0, 0, 2, 3], [2, 2, 1, 1], [1, 1, 5, 5]]) ? C[2] : null, turret, guns: [-3, 0, 3].map(x => ({ x, z0: 6, z1: 20.4, r: 1.12 })),
    fit: (q, h, w) => [...[0, 1, 2, 3, 4, 5].map(i => box(1, 0.24, 4.4, -4.5 + i * 1.8, 8.5, -11, DARK)), ...both(s => [...rim(cyl(1.3, 1.4, 0.7, s * 2.6, 8.7, -7, C[3], 1, 1, 12), 0.2), ...[0, 1, 2, 3, 4].flatMap(i => [...rim(box(2.7, 0.55, 4.5, s * 9.6, 6.5, -10 + i * 4.9, i % 2 ? C[0] : C[1]), 0.22)]), box(0.5, 0.3, 24, s * 8.2, 6.9, -0.2, PALE)]), box(9.4, 0.5, 0.8, 0, 7.45, 9.9, PALE, 0, 0.6), box(6.5, 0.6, 1.2, 0, 5.75, 12.6, GUN, 0, 0.77)] });
}
/* the Allied tank (the 3D page's own: bridge.js, CHASE): tall and rounded where the empire's are boxed, a cast dome of a turret, pale sand with olive waves, a white star on its deck so that it is told at a glance.
   burnt: the same, black from the fire */
export function alliedTankKit(burnt) {
  const C = [0xb89f6a, 0xcbb582, 0x8d774b, 0x4a3f2a].map(lin), OLIVE = lin(0x5c6838), CANVAS = lin(0x9a8250), dirt = (i, k, L) => L.some(([a, b, c, d]) => i >= a && i <= b && k >= c && k <= d);
  const ring = (r, y, z = -0.6, n = 16) => Array.from({ length: n }, (_, i) => { const a = (i + 0.5) / n * 2 * PI; return [sin(a) * r, y, z + cos(a) * r * 1.1]; });
  const star = (r, y, z) => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * PI / 5, q = i % 2 ? r * 0.42 : r; s[i ? 'lineTo' : 'moveTo'](sin(a) * q, cos(a) * q); } return [new THREE.ShapeGeometry(s).rotateX(-PI / 2).translate(0, y, z), WHITE]; };
  const turret = [cyl(5.6, 5.9, 0.6, 0, 0.2, -0.6, C[3], 1, 1, 18), ...rim(skin([ring(5.5, 0.4), ring(6.5, 1.5), ring(6.4, 3.4), ring(5.2, 5), ring(3, 5.8)], (i, k) => dirt(i, k, [[0, 3, 2, 5], [0, 2, 9, 12]]) ? OLIVE : i > 1 ? C[1] : C[0], 1.2), 0.45), ...rim(box(6.4, 2.6, 3.2, 0, 2.6, -8.6, CANVAS), 0.3),
    ...cupola(-2.2, 5.1, -2, 1.7, C), ...hatch(2, 5.75, -1.8, 1.7, 1.9, C), cyl(0.1, 0.14, 7, 3.6, 7.6, -5, DARK, 1, 1, 5), ...rim(box(5.4, 2.8, 2, 0, 2.6, 5.8, C[2]), 0.3), ...cannon(0, 2.7, 6.4, 16.4, 1.05, { collar: 9, brake: 1.6, k: 1.3 }), star(2.5, 5.95, 1.7)];
  const K = panzer({ W: 9, L: 12.5, xi: 5.1, r: 2.5, deck: 8, C, lamp: lin(0xfff0b8), wheels: 5, spots: (i, k) => dirt(i, k, [[0, 0, 1, 3], [2, 2, 4, 6]]) ? OLIVE : null, turret, guns: [{ x: 0, z0: 6, z1: 16.4, r: 1.05 }],
    fit: (q, h, w) => [...both(s => [...rim(box(1.4, 0.4, 21, s * 6, 6, -0.4, C[2]), 0.25), ...rim(box(2.4, 1.5, 3.6, s * 5.6, 7, -6.6, s > 0 ? CANVAS : C[2]), 0.22)]), star(2.9, 8.15, -8.8), ...[-1.7, 0, 1.7].map(x => box(1.3, 0.5, 1.5, x, 5.4, 10.8, GUN, 0, 0.77)), box(0.5, 0.5, 7, 6, 6.6, 2, lin(0x7a5630))] });
  if (burnt) { K.turMat = K.wheelMat = K.body = K.wheelMat.clone(); K.wheelMat.color.set(0x6a5a4c); K.hullMat.forEach(m => m.color.set(0x80766e)); } return K;
}
/* the Buechse: narrow and long, a small wedge of a turret with the range finder's arms out to both sides, and a very long gun */
export function buechseKit(night) {
  const C = (night ? [0x8a9a6c, 0xa9b98a, 0x67764e, 0x34402a] : [0x5e6e3c, 0x7c8a50, 0x465430, 0x232a18]).map(lin), TAN = lin(0xa8854c), LENS = lin(0x9ad0f0), CREAM = lin(0xdccfa8), patch = (i, k, L) => L.some(([a, b, c, d]) => i >= a && i <= b && k >= c && k <= d);
  const plan = [[5.2, -6.2], [5.7, -3], [5.7, 0], [4.4, 2.6], [2.6, 5.4], [0, 5.6], [-2.6, 5.4], [-4.4, 2.6], [-5.7, 0], [-5.7, -3], [-5.2, -6.2], [0, -6.4]];
  const turret = [cyl(4.9, 5.1, 0.6, 0, 0.2, -0.4, C[3], 1, 1, 18), ...rim(shell(plan, 0.35, [[0, 0.95], [1, 1], [3.4, 0.94], [4.7, 0.78], [5.3, 0.6]], (i, k) => i === 0 ? C[2] : patch(i, k, [[1, 2, 2, 2], [2, 3, 7, 7], [1, 1, 9, 9]]) ? TAN : patch(i, k, [[1, 3, 4, 4], [2, 3, 0, 0], [1, 2, 8, 8]]) ? C[2] : i > 1 ? C[1] : C[0]), 0.42),
    ...both(s => [...rim(skin([[4.6, -4, 1.5, 1.5], [9, -5.2, 1.15, 1.15], [12.6, -6, 0.9, 0.9]].map(([x, z, a, b]) => [[-a, -b], [-a, b], [a, b], [a, -b]].map(([p, q]) => [s * x, 3.3 + q, z + p])), i => i ? C[2] : C[0], 0.5), 0.3), ...rim(cyl(1.6, 1.6, 2.7, s * 13, 3.3, -6, C[3], 1, 1.25, 12), 0.25), rod(1, 1, 0.3, s * 13, 3.4, -4.2, LENS, 12), box(1.2, 0.3, 1.4, s * 13, 4.75, -6, LENS)]),
    ...cupola(-1.9, 5.4, -3.4, 1.6, C), ...hatch(2, 5.8, -3.2, 1.8, 2, C), cyl(0.1, 0.14, 6.5, 3.6, 7.4, -5.4, DARK, 1, 1, 5), ...rim(shell(facet(2.7, 3.4, 6.8, 0.8), 1.2, [[0, 0.85], [0.7, 1], [2.5, 1], [3.2, 0.85]], C[2]), 0.28), rod(1.75, 1.45, 2.6, 0, 2.8, 6.4, C[0], 14), ...cannon(0, 2.8, 7, 34, 1.15, { collar: 18.4, brake: 4, k: 1.75, band: CREAM }), box(4.7, 0.9, 0.7, 0, 2.8, 32.6, DARK)];
  return panzer({ W: 9, L: 18, xi: 5, r: 2.7, deck: 10.1, C, lamp: LENS, wheels: 7, spots: (i, k) => patch(i, k, [[1, 1, 1, 2], [2, 2, 4, 4], [0, 0, 6, 6]]) ? TAN : patch(i, k, [[0, 0, 2, 3], [2, 2, 1, 1], [1, 1, 5, 5]]) ? C[2] : null, turret, guns: [{ x: 0, z0: 5, z1: 34, r: 1.15 }],
    fit: (q, h, w) => [box(7, 0.3, 8.4, 0, 10.1, -11, C[3]), ...[0, 1, 2, 3, 4].map(i => box(0.7, 0.4, 8, -2.7 + i * 1.35, 10.2, -11, i % 2 ? C[2] : DARK)), ...both(s => [...rim(box(1.2, 0.4, 28, s * 5.7, 7.6, -0.6, C[2]), 0.22), ...rim([new THREE.CylinderGeometry(0.85, 0.85, 2.6, 10).translate(s * 2.4, 9, -17.6), C[3]], 0.2)]), box(0.5, 0.5, 9, 5.7, 8.1, 2, lin(0x6e5236)), box(1.1, 1.3, 3.4, -5.7, 8.4, -5, C[0]), box(1.1, 1.3, 3.4, -5.7, 8.4, 0, C[0]), ...[-1.6, 0, 1.6].map(x => box(1.3, 0.5, 1.5, x, 6.7, 15.5, GUN, 0, 0.77))] });
}

/* a lorry's front half, up from its frame, and what stands on the ground under it: the canvas truck's and the fuel truck's */
export function truckCab(P1, P2, P3) {
  /* the cab: doors, a rounded roof, split windscreen; the bonnet, its louvres and grille; wings over the front wheels, lamps, bumper, spare wheel */
  const LAMP = lin(0xffe89a), parts = [];
  parts.push(...rim(solid([[-4.7, 7.3], [4.7, 7.3], [4.8, 2.4], [-4.8, 2.4]], 0.2, [[-4.6, 7.1], [4.6, 7.1], [4.7, 2.4], [-4.7, 2.4]], 3.8, P2, P2), 0.4), ...rim(solid([[-4.6, 7.1], [4.6, 7.1], [4.7, 2.4], [-4.7, 2.4]], 3.8, [[-3.9, 5.9], [3.9, 5.9], [4, 2.7], [-4, 2.7]], 6.7, P2, P1), 0.4),
    ...both(s => [box(3.5, 1.9, 0.14, s * 2.05, 5.25, 6.65, GLINT, 0, -0.42), box(0.14, 1.6, 2.3, s * 4.42, 5.2, 4.6, GLASS, 0), box(0.7, 0.9, 0.2, s * 5.4, 4.9, 6.6, DARK), box(0.14, 0.14, 1, s * 4.75, 3, 3.6, DARK)]), box(5.6, 0.14, 2.2, 0, 6.76, 4.3, P2), box(2, 0.2, 1.4, 0, 6.85, 4.3, P3));
  const hood = z => [[3.3, 0.4, z], [3.35, 2.6, z], [2.5, 3.6, z], [0, 3.95, z], [-2.5, 3.6, z], [-3.35, 2.6, z], [-3.3, 0.4, z]];
  parts.push(...rim(skin([hood(7), hood(12.2).map(([x, y, z]) => [x * 0.86, y * 0.93, z])], (i, k) => k === 2 || k === 3 ? P1 : P2, 0.35), 0.4), box(0.16, 0.12, 5, 0, 3.85, 9.6, P3, 0, 0.05), ...both(s => [8.4, 9.3, 10.2].map(z => box(0.2, 1.1, 0.35, s * 3.15, 1.9, z, P3))), box(4.2, 2.6, 0.25, 0, 2, 12.45, DARK), ...[-1.4, -0.7, 0, 0.7, 1.4].map(x => box(0.2, 2.5, 0.2, x, 2, 12.6, STEEL)),
    ...both(s => [...rim(skin([-3.3, -2.4, -0.9, 0.9, 2.4, 3.3].map((z, i) => { const y = [0.2, 1.5, 2.3, 2.3, 1.5, 0.3][i]; return [[s * 3.2, y - 0.5, 7.5 + z], [s * 5.9, y - 0.5, 7.5 + z], [s * 5.9, y - 0.1, 7.5 + z], [s * 3.2, y + 0.1, 7.5 + z]]; }), P2, 0.7), 0.35), cyl(0.85, 0.7, 1.1, s * 4.5, 2.2, 11.6, P3, 1, 1, 10), rod(0.85, 0.85, 0.7, s * 4.5, 2.35, 11.75, LAMP, 10), box(0.7, 0.6, 2.4, s * 3, -0.2, 11.9, GUN)]), box(10.4, 0.9, 0.7, 0, 0, 12.9, GUN));
  return parts;
}
export function truckRun(P2, P3) {
  /* the wheels, and the frame under it all (standing on the ground: they do not bounce with the body) */
  return [box(2.2, 1, 22, 0, 2, -0.4, DARK), ...[-5.6, 7.5].flatMap(z => [axle(0.4, 10, 0, 2.3, z, DARK, 6), ...both(s => [axle(2.35, 1.7, s * 5.2, 2.35, z, DARK, 16), axle(1.25, 1.85, s * 5.2, 2.35, z, P2, 10), axle(0.5, 2.05, s * 5.2, 2.35, z, P3, 6)])]), box(1.6, 1.5, 3, 4.6, 2.1, -0.6, P3), box(1.6, 1.2, 2.2, -4.6, 2.1, -0.6, P3)];
}
/* ---------- the truck */
export function truckKit() {
  const C1 = lin(0x878767), C2 = lin(0x6a6a51), C3 = lin(0x4b4b35), P1 = lin(0x9ea670), P2 = lin(0x77824e), P3 = lin(0x56603a), WOOD = lin(0x7c6844), W2 = lin(0x5e4e34), UP = 2.2; /* (the body's own origin is UP above the ground) */
  const arch = (w, y0, h, z) => { const p = [[w, y0, z]]; for (let i = 0; i <= 8; i++) { const a = i / 8 * PI, c = cos(a), s = sin(a); p.push([w * Math.sign(c) * pow(abs(c), 0.55), y0 + h * (0.45 + 0.55 * pow(s, 0.7)), z]); } p.push([-w, y0, z]); return p; };
  /* the canvas: hoops standing out, the cloth sagging between them */
  const Z = [], n = 5, z0 = -12.4, z1 = 2; for (let i = 0; i <= n * 2; i++) Z.push([z0 + (z1 - z0) * i / (n * 2), i % 2]);
  const tarp = skin(Z.map(([z, sag]) => arch(sag ? 4.75 : 5.1, 2.1, sag ? 6.2 : 6.75, z)), (i, k) => k > 3 && k < 6 ? (i % 2 ? C1 : C2) : i % 4 === 0 || i % 4 === 3 ? C2 : C1, 0.5), parts = [...rim(tarp, 0.45)];
  for (let i = 0; i <= n; i++) { const z = z0 + (z1 - z0) * i / n; parts.push(box(6.6, 0.16, 0.4, 0, 8.86, z + (i ? -0.1 : 0.2), C3)); }
  parts.push(box(6.4, 4.2, 0.2, 0, 4.7, -12.75, DARK), ...rim(box(10, 1.7, 14.6, 0, 1.2, -5.2, WOOD), 0.4), ...both(s => [-10, -6.2, -2.4, 1.2].map(z => box(0.3, 1.9, 0.5, s * 5.15, 1.2, z, W2))), ...both(s => [box(0.12, 0.2, 14.2, s * 5.08, 1.2, -5.2, W2)]), box(7.4, 1.2, 0.3, 0, 1.2, -12.7, W2), ...both(s => box(0.8, 0.5, 0.2, s * 4.2, 0.5, -12.8, lin(0xb8241c))));
  parts.push(...truckCab(P1, P2, P3));
  const mat = paint({ roughness: 0.8, metalness: 0.06 });
  return { key: 'truck', R: { clear: UP }, L: 26, hit: hitMat(), body: merge(parts), bodyMat: mat, tyres: merge(truckRun(P2, P3)), tyreMat: mat, lift: UP };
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
  const D = o.cols || 3, half = o.half ? u => o.half(u * HL) : u => HW * (u > o.sh ? pow(max(0, 1 - pow((u - o.sh) / (1 - o.sh), 1.85)), 0.77) : u < o.st ? pow(max(0, 1 - pow((o.st - u) / (1 + o.st), 2.3) * 0.68), 0.5) : 1);
  const deckY = z => { const f = (z / HL + 1) / 2; return dk + (f > 0.55 ? sheer * pow((f - 0.55) / 0.45, 2) : 0); }, E = o.ink, B = 0.965;
  const sec = z => { const w = half(z / HL), g = w * B, y = deckY(z); return [...Array.from({ length: D + 1 }, (_, j) => [max(0, g - E - 1) * (D === 3 ? [0, 0.36, 0.72, 1][j] : j / D), y]), [max(0, g - E - 0.7), y + 0.75], [max(0, g - E), y + 0.8], [g, y + 0.45], [w, y * 0.55], [w * 0.97, 0.4], [w * 0.9, 0], [w * 0.55, -1.6], [0, -2]]; };
  const pos = [], col = [], quad = (a, b, c, d, k) => { for (const q of [a, b, c, a, c, d]) { pos.push(...q); col.push(...k); } }, K = [...Array(D).fill(0), N.edge, N.edge, INK, N.side, N.low, N.keel, N.keel, N.keel], P = o.plate;
  for (let i = 0; i < o.n; i++) { const z0 = -HL + 2 * HL * i / o.n, z1 = -HL + 2 * HL * (i + 1) / o.n, A = sec(z0), C = sec(z1);
    for (let k = 0; k + 1 < A.length; k++) for (const s of [1, -1]) {
      const h = hash(Math.floor(i / P) + k * 7, s * 3 + o.n), c = k < D ? (i % P === 0 ? o.seam || SEAM : o.tint && o.tint(z0, s * A[k][0]) ? o.tint(z0, s * A[k][0]) : k === D - 1 && hash(i, s * 5 + 1) < 0.14 ? N.rust2 : PLATE[Math.floor(h * 4)]) : k === D + 3 && hash(i, s) < 0.07 ? N.rust2 : k === D + 4 && hash(i, s) < 0.2 ? N.rust2 : K[k];
      const a = [s * A[k][0], A[k][1], z0], b = [s * C[k][0], C[k][1], z1], e = [s * C[k + 1][0], C[k + 1][1], z1], d = [s * A[k + 1][0], A[k + 1][1], z0]; if (s > 0) quad(a, b, e, d, c); else quad(a, d, e, b, c); } }
  const A = sec(-HL); for (let k = 0; k + 1 < A.length; k++) quad([A[k][0], A[k][1], -HL], [A[k + 1][0], A[k + 1][1], -HL], [-A[k + 1][0], A[k + 1][1], -HL], [-A[k][0], A[k][1], -HL], K[max(D + 3, k)]);
  { const w = half(-1) * B, y = deckY(-HL) + 0.82; quad([-w, y, -HL], [-w, y, -HL + E], [w, y, -HL + E], [w, y, -HL], INK); }
  return { part: [smooth(raw(pos, col), 0.55), null], half: z => half(z / HL) * B, deckY };
}
/* the ships' upperworks: a deckhouse, a lit row of windows, a rail along the hull's edge, a torpedo tube */
const block = (w, z0, z1, c, y, h, k, lean, top) => rim(shell(facet(w, z0, z1, c, c * 1.3), y, [[0, 1], [h * 0.8, (1 + k) / 2 + 0.02], [h, k]], (i, j) => i ? top : hash(j, w) < 0.08 ? N.rust2 : j % 4 === 1 ? N.steel : N.house, lean), 0.4); /* (a deckhouse of plates, its front leaning back) */
const windows = (w, y, z, lean) => [box(w * 2 + 0.9, 1.5, 0.3, 0, y, z - 0.08, INK, 0, -lean), ...both(s => [0.28, 0.76].map(q => [new THREE.BoxGeometry(w * 0.4, 0.85, 0.4).rotateZ(s * 0.13).rotateX(-lean).translate(s * w * q, y + (q - 0.5) * 0.3, z), N.amber])), box(w * 2 + 1.5, 0.35, 1.1, 0, y + 1, z - 0.15, N.turLow)]; /* (a lit row of windows under a brow) */
const shipRail = (H, z0, z1, st) => both(s => { const L = []; for (let z = z0; z < z1; z += st) { const a = H.half(z) - 1.3, b = H.half(z + st) - 1.3, y = H.deckY(z) + 1.75, l = hypot(st, b - a); if (b < 0.6) break; L.push(box(0.2, 0.2, l, s * (a + b) / 2, y, z + st / 2, N.edge, s * Math.atan2(b - a, st)), box(0.2, 1.2, 0.2, s * a, y - 0.55, z, N.turLow)); } return L; });
const torp = (r, l, x, y, z) => [...rim([new THREE.CylinderGeometry(r, r, l, 10).rotateX(PI / 2).translate(x, y, z), N.turLow], 0.25), rod(r * 0.8, r * 0.8, 0.1, x, y, z + l / 2, N.red, 10)];
export function shipKit(K) {
  const big = K.key === 'destroyer', mat = paint({ roughness: 0.7, metalness: 0.25 }), Y = big ? 3.4 : 2.1, sup = [], fit = [];
  const H = big ? shipHull(40, 14, 3.4, 2, { n: 60, sh: 0.29, st: -0.7, ink: 1.3, plate: 5 }) : shipHull(17.5, 6.1, 2.1, 1, { n: 30, sh: 0.06, st: -0.6, ink: 1, plate: 4 });
  const rail = (z0, z1, st) => shipRail(H, z0, z1, st);
  if (big) {
    sup.push(...block(6.5, -3.8, 12.9, 1.9, Y - 0.2, 3.1, 0.94, 0.3, N.roof), ...block(5.1, 0.4, 11.4, 1.8, Y + 2.8, 3.5, 0.9, 1.1, N.turTop), ...windows(3.1, Y + 4.7, 10.7, 0.3), box(12.6, 0.4, 2.6, 0, Y + 4.9, 5.2, N.roof), ...both(s => box(0.3, 0.8, 4.4, s * 4.95, Y + 4.7, 6, N.amber)), cyl(1.5, 1.7, 1.2, 0, Y + 6.8, 5.6, N.tur, 1, 1, 14), box(5.2, 0.7, 0.9, 0, Y + 7.6, 5.6, N.turLow), /* (the bridge, its wings, the range finder) */
      cyl(1, 1, 1, 0, Y + 3.3, -1.9, N.steel), cyl(0.85, 0.85, 0.2, 0, Y + 3.85, -1.9, N.amber, 1, 1, 12), /* (the searchlight) */
      box(8, 1.4, 9.6, 0, Y + 0.6, -8.7, N.steel), ...rim(cyl(1, 1.12, 7.2, 0, Y + 3.5, -8.6, N.house, 3.6, 4.3, 20), 0.4), cyl(1.04, 1.05, 0.9, 0, Y + 5.4, -8.6, N.red, 3.7, 4.4, 20), cyl(1.12, 1.05, 1.2, 0, Y + 7.3, -8.6, DARK, 3.7, 4.4, 20), cyl(0.82, 0.82, 0.1, 0, Y + 7.95, -8.6, INK, 3.7, 4.4, 20), /* (the funnel, sooty) */
      ...both(s => [...torp(0.9, 8, s * 8.4, Y + 1.4, -9), box(2, 0.6, 1, s * 8.4, Y + 0.4, -11.4, N.steel), box(2, 0.6, 1, s * 8.4, Y + 0.4, -6.6, N.steel), cyl(1, 1.2, 1.2, s * 8.9, Y + 0.7, 2, N.tur, 1, 1, 10), rod(0.36, 0.36, 3.2, s * 8.9, Y + 1.6, 1.8, GUN, 8), ...[0, 1, 2].map(i => axle(0.8, 1.8, s * 5, Y + 0.9, -36 + i * 1.9, i % 2 ? N.turLow : N.rust2, 10))])); /* (torpedoes, light guns, depth charges) */
    fit.push(cyl(0.24, 0.42, 11, 0, Y + 9.5, 0.7, N.turLow, 1, 1, 6), box(6.6, 0.36, 0.36, 0, Y + 12, 0.7, N.turLow), box(4, 0.36, 0.36, 0, Y + 13.7, 0.7, N.turLow), [new THREE.SphereGeometry(0.6, 8, 6).translate(0, Y + 15.3, 0.7), N.red], cyl(1.2, 1.3, 0.6, 0, H.deckY(33) + 0.3, 33, N.turLow, 1, 1, 12), ...both(s => box(0.4, 0.35, 3.8, s * 1.3, H.deckY(35) + 0.2, 35.2, DARK, s * 0.2)), ...rail(-36, 33, 3.6));
    K.funnelTop.set(0, Y + 8.4, -8.6);
  } else {
    sup.push(...block(3.6, -6.4, 2.5, 1.1, Y - 0.2, 3.2, 0.88, 0.9, N.turTop), ...windows(2.05, Y + 1.9, 2.05, 0.3), ...both(s => box(0.3, 0.7, 2.4, s * 3.45, Y + 1.8, -1, N.amber)), box(1.8, 0.25, 1.8, -0.9, Y + 3.1, -3.8, N.roof), /* (the wheelhouse, its hatch) */
      ...rim(cyl(1, 1.1, 2.2, 0, Y + 1, -9.2, N.house, 1.4, 1.6, 14), 0.25), cyl(1.1, 1.04, 0.7, 0, Y + 2.3, -9.2, DARK, 1.4, 1.6, 14), ...both(s => [...torp(0.7, 7, s * 3.8, Y + 0.85, -8.6), cyl(0.7, 0.7, 1.1, s * 1.7, Y + 0.6, -13.8, s > 0 ? N.rust2 : N.turLow, 1, 1, 10)]));
    fit.push(cyl(0.13, 0.2, 5, 1.2, Y + 5.3, -4.2, DARK, 1, 1, 5), box(2.6, 0.2, 0.2, 1.2, Y + 6.6, -4.2, DARK), [new THREE.SphereGeometry(0.5, 8, 6).translate(-1.4, Y + 3.4, -1.4), N.red], ...rail(-15, 8, 3));
  }
  return Object.assign(K, { hull: merge([H.part]), hullMat: mat, sup: merge(sup), supMat: mat, grey: mat, fit: merge(fit), gun: big ? turret(5.7, 4, [[-2.2, 1.02, 9.6], [2.2, 1.02, 9.6]]) : turret(2.55, 2.1, [[0, 0.72, 6.2]]), gunMat: mat, barrels: null, nBarrels: big ? 2 : 1, mounts: K.mounts.map(m => Object.assign({}, m, { y: H.deckY(m.z) + 0.7 })) });
}

/* (the parts, for models-ground.js and models-big.js) */
export { INK, DARK, GLASS, GLINT, WHITE, GUN, STEEL, raw, box, cyl, rod, axle, smooth, rim, skin, solid, facet, shell, paint, HIT, hitMat, both, cross, face, tube, foil, foilTop, canopy, spinner, fin, plane, cupola, hatch, N, PLATE, SEAM, hash, shipHull, shipRail, turret, block, windows, stout };
