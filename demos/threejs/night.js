/* Feuervogel 3D: level 3 as one place (?level=3&land=valley): the Long Night, the country the Night Hammer fires over. Pure: no Three.js, no DOM, no Math.random (tests/night.test.mjs).
   One railway is the level's thread: it comes ashore with the player, crosses the river on a girder bridge, passes the power works, the searchlights, a burnt town and a wood, and ends at the gun. What the gun's shells
   have done lies along it: great old craters, thicker the nearer to a town. The moon shows the land's form; what is warm is lamplight, and all lamplight hangs on the power works (grid), but fire does not.
   Plan rows count up the map. The field runs from SEA rows before the plan (the sea the level starts over) to a stretch of heath past its end (TAIL), whose last LOOP rows come round again: the gun rolls up its line there
   for as long as the fight lasts. */
import { h2, vn, TOP } from './landform.js';
import { dist } from './coast.js';
import { lineTracks, tracksAt } from './rails.js';
export const FLOOR = 2.2, SEA = 448, NLOOP = 1024, BLEND = 128, GUNX = 224;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, Hypot = Math.hypot;

/* the level's stretches: the works first, for what they feed (the lamps and the searchlights) comes after them. [density, damage] for the generator */
export const NIGHT = [['beach_fortified', 3], ['farmland', 5], ['industrial_power', 9], ['farmland', 7], ['airbase_searchlight', 8], ['city_small', 6], ['forest_deciduous', 6], ['industrial_light', 6], ['rail_corridor', 7], ['station_marshalling', 7]];
const UD = { beach_fortified: [0.12, 0.3], industrial_power: [0.5, 0.2], farmland: [0.06, 0.1], city_small: [0.58, 0.8], airbase_searchlight: [0.05, 0.25], forest_deciduous: [0.03, 0.3], industrial_light: [0.6, 0.25], rail_corridor: [0.1, 0.25], station_marshalling: [0.18, 0.3] };
export function nightSegs() { let at = 0; const segs = NIGHT.map(([t, n]) => { const g = { t, start: at, n }; at += n; return g; }); return { segs, len: at }; }
/* what the generator is told of them, as the game's own sortiePlanLevel3 does it for its order */
export function nightParams(S) {
  const n = S.len, fr = (t, k = 0) => { const g = S.segs.filter(q => q.t === t)[k]; return [g.start / n, (g.start + g.n) / n]; }, dens = [], dmg = []; for (const g of S.segs) { const v = UD[g.t], f = (g.start + g.n / 2) / n; dens.push([f, v[0]]); dmg.push([f, v[1]]); }
  dens.unshift([0, dens[0][1]]); dens.push([1, dens[dens.length - 1][1]]); dmg.unshift([0, dmg[0][1]]); dmg.push([1, dmg[dmg.length - 1][1]]);
  return { L: n * 64, railShift: 108, density: dens, damageCurve: dmg, industryAt: [fr('industrial_power'), fr('industrial_light')], powerAt: fr('industrial_power'), pylons: { to: fr('farmland', 1)[1] }, airbase: { at: fr('airbase_searchlight') }, forestAt: fr('forest_deciduous'), railCorridor: { at: fr('rail_corridor') }, yard: { at: [fr('station_marshalling')[0], 1] } };
}

