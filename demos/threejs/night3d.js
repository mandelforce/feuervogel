/* Feuervogel 3D: level 3's night land drawn (night.js gives its shape): the ground's material, the railway, the river's bridges, pylons and lamps, the works' buildings, the plain beyond the map's edges.
   Moonlight is the scene's own sun (NIGHT_LOOK); lamplight is baked on the ground's net (night.js, glow) and falls on everything that stands there too (nightLit). uOff: the rows between which the grid is dead.
   A colour brighter than 1 in a mesh here means a light of its own: a lit window, a lamp. */
import * as THREE from 'three';
import { h2, vn } from './landform.js';
import { Soft, coastBuilding, slabBox, coastTrees, GROUND_GLSL } from './coast3d.js';
import { siteBuilding } from './sites.js';
import { NLOOP } from './night.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lin = h => new THREE.Color(h).toArray(), mul = (k, f) => [k[0] * f, k[1] * f, k[2] * f], mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const NIGHT_LOOK = { sun: [0xb4ccff, 2.6, -330, 330, -210], sky: [0x7494dc, 0x20263e, 1.2] };
export const uOff = { value: new THREE.Vector4(1, 0, 0, 0) }; /* from row, to row (x > y: nothing is off); z: 1 while the grid flickers */

/* ================= the ground */
export function nightTextures(F) {
  const N = F.w * F.h, a = new Uint16Array(N * 4), b = new Uint8Array(N * 4), c = new Uint8Array(N * 4), l = new Uint8Array(N * 4), e = new Uint8Array(N * 4), H = THREE.DataUtils.toHalfFloat, B = v => v < 0 ? 0 : v > 1 ? 255 : v * 255;
  for (let q = 0; q < N; q++) { const o = q * 4; a[o] = H(F.H[q]); a[o + 1] = H(F.nx[q]); a[o + 2] = H(F.nz[q]); a[o + 3] = H(F.paved[q] ? 1 : 0); for (let k = 0; k < 3; k++) b[o + k] = B(Math.sqrt(F.tone[o + k])); b[o + 3] = B(F.tone[o + 3]); c[o] = B(F.mud[q]); c[o + 1] = B(0.5 + F.ao[q] / 16); c[o + 2] = B(((F.dR[q] > 0 ? F.dR[q] : -F.dIn[q]) + 16) / 48); c[o + 3] = B(F.sand[q]); for (let k = 0; k < 4; k++) l[o + k] = B(Math.sqrt(F.glow[o + k] / 4)); e[o] = B(F.edge[q] / 24); e[o + 1] = F.crop[q]; e[o + 2] = F.lie[q]; }
  return [[a, THREE.HalfFloatType], [b, THREE.UnsignedByteType], [c, THREE.UnsignedByteType], [l, THREE.UnsignedByteType], [e, THREE.UnsignedByteType]].map(([d, t]) => { const x = new THREE.DataTexture(d, F.w, F.h, THREE.RGBAFormat, t); x.magFilter = x.minFilter = THREE.LinearFilter; x.needsUpdate = true; return x; });
}
/* a place of the world on the net, and the lamplight there. rw: the row as it is counted up the map, before the heath comes round again */
const AT = `uniform sampler2D uL; uniform vec4 uMap, uOff; uniform vec2 uEnd; uniform float uT;
vec2 netAt(vec2 xz, out float rw){ float x = xz.x + 224.; x = mod(abs(x), 896.); x = x > 448. ? 896. - x : x; rw = uMap.x - xz.y; float row = rw > uEnd.x ? uEnd.x - uEnd.y + mod(rw - uEnd.x, uEnd.y) : rw; return vec2((x * .5 + .5) / uMap.z, ((row - uMap.y) * .5 + .5) / uMap.w); }
float gridOn(float rw){ if (uOff.x > uOff.y) return 1.; float k = max(smoothstep(uOff.x + 6., uOff.x - 6., rw), smoothstep(uOff.y - 6., uOff.y + 6., rw)); return max(k, uOff.z * smoothstep(150., 0., uOff.y - rw) * step(.5, fract(uT * 9.7 + rw * .013))); }
vec3 lampAt(vec2 uv, float rw){ vec4 l = texture2D(uL, uv); l *= l * 4.; return l.rgb * gridOn(rw) + vec3(1., .40, .10) * l.a * (.86 + .14 * sin(uT * 13. + rw * .3) * sin(uT * 7.3)); }
`;
export function nightMat(noise, uT, uP, far) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0, envMapIntensity: 0.22 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uN: { value: noise }, uT, uOff }, uP);
    s.vertexShader = 'attribute vec4 aR; varying vec4 vR; varying vec2 vXZ;\n' + s.vertexShader.replace('#include <begin_vertex>', far ? '#include <begin_vertex>\n vR = vec4(99.); vXZ = (modelMatrix * vec4(position, 1.)).xz;' : '#include <begin_vertex>\n vR = aR; vXZ = position.xz;');
    s.fragmentShader = `varying vec4 vR; varying vec2 vXZ; uniform sampler2D uN, uA, uB, uC, uE;\n` + AT + GROUND_GLSL + `
vec3 gN, gLamp; float gRough;
vec3 land(){
  float rw; vec2 uv = netAt(vXZ, rw); gLamp = lampAt(uv, rw) * smoothstep(370., 300., abs(vXZ.x)); /* (the map lies mirrored beyond its edges, but its lamps do not) */
  vec3 n1 = texture2D(uN, vXZ / 230.).rgb, n2 = texture2D(uN, vXZ / 61.).rgb, n3 = texture2D(uN, vXZ / 23.).rgb, n4 = texture2D(uN, vXZ / 9.3 + .37).rgb;
  vec4 A = texture2D(uA, uv), B = texture2D(uB, uv + (n3.rg - .5) * vec2(1.6 / uMap.z, 1.6 / uMap.w)), C = texture2D(uC, uv);
  float h = A.x, ao = (C.g - .5) * 16., wat = C.b * 48. - 16.; vec2 g = A.yz; gRough = .96;
  vec3 col = B.rgb * B.rgb; col *= 1.0 + .32 * n1.g + .18 * n2.b;
  /* the fields: each crop in its own pattern, a dark verge between them; tufts of grass with a moonlit and a dark side, stones */
  vec4 E = texelFetch(uE, ivec2(clamp(uv * uMap.zw, vec2(0.), uMap.zw - 1.)), 0); int crop = int(E.g * 255. + .5); float side = texture2D(uE, uv + (n3.rg - .5) * vec2(.8 / uMap.z, .8 / uMap.w)).r * 24. + (n4.r - .5) * .5, s = (E.b > 0. ? vXZ.x : vXZ.y) + n2.r * 2.4, l = E.b > 0. ? vXZ.y : vXZ.x, lush = 1.;
  col = cropped(col, crop, s, l, n1, n2, n3, n4, lush); if (crop != 0 && crop != 4 && crop != 5) col *= 1. - .22 * (1. - smoothstep(.5, .85, abs(side - 6.2)));
  if (crop != 0) { float v = 1. - smoothstep(1.5, 1.9, side); col *= 1. - .4 * (1. - smoothstep(2., 2.9, side)); col = mix(col, mix(vec3(.075, .10, .045), vec3(.16, .19, .09), step(.5, n3.r)), v); lush = max(lush, v); }
  { float open = 1. - smoothstep(.2, .5, A.w); vec3 t = strewn(vXZ, 6.3, .20 + .55 * step(.5, n1.b * .5 + n2.g * .5), 1.); col = mix(col, col * mix(1., .55, t.z), lush * open); col = mix(col, mix(vec3(.05, .07, .035), col * vec3(1.4, 1.46, 1.3), t.y * .8), t.x * lush * .85 * open); t = strewn(vXZ + 17., 11., .10, 8.); col = mix(col, col * .5, t.z * open); col = mix(col, mix(vec3(.08, .08, .085), vec3(.24, .24, .25), t.y), t.x * open * .9); }
  /* paving: slabs with dark joints, oil and wear */
  float pv = smoothstep(.4, .6, A.w); vec2 sl = abs(fract(vXZ / 8.) - .5); col = mix(col, col * (.86 + .22 * n3.g) * mix(1., .78, smoothstep(.455, .485, max(sl.x, sl.y))) * mix(1., .72, smoothstep(.58, .72, n2.g)), pv); gRough = mix(gRough, .72, pv);
  float up = clamp((h - .7) / 1.5, 0., 1.); vec3 sand = mix(vec3(.17, .16, .14), vec3(.42, .385, .31), smoothstep(.12, .62, up + (n2.r - .5) * .3)); sand *= .9 + .16 * n3.g; col = mix(col, sand, smoothstep(.3, .7, C.a)); if (h < 1.1) gRough = mix(gRough, .5, C.a);
  float m = C.r + (n3.r - .5) * .34 + (n4.r - .5) * .16; vec3 earth = mix(vec3(.17, .135, .10), vec3(.10, .08, .065), smoothstep(.35, .75, n2.g * .6 + n3.b * .4)); float k = smoothstep(.30, .56, m); col = mix(col, mix(col, earth, .55), smoothstep(.10, .34, m)); col = mix(col, earth * (.84 + .34 * n4.g), k); gRough = mix(gRough, .5, smoothstep(.62, .95, m) * smoothstep(.5, .62, n3.g) * k);
  /* the road: worn into two lanes, a pale edge */
  float r = abs(vR.x) + (n3.b - .5) * 1.2; col = mix(col, vec3(.175, .172, .165) * (.88 + .24 * n3.g), (1. - smoothstep(5.4, 6.6, r)) * (1. - C.a)); col = mix(col, vec3(.10, .098, .095), (1. - smoothstep(.5, 1.2, abs(abs(vR.x) - 2.9 + (n2.g - .5)))) * .6 * (1. - C.a) * step(r, 7.));
  /* the railway's bed: broken stone, darker under the sleepers */
  float rl = vR.y + (n3.g - .5) * 1.2; vec3 stone = vec3(.215, .205, .20) * (.6 + .8 * n4.g) * mix(.62, 1., smoothstep(2.5, 5.2, vR.y)); col = mix(col, vec3(.10, .095, .09), (1. - smoothstep(7.4, 9., rl)) * .8); col = mix(col, stone, 1. - smoothstep(6.2, 7., rl));
  /* water: the sea, the river, the ponds, with the moon on them */
  float e = wat + (n3.r - .5) * 2.2, in_ = 0.; vec2 fl = vec2(vXZ.x / 44. - uT * .03, vXZ.y / 30.); col = mix(col, vec3(.07, .08, .055), (1. - smoothstep(1., 5., e)) * .7 * (1. - C.a));
  { float bk = (1. - smoothstep(1.2, 2.6, e + (n2.r - .5) * 3.)) * (1. - C.a); col = mix(col, mix(vec3(.30, .28, .24), vec3(.17, .16, .14), step(.5, n3.g)) * (.7 + .6 * step(.5, n4.b)), bk * .85); } /* (gravel along the river) */
  if (e < .6) { in_ = 1. - smoothstep(-.4, .5, e); vec3 w = mix(vec3(.040, .070, .085), vec3(.012, .026, .042), smoothstep(0., -9., e)); float foam = C.a * smoothstep(-7., -.5, e + 3.2 * sin(uT * .9 + n1.g * 9.)) * smoothstep(.45, .7, n4.g); w = mix(w, vec3(.5, .55, .6), foam); if (C.a < .5) { float a = texture2D(uN, vec2((vXZ.x - uT * 3.2) / 120., vXZ.y / 16.)).g, b = texture2D(uN, vec2((vXZ.x - uT * 5.) / 90., vXZ.y / 8.)).r; w = mix(w, vec3(.10, .12, .115), smoothstep(-3.5, -.5, e + (n2.g - .5) * 4.) * .7); w *= .8 + .4 * step(.52, a); w = mix(w, vec3(.34, .42, .52), smoothstep(.68, .70, b * .6 + a * .4) * .55); w = mix(w, vec3(.42, .48, .55), (1. - smoothstep(0., .5, abs(e + .5 + .3 * sin(uT * 1.3 + vXZ.x * .2)))) * .45); } col = mix(col, w, in_); gRough = mix(gRough, .30, in_); }
  col *= 1. + clamp(ao * .17, -.55, .22);
  float bump = .30 + .55 * k; gN = normalize(vec3(-g.x * 1.35 + (n4.r - .5) * bump, 1., -g.y * 1.35 + (n4.g - .5) * bump));
  if (in_ > 0.) { vec2 q = vec2(texture2D(uN, vXZ / vec2(37., 19.) + uT * vec2(.021, .034)).g + texture2D(uN, vXZ / vec2(15., 8.) - uT * vec2(.05, .03)).b - 1., texture2D(uN, vXZ / vec2(31., 17.) - uT * vec2(.017, .029)).g + texture2D(uN, vXZ / vec2(12., 7.) + uT * vec2(.03, .06)).b - 1.); gN = normalize(mix(gN, normalize(vec3(q.x * .55 + .12, 1., q.y * .75 + .1)), in_)); }
  ${far ? `/* the country beyond the map, as it is seen from high up: big fields, woods, a road with a village on it here and there */
  { float t = abs(abs(abs(vXZ.x) - 19.) - 3.); col = mix(col, vec3(.55, .6, .7), 1. - smoothstep(.35, .8, t)); } /* (its rails, where none are built) */
  { float o = smoothstep(404., 440., abs(vXZ.x) + 10. * n1.r); if (o > 0.) { vec2 p = vXZ + (n1.rg - .5) * 60., c = floor(p / vec2(118., 92.)); float i = fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5), j = fract(i * 57.3); vec2 f = abs(fract(p / vec2(118., 92.)) - .5); vec3 w = mix(vec3(.11, .15, .075), vec3(.30, .26, .15), step(.62, i)) * (.75 + .5 * j); w *= 1. + .1 * sin((j < .5 ? vXZ.x : vXZ.y) * 1.1); w = mix(w, vec3(.045, .065, .04), smoothstep(.47, .49, max(f.x, f.y))); float wd = smoothstep(.54, .6, texture2D(uN, vXZ / 1450. + .21).r); w = mix(w, vec3(.045, .065, .04) * (.6 + .8 * n3.g), wd);
    float rd = abs(mod(vXZ.y + 90. * (texture2D(uN, vXZ / 1900.).g - .5) * 6., 760.) - 380.); w = mix(w, vec3(.17), 1. - smoothstep(5., 7., rd)); col = mix(col, w, o); gN = mix(gN, vec3(0., 1., 0.), o); gRough = mix(gRough, .96, o); vec2 lc = floor(vXZ / 24.), lp = fract(vXZ / 24.) - .5; float li = fract(sin(dot(lc, vec2(269.5, 183.3))) * 43758.5); vec3 far = vec3(1., .62, .28) * step(.90, li) * smoothstep(90., 20., rd) * smoothstep(.48, .62, texture2D(uN, vXZ / 900.).b) * exp(-dot(lp, lp) * 40.) * 5.; gLamp = mix(gLamp, far * gridOn(rw), o); } }` : ''}
  return col;
}
` + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb = land();').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = (diffuseColor.rgb + .012) * gLamp * 2.1;')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize((viewMatrix * vec4(gN, 0.)).xyz); vec3 nonPerturbedNormal = normal;');
  };
  m.customProgramCacheKey = () => far ? 'nightFar' : 'night'; return m;
}
/* the same lamplight on what stands there: a copy of a material of the page (vertex colours) that takes it from the net under it; higher up it fades. More than 1 in a colour shines by itself, and goes out with the grid */
export function nightLit(mat, uT, uP) {
  const m = mat.clone(); m.onBeforeCompile = s => { Object.assign(s.uniforms, { uT, uOff }, uP);
    s.vertexShader = 'varying vec3 vWP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWP = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = 'varying vec3 vWP;\n' + AT + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n vec3 own = max(vColor.rgb - 1., 0.); diffuseColor.rgb = min(diffuseColor.rgb, vec3(1.)); if (own.r > 0.) diffuseColor.rgb *= .2;')
      .replace('#include <emissivemap_fragment>', '{ float rw; vec2 uv = netAt(vWP.xz, rw); totalEmissiveRadiance += (diffuseColor.rgb + .01) * lampAt(uv, rw) * 1.5 * smoothstep(26., 4., vWP.y) + own * gridOn(rw); }'); };
  m.customProgramCacheKey = () => 'nightLit' + (mat.flatShading ? 1 : 0); return m;
}

