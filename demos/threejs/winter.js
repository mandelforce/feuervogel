/* Feuervogel 3D: level 5's land as one place (?level=5&land=valley): a northern fjord under ice and the valley behind it, up to the gorge the armoured trains hold. Pure: no Three.js, no DOM, no Math.random
   (tests/winter.test.mjs).
   One line runs through it: supplies come over the ice to the harbour, from there up the valley road past the village and the lake to the dam, and behind the dam the mountains close to the gorge (gorge.js).
   So the guns stand where the line can be cut: at the harbour's mouth, on the dam, at the valley's narrow places. The harbour, the village, the farms, the road and the lakes stay where the generator (its
   winter stretches) put them; the mountains, their gullies, the fjord's walls, the woods and the dam are laid here.
   Plan rows count up the map. */
import { h2, vn } from './landform.js';
import { dist } from './coast.js';
import { gorgeY, CX, FOOT } from './gorge.js';
export const FLOOR = 2.2, PEAK = 25.5, BOSS_LEAD = 150;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, Hypot = Math.hypot;

/* the level's stretches: shorter than the 2D game's, for the fight in the gorge is longer. BOSS: the chunk at which the warning comes */
export const WINTER = [['open_sea_ice', 8], ['harbour_winter', 5], ['farmland_winter', 3], ['village', 5], ['lake_valley', 8], ['station_winter', 5], ['forest_conifer', 4], ['airbase_snow', 5], ['pass', 8], ['farmland_winter', 5]];
export function winterSegs() { let at = 0; return { segs: WINTER.map(([t, n]) => { const g = { t, start: at, n }; at += n; return g; }), len: at, bossAt: at - 3 }; }

/* water running down the slopes: drops that take rock where they run fast and lay it down where they slow. It is what makes gullies and spurs of a noise */
function erode(H, w, h, hard, n, seed) {
  for (let d = 0; d < n; d++) { let x = 1 + h2(d, 1, seed) * (w - 3), y = 1 + h2(d, 2, seed) * (h - 3), vx = 0, vy = 0, load = 0; if (hard[(y | 0) * w + (x | 0)] < 0.2) continue;
    for (let s = 0; s < 34; s++) { const i = x | 0, j = y | 0; if (i < 1 || j < 1 || i > w - 3 || j > h - 3) break; const q = j * w + i, u = x - i, v = y - j, a = H[q], b = H[q + 1], c = H[q + w], e = H[q + w + 1], gx = (b - a) * (1 - v) + (e - c) * v, gy = (c - a) * (1 - u) + (e - b) * u, z = a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + e * u * v;
      vx = vx * 0.35 - gx * 0.65; vy = vy * 0.35 - gy * 0.65; const l = Hypot(vx, vy); if (l < 1e-4) break; const nx = x + vx / l, ny = y + vy / l, i2 = nx | 0, j2 = ny | 0; if (i2 < 1 || j2 < 1 || i2 > w - 3 || j2 > h - 3) break;
      const q2 = j2 * w + i2, z2 = H[q2] * (1 - nx + i2) * (1 - ny + j2) + H[q2 + 1] * (nx - i2) * (1 - ny + j2) + H[q2 + w] * (1 - nx + i2) * (ny - j2) + H[q2 + w + 1] * (nx - i2) * (ny - j2), dz = z - z2, can = Math.max(0, dz) * 1.6 * (1 - s / 40), k = hard[q];
      let m; if (dz < 0) m = Math.min(load, -dz); else if (load > can) m = (load - can) * 0.25; else m = -Math.min((can - load) * 0.3, dz * 0.5) * k; load -= m;
      H[q] += m * (1 - u) * (1 - v); H[q + 1] += m * u * (1 - v); H[q + w] += m * (1 - u) * v; H[q + w + 1] += m * u * v; x = nx; y = ny; } }
}

