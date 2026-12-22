/* Three.js demo: what floats, dives and sinks (used by main.js).
   subKit()     the submarine, a model of its own (a Type VII's lines: a round hull with saddle tanks, a slatted deck, the tower with its open bridge
                and the gun platform behind it, a deck gun, net cutter, dive planes, screws, a periscope that goes up when it dives), in the form of
                main.js's boat kits, bow at +z; the game's submarine keeps its place, size and gun
   under(mesh)  adds a second mesh that shows a hull through the water: only what lies under the surface, bent a little, green-blue and fainter with depth
   subPose(e, o)     where the submarine is in its dive: { y, pitch, D: frames into the dive, R: frames into the rise }
   createWrecks(c)   sinking: add(o, K, p) starts one, step(o, K, gf) moves it, debris(gf) the flotsam; a destroyer breaks in two */
import * as THREE from 'three';

const { PI, sin, cos, min, max, abs, sqrt } = Math;
const clamp = (v, a, b) => max(a, min(b, v)), smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

/* ---------- a mesh from coloured parts */
function merge(list) {
  const pos = [], nor = [], col = [];
  for (let [g, c] of list) { g = g.index ? g.toNonIndexed() : g; if (!g.attributes.normal) g.computeVertexNormals(); const n = g.attributes.position.count; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); if (g.attributes.color) col.push(...g.attributes.color.array); else for (let i = 0; i < n; i++) col.push(...c); g.dispose(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
const lin = h => new THREE.Color(h).toArray();

/* ---------- the submarine */
export function subKit() {
  const HL = 21.5, SIDE = lin(0x6c7984), LOW = lin(0x48545d), KEEL = lin(0x2c3338), DECK = lin(0x4b4a46), SLAT = lin(0x2d2d2c), EDGE = lin(0x8b979f), TOWER = lin(0x85929b), DARK = lin(0x1b2024), RAIL = lin(0x929da4);
  /* the hull: a cross-section a row, half the outline from the deck's middle down to the keel */
  const rows = []; for (let z = -HL; z <= HL + 0.01; z += 1) rows.push(z);
  const sec = z => {
    const u = z / HL, w = 2.75 * Math.pow(max(0.0015, 1 - Math.pow(abs(u), z > 0 ? 2.5 : 3.2)), 0.62), t = 1.35 * smooth(1.25 - abs(z + 1) / 11), dk = min(1.45, w * 0.8), top = 1.75 + 0.5 * smooth((z - 11) / 10);
    return [[0, top], [dk, top], [dk + 0.12, top - 0.75], [w * 0.86, 0.95], [w + t * 0.85, 0.35], [w + t, -0.35], [w * 0.95 + t * 0.6, -1.5], [w * 0.5, -2.5], [0, -2.8]];
  };
  const pos = [], col = [], quad = (a, b, c, d, k) => { for (const q of [a, b, c, a, c, d]) { pos.push(...q); col.push(...k); } };
  for (let i = 0; i + 1 < rows.length; i++) { const z0 = rows[i], z1 = rows[i + 1], A = sec(z0), C = sec(z1);
    for (let k = 0; k + 1 < A.length; k++) { const c = k === 0 ? (i % 2 ? DECK : SLAT) : k === 1 ? EDGE : k < 4 ? SIDE : k === 4 ? LOW : KEEL;
      for (const s of [1, -1]) { const a = [s * A[k][0], A[k][1], z0], b = [s * C[k][0], C[k][1], z1], e = [s * C[k + 1][0], C[k + 1][1], z1], d = [s * A[k + 1][0], A[k + 1][1], z0]; if (s > 0) quad(a, b, e, d, c); else quad(a, d, e, b, c); } } }
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); hg.computeVertexNormals();
  const box = (w, h, l, x, y, z, c) => [new THREE.BoxGeometry(w, h, l).translate(x, y, z), c], cyl = (r0, r1, h, x, y, z, c, sx = 1, sz = 1, n = 14) => [new THREE.CylinderGeometry(r0, r1, h, n).scale(sx, 1, sz).translate(x, y, z), c];
  const hull = merge([[hg, SIDE], ...[1, -1].flatMap(s => [box(2.6, 0.22, 1.5, s * 2.4, -0.5, 16.5, LOW), box(2.8, 0.22, 1.5, s * 2.3, -0.9, -17.5, LOW), box(0.22, 2.2, 1.6, s * 1.1, -1, -20.5, LOW), cyl(0.75, 0.75, 0.25, s * 1.3, -1.6, -19.2, lin(0x9a7b3a), 1, 1, 8).map((g, i) => i ? g : g.translate(-s * 1.3, 1.6, 19.2).rotateX(PI / 2).translate(s * 1.3, -1.6, -19.2))]),
    box(0.18, 1.5, 1.6, 0, 2.9, 19.4, RAIL), box(1.1, 0.35, 1.3, 0, 1.9, -9.5, DARK), box(1.1, 0.35, 1.3, 0, 1.9, 14.5, DARK)]);
  /* the tower: its casing, the open bridge (a dark floor inside a light rim), the platform behind with its rail and the flak gun */
  const Y = 1.7, rail = (rx, rz, y, z) => { const g = new THREE.TorusGeometry(1, 0.1, 4, 20).rotateX(PI / 2); g.scale(rx, 1, rz).translate(0, y, z); return [g, RAIL]; };
  const sup = merge([cyl(1.55, 1.75, 3.5, 0, Y + 1.75, 1.6, TOWER, 1, 1.95, 18), cyl(1.18, 1.18, 0.12, 0, Y + 3.52, 1.7, DARK, 1, 2, 16), rail(1.5, 2.95, Y + 3.75, 1.6), box(1.5, 0.5, 0.3, 0, Y + 3.75, 3.9, RAIL),
    cyl(1.5, 1.35, 1.9, 0, Y + 0.95, -3.4, TOWER, 1, 1.7, 16), cyl(1.28, 1.28, 0.1, 0, Y + 1.93, -3.4, DECK, 1, 1.7, 16), rail(1.5, 2.6, Y + 2.7, -3.6), cyl(0.3, 0.4, 0.9, 0, Y + 2.4, -3.6, DARK), box(0.24, 0.24, 2.6, 0, Y + 2.9, -4.6, DARK),
    ...[[1.5, -3.6], [-1.5, -3.6], [0, -6.2], [1.1, -5.4], [-1.1, -5.4]].map(([x, z]) => box(0.12, 0.8, 0.12, x, Y + 2.3, z, RAIL))]);
  const wire = (y0, z0, y1, z1) => { const l = Math.hypot(y1 - y0, z1 - z0), g = new THREE.BoxGeometry(0.11, 0.11, l).rotateX(-Math.atan2(y1 - y0, z1 - z0)).translate(0, (y0 + y1) / 2, (z0 + z1) / 2); return [g, DARK]; };
  const fit = merge([wire(Y + 4, 3.8, 3.4, 19.4), wire(Y + 3.6, -1.2, 1.9, -20.5)]);
  const scope = merge([cyl(0.2, 0.24, 6, 0.35, Y + 1.4, 1.8, RAIL, 1, 1, 6), box(0.5, 0.5, 0.6, 0.35, Y + 4.5, 1.9, DARK)]);
  const gun = merge([cyl(0.8, 0.95, 0.7, 0, 0.35, 0, LOW), box(1, 0.7, 1.5, 0, 0.95, 0.1, SIDE)]), barrels = new THREE.CylinderGeometry(0.2, 0.27, 5, 7).rotateX(PI / 2).translate(0, 1, 3);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.3, envMapIntensity: 0.6 });
  for (const g of [hull, sup, fit, scope]) { g.scale(1.42, 1.15, 1); g.computeVertexNormals(); } gun.scale(1.3, 1.15, 1.2); barrels.scale(1.5, 1.2, 1.1); /* (as wide as the game's own submarine: its lines alone would be a needle at this size) */
  return { key: 'sub', len: 43, wid: 11, hull, hullMat: mat, sup, supMat: mat, grey: mat, fit, cap: null, scope, gun, gunMat: mat, barrels, nBarrels: 1, mounts: [{ x: 0, z: 10, y: 2, aim: 'ta' }], dive: DEEP, funnelTop: null,
    hit: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.8 }) };
}
/* the dive. The game: 45 frames going down (it can still be hit), then under; and 45 frames coming up, from when it can be hit again. Seen here it takes
   longer: it keeps sinking for a while after the game has it under, and is on its way up, a dark shape in the water, before the game brings it up.
   Bow first either way. */
