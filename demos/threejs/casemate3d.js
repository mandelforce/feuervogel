/* Feuervogel 3D: level 1's two heavy gun bunkers and the cracked chalk beside them, built and painted (landing3d.js moves them). Every point knows what it is made of (KIND, the attribute aK), and one material draws each kind's
   surface from the point's own place on the model, without a picture: concrete with the marks of its boards, joints, stains, shell scars and worn camouflage; chalk in beds with flint; gun steel; turf; sandbags; a net with holes */
import * as THREE from 'three';
import { Soft } from './coast3d.js';
import { h2 } from './landform.js';

const TAU = Math.PI * 2, lin = h => new THREE.Color(h).toArray(), mul = (k, f) => k.map(v => v * f);
export const KIND = { plain: 0, concrete: 1, chalk: 2, steel: 3, turf: 4, bag: 5, net: 6, hull: 7, burnt: 8, cast: 9, timber: 10, iron: 11 };

/* one of these for each thing that flashes by itself when it is hit */
export function surfaceMat() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, envMapIntensity: 0.3, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    s.vertexShader = 'attribute float aK; varying float vK; varying vec3 vO, vM;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vK = aK; vO = position; vM = normal;');
    s.fragmentShader = `varying float vK; varying vec3 vO, vM;
float r2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(r2(i), r2(i + vec2(1., 0.)), f.x), mix(r2(i + vec2(0., 1.)), r2(i + 1.), f.x), f.y); }
/* scars: x 1 in the hole, y 1 on its bright rim; one to a cell s wide in that share of the cells */
vec2 scar(vec2 p, float s, float share, float seed){ vec2 c = floor(p / s); if (r2(c + seed) > share) return vec2(0.); vec2 d = p - (c + .32 + .36 * vec2(r2(c + seed + 3.), r2(c + seed + 7.))) * s; float r = s * (.10 + .15 * r2(c + seed + 5.)), l = length(d) * (.82 + .42 * vn(p * 2.6 / sqrt(s) + seed)); return vec2(1. - smoothstep(r * .62, r * .74, l), (1. - smoothstep(r * 1.15, r * 1.3, l)) * step(r * .68, l)); }
vec3 surface(vec3 c){
  int k = int(vK + .5); if (k == 0) return c; vec3 n = abs(normalize(vM)), p = vO; bool top = n.y > .7; vec2 q = top ? p.xz : n.x > n.z ? p.zy : p.xy; float a = vn(q * .33) * .65 + vn(q * .9 + 5.) * .35, b = vn(q * 1.7 + 9.), g = vn(q * 5.);
  if (k == 1) {
    c *= .76 + .42 * a; c *= .92 + .16 * g;
    if (top) { vec2 u = p.xz / vec2(6.2, 4.6), f = min(fract(u), 1. - fract(u)) * vec2(6.2, 4.6); c *= .91 + .16 * r2(floor(u)); c *= 1. - .38 * (1. - smoothstep(.06, .16, min(f.x, f.y) + (b - .5) * .08)); }
    else { float y = p.y / .92, i = floor(y); c *= .88 + .2 * r2(vec2(i, floor(q.x / 5.3 + r2(vec2(i, 2.)) * 3.))); c *= 1. - .30 * (1. - smoothstep(.05, .13, fract(y))); }
    /* what is left of its camouflage paint */
    float w = vn(q * .15 + 3.) * .72 + vn(q * .47) * .28, worn = smoothstep(.30, .42, b * .6 + g * .4); vec3 green = vec3(.135, .150, .072) * (.8 + .4 * g), brown = vec3(.235, .155, .085) * (.8 + .4 * g); c = mix(c, green, smoothstep(.555, .575, w) * (.35 + .5 * worn)); c = mix(c, brown, (1. - smoothstep(.375, .395, w)) * (.35 + .45 * worn));
    /* rain and rust have run down its sides, soot lies round the gun's port */
    if (!top) { float run = vn(vec2(q.x * 1.25, p.y * .09)); c *= 1. - .42 * smoothstep(.56, .74, run); c = mix(c, vec3(.27, .125, .05), smoothstep(.76, .86, vn(vec2(q.x * .8 + 40., p.y * .07))) * .55); }
    c *= 1. - .5 * (1. - smoothstep(8., 13., length(vec2(p.x, (p.y - 9.) * 1.2)))) * step(0., p.z) * (.6 + .6 * a);
    vec2 h = scar(q, 6.3, .26, 1.), j = scar(q, 2.1, .16, 4.); c = mix(c, vec3(.43, .395, .325) * (.8 + .4 * g), max(h.y, j.y * .6) * .6); c *= 1. - .52 * max(h.x, j.x * .8);
    c *= 1. - .6 * (1. - smoothstep(.006, .016, abs(vn(q * .21 + 11.) + (b - .5) * .07 - .5))); /* (cracks) */
    c = mix(c, vec3(.27, .20, .12) * (.7 + .6 * b), 1. - smoothstep(.8, 1.6, p.y - 1.2 + (a - .5) * 5.)); /* (earth thrown against its foot) */
    if (top) c = mix(c, vec3(.13, .155, .055) * (.8 + .5 * g), smoothstep(.56, .62, a + (-p.z - 5.) * .055)); /* (moss toward the hill) */
  } else if (k == 2) {
    float y = p.y * .62 + (a - .5) * 1.3 + p.x * .03, f = fract(y); c *= .80 + .26 * r2(vec2(floor(y), 3.)); c *= .88 + .24 * a; c = mix(c, vec3(.13, .12, .105), (1. - smoothstep(.07, .14, abs(f - .5))) * step(.46, vn(vec2(q.x * 1.5, floor(y) * 7.))) * .8); c *= 1. - .3 * (1. - smoothstep(.03, .12, f));
    c = mix(c, vec3(.36, .275, .15), smoothstep(.54, .72, vn(vec2(q.x * .7 + 8., p.y * .10))) * .5); c *= .94 + .12 * g; c *= 1. - .55 * (1. - smoothstep(.008, .025, abs(vn(vec2(q.x * .55, p.y * .2)) - .5))); c *= .66 + .34 * smoothstep(-7., 0., p.y);
  } else if (k == 3) {
    float w = vn(vec2(p.x * .3 + 2., p.z * .19)) + (vn(p.xz * .8) - .5) * .25; c = mix(c, vec3(.225, .20, .115), smoothstep(.52, .55, w) * .85); c = mix(c, vec3(.10, .12, .065), (1. - smoothstep(.34, .37, w)) * .85); c *= .82 + .36 * vn(p.xz * vec2(3., .7) + p.y); c = mix(c, vec3(.40, .385, .34), smoothstep(.70, .76, vn(p.zx * vec2(.9, 2.1) + p.y * 2. + 3. * vn(p.xz * .7 + 60.)) * .8 + .28 * vn(p.xz * .23 + 80.)) * .4); c = mix(c, vec3(.24, .11, .045), smoothstep(.70, .8, vn(p.xz * .9 + 20.)) * .4); c *= 1. - .6 * smoothstep(27., 33., p.z);
  } else if (k == 4) {
    vec2 u = p.xz; float w = vn(u * .8) * .6 + vn(u * 2.3) * .4; c *= .72 + .5 * step(.47, w) * .55 + .3 * vn(u * 5.); c = mix(c, vec3(.29, .225, .10), smoothstep(.60, .66, vn(u * .33 + 6.)) * .6); c *= mix(.55, 1., smoothstep(.35, .8, n.y));
  } else if (k == 5) { c *= .80 + .36 * vn(p.xz * .7 + p.y); c *= .90 + .2 * step(.5, fract((p.x + p.y) * 2.6)); c *= .92 + .16 * step(.5, fract((p.x - p.z) * 2.6)); c = mix(c, vec3(.18, .13, .075), smoothstep(.55, .75, vn(p.xz * .9 + 4.)) * .5); }
  else if (k == 7 || k == 8) { /* a vessel's side: painted plates with seams and rivets; rust runs down from them, scrapes, salt; weed under the waterline. 8: burnt out, holed */
    vec2 u = q / vec2(top ? 3.4 : 3.9, top ? 3.9 : 2.3), f = min(fract(u), 1. - fract(u)) * vec2(3.6, 2.6); c *= .84 + .22 * r2(floor(u) + 3.); c *= .80 + .36 * a; c *= .93 + .14 * g; float j = min(f.x, f.y); c *= 1. - .42 * (1. - smoothstep(.04, .11, j)); c *= 1. + .22 * step(.6, fract(q.x * 1.6 + q.y * 1.6)) * step(.12, j) * (1. - step(.26, j));
    float run = top ? vn(q * .7 + 20.) : vn(vec2(q.x * 1.5, p.y * .22)); c = mix(c, vec3(.28, .125, .05) * (.7 + .6 * b), smoothstep(.62, .78, run) * (k == 8 ? .9 : top ? .26 : .62)); c = mix(c, vec3(.50, .50, .46), smoothstep(.72, .80, vn(q.yx * vec2(2.3, .7) + 3. * a) * .8 + .25 * vn(q * .21 + 80.)) * .4);
    if (!top) { c = mix(c, vec3(.075, .10, .045) * (.7 + .6 * g), 1. - smoothstep(.2, .9, p.y + (a - .5) * .9)); c = mix(c, vec3(.55, .56, .52), (1. - smoothstep(.06, .2, abs(p.y - 1.15 + (a - .5) * .9))) * .35); }
    if (k == 8) { float w = vn(q * .42 + 50.) * .7 + b * .3; if (vn(q * .75 + 70.) > .79) discard; c = mix(c, vec3(.035, .03, .027), smoothstep(.46, .60, w) * .85); }
  } else if (k == 9) { /* cast concrete out in the weather */
    c *= .74 + .40 * a; c *= .90 + .20 * g; if (!top) { c *= 1. - .25 * (1. - smoothstep(.05, .13, fract(p.y / .7))); c *= 1. - .40 * smoothstep(.56, .72, vn(vec2((q.x + q.y * .2) * 1.7, p.y * .25))); } c = mix(c, vec3(.33, .31, .13), smoothstep(.66, .74, vn(q * 1.3 + 14.)) * .55); vec2 h = scar(p.xz + p.y, 1.9, .3, 2.); c = mix(c, vec3(.50, .47, .40), h.y * .6); c *= 1. - .5 * h.x; c *= 1. - .5 * (1. - smoothstep(.008, .02, abs(vn(q * .7 + 40.) - .5)));
  } else if (k == 10) { /* planks and poles: grain, joints, wet and grey */
    vec2 u = vec2(q.x / .82, q.y); float i = floor(u.x), f = fract(u.x); c *= .74 + .42 * r2(vec2(i, 5.)); c *= .80 + .36 * vn(vec2(q.x * 7., q.y * .8)); c *= 1. - .5 * (1. - smoothstep(.04, .12, min(f, 1. - f))); c = mix(c, vec3(.33, .27, .175) * (.7 + .6 * g), smoothstep(.52, .70, a) * .4); c *= mix(.62, 1., smoothstep(.2, 1.5, p.y));
  } else if (k == 11) { /* iron left to rust; weed where the tide reaches */
    c *= .62 + .7 * a; c = mix(c, vec3(.30, .125, .04), smoothstep(.45, .62, b) * .6); c = mix(c, vec3(.07, .06, .055), smoothstep(.58, .70, vn(q * 2.4 + 8.)) * .6); c = mix(c, vec3(.08, .105, .04), 1. - smoothstep(.5, 1.5, p.y + (b - .5)));
  } else { vec2 u = p.xz; float w = vn(u * .85); if (vn(u * 1.9 + 3.) < .33) discard; c = w > .58 ? vec3(.155, .18, .065) : w > .4 ? vec3(.24, .205, .105) : vec3(.10, .115, .045); c *= .7 + .6 * vn(u * 3.7); }
  return c; }
` + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = surface(diffuseColor.rgb);');
  };
  m.customProgramCacheKey = () => 'casemate'; return m;
}

