/* Feuervogel 3D: landforms, the generator's 3D layer (a proof on one stretch: level 2's pass). Pure: no Three.js, no DOM, no Math.random.
     reshape(S, P, K)   changes the plan the game has just built (tools/citygen.js), before the game reads it: side valleys cut into the rock, buttes on the open
                        sand, a gorge that widens away from its bridges, gun pits in the side valleys. What stays: the road, the railway, the bridges, the fort
                        and every gun the plan had. Only the 3D page does this (bridge.js: B.reshape); the 2D game never sees it.
     fieldOf(P, K)      the stretch as one smooth number per 2 x 2 px cell, f: 0 on the open ground, 1, 2, 3 .. at the foot of each higher step of rock, -1, -2 ..
                        down into the gorge. heightOf(f) makes steps of it. canyon.js draws the steps' edges per pixel from the same f, so they are sharp on a coarse mesh.
   Rules kept here (tests/landform.test.mjs): no ground higher than TOP (the ship flies at 36); nothing changed within CLEAR px of a road, or RAILROOM of the railway;
   the view leans, so rock south of a gun hides LEAN px of the ground behind it for each px of its height (at the top of the picture): no gun of a side valley may stand in that (seen).
   Plan rows count up the map: y grows away from the start. */
export const STRETCH = { 2: { seg: 'pass', before: 192, after: 128, fade: 56 } }; /* (level: the segment, how many rows of the land before and after it, the rows over which the older look fades) */
export const UP = [2.2, 9.5, 16, 21.5, 26, 28.5], DOWN = [2.2, -9, -20, -30, -39, -54, -70], RISER = 0.42, DROP = 0.66; /* the steps' heights up and down; the share of a step that is its rock face */
/* the journey (?land=journey): the same stretch and what lies before it, five kinds of land one after the other, made of the level's own segments: salt terraces with pools, the airfield on a
   mountain top with the land fallen away beside it and tanks waiting on a summit, the red canyon, the gorge, the black basalt */
export const JOURNEY = { 2: { seg: 'pass', before: 960, after: 128, fade: 56 } };
export const TOP = 30, CLEAR = 24, RAILROOM = 24, LEAN = 0.8, RIVER = -34;
const STEP_W = 17, DROP_W = 4.4; /* px from one step to the next, on the mesas and in the gorge */

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function h2(x, y, s = 0) { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 982451653)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export function vn(x, y, s = 0) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(h2(i, j, s), h2(i + 1, j, s), a), lerp(h2(i, j + 1, s), h2(i + 1, j + 1, s), a), b); }

export function heightOf(f) {
  const A = f < 0 ? DOWN : UP, R = f < 0 ? DROP : RISER, g = Math.min(Math.abs(f), A.length - 1.001), i = g | 0; return lerp(A[i], A[i + 1], Math.min(1, (g - i) / R));
}

