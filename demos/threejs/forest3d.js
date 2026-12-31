/* Feuervogel 3D: level 4's wooded mountains drawn (forest.js gives their shape): the ground's material (needles, bleached grass, grey granite, water that shows its current), the wood (spruce, golden larch, bare
   birch), boulders, and the great dam with its gates. Late autumn, a low sun from the side: long shadows, the colour is in the larches. */
import * as THREE from 'three';
import { h2 } from './landform.js';
import { Soft, slabBox, GROUND_GLSL } from './coast3d.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lin = h => new THREE.Color(h).toArray(), mul = (k, f) => [k[0] * f, k[1] * f, k[2] * f], mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const FOREST_LOOK = { sun: [0xffd9a8, 3.1, -330, 250, 40], sky: [0xb4c6dc, 0x6a5a48, 0.95] };

/* ================= the ground. The textures are coast3d.js's: A height, slope, track; B colour, sea; C mud, hollows, water, char */
export function forestMat(noise, uT, uP) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0, envMapIntensity: 0.3 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uN: { value: noise }, uT }, uP);
    s.vertexShader = 'attribute vec4 aR; varying vec4 vR; varying vec2 vXZ;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vR = aR; vXZ = position.xz;');
    s.fragmentShader = `varying vec4 vR; varying vec2 vXZ; uniform sampler2D uN, uA, uB, uC; uniform float uT; uniform vec4 uMap;
vec3 gN; float gRough; vec3 gGlow; ${GROUND_GLSL}
vec3 land(){
  float x = vXZ.x + 224.; x = x < 0. ? -x : x > 448. ? 896. - x : x; float row = uMap.x - vXZ.y; vec2 uv = vec2((x * .5 + .5) / uMap.z, ((row - uMap.y) * .5 + .5) / uMap.w);
  vec3 n1 = texture2D(uN, vXZ / 230.).rgb, n2 = texture2D(uN, vXZ / 61.).rgb, n3 = texture2D(uN, vXZ / 23.).rgb, n4 = texture2D(uN, vXZ / 9.3 + .37).rgb;
  vec4 A = texture2D(uA, uv), B = texture2D(uB, uv + (n3.rg - .5) * vec2(3. / uMap.z, 3. / uMap.w)), C = texture2D(uC, uv);
  float h = A.x, slope = length(A.yz), ao = (C.g - .5) * 16., wat = C.b * 48. - 16.; vec2 g = A.yz; gRough = .96; gGlow = vec3(0.);
  /* grass and needles; rust-red heather and bracken in drifts */
  vec3 col = B.rgb * B.rgb; col *= .78 + .30 * n1.g + .20 * n2.b; col = mix(col, vec3(.20, .078, .040), smoothstep(.56, .74, n1.b * .55 + n2.r * .45) * .55); col *= .86 + .28 * n4.g;
  float mud = C.r + (n3.r - .5) * .4 + (n4.r - .5) * .2; { /* tufts of bleached grass, fern gone brown, fallen leaves of the larches, stones with moss */
    float open = step(1.4, h) * (1. - smoothstep(.45, .8, slope)); vec3 t = strewn(vXZ, 6.1, .30 + .5 * step(.5, n1.b * .5 + n2.g * .5), 1.); col = mix(col, col * .55, t.z * open); col = mix(col, mix(col * .5, col * vec3(1.55, 1.48, 1.15), t.y), t.x * open * .85); t = strewn(vXZ + 23., 9.7, .34 * step(.50, n1.r * .5 + n2.b * .5), 2.); col = mix(col, col * .5, t.z * open); col = mix(col, mix(vec3(.13, .055, .022), vec3(.36, .16, .055), t.y), t.x * open);
    t = strewn(vXZ + 51., 2.7, .42, 3.); col = mix(col, vec3(.52, .33, .07), t.x * open * smoothstep(.46, .54, n2.r * .6 + n1.g * .4) * .8); t = strewn(vXZ + 77., 13., .13, 4.); col = mix(col, col * .45, t.z * open); col = mix(col, mix(vec3(.10, .115, .06), vec3(.40, .39, .37), t.y), t.x * open); }
  float mk = smoothstep(.38, .46, mud); col = mix(col, vec3(.150, .105, .066) * (.8 + .4 * n4.g), smoothstep(.22, .36, mud) * .6); col = mix(col, mix(vec3(.205, .145, .088), vec3(.120, .082, .050), smoothstep(.42, .58, n2.g * .7 + n3.b * .3)) * (.82 + .36 * n4.g), mk);
  { vec3 t = strewn(vXZ + 9., 6.7, .30, 6.); col = mix(col, col * .6, t.z * mk); col = mix(col, mix(vec3(.09, .07, .05), vec3(.33, .27, .20), t.y), t.x * mk); float pud = mk * smoothstep(.70, .715, n2.r * .6 + n3.r * .4); col = mix(col, vec3(.075, .070, .062), pud); gRough = mix(gRough, .6, pud); }
  /* the road: grey gravel, two ruts with puddles */
  float r = abs(vR.x) + (n3.b - .5) * 2.; float on = 1. - smoothstep(4.8, 6.4, r); col = mix(col, vec3(.205, .175, .135) * (.85 + .3 * n4.g), on); col = mix(col, vec3(.085, .07, .055), (1. - smoothstep(.5, 1.3, abs(abs(vR.x) - 2.7 + (n2.g - .5)))) * .7 * on);
  /* granite where it is steep: big blocks with dark joints, pale faces, moss on the ledges, rust streaks where water runs */
  float st = slope + (n3.g - .5) * .34 + (n2.b - .5) * .15, ck = smoothstep(.42, .72, st); vec2 jp = vec2(vXZ.x * .115 + n2.r * .9, h * .19 + vXZ.y * .05 + n2.g * .7), jf = abs(fract(jp + vec2(0., .5 * floor(jp.y))) - .5);
  vec3 rock = mix(vec3(.175, .175, .185), vec3(.40, .385, .37), smoothstep(.25, .8, n2.b * .6 + n3.g * .4)); rock *= .84 + .28 * fract(sin(dot(floor(jp), vec2(12.98, 78.2))) * 437.5); rock = mix(rock, vec3(.05, .05, .058), (1. - smoothstep(.02, .085, .5 - max(jf.x, jf.y))) * .72);
  rock = mix(rock, vec3(.10, .115, .045), smoothstep(.5, .68, n1.r * .4 + n3.b * .6) * (1. - smoothstep(.9, 1.5, slope)) * .85); rock = mix(rock, vec3(.24, .135, .07), smoothstep(.62, .8, texture2D(uN, vec2(vXZ.x / 27., h / 80.)).g) * .5); col = mix(col, rock, ck);
  col = mix(col, vec3(.25, .245, .24) * (.7 + .5 * n4.g), smoothstep(.27, .44, st) * (1. - ck) * step(.45, n4.r) * .7);
  /* burnt ground, embers still in it */
  float ch = clamp(C.a * 1.25 + (n3.r - .5) * .5 * step(.03, C.a), 0., 1.); col = mix(col, vec3(.022, .019, .018) * (.7 + .8 * n4.g), ch); gGlow = vec3(1.6, .32, .04) * smoothstep(.70, .84, n4.b * .6 + n3.b * .4 + .06 * sin(uT * 3. + n2.r * 20.)) * smoothstep(.45, .9, ch);
  /* the sea at the cliffs' foot */
  float sea = smoothstep(.35, .65, B.a); if (h < .25 && sea > .02) { vec3 w = mix(vec3(.035, .115, .135), vec3(.014, .052, .088), smoothstep(-.3, -5., h)); w *= .8 + .45 * texture2D(uN, vec2(vXZ.x / 70. + uT * .012, vXZ.y / 38. + uT * .02)).g; float f = smoothstep(.52, .7, texture2D(uN, vXZ / 33. + vec2(uT * .02, -uT * .03)).g + .45 * smoothstep(-2.6, -.2, h) - .12); w = mix(w, vec3(.62, .68, .68), f * smoothstep(-3.6, -.6, h)); col = mix(col, w, sea); gRough = mix(gRough, .3, sea); g *= 1. - sea; }
  /* the river, its current drawn down the map; white where it falls; the lake above the dam, dark and still */
  float e = wat + (n3.r - .5) * 2.4; col = mix(col, vec3(.17, .165, .155) * (.6 + .6 * n4.g), (1. - smoothstep(.6, 5., e)) * (1. - ck * .5) * step(.5, h) * .8);
  if (e < .5) { float in_ = 1. - smoothstep(-.6, .4, e), lake = smoothstep(9., 12., h) * (1. - smoothstep(.12, .3, slope)) * step(500., row); vec2 fl = vec2(vXZ.x / 15., vXZ.y / 60. - uT * .22); float a = texture2D(uN, fl).g, b = texture2D(uN, fl * vec2(2.1, 2.6) - vec2(0., uT * .2)).b;
    vec3 w = mix(vec3(.040, .115, .118), vec3(.014, .058, .072), smoothstep(0., -9., e)); w *= .75 + .55 * a; /* a gravel bed shows through at the sides; long threads of current; the sky on the bends */
    vec3 bed = mix(vec3(.24, .215, .165), vec3(.13, .125, .10), step(.5, n3.g)) * (.75 + .5 * step(.5, n4.b)); w = mix(w, mix(bed, vec3(.050, .115, .100), .55), smoothstep(-5., -1., e + (n2.g - .5) * 7.)); { float q = texture2D(uN, vec2(vXZ.x / 11. + n2.r * .5, vXZ.y / 120. - uT * .11)).g, q2 = texture2D(uN, vec2(vXZ.x / 7., vXZ.y / 70. - uT * .17)).r; w *= .82 + .34 * step(.52, q); w = mix(w, vec3(.36, .44, .44), smoothstep(.66, .69, q * .5 + q2 * .5) * .6); w = mix(w, vec3(.62, .68, .66), (1. - smoothstep(0., .6, abs(e + .6 + .35 * sin(uT * 1.4 + vXZ.y * .2)))) * .6); }
    float fall = smoothstep(.10, .34, slope) * (1. - lake), foam = smoothstep(.60, .74, b * .55 + a * .45 + .1 * smoothstep(-4., 0., e)); w = mix(w, vec3(.62, .70, .70), clamp(foam * .75 + fall * (.45 + .75 * b), 0., 1.) * (1. - lake));
    vec3 still = mix(vec3(.022, .060, .075), vec3(.05, .10, .115), texture2D(uN, vec2(vXZ.x / 90. + uT * .004, vXZ.y / 26. + uT * .01)).g); still = mix(still, vec3(.42, .40, .36), smoothstep(.74, .86, texture2D(uN, vec2(vXZ.x / 41. - uT * .006, vXZ.y / 9.)).b) * .35); w = mix(w, still, lake); col = mix(col, w, in_); gRough = mix(gRough, mix(.34, .12, lake), in_); g *= 1. - in_ * (1. - fall); }
  /* the chasm beside the castle: mist lies in it */
  float deep = smoothstep(-6., -50., h) * (1. - sea) * step(300., row); float mist = texture2D(uN, vXZ / 150. + vec2(uT * .006, uT * .003)).r * .6 + texture2D(uN, vXZ / 57. - vec2(uT * .01, 0.)).g * .4; col = mix(col, mix(vec3(.030, .045, .055), vec3(.23, .28, .33), smoothstep(.42, .78, mist)), deep * .94);
  col *= 1. + clamp(ao * .17, -.55, .22);
  gN = normalize(vec3(-g.x * 1.3 + (n4.r - .5) * (.35 + ck * .8), 1., -g.y * 1.3 + (n4.g - .5) * (.35 + ck * .8))); if (deep > .3) gN = normalize(mix(gN, vec3(0., 1., 0.), deep));
  return col;
}
` + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb = land();').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gGlow;')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize((viewMatrix * vec4(gN, 0.)).xyz); vec3 nonPerturbedNormal = normal;');
  };
  m.customProgramCacheKey = () => 'forest'; return m;
}

