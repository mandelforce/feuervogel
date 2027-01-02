/* Feuervogel 3D: level 4 as one place (?level=4&land=valley): a river valley in wooded granite mountains, in the late autumn. Pure: no Three.js, no DOM, no Math.random (tests/forest.test.mjs).
   Flown upstream: the sea cliffs with the river's fall, the narrow valley with the spruce wood and its gun pits, clearings, the dam with its lake, the meadows before the castle, and the castle's rock: a spur
   with a chasm on either side, on which Ravenhold stands. The road, the pits and the bunkers stay where the generator put them; the river takes the side the road leaves free, so no bridge is needed.
   Plan rows count up the map. The field goes on past the plan's end (to F.y1), for the castle stands there. */
import { h2, vn } from './landform.js';
import { dist, seaward } from './coast.js';
import { buildWall, digWall } from './wall.js';
import { slopeAt, FOOT, HALF, GORGE, flank } from './hill.js';
export const FLOOR = 2.2, RIM = 20, LAKE = 13, CREST = 17, CHASM = -58, GATE = 338, /* (the castle's gate, rows past the plan's end) */ BEYOND = 2000;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export const SEGS = [['beach_cliff', 3], ['forest_conifer', 7], ['forest_fortified', 7], ['clearing_village', 3], ['airbase_forest_hidden', 5], ['forest_conifer', 3], ['valley', 8], ['farmland_approach', 8]];
export function forestSegs() { const out = []; let at = 0; for (const [t, n] of SEGS) { out.push({ t, start: at, n }); at += n; } return { segs: out, len: at }; }

