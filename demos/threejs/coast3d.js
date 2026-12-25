/* Feuervogel 3D: level 1's chalk coast drawn (coast.js gives its shape): the ground's material, the trees, the hedges, what stands on the beach, and the buildings of the country behind it.
   The colours are those of a dry summer seen from the air, held back on purpose: straw, dull green, grey chalk; the brown of the mud is what the war has added. Trees are smooth and of several kinds, each
   where it would grow; toward the front they are bare, then broken, then gone. */
import * as THREE from 'three';
import { h2, vn } from './landform.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lin = h => new THREE.Color(h).toArray(), mul = (k, f) => [k[0] * f, k[1] * f, k[2] * f], mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const COAST_LOOK = { sun: [0xffe8c8, 3.0, -300, 330, 150], sky: [0xc6cfd4, 0x7a6c52, 0.85] };

/* ================= the ground */
export function coastTextures(F) {
  const N = F.w * F.h, a = new Uint16Array(N * 4), b = new Uint8Array(N * 4), c = new Uint8Array(N * 4), H = THREE.DataUtils.toHalfFloat, B = v => v < 0 ? 0 : v > 1 ? 255 : v * 255;
  for (let q = 0; q < N; q++) { const o = q * 4; a[o] = H(F.H[q]); a[o + 1] = H(F.nx[q]); a[o + 2] = H(F.nz[q]); a[o + 3] = H(F.track[q]); for (let k = 0; k < 3; k++) b[o + k] = B(Math.sqrt(F.tone[o + k])); b[o + 3] = B(F.tone[o + 3]); c[o] = B(F.mud[q]); c[o + 1] = B(0.5 + F.ao[q] / 16); c[o + 2] = B(((F.dR[q] > 0 ? F.dR[q] : -F.dIn[q]) + 16) / 48); c[o + 3] = B(F.sand[q]); }
  return [[a, THREE.HalfFloatType], [b, THREE.UnsignedByteType], [c, THREE.UnsignedByteType]].map(([d, t]) => { const x = new THREE.DataTexture(d, F.w, F.h, THREE.RGBAFormat, t); x.magFilter = x.minFilter = THREE.LinearFilter; x.needsUpdate = true; return x; });
}
export function coastMat(noise, uT, uP) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0, envMapIntensity: 0.28 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uN: { value: noise }, uT }, uP);
    s.vertexShader = 'attribute vec4 aR; varying vec4 vR; varying vec2 vXZ;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vR = aR; vXZ = position.xz;');
    s.fragmentShader = `varying vec4 vR; varying vec2 vXZ; uniform sampler2D uN, uA, uB, uC; uniform float uT; uniform vec4 uMap;
vec3 gN; float gRough;
vec3 land(){
  float x = vXZ.x + 224.; x = x < 0. ? -x : x > 448. ? 896. - x : x; float row = uMap.x - vXZ.y; vec2 uv = vec2((x * .5 + .5) / uMap.z, ((row - uMap.y) * .5 + .5) / uMap.w);
  vec3 n1 = texture2D(uN, vXZ / 230.).rgb, n2 = texture2D(uN, vXZ / 61.).rgb, n3 = texture2D(uN, vXZ / 23.).rgb, n4 = texture2D(uN, vXZ / 9.3 + .37).rgb;
  vec4 A = texture2D(uA, uv), B = texture2D(uB, uv + (n3.rg - .5) * vec2(1.6 / uMap.z, 1.6 / uMap.w)), C = texture2D(uC, uv);
  float h = A.x, slope = length(A.yz), ao = (C.g - .5) * 16., wat = C.b * 48. - 16.; vec2 g = A.yz; gRough = .96;
  /* what grows: the field's own colour, uneven as real fields are, its rows */
  vec3 col = B.rgb * B.rgb; col *= .80 + .26 * n1.g + .16 * n2.b; col = mix(col, col * vec3(1.16, 1.02, .74), smoothstep(.5, .8, n1.r) * .55); /* (burnt by the sun in patches) */
  float rx = smoothstep(.13, .2, B.a) * (1. - smoothstep(.36, .46, B.a)), ry = smoothstep(.6, .7, B.a); float rows = rx * sin((vXZ.y + n2.r * 2.) * 2.35) + ry * sin((vXZ.x + n2.r * 2.) * 2.35); col *= 1. + .11 * rows; col *= .93 + .14 * n4.g;
  float tram = max(rx * (1. - smoothstep(.35, .8, abs(mod(vXZ.y + n2.r * 2., 19.) - 9.5))), ry * (1. - smoothstep(.35, .8, abs(mod(vXZ.x + n2.r * 2., 19.) - 9.5)))); col = mix(col, vec3(.20, .15, .085), tram * .45); /* (where the plough turned, year after year) */
  /* the beach: pale and dry on top, dark and smooth where the last wave ran, shingle under the cliff */
  float up = clamp((h - .7) / 1.5, 0., 1.); vec3 sand = mix(vec3(.235, .185, .125), vec3(.475, .39, .265), smoothstep(.12, .62, up + (n2.r - .5) * .3)); sand *= .9 + .16 * n3.g + .05 * n4.b; sand = mix(sand, vec3(.42, .40, .36) * (.7 + .5 * n4.g), smoothstep(.55, .75, n2.g + up * .25 - .12) * step(.5, up) * .6); col = mix(col, sand, smoothstep(.3, .7, C.a)); if (h < 1.1) gRough = mix(.96, .55, C.a);
  /* mud: churned, wet in the ruts, straw and grass trodden into it */
  float m = C.r * (1. - .38 * smoothstep(.52, .72, n2.r * .7 + n1.b * .3)) + (n3.r - .5) * .34 + (n4.r - .5) * .16; vec3 earth = mix(vec3(.235, .165, .092), vec3(.145, .098, .055), smoothstep(.35, .75, n2.g * .6 + n3.b * .4)); earth = mix(earth, sand * .72, C.a * .55); float k = smoothstep(.30, .56, m); col = mix(col, mix(col, earth, .55), smoothstep(.10, .34, m)); col = mix(col, earth * (.84 + .34 * n4.g), k);
  float deep = smoothstep(.62, .95, m) * smoothstep(.50, .62, n3.g); col = mix(col, vec3(.085, .066, .048), deep * .62); gRough = mix(gRough, .42, deep * k);
  /* tracks: two bands a tank's width apart, the marks of the links across them */
  float t = A.w + (n4.b - .5) * .8, band = 1. - smoothstep(.9, 1.5, abs(t - 3.9)); col = mix(col, vec3(.115, .083, .055), band * .66); col *= 1. + band * .16 * sin((vXZ.y + vXZ.x * .4) * 3.6);
  /* the road, worn into two lanes */
  float r = abs(vR.x) + (n3.b - .5) * 1.6; vec3 dirt = mix(vec3(.275, .215, .145), vec3(.165, .12, .08), smoothstep(.2, .6, C.r)); col = mix(col, dirt * (.9 + .2 * n3.g), (1. - smoothstep(5.2, 6.8, r)) * (1. - C.a)); col = mix(col, dirt * .60, (1. - smoothstep(.5, 1.2, abs(abs(vR.x) - 2.9 + (n2.g - .5)))) * .75 * (1. - C.a));
  /* chalk, wherever it is too steep for grass: grey white, in beds with thin dark lines of flint, stained where water runs down, and rubble at its foot */
  float st = slope + (n3.g - .5) * .3, ck = smoothstep(.62, 1.05, st) * smoothstep(3.0, 5.0, h) * smoothstep(.12, .3, vR.y); float bed = h * .62 + (n2.g - .5) * 1.5 + vXZ.x * .01, fr = fract(bed); vec3 chalk = mix(vec3(.60, .585, .53), vec3(.72, .71, .66), n2.b) * (.90 + .16 * step(.5, fract(bed * .5))); chalk = mix(chalk, vec3(.20, .19, .17), (1. - smoothstep(.05, .13, abs(fr - .5))) * step(.42, n4.g) * .7);
  float run = texture2D(uN, vec2(vXZ.x / 31., h / 90. + .2)).g; chalk = mix(chalk, vec3(.40, .37, .275), smoothstep(.52, .72, run) * .55); chalk *= .74 + .3 * smoothstep(2., 13., h); chalk = mix(chalk, vec3(.27, .285, .15), smoothstep(16., 21., h + (n3.r - .5) * 8.) * .5); col = mix(col, chalk, ck);
  float scree = smoothstep(.40, .62, st) * (1. - ck) * step(4., h) * .6 * smoothstep(.12, .3, vR.y); col = mix(col, vec3(.42, .40, .33) * (.8 + .4 * n4.g), scree * .55); col = mix(col, vec3(.56, .545, .49) * (.75 + .5 * n4.g), C.a * smoothstep(.54, .62, n4.r) * smoothstep(1.9, 2.6, h) * .8);
  /* water: the river and the ponds */
  float e = wat + (n3.r - .5) * 2.2; col = mix(col, vec3(.10, .115, .05), (1. - smoothstep(1., 5., e)) * .7); if (e < .6) { float in_ = 1. - smoothstep(-.4, .5, e); vec2 fl = vec2(vXZ.x / 44. - uT * .03, vXZ.y / 30.); vec3 w = mix(vec3(.085, .125, .095), vec3(.035, .070, .068), smoothstep(0., -7., e)); w *= .86 + .3 * texture2D(uN, fl).g; w = mix(w, vec3(.42, .47, .46), smoothstep(.66, .8, texture2D(uN, fl * vec2(2.4, 1.6)).b) * .32); col = mix(col, w, in_); gRough = mix(gRough, .25, in_); g *= 1. - in_; }
  col *= 1. + clamp(ao * .16, -.5, .22);
  float bump = .30 + .55 * k; gN = normalize(vec3(-g.x * 1.35 + (n4.r - .5) * bump, 1., -g.y * 1.35 + (n4.g - .5) * bump)); if (e < .4) gN = vec3(0., 1., 0.);
  return col;
}
` + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb = land();').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize((viewMatrix * vec4(gN, 0.)).xyz); vec3 nonPerturbedNormal = normal;');
  };
  m.customProgramCacheKey = () => 'coast'; return m;
}

