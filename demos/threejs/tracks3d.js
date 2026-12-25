/* Feuervogel 3D: the tracks vehicles leave (every level): two brown ruts pressed into the ground behind each tank, lorry and car, laid piece by piece as it drives and following the land. All of them are one mesh, a ring of
   pieces: the oldest go first. Water, and the bridges over it, take none. */
import * as THREE from 'three';

const N = 1800, STEP = 4;
export const RUTS = { tank: [6.2, 3.6], ally: [6.2, 3.6], htank: [7.8, 4.4], truck: [3.9, 2], ftruck: [3.9, 2], acar: [3.9, 2.1], staff: [3, 1.5], moto: [0, 1.4] }; /* how far a rut lies from the middle; its width */
export function createTracks(c) {
  let m = null, at = 0, col, pos, lo = Infinity, hi = -1; const last = new Map();
  function build() {
    const cv = document.createElement('canvas'); cv.width = 32; cv.height = 64; const g = cv.getContext('2d'), I = g.createImageData(32, 64);
    for (let y = 0; y < 64; y++) for (let x = 0; x < 32; x++) { const e = Math.min(x, 31 - x) / 6, n = Math.sin(x * 12.99 + y * 78.23) * 43758.5, r = n - Math.floor(n), bar = (y % 16) < 8 ? 1 : 0.62, i = (y * 32 + x) * 4; I.data[i] = 255; I.data[i + 1] = 255; I.data[i + 2] = 255; I.data[i + 3] = 255 * Math.min(1, Math.max(0, e - r * 0.35)) * bar * (0.82 + 0.18 * r); }
    g.putImageData(I, 0, 0); const t = new THREE.CanvasTexture(cv); t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    const G = new THREE.BufferGeometry(), idx = []; pos = new Float32Array(N * 12); col = new Float32Array(N * 16); const uv = new Float32Array(N * 8), nor = new Float32Array(N * 12);
    for (let i = 0; i < N; i++) { uv.set([0, 0, 1, 0, 0, 0.5, 1, 0.5], i * 8); for (let k = 0; k < 4; k++) nor[i * 12 + k * 3 + 1] = 1; idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); }
    for (const [k, a, n] of [['position', pos, 3], ['color', col, 4], ['uv', uv, 2], ['normal', nor, 3]]) G.setAttribute(k, new THREE.BufferAttribute(a, n)); G.setIndex(idx); G.setDrawRange(0, 0);
    m = new THREE.Mesh(G, new THREE.MeshStandardMaterial({ map: t, vertexColors: true, transparent: true, depthWrite: false, roughness: 1, metalness: 0, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.receiveShadow = true; m.frustumCulled = false; m.renderOrder = 0.9;
  }
  function piece(L, R, K, Q, a0, a1) { const i = at++ % N; pos.set([...L, ...R, ...K, ...Q], i * 12); const C = [0.17, 0.1, 0.048]; col.set([...C, a0, ...C, a0, ...C, a1, ...C, a1], i * 16); lo = Math.min(lo, i); hi = Math.max(hi, i); }
  /* a vehicle is here now; id: whose track goes on */
  function roll(id, x, wy, h, kind) {
    const u = RUTS[kind]; if (!u || !id) return; let o = last.get(id); if (!o || Math.hypot(x - o.x, wy - o.wy) > 40) { last.set(id, { x, wy, e: null, gf: c.info().gf }); return; }
    o.gf = c.info().gf; const d = Math.hypot(x - o.x, wy - o.wy); if (d < STEP) return; if (!m) build(); if (u[0] > 5 && c.crush) c.crush(x + Math.cos(h) * 6, wy + Math.sin(h) * 6); const wet = c.wet(x, wy), a = wet ? 0 : 0.88, C = Math.cos(h), S = Math.sin(h), e = [];
    for (const s of u[0] ? [-1, 1] : [0]) for (const q of [-0.5, 0.5]) { const w = s * u[0] + q * u[1], X = x - S * w - C * 5, Y = wy + C * w - S * 5; e.push([c.X3(X), Math.max(c.hAt(X, Y), 0.2) + 0.22, Y]); }
    if (o.e && (a || o.a)) for (let k = 0; k < e.length; k += 2) piece(o.e[k], o.e[k + 1], e[k], e[k + 1], o.a, a); o.e = e; o.a = a; o.x = x; o.wy = wy;
  }
  function frame(root) {
    if (last.size > 60) for (const [id, o] of last) if (c.info().gf - o.gf > 300) last.delete(id); if (!m) return; if (m.parent !== root) root.add(m); if (hi < 0) return; const G = m.geometry;
    for (const [k, n] of [['position', 12], ['color', 16]]) { const A = G.attributes[k]; A.clearUpdateRanges(); A.addUpdateRange(lo * n, (hi - lo + 1) * n); A.needsUpdate = true; } G.setDrawRange(0, Math.min(at, N) * 6); lo = Infinity; hi = -1;
  }
  function reset() { last.clear(); at = 0; lo = Infinity; hi = -1; if (m) m.geometry.setDrawRange(0, 0); }
  function warm() { if (!m) build(); return [m]; } /* (as in landing3d.js) */
  return { roll, frame, reset, warm, get laid() { return at; } };
}
