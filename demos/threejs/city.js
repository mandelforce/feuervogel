/* Feuervogel 3D: level 6 anew (?level=6&land=valley), the port city on its river, laid out for tanks: no generator plan, but one city drawn up here from the harbour mouth to the end. Pure: numbers in, a plan out.
   The rules that play in it: bridge-city.js; how it is drawn: city-art.js (what is painted) and city3d.js (what is built); the boss: models-goliath.js.

   Places are (x, v): x as the game has it (0 to 448, the middle 224; the city goes on beyond both edges), v the rows flown since the level began (the world row is -v from the start). Scenes, one after the other:
     sea       the harbour mouth, seen from above          harbour   quays, sheds, cranes, the fuel depot, the first tanks
     avenue    DIVE: low down the grand avenue             square    the cathedral square and its flak tower, from above
     river     DIVE: low over the river, under its bridges ruins     the burnt quarter; it gets quiet
     boss      Goliath over the city; the avenue goes on for as long as the fight does
   In the dives the houses are drawn STRETCH times as high (city3d.js): from straight above no height shows, from low down a street needs walls.
   cityPlan(seed) -> { scenes, houses, props, streets, water, crossings, bridges, gates, falls, units, shed, tower, kind(x, v), at(p): what stands in the 128 rows p } */
export const CL = 128, MID = 224, STOREY = 3.4, STRETCH = 3, HALF = { avenue: 104, river: 90, quay: 50, ruins: 100, boss: 112 };
export const SCENES = { sea: [0, 640], harbour: [640, 1900], avenue: [1900, 6000], square: [6000, 7300], river: [7300, 11200], ruins: [11200, 12300], boss: [12300, 40000] };
export const sceneAt = v => { for (const k in SCENES) if (v < SCENES[k][1]) return k; return 'boss'; };
/* the grand avenue's side streets: [middle, width] */
const SIDES = [[1985, 70], [2420, 62], [2760, 70], [3140, 62], [3560, 74], [3990, 62], [4400, 70], [4860, 62], [5290, 70], [5700, 62]];
/* the bridges of the river: v, its kind (stone: low, one flies over it; steel: two pylons in the water that stand higher than one flies) */
const BRIDGES = [{ v: 7840, k: 'stone' }, { v: 8420, k: 'steel', x: [-46, 46] }, { v: 8960, k: 'stone', broken: true }, { v: 9470, k: 'steel', x: [-70, 14] }, { v: 10020, k: 'stone' }, { v: 10560, k: 'steel', x: [-14, 70] }, { v: 11060, k: 'stone' }];
/* what falls across the way when one comes near: s the side it stands on, w how far across it lies */
const FALLS = [{ v: 3330, s: -1, k: 'tower', reach: 246 }, { v: 4760, s: 1, k: 'tower', reach: 200 }, { v: 9200, s: 1, k: 'crane', reach: 226 }, { v: 10300, s: -1, k: 'tower', reach: 222 }];
const GATES = [{ v: 4210, gap: 50 }];
/* two houses that have come down across the avenue already: one flies round them, right, then left (s, reach as in FALLS) */
export const SLIDES = [{ v: 2510, s: -1, reach: 204 }, { v: 2690, s: 1, reach: 244 }];
/* the park half way along the avenue: lawns and trees to both sides instead of houses; d: how deep */
export const PARK = { v0: 4435, v1: 4722, d: 150 };
/* the island that splits the river in two: w half its width, pointed at both ends; isleHalf(v): half its width at a row, 0 where it is not */
export const ISLE = { v0: 9590, v1: 9936, w: 23 };
export const isleHalf = v => { const t = Math.abs((v - ISLE.v0) / (ISLE.v1 - ISLE.v0) * 2 - 1); return t >= 1 ? 0 : ISLE.w * (t < 0.62 ? 1 : Math.sqrt(1 - ((t - 0.62) / 0.38) ** 2)); };

