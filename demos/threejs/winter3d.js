/* Feuervogel 3D: level 5's winter land drawn (winter.js gives its shape): the snow and the rock under it, the ice of the fjord and the lakes, firs, the dam, lamps, and the roofs under snow.
   A low sun from the left: the snow is warm where it stands in the light and blue in the shade, so every spur and gully shows. Rock comes through only where it is too steep for snow to lie. */
import * as THREE from 'three';
import { h2, vn } from './landform.js';
import { Soft, slabBox, GROUND_GLSL } from './coast3d.js';
import { dist, seaward } from './coast.js';
const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, lin = h => new THREE.Color(h).toArray(), mul = (k, f) => [k[0] * f, k[1] * f, k[2] * f], mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const WINTER_LOOK = { sun: [0xffd9ae, 3.5, -400, 215, 60], sky: [0x9dbcf0, 0x7d8fb4, 0.92] };
export const SNOW = [0.74, 0.79, 0.88];

/* the snow and the rock, shared by the land and the gorge (gorge3d.js). h: height, sl: slope, ao, p: where on the ground, vy: the height the rock's beds are read at */
export const WINTER_GLSL = `
vec3 snowAt(vec2 p, vec3 n1, vec3 n3, vec3 n4){
  float w = texture2D(uN, vec2(p.x / 74. + p.y / 190., p.y / 31.)).g, w2 = texture2D(uN, vec2(p.x / 27. + p.y / 60., p.y / 11.)).r; /* (the wind's ripples) */
  vec3 s = mix(vec3(.66, .73, .85), vec3(.80, .83, .88), smoothstep(.3, .7, w * .6 + n1.g * .4)); s *= .95 + .08 * w2 + .05 * (n4.g - .5);
  /* drifts: the wind has cut a sharp lip on each, blue in its lee */ float d = w * .8 + w2 * .2; s = mix(s, vec3(.50, .60, .80), (smoothstep(.555, .565, d) - smoothstep(.565, .66, d)) * .62); s = mix(s, vec3(.93, .94, .95), (smoothstep(.525, .55, d) - smoothstep(.555, .565, d)) * .6); return s; }
vec3 rockAt(vec2 p, float h, vec3 n2, vec3 n3, vec3 n4){
  float bed = h * .30 + (n2.g - .5) * 1.7 + p.x * .012 + p.y * .006, f = fract(bed), id = fract(sin(floor(bed) * 12.99) * 437.5);
  vec3 r = mix(vec3(.115, .118, .135), vec3(.235, .222, .222), id * .7 + .3 * n3.g); r = mix(r, vec3(.29, .235, .19), smoothstep(.62, .8, n2.r) * .5); r *= .72 + .5 * n4.r; r *= .62 + .38 * smoothstep(.0, .16, f); return r; }
`;
export function winterField(P, K) {
  const D = P.land3, F = D.F, { W } = P, { w, h, H } = F, N = w * h, seed = P.seed | 0, tone = new Float32Array(N * 4), sand = new Float32Array(N), ao = new Float32Array(N), nx = new Float32Array(N), nz = new Float32Array(N), road = new Float32Array(N), paint = new Float32Array(N), crop = new Uint8Array(N), lie = new Uint8Array(N), rim = new Uint8Array(N);
  const C = { [K.ROAD]: [0.40, 0.40, 0.43], [K.STREET]: [0.42, 0.42, 0.45], [K.PLAZA]: [0.48, 0.48, 0.52], [K.WALK]: [0.55, 0.58, 0.64], [K.QUAY]: [0.38, 0.38, 0.41], [K.WORKS]: [0.44, 0.44, 0.47], [K.APRON]: [0.46, 0.47, 0.5], [K.COURT]: [0.56, 0.57, 0.61], [K.LOT]: [0.48, 0.48, 0.52], [K.RUNWAY]: [0.4, 0.42, 0.46] };
  for (let j = 0; j < h; j++) { const y = Math.min(P.L - 1, D.y0 + j * 2); for (let i = 0; i < w; i++) { const q = j * w + i, x = Math.min(W - 1, i * 2), k = P.K[y * W + x], f = P.F ? P.F[y * W + x] : -1, o = q * 4; let c = C[k] || SNOW; road[q] = y > D.shore.y + 20 && y < D.G0 - 100 ? (i * 2 - P.mx[y]) * (1 + 7 * Math.max(0, (y - D.G0 + 225) / 125) ** 2) : 99; /* (it narrows away under the drifts) */
      if (k === K.FIELD && f >= 0) { const p = P.parcels[f] || {}, s = 0.86 + 0.14 * h2(f, 8, seed); c = mul(SNOW, s); tone[o + 3] = h2(f, 9, seed) < 0.55 ? ((p.x1 - p.x0) > (p.y1 - p.y0) ? 0.25 : 0.75) : 0; crop[q] = 1 + Math.floor(h2(f, 7, seed) * 7.99); lie[q] = (p.x1 - p.x0) > (p.y1 - p.y0) ? 0 : 1; if (i && j && [i * 2 - 2, i * 2].some(X => [y - 2, y].some(Y => P.F[Math.max(0, Y) * W + Math.min(W - 1, X)] !== f))) rim[q] = 1; } /* (a field ends at a stone wall) */
      sand[q] = F.icy[q]; for (let a = 0; a < 3; a++) tone[o + a] = c[a]; } }
  const I = new Float64Array((w + 1) * (h + 1)); for (let j = 0; j < h; j++) { let s = 0; for (let i = 0; i < w; i++) { s += H[j * w + i]; I[(j + 1) * (w + 1) + i + 1] = I[j * (w + 1) + i + 1] + s; } } const mean = (i, j, r) => { const a = Math.max(0, i - r), b = Math.min(w, i + r + 1), c = Math.max(0, j - r), d = Math.min(h, j + r + 1); return (I[d * (w + 1) + b] - I[c * (w + 1) + b] - I[d * (w + 1) + a] + I[c * (w + 1) + a]) / ((b - a) * (d - c)); };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = j * w + i; nx[q] = (H[j * w + Math.min(w - 1, i + 1)] - H[j * w + Math.max(0, i - 1)]) / 4; nz[q] = (H[Math.max(0, j - 1) * w + i] - H[Math.min(h - 1, j + 1) * w + i]) / 4; ao[q] = (H[q] - mean(i, j, 2)) * 0.5 + (H[q] - mean(i, j, 8)) * 0.5; }
  /* the edge of the fast ice as the snow drifts over it: where nothing is built, in bays and tongues (the game's own map goes in steps) */
  { const a = dist(F.icy, w, h), b = dist(Uint8Array.from(F.icy, v => 1 - v), w, h); let sd = Float32Array.from(a, (v, q) => Math.min(40, v) - Math.min(40, b[q])); const R = 5;
    for (let n = 0; n < 2; n++) for (const [sx, sy] of [[1, 0], [0, 1]]) { const t = new Float32Array(N); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let s = 0; for (let k = -R; k <= R; k++) s += sd[clamp(j + k * sy, 0, h - 1) * w + clamp(i + k * sx, 0, w - 1)]; t[j * w + i] = s / (2 * R + 1); } sd = t; }
    for (let q = 0; q < N; q++) { if (F.dU[q] < 12 || Math.abs(sd[q]) > 16 || F.dR[q] < 4 || !F.icy[q] && H[q] > 2.6) continue; const x = (q % w) * 2, y = ((q / w) | 0) * 2, e = sd[q] + 15 * (vn(x / 29, y / 23, seed + 71) - 0.5) + 7 * (vn(x / 9, y / 9, seed + 72) - 0.5), k = clamp((F.dU[q] - 12) / 14, 0, 1); sand[q] = sand[q] * (1 - k) + clamp(0.5 - e / 5, 0, 1) * k; } }
  return seaward(Object.assign(F, { paint, road, rail: F.cliff, nx, nz, ao, tone, sand, crop, lie, pave: new Uint8Array(N), edge: dist(rim, w, h) }), D);
}
export function winterMat(noise, uT, uP) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, envMapIntensity: 0.3 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uN: { value: noise }, uT }, uP);
    s.vertexShader = 'attribute vec4 aR; varying vec4 vR; varying vec2 vXZ;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vR = aR; vXZ = position.xz;');
    s.fragmentShader = `varying vec4 vR; varying vec2 vXZ; uniform sampler2D uN, uA, uB, uC, uL; uniform float uT; uniform vec4 uMap;
vec3 gN; float gRough; ${GROUND_GLSL} ${WINTER_GLSL}
vec2 rnd22(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
/* plates of ice: how far to the nearest edge between two of them, and which plate */
vec3 plates(vec2 p){ vec2 n = floor(p), f = fract(p), mg, mr; float md = 8.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), r = g + rnd22(n + g) * .86 + .07 - f; float d = dot(r, r); if (d < md) { md = d; mr = r; mg = g; } }
  float e = 8.; for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 g = mg + vec2(float(i), float(j)), r = g + rnd22(n + g) * .86 + .07 - f; if (dot(mr - r, mr - r) > .0001) e = min(e, dot(.5 * (mr + r), normalize(r - mr))); } return vec3(e, rnd22(n + mg)); }
vec3 land(){
  float x = vXZ.x + 224.; x = x < 0. ? -x : x > 448. ? 896. - x : x; float row = uMap.x - vXZ.y; vec2 uv = vec2((x * .5 + .5) / uMap.z, ((row - uMap.y) * .5 + .5) / uMap.w);
  vec3 n1 = texture2D(uN, vXZ / 230.).rgb, n2 = texture2D(uN, vXZ / 61.).rgb, n3 = texture2D(uN, vXZ / 23.).rgb, n4 = texture2D(uN, vXZ / 9.3 + .37).rgb;
  vec4 A = texture2D(uA, uv), B = texture2D(uB, uv + (n3.rg - .5) * vec2(1.2 / uMap.z, 1.2 / uMap.w)), C = texture2D(uC, uv);
  float h = A.x, slope = length(A.yz), ao = (C.g - .5) * 16., wat = C.b * 48. - 16.; vec2 g = A.yz; gRough = .88;
  vec3 snow = snowAt(vXZ, n1, n3, n4), col = snow * (B.rgb * B.rgb) / vec3(.74, .79, .88);
  /* the fields under the snow: stubble in drills, the plough's ridges blown bare, beet clamps' rows; a wall of field stones round each, snow on its top */
  vec4 E = texelFetch(uL, ivec2(clamp(uv * uMap.zw, vec2(0.), uMap.zw - 1.)), 0); int crop = int(E.g * 255. + .5); if (crop != 0) { float side = texture2D(uL, uv + (n3.rg - .5) * vec2(.6 / uMap.z, .6 / uMap.w)).r * 24. + (n4.r - .5) * .4, s = (E.b > 0. ? vXZ.x : vXZ.y) + n2.r * 2.4, l = E.b > 0. ? vXZ.y : vXZ.x, thin = smoothstep(.40, .60, n2.g * .6 + n1.b * .4), in2 = smoothstep(3.5, 5., side);
    if (crop == 1 || crop == 2 || crop == 8) { float k = step(.5, fract(s / 2.7)) * step(.34, r21(vec2(floor(s / 2.7), floor(l / 1.5)))); col = mix(col, vec3(.40, .33, .22), k * in2 * (.25 + .6 * thin)); }
    else if (crop == 6 || crop == 7) { float f = fract(s / 3.4); col = mix(col, vec3(.52, .60, .78), step(f, .42) * in2 * .6); col = mix(col, vec3(.21, .165, .135) * (.8 + .5 * n4.g), step(.62, f) * in2 * step(.42, thin * .75 + (n3.b - .5) * .8)); }
    else if (crop == 3) { vec3 t = strewn(vXZ, 11., .34, 5.); col = mix(col, vec3(.52, .60, .80), t.z * in2 * .7); col = mix(col, mix(vec3(.36, .28, .16), vec3(.86, .88, .92), t.y), t.x * in2); }
    float wl = 1. - smoothstep(1.7, 2.1, side); col = mix(col, vec3(.48, .57, .77), (1. - smoothstep(2.2, 4.2, side)) * .55); vec3 st = mix(vec3(.19, .185, .19), vec3(.38, .37, .37), r21(floor(vXZ / 1.5))); col = mix(col, mix(st, vec3(.90, .92, .95), step(side, 1.05) * step(.36, n3.g)), wl); }
  /* dry grass and stones that stand out of the snow */
  { float o = step(1.2, h) * (1. - smoothstep(.2, .5, C.a)); vec3 t = strewn(vXZ + 40., 7.1, .30 * step(.53, n1.b * .5 + n2.b * .5), 3.); col = mix(col, vec3(.52, .60, .80), t.z * o * .6); col = mix(col, mix(vec3(.24, .19, .12), vec3(.50, .41, .26), t.y), t.x * o * step(.35, n4.g)); t = strewn(vXZ + 90., 12., .07, 9.); col = mix(col, vec3(.47, .56, .77), t.z * o * .7); col = mix(col, mix(vec3(.20, .20, .22), vec3(.88, .90, .94), t.y), t.x * o); }
  /* worn snow: packed, grey, brown earth in the ruts */
  float m = C.r + (n3.r - .5) * .4 + (n4.r - .5) * .2; col = mix(col, vec3(.44, .45, .49) * (.85 + .3 * n3.g), smoothstep(.3, .62, m) * .85); col = mix(col, vec3(.175, .145, .125), smoothstep(.72, .98, m) * .75);
  float r = abs(vR.x) + (n3.b - .5) * 1.6; col = mix(col, vec3(.42, .42, .45) * (.86 + .28 * n3.g), 1. - smoothstep(5.4, 7., r)); col = mix(col, vec3(.15, .125, .11), (1. - smoothstep(.5, 1.3, abs(abs(vR.x) - 2.9 + (n2.g - .5)))) * .8);
  float t = A.w + (n4.b - .5) * .8; col = mix(col, vec3(.30, .32, .37), (1. - smoothstep(.8, 1.5, abs(t - 3.4))) * .6);
  /* rock, where it is too steep for snow; the snow still lies along its beds */
  float st = slope + (n3.g - .5) * .5 + (n2.r - .5) * .35, rk = smoothstep(.62, .86, st) * smoothstep(3., 5.5, h); vec3 rock = rockAt(vXZ, h, n2, n3, n4); float bed = fract(h * .30 + (n2.g - .5) * 1.7 + vXZ.x * .012 + vXZ.y * .006); rock = mix(rock, snow * .92, smoothstep(.72, .84, bed + (n4.g - .5) * .3) * (1. - smoothstep(1.3, 1.9, st))); col = mix(col, rock, rk);
  /* the ice: plates in different thickness, white pressure ridges between them, blue black glass where the wind has swept it clean */
  float ic = smoothstep(.35, .65, C.a); if (ic > 0.) { vec2 q = vXZ + (n3.rg - .5) * 7.; vec3 a = plates(q / 58.), b = plates(q / 21. + 7.); float swept = smoothstep(.42, .62, n1.r * .55 + a.y * .5), e = min(a.x * 58., b.x * 21. + 1.4 + 5. * step(.45, a.z));
    vec3 glass = mix(vec3(.055, .135, .185), vec3(.14, .27, .335), n2.g * .6 + b.y * .4); glass = mix(glass, vec3(.50, .62, .70), smoothstep(.60, .68, n4.b * .5 + n3.b * .5) * .35); vec3 ice = mix(snow * (.88 + .12 * a.z), glass, swept * .85);
    ice = mix(ice, vec3(.17, .29, .36), (1. - smoothstep(.0, 2.2, a.x * 58.)) * .75); ice = mix(ice, vec3(.80, .85, .90), smoothstep(1.4, 2.4, a.x * 58.) * (1. - smoothstep(3., 5.5, a.x * 58.)) * .8); ice = mix(ice, vec3(.70, .79, .86), (1. - smoothstep(.15, .8, e)) * .6);
    ice = mix(ice, col, smoothstep(.45, .8, C.r)); col = mix(col, ice, ic); gRough = mix(gRough, .34, ic * swept); g *= 1. - ic * .8;
    g += ic * (n2.rg - .5) * .10; }
  /* open water: black, a rim of broken plates and slush, sea smoke over it is drawn elsewhere */
  float wv = wat + (n3.r - .5) * 3.; if (wv < 5.) { col = mix(col, vec3(.62, .74, .82), smoothstep(5., 1.5, wv) * .7); float in_ = 1. - smoothstep(-.6, .8, wv); vec3 pl = plates(vXZ / 8.5); float fl = smoothstep(.05, .11, pl.x) * step(.45 + .5 * smoothstep(-2., -9., wv), pl.y); vec3 w = mix(vec3(.022, .062, .085), vec3(.012, .034, .055), smoothstep(0., -9., wv)); w += vec3(.10, .15, .18) * smoothstep(.62, .8, texture2D(uN, vec2(vXZ.x / 33. + uT * .02, vXZ.y / 19.)).g); w = mix(w, vec3(.56, .67, .75), fl); col = mix(col, w, in_); gRough = mix(gRough, mix(.16, .8, fl), in_); g *= 1. - in_; }
  col *= 1. + clamp(ao * .13, -.42, .12); col = mix(col, col * vec3(.80, .93, 1.12), clamp(-ao * .22, 0., .7));
  gN = normalize(vec3(-g.x * 1.5 + (n4.r - .5) * .16 + (n3.r - .5) * .12, 1., -g.y * 1.5 + (n4.g - .5) * .16)); 
  return col;
}
` + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb = land();').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize((viewMatrix * vec4(gN, 0.)).xyz); vec3 nonPerturbedNormal = normal;');
  };
  m.customProgramCacheKey = () => 'winter'; return m;
}