/* ================= smooth things: a list of triangles with their own normals. Templates are made once and stamped, turned, sized and tinted */
class Soft { constructor() { this.p = []; this.n = []; this.c = []; }
  get size() { return this.p.length; }
  stamp(t, x, y, z, s = 1, yaw = 0, tint = 1, sy = s, warm = 0) { const c = Math.cos(yaw), d = Math.sin(yaw), P = t.p, N = t.n, C = t.c; for (let i = 0; i < P.length; i += 3) { const a = P[i] * s, b = P[i + 2] * s; this.p.push(x + a * c + b * d, y + P[i + 1] * sy, z - a * d + b * c); this.n.push(N[i] * c + N[i + 2] * d, N[i + 1], -N[i] * d + N[i + 2] * c); this.c.push(C[i] * tint * (1 + warm), C[i + 1] * tint, C[i + 2] * tint * (1 - warm)); } }
  /* a lump of leaves: the upper part of a ball, uneven; its normals lean outward from the whole crown, so that lumps flow together. k: colour below, k2: above */
  lump(x, y, z, r, ry, k, k2, seed, cx = x, cy = y, cz = z, fine = 1) { const nU = fine ? 7 : 6, nV = fine ? 3 : 2, pt = (i, j) => { const a = (i % nU) / nU * TAU + seed, v = -0.35 + j / nV * (Math.PI / 2 + 0.35), m = 1 + 0.17 * Math.sin((i % nU) * 2.3 + j * 1.7 + seed * 5), R = r * m; return [x + Math.cos(a) * Math.cos(v) * R, y + Math.sin(v) * ry * m, z + Math.sin(a) * Math.cos(v) * R]; };
    const nor = q => { const u = [(q[0] - x) / r + 0.6 * (q[0] - cx) / r, (q[1] - y) / ry + 0.5, (q[2] - z) / r + 0.6 * (q[2] - cz) / r], l = Math.hypot(...u) || 1; return u.map(v => v / l); }, colr = q => { const t = clamp((q[1] - y) / ry * 0.75 + 0.25, 0, 1); return mix(k, k2, t); };
    for (let j = 0; j < nV; j++) for (let i = 0; i < nU; i++) { const a = pt(i, j), b = pt(i + 1, j), c = pt(i + 1, j + 1), d = pt(i, j + 1); for (const T of j === nV - 1 ? [[a, c, b]] : [[a, c, b], [a, d, c]]) for (const q of T) { this.p.push(...q); this.n.push(...nor(q)); this.c.push(...colr(q)); } } }
  /* a branch or a trunk from a to b */
  rod(a, b, r, r2, k, n = 5) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, u = d.map(v => v / l), s = Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], e = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]], m = Math.hypot(...e), f = e.map(v => v / m), g = [u[1] * f[2] - u[2] * f[1], u[2] * f[0] - u[0] * f[2], u[0] * f[1] - u[1] * f[0]], N = i => { const q = i / n * TAU; return f.map((v, j) => v * Math.cos(q) + g[j] * Math.sin(q)); };
    for (let i = 0; i < n; i++) { const A = N(i), B = N(i + 1), P = [a.map((v, j) => v + A[j] * r), a.map((v, j) => v + B[j] * r), b.map((v, j) => v + B[j] * r2), b.map((v, j) => v + A[j] * r2)]; for (const [q, w] of [[0, A], [1, B], [2, B], [0, A], [2, B], [3, A]]) { this.p.push(...P[q]); this.n.push(...w); this.c.push(...k); } } }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); return g; } }

