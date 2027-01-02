/* Feuervogel 3D: the coast wall before level 4's mountains (forest.js): three lines, one behind the other, from the water up. On the beach obstacles in the shallows, wire and bunkers (no dragon's teeth: no tank gets up the cliffs); on the
   first ledge a trench and two heavy casemates with long guns; on the second bunkers and flak, below the rim's own field guns. Everything keeps clear of the road, the river and what the plan has put there.
   Where the road meets the sea a small harbour: a stone pier, a patrol boat, a fuel dump. The ledges are joined by steps and footpaths, the guns by cuts to the trench; a radar station stands on the rim.
   No THREE in here (the tests read it in Node). The shapes are beach3d.js's and wall3d.js's; what shoots goes out with D.tanks (bridge.js, landGuns) */
import { h2 } from './landform.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;

/* o: { W, w, n, y0, H, sea, used, wood, face, road(y), river(y) -> [middle, half width], busy: [{ x, y }], steps: the ledges' heights, seed } */
export function buildWall(o) {
  const { W, w, n, y0, H, sea, wood, face, road, river, busy, steps, seed } = o, rnd = (i, k) => h2(i, k, seed + 91), q = (x, y) => clamp(Math.round((y - y0) / 2), 0, n - 1) * w + clamp(Math.round(x / 2), 0, w - 1), at = (x, y) => H[q(x, y)];
  const A = { obst: [], teeth: [], trench: [], wire: [], wrecks: [], shore: { base: 1e9 }, guns: [], nets: [], saps: [], steps: [], paths: [], fuel: [], radar: null, pier: null };
  /* where the land begins, and where each ledge does, column by column, smoothed */
  const first = f => { const e = Float32Array.from({ length: W }, (_, x) => { for (let y = f.from(x); y < 290; y += 2) if (f.ok(x, y)) return y; return 290; }); return Float32Array.from(e, (_, x) => { let s = 0, c = 0; for (let k = -7; k <= 7; k++) { const i = clamp(x + k, 0, W - 1); s += e[i]; c++; } return s / c; }); };
  const coast = new Float32Array(W); for (let x = 0; x < W; x++) { let y = 116; while (y > 4 && !sea[q(x, y)]) y -= 2; coast[x] = y + 2; }
  const E1 = first({ from: x => coast[x], ok: (x, y) => at(x, y) > steps[0] - 1 }), E2 = first({ from: x => E1[x] | 0, ok: (x, y) => at(x, y) > steps[1] - 1 }), E3 = first({ from: x => E2[x] | 0, ok: (x, y) => at(x, y) > steps[2] - 2 }), X = x => clamp(Math.round(x), 0, W - 1);
  /* the road stays free from the water up, with everything that belongs to a gun (lane: how far that reaches) */
  const LANE = 13, offRoad = (x, y, lane) => { for (let d = -lane; d <= lane; d += 4) if (Math.abs(x - road(y + d)) < LANE + lane) return false; return true; };
  const clear = (x, y, r, lane = r) => { if (x < r || x > W - r || !offRoad(x, y, lane)) return false; const [rx, rw] = river(Math.max(60, y)); return Math.abs(x - rx) > rw + r + (y < 110 ? 14 : 3); };
  const room = (x, y, r, lane) => clear(x, y, r, lane) && !busy.some(b => Math.hypot(b.x - x, b.y - y) < r + 12) && !A.guns.some(b => Math.hypot(b.x - x, b.y - y) < r + b.r + 9);
  /* a gun near x, as close as it gets, on the level part of its ledge */
  const gun = (x, yOf, t, r) => { for (let d = 0; d <= (t === 'casemate' ? 150 : 44); d += 4) for (const s of d ? [1, -1] : [1]) { const gx = x + s * d, y = yOf(X(gx)); if (y === null || !room(gx, y, r, t === 'casemate' ? 24 : r + 4) || [[0, -1], [0, 1], [1, 0], [-1, 0], [0.7, -0.7], [-0.7, -0.7]].some(([a, b]) => sea[q(gx + a * r, y + b * r)])) continue; A.guns.push({ x: Math.round(gx), y: Math.round(y), t, r, s: gx < road(y) ? -1 : 1 }); /* (s: the side away from the road) */ return; } };
  const on = (a, b, want) => x => b[x] - a[x] < 24 ? null : Math.min(a[x] + want, b[x] - 11); /* (between a ledge's edge and the next wall) */
  /* the harbour first, so that no gun takes its place: the pier runs on from the road, the boat lies on its open side, the fuel stands beside the road's end */
  { const px = Math.round(road(50)), end = Math.round(coast[X(px)]) + 5, s = px < W / 2 ? 1 : -1, y = Math.max(8, end - 50); A.pier = { x: px, y0: y, y1: end, hw: 8 }; A.boat = { x: px + s * 19, y: y + 20 };
    for (const d of [0, 17, 34]) { const x = px + s * (39 + d), y = Math.round(coast[X(x)] + 14); if (x < 8 || x > W - 8 || !offRoad(x, y, 6) || [-6, 0, 6].some(k => sea[q(x + k, y - 5)])) continue; A.fuel.push({ x: Math.round(x), y, r: 8 }); } }
  A.guns = A.fuel.map(o => ({ ...o })); /* (kept clear of while the guns are placed) */
  for (const u of [0.40, 0.78]) gun(u * W, on(E1, E2, 25), 'casemate', 16);
  for (const u of [0.10, 0.46, 0.93]) gun(u * W, x => E1[x] - coast[x] < 20 ? null : coast[x] + 15, 'bunker', 11);
  for (const u of [0.14, 0.55, 0.95]) gun(u * W, on(E1, E2, 25), 'flak', 10);
  for (const u of [0.38, 0.86]) gun(u * W, on(E2, E3, 17), 'bunker', 11);
  for (const u of [0.18, 0.64]) gun(u * W, on(E2, E3, 17), 'flak', 10);
  /* the radar station, on the rim behind it all */
  for (let d = 0; d <= 200 && !A.radar; d += 8) for (const s of d ? [1, -1] : [1]) { const x = W * 0.62 + s * d, y = E3[X(x)] + 15; if (A.radar || y > 262 || !room(x, y, 12, 20)) continue; A.radar = { x: Math.round(x), y: Math.round(y), r: 12 }; }
  A.guns.splice(0, A.fuel.length); for (const g of A.guns) { const e1 = E1[X(g.x)], e2 = E2[X(g.x)]; g.line = g.y < e1 ? 0 : g.y < e2 ? 1 : 2; }
  /* level ground under each */
  for (const g of [...A.guns, ...A.fuel, ...(A.radar ? [A.radar] : [])]) { const r = g.r, h = Math.max(1.6, at(g.x, g.y)); for (let j = -r - 8; j <= r + 8; j += 2) for (let i = -r - 8; i <= r + 8; i += 2) { const x = g.x + i, y = g.y + j, d = Math.hypot(i, j); if (x < 0 || x >= W || y < y0) continue; const k = q(x, y); if (sea[k]) continue; H[k] = lerp(h, H[k], ss(r - 1, r + 7, d)); if (d < r + 2) face[k] = 0; if (d < r + 9) wood[k] = 0; } g.h = h; }
  /* the shallows: steel, stakes and ramps in three rows; where the land is high and no beach, none */
  for (let i = 0, N = Math.round(W / 9); i < N; i++) { const x = 5 + (W - 10) * (i + 0.2 + 0.6 * rnd(i, 1)) / N, r = i % 3, y = coast[X(x)] + [-17, -9, 5][r] + 5 * (rnd(i, 2) - 0.5); const [rx, rw] = river(60); if (Math.abs(x - rx) < rw + 24 || !offRoad(x, y, 3) || r === 2 && !room(x, y, 3)) continue; A.obst.push({ x, y, k: r === 0 ? 'stake' : r === 1 && rnd(i, 4) < 0.5 ? 'ramp' : 'hog', a: rnd(i, 3) * 3 }); }
  /* runs along a ledge, broken where something is in the way */
  const runs = (yOf, step, r, out) => { let run = []; const end = () => { if (run.length > 2) out.push(run); run = []; }; for (let x = 4; x <= W - 4; x += step) { const y = yOf(x, run.length); if (y === null || !clear(x, y, r) || busy.some(b => Math.hypot(b.x - x, b.y - y) < 13) || A.guns.some(g => Math.hypot(g.x - x, g.y - y) < g.r + (r > 5 ? 10 : 3))) end(); else run.push([x, y]); } end(); };
  runs(x => coast[X(x)] + 8 + 2 * Math.sin(x / 13), 4, 3, A.wire); runs(x => E2[X(x)] + 2 - 3, 4, 3, A.wire);
  runs((x, i) => E2[X(x)] - E1[X(x)] < 26 ? null : E1[X(x)] + 9 + (i % 2 ? 5 : 0), 11, 7, A.trench);
  /* a cut from the trench to each gun on its ledge */
  for (const g of A.guns) if (g.line === 1) { let b = null; for (const run of A.trench) for (const p of run) { const d = Math.hypot(p[0] - g.x, p[1] - g.y); if (d < 62 && (!b || d < b.d)) b = { d, p }; } if (!b) continue; const k = (g.r + 2) / b.d, ex = g.x + (b.p[0] - g.x) * k, ey = g.y + (b.p[1] - g.y) * k; if (b.d > g.r + 10) A.saps.push([b.p.slice(0, 2), [(b.p[0] + ex) / 2 + 4, (b.p[1] + ey) / 2 - 3], [ex, ey]]); }
  /* steps up each wall, and footpaths from the road along the ledges to the steps and the guns */
  const foot = [[], [], []]; for (const [k, E] of [[1, E1], [2, E2], [3, E3]]) for (const u of k === 1 ? [0.36, 0.88] : k === 2 ? [0.52, 0.9] : [0.44]) { for (let d = 0; d < 60; d += 6) { const x = Math.round(W * u + (d % 12 ? -d : d)), e = E[X(x)]; if (!room(x, e, 3) || e > 270) continue; A.steps.push({ x, y0: e - 15, y1: e + 4 }); foot[k - 1].push([x, e - 17]); if (foot[k]) foot[k].push([x, e + 7]); break; } }
  for (let k = 0; k < 3; k++) { const P = [...foot[k], ...A.guns.filter(g => g.line === k).map(g => [g.x, g.y + g.r + 1])].sort((a, b) => a[0] - b[0]); for (let i = 0; i + 1 < P.length; i++) { const [a, b] = [P[i], P[i + 1]], [rx, rw] = river(Math.max(60, a[1])); if ((a[0] - rx) * (b[0] - rx) < 0 || Math.hypot(a[0] - b[0], a[1] - b[1]) > 170) continue; const run = []; for (let t = 0; t <= 8; t++) run.push([a[0] + (b[0] - a[0]) * t / 8, a[1] + (b[1] - a[1]) * t / 8 + (t % 8 ? 5 * (rnd(i * 9 + t, 30 + k) - 0.5) : 0)]); A.paths.push(run); } }
  /* nets on poles over the stores beside the guns */
  for (const g of A.guns) if (g.t !== 'casemate') A.nets.push({ x: g.x + g.s * (g.r + 7), y: g.y + 2, r: 8 }); A.nets = A.nets.filter(o => offRoad(o.x, o.y, 9) && o.x > 6 && o.x < W - 6 && Math.abs(o.x - river(Math.max(60, o.y))[0]) > river(Math.max(60, o.y))[1] + 9);
  return A;
}
/* the trench's cut, once the land stands: a floor 2.6 below the ledge, a low bank on either side */
export function digWall(A, { w, n, y0, H, mud }) {
  for (const run of A.trench) for (let i = 0; i + 1 < run.length; i++) { const [xa, ya] = run[i], [xb, yb] = run[i + 1], l = Math.hypot(xb - xa, yb - ya), h = H[clamp(Math.round((ya - y0) / 2), 0, n - 1) * w + clamp(Math.round(xa / 2), 0, w - 1)]; run[i].push(h);
    for (let j = Math.floor((Math.min(ya, yb) - 8 - y0) / 2); j <= (Math.max(ya, yb) + 8 - y0) / 2; j++) for (let k = Math.max(0, Math.floor((xa - 8) / 2)); k <= Math.min(w - 1, (xb + 8) / 2); k++) { const x = k * 2, y = y0 + j * 2, t = clamp(((x - xa) * (xb - xa) + (y - ya) * (yb - ya)) / (l * l), 0, 1), d = Math.hypot(x - xa - t * (xb - xa), y - ya - t * (yb - ya)), c = j * w + k; if (j < 0 || j >= n || d > 8) continue; mud[c] = Math.max(mud[c], 0.9 * (1 - ss(4, 8, d))); } }
  /* footpaths: trodden earth, a hand's breadth lower */
  for (const run of A.paths) for (let i = 0; i + 1 < run.length; i++) { const [xa, ya] = run[i], [xb, yb] = run[i + 1], l = Math.hypot(xb - xa, yb - ya) || 1; for (let s = 0; s <= l; s++) for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) { const i2 = clamp(Math.round((xa + (xb - xa) * s / l) / 2) + k, 0, w - 1), j2 = clamp(Math.round((ya + (yb - ya) * s / l - y0) / 2) + j, 0, n - 1), c = j2 * w + i2; mud[c] = Math.max(mud[c], 0.62 * (1 - ss(1.2, 4.2, Math.hypot(j, k) * 2))); } }
  /* (the floor last, so that no bank fills its neighbour) */
  for (const run of [...A.trench, ...A.saps]) { const keep = new Map(); for (let i = 0; i + 1 < run.length; i++) { const [xa, ya] = run[i], [xb, yb] = run[i + 1], l = Math.hypot(xb - xa, yb - ya); for (let s = 0; s <= l; s += 1) { const x = xa + (xb - xa) * s / l, y = ya + (yb - ya) * s / l; for (let j = -3; j <= 3; j++) for (let k = -3; k <= 3; k++) { const i2 = clamp(Math.round(x / 2) + k, 0, w - 1), j2 = clamp(Math.round((y - y0) / 2) + j, 0, n - 1), d = Math.hypot(i2 * 2 - x, j2 * 2 + y0 - y), c = j2 * w + i2; keep.set(c, Math.min(d, keep.get(c) ?? 99)); } } }
    for (const [c, d] of keep) { const g = H[c]; H[c] = d < 2.4 ? g - 2.9 : d < 5.5 ? g + 0.9 * (1 - ss(2.4, 5.5, d)) : g; } }
  for (const g of [...A.guns, ...A.fuel, ...(A.radar ? [A.radar] : [])]) for (let j = -12; j <= 12; j++) for (let k = -12; k <= 12; k++) { const i2 = Math.round(g.x / 2) + k, j2 = Math.round((g.y - y0) / 2) + j, d = Math.hypot(j, k) * 2; if (i2 < 0 || i2 >= w || j2 < 0 || j2 >= n) continue; const c = j2 * w + i2; mud[c] = Math.max(mud[c], 0.8 * (1 - ss(g.r, g.r + 9, d))); }
}