/* ================= the buildings: the works of sites.js, the houses of coast3d.js; a lit one has its windows lit */
const PANES = [0x2b3034, 0x3d5a66, 0x56707a, 0x4a6670].map(lin).map(k => { const l = Math.hypot(...k); return k.map(v => v / l); }), WARMW = [3.4, 2.1, 1.05], COOLW = [2.0, 2.5, 2.7], CONC = lin(0x8f8b81), CONC2 = lin(0x6b675f), STEEL = lin(0x4b525c), RUST = lin(0x6b4a36), DARK = lin(0x14151a), WOOD = lin(0x4a3c30);
export function nightBuilding(T, o) {
  const it = o.it, l = it.label || '', n0 = T.c.length, dmg = o.fell ? 4 : it.dmg | 0, { x, z, y } = o, w = o.w, d = o.d; let H = o.H;
  if (it.part === 'cooling') { const r = Math.min(w, d) / 2, K = CONC; if (dmg > 3) { siteBuilding(T, { ...o, it: { ...it, part: 'dome' } }); return; } H = 21; const R = []; for (let i = 0; i <= 9; i++) { const u = i / 9, q = r * (1 - 0.40 * Math.sin(Math.PI * 0.62 * u) + 0.03 * u); R.push([y - 1 + (H + 1) * u, q, mul(K, i % 2 ? 0.92 : 1)]); } R.push([y + H + 0.1, r * 0.55, mul(K, 1.2)], [y + H - 3.5, r * 0.5, DARK]); T.turn(x, z, R, 20, 0, 0); return; }
  if (it.part === 'radar') { T.box(x - 3.5, y - 1, z - 3, x + 3.5, y + 4, z + 3, CONC2, CONC); if (dmg < 3) { T.turn(x, z, [[y + 4, 0.9, STEEL], [y + 7, 0.7, STEEL]], 6, 0, 0); T.box(x - 6, y + 7, z - 0.5, x + 6, y + 12, z + 0.5, STEEL, mul(STEEL, 1.5)); for (let i = -5; i <= 5; i += 2) T.box(x + i - 0.2, y + 7, z + 0.5, x + i + 0.2, y + 12, z + 0.9, mul(STEEL, 1.5)); } return; }
  if (it.part === 'atwall') { T.box(x - w / 2, y - 1, z - d / 2, x + w / 2, y + 3.4, z + d / 2, CONC2, CONC); return; }
  if (/house|terrace|farm|church/.test(it.t) || /casemate|pillbox|tobruk/.test(it.part || '')) coastBuilding(T, o); else siteBuilding(T, o);
  const home = /house|terrace|farm/.test(it.t), lit = dmg < 1 && (home ? h2(it.seed | 0, 5, 91 + (o.seed | 0)) < 0.45 : !/casemate|pillbox|tobruk/.test(it.part || '')), C = T.c, cool = /Turbine|Warehouse|Signal/.test(l) || !home && h2(it.seed | 0, 8, 3) < 0.35;
  if (lit) for (let i = n0; i < C.length; i += 9) { const q = Math.hypot(C[i], C[i + 1], C[i + 2]); if (q < 0.015 || !PANES.some(p => Math.abs(C[i] / q - p[0]) + Math.abs(C[i + 1] / q - p[1]) + Math.abs(C[i + 2] / q - p[2]) < 0.02)) continue; const s = 0.35 + 0.75 * h2(i, it.seed | 0, 12), k = cool ? COOLW : WARMW; for (let j = 0; j < 9; j++) C[i + j] = 1 + k[j % 3] * s; }
}

