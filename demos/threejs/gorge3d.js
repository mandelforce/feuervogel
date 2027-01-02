/* Feuervogel 3D: the gorge of level 5's fight drawn (gorge.js: its shape; gorge-rules.js: what happens in it, read from B.gw()). It is a world of its own beside the game's chunks: strips of rock and snow along u,
   all under one root, which moves under the ship as it flies and turns about it when the plane swings round. So the walls, the wrecks and the snow keep their places on the way back.
   c: what main.js lends { B, info, X3, FLY, W, smoke, fire, noise, kit(white), burnt, boom(x, wy, alt, size) } */
import * as THREE from 'three';
import { gorgeY, CX, footAt, deepAt, trackA, lineAt, BRIDGES, CROSS, DECK, EDGE, TRACK, BED, ICE_A, ICE_B, ROOF, SKYLIGHTS, vault } from './gorge.js';
import { WINTER_GLSL, SNOW, firKit } from './winter3d.js';
import { Soft, slabBox } from './coast3d.js';
import { h2, vn } from './landform.js';
const TAU = Math.PI * 2, { PI } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, rnd = (a = 0, b = 1) => a + Math.random() * (b - a), lin = h => new THREE.Color(h).toArray(), mul = (k, f) => k.map(v => v * f);
export const STRIP = 192, FIRST = -1, LAST = 44, FROM = 47, TILL = 90, KS = []; /* strips from FIRST * STRIP on; those of the ice, and the land before and behind it, from FROM on */
for (let k = 0; k <= LAST; k++) KS.push(k); for (let k = FROM; k <= TILL; k++) KS.push(k); KS.push(FIRST);
const iced = u => u > ICE_A && u < ICE_B, end = u => Math.min(u, ICE_B - u);
/* across: close together where the ledge breaks off and where the wall begins */
const SIDE = [5, 11, 17, 25, 33, 41, 48, 52, 55, 58, 61, 66, 78, 88, 93, 97, 100, 103, 106, 109, 112, 115, 118, 122, 126, 130, 135, 142, 152, 168, 190, 225, 275, 350], ACROSS = [...SIDE.map(v => -v).reverse(), 0, ...SIDE];
export const rail = u => lerp(2.4, DECK, ss(-60, 220, end(u))); /* (the ledge's height: what rolls on the rails stands on it, over the bridges too) */

export function lumpGeo(seed, det = 2) { const V = new THREE.Vector3(); const q = new THREE.IcosahedronGeometry(1, det), p = q.attributes.position; for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); const b = 1 + 0.24 * Math.sin(V.x * 3.1 + seed) * Math.cos(V.y * 2.7 + seed * 2) + 0.16 * Math.sin(V.z * 5.3 + V.x * 4 + seed); V.multiplyScalar(b); p.setXYZ(i, V.x, V.y, V.z); } q.computeVertexNormals(); const N = q.attributes.normal, at = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(3)).join(); if (!at.has(k)) at.set(k, [0, 0, 0]); const a = at.get(k); a[0] += N.getX(i); a[1] += N.getY(i); a[2] += N.getZ(i); } for (let i = 0; i < p.count; i++) { const a = at.get([p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(3)).join()), l = Math.hypot(...a) || 1; N.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); } return q; }

/* orange poles in a mass of snow that is about to go: the sign that it can be shot down */
export function poles(T, x, z, r, h = 1) { for (const s of [-1, 0, 1]) for (const [a, b, k] of [[-0.2, 0.55, [1.5, 0.32, 0.04]], [0.55, 0.85, [0.1, 0.09, 0.1]], [0.85, 1.35, [1.7, 0.36, 0.04]]]) T.rod([x - 0.45, a * h, s * z], [x - 0.45, b * h, s * z], r * 2.1, r * 2.1, k, 5); }