/* the trees, each about 1 across: oak, beech (a wood's: plain), poplar, willow, apple, thorn (a hedge's bush), pine; bare: killed; stump: broken off */
let KIT = null;
const G = (r, g, b) => [r, g, b], BARK = G(0.105, 0.08, 0.058), CHAR = G(0.05, 0.043, 0.038), PALE = G(0.28, 0.24, 0.19);
function kit() {
  if (KIT) return KIT; const make = f => { const t = new Soft(); f(t); return t; }, rn = (s, i) => h2(s, i, 5);
  const crown = (n, r, y, k, k2, spread, ry = 0.8) => s => t => { t.lump(0, y, 0, r, r * ry, k, k2, s, 0, y, 0); for (let i = 0; i < n; i++) { const a = i / n * TAU + s * 2, d = spread * (0.85 + 0.3 * rn(s, i)), q = r * (0.56 + 0.2 * rn(s, i + 9)); t.lump(Math.cos(a) * d, y - r * 0.12 + r * 0.25 * rn(s, i + 20), Math.sin(a) * d, q, q * ry, mul(k, 0.9 + 0.2 * rn(s, i + 30)), mul(k2, 0.85 + 0.35 * rn(s, i + 40)), s + i, 0, y - 0.1, 0); } };
  const set = f => [1, 2, 3].map(s => make(f(s)));
  const oak = crown(6, 0.33, 0.78, G(0.040, 0.058, 0.018), G(0.150, 0.172, 0.056), 0.33), apple = crown(3, 0.3, 0.6, G(0.055, 0.075, 0.025), G(0.19, 0.215, 0.085), 0.2), thorn = s => t => { for (let i = 0; i < 3; i++) t.lump((i - 1) * 0.42 + 0.1 * rn(s, i), 0.12, 0.12 * (rn(s, i + 5) - 0.5), 0.34 + 0.08 * rn(s, i + 7), 0.4 + 0.18 * rn(s, i + 8), G(0.036, 0.05, 0.018), mul(G(0.125, 0.142, 0.05), 0.85 + 0.3 * rn(s, i + 11)), s + i, 0, 0, 0, 0); };
  const bare = s => t => { const h = 0.95 + 0.3 * rn(s, 1), lx = 0.1 * (rn(s, 2) - 0.5); t.rod([0, -0.1, 0], [lx, h * 0.55, 0], 0.09, 0.06, CHAR); t.rod([lx, h * 0.55, 0], [lx * 2.5, h, 0.05], 0.06, 0.018, CHAR, 4); for (let i = 0; i < 6; i++) { const a = i * 1.15 + s, y = h * (0.4 + 0.09 * i), l = 0.36 * (1 - i * 0.09), e = [lx + Math.cos(a) * l, y + 0.2, Math.sin(a) * l]; t.rod([lx, y, 0], e, 0.045, 0.02, CHAR, 3); t.rod(e, [e[0] + Math.cos(a + 0.8) * 0.17, e[1] + 0.1, e[2] + Math.sin(a + 0.8) * 0.17], 0.02, 0.008, CHAR, 3); } };
  const stump = s => t => { const h = 0.24 + 0.3 * rn(s, 1); t.rod([0, -0.1, 0], [0.02, h, 0], 0.085, 0.065, CHAR); t.rod([0.02, h, 0], [0.05, h + 0.12, 0.01], 0.05, 0.005, PALE, 4); const a = s * 2.1; t.rod([Math.cos(a) * 0.15, 0.06, Math.sin(a) * 0.15], [Math.cos(a) * 0.95, 0.09, Math.sin(a) * 0.95], 0.065, 0.03, CHAR, 5); t.rod([Math.cos(a) * 0.6, 0.08, Math.sin(a) * 0.6], [Math.cos(a + 0.5) * 0.9, 0.2, Math.sin(a + 0.5) * 0.9], 0.025, 0.008, CHAR, 3); };
  return KIT = { oak: set(oak), apple: set(apple), thorn: set(thorn), bare: set(bare), stump: set(stump),
    beech: set(s => t => { t.lump(0, 0.66, 0, 0.42, 0.42, G(0.030, 0.044, 0.014), G(0.118, 0.142, 0.043), s, 0, 0.6, 0, 0); for (let i = 0; i < 1; i++) { const a = s * 2 + i * 2.7; t.lump(Math.cos(a) * 0.24, 0.72 + 0.14 * i, Math.sin(a) * 0.24, 0.28, 0.3, G(0.030, 0.044, 0.014), mul(G(0.135, 0.155, 0.048), 0.85 + 0.35 * rn(s, i)), s + i, 0, 0.5, 0, 0); } }),
    poplar: set(s => t => { for (let i = 0; i < 4; i++) t.lump(0.03 * Math.sin(i * 2 + s), 0.45 + i * 0.52, 0.03 * Math.cos(i * 2 + s), 0.31 - i * 0.055, 0.62, G(0.034, 0.052, 0.018), mul(G(0.14, 0.165, 0.06), 0.8 + 0.1 * i), s + i, 0, 0, 0, i < 2 ? 1 : 0); }),
    willow: set(s => t => { t.lump(0, 0.62, 0, 0.36, 0.3, G(0.07, 0.085, 0.036), G(0.21, 0.225, 0.105), s); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + s, d = 0.34; t.lump(Math.cos(a) * d, 0.4, Math.sin(a) * d, 0.17, 0.4, G(0.06, 0.075, 0.03), mul(G(0.185, 0.2, 0.095), 0.85 + 0.3 * rn(s, i)), s + i, 0, 0.5, 0, 0); } }),
    pine: set(s => t => { t.rod([0, -0.1, 0], [0.18, 0.7, -0.12], 0.06, 0.035, BARK); for (let i = 0; i < 4; i++) t.lump(0.18 + 0.26 * (rn(s, i) - 0.2), 0.66 + 0.1 * i, -0.12 - 0.3 * (rn(s, i + 4) - 0.3), 0.27 - 0.03 * i, 0.13, G(0.028, 0.042, 0.022), G(0.085, 0.108, 0.05), s + i, 0, 0.5, 0, 0); }) };
}