const DEEP = 9.6, DOWN = 115, UP = 105, EARLY = 60;
export function subPose(e, o) {
  if (e.st === 'break') return { y: 0, pitch: 0, D: -1, R: -1, hide: true };
  if (e.st === 'under') { if (o.ug === undefined) o.ug = e.first ? -999 : o.gf; } else o.ug = undefined;
  let D = -1, R = -1;
  if (e.st === 'dive') D = 45 - e.stT; else if (e.st === 'under') { if (e.stT < EARLY) R = EARLY - e.stT; else D = 45 + (o.gf - o.ug); } else if (e.st === 'rise') R = EARLY + 45 - e.stT;
  if (D >= 0) return { y: -DEEP * smooth(D / DOWN), pitch: 0.2 * sin(PI * clamp(D / (DOWN * 0.85), 0, 1)), D, R };
  if (R >= 0) return { y: -DEEP * (1 - smooth(R / UP)), pitch: -0.2 * sin(PI * clamp(R / UP, 0, 1)), D, R };
  const t = e.st === 'up' ? 180 - e.stT : 999; return { y: t < 70 && t >= 0 ? 0.7 * sin(t * 0.13) * (1 - t / 70) : 0, pitch: 0, D, R };
}

/* ---------- seen through the water. The sea is drawn first of all (main.js), then these: only where they lie behind it */
const underMats = new Map(), uT = { value: 0 }, uDark = { value: 0 };
export const underTime = (gf, night) => { uT.value = gf / 60; uDark.value = night ? 1 : 0; };
function underMat(m) {
  const map = m.map || null, vc = !!m.vertexColors, key = map ? map.uuid : vc ? 'v' : m.color.getHexString(); let u = underMats.get(key);
  if (!u) { u = new THREE.ShaderMaterial({ uniforms: { map: { value: map }, col: { value: m.color || new THREE.Color(1, 1, 1) }, uT, uDark }, defines: Object.assign({}, map ? { MAP: 1 } : {}, vc ? { VC: 1 } : {}),
    vertexShader: `varying vec2 vU; varying vec3 vC, vN; varying float vY; uniform float uT;
#ifdef VC
attribute vec3 color;
#endif
void main(){ vU = uv; vC = vec3(1.);
#ifdef VC
vC = color;
#endif
vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vY = w.y; float k = clamp(-w.y, 0., 5.); w.x += sin(w.z*.55 + uT*2.1)*k*.11; w.z += sin(w.x*.6 + uT*1.7)*k*.08; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec2 vU; varying vec3 vC, vN; varying float vY; uniform float uDark; uniform vec3 col; uniform sampler2D map;
void main(){ float d = -vY; if (d < .02) discard; vec3 c = vC*col;
#ifdef MAP
vec4 t = texture2D(map, vU); if (t.a < .5) discard; c *= t.rgb;
#endif
c *= .55 + .45*max(vN.y, 0.); c = mix(c*vec3(.42,.85,.95), vec3(.02,.12,.18), 1. - exp(-d*.17))*mix(1., .35, uDark); gl_FragColor = vec4(c, .9*exp(-d*.15)); }`,
    transparent: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthFunc: THREE.GreaterDepth, depthWrite: false }); underMats.set(key, u); }
  return u;
}
export function under(mesh) { const q = new THREE.Mesh(mesh.geometry, underMat(mesh.material)); q.renderOrder = -1; q.visible = false; mesh.add(q); return q; } /* (switched on while there is something to see: main.js) */