/* Soft's lumps and rods, and bodies lofted from ring to ring; k: which kind what follows is */
export class Built {
  constructor() { this.T = new Soft(); this.kinds = []; this.k = 0; }
  as(k) { this.close(); this.k = k; return this; }
  close() { const n = this.T.p.length / 3; while (this.kinds.length < n) this.kinds.push(this.k); }
  tri(a, b, c, col, o) { const u = b.map((v, i) => v - a[i]), v = c.map((q, i) => q - a[i]); let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n); if (l < 1e-6) return; n = n.map(q => q / l); const flat = this.k === KIND.turf && Math.abs(n[1]) > 0.5; const out = n[0] * (a[0] + b[0] + c[0] - 3 * o[0]) + n[1] * (a[1] + b[1] + c[1] - 3 * o[1]) + n[2] * (a[2] + b[2] + c[2] - 3 * o[2]); if (out < 0) { [b, c] = [c, b]; n = n.map(q => -q); } if (flat) n = [n[0] * 0.25, 1, n[2] * 0.25]; /* (turf is soft: no facets) */ for (const q of [a, b, c]) { this.T.p.push(...q); this.T.n.push(...n); this.T.c.push(...col); } }
  /* rings: lists of as many points each, from the foot up; the last is closed on top. o: a point inside it */
  loft(rings, col, top = col) { const n = rings[0].length, all = rings.flat(), o = [0, 1, 2].map(i => all.reduce((s, p) => s + p[i], 0) / all.length); for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < n; i++) { const a = rings[j][i], b = rings[j][(i + 1) % n], c = rings[j + 1][(i + 1) % n], d = rings[j + 1][i]; this.tri(a, b, c, col, o); this.tri(a, c, d, col, o); } this.lid(rings[rings.length - 1], top, o); }
  lid(R, col, o) { const m = [0, 1, 2].map(i => R.reduce((s, p) => s + p[i], 0) / R.length); for (let i = 0; i < R.length; i++) this.tri(R[i], R[(i + 1) % R.length], m, col, [o[0], o[1] - 5, o[2]]); }
  /* a cast block: its corners cut by e, its upper edge bevelled by b */
  block(x0, y0, z0, x1, y1, z1, col, b = 0.5, e = 0.8) { const ring = (y, i) => { const X0 = x0 + i, X1 = x1 - i, Z0 = z0 + i, Z1 = z1 - i; return [[X0 + e, y, Z1], [X1 - e, y, Z1], [X1, y, Z1 - e], [X1, y, Z0 + e], [X1 - e, y, Z0], [X0 + e, y, Z0], [X0, y, Z0 + e], [X0, y, Z1 - e]]; }; this.loft([ring(y0, 0), ring(y1 - b, 0), ring(y1, b)], col, mul(col, 1.08)); }
  bag(x, y, z, yaw, s, col) { const at = this.T.p.length; this.T.lump(0, 0, 0, 0.95, 0.72, mul(col, 0.7), col, s, 0, 0, 0, 0); const c = Math.cos(yaw), d = Math.sin(yaw), P = this.T.p; for (let i = at; i < P.length; i += 3) { const u = P[i] * 1.6, v = P[i + 2]; P[i] = x + u * c + v * d; P[i + 1] += y; P[i + 2] = z - u * d + v * c; } }
  geo() { this.close(); const g = this.T.geo(); g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(this.kinds), 1)); return g; }
}

