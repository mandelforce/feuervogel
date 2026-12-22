/* Three.js demo: Jaeger Mk II, the Feuervogel grown into a jet (used by models-ship.js), nose at +z here, turned at the end. Its tools: models-firehawk.js.
   From the original: the crooked tail of two uneven blades with the flames between them, the wing that ends in separate feathers (steel blades here), the
   white bar beside the black one (flush guns, only the muzzles show), the crystal edge and spine, the pale head, red eyes, black beak, violet to teal.
   It moves (pose): the feathers fan out when it slows and fold when it speeds up, the front wings tilt as it steers, the embers glow up while it fires.
   New: a flat body with a narrow waist, a falcon's bent wing, dark armour whose gaps glow, brightest at the engines. */
import * as THREE from 'three';
import { lin, merge, GUN, STEEL, DARK, GLASS, box, rod, rim, skin, both, canopy, hash } from './models.js';
import { PAINT, VIO, TEAL, clamp, mix, hex, rgb, ramp, tone, shapeOf, capeGeo, easel, dress, wear } from './models-firehawk.js';

const { PI, min, max, abs } = Math, SMOKE = lin(0x6e3410);
const O = {
  front: [[0, 10], [1.8, 8.8], [3.4, 6.6], [5.4, 6], [8, 6.3], [9.3, 5.6], [11, 2.7], [13.4, -1.9], [15.8, -6.6]],
  back: [[0, -11], [2.4, -10.4], [4.2, -7.4], [6.4, -4.2], [9, -2.6], [12, -3.6], [15.8, -7.2]], fingers: [],
  hull: [3.4, 0, 12, 2.6], body: { w: [[-11.4, 2.5], [-8, 3], [-3.4, 2.7], [1, 3.4], [4.4, 3.9], [7.4, 2.7], [10.4, 1.9]], h: [[-11.4, 1.5], [-6, 2], [0, 2.4], [5, 2.7], [8, 2.3], [10.4, 1.7]] },
  thick: 1.15, arch: 0.7, droop: 1.3, bars: [7.1, 4.4, -2.2, 1.35],
};
/* the steel feathers of a wing, the inner ones first: root, elbow, tip [x, z], half width */
const BLADES = [[[7.4, 0], [8.5, -5], [9.5, -9.8], 1.15], [[9.7, 0.4], [11.1, -5.8], [12.4, -11.8], 1.2], [[11.9, -0.6], [13.6, -7], [15.1, -13.2], 1.15], [[13.5, -3.4], [15.7, -8.8], [17.3, -14.4], 1]];
/* the crooked tail, x on the screen: [x, z, half width, height, y] */
const TAIL = [[[-2.4, -7, 0.7, 0.3, 0.6], [-3.5, -10.4, 1.5, 0.8, 1], [-5.2, -13.4, 1.05, 0.6, 1.2], [-6.6, -16.4, 0.12, 0.12, 1.5]], [[2.4, -7, 0.7, 0.3, 0.6], [3.5, -10.6, 1.5, 0.8, 1], [4.8, -13.8, 1.15, 0.65, 1.2], [5.6, -15.6, 0.9, 0.5, 1.4], [7.3, -18.2, 0.12, 0.12, 1.7]]];
const HEAD = [[7.4, 1.9, 1.5], [9.6, 1.7, 1.5], [11.4, 2.1, 1.6], [12.6, 1.95, 1.4], [13.7, 1.15, 1.1], [15, 0.8, 0.85], [16.4, 0.42, 0.5], [17.4, 0.1, 0.12]]; /* [z, half width, half height]: broadest at the brow */
const headY = z => z < 13 ? 0.9 : 0.9 - ((z - 13) / 4.4) ** 1.6 * 1.7; /* (the beak hooks down) */
const E = [1.45, 0.4, -11.6, 1.2]; /* the engines, side by side: x, y, z, radius */

/* a blade: a flat diamond along its three points */
const bladeAt = ([a, b, c, w], t) => [0, 1].map(i => (1 - t) ** 2 * a[i] + 2 * t * (1 - t) * (b[i] * 2 - (a[i] + c[i]) / 2) + t * t * c[i]).concat(w * (t < 0.45 ? 0.8 + 0.2 * t / 0.45 : max(0.05, 1 - ((t - 0.45) / 0.55) ** 1.35)));
const BT = [0, 0.3, 0.55, 0.75, 0.9, 1];

