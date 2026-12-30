/* Feuervogel 3D: level 1's mainland as one place (?level=1&land=valley): a chalk coast and the river valley behind it. Pure: no Three.js, no DOM, no Math.random (tests/coast.test.mjs).
   The Allies land on the one beach where the cliffs open, so everything follows from there: the guns stand in the chalk on both sides of the gap, the wire, the trench and the bunkers close it, and the mud
   is thickest where every tank has to pass. Inland the war thins out: craters, then tracks, then whole fields and living trees. Where a tank company waits, its ground is churned again.
   The road, the village, the farms, the river, the fields and the wood stay where the generator (its main_* stretches) put them; only the shore itself is laid anew.
   Plan rows count up the map; fd: px inland from the waterline. */
import { h2, vn, TOP } from './landform.js';
export const FLOOR = 2.2, BEACH = 56, CLIFF = 21;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, Hypot = Math.hypot;

/* the level's stretches: up to the last sea before the shore as they were, then the mainland: first the open sea the landing's boats cross with the player (LAND.fleet in bridge.js: the airbase's island has gone by then). Gives back what buildSortie's result has to take over */
export const MAINLAND = [['open_sea', 13], ['main_shore', 5], ['main_river', 7], ['main_village', 4], ['main_farm', 7], ['main_wood', 5], ['main_farm', 3], ['main_cove', 3], ['open_sea', 5]];
export function coastSegs(segs) {
  const i = segs.findIndex(g => g.t === 'beach_fortified'); if (i < 1) return null; const out = segs.slice(0, i - 1).map(g => ({ ...g })); let at = segs[i - 1].start;
  for (const [t, n] of MAINLAND) { out.push(t.startsWith('main_') ? { t, start: at, n, main: true } : { t, start: at, n }); at += n; }
  return { segs: out, len: at };
}

export function dist(seed, w, h) { const d = new Float32Array(w * h), A = 2, B = 2.828; for (let i = 0; i < d.length; i++) d[i] = seed[i] ? 0 : 1e4;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; let v = d[i]; if (x) v = Math.min(v, d[i - 1] + A); if (y) { v = Math.min(v, d[i - w] + A); if (x) v = Math.min(v, d[i - w - 1] + B); if (x < w - 1) v = Math.min(v, d[i - w + 1] + B); } d[i] = v; }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; let v = d[i]; if (x < w - 1) v = Math.min(v, d[i + 1] + A); if (y < h - 1) { v = Math.min(v, d[i + w] + A); if (x) v = Math.min(v, d[i + w - 1] + B); if (x < w - 1) v = Math.min(v, d[i + w + 1] + B); } d[i] = v; }
  return d; }
function curve(p) { const out = []; for (let i = 0; i + 1 < p.length; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], n = Math.max(2, Math.ceil(Hypot(c[0] - b[0], c[1] - b[1]) / 2)); for (let k = 0; k < n; k++) { const t = k / n; out.push([0, 1].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); } } out.push(p[p.length - 1].slice(0, 2)); return out; }

/* the crops, as they are seen in a dry summer: straw, stubble, hay, pasture, beet, plough. [r, g, b in linear light, how clear the rows are] */
const CROPS = [[0.40, 0.295, 0.115, 0.55], [0.335, 0.255, 0.125, 0.8], [0.25, 0.225, 0.095, 0.35], [0.135, 0.165, 0.058, 0], [0.155, 0.17, 0.068, 0], [0.085, 0.12, 0.042, 0.7], [0.165, 0.112, 0.068, 0.9], [0.37, 0.285, 0.13, 0.4]];