const CON = lin(0xa39c8c), CON2 = lin(0x857e70), INK = lin(0x100e0c), STEEL = lin(0x4d5250), BAG = lin(0xa08d66), TURF = [0.17, 0.195, 0.07], WOOD = lin(0x5f4a34), CHALK = [0.68, 0.645, 0.55];

/* the bunker: 38 wide, its front to +z, its back let into the hill. s: which side of the gap it stands on (the two are not the same) */
export function casemateGeo(s, bare = false) { /* bare: no hill behind it, its roof left open (level 4's: wall3d.js) */
  const B = new Built(), T = B.T, r = (i, k = 0) => h2(i, k, s > 0 ? 31 : 47); B.as(KIND.concrete);
  B.block(-20, -2, -10, 20, 3, 4.6, CON2, 0.7, 1.6);
  for (const q of [-1, 1]) { const X = (a, b) => q > 0 ? [a, b] : [-b, -a], w = (a, b, y0, z1, y1, k) => { const [x0, x1] = X(a, b); B.block(x0, y0, -9, x1, y1, z1, k, 0.05, 0.3); }; w(10, 17.6, 2.8, 3, 12.2, CON); w(8.6, 10.2, 2.8, 1.1, 12.2, mul(CON, 0.9)); w(7.4, 8.8, 2.8, -0.9, 12.2, mul(CON, 0.8)); }
  B.block(-10, 10.6, -9, 10, 12, 1.1, mul(CON, 0.85), 0.05, 0.1);
  B.block(-18.8, 11.8, -10, 18.8, 16.2, 5.6, CON, 1.2, 2.6); B.block(-14.6, 16, -10, 14.6, 18.2, 2, CON, 0.9, 2);
  B.block(-19.6, 2.6, -8, -17.2, 9.6, -1, CON2, 1.8, 0.4); B.block(17.2, 2.6, -8, 19.6, 9.6, -1, CON2, 1.8, 0.4); /* (buttresses) */
  /* a corner shot away: broken concrete, the iron in it bare */
  const cx = s * 16.6; for (let i = 0; i < 9; i++) { const a = r(i) * TAU, d = 1.2 + 2.6 * r(i, 1), q = 0.6 + 0.9 * r(i, 2), x = cx + Math.cos(a) * d, z = 3.6 + Math.sin(a) * d * 0.7, y = i < 5 ? 15.6 : 2.6; B.loft([0, 1, 2].map(j => Array.from({ length: 5 }, (_, m) => { const b = m / 5 * TAU + i, f = q * [1, 1.05, 0.55][j] * (0.8 + 0.4 * r(i * 5 + m, 3)); return [x + Math.cos(b) * f, y + j * q * 0.6, z + Math.sin(b) * f]; })), mul(CON, 1.1)); }
  B.as(KIND.plain); B.block(-7.6, 2.8, -9, 7.6, 11, -5, INK, 0.05, 0.1); for (const x of [-13.8, 13.8]) { B.block(x - 2, 6.3, 2, x + 2, 7.5, 3.1, INK, 0.05, 0.05); }
  for (let i = 0; i < 6; i++) { const a = r(i, 4) * 2 - 1; T.rod([cx + a * 1.8, 15, 4.4], [cx + a * 2.6 + s * 0.6, 16.6 + r(i, 5) * 1.4, 6 + r(i, 6) * 1.4], 0.13, 0.11, lin(0x6b3a22), 4); }
  /* on the roof: the observer's armoured dome, vents, a hatch, crates */
  B.as(KIND.steel); { const x = -s * 7.4, z = -2.6; T.rod([x, 17.8, z], [x, 18.8, z], 3, 2.8, STEEL, 14); T.rod([x, 18.8, z], [x, 20.1, z], 2.35, 2, mul(STEEL, 1.1), 14); T.rod([x, 20.1, z], [x, 20.9, z], 2, 0.05, mul(STEEL, 1.25), 14); B.block(-s * 1 - 1.3, 18, -3.6, -s * 1 + 1.3, 18.6, -1, mul(STEEL, 1.15), 0.2, 0.2); for (const [u, v] of [[-12.4, -4], [-11.6, 0.2]]) { T.rod([-s * u, 17.8, v], [-s * u, 19.8, v], 0.42, 0.42, STEEL, 7); T.rod([-s * u, 19.8, v], [-s * u, 20.3, v], 0.85, 0.6, mul(STEEL, 1.2), 8); } }
  B.as(KIND.plain); for (let i = 0; i < 6; i++) { const a = Math.PI * (0.12 + 0.76 * i / 5), x = -s * 7.4 + Math.cos(a) * 2.25, z = -2.6 + Math.sin(a) * 2.25; T.rod([x - 0.4 * Math.sin(a), 19.5, z + 0.4 * Math.cos(a)], [x + 0.4 * Math.sin(a), 19.5, z - 0.4 * Math.cos(a)], 0.17, 0.17, INK, 4); }
  /* the hill's turf laid over its back, ragged in front; bushes on it */
  if (!bare) { B.as(KIND.turf); const N = 22, ring = (y, f, m) => Array.from({ length: N + 1 }, (_, i) => { const x = -19.5 + 39 * i / N; return [x * f, y + 0.5 * r(i, 7 + m), -9 + 1.6 * Math.sin(i * 1.3 + s) * r(i, 8) + 3.4 * r(i, 9) ** 2 - m * 0.9 + 5.5 * Math.max(0, Math.abs(x) / 19.5 - 0.6)]; }).concat(Array.from({ length: 9 }, (_, i) => [(16.5 - i * 4.1) * f, y - 1.5, -13 - 3.4 * r(i, 23) - 2.2 * Math.sin((i + 0.5) / 9 * Math.PI)])); B.loft([ring(14.5, 1, 0), ring(18.3, 1, 0), ring(19.4, 0.98, 1)], mul(TURF, 0.75), TURF); }
  if (!bare) for (let i = 0; i < 9; i++) { const x = -17 + 34 * r(i, 10), z = -8.5 - 3 * r(i, 11), q = 0.9 + 1.1 * r(i, 12); T.lump(x, 19.2, z, q, q * 0.8, mul(TURF, 0.4), mul(TURF, 0.9 + 0.3 * r(i, 13)), i, x, 18, z, 0); }
  /* a net on poles over one half of the roof, sagging between them */
  B.as(KIND.net); { const nx = 9, nz = 7, P = (i, j) => { const u = i / nx, v = j / nz, x = s * (5.5 + 13.4 * u + 0.8 * Math.sin(j * 1.9)), z = -7.4 + 13.2 * v + 0.6 * Math.sin(i * 4.3) * v + 0.9 * Math.sin(i * 2.1); return [x, 20.3 - 1.0 * Math.sin(u * TAU) ** 2 - 0.9 * Math.sin(v * Math.PI * 2) ** 2 - (u > 0.9 ? 2.6 : 0) - (v > 0.9 ? 2.2 : 0), z]; }; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const o = [s * 10, 10, -1], a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); B.tri(a, b, c, TURF, o); B.tri(a, c, d, TURF, o); } }
  B.as(KIND.plain); for (const [x, z] of [[6, 4.4], [12, 4.6], [18, 4.4], [18, -4]]) T.rod([s * x, 15.8, z], [s * x + 0.2, 20.6, z], 0.22, 0.18, WOOD, 5);
  /* sandbags before the front, laid like bricks, open where the barrel swings */
  B.as(KIND.bag); for (let row = 0; row < 3; row++) for (let i = 0; i < 14 - row; i++) { const x = -19.2 + (i + row * 0.5) * 2.95, q = i * 3 + row; if (r(q, 14) < 0.07 * (row + 1)) continue; B.bag(x + 0.3 * (r(q, 15) - 0.5), 2.7 + row * 1.0, 5.6 - row * 0.25 + 0.5 * r(q, 16), 0.3 * (r(q, 17) - 0.5), q, mul(BAG, 0.8 + 0.4 * r(q, 18))); }
  for (let i = 0; i < 5; i++) B.bag(-s * (2.5 + i * 2.7), 16.6, 3.9 + 0.3 * r(i, 19), 0.3 * (r(i, 20) - 0.5), i + 60, mul(BAG, 0.8 + 0.4 * r(i, 21)));
  return B.geo();
}