function paintJaeger(G) {
  const dark = z => mix(0.7, 0.4, clamp((9 - z) / 21, 0, 1)), T = (x, z) => tone(x, z).map(v => v * dark(z)), Z = easel(T), { x, g, path, line, glowLine, gem } = Z, sides = f => { for (const s of [1, -1]) f(s); };
  Z.shine = 0.05;
  const poly = (P, col) => { path(P); x.fillStyle = col; x.fill(); }, worn = (a, b, n, k = 1) => { for (let i = 0; i < n; i++) { const h = hash(a[0] * 7 + i, b[1] * 5), t = hash(i, a[1] * 3 + b[0]), d = 0.05 + h * 0.13; if (h > 0.62) continue; line([[mix(a[0], b[0], t), mix(a[1], b[1], t)], [mix(a[0], b[0], min(1, t + d)), mix(a[1], b[1], min(1, t + d))]], `rgba(206,204,226,${(0.35 + h * 0.6) * k})`, 0.07 + h * 0.1); } }; /* bare metal along an edge */
  const fire = (P, k) => { if (k > 0.04) glowLine(P, 0.2 * k, k > 0.6 ? [255, 126, 36] : [255, 84, 20]); };
  for (let i = -20; i < 20; i += 0.5) for (let j = -20; j < 20; j += 0.5) { x.fillStyle = rgb(T(i + 0.25, j + 0.25)); x.fillRect(i, j, 0.55, 0.55); }
  /* the steel feathers: two bevels, a ridge, barbs cut into the back half, a crystal tip */
  sides(s => { for (const B of BLADES) { const L = [], R = [], M = []; for (let t = 0; t <= 1.001; t += 0.05) { const [a, z, w] = bladeAt(B, t); L.push([s * a - w * 1.25, z]); R.push([s * a + w * 1.25, z]); M.push([s * a, z]); }
    const m = M[12], C = T(m[0], m[1] + 3), bev = (q, k) => { const gr = x.createLinearGradient(0, M[0][1], 0, M[20][1]); gr.addColorStop(0, rgb(C, 0.55 * k)); gr.addColorStop(0.5, rgb(C, 1.05 * k)); gr.addColorStop(1, rgb(C, 1.35 * k)); poly([...q, ...M.slice().reverse()], gr); }; bev(L, 1.45); bev(R, 0.8);
    for (let i = 7; i < 19; i += 1.5) { const j = Math.floor(i); for (const q of [L, R]) line([M[j], [mix(M[j][0], q[j][0], 0.95), mix(M[j][1], q[j][1], 0.95) - 0.9]], 'rgba(6,6,22,0.42)', 0.1); }
    poly([L[15], ...L.slice(16), ...R.slice(16).reverse(), R[15], [M[17][0], M[17][1]]], rgb(hex(TEAL[4]), 0.95)); line(M, 'rgba(6,8,24,0.7)', 0.16); line(M.map(p => [p[0] - 0.13, p[1]]), rgb(C, 2, 0.7), 0.07); worn(L[6], L[15], 7, 0.8); } });
  /* the tail: the same steel, violet */
  for (const L of TAIL) for (let i = 0; i + 1 < L.length; i++) { const [a, z0, w0] = L[i], [b, z1, w1] = L[i + 1], l = 0.34 - (a > 0 ? 0.08 : 0) + i * 0.03; poly([[a - w0 * 1.2, z0], [a, z0], [b, z1], [b - w1 * 1.2, z1]], rgb(ramp(VIO, l + 0.12))); poly([[a, z0], [a + w0 * 1.2, z0], [b + w1 * 1.2, z1], [b, z1]], rgb(ramp(VIO, l - 0.2)));
    line([[a, z0], [b, z1]], 'rgba(10,6,28,0.7)', 0.16); line([[a - 0.14, z0], [b - 0.14, z1]], 'rgba(200,184,255,0.55)', 0.08); if (i) { line([[a - w0 * 1.2, z0 + 0.5], [a, z0 - 0.3], [a + w0 * 1.2, z0 + 0.5]], 'rgba(10,6,28,0.8)', 0.2); fire([[a - w0 * 0.55, z0 + 0.14], [a, z0 - 0.26], [a + w0 * 0.55, z0 + 0.14]], 0.75 - i * 0.15); } worn([a - w0 * 0.9, z0], [b - w1 * 0.9, z1], 6, 0.7); if (i === L.length - 2) poly([[mix(a, b, 0.55) - w0 * 0.6, mix(z0, z1, 0.55)], [mix(a, b, 0.55) + w0 * 0.6, mix(z0, z1, 0.55)], [b, z1 - 0.3]], rgb(hex(TEAL[4]))); }
  /* the wing: a few large armour plates */
  sides(s => {
    x.save(); path([[0, 12], ...Array.from({ length: 50 }, (_, i) => { const a = G.X * i / 49; return [s * a, G.front(a) + 0.5]; }), ...Array.from({ length: 50 }, (_, i) => { const a = G.X * (49 - i) / 49; return [s * a, G.back(a) - 0.12]; })]); x.clip();
    const X = [2, 4.4, 6.9, 9.6, 12.4, 15.9], K = [0, 0.34, 0.7, 1.02], q = (a, k) => [s * a, mix(G.front(a), G.back(a), k)];
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const n = 6, A = Array.from({ length: n + 1 }, (_, t) => q(mix(X[i], X[i + 1], t / n), K[j])), D = Array.from({ length: n + 1 }, (_, t) => q(mix(X[i], X[i + 1], t / n), K[j + 1])), C = T(s * (X[i] + X[i + 1]) / 2, (A[3][1] + D[3][1]) / 2), k = 0.88 + hash(i * 3 + s, j + 2) * 0.22, gr = x.createLinearGradient(0, A[3][1], 0, D[3][1]);
      gr.addColorStop(0, rgb(C, 1.3 * k)); gr.addColorStop(0.25, rgb(C, 1.02 * k)); gr.addColorStop(1, rgb(C, 0.7 * k)); const P = [...A, ...D.slice().reverse()]; poly(P, gr); line([...P, P[0]], 'rgba(7,4,20,0.8)', 0.2); line(A.map(p => [p[0], p[1] - 0.17]), rgb(C, 2.1, 0.5), 0.08); worn(A[0], A[n], 6); worn(A[0], D[0], 3, 0.7);
      for (let b = 0; b < 3; b++) { const p = [mix(A[1][0], A[5][0], b / 2), mix(A[1][1], A[5][1], b / 2) - 0.55]; x.fillStyle = 'rgba(6,3,18,0.6)'; x.fillRect(p[0] - 0.08, p[1] - 0.08, 0.16, 0.16); } }
    /* fire under the feathers: along the back edge, and in the seams next to the body */
    for (let a = 4.2; a < 14.6; a += 0.7) fire([[s * a, G.back(a) + 0.12], [s * (a + 0.7), G.back(a + 0.7) + 0.12]], 0.85 * (1 - (a - 4) / 13)); fire([q(4.4, 0.72), q(4.4, 1)], 0.8); fire([q(4.4, 0.7), q(6.9, 0.7)], 0.6); fire([q(6.9, 0.72), q(6.9, 1)], 0.5);
    x.restore();
    const m = 20, a0 = 3.3; for (let i = 0; i < m; i++) { const d = u => { const f = G.front(u), e = (G.front(min(G.X, u + 0.2)) - G.front(max(a0, u - 0.2))) / 0.4, l = Math.hypot(1, e), w = mix(1, 0.62, u / G.X); return [[s * u, f + 0.5], [s * (u + e / l * w), f - w / l]]; }, [p, r] = d(a0 + (G.X - a0) * i / m), [v, t] = d(a0 + (G.X - a0) * (i + 1) / m); gem([p, v, t, r], (s > 0 ? 0.84 : 1) * (0.9 + hash(i, s) * 0.2)); }
  });
  /* the body: armour in arrowheads, light on the left, dark on the right, fire in the gaps: more of it toward the engines */
  for (let i = 0; i < 9; i++) { const z = 9.6 - i * 2.35, z2 = z - 2.35, w = G.bodyW(clamp(z - 1.5, -11.3, 10.3)) * 1.04, w2 = G.bodyW(clamp(z2 - 1.5, -11.3, 10.3)) * 1.04, l = 0.5 - i * 0.03, F = 0.64;
    for (const [s, k] of [[-1, 0.06], [1, -0.16]]) { poly([[0, z], [s * w * F, z - 0.9], [s * w2 * F, z2 - 0.9], [0, z2]], rgb(ramp(VIO, l + k))); poly([[s * w * F, z - 0.9], [s * w, z - 1.5], [s * w2, z2 - 1.5], [s * w2 * F, z2 - 0.9]], rgb(ramp(VIO, l + k + (s < 0 ? 0.13 : -0.13)))); line([[s * w * F, z - 0.9], [s * w2 * F, z2 - 0.9]], s < 0 ? 'rgba(226,214,255,0.4)' : 'rgba(8,4,26,0.5)', 0.1); worn([s * 0.7, z - 0.4], [s * w * F, z - 1], 4, 0.8); }
    const V = [[-w, z - 1.5], [-w * F, z - 0.9], [0, z], [w * F, z - 0.9], [w, z - 1.5]]; if (i) { line(V, 'rgba(6,3,18,0.92)', 0.34); const k = clamp((i - 1.4) / 6, 0, 1); fire([V[0], V[1], [-0.6, z - 0.2]], k); fire([[0.6, z - 0.2], V[3], V[4]], k); } line(V.map(p => [p[0], p[1] - 0.28]), 'rgba(232,222,255,0.3)', 0.09); }
  for (let z = 5.2, i = 0; z > -8; z -= 1.65, i++) { const w = 0.5 - i * 0.02; gem([[0, z], [w, z - 0.5], [0, z - 1.75], [-w, z - 0.5]], 1.05 - i * 0.03); }
  /* the guns: white beside black, flush */
  sides(s => { const [bx, z0, z1, w] = O.bars; for (const [a, col] of [[bx - w, '#0f0c16'], [bx, '#efece0']]) { x.fillStyle = col; x.fillRect(s > 0 ? a : -a - w, z1, w, z0 - z1); } x.fillStyle = 'rgba(70,62,100,0.3)'; x.fillRect(s > 0 ? bx + w * 0.7 : -bx - w, z1, w * 0.3, z0 - z1); for (let z = z0 - 1.5; z > z1; z -= 1.7) line([[s * bx, z], [s * (bx + w), z]], 'rgba(60,54,84,0.75)', 0.11); for (let z = z0 - 0.6; z > z1; z -= 0.75) line([[s * (bx - w + 0.25), z], [s * (bx - 0.2), z]], 'rgba(140,130,180,0.35)', 0.13); worn([s * (bx + w), z0], [s * (bx + w), z1], 6, 0.5); });
  /* the head: pale plates, a dark brow drawn down over burning eyes, black beak with a lit ridge */
  const hw = z => { let i = 1; while (i < HEAD.length - 1 && HEAD[i][0] < z) i++; const [a, b] = [HEAD[i - 1], HEAD[i]]; return mix(a[1], b[1], clamp((z - a[0]) / (b[0] - a[0]), 0, 1)) + 0.35; };
  for (const [s, c0, c1] of [[-1, '#f4eeff', '#cbbaff'], [1, '#b8a4f8', '#7a5cd0']]) { poly([[0, 8.6], [0, 14.4], [s * 1.6, 14], [s * 2.6, 12.4], [s * 2.3, 9.6]], c1); poly([[0, 8.6], [0, 14.4], [s * 0.7, 13.6], [s * 1, 11], [s * 0.7, 8.8]], c0); }
  line([[-2.3, 9.7], [0, 8.6], [2.3, 9.7]], 'rgba(10,6,28,0.8)', 0.2); line([[-2.2, 11], [-0.9, 10.3], [0, 10], [0.9, 10.3], [2.2, 11]], 'rgba(50,34,110,0.55)', 0.12);
  sides(s => { poly([[s * 0.35, 13.9], [s * 0.75, 12.5], [s * 2.6, 11], [s * 2.6, 13.2], [s * 1.3, 14]], '#1b1030'); const e = [[s * 0.72, 13.3], [s * 1.55, 12.62]]; line(e, '#8a1c10', 0.16); for (const [k, a] of [[0.3, 0.25], [0.12, 0.8]]) { g.beginPath(); g.moveTo(...e[0]); g.lineTo(...e[1]); g.strokeStyle = `rgba(255,52,14,${a})`; g.lineWidth = k; g.stroke(); } line([[s * 0.8, 12], [s * 1.6, 11.35]], '#ffc878', 0.18); poly([[s * 1.78, 14], [s * 1.72, 8.4], [s * 3, 8.4], [s * 3, 14]], '#2a1a52'); });
  poly([[0, 13.1], [-0.9, 14], [-1.5, 14.3], [-1.2, 18.4], [1.2, 18.4], [1.5, 14.3], [0.9, 14]], '#15101c'); line([[-0.14, 13.7], [-0.1, 17.2]], 'rgba(170,160,205,0.8)', 0.13); line([[-0.6, 14.6], [-0.3, 16.4]], 'rgba(120,110,150,0.5)', 0.1);
  /* soot: behind the muzzles, over the engines */
  const soot = (a, z, rx, rz, k) => { x.save(); x.translate(a, z); x.scale(rx, rz); const gr = x.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, `rgba(5,3,10,${k})`); gr.addColorStop(1, 'rgba(5,3,10,0)'); x.fillStyle = gr; x.fillRect(-1, -1, 2, 2); x.restore(); };
  sides(s => { soot(s * 7.6, 4.8, 1.8, 1.5, 0.55); soot(s * E[0], -11.4, 2, 3, 0.75); soot(s * 3.6, -9.6, 1.2, 3, 0.4); });
  for (let i = 0; i < 1200; i++) { x.fillStyle = hash(i, 1) < 0.45 ? 'rgba(255,255,255,0.06)' : 'rgba(4,2,14,0.12)'; x.fillRect(hash(i, 2) * 38 - 19, hash(i, 3) * 38 - 19, 0.08 + hash(i, 4) * 0.14, 0.1 + hash(i, 5) * 0.7); }
  return Z.done();
}