/* ================= a chunk's own things. o: { here(y), wyOf(y), X, hAt(x, wy), at(M, x, y), field, row0 }; T: canyon.js's plates */
export function nightProps(T, plan, D, o) {
  const { here, wyOf, X, hAt } = o, box = (a, b, c, d, e, f, k, t) => T.box(Math.min(a, d), b, Math.min(c, f), Math.max(a, d), e, Math.max(c, f), k, t), SL = [0.10, 0.075, 0.055], IR = [0.15, 0.15, 0.17], HEAD = [0.62, 0.66, 0.74], pp = (a, b, r, k) => bar(T, a, b, r, k);
  /* the tracks: sleepers, two rails; each piece runs to its track's place four rows on */
  for (const row0 of [0]) { const lo = o.row0 - 64, rows = trackRows(D, lo - 4, o.row0 + 4); for (let i = 0; i + 1 < rows.length; i++) { const [y, xs] = rows[i], [yb, xb] = rows[i + 1]; if (!(y > lo - 1 && y <= o.row0)) continue; const wa = wyOf(y), wb = wyOf(yb); for (const x of xs) { let n = null; for (const q of xb) if (Math.abs(q - x) < 4 && (n === null || Math.abs(q - x) < Math.abs(n - x))) n = q; const wet = o.at(o.field.dR, x, y) <= 0, h = wet ? 4.2 : hAt(x, wa) + 0.25, xb2 = n === null ? x : n, h2_ = o.at(o.field.dR, xb2, yb) <= 0 ? 4.2 : hAt(xb2, wb) + 0.25;
      { const L = X(x) - 4.7, R = X(x) + 4.7, t = h + 0.35; T.quad([L, t, wa + 0.75], [R, t, wa + 0.75], [R, t, wa - 0.75], [L, t, wa - 0.75], [0.17, 0.135, 0.105]); T.quad([L, h - 0.4, wa + 0.75], [R, h - 0.4, wa + 0.75], [R, t, wa + 0.75], [L, t, wa + 0.75], SL); } if (n === null) continue; for (const s of [-3, 3]) { const A = X(x) + s, B = X(n) + s; for (const [r, t, k] of [[0.62, 0.62, IR], [0.34, 1.0, HEAD]]) { T.quad([A - r, h + t, wa], [A + r, h + t, wa], [B + r, h2_ + t, wb], [B - r, h2_ + t, wb], k); } } } } }
  /* the river's bridges: a steel truss for the railway, stone for the road */
  if (D.river) { const b = D.bridge; if (here((b.y0 + b.y1) / 2)) { const x = X(b.x), za = wyOf(b.y1), zb = wyOf(b.y0); box(x - 7.4, 0, za, x + 7.4, 2.8, zb, CONC2, [0.17, 0.17, 0.165]); for (const s of [-1, 1]) for (let z = za; z < zb - 1; z += 4) box(x + s * 6.8 - 0.7, 2.7, z + 0.15, x + s * 6.8 + 0.7, 4.4, Math.min(zb, z + 3.85), CONC, mul(CONC, 1.1)); }
    for (const [y, xs] of D.rails) if (here(y) && Math.abs(y - (D.river.mid ??= riverMid(D, o))) < 2.1) for (const x of xs) { const za = wyOf(y + 32), zb = wyOf(y - 32), cx = X(x), top = 15; box(cx - 7, 2.4, za, cx + 7, 3.6, zb, STEEL, mul(STEEL, 0.7)); for (const s of [-1, 1]) { const u = cx + s * 7.2, m = 8; pp([u, 3.4, za], [u, 3.4, zb], 0.75, STEEL); pp([u, top, za + 8], [u, top, zb - 8], 0.75, mul(STEEL, 1.5)); pp([u, 3.4, za], [u, top, za + 8], 0.7, STEEL); pp([u, 3.4, zb], [u, top, zb - 8], 0.7, STEEL); for (let i = 1; i < m; i++) { const z = za + 8 * i; pp([u, 3.4, z], [u, top, z], 0.4, STEEL); if (i < m - 1) pp([u, i % 2 ? top : 3.4, z], [u, i % 2 ? 3.4 : top, z + 8], 0.36, STEEL); } } for (let i = 1; i < 8; i++) { const z = za + 8 * i; pp([cx - 7.2, top, z], [cx + 7.2, top, z], 0.45, mul(STEEL, 1.4)); if (i < 7) pp([cx - 7.2, top, z], [cx + 7.2, top, z + 8], 0.26, STEEL); } for (const z of [za + 14, (za + zb) / 2, zb - 14]) box(cx - 8.5, -1, z - 2.4, cx + 8.5, 2.6, z + 2.4, CONC2, CONC); } }
  /* pylons, their wires from one to the next */
  for (let i = 0; i < D.pylons.length; i++) { const q = D.pylons[i]; if (!here(q.y)) continue; const x = X(q.x), z = wyOf(q.y), g = hAt(q.x, z), top = g + 25; q.h = top; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pp([x + a * 2.8, g - 1, z + b * 2.8], [x + a * 0.5, top, z + b * 0.5], 0.32, STEEL); for (let k = 0; k < 4; k++) { const u = 1 - k * 0.2, v = 1 - (k + 1) * 0.2; pp([x + a * 2.8 * u, g + 25 * k * 0.22, z + b * 2.8 * u], [x - b * 2.8 * v, g + 25 * (k + 1) * 0.22, z + a * 2.8 * v], 0.18, STEEL); } } for (const [h, l] of [[top - 1, 6], [top - 6, 8]]) { pp([x - l, h, z], [x + l, h, z], 0.35, mul(STEEL, 1.3)); }
    const b = D.pylons[i + 1]; if (b && Math.hypot(b.x - q.x, b.y - q.y) < 330) { const X2 = X(b.x), Z2 = wyOf(b.y), G2 = FL + 25; for (const [h, l] of [[-1, 5.8], [-6, 7.8]]) for (const s of [-1, 1]) { let last = null; for (let k = 0; k <= 10; k++) { const u = k / 10, p = [x + s * l + (X2 - x) * u, top + h + (G2 - top) * u - 9 * u * (1 - u), z + (Z2 - z) * u]; if (last) T.tri([last[0] - 0.16, last[1], last[2]], [p[0] + 0.16, p[1], p[2]], [p[0] - 0.16, p[1], p[2]], [0.3, 0.33, 0.4]), T.tri([last[0] - 0.16, last[1], last[2]], [last[0] + 0.16, last[1], last[2]], [p[0] + 0.16, p[1], p[2]], [0.3, 0.33, 0.4]); last = p; } } } }
  /* lamp posts and the yard's tall masts */
  for (const l of D.lamps) if (l.h && here(l.y)) { const x = X(l.x), z = wyOf(l.y), g = hAt(l.x, z); if (l.k === 'low') { box(x - 0.5, g - 0.5, z - 0.5, x + 0.5, g + l.h, z + 0.5, STEEL); continue; } pp([x, g - 1, z], [x, g + l.h, z], l.h > 15 ? 0.5 : 0.3, STEEL); if (l.h > 15) box(x - 3, g + l.h, z - 0.6, x + 3, g + l.h + 1, z + 0.6, STEEL, mul(STEEL, 1.4)); }
}
const FL = 2.2, riverMid = (D, o) => { let m = null; for (const [y, xs] of D.rails) for (const x of xs) if (y > 60 && o.at(o.field.dR, x, y) <= 0) m = m ? [Math.min(m[0], y), Math.max(m[1], y)] : [y, y]; return m ? Math.round((m[0] + m[1]) / 8) * 4 : -1; };
/* the tracks' places on the rows lo .. hi (the heath's go on for ever) */
const trackRows = (D, lo, hi) => { const out = []; for (let y = Math.ceil(lo / 4) * 4; y <= hi; y += 4) { if (y < 0) continue; out.push([y, y < D.L ? D.rails[y / 4][1] : [205, 243]]); } return out; };
function bar(T, a, b, r, k) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, up = Math.abs(d[1]) / l > 0.9 ? [1, 0, 0] : [0, 1, 0]; let s = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]]; const sl = Math.hypot(...s) || 1; s = s.map(v => v / sl * r); const t = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]].map(v => v / l), P = (p, i) => { const c = [[1, 1], [-1, 1], [-1, -1], [1, -1]][i & 3]; return p.map((v, q) => v + s[q] * c[0] + t[q] * c[1]); }; for (let i = 0; i < 4; i++) T.quad(P(a, i), P(a, i + 1), P(b, i + 1), P(b, i), mul(k, [1.3, 0.9, 0.7, 1][i])); }