/* the river: its middle at column x, the plan row; it lies in the second farmland, south of the searchlights */
export const RIVER = { w: 58, amp: 22 };
export function riverRow(D, x) { const r = D.river; return r.y + RIVER.amp * Math.sin(x / 74 + r.ph) + 7 * Math.sin(x / 27 + r.ph * 2); }
/* the heath's railway: the gun's pair in the middle, the yard's two outer tracks beside it, and a siding off each of those, where trains stand: [from that track, to this place, from row, to row] of every round */
export const HEATH = [167, 205, 243, 281], STABLES = [[167, 130, 270, 690], [281, 318, 110, 570]], LADDER = 115;
const heathRound = (D, y) => ((y - D.L - BLEND) % NLOOP + NLOOP) % NLOOP; /* (not by D.y1: canyon.js moves that one out of the way once the land is made) */
export function heathTracks(r) { const out = HEATH.map(x => [x, 0]); for (const [a, b, r0, r1] of STABLES) if (r >= r0 && r <= r1) { const e = r - r0 < LADDER ? 1 : r1 - r < LADDER ? -1 : 0, u = e > 0 ? (r - r0) / LADDER : e < 0 ? (r1 - r) / LADDER : 1, k = u * u * (3 - 2 * u); out.push([a + (b - a) * k, e * (b - a) * 6 * u * (1 - u) / LADDER]); } return out; }
/* the wagons that stand on the rows [a, b): in the yard the plan's own, on the heath a row of them on each siding, in every round. { id, x, y, k } */
function standing(D, P, a, b) {
  const out = [], first = D.L + BLEND; if (a < D.L) ((P.yard && P.yard.wagons) || []).forEach((w, i) => { const y = w.y0 + w.h / 2; if (y >= a && y < b) out.push({ id: 'y' + i, x: w.x, y, k: w.kind === 2 && i % 2 ? 0 : w.kind }); });
  for (let m = Math.max(0, Math.floor((a - first) / NLOOP)); first + m * NLOOP < b; m++) STABLES.forEach(([, x, r0, r1], s) => { for (let i = 0, r = r0 + LADDER + 22; r + 16 < r1 - LADDER; r += 30, i++) { const y = first + m * NLOOP + r; if (y >= a && y < b && (i + m * 2 + s) % 5 !== 3) out.push({ id: m + ':' + s + ':' + i, x, y, k: i % 5 === 1 ? 2 : i % 3 }); } });
  return out;
}
/* every track at the plan's row y, or on the heath past its end: [[x, slope], ...] */
export const nightRow = (D, y) => y < D.L ? tracksAt(D.lines, y) : heathTracks(heathRound(D, y));
/* the heath past the plan's end, the same after every NLOOP rows: what lies at (x, row) there */
const PONDS = [[96, 180, 30, 44], [372, 620, 40, 30], [60, 940, 26, 30], [330, 60, 22, 34]]; /* [x, row, half width, half length] */
export function heath(D, K, x, y) {
  const r = ((y - D.y1 + NLOOP) % NLOOP + NLOOP) % NLOOP, a = Math.abs(x - GUNX); if (a < 30 || heathTracks(r).some(q => Math.abs(x - q[0]) < 8)) return K.RAIL; if (r > 300 && r < 311) return K.ROAD; if (r > 700 && r < 711 && x < GUNX) return K.ROAD; if (a > 52 && a < 118 && (r > 420 && r < 520 || r > 830 && r < 900)) return K.WORKS;
  for (const [px, pr, rx, rr] of PONDS) if (Hypot((x - px) / rx, (r - pr) / rr) < 1 + 0.35 * (vn(x / 17, r / 17, D.seed + 8) - 0.5)) return K.WATER;
  return a > 60 && vn(x / 61, 7 + Math.sin(r / NLOOP * Math.PI * 2) * 2.4 + 3, D.seed + 5) + 0.35 * vn(x / 19, r / 19, D.seed + 6) - 0.5 * ss(120, 60, a) > 0.72 ? K.WOOD : K.MEADOW;
}
/* the railway swings out from its straight line three times: [from row, to row, how far]; the trains keep to it (night-rules.js) */
export const SWINGS = [[212, 500, -46], [2420, 2800, 54], [3206, 3560, 46]];
export function swingAt(y) { for (const [a, b, m] of SWINGS) if (y > a && y < b) { const s = Math.sin((y - a) / (b - a) * Math.PI); return m * s * s; } return 0; }
function swing(P, K) {
  const { W, L } = P; if (!P.RM) return; const isRail = i => P.RM[i] > 0 || P.K[i] === K.RAIL;
  for (let y = 0; y < L; y++) { const d = Math.round(swingAt(y)); if (!d) continue; const at = y * W, row = []; for (let x = 0; x < W; x++) if (isRail(at + x)) row.push([x, P.K[at + x], P.B[at + x], P.RM[at + x], P.F ? P.F[at + x] : -1]); if (!row.length) continue;
    const fill = []; for (const [x] of row) { let a = x, b = x; while (a > 0 && isRail(at + a)) a--; while (b < W - 1 && isRail(at + b)) b++; const q = at + (d > 0 ? a : b); fill.push([x, P.K[q], P.B[q], P.F ? P.F[q] : -1]); }
    for (const [x, k, b, f] of fill) { const i = at + x; P.K[i] = k === K.BLDG ? K.MEADOW : k; P.B[i] = k === K.BLDG ? 0 : b; P.RM[i] = 0; if (P.F) P.F[i] = f; }
    for (const [x, k, b, r] of row) { const X = x + d; if (X < 0 || X >= W) continue; const i = at + X; P.RM[i] = r; if (P.K[i] !== K.ROAD && P.K[i] !== K.STREET) { P.K[i] = k === K.ROAD || k === K.STREET ? K.RAIL : k; P.B[i] = b; if (P.F) P.F[i] = -1; } } }
  const on = (x, y, m) => { const Y = Math.round(y); if (Y < 0 || Y >= L || !swingAt(Y)) return false; for (let k = -m; k <= m; k += 2) { const X = Math.round(x + k); if (X >= 0 && X < W && P.RM[Y * W + X] > 0) return true; } return false; };
  for (const o of P.items) if (o.t !== 'gone' && !/rail|signal|train/.test(o.t)) { for (let y = o.y0; y <= o.y0 + o.h; y += 4) if (on(o.x0 + o.w / 2, y, Math.ceil(o.w / 2) + 5)) { o.gone = true; o.t = 'gone'; break; } }
  for (const k of ['slots', 'trees', 'craters', 'fires', 'lights', 'nets', 'pits', 'barrels', 'searchPosts', 'pylons']) if (Array.isArray(P[k])) P[k] = P[k].filter(q => Array.isArray(q) || q.x === undefined || !on(q.x, q.y, 12));
}
/* two places on the way: the refinery that burns, beside the line where the light works stood; and the lowland behind it, where the dykes are broken: only the railway and the road stand out of the water, roofs, masts, the tops of trees */
function places(D, S, P, K, rnd, mx) {
  const { W, L } = P, seg = t => S.segs.find(g => g.t === t), wipe = f => { for (const o of P.items) if (o.t !== 'gone' && f(o.x0 + o.w / 2, o.y0 + o.h / 2, Math.max(o.w, o.h) / 2)) { o.gone = true; o.t = 'gone'; } for (const k of ['slots', 'trees', 'craters', 'fires', 'lights', 'nets', 'pits', 'barrels', 'searchPosts']) if (Array.isArray(P[k])) P[k] = P[k].filter(q => Array.isArray(q) || q.x === undefined || !f(q.x, q.y, 6)); };
  const rails = y => { const r = []; for (let x = 1; x + 6 < W; x++) if (P.RM && P.RM[y * W + x] === 2 && P.RM[y * W + x + 6] === 2) { r.push(x + 3); x += 6; } return r; };
  { const g = seg('industrial_light'), ya = g.start * 64 + 44, yb = (g.start + g.n) * 64 - 50; let lo = W, hi = 0; for (let y = ya; y < yb; y += 8) for (const x of [...rails(y), mx(y)]) { lo = Math.min(lo, x); hi = Math.max(hi, x); } const right = W - hi >= lo, x0 = right ? hi + 17 : 6, x1 = right ? W - 6 : lo - 17, cx = (x0 + x1) / 2, w = x1 - x0;
    if (w > 84) { wipe((x, y, r) => x + r > x0 && x - r < x1 && y + r > ya && y - r < yb); for (let y = ya; y < yb; y++) for (let x = Math.ceil(x0); x < x1; x++) { const i = y * W + x; P.K[i] = K.WORKS; P.B[i] = 0; if (P.F) P.F[i] = -1; }
      const T = [[0.24, 0.12, 19, 1], [0.74, 0.17, 15, 0], [0.50, 0.29, 17, 0], [0.80, 0.40, 18, 1], [0.22, 0.44, 15, 0], [0.26, 0.76, 18, 0], [0.76, 0.83, 19, 1], [0.48, 0.92, 14, 0]]; D.refinery = { x0, x1, y0: ya, y1: yb, cx, w, unit: { x: x0 + w * 0.60, y: ya + (yb - ya) * 0.61 }, flare: { x: x0 + w * 0.92, y: ya + (yb - ya) * 0.60 }, tanks: T.map(([u, v, r, lit], i) => ({ i, x: Math.round(x0 + u * w), y: Math.round(ya + v * (yb - ya)), r: Math.min(r, w * 0.15), lit: !!lit })) }; } }
  { const g = seg('rail_corridor'), ya = g.start * 64 + 6, yb = (g.start + g.n) * 64 - 30, wob = x => 26 * (vn(x / 47, 2, D.seed + 91) - 0.5), wet = (x, y) => { if (y < ya + wob(x) || y > yb + wob(x + 300) || Math.abs(x - mx(y)) < 12 + 5 * vn(y / 14, 5, D.seed + 92)) return false; for (const r of RL[clamp(Math.round((y - ya) / 4) + 12, 0, RL.length - 1)]) if (Math.abs(x - r) < 13 + 6 * vn(x < r ? 1 : 2, y / 17, D.seed + 93)) return false; return vn(x / 38, y / 30, D.seed + 94) < 0.80; }, RL = []; for (let y = ya - 48; y < yb + 60; y += 4) RL.push(rails(clamp(y, 0, L - 1)));
    wipe((x, y) => wet(x, y)); for (let y = ya - 20; y < yb + 20; y++) for (let x = 0; x < W; x++) if (wet(x, y)) { const i = y * W + x; P.K[i] = K.WATER; P.B[i] = -1; if (P.F) P.F[i] = -1; }
    D.flood = { y0: ya, y1: yb, roofs: [], poles: [], boats: [] }; const far = (x, y, d) => [...D.flood.roofs, ...D.flood.boats].every(o => Hypot(o.x - x, o.y - y) > d);
    for (let i = 0; i < 160; i++) { const x = 14 + (W - 28) * rnd(i, 41), y = lerp(ya + 24, yb - 24, rnd(i, 42)), ok = d => [[0, 0], [d, 0], [-d, 0], [0, d], [0, -d]].every(([a, b]) => wet(x + a, y + b)); if (D.flood.roofs.length < 17 && i < 110) { if (ok(13) && far(x, y, 25)) D.flood.roofs.push({ x, y, a: rnd(i, 43) < 0.5 ? 0 : 1, i, k: D.flood.roofs.length === 3 ? 'church' : 'roof' }); } else if (D.flood.boats.length < 5 && ok(12) && far(x, y, 30)) D.flood.boats.push({ x, y, a: rnd(i, 44) * 3, i }); }
    for (let i = 0; i < 150; i++) { const x = 8 + (W - 16) * rnd(i, 45), y = lerp(ya, yb, rnd(i, 46)); if (wet(x, y) && D.flood.roofs.every(o => Hypot(o.x - x, o.y - y) > 13)) D.flood.poles.push({ x, y, i, tree: rnd(i, 47) < 0.72 }); } }
}
export function shapeNight(S, P, K) {
  if (S.level !== 3 || !S.night3 || !P.railway) return null;
  swing(P, K);
  const { W, L } = P, seed = P.seed | 0, y0 = -SEA, y1 = L + BLEND + NLOOP, w = W / 2 + 1, n = (y1 - y0) / 2 + 1, N = w * n, seg = (t, k = 0) => S.segs.filter(q => q.t === t)[k], cl = v => clamp(v, 0, L - 1), mx = y => y < 0 ? P.mx[0] : P.mx[cl(Math.round(y))];
  const D = P.land3 = { place: true, coast: true, night: true, seed, y0, y1, L, fade: 1, deep: [-1e9, 1e9], depots: [], houses: [], palms: [], arches: [], posts: [], tanks: [], tracks: [], pits: [], trench: [], obst: [], wire: [], teeth: [], wrecks: [], poplars: [], hedges: [], fences: [], guns: [], pylons: (P.pylons || []).map(q => ({ ...q })), lamps: [], landing: null };
  const base = 74, sY = Float32Array.from({ length: W }, (_, x) => base - 40 + 7 * Math.sin(x / 41 + seed % 7) + 9 * (vn(x / 30, 3, seed + 1) - 0.5)), rnd = (i, k) => h2(i, k, seed + 77);

  /* 1. the river across the second farmland, between what is built: the row where the fewest walls are lost */
  { const g = seg('farmland', 1), a = g.start * 64 + 130, b = (g.start + g.n) * 64 - 130; let best = null; D.river = { y: 0, w: RIVER.w, ph: rnd(1, 1) * 6 }; for (let y = a; y <= b; y += 8) { D.river.y = y; let c = Math.abs(y - (a + b) / 2) * 0.004; for (const o of P.items) if (o.t !== 'gone') { const m = o.y0 + o.h / 2, d = Math.abs(riverRow(D, o.x0 + o.w / 2) - m) - o.h / 2; if (d < RIVER.w + 6) c += 1; } if (!best || c < best[1]) best = [y, c]; } D.river.y = best[0]; }
  D.riverRow = x => riverRow(D, x); D.swingAt = swingAt;
  const inRiver = (x, y, m = 0) => Math.abs(y - riverRow(D, x)) < RIVER.w + m + 5 * (vn(x / 33, 4, seed + 8) - 0.5), rail = (x, y) => P.RM && P.RM[cl(y) * W + x] > 0;
  for (let y = Math.floor(D.river.y - 60 - RIVER.w); y < D.river.y + 60 + RIVER.w; y++) for (let x = 0; x < W; x++) if (inRiver(x, y)) { const i = y * W + x, r = rail(x, y), road = Math.abs(x - mx(y)) < 6; P.K[i] = r ? K.RBRIDGE : road ? K.BRIDGE : K.RIVER; P.B[i] = road && !r ? 0 : -1; if (P.F) P.F[i] = -1; }
  const wetAt = q => { const x = q.x !== undefined ? q.x : q.x0 + (q.w || 0) / 2, y = q.y !== undefined ? q.y : q.y0 + (q.h || 0) / 2; return x !== undefined && y !== undefined && inRiver(x, y, (q.h || q.r * 2 || 8) / 2 + 5); };
  for (const o of P.items) if (wetAt(o)) { o.gone = true; o.t = 'gone'; } for (const k of ['slots', 'trees', 'craters', 'fires', 'lights', 'nets', 'pits', 'barrels', 'searchPosts']) if (Array.isArray(P[k])) P[k] = P[k].filter(q => Array.isArray(q) || !wetAt(q));
  D.pylons = D.pylons.filter(q => !inRiver(q.x, q.y, 6));
  { const x = Math.round(mx(D.river.y)), y = riverRow(D, x); D.bridge = { x, y0: y - RIVER.w - 6, y1: y + RIVER.w + 6 };
    const yc = Float32Array.from({ length: W }, (_, c) => riverRow(D, c)), rv = { id: 0, Y0: D.river.y, yc, hw: new Float32Array(W).fill(RIVER.w), ix: 0, iy: 0, rx: 0, ry: 0, island: false, flow: 1, yMin: D.river.y - 53 - RIVER.w, yMax: D.river.y + 53 + RIVER.w }; P.rivers = [rv]; P.river = rv; }
  places(D, S, P, K, rnd, mx);

  /* 2. what lies where, on the field's own net; where the rails run (the plan's tracks by their own courses, the main line last: the yard's pair, which goes on into the heath, lies on it; then the heath's) */
  D.lines = lineTracks([...P.railway.lines.slice(1), P.railway.lines[0]], L, swingAt); D.railAt = y => nightRow(D, y); D.stock = (a, b) => standing(D, P, a, b);
  const kind = new Uint8Array(N), rails = [];
  for (let j = 0; j < n; j++) { const y = y0 + j * 2; for (let i = 0; i < w; i++) { const x = Math.min(W - 1, i * 2); kind[j * w + i] = y < 0 ? K.SEA : y < L ? P.K[y * W + x] : heath(D, K, x, y); if (y < base + 6) { const d = y - sY[x]; if (d < 0) kind[j * w + i] = K.SEA; else if (d < 52 && y < base + 6) kind[j * w + i] = K.BEACH; } } }
  { const X = P.K; for (let y = 0; y < base; y++) for (let x = 0; x < W; x++) { const i = y * W + x, d = y - sY[x], t = X[i]; if (t === K.SEA || t === K.BEACH || t === K.MEADOW || t === K.SURF) X[i] = d < 0 ? K.SEA : K.BEACH; } }
  for (let y = 0; y < y1; y += 4) rails.push([y, nightRow(D, y).map(q => q[0])]);
  D.rails = rails; const near = new Uint8Array(N); for (const [y, row] of rails) for (const x of row) for (let a = 0; a < 2; a++) { const j = (y + a * 2 - y0) >> 1; if (j < n) near[j * w + Math.round(x / 2)] = 1; }
  const dRail = dist(near, w, n);

  /* 3. distances: to what is built or driven on, to water (negative in it), to a wood */
  const BUILT = new Set([K.ROAD, K.STREET, K.WALK, K.BLDG, K.PLAZA, K.FRONT, K.GARDEN, K.COURT, K.CHYARD, K.BRIDGE, K.QUAY, K.WORKS, K.APRON, K.LOT, K.PARK, K.RAIL, K.RBRIDGE]), used = new Uint8Array(N), wat = new Uint8Array(N), dry = new Uint8Array(N), sea = new Uint8Array(N), wood = new Uint8Array(N);
  for (let q = 0; q < N; q++) { const t = kind[q]; if (BUILT.has(t)) used[q] = 1; if (t === K.SEA) sea[q] = 1; if (t === K.SEA || t === K.RIVER || t === K.WATER || t === K.BRIDGE || t === K.RBRIDGE) wat[q] = 1; else dry[q] = 1; if (t === K.WOOD) wood[q] = 1; }
  { const f = seg('forest_deciduous'), a = f.start * 64 - 20, b = (f.start + f.n) * 64 + 20; for (const t of P.trees) if (!t.fruit && t.y > a && t.y < b) { const j = Math.round((t.y - y0) / 2), k = Math.round(t.x / 2); for (let c = -2; c <= 2; c++) for (let e = -2; e <= 2; e++) if (j + c >= 0 && j + c < n && k + e >= 0 && k + e < w) wood[(j + c) * w + k + e] = 1; } }
  const dU = dist(used, w, n), dOut = dist(wat, w, n), dIn = dist(dry, w, n), dSea = dist(sea, w, n), at = (M, x, y) => M[clamp(Math.round((y - y0) / 2), 0, n - 1) * w + clamp(Math.round(x / 2), 0, w - 1)];

  /* 4. the land: a low roll; dunes behind the beach; hills under the wood; the railway on its bank, the river in its bed */
  const H = new Float32Array(N), fo = seg('forest_deciduous'), f0 = fo.start * 64, f1 = (fo.start + fo.n) * 64, mud = new Float32Array(N), track = new Float32Array(N).fill(99);
  for (let j = 0; j < n; j++) { const y = y0 + j * 2, hill = ss(f0 - 60, f0 + 90, y) * (1 - ss(f1 - 90, f1 + 60, y)), dune = ss(base - 14, base + 14, y) * (1 - ss(base + 60, base + 150, y)); for (let k = 0; k < w; k++) { const q = j * w + k, x = Math.min(W - 1, k * 2);
      let z = FLOOR + Math.max(-0.4, (5.2 * vn(x / 88, y / 70, seed + 11) + 1.8 * vn(x / 27, y / 27, seed + 12) - 1.6) * ss(8, 54, dU[q]) * ss(8, 40, dOut[q])); z += hill * (9 * vn(x / 71, y / 71, seed + 15) + 3.4 * vn(x / 24, y / 24, seed + 16)) * ss(7, 46, dU[q]); z += dune * (7.5 * vn(x / 43, y / 21, seed + 17) + 2) * ss(5, 24, dU[q]);
      if (y < base + 8) z = Math.min(z, 0.75 + 1.5 * ss(0, 46, y - sY[x])); H[q] = Math.min(TOP - 6, z); } }
  { const M = H.slice(); for (let j = n - BLEND / 2; j < n; j++) { const v = ss(n - BLEND / 2, n - 1, j), o = j - NLOOP / 2; for (let k = 0; k < w; k++) H[j * w + k] = lerp(M[j * w + k], M[o * w + k], v); } } /* (the last rows pass into the first of the round) */
  for (let q = 0; q < N; q++) { const y = y0 + ((q / w) | 0) * 2, open = y > L ? 1 : ss(3, 9, Math.abs(dU[q] - dRail[q]) < 1 ? 9 : 0); if (dRail[q] < 16 && open > 0) H[q] += 1.35 * (1 - ss(5.5, 12, dRail[q])) * open * ss(0, 60, y - 40); if (dOut[q] <= 0) H[q] = 0.9; else if (dOut[q] < 12 && y > base) H[q] = Math.min(H[q], 1.0 + 1.6 * ss(0, 12, dOut[q])); }

  /* 5. what the gun has done here before: great holes, older and smaller ones of others between them */
  const ci = seg('city_small'), c0 = ci.start * 64, free = (x, y, r) => at(dU, x, y) > r * 1.5 + 5 && at(dOut, x, y) > r * 1.4 + 8 && at(dRail, x, y) > r + 14 && !P.slots.some(o => Hypot(o.x - x, o.y - y) < r * 1.6 + 12) && !D.pits.some(o => Hypot(o.x - x, o.y - y) < (o.r + r) * 1.4);
  for (let i = 0; i < 900 && D.pits.length < 120; i++) { const big = i < 260, y = big ? lerp(150, L - 460, rnd(i, 2)) : c0 + (rnd(i, 2) - 0.5) * 1500, x = 14 + (W - 28) * rnd(i, 3), r = big ? 9 + 6 * rnd(i, 4) : 2.6 + 3.4 * rnd(i, 4); if (big && D.pits.filter(o => o.r > 8).length > 26 || y < 130 || y > L - 300 || !free(x, y, r)) continue; D.pits.push({ x, y, r }); }
  for (let i = 0, k = 0; i < 400 && k < 26; i++) { const r = i < 60 ? 9 + 6 * rnd(i, 24) : 3 + 3 * rnd(i, 24), y = y1 - NLOOP + 40 + (NLOOP - 80) * rnd(i, 22), x = 14 + (W - 28) * rnd(i, 23); if (Math.abs(x - GUNX) < 44 + r || !free(x, y, r) || (i < 60 && k > 12)) continue; k++; D.pits.push({ x, y, r }); } /* (the range it was tried on) */
  for (const o of D.pits) for (let j = Math.floor((o.y - o.r * 2.4 - y0) / 2); j <= (o.y + o.r * 2.4 - y0) / 2; j++) for (let k = Math.max(0, Math.floor((o.x - o.r * 2.4) / 2)); k <= Math.min(w - 1, (o.x + o.r * 2.4) / 2); k++) { if (j < 0 || j >= n) continue; const q = j * w + k, t = Hypot(k * 2 - o.x, y0 + j * 2 - o.y) / o.r, dp = Math.min(5, o.r * 0.42); if (t > 2.4) continue; H[q] = Math.max(Math.min(H[q], 1.1), H[q] + (t < 1 ? -dp * (1 - t * t) + dp * 0.34 * t : dp * 0.34 * (1 - ss(1, 1.9, t)))); mud[q] = Math.max(mud[q], 1 - ss(1.0, 2.2, t + 0.6 * (vn(k / 4, j / 4, seed + 43) - 0.5))); }
  for (let q = 0; q < N; q++) { const x = (q % w) * 2, y = y0 + ((q / w) | 0) * 2; if (y > 40 && y < L) mud[q] = Math.max(mud[q], 0.7 * (1 - ss(7, 13, Math.abs(x - mx(y)) + 5 * (vn(x / 9, y / 9, seed + 42) - 0.5)))) * ss(1, 5, dOut[q]); }
  const kill = (x, y) => clamp(at(mud, x, y) * 1.4 + 0.75 * ss(c0 - 90, c0 + 60, y) * (1 - ss(c0 + ci.n * 64 - 40, c0 + ci.n * 64 + 150, y)) * h2(Math.round(x), Math.round(y), seed + 50), 0, 1); D.kill = kill;

  /* 6. nature: poplars along the road, hedges between the fields; on the heath birches and thickets where heath() has a wood */
  const stands = (x, y, m) => P.items.some(o => o.t !== 'gone' && x > o.x0 - m && x < o.x0 + o.w + m && y > o.y0 - m && y < o.y0 + o.h + m);
  for (const g of S.segs) if (g.t === 'farmland') for (let y = g.start * 64 + 30, i = 0; y < (g.start + g.n) * 64 - 20; y += 13, i++) for (const s of [-1, 1]) { const x = mx(y) + s * 11.5; if (h2(i, s, seed + 51) < 0.2 || at(dOut, x, y) < 12 || at(dRail, x, y) < 16 || stands(x, y, 6)) continue; D.poplars.push({ x, y }); }
  if (P.F) { const f = (x, y) => P.K[y * W + x] === K.FIELD ? P.F[y * W + x] : -1; for (let y = 160; y < L - 60; y += 9) for (let x = 5; x < W - 10; x += 9) { const a = f(x, y); if (a < 0) continue; const bx = f(x + 8, y), by = f(x, Math.min(L - 1, y + 8)), k = bx >= 0 && bx !== a ? [1, bx] : by >= 0 && by !== a ? [0, by] : null; const own = k ? h2(Math.min(a, k[1]), Math.max(a, k[1]), seed + 52) : 1; if (!k || own > 0.4 && own < 0.72 || h2(x, y, seed + 53) < 0.08 || Math.abs(x - mx(y)) < 15 || at(dRail, x, y) < 12 || [[-8, 0], [8, 0], [0, -8], [0, 8], [6, 6], [-6, -6]].some(([a, b]) => { const c = P.K[clamp(y + b, 0, L - 1) * W + clamp(x + a, 0, W - 1)]; return c === K.RIVER || c === K.WATER; }) || D.pits.some(o => Hypot(o.x - x, o.y - y) < o.r + 6)) continue; (own > 0.4 ? D.fences : D.hedges).push({ x: x + (k[0] ? 3 : 0), y: y + (k[0] ? 0 : 3), v: k[0], tree: h2(x, y, seed + 54) < 0.13 }); } }
  D.wild = []; for (let y = L; y < y1; y += 9) for (let x = 4; x < W; x += 9) { const X = x + 5 * rnd(x, y) - 2, Y = y + 5 * rnd(y, x) - 2; if (at(wood, X, Y) && at(dU, X, Y) > 5 && rnd(x + 9, y) < 0.8) D.wild.push({ x: X, y: Y, r: 2.9 + 2.2 * rnd(x, y + 3) }); }

  /* the beach's obstacles and wire */
  for (let i = 0; i < 44; i++) { const x = 8 + (W - 16) * (i + 0.2 + 0.6 * rnd(i, 1)) / 44, r = i % 3; if (Math.abs(x - mx(0)) < 12) continue; D.obst.push({ x, y: sY[Math.round(x)] + (r === 0 ? -18 : r === 1 ? -5 : 8) + 6 * rnd(i, 2), k: r === 0 ? 'stake' : r === 1 ? 'ramp' : 'hog', a: rnd(i, 3) * 3 }); }
  for (const [a, b] of [[6, mx(0) - 16], [mx(0) + 16, W - 6]]) { const run = []; for (let x = a; x <= b; x += 4) run.push([x, sY[Math.round(clamp(x, 0, W - 1))] + 30 + 3 * Math.sin(x / 19)]); D.wire.push(run); }
  D.shore = { base, mx: mx(0), beach: 52, sY, foot: new Float32Array(W).fill(52), y: base }; lamps(D, S, P, K, at, { dU, dOut, dRail });
  for (const k of ['fences', 'hedges']) D[k] = D[k].filter(o => dOut[clamp(Math.round((o.y - y0) / 2), 0, n - 1) * w + clamp(Math.round(o.x / 2), 0, w - 1)] > 4);
  D.fine = [y0, y0 + 1]; D.F = { w, h: n, y0, y1, H, dR: dOut, dIn, dU, dS: new Float32Array(N).fill(99), dSea, dRail, mud, wood, track, kind, cliff: new Float32Array(N) }; return D;
}