function jaeger2() {
  const G = shapeOf(O), P = (R, c = 0.4) => { const [g] = skin(R, PAINT, c); g.deleteAttribute('color'); return [g, PAINT]; }, parts = [...rim([capeGeo(O, G), PAINT], 0.32)];
  parts.push(...rim(P(HEAD.map(([z, w, h]) => { const y = headY(z); return [[0.3, 1], [-0.3, 1], [-0.86, 0.45], [-1, -0.1], [-0.55, -0.8], [0.55, -0.8], [1, -0.1], [0.86, 0.45]].map(([a, b]) => [a * w, y + b * h, z]); })), 0.3));
  const C = canopy(2.1, 6.4, 1.15, 1.5, 3.3, [-0.3, 0.35]); C[0][1] = SMOKE; C[1][1] = lin(0xf0a040); parts.push(...rim(C[0], 0.2), ...C.slice(1));
  for (const L of TAIL) parts.push(...rim(P(L.map(([a, z, w, h, y]) => [[w, 0], [0, h], [-w, 0], [0, -h * 0.6]].map(([p, q]) => [-a + p, y + q, z]))), 0.3));
  const moving = [], hinge = (list, at, o) => moving.push({ geo: dress(list, at), at: [-at[0], at[1], -at[2]], ...o }); /* (o: side, 1 = the screen's right; i: which feather, none = a front wing) */
  for (const s of [1, -1]) {
    BLADES.forEach((B, i) => hinge(rim(P(BT.map(t => { const [a, z, w] = bladeAt(B, t), y = G.arch(min(a, G.X)) - 0.05 - i * 0.16 - t * 0.35; return [[w, 0], [0, 0.42 * (1 - t * 0.7)], [-w, 0], [0, -0.3]].map(([p, q]) => [s * a + p, y + q, z]); })), 0.24), [s * B[0][0], G.arch(B[0][0]), B[0][1]], { side: -s, i }));
    const [bx, z0, z1, w] = O.bars; for (const [a, h] of [[bx + w / 2, 0.3], [bx - w / 2, 0.16]]) parts.push(...rim(P(Array.from({ length: 5 }, (_, i) => { const z = mix(z0, z1, i / 4), y = G.top(a, z); return [[1, -0.6], [1, h * 0.7], [0.7, h], [-0.7, h], [-1, h * 0.7], [-1, -0.6]].map(([p, q]) => [s * a + p * w / 2, y + q, z]); })), 0.12));
    parts.push(rod(0.4, 0.36, 2.1, s * (bx + w / 2), G.top(bx, z0) - 0.15, z0 - 0.3, GUN, 10), rod(0.46, 0.46, 0.45, s * (bx + w / 2), G.top(bx, z0) - 0.15, z0 + 1.5, STEEL, 10), rod(0.3, 0.28, 1.6, s * (bx - w / 2), G.top(bx, z0) - 0.2, z0 - 0.3, GUN, 10));
    /* intakes: slanted boxes at the shoulders, their mouths dark */
    parts.push(...rim(P([[7.6, 0.75, 0.75], [6.4, 0.95, 0.95], [2.4, 0.9, 0.9], [-1.6, 0.3, 0.3]].map(([z, a, h], i) => [[a, -0.4], [a, h], [-a, h], [-a, -0.4]].map(([p, q]) => [s * (3.15 + (i === 0 ? 0.05 : 0)) + p, 1 + q, z - p * s * 0.7]))), 0.22), box(1.2, 0.8, 0.12, s * 3.2, 1.25, 7.66, DARK, s * 0.6));
    /* the small front wings, dark with a crystal edge */
    { const [g] = skin([[1.5, 10.3, 7.7, 0.3], [4.4, 8.1, 6.6, 0.22], [6.5, 6, 5.5, 0.05]].map(([a, f, b, t]) => [[f, 0], [f - 0.5, t * 0.8], [(f + b) / 2, t], [b, 0], [(f + b) / 2, -t]].map(([z, q]) => [s * a, 1 + a * 0.14 + q, z])), (i, k) => lin(k === 0 || k === 4 ? 0x4ccfae : k === 1 ? 0x17605c : 0x0d3a3c), 0.4); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); hinge(rim([g, null], 0.22), [s * 1.5, 1.2, 8.8], { side: -s }); }
    parts.push(rod(0.13, 0.05, 1, s * 6.4, 1.9, 5.8, STEEL, 6), rod(E[3] * 0.86, E[3] * 1.05, 2.2, s * E[0], E[1], E[2], GUN, 14), rod(E[3], E[3] * 0.9, 0.5, s * E[0], E[1], E[2] - 0.35, STEEL, 14), rod(E[3] * 0.72, E[3] * 0.72, 0.1, s * E[0], E[1], E[2] - 0.42, lin(0xffb060), 14));
  }
  return { ...wear(parts, paintJaeger(G)), moving, pose, eyes: merge(both(s => box(1.05, 0.2, 0.26, s * 1.16, headY(12.95) + 1.02, 12.98, PAINT, s * 0.68))).rotateY(PI), eyeMat: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.2, 0.04) }), flames: [[-E[0], E[1], -E[2] + 0.4, E[3]], [E[0], E[1], -E[2] + 0.4, E[3]]] };
}
/* its moving parts (meshes with their entry of `moving` as userData) at a moment: turn (-1 left .. 1 right), speed (-1 falling back .. 1 dashing ahead), heat (0..1, how long the
   guns have fired), t (frames). The wing inside a turn folds, the other one spreads; the outer feathers move the most */
function pose(meshes, mat, { turn = 0, speed = 0, heat = 0, t = 0 }) {
  for (const m of meshes) { const { side, i } = m.userData;
    if (i === undefined) m.rotation.x = clamp(speed * 0.35 - turn * side * 0.65, -0.75, 0.75);
    else { const fan = clamp(-speed * 0.8 - turn * side * 0.7, -1, 1); m.rotation.y = side * fan * (fan > 0 ? 0.4 : 0.24) * (i + 1) / 4; m.rotation.x = Math.sin(t * 0.21 + i * 0.9) * 0.018 + max(0, fan) * 0.05 * (i + 1) / 4; } }
  mat.emissiveIntensity = 0.8 + heat * (1.5 + Math.sin(t * 0.5) * 0.2);
}
export const JAEGER2 = { name: 'FEUERVOGEL: JAEGER', note: "The standard Feuervogel, grown into a jet: a falcon's bent wings that end in steel feathers, the crooked tail, flush guns, a hooked beak, fire between its armour plates.", make: jaeger2 };