/* a wood's trees stand far closer than their crowns are wide (over a thousand on one chunk): of those only so many are built that the crowns still close, each a little wider. Which: once for the whole plan */
const THIN = 7.2, thinned = new WeakMap();
function thinWood(plan, wooded) {
  let S = thinned.get(plan); if (S) return S; S = new Set(); thinned.set(plan, S); const grid = new Map(), C = THIN, near = (x, y) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const q of grid.get(((x / C | 0) + i) + ',' + ((y / C | 0) + j)) || []) if ((q.x - x) ** 2 + (q.y - y) ** 2 < C * C) return true; return false; };
  for (const t of plan.trees) if (!t.fruit && wooded(t)) { if (near(t.x, t.y)) { S.add(t); continue; } const k = (t.x / C | 0) + ',' + (t.y / C | 0); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(t); }
  return S;
}
/* what hides a gun until it is close (the game's 'camo'): a thicket, a haystack, a net over poles; about its art's size across */
const COVERS = {};
export function coverGeo(k) {
  if (COVERS[k]) return COVERS[k]; const t = new Soft(), rn = (i, j) => h2(i, j, 6);
  if (k === 'bush') { const A = G(0.036, 0.052, 0.017), C = G(0.135, 0.155, 0.05); t.lump(0, 3, 0, 7, 6.5, A, C, 1, 0, 2, 0); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, d = 8 + 1.6 * rn(i, 1), q = 4 + 1.4 * rn(i, 2); t.lump(Math.cos(a) * d, 1.6, Math.sin(a) * d * 0.9, q, q * 1.05, mul(A, 0.9 + 0.2 * rn(i, 3)), mul(C, 0.85 + 0.35 * rn(i, 4)), i, 0, 1, 0); } }
  else if (k === 'hay') { const A = G(0.17, 0.12, 0.045), C = G(0.43, 0.325, 0.135); t.lump(0, 2.4, 0, 8.6, 8, A, C, 2, 0, 1, 0); t.lump(0.4, 6.4, 0, 5, 4.4, mul(A, 1.5), mul(C, 1.12), 4, 0, 1, 0); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, d = 8.4; t.lump(Math.cos(a) * d, 0.3, Math.sin(a) * d, 2.4, 1.6, A, mul(C, 0.8 + 0.3 * rn(i, 5)), i, 0, 0, 0, 0); } }
  else { const A = G(0.085, 0.078, 0.042), C = G(0.2, 0.18, 0.1); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.7; t.rod([Math.cos(a) * 10, -1, Math.sin(a) * 10], [Math.cos(a) * 9, 6, Math.sin(a) * 9], 0.35, 0.3, BARK, 4); } t.lump(0, 3.2, 0, 13, 4.2, A, C, 3, 0, 0, 0); for (let i = 0; i < 11; i++) { const a = i * 2.4, d = 2.4 + 0.8 * i; t.lump(Math.cos(a) * d, 5.4 - d * 0.22, Math.sin(a) * d, 2.2 + rn(i, 7), 1.1, mul(C, 0.6), i % 3 ? G(0.125, 0.14, 0.055) : mul(C, 1.15), i, 0, 0, 0, 0); } }
  return COVERS[k] = t.geo();
}