export function createGorge(c) {
  const { X3, FLY, W, smoke, fire } = c, root = new THREE.Group(), strips = new Map(), uT = { value: 0 }, wrecks = [], V = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), P = new THREE.Vector3(); let g = null, last = -1, mats = null, uf = null, slid = [], big = null, marks = null, corn = null, things = null, glows = null, rings = null, arrows = null, veil = null; let vaultY = 1; const mood = { k: 0, bright: 0, hall: 0 };
  root.visible = false;
  const flat = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, envMapIntensity: 0.3, ...o });

  /* ================= the ground */
  function groundMat() {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, envMapIntensity: 0.28 });
    m.onBeforeCompile = s => { Object.assign(s.uniforms, { uN: { value: c.noise }, uT });
      s.vertexShader = 'varying vec3 vP; varying vec3 vN2; attribute vec2 aG; varying vec2 vG; varying mat3 vRot;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vP = position; vN2 = normal; vG = aG; vRot = normalMatrix;');
      s.fragmentShader = `varying vec3 vP; varying vec3 vN2; varying vec2 vG; varying mat3 vRot; uniform sampler2D uN; uniform float uT; vec3 gN; float gRough; const float ICEA = ${ICE_A}., ICEB = ${ICE_B}.; ${WINTER_GLSL}
vec3 land(){ vec2 p = vec2(vP.x + vP.y * .55, vP.z); float h = vP.y; vec3 N = normalize(vN2);
  vec3 n1 = texture2D(uN, p / 230.).rgb, n2 = texture2D(uN, vec2(vP.z, h * 1.6 + vP.x * .3) / 61.).rgb, n3 = texture2D(uN, vec2(vP.z + vP.x, h * 1.3 + vP.x) / 23.).rgb, n4 = texture2D(uN, vec2(vP.z + vP.x * .5, h + vP.x) / 9.3).rgb;
  vec3 snow = snowAt(p, n1, n3, n4), rock = rockAt(vec2(vP.z, vP.x * .4), h * .55, n2, n3, n4); gRough = .9;
  float flat_ = N.y + (n3.g - .5) * .26 + (n2.r - .5) * .16, sn = smoothstep(.60, .74, flat_); /* snow lies where it can */
  float cr = abs(texture2D(uN, vec2(vP.z / 37., h / 90. + vP.x / 200.)).g - .5); rock *= mix(.42, 1., smoothstep(.0, .045, cr)); rock = mix(rock, snow * .8, smoothstep(.62, .74, n4.g * .5 + n2.b * .5) * smoothstep(.2, .5, N.y) * .7);
  /* ice where water ran down the wall */
  float w = texture2D(uN, vec2(vP.z / 150. + (n2.r - .5) * .05, .3 + h * .0007)).r, iw = smoothstep(.74, .79, w + (n3.r - .5) * .16 + (n4.g - .5) * .06) * smoothstep(-70., -20., h) * (1. - sn) * step(vG.y, .5); vec3 ice = mix(vec3(.24, .46, .60), vec3(.68, .84, .93), smoothstep(.3, .75, texture2D(uN, vec2(vP.z / 9., h / 120.)).g)); rock = mix(rock, ice, iw * .9); gRough = mix(gRough, .3, iw);
  vec3 col = mix(rock, snow, sn);
  /* the river far below: dark ice, a black thread of water in it */
  float r = vG.x + (n3.r - .5) * 3., hb = h + (n2.g - .5) * 16. + (n3.g - .5) * 8.; if (hb < ${(BED + 14).toFixed(1)}) { r += 16. * smoothstep(${(BED + 7).toFixed(1)}, ${(BED + 14).toFixed(1)}, hb); col = mix(vec3(.10, .24, .31), col, smoothstep(11., 15., r)); col = mix(col, vec3(.62, .76, .84), (1. - smoothstep(.0, .035, abs(texture2D(uN, vP.xz / 41.).r - .5))) * .7 * (1. - smoothstep(11., 14., r))); col = mix(vec3(.01, .035, .05), col, smoothstep(2., 4.5, r)); gRough = .35; }
  /* the ledge: trodden snow, gravel between the rails */
  if (vG.y > .5) { float t = vG.y - 1.; vec3 gravel = mix(vec3(.10, .10, .11), vec3(.26, .25, .26), n4.g); col = mix(col, gravel, (1. - smoothstep(6.5, 9., t + (n3.b - .5) * 5.)) * .85); col *= .95; }
  /* in the glacier all rock is under ice, and the snow has not come in */
  float inIce = smoothstep(ICEA - 30., ICEA + 60., -vP.z) * (1. - smoothstep(ICEB - 260., ICEB - 40., -vP.z)); if (inIce > 0. && vG.y < .5) { vec3 blue = mix(vec3(.05, .20, .36), vec3(.36, .66, .82), smoothstep(.25, .8, n2.g * .6 + n3.r * .5)); blue = mix(blue, vec3(.75, .9, .97), smoothstep(.035, .0, abs(n3.g - .5)) * .5); col = mix(col, blue, inIce * .9); gRough = mix(gRough, .3, inIce); }
  float deep = smoothstep(0., -90., h); col *= mix(1., .62, deep); col = mix(col, vec3(.20, .31, .47), deep * .42); /* blue air in the depth */
  gN = normalize(N + vec3(n4.r - .5, 0., n3.r - .5) * mix(.75, .2, sn) + vec3(0., (n2.g - .5) * .5, 0.) * (1. - sn)); return col; }
` + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb = land();').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
        .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vRot * gN); vec3 nonPerturbedNormal = normal;'); };
    m.customProgramCacheKey = () => 'gorge'; return m;
  }
  function* stripGeo(i) {
    const n = STRIP / 6 + 1, k = ACROSS.length, N = n * k, pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), aG = new Float32Array(N * 2), idx = new Uint16Array((n - 1) * (k - 1) * 6);
    for (let j = 0; j < n; j++) { if (j % 7 === 6) yield; const u = i * STRIP + j * 6, m = CX(u), l0 = footAt(u, 0), l1 = footAt(u, 1), wide = u < 0 ? 1 + 0.5 * ss(0, -400, u) : u > ICE_B ? 1 + 0.5 * ss(0, 400, u - ICE_B) : 1, t0 = trackA(0, u), t1 = trackA(1, u); for (let q = 0; q < k; q++) { const o = j * k + q, sd = ACROSS[q], a = m + (Math.abs(sd) < 90 ? sd : Math.sign(sd) * ((sd < 0 ? l0 : l1) + (Math.abs(sd) - 97) * (Math.abs(sd) < 97 ? 1 : wide))), y = gorgeY(a, u), e = 1.6, gx = (gorgeY(a + e, u) - gorgeY(a - e, u)) / (2 * e), gu = (gorgeY(a, u + e) - gorgeY(a, u - e)) / (2 * e), L = Math.hypot(gx, 1, gu), s = Math.abs(a - m);
      pos.set(u ? [a, y, -u] : [a, y - 0.4, 5], o * 3); /* (the first row reaches a little under the game's own land: no gap between the two) */ nor.set([-gx / L, 1 / L, gu / L], o * 3); aG[o * 2] = s; aG[o * 2 + 1] = s > EDGE + 3 && s < 96 && end(u) > 60 ? 1 + Math.min(Math.abs(a - t0), Math.abs(a - t1), 40) + 16 * (1 - ss(66, 190, u)) : 0; } }
    let o = 0; for (let j = 0; j < n - 1; j++) for (let q = 0; q < k - 1; q++) { const a = j * k + q, b = a + 1, d = a + k, e = d + 1; idx.set([a, b, e, a, e, d], o); o += 6; }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); G.setAttribute('aG', new THREE.BufferAttribute(aG, 2)); G.setIndex(new THREE.BufferAttribute(idx, 1)); G.computeBoundingSphere(); return G;
  }

  /* ================= what stands in it: the rails and their bridges, ice under the ledges, firs on the rim, telegraph poles, lamps */
  const TIMBER = lin(0x5a4432), TIMB2 = lin(0x3b2d22), STEEL = [0.42, 0.44, 0.5], ICE0 = [0.36, 0.58, 0.72], ICE1 = [0.74, 0.87, 0.95], WARM = [2.4, 1.35, 0.5];
  function* props(i) {
    const T = new Soft(), u0 = i * STRIP, u1 = u0 + STRIP, box = (a, b, d, e, f, h, k, t) => slabBox(T, a, b, d, e, f, h, k, t), rod = (a, b, r, k, r2 = r, n = 4) => T.rod(a, b, r, r2, k, n), over = u => BRIDGES.find(b => u > b - 6 && u < b + CROSS + 6);
    if (u1 > 90) for (let k = 0; k < 2; k++) for (let u = Math.max(u0, 90); u < u1; u += 6) { if (u > ICE_B - 90) break; if (u % 48 === 0) yield;
      const a = trackA(k, u + 3), da = (trackA(k, u + 6) - trackA(k, u)) / 6, y = rail(u) + 0.3, z = -(u + 3), br = over(u), mid = Math.abs(a - CX(u + 3)) < EDGE + 6;
      { const L = 5.4, w = 1.1; T.rod([a - L, y + 0.2, z - L * da], [a + L, y + 0.2, z + L * da], w, w, br ? TIMBER : TIMB2, 4); } for (const s of [-3.4, 3.4]) { const b = [trackA(k, u) + s, y + 1.4, -u], e = [trackA(k, u + 6) + s, y + 1.4, -(u + 6)]; rod(b, e, 0.5, STEEL, 0.5, 4); }
      if (br && mid) { /* the trestle: beams under the rails, legs down to the river's scree every fifth step, braces between them */
        const n = Math.round((u - br) / 6); for (const s of [-5.2, 5.2]) rod([trackA(k, u) + s, y - 1.6, -u], [trackA(k, u + 6) + s, y - 1.6, -(u + 6)], 1.2, TIMBER, 1.2, 4);
        if (n % 5 === 2) { const f = gorgeY(a, u + 3); for (const s of [-5, 5]) { rod([a + s, y - 2, z], [a + s * 2.3, f - 2, z], 1.5, TIMBER, 1.9, 5); } for (let q = 1; q < 5; q++) { const h = lerp(y - 2, f, q / 5), h1 = lerp(y - 2, f, (q - 1) / 5), x = 5 + 6.5 * q / 5, x1 = 5 + 6.5 * (q - 1) / 5; if (y - 2 - f < 12) break; rod([a - x, h, z], [a + x, h, z], 0.9, TIMB2); rod([a - x1, h1, z], [a + x, h, z], 0.6, TIMB2); } } }
    }
    yield; for (let u = u0; u < u1; u += 7) { if (end(u) < 60) continue; for (const s of [-1, 1]) { const r = h2(u, s + 3, 5), r2 = h2(s + 3, u, 6), d = deepAt(u), m = CX(u), f = footAt(u, s < 0 ? 0 : 1); if (r < 0.5 && d > 0.5) { const a = m + s * (EDGE - 0.5), y = rail(u) - 0.5, l = 5 + 15 * r2; T.rod([a, y, -u], [a + s * 0.5, y - l, -u], 0.9 + r2, 0.05, ICE1, 4); } /* icicles under the ledge */
      if (r2 > 0.8 && d > 0.4) { const a = m + s * (f - 1.5 - 4 * r); T.lump(a, rail(u), -u, 2 + 3.4 * r, 1.7 + 2.2 * r, [0.13, 0.13, 0.15], [0.66, 0.72, 0.82], u, a, rail(u) - 2, -u, 0); } } }
    /* where the two lines begin: a buffer stop, and the drifts the wind has laid over the ends */
    if (u0 <= 90 && u1 > 90) for (const k of [0, 1]) { const a = trackA(k, 94), y = rail(94), z = -94, S1 = [0.77, 0.81, 0.88]; for (const s of [-3.4, 3.4]) { rod([a + s, y - 0.5, z], [a + s, y + 4.6, z], 0.8, TIMB2); rod([a + s, y + 4, z], [a + s, y, z + 5], 0.6, TIMB2); } box(a - 5.6, y + 3, z - 0.9, a + 5.6, y + 5, z + 0.7, lin(0x8f2f22), S1);
      for (const [dx, u, q, h] of [[0, 72, 25, 5.2], [k ? 9 : -9, 90, 15, 3.6], [k ? -11 : 11, 60, 16, 3]]) T.lump(a + dx, gorgeY(a + dx, u) - 1.5, -u, q, h, S1, S1, u + k, a + dx, gorgeY(a + dx, u) - 60, -u, 1); }
    /* poles with a wire along the left ledge, a lamp on every other */
    for (let n = Math.ceil(Math.max(u0, 150) / 58); n * 58 < u1; n++) { const u = n * 58, s = n % 2 ? 1 : -1; if (over(u) || end(u) < 90) continue; const a = CX(u) + s * 62, y = rail(u), z = -u; rod([a, y - 1, z], [a, y + 11, z], 0.55, TIMB2, 0.42, 5); rod([a - 2.4, y + 9.6, z], [a + 2.4, y + 9.6, z], 0.35, TIMB2); if (n % 4 < 2) { T.lump(a + s * 2.6, y + 8.2, z, 1.25, 1.4, WARM, WARM, 1, a, y, z, 0); } }
    /* firs on the rim and before the mouth */
    yield; const KT = firKit(); let n = 0; for (let u = u0 + 3; u < u1; u += 9) for (const s of [-1, 1]) for (let q = 0; q < 6; q++) { if (s < 0 && !q && ++n % 6 === 0) yield; const r = h2(u, q * 2 + s, 11), r2 = h2(q * 2 + s, u, 12), out = 40 + 34 * q + 20 * r, a = CX(u) + s * (footAt(u, s < 0 ? 0 : 1) + out), y = gorgeY(a, u); if (u > ICE_A - 50 && u < ICE_B + 60) continue; if (vn(a / 60, u / 60, 13) + 0.2 * r2 < 0.62) continue; const z = 6.4 + 4 * r2; T.stamp(KT[Math.floor(r2 * 3.99)], a, y - 0.8, -u, z, r * TAU, 0.85 + 0.25 * r, z * 1.25); }
    yield; return T.size ? T.geo() : null;
  }
  /* ================= the ice. Its vault: seen from inside only; its two faces; the light that falls through where it has broken in */
  function iceMat() {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0, envMapIntensity: 0.55, side: THREE.FrontSide });
    m.onBeforeCompile = s => { s.uniforms.uN = { value: c.noise }; s.vertexShader = 'varying vec3 vP; attribute float aL; varying float vL;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vP = position; vL = aL;');
      s.fragmentShader = `varying vec3 vP; varying float vL; uniform sampler2D uN; vec3 iceE;\n` + s.fragmentShader.replace('#include <map_fragment>', `
  { vec3 n1 = texture2D(uN, vec2(vP.z + vP.x * .4, vP.y * 1.2) / 190.).rgb, n2 = texture2D(uN, vec2(vP.z * .5 + vP.x, vP.y) / 47.).rgb, n3 = texture2D(uN, vec2(vP.z + vP.x, vP.y * 1.3) / 17.).rgb;
    float band = fract(vP.y / 33. + n1.g * 2.6 + vP.z * .0016), d = smoothstep(.2, .85, n1.r * .55 + n2.g * .5); vec3 col = mix(vec3(.018, .10, .22), vec3(.17, .47, .66), d); col = mix(col, vec3(.62, .84, .93), smoothstep(.80, .98, band) * .45 + smoothstep(.045, .0, abs(n2.r - .5)) * .42); col *= .8 + .4 * n3.g;
    col = mix(col, vec3(.80, .87, .95), smoothstep(1.2, 2., vL)); iceE = col * (vec3(.20, .42, .58) * (.35 + .9 * smoothstep(70., 270., vP.y)) * step(vL, 1.05) + vec3(1.0, 1.05, 1.1) * smoothstep(.05, 1., min(vL, 1.)) * step(vL, 1.05)); diffuseColor.rgb = col;
    if (vViewPosition.z < 26.) discard; }`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += iceE;'); };
    m.customProgramCacheKey = () => 'glacier'; return m;
  }
  /* aL: 0 .. 1 how much daylight comes through there (the vault); 2 snow on the faces */
  function icicleMat() { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, emissive: 0x123f5c, emissiveIntensity: 0.6 }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'if (vViewPosition.z < 300.) discard;'); }; m.customProgramCacheKey = () => 'icicle'; return m; } /* (none right before the eye) */
  function mesh(P0, L, idx, mat) { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P0), 3)); G.setAttribute('aL', new THREE.BufferAttribute(new Float32Array(L), 1)); G.setIndex(idx); G.computeVertexNormals(); G.computeBoundingSphere(); return new THREE.Mesh(G, mat); }
  function vaultMesh(i) {
    const P0 = [], L = [], idx = [], n = STRIP / 8 + 1, k = 45; for (let j = 0; j < n; j++) { const u = i * STRIP + j * 8; for (let q = 0; q < k; q++) { const [a, y] = vault(u, PI * q / (k - 1)); let l = 0; for (const s of SKYLIGHTS) if (y > ROOF * 0.55) l = Math.max(l, 1 - ss(s.r, s.r * 2.6, Math.hypot(u - s.u, a - CX(u) - s.a))); P0.push(a, y, -u); L.push(Math.max(l, 0.75 * ss(ICE_B - 420, ICE_B, u))); } }
    for (let j = 0; j < n - 1; j++) for (let q = 0; q < k - 1; q++) { const a = j * k + q, b = a + 1, d = a + k, e = d + 1; if (L[a] > 0.985 && L[e] > 0.985 && i * STRIP + j * 8 < ICE_B - 60) continue; idx.push(a, b, e, a, e, d); }
    return mesh(P0, L, idx, mats.glacier);
  }
  /* a face of the glacier: a cliff with the hall's opening in it, broken in steps; f: which way it looks (-1 back down the gorge, 1 out over the far land) */
  function faceMesh(at, f) {
    const P0 = [], L = [], idx = [], k = 61, rows = 15; for (let j = 0; j < rows; j++) for (let q = 0; q < k; q++) { const th = PI * q / (k - 1), [a, y] = vault(at, th), t = j / (rows - 1), c0 = Math.cos(th), ex = lerp(0, 430, t ** 1.25), top = 385 + 50 * (vn(q / 5, 3, 71) - 0.5) + 24 * (vn(q / 1.7, 5, 72) - 0.5), a1 = a + Math.sign(c0) * Math.abs(c0) ** 0.5 * ex, y1 = lerp(y, Math.max(top * Math.sin(th) ** 0.25, -30), t ** 0.9) - (Math.abs(c0) > 0.97 ? 34 * t : 0), step = 26 * vn(a1 / 34, y1 / 70, 73) + 13 * vn(a1 / 12, y1 / 25, 74); P0.push(a1, y1, -(at + f * (8 + step * ss(0, 0.12, t) - 34 * t))); L.push(j === rows - 1 ? 2 : j === rows - 2 ? 1.5 : 1.06); }
    for (let j = 0; j < rows - 1; j++) for (let q = 0; q < k - 1; q++) { const a = j * k + q, b = a + 1, d = a + k, e = d + 1; if (f < 0) idx.push(a, d, e, a, e, b); else idx.push(a, e, d, a, b, e); }
    const m = mesh(P0, L, idx, mats.glacier); m.castShadow = false; m.userData.ice = true; return m;
  }
  function shaft(s) { const h = ROOF + 24, q = new THREE.CylinderGeometry(s.r * 0.9, s.r * 1.7, h, 20, 14, true), p = q.attributes.position, col = []; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / h + 0.5; p.setX(i, p.getX(i) + (1 - t) * -s.a * 0.9); col.push(...[0.34, 0.52, 0.64].map(v => v * t * t * 0.4 * (1 - ss(0.72, 0.98, t)))); } q.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); const m = new THREE.Mesh(q, mats.shaft); m.position.set(CX(s.u) + s.a, h / 2 - 40, -s.u); m.renderOrder = 4; m.userData.u = s.u; return m; }
  function icicles(i) { const T = new Soft(), u0 = i * STRIP; for (let n = 0; n < 34; n++) { const u = u0 + STRIP * h2(n, i, 81), th = PI * (0.16 + 0.68 * h2(i, n, 82)), [a, y] = vault(u, th); if (!iced(u) || SKYLIGHTS.some(s => Math.hypot(u - s.u, a - CX(u) - s.a) < s.r * 1.5)) continue; const l = 16 + 46 * h2(n, i, 83) ** 2; T.rod([a, y + 4, -u], [a, y - l, -u], 2 + l * 0.05, 0.2, [0.14, 0.38, 0.56], 5); } return T.size ? T.geo() : null; }
  function* making(i) { if (!mats) build(); const grp = new THREE.Group(), m = new THREE.Mesh(yield* stripGeo(i), mats.ground); yield; const p = yield* props(i); yield; m.receiveShadow = m.castShadow = true; grp.add(m); if (p) { const q = new THREE.Mesh(p, mats.prop); q.castShadow = q.receiveShadow = true; grp.add(q); } if (iced((i + 0.5) * STRIP)) { const hang = m => { m.userData.ice = true; grp.add(m); }; hang(vaultMesh(i)); yield; const ic = icicles(i); if (ic) hang(new THREE.Mesh(ic, mats.icicle)); for (const s of SKYLIGHTS) if (Math.floor(s.u / STRIP) === i) grp.add(shaft(s)); } if (i * STRIP === ICE_A) grp.add(faceMesh(ICE_A, -1)); if ((i + 1) * STRIP === ICE_B) grp.add(faceMesh(ICE_B, 1)); root.add(grp); strips.set(i, grp); }
  let job = null; /* the strip in work: { i, it } */
  function make(i) { if (strips.has(i)) return strips.get(i); const it = job && job.i === i ? job.it : making(i); if (job && job.i === i) job = null; while (!it.next().done); return strips.get(i); }

  /* ================= snow on the move: lumps (one mesh, many places), the cornices, the front of the avalanche */
  const MANY = 150, FRONT = 150, ARMS = 210;
  function build() {
    mats = { ground: groundMat(), glacier: iceMat(), icicle: icicleMat(), shaft: new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec3 color; varying vec3 vC; varying vec3 vN; varying vec3 vV; void main(){ vC = color; vN = normalMatrix * normal; vec4 p = modelViewMatrix * vec4(position, 1.); vV = -p.xyz; gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec3 vC; varying vec3 vN; varying vec3 vV; void main(){ float k = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(vC * k * k * k * 1.3, 1.); }' }), ring: new THREE.MeshBasicMaterial({ color: 0xff7a30, transparent: true, opacity: 0.9, depthWrite: false, depthTest: false, fog: false, toneMapped: false }), veil: new THREE.MeshBasicMaterial({ color: 0xf2f6fc, transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false }), glow: new THREE.MeshBasicMaterial({ map: glowTex(), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }), prop: flat(), snow: new THREE.MeshStandardMaterial({ color: 0xe8eefa, roughness: 1, envMapIntensity: 0.4, emissive: 0x8fa2c4, emissiveIntensity: 0.36 }), stone: flat({ vertexColors: false, color: 0x55565e, roughness: 1 }), ice: new THREE.MeshStandardMaterial({ color: 0x86c4e6, roughness: 0.16, metalness: 0, transparent: true, opacity: 0.86, emissive: 0x1d5f88, emissiveIntensity: 0.55, envMapIntensity: 1 }), thin: new THREE.MeshStandardMaterial({ color: 0xffc860, roughness: 0.2, transparent: true, opacity: 0.9, emissive: 0xff7a08, emissiveIntensity: 0.9 }), warn: new THREE.MeshBasicMaterial({ map: hatch(), transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false }), hot: new THREE.MeshBasicMaterial({ color: 0xff5a2a }) };
    const inst = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = 0; root.add(m); return m; };
    slid = inst(lumpGeo(1, 1), mats.snow, MANY); big = inst(lumpGeo(4, 2), mats.snow, FRONT + ARMS + 90); slid.castShadow = true; big.renderOrder = 3;
    { const T = new Soft(); for (let i = 0; i < 9; i++) { const u = (i - 4) / 4, k = 1 - Math.abs(u) ** 2.4 * 0.7; T.lump(0, 0, u * 0.9, 0.34 * k, 0.42 * k, [0.52, 0.62, 0.78], [0.86, 0.9, 0.96], i, 1, -1, u, 1); } poles(T, 0.45, 0.6, 0.012, 0.62); corn = inst(T.geo(), mats.prop, 60); corn.castShadow = true; }
    const st = lumpGeo(7, 1), cap = new THREE.SphereGeometry(0.86, 9, 5, 0, TAU, 0, 1.0); things = { boulder: inst(st, mats.stone, 24), cap: inst(cap, mats.snow, 24), ice: inst(pillar(), mats.ice, 40), thin: inst(pillar(), mats.thin, 8), wagon: inst(wagon(), mats.prop, 6), spike: inst(new THREE.ConeGeometry(1, 1, 7).rotateX(PI), new THREE.MeshStandardMaterial({ color: 0x3f8fc0, roughness: 0.2, flatShading: true, emissive: 0x0d4a70, emissiveIntensity: 0.7 }), 14) }; for (const k in things) things[k].castShadow = true;
    glows = inst(new THREE.PlaneGeometry(1, 1).rotateX(-0.45), mats.glow, 32); rings = inst(new THREE.RingGeometry(0.82, 1, 28).rotateX(-PI / 2), mats.ring, 28); rings.renderOrder = 5;
    { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 1, 1, 0, 0, 1, 0, -0.7, 0, 0, 0.3, -1, 0, -0.7, -1, 0, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]); const m = mats.ring.clone(); m.color.setHex(0xff3a1c); m.side = THREE.DoubleSide; arrows = inst(q, m, 28); arrows.renderOrder = 5; } /* (points along +z: down the gorge) */
    veil = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), mats.veil); veil.renderOrder = 90; veil.visible = false; veil.frustumCulled = false; root.add(veil);
    marks = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), mats.warn.clone()); m.renderOrder = 5; m.visible = false; root.add(m); return m; });
  }
  function glowTex() { const k = document.createElement('canvas'); k.width = k.height = 64; const x = k.getContext('2d'), q = x.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,210,140,1)'); q.addColorStop(0.2, 'rgba(255,160,70,0.5)'); q.addColorStop(1, 'rgba(255,110,30,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(k); }
  function hatch() { const k = document.createElement('canvas'); k.width = k.height = 128; const x = k.getContext('2d'); x.clearRect(0, 0, 128, 128); x.fillStyle = 'rgba(255,70,30,0.16)'; x.fillRect(0, 0, 128, 128); x.strokeStyle = 'rgba(255,120,60,0.55)'; x.lineWidth = 9; for (let i = -128; i < 256; i += 32) { x.beginPath(); x.moveTo(i, 128); x.lineTo(i + 128, 0); x.stroke(); } x.strokeStyle = 'rgba(60,8,0,0.8)'; x.lineWidth = 8; x.strokeRect(4, 4, 120, 120); x.strokeStyle = 'rgba(255,150,70,1)'; x.lineWidth = 4; x.strokeRect(4, 4, 120, 120); const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; return t; }
  /* a pillar of ice, from the river to over the ship: 1 across, y in px */
  function pillar() { const q = new THREE.CylinderGeometry(0.62, 0.86, 1, 7, 6), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 + 0.16 * Math.sin(y * 17 + 1) + 0.1 * Math.sin(p.getX(i) * 9 + y * 5); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k * 0.86); } const n = q.toNonIndexed(); n.computeVertexNormals(); return n; }
  function wagon() { const T = new Soft(), k = lin(0x5b2c22); slabBox(T, -9, 2, -13, 9, 4, 13, lin(0x24262b)); slabBox(T, -8, 4, -12, 8, 9, 12, k, mul(k, 1.3)); for (let i = 0; i < 6; i++) T.rod([-4 + 8 * (i % 2), 9, -8 + 8 * ((i / 2) | 0)], [-4 + 8 * (i % 2), 14.5, -8 + 8 * ((i / 2) | 0)], 3.1, 2.9, i % 2 ? lin(0x8a2a1c) : lin(0xa8371f), 9); for (const z of [-12.6, 12.6]) T.lump(0, 11, z, 1.8, 1.8, [3, 0.7, 0.2], [3, 0.9, 0.3], 1, 0, 11, z, 0); return T.geo(); }

  /* ================= where it is. The pivot (a point of the screen and what of the gorge lies there) and the turn give the root its place */
  const local = (x, wy, out = V) => { out.set(X3(x) - root.position.x, 0, wy - root.position.z); return out.applyAxisAngle(P.set(0, 1, 0), -root.rotation.y); };
  function pose() { const [x, y, a, u] = g.pivot, sc = c.info().scroll; root.rotation.y = g.yaw; V.set(a, 0, -u).applyAxisAngle(P.set(0, 1, 0), g.yaw); root.position.set(X3(x) - V.x, 0, y - sc - V.z); root.updateMatrixWorld(); }
  const world = (a, y, u, out = V) => root.localToWorld(out.set(a, y, -u));
  const near = u => { const [, y, , pu] = g.pivot; return (u - pu) * (g.yaw > PI / 2 ? 1 : -1) < c.info().H - y + 120; };

  const WHITE = f => [0.84, 0.89, 0.97, 0.62 * (1 - f) * Math.min(1, f * 6)], DUSTC = f => [0.36, 0.35, 0.36, 0.6 * (1 - f) * Math.min(1, f * 5)], FLAME = f => [1.6 - f * 0.5, 0.75 - f * 0.5, 0.2 - f * 0.16, 0.8 * (1 - f)], DARK = f => [0.06 + f * 0.2, 0.055 + f * 0.19, 0.05 + f * 0.18, 0.7 * (1 - f) * Math.min(1, f * 7)], SPARK = f => [1.8, 1.2 - f * 0.6, 0.5 - f * 0.4, 1 - f], CHIP = f => [0.75, 0.92, 1.05, 0.9 * (1 - f)];
  const puff = (v, r, s, life, col, vy = 0.3, spread = 0.6) => smoke.add({ x: v.x + rnd(-r, r), y: v.y + rnd(-r, r) * 0.4, z: v.z + rnd(-r, r), vx: rnd(-spread, spread), vy: rnd(0.3, 1) * vy, vz: rnd(-spread, spread), life: rnd(0.7, 1.2) * life, s0: s * 0.45, s1: s * rnd(0.9, 1.4), c: col, drag: 0.97, rise: -0.004 });
  function event(e) {
    if (e.k === 'spark' || e.k === 'scrape') { const sc = c.info().scroll; for (let i = 0; i < (e.k === 'scrape' ? 5 : 3); i++) fire.add({ x: X3(e.x), y: FLY, z: e.y - sc, vx: rnd(-0.8, 0.8), vy: rnd(0.1, 0.8), vz: rnd(-0.6, 0.6), life: rnd(7, 14), s0: 2, s1: 0.4, c: SPARK, drag: 0.92 }); if (Math.random() < 0.6) puff(V.set(X3(e.x), FLY, e.y - sc), 2, 9, 34, WHITE); }
    else if (e.k === 'clang') { for (let i = 0; i < 5; i++) fire.add({ x: X3(e.x), y: FLY - 6, z: e.y - c.info().scroll + 6, vx: rnd(-1, 1), vy: rnd(0.2, 0.9), vz: rnd(0, 1), life: rnd(8, 15), s0: 2.4, s1: 0.5, c: CHIP, drag: 0.92 }); }
    else if (e.k === 'crack') { for (let i = 0; i < 14; i++) puff(world(CX(e.u) + e.s * rnd(118, 150), 100, e.u + rnd(-30, 30)), 5, 16, 80, WHITE, -0.5, 0.2); }
    else if (e.k === 'slide') { for (let i = 0; i < 26; i++) puff(world(CX(e.u) + e.s * rnd(70, 140), rnd(20, 110), e.u + rnd(-e.half, e.half)), 6, 30, 90, WHITE, 0.2, 1.1); }
    else if (e.k === 'ice' || e.k === 'stone') { const sc = c.info().scroll; for (let i = 0; i < 16; i++) (i < 11 ? fire : smoke).add({ x: X3(e.x) + rnd(-6, 6), y: FLY + rnd(-14, 20), z: e.y - sc, vx: rnd(-1.6, 1.6), vy: rnd(-0.2, 1.5), vz: rnd(-1.2, 1.2), life: rnd(16, 40), s0: rnd(2, 5), s1: i < 11 ? 1 : 14, c: i < 11 ? CHIP : e.k === 'ice' ? WHITE : DUSTC, drag: 0.96, rise: -0.05 }); }
    else if (e.k === 'fall') { for (let i = 0; i < 12; i++) puff(world(e.a, 18, e.u), 8, 20, 60, DUSTC, 0.5, 0.9); }
    else if (e.k === 'burn') { const v = world(e.a, rail(e.u) + 22, e.u); for (let i = 0; i < 2; i++) { smoke.add({ x: v.x + rnd(-6, 6), y: v.y, z: v.z + rnd(-10, 10), vx: rnd(-0.2, 0.2), vy: rnd(0.3, 0.7), vz: rnd(0.2, 0.6), life: rnd(50, 90), s0: 7, s1: rnd(18, 30), c: DARK, drag: 0.98 }); fire.add({ x: v.x + rnd(-7, 7), y: v.y - 3, z: v.z + rnd(-12, 12), vx: 0, vy: rnd(0.2, 0.6), vz: rnd(0, 0.4), life: rnd(12, 24), s0: 8, s1: 2, c: FLAME, drag: 0.92 }); } }
    else if (e.k === 'through') { for (let i = 0; i < (e.few ? 5 : 26); i++) puff(world(e.a, rail(e.u) + rnd(4, 40), e.u + rnd(-14, 14)), 9, 34, 70, WHITE, 0.6, 1.5); }
    else if (e.k === 'burst') { for (let i = 0; i < 70; i++) puff(world(rnd(-90, 90), rnd(4, 170), ICE_B + rnd(-30, 90)), 10, 46, 130, WHITE, 0.5, 1.6); }
  }
  /* a fallen car: it tips off the ledge, turns over and lies burning on the river's scree; the locomotives stay, thrown across their rails */
  function wreckOf(w) { const K = c.kit(w.w), grp = new THREE.Group(), m = new THREE.Mesh(w.car ? K.cars[['main', 'rocket', 'aa'][w.car - 1]] : K.loco, c.burnt); m.castShadow = true; grp.add(m); if (!w.car) { const h = new THREE.Mesh(K.head, c.burnt); h.position.set(...c.headAt); h.rotation.x = 0.14; grp.add(h); } grp.rotation.order = 'YXZ'; root.add(grp); return { w, grp, crash: false }; }
  function wreckFrame(o, fresh, gf) {
    const w = o.w, t = w.t, y0 = rail(w.u), G = o.grp; if (!w.falls) { G.position.set(w.a - w.s * 3, y0 - 1, -w.u); G.rotation.set(0.06, -w.h + 0.3 * w.s, 0.2 * w.s); }
    else { const f = t / 60, tip = ss(0, 26, t), a = w.a - w.s * (10 * tip + 34 * f), fl = gorgeY(a, w.u) + 5, y = y0 + 6 * Math.sin(Math.min(1, t / 26) * PI) - Math.max(0, t - 16) ** 2 * 0.032, end = y <= fl; if (!o.crash) { G.position.set(a, Math.max(fl, y), -w.u - 10 * f); G.rotation.set(-0.5 * f, -w.h + f * 0.5, w.s * 1.9 * f); } if (end && !o.crash) { o.crash = true; const v = world(a, fl, w.u); c.boom(v.x + W / 2, v.z, fl + 4, 26); for (let i = 0; i < 12; i++) puff(v, 10, 34, 90, WHITE, 0.4, 1.4); } }
    if (!fresh || !near(w.u)) return; const v = G.getWorldPosition(V); if ((gf + w.car) % 4 === 0) smoke.add({ x: v.x + rnd(-8, 8), y: v.y + 18, z: v.z + rnd(-12, 12), vx: rnd(-0.05, 0.2), vy: rnd(0.35, 0.7), vz: rnd(-0.05, 0.05), life: rnd(70, 110), s0: 7, s1: rnd(20, 32), c: DARK, drag: 0.988 }); if ((gf + w.car) % 2 === 0) fire.add({ x: v.x + rnd(-8, 8), y: v.y + 16, z: v.z + rnd(-14, 14), vx: 0, vy: rnd(0.2, 0.5), vz: 0, life: rnd(14, 24), s0: 7, s1: 2, c: FLAME, drag: 0.92 });
  }

  const put = (m, n, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => m.setMatrixAt(n, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)));
  const done = (m, n) => { m.count = n; m.instanceMatrix.needsUpdate = true; m.visible = n > 0; };
  function snowFrame(fresh, gf) {
    /* the cornices still up; those shot down are gone */
    let n = 0; for (const q of g.corn) { if (q.down || !near(q.u) || n >= 60 || Math.abs(q.u - g.pivot[3]) > 760) continue; const f = footAt(q.u, q.s < 0 ? 0 : 1), a = CX(q.u) + q.s * (f + 25), y = gorgeY(CX(q.u) + q.s * (f + 33), q.u), sh = q.hp < 9 ? Math.sin(gf * 1.3) * (9 - q.hp) * 0.12 : 0; put(corn, n++, a + sh, y + 3, -q.u, -q.s * 38, 26, q.half * 1.15); } done(corn, n);
    /* slides: lumps that run down the wall, over the ledge, and drop into the gorge */
    n = 0; g.slides.forEach((q, i) => { const m = marks[i]; if (m) { const c0 = CX(q.u), on = q.t < q.warn + 10; m.visible = on; if (on) { const over = c.B().SLIDE.over, a = c0 + q.s * (102 - over) / 2 - 0, w = 102 + over; m.position.set(c0 + q.s * (w / 2 - over), FLY - 1, -q.u); m.scale.set(w, 1, q.half * 2 - 8); m.material.opacity = clamp(q.t / 14, 0, 1) * (0.55 + 0.4 * Math.sin(gf * (q.t > q.warn - 28 ? 0.6 : 0.25))); } }
      if (fresh && q.t < q.warn && gf % 3 === 0) puff(world(CX(q.u) + q.s * rnd(100, 135), rnd(50, 100), q.u + rnd(-q.half, q.half)), 3, 10, 40, q.k === 'rock' ? DUSTC : WHITE, -0.9, 0.2);
      if (q.t < q.warn) return; const T = q.t - q.warn; for (let k = 0; k < 22 && n < MANY; k++) { const r = h2(k, q.u | 0, 3), r2 = h2(q.u | 0, k, 4), t = (T - 16 * r) / 34; if (t < 0) continue; const a = CX(q.u) + q.s * lerp(135, -30, Math.min(t, 1.5)), g0 = gorgeY(a, q.u), y = t < 1 ? Math.max(g0 + 3, lerp(118, 22, Math.min(1, t * 1.15) ** 1.5)) : Math.max(g0 + 2, 22 - (t - 1) * (t - 1) * 190), z = 5 + 11 * r2 * r2; if (t > 1.5) { if (T > 200) continue; } put(slid, n++, a, y, -(q.u + (r * 2 - 1) * q.half), z, z * 0.86, z, t * 5 + k, k, -q.s * t * 6); if (fresh && k % 5 === 0 && t < 1.4 && gf % 2) puff(world(a, y, q.u + (r * 2 - 1) * q.half), 4, 26, 60, q.k === 'rock' ? DUSTC : WHITE, 0.3, 0.7); } });
    for (let i = g.slides.length; i < marks.length; i++) marks[i].visible = false; done(slid, n);
    slid.material = g.slides.length && g.slides[g.slides.length - 1].k === 'rock' ? mats.stone : mats.snow;
  }
  /* the avalanche: a wall of cloud as high as the gorge, billows that roll over each other. uf: how far up the gorge its front is */
  function frontFrame(fresh, gf) {
    const H = c.info().H, pu = g.pivot[3]; let want = null, n = 0; const t = c.info().gf, spill = g.ph === 'turn' || g.ph === 'end';
    /* from the rims: on both sides, all along the gorge, the snow comes over the edge and pours down the walls */
    const over = g.ph === 'quake' ? ss(55, 150, g.t) : g.ph === 'dive' ? 1 : g.ph === 'run' ? 1 - ss(60, 160, g.t) : 0;
    if (over > 0) for (let i = 0; i < ARMS; i++) { const s = i & 1 ? 1 : -1, r = h2(i, 5, 8), r2 = h2(i, 6, 8), r3 = h2(i, 7, 8), cyc = (t * (0.011 + 0.006 * r2) + r) % 1, cell = 900 / ARMS, base = g.u - 60, k = Math.floor((base - i * cell) / 900) + 1, u = i * cell + k * 900; if (r3 > over || u > ICE_A - 30) continue; const f = footAt(u, s < 0 ? 0 : 1), fall = ss(0.45, 1, cyc), a = CX(u) + s * (f + lerp(95 + 30 * r2, 4 - 16 * fall, cyc)), z = (9 + 15 * r2) * Math.sin(Math.min(1, cyc * 5) * PI / 2) * (1 - ss(0.9, 1, cyc)); put(big, n++, a, Math.max(gorgeY(a, u) + z * 0.3, lerp(128, 14, fall ** 1.6)), -u, z * 1.1, z, z * 1.25, -cyc * 9, i, s * cyc * 6); if (fresh && (i + t) % 9 === 0 && near(u)) puff(world(a, gorgeY(a, u) + 10, u), 6, 46, 60, WHITE, 0.4, 0.8); }
    /* the front behind the ship: it fills the hall */
    if (g.ph === 'run' || g.ph === 'dive') want = g.u + (H - g.front); else if (g.ph === 'out' || spill) want = g.fu; if (want === null) { uf = null; done(big, n); return; } uf = want;
    for (let i = 0; i < FRONT; i++) { const r = h2(i, 1, 8), r2 = h2(i, 2, 8), r3 = h2(i, 3, 8), row = i % 5, cyc = ((t * (0.010 + 0.006 * r3) + r) % 1), u = uf - (14 + row * 17 + 20 * r2 - 16 * Math.sin(cyc * PI)), side = (i / FRONT * 7.3) % 1 * 2 - 1, half = Math.min(footAt(u, side < 0 ? 0 : 1), 110) - 6 + (iced(u) ? 0 : row * 9), a = CX(u) + side * half, z = (13 + 13 * r3 + row * 3.4) * (0.75 + 0.25 * Math.sin(cyc * PI)), low = lerp(-34, 4, Math.abs(side) ** 3), y = low + 20 + row * (spill ? 26 : 17) * (0.6 + 0.4 * r2) + 22 * Math.sin(cyc * PI) + (g.ph === 'run' ? 34 * side ** 4 : 0);
      put(big, n++, a, Math.max(iced(u) ? -90 : gorgeY(a, u) - z * 0.3, y - z * 0.5), -u, z * 1.12, z, z, cyc * 5 + i, i * 1.7, r * 6); }
    if (spill) for (let i = 0; i < 90; i++) { const r = h2(i, 9, 8), r2 = h2(i, 10, 8), sd = r * 2 - 1, k = ss(ICE_B - 40, ICE_B + 100, uf), u = Math.max(ICE_B - 20, uf - 6 - 70 * sd * sd * k - 40 * r2), a = sd * (95 + 75 * k), z = 13 + 15 * r2; put(big, n++, a, Math.max(gorgeY(a, u), 0) + z * 0.4 + 14 * r2 * (1 - Math.abs(sd)), -u, z * 1.2, z, z, u * 0.05 + i, i, 0); }
    done(big, n); if (fresh && near(uf)) for (let i = 0; i < 5; i++) puff(world(CX(uf) + rnd(-90, 90), rnd(-10, 46), uf - rnd(-8, 26)), 8, 40, 46, WHITE, 0.6, 0.9);
  }
  function thingsFrame(fresh, gf) {
    const N = { boulder: 0, ice: 0, thin: 0, wagon: 0, spike: 0 }; let nr = 0; for (const e of g.things) { const u = e.u, a = e.a, h = e.hit > 0 && gf & 1 ? 1.12 : 1;
      if (e.k === 'boulder' && N.boulder < 24) { const r = e.hw * 1.02 * h, y = FLY - 2 + 4 * Math.abs(Math.sin(e.spin * 0.7)); put(things.boulder, N.boulder, a, y, -u, r, r * 0.92, r, e.spin, e.spin * 0.4, 0); put(things.cap, N.boulder, a, y + r * 0.25, -u, r, r * 0.8, r); N.boulder++; if (fresh && gf % 3 === 0) puff(world(a, FLY - 8, u), 5, 15, 40, WHITE, 0.1, 0.4); }
      else if (e.k === 'ice') { const k = e.thin ? 'thin' : 'ice', cap = e.thin ? 8 : 40; if (N[k] >= cap) continue; const r = h2(Math.round(a), e.row, 6), f = Math.max(-70, gorgeY(a, u) - 4), top = FLY + 20 + 22 * r; put(things[k], N[k]++, a, (f + top) / 2, -u, 11.5 * h, top - f, 10.5 * h, 0, r * 6, 0.05 * (r - 0.5)); }
      else if (e.k === 'spike' && N.spike < 14) { const d = e.gt - e.wait, L = 92, tip = d < -16 ? ROOF - 62 + (e.gt > e.wait - 40 ? Math.sin(gf * 1.7) * 2 : 0) : Math.max(gorgeY(a, u) - 8, lerp(ROOF - 62, FLY - 40, Math.max(0, (d + 16) / 16) ** 1.7)); put(things.spike, N.spike++, a, tip + L / 2, -u, 12 * h, L, 12 * h); if (d < 6) { const f = clamp(e.gt / e.wait, 0, 1); put(rings, nr++, a, FLY, -u, 14, 1, 14); put(rings, nr++, a, FLY, -u, lerp(46, 14, f), 1, lerp(46, 14, f)); } }
      else if (e.k === 'wagon' && N.wagon < 6) { const da = (trackA(g.trains[1].line, u + 8) - trackA(g.trains[1].line, u - 8)) / 16; put(things.wagon, N.wagon++, a, rail(u) + 1.5, -u, h, h, h, 0, -Math.atan(da), 0); if (fresh && gf % 2) { world(a, rail(u) + 16, u); fire.add({ x: V.x, y: V.y, z: V.z, vx: 0, vy: 0.2, vz: 0, life: 12, s0: gf % 20 < 10 ? 12 : 5, s1: 2, c: SPARK, drag: 0.9 }); } } }
    done(things.boulder, N.boulder); done(things.cap, N.boulder); done(things.ice, N.ice); done(things.thin, N.thin); done(things.wagon, N.wagon); done(things.spike, N.spike); done(rings, nr);
  }

  /* ================= every picture. Gives back whether the gorge is there */
  function frame() {
    const i = c.info(), gf = i.gf, B = c.B(); g = B.gw && B.gw(); const PL = B.plan && B.plan(), D = PL && PL.plan && PL.plan.land3; if (!D || !D.winter) { root.visible = false; g = null; return false; }
    if (!g) { const u = PL.planY0 - i.H + i.scroll - D.G0; if (u < -i.H - 520) { root.visible = false; return false; } g = { ph: 'far', t: 0, u, v: 0, yaw: 0, pivot: [W / 2, i.H, 0, u], held: true, slides: [], corn: B.gorgeShape.CORNICES, wrecks: [], things: [], trains: [] }; } /* (the mouth is seen before the fight begins) */
    const fresh = gf !== last; last = gf; uT.value = gf / 60; root.visible = true; pose();
    /* the strips in the picture: only those past the mouth while the game's own land lies before it */
    const [, py, , pu] = g.pivot, dir = g.yaw > PI / 2 ? -1 : 1, turn = g.ph === 'turn', lo = turn ? pu - 760 : dir > 0 ? pu - (i.H - py) - 130 : pu - py - 900, hi = turn ? pu + 760 : dir > 0 ? pu + py + 900 : pu + (i.H - py) + 170, first = g.held ? 0 : FIRST; let made = 0;
    const vy = pu > FROM * STRIP - 400 ? Math.max(1, (c.eye() + 58) / 240) : 1; vaultY = vy;
    for (const k of KS) { const inn = (k + 1) * STRIP > lo && k * STRIP < hi && k >= first; let s = strips.get(k); if (inn && !s && (made < 2 || Math.abs(k * STRIP - pu) < 500)) { s = make(k); made++; } if (s) { s.visible = inn; if (s.children[1]) s.children[1].visible = Math.abs((k + 0.5) * STRIP - pu) < 800; for (const m of s.children) { if (m.userData.ice) { if (inn) m.scale.y = vy; } else if (m.userData.u) { m.scale.y = vy; m.position.y = ((ROOF + 24) / 2 - 40) * vy; } if (m.userData.u) m.visible = Math.abs(m.userData.u - pu - 200) < 420; } } }
    for (const e of B.gwEvents ? B.gwEvents() : []) event(e);
    while (wrecks.length < g.wrecks.length) wrecks.push(wreckOf(g.wrecks[wrecks.length])); while (wrecks.length > g.wrecks.length) root.remove(wrecks.pop().grp);
    wrecks.forEach((o, k) => { if (o.w !== g.wrecks[k]) { root.remove(o.grp); wrecks[k] = o = wreckOf(g.wrecks[k]); } o.grp.visible = near(o.w.u); wreckFrame(o, fresh, gf); });
    snowFrame(fresh, gf); frontFrame(fresh, gf); thingsFrame(fresh, gf);
    /* the light: how far in the ice it is, and how near the day at its end; lamps along the rails; the white of the powder */
    const su = g.ph === 'far' || g.ph === 'mouth' ? 0 : pu + dir * (py - i.H * 0.7) , k = clamp(Math.min((su - ICE_A + 120) / 420, (ICE_B - 40 - su) / 330), 0, 1); mood.k = k; mood.hall = su > ICE_A - 260 && su < ICE_B - 60 && (g.ph === 'dive' || g.ph === 'run') ? 1 : 0; mood.bright = ss(ICE_B - 1100, ICE_B - 200, su);
    { let n = 0; if (k > 0.02) for (let q = Math.ceil((pu - 120) / 58); q * 58 < pu + 900 && n < 24; q++) { const u = q * 58; if (q % 4 >= 2 || !iced(u) || end(u) < 90) continue; const s = q % 2 ? 1 : -1, z = 44 + 3 * Math.sin(gf * 0.31 + q); put(glows, n++, CX(u) + s * 64.6, rail(u) + 9, -u, z, z, 1); } 
      /* the trains' headlamps: the first that is seen of them in the dark. In the den also arrows on the rails that one of them is about to come down, the way it will come */
      let m = 0; if (k > 0.02) for (const t of g.trains) { const call = g.den && g.den.k === 'alpha' && t === g.trains[0] && !t.on; if (!t.on && !call || t.st === 'down' || t.cars[0].st !== 'on') continue; const u = call ? g.u + 34 : t.u + (t.away ? 146 + 44 : -44), a = trackA(t.line, u), z = call ? 120 * ss(20, 80, g.den.t) : (t.ram ? 62 : 40) + 4 * Math.sin(gf * 0.4); if (z > 8) put(glows, n++, a, call ? rail(u) + 16 : rail(u) + 2, -u, z, z, 1);
        const pass = call || t.dp === 'pass' && t.away; if (!pass && !t.ram) continue; const from = call ? g.u + 20 : pass ? t.u + 190 : t.u - 46, d = pass ? 1 : -1; for (let q = 0; q < 11; q++) { const v = from + d * (q * 34 + gf * 1.6 % 34); if (call ? v > g.u + 330 : !pass && v < g.u - 10) break; if (m < 28) put(arrows, m++, trackA(t.line, v), FLY - 4, -v, 9, 1, -d * 13); } }
      done(arrows, m); arrows.material.opacity = 0.75 + 0.2 * Math.sin(gf * 0.35);
      done(glows, n); mats.glow.opacity = 0.8 * k; }
    veil.visible = g.white > 0.004; if (veil.visible) { mats.veil.opacity = Math.min(1, g.white); const cam = c.camera; veil.quaternion.copy(root.quaternion).invert().multiply(cam.quaternion); V.set(0, 0, -60).applyQuaternion(cam.quaternion).add(cam.position); root.worldToLocal(V); veil.position.copy(V); }
    return true;
  }
  /* a strip ahead of time, while the level is flown: so that none has to be made in the fight; a part of it a frame */
  function idle(begin) { if (!job && begin && strips.size < KS.length) for (const k of KS) if (!strips.has(k)) { job = { i: k, it: making(k) }; break; } if (job && job.it.next().done) { strips.get(job.i).visible = false; job = null; } }
  /* the height under a point of the world, or null where the gorge is not */
  function hAt(x, wy) { if (!g || !root.visible) return null; const v = local(x, wy), u = -v.z; return u < (g.held ? 0 : FIRST * STRIP) ? null : gorgeY(v.x, u); }
  function railAt(x, wy) { if (!g || !root.visible) return null; return rail(-local(x, wy).z); }
  function reset() { g = null; mood.k = mood.bright = mood.hall = 0; uf = null; root.visible = false; while (wrecks.length) root.remove(wrecks.pop().grp); }
  return { root, frame, idle, hAt, railAt, reset, warm() { if (!mats) build(); make(0); make(51); return [slid, big, corn, glows, rings, arrows, veil, ...Object.values(things), ...marks, ...strips.get(0).children, ...strips.get(51).children]; }, get vaultY() { return vaultY; }, mood, get state() { return g; }, strips, get front() { return uf; } };
}
