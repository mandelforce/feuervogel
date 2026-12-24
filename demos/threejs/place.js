/* Feuervogel 3D: one place, not a row of samples (?land=valley): the desert of level 2 and of the Daily Sortie's desert days, after southern Tunisia. Pure: no Three.js, no DOM, no Math.random.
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

/* the river's way: from the gorge down the map by the cheapest path through the room the plan leaves (cells of 8 px), as far as `reach` rows; on the side where it gets further. [x, y] every 8 px or so, or null */
function course(dU, w, n, y0, yR, reach, seed, W) {
  const G = 4, gw = Math.floor((w - 1) / G) + 1, top = Math.floor((yR - y0) / 2 / G) - 5, low = Math.max(4, Math.floor((yR - reach - y0) / 2 / G)); let best = null; if (top - low < 12) return null;
  for (const side of [-1, 1]) { const N = gw * (top + 1), cost = new Float64Array(N).fill(1e9), from = new Int32Array(N).fill(-1), heap = [], room = (k, j) => dU[Math.min(n - 1, j * G) * w + Math.min(w - 1, k * G)];
    const push = (c, i) => { let q = heap.length; heap.push([c, i]); while (q) { const p = (q - 1) >> 1; if (heap[p][0] <= heap[q][0]) break; [heap[p], heap[q]] = [heap[q], heap[p]]; q = p; } }, pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let q = 0; for (;;) { let m = 2 * q + 1; if (m >= heap.length) break; if (m + 1 < heap.length && heap[m + 1][0] < heap[m][0]) m++; if (heap[q][0] <= heap[m][0]) break; [heap[m], heap[q]] = [heap[q], heap[m]]; q = m; } } return r; };
    for (let k = 3; k < gw - 3; k++) if ((k * 8 - W / 2) * side > 70 && room(k, top) > 26) { const c = Math.abs(Math.abs(k * 8 - W / 2) - 140) * 0.1; cost[top * gw + k] = c; push(c, top * gw + k); }
    let end = -1; while (heap.length) { const [c, i] = pop(); if (c > cost[i]) continue; const j = (i / gw) | 0, k = i - j * gw; if (end < 0 || j < ((end / gw) | 0)) end = i; if (j <= low) break;
      for (const [dk, dj, l] of [[0, -1, 1], [-1, -1, 1.4], [1, -1, 1.4], [-1, 0, 1.6], [1, 0, 1.6]]) { const K2 = k + dk, J2 = j + dj; if (K2 < 3 || K2 >= gw - 3 || J2 < 0) continue; const r = room(K2, J2); if (r < 21) continue; const q = J2 * gw + K2, v = c + l * (1 + Math.max(0, 40 - r) * 0.12 + 2.6 * vn(K2 / 4.5, J2 / 4.5, seed + 21)); if (v < cost[q]) { cost[q] = v; from[q] = i; push(v, q); } } }
    if (end < 0) continue; const path = []; for (let i = end; i >= 0; i = from[i]) path.push([(i % gw) * 8, y0 + ((i / gw) | 0) * 8]); path.reverse(); const len = yR - path[path.length - 1][1]; if (!best || len > best.len + 40) best = { path, len, side };
  }
  return best && best.len > 150 ? best : null;
}

/* the land of a plan. It asks the plan alone (where rock stands, where the road, the railway and all that is built lie, whether a gorge crosses), so it serves the Campaign's level and every desert sortie
   the composer puts together alike, whatever the order of its stretches; and because the land follows from distances, not from the segments' borders, one stretch passes into the next without a seam */