/* all that grows on a chunk. rec: plants to burn: { x, y (row on the map), r, a, b } */
/* what they need once, made behind the loading screen */
export function warmTrees(plan, wood) { kit(); thinWood(plan, t => wood(t.x, t.y) > 0.4); }
export function* coastTrees(plan, D, o) { /* (in parts, a part a frame: main.js, chunkSteps) */
  const T = new Soft(), KT = kit(), list = [], { here, wyOf, X, hAt, field: F, at } = o, pick = (k, s) => KT[k][Math.floor(s * 2.99)];
  const tree = (kind, x, y, r) => { const s = h2(Math.round(x * 3), Math.round(y * 3), 71), s2 = h2(Math.round(y * 3), Math.round(x * 3), 72), wy = wyOf(y), g = hAt(x, wy), dead = D.kill(x, y) + 0.3 * (s2 - 0.5), yaw = s * TAU; if (g > 26) return;
    if (dead > 0.62) { if (s2 < 0.4) return; const t = dead > 0.95 || s > 0.6 ? 'stump' : 'bare', q = kind === 'poplar' ? 11 : clamp(r * 3.2, 7.5, 12); T.stamp(pick(t, s), X(x), g, wy, q, yaw, 1, t === 'bare' ? q * 1.1 : q); return; }
    const a = T.size, q = kind === 'poplar' ? 7.4 + 2.6 * s2 : r * 2.35, sy = kind === 'poplar' ? 6.2 + 1.8 * s : kind === 'thorn' ? q * 0.8 : Math.min(q * (0.92 + 0.2 * s), 13); if (kind === 'oak' && q > 6) T.rod([X(x), g - 1, wy], [X(x), g + sy * 0.6, wy], q * 0.07, q * 0.05, BARK, 4);
    const w = (0.10 * dead + 0.12 * (s2 - 0.5)), c = T.size; T.stamp(pick(kind, s), X(x), g, wy, q, yaw, 0.86 + 0.28 * s2, sy, w); list.push({ x, y: wy, r: q * 0.4, h: g, bush: true, a: c, b: T.size }); };
  const wooded = t => at(F.wood, t.x, t.y) > 0.4, thin = thinWood(plan, wooded);
  let k = 0; for (const t of plan.trees) if (here(t.y) && !thin.has(t)) { if (++k % 30 === 0) yield; const d = at(F.dR, t.x, t.y), s = h2(Math.round(t.x), Math.round(t.y), 73), w = !t.fruit && wooded(t); if (D.night && !w && h2(Math.round(t.y), Math.round(t.x), 77) < 0.5) continue; tree(t.fruit ? 'apple' : w ? (s < 0.08 ? 'oak' : 'beech') : d < 26 ? 'willow' : 'oak', t.x, t.y, t.fruit ? Math.max(2, t.r || 2) : clamp((t.r || 3) * (w ? 1.4 : 1.12), w ? 3.7 : 2.6, 5.2)); }
  yield; for (const t of D.poplars) if (here(t.y)) tree('poplar', t.x, t.y, 3);
  for (const t of D.hedges) if (here(t.y)) { const s = h2(t.x | 0, t.y | 0, 74), wy = wyOf(t.y), g = hAt(t.x, wy), k = D.kill(t.x, t.y); if (k > 0.72 || k > 0.35 && s < k) continue; if (t.tree) { tree('oak', t.x, t.y, 3.2 + 1.4 * s); continue; } const a = T.size; T.stamp(pick('thorn', s), X(t.x), g - 0.2, wy, 5.2 + 1.2 * s, (t.v ? Math.PI / 2 : 0) + 0.3 * (s - 0.5), 0.85 + 0.3 * s, 4.4 + 2.2 * s, 0.08 * s); list.push({ x: t.x, y: wy, r: 3, h: g, bush: true, a, b: T.size }); }
  /* along the river; on the cliffs, bent by the wind; tufts and bushes on the open slopes */
  for (let l = 2; l < 64; l += 9) { if (l % 2 === 0) yield; for (let x = 5; x < plan.W; x += 9) { const y = o.row0 - l, s = h2(x, y, 75), s2 = h2(y, x, 76), px = x + s * 7 - 3, py = y + s2 * 7 - 3; if (!here(py) || D.night && py < D.shore.y + 12) continue; const d = at(F.dR, px, py), cl = at(F.cliff, px, py), h = hAt(px, wyOf(py)); if (at(F.dU, px, py) < 8 || at(F.mud, px, py) > 0.5 && s < 0.8) continue;
    if (d > 2 && d < 15 && s < 0.34) tree('willow', px, py, 2.6 + 1.7 * s2); else if (d > 1 && d < 7 && s < 0.6) { const a = T.size; T.stamp(pick('thorn', s2), X(px), h, wyOf(py), 3, s * 6, 1.2, 2.4, 0.1); list.push({ x: px, y: wyOf(py), r: 2, h, bush: true, a, b: T.size }); }
    else if (cl > 0.8 && h > 12 && s > 0.86) tree(s2 < 0.5 ? 'pine' : 'thorn', px, py, 2.3 + s2 * 1.3); } }
  return { T, list, tree };
}