export function shapeCoast(S, P, K) {
  const g = S.segs.find(q => q.t === 'main_shore'), e = S.segs.filter(q => q.main).pop(); if (S.level !== 1 || !g || !P.mainland) return null;
  const { W, L } = P, seed = P.seed | 0, y0 = g.start * 64 - 64, y1 = Math.min(L - 1, (e.start + e.n) * 64 + 63), w = W / 2 + 1, n = ((y1 - y0) >> 1) + 1, N = w * n, row = j => Math.min(L - 1, y0 + j * 2), mx = y => P.mx[clamp(Math.round(y), 0, L - 1)];
  const D = P.land3 = { place: true, coast: true, y0, y1, fade: 24, depots: [], houses: [], palms: [], arches: [], posts: [], tanks: [], tracks: [], pits: [], trench: [], obst: [], wire: [], teeth: [], wrecks: [], poplars: [], guns: [], landing: null };

  /* 1. the shore: the beach where the cliffs open, a headland on either side of it that stands out into the sea */
  const base = g.start * 64 + 46, mx0 = mx(base + BEACH + 30), sY = Float32Array.from({ length: W }, (_, x) => base + 7 * Math.sin(x / 41 + seed % 7) + 8 * (vn(x / 30, 3, seed + 1) - 0.5) - 15 * ss(120, 205, Math.abs(x - mx0))), DEEP = 300;
  const gap = (x, y = base) => ss(38, 124, Math.abs(x - mx0) + 26 * (vn(x / 41, y / 47, seed + 2) - 0.5)); /* (0 in the valley's mouth, 1 where the cliffs stand) */
  for (let y = y0; y < base + DEEP; y++) for (let x = 0; x < W; x++) { const i = y * W + x, d = y - sY[x], was = P.K[i], road = (was === K.ROAD || Math.abs(x - mx(y)) < 6) && d > BEACH - 12; if (d > BEACH + 30 && was !== K.SEA && was !== K.BEACH && was !== K.TRENCH && was !== K.SPOIL && was !== K.WORKS && was !== K.APRON && was !== K.LOT && was !== K.BLDG) continue; P.K[i] = d < 0 ? K.SEA : road ? K.ROAD : d < BEACH ? K.BEACH : K.MEADOW; P.B[i] = -1; if (P.F) P.F[i] = -1; }
  const front = q => { const y = q.y ?? q.y0; return y > y0 - 40 && y < base + DEEP; }; for (const k of ['slots', 'pits', 'nets', 'obstacles', 'wires', 'barrels', 'craters', 'beachSlots', 'trees', 'fires']) if (Array.isArray(P[k])) P[k] = P[k].filter(q => Array.isArray(q) ? !(q[0] && q[0][1] > y0 - 40 && q[0][1] < base + DEEP) : !front(q));
  if (P.ships) P.ships = P.ships.filter(q => !(q.y0 > y0 - 60 && q.y0 < base + DEEP)); for (const q of P.items) if (front(q)) { q.gone = true; q.t = 'gone'; }
  const fdAt = (x, y) => y - sY[clamp(Math.round(x), 0, W - 1)];

  /* 2. what is built or driven on lies level. dU: px to the nearest of it; dS: to the sea; dW: to water (negative in it) */
  const used = new Uint8Array(N), sea = new Uint8Array(N), wat = new Uint8Array(N), dry = new Uint8Array(N), wood = new Uint8Array(N), BUILT = new Set([K.ROAD, K.STREET, K.WALK, K.BLDG, K.PLAZA, K.FRONT, K.GARDEN, K.COURT, K.CHYARD, K.BRIDGE, K.QUAY, K.WORKS, K.APRON, K.LOT, K.PARK]);
  for (let j = 0; j < n; j++) for (let k = 0; k < w; k++) { const q = j * w + k, t = P.K[row(j) * W + Math.min(W - 1, k * 2)]; if (BUILT.has(t)) used[q] = 1; if (t === K.SEA) sea[q] = 1; if (t === K.RIVER || t === K.WATER || t === K.BRIDGE) wat[q] = 1; else dry[q] = 1; if (t === K.WOOD) wood[q] = 1; }
  const dU = dist(used, w, n), dS = dist(sea, w, n), dOut = dist(wat, w, n), dIn = dist(dry, w, n), at = (M, x, y) => M[clamp(Math.round((y - y0) / 2), 0, n - 1) * w + clamp(Math.round(x / 2), 0, w - 1)];
  for (const t of P.trees) if (t.y > base && !t.fruit) { const j = Math.round((t.y - y0) / 2), k = Math.round(t.x / 2); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (j + a >= 0 && j + a < n && k + b >= 0 && k + b < w && P.wood !== undefined && S.segs.some(s => s.t === 'main_wood' && t.y > s.start * 64 - 20 && t.y < (s.start + s.n) * 64 + 20)) wood[(j + a) * w + k + b] = 1; }

  /* 3. the land: a low roll everywhere; at the shore the chalk, sheer to the sea, its back sinking inland; between the cliffs the valley's mouth */
  const H = new Float32Array(N), foot = Float32Array.from({ length: W }, (_, x) => BEACH - 4 + 9 * (vn(x / 17, 5, seed + 3) - 0.5) + 5 * (vn(x / 6, 6, seed + 3) - 0.5)), cliff = new Float32Array(N), face = new Float32Array(N);
  for (let j = 0; j < n; j++) for (let k = 0; k < w; k++) { const q = j * w + k, x = Math.min(W - 1, k * 2), y = y0 + j * 2, d = fdAt(x, y), roll = (4.6 * vn(x / 88, y / 70, seed + 11) + 1.6 * vn(x / 27, y / 27, seed + 12) - 1.4) * ss(10, 60, dU[q]) * ss(6, 40, dOut[q]) * ss(20, 80, dS[q]);
    let z = FLOOR + Math.max(-0.4, roll); if (d < BEACH) z = Math.min(z, 0.7 + 1.5 * ss(0, 44, d));
    if (d > 20 && d < 330) { const c = gap(x, y), up = CLIFF * (0.93 + 0.12 * vn(x / 34, y / 34, seed + 13)) * (1 - ss(70, 300, d - foot[x])), wall = ss(-1, 14, d - foot[x]); const h = up * c * wall; cliff[q] = c; face[q] = c * (1 - ss(56, 90, d - foot[x])); z = Math.max(z, FLOOR * wall + h + (h > 6 ? 0.8 * (vn(x / 9, y / 9, seed + 14) - 0.5) : 0)); }
    H[q] = Math.min(TOP - 4, z); }

  /* 4. the guns in the chalk: one on either side of the gap, each in a gallery cut into the cliff's foot; above it the chalk is cracked */
  for (const s of [-1, 1]) { const x = clamp(Math.round(mx0 + s * 112), 52, W - 52), fy = sY[x] + foot[x]; D.guns.push({ x, y: fy - 1, s, cx: x - s * 37, cy: fy + 9, w: 40 }); for (let j = 0; j < n; j++) for (let k = 0; k < w; k++) { const X = k * 2, y = y0 + j * 2, dx = Math.abs(X - x); if (dx > 24 || y < fy - 34 || y > fy + 24) continue; const q = j * w + k; if (y < fy) H[q] = Math.min(H[q], FLOOR); else H[q] = Math.max(H[q], CLIFF * ss(24, 17, dx) + H[q] * (1 - ss(24, 17, dx))); } }
  D.shore = { base, mx: mx0, beach: BEACH, sY, foot, y: base + BEACH };

  /* 5. the line on the beach: obstacles in the shallows, wire, the trench, bunkers; dragon's teeth across the gap */
  const rnd = (i, k) => h2(i, k, seed + 77), near = (x, r) => Math.abs(x - mx0) < r;
  for (let i = 0; i < 46; i++) { const x = 8 + (W - 16) * (i + 0.2 + 0.6 * rnd(i, 1)) / 46, r = i % 3; if (near(x, 12)) continue; D.obst.push({ x, y: sY[Math.round(x)] + (r === 0 ? -20 : r === 1 ? -6 : 8) + 6 * rnd(i, 2), k: r === 0 ? 'stake' : r === 1 ? 'ramp' : 'hog', a: rnd(i, 3) * 3 }); }
  for (const [a, b, d] of [[6, mx0 - 16, 25], [mx0 + 16, W - 6, 25]]) { let run = []; for (let x = a; x <= b; x += 4) run.push([x, sY[Math.round(x)] + d + 3 * Math.sin(x / 19)]); D.wire.push(run); }
  for (const [a, b] of [[14, mx0 - 20], [mx0 + 20, W - 14]]) { const run = []; for (let x = a; x <= b; x += 11) run.push([x, sY[Math.round(x)] + 38 + (((x - a) / 11 | 0) % 2 ? 5 : 0)]); D.trench.push(run); }
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) for (let r = 0; r < 2; r++) D.teeth.push({ x: mx0 + s * (13 + i * 5.2 + r * 2.6), y: base + BEACH + 12 + r * 6 });
  for (let i = 0; i < 3; i++) { const x = [0.12, 0.44, 0.86][i] * W + 14 * (rnd(i, 7) - 0.5); D.wrecks.push({ x, y: sY[clamp(Math.round(x), 0, W - 1)] + 2 + 8 * rnd(i, 8), a: (rnd(i, 9) - 0.5) * 0.9 }); }
  const man = (x, d, t, z) => D.tanks.push({ x: clamp(x, 12, W - 12), y: sY[clamp(Math.round(x), 0, W - 1)] + d, t, shore: true, z });
  man(mx0 - 70, 43, 'bunker'); man(mx0 + 70, 43, 'bunker'); man(mx0 - 196, 46, 'bunker'); man(mx0 + 190, 46, 'bunker'); man(mx0 - 30, BEACH + 34, 'bunker'); man(mx0 + 32, BEACH + 46, 'bunker'); man(mx0 - 86, BEACH + 62, 'flak'); man(mx0 + 90, BEACH + 66, 'flak'); man(mx0 - 172, BEACH + 40, 'flak'); man(mx0 + 176, BEACH + 38, 'flak');
  man(mx0 - 58, BEACH + 128, 'tank'); man(mx0 + 58, BEACH + 140, 'tank'); man(mx0 - 30, BEACH + 190, 'tank'); man(mx0 + 34, BEACH + 204, 'tank');

  /* 6. tank companies inland, waiting beside the road where the plan leaves room */
  { let side = 1, last = base + 330; for (let y = base + 480; y < y1 - 420; y += 20) { if (y - last < 330) continue; for (const sd of [side, -side]) { let best = null; for (let X = 46; X <= W - 46; X += 8) if ((X - mx(y)) * sd > 44) { const v = Math.min(at(dU, X, y), 60) + Math.min(40, at(dOut, X, y)) - 0.12 * Math.abs(Math.abs(X - mx(y)) - 90); if (at(dU, X, y) > 30 && at(dOut, X, y) > 34 && !at(wood, X, y) && (!best || v > best[1])) best = [X, v]; } if (!best) continue; D.posts.push({ x: best[0], y, r: 30 }); for (const [dx, dy, t] of [[-16, 4, 'tank'], [4, -10, 'tank'], [19, 7, D.posts.length % 2 ? 'tank' : 'flak']]) D.tanks.push({ x: best[0] + dx, y: y + dy, t }); last = y; side = -sd; break; } } }

  /* 7. what tanks have done to it. Lines: from the beach through the gap up the road, and off it to every company */
  for (let i = 0; i < 11; i++) { const s = i % 2 ? 1 : -1, x = mx0 + s * (8 + 46 * rnd(i, 20)), y = sY[clamp(Math.round(x), 0, W - 1)] + 6, up = base + 150 + 300 * rnd(i, 21), o = s * (4 + 22 * rnd(i, 22)); D.tracks.push(curve([[x, y], [mx0 + s * (7 + 13 * rnd(i, 23)), base + BEACH + 14], [mx(base + 130) + o * 1.5, base + 130], [mx(up) + o * 1.2, up], [mx(up + 130) + o * 0.3, up + 130]])); }
  for (const o of D.posts) { const s = Math.sign(o.x - mx(o.y)); for (let i = 0; i < 3; i++) { const jr = o.y - 70 - 24 * i, ox = [-16, 4, 19][i]; D.tracks.push(curve([[mx(jr) + 3 * s, jr], [mx(jr + 26) + 18 * s, jr + 26], [(mx(o.y) + o.x) / 2 + 8 * i * s, o.y - 24 + 6 * i], [o.x + ox, o.y - 10], [o.x + ox, o.y + 14]])); } }
  const track = new Float32Array(N).fill(99); for (const t of D.tracks) for (const [x, y] of t) for (let j = Math.max(0, Math.floor((y - 10 - y0) / 2)); j <= Math.min(n - 1, (y + 10 - y0) / 2); j++) for (let i = Math.max(0, Math.floor((x - 10) / 2)); i <= Math.min(w - 1, (x + 10) / 2); i++) { const q = j * w + i; track[q] = Math.min(track[q], Hypot(i * 2 - x, y0 + j * 2 - y)); }
  /* shell holes: thick on the beach and in the gap, fewer up the valley */
  for (let i = 0; i < 330 && D.pits.length < 150; i++) { const v = rnd(i, 30), d = 4 + 1150 * v * v * v, x = d < 230 ? 8 + (W - 16) * rnd(i, 31) : clamp(mx0 + (rnd(i, 31) - 0.5) * (170 + d * 0.2), 8, W - 8), y = sY[Math.round(x)] + d, r = 2.4 + 5.2 * rnd(i, 32) ** 2; if (Math.abs(x - mx(y)) < 8 + r || at(dU, x, y) < r + 3 && d > 90 || at(dOut, x, y) < r + 6 || D.guns.some(o => Math.abs(o.x - x) < 26 && Math.abs(o.y - y) < 40) || D.tanks.some(o => Hypot(o.x - x, o.y - y) < r + 11) || D.pits.some(o => Hypot(o.x - x, o.y - y) < (o.r + r) * 1.15) || Math.abs(d - foot[Math.round(x)]) < 8 && gap(x) > 0.3) continue; D.pits.push({ x, y, r }); }
  const mud = new Float32Array(N);
  for (let j = 0; j < n; j++) for (let k = 0; k < w; k++) { const q = j * w + k, x = k * 2, y = y0 + j * 2, d = fdAt(x, y), a = Math.abs(x - mx(y)), n1 = vn(x / 31, y / 31, seed + 41) - 0.5, n2 = vn(x / 9, y / 9, seed + 42) - 0.5, wide = 74 - 50 * ss(110, 520, d);
    let m = (1 - ss(wide * 0.55, wide, a + n1 * 52 + n2 * 14)) * ss(BEACH - 22, BEACH + 6, d) * (1 - 0.5 * ss(500, 1500, d)); m = Math.max(m, 0.8 * (1 - ss(9, 19, a + n2 * 12)) * ss(BEACH - 10, BEACH, d)); m = Math.max(m, 0.42 * ss(0.12, 0.4, n1 + 0.3 - 0.0022 * (d - 90)) * ss(BEACH + 8, BEACH + 40, d) * (1 - ss(200, 520, d)));
    for (const o of D.posts) { const r = Hypot(o.x - x, (o.y - y) * 1.1); if (r < 62) m = Math.max(m, 0.95 * (1 - ss(20, 48, r + n1 * 30 + n2 * 12))); } m = Math.max(m, 0.9 * (1 - ss(3.5, 9, track[q] + n2 * 4)) * ss(BEACH - 30, BEACH, d)); mud[q] = m * ss(1, 5, dOut[q]); }
  const dig = (x, y, R, f) => { for (let j = Math.max(0, Math.floor((y - R - y0) / 2)); j <= Math.min(n - 1, (y + R - y0) / 2); j++) for (let k = Math.max(0, Math.floor((x - R) / 2)); k <= Math.min(w - 1, (x + R) / 2); k++) { const q = j * w + k, d = Hypot(k * 2 - x, y0 + j * 2 - y); if (d < R) f(q, d); } };
  for (const o of D.pits) dig(o.x, o.y, o.r * 2.4, (q, d) => { const t = d / o.r; H[q] = Math.max(Math.min(H[q], 1.15), H[q] + (t < 1 ? -o.r * 0.42 * (1 - t * t) + o.r * 0.14 * t : o.r * 0.14 * (1 - ss(1, 1.9, t)))); if (dS[q] > 8) mud[q] = Math.max(mud[q], 1 - ss(1.1, 2.3, t + 0.5 * (vn(q % w / 4, q / w / 4, seed + 43) - 0.5))); });
  for (const run of D.trench) for (const [x, y] of curve(run)) dig(x, y, 7, (q, d) => { if (d < 2.6) H[q] = Math.min(H[q], 0.4); else H[q] = Math.max(H[q], Math.min(3.1, 3.4 - Math.abs(d - 4.4) * 0.8)); mud[q] = Math.max(mud[q], 0.75 * (1 - ss(4, 7, d))); });
  for (let q = 0; q < N; q++) { if (dOut[q] <= 0) H[q] = 1.1; else if (dOut[q] < 9) H[q] = Math.min(H[q], 1.2 + 1 * ss(0, 9, dOut[q])); }

  /* 8. nature: what is dead near the front and what lives behind it. Poplars line the road, hedges stand between the fields */
  const kill = (x, y) => { const d = fdAt(x, y); return clamp(at(mud, x, y) * 1.5 + 0.85 * (1 - ss(180, 720, d + 160 * (h2(Math.round(x), Math.round(y), seed + 50) - 0.5))), 0, 1); }; D.kill = kill;
  for (let y = base + 210, i = 0; y < y1 - 150; y += 13, i++) for (const s of [-1, 1]) { const x = mx(y) + s * 11.5; if (h2(i, s, seed + 51) < 0.24 || at(dOut, x, y) < 12 || at(wood, x, y) || [...P.items].some(o => o.t !== 'gone' && x > o.x0 - 5 && x < o.x0 + o.w + 5 && y > o.y0 - 5 && y < o.y0 + o.h + 5) || S.segs.some(q => q.t === 'main_village' && y > q.start * 64 && y < (q.start + q.n) * 64)) continue; D.poplars.push({ x, y }); }
  D.hedges = []; if (P.F) { const f = (x, y) => P.K[y * W + x] === K.FIELD ? P.F[y * W + x] : -1; for (let y = base + 200; y < y1 - 60; y += 7) for (let x = 5; x < W - 5; x += 7) { const a = f(x, y); if (a < 0) continue; const bx = f(x + 6, y), by = f(x, Math.min(L - 1, y + 6)), k = bx >= 0 && bx !== a ? [1, bx] : by >= 0 && by !== a ? [0, by] : null; if (!k || h2(Math.min(a, k[1]), Math.max(a, k[1]), seed + 52) > 0.62 || h2(x, y, seed + 53) < 0.08 || Math.abs(x - mx(y)) < 15 || at(track, x, y) < 9 || D.posts.some(o => Hypot(o.x - x, o.y - y) < 34)) continue; D.hedges.push({ x: x + (k[0] ? 3 : 0), y: y + (k[0] ? 0 : 3), v: k[0], tree: h2(x, y, seed + 54) < 0.13 }); } }

  /* 9. the game's own plan: nothing drives up a slope, into a crater or over the teeth */
  const shut = (x, y) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && x < W && y >= 0 && y < L && (P.K[y * W + x] === K.MEADOW || P.K[y * W + x] === K.FIELD)) P.K[y * W + x] = K.ROCK; };
  for (let j = 1; j < n - 1; j++) if (row(j) < base + 340) for (let k = 1; k < w - 1; k++) { const q = j * w + k; if (Math.abs(H[q + 1] - H[q - 1]) > 2.6 || Math.abs(H[q + w] - H[q - w]) > 2.6) for (let a = 0; a < 4; a++) shut(k * 2 + (a & 1), y0 + j * 2 + (a >> 1)); }
  /* (the bridge's deck carries what drives) */ for (const b of P.bridges || []) if (b.y0 > base) for (let j = Math.floor((b.y0 - 5 - y0) / 2); j <= (b.y1 + 5 - y0) / 2; j++) for (let k = Math.floor((b.x - 6) / 2); k <= (b.x + 7) / 2; k++) if (j >= 0 && j < n) H[j * w + k] = 2.9;
  D.fine = [base - 10, base + BEACH + 90]; D.F = { w, h: n, y0, y1, H, dR: dOut, dIn, dU, dS, mud, wood, track, cliff, face }; return D;
}