/* ---------- who waits where. t: the game's vehicle; m: what it does (bridge-city.js, MOVES); n: how many, one behind the other (dv) or side by side (dx) */
const U = (v, x, t, m, o = {}) => ({ v, x, t, m, ...o });
function company() {
  const L = [], row = (v, x, t, m, n, dv, dx, o) => { for (let i = 0; i < n; i++) L.push(U(v + i * dv, x + i * dx, t, m, { ...o, i })); };
  /* the harbour, from above: patrols on the dock road, one out of a shed */
  row(860, 190, 'tank', 'advance', 2, 46, 0, { s: 0.16 }); L.push(U(1010, 300, 'flak', 'hold'), U(960, 70, 'flak', 'hold')); L.push(U(1420, 70, 'tank', 'cross', { to: 176, s: 0.4 })); row(1330, 206, 'truck', 'advance', 3, 34, 0, { s: 0.3 });
  L.push(U(1420, 300, 'tank', 'cross', { to: 222, s: 0.4 }), U(1560, 180, 'htank', 'hold'), U(1690, 70, 'flak', 'hold'), U(1690, 380, 'flak', 'hold'));
  /* the avenue: a column, ambushes out of the side streets, a barricade, runaways, a convoy, the heavies */
  row(2330, 196, 'tank', 'advance', 3, 62, 0, { s: 0.35 }); L.push(U(2420, 420, 'tank', 'cross', { to: 276, s: 1 }));
  L.push(U(2760, 40, 'tank', 'cross', { to: 172, s: 1.05 }), U(2760, 408, 'tank', 'cross', { to: 262, s: 0.9 }));
  L.push(U(2990, 162, 'flak', 'hold'), U(2990, 286, 'flak', 'hold'), U(3010, 224, 'tank', 'hold'));
  row(3560, 420, 'tank', 'cross', 1, 0, 0, { to: 292, s: 1 }); L.push(U(3560, 30, 'tank', 'cross', { to: 236, s: 1.1 }));
  row(3700, 164, 'tank', 'flee', 4, 0, 40, { s: 0.85 });
  L.push(U(4180, 224, 'htank', 'hold')); row(4470, 200, 'truck', 'flee', 3, 44, 0, { s: 0.75, fuel: true }); row(4490, 248, 'truck', 'flee', 3, 44, 0, { s: 0.75, fuel: true });
  L.push(U(4400, 420, 'tank', 'cross', { to: 300, s: 1 }), U(4860, 30, 'tank', 'cross', { to: 168, s: 1 }));
  L.push(U(5060, 158, 'flak', 'hold'), U(5060, 290, 'flak', 'hold')); row(5075, 196, 'tank', 'hold', 2, 0, 56);
  L.push(U(5290, 30, 'tank', 'cross', { to: 180, s: 1 }), U(5290, 420, 'tank', 'cross', { to: 268, s: 1 }));
  row(5520, 188, 'htank', 'advance', 2, 0, 72, { s: 0.2 }); row(5600, 160, 'tank', 'advance', 3, 0, 64, { s: 0.2 });
  /* the square: they drive in from its streets and circle (rules: SQUARE) */
  /* the river: on the quays, on the bridges, gunboats between the piers */
  const q = HALF.river + 13; /* (at the water's edge: within reach of the ship's lane) */
  [[7560, -1, 'tank'], [7640, 1, 'tank'], [8080, 1, 'tank'], [8130, 1, 'tank'], [8230, -1, 'htank'], [8640, -1, 'tank'], [8690, -1, 'tank'], [8760, 1, 'flak'], [9130, -1, 'tank'], [9330, -1, 'flak'], [9620, 1, 'tank'], [9670, 1, 'tank'], [9720, 1, 'tank'], [9800, -1, 'htank'], [10180, 1, 'tank'], [10210, -1, 'flak'], [10440, 1, 'tank'], [10760, -1, 'tank'], [10800, 1, 'tank'], [10850, -1, 'tank'], [10900, 1, 'htank']].forEach(([v, s, t], i) => L.push(U(v, MID + s * q, t, t === 'flak' ? 'hold' : i % 3 ? 'advance' : 'flee', { s: i % 3 ? 0.3 : 0.7 })));
  for (const [v, n] of [[7840, 2], [10020, 3], [11060, 2]]) for (let i = 0; i < n; i++) L.push(U(v, i % 2 ? 330 + i * 24 : 118 - i * 24, 'tank', 'cross', { to: i % 2 ? 224 + i * 26 : 200 - i * 26, s: 0.55, deck: true }));
  for (const [v, x] of [[8200, 0], [8820, -34], [9880, 56], [9946, -54], [10680, -40]]) L.push(U(v, MID + x, 'pt', 'boat', { s: 0.3 }));
  L.push(U(9634, MID, 'flak', 'hold'), U(9876, MID, 'flak', 'hold')); /* (on the island) */
  /* the ruins: two that still hold out */
  L.push(U(11560, 170, 'tank', 'hold'), U(11760, 286, 'tank', 'hold'));
  return L.sort((a, b) => a.v - b.v);
}