/* ================= what stands on the shore: hedgehogs, stakes, ramps, wire, sandbags, dragon's teeth, wrecked boats */
const STEEL = lin(0x4c4844), RUST = lin(0x6b4a36), WOOD = lin(0x5b4a38), CONC = lin(0x8f8b81), CONC2 = lin(0x6f6b62), BAG = lin(0x8d7f61), DARK = lin(0x16130f), HULL = lin(0x59605c);
export function coastShore(T, plan, D, o) {
  const { here, wyOf, X, hAt } = o, rod = (a, b, r, k, r2 = r) => T.rod(a, b, r, r2, k, 4);
  for (const q of D.obst) if (here(q.y)) { const x = X(q.x), z = wyOf(q.y), g = Math.max(-0.6, hAt(q.x, z)), k = mix(STEEL, RUST, h2(q.x | 0, 3)); if (q.k === 'hog') for (let i = 0; i < 3; i++) { const a = q.a + i * TAU / 3, c = Math.cos(a) * 2.7, s = Math.sin(a) * 2.7; rod([x - c, g - 0.2, z - s], [x + c, g + 4.2, z + s], 0.42, k); } else if (q.k === 'stake') { rod([x, -1, z], [x + 0.6, 4.4, z + 1.6], 0.5, WOOD, 0.4); } else { rod([x - 1.6, -0.6, z - 3], [x, 4.2, z + 2.6], 0.45, WOOD); rod([x + 1.6, -0.6, z - 3], [x, 4.2, z + 2.6], 0.45, WOOD); rod([x, -0.6, z + 3], [x, 4.4, z + 2.4], 0.45, WOOD); } }
  /* wire: three rolls, a coil every step */
  for (const run of D.wire) for (let i = 0; i + 1 < run.length; i++) { const [xa, ya] = run[i], [xb, yb] = run[i + 1]; if (!here(ya) || h2(xa | 0, 8) < 0.1) continue; for (let c = 0; c < 2; c++) { let last = null; const nn = 14; for (let j = 0; j <= nn; j++) { const u = j / nn, a = u * TAU * 2, x = X(xa + (xb - xa) * u), z = wyOf(ya + (yb - ya) * u + c * 2.2), g = hAt(xa, wyOf(ya)), p = [x, g + 1.1 + Math.sin(a) * 1.05, z + Math.cos(a) * 1.05]; if (last) T.rod(last, p, 0.09, 0.09, mix(STEEL, RUST, 0.5), 3); last = p; } } if (i % 3 === 0) rod([X(xa), hAt(xa, wyOf(ya)) - 0.3, wyOf(ya + 1)], [X(xa) + 0.2, hAt(xa, wyOf(ya)) + 2.6, wyOf(ya + 1)], 0.2, WOOD); }
  for (const t of D.teeth) if (here(t.y)) { const x = X(t.x), z = wyOf(t.y), g = hAt(t.x, z); T.rod([x, g - 0.6, z], [x, g + 3, z], 2.1, 0.7, CONC, 4); T.rod([x, g + 2.98, z], [x, g + 3.02, z], 0.7, 0.01, mul(CONC, 1.2), 4); }
  /* the bridge the road takes over the river: stone, on two piers */
  for (const b of plan.bridges || []) if (b.y0 > D.shore.base && here((b.y0 + b.y1) / 2)) { const x = X(b.x + 0.5), za = wyOf(b.y1 + 4), zb = wyOf(b.y0 - 4), k = lin(0x9a8f7a), bx = (p, q, r, u, v, w2, c) => slabBox(T, p, q, r, u, v, w2, c); bx(x - 7.6, 0, za, x + 7.6, 2.9, zb, k); bx(x - 5.8, 2.8, za - 1, x + 5.8, 3.05, zb + 1, lin(0x7d6b52)); for (const s of [-1, 1]) for (let z = za; z < zb - 1; z += 4) bx(x + s * 6.9 - 0.7, 2.8, z + 0.15, x + s * 6.9 + 0.7, 4.5, Math.min(zb, z + 3.85), mul(k, 0.95 + 0.15 * h2(z | 0, s))); for (const q of [0.33, 0.67]) for (const s of [-1, 1]) T.lump(x + s * 7.6, 0.8, za + (zb - za) * q, 2.6, 2.2, mul(k, 0.6), k, q * 9, x, 0, za, 0); }
  /* sandbags on the trench's sea side */
  for (const run of D.trench) for (let i = 0; i + 1 < run.length; i++) { const [xa, ya] = run[i], [xb, yb] = run[i + 1]; if (!here(ya)) continue; const n = 5; for (let j = 0; j < n; j++) { const u = (j + 0.5) / n, x = xa + (xb - xa) * u, y = ya + (yb - ya) * u - 4.6, z = wyOf(y), g = Math.max(hAt(x, z), 2.4), k = mul(BAG, 0.8 + 0.4 * h2(x | 0, y | 0)); T.lump(X(x), g + 0.1, z, 1.35, 0.95, mul(k, 0.55), k, i + j, X(x), g, z, 0); } }
  for (const w of D.wrecks) if (here(w.y)) craft(T, X(w.x), 0.2, wyOf(w.y), w.a, true);
}
export function slabBox(T, x0, y0, z0, x1, y1, z1, k, top = mul(k, 1.12)) { const f = (P, n, c) => { for (const i of [0, 1, 2, 0, 2, 3]) { T.p.push(...P[i]); T.n.push(...n); T.c.push(...c); } }; f([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], top); f([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], k); f([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], k); f([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], k); f([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], k); }
/* a landing craft, 9 wide, 25 long, its bow with the ramp to -z (north). wreck: burnt, its ramp down */
export function craft(T, x0, y0, z0, yaw, wreck, open = true) {
  const c = Math.cos(yaw), s = Math.sin(yaw), P = (x, y, z) => [x0 + x * c + z * s, y0 + y, z0 - x * s + z * c], K = wreck ? mix(HULL, RUST, 0.6) : HULL, IN = mul(K, 0.55), LIP = mul(K, 1.35);
  const quad = (a, b, d, e, k) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, m = n.map(q => q / l); for (const q of [a, b, d, a, d, e]) { T.p.push(...q); T.n.push(...m); T.c.push(...k); } };
  const box = (a, b, d, e, f, g, k, t = mul(k, 1.25)) => { quad(P(a, f, g), P(e, f, g), P(e, f, d), P(a, f, d), t); quad(P(a, b, g), P(e, b, g), P(e, f, g), P(a, f, g), k); quad(P(e, b, d), P(a, b, d), P(a, f, d), P(e, f, d), mul(k, 0.8)); quad(P(e, b, g), P(e, b, d), P(e, f, d), P(e, f, g), mul(k, 0.85)); quad(P(a, b, d), P(a, b, g), P(a, f, g), P(a, f, d), mul(k, 1.05)); };
  box(-3.6, 0.3, -11, 3.6, 0.9, 6, IN, wreck ? mul(DARK, 1.6) : lin(0x4d4a3f)); for (const q of [-1, 1]) { box(q * 3.6 - (q < 0 ? 1 : 0), -1, -11.5, q * 3.6 + (q > 0 ? 1 : 0), 3.6, 7, K, LIP); } box(-4.6, -1, 6, 4.6, 3.2, 12.5, K, mul(K, 1.15)); box(-2.2, 3.2, 7.2, 1.2, 5, 9.8, mul(K, 0.9), LIP); box(-3.6, -1, -11.5, 3.6, 0.4, -10.6, K);
  for (const q of [-1, 1]) T.rod(P(q * 3, 3.2, 10.6), P(q * 3, 5, 10.6), 0.9, 0.9, mul(K, 0.8), 7);
  if (open) { quad(P(-3.5, 0.3, -11.3), P(3.5, 0.3, -11.3), P(3.3, -0.5, -17.5), P(-3.3, -0.5, -17.5), mul(K, 1.2)); for (let i = 1; i < 6; i++) T.rod(P(-3.3, 0.4 - i * 0.13, -11.3 - i), P(3.3, 0.4 - i * 0.13, -11.3 - i), 0.18, 0.18, IN, 3); } else { quad(P(-3.7, 0, -11.6), P(3.7, 0, -11.6), P(3.7, 5, -13), P(-3.7, 5, -13), mul(K, 0.8)); quad(P(3.7, 0, -11.4), P(-3.7, 0, -11.4), P(-3.7, 5, -12.7), P(3.7, 5, -12.7), mul(K, 1.1)); }
}
export { Soft };

