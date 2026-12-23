/* Feuervogel 3D: one place, not a row of samples (?land=valley): level 2 from its salt lake to the far side of its mountains, after southern Tunisia. Pure: no Three.js, no DOM, no Math.random.
   One river explains everything. It comes through the range in a gorge, turns and cuts its canyon beside the road, leaves the rock at an oasis village, waters some fields, runs dry beside the airfield
   and ends in a salt lake. The player flies up it. The road, the railway, the airfield, the bridges and every gun of the plan stay where the generator put them.
   The mountains are not drawn but worn down: the land is lifted, and every drop runs downhill to the river or the plain and cuts as it goes (the stream power law, solved after Braun and Willett),
   which leaves valleys that join as real ones do.
   Rules (tests/place.test.mjs): nothing higher than TOP; the road, the railway and all the plan has built lie level; the leaning view hides neither road nor gun.
   Plan rows count up the map. */
import { h2, vn, TOP, LEAN } from './landform.js';
export const FLOOR = 2.2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, Hypot = Math.hypot;

function dist(seed, w, h) { const d = new Float32Array(w * h), A = 2, B = 2.828; for (let i = 0; i < d.length; i++) d[i] = seed[i] ? 0 : 1e4;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; let v = d[i]; if (x) v = Math.min(v, d[i - 1] + A); if (y) { v = Math.min(v, d[i - w] + A); if (x) v = Math.min(v, d[i - w - 1] + B); if (x < w - 1) v = Math.min(v, d[i - w + 1] + B); } d[i] = v; }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; let v = d[i]; if (x < w - 1) v = Math.min(v, d[i + 1] + A); if (y < h - 1) { v = Math.min(v, d[i + w] + A); if (x) v = Math.min(v, d[i + w - 1] + B); if (x < w - 1) v = Math.min(v, d[i + w + 1] + B); } d[i] = v; }
  return d; }
/* a smooth line through points [x, y, ...more], a sample every 2 px or so */
function curve(p) { const out = []; for (let i = 0; i + 1 < p.length; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], n = Math.max(2, Math.ceil(Hypot(c[0] - b[0], c[1] - b[1]) / 2)); for (let k = 0; k < n; k++) { const t = k / n; out.push(b.map((v, j) => j < 2 ? 0.5 * (2 * v + (c[j] - a[j]) * t + (2 * a[j] - 5 * v + 4 * c[j] - d[j]) * t * t + (3 * v - a[j] - 3 * c[j] + d[j]) * t * t * t) : lerp(v, c[j], t))); } } out.push(p[p.length - 1]); return out; }

/* the land lifted by `up` wherever `base` does not hold it, and cut by its own water. h: heights in and out. Gives back each cell's catchment */
function erode(h, base, up, w, n, steps) {
  const N = w * n, rec = new Int32Array(N), A = new Float32Array(N), order = new Int32Array(N), head = new Int32Array(N), next = new Int32Array(N), DX = [-1, 1, 0, 0, -1, 1, -1, 1], DY = [0, 0, -1, 1, -1, -1, 1, 1];
  for (let s = 0; s < steps; s++) {
    head.fill(-1); let m = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < w; x++) { const i = y * w + x; let r = i; if (!base[i]) { let best = 0; for (let k = 0; k < 8; k++) { const X = x + DX[k], Y = y + DY[k]; if (X < 0 || Y < 0 || X >= w || Y >= n) continue; const j = Y * w + X, g = (h[i] - h[j]) / (k < 4 ? 2 : 2.828); if (g > best) { best = g; r = j; } } } rec[i] = r; if (r !== i) { next[i] = head[r]; head[r] = i; } }
    for (let i = 0; i < N; i++) if (rec[i] === i) { let q = m; order[m++] = i; for (; q < m; q++) for (let c = head[order[q]]; c >= 0; c = next[c]) order[m++] = c; }
    A.fill(1); for (let q = N - 1; q >= 0; q--) { const i = order[q]; if (rec[i] !== i) A[rec[i]] += A[i]; }
    for (let q = 0; q < N; q++) { const i = order[q], r = rec[i]; if (r === i) continue; const F = 0.42 * Math.pow(A[i], 0.46); h[i] = (h[i] + up[i] + F * h[r]) / (1 + F); }
    for (let y = 1; y < n - 1; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!base[i]) h[i] += 0.16 * (h[x ? i - 1 : i + 1] + h[x < w - 1 ? i + 1 : i - 1] + h[i - w] + h[i + w] - 4 * h[i]); } /* (soil creeps down: without it every cell would be a gully of its own) */
  }
  return A;
}

