/* Feuervogel 3D: the ground of a place (place.js) drawn: one material that reads the land from three small textures. One kind of rock in level beds, sand, gravel, water, fields and salt, each where the
   land itself asks for it: rock where it is steep, scree under it, sand where it lies flat, scrub where water runs after rain. */
import * as THREE from 'three';

export function placeTextures(F) {
  const N = F.w * F.h, a = new Uint16Array(N * 4), b = new Uint8Array(N * 4), c = new Uint8Array(N * 4), H = THREE.DataUtils.toHalfFloat, B = v => v < 0 ? 0 : v > 1 ? 255 : v * 255;
  for (let q = 0; q < N; q++) { const o = q * 4; a[o] = H(F.H[q]); a[o + 1] = H(F.nx[q]); a[o + 2] = H(F.nz[q]); a[o + 3] = H(F.track[q]); b[o] = B(F.flow[q]); b[o + 1] = B(0.5 + F.ao[q] / 40); b[o + 2] = B(F.salt[q]); b[o + 3] = B(F.veg[q]); c[o] = B(F.paint[q]); c[o + 1] = B((F.dR[q] - F.half[q] + 16) / 80); c[o + 2] = B((F.dR[q] - F.wet[q] + 16) / 80); c[o + 3] = B(F.wet[q] / 8); }
  return [[a, THREE.HalfFloatType], [b, THREE.UnsignedByteType], [c, THREE.UnsignedByteType]].map(([d, t]) => { const x = new THREE.DataTexture(d, F.w, F.h, THREE.RGBAFormat, t); x.magFilter = x.minFilter = THREE.LinearFilter; x.needsUpdate = true; return x; });
}