export function shapeForest(S, P, K) {
  if (S.level !== 4 || !S.forest3 || !P.cliffs) return null;
  const { W, L } = P, seed = P.seed | 0, y0 = 0, y1 = L + BEYOND, w = W / 2 + 1, n = ((y1 - y0) >> 1) + 1, N = w * n, mx = y => P.mx[clamp(Math.round(y), 0, L - 1)], rnd = (i, k) => h2(i, k, seed + 77);
  const v = S.segs.find(q => q.t === 'valley'), dam = (v.start + v.n) * 64 - 40, CL = P.cliffs, top = CL.rim[CL.NT - 1];
  const D = P.land3 = { place: true, coast: true, forest: true, y0: -40, y1: y1 + 60, fade: 24, depots: [], tanks: [], tracks: [], pits: [], fires: [], rocks: [] };
  D.gate = L + GATE; D.flank = (out, y) => flank(out, y - D.gate); D.flankFrom = D.gate + FOOT - 60; /* (beyond the map's edge the hill falls away) */

  /* 1. the river: from the dam down to the cliffs, always well clear of the road. rx, rw: its middle and half its width at a row */
  const fallX = clamp(mx(200) + 178, 250, W - 70), rx = y => { const t = ss(60, 420, y), x = 316 + 40 * Math.sin(y / 190 + seed % 7) + 16 * Math.sin(y / 71 + seed % 5); return Math.max(lerp(fallX, x, t), mx(y) + 96); }, rw = y => 13 + 7 * vn(y / 90, 3, seed + 4) + 5 * ss(dam - 260, dam - 30, y);
  const lakeL = y => mx(y) + 58 + 26 * (vn(y / 38, 9, seed + 5) - 0.5) + 60 * ss(dam + 190, dam + 300, y), lakeEnd = x => dam + 290 + 40 * Math.sin(x / 47) + 18 * vn(x / 19, 2, seed);
  D.dam = { y: dam, x0: Math.round(mx(dam) + 52), x1: W, level: LAKE, crest: CREST, rx: rx(dam - 30) }; D.river = y => [rx(y), rw(y)];
  const inLake = (x, y) => y > dam && y < lakeEnd(x) && x > lakeL(y), inRiver = (x, y) => y <= dam && y > top[clamp(Math.round(x), 0, W - 1)] - 4 && Math.abs(x - rx(y)) < rw(y);
  /* the gorge across the valley: a stream from the left falls down its rapids into the river, another from the right; the land stands high there, and the road goes over on a viaduct */
  const gv = S.segs.find(q => q.t === 'clearing_village'), GY = gv.start * 64 + 98, sy = x => GY + 15 * Math.sin(x / 58 + seed % 6) + 5 * Math.sin(x / 21 + seed % 4), sw = x => 13 + 6 * vn(x / 40, 4, seed + 41), plate = y => ss(GY - 92, GY - 50, y) * (1 - ss(GY + 48, GY + 90, y)), inStream = (x, y) => Math.abs(y - sy(x)) < sw(x) && Math.abs(x - mx(y)) > 9;
  D.gorge = { y: GY, high: 13, x: mx(GY), sy, sw }; D.burnt = [GY - 214, GY - 150, GY + 4]; /* (from .. to: the wood is burnt down more and more; the gorge stopped the fire) */ const burnt = (x, y) => y < sy(x) ? ss(D.burnt[0], D.burnt[1], y + 44 * (vn(x / 34, y / 34, seed + 43) - 0.5)) : 0;
  /* the moor: dark pools between the last cliffs and the wood, none where the game has put something */
  D.moor = [S.segs[1].start * 64 + 196, S.segs[1].start * 64 + 440]; const [M0, M1] = D.moor, moor = y => ss(M0 - 30, M0 + 24, y) * (1 - ss(M1 - 30, M1 + 24, y)), busy = ['slots', 'pits', 'nets'].flatMap(k => P[k] || []).filter(q => q.y > M0 - 60 && q.y < M1 + 60), pool = (x, y) => { if (y < M0 - 10 || y > M1 + 10 || Math.abs(x - mx(y)) < 15 || Math.abs(x - rx(y)) < rw(y) + 9) return false; const v = 0.68 * vn(x / 37, y / 25, seed + 44) + 0.32 * vn(x / 14, y / 11, seed + 45); return v * moor(y) > 0.575 && !busy.some(q => Math.hypot(q.x - x, q.y - y) < (q.r || 6) + 10); };
  const near = q => { const x = q.x ?? q.x0 + (q.w || 0) / 2, y = q.y ?? q.y0 + (q.h || 0) / 2; return y > 90 && (Math.abs(y - sy(x)) < sw(x) + 21 || y > GY - 92 && y < GY - 44 && q.w || y > GY + 44 && y < GY + 88 && q.w || Math.abs(x - rx(y)) < rw(y) + 17 && y <= dam + 20 || inLake(x, y - 14) || inLake(x, y + 14) || inLake(x - 16, y) || Math.abs(y - dam) < 34 && x > D.dam.x0 - 24); };
  for (const k of ['slots', 'pits', 'nets', 'craters', 'heaps', 'boats']) if (Array.isArray(P[k])) P[k] = P[k].filter(q => !near(q)); for (const q of P.items) if (near(q)) { q.gone = true; q.t = 'gone'; }
  for (const o of P.items) if (o.t !== 'gone' && o.w && burnt(o.x0 + o.w / 2, o.y0 + o.h / 2) > 0.5) o.dmg = 3;
  if (P.coils) P.coils = P.coils.filter(c => !c.some(q => near({ x: q[0], y: q[1] }))); for (const s of P.slots) if (s.item !== undefined && P.items[s.item] && P.items[s.item].t === 'gone') s.kind = 'none';
  for (let y = 60; y < L; y++) for (let x = 0; x < W; x++) if (inRiver(x, y) || inLake(x, y) || Math.abs(y - GY) < 60 && inStream(x, y) || y > M0 - 12 && y < M1 + 12 && (P.K[y * W + x] === K.WOOD || P.K[y * W + x] === K.MEADOW) && pool(x, y)) { P.K[y * W + x] = K.WATER; P.B[y * W + x] = -1; } else if (P.K[y * W + x] === K.BLDG && P.B[y * W + x] >= 0 && P.items[P.B[y * W + x]] && P.items[P.B[y * W + x]].t === 'gone') { P.K[y * W + x] = K.MEADOW; P.B[y * W + x] = -1; }

  /* 2. how far each place is from the road and what is built (dU), from water (dR), from the sea (dS) */
  const used = new Uint8Array(N), sea = new Uint8Array(N), wat = new Uint8Array(N), dry = new Uint8Array(N), wood = new Uint8Array(N), KN = (x, y) => y < L ? P.K[y * W + x] : K.MEADOW;
  const BUILT = new Set([K.ROAD, K.TRACK, K.BLDG, K.APRON, K.TRENCH, K.SPOIL, K.BERM]);
  for (let j = 0; j < n; j++) for (let k = 0; k < w; k++) { const q = j * w + k, x = Math.min(W - 1, k * 2), y = y0 + j * 2, t = KN(x, y); if (BUILT.has(t)) used[q] = 1; if (t === K.SEA) sea[q] = 1; if (t === K.WATER) wat[q] = 1; else dry[q] = 1; if (t === K.WOOD) wood[q] = 1; if (y >= L) { if (Math.abs(x - W / 2) < 7 && y < D.gate) used[q] = 1; } }
  const mark = (x, y, r) => { for (let j = Math.max(0, Math.floor((y - r) / 2)); j <= Math.min(n - 1, (y + r) / 2); j++) for (let k = Math.max(0, Math.floor((x - r) / 2)); k <= Math.min(w - 1, (x + r) / 2); k++) if (Math.hypot(k * 2 - x, j * 2 - y) < r) used[j * w + k] = 1; };
  for (const s of P.slots) mark(s.x, s.y, (s.r || 6) + 3); for (const s of P.pits) mark(s.x, s.y, (s.r || 5) + 2);
  const dU = dist(used, w, n), dS = dist(sea, w, n), dOut = dist(wat, w, n), dIn = dist(dry, w, n), seaIn = dist(sea.map(v => 1 - v), w, n), at = (M, x, y) => M[clamp(Math.round((y - y0) / 2), 0, n - 1) * w + clamp(Math.round(x / 2), 0, w - 1)];

  /* 3. the land. The cliffs step up from the sea and sink inland; ridges stand on both sides, worn into spurs and gullies; the valley's floor between road and river stays low, with knolls */
  const H = new Float32Array(N), face = new Float32Array(N), T = [0, 7.5, 14.5, RIM], ridge = (x, y, s) => 1 - Math.abs(2 * vn(x, y, s) - 1);
  for (let j = 0; j < n; j++) for (let k = 0; k < w; k++) {
    const q = j * w + k, x = Math.min(W - 1, k * 2), y = y0 + j * 2, xi = Math.round(x), u = dU[q], m = y < L ? mx(y) : W / 2, r = rx(Math.min(y, dam)); let z = 0;
    if (y < 420) { let c = 0; for (let t = 0; t < CL.NT; t++) { const f = CL.foot[t][xi], e = CL.rim[t][xi] - f; c = lerp(c, T[t + 1], ss(f + e * 0.3, f + e * 0.72, y + 5 * (vn(x / 7, y / 7, seed + 3) - 0.5))); }
      const g = CL.gorge, gx = !isNaN(g.rx[y]) ? Math.abs(x - g.rx[y]) : 99, ramp = lerp(1.2, RIM, ss(g.y0 + 4, g.y1 + 24, y)); if (gx < 26) c = lerp(Math.min(c, ramp), c, ss(9, 22, gx)); if (gx < 11) c = ramp;
      z = c; face[q] = 1 - ss(top[xi] + 6, top[xi] + 40, y); if (y > top[xi] - 6) z = Math.max(z, 0); z = lerp(z, 0, ss(top[xi] + 50, top[xi] + 250, y)); }
    const lx = m - x, rr = x - r - (y > dam ? -30 : 0), far = lx > 0 ? ss(26, 118, lx) : rr > 0 ? ss(24, 96, rr) : 0, before = 1 - ss(D.gate + FOOT - 60, D.gate + FOOT + 120, y), in_ = ss(230, 420, y);
    const rug = 0.55 * ridge(x / 74, y / 96, seed + 11) + 0.3 * ridge(x / 33, y / 38, seed + 12) + 0.15 * ridge(x / 15, y / 15, seed + 13), high = (8 + 20 * rug) * (0.75 + 0.35 * vn(1, y / 260, seed + 14));
    let hill = high * far * in_ * before; if (far < 0.05) hill += 5.5 * ss(0.48, 0.8, vn(x / 40, y / 44, seed + 15)) * in_; hill += 2.2 * (vn(x / 22, y / 22, seed + 16) - 0.4) * in_; hill *= 1 - 0.93 * moor(y);
    if (y >= dam - 60 && y < dam + 330) { const lake = Math.min(1, ss(dam - 6, dam + 6, y)) * (1 - ss(dam + 300, dam + 420, y)), s = x > lakeL(y) - 34 ? 1 : 0; hill = Math.max(hill, (LAKE + 1.6 + 2 * rug) * ss(lakeL(Math.max(y, dam)) - 34, lakeL(Math.max(y, dam)) - 8, x) * lake * s); }
    z += Math.max(-0.6, hill) * ss(7, 40, u) * (y <= dam ? ss(3, 30, dOut[q]) : 1); z = Math.max(FLOOR * ss(top[xi] - 90, top[xi], y), z);
    /* the castle's hill (hill.js): rock steps, which the road climbs on ramps; under the castle a rock as wide as the map, cut through by its ditch; the wood and the fields lie on the terraces between */
    if (y > D.gate + FOOT - 100) { const v = y - D.gate, n1 = 11 * (vn(x / 31, y / 40, seed + 17) - 0.5) + 7 * (vn(x / 9, y / 11, seed + 18) - 0.5), k2 = ss(-40, -20, v), gorge = ss(GORGE - 4, GORGE + 16, v + n1 * 0.4) * (1 - ss(-16, -5, v)), rock = Math.abs(x - W / 2) + n1 * 0.5;
      z += slopeAt(x - W / 2, v + n1, ss(7, 30, u)); z = lerp(z, lerp(FLOOR, CHASM, ss(HALF - 1, W / 2 + 4, rock)), k2); if (rock > HALF - 2 && k2 > 0.4) face[q] = 1; if (gorge > 0) { z = lerp(z, -54 + n1, gorge); face[q] = 1; } }
    { const p = y < L ? plate(y) : 0; if (p > 0) z = lerp(z, Math.max(z, FLOOR + D.gorge.high + (Math.abs(x - m) < 9 ? 0 : 3 * rug * ss(9, 30, Math.abs(x - m)))), p); }
    H[q] = Math.min(29, z); }
  for (let q = 0; q < N; q++) { const y = y0 + ((q / w) | 0) * 2, x = (q % w) * 2; if (sea[q]) H[q] = -6 * ss(0, 26, seaIn[q]); else if (dOut[q] <= 0) H[q] = y > dam ? LAKE : 1; else if (y <= dam && dOut[q] < 10 && y > top[clamp(x, 0, W - 1)]) H[q] = Math.min(H[q], 1.2 + 1.2 * ss(0, 9, dOut[q]) + Math.max(0, H[q] - 2.4) * ss(3, 10, dOut[q])); }
  /* (the viaduct: the road's own strip stays up; its arches are drawn on its sides, forest3d.js) */
  for (let j = (GY - 70) >> 1; j <= (GY + 70) / 2; j++) for (let k = 0; k < w; k++) { const q = j * w + k, y = j * 2, d = Math.abs(k * 2 - mx(y)); if (d < 8) { H[q] = FLOOR + D.gorge.high * plate(y); if (Math.abs(y - sy(k * 2)) < sw(k * 2) + 12) face[q] = 0; } }
  /* the river's last stretch: it has cut its bed into the cliffs, down which it falls */
  for (let j = 0; j < n; j++) { const y = y0 + j * 2; if (y > 480) break; for (let k = 0; k < w; k++) { const q = j * w + k, x = Math.min(W - 1, k * 2), d = Math.abs(x - rx(y)) - rw(y); if (d > 9 || sea[q]) continue; const lip = top[Math.round(rx(y))] ?? 200, bed = lerp(1, RIM - 3, ss(CL.foot[0][Math.round(rx(y))] + 18, lip - 8, y)) * (1 - ss(lip + 40, lip + 235, y)) + 1 * ss(lip + 40, lip + 235, y); if (y > CL.foot[0][Math.round(x)]) { H[q] = d < 0 ? bed : Math.max(bed, lerp(bed, H[q], ss(0, 9, d))); if (d < 0) { dIn[q] = Math.max(dIn[q], 1 - d); dOut[q] = 0; wat[q] = 1; } } } }
  /* its mouth: below the cliffs it spreads over the beach, wider and shallower, and runs into the sea */
  const mk = clamp(Math.round(rx(60) / 2), 0, w - 1), foot0 = CL.foot[0][Math.round(rx(60))]; let mouth = Math.round((foot0 - y0) / 2); while (mouth > 0 && !sea[mouth * w + mk]) mouth--; const my = y0 + mouth * 2; /* (the row where the beach ends; what stands beyond it is a stack) */
  for (let j = Math.max(0, mouth - 5); j < n; j++) { const y = y0 + j * 2; if (y > my + 40) break; for (let k = 0; k < w; k++) { const q = j * w + k, x = Math.min(W - 1, k * 2), yy = Math.max(y, 60); if (sea[q] || wat[q] || H[q] > 6) continue; const d = Math.abs(x - rx(yy)) - rw(yy) - 17 * clamp((my + 38 - y) / 38, 0, 1) ** 1.5 - 4 * (vn(x / 9, y / 9, seed + 61) - 0.5); if (d > 10 || dS[q] > 70) continue;
    const bed = lerp(0.35, 1, ss(0, 18, dS[q])); H[q] = d < 0 ? bed : lerp(bed, Math.max(bed, H[q]), ss(0, 10, d)); if (d < 0) { dIn[q] = Math.max(dIn[q], 1 - d); dOut[q] = 0; wat[q] = 1; } else dOut[q] = Math.min(dOut[q], d); } }
  /* the stacks: rock the sea has left standing before the cliffs, steep all round, a little turf on top */
  { const seen = new Uint8Array(N); for (let s = 0; s < w * 150; s++) { if (seen[s] || sea[s]) continue; const Q = [s]; seen[s] = 1; let big = false; for (let a = 0; a < Q.length; a++) { const o = Q[a], i = o % w, j = (o / w) | 0; if (j > 160 || Q.length > 900) { big = true; break; } for (const [b, ok] of [[o - 1, i > 0], [o + 1, i < w - 1], [o - w, j > 0], [o + w, j < n - 1]]) if (ok && !seen[b] && !sea[b]) { seen[b] = 1; Q.push(b); } }
      if (big) { for (const o of Q) seen[o] = 1; continue; } let m = 0, mx2 = 0, my2 = 0; for (const o of Q) { m = Math.max(m, dS[o]); mx2 += (o % w) * 2 / Q.length; my2 += ((o / w | 0) * 2 + y0) / Q.length; } (D.stacks || (D.stacks = [])).push({ x: mx2, y: my2, r: Math.sqrt(Q.length * 4 / 3.14) }); for (const o of Q) { const x = (o % w) * 2, y = (o / w | 0) * 2; H[o] = 0.6 + (5 + 1.1 * Math.min(m, 12)) * ss(0.5, Math.min(m, 9) * 0.8 + 1, dS[o] + 4 * (vn(x / 6, y / 6, seed + 62) - 0.5)) * (0.72 + 0.5 * vn(x / 8, y / 8, seed + 63)); face[o] = 1; } } }
  /* the coast wall (wall.js): bunkers, casemates, flak, a trench and obstacles, in three lines from the water up */
  D.wall = buildWall({ W, w, n, y0, H, sea, wood, face, road: mx, river: y => [rx(y), rw(y)], busy: [...P.slots.filter(s => s.kind !== 'none'), ...(P.pits || []), ...P.items.filter(q => q.t !== 'gone' && q.w).map(q => ({ x: q.x0 + q.w / 2, y: q.y0 + q.h / 2 }))].filter(q => q.y < 300), steps: T.slice(1), seed });
  /* the ruin's hill: a knoll of granite in the last wood before the dam, where there is most room between road and river. Three rock steps to the side the ship comes from, a wooded slope behind; a ruin on its top, guns on its ledges */
  { let b = null; for (let y = v.start * 64 - 40; y < dam - 370; y += 6) for (let x = 60; x < W - 60; x += 4) { const m = Math.min(at(dU, x, y), at(dOut, x, y), 88); if (x > mx(y) && x < rx(y) && (!b || m > b.r)) b = { x, y, r: m }; }
    if (b && b.r > 54) { const R = b.r - 4, N1 = (x, y) => 0.20 * (vn(x / 26, y / 26, seed + 31) - 0.5) + 0.10 * (vn(x / 9, y / 9, seed + 32) - 0.5), rho = (x, y) => Math.hypot(x - b.x, (y - b.y) * (y > b.y ? 0.92 : 1.04)) / R + N1(x, y), top = 20;
      D.hill = { x: b.x, y: b.y, r: R, top, guns: [['flak', 0.03, -0.09], ['bunker', -0.60, -0.30], ['bunker', 0.62, -0.26], ['flak', -0.04, -0.72], ['flak', 0.66, 0.30]].map(([t, u, w2]) => ({ t, x: Math.round(b.x + u * R), y: Math.round(b.y + w2 * R) })) };
      const rise = (x, y) => { const d = rho(x, y), st = 7.5 * (1 - ss(0.88, 0.98, d)) + 7.5 * (1 - ss(0.59, 0.69, d)) + 4 * (1 - ss(0.40, 0.48, d)), sl = 19 * (1 - ss(0.44, 1.02, d)); return lerp(st, sl, 0.75 * ss(b.y + R * 0.15, b.y + R * 0.6, y)); };
      const flat = D.hill.guns.map(g => ({ ...g, h: Math.max(...[[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]].map(([i, j]) => rise(g.x + i, g.y + j))) }));
      for (let j = Math.max(0, (b.y - R * 1.3) >> 1); j <= (b.y + R * 1.3) / 2; j++) for (let k = 0; k < w; k++) { const q = j * w + k, x = k * 2, y = j * 2, d = rho(x, y); if (d > 1.1) continue; let z = rise(x, y); for (const g of flat) z = lerp(g.h, z, ss(10, 15, Math.hypot(x - g.x, y - g.y))); H[q] = lerp(H[q], FLOOR + z, 1 - ss(0.98, 1.1, d)); if (d < 0.98) face[q] = Math.max(face[q], 0.5);
        const near2 = flat.some(g => Math.hypot(x - g.x, y - g.y) < 15); wood[q] = d < 0.47 || near2 ? 0 : d < 0.95 && vn(x / 13, y / 13, seed + 33) > 0.40 ? 1 : wood[q] && d >= 0.95 ? 1 : 0; } } }
  D.fall = { x: rx(150), top: top[Math.round(rx(150))], foot: CL.foot[0][Math.round(rx(150))], w: rw(150) };

  /* 4. the enemy's strips of oil and brushwood across the valley, which light the forest (FIRE in bridge.js): across the whole width, each with the gaps the bridge gives it */
  { const f = S.segs.filter(q => q.t === 'forest_fortified')[0]; for (let i = 0; i < 5; i++) D.fires.push({ y: f.start * 64 + 150 + i * 74, i }); }

  /* 5. the wood. 1 where trees stand; char: where the ground is burnt (none yet), mud: worn earth round the pits */
  const mud = new Float32Array(N), char = new Float32Array(N), track = new Float32Array(N).fill(99);
  for (let j = 0; j < n; j++) for (let k = 0; k < w; k++) { const q = j * w + k, x = k * 2, y = y0 + j * 2; if (y >= L) wood[q] = y < D.gate + GORGE - 4 && dU[q] > 16 && vn(x / 30, y / 24, seed + 21) > 0.56 ? 1 : 0; if (y > D.burnt[0] - 30 && y < D.burnt[2] + 30) char[q] = burnt(x, y) * (dOut[q] > 1 ? 1 : 0) * ss(7, 12, Math.abs(x - mx(y)) + 3 * vn(x / 5, y / 5, seed + 48)) * (0.72 + 0.28 * vn(x / 12, y / 12, seed + 46)); const mo = y < L ? moor(y) : 0; if (mo > 0.4 && wood[q] && vn(x / 24, y / 24, seed + 47) < 0.62) wood[q] = 0; mud[q] = 0.75 * (1 - ss(3, 13, dU[q] + 7 * (vn(x / 9, y / 9, seed + 22) - 0.5))) * ss(120, 150, y) * (1 - ss(L, L + 60, y)); }
  /* a tank company in the clearing below the dam, on the river's bank: the flood takes it (DAM in bridge.js) */
  D.flood = []; for (let i = 0; i < 7; i++) { const y = dam - 90 - 44 * i, x = rx(y) - rw(y) - 20 - 13 * (i % 2); if (at(dU, x, y) > 9) D.flood.push({ x, y, t: i % 3 === 1 ? 'htank' : 'tank' }); }
  digWall(D.wall, { w, n, y0, H, mud }); for (const g of [...D.wall.guns, ...D.wall.fuel, ...(D.wall.radar ? [D.wall.radar] : [])]) for (let j = -7; j <= 7; j++) for (let k = -7; k <= 7; k++) { const q = ((g.y - y0 >> 1) + j) * w + (g.x >> 1) + k; if (q >= 0 && (g.x >> 1) + k >= 0 && (g.x >> 1) + k < w) dU[q] = Math.min(dU[q], Math.max(0, Math.hypot(j, k) * 2 - g.r)); }
  for (const o of D.flood) D.tanks.push({ x: o.x, y: o.y, t: o.t });
  for (const o of D.tanks) { for (let j = Math.floor((o.y - 16) / 2); j <= (o.y + 16) / 2; j++) for (let k = Math.floor((o.x - 16) / 2); k <= (o.x + 16) / 2; k++) { const q = j * w + k, d = Math.hypot(k * 2 - o.x, j * 2 - o.y); if (k < 0 || k >= w || d > 16 || dOut[q] < 2) continue; H[q] = lerp(2.4, H[q], ss(9, 16, d)); mud[q] = Math.max(mud[q], 0.85 * (1 - ss(7, 16, d))); wood[q] = 0; } }

  for (const g of D.wall.guns) D.tanks.push({ x: g.x, y: g.y, t: g.t, wall: true, line: g.line }); { const A = D.wall; for (const o of A.fuel) D.tanks.push({ x: o.x, y: o.y, t: 'fuel', wall: true, line: 0 }); if (A.radar) D.tanks.push({ x: A.radar.x, y: A.radar.y, t: 'radar', wall: true, line: 2 }); D.tanks.push({ x: A.boat.x, y: A.boat.y, t: 'pt', wall: true, line: 0 }); } /* (after the loop above, which levels the ground down to the valley's floor) */
  if (D.hill) for (const g of D.hill.guns) { /* (bridge.js, knollTick, brings them) */ for (let j = -8; j <= 8; j++) for (let k = -8; k <= 8; k++) { const q = ((g.y >> 1) + j) * w + (g.x >> 1) + k; mud[q] = Math.max(mud[q], 0.7 * (1 - ss(8, 15, Math.hypot(j, k) * 2))); } }
  /* 6. nothing of the game's drives up a slope */
  for (let j = 1; j < n - 1; j++) { const y = y0 + j * 2; if (y >= L - 2) break; if (y < 230) continue; for (let k = 1; k < w - 1; k++) { const q = j * w + k; if (dU[q] < 3 || Math.abs(H[q + 1] - H[q - 1]) + Math.abs(H[q + w] - H[q - w]) < 3) continue; for (let a = 0; a < 4; a++) { const i = (y + (a >> 1)) * W + Math.min(W - 1, k * 2 + (a & 1)); if (P.K[i] === K.WOOD || P.K[i] === K.MEADOW) P.K[i] = K.ROCK; } } }
  if (D.hill) for (let y = Math.max(0, D.hill.y - D.hill.r | 0); y <= D.hill.y + D.hill.r; y++) for (let x = Math.max(0, D.hill.x - D.hill.r | 0); x < Math.min(W, D.hill.x + D.hill.r); x++) { const i = y * W + x; if (Math.hypot(x - D.hill.x, y - D.hill.y) < D.hill.r && (P.K[i] === K.WOOD || P.K[i] === K.MEADOW)) P.K[i] = K.ROCK; } /* (nothing of the game's own is put on the hill) */
  D.fines = [[0, 330], [GY - 48, GY + 48], ...(D.hill ? [[D.hill.y - D.hill.r - 10, D.hill.y + D.hill.r + 10]] : [])]; D.places = [M0, M1, GY, rx(GY)]; D.F = { w, h: n, y0, y1, H, dR: dOut, dIn, dU, dS, mud, wood, track, cliff: face, face, char }; return D;
}