/* ================= the trees, each about 1 high: spruce (tiers of drooping boughs), larch (golden, slimmer), birch (bare, white), stump */
let KIT = null; const BARK = [0.09, 0.065, 0.045];
function kit() {
  if (KIT) return KIT; const make = f => { const t = new Soft(); f(t); return t; }, rn = (s, i) => h2(s, i, 15), three = f => [1, 2, 3].map(s => make(f(s)));
  /* a tier: an uneven skirt from a rim up to the stem; its points hang; dark below, light on the tips */
  const tier = (t, y, h, r, n, s, a, b) => { const P = i => { const q = (i % n) / n * TAU + s, k = r * (i % 2 ? 0.74 : 1.06) * (0.92 + 0.16 * rn(s * 7 + (i % n), 3)); return [Math.cos(q) * k, y - (i % 2 ? 0 : 0.045), Math.sin(q) * k]; }, top = [0, y + h, 0], N = p => { const l = Math.hypot(p[0], p[2]) || 1; return [p[0] / l * 0.75, 0.66, p[2] / l * 0.75]; };
    for (let i = 0; i < n; i++) { const p = P(i), q = P(i + 1); for (const [v, c, m] of [[p, i % 2 ? a : b, N(p)], [top, mix(a, b, 0.35), N([(p[0] + q[0]) / 2, 0, (p[2] + q[2]) / 2])], [q, i % 2 ? b : a, N(q)]]) { t.p.push(...v); t.n.push(...m); t.c.push(...c); } } };
  const spruce = (a, b, w, n) => s => t => { t.parts.push({ h0: 0.1, h1: 1.02, w }); for (let i = 0; i < n; i++) { const u = i / n; tier(t, 0.1 + 0.74 * u, 0.36 - 0.06 * u, w * (1 - 0.72 * u), 8, s + i * 1.3, mul(a, 0.8 + 0.5 * u), mul(b, 0.85 + 0.4 * u)); } };
  return KIT = { spruce: three(spruce([0.014, 0.030, 0.020], [0.052, 0.085, 0.043], 0.33, 4)), larch: three(spruce([0.17, 0.085, 0.018], [0.56, 0.33, 0.065], 0.27, 4)),
    birch: three(s => t => { t.rod([0, -0.05, 0], [0.04, 0.55, 0], 0.03, 0.02, [0.5, 0.48, 0.44], 4); t.rod([0.04, 0.55, 0], [0.02, 0.95, 0.03], 0.02, 0.006, [0.3, 0.27, 0.24], 3); for (let i = 0; i < 5; i++) { const a = i * 1.3 + s, y = 0.4 + 0.1 * i; t.rod([0.03, y, 0], [0.03 + Math.cos(a) * 0.22, y + 0.17, Math.sin(a) * 0.22], 0.013, 0.004, [0.3, 0.27, 0.24], 3); } t.lump(0.03, 0.62, 0, 0.17, 0.26, [0.20, 0.10, 0.025], [0.42, 0.25, 0.06], s, 0, 0.5, 0, 0); }),
    stump: three(s => t => { t.rod([0, -0.1, 0], [0.01, 0.34 + 0.4 * rn(s, 1), 0], 0.05, 0.03, [0.03, 0.027, 0.025], 5); }), rock: three(s => t => { t.lump(0, 0, 0, 0.5, 0.42, [0.11, 0.11, 0.12], [0.36, 0.35, 0.34], s, 0, 0, 0, 0); t.lump(0.3, -0.05, 0.12, 0.3, 0.26, [0.10, 0.10, 0.11], [0.30, 0.295, 0.285], s + 2, 0, 0, 0, 0); }) };
}