export function shapePlace(S, P, K) {
  const i0 = S.level === 2 ? S.segs.findIndex(q => q.t === 'pass') : -1, g = S.segs[i0], rv = g && (P.ravines || []).find(r => r.y0 >= g.start * 64 && r.y1 <= (g.start + g.n) * 64); if (!rv || !P.wallL) return null;
  const { W, L } = P, seed = P.seed | 0, a = g.start * 64, b = (g.start + g.n) * 64, D = P.land3 = { place: true, y0: a - 960, y1: Math.min(L, b + 192), fade: 90, a, b, ravine: { y0: rv.y0, y1: rv.y1 }, buttes: [], valleys: [], oases: [], arches: [], rail: null, tanks: [], palms: [], houses: [], tracks: [] };
  const y0 = D.y0, w = W / 2 + 1, n = Math.ceil((D.y1 - y0) / 2) + 1, N = w * n, row = j => Math.min(L - 1, y0 + j * 2), Kat = (x, y) => P.K[clamp(Math.round(y), 0, L - 1) * W + clamp(Math.round(x), 0, W - 1)], mx = y => P.mx[clamp(Math.round(y), 0, L - 1)], yR = (rv.y0 + rv.y1) / 2;

  /* 1. what stays level: the road, the railway, everything built (the bridges are not ground: the gorge runs on under them) */
  const used = new Uint8Array(N), block = (x0, Y0, x1, Y1) => { for (let j = Math.max(0, (Y0 - y0) >> 1); j <= Math.min(n - 1, (Y1 - y0) / 2); j++) for (let k = Math.max(0, x0 >> 1); k <= Math.min(w - 1, x1 / 2); k++) used[j * w + k] = 1; };
  const OPEN = new Set([K.DESERT, K.CLIFF, K.RAVINE, K.BRIDGE, K.RBRIDGE]); for (let j = 0; j < n; j++) for (let k = 0; k < w; k++) { const x = Math.min(W - 1, k * 2), y = row(j), t = P.K[y * W + x]; if (!OPEN.has(t) || Math.abs(x - mx(y)) < 8 && t !== K.BRIDGE) used[j * w + k] = 1; }
  for (const k of ['slots', 'pits', 'nets', 'sangars', 'obstacles', 'posts', 'wells', 'caravans', 'derricks']) for (const q of P[k] || []) { const r = (q.r || q.rx || 6) + 4; block(q.x - r, q.y - r, q.x + r, q.y + r); } for (const q of P.items) block(q.x0 - 5, q.y0 - 5, q.x0 + q.w + 5, q.y0 + q.h + 5);
  for (let y = Math.ceil(rv.y0); y <= rv.y1; y += 2) { const j = Math.round((y - y0) / 2); for (let k = 0; k < w; k++) used[j * w + k] = 0; }
  const dU = dist(used, w, n);

  /* 2. the river, from the far side of the picture down to the lake: [x, y, half its bed, the bed's height, half the water] */
  const line = D.river = curve([[486, yR + 66, 9, -34, 6], [410, yR + 40, 9, -34, 6], [345, yR + 8, 9, -34, 6], [300, yR, 9, -34, 6], [220, yR, 9, -34, 6], [142, yR, 9, -34, 6], [102, yR - 16, 10, -34, 6], [76, yR - 66, 9, -32, 5.5], [92, yR - 126, 9, -28, 5], [66, yR - 188, 10, -23, 5], [80, yR - 250, 11, -16, 5],
    [70, a - 14, 14, -8, 4.5], [54, a - 78, 17, -4.5, 4], [70, a - 150, 15, -2.6, 3], [52, a - 230, 13, -1.8, 1.6], [74, a - 320, 12, -1.4, 0], [56, a - 410, 13, -1.0, 0], [72, a - 500, 15, -0.4, 0], [60, a - 566, 24, 0.2, 0], [66, a - 620, 40, 0.8, 0]]);
  const dR = new Float32Array(N).fill(99), bed = new Float32Array(N), half = new Float32Array(N), wet = new Float32Array(N);
  for (const [x, y, hb, e, wa] of line) for (let j = Math.max(0, Math.floor((y - 64 - y0) / 2)); j <= Math.min(n - 1, (y + 64 - y0) / 2); j++) for (let k = Math.max(0, Math.floor((x - 64) / 2)); k <= Math.min(w - 1, (x + 64) / 2); k++) { const q = j * w + k, d = Hypot(k * 2 - x, y0 + j * 2 - y); if (d < dR[q]) { dR[q] = d; bed[q] = e; half[q] = hb; wet[q] = wa; } }

  /* 3. the range: lifted in a broad swell across the map, highest behind the gorge, running out in foothills towards the plain */
  const m0 = Math.max(0, Math.floor((a - 270 - y0) / 2)), mn = n - m0, H = new Float32Array(N).fill(FLOOR), flow = new Float32Array(N);
  { const cw = (w + 1) >> 1, cn = (mn + 1) >> 1, h = new Float32Array(cw * cn), base = new Uint8Array(cw * cn), up = new Float32Array(cw * cn); /* (worn on a net of 4 px: the valleys keep a fair distance) */
    for (let j = 0; j < cn; j++) for (let k = 0; k < cw; k++) { const q = Math.min(n - 1, j * 2 + m0) * w + Math.min(w - 1, k * 2), o = j * cw + k, x = k * 4, y = y0 + (j * 2 + m0) * 2, n1 = vn(x / 74, y / 74, seed + 1), n2 = vn(x / 30, y / 30, seed + 2);
      const swell = ss(a - 235, a + 130, y + (n1 - 0.5) * 130) * (1 - ss(b - 30, b + 125, y + (n1 - 0.5) * 130)), river = dR[q] < half[q] + 2;
      up[o] = swell * (0.35 + 0.9 * n1 + 0.5 * n2) * ss(6, 30, dU[q]); base[o] = river || dU[q] < 8 + 8 * n2 || swell < 0.004 ? 1 : 0; h[o] = river ? Math.max(bed[q], FLOOR - 1.5) : base[o] ? FLOOR : FLOOR + Math.min(dU[q], 60) * 0.05 + 5 * n2 * swell + 0.3 * h2(k, j, seed); }
    const A = erode(h, base, up, cw, cn, 26), top = []; for (let o = 0; o < h.length; o += 3) if (!base[o] && h[o] > 4) top.push(h[o]); top.sort((p, q) => p - q); const s = 25 / Math.max(2, (top[Math.floor(top.length * 0.9)] || 25) - FLOOR);
    for (let j = 0; j < mn; j++) for (let k = 0; k < w; k++) { const u = Math.min(k / 2, cw - 1.001), v = Math.min(j / 2, cn - 1.001), i = u | 0, l = v | 0, fu = u - i, fv = v - l, at = M => (M[l * cw + i] * (1 - fu) + M[l * cw + i + 1] * fu) * (1 - fv) + (M[(l + 1) * cw + i] * (1 - fu) + M[(l + 1) * cw + i + 1] * fu) * fv, z = at(h);
      let e = z > FLOOR ? (z - FLOOR) * s : z - FLOOR; if (e > 20) e = 20 + 7.2 * (1 - Math.exp(-(e - 20) / 7.2)); const q = (j + m0) * w + k; H[q] = FLOOR + e; flow[q] = Math.min(1, Math.log(at(A)) / 6); } }

  /* 4. the bed itself, the lake, and where the tanks stand */
  for (let q = 0; q < N; q++) { const j = (q / w) | 0, k = q - j * w, x = k * 2, y = y0 + j * 2, d = dR[q] - half[q] + (vn(x / 13, y / 13, seed + 4) - 0.5) * (bed[q] < -20 ? 5 : 7) - (bed[q] < -6 && dU[q] > 9 ? 13 * ss(0.3, 0.75, flow[q]) : 0); /* (side streams have notched its rim) */
    if (d < 40) { const deep = FLOOR - bed[q], wall = deep > 14 ? (d < 0 ? 0 : d < 4 ? d * 1.5 : 6 + (d - 4) * 4.6) : Math.max(0, d) * (0.28 + deep * 0.035); H[q] = Math.min(H[q], bed[q] + wall); }
    if (y > rv.y0 - 1 && y < rv.y1 + 1 && x > 120 && x < 320 || dU[q] > 7 || bed[q] > -5 && d < 40 && dU[q] > 3) { /* free */ } else H[q] = lerp(FLOOR, H[q], ss(2, 7, dU[q])); }
  const salt = new Float32Array(N); for (let j = 0; j < n; j++) for (let k = 0; k < w; k++) { const q = j * w + k, x = k * 2, y = y0 + j * 2; if (y > a - 520) break; const n1 = vn(x / 64, y / 64, seed + 5), n2 = vn(x / 19, y / 19, seed + 6), v = ss(8, 70, dU[q] + (n1 - 0.5) * 62 + (n2 - 0.5) * 16) * ss(16, 120, y - y0 + (n1 - 0.5) * 50) * (1 - ss(-95, 0, y - (a - 545) + (n1 - 0.5) * 80)); salt[q] = v; H[q] = Math.min(H[q], FLOOR - 1.7 * v); }
  const pad = (x, y, r, z) => { for (let j = Math.max(0, Math.floor((y - r * 2 - y0) / 2)); j <= Math.min(n - 1, (y + r * 2 - y0) / 2); j++) for (let k = Math.max(0, Math.floor((x - r * 2) / 2)); k <= Math.min(w - 1, (x + r * 2) / 2); k++) { const q = j * w + k, d = Hypot(k * 2 - x, y0 + j * 2 - y); if (used[q]) continue; H[q] = lerp(z, H[q], ss(r, r * 1.75, d + (vn(k / 5, j / 5, seed + 8) - 0.5) * 8)); } };
  const post = (x, y, z, men) => { pad(x, y, 27, z); for (const [dx, dy, t] of men) D.tanks.push({ x: x + dx, y: y + dy, t }); (D.posts = D.posts || []).push({ x, y, r: 27, z }); };
  /* the first company watches the plain from the last spur of the mountains; a track climbs to it from the road. The second holds the crest behind the gorge */
  const roomy = (x0, x1, Y0, Y1) => { let m = null; for (let y = Y0; y < Y1; y += 6) for (let x = x0; x < x1; x += 6) { const v = Math.min(46, dU[Math.round((y - y0) / 2) * w + (x >> 1)]) - Math.abs(x - x0) * 0.1 + H[Math.round((y - y0) / 2) * w + (x >> 1)] * 0.6; if (!m || v > m[2]) m = [x, Math.round(y), v]; } return m; };
  const [X1, Y1] = roomy(334, 392, a - 110, a - 30), [X2, Y2] = roomy(330, 400, yR + 120, yR + 240); post(X1, Y1, 15, [[-19, 1, 'tank'], [0, -11, 'tank'], [19, 1, 'tank'], [0, 17, 'flak']]); post(X2, Y2, 21, [[-17, 0, 'tank'], [3, -9, 'tank'], [6, 17, 'flak']]);
  const jr = Math.max(a + 52, Y1 + 60); D.tracks.push(curve([[mx(jr) + 6, jr], [mx(jr) + 40, jr - 4], [(mx(jr) + X1) / 2 + 24, jr - 34], [X1 + 34, Y1 + 40], [X1 + 24, Y1 + 14], [X1, Y1]])); D.tracks.push(curve([[mx(a - 60) - 4, a - 60], [122, a - 66], [104, a - 56], [98, a - 30]]));

  /* 5. people live where the water is: the village on the bank above the bed, palms round it and up the canyon, fields along the first stretch of the plain */
  const veg = new Float32Array(N); for (let q = 0; q < N; q++) { const j = (q / w) | 0, k = q - j * w, x = k * 2, y = y0 + j * 2, d = dR[q] - half[q], nn = vn(x / 22, y / 22, seed + 9); if (dU[q] < 5 || d > 60) continue; const reach = 40 * ss(a - 290, a - 190, y) * (1 - ss(a - 6, a + 34, y)); if (d > 1.5 && d < reach + (nn - 0.5) * 16 && H[q] > -3 && H[q] < 5) veg[q] = y > a - 118 + (nn - 0.5) * 30 ? 1 : 0.5; }
  const free = (x, y, r) => { const j = Math.round((y - y0) / 2), k = Math.round(x / 2), q = j * w + k; return k > 1 && k < w - 2 && j > 1 && j < n - 2 && dU[q] > r && dR[q] > half[q] + r * 0.6 && dR[q] < 72 && Math.abs(H[q] - FLOOR) < 3.4; };
  for (let t = 0; t < 400 && D.houses.length < 17; t++) { const x = 14 + 118 * h2(t, 1, seed), y = a - 92 + 78 * h2(t, 2, seed), W2 = 9 + 7 * h2(t, 3, seed), D2 = 8 + 5 * h2(t, 4, seed), r = Math.max(W2, D2) / 2; if (free(x, y, r + 3) && D.houses.every(o => Math.abs(o.x - x) > (o.w + W2) / 2 + 2.5 || Math.abs(o.y - y) > (o.d + D2) / 2 + 3.5) && D.tracks[1].every(p => Hypot(p[0] - x, p[1] - y) > r + 4)) D.houses.push({ x, y, w: W2, d: D2, h: 5 + 3 * h2(t, 5, seed), dome: D.houses.length === 3 }); }
  for (let t = 0; t < 2600; t++) { const p = line[(h2(t, 6, seed) * line.length) | 0], x = p[0] + (h2(t, 7, seed) - 0.5) * 108, y = p[1] + (h2(t, 8, seed) - 0.5) * 20, j = Math.round((y - y0) / 2), k = Math.round(x / 2), q = j * w + k; if (k < 1 || k > w - 2 || j < 1 || j > n - 2 || dU[q] < 7) continue; const grove = veg[q] > 0.9 && h2(t, 9, seed) < 0.85, bank = p[4] > 3 && dR[q] < half[q] - 0.5 && dR[q] > p[4] + 1 && y > a - 60 && h2(t, 9, seed) < 0.5; if (!(grove || bank || veg[q] > 0.4 && h2(t, 9, seed) < 0.1)) continue;
    if (D.palms.some(o => Hypot(o.x - x, o.y - y) < 5.2) || D.houses.some(o => Math.abs(o.x - x) < o.w / 2 + 3 && Math.abs(o.y - y) < o.d / 2 + 3)) continue; D.palms.push({ x, y }); }

  /* 6. the view leans north: no slope south of the road, a gun or a tank may rise into it */
  const see = (x, y, z) => { for (let d = 2; d < 36; d += 2) { const j = Math.round((y - d - y0) / 2), k = Math.round(x / 2); if (j < 0 || k < 0 || k >= w) return; const q = j * w + k, m = z + (d + 1) / LEAN; if (H[q] > m) H[q] = m; } };
  for (let j = 0; j < n; j++) { const y = y0 + j * 2; for (let d = -10; d <= 10; d += 2) see(mx(y) + d, y, FLOOR); } for (const s of P.slots) if (s.y > y0 && s.y < D.y1) for (let d = -8; d <= 8; d += 2) see(s.x + d, s.y, FLOOR); for (const t of D.tanks) for (let d = -8; d <= 8; d += 2) for (let e = -8; e <= 8; e += 4) see(t.x + d, t.y + e, D.posts.find(o => Hypot(o.x - t.x, o.y - t.y) < 30).z);
  /* the ends run out into the older ground */
  for (let j = 0; j < n; j++) { const y = j * 2, k = Math.min(ss(0, D.fade, y), ss(0, D.fade, D.y1 - y0 - y)); if (k < 1) for (let i = 0; i < w; i++) H[j * w + i] = lerp(FLOOR, H[j * w + i], k); }
  const T = Float32Array.from(H); for (let j = 1; j < n - 1; j++) for (let k = 1; k < w - 1; k++) { const q = j * w + k; if (dU[q] > 6) H[q] = T[q] * 0.5 + (T[q - 1] + T[q + 1] + T[q - w] + T[q + w]) * 0.125; } for (let q = 0; q < N; q++) H[q] = Math.min(H[q], TOP);

  /* 7. the game's own plan: nothing drives on a slope, in the bed or through a house */
  const shut = (x, y) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && x < W && y >= 0 && y < L && P.K[y * W + x] === K.DESERT) P.K[y * W + x] = K.CLIFF; };
  for (let j = 1; j < n - 1; j++) for (let k = 0; k < w; k++) if (Math.abs(H[j * w + k] - FLOOR) > 2.6) for (let e = 0; e < 4; e++) shut(k * 2 + (e & 1), y0 + j * 2 + (e >> 1));
  for (const o of D.houses) for (let y = o.y - o.d / 2; y < o.y + o.d / 2; y++) for (let x = o.x - o.w / 2; x < o.x + o.w / 2; x++) shut(x, y);
  for (const k of ['trees', 'tufts']) if (P[k]) P[k] = P[k].filter(q => { if (q.y < y0 + 60 || q.y > D.y1 - 60) return true; const c = clamp(Math.round((q.y - y0) / 2), 0, n - 1) * w + clamp(Math.round(q.x / 2), 0, w - 1); return Math.abs(H[c] - FLOOR) < 2 && !veg[c] && salt[c] < 0.3; });
  D.F = { w, h: n, y0, y1: D.y1, H, flow, veg, salt, dR, half, wet, dU }; return D;
}