/* what is drawn, worked out when the level starts (as coast.js's coastField): the ground's own colour, the normals, how shut in a cell is */
export function forestField(P, K) {
  const D = P.land3, F = D.F, { W, L } = P, { w, h, H } = F, N = w * h, seed = P.seed | 0, road = new Float32Array(N), nx = new Float32Array(N), nz = new Float32Array(N), ao = new Float32Array(N), tone = new Float32Array(N * 4), sand = F.char;
  for (let j = 0; j < h; j++) { const y = F.y0 + j * 2; for (let i = 0; i < w; i++) { const q = j * w + i, x = Math.min(W - 1, i * 2), k = y < L ? P.K[y * W + x] : -1, o = q * 4, n1 = vn(x / 52, y / 52, seed + 61), n2 = vn(x / 17, y / 17, seed + 62); road[q] = y < L ? i * 2 - P.mx[y] : i * 2 - W / 2;
      let c = F.wood[q] ? [0.052 + 0.02 * n2, 0.060 + 0.016 * n1, 0.026] : [0.215 + 0.10 * n1, 0.172 + 0.05 * n2, 0.062 + 0.02 * n1]; /* (needles and moss under the trees; bleached autumn grass) */
      if (k === K.TRACK) c = [0.17, 0.13, 0.085]; else if (k === K.APRON || k === K.BLDG) c = [0.2, 0.19, 0.17]; else if (k === K.TRENCH) c = [0.07, 0.055, 0.04]; else if (k === K.BERM || k === K.SPOIL) c = [0.2, 0.15, 0.095]; else if (k === K.BEACH) c = [0.26, 0.24, 0.21]; else if (k === K.SEA) c = [0.02, 0.05, 0.075];
      tone[o] = c[0]; tone[o + 1] = c[1]; tone[o + 2] = c[2]; tone[o + 3] = k === K.SEA ? 1 : 0; } }
  { const T = tone.slice(); for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) for (let k = 0; k < 4; k++) { const o = (j * w + i) * 4 + k; tone[o] = T[o] * 0.4 + 0.15 * (T[o - 4] + T[o + 4] + T[o - w * 4] + T[o + w * 4]); } }
  const I = new Float64Array((w + 1) * (h + 1)); for (let j = 0; j < h; j++) { let s = 0; for (let i = 0; i < w; i++) { s += H[j * w + i]; I[(j + 1) * (w + 1) + i + 1] = I[j * (w + 1) + i + 1] + s; } } const mean = (i, j, r) => { const a = Math.max(0, i - r), b = Math.min(w, i + r + 1), c = Math.max(0, j - r), d = Math.min(h, j + r + 1); return (I[d * (w + 1) + b] - I[c * (w + 1) + b] - I[d * (w + 1) + a] + I[c * (w + 1) + a]) / ((b - a) * (d - c)); };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = j * w + i; nx[q] = (H[j * w + Math.min(w - 1, i + 1)] - H[j * w + Math.max(0, i - 1)]) / 4; nz[q] = (H[Math.max(0, j - 1) * w + i] - H[Math.min(h - 1, j + 1) * w + i]) / 4; ao[q] = (H[q] - mean(i, j, 2)) * 0.6 + (H[q] - mean(i, j, 8)) * 0.5; }
  return seaward(Object.assign(F, { paint: new Float32Array(N), road, rail: F.face, nx, nz, ao, tone, sand }), D);
}
