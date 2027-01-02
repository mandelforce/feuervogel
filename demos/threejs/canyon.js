/* Feuervogel 3D: the canyon land (a proof on level 2's pass), drawn from landform.js's field.
     ground     one mesh a chunk on a coarse net. Its shader works out the step, the rock face, its layers of colour, the bright edge and the dark outline per pixel from
                the field, so every edge is sharp however coarse the net; the game's painted ground shows only where it says something (pits, wire, the fort)
     props      one mesh a chunk: rails and sleepers, boulders, rock needles, bushes, palms, the arch (vertex colours, the models' plates and dark outlines)
     bridges    the stone viaduct and the track's girder bridge over the gorge, and the river far below
     light      a low warm sun on this stretch, blended in and out along the level
   c: what main.js lends { W, XPAD, CH, clamp, wall (material), B() } */
import { villageHouse } from './village.js';
import { siteBuilding, siteThings } from './sites.js';
import * as THREE from 'three';
import { placeField, LOOP } from './place.js';
import { tracksAt, layTracks, bufferStop, trackEnd } from './rails.js';
import { placeTextures, placeMat } from './place3d.js';
import { coastField } from './coast.js';
import { surfaceMat } from './casemate3d.js';
import { wallGeo } from './wall3d.js';
import { beachGeo, wreckGeo } from './beach3d.js';
import { COAST_LOOK, coastTextures, coastMat, coastTrees, coastShore, warmTrees, coastBuilding, Soft } from './coast3d.js';
import { nightField, NLOOP } from './night.js';
import { NIGHT_LOOK, nightTextures, nightMat, nightLit, nightBuilding, nightProps, nightTrees, nightHalos, haloFrame, haloMat } from './night3d.js';
import { WINTER_LOOK, winterField, winterMat, winterTrees, winterThings, snowOn, snowLit } from './winter3d.js';
import { forestField } from './forest.js';
import { FOREST_LOOK, forestMat, forestTrees, woodMat } from './forest3d.js';
import { netNeed, netIndex, sunward, withShadow } from './net.js';
import { fieldOf, heightOf, inLand, vn, h2, UP, DOWN, RISER, DROP, TOP, RIVER } from './landform.js';

const ss = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); }, TAU = Math.PI * 2, lin = h => new THREE.Color(h).toArray();
/* the looks: rock layers from the bottom up, the sand (light, shade), what lies on the steps, the light */
export const CANYON_LOOKS = {
  red:  { rock: [0x7a2f1f, 0xb5512c, 0xd98a4e, 0x9c3d24, 0xe3a566, 0xc2602f, 0x8a3520, 0xefc084], sand: [0xe6c48e, 0xc99d62], step: [0xb8663a, 0xcb8550], ink: 0x2a1418, river: 0x0f7f86, bush: 0x7d8a3a, sun: [0xffcf96, 2.9, -330, 265, -150], sky: [0xbcd0ff, 0x8a4c30, 0.95] },
  pale: { rock: [0x5f4a38, 0x957852, 0xb39766, 0x755a3e, 0xbfa676, 0x9a7e56, 0x664e38, 0xc4b084], sand: [0xc9b07c, 0xa68956], step: [0x9c8258, 0xb0956a], ink: 0x2b2019, river: 0x15719c, bush: 0x62743c, sun: [0xfff0d4, 2.35, -270, 360, -190], sky: [0xc4d8ff, 0x7a6248, 0.95] },
  valley: { rock: [0x7a4a2c, 0xa8713f, 0xc6955c, 0x8f5a34, 0xd2a873, 0xb07c4a, 0x855234, 0xdab884], sand: [0xe0bd84, 0xc69c60], step: [0xb58a58, 0xc69c68], ink: 0x2c1c12, river: 0x2c7068, bush: 0x6f7638, sun: [0xffdca6, 3.5, -340, 270, -150], sky: [0xbccbe0, 0x9a7048, 0.85] },
  dusk: { rock: [0x4a2620, 0x7e3d2c, 0xb5643c, 0x5c2e24, 0xd48c54, 0x964a30, 0x522a22, 0xe8ac70], sand: [0xc29468, 0x946444], step: [0x9a5a3e, 0xb87850], ink: 0x1c1012, river: 0x1f6f88, bush: 0x5a6844, sun: [0xff9c50, 3.0, -390, 185, -110], sky: [0x7f9ae0, 0x50301e, 0.8] },
};