export const LOOP = 512;
const SEASIDE = /^(open_sea|island|harbour|beach)/;
export function shapePlace(S, P, K) {
  const first = S.segs.findIndex(g => !SEASIDE.test(g.t)); if (S.level !== 2 || first < 0 || !P.wallL) return null;
  const { W, L } = P, seed = P.seed | 0, land0 = S.segs[first].start * 64, y0 = S.segs[Math.max(0, S.segs.findIndex(g => !/^(open_sea|island)/.test(g.t)))].start * 64, y1 = Math.floor(L / 64) * 64 + 64 + LOOP, /* (past the plan's end the last LOOP rows come round again: the boss's ground, however long the fight) */ D = P.land3 = { place: true, y0, y1, land0, fade: 24, depots: [], ravine: null, buttes: [], valleys: [], oases: [], arches: [], tanks: [], posts: [], palms: [], houses: [], tracks: [], lake: null, river: null };
  const w = W / 2 + 1, n = (y1 - y0) / 2 + 1, N = w * n, row = j => Math.min(L - 1, y0 + j * 2), mx = y => P.mx[clamp(Math.round(y), 0, L - 1)], KA = (x, y) => P.K[clamp(Math.round(y), 0, L - 1) * W + clamp(Math.round(x), 0, W - 1)];
  const rv = (P.ravines || []).find(r => r.y0 >= land0) || null, yR = rv ? (rv.y0 + rv.y1) / 2 : 0; if (rv) D.ravine = { y0: rv.y0, y1: rv.y1 };

  /* 1. what stays level: the road, the railway, everything built (the bridges are not ground: the gorge runs on under them). dU: px to the nearest of it; dC: to the plan's own rock; dS: to the sea */
  const used = new Uint8Array(N), rock = new Uint8Array(N), sea = new Uint8Array(N), wadi = new Uint8Array(N), dry = new Uint8Array(N), block = (x0, Y0, x1, Y1) => { for (let j = Math.max(0, (Y0 - y0) >> 1); j <= Math.min(n - 1, (Y1 - y0) / 2); j++) for (let k = Math.max(0, x0 >> 1); k <= Math.min(w - 1, x1 / 2); k++) used[j * w + k] = 1; };
  const OPEN = new Set([K.DESERT, K.CLIFF, K.RAVINE, K.BRIDGE, K.RBRIDGE, K.WADI]); for (let j = 0; j < n; j++) for (let k = 0; k < w; k++) { const q = j * w + k, x = Math.min(W - 1, k * 2), y = row(j), t = P.K[y * W + x]; if (!OPEN.has(t) || Math.abs(x - mx(y)) < 8 && t !== K.BRIDGE) used[q] = 1; if (t === K.CLIFF || t === K.RAVINE) rock[q] = 1; if (t === K.SEA || t === K.BEACH) sea[q] = 1; if (t === K.WADI) wadi[q] = 1; else dry[q] = 1; }
  for (const k of ['slots', 'pits', 'nets', 'sangars', 'obstacles', 'posts', 'wells', 'caravans', 'derricks']) for (const q of P[k] || []) { const r = (q.r || q.rx || 6) + 4; block(q.x - r, q.y - r, q.x + r, q.y + r); } for (const q of P.items) block(q.x0 - 5, q.y0 - 5, q.x0 + q.w + 5, q.y0 + q.h + 5);
  const dU = dist(used, w, n), dC = dist(rock, w, n), dS = dist(sea, w, n), dW = dist(wadi, w, n), dIn = dist(dry, w, n), at = (M, x, y) => M[clamp(Math.round((y - y0) / 2), 0, n - 1) * w + clamp(Math.round(x / 2), 0, w - 1)];
  const swell = new Float32Array(N); for (let q = 0; q < N; q++) { const j = (q / w) | 0, k = q - j * w; if (dC[q] > 150) continue; swell[q] = (1 - ss(4, 92, dC[q] + (vn(k / 37, j / 37, seed + 1) - 0.5) * 100)) * ss(30, 90, dS[q]); }

  /* 2. the river: through the gorge from the far side, down its canyon, out over the plain, and into a lake or off the map. Beside the land each point carries half its bed, the bed's height, half the water */
  const dR = new Float32Array(N).fill(99), bed = new Float32Array(N).fill(FLOOR), half = new Float32Array(N), wet = new Float32Array(N); let mouth = null;
  if (rv) {
    let way = course(dU, w, n, y0, yR, Math.min(1010, yR - land0 - 170), seed, W); if (way && !way.path.some(([x, y]) => y < yR - 110 && at(swell, x, y) < 0.15)) way = null; /* (no way out of the rock: it leaves at the map's edge) */
    const sd = way ? way.side : -1, X = u => sd < 0 ? u : W - u, pts = [[X(486), yR + 66], [X(410), yR + 40], [X(345), yR + 8], [X(300), yR], [X(220), yR], [X(142), yR]];
    if (way) { const p = way.path; for (let i = 4; i < p.length; i += 7) { const q = p.slice(Math.max(0, i - 2), i + 3); pts.push([q.reduce((a, b) => a + b[0], 0) / q.length, q.reduce((a, b) => a + b[1], 0) / q.length]); } } else pts.push([X(80), yR - 14], [X(-40), yR - 50]);
    const raw = curve(pts); let s = 0, out = 0; const total = raw.length, line = D.river = []; for (let i = 0; i < total; i++) { const [x, y] = raw[i], bridge = y > yR - 30, mt = bridge ? 1 : at(swell, x, y); if (!bridge && !mouth && mt < 0.22 && s > 40) { mouth = { x, y, i }; } if (!bridge) s++; if (mouth) out = i - mouth.i; line.push([x, y, 9, -34, 6, s, out]); }
    const inM = mouth ? line[mouth.i][5] : Math.max(1, s), after = Math.max(1, line[total - 1][6]); /* (samples in the mountains, and on the plain) */
    for (const p of line) { const u = Math.min(1, p[5] / inM), v = p[6] / after; if (!p[6]) { p[3] = -34 + 25 * ss(0.15, 1, u); p[2] = 9 + 4 * u; p[4] = 6 - 1.4 * u; } else { p[3] = lerp(-9, 0, 1 - (1 - v) ** 3); p[2] = 13 + 3 * Math.sin(p[6] / 21) + 16 * ss(0.85, 1, v); p[4] = Math.max(0, 4.6 * (1 - p[6] * 2 / 260)); } }
    for (let i = 1; i < total; i++) line[i][3] = Math.max(line[i][3], line[i - 1][3]);
    for (const [x, y, hb, e, wa] of line) for (let j = Math.max(0, Math.floor((y - 64 - y0) / 2)); j <= Math.min(n - 1, (y + 64 - y0) / 2); j++) for (let k = Math.max(0, Math.floor((x - 64) / 2)); k <= Math.min(w - 1, (x + 64) / 2); k++) { const q = j * w + k, d = Hypot(k * 2 - x, y0 + j * 2 - y); if (d < dR[q]) { dR[q] = d; bed[q] = e; half[q] = hb; wet[q] = wa; } }
    if (mouth && after * 2 > 230) { const e = line[total - 1]; if (e[1] - 330 > land0 + 20) D.lake = { x: e[0], y: e[1], a: e[1] - 360, b: e[1] + 34 }; }
  }

  /* 3. the ranges: lifted round the plan's rock in a broad swell that runs out in foothills, and worn */
  const H = new Float32Array(N).fill(FLOOR), flow = new Float32Array(N);
  { let j0 = 0; const live = Array.from({ length: n }, (_, j) => { for (let k = 0; k < w; k += 2) if (swell[j * w + k] > 0.004) return true; return false; });
    while (j0 < n) { while (j0 < n && !live[j0]) j0++; if (j0 >= n) break; let j1 = j0; while (j1 < n && live[j1]) j1++; const m0 = Math.max(0, j0 - 4), mn = Math.min(n, j1 + 4) - m0; j0 = j1 + 1; if (mn < 24) continue; /* (each range by itself) */
      const cw = (w + 1) >> 1, cn = (mn + 1) >> 1, h = new Float32Array(cw * cn), base = new Uint8Array(cw * cn), up = new Float32Array(cw * cn); /* (worn on a net of 4 px: the valleys keep a fair distance) */
      for (let j = 0; j < cn; j++) for (let k = 0; k < cw; k++) { const jj = Math.min(n - 1, j * 2 + m0), q = jj * w + Math.min(w - 1, k * 2), o = j * cw + k, x = k * 4, y = y0 + jj * 2, n1 = vn(x / 74, y / 74, seed + 11), n2 = vn(x / 30, y / 30, seed + 2), sw = swell[q], river = dR[q] < half[q] + 2;
        up[o] = sw * (0.35 + 0.9 * n1 + 0.5 * n2) * ss(6, 30, dU[q]); base[o] = river || dU[q] < 8 + 8 * n2 || sw < 0.004 ? 1 : 0; h[o] = river ? Math.max(bed[q], FLOOR - 1.5) : base[o] ? FLOOR : FLOOR + Math.min(dU[q], 60) * 0.05 + 5 * n2 * sw + 0.3 * h2(k, j, seed); }
      const A = erode(h, base, up, cw, cn, 22), top = []; for (let o = 0; o < h.length; o += 3) if (!base[o] && h[o] > 4) top.push(h[o]); top.sort((p, q) => p - q); const s = 25 / Math.max(2, (top[Math.floor(top.length * 0.9)] || 25) - FLOOR);
      for (let j = 0; j < mn; j++) for (let k = 0; k < w; k++) { const u = Math.min(k / 2, cw - 1.001), v = Math.min(j / 2, cn - 1.001), i = u | 0, l = v | 0, fu = u - i, fv = v - l, get = M => (M[l * cw + i] * (1 - fu) + M[l * cw + i + 1] * fu) * (1 - fv) + (M[(l + 1) * cw + i] * (1 - fu) + M[(l + 1) * cw + i + 1] * fu) * fv, z = get(h);
        let e = z > FLOOR ? (z - FLOOR) * s : z - FLOOR; if (e > 20) e = 20 + 7.2 * (1 - Math.exp(-(e - 20) / 7.2)); const q = (j + m0) * w + k; H[q] = FLOOR + e; flow[q] = Math.max(0.06 * ss(0.01, 0.06, swell[q]), Math.min(1, Math.log(get(A)) / 6)); /* (never quite 0 where there is rock: the ground's shader tells a dune from a slope by it) */ } } }

  /* 4. the bed itself, the plan's own dry wadis, the lake, the dunes on the open sand */
  const salt = new Float32Array(N), sandy = new Float32Array(n); for (const g of S.segs) if (g.t === 'desert_open') for (let j = 0; j < n; j++) { const y = y0 + j * 2; sandy[j] = Math.max(sandy[j], ss(g.start * 64 - 90, g.start * 64 + 90, y) * (1 - ss((g.start + g.n) * 64 - 90, (g.start + g.n) * 64 + 90, y))); } for (let j = 0; j < n; j++) if (y0 + j * 2 > L - 128) sandy[j] = 1;
  for (let j = 0; j < n; j++) for (let k = 0; k < w; k++) { const q = j * w + k, x = k * 2, y = y0 + j * 2, d = dR[q] - half[q] + (vn(x / 13, y / 13, seed + 4) - 0.5) * (bed[q] < -20 ? 5 : 7) - (bed[q] < -6 && dU[q] > 9 ? 13 * ss(0.3, 0.75, flow[q]) : 0); /* (side streams have notched its rim) */
    if (d < 40 && dR[q] < 90) { const deep = FLOOR - bed[q], wall = deep > 14 ? (d < 0 ? 0 : d < 4 ? d * 1.5 : 6 + (d - 4) * 4.6) : Math.max(0, d) * (0.28 + deep * 0.035); H[q] = Math.min(H[q], bed[q] + wall); }
    if (rv && y > rv.y0 - 1 && y < rv.y1 + 1 || dU[q] > 7 || bed[q] > -5 && d < 40 && dU[q] > 3) { /* free */ } else H[q] = lerp(FLOOR, H[q], ss(2, 7, dU[q]));
    if (dW[q] < 60 && dW[q] < dR[q]) { const v = dW[q] > 0 ? dW[q] : -dIn[q]; if (v < dR[q] - half[q]) { dR[q] = v + 10; half[q] = 10; wet[q] = 0; bed[q] = 0; } }
    if (D.lake) { const n1 = vn(x / 64, y / 64, seed + 5), n2 = vn(x / 19, y / 19, seed + 6), v = ss(8, 70, dU[q] + (n1 - 0.5) * 62 + (n2 - 0.5) * 16) * ss(D.lake.a, D.lake.a + 100, y + (n1 - 0.5) * 60) * (1 - ss(D.lake.b - 95, D.lake.b, y + (n1 - 0.5) * 80)) * (1 - ss(0.02, 0.2, swell[q])); salt[q] = v; if (v > 0) H[q] = Math.min(H[q], FLOOR - 1.7 * v); }
    const amp = (0.25 + 0.75 * sandy[j]) * ss(14, 80, dU[q]) * (1 - ss(0.02, 0.25, swell[q])) * (1 - ss(0.0, 0.12, salt[q])) * ss(10, 50, dR[q] - half[q]) * ss(20, 70, dS[q]) * (1 - 0.35 * ss(L - 320, L - 200, y)); /* (low where the boss fights) */
    if (amp > 0.01) { const t = y * 0.0165 + x * 0.0062 + vn(x / 90, y / 90, seed + 15) * 2.4 + vn(x / 31, y / 31, seed + 16) * 0.35, f = t - Math.floor(t), size = 0.25 + 0.75 * ss(0.2, 0.6, vn(x / 58, y / 58, seed + 17)); H[q] += amp * 10 * size * (f < 0.74 ? ss(0, 0.74, f) : 1 - ss(0.74, 1, f)); } } /* (dunes: a long back to the wind, a short steep lee) */

  /* 5. tank companies on the ridges, where the plan leaves room beside the road: now on one side, now on the other, a good flight apart. A track climbs to each from the road */
  const pad = (x, y, r, z, u = 8) => { for (let j = Math.max(0, Math.floor((y - r * 2 - y0) / 2)); j <= Math.min(n - 1, (y + r * 2 - y0) / 2); j++) for (let k = Math.max(0, Math.floor((x - r * 2) / 2)); k <= Math.min(w - 1, (x + r * 2) / 2); k++) { const q = j * w + k, d = Hypot(k * 2 - x, y0 + j * 2 - y); if (used[q]) continue; H[q] = lerp(z, H[q], ss(r, r * 1.75, d + (vn(k / 5, j / 5, seed + 8) - 0.5) * u)); } };
  { let side = 1, last = -1e9; const spots = []; for (let y = land0 + 60; y < L - 640; y += 8) for (let x = 40; x <= W - 40; x += 6) { const q = Math.round((y - y0) / 2) * w + (x >> 1); if (dU[q] < 34 || dR[q] < half[q] + 46 || H[q] < 5 || swell[q] < 0.1 || rv && Math.abs(y - yR) < 90) continue; spots.push([x, y, Math.min(46, dU[q]) + H[q] * 0.8 - Math.abs(Math.abs(x - W / 2) - 120) * 0.25 + 9 * h2(x, y, seed)]); }
    for (let y = land0 + 60; y < L - 640 && D.posts.length < 6; y += 40) { if (y - last < 430) continue; for (const sd of [side, -side]) { const c = spots.filter(p => p[1] >= y && p[1] < y + 130 && (p[0] - W / 2) * sd > 0).sort((p, q) => q[2] - p[2])[0]; if (!c || c[1] - last < 430) continue; const [x, Y] = c, z = clamp(at(H, x, Y), 13, 21); pad(x, Y, 27, z); D.posts.push({ x, y: Y, r: 27, z });
        const men = D.posts.length % 2 ? [[-19, 1, 'tank'], [0, -11, 'tank'], [19, 1, 'tank'], [0, 17, 'flak']] : [[-17, 0, 'tank'], [3, -9, 'tank'], [6, 17, 'flak']]; for (const [dx, dy, t] of men) D.tanks.push({ x: x + dx, y: Y + dy, t });
        const jr = Y + 96, sg = Math.sign(x - W / 2); if (!(rv && jr > rv.y0 - 30 && Y < rv.y1)) D.tracks.push(curve([[mx(jr) + 6 * sg, jr], [(mx(jr) + x) / 2 + 24 * sg, jr - 30], [clamp(x + 32 * sg, 12, W - 12), Y + 44], [clamp(x + 24 * sg, 12, W - 12), Y + 14], [x, Y]])); side = -sd; last = Y; break; } } }

  /* 5b. depots hidden at the map's edges, out of the picture for whoever keeps to the middle: lorries under nets in a hollow, one gun, on the side the tanks are not. All that shows from the road are the wheel tracks that turn off it */
  { const spots = []; for (let y = land0 + 120; y < L - 560; y += 8) for (const x of [36, 44, 52, 60, W - 60, W - 52, W - 44, W - 36]) { const q = Math.round((y - y0) / 2) * w + (x >> 1); if (dU[q] < 30 || dR[q] < half[q] + 34 || salt[q] > 0.1 || dS[q] < 60 || rv && Math.abs(y - yR) < 110 || D.posts.some(o => Math.abs(o.y - y) < 150)) continue; const near = D.posts.length ? D.posts.reduce((a, o) => Math.abs(o.y - y) < Math.abs(a.y - y) ? o : a) : null; spots.push([x, y, 30 * ss(0.1, 0.6, swell[q]) + (near && (near.x - W / 2) * (x - W / 2) < 0 ? 14 : 0) + 24 * h2(x, y, seed + 40)]); }
    spots.sort((p, q) => q[2] - p[2]); for (const [x, y] of spots) { if (D.depots.length >= 3) break; if (D.depots.some(o => Math.abs(o.y - y) < 620)) continue; const sg = Math.sign(x - W / 2), z = FLOOR + 0.4; pad(x, y, 26, z, 18); pad(x - sg * 25, y + 12, 12, z, 6);
      D.depots.push({ x, y, r: 26, z, sg, men: [[-14, 1, 'truck'], [0, -2, 'truck'], [14, 1, 'truck'], [-sg * 27, 14, 'flak']].map(([a, b, t]) => ({ x: x + a, y: y + b, t })) }); const jr = y - 58; D.tracks.push(curve([[mx(jr) + 5 * sg, jr], [mx(jr) + 40 * sg, jr + 20], [(mx(jr) + x) / 2 + 12 * sg, jr + 34], [x - 30 * sg, y + 6], [x - 6 * sg, y + 4]]));
      /* the way in: a gully cut down to the track */
      const cut = new Map(); for (const [a, b] of D.tracks[D.tracks.length - 1]) for (let j = Math.max(0, Math.floor((b - 22 - y0) / 2)); j <= Math.min(n - 1, (b + 22 - y0) / 2); j++) for (let k = Math.max(0, Math.floor((a - 22) / 2)); k <= Math.min(w - 1, (a + 22) / 2); k++) { const q = j * w + k, d = Hypot(k * 2 - a, y0 + j * 2 - b); if (d < (cut.get(q) ?? 22)) cut.set(q, d); }
      for (const [q, d] of cut) if (!used[q] && H[q] > z) { const j = (q / w) | 0, k = q - j * w; H[q] = lerp(z + (H[q] - z) * 0.12, H[q], ss(6, 21, d + (vn(k / 5, j / 5, seed + 9) - 0.5) * 9)); } } }

  /* 6. people live where the water is: a village where the river leaves the rock, palms round it and up the canyon, fields along its first stretch of plain */
  const veg = new Float32Array(N), yM = mouth ? mouth.y : -1e9, line = D.river || []; if (mouth) for (let j = Math.max(0, Math.floor((yM - 320 - y0) / 2)); j < Math.min(n, (yM + 60 - y0) / 2); j++) for (let k = 0; k < w; k++) { const q = j * w + k, x = k * 2, y = y0 + j * 2, d = dR[q] - half[q], nn = vn(x / 22, y / 22, seed + 9); if (dU[q] < 5 || d > 60) continue; const reach = 40 * ss(yM - 276, yM - 176, y) * (1 - ss(yM + 8, yM + 48, y)); if (d > 1.5 && d < reach + (nn - 0.5) * 16 && H[q] > -4 && H[q] < 5) veg[q] = y > yM - 104 + (nn - 0.5) * 30 ? 1 : 0.5; }
  const free = (x, y, r) => { const k = Math.round(x / 2), q = clamp(Math.round((y - y0) / 2), 0, n - 1) * w + k; return k > 1 && k < w - 2 && dU[q] > r && dR[q] > half[q] + r * 0.6 && dR[q] < 72 && Math.abs(H[q] - FLOOR) < 3.4 && [...D.posts, ...D.depots].every(o => Hypot(o.x - x, o.y - y) > 50); };
  if (mouth) { const mid = mouth.x; for (let t = 0; t < 500 && D.houses.length < 17; t++) { const x = mid + 130 * (h2(t, 1, seed) - 0.5), y = yM - 88 + 88 * h2(t, 2, seed), W2 = 9 + 7 * h2(t, 3, seed), D2 = 8 + 5 * h2(t, 4, seed), r = Math.max(W2, D2) / 2; if (free(x, y, r + 3) && D.houses.every(o => Math.abs(o.x - x) > (o.w + W2) / 2 + 2.5 || Math.abs(o.y - y) > (o.d + D2) / 2 + 3.5) && D.tracks.every(c => c.every(p => Hypot(p[0] - x, p[1] - y) > r + 4))) D.houses.push({ x, y, w: W2, d: D2, h: 5 + 3 * h2(t, 5, seed), dome: D.houses.length === 3 }); }
    if (D.houses.length) { const near = D.houses.reduce((a, o) => Math.abs(o.x - mx(o.y)) < Math.abs(a.x - mx(a.y)) ? o : a), sg = Math.sign(near.x - mx(near.y)); D.tracks.push(curve([[mx(near.y + 14) + 4 * sg, near.y + 14], [(mx(near.y) + near.x) / 2, near.y + 9], [near.x + 2 * sg, near.y + near.d / 2 + 5]])); } }
  for (let t = 0; t < 2600 && line.length; t++) { const p = line[(h2(t, 6, seed) * line.length) | 0], x = p[0] + (h2(t, 7, seed) - 0.5) * 108, y = p[1] + (h2(t, 8, seed) - 0.5) * 20, j = Math.round((y - y0) / 2), k = Math.round(x / 2), q = j * w + k; if (k < 1 || k > w - 2 || j < 1 || j > n - 2 || dU[q] < 7) continue; const grove = veg[q] > 0.9 && h2(t, 9, seed) < 0.85, bank = p[4] > 3 && dR[q] < half[q] - 0.5 && dR[q] > p[4] + 1 && h2(t, 9, seed) < 0.5; if (!(grove || bank || veg[q] > 0.4 && h2(t, 9, seed) < 0.1)) continue;
    if (D.palms.some(o => Hypot(o.x - x, o.y - y) < 5.2) || D.houses.some(o => Math.abs(o.x - x) < o.w / 2 + 3 && Math.abs(o.y - y) < o.d / 2 + 3)) continue; D.palms.push({ x, y }); }

  /* 7. the view leans north: no slope south of the road, a gun or a tank may rise into it */
  const see = (x, y, z) => { for (let d = 2; d < 36; d += 2) { const j = Math.round((y - d - y0) / 2), k = Math.round(x / 2); if (j < 0 || k < 0 || k >= w) return; const q = j * w + k, m = z + (d + 1) / LEAN; if (H[q] > m) H[q] = m; } };
  for (let j = 0; j < n; j++) { const y = y0 + j * 2; for (let d = -10; d <= 10; d += 2) see(mx(y) + d, y, FLOOR); } for (const s of P.slots) if (s.y > y0 && s.y < D.y1) for (let d = -8; d <= 8; d += 2) see(s.x + d, s.y, FLOOR); for (const t of D.tanks) for (let d = -8; d <= 8; d += 2) for (let e = -8; e <= 8; e += 4) see(t.x + d, t.y + e, D.posts.find(o => Hypot(o.x - t.x, o.y - t.y) < 30).z); for (const o of D.depots) for (const t of o.men) for (let d = -8; d <= 8; d += 2) for (let e = -8; e <= 8; e += 4) see(t.x + d, t.y + e, o.z);
  const T = Float32Array.from(H); for (let j = 1; j < n - 1; j++) for (let k = 1; k < w - 1; k++) { const q = j * w + k; if (dU[q] > 6) H[q] = T[q] * 0.5 + (T[q - 1] + T[q + 1] + T[q - w] + T[q + w]) * 0.125; } for (let q = 0; q < N; q++) H[q] = Math.min(H[q], TOP);
  { const m = LOOP / 2; for (let j = n - 65; j < n; j++) { const v = ss(n - 65, n - 1, j); for (let k = 0; k < w; k++) H[j * w + k] = lerp(H[j * w + k], H[(j - m) * w + k], v); } } /* (the last rows pass into the first of the round) */
  if (D.river) { const e = D.river[D.river.length - 1]; D.deep = [Math.max(land0, e[1] - 60), yR + 110]; const c = D.river.filter(p => p[3] < -8.5); D.fine = [Math.min(...c.map(p => p[1])) - 30, yR + 80]; } /* (rows where the sea's sheet stays away; rows of the canyon, whose walls need the fine net) */

  /* 8. the game's own plan: nothing drives on a slope, in the bed or through a house */
  const shut = (x, y) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && x < W && y >= 0 && y < L && P.K[y * W + x] === K.DESERT) P.K[y * W + x] = K.CLIFF; };
  for (let j = 1; j < n - 1; j++) for (let k = 0; k < w; k++) if (H[j * w + k] < FLOOR - 2.6 || H[j * w + k] > FLOOR + 2.6 && swell[j * w + k] > 0.02) for (let e = 0; e < 4; e++) shut(k * 2 + (e & 1), y0 + j * 2 + (e >> 1));
  for (const o of D.houses) for (let y = o.y - o.d / 2; y < o.y + o.d / 2; y++) for (let x = o.x - o.w / 2; x < o.x + o.w / 2; x++) shut(x, y);
  for (const k of ['trees', 'tufts']) if (P[k]) P[k] = P[k].filter(q => { if (q.y < land0) return true; const c = clamp(Math.round((q.y - y0) / 2), 0, n - 1) * w + clamp(Math.round(q.x / 2), 0, w - 1); return H[c] > FLOOR - 2 && H[c] < FLOOR + 5 && !veg[c] && salt[c] < 0.3; });
  D.F = { w, h: n, y0, y1: D.y1, H, flow, veg, salt, dR, half, wet, dU, dS, dC }; return D;
}