export function cityPlan(seed = 1944) {
  let s = seed >>> 0 || 1; const R = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296, rnd = (a, b) => a + (b - a) * R(), pick = L => L[Math.floor(R() * L.length)];
  const houses = [], props = [], streets = [], water = [], crossings = [], put = (k, x, v, o) => props.push({ k, x, v, ...o });
  const road = (x0, x1, v0, v1, k) => streets.push({ x0, x1, v0, v1, k });
  /* a house: its base, storeys, its look (city-art.js: STYLES), roof; far: only walls and a roof; ruin: 0 whole, 1 burnt out, 2 fallen */
  let last = -1; const look = () => { let q; do q = Math.floor(R() * 6); while (q === last); return last = q; };
  const house = (x0, x1, v0, v1, n, o = {}) => houses.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), v0, v1, n, look: look(), tint: rnd(0.86, 1.06), warm: rnd(-1, 1), roof: pick(['mansard', 'mansard', 'gable', 'flat']), ruin: 0, id: houses.length, ...o });
  /* the frontage of a block along the street, side s (-1 left), from v0 to v1; behind it yards and the next rows, plainer the further off */
  const front = (s, hw, v0, v1, wreck, tall = 0) => {
    const edge = MID + s * hw; let v = v0; while (v < v1 - 8) { let l = rnd(44, 78); if (v1 - v - l < 34) l = v1 - v; const d = rnd(44, 58), q = R(), ruin = q < wreck * 0.35 ? 2 : q < wreck ? 1 : 0; house(edge, edge + s * d, v, Math.min(v1, v + l), Math.round(rnd(4, 6.4)) + tall, { ruin, corner: v === v0 || v + l >= v1, face: -s }); v += l; }
    for (let r = 0, x = edge + s * 84; r < 3; r++, x += s * (r ? 96 : 88)) for (let w = v0; w < v1 - 8;) { let l = rnd(60, 110); if (v1 - w - l < 50) l = v1 - w; house(x, x + s * rnd(44, 62), w, w + l, Math.round(rnd(4, 7)) + (r > 1 ? 1 : 0), { far: r > 0, ruin: R() < wreck * 0.7 ? 1 : 0, face: -s }); w += l; }
  };
  const park = sd => { const a = MID + sd * HALF.avenue, b = a + sd * PARK.d, l = PARK.v1 - PARK.v0, X = q => a + sd * q; road(Math.min(a, b), Math.max(a, b), PARK.v0, PARK.v1, 'park'); for (let v = PARK.v0; v < PARK.v1; v += l / 3) house(b + sd * 10, b + sd * 62, v, v + l / 3, 5, { far: true, face: -sd }); for (let v = PARK.v0; v < PARK.v1; v += l / 3) house(b + sd * 80, b + sd * 132, v, v + l / 3, 6, { far: true, face: -sd });
    if (sd < 0) put('fountain', X(62), PARK.v0 + 146, {}); else put('bandstand', X(62), PARK.v0 + 146, {}); for (let v = PARK.v0 + 8, i = 0; v < PARK.v1; v += 15, i++) for (const q of [10, 34, 62, 92, 118, 140]) { const dv = v - PARK.v0 - 146; if (Math.hypot(q - 62, dv) < 48 || Math.abs(dv) < 9 && q < 70 || q > 20 && q < 110 && R() < 0.42 || q === 10 && i % 2) continue; put('tree', X(q + rnd(-6, 6)), v + rnd(-5, 5), { r: rnd(6.6, 10), i: i + q }); }
    for (const [q, dv] of [[30, 128], [30, 164], [94, 128], [94, 164]]) put('bench', X(q), PARK.v0 + dv, { a: Math.atan2(62 - q, 146 - dv) }); put('rubble', X(104), PARK.v0 + 60, { c: 0.7, a: 1 }); put('fence', a + sd * 2, PARK.v0, { l, s: sd }); };
  /* a boulevard between v0 and v1 with these side streets */
  const boulevard = (v0, v1, hw, sides, wreck, o = {}) => {
    road(MID - hw, MID + hw, v0, v1, o.k || 'avenue'); let v = v0;
    for (const [m, w] of [...sides, [v1 + 40, 80]]) { const a = m - w / 2, b = m + w / 2, top = Math.min(a, v1); if (top - v > 20) for (const sd of [-1, 1]) { if (v === PARK.v0) { park(sd); front(sd, hw, PARK.v1 + 4, top, wreck, o.tall); } else front(sd, hw, v, top, wreck, o.tall); } if (m < v1) { road(-420, 868, a, b, 'street'); crossings.push({ v: m, w, hw }); } v = b; }
    for (let q = v0 + 20; q < v1; q += 46) { if (sides.some(([m, w]) => Math.abs(q - m) < w / 2 + 8)) continue; const i = Math.round(q / 46); for (const sd of [-1, 1]) { if (i % 2) put('lamp', MID + sd * (hw - 11), q, { s: sd }); else if (R() < 0.9 - wreck * 0.6) put('tree', MID + sd * (hw - 13), q + rnd(-4, 4), { r: rnd(6.4, 8.4), i }); }
      if (R() < 0.3 + wreck * 0.4) put(pick(['car', 'car', 'carburnt', 'kiosk', 'rubble']), MID + pick([-1, 1]) * (hw - 26), q + rnd(-8, 8), { a: rnd(-0.25, 0.25), c: R() }); }
    for (let q = v0 + rnd(120, 260); q < v1 - 60; q += rnd(300, 560)) if (!sides.some(([m, w]) => Math.abs(q - m) < w / 2 + 40)) put('tram', MID + pick([-9, 9]), q, { a: rnd(-0.2, 0.2) * (R() < 0.5 ? 0 : 1), burnt: R() < 0.6 });
  };

  /* ---------- the harbour mouth: open water between two moles, a lighthouse on each */
  water.push({ x0: -600, x1: 1048, v0: -900, v1: 700 }); for (const sd of [-1, 1]) { house(MID + sd * 118, MID + sd * 700, 392, 418, 0, { t: 'mole' }); put('light', MID + sd * 134, 405, { s: sd }); }
  put('buoy', 160, 250, {}); put('buoy', 288, 250, {}); put('freighter', 344, 560, { a: 0.12, sunk: true });
  /* ---------- the harbour: the dock road, sheds left of it, the basin on the right with a pier, cranes, a fuel depot */
  const HB = SCENES.harbour, bx = 314; road(-420, bx, 700, HB[1], 'dock'); road(bx, 868, 1640, HB[1], 'dock'); road(156, 236, 700, HB[1], 'avenue2'); for (const v of [960, 1420, 1690]) { road(-420, bx, v - 24, v + 24, 'street'); }
  water.push({ x0: bx, x1: 1048, v0: 700, v1: 1640 }); road(392, 868, 1010, 1190, 'dock');
  for (const [v0, v1] of [[722, 828], [842, 930], [990, 1090], [1104, 1190], [1450, 1540], [1556, 1660]]) { house(24, 140, v0, v1, 3, { t: 'shed', ridge: 'x' }); house(-110, 4, v0, v1, 3, { t: 'shed', ridge: 'x' }); house(-240, -126, v0, v1, 3, { t: 'shed', ridge: 'x', far: true }); }
  for (const [v0, v1] of [[730, 850], [866, 928], [1000, 1120], [1470, 1600]]) house(248, 288, v0, v1, 2, { t: 'shed', ridge: 'v' });
  for (const [x, v, r] of [[60, 1240, 21], [112, 1232, 17], [58, 1300, 18], [112, 1292, 22], [60, 1358, 21], [114, 1356, 17]]) put('fuel', x, v, { r }); for (const [x, v, r] of [[-20, 1240, 26], [-20, 1310, 26], [-84, 1270, 30]]) put('gasholder', x, v, { r });
  for (const v of [790, 1040, 1180, 1530]) put('crane', bx - 10, v, { a: rnd(-0.2, 0.2) }); put('freighter', 352, 900, { a: 0, cargo: true }); put('freighter', 358, 1430, { a: 0.03, cargo: true, burnt: true }); put('freighter', 520, 1330, { a: 0, cargo: true });
  for (let i = 0; i < 16; i++) house(410 + (i % 4) * 30, 410 + (i % 4) * 30 + 24, 1024 + (i >> 2) * 40, 1024 + (i >> 2) * 40 + 30, 2, { t: 'crate' });
  for (const [x0, x1, v0, v1] of [[24, 140, 1716, 1890], [250, 330, 1716, 1890], [-120, 0, 1716, 1890], [352, 440, 1716, 1890], [460, 560, 1716, 1890]]) house(x0, x1, v0, v0 + 82, 4, {}), house(x0, x1, v0 + 92, v1, 5, {}); for (let i = 0; i < 26; i++) { const v = rnd(710, 1880); put(pick(['crates', 'crates', 'barrels', 'car']), pick([146, 243, 298]), v, { a: rnd(-0.4, 0.4), c: R() }); }
  for (let v = 730; v < 1890; v += 70) { put('lamp', 154, v, { s: -1 }); }

  /* ---------- the grand avenue; the arch over it; the barricades */
  boulevard(SCENES.avenue[0], SCENES.avenue[1], HALF.avenue, SIDES, 0.2); for (const v of [2965, 5035]) put('barricade', MID, v, { w: HALF.avenue - 18 }); for (const v of [2220, 3900, 5450]) put('hogs', MID + rnd(-40, 40), v, {}); for (const g of GATES) put('gate', MID, g.v, { gap: g.gap, w: HALF.avenue });
  for (const q of SLIDES) put('slide', MID + q.s * HALF.avenue, q.v, { ...q });
  /* the toppling towers take the place of a front house */
  for (const f of FALLS) { const x = MID + f.s * (f.v < 7000 ? HALF.avenue + 26 : HALF.river + HALF.quay + 24); f.x = x; }

  /* ---------- the cathedral square: open paving, blocks round it, the flak tower in the middle, the cathedral at its head */
  const Q = SCENES.square; road(-420, 868, Q[0], Q[1], 'plaza'); for (const [v0, v1] of [[Q[0] + 20, Q[0] + 230]]) for (const sd of [-1, 1]) front(sd, HALF.avenue, v0, v1, 0.15);
  for (const sd of [-1, 1]) { let v = Q[0] + 300; for (const l of [110, 96, 120, 104]) { house(MID + sd * 196, MID + sd * 250, v, v + l - 6, 5, { face: -sd }); house(MID + sd * 276, MID + sd * 336, v, v + l - 6, 6, { far: true }); v += l + (l === 96 ? 60 : 0); } }
  const tower = { x: MID, v: 6640, w: 46, h: 21 }, church = { x: MID, v0: 6960, v1: 7170 }; put('flaktower', tower.x, tower.v, tower); put('cathedral', church.x, church.v0, church);
  for (const [x, v] of [[92, 6420], [356, 6420], [92, 6880], [356, 6880]]) put('fountain', x, v, {}); for (let v = 6330; v < 6900; v += 64) for (const sd of [-1, 1]) { put('tree', MID + sd * 176, v, { r: 8, i: v }); if (v % 128 < 64) put('lamp', MID + sd * 150, v, { s: sd }); }
  /* what the garrison left about: a second row of trees, a burnt tram on its rails, crates and barrels by the guns, wrecks, tank traps before the cathedral */
  for (const sd of [-1, 1]) { for (let v = 6362; v < 6500; v += 34) put('tree', MID + sd * 62, v, { r: 6.5, i: v }); for (let v = 6810; v < 6920; v += 34) put('tree', MID + sd * 62, v, { r: 6.5, i: v }); put('crates', MID + sd * 78, 6580, { a: sd * 0.4 }); put('barrels', MID + sd * 82, 6702, {}); put('carburnt', MID + sd * 118, 6480 + sd * 24, { a: sd, c: 0.2 }); put('car', MID + sd * 140, 6846 - sd * 20, { a: sd * 0.3, c: 0.5 + sd * 0.3 }); put('rubble', MID + sd * 134, 6748 + sd * 30, { c: 0.5, a: sd }); put('hogs', MID + sd * 44, 6938, {}); put('kiosk', MID + sd * 96, 6330, { c: 0.4 }); } put('tram', MID - 9, 6190, { burnt: true }); put('hogs', MID, 6420, {});
  for (const sd of [-1, 1]) { house(MID + sd * 96, MID + sd * 170, 7010, 7090, 4, { face: -sd }); house(MID + sd * 96, MID + sd * 170, 7100, 7180, 5, { face: -sd }); house(MID + sd * 196, MID + sd * 250, 7010, 7180, 5, { face: -sd }); }

  /* ---------- the river between its quays */
  const V = SCENES.river, hq = HALF.river + HALF.quay; water.push({ x0: MID - HALF.river, x1: MID + HALF.river, v0: V[0], v1: V[1] - 30 }); for (const sd of [-1, 1]) { const a = MID + sd * HALF.river, b = MID + sd * hq; road(Math.min(a, b), Math.max(a, b), V[0], V[1], 'quay'); }
  { let v = V[0] + 14; for (const b of [...BRIDGES, { v: V[1] + 24 }]) { for (const sd of [-1, 1]) front(sd, hq, v, b.v - 30, 0.3, 0); if (b.k) { for (const sd of [-1, 1]) road(sd < 0 ? -420 : MID + hq, sd < 0 ? MID - hq : 868, b.v - 30, b.v + 30, 'street'); put('bridge', MID, b.v, { ...b, w: HALF.river + 6 }); } v = b.v + 30; } }
  for (let v = V[0] + 40; v < V[1]; v += 62) for (const sd of [-1, 1]) if (!BRIDGES.some(b => Math.abs(b.v - v) < 40)) { const i = Math.round(v / 62); if (i % 2) put('lamp', MID + sd * (HALF.river + 5), v, { s: -sd }); else put('tree', MID + sd * (hq - 9), v, { r: rnd(6, 7.6), i }); if (R() < 0.3) put('barge', MID + sd * (HALF.river - 13), v + 20, { a: rnd(-0.05, 0.05), c: R(), sunk: R() < 0.4 }); }

  for (let v = ISLE.v0; v < ISLE.v1; v += 58) put('isle', MID, v + 1, { v0: v, v1: Math.min(ISLE.v1, v + 58) }); for (const [a, b] of [[9656, 9704], [9704, 9748], [9800, 9850]]) house(MID - 14, MID + 14, a, b, a === 9704 ? 6 : 5, { isle: true, face: 1, corner: true, ruin: a === 9800 ? 1 : 0 }); put('watertower', MID, 9775, {}); for (const v of [9612, 9900, 9916]) put('tree', MID, v, { r: 6.4, i: v });
  /* ---------- the burnt quarter, then the avenue on and on for the boss */
  const E = SCENES.ruins; boulevard(E[0], E[1], HALF.ruins, [[11260, 70], [11640, 66], [12020, 70]], 0.95, { k: 'ruined' });
  { const L = []; for (let v = SCENES.boss[0] + 120; v < SCENES.boss[1] - 400; v += rnd(360, 470)) L.push([Math.round(v), 66]); boulevard(SCENES.boss[0], SCENES.boss[1], HALF.boss, L, 0.4, { k: 'avenue' }); }

  /* what stands where a tower falls or the arch spans goes */
  const clear = (v0, v1, s) => { for (let i = houses.length - 1; i >= 0; i--) { const h = houses[i]; if (h.v1 > v0 && h.v0 < v1 && h.face === -s && !h.far && Math.min(Math.abs(h.x0 - MID), Math.abs(h.x1 - MID)) < 160) { if (h.v1 - v1 > 30) h.v0 = v1; else if (v0 - h.v0 > 30) h.v1 = v0; else houses.splice(i, 1); } } };
  for (const f of FALLS) clear(f.v - 26, f.v + 26, f.s); for (const f of SLIDES) clear(f.v - 36, f.v + 36, f.s); for (let i = props.length - 1; i >= 0; i--) { const p = props[i]; if (/tree|lamp|kiosk|car|tram|rubble|barge/.test(p.k) && ([...FALLS, ...GATES].some(q => Math.abs(q.v - p.v) < 34) || SLIDES.some(q => Math.abs(q.v - p.v) < (p.k === 'tram' ? 70 : 48)) || p.k === 'barge' && Math.abs(p.v - 9763) < 200 || (p.k === 'tram' && [2965, 5035].some(v => Math.abs(v - p.v) < 60)))) props.splice(i, 1); }

  /* by chunk */
  const by = new Map(), bin = (v, k, o) => { const p = Math.floor(v / CL); if (!by.has(p)) by.set(p, { houses: [], props: [] }); by.get(p)[k].push(o); }; for (const h of houses) bin((h.v0 + h.v1) / 2, 'houses', h); for (const q of props) bin(q.v, 'props', q);
  const inR = (r, x, v) => x >= r.x0 && x < r.x1 && v >= r.v0 && v < r.v1;
  const plan = { seed, scenes: SCENES, houses, props, streets, water, crossings, bridges: BRIDGES, gates: GATES, slides: SLIDES, isle: ISLE, isleHalf, park: PARK, falls: FALLS.map(f => ({ ...f })), units: company(), tower, church, at: p => by.get(p) || { houses: [], props: [] },
    kind(x, v) { if (Math.abs(x - MID) < isleHalf(v)) return 'road'; for (const b of BRIDGES) if (Math.abs(v - b.v) < 15 && !(b.broken && Math.abs(x - MID) < 34)) return 'road'; let k = v < 700 ? 'sea' : 'city'; if (water.some(r => inR(r, x, v))) k = v < SCENES.river[0] ? 'sea' : 'river'; for (let i = streets.length - 1; i >= 0; i--) if (inR(streets[i], x, v)) { k = streets[i].k === 'plaza' || streets[i].k === 'dock' ? 'runway' : 'road'; break; } return k; } };
  return plan;
}