/* what grows: coast3d.js's trees and hedges; on the heath its own thickets, the same after every round */
export function* nightTrees(plan, D, o) {
  const R = yield* coastTrees(plan, D, o), lo = o.row0 - 64; if (o.row0 > D.L) { const f = y => y > D.y1 ? D.y1 - NLOOP + (y - D.y1) % NLOOP : y, a = f(lo), shift = lo - a, wild = D.wild.filter(q => q.y >= a && q.y < a + 64 || q.y + NLOOP >= a && q.y + NLOOP < a + 64 && a + 64 > D.y1); for (const q of wild) { const y = q.y + shift + (q.y < a ? NLOOP : 0); if (!o.here(y)) continue; R.tree(h2(q.x | 0, q.y | 0, 7) < 0.6 ? 'pine' : 'beech', q.x, y, q.r); } } return R;
}

/* ================= the lamps themselves: a small bright disc facing up with a soft halo, a chunk's in one mesh */
export const haloMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uOff, uT: { value: 0 }, uRow: { value: 0 } },
  vertexShader: 'attribute vec4 aC; attribute vec2 aU; uniform float uRow; varying vec4 vC; varying vec2 vU; varying float vRow; void main(){ vC = aC; vU = aU; vRow = uRow - position.z; vec4 p = viewMatrix * vec4(position, 1.); p.xy += aU * aC.w; gl_Position = projectionMatrix * p; }',
  fragmentShader: `uniform vec4 uOff; uniform float uT; varying vec4 vC; varying vec2 vU; varying float vRow; void main(){ float d = length(vU), on = uOff.x > uOff.y || vRow < uOff.x || vRow > uOff.y ? 1. : 0.; if (d > 1. || on < .5) discard; float a = pow(1. - d, 2.6) * .5 + smoothstep(.17, .08, d) * 1.6; gl_FragColor = vec4(vC.rgb * a, 1.); }` });