/* what is drawn and asked for later: the shape above, with how much of the game's painted ground shows, the lines of road, railway and tracks, normals and how shut in a cell is */
export function placeField(P, K) {
  const D = P.land3, F = D.F, { W } = P, { w, h, H } = F, N = w * h, paint = new Float32Array(N), road = new Float32Array(N), rail = new Float32Array(N), track = new Float32Array(N).fill(99), nx = new Float32Array(N), nz = new Float32Array(N), ao = new Float32Array(N);
  const PLAIN = new Set([K.DESERT, K.CLIFF, K.RAVINE, K.ROAD, K.RAIL, K.BRIDGE, K.RBRIDGE]), row = j => Math.min(P.L - 1, D.y0 + j * 2);
  const seen = Array.from({ length: h }, (_, j) => { const r = row(j) * W; let a = -1, b = -1; for (let x = 0; x < W; x++) if (P.K[r + x] === K.RAIL || P.K[r + x] === K.RBRIDGE) { if (a < 0) a = x; b = x; } return a < 0 || b - a < 6 || b - a > 22 ? null : (a + b) / 2; }), line = seen.map((_, j) => { const l = seen.slice(Math.max(0, j - 8), j + 9).filter(v => v !== null).sort((a, b) => a - b); return l.length ? l[l.length >> 1] : -999; });
  for (let j = 0; j < h; j++) { const y = row(j); for (let i = 0; i < w; i++) { const q = j * w + i; paint[q] = PLAIN.has(P.K[y * W + Math.min(W - 1, i * 2)]) ? 0 : 1; road[q] = i * 2 - P.mx[y]; rail[q] = i * 2 - line[j]; } }
  const pad = (x, y, r) => { const c = x / 2, d = (y - D.y0) / 2, R = r / 2; for (let j = Math.max(0, Math.floor(d - R)); j <= Math.min(h - 1, d + R); j++) for (let i = Math.max(0, Math.floor(c - R)); i <= Math.min(w - 1, c + R); i++) if (Hypot(i - c, j - d) <= R) paint[j * w + i] = 1; };
  for (const [k, r] of [['pits', 5], ['slots', 4], ['sangars', 3], ['craters', 1], ['obstacles', 6], ['mines', 2.5], ['signs', 3], ['drums', 6], ['heaps', 7], ['wells', 6], ['caravans', 14], ['derricks', 12], ['pumps', 10], ['spills', 10], ['wagons', 12]]) for (const q of P[k] || []) pad(q.x, q.y, r + (q.r || 0));
  for (const q of P.nets || []) for (let a = -1; a <= 1; a++) pad(q.x + a * Math.max(0, q.rx - q.ry), q.y, q.ry + 3); for (const c of P.coils || []) for (const [x, y] of c) pad(x, y, 3.5); for (const q of P.items) if (q.y0 < D.y1 && q.y0 + q.h > D.y0) for (let y = q.y0; y <= q.y0 + q.h; y += 3) for (let x = q.x0; x <= q.x0 + q.w; x += 3) pad(x, y, 4); for (const q of P.barriers || []) pad((q.x0 + q.x1) / 2, q.y, 8);
  for (const t of D.tracks) for (const [x, y] of t) for (let j = Math.max(0, Math.floor((y - 10 - D.y0) / 2)); j <= Math.min(h - 1, (y + 10 - D.y0) / 2); j++) for (let i = Math.max(0, Math.floor((x - 10) / 2)); i <= Math.min(w - 1, (x + 10) / 2); i++) { const q = j * w + i; track[q] = Math.min(track[q], Hypot(i * 2 - x, D.y0 + j * 2 - y)); }
  /* the sum of a block of cells, for the average height round each */
  const I = new Float64Array((w + 1) * (h + 1)); for (let j = 0; j < h; j++) { let s = 0; for (let i = 0; i < w; i++) { s += H[j * w + i]; I[(j + 1) * (w + 1) + i + 1] = I[j * (w + 1) + i + 1] + s; } } const mean = (i, j, r) => { const a = Math.max(0, i - r), b = Math.min(w, i + r + 1), c = Math.max(0, j - r), d = Math.min(h, j + r + 1); return (I[d * (w + 1) + b] - I[c * (w + 1) + b] - I[d * (w + 1) + a] + I[c * (w + 1) + a]) / ((b - a) * (d - c)); };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = j * w + i; nx[q] = (H[j * w + Math.min(w - 1, i + 1)] - H[j * w + Math.max(0, i - 1)]) / 4; nz[q] = (H[Math.max(0, j - 1) * w + i] - H[Math.min(h - 1, j + 1) * w + i]) / 4; /* (towards the bottom of the picture) */ ao[q] = (H[q] - mean(i, j, 3)) * 0.5 + (H[q] - mean(i, j, 10)) * 0.5; }
  for (let j = 0; j < h; j++) { const y = j * 2, k = Math.min(ss(4, D.fade, y), ss(4, D.fade, D.y1 - D.y0 - y)); if (k < 1) for (let i = 0; i < w; i++) paint[j * w + i] = Math.max(paint[j * w + i], 1 - k); }
  return Object.assign(F, { paint, road, rail, track, nx, nz, ao });
}
