/* Feuervogel 3D: level 4's wooded mountains drawn (forest.js gives their shape): the ground's material (needles, bleached grass, grey granite, water that shows its current), the wood (spruce, broadleaf trees in autumn colours, bare
   birch), boulders, and the great dam with its gates. Late autumn, a low sun from the side: long shadows, the colour is in the broadleaf trees. */
import * as THREE from 'three';
import { h2, vn } from './landform.js';
import { Soft, slabBox, GROUND_GLSL } from './coast3d.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, lin = h => new THREE.Color(h).toArray(), mul = (k, f) => [k[0] * f, k[1] * f, k[2] * f], mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const FOREST_LOOK = { sun: [0xffd9a8, 3.1, -330, 250, 40], sky: [0xb4c6dc, 0x6a5a48, 0.95] };

/* ================= the ground. The textures are coast3d.js's: A height, slope, track; B colour, sea; C mud, hollows, water, char */
export function forestMat(noise, uT, uP) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0, envMapIntensity: 0.3 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uN: { value: noise }, uT }, uP);
    s.vertexShader = 'attribute vec4 aR; varying vec4 vR; varying vec2 vXZ;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vR = aR; vXZ = position.xz;');
    s.fragmentShader = `varying vec4 vR; varying vec2 vXZ; uniform sampler2D uN, uA, uB, uC; uniform float uT; uniform vec4 uMap, uPlaces;
vec3 gN; float gRough; vec3 gGlow; ${GROUND_GLSL}
vec3 land(){
  float x = vXZ.x + 224.; x = x < 0. ? -x : x > 448. ? 896. - x : x; float row = uMap.x - vXZ.y; vec2 uv = vec2((x * .5 + .5) / uMap.z, ((row - uMap.y) * .5 + .5) / uMap.w);
  vec3 n1 = texture2D(uN, vXZ / 230.).rgb, n2 = texture2D(uN, vXZ / 61.).rgb, n3 = texture2D(uN, vXZ / 23.).rgb, n4 = texture2D(uN, vXZ / 9.3 + .37).rgb;
  vec4 A = texture2D(uA, uv), B = texture2D(uB, uv + (n3.rg - .5) * vec2(3. / uMap.z, 3. / uMap.w)), C = texture2D(uC, uv);
  float h = A.x, slope = length(A.yz), ao = (C.g - .5) * 16., wat = C.b * 48. - 16.; vec2 g = A.yz; gRough = .96; gGlow = vec3(0.);
  /* grass and needles; rust-red heather and bracken in drifts */
  vec3 col = B.rgb * B.rgb; col *= .78 + .30 * n1.g + .20 * n2.b; col = mix(col, vec3(.20, .078, .040), smoothstep(.56, .74, n1.b * .55 + n2.r * .45) * .55); col *= .86 + .28 * n4.g;
  /* wide patches of their own: purple-brown heather, cropped pale turf, rock that shows through with lichen on it */
  float dry = step(1.4, h) * (1. - smoothstep(.3, .6, slope)), hp = n1.g * .42 + n2.b * .33 + n3.r * .25, tp = n1.r * .5 + n2.r * .35 + n3.g * .15; col = mix(col, mix(vec3(.105, .050, .062), vec3(.205, .090, .098), n4.g) * (.8 + .4 * n3.b), smoothstep(.54, .62, hp) * dry * .78); col = mix(col, vec3(.235, .225, .090) * (.82 + .3 * n4.r), smoothstep(.57, .66, tp) * (1. - smoothstep(.50, .56, hp)) * dry * .6);
  float bare = smoothstep(.635, .665, n1.b * .30 + n2.g * .38 + n3.b * .32) * dry; { vec3 rk = mix(vec3(.20, .195, .195), vec3(.36, .35, .33), n3.g) * (.72 + .5 * n4.g); rk = mix(rk, vec3(.30, .27, .10), step(.62, n4.b) * .5); col = mix(col, rk, bare * .9); }
  /* the moor: black peat, sedge in rust and straw, moss at the pools; still water. The gorge: white water */
  float moor = smoothstep(uPlaces.x - 30., uPlaces.x + 24., row + 30. * (n1.r - .5)) * (1. - smoothstep(uPlaces.y - 30., uPlaces.y + 24., row + 30. * (n1.g - .5))), goD = abs(row - uPlaces.z), side = step(goD, 48.) * step(26., abs(x - uPlaces.w)), rapid = 1. - smoothstep(40., 92., goD);
  { vec3 p = mix(vec3(.052, .040, .030), vec3(.225, .125, .045), smoothstep(.38, .66, n2.g * .5 + n3.r * .5)); p = mix(p, vec3(.085, .115, .032), smoothstep(5., 1.5, wat + (n3.g - .5) * 4.) * step(.4, n4.b)); p = mix(p, vec3(.33, .25, .11), step(.62, n4.g) * smoothstep(.45, .7, n1.b + .3 * (n3.b - .5))); col = mix(col, p * (.75 + .5 * n4.g), moor * .86); }
  float mud = C.r + (n3.r - .5) * .4 + (n4.r - .5) * .2; { /* tufts of bleached grass, fern gone brown, fallen leaves, stones with moss */
    float open = step(1.4, h) * (1. - smoothstep(.45, .8, slope)); vec2 sp = vXZ + (n2.rg - .5) * 26. + (n3.gb - .5) * 9.; float thick = smoothstep(.40, .62, n1.b * .35 + n2.g * .4 + n3.r * .25) * (1. - bare); vec3 t = strewn(sp, 6.1, .04 + .66 * thick, 1.); col = mix(col, col * .55, t.z * open); col = mix(col, mix(col * .5, col * vec3(1.55, 1.48, 1.15), t.y), t.x * open * .85); t = strewn(sp * 1.07 + 23., 9.7, .42 * smoothstep(.48, .60, n1.r * .4 + n2.b * .4 + n3.g * .2), 2.); col = mix(col, col * .5, t.z * open); col = mix(col, mix(vec3(.13, .055, .022), vec3(.36, .16, .055), t.y), t.x * open);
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
  float ch = clamp(C.a * 1.25 + (n3.r - .5) * .5 * step(.03, C.a), 0., 1.); { float done = 1. - smoothstep(40., 90., abs(row - uPlaces.z + 70.)); vec3 ash = mix(vec3(.030, .026, .024), mix(vec3(.155, .147, .140), vec3(.085, .070, .058), step(.5, n3.b)), smoothstep(.44, .62, n2.r * .5 + n3.g * .5) * done); col = mix(col, ash * (.7 + .8 * n4.g), ch); } gGlow = vec3(1.6, .32, .04) * smoothstep(.70, .84, n4.b * .6 + n3.b * .4 + .06 * sin(uT * 3. + n2.r * 20.)) * smoothstep(.45, .9, ch);
  /* the sea at the cliffs' foot */
  float sea = smoothstep(.35, .65, B.a); if (h < .25 && sea > .02) { vec3 w = mix(vec3(.035, .115, .135), vec3(.014, .052, .088), smoothstep(-.3, -5., h)); w *= .8 + .45 * texture2D(uN, vec2(vXZ.x / 70. + uT * .012, vXZ.y / 38. + uT * .02)).g; float f = smoothstep(.52, .7, texture2D(uN, vXZ / 33. + vec2(uT * .02, -uT * .03)).g + .45 * smoothstep(-2.6, -.2, h) - .12); w = mix(w, vec3(.62, .68, .68), f * smoothstep(-3.6, -.6, h)); col = mix(col, w, sea); gRough = mix(gRough, .3, sea); g *= 1. - sea; }
  /* the river, its current drawn down the map; white where it falls; the lake above the dam, dark and still */
  float e = wat + (n3.r - .5) * 2.4; col = mix(col, vec3(.17, .165, .155) * (.6 + .6 * n4.g), (1. - smoothstep(.6, 5., e)) * (1. - ck * .5) * step(.5, h) * .8);
  if (e < .5) { float in_ = 1. - smoothstep(-.6, .4, e), lake = smoothstep(9., 11., h) * step(500., row); /* (where the gorge's stream meets the river, one current goes over into the other) */
    float sd = (1. - smoothstep(36., 54., goD + 16. * (n2.r - .5))) * smoothstep(14., 36., abs(x - uPlaces.w) + 18. * (n2.g - .5)); vec2 wb = (n2.rg - .5) * vec2(.30, .07), fl = vec2(vXZ.x / 15., vXZ.y / 60. - uT * (.22 + .12 * rapid)) + wb, fs = vec2(vXZ.y / 15., vXZ.x / 60. - sign(uPlaces.w - x) * uT * .34) + wb;
    float a = mix(texture2D(uN, fl).g, texture2D(uN, fs).g, sd), b = mix(texture2D(uN, fl * vec2(2.1, 2.6) - vec2(0., uT * .2)).b, texture2D(uN, fs * vec2(2.1, 2.6) - vec2(0., uT * .2)).b, sd);
    vec3 w = mix(vec3(.040, .115, .118), vec3(.014, .058, .072), smoothstep(0., -9., e)); w *= .75 + .55 * a; /* a gravel bed shows through at the sides; long threads of current; the sky on the bends */
    vec3 bed = mix(vec3(.24, .215, .165), vec3(.13, .125, .10), step(.5, n3.g)) * (.75 + .5 * step(.5, n4.b)); w = mix(w, mix(bed, vec3(.050, .115, .100), .55), smoothstep(-5., -1., e + (n2.g - .5) * 7.)); { float q = texture2D(uN, vec2(vXZ.x / 11. + n2.r * .5, vXZ.y / 120. - uT * .11)).g, q2 = texture2D(uN, vec2(vXZ.x / 7., vXZ.y / 70. - uT * .17)).r; w *= .82 + .34 * step(.52, q); w = mix(w, vec3(.36, .44, .44), smoothstep(.66, .69, q * .5 + q2 * .5) * .6); w = mix(w, vec3(.62, .68, .66), (1. - smoothstep(0., .6, abs(e + .6 + .35 * sin(uT * 1.4 + vXZ.y * .2)))) * .6); }
    float fall = smoothstep(.10, .34, slope) * (1. - lake), foam = smoothstep(.60, .74, b * .55 + a * .45 + .1 * smoothstep(-4., 0., e)); w = mix(w, vec3(.62, .70, .70), clamp(foam * .75 + fall * (.12 + .95 * smoothstep(.34, .62, texture2D(uN, vec2(vXZ.x / 5.3 + n3.r * .2, vXZ.y / 80. - uT * .55)).g * .6 + texture2D(uN, vec2(vXZ.x / 11., vXZ.y / 41. - uT * .8)).r * .4)) + rapid * (.05 + .62 * smoothstep(.45, .66, a * .62 + b * .38) * (.55 + .45 * smoothstep(.35, .6, n2.b))), 0., 1.) * (1. - lake));
    vec3 still = vec3(0.); if (lake > .01) { /* the lake: shingle under clear water at its banks, dark further out; calm lanes and breezes over it, each a field of small waves with a lit side */
      float gust = smoothstep(.34, .68, texture2D(uN, vec2(vXZ.x / 260. + uT * .004, vXZ.y / 120. + uT * .007)).g * .65 + n2.r * .35); vec2 wp = vec2(vXZ.x + n2.g * 16., vXZ.y + .22 * vXZ.x + n2.b * 10.); float r1 = texture2D(uN, vec2(wp.x / 47., wp.y / 13. + uT * .045)).g, r2 = texture2D(uN, vec2(wp.x / 29. + .4, wp.y / 7.3 + uT * .07)).r, rp = r1 * .6 + r2 * .4;
      still = mix(vec3(.050, .118, .112), vec3(.011, .046, .066), smoothstep(-1., -13., e)); still = mix(still, bed * vec3(.50, .62, .55), smoothstep(-5.5, -.4, e + (n3.g - .5) * 2.) * .8); still *= mix(.86, .66 + .74 * smoothstep(.38, .62, rp), .35 + .65 * gust); still = mix(still, vec3(.17, .25, .27), smoothstep(.55, .66, rp) * (.14 + .42 * gust)); still = mix(still, vec3(.60, .56, .46), smoothstep(.655, .70, rp) * gust * .6); still = mix(still, vec3(.10, .145, .155), (1. - gust) * .28 * smoothstep(-3., -12., e)); still = mix(still, vec3(.50, .54, .50), (1. - smoothstep(0., .5, abs(e + .5 + .4 * sin(uT * 1.1 + vXZ.y * .13 + vXZ.x * .1)))) * .35); } w = mix(w, still, lake); { float mk_ = moor * (1. - .6 * smoothstep(250., 285., x)); vec3 peat = mix(vec3(.012, .014, .014), vec3(.12, .135, .14), smoothstep(.52, .70, texture2D(uN, vec2(vXZ.x / 60. + uT * .004, vXZ.y / 21. + uT * .008)).g)); peat = mix(peat, vec3(.10, .115, .03), step(.63, n4.r * .5 + n3.g * .5) * smoothstep(-6., -1., e)); w = mix(w, peat, mk_); } col = mix(col, w, in_); gRough = mix(gRough, mix(.34, .12, lake), in_); g *= 1. - in_ * (1. - fall); }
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

/* what the wood is drawn with: leaves and needles as specks of light and shade, from the noise that is there already (two looks into it), laid on as seen from the ship */
let WOOD = null;
export function woodMat(noise) {
  if (WOOD) return WOOD; const m = WOOD = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, envMapIntensity: 0.3 });
  m.onBeforeCompile = s => { s.uniforms.uN = { value: noise }; s.vertexShader = 'varying vec2 vLf;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLf = vec2(position.x, position.z - position.y * .8);');
    s.fragmentShader = 'varying vec2 vLf; uniform sampler2D uN;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n { vec3 a = texture2D(uN, vLf / 5.3).rgb, b = texture2D(uN, vLf / 17.3 + .4).rgb; diffuseColor.rgb *= .52 + .44 * smoothstep(.42, .55, a.g) + .42 * smoothstep(.50, .62, a.r) + .3 * (b.g - .4); }'); };
  m.customProgramCacheKey = () => 'wood'; return m;
}

/* ================= the trees, each about 1 high: spruce (whorls of boughs; always green), oak, beech, maple and golden birch (gold) in their autumn leaves, birch (nearly bare, white), stump */
let KIT = null; const BARK = [0.09, 0.065, 0.045];
function kit() {
  if (KIT) return KIT; const make = f => { const t = new Soft(); f(t); return t; }, rn = (s, i) => h2(s, i, 15), three = f => [1, 2, 3].map(s => make(f(s)));
  /* a tier: a whorl of n boughs seen from above as a star. Each bough is a ridge of two faces from the stem out to its tip, which hangs; dark in the notches and under the tier above, light at the tips */
  const tier = (t, y, h, r, n, s, a, b, sag, full) => { const top = [0, y + h, 0], pt = (q, k, up) => [Math.cos(q) * k, up, Math.sin(q) * k], nor = (q, out) => [Math.cos(q) * out, 0.72, Math.sin(q) * out], heart = mix(a, b, 0.18);
    for (let i = 0; i < n; i++) { const v = rn(s * 7 + i, 3), q = (i + 0.3 * (v - 0.5)) / n * TAU + s, w = Math.PI / n, k = r * (0.88 + 0.24 * v), tip = pt(q, k, y - sag * (0.7 + 0.6 * v)), col = mul(b, 0.82 + 0.36 * rn(s * 5 + i, 8));
      for (const e of [-1, 1]) { const notch = pt(q + e * w, r * full, y + h * (1 - full) * 0.55), N = nor(q + e * 0.8, 0.66), F = [[notch, a, N], [tip, col, N]]; for (const [P, c, m] of e < 0 ? [F[0], [top, heart, N], F[1]] : [F[1], [top, heart, N], F[0]]) { t.p.push(...P); t.n.push(...m); t.c.push(...c); } } } };
  /* a conifer: m tiers of boughs, each turned against the one below; the last one is the leader, slim and light */
  const fir = (a, b, w, m, n, sag, full) => s => t => { t.parts.push({ h0: 0.1, h1: 1.02, w: w * 0.92 }); for (let i = 0; i < m; i++) { const u = i / (m - 1), k = 1 - u; tier(t, 0.08 + 0.72 * u, 0.30 - 0.06 * u, w * (0.22 + 0.84 * k), Math.max(5, Math.round(n - 4 * u)), s * 1.7 + i * 2.4, mul(a, 0.75 + 0.5 * u), mul(b, 0.72 + 0.62 * u), sag * (0.4 + 0.6 * k), full); } };
  /* a spruce the bark beetle or a shell has killed: a grey pole with a few broken boughs */
  const snag = s => t => { const G = [0.17, 0.15, 0.13]; t.rod([0, -0.08, 0], [0.03, 0.98, 0.02], 0.04, 0.008, G, 4); for (let i = 0; i < 7; i++) { const q = i * 2.4 + s, y = 0.25 + 0.09 * i, l = 0.27 * (1.05 - y) * (0.7 + 0.6 * rn(s, i)); t.rod([0.03 * y, y, 0], [Math.cos(q) * l, y - 0.04, Math.sin(q) * l], 0.016, 0.004, mul(G, 1.25), 3); } };
  /* a broadleaf crown: one shell of a heap of leaves on top and n more packed round it, so nothing is drawn that is hidden in it. Each heap is seven faces: a light ridge, dark creases to its neighbours, a ragged rim; its normals lean away from its own ridge, so that it is lit as a round thing by itself;
     each heap its own tone, as a turning tree is mottled. r: how far it reaches; tall: how high it stands */
  const leafy = (a, b, n, r, tall) => s => { const t = new Soft(), D = TAU / n, at = i => (i + 0.6 * (rn(s, i % n) - 0.5)) * D + s * 2, R = i => r * (0.80 + 0.36 * rn(s, i % n + 10)), P = (q, k, y) => [Math.cos(q) * k, y * tall, Math.sin(q) * k], ox = r * 0.36 * (rn(s, 40) - 0.5), oz = r * 0.36 * (rn(s, 41) - 0.5), mid = [ox, 1.08 * tall, oz], cap = 0.78 + 0.44 * rn(s, 42);
    const tri = (...V) => { const [A, B, C] = V.map(v => v[0]), up = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]); for (const [p, m, c] of up > 0 ? V : [V[0], V[2], V[1]]) { const l = Math.hypot(...m); t.p.push(...p); t.n.push(...m.map(v => v / l)); t.c.push(...c); } };
    for (let i = 0; i < n; i++) { const q = at(i), q0 = (at(i + n - 1) - TAU + q) / 2, q1 = (q + at(i + 1)) / 2, k = R(i), lo = 0.84 * Math.min(k, R(i + n - 1)), hi = 0.84 * Math.min(k, R(i + 1)), tone = 0.72 + 0.52 * rn(s, i + 20), w = 0.84 + 0.3 * rn(s, i + 30), L = [b[0] * tone, b[1] * tone * w, b[2] * tone], h = 0.76 + 0.16 * rn(s, i + 50), N = (e, out, up) => [Math.cos(q) * out - Math.sin(q) * e, up, Math.sin(q) * out + Math.cos(q) * e];
      const ring = (q, j) => { const g = r * (0.40 + 0.12 * rn(s, j % n + 80)), v = P(q, g, 0.72); return [v[0] + ox, v[1], v[2] + oz]; }, r0 = ring(q0, i), r1 = ring(q1, i + 1), B = mul(b, cap), T = [mid, N(0, 0.1, 1), mul(B, 1.1)], k0 = [r0, [Math.cos(q0) * 0.95, 0.5, Math.sin(q0) * 0.95], mix(a, B, 0.5)], k1 = [r1, [Math.cos(q1) * 0.95, 0.5, Math.sin(q1) * 0.95], mix(a, B, 0.5)], M = [P(q, k * 0.72, h), N(0, 0.3, 1), mul(L, 1.1)], c0 = [r0, N(-0.7, -0.6, 0.7), mix(a, L, 0.12)], c1 = [r1, N(0.7, -0.6, 0.7), mix(a, L, 0.12)], e0 = [P(q0, lo, 0.42), N(-0.9, 0.5, 0.4), mix(a, L, 0.1)], e1 = [P(q1, hi, 0.42), N(0.9, 0.5, 0.4), mix(a, L, 0.1)];
      const p0 = [P(q - D * 0.24, k * (0.92 + 0.16 * rn(s, i + 60)), 0.40), N(-0.5, 0.95, 0.35), mix(a, L, 0.42)], p1 = [P(q + D * 0.2, k * (0.92 + 0.2 * rn(s, i + 70)), 0.38), N(0.5, 0.95, 0.35), mix(a, L, 0.42)]; tri(T, k1, k0); tri(c0, c1, M); tri(c0, M, e0); tri(c1, e1, M); tri(M, p0, e0); tri(M, p1, p0); tri(M, e1, p1); }
    t.parts.push({ x: 0, y: 0.45 * tall, z: 0, r: r * 0.92, ry: 0.55 * tall }); return t; }, crowns = (...q) => [1, 2, 3, 4, 5].map(leafy(...q));
  return KIT = { oak: crowns([0.030, 0.019, 0.007], [0.27, 0.158, 0.041], 6, 0.62, 0.95), beech: crowns([0.042, 0.016, 0.006], [0.36, 0.150, 0.034], 5, 0.58, 1.05), maple: crowns([0.036, 0.009, 0.006], [0.265, 0.066, 0.027], 5, 0.56, 1.05), gold: crowns([0.075, 0.042, 0.008], [0.47, 0.295, 0.044], 4, 0.46, 1.1),
    spruce: three(fir([0.010, 0.021, 0.013], [0.115, 0.155, 0.062], 0.39, 4, 9, 0.045, 0.66)), pole: three(s => t => { const G = [0.30, 0.285, 0.265], lx = 0.16 * (rn(s, 1) - 0.5), lz = 0.16 * (rn(s, 2) - 0.5); t.rod([0, -0.08, 0], [lx, 0.9, lz], 0.075, 0.03, G, 5); for (let i = 0; i < 5; i++) { const q = i * 2.4 + s, y = 0.42 + 0.1 * i, l = 0.42 * (1.15 - y) * (0.6 + 0.8 * rn(s, i + 4)); t.rod([lx * y, y, lz * y], [lx * y + Math.cos(q) * l, y + 0.10, lz * y + Math.sin(q) * l], 0.034, 0.012, mul(G, 1.2), 3); } }),
    log: three(s => t => { const G = [0.27, 0.25, 0.23], a = s * 2.1, c = Math.cos(a), z = Math.sin(a); t.rod([-0.6 * c, 0.05, -0.6 * z], [0.7 * c, 0.09, 0.7 * z], 0.085, 0.04, G, 5); for (let i = 0; i < 4; i++) { const u = -0.1 + 0.22 * i, e = i % 2 ? 1 : -1; t.rod([u * c, 0.08, u * z], [u * c - e * z * 0.26 + 0.1 * c, 0.2, u * z + e * c * 0.26 + 0.1 * z], 0.03, 0.01, mul(G, 1.2), 3); } }),
    young: three(fir([0.016, 0.030, 0.014], [0.15, 0.185, 0.066], 0.40, 3, 7, 0.03, 0.66)), snag: three(snag),
    birch: three(s => t => { t.rod([0, -0.05, 0], [0.04, 0.55, 0], 0.03, 0.02, [0.5, 0.48, 0.44], 4); t.rod([0.04, 0.55, 0], [0.02, 0.95, 0.03], 0.02, 0.006, [0.3, 0.27, 0.24], 3); for (let i = 0; i < 5; i++) { const a = i * 1.3 + s, y = 0.4 + 0.1 * i; t.rod([0.03, y, 0], [0.03 + Math.cos(a) * 0.22, y + 0.17, Math.sin(a) * 0.22], 0.013, 0.004, [0.3, 0.27, 0.24], 3); } t.lump(0.03, 0.62, 0, 0.17, 0.26, [0.20, 0.10, 0.025], [0.42, 0.25, 0.06], s, 0, 0.5, 0, 0); }),
    stump: three(s => t => { t.rod([0, -0.1, 0], [0.01, 0.34 + 0.4 * rn(s, 1), 0], 0.05, 0.03, [0.03, 0.027, 0.025], 5); }), rock: three(s => t => { t.lump(0, 0, 0, 0.5, 0.42, [0.11, 0.11, 0.12], [0.36, 0.35, 0.34], s, 0, 0, 0, 0); t.lump(0.3, -0.05, 0.12, 0.3, 0.26, [0.10, 0.10, 0.11], [0.30, 0.295, 0.285], s + 2, 0, 0, 0, 0); }) };
}

/* all that grows on a chunk, as coast3d.js's coastTrees gives it: { T, list } */
/* the viaduct over the gorge: the road's strip of land clad in stone, its arches dark on both sides, a parapet along the top, wrecked railings where a shell has hit. g: forest.js's D.gorge; h(x, y), wy(y): the ground and the world's own rows */
export function viaduct(g, mx, wyOf, W) {
  const T = new Soft(), ST = lin(0x8a8378), DK = [0.02, 0.022, 0.026], top = 2.2 + g.high, y0 = g.y - 40, y1 = g.y + 40, box = (a, b, c, d, e, f, k, t) => slabBox(T, Math.min(a, d), b, Math.min(c, f), Math.max(a, d), e, Math.max(c, f), k, t);
  for (let y = y0, i = 0; y < y1; y += 5, i++) { const x = mx(y + 2.5) - W / 2, z = wyOf(y + 5), z1 = wyOf(y), pier = i % 4 === 0; for (const s of [-1, 1]) { const v = 0.82 + 0.3 * h2(i, s + 3, 171), k = mul(ST, v), X = x + s * 8.2;
      if (pier) { box(X - s * 2, -2, z - 0.8, X + s * 3.6, top - 0.6, z1 + 0.8, k, mul(k, 1.2)); box(X - s * 2, -2, z - 2, X + s * 5, 4, z1 + 2, mul(k, 0.8), k); box(X - s * 1.5, top - 0.6, z - 1.4, X + s * 4.4, top + 3.2, z1 + 1.4, mul(k, 1.1), mul(k, 1.45)); }
      else { box(X - s * 2, 0, z, X + s * 0.7, top - 3.6, z1, DK, DK); const u = (i % 4 - 2) * 2.2; box(X - s * 2, top - 3.4 - Math.abs(u) * 1.1, z, X + s * 1.6, top - 0.4, z1, k, k); box(X - s * 1.2, top - 0.4, z, X + s * 1.6, top + 1.7, z1, mul(k, 1.05), mul(k, 1.4)); } } }
  return T.geo();
}

export function* forestTrees(plan, D, o) { /* (in parts, as coastTrees) */
  const T = new Soft(o.sun), KT = kit(), list = [], { here, wyOf, X, hAt, field: F, at } = o, pick = (k, s) => KT[k][Math.floor(s * (KT[k].length - 0.01))], STEP = 8;
  const put = (k, x, y, hgt, wide, s, tint, warm = 0) => { const wy = wyOf(y), g = hAt(x, wy), a = T.size; if (g + hgt > 33.5) hgt = 33.5 - g; if (hgt < 3) return; T.stamp(pick(k, s), X(x), g - 0.4, wy, wide, s * TAU * 3, tint, hgt, warm); list.push({ x, y: wy, r: 2.5, h: g, bush: true, a, b: T.size, k }); };
  for (let l = STEP / 2; l < 64; l += STEP, yield) for (let x = 3; x < plan.W; x += STEP) { const y = o.row0 - l, s = h2(x, y, 175), s2 = h2(y, x, 176), px = clamp(x + s * 7 - 3.5, 1, plan.W - 1), py = y + s2 * 7 - 3.5; if (!here(py)) continue;
    const w = at(F.wood, px, py), u = at(F.dU, px, py), d = at(F.dR, px, py), g = Math.hypot(at(F.nx, px, py), at(F.nz, px, py)), h = hAt(px, wyOf(py)); const bog = plan.land3.moor && py > plan.land3.moor[0] - 6 && py < plan.land3.moor[1] + 10; if (bog && u > 12 && d < 1 && Math.abs(px - plan.land3.river(py)[0]) > plan.land3.river(py)[1] + 5) { if (s2 > 0.80) put(s < 0.75 ? 'pole' : 'log', px, py, 8 + 7 * s, 14 + 5 * s, s, 0.55 + 0.5 * s); continue; } /* (dead trees stand in the pools) */
    if (u < 7 || d < 4 || h < 1.4 || py < 60) continue;
    if (at(F.char, px, py) > 0.42) { /* (the burnt wood: black poles, stumps, here and there a trunk that fell) */ if (g > 0.95 || s2 < 0.30) continue; const q = 8 + 10 * s2; if (s2 < 0.42) put('stump', px, py, 5 + 6 * s, 26, s, 1.2); else if (s2 < 0.56) put('log', px, py, 13, 15 + 6 * s, s, 0.12 + 0.2 * s); else put('pole', px, py, q, 15 + 5 * s, s, 0.10 + 0.22 * s); continue; }
    if (bog && (w < 0.5 || s < 0.45)) { if (d < 9 && s < 0.42 || s2 > 0.80) put(s < 0.36 ? 'pole' : s2 > 0.88 ? 'birch' : 'stump', px, py, 8 + 7 * s2, 12 + 6 * s, s2, 0.75 + 0.4 * s); continue; }
    if (g > 0.95) { if (s2 > 0.9 && h > 3) { const a = T.size; T.stamp(pick('rock', s), X(px), h - 1, wyOf(py), 5 + 5 * s, s * 9, 1, 5 + 4 * s); list.push({ x: px, y: wyOf(py), r: 3, h, rock: true, a, b: T.size, k: 'rock' }); } continue; }
    if (w > 0.5) { /* an autumn wood, as the game's own level 4 has it (tools/citygen.js, C_AUTUMN): broadleaf groves with dark conifers between them; in a grove birches in yellow, beeches and oaks in copper and rust, maples in red stand by kinds. The conifers stay green.
         The size: old trees, in between them middling ones and saplings, each its own tone */
      const c = h2(x + 3, y + 7, 178), leaf = h2(x * 11, y * 5, 180) < ss(0.40, 0.50, vn(px * 0.017 + 90, py * 0.017 + 40)) * 0.72 + 0.16, old = s2 > 0.68, small = s2 < 0.26, steep = 2 * clamp(g, 0, 1);
      if (leaf) { if (s2 < 0.2 || u < (small ? 11 : 15)) continue; /* (no crown over the road: the tanks drive there) */ /* (their crowns are wide: fewer close the wood) */ const v = vn(px * 0.03 + 5, py * 0.03 + 60) + 0.22 * (c - 0.5), k = v < 0.36 ? 'gold' : v < 0.52 ? 'beech' : v < 0.68 ? 'oak' : 'maple', q = (small ? 8.5 : old ? 12.5 + 10 * (s2 - 0.68) : 9.5 + 5 * (s2 - 0.26)) - steep; put(k, px, py, q * (k === 'gold' ? 1.05 : 0.92), q * (k === 'gold' ? 1.02 : 1.16), s, 0.8 + 0.4 * c, 0.3 * (s - 0.5)); }
      else { if (s2 < 0.07) continue; const q = (small ? 6.5 + 8 * s2 : old ? 12.8 + 11 * (s2 - 0.68) : 9.5 + 6 * (s2 - 0.26)) - steep; if (c > 0.972) put('snag', px, py, q * 1.05, q * 1.2, s, 1); else if (small) put('young', px, py, q, q * 1.15, s, 0.85 + 0.4 * c, 0.2 * (c - 0.4)); else put('spruce', px, py, q, q * 1.2, s, 0.78 + 0.44 * c, 0.36 * (h2(Math.floor(px / 40), Math.floor(py / 34), 179) * 0.5 + c * 0.5 - 0.42)); } }
    else if (d < 17 && s < 0.3) put(s2 < 0.45 ? 'birch' : 'gold', px, py, 7 + 4 * s2, 9, s, 1); else if (s > 0.93) put(s2 < 0.5 ? 'spruce' : 'birch', px, py, 7 + 4 * s2, 9, s2, 1); else if (s2 > 0.955 && d < 60) { const a = T.size; T.stamp(pick('rock', s), X(px), h - 0.6, wyOf(py), 3 + 4 * s, s * 9, 1, 3 + 3 * s); list.push({ x: px, y: wyOf(py), r: 2, h, rock: true, a, b: T.size, k: 'rock' }); } }
  return { T, list };
}

/* ================= the ruin on the hill before the dam: a round keep, broken open, a curtain wall with a gate's arch, a corner turret's stump, fallen blocks. Courses of stone, each its own shade; moss on the tops, creeper in autumn red. Its middle at x, z = 0, the ground's height from g(x, z).
   Three parts: walls; keep, which can topple (its origin: the foot of its front, at `at`); heap, what lies there when it has fallen: its stump and a slide of blocks down the rock steps */
export function hillRuin(g) {
  let T = new Soft(); const walls = T, keep = new Soft(), heap = new Soft(), ST = [0.31, 0.285, 0.245], MOSS = [0.13, 0.15, 0.055], RED = [0.27, 0.06, 0.026], r = (i, j) => h2(i, j, 191);
  /* a block of wall: w long along a, t thick, from y0 to y1, turned */
  const block = (x, z, a, w, t, y0, y1, k, top) => { const S = new Soft(); slabBox(S, -w / 2, 0, -t / 2, w / 2, 1, t / 2, k, top || undefined); T.stamp(S, x, y0, z, 1, a, 1, y1 - y0); };
  /* a stretch of wall in courses, its height h(u) broken off unevenly */
  let id = 0; const wall = (x0, z0, x1, z1, t, h, hole) => { const L = Math.hypot(x1 - x0, z1 - z0), a = -Math.atan2(z1 - z0, x1 - x0), n = Math.max(1, Math.round(L / 3.4)); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u, b = g(x, z) - 1.2, H = h(u) + 1.6 * (r(++id, 1) - 0.5); if (H < 0.6) continue;
      for (let c = 0, y = 0; y < H + 1.2; c++, y += 2.5) { if (hole && hole(u, y)) continue; const y1 = Math.min(H + 1.2, y + 2.5), last = y1 >= H + 1.1, v = 0.70 + 0.5 * r(id, c + 5), creep = r(i >> 2, 77 + (id >> 4)) > 0.66 && r(id, c + 40) > 0.3; block(x, z, a, L / n + 0.05, t * (1 + 0.10 * (r(id, c + 20) - 0.5)), b + y, b + y1 - 0.3, creep ? mul(RED, 0.7 + 0.7 * r(id, c)) : mul(ST, v * (c ? 1 : 0.7)), last ? r(id, 60) > 0.5 ? mul(MOSS, 1 + 0.5 * v) : mul(ST, 1.35 * v) : null); } } };
  /* the keep, at the back of the court: its far side still stands high, its front has fallen in; dark inside */
  const KX = -5, KZ = -21, Q = 13, R = 11, P = i => [KX + Math.cos(i / Q * TAU) * R, KZ + Math.sin(i / Q * TAU) * R], y0 = g(KX, KZ); const tower = low => { T.lump(KX, y0 - 0.6, KZ, 10, 1.6, [0.035, 0.03, 0.028], [0.075, 0.066, 0.058], 1, KX, y0, KZ);
  for (let i = 0; i < Q; i++) { const a = P(i), b = P(i + 1), q = (i + 0.5) / Q, back = 0.5 - 0.5 * Math.cos((q - 0.22) * TAU), hi = back < 0.12 ? 1.4 : 3 + 10.5 * back ** 1.3 * (0.86 + 0.28 * r(i, 4)); wall(a[0], a[1], b[0], b[1], 3.6, () => low ? 0.8 + 2.4 * r(i, 6) : hi); } }; T = keep; tower(false); T = heap; tower(true);
  for (let i = 0; i < 120; i++) { const f = r(i, 31) ** 1.5, z = KZ + 6 + 82 * f, x = KX + (r(i, 32) + r(i, 33) - 1) * (13 + 20 * f), q = 1 + 2.2 * r(i, 34) * (1 - 0.4 * f); block(x, z, r(i, 35) * 6, q * 1.6, q * 1.1, g(x, z) - 0.4, g(x, z) + q * 0.8, mul(ST, 0.62 + 0.5 * r(i, 36))); } T = walls;
  /* the curtain wall round the court, breached to the front; the gate's arch; a corner turret */
  wall(-16, -20, -28, -8, 3, u => 7 - 2 * u); wall(-28, -8, -29, 8, 3, u => 5 - 3.4 * Math.sin(u * Math.PI)); wall(6, -21, 21, -17, 3, u => 6.5 - 4.5 * u); wall(26, -4, 27, 7, 3, u => 5.4 - 3 * u); wall(-10, 27, 4, 28, 3, u => 2.4 - 1.6 * u);
  { const X = -22, Z = 20; for (const e of [-1, 1]) wall(X + e * 5.4 - 1.6, Z, X + e * 5.4 + 1.6, Z, 4, () => 7); const y = g(X, Z); for (let i = 0; i < 6; i++) { const a = Math.PI * (i + 0.5) / 6; block(X + Math.cos(a) * 4.2, Z, 0, 2.7, 3.8, y + 5.2 + Math.sin(a) * 2.6, y + 7.8 + Math.sin(a) * 2.6, mul(ST, 0.8 + 0.35 * r(i, 3)), i & 1 ? mul(MOSS, 1.5) : null); } }
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, b = (i + 1) / 9 * TAU, x = 25, z = -11; wall(x + Math.cos(a) * 5.4, z + Math.sin(a) * 5.4, x + Math.cos(b) * 5.4, z + Math.sin(b) * 5.4, 2.6, () => 5 + 5 * r(i, 9)); }
  for (let i = 0; i < 46; i++) { const a = r(i, 11) * TAU, d = 17 + 19 * r(i, 12), x = Math.cos(a) * d, z = Math.sin(a) * d * 0.8 + 2, q = 0.7 + 1.5 * r(i, 13); if (Math.hypot(x - 2, z - 7) < 17) continue; block(x, z, a * 3, q * 1.5, q, g(x, z) - 0.3, g(x, z) + q * 0.7, mul(ST, 0.75 + 0.5 * r(i, 14)), null); }
  const at = [KX, y0, KZ + R], K = keep.geo(); K.translate(-at[0], -at[1], -at[2]); return { walls: walls.geo(), keep: K, heap: heap.geo(), at };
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