/* all that grows on a chunk, as coast3d.js's coastTrees gives it: { T, list } */
export function* forestTrees(plan, D, o) { /* (in parts, as coastTrees) */
  const T = new Soft(o.sun), KT = kit(), list = [], { here, wyOf, X, hAt, field: F, at } = o, pick = (k, s) => KT[k][Math.floor(s * 2.99)], STEP = 8;
  const put = (k, x, y, hgt, wide, s, tint) => { const wy = wyOf(y), g = hAt(x, wy), a = T.size; if (g + hgt > 33.5) hgt = 33.5 - g; if (hgt < 3) return; T.stamp(pick(k, s), X(x), g - 0.4, wy, wide, s * TAU * 3, tint, hgt); list.push({ x, y: wy, r: 2.5, h: g, bush: true, a, b: T.size, k }); };
  for (let l = STEP / 2; l < 64; l += STEP, yield) for (let x = 3; x < plan.W; x += STEP) { const y = o.row0 - l, s = h2(x, y, 175), s2 = h2(y, x, 176), px = clamp(x + s * 7 - 3.5, 1, plan.W - 1), py = y + s2 * 7 - 3.5; if (!here(py)) continue;
    const w = at(F.wood, px, py), u = at(F.dU, px, py), d = at(F.dR, px, py), g = Math.hypot(at(F.nx, px, py), at(F.nz, px, py)), h = hAt(px, wyOf(py)); if (u < 7 || d < 4 || h < 1.4 || py < 60) continue;
    if (g > 0.95) { if (s2 > 0.9 && h > 3) { const a = T.size; T.stamp(pick('rock', s), X(px), h - 1, wyOf(py), 5 + 5 * s, s * 9, 1, 5 + 4 * s); list.push({ x: px, y: wyOf(py), r: 3, h, rock: true, a, b: T.size, k: 'rock' }); } continue; }
    const gold = h2(Math.floor(px / 58), Math.floor(py / 50), 177) * 0.6 + s * 0.4; /* (larches stand in groups) */
    if (w > 0.5) { if (s2 < 0.1) continue; const L = gold > 0.62, q = 9.5 + 5.5 * s2 - 2.5 * clamp(g, 0, 1); put(L ? 'larch' : 'spruce', px, py, q, q * (L ? 1.05 : 1.12), s, 0.8 + 0.42 * s2); }
    else if (d < 17 && s < 0.3) put(s2 < 0.6 ? 'birch' : 'larch', px, py, 7 + 4 * s2, 9, s, 1); else if (s > 0.93) put(s2 < 0.5 ? 'spruce' : 'birch', px, py, 7 + 4 * s2, 9, s2, 1); else if (s2 > 0.955 && d < 60) { const a = T.size; T.stamp(pick('rock', s), X(px), h - 0.6, wyOf(py), 3 + 4 * s, s * 9, 1, 3 + 3 * s); list.push({ x: px, y: wyOf(py), r: 2, h, rock: true, a, b: T.size, k: 'rock' }); } }
  return { T, list };
}

