// The plan checks shared by tests/compose-probe.mjs (what do the presets tolerate?) and tests/compose.mjs (gate 2 of the Daily Sortie's composer):
// for each kit the hand-made segment list, where each template's own feature must lie, and check(): one plan generated and judged.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
export const CG = require('../tools/citygen.js');
export const K = CG.K, CH = 64, TOL = 40; // TOL: px a feature may reach into a neighbouring stretch (the presets ease features in over about 40 px)

// rows of the plan holding at least `min` px of a ground kind, as [first, last] of each unbroken run
export const kindRuns = (p, kind, min = 1, b) => { const out = []; let y0 = -1; for (let y = 0; y <= p.L; y++) { let n = 0; if (y < p.L) for (let x = 0; x < p.W; x++) { const i = y * p.W + x; if (p.K[i] === kind && (b === undefined || p.B[i] === b)) n++; } if (n >= min) { if (y0 < 0) y0 = y; } else if (y0 >= 0) { out.push([y0, y - 1]); y0 = -1; } } return out; };

// The kits: the segment lists the game flies today (buildSortie's scaled ENIGMA_SEQ), split into the fixed opener, the middle and the approach.
// markers(plan): where each template's own feature landed, [{ t, y, what }]. needs: the feature every segment of a template must hold.
export const KITS = {
  desert: { preset: 'sandSea', arena: 0, params: segs => ({ segs, variant: 0 }),
    /* the loop's ground (params.variant) adds guarded oil fields to the open desert: derricks there are expected then (plan 11.6) */
    loopOutside: (m, r) => m.what === 'derrick' && r && r.t === 'desert_open',
    opener: [['harbour_commercial', 6], ['beach_town', 5]],
    middle: [['valley', 11], ['village', 6], ['station_junction', 9], ['desert_open', 6], ['airbase_desert', 9], ['pass', 11]],
    approach: [['desert_open', 9]],
    needs: { island_chain: 'islet', island_fortress: 'fortress', island_archipelago: 'islet', harbour_dock: 'hull', valley: 'derrick', village: 'held oasis', oasis_town: 'large oasis', station_junction: 'junction', airbase_desert: 'runway', pass: 'viaduct' },
    markers: p => { const m = [];
      for (const q of p.isles || []) m.push({ t: q.band === 'fort' ? 'island_fortress' : q.band === 'arch' ? 'island_archipelago' : 'island_chain', y: q.cy, what: q.type === 'fort' ? 'fortress' : 'islet' }); /* (an island opener's islets) */
      for (const h of (p.ships || []).filter(q => q.kind === 'hull')) m.push({ t: 'harbour_dock', y: h.y0 + h.h / 2, what: 'hull' }); /* (the dockyard: hulls on slipways in the side harbour) */
      for (const d of p.derricks || []) m.push({ t: 'valley', y: d.y, what: 'derrick' });
      for (const o of p.oasis || []) m.push(o.size === 'large' ? { t: 'oasis_town', y: o.y, what: 'large oasis' } : o.held ? { t: 'village', y: o.y, what: 'held oasis' } : { t: 'desert_open', y: o.y, what: o.size === 'small' ? 'small oasis' : 'hamlet' });
      for (const w of p.wagons || []) m.push({ t: 'station_junction', y: w.y, what: 'junction' });
      for (const c of p.canopies || []) m.push({ t: 'station_junction', y: (c.y0 + c.y1) / 2, what: 'junction' });
      for (const [a, b] of kindRuns(p, K.RUNWAY, 4)) m.push({ t: 'airbase_desert', y: (a + b) / 2, what: 'runway' });
      for (const v of p.viaducts || []) m.push({ t: 'pass', y: (v.y0 + v.y1) / 2, what: 'viaduct' });
      for (const i of p.industry || []) if (i.kind === 'brickworks') m.push({ t: 'desert_open', y: i.y + i.h / 2, what: 'brickworks' });
      return m; },
    extra: (p, rg) => { const out = [], port = rg.filter(r => r.t === 'harbour_commercial' || r.t === 'harbour_dock' || r.t === 'beach_town' || /^island_|^open_sea/.test(r.t)).reduce((a, r) => a + r.y1 - r.y0, 0);
      if (!p.port || p.port.y1 + 1 !== port) out.push('port ends at ' + (p.port ? p.port.y1 + 1 : 'none') + ', its segments at ' + port);
      if (!p.beachTown) out.push('no beach town');
      const small = (p.oasis || []).filter(o => o.size === 'small').length; if (rg.some(r => r.t === 'desert_open') && small !== 1) out.push(small + ' small oases (the landmark)');
      if (p.fort === undefined && rg.some(r => r.t === 'pass')) out.push('no fort');
      return out; } },
  forest: { preset: 'ironForest', arena: 0, params: segs => ({ L: segs.reduce((a, g) => a + g.n, 0) * CH, segs, roadEnd: 112 }),
    opener: [['beach_cliff', 3]],
    middle: [['forest_conifer', 9], ['forest_fortified', 8], ['clearing_village', 5], ['airbase_forest_hidden', 7], ['forest_fortified', 8], ['forest_conifer', 6], ['valley', 7]],
    approach: [['farmland_approach', 7]],
    needs: { beach_cliff: 'sea', farmland_approach: 'trench' },
    markers: p => { const m = [];
      for (const [a, b] of kindRuns(p, K.SEA, 8)) { m.push({ t: 'beach_cliff', y: a, what: 'sea' }); m.push({ t: 'beach_cliff', y: b, what: 'sea' }); }
      for (const [a, b] of kindRuns(p, K.TRENCH, 2)) m.push({ t: 'farmland_approach', y: (a + b) / 2, what: 'trench' });
      return m; },
    extra: (p, rg) => { const out = [], x = p.mx[p.L - 1]; if (!(Math.abs(x - 112) <= 3)) out.push('the road ends at x ' + Math.round(x) + ', not 112 (the castle road)');
      let sea0 = 0; for (let xx = 0; xx < p.W; xx++) if (p.K[xx] === K.SEA) sea0++; if (sea0 < p.W * 0.5) out.push('the level does not open over the sea');
      return out; },
    /* guns per chunk by template: the only thing that tells the forest templates apart */
    stats: (p, rg) => rg.map(r => ({ t: r.t, v: p.slots.filter(s => s.kind === 'flak' && s.y >= r.y0 && s.y < r.y1).length / ((r.y1 - r.y0) / CH), name: 'flak per chunk' })) },
  winter: { preset: 'winterGorge', arena: 48, params: segs => ({ segs, joinRoad: 1 }), /* joinRoad: what the composer will pass (the Campaign's level 5 does not: its plans stay as they are) */
    opener: [['open_sea_ice', 18], ['harbour_winter', 5], ['farmland_winter', 8]],
    middle: [['village', 5], ['lake_valley', 7], ['station_winter', 9], ['airbase_snow', 7], ['forest_conifer', 7]],
    approach: [['pass', 7], ['farmland_winter', 11]],
    needs: { island_chain: 'islet', island_fortress: 'fortress', island_archipelago: 'islet', open_sea_ice: 'ice hole', village: 'alpine village', lake_valley: 'lake', pass: 'gate' },
    markers: p => { const m = [];
      for (const q of p.isles || []) m.push({ t: q.band === 'fort' ? 'island_fortress' : q.band === 'arch' ? 'island_archipelago' : 'island_chain', y: q.cy, what: q.type === 'fort' ? 'fortress' : 'islet' }); /* (an island opener's islets) */
      for (const s of p.slots) if (s.kind === 'sub') m.push({ t: 'open_sea_ice', y: s.y, what: 'ice hole' });
      /* the middle of each village and lake: a segment needs one of its own, a neighbour's edge does not count */
      for (const A of p.alpines || []) { m.push({ t: 'village', y: (A.y0 + A.y1) / 2, what: 'alpine village' }); if (A.chapel) m.push({ t: 'village', y: A.chapel.y, what: 'chapel' }); }
      for (const Lk of p.iceLakes || []) m.push({ t: 'lake_valley', y: (Lk.y0 + Lk.y1) / 2, what: 'lake' });
      for (const it of p.items) if (it.label === 'Guard hut') m.push({ t: 'pass', y: it.y0, what: 'gate' });
      return m; },
    extra: (p, rg, noFin) => { const out = [], Lr = rg.reduce((a, r) => Math.max(a, r.t === '(arena)' ? 0 : r.y1), 0), G = p.gorge;
      if (noFin) { const first = rg.find(r => !/^island_|^open_sea$/.test(r.t)) || rg[0]; if (first.t !== 'open_sea_ice') out.push('the level does not open over the frozen sea'); if (G) out.push('a gorge in a sea ending'); if (noFin === 'depot' && p.P && p.P.depotRows > 0 && !p.iceArena) out.push('the ice arena is missing'); if ((p.tunnels || []).length !== 2) out.push((p.tunnels || []).length + ' tunnel mouths, not 2'); if (noFin === 'railgorge' ? !p.throat || p.throat.tracks.length !== 2 : !p.throat || p.throat.tracks.length !== 3) out.push('the finale has the wrong number of tracks'); if (noFin === 'airhead' && !(p.airhead && p.airhead.yA < p.L && p.arena && p.arena.snowA)) out.push('the railhead or its snowy airfield is missing'); if (noFin === 'railend' && !(p.railend && p.arena && p.arena.snowFieldA && p.arena.zones.length)) out.push('the railhead or its snowfield is missing'); return out; } /* (a sea ending: the freight depot, no gorge; an airfield ending: the railhead, then the airfield) */
      if (!G) out.push('no gorge'); else { if (!(G.yb < Lr && G.yb > Lr - 220)) out.push('the gorge opens at ' + G.yb + ', level end ' + Lr); if (G.y1 !== p.L - 1) out.push('the gorge ends at ' + G.y1 + ', plan ' + p.L);
        for (const tx of [36, 68, 156, 188]) { let brk = 0; for (let y = G.y0; y < p.L; y++) if (p.RM[y * p.W + tx - 3] !== 2) brk++; if (brk) { out.push('a track breaks in the gorge'); break; } } }
      if ((p.tunnels || []).length !== 4) out.push((p.tunnels || []).length + ' tunnel mouths, not 4');
      const first = rg.find(r => !/^island_|^open_sea$/.test(r.t)) || rg[0]; if (first.t !== 'open_sea_ice') out.push('the level does not open over the frozen sea');
      return out; } },
  /* the temperate kit (level 1): the segment-native islands plan up to the beach. Each band of islets holds islets of its own kind, the large island its runway; the legacy old land after the plan is not in the plan. */
  temperate: { preset: 'islands', arena: 0, params: segs => ({ segs }),
    opener: [['carrier_start', 4], ['open_sea', 6]],
    middle: [['island_chain', 6], ['island_fortress', 6], ['island_archipelago', 7], ['island_airbase', 9], ['open_sea', 3]],
    approach: [['open_sea', 3]],
    needs: { island_chain: 'islet', island_fortress: 'fortress', island_archipelago: 'islet', island_airbase: 'runway', island_lagoon: 'cranes', main_shore: 'bunker', main_cove: 'jetty', main_farm: 'fields', main_river: 'river', main_wood: 'wood', main_village: 'village' },
    markers: p => { const m = []; for (const q of p.isles || []) m.push({ t: q.band === 'fort' ? 'island_fortress' : q.band === 'arch' ? 'island_archipelago' : q.band === 'lagoon' ? 'island_lagoon' : 'island_chain', y: q.cy, what: q.type === 'fort' ? 'fortress' : 'islet' });
      if (p.airbase) m.push({ t: 'island_airbase', y: (p.airbase.y0 + p.airbase.y1) / 2, what: 'runway' });
      for (const q of p.lagoons || []) if (q.cranes) m.push({ t: 'island_lagoon', y: q.cy, what: 'cranes' });
      for (const r of (p.mainland && p.mainland.stretches) || []) { const y = (r.y0 + r.y1) / 2; if (r.t === 'main_shore' && r.bunkers) m.push({ t: r.t, y, what: 'bunker' }); if (r.t === 'main_cove' && r.jetty) m.push({ t: r.t, y, what: 'jetty' }); if (r.t === 'main_farm' || r.t === 'main_river') { if (r.farms && r.t === 'main_farm') m.push({ t: r.t, y, what: 'farmstead' }); if (r.fields > 6) m.push({ t: r.t, y, what: r.t === 'main_river' ? 'river' : 'fields' }); } if (r.t === 'main_wood' && r.wood > 4000) m.push({ t: r.t, y, what: 'wood' }); }
      if (p.mainVillage && p.mainVillage.items > 8) m.push({ t: 'main_village', y: (p.mainVillage.y0 + p.mainVillage.y1) / 2, what: 'village' }); return m; },
    extra: (p, rg) => { const out = []; if (!p.airbase) out.push('no airbase on the large island'); if (!p.village || !p.village.items) out.push('no village on the large island');
      const bands = rg.filter(r => /^island_(chain|fortress|archipelago|lagoon)$/.test(r.t)).length; if ((p.shipLanes || []).length !== bands) out.push((p.shipLanes || []).length + ' ship lanes for ' + bands + ' bands');
      for (const r of rg) if (r.t === 'island_fortress' && !(p.slots || []).some(s => s.kind === 'bunker' && s.y >= r.y0 - 40 && s.y < r.y1 + 40)) out.push('no bunker in the fortress islets'); return out; } },
  /* an archipelago day (any kit, sortie-compose archiKit): the islands builder with no large island, fewer islets per band, in the kit's climate. Each band holds islets of its own kind, one ship lane per band,
     a bunker in the fortress islets, and the level is mostly water (owner: "mainly water and just a few islands": at most 15 % land before the arena). */
  archi: { preset: 'islands', arena: 0, params: segs => ({ segs, opener: true, sparse: 1 }),
    opener: [['open_sea', 4]], middle: [['island_chain', 5], ['island_fortress', 5], ['island_archipelago', 6], ['island_lagoon', 8], ['open_sea', 4]], approach: [['open_sea', 3]],
    needs: { island_chain: 'islet', island_fortress: 'fortress', island_archipelago: 'islet', island_lagoon: 'cranes' },
    markers: p => { const m = []; for (const q of p.isles || []) m.push({ t: q.band === 'fort' ? 'island_fortress' : q.band === 'arch' ? 'island_archipelago' : q.band === 'lagoon' ? 'island_lagoon' : 'island_chain', y: q.cy, what: q.type === 'fort' ? 'fortress' : 'islet' });
      for (const q of p.lagoons || []) if (q.cranes) m.push({ t: 'island_lagoon', y: q.cy, what: 'cranes' }); return m; },
    extra: (p, rg) => { const out = []; if (p.airbase || (p.village && p.village.items)) out.push('a large island on an archipelago day');
      const bands = rg.filter(r => /^island_(chain|fortress|archipelago|lagoon)$/.test(r.t)).length; if ((p.shipLanes || []).length !== bands) out.push((p.shipLanes || []).length + ' ship lanes for ' + bands + ' bands');
      for (const r of rg) if (r.t === 'island_fortress' && !(p.slots || []).some(s => s.kind === 'bunker' && s.y >= r.y0 - 40 && s.y < r.y1 + 40)) out.push('no bunker in the fortress islets');
      let land = 0; for (let i = 0; i < p.W * p.L; i++) if (p.K[i] !== K.SEA && p.K[i] !== K.ICE) land++; if (land > p.W * p.L * 0.15) out.push('land is ' + (100 * land / (p.W * p.L)).toFixed(1) + ' % of the level, not mostly water'); return out; } },
  /* the city (level 6): the segment-native portSouth plan. The harbour's cranes lie in the harbour, the industrial quarters where the works stretch is, the station in the last stretch; the market square is the densest
     point, so with a city centre in the list it lies in it. (A ruins stretch is only a damage curve of 1: its rubble share, 9 to 19 %, overlaps the other districts', so it is not checked.) */
  city: { preset: 'portSouth', arena: 0, params: segs => ({ segs }),
    opener: [['open_sea', 5], ['harbour_south', 14]],
    middle: [['city_centre', 8], ['city_town', 7], ['industrial_power', 6], ['ruins', 5]],
    approach: [['station_main', 6]],
    needs: { harbour_south: 'cranes', harbour_dock: 'hull', industrial_power: 'industry', station_main: 'station', city_river: 'river', rail_yard: 'yard' },
    markers: p => { const m = [], cy = (p.cranes || []).map(c => c.y).filter(v => typeof v === 'number' && !(p.rivers && p.rivers.length ? p.rivers : p.river ? [p.river] : []).some(r => Math.abs(v - r.Y0) < 200)); /* (a river's harbour district has cranes of its own) */
      const hulls = (p.ships || []).filter(q => q.kind === 'hull'), HT = hulls.length ? 'harbour_dock' : 'harbour_south'; /* (a dockyard has hulls on its slipways; its harbour is the harbour_dock stretch) */
      if (cy.length) { m.push({ t: HT, y: Math.min(...cy), what: 'cranes' }); m.push({ t: HT, y: Math.max(...cy), what: 'cranes' }); }
      for (const h of hulls) m.push({ t: 'harbour_dock', y: h.y0 + h.h / 2, what: 'hull' });
      /* the industrial quarters of the works stretch: a quarter is 200 to 400 px long, so one whose centre is within 250 px of the stretch (the generator's own industryAt) counts, at the nearest point of it
         (plan.works is the town's gasworks, a civic building placed by chance, not the works stretch) */
      const Lv = p.L, ia = p.P && p.P.industryAt && p.P.industryAt.map(v => v * Lv); /* (the level's own length: a generated arena runs on past it) */ for (const q of p.quarters || []) if (q.style === 'industry') { const c = (q.y0 + q.y1) / 2; if (ia && c >= ia[0] - 250 && c <= ia[1] + 250) m.push({ t: 'industrial_power', y: Math.min(Math.max(c, ia[0]), ia[1]), what: 'industry' }); }
      if (p.station && !p.yard) m.push({ t: 'station_main', y: p.station.y, what: 'station' }); /* (a plan that ends in the rail yard has a station elsewhere, placed by the generator; it is the main station's only when there is no yard) */
      for (const r of (p.rivers && p.rivers.length ? p.rivers : p.river ? [p.river] : [])) m.push({ t: 'city_river', y: r.Y0, what: 'river' });
      for (const tr of p.trainRuns || []) if (tr.line === 'yard') m.push({ t: 'rail_yard', y: (tr.y0 + tr.y1) / 2, what: 'yard' }); /* (the yard's two outer tracks, from its end back to where they start) */
      return m; },
    extra: (p, rg) => { const out = [], share = (y0, y1, kind) => { let n = 0; for (let i = Math.max(0, y0) * p.W; i < Math.min(p.L, y1) * p.W; i++) if (p.K[i] === kind) n++; return n / (Math.max(1, Math.min(p.L, y1) - Math.max(0, y0)) * p.W); };
      const c = rg.find(r => r.t === 'city_centre'); if (c && !(p.squares || []).some(q => q.cy >= c.y0 - TOL && q.cy < c.y1 + TOL)) out.push('no market square in the city centre');
      return out; } },
  /* the night (level 3, preset longNight with a segment list: nightFromSegs). The yard is the level's last stretch, the rail corridor right before it */
  night: { preset: 'longNight', arena: 0, params: segs => ({ segs }),
    opener: [['beach_fortified', 3], ['industrial_power', 7]],
    middle: [['farmland', 7], ['city_small', 4], ['airbase_searchlight', 6], ['forest_deciduous', 5], ['industrial_light', 6]],
    approach: [['rail_corridor', 6], ['station_marshalling', 7]],
    needs: { beach_fortified: 'bunker', industrial_power: 'power station', airbase_searchlight: 'airbase', forest_deciduous: 'forest', rail_corridor: 'corridor', station_marshalling: 'yard' },
    markers: p => { const m = [];
      for (const b of p.beachSlots || []) m.push({ t: 'beach_fortified', y: b.y, what: 'bunker' });
      for (const c of p.civic || []) if (c.label === 'Power station') m.push({ t: 'industrial_power', y: c.y0 + c.h / 2, what: 'power station' });
      if (p.airbase) m.push({ t: 'airbase_searchlight', y: (p.airbase.ya + p.airbase.yb) / 2, what: 'airbase' });
      if (p.forest) m.push({ t: 'forest_deciduous', y: (p.forest.ya + p.forest.yb) / 2, what: 'forest' });
      const pair = (p.trainRuns || []).filter(r => r.line === 'pair'), yard = (p.trainRuns || []).filter(r => r.line === 'yard');
      if (pair.length) m.push({ t: 'rail_corridor', y: Math.min(...pair.map(r => r.y0)), what: 'corridor' }); /* (the corridor's pair of lines, from where they leave the main line; they run on through the yard into the arena) */
      if (yard.length) m.push({ t: 'station_marshalling', y: Math.min(...yard.map(r => r.y0)), what: 'yard' });
      return m; },
    extra: (p, rg) => { const out = [];
      /* every works stretch has an industrial quarter (centre within 250 px of it, as for the city), and the yard ends the plan */
      for (const r of rg.filter(q => q.t === 'industrial_light')) if (!(p.quarters || []).some(q => q.style === 'industry' && (q.y0 + q.y1) / 2 >= r.y0 - 250 && (q.y0 + q.y1) / 2 <= r.y1 + 250)) out.push('no works in industrial_light at ' + r.y0);
      if (!p.yard) out.push('no marshalling yard');
      return out; } },
};