/* where the last lake is narrow enough to dam: { y: its lower end, a, b: its shores } */
function damAt(P, K, from) { let best = null; for (let y = from - 120; y < P.L - 900; y += 4) { let a = 1e9, b = -1; for (let x = 60; x < P.W - 60; x += 2) if (P.K[y * P.W + x] === K.ICE) { a = Math.min(a, x); b = Math.max(b, x); } if (b - a > 36 && !best) best = { y, a, b }; } return best; }
export function shapeWinter(S, P, K) {
  if (S.level !== 5 || !S.winterLand || S.daily) return null;
  const { W, L } = P, seed = P.seed | 0, seg = t => S.segs.find(g => g.t === t), y0 = 0, DM = damAt(P, K, seg('pass').start * 64), G0 = Math.min(L - 1100, Math.round((DM ? DM.y + 500 : S.bossAt * 64 + 130) / 64) * 64), y1 = Math.min(L - 1, G0 + 63), w = W / 2 + 1, n = ((y1 - y0) >> 1) + 1, N = w * n, mx = y => P.mx[clamp(Math.round(y), 0, L - 1)];
  const D = P.land3 = { place: true, coast: true, winter: true, y0, y1, G0, fade: 5, depots: [], houses: [], palms: [], arches: [], posts: [], tanks: [], tracks: [], pits: [], firs: [], teeth: [], cairns: [], poplars: [], hedges: [], guns: [], lamps: [], slabs: [], dam: null, kill: () => 0 };
  const ice = S.segs[0], shore = (() => { for (let y = ice.n * 64 + 300; y > 0; y--) { let c = 0; for (let x = 4; x < W; x += 8) { const k = P.K[y * W + x]; if (k === K.ICE || k === K.SEA) c++; } if (c > W / 8 * 0.7) return y; } return ice.n * 64; })(); D.shore = { y: shore };

  /* 1. what the generator laid: floor (level ground: built, road, field, meadow, ice), water (open leads), mountain */
  const HILL = new Set([K.SLOPE, K.CRAG, K.CLIFF, K.ROCK, K.RAVINE, K.RBRIDGE, K.WOOD].filter(k => k !== undefined)), BUILT = new Set([K.ROAD, K.STREET, K.WALK, K.BLDG, K.PLAZA, K.FRONT, K.GARDEN, K.COURT, K.CHYARD, K.BRIDGE, K.QUAY, K.WORKS, K.APRON, K.LOT, K.PARK, K.RUNWAY, K.ORCHARD, K.RAIL].filter(k => k !== undefined));
  const kind = (x, y) => P.K[clamp(Math.round(y), 0, L - 1) * W + clamp(Math.round(x), 0, W - 1)], used = new Uint8Array(N), wat = new Uint8Array(N), dry = new Uint8Array(N), icy = new Uint8Array(N), low = new Uint8Array(N);
  for (let j = 0; j < n; j++) for (let k = 0; k < w; k++) { const q = j * w + k, x = Math.min(W - 1, k * 2), y = y0 + j * 2, t = kind(x, y), wall = y < shore + 40 ? 34 + 26 * vn(y / 90, x < W / 2 ? 1 : 2, seed) + 16 * vn(y / 23, x < W / 2 ? 3 : 4, seed) : 0, near = Math.min(x, W - 1 - x);
    if (BUILT.has(t)) used[q] = 1; const fj = y < shore + 40 && near < wall && !BUILT.has(t); if (t === K.SEA && !fj) wat[q] = 1; else dry[q] = 1; if ((t === K.ICE || t === K.SEA) && !fj) icy[q] = 1;
    if (!fj && (!HILL.has(t) || y > G0 - 330 && Math.abs(x - W / 2 - CX(y - G0)) < 92 || y > shore && Math.abs(x - mx(y)) < 20 + 26 * vn(x / 31, y / 37, seed + 2))) low[q] = 1; if (fj) for (let a = 0; a < 4; a++) { const o = Math.min(L - 1, y + (a >> 1)) * W + Math.min(W - 1, x + (a & 1)); P.K[o] = K.SLOPE; } }
  /* the road's last stretch, to the gorge's mouth */
  const dU = dist(used, w, n), dOut = dist(wat, w, n), dIn = dist(dry, w, n), dL = dist(low, w, n), dI = dist(icy, w, n), at = (M, x, y) => M[clamp(Math.round((y - y0) / 2), 0, n - 1) * w + clamp(Math.round(x / 2), 0, w - 1)];

  /* 2. the mountains: they rise from the valley's edge, in spurs that run down to it, and the drops of erode() cut their gullies */
  const H = new Float32Array(N), hard = new Float32Array(N), ridge = (x, y, s) => 1 - Math.abs(2 * vn(x, y, s) - 1);
  for (let j = 0; j < n; j++) for (let k = 0; k < w; k++) { const q = j * w + k, x = k * 2, y = y0 + j * 2, d = dL[q]; let z = FLOOR;
    if (d > 0) { const wx = x + 22 * (vn(x / 60, y / 60, seed + 3) - 0.5), wy = y + 34 * (vn(x / 70, y / 50, seed + 4) - 0.5), r = ridge(wx / 104, wy / 58, seed + 5) ** 1.5, r2 = ridge(wx / 41, wy / 33, seed + 6), up = 1 - Math.exp(-d / 40); z += up * (7 + 15 * r + 5.5 * r2 * r) * ss(0, 14, d) * (0.65 + 0.35 * ss(20, 90, d)) + 1.5 * (vn(x / 13, y / 13, seed + 7) - 0.5) * up; hard[q] = ss(3, 26, d); }
    else z += (2.6 * vn(x / 74, y / 60, seed + 11) + 0.9 * vn(x / 23, y / 23, seed + 12) - 0.9) * ss(8, 46, dU[q]) * ss(4, 30, dI[q]);
    H[q] = z; }
  erode(H, w, n, hard, 52000, seed + 21); erode(H, w, n, hard, 16000, seed + 22);
  for (let q = 0; q < N; q++) { const u = 1 - ss(0, 9, dU[q]); H[q] = lerp(clamp(H[q] < 16 ? H[q] : 16 + (PEAK - 16) * (1 - Math.exp((16 - H[q]) / (PEAK - 16))), FLOOR - 0.6, PEAK), FLOOR, u); if (icy[q]) H[q] = dIn[q] > 0 ? 0.35 - 1.3 * ss(0, 5, dIn[q]) : 0.8 + 0.5 * vn((q % w) / 9, ((q / w) | 0) / 9, seed + 31) * ss(2, 9, dOut[q]); else if (dI[q] < 12) H[q] = Math.max(0.9, lerp(1, H[q], ss(0, 12, dI[q]))); }

  /* 3. the dam: over the last lake, where the valley is narrow. Below it the valley lies, above it the ice stands high */
  { const best = DM; if (best) { const x = (best.a + best.b) / 2, y = best.y - 16, half = 104; D.dam = { x, y, half, top: 15 }; for (let j = 0; j < n; j++) for (let k = 0; k < w; k++) { const q = j * w + k, X = k * 2, Y = y0 + j * 2, dx = Math.abs(X - x), bow = 13 * (1 - (dx / half) ** 2); if (dx > half + 40 || Y < y - 70 || Y > y + 190) continue; const v = Y - y - bow, side = ss(half - 14, half + 30, dx); if (v < 0) H[q] = Math.max(H[q] * 1, lerp(FLOOR, 20, side * ss(-70, -10, v))); else H[q] = lerp(11.5, Math.max(H[q], 16), side) * (1 - ss(120, 185, v)) + H[q] * ss(120, 185, v); if (v >= 0 && dx < half - 8 && Hypot(dx / (half - 8), v / 152) + 0.34 * (vn(X / 27, Y / 27, seed + 33) - 0.5) < 0.93 + 0.3 * (1 - ss(10, 80, v))) { icy[q] = 1; used[q] = 0; } }
      for (const s of [-1, 1]) D.tanks.push({ x: x + s * 58, y: y + 34, t: 'flak' }); D.tanks.push({ x, y: y + 42, t: 'flak' }); /* (behind its top, which is the train's) */ } }

  /* 4. the land closes to the gorge's mouth: its last rows take the gorge's own section (gorge.js), so that the two meet */
  for (let j = 0; j < n; j++) { const y = y0 + j * 2, k = ss(G0 - 230, G0 - 30, y); if (k <= 0) continue; for (let i = 0; i < w; i++) { const q = j * w + i; H[q] = lerp(H[q], Math.min(PEAK + 2, gorgeY(i * 2 - W / 2, Math.min(0, y - G0))), k); if (k > 0.5) icy[q] = 0; } }

  /* 5. wear: what wheels and boots have done to the snow; the convoy's track over the ice */
  const wear = new Float32Array(N), track = new Float32Array(N).fill(99), PATH = []; for (let y = 8; y < shore + 50; y += 6) PATH.push([lerp(W * 0.42 + 46 * Math.sin(y / 150), mx(shore + 60), ss(shore - 170, shore + 40, y)), y]); D.path = PATH;
  for (const [x, y] of PATH) for (let j = Math.max(0, (y - 12 - y0) >> 1); j <= Math.min(n - 1, (y + 12 - y0) >> 1); j++) for (let i = Math.max(0, (x - 12) >> 1); i <= Math.min(w - 1, (x + 12) >> 1); i++) { const q = j * w + i; track[q] = Math.min(track[q], Hypot(i * 2 - x, (y0 + j * 2 - y) * 0.6)); }
  for (let j = 0; j < n; j++) for (let k = 0; k < w; k++) { const q = j * w + k, x = k * 2, y = y0 + j * 2, a = Math.abs(x - mx(y)), n2 = vn(x / 9, y / 9, seed + 42) - 0.5; let m = y > shore ? 0.85 * (1 - ss(7, 17, a + n2 * 12)) : 0; m = Math.max(m, 0.6 * (1 - ss(1, 9, dU[q] + n2 * 8)), 0.55 * (1 - ss(4, 11, track[q] + n2 * 4))); if (y > G0 - 90) m = 0; wear[q] = m; }

  /* 6. the woods: firs on the lower slopes, in stands with clearings, none where the snow comes down in winter after winter; a few on the valley's edge */
  for (let y = 6; y < G0 - 40; y += 7) for (let x = 4; x < W; x += 7) { const s = h2(x, y, seed + 51), s2 = h2(y, x, seed + 52), X = x + s * 6 - 3, Y = y + s2 * 6 - 3, d = at(dL, X, Y), h = at(H, X, Y); if (at(dU, X, Y) < 10 || at(icy, X, Y) || Math.abs(X - mx(Y)) < 14 && Y > shore || D.dam && Math.abs(Y - D.dam.y) < 34 && Math.abs(X - D.dam.x) < 122) continue; const stand = vn(X / 62, Y / 62, seed + 53) + 0.3 * vn(X / 19, Y / 19, seed + 54), chute = vn(X / 80, Y / 26, seed + 55);
    if (d > 1 && h < 18.5 && stand > 0.6 && chute < 0.7 && s < 0.86 - 0.03 * Math.max(0, h - 10)) D.firs.push({ x: X, y: Y, r: 3.1 + 2.1 * s2 }); else if (d === 0 && stand > 0.93 && at(dI, X, Y) > 14 && s < 0.6) D.firs.push({ x: X, y: Y, r: 2.8 + 1.8 * s2 }); }
  /* lamps along the road and the ice track: they show the way when the snow blows */
  /* slabs of snow over the road, ready to be shot down: where a mountain stands close by it. { x, y: where one hangs, to: how far its snow runs, half } */
  { const cand = [], y1b = (D.dam ? D.dam.y : G0) - 150; for (let y = shore + 420; y < y1b; y += 10) for (const s of [-1, 1]) { const m = mx(y); for (let d = 34; d < 108; d += 4) { const x = m + s * d; if (x < 40 || x > W - 40) break; const h = Math.min(at(H, x, y - 14), at(H, x, y), at(H, x, y + 14)); if (h > 11 && at(dU, x, y) > 10) { cand.push({ x, y, s, v: h - d * 0.2 - 5 * Math.abs(at(H, x, y) - at(H, x, y + 14)) / 14 }); break; } } }
    cand.sort((a, b) => b.v - a.v); for (const q of cand) if (D.slabs.length < 5 && D.slabs.every(o => Math.abs(o.y - q.y) > 300)) D.slabs.push({ x: q.x, y: q.y, to: mx(q.y) - q.s * 44, half: 40 }); D.slabs.sort((a, b) => a.y - b.y); D.firs = D.firs.filter(f => !D.slabs.some(o => Math.abs((f.y ?? f[1]) - o.y) < 34 && Math.abs((f.x ?? f[0]) - o.x) < 30)); }
  { const a = seg('forest_conifer'), b = seg('airbase_snow'); D.storm = [a.start * 64 + 20, (b.start + b.n) * 64 - 40]; }
  for (let y = 60, i = 0; y < G0 - 60; y += 58, i++) { const s = i % 2 ? 1 : -1, p = y < shore + 40 ? PATH[clamp(Math.round((y - 8) / 6), 0, PATH.length - 1)][0] : mx(y); if (at(wat, p + s * 13, y) || D.dam && Math.abs(y - D.dam.y) < 30) continue; D.lamps.push({ x: p + s * 13, y }); }

  /* 7. the game's own plan: nothing drives up a mountain */
  const cliff = new Float32Array(N), face = new Float32Array(N), sea = new Float32Array(N).fill(999); for (let q = 0; q < N; q++) cliff[q] = ss(2, 20, dL[q]);
  S.bossAt = (G0 - BOSS_LEAD) / 64; S.arcLen = Math.ceil(S.bossAt); /* (the warning comes so far before the mouth that the trains wake as it opens) */
  D.fine = [G0 - 260, G0 + 64]; D.deep = [G0 - 30, 1e9];
  D.F = { w, h: n, y0, y1, H, dR: dOut, dIn, dU, dS: sea, mud: wear, wood: new Uint8Array(N), track, cliff, face, icy }; return D;
}