/* ================= firs: three skirts of branches, snow on each */
let KIT = null;
export function firKit() {
  if (KIT) return KIT; const D0 = [0.022, 0.045, 0.034], D1 = [0.05, 0.085, 0.062], S0 = [0.58, 0.66, 0.78], S1 = [0.86, 0.89, 0.94];
  return KIT = [1, 2, 3, 4].map(s => { const t = new Soft(), n = 7; t.parts.push({ h0: 0.16, h1: 1.82, w: 0.5 }); const ring = (y, r, k) => i => { const a = (i % n) / n * TAU + s + y * 3, q = r * (1 + 0.16 * Math.sin((i % n) * 2.3 + s * 3 + y * 9)); return [[Math.cos(a) * q, y - 0.05 * ((i % n) % 2), Math.sin(a) * q], k, [Math.cos(a) * 0.8, 0.6, Math.sin(a) * 0.8]]; };
    const tri = (...v) => { for (const [p, k, u] of v) { t.p.push(...p); t.n.push(...u); t.c.push(...k); } };
    for (let i = 0; i < 3; i++) { const y0 = 0.16 + i * 0.52, r = 0.5 - i * 0.135, y1 = y0 + 0.62, lo = ring(y0, r, i ? D1 : D0), mi = ring(y0 + 0.17, r * 0.74, D1), mj = ring(y0 + 0.18, r * 0.72, s === 4 ? D1 : S0), top = [[0, y1, 0], S1, [0, 1, 0]]; for (let j = 0; j < n; j++) { tri(lo(j), mi(j + 1), lo(j + 1)); tri(lo(j), mi(j), mi(j + 1)); if (j % 3 !== s % 3) tri(mj(j), top, mj(j + 1)); else tri(ring(y0 + 0.17, r * 0.74, D1)(j), [[0, y1, 0], S0, [0, 1, 0]], ring(y0 + 0.17, r * 0.74, D1)(j + 1)); } }
    return t; });
}
export function winterTrees(plan, D, o) {
  const T = new Soft(o.sun), KT = firKit(), list = [], { here, wyOf, X, hAt } = o;
  for (const t of D.firs) if (here(t.y)) { const s = h2(Math.round(t.x * 3), Math.round(t.y * 3), 71), wy = wyOf(t.y), g = hAt(t.x, wy), a = T.size, q = t.r * 1.75; T.stamp(KT[Math.floor(s * 3.99)], X(t.x), g - 0.6, wy, q, s * TAU, 0.86 + 0.24 * h2(t.x | 0, t.y | 0, 3), q * (1.02 + 0.35 * s)); list.push({ x: t.x, y: wy, r: q * 0.45, h: g, bush: true, a, b: T.size }); }
  return { T, list };
}