/* ================= the buildings: houses and barns of brick, flint and tile, a church, concrete. T: canyon.js's plates (tri, quad, box, turn) */
const WALL = [0xb3a58a, 0xa08d72, 0x8d6552, 0xb9b1a0, 0x98896f].map(lin), TILE = [0x7a4a38, 0x6d4336, 0x855641, 0x5c534c].map(lin), THATCH = lin(0x8a7550), SLATE = lin(0x545960), GLASS = lin(0x2b3034), DOOR = lin(0x4a3a2b), SOOT = lin(0x1f1b18), STONE = lin(0x9b9482);
export function coastBuilding(T, o) {
  const it = o.it, r = k => h2(it.seed | 0, k, 91), l = it.label || '', kind = it.t === 'built' ? it.part : it.part && /casemate|pillbox|tobruk|lighthouse|tank/.test(it.part) ? it.part : it.t; let H = o.H, { x, z, y } = o, w = o.w - 0.6, d = o.d - 0.6, dmg = o.fell ? 4 : it.dmg | 0;
  const box = (a, b, c, e, f, g, k, t) => T.box(Math.min(a, e), b, Math.min(c, g), Math.max(a, e), f, Math.max(c, g), k, t), x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
  const rubble = (n, k, h = 2) => { for (let i = 0; i < n; i++) { const a = x0 + w * h2(it.seed, i, 92), b = z0 + d * h2(it.seed, i, 93), q = 0.7 + 1.3 * h2(it.seed, i, 94); T.turn(a, b, [[y - 0.5, q * 1.2, mul(k, 0.5)], [y + q * 0.6 * h * 0.6, q, mul(k, 0.8 + 0.4 * r(i))], [y + q * h * 0.6, q * 0.4, mul(k, 1.2)]], 5, i, 0.3); } };
  if (/casemate|pillbox|tobruk|blockhouse/.test(kind)) { const k = mul(CONC, 0.92 + 0.14 * r(1)); if (dmg > 3) { box(x0, y - 2, z0, x1, y + 1.4, z1, CONC2, mul(SOOT, 2)); rubble(16, CONC, 2.4); return; } if (kind === 'casemate') { box(x0 - 0.8, y - 2, z0 - 0.8, x1 + 0.8, y + 1, z1 + 0.8, CONC2); box(x0, y, z0, x1, y + H, z1, k, mul(k, 1.12)); box(x0 + 1.6, y + H, z0 + 1.4, x1 - 1.6, y + H + 0.8, z1 - 3, k, mul(k, 1.16)); box(x - w * 0.28, y + H * 0.36, z1 - 0.1, x + w * 0.28, y + H * 0.74, z1 + 0.14, SOOT, SOOT); box(x - w * 0.36, y + H * 0.78, z1 - 0.2, x + w * 0.36, y + H * 0.92, z1 + 0.9, k, mul(k, 1.2)); } else { const q = Math.min(w, d) / 2; T.turn(x, z, [[y - 1.5, q * 1.15, CONC2], [y + H * 0.62, q, k], [y + H * 0.78, q * 0.96, mul(k, 1.1)], [y + H * 0.8, q * 0.5, SOOT]], 12, 0, 0); } return; }
  if (kind === 'lighthouse') { if (dmg > 3) { rubble(18, STONE); return; } const q = Math.min(w, d) / 2; T.turn(x, z, [[y - 1, q, STONE], [y + 5, q * 0.82, lin(0xb9b2a4)], [y + 5.1, q * 0.82, lin(0x8a4a3c)], [y + 10, q * 0.7, lin(0x8a4a3c)], [y + 10.1, q * 0.7, lin(0xb9b2a4)], [y + 15, q * 0.58, lin(0xb9b2a4)], [y + 15.2, q * 0.86, STEEL], [y + 16, q * 0.86, STEEL], [y + 16.1, q * 0.45, GLASS], [y + 18.4, q * 0.45, GLASS], [y + 18.6, q * 0.6, STEEL], [y + 20, 0.1, STEEL]], 14, 0, 0); return; }
  if (kind === 'tank') { T.turn(x, z, [[y - 1, w / 2, mul(HULL, 0.8)], [y + 6, w / 2, HULL], [y + 6.8, w * 0.35, mul(HULL, 1.3)], [y + 7, 0.2, mul(HULL, 1.4)]], 16, 0, 0); return; }
  const barn = /barn|stable/i.test(it.t + l) || it.t === 'works', church = it.t === 'church', tower = church && it.part === 'tower', K = church ? STONE : barn ? mix(WALL[4], WOOD, 0.45) : WALL[Math.floor(r(2) * 4.99)], roof = church ? SLATE : barn ? (r(3) < 0.4 ? THATCH : TILE[1]) : TILE[Math.floor(r(3) * 3.99)], k0 = mul(K, 0.9 + 0.2 * r(4));
  if (dmg > 3) { box(x0, y - 2, z0, x1, y + 0.5, z1, mul(K, 0.5), mul(SOOT, 2.2)); for (const [a, b, c, e, h] of [[x0, z0, x1, z0 + 0.9, 2.6], [x0, z0, x0 + 0.9, z1, 1.8], [x1 - 0.9, z0 + d * 0.5, x1, z1, 3.2]]) box(a, y, b, c, y + h * (0.6 + r(h * 10 | 0)), e, k0, mul(k0, 0.8)); rubble(12 + w * d / 14, mix(K, roof, 0.4)); return; }
  if (tower) { const q = 0.55; box(x0 - 0.4, y - 2, z0 - 0.4, x1 + 0.4, y + 2, z1 + 0.4, mul(K, 0.8)); box(x0, y, z0, x1, y + H * 0.8, z1, k0, mul(k0, 1.1)); for (const [a, b] of [[x, z1 + 0.05], [x, z0 - 0.05]]) box(a - 0.8, y + H * 0.5, b - 0.1, a + 0.8, y + H * 0.7, b + 0.1, SOOT, SOOT); box(x1 - 0.05, y + H * 0.5, z - 0.8, x1 + 0.1, y + H * 0.7, z + 0.8, SOOT, SOOT); const top = [x, Math.min(y + H * 1.25, 25), z], e = y + H * 0.8, A = [x0 - q, e, z0 - q], B = [x1 + q, e, z0 - q], C = [x1 + q, e, z1 + q], E = [x0 - q, e, z1 + q]; T.tri(E, C, top, mul(SLATE, 1.1)); T.tri(C, B, top, mul(SLATE, 0.8)); T.tri(B, A, top, mul(SLATE, 0.9)); T.tri(A, E, top, mul(SLATE, 1.25)); return; }
  /* walls, a roof with its ridge along the longer side, eaves, chimney, windows on the side we see. dmg 1: a hole in the roof; 2: one end open; 3: burnt out, bare rafters */
  const long = w >= d, eave = 0.7, h = H * (barn ? 0.8 : 0.72), rise = Math.min((long ? d : w) * (barn ? 0.42 : 0.5), 5.5), cut = dmg === 2 ? 0.55 : 1, R = (u, v, t) => long ? [x0 + w * u, t, z0 + d * v] : [x0 + w * v, t, z1 - d * u], burnt = dmg >= 3, rk = burnt ? SOOT : roof, e0 = -eave / (long ? w : d), e1 = -eave / (long ? d : w);
  box(x0, y - 2, z0, x1, y + 1, z1, mul(K, 0.62)); box(x0, y + 1, z0, x1, y + h, z1, burnt ? mix(k0, SOOT, 0.45) : k0, burnt ? mul(SOOT, 1.4) : mul(k0, 0.5));
  const ridge = y + h + rise, ev = y + h - 0.35, slab = (u0, u1, k) => { const A = R(u0, e1, ev), B = R(u1, e1, ev), C = R(u1, 0.5, ridge), E = R(u0, 0.5, ridge), F = R(u0, 1 - e1, ev), Q = R(u1, 1 - e1, ev), up = (a, b, c, t) => { const n = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]); n > 0 ? T.tri(a, b, c, t) : T.tri(a, c, b, t); }; up(A, B, C, mul(k, 0.92)); up(A, C, E, mul(k, 0.92)); up(F, Q, C, mul(k, 1.12)); up(F, C, E, mul(k, 1.12)); };
  const n = Math.max(3, Math.round((long ? w : d) / 2.2)), hole = dmg === 1 ? Math.floor(n * (0.25 + 0.5 * r(6))) : -1; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; if (b > cut + 0.01 || i === hole) continue; if (burnt) { if (i % 2) { const q = 0.06; slab(a, a + q, SOOT); } continue; } slab(i ? a : e0, i === n - 1 ? 1 - e0 : b, mul(rk, 0.9 + 0.2 * h2(it.seed, i, 95))); }
  for (const u of [0, 1]) if (!(u && cut < 1)) { const A = R(u, 0, y + h), B = R(u, 1, y + h), C = R(u, 0.5, ridge - 0.25); T.tri(A, B, C, mul(k0, 0.95)); T.tri(B, A, C, mul(k0, 0.95)); } if (cut < 1) rubble(9, mix(K, roof, 0.5)); if (!burnt && !church) box(...(() => { const c = R(0.5, 0.5, ridge), q = 0.35; return [c[0] - (long ? w * 0.5 * cut : q), ridge - 0.25, c[2] - (long ? q : d * 0.5 * cut), c[0] + (long ? w * 0.5 * (2 * cut - 1) : q), ridge + 0.18, c[2] + (long ? q : d * 0.5)]; })(), mul(rk, 0.75));
  if (!barn && !church && !burnt) { const c = R(0.16, 0.5, 0); box(c[0] - 0.8, y + h, c[2] - 0.8, c[0] + 0.8, ridge + 1.6, c[2] + 0.8, lin(0x7a5646), mul(SOOT, 1.6)); }
  const L = w; for (let q = 1.8; q < L - 1.4; q += barn ? 6 : 3.1) { const a = x0 + q, door = barn ? q > 5 && q < 13 : Math.abs(q - L * 0.45) < 1.6; if (door) box(a - (barn ? 1.6 : 0.65), y, z1, a + (barn ? 1.6 : 0.65), y + (barn ? h * 0.75 : 2.7), z1 + 0.14, DOOR, DOOR); else { box(a - 0.75, y + h * 0.42, z1, a + 0.75, y + h * 0.78, z1 + 0.12, mul(STONE, 1.1), STONE); box(a - 0.48, y + h * 0.47, z1 + 0.1, a + 0.48, y + h * 0.74, z1 + 0.18, burnt ? SOOT : GLASS, GLASS); } }
  if (church) for (let q = 2; q < d - 1; q += 4) box(x1, y + h * 0.3, z0 + q - 0.5, x1 + 0.12, y + h * 0.8, z0 + q + 0.5, GLASS, GLASS);
}