/* what is drawn, worked out when the level starts: the ground's own colour (linear light, stored as its root), its rows, the normals and how shut in a cell is */
export function coastField(P, K) {
  const D = P.land3, F = D.F, { W } = P, { w, h, H, mud } = F, N = w * h, seed = P.seed | 0, road = new Float32Array(N), rail = F.face, paint = new Float32Array(N), nx = new Float32Array(N), nz = new Float32Array(N), ao = new Float32Array(N), sand = new Float32Array(N); let tone = new Float32Array(N * 4);
  const C = { [K.ROAD]: [0.235, 0.185, 0.125], [K.TRACK]: [0.27, 0.205, 0.13], [K.STREET]: [0.20, 0.18, 0.15], [K.PLAZA]: [0.255, 0.23, 0.19], [K.WALK]: [0.27, 0.245, 0.205], [K.FRONT]: [0.24, 0.21, 0.165], [K.COURT]: [0.25, 0.195, 0.13], [K.GARDEN]: [0.13, 0.135, 0.058], [K.CHYARD]: [0.125, 0.145, 0.058], [K.PARK]: [0.14, 0.16, 0.063], [K.WORKS]: [0.19, 0.17, 0.14], [K.APRON]: [0.30, 0.28, 0.24], [K.QUAY]: [0.29, 0.265, 0.22], [K.BLDG]: [0.2, 0.17, 0.13], [K.RUBBLE]: [0.25, 0.21, 0.165], [K.LOT]: [0.24, 0.185, 0.12], [K.BANK]: [0.15, 0.155, 0.065], [K.ORCHARD]: [0.135, 0.16, 0.06], [K.ROCK]: [0.4, 0.385, 0.34], [K.WOOD]: [0.075, 0.08, 0.034] };
  for (let j = 0; j < h; j++) { const y = Math.min(P.L - 1, D.y0 + j * 2); for (let i = 0; i < w; i++) { const q = j * w + i, x = Math.min(W - 1, i * 2), k = P.K[y * W + x], f = P.F ? P.F[y * W + x] : -1, n1 = vn(x / 52, y / 52, seed + 61), o = q * 4; road[q] = i * 2 - P.mx[y]; let c, r = 0;
      if (k === K.FIELD && f >= 0) { const p = P.parcels[f] || {}, v = CROPS[Math.floor(h2(f, 7, seed) * 7.99)], s = 0.9 + 0.2 * h2(f, 8, seed); c = [v[0] * s, v[1] * s, v[2] * s]; r = v[3] ? ((p.x1 - p.x0) > (p.y1 - p.y0) ? 0.25 : 0.75) * 1 : 0; tone[o + 3] = r; } else c = C[k] || [0.15 + 0.07 * n1, 0.165 + 0.035 * n1, 0.062 + 0.02 * n1];
      if (F.wood[q]) c = C[K.WOOD]; if (k === K.BEACH || k === K.SURF || k === K.SEA) sand[q] = 1; tone[o] = c[0]; tone[o + 1] = c[1]; tone[o + 2] = c[2]; } }
  { const T = tone.slice(); for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) for (let k = 0; k < 3; k++) { const o = (j * w + i) * 4 + k; tone[o] = T[o] * 0.6 + 0.1 * (T[o - 4] + T[o + 4] + T[o - w * 4] + T[o + w * 4]); } }
  const I = new Float64Array((w + 1) * (h + 1)); for (let j = 0; j < h; j++) { let s = 0; for (let i = 0; i < w; i++) { s += H[j * w + i]; I[(j + 1) * (w + 1) + i + 1] = I[j * (w + 1) + i + 1] + s; } } const mean = (i, j, r) => { const a = Math.max(0, i - r), b = Math.min(w, i + r + 1), c = Math.max(0, j - r), d = Math.min(h, j + r + 1); return (I[d * (w + 1) + b] - I[c * (w + 1) + b] - I[d * (w + 1) + a] + I[c * (w + 1) + a]) / ((b - a) * (d - c)); };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = j * w + i; nx[q] = (H[j * w + Math.min(w - 1, i + 1)] - H[j * w + Math.max(0, i - 1)]) / 4; nz[q] = (H[Math.max(0, j - 1) * w + i] - H[Math.min(h - 1, j + 1) * w + i]) / 4; ao[q] = (H[q] - mean(i, j, 2)) * 0.6 + (H[q] - mean(i, j, 7)) * 0.4; }
  return Object.assign(F, { paint, road, rail, nx, nz, ao, tone, sand });
}