/* ================= what stands about: the dam, the lamps, stones at the ice track */
const CONC = lin(0x8d929b), IRON = lin(0x3d4148), WOODK = lin(0x4a3b30), WARMK = [1, 0.62, 0.24];
export function winterThings(T, plan, D, o) {
  const { here, wyOf, X, hAt } = o, box = (a, b, c, d, e, f, k, t) => slabBox(T, a, b, c, d, e, f, k, t);
  for (const l of D.lamps) if (here(l.y)) { const x = X(l.x), z = wyOf(l.y), g = hAt(l.x, z); T.rod([x, g - 0.5, z], [x, g + 8, z], 0.42, 0.3, WOODK, 5); T.rod([x, g + 7.6, z], [x, g + 9.4, z], 0.95, 0.75, WARMK, 6); T.rod([x, g + 9.4, z], [x, g + 10.1, z], 1.3, 0.2, SNOW, 6); }
  /* the village under the cable car: dark timber on stone, a deep roof with snow, a balcony, lit windows */
  const LOG = lin(0x4d2f1c), LOG2 = lin(0x6a4326), STONE = lin(0x6d6a68), RUST = lin(0x8c3f1e), RUST2 = lin(0x5c2a17), DARK = lin(0x241a14);
  const gable = (x, z, y0, y1, a, b, al, k, sn = 1) => { /* a pitched roof, its ridge along x (al 0) or z; a, b: half sizes */ const h = Math.min(a, b) * 0.85, P = (u, v, e) => al ? [x + v, e, z + u] : [x + u, e, z + v], A = al ? b : a, C = al ? a : b, face = (p, q, r, s, n, c) => { for (const e of [p, q, r, p, r, s]) { T.p.push(...e); T.n.push(...n); T.c.push(...c); } }, tone = mul(k, 0.9);
    for (const s of [-1, 1]) { const n = al ? [s * 0.65, 0.76, 0] : [0, 0.76, s * 0.65], lo = [P(-A - 1.6, s * (C + 1.8), y1 - 1), P(A + 1.6, s * (C + 1.8), y1 - 1)], hi = [P(-A - 1.6, 0, y1 + h), P(A + 1.6, 0, y1 + h)], md = [P(-A - 1.6, s * C * 0.86, y1 + h * 0.13), P(A + 1.6, s * C * 0.86, y1 + h * 0.13)]; const o = (s > 0) !== !!al; const f = (p, q, r, t, c) => o ? face(p, q, r, t, n, c) : face(q, p, t, r, n, c); f(lo[0], lo[1], md[1], md[0], tone); f(md[0], md[1], hi[1], hi[0], sn === 2 && s > 0 || sn === 3 && s < 0 ? mul(k, 1.25) : sn ? mix(SNOW, [0.9, 0.93, 0.98], s > 0 ? 1 : 0.2) : k); }
    for (const e of [-1, 1]) { const n = al ? [0, 0, e] : [e, 0, 0], p = P(e * A, -C, y1 - 1), q = P(e * A, C, y1 - 1), r = P(e * A, 0, y1 + h - 0.6); const tri = (e > 0) !== !!al ? [q, p, r] : [p, q, r]; for (const v of tri) { T.p.push(...v); T.n.push(...n); T.c.push(...LOG2); } } };
  for (const c of D.chalets || []) if (here(c.y)) { const x = X(c.x), z = wyOf(c.y), a = c.a ? 6.4 : 8.6, b = c.a ? 8.6 : 6.4, y = c.z, r = h2(c.i, 7, 5); box(x - a, c.lo - 1, z - b, x + a, y + 2.4, z + b, STONE, SNOW); box(x - a - 0.5, y + 2.4, z - b - 0.5, x + a + 0.5, y + 8, z + b + 0.5, r < 0.5 ? LOG : LOG2, LOG); box(x - a, y + 3, z + b + 0.5, x + a, y + 3.8, z + b + 2.4, LOG2, SNOW); for (let k = -1; k <= 1; k++) if (h2(c.i, k + 9, 5) < 0.75) box(x + k * a * 0.58 - 0.9, y + 4.4, z + b + 0.4, x + k * a * 0.58 + 0.9, y + 6.6, z + b + 0.75, WARMK, WARMK); gable(x, z, y, y + 8, a, b, c.a, r < 0.4 ? RUST : LOG2, [1, 2, 3, 2, 3][c.i % 5]); box(x + a * 0.4, y + 8, z - 2, x + a * 0.4 + 2, y + 15, z, STONE, SNOW); }
  /* fishermen's huts on the lake, painted, each by its hole in the ice */
  for (const q of D.huts || []) if (here(q.y)) { const x = X(q.x), z = wyOf(q.y), g = hAt(q.x, z), k = [lin(0xb5382a), lin(0x2f6f8f), lin(0xd08a2c)][q.i % 3]; box(x - 4.4, g, z - 3.6, x + 4.4, g + 5, z + 3.6, k, k); gable(x, z, g, g + 5, 4.4, 3.6, 0, k, q.i % 2 ? 2 : 3); T.rod([x + 11, g - 0.6, z + 3], [x + 11, g + 0.4, z + 3], 2.6, 2.6, [0.02, 0.07, 0.10], 9); T.rod([x + 6, g + 0.4, z + 5], [x + 10.6, g + 3.2, z + 3], 0.3, 0.2, DARK, 4); }
  /* its two stations on the slopes, a tower each, the ropes between them */
  const Q = D.cable; if (Q && here(Q.y)) { const z = wyOf(Q.y); for (const e of [Q.xa, Q.xb]) { const x = X(e), g = hAt(e, z), s = e < 224 ? 1 : -1; box(x - 9, g - 5, z - 8, x + 9, g + 6, z + 8, STONE, SNOW); box(x - 10, g + 6, z - 9, x + 10, g + 7.4, z + 9, RUST, SNOW); box(x + s * 9 - 0.6, g + 1, z - 4, x + s * 9 + 0.6, g + 5, z + 4, WARMK, WARMK); for (const o of [-5, 5]) T.rod([x, g + 6, z + o], [x, Q.top, z + o * 0.4], 1.1, 0.7, RUST, 5); T.rod([x, Q.top, z - 4], [x, Q.top, z + 4], 0.8, 0.8, RUST2, 5); }
    const N = 26, sag = u => Q.top - 5 * 4 * u * (1 - u); for (const o of [-1.7, 1.7]) for (let i = 0; i < N; i++) { const u = i / N, v = (i + 1) / N; T.rod([X(lerp(Q.xa, Q.xb, u)), sag(u), z + o], [X(lerp(Q.xa, Q.xb, v)), sag(v), z + o], 0.32, 0.32, DARK, 4); } }
  /* the sawmill: two long halls, the mine's headframe with its wheels, a trestle for the ore cars, stacks of logs and planks, a heap of spoil (the land's) */
  const Y = D.mill; if (Y && here(Y.y)) { const z = wyOf(Y.y), x = X(Y.x), g = 2.2, s = Y.s, hall = (hx, hz, a, b, h, al) => { box(hx - a, g - 1, hz - b, hx + a, g + h, hz + b, LOG, DARK); gable(hx, hz, g, g + h, a, b, al, RUST, al ? 2 : 3); for (let k = -2; k <= 2; k++) { const u = k * (al ? b : a) * 0.38; if (al) box(hx - s * a - 0.3, g + 3, hz + u - 1.3, hx - s * a + 0.3, g + 6.4, hz + u + 1.3, WARMK, WARMK); else box(hx + u - 1.3, g + 3, hz + b - 0.2, hx + u + 1.3, g + 6.4, hz + b + 0.4, WARMK, WARMK); } };
    hall(x - s * 26, z + 30, 13, 27, 9, 1); hall(x + s * 16, z + 44, 24, 11, 8, 0); T.rod([x - s * 26, g, z - 4], [x - s * 26, g + 27, z - 4], 2.6, 1.9, RUST2, 9); T.rod([x - s * 26, g + 25, z - 4], [x - s * 26, g + 27.4, z - 4], 2.7, 2.7, DARK, 9);
    const hx = x + s * 26, hz = z - 6; for (const a of [-7, 7]) for (const b of [-7, 7]) T.rod([hx + a, g - 1, hz + b], [hx + a * 0.4, g + 26, hz + b * 0.4], 1.1, 0.8, RUST, 5); for (const y of [9, 18]) { const k = 7 * (1 - 0.6 * y / 27); for (const e of [-1, 1]) { T.rod([hx - k, g + y, hz + e * k], [hx + k, g + y, hz + e * k], 0.7, 0.7, RUST2, 4); T.rod([hx + e * k, g + y, hz - k], [hx + e * k, g + y, hz + k], 0.7, 0.7, RUST2, 4); T.rod([hx - k, g + y - 8, hz + e * k * 1.3], [hx + k, g + y, hz + e * k], 0.5, 0.5, RUST2, 4); } } box(hx - 5, g + 25.4, hz - 5, hx + 5, g + 27, hz + 5, RUST, SNOW); for (const e of [-2.2, 2.2]) T.rod([hx + e - 0.5, g + 29, hz], [hx + e + 0.5, g + 29, hz], 3.6, 3.6, DARK, 12); T.rod([hx, g + 29, hz], [hx - s * 24, g + 5, hz + 40], 0.4, 0.4, DARK, 4); box(hx - 9, g - 1, hz - 9, hx + 9, g + 5, hz + 9, LOG2, SNOW);
    for (let i = 0; i < 5; i++) { const zz = hz - 10 - i * 9; for (const e of [-2.6, 2.6]) T.rod([hx + e * 1.4, g - 1, zz], [hx + e, g + 8, zz], 0.6, 0.6, LOG2, 4); } box(hx - 3.4, g + 8, hz - 48, hx + 3.4, g + 9, hz - 8, LOG2, SNOW); for (const e of [-1.6, 1.6]) box(hx + e - 0.3, g + 9, hz - 48, hx + e + 0.3, g + 9.7, hz - 8, RUST2, RUST2); for (const q of [14, 25, 36]) box(hx - 2.4, g + 9.6, hz - q - 4, hx + 2.4, g + 13, hz - q + 4, RUST, DARK);
    for (let i = 0; i < 4; i++) { const lx = x - s * (30 - i * 15), lz = z - 40 + 5 * (i % 2); for (let r = 0; r < 3; r++) for (let k = 0; k < 5 - r; k++) T.rod([lx - 5 + (k + r / 2) * 2.5, g + 1.2 + r * 2.1, lz - 12], [lx - 5 + (k + r / 2) * 2.5, g + 1.2 + r * 2.1, lz + 12], 1.25, 1.25, h2(i * 9 + r, k, 3) < 0.4 ? LOG2 : lin(0x8a6238), 6); } for (let i = 0; i < 6; i++) { const px = x - 8 + (i % 3) * 8, pz = z + 4 + (i / 3 | 0) * 10; box(px - 3, g, pz - 4, px + 3, g + 3 + 2 * h2(i, 2, 8), pz + 4, lin(0xb08650), i % 2 ? SNOW : lin(0xc79a5c)); } }
  const M = D.dam; if (M && here(M.y)) { const n = 22, z = i => { const d = (i / n) * 2 - 1; return wyOf(M.y + 13 * (1 - d * d)); }, xx = i => X(M.x + ((i / n) * 2 - 1) * M.half), top = M.top;
    for (let i = 0; i < n; i++) { const a = xx(i), b = xx(i + 1), za = z(i), zb = z(i + 1), q = (p, u, v, w, nr, k) => { for (const [e, c] of [[p, 0], [u, 1], [v, 1], [p, 0], [v, 1], [w, 0]]) { T.p.push(...e); T.n.push(...nr); T.c.push(...(Array.isArray(k[0]) ? k[c] : k)); } };
      /* its face leans, streaked where water froze; the walk on top with a parapet on either side */
      const k = mul(CONC, 0.86 + 0.2 * h2(i, 1, 6)), ic = h2(i, 2, 6) > 0.62; q([a, 0, za + 11], [b, 0, zb + 11], [b, top, zb + 3], [a, top, za + 3], [0, 0.45, 0.9], ic ? [0.5, 0.66, 0.76] : k); q([a, top, za + 3], [b, top, zb + 3], [b, top, zb - 7], [a, top, za - 7], [0, 1, 0], i % 2 ? SNOW : mul(SNOW, 0.93)); q([b, 6, zb - 7], [a, 6, za - 7], [a, top, za - 7], [b, top, zb - 7], [0, 0, -1], mul(k, 0.8));
      for (const e of [3, -7]) { q([a, top, za + e], [b, top, zb + e], [b, top + 2, zb + e], [a, top + 2, za + e], [0, 0.3, 0.95], mul(k, 1.05)); q([a, top + 2, za + e], [b, top + 2, zb + e], [b, top + 2, zb + e - 1.5], [a, top + 2, za + e - 1.5], [0, 1, 0], [0.8, 0.84, 0.92]); }
      for (const e of [-5.4, 1.4]) T.rod([a, top + 0.7, za + e], [b, top + 0.7, zb + e], 0.45, 0.45, [0.36, 0.38, 0.44], 4); T.rod([(a + b) / 2, top + 0.3, (za + zb) / 2 - 6.6], [(a + b) / 2, top + 0.3, (za + zb) / 2 + 2.6], 0.7, 0.7, WOODK, 4); /* the rails over it */
      if (i % 3 === 1) { const m = (a + b) / 2, zz = (za + zb) / 2; box(m - 1.6, 0, zz + 2, m + 1.6, top + 0.6, zz + 12.6, mul(k, 0.92), SNOW); } }
    for (const d of [-0.5, 0.5]) { const x = X(M.x + d * M.half), zz = wyOf(M.y + 13 * (1 - d * d)); box(x - 6, 2, zz - 9, x + 6, top + 8, zz + 6, CONC, SNOW); box(x - 6.7, top + 7, zz - 9.7, x + 6.7, top + 8.6, zz + 6.7, mul(CONC, 0.8), [0.84, 0.88, 0.95]); for (const w of [-3, 0, 3]) box(x + w - 0.7, top + 3, zz + 5.9, x + w + 0.7, top + 5.6, zz + 6.2, WARMK, WARMK); }
    for (let i = 0; i < 5; i++) { const x = X(M.x - 30 + 15 * i), zz = wyOf(M.y + 12) + 9; T.rod([x, 9.5, zz], [x, 9.5, zz + 3], 2.6, 2.6, IRON, 8); T.lump(x, 1, zz + 9, 5.5, 9, [0.42, 0.58, 0.70], [0.72, 0.84, 0.92], i, x, 2, zz + 6); } } /* (the outlets, frozen in the middle of their fall) */
}
/* what is built, in the snow: the wind's drifts on each white roof, the seams of its sheets under it, grey where it has thawed and run */
export function snowLit(mat, noise) {
  const m = mat.clone(); m.onBeforeCompile = s => { s.uniforms.uN = { value: noise };
    s.vertexShader = 'varying vec3 vWP, vWN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWP = (modelMatrix * vec4(position, 1.)).xyz; vWN = normal;');
    s.fragmentShader = 'varying vec3 vWP, vWN; uniform sampler2D uN;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
 { float pale = smoothstep(.46, .60, min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b))) * smoothstep(.35, .6, vWN.y); if (pale > 0.) { vec3 a = texture2D(uN, vWP.xz / 31.).rgb, b = texture2D(uN, vWP.xz / 11. + .3).rgb; float d = a.g * .6 + b.r * .4;
   vec3 c = diffuseColor.rgb * (.90 + .16 * b.g); c = mix(c, vec3(.47, .57, .78), (smoothstep(.50, .52, d) - smoothstep(.52, .64, d)) * .5); c = mix(c, vec3(.90, .92, .95), (smoothstep(.44, .49, d) - smoothstep(.49, .515, d)) * .55);
   float thaw = smoothstep(.60, .66, a.r * .55 + b.b * .2 + a.b * .25); vec2 f = abs(fract(vWP.xz / vec2(6.5, 9.)) - .5); vec3 sheet = vec3(.27, .29, .34) * (.8 + .4 * b.g) * mix(1., .62, smoothstep(.44, .48, max(f.x, f.y))); c = mix(c, sheet, thaw * .85);
   c *= 1. - .10 * smoothstep(.45, .49, f.x); diffuseColor.rgb = mix(diffuseColor.rgb, c, pale); } }`); };
  m.customProgramCacheKey = () => 'snowLit' + (mat.flatShading ? 1 : 0); return m;
}
/* snow on a building's roofs and ledges: every plate that looks up, whitened, less on a steep one; a chimney's or a burnt ruin's stay dark */
/* snow on what is built: whole on what lies flat; from a pitched roof it has slid here and there, course by course, and shows the tiles (three points in a row are one triangle; the two halves of a course share their box, so they agree) */
export function snowOn(g) { const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color; for (let i = 0; i < P.count; i++) { const u = N.getY(i), l = C.getX(i) + C.getY(i) + C.getZ(i); if (u < 0.35 || l < 0.12) continue; let bare = 1; if (u < 0.95) { const t = i - i % 3, m = q => Math.round(Math.min(q.call(P, t), q.call(P, t + 1), q.call(P, t + 2)) * 2); const a = m(P.getX), b = m(P.getZ); bare = vn(a / 15, b / 15, 8) * 0.8 + h2(a + 7 * m(P.getY), b, 8) * 0.2 < 0.47 ? 0.1 : 1; } const k = clamp((u - 0.35) * 2.4, 0, 1) * (0.8 + 0.16 * h2(Math.round(P.getX(i)), Math.round(P.getZ(i)), 4)) * bare; C.setXYZ(i, ...mix([C.getX(i), C.getY(i), C.getZ(i)], u < 0.95 ? [0.80, 0.84, 0.92] : [0.72, 0.77, 0.87], k)); } return g; }