/* ================= the lamps. { x, y, r how far it reaches, c [r, g, b], a how bright, h how high its lamp hangs, k: what it is }; grid: it goes out with the power works (fire does not) */
const WARM = [1, 0.66, 0.30], COOL = [0.78, 0.9, 1], AMBER = [1, 0.5, 0.16], GREEN = [0.5, 1, 0.72];
function lamps(D, S, P, K, at, M) {
  const put = (x, y, r, c, a, h = 0, k = '', grid = true) => D.lamps.push({ x, y, r, c, a, h, k, grid }), rnd = (i, k) => h2(i, k, D.seed + 91), L = P.L, seg = (t, k = 0) => S.segs.filter(q => q.t === t)[k], inSeg = (t, y) => { const g = seg(t); return g && y >= g.start * 64 && y < (g.start + g.n) * 64; };
  /* the road through the works and the town: lamp posts on alternate sides */
  for (let y = 40, i = 0; y < L; y += 34, i++) { const on = inSeg('industrial_power', y) || inSeg('industrial_light', y) || inSeg('city_small', y) && rnd(i, 1) < 0.35; if (!on) continue; const s = i % 2 ? 1 : -1, x = P.mx[y] + s * 9; if (at(M.dRail, x, y) < 8) continue; put(x, y, 36, WARM, 0.85, 10, 'post'); }
  /* the works: each hall lights its yard, the boiler house glows */
  for (const o of P.items) { if (o.t === 'gone' || o.dmg > 1 || !o.label) continue; const x = o.x0 + o.w / 2, y = o.y0 + o.h / 2, i = o.seed | 0, ind = inSeg('industrial_power', y) || inSeg('industrial_light', y); if (/Turbine/.test(o.label)) { put(o.x0 - 3, y, 46, COOL, 0.9); put(o.x0 + o.w + 3, y, 46, COOL, 0.9); } else if (/Boiler/.test(o.label)) { put(x, o.y0 - 4, 52, AMBER, 1.5); put(o.x0 - 3, y, 40, AMBER, 1.1); } else if (ind && /Factory|Works|Warehouse|Office/.test(o.label)) put(x, o.y0 - 3, 20 + Math.min(18, o.w * 0.5), rnd(i, 2) < 0.3 ? COOL : WARM, 0.75); else if (/Cooling/.test(o.label)) put(x, o.y0 - 2, 34, COOL, 0.45); else if (/Signal|Coaling|Radar/.test(o.label)) put(x, o.y0 - 2, 24, GREEN, 0.6); }
  /* the yard's tall lamps and the station's: pools over the tracks */
  { const g = seg('station_marshalling'); for (let y = g.start * 64 + 30, i = 0; y < L - 10; y += 62, i++) for (const s of [-1, 1]) { let x = GUNX + s * (i % 2 ? 64 : 84); for (let k = 0; k < 10 && at(M.dRail, x, y) < 8; k++) x += s * 4; put(x, y, 60, COOL, 0.95, 19, 'mast'); } }
  /* farms and houses with someone still up */
  for (const o of P.items) if (/^(house|terrace|farm)$/.test(o.t) && !(o.dmg > 0) && rnd(o.seed | 0, 5) < 0.34) put(o.x0 + o.w / 2, o.y0 - 2, 15, WARM, 0.55);
  /* the airfield: a string of blue and amber along the runway's edge */
  if (P.airbase) for (let y = P.airbase.ya + 20, i = 0; y < P.airbase.yb - 10; y += 30, i++) for (const x of [P.airbase.x0 + 30, P.airbase.x1 - 14]) if (at(M.dOut, x, y) > 8) put(x, y, 13, i % 4 ? [0.35, 0.6, 1] : AMBER, 0.8, 1.4, 'low');
  /* the line to the gun, past the plan: a lamp on a post every 128 rows */
  for (let y = L + 40; y < D.y1 + 60; y += 128) for (const s of [-1, 1]) put(GUNX + s * 38, y, 44, AMBER, 0.75, 9, 'post');
  /* the burning refinery lights the country round it; lanterns on the boats over the drowned village */
  if (D.refinery) { for (const t of D.refinery.tanks) if (t.lit) put(t.x, t.y, 118, [1, 0.42, 0.1], 1.9, 0, 'fire', false); put(D.refinery.flare.x, D.refinery.flare.y, 80, [1, 0.42, 0.1], 1.2, 0, 'fire', false); for (let i = 0; i < 6; i++) put(D.refinery.x0 + 6, lerp(D.refinery.y0, D.refinery.y1, (i + 0.5) / 6), 30, AMBER, 0.8, 9, 'post'); }
  if (D.flood) for (const b of D.flood.boats) put(b.x, b.y, 30, WARM, 1, 5, 'low', false);
  /* and what burns */
  for (const f of P.fires || []) put(f.x, f.y, 34 + f.w, [1, 0.42, 0.1], 1.3, 0, 'fire', false);
}