/* ================= the dam: a curved wall of grey blocks across the valley with buttresses, a road on its crest, a gatehouse, three iron gates (bridge.js, DAM: shot down one by one), and what is left when it has burst.
   Its own place: x from the world's middle, z = 0 at its axis, upstream -z */
const CONC = lin(0x8d8a84), CONC2 = lin(0x65625e), DARK = lin(0x17161a), IRON = lin(0x4a3a34), RUST = lin(0x7a4428), PALE = lin(0xb0aca2), LAMP = [2.2, 1.3, 0.45];
export function damKit(d, W) {
  const x0 = d.x0 - W / 2, x1 = W / 2 + 180, cx = d.rx - W / 2, GX = [-44, 0, 44].map(q => cx + q), C = d.crest, T = new Soft(), R = new Soft(), box = (S, ...a) => slabBox(S, ...a);
  const bow = x => -10 * Math.cos(clamp((x - cx) / 150, -1, 1) * Math.PI / 2), gap = x => Math.abs(x - cx) < 62;
  for (const [S, burst] of [[T, false], [R, true]]) {
    for (let x = x0; x < x1; x += 11) { const xm = x + 5.5, z = bow(xm), k = mul(CONC, 0.86 + 0.24 * h2(x | 0, 3)); if (gap(xm)) { if (burst) { const q = h2(x | 0, 9); box(S, x, -4, z - 8 + 6 * q, x + 9, 2 + 7 * q * (Math.abs(xm - cx) / 62), z + 9, mul(CONC2, 0.8), mul(CONC, 0.8)); continue; } }
      /* the wall steps out to its foot, block upon block; the crest with its parapets */
      for (let c = 0; c < 4; c++) { const y = c * C / 4, out = 15 - c * 3.6; box(S, x, y - 3, z - 5, x + 11, y + C / 4 - 0.35, z + out, mul(k, 0.8 + 0.07 * c + 0.12 * h2(x | 0, c)), mul(k, 1.1)); box(S, x, y + C / 4 - 0.4, z - 5, x + 11, y + C / 4, z + out - 0.7, DARK); }
      box(S, x, C, z - 6, x + 11, C + 0.7, z + 6, mul(CONC2, 0.75), mul(CONC2, 0.9)); for (const s of [-1, 1]) box(S, x + 0.3, C + 0.6, z + s * 5.6 - 0.9, x + 10.7, C + 2.7, z + s * 5.6 + 0.9, PALE, mul(PALE, 1.2)); }
    for (let x = x0 + 16; x < x1; x += 44) if (!gap(x)) { const z = bow(x); box(S, x - 4, -3, z, x + 4, C - 1, z + 21, CONC, PALE); box(S, x - 5, C - 1, z - 7.4, x + 5, C + 4, z + 10, CONC, PALE); box(S, x - 1.4, C + 4, z - 1, x + 1.4, C + 6, z + 1.6, IRON); box(S, x - 0.9, C + 6, z - 0.6, x + 0.9, C + 7.2, z + 1.2, burst ? DARK : LAMP, burst ? DARK : LAMP); } }
  /* towers either side of the gates and the winding house over each */
  for (const S of [T]) for (const x of [-66, -22, 22, 66].map(q => cx + q)) { const z = bow(x); box(S, x - 5.6, -3, z - 7, x + 5.6, C + 5, z + 20, mul(CONC, 0.95), PALE); box(S, x - 6.4, C + 5, z - 8, x + 6.4, C + 6.4, z + 14, CONC2, mul(PALE, 1.1)); box(S, x - 2, C + 6.4, z + 2, x + 2, C + 8.4, z + 6, IRON, RUST); }
  for (const x of [-66, 66].map(q => cx + q)) { const z = bow(x); box(R, x - 5.6, -3, z - 7, x + 5.6, C + 1, z + 20, CONC2, mul(DARK, 2)); }
  /* one gate: ribs of iron, 32 wide; its sill at 0, its top at the crest */
  const G = new Soft(); box(G, -16, 0, -1.4, 16, C - 1, 1.4, IRON, RUST); for (let i = 0; i < 5; i++) box(G, -16, 1 + i * 3.4, 1.2, 16, 2 + i * 3.4, 2.8, RUST, mul(RUST, 1.5)); for (const x of [-15, -7.5, 0, 7.5, 15]) box(G, x - 0.9, 0, 1.2, x + 0.9, C - 0.6, 3.6, mul(IRON, 1.3), mul(RUST, 1.6)); for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) box(G, -11 + j * 7.4 - 1, 4.5 + i * 7, 3.4, -11 + j * 7.4 + 1, 5.8 + i * 7, 3.9, LAMP, LAMP);
  return { wall: T.geo(), ruin: R.geo(), gate: G.geo(), at: GX.map(x => [x, bow(x) + 9]) };
}