/* ---------- sinking */
/* a geometry's part before (sg 1) or behind (-1) the plane z = 0 */
function half(g, sg) {
  const n = g.index ? g.toNonIndexed() : g, p = n.attributes.position.array, keep = [];
  for (let i = 0; i < p.length / 3; i += 3) if (sg * (p[i * 3 + 2] + p[i * 3 + 5] + p[i * 3 + 8]) > 0) keep.push(i, i + 1, i + 2);
  const r = new THREE.BufferGeometry(); for (const k of Object.keys(n.attributes)) { const a = n.attributes[k], s = a.itemSize, d = new Float32Array(keep.length * s); keep.forEach((v, i) => { for (let q = 0; q < s; q++) d[i * s + q] = a.array[v * s + q]; }); r.setAttribute(k, new THREE.BufferAttribute(d, s)); }
  return r;
}
const SINK = { pt: { max: 230, r: 9, n: 5 }, sub: { max: 280, r: 14, n: 4 }, destroyer: { max: 345, r: 20, n: 12 } };
const inside = new THREE.MeshStandardMaterial({ color: 0x120c0a, roughness: 1, emissive: 0xff4a10, emissiveIntensity: 0.35 });
export const wreckMats = [inside];
/* c: { root, fire, smoke, fireCol, rnd, ring(x, z), flash(x, z, power), blast(x, z, size), oil(x, z, r), isNight() } */
export function createWrecks(c) {
  const { rnd, fire, smoke } = c, v = new THREE.Vector3();
  const foam = f => { const k = c.isNight() ? 0.4 : 1; return [0.86 * k, 0.93 * k, 0.96 * k, 0.34 * (1 - f) * min(1, f * 6)]; };
  const soot = f => { const g = (0.09 + 0.2 * f) * (c.isNight() ? 0.4 : 1); return [g, g * 0.97, g * 0.94, 0.5 * (1 - f) * min(1, f * 7)]; };
  const spray = f => { const k = c.isNight() ? 0.4 : 1; return [0.9 * k, 0.96 * k, k, 0.75 * (1 - f)]; };
  const boil = (x, z, w, l, a, n, k = 1) => { for (let i = 0; i < n; i++) { const p = rnd(-1, 1) * l, q = rnd(-1, 1) * w; smoke.add({ x: x + cos(a) * p - sin(a) * q, y: 0.5, z: z + sin(a) * p + cos(a) * q, vx: rnd(-0.07, 0.07), vy: 0.01, vz: rnd(-0.07, 0.07), life: rnd(45, 80), s0: 4 * k, s1: 11 * k, c: foam, drag: 0.97 }); } };
  const jet = (x, z, n, up, w = 1) => { for (let i = 0; i < n; i++) smoke.add({ x: x + rnd(-w, w), y: 0.6, z: z + rnd(-w, w), vx: rnd(-0.18, 0.18), vy: rnd(0.5, 1) * up, vz: rnd(-0.18, 0.18), life: rnd(20, 34), s0: rnd(1.6, 2.6), s1: 3.4, c: spray, drag: 0.97, rise: -0.045 }); };
  /* the flotsam: planks, crates and barrels that come up, bob and go down one by one */
  const N = 60, bits = [], bm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.9 }), N), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3(), CO = new THREE.Color();
  bm.frustumCulled = false; bm.castShadow = true; bm.count = 0; c.root.add(bm); wreckMats.push(bm.material);
  const WOOD = [0x9a7448, 0x7a5a38, 0xb89868, 0x6a6e70, 0xd8d2c0, 0x8a3a28];
  const flotsam = (x, z, l, a, n) => { for (let i = 0; i < n; i++) { if (bits.length >= N) bits.shift(); const p = rnd(-1, 1) * l; bits.push({ x: x + cos(a) * p, z: z + sin(a) * p, vx: rnd(-0.05, 0.05), vz: rnd(-0.05, 0.05), a: rnd(0, 6.3), va: rnd(-0.01, 0.01), t: -rnd(0, 60), life: rnd(420, 800), l: rnd(1.4, 4), w: rnd(0.6, 1.3), h: rnd(0.4, 0.9), c: WOOD[Math.floor(rnd(0, WOOD.length))] }); } };
  function debris(gf) {
    const n = debris.gf === undefined ? 0 : clamp(gf - debris.gf, 0, 900); debris.gf = gf;
    for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t += n; b.x += b.vx * n; b.z += b.vz * n; b.a += b.va * n; b.vx *= 0.995 ** n; b.vz *= 0.995 ** n; if (b.t > b.life) bits.splice(i, 1); }
    bm.count = bits.length; bm.visible = bits.length > 0; if (!bits.length) return;
    bits.forEach((b, i) => { const y = b.t < 0 ? -3 : min(0, -2 + b.t * 0.12) - 2.5 * smooth((b.t - b.life + 80) / 80) + sin(gf * 0.06 + i) * 0.15; M4.compose(P3.set(b.x, y + 0.15, b.z), Q.setFromEuler(EU.set(sin(gf * 0.05 + i) * 0.16, b.a, cos(gf * 0.043 + i * 2) * 0.16)), S3.set(b.w, b.h, b.l)); bm.setMatrixAt(i, M4); bm.setColorAt(i, CO.set(b.c)); });
    bm.instanceMatrix.needsUpdate = true; bm.instanceColor.needsUpdate = true;
  }
  /* burnt copies of a kit's materials */
  const burnt = m => m.userData.burnt || (m.userData.burnt = (() => { const b = m.clone(); b.color.multiplyScalar(0.42).lerp(new THREE.Color(0.1, 0.07, 0.05), 0.25); b.roughness = 0.95; b.metalness = 0; if ('emissive' in b) b.emissive.set(0); wreckMats.push(b); return b; })());
  function add(o, K, gf) {
    const T = SINK[o.key], p = o.grp.position; o.sink = { t: 0, gf, max: T.max, dir: rnd() < 0.5 ? -1 : 1, list: rnd(0.5, 1) * (rnd() < 0.5 ? -1 : 1), y0: p.y, parts: null };
    for (const g of o.guns) { g.t.visible = true; g.stub.visible = false; }
    for (const [q, m] of o.parts) q.material = burnt(m);
    if (o.key === 'destroyer') { /* it breaks in two: each half a group of its own, turning about the break */
      const H = o.sink.parts = [1, -1].map(sg => { const h = new THREE.Group(); o.body.add(h);
        for (const [q, m] of o.parts) { if (q.parent !== o.body) continue; q.visible = false; const g = K.halves || (K.halves = new Map()), k = q.geometry.uuid + sg; if (!g.has(k)) g.set(k, half(q.geometry, sg)); if (!g.get(k).attributes.position.count) continue; const n = new THREE.Mesh(g.get(k), burnt(m)); n.castShadow = n.receiveShadow = true; h.add(n); const w = under(n); w.material = underMat(m); w.visible = true; }
        const cap = new THREE.Mesh(K.breakGeo || (K.breakGeo = new THREE.BoxGeometry(K.wid * 0.7, 3.6, 0.5)), inside); cap.position.set(0, 1.2, sg * 0.3); h.add(cap); return h; });
      for (const g of o.guns) H[g.t.position.z > 0 ? 0 : 1].add(g.t);
    }
    for (const q of o.unders) q.visible = true;
    c.oil(p.x, p.z, T.r);
  }
  function step(o, K, gf) { /* true: gone */
    const S = o.sink, n = clamp(gf - S.gf, 0, S.max - S.t); S.gf = gf; if (!n) return S.t >= S.max;
    for (let i = 0; i < n; i++) tick(o, K, S, ++S.t);
    const f = min(1, S.t / S.max), s = o.grp.scale.x, L = K.len * s, big = S.parts;
    if (big) { /* it settles, burning, with a list; its back breaks at a quarter; the after half goes first, the bow stands up and follows */
      const b = smooth((f - 0.19) / 0.28), a1 = smooth((f - 0.26) / 0.5), a0 = smooth((f - 0.38) / 0.6);
      o.body.rotation.set(0, 0, S.list * 0.2 * smooth(f * 3)); o.grp.position.y = -1.6 * smooth(f * 4);
      big[0].rotation.set(-(0.3 * b + 0.75 * a0), S.dir * 0.34 * b, S.list * 0.3 * a0, 'YXZ'); big[1].rotation.set(0.26 * b + 0.5 * a1, S.dir * -0.22 * b, -S.list * 0.35 * a1, 'YXZ'); /* (they swing apart) */
      big[0].position.set(0, -3.4 * b - L * 0.72 * a0 * a0, 4.5 * b); big[1].position.set(S.list * 2 * b, -3.4 * b - L * 0.62 * a1 * a1, -4.5 * b);
    } else { /* it goes down by one end, the other rising out of the water */
      const a = smooth((f - 0.1) / 0.6), d = smooth((f - 0.3) / 0.7), t = S.dir * (0.16 * smooth(f * 4) + (o.key === 'sub' ? 0.45 : 0.75) * a);
      o.body.rotation.set(t, 0, S.list * 0.5 * smooth(f * 2)); o.grp.position.y = S.y0 * (1 - f) - 1.3 * s * smooth(f * 4) - L * 0.62 * d * d - 2.5 * a * s;
    }
    return f >= 1;
  }
  function tick(o, K, S, t) {
    const p = o.grp.position, f = t / S.max, s = o.grp.scale.x, L = K.len * s, W = K.wid * s, a = PI / 2 - o.grp.rotation.y, big = !!S.parts;
    if (t === 1) { c.blast(p.x, p.z, big ? 16 : 11); boil(p.x, p.z, W * 0.7, L * 0.5, a, big ? 14 : 7, 1.4); flotsam(p.x, p.z, L * 0.4, a, SINK[o.key].n); }
    if (big && (t === 34 || t === 68)) { const k = t === 34 ? 0.24 : -0.05; c.blast(p.x + cos(a) * L * k, p.z + sin(a) * L * k, t === 68 ? 22 : 13); if (t === 68) { c.ring(p.x, p.z); jet(p.x, p.z, 30, 1.5, 4); flotsam(p.x, p.z, 8, a, 6); } }
    /* fire and smoke from the deck, where it is still above the water */
    if (t % 2 === 0 && f < 0.8) { const par = big ? S.parts[t % 4 ? 0 : 1] : o.body, z = big ? (t % 4 ? 1 : -1) * rnd(2, K.len * 0.42) : rnd(-0.4, 0.4) * K.len; par.updateWorldMatrix(true, false); v.set(rnd(-0.25, 0.25) * K.wid, 3, z).applyMatrix4(par.matrixWorld);
      if (v.y > 0.6) { fire.add({ x: v.x, y: v.y, z: v.z, vx: rnd(-0.05, 0.05), vy: rnd(0.12, 0.35), vz: rnd(-0.05, 0.05), life: rnd(12, 24), s0: rnd(2.5, 5) * (1 - f * 0.6), s1: 1, c: c.fireCol, drag: 0.93 });
        if (t % 6 === 0) smoke.add({ x: v.x, y: v.y + 2, z: v.z, vx: rnd(0.04, 0.16), vy: rnd(0.22, 0.4), vz: rnd(-0.12, 0), life: rnd(70, 110), s0: 3, s1: big ? 17 : 11, c: soot, drag: 0.99 }); } }
    /* the water: foam along the hull, air bursting up as it fills, and the boil where it went under */
    if (t % 5 === 0) boil(p.x, p.z, W * 0.6, L * 0.42 * (1 - f * 0.6), a, f > 0.4 ? 3 : 1, 0.9 + f);
    if (f > 0.35 && t % 9 === 0) { const q = rnd(-0.3, 0.3) * L * (1 - f); jet(p.x + cos(a) * q, p.z + sin(a) * q, 4, 0.7); }
    if (t === Math.round(S.max * 0.8)) { c.ring(p.x, p.z); boil(p.x, p.z, W, L * 0.3, a, big ? 22 : 12, 1.7); jet(p.x, p.z, big ? 26 : 12, 1.1, 2.5); flotsam(p.x, p.z, L * 0.2, a, big ? 6 : 2); }
    /* oil burning on the water round a destroyer */
    if (big && t > 60 && t % 3 === 0) { const q = rnd(0, 6.3), r = sqrt(rnd()) * 17; fire.add({ x: p.x + cos(q) * r, y: 0.5, z: p.z + sin(q) * r, vx: 0, vy: rnd(0.05, 0.16), vz: 0, life: rnd(14, 26), s0: rnd(1.5, 3.4), s1: 0.8, c: c.fireCol, drag: 0.95 }); }
  }
  return { add, step, debris, boil, jet, foam, bits, clear: () => { bits.length = 0; bm.count = 0; c.root.add(bm); } };
}