/* ================= the plan, reshaped */
export function reshape(S, P, K, journey = false) {
  const T = (journey ? JOURNEY : STRETCH)[S.level], g = T && S.segs.find(q => q.t === T.seg); if (!g || !P.wallL) return null;
  const { W, L } = P, a = g.start * 64, b = (g.start + g.n) * 64, seed = P.seed | 0, rnd = (i, j = 0) => h2(i, j, seed), at = (x, y) => P.K[y * W + x], mx = y => P.mx[clamp(Math.round(y), 0, L - 1)];
  const rail = y => { const r = Math.round(y) * W; for (let x = 0; x < W; x++) if (P.K[r + x] === K.RAIL || P.K[r + x] === K.RBRIDGE) { let e = x; while (e < W && (P.K[r + e] === K.RAIL || P.K[r + e] === K.RBRIDGE)) e++; return (x + e - 1) / 2; } return -999; };
  const land = P.land3 = { y0: Math.max(0, a - T.before), y1: Math.min(L, b + T.after), fade: T.fade, a, b, buttes: [], valleys: [], oases: [], arches: [], rail: null };
  const rv = (P.ravines || []).find(r => r.y0 >= a && r.y1 <= b) || null; land.ravine = rv && { y0: rv.y0, y1: rv.y1 };
  const near = (x, y, r) => ['slots', 'pits', 'nets', 'sangars', 'obstacles', 'posts', 'wells', 'caravans', 'derricks', 'craters'].some(k => (P[k] || []).some(q => Math.hypot(q.x - x, q.y - y) < r + (q.r || q.rx || 6) + 5)) || P.items.some(q => x > q.x0 - r - 6 && x < q.x0 + q.w + r + 6 && y > q.y0 - r - 6 && y < q.y0 + q.h + r + 6);
  const clearTrees = (x, y, r) => { for (const k of ['trees', 'tufts']) if (P[k]) P[k] = P[k].filter(q => Math.hypot(q.x - x, q.y - y) > r); };

  /* 1. side valleys: from the gorge out through the rock, winding, into a bowl. A gun in the bowl, or palms round a pool: a reason to fly over there */
  const valley = (side, y0, what) => {
    const edge = side < 0 ? P.wallL[y0] : P.wallR[y0], end = side < 0 ? 58 : W - 58, n = Math.ceil(Math.abs(end - edge) / 2) + 6, path = [];
    for (let i = -4; i <= n; i++) { const t = clamp(i / n, 0, 1), x = lerp(edge, end, i / n), y = y0 + Math.sin(t * 4.2 + rnd(1, y0) * 2) * 13 * ss(0, 0.3, t) + t * 14; path.push([x, y, lerp(15, 11, ss(0, 0.45, t)) + 19 * ss(0.62, 0.95, t)]); }
    for (const [cx, cy, r] of path) for (let y = Math.floor(cy - r - 5); y <= cy + r + 5; y++) for (let x = Math.floor(cx - r - 5); x <= cx + r + 5; x++) { if (x < 0 || x >= W || y < 1 || y >= L - 1 || at(x, y) !== K.CLIFF) continue; if (Math.hypot(x - cx, y - cy) < r + (vn(x / 9, y / 9, seed) - 0.5) * 8) { P.K[y * W + x] = K.DESERT; P.B[y * W + x] = -1; } }
    const [ex, ey] = path[path.length - 1], v = { side, y: y0, x: Math.round(ex), yb: Math.round(ey), what }; land.valleys.push(v);
    const gun = (x, y, r) => { x = Math.round(x); y = Math.round(y); for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) if (Math.hypot(xx + 0.5, yy + 0.5) < r - 1 && at(x + xx, y + yy) === K.DESERT) P.K[(y + yy) * W + x + xx] = K.TRENCH; P.pits.push({ x, y, r }); P.slots.push({ kind: 'flak', on: 'pit', x, y, r: r - 1, id: P.slots.length, land: true }); };
    if (what === 'guns') { gun(ex - side * 2, ey + 4, 6); gun(lerp(edge, end, 0.4), path[Math.round(n * 0.4) + 4][1], 5); } /* (north of the bowl's middle: seen) */
    if (what === 'oasis') { land.oases.push({ x: ex, y: ey, r: 23, pool: 10 });
      for (let k = 0; k < 15; k++) { const an = k * 2.4 + rnd(5, k), r = 12.5 + 9 * rnd(6, k), x = Math.round(ex + Math.cos(an) * r), y = Math.round(ey + Math.sin(an) * r); if (x > 1 && x < W - 2 && at(x, y) === K.DESERT) P.trees.push({ x, y, r: 3, v: 1, palm: true }); } }
    return v;
  };
  if (rv) {
    valley(-1, Math.round(lerp(a, rv.y0, 0.52)), 'oasis'); valley(1, Math.round(lerp(a, rv.y0, 0.36)), 'guns'); valley(-1, Math.round(lerp(rv.y1, b, 0.42)), 'guns');
    { const v = land.valleys[0], x = Math.round(P.wallL[v.y] - 34); land.arches.push({ x, y: v.y + 4, half: 24, top: 28 }); } /* a natural arch over the mouth of the first */
    /* 2. the gorge widens in the rock on both sides of the pass (its bridges keep their spans) */
    const y0 = [], y1 = [], bot = rv.bot, top = rv.top; for (let x = 0; x < W; x++) { y0.push(bot(x)); y1.push(top(x)); }
    for (let x = 0; x < W; x++) { const lo = P.wallL[rv.y0], hi = P.wallR[rv.y0], d = x < lo ? lo - x : x > hi ? x - hi : 0; if (d < 6) continue; const grow = ss(6, 70, d) * (10 + 26 * vn(x / 46, 3.5, seed)), sh = ss(20, 120, d) * (vn(x / 70, 9.5, seed) - 0.5) * 30;
      for (let y = Math.round(rv.y0 - grow + Math.min(0, sh)); y <= rv.y1 + grow + Math.max(0, sh); y++) if (y > 0 && y < L && at(x, y) === K.CLIFF) { P.K[y * W + x] = K.RAVINE; y0[x] = Math.min(y0[x], y); y1[x] = Math.max(y1[x], y); } }
    const col = x => clamp(Math.round(x), 0, W - 1); rv.bot = x => y0[col(x)]; rv.top = x => y1[col(x)]; rv.y0 = Math.min(...y0); rv.y1 = Math.max(...y1); /* (the game's painter asks the ravine for its edges) */
  }
  if (journey) scenes(S, P, K, land, { rail, mx, at, seed });
  /* the rock keeps back from the road: a tank is 16 px wide, and in the leaning view a wall south or beside it would hide part of it */
  for (let y = land.y0; y < land.y1; y++) for (let x = Math.max(0, Math.floor(mx(y) - CLEAR)); x <= Math.min(W - 1, mx(y) + CLEAR); x++) if (at(x, y) === K.CLIFF && Math.abs(x - mx(y)) < CLEAR - 3 + 3 * vn(y / 9, x < mx(y) ? 1 : 2, seed)) { P.K[y * W + x] = K.DESERT; P.B[y * W + x] = -1; }
  /* 3. buttes: towers of rock left standing on the open sand before and after the pass */
  for (const [lo, hi, want] of [[journey ? a - 60 : land.y0 + 60, a - 16, journey ? 0 : 7], [b + 14, land.y1 - 50, 4]]) for (let t = 0, n = 0; t < 260 && n < want; t++) {
    const r = 10 + 19 * rnd(20 + t, lo) ** 1.6, x = Math.round(lerp(14, W - 14, rnd(21, t + lo))), y = Math.round(lerp(lo, hi, rnd(22, t + lo))); if (hi - lo < 10 || Math.abs(x - mx(y)) < r + CLEAR || Math.abs(x - rail(y)) < r + RAILROOM + 4 || near(x, y, r) || land.buttes.some(q => Math.hypot(q.x - x, q.y - y) < q.r + r + 16)) continue;
    let ok = true; const R = Math.ceil(r + 5); for (let yy = -R; yy <= R; yy += 4) if (Math.abs(x - mx(y + yy)) < r + CLEAR || Math.abs(x - rail(clamp(y + yy, 0, L - 1))) < r + RAILROOM) ok = false; /* (both curve) */ for (let yy = -R; ok && yy <= R; yy += 2) for (let xx = -R; xx <= R; xx += 2) { const X = x + xx, Y = y + yy; if (X < 0 || X >= W || Hypot(xx, yy) > R) continue; if (Y < 0 || Y >= L || at(X, Y) !== K.DESERT || (P.B[Y * W + X] !== -1)) { ok = false; break; } } if (!ok) continue;
    for (let yy = -R; yy <= R; yy++) for (let xx = -R; xx <= R; xx++) { const X = x + xx, Y = y + yy; if (X >= 0 && X < W && Hypot(xx, yy) < r) P.K[Y * W + X] = K.CLIFF; } clearTrees(x, y, r + 6); land.buttes.push({ x, y, r }); n++;
  }
  P.trees = P.trees.filter(q => q.y < land.y0 || q.y > land.y1 || at(Math.round(clamp(q.x, 0, W - 1)), Math.round(clamp(q.y, 0, L - 1))) !== K.CLIFF);
  return land;
}
const Hypot = Math.hypot;