// "structures" share of a stretch (spec 3.2, approximately): buildings, rubble, works, runways, aprons, quays, paved squares and yards, roads, streets and bridges
const BUILT = new Set(['BLDG', 'RUBBLE', 'WORKS', 'RUNWAY', 'APRON', 'QUAY', 'PLAZA', 'LOT', 'COURT', 'ROAD', 'STREET', 'BRIDGE', 'RBRIDGE'].map(k => K[k]).filter(k => k !== undefined));
export const builtShare = (p, y0, y1) => { let n = 0; for (let i = y0 * p.W; i < y1 * p.W; i++) if (BUILT.has(p.K[i])) n++; return n / ((y1 - y0) * p.W); };

// One plan made and judged. gen: { preset, seed, params } to use instead of the kit's own (the composer's output carries one).
export function check(kit, segs, seed, gen) {
  segs = segs.filter(g => !g.legacy); /* (a sea ending's legacy stretches come after the plan: the plan covers the rest) */
  const res = { flags: [], notes: [], ms: 0, pairs: [] };
  for (let i = 1; i < segs.length; i++) res.pairs.push(segs[i - 1].t + '>' + segs[i].t);
  let p; const t0 = performance.now();
  try { p = CG.generate(gen || { seed, preset: kit.preset, params: kit.params(segs.map(g => ({ t: g.t, n: g.n }))) }); } catch (e) { res.flags.push('throw'); res.notes.push('throw: ' + String(e && e.message || e).slice(0, 90)); return res; }
  res.ms = performance.now() - t0;
  try { res.span = CG.planSpan(p); } catch (e) { res.flags.push('span'); res.notes.push(String(e && e.message || e)); } /* (the chunks the plan covers, as the game reads them: sortiePlanComposed) */
  const noFin = gen && gen.params && (gen.params.finale === 'depot' || gen.params.finale === 'railgorge' || gen.params.finale === 'airhead' || gen.params.finale === 'railend') ? gen.params.finale : false, arenaN = noFin ? (gen.params.depotArena | gen.params.railArena | 0) : kit.arena; /* (a sea ending or an airfield ending: the winter's plan has no gorge) */
  const want = (segs.reduce((a, g) => a + g.n, 0) + arenaN) * CH;
  if (p.L !== want) { res.flags.push('length'); res.notes.push('plan ' + p.L + ' px, segments ' + want); }
  { const ca = gen && gen.params && gen.params.cityArena | 0, cg = gen && gen.params && gen.params.cityArenaGap | 0; if (ca && !(p.arena && p.arena.L === (ca - cg) * CH && p.arena.y0 === p.L + cg * CH)) { res.flags.push('arena'); res.notes.push('the arena plan is ' + (p.arena ? p.arena.L + ' px from ' + p.arena.y0 : 'missing') + ', wanted ' + (ca - cg) * CH + ' px from ' + (p.L + cg * CH)); } } /* (a generated arena: its own small plan, after the town; the temperate kit's after the old land's built-up stretches, cityArenaGap chunks of legacy ground) */
  let v; try { v = CG.validate(p); } catch (e) { res.flags.push('throw'); res.notes.push('validate throws: ' + String(e && e.message || e).slice(0, 90)); return res; }
  if (!v.pass) { res.flags.push('invalid'); const why = []; if (v.overlapPx) why.push('overlap ' + v.overlapPx); if (v.noFrontage) why.push('no frontage ' + v.noFrontage); if (v.tankReach !== 1) why.push('tank reach ' + v.tankReach.toFixed(3)); if (v.trainBlocked) why.push('trains blocked ' + v.trainBlocked); if (v.lanesBlocked) why.push('lanes blocked ' + v.lanesBlocked); if (v.onRoad) why.push('on road ' + v.onRoad); if (!why.length) why.push('churches, bridges or island'); res.notes.push('invalid: ' + why.join(', ')); }
  let y = 0; const rg = segs.map(g => { const r = { t: g.t, y0: y, y1: y + g.n * CH }; y = r.y1; return r; }); if (arenaN) rg.push({ t: '(arena)', y0: y, y1: y + arenaN * CH });
  const marks = kit.markers(p), out = new Set(), miss = new Set();
  const loopG = !!(gen && gen.params && (gen.params.variant || gen.params.autumn));
  for (const m of marks) if (!rg.some(r => r.t === m.t && m.y >= r.y0 - TOL && m.y < r.y1 + TOL)) { const r = rg.find(q => m.y >= q.y0 && m.y < q.y1); if (loopG && kit.loopOutside && kit.loopOutside(m, r)) continue; out.add(m.what + ' in ' + (r ? r.t : 'nothing')); }
  for (const r of rg) { const need = kit.needs[r.t]; if (need && !marks.some(m => m.what === need && m.y >= r.y0 - TOL && m.y < r.y1 + TOL)) miss.add(need + ' (' + r.t + ')'); }
  if (out.size) { res.flags.push('outside'); res.notes.push('outside: ' + [...out].join('; ')); }
  if (miss.size) { res.flags.push('missing'); res.notes.push('missing: ' + [...miss].join('; ')); }
  const ex = kit.extra(p, rg, noFin ? gen.params.finale : null); if (ex.length) { res.flags.push('preset'); res.notes.push('preset: ' + ex.join('; ')); }
  res.built = rg.filter(r => r.t !== '(arena)').map(r => ({ t: r.t, v: builtShare(p, r.y0, r.y1) }));
  res.stats = kit.stats ? kit.stats(p, rg.filter(r => r.t !== '(arena)')) : [];
  return res;
}