/* a small tiling noise picture: three sizes of it in r, g, b */
function noiseTex() {
  const N = 128, d = new Uint8Array(N * N * 4), tile = (x, y, f, s) => { const X = x / N * f, Y = y / N * f, i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), q = (p, r) => h2(p % f, r % f, s); return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y * N + x) * 4; d[o] = 255 * tile(x, y, 8, 1); d[o + 1] = 255 * (tile(x, y, 16, 2) * 0.65 + tile(x, y, 32, 3) * 0.35); d[o + 2] = 255 * tile(x, y, 64, 4); d[o + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
const glf = v => { const s = v.toFixed(4); return s; }, vec = h => 'vec3(' + lin(h).map(glf).join(',') + ')', arr = (n, a) => `const float ${n}[${a.length}]=float[${a.length}](${a.map(glf).join(',')});`;

/* the styles the same land can be drawn in (?style=): relief, inked edges on lit stone; arcade, drawn in the game's own pixels with few tones; film, painted without a line, cool shadows; poster, flat colours and shaded bands */
export const STYLES = ['relief', 'arcade', 'film', 'poster'];

export function createCanyon(c, lookName, styleName = 'relief') {
  const STYLE = Math.max(0, STYLES.indexOf(styleName)), uScene = { value: new THREE.Vector4() }, uRow = { value: 0 };
  const { W, XPAD, CH, clamp } = c, LOOK = CANYON_LOOKS[lookName] || CANYON_LOOKS.red, X3 = x => x - W / 2, noise = noiseTex(), uT = { value: 0 };
  let D = null, F = null, planY0 = 0, plan = null, last = null;

  /* ================= the ground's material: the standard one (sun, shadows, blasts' light), its colour and normal from the field */
  const HEAD = `varying vec4 vF; varying vec4 vR; varying vec2 vXZ;\n`;
  function groundMat(tex) {
    if (D && D.winter) return winterMat(noise, uT, uP); if (D && D.night) return nightMat(noise, uT, uP); if (D && D.forest) return forestMat(noise, uT, uP); if (D && D.coast) return coastMat(noise, uT, uP); if (D && D.place) return placeMat(tex, noise, uT, uP);
    const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.94, metalness: 0, envMapIntensity: 0.35 });
    m.onBeforeCompile = s => {
      s.uniforms.uN = { value: noise }; s.uniforms.uT = uT; s.uniforms.uScene = uScene; s.uniforms.uRow = uRow;
      s.vertexShader = 'attribute vec4 aF; attribute vec4 aR;\n' + HEAD + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vF = aF; vR = aR; vXZ = position.xz;');
      s.fragmentShader = HEAD + `uniform sampler2D uN; uniform vec4 uScene; uniform float uRow, uT;
#define STYLE ${STYLE}
${arr('UP', UP)} ${arr('DN', DOWN)}
const vec3 ROCK[8]=vec3[8](${LOOK.rock.map(vec).join(',')});
vec3 gN; float gP; int gK; /* gK: 0 red rock, 1 salt, 2 the mountain, 3 basalt */
float rnd2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
/* the middle of the six-sided cell round p (s px across), and how far p is from its edge */
vec3 hexAt(vec2 p, float s){ vec2 r = vec2(1., 1.7320508) * s, h = r * .5, a = mod(p, r) - h, b = mod(p - h, r) - h, g = dot(a, a) < dot(b, b) ? a : b; vec2 q = abs(g); return vec3(p - g, s * .5 - max(q.x, dot(q, vec2(.5, .8660254)))); }
vec3 tint(vec3 k){ float l = dot(k, vec3(.35, .55, .1));
  if (gK == 1) return mix(vec3(.62, .47, .29), vec3(.95, .84, .62), smoothstep(.03, .4, l));
  if (gK == 2) return mix(k, l * vec3(1.75, 1.2, .55), .72);
  if (gK == 3) return l * vec3(.62, .60, .48) + .008;
  return k; }
vec3 layers(float h, float wob){ float t = (h + 74. + wob) * .23; int i = int(mod(floor(t), 8.)); float e = fract(t); vec3 k = tint(ROCK[i]); if (STYLE == 3) return mix(tint(ROCK[0]), tint(ROCK[4]), .5 + .5 * sin(floor(t * .5) * 2.1)); return STYLE == 2 ? mix(k, tint(ROCK[int(mod(floor(t) + 1., 8.))]), smoothstep(.55, 1., e)) : k * (e < .12 ? .74 : 1.); }
vec3 ground(vec3 painted){
  vec2 XZ = vXZ; vec4 A = vF, B = vR; if (STYLE == 1) { XZ = floor(vXZ * .5) * 2. + 1.; vec2 o = XZ - vXZ; A.x += dot(vF.yz, o); if (vF.x > .012) A.x = max(A.x, .013); if (vF.x < -.012) A.x = min(A.x, -.013); if (abs(vF.x) <= .012) A.x = 0.; B.x += o.x; B.y += o.x; }
  vec3 n1 = texture2D(uN, XZ / 230.).rgb, n2 = texture2D(uN, XZ / 61.).rgb; float row = uRow - XZ.y + (n1.r - .5) * 44.;
  gK = uScene.w <= 0. ? 0 : row < uScene.x ? 1 : row < uScene.y ? 2 : row < uScene.z ? 0 : row < uScene.w ? 3 : 0;
  vec3 INKC = STYLE == 2 ? tint(ROCK[0]) * .55 : STYLE == 3 ? vec3(.05, .035, .06) * vec3(1., .9, .6) : ${vec(LOOK.ink)}; float inkW = STYLE == 1 ? 2.1 : STYLE == 2 ? .5 : STYLE == 3 ? .01 : 1.25;
  float f = A.x, g = max(length(A.yz), .004), a = abs(f);
  if (gK == 3 && f > .012) { vec3 hx = hexAt(XZ, 7.); float fc = f + dot(A.yz, hx.xy - XZ) + (rnd2(floor(hx.xy)) - .5) * .5; f = max(fc, .02); a = f; } /* (columns: every one has one height) */
  float up = step(0., f), R = mix(${glf(DROP)}, ${glf(RISER)}, up), fr, h, slope = 0.; int i = int(floor(a)); i = f < 0. ? min(i, ${DOWN.length - 2}) : min(i, ${UP.length - 2});
  fr = a - float(i); float h0 = f < 0. ? DN[i] : UP[i], h1 = f < 0. ? DN[i + 1] : UP[i + 1], t = clamp(fr / R, 0., 1.); h = mix(h0, h1, t);
  bool open = a < .012, face = !open && fr < R; vec3 col;
  float lip = (fr - R) / g, toe = (1. - fr) / g;                     /* px past the edge of this step; px to the foot of the next */
  gN = vec3(0., 1., 0.);
  /* the open sand: broad dunes with a crisp crest, a shade lighter and darker */
  float w = XZ.y * .021 + XZ.x * .008 + n1.r * 2.1, q = fract(w), dune = smoothstep(0., .62, q) * (1. - smoothstep(.62, 1., q));
  vec3 s0 = ${vec(LOOK.sand[0])}, s1 = ${vec(LOOK.sand[1])}; if (gK == 1) { s0 = vec3(.80, .71, .43); s1 = vec3(.61, .52, .29); } else if (gK == 2) { s0 = vec3(.70, .50, .24); s1 = vec3(.50, .33, .145); } else if (gK == 3) { s0 = vec3(.43, .37, .20); s1 = vec3(.27, .235, .13); }
  vec3 sand = STYLE == 3 ? s0 * (.92 + .16 * step(.42, dune)) : STYLE == 2 ? mix(s1, s0, .25 + .75 * smoothstep(.1, .9, dune * .7 + n1.g * .5)) : mix(s1, s0, .3 + .7 * dune); if (STYLE < 2) sand *= .97 + .06 * step(.55, n2.g);
  if (gK == 1) { vec3 c = hexAt(XZ + (n2.rg - .5) * 9., 26.); if (open) sand *= mix(1., .8, 1. - smoothstep(.5, 1.1, c.z)); sand *= .96 + .07 * rnd2(floor(c.xy)); } /* the salt cracks into plates */
  if (gK == 3 && open) { vec3 c = hexAt(XZ, 7.); float on = smoothstep(16., 5., B.z + (n1.g - .5) * 14.); sand = mix(sand, vec3(.15, .14, .085) * (.8 + .5 * rnd2(floor(c.xy))) * mix(.45, 1., smoothstep(.3, .9, c.z)), step(.5, on)); } /* paved with broken columns at the foot */
  if (open || f > 0. && i == 0 && face && fr < .03) {
    float foot = B.z; sand *= mix(.66, 1., smoothstep(0., 7., foot + (n2.g - .5) * 5.));
    if (gK != 1 && STYLE != 3) { float d = mix(-.06, .13, smoothstep(.56, .7, q)) * smoothstep(0., .12, q) * (1. - smoothstep(.85, 1., q)); gN = normalize(vec3(d * .4, 1., d)); }
    /* the track: packed earth, two ruts */
    float r = abs(B.x) + (n2.b - .5) * 1.4; vec3 dirt = s1 * .74; col = mix(sand, dirt, 1. - smoothstep(4.6, 5.4, r)); col = mix(col, dirt * .62, (1. - smoothstep(.55, .95, abs(abs(B.x) - 2.7))) * .8);
    /* the railway's bed */
    r = abs(B.y) + (n2.b - .5) * 1.2; col = mix(col, ${vec(LOOK.ink)} * 1.6, 1. - smoothstep(6.6, 7.2, r)); col = mix(col, vec3(.27, .235, .205) * (.8 + .5 * n2.b), 1. - smoothstep(5.8, 6.2, r));
    /* the oasis: a dark bank, a meadow, a pool */
    float gr = B.w; vec3 grass = mix(vec3(.13, .24, .045), vec3(.22, .36, .07), step(.5, n2.g)); col = mix(col, grass * .5, smoothstep(.02, .1, gr)); col = mix(col, grass, smoothstep(.3, .42, gr)); col = mix(col, vec3(.75, .62, .36), smoothstep(1.02, 1.1, gr)); col = mix(col, vec3(.02, .3, .33), smoothstep(1.3, 1.38, gr)); col = mix(col, vec3(.05, .5, .5), smoothstep(1.7, 1.78, gr));
    if (gr > .1) gN = vec3(0., 1., 0.);
  } else if (gK == 3 && f > 0.) {
    /* basalt: the tops of the columns, each a shade of its own, the higher the lighter; where the next one north stands higher its fluted side shows */
    vec3 hx = hexAt(XZ, 7.), nx = hexAt(XZ + vec2(0., -4.4), 7.); float fn = A.x + dot(A.yz, nx.xy - XZ) + (rnd2(floor(nx.xy)) - .5) * .5, lv = floor(f * 2.4), ln = floor(max(fn, .02) * 2.4), id = rnd2(floor(hx.xy) + 3.);
    vec3 base = vec3(.135, .13, .078); col = base * (.75 + .34 * lv / 2. + .35 * id); if (id > .86) col = mix(col, s0 * .8, .45); /* (sand lies on some) */
    col *= mix(.35, 1., smoothstep(.25, STYLE == 2 ? 1.6 : .85, hx.z)); if (hx.z > .85 && hx.z < 1.7 && XZ.x < hx.x) col *= 1.35;
    if (ln > lv) { float u = (XZ.x - nx.x) / 3.5; col = base * (u < -.33 ? .95 : u < .33 ? .55 : .28) * (STYLE == 3 ? 1.3 : 1.); }
  } else if (face) {
    /* the rock face: its layers, streaks down it, darker to its foot */
    float s = (h1 - h0) / R * g; s = min(s, 2.2); gN = normalize(vec3(-sign(f) * s * A.y / g * sign(h1 - h0) * 1., 1., -sign(f) * s * A.z / g * sign(h1 - h0)));
    if (f < 0.) gN = normalize(vec3(s * A.y / g * -1., 1., s * A.z / g * -1.));
    if (STYLE == 1) { vec3 k = hexAt(XZ + (n1.rg - .5) * 20., 11.); float r = rnd2(floor(k.xy)); gN = normalize(gN + vec3(r - .5, 0., rnd2(floor(k.xy) + 9.) - .5) * 2.2); } /* (hewn: every facet turned its own way) */
    col = layers(h, STYLE == 3 ? 0. : (n1.g - .5) * 5.); if (STYLE < 2) col *= .86 + .28 * step(.5, n2.b); if (STYLE == 2) col *= .82 + .36 * smoothstep(.3, .7, texture2D(uN, vec2(dot(XZ, vec2(-A.z, A.y) / g) / 40., h / 160.)).g);
    float ft = f < 0. ? 1. - t : t; col *= STYLE == 3 ? mix(.42, 1.15, ft) : mix(.62, 1., smoothstep(0., .45, ft));
    if (gK == 1) col *= .8 + .3 * step(.45, texture2D(uN, vec2(dot(XZ, vec2(-A.z, A.y) / g) / 22., .3)).b); /* (dripstone) */
    if (f > 0. && lip > -inkW) col = INKC; if (f < 0. && fr / g < inkW) col = INKC;
  } else {
    /* a step's top: worn rock, sand blown over it, a crack here and there, the bright bevel along its edge */
    vec3 top = tint(mix(${vec(LOOK.step[0])}, ${vec(LOOK.step[1])}, fract(float(i) * .5 + .25) + (f < 0. ? -.3 : 0.))); if (STYLE == 3) top = tint(mix(ROCK[2], ROCK[7], float(i) * .28)); col = STYLE == 3 ? top : mix(top, sand, STYLE == 2 ? smoothstep(.35, .7, n1.g) * .7 : smoothstep(.5, .54, n1.g) * .75); if (STYLE < 2) col *= .93 + .14 * step(.5, n2.g);
    float cr = abs(n1.r - .5) + abs(n2.g - .5) * .16; if (STYLE < 2 && gK != 1) col *= 1. - .42 * (1. - smoothstep(.006, .012, cr));
    if (gK == 1 && f > 0.) { /* a salt terrace: a white rim, behind it a pool, deeper away from the rim */
      float pool = smoothstep(2.2, 3., lip + (n2.g - .5) * 1.4) * smoothstep(.8, 1.8, toe) * step(.34, n1.b * .5 + n1.g * .6); vec3 wat = mix(vec3(.30, .74, .70), vec3(.03, .42, .50), smoothstep(2., 12., lip)); wat *= .93 + .14 * step(.55, texture2D(uN, XZ / vec2(70., 23.)).b);
      col = mix(vec3(.90, .79, .57), wat, pool); }
    else if (f > 0.) { col = mix(col, min(top * 1.5 + .06, vec3(1.)), 1. - smoothstep(1.1, 1.7, lip)); col *= mix(.6, 1., smoothstep(0., 5., toe)); }
    else { col = mix(col, min(top * 1.35, vec3(1.)), 1. - smoothstep(.9, 1.4, toe)); col *= mix(.55, 1., smoothstep(0., 4., lip)); }
  }
  if (gK == 2 || gK == 1) { float d = smoothstep(4., 74., 2. - h); col = mix(col * mix(1., .8, d), STYLE == 3 ? vec3(.62, .44, .25) : vec3(.36, .40, .27), d * (STYLE == 3 ? .85 : .68));
    float m = texture2D(uN, vec2(XZ.x / 340. + uT * .006, XZ.y / 190.)).r * .65 + texture2D(uN, vec2(XZ.x / 120. + uT * .014, XZ.y / 74. + .3)).r * .35; m = STYLE == 3 ? step(.5, m) * .8 : STYLE == 1 ? step(.5, m) * .55 + step(.6, m) * .25 : smoothstep(.42, .7, m); col = mix(col, vec3(.80, .78, .46), m * smoothstep(16., 46., 2. - h) * .85); gN = normalize(mix(gN, vec3(0., 1., 0.), d)); } /* far down beside the mountain the air is thick */
  else col *= mix(vec3(1.), vec3(.44, .3, .1), smoothstep(0., 14., 2. - h));   /* deep in the gorge it is dark, and a warm brown: the sky's blue on red rock would turn it violet */
  gP = smoothstep(.25, .75, A.w); gN = normalize(mix(gN, vec3(0., 1., 0.), gP)); 
  if (gK == 1 || gK == 3) painted = mix(painted, sand, smoothstep(.13, .06, distance(normalize(painted + .001), normalize(vec3(.72, .47, .2))))); /* (the painted things' own patch of yellow sand takes the scene's) */
  return mix(col, painted, gP);
}
` + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb = ground(texture2D(map, vMapUv).rgb);')
        .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize((viewMatrix * vec4(gN, 0.)).xyz); vec3 nonPerturbedNormal = normal;')
        .replace('#include <opaque_fragment>', `#include <opaque_fragment>
#if STYLE == 1
{ vec2 P = floor(vXZ * .5); float b = mod(P.x + P.y, 2.) * .5 + mod(P.y, 2.) * .25; vec3 c = sqrt(max(gl_FragColor.rgb, 0.)); float l = max(max(c.r, c.g), c.b) + .001, q = floor(l * 6. + .38 + b * .34) / 6.; c *= max(q, .1) / l; float m = dot(c, vec3(.33)); c = mix(vec3(m), c, 1.3); gl_FragColor.rgb = max(c * c, 0.); } /* (six tones and a checker of two pixels between them) */
#elif STYLE == 2
{ vec3 c = gl_FragColor.rgb; vec2 u = vXZ + (texture2D(uN, vXZ / 47.).rg - .5) * 26.; float br = texture2D(uN, vec2(u.x / 95., u.y / 24.)).g * .6 + texture2D(uN, vec2(u.x / 30., u.y / 60.)).r * .4; c *= mix(.92, .72, step(.02, abs(vF.x))) + mix(.15, .54, step(.02, abs(vF.x))) * smoothstep(.3, .7, br);
  float l = dot(c, vec3(.3, .55, .15)); c = mix(vec3(l), c, 1.28); c = mix(c * vec3(.45, .92, 1.0) + vec3(0., .012, .02), c * vec3(1.2, 1.03, .74), smoothstep(.04, .34, l)); gl_FragColor.rgb = max(c, 0.); } /* (brush strokes; warm light, cool green shade) */
#elif STYLE == 3
{ vec3 c = gl_FragColor.rgb; float l = sqrt(dot(c, vec3(.3, .55, .15))) + .001, q = (floor(l * 5.) + smoothstep(.0, .12, fract(l * 5.))) / 5. + .02; q = min(q, .80 + .02 * smoothstep(.9, 1.1, l)); vec3 k = c * pow(q / l, 2.);
  float m = dot(k, vec3(.3, .55, .15)); k = mix(vec3(m), k, 1.65); k = mix(vec3(.018, .06, .07), k, smoothstep(.0, .16, m)); gl_FragColor.rgb = max(k, 0.); } /* (five flat tones, the darkest a deep green blue) */
#endif`);
    };
    m.customProgramCacheKey = () => 'canyon-' + lookName + STYLE; return m;
  }

  /* ================= the field, read at a place of the world (x across, wy down the screen) */
  const rowOf = wy => { let r = planY0 - wy; const lp = D.night ? NLOOP : LOOP; if (D.place && (!D.coast || D.night) && r > F.y1) r = F.y1 - lp + (r - F.y1) % lp; return (r - F.y0) / 2; };
  function at(a, x, wy) { if (x < 0) x = -x; if (x > W) x = 2 * W - x; const i = clamp(x / 2, 0, F.w - 1.001), j = clamp(rowOf(wy), 0, F.h - 1.001), I = i | 0, J = j | 0, u = i - I, v = j - J, o = J * F.w + I; return (a[o] * (1 - u) + a[o + 1] * u) * (1 - v) + (a[o + F.w] * (1 - u) + a[o + F.w + 1] * u) * v; }
  const DECK = 2.8, uP = { uA: { value: null }, uB: { value: null }, uC: { value: null }, uL: { value: null }, uE: { value: null }, uMap: { value: new THREE.Vector4() }, uPlaces: { value: new THREE.Vector4() }, uEnd: { value: new THREE.Vector2() } }, heightAt = (x, wy) => { const f = at(F.f, x, wy); return D.place ? f : heightOf(f); }; let maps = []; /* (a place's field is its heights: F.f = F.H) */
  function start(PL) { plan = PL && PL.plan; D = plan && plan.land3; F = null; last = null; things = null; pits.length = 0; dug.clear(); if (!D) return; if (D.places) uP.uPlaces.value.set(...D.places); planY0 = PL.planY0; uRow.value = planY0; if (D.scenes) uScene.value.set(...D.scenes); else uScene.value.set(0, 0, 0, 0); for (const t of maps) t.dispose(); maps = []; if (D.night) { F = nightField(plan, c.K()); F.f = F.H; warmTrees(plan, (x, y) => at(F.wood, x, planY0 - y)); maps = nightTextures(F); for (const [i, k] of ['uA', 'uB', 'uC', 'uL', 'uE'].entries()) uP[k].value = maps[i]; uP.uMap.value.set(planY0, F.y0, F.w, F.h); uP.uEnd.value.set(F.y1, NLOOP); D.y1 = 1e9; } else if (D.coast) { F = (D.winter ? winterField : D.forest ? forestField : coastField)(plan, c.K()); F.f = F.H; if (!D.forest && !D.winter) warmTrees(plan, (x, y) => at(F.wood, x, planY0 - y)); maps = coastTextures(F); for (const [i, k] of ['uA', 'uB', 'uC', 'uL'].entries()) uP[k].value = maps[i] || null; uP.uMap.value.set(planY0, F.y0, F.w, F.h); } else if (D.place) { F = placeField(plan, c.K()); F.f = F.H; maps = placeTextures(F); for (const [i, k] of ['uA', 'uB', 'uC'].entries()) uP[k].value = maps[i]; uP.uMap.value.set(planY0, F.y0, F.w, F.h); uP.uEnd.value.set(F.y1, LOOP); D.y1 = 1e9; } else F = fieldOf(plan, c.K()); }
  const chunkIn = p => !!F && inRows(planY0 + p * CH) && inRows(planY0 + p * CH - CH + 1), inRows = y => y >= D.y0 && y <= D.y1;
  const seaAt = (x, wy) => !F || !D.coast && !D.night ? null : D.night ? at(F.dSea, x, wy) <= 0 : D.winter ? at(F.dR, x, wy) <= 0 && planY0 - wy < D.shore.y : D.forest ? at(F.dS, x, wy) <= 0 : null;
  /* the heights the vehicles, houses and blasts stand on: main.js's net of a chunk (2 px), h: the older look's, which the ends of the stretch fade into */
  function heights(p, h, GW) {
    const out = new Float32Array(h.length), wy0 = -p * CH;
    for (let j = 0; j <= 32; j++) { const wy = wy0 + j * 2, kr = inLand(D, planY0 - wy); for (let i = 0; i < GW; i++) { const x = Math.min(W - 1, i * 2), k = kr * dry(x, wy), f = at(F.f, x, wy), deck = f < 0 && !seaAt(x, wy) && (Math.abs(at(F.road, x, wy)) < 6.5 || Math.abs(at(F.rail, x, wy)) < 11); out[j * GW + i] = (deck ? DECK : D.place ? f : heightOf(f)) * k + h[j * GW + i] * (1 - k); } }
    return out;
  }
  const dry = (x, wy) => D.forest || D.smooth ? 1 : D.place ? ss(4, 14, at(F.dS, x, wy)) : 1; /* (by the sea the game's own shore) */
  /* the net's columns: S px apart over the world, 16 beyond its edges (mirrored land, seen at most in a corner of the picture) */
  const columns = S => { const L = []; for (let x = -XPAD; x < 0; x += 16) L.push(x); for (let x = 0; x <= W; x += S) L.push(x); for (let x = W + 16; x <= W + XPAD; x += 16) L.push(x); return L; };
  /* the stretches that need a finer net (a chunk's first row given): one, or several (level 1) */
  const fine = row => (D.fines || (D.fine ? [D.fine] : [])).some(([a, b]) => row > a && row - CH < b);
  function* groundSteps(p, old, GW) { /* (in parts, a part a frame: main.js, chunkSteps) */
    const wy0 = -p * CH, row = planY0 - wy0, near = dug.has(p) || (D.place ? fine(row) : D.scenes && row > D.scenes[0] - 20 && row - CH < D.scenes[1] || D.ravine && planY0 - wy0 > D.ravine.y0 - 50 && planY0 - wy0 - CH < D.ravine.y1 + 50), S = near ? 2 : 4, xs = columns(S), ni = xs.length, nj = CH / S + 1, N = ni * nj, pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), uv = new Float32Array(N * 2), aF = new Float32Array(N * 4), aR = new Float32Array(N * 4), idx = N > 65535 ? new Uint32Array((ni - 1) * (nj - 1) * 6) : new Uint16Array((ni - 1) * (nj - 1) * 6);
    for (let j = 0; j < nj; j++) { if (j && j % (S === 2 ? 8 : 9) === 0) yield; const wy = wy0 + j * S, kr = inLand(D, planY0 - wy); for (let i = 0; i < ni; i++) {
      const x = xs[i], q = j * ni + i, m = x < 0 ? -x : x > W ? 2 * W - x : x, k = kr * dry(m, wy), sg = x < 0 || x > W ? -1 : 1, f = at(F.f, m, wy), oh = old[clamp(Math.round((wy - wy0) / 2), 0, 32) * GW + clamp(Math.round(m / 2), 0, GW - 1)];
      pos[q * 3] = X3(x); pos[q * 3 + 1] = (D.place ? (D.flank && planY0 - wy > D.flankFrom && sg < 0 ? Math.min(f, at(F.f, x < 0 ? 0 : W, wy)) : f) : heightOf(f)) * k + oh * (1 - k) - (D.flank && (x < 0 || x > W) ? D.flank(x < 0 ? -x : x - W, planY0 - wy) : 0); pos[q * 3 + 2] = wy; nor[q * 3 + 1] = 1; uv[q * 2] = x / W; uv[q * 2 + 1] = 1 - (j * S) / CH;
      aF[q * 4] = f; aF[q * 4 + 1] = sg * (at(F.f, m + 2, wy) - at(F.f, m - 2, wy)) / 4; aF[q * 4 + 2] = (at(F.f, m, wy + 2) - at(F.f, m, wy - 2)) / 4; aF[q * 4 + 3] = at(F.paint, m, wy);
      aR[q * 4] = at(F.road, m, wy); aR[q * 4 + 1] = at(F.rail, m, wy); if (!D.place) { aR[q * 4 + 2] = Math.min(40, at(F.foot, m, wy)); aR[q * 4 + 3] = at(F.green, m, wy); } } }
    if (S === 2) for (const j of [0, nj - 1]) for (let i = 1; i < ni - 1; i++) if (xs[i] % 4) { const q = j * ni + i; pos[q * 3 + 1] = (pos[q * 3 - 2] + pos[q * 3 + 4]) / 2; } /* (its edge fits the coarser net beside it) */
    const made = () => { const g = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['aF', aF, 4], ['aR', aR, 4]]) g.setAttribute(n, new THREE.BufferAttribute(a, s)); g.computeBoundingSphere(); return g; };
    if (D.place) { yield; const I = yield* placeNet(pos, aR, ni, nj, S), g = made(); yield; if (casts(p)) withShadow(g, pos, I, look().sun.slice(2), THREE.BufferAttribute, D.winter ? 0.5 : undefined); else g.setIndex(I); return g; }
    yield; let o = 0; for (let j = 0; j < nj - 1; j++) for (let i = 0; i < ni - 1; i++) { const a = j * ni + i, b = a + 1, d = a + ni, e = d + 1; if (Math.abs(pos[a * 3 + 1] - pos[e * 3 + 1]) < Math.abs(pos[b * 3 + 1] - pos[d * 3 + 1])) { idx.set([a, d, e, a, e, b], o); } else idx.set([a, d, b, b, d, e], o); o += 6; }
    const g = made(); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
  }
  /* a place's net (net.js): its light and paint come from textures, so it may be coarse wherever it is flat and still look the same. Gives back its triangles. Two chunks that meet leave out the same points of the row they share, and
     what is left out there is put on the straight line between its neighbours, whatever each side does with it: no gap */
  function* placeNet(pos, aR, ni, nj, S) {
    const T = nj - 1, e = XPAD / 16, n = W / S + 1, at = (i, j) => j * ni + e + i, Y = q => pos[q * 3 + 1], low = D.coast && !D.forest && !D.winter, rail = !D.coast || D.night ? 0.4 : D.forest || D.winter ? 0 : 0.08;
    const high = (a, b, m) => { const h = Y(m); return Math.abs((Y(a) + Y(b)) / 2 - h) / (low && Math.abs(h) < 2.5 ? 0.05 : 0.18); }; /* (finer at the water's edge: the sea cuts it there) */
    /* (px to the road and the rails: exact near them. Where a line of rails ends and the next begins the number jumps from one side to the other: there too, or a road would be painted across the jump) */
    const line = (a, b, m, k, t) => { const u = aR[a * 4 + k], v = aR[b * 4 + k], w = aR[m * 4 + k]; return t !== 0.08 && (Math.min(u, v, w) > 14 || Math.max(u, v, w) < -14) ? 0 : Math.abs((u + v) / 2 - w) / t; };
    for (const j of [0, T]) for (let s = T / 2; s >= 1; s /= 2) for (let i = s; i < n; i += 2 * s) { const a = at(i - s, j), b = at(i + s, j), m = at(i, j); if (high(a, b, m) <= 1) pos[m * 3 + 1] = (Y(a) + Y(b)) / 2; }
    /* beyond the map's edges: as few rows as its heights allow, joined to the net at the edge */
    const step = c0 => { for (let r = T; r > 1; r /= 2) { let ok = true; for (let i = c0; ok && i < c0 + e; i++) for (let j = 0; ok && j < T; j += r) for (let k = 1; k < r; k++) if (Math.abs(Y((j + k) * ni + i) - Y(j * ni + i) - (Y((j + r) * ni + i) - Y(j * ni + i)) * k / r) > 1) { ok = false; break; } if (ok) return r; } return 1; }, rs = [step(0), step(ni - e)];
    yield; const need = netNeed(n, nj, (a, b, m) => { const q = v => (v / n | 0) * ni + e + v % n, i = m % n, j = m / n | 0; if (i === 0 && j % rs[0] === 0 || i === n - 1 && j % rs[1] === 0) return 2; a = q(a); b = q(b); m = q(m); return Math.max(high(a, b, m), line(a, b, m, 0, 0.4), rail ? line(a, b, m, 1, rail) : 0); });
    yield; const I = netIndex(n, nj, need); for (let t = 0; t < I.length; t++) I[t] = at(I[t] % n, I[t] / n | 0);
    for (const sd of [0, 1]) { const r = rs[sd], col = k => sd ? ni - 1 - e + k : e - k, up = (a, b, c) => sd ? I.push(a, b, c) : I.push(a, c, b); /* (col 0: the map's edge) */
      for (let j = 0; j < T; j += r) { const U = col(1) + j * ni, V = col(1) + (j + r) * ni; let was = at(sd ? n - 1 : 0, j); up(U, was, V); for (let k = 1; k <= r; k++) if (need[(j + k) * n + (sd ? n - 1 : 0)]) { const q = at(sd ? n - 1 : 0, j + k); up(V, was, q); was = q; }
        for (let k = 1; k < e; k++) { const a = col(k) + j * ni, b = col(k + 1) + j * ni, c = a + r * ni, d = b + r * ni; up(a, d, b); up(a, c, d); } } }
    return I;
  }
  /* a mesh that stands still: into the shadow map go only its faces turned from the sun */
  const still = g => { if (!D || !g.attributes.position.count) return g; const P = g.attributes.position.array, n = P.length / 3, I = new Uint32Array(n); for (let i = 0; i < n; i++) I[i] = i; return withShadow(g, P, I, look().sun.slice(2), THREE.BufferAttribute, D.winter ? 0.5 : undefined); };

  /* ================= props: everything small on a chunk in one mesh, plate by plate */
  const PART = 4000 /* (points: what is made of them in one frame) */, INK = lin(LOOK.ink), LAY = LOOK.rock.map(lin), layer = (h, wob = 0) => LAY[((Math.floor((h + 44 + wob) * 0.23) % 8) + 8) % 8], BUSH = lin(LOOK.bush), mul = (k, f) => [k[0] * f, k[1] * f, k[2] * f];
  class Plates { constructor() { this.p = []; this.c = []; }
    get n() { return this.p.length; }
    tri(a, b, d, k) { this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], d[0], d[1], d[2]); this.c.push(k[0], k[1], k[2], k[0], k[1], k[2], k[0], k[1], k[2]); }
    quad(a, b, d, e, k) { this.tri(a, b, d, k); this.tri(a, d, e, k); }
    /* a box between two corners; its top a little lighter */
    box(x0, y0, z0, x1, y1, z1, k, top = mul(k, 1.25)) { const P = (x, y, z) => [x, y, z]; this.quad(P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0), top); this.quad(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), k); this.quad(P(x1, y0, z1), P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), k); this.quad(P(x1, y0, z0), P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0), k); this.quad(P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0), k); }
    /* rings of [height, radius, colour] round (x, z), n sides, uneven by `u`; the top closed; ink: a dark skirt at the foot */
    turn(x, z, rings, n, seed, u = 0.18, sx = 1) { const pt = (r, i) => { const a = -(i % n) * TAU / n + seed, k = r[1] * (1 + u * Math.sin((i % n) * 2.7 + seed * 9)); return [x + Math.cos(a) * k * sx, r[0], z + Math.sin(a) * k]; }; for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < n; i++) this.quad(pt(rings[j], i), pt(rings[j], i + 1), pt(rings[j + 1], i + 1), pt(rings[j + 1], i), rings[j + 1][2]); const t = rings[rings.length - 1]; for (let i = 0; i < n; i++) this.tri(pt(t, i), pt(t, i + 1), [x, t[0] + (t[3] || 0), z], t[2]); }
    geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals(); return g; } }
  /* the scene a row lies in (0 red rock, 1 salt, 2 the mountain, 3 basalt), and its colour for a stone */
  const sceneAt = wy => { const r = planY0 - wy, S = D && D.scenes; return !S ? 0 : r < S[0] ? 1 : r < S[1] ? 2 : r < S[2] ? 0 : r < S[3] ? 3 : 0; };
  const stone = (h, wy, wob) => { const k = layer(h, wob), l = k[0] * 0.35 + k[1] * 0.55 + k[2] * 0.1, q = sceneAt(wy); return q === 1 ? [0.5 + l, 0.45 + l * 0.9, 0.36 + l * 0.7] : q === 2 ? [l * 1.7, l * 1.2, l * 0.6] : q === 3 ? [l * 0.5, l * 0.58, l * 0.56] : k; };
  const boulder = (T, x, wy, y, r, s) => T.turn(X3(x), wy, [[y - 1, r * 1.22, INK], [y + 0.25, r * 1.2, INK], [y + 0.3, r, mul(stone(y + s * 9, wy), 0.8)], [y + r * 0.8, r * 0.86, mul(stone(y + s * 9, wy), 1)], [y + r * 1.15, r * 0.45, mul(stone(y + s * 9 + 3, wy), 1.2)]], 6, s * 6);
  /* a rock needle: hard layers stand out, soft ones are worn back, a flat cap on top */
  const needle = (T, x, wy, y, ht, r, s) => { const R = [[y - 1, r * 1.5, INK], [y + 0.3, r * 1.45, INK], [y + 0.4, r * 1.2, stone(y, wy)]], n = Math.max(3, Math.round(ht / 2.6)); for (let i = 1; i < n; i++) { const h = y + ht * i / n; R.push([h, r * (i % 2 ? 0.72 : 0.98) * (1 - 0.25 * i / n), stone(h, wy)]); } R.push([y + ht - 1.6, r * 1.12, INK], [y + ht, r * 1.02, stone(9, wy)]); T.turn(X3(x), wy, R, 7, s * 6, 0.12); };
  const bush = (T, x, wy, y, r, s) => { T.turn(X3(x), wy, [[y - 0.5, r * 1.15, mul(INK, 1)], [y + 0.3, r * 1.1, mul(BUSH, 0.45)], [y + r * 0.7, r * 0.8, mul(BUSH, 0.8)], [y + r * 1.05, r * 0.35, mul(BUSH, 1.25)]], 6, s * 6, 0.3); };
  const palm = (T, x, wy, y, r, s) => { const X = X3(x), ht = 6.5 + s * 4, lx = (s - 0.5) * 3, G = [0.1, 0.27, 0.05], tx = X + lx, tz = wy + (0.5 - s) * 2, ty = y + ht; T.turn(X + lx / 2, wy, [[y - 0.5, 0.8, INK], [ty, 0.45, [0.3, 0.17, 0.08]]], 4, 0, 0);
    for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + s * 6, ca = Math.cos(a), sa = Math.sin(a), L = r * (1.55 + 0.3 * ((i * 5) % 3)), wd = r * 0.34, m = [tx + ca * L * 0.5, ty + 1.1, tz + sa * L * 0.5], e = [tx + ca * L, ty - 1.6, tz + sa * L], l = [m[0] - sa * wd, ty + 0.4, m[2] + ca * wd], q = [m[0] + sa * wd, ty + 0.4, m[2] - ca * wd], o = [tx, ty + 0.9, tz], k = mul(G, 0.85 + 0.5 * (i % 2));
      T.tri(o, l, m, k); T.tri(l, e, m, k); T.tri(o, m, q, mul(k, 1.5)); T.tri(m, e, q, mul(k, 1.5)); } };
  /* a natural arch: a bow of layered rock on two feet, across x (seen from above: a bridge of stone with its long shadow) */
  function arch(T, A) {
    const n = 16, TOPC = lin(LOOK.step[1]), sec = i => { const t = i / n, a = Math.PI * t, s = Math.sin(a), w = 11.5 - 4.8 * s, th = 7 - 2.2 * s, y = -2 + s ** 0.6 * (A.top - th + 2), x = X3(A.x) + 5 * Math.sin(t * 3.1 - 0.4), z = planY0 - A.y - Math.cos(a) * A.half; return { x, z, y, w, th }; };
    const P = (q, u, h, o = 0) => [q.x + u * q.w + Math.sign(u) * o, q.y + h * q.th, q.z];
    for (let i = 0; i < n; i++) { const a = sec(i), b = sec(i + 1), y = (a.y + b.y) / 2 + 3, k = layer(y), t = mul(TOPC, 1.15);
      T.quad(P(a, -0.62, 1), P(b, -0.62, 1), P(b, 0.62, 1), P(a, 0.62, 1), i % 5 === 3 ? mul(t, 0.8) : t); /* the walkway on top */
      T.quad(P(a, 0.62, 1), P(b, 0.62, 1), P(b, 1, 0.55), P(a, 1, 0.55), mul(k, 0.95)); T.quad(P(b, -0.62, 1), P(a, -0.62, 1), P(a, -1, 0.55), P(b, -1, 0.55), mul(k, 1.3)); /* its bevelled shoulders */
      T.quad(P(a, 1, 0.55), P(b, 1, 0.55), P(b, 0.8, 0), P(a, 0.8, 0), mul(k, 0.6)); T.quad(P(b, -1, 0.55), P(a, -1, 0.55), P(a, -0.8, 0), P(b, -0.8, 0), mul(k, 0.8));
      T.quad(P(a, 1, 0.3, 1.3), P(b, 1, 0.3, 1.3), P(b, -1, 0.3, 1.3), P(a, -1, 0.3, 1.3), INK); } } /* (its outline: a dark strip a little wider, under it) */

  /* a small house at the oasis (village.js builds it) */
  const house = (T, o, wy, y) => villageHouse(T, { x: X3(o.x), z: wy, w: o.w, d: o.d, y, h: o.h * 0.85, seed: Math.floor(h2(o.x, o.y, 9) * 1e6), wash: h2(o.x, o.y, 10) < 0.6 ? 0 : 1, age: 0.25, dome: o.dome, court: false });
  /* the plan's buildings, a chunk's together (sites.js): { x0, wy0, w, h, ht, y, it, fell, gun } */
  /* one of them: its numbers are kept, and made anew only when it has changed (a hit, new ground under it) */
  const piece = b => { const key = [b.fell, b.hurt && b.it.dmg < 1, b.it.dmg, b.y, b.ht].join(), old = b.plates; if (old && old.key === key) return old; const T = new Plates(), f = plan && plan.fort; (D && D.night ? nightBuilding : D && D.coast && !(D.isles && /^(Hangar|Control tower)$/.test(b.it.label || '')) ? coastBuilding : siteBuilding)(T, { x: X3(b.x0 + b.w / 2), z: b.wy0 + b.h / 2, w: b.w, d: b.h, y: b.y, H: b.ht, it: b.hurt && b.it.dmg < 1 ? { ...b.it, dmg: 1 } : b.it, fell: b.fell, gun: b.gun, rich: !!(D && (D.coast || D.night) && !D.forest), cx: f ? X3(f.x) : 0, cz: f ? planY0 - f.y : 0 }); const g = D && D.winter ? snowOn(T.geo()) : T.geo(), A = g.attributes, n = T.n / 3, I = new Uint32Array(n); for (let i = 0; i < n; i++) I[i] = i;
    return b.plates = { key, n, p: A.position.array, m: A.normal.array, c: A.color.array, dark: D && n ? sunward(A.position.array, I, look().sun.slice(2), D.winter ? 0.5 : undefined) : [] }; };
  const buildings = list => { let n = 0, s = 0; const L = list.map(piece); for (const q of L) { n += q.n; s += q.dark.length; } const P = new Float32Array(n * 3), M = new Float32Array(n * 3), C = new Float32Array(n * 3), I = new Uint32Array(n + s), g = new THREE.BufferGeometry(); let o = 0, d = n; for (let i = 0; i < n; i++) I[i] = i;
    for (const q of L) { P.set(q.p, o * 3); M.set(q.m, o * 3); C.set(q.c, o * 3); for (const i of q.dark) I[d++] = o + i; o += q.n; } for (const [k, a] of [['position', P], ['normal', M], ['color', C]]) g.setAttribute(k, new THREE.BufferAttribute(a, 3)); if (D && n) { g.setIndex(new THREE.BufferAttribute(I, 1)); g.setDrawRange(0, n); g.userData.shadow = { start: n, count: s }; } return g; };
  function* buildingSteps(list) { let n = 0; for (const b of list) { n += piece(b).n; if (n > PART) { n = 0; yield; } } }
  /* and all that is no building; made once a level, drawn chunk by chunk */
  /* the railway's main line: its middle at wy; the other tracks are D.lines (place.js) */
  const mainX = wy => { if (!F.railX) return 224 - at(F.rail, 224, wy); const v = (planY0 - wy - F.y0) / 2, n = F.railX.length - 1, i = Math.max(0, Math.min(n, Math.floor(v))), a = F.railX[i], b = F.railX[Math.min(n, i + 1)]; return a < 0 || b < 0 ? a : a + (b - a) * Math.max(0, Math.min(1, v - i)); };
  const railway = y => { const wy = planY0 - y, x = mainX(wy), out = x > -60 ? [[x, (mainX(wy - 2) - mainX(wy + 2)) / 4]] : []; for (const q of tracksAt(D.lines || [], y)) if (!out.length || Math.abs(q[0] - x) > 1.2) out.push(q); return out; };
  let things = null; const thingsIn = (wy0, wy1) => { if (!things) things = siteThings(plan, { K: c.K(), X: X3, Z: y => planY0 - y, hAt: (x, y) => { const wy = planY0 - y; return c.chunks().has(-Math.floor(wy / CH)) ? c.hAt(x, wy) : heightAt(x, wy); }, land: plan.land ? plan.land.y0 : 0, railAt: y => { const wy = planY0 - y; return mainX(wy); } }); return things.filter(t => planY0 - t.y >= wy0 && planY0 - t.y < wy1); };
  /* a hidden depot: a long tent, stacks of crates and drums round the lorries' stand, a net on poles over one end */
  const depot = (T, o, wy) => { const X = X3(o.x), y = o.z, g = o.sg, IN = lin(0x33261a), CL = lin(0x8a7a50), WD = lin(0x7d5a34), DR = [lin(0x6d6a45), lin(0x7a4a30)], tx = X + g * 6, tz = wy - 25;
    T.box(tx - 10, y - 2, tz - 6, tx + 10, y + 0.4, tz + 6, IN, IN); for (const s of [-1, 1]) T.quad(...(s < 0 ? [[tx - 9, y + 6.5, tz], [tx + 9, y + 6.5, tz], [tx + 9, y + 0.4, tz - 5.4], [tx - 9, y + 0.4, tz - 5.4]] : [[tx - 9, y + 0.4, tz + 5.4], [tx + 9, y + 0.4, tz + 5.4], [tx + 9, y + 6.5, tz], [tx - 9, y + 6.5, tz]]), mul(CL, s < 0 ? 0.85 : 1.25)); T.box(tx - 9.4, y + 6.2, tz - 0.5, tx + 9.4, y + 7, tz + 0.5, IN, mul(CL, 0.6));
    for (let i = 0; i < 9; i++) { const r = h2(i, o.y, 5), a = X + g * (15 + 5 * (i % 3) - 5), z = wy + 8 + 5.2 * ((i / 3) | 0), h = 2.6 + 2.6 * (r > 0.55); if (r < 0.75) { T.box(a - 2.3, y - 1, z - 2.3, a + 2.3, y + h - 0.2, z + 2.3, IN, IN); T.box(a - 1.9, y - 1, z - 1.9, a + 1.9, y + h, z + 1.9, WD, mul(WD, 1.5 + 0.3 * r)); } else T.turn(a, z, [[y - 1, 2.3, IN], [y + 0.4, 2.1, DR[i % 2]], [y + 3.6, 2.1, mul(DR[i % 2], 1.3)], [y + 3.7, 1.7, mul(DR[i % 2], 1.7)]], 8, 0, 0); } };
  /* a place's small things: houses and palms where place.js put them, scrub where water runs, stones under the slopes */
  function placeProps(T, wy0, plants, inn, clear) {
    const here = o => { const wy = planY0 - o.y; return wy >= wy0 && wy < wy0 + CH && inn(wy); }, put = (x, wy, r, y, n0, bush) => plants.push({ x, y: wy, r, h: y, bush, a: n0, b: T.n });
    for (const o of D.depots) if (here(o)) depot(T, o, planY0 - o.y);
    for (const o of D.houses) if (here(o)) { const wy = planY0 - o.y, y = heightAt(o.x, wy), n0 = T.n; house(T, o, wy, y); put(o.x, wy, Math.max(o.w, o.d) / 2, y, n0, false); }
    for (const o of D.palms) if (here(o)) { const wy = planY0 - o.y, s = h2(o.x, o.y, 4), y = heightAt(o.x, wy), n0 = T.n; palm(T, o.x, wy, y, 2.7 + s * 1.1, s); put(o.x, wy, 3, y, n0, false); }
    for (let l = 3; l < CH; l += 7) for (let x = 4; x < W; x += 7) { const s = h2(x, wy0 + l, 31), s2 = h2(wy0 + l, x, 32), X = x + s * 5 - 2, wy = wy0 + l + s2 * 5 - 2; if (wy < wy0 || wy >= wy0 + CH || !inn(wy) || !clear(X, wy, 3) || at(F.salt, X, wy) > 0.15 || at(F.track, X, wy) < 6) continue; const h = heightAt(X, wy), g = Math.hypot(at(F.nx, X, wy), at(F.nz, X, wy)), run = at(F.flow, X, wy), bank = at(F.dR, X, wy) - at(F.half, X, wy);
      if (bank > 1 && bank < 9 && h > -6 && s < 0.4 || run > 0.42 && g < 0.45 && h > 1 && s < 0.35) { const n0 = T.n, r = 1.3 + 1.1 * s2; bush(T, X, wy, h, r, s2); put(X, wy, r, h, n0, true); }
      else if (g > 0.1 && g < 0.34 && s > 0.80 && h < 22) { const n0 = T.n, r = 0.8 + 2 * s2 * s2; boulder(T, X, wy, h - 0.3, r, s); put(X, wy, r, h, n0, false); plants[plants.length - 1].rock = true; }
      else if (planY0 - wy > plan.L && bank > 12 && s2 > 0.978) { const n0 = T.n, r = 1.3 + 0.9 * s; bush(T, X, wy, h, r, s); put(X, wy, r, h, n0, true); } /* (past the plan's end: dry scrub, as the plan's own before it) */ }
  }

  /* what stands in a chunk (sites.js); where a big shell has dug its crater nothing is left of it (pits: x, wy, r) */
  const pits = []; const pit = (x, wy, r) => { pits.push([X3(x), wy, r]); if (pits.length > 40) pits.shift(); };
  function* siteSteps(p) {
    if (D.coast) return null;
    const wy0 = -p * CH, q = new Plates(); let m = 0; for (const t of thingsIn(wy0, wy0 + CH)) if (inLand(D, t.y) > 0.6) { t.f(q); if (q.n - m > PART * 3) { m = q.n; yield; } } if (!q.n) return null; yield;
    const near = pits.filter(o => o[1] > wy0 - 60 && o[1] < wy0 + CH + 60); if (near.length) { const a = [], k = [], P = q.p, C = q.c; for (let i = 0; i < P.length; i += 9) { const x = (P[i] + P[i + 3] + P[i + 6]) / 3, z = (P[i + 2] + P[i + 5] + P[i + 8]) / 3; if (near.some(o => Math.hypot(x - o[0], z - o[1]) < o[2])) continue; for (let j = i; j < i + 9; j++) { a.push(P[j]); k.push(C[j]); } } q.p = a; q.c = k; }
    const g = q.geo(); yield; return still(g);
  }
  /* level 1's coast (coast3d.js): what grows, and what stands on the shore */
  function* coastProps(p, rec) {
    const wy0 = -p * CH, row0 = planY0 - wy0, o = { here: y => planY0 - y >= wy0 && planY0 - y < wy0 + CH && inLand(D, y) > 0.6, wyOf: y => planY0 - y, X: X3, hAt: heightAt, field: F, at: (M, x, y) => at(M, x, planY0 - y), row0, sun: look().sun.slice(2) }, { T, list } = D.winter ? winterTrees(plan, D, o) : yield* (D.forest ? forestTrees : coastTrees)(plan, D, o), S = new Soft(); yield; if (!D.forest) (D.winter ? winterThings : coastShore)(S, plan, D, o); else if (D.wall && row0 < 400) { coastShore(S, plan, { obst: [], teeth: [], trench: [], wire: D.wall.wire, shore: D.wall.shore }, o); yield; wallIn(rec, S, o); } yield;
    if (T.size) { const m = new THREE.Mesh(T.geo(list), D.forest ? woodMat(noise) : c.leaf); m.castShadow = m.receiveShadow = true; rec.grp.add(m); rec.plants = { m, list }; yield; } if (S.size) { const m = new THREE.Mesh(still(S.geo()), c.leaf); m.castShadow = m.receiveShadow = true; rec.grp.add(m); }
    if (D.smooth) { const put = (g, x = 0, z = 0, a = 0) => { const m = new THREE.Mesh(g, beachMat || (beachMat = surfaceMat())); m.castShadow = m.receiveShadow = true; m.position.set(x, 0, z); if (a) { m.position.y = 0.2; m.rotation.set(-0.03, a, a * 0.16); } rec.grp.add(m); }; yield; const g = beachGeo(D, o); if (g) put(g); for (const w of D.wrecks) if (o.here(w.y)) { yield; put(wreckGeo(), X3(w.x), planY0 - w.y, w.a); } } /* (level 1's beach: beach3d.js) */
  }
  const wallIn = (rec, S, o) => { if (D.wall) for (const g of [beachGeo(D.wall, o), wallGeo(D.wall, o)]) if (g) { const m = new THREE.Mesh(g, beachMat || (beachMat = surfaceMat())); m.castShadow = m.receiveShadow = true; rec.grp.add(m); } };
  let beachMat = null;
  /* level 3's night (night3d.js): the railway, bridges, pylons and lamps, what grows, the lamps' halos; each of the page's materials here has a twin that takes the lamplight */
  const lit = new Map(), snowy = new Map(), matFor = m => { if (!D || !D.night && !(D.winter && m.vertexColors)) return m; const L = D.night ? lit : snowy; let q = L.get(m); if (!q) L.set(m, q = D.night ? nightLit(m, uT, uP) : snowLit(m, noise)); return q; };
  function* nightAll(p, rec) {
    const wy0 = -p * CH, row0 = planY0 - wy0, o = { here: y => planY0 - y >= wy0 && planY0 - y < wy0 + CH, wyOf: y => planY0 - y, X: X3, hAt: heightAt, field: F, at: (M, x, y) => at(M, x, planY0 - y), row0, sun: look().sun.slice(2) }, { T, list } = yield* nightTrees(plan, D, o), q = new Plates(), S = new Soft(), add = (g, m) => { const x = new THREE.Mesh(g, matFor(m)); x.castShadow = x.receiveShadow = true; rec.grp.add(x); return x; };
    yield; if (T.size) rec.plants = { m: add(T.geo(list), c.leaf), list }; yield; nightProps(q, plan, D, o); yield; if (q.n) add(still(q.geo()), c.wall); yield; if (row0 < 200) { coastShore(S, plan, D, o); if (S.size) add(still(S.geo()), c.leaf); } const h = nightHalos(D, plan, o); if (h) rec.grp.add(h);
  }
  function* props(p, rec) {
    if (D.night) { yield* nightAll(p, rec); return; }
    if (D.coast) { yield* coastProps(p, rec); return; }
    const wy0 = -p * CH, T = new Plates(), plants = [], hAt = heightAt, inn = wy => inLand(D, planY0 - wy) > 0.6, clear = (x, wy, r) => Math.abs(at(F.road, x, wy)) > r + 8 && Math.abs(at(F.rail, x, wy)) > r + 11 && at(F.paint, x, wy) < 0.05 && (D.place || at(F.green, x, wy) < 0.05);
    /* the railway: sleepers and two rails (over the gorge the viaduct carries them) */
    { const row0 = planY0 - wy0, o = { X: X3, Z: y => planY0 - y, H: (x, y) => Math.abs(x - mainX(planY0 - y)) < 3 ? 2.25 : Math.max(0.6, hAt(x, planY0 - y)) + 0.1, ink: INK, woodTop: [0.15, 0.09, 0.055], iron: [0.2, 0.19, 0.2], head: [0.62, 0.62, 0.66], earth: [0.3, 0.2, 0.11] };
      layTracks(T, railway, row0 - CH, row0, o); for (const t of D.lines || []) t.buf.forEach((b, e) => { const y = e ? trackEnd(t) : t.y0; if (b && y >= row0 - CH && y < row0) bufferStop(T, o, e ? t.xs[t.xs.length - 1] : t.xs[0], y, e ? 1 : -1); }); }
    for (const t of plan.trees) { const wy = planY0 - t.y; if (wy < wy0 || wy >= wy0 + CH || !inn(wy)) continue; const s = h2(t.x, t.y, 3), n0 = T.n, r = t.palm ? 3.1 + s * 0.9 : 1.7 + s * 0.8, y = hAt(t.x, wy); if (t.palm) palm(T, t.x, wy, y, r, s); else bush(T, t.x, wy, y, r, s); plants.push({ x: t.x, y: wy, r, h: y, bush: !t.palm, a: n0, b: T.n }); }
    if (D.place) { placeProps(T, wy0, plants, inn, clear); }
    else for (let l = 3; l < CH; l += 7) for (let x = 4; x < W; x += 7) {
      const s = h2(x, wy0 + l, 31), s2 = h2(wy0 + l, x, 32), X = x + s * 5 - 2, wy = wy0 + l + s2 * 5 - 2; if (wy < wy0 || wy >= wy0 + CH || !inn(wy)) continue; const f = at(F.f, X, wy), foot = at(F.foot, X, wy), y = heightOf(f);
      if (Math.abs(f) < 0.01) { if (foot < 13 && foot > 2.5 && s < 0.3 && clear(X, wy, 3)) boulder(T, X, wy, y, 1.1 + 2.4 * s2 * s2, s2); else if (s2 > 0.975 && clear(X, wy, 3)) { const n0 = T.n; bush(T, X, wy, y, 1.6 + s, s); plants.push({ x: X, y: wy, r: 2, h: y, bush: true, a: n0, b: T.n }); } }
      else if (f > 0.7 && (sceneAt(wy) === 1 || sceneAt(wy) === 3)) { /* (pools and columns: nothing stands on them) */ }
      else if (f > 0.7 && D.kind && D.summits.some(q => Math.hypot(q.x - X, q.y - planY0 + wy) < q.r + 6)) { /* (the summits belong to the tanks) */ }
      else if (f > 0.7) { const e = f - Math.floor(f); if (e > 0.62 && s < 0.1 && y < 22) needle(T, X, wy, y, Math.min(TOP - y, 5 + 8 * s2), 1.7 + 1.5 * s2, s2); else if (e > 0.5 && s > 0.93) boulder(T, X, wy, y, 0.9 + 1.5 * s2, s); }
      else if (f < -3.72 && sceneAt(wy) !== 2 && sceneAt(wy) !== 1 && f > -3.99 && s < 0.5) palm(T, X, wy, y, 2.6, s2);
    }
    for (const A of D.arches) { const wy = planY0 - A.y; if (wy >= wy0 && wy < wy0 + CH) arch(T, A); }
    if (D.ravine) { const mid = planY0 - (D.ravine.y0 + D.ravine.y1) / 2; if (mid >= wy0 && mid < wy0 + CH) bridges(T, mid, rec); }
    if (D.place) { const g = yield* siteSteps(p); if (g) { const m = new THREE.Mesh(g, c.wall); m.castShadow = m.receiveShadow = true; rec.grp.add(m); rec.site = m; } }
    if (!T.n) return; const m = new THREE.Mesh(still(T.geo()), c.wall); m.castShadow = m.receiveShadow = true; rec.grp.add(m); rec.plants = { m, list: plants };
  }

  /* ================= over the gorge */
  function bridges(T, mid, rec) {
    const L = (D.ravine.y1 - D.ravine.y0) / 2 + 5, z0 = mid - L, z1 = mid + L, y = 2.2, xr = X3(mainX(mid)), xt = X3(224 - at(F.road, 224, mid)), ST = lin(0xb99a70), S2 = lin(0x8a6c4c), IRON = lin(0x57483c), PL = lin(0x7a5434);
    /* the viaduct: tall piers with cutwaters, a deck, parapets with coping stones */
    const pier = z => { T.turn(xr, z, [[-46, 11.5, INK], [-34, 10.5, S2], [-20, 9, ST], [-6, 8.4, S2], [y - 2.4, 10.5, ST]], 8, TAU / 16, 0, 1.15); };
    const n0 = T.n; const D2 = new Plates(), deck = (P, a, b) => { P.box(xr - 11.2, y - 3.2, a, xr + 11.2, y - 0.4, b, INK, INK); P.box(xr - 10, y - 2.6, a, xr + 10, y + 0.1, b, S2, mul(ST, 0.72)); for (const s of [-1, 1]) { P.box(xr + s * 9.6 - 1.4, y - 1, a, xr + s * 9.6 + 1.4, y + 2.4, b, INK, INK); for (let z = a; z < b - 0.5; z += 4.5) P.box(xr + s * 9.6 - 1, y, z + 0.3, xr + s * 9.6 + 1, y + 2.9, Math.min(b, z + 4.1), ST, mul(ST, 1.3)); } };
    pier(mid - 11); pier(mid + 11); deck(T, z0, mid - 11); deck(T, mid + 11, z1);
    for (const s of [-1, 1]) for (const z of [z0, z1]) { T.box(xr + s * 11 - 3.2, -6, z - 3.2, xr + s * 11 + 3.2, y + 5, z + 3.2, INK, INK); T.box(xr + s * 11 - 2.6, -6, z - 2.6, xr + s * 11 + 2.6, y + 5.6, z + 2.6, ST, mul(ST, 1.35)); }
    /* its middle span is a mesh of its own: the game can bring it down */
    deck(D2, mid - 11, mid + 11); const span = new THREE.Mesh(D2.geo(), c.wall); span.castShadow = span.receiveShadow = true; rec.grp.add(span); rec.span = span;
    /* the track's bridge: planks between two girders */
    T.box(xt - 6.4, y - 2, z0, xt + 6.4, y - 0.5, z1, INK, INK); for (let z = z0; z < z1; z += 3) T.box(xt - 5.4, y - 1, z + 0.25, xt + 5.4, y + 0.25, z + 2.75, PL, mul(PL, 1.1 + 0.5 * h2(z | 0, 7))); for (const s of [-1, 1]) { T.box(xt + s * 6.2 - 0.9, y - 2, z0, xt + s * 6.2 + 0.9, y + 2.2, z1, INK, INK); T.box(xt + s * 6.2 - 0.5, y, z0, xt + s * 6.2 + 0.5, y + 2.7, z1, IRON, mul(IRON, 2)); for (let z = z0 + 3; z < z1; z += 9) T.box(xt + s * 6.2 - 1.1, y - 2, z - 0.7, xt + s * 6.2 + 1.1, y + 3.2, z + 0.7, IRON, mul(IRON, 2.6)); }
    /* the river */
    const g = new THREE.PlaneGeometry(W + 2 * XPAD, 190).rotateX(-Math.PI / 2), r = new THREE.Mesh(g, riverMat); r.position.set(0, RIVER, mid); r.renderOrder = 1; if (!D.place) rec.grp.add(r); /* (a place's river lies in its own ground) */
  }
  const riverMat = new THREE.MeshStandardMaterial({ color: LOOK.river, roughness: 0.35, metalness: 0, envMapIntensity: 0.3, emissive: LOOK.river, emissiveIntensity: 0.22 });
  riverMat.onBeforeCompile = s => { s.uniforms.uN = { value: noise }; s.uniforms.uT = uT; s.vertexShader = 'varying vec2 vXZ;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vXZ = position.xz;'); s.fragmentShader = 'varying vec2 vXZ; uniform sampler2D uN; uniform float uT;\n' + s.fragmentShader.replace('#include <map_fragment>', 'float a = texture2D(uN, vec2(vXZ.x / 210. - uT * .09, vXZ.y / 44.)).g, b = texture2D(uN, vec2(vXZ.x / 150. - uT * .14, vXZ.y / 17. + .4)).b; diffuseColor.rgb *= .75 + .45 * step(.5, a); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.55, .85, .82), step(.8, b) * step(.52, a));'); };
  riverMat.customProgramCacheKey = () => 'canyonRiver';

  /* the ground dug up for good (a place only): fn(x, wy, h, k) gives a point's new height, k: 0 on the rails, 1 clear of them; the river, its bridges and the sea stay. The slopes and the light follow, in the
     textures too, of which only the piece that changed is sent. Gives back the chunks to be built anew (renewer) */
  const dug = new Set();
  function dig(x0, wy0, x1, wy1, fn, renderer) {
    if (!D || !D.place) return []; /* (past its end the land begins anew, a boss fight's ground: rowOf. The lap; and what lies across the seam is dug in two parts) */ const lp = D.night ? NLOOP : LOOP, lap = wy => (!D.coast || D.night) && planY0 - wy > F.y1 ? Math.floor((planY0 - wy - F.y1) / lp) + 1 : 0, n = lap(wy1);
    if (lap(wy0) !== n) { const s = planY0 - F.y1 - n * lp; return [...dig(x0, s + 0.5, x1, Math.max(wy1, s + 1), fn, renderer), ...dig(x0, wy0, x1, s - 0.5, fn, renderer)]; }
    if (rowOf(wy0) >= F.h - 2) return []; const { w, h, H } = F, i0 = clamp(Math.floor(x0 / 2), 0, w - 1), i1 = clamp(Math.ceil(x1 / 2), 0, w - 1), j0 = clamp(Math.floor(rowOf(wy1)), 0, h - 1), j1 = clamp(Math.ceil(rowOf(wy0)), 0, h - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = j * w + i; if (H[q] < -0.5 || F.dS[q] < 14) continue; const was = H[q]; H[q] = fn(i * 2, planY0 - F.y0 - j * 2 - n * lp, H[q], D.forest ? 1 : ss(7, 13, Math.abs(F.rail[q]))); if (D.coast) { H[q] = Math.max(Math.min(was, 1.15), H[q]); F.mud[q] = Math.min(1, F.mud[q] + 0.8 * Math.min(1, Math.abs(H[q] - was) / 0.7)); maps[2].image.data[q * 4] = F.mud[q] * 255; } } /* (level 1: never down to the sea, and the earth lies bare there) */
    const a0 = Math.max(0, i0 - 6), a1 = Math.min(w - 1, i1 + 6), b0 = Math.max(0, j0 - 6), b1 = Math.min(h - 1, j1 + 6), A = maps[0].image.data, C = maps[1].image.data, half = THREE.DataUtils.toHalfFloat, get = (i, j) => H[clamp(j, 0, h - 1) * w + clamp(i, 0, w - 1)];
    /* the mean of 7 x 7 points, r apart: each row's sums first, then down */
    const bw7 = a1 - a0 + 1, sums = r => { const S = new Float64Array(bw7 * (b1 - b0 + 1 + 6 * r)); let k = 0; for (let j = b0 - 3 * r; j <= b1 + 3 * r; j++) for (let i = a0; i <= a1; i++) { let t = 0; for (let a = -3; a <= 3; a++) t += get(i + a * r, j); S[k++] = t; } return S; }, S1 = sums(1), S3 = sums(3);
    const mean = (i, j, r) => { const S = r === 1 ? S1 : S3; let t = 0, k = (j - b0) * bw7 + i - a0; for (let b = 0; b < 7; b++, k += r * bw7) t += S[k]; return t / 49; };
    for (let j = b0; j <= b1; j++) for (let i = a0; i <= a1; i++) { const q = j * w + i, o = q * 4; F.nx[q] = (get(i + 1, j) - get(i - 1, j)) / 4; F.nz[q] = (get(i, j - 1) - get(i, j + 1)) / 4; F.ao[q] = H[q] - (mean(i, j, 1) + mean(i, j, 3)) / 2; A[o] = half(H[q]); A[o + 1] = half(F.nx[q]); A[o + 2] = half(F.nz[q]); if (D.coast) maps[2].image.data[o + 1] = clamp(0.5 + F.ao[q] / 16, 0, 1) * 255; else C[o + 1] = clamp(0.5 + F.ao[q] / 40, 0, 1) * 255; }
    const bw = a1 - a0 + 1, bh = b1 - b0 + 1; for (const [m, T] of [[maps[0], Uint16Array], [maps[D.coast ? 2 : 1], Uint8Array]]) { const d = new T(bw * bh * 4); for (let j = 0; j < bh; j++) d.set(m.image.data.subarray(((b0 + j) * w + a0) * 4, ((b0 + j) * w + a0 + bw) * 4), j * bw * 4); const t = new THREE.DataTexture(d, bw, bh, THREE.RGBAFormat, m.type); t.needsUpdate = true; renderer.copyTextureToTexture(t, m, null, new THREE.Vector2(a0, b0)); t.dispose(); }
    const out = []; for (let p = Math.floor(-(wy1 + 4) / CH); p <= Math.ceil(-(wy0 - 4) / CH) + 1; p++) if (-p * CH <= wy1 + 4 && -p * CH + CH >= wy0 - 4) { dug.add(p); out.push(p); } return out;
  }
  /* level 4's burnt ground: a strip across the map, k 0 .. 1 by place; the trees in it turn black and thin */
  function char(x0, wy0, x1, wy1, fn, renderer) { if (!D || !D.forest) return; const { w, h } = F, i0 = clamp(x0 >> 1, 0, w - 1), i1 = clamp(x1 >> 1, 0, w - 1), j0 = clamp(Math.floor(rowOf(wy1)), 0, h - 1), j1 = clamp(Math.ceil(rowOf(wy0)), 0, h - 1), bw = i1 - i0 + 1, bh = j1 - j0 + 1, m = maps[2], d = new Uint8Array(bw * bh * 4);
    for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) { const q = (j0 + j) * w + i0 + i; if (F.dR[q] > 1) F.char[q] = Math.max(F.char[q], fn((i0 + i) * 2, planY0 - F.y0 - (j0 + j) * 2)); m.image.data[q * 4 + 3] = F.char[q] * 255; for (let k = 0; k < 4; k++) d[(j * bw + i) * 4 + k] = m.image.data[q * 4 + k]; } const t = new THREE.DataTexture(d, bw, bh, THREE.RGBAFormat, m.type); t.needsUpdate = true; renderer.copyTextureToTexture(t, m, null, new THREE.Vector2(i0, j0)); t.dispose();
    for (const rec of c.chunks().values()) { const P = rec.plants; if (!P) continue; const a = P.m.geometry.attributes.position, k = P.m.geometry.attributes.color; let any = false; for (const t of P.list) if (!t.gone && !t.burnt && !t.rock && t.x >= x0 && t.x <= x1 && t.y >= wy0 && t.y <= wy1 && fn(t.x, t.y) > 0.45) { t.burnt = any = true; const X = X3(t.x); for (const [lo, hi] of [[t.a, t.b], [t.sa, t.sb]]) for (let i = lo; i < hi; i += 3) { a.array[i] = X + (a.array[i] - X) * 0.34; a.array[i + 2] = t.y + (a.array[i + 2] - t.y) * 0.34; k.array[i] = 0.02; k.array[i + 1] = 0.017; k.array[i + 2] = 0.016; } } if (any) a.needsUpdate = k.needsUpdate = true; } }
  /* the game's painted ground taken off a box (a fort that fell): the bare land shows there */
  function strip(x0, wy0, x1, wy1, renderer) { if (!D || !D.place) return; const { w, h } = F, i0 = clamp(x0 >> 1, 0, w - 1), i1 = clamp(x1 >> 1, 0, w - 1), j0 = clamp(Math.floor(rowOf(wy1)), 0, h - 1), j1 = clamp(Math.ceil(rowOf(wy0)), 0, h - 1), bw = i1 - i0 + 1, bh = j1 - j0 + 1, m = maps[2], d = new Uint8Array(bw * bh * 4);
    for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) { const q = (j0 + j) * w + i0 + i; F.paint[q] = 0; m.image.data[q * 4] = 0; for (let k = 0; k < 4; k++) d[(j * bw + i) * 4 + k] = m.image.data[q * 4 + k]; } const t = new THREE.DataTexture(d, bw, bh, THREE.RGBAFormat, m.type); t.needsUpdate = true; renderer.copyTextureToTexture(t, m, null, new THREE.Vector2(i0, j0)); t.dispose(); }
  /* ground that was dug up, built anew in parts (3 ms a frame, so within a few frames, while the blast still hides it) and put in place all at once. o: { chunks, GW, settle(p) }; stale: the chunks it is wanted for */
  function renewer(o) { const stale = new Set(); let it = null;
    function* steps(L) { const made = []; for (const p of L) { const rec = o.chunks.get(p); if (!rec || !rec.old) continue; const h = heights(p, rec.old, o.GW); yield; const g = yield* groundSteps(p, rec.old, o.GW); yield; const site = rec.site ? yield* siteSteps(p) : null; made.push({ p, rec, h, g, site }); yield; }
      for (const { p, rec, h, g, site } of made) { if (o.chunks.get(p) !== rec) { g.dispose(); if (site) site.dispose(); continue; } rec.h = h; rec.ter.geometry.dispose(); rec.ter.geometry = g; if (rec.site) { rec.site.geometry.dispose(); if (site) rec.site.geometry = site; else { rec.grp.remove(rec.site); rec.site = null; } } o.settle(p); } }
    return { add(L) { for (const p of L) stale.add(p); }, get busy() { return !!it || stale.size > 0; }, step() { if (!it && stale.size) { it = steps([...stale]); stale.clear(); } const t = performance.now(); while (it && performance.now() - t < 3) if (it.next().done) it = null; }, clear() { stale.clear(); it = null; } }; }
  /* a blast: the plants in it burn away. Gives back whether any did */
  function burn(rec, x, wy, r, rocks) { const P = rec.plants; if (!P) return; const a = P.m.geometry.attributes.position; let any = false; for (const t of P.list) if (!t.gone && (rocks || !t.rock) && Math.hypot(t.x - x, t.y - wy) < r + 4) { t.gone = any = true; for (const [lo, hi] of [[t.a, t.b], [t.sa, t.sb]]) for (let i = lo; i < hi; i++) a.array[i] = i % 3 === 1 ? -60 : a.array[i]; } if (any) a.needsUpdate = true; }
  /* the light at a place along the level: k 0 .. 1 */
  const look = () => D && D.night ? NIGHT_LOOK : D && D.winter ? WINTER_LOOK : D && D.forest ? FOREST_LOOK : D && D.coast ? COAST_LOOK : LOOK;
  let dawnK = 0;
  function light(wy, sun, hemi, base) {
    if (D && D.night) haloFrame(uT.value, planY0); const k = D && D.coast ? 1 : F ? inLand({ y0: D.y0 - 160, y1: D.y1 + 160, fade: 220 }, planY0 - wy) : 0; const dusk = D && D.winter && D.mill ? clamp((planY0 - wy - D.mill.y + 60) / 420, 0, 1) : 0; const dawn = D && D.forest && D.wall ? clamp(1 - (planY0 - wy - 190) / 330, 0, 1) : 0; dawnK = dawn; if (last !== null && Math.abs(k + dusk * 4 + dawn * 9 - last) < 0.002) return k; last = k + dusk * 4 + dawn * 9; const S = look().sun, H = look().sky;
    sun.color.set(base.sun).lerp(new THREE.Color(S[0]), k); sun.intensity = base.power + (S[1] - base.power) * k; hemi.color.set(base.sky).lerp(new THREE.Color(H[0]), k); hemi.groundColor.set(base.ground).lerp(new THREE.Color(H[1]), k); hemi.intensity = base.amb + (H[2] - base.amb) * k; if (dusk) { sun.color.lerp(new THREE.Color(0xff8a4c), dusk * 0.8); hemi.color.lerp(new THREE.Color(0x8f8fd8), dusk * 0.7); } /* (level 5: the evening comes on towards the gorge) */ if (dawn) { sun.color.lerp(new THREE.Color(0xffb066), dawn * 0.6); sun.intensity *= 1 + 0.16 * dawn; hemi.color.lerp(new THREE.Color(0x9fb4e0), dawn * 0.5); hemi.intensity *= 1 - 0.1 * dawn; } /* (level 4: a low morning sun on the coast) */ return k;
  }
  const sunAt = k => { const S = look().sun; return [-260 + (S[2] + 260) * k, 420 + (S[3] - 420) * k - 75 * dawnK, -220 + (S[4] + 220) * k]; };
  /* (gentle country throws no shadow worth its triangles: on the coast only the cliffs do) */
  const casts = p => !(D && D.coast && (D.fine || D.fines)) || fine(planY0 + p * CH);
  /* its materials, for the loading screen (main.js, warmUp). The ground's is kept, one of each kind of land: a shader goes with the last material that uses it */
  const kept = new Map(), warm = m => { const k = D.winter ? 'w' : D.night ? 'n' : D.forest ? 'f' : D.coast ? 'c' : 'p'; if (!kept.has(k)) kept.set(k, groundMat(noise)); return [kept.get(k), matFor(m), c.wall, c.leaf, ...(D.forest ? [woodMat(noise)] : []), ...(D.night ? [haloMat] : [])]; };
  return { warm, casts, char, start, matFor, noise, uP, buildings, buildingSteps, pit, dig, strip, renewer, chunkIn, heights, groundSteps, groundMat, props, burn, light, sunAt, uT, get field() { return F; }, get land() { return D; }, over: wy => F && inRows(planY0 - wy),
    /* is there open sea at this place? (null: this land does not know, the game's own ground tells) Rivers, lakes and pools are not: the land draws them itself */
    seaAt,
    /* is the gorge (on the journey: any of it) in the picture (world rows a .. b)? The painted levels' water sheet would lie over it */
    gorgeIn: (a, b) => { if (!F) return false; const [lo, hi] = D.place ? D.deep || [1, 0] : D.scenes ? [D.y0, D.y1] : D.ravine ? [D.ravine.y0 - 40, D.ravine.y1 + 40] : [1, 0]; return hi > lo && planY0 - a >= lo && planY0 - b <= hi; } };
}