/* the journey's first two scenes, beside the road, the railway and everything the plan has built: land.kind per 2 x 2 px cell (1 fallen away, 2 a terrace, 3 a summit); the cells become CLIFF, where nothing drives.
   land.scenes: the rows where the salt, the mountain, the red canyon (to the gorge's middle) and the basalt end. land.tanks: who waits on the summits */
function scenes(S, P, K, land, { rail, mx, at, seed }) {
  const { W } = P, i = S.segs.findIndex(q => q.start * 64 === land.a), base = S.segs[i - 1], y0 = land.y0, y1 = land.a + 10, s1 = base.start * 64 + 20, w = W / 2 + 1, h = Math.ceil((land.y1 - y0) / 2) + 1, used = new Uint8Array(w * h);
  land.scenes = [s1, land.a, land.ravine ? (land.ravine.y0 + land.ravine.y1) / 2 : land.a + 300, land.b + 40]; land.tanks = []; land.summits = []; const kind = land.kind = new Uint8Array(w * h), row = j => Math.min(P.L - 1, y0 + j * 2);
  for (let j = 0; j < h; j++) for (let k = 0; k < w; k++) { const x = Math.min(W - 1, k * 2), y = row(j), t = at(x, y); if (t !== K.DESERT || P.B[y * W + x] !== -1 || Math.abs(x - mx(y)) < 10 || Math.abs(x - rail(y)) < 12) used[j * w + k] = 1; }
  const block = (x0, Y0, x1, Y1) => { for (let j = Math.max(0, (Y0 - y0) >> 1); j <= Math.min(h - 1, (Y1 - y0) / 2); j++) for (let k = Math.max(0, x0 >> 1); k <= Math.min(w - 1, x1 / 2); k++) used[j * w + k] = 1; };
  for (const k of ['slots', 'pits', 'nets', 'sangars', 'obstacles', 'posts', 'wells', 'caravans', 'derricks', 'craters']) for (const q of P[k] || []) { const r = (q.r || q.rx || 6) + 7; block(q.x - r, q.y - r, q.x + r, q.y + r); } for (const q of P.items) block(q.x0 - 8, q.y0 - 8, q.x0 + q.w + 8, q.y0 + q.h + 8);
  const d = dist(used, w, h), set = (j, k, v) => { kind[j * w + k] = v; const y = row(j); for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) { const X = Math.min(W - 1, k * 2 + c), Y = Math.min(P.L - 1, y + b), o = Y * W + X; if (P.K[o] === K.DESERT) P.K[o] = K.CLIFF; } };
  /* the summits: the roomiest places of the mountain, one on each side of the road, one early and one late. A tank company on each, in a wedge, and a gun */
  const lo = s1 + 90, hi = land.a - 70; for (const [side, from, to] of [[1, (lo + hi) / 2, hi], [-1, lo, (lo + hi) / 2 + 40]]) {
    let best = null; for (let y = Math.ceil(from); y < to; y += 6) for (let x = 40; x < W - 40; x += 6) { if ((x - W / 2) * side < 20) continue; const q = Math.min(d[Math.round((y - y0) / 2) * w + (x >> 1)], x + 6, W - x + 6), v = Math.min(q, 52) - Math.abs(x - W / 2) * 0.35; if (!best || v > best.v) best = { x, y, r: Math.min(q, 52) - 9, v }; }
    if (!best || best.r < 24) continue; land.summits.push(best); const n = best.r > 30 ? 3 : 2, R = best.r - 22;
    for (let k = 0; k < n; k++) { const u = n < 2 ? 0 : k / (n - 1) * 2 - 1; land.tanks.push({ x: Math.round(best.x + u * R * 0.95), y: Math.round(best.y - R * 0.5 + Math.abs(u) * R * 0.75), t: k === (n >> 1) ? 'htank' : 'tank' }); } /* (the wedge's point towards the player) */
    if (best.r > 34) land.tanks.push({ x: best.x, y: Math.round(best.y + R * 0.8), t: 'flak' });
  }
  for (let j = 0; j < h; j++) for (let k = 0; k < w; k++) {
    const y = y0 + j * 2, x = k * 2, n1 = vn(x / 44, y / 44, seed + 31), n2 = vn(x / 15, y / 15, seed + 32); if (y > y1 || used[j * w + k]) continue;
    const top = land.summits.find(q => Hypot(x - q.x, y - q.y) < q.r + (n2 - 0.5) * 7);
    if (top) { set(j, k, 3); continue; }
    if (y > s1) { const edge = 40 * (1 - ss(0, 70, y - s1)) + 90 * ss(-90, 0, y - land.a); if (d[j * w + k] > 15 + 20 * n1 + 6 * n2 + edge) set(j, k, 1); }
    else { const edge = 60 * (1 - ss(20, 90, y - y0)) + 60 * ss(-46, 0, y - s1); if (d[j * w + k] > 17 + 24 * n1 + 5 * n2 + edge) set(j, k, 2); }
  }
}
/* (after the scenes: which kind of land a cell of the field is) */
const kindOf = (D, q) => D.kind ? D.kind[q] : 0;