export function placeMat(tex, noise, uT, uP) {
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, metalness: 0, envMapIntensity: 0.3 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uN: { value: noise }, uT }, uP);
    s.vertexShader = 'attribute vec4 aR; varying vec4 vR; varying vec2 vXZ;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vR = aR; vXZ = position.xz;');
    s.fragmentShader = `varying vec4 vR; varying vec2 vXZ; uniform sampler2D uN, uA, uB, uC; uniform float uT; uniform vec2 uEnd; uniform vec4 uMap; /* the plan's row at z = 0, the field's first row, its size */
vec3 gN; float gWet;
float r21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 beds(float h){ float t = h * .30, i = floor(t), e = fract(t), k = r21(vec2(i, 7.)); vec3 c = k < .3 ? vec3(.50, .265, .125) : k < .6 ? vec3(.62, .36, .175) : k < .85 ? vec3(.72, .48, .255) : vec3(.40, .195, .10); return c * (1. - .38 * smoothstep(.80, .92, e) + .10 * smoothstep(.0, .12, .12 - e)); }
vec3 land(vec3 painted){
  float x = vXZ.x + 224.; x = x < 0. ? -x : x > 448. ? 896. - x : x; float row = uMap.x - vXZ.y; if (row > uEnd.x) row = uEnd.x - uEnd.y + mod(row - uEnd.x, uEnd.y); vec2 uv = vec2((x * .5 + .5) / uMap.z, ((row - uMap.y) * .5 + .5) / uMap.w);
  vec4 A = texture2D(uA, uv), B = texture2D(uB, uv), C = texture2D(uC, uv); vec3 n1 = texture2D(uN, vXZ / 230.).rgb, n2 = texture2D(uN, vXZ / 61.).rgb, n3 = texture2D(uN, vXZ / 23.).rgb;
  float h = A.x, slope = length(A.yz), ao = (B.g - .5) * 40., bank = C.g * 80. - 16., wat = C.b * 80. - 16.; vec2 g = A.yz; gWet = 0.;
  /* sand and gravel, in broad soft changes of tone */
  vec3 sand = mix(vec3(.56, .355, .145), vec3(.75, .52, .245), smoothstep(.2, .8, n1.r * .7 + n2.r * .3)); sand *= .95 + .07 * step(.6, n2.g) - .10 * step(.86, n3.b);
  /* the wind's work on the open sand: long low waves with a pale back and a soft lee, fine ripples across them, here and there a pan swept down to gravel */
  float open_ = step(1.5, h) * (1. - smoothstep(.05, .2, slope)); { vec2 wq = vec2(vXZ.x * .30 + vXZ.y, vXZ.y * .30 - vXZ.x); float wv = wq.x / 21. + (n1.g - .5) * 5. + (n2.r - .5) * 1.1, f = fract(wv), lie = smoothstep(.34, .60, n1.b * .5 + n2.g * .5);
    sand *= 1. + open_ * lie * (.085 * smoothstep(.0, .72, f) * (1. - smoothstep(.72, .80, f)) - .10 * smoothstep(.72, .80, f) * (1. - smoothstep(.80, 1., f)));
    float rip = abs(fract(wq.x / 3.1 + (n2.g - .5) * 5. + (n3.r - .5) * .9) - .5) * 2.; sand *= 1. + open_ * (.25 + .75 * lie) * (.10 * smoothstep(.45, .95, rip) - .045);
    float pan = smoothstep(.60, .70, n1.r * .5 + n2.b * .3 + n1.g * .2) * open_; vec2 gc = floor(vXZ / 2.3), gf = fract(vXZ / 2.3) - .5; float gk = r21(gc + 11.); sand = mix(sand, sand * vec3(.90, .87, .84), pan * .8); sand *= 1. - (pan * .8 + .06) * step(.80, gk) * (1. - smoothstep(.16, .30, length(gf + (gk - .9) * 2.))) * .38; }
  vec3 col = sand;
  /* rock, where it is too steep for sand to lie: level beds, the hard ones standing out */
  float wob = (n2.g - .5) * 2.4 + (n1.g - .5) * 5.; vec3 rock = beds(h + wob + vXZ.x * .012); rock *= .88 + .24 * n3.g;
  float dune = (1. - smoothstep(.015, .045, B.r)) * step(2., h) * smoothstep(-2., 8., bank), steep = (slope + (n2.b - .5) * .16) * (1. - dune), high = smoothstep(4., 12., h) * (1. - dune);
  col = mix(col, vec3(.80, .57, .29), dune * smoothstep(3.5, 8., h) * .55); col *= 1. - dune * .16 * smoothstep(.12, .4, slope) * (1. + step(.6, fract((vXZ.x * .35 + vXZ.y + n1.g * 30.) / 5.)) * .25); /* (dunes: paler towards the crest, wind ripples in the lee) */
  vec3 scree = mix(sand, vec3(.50, .285, .135), .6) * (.88 + .26 * step(.5, n3.b)); col = mix(col, scree, smoothstep(.07, .18, steep) * .85); col = mix(col, mix(vec3(.55, .325, .145), sand, .25), high * (1. - smoothstep(.12, .3, steep)) * .75);
  col = mix(col, rock, smoothstep(.30, .50, steep));
  /* the threads the rain leaves, and the scrub along them */
  float run = smoothstep(.36, .62, B.r) * (1. - smoothstep(.35, .6, steep)) * smoothstep(1.5, 3.5, h); col = mix(col, vec3(.80, .62, .40), run * .5); col = mix(col, vec3(.235, .25, .09), step(.70, n3.r * .6 + n2.b * .5) * run * .8);
  col *= 1. + clamp(ao * .055, -.52, .26);
  /* the river: its canyon darkens with depth, a gravel bed, the water in it */
  float deep = smoothstep(0., 30., 2. - h); col *= mix(vec3(1.), vec3(.62, .50, .37), deep);
  float bed = 1. - smoothstep(-2., 1.5, bank + (n2.g - .5) * 5.); vec3 grav = mix(vec3(.70, .56, .40), vec3(.52, .40, .27), smoothstep(.35, .65, texture2D(uN, vec2(vXZ.x / 26., vXZ.y / 120.)).g)); grav *= (.9 + .2 * step(.55, n3.b)) * mix(1., .72, deep); col = mix(col, grav, bed * step(.004, 1. - C.g) * step(C.g, .9));
  if (C.a > .02) { float e = wat + (n2.r - .5) * 3. + (n3.g - .5) * 1.6; col = mix(col, vec3(.25, .19, .115), (1. - smoothstep(0., 3.2, e)) * .8);
    float in_ = 1. - smoothstep(-.4, .3, e); vec2 fl = vec2(vXZ.x / 60. + n1.g * .5, vXZ.y / 60. - uT * .035); vec3 w = mix(vec3(.20, .40, .33), vec3(.055, .235, .235), smoothstep(0., -4., e)); w *= .88 + .3 * step(.58, texture2D(uN, fl * vec2(2.2, 1.)).g); w = mix(w, vec3(.62, .70, .60), step(.70, texture2D(uN, fl * 2.6).b) * (1. - smoothstep(-2.6, -.6, e) * .2) * .35); col = mix(col, w, in_); gWet = in_; }
  /* fields: small plots between ditches, along the river; under the palms, damp dark earth */
  if (B.a > .05) { vec2 p = mat2(.96, -.28, .28, .96) * vXZ, c = floor(p / vec2(19., 12.)), q = p - c * vec2(19., 12.); float k = r21(c), rows = step(.5, fract((k > .5 ? q.x : q.y) / 2.6)); vec3 crop = k < .28 ? vec3(.24, .33, .085) : k < .52 ? vec3(.36, .42, .13) : k < .74 ? vec3(.42, .29, .15) : k < .88 ? vec3(.60, .52, .21) : vec3(.17, .26, .075); crop *= .8 + .32 * rows; float dt = min(min(q.x, 19. - q.x), min(q.y, 12. - q.y)); crop = mix(vec3(.40, .29, .155), crop, smoothstep(.6, 1.2, dt));
    float field = smoothstep(.18, .30, B.a + (n2.g - .5) * .16), grove = smoothstep(.66, .80, B.a + (n2.g - .5) * .3); vec3 soil = mix(vec3(.30, .245, .12), vec3(.20, .245, .075), smoothstep(.4, .6, n2.r)); soil *= .85 + .3 * step(.5, n3.g); col = mix(col, mix(crop, soil, grove), field * .94); }
  /* the salt lake: damp brown mud at its shore, then the crust, in plates no two alike; a film of water far out */
  if (B.b > .01) { float s = B.b + (n2.r - .5) * .22 + (n3.g - .5) * .06; col = mix(col, vec3(.50, .37, .215), smoothstep(.12, .3, s) * .85); vec3 crust = mix(vec3(.62, .49, .30), vec3(.77, .67, .48), smoothstep(.42, .85, s)); crust *= .93 + .10 * step(.5, fract(s * 9.)) * (1. - smoothstep(.75, .85, s)) + .06 * step(.55, n3.r); vec2 u = vXZ / 21. + (n1.rg - .5) * 3.; vec2 ip = floor(u), fp = fract(u); float d1 = 9., d2 = 9.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = vec2(float(i), float(j)), r = o + vec2(r21(ip + o), r21(ip + o + 5.3)) - fp; float d = dot(r, r); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    float crack = 1. - smoothstep(.02, .07, sqrt(d2) - sqrt(d1)); crust *= 1. - .24 * crack; col = mix(col, crust, smoothstep(.36, .42, s)); col = mix(col, vec3(.42, .52, .45), smoothstep(.93, 1.02, s + (n1.g - .5) * .24) * .55); }
  /* what people made: tracks, the road, the railway's bed */
  float t = A.w + (n3.b - .5) * 1.2; vec3 dirt = vec3(.47, .315, .165); col = mix(col, dirt * 1.18, 1. - smoothstep(3.2, 4.4, t)); col = mix(col, dirt * .72, (1. - smoothstep(.45, .9, abs(t - 2.))) * .7);
  if (h > .5) { float r = abs(vR.x) + (n2.b - .5) * 1.4; col = mix(col, dirt * 1.1, 1. - smoothstep(4.6, 5.6, r)); col = mix(col, dirt * .68, (1. - smoothstep(.55, .95, abs(abs(vR.x) - 2.7))) * .8);
    r = abs(vR.y) + (n2.b - .5) * 1.2; col = mix(col, vec3(.16, .11, .07), 1. - smoothstep(6.6, 7.6, r)); col = mix(col, vec3(.30, .25, .20) * (.8 + .5 * n2.b), 1. - smoothstep(5.8, 6.3, r)); }
  float P = smoothstep(.25, .75, C.r); gN = normalize(vec3(-g.x * 1.55 + (n3.r - .5) * .5 * smoothstep(.2, .5, steep), 1., -g.y * 1.55 + (n3.g - .5) * .5 * smoothstep(.2, .5, steep))); if (gWet > .5) gN = vec3(0., 1., 0.); gN = normalize(mix(gN, vec3(0., 1., 0.), P));
  return mix(col, painted, P);
}
` + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb = land(texture2D(map, vMapUv).rgb);')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize((viewMatrix * vec4(gN, 0.)).xyz); vec3 nonPerturbedNormal = normal;');
  };
  m.customProgramCacheKey = () => 'place'; return m;
}