/* ================= what is drawn, worked out when the level starts: colours (linear light, by day: the moon does the rest), normals, how shut in a cell is, the light that falls on it */
const CROPS = [[0.40, 0.32, 0.16, 0.55], [0.335, 0.28, 0.16, 0.8], [0.22, 0.235, 0.12, 0.35], [0.125, 0.18, 0.08, 0], [0.15, 0.19, 0.09, 0], [0.085, 0.135, 0.06, 0.7], [0.15, 0.12, 0.09, 0.9], [0.35, 0.30, 0.17, 0.4]];
/* the heath: pale grass, dark heather in bloom, bare sand here and there */
function heather(x, y, n1, seed) { const a = vn(x / 37, y / 37, seed + 63) + 0.4 * vn(x / 11, y / 11, seed + 64), b = ss(0.62, 0.9, a), g = [0.15 + 0.06 * n1, 0.165 + 0.03 * n1, 0.085 + 0.03 * n1], s = ss(0.34, 0.2, a); return [0.150, 0.112, 0.118].map((v, i) => lerp(lerp(g[i], v, b), [0.30, 0.26, 0.19][i], s * 0.8)); }
export function nightField(P, K) {
  const D = P.land3, F = D.F, { W, L } = P, { w, h, H, kind } = F, N = w * h, seed = P.seed | 0, road = new Float32Array(N), rail = F.dRail, paint = new Float32Array(N), nx = new Float32Array(N), nz = new Float32Array(N), ao = new Float32Array(N), sand = new Float32Array(N), paved = new Float32Array(N), tone = new Float32Array(N * 4), glow = new Float32Array(N * 4), crop = new Uint8Array(N), lie = new Uint8Array(N), rim = new Uint8Array(N);
  const C = { [K.ROAD]: [0.20, 0.19, 0.17], [K.TRACK]: [0.23, 0.19, 0.14], [K.STREET]: [0.17, 0.17, 0.17], [K.PLAZA]: [0.24, 0.235, 0.22], [K.WALK]: [0.26, 0.255, 0.24], [K.FRONT]: [0.21, 0.2, 0.18], [K.COURT]: [0.2, 0.18, 0.15], [K.GARDEN]: [0.11, 0.14, 0.07], [K.CHYARD]: [0.11, 0.15, 0.07], [K.PARK]: [0.12, 0.165, 0.075], [K.WORKS]: [0.185, 0.18, 0.17], [K.APRON]: [0.27, 0.275, 0.28], [K.QUAY]: [0.25, 0.25, 0.24], [K.BLDG]: [0.17, 0.16, 0.15], [K.RUBBLE]: [0.22, 0.2, 0.18], [K.LOT]: [0.21, 0.19, 0.165], [K.BANK]: [0.13, 0.155, 0.08], [K.ORCHARD]: [0.12, 0.165, 0.075], [K.RAIL]: [0.17, 0.16, 0.15], [K.WOOD]: [0.055, 0.075, 0.042] }, PAVE = new Set([K.STREET, K.PLAZA, K.WALK, K.APRON, K.WORKS, K.FRONT, K.LOT, K.QUAY]);
  for (let j = 0; j < h; j++) { const y = D.y0 + j * 2, yy = clamp(y, 0, L - 1); for (let i = 0; i < w; i++) { const q = j * w + i, x = Math.min(W - 1, i * 2), k = kind[q], f = y >= 0 && y < L && P.F ? P.F[y * W + x] : -1, n1 = vn(x / 52, y / 52, seed + 61), o = q * 4; road[q] = y > 34 && y < L - 40 ? i * 2 - P.mx[yy] : 99; let c, r = 0;
      if (k === K.FIELD && f >= 0) { const p = P.parcels[f] || {}, v = CROPS[Math.floor(h2(f, 7, seed) * 7.99)], s = 0.9 + 0.2 * h2(f, 8, seed); c = [lerp(v[0], 0.19, 0.1) * s, lerp(v[1], 0.2, 0.1) * s, lerp(v[2], 0.11, 0.1) * s]; crop[q] = 1 + Math.floor(h2(f, 7, seed) * 7.99); lie[q] = (p.x1 - p.x0) > (p.y1 - p.y0) ? 0 : 1; if (i && j && [i * 2 - 2, i * 2].some(X => [y - 2, y].some(Y => P.F[Math.max(0, Y) * W + Math.min(W - 1, X)] !== f))) rim[q] = 1; r = v[3] ? ((p.x1 - p.x0) > (p.y1 - p.y0) ? 0.25 : 0.75) : 0; } else c = C[k] || (y > L ? heather(x, y, n1, seed) : [0.13 + 0.06 * n1, 0.165 + 0.035 * n1, 0.078 + 0.02 * n1]);
      if (F.wood[q]) c = C[K.WOOD]; if (k === K.BEACH || k === K.SURF || k === K.SEA) sand[q] = 1; if (PAVE.has(k)) paved[q] = 1; tone[o] = c[0]; tone[o + 1] = c[1]; tone[o + 2] = c[2]; tone[o + 3] = r; } }
  { const T = tone.slice(); for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) for (let k = 0; k < 3; k++) { const o = (j * w + i) * 4 + k; tone[o] = T[o] * 0.6 + 0.1 * (T[o - 4] + T[o + 4] + T[o - w * 4] + T[o + w * 4]); } }
  const I = new Float64Array((w + 1) * (h + 1)); for (let j = 0; j < h; j++) { let s = 0; for (let i = 0; i < w; i++) { s += H[j * w + i]; I[(j + 1) * (w + 1) + i + 1] = I[j * (w + 1) + i + 1] + s; } } const mean = (i, j, r) => { const a = Math.max(0, i - r), b = Math.min(w, i + r + 1), c = Math.max(0, j - r), d = Math.min(h, j + r + 1); return (I[d * (w + 1) + b] - I[c * (w + 1) + b] - I[d * (w + 1) + a] + I[c * (w + 1) + a]) / ((b - a) * (d - c)); };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = j * w + i; nx[q] = (H[j * w + Math.min(w - 1, i + 1)] - H[j * w + Math.max(0, i - 1)]) / 4; nz[q] = (H[Math.max(0, j - 1) * w + i] - H[Math.min(h - 1, j + 1) * w + i]) / 4; ao[q] = (H[q] - mean(i, j, 2)) * 0.6 + (H[q] - mean(i, j, 7)) * 0.4; }
  /* the light of every lamp on the ground round it: r, g, b of the grid's, and fire by itself */
  for (const l of D.lamps) for (let j = Math.max(0, Math.floor((l.y - l.r - D.y0) / 2)); j <= Math.min(h - 1, (l.y + l.r - D.y0) / 2); j++) for (let i = Math.max(0, Math.floor((l.x - l.r) / 2)); i <= Math.min(w - 1, (l.x + l.r) / 2); i++) { const d = Hypot(i * 2 - l.x, D.y0 + j * 2 - l.y) / l.r; if (d >= 1) continue; const v = l.a * ((1 - d * d) ** 2 * 0.55 + 0.6 * Math.exp(-d * d * 22)), o = (j * w + i) * 4; if (l.grid) for (let k = 0; k < 3; k++) glow[o + k] += v * l.c[k]; else glow[o + 3] += v; }
  /* the heath's last rows pass into the first of its round, here too */
  { const m = BLEND / 2, o = NLOOP / 2; for (let j = h - m; j < h; j++) { const v = ss(h - m, h - 1, j); for (let i = 0; i < w; i++) { const q = j * w + i, r = (j - o) * w + i; for (let k = 0; k < 4; k++) { tone[q * 4 + k] = lerp(tone[q * 4 + k], tone[r * 4 + k], v); glow[q * 4 + k] = lerp(glow[q * 4 + k], glow[r * 4 + k], v); } nx[q] = lerp(nx[q], nx[r], v); nz[q] = lerp(nz[q], nz[r], v); ao[q] = lerp(ao[q], ao[r], v); F.mud[q] = lerp(F.mud[q], F.mud[r], v); } } }
  return Object.assign(F, { paint, road, rail, nx, nz, ao, tone, sand, paved, glow, crop, lie, track: new Float32Array(N).fill(99), edge: dist(rim, w, h) });
}