/* its gun, round the pivot, the barrel to +z: a mantlet, the cradle with its recoil cylinders, the barrel in steps, the brake with its slots */
export function gunGeo() {
  const B = new Built(), T = B.T, K = STEEL, L = mul(STEEL, 1.25); B.as(KIND.steel); T.lump(0, -0.5, -1, 7, 5.4, mul(K, 0.7), L, 1, 0, 0, 0); B.block(-4.4, -3, 1.4, 4.4, 4.6, 4.6, K, 0.9, 1.4);
  const tube = q => { for (let i = 0; i + 1 < q.length; i++) T.rod([0, 1, q[i][0]], [0, 1, q[i + 1][0]], q[i][1], q[i + 1][1], q[i][2] || K, 16); }; tube([[4, 3.2, L], [6, 3.2, L], [6.02, 2.7], [13, 2.55], [13.02, 2.95, L], [14.2, 2.95, L], [14.22, 2.2], [21, 2.05], [21.02, 2.3, L], [21.8, 2.3, L], [21.82, 1.95], [29, 1.75], [29.02, 2.5, L], [30, 2.75, L], [30.9, 2.75], [30.92, 2.2, mul(K, 0.4)], [31.6, 2.2, mul(K, 0.4)], [31.62, 2.75, L], [32.6, 2.75], [32.62, 2.2, mul(K, 0.4)], [33.2, 2.2, mul(K, 0.4)], [33.22, 2.7, L], [34.2, 2.55, L], [34.22, 1.5]]);
  for (const x of [-2.2, 2.2]) { T.rod([x, 2.9, 3], [x, 2.9, 12], 0.8, 0.8, L, 9); T.rod([x, 2.9, 12], [x, 2.9, 12.8], 1, 0.7, K, 9); } T.rod([0, -1.3, 3], [0, -1.1, 13], 1.1, 0.9, K, 8);
  B.as(KIND.plain); T.rod([0, 1, 34.2], [0, 1, 34.24], 1.55, 0.05, INK, 14); return B.geo();
}