/* what is drawn and asked for later: the shape above, with how much of the game's painted ground shows, the lines of road, railway and tracks, normals and how shut in a cell is */
export function placeField(P, K) {
  const D = P.land3, F = D.F, { W } = P, { w, h, H } = F, N = w * h, paint = new Float32Array(N), road = new Float32Array(N), rail = new Float32Array(N), track = new Float32Array(N).fill(99), nx = new Float32Array(N), nz = new Float32Array(N), ao = new Float32Array(N);
  const PLAIN = new Set([K.DESERT, K.CLIFF, K.RAVINE, K.ROAD, K.RAIL, K.BRIDGE, K.RBRIDGE, K.WADI]), row = j => Math.min(P.L - 1, D.y0 + j * 2);
  const seen = Array.from({ length: h }, (_, j) => { const r = row(j) * W; let a = -1, b = -1; for (let x = 0; x < W; x++) if (P.K[r + x] === K.RAIL || P.K[r + x] === K.RBRIDGE) { if (a < 0) a = x; b = x; } return a < 0 || b - a < 6 || b - a > 22 ? null : (a + b) / 2; }), line = seen.map((_, j) => { const l = seen.slice(Math.max(0, j - 8), j + 9).filter(v => v !== null).sort((a, b) => a - b); return l.length ? l[l.length >> 1] : -999; });
  for (let j = 0; j < h; j++) { const y = row(j); for (let i = 0; i < w; i++) { const q = j * w + i; if (!PLAIN.has(P.K[y * W + Math.min(W - 1, i * 2)])) paint[q] = 1; road[q] = i * 2 - P.mx[y]; rail[q] = i * 2 - line[j]; const x0 = Math.min(W - 1, i * 2), t = P.K[y * W + x0]; if ((t === K.RAIL || t === K.RBRIDGE) && Math.abs(rail[q]) > 11) for (const e of [-1, 0, 1]) if (i + e >= 0 && i + e < w) paint[q + e] = 1; /* (a station's other tracks, sidings and points: the game's own paint) */ } }
  const pad = (x, y, r) => { const c = x / 2, d = (y - D.y0) / 2, R = r / 2; for (let j = Math.max(0, Math.floor(d - R)); j <= Math.min(h - 1, d + R); j++) for (let i = Math.max(0, Math.floor(c - R)); i <= Math.min(w - 1, c + R); i++) if (Hypot(i - c, j - d) <= R) paint[j * w + i] = 1; };
  for (const [k, r] of [['pits', 5], ['slots', 4], ['sangars', 3], ['craters', 1], ['obstacles', 6], ['mines', 2.5], ['signs', 3], ['drums', 6], ['heaps', 7], ['wells', 6], ['derricks', 12], ['pumps', 10], ['spills', 10], ['wagons', 12]]) for (const q of P[k] || []) pad(q.x, q.y, r + (q.r || 0));
  for (const q of P.nets || []) for (let a = -1; a <= 1; a++) pad(q.x + a * Math.max(0, q.rx - q.ry), q.y, q.ry + 3); for (const c of P.coils || []) for (const [x, y] of c) pad(x, y, 3.5); for (const q of P.items) if (q.y0 < D.y1 && q.y0 + q.h > D.y0) for (let y = q.y0; y <= q.y0 + q.h; y += 3) for (let x = q.x0; x <= q.x0 + q.w; x += 3) pad(x, y, 4); for (const q of P.barriers || []) pad((q.x0 + q.x1) / 2, q.y, 8);
  for (const t of D.tracks) for (const [x, y] of t) for (let j = Math.max(0, Math.floor((y - 10 - D.y0) / 2)); j <= Math.min(h - 1, (y + 10 - D.y0) / 2); j++) for (let i = Math.max(0, Math.floor((x - 10) / 2)); i <= Math.min(w - 1, (x + 10) / 2); i++) { const q = j * w + i; track[q] = Math.min(track[q], Hypot(i * 2 - x, D.y0 + j * 2 - y)); }
  /* the sum of a block of cells, for the average height round each */
  const I = new Float64Array((w + 1) * (h + 1)); for (let j = 0; j < h; j++) { let s = 0; for (let i = 0; i < w; i++) { s += H[j * w + i]; I[(j + 1) * (w + 1) + i + 1] = I[j * (w + 1) + i + 1] + s; } } const mean = (i, j, r) => { const a = Math.max(0, i - r), b = Math.min(w, i + r + 1), c = Math.max(0, j - r), d = Math.min(h, j + r + 1); return (I[d * (w + 1) + b] - I[c * (w + 1) + b] - I[d * (w + 1) + a] + I[c * (w + 1) + a]) / ((b - a) * (d - c)); };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = j * w + i; nx[q] = (H[j * w + Math.min(w - 1, i + 1)] - H[j * w + Math.max(0, i - 1)]) / 4; nz[q] = (H[Math.max(0, j - 1) * w + i] - H[Math.min(h - 1, j + 1) * w + i]) / 4; /* (towards the bottom of the picture) */ ao[q] = (H[q] - mean(i, j, 3)) * 0.5 + (H[q] - mean(i, j, 10)) * 0.5; }
  /* by the sea the game's own beach shows */
  for (let q = 0; q < N; q++) paint[q] = Math.max(paint[q], 1 - ss(5, 14, F.dS[q]));
  return Object.assign(F, { paint, road, rail, track, nx, nz, ao });
}