export function haloFrame(t, planY0) { haloMat.uniforms.uT.value = t; haloMat.uniforms.uRow.value = planY0; }
export function nightHalos(D, plan, o) {
  const p = [], c = [], u = [], put = (x, y, z, k, r) => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { p.push(x, y, z); c.push(...k, r); u.push(a, b); } };
  for (const l of D.lamps) if (l.h && o.here(l.y)) { const z = o.wyOf(l.y); put(o.X(l.x), o.hAt(l.x, z) + l.h + 0.8, z, mul(l.c, l.k === 'low' ? 1.3 : 1.5), l.k === 'low' ? 5 : l.h > 15 ? 13 : 9); }
  for (const s of plan.stacks || []) if (o.here(s.y)) { const z = o.wyOf(s.y); put(o.X(s.x) + 0.1, o.hAt(s.x, z) + 27.5, z, [1.8, 0.14, 0.08], 6); }
  for (const q of D.pylons) if (o.here(q.y)) { const z = o.wyOf(q.y); put(o.X(q.x), o.hAt(q.x, z) + 26, z, [1.2, 0.1, 0.06], 4); }
  if (plan.yard) for (const s of plan.yard.signals || []) if (o.here(s.y)) { const z = o.wyOf(s.y); put(o.X(s.x) + 5, o.hAt(s.x, z) + 7, z, s.red ? [1.6, 0.12, 0.08] : [0.1, 1.4, 0.5], 4.5); }
  if (!p.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(c, 4)); g.setAttribute('aU', new THREE.Float32BufferAttribute(u, 2)); const m = new THREE.Mesh(g, haloMat); m.renderOrder = 3; m.frustumCulled = false; return m;
}