/* ================= the field */
/* distances (px) from every cell to the nearest cell of the mask, by two sweeps */
function dist(mask, w, h) {
  const d = new Float32Array(w * h), A = 2, B = 2.828; for (let i = 0; i < d.length; i++) d[i] = mask[i] ? 0 : 1e6;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (x) d[i] = Math.min(d[i], d[i - 1] + A); if (y) { d[i] = Math.min(d[i], d[i - w] + A); if (x) d[i] = Math.min(d[i], d[i - w - 1] + B); if (x < w - 1) d[i] = Math.min(d[i], d[i - w + 1] + B); } }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (x < w - 1) d[i] = Math.min(d[i], d[i + 1] + A); if (y < h - 1) { d[i] = Math.min(d[i], d[i + w] + A); if (x) d[i] = Math.min(d[i], d[i + w - 1] + B); if (x < w - 1) d[i] = Math.min(d[i], d[i + w + 1] + B); } }
  return d;
}
function blur(a, w, h, r) {
  const t = new Float32Array(a.length), n = 2 * r + 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let k = -r; k <= r; k++) s += a[y * w + clamp(x + k, 0, w - 1)]; t[y * w + x] = s / n; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let k = -r; k <= r; k++) s += t[clamp(y + k, 0, h - 1) * w + x]; a[y * w + x] = s / n; }
  return a;
}
/* rows j count up the map from land.y0 (as the plan's), 2 px each; columns i, 2 px each.
   f: the steps; paint: 0 .. 1, how much of the game's own painted ground shows (pits, wire, the fort, the ends of the stretch); road, rail: px from their middle line; foot: px to the nearest rock; green: 1 a meadow, 2 a pool */