/* a block of the cracked cliff, w wide: sheer beds stepping back, broken edges, the turf still on it */
export function chalkGeo(w, seed) {
  const B = new Built(), r = (i, k = 0) => h2(seed * 17 + i, k, 23), N = 15, lv = [[-9, 1.0], [-5.6, 1.02], [-5.5, 0.93], [-2, 0.96], [-1.9, 0.86], [1.8, 0.9], [1.9, 0.8], [5, 0.82]], out = Array.from({ length: N }, (_, i) => { const a = i / N * TAU, C = Math.cos(a), S = Math.sin(a), q = (Math.abs(C) ** 3.4 + Math.abs(S) ** 3.4) ** (-1 / 3.4), f = 0.84 + 0.3 * r(i); return [C * q * w * 0.53 * f, S * q * 7.6 * f]; });
  const rings = lv.map(([y, f], j) => out.map(([x, z], i) => { const e = f + 0.10 * (r(i, 1 + (j >> 1)) - 0.5); return [x * e, y + 1.1 * (r(i, 9 + (j >> 1)) - 0.5), z * e]; })); B.as(KIND.chalk).loft(rings, CHALK);
  const lip = rings[rings.length - 1]; B.as(KIND.turf); B.loft([lip.map(([x, y, z], i) => [x * 1.03, y - 0.5 - 1.1 * r(i, 14), z * 1.03]), lip.map(([x, y, z]) => [x * 1.0, y + 0.4, z]), lip.map(([x, y, z], i) => [x * 0.72, y + 0.9 + 0.5 * r(i, 15), z * 0.72])], mul(TURF, 0.8), TURF);
  for (let i = 0; i < 3; i++) { const x = (r(i, 16) - 0.5) * w * 0.6, z = (r(i, 17) - 0.5) * 7, q = 0.8 + r(i, 18); B.T.lump(x, 5.9, z, q, q * 0.8, mul(TURF, 0.4), TURF, i, x, 5, z, 0); }
  /* what has already come off it lies at its foot */
  B.as(KIND.chalk); for (let i = 0; i < 6; i++) { const x = (r(i, 19) - 0.5) * w, z = 7.4 + 3 * r(i, 20), q = 0.6 + 1.1 * r(i, 21); B.loft([0, 1, 2].map(j => Array.from({ length: 6 }, (_, m) => { const a = m / 6 * TAU + i, f = q * [1, 1.05, 0.5][j] * (0.75 + 0.5 * r(i * 6 + m, 22)); return [x + Math.cos(a) * f, -8.6 + j * q * 0.65, z + Math.sin(a) * f]; })), CHALK); }
  return B.geo();
}
/* the splits between the blocks: dark, narrow, thinning out toward the hill */
export function splitGeo(xs) { const T = new Soft(); for (const [x, s] of xs) { let p = [x, 9.5, -3.6]; for (let i = 0; i < 9; i++) { const q = [x + 1.5 * (h2(i, s, 8) - 0.5), 12 + i * 1.15, -4 - i * 1.9]; T.rod(p, q, 0.55 * (1 - i / 11), 0.55 * (1 - (i + 1) / 11), INK, 4); p = q; } } return T.geo(); }