export function fieldOf(P, K) {
  const D = P.land3, { W } = P, seed = P.seed | 0, w = W / 2 + 1, h = Math.ceil((D.y1 - D.y0) / 2) + 1, n = w * h, Kk = (i, j) => P.K[Math.min(P.L - 1, D.y0 + j * 2) * W + Math.min(W - 1, i * 2)];
  const rock = new Uint8Array(n), notRock = new Uint8Array(n), gorge = new Uint8Array(n), notGorge = new Uint8Array(n), paint = new Float32Array(n), road = new Float32Array(n), rail = new Float32Array(n), green = new Float32Array(n), f = new Float32Array(n);
  const PLAIN = new Set([K.DESERT, K.CLIFF, K.RAVINE, K.ROAD, K.RAIL, K.BRIDGE, K.RBRIDGE]), G = new Set([K.RAVINE, K.BRIDGE, K.RBRIDGE]);
  /* the railway's middle line: per row, then the middle one of 17 rows (where the track crosses it, a row shows only half of its bed) */
  const seen = Array.from({ length: h }, (_, j) => { const row = Math.min(P.L - 1, D.y0 + j * 2) * W; let a = -1, b = -1; for (let x = 0; x < W; x++) if (P.K[row + x] === K.RAIL || P.K[row + x] === K.RBRIDGE) { if (a < 0) a = x; b = x; } return a < 0 || b - a < 6 || b - a > 22 ? null : (a + b) / 2; });
  const line = seen.map((_, j) => { const l = seen.slice(Math.max(0, j - 8), j + 9).filter(v => v !== null).sort((a, b) => a - b); return l.length ? l[l.length >> 1] : -999; });
  for (let j = 0; j < h; j++) {
    const y = Math.min(P.L - 1, D.y0 + j * 2); const rc = line[j];
    for (let i = 0; i < w; i++) { const q = j * w + i, k = Kk(i, j); gorge[q] = G.has(k) ? 1 : 0; notGorge[q] = 1 - gorge[q]; rock[q] = k === K.CLIFF ? 1 : 0; notRock[q] = rock[q] || gorge[q] ? 0 : 1; paint[q] = PLAIN.has(k) ? 0 : 1; road[q] = i * 2 - P.mx[y]; rail[q] = i * 2 - rc; }
  }
  const around = (x, y, r, fn) => { for (let j = Math.max(0, Math.floor((y - r - D.y0) / 2)); j <= Math.min(h - 1, (y + r - D.y0) / 2); j++) for (let i = Math.max(0, Math.floor((x - r) / 2)); i <= Math.min(w - 1, (x + r) / 2); i++) fn(i, j); };
  /* what the game painted on the sand and still has to be seen */
  const pad = (x, y, r) => { const c = x / 2, d = (y - D.y0) / 2, R = r / 2; for (let j = Math.max(0, Math.floor(d - R)); j <= Math.min(h - 1, d + R); j++) for (let i = Math.max(0, Math.floor(c - R)); i <= Math.min(w - 1, c + R); i++) if (Hypot(i - c, j - d) <= R) paint[j * w + i] = 1; };
  for (const [k, r] of [['pits', 5], ['slots', 4], ['sangars', 3], ['craters', 1], ['obstacles', 6], ['mines', 2.5], ['signs', 3], ['drums', 6], ['heaps', 7], ['wells', 6], ['caravans', 14], ['derricks', 12], ['pumps', 10], ['spills', 10], ['wagons', 12]]) for (const q of P[k] || []) if (q.y > D.y0 - 20 && q.y < D.y1 + 20) pad(q.x, q.y, r + (q.r || 0));
  for (const q of P.nets || []) for (let a = -1; a <= 1; a++) pad(q.x + a * Math.max(0, q.rx - q.ry), q.y, q.ry + 3); for (const c of P.coils || []) for (const [x, y] of c) pad(x, y, 3.5); for (const q of P.items) if (q.y0 < D.y1 && q.y0 + q.h > D.y0) for (let y = q.y0; y <= q.y0 + q.h; y += 3) for (let x = q.x0; x <= q.x0 + q.w; x += 3) pad(x, y, 4); for (const q of P.barriers || []) pad((q.x0 + q.x1) / 2, q.y, 8);
  for (const o of D.oases) around(o.x, o.y, o.r + 12, (i, j) => { const x = i * 2, y = D.y0 + j * 2, d = Hypot(x - o.x, y - o.y) + (vn(x / 8, y / 8, seed + 3) - 0.5) * 9; if (d < o.r + 6) { green[j * w + i] = clamp((o.r - d) / 4, 0, 1) + clamp((o.pool - d) / 2.5, 0, 1); paint[j * w + i] = 0; } });
  blur(paint, w, h, 1);
  const dKind = [1, 2, 3].map(c => { if (!D.kind) return null; const m = new Uint8Array(n); for (let q = 0; q < n; q++) m[q] = D.kind[q] === c ? 0 : 1; return blur(dist(m, w, h), w, h, 1); });
  const dRock = blur(dist(notRock, w, h), w, h, 1), dGorge = dist(gorge, w, h), dIn = blur(dist(notGorge, w, h), w, h, 1), foot = dist(rock, w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const q = j * w + i, x = i * 2, y = D.y0 + j * 2; let v = 0;
    if (gorge[q]) v = -clamp((dIn[q] - 1 + (vn(x / 11, y / 11, seed + 7) - 0.5) * 2.2) / DROP_W, 0.02, 3.99);
    else if (rock[q] && kindOf(D, q)) {
      const c = kindOf(D, q), n1 = vn(x / 52, y / 52, seed + 41), n2 = vn(x / 17, y / 17, seed + 42), m = dKind[c - 1][q] + (n2 - 0.5) * 5;
      if (c === 1) v = -clamp(m / 6.2, 0.02, 2.4 + 3.5 * ss(0.22, 0.6, n1)); /* down in ledges, here and there a lower shoulder left standing */
      else if (c === 2) v = clamp(m / 12.5, 0.02, 0.8 + 2.2 * ss(0.2, 0.65, n1));
      else v = clamp(m / 4.6, 0.02, 2.75);
    }
    else if (rock[q]) {
      const n1 = vn(x / 58, y / 58, seed + 11), n2 = vn(x / 21, y / 21, seed + 12), gully = Math.abs(vn(x / 66 + 4, y / 66, seed + 13) * 2 - 1), d = Math.min(dRock[q], dGorge[q] * 0.8);
      const most = 0.75 + 1.5 * ss(0.25, 0.4, n1) + 1.35 * ss(0.52, 0.62, n1) + 0.9 * ss(0.05, 0.3, gully) + 0.12 * n2; /* (how high the mesa is here: gullies run through it) */
      v = Math.min(d / STEP_W * (0.72 + 0.7 * vn(x / 40, y / 40, seed + 14)) + (n2 - 0.5) * 0.7 * ss(3, 18, d), most); v = clamp(v, 0.03, UP.length - 1.2);
    }
    f[q] = v;
  }
  for (const b of D.buttes) { const top = 1.75 + (h2(b.x, b.y, 5) < 0.45 ? 0 : 1) + (b.r > 20 ? 1 : 0), e = 0.75 + h2(b.y, b.x, 6) * 0.5; around(b.x, b.y, b.r + 3, (i, j) => { const q = j * w + i, x = i * 2 - b.x, y = D.y0 + j * 2 - b.y, r = Hypot(x * e, y / e) + (vn(i / 5, j / 5, seed + 15) - 0.5) * b.r * 0.55; if (rock[q] && Hypot(x, y) < b.r + 2) f[q] = clamp((b.r - r) / clamp(b.r * 0.26, 3.6, 7.5), 0, top); }); }
  for (const s of P.slots) if (s.on === 'ledge' && s.y > D.y0 && s.y < D.y1) around(s.x, s.y, 14, (i, j) => { const k = 1 - ss(6, 13, Hypot(i * 2 - s.x, D.y0 + j * 2 - s.y)); if (k > 0 && f[j * w + i] > 0.01) f[j * w + i] = lerp(f[j * w + i], 0.72, k); }); /* (a gun on a ledge: a level step under it) */
  blur(f, w, h, 1);
  /* the ends of the stretch: the older ground's look */
  for (let j = 0; j < h; j++) { const y = j * 2, k = Math.min(ss(4, D.fade, y), ss(4, D.fade, D.y1 - D.y0 - y)); if (k < 1) for (let i = 0; i < w; i++) paint[j * w + i] = Math.max(paint[j * w + i], 1 - k); }
  return { w, h, y0: D.y0, y1: D.y1, f, paint, road, rail, foot, green, gorge };
}
/* how far row y is into the new land: 0 outside, 1 past the fade */
export const inLand = (D, y) => D ? Math.min(ss(4, D.fade, y - D.y0), ss(4, D.fade, D.y1 - y)) : 0;
/* can the leaning view see the ground at (x, y), over the rock south of it? r: how much of what stands there may be hidden */
export function seen(F, x, y, r = 4) { const own = Math.max(UP[0], heightOf(F.f[clamp(Math.round((y - F.y0) / 2), 0, F.h - 1) * F.w + clamp(Math.round(x / 2), 0, F.w - 1)])); for (let d = 2; d < 40; d += 2) { const i = clamp(Math.round(x / 2), 0, F.w - 1), j = Math.round((y - d - F.y0) / 2); if (j < 0) return true; if ((heightOf(F.f[j * F.w + i]) - own) * LEAN > d + r) return false; } return true; }
