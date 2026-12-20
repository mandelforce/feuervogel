/* FEUERVOGEL 89 settlement generator ("city lab"), version 1: the town core.
   Pure and deterministic: the same parameters and seed always give the same plan. No DOM, no game globals, so the lab page
   (tools/citylab.html), the Node test (tests/citygen.mjs) and later the game itself run this same file.

   How a town is built (best practice from procedural city work: streets first, buildings second; constraints first; density from a centre;
   landmarks by quota; nothing overlaps by construction; per-object random streams):
     1. fields     urbanisation U(y) and damage D(y) along the strip; lateral falloff from the main road so the town frays along its roads
     2. streets    the main road (arterial, tank route), horizontal cross streets, collectors parallel to the main road, local streets;
                   streets end in T-junctions on cross streets; widths by class (tanks need a 10 px carriageway)
     3. landmarks  market square at the densest point, the big church facing it, parish churches by quota and spacing, parks
     4. frontage   plots walk along every street in order of importance and claim space on an occupancy raster: detached houses with front
                   and back gardens at low U, terraces in between, closed perimeter blocks at high U; vacant lots are left on purpose
     5. interiors  what is left inside blocks becomes back gardens, paved courtyards (with sheds) or meadow; outside the town, fields
     6. dressing   trees, damage (damaged roofs, ruins, fires, craters), and slots: places for flak and artillery on lots, flat roofs,
                   squares, courtyards and parks
   The result is a plan: raster layers (kind and owner per pixel) plus lists (streets, buildings, trees, slots, ...). A renderer paints it in
   the game's pixel style (CityGen.paint); the game asks the same plan what is at a point (CityGen.typeAt).

   Coordinates: x 0..W-1 left to right, y 0..L-1 from the start of the town (bottom of the screen) upward, in pixels. */
(function (root) {
'use strict';

// ---------- pixel kinds (one per raster cell) ----------
const K = { NONE: 0, ROAD: 1, STREET: 2, WALK: 3, BLDG: 4, PLAZA: 5, FRONT: 6, GARDEN: 7, COURT: 8, PARK: 9, LOT: 10, CHYARD: 11, FIELD: 12, MEADOW: 13, RUBBLE: 14, WATER: 15, ORCHARD: 16, RIVER: 17, BRIDGE: 18, QUAY: 19, BANK: 20, TRACK: 21, WORKS: 22, RAIL: 23, RBRIDGE: 24, SEA: 25, BEACH: 26, TRENCH: 27, APRON: 28, ROCK: 29, RUNWAY: 30, DESERT: 31, SPOIL: 32, DITCH: 33, OASIS: 34, CLIFF: 35, WADI: 36, RAVINE: 37, BERM: 38, TURF: 39, WOOD: 40, CRAG: 41, LEDGE: 42, ICE: 43, SLOPE: 44, AROOF: 45, SURF: 46, RYARD: 47 };
const SPOIL_SAND = ['#8a7046', '#9a7e52', '#aa8e5e', '#b89b6a', '#c4a876'].map(h => [1, 3, 5].map(o => parseInt(h.slice(o, o + 2), 16))); /* (dug sand on the temperate shore's trench) */
// what the game's placement and spawn code calls each kind (its terrain-type vocabulary)
const TT = ['field', 'road', 'street', 'street', 'roof', 'yard', 'yard', 'grass', 'yard', 'park', 'yard', 'grass', 'field', 'grass', 'rubble', 'river', 'grass', 'river', 'bridge', 'street', 'sand', 'field', 'yard', 'rail', 'railbridge', 'sea', 'sand', 'mud', 'apron', 'sand', 'concrete', 'sand', 'sand', 'mud', 'grass', 'rock', 'sand', 'ravine', 'mud', 'grass', 'forest', 'rock', 'grass', 'ice', 'rock', 'roof', 'surf', 'ryard'];
const KIND_NAMES = Object.keys(K);

// ---------- presets ----------
// Every number that shapes a town lives here, so the lab can tune it and a level can pick a preset.
const PRESETS = {
  town: {
    label: 'Town core',
    W: 224, L: 1800,
    density: [[0, 0.04], [0.16, 0.28], [0.38, 0.66], [0.58, 1], [0.8, 0.86], [1, 0.6]], // [share of L, U]
    damage: 0.25, // damage at the densest point; scales the curve below
    damageCurve: [[0, 0], [0.5, 0.6], [1, 1]],
    road: null, // null: drawn from the seed; or { c, amp, fr, ph }
    coreBase: 26, coreGrow: 150, fray: 46, // lateral town width: core half-width = coreBase + coreGrow * U^1.4, then a fray zone
    crossSpacing: [150, 46], // cross street spacing at U 0 and U 1
    crossMinU: 0.22, crossEndU: 0.3, stagger: 10,
    quarterLen: [220, 420], fieldLanesU: 0.6, gridChance: 0.65, gridTilt: [0.02, 0.32], gridTiltBias: 2.2, followSkew: 0.08, followJog: 0.1, blockScale: [0.8, 1.25], crossMinGap: 26, minBlockDepth: 30, // quarters (2a'')
    collectorOffset: [70, 56], collectorMinU: 0.5, outerLocalMinU: 0.7, outerLocalChance: 0.72, blockMergeChance: 0.08,
    widths: { arterialLow: 9, arterialHigh: 18, collector: 12, local: 7, carriage: 10 },
    houses: { detached: [0.3], terraceTo: 0.62 },
    lotChance: 0.05, lotChanceDamage: 0.08,
    squares: true, cathedral: true, parishSpacing: 560, parishMinU: 0.45, parkSpacing: 700,
    trees: 1,
    // step 2: the old town inside a ring boulevard, roundabouts with diagonal avenues, and the city's public buildings
    oldTown: { rx: [62, 82], ry: [104, 138], ring: 14, lane: 6, belt: [10, 15], minU: 0.75 },
    stars: 1, star: { ro: 17, ri: 8, rays: true },
    civic: { townHall: true, government: true, domedHall: true, store: true, gasworks: true },
    railway: true, harbour: false, // a railway line along the town's edge with a station; a harbour district on a river bank (river presets)
    industry: 0.2, industryMaxU: 0.75, power: false, farms: 0, // industrial quarters (chance per quarter), a power station, courtyard farmsteads
    slots: { flakSpacing: 44, artySpacing: 72, flakPer300: 2.2, artyPer300: 1.1 },
  },
};
// River town: the town core with a river across it at the denser end, quays and riverside streets in town, natural banks outside,
// an old-town island on the main road reached by two bridges, and one more bridge for a collector.
PRESETS.river = Object.assign({}, PRESETS.town, { harbour: true, label: 'River town', river: { at: 0.62, width: 28, amp: 6, island: true, rx: 42, ry: 16, channel: 11 } }); // a long, slim island along the current
// Two rivers: the river town plus a narrower second river (a tributary, no island) further along
// A village (Angerdorf): the main road splits round a round green with the church and a pond; courtyard farmsteads along the roads,
// fields all round, farm tracks; no old town, no public buildings, no railway
PRESETS.village = Object.assign({}, PRESETS.town, { label: 'Village', L: 1200,
  density: [[0, 0.02], [0.25, 0.14], [0.45, 0.36], [0.62, 0.4], [0.8, 0.22], [1, 0.03]], damage: 0.15, coreBase: 18, coreGrow: 90, fray: 34,
  crossSpacing: [150, 90], crossMinU: 0.2, squares: false, cathedral: false, parishMinU: 2, parkSpacing: 1e9, lotChance: 0.02,
  oldTown: { green: true, round: true, rx: [42, 48], rxMin: 36, ry: [42, 48], ring: 10, lane: 6, belt: [0, 0], minU: 0.25 },
  stars: 0, civic: {}, railway: false, harbour: false, industry: 0, farms: 0.62, houses: { detached: [0.45], terraceTo: 0.8 } });
// A crossroads village (Haufendorf at a crossing): a second main road crosses the strip, the village grows along both roads, and its centre
// at the crossing has a square with a lime tree and a well, the church and the inn
PRESETS.crossroads = Object.assign({}, PRESETS.village, { label: 'Crossroads village', oldTown: null, crossroads: { w: 10 }, villageCentre: true, farms: 0.55 });
// A port city: the sea along one side, the town inland of the waterfront street, an old town, and a huge harbour along a long stretch of the
// coast (breakwaters and lighthouses, finger piers with ships, a U-boat bunker, a shipyard, warehouses and the harbour railway); beaches elsewhere
PRESETS.port = Object.assign({}, PRESETS.town, { label: 'Port city', density: [[0, 0.04], [0.2, 0.3], [0.45, 0.7], [0.62, 1], [0.8, 0.95], [1, 0.9]],
  coast: { mode: 'mix', land: 0.67, amp: 8, end: 0.8, side: [0.16, 0.22], harbour: [0.32, 0.4], pier: [26, 40], channel: 28 }, harbour: false, rivers: null, river: null, industry: 0.12,
  oldTown: Object.assign({}, PRESETS.town.oldTown, { rx: [34, 42], rxMin: 30, ry: [96, 124], minU: 0.6 }), collectorOffset: [58, 46], stationRoom: 64 });
// A south port: the same, mirrored along the strip: the level begins over the sea and the town starts at a quay near the south end
PRESETS.portSouth = Object.assign({}, PRESETS.port, { label: 'South port', density: [[0, 0.9], [0.2, 1], [0.38, 0.95], [0.55, 0.7], [0.8, 0.3], [1, 0.04]], coast: Object.assign({}, PRESETS.port.coast, { end: 0.2, dir: -1 }) });
// A beach landing: the level begins over the sea; a curving beach with obstacles and wire, the Atlantic Wall in the dunes (casemates, pillboxes,
// Tobruk pits, a trench), beach exits closed by anti-tank walls and dragon's teeth, a coastal battery with radar behind the coastal road, and
// bocage (small fields in thick hedgerows) with villages and farmsteads inland
PRESETS.beach = Object.assign({}, PRESETS.town, { label: 'Beach landing', L: 1600, density: [[0, 0], [0.2, 0.04], [0.34, 0.22], [0.55, 0.48], [0.75, 0.6], [1, 0.42]], damage: 0.35,
  coast: { mode: 'beach', dir: -1, end: 0.18, land: 0.67, amp: 12, beach: [52, 64], dune: 28, pier: [26, 40] }, oldTown: null, harbour: false, railway: false, industry: 0, bocage: true, stars: 0,
  civic: {}, cathedral: false, farms: 0.4, houses: { detached: [0.42], terraceTo: 0.75 } });
// Islands (Enigma Run level 1): open sea with a chain of small islands (rocky gun islets with flak and turrets, islets with a few houses on a lane
// and sometimes a lighthouse, tiny farms with a paddock of cows and a field), then one large island: a village (the village preset, clipped to
// the shore) with its green, pond and farmsteads, then fields with a small wood, a pond and a paddock, then an airbase (runway along the strip,
// taxiway, apron with hangars, control tower, fuel dump, blast pens, gun pits), a jetty where the road meets the shore. A lane stays open for warships.
PRESETS.islands = Object.assign({}, PRESETS.town, { label: 'Islands', L: 1792, density: [[0, 0], [1, 0]], damage: 0, chain: [0.33, 0.56], big: [0.565, 0.935], bigW: 186,
  isles: [5, 7], isleR: [[34, 42], [16, 30]], lane: 44, /* islets: how many, the radius of the two largest and of the others */ villageL: 290, gapL: 72, oldTown: null, railway: false, harbour: false, civic: {} });
// Archipelago (the Daily Sortie's archipelago days, every climate): mostly open sea, a few bands of islets far apart (P.sparse: fewer islets per band),
// no large island; the climate gives the look (the desert's sand and flat roofs, the forest's rocky shores and dark greens, the winter's snow and shore ice,
// the city's built-up islets). The segment list is a typical day's.
{ const segs = [['open_sea', 4], ['island_chain', 5], ['open_sea', 5], ['island_fortress', 5], ['open_sea', 4], ['island_archipelago', 6], ['open_sea', 5], ['island_lagoon', 8], ['open_sea', 3]].map(([t, n]) => ({ t, n }));
  const A = (label, climate) => Object.assign({}, PRESETS.islands, { label, builder: 'islands', segs, opener: true, sparse: 1, climate });
  PRESETS.archipelago = A('Archipelago (temperate)', 'temperate'); PRESETS.archipelagoDesert = A('Archipelago (desert)', 'desert'); PRESETS.archipelagoForest = A('Archipelago (forest)', 'forest');
  PRESETS.archipelagoWinter = A('Archipelago (winter)', 'winter'); PRESETS.archipelagoCity = A('Archipelago (city)', 'city'); }
// A coastal city with only the side harbour (the sea along one side the whole way)
// Enigma Run level 3, The Long Night: the whole level as one plan (58 chunks of 64 px). The fortified beach, the power works with a pylon line
// over the farmland, the small burning town, the searchlight airbase, the deciduous forest, light industry, the rail corridor and the
// marshalling yard, whose tracks run on into the boss arena. Shares of the length per segment: 0-3, 3-11, 11-19, 19-24, 24-31, 31-37,
// 37-44, 44-51, 51-58 chunks. Painted at night (paint opts.night).
{ const c = n => n / 58; PRESETS.longNight = Object.assign({}, PRESETS.beach, { label: 'The Long Night (level 3)', L: 3712, railway: true, railSide: -1, searchlights: true,
  coast: Object.assign({}, PRESETS.beach.coast, { end: 0.021 }),
  density: [[0, 0.1], [c(2), 0.15], [c(5), 0.5], [c(9), 0.55], [c(12), 0.08], [c(17), 0.05], [c(20.5), 0.55], [c(22.5), 0.6], [c(25), 0.12], [c(30), 0.08], [c(34), 0.02], [c(38.5), 0.62], [c(42.5), 0.66], [c(46), 0.08], [c(52), 0.15], [1, 0.2]],
  damage: 1, damageCurve: [[0, 0.3], [c(8), 0.35], [c(15), 0.1], [c(19.5), 0.6], [c(21.5), 0.9], [c(24.5), 0.5], [c(28), 0.3], [c(40), 0.3], [c(55), 0.4], [1, 0.4]],
  industryAt: [[c(3), c(11)], [c(37), c(44)]], powerAt: [c(3), c(11)], power: true, pylons: { to: c(19) }, industry: 0,
  airbase: { at: [c(24), c(31)] }, forestAt: [c(31), c(37)], railCorridor: { at: [c(44), c(51)] }, yard: { at: [c(51), 1] }, farms: 0.3 }); }
PRESETS.coast = Object.assign({}, PRESETS.port, { label: 'Coastal city', density: PRESETS.town.density, coast: Object.assign({}, PRESETS.port.coast, { mode: 'side' }) });
// An industrial estate: industrial quarters with wide service roads, halls, tank farms, coal yards and a power station; workers' terraces between
PRESETS.industrial = Object.assign({}, PRESETS.town, { label: 'Industrial estate', L: 1800,
  density: [[0, 0.05], [0.15, 0.4], [0.5, 0.62], [0.85, 0.58], [1, 0.3]], damage: 0.3, squares: false, cathedral: false, parishSpacing: 900,
  oldTown: null, stars: 0, civic: { gasworks: true }, railway: true, harbour: false, industry: 0.8, industryMaxU: 1, power: true });
// The desert (Enigma Run level 2, P.climate 'desert'; see desertize): a port with its commercial harbour at the south end and the east side
// harbour opening into it, a beach town along the shore past it (a wide beach, a promenade with palms, bathing huts and a pleasure pier),
// plastered houses with flat roofs, a whitewashed domed hall in the church's place, date palms, irrigated plots and open desert beyond
PRESETS.portDesert = Object.assign({}, PRESETS.portSouth, { label: 'Desert port and beach town', L: 1000, climate: 'desert', wear: 0.55, wearMix: 0.25, damage: 0.6, damageCurve: [[0, 0.6], [0.3, 0.75], [0.5, 1], [0.75, 0.5], [1, 0.2]], portDensity: 0.5, stars: 0, civic: { store: true },
  density: [[0, 0.8], [0.25, 0.85], [0.45, 0.45], [0.7, 0.3], [1, 0.05]],
  coast: Object.assign({}, PRESETS.portSouth.coast, { mode: 'corner', cs: 1, openSide: true, end: 0.12, side: [0.2, 0.24], beachRun: 300, beachW: 24, prom: 7, pleasurePier: 44, war: true }) }); // at war (owner mockup E); port density middle (portDensity 0.5) for level 2
// A desert village: the village preset's plan in the desert: courtyard farmsteads with flat roofs, the domed hall and a well on the green, palm groves
PRESETS.villageDesert = Object.assign({}, PRESETS.village, { label: 'Desert village', climate: 'desert', wear: 0.55, wearMix: 0.3, damage: 0.1 });
// The desert's open land (desertLand): an oasis village of each size, a held one, and a strongpoint in the open (owner mockups G, H, I, D2, D3)
PRESETS.oasis = Object.assign({}, PRESETS.town, { label: 'Oasis village', builder: 'desert', climate: 'desert', wear: 0.55, mixVillage: 0.35, L: 640, damage: 0.2, features: [{ kind: 'oasis', at: 0.5, size: 'medium' }] });
PRESETS.oasisSmall = Object.assign({}, PRESETS.oasis, { label: 'Oasis hamlet (small)', damage: 0.07, features: [{ kind: 'oasis', at: 0.5, size: 'small' }] });
PRESETS.oasisLarge = Object.assign({}, PRESETS.oasis, { label: 'Oasis town (large)', damage: 0.42, features: [{ kind: 'oasis', at: 0.5, size: 'large' }] });
PRESETS.oasisHeld = Object.assign({}, PRESETS.oasis, { label: 'Oasis village, held', features: [{ kind: 'oasis', at: 0.58, size: 'medium', held: true }] });
PRESETS.desertPost = Object.assign({}, PRESETS.oasis, { label: 'Strongpoint in the desert', damage: 0.1, features: [{ kind: 'post', at: 0.5 }] });
// the rest of level 2 (owner mockups V, P, J, A), each with the railway straight down the strip (x 74, inside the pass's gorge)
// Enigma Run level 2 as one plan (sandSea): the sortie's segment sequence, scaled to 56 chunks (the lab shows it at the level's length)
PRESETS.sandSea = Object.assign({}, PRESETS.oasis, { label: 'Level 2, Sea of Sand (whole level)', builder: 'sandSea', L: 4608, portDensity: 0.5,
  segs: [{ t: 'harbour_commercial', n: 6 }, { t: 'beach_town', n: 5 }, { t: 'valley', n: 11 }, { t: 'village', n: 6 }, { t: 'station_junction', n: 9 }, { t: 'desert_open', n: 6 }, { t: 'airbase_desert', n: 9 }, { t: 'pass', n: 11 }, { t: 'desert_open', n: 9 }] }); // (72 chunks, as the game scales its 48 weights)
PRESETS.sandSea.label = 'Level 2, Sea of Sand (whole level, the new look)'; PRESETS.sandSea.mixPort = 0.2; PRESETS.sandSea.mixVillage = 0.25; // (the new look is the level's own: Campaign-shaded houses, one old village, a few old houses elsewhere)
PRESETS.sandSeaAged = Object.assign({}, PRESETS.sandSea, { label: 'Level 2, the new look (same as the level)' });
PRESETS.sandSeaClassic = Object.assign({}, PRESETS.sandSea, { label: 'Level 2, the old look (clean plaster cubes)', wear: 0 });
PRESETS.desertValley = Object.assign({}, PRESETS.oasis, { label: 'Valley with oil field and wadi', rail: { x: 74 }, features: [{ kind: 'valley', at0: 0.08, at1: 0.92 }] });
PRESETS.desertPass = Object.assign({}, PRESETS.oasis, { label: 'Fortified pass with viaduct', L: 700, rail: { x: 74 }, features: [{ kind: 'pass', at0: 0.06, at1: 0.94 }] });
PRESETS.desertJunction = Object.assign({}, PRESETS.oasis, { label: 'Railway junction', rail: { x: 74 }, features: [{ kind: 'junction', at0: 0.05, at1: 0.95 }] });
PRESETS.desertAirbase = Object.assign({}, PRESETS.oasis, { label: 'Desert airbase', rail: { x: 74 }, features: [{ kind: 'airbase', at0: 0.05, at1: 0.95 }] });
// The aged desert (P.wear 0..1; 0 is the clean look every plan above keeps): old plaster, cracks, patches of bare mud brick, rain stains, lean-tos, tarps and
// washing on the roofs, packed earth round the walls, kitchen gardens, weeds and dry grass. Three village characters, each with its own share of the wear.
PRESETS.oasisAged = Object.assign({}, PRESETS.oasis, { label: 'Oasis village, lived in (aged)', wear: 0.55, mixVillage: 0.6, features: [{ kind: 'oasis', at: 0.5, size: 'medium' }] });
PRESETS.roadsideHamlet = Object.assign({}, PRESETS.oasis, { label: 'Roadside hamlet (aged)', wear: 0.6, mixVillage: 0.5, L: 560, damage: 0.12, features: [{ kind: 'roadside', at: 0.5 }] });
PRESETS.oldVillage = Object.assign({}, PRESETS.oasis, { label: 'Old village, half abandoned (aged)', wear: 0.9, mixVillage: 1, damage: 0.5, features: [{ kind: 'oasis', at: 0.5, size: 'medium', style: 'old' }] });
// The Iron Forest (Enigma Run level 4; builder 'forest', climate 'forest'): the high cliff coast with the forest on its plateau, and the conifer forest
PRESETS.cliffCoast = Object.assign({}, PRESETS.town, { label: 'Iron Forest: high cliff coast', builder: 'forest', climate: 'forest', L: 900, damage: 0, density: [[0, 0], [1, 0]],
  features: [{ kind: 'cliffs', at0: 0, at1: 0.3 }, { kind: 'conifer', at0: 0.3, at1: 1, rides: 1, plantations: 1, clearings: 1 }] });
PRESETS.ironForest = Object.assign({}, PRESETS.cliffCoast, { label: 'Level 4, The Iron Forest (whole level)', L: 3840, roadEnd: 112, segs: [{ t: 'beach_cliff', n: 3 }, { t: 'forest_conifer', n: 9 }, { t: 'forest_fortified', n: 8 }, { t: 'clearing_village', n: 5 }, { t: 'airbase_forest_hidden', n: 7 }, { t: 'forest_fortified', n: 8 }, { t: 'forest_conifer', n: 6 }, { t: 'valley', n: 7 }, { t: 'farmland_approach', n: 7 }] });
PRESETS.coniferForest = Object.assign({}, PRESETS.cliffCoast, { label: 'Iron Forest: conifer forest', L: 1280, features: [{ kind: 'conifer', at0: 0, at1: 1, roads: 2, rides: 3, plantations: 3, clearings: 2, cuts: 2 }] });
// The Winter Line (Enigma Run level 5, P.climate 'winter'; see winterize): snow on the land and the roofs, frozen rivers and ponds, leafless trees.
// frozenSea: a 'shore' coast (a natural shoreline across the south, shingle, a coast road behind it) whose sea freezes over (freezeSea), with
// farmland and a few farms behind it. portWinter: a side harbour in a bay (the coast swings in from beyond the strip and out again), open water
// with ice only along the quays (owner). villageWinter: the village under snow.
PRESETS.frozenSea = Object.assign({}, PRESETS.village, { label: 'Winter Line: frozen sea and shore', L: 640, climate: 'winter', damage: 0, oldTown: null, farms: 0.5,
  density: [[0, 0.02], [0.5, 0.05], [1, 0.12]], coast: { mode: 'shore', dir: -1, end: 0.42, land: 0.67, amp: 9, beach: [7, 11], dune: 0, pier: [26, 40] } });
PRESETS.portWinter = Object.assign({}, PRESETS.coast, { label: 'Winter Line: harbour in a bay', L: 1000, climate: 'winter', damage: 0.3, damageCurve: [[0, 0.5], [0.4, 1], [1, 0.3]],
  density: [[0, 0.06], [0.2, 0.3], [0.45, 0.42], [0.7, 0.25], [1, 0.05]], oldTown: null, stars: 0, civic: { store: true }, railway: false, industry: 0,
  coast: Object.assign({}, PRESETS.coast.coast, { mode: 'side', cs: 1, at: [0.2, 0.56], bay: 60 }) });
PRESETS.villageWinter = Object.assign({}, PRESETS.village, { label: 'Winter Line: village under snow', climate: 'winter' });
// The mountain village (winterLand): a valley between snowy mountains, the village on its floor (owner: special to the snow level, no village green).
PRESETS.mountainVillage = Object.assign({}, PRESETS.town, { label: 'Winter Line: mountain village', builder: 'winterLand', climate: 'winter', L: 520, damage: 0, density: [[0, 0], [1, 0]], rise: 90,
  features: [{ kind: 'village', at0: 0.22, at1: 0.92 }] });
// Enigma Run level 5 as one plan (winterLine; params.segs: the sortie's segments, { t, n } in chunks of 64 px): the frozen sea to its shore at the end of
// open_sea_ice, the harbour in its bay (the side coast swings in only well past the shore, so the frozen sea and the harbour never meet), the
// farmland (a town plan), then the mountains rise and the mountain village lies in their valley (winterLand, joined on top). (Step 1: up to the village.)
PRESETS.winterLine = Object.assign({}, PRESETS.villageWinter, { label: 'Level 5, The Winter Line (whole level)', builder: 'winterLine', L: 5376,
  segs: [{ t: 'open_sea_ice', n: 18 }, { t: 'harbour_winter', n: 5 }, { t: 'farmland_winter', n: 8 }, { t: 'village', n: 5 }, { t: 'lake_valley', n: 7 }, { t: 'station_winter', n: 9 }, { t: 'airbase_snow', n: 7 }, { t: 'forest_conifer', n: 7 }, { t: 'pass', n: 7 }, { t: 'farmland_winter', n: 11 }] });
// Mockup (owner, options 3 and 2): level 5 with the finale over the gorge onto the frozen lake, the boss's yard on the ice (48 chunks of arena: the boss fight scrolls on)
PRESETS.winterFinale = Object.assign({}, PRESETS.winterLine, { label: 'Level 5 mockup: viaduct over a gorge, the yard on the frozen lake', finale: 'iceYard', arena: 48, L: 8448 });
// Level 5 with its finale (owner: option 1): the two lines run on into a deep gorge, one double-track hillside viaduct on each wall, the chasm
// between them, avalanche galleries, tunnel spurs, cornices and the supply trains' bridge (48 chunks of arena: the boss fight scrolls on)
PRESETS.winterGorge = Object.assign({}, PRESETS.winterLine, { label: 'Level 5: the gorge finale (two hillside viaducts)', finale: 'gorge', arena: 48, L: 8448 });
PRESETS.rivers = Object.assign({}, PRESETS.river, { label: 'Two rivers', rivers: [PRESETS.river.river, { at: 0.86, width: 20, amp: 9, island: false, rx: 0, ry: 0, channel: 0 }] });

// ---------- deterministic randomness ----------
function h32(a, b) { let h = Math.imul((a | 0) ^ 0x7F4A7C15, 0x9E3779B1) ^ Math.imul(((b | 0) + 0x165667B1) | 0, 0x85EBCA6B); h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 12; h = Math.imul(h, 0x297A2D39); h ^= h >>> 15; return h >>> 0; }
// tags: one random stream per kind of decision, so changing one part of the generator does not reshuffle the others
const T = { ROAD: 1, CROSS: 2, COL: 3, LOC: 4, BLD: 5, SQ: 6, CH: 7, PARK: 8, LOT: 9, TREE: 10, DMG: 11, SLOT: 12, INT: 13, SHED: 14, CRATER: 15, ROOF: 16, QTR: 17, OLD: 18, STAR: 19, CIV: 20, HB: 21, RAIL: 22, SEA: 23, ISLE: 24 };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function curve(pts, f) { // piecewise linear through [x, y] points
  if (f <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (f <= pts[i][0]) { const a = pts[i - 1], b = pts[i]; return a[1] + (b[1] - a[1]) * (f - a[0]) / (b[0] - a[0] || 1); }
  return pts[pts.length - 1][1];
}

// ---------- the generator ----------
function generate(opts) {
  const P = Object.assign({}, PRESETS[opts.preset || 'town'], opts.params || {});
  if (P.portDensity !== undefined) P.density = P.density.map(([f, v]) => [f, v * (0.5 + 0.5 * clamp(P.portDensity, 0, 1))]); // a port's density: 0 sparse (half the preset's U), 0.5 middle, 1 the preset's own
  const seed = opts.seed | 0, W = P.W, L = P.L | 0;
  const rnd = (tag, i, j = 0) => h32(h32(seed, tag), h32(i | 0, j | 0)) / 4294967296;
  const noise1 = (tag, t) => { const i = Math.floor(t), f = t - i, a = rnd(tag, i), b = rnd(tag, i + 1); return a + (b - a) * f * f * (3 - 2 * f); };

  const N = W * L, Kr = new Uint8Array(N), Br = new Int32Array(N).fill(-1);
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()), stage = {}; let tLap = now();
  const lap = name => { if (name === 'setup') { tLap = now(); } const t = now(); stage[name] = +(t - tLap).toFixed(2); tLap = t; }; // time per stage, shown in the lab
  const plan = { v: 1, tunnels: [], seed, preset: opts.preset || 'town', W, L, P, K: Kr, B: Br, U: new Float32Array(L), D: new Float32Array(L), mx: new Float32Array(L), aw: new Float32Array(L),
    streets: [], items: [], trees: [], slots: [], craters: [], fires: [], squares: [], churches: [], parks: [], lots: [], bridges: [], boats: [], stage };

  // 0. the coast (port presets). Three forms: 'side' (the sea along one side of the strip, the harbour along its quay), 'end' (the town ends
  // at a straight quay across the strip near its far end and the sea lies beyond: a horizontal harbour) and 'corner' (both: the side coast
  // appears in the last stretch before the end quay, and its side harbour opens into the horizontal one). xs: the side coastline per row
  // (beyond the strip where there is none), wf: the side waterfront street's line; yC: the end quay's y, wfH: the end waterfront street's y.
  let CO = null;
  if (P.coast) { const c0 = P.coast, mode = c0.mode === 'mix' ? (rnd(T.SEA, 9) < 0.5 ? 'end' : 'corner') : (c0.mode || 'side');
    const cs = c0.cs || (rnd(T.SEA, 1) < 0.5 ? 1 : -1), /* cs: the side the sea lies on (+1 east), random unless given */ qx = cs > 0 ? W * c0.land : W * (1 - c0.land), ph = rnd(T.SEA, 2) * 6.283, ph2 = rnd(T.SEA, 3) * 6.283, out = cs > 0 ? W + 40 : -40;
    const hd = c0.dir || 1, yC = mode === 'side' ? null : Math.round(L * c0.end), ycol = new Float32Array(W).fill(yC === null ? NaN : yC);
    let wfH = yC === null ? (hd > 0 ? Infinity : -Infinity) : yC - hd * 34, beachD = 0, duneD = 0;
    if (mode === 'beach' || mode === 'shore') { beachD = Math.round(lerp(c0.beach[0], c0.beach[1], rnd(T.SEA, 10))); duneD = c0.dune; const pb = rnd(T.SEA, 11) * 6.283, pb2 = rnd(T.SEA, 12) * 6.283; let far = hd > 0 ? 1e9 : -1e9; // a natural shoreline, gently curving
      for (let x = 0; x < W; x++) { ycol[x] = yC + c0.amp * Math.sin(x * 0.026 + pb) + 4 * Math.sin(x * 0.083 + pb2); far = hd > 0 ? Math.min(far, ycol[x]) : Math.max(far, ycol[x]); }
      wfH = Math.round(far - hd * (beachD + duneD + 6)); } // the coastal road behind the dunes // hd: +1 the sea beyond the end quay is north, -1 south
    let hy0 = null, hy1 = null, from = 0;
    if (mode === 'side' && !c0.at) { const hl = Math.round(L * lerp(c0.harbour[0], c0.harbour[1], rnd(T.SEA, 4))); hy0 = Math.round(clamp(L * (0.5 + (rnd(T.SEA, 5) - 0.5) * 0.2) - hl / 2, 120, L - hl - 120)); hy1 = hy0 + hl; }
    if (c0.at && (mode === 'side' || mode === 'shore')) { hy0 = Math.round(L * c0.at[0]); hy1 = Math.round(L * c0.at[1]); } // at: the side harbour's place, as shares of the length ('shore': the natural shore across the south, a side harbour in a bay further on)
    if (mode === 'corner') { const hl = Math.round(L * lerp(c0.side[0], c0.side[1], rnd(T.SEA, 4))); const run = c0.beachRun || 170; if (hd > 0) { hy1 = yC - 2; hy0 = hy1 - hl; from = hy0 - run; } else { hy0 = yC + 2; hy1 = hy0 + hl; from = hy1 + run; } } // beachRun: a beach town along the side coast past the harbour // the side coast begins well before its harbour
    const xs = new Float32Array(L), wf = new Float32Array(L);
    for (let y = 0; y < L; y++) { const nat = qx + cs * (c0.amp * Math.sin(y * 0.004 + ph) + 4 * Math.sin(y * 0.013 + ph2) + 6), b = hy0 === null ? 0 : smooth(hy0 - 50, hy0 - 10, y) * (1 - smooth(hy1 + 10, hy1 + 50, y));
      const pastH = mode === 'corner' && (hd > 0 ? y > hy1 : y < hy0); let x = lerp(nat, qx, pastH ? 1 : b); if (mode === 'end' || mode === 'beach' || (mode === 'shore' && hy0 === null)) x = out; if (c0.bay != null && hy0 !== null) x = lerp(out, x, smooth(hy0 - c0.bay - 70, hy0 - c0.bay, y) * (1 - smooth(hy1 + c0.bay, hy1 + c0.bay + 70, y))); /* bay: the side coast swings in bay px before the harbour and out again after it */ if (mode === 'corner') x = lerp(out, x, hd > 0 ? smooth(from - 70, from, y) : 1 - smooth(from, from + 70, y)); // in a corner the coast swings in from the strip's side
      xs[y] = x; wf[y] = x - cs * lerp(c0.beachRun ? (c0.beachW || 16) + 6 + (c0.prom || 0) : 16, 42, pastH ? 1 : b); } // (a beach town: a wider beach and a promenade between it and the street) // the quayside behind a harbour is 30 px deep, the beach elsewhere 9
    CO = { mode, cs, hd, qx, xs, wf, hy0, hy1, yC, ycol, wfH, beachD, duneD, from, side: mode !== 'end' && mode !== 'beach' }; plan.coast = CO;
    if (c0.beachRun && mode === 'corner') CO.bt = hd < 0 ? { y0: hy1 + 50, y1: from - 10 } : { y0: from + 10, y1: hy0 - 50 }; } // the beach town's stretch of shore
  const past = (y, m) => !!CO && (CO.hd > 0 ? y > CO.wfH - m : y < CO.wfH + m); // beyond the end waterfront street (towards the end quay), with a margin
  const sideSea = (x, y, m) => !!CO && CO.cs * (x - CO.wf[clamp(Math.round(y), 0, L - 1)]) > -m; // beyond the side waterfront street
  const seaSide = (x, y, m) => sideSea(x, y, m) || past(y, m); // ... or beyond the end waterfront street
  const isSea = (x, y) => !!CO && (CO.cs * (x - CO.xs[clamp(Math.round(y), 0, L - 1)]) >= 0 || (CO.yC !== null && (CO.hd > 0 ? y >= CO.ycol[clamp(Math.round(x), 0, W - 1)] : y <= CO.ycol[clamp(Math.round(x), 0, W - 1)])));
  // 1. fields
  const road = P.road || CO && CO.side && { c: CO.cs > 0 ? CO.qx * 0.6 : W - (W - CO.qx) * 0.6, amp: 6 + rnd(T.ROAD, 2) * 8, fr: 0.0026 + rnd(T.ROAD, 3) * 0.0034, ph: rnd(T.ROAD, 4) * 6.283 } || { c: 82 + rnd(T.ROAD, 1) * 60, amp: 18 + rnd(T.ROAD, 2) * 26, fr: 0.0026 + rnd(T.ROAD, 3) * 0.0034, ph: rnd(T.ROAD, 4) * 6.283 };
  const edgeW = new Float32Array(L); // how far the main road has swung to the strip's far edge (rail corridor, yard, airbase)
  for (let y = 0; y < L; y++) {
    plan.U[y] = clamp(curve(P.density, y / (L - 1)), 0, 1);
    plan.D[y] = clamp(curve(P.damageCurve, y / (L - 1)) * P.damage * (0.4 + 0.6 * plan.U[y]) / 0.6, 0, 1);
    plan.mx[y] = clamp(road.c + road.amp * Math.sin(y * road.fr + road.ph) + 2.5 * Math.sin(y * 0.021 + road.ph), 34, W - 34);
    if (P.stationAt) plan.mx[y] = lerp(plan.mx[y], W / 2 + 5 * Math.sin(y * 0.011), smooth(L * P.stationAt[0] - 260, L * P.stationAt[0] - 20, y)); // room for the station either side: the road swings to the middle
    { let wE = 0; if (P.railCorridor || P.yard) { const yS = P.railCorridor ? L * P.railCorridor.at[0] - 200 : L * P.yard.at[0] - 640; wE = smooth(yS - 300, yS - 40, y); } // the corridor's junction and the yard take the strip to its end
      if (P.airbase) { const a = L * P.airbase.at[0], b = L * P.airbase.at[1]; wE = Math.max(wE, smooth(a - 300, a - 40, y) * (1 - smooth(b + 40, b + 300, y))); } // the airbase takes it for a stretch
      edgeW[y] = wE; if (wE > 0) plan.mx[y] = lerp(plan.mx[y], ((P.railSide || -1) < 0 ? W - 17 : 16) + 2 * Math.sin(y * 0.013), wE); } // there the road keeps to the strip's far edge
    if (P.road0 != null && y < 200) plan.mx[y] = lerp(clamp(P.road0, 34, W - 34), plan.mx[y], smooth(0, 200, y)); // the game's road enters here: start where it is
    const u = plan.U[y]; plan.aw[y] = u < 0.35 ? P.widths.arterialLow : lerp(P.widths.arterialLow, P.widths.arterialHigh, smooth(0.35, 0.75, u));
  }
  const Uy = y => plan.U[clamp(y | 0, 0, L - 1)], Dy = y => plan.D[clamp(y | 0, 0, L - 1)], MX = y => plan.mx[clamp(y | 0, 0, L - 1)], AW = y => plan.aw[clamp(y | 0, 0, L - 1)];
  // urbanisation at a point: full inside the core around the main road, fading through the fray zone
  const uBase = (x, y) => { const U = Uy(y), cw = P.coreBase + P.coreGrow * Math.pow(U, 1.4), d = Math.abs(x - MX(y)); return U * clamp(1 - (d - cw) / P.fray, 0, 1); };
  // a crossroads village: a second main road crosses the strip at the densest point, and the village grows along it as well
  let XR = null;
  if (P.crossroads) { let yPk = 0; for (let y = 0; y < L; y++) if (plan.U[y] > plan.U[yPk] + 1e-6) yPk = y; yPk = clamp(yPk, 120, L - 120);
    const ph = rnd(T.STAR, 7) * 6.283, sl = (rnd(T.STAR, 8) - 0.5) * 0.16, x0 = MX(yPk);
    XR = { y: yPk, U: plan.U[yPk], yAt: x => yPk + sl * (x - x0) + 3 * (Math.sin(x * 0.028 + ph) - Math.sin(x0 * 0.028 + ph)), done: false }; plan.crossroads = XR; }
  const uAt = XR ? (x, y) => Math.max(uBase(x, y), XR.U * clamp(1 - (Math.abs(y - XR.yAt(clamp(x, 0, W - 1))) - 16) / 26, 0, 1) * (1 - 0.45 * Math.min(1, Math.abs(x - MX(XR.y)) / 110))) : uBase;
  plan.uAt = uAt;

  // raster helpers
  const idx = (x, y) => y * W + x;
  const inB = (x, y) => x >= 0 && x < W && y >= 0 && y < L;
  const free = (x, y) => inB(x, y) && Kr[idx(x, y)] === K.NONE;
  function rectFree(x0, y0, w, h, m = 0) {
    if (x0 - m < 0 || y0 - m < 0 || x0 + w + m > W || y0 + h + m > L) return false;
    for (let y = y0 - m; y < y0 + h + m; y++) { const r = y * W; for (let x = x0 - m; x < x0 + w + m; x++) if (Kr[r + x] !== K.NONE) return false; }
    return true;
  }
  function fill(x0, y0, w, h, k, id, onlyFree) {
    for (let y = Math.max(0, y0); y < Math.min(L, y0 + h); y++) { const r = y * W; for (let x = Math.max(0, x0); x < Math.min(W, x0 + w); x++) { const i = r + x; if (onlyFree && Kr[i] !== K.NONE) continue; Kr[i] = k; if (id !== undefined) Br[i] = id; } }
  }
  const addItem = it => { it.id = plan.items.length; plan.items.push(it); return it; };
  // the railway's mask: 1 ballast, 2 rail, 3 sleeper. It stays under level crossings and the train shed, so the painter can show the rails there.
  // the railway's mask: 1 ballast, 2 rail, 3 sleeper, 4 verge (the clear corridor beside the track), 5 bridge truss, 6 bridge deck
  const RM = plan.RM = new Uint8Array(N), rank = [0, 3, 5, 4, 1, 2, 3];
  function layTrack(xc, y) { const r1 = Math.round(xc - 1.5), r2 = r1 + 3;
    for (let x = r1 - 2; x <= r2 + 2; x++) { if (!inB(x, y)) continue; const i = idx(x, y), m = x === r1 || x === r2 ? 2 : (y % 3 === 0 && x >= r1 - 1 && x <= r2 + 1) ? 3 : 1;
      if (rank[m] > rank[RM[i]]) RM[i] = m; if (Kr[i] === K.NONE || Kr[i] === K.WORKS) { Kr[i] = K.RAIL; Br[i] = -1; } } }
  // a whole line, one row at a time (x per row, NaN where there is none). Rails as the game draws them: at -3 and +2 from the track's x, joined
  // across rows where the line runs on a slant; ballast and sleepers to 4 px, the corridor to 8 px; over water a deck with a truss each side
  function layLine(xs) {
    for (let y = 0; y < L; y++) { const xc = xs[y]; if (xc !== xc) continue; const xp = xs[y - 1] === xs[y - 1] && y > 0 ? xs[y - 1] : xc, xn = y < L - 1 && xs[y + 1] === xs[y + 1] ? xs[y + 1] : xc;
      const d = (xn - xp) / 2, sf = Math.sqrt(1 + d * d), rc = Math.round(xc), rp = Math.round(xp), rails = [[Math.min(rc, rp) - 3, Math.max(rc, rp) - 3], [Math.min(rc, rp) + 3, Math.max(rc, rp) + 3]];
      for (let x = Math.floor(xc - 8.6 * sf); x <= Math.ceil(xc + 8.6 * sf); x++) { if (!inB(x, y)) continue; const i = idx(x, y), dx = Math.abs(x + 0.5 - (xc + 0.5)) / sf, onRail = rails.some(r => x >= r[0] && x <= r[1]);
        const wet = Kr[i] === K.RIVER || Kr[i] === K.RBRIDGE;
        if (wet) { if (dx > 8.6) continue; const m = onRail ? 2 : dx <= 4 ? (y % 5 < 2 ? 3 : 6) : dx <= 7 ? 6 : 5; if (rank[m] >= rank[RM[i]] || Kr[i] === K.RIVER) RM[i] = m; Kr[i] = K.RBRIDGE; Br[i] = -1; continue; }
        if (dx > 8.2) continue; const m = onRail ? 2 : dx <= 4 ? (y % 5 < 2 ? 3 : 1) : 4;
        if (m === 4 && !(Kr[i] === K.NONE || Kr[i] === K.WORKS || Kr[i] === K.RAIL)) continue; // the corridor only on open ground
        if (rank[m] > rank[RM[i]]) RM[i] = m;
        if (Kr[i] === K.NONE || Kr[i] === K.WORKS || Kr[i] === K.BANK || (Kr[i] === K.QUAY && m !== 4)) { Kr[i] = K.RAIL; Br[i] = -1; } } } }
  function layTrackH(x, yc) { const r1 = Math.round(yc - 1.5), r2 = r1 + 3; // a track running along x, one column
    for (let y = r1 - 2; y <= r2 + 2; y++) { if (!inB(x, y)) continue; const i = idx(x, y), m = y === r1 || y === r2 ? 2 : (x % 3 === 0 && y >= r1 - 1 && y <= r2 + 1) ? 3 : 1;
      if (rank[m] > rank[RM[i]]) RM[i] = m; if (Kr[i] === K.NONE || Kr[i] === K.WORKS) { Kr[i] = K.RAIL; Br[i] = -1; } } }

  // the field strips' rows (heights 10 to 24 px, in groups that form field blocks): laid out first, because the lanes of the suburbs follow them
  const fRow = new Int32Array(L), fGrp = new Int32Array(L), rowEdges = [];
  { let y = 0, r = 0, g = 0, inG = 0, gLen = 3 + (rnd(T.INT, 902, 0) * 4 | 0);
    while (y < L) { const hgt = 10 + (rnd(T.INT, 901, r) * 14 | 0); for (let k = 0; k < hgt && y < L; k++, y++) { fRow[y] = r; fGrp[y] = g; } rowEdges.push(y); r++; if (++inG >= gLen) { inG = 0; g++; gLen = 3 + (rnd(T.INT, 902, g) * 4 | 0); } } }

  lap('setup');
  // 2. streets
  // a street: { cls: 'arterial' | 'collector' | 'local', axis: 'v' | 'h', tank, pts: [[x, y, w]] (v: one point per y; h: per x), y0, y1 | x0, x1, side }
  function paintV(st) { // x of the centre and width per row
    const pp = st.pts; for (let q = 0; q < pp.length; q++) { if (!pp[q][2]) continue; const [xc, y, w] = pp[q], dd = (pp[Math.min(q + 1, pp.length - 1)][0] - pp[Math.max(q - 1, 0)][0]) / Math.max(1, Math.min(q + 1, pp.length - 1) - Math.max(q - 1, 0)), sf = Math.sqrt(1 + dd * dd); // wider across a slanted row, so the street keeps its width
      const half = w / 2 * sf, car = (st.tank ? P.widths.carriage / 2 : Math.min(w / 2, 3.5)) * sf;
      for (let x = Math.floor(xc - half); x < Math.ceil(xc + half); x++) {
        if (!inB(x, y)) continue; const i = idx(x, y), cur = Kr[i], d = Math.abs(x + 0.5 - xc);
        if (cur === K.RBRIDGE) continue; // a rail bridge stays
        if (cur === K.RIVER || cur === K.BRIDGE) { Kr[i] = K.BRIDGE; Br[i] = -2 - st.id; continue; } // the deck of a bridge
        const k = d < car ? (st.tank ? K.ROAD : K.STREET) : K.WALK;
        if (cur === K.ROAD || (cur === K.STREET && k === K.WALK)) continue; Kr[i] = k; Br[i] = -2 - st.id;
      }
    }
  }
  function paintH(st) {
    const pp = st.pts; for (let q = 0; q < pp.length; q++) { const [x, yc, w] = pp[q], dd = (pp[Math.min(q + 1, pp.length - 1)][1] - pp[Math.max(q - 1, 0)][1]) / Math.max(1, Math.min(q + 1, pp.length - 1) - Math.max(q - 1, 0)), sf = Math.sqrt(1 + dd * dd);
      const half = w / 2 * sf, car = (st.tank ? P.widths.carriage / 2 : Math.min(w / 2, 3.5)) * sf;
      for (let y = Math.floor(yc - half); y < Math.ceil(yc + half); y++) {
        if (!inB(x, y)) continue; const i = idx(x, y), cur = Kr[i], d = Math.abs(y + 0.5 - yc);
        const k = d < car ? (st.tank ? K.ROAD : K.STREET) : K.WALK;
        if (cur === K.ROAD || cur === K.RBRIDGE || (cur === K.STREET && k === K.WALK)) continue; Kr[i] = k; Br[i] = -2 - st.id;
      }
    }
  }
  const addStreet = st => { st.id = plan.streets.length; plan.streets.push(st); return st; };

  // 2a. the main road, the whole length: the arterial and the tanks' main route
  { const pts = []; for (let y = 0; y < L; y++) pts.push([plan.mx[y], y, plan.aw[y]]); addStreet({ cls: 'arterial', axis: 'v', tank: true, pts, y0: 0, y1: L - 1 }); }

  // 2a0. the sea; the beach outside a harbour, the quayside ground inside one; the waterfront streets along the side shore (while in town) and
  // along the end quay (across the strip, joining the main road, which ends there)
  if (CO) { const cs = CO.cs;
    for (let y = 0; y < L; y++) { const hb = CO.hy0 !== null && y >= CO.hy0 - 30 && y <= CO.hy1 + 30;
      for (let x = 0; x < W; x++) { const i = idx(x, y); if (isSea(x, y)) { Kr[i] = K.SEA; continue; } if (CO.yC !== null && past(y, -6)) { if (CO.mode === 'beach' || CO.mode === 'shore') { Kr[i] = K.BEACH; if (Math.abs(y - CO.ycol[x]) > CO.beachD) Br[i] = -13; } else Kr[i] = K.WORKS; continue; } // the beach, then the dunes (-13)
        const d = cs * (x - CO.xs[y]), dw = cs * (x - CO.wf[y]);
        if (CO.bt && y >= CO.bt.y0 - 30 && y <= CO.bt.y1 + 30 && dw > 6 && dw <= 6 + (P.coast.prom || 0)) { Kr[i] = K.WALK; Br[i] = -15; continue; } // the beach town's promenade
        if (dw > (hb ? 7 : 6)) Kr[i] = hb && y >= CO.hy0 && y <= CO.hy1 ? K.WORKS : d > -3 && Uy(y) >= 0.55 && !CO.bt ? K.QUAY : K.BEACH; } } // a sea wall where the town is dense (a beach town keeps its sand)
    if (CO.side) { let y0, y1; const mid = (CO.hy0 + CO.hy1) >> 1; for (y0 = mid; y0 > 0 && uAt(CO.wf[y0], y0) >= 0.2; y0--); for (y1 = mid; y1 < L - 1 && uAt(CO.wf[y1], y1) >= 0.2; y1++);
      y0 = Math.max(0, Math.min(y0, CO.hy0 - 40)); y1 = Math.min(L - 1, Math.max(y1, CO.hy1 + 40)); if (CO.yC !== null) { if (CO.hd > 0) { y0 = Math.max(y0, CO.hy0 - 120); y1 = Math.round(CO.wfH); } else { y0 = Math.round(CO.wfH); y1 = Math.min(Math.max(y1, CO.bt ? CO.bt.y1 + 20 : 0), CO.bt ? CO.bt.y1 + 20 : CO.hy1 + 120); } }
      const pts = []; for (let y = y0; y <= y1; y++) if (cs * (CO.wf[y] - (cs > 0 ? W - 4 : 3)) < 0) pts.push([CO.wf[y], y, P.widths.collector]);
      if (pts.length > 30) CO.street = addStreet({ cls: 'collector', axis: 'v', tank: true, pts, y0: pts[0][1], y1: pts[pts.length - 1][1], side: cs, waterfront: true });
      if (CO.street && P.coast.bay != null) { const yA = CO.street.y0 + 6, xa = Math.round(MX(yA)), xb = Math.round(CO.wf[yA]), p2 = []; for (let x = Math.min(xa, xb); x <= Math.max(xa, xb); x++) p2.push([x, yA, P.widths.collector]); // a harbour in a bay: an access road from the main road to its waterfront street
        CO.access = addStreet({ cls: 'collector', axis: 'h', tank: true, pts: p2, yc: yA, side: cs, x0: p2[0][0], x1: p2[p2.length - 1][0], w: P.widths.collector }); } }
    if (CO.yC !== null) { const yH = Math.round(CO.wfH), xe = CO.side ? Math.round(CO.wf[yH]) : (cs > 0 ? W - 1 : 0), xa = cs > 0 ? 0 : W - 1, pts = [];
      for (let x = Math.min(xa, xe); x <= Math.max(xa, xe); x++) pts.push([x, yH, P.widths.collector]);
      CO.endStreet = addStreet({ cls: 'collector', axis: 'h', tank: true, pts, yc: yH, side: 1, x0: pts[0][0], x1: pts[pts.length - 1][0], w: P.widths.collector, waterfront: true });
      for (const p of plan.streets[0].pts) if (past(p[1], -1)) p[2] = 0;
      if (CO.mode === 'beach') { CO.exits = []; const xm = Math.round(MX(yH)), xs2 = [xm]; for (const f of [0.18, 0.5, 0.82]) { const x = Math.round(W * f + (rnd(T.SEA, 20, f * 10) - 0.5) * 20); if (xs2.every(o => Math.abs(o - x) > 60) && x > 20 && x < W - 21) xs2.push(x); }
        for (const x of xs2.slice(0, 3)) { const yEnd = Math.round(CO.ycol[x] - CO.hd * 10), pts = []; for (let y = Math.min(yH, yEnd); y <= Math.max(yH, yEnd); y++) pts.push([x, y, 8]); // a beach exit: a road down through a gap in the dunes onto the sand
          CO.exits.push(addStreet({ cls: 'local', axis: 'v', tank: false, pts, y0: pts[0][1], y1: pts[pts.length - 1][1], side: 1, exit: true })); } } } } // the main road ends at the end quay (or the coastal road)
  // 2a0'. the beach town (coast.beachRun): palms along the promenade, bathing huts in rows on the sand, and a pleasure pier on piles out
  // into the sea with a round pavilion at its head
  if (CO && CO.bt) { const cs = CO.cs, bt = CO.bt, pr = P.coast.prom || 0; plan.beachTown = { y0: bt.y0, y1: bt.y1, pier: null, huts: 0 };
    for (let y = bt.y0 + 6; y <= bt.y1 - 6; y += 13) { const x = Math.round(CO.wf[y] + cs * (6 + pr / 2)); if (inB(x, y) && Kr[idx(x, y)] === K.WALK) plan.trees.push({ x, y, r: 2, v: 1, prom: true, stump: !!P.coast.war && rnd(T.SEA, 44, y) < 0.5 }); }
    const py = Math.round(lerp(bt.y0, bt.y1, 0.55 + (rnd(T.SEA, 40) - 0.5) * 0.2)), pw = 6, plen = P.coast.pleasurePier || 44, xb = Math.round(CO.wf[py] + cs * (7 + pr)), xh = Math.round(CO.xs[py] + cs * plen);
    for (let y = py; y < py + pw; y++) for (let x = Math.min(xb, xh); x <= Math.max(xb, xh); x++) if (inB(x, y) && (Kr[idx(x, y)] === K.BEACH || Kr[idx(x, y)] === K.SEA)) { Kr[idx(x, y)] = K.QUAY; Br[idx(x, y)] = -14; }
    const hx = clamp(xh, 8, W - 9), hy = py + pw / 2; for (let y = Math.floor(hy - 7); y <= hy + 7; y++) for (let x = hx - 7; x <= hx + 7; x++) if (inB(x, y) && Math.hypot(x + 0.5 - hx, y + 0.5 - hy) < 7 && Kr[idx(x, y)] === K.SEA) { Kr[idx(x, y)] = K.QUAY; Br[idx(x, y)] = -14; } // the deck round the pavilion
    const pv = { t: 'civic', label: 'Pier pavilion', part: 'pavilion', round: true, x0: hx - 5, y0: Math.floor(hy - 5), w: 11, h: 11, acx: hx + 0.5, acy: hy, r: 4.6, dmg: 0, seed: h32(seed, 41000) }; pv.id = plan.items.length; plan.items.push(pv);
    for (let y = pv.y0; y < pv.y0 + pv.h; y++) for (let x = pv.x0; x < pv.x0 + pv.w; x++) if (inB(x, y) && Math.hypot(x + 0.5 - pv.acx, y + 0.5 - pv.acy) < pv.r) { Kr[idx(x, y)] = K.BLDG; Br[idx(x, y)] = pv.id; }
    plan.beachTown.pier = { x0: Math.min(xb, xh), x1: Math.max(xb, xh), y0: py, y1: py + pw - 1, head: [hx, hy] };
    for (let y = bt.y0 + 10; !P.coast.war && y < bt.y1 - 14; y += 40 + ((rnd(T.SEA, 41, y) * 30) | 0)) { if (Math.abs(y - py) < 24) continue; const n = 3 + ((rnd(T.SEA, 42, y) * 3) | 0); // a row of bathing huts just below the promenade, gables to the sea
      for (let k = 0; k < n; k++) { const yy = y + k * 6, x0 = Math.round(CO.wf[yy] + cs * (8 + pr)) - (cs < 0 ? 4 : 0); let ok = true; for (let q = yy - 1; ok && q < yy + 6; q++) for (let x = x0 - 1; x < x0 + 5; x++) if (!inB(x, q) || Kr[idx(x, q)] !== K.BEACH) ok = false; if (!ok) continue;
        const it = { t: 'works', label: 'Bathing hut', part: 'hut', x0, y0: yy, w: 4, h: 5, ori: 'h', style: 'gable', roof: 0, stripe: (rnd(T.SEA, 43, yy) * 3) | 0, seed: h32(seed, 41100 + yy), dmg: 0 }; it.id = plan.items.length; plan.items.push(it);
        for (let q = yy; q < yy + 5; q++) for (let x = x0; x < x0 + 4; x++) { Kr[idx(x, q)] = K.BLDG; Br[idx(x, q)] = it.id; } plan.beachTown.huts++; } } 
    if (P.coast.war) { const bw = plan.beachTown; bw.war = { hedgehogs: 0, casemates: 0, bunkers: 0 }; bw.obs = []; // the beach town at war (owner mockup E): obstacles in the shallows, stakes and wire on the beach, casemates and bunkers facing the sea, the pier cut
      for (let y = bt.y0; y <= bt.y1; y += 12) for (let k = 0; k < 3; k++) { const yy = y + (k % 2) * 6, x = Math.round(CO.xs[clamp(yy, 0, L - 1)] + cs * (5 + k * 9) + (rnd(T.SEA, 50, yy * 3 + k) - 0.5) * 3); if (rnd(T.SEA, 51, yy * 5 + k) < 0.85 && inB(x, yy) && Kr[idx(x, yy)] === K.SEA && Math.abs(yy - py - 3) > 8) { bw.obs.push({ kind: 'hedgehog', x, y: yy }); bw.war.hedgehogs++; } }
      for (let y = bt.y0; y <= bt.y1; y += 9) { const x = Math.round(CO.xs[y] - cs * 3); if (inB(x, y) && Kr[idx(x, y)] === K.BEACH && Math.abs(y - py - 3) > 6) bw.obs.push({ kind: 'stake', x, y }); }
      const wx = y => CO.wf[clamp(Math.round(y), 0, L - 1)] + cs * (6 + pr + 3); plan.coils = plan.coils || []; let cur = [];
      for (let y = bt.y0; y <= bt.y1; y += 4) { if (Math.abs(y - py - 3) < 8) { if (cur.length > 1) plan.coils.push(cur); cur = []; continue; } cur.push([wx(y), y]); } if (cur.length > 1) plan.coils.push(cur);
      const len = bt.y1 - bt.y0; [0.22, 0.78].forEach((f, k) => { const y0 = Math.round(bt.y0 + len * f), x0 = Math.round(CO.wf[y0] + cs * (6 + pr + 5)) - (cs < 0 ? 10 : 0); let ok = true; for (let q = y0 - 1; ok && q < y0 + 15; q++) for (let x = x0 - 1; x < x0 + 11; x++) if (!inB(x, q) || Kr[idx(x, q)] !== K.BEACH) { ok = false; break; } if (!ok) return;
        const it = { t: 'works', label: 'Casemate', part: 'casemate', x0, y0, w: 10, h: 14, ori: 'v', style: 'flat', roof: 3, seed: h32(seed, 42000 + k), dmg: 0, seaX: cs }; it.id = plan.items.length; plan.items.push(it); for (let q = y0; q < y0 + 14; q++) for (let x = x0; x < x0 + 10; x++) { Kr[idx(x, q)] = K.BLDG; Br[idx(x, q)] = it.id; } bw.war.casemates++; });
      [0.42, 0.95].forEach(f => { const y = Math.round(bt.y0 + len * f), x = Math.round(CO.wf[y] + cs * (6 + pr + 10)); let ok = true; for (let q = y - 7; ok && q < y + 7; q++) for (let xx = x - 7; xx < x + 7; xx++) if (!inB(xx, q) || Kr[idx(xx, q)] !== K.BEACH) { ok = false; break; } if (!ok) return;
        for (let q = y - 6; q < y + 6; q++) for (let xx = x - 6; xx < x + 6; xx++) Kr[idx(xx, q)] = K.APRON; plan.slots.push({ kind: 'bunker', on: 'beach', x, y, r: 6, id: plan.slots.length }); bw.war.bunkers++; });
      const pc = Math.round(lerp(xb, xh, 0.45)); for (let y = py; y < py + pw; y++) for (let x = pc - 4; x <= pc + 4; x++) if (inB(x, y) && Kr[idx(x, y)] === K.QUAY) { Kr[idx(x, y)] = K.SEA; Br[idx(x, y)] = -1; } bw.pier.cut = pc; } }
  // 2a'. rivers (river presets): planned before the other streets, so the town adapts to them. Water first, then quays (in town) or natural
  // banks (outside), an island's quay ring; the arterial will cross on bridges, other streets end at the riverside streets.
  const RVs = [];
  (P.rivers || (P.river ? [P.river] : [])).forEach((R0, ri) => {
    const tg = 950 + ri * 20, Y0 = Math.round(L * R0.at), ph = rnd(T.INT, tg, 1) * 6.283, yc = new Float32Array(W), hw = new Float32Array(W);
    const ix = clamp(Math.round(MX(Y0)), 70, W - 70), iy0 = Y0 + R0.amp * Math.sin(ix * 0.022 + ph), rx = Math.min(R0.rx + ((rnd(T.INT, tg, 2) * 8) | 0), Math.min(ix, W - ix) - 22), ry = R0.ry + ((rnd(T.INT, tg, 3) * 3) | 0); // the island never reaches the strip's edge
    for (let x = 0; x < W; x++) { const dx = Math.abs(x - ix), wgt = R0.island ? smooth(0, 1, clamp((rx + 36 - dx) / (36 + rx * 0.35), 0, 1)) : 0; // the river widens gently over a long stretch
      yc[x] = Y0 + R0.amp * Math.sin(x * 0.022 + ph) - (R0.island ? (iy0 - Y0) * wgt : 0); hw[x] = R0.width / 2 + (ry + R0.channel - R0.width / 2) * wgt + (uAt(x, Y0) < 0.3 ? (noise1(T.INT + ri, x * 0.2) - 0.5) * 3 : 0); }
    const iy = R0.island ? Math.round(yc[ix]) : 0, isl = (x, y) => R0.island && ((x + 0.5 - ix) / rx) ** 2 + ((y + 0.5 - iy) / ry) ** 2 < 1;
    let yMin = L, yMax = 0;
    for (let x = 0; x < W; x++) {
      const town = uAt(x, Y0) >= 0.3, top = yc[x] + hw[x], bot = yc[x] - hw[x]; yMin = Math.min(yMin, bot); yMax = Math.max(yMax, top);
      for (let y = Math.floor(bot) - 3; y <= Math.ceil(top) + 3; y++) { if (!inB(x, y)) continue; const i = idx(x, y), d = Math.max(bot - (y + 0.5), (y + 0.5) - top);
        if (isl(x, y)) continue; Kr[i] = d < 0 ? K.RIVER : d < (town ? 2 : 3) ? (town ? K.QUAY : K.BANK) : Kr[i]; }
    }
    if (R0.island) for (let y = iy - ry; y <= iy + ry; y++) for (let x = ix - rx; x <= ix + rx; x++) { if (!inB(x, y) || !isl(x, y)) continue; const e = ((x + 0.5 - ix) / (rx - 2)) ** 2 + ((y + 0.5 - iy) / (ry - 2)) ** 2; if (e >= 1) Kr[idx(x, y)] = K.QUAY; }
    RVs.push({ id: ri, Y0, yc, hw, ix, iy, rx, ry, island: !!R0.island, flow: rnd(T.INT, tg, 4) < 0.5 ? -1 : 1, yMin: yMin - 16, yMax: yMax + 16 });
  });
  const RV = RVs.find(R => R.island) || null; plan.rivers = RVs; plan.river = RVs[0] || null; // RV: the river with the old-town island
  const riverAt = y => RVs.find(R => y > R.yMin && y < R.yMax) || null; // a river band, where no cross street goes
  // 2a'''. the old town (Altstadt): an oval of narrow lanes around the market square, inside a ring boulevard where the town wall stood. It sits
  // at the densest point, or beside the river if one runs there, and the main road runs through it. Its square, town hall and big church
  // get a zone on one side of the main road that the lanes leave free.
  let OT = null;
  if (P.oldTown) { const O = P.oldTown; let yPk = 0; for (let y = 0; y < L; y++) if (plan.U[y] > plan.U[yPk] + 1e-6) yPk = y;
    const ry = Math.round(lerp(O.ry[0], O.ry[1], rnd(T.OLD, 1))), cand = [yPk]; for (const R of RVs) cand.push(Math.round(R.yMin - ry - 24), Math.round(R.yMax + ry + 24));
    if (CO && CO.hy0 !== null) cand.push(CO.hy1 + ry + 50, CO.hy0 - ry - 50, CO.hy1 + ry + 120, CO.hy0 - ry - 120); if (CO && CO.yC !== null) cand.push(Math.round(CO.wfH - CO.hd * (ry + 50)), Math.round(CO.wfH - CO.hd * (ry + 140))); // a port's old town beside the harbour, where the shore leaves more land
    for (const cy of cand) { if (OT) break; if (cy < ry + 40 || cy > L - ry - 40 || Uy(cy) < O.minU || RVs.some(R => cy + ry + 20 > R.yMin && cy - ry - 20 < R.yMax)) continue;
      for (let rx = Math.min(O.round ? ry : Math.round(lerp(O.rx[0], O.rx[1], rnd(T.OLD, 2))), (W >> 1) - 16), rxM = O.rxMin || 54; rx >= rxM && !OT; rx = O.green && rx > rxM && rx - 6 < rxM ? rxM : rx - 6) { // (a green also tries its smallest size: a road near the edge of the strip can leave room for that and nothing larger)
        let cx = O.green ? MX(cy) : clamp(MX(cy), rx + 16, W - rx - 16); let ok = true;
        if (CO && !O.green) { const lim = CO.cs > 0 ? CO.wf[cy] - rx - O.ring / 2 - 16 : CO.wf[cy] + rx + O.ring / 2 + 16, lim2 = rx + O.ring / 2 + 27; cx = CO.cs > 0 ? clamp(cx, lim2, lim) : clamp(cx, lim, W - 1 - lim2); } // between the railway's edge and the waterfront
        if (O.green) for (let y = cy - ry; ok && y <= cy + ry; y += 4) { const t = (y - cy) / ry, hw2 = rx * Math.sqrt(1 - t * t) + O.ring / 2; if (MX(y) - hw2 < 6 || MX(y) + hw2 > W - 7) ok = false; } // room for the green in the strip
        else for (let y = cy - ry * 0.85; ok && y <= cy + ry * 0.85; y += 8) { const t = (y - cy) / ry; if (Math.abs(MX(y) - cx) > rx * Math.sqrt(1 - t * t) * 0.55) ok = false; } // the main road runs well inside
        if (ok && CO && (past(cy + ry + O.ring + 24, 0) || past(cy - ry - O.ring - 24, 0))) ok = false;
        if (ok && CO) for (let y = Math.max(0, cy - ry); ok && y <= Math.min(L - 1, cy + ry); y += 4) if (CO.cs * (cx + CO.cs * (rx + O.ring / 2 + 10) - CO.wf[y]) > 0) ok = false; // inland of the waterfront, a row of houses between
        if (ok && P.railway && !O.green && cx - rx - O.ring / 2 < 27 + (P.railMargin | 0) && W - 1 - (cx + rx + O.ring / 2) < 27 + (P.railMargin | 0)) ok = false; // leave one edge for the railway
        if (ok) OT = { cx, cy, rx, ry, rw: O.ring, green: !!O.green, round: !!O.round };
      } }
    if (OT && !OT.green) { // the zone for the square and its buildings, on the roomier side of the main road
      const room = s => OT.rx - s * (MX(OT.cy) - OT.cx) - AW(OT.cy) / 2 - OT.rw / 2, zs = room(1) >= room(-1) ? 1 : -1, xe = MX(OT.cy) + zs * (AW(OT.cy) / 2 + 1);
      OT.zone = { s: zs, x0: Math.round(Math.min(xe, xe + zs * 54)), x1: Math.round(Math.max(xe, xe + zs * 54)), y0: OT.cy - 74, y1: OT.cy + 40 }; }
    plan.oldTown = OT; }
  // the old town is an oval round a fixed centre; a village green is an ellipse that the main road forks round, so its centre follows the road
  const octr = y => OT.green && !OT.round ? MX(y) : OT.cx;
  // the green's lanes leave the main road tangentially: a round body (the ellipse down to 0.72 of its half length) and, beyond it, a smooth flare of
  // GREEN_FLARE rows (a cubic that starts parallel to the road and meets the body with its slope), so the road forks and rejoins like a real one
  const GREEN_FLARE = OT && OT.round ? 0 : 48, laneOff = y => { const d = Math.abs(y - OT.cy), ry = OT.ry, t0 = 0.72, d0 = t0 * ry, d1 = ry + GREEN_FLARE; if (d >= d1) return 0; if (OT.round) return OT.rx * Math.sqrt(1 - (d / ry) ** 2); // (a round green is a roundabout: a plain circle) if (d <= d0) return OT.rx * Math.sqrt(1 - (d / ry) ** 2);
    const q = Math.sqrt(1 - t0 * t0), v0 = OT.rx * q, m1 = OT.rx * t0 / (ry * q) * (d1 - d0), u = (d1 - d) / (d1 - d0); return Math.max(0, (-2 * u ** 3 + 3 * u * u) * v0 + (u ** 3 - u * u) * m1); };
  const ovalHalf = (y, ex) => { const lens = OT.green && !OT.round, t = (y - OT.cy) / (OT.ry + (lens ? 0 : ex)); return t * t >= 1 ? 0 : lens ? Math.max(0, OT.rx * Math.sqrt(1 - t * t) + ex) : (OT.rx + ex) * Math.sqrt(1 - t * t); }; // half its width at y, grown by ex
  const inOval = (x, y, ex) => !!OT && Math.abs(x - octr(y)) < ovalHalf(y, ex);
  if (OT && OT.green) for (const p of plan.streets[0].pts) if (OT.round) { const d = Math.abs(p[1] - OT.cy); if (d < OT.ry - OT.rw / 2) p[2] = 0; else if (d < OT.ry + OT.rw / 2 + 10) p[2] += Math.round(6 * ((OT.ry + OT.rw / 2 + 10 - d) / (OT.rw + 10)) ** 2); /* the entries flare into the ring like kerb radii */ } else if (laneOff(p[1]) > OT.rw / 2 + 2) p[2] = 0; // (a roundabout: the road ends at the ring's inner edge) // the main road gives way to the green: traffic forks round it
  // the railway's side (2a''''' builds the line): the edge the old town leaves free, away from the main road's side; the harbour takes the other
  const railOK = []; // the edges a straight line could take (the old town leaves them free)
  const ySt = P.stationAt ? L * (P.stationAt[0] + Math.min(P.stationAt[1], 0.97)) / 2 : L / 2; // with a station stretch, the edge with more room there
  for (const sr of !P.railway ? [] : (P.railSide ? [P.railSide, -P.railSide] : MX(ySt) < W / 2 ? [1, -1] : [-1, 1])) { /* railSide: the edge a game's rail arrives on */ if (CO && CO.side && sr === CO.cs) continue; const xA = sr > 0 ? W - 19 : 18; let ok = true; for (let y = 0; ok && y < L; y += 3) if (OT && inOval(xA, y, OT.rw / 2 + 8)) ok = false; if (ok) railOK.push(sr); }
  let railSide = railOK[0] || 0;
  // 2a''''. the harbour district (river presets): on one bank, from the strip's edge inward, D px deep behind the quay: a basin cut into the
  // bank, warehouses, cranes, works with chimneys and a harbour railway. The riverside street on that bank bends round its land side, and
  // other streets end at it.
  let HB = null;
  if (P.harbour && RVs.length) for (const R of RVs.slice().sort((a, b) => a.island - b.island)) { const D = 52, len = 104 + ((rnd(T.HB, 1) * 26) | 0);
    for (const bank of rnd(T.HB, 2) < 0.5 ? ['N', 'S'] : ['S', 'N']) for (const [s, eo] of (P.railSide ? [[-P.railSide, 0], [P.railSide, 31], [P.railSide, 0], [-P.railSide, 31]] : [[1, 0], [-1, 0], [1, 31], [-1, 31]]).filter(([q, o]) => o ? railOK.includes(q) : !(railOK.length === 1 && railOK[0] === q))) { if (HB) continue; // the edge the railway does not need; or the railway's edge, clear of its corridor
      let mxr = -1e9, mxl = 1e9; for (let y = Math.round(R.Y0 - 90); y <= R.Y0 + 90; y += 6) { mxr = Math.max(mxr, MX(y) + AW(y) / 2); mxl = Math.min(mxl, MX(y) - AW(y) / 2); }
      let room = (s > 0 ? W - 1 - (mxr + 40) : mxl - 40) - eo; if (R.island) room = Math.min(room, (s > 0 ? W - 1 - (R.ix + R.rx + 8) : R.ix - R.rx - 8) - eo); // clear of the main road (a row of blocks between) and of the island
      const ln = Math.min(len, Math.floor(room)); if (ln < (eo ? 48 : 56)) continue; // beside the railway a narrower harbour will do
      const x0 = s > 0 ? W - eo - ln : eo, x1 = s > 0 ? W - 1 - eo : eo + ln - 1;
      const edge = x => bank === 'N' ? R.yc[x] + R.hw[x] : R.yc[x] - R.hw[x]; let lo = 1e9, hi = -1e9;
      for (let x = x0; x <= x1; x++) { const e = edge(x), f = e + (bank === 'N' ? D : -D); lo = Math.min(lo, e, f); hi = Math.max(hi, e, f); }
      if (OT && hi > OT.cy - OT.ry - 40 && lo < OT.cy + OT.ry + 40) continue;
      HB = { eo, river: R.id, bank, s, x0, x1, D, dir: bank === 'N' ? 1 : -1, yLo: Math.floor(lo), yHi: Math.ceil(hi), edge }; }
    if (HB) break; }
  plan.harbour = HB;
  if (HB && !HB.eo && railOK.length > 1) railSide = railOK.find(q => q !== HB.s); else if (HB && HB.eo) railSide = HB.s; // the railway takes the edge the harbour left
  // 2a'''''. the railway, built for the game's trains: 16 px wide, running straight north and south on rails 6 px apart, up to about 200 px long.
  // The main line runs straight along one edge of the strip for its whole length (crossing rivers on rail bridges), with an 8 px clear
  // corridor either side. At the station it gets a second platform track 22 px away (room for two trains side by side); that track leaves
  // the station as a second line that curves across the town to the other edge and runs on straight from there. plan.trainRuns lists the
  // straight stretches where trains can run.
  /* P.mtnRows: a composed day's mountain stretches ([y0, y1) each, from cityFromSegs). The stretch grades one line, the main line along the edge, through
     its ground: the station and the branch line keep 16 px out of those rows (the branch takes its other direction, or its straight run ends at a buffer stop before one) */
  const inMt = (ya, yb) => (P.mtnRows || []).some(r => yb > r[0] - 16 && ya < r[1] + 16);
  let RL = null, ST = null; const edgeBusy = (ya, yb) => { for (let y = Math.max(0, Math.floor(ya)); y <= Math.min(L - 1, yb); y += 4) if (edgeW[y] > 0.001) return true; return false; }; // the road is at the far edge there: no station, no branch line
  (() => { if (!P.railway) return; const belt = P.oldTown && P.oldTown.belt ? P.oldTown.belt[1] : 0;
    const clearOf = (x, y, m) => x > 9 && x < W - 10 && !(CO && (CO.cs * (x - CO.xs[clamp(Math.round(y), 0, L - 1)]) > -6 || past(y, 10))) && !(OT && inOval(x, y, OT.rw / 2 + m)) /* through the green belt is fine */ && !(HB && x >= HB.x0 - m && x <= HB.x1 + m && y >= HB.yLo - m && y <= HB.yHi + m);
    for (const sr of railSide ? [railSide] : []) { if (RL) break; const xA = (sr > 0 ? W - 19 : 18) - sr * ((P.railShift | 0) + (P.railMargin | 0)); let ok = true; /* railMargin: the wide world's line further in from the edge (the game's Vogelfrei: 80 at 448; 0 at 224), with what is laid out from it (airbase, forest, the old town's room) */
      const yTop = CO && CO.hd > 0 ? Math.min(L, Math.round(CO.wfH) - 12) : L, yBot = CO && CO.hd < 0 && CO.yC !== null ? Math.max(0, Math.round(CO.wfH) + 12) : 0; // in a port the line ends at a buffer stop before the end quay's street
      for (let y = yBot; ok && y < yTop; y += 3) if (!clearOf(xA, y, 8)) ok = false; // the 8 px corridor
      if (!ok) continue;
      RL = { sr, xA, lines: [] }; plan.trainRuns = [{ x: xA, y0: yBot, y1: yTop - 1, line: 'main' }];
      const cands = [], sA = P.stationAt || [0.25, 0.9]; for (let y = Math.round(L * sA[0]); y < L * sA[1]; y += 16) cands.push(y); /* stationAt: the share of the length the station may stand in */ cands.sort((a, b) => rnd(T.RAIL, a) - rnd(T.RAIL, b));
      for (const [uLo, uHi] of P.stationAt ? [[0.5, 0.97], [0.15, 1.01]] : [[0.5, 0.97]]) /* (a station stretch that asked for its place: a second pass with a wider urbanisation window when the first finds no room; a plan that has its station is not touched) */ for (const ys of cands) { if (ST) break; const U = Uy(ys); if (U < uLo || U > uHi || ys < 90 || ys > L - 110 || edgeBusy(ys - 450, ys + 450)) continue;
        if (OT && Math.abs(ys - OT.cy) < OT.ry + OT.rw + 80) continue; if (CO && (past(ys + 100, 0) || past(ys - 90, 0))) continue; if (inMt(ys - 90, ys + 100)) continue; if (RVs.some(R => ys > R.yMin - 90 && ys < R.yMax + 100)) continue; if (HB && ys > HB.yLo - 90 && ys < HB.yHi + 100) continue;
        let room = true; for (let y = ys - 70; room && y <= ys + 90; y += 4) if (Math.abs(xA - MX(y)) - AW(y) / 2 < (P.stationRoom || 90)) room = false; // the station, its square and a row of blocks
        if (room) ST = { y: ys, sr, xL: xA, x0: Math.min(xA + sr * 10, xA - sr * 62), x1: Math.max(xA + sr * 10, xA - sr * 62), y0: ys - 70, y1: ys + 90, done: false }; }
      const lineA = new Float32Array(L).fill(xA); for (let y = 0; y < L; y++) if (y >= yTop || y < yBot) lineA[y] = NaN; RL.lines.push({ id: 'main', xs: lineA });
      if (!ST) break;
      const ys = ST.y, xP = xA - sr * 22, xE = CO && CO.hy0 !== null ? CO.qx - CO.cs * 26 : sr > 0 ? 18 : W - 19; let B = null; // in a port the branch is the harbour railway along the quayside
      for (const dir of [1, -1]) { const y0 = dir > 0 ? ST.y1 + 2 : ST.y0 - 2; let Lc = 280 + ((rnd(T.RAIL, 5) * 60) | 0);
        if (CO && CO.hy0 !== null) { const tgt = dir > 0 ? Math.max(CO.hy0 + 70, y0 + 150) : Math.min(CO.hy1 - 70, y0 - 150); Lc = (tgt - y0) * dir; if (tgt > CO.hy1 - 40 || tgt < CO.hy0 + 60 || Lc > 900) continue; } // its curve ends on the quayside
        const y1 = y0 + dir * Lc; if (y1 < 40 || y1 > L - 41) continue;
        const xs = new Float32Array(L).fill(NaN); let good = true, yEnd = dir > 0 ? L - 1 : 0;
        for (let k = 0; good && k <= Lc; k++) { const y = y0 + dir * k, x = xP + (xE - xP) * smooth(0, 1, k / Lc); if (k % 3 === 0 && (!clearOf(x, y, 10) || (riverAt(y) && Math.abs(x - MX(y)) < AW(y) / 2 + 14))) good = false; xs[y] = x; } if (inMt(Math.min(y0, y1), Math.max(y0, y1))) good = false; // never across the main road over water or through a mountain stretch
        if (!good) continue;
        for (let y = y1 + dir; dir > 0 ? y < L : y >= 0; y += dir) { if (!clearOf(xE, y, 10) || (CO && CO.hy0 !== null && (y < CO.hy0 + 56 || y > CO.hy1 - 4)) || edgeW[y] > 0.001 || inMt(y, y)) { yEnd = y - dir * 14; break; } xs[y] = xE; } // straight on along the far edge, to a buffer stop before anything in its way
        for (let y = yEnd + dir; dir > 0 ? y < L : y >= 0; y += dir) xs[y] = NaN;
        const cand = { id: 'branch', xs, dir, y0, y1, yEnd }; if (!B || Math.abs(yEnd - y1) > Math.abs(B.yEnd - B.y1)) B = cand; } // the direction with the longer straight run
      // the platform track: from the station's throats (where it fans out of the main line over 28 px) along the platforms, and on into the branch
      const P2 = B ? B.xs : new Float32Array(L).fill(NaN);
      for (let y = ys - 62; y <= ys + 62; y++) { const off = y < ys - 34 ? (B && B.dir < 0 ? 1 : smooth(ys - 62, ys - 34, y)) : y > ys + 34 ? (B && B.dir > 0 ? 1 : 1 - smooth(ys + 34, ys + 62, y)) : 1; P2[y] = xA - sr * 22 * off; }
      if (B) { const a = B.dir > 0 ? ys + 62 : B.y0, b = B.dir > 0 ? B.y0 : ys - 62; for (let y = Math.min(a, b); y <= Math.max(a, b); y++) P2[y] = xP; }
      RL.lines.push({ id: B ? 'branch' : 'platform', xs: P2 });
      if (B && CO && CO.hy0 !== null) plan.tunnels.push({ x: Math.round(xE), y: B.yEnd, dir: B.dir }); // in a port the harbour railway runs on into a tunnel
      if (B && Math.abs(B.yEnd - B.y1) >= 240) plan.trainRuns.push({ x: xE, y0: Math.min(B.y1, B.yEnd), y1: Math.max(B.y1, B.yEnd), line: 'branch' });
      RL.branch = B ? { dir: B.dir, y0: B.y0, y1: B.y1, yEnd: B.yEnd, xE } : null;
    } })();
  plan.railway = RL; plan.station = ST; if (!plan.trainRuns) plan.trainRuns = [];
  const YD = railYard(); plan.yard = YD;
  const AB = airfield(); plan.airbase = AB;
  // 2a''''''''. woodland (params.forestAt: [from, to] shares of the length): a deciduous forest across the strip, the main road through it and a
  // forest track into a clearing with a woodcutter's hut. Claimed before the streets, so no town grows there; the trees are planted after the
  // town's (6b').
  const FO = (() => { const fa = P.forestAt; if (!fa) return null; const sr = (RL && RL.sr) || P.railSide || -1, ya = Math.round(L * fa[0]), yb = Math.min(L - 1, Math.round(L * fa[1]));
    const mg = P.railMargin | 0, x0 = sr < 0 && !mg ? 27 : 0, x1 = sr > 0 && !mg ? W - 28 : W - 1; for (let x = x0; x <= x1; x++) { if (mg && RL && Math.abs(x - RL.xA) < 10) continue; /* (with a margin the wood covers it too, on both sides of the line's corridor) */ const ea = ya + Math.round(noise1(T.TREE + 7, x * 0.12) * 16 - 4), eb = yb - Math.round(noise1(T.TREE + 8, x * 0.12) * 16 - 4); // ragged ends
      for (let y = Math.max(0, ea); y <= Math.min(L - 1, eb); y++) { const i = idx(x, y); if (Kr[i] === K.NONE) { Kr[i] = K.WOOD; Br[i] = -1; } } }
    const cy = Math.round(lerp(ya, yb, 0.55 + (rnd(T.TREE, 1, 70) - 0.5) * 0.2)), side = MX(cy) > W / 2 ? -1 : 1, cx = Math.round(clamp(MX(cy) + side * (48 + rnd(T.TREE, 1, 71) * 16), x0 + 26, x1 - 26)), rx = 22 + ((rnd(T.TREE, 1, 72) * 8) | 0), ry = 18 + ((rnd(T.TREE, 1, 73) * 6) | 0);
    for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) if (inB(x, y) && ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1 && Kr[idx(x, y)] === K.WOOD) Kr[idx(x, y)] = K.MEADOW;
    const tp = []; { const xa = Math.round(MX(cy) + side * (AW(cy) / 2 + 1)), xb = cx - side * (rx - 4); for (let x = xa; side > 0 ? x <= xb : x >= xb; x += side) tp.push([x, cy + 4 * Math.sin((x - xa) * 0.06)]); } // the forest track from the road to the clearing
    return { ya, yb, x0, x1, track: tp, clearing: { x: cx, y: cy, rx, ry, side } }; })(); plan.forest = FO;
  // 2a'''''''. a searchlight airbase (Enigma level 3; params.airbase): a grass field across the strip between the main line's corridor and the
  // road (which keeps to the far edge there), a runway along it, a parallel taxiway with the hangars, the control tower and the fuel tanks
  // beside it, and on the rail side a dispersal lane with earth blast pens, a plane in each. The flarepath's lamps line the runway; four
  // searchlight posts stand on the grass (each with two flak positions and a generator; see the slots).
  function airfield() {
    const AP = P.airbase; if (!AP) return null;
    const sr = (RL && RL.sr) || P.railSide || -1, mg = P.railMargin | 0, X = o => sr < 0 ? o + mg : W - 1 - o - mg, xr = (o0, o1) => [Math.min(X(o0), X(o1)), Math.max(X(o0), X(o1))];
    const ya = Math.round(L * AP.at[0]), yb = Math.min(L - 1, Math.round(L * AP.at[1])), set = (o0, o1, y0, y1, k) => { const [a, b] = xr(o0, o1); for (let y = Math.max(0, y0); y <= Math.min(L - 1, y1); y++) for (let x = a; x <= b; x++) { const i = idx(x, y); Kr[i] = k; Br[i] = -1; } };
    const out = { sr, ya, yb, x0: xr(27, 199)[0], x1: xr(27, 199)[1], pens: [], planes: [], lamps: [], posts: [], rx: xr(96, 127)[0] + 16, rw: 32, y0: ya + 16, y1: yb - 16, tx: X(155) }; // rx, rw, y0, y1: the runway as the shared RUNWAY painter reads it
    set(27, 199, ya, yb, K.TURF);
    set(96, 127, ya + 16, yb - 16, K.RUNWAY); // the runway
    set(150, 159, ya + 28, yb - 28, K.APRON); for (const y of [ya + 36, yb - 46]) set(128, 150, y, y + 9, K.APRON); // the parallel taxiway and its links
    set(160, 170, ya + 80, ya + 300, K.APRON); // the apron before the hangars
    set(66, 69, ya + 24, yb - 24, K.APRON); for (const y of [ya + 24, yb - 31]) set(70, 95, y, y + 7, K.APRON); // the dispersal lane on the rail side
    for (let y = ya + 44, k = 0; y + 28 < yb - 40; y += 66, k++) { // blast pens: an earth bank on three sides, open to the lane, a plane inside
      const yy = y + ((rnd(T.SQ, k, 90) * 10) | 0); set(32, 62, yy, yy + 3, K.BERM); set(32, 62, yy + 23, yy + 26, K.BERM); set(32, 35, yy, yy + 26, K.BERM); set(63, 65, yy + 9, yy + 17, K.APRON);
      out.pens.push({ x: X(48), y: yy + 13 }); const big = rnd(T.SQ, k, 91) < 0.3; out.planes.push({ x: X(big ? 49 : 50), y: yy + 13, dir: -sr, kind: big ? 'bomber' : 'fighter', dmg: rnd(T.SQ, k, 92) < Dy(yy) * 0.6 }); }
    for (let y = ya + 18; y <= yb - 18; y += 14) for (const o of [95, 128]) out.lamps.push({ x: X(o), y }); // the flarepath
    for (const [o, f] of [[80, 0.2], [140, 0.36], [80, 0.66], [140, 0.84]]) out.posts.push({ x: X(o), y: Math.round(lerp(ya, yb, f)) }); // searchlight posts on the grass
    return out;
  }
  // 2a''''''. a rail corridor and a marshalling yard (Enigma level 3; params.railCorridor, params.yard). The corridor's pair of lines (at
  // offsets 93 and 131 from the strip's rail edge: the supergun's rails in the boss arena) leaves the main line on two long, gentle curves and
  // runs on straight. The yard lies on them: ladders at about 1 in 3.3 fan the pair out into eight sidings 19 px apart, staggered left and
  // right, with a crossover pair in the middle; ladders at the far end gather them back, and four tracks (the pair and two more, at 55 and
  // 169) run on to the plan's end, into the boss arena. Wagons stand on the sidings; the through lines stay clear for the game's trains.
  function railYard() {
    const RC = P.railCorridor, YP = P.yard; if (!RL || !(RC || YP)) return null;
    const sr = RL.sr, sh = YP ? P.yardShift | 0 : 0 /* yardShift: the yard moved sideways into the middle of a world wider than the 224 px strip it is laid out for (0 and no change at 224) */, X = o => sr < 0 ? o + sh : W - 1 - o - sh, line = () => new Float32Array(L).fill(NaN), lines = [];
    const put = (xs, y, o) => { if (y >= 0 && y < L) xs[y] = X(o); };
    const run = (o, ya, yb) => { const xs = line(); for (let y = Math.max(0, ya); y <= Math.min(L - 1, yb); y++) put(xs, y, o); lines.push(xs); return xs; };
    const bend = (oa, ya, ob, yb, xs) => { xs = xs || line(); const n = yb - ya; for (let k = 0; k <= n; k++) put(xs, ya + k, oa + (ob - oa) * smooth(0, 1, k / n)); if (!lines.includes(xs)) lines.push(xs); return xs; }; // a curve between two parallel tracks
    const diag = (oa, ya, ob, yb) => { const xs = line(); for (let y = ya; y <= yb; y++) put(xs, y, oa + (ob - oa) * (y - ya) / (yb - ya)); lines.push(xs); return xs; }; // a ladder or crossover: straight at about 1 in 3.3
    const out = { sr, sh, signals: [], lamps: [], wagons: [], x0: Math.min(X(27), X(199)), x1: Math.max(X(27), X(199)) };
    const yC0 = RC ? Math.round(L * RC.at[0]) : null, yA = YP ? Math.round(L * YP.at[0]) : null, yB = YP ? Math.min(L - 1, Math.round(L * YP.at[1])) : null;
    // the pair: from the main line on curves of about 1 in 3.5 (the far line first), then straight to the plan's end
    const y0 = yC0 !== null ? yC0 - 200 : yA - 640, oM = (sr < 0 ? RL.xA : W - 1 - RL.xA) - sh /* the main line's offset: 18, or further in with railShift (less the yard's shift: X puts it back) */, yS = y0 - sh * 3 /* a shifted yard: the pair swings in over a longer run */, pA = bend(oM, yS, 131, y0 + 520), pB = bend(oM, yS + 150, 93, y0 + 520);
    for (let y = y0 + 521; y < L; y++) { put(pA, y, 131); put(pB, y, 93); }
    out.pair = [X(93), X(131)]; out.y0 = y0;
    if (yC0 !== null) { // a signal gantry over the pair after the junction, and the corridor's lamps
      const yg = y0 + 560; out.gantry = { x0: Math.min(X(82), X(142)), x1: Math.max(X(82), X(142)), y: yg }; out.signals.push({ x: X(87), y: yg, red: true }, { x: X(125), y: yg, red: false }); }
    if (YP) { const a = o => yA + o, b = o => yB - o; // offsets from the yard's near (a) and far (b) end
      out.y0y = yA; out.y1y = yB; out.yLo = a(-48);
      diag(93, a(-48), 36, a(142)); run(74, a(15), b(95)); run(55, a(79), L - 1); run(36, a(142), b(186)); // the near-left ladder, its sidings; 55 runs on into the arena
      diag(36, b(186), 93, b(50)); // the far-left ladder gathers 36 and 74 back into the pair (done 50 rows before the plan's end: the game blends the last rows into the arena, and only straight tracks may be in them)
      diag(131, a(12), 169, a(139)); run(150, a(75), b(100)); run(169, a(139), L - 1); // the near-right ladder, a little further on than the left one; 169 runs on into the arena
      diag(150, b(100), 131, b(50)); // the far-right ladder
      bend(93, a(-36), 112, a(28)); run(112, a(28), b(56)); out.buffer = { x: X(112), y: b(56) }; // a siding between the pair, to a buffer stop short of the boss's pad
      diag(74, a(149), 93, a(212)); diag(93, a(149), 74, a(212)); diag(131, a(109), 150, a(172)); diag(150, a(109), 131, a(172)); // crossovers
      // the yard's ground (cinder), from the main line's corridor to the strip's far side road
      out.top = new Int32Array(W); for (let x = 0; x < W; x++) out.top[x] = yB - 24 - Math.round(noise1(T.RAIL + 9, x * 0.09) * 20); // the cinder ends raggedly before the plan's end, grass beyond (as the arena's ground)
      { /* the cinder runs to the plan's end (the first pass and the loop), where the game dithers the plan into the arena's grass (no ragged edge with light wedges) */
        for (let x = out.x0; x <= out.x1; x++) for (let y = Math.max(0, a(-8)); y < L; y++) { const i = idx(x, y); if (Kr[i] === K.NONE) { Kr[i] = K.WORKS; Br[i] = -1; } } }
      // rolling stock on the sidings, never on the through lines or the tracks that run on into the arena
      for (const [o, lo, hi] of [[36, a(146), b(190)], [74, a(20), a(144)], [74, a(218), b(100)], [112, a(34), b(60)], [150, a(80), a(104)], [150, a(178), b(104)], [55, a(84), b(134)]]) {
        for (let y = lo, k = 0; y + 26 <= hi; y += 28, k++) if (rnd(T.RAIL, o * 31 + k, 80) < 0.86) out.wagons.push({ x: X(o), y0: y, h: 26, kind: (rnd(T.RAIL, o * 31 + k, 81) * 3) | 0, dmg: rnd(T.RAIL, o * 31 + k, 82) < Dy(y) * 0.5 }); }
      for (const [o, y, red] of [[74, a(15), true], [55, a(79), false], [36, a(142), true], [150, a(75), false], [169, a(139), true], [112, a(28), true], [36, b(186), true], [74, b(95), true], [150, b(100), false]]) out.signals.push({ x: X(o + 7), y: y - 2, red });
      for (const o of [93, 131, 55, 169]) out.signals.push({ x: X(o + 7), y: b(2), red: o === 93 || o === 169 }); // the exit signals into the arena
      for (const [o, y] of [[46, a(300)], [84, a(240)], [122, a(60)], [122, a(330)], [160, a(260)], [64, a(90)]]) out.lamps.push({ x: X(o), y }); // hooded yard lamps between the tracks
      plan.trainRuns.push({ x: X(93), y0: y0 + 521, y1: L - 1, line: 'pair' }, { x: X(131), y0: y0 + 521, y1: L - 1, line: 'pair' }, { x: X(55), y0: b(120), y1: L - 1, line: 'yard' }, { x: X(169), y0: a(139), y1: L - 1, line: 'yard' });
    } else plan.trainRuns.push({ x: X(93), y0: y0 + 521, y1: L - 1, line: 'pair' }, { x: X(131), y0: y0 + 521, y1: L - 1, line: 'pair' });
    for (const xs of lines) RL.lines.push({ id: 'yard', xs });
    return out;
  }
  const railNear = (x, y, m) => !!RL && RL.lines.some(l => { const xx = l.xs[clamp(Math.round(y), 0, L - 1)]; return xx === xx && Math.abs(x - xx) < m; });
  const zones = []; if (HB) zones.push({ x0: HB.x0, x1: HB.x1, y0: HB.yLo, y1: HB.yHi }); if (ST) zones.push(ST); if (YD && YD.y0y != null) zones.push({ x0: YD.x0, x1: YD.x1, y0: YD.yLo, y1: L - 1 }); if (AB) zones.push({ x0: AB.x0, x1: AB.x1, y0: AB.ya, y1: AB.yb }); if (FO) zones.push({ x0: FO.x0, x1: FO.x1, y0: FO.ya, y1: FO.yb }); // ground that streets stop at
  // the power station's site, reserved when a level needs it in a given stretch (powerAt): 64 px across and 150 rows on the roomier side of the
  // main road, clear of the rail corridor; streets stop at it like at the station
  // P.nightPower (the night kit's plans, nightFromSegs; the Campaign's plans are not touched): the builder's own minimum room (46 px, not 48), the site
  // kept 14 px clear of a branch line along the edge (the cooling towers reach the site's far side), and, where the stretch's middle has no room,
  // the site moved along its stretch in steps of 48 px
  const PW = (() => { if (!P.power || !P.powerAt) return null; const NP = !!P.nightPower, ymid = Math.round(L * (P.powerAt[0] + P.powerAt[1]) / 2), half = Math.round(L * (P.powerAt[1] - P.powerAt[0]) / 2) - 75;
    const br = NP && RL && RL.branch ? RL.branch : null;
    const at = ym => { const ya = ym - 75, yb = ym + 75; let lo = RL && RL.sr < 0 ? 28 : 4, hi = RL && RL.sr > 0 ? W - 29 : W - 5;
      if (br && Math.min(br.y1, br.yEnd) <= yb + 14 && Math.max(br.y1, br.yEnd) >= ya - 14) { if (br.xE > W / 2) hi = Math.min(hi, br.xE - 14 - 4); else lo = Math.max(lo, br.xE + 14 + 4); }
      let rr = 1e9, ll = 1e9; for (let y = ya; y <= yb; y += 3) { rr = Math.min(rr, hi - (MX(y) + AW(y) / 2 + 3)); ll = Math.min(ll, MX(y) - AW(y) / 2 - 3 - lo); }
      const site = s => { const room = s > 0 ? rr : ll; if (room < (NP ? 46 : 48)) return null; const wd = Math.min(64, room);
        let x0, x1; if (s > 0) { x0 = -1e9; for (let y = ya; y <= yb; y++) x0 = Math.max(x0, Math.ceil(MX(y) + AW(y) / 2 + 3)); x1 = x0 + wd - 1; } else { x1 = 1e9; for (let y = ya; y <= yb; y++) x1 = Math.min(x1, Math.floor(MX(y) - AW(y) / 2 - 3)); x0 = x1 - wd + 1; }
        return { s, x0, x1, y0: ya, y1: yb, pre: true }; };
      const onST = z => z && ST && z.x0 <= ST.x1 + 4 && z.x1 >= ST.x0 - 4 && z.y0 <= ST.y1 + 4 && z.y1 >= ST.y0 - 4; /* (the town's railway station already stands there: a level whose works come after its town, the night kit) */
      const s0 = rr >= ll ? 1 : -1, a = site(s0); return onST(a) ? (onST(site(-s0)) ? null : site(-s0)) : a; };
    if (!NP) return at(ymid);
    for (const d of [0, -48, 48, -96, 96]) { if (Math.abs(d) > Math.max(0, half)) continue; const z = at(ymid + d); if (z) return z; } return null; })(); if (PW) zones.push(PW);
  const inZone = (x, y, m) => zones.some(z => x >= z.x0 - m && x <= z.x1 + m && y >= z.y0 - m && y <= z.y1 + m);
  // 2a''. quarters. A town grows in stretches of different age, and each stretch has its own street pattern, so the blocks are not copies of
  // each other and the seams between quarters give skewed junctions and odd-shaped blocks, as in a real town:
  //   'fields'  the suburb's lanes lie on the old field strips' edges, straight and square to the main road, and run on into the fields as farm tracks
  //   'grid'    a planned quarter: straight cross streets tilted against the main road, straight streets along it that ignore its bends
  //   'follow'  the old pattern: streets that follow the main road's bends, each cross street a little askew
  const quarters = [];
  { let y = 0, q = 0, yPk = 0; for (let yy = 0; yy < L; yy++) if (plan.U[yy] > plan.U[yPk] + 1e-6) yPk = yy; // the old core, around the market square, is never a planned grid
    while (y < L) {
      const len = Math.round(lerp(P.quarterLen[0], P.quarterLen[1], rnd(T.QTR, q))), U = Uy(y + len / 2), r = rnd(T.QTR, q, 1);
      let style = U < P.fieldLanesU ? 'fields' : r < P.gridChance ? 'grid' : 'follow';
      const iA = P.industryAt, inA = iA && (Array.isArray(iA[0]) ? iA : [iA]).some(r => (y + len / 2) / L >= r[0] && (y + len / 2) / L <= r[1]); // industryAt: the share of the length where every quarter is works (and nowhere else); a list of ranges for several stretches
      if (iA ? inA && !(OT && y < OT.cy + OT.ry + 60 && y + len > OT.cy - OT.ry - 60) : P.industry && U >= 0.25 && U <= P.industryMaxU && rnd(T.QTR, q, 7) < P.industry && (P.industry >= 0.7 || Math.abs(y + len / 2 - yPk) > len / 2 + 160) && !(OT && y < OT.cy + OT.ry + 60 && y + len > OT.cy - OT.ry - 60)) style = 'industry'; // an industrial estate: wide straight service roads
      if (style === 'grid' && RVs.some(R => y < R.yMax + 30 && y + len > R.yMin - 30)) style = 'follow'; // the riverside streets set the pattern there
      if (style === 'grid' && y < yPk + 130 && y + len > yPk - 130) style = 'follow';
      if (style === 'grid' && OT && y < OT.cy + OT.ry + 60 && y + len > OT.cy - OT.ry - 60) style = 'follow';
      const slope = style === 'grid' ? (rnd(T.QTR, q, 2) < 0.5 ? -1 : 1) * lerp(P.gridTilt[0], P.gridTilt[1], Math.pow(rnd(T.QTR, q, 3), P.gridTiltBias)) : 0; // most grids lean a little, steep ones are rare
      quarters.push({ id: q, y0: y, y1: Math.min(L, y + len), style, slope, lean: (rnd(T.QTR, q, 6) - 0.5) * 0.1, scale: style === 'industry' ? 1.5 + rnd(T.QTR, q, 4) * 0.4 : lerp(P.blockScale[0], P.blockScale[1], rnd(T.QTR, q, 4)), off: 0.88 + rnd(T.QTR, q, 5) * 0.24 });
      y += len; q++;
    }
  }
  if (P.industryAt) { /* a works stretch that asked for its estate: if no quarter's centre fell in it (or the old town's ring took them), the nearest quarter outside the ring becomes industrial; a plan that has one is not touched */
    for (const r of Array.isArray(P.industryAt[0]) ? P.industryAt : [P.industryAt]) { const a = r[0] * L, b = r[1] * L, mid = (a + b) / 2;
      if (quarters.some(q => q.style === 'industry' && (q.y0 + q.y1) / 2 >= a && (q.y0 + q.y1) / 2 <= b)) continue;
      let best = null; for (const q of quarters) { if (OT && q.y0 < OT.cy + OT.ry + 60 && q.y1 > OT.cy - OT.ry - 60) continue; if (!best || Math.abs((q.y0 + q.y1) / 2 - mid) < Math.abs((best.y0 + best.y1) / 2 - mid)) best = q; }
      if (best) { best.style = 'industry'; best.slope = 0; best.scale = 1.5 + rnd(T.QTR, best.id, 4) * 0.4; } } }
  const qAt = y => { for (const q of quarters) if (y < q.y1) return q; return quarters[quarters.length - 1]; };
  plan.quarters = quarters; plan.tracks = []; if (FO) plan.tracks.push(FO.track);
  // the y of a cross street at an x, or null if it does not reach that x
  const crossYat = (S, x) => { const i = Math.round(x) - S.pts[0][0]; return i >= 0 && i < S.pts.length ? S.pts[i][1] : null; };
  // 2b'. roundabouts (Stern): a round place on the main road with a column on a lawn in the middle; a cross street leaves it on each side and
  // diagonal avenues run out from it, as at the Grosser Stern in Berlin. Chosen first, so the cross streets make room for them.
  plan.stars = [];
  if (P.stars) { const cands = []; for (const q of quarters) cands.push(q.y0, Math.round((q.y0 + q.y1) / 2));
    cands.sort((a, b) => rnd(T.STAR, a) - rnd(T.STAR, b));
    for (const y of cands) { if (plan.stars.length >= P.stars * Math.max(1, Math.floor(L / 1800))) break;
      if (y < 80 || y > L - 80 || Uy(y) < 0.6 || past(y, 100) || (OT && Math.abs(y - OT.cy) < OT.ry + 80) || RVs.some(R => y > R.yMin - 70 && y < R.yMax + 70) || plan.stars.some(o => Math.abs(o.y - y) < 420) || (ST && y > ST.y0 - 60 && y < ST.y1 + 60) || (RL && RL.branch && y > Math.min(RL.branch.y0, RL.branch.y1) - 40 && y < Math.max(RL.branch.y0, RL.branch.y1) + 40) || (HB && y > HB.yLo - 60 && y < HB.yHi + 60)) continue;
      const x = MX(y); if (x < 44 || x > W - 44) continue;
      plan.stars.push({ x, y, ro: P.star.ro, ri: P.star.ri, k: 0.55 + rnd(T.STAR, y, 1) * 0.25, done: false }); } }
  // 2b. cross streets, across the main road; spacing shrinks with U and with the quarter's block size. Each side of the main road has its own
  // (staggered crossroads outside the centre), except in a planned grid, where they cross the main road as one straight line.
  const cross = { '-1': [], '1': [] };
(() => {   { let y = 0, n = 0;
    while (y < L && Uy(y) < P.crossMinU) y += 4;
    while (y < L - 20) {
      const star = plan.stars.find(o => !o.done && o.y < y + 30); if (star) { star.done = true; y = star.y; } // a roundabout's own cross streets
      const stn = !star && ST && !ST.done && ST.y < y + 30; if (stn) { ST.done = true; y = ST.y; } // the station street, to the station's square
      const xing = !star && !stn && XR && !XR.done && XR.y < y + 30; if (xing) { XR.done = true; y = XR.y; } // the crossing main road, right across the strip
      const U = Uy(y), Q = qAt(y);
      for (const s of [-1, 1]) {
        let yc = star ? star.y : stn ? ST.y : xing ? XR.y : y + (Q.style === 'grid' || Q.style === 'industry' ? 0 : Math.round((rnd(T.CROSS, n, s + 2) - 0.5) * P.stagger * (U < 0.75 ? 1 : 0.6))); // staggered crossroads, except in a planned grid
        if (!star && !stn && !xing && Q.style === 'fields') { let best = yc, bd = 1e9; for (const e of rowEdges) { const dd = Math.abs(e - yc); if (dd < bd) { bd = dd; best = e; } } yc = best; } // on the edge between two field strips
        if (yc < 6 || yc > L - 7 || (!star && plan.stars.some(o => Math.abs(o.y - yc) < P.crossMinGap + 4)) || (!stn && ST && Math.abs(ST.y - yc) < P.crossMinGap + 4) || (!xing && XR && Math.abs(XR.y - yc) < P.crossMinGap + 4) || past(yc, P.crossMinGap)) continue;
        let xa = MX(yc), xEdge = xa + s * AW(yc) / 2;
        if (star) { xa = star.x + s * (star.ro - 2); xEdge = star.x + s * (star.ro + 2); }
        if (OT && !star) { const dy = Math.abs(yc - OT.cy); if (dy < OT.ry + OT.rw / 2 + 16) { if (dy > OT.ry * 0.72) continue; // none across the old town: they start at the ring, and none near its ends
          xa = octr(yc) + s * ovalHalf(yc, 0); xEdge = octr(yc) + s * (ovalHalf(yc, OT.rw / 2) + 1); if (xEdge < 3 || xEdge > W - 4) continue; } }
        const slope = star || stn ? 0 : Q.style === 'grid' ? Q.slope : Q.style === 'follow' ? (rnd(T.CROSS, n, s + 11) - 0.5) * 2 * P.followSkew : 0;
        const bend = !star && !stn && Q.style === 'follow' && U < 0.8 ? (rnd(T.CROSS, n, s + 7) - 0.5) * 4 : 0;
        const line = xing ? xx => XR.yAt(clamp(xx, 0, W - 1)) : (xx, f) => yc + slope * (xx - xa) + bend * Math.sin(f * Math.PI);
        let x = xEdge, ext = 0;
        while (x > 2 && x < W - 3 && (xing || uAt(x, line(x, ext / 80)) >= P.crossEndU)) { x += s; ext++; }
        const runsOff = x <= 2 || x >= W - 3; if (runsOff) ext += 8; // reaches the edge of the strip: run off it
        if (ext < 22) continue;
        const coll = U >= 0.6 || Q.style === 'industry' || xing, w = xing ? P.crossroads.w : coll ? P.widths.collector : P.widths.local; // service roads and the crossing road take lorries and tanks
        const pts = [], xb = Math.round(clamp(xEdge + s * ext, -1, W)), xr = Math.round(xa); // from the main road's centre, so the carriageways join
        for (let xx = Math.min(xr, xb); xx <= Math.max(xr, xb); xx++) { if (xx < 0 || xx >= W) continue; const f = clamp(Math.abs(xx - xEdge) / Math.max(1, ext), 0, 1); pts.push([xx, line(xx, f), w]); }
        // inside the strip, out of the river, and never too close to the previous cross street on this side (where a tilted quarter meets a straight one)
        let clipped = false; // streets end where they meet the harbour or the station (the station street at the station's square)
        { const ord = s > 0 ? pts : pts.slice().reverse(); let k = 0; while (k < ord.length && !inZone(ord[k][0], ord[k][1], stn ? 0 : 4) && !(s === (CO && CO.cs) && seaSide(ord[k][0], ord[k][1], 0))) k++; // ... or at the waterfront street
          if (k < ord.length && CO && s === CO.cs && seaSide(ord[k][0], ord[k][1], 0) && k + 1 < ord.length) k++; // onto its carriageway
          if (k < ord.length) { clipped = true; const keep = ord.slice(0, k); pts.length = 0; for (const p of (s > 0 ? keep : keep.reverse())) pts.push(p); } }
        if (pts.length < 2 || (clipped && Math.abs(pts[s > 0 ? pts.length - 1 : 0][0] - xa) < AW(yc) / 2 + 22)) continue;
        let ok = pts.every(p => p[1] >= 6 && p[1] <= L - 7 && !riverAt(p[1]) && !past(p[1], 14));
        const prev = cross[s][cross[s].length - 1];
        if (ok && prev) for (const p of pts) { const yp = crossYat(prev, p[0]); if (yp !== null && p[1] - yp < P.crossMinGap) { if (star) { prev.dead = true; cross[s].pop(); } else ok = false; break; } } // a roundabout's street wins
        if (!ok) continue;
        const S = addStreet({ cls: coll ? 'collector' : 'local', axis: 'h', tank: coll, pts, yc, side: s, x0: pts[0][0], x1: pts[pts.length - 1][0], w, slope, quarter: Q.id, station: stn || undefined, xroad: xing || undefined });
        cross[s].push(S);
        if (Q.style === 'fields' && !runsOff && !clipped) { const tp = []; for (let xx = xb + s; xx >= 0 && xx < W; xx += s) tp.push([xx, line(xx, 1)]); if (tp.length > 12) plan.tracks.push(tp); } // on into the fields as a farm track
      }
      y += Math.max(30, lerp(P.crossSpacing[0], P.crossSpacing[1], smooth(0.15, 1, U)) * Q.scale * (Q.style === 'fields' ? 0.7 : 1) * (0.85 + 0.3 * rnd(T.CROSS, n, 9))); n++; // lanes on every few field strips
    }
  } })();
  // riverside streets: along both banks, from the main road outward while in town, joined into the cross streets so that the streets
  // parallel to the main road end on them; collectors (tank routes) where the town is dense
  for (const R of RVs) {
    for (const bank of ['S', 'N']) for (const s of [-1, 1]) {
      const U = Uy(R.Y0), coll = U >= 0.6, w = coll ? P.widths.collector : P.widths.local, hb = HB && HB.river === R.id && HB.bank === bank && HB.s === s;
      const yAt = x => { const sh = hb ? (HB.D + 3) * smooth(0, 1, s > 0 ? (x - HB.x0 + 14) / 14 : (HB.x1 + 14 - x) / 14) : 0; return bank === 'N' ? R.yc[x] + R.hw[x] + 2 + w / 2 + sh : R.yc[x] - R.hw[x] - 2 - w / 2 - sh; }; // round the harbour's land side
      const x0 = Math.round(MX(R.Y0)), pts = []; let x = x0;
      while (x >= 0 && x < W && (uAt(x, yAt(x)) >= 0.33 || (hb && pts.length > 20))) { pts.push([x, yAt(x), w]); x += s; } // it serves the harbour to the strip's edge
      if (pts.length < 24) continue; pts.sort((a, b) => a[0] - b[0]);
      const S = addStreet({ cls: coll ? 'collector' : 'local', axis: 'h', tank: coll, pts, yc: yAt(x0), side: s, x0: pts[0][0], x1: pts[pts.length - 1][0], w, quay: bank, river: R.id });
      cross[s].push(S);
    }
  }
  if (CO && CO.endStreet) for (const s of ['-1', '1']) cross[s].push(CO.endStreet); // streets along the main road end at the end quay's street
  for (const s of ['-1', '1']) cross[s].sort((a, b) => a.yc - b.yc);

  // 2c. streets along the main road between pairs of cross streets on the same side: collectors, then outer local streets.
  // A segment exists only where both cross streets reach it, so every one ends in a T-junction; some are left out so blocks vary.
  // Its line depends on the quarter: in 'follow' it keeps an offset from the main road and so follows its bends; elsewhere it is straight
  // (with a slight lean), so the main road's bends leave blocks of changing depth between them.
  function parallel(s, lineAt, cls, minU, chance, tag) {
    const list = cross[s];
    for (let k = 0; k + 1 < list.length; k++) {
      const A = list[k], Bc = list[k + 1], ym = (A.yc + Bc.yc) / 2, U = Uy(ym), overRiver = A.quay === 'S' && Bc.quay === 'N' && A.river === Bc.river, OR = overRiver ? RVs[A.river] : null, Q = qAt(ym), jog = Q.style === 'follow' ? 1 + (rnd(tag, k, s + 5) - 0.5) * 2 * P.followJog : 1, lx = y => MX(y) + (lineAt(s, y, Q) - MX(y)) * jog; // old streets jog a little at each junction
      if (overRiver && plan.bridges.some(b => b.river === OR.id)) continue; // one more street crosses each river on a bridge: a collector, or the outer street past the island
      if (!overRiver && (U < minU || rnd(tag, k, s + 3) > chance || (Q.style === 'industry' && cls === 'local'))) continue;
      const xm = lx(ym); if (xm < 8 || xm > W - 9 || uAt(xm, ym) < 0.42) continue;
      if (overRiver && OR.island && Math.abs(xm - OR.ix) < OR.rx + 16) continue; // the collector's bridge must be clear of the island
      let ya = crossYat(A, lx(A.yc)), yb = crossYat(Bc, lx(Bc.yc));
      if (ya === null || yb === null) continue;
      ya = crossYat(A, lx(ya)) ?? ya; yb = crossYat(Bc, lx(yb)) ?? yb; // where the line actually meets a tilted cross street
      const tank = (cls === 'collector' || overRiver) && U >= 0.65 && A.tank && Bc.tank, w = tank ? P.widths.collector : P.widths.local, pts = []; // a tank route must join tank routes at both ends
      const y0 = Math.round(ya), y1 = Math.round(yb);
      let ok = y1 - y0 > 12;
      for (let y = y0; ok && y <= y1; y++) { const x = lx(y); if (x < 6 || x > W - 7 || Math.abs(x - MX(y)) < AW(y) / 2 + P.minBlockDepth || inOval(x, y, OT ? OT.rw / 2 + P.minBlockDepth : 0) || inZone(x, y, 6) || railNear(x, y, 16) || sideSea(x, y, 22) || past(y, -2)) { ok = false; break; } pts.push([x, y, w]); }
      if (ok) { const S = addStreet({ cls: tank ? 'collector' : 'local', axis: 'v', tank, pts, y0, y1, side: s, off: Math.abs(xm - MX(ym)), quarter: Q.id }); if (overRiver) plan.bridges.push({ street: S.id, x: Math.round(pts[(pts.length / 2) | 0][0]), kind: 'collector', river: OR.id }); }
    }
  }
  const phC = rnd(T.COL, 1) * 6.283;
  const colOff = y => lerp(P.collectorOffset[0], P.collectorOffset[1], Uy(y)) + 6 * Math.sin(y * 0.004 + phC);
  const outGap = y => lerp(64, 50, Uy(y)) + 4 * Math.sin(y * 0.006 + phC * 2);
  const colLine = (s, y, Q) => { if (Q.style === 'follow') return MX(y) + s * colOff(y) * Q.off; const yq = clamp((Q.y0 + Q.y1) / 2, 0, L - 1); return MX(yq) + s * colOff(yq) * Q.off + Q.lean * (y - yq); };
  const outLine = (s, y, Q) => colLine(s, y, Q) + s * outGap(Q.style === 'follow' ? y : (Q.y0 + Q.y1) / 2);
  for (const s of [-1, 1]) { parallel(s, colLine, 'collector', P.collectorMinU, 1 - P.blockMergeChance, T.COL); parallel(s, outLine, 'local', P.outerLocalMinU, P.outerLocalChance, T.LOC); }

  (() => { if (OT) { // the ring boulevard, in four arcs (two along x at the ends, two along y at the sides) so each is a plain street; a tank route
    const th = Math.atan(OT.ry / OT.rx), a = OT.rx * Math.cos(th), b = OT.ry * Math.sin(th);
    if (OT.green && !OT.round) for (const sx of [-1, 1]) { const pts = [], y0 = Math.ceil(OT.cy - OT.ry - GREEN_FLARE), y1 = Math.floor(OT.cy + OT.ry + GREEN_FLARE); for (let y = y0; y <= y1; y++) pts.push([MX(y) + sx * laneOff(y), y, OT.rw]); // the green's two lanes leave the main road and meet it again
      addStreet({ cls: 'ring', axis: 'v', tank: true, pts, y0, y1, side: sx }); }
    else for (const sy of [-1, 1]) { const pts = []; for (let x = Math.floor(OT.cx - a - 3); x <= Math.ceil(OT.cx + a + 3); x++) { const t = (x - OT.cx) / OT.rx; if (t * t < 1) pts.push([x, OT.cy + sy * OT.ry * Math.sqrt(1 - t * t), OT.rw]); }
      addStreet({ cls: 'ring', axis: 'h', tank: true, pts, yc: OT.cy + sy * OT.ry, side: sy, x0: pts[0][0], x1: pts[pts.length - 1][0], w: OT.rw }); }
    if (!OT.green || OT.round) for (const sx of [-1, 1]) { const pts = [], y0 = Math.floor(OT.cy - b - 3), y1 = Math.ceil(OT.cy + b + 3); for (let y = y0; y <= y1; y++) { const t = (y - OT.cy) / OT.ry; pts.push([OT.cx + sx * OT.rx * Math.sqrt(Math.max(0, 1 - t * t)), y, OT.rw]); }
      addStreet({ cls: 'ring', axis: 'v', tank: true, pts, y0, y1, side: sx }); }
    // the old town's lanes: narrow and winding, from the main road out to the ring, a few joined by lanes along the main road; none in the zone
    const Z = OT.zone, lanes = { '-1': [], '1': [] }; let y = OT.cy - OT.ry + OT.rw + 6 + rnd(T.OLD, 3) * 8, n = 0;
    while (!OT.green && y < OT.cy + OT.ry - OT.rw - 6) {
      for (const s of [-1, 1]) {
        const yc = Math.round(y + (rnd(T.OLD, n, s + 5) - 0.5) * 9); if (s === Z.s && yc > Z.y0 - 5 && yc < Z.y1 + 5) continue;
        const xa = MX(yc), slope = (rnd(T.OLD, n, s + 7) - 0.5) * 0.36, amp = 1.2 + rnd(T.OLD, n, s + 9) * 2.4, ph = rnd(T.OLD, n, s + 11) * 6.283;
        const line = xx => yc + slope * (xx - xa) + amp * (Math.sin((xx - xa) * 0.085 + ph) - Math.sin(ph));
        const pts = []; for (let xx = Math.round(xa); xx > 1 && xx < W - 2; xx += s) { const yy = line(xx); pts.push([xx, yy, P.oldTown.lane]); if (!inOval(xx, yy, 0)) break; } // ends on the ring's carriageway
        if (Math.abs(pts[pts.length - 1][0] - xa) - AW(yc) / 2 < 16) continue;
        pts.sort((p1, p2) => p1[0] - p2[0]);
        const prev = lanes[s][lanes[s].length - 1]; let ok = true;
        if (prev) for (const p of pts) { const yp = crossYat(prev, p[0]); if (yp !== null && p[1] - yp < 17) { ok = false; break; } }
        if (!ok) continue;
        lanes[s].push(addStreet({ cls: 'local', axis: 'h', tank: false, pts, yc, side: s, x0: pts[0][0], x1: pts[pts.length - 1][0], w: P.oldTown.lane, old: true }));
      }
      y += 17 + rnd(T.OLD, n, 13) * 12; n++;
    }
    for (const s of [-1, 1]) for (let k = 0; k + 1 < lanes[s].length; k++) { // lanes along the main road, between two lanes, winding a little
      const A = lanes[s][k], Bc = lanes[s][k + 1], ym = (A.yc + Bc.yc) / 2; if (rnd(T.OLD, k, s + 20) > 0.85) continue;
      const xe = MX(ym) + s * AW(ym) / 2, xr = octr(ym) + s * ovalHalf(ym, -OT.rw / 2); if ((xr - xe) * s < 40) continue;
      const xm = (xe + xr) / 2 + (rnd(T.OLD, k, s + 22) - 0.5) * 10, ph = rnd(T.OLD, k, s + 24) * 6.283, lx = yy => xm + 2.2 * Math.sin(yy * 0.11 + ph);
      if (s === Z.s && xm > Z.x0 - 6 && xm < Z.x1 + 6 && Bc.yc > Z.y0 - 6 && A.yc < Z.y1 + 6) continue;
      let ya = crossYat(A, xm), yb = crossYat(Bc, xm); if (ya === null || yb === null) continue; ya = Math.round(crossYat(A, lx(ya)) ?? ya); yb = Math.round(crossYat(Bc, lx(yb)) ?? yb);
      if (yb - ya < 14) continue; const pts = []; for (let yy = ya; yy <= yb; yy++) pts.push([lx(yy), yy, P.oldTown.lane]);
      addStreet({ cls: 'local', axis: 'v', tank: false, pts, y0: ya, y1: yb, side: s, old: true });
    }
  } })();
  for (const st of plan.stars) if (P.star.rays) for (const sx of [-1, 1]) for (const sy of [-1, 1]) { // diagonal avenues out of the roundabout
    const pts = []; for (let x = Math.round(st.x + sx * st.ro * 0.6); x > 1 && x < W - 2; x += sx) { const y = st.y + sy * st.k * Math.abs(x - st.x);
      if (y < 6 || y > L - 7 || riverAt(y) || inOval(x, y, OT ? OT.rw : 0) || uAt(x, y) < P.crossEndU || seaSide(x, y, 8)) break; pts.push([x, y, 8]); }
    if (pts.length < 26) continue; pts.sort((p1, p2) => p1[0] - p2[0]);
    addStreet({ cls: 'local', axis: 'h', tank: false, pts, yc: st.y, side: sx, x0: pts[0][0], x1: pts[pts.length - 1][0], w: 8, ray: true, slope: sy * sx * st.k });
  }
  (() => { if (RL) for (const l of RL.lines) layLine(l.xs); })(); // every line with its corridor, and rail bridges over the water
  if (YD && YD.y0y != null) for (let y = Math.max(0, YD.yLo); y < L; y++) for (let x = YD.x0; x <= YD.x1; x++) { if (y > YD.top[x]) continue; const i = idx(x, y); if (RM[i] === 4) RM[i] = 0; if (Kr[i] === K.NONE && y >= YD.y0y - 8) { Kr[i] = K.WORKS; Br[i] = -1; } } // cinder between the yard's tracks, no grass verges
  for (const st of plan.streets) if (!st.dead) (st.axis === 'v' ? paintV : paintH)(st);
  for (const st of plan.stars) { // the roundabout: a carriageway ring round a lawn with a column, a pavement outside
    for (let y = Math.floor(st.y - st.ro - 3); y <= st.y + st.ro + 3; y++) for (let x = Math.floor(st.x - st.ro - 3); x <= st.x + st.ro + 3; x++) { if (!inB(x, y)) continue;
      const r = Math.hypot(x + 0.5 - st.x, y + 0.5 - st.y), i = idx(x, y);
      if (r < st.ri) { Kr[i] = K.PLAZA; Br[i] = -4; } else if (r < st.ro) { Kr[i] = K.ROAD; Br[i] = -2; } else if (r < st.ro + 2.5 && Kr[i] !== K.ROAD && Kr[i] !== K.STREET) { Kr[i] = K.WALK; Br[i] = -2; } }
    const it = addItem({ t: 'monument', label: 'Victory column', round: true, x0: Math.floor(st.x - 3), y0: Math.floor(st.y - 3), w: 6, h: 6, acx: st.x, acy: st.y, r: 2.6, seed: h32(seed, 31000 + st.y), dmg: 0 });
    for (let y = it.y0; y < it.y0 + it.h; y++) for (let x = it.x0; x < it.x0 + it.w; x++) if (Math.hypot(x + 0.5 - st.x, y + 0.5 - st.y) < it.r) { Kr[idx(x, y)] = K.BLDG; Br[idx(x, y)] = it.id; }
  }
  (() => { if (OT) { // the green belt where the wall stood: a strip of park outside the ring along some of its length
    const bw = Math.round(lerp(P.oldTown.belt[0], P.oldTown.belt[1], rnd(T.OLD, 40))), a0 = rnd(T.OLD, 41) * 6.283, arcs = [[a0, a0 + 1.4 + rnd(T.OLD, 42)], [a0 + 3.1, a0 + 4.2 + rnd(T.OLD, 43)]];
    OT.belt = bw; OT.arcs = arcs;
    for (let y = Math.floor(OT.cy - OT.ry - OT.rw - bw); y <= OT.cy + OT.ry + OT.rw + bw; y++) for (let x = 0; x < W; x++) { if (!inB(x, y) || Kr[idx(x, y)] !== K.NONE) continue;
      if (inOval(x, y, OT.rw / 2) || !inOval(x, y, OT.rw / 2 + bw)) continue;
      let an = Math.atan2((y - OT.cy) / OT.ry, (x - OT.cx) / OT.rx); if (an < 0) an += 6.283;
      if (arcs.some(([p, q]) => (an >= p && an <= q) || (an + 6.283 >= p && an + 6.283 <= q))) { Kr[idx(x, y)] = K.PARK; Br[idx(x, y)] = -3; } }
  } })();
  for (const tp of plan.tracks) for (const [x, yc] of tp) for (let y = Math.round(yc) - 1; y <= Math.round(yc) + 1; y++) if (free(x, y) || (inB(x, y) && Kr[idx(x, y)] === K.WOOD)) Kr[idx(x, y)] = K.TRACK; // farm tracks: 3 px of dirt
  if (RVs.length) { // the main road's bridges: each run of deck under it
    let run = null; for (let y = 0; y < L; y++) { const x = Math.round(plan.mx[y]), b = Kr[idx(x, y)] === K.BRIDGE;
      if (b && !run) run = { y0: y, x }; if (!b && run) { plan.bridges.push({ street: 0, x: run.x, y0: run.y0, y1: y - 1, kind: 'arterial', river: (riverAt(run.y0) || RVs[0]).id }); run = null; } }
    for (const b of plan.bridges) if (b.y0 === undefined) { const st = plan.streets[b.street]; let y0 = null, y1 = null; for (const [x, y] of st.pts) if (Kr[idx(Math.round(x), y)] === K.BRIDGE) { if (y0 === null) y0 = y; y1 = y; } b.y0 = y0; b.y1 = y1; }
  }

  lap('streets');
  // 3. landmarks
  // 3a. the market square: at the densest point, on the wider side of the main road, its south edge on a cross street
  let peakY = 0; for (let y = 0; y < L; y++) if (plan.U[y] > plan.U[peakY] + 1e-6) peakY = y;
  // a public building around one or two courtyards: wings of thickness t on all sides (and a middle wing when long enough), with a tower or a
  // dome over the entrance on its front side. All its parts share a group, so their roofs and checks belong together.
  let grpN = 0;
  function hall(x0, y0, w, h, front, o) {
    if (!rectFree(x0, y0, w, h, 0)) return null;
    const g = ++grpN, t = o.thick || 7, run = -60000 - g, alongY = front === 'W' || front === 'E', parts = [];
    const mk = (x, y, ww, hh, ori, part) => { const it = addItem({ t: 'civic', label: o.label, part, x0: x, y0: y, w: ww, h: hh, ori, front, style: o.style || 'hip', roof: o.roof, seed: h32(seed, 40000 + g * 16 + parts.length), dmg: 0, run, group: g }); fill(x, y, ww, hh, K.BLDG, it.id); parts.push(it); return it; };
    fill(x0 + t, y0 + t, w - 2 * t, h - 2 * t, K.COURT, -1);
    if (!alongY) { mk(x0, y0, w, t, 'h', 'wing'); mk(x0, y0 + h - t, w, t, 'h', 'wing'); mk(x0, y0 + t, t, h - 2 * t, 'v', 'wing'); mk(x0 + w - t, y0 + t, t, h - 2 * t, 'v', 'wing'); if (o.middle && w >= 40) mk(x0 + (w >> 1) - (t >> 1), y0 + t, t, h - 2 * t, 'v', 'wing'); }
    else { mk(x0, y0, t, h, 'v', 'wing'); mk(x0 + w - t, y0, t, h, 'v', 'wing'); mk(x0 + t, y0, w - 2 * t, t, 'h', 'wing'); mk(x0 + t, y0 + h - t, w - 2 * t, t, 'h', 'wing'); if (o.middle && h >= 40) mk(x0 + t, y0 + (h >> 1) - (t >> 1), w - 2 * t, t, 'h', 'wing'); }
    const fx = front === 'W' ? x0 + t / 2 : front === 'E' ? x0 + w - t / 2 : x0 + w / 2, fy = front === 'S' ? y0 + t / 2 : front === 'N' ? y0 + h - t / 2 : y0 + h / 2;
    if (o.tower) mk(Math.round(fx - 3), Math.round(fy - 3), 6, 6, 'v', 'tower');
    if (o.dome) { const r = o.dome, it = addItem({ t: 'civic', label: o.label, part: 'dome', round: true, x0: Math.floor(fx - r), y0: Math.floor(fy - r), w: 2 * r + 2, h: 2 * r + 2, acx: fx, acy: fy, r, roof: 5, seed: h32(seed, 40000 + g * 16 + 15), dmg: 0, group: g });
      for (let y = it.y0; y < it.y0 + it.h; y++) for (let x = it.x0; x < it.x0 + it.w; x++) if (inB(x, y) && Math.hypot(x + 0.5 - fx, y + 0.5 - fy) < r) { Kr[idx(x, y)] = K.BLDG; Br[idx(x, y)] = it.id; } parts.push(it); }
    plan.civic.push({ label: o.label, x0, y0, w, h, group: g }); return { g, parts, fx, fy };
  }
  function roundBuilding(cx, cy, r, o) { // a round building (a domed hall, a gasometer), its pixels inside the circle
    const it = addItem(Object.assign({ round: true, x0: Math.floor(cx - r), y0: Math.floor(cy - r), w: 2 * r + 2, h: 2 * r + 2, acx: cx, acy: cy, r, dmg: 0, seed: h32(seed, 45000 + plan.items.length) }, o));
    for (let y = it.y0; y < it.y0 + it.h; y++) for (let x = it.x0; x < it.x0 + it.w; x++) if (inB(x, y) && Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < r) { Kr[idx(x, y)] = K.BLDG; Br[idx(x, y)] = it.id; }
    return it;
  }
  plan.civic = []; plan.works = []; plan.farms = []; plan.heaps = []; plan.steam = [];
  const isInd = y => qAt(y).style === 'industry';
  const civ = P.civic || {};
  const rectIs = (x0, y0, w, h, k) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (!inB(x, y) || Kr[idx(x, y)] !== k) return false; return true; };
  // 3a''. the harbour district: a works yard behind a quay wall, a basin cut into the bank with a quay round it, warehouses along the basin,
  // cranes on the quays, a works hall with a sawtooth roof and a chimney, and a harbour railway along the land side
  plan.basins = []; plan.cranes = []; plan.stacks = [];
  (() => { if (HB) { const dir = HB.dir, e = HB.edge;
    for (let x = HB.x0; x <= HB.x1; x++) { const eq = e(x); for (let k = -3; k <= HB.D; k++) { const y = Math.round(eq + dir * k); if (!inB(x, y)) continue; const i = idx(x, y); if (Kr[i] === K.BANK) Kr[i] = K.QUAY; else if (Kr[i] === K.NONE) { Kr[i] = K.WORKS; Br[i] = -1; } } }
    const bw = 20, bd = 32, bx = clamp(Math.round((HB.x0 + HB.x1) / 2 + (rnd(T.HB, 3) - 0.5) * 16 - bw / 2), HB.x0 + 20, HB.x1 - bw - 20);
    let mouth = dir > 0 ? 1e9 : -1e9; for (let x = bx - 2; x < bx + bw + 2; x++) mouth = dir > 0 ? Math.min(mouth, e(x)) : Math.max(mouth, e(x));
    const yE = Math.round(mouth) + dir * bd;
    for (let x = bx - 2; x < bx + bw + 2; x++) for (let y = Math.round(e(x)) - dir; dir > 0 ? y <= yE + 2 : y >= yE - 2; y += dir) { if (!inB(x, y)) continue; const i = idx(x, y);
      Kr[i] = (x < bx || x >= bx + bw || (dir > 0 ? y > yE : y < yE)) ? K.QUAY : K.RIVER; Br[i] = -1; }
    const bs = { x0: bx, x1: bx + bw - 1, ya: Math.min(Math.round(mouth), yE), yb: Math.max(Math.round(mouth), yE), dir }; plan.basins.push(bs);
    for (const [wx, sd] of [[bx - 17, -1], [bx + bw + 5, 1]]) { let ee = dir > 0 ? -1e9 : 1e9; for (let x = wx; x < wx + 12; x++) ee = dir > 0 ? Math.max(ee, e(x)) : Math.min(ee, e(x));
      const wy = dir > 0 ? Math.ceil(ee) + 4 : Math.floor(ee) - 4 - 30; if (!rectIs(wx, wy, 12, 30, K.WORKS)) continue;
      const it = addItem({ t: 'works', label: 'Warehouse', x0: wx, y0: wy, w: 12, h: 30, ori: 'v', style: rnd(T.HB, wx) < 0.3 ? 'flat' : 'gable', roof: rnd(T.HB, wx, 1) < 0.5 ? 1 : 3, seed: h32(seed, 52000 + wx), dmg: 0 }); fill(wx, wy, 12, 30, K.BLDG, it.id);
      plan.cranes.push({ x: sd < 0 ? bx - 3 : bx + bw + 2, y: Math.round(mouth) + dir * (6 + (sd > 0 ? 12 : 0)), dx: -sd, dy: dir * 0.35 }); } // cranes swing their jibs over the basin
    { const far = (HB.x1 - (bx + bw)) > (bx - HB.x0) ? [bx + bw + 20, HB.x1 - 3] : [HB.x0 + 3, bx - 20], hw = Math.min(28, far[1] - far[0] - 2), hx = Math.round(far[0] + (far[1] - far[0] - hw) / 2);
      if (hw >= 16) { let ee = dir > 0 ? -1e9 : 1e9; for (let x = hx; x < hx + hw; x++) ee = dir > 0 ? Math.max(ee, e(x)) : Math.min(ee, e(x));
        const hy = dir > 0 ? Math.ceil(ee) + 9 : Math.floor(ee) - 9 - 18;
        if (rectIs(hx, hy, hw, 18, K.WORKS)) { const it = addItem({ t: 'works', label: 'Works', x0: hx, y0: hy, w: hw, h: 18, ori: 'h', style: 'saw', roof: 3, seed: h32(seed, 53000), dmg: 0 }); fill(hx, hy, hw, 18, K.BLDG, it.id);
          const cx = hx + hw - 4, cy = dir > 0 ? hy + 18 + 5 : hy - 5; if (rectIs(cx - 3, cy - 3, 6, 6, K.WORKS)) { roundBuilding(cx, cy, 2.7, { t: 'works', label: 'Chimney', part: 'chimney' }); plan.stacks.push({ x: cx, y: cy }); }
          plan.cranes.push({ x: Math.round(hx + hw / 2), y: Math.round(ee) + dir * 3, dx: 0.3, dy: -dir }); } } } // a crane on the river quay, its jib over the river
    for (let x = HB.x0; x <= HB.x1; x++) { if (x >= bx - 3 && x <= bx + bw + 2) continue; const y = e(x) + dir * (HB.D - 6); if (inB(x, Math.round(y)) && (Kr[idx(x, Math.round(y))] === K.WORKS || Kr[idx(x, Math.round(y))] === K.RAIL)) layTrackH(x, y); } // the harbour railway along the land side
  } })();
  // 3a0. the port, with room for the game's warships, which sail straight north or south on the water: a destroyer is 28 px wide and 80 long,
  // a submarine 12 by 46, the flagship (the battleship boss) 80 by 232 in the middle of the strip. Every harbour keeps a straight fairway
  // 40 px wide clear from its quay out to the open sea (plan.shipLanes), and beyond the end breakwater a fleet area of at least 96 by 240 px
  // stays open (plan.fleetArea). The end harbour (horizontal, the sea north or south of the quay): finger piers out from the quay with ships
  // moored along them, a channel at least 28 px wide beyond their heads, a breakwater across with a 40 px entrance (on the fairway) between two
  // lighthouses; the U-boat bunker at the land-side end, a shipyard at the other ('end' form); warehouses, cranes and the harbour railway on the
  // quayside. The side harbour: short piers, a channel 36 px wide between their heads and the breakwater (the fairway: a destroyer passes),
  // open at its far end; in the 'side' form with its own bunker, shipyard and lighthouses, in the 'corner' form opening into the end harbour.
  plan.ships = []; plan.gantries = []; plan.shipLanes = []; plan.fleetArea = null;
  (() => { if (!CO) return; const cs = CO.cs, hd = CO.hd, mw = 5, CH = 28, CS = P.coast.sideChannel || 41, FW = 40, kinds = ['freighter', 'freighter', 'tanker', 'coaster'];
    const fillR = (x0, x1, y0, y1, k, br, only) => { for (let y = Math.round(Math.min(y0, y1)); y <= Math.max(y0, y1); y++) for (let x = Math.round(Math.min(x0, x1)); x <= Math.max(x0, x1); x++) { if (!inB(x, y)) continue; const i = idx(x, y); if (only && !only.includes(Kr[i])) continue; Kr[i] = k; Br[i] = br; } };
    const bunker = (x0, y0, w, h) => addItem({ t: 'works', label: 'U-boat bunker', part: 'bunker', x0, y0, w, h, ori: 'v', style: 'flat', roof: 3, seed: h32(seed, 64000 + x0 + y0), dmg: 0 });
    const port = { piers: 0 }, seaWs = cs > 0 ? W - CO.qx : CO.qx, PLs = Math.max(20, Math.min(P.coast.pier[1], Math.floor(seaWs - CS - mw - 6))), sideLaneX = CO.side ? CO.qx + cs * (PLs + 17) : null; // the side fairway: 30 px of the channel next to the pier heads (a destroyer is 28)
    let yM = null;
    // the end harbour
    if (CO.yC !== null && CO.mode !== 'beach' && CO.mode !== 'shore') { const yQ = CO.yC, PLh = 40 + ((rnd(T.SEA, 6) * 10) | 0), Y = d => yQ + hd * d; yM = Y(PLh + CH); // Y: d px from the quay out to sea
      const xLand = cs > 0 ? 0 : W - 1, xMoleEnd = CO.side ? CO.qx + cs * (PLs + CS) : (cs > 0 ? W - 1 : 0), XA = d => xLand + cs * d, span = Math.abs(xMoleEnd - xLand);
      // the fairway: on the side channel in a corner harbour (ships sail straight on), otherwise somewhere along the quay clear of the bunker
      const fx = CO.side ? Math.round(sideLaneX) : Math.round(XA(74)), gx0 = fx - FW / 2, gx1 = fx + FW / 2 - 1; // in the 'end' form right beside the bunker, the piers beyond
      fillR(xLand, xMoleEnd, yM, Y(PLh + CH + mw - 1), K.QUAY, -11, [K.SEA]); fillR(gx0, gx1, yM, Y(PLh + CH + mw - 1), K.SEA, -10);
      for (let y = Math.min(yQ, yM); y <= Math.max(yQ, yM); y++) for (let x = 0; x < W; x++) if (Kr[idx(x, y)] === K.SEA && (x - xMoleEnd) * cs <= 0) Br[idx(x, y)] = -10; // calm water in the harbour
      roundBuilding(gx0 - 3, Y(PLh + CH + 2), 3, { t: 'works', label: 'Lighthouse', part: 'lighthouse', red: true }); roundBuilding(gx1 + 4, Y(PLh + CH + 2), 3, { t: 'works', label: 'Lighthouse', part: 'lighthouse', red: false });
      port.mole = [{ x: gx0 - 10, y: Y(PLh + CH + 2) }, { x: gx1 + 10, y: Y(PLh + CH + 2) }];
      const laneFree = (xa, xb) => Math.max(xa, xb) < gx0 - 4 || Math.min(xa, xb) > gx1 + 4; // keep piers and their ships off the fairway
      // the U-boat bunker at the land-side end, astride the quay, its four pens open to the sea
      { const bx0 = Math.round(Math.min(XA(4), XA(50))), by0 = Math.round(Math.min(Y(-16), Y(25))), it = bunker(bx0, by0, 47, 42);
        for (let y = it.y0; y < it.y0 + it.h; y++) for (let x = bx0; x < bx0 + it.w; x++) { const k = Math.floor((x - bx0 - 4) / 11), pen = (y - yQ) * hd > 14 && k >= 0 && k < 4 && (x - bx0 - 4) % 11 < 7; if (pen) { Kr[idx(x, y)] = K.SEA; Br[idx(x, y)] = -10; } else { Kr[idx(x, y)] = K.BLDG; Br[idx(x, y)] = it.id; } }
      }
      // piers out from the quay, ships along them
      const piers = []; for (let d = CO.side ? 62 : 120; d < span - (CO.side ? 30 : 46); d += 38) { const px = Math.round(XA(d)); if (laneFree(px - 19, px + 18)) piers.push(d); }
      piers.forEach((d, k) => { const px = Math.round(XA(d)); fillR(px - 7, px + 6, yQ, Y(PLh), K.WORKS, -1, [K.SEA]);
        for (let q = 0; q <= PLh; q++) for (const x of [px - 7, px + 6]) if (inB(x, Y(q))) Kr[idx(x, Y(q))] = K.QUAY; fillR(px - 7, px + 6, Y(PLh), Y(PLh), K.QUAY, -1);
        const it = addItem({ t: 'works', label: 'Pier shed', x0: px - 3, y0: Math.round(Math.min(Y(4), Y(PLh - 5))), w: 7, h: PLh - 9, ori: 'v', style: rnd(T.SEA, px, 1) < 0.5 ? 'gable' : 'flat', roof: rnd(T.SEA, px, 2) < 0.5 ? 1 : 3, seed: h32(seed, 65000 + k), dmg: 0 }); fill(it.x0, it.y0, it.w, it.h, K.BLDG, it.id);
        for (const q of [8, 22, 36]) { plan.cranes.push({ x: px - 6, y: Y(q), dx: -1, dy: 0.3 * hd }); plan.cranes.push({ x: px + 5, y: Y(q + 5), dx: 1, dy: 0.3 * hd }); }
        for (const [x0, sd] of [[px + 8, 1], [px - 18, -1]]) { if (rnd(T.SEA, px, sd + 5) < 0.2 || (sd < 0 && k === 0 && d - 50 < 26)) continue; const len = Math.min(PLh - 2, 30 + ((rnd(T.SEA, px, sd + 7) * 10) | 0));
          plan.ships.push({ kind: kinds[(rnd(T.SEA, px, sd + 9) * 4) | 0], ori: 'v', bow: hd, x0, y0: Math.round(Math.min(Y(2), Y(1 + len))), w: 10, h: len, dmg: rnd(T.SEA, px, sd + 11) < Dy(yQ) * 0.5 }); } });
      port.piers += piers.length;
      { const sx = Math.round(Math.min(XA(span * 0.3), XA(span * 0.3 + 34))); if (laneFree(sx, sx + 34)) plan.ships.push({ kind: 'freighter', ori: 'h', bow: -cs, x0: sx, y0: Math.round(Y(PLh + CH / 2)) - 5, w: 34, h: 10 }); } // a ship under way in the channel, off the fairway
      if (!CO.side) { for (let q = 0; q < 2; q++) { const sx = Math.round(XA(span - 44 + q * 16)); if (!laneFree(sx, sx + 9)) continue; fillR(sx, sx + 9, Y(-12), Y(38), K.QUAY, -12, [K.SEA, K.WORKS]); plan.ships.push({ kind: 'hull', ori: 'v', bow: hd, x0: sx, y0: Math.round(Math.min(Y(-6), Y(33))), w: 9, h: 40 }); }
        for (const q of [2, 26]) plan.gantries.push({ h: true, y: Y(q), x0: Math.round(Math.min(XA(span - 46), XA(span - 14))), x1: Math.round(Math.max(XA(span - 46), XA(span - 14))) }); }
      for (let d = 56; d < span - 8; d += 22) plan.cranes.push({ x: Math.round(XA(d)), y: Y(-3), dx: 0.25, dy: hd });
      const wy0 = hd > 0 ? yQ - 16 : yQ + 5;
      for (let d = 56; d + 30 < span; ) { const len = 28 + ((rnd(T.SEA, d, 3) * 10) | 0), x0 = Math.round(Math.min(XA(d), XA(d + len - 1))); if (rectIs(x0, wy0, len, 12, K.WORKS)) { const it = addItem({ t: 'works', label: 'Warehouse', x0, y0: wy0, w: len, h: 12, ori: 'h', style: rnd(T.SEA, d, 4) < 0.4 ? 'flat' : 'gable', roof: rnd(T.SEA, d, 5) < 0.5 ? 1 : 3, seed: h32(seed, 67000 + d), dmg: 0 }); fill(x0, wy0, len, 12, K.BLDG, it.id); } d += len + 4; }
      for (let x = 0; x < W; x++) { const y = Y(-24); if (inB(x, y) && (Kr[idx(x, y)] === K.WORKS || Kr[idx(x, y)] === K.RAIL)) layTrackH(x, y); }
      // the fairway from the quay out through the entrance to the strip's end, and the fleet area beyond the breakwater (no ship at anchor in it)
      plan.shipLanes.push({ x: fx, w: FW, y0: Math.min(Y(4), hd > 0 ? L - 1 : 0), y1: Math.max(Y(4), hd > 0 ? L - 1 : 0), kind: 'fairway' });
      const fa0 = Y(PLh + CH + mw + 6), fa1 = hd > 0 ? L - 1 : 0; if (Math.abs(fa1 - fa0) >= 240) plan.fleetArea = { x0: 64, x1: 159, y0: Math.min(fa0, fa1), y1: Math.max(fa0, fa1) };
      for (const x0 of [cs > 0 ? 6 : W - 16, cs > 0 ? W - 16 : 6]) if (rnd(T.SEA, x0) < 0.8) { const ya = Y(PLh + CH + mw + 20 + ((rnd(T.SEA, x0, 2) * 40) | 0)); if (ya > 0 && ya < L - 42) plan.ships.push({ kind: rnd(T.SEA, x0, 1) < 0.6 ? 'freighter' : 'tanker', ori: 'v', bow: hd, x0, y0: Math.min(ya, ya + hd * 40), w: 10, h: 40 }); } // at anchor, at the edges
      port.yM = yM; }
    // the side harbour
    if (CO.side && CO.hy0 !== null) { const qx = CO.qx, hy0 = CO.hy0, hy1 = CO.hy1, X = d => qx + cs * d, corner = CO.mode === 'corner', PL = PLs, moleD = PL + CS;
      // its closed end: the end away from the end harbour (the near end in the 'side' form); the breakwater runs from there to its head, or to the end breakwater
      const yClosed = corner ? (hd > 0 ? hy0 - 16 : hy1 + 16) : hy0 - 16, yHead = corner ? yM : hy1 - 34, yOpen = hy1 + 16;
      const open = !!P.coast.openSide; // openSide: no breakwater round the side harbour; its water runs out to the edge (room for the game's warships)
      if (!open) { fillR(X(-40), X(moleD + mw - 1), yClosed - 2, yClosed + 2, K.QUAY, -11, [K.SEA, K.BEACH]); fillR(X(moleD), X(moleD + mw - 1), Math.min(yClosed, yHead), Math.max(yClosed, yHead), K.QUAY, -11, [K.SEA]); }
      if (!corner && !open) fillR(X(-40), X(PL - 2), yOpen - 2, yOpen + 2, K.QUAY, -11, [K.SEA, K.BEACH]); // the far arm covers the pier heads only: the channel stays open
      for (let y = Math.min(yClosed, yHead) + 3; y <= Math.max(yClosed, corner ? yHead : yOpen - 3); y++) for (let x = 0; x < W; x++) { const d = cs * (x - qx); if (d >= 0 && (open || d < moleD) && Kr[idx(x, y)] === K.SEA) Br[idx(x, y)] = -10; }
      if (!corner && !open) { roundBuilding(X(moleD + mw / 2), yHead, 3.2, { t: 'works', label: 'Lighthouse', part: 'lighthouse', red: true }); roundBuilding(X(PL - 3), yOpen, 2.8, { t: 'works', label: 'Lighthouse', part: 'lighthouse', red: false }); port.mole = [{ x: Math.round(X(moleD + 2)), y: yHead - 12 }, { x: Math.round(X(PL - 12)), y: yOpen }]; }
      let pStart = hy0 + 30, pEnd = corner ? (P.coast.yard ? Math.round(hy0 + 30 + (hy1 - hy0 - 60) * 0.5) : hy1 - 30) : yHead - 34; /* (a dockyard in the corner form: the piers keep to the first half of the side, the rest is for the slipways) */
      if (!corner) { const x0 = Math.round(Math.min(X(-16), X(PL - 4))), w = Math.abs(Math.round(X(PL - 4)) - Math.round(X(-16))) + 1, it = bunker(x0, hy0 + 6, w, 47);
        for (let y = it.y0; y < it.y0 + it.h; y++) for (let x = x0; x < x0 + it.w; x++) { const d = cs * (x - qx), k = Math.floor((y - it.y0 - 4) / 11), pen = d > PL - 14 && k >= 0 && k < 4 && (y - it.y0 - 4) % 11 < 7; if (pen) { Kr[idx(x, y)] = K.SEA; Br[idx(x, y)] = -10; } else { Kr[idx(x, y)] = K.BLDG; Br[idx(x, y)] = it.id; } }
        pStart = hy0 + 80; }
      const piers = []; for (let py = pStart; py < pEnd; py += 64 + ((rnd(T.SEA, py) * 10) | 0)) piers.push(py);
      piers.forEach((py, k) => { fillR(X(0), X(PL), py - 9, py + 8, K.WORKS, -1, [K.SEA]);
        for (let y = py - 9; y <= py + 8; y++) for (let x = Math.round(Math.min(X(0), X(PL))); x <= Math.max(X(0), X(PL)); x++) { const d = cs * (x - qx); if (inB(x, y) && d > 0 && (y === py - 9 || y === py + 8 || d >= PL - 1)) Kr[idx(x, y)] = K.QUAY; }
        const x0 = Math.round(Math.min(X(3), X(PL - 4))), it = addItem({ t: 'works', label: 'Pier shed', x0, y0: py - 4, w: Math.max(6, PL - 7), h: 9, ori: 'h', style: rnd(T.SEA, py, 1) < 0.5 ? 'gable' : 'flat', roof: rnd(T.SEA, py, 2) < 0.5 ? 1 : 3, seed: h32(seed, 68000 + k), dmg: 0 }); fill(it.x0, it.y0, it.w, it.h, K.BLDG, it.id);
        for (const d of [6, PL - 8]) { plan.cranes.push({ x: Math.round(X(d)), y: py - 7, dx: 0.3 * cs, dy: -1 }); plan.cranes.push({ x: Math.round(X(d + 3)), y: py + 6, dx: 0.3 * cs, dy: 1 }); }
        const next = piers[k + 1] || pEnd + 20;
        for (const [y0, sd] of [[py + 11, 1], [next - 9 - 2 - 9, -1]]) { if (rnd(T.SEA, py, sd + 5) < 0.2 || next - py < 44) continue; const len = Math.min(PL - 1, 26 + ((rnd(T.SEA, py, sd + 7) * 6) | 0)); // coasters along the short piers
          plan.ships.push({ kind: len < 24 ? 'coaster' : kinds[(rnd(T.SEA, py, sd + 9) * 4) | 0], ori: 'h', bow: cs, x0: Math.round(Math.min(X(1), X(1 + len))), y0, w: len, h: 9, dmg: rnd(T.SEA, py, sd + 11) < Dy(y0) * 0.5 }); } });
      port.piers += piers.length;
      const lxa = Math.round(sideLaneX - 15), lxb = Math.round(sideLaneX + 15) - 1;
      if (!P.coast.openSide) plan.ships.push({ kind: 'coaster', ori: 'v', bow: corner ? hd : 1, x0: cs > 0 ? lxb + 1 : lxa - 9, y0: Math.round(lerp(hy0 + 60, hy1 - 60, rnd(T.SEA, 12))), w: 9, h: 30 }); // a coaster passing along the breakwater, leaving the fairway clear
      if (!corner || P.coast.yard) { const last = piers.length ? piers[piers.length - 1] + 12 : hy0 + 70, ys0 = Math.max(last + 30, yHead - 4), n = Math.min(3, Math.floor((yOpen - 8 - ys0) / 16));
        for (let q = 0; q < n; q++) { const y0 = ys0 + q * 16; fillR(X(-12), X(PL - 4), y0, y0 + 10, K.QUAY, -12, [K.SEA, K.WORKS]); plan.ships.push({ kind: 'hull', ori: 'h', bow: cs, x0: Math.round(Math.min(X(-6), X(PL - 6))), y0: y0 + 1, w: PL - 2, h: 9 }); }
        if (n) for (const d of [4, PL - 10]) plan.gantries.push({ x: Math.round(X(d)), y0: ys0 - 2, y1: ys0 + n * 16 }); }
      for (let y = hy0 + 60; y < hy1 - 6; y += 22) plan.cranes.push({ x: Math.round(X(-3)), y, dx: cs, dy: 0.25 });
      for (let y = hy0 + 58; y + 30 < hy1; ) { const len = Math.min(28 + ((rnd(T.SEA, y, 3) * 10) | 0), hy1 - 16 - y), x0 = Math.round(Math.min(X(-16), X(-4))); if (len >= 14 && rectIs(x0, y, 13, len, K.WORKS)) { /* the last one stops short of the tunnel portal */ const it = addItem({ t: 'works', label: 'Warehouse', x0, y0: y, w: 13, h: len, ori: 'v', style: rnd(T.SEA, y, 4) < 0.4 ? 'flat' : 'gable', roof: rnd(T.SEA, y, 5) < 0.5 ? 1 : 3, seed: h32(seed, 66000 + y), dmg: 0 }); fill(x0, y, 13, len, K.BLDG, it.id); } y += len + 4; }
      if (!(RL && RL.branch) && P.coast.quayTrack !== false) { for (let y = hy0 + 56; y < hy1 - 4; y++) layTrack(X(-26) + cs * 6 * smooth(hy1 - 20, hy1 - 4, y), y); plan.tunnels.push({ x: Math.round(X(-26) + cs * 6), y: hy1 - 5, dir: 1 }); } // the quayside track bends out past the last warehouse into a tunnel, its hill on the open ground at the harbour's end
      // the fairway along the channel: from the closed end out of the harbour (past its head, or into the end harbour and through its entrance)
      const lx = Math.round(sideLaneX), ly0 = Math.min(yClosed + 4, corner ? yM : L - 1), ly1 = Math.max(yClosed + 4, corner ? (hd > 0 ? L - 1 : 0) : L - 1);
      plan.shipLanes.push({ x: lx, w: 30, y0: corner && hd < 0 ? 0 : Math.min(ly0, ly1), y1: corner && hd < 0 ? yClosed - 4 : P.coast.bay != null ? Math.min(Math.max(ly0, ly1), hy1 + P.coast.bay) : Math.max(ly0, ly1), kind: 'channel' }); // (in a bay: out to where the coast swings away)
      if (P.coast.openSide) { const a = cs > 0 ? lxa : 1, b = cs > 0 ? W - 2 : lxb; if (b - a + 1 >= 30) plan.shipLanes.push({ x: (a + b + 1) / 2, w: b - a + 1, y0: Math.min(ly0, ly1) + 4, y1: Math.max(ly0, ly1) - 4, kind: 'warships' }); } // (clear of the end breakwater it opens onto) // the channel and where the breakwater would be: open water for the warships
      port.side = { PL, moleD, channel: CS }; }
    // the game's submarine (12 x 46 px, upright) waits by each U-boat bunker, on the harbour's own water: at the pens (at most 8 px from the
    // bunker) clear of the fairways and the moored ships, or else reaching into a fairway there (the submarine is an enemy, not traffic),
    // or else where a ship lying at the pens moves off; failing all, the nearest berth further off. It becomes a 'sub' slot: the game puts its own submarine there (no painted one).
    plan.subSlots = [];
    { const SW = 12, SH = 46, box = sh => ({ x0: sh.x0 - 2, x1: sh.x0 + sh.w + 1, y0: sh.y0 - 2, y1: sh.y0 + sh.h + 1 }), hit = (a, x0, y0) => x0 <= a.x1 && x0 + SW - 1 >= a.x0 && y0 <= a.y1 && y0 + SH - 1 >= a.y0;
      const lanes = plan.shipLanes.map(l => ({ x0: Math.round(l.x - l.w / 2), x1: Math.round(l.x + l.w / 2) - 1, y0: l.y0, y1: l.y1 })), taken = [];
      const water = (x0, y0) => { if (x0 < 1 || x0 + SW > W - 1 || y0 < 1 || y0 + SH > L - 1) return false; for (let y = y0; y < y0 + SH; y++) for (let x = x0 - 1; x <= x0 + SW; x++) { const i = idx(x, y); if (Kr[i] !== K.SEA || Br[i] !== -10) return false; } return true; }; // a pixel of water either side; bow and stern may touch
      for (const bk of plan.items.filter(it => it.label === 'U-boat bunker')) { let best = null;
        for (const [inLane, moveShip, near] of [[false, false, 8], [true, false, 8], [true, true, 8], [false, true, 1e9], [true, true, 1e9]]) { if (best) break;
          for (let y0 = bk.y0 - SH - 60; y0 <= bk.y0 + bk.h + 60; y0 += 2) for (let x0 = bk.x0 - SW - 40; x0 <= bk.x0 + bk.w + 40; x0 += 2) {
            const dx = Math.max(bk.x0 - (x0 + SW), 0, x0 - (bk.x0 + bk.w)), dy = Math.max(bk.y0 - (y0 + SH), 0, y0 - (bk.y0 + bk.h)), d = dx * dx + dy * dy + Math.abs(x0 + SW / 2 - (bk.x0 + bk.w / 2)) * 0.01; // the gap to the bunker (then nearest its middle)
            if (d > near * near || (best && d >= best.d)) continue; if (taken.some(a => hit(a, x0, y0)) || (!inLane && lanes.some(a => hit(a, x0, y0))) || (!moveShip && plan.ships.some(sh => hit(box(sh), x0, y0))) || !water(x0, y0)) continue;
            best = { x0, y0, d }; } }
        if (!best) continue;
        plan.ships = plan.ships.filter(sh => !hit(box(sh), best.x0, best.y0)); // a moored ship that was in the way moves off
        taken.push({ x0: best.x0 - 2, x1: best.x0 + SW + 1, y0: best.y0 - 2, y1: best.y0 + SH + 1 });
        plan.subSlots.push({ kind: 'sub', on: 'pen', x: best.x0 + SW / 2, y: best.y0 + SH / 2, w: SW, h: SH, r: 6, item: bk.id }); } }
    plan.port = port;
  })();
  // 3a0'. the beach landing (Atlantic Wall): obstacles in the shallows and on the wet sand (Czech hedgehogs, mined stakes), barbed wire along the
  // top of the beach, a line of bunkers in the dunes (casemates with their guns to the sea, pillboxes, Tobruk pits) joined by a zigzag trench,
  // every beach exit closed by anti-tank walls and dragon's teeth with a casemate either side, wrecked landing craft and shell craters on the
  // sand; behind the coastal road a coastal battery (four big casemates, its trench, a radar dish). The sea before the beach stays open for
  // the flagship (plan.fleetArea). Bunkers are the game's 'bunker' slots, the battery its 'arty' slots.
  plan.obstacles = plan.beachTown && plan.beachTown.obs ? plan.beachTown.obs : []; plan.wires = []; plan.barrels = []; plan.beachSlots = []; // (a beach town at war has put its obstacles in already)
  (() => { if (!CO || CO.mode !== 'beach') return; const hd = CO.hd, B = x => CO.ycol[clamp(Math.round(x), 0, W - 1)], In = (x, d) => Math.round(B(x) - hd * d) /* d px inland of the shoreline */, g = ++grpN;
    const exitX = (CO.exits || []).map(e => e.pts[0][0]), nearExit = (x, m) => exitX.some(e => Math.abs(e - x) < m);
    const casemate = (cx, yS, w, h, big, label) => { const x0 = Math.round(cx - w / 2), y0 = hd < 0 ? yS : yS - h + 1; for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (!inB(x, y) || Kr[idx(x, y)] === K.BLDG || Kr[idx(x, y)] === K.STREET || Kr[idx(x, y)] === K.ROAD) return null;
      const it = addItem({ t: 'works', label, part: 'casemate', x0, y0, w, h, ori: 'h', style: 'flat', roof: 3, seed: h32(seed, 70000 + x0 + y0 * 7), dmg: 0, sea: -hd, group: g }); fill(x0, y0, w, h, K.BLDG, it.id);
      plan.barrels.push({ x: Math.round(cx), y: hd < 0 ? y0 - 1 : y0 + h, len: big ? 8 : 4, dir: hd }); plan.beachSlots.push({ kind: big ? 'arty' : 'bunker', on: big ? 'battery' : 'casemate', x: Math.round(cx), y: Math.round(y0 + h / 2), r: Math.max(w, h) / 2, item: it.id }); return it; };
    const round = (cx, cy, r, part, label) => { for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if (!inB(x, y) || Kr[idx(x, y)] === K.BLDG || Kr[idx(x, y)] === K.STREET) return null;
      const it = roundBuilding(cx, cy, r, { t: 'works', label, part, sea: -hd, group: g }); plan.beachSlots.push({ kind: 'bunker', on: part, x: Math.round(cx), y: Math.round(cy), r, item: it.id }); return it; };
    // obstacles: hedgehogs in the shallows and on the wet sand, a row of mined stakes above them
    for (let x = 4; x < W - 4; x += 11) { const j = (rnd(T.SEA, x, 30) - 0.5) * 6; if (!nearExit(x, 6) || rnd(T.SEA, x, 31) < 0.3) plan.obstacles.push({ kind: 'hedgehog', x: Math.round(x + j), y: In(x, -7 + rnd(T.SEA, x, 32) * 3) }); plan.obstacles.push({ kind: 'hedgehog', x: Math.round(x + 5 - j), y: In(x, 9 + rnd(T.SEA, x, 33) * 4) }); }
    for (let x = 2; x < W - 2; x += 8) plan.obstacles.push({ kind: 'stake', x: Math.round(x + (rnd(T.SEA, x, 34) - 0.5) * 3), y: In(x, 20 + rnd(T.SEA, x, 35) * 5) });
    // barbed wire along the top of the beach, open at the exits (where the anti-tank walls stand)
    { let run = []; for (let x = 0; x < W; x++) { if (nearExit(x, 20)) { if (run.length) plan.wires.push(run); run = []; continue; } run.push([x, In(x, CO.beachD - 5)]); } if (run.length) plan.wires.push(run); }
    // the bunker line in the dunes, joined by a zigzag trench behind it
    const yDune = x => In(x, CO.beachD + 2); let k = 0;
    // a casemate either side of every exit first, then the line between them, every 14-21 px with room kept to its neighbours
    const line = []; for (const ex of exitX) for (const sd of [-1, 1]) { const x = clamp(ex + sd * 30, 11, W - 12); if (line.some(o => Math.abs(o.x - x) < 20)) continue; if (casemate(x, yDune(x), 18, 12, false, 'Casemate')) line.push({ x, h: 9 }); }
    for (let x = 9; x < W - 9; x += 14 + ((rnd(T.SEA, x, 36) * 8) | 0)) { if (nearExit(x, 16)) continue; const fits = t => line.every(o => Math.abs(o.x - x) >= o.h + [8, 5, 3][t] + 3); let t = k % 3; while (t < 3 && !fits(t)) t++; if (t > 2) continue; const h = [8, 5, 3][t];
      const it = t === 0 ? casemate(x, yDune(x), 16, 11, false, 'Casemate') : t === 1 ? round(x + 0.5, yDune(x) - hd * 6, 4.5, 'pillbox', 'Pillbox') : round(x + 0.5, yDune(x) - hd * 5, 2.8, 'tobruk', 'Tobruk pit'); if (it) { line.push({ x, h }); k++; } }
    for (let x = 0; x < W; x++) { const yt = In(x, CO.beachD + 18) + Math.round(Math.abs(((x / 7) % 2) - 1) * 4 - 2); for (const y of [yt, yt + 1]) if (inB(x, y) && Kr[idx(x, y)] === K.BEACH && Br[idx(x, y)] === -13) Kr[idx(x, y)] = K.TRENCH; }
    // the beach exits: anti-tank walls either side of the road, dragon's teeth on the sand before them, a casemate either side
    for (const ex of exitX) { const yw = In(ex, CO.beachD - 1);
      for (const sd of [-1, 1]) { const x0 = sd < 0 ? ex - 22 : ex + 6, x1 = sd < 0 ? ex - 6 : ex + 22; let ok = true; for (let x = x0; x <= x1 && ok; x++) for (let y = yw; y <= yw + 2; y++) if (!inB(x, y) || Kr[idx(x, y)] !== K.BEACH) ok = false;
        if (ok) { const it = addItem({ t: 'works', label: 'Anti-tank wall', part: 'atwall', x0, y0: yw, w: x1 - x0 + 1, h: 3, ori: 'h', style: 'flat', roof: 3, seed: h32(seed, 71000 + x0), dmg: 0, group: g }); fill(x0, yw, it.w, 3, K.BLDG, it.id); }
        for (let r = 0; r < 2; r++) for (let x = (sd < 0 ? ex - 22 : ex + 6); x <= (sd < 0 ? ex - 7 : ex + 21); x += 4) plan.obstacles.push({ kind: 'tooth', x: x + r * 2, y: yw + hd * (4 + r * 4) });
      } }
    // wrecked landing craft at the waterline, shell craters on the sand
    for (let q = 0; q < 4; q++) { const x = Math.round(lerp(14, W - 24, rnd(T.SEA, q, 40))); if (nearExit(x, 10)) continue; plan.ships.push({ kind: 'lcvp', ori: 'v', bow: -hd, x0: x, y0: Math.min(In(x, -10 + rnd(T.SEA, q, 41) * 14), In(x, 4 + rnd(T.SEA, q, 41) * 14)), w: 7, h: 14, dmg: rnd(T.SEA, q, 42) < 0.6 }); }
    for (let q = 0; q < 26; q++) { const x = 6 + rnd(T.CRATER, q, 50) * (W - 12), d = 4 + rnd(T.CRATER, q, 51) * (CO.beachD + CO.duneD - 6), y = In(x, d), r = 2 + rnd(T.CRATER, q, 52) * 3; let ok = true;
      for (let yy = Math.floor(y - r); ok && yy <= y + r; yy++) for (let xx = Math.floor(x - r); xx <= x + r; xx++) if (!inB(xx, yy) || Kr[idx(xx, yy)] !== K.BEACH) { ok = false; break; } if (ok) plan.craters.push({ x, y, r }); }
    // the coastal battery behind the coastal road, a radar dish beside it
    { const yb = Math.round(CO.wfH - hd * 18), xs3 = [-66, -22, 22, 66].map(dx => clamp(W / 2 + dx + (rnd(T.SEA, 60) - 0.5) * 20, P.railway ? 40 : 0, P.railway ? W - 41 : W)); let n = 0; // clear of the main line's corridor where the beach has a railway (level 3)
      for (const x of xs3) if (casemate(x, hd < 0 ? yb : yb, 20, 14, true, 'Battery casemate')) n++;
      if (n) { for (let x = Math.round(xs3[0]); x <= xs3[3]; x++) { const y = Math.round(yb - hd * 20 + Math.sin(x * 0.4) * 1.5); for (const yy of [y, y + 1]) if (free(x, yy)) Kr[idx(x, yy)] = K.TRENCH; }
        const rx = xs3[3] + 26, ry = yb - hd * 8; if (rx < W - 10 && !(plan.trainRuns || []).some(r => ry >= r.y0 - 14 && ry <= r.y1 + 14 && Math.abs(rx - r.x) < 14)) round(rx, ry, 5, 'radar', 'Radar'); plan.battery = n; } } // (not on a branch line that runs along the edge to the beach: the night kit's town station can lie near it)
    // the sea before the beach stays open for the flagship
    { let near = hd < 0 ? 1e9 : -1e9; for (let x = 64; x <= 159; x++) near = hd < 0 ? Math.min(near, CO.ycol[x]) : Math.max(near, CO.ycol[x]); const y0 = hd < 0 ? 0 : Math.round(near + 30), y1 = hd < 0 ? Math.round(near - 30) : L - 1; if (y1 - y0 >= 240) plan.fleetArea = { x0: 64, x1: 159, y0, y1 }; }
  })();
  // 3a'''. the station: platforms between the tracks, a glass train shed, the station building with a clock tower facing its square, a goods
  // shed on the siding with a loading ramp, a round water tower, and the rail yard's ground
  (() => { if (ST) { const sr = ST.sr, ys = ST.y, xo = off => ST.xL - sr * off, R = (o0, o1) => [Math.round(Math.min(xo(o0), xo(o1))), Math.round(Math.max(xo(o0), xo(o1)))], g = ++grpN;
    const plat = (o0, o1, y0, y1) => { const [a, b] = R(o0, o1); for (let y = y0; y <= y1; y++) for (let x = a; x <= b; x++) if (inB(x, y) && (Kr[idx(x, y)] === K.NONE || (Kr[idx(x, y)] === K.RAIL && RM[idx(x, y)] === 1))) { Kr[idx(x, y)] = K.PLAZA; Br[idx(x, y)] = -5; } };
    plat(9, 13, ys - 34, ys + 34); plat(31, 35, ys - 34, ys + 34); plat(31, 35, ys + 38, ys + 70); // an island platform between the two tracks, a side platform, the loading ramp
    { const [a, b] = R(-16, 35); const it = addItem({ t: 'station', label: 'Train shed', part: 'shed', x0: a, y0: ys - 24, w: b - a + 1, h: 49, ori: 'h', style: 'glass', roof: 3, seed: h32(seed, 54000), dmg: 0, group: g }); fill(a, ys - 24, b - a + 1, 49, K.BLDG, it.id); }
    { const [a, b] = R(36, 47); const it = addItem({ t: 'civic', label: 'Station', part: 'hall', x0: a, y0: ys - 21, w: b - a + 1, h: 43, ori: 'v', front: sr > 0 ? 'W' : 'E', style: 'hip', roof: 3, seed: h32(seed, 54001), dmg: 0, group: g }); fill(a, ys - 21, b - a + 1, 43, K.BLDG, it.id);
      const [ta] = R(sr > 0 ? 47 : 42, sr > 0 ? 42 : 47); const tw = addItem({ t: 'civic', label: 'Station', part: 'tower', x0: ta, y0: ys - 3, w: 6, h: 6, ori: 'v', style: 'hip', roof: 5, seed: h32(seed, 54002), dmg: 0, group: g }); fill(ta, ys - 3, 6, 6, K.BLDG, tw.id); }
    { const [a, b] = R(48, 62); fill(a, ys - 16, b - a + 1, 33, K.PLAZA, -1, true); }
    { const [a, b] = R(36, 45); if (rectFree(a, ys + 38, b - a + 1, 33, 0)) { const it = addItem({ t: 'works', label: 'Goods shed', x0: a, y0: ys + 38, w: b - a + 1, h: 33, ori: 'v', style: 'gable', roof: 1, seed: h32(seed, 54003), dmg: 0, group: g }); fill(a, ys + 38, b - a + 1, 33, K.BLDG, it.id); } }
    { const cx = xo(42), cy = ys - 46; if (rectFree(Math.floor(cx - 5), cy - 5, 10, 10, 0)) roundBuilding(cx, cy, 4.2, { t: 'works', label: 'Water tower', part: 'watertower', group: g }); }
    { const [a, b] = R(-17, 47); for (let y = ST.y0; y <= ST.y1; y++) for (let x = a; x <= b; x++) if (inB(x, y) && Kr[idx(x, y)] === K.NONE) { Kr[idx(x, y)] = K.WORKS; Br[idx(x, y)] = -1; } }
    plan.civic.push({ label: 'Station', x0: R(-16, 62)[0], y0: ST.y0, w: R(-16, 62)[1] - R(-16, 62)[0], h: ST.y1 - ST.y0, group: g });
  } })();
  (() => { if (!YD || YD.y0y == null) return; const g = ++grpN, sr = YD.sr, X = o => sr < 0 ? o + YD.sh : W - 1 - o - YD.sh; // the yard's buildings on the strip between the sidings and the road
    const rectK = (x0, y0, w, h) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (!inB(x, y) || Kr[idx(x, y)] !== K.WORKS) return false; return true; };
    const box = (o, y, w, h, label, style, roof) => { const x0 = Math.min(X(o), X(o + w - 1)); if (!rectK(x0, y, w, h)) return null; const it = addItem({ t: 'works', label, x0, y0: y, w, h, ori: 'v', style, roof, seed: h32(seed, 57000 + y), dmg: 0, group: g }); fill(x0, y, w, h, K.BLDG, it.id); return it; };
    YD.box = box(181, YD.y0y + 14, 13, 10, 'Signal box', 'flat', 2);
    box(181, YD.y0y + 300, 12, 20, 'Coaling stage', 'flat', 3); box(180, YD.y0y + 120, 14, 30, 'Wagon shed', 'gable', 1);
    { const cx = X(187) + 0.5, cy = YD.y0y + 230; if (rectK(Math.floor(cx - 5), cy - 5, 10, 10)) roundBuilding(cx, cy, 4.2, { t: 'works', label: 'Water tower', part: 'watertower', group: g }); }
  })();
  (() => { if (!AB) return; const g = ++grpN, X = o => AB.sr < 0 ? o : W - 1 - o; // the airbase's hangars, control tower and fuel tanks, on the grass beside the taxiway
    const rectK = (x0, y0, w, h) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (!inB(x, y) || Kr[idx(x, y)] !== K.TURF) return false; return true; };
    const box = (o, y, w, h, label, style, roof) => { const x0 = Math.min(X(o), X(o + w - 1)); if (!rectK(x0, y, w, h)) return null; const it = addItem({ t: 'works', label, x0, y0: y, w, h, ori: 'h', style, roof, seed: h32(seed, 58000 + y), dmg: 0, group: g }); fill(x0, y, w, h, K.BLDG, it.id); return it; };
    box(172, AB.ya + 92, 22, 34, 'Hangar', 'gable', 3); box(172, AB.ya + 210, 22, 34, 'Hangar', 'gable', 3); box(175, AB.ya + 160, 12, 12, 'Control tower', 'flat', 2); AB.tower = plan.items[plan.items.length - 1];
    for (const dy of [0, 13]) { const cx = X(186) + 0.5, cy = AB.yb - 70 + dy; if (rectK(Math.floor(cx - 5), cy - 5, 10, 10)) roundBuilding(cx, cy, 4.5, { t: 'works', label: 'Fuel tank', part: 'tank', group: g }); }
  })();
  (() => { if (!FO) return; const c = FO.clearing, x0 = c.x - 8, y0 = c.y + 6; let ok = true; for (let y = y0; ok && y < y0 + 8; y++) for (let x = x0; x < x0 + 11; x++) if (!inB(x, y) || Kr[idx(x, y)] !== K.MEADOW) { ok = false; break; }
    if (ok) { const it = addItem({ t: 'works', label: "Woodcutter's hut", x0, y0, w: 11, h: 8, ori: 'h', style: 'gable', roof: 1, seed: h32(seed, 59000), dmg: 0, group: ++grpN }); fill(x0, y0, 11, 8, K.BLDG, it.id); FO.hut = it; }
    for (let k = 0; k < 4; k++) plan.heaps.push({ x: c.x + 6 + k * 4, y: c.y - 6, r: 2, coal: false, logs: true }); })(); // log piles
  // 3a'. the old town's market square, in its zone beside the main road, with the town hall on its north side and a tower over the entrance
  if (OT && P.squares) { const Z = OT.zone, s = Z.s, h = 28 + ((rnd(T.SQ, 1) * 7) | 0), w = Math.min(44, Z.x1 - Z.x0 - 6), y0 = Math.round(OT.cy - h / 2);
    if (w >= 28) { const x0 = s > 0 ? Z.x0 : Z.x1 - w + 1;
      fill(x0, y0, w, h, K.PLAZA, -1, true);
      const sq = { x0, y0, w, h, cx: x0 + w / 2, cy: y0 + h / 2, side: s }; plan.squares.push(sq); peakY = sq.cy;
      for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (x * x + y * y <= 16) { const i = idx(Math.round(sq.cx) + x, Math.round(sq.cy) + y); Kr[i] = x * x + y * y <= 9 ? K.WATER : K.WALK; }
      if (civ.townHall) { let done = false; // clear of the main road's curve and the ring: narrower, or a little further from the main road
        for (const hh of [20, 18, 16]) for (let dx = 0; dx <= 10 && !done; dx += 2) for (const cut of [0, 4, 8]) if (!done && w - 2 - dx - cut >= 24) done = !!hall(s > 0 ? x0 + 1 + dx : x0 + 1 + cut, y0 + h, w - 2 - dx - cut, hh, 'S', { label: 'Town hall', roof: 3, thick: 6, tower: true }); }
    } }
  if (P.squares && !plan.squares.length) {
    const cands = [...cross['1'], ...cross['-1']].filter(S => Math.abs(S.yc - peakY) < 260).sort((a, b) => Math.abs(a.yc - peakY) - Math.abs(b.yc - peakY) + ((MX(a.yc) < W / 2) === (a.side > 0) ? -40 : 0) - ((MX(b.yc) < W / 2) === (b.side > 0) ? -40 : 0));
    for (const best of cands) { if (plan.squares.length) break; const s = best.side;
      let yTop = best.yc; for (let q = 0; q < 50; q++) { const yy = crossYat(best, MX(best.yc) + s * q); if (yy !== null) yTop = Math.max(yTop, yy); } // a tilted street: clear it over the square's width
      const y0 = Math.ceil(yTop + best.w / 2) + 1; let xEdge = Math.round(MX(y0 + 12));
      for (let q = 0; q < 24 && !(free(xEdge, y0) && free(xEdge, y0 + 12)); q++) xEdge += s; // past the main road and its pavement
      let h = 0; while (h < 36 && free(xEdge + s * 4, y0 + h) && free(xEdge + s * 20, y0 + h)) h++; // up to the next street
      let w = 0; for (; h >= 24; h -= 3) { w = 0; while (w < 48 && free(xEdge + s * w, y0) && free(xEdge + s * w, y0 + h - 1) && free(xEdge + s * w, y0 + (h >> 1))) w++; if (w >= 30) break; } // lower, if a tilted street above cuts it short
      if (w >= 30) {
        const x0 = s > 0 ? xEdge : xEdge - w + 1;
        for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (free(x, y)) { Kr[idx(x, y)] = K.PLAZA; Br[idx(x, y)] = -1; }
        for (let x = x0; x < x0 + w; x++) { const yy = crossYat(best, x); if (yy === null) continue; for (let y = Math.ceil(yy + best.w / 2); y < y0; y++) if (free(x, y)) { Kr[idx(x, y)] = K.PLAZA; Br[idx(x, y)] = -1; } } // the wedge down to the street is paved too
        const sq = { x0, y0, w, h, cx: x0 + w / 2, cy: y0 + h / 2, side: s };
        plan.squares.push(sq); peakY = sq.cy;
        for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (x * x + y * y <= 16) { const i = idx(Math.round(sq.cx) + x, Math.round(sq.cy) + y); Kr[i] = x * x + y * y <= 9 ? K.WATER : K.WALK; }
      }
    }
  }
  // 3b. churches. Parts in church space: u across, v along from the front (tower) to the apse. big: true (the main church), false (parish), 'chapel'.
  const it0 = 0;
  function churchParts(big) {
    if (big === 'chapel') return [{ p: 'tower', u0: -3, v0: 0, w: 6, h: 6 }, { p: 'nave', u0: -5, v0: 6, w: 10, h: 14 }, { p: 'apse', u0: -5, v0: 20, w: 10, h: 4, r: 5 }];
    return big ? [{ p: 'tower', u0: -5, v0: 0, w: 10, h: 11 }, { p: 'nave', u0: -7, v0: 11, w: 14, h: 30 }, { p: 'trans', u0: -15, v0: 26, w: 30, h: 8 }, { p: 'apse', u0: -7, v0: 41, w: 14, h: 7, r: 7 }]
      : [{ p: 'tower', u0: -4, v0: 0, w: 8, h: 8 }, { p: 'nave', u0: -6, v0: 8, w: 12, h: 22 }, { p: 'trans', u0: -11, v0: 19, w: 22, h: 6 }, { p: 'apse', u0: -6, v0: 30, w: 12, h: 5, r: 6 }];
  }
  function placeChurch(cx, yFront, dir, big) { // dir 1: the church extends up (north) from its front at yFront, -1: down
    const parts = churchParts(big), len = big === 'chapel' ? 24 : big ? 48 : 35, half = big === 'chapel' ? 8 : big ? 16 : 12, m = big === 'chapel' ? 1 : 3;
    // the churchyard starts right at the street (the front steps), with a margin at the sides and the back
    const x0 = Math.round(cx - half - m), y0 = Math.round(dir > 0 ? yFront : yFront - len - m - 1), hh0 = len + m + 2;
    if (!rectFree(x0, y0, half * 2 + 2 * m, hh0, 0)) return null;
    const ch = { cx, yFront, dir, big, parts: [] };
    fill(x0, y0, half * 2 + 2 * m, hh0, K.CHYARD, -1); yFront += dir; // one pixel of steps before the tower
    for (const q of parts) {
      const it = addItem({ t: 'church', part: q.p, big, x0: Math.round(cx + q.u0), w: q.w, h: q.h, y0: Math.round(dir > 0 ? yFront + q.v0 : yFront - q.v0 - q.h), ori: q.p === 'trans' ? 'h' : 'v', style: 'gable', seed: 3, dmg: 0, church: ch, r: q.r, dir });
      if (q.p === 'apse') { const ccx = cx, ccy = dir > 0 ? it.y0 : it.y0 + it.h; it.acx = ccx; it.acy = ccy; for (let y = it.y0; y < it.y0 + it.h; y++) for (let x = it.x0; x < it.x0 + it.w; x++) if ((x + 0.5 - ccx) ** 2 + (y + 0.5 - ccy) ** 2 <= q.r * q.r) { Kr[idx(x, y)] = K.BLDG; Br[idx(x, y)] = it.id; } }
      else fill(it.x0, it.y0, it.w, it.h, K.BLDG, it.id);
      ch.parts.push(it.id);
    }
    plan.churches.push(ch); return ch;
  }
  if (P.cathedral && plan.squares.length) { // facing the square: north of it, or south, or beside it
    const sq = plan.squares[0];
    let done = false; for (const dx of [0, 6, -6, 12, -12, 18, -18]) if (!done) done = !!(placeChurch(sq.cx + dx, sq.y0 + sq.h, 1, true) || placeChurch(sq.cx + dx, sq.y0 - 2, -1, true));
    for (const dy of [0, 10, -10, 20]) if (!done) done = !!placeChurch(sq.cx + sq.side * (sq.w / 2 + 20), sq.y0 + dy, 1, true); // beside the square
    if (OT) for (const dx of [0, 6, 12, 18, -6, 24]) if (!done) done = !!(placeChurch(sq.cx + sq.side * dx, sq.y0 - 2, -1, false) || placeChurch(sq.cx + sq.side * dx, sq.y0 + sq.h, 1, false)); // a smaller main church fits the old town
  }
  { // parish churches: on the north side of a cross street, facing it, spaced out, where the town is dense enough
    const spots = [];
    for (const s of [-1, 1]) for (const S of cross[s]) if (Uy(S.yc) >= P.parishMinU && !isInd(S.yc) && !isInd(S.yc + 40)) spots.push(S); // never among the works
    spots.sort((a, b) => rnd(T.CH, a.id) - rnd(T.CH, b.id));
    for (const S of spots) {
      const yF = Math.ceil(S.yc + S.w / 2) + 1;
      if (plan.churches.some(c => Math.abs(c.yFront - yF) < P.parishSpacing)) continue;
      for (let q = 0; q <= S.x1 - S.x0; q += 3) { const cx = S.side > 0 ? S.x1 - 16 - q : S.x0 + 16 + q; if (Math.abs(cx - MX(yF)) < 26 || cx < 16 || cx > W - 17) continue;
        let yS = -1e9; for (let xx = cx - 15; xx <= cx + 15; xx++) { const yy = crossYat(S, xx); if (yy !== null) yS = Math.max(yS, yy); } if (yS < -1e8) continue; // the street's edge along the front (it may be tilted)
        if (placeChurch(cx, Math.ceil(yS + S.w / 2) + 1, 1, false)) break; } // the first spot along the street with room
    }
  }
  // 3b'. the island's old town: a chapel beside the main road, then a ring of houses facing the water from the quay
  if (RV && RV.island) {
    for (const sd of [1, -1]) { const ch = placeChurch(RV.ix + sd * (AW(RV.iy) / 2 + 13), RV.iy - 12, 1, 'chapel'); if (ch) { ch.island = true; break; } }
    for (let a = 0; a < 6.283; a += 0.11) {
      const ex = RV.ix + Math.cos(a) * (RV.rx - 2.5), ey = RV.iy + Math.sin(a) * (RV.ry - 2.5), horiz = Math.abs(Math.cos(a)) * RV.ry < Math.abs(Math.sin(a)) * RV.rx; // facing north or south, or east or west
      const w = 8 + ((rnd(T.BLD, Math.round(a * 100), 7) * 4) | 0), d = 9 + ((rnd(T.BLD, Math.round(a * 100), 8) * 2) | 0);
      let x0, y0, bw, bh; if (horiz) { bw = w; bh = d; x0 = Math.round(ex - w / 2); y0 = Math.sin(a) > 0 ? Math.round(ey - d) : Math.round(ey); } else { bw = d; bh = w; y0 = Math.round(ey - w / 2); x0 = Math.cos(a) > 0 ? Math.round(ex - d) : Math.round(ex); }
      if (!rectFree(x0, y0, bw, bh, 0)) continue;
      const it = addItem({ t: 'block', x0, y0, w: bw, h: bh, ori: horiz ? 'h' : 'v', front: horiz ? (Math.sin(a) > 0 ? 'N' : 'S') : (Math.cos(a) > 0 ? 'E' : 'W'), style: rnd(T.ROOF, it0 + a * 10 | 0) < 0.3 ? 'hip' : 'gable', roof: [0, 1, 2, 0, 3][(rnd(T.ROOF, a * 100 | 0, 5) * 5) | 0], seed: h32(seed, 50000 + Math.round(a * 100)), dmg: 0, run: -9000 - Math.round(a * 100), quayFront: true });
      fill(x0, y0, bw, bh, K.BLDG, it.id);
    }
  }
  // 3c'. the city's public buildings, each on a whole block beside the main road: a government building around two courtyards with a dome
  // over its entrance and a forecourt with a fountain; a domed hall (a theatre) on its own square with a portico; a department store with
  // a flat roof and skylights
  { const blocks = [];
    for (const s of [-1, 1]) for (let k = 0; k + 1 < cross[s].length; k++) { const A = cross[s][k], Bc = cross[s][k + 1], ym = (A.yc + Bc.yc) / 2;
      if (!A.dead && !Bc.dead && Bc.yc - A.yc < 90 && !(OT && Math.abs(ym - OT.cy) < OT.ry + OT.rw + 10) && !RVs.some(R => ym > R.yMin - 10 && ym < R.yMax + 10)) blocks.push({ s, A, B: Bc, ym }); }
    const rectOf = bk => { const ya = Math.ceil(bk.A.yc + bk.A.w / 2) + 1, yb = Math.floor(bk.B.yc - bk.B.w / 2) - 1, rows = [];
      for (let y = ya; y <= yb; y++) { let x = Math.round(MX(y) + bk.s * (AW(y) / 2 + 1)); const xs = x; while (free(x, y) && Math.abs(x - xs) < 80) x += bk.s; rows.push([y, Math.min(xs, x - bk.s), Math.max(xs, x - bk.s)]); }
      while (rows.length && rows[0][2] - rows[0][1] < 24) rows.shift(); while (rows.length && rows[rows.length - 1][2] - rows[rows.length - 1][1] < 24) rows.pop();
      if (rows.length < 20) return null; return { y0: rows[0][0], y1: rows[rows.length - 1][0], x0: Math.max(...rows.map(r => r[1])), x1: Math.min(...rows.map(r => r[2])) }; };
    const take = (tag, minU, fn) => { const list = blocks.filter(bk => Uy(bk.ym) >= minU && !isInd(bk.ym)).sort((a, b) => rnd(T.CIV, a.A.id, tag) - rnd(T.CIV, b.A.id, tag));
      for (const bk of list) { if (plan.civic.some(c => Math.abs(c.y0 + c.h / 2 - bk.ym) < 130) || plan.squares.some(q => Math.abs(q.cy - bk.ym) < 120) || plan.churches.some(c => Math.abs(c.yFront - bk.ym) < 60) || plan.stars.some(o => Math.abs(o.y - bk.ym) < 30)) continue;
        const R = rectOf(bk); if (R && fn(bk, R, R.x1 - R.x0 + 1, R.y1 - R.y0 + 1)) return true; } return false; };
    if (civ.government) take(1, 0.62, (bk, R, w, h) => { const s = bk.s, fd = 9, bw = Math.min(62, w - fd - 1), bh = Math.min(50, h - 2); if (bw < 34 || bh < 30) return false;
      const bx0 = s > 0 ? R.x0 + fd : R.x1 - fd - bw + 1, by0 = R.y0 + ((h - bh) >> 1);
      if (!hall(bx0, by0, bw, bh, s > 0 ? 'W' : 'E', { label: 'Government building', roof: 5, thick: 7, middle: true, dome: 5 })) return false;
      const fx0 = s > 0 ? R.x0 : R.x1 - fd + 1; fill(fx0, by0, fd, bh, K.PLAZA, -1, true); // the forecourt, with a round fountain
      const fcx = fx0 + fd / 2 - s * 1.5, fcy = by0 + bh / 2; for (let y = Math.floor(fcy - 3); y <= fcy + 3; y++) for (let x = Math.floor(fcx - 3); x <= fcx + 3; x++) { const r = Math.hypot(x + 0.5 - fcx, y + 0.5 - fcy); if (r < 3.2 && Kr[idx(x, y)] === K.PLAZA) Kr[idx(x, y)] = r < 2.2 ? K.WATER : K.WALK; }
      return true; });
    if (civ.domedHall) take(2, 0.7, (bk, R, w, h) => { const s = bk.s, r = Math.min(13, Math.floor(Math.min(w - 12, h) / 2) - 3); if (r < 9) return false;
      fill(R.x0, R.y0, w, h, K.PLAZA, -1, true); const cx = (R.x0 + R.x1 + 1) / 2 + s * 4, cy = (R.y0 + R.y1 + 1) / 2, g = ++grpN;
      const pw = 6, ph = 12, px0 = Math.round(s > 0 ? cx - r - pw + 2 : cx + r - 2), py0 = Math.round(cy - ph / 2);
      const po = addItem({ t: 'civic', label: 'Domed hall', part: 'portico', x0: px0, y0: py0, w: pw, h: ph, ori: 'h', front: s > 0 ? 'W' : 'E', style: 'gable', roof: 3, seed: h32(seed, 46000 + g), dmg: 0, group: g }); fill(px0, py0, pw, ph, K.BLDG, po.id);
      roundBuilding(cx, cy, r, { t: 'civic', label: 'Domed hall', part: 'dome', roof: 5, group: g });
      plan.civic.push({ label: 'Domed hall', x0: R.x0, y0: R.y0, w, h, group: g }); return true; });
    if (civ.store) take(3, 0.75, (bk, R, w, h) => { const s = bk.s, bw = Math.min(36, w - 1), bh = Math.min(28, h - 2); if (bw < 24 || bh < 20) return false;
      const x0 = s > 0 ? R.x0 : R.x1 - bw + 1, y0 = R.y0 + ((h - bh) >> 1); if (!rectFree(x0, y0, bw, bh, 0)) return false; const g = ++grpN;
      const it = addItem({ t: 'store', label: 'Department store', x0, y0, w: bw, h: bh, ori: 'h', front: s > 0 ? 'W' : 'E', style: 'flat', roof: 3, seed: h32(seed, 47000 + g), dmg: 0, group: g }); fill(x0, y0, bw, bh, K.BLDG, it.id);
      plan.civic.push({ label: 'Department store', x0, y0, w: bw, h: bh, group: g }); return true; });
  }
  // 3c. parks: one block between the main road and a collector, now and then, away from the square
  { const blocks = [];
    for (const s of [-1, 1]) for (let k = 0; k + 1 < cross[s].length; k++) { const A = cross[s][k], Bc = cross[s][k + 1], ym = (A.yc + Bc.yc) / 2; if (Uy(ym) >= 0.5 && Uy(ym) <= 0.93 && Bc.yc - A.yc < 80) blocks.push({ s, A, B: Bc, ym }); }
    blocks.sort((a, b) => rnd(T.PARK, a.A.id) - rnd(T.PARK, b.A.id));
    for (const bk of blocks) {
      if (isInd(bk.ym) || plan.parks.some(p => Math.abs(p.ym - bk.ym) < P.parkSpacing) || plan.squares.some(q => Math.abs(q.cy - bk.ym) < 160) || plan.churches.some(c => Math.abs(c.yFront - bk.ym) < 70) || (OT && Math.abs(bk.ym - OT.cy) < OT.ry + OT.rw) || plan.civic.some(c => Math.abs(c.y0 + c.h / 2 - bk.ym) < 90)) continue;
      const ya = Math.ceil(bk.A.yc + bk.A.w / 2) + 1, yb = Math.floor(bk.B.yc - bk.B.w / 2) - 1; let n = 0;
      const rows = [];
      for (let y = ya; y <= yb; y++) { let x = Math.round(MX(y) + bk.s * (AW(y) / 2 + 1)); const xs = x; while (free(x, y) && Math.abs(x - xs) < 90) x += bk.s; rows.push([y, Math.min(xs, x - bk.s), Math.max(xs, x - bk.s)]); }
      while (rows.length && rows[0][2] - rows[0][1] < 24) rows.shift(); while (rows.length && rows[rows.length - 1][2] - rows[rows.length - 1][1] < 24) rows.pop(); // rows cut short by a tilted street
      if (rows.length < 20 || rows.some(r => r[2] - r[1] < 24)) continue;
      for (const [y, a, b] of rows) for (let x = a; x <= b; x++) { Kr[idx(x, y)] = K.PARK; n++; }
      plan.parks.push({ s: bk.s, ym: bk.ym, ya, yb, area: n });
    }
  }
  // 3c''. the village green (Angerdorf): the church in the middle with its churchyard, a pond with reeds, and grass (lime trees come with the trees)
  if (OT && OT.green) {
    for (const dx of [0, -6, 6, -12, 12]) if (placeChurch(Math.round(MX(OT.cy - 18) + dx), Math.round(OT.cy - 18), 1, false)) break;
    const pcx = MX(OT.cy - OT.ry * 0.58) + (rnd(T.OLD, 50) - 0.5) * 8, pcy = OT.cy - OT.ry * 0.58, prx = 7 + rnd(T.OLD, 51) * 3, pry = 4.5;
    for (let y = Math.floor(pcy - pry - 1); y <= pcy + pry + 1; y++) for (let x = Math.floor(pcx - prx - 1); x <= pcx + prx + 1; x++) if (free(x, y) && ((x + 0.5 - pcx) / prx) ** 2 + ((y + 0.5 - pcy) / pry) ** 2 < 1) { Kr[idx(x, y)] = K.WATER; Br[idx(x, y)] = -7; }
    for (let y = Math.floor(OT.cy - OT.ry); y <= OT.cy + OT.ry; y++) for (let x = Math.floor(octr(y) - OT.rx); x <= octr(y) + OT.rx; x++) if (free(x, y) && inOval(x, y, -OT.rw / 2)) { Kr[idx(x, y)] = K.PARK; Br[idx(x, y)] = -6; }
  }
  // 3c''''. the village centre at the crossroads: a square with a big lime tree and a well in one corner of the crossing, the church facing the
  // crossing road in another, the inn on a third corner
  if (P.villageCentre && XR) { const yc = XR.y, xm = MX(yc), hw = P.crossroads.w / 2, quads = [[1, 1], [-1, 1], [1, -1], [-1, -1]].sort((a, b) => rnd(T.SQ, a[0] + 3, a[1] + 3) - rnd(T.SQ, b[0] + 3, b[1] + 3));
    const roadEdge = (xa, xb, up) => { let e = up > 0 ? -1e9 : 1e9; for (let x = Math.floor(xa); x <= xb; x++) { const yy = XR.yAt(clamp(x, 0, W - 1)) + up * hw; e = up > 0 ? Math.max(e, yy) : Math.min(e, yy); } return e; };
    let stage = 0;
    for (const [s, up] of quads) { const xe = xm + s * (AW(yc) / 2 + 1);
      if (stage === 0) { const w = 30, h = 24, x0 = s > 0 ? Math.ceil(xe) : Math.floor(xe) - w + 1, ye = roadEdge(x0, x0 + w - 1, up), y0 = up > 0 ? Math.ceil(ye) + 1 : Math.floor(ye) - h;
        if (!rectFree(x0 + 3, y0 + 1, w - 5, h - 2, 0)) continue;
        fill(x0, y0, w, h, K.PLAZA, -1, true);
        for (let x = x0; x < x0 + w; x++) { const e = XR.yAt(clamp(x, 0, W - 1)) + up * hw; for (let y = up > 0 ? Math.ceil(e) : y0 + h; up > 0 ? y < y0 : y <= Math.floor(e); y++) if (free(x, y)) { Kr[idx(x, y)] = K.PLAZA; Br[idx(x, y)] = -1; } } // down to the road
        const sq = { x0, y0, w, h, cx: x0 + w / 2, cy: y0 + h / 2, side: s, village: true }; plan.squares.push(sq);
        plan.trees.push({ x: Math.round(sq.cx + s * 4), y: Math.round(sq.cy), r: 5, v: 2, lime: true });
        for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (x * x + y * y <= 4) { const i = idx(Math.round(sq.cx - s * 8) + x, Math.round(sq.cy) + y); Kr[i] = x * x + y * y <= 1 ? K.WATER : K.WALK; } // the village well
        stage = 1; continue; }
      if (stage === 1) { let done = false; for (let q = 0; q <= 30 && !done; q += 3) { const cx = Math.round(xm + s * (AW(yc) / 2 + 16 + q)), e = roadEdge(cx - 15, cx + 15, up);
          done = !!placeChurch(cx, up > 0 ? Math.ceil(e) + 1 : Math.floor(e) - 1, up, false); }
        if (done) { stage = 2; continue; } }
      if (stage === 2) for (let dx = 0; dx <= 36 && stage === 2; dx += 3) { const w = 16, h = 11, x0 = s > 0 ? Math.ceil(xe) + dx : Math.floor(xe) - w + 1 - dx, ye = roadEdge(x0, x0 + w - 1, up), y0 = up > 0 ? Math.ceil(ye) : Math.floor(ye) - h + 1; // at the corner, or a little along the road
        if (rectFree(x0, y0, w, h, 0)) { const it = addItem({ t: 'block', label: 'Inn', x0, y0, w, h, ori: 'h', front: up > 0 ? 'S' : 'N', style: 'hip', roof: 1, seed: h32(seed, 63000), dmg: 0, run: -300000 }); fill(x0, y0, w, h, K.BLDG, it.id); stage = 3;
          for (let x = x0; x < x0 + w; x++) { const e = XR.yAt(clamp(x, 0, W - 1)) + up * hw; for (let y = up > 0 ? Math.ceil(e) : y0 + h; up > 0 ? y < y0 : y <= Math.floor(e); y++) if (free(x, y)) { Kr[idx(x, y)] = K.FRONT; Br[idx(x, y)] = it.id; } } } } } // its forecourt down to the road
  }
  // 3c'''. the power station, on a large block of an industrial quarter: turbine hall towards the street, boiler house, two tall chimneys and,
  // where there is room, two cooling towers with their steam
  if (P.power) { const cand = [];
    for (const s of [-1, 1]) for (let k = 0; k + 1 < cross[s].length; k++) { const A = cross[s][k], Bc = cross[s][k + 1], ym = (A.yc + Bc.yc) / 2; if (!A.dead && !Bc.dead && isInd(ym) && Bc.yc - A.yc >= 60 && !(P.powerAt && (ym / L < P.powerAt[0] || ym / L > P.powerAt[1]))) cand.push({ s, A, B: Bc, ym }); } // powerAt: the share of the length it may stand in
    cand.sort((a, b) => rnd(T.CIV, a.A.id, 30) - rnd(T.CIV, b.A.id, 30));
    for (const bk of PW ? [PW] : cand) { const s = bk.s, ya = bk.pre ? bk.y0 : Math.ceil(bk.A.yc + bk.A.w / 2) + 2, yb = bk.pre ? bk.y1 : Math.floor(bk.B.yc - bk.B.w / 2) - 2; let x0 = bk.pre ? bk.x0 : -1e9, x1 = bk.pre ? bk.x1 : 1e9; // the reserved site, or a block between two cross streets
      if (!bk.pre) for (let y = ya; y <= yb; y++) { let x = Math.round(MX(y) + s * (AW(y) / 2 + 2)); const xs = x; while (free(x, y) && Math.abs(x - xs) < 110) x += s; const a = Math.min(xs, x - s), b = Math.max(xs, x - s); x0 = Math.max(x0, a); x1 = Math.min(x1, b); }
      const w = x1 - x0 + 1, h = yb - ya + 1; if (w < 46 || h < 48) continue;
      fill(x0, ya, w, h, K.WORKS, -1); const g = ++grpN, near = s > 0 ? x0 : x1, xo = (o, ww) => s > 0 ? near + o : near - o - ww + 1;
      const mk = (o, ww, y0, hh, ori, style, roof, label) => { const it = addItem({ t: 'works', label, x0: xo(o, ww), y0, w: ww, h: hh, ori, style, roof, seed: h32(seed, 61000 + plan.items.length), dmg: 0, group: g }); fill(it.x0, y0, ww, hh, K.BLDG, it.id); return it; };
      mk(2, 13, ya + 3, h - 6, 'v', 'flat', 3, 'Turbine hall'); mk(15, 15, ya + Math.round(h * 0.2), Math.round(h * 0.6), 'v', 'gable', 4, 'Boiler house');
      for (const f of [0.3, 0.7]) { const cx = xo(35, 0) + 0.5, cy = ya + h * f; roundBuilding(cx, cy, 3.6, { t: 'works', label: 'Chimney', part: 'chimney', group: g }); plan.stacks.push({ x: cx, y: cy, big: true }); }
      const cr = Math.min(12, Math.floor((w - 44) / 2), Math.floor(h / 4) - 1); if (cr >= 8) for (const f of [0.27, 0.73]) { const cx = xo(42 + cr, 0) + 0.5, cy = ya + h * f; roundBuilding(cx, cy, cr, { t: 'works', label: 'Cooling tower', part: 'cooling', group: g }); plan.steam.push({ x: cx, y: cy, r: cr }); }
      plan.heaps.push({ x: xo(24, 0), y: ya + h * 0.1 + 4, r: 5, coal: true }, { x: xo(24, 0), y: yb - h * 0.1 - 4, r: 4.5, coal: true });
      plan.civic.push({ label: 'Power station', x0: Math.min(x0, x1), y0: ya, w, h, group: g });
      if (P.pylons) { const to = Math.min(L - 1, Math.round(L * P.pylons.to)), sx = xo(Math.round(w / 2), 0), tx = s > 0 ? W - 30 : 30, py = []; // a power line on lattice pylons from the station across the land to the north
        for (let y = yb + 10, k = 0; y < to; y += 64, k++) { const f = clamp((y - yb) / 400, 0, 1), x = Math.round(lerp(sx, tx, smooth(0, 1, f)) + (rnd(T.CIV, k, 40) - 0.5) * 6); py.push({ x, y, ok: free(x, y) || [K.FIELD, K.MEADOW, K.WORKS, K.TURF].includes(Kr[idx(x, y)]) }); }
        plan.pylons = py; }
      break; } }
  // 3d. the gasworks at the edge of the town: a yard on a cross street with two round gas holders and a small works building
  if (civ.gasworks) { const cands = [...cross['-1'], ...cross['1']].filter(S => !S.dead && !S.quay && Uy(S.yc) >= 0.25 && Uy(S.yc) <= 0.66).sort((a, b) => rnd(T.CIV, a.id, 9) - rnd(T.CIV, b.id, 9));
    for (const S of cands) { if (plan.works.length) break;
      for (const up of [1, -1]) { if (plan.works.length) break; const w = 46, h = 30, x0 = S.side > 0 ? S.x1 - w - 3 : S.x0 + 3; if (x0 < 2 || x0 + w > W - 2) continue;
        let ye = up > 0 ? -1e9 : 1e9; for (let x = x0; x < x0 + w; x++) { const yy = crossYat(S, x); if (yy === null) { ye = null; break; } ye = up > 0 ? Math.max(ye, yy) : Math.min(ye, yy); } if (ye === null) continue;
        const y0 = up > 0 ? Math.ceil(ye + S.w / 2) + 1 : Math.floor(ye - S.w / 2) - h; if (!rectFree(x0, y0, w, h, 1)) continue;
        fill(x0, y0, w, h, K.WORKS, -1); const g = ++grpN, cy = y0 + h / 2 + up * 2;
        for (const cx of [x0 + 12, x0 + 34]) roundBuilding(cx, cy, 9.5, { t: 'works', label: 'Gasometer', part: 'gasometer', group: g });
        const bx = x0 + 18, by = up > 0 ? y0 + 1 : y0 + h - 7; const it = addItem({ t: 'works', label: 'Gasworks', part: 'hall', x0: bx, y0: by, w: 10, h: 6, ori: 'h', style: 'gable', roof: 1, seed: h32(seed, 48000 + g), dmg: 0, group: g }); fill(bx, by, 10, 6, K.BLDG, it.id);
        plan.works.push({ x0, y0, w, h, street: S.id }); plan.civic.push({ label: 'Gasworks', x0, y0, w, h, group: g }); } } }

  lap('landmarks');
  // 4. frontage: plots along every street, most important streets first; nothing overlaps because each plot claims the raster
  const typeAt = u => u < P.houses.detached[0] ? 'house' : u < P.houses.terraceTo ? 'terrace' : 'block';
  let plotN = 0;
  // Roofs: houses next to each other on one street side form a run that shares a roof material and depth (a row of houses built together),
  // and their roofs join without outlines. The material mix depends on U: red tile at the fringe, more brown tile and slate in the centre.
  let run = { id: -1, end: null, pal: 0, d: 0, style: 'gable' }, runN = 0;
  function runFor(key, u, t, d) {
    if (run.end !== key) { runN++; const r = rnd(T.ROOF, runN), q = rnd(T.ROOF, runN, 1);
      run = { id: runN, end: null, d, pal: u > 0.75 ? [0, 0, 1, 2, 2, 3, 0, 0, 1, 2, 3, 6][(r * 12) | 0] : u > 0.4 ? [0, 0, 0, 1, 2, 0][(r * 6) | 0] : [0, 0, 2, 0][(r * 4) | 0],
        style: t === 'block' ? (q < 0.2 ? 'flat' : q < 0.4 ? 'hip' : 'gable') : t === 'house' ? (q < 0.4 ? 'hip' : 'gable') : 'gable' }; }
    return run;
  }
  function building(t, x0, y0, w, h, ori, front, rn, old) {
    const own = old || t === 'house' || rnd(T.ROOF, plotN, 2) < 0.12; // detached houses, old-town houses and the odd rebuilt house have their own roof
    let roof = own ? [0, 0, 2, 1, 0, 3][(rnd(T.ROOF, plotN, 3) * 6) | 0] : rn.pal, style = own && t !== 'house' ? (rnd(T.ROOF, plotN, 4) < 0.5 ? 'hip' : 'gable') : t === 'house' ? (rnd(T.ROOF, plotN, 4) < 0.4 ? 'hip' : 'gable') : rn.style;
    if (old) { roof = [0, 0, 1, 1, 2, 2, 6, 3, 0, 1][(rnd(T.ROOF, plotN, 3) * 10) | 0]; style = rnd(T.ROOF, plotN, 4) < 0.88 ? 'gable' : 'hip'; } // narrow gabled town houses in many tile colours
    const it = addItem({ t, x0, y0, w, h, ori, front, style, roof, seed: h32(seed, plotN), dmg: 0, run: own ? -1 - plotN : rn.id, old: !!old });
    fill(x0, y0, w, h, K.BLDG, it.id); plotN++; return it;
  }
  function frontV(st, s, fillMode) { // a street running along y: plots on side s (+1 east, -1 west). fillMode: a second pass that closes gaps in rows
    let y = st.y0 + 2, run = 0, n = 0, last = null;
    while (y < st.y1 - 4) {
      const xc0 = st.pts[clamp(y - st.y0, 0, st.pts.length - 1)][0], u = uAt(xc0 + s * 14, y), t = typeAt(u), k = h32(st.id * 977 + (s > 0 ? 1 : 0) + (fillMode ? 7777 : 0), n++);
      const r = (i) => h32(k, i) / 4294967296, old = !!OT && !OT.green && inOval(xc0 + s * 8, y, -OT.rw / 2);
      if (OT && OT.green && inOval(xc0 + s * 8, y, -OT.rw / 2)) { y += 4; continue; } // nothing is built on the village green
      if (!fillMode) { const sp = special(st, s, 'v', y, u, t, r); if (sp) { y += sp; continue; } }
      if (isInd(y)) { y += 4; continue; } // in an industrial quarter only industrial plots
      if (u < 0.06 || (t === 'house' && !old && (fillMode || r(1) > clamp((u - 0.05) * 4, 0, 0.92)))) { y += 6; continue; }
      const lot = !fillMode && r(2) < P.lotChance + P.lotChanceDamage * Dy(y);
      let w, d, sb, gap, gd;
      if (lot) { w = 14 + (r(3) * 5 | 0); d = 14 + (r(4) * 4 | 0); sb = 0; gap = 1; gd = 0; }
      else if (old) { w = 5 + (r(3) * 4 | 0); d = 8 + (r(4) * 4 | 0); sb = 0; gap = r(6) < 0.06 ? 2 : 0; gd = 0; } // the old town: narrow houses, gable to the lane
      else if (t === 'house') { w = 10 + (r(3) * 4 | 0); d = 9 + (r(4) * 3 | 0); sb = 3 + (r(5) * 3 | 0); gap = 5 + (r(6) * 8 | 0); gd = 12 + (r(7) * 10 | 0); }
      else if (t === 'terrace') { w = 7 + (r(3) * 3 | 0); d = 11 + (r(4) * 3 | 0); sb = 1 + (r(5) * 2 | 0); run++; gap = run >= 3 + (r(6) * 4 | 0) ? (run = 0, 3 + (r(8) * 4 | 0)) : 0; gd = 10 + (r(7) * 7 | 0); }
      else { w = 9 + (r(3) * 7 | 0); d = 11 + (r(4) * 4 | 0); sb = 0; gap = 0; gd = 0; }
      const rn = runFor('v' + st.id + ':' + s + ':' + y, u, t, d); if (!lot && !old && t !== 'house') d = rn.d; // a row keeps one depth
      if (fillMode) { sb = t === 'terrace' ? 1 : 0; gd = 0; gap = 0; w = 14; while (w >= 5) { let e2 = s > 0 ? -1e9 : 1e9; for (let yy = y; yy < y + w; yy++) { const p = st.pts[clamp(yy - st.y0, 0, st.pts.length - 1)]; const e = p[0] + s * p[2] / 2; e2 = s > 0 ? Math.max(e2, e) : Math.min(e2, e); } const xq = s > 0 ? Math.ceil(e2) + sb : Math.floor(e2) - sb - d; if (rectFree(xq, y, d, w, 0)) break; w--; } if (w < 5) { y += 2; continue; } }
      let edge = s > 0 ? -1e9 : 1e9; // the street's outer edge along the plot (it curves)
      for (let yy = y; yy < y + w; yy++) { const p = st.pts[clamp(yy - st.y0, 0, st.pts.length - 1)]; const e = p[0] + s * p[2] / 2; edge = s > 0 ? Math.max(edge, e) : Math.min(edge, e); }
      { const pc = st.pts[clamp(y + (w >> 1) - st.y0, 0, st.pts.length - 1)], ex = Math.abs(edge - (pc[0] + s * pc[2] / 2)) + sb - 6; if (ex > 0) sb = Math.max(0, sb - Math.ceil(ex)); } // a tilted street: less setback, so the house still faces it
      if (old) { const xs = s > 0 ? Math.ceil(edge) : Math.floor(edge) - 1, yy = y + (w >> 1); let fd = 0; while (fd < d && free(xs + s * fd, yy)) fd++; if (fd >= 6) d = fd - (fd < d ? 1 : 0); } // shallower where the block is narrow, leaving a pixel to the house behind
      const xf = s > 0 ? Math.ceil(edge) + sb : Math.floor(edge) - sb, x0 = s > 0 ? xf : xf - d;
      if (y + (w >> 1) > st.y1 - 2 || !rectFree(x0, y, d, w, 0) || !frontClear(st, s, 'v', y, w, xf)) { y += 2; continue; } // its middle faces the street
      if (lot) { fill(x0, y, d, w, K.LOT, -1); plan.lots.push({ x0, y0: y, w: d, h: w, street: st.id, tank: st.tank }); y += w + gap; continue; }
      const b = building(old ? 'terrace' : t, x0, y, d, w, old ? 'h' : 'v', s > 0 ? 'W' : 'E', rn, old); rn.end = 'v' + st.id + ':' + s + ':' + (y + w + gap);
      for (let yy = y; yy < y + w; yy++) { const p = st.pts[clamp(yy - st.y0, 0, st.pts.length - 1)]; const e = s > 0 ? Math.ceil(p[0] + p[2] / 2) : Math.floor(p[0] - p[2] / 2); for (let x = Math.min(e, xf); x <= Math.max(e, xf); x++) if (free(x, yy) || (Kr[idx(x, yy)] === K.PARK && Br[idx(x, yy)] === -3)) { Kr[idx(x, yy)] = K.FRONT; Br[idx(x, yy)] = b.id; } } // a sliver of green belt becomes front yard
      if (gd > 0) { const back = sideBack(st, s, t); // the gardens of a street side end together on one back line that follows the street
        for (let yy = y; yy < y + w + (gap > 0 && gap < 9 ? gap : 0); yy++) { const p = st.pts[clamp(yy - st.y0, 0, st.pts.length - 1)], bl = Math.round(p[0] + s * (p[2] / 2 + back));
          for (let x = s > 0 ? x0 + d : x0 - 1; s > 0 ? x < bl : x > bl; x += s) { if (!free(x, yy)) break; Kr[idx(x, yy)] = K.GARDEN; Br[idx(x, yy)] = b.id; } } }
      y += w + gap;
    }
  }
  function frontH(st, s, fillMode) { // a street running along x: plots on side s (+1 north, -1 south)
    const pts = st.pts; if (!pts.length) return;
    let i = 2, run = 0, n = 0;
    while (i < pts.length - 4) {
      const x = pts[i][0], yc = pts[i][1], u = uAt(x, yc + s * 12), t = typeAt(u), k = h32(st.id * 977 + 500 + (s > 0 ? 1 : 0) + (fillMode ? 7777 : 0), n++);
      const r = (q) => h32(k, q) / 4294967296, old = !!OT && !OT.green && inOval(x, yc + s * 8, -OT.rw / 2);
      if (OT && OT.green && inOval(x, yc + s * 8, -OT.rw / 2)) { i += 4; continue; }
      if (!fillMode) { const sp = special(st, s, 'h', i, u, t, r); if (sp) { i += sp; continue; } }
      if (isInd(yc)) { i += 4; continue; }
      if (u < 0.06 || (t === 'house' && !old && (fillMode || r(1) > clamp((u - 0.05) * 4, 0, 0.92)))) { i += 6; continue; }
      const lot = !fillMode && r(2) < P.lotChance + P.lotChanceDamage * Dy(yc);
      let w, d, sb, gap, gd;
      if (lot) { w = 14 + (r(3) * 5 | 0); d = 14 + (r(4) * 4 | 0); sb = 0; gap = 1; gd = 0; }
      else if (old) { w = 5 + (r(3) * 4 | 0); d = 8 + (r(4) * 4 | 0); sb = 0; gap = r(6) < 0.06 ? 2 : 0; gd = 0; }
      else if (t === 'house') { w = 11 + (r(3) * 4 | 0); d = 9 + (r(4) * 3 | 0); sb = 3 + (r(5) * 3 | 0); gap = 5 + (r(6) * 8 | 0); gd = 12 + (r(7) * 10 | 0); }
      else if (t === 'terrace') { w = 7 + (r(3) * 3 | 0); d = 11 + (r(4) * 3 | 0); sb = 1 + (r(5) * 2 | 0); run++; gap = run >= 3 + (r(6) * 4 | 0) ? (run = 0, 3 + (r(8) * 4 | 0)) : 0; gd = 10 + (r(7) * 7 | 0); }
      else { w = 9 + (r(3) * 7 | 0); d = 11 + (r(4) * 4 | 0); sb = 0; gap = 0; gd = 0; }
      const rn = runFor('h' + st.id + ':' + s + ':' + i, u, t, d); if (!lot && !old && t !== 'house') d = rn.d;
      if (fillMode) { sb = t === 'terrace' ? 1 : 0; gd = 0; gap = 0; w = 14; while (w >= 5 && i + w < pts.length) { let e2 = s > 0 ? -1e9 : 1e9; for (let q = i; q < i + w; q++) { const e = pts[q][1] + s * pts[q][2] / 2; e2 = s > 0 ? Math.max(e2, e) : Math.min(e2, e); } const yq = s > 0 ? Math.ceil(e2) + sb : Math.floor(e2) - sb - d; if (rectFree(x, yq, w, d, 0)) break; w--; } if (w < 5 || i + w >= pts.length) { i += 2; continue; } }
      if (i + w >= pts.length) break;
      let edge = s > 0 ? -1e9 : 1e9; for (let q = i; q < i + w; q++) { const e = pts[q][1] + s * pts[q][2] / 2; edge = s > 0 ? Math.max(edge, e) : Math.min(edge, e); }
      { const pc = pts[clamp(i + (w >> 1), 0, pts.length - 1)], ex = Math.abs(edge - (pc[1] + s * pc[2] / 2)) + sb - 6; if (ex > 0) sb = Math.max(0, sb - Math.ceil(ex)); } // a tilted street: less setback, so the house still faces it
      if (old) { const ys = s > 0 ? Math.ceil(edge) : Math.floor(edge) - 1, xx = x + (w >> 1); let fd = 0; while (fd < d && free(xx, ys + s * fd)) fd++; if (fd >= 6) d = fd - (fd < d ? 1 : 0); }
      const yf = s > 0 ? Math.ceil(edge) + sb : Math.floor(edge) - sb, y0 = s > 0 ? yf : yf - d;
      if (i + (w >> 1) > pts.length - 3 || !rectFree(x, y0, w, d, 0) || !frontClear(st, s, 'h', i, w, yf)) { i += 2; continue; }
      if (lot) { fill(x, y0, w, d, K.LOT, -1); plan.lots.push({ x0: x, y0, w, h: d, street: st.id, tank: st.tank }); i += w + gap; continue; }
      const b = building(old ? 'terrace' : t, x, y0, w, d, old ? 'v' : 'h', s > 0 ? 'S' : 'N', rn, old); rn.end = 'h' + st.id + ':' + s + ':' + (i + w + gap);
      for (let q = i; q < i + w; q++) { const e = s > 0 ? Math.ceil(pts[q][1] + pts[q][2] / 2) : Math.floor(pts[q][1] - pts[q][2] / 2), xx = pts[q][0]; for (let y = Math.min(e, yf); y <= Math.max(e, yf); y++) if (free(xx, y) || (Kr[idx(xx, y)] === K.PARK && Br[idx(xx, y)] === -3)) { Kr[idx(xx, y)] = K.FRONT; Br[idx(xx, y)] = b.id; } }
      if (gd > 0) { const back = sideBack(st, s, t);
        for (let xx = x; xx < x + w + (gap > 0 && gap < 9 ? gap : 0); xx++) { const p = pts[clamp(i + xx - x, 0, pts.length - 1)], bl = Math.round(p[1] + s * (p[2] / 2 + back));
          for (let y = s > 0 ? y0 + d : y0 - 1; s > 0 ? y < bl : y > bl; y += s) { if (!free(xx, y)) break; Kr[idx(xx, y)] = K.GARDEN; Br[idx(xx, y)] = b.id; } } }
      i += w + gap;
    }
  }
  // A special plot in the street's own frame (u along the street from a, v away from its edge): a courtyard farmstead (farmhouse gable to the
  // street, stable along one side, barn across the back, a farmyard between) or an industrial plot (a sawtooth hall, a warehouse, oil tanks,
  // works with a chimney, or a coal yard) on a works yard. Returns the length it used along the street, or 0.
  function special(st, s, axis, a, u, t, r) {
    const pts = st.pts, pAt = q => axis === 'v' ? pts[clamp(q - st.y0, 0, pts.length - 1)] : pts[clamp(q, 0, pts.length - 1)], yHere = axis === 'v' ? a : pAt(a)[1];
    const ind = isInd(yHere), farm = !ind && P.farms && t === 'house' && r(11) < P.farms; if (!ind && !farm) return 0;
    const PL = ind ? 30 + (r(12) * 18 | 0) : 26 + (r(12) * 8 | 0), PD = ind ? 24 + (r(13) * 12 | 0) : 27 + (r(13) * 7 | 0);
    if (axis === 'v' ? a + PL > st.y1 - 2 : a + PL > pts.length - 3) return 0;
    let edge = s > 0 ? -1e9 : 1e9, near = s > 0 ? 1e9 : -1e9; for (let q = a; q < a + PL; q++) { const p = pAt(q), e = (axis === 'v' ? p[0] : p[1]) + s * p[2] / 2; edge = s > 0 ? Math.max(edge, e) : Math.min(edge, e); near = s > 0 ? Math.min(near, e) : Math.max(near, e); }
    if (Math.abs(edge - near) > 6) return 0; // too steep a curve for one long straight front
    const f = s > 0 ? Math.ceil(edge) : Math.floor(edge), u0 = axis === 'v' ? a : pAt(a)[0];
    const R = (uu, v0, du, dv) => axis === 'v' ? { x0: s > 0 ? f + v0 : f - v0 - dv, y0: u0 + uu, w: dv, h: du } : { x0: u0 + uu, y0: s > 0 ? f + v0 : f - v0 - dv, w: du, h: dv };
    const at2 = (uu, vv) => axis === 'v' ? [s > 0 ? f + vv : f - vv, u0 + uu] : [u0 + uu, s > 0 ? f + vv : f - vv];
    const all = R(0, 0, PL, PD); if (!rectFree(all.x0, all.y0, all.w, all.h, 0) || !frontClear(st, s, axis, a, PL, f)) return 0;
    const along = axis, across = axis === 'v' ? 'h' : 'v', front = axis === 'v' ? (s > 0 ? 'W' : 'E') : (s > 0 ? 'S' : 'N'), g = ++grpN;
    const mk = (rr, tt, ori, style, roof, label) => { const it = addItem({ t: tt, label, x0: rr.x0, y0: rr.y0, w: rr.w, h: rr.h, ori, front, style, roof, seed: h32(seed, 62000 + plan.items.length), dmg: 0, group: g, run: -200000 - plan.items.length }); fill(rr.x0, rr.y0, rr.w, rr.h, K.BLDG, it.id); return it; };
    const apron = (k, id) => { for (let q = a; q < a + PL; q++) { const p = pAt(q), e = (axis === 'v' ? p[0] : p[1]) + s * p[2] / 2, eq = s > 0 ? Math.ceil(e) : Math.floor(e) - 1, w0 = axis === 'v' ? q : p[0]; // between the curving street and the plot's straight front
      for (let v = Math.min(eq, s > 0 ? f : f - 1); v <= Math.max(eq, s > 0 ? f - 1 : f); v++) { const xx = axis === 'v' ? v : w0, yy = axis === 'v' ? w0 : v; if (free(xx, yy)) { Kr[idx(xx, yy)] = k; Br[idx(xx, yy)] = id; } } } };
    if (farm) { fill(all.x0, all.y0, all.w, all.h, K.COURT, -1); const sd = r(14) < 0.5;
      const fh = mk(R(sd ? PL - 11 : 1, 0, 10, 12), 'house', across, 'gable', [0, 0, 2, 0, 1][(r(15) * 5) | 0], 'Farmhouse'); apron(K.FRONT, fh.id);
      mk(R(sd ? 1 : PL - 9, 3, 8, PD - 12), 'farm', across, 'gable', [0, 2, 7][(r(16) * 3) | 0], 'Stable');
      mk(R(0, PD - 9, PL, 9), 'farm', along, 'gable', [2, 7, 7, 0][(r(17) * 4) | 0], 'Barn');
      plan.farms.push(all); return PL + 2 + (r(18) * 7 | 0); }
    fill(all.x0, all.y0, all.w, all.h, K.WORKS, -1); apron(K.WORKS, -1); const kind = r(16);
    if (kind < 0.3) { mk(R(2, 6, PL - 4, PD - 8), 'works', along, 'saw', 3, 'Factory hall'); mk(R(2, 0, 9, 5), 'works', along, 'flat', 3, 'Office'); }
    else if (kind < 0.5) mk(R(2, 3, PL - 4, PD - 6), 'works', along, 'flat', 3, 'Warehouse');
    else if (kind < 0.68) { const rr = Math.min(6.5, (PD - 6) / 2), n = Math.max(1, Math.floor((PL - 4) / (2 * rr + 3)));
      for (let q = 0; q < n; q++) { const [cx, cy] = at2(3 + rr + q * (2 * rr + 3), PD / 2); roundBuilding(cx, cy, rr, { t: 'works', label: 'Oil tank', part: 'tank', group: g }); } }
    else if (kind < 0.85) { mk(R(2, 4, PL - 13, PD - 7), 'works', along, 'gable', 1, 'Works'); const [cx, cy] = at2(PL - 6, PD / 2); roundBuilding(cx + 0.5, cy + 0.5, 2.7, { t: 'works', label: 'Chimney', part: 'chimney', group: g }); plan.stacks.push({ x: cx + 0.5, y: cy + 0.5 }); }
    else { mk(R(1, 1, 9, 7), 'works', along, 'gable', 3, 'Coal shed'); for (let q = 0; q < 2; q++) { const [cx, cy] = at2(15 + q * 13, PD / 2 + 2); plan.heaps.push({ x: cx, y: cy, r: 5 + r(19 + q) * 2, coal: r(21) < 0.7 }); } }
    return PL + 3 + (r(18) * 4 | 0);
  }
  // the strip between the street's edge and a plot's front must still be open (on a tilted street it is a wedge, and a neighbour's garden may have taken it)
  function frontClear(st, s, axis, a, w, f) {
    for (let q = a; q < a + w; q++) { const p = axis === 'v' ? st.pts[clamp(q - st.y0, 0, st.pts.length - 1)] : st.pts[clamp(q, 0, st.pts.length - 1)];
      const e = axis === 'v' ? (s > 0 ? Math.ceil(p[0] + p[2] / 2) : Math.floor(p[0] - p[2] / 2)) : (s > 0 ? Math.ceil(p[1] + p[2] / 2) : Math.floor(p[1] - p[2] / 2));
      for (let v = Math.min(e, f); v < Math.max(e, f); v++) { const k = axis === 'v' ? Kr[idx(clamp(v, 0, W - 1), clamp(q, 0, L - 1))] : Kr[idx(clamp(p[0], 0, W - 1), clamp(v, 0, L - 1))]; if (k !== K.NONE && k !== K.FRONT && k !== K.WALK && k !== K.STREET && k !== K.ROAD) return false; } } // the street's own edge pixel too
    return true;
  }
  // how far behind the street the gardens of one street side end (detached houses have longer gardens than terraces)
  function sideBack(st, s, t) { return (t === 'house' ? 31 : 26) + (h32(st.id * 31 + s + 7, seed) % 8); }
  const order = { arterial: 0, ring: 1, collector: 1, local: 2 };
  const sorted = plan.streets.filter(st => !st.dead).sort((a, b) => order[a.cls] - order[b.cls] || (a.axis === 'v' ? 0 : 1) - (b.axis === 'v' ? 0 : 1) || a.id - b.id);
  for (const st of sorted) for (const s of [-1, 1]) (st.axis === 'v' ? frontV : frontH)(st, s, false);
  for (const st of sorted) for (const s of [-1, 1]) (st.axis === 'v' ? frontV : frontH)(st, s, true); // close the gaps in rows and at corners

  lap('frontage');
  // 5. interiors: every enclosed region left over. Outside the town (touching the strip's sides at low U) it is fields;
  // inside, paved courtyards with sheds where dense, shared back gardens in between, meadow at the fringe.
  (() => { // label each region in one flood fill, keeping only its statistics; then one pass over the raster gives every pixel its region's kind
    const RG = new Int32Array(N).fill(-1), stack = new Int32Array(N), regs = [];
    for (let start = 0; start < N; start++) {
      if (Kr[start] !== K.NONE || RG[start] >= 0) continue;
      const r = regs.length; let sp = 0, n = 0, su = 0, ns = 0, edge = false, x0 = W, x1 = 0, y0 = L, y1 = 0; stack[sp++] = start; RG[start] = r;
      while (sp) { const i = stack[--sp], x = i % W, y = (i / W) | 0; n++; if ((n & 7) === 0) { su += uAt(x, y); ns++; } if (x === 0 || x === W - 1) edge = true;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        if (x > 0 && RG[i - 1] < 0 && Kr[i - 1] === K.NONE) { RG[i - 1] = r; stack[sp++] = i - 1; }
        if (x < W - 1 && RG[i + 1] < 0 && Kr[i + 1] === K.NONE) { RG[i + 1] = r; stack[sp++] = i + 1; }
        if (y > 0 && RG[i - W] < 0 && Kr[i - W] === K.NONE) { RG[i - W] = r; stack[sp++] = i - W; }
        if (y < L - 1 && RG[i + W] < 0 && Kr[i + W] === K.NONE) { RG[i + W] = r; stack[sp++] = i + W; } }
      const um = ns ? su / ns : uAt(start % W, (start / W) | 0);
      const indR = isInd((y0 + y1) >> 1) && um >= 0.22 && !(edge && um < 0.5); // inside an industrial quarter: waste ground (beyond its edge, fields as anywhere)
      regs.push({ waste: indR, k: indR ? K.MEADOW : (edge && um < 0.5) || um < 0.12 ? K.FIELD : um >= 0.62 ? K.COURT : um >= 0.28 ? K.GARDEN : K.MEADOW, n, x0, x1, y0, y1 });
    }
    for (let i = 0; i < N; i++) if (RG[i] >= 0) { const R = regs[RG[i]]; Kr[i] = R.k; if (R.waste) Br[i] = -8; } // -8: waste ground between the works
    regs.forEach((R, reg) => { // sheds and workshops in large courtyards
      if (R.k !== K.COURT || R.n <= 260) return;
      for (let q = 0; q < Math.min(4, R.n / 260); q++) {
        const x0 = R.x0 + ((rnd(T.SHED, reg, q) * (R.x1 - R.x0 + 1)) | 0), y0 = R.y0 + ((rnd(T.SHED, reg, q + 40) * (R.y1 - R.y0 + 1)) | 0), w = 6 + (rnd(T.SHED, reg, q + 9) * 4 | 0), h = 5 + (rnd(T.SHED, reg, q + 19) * 3 | 0);
        let ok = x0 + w < W && y0 + h < L && RG[idx(x0, y0)] === reg; for (let y = y0 - 1; ok && y <= y0 + h; y++) for (let x = x0 - 1; ok && x <= x0 + w; x++) if (!inB(x, y) || Kr[idx(x, y)] !== K.COURT) ok = false;
        if (ok) { const it = addItem({ t: 'shed', x0, y0, w, h, ori: w >= h ? 'h' : 'v', style: rnd(T.SHED, reg, q + 29) < 0.5 ? 'flat' : 'gable', roof: 3, seed: h32(seed, 9000 + reg * 8 + q), dmg: 0 }); fill(x0, y0, w, h, K.BLDG, it.id); }
      }
    });
  })(); // its own function, so the engine optimises it (generate is too big to be optimised whole)

  lap('interiors');
  // 5b. the village edge: where back gardens meet the fields, some stretches have a belt of orchard (fruit trees on meadow), the others a hedge
  (() => { // the belt's depth is measured straight across rows and columns, so it has straight edges like a real plot, not a staircase
    const dep = new Uint8Array((Math.ceil(L / 56) + 1) * 2); for (let k = 0; k < dep.length; k++) { const r = rnd(T.INT, k, 77); dep[k] = r < 0.35 ? 0 : 6 + Math.floor(r * 9); } // per stretch of 56 px and side
    const depth = (x, y) => dep[Math.floor(y / 56) * 2 + (x < MX(y) ? 0 : 1)];
    const mark = [];
    for (let y = 0; y < L; y++) for (let x = 0; x < W; x++) { const i = idx(x, y); if (Kr[i] !== K.GARDEN) continue;
      if (!((x > 0 && Kr[i - 1] === K.FIELD) || (x < W - 1 && Kr[i + 1] === K.FIELD) || (y > 0 && Kr[i - W] === K.FIELD) || (y < L - 1 && Kr[i + W] === K.FIELD))) continue; // only the garden's edge onto a field
      const dp = depth(x, y); if (!dp) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        for (let k = 1; k <= dp; k++) { const xx = x + dx * k, yy = y + dy * k; if (!inB(xx, yy)) break; const j = idx(xx, yy); if (Kr[j] !== K.FIELD) break; mark.push(j); } } }
    for (const j of mark) Kr[j] = K.ORCHARD;
  })(); // its own function, so the engine optimises it (generate is too big to be optimised whole)
  lap('orchards');
  // 5c. fields: parcels in field blocks. Blocks are bands at a distance from the main road, in groups of rows, with hedges between them.
  // Near the village the strips run away from the road; in some blocks at the far edge they run parallel to it. Every strip is a parcel,
  // and parcels that come out too small or too thin (cut off by gardens, orchards or a block edge) are merged into a neighbour, so there
  // are no slivers of field.
  (() => {
    const phase = k => rnd(T.INT, 903, k) * 40, bandW = k => 64 + rnd(T.INT, 904, k) * 34;
    const F = new Int32Array(N).fill(-1), keyId = new Map(), parcels = [], blocks = new Map();
    const blockOf = block => { let bi = blocks.get(block); if (bi) return bi; // per block: strips parallel or not, and the parallel strips' edges
      const par = (block & 31) >= 1 && rnd(T.INT, 905, block) < 0.5, edges = []; if (par) { let acc = 0; for (let q = 0; q < 16; q++) { acc += 10 + (rnd(T.INT, 906, block * 16 + q) * 12 | 0); edges.push(acc); } }
      blocks.set(block, bi = { par, edges }); return bi; };
    let lastKey = -1, lastId = -1, lastBlock = -1, lastBi = null; // neighbouring pixels nearly always share a parcel and a block
    for (let y = 0; y < L; y++) { const gg = fGrp[y], ph = phase(gg), bw = bandW(gg), mx = MX(y);
      for (let x = 0; x < W; x++) { const i = idx(x, y); if (Kr[i] !== K.FIELD) continue;
        const side = x < mx ? 0 : 1, dd = Math.abs(x - mx) + ph, band = Math.floor(dd / bw), bpos = dd - band * bw, block = gg * 64 + side * 32 + band;
        const bi = block === lastBlock ? lastBi : (lastBi = blockOf(block)), par = bi.par; lastBlock = block; // a far block (band 1 or more) may have strips parallel to the road
        let sub; if (par) { let q = 0; while (q < 15 && bpos >= bi.edges[q]) q++; sub = 1000 + q; } else sub = fRow[y];
        const key = block * 4096 + sub; let id = key === lastKey ? lastId : keyId.get(key);
        if (id === undefined) { id = parcels.length; keyId.set(key, id); parcels.push({ block, par, crop: rnd(T.INT, 907, key % 1000003), n: 0, x0: x, x1: x, y0: y, y1: y }); }
        lastKey = key; lastId = id; F[i] = id; const P0 = parcels[id]; P0.n++; if (x < P0.x0) P0.x0 = x; if (x > P0.x1) P0.x1 = x; if (y < P0.y0) P0.y0 = y; if (y > P0.y1) P0.y1 = y; } }
    // merge small or thin parcels into the neighbour they share the most border with (same block first)
    for (let pass = 0; pass < 2; pass++) {
      const cells = new Map(); // the pixels of every small or thin parcel, found inside its own bounding box
      parcels.forEach((P0, id) => { if (P0.n === 0 || (P0.n >= 170 && Math.min(P0.x1 - P0.x0, P0.y1 - P0.y0) >= 6)) return; const a = [];
        for (let y = P0.y0; y <= P0.y1; y++) for (let x = P0.x0; x <= P0.x1; x++) { const i = idx(x, y); if (F[i] === id) a.push(i); } if (a.length) cells.set(id, a); });
      for (const [id, list] of cells) {
        const votes = new Map(); for (const i of list) { const x = i % W; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && F[j] >= 0 && F[j] !== id) { const o = F[j]; votes.set(o, (votes.get(o) || 0) + (parcels[o].block === parcels[id].block ? 3 : 1)); } }
        let best = -1, bv = 0; for (const [o, v] of votes) if (v > bv || (v === bv && o < best)) { best = o; bv = v; }
        for (const i of list) { if (best >= 0) F[i] = best; else { F[i] = -1; Kr[i] = K.MEADOW; } }
        if (best >= 0) { const B0 = parcels[best], P0 = parcels[id]; B0.n += P0.n; B0.x0 = Math.min(B0.x0, P0.x0); B0.x1 = Math.max(B0.x1, P0.x1); B0.y0 = Math.min(B0.y0, P0.y0); B0.y1 = Math.max(B0.y1, P0.y1); }
        parcels[id].n = 0;
      }
    }
    plan.F = F; plan.parcels = parcels;
  })(); // its own function, so the engine optimises it (generate is too big to be optimised whole)
  lap('fields');
  // 6a. damage. Kinds of destruction: 1 shell hole in the roof, 2 half collapsed (one end of the roof has fallen in), 3 gutted shell (roof gone,
  // walls standing), 4 collapsed into a mound. Damage comes in clusters (a bomb hits a block), churches only lose part of a roof, and some ruins
  // burn. A collapsed house spills into yards and gardens but never onto a street, so tank routes stay open.
  const noise2 = (tag, x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = rnd(tag, xi, yi), b = rnd(tag, xi + 1, yi), c = rnd(tag, xi, yi + 1), dd = rnd(tag, xi + 1, yi + 1); return a + (b - a) * sx + (c - a) * sy + (a - b - c + dd) * sx * sy; };
  const spillOK = new Uint8Array(24); for (const k of [K.FRONT, K.GARDEN, K.COURT, K.MEADOW, K.LOT, K.CHYARD, K.PARK, K.ORCHARD]) spillOK[k] = 1;
  for (const it of plan.items) {
    const cx = it.x0 + it.w / 2, cy = it.y0 + it.h / 2, d = Dy(cy);
    // even at full damage the houses are a mix (about 10 intact, 15 holed, 20 half collapsed, 25 gutted, 30 collapsed in 100)
    const v = 0.12 + d * 0.62 + (noise2(T.DMG, cx * 0.03, cy * 0.03) - 0.5) * 0.7 * Math.min(1, d * 3) + (rnd(T.DMG, it.id) - 0.5) * 0.3 - (it.church ? 0.25 : 0);
    let t = d < 0.04 ? 0 : v < 0.40 ? 0 : v < 0.55 ? 1 : v < 0.67 ? 2 : v < 0.79 ? 3 : 4;
    if (it.church) t = Math.min(t, it.part === 'nave' || it.part === 'trans' ? 2 : 1);
    if (it.round || it.part === 'tower' || it.part === 'shed' || it.part === 'bunker' || it.part === 'casemate' || it.part === 'atwall') t = Math.min(t, it.t === 'monument' ? 0 : 1); // domes, gas holders and towers only take shell holes
    if (t >= 2 && t < 4 && (it.w < 6 || it.h < 6)) t = 4;
    it.dmg = t;
    if (t === 2) { const along = it.ori === 'h' ? it.w : it.h; it.cut = { end: rnd(T.DMG, it.id, 2) < 0.5 ? 0 : 1, at: Math.max(2, Math.round(along * (0.35 + rnd(T.DMG, it.id, 3) * 0.3))) }; }
    it.fire = t > 0 && rnd(T.DMG, it.id, 5) < [0, 0.04, 0.2, 0.26, 0.05][t] * clamp(d * 1.8, 0, 1);
    if (it.round && it.part !== 'tank') it.fire = false; // of the round buildings only an oil tank burns
    if (t >= 2) for (let y = it.y0; y < it.y0 + it.h; y++) for (let x = it.x0; x < it.x0 + it.w; x++) { const i = idx(x, y); if (Br[i] !== it.id) continue; // the ground the game sees: rubble
      const lx = x - it.x0, ly = it.y0 + it.h - 1 - y, inner = lx > 0 && ly > 0 && lx < it.w - 1 && ly < it.h - 1;
      if (t === 4 || (t === 3 && inner) || (t === 2 && inCut(it, lx, ly))) Kr[i] = K.RUBBLE; }
    if (t === 4) for (let y = it.y0 - 3; y < it.y0 + it.h + 3; y++) for (let x = it.x0 - 3; x < it.x0 + it.w + 3; x++) {
      if (!inB(x, y)) continue; const i = idx(x, y); if (!spillOK[Kr[i]]) continue;
      const dd = Math.max(it.x0 - x, x - (it.x0 + it.w - 1), it.y0 - y, y - (it.y0 + it.h - 1)); if (rnd(T.DMG, x * 3 + 1, y * 5 + it.id) < 0.85 - dd * 0.27) { Kr[i] = K.RUBBLE; Br[i] = it.id; } }
    if (it.fire) plan.fires.push({ x: cx, y: cy, w: it.w, h: it.h, x0: it.x0, y0: it.y0, item: it.id, seed: h32(seed, 77000 + it.id) % 100000 });
  }
  { let n = 0; for (let y = 8; y < L - 8; y += 9) for (let x = 8; x < W - 8; x += 9) {
    const d = Dy(y); if (rnd(T.CRATER, x, y) > d * 0.09) continue;
    const r = 2 + rnd(T.CRATER, x, y + 1) * 3, cx = x + (rnd(T.CRATER, x + 1, y) - 0.5) * 6, cy = y + (rnd(T.CRATER, x + 2, y) - 0.5) * 6; let ok = true;
    for (let yy = Math.floor(cy - r); ok && yy <= cy + r; yy++) for (let xx = Math.floor(cx - r); ok && xx <= cx + r; xx++) { if (!inB(xx, yy)) { ok = false; break; } const k = Kr[idx(xx, yy)]; if (k === K.ROAD || k === K.STREET || k === K.BLDG || k === K.PLAZA || k === K.WATER || k === K.RIVER || k === K.BRIDGE || k === K.QUAY || k === K.RAIL || k === K.RBRIDGE || k === K.SEA) ok = false; }
    if (ok) { plan.craters.push({ x: cx, y: cy, r }); n++; }
  } }

  // 6a'. the river: barges moored at the quays (not near a bridge), and bunker slots at every bridgehead
  for (const R of RVs) {
    for (const bank of ['S', 'N']) for (let x = 6; x < W - 20; x += 34) {
      if (rnd(T.INT, 960 + (bank === 'N' ? 1 : 0) + R.id * 20, x) < 0.45 || plan.bridges.some(b => b.river === R.id && Math.abs(b.x - x - 6) < 22)) continue;
      const w = 12 + ((rnd(T.INT, 961, x) * 5) | 0), h = 5, xx = x + ((rnd(T.INT, 962, x) * 8) | 0), edge = bank === 'N' ? Math.floor(R.yc[xx] + R.hw[xx]) - 1 : Math.ceil(R.yc[xx] - R.hw[xx]) + 1;
      const y0 = bank === 'N' ? edge - h + 1 : edge; let ok = Kr[idx(xx, bank === 'N' ? edge + 2 : edge - 2)] === K.QUAY;
      for (let y = y0 - 1; ok && y < y0 + h + 1; y++) for (let q = xx - 1; q < xx + w + 1; q++) if (!inB(q, y) || Kr[idx(q, y)] !== K.RIVER) { ok = false; break; }
      if (ok) plan.boats.push({ x0: xx, y0, w, h, cargo: (rnd(T.INT, 963, x) * 3) | 0, dmg: rnd(T.INT, 964, x) < Dy(y0) * 0.5 });
    }
  }
  lap('damage');
  // 6b. trees: gardens, parks, churchyards, front gardens, the meadow; avenue trees on the main road's wide pavements.
  // A tree needs its whole crown on open ground, so none stands on a street, a building or a lot.
  (() => { const okK = new Uint8Array(24); for (const k of [K.GARDEN, K.PARK, K.CHYARD, K.FRONT, K.MEADOW, K.COURT]) okK[k] = 1;
    okK[K.BANK] = 1; const dens = [0, 0, 0, 0, 0, 0, 0.1, 0.2, 0.05, 0.55, 0, 0.3, 0, 0.1, 0, 0, 0, 0, 0, 0, 0.5]; // willows on the natural banks
    const taken = new Uint8Array(N);
    // orchard: fruit trees in loose rows, every 6 px, staggered
    for (let y = 3; y < L - 3; y += 6) for (let x = 3 + ((y / 6) & 1) * 3; x < W - 3; x += 6) {
      const tx = x + ((rnd(T.TREE, x, y + 9) * 2) | 0), ty = y; if (!inB(tx, ty) || Kr[idx(tx, ty)] !== K.ORCHARD || rnd(T.TREE, x, y + 8) < 0.12) continue; let ok = true;
      for (let yy = ty - 2; ok && yy <= ty + 2; yy++) for (let xx = tx - 2; xx <= tx + 2; xx++) if (!inB(xx, yy) || taken[idx(xx, yy)] || Kr[idx(xx, yy)] !== K.ORCHARD) { ok = false; break; }
      if (!ok) continue; for (let yy = ty - 2; yy <= ty + 2; yy++) for (let xx = tx - 2; xx <= tx + 2; xx++) taken[idx(xx, yy)] = 1;
      plan.trees.push({ x: tx, y: ty, r: 2, v: 3, fruit: true });
    }
    for (let y = 4; y < L - 4; y += 6) for (let x = 3; x < W - 3; x += 6) {
      const tx = Math.round(x + (rnd(T.TREE, x, y) - 0.5) * 5), ty = Math.round(y + (rnd(T.TREE, x, y + 1) - 0.5) * 5); if (!inB(tx, ty)) continue;
      const k = Kr[idx(tx, ty)]; if (!okK[k] || rnd(T.TREE, x, y + 2) > dens[k] * P.trees) continue;
      const r = k === K.PARK ? 3 + (rnd(T.TREE, x, y + 3) * 3 | 0) : 2 + (rnd(T.TREE, x, y + 3) * 2.6 | 0); let ok = true;
      for (let yy = ty - r; ok && yy <= ty + r; yy++) for (let xx = tx - r; xx <= tx + r; xx++) { if (!inB(xx, yy) || taken[idx(xx, yy)] || !okK[Kr[idx(xx, yy)]]) { ok = false; break; } }
      if (!ok) continue;
      for (let yy = ty - r; yy <= ty + r; yy++) for (let xx = tx - r; xx <= tx + r; xx++) taken[idx(xx, yy)] = 1;
      plan.trees.push({ x: tx, y: ty, r, v: k === K.BANK ? 4 : (rnd(T.TREE, x, y + 4) * 3) | 0 });
    }
    for (let y = 6; y < L - 6; y += 14) { if (plan.aw[y] < 17) continue; for (const s of [-1, 1]) { const tx = Math.round(plan.mx[y] + s * (plan.aw[y] / 2 - 2)); let ok = true; for (let yy = y - 3; ok && yy <= y + 3; yy++) for (let xx = tx - 1; xx <= tx + 1; xx++) if (!inB(xx, yy) || Kr[idx(xx, yy)] !== K.WALK) { ok = false; break; } if (ok) plan.trees.push({ x: tx, y, r: 3, v: 2, avenue: true }); } }
  })(); // its own function, so the engine optimises it (generate is too big to be optimised whole)

  if (P.bocage && plan.F) { const F = plan.F; // hedgerow trees along the field boundaries
    for (let y = 4; y < L - 4; y += 7) for (let x = 3; x < W - 3; x += 7) { const tx = x + ((rnd(T.TREE, x, y + 40) * 4) | 0), ty = y + ((rnd(T.TREE, x, y + 41) * 4) | 0), i = idx(tx, ty); if (!inB(tx, ty) || F[i] < 0 || rnd(T.TREE, x, y + 42) > 0.55) continue;
      if (![i - 2, i + 2, i - 2 * W, i + 2 * W].some(j => j >= 0 && j < N && F[j] >= 0 && F[j] !== F[i])) continue; plan.trees.push({ x: tx, y: ty, r: 2 + ((rnd(T.TREE, x, y + 43) * 2) | 0), v: (rnd(T.TREE, x, y + 44) * 3) | 0 }); } }
  lap('trees');
  // 6b'. the forest's trees: broad crowns of 3 to 6 px close together (beech, oak, a few lighter birches and an autumn-yellow one now and then),
  // planted on a jittered grid, each crown on woodland with at most a pixel over its edge
  (() => { if (!FO) return; for (let y = FO.ya - 9; y <= FO.yb + 9; y += 6) for (let x = FO.x0 + 3 + ((y / 6) & 1) * 3; x <= FO.x1 - 3; x += 6) {
      const tx = Math.round(x + (rnd(T.TREE, x, y + 31) - 0.5) * 4), ty = Math.round(y + (rnd(T.TREE, x, y + 32) - 0.5) * 4), r = 3 + ((rnd(T.TREE, x, y + 33) * 4) | 0);
      if (!inB(tx, ty) || Kr[idx(tx, ty)] !== K.WOOD) continue; let bad = 0; for (let yy = ty - r; yy <= ty + r; yy++) for (let xx = tx - r; xx <= tx + r; xx++) if ((xx - tx) ** 2 + (yy - ty) ** 2 <= r * r && (!inB(xx, yy) || Kr[idx(xx, yy)] !== K.WOOD)) bad++;
      if (bad > r) continue; const q = rnd(T.TREE, x, y + 34); plan.trees.push({ x: tx, y: ty, r, v: q < 0.08 ? 4 : q < 0.5 ? 1 : 2, autumn: q > 0.96 }); } })();
  if (YD || AB || FO) plan.trees = plan.trees.filter(t => !plan.trainRuns.some(r => t.y >= r.y0 - t.r && t.y <= r.y1 + t.r && Math.abs(t.x - r.x) < 8 + t.r)); // the game's trains need their corridor clear (hedgerow trees included)
  // 6c. slots: places the game may fill with flak, artillery, AA towers and bunkers. Lots next to tank streets suit artillery; lots and flat roofs
  // suit flak; squares and parks suit AA towers; large courtyards hide artillery. Spaced out; the number per 300 px rises with U.
  (() => { const cands = [];
    for (const l of plan.lots) cands.push({ kind: l.w >= 16 && l.h >= 16 && l.tank ? 'arty' : 'flak', on: 'lot', x: l.x0 + l.w / 2, y: l.y0 + l.h / 2, r: Math.min(l.w, l.h) / 2 });
    for (const it of plan.items) if ((it.t === 'block' || it.t === 'store') && it.style === 'flat' && it.dmg < 2 && it.w >= 11 && it.h >= 11) cands.push({ kind: 'flak', on: 'roof', x: it.x0 + it.w / 2, y: it.y0 + it.h / 2, r: Math.min(it.w, it.h) / 2, item: it.id });
    for (const b of plan.bridges) if (b.y0 !== null) for (const [yy, sd] of [[b.y0 - 6, -1], [b.y1 + 6, 1]]) for (const dx of [-1, 1]) { // bridgeheads are defended
      const st = plan.streets[b.street], p = st.pts.find(q => Math.round(q[1]) === yy) || st.pts[0], x = Math.round(p[0] + dx * (p[2] / 2 + 5));
      if (inB(x, yy) && Kr[idx(x, yy)] !== K.ROAD && Kr[idx(x, yy)] !== K.RIVER) cands.push({ kind: 'bunker', on: 'bridgehead', x, y: yy, r: 4, prio: true }); }
    for (let y = 8; y < L - 8; y += 10) for (let x = 8; x < W - 8; x += 10) if (Kr[idx(x, y)] === K.WORKS && rectFreeK(x - 5, y - 5, 10, 10, K.WORKS)) cands.push({ kind: 'flak', on: 'yard', x, y, r: 5 }); // harbour, rail and gas works yards
    if (plan.port && plan.port.mole) for (const m of plan.port.mole) cands.push({ kind: 'arty', on: 'mole', x: m.x, y: m.y, r: 3, prio: true }); // coastal guns on the breakwater heads
    for (const b of plan.beachSlots || []) cands.push(Object.assign({ prio: true }, b));
    for (const b of plan.subSlots || []) cands.push(Object.assign({ prio: true }, b));
    for (const it of plan.items) if (it.part === 'bunker' && it.dmg < 2) cands.push({ kind: 'flak', on: 'roof', x: it.x0 + it.w / 2, y: it.y0 + it.h / 2, r: 8, item: it.id, prio: true });
    for (const sq of plan.squares) cands.push({ kind: 'aatower', on: 'plaza', x: sq.x0 + (sq.side > 0 ? sq.w - 7 : 7), y: sq.y0 + sq.h - 7, r: 6 });
    for (const pk of plan.parks) cands.push({ kind: 'aatower', on: 'park', x: Math.round(plan.mx[(pk.ya + pk.yb) >> 1] + pk.s * 34), y: (pk.ya + pk.yb) >> 1, r: 8 });
    for (let y = 10; y < L - 10; y += 12) for (let x = 10; x < W - 10; x += 12) if (Kr[idx(x, y)] === K.COURT && rectFreeK(x - 8, y - 8, 16, 16, K.COURT)) cands.push({ kind: 'arty', on: 'court', x, y, r: 8 });
    function rectFreeK(x0, y0, w, h, k) { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (!inB(x, y) || Kr[idx(x, y)] !== k) return false; return true; }
    // searchlight posts (params.searchlights, Enigma level 3): the light on its post, two flak positions close beside it (the local night rule
    // gives guns near a lit searchlight better aim) and a generator within reach. On the airbase grass, in the forest clearing, beside the
    // yard, on the beach's dunes, on squares and in parks.
    if (P.searchlights) { const posts = [], open = new Uint8Array(64); for (const k of [K.TURF, K.MEADOW, K.PARK, K.PLAZA, K.WORKS, K.BEACH, K.FIELD, K.GARDEN, K.LOT, K.COURT]) open[k] = 1;
      const okAt = (x, y, r) => { for (let yy = Math.round(y - r); yy <= y + r; yy++) for (let xx = Math.round(x - r); xx <= x + r; xx++) if (!inB(xx, yy) || !open[Kr[idx(xx, yy)]]) return false; return true; };
      if (AB) posts.push(...AB.posts); if (FO) posts.push({ x: FO.clearing.x + FO.clearing.side * 8, y: FO.clearing.y - 4 }); if (YD && YD.y0y != null) posts.push({ x: YD.sr < 0 ? 188 + YD.sh : W - 189 - YD.sh, y: YD.y0y + 180 });
      if (CO && CO.mode === 'beach') for (const f of P.variant ? [0.15, 0.35, 0.5, 0.65, 0.85] : [0.2, 0.5, 0.8]) { const x = Math.round(W * f); for (let d = 4; d < CO.duneD + 6; d += 2) { const y = Math.round(CO.wfH + CO.hd * d); if (inB(x, y) && Kr[idx(x, y)] === K.BEACH && Br[idx(x, y)] === -13 && okAt(x, y, 3)) { posts.push({ x, y }); break; } } } // on the dunes behind the beach
      for (const sq of plan.squares) posts.push({ x: sq.x0 + sq.w / 2, y: sq.y0 + sq.h / 2 }); for (const pk of plan.parks) posts.push({ x: Math.round(plan.mx[(pk.ya + pk.yb) >> 1] + pk.s * 30), y: (pk.ya + pk.yb) >> 1 });
      const used = []; for (const pt of posts) { if (!okAt(pt.x, pt.y, 3) || used.some(u => Math.hypot(u.x - pt.x, u.y - pt.y) < (P.variant ? 50 : 70))) continue; used.push(pt);
        cands.push({ kind: 'search', on: 'post', x: pt.x, y: pt.y, r: 4, prio: true }); let nf = 0;
        for (let k = 0; k < 12 && nf < 2; k++) { const a = k * 2.618 + rnd(T.SLOT, pt.x, pt.y) * 6.283, x = Math.round(pt.x + Math.cos(a) * 14), y = Math.round(pt.y + Math.sin(a) * 14); if (okAt(x, y, 3)) { cands.push({ kind: 'flak', on: 'post', x, y, r: 4, prio: true, post: used.length - 1 }); nf++; } }
        for (let k = 0; k < 16; k++) { const a = k * 2.4 + rnd(T.SLOT, pt.y, pt.x) * 6.283, d = 26 + (k % 4) * 8, x = Math.round(pt.x + Math.cos(a) * d), y = Math.round(pt.y + Math.sin(a) * d); if (okAt(x, y, 4)) { cands.push({ kind: 'gen', on: 'post', x, y, r: 5, prio: true }); break; } } }
      plan.searchPosts = used; }
    if (P.railMargin && plan.railway) { const ML = plan.railway.lines.find(l => l.id === 'main'); if (ML) for (let i = cands.length - 1; i >= 0; i--) { const c = cands[i], lx = ML.xs[clamp(Math.round(c.y), 0, L - 1)]; if (lx === lx && Math.abs(c.x - lx) < c.r + 11) cands.splice(i, 1); } } /* (railMargin: the main line runs through the town, not along its edge; no gun beside it, as the game keeps them off the railway) */
    cands.forEach((c, i) => { c.o = c.prio ? -1 + rnd(T.SLOT, i) * 0.01 : rnd(T.SLOT, i); });
    cands.sort((a, b) => a.o - b.o);
    const band = 300, quota = {};
    for (const c of cands) {
      const U = Uy(c.y), q = c.kind === 'arty' ? P.slots.artyPer300 : P.slots.flakPer300, b = (c.y / band) | 0, key = c.kind + b;
      if (c.kind !== 'bunker' && !c.prio && (quota[key] || 0) >= Math.max(c.kind === 'aatower' ? 1 : 0, Math.round(q * U))) continue;
      const sp = c.on === 'post' ? 16 : c.on === 'battery' ? 30 : c.kind === 'arty' ? P.slots.artySpacing : c.kind === 'bunker' ? 14 : P.slots.flakSpacing; // a battery's guns stand close together
      const grp = k => k === 'bunker' ? 1 : k === 'sub' ? 2 : k === 'search' ? 3 : k === 'gen' ? 4 : 0; /* bunkers, submarines and guns are spaced apart only within their own kind */ if (plan.slots.some(o => grp(o.kind) === grp(c.kind) && (o.x - c.x) ** 2 + (o.y - c.y) ** 2 < sp * sp)) continue;
      quota[key] = (quota[key] || 0) + 1; delete c.o; c.id = plan.slots.length; plan.slots.push(c);
    }
  })(); // its own function, so the engine optimises it (generate is too big to be optimised whole)
  lap('slots');
  if (P.shadows) castShadows(plan); // a loop's level 3 (the moonrise): the moon's shadows, painted under the buildings
  return plan;
}

// the fallen end of a half-collapsed roof (lx, ly inside the building, ly down the screen); the break line is jagged
function inCut(b, lx, ly) {
  const along = b.ori === 'h' ? lx : ly, across = b.ori === 'h' ? ly : lx, Lg = b.ori === 'h' ? b.w : b.h, j = ((hh(b.seed, across * 7 + 3) * 3) | 0) - 1;
  return b.cut.end === 0 ? along + j < b.cut.at : along - j >= Lg - b.cut.at;
}
// ---------- what the game asks ----------
function typeAt(plan, x, y) { x |= 0; y |= 0; if (x < 0 || x >= plan.W || y < 0 || y >= plan.L) return 'field'; return TT[plan.K[y * plan.W + x]]; }

// ---------- validation: the numbers the lab shows and the seed sweep checks ----------
function validate(plan) {
  const { W, L, K: Kr, B: Br } = plan, m = {};
  // overlaps: every pixel of a rectangular building must be its own (or its ruin)
  let ov = 0; for (const it of plan.items) { if (it.part === 'apse' || it.round || it.part === 'bunker') continue; for (let y = it.y0; y < it.y0 + it.h; y++) for (let x = it.x0; x < it.x0 + it.w; x++) { const i = y * W + x, o = Br[i] >= 0 ? plan.items[Br[i]] : null;
    if (!(o === it || (it.church && o && o.church === it.church) || (it.group && o && o.group === it.group)) || (Kr[i] !== K.BLDG && Kr[i] !== K.RUBBLE)) ov++; } } // a tower or dome sits on its own building's wing // a church's parts cross each other on purpose
  m.overlapPx = ov;
  // frontage: a house, terrace or block must have a street, pavement or square within 6 px in front of it
  let nf = 0, nb = 0; for (const it of plan.items) { if (it.t !== 'house' && it.t !== 'terrace' && it.t !== 'block') continue; nb++; if (it.quayFront) continue; // island houses face the quay
    const cx = (it.x0 + it.w / 2) | 0, cy = (it.y0 + it.h / 2) | 0, dir = { W: [-1, 0, it.x0 - 1, cy], E: [1, 0, it.x0 + it.w, cy], S: [0, -1, cx, it.y0 - 1], N: [0, 1, cx, it.y0 + it.h] }[it.front];
    let ok = false; for (let k = 0; k < 8 && !ok; k++) { const x = dir[2] + dir[0] * k, y = dir[3] + dir[1] * k; if (x >= 0 && x < W && y >= 0 && y < L) { const kk = Kr[y * W + x]; if (kk === K.ROAD || kk === K.STREET || kk === K.WALK || kk === K.PLAZA) ok = true; else if (kk !== K.FRONT && kk !== K.RUBBLE && kk !== K.RAIL) break; } } // rubble spilled into a front yard, or a railway at a level crossing, still faces the street
    if (!ok) nf++; }
  m.buildings = nb; m.noFrontage = nf;
  // tank network: every tank-carriageway pixel reachable from the main road at the bottom, through tank carriageway only
  { const seen = new Uint8Array(W * L), st = []; let tot = 0, got = 0; for (let i = 0; i < W * L; i++) if (Kr[i] === K.ROAD) tot++;
    let y0r = 0; while (y0r < L - 1 && !Kr.subarray(y0r * W, y0r * W + W).includes(K.ROAD)) y0r++; // from the lowest row the tank routes reach (the strip may begin over the sea)
    for (let x = 0; x < W; x++) if (Kr[y0r * W + x] === K.ROAD) { seen[y0r * W + x] = 1; st.push(y0r * W + x); }
    if (plan.mainland) { let ym = plan.mainland.y0; while (ym < L - 1 && !Kr.subarray(ym * W, ym * W + W).includes(K.ROAD)) ym++; for (let x = 0; x < W; x++) if (Kr[ym * W + x] === K.ROAD && !seen[ym * W + x]) { seen[ym * W + x] = 1; st.push(ym * W + x); } } /* (the mainland's road starts on its own shore, across the sea from the island's) */
    while (st.length) { const i = st.pop(); if (Kr[i] === K.ROAD) got++; const x = i % W; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < W * L && !seen[j] && (Kr[j] === K.ROAD || (Kr[j] === K.BRIDGE && plan.streets[-2 - Br[j]] && plan.streets[-2 - Br[j]].tank))) { seen[j] = 1; st.push(j); } }
    m.tankReach = tot ? got / tot : 1; m.tankStreets = plan.streets.filter(s => s.tank).length;
    for (const R of plan.rivers || []) if (R.island) { const i = R.iy * W + Math.round(plan.mx[R.iy]); m.islandReach = !!seen[i]; } }
  // roads: no house, hall or square of a desert village may stand on a carriageway (a village's own lanes included); m.roadClear is the tightest gap in px
  { let onRoad = 0, tight = Infinity; if (plan.P && plan.P.climate === 'desert' && plan.oasis && plan.oasis.length) {
      const rects = []; for (const it of plan.items) if (it.t === 'cube' || (it.t === 'civic' && (it.group >= 9300 || typeof it.group === 'string')) || it.lean) rects.push([it.x0, it.y0, it.w, it.h, it.round ? it.r : 0]);
      for (const q of plan.squares) if (q.village) rects.push([q.x0, q.y0, q.w, q.h, 0]);
      for (const st of plan.streets) { if (!st.tank) continue; for (const [px, py, pw] of st.pts) { if (!pw) continue; const cx0 = st.axis === 'h' ? px : px - pw / 2, cx1 = st.axis === 'h' ? px + 1 : px + pw / 2, cy0 = st.axis === 'h' ? py - (pw >> 1) : py, cy1 = st.axis === 'h' ? py + (pw >> 1) + 1 : py + 1; // the carriageway's cell for this point
          for (const [x0, y0, w, h] of rects) { if (py < y0 - 12 || py > y0 + h + 12) continue; const gx = Math.max(x0 - cx1, cx0 - (x0 + w), 0), gy = Math.max(y0 - cy1, cy0 - (y0 + h), 0), c = Math.hypot(gx, gy); if (c < tight) tight = c; if (x0 < cx1 && x0 + w > cx0 && y0 < cy1 && y0 + h > cy0) onRoad++; } } } }
    m.onRoad = onRoad; m.roadClear = isFinite(tight) ? +tight.toFixed(1) : null; }
  m.bridges = plan.bridges.length; m.boats = plan.boats.length;
  m.streets = plan.streets.length;
  // churches: how many, and the closest two
  m.churches = plan.churches.length; m.churchMinGap = Infinity;
  const spaced = plan.churches.filter(c => !c.island); // the island chapel stands apart from the parish rule
  for (let i = 0; i < spaced.length; i++) for (let j = i + 1; j < spaced.length; j++) m.churchMinGap = Math.min(m.churchMinGap, Math.abs(spaced[i].yFront - spaced[j].yFront));
  if (!isFinite(m.churchMinGap)) m.churchMinGap = null;
  // density: share of built ground per 128 px band against a target from U, mean absolute error in percentage points
  let err = 0, nbd = 0; m.bands = [];
  for (let y0 = 0; y0 + 128 <= L; y0 += 128) { let bld = 0, area = 0, us = 0; for (let y = y0; y < y0 + 128; y++) { us += plan.U[y]; for (let x = 0; x < W; x++) { const k = Kr[y * W + x]; area++; if (k === K.BLDG || k === K.RUBBLE) bld++; } }
    const U = us / 128, got = bld / area, want = 0.02 + 0.36 * U; err += Math.abs(got - want); nbd++; m.bands.push({ y0, U: +U.toFixed(2), built: +got.toFixed(3), want: +want.toFixed(3) }); }
  m.densityErr = nbd ? +(100 * err / nbd).toFixed(1) : 0;
  const by = {}; for (const s of plan.slots) by[s.kind] = (by[s.kind] || 0) + 1; m.slots = by;
  m.slotsPer1000 = +(plan.slots.length * 1000 / L).toFixed(1);
  // the game's trains fit their runs: nothing built within 8 px of the track (the train shed aside), no tree crown over it
  { let blk = 0; for (const r of plan.trainRuns || []) for (let y = r.y0; y <= r.y1; y++) for (let x = r.x - 8; x <= r.x + 8; x++) { if (x < 0 || x >= W) continue; const i = y * W + x; if (Kr[i] === K.BLDG && !(plan.items[Br[i]] && plan.items[Br[i]].part === 'shed')) blk++; }
    for (const t of plan.trees) for (const r of plan.trainRuns || []) if (t.y >= r.y0 - t.r && t.y <= r.y1 + t.r && Math.abs(t.x - r.x) < 8 + t.r) blk++;
    m.trainBlocked = blk; m.trainRuns = (plan.trainRuns || []).length; }
  // the game's warships fit: every fairway and the fleet area are open water, with no moored or passing ship in them
  { let blk = 0; const ships = plan.ships || [], inShip = (x, y) => ships.some(sh => x >= sh.x0 && x < sh.x0 + sh.w && y >= sh.y0 && y < sh.y0 + sh.h);
    const areas = (plan.shipLanes || []).map(l => ({ x0: Math.round(l.x - l.w / 2), x1: Math.round(l.x + l.w / 2) - 1, y0: l.y0, y1: l.y1 })).concat(plan.fleetArea ? [plan.fleetArea] : []);
    for (const a of areas) for (let y = Math.max(0, a.y0); y <= Math.min(L - 1, a.y1); y++) for (let x = Math.max(0, a.x0); x <= Math.min(W - 1, a.x1); x++) { const k = Kr[y * W + x]; if (k !== K.SEA || inShip(x, y)) blk++; }
    m.lanesBlocked = blk; m.shipLanes = (plan.shipLanes || []).length; m.fleetArea = !!plan.fleetArea; }
  m.oldTown = !!plan.oldTown; m.stars = (plan.stars || []).length; m.civic = (plan.civic || []).map(c => c.label);
  m.squares = plan.squares.length; m.parks = plan.parks.length; m.trees = plan.trees.length; m.lots = plan.lots.length; m.ruins = plan.items.filter(i => i.dmg >= 2).length;
  m.pass = m.overlapPx === 0 && m.noFrontage === 0 && m.tankReach === 1 && (m.churchMinGap === null || m.churchMinGap >= plan.P.parishSpacing * 0.9) && m.trainBlocked === 0 && m.lanesBlocked === 0 && (plan.rivers || []).every(R => plan.bridges.filter(b => b.river === R.id).length >= (R.island ? 2 : 1)) && m.islandReach !== false && !m.onRoad;
  return m;
}

const riverOf = (plan, y) => { let best = plan.rivers[0], bd = 1e9; for (const R of plan.rivers) { const d = Math.abs(y - R.Y0); if (d < bd) { bd = d; best = R; } } return best; };
// ---------- painting, in the game's pixel style ----------
// The palettes and the dither are the game's own (index.html: C2, RP.tree, TR, BAYER/pickI), so a plan looks the same in the lab and in the game.
const HX = a => a.map(h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
const C_TEMP = {
  roofs: [HX(['#4e160e', '#701f14', '#93301e', '#b2472e', '#cc6644']), HX(['#3e120c', '#561a12', '#70261a', '#8a3624', '#a44a34']), HX(['#3a2618', '#523622', '#6c482e', '#86603e', '#a07a54']),
    HX(['#22262e', '#323844', '#46505c', '#5e6a78', '#7c8896']), HX(['#1a1c22', '#262a32', '#343a44', '#464e5a', '#5c6672']), HX(['#1a4236', '#24584a', '#30705e', '#448a76', '#62a690']), HX(['#4a3a16', '#665020', '#82682c', '#9e823c', '#b89c52']), HX(['#3e3420', '#5a4c2c', '#76663c', '#92824e', '#ac9c66'])], // 7: straw thatch
  tar: HX(['#202024', '#2a2a30', '#34343a', '#3e3e46']), cobble: HX(['#34322f', '#3e3b37', '#48443f', '#524e48']), side: HX(['#66625c', '#7a766f', '#8e8a82']),
  pave: HX(['#6e685e', '#7e786c', '#8e887c', '#9e988c']), water: HX(['#1e4a66', '#2c6684', '#4a88a6']), yard: HX(['#3a3a30', '#46463a', '#525244']),
  grass: HX(['#2e4a22', '#38582a', '#446832', '#52783c']), soil: HX(['#3e3020', '#4e3e2a', '#5e4c34']), steel: HX(['#b8bcc4'])[0], fence: HX(['#2a241c'])[0], shadow: HX(['#16141a'])[0],
  asph: HX(['#2c2c30', '#36363c', '#404048', '#4a4a52']), mark: HX(['#d8d6cc'])[0], rubble: HX(['#2a2622', '#3e3832', '#544c44', '#6a6258', '#827a6e']),
  facade: [HX(['#5e5444', '#8a7e6a', '#a69a82']), HX(['#3e1c14', '#5e2a1c', '#7a3a26']), HX(['#3e3c38', '#5a5852', '#74726a'])],
  tree: HX(['#0e1e0a', '#183014', '#22441a', '#2f5a22', '#40722c', '#58903a']),
  field: { grass: HX(['#24401a', '#2e5220', '#3a6428', '#4a7832', '#5e8e40']), wheat: HX(['#7a6428', '#9a8236', '#b8a048', '#d4bc64', '#e8d488']), soil: HX(['#3a2818', '#523a22', '#6c4e30', '#86643e']), crop: HX(['#1e3a14', '#2a4e1a', '#3a6424', '#4e7c30']), hedge: HX(['#12240e', '#1a3214', '#24421a']) },
  sea: HX(['#0c2638', '#123148', '#183d58', '#20496a', '#2c587c', '#3e6c90']), foam: HX(['#c8dce4', '#e8f2f4'])[0],
  gravel: HX(['#4a4638', '#5a5546', '#6a6454']), rail: HX(['#8a8e96', '#b0b4bc']), crane: HX(['#b8902e', '#7a5a1c']), sett: HX(['#403c36', '#4e4a42', '#5c574e', '#6a6459']), river: HX(['#12303a', '#173c48', '#1e4a56', '#285a66', '#3a6e78', '#5a8a90']), hull: HX(['#2a2018', '#4a3826', '#6a543a']), beam: HX(['#5a3a20'])[0], char: HX(['#1a1612', '#241e18', '#30281e']), fruit: HX(['#c8483a', '#e0c04a']), conc: HX(['#4e4c48', '#5e5c58', '#6e6c68', '#7e7c78']), sand: HX(['#6e6448', '#86795a']), lit: HX(['#e8c870'])[0], dark: HX(['#1a1c22'])[0], fire: HX(['#f4d050', '#f08a30', '#c84020']), dome: HX(['#8a8070', '#b4ab98', '#d4ccba', '#ece6d8', '#fbf8f0']),
};
// The desert climate (P.climate 'desert'): the game's own desert colours (index.html THEME_TR[2]) for sand, scrub and soil, irrigated green
// crops and date palms, plastered walls and flat roofs in a few washes, sandstone paving, white domes. C is the palette paint() works with.
C_TEMP.net = HX(['#262e20', '#34402a', '#445238', '#56664a', '#6c7a5c']); /* (an olive camouflage net: the temperate shore's; the desert's and the forest's have their own) */
const C_DESERT = Object.assign({}, C_TEMP, {
  grass: HX(['#8a7646', '#9e8a56', '#b29e68', '#c4b07c']), soil: HX(['#7a5c3a', '#8e6e48', '#a4865a']), yard: HX(['#94784e', '#a48a5e', '#b49c70']),
  tree: HX(['#26240e', '#363c16', '#4a5a24', '#5c702e', '#728a3a', '#8ea24c']),
  field: { grass: HX(['#8a7646', '#9e8a56', '#b29e68', '#c4b07c', '#d4c292']), wheat: HX(['#a47c44', '#b8904e', '#caa462', '#dab676', '#e8ca8e']), soil: HX(['#6a4c2e', '#7a5c3a', '#8e6e48', '#a4865a']), crop: HX(['#3e4c1e', '#4e5e2c', '#5e7034', '#70843e']), hedge: HX(['#6a5236', '#7e6444', '#947a56']) },
  cobble: HX(['#7a6a50', '#88785c', '#968668', '#a49474']), sett: HX(['#8a7a5e', '#98886a', '#a69676', '#b4a482']), side: HX(['#a29274', '#b4a486', '#c6b698']),
  pave: HX(['#a8987a', '#b8a888', '#c6b696', '#d4c4a4']), asph: HX(['#6a5c44', '#76684e', '#827458', '#8e8062']), gravel: HX(['#8a7a5c', '#9c8c6c', '#ae9e7e']),
  rubble: HX(['#4a3e30', '#6a5a46', '#8a785e', '#a8967a', '#c4b296']), conc: HX(['#8e8066', '#a2947a', '#b6a88e', '#c8bca4']), sand: HX(['#c49e62', '#d6b276']),
  facade: [HX(['#8e8472', '#c8bea8', '#e0d8c4']), HX(['#7a5a36', '#a8804e', '#c49a62']), HX(['#6e6252', '#9a8c76', '#b4a68e'])], fence: HX(['#5a4630'])[0], shadow: HX(['#241c14'])[0],
  water: HX(['#1e6a74', '#2a8890', '#4aaaa8']), river: HX(['#0e3a40', '#14484e', '#1c5a5e', '#286c6c', '#3a8280', '#5aa09a']),
  dune: HX(['#b4884c', '#c69c5c', '#d6b070', '#e4c488', '#f0d6a2']), dome: HX(['#8a8070', '#b4ab98', '#d4ccba', '#ece6d8', '#fbf8f0']),
  wash: [HX(['#7e7464', '#b4ab98', '#d4ccba', '#ece6d8']), HX(['#8c7646', '#ae9660', '#ccb682', '#e6d4a6']), HX(['#7a5e4e', '#a88a74', '#c4a690', '#dcc2ae']), HX(['#7a6c50', '#a49676', '#c2b492', '#dccfb0']), HX(['#6a5e4c', '#9a8e7a', '#b4a68e', '#d0c4ac'])], // white, sand (the game's desert house), pink, buff, and stone (a fort's towers)
  rock: HX(['#4e3c2a', '#6a5238', '#88694a', '#a6865e', '#c2a276', '#dabd92']), deep: HX(['#0e0a06', '#1a120a', '#241a10', '#2e2216']), stone: HX(['#6a5e4c', '#9a8e7a', '#b4a68e', '#d0c4ac']), canvas: HX(['#8a7048', '#b49668', '#c2a676', '#d6be8e']),
  hatch: HX(['#3a2a18'])[0], dirt: HX(['#946e42', '#a88052', '#bc9464', '#cea878']), spoil: HX(['#6e5636', '#9c7e50', '#c4a46c', '#dcbe86', '#ecd4a0']), trench: HX(['#2e2216', '#4a3a26']),
  bag: HX(['#d8c290', '#c2aa76', '#a68e5c', '#5e4a30']), pool: HX(['#0a3442', '#0e4a5a', '#146272', '#1c7c8a', '#2a96a2', '#48b0b4', '#78ccc4']), net: HX(['#6e5432', '#8a6c40', '#9c7c4c', '#b8975c', '#d6b678']), wire: HX(['#1e1a16', '#4a443c', '#2a2016']),
});
let C = C_TEMP;
let LIGHT_R = false; /* the moonrise (plan.shadowMask): the light is on the right, so sloped roofs, domes and round roofs (tanks, towers, chimneys) are lit from the right, not the first pass's left */
const usePalette = plan => { C = plan.P && plan.P.climate === 'desert' ? C_DESERT : plan.P && plan.P.climate === 'forest' ? (plan.P.autumn ? C_AUTUMN : C_FOREST) : plan.P && plan.P.climate === 'winter' ? C_WINTER : C_TEMP;  LIGHT_R = !!plan.shadowMask;};
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16 - 0.5);
const bay = (i, j) => BAYER[((j & 3) << 2) | (i & 3)];
const pickI = (n, l, i, j) => { const v = Math.round(l * (n - 1) + bay(i, j) * 0.95); return v < 0 ? 0 : v >= n ? n - 1 : v; };
const hh = (x, y) => h32(x * 7919 + 13, y * 104729 + 7) / 4294967296;
function vn(x, y) { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hh(xi, yi), b = hh(xi + 1, yi), c = hh(xi, yi + 1), d = hh(xi + 1, yi + 1); return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy; }

// An old plastered roof (b.age 0..1, the desert's wear): blotched plaster, patches where it fell off and the mud brick shows, cracks, rain stains running
// down from the parapet, a broken edge line, and the odd tarp, barrel, plank pile or washing line. Every choice is a hash of the item's seed, so a house always
// looks the same. age 0 never gets here (the old look is kept exactly).
function agedRoof(lx, ly, b, R, wx, wy) {
  const w = b.w, h = b.h, a = b.age, sd = b.seed | 0, wd = C.wash[b.wash];
  if (w > 6 && h > 6 && (lx === w - 4 || lx === w - 3) && (ly === 2 || ly === 3)) return C.hatch;
  // clutter on the roof (placed by hash, kept clear of the hatch)
  for (let k = 0; k < 2; k++) { if (a < 0.28 + k * 0.22 || w < 9 || h < 9) break; const kind = (hh(sd, 34 + k) * 4) | 0, sx = kind === 3 ? 5 : kind === 2 ? 3 : 2, sy = kind === 3 ? 1 : kind === 2 ? 1 : 3, ox = 2 + ((hh(sd, 30 + k) * (w - 8)) | 0), oy = 2 + ((hh(sd, 32 + k) * (h - 7)) | 0);
    if (lx >= ox && lx < ox + sx && ly >= oy && ly < oy + sy && !(ox + sx > w - 5 && oy < 5)) {
      if (kind === 0) return (lx + ly) & 1 ? [112, 128, 138] : [98, 114, 124]; // a tarp
      if (kind === 1) return ly === oy ? [150, 112, 84] : [118, 84, 60]; // a rusty barrel, seen from above
      if (kind === 2) return lx === ox ? C.beam : [124, 96, 64]; // planks
      return lx % 2 ? [232, 226, 210] : ly === oy && lx === ox + 2 ? [168, 64, 48] : [78, 102, 138]; } } // washing on a line
  // cracks: two thin dark lines running in from an edge
  if (a > 0.3) for (let k = 0; k < 2; k++) { const c0 = 1 + hh(sd, 11 + k) * (w - 3), sl = (hh(sd, 13 + k) - 0.5) * 0.9, len = h * (0.35 + 0.55 * hh(sd, 15 + k)); if (ly < len && lx === Math.round(c0 + sl * ly + (hh(sd + k, ly) < 0.3 ? 1 : 0))) return wd[0]; }
  // bare mud brick where the plaster fell off (bigger and more of it with age), laid in courses
  const bare = vn(wx * 0.27 + (sd & 127), wy * 0.27 + 7) - (0.84 - 0.3 * a);
  if (bare > 0) return (ly + ((lx >> 1) & 1)) % 3 === 0 ? C.dirt[0] : C.dirt[1 + ((hh(wx, wy) * 2) | 0)];
  // rain stains below the parapet and in streaks down the roof
  if (ly > 2 && ((hh(sd, 20 + lx) < 0.22 * a && ly < h * (0.4 + 0.5 * hh(sd, 60 + lx))) || (ly >= h - 4 && hh(wx, wy + 3) < 0.3 * a))) return wd[1];
  // the surface, shaded like the Campaign's desert house (boxS): an outer block and an inner step, each lit from the top left in tones that dither into each other,
  // a bright lip on the lit edges and a dark one on the others; wear adds blotches, fading and a ragged lip
  const inner = lx >= 2 && ly >= 2 && lx < w - 2 && ly < h - 2, x0 = inner ? 2 : 0, y0 = inner ? 2 : 0, bw = inner ? w - 4 : w, bh = inner ? h - 4 : h, u = (lx - x0) / bw, v = (ly - y0) / bh;
  let l = 0.55 + (inner ? -0.05 : 0.1) + 0.35 * (0.5 - (u * 0.4 + v * 0.6));
  if (inner ? (lx === 2 || ly === 2) : (lx === 1 || ly === 1)) l += 0.2 * (hh(wx * 7, wy * 5) < 0.55 + (1 - a) * 0.45 ? 1 : 0.4);
  if (inner ? (lx === w - 3 || ly === h - 3) : (lx === w - 2 || ly === h - 2)) l -= 0.2 * (hh(wx * 5, wy * 7) < 0.5 + (1 - a) * 0.5 ? 1 : 0.4);
  l += (vn(wx * 0.16 + (sd & 63), wy * 0.16) - 0.5) * 0.9 * a + (hh(wx, wy) - 0.5) * 0.25 * a - 0.12 * a;
  return R[pickI(4, clamp(l, 0, 1), wx, wy)];
}
// a lean-to or shed built on later: corrugated sheet, rusty
function agedLean(lx, ly, b, wx, wy) {
  const rib = (b.ori === 'h' ? ly : lx) & 1, rust = vn(wx * 0.3, wy * 0.3) > 0.55 - 0.2 * b.age;
  return rust ? (rib ? [118, 70, 46] : [92, 54, 36]) : (rib ? [150, 138, 120] : [124, 112, 98]);
}
// one roof pixel (the game's roofPix): lx, ly inside the building with ly growing down the screen
function roofPix(lx, ly, b, ramp, wx, wy) {
  const w = b.w, h = b.h, style = b.style;
  if (lx === 0 || ly === 0 || lx === w - 1 || ly === h - 1) { if (b.age > 0 && b.wash !== undefined && hh(wx * 3 + 1, wy * 5 + (b.seed & 255)) < b.age * 0.3) return C.dirt[(hh(wx, wy) * 2) | 0]; /* a chipped parapet: bare mud brick shows */ return b.wash !== undefined && style === 'flat' ? C.wash[b.wash][0] : ramp[0]; }
  if (b.lean) return agedLean(lx, ly, b, wx, wy);
  if (style === 'flat') { // a gravel roof behind a parapet: light enough to read as a roof, not a hole (in the desert a plastered roof terrace in its wash)
    const R = b.wash !== undefined ? C.wash[b.wash] : C.snowFlat || C.conc; // (winter: snow on the roof behind its parapet)
    if (b.wash !== undefined && !b.slot && typeof b.age === 'number') return agedRoof(lx, ly, b, R, wx, wy); // (age 0 is a house kept up: the dithered Campaign shading, no wear)
    if (b.wash !== undefined && !b.slot) { if (ly === 1 || lx === 1) return R[3]; if (ly === h - 2 || lx === w - 2) return R[1]; if (w > 6 && h > 6 && (lx === w - 4 || lx === w - 3) && (ly === 2 || ly === 3)) return C.hatch; return R[2]; } // the desert: like the game's desert houses (light top and left, a darker bottom and right, a roof hatch)
    if (lx === 1 || ly === 1 || lx === w - 2 || ly === h - 2) return ly === 1 || lx === w - 2 ? R[3] : R[1];
    if (b.slot && Math.abs(lx - w / 2 + 0.5) < 2.6 && Math.abs(ly - h / 2 + 0.5) < 2.6) { const e = Math.max(Math.abs(lx - w / 2 + 0.5), Math.abs(ly - h / 2 + 0.5)); return e > 1.8 ? C.sand[(lx + ly) & 1] : C.gravel[0]; } // a sandbagged gun platform
    if (b.t === 'store') { if (lx % 6 === 3 && ly > 2 && ly < h - 3) return ly % 2 ? C.roofs[3][4] : C.roofs[3][3]; if (lx % 6 === 4 && ly > 2 && ly < h - 3) return C.conc[0]; } // rows of glass skylights
    if (lx === 3 && ly === 3) return C.shadow; if (lx === 3 && ly === 4) return R[3]; // roof hatch
    return R[pickI(4, 0.45 + (hh(wx, wy) - 0.5) * 0.35 + (vn(wx * 0.3, wy * 0.3) - 0.5) * 0.2, wx, wy)];
  }
  const along = b.ori === 'h', a = along ? lx : ly, c = along ? ly : lx, Lg = along ? w : h, Dd = along ? h : w, mid = (Dd - 1) / 2;
  if (style === 'saw') { const ph = c % 5; return ph === 0 ? C.roofs[3][4] : ph === 1 ? ramp[0] : (C.snowRoof || ramp)[pickI(5, 0.25 + ph * 0.14, wx, wy)]; } // a sawtooth roof: rows of north lights (winter: snow on the slopes)
  let l = (LIGHT_R && !along ? c > mid : c < mid) ? 0.78 : 0.34; // (the moonrise: a roof whose ridge runs up the screen is lit on its right slope)
  if (Math.abs(c - mid) < 0.6) l = 0.95;
  if (style === 'hip') { const e = Math.min(c, Dd - 1 - c); if (a < e) l = LIGHT_R && along ? 0.22 : 0.62; else if (Lg - 1 - a < e) l = LIGHT_R && along ? 0.62 : 0.22; }
  if (a % 3 === 0) l -= 0.08;
  const ch = 2 + ((hh(b.seed, 9) * Math.max(1, Lg - 5)) | 0);
  if (!b.church && Math.abs(c - (mid - 2)) < 1 && (a === ch || a === ch + 1)) return a === ch ? C.side[2] : C.shadow; // chimney
  if (C.snowRoof && !(b.dmg && vn(wx * 0.5, wy * 0.5) < 0.5) && vn(wx * 0.22 + (b.seed & 63), wy * 0.3) < 0.8) return C.snowRoof[pickI(5, l, wx, wy)]; // winter: snow on both slopes, the shaded one blue-grey; tiles show where it slid off or a shell broke it
  return ramp[pickI(5, l, wx, wy)];
}
// a round building's pixel: a copper dome with ribs and a lantern, a gas holder inside its guide frame, or a column with a gilded figure
function roundPix(b, x, y) {
  const dx = x + 0.5 - b.acx, dy = y + 0.5 - b.acy, rr = Math.hypot(dx, dy), e = rr / b.r, an = Math.atan2(dy, dx), light = ((LIGHT_R ? dx : -dx) + dy) / b.r; // lit from the upper left (the moonrise: the upper right)
  if (b.t === 'monument') { if (rr < 1.3) return C.fire[0]; if (rr < 1.9) return C.fire[1]; return e > 0.86 ? C.shadow : C.side[light > 0 ? 2 : 1]; }
  if (b.part === 'pavilion' || (b.part === 'dome' && C === C_DESERT)) { if (e > 0.88) return C.shadow; if (rr < 1.2) return C.lit; return C.dome[pickI(5, domeLit(dx / b.r, dy / b.r, e), x, y)]; } // a white dome (a pier pavilion; in the desert any dome)
  if (b.part === 'pillbox') { if (e > 0.88) return C.shadow; const toward = (b.sea < 0 ? -dy : dy) / b.r; if (e > 0.62 && toward > 0.3 && Math.abs(dx) < b.r * 0.7) return C.shadow; return C.conc[pickI(4, 0.6 - e * 0.25 + light * 0.3, x, y)]; } // a pillbox: slits towards the sea
  if (b.part === 'tobruk') return e > 0.85 ? C.shadow : e > 0.45 ? C.conc[pickI(4, 0.55 + light * 0.3, x, y)] : C.char[0]; // a Tobruk pit: a ring of concrete round the open hole
  if (b.part === 'radar') { if (e > 0.92) return C.shadow; return ((((an / 6.283 + 1) * 10) % 1) < 0.18 || Math.abs(e - 0.55) < 0.07) ? C.conc[0] : C.side[pickI(3, 0.5 + light * 0.35 - e * 0.2, x, y)]; } // a Wurzburg dish: ribs and a ring
  if (b.part === 'lighthouse') { if (e > 0.9) return C.shadow; if (rr < 1.1) return C.lit; const band = Math.floor(e * 4) % 2; return band ? (b.red ? C.fire[2] : C.field.crop[2]) : C.side[2]; } // a lighthouse: lantern, bands
  if (b.part === 'cooling') { if (e > 0.94) return C.shadow; if (e > 0.78) return C.conc[pickI(4, 0.55 + light * 0.5, x, y)]; if (e > 0.72) return C.shadow; return SMOKE[pickI(4, 0.1 + (vn(x * 0.35, y * 0.35) - 0.5) * 0.5 + (1 - e) * 0.5, x, y)]; } // a cooling tower: a lit concrete rim round a shaft full of steam // a cooling tower: a lit concrete rim, the dark shaft inside
  if (b.part === 'tank') { if (e > 0.88) return C.shadow; if (rr < 1.1) return C.conc[0]; return C.side[pickI(3, 0.6 - e * 0.25 + light * 0.4 - (Math.abs(e - 0.6) < 0.06 ? 0.3 : 0) - (b.dmg ? (hh(x, y) < 0.3 ? 0.4 : 0) : 0), x, y)]; } // an oil tank: a light steel roof with a ring seam and a vent
  if (b.part === 'chimney') return e > 0.55 ? C.roofs[1][pickI(5, 0.45 + light * 0.3, x, y)] : C.shadow; // a brick stack, black inside
  if (b.part === 'watertower') { if (rr < 1.2) return C.conc[3]; if (e > 0.88) return C.shadow; if (C === C_DESERT) return C.wash[1][clamp(Math.round(2.6 - e * 1.4 + light * 0.9), 0, 3)]; return C.roofs[0][pickI(5, 0.6 - e * 0.3 + light * 0.35 - ((((an / 6.283 + 1) * 12) % 1) < 0.15 ? 0.2 : 0), x, y)]; } // a conical tiled roof on a brick drum
  if (b.part === 'gasometer') {
    if (e > 0.86) return (((an / 6.283 + 1) * 14) | 0) % 2 ? C.conc[0] : C.shadow; // the guide frame: posts round a dark ring
    if (b.dmg === 1 && Math.hypot(dx - b.r * 0.25, dy + b.r * 0.2) < 2.2) return C.shadow;
    const seam = Math.abs(((an / 6.283 + 1) * 10) % 1 - 0.5) > 0.45 && e > 0.3, ring = Math.abs(e - 0.55) < 0.06;
    return C.roofs[3][pickI(5, 0.55 - e * 0.25 + light * 0.25 - (seam || ring ? 0.22 : 0), x, y)]; }
  if (rr < 1.6) return C.conc[3]; if (rr < 2.4) return C.roofs[5][1]; // the lantern on top
  if (e > 0.9) return C.shadow; // the dome's drum casts a dark rim
  if (b.dmg === 1) { const hr = Math.hypot(dx - b.r * 0.3, dy + b.r * 0.25); if (hr < b.r * 0.18) return ((x + y) & 1) ? C.beam : C.shadow; if (hr < b.r * 0.26) return C.char[1]; }
  const rib = Math.abs(((an / 6.283 + 1) * 16) % 1 - 0.5) > 0.42 && e > 0.3;
  return C.roofs[5][pickI(5, 0.8 - e * 0.4 + light * 0.35 - (rib ? 0.3 : 0), x, y)];
}
// Hedge softening (the Enigma look's field edges): HEDGE_SOFT is the strength 0 to 1 (0 = the classic hard hedge). A normal field's hedge is
// mixed toward a soft tone (its own crop and the grass) with weight hedgeW * T; a quarter of the fields stay prominent (promW * T). In a winter
// plan there are no prominent fields; snow covers most of the hedge length instead (snowGain/snowCut patches), spilling 1 px onto the field.
let HEDGE_SOFT = 0.5;
const HEDGE = { hedgeW: 0.8, prom: 0.25, promW: 0.15, snow: 0.92, spill: 0.45, snowHalf: 0.5, snowCol: [236, 240, 248], snowScale: 0.045, snowCut: 0.28, snowGain: 9 };
const mixRGB = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function parcelInner(P, edge, x, y) { // the field's own colour (stripes, furrows, crop)
  const lines = P.par ? x % 3 === 0 : y % 3 === 0, t = P.crop;
  if (t < 0.28) return C.field.wheat[pickI(5, 0.55 + edge + (lines ? -0.2 : 0) + (vn(x * 0.1, y * 0.1) - 0.5) * 0.3, x, y)];
  if (t < 0.46) return C.field.soil[pickI(4, 0.5 + edge + ((P.par ? x : y) % 2 === 0 ? 0.25 : -0.05), x, y)];
  if (t < 0.72) return C.field.crop[pickI(4, 0.5 + edge + (lines ? 0.15 : -0.1) + (vn(x * 0.08, y * 0.08) - 0.5) * 0.3, x, y)];
  return C.field.grass[pickI(5, 0.5 + edge + (vn(x * 0.08, y * 0.08) - 0.5) * 0.6, x, y)];
}
function softHedge(plan, id, P, hedge, x, y, snowOnly) { // hedge: the classic hedge colour; returns it softened (and snowed in winter)
  const T = HEDGE_SOFT, winter = !!(plan.P && plan.P.climate === 'winter'), E = HEDGE; if (T <= 0) return hedge;
  let c = hedge;
  if (!snowOnly) { const prom = !winter && h32(id * 7919 + 29, plan.parcels.length * 31 + 5) / 4294967296 < E.prom, w = (prom ? E.promW : E.hedgeW) * T;
    c = mixRGB(hedge, mixRGB(parcelInner(P, 0, x, y), C.field.grass[pickI(5, 0.45, x, y)], 0.5), w); }
  if (winter) { const s = Math.min(1, T / E.snowHalf), amt = Math.min(1, Math.max(0, (vn(x * E.snowScale + id * 3.1, y * E.snowScale + id * 1.7) - E.snowCut) * E.snowGain)); c = mixRGB(c, E.snowCol, (snowOnly ? E.spill : E.snow) * amt * s); }
  return c;
}
// a field pixel from its parcel (5c): a hedge where the field block changes, a furrow line between strips, the crop's own pattern
function parcelPix(plan, i, x, y) {
  const F = plan.F, W = plan.W, id = F[i]; if (id < 0) return C.field.grass[pickI(5, 0.5, x, y)];
  const P = plan.parcels[id], nb = j => j >= 0 && j < F.length && F[j] >= 0 && F[j] !== id ? plan.parcels[F[j]] : null;
  const a = nb(x > 0 ? i - 1 : -1), b2 = nb(i - W), c2 = nb(x < W - 1 ? i + 1 : -1), d2 = nb(i + W);
  if ([a, b2, c2, d2].some(o => o && (o.block !== P.block || plan.P.bocage))) return softHedge(plan, id, P, C.field.hedge[pickI(3, 0.4 + (hh(x, y) - 0.5) * 0.7, x, y)], x, y, false); // a hedge between field blocks (in bocage country between every field)
  if (plan.P.bocage && [nb(x > 1 ? i - 2 : -1), nb(i - 2 * W), nb(x < W - 2 ? i + 2 : -1), nb(i + 2 * W)].some(o => o)) return softHedge(plan, id, P, C.field.hedge[pickI(3, 0.62 + (hh(x, y) - 0.5) * 0.6, x, y)], x, y, false); // ... thick
  const edge = (a || b2) ? -0.22 : 0, c = parcelInner(P, edge, x, y);
  return plan.P && plan.P.climate === 'winter' && HEDGE_SOFT > 0 && (a || b2 || c2 || d2) ? softHedge(plan, id, P, c, x, y, true) : c;
}
// Paint plan rows y0 .. y0 + h - 1 into an ImageData that is W wide and h tall (screen row 0 = plan row y0 + h - 1, so north is up).
// Oil field sprites painted into the ground (Enigma Run level 2). Offsets are screen pixels from the centre, dy down the screen; put takes the plan's y
// (growing up the screen). The light comes from the upper left: shadows run down and to the right.
const OIL = { steelD: HX(['#2b3037'])[0], steel: HX(['#59606a'])[0], steelL: HX(['#9aa3ad'])[0], rust: HX(['#8c5a3a'])[0], rustL: HX(['#b87a4a'])[0], oil: HX(['#17120e'])[0], oilEdge: HX(['#4a3a24'])[0], scorch: HX(['#3a2e22'])[0],
  fire: HX(['#f0862a'])[0], fireY: HX(['#ffd25a'])[0], fireW: HX(['#fff4c0'])[0], white: HX(['#e8e2d2'])[0], cabin: HX(['#7e8a92'])[0], cabinD: HX(['#5a6670'])[0], deck: HX(['#b3a88e'])[0], deckD: HX(['#8a7f68'])[0],
  brick: HX(['#a8452f'])[0], roof: HX(['#6f7a86'])[0], roofD: HX(['#4d5662'])[0], coal0: HX(['#2a2622'])[0], coal1: HX(['#1c1814'])[0], coal2: HX(['#34302a'])[0], clay: HX(['#7a5a38'])[0], clayD: HX(['#5e4428'])[0] };
const oilPix = (() => {
  const P = (put, cx, cy, dx, dy, c, a = 1) => put(cx + dx, cy - dy, c, a);
  const line = (put, cx, cy, x0, y0, x1, y1, c, a = 1) => { x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1); const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx - dy;
    for (let n = 0; n < 400; n++) { P(put, cx, cy, x0, y0, c, a); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 > -dy) { e -= dy; x0 += sx; } if (e2 < dx) { e += dx; y0 += sy; } } };
  const disc = (put, cx, cy, dx, dy, r, c, a = 1) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + r * 0.6) P(put, cx, cy, Math.round(dx + i), Math.round(dy + j), c, a); };
  const ring = (put, cx, cy, dx, dy, r, c, a = 1) => { for (let j = -r - 1; j <= r + 1; j++) for (let i = -r - 1; i <= r + 1; i++) { const d = Math.hypot(i, j); if (d <= r + 0.5 && d > r - 1) P(put, cx, cy, Math.round(dx + i), Math.round(dy + j), c, a); } };
  const rect = (put, cx, cy, dx, dy, w, h, c, a = 1) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) P(put, cx, cy, dx + i, dy + j, c, a); };
  // the long shadow of a tall thing: from (dx, dy) down and to the right
  const shadow = (put, cx, cy, dx, dy, len, w, a) => { for (let k = 0; k < len; k++) for (let q = 0; q < w; q++) P(put, cx, cy, dx + k, dy + (k >> 1) + q, C.shadow, a); };
  // a four-legged lattice derrick: the square base, four legs rising to a small crown square drawn higher up the screen, two cross rings, the crown block
  function derrick(put, cx, cy, sc) { const b = Math.round(6 * sc), t = Math.round(2 * sc + 1), H = Math.round(7 * sc + 2);
    shadow(put, cx, cy, 4, 1, Math.round(16 * sc), 3, 0.33);
    const B = [[-b, b], [b, b], [b, -b + 2], [-b, -b + 2]], T = B.map(([a, c]) => [Math.sign(a) * t, -H + Math.sign(c - 1) * t]);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; line(put, cx, cy, B[i][0], B[i][1], B[j][0], B[j][1], OIL.steelD); }
    for (let i = 0; i < 4; i++) line(put, cx, cy, B[i][0], B[i][1], T[i][0], T[i][1], OIL.steel);
    for (const f of [0.4, 0.7]) { const M = B.map((q, i) => [q[0] + (T[i][0] - q[0]) * f, q[1] + (T[i][1] - q[1]) * f]); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; line(put, cx, cy, M[i][0], M[i][1], M[j][0], M[j][1], OIL.steelL); } }
    line(put, cx, cy, B[0][0], B[0][1], B[2][0], B[2][1], OIL.steel, 0.8); line(put, cx, cy, B[1][0], B[1][1], B[3][0], B[3][1], OIL.steel, 0.8);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; line(put, cx, cy, T[i][0], T[i][1], T[j][0], T[j][1], OIL.steelD); }
    rect(put, cx, cy, -1, -H - 1, 3, 3, OIL.steelL); P(put, cx, cy, 0, -H, OIL.rustL); rect(put, cx, cy, -1, b - 1, 3, 2, OIL.rust); }
  // a mud pit of black oil with a rim of dirt
  function pit(put, cx, cy) { for (let j = -3; j <= 3; j++) for (let i = -5; i <= 5; i++) { const d = (i / 5) ** 2 + (j / 3) ** 2; if (d <= 1) P(put, cx, cy, i, j, d > 0.72 ? OIL.oilEdge : OIL.oil, d > 0.72 ? 0.8 : 1); } }
  // a flare stack on the far side (d: +1 right, -1 left), joined to the derrick by a pipe, burning off gas, the ground scorched round its foot
  function flare(put, cx, cy, d) { const fx = d * 13, fy = 2;
    for (let k = 0; k < 18; k++) { const a = k * 0.35; disc(put, cx, cy, fx + Math.cos(a) * 3.5, fy + Math.sin(a) * 3, 1, OIL.scorch, 0.5); }
    line(put, cx, cy, d * 6, 4, fx - d * 1, 4, OIL.steel); line(put, cx, cy, fx - d, 4, fx, fy + 1, OIL.steel); shadow(put, cx, cy, fx + 1, fy - 1, 12, 1, 0.4);
    disc(put, cx, cy, fx, fy, 2, OIL.steelD); line(put, cx, cy, fx, fy - 1, fx, fy - 6, OIL.steel); // the pole
    } // (the flame is animated: plan.fires, flare)
  // an offshore rig: four legs in the sea with foam, a deck with a derrick, a helipad, a cabin, a flare boom out of one corner
  function platform(put, cx, cy) {
    rect(put, cx, cy, -5, -9, 25, 25, C.shadow, 0.3); // the deck's shadow on the water
    for (const [lx, ly] of [[-12, -12], [12, -12], [-12, 12], [12, 12]]) { disc(put, cx, cy, lx, ly, 3, C.foam, 0.55); disc(put, cx, cy, lx, ly, 2, OIL.steelD); }
    rect(put, cx, cy, -12, -12, 25, 25, OIL.deckD); rect(put, cx, cy, -11, -11, 23, 23, OIL.deck); rect(put, cx, cy, -11, -11, 23, 1, C.conc[1], 0.9); line(put, cx, cy, -12, -12, 12, -12, OIL.steelD); line(put, cx, cy, -12, 12, 12, 12, OIL.steelD);
    ring(put, cx, cy, 5, 5, 4, OIL.white, 0.9); rect(put, cx, cy, 3, 5, 5, 1, OIL.white, 0.9); rect(put, cx, cy, 3, 3, 1, 5, OIL.white, 0.9); rect(put, cx, cy, 7, 3, 1, 5, OIL.white, 0.9); // the helipad
    rect(put, cx, cy, -8, 5, 6, 5, OIL.cabin); rect(put, cx, cy, -8, 5, 6, 1, OIL.cabinD); rect(put, cx, cy, -7, 6, 4, 1, OIL.white, 0.8); rect(put, cx, cy, -9, -8, 5, 4, OIL.rust); // a cabin, a store
    derrick(put, cx, cy, 0.9);
    line(put, cx, cy, 12, -12, 20, -18, OIL.steel); line(put, cx, cy, 11, -11, 19, -17, OIL.steelD); P(put, cx, cy, 20, -18, OIL.steelD); } // (the flame is animated: plan.fires, flare)
  // a round tank seen from above: its shadow, the shell, a lid with a ring and a vent
  const tank = (put, cx, cy, dx, dy, r) => { shadow(put, cx, cy, dx + r - 1, dy + 1, r * 2, 2, 0.3); disc(put, cx, cy, dx, dy, r, OIL.deckD); disc(put, cx, cy, dx - 1, dy - 1, r - 1, OIL.deck); ring(put, cx, cy, dx, dy, r - 2, OIL.steel, 0.6); P(put, cx, cy, dx + 1, dy + 1, OIL.steelD); };
  // a brick chimney: its long shadow, a round brick top with a white band and the dark flue
  const chimney = (put, cx, cy, dx, dy, r, len) => { shadow(put, cx, cy, dx + 1, dy, len, 2, 0.32); disc(put, cx, cy, dx, dy, r + 1, OIL.deckD); disc(put, cx, cy, dx, dy, r, OIL.brick); disc(put, cx, cy, dx, dy, Math.max(1, r - 1), OIL.white); P(put, cx, cy, dx, dy, OIL.steelD); ring(put, cx, cy, dx, dy, r + 1, OIL.deckD, 0.6); };
  // a long roof of corrugated sheet
  const hall = (put, cx, cy, dx, dy, w, h) => { shadow(put, cx, cy, dx + w, dy + 1, 4, h - 1, 0.28); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) P(put, cx, cy, dx + i, dy + j, i % 3 === 0 ? OIL.roofD : OIL.roof); for (let i = 0; i < w; i++) { P(put, cx, cy, dx + i, dy, OIL.steelD, 0.5); P(put, cx, cy, dx + i, dy + h - 1, OIL.steelD, 0.5); } for (let j = 0; j < h; j++) { P(put, cx, cy, dx, dy + j, OIL.steelD, 0.5); P(put, cx, cy, dx + w - 1, dy + j, OIL.steelD, 0.5); } };
  const heap = (put, cx, cy, dx, dy, rx, ry, dark) => { for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) { const d = (i / rx) ** 2 + (j / ry) ** 2; if (d <= 1) P(put, cx, cy, dx + i, dy + j, d < 0.35 ? dark[0] : d < 0.7 ? dark[1] : dark[2]); } };
  // a refinery, 44 x 40 about its centre: two fractionating columns and three tanks joined by a pipe rack, a flare, and a brick chimney
  function refinery(put, cx, cy) { const o = (X, Y) => [X - 22, Y - 20];
    for (const [X, Y, r] of [[8, 30, 5], [20, 32, 5], [32, 32, 4]]) tank(put, cx, cy, ...o(X, Y), r);
    for (const [X, Y] of [[12, 12], [20, 10]]) { const [dx, dy] = o(X, Y); shadow(put, cx, cy, dx + 1, dy, 18, 3, 0.3); disc(put, cx, cy, dx, dy, 3, OIL.steelD); disc(put, cx, cy, dx - 1, dy - 1, 2, OIL.steelL); ring(put, cx, cy, dx, dy, 3, OIL.steel, 0.6); }
    const q = (X, Y) => o(X, Y); line(put, cx, cy, ...q(12, 16), ...q(12, 23), OIL.steel); line(put, cx, cy, ...q(12, 23), ...q(8, 25), OIL.steel); line(put, cx, cy, ...q(20, 14), ...q(20, 26), OIL.steel);
    for (let i = 0; i < 6; i++) rect(put, cx, cy, ...q(4 + i * 6, 20), 1, 2, OIL.steelD); line(put, cx, cy, ...q(4, 20), ...q(38, 20), OIL.rust); line(put, cx, cy, ...q(4, 21), ...q(38, 21), OIL.rust); // the rack
    { const [fx, fy] = o(36, 14); line(put, cx, cy, fx, fy - 1, fx, fy - 6, OIL.steel); shadow(put, cx, cy, fx + 1, fy - 1, 9, 1, 0.38); disc(put, cx, cy, fx, fy, 2, OIL.steelD); }
    const [kx, ky] = o(4, 8); chimney(put, cx, cy, kx, ky, 2, 18); }
  // a brickworks, 46 x 44 about its centre: a coal heap and a clay pit, two kiln halls, a chimney at the end of each, a hut
  function brickworks(put, cx, cy) { const o = (X, Y) => [X - 23, Y - 22];
    heap(put, cx, cy, ...o(10, 10), 6, 4, [OIL.coal0, OIL.coal1, OIL.coal2]); for (let j = -3; j <= 3; j++) for (let i = -6; i <= 6; i++) { const d = (i / 6) ** 2 + (j / 3) ** 2; if (d <= 1) { const [dx, dy] = o(26, 10); P(put, cx, cy, dx + i, dy + j, d > 0.7 ? OIL.clay : OIL.clayD, 1); } }
    hall(put, cx, cy, ...o(4, 22), 26, 8); hall(put, cx, cy, ...o(4, 33), 26, 7);
    chimney(put, cx, cy, ...o(36, 26), 2, 24); chimney(put, cx, cy, ...o(36, 36), 2, 20);
    { const [hx, hy] = o(36, 4); shadow(put, cx, cy, hx + 8, hy + 1, 3, 3, 0.28); rect(put, cx, cy, hx, hy, 8, 4, OIL.cabin); rect(put, cx, cy, hx, hy, 8, 1, OIL.cabinD); rect(put, cx, cy, hx + 1, hy + 1, 5, 1, OIL.white, 0.8); } }
  return { derrick, pit, flare, platform, refinery, brickworks };
})();
/* The moon's cast shadows (params.shadows, the first loop's level 3): every building throws a shadow away from the moon (upper right on the screen: down and to the left), a mask of strengths 1 to 255 over the plan's cells that paint() darkens the ground by. Buildings paint over their own and their neighbours' shadows (a mask is only read for a cell that is not a building) and the sea and rivers take none. Only the footprint's edge is swept along the shadow, one cell at a time, so the area is filled without a cost per cell of the roof. Plan rows grow upward on the screen: the shadow runs to lower x and lower y. */
function castShadows(plan) {
  const { W, L, K: Kr } = plan, mask = new Uint8Array(W * L), dx = -0.8, dy = -0.55;
  for (const it of plan.items) { if (it.gone || !(it.w > 1) || !(it.h > 1)) continue;
    const hgt = Math.min(20, 1.4 * (it.part === 'chimney' ? 14 : it.part === 'cooling' ? 12 : it.part === 'tank' ? 7 : it.part === 'casemate' || it.part === 'atwall' || it.part === 'tobruk' || it.part === 'pillbox' ? 3 : (it.roof || 2) * 1.4 + 3)), n = Math.ceil(hgt), x0 = it.x0, x1 = it.x0 + it.w - 1, y0 = it.y0, y1 = it.y0 + it.h - 1;
    for (let t = 1; t <= n; t++) { const sv = Math.round(255 * (1 - 0.4 * t / n)), ox = Math.round(dx * t), oy = Math.round(dy * t);
      const mark = (x, y) => { x += ox; y += oy; if (x < 0 || x >= W || y < 0 || y >= L) return; const i = y * W + x, k = Kr[i]; if (k === K.BLDG || k === K.SEA || k === K.WATER || k === K.RIVER) return; if (mask[i] < sv) mask[i] = sv; };
      for (let x = x0; x <= x1; x++) { mark(x, y0); mark(x, y1); } for (let y = y0; y <= y1; y++) { mark(x0, y); mark(x1, y); } } }
  const spot = (cx, cy, r, v) => { for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) { if (xx * xx + yy * yy > r * r) continue; const x = Math.round(cx + xx), y = Math.round(cy + yy); if (x < 0 || x >= W || y < 0 || y >= L) continue; const i = y * W + x, k = Kr[i]; if (k === K.BLDG || k === K.SEA || k === K.WATER || k === K.RIVER) continue; if (mask[i] < v) mask[i] = v; } };
  for (const t of plan.trees || []) { if (t.palm || t.bare) continue; spot(t.x - 2, t.y - 2, t.scrub ? 2 : t.r, 150); } /* a tree's shadow: its crown's disc, two cells to the lower left (the first pass's went to the lower right) */
  for (const p of plan.pylons || []) if (p.ok) for (let d = -3; d <= 3; d++) spot(p.x - d - 2, p.y + d - 2, 1, 120);
  plan.shadowMask = mask;
}
// Buffer stops (once per plan, from the railway's mask): wherever a pair of rails (3 to 6 px apart) ends with nothing of the track in the next
// four rows on, short of the plan's own ends (the line runs on into the host's ground there), a tunnel's portal (the line runs on underground) and the
// buffer stops already drawn (the yard's siding, the airfield's fence). Each { x: the track's middle, y: its last row, dir: the way it was going }.
function bufferStops(plan) {
  if (plan.bufs) return plan.bufs; const out = plan.bufs = [], RM = plan.RM; if (!RM) return out; const { W, L } = plan, r2 = (x, y) => x >= 0 && x < W && y >= 0 && y < L && RM[y * W + x] === 2;
  const known = [...(plan.tunnels || []).map(t => ({ x: t.x, y: t.y, r: 14 })), ...(plan.perimeter ? plan.perimeter.stops.map(b => ({ x: (b.x0 + b.x1) / 2, y: b.y, r: 8 })) : []), ...(plan.yard && plan.yard.buffer ? [{ x: plan.yard.buffer.x, y: plan.yard.buffer.y, r: 8 }] : [])];
  const near = (x, y) => known.some(k => Math.abs(k.x - x) <= k.r && Math.abs(k.y - y) <= k.r) || out.some(b => Math.abs(b.x - x) <= 5 && Math.abs(b.y - y) <= 4);
  for (let y = 8; y < L - 8; y++) for (let x = 0; x < W; x++) { if (!r2(x, y) || r2(x - 1, y)) continue; // the left edge of a rail run in this row
    let x2 = -1; for (let d = 3; d <= 6 && x2 < 0; d++) if (r2(x + d, y) && !r2(x + d - 1, y)) x2 = x + d; if (x2 < 0) continue; let xr = x2; while (r2(xr + 1, y)) xr++; // its partner rail, 3 to 6 px on
    if (xr - x > 9) continue;
    for (const dir of [1, -1]) { let on = false; for (let k = 1; k <= 4 && !on; k++) for (let q = x - 2; q <= xr + 2 && !on; q++) if (r2(q, y + dir * k)) on = true; if (on) continue; // the track goes on (also past a row or two laid across it)
      let back = 0; for (let k = 1; k <= 6; k++) { let any = false; for (let q = x - 3; q <= xr + 3 && !any; q++) if (r2(q, y - dir * k)) any = true; if (any) back++; } if (back < 6) continue; // (a real track behind it, not a stray pixel)
      const xc = Math.round((x + xr) / 2); if (!near(xc, y)) out.push({ x: xc, y, dir }); } }
  return out;
}
const runwayAt = (plan, y) => { if (plan.airbases) for (const q of plan.airbases) if (y >= q.ya && y <= q.yb) return q; return plan.airbase; }; /* (the runway a RUNWAY pixel belongs to: a plan may have more than one airbase, plan.airbases, each with its rows ya to yb) */
function paint(plan, img, y0, h, opts) { // opts.railPix(x, y, m) -> [r, g, b]: its own track colours by the railway's mask; opts.seaPix(x, y, harbour, calm) -> [r, g, b]: the host's own water colour for open sea and harbour basins (the surf stays); opts.gatePix(x, y, m) -> [r, g, b]: the host's colours for the join's perimeter street (m 1) and its road (m 2, plan.GM); opts.apronPix(x, y): its own apron concrete
  const moonSh = !!plan.shadowMask; /* the moonrise: the first pass's soft shadows (all cast to the lower right, light from the upper left) are left out; castShadows' mask is the only cast shadow */
  usePalette(plan); const desert = C === C_DESERT, seaPix = opts && opts.seaPix, sandPix = opts && opts.sandPix, railPix = opts && opts.railPix, gatePix = opts && opts.gatePix, GMx = plan.GM, { W, L, K: Kr, B: Br, items } = plan, d = img.data, at = (x, y) => (y < 0 || y >= L || x < 0 || x >= W) ? -1 : y * W + x;
  const bAt = (x, y) => { const i = at(x, y); if (i < 0) return null; const k = Kr[i]; return (k === K.BLDG) && Br[i] >= 0 ? items[Br[i]] : null; };
  const streetOf = i => Br[i] <= -2 ? plan.streets[-2 - Br[i]] : null, RMx = plan.RM || new Uint8Array(W * L), mtR = plan.mtnRow;
  for (let sr = 0; sr < h; sr++) {
    const y = y0 + h - 1 - sr; if (y < 0 || y >= L) continue;
    for (let x = 0; x < W; x++) {
      const i = y * W + x, k = Kr[i]; let c, iceSh = 1;
      let mtJ = -1, mtA = 0, mtM = null; if (mtR && y < mtR.length && mtR[y] >= 0) { mtM = plan.mtn[mtR[y]]; const j = (mtM.y1 - 1 - y) * W + x; if (!mtM.keep[j]) { mtJ = j; mtA = mtM.alpha[mtM.y1 - 1 - y]; } } /* (a mountain stretch: its own colours, mountainStretches; blended into the host's in its seam rows) */
      if (mtJ >= 0 && mtA >= 1) c = [mtM.rgb[mtJ * 3], mtM.rgb[mtJ * 3 + 1], mtM.rgb[mtJ * 3 + 2]];
      else if (gatePix && GMx && GMx[i]) c = gatePix(x, y, GMx[i]); /* the gate's street and road: the host's own colours (plan 12.22) */
      else if (RMx[i] === 2 && (k === K.ROAD || k === K.STREET || k === K.WALK)) c = railPix ? railPix(x, y, 2) : C.rail[(y & 1) ? 0 : 1]; // a level crossing: the rails run through the road
      else if (plan.forestA && plan.isArena && Br[i] === -1) c = opts && opts.arenaPix ? opts.arenaPix(x, y) : k === K.WOOD ? [40, 60, 30] : k === K.ROAD ? [120, 112, 100] : k === K.FIELD ? [150, 140, 80] : k === K.RAIL ? [110, 100, 90] : [92, 120, 60]; /* the forest's boss arena: every pixel the host's own (the castle ground's grass, woods, fields, cobbled road and rails); a plain stand-in without a host */
      else if (plan.desertA && plan.isArena) c = opts && opts.arenaPix ? opts.arenaPix(x, y) : k === K.DESERT ? [214, 190, 140] : k === K.ROAD ? [150, 120, 84] : k === K.RAIL ? [110, 100, 90] : [132, 128, 74]; /* the desert's boss arena: every pixel the host's own (its scrub, sand, track and rails); a plain stand-in without a host */
      else if (plan.yardA && plan.isArena) c = opts && opts.arenaPix ? opts.arenaPix(x, y) : (x % 26 === 15 || x % 26 === 21) ? [150, 150, 160] : [96, 90, 84]; /* the city's two-train yard: the host's own yard ground; a plain stand-in without a host */
      else if (plan.sea && plan.isArena) c = opts && opts.arenaPix ? opts.arenaPix(x, y) : k === K.SEA ? [40, 84, 124] : k === K.SURF ? [220, 228, 232] : k === K.BEACH ? [214, 196, 150] : [96, 130, 70]; /* the city's sea ending: every pixel the host's own (its grass, sand, surf and sea); a plain stand-in without a host */
      else switch (k) {
        case K.BLDG: { const b = items[Br[i]]; if (!b) { c = C.shadow; break; }
          if (b.round) { c = roundPix(b, x, y); break; }
          if (b.dd && b.part === 'casemate') { /* the shore's casemate (plan 12.22, the Atlantic Wall): a bevelled concrete roof with camouflage and a periscope cupola, a wide embrasure on the sea side (the lowest rows), dug into a mound of earth on the other three sides */
            const ix = x - b.x0 - 2, iy = y - b.y0, cw = b.w - 4, ch = b.h - 3, dist = Math.max(ix < 0 ? -ix : ix >= cw ? ix - cw + 1 : 0, iy >= ch ? iy - ch + 1 : 0);
            if (dist > 0) { c = dist === 1 || hh(x, y) > 0.45 ? C.soil[pickI(3, 0.55 + (vn(x * 0.3, y * 0.3) - 0.5) * 0.5 - (ix < 0 || iy >= ch ? 0 : 0.1), x, y)] : C.grass[1]; break; }
            if (iy <= 1 && Math.abs(ix - (cw - 1) / 2) < cw * 0.27) { c = iy === 0 ? C.shadow : C.dark; break; }
            if (iy === 2 && Math.abs(ix - (cw - 1) / 2) < cw * 0.31) { c = C.conc[3]; break; }
            if (ix === 0 || iy === ch - 1) { c = C.conc[3]; break; } if (ix === cw - 1 || iy === 0) { c = C.conc[0]; break; } if (ix === 1 || iy === ch - 2) { c = C.conc[2]; break; } if (ix === cw - 2 || iy === 1) { c = C.conc[1]; break; }
            if (Math.abs(ix - (cw - 1) / 2) < 1.5 && Math.abs(iy - ch * 0.62) < 1.5) { c = (ix + iy) % 2 ? C.shadow : C.conc[0]; break; }
            const nz = vn(x * 0.32 + (b.seed % 97), y * 0.32); c = nz > 0.6 ? C.field.hedge[1] : nz < 0.28 ? C.field.hedge[0] : C.conc[pickI(3, 0.45 + (vn(x * 0.3, y * 0.3) - 0.5) * 0.5, x, y)]; break; }
          if (b.part === 'casemate' || b.part === 'atwall') { const lx = x - b.x0, ly = y - b.y0, edge = lx === 0 || ly === 0 || lx === b.w - 1 || ly === b.h - 1, seaRow = b.seaX ? (b.seaX > 0 ? lx >= b.w - 2 : lx <= 1) : b.sea < 0 ? ly <= 1 : ly >= b.h - 2; // concrete, camouflage, the embrasure on the sea side
            c = b.part === 'casemate' && seaRow && (b.seaX ? Math.abs(ly - b.h / 2 + 0.5) < b.h * 0.3 : Math.abs(lx - b.w / 2 + 0.5) < b.w * 0.3) ? C.shadow : edge ? C.shadow : C.conc[pickI(4, 0.5 + (vn(x * 0.3, y * 0.3) - 0.5) * 0.7 - (lx === 1 || ly === b.h - 2 ? -0.15 : 0), x, y)];
            if (b.part === 'casemate' && !edge && vn(x * 0.2 + 9, y * 0.2) > 0.68) c = C.field.hedge[1]; break; }
          if (b.part === 'fort') { const lx = x - b.x0, ly = y - b.y0, t = b.outer === 'S' ? ly : b.outer === 'N' ? b.h - 1 - ly : b.outer === 'W' ? lx : b.w - 1 - lx; // a fort's wall: battlements on its outer edge, dressed stone, the inner face in shadow
            c = t === 0 ? (((x + y) >> 1) % 2 === 0 ? C.stone[3] : C.stone[0]) : t >= 5 ? C.stone[0] : (y + (x >> 1)) % 3 === 0 ? C.stone[1] : t < 3 ? C.stone[3] : C.stone[2]; break; }
          if (b.part === 'eshed') { const lx = x - b.x0, ly = y - b.y0; c = lx === 0 || ly === 0 || lx === b.w - 1 || ly === b.h - 1 ? C.wash[1][0] : lx === 1 || ly === b.h - 2 ? C.wash[1][3] : (ly % 8 === 4 && lx > 3 && lx < b.w - 4) ? C.hatch : C.wash[1][2]; break; } // an engine shed: a long flat roof with smoke vents
          if (b.part === 'tent') { const lx = x - b.x0, ly = y - b.y0, CV = C.canvas || C_DESERT.canvas; c = lx === 0 || ly === 0 || lx === b.w - 1 || ly === b.h - 1 ? CV[0] : ly === (b.h >> 1) ? CV[3] : ly < (b.h >> 1) ? CV[2] : CV[1]; break; } /* (a palette without canvas colours, the city's: the desert's) */ // a tent: a ridge, the two sides of the canvas
          if (b.part === 'tenthangar') { const lx = x - b.x0, ly = y - b.y0; c = lx === 0 || lx === b.w - 1 ? C.canvas[0] : ly % 6 === 0 ? C.canvas[0] : lx === 1 ? C.canvas[3] : (lx >> 1) & 1 ? C.canvas[1] : C.canvas[2]; if (ly < 2 && Math.abs(lx - b.w / 2) < 8) c = C.hatch; break; } // a canvas hangar on hoops, its door to the taxiway
          if (b.part === 'hut') { const lx = x - b.x0, ly = y - b.y0; c = lx === 0 || lx === b.w - 1 || ly === 0 || ly === b.h - 1 ? C.shadow : ly % 2 === 0 ? [C.fire[2], C.water[1], C.crane[0]][b.stripe] : C.foam; break; } // a bathing hut: a striped canvas roof
          if (b.part === 'bunker') { const lx = x - b.x0, ly = y - b.y0, edge = lx === 0 || ly === 0 || lx === b.w - 1 || ly === b.h - 1; // a U-boat bunker: a metres-thick concrete roof, beams, camouflage
            c = edge ? C.shadow : (lx % 7 === 0 || ly % 9 === 0) ? C.conc[1] : C.conc[pickI(4, 0.55 + (vn(x * 0.12, y * 0.12) - 0.5) * 0.5 - (b.dmg && hh(x >> 1, y >> 1) < 0.08 ? 0.5 : 0), x, y)]; break; }
          if (b.part === 'shed') { const lx = x - b.x0, u = (lx + 0.5) / b.w, arch = 1 - (2 * u - 1) ** 2; // the train shed: an arched glass roof on iron ribs, the tracks showing through
            c = lx === 0 || lx === b.w - 1 || y === b.y0 || y === b.y0 + b.h - 1 ? C.shadow : (y - b.y0) % 4 === 0 ? C.conc[0] : C.roofs[3][pickI(5, 0.25 + arch * 0.55 - (RMx[i] === 2 ? 0.2 : 0) + (b.dmg && hh(x >> 1, y >> 1) < 0.12 ? -0.5 : 0), x, y)]; break; }
          if (b.church && b.church.dome) { c = domedHallPix(b, x, y); break; } // in the desert: a whitewashed domed hall
          if (b.part === 'apse') { const rr = Math.hypot(x + 0.5 - b.acx, y + 0.5 - b.acy); c = C.roofs[5][pickI(5, rr > b.r - 1 ? 0 : 0.8 - (x - b.x0) / (b.w * 1.4), x, y)]; break; }
          if (b.part === 'tower') { const lx = x - b.x0, ly = b.y0 + b.h - 1 - y; c = (lx === 0 || ly === 0 || lx === b.w - 1 || ly === b.h - 1) ? C.roofs[5][0] : C.roofs[5][pickI(5, 0.3 + 0.5 * (1 - Math.max(Math.abs(lx - b.w / 2), Math.abs(ly - b.h / 2)) / (b.w / 2)), x, y)]; break; }
          const ramp = b.church ? C.roofs[5] : C.roofs[b.roof || 0], lx = x - b.x0, ly = b.y0 + b.h - 1 - y;
          // a roof joins its neighbour in the same row: no outline on that side, a soft party-wall seam instead
          const join = (xx, yy) => { const o = at(xx, yy); if (o < 0 || Kr[o] !== K.BLDG) return false; const n = items[Br[o]]; return n && n !== b && n.run === b.run && n.ori === b.ori && n.dmg < 2 && b.dmg < 2; };
          const jl = lx === 0 && join(x - 1, y), jr = lx === b.w - 1 && join(x + 1, y), jt = ly === 0 && join(x, y + 1), jb = ly === b.h - 1 && join(x, y - 1);
          if (jl || jr || jt || jb) { const bb = { w: b.w + 2, h: b.h + 2, ori: b.ori, style: b.style === 'hip' ? 'gable' : b.style, seed: b.seed, church: true }; c = roofPix(lx + 1, ly + 1, bb, ramp, x, y); if (jl || jt) c = [c[0] * 0.82 | 0, c[1] * 0.82 | 0, c[2] * 0.82 | 0]; }
          else c = roofPix(lx, ly, b, ramp, x, y);
          const along = b.ori === 'h' ? lx : ly;
          if (b.dmg === 1 && lx > 0 && ly > 0 && lx < b.w - 1 && ly < b.h - 1) { // a shell hole: rafters across a dark opening, scorched tiles around it
            const hx = 1.5 + hh(b.seed, 1) * (b.w - 3), hy = 1.5 + hh(b.seed, 2) * (b.h - 3), rr = Math.hypot(lx - hx, ly - hy), rh = 1.5 + hh(b.seed, 3) * 1.6;
            if (rr < rh) c = along % 2 === 0 ? C.beam : C.shadow; else if (rr < rh + 1.5 && hh(x, y) < 0.8) c = [c[0] * 0.5 | 0, c[1] * 0.42 | 0, c[2] * 0.4 | 0]; }
          if (b.dmg === 2) { // the standing part of a half-collapsed roof: torn tiles and rafter stubs along the break
            const near = inCut(b, b.ori === 'h' ? lx - (b.cut.end ? -1 : 1) : lx, b.ori === 'h' ? ly : ly - (b.cut.end ? -1 : 1));
            if (near) c = hh(x, y) < 0.45 ? C.beam : hh(x + 9, y) < 0.5 ? C.shadow : [c[0] * 0.6 | 0, c[1] * 0.5 | 0, c[2] * 0.5 | 0]; }
          if (b.dmg === 3) { // a gutted shell: the tops of the walls, lit on the upper and left sides, with breaches
            c = hh(x * 5, y * 3) < 0.1 ? C.shadow : (ly === 0 || lx === 0) ? C.conc[3] : C.conc[1]; }
          break; }
        case K.RUBBLE: { const b = Br[i] >= 0 ? items[Br[i]] : null;
          if (b && b.dmg === 3) { // inside a gutted shell: charred floor, rubble heaps, the stub of an inner wall, fallen beams
            const lx = x - b.x0, ly = b.y0 + b.h - 1 - y, n = vn(x * 0.35 + b.id, y * 0.35);
            const wall = (b.ori === 'h' ? lx === (b.w >> 1) : ly === (b.h >> 1)) && hh(x, y) < 0.7, beam = Math.abs(((lx - ly * 0.7 + hh(b.seed, 4) * 6) % 6 + 6) % 6) < 0.7 && hh(x >> 1, y) < 0.75;
            c = wall ? C.conc[2] : beam ? C.beam : n > 0.56 ? C.rubble[pickI(5, 0.35 + (n - 0.56) * 2.2, x, y)] : C.char[pickI(3, 0.45 + (hh(x, y) - 0.5) * 0.7, x, y)];
          } else if (b && b.dmg === 2) { // the fallen end of a roof: debris with broken rafters
            c = hh(x, y) < 0.14 ? C.beam : hh(x * 3, y * 5) < 0.12 ? (b.wash !== undefined ? C.wash[b.wash][3] : C.roofs[b.roof || 0][2]) : C.rubble[pickI(5, 0.25 + vn(x * 0.4, y * 0.4) * 0.6, x, y)];
          } else if (b && b.dmg === 4) { // a mound: highest in the middle, lit from the upper left, roof-tile shards, a chimney stub still standing
            const mx = b.x0 + b.w / 2, my = b.y0 + b.h / 2, dx = (x + 0.5 - mx) / (b.w / 2 + 3), dy = (y + 0.5 - my) / (b.h / 2 + 3), hgt = Math.max(0, 1 - dx * dx - dy * dy);
            const sx = Math.round(b.x0 + 1 + hh(b.seed, 11) * Math.max(0, b.w - 4)), sy = Math.round(b.y0 + 1 + hh(b.seed, 12) * Math.max(0, b.h - 4));
            if ((x === sx || x === sx + 1) && (y === sy || y === sy + 1)) { c = x === sx ? C.facade[1][2] : C.facade[1][1]; break; }
            if (x === sx + 2 && (y === sy || y === sy - 1)) { c = C.shadow; break; }
            const lit = 0.28 + hgt * 0.42 + (-dx * 0.35 + dy * 0.35) * (0.4 + hgt) + (vn(x * 0.45, y * 0.45) - 0.5) * 0.28; // the lower right side is in shade
            c = hh(x * 3, y * 7) < 0.05 ? (b.wash !== undefined ? C.wash[b.wash][3] : C.roofs[b.roof || 0][pickI(5, 0.25 + hh(x, y) * 0.4, x, y)]) : C.rubble[pickI(5, lit, x, y)];
          } else { const n = vn(x * 0.25, y * 0.25); c = C.rubble[pickI(5, n * 0.9 + (hh(x, y) - 0.5) * 0.35, x, y)]; }
          break; }
        case K.ROAD: { const st = streetOf(i), rb = plan.roadBlend; if (st && st.gravel) { c = C.gravel[pickI(3, 0.55 + (hh(x, y) - 0.5) * 0.6 + (vn(x * 0.3, y * 0.3) - 0.5) * 0.3, x, y)]; break; } // a gravel forest road
          if (rb && st && st.cls === 'arterial' && st.axis === 'v' && y >= rb[0] && y <= rb[1]) { const dirtHere = (vn(x * 0.35, y * 0.14) * 0.6 + hh(x, y) * 0.4) < smooth(rb[0], rb[1], y); /* where the port's road leaves the town it wears through to the desert track, in patches */
            if (dirtHere) { const rut = Math.abs(Math.abs(x + 0.5 - plan.mx[y]) - plan.aw[y] / 4) < 0.8; c = rut ? C.dirt[0] : C.dirt[pickI(4, 0.55 + (hh(x, y) - 0.5) * 0.5, x, y)]; } else c = C.asph[pickI(4, 0.5 + (vn(x * 0.25, y * 0.25) - 0.5) * 0.4, x, y)]; break; }
          if (st && st.dirt) { const rut = st.axis === 'h' ? Math.abs(Math.abs(y + 0.5 - st.yc - 0.5) - st.w / 4) < 0.8 : Math.abs(Math.abs(x + 0.5 - plan.mx[y]) - plan.aw[y] / 4) < 0.8; c = rut ? C.dirt[0] : C.dirt[pickI(4, 0.55 + (hh(x, y) - 0.5) * 0.5, x, y)]; break; } // a desert track: packed dirt, two ruts
          if (C.snowRoof) { c = snowRoadPix(plan, i, x, y, st); break; } // winter: ploughed, snow banked along the edges
          c = C.asph[pickI(4, 0.5 + (vn(x * 0.25, y * 0.25) - 0.5) * 0.4, x, y)]; break; }
        case K.STREET: { const st = streetOf(i); if (st && st.old) { c = C.sett[pickI(4, 0.55 + ((x + (y >> 1)) % 3 === 0 ? -0.3 : 0.08) + (hh(x, y) - 0.5) * 0.35, x, y)]; break; } } // the old town's light setts
          c = C.cobble[pickI(4, 0.45 + (((x >> 1) + (y >> 1)) & 1 ? 0.1 : -0.06) + (hh(x, y) - 0.5) * 0.3, x, y)]; break;
        case K.WALK: c = C.side[pickI(3, 0.55 + (hh(x, y) - 0.5) * 0.4, x, y)]; break;
        case K.PLAZA: if (Br[i] === -96 || Br[i] === -97) { c = jumpPix(plan, x, y, Br[i]); break; } // a ski jump's snow
          if (Br[i] === -5) { const ed = [at(x - 1, y), at(x + 1, y)].some(j => j >= 0 && Kr[j] !== K.PLAZA && Kr[j] !== K.BLDG); c = ed ? C.conc[3] : C.pave[pickI(4, 0.55 + (hh(x, y) - 0.5) * 0.25, x, y)]; break; } // a platform, its edge lighter
          if (Br[i] === -4) { const st = plan.stars.reduce((a, o) => Math.abs(o.y - y) < Math.abs(a.y - y) ? o : a), r = Math.hypot(x + 0.5 - st.x, y + 0.5 - st.y); // the roundabout's lawn with a ring of flowers and a stone kerb
            c = r > st.ri - 1 ? C.side[2] : Math.abs(r - st.ri + 2.6) < 0.7 ? C.fruit[(x + y) & 1] : r < 3.6 ? C.pave[2] : C.grass[pickI(4, 0.6 + (hh(x, y) - 0.5) * 0.3, x, y)]; break; }
          c = C.pave[pickI(4, 0.5 + ((((x >> 2) + (y >> 2)) & 1) ? 0.15 : -0.1), x, y)]; break;
        case K.WATER: if (Br[i] === -17 || Br[i] === -18) { c = lakePix(plan, x, y, i, at, Br[i] === -18); break; } /* a forest lake */
          if (C.snowRoof && Br[i] !== -16) { const ed = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].some(j => j >= 0 && Kr[j] !== K.WATER); c = ed ? C.field.hedge[2] : C.ice[pickI(6, 0.55 + (vn(x * 0.12, y * 0.2) - 0.5) * 0.5, x, y)]; break; } // winter: a frozen pond, reeds round it
          if (Br[i] === -16) { const ed = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].some(j => j >= 0 && Kr[j] !== K.WATER); c = ed ? C.pool[6] : C.pool[pickI(7, 0.35 + Math.sin(x * 0.5 + y) * 0.06, x, y)]; break; } // an oasis pool
          if (Br[i] === -7) { const ed = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].some(j => j >= 0 && Kr[j] !== K.WATER); c = ed ? C.field.hedge[2] : C.river[pickI(6, 0.35 + Math.sin(x * 0.5 + y) * 0.08, x, y)]; break; } // the pond, reeds round its edge
          c = C.water[pickI(3, 0.5 + Math.sin(x * 0.7 + y * 0.4) * 0.25, x, y)]; break;
        case K.FRONT: { const b = Br[i] >= 0 ? items[Br[i]] : null; c = b && b.t === 'house' ? C.grass[pickI(4, 0.55 + (vn(x * 0.15, y * 0.15) - 0.5) * 0.4, x, y)] : C.pave[pickI(4, 0.35 + (hh(x, y) - 0.5) * 0.3, x, y)]; break; }
        case K.GARDEN: { const o = Br[i];
          if ((x > 0 && Kr[i - 1] === K.FIELD) || (x < W - 1 && Kr[i + 1] === K.FIELD) || (y > 0 && Kr[i - W] === K.FIELD) || (y < L - 1 && Kr[i + W] === K.FIELD)) { c = C.field.hedge[pickI(3, 0.55 + (hh(x, y) - 0.5) * 0.7, x, y)]; break; } // the hedge along the village edge
          if ((x > 0 && Kr[i - 1] === K.ORCHARD) || (x < W - 1 && Kr[i + 1] === K.ORCHARD) || (y > 0 && Kr[i - W] === K.ORCHARD) || (y < L - 1 && Kr[i + W] === K.ORCHARD)) { c = C.fence; break; } /* the garden fence onto the orchard */
          if (o >= 0 && ((x > 0 && Br[i - 1] !== o && Kr[i - 1] === K.GARDEN) || (y > 0 && Br[i - W] !== o && Kr[i - W] === K.GARDEN))) { c = C.fence; break; }
          const bed = o >= 0 && hh(o, 5) < 0.35 && ((x + (o & 3)) % 9 < 4) && ((y + o) % 11 < 5); c = bed ? C.soil[pickI(3, y % 2 ? 0.3 : 0.7, x, y)] : C.grass[pickI(4, 0.5 + (vn(x * 0.12, y * 0.12) - 0.5) * 0.5, x, y)]; break; }
        case K.COURT: if (desert && plan.oasis) { c = C.dirt[pickI(4, 0.62 + (hh(x, y) - 0.5) * 0.5, x, y)]; break; } c = (vn(x * 0.18, y * 0.18) > 0.62) ? C.grass[pickI(4, 0.35, x, y)] : C.yard[pickI(3, 0.5 + (hh(x, y) - 0.5) * 0.5, x, y)]; break;
        case K.PARK: if (Br[i] === -6) { c = hh(x, y) < 0.012 ? C.field.wheat[4] : C.grass[pickI(4, 0.62 + (vn(x * 0.1, y * 0.1) - 0.5) * 0.4, x, y)]; break; } // the village green
          if (Br[i] === -3 && plan.oldTown) { const O = plan.oldTown, mid = O.rw / 2 + O.belt / 2, e = Math.hypot((x + 0.5 - O.cx) / (O.rx + mid), (y + 0.5 - O.cy) / (O.ry + mid)); // the green belt and its promenade
            c = Math.abs(e - 1) * (O.rx + mid) < 1.1 ? C.gravel[pickI(3, 0.6, x, y)] : C.grass[pickI(4, 0.52 + (vn(x * 0.12, y * 0.12) - 0.5) * 0.5, x, y)]; break; }
          { const pk = plan.parks.find(p => y >= p.ya && y <= p.yb); const px = pk ? x - plan.mx[(pk.ya + pk.yb) >> 1] : x, py = pk ? y - pk.ya : y;
          if (pk && Math.abs(Math.abs(px) - 20 - (py * 0.6) % 20) < 1.1) { c = C.pave[1]; break; } c = C.grass[pickI(4, 0.55 + (vn(x * 0.1, y * 0.1) - 0.5) * 0.6, x, y)]; break; }
        case K.LOT: { const sl = plan.slots.find(s => s.on === 'lot' && Math.abs(s.x - x) <= s.r && Math.abs(s.y - y) <= s.r);
          if (sl) { const rr = Math.hypot(x + 0.5 - sl.x, y + 0.5 - sl.y), ring = sl.kind === 'arty' ? 6 : 4.5; if (sl.bags) { const an = Math.atan2(y - sl.y, x - sl.x) * 4.5, bi = ((an | 0) + (rr > ring ? 1 : 0)) & 1; /* (a mainland gun pit: a ring of sandbags two bags thick in staggered courses, a shadow inside it) */ if (Math.abs(rr - ring) < 1.7) { c = an - Math.floor(an) < 0.16 ? [112, 94, 64] : bi ? [214, 192, 142] : [186, 164, 114]; if (rr < ring) c = [c[0] * 0.82, c[1] * 0.82, c[2] * 0.82]; break; } if (rr < ring - 1.7 && rr > ring - 3.4) { c = C.gravel[0]; break; } } else if (Math.abs(rr - ring) < 1.1) { c = ((Math.atan2(y - sl.y, x - sl.x) * 3 | 0) & 1) ? C.sand[1] : C.sand[0]; break; } } // sandbag ring of a gun pit
          c = C.gravel[pickI(3, 0.5 + (hh(x, y) - 0.5) * 0.6, x, y)]; break; }
        case K.CHYARD: c = ((x * 3 + y * 5) % 23 === 0 && hh(x, y) < 0.6) ? C.side[2] : C.grass[pickI(4, 0.45 + (vn(x * 0.2, y * 0.2) - 0.5) * 0.4, x, y)]; break; // gravestones
        case K.MEADOW: if (Br[i] <= -32 && Br[i] >= -39 && (C === C_FOREST || C === C_AUTUMN)) { c = forestMeadowPix(x, y, Br[i]); break; } // the Iron Forest's heath, clearings, clear-cuts and verges
          if (Br[i] === -30) { const ed = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].some(q => q >= 0 && Br[q] !== -30); c = ed ? ((x + y) % 3 === 0 ? C.beam : C.fence) : C.grass[pickI(4, 0.62 + (vn(x * 0.15, y * 0.15) - 0.5) * 0.4, x, y)]; break; } // a paddock: grazed grass inside a post-and-rail fence
          if (Br[i] === -31) { c = C.field.grass[pickI(5, 0.12 + (vn(x * 0.2, y * 0.2) - 0.5) * 0.3, x, y)]; break; } // the floor of a wood, dark under the trees
          if (Br[i] === -8) { const n = vn(x * 0.13, y * 0.13); c = n > 0.64 ? C.soil[pickI(3, 0.5 + (hh(x, y) - 0.5) * 0.6, x, y)] : C.grass[pickI(4, 0.3 + n * 0.4 + (hh(x, y) - 0.5) * 0.3, x, y)]; break; } // waste ground: rough grass and bare earth
          c = C.grass[pickI(4, 0.5 + (vn(x * 0.07, y * 0.07) - 0.5) * 0.7 + (hh(x, y) - 0.5) * 0.15, x, y)]; break;
        case K.RIVER: { const R = riverOf(plan, y), cx2 = clamp(x, 0, W - 1), bs = plan.basins && plan.basins.find(q => x >= q.x0 && x <= q.x1 && y >= q.ya && y <= q.yb);
          let e = bs ? Math.min(x - bs.x0 + 0.5, bs.x1 - x + 0.5, bs.dir > 0 ? bs.yb - y + 0.5 : y - bs.ya + 0.5) : R.hw[cx2] - Math.abs(y + 0.5 - R.yc[cx2]); // a harbour basin's still water
          if (R.island) e = Math.min(e, (Math.sqrt(((x + 0.5 - R.ix) / R.rx) ** 2 + ((y + 0.5 - R.iy) / R.ry) ** 2) - 1) * R.ry);
          let l = 0.32 + (vn(x * 0.06, y * 0.25) - 0.5) * 0.18 + Math.sin(x * 0.11 + y * 0.9) * 0.04; // slow current
          if (((x + Math.floor(y * 7.3)) % 17) < 3 && hh(x >> 2, y) < 0.35) l += 0.16; // streaks of the current
          if (e < 1.5) l += 0.4; else if (e < 3.5) l += 0.2; // the shallow edge
          const sh = [at(x - 1, y + 1), at(x - 2, y + 1), at(x - 3, y + 2)].some(j => j >= 0 && (Kr[j] === K.BRIDGE || Kr[j] === K.RBRIDGE)); if (sh) l -= 0.45; // the bridge's shadow on the water
          const pl = at(x - 1, y), pr = at(x + 1, y); if (((pl >= 0 && Kr[pl] === K.BRIDGE) || (pr >= 0 && Kr[pr] === K.BRIDGE)) && (y % 9) < 3) { c = C.conc[2]; break; } // a pier
          if (C.snowRoof) { c = iceRiverPix(x, y, e, sh); break; } // winter: the river is frozen
          c = C.river[pickI(6, l, x, y)]; break; }
        case K.BRIDGE: { const st = streetOf(i), sp = st && st.cls !== 'arterial' ? (st.pts.find(q => q[1] === y) || st.pts[0]) : null, xc = st ? (sp ? sp[0] : plan.mx[y]) : x, wd = st ? (sp ? sp[2] : plan.aw[y]) : 8, dd = Math.abs(x + 0.5 - xc);
          if (dd > wd / 2 - 1) { c = (y % 3) === 0 ? C.shadow : x < xc ? C.conc[3] : C.conc[2]; break; } // balustrade: stone posts, lit on the left
          if (dd > (st && st.tank ? 5 : 3.5)) { c = C.side[pickI(3, 0.6, x, y)]; break; }
          c = st && st.tank ? C.asph[pickI(4, 0.5 + (vn(x * 0.25, y * 0.25) - 0.5) * 0.4, x, y)] : C.cobble[pickI(4, 0.45 + (hh(x, y) - 0.5) * 0.3, x, y)]; break; }
        case K.QUAY: if (Br[i] === -11) { const sea = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].some(j => j >= 0 && Kr[j] === K.SEA); c = sea ? C.rubble[pickI(5, 0.35 + hh(x, y) * 0.5, x, y)] : ((x + (y >> 1)) % 4 === 0 || y % 3 === 0) ? C.conc[0] : C.conc[2]; break; } // a breakwater: dressed stone, rubble where the sea breaks on it
          if (Br[i] === -12) { c = (x + y) % 3 === 0 ? C.conc[1] : C.conc[3]; break; } // a slipway's concrete ramp
          if (Br[i] === -16) { const nW = (xx, yy) => { const j = at(xx, yy); return j >= 0 && (Kr[j] === K.SEA || Kr[j] === K.ICE); }; /* a freight harbour's apron: dark wet concrete in slabs, a lit stone coping with bollards at the water's edge, a yellow safety line behind it */
            if (nW(x, y + 1) || nW(x - 1, y) || nW(x + 1, y)) { c = x % 13 === 0 ? C.shadow : C.conc[3]; break; }
            if (nW(x, y + 3) || nW(x - 3, y) || nW(x + 3, y)) { c = (x + y) % 4 < 2 ? C.crane[0] : C.asph[1]; break; }
            c = ((x % 22) === 0 || (y % 17) === 0) ? C.asph[0] : C.asph[pickI(4, 0.45 + (hh(x >> 1, y >> 1) - 0.5) * 0.35 + (vn(x * 0.15, y * 0.15) - 0.5) * 0.25, x, y)]; break; }
          if (Br[i] === -14) { const ed = [at(x, y - 1), at(x, y + 1)].some(j => j >= 0 && Kr[j] !== K.QUAY && Kr[j] !== K.BLDG); c = ed ? (x % 4 === 0 ? C.beam : C.hull[1]) : (x % 3 === 0 ? C.hull[1] : C.hull[2]); break; } // the pleasure pier: planks across it, a rail along each side
          { const nW = (j => j >= 0 && (Kr[j] === K.RIVER || Kr[j] === K.SEA)); if (nW(at(x, y - 1)) || nW(at(x, y + 1)) || nW(at(x - 1, y)) || nW(at(x + 1, y))) { c = hh(x, y) < 0.06 ? C.shadow : C.conc[0]; break; } // the wall face above the water
          c = C.pave[pickI(4, 0.62 + (hh(x >> 1, y) - 0.5) * 0.25 + ((x % 6) === 0 ? -0.15 : 0), x, y)]; break; }
        case K.WORKS: { const nb = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].some(j => j >= 0 && (Kr[j] === K.MEADOW || Kr[j] === K.FIELD || Kr[j] === K.GARDEN || Kr[j] === K.COURT)); // a cinder yard with oil stains, fenced where it meets open ground
          c = nb ? ((x + y) % 2 ? C.fence : C.conc[1]) : hh(x >> 1, y >> 1) < 0.015 ? C.char[1] : C.gravel[pickI(3, 0.35 + (vn(x * 0.2, y * 0.2) - 0.5) * 0.5, x, y)]; break; }
        case K.RAIL: { if (Br[i] === -98 && opts && opts.yardPix) { c = opts.yardPix(x, y); break; } if (railPix && Br[i] === -1 && RMx[i]) { c = railPix(x, y, RMx[i]); break; } /* the host's own track (opts.railPix(x, y, m), m the mask: 1 ballast, 2 rail, 3 sleeper, 4 verge) */ if (Br[i] === -99) { const m = RMx[i]; c = m === 2 ? C.rail[(y & 1) ? 0 : 1] : m === 3 ? C.beam : hh(x, y) < 0.55 ? C.snowRoof[pickI(5, 0.7 + (hh(y, x) - 0.5) * 0.3, x, y)] : icePixK(plan, x, y, -87); break; } /* a track on the ice: sleepers and rails, snow drifted between them */ const m = RMx[i]; c = m === 2 ? C.rail[(y & 1) ? 0 : 1] : m === 3 ? C.beam : m === 4 ? (hh(x, y) < 0.18 ? C.gravel[1] : C.grass[pickI(4, 0.3 + (vn(x * 0.2, y * 0.2) - 0.5) * 0.4, x, y)]) : C.gravel[pickI(3, 0.25 + (hh(x, y) - 0.5) * 0.5, x, y)]; break; } // ballast, sleepers, rails, the grassy verge
        case K.RBRIDGE: { const m = RMx[i]; if (Br[i] <= -23 && Br[i] >= -25) { c = gorgeDeckPix(plan, x, y, Br[i], m); break; } /* the gorge finale: a hillside viaduct's deck, a gallery's roof, the truss bridge */ if (Br[i] === -22) { const V = plan.viaduct2, e = Math.min(x - V.x0, V.x1 - x); c = m === 2 ? C.rail[(y & 1) ? 0 : 1] : m === 3 ? C.beam : e <= 1 ? (y % 3 === 0 ? C.stone[0] : C.stone[3]) : e <= 3 ? C.stone[1] : m === 1 ? C.gravel[pickI(3, 0.4 + (hh(x, y) - 0.5) * 0.5, x, y)] : C.snowRoof[pickI(5, 0.72 + (vn(x * 0.3, y * 0.15) - 0.5) * 0.4, x, y)]; break; } /* the double-track stone viaduct: parapets, snow on its deck, ballast, sleepers, rails */ if (Br[i] === -21) { const k = x + 0.5 - plan.rail.x; c = m === 2 ? C.rail[(y & 1) ? 0 : 1] : m === 3 ? C.beam : Math.abs(k) > 8.5 ? C.stone[0] : Math.abs(k) > 7 ? C.stone[3] : C.stone[1]; break; } /* the stone viaduct: parapets, its deck, sleepers and rails */ c = m === 2 ? C.rail[(y & 1) ? 0 : 1] : m === 3 ? C.beam : m === 5 ? ((y % 4) < 2 ? C.conc[0] : C.shadow) : C.char[1]; break; } // a rail bridge: iron truss each side, a deck with sleepers
        case K.SEA: { if (C.snowRoof) iceSh = seaIceShade(plan, x, y); // winter: the water darkens in the lee of a floe
          if (plan.iceSeaA) { c = seaPix ? seaPix(x, y, false, 0) : C.sea[pickI(6, 0.5 + (vn(x * 0.05, y * 0.04) - 0.5) * 0.3, x, y)]; break; } // the winter's sea ending: open sea, the host's own water as the level's
          if (seaPix && Br[i] === -10) { c = seaPix(x, y, true); break; } // a host's own water (the game's sea), calmer in the harbour
          if (plan.shore && (plan.shore[i] < 255 || !plan.coast)) { const dd = plan.shore[i]; // around islands: foam where the waves break on a beach or the rocks, a lighter band of surf, then the sea
            if (dd <= 1 && hh(x >> 1, y) < 0.8) { c = C.foam; break; } if (dd <= 3 && hh(x, y >> 1) < 0.45) { c = C.sea[5]; break; }
            if (seaPix) { c = seaPix(x, y, false, 0); break; } c = C.sea[pickI(6, 0.62 - Math.min(dd, 70) * 0.006 + Math.sin(x * 0.21 + y * 0.13 + Math.sin(y * 0.05) * 2) * 0.07 + (vn(x * 0.05, y * 0.04) - 0.5) * 0.18, x, y)]; break; }
          if (Br[i] === -10) { c = C.sea[pickI(6, 0.26 + (vn(x * 0.08, y * 0.08) - 0.5) * 0.12 + Math.sin(x * 0.4 + y * 0.9) * 0.03, x, y)]; break; } // calm water in the harbour
          const cs = plan.coast.cs, d = Math.max(cs * (x - plan.coast.xs[y]), plan.coast.yC !== null ? (y - plan.coast.ycol[x]) * plan.coast.hd : -1e9), j = at(x - cs, y);
          const jh = plan.coast.yC !== null ? at(x, y - plan.coast.hd) : -1; if (d < 1.5 && ((j >= 0 && Kr[j] === K.BEACH) || (jh >= 0 && Kr[jh] === K.BEACH))) { c = C.foam; break; } if (d < 3.5 && j >= 0 && hh(x, y >> 1) < 0.4) { c = C.sea[5]; break; } // the surf on the beach
          if (seaPix) { c = seaPix(x, y, false, plan.calm ? plan.calm[i] / 255 : 0); break; } // (calm: how close a harbour basin is)
          c = C.sea[pickI(6, 0.62 - Math.min(d, 70) * 0.006 + Math.sin(x * 0.21 + y * 0.13 + Math.sin(y * 0.05) * 2) * 0.07 + (vn(x * 0.05, y * 0.04) - 0.5) * 0.18, x, y)]; break; } // deeper away from the shore, long swells
        case K.SURF: { c = opts && opts.arenaPix ? opts.arenaPix(x, y) : [220, 228, 232]; break; } // the city's sea ending: the surf (the host's own)
        case K.AROOF: { c = opts && opts.arenaPix ? opts.arenaPix(x, y) : C.conc[0]; break; } // the city's generated arena: a hangar roof or a pad, the host's own colours (the game's final airfield)
        case K.APRON: { if (opts && opts.arenaPix && plan.isArena) { c = opts.arenaPix(x, y); break; } /* (the generated arena's apron, helipads and centre lines: the host's own) */ if (desert && plan.airbase && plan.airbase.desert) { c = [[210, 188, 142], [220, 198, 154]][(hh(x, y) * 2) | 0]; break; } if (desert && plan.pits) { c = C.conc[pickI(4, 0.6 + (hh(x, y) - 0.5) * 0.3, x, y)]; break; } if (opts && opts.apronPix) { c = opts.apronPix(x, y); break; } let l = 0.58 + (vn(x * 0.1, y * 0.1) - 0.5) * 0.25; if ((x - 4) % 24 === 0 || y % 24 === 0) l -= 0.3; if (vn(x * 0.05 + 70, y * 0.05) > 0.72) l -= 0.15; c = C.conc[pickI(4, l, x, y)]; break; } // an airfield's concrete apron (as the game's final airfield)
        case K.TRENCH: { if (Br[i] === -61) { const rim = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].some(j => j >= 0 && Kr[j] !== K.TRENCH); c = rim ? ((x >> 1) + y) % 2 ? [150, 122, 82] : [124, 100, 66] : (x + y * 2) % 5 === 0 ? C.char[1] : C.char[0]; break; } /* (the shore's fire trench: a rim of sandbags, a dark floor) */ if (desert) { c = (x + y) % 3 === 0 ? C.trench[1] : C.trench[0]; break; } const rim = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].some(j => j >= 0 && Kr[j] !== K.TRENCH); c = rim ? C.sand[1] : C.char[pickI(3, 0.5 + (hh(x, y) - 0.5) * 0.4, x, y)]; break; } // a trench: dark, a sandbag rim
        case K.BEACH: if (Br[i] === -13) { c = hh(x, y) < 0.16 || vn(x * 0.15, y * 0.15) > 0.62 ? C.field.hedge[pickI(3, 0.5 + hh(x, y) * 0.4, x, y)] : C.sand[pickI(2, 0.45 + (vn(x * 0.25, y * 0.25) - 0.5) * 0.6, x, y)]; break; } // dunes: sand under marram grass
        { const cs = plan.coast ? plan.coast.cs : 1, j = at(x + cs, y), wet = plan.coast ? j >= 0 && Kr[j] === K.SEA : [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].some(q => q >= 0 && Kr[q] === K.SEA); /* round an island: wet on every side */ c = wet ? C.sand[0] : hh(x, y) < 0.05 ? C.field.hedge[2] : C.sand[pickI(2, 0.55 + (vn(x * 0.2, y * 0.2) - 0.5) * 0.6, x, y)]; break; } // sand, wet at the waterline, tufts of dune grass
        case K.TRACK: { const up = y + 1 < L && Kr[i + W] === K.TRACK, dn = y > 0 && Kr[i - W] === K.TRACK; // two wheel ruts with grass between them
          c = up && dn ? C.field.grass[pickI(5, 0.3 + (hh(x, y) - 0.5) * 0.5, x, y)] : C.sand[hh(x, y) < 0.7 ? 0 : 1]; break; }
        case K.BANK: c = hh(x, y) < 0.22 ? C.field.wheat[1] : (y + x * 3) % 5 === 0 ? C.field.hedge[2] : C.soil[pickI(3, 0.4 + (vn(x * 0.3, y * 0.3) - 0.5) * 0.5, x, y)]; break; // mud and reeds
        case K.ROCK: { const n = vn(x * 0.32 + 5, y * 0.32), sea = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].some(q => q >= 0 && Kr[q] === K.SEA); // boulders lit from the upper left, wet and dark at the water
          c = sea && hh(x, y) < 0.5 ? C.rubble[1] : n > 0.6 ? C.conc[3] : n > 0.5 ? C.conc[2] : n > 0.4 ? C.rubble[4] : n > 0.3 ? C.rubble[3] : C.rubble[2]; if (vn(x * 0.32 + 5.3, y * 0.32 - 0.3) > n + 0.08) c = C.rubble[1]; if (C.snowRoof && n > 0.4 && c !== C.rubble[1] && hh(x, y) < 0.9) c = C.grass[pickI(4, 0.45 + (n - 0.4) * 1.2, x, y)]; break; } // (winter: snow on the boulders' tops)
        case K.RUNWAY: { const A = runwayAt(plan, y); if (A.desert) { const lx = x - (A.rx - A.rw / 2), sand = [[228, 210, 170], [236, 220, 182], [242, 228, 194]]; // a runway of rolled sand: dark edges, white markers along them, tyre marks
            c = lx === 0 || lx === A.rw - 1 ? C.spoil[1] : (lx === 1 || lx === A.rw - 2) && y % 16 < 2 ? C.dome[4] : Math.abs(Math.abs(lx - A.rw / 2 + 0.5) - 4) < 1 && hh(x, y >> 1) < 0.5 ? C.spoil[2] : sand[pickI(3, 0.5 + (vn(x * 0.1, y * 0.1) - 0.5) * 0.5, x, y)]; break; }
          const lx = x - (A.rx - A.rw / 2), end = Math.min(y - A.y0, A.y1 - y); let l = 0.62 + (vn(x * 0.12, y * 0.12) - 0.5) * 0.2; // concrete with edge lines, a dashed centre line, threshold bars, tyre marks
          if (lx === 0 || lx === A.rw - 1) { c = C.conc[1]; break; } if (lx === 1 || lx === A.rw - 2) { c = C.mark; break; }
          if (end < 10 && end > 2 && lx >= 3 && lx <= A.rw - 4 && (lx - 3) % 3 < 2) { c = C.mark; break; }
          if (Math.abs(lx - A.rw / 2 + 0.5) < 1 && end > 14 && (y >> 3) % 2 === 0) { c = C.mark; break; }
          if (end > 12 && end < 70 && Math.abs(Math.abs(lx - A.rw / 2 + 0.5) - 3) < 1.5 && hh(x, y >> 1) < 0.5) l -= 0.3; if (y % 20 === 0) l -= 0.12; c = C.conc[pickI(4, l, x, y)]; break; }
        case K.DESERT: { if (sandPix) c = sandPix(x, y); else { const n = vn(x * 0.02, y * 0.02); // open desert: the Campaign's desert ground (a host passes its own sand, as the game does)
            c = C.dune[pickI(5, 0.5 + Math.sin(x * 0.05 + n * 6 + y * 0.09) * 0.3 + (vn(x * 0.1, y * 0.1) - 0.5) * 0.2, x, y)]; }
          const wn = plan.worn ? plan.worn[i] : 0; if (wn && hh(x * 3 + 5, y * 5) < wn / 3 * 0.75 + (vn(x * 0.2, y * 0.2) - 0.5) * 0.3) c = C.dirt[pickI(4, 0.3 + (hh(x, y) - 0.5) * 0.5 + wn * 0.05, x, y)]; // packed earth round the houses (plan.worn: 1 to 3, near to far)
          break; }
        case K.SPOIL: c = (C.spoil || SPOIL_SAND)[pickI(5, (-40 - Br[i]) / 20, x, y)]; break; // dug sand heaped beside a trench or a ditch (Br: -40 - its light, 0..20)
        case K.DITCH: { const t = (-70 - Br[i]) / 16; c = t < 0.22 ? C.spoil[4] : t < 0.4 ? C.spoil[2] : t < 0.62 ? C.dirt[0] : t < 0.8 ? [90, 66, 40] : [58, 42, 24]; break; } // an anti-tank ditch: the far side lit, the floor, the near side in shadow (Br: -70 - across, 0..16)
        case K.CLIFF: { const left = x <= plan.wallL[y], e = left ? plan.wallL[y] : plan.wallR[y], d = left ? e - x : x - e; // rock: big masses lit from the upper left in a few flat tones, dark crevices, the cliff face along the edge
          if (d < 7) { const st = ((y + (x * 3 >> 1)) % 4) === 0; c = left ? (st || d < 2 ? C.rock[0] : C.rock[1]) : (st ? C.rock[3] : d < 2 ? C.rock[5] : C.rock[4]); break; } // a left wall's face looks east, away from the light; a right wall's face is lit; strata
          const hg = (xx, yy) => vn(xx * 0.035 + 17, yy * 0.035) * 0.7 + vn(xx * 0.09 + 17, yy * 0.09) * 0.3, g = (hg(x - 1, y - 1) - hg(x + 1, y + 1)) * 9, cr = Math.abs(vn(x * 0.06 + 26, y * 0.06) - 0.5) < 0.025;
          c = cr ? C.rock[0] : C.rock[clamp(Math.round(2.4 + g * 2.2 + (hg(x, y) - 0.5) * 1.2 + bay(x, y) * 0.8), 1, 5)]; break; }
        case K.WADI: { const t = -Br[i]; c = t === 91 ? C.spoil[1] : t === 92 ? C.spoil[2] : hh(x, y) < 0.12 ? C.spoil[1] : hh(x + 7, y) < 0.06 ? C.spoil[4] : C.dune[pickI(5, 0.62 + Math.sin(x * 0.6 + y * 0.2) * 0.15, x, y)]; break; } // a dry riverbed: pebbly sand between low banks
        case K.RAVINE: { if (Br[i] === -71) { c = chasmPix(plan, x, y); break; } /* the gorge finale's chasm */ const rv = plan.ravines.find(q => y >= q.y0 - 4 && y <= q.y1 + 4), tp = rv.top(x), bt = rv.bot(x), t = (tp - y) / Math.max(1, tp - bt); // a deep ravine: the far wall's face, lit at its rim and darkening with depth in strata, the black floor far below, the near lip in shadow
          if (t < 0.05) c = C.rock[5]; else if (t < 0.46) { const q = (t - 0.05) / 0.41, col = vn(x * 0.25, 3 + rv.s) > 0.6 ? 1 : 0; c = ((y + (x >> 2)) % 3 === 0) ? C.rock[Math.max(0, 3 - Math.round(q * 4) - col)] : C.rock[clamp(Math.round(4.2 - q * 4.6 - col + bay(x, y) * 0.9), 0, 4)]; } // the far wall's face: lit at the rim, strata and buttresses, darkening downward
          else if (t < 0.88) { const q = (t - 0.46) / 0.42; c = C.deep[clamp(Math.round(2.4 - q * 3 + (vn(x * 0.2, y * 0.3) - 0.5) * 1.2 + bay(x, y) * 0.8), 0, 3)]; } else c = t < 0.95 ? C.deep[1] : C.rock[2]; { const V = plan.viaduct2; if (V) { if (((y - V.y0) % 18) < 4 && (x === V.x0 - 1 || x === V.x0 - 2 || x === V.x1 + 1 || x === V.x1 + 2)) c = x < V.x0 ? C.stone[3] : C.stone[1]; else if (x > V.x1 && x <= V.x1 + 7 && t > 0.08) c = C.deep[0]; } } break; } // the depths (and a viaduct's shadow down into them), black at the bottom; the near lip in shadow
        case K.OASIS: c = C.dirt[pickI(4, 0.6 + (hh(x, y) - 0.5) * 0.5 + (vn(x * 0.2, y * 0.2) - 0.5) * 0.3, x, y)]; break; // the watered ground of an oasis
        case K.ORCHARD: if (plan.P.climate === 'desert') { c = ((x + y * 3) % 7 === 0) ? C.field.hedge[0] : C.field.soil[pickI(4, 0.55 + (vn(x * 0.2, y * 0.2) - 0.5) * 0.4, x, y)]; break; } // a palm grove: watered earth, irrigation channels
          c = (hh(x, y) < 0.02) ? C.field.wheat[4] : C.field.grass[pickI(5, 0.62 + (vn(x * 0.09, y * 0.09) - 0.5) * 0.35, x, y)]; break; // mown meadow, a few flowers
        case K.TURF: { const st = (((x >> 3) + (y >> 6)) & 1) ? 0.12 : 0; c = C.grass[pickI(4, 0.42 + st + (vn(x * 0.06, y * 0.06) - 0.5) * 0.3, x, y)]; break; } // an airfield's mown grass, in stripes
        case K.BERM: { const up = at(x, y + 1) >= 0 && Kr[at(x, y + 1)] !== K.BERM, lf = at(x - 1, y) >= 0 && Kr[at(x - 1, y)] !== K.BERM, dn = at(x, y - 1) >= 0 && Kr[at(x, y - 1)] !== K.BERM, rt = at(x + 1, y) >= 0 && Kr[at(x + 1, y)] !== K.BERM;
          c = up || lf ? C.grass[3] : dn || rt ? C.soil[0] : hh(x, y) < 0.35 ? C.grass[1] : C.soil[pickI(3, 0.6, x, y)]; break; } // an earth bank: grassed on top, lit from the north-west
        case K.SLOPE: c = Br[i] === -72 ? cornicePix(plan, x, y) : mountainPix(plan, x, y, false); break; // winter: a snowy mountain slope (-72 a cornice over the gorge)
        case K.CRAG: c = Br[i] === -70 ? mountainPix(plan, x, y, true) : cragPix(plan, x, y, Br[i]); break; // the Iron Forest's cliffs, gorge walls and sea stacks
        case K.LEDGE: c = ledgePix(plan, x, y, Br[i]); break; // ledges between the cliffs' tiers, the gorge's floor, a stack's top
        case K.WOOD: c = C.tree[pickI(6, 0.12 + (vn(x * 0.15, y * 0.15) - 0.5) * 0.3, x, y)]; break; // the forest floor in the shade under the crowns
        case K.ICE: c = icePixK(plan, x, y, Br[i]); break; // winter: sea ice, floes, pressure ridges, new ice, fast ice, the crust along the quays
        default: c = parcelPix(plan, i, x, y);
      }
      if (iceSh < 1) c = [c[0] * iceSh | 0, c[1] * iceSh | 0, c[2] * (0.25 + 0.75 * iceSh) | 0];
      if (plan.shadeM && plan.shadeM[i] && k !== K.BLDG) c = k === K.ICE && Br[i] === -88 ? [c[0] * 0.58 | 0, c[1] * 0.66 | 0, c[2] * 0.82 | 0] : [c[0] * 0.76 | 0, c[1] * 0.8 | 0, c[2] * 0.9 | 0]; // (winter) in a mountain's shadow (a river's water darker: the wall's shadow lies on it)
      // facades and shadows: the view is slightly from the south, so a building shows its south wall below its roof (as in the game)
      if (k !== K.BLDG && desert && !moonSh) { const sb = bAt(x - 3, y + 3); if (sb && !(sb.part === 'apse')) c = [c[0] * 0.6 + 7 | 0, c[1] * 0.6 + 6 | 0, c[2] * 0.6 + 10 | 0]; } // the desert: no facades, the shadow of the game's sprites (3 px right, 3 px down)
      else if (k !== K.BLDG) {
        let f = null; for (let kk = 1; kk <= 3; kk++) { const b = bAt(x, y + kk); if (b) { f = [b, kk]; break; } }
        if (f) { const [b, kk] = f; if (b.part === 'apse' || b.dmg >= 3) { if (kk === 1) c = C.shadow; }
          else if (b.part === 'casemate' || b.part === 'atwall' || b.part === 'pillbox' || b.part === 'tobruk' || b.part === 'radar') { if (kk === 1) c = C.conc[0]; else if (kk === 2) c = C.shadow; } // low concrete: a bare wall, no windows
          else if (kk === 3) c = C.shadow; else { const pal = C.facade[b.church ? 2 : (hh(b.seed, 51) * 3) | 0]; c = x % 3 === 1 ? (hh(x >> 1, b.seed + kk) < (b.dmg ? 0.04 : 0.12) ? C.lit : C.dark) : pal[kk === 1 ? 2 : 1]; } }
        else if (!moonSh && (bAt(x - 1, y) || bAt(x - 2, y + 1) || bAt(x - 1, y + 4))) c = [c[0] * 0.55 | 0, c[1] * 0.55 | 0, c[2] * 0.6 | 0];
      }
      if (mtJ >= 0 && mtA < 1) { /* (the seam rows keep the host's own ground; its colours fade into the stretch's) */ const q = mtJ * 3; c = [(c[0] + (mtM.rgb[q] - c[0]) * mtA) | 0, (c[1] + (mtM.rgb[q + 1] - c[1]) * mtA) | 0, (c[2] + (mtM.rgb[q + 2] - c[2]) * mtA) | 0]; }
      if (plan.shadowMask && plan.shadowMask[i] && k !== K.BLDG) { const sk = plan.shadowMask[i] / 255 * 0.6; c = [c[0] * (1 - sk) | 0, c[1] * (1 - sk * 0.92) | 0, c[2] * (1 - sk * 0.7) | 0]; } // the moon's cast shadow (castShadows)
      const o = (sr * W + x) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
    }
  }
  // craters, trees (shadow first), fires: drawn over the ground
  const put = (x, y, c, a = 1) => { if (moonSh && a < 1 && c === C.shadow) return; const sr = y0 + h - 1 - y; if (x < 0 || x >= W || sr < 0 || sr >= h) return; const o = (sr * W + x) * 4; if (a >= 1) { d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; } else { d[o] = d[o] * (1 - a) + c[0] * a; d[o + 1] = d[o + 1] * (1 - a) + c[1] * a; d[o + 2] = d[o + 2] * (1 - a) + c[2] * a; } };
  for (const cr of plan.craters) { if (cr.y + cr.r + 3 < y0 || cr.y - cr.r - 3 >= y0 + h) continue; // its rim reaches 2 px past r
    for (let yy = Math.floor(cr.y - cr.r - 2); yy <= cr.y + cr.r + 2; yy++) for (let xx = Math.floor(cr.x - cr.r - 2); xx <= cr.x + cr.r + 2; xx++) { const rr = Math.hypot(xx + 0.5 - cr.x, yy + 0.5 - cr.y); if (rr < cr.r) put(xx, yy, rr < cr.r - 1.2 ? C.rubble[0] : C.rubble[2]); else if (rr < cr.r + 2 && hh(xx, yy) < 0.6) put(xx, yy, C.shadow, 0.45); } }
  for (const b of plan.boats) { if (b.y0 + b.h < y0 || b.y0 >= y0 + h) continue; // a barge: dark hull, a lighter deck, cargo, a cabin at the stern
    for (let yy = b.y0; yy < b.y0 + b.h; yy++) for (let xx = b.x0; xx < b.x0 + b.w; xx++) { const lx = xx - b.x0, ly = yy - b.y0, edge = lx === 0 || ly === 0 || lx === b.w - 1 || ly === b.h - 1;
      let c = edge ? C.hull[0] : lx >= b.w - 4 ? (ly === 1 ? C.conc[3] : C.conc[1]) : b.cargo === 0 ? C.char[pickI(3, 0.5 + hh(xx, yy) * 0.4, xx, yy)] : b.cargo === 1 ? C.hull[pickI(3, 0.6 + ((lx % 4 === 0) ? -0.4 : 0), xx, yy)] : C.gravel[pickI(3, 0.6, xx, yy)];
      if (b.dmg && hh(xx * 3, yy) < 0.25) c = C.shadow; put(xx, yy, c); }
    for (let xx = b.x0 + 1; xx < b.x0 + b.w + 1; xx++) put(xx, b.y0 - 1, C.shadow, 0.4); }
  for (const sh of plan.ships || []) { const horiz = sh.ori !== 'v', Lg = horiz ? sh.w : sh.h, Dg = horiz ? sh.h : sh.w; if ((horiz ? sh.y0 + sh.h : sh.y0 + sh.h) < y0 - 2 || sh.y0 > y0 + h + 2) continue;
    for (let pass = 0; pass < 2; pass++) for (let a = 0; a < Lg; a++) for (let q = 0; q < Dg; q++) { // a ship from above: hull tapering to the bow, deck, hatches, the bridge and the funnel aft; its shadow first
      const u = sh.bow > 0 ? a : Lg - 1 - a, half = (Dg - 1) / 2, cb = Math.abs(q - half), tb = Lg - 1 - u; let wd = half + 0.5; if (tb < 9) wd *= Math.sqrt((tb + 0.5) / 9.5); if (u < 2) wd -= (2 - u) * 0.5; if (cb > wd) continue;
      const px = horiz ? sh.x0 + a : sh.x0 + q, py = horiz ? sh.y0 + q : sh.y0 + a; if (pass === 0) { put(px + 2, py - 2, C.shadow, 0.3); continue; }
      const edge = cb > wd - 1, f = u / Lg; let c;
      if (sh.kind === 'uboat') c = edge ? C.shadow : Math.abs(f - 0.55) < 0.07 && cb < 1.6 ? C.conc[2] : C.conc[0];
      else if (sh.kind === 'lcvp') c = edge ? C.shadow : f > 0.82 ? C.conc[2] : cb < half - 1 && f > 0.15 ? (sh.dmg && hh(px, py) < 0.4 ? C.char[0] : C.char[1]) : C.field.crop[1]; // a landing craft: its ramp, the open well, olive sides
      else if (sh.kind === 'hull') { if (!(edge || u % 3 === 0 || cb < 0.6)) continue; c = u % 3 === 0 && !edge ? C.rust || C.roofs[1][2] : C.beam; } // ribs on the keel, open between them
      else { const bridge = f > 0.08 && f < 0.24, funnel = Math.abs(f - 0.14) < 0.035 && cb < 1.3;
        c = edge ? C.shadow : funnel ? (cb < 0.6 ? C.fire[2] : C.char[0]) : bridge ? (q % 2 === 0 && Math.abs(f - 0.2) < 0.02 ? C.dark : C.side[2])
          : sh.kind === 'tanker' ? (cb < 0.6 ? C.conc[3] : C.roofs[1][1]) : (f > 0.3 && f < 0.92 && (u % 7) > 1 && cb < half - 1) ? C.char[1] : C.conc[1];
        if (sh.dmg && hh(px * 3, py * 5) < 0.18) c = C.char[0]; }
      put(px, py, c); } }
  if (plan.yard) { const YD = plan.yard; // the marshalling yard's rolling stock, signals, lamp posts, the corridor's gantry and the siding's buffer stop
    for (const wg of YD.wagons) { if (wg.y0 + wg.h + 2 < y0 || wg.y0 - 2 >= y0 + h) continue; const x0 = wg.x - 7;
      for (let yy = wg.y0; yy < wg.y0 + wg.h; yy++) put(x0 + 14, yy - 1, C.shadow, 0.35);
      for (let yy = wg.y0; yy < wg.y0 + wg.h; yy++) for (let lx = 0; lx < 14; lx++) { const ly = yy - wg.y0, edge = lx === 0 || lx === 13 || ly === 0 || ly === wg.h - 1; let c;
        if (wg.kind === 0) c = edge ? C.hull[0] : (ly % 4 === 0 ? C.roofs[2][1] : C.roofs[2][2]); // a box van: a brown roof with its ribs
        else if (wg.kind === 1) c = edge ? C.hull[0] : lx === 1 || lx === 12 || ly === 1 || ly === wg.h - 2 ? C.hull[1] : C.char[pickI(3, 0.3 + (vn(lx * 0.6 + wg.x, yy * 0.6) - 0.5) * 0.8, lx, yy)]; // an open wagon full of coal
        else { const e = Math.abs(lx - 6.5) / 6.5; c = edge ? C.shadow : ly < 2 || ly > wg.h - 3 ? C.hull[1] : C.conc[pickI(4, 0.85 - e * 0.7, lx, yy)]; if (Math.hypot(lx - 6.5, ly - wg.h / 2) < 2.2) c = C.conc[3]; } // a tank wagon: a round barrel, a dome on top
        if (wg.dmg && hh(x0 + lx, yy * 3) < 0.3 && Math.hypot(lx - 6.5, ly - wg.h * 0.4) < 6) c = C.char[0];
        put(x0 + lx, yy, c); } }
    for (const sg of YD.signals) { if (sg.y < y0 - 3 || sg.y > y0 + h + 3) continue; put(sg.x, sg.y, C.dark); put(sg.x, sg.y + 1, C.dark); put(sg.x, sg.y + 2, sg.red ? C.fire[2] : C.field.crop[2]); put(sg.x + 1, sg.y + 1, C.shadow, 0.35); } // a signal post with its lamp
    for (const lp of YD.lamps) { if (lp.y < y0 - 2 || lp.y > y0 + h + 2) continue; put(lp.x, lp.y, C.dark); put(lp.x, lp.y + 1, C.conc[1]); put(lp.x + 1, lp.y, C.shadow, 0.35); } // a hooded lamp post
    if (YD.gantry && YD.gantry.y >= y0 - 3 && YD.gantry.y <= y0 + h + 3) { const gt = YD.gantry; for (let x = gt.x0; x <= gt.x1; x++) { put(x, gt.y, x % 3 ? C.dark : C.conc[1]); put(x + 1, gt.y - 1, C.shadow, 0.35); } for (const x of [gt.x0, gt.x1]) for (let k = -1; k <= 1; k++) put(x, gt.y + k, C.dark); }
    if (YD.buffer && YD.buffer.y >= y0 - 2 && YD.buffer.y <= y0 + h + 2) { const bf = YD.buffer; for (let x = bf.x - 4; x <= bf.x + 4; x++) { put(x, bf.y, (x >> 1) % 2 ? C.fire[2] : C.lit); put(x, bf.y + 1, C.dark); } } }
  for (const AB of [plan.airbase].concat(plan.airbases || [])) if (AB && AB.planes) { // (level 3's searchlight airbase, and the temperate mainland's airbase stretch: plan.airbases) parked planes seen from above (nose toward the lane), the flarepath's lamp posts
    const OL = [[62, 68, 50], [78, 84, 62], [96, 102, 78]], plane = (pl, pass) => { const big = pl.kind === 'bomber', Lh = big ? 10 : 7, S = big ? 13 : 9, d = pl.dir;
      for (let u = -Lh; u <= Lh; u++) for (let v = -S; v <= S; v++) { const fus = Math.abs(v) <= (big ? 1.5 : 1) && u > -Lh, wing = u >= (big ? -2 : -1) && u <= (big ? 3 : 2) && Math.abs(v) <= S - Math.max(0, u) * 0.4, tail = u <= -Lh + 2 && Math.abs(v) <= (big ? 5 : 3), eng = big && Math.abs(Math.abs(v) - 5) < 1.2 && u >= 1 && u <= 5;
        if (!(fus || wing || tail || eng)) continue; const px = Math.round(pl.x + d * u), py = Math.round(pl.y + v);
        if (pass === 0) { put(px + 2, py - 2, C.shadow, 0.35); continue; }
        let c = eng ? C.dark : fus ? OL[u === Lh - 2 ? 0 : 2] : (Math.abs(v) >= S - 1 || u === (big ? -2 : -1)) ? OL[0] : OL[1]; if (fus && u === Lh - 3) c = C.dark; if (pl.dmg && hh(px * 3, py) < 0.35) c = C.char[0]; put(px, py, c); } };
    for (const pl of AB.planes) { if (pl.y + 16 < y0 || pl.y - 16 >= y0 + h) continue; plane(pl, 0); plane(pl, 1); }
    for (const lp of AB.lamps) { if (lp.y < y0 - 1 || lp.y > y0 + h + 1) continue; put(lp.x, lp.y, C.side[2]); } }
  if (plan.perimeter) { const pm = plan.perimeter; // the airfield's fence (posts and wire), the gate's barrier, buffer stops at the end of the tracks
    if (pm.fence >= y0 - 2 && pm.fence <= y0 + h + 2) for (let x = 0; x < W; x++) { if (Math.abs(x + 0.5 - pm.gate) < pm.gw / 2 + 1) continue; if (pm.railGaps && pm.railGaps.some(t => Math.abs(x - t) <= 8)) { if (pm.railGaps.some(t => Math.abs(x - t) === 8)) { put(x, pm.fence, C.beam); put(x, pm.fence + 1, C.beam); put(x, pm.fence - 1, C.beam); } continue; } /* (a gap where a track of the yard runs on into the arena, a post either side) */ if (x % 5 === 0) { put(x, pm.fence, C.beam); put(x, pm.fence + 1, C.beam); put(x + 1, pm.fence - 1, C.shadow, 0.35); } else put(x, pm.fence + (x % 2), C.dark); }
    if (pm.fence >= y0 - 2 && pm.fence <= y0 + h + 2) for (let x = Math.round(pm.gate - pm.gw / 2); x <= pm.gate + pm.gw / 2 - 2; x++) put(x, pm.fence, ((x >> 1) % 2) ? C.lit : C.fire[1]);
    for (const b of pm.stops) { if (b.y < y0 - 3 || b.y > y0 + h + 3) continue; for (let x = b.x0; x <= b.x1; x++) { put(x, b.y, C.fire[1]); put(x, b.y + 1, C.dark); } } }
  for (const bf of bufferStops(plan)) { if (bf.y < y0 - 4 || bf.y > y0 + h + 4) continue; const yb = bf.y + bf.dir, yd = bf.y + 2 * bf.dir; // a buffer stop where a track ends: a striped beam across both rails, its dark block behind
    for (let x = bf.x - 4; x <= bf.x + 4; x++) { put(x, yb, (x >> 1) % 2 ? C.fire[2] : C.lit); put(x, yd, C.dark); } put(bf.x - 3, bf.y, C.dark); put(bf.x + 3, bf.y, C.dark); }
  for (const tn of plan.tunnels || []) { if (tn.y + 26 < y0 || tn.y - 26 >= y0 + h) continue; const { x: tx, y: ty, dir } = tn, soft = k => k === K.BEACH || k === K.MEADOW || k === K.FRONT || k === K.GARDEN || k === K.LOT || k === K.WORKS || k === K.NONE || k === K.FIELD || k === K.PARK || k === K.RUBBLE || k === K.RAIL || k === K.TRACK || k === K.BANK;
    // sized for the game's trains (16 px wide): a 22 px round-topped mouth in a 28 x 7 px sandstone face, the track's centre its axis; over it a
    // mound of sandy rock up to 36 px across and 24 rows long, symmetric about the track, as wide as the open ground allows on both sides (never over a street or a building)
    const open = (xx, yy) => { const j = at(xx, yy); return j >= 0 && soft(Kr[j]); };
    let hwPrev = 12;
    for (let k = 1; k <= 24; k++) { const yy = ty + dir * (k + 6); let hw = Math.min(hwPrev + 1.5, 12 + k * 1.2, 18, 18 - Math.max(0, k - 14) * 1.6); /* wider than the portal, round at its far end */ let free = 0; while (free < hw && open(tx - 1 - free, yy) && open(tx + free, yy)) free++; hw = Math.min(hw, free); if (hw < 4) break; hwPrev = hw;
      for (let xx = tx - Math.floor(hw); xx < tx + Math.floor(hw); xx++) { const e = Math.abs(xx + 0.5 - tx) / hw, n = hh(xx * 3, yy * 5);
        put(xx, yy, e > 0.88 ? (C.tun || TUN)[0] : n < 0.07 ? C.conc[1] : n < 0.11 ? C.field.grass[1] : (C.tun || TUN)[pickI(5, 0.85 - e * 0.6 - k * 0.015 + (vn(xx * 0.3, yy * 0.3) - 0.5) * 0.35, xx, yy)]); } } // rocks and a few grass tufts
    const MW = [11, 11, 11, 11, 10, 7.5, 0]; // the mouth's half-width per row: straight sides, a round top
    for (let r = 0; r <= 6; r++) for (let xx = tx - 14; xx <= tx + 13; xx++) { const yy = ty + dir * r, dx = xx + 0.5 - tx, inner = Math.abs(dx) < MW[r], j = at(xx, yy);
      if (!inner && j >= 0 && (Kr[j] === K.BLDG || Kr[j] === K.ROAD || Kr[j] === K.STREET)) continue; // never over a building or a carriageway
      let c; if (inner) c = r === 0 ? C.dark : r <= 2 ? C.shadow : TUN_IN; // the mouth, darkening into the tunnel
      else { const course = r % 2 ? (xx + 2) % 6 === 0 : xx % 6 === 0; c = r === 6 || Math.abs(dx) > 13 ? (C.tun || TUN)[0] : Math.abs(dx) < MW[r] + 1.6 ? (C.tun || TUN)[4] : course ? (C.tun || TUN)[1] : (C.tun || TUN)[pickI(5, 0.62 + (hh(xx, yy) - 0.5) * 0.3 + (r <= 1 ? -0.15 : 0), xx, yy)]; } // dressed sandstone blocks, a light arch ring
      put(xx, yy, c); }
    for (let xx = tx - 14; xx <= tx + 13; xx++) { const j = at(xx, ty - dir); if (j >= 0 && soft(Kr[j])) put(xx, ty - dir, C.shadow, 0.4); } }
  for (const o of plan.obstacles || []) { if (o.y < y0 - 4 || o.y > y0 + h + 4) continue; // Czech hedgehogs, mined stakes, dragon's teeth
    if (o.kind === 'hedgehog') { for (let k = -2; k <= 2; k++) { put(o.x + k, o.y + k, C.shadow); put(o.x + k, o.y - k, C.shadow); } put(o.x + 1, o.y - 1, C.conc[3]); put(o.x - 1, o.y + 1, C.conc[3]); put(o.x + 3, o.y - 2, C.shadow, 0.35); }
    else if (o.kind === 'stake') { put(o.x, o.y, C.beam); put(o.x, o.y + 1, C.beam); put(o.x, o.y + 2, C.fence); put(o.x + 1, o.y + 2, C.dark); put(o.x + 1, o.y - 1, C.shadow, 0.35); }
    else if (o.kind === 'trap') { for (let dy = -1; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) put(o.x + dx, o.y + dy, dy < 0 ? C.conc[3] : dx === 2 ? C.conc[0] : C.conc[1]); for (let dx = -1; dx <= 3; dx++) put(o.x + dx, o.y + 2, C.shadow, 0.5); put(o.x, o.y - 2, C.snowRoof ? C.snowRoof[3] : C.conc[3]); } // a dragon's tooth block of the depot's tank trap, snow on its top
    else if (o.kind === 'buffer') { for (let k = -4; k <= 4; k++) { put(o.x + k, o.y, C.fire[1]); put(o.x + k, o.y + 1, C.dark); } }
    else { put(o.x, o.y, C.conc[3]); put(o.x + 1, o.y, C.conc[2]); put(o.x, o.y - 1, C.conc[1]); put(o.x + 1, o.y - 1, C.shadow); } }
  for (const wr of plan.wires || []) for (const [wx, wy] of wr) { if (wy < y0 - 2 || wy > y0 + h + 2) continue; if (wx % 6 === 0) { put(wx, wy, C.beam); put(wx, wy + 1, C.beam); } else if ((wx + wy) % 2 === 0) put(wx, wy + ((wx >> 1) % 2), C.dark); } // barbed wire on posts
  for (const br of plan.barrels || []) for (let k = 0; k < br.len; k++) { if (br.thick) { const yy = br.y + br.dir * k, tip = k === br.len - 1; put(br.x - 1, yy, tip ? C.shadow : C.conc[2]); put(br.x, yy, tip ? C.dark : C.conc[1]); put(br.x + 1, yy, C.shadow); put(br.x + 2, yy - 1, C.shadow, 0.3); continue; } put(br.x, br.y + br.dir * k, C.dark); put(br.x + 1, br.y + br.dir * k - 1, C.shadow, 0.3); } // the guns (the shore's: three pixels thick, a dark muzzle)
  for (const gt of plan.gantries || []) { if (gt.h) { for (let xx = gt.x0; xx <= gt.x1; xx++) { put(xx, gt.y, C.crane[(xx >> 1) % 2]); put(xx + 1, gt.y - 1, C.shadow, 0.35); } continue; } if (gt.y1 < y0 || gt.y0 > y0 + h) continue; for (let yy = gt.y0; yy <= gt.y1; yy++) { put(gt.x, yy, C.crane[(yy >> 1) % 2]); put(gt.x + 1, yy - 1, C.shadow, 0.35); } } // a gantry crane over the slipways
  for (const cr of plan.cranes || []) { if (cr.y + 14 < y0 || cr.y - 14 >= y0 + h) continue; // a crane: a dark base on the quay, a yellow lattice jib over the water, its shadow
    for (let k = 1; k <= 11; k++) put(Math.round(cr.x + cr.dx * k) + 2, Math.round(cr.y + cr.dy * k) - 2, C.shadow, 0.35);
    for (let yy = -1; yy <= 1; yy++) for (let xx = -1; xx <= 1; xx++) put(cr.x + xx, cr.y + yy, C.hull[0]);
    for (let k = 1; k <= 11; k++) put(Math.round(cr.x + cr.dx * k), Math.round(cr.y + cr.dy * k), C.crane[k % 2]); put(Math.round(cr.x + cr.dx * 11), Math.round(cr.y + cr.dy * 11) - 1, C.shadow); }
  for (const hp of plan.heaps || []) for (let yy = Math.floor(hp.y - hp.r); yy <= hp.y + hp.r; yy++) for (let xx = Math.floor(hp.x - hp.r); xx <= hp.x + hp.r; xx++) { // coal or gravel heaps
    const dx = (xx + 0.5 - hp.x) / hp.r, dy = (yy + 0.5 - hp.y) / hp.r, q = 1 - dx * dx - dy * dy; if (q <= 0) continue; const l = 0.2 + q * 0.4 + (-dx + dy) * 0.25;
    put(xx, yy, hp.logs ? C.hull[pickI(3, l + ((xx + yy) % 3 === 0 ? 0.25 : 0), xx, yy)] : hp.coal ? C.char[pickI(3, l, xx, yy)] : C.gravel[pickI(3, l, xx, yy)]); }
  for (const sm of plan.steam || []) for (let k = 0; k <= 6; k++) { const px = sm.x + WIND[0] * k * 4, py = sm.y + WIND[1] * k * 4, r = sm.r * (0.7 + k * 0.12); // steam from a cooling tower, white and dissolving downwind
    for (let yy = Math.floor(py - r); yy <= py + r; yy++) for (let xx = Math.floor(px - r); xx <= px + r; xx++) { const dd = Math.hypot(xx + 0.5 - px, yy + 0.5 - py) / r; if (dd < 1 && hh(xx * 5, yy * 3) < 0.8 - dd * 0.3) put(xx, yy, SMOKE[3], (0.36 - k * 0.045) * (1 - dd * 0.5)); } }
  for (const sk of plan.stacks || []) for (let k = 1; k <= (sk.big ? 8 : 5); k++) { const px = sk.x + WIND[0] * k * 3, py = sk.y + WIND[1] * k * 3, r = 1.2 + k * 0.5; // a thin smoke plume from the chimney
    for (let yy = Math.floor(py - r); yy <= py + r; yy++) for (let xx = Math.floor(px - r); xx <= px + r; xx++) if (Math.hypot(xx + 0.5 - px, yy + 0.5 - py) < r && hh(xx * 7, yy * 3) < 0.7) put(xx, yy, SMOKE[Math.min(3, 1 + (k >> 1))], 0.34 - k * 0.04); }
  for (const t of plan.trees) { if (t.y + t.r + 4 < y0 || t.y - t.r - 4 >= y0 + h) continue;
    if (t.palm && t.stump) { put(t.x, t.y, C.tree[0]); put(t.x + 1, t.y, C.tree[1]); put(t.x, t.y - 1, C.tree[1]); put(t.x + 1, t.y - 1, C.tree[2]); for (let k = 1; k <= 4; k++) put(t.x + 1 + k, t.y - 1 - (k >> 1), C.tree[k % 2 ? 3 : 2]); put(t.x + 2, t.y - 2, C.shadow, 0.35); continue; } // a palm shot off, its crown on the ground
    if (t.palm) { palmPix(t, put); continue; }
    if (t.bare) { bareTreePix(t, put); continue; } // winter: a leafless tree with snow on its branches
    if (t.scrub) { for (let yy = -2; yy <= 2; yy++) for (let xx = -2; xx <= 2; xx++) { const dd = xx * xx + yy * yy; if (dd > 5) continue; put(t.x + xx + 2, t.y + yy - 2, C.shadow, 0.35); } for (let yy = -2; yy <= 2; yy++) for (let xx = -2; xx <= 2; xx++) { const dd = xx * xx + yy * yy; if (dd > 5) continue; put(t.x + xx, t.y + yy, C.field.crop[pickI(4, 0.45 + (-xx + yy) * 0.12, t.x + xx, t.y + yy)]); } continue; } // desert scrub
    for (let yy = -t.r; yy <= t.r; yy++) for (let xx = -t.r; xx <= t.r; xx++) if (xx * xx + yy * yy <= t.r * t.r) put(t.x + xx + 2, t.y + yy - 2, C.shadow, 0.4);
    for (let yy = -t.r; yy <= t.r; yy++) for (let xx = -t.r; xx <= t.r; xx++) { const dd = (xx * xx + yy * yy) / (t.r * t.r); if (dd > 1) continue;
      if (dd > 0.72) { put(t.x + xx, t.y + yy, C.tree[0]); continue; }
      if (t.fruit && dd < 0.7 && hh(t.x * 5 + xx, t.y * 3 + yy) < 0.14) { put(t.x + xx, t.y + yy, hh(t.x, t.y) < 0.5 ? C.fruit[0] : C.fruit[1]); continue; }
      const l = 0.42 + 0.38 * (-0.55 * xx / t.r + 0.75 * yy / t.r) + 0.3 * (Math.sqrt(1 - dd) - 0.5) + (t.fruit ? 0.12 : t.v === 4 ? 0.2 : (t.v - 1) * 0.05); put(t.x + xx, t.y + yy, (t.autumn ? AUTUMN : C.tree)[pickI(6, clamp(l, 0, 1), t.x + xx, t.y + yy)]); } }
  for (const q of plan.plots || []) { if (q.y + q.h < y0 || q.y >= y0 + h) continue; // a kitchen garden: rows of crops between low earth banks
    for (let yy = q.y; yy < q.y + q.h; yy++) for (let xx = q.x; xx < q.x + q.w; xx++) { const e = xx === q.x || yy === q.y || xx === q.x + q.w - 1 || yy === q.y + q.h - 1, row = q.ori === 'h' ? (yy - q.y) % 2 === 1 : (xx - q.x) % 2 === 1;
      put(xx, yy, e ? C.field.hedge[(hh(xx, yy) * 3) | 0] : row ? C.field.crop[pickI(4, 0.45 + (hh(xx * 3, yy) - 0.5) * 0.7, xx, yy)] : C.field.soil[pickI(4, 0.4, xx, yy)]); } }
  for (const tf of plan.tufts || []) { if (tf.y + 3 < y0 || tf.y - 3 >= y0 + h) continue; // weeds and dry grass tufts, here and there along walls and tracks
    const g = tf.k === 'weed' ? [C.field.crop[1], C.field.crop[2], C.field.crop[3]] : [C.grass[0], C.grass[1], C.field.wheat[2]], n = tf.n || 3;
    put(tf.x + 1, tf.y - 1, C.shadow, 0.28); put(tf.x, tf.y, g[0]); for (let k = 0; k < n; k++) { const dx = ((hh(tf.x + k, tf.y) * 3) | 0) - 1, dy = 1 + ((hh(tf.x, tf.y + k) * 2) | 0); put(tf.x + dx, tf.y + dy, g[1 + (k & 1)]); put(tf.x + dx, tf.y + dy - 1, g[0]); } }
  if (plan.cliffs) paintCliffShade(plan, put, y0, h); // (Iron Forest) each cliff shades the ledge below it
  if (plan.conifers) paintConifers(plan, put, y0, h);
  if (plan.avalanche) paintAlpine(plan, put, y0, h); // (winter) avalanche fences, the ski jump's lines, the cable car
  if (plan.gorge) paintGorge(plan, put, y0, h); // (winter) the gorge finale's tunnel mouths and the wrecks on the river
  if (plan.wallL) for (let sr = 0; sr < h; sr++) { const y = y0 + h - 1 - sr, e = plan.wallL[y]; if (e < 0) continue; const n = 5 + Math.round(vn(y * 0.05, 3) * 4); for (let k = 1; k <= n; k++) { const x = Math.round(e) + k; if (x >= 0 && x < W && Kr[y * W + x] !== K.CLIFF && Kr[y * W + x] !== K.RAVINE) put(x, y, C.shadow, 0.35); } } // a left wall throws its shadow on the floor
  for (const sp of plan.spills || []) for (let yy = -sp.r; yy <= sp.r; yy++) for (let xx = Math.round(-sp.r * 1.4); xx <= sp.r * 1.4; xx++) { const e = Math.hypot(xx / 1.4, yy) / sp.r + (vn((sp.x + xx) * 0.2, (sp.y + yy) * 0.2) - 0.5) * 0.5; if (e < 1) put(sp.x + xx, sp.y + yy, e < 0.6 ? C.deep[0] : C.char[1]); } // spilt oil
  for (const pp of plan.pipes || []) for (let q = 0; q + 1 < pp.length; q++) { const [ax, ay] = pp[q], [bx, by] = pp[q + 1], n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2); if (Math.max(ay, by) < y0 - 2 || Math.min(ay, by) > y0 + h + 2) continue; // a pipeline on low supports
    for (let k = 0; k <= n; k++) { const px = Math.round(ax + (bx - ax) * k / n), py = Math.round(ay + (by - ay) * k / n); put(px, py, C.conc[1]); put(px + 1, py, C.conc[1]); put(px, py + 1, C.side[2]); put(px + 1, py + 1, C.side[2]); } put(ax + 2, ay - 1, C.shadow, 0.4); put(ax, ay - 1, C.hatch); }
  for (const pj of plan.pumps || []) { if (pj.y < y0 - 8 || pj.y > y0 + h + 8) continue; const { x: px, y: py, d } = pj; for (let k = -3; k <= 5; k++) { put(px + k + 1, py - 2, C.shadow, 0.4); put(px + k, py + 1, C.conc[2]); put(px + k, py, C.conc[0]); } put(px + 5 * d, py + 1, C.hatch); put(px + 5 * d, py, C.hatch); put(px + 5 * d, py - 1, C.hatch); put(px, py - 1, C.dark); put(px + 1, py - 1, C.dark); // a pumpjack: its beam, the horsehead, the base, an oil stain
    for (let yy = -3; yy <= 2; yy++) for (let xx = -2; xx <= 3; xx++) if (xx * xx + yy * yy < 7) put(px + 1 + xx, py - 4 + yy, C.char[0], 0.45); }
  for (const dk of plan.derricks || []) { if (dk.y < y0 - 24 || dk.y > y0 + h + 24) continue; oilPix.derrick(put, dk.x, dk.y, 1); if (dk.pit) oilPix.pit(put, dk.x + dk.pit * 12, dk.y - 2); if (dk.flare) oilPix.flare(put, dk.x, dk.y, dk.flare); } // lattice derricks (with a mud pit, some with a flare stack)
  for (const ind of plan.industry || []) { if (ind.y < y0 - 40 || ind.y > y0 + h + 40) continue; oilPix[ind.kind](put, ind.x, ind.y); } // industry with chimneys
  for (const pf of plan.platforms || []) { if (pf.y < y0 - 30 || pf.y > y0 + h + 30) continue; oilPix.platform(put, pf.x, pf.y); } // an offshore rig out at sea
  for (const sg of plan.sangars || []) { if (sg.y < y0 - 9 || sg.y > y0 + h + 9) continue; for (let k = 0; k < sg.r * 5; k++) { const a = k / (sg.r * 5) * 5.4 + 0.4 + (sg.x > W / 2 ? 3.14 : 0), px = Math.round(sg.x + Math.cos(a) * sg.r), py = Math.round(sg.y + Math.sin(a) * sg.r), l = hh(k, sg.s * 9); // a stone sangar on a ledge, open at the back
      put(px + 1, py - 2, C.shadow, 0.4); put(px, py, l > 0.6 ? C.stone[2] : l > 0.3 ? C.stone[1] : C.stone[0]); put(px + 1, py, l > 0.5 ? C.stone[1] : C.stone[0]); put(px, py - 1, C.stone[0]); } }
  for (const vd of plan.viaducts || []) for (const pyy of vd.piers) { if (pyy < y0 - 6 || pyy > y0 + h + 6) continue; for (let yy = pyy; yy < pyy + 4; yy++) { put(vd.x - 11, yy, C.stone[1]); put(vd.x - 12, yy, C.stone[0]); put(vd.x + 10, yy, C.stone[2]); put(vd.x + 11, yy, C.stone[0]); for (let k = 12; k < 20; k++) put(vd.x + k, yy - 2, C.deep[0], 0.6); } } // the viaduct's piers either side of the deck, their shadow down into the ravine
  for (const vd of plan.viaducts || []) for (let yy = vd.y0; yy <= vd.y1; yy++) for (let k = 10; k < 16; k++) put(vd.x + k, yy - 1, C.deep[0], 0.45); // the deck's shadow on the ravine's far wall
  for (const wg of plan.wagons || []) { if (wg.y + 16 < y0 || wg.y - 16 > y0 + h) continue; for (let yy = -13; yy <= 13; yy++) for (let xx = -6; xx <= 5; xx++) { const edge = Math.abs(yy) === 13 || xx === -6 || xx === 5; put(wg.x + xx + 2, wg.y + yy - 2, C.shadow, 0.35); // a wagon on the siding: a boxcar's ribbed roof or a flatcar's load
      put(wg.x + xx, wg.y + yy, wg.burn ? (hh(xx, yy) < 0.5 ? C.char[0] : C.char[2]) : edge ? C.hull[0] : wg.kind === 'box' ? (yy % 4 === 0 ? C.hull[1] : C.hull[2]) : (Math.abs(yy) < 8 && Math.abs(xx) < 4 ? C.canvas[2] : C.hull[1])); } }
  for (const cn of plan.canopies || []) for (let y = Math.max(cn.y0, y0); y <= Math.min(cn.y1, y0 + h); y++) for (let x = cn.x0; x <= cn.x1; x++) put(x, y, x === cn.x0 ? C.hatch : y % 4 === 0 ? C.canvas[0] : C.canvas[1]); // the platform's canopy
  for (const dr of plan.drums || []) { put(dr.x, dr.y, C.hull[0]); put(dr.x + 1, dr.y, C.char[2]); put(dr.x, dr.y - 1, C.char[2]); put(dr.x + 1, dr.y - 1, C.hull[0]); }
  for (const pt of plan.pits || []) { if (pt.y + pt.r + 3 < y0 || pt.y - pt.r - 3 >= y0 + h) continue; const n = Math.max(8, Math.round(pt.r * 2.4)); // a pit's ring of sandbags, each bag drawn, lit from the upper left
    for (let k = 0; k < n; k++) { const a = k / n * 6.283, bx = pt.x + Math.cos(a) * pt.r, by = pt.y + Math.sin(a) * pt.r, lit = -Math.cos(a) + Math.sin(a); put(Math.round(bx + Math.cos(a) * 2) + 1, Math.round(by + Math.sin(a) * 2) - 1, C.shadow, 0.35);
      for (let q = -1; q <= 1; q++) put(Math.round(bx - Math.sin(a) * q * 0.9), Math.round(by + Math.cos(a) * q * 0.9), q === 1 ? C.bag[3] : C.bag[lit > 0.4 ? 0 : lit > -0.6 ? 1 : 2]); put(Math.round(bx + Math.cos(a)), Math.round(by + Math.sin(a)), C.bag[2]); } }
  for (const cl of plan.coils || []) for (let q = 0; q + 1 < cl.length; q++) { const [ax, ay] = cl[q], [bx, by] = cl[q + 1], Lg = Math.hypot(bx - ax, by - ay) || 1, n = Math.ceil(Lg / 0.35), ux = (bx - ax) / Lg, uy = (by - ay) / Lg; // concertina wire: coils looping along the belt, iron pickets
    if (Math.max(ay, by) + 4 < y0 || Math.min(ay, by) - 4 >= y0 + h) continue;
    for (let k = 0; k < n; k++) { const px = ax + (bx - ax) * k / n, py = ay + (by - ay) * k / n, ph = (q * n + k) * 0.55, o = Math.sin(ph) * 2.2, f = Math.cos(ph); put(Math.round(px - uy * o + ux * f * 0.8), Math.round(py + ux * o + uy * f * 0.8), f > 0 ? C.wire[0] : C.wire[1]); }
    for (let k = 0; k < Lg; k += 8) { const px = Math.round(ax + ux * k), py = Math.round(ay + uy * k); put(px, py, C.wire[2]); put(px, py + 1, C.wire[2]); put(px, py - 1, C.wire[2]); put(px + 1, py - 2, C.shadow, 0.35); } }
  for (const mn of plan.mines || []) { if (mn.y < y0 - 2 || mn.y > y0 + h + 2) continue; put(mn.x, mn.y, C.spoil[1]); put(mn.x + 1, mn.y, C.spoil[1]); put(mn.x, mn.y - 1, C.spoil[0]); put(mn.x + 1, mn.y - 1, C.spoil[0]); } // buried mines: only small scars in the sand
  for (const sg of plan.signs || []) { if (sg.y < y0 - 4 || sg.y > y0 + h + 4) continue; put(sg.x, sg.y, C.hatch); put(sg.x, sg.y + 1, C.hatch); put(sg.x, sg.y - 1, C.hatch); put(sg.x + 1, sg.y - 2, C.shadow, 0.35); // a marker post with a warning sign
    if (sg.k) { put(sg.x - 1, sg.y + 2, C.dome[4]); put(sg.x, sg.y + 2, C.fire[2]); put(sg.x + 1, sg.y + 2, C.dome[4]); put(sg.x - 1, sg.y + 3, C.dome[4]); put(sg.x, sg.y + 3, C.dome[4]); put(sg.x + 1, sg.y + 3, C.dome[4]); } else { put(sg.x - 1, sg.y + 1, C.fire[2]); put(sg.x + 1, sg.y + 1, C.fire[2]); } }
  for (const br of plan.barriers || []) { if (br.y < y0 - 2 || br.y > y0 + h + 2) continue; for (let xx = br.x0; xx <= br.x1; xx++) { put(xx, br.y, (((xx - br.x0) >> 1) % 2) ? C.dome[4] : C.fire[2]); put(xx + 1, br.y - 1, C.shadow, 0.35); } } // a barrier pole across the road
  for (const wl of plan.wells || []) { if (wl.y + 4 < y0 || wl.y - 4 >= y0 + h) continue; // a well: a stone ring round dark water, a wooden frame across it, its shadow
    for (let yy = -4; yy <= 4; yy++) for (let xx = -4; xx <= 4; xx++) { const rr = Math.hypot(xx, yy); if (rr < 3.6) put(wl.x + xx + 1, wl.y + yy - 1, C.shadow, 0.35); }
    for (let yy = -3; yy <= 3; yy++) for (let xx = -3; xx <= 3; xx++) { const rr = Math.hypot(xx + 0.5, yy + 0.5); if (rr < 1.6) put(wl.x + xx, wl.y + yy, C.dark); else if (rr < 3.2) put(wl.x + xx, wl.y + yy, (xx < 0 || yy >= 0) ? C.wash[0][3] : C.wash[0][1]); }
    for (let xx = -3; xx <= 2; xx++) put(wl.x + xx, wl.y, C.beam); }
  for (const nt of plan.nets || []) { if (nt.y + nt.ry + 4 < y0 || nt.y - nt.ry - 4 >= y0 + h) continue; // a sand-coloured camouflage net on poles: blotched, a mesh, a ragged edge; what is under it is only a darker shape
    const ex = (xx, yy) => Math.hypot(xx / nt.rx, yy / nt.ry) + (vn((nt.x + xx) * 0.4, (nt.y + yy) * 0.4 + nt.s) - 0.5) * 0.35;
    for (let yy = -nt.ry - 2; yy <= nt.ry + 2; yy++) for (let xx = -nt.rx - 2; xx <= nt.rx + 2; xx++) if (ex(xx, yy) < 1) put(nt.x + xx + 3, nt.y + yy - 3, C.shadow, 0.3);
    for (let yy = -nt.ry - 2; yy <= nt.ry + 2; yy++) for (let xx = -nt.rx - 2; xx <= nt.rx + 2; xx++) { const e = ex(xx, yy); if (e >= 1) continue; const bl = vn((nt.x + xx) * 0.22 + nt.s, (nt.y + yy) * 0.22), mesh = (xx + yy) % 3 === 0 || (xx - yy) % 3 === 0;
      let c2 = bl > 0.62 ? C.net[1] : bl < 0.35 ? C.net[4] : C.net[3]; if (mesh) c2 = bl > 0.62 ? C.net[0] : C.net[2]; if (nt.under && !mesh && Math.abs(xx) < nt.rx * 0.5 && Math.abs(yy) < nt.ry * 0.45) c2 = C.net[1]; if (e > 0.9 && hh(nt.x + xx, nt.y + yy) < 0.5) c2 = C.net[0]; put(nt.x + xx, nt.y + yy, c2); } }
  if (plan.pylons) { const py = plan.pylons; for (let k = 0; k + 1 < py.length; k++) { const a = py[k], b = py[k + 1]; if (Math.max(a.y, b.y) < y0 - 4 || Math.min(a.y, b.y) > y0 + h + 4) continue; // the cables, sagging a little, their shadow on the ground
      for (const dx of [-3, 3]) for (let yy = a.y; yy <= b.y; yy++) { const t = (yy - a.y) / (b.y - a.y), xx = Math.round(lerp(a.x, b.x, t) + dx); put(xx + 2, yy - 2, C.shadow, 0.18); put(xx, yy, C.dark, 0.55); } }
    for (const p of py) { if (!p.ok || p.y < y0 - 6 || p.y > y0 + h + 6) continue; for (let d = -3; d <= 3; d++) { put(p.x + d + 2, p.y + d - 2, C.shadow, 0.3); put(p.x + d, p.y + d, C.conc[0]); put(p.x + d, p.y - d, C.conc[0]); } // a lattice pylon: its square base, the cross bracing, the crossarm
      for (let d = -3; d <= 3; d++) { put(p.x - 3, p.y + d, C.dark); put(p.x + 3, p.y + d, C.dark); } for (let d = -6; d <= 6; d++) put(p.x + d, p.y, C.conc[1]); } }
  // soot around gutted and burning houses
  for (const it of items) { if (!(it.dmg >= 3 || it.fire) || it.y0 + it.h + 4 < y0 || it.y0 - 4 >= y0 + h) continue;
    for (let yy = it.y0 - 4; yy < it.y0 + it.h + 4; yy++) for (let xx = it.x0 - 4; xx < it.x0 + it.w + 4; xx++) { const o = at(xx, yy); if (o < 0 || Kr[o] === K.BLDG || Br[o] === it.id) continue;
      const dd = Math.max(it.x0 - xx, xx - (it.x0 + it.w - 1), it.y0 - yy, yy - (it.y0 + it.h - 1)); if (dd > 0 && hh(xx * 3, yy * 7) < 0.75 - dd * 0.17) put(xx, yy, C.char[0], 0.42); } }
  if (opts && opts.night) paintNight(plan, d, y0, h);
  const fput = opts && opts.night ? (x, y, c, a) => put(x, y, nightC(c), a) : put; // at night the smoke is graded like the ground, the flames stay bright
  if (!(opts && opts.noFx)) for (const f of plan.fires) { const bx = fireBox(f); if (bx.y1 < y0 || bx.y0 >= y0 + h) continue; fireFx(plan, f, 0, fput); }
}
// Night (opts.night, Enigma level 3): a moonlit grade over everything painted so far (darker, less saturated, blue), with the blackout's
// lit windows turned dark, then the plan's own lights added on top (nightLights). Fires are drawn after it, at full brightness. Every light
// comes from the plan, not from pixels, so a chunk painted in bands is the same as one painted whole.
const nightC = c => { if (c[0] > 190) return c; const l = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]; return [(l + (c[0] - l) * 0.4) * 0.42 + 6, (l + (c[1] - l) * 0.4) * 0.48 + 9, (l + (c[2] - l) * 0.4) * 0.66 + 24]; }; // the grade for one colour; fire colours pass
function paintNight(plan, d, y0, h) {
  const W = plan.W, L = plan.L, lit = C.lit, dk = C.dark;
  for (let sr = 0; sr < h; sr++) { const y = y0 + h - 1 - sr; if (y < 0 || y >= L) continue;
    for (let x = 0, o = sr * W * 4; x < W; x++, o += 4) { let r = d[o], g = d[o + 1], b = d[o + 2];
      if (r === lit[0] && g === lit[1] && b === lit[2]) { r = dk[0]; g = dk[1]; b = dk[2]; } // blacked out
      const l = 0.299 * r + 0.587 * g + 0.114 * b; d[o] = (l + (r - l) * 0.4) * 0.42 + 6; d[o + 1] = (l + (g - l) * 0.4) * 0.48 + 9; d[o + 2] = (l + (b - l) * 0.4) * 0.66 + 24; } }
  const add = (x, y, c, a) => { const sr = y0 + h - 1 - y; if (x < 0 || x >= W || sr < 0 || sr >= h) return; const o = (sr * W + x) * 4; d[o] += c[0] * a; d[o + 1] += c[1] * a; d[o + 2] += c[2] * a; }; // Uint8Clamped: saturates
  for (const q of nightLights(plan)) { if (q.y + q.r < y0 || q.y - q.r >= y0 + h) continue;
    if (q.r > 0) for (let yy = Math.floor(q.y - q.r); yy <= q.y + q.r; yy++) for (let xx = Math.floor(q.x - q.r); xx <= q.x + q.r; xx++) { const e = Math.hypot(xx + 0.5 - q.x, yy + 0.5 - q.y) / q.r; if (e < 1) add(xx, yy, q.c, q.a * (1 - e) * (1 - e)); }
    if (q.px) for (const [xx, yy, c] of q.px) add(xx, yy, c, 1); }
}
// ---------- clouds ----------
// Cloud types for the game's sky, as pixel sprites in its style: a density field from overlapping shapes, roughened with noise, its edge in
// a few dithered steps of transparency, lit from the top left. Pure and deterministic (kind and seed in, sprite out), so the lab and the game
// get the same cloud. Types:
//   cumulus    puffy heaps, bright above, a flat grey base; they cast a shadow on the ground
//   scattered  small fair-weather puffs
//   stratus    long, flat, soft-edged sheets of grey, half see-through
//   cirrus     thin high streaks and hooks (mares' tails), faint
//   mist       low, soft, see-through banks in blue-grey (night and mist levels)
//   storm      big dark heaps with a flattened anvil above; a dark shadow
const CLOUD = {
  cumulus: { w: [56, 86], h: [28, 40], pal: HX(['#7e8aa0', '#9aa6b8', '#bcc6d2', '#dce2ea', '#f4f6f8']), alpha: 0.92, edge: 0.22, rough: 0.22, shadow: true },
  scattered: { w: [22, 36], h: [14, 20], pal: HX(['#8c98ac', '#b0bac8', '#d6dce6', '#f2f4f8']), alpha: 0.88, edge: 0.25, rough: 0.2, shadow: true },
  stratus: { w: [120, 180], h: [18, 28], pal: HX(['#6e7888', '#828c9c', '#98a2b0', '#aeb6c2']), alpha: 0.62, edge: 0.4, rough: 0.3, shadow: false },
  cirrus: { w: [90, 150], h: [22, 40], pal: HX(['#b4c0d2', '#d4deea', '#eef3f9']), alpha: 0.42, edge: 0.5, rough: 0.1, shadow: false, high: true },
  mist: { w: [100, 160], h: [26, 40], pal: HX(['#74829a', '#8a98b4', '#9eacc4']), alpha: 0.36, edge: 0.6, rough: 0.4, shadow: false },
  storm: { w: [96, 140], h: [52, 72], pal: HX(['#2c3040', '#3e4456', '#545a6e', '#6c7286', '#8a90a2']), alpha: 0.95, edge: 0.16, rough: 0.2, shadow: true },
};
const CLOUD_KINDS = Object.keys(CLOUD);
function cloud(kind, seed) {
  const T = CLOUD[kind] || CLOUD.cumulus, r = k => h32(seed, k) / 4294967296, w = Math.round(lerp(T.w[0], T.w[1], r(1))), h = Math.round(lerp(T.h[0], T.h[1], r(2)));
  const D = new Float32Array(w * h), ox = (seed % 997) * 3.1, oy = (seed % 389) * 1.7, ell = (x, y, cx, cy, rx, ry) => 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2;
  const blobs = []; let base = null; // ellipses [cx, cy, rx, ry]; base: the flat underside's row (cumulus, storm)
  if (kind === 'cumulus' || kind === 'scattered' || kind === 'storm') {
    const n = kind === 'scattered' ? 2 + (r(3) * 2 | 0) : 4 + (r(3) * 3 | 0), storm = kind === 'storm'; base = Math.round(h * 0.86);
    for (let k = 0; k < n; k++) { const f = (k + 0.5) / n, cx = w * (0.16 + 0.68 * f) + (r(10 + k) - 0.5) * w * 0.06, mid = 1 - Math.abs(f - 0.5) * 1.6, rx = w * (0.1 + r(20 + k) * 0.06) * (kind === 'scattered' ? 1.7 : 1), ry = h * ((storm ? 0.16 : 0.2) + (storm ? 0.22 : 0.28) * mid + r(30 + k) * 0.06);
      blobs.push([cx, base - ry * 0.55, rx, ry]); } // puffs on a common base, the middle ones tallest
    if (storm) blobs.push([w * (0.5 + (r(40) - 0.5) * 0.16), h * 0.17, w * 0.44, h * 0.14], [w * 0.5, h * 0.42, w * 0.2, h * 0.3], [w * 0.42, h * 0.3, w * 0.12, h * 0.2], [w * 0.58, h * 0.3, w * 0.12, h * 0.2]); } // the anvil on its tower
  else if (kind === 'cirrus') { const n = 3 + (r(3) * 4 | 0); for (let k = 0; k < n; k++) blobs.push({ y0: h * (0.15 + 0.7 * r(50 + k)), a: 2 + r(60 + k) * 4, f: 0.03 + r(70 + k) * 0.04, ph: r(80 + k) * 6.28, sl: (r(90 + k) - 0.5) * 0.25, x0: w * r(100 + k) * 0.3, x1: w * (0.6 + r(110 + k) * 0.4), th: 1.2 + r(120 + k) * 1.4 }); }
  else blobs.push([w / 2, h / 2, w * 0.48, h * 0.42]); // stratus, mist: one long sheet, its outline broken up by the noise below
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let d = -1;
    if (kind === 'cirrus') for (const f of blobs) { if (x < f.x0 || x > f.x1) continue; const t = (x - f.x0) / (f.x1 - f.x0), cy = f.y0 + f.a * Math.sin(x * f.f + f.ph) + f.sl * (x - f.x0) - (t > 0.85 ? (t - 0.85) * 40 : 0), th = f.th * Math.sin(Math.PI * Math.min(1, t * 1.1)); d = Math.max(d, 1 - ((y - cy) / Math.max(0.4, th)) ** 2); } // a streak tapering at both ends, hooked at its tip
    else for (const b of blobs) d = Math.max(d, ell(x + 0.5, y + 0.5, b[0], b[1], b[2], b[3]));
    if (kind === 'stratus' || kind === 'mist') d += (vn((x + ox) / 9, (y + oy) / 4) - 0.5) * T.rough * 2 + (vn((x + ox) / 3, (y + oy) / 3) - 0.5) * T.rough;
    else d += (vn((x + ox) / 5, (y + oy) / 5) - 0.5) * T.rough;
    if (base !== null && y > base) d -= (y - base) * 0.35; // a flat underside
    D[y * w + x] = d; }
  const at = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? -1 : D[y * w + x], data = new Uint8ClampedArray(w * h * 4), shadow = T.shadow ? new Uint8Array(w * h) : null;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const d = D[y * w + x]; if (d <= 0) continue;
    const e = Math.min(1, d / T.edge), step = e + bay(x, y) * 0.5, a = step < 0.34 ? 0.33 : step < 0.67 ? 0.66 : 1; // the edge in three dithered steps
    let l = (kind === 'storm' ? 0.5 : 0.66) + (at(x - 1, y - 1) - at(x + 1, y + 1)) * 2.6 + (0.5 - y / h) * 0.5; if (base !== null && y > base - 4) l -= 0.35; // lit from the top left, a darker base
    if (kind === 'stratus') l += ((y >> 2) & 1) * 0.08; // faint banding along the sheet
    const c = T.pal[pickI(T.pal.length, Math.max(0, Math.min(1, l)), x, y)], o = (y * w + x) * 4; data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2]; data[o + 3] = 255 * T.alpha * a;
    if (shadow && a >= 0.66) shadow[y * w + x] = 1; }
  return { kind, seed, w, h, data, shadow, high: !!T.high };
}
// the night grade alone, over a whole RGBA buffer: for a host's own ground painted by day (the game's legacy chunks in a night level)
// The sunset grade (Enigma level 1, from its first loop on): the sun is low on the left. Applied to a painted image after everything else (buildings,
// trees, the game's own ground), so it needs no plan. Land, surf and buildings go warm (amber light from the left, rose and violet in the shade); water
// (the pixels that are clearly blue) is mapped through a dusk ramp (teal, olive, gold by its lightness), and wave crests glitter in the sun's path, a
// lane along the left of the screen (x is the screen's own, so the lane stays put while the sea scrolls). d: RGBA bytes, w: the row width,
// wyAt(row): the world row of an image row (the glitter's waves are fixed to the world and drift with the scroll). Fires are drawn after it.
const SUNSEA = HX(['#14302e', '#1e4440', '#2e5a50', '#4a7458', '#8a8a58', '#c8a050', '#f0c060']), SUNGLINT = HX(['#e8b050', '#ffd070', '#fff4c0']), SUNLAND = [0.95, 0.6, 0.48, 27, 5, 20];
// The morning (level 2 in a loop): golden dawn. Every pixel goes warm and a little low in blue (a multiply), its shadows toward a cool lilac and its highlights toward gold, the
// colours a touch calmer, and the east side (the left of the screen: the sun is low there) gets an extra warm glow. Water keeps its blue. Looks only at a pixel's own colour and its
// column, so a tree redrawn over a unit matches the ground. d: RGBA bytes, w: the row width.
function morningGrade(d, w) {
  const n = d.length >> 2;
  for (let i = 0; i < n; i++) { const o = i * 4, x = i % w; let r = d[o] / 255 * 1.07, g = d[o + 1] / 255 * 0.95, b = d[o + 2] / 255 * 0.78;
    const l = Math.min(1, 0.299 * r + 0.587 * g + 0.114 * b), sh = 0.3 * (1 - l), hi = 0.2 * l;
    r = r * (1 - sh) + 0.34 * sh; g = g * (1 - sh) + 0.38 * sh; b = b * (1 - sh) + 0.66 * sh; r = r * (1 - hi) + hi; g = g * (1 - hi) + 0.85 * hi; b = b * (1 - hi) + 0.55 * hi;
    const l2 = 0.299 * r + 0.587 * g + 0.114 * b; r = l2 + (r - l2) * 0.98; g = l2 + (g - l2) * 0.98; b = l2 + (b - l2) * 0.98;
    const t = 1 - x / w, gl = 0.34 * t * Math.sqrt(t); r = 1 - (1 - r) * (1 - gl); g = 1 - (1 - g) * (1 - gl * 0.78); b = 1 - (1 - b) * (1 - gl * 0.47);
    d[o] = Math.max(0, Math.min(255, r * 255)); d[o + 1] = Math.max(0, Math.min(255, g * 255)); d[o + 2] = Math.max(0, Math.min(255, b * 255)); }
}
function hazeGrade(d, w) { /* the first loop's level 6 (dawn haze over the burning harbour city): colour taken out a fifth, a warm rose tint, the shadows lifted towards a soft violet so the ground stays readable, the highlights a touch peach. Only a pixel's own colour is read (gradeTree relies on it) */
  const n = d.length >> 2;
  for (let i = 0; i < n; i++) { const o = i * 4; let r = d[o] / 255, g = d[o + 1] / 255, b = d[o + 2] / 255;
    const l = 0.299 * r + 0.587 * g + 0.114 * b; r = l + (r - l) * 0.8; g = l + (g - l) * 0.8; b = l + (b - l) * 0.8;
    r *= 1.02; g *= 0.94; b *= 0.92; const sh = 0.16 * (1 - l); r = r * (1 - sh) + 0.42 * sh; g = g * (1 - sh) + 0.34 * sh; b = b * (1 - sh) + 0.46 * sh;
    const hi = 0.12 * l; r = r * (1 - hi) + hi; g = g * (1 - hi) + 0.8 * hi; b = b * (1 - hi) + 0.66 * hi;
    d[o] = Math.max(0, Math.min(255, r * 255)); d[o + 1] = Math.max(0, Math.min(255, g * 255)); d[o + 2] = Math.max(0, Math.min(255, b * 255)); }
}
function moonGrade(d, w, pAt) { // a loop's level 3 (the moonrise): the night's ground, already graded dark, lifted into moonlight; a little brighter toward the moon's side (right). pAt: the level's progress (0 to 1) at a row (or one number): the moon starts low and warm (amber haze over the beach) and climbs to a high, white-blue light, so the tone changes smoothly along the level. Only a pixel's own colour, its column and its row are read (gradeTree relies on it)
  const n = d.length >> 2; let p = 1, wm = 0, kb = 1;
  for (let i = 0; i < n; i++) { const o = i * 4, x = i % w; if (x === 0) { p = typeof pAt === 'function' ? pAt((i / w) | 0) : pAt === undefined ? 1 : pAt; const q = clamp(1 - p / 0.5, 0, 1); wm = q * q * 0.6; kb = 1.25 + 0.4 * clamp(p / 0.5, 0, 1); }
    const l = 0.299 * d[o] + 0.587 * d[o + 1] + 0.114 * d[o + 2], k = kb + 0.2 * x / w, mr = 0.95 + (1.4 - 0.95) * wm, mg = 1.1 + (1.0 - 1.1) * wm, mb = 1.45 + (0.72 - 1.45) * wm;
    d[o] = Math.min(255, (l + (d[o] - l) * 0.5) * mr * k + 8); d[o + 1] = Math.min(255, (l + (d[o + 1] - l) * 0.5) * mg * k + 8); d[o + 2] = Math.min(255, (l + (d[o + 2] - l) * 0.5) * mb * k + 10); }
}
function sunsetGrade(d, w, wyAt) {
  const n = d.length >> 2; let wy = 0;
  for (let i = 0; i < n; i++) { const o = i * 4, x = i % w; if (x === 0) wy = wyAt((i / w) | 0);
    const r = d[o], g = d[o + 1], b = d[o + 2], l = 0.299 * r + 0.587 * g + 0.114 * b;
    if (b - r > 40 && b >= g) { // water
      const f = clamp((l - 40) / 140, 0, 1) * (SUNSEA.length - 1), a = SUNSEA[Math.floor(f)], z = SUNSEA[Math.min(SUNSEA.length - 1, Math.ceil(f))], k = f % 1;
      let c0 = a[0] + (z[0] - a[0]) * k, c1 = a[1] + (z[1] - a[1]) * k, c2 = a[2] + (z[2] - a[2]) * k;
      const lane = Math.exp(-(((x - w * 0.2) / (w * 0.16)) ** 2)) * (0.6 + 0.4 * Math.sin(wy * 0.013 + 1.7)) * 0.72, wave = Math.sin(x * 0.19 + wy * 0.11 + Math.sin(x * 0.035 + wy * 0.05) * 8) * 0.5 + 0.5;
      const gl = lane * (0.45 + 0.55 * wave) + (hh(x * 7 + 3, wy) - 0.5) * 0.35, G = gl > 0.62 ? SUNGLINT[2] : gl > 0.5 ? SUNGLINT[1] : gl > 0.4 ? SUNGLINT[0] : null;
      if (G) { c0 = G[0]; c1 = G[1]; c2 = G[2]; } else if (gl > 0.32) { c0 = c0 * 0.6 + 94; c1 = c1 * 0.6 + 60; c2 = c2 * 0.6 + 24; }
      d[o] = c0; d[o + 1] = c1; d[o + 2] = c2;
    } else { // land, surf, buildings
      const s = 0.55 + 0.45 * Math.min(1, (l / 255) * 1.4), wx = 1.12 - 0.3 * x / w;
      d[o] = Math.min(255, (l + (r - l) * 0.7) * (SUNLAND[0] - 0.1 + 0.36 * s) * wx + SUNLAND[3]); d[o + 1] = (l + (g - l) * 0.7) * (SUNLAND[1] - 0.02 + 0.2 * s) * wx + SUNLAND[4]; d[o + 2] = (l + (b - l) * 0.7) * (SUNLAND[2] - 0.04 + 0.06 * s) + SUNLAND[5]; } }
}
function nightGrade(d) { for (let o = 0; o < d.length; o += 4) { const r = d[o], g = d[o + 1], b = d[o + 2], l = 0.299 * r + 0.587 * g + 0.114 * b; d[o] = (l + (r - l) * 0.4) * 0.42 + 6; d[o + 1] = (l + (g - l) * 0.4) * 0.48 + 9; d[o + 2] = (l + (b - l) * 0.4) * 0.66 + 24; } }
const NL = { warm: HX(['#e8c46e'])[0], warm2: HX(['#c8a05a'])[0], fire: HX(['#ff8028'])[0], furnace: HX(['#ff5a28'])[0], shift: HX(['#ff9638'])[0], steam: HX(['#ff8c46'])[0], red: HX(['#ff3428'])[0], green: HX(['#3cff78'])[0], lamp: HX(['#aaa078'])[0], flare: HX(['#ffc46e'])[0] };
// The plan's lights at night, built once per plan: about one house in ten shows a crack of light in a facade window (blocks and public buildings up
// to three), halls on a night shift glow through their painted-over north lights, chimneys and furnaces glow, cooling-tower steam is lit from
// below, and every fire lights the street around it. { x, y, r, c, a } is a glow (plan coordinates), px a list of bright pixels [x, y, colour].
function nightLights(plan) {
  if (plan.lights) return plan.lights;
  const out = [], { W, L, K: Kr, B: Br, items } = plan, kAt = (x, y) => (x < 0 || y < 0 || x >= W || y >= L) ? -1 : Kr[y * W + x];
  const facadeOf = (x, y) => { for (let kk = 1; kk <= 3; kk++) { const j = kAt(x, y + kk); if (j === K.BLDG) return items[Br[(y + kk) * W + x]]; } return null; };
  for (const it of items) {
    if (it.t === 'works') { const cx = it.x0 + it.w / 2, cy = it.y0 + it.h / 2;
      if (it.style === 'saw' && hh(it.id, 9) < 0.45) { const px = []; for (let y = it.y0 + 1; y < it.y0 + it.h - 1; y += 3) for (let x = it.x0 + 1; x < it.x0 + it.w - 1; x++) px.push([x, y, NL.shift.map(v => v * 0.45)]); out.push({ x: cx, y: cy, r: 0, px }); }
      if (it.style === 'chimney' || it.part === 'chimney') out.push({ x: cx, y: cy, r: 12, c: NL.furnace, a: 0.7 });
      if (it.part === 'cooling') out.push({ x: cx, y: cy, r: it.w * 0.9, c: NL.steam, a: 0.35 });
      continue; }
    if (!['house', 'terrace', 'block', 'farm', 'civic', 'store', 'station'].includes(it.t) || it.dmg >= 2 || it.fire || it.round) continue;
    const n = it.t === 'block' || it.t === 'civic' || it.t === 'station' ? 3 : 1;
    for (let k = 0; k < n; k++) { if (hh(it.id, 50 + k) > 0.1) continue;
      for (let tries = 0; tries < 4; tries++) { // a window on the south facade: the column every third pixel, one or two rows below the wall
        const x = it.x0 + 1 + 3 * Math.floor(hh(it.id, 60 + k * 4 + tries) * Math.max(1, (it.w - 2) / 3)), y = it.y0 - 1 - (hh(it.id, 70 + k) < 0.5 ? 0 : 1);
        if (x % 3 !== 1 || x >= it.x0 + it.w || kAt(x, y) === K.BLDG || kAt(x, y) < 0 || facadeOf(x, y) !== it) continue;
        out.push({ x: x + 0.5, y: y + 0.5, r: 6, c: NL.warm, a: 0.45, px: [[x, y, NL.warm]] }); break; } } }
  for (const f of plan.fires) if (!f.smoke) out.push({ x: f.x, y: f.y, r: Math.max(f.w, f.h) + 16, c: NL.fire, a: 0.42 });
  if (plan.pylons) for (const p of plan.pylons) if (p.ok) out.push({ x: p.x + 0.5, y: p.y + 3.5, r: 3, c: NL.red, a: 0.45, px: [[p.x, p.y + 3, NL.red]] }); // a red lamp on each pylon
  for (const AB of [plan.airbase].concat(plan.airbases || [])) if (AB && AB.lamps) { for (const lp of AB.lamps) out.push({ x: lp.x + 0.5, y: lp.y + 0.5, r: 3.5, c: NL.flare, a: 0.4, px: [[lp.x, lp.y, NL.flare]] }); // the flarepath, the control tower's windows
    if (AB.tower) { const b = AB.tower; out.push({ x: b.x0 + b.w / 2, y: b.y0 - 1, r: 6, c: NL.warm, a: 0.35, px: [[b.x0 + 3, b.y0 - 1, NL.warm], [b.x0 + 8, b.y0 - 1, NL.warm]] }); } }
  if (plan.yard) { const YD = plan.yard; // signal lamps, hooded yard lamps, the signal box's windows
    for (const sg of YD.signals) out.push({ x: sg.x + 0.5, y: sg.y + 2.5, r: 3.5, c: sg.red ? NL.red : NL.green, a: 0.5, px: [[sg.x, sg.y + 2, sg.red ? NL.red : NL.green]] });
    for (const lp of YD.lamps) out.push({ x: lp.x + 0.5, y: lp.y - 1, r: 15, c: NL.lamp, a: 0.17 });
    if (YD.box) { const b = YD.box; out.push({ x: b.x0 + b.w / 2, y: b.y0 - 1, r: 6, c: NL.warm, a: 0.35, px: [[b.x0 + 3, b.y0 - 1, NL.warm], [b.x0 + 7, b.y0 - 1, NL.warm]] }); } }
  return (plan.lights = out);
}
// The desert's domed hall (it takes the church's place and footprint, never a minaret): a big white dome over the crossing, a small dome on
// the front tower, a half dome over the apse, flat plastered roofs on the nave and the transepts. Domes are lit from the upper left.
function domeLit(dx, dy, dd) { return 0.42 + 0.42 * ((LIGHT_R ? 0.55 : -0.55) * dx + 0.75 * dy) + 0.25 * (Math.sqrt(Math.max(0, 1 - dd * dd)) - 0.5); }
function domedHallPix(b, x, y) {
  const D = b.church.dome, ddx = (x + 0.5 - D.x) / D.r, ddy = (y + 0.5 - D.y) / D.r, dd = Math.hypot(ddx, ddy);
  if (dd < 1) { if (dd > 0.86) return C.dome[0]; if (dd < 0.16) return C.dome[4]; if (dd < 0.27) return C.dome[1]; return C.dome[pickI(5, domeLit(ddx, ddy, dd), x, y)]; } // the drum's rim, a lantern on top
  if (b.part === 'tower' || b.part === 'apse') { const cx = b.part === 'apse' ? b.acx : b.x0 + b.w / 2, cy = b.part === 'apse' ? b.acy : b.y0 + b.h / 2, r = b.part === 'apse' ? b.r : b.w / 2, ex = (x + 0.5 - cx) / r, ey = (y + 0.5 - cy) / r, e = Math.hypot(ex, ey);
    if (e < 1) return e > 0.8 ? C.dome[0] : C.dome[pickI(5, domeLit(ex, ey, e), x, y)];
    return C.wash[0][1]; }
  const lx = x - b.x0, ly = b.y0 + b.h - 1 - y; return roofPix(lx, ly, { w: b.w, h: b.h, style: 'flat', wash: 0, t: b.t, seed: b.seed }, null, x, y);
}
// A date palm from above: 6 or 7 fronds radiating from a dark heart, lighter along each frond and toward the light, dark at the tips; its shadow first
function palmPix(t, put) {
  const R = t.r + 1.2, rot = hh(t.x, t.y) * 6.283, nf = 6 + ((hh(t.y, t.x) * 2) | 0), TAU = 6.283;
  const on = (xx, yy) => { const d = Math.hypot(xx, yy); if (d > R) return 0; if (d < 1.1) return 2; const a = Math.atan2(yy, xx) - rot, g = Math.abs((((a * nf / TAU) % 1) + 1.5) % 1 - 0.5) * TAU / nf * d; return g < 0.62 + 0.45 * (1 - d / R) ? 1 : 0; };
  const n = Math.ceil(R);
  for (let yy = -n; yy <= n; yy++) for (let xx = -n; xx <= n; xx++) if (on(xx, yy)) put(t.x + xx + 2, t.y + yy - 2, C.shadow, 0.4);
  for (let yy = -n; yy <= n; yy++) for (let xx = -n; xx <= n; xx++) { const o = on(xx, yy); if (!o) continue; const d = Math.hypot(xx, yy);
    if (o === 2) { put(t.x + xx, t.y + yy, C.tree[1]); continue; } if (d > R - 0.9) { put(t.x + xx, t.y + yy, C.tree[1]); continue; }
    put(t.x + xx, t.y + yy, C.tree[pickI(6, clamp(0.78 - d / R * 0.4 + (-0.4 * xx + 0.55 * yy) / R * 0.35, 0, 1), t.x + xx, t.y + yy)]); }
}
// A burning house (spec: convincing fire): an orange glow on its surroundings, flames from the core licking past the roof edge and leaning with
// the wind, embers, and a dithered smoke plume drifting downwind. t is time in seconds: paint() draws t = 0; paintFx() animates it.
const AUTUMN = HX(['#3a2a10', '#5a3c14', '#7a5418', '#9a6c1e', '#b88a2a', '#d4a83c']); // a beech turning in autumn
const TUN = HX(['#5a4a32', '#7a6644', '#968058', '#b29a6c', '#ccb486']), TUN_IN = HX(['#241c14'])[0]; // a tunnel portal's sandstone
const BLACKSMOKE = HX(['#0f0d0b', '#1c1814', '#2e2924', '#463f38']), FIRE = HX(['#fff3c4', '#f6d04a', '#f08a30', '#c63c1c']), GLOW = HX(['#ff8a32'])[0], SMOKE = HX(['#3a3532', '#5e5853', '#857e78', '#a8a19a']), WIND = [0.45, 1];
function fireFx(plan, f, t, put) {
  if (f.flare) { // a flare stack's flame (f.flare: true), its base at (f.x, f.y): a flickering teardrop leaning with the wind, a faint glow, and a thin trail of sooty smoke
    const s = f.seed, H = 5 + Math.round(vn(t * 6 + s, 3) * 3), cx = f.x, cy = f.y;
    for (let yy = -5; yy <= 9; yy++) for (let xx = -6; xx <= 6; xx++) { const r = Math.hypot(xx, (yy - 3) * 0.8) / 7; if (r < 1) put(Math.round(cx + xx), Math.round(cy + yy), GLOW, 0.2 * (1 - r) * (1 - r) * (0.75 + 0.25 * Math.sin(t * 11 + s))); }
    for (let k = 0; k < H; k++) { const u = k / H, hw = (1 - u) * 1.9 + 0.4 + (vn(k * 1.7 + s, t * 9) - 0.5) * 0.8, ox = WIND[0] * k * 0.3 + Math.sin(t * 13 + k * 0.9 + s) * 0.5 * u, c = u < 0.3 ? FIRE[2] : u < 0.75 ? FIRE[1] : FIRE[0];
      for (let i = -Math.floor(hw); i <= Math.floor(hw); i++) put(Math.round(cx + ox + i), Math.round(cy + k), Math.abs(i) >= hw - 0.4 && u < 0.75 ? FIRE[2] : c); }
    for (let k = 0; k < 7; k++) { const ph = ((k + t * 1.3) % 7) / 7, d = ph * 30, px = cx + WIND[0] * d + Math.sin(ph * 5 + s) * 1.5, py = cy + H + WIND[1] * d, r = 1.2 + ph * 4.5, a = 0.8 * (1 - ph * 0.85);
      for (let yy = Math.floor(py - r); yy <= py + r; yy++) for (let xx = Math.floor(px - r); xx <= px + r; xx++) { const q = ((xx + 0.5 - px) ** 2 + (yy + 0.5 - py) ** 2) / (r * r); if (q > 1) continue;
        if (bay(xx, yy) + 0.5 + (hh(xx * 5 + k, yy * 3 + Math.floor(t * 4)) - 0.5) * 0.5 < a * (1 - q * 0.6)) put(xx, yy, ph < 0.2 ? BLACKSMOKE[1] : BLACKSMOKE[2], 0.45); } }
    return; }
  if (f.smoke) { // a chimney's smoke (f.smoke: true): no flames, no glow; a column of black smoke rising from (f.x, f.y) and drifting with the wind, thickening as it spreads
    const s = f.seed;
    for (let k = 0; k < 10; k++) { const ph = ((k + t * 1.1) % 10) / 10, d = ph * 44, px = f.x + WIND[0] * d + Math.sin(ph * 6 + s) * 1.8, py = f.y + 1 + WIND[1] * d, r = 1.6 + ph * 6.5, a = 0.95 * (1 - ph * 0.8);
      for (let yy = Math.floor(py - r); yy <= py + r; yy++) for (let xx = Math.floor(px - r); xx <= px + r; xx++) { const q = ((xx + 0.5 - px) ** 2 + (yy + 0.5 - py) ** 2) / (r * r); if (q > 1) continue;
        if (bay(xx, yy) + 0.5 + (hh(xx * 7 + k, yy * 3 + Math.floor(t * 4)) - 0.5) * 0.45 < a * (1 - q * 0.55) * 1.2) put(xx, yy, ph < 0.15 ? BLACKSMOKE[0] : q > 0.6 ? BLACKSMOKE[3] : ph < 0.5 ? BLACKSMOKE[1] : BLACKSMOKE[2], ph < 0.15 ? 0.8 : 0.6); } }
    return; }
  const s = f.seed, cx = f.x, cy = f.y, w = f.w, x0 = f.x0, y0 = f.y0, x1 = x0 + w - 1, y1 = y0 + f.h - 1, R = Math.max(w, f.h) / 2 + 9;
  for (let yy = Math.floor(cy - R); yy <= cy + R; yy++) for (let xx = Math.floor(cx - R); xx <= cx + R; xx++) { const r = Math.hypot(xx + 0.5 - cx, yy + 0.5 - cy) / R; if (r < 1) put(xx, yy, GLOW, 0.18 * (1 - r) * (1 - r) * (0.8 + 0.2 * Math.sin(t * 9 + s))); }
  // flames break through at one to three hot spots, with a small white core, and lick a few pixels past the roof, leaning with the wind
  const nh = 1 + (s % 3), hot = []; for (let k = 0; k < nh; k++) hot.push([x0 + 1 + hh(s, k) * Math.max(1, w - 2), y0 + 1 + hh(s, k + 5) * Math.max(1, f.h - 2), 1.6 + Math.min(w, f.h) * (0.18 + hh(s, k + 9) * 0.14)]);
  for (let yy = y0 - 1; yy <= y1 + 7; yy++) for (let xx = x0 - 2; xx <= x1 + 5; xx++) {
    let heat = 0; for (const [hx, hy, hr] of hot) { const up = Math.max(0, yy - hy), dx = xx + 0.5 - hx - up * 0.4, dy = (yy + 0.5 - hy) * (yy > hy ? 0.55 : 1.2); heat = Math.max(heat, 1 - Math.hypot(dx, dy) / hr); }
    if (heat <= 0) continue;
    const v = heat * 0.95 + (vn(xx * 0.8 + (s % 97), yy * 0.6 - t * 7) - 0.5) * 0.55 - (yy > y1 ? (yy - y1) * 0.06 : 0);
    if (v > 0.82) put(xx, yy, FIRE[0]); else if (v > 0.66) put(xx, yy, FIRE[1]); else if (v > 0.5) put(xx, yy, FIRE[2]); else if (v > 0.36) put(xx, yy, FIRE[3]);
  }
  for (let k = 0; k < 4; k++) { const ph = (t * 0.8 + k / 4 + (s % 13) / 13) % 1, ex = cx + WIND[0] * ph * 14 + Math.sin(k * 3 + t * 5) * 2, ey = y1 + ph * 16; if (hh(k + s, Math.floor(t * 8)) < 0.7) put(Math.round(ex), Math.round(ey), FIRE[1]); }
  // the smoke column: dense and dark near the fire, spreading and thinning downwind
  for (let k = 0; k < 12; k++) { const ph = ((k + t * 1.4) % 12) / 12, d = ph * 64, px = cx + WIND[0] * d + Math.sin(ph * 7 + s) * 2.5, py = y1 + 2 + WIND[1] * d, r = 2.6 + ph * 8, a = 0.92 * (1 - ph * 0.85);
    for (let yy = Math.floor(py - r); yy <= py + r; yy++) for (let xx = Math.floor(px - r); xx <= px + r; xx++) { const q = ((xx + 0.5 - px) ** 2 + (yy + 0.5 - py) ** 2) / (r * r); if (q > 1) continue;
      if (bay(xx, yy) + 0.5 + (hh(xx * 7 + k, yy * 3 + Math.floor(t * 4)) - 0.5) * 0.45 < a * (1 - q * 0.6) * 1.15) put(xx, yy, ph < 0.12 ? SMOKE[0] : q > 0.55 ? SMOKE[3] : ph < 0.45 ? SMOKE[1] : SMOKE[2], ph < 0.12 ? 0.55 : 0.4); } } // see-through: the ground shows through the column // dark at the source, a lighter rim, greyer downwind
}
// The box a fire draws into (plan coordinates), for the animated layer.
// The rivers' flow for one moment t (seconds), as the game's drawRiverFlow does it: light streaks drifting with the current in four lanes
// (faster in the middle), plus glints that flash about four times a second. Returns small rectangles in plan coordinates for the caller
// to draw over the painted ground: { x, y, w, a (alpha), c (colour) }, one pixel high. Only rows y0 .. y1 are looked at.
function riverFx(plan, t, y0, y1) {
  const out = [], W = plan.W, Kr = plan.K, lo = y0 === undefined ? 0 : y0, hi = y1 === undefined ? plan.L : y1, wet = (x, y) => x >= 0 && x < W && y >= lo && y < hi && Kr[y * W + x] === K.RIVER;
  for (const R of plan.rivers || []) { if (R.yMax < lo || R.yMin > hi) continue;
    for (const lane of [-0.62, -0.22, 0.22, 0.62]) { const spd = Math.abs(lane) < 0.4 ? 20 : 12;
      for (let i = 0; i < 10; i++) {
        const x = Math.round((((i * 26 + R.flow * t * spd + lane * 97) % (W + 24)) + W + 24) % (W + 24) - 12); if (x < 0 || x >= W) continue;
        const y = Math.round(R.yc[x] + lane * R.hw[x]), ph = (i + Math.round(lane * 10) + 8) & 3; let ok = true; for (let q = 0; q < (ph === 0 ? 4 : 3); q++) if (!wet(x + q, y)) ok = false; if (!ok) continue;
        out.push({ x, y, w: ph === 0 ? 4 : 3, a: ph === 0 ? 0.75 : 0.45, c: ph === 0 ? '#e4f4fa' : '#9fd3e8' });
        if (ph === 0 && wet(R.flow > 0 ? x - 3 : x + 5, y) && wet(R.flow > 0 ? x - 2 : x + 6, y)) out.push({ x: R.flow > 0 ? x - 3 : x + 5, y, w: 2, a: 0.35, c: '#e4f4fa' }); // a fading tail behind it
      } }
    const fr = Math.floor(t * 4);
    for (let j = 0; j < 10; j++) { const hx = h32(R.id * 977 + j, fr), x = hx % W, y = Math.round(R.yc[x] + (((hx >>> 12) % 1000) / 1000 - 0.5) * 1.6 * R.hw[x]);
      if (wet(x, y) && wet(x + 1, y)) out.push({ x, y, w: 2, a: 0.7, c: (hx & 1) ? '#a8d4ee' : '#5a9ac8' }); }
  }
  if (plan.coast) { const CO = plan.coast, fr = Math.floor(t * 4), sea = (x, y) => x >= 0 && x < W && y >= lo && y < hi && Kr[y * W + x] === K.SEA;
    for (let j = 0; j < Math.ceil((hi - lo) / 6); j++) { const hx = h32(9001 + j, fr), y = lo + (hx >>> 8) % Math.max(1, hi - lo), x = hx % W; // glints on the open sea
      if (sea(x, y) && sea(x + 1, y) && plan.B[y * W + x] !== -10) out.push({ x, y, w: 2, a: 0.65, c: (hx & 1) ? '#a8d4ee' : '#5a9ac8' }); }
    if (CO.yC !== null && CO.mode === 'beach') for (let x = 0; x < W; x += 2) { const ph = Math.sin(t * 1.4 + x * 0.07) * 0.5 + 0.5, y = Math.round(CO.ycol[x] + CO.hd * (1 + ph * 2)); if (y >= lo && y < hi && sea(x, y) && ph > 0.35) out.push({ x, y, w: 2, a: 0.5 * ph, c: '#e8f2f4' }); } // the surf on a horizontal beach
    for (let y = lo; y < hi; y++) { const x = Math.round(CO.xs[y]) + (CO.cs > 0 ? 0 : -1), j = x - CO.cs; // the surf running up the beach and back
      if (j >= 0 && j < W && Kr[y * W + j] === K.BEACH && sea(x, y)) { const ph = Math.sin(t * 1.6 + y * 0.09) * 0.5 + 0.5; if (ph > 0.55) out.push({ x: CO.cs > 0 ? x : x - 1, y, w: 2, a: 0.55 * ph, c: '#e8f2f4' }); } }
  }
  return out;
}
function fireBox(f) { const R = Math.max(f.w, f.h) / 2 + 10; return { x0: Math.floor(Math.min(f.x0 - 12, f.x - R)), y0: Math.floor(Math.min(f.y0 - 14, f.y - R)), x1: Math.ceil(Math.max(f.x0 + f.w + 30, f.x + R, f.x + WIND[0] * 64 + 14)), y1: Math.ceil(f.y0 + f.h + WIND[1] * 64 + 15) }; } // everything a fire draws: its glow reaches R around it, its smoke column 64 px downwind
// Animated fire into a transparent ImageData covering the plan box bx (from fireBox), at time t.
function paintFx(plan, f, img, bx, t, night) { // night: smoke graded as in paint(opts.night)
  usePalette(plan); const d = img.data, w = bx.x1 - bx.x0, hgt = bx.y1 - bx.y0; d.fill(0);
  fireFx(plan, f, t, (x, y, c, a = 1) => { if (night) c = nightC(c); const col = x - bx.x0, row = bx.y1 - 1 - y; if (col < 0 || col >= w || row < 0 || row >= hgt) return; const o = (row * w + col) * 4, ea = d[o + 3] / 255, na = a + ea * (1 - a);
    if (na <= 0) return; d[o] = (c[0] * a + d[o] * ea * (1 - a)) / na; d[o + 1] = (c[1] * a + d[o + 1] * ea * (1 - a)) / na; d[o + 2] = (c[2] * a + d[o + 2] * ea * (1 - a)) / na; d[o + 3] = na * 255; });
  // flat roofs that carry a flak slot: mark the gun platform (painted above via b.slot)
}
// The airfield's perimeter (params.perimeter = h rows): the town is generated h rows shorter, its shares of the length scaled to match, and
// the last h rows are added after it. Along the town's end a perimeter road (a tank route joined to the main road), the fence, a grass
// verge, then the airfield's concrete apron; the main road runs on through a gate between two guard houses; every track ends at a buffer
// stop just before the fence. A town that ends at an airfield then ends at a fence, not at a cut.
// ---------- islands (preset 'islands', Enigma Run level 1) ----------
// Open sea; a chain of small islands in P.chain (shares of L), kept clear of a lane for the game's warships (plan.shipLanes); one large
// island in P.big: from the south its jetty, the village (the village preset generated on its own and clipped to the shore), fields with a
// small wood, a pond, a paddock and a farmstead, then the airbase. Ground kinds added: ROCK (rocky shore, game 'sand') and RUNWAY ('concrete').
// plan.shore: each sea pixel's distance to land (for the surf); plan.pastures: fenced paddocks where the game puts its cows.
function islands(o) {
  const P = Object.assign({}, PRESETS[o.preset] && PRESETS[o.preset].builder === 'islands' ? PRESETS[o.preset] : PRESETS.islands, o.params || {}), seed = o.seed | 0, W = P.W; /* (an archipelago preset: the islands builder with its own settings) */ /* a segment list (the Daily Sortie's temperate kit): the plan's length and where the bands and the big island lie come from the stretches; without one nothing differs from the Campaign's level 1 */
  const mains = []; let bands = null; if (P.segs) { P.L = P.segs.reduce((a, g) => a + g.n, 0) * 64; bands = []; let at = 0; for (const g of P.segs) { const y0 = at * 64, y1 = (at + g.n) * 64; at += g.n;
      if (g.t === 'island_chain' || g.t === 'island_fortress' || g.t === 'island_archipelago' || g.t === 'island_lagoon') bands.push({ y0, y1, kind: g.t === 'island_chain' ? 'chain' : g.t === 'island_fortress' ? 'fort' : g.t === 'island_lagoon' ? 'lagoon' : 'arch', p: g.p || null });
      else if (g.t === 'island_airbase') P.big = [y0 / P.L, Math.min(P.L - 1, y0 + 620) / P.L];
      else if (/^main_/.test(g.t)) mains.push({ t: g.t, y0, y1, n: g.n, next: g.next }); } /* (the mainland: stretches of generator-made land after the open sea, plan 12.21) */
    if (P.opener && !P.segs.some(g => g.t === 'island_airbase')) { P.noBig = true; P.big = [2, 3]; } if (P.mainOnly) { P.noBig = true; P.big = [2, 3]; } /* (a land arena: mainland stretches only, land from its first row) */ /* (an opener: bands of islets and open sea only, no large island; plan 12.21) */
    if (!P.big) throw new Error('islands: a segment list needs an island_airbase stretch'); }
  const L = P.L | 0, N = W * L;
  const rnd = (tag, i, j = 0) => h32(h32(seed, tag), h32(i | 0, j | 0)) / 4294967296;
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()), t0 = now();
  const Kr = new Uint8Array(N).fill(K.SEA), Br = new Int32Array(N).fill(-1), F = new Int32Array(N).fill(-1), land = new Uint8Array(N);
  const idx = (x, y) => y * W + x, inB = (x, y) => x >= 0 && x < W && y >= 0 && y < L;
  const plan = { v: 1, tunnels: [], seed, preset: 'islands', W, L, P, K: Kr, B: Br, F, parcels: [], U: new Float32Array(L), D: new Float32Array(L), mx: new Float32Array(L).fill(W / 2), aw: new Float32Array(L).fill(8),
    streets: [], items: [], trees: [], slots: [], craters: [], fires: [], squares: [], churches: [], parks: [], lots: [], bridges: [], boats: [], stage: {}, ships: [], shipLanes: [], obstacles: [], farms: [], coast: null,
    isles: [], pastures: [], airbase: null, jetty: null, village: null, quarters: [], trainRuns: [], tracks: [], stars: [], civic: [], works: [], heaps: [], steam: [], basins: [], cranes: [], stacks: [], gantries: [], wires: [], barrels: [], beachSlots: [], rivers: [], river: null };
  const addItem = it => { it.id = plan.items.length; plan.items.push(it); return it; };
  const set = (x, y, k, b = -1) => { if (inB(x, y)) { const i = idx(x, y); Kr[i] = k; Br[i] = b; } };
  const fillR = (x0, y0, w, h, k, b = -1) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(x, y, k, b); };
  const free = (x, y) => inB(x, y) && Kr[idx(x, y)] === K.MEADOW && Br[idx(x, y)] === -1; // open grass on an island, nothing on it yet
  const rectFree = (x0, y0, w, h) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (!free(x, y)) return false; return true; };
  let nSeed = 0; const sd = () => h32(seed, 90000 + nSeed++);
  const near = (w, h, cx, cy, R, ok) => { let b = null, bd = 1e9; for (let y = Math.round(cy - R); y <= cy + R; y += 2) for (let x = Math.round(cx - R); x <= cx + R; x += 2) { const d = Math.hypot(x + w / 2 - cx, y + h / 2 - cy); if (d < bd && (!ok || ok(x, y)) && rectFree(x - 1, y - 1, w + 2, h + 2)) { b = [x, y]; bd = d; } } return b; }; // the free spot for a w x h rectangle closest to (cx, cy)
  const building = (t, x0, y0, w, h, ori, front, o2) => { const n = plan.items.length, it = addItem(Object.assign({ t, x0, y0, w, h, ori, front, style: rnd(T.ISLE, 500, n) < 0.4 ? 'hip' : 'gable', roof: [0, 0, 2, 1, 0, 3][(rnd(T.ISLE, 600, n) * 6) | 0], seed: sd(), dmg: 0, run: -90000 - n }, o2 || {})); fillR(x0, y0, w, h, K.BLDG, it.id); return it; };
  const round = (cx, cy, r, o2) => { const it = addItem(Object.assign({ round: true, x0: Math.floor(cx - r), y0: Math.floor(cy - r), w: 2 * Math.ceil(r) + 2, h: 2 * Math.ceil(r) + 2, acx: cx, acy: cy, r, dmg: 0, seed: sd() }, o2));
    for (let y = it.y0; y < it.y0 + it.h; y++) for (let x = it.x0; x < it.x0 + it.w; x++) if (inB(x, y) && Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < r) set(x, y, K.BLDG, it.id); return it; };
  const tree = (x, y, r, v) => plan.trees.push({ x: Math.round(x), y: Math.round(y), r, v: v === undefined ? (rnd(T.TREE, x * 7 + 3, y) * 4) | 0 : v });
  const slot = (kind, on, x, y, r) => { const c = { kind, on, x: Math.round(x), y: Math.round(y), r, id: plan.slots.length }; plan.slots.push(c); return c; };
  const gunPit = (x, y) => { const x0 = Math.round(x) - 6, y0 = Math.round(y) - 6; fillR(x0, y0, 12, 12, K.LOT); plan.lots.push({ x0, y0, w: 12, h: 12 }); return slot('flak', 'lot', x0 + 6, y0 + 6, 4.5); }; // a gun pit in a sandbag ring
  const parcel = (x0, y0, w, h, block) => { const id = plan.parcels.length; plan.parcels.push({ block, crop: rnd(T.ISLE, 700, id) * (block >= 900 ? 0.7 : 1), /* an islet's field is never grass */ par: rnd(T.ISLE, 800, id) < 0.5 }); let n = 0;
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (free(x, y)) { const i = idx(x, y); Kr[i] = K.FIELD; F[i] = id; n++; } return n; };

  // 1. shapes. The large island: a long rounded body, its two shores wandering a little; the islets: rounded blobs with a wavy outline.
  const by0 = Math.round(L * P.big[0]), by1 = Math.round(L * P.big[1]), BL = by1 - by0, ph = rnd(T.ISLE, 1) * 6.283, ph2 = rnd(T.ISLE, 2) * 6.283;
  const bc = y => W / 2 + 5 * Math.sin(y * 0.007 + ph);
  for (let y = Math.max(0, by0); y <= Math.min(L - 1, by1); y++) { const f = Math.abs((y - by0) / BL * 2 - 1), e = Math.pow(Math.max(0, 1 - f * f * f), 1 / 3), hw = P.bigW / 2 * e;
    const a = bc(y) - hw + 5 * Math.sin(y * 0.031 + ph2) + 3 * Math.sin(y * 0.09 + ph), b = bc(y) + hw + 5 * Math.sin(y * 0.027 + ph) + 3 * Math.sin(y * 0.11 + ph2);
    for (let x = Math.max(0, Math.ceil(a)); x <= Math.min(W - 1, Math.floor(b)); x++) land[idx(x, y)] = 1; }
  const M0 = mains.length ? mains[0].y0 : L, shY = x => P.mainOnly ? -8 : M0 + 24 + 9 * Math.sin(x * 0.035 + ph) + 5 * Math.sin(x * 0.11 + ph2) + 6 * Math.sin(x * 0.013 + 1);
  const coveM = mains.find(m => m.t === 'main_cove'), cvY = x => coveM ? coveM.y0 + 64 + 8 * Math.sin(x * 0.031 + ph2) + 5 * Math.sin(x * 0.09 + ph) : L; /* (a main_cove stretch ends the mainland at a north shore of its own: land to about a chunk into the stretch, then the sea to the plan's end, plan 12.22) */
  if (mains.length) for (let x = 0; x < W; x++) { const ye = Math.min(L, Math.floor(cvY(x))); for (let y = Math.max(0, Math.ceil(shY(x))); y < ye; y++) land[idx(x, y)] = 1; } /* (the mainland: land from a wavy shore to the plan's end or to the cove, its beach and its grass from the steps below) */
  const cy0 = Math.round(L * P.chain[0]), cy1 = Math.round(L * P.chain[1]), lw = P.lane;
  const BK = bands || [{ y0: cy0, y1: cy1, kind: 'chain' }], isl = [], KIND_R = { chain: P.isleR, fort: [[30, 38], [20, 28]], arch: [[22, 30], [11, 20]], lagoon: [[20, 26], [11, 18]] }, KIND_N = { chain: P.isles, fort: [4, 5], arch: [8, 10], lagoon: [3, 3] };
  BK.forEach((bd, bi) => { const T0 = bi * 1000, lside = rnd(T.ISLE, 5 + T0) < 0.5 ? -1 : 1, lx = P.laneX !== undefined ? P.laneX /* (an opener: the port's own fairway, plan 12.22) */ : bd.kind === 'lagoon' ? (lside < 0 ? 18 + lw / 2 : W - 18 - lw / 2) /* (a lagoon band: the warships' lane at one edge, the harbour in the room that is left) */ : Math.round(lerp(18 + lw / 2, W - 18 - lw / 2, rnd(T.ISLE, 3 + T0)));
    plan.shipLanes.push({ x: lx, w: lw, y0: bd.y0, y1: bd.y0 >= by1 ? bd.y1 : Math.min(bd.y1, by0 - 50), kind: 'fairway' }); // (it ends before the jetty)
    const NN = KIND_N[bd.kind], R2 = KIND_R[bd.kind], bp = bd.p || {}, sz = Math.min(1.25, Math.max(0.8, bp.size || 1)), want = Math.max(2, Math.round((NN[0] + ((rnd(T.ISLE, 4 + T0) * (NN[1] - NN[0] + 1)) | 0)) * (1 - 0.45 * Math.min(1, Math.max(0, P.sparse || 0)))) + Math.round(Math.min(2, Math.max(-2, bp.count || 0)))), mine = []; /* (P.sparse 0..1: an archipelago day's few islands, up to 45 % fewer per band) */ let lastOk = 0;
    if (bd.kind === 'lagoon') { const e0 = lside < 0 ? lx + lw / 2 + 4 : 6, e1 = lside < 0 ? W - 6 : lx - lw / 2 - 4, rxL = Math.min(58, Math.floor((e1 - e0) / 2.5)), ryL = Math.min(Math.round(rxL * 1.35), Math.floor((bd.y1 - bd.y0) / 2.6) - 6);
      mine.push({ cx: Math.round((e0 + e1) / 2), cy: Math.round((bd.y0 + bd.y1) / 2), rx: rxL, ry: ryL, band: 'lagoon', lagoon: true, a: [rnd(T.ISLE, 15 + T0, 9000) * 6.283, rnd(T.ISLE, 16 + T0, 9000) * 6.283, rnd(T.ISLE, 17 + T0, 9000) * 6.283] }); } /* (the ring island: the first of the band, then two small islets) */
    for (let k = 0; k < 900 && mine.length < want; k++) { const shrink = Math.max(0.5, 1 - (k - lastOk) * 0.004); // an islet that will not fit gets smaller, try by try
      const bigOne = mine.length < 2, R = R2[bigOne ? 0 : 1], rx = Math.round(lerp(R[0], R[1], rnd(T.ISLE, (bigOne ? 10 : 11) + T0, k)) * shrink * sz), ry = Math.round(rx * lerp(0.62, 0.95, rnd(T.ISLE, 12 + T0, k)));
      const cx = Math.round(lerp(rx * 1.25 + 6, W - rx * 1.25 - 6, rnd(T.ISLE, 13 + T0, k))), cy = Math.round(lerp(bd.y0 + ry * 1.25 + 6, bd.y1 - ry * 1.25 - 6, rnd(T.ISLE, 14 + T0, k)));
      if (Math.abs(cx - lx) < lw / 2 + rx * 1.25 + 4) continue; // the warships' lane stays open
      if (mine.some(q => Math.hypot((q.cx - cx) / (q.rx * 1.25 + rx * 1.25 + 18), (q.cy - cy) / (q.ry * 1.25 + ry * 1.25 + 18)) < 1)) continue; // open water between islets
      lastOk = k; mine.push({ cx, cy, rx, ry, band: bd.kind, a: [rnd(T.ISLE, 15 + T0, k) * 6.283, rnd(T.ISLE, 16 + T0, k) * 6.283, rnd(T.ISLE, 17 + T0, k) * 6.283] }); }
    mine.sort((a, b) => b.rx * b.ry - a.rx * a.ry); mine.forEach((q, r) => { q.rank = r; }); isl.push(...mine); }); // (the largest islet of a band is the farm, the next one has houses, the rest are mostly gun islets and rocks)
  isl.forEach((q, n) => { q.id = n; q.type = q.band === 'lagoon' ? (q.lagoon ? 'lagoon' : q.rx < 16 ? 'rock' : 'guns') : q.band === 'fort' ? 'fort' : q.band === 'arch' ? (q.rank === 0 ? 'farm' : q.rank === 1 ? 'houses' : q.rx < 16 ? 'rock' : rnd(T.ISLE, 21, n) < 0.55 ? 'houses' : rnd(T.ISLE, 22, n) < 0.5 ? 'rock' : 'guns') : q.rank === 0 ? 'farm' : q.rank === 1 ? 'houses' : q.rank === 2 ? 'guns' : q.rx < 21 ? (rnd(T.ISLE, 20, n) < 0.6 ? 'rock' : 'guns') : rnd(T.ISLE, 21, n) < 0.3 ? 'houses' : 'guns';
    const lim = th => 1 + 0.12 * Math.sin(3 * th + q.a[0]) + 0.07 * Math.sin(5 * th + q.a[1]) + 0.04 * Math.sin(8 * th + q.a[2]);
    for (let y = Math.floor(q.cy - q.ry * 1.3); y <= q.cy + q.ry * 1.3; y++) for (let x = Math.floor(q.cx - q.rx * 1.3); x <= q.cx + q.rx * 1.3; x++) { if (!inB(x, y)) continue; const dx = (x + 0.5 - q.cx) / q.rx, dy = (y + 0.5 - q.cy) / q.ry; if (Math.hypot(dx, dy) < lim(Math.atan2(dy, dx))) land[idx(x, y)] = 2 + n; }
    if (q.type === 'lagoon') { const bx = q.rx * 0.6, by = q.ry * 0.58, mw = Math.round(q.rx * 0.34); for (let y = Math.floor(q.cy - q.ry * 1.3); y <= q.cy + q.ry * 1.3; y++) for (let x = Math.floor(q.cx - q.rx * 1.3); x <= q.cx + q.rx * 1.3; x++) { if (!inB(x, y) || land[idx(x, y)] !== 2 + n) continue; const dx = (x + 0.5 - q.cx) / bx, dy = (y + 0.5 - q.cy) / by; if (dx * dx + dy * dy < 1 || (Math.abs(x + 0.5 - q.cx) < mw && y < q.cy)) land[idx(x, y)] = 0; } } }); /* (the lagoon: the basin is cut out of the island, and a mouth to the south) */
  if (isl.length > 2 && !isl.some(q => q.type === 'guns' || q.type === 'fort') && !bands) isl[2].type = 'guns';
  if (P.climate === 'city') isl.forEach(q => { if (q.type === 'farm') q.type = 'houses'; }); /* (an archipelago day in the city's climate: its islets are built up, homes on every larger one) */
  // distance from the shore, inland (dL) and out to sea (dS): two chamfer passes each
  const dist = src => { const D = new Float32Array(N).fill(1e9); for (let i = 0; i < N; i++) if (src(i)) D[i] = 0; const R2 = 1.4142;
    for (let y = 0; y < L; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!D[i]) continue; let d = D[i]; if (x > 0) d = Math.min(d, D[i - 1] + 1); if (y > 0) { d = Math.min(d, D[i - W] + 1); if (x > 0) d = Math.min(d, D[i - W - 1] + R2); if (x < W - 1) d = Math.min(d, D[i - W + 1] + R2); } D[i] = d; }
    for (let y = L - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; if (!D[i]) continue; let d = D[i]; if (x < W - 1) d = Math.min(d, D[i + 1] + 1); if (y < L - 1) { d = Math.min(d, D[i + W] + 1); if (x < W - 1) d = Math.min(d, D[i + W + 1] + R2); if (x > 0) d = Math.min(d, D[i + W - 1] + R2); } D[i] = d; }
    return D; };
  const dL = P.mainOnly ? new Float32Array(N).fill(1e9) : dist(i => !land[i]), dS = P.mainOnly ? null : dist(i => !!land[i]); /* (a land arena has no shore: all of it is inland) */
  plan.shore = new Uint8Array(N); if (!P.mainOnly) for (let i = 0; i < N; i++) if (!land[i]) plan.shore[i] = Math.min(255, Math.round(dS[i]));
  // 2. ground: a beach or rocks along the shore (rockier on the small islets, rocks all round a rock), grass inland
  if (P.mainOnly) Kr.fill(K.MEADOW); else for (let i = 0; i < N; i++) { if (!land[i]) continue; const x = i % W, y = (i / W) | 0, q = land[i] >= 2 ? isl[land[i] - 2] : null, bw = q && q.type === 'lagoon' ? 1.5 : 2.5 + 3.5 * vn(x * 0.06 + 11, y * 0.06); /* (a lagoon's ring has a narrow beach: it is thin ground) */
    const rock = vn(x * 0.05 + 40, y * 0.05) > (q ? (q.type === 'rock' || q.type === 'guns' || q.type === 'fort' ? 0.36 : 0.55) : 0.64) - (P.climate === 'forest' ? 0.16 : 0) || (q && q.type === 'rock' && dL[i] < bw + 3); /* (the forest's climate: the rocky shores of its cliff coast) */
    Kr[i] = dL[i] <= bw ? (rock ? K.ROCK : K.BEACH) : K.MEADOW; }
  plan.stage.shapes = +(now() - t0).toFixed(2);

  if (!P.noBig) {
  // 3. the large island's village: the village preset generated on its own, its road on the island's axis, then copied in and clipped to the
  // shore. Whatever would reach the beach is left out whole (a farmstead with all its buildings, a church with all its parts); so is a house
  // that would lose the street it fronts.
  const VL = P.villageL, vy0 = by0 + 26, v = generate({ seed: h32(seed, 77), preset: 'village', params: { W, L: VL, road: { c: bc(vy0 + VL / 2), amp: 4, fr: 0.004, ph: ph2 }, damage: 0, density: [[0, 0.05], [0.3, 0.32], [0.55, 0.4], [0.8, 0.25], [1, 0.05]] } });
  const inner = (x, y) => inB(x, y) && land[idx(x, y)] === 1 && Kr[idx(x, y)] === K.MEADOW;
  const drop = new Uint8Array(v.items.length), clear = (x0, y0, w, h) => { for (let y = y0 - 2; y < y0 + h + 2; y++) for (let x = x0 - 2; x < x0 + w + 2; x++) if (!inner(x, y + vy0)) return false; return true; };
  for (const it of v.items) if (!clear(it.x0, it.y0, it.w, it.h)) drop[it.id] = 1;
  for (const f of v.farms) if (!clear(f.x0, f.y0, f.w, f.h)) for (const it of v.items) if (it.x0 >= f.x0 - 1 && it.x0 + it.w <= f.x0 + f.w + 1 && it.y0 >= f.y0 - 1 && it.y0 + it.h <= f.y0 + f.h + 1) drop[it.id] = 1;
  for (const it of v.items) if (drop[it.id] && (it.church || it.group)) for (const o2 of v.items) if ((it.church && o2.church === it.church) || (it.group && o2.group === it.group)) drop[o2.id] = 1;
  const vin = new Uint8Array(W * VL); for (let y = 0; y < VL; y++) for (let x = 0; x < W; x++) vin[y * W + x] = inner(x, y + vy0) ? 1 : 0;
  plan.items = v.items; plan.streets = v.streets; plan.parcels = v.parcels; plan.farms = v.farms; plan.churches = v.churches; plan.oldTown = v.oldTown; plan.parks = v.parks; plan.squares = v.squares;
  for (let y = 0; y < VL; y++) for (let x = 0; x < W; x++) { const j = y * W + x; if (!vin[j]) continue; const i = idx(x, y + vy0); let k = v.K[j], b = v.B[j];
    if (b >= 0 && drop[b]) { k = K.MEADOW; b = -1; } if (k === K.NONE) k = K.MEADOW; Kr[i] = k; Br[i] = b; if (k === K.FIELD) F[i] = v.F[j]; }
  for (let y = 0; y < VL; y++) { plan.mx[y + vy0] = v.mx[y]; plan.aw[y + vy0] = v.aw[y]; plan.U[y + vy0] = v.U[y]; }
  for (const it of v.items) { if (drop[it.id]) { it.w = it.h = 0; it.gone = true; it.t = 'gone'; continue; } it.y0 += vy0; if (it.acy !== undefined) it.acy += vy0; }
  const sh = o2 => { for (const key of ['y', 'y0', 'y1', 'ya', 'yb', 'yc', 'cy', 'yFront', 'Y0']) if (typeof o2[key] === 'number') o2[key] += vy0; };
  for (const st of v.streets) { st.pts = st.pts.map(p => [p[0], p[1] + vy0, p[2]]); sh(st); }
  for (const f of v.farms) sh(f); for (const c of v.churches) sh(c); for (const q of v.parks) sh(q); for (const q of v.squares) sh(q); if (v.oldTown) sh(v.oldTown);
  for (const t of v.trees) { const y = t.y + vy0; if (inB(t.x, y) && land[idx(t.x, y)] === 1 && Kr[idx(t.x, y)] !== K.BEACH && Kr[idx(t.x, y)] !== K.ROCK) plan.trees.push(Object.assign({}, t, { y })); }
  for (const l of v.lots) { const y0 = l.y0 + vy0; if (Kr[idx(l.x0, y0)] === K.LOT) plan.lots.push(Object.assign({}, l, { y0 })); }
  { const front = it => { const cx = (it.x0 + it.w / 2) | 0, cy = (it.y0 + it.h / 2) | 0, d = { W: [-1, 0, it.x0 - 1, cy], E: [1, 0, it.x0 + it.w, cy], S: [0, -1, cx, it.y0 - 1], N: [0, 1, cx, it.y0 + it.h] }[it.front];
      for (let k = 0; k < 8; k++) { const x = d[2] + d[0] * k, y = d[3] + d[1] * k; if (inB(x, y)) { const kk = Kr[idx(x, y)]; if (kk === K.ROAD || kk === K.STREET || kk === K.WALK || kk === K.PLAZA) return true; if (kk !== K.FRONT && kk !== K.RUBBLE && kk !== K.RAIL) return false; } } return false; }; // validate()'s rule
    for (const it of plan.items) if (!it.gone && (it.t === 'house' || it.t === 'terrace' || it.t === 'block') && !front(it)) { // its street was cut off by the shore
      for (let y = vy0; y < vy0 + VL; y++) for (let x = 0; x < W; x++) { const i = idx(x, y); if (Br[i] === it.id) { Kr[i] = K.MEADOW; Br[i] = -1; } } it.w = it.h = 0; it.gone = true; it.t = 'gone'; } }
  plan.village = { y0: vy0, y1: vy0 + VL - 1, items: plan.items.filter(it => !it.gone).length, farms: v.farms.filter(f => Kr[idx(f.x0 + 1, f.y0 + 1)] === K.COURT).length, green: !!v.oldTown };
  plan.stage.village = +(now() - t0).toFixed(2);
  // 3b. the burning church (params.burn, Enigma level 1 from its first loop on): the village church, hit and on fire. The nave has lost its roof at one end,
  // the transept is gutted, the tower has a shell hole, the apse stands; one big blaze runs along the nave, one over the transept and one in the tower
  // (their seeds are 2 mod 3, which gives each three hot spots), so the church burns brightly and the smoke runs a long way over the green.
  if (P.burn) { const ch = plan.churches.find(c => c.parts.every(id => !plan.items[id].gone)), part = n => ch && plan.items[ch.parts.find(id => plan.items[id].part === n)];
    const tower = part('tower'), nave = part('nave'), trans = part('trans'), apse = part('apse');
    if (tower && nave && trans && apse) {
      const rub = (it, x0, y0, x1, y1) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (Br[idx(x, y)] === it.id) Kr[idx(x, y)] = K.RUBBLE; };
      nave.dmg = 2; nave.cut = { end: 0, at: 12 }; trans.dmg = 3; tower.dmg = 1; for (const it of [tower, nave, trans, apse]) it.fire = true;
      rub(nave, nave.x0, nave.y0 + nave.h - 11, nave.x0 + nave.w, nave.y0 + nave.h); rub(trans, trans.x0 + 1, trans.y0 + 1, trans.x0 + trans.w - 1, trans.y0 + trans.h - 1);
      const fs = id => (h32(seed, 78000 + id) % 33333) * 3 + 2;
      const blaze = (it, pad) => ({ x: it.x0 + it.w / 2, y: it.y0 + it.h / 2, w: it.w + 2 * pad, h: it.h + 2 * pad, x0: it.x0 - pad, y0: it.y0 - pad, item: it.id, seed: fs(it.id) }); // a margin round each part: a wider glow and bigger flames
      plan.fires.push(blaze(nave, 4), blaze(trans, 4), blaze(tower, 2)); plan.burning = true; } }

  // 4. the main road beyond the village: south to the shore and out on a jetty (a barge moored beside it), north through the fields to the airbase
  const rowOf = y => { const out = []; for (let x = 0; x < W; x++) { const k = v.K[y * W + x]; if (k === K.ROAD || k === K.WALK) out.push([x, k]); } return out; };
  const ay0 = vy0 + VL + P.gapL, ay1 = by1 - 6, rwX = Math.round(W / 2 - 42), txX = rwX + 32, apX0 = txX + 6, apX1 = apX0 + 44, roadTo = apX0 + 12; // the airbase's lines (runway, taxiway, apron)
  const extend = () => { const st = { cls: 'arterial', axis: 'v', tank: true, pts: [], island: true, id: plan.streets.length }; plan.streets.push(st); return st; }; // the main road beyond the village, a tank route (the game's vehicles follow it)
  { const r0 = rowOf(0), m0 = v.mx[0], sS = extend(); let y = vy0 - 1;
    for (; y > by0; y--) { let cut = false; for (const [x, k] of r0) { if (inner(x, y)) set(x, y, k, -1); else if (Math.abs(x + 0.5 - m0) < 5) cut = true; } if (cut) break; plan.mx[y] = m0; plan.aw[y] = v.aw[0]; sS.pts.push([m0, y, v.aw[0]]); }
    const jx0 = Math.round(m0) - 5, jw = 10; let jy = y; for (; jy > by0 - 40 && jy > 0; jy--) { let wet = 0; for (let x = jx0; x < jx0 + jw; x++) { if (inB(x, jy) && Kr[idx(x, jy)] === K.SEA) wet++; set(x, jy, K.QUAY, -1); } if (wet === jw && jy < y - 24) break; } // the jetty runs out past the surf
    plan.jetty = { x0: jx0, w: jw, y0: jy, y1: y }; plan.boats.push({ x0: jx0 + jw + 2, y0: jy + 2, w: 18, h: 7, cargo: 1, dmg: 0 }); }
  { const r1 = rowOf(VL - 1), m1 = v.mx[VL - 1], sN = extend();
    for (let y = vy0 + VL; y < ay0 + 60; y++) { if (Kr[idx(Math.round(plan.mx[y - 1]), y)] === K.APRON) break; const f = smooth(vy0 + VL + 10, ay0 - 10, y), m = lerp(m1, roadTo, f); plan.mx[y] = m; plan.aw[y] = v.aw[VL - 1]; sN.pts.push([m, y, v.aw[VL - 1]]);
      for (const [x0, k] of r1) { const x = Math.round(x0 - m1 + m); if (inner(x, y) || (inB(x, y) && land[idx(x, y)] === 1 && Kr[idx(x, y)] !== K.BEACH && Kr[idx(x, y)] !== K.ROCK)) set(x, y, k, -1); } } }
  // 5. between the village and the airbase: a small wood on the roomier side of the road, a pond and a fenced paddock with a farmstead on the
  // other, fields (hedged parcels) in what is left
  { const g0 = vy0 + VL + 4, g1 = ay0 - 8, gm = (g0 + g1) >> 1, rm = plan.mx[gm], room = sd2 => { let n = 0; for (let x = Math.round(rm) + sd2 * 12; inB(x, gm) && land[idx(x, gm)] === 1 && Kr[idx(x, gm)] === K.MEADOW; x += sd2) n++; return n; };
    const s = room(-1) > room(1) ? -1 : 1, fcx = rm + s * (12 + room(s) / 2), fr = Math.min(room(s) / 2 - 4, 38), fry = Math.min((g1 - g0) / 2, 34), wood = [];
    for (let y = Math.floor(gm - fry); y <= gm + fry; y++) for (let x = Math.floor(fcx - fr); x <= fcx + fr; x++) { const e = Math.hypot((x + 0.5 - fcx) / fr, (y + 0.5 - gm) / fry) + (vn(x * 0.12, y * 0.12 + 9) - 0.5) * 0.35; if (e < 1 && free(x, y)) { set(x, y, K.MEADOW, -31); wood.push([x, y]); } }
    for (let y = Math.floor(gm - fry); y <= gm + fry; y += 4) for (let x = Math.floor(fcx - fr); x <= fcx + fr; x += 4) { const jx = x + Math.round((rnd(T.TREE, x, y) - 0.5) * 3), jy = y + Math.round((rnd(T.TREE, y, x) - 0.5) * 3); if (inB(jx, jy) && Br[idx(jx, jy)] === -31) tree(jx, jy, 3 + ((rnd(T.TREE, jx + 5, jy) * 2) | 0)); }
    plan.wood = { x: Math.round(fcx), y: gm, rx: Math.round(fr), ry: Math.round(fry), n: wood.length };
    const o = -s, px = Math.round(rm + o * 30), py = gm + 8, prx = 11, pry = 7; // the pond, reeds round it, two willows
    for (let y = py - pry; y <= py + pry; y++) for (let x = px - prx; x <= px + prx; x++) if (Math.hypot((x + 0.5 - px) / prx, (y + 0.5 - py) / pry) < 1 && free(x, y)) set(x, y, K.WATER, -7);
    tree(px + o * (prx + 3), py + 3, 4, 1); tree(px - o * 4, py + pry + 3, 3, 2); plan.pond = { x: px, y: py, rx: prx, ry: pry };
    const side = (x, y) => (x + 10 - rm) * o > 14; // on the pond's side of the road
    const fm = near(20, 26, px + o * 26, py - 18, 40, side); // the farmstead: the farmhouse and a byre round the yard, the barn across the back
    if (fm) { const [fx0, fy] = fm, fy0 = fy + 7; fillR(fx0, fy0, 20, 9, K.COURT); building('farmhouse', fx0, fy0 + 9, 10, 7, 'h', 'S'); building('barn', fx0 + 11, fy0 + 9, 9, 10, 'v', 'S', { roof: 2 }); building('barn', fx0, fy0 - 7, 20, 6, 'h', 'N', { roof: 2 }); plan.farms.push({ x0: fx0, y0: fy, w: 20, h: 26 }); }
    const pd = near(34, 22, fm ? fm[0] + 10 : px, fm ? fm[1] - 14 : py, 46, side); // the paddock with its cows, beside the farmstead
    if (pd) { fillR(pd[0], pd[1], 34, 22, K.MEADOW, -30); plan.pastures.push({ x0: pd[0], y0: pd[1], x1: pd[0] + 33, y1: pd[1] + 21, n: 4 }); }
    let blk = 50; for (const sd2 of [-1, 1]) for (let y = g0 - 6; y < ay0; y += 30) for (let k = 0; k < 3; k++) { const x0 = Math.round(rm + sd2 * (10 + k * 34) - (sd2 < 0 ? 34 : 0)); parcel(x0, y, 34, 30, blk++); } }
  // 6. the airbase: a concrete runway along the strip with markings, a taxiway joined to it at both ends and in the middle, the apron with
  // hangars, the control tower and a fuel dump, blast pens for parked planes beside the runway, gun pits and an AA tower slot; grass between
  { const inn = (x0, x1, y) => { for (let x = x0; x <= x1; x++) if (!inB(x, y) || land[idx(x, y)] !== 1 || dL[idx(x, y)] < 7) return false; return true; };
    let ra0 = ay0, ra1 = ay1; while (ra0 < ay1 && !inn(rwX - 14, txX + 8, ra0)) ra0++; while (ra1 > ra0 && !inn(rwX - 14, txX + 8, ra1)) ra1--;
    if (ra1 - ra0 > 120) {
      for (let y = ra0; y <= ra1; y++) for (let x = rwX - 10; x < rwX + 10; x++) set(x, y, K.RUNWAY, -1);
      const t0y = ra0 + 6, t1y = ra1 - 6, mid = (ra0 + ra1) >> 1;
      for (let y = t0y; y <= t1y; y++) for (let x = txX - 4; x < txX + 4; x++) set(x, y, K.APRON, -1);
      for (const yy of [t0y, mid, t1y - 7]) fillR(rwX + 10, yy, txX - rwX - 6, 8, K.APRON);
      const apY0 = Math.max(t0y + 14, mid - 40), apY1 = Math.min(t1y - 14, mid + 40); let apx1 = apX1; while (apx1 > apX0 + 24 && !inn(apX0, apx1 + 24, apY0) ) apx1--; while (apx1 > apX0 + 24 && !inn(apX0, apx1 + 24, apY1)) apx1--;
      fillR(txX + 4, apY0, apx1 - txX - 4, apY1 - apY0, K.APRON);
      const hg = []; for (let y = apY0 + 2; y + 22 <= apY1 - 12; y += 25) { const it = building('works', apx1, y, 22, 22, 'h', 'W', { label: 'Hangar', style: 'gable', roof: 3 }); hg.push(it); }
      building('works', apX0 + 2, apY1 - 11, 10, 10, 'h', 'S', { label: 'Control tower', style: 'flat', roof: 3 }); slot('aatower', 'apron', apX0 + 24, apY1 + 8, 8);
      { const fy = apY1 + 4, fx = apx1 - 4; if (inn(fx, fx + 22, fy + 18)) { fillR(fx, fy, 24, 18, K.WORKS); for (const [dx, dy] of [[6, 5], [16, 5], [11, 13]]) round(fx + dx, fy + dy, 3.5, { t: 'works', label: 'Fuel tank', part: 'tank' }); } }
      for (let k = 0; k < 3; k++) { const py = ra0 + 30 + k * Math.floor((ra1 - ra0 - 60) / 2) - 8, px0 = rwX - 10 - 22; if (!rectFree(px0 - 1, py - 1, 20, 18)) continue; // a blast pen: earth walls on three sides, open to the runway
        fillR(px0, py, 20, 16, K.BANK); fillR(px0 + 3, py + 3, 17, 10, K.APRON); slot('parked', 'pen', px0 + 11, py + 8, 6); }
      for (const [gx, gy] of [[rwX + 18, ra0 - 4], [rwX - 4, ra1 + 2], [apx1 + 10, apY0 - 12], [txX + 14, ra1 - 22], [rwX - 20, mid]]) if (rectFree(gx - 7, gy - 7, 14, 14)) gunPit(gx, gy);
      plan.airbase = { rx: rwX, rw: 20, y0: ra0, y1: ra1, tx: txX, ap: [txX + 4, apY0, apx1 + 22, apY1], hangars: hg.length }; } }
  }
  // 6b. the mainland (a segment list with main_ stretches, plan 12.21): land from the shore to the plan's end. One main road winds through all of it (mxM; the village's own road is made to
  // match it, the rest is laid here). main_shore: the fortified beach (bunkers, flak pits, casemates behind the surf); main_farm: fields of every size either side of the road, farmsteads,
  // paddocks, a pond, poplars along the road; main_village: the village preset generated on its own and copied in whole, offsets for its items, streets, parcels and churches as stackPlans has them;
  // main_wood: a broadleaf wood in clumps with clearings, flak sites in the clearings.
  if (mains.length) {
    const gunPitB = (x, y) => { const sl = gunPit(x, y); sl.bags = true; return sl; }; /* (the mainland's gun pits: a sandbag ring of bags, plan 12.22) */
    const phM = P.phM !== undefined ? P.phM : rnd(T.ISLE, 91) * 6.283, yO = P.yOff | 0, mxM = y => clamp(W / 2 + 22 * Math.sin((y + yO) * 0.0045 + phM) + 2.5 * Math.sin((y + yO) * 0.021 + phM), 60, W - 60), /* (a land arena goes on with the level's own road: its phase and rows, P.phM and P.yOff) */ upk = ['y', 'y0', 'y1', 'ya', 'yb', 'yc', 'cy', 'acy', 'yFront', 'Y0', 'yMin', 'yMax'];
    /* the stretches made by the town builder on their own and copied in whole (main_village; the old land's built-up ground, audit A3: main_town, main_estate, main_airbase), offsets for their items, streets, parcels and churches as stackPlans has them; each gets
       a main road on the mainland's own line (road c, amp, fr, ph), and the mainland's road eases onto its ends */
    const SUBP = { main_village: { tag: 177, preset: 'village', params: { damage: 0, density: [[0, 0.1], [0.3, 0.4], [0.6, 0.45], [0.85, 0.3], [1, 0.1]] } },
      main_town: { tag: 187, preset: 'town', params: { damage: 0.25, oldTown: null, squares: true, cathedral: false, parishMinU: 9, stars: 0, harbour: false, farms: 0, density: [[0, 0.25], [0.2, 0.7], [0.5, 0.85], [0.8, 0.7], [1, 0.3]] } },
      main_estate: { tag: 197, preset: 'industrial', params: { damage: 0.3, harbour: false, farms: 0, parishMinU: 9, density: [[0, 0.3], [0.2, 0.6], [0.8, 0.6], [1, 0.3]] } },
      main_airbase: { tag: 207, preset: 'town', params: { damage: 0, oldTown: null, squares: false, cathedral: false, stars: 0, harbour: false, farms: 0, railway: false, density: [[0, 0], [1, 0]], airbase: { at: [0.02, 0.98] } } } };
    const subs = mains.filter(m => SUBP[m.t]), vil = subs.find(m => m.t === 'main_village'), inVil = y => subs.some(q => y >= q.y0 && y < q.y1);
    for (const sb of subs) { const SP = SUBP[sb.t], VLm = sb.y1 - sb.y0, vy = sb.y0, fr = 0.0045, v = generate({ seed: h32(seed, SP.tag), preset: SP.preset, params: Object.assign({ W, L: VLm, road: { c: W / 2, amp: 22, fr, ph: phM + fr * (vy + yO) } }, SP.params) }); sb.offA = 0; sb.offB = 0;
      const nI = plan.items.length, nS = plan.streets.length, nP = plan.parcels.length, up = q => { const r = Object.assign({}, q); for (const k of upk) if (typeof r[k] === 'number') r[k] += vy; return r; };
      for (let y = 0; y < VLm; y++) for (let x = 0; x < W; x++) { const j = y * W + x, yy = y + vy; if (!inB(x, yy)) continue; const i = idx(x, yy); let k = v.K[j], b = v.B[j]; if (k === K.NONE) k = K.MEADOW; if (b >= 0) b += nI; else if (b <= -2 && (k === K.ROAD || k === K.STREET || k === K.WALK || k === K.BRIDGE)) b -= nS; Kr[i] = k; Br[i] = b; F[i] = k === K.FIELD && v.F[j] >= 0 ? v.F[j] + nP : -1; }
      const chs = new Map(), nC = plan.churches.length; v.churches.forEach(c => chs.set(c, Object.assign(up(c), c.parts ? { parts: c.parts.map(p => p + nI) } : {}))); plan.churches.push(...chs.values());
      for (const it of v.items) { const r = up(it); r.id = it.id + nI; if (typeof r.run === 'number' && r.run < 0) r.run -= 1e6; if (it.church) r.church = chs.get(it.church); plan.items.push(r); }
      for (const st of v.streets) { const r = up(st); r.id = st.id + nS; r.pts = st.pts.map(p => [p[0], p[1] + vy, p[2]]); plan.streets.push(r); }
      for (const pc of v.parcels) plan.parcels.push(Object.assign(up(pc), { block: pc.block + 400 })); for (const f of v.farms) plan.farms.push(up(f)); for (const q of v.parks) plan.parks.push(up(q)); for (const q of v.squares) plan.squares.push(up(q));
      for (const t of v.trees) { const y = t.y + vy; if (inB(t.x, y) && land[idx(t.x, y)] === 1 && Kr[idx(t.x, y)] !== K.BEACH) plan.trees.push(Object.assign({}, t, { y })); }
      for (const l of v.lots) plan.lots.push(up(l)); for (const sl of v.slots) { const r = up(sl); if (r.item !== undefined) r.item += nI; plan.slots.push(Object.assign(r, { id: plan.slots.length })); }
      for (let y = 0; y < VLm; y++) { plan.mx[y + vy] = v.mx[y]; plan.aw[y + vy] = v.aw[y]; plan.U[y + vy] = v.U[y]; }
      sb.offA = v.mx[0] - mxM(vy); sb.offB = v.mx[VLm - 1] - mxM(vy + VLm - 1); if (sb.t === 'main_village') plan.mainVillage = { y0: vy, y1: sb.y1 - 1, items: v.items.length, farms: v.farms.length, nC };
      if (v.airbase) (plan.airbases || (plan.airbases = [])).push(Object.assign(up(v.airbase), { planes: (v.airbase.planes || []).map(up), lamps: (v.airbase.lamps || []).map(up), pens: (v.airbase.pens || []).map(up), posts: (v.airbase.posts || []).map(up) }, v.airbase.tower ? { tower: up(v.airbase.tower) } : null)); /* (the airbase stretch: its runway, planes and lamps, read by the RUNWAY painter and the night lights by row) */ }
    plan.mainPhM = phM; const mAt = y => { let m = mxM(y); if (P.road0 !== undefined) m += (P.road0 - mxM(0)) * (1 - smooth(0, 160, y)); /* (and eases in from the level's last road x) */ for (const q of subs) m += q.offA * smooth(q.y0 - 150, q.y0, y) * (y < q.y0 ? 1 : 0) + q.offB * (1 - smooth(q.y1, q.y1 + 150, y)) * (y >= q.y1 ? 1 : 0); return m; };
    for (let y = M0; y < L; y++) if (!inVil(y)) { plan.mx[y] = mAt(y); plan.aw[y] = 8; }
    /* the gate (plan 12.22): the last stretch of a mainland that the legacy ground of a built-up kind follows (kit.main.gate). It owns the join: the main road is eased onto one of the street columns of the old land's block grid (x = ox + pitch * k + 3.5, 8 px wide) and
       ends straight, a perimeter street of the grid (8 rows, kerbs both sides, the grid's own vertical streets opening into it) closes the plan, and the railway of the old land (x 14 to 21) comes in from the left edge over a long gentle slope and crosses that street. The game
       paints the street and the road with the old land's own colour functions (opts.gatePix, plan.GM), so plan and legacy match by construction; the legacy grid's rows are phased so that its first row is the north edge of the street (index.html: gridOy). */
    const gateM = mains.find(m => m.t === 'main_gate'), GATES = { industrial_light: { pitch: 64, rail: true }, city_small: { pitch: 56, rail: true }, airbase_searchlight: { pitch: 0, rail: true, cols: [132.5] /* (the airfield's runway takes x 60 to 103: the road meets the apron to its right) */ } };
    if (gateM) { const G0 = GATES[gateM.next] || GATES.industrial_light, a = gateM.y0, yN = gateM.y1 - 1, yS = yN - 7; let tx = mAt(yN), best = 1e9;
      for (const c of G0.cols || (() => { const o = []; for (let k = 1; 14 + G0.pitch * k + 3.5 <= W - 30; k++) o.push(14 + G0.pitch * k + 3.5); return o; })()) { const d = Math.abs(c - mAt(a)); if (d < best) { best = d; tx = c; } } /* (the street columns of the old land's grid, 8 px wide, but not the railway's) */
      const yE0 = Math.max(a - 48, vil && vil.y1 > a - 48 ? vil.y1 : -1e9), yE1 = yS - 20;
      for (let y = Math.max(M0, Math.floor(yE0)); y < L; y++) if (!inVil(y)) plan.mx[y] = lerp(mAt(y), tx, smooth(yE0, yE1, y));
      plan.gate = { next: gateM.next || 'industrial_light', y0: a, yS, yN, x: tx, ox: 14, pitch: G0.pitch, rail: G0.rail ? 18 : null, rows: 8 }; }
    const roadSt = () => { const st = { cls: 'arterial', axis: 'v', tank: true, pts: [], island: true, id: plan.streets.length }; plan.streets.push(st); return st; };
    /* rivers (a main_river stretch, plan 12.22): a stream across the land, the town builder's own river object (the centre line yc and half width hw at every column, so its pixel code and its current streaks draw it), natural banks 3 px wide; the main road crosses it on a bridge (a deck of K.BRIDGE tiles of the road's street, one entry in plan.bridges, which validate wants for every river). It is cut before the road and the fields, which keep clear of it. */
    const rivs = [];
    for (const m of mains) if (m.t === 'main_river') { const ri = rivs.length, tg = 1000 + ri * 20, Y0 = Math.round((m.y0 + m.y1) / 2 + (rnd(T.ISLE, tg, 1) - 0.5) * (m.y1 - m.y0) * 0.25), ph = rnd(T.ISLE, tg, 2) * 6.283, amp = 4 + rnd(T.ISLE, tg, 3) * 5, wd = 20 + ((rnd(T.ISLE, tg, 4) * 9) | 0), yc = new Float32Array(W), hw = new Float32Array(W); let yMin = L, yMax = 0;
      for (let x = 0; x < W; x++) { yc[x] = Y0 + amp * Math.sin(x * 0.022 + ph); hw[x] = wd / 2 + (vn(x * 0.05 + ri * 9, 3.3) - 0.5) * 3;
        const top = yc[x] + hw[x], bot = yc[x] - hw[x]; yMin = Math.min(yMin, bot); yMax = Math.max(yMax, top);
        for (let y = Math.floor(bot) - 3; y <= Math.ceil(top) + 3; y++) { if (!inB(x, y) || land[idx(x, y)] !== 1) continue; const i = idx(x, y), d = Math.max(bot - (y + 0.5), (y + 0.5) - top); if (d < 0) { Kr[i] = K.RIVER; Br[i] = -1; } else if (d < 3 && Kr[i] === K.MEADOW && Br[i] === -1) Kr[i] = K.BANK; } }
      rivs.push({ id: ri, Y0, yc, hw, ix: 0, iy: 0, rx: 0, ry: 0, island: false, flow: rnd(T.ISLE, tg, 5) < 0.5 ? -1 : 1, yMin: yMin - 16, yMax: yMax + 16 }); }
    plan.rivers = rivs; plan.river = rivs[0] || null;
    for (const m of mains) { if (SUBP[m.t]) continue; const st = roadSt(); let run = null;
      for (let y = m.y0; y < m.y1; y++) { const mx = plan.mx[y]; if (land[idx(Math.round(mx), y)] !== 1) continue; st.pts.push([mx, y, 8]); let wet = false;
        for (let x = Math.floor(mx - 4); x < mx + 4; x++) if (inB(x, y) && !(m.t === 'main_gate' && Math.abs(x - mx) >= 4)) { const c = Kr[idx(x, y)]; if (c === K.RIVER || c === K.BRIDGE) { Kr[idx(x, y)] = K.BRIDGE; Br[idx(x, y)] = -2 - st.id; wet = true; } else set(x, y, K.ROAD, -1); }
        if (wet && !run) run = { y0: y, x: Math.round(mx) }; if (!wet && run) { const R = rivs.find(q => run.y0 > q.yMin && run.y0 < q.yMax) || rivs[0]; plan.bridges.push({ street: st.id, x: run.x, y0: run.y0, y1: y - 1, kind: 'arterial', river: R.id }); run = null; } } }
    if (plan.gate) { const G = plan.gate, GM = plan.GM = new Uint8Array(N), RMg = plan.RM || (plan.RM = new Uint8Array(N)), st = { cls: 'collector', axis: 'h', tank: false, pts: [], yc: (G.yN + G.yS) / 2, x0: 0, x1: W - 1, w: 8, id: plan.streets.length, gate: true }; plan.streets.push(st);
      for (let x = 0; x < W; x++) st.pts.push([x, st.yc, 8]);
      for (let y = G.yS; y <= G.yN; y++) for (let x = 0; x < W; x++) { set(x, y, K.STREET, -2 - st.id); GM[idx(x, y)] = 1; RMg[idx(x, y)] = 0; } /* the perimeter street: GM 1 */
      for (let y = G.y0; y <= G.yN; y++) { const mx = plan.mx[y]; for (let x = Math.floor(mx - 4); x < mx + 4; x++) if (inB(x, y) && Math.abs(x - mx) < 4) { set(x, y, K.ROAD, -1); if (y >= G.yS - 20) GM[idx(x, y)] = 2; } } /* the main road runs on across the street, as the old land's own main road does (GM 2 for the straight last 20 rows and the street: the old land's kerb and dashes) */
      if (G.rail !== null) { const rc0 = G.rail, yB = G.yS - 10, T = yB - (G.y0 + 4), R = 24, SM = 22 / (T - R / 2), rcAt = y => y >= yB ? rc0 : rc0 - (yB - y < R ? SM * (yB - y) * (yB - y) / (2 * R) : SM * (yB - y - R / 2)); /* straight across the street and ten rows beyond it, then a slope that eases in over 24 rows and runs about 1 in 4 to the left edge */
        G.railSlope = SM; for (let y = G.y0 + 4; y <= G.yN; y++) { const rc = Math.round(rcAt(y)); for (let x = rc - 4; x <= rc + 3; x++) { if (!inB(x, y)) continue; const i = idx(x, y); Kr[i] = K.RAIL; Br[i] = -1; GM[i] = 0; RMg[i] = x === rc - 3 || x === rc + 2 ? 2 : y % 5 < 2 ? 3 : 1; } } } }
    const fortSpot = (a, b, ok) => { for (let k = 0; k < 6; k++) { const cx = lerp(24, W - 24, rnd(T.ISLE, 920 + k, a)), cy = lerp(a, b, rnd(T.ISLE, 930 + k, a)), r = near(14, 14, cx, cy, 30, (x, y) => ok(x + 7, y + 7)); if (r) return [r[0] + 7, r[1] + 7]; } return null; };
    const farSide = (x, y) => Math.abs(x - plan.mx[Math.min(L - 1, y)]) > 16;
    const yMemo = new Map(), yAtD = (x, d) => { const key = x * 4096 + Math.round(d * 4); let v = yMemo.get(key); if (v !== undefined) return v; v = -1; for (let y = Math.max(M0, Math.floor(shY(x)) - 2); y < L; y++) { const i = idx(x, y); if (land[i] === 1 && dL[i] >= d) { v = y; break; } } yMemo.set(key, v); return v; }; /* (the row where column x is d px inland of the waterline) */
    const gapFill = (a, b, minD, blk0) => { let blk = blk0, n = 0; const ok = (x, y) => free(x, y) && dL[idx(x, y)] >= minD; /* (fields into every free space big enough: a rectangle grown from its first free cell, at most 70 x 40) */
      for (let y = a; y < b - 10; y += 4) for (let x = 0; x < W; x += 4) { if (!ok(x, y)) continue; let w = 0; while (w < 70 && x + w < W && ok(x + w, y)) w++; if (w < 18) continue;
        let h = 1; while (h < 40 && y + h < b - 2) { let all = true; for (let xx = x; xx < x + w; xx += 2) if (!ok(xx, y + h)) { all = false; break; } if (!all) break; h++; }
        if (h >= 14 && w * h >= 300) { parcel(x, y, w, h, blk++); n++; } } return n; };
    plan.mainland = { y0: M0, stretches: mains.map(m => ({ t: m.t, y0: m.y0, y1: m.y1, bunkers: 0, pits: 0, farms: 0, wood: 0, fields: 0 })) };
    for (const m of mains) { const a = m.y0, b = m.t === 'main_gate' ? m.y1 - 10 : m.y1, n = m.n, rec = plan.mainland.stretches[mains.indexOf(m)];
      if (m.t === 'main_shore') { /* the Atlantic Wall, as the beach landing of level 3 has it (the owner's mockup E): obstacles in the shallows and on the wet sand, wire, a line of casemates, pillboxes and Tobruk pits behind it with a zigzag trench, anti-tank walls and dragon's teeth where the road comes up, wrecked landing craft, craters, a coastal battery with a radar dish */
        const shoreY = x => yAtD(clamp(Math.round(x), 0, W - 1), 1), In = (x, d) => yAtD(clamp(Math.round(x), 0, W - 1), d), roadX = y => plan.mx[clamp(y, 0, L - 1)], nearRoad = (x, mg) => Math.abs(x - roadX(In(x, 8))) < mg;
        const placed = [];
        const cmate = (cx, yS, w, h, big, label) => { const x0 = Math.round(cx - w / 2), len = big ? 9 : 6, kr = { x0: x0 - 2 - 7, x1: x0 + w + 2 + 7, y0: yS - len - 4, y1: yS + h + 3 + 5 }; /* (its keep-clear rectangle: the mound, the barrel in front and a margin, so that no casemate stands in another's field of fire) */ if (yS < 0 || placed.some(q => kr.x0 < q.x1 && kr.x1 > q.x0 && kr.y0 < q.y1 && kr.y1 > q.y0) || !rectFree(x0 - 2, yS, w + 4, h + 3)) return null; placed.push(kr); const it = building('works', x0 - 2, yS, w + 4, h + 3, 'h', 'S', { part: 'casemate', label, sea: 1, style: 'flat', roof: 3, dd: true }); /* (the footprint is the concrete roof and a mound of earth: 2 px at each side and 3 behind) */
          plan.barrels.push({ x: Math.round(cx), y: yS - 1, len, dir: -1, thick: true }); plan.beachSlots.push({ kind: big ? 'arty' : 'bunker', on: big ? 'battery' : 'casemate', x: Math.round(cx), y: Math.round(yS + h / 2), r: Math.max(w, h) / 2, item: it.id }); rec.bunkers++; if (big || rnd(T.SEA, x0, 90) < 0.45) (plan.nets = plan.nets || []).push({ x: Math.round(cx), y: Math.round(yS + h / 2), rx: Math.round(w / 2) + 4, ry: Math.round(h / 2) + 3, s: (plan.nets ? plan.nets.length : 0) * 3.7 + 1, under: true }); /* (a camouflage net over the casemate: the battery's all, the others' two in five) */ return it; };
        const pbox = (cx, cy, r, part, label) => { if (cy < 0 || !rectFree(Math.floor(cx - r) - 1, Math.floor(cy - r) - 1, Math.ceil(2 * r) + 3, Math.ceil(2 * r) + 3)) return null; const it = round(cx, cy, r, { t: 'works', label, part, sea: 1 }); plan.beachSlots.push({ kind: 'bunker', on: part, x: Math.round(cx), y: Math.round(cy), r, item: it.id }); rec.bunkers++; return it; };
        /* obstacles: hedgehogs in the shallows and on the wet sand, a row of mined stakes above them */
        for (let x = 4; x < W - 4; x += 11) { const j = (rnd(T.SEA, x, 30) - 0.5) * 6, y0 = shoreY(x); if (y0 < 0 || y0 >= b) continue; if (!nearRoad(x, 6) || rnd(T.SEA, x, 31) < 0.3) plan.obstacles.push({ kind: 'hedgehog', x: Math.round(x + j), y: Math.round(y0 - 3 - rnd(T.SEA, x, 32) * 4) }); plan.obstacles.push({ kind: 'hedgehog', x: Math.round(x + 5 - j), y: Math.round(y0 + 1 + rnd(T.SEA, x, 33) * 2) }); }
        for (let x = 2; x < W - 2; x += 8) { const y0 = shoreY(x); if (y0 >= 0 && y0 < b) plan.obstacles.push({ kind: 'stake', x: Math.round(x + (rnd(T.SEA, x, 34) - 0.5) * 3), y: Math.round(y0 + 3 + rnd(T.SEA, x, 35) * 3) }); }
        for (const d of [8, 11]) { let run = []; for (let x = 0; x < W; x++) { const y0 = yAtD(x, d); if (y0 < 0 || y0 >= b || nearRoad(x, 14)) { if (run.length > 3) plan.wires.push(run); run = []; continue; } run.push([x, y0 + Math.round(1.5 * Math.sin(x * 0.4))]); } if (run.length > 3) plan.wires.push(run); } /* (two lines of wire along the waterline, open where the road comes up) */
        /* the road's exit: a casemate either side, anti-tank walls and dragon's teeth on the sand before them */
        const ey = (() => { for (let y = M0; y < b; y++) if (land[idx(Math.round(plan.mx[y]), y)] === 1) return y; return M0 + 40; })(), ex = Math.round(plan.mx[ey]); for (const sd of [-1, 1]) { const x = clamp(ex + sd * 32, 14, W - 15); cmate(x, In(x, 15), 18, 12, false, 'Casemate');
          const x0 = sd < 0 ? ex - 22 : ex + 6, yw = In(ex, 1); let ok = yw >= 0; for (let x2 = x0; x2 < x0 + 17 && ok; x2++) for (let y = yw; y < yw + 3; y++) if (!inB(x2, y) || (Kr[idx(x2, y)] !== K.BEACH && Kr[idx(x2, y)] !== K.MEADOW) || Br[idx(x2, y)] !== -1) ok = false;
          if (ok) building('works', x0, yw, 17, 3, 'h', 'S', { part: 'atwall', label: 'Anti-tank wall', style: 'flat', roof: 3 });
          if (yw >= 0) for (let r = 0; r < 2; r++) for (let x2 = x0; x2 < x0 + 16; x2 += 4) plan.obstacles.push({ kind: 'tooth', x: x2 + r * 2, y: yw - (4 + r * 4) }); }
        /* the line behind the wire: casemates, pillboxes and Tobruk pits in turn, every 14 to 21 px, room kept to the neighbours; the zigzag trench behind it */
        { let k = 0; const line = []; for (let x = 12; x < W - 12; x += 14 + ((rnd(T.SEA, x, 36) * 8) | 0)) { if (nearRoad(x, 24)) continue; const t = k % 3, h = [9, 6, 4][t]; if (line.some(o => Math.abs(o - x) < h + 12)) continue;
            const it = t === 0 ? cmate(x, In(x, 15), 16, 11, false, 'Casemate') : t === 1 ? pbox(x + 0.5, In(x, 13), 4.5, 'pillbox', 'Pillbox') : pbox(x + 0.5, In(x, 12), 2.8, 'tobruk', 'Tobruk pit'); if (it) { line.push(x); k++; } } }
        /* the fire trench: fire bays and traverses (a square zigzag, a bay every 9 px, 3 px wide, stepping 3 px inland on every other bay), the dug sand heaped 3 px deep on the sea side (K.SPOIL), a sandbag rim (Br -61 on the trench) */
        const dig = (x, y) => free(x, y) || (inB(x, y) && Kr[idx(x, y)] === K.BEACH && Br[idx(x, y)] === -13), shoreTrench = (x0, x1, yOf) => { let prev = null; for (let x = x0; x <= x1; x++) { const y0 = yOf(x); if (y0 < 0) { prev = null; continue; } const yb = y0 + (Math.floor(x / 9) % 2 ? 3 : 0), lo = prev === null || Math.abs(yb - prev) > 14 ? yb : Math.min(yb, prev), hi = (prev === null || Math.abs(yb - prev) > 14 ? yb : Math.max(yb, prev)) + 2; /* (the column spans from the last one's row, so the trench is one piece where the shore runs steep) */
      for (let y = lo; y <= hi; y++) if (dig(x, y)) set(x, y, K.TRENCH, -61); for (let k = 1; k <= 3; k++) if (dig(x, lo - k)) set(x, lo - k, K.SPOIL, -40 - (k === 2 ? 3 : 0)); prev = yb; } };
        shoreTrench(0, W - 1, x => { const y0 = yAtD(x, 26); return y0 < 0 || y0 >= b - 2 || nearRoad(x, 10) ? -1 : y0 - 1; });
        /* wrecked landing craft in the shallows, shell craters on the sand and the grass behind it */
        for (let q = 0; q < 4; q++) { const x = Math.round(lerp(14, W - 24, rnd(T.SEA, q, 40))), y0 = shoreY(x); if (y0 < 0 || nearRoad(x, 12)) continue; plan.ships.push({ kind: 'lcvp', ori: 'v', bow: 1, x0: x, y0: Math.round(y0 - 12 + rnd(T.SEA, q, 41) * 8), w: 7, h: 14, dmg: rnd(T.SEA, q, 42) < 0.6 }); }
        for (let q = 0; q < 24; q++) { const x = 6 + rnd(T.CRATER, q, 50) * (W - 12), y = In(x, 2 + rnd(T.CRATER, q, 51) * 40), r = 2 + rnd(T.CRATER, q, 52) * 3; if (y < 0) continue; let ok = true;
          for (let yy = Math.floor(y - r); ok && yy <= y + r; yy++) for (let xx = Math.floor(x - r); xx <= x + r; xx++) if (!inB(xx, yy) || (Kr[idx(xx, yy)] !== K.BEACH && !free(xx, yy))) { ok = false; break; } if (ok) plan.craters.push({ x, y, r }); }
        /* the coastal battery: four big casemates in a row, a trench along them, a radar dish at its end */
        { const xs = [-66, -22, 22, 66].map(dx => clamp(W / 2 + dx + (rnd(T.SEA, 60) - 0.5) * 20, 12, W - 13)); let n = 0; for (const x of xs) if (!nearRoad(x, 26) && cmate(x, In(x, 38), 20, 14, true, 'Battery casemate')) n++;
          if (n) { shoreTrench(Math.round(xs[0]), Math.floor(xs[3]), x => In(x, 33) - 1);
            const rx = xs[3] + 26; if (rx < W - 12) pbox(rx, In(rx, 42), 5, 'radar', 'Radar'); plan.mainland.battery = n; } }
        /* the flak: designated emplacements, a gun pit in a sandbag ring every 40 to 52 px along the dunes (first a pad that is free at the line's depth, then deeper), two more behind the battery */
        for (let x = 18 + ((rnd(T.SEA, 70) * 20) | 0); x < W - 14; x += 40 + ((rnd(T.SEA, x, 71) * 12) | 0)) { if (nearRoad(x, 22)) continue; let done = false; for (let d = 19; d <= 32 && !done; d += 3) for (const dx of [0, -5, 5, -10, 10]) { const y = In(x + dx, d); if (y >= 0 && rectFree(x + dx - 7, y - 7, 14, 14)) { gunPitB(x + dx, y); rec.pits++; done = true; break; } } }
        for (let k = 0; k < 2; k++) { const c = fortSpot(a + 60, b - 20, (x, y) => dL[idx(x, y)] >= 44 && dL[idx(x, y)] < 54 && farSide(x, y)); if (c) { gunPitB(c[0], c[1]); rec.pits++; } }
        /* a sandy shore: the dunes, sand under marram grass, from the waterline some 40 to 50 px inland (what is still open grass; the road, the buildings and the pads stay as they are) */
        for (let y = a; y < b; y++) for (let x = 0; x < W; x++) { const i = idx(x, y); if (land[i] !== 1 || Kr[i] !== K.MEADOW || Br[i] !== -1) continue; if (dL[i] <= 41 + 8 * vn(x * 0.05 + 21, y * 0.05)) { Kr[i] = K.BEACH; Br[i] = -13; } }
        if (!rec.bunkers) { const c = fortSpot(a + 30, b - 4, (x, y) => dL[idx(x, y)] >= 12); if (c) { fillR(c[0] - 6, c[1] - 6, 12, 12, K.APRON); slot('bunker', 'isle', c[0], c[1], 6); rec.bunkers++; } } /* (the shore always has one) */
        rec.fields += gapFill(a + 70, b, 56, 650); }
      if (m.t === 'main_farm' || m.t === 'main_river' || m.t === 'main_gate') { let blk = 700 + mains.indexOf(m) * 100; const gt = m.t === 'main_gate'; /* (the gate: fields along the road, no farmstead, pond or gun pit next to the street) */
        for (let k = 0; k < (gt ? 0 : n >= 6 ? 2 : 1); k++) { const s = rnd(T.ISLE, 960 + k, a) < 0.5 ? -1 : 1, cy = a + (k + 0.5) * (b - a) / (n >= 6 ? 2 : 1), fm = near(20, 26, plan.mx[cy | 0] + s * 46, cy, 44, (x, y) => farSide(x + 10, y + 13));
          if (fm) { const [fx0, fy] = fm, fy0 = fy + 7; fillR(fx0, fy0, 20, 9, K.COURT); building('farmhouse', fx0, fy0 + 9, 10, 7, 'h', 'S'); building('barn', fx0 + 11, fy0 + 9, 9, 10, 'v', 'S', { roof: 2 }); building('barn', fx0, fy0 - 7, 20, 6, 'h', 'N', { roof: 2 }); plan.farms.push({ x0: fx0, y0: fy, w: 20, h: 26 }); rec.farms++;
            const pd = near(34, 22, fx0 + 10 + s * 28, fy + 10, 46, (x, y) => farSide(x + 17, y + 11)); if (pd) { fillR(pd[0], pd[1], 34, 22, K.MEADOW, -30); plan.pastures.push({ x0: pd[0], y0: pd[1], x1: pd[0] + 33, y1: pd[1] + 21, n: 4 }); } } }
        if (!gt && rnd(T.ISLE, 970, a) < 0.6) { const s = rnd(T.ISLE, 971, a) < 0.5 ? -1 : 1, px = Math.round(plan.mx[(a + b) >> 1] + s * 60), py = Math.round(a + (b - a) * (0.3 + rnd(T.ISLE, 972, a) * 0.4)), prx = 10, pry = 6; if (rectFree(px - prx - 2, py - pry - 2, 2 * prx + 4, 2 * pry + 4)) { for (let y = py - pry; y <= py + pry; y++) for (let x = px - prx; x <= px + prx; x++) if (Math.hypot((x + 0.5 - px) / prx, (y + 0.5 - py) / pry) < 1 && free(x, y)) set(x, y, K.WATER, -7); tree(px + s * (prx + 3), py + 2, 4, 1); plan.pond = plan.pond || { x: px, y: py, rx: prx, ry: pry }; } }
        for (let k = 0; k < (gt ? 0 : Math.max(1, n >> 1)); k++) { const c = fortSpot(a + 10 + k * (b - a) / Math.max(1, n >> 1), a + (k + 1) * (b - a) / Math.max(1, n >> 1) - 10, (x, y) => farSide(x, y) && Math.abs(x - plan.mx[y]) < 60); if (c) { gunPitB(c[0], c[1]); rec.pits++; } }
        for (const sd2 of [-1, 1]) { let y = a + 3; while (y < b - 20) { const h = 22 + ((rnd(T.ISLE, 980 + (sd2 > 0 ? 1 : 0), y) * 22) | 0); let x = Math.round(plan.mx[Math.min(L - 1, y + (h >> 1))] + sd2 * 6);
            for (let q = 0; q < 6; q++) { const room = sd2 < 0 ? x : W - x; if (room < 12) break; let w = Math.min(room, 26 + ((rnd(T.ISLE, 990 + q, y * 3 + sd2) * 40) | 0)); if (room - w < 24) w = room; const x0 = sd2 < 0 ? x - w : x; rec.fields += parcel(x0, y, w, Math.min(h, b - 2 - y), blk++) > 0 ? 1 : 0; x += sd2 * w; }
            y += h; } }
        rec.fields += gapFill(a, b, 0, blk + 40);
        for (let y = a + 4; y < b - 4; y += 15) for (const sd2 of [-1, 1]) if (rnd(T.TREE, y * 5 + sd2, 77) < 0.55) { const x = Math.round(plan.mx[y] + sd2 * 8); if (free(x, y)) tree(x, y, 2, 3); } } /* (poplars along the road) */
      if (m.t === 'main_cove') { /* the road runs out to a jetty over the beach with a barge beside it, two gun pits in the dunes, a lighthouse on the shore */
        let yE = -1; for (let y = a; y < b; y++) if (land[idx(Math.round(plan.mx[y]), y)] === 1) yE = y;
        if (yE > 0) { const jx0 = Math.round(plan.mx[yE]) - 5, jw = 10; let wet0 = -1, jy = yE + 1;
          for (; jy < Math.min(L - 2, yE + 70); jy++) { let wet = 0; for (let x = jx0; x < jx0 + jw; x++) { if (inB(x, jy) && Kr[idx(x, jy)] === K.SEA) wet++; set(x, jy, K.QUAY, -1); } if (wet === jw && wet0 < 0) wet0 = jy; if (wet0 >= 0 && jy - wet0 >= 14) break; }
          plan.jetty2 = { x0: jx0, w: jw, y0: yE, y1: jy }; plan.boats.push({ x0: jx0 + jw + 2, y0: Math.max(yE + 6, jy - 20), w: 18, h: 7, cargo: 1, dmg: 0 }); rec.jetty = 1;
          for (let k = 0; k < 2; k++) { const c = fortSpot(a + 4, yE - 6, (x, y) => land[idx(x, y)] === 1 && dL[idx(x, y)] >= 6 && Math.abs(x - jx0 - 5) > 18); if (c) { gunPitB(c[0], c[1]); rec.pits++; } }
          const lh = near(8, 8, jx0 + 5 + 34, yE - 10, 30, (x, y) => land[idx(x + 4, y + 4)] === 1 && dL[idx(x + 4, y + 4)] >= 3 && dL[idx(x + 4, y + 4)] < 9); if (lh) { round(lh[0] + 4, lh[1] + 4, 3, { t: 'works', label: 'Lighthouse', part: 'lighthouse', red: rnd(T.ISLE, 1030, a) < 0.5 }); rec.lighthouse = 1; } }
        if (yE > 0) rec.fields += gapFill(a, yE - 6, 16, 900 + mains.indexOf(m) * 100); /* (fields in what is left of the cove's land behind its dunes) */
        for (let y = a; y < b; y++) for (let x = 0; x < W; x++) { const i = idx(x, y); if (land[i] !== 1 || Kr[i] !== K.MEADOW || Br[i] !== -1) continue; if (dL[i] <= 13 + 7 * vn(x * 0.05 + 31, y * 0.05)) { Kr[i] = K.BEACH; Br[i] = -13; } } /* (a sandy band along the cove's waterline, sand under marram grass as on the south shore, but narrower) */ }
      if (m.t === 'main_open') { /* the meadow's enclosures: one or two hedgerows across it (trees close together, a gap at the road and a gateway or two), a hedge down one side, a pond with a willow, a copse */
        const hedge = (x0, y0, x1, y1, gaps) => { const len = Math.hypot(x1 - x0, y1 - y0); for (let d = 0; d < len; d += 2.5 + rnd(T.ISLE, 1001, a + d) * 1.5) { const x = x0 + (x1 - x0) * d / len + (rnd(T.ISLE, 1002, a * 7 + d) - 0.5) * 2, y = y0 + (y1 - y0) * d / len + (rnd(T.ISLE, 1003, a * 7 + d) - 0.5) * 2; if (gaps.some(g => Math.hypot(g[0] - x, g[1] - y) < g[2])) continue; if (free(Math.round(x), Math.round(y)) && Math.abs(x - plan.mx[Math.max(0, Math.min(L - 1, Math.round(y)))]) > 9) tree(x, y, rnd(T.ISLE, 1004, a * 7 + d) < 0.12 ? 4 : 3); } };
        const nh = 1 + Math.floor(rnd(T.ISLE, 1005, a) * 2);
        for (let k = 0; k < nh; k++) { const y = Math.round(a + (b - a) * (k + 1) / (nh + 1) + (rnd(T.ISLE, 1006 + k, a) - 0.5) * 30), tilt = (rnd(T.ISLE, 1008 + k, a) - 0.5) * 30, g1 = 20 + rnd(T.ISLE, 1010 + k, a) * (W - 40); hedge(2, y - tilt / 2, W - 2, y + tilt / 2, [[g1, y, 7]]); }
        if (rnd(T.ISLE, 1012, a) < 0.6) { const sx = rnd(T.ISLE, 1013, a) < 0.5 ? 6 + rnd(T.ISLE, 1014, a) * 30 : W - 6 - rnd(T.ISLE, 1014, a) * 30; hedge(sx, a + 6, sx + (rnd(T.ISLE, 1015, a) - 0.5) * 20, b - 6, [[sx, (a + b) / 2, 6]]); }
        if (rnd(T.ISLE, 1016, a) < 0.55) { const sd3 = rnd(T.ISLE, 1017, a) < 0.5 ? -1 : 1, py = Math.round(a + (b - a) * (0.25 + rnd(T.ISLE, 1018, a) * 0.5)), px = Math.round(plan.mx[py] + sd3 * (50 + rnd(T.ISLE, 1019, a) * 30)), prx = 8 + Math.floor(rnd(T.ISLE, 1020, a) * 5), pry = 5 + Math.floor(rnd(T.ISLE, 1021, a) * 3);
          if (px - prx > 4 && px + prx < W - 4 && rectFree(px - prx - 2, py - pry - 2, 2 * prx + 4, 2 * pry + 4)) { for (let y = py - pry; y <= py + pry; y++) for (let x = px - prx; x <= px + prx; x++) if (Math.hypot((x + 0.5 - px) / prx, (y + 0.5 - py) / pry) < 1 && free(x, y)) set(x, y, K.WATER, -7); tree(px + sd3 * (prx + 3), py + 2, 4, 1); } }
        if (rnd(T.ISLE, 1022, a) < 0.6) { const cy = Math.round(a + 20 + rnd(T.ISLE, 1023, a) * (b - a - 40)), cx = Math.round(plan.mx[cy] + (rnd(T.ISLE, 1024, a) < 0.5 ? -1 : 1) * (36 + rnd(T.ISLE, 1025, a) * 40)); for (let k = 0; k < 7; k++) { const x = cx + (rnd(T.ISLE, 1026, a * 11 + k) - 0.5) * 22, y = cy + (rnd(T.ISLE, 1027, a * 11 + k) - 0.5) * 16; if (x > 4 && x < W - 4 && free(Math.round(x), Math.round(y))) tree(x, y, 3 + Math.floor(rnd(T.ISLE, 1028, a * 11 + k) * 3)); } } }
      if (m.t === 'main_open') { /* a meadow (the land arena's open stretch, owner: "meadows with sheep and cows"): one to three fenced paddocks with cows (plan.pastures, the game's cows), one or two flocks of sheep grazing free (plan.flocks, the game's sheep), and lone trees, all clear of the road; nothing built, so a land ending's scene can lie on it */
        const np = 1 + Math.floor(rnd(T.ISLE, 980, a) * 3);
        for (let k = 0; k < np; k++) { const w = 30 + Math.floor(rnd(T.ISLE, 981 + k * 7, a) * 22), h = 20 + Math.floor(rnd(T.ISLE, 982 + k * 7, a) * 16), sd2 = rnd(T.ISLE, 983 + k * 7, a) < 0.5 ? -1 : 1, cy = Math.round(a + 20 + (b - a - 40) * (k + 0.5) / np), cx = Math.round(plan.mx[Math.min(L - 1, cy)] + sd2 * (44 + rnd(T.ISLE, 984 + k * 7, a) * 30));
          const pd = near(w, h, cx, cy, 44, (x, y) => x >= 4 && x + w <= W - 4 && y >= a + 4 && y + h <= b - 4 && farSide(x, y) && farSide(x + w, y) && farSide(x, y + h) && farSide(x + w, y + h)); if (pd) { fillR(pd[0], pd[1], w, h, K.MEADOW, -30); plan.pastures.push({ x0: pd[0], y0: pd[1], x1: pd[0] + w - 1, y1: pd[1] + h - 1, n: Math.max(2, Math.min(6, Math.round(w * h / 200))) }); } }
        const nf = 1 + Math.floor(rnd(T.ISLE, 990, a) * 2); plan.flocks = plan.flocks || [];
        for (let k = 0; k < nf; k++) for (let tr = 0; tr < 30; tr++) { const x = Math.round(14 + rnd(T.ISLE, 991 + k, a * 31 + tr) * (W - 28)), y = Math.round(a + 16 + rnd(T.ISLE, 993 + k, a * 31 + tr) * (b - a - 32)); if (!free(x, y) || Math.abs(x - plan.mx[y]) < 24 || plan.pastures.some(q => x > q.x0 - 14 && x < q.x1 + 14 && y > q.y0 - 12 && y < q.y1 + 12)) continue; plan.flocks.push({ x, y, n: 4 + Math.floor(rnd(T.ISLE, 995 + k, a) * 4) }); break; }
        const nt = 4 + Math.floor(rnd(T.ISLE, 996, a) * 5);
        for (let k = 0; k < nt; k++) for (let tr = 0; tr < 20; tr++) { const x = Math.round(8 + rnd(T.ISLE, 997, a * 53 + k * 20 + tr) * (W - 16)), y = Math.round(a + 8 + rnd(T.ISLE, 998, a * 53 + k * 20 + tr) * (b - a - 16)); if (!free(x, y) || Math.abs(x - plan.mx[y]) < 16 || plan.pastures.some(q => x > q.x0 - 8 && x < q.x1 + 8 && y > q.y0 - 8 && y < q.y1 + 8) || plan.flocks.some(q => Math.hypot(q.x - x, q.y - y) < 20)) continue; tree(x, y, 3 + Math.floor(rnd(T.ISLE, 999, a * 53 + k) * 3)); break; } }
      if (m.t === 'main_wood') { for (let k = 0; k < 2; k++) { const c = fortSpot(a + 14, b - 14, (x, y) => farSide(x, y) && Math.abs(x - plan.mx[y]) < 70); if (c) { gunPitB(c[0], c[1]); rec.pits++; } }
        const edge = y => smooth(a, a + 40, y) * (1 - smooth(b - 40, b, y));
        for (let y = a; y < b; y++) for (let x = 0; x < W; x++) { if (!free(x, y) || Math.abs(x - plan.mx[y]) < 8) continue; if (vn(x * 0.05 + 3, y * 0.05 + 5) < 0.1 + 0.52 * edge(y) + (vn(x * 0.2, y * 0.2) - 0.5) * 0.12) { set(x, y, K.MEADOW, -31); rec.wood++; } }
        for (let y = a; y < b; y += 4) for (let x = 0; x < W; x += 4) { const jx = x + Math.round((rnd(T.TREE, x, y) - 0.5) * 3), jy = y + Math.round((rnd(T.TREE, y, x) - 0.5) * 3); if (inB(jx, jy) && Br[idx(jx, jy)] === -31) tree(jx, jy, 3 + ((rnd(T.TREE, jx + 5, jy) * 2) | 0)); }
        rec.fields += gapFill(a, a + 44, 0, 900 + mains.indexOf(m) * 100) + gapFill(b - 44, b, 0, 950 + mains.indexOf(m) * 100); } } /* (the wood's thinning ends: any open space that is big enough is a field) */
  }
  // 7. the islets
  for (const q of isl) {
    const on = (x, y, m) => inB(x, y) && land[idx(x, y)] === q.id + 2 && Kr[idx(x, y)] === K.MEADOW && Br[idx(x, y)] === -1 && dL[idx(x, y)] >= m, pts = [];
    for (let y = Math.floor(q.cy - q.ry * 1.3); y <= q.cy + q.ry * 1.3; y++) for (let x = Math.floor(q.cx - q.rx * 1.3); x <= q.cx + q.rx * 1.3; x++) if (on(x, y, 0)) pts.push([x, y, dL[idx(x, y)]]);
    const best = (m, avoid, gap) => { let b = null; for (const p of pts) if (p[2] >= m && on(p[0], p[1], m) && !(avoid || []).some(a => Math.hypot(a[0] - p[0], a[1] - p[1]) < gap) && (!b || p[2] + rnd(T.ISLE, p[0], p[1]) * 2 > b[2])) b = p; return b; };
    const got = [];
    if (q.type === 'guns' || q.type === 'rock' || q.type === 'fort') { // a turret (the game's bunker) and a flak pit, as far apart as the islet allows
      const b = best(q.type === 'rock' ? 6 : 7, null, 0); if (b) { if (q.type === 'guns' || q.type === 'fort') { fillR(b[0] - 6, b[1] - 6, 12, 12, K.APRON); slot('bunker', 'isle', b[0], b[1], 6); got.push(b); const c = best(6, got, 16) || best(5, got, 12); if (c) { gunPit(c[0], c[1]); got.push(c); } } else { gunPit(b[0], b[1]); got.push(b); } }
      if (q.type === 'fort') for (let m = 0; m < 3; m++) { const c = best(5, got, 13); if (c && rectFree(c[0] - 5, c[1] - 3, 10, 6)) { building('works', c[0] - 5, c[1] - 3, 10, 6, 'h', 'S', { part: 'casemate', label: 'Casemate', sea: -1, style: 'flat', roof: 3 }); got.push(c); if (m === 0) { const d = best(6, got, 14); if (d && rectFree(d[0] - 7, d[1] - 7, 14, 14)) { gunPit(d[0], d[1]); got.push(d); } } } } /* (a fortress islet: a second flak pit and up to three casemates) */
      if (q.type === 'guns') { const c = best(5, got, 14); if (c && rectFree(c[0] - 5, c[1] - 3, 10, 6)) { const it = building('works', c[0] - 5, c[1] - 3, 10, 6, 'h', 'S', { part: 'casemate', label: 'Casemate', sea: -1, style: 'flat', roof: 3 }); got.push(c); } } }
    if (q.type === 'houses') { // a lane across the islet, a few houses facing it with gardens behind, sometimes a lighthouse on the shore
      const ly = q.cy - 2; let xa = null, xb = null; for (let x = q.cx - q.rx * 1.3; x <= q.cx + q.rx * 1.3; x++) if (on(Math.round(x), ly, 3) && on(Math.round(x), ly + 3, 3)) { if (xa === null) xa = Math.round(x); xb = Math.round(x); }
      if (xa !== null && xb - xa > 16) { const st = { cls: 'local', axis: 'h', tank: false, pts: [], yc: ly + 2, x0: xa, x1: xb, w: 4, id: plan.streets.length }; plan.streets.push(st); for (let x = xa; x <= xb; x++) { st.pts.push([x, ly + 2, 4]); for (let y = ly; y < ly + 4; y++) set(x, y, K.STREET, -2 - st.id); }
        let n = 0; for (let x = xa + 2; x + 8 <= xb; x += 11) for (const up of [1, -1]) { const w = 7 + ((rnd(T.ISLE, 30, x * 3 + up) * 3) | 0), h = 7, y0 = up > 0 ? ly + 4 : ly - h; if (n >= 8 || rnd(T.ISLE, 31, x * 5 + up) < 0.12 || !rectFree(x - 1, up > 0 ? y0 : y0 - 3, w + 2, h + 3)) continue;
          const it = building('house', x, y0, w, h, 'h', up > 0 ? 'S' : 'N'); n++; for (let y = up > 0 ? y0 + h : y0 - 3; y < (up > 0 ? y0 + h + 3 : y0); y++) for (let xx = x; xx < x + w; xx++) if (free(xx, y)) set(xx, y, K.GARDEN, it.id); tree(x + w / 2, up > 0 ? y0 + h + 2 : y0 - 2, 2, 4); } }
      if (rnd(T.ISLE, 32, q.id) < 0.6) { let tip = null; for (let y = Math.floor(q.cy - q.ry * 1.3); y <= q.cy + q.ry * 1.3; y++) for (let x = Math.floor(q.cx - q.rx * 1.3); x <= q.cx + q.rx * 1.3; x++) if (inB(x, y) && land[idx(x, y)] === q.id + 2 && dL[idx(x, y)] >= 3 && dL[idx(x, y)] < 5 && (!tip || x > tip[0])) tip = [x, y];
        if (tip && (!bands || (() => { for (let yy = tip[1] - 4; yy <= tip[1] + 4; yy++) for (let xx = tip[0] - 4; xx <= tip[0] + 4; xx++) if (inB(xx, yy) && Kr[idx(xx, yy)] === K.BLDG) return false; return true; })())) round(tip[0], tip[1], 3, { t: 'works', label: 'Lighthouse', part: 'lighthouse', red: rnd(T.ISLE, 33, q.id) < 0.5 }); } } /* (a segment list: no lighthouse on a house) */
    if (q.type === 'farm') { // a tiny farm: the farmhouse and the barn round a yard, a paddock with cows, a field
      const isle = (x, y) => land[idx(x, y)] === q.id + 2, fm = near(18, 15, q.cx - 19, q.cy - 7, q.rx, isle);
      if (fm) { const [fx0, fy0] = fm; fillR(fx0, fy0 + 6, 18, 4, K.COURT); building('farmhouse', fx0, fy0 + 10, 9, 5, 'h', 'S'); building('barn', fx0 + 10, fy0 + 10, 8, 5, 'h', 'S', { roof: 2 }); building('barn', fx0, fy0, 18, 6, 'h', 'N', { roof: 2 }); plan.farms.push({ x0: fx0, y0: fy0, w: 18, h: 15 }); }
      const pw = q.rx > 30 ? 22 : 16, ph = q.rx > 30 ? 15 : 12, pd = near(pw, ph, q.cx + 10, q.cy - 6, q.rx, isle); if (pd) { fillR(pd[0], pd[1], pw, ph, K.MEADOW, -30); plan.pastures.push({ x0: pd[0], y0: pd[1], x1: pd[0] + pw - 1, y1: pd[1] + ph - 1, n: q.rx > 30 ? 4 : 3 }); }
      for (const [fx, fy] of [[q.cx, q.cy + q.ry * 0.55], [q.cx, q.cy - q.ry * 0.6]]) { const fw = Math.min(34, Math.round(q.rx * 0.7)), fh = Math.min(14, Math.round(q.ry * 0.38)), fd = near(fw, fh, fx, fy, q.rx, isle); if (fd) parcel(fd[0], fd[1], fw, fh, 900 + q.id * 3 + (fy > q.cy ? 1 : 0)); } } // fields, as large as the islet allows
    if (q.type === 'lagoon') { /* the lagoon harbour (plan 12.22): the ring island's basin, open to the south. A quay all round the basin, warehouses behind it, cranes on the quay with their jibs over the water, ships moored along it, flak and a bunker either side of the mouth, a lighthouse */
      const bx = q.rx * 0.6, by = q.ry * 0.58, mw = Math.round(q.rx * 0.34), inner = (x, y) => Math.hypot((x + 0.5 - q.cx) / bx, (y + 0.5 - q.cy) / by), mine2 = (x, y) => inB(x, y) && land[idx(x, y)] === q.id + 2, rec = { cx: q.cx, cy: q.cy, rx: q.rx, ry: q.ry, y0: Math.round(q.cy - q.ry), y1: Math.round(q.cy + q.ry), cranes: 0, ships: 0, sheds: 0, guns: 0 }; plan.lagoons = (plan.lagoons || []).concat([rec]);
      const ring = a => [q.cx + (bx + (q.rx - bx) * 0.55) * Math.cos(a), q.cy + (by + (q.ry - by) * 0.55) * Math.sin(a)];
      /* warehouses on the ring behind the quay, before the paving takes the open ground */
      for (let k = 0; k < 8; k++) { const a = lerp(-0.12, 1.12, (k + 0.5) / 8) * Math.PI, [px, py] = ring(a), side = Math.abs(Math.cos(a)) > 0.6, sw = side ? 11 : k % 2 ? 22 : 28, sh = side ? (k % 2 ? 22 : 26) : k % 2 ? 11 : 9; const sp = near(sw, sh, px, py, 16, (x, y) => { const cx = x + (sw >> 1), cy = y + (sh >> 1); return mine2(cx, cy) && inner(cx, cy) > 1.25 && dL[idx(cx, cy)] >= 5; }); /* (upright on the sides, where the ring is narrow) */
        if (sp) { building('works', sp[0], sp[1], sw, sh, side ? 'v' : 'h', 'S', { label: 'Warehouse', style: 'gable', roof: 1 + (k % 3) }); rec.sheds++; } }
      /* the mouth: a flak pit and a bunker on each side, a lighthouse on the east mole */
      for (const sd of [-1, 1]) { const mx = q.cx + sd * (mw + 15), my = q.cy - by * 0.55; const g = near(14, 14, mx, my, 16, (x, y) => mine2(x + 7, y + 7) && dL[idx(x + 7, y + 7)] >= 4); if (g) { gunPit(g[0] + 7, g[1] + 7); rec.guns++; }
        const b2 = near(14, 14, q.cx + sd * (mw + 15), my - 24, 16, (x, y) => mine2(x + 7, y + 7) && dL[idx(x + 7, y + 7)] >= 4); if (b2) { fillR(b2[0] + 1, b2[1] + 1, 12, 12, K.APRON); slot('bunker', 'isle', b2[0] + 7, b2[1] + 7, 6); rec.guns++; } }
      /* the quay, and concrete behind it */
      for (let y = Math.floor(q.cy - q.ry * 1.2); y <= q.cy + q.ry * 1.2; y++) for (let x = Math.floor(q.cx - q.rx * 1.2); x <= q.cx + q.rx * 1.2; x++) { if (!mine2(x, y)) continue; const i = idx(x, y), e = inner(x, y); if (e >= 1.5 || Br[i] >= 0 || (Kr[i] !== K.MEADOW && Kr[i] !== K.BEACH)) continue;
        if (dL[i] <= 6) { Kr[i] = K.QUAY; Br[i] = -12; } else if (dL[i] <= 15 && Kr[i] === K.MEADOW && Br[i] === -1) { Kr[i] = K.APRON; Br[i] = -1; } }
      /* cranes on the quay, jibs over the basin; none at the mouth */
      for (let k = 0; k < 7; k++) { const a = lerp(-0.18, 1.18, (k + 0.5) / 7) * Math.PI, qx = Math.round(q.cx + (bx + 3.5) * Math.cos(a)), qy = Math.round(q.cy + (by + 3.5) * Math.sin(a)); if (!mine2(qx, qy) || Kr[idx(qx, qy)] !== K.QUAY) continue; const nx = q.cx - qx, ny = q.cy - qy, nn = Math.hypot(nx, ny) || 1; plan.cranes.push({ x: qx, y: qy, dx: nx / nn, dy: ny / nn }); rec.cranes++; }
      /* ships moored along the quay, bows to the mouth side: the sides upright, the far side across */
      { const taken = [], wet = (x0, y0, w, h) => { for (let y = y0 - 1; y < y0 + h + 1; y++) for (let x = x0 - 1; x < x0 + w + 1; x++) if (!inB(x, y) || land[idx(x, y)] !== 0 || Kr[idx(x, y)] !== K.SEA) return false; return true; };
        const tries = [[0.5, 'h'], [0.18, 'h'], [0.82, 'h'], [-0.02, 'v'], [1.02, 'v'], [0.1, 'v'], [0.9, 'v']]; let n = 0;
        for (const [f, ori] of tries) { if (n >= 5) break; const a = f * Math.PI, kind = ['freighter', 'coaster', 'tanker', 'coaster'][(rnd(T.SEA, n, q.id + 3) * 4) | 0], len = kind === 'coaster' ? 24 : 34, w = ori === 'h' ? len : 10, h = ori === 'h' ? 9 : len;
          const ex = q.cx + bx * Math.cos(a), ey = q.cy + by * Math.sin(a), x0 = Math.round(ori === 'h' ? ex - w / 2 : ex + (Math.cos(a) > 0 ? -w - 7 : 7)), y0 = Math.round(ori === 'h' ? ey - h - 7 : ey - h / 2 - (len > 30 ? 4 : 0));
          if (taken.some(t => x0 < t[0] + t[2] + 3 && t[0] < x0 + w + 3 && y0 < t[1] + t[3] + 3 && t[1] < y0 + h + 3) || !wet(x0, y0, w, h)) continue;
          plan.ships.push({ kind, ori, bow: ori === 'h' ? 1 : -1, x0, y0, w, h, dmg: false }); taken.push([x0, y0, w, h]); n++; rec.ships++; } }
      { let tip = null; for (let y = Math.floor(q.cy - q.ry * 1.3); y <= q.cy; y++) for (let x = Math.ceil(q.cx + mw + 2); x <= q.cx + q.rx * 1.3; x++) if (mine2(x, y) && dL[idx(x, y)] >= 3 && dL[idx(x, y)] < 5 && Kr[idx(x, y)] !== K.QUAY && Kr[idx(x, y)] !== K.BLDG && (!tip || y < tip[1])) tip = [x, y];
        if (tip) round(tip[0], tip[1], 3, { t: 'works', label: 'Lighthouse', part: 'lighthouse', red: false }); } }
    for (const p of pts) if (on(p[0], p[1], 4) && rnd(T.TREE, p[0] * 3, p[1]) < (q.type === 'houses' ? 0.012 : 0.006)) tree(p[0], p[1], 2 + ((rnd(T.TREE, p[1], p[0]) * 2) | 0)); // a few trees on the grass
    plan.isles.push(Object.assign({ cx: q.cx, cy: q.cy, rx: q.rx, ry: q.ry, type: q.type }, bands ? { band: q.band } : null)); }
  // 8. no small fields: a field cut down by the shore, the wood, the pond or a farmstead to less than 400 px, thinner than 12 px, or mostly edge
  // (under 35 percent of it 2 px inside its own outline) joins the field it shares most border with, or becomes meadow; smallest first.
  { let NP = 1; for (let i = 0; i < N; i++) if (F[i] >= NP) NP = F[i] + 1; const cn = new Int32Array(NP), cc = new Int32Array(NP), bx0 = new Int32Array(NP).fill(1e9), bx1 = new Int32Array(NP).fill(-1), by0 = new Int32Array(NP).fill(1e9), by1 = new Int32Array(NP).fill(-1), order = []; /* (per field, in the order first met: typed arrays, not a Map of objects; the same result) */
    for (let i = 0; i < N; i++) { const id = F[i]; if (id < 0 || Kr[i] !== K.FIELD || land[i] !== 1) continue; /* the large island's fields; an islet's field is placed whole */ const x = i % W, y = (i / W) | 0; if (!cn[id]) order.push(id);
      cn[id]++; if (x < bx0[id]) bx0[id] = x; if (x > bx1[id]) bx1[id] = x; if (y < by0[id]) by0[id] = y; if (y > by1[id]) by1[id] = y; if (x > 1 && x < W - 2 && y > 1 && y < L - 2 && F[i - 2] === id && F[i + 2] === id && F[i - 2 * W] === id && F[i + 2 * W] === id) cc[id]++; }
    const small = order.filter(id => cn[id] < 400 || Math.min(bx1[id] - bx0[id], by1[id] - by0[id]) + 1 < 12 || cc[id] < cn[id] * 0.35).map(id => ({ id, n: cn[id], px: [] })).sort((a, b) => a.n - b.n), gone = new Set(small.map(o => o.id));
    if (small.length) { const sm = new Map(small.map(o => [o.id, o])); for (let i = 0; i < N; i++) { const id = F[i]; if (id < 0 || !gone.has(id) || Kr[i] !== K.FIELD || land[i] !== 1) continue; sm.get(id).px.push(i); } }
    for (const o of small) { const nb = new Map(); for (const i of o.px) { const x = i % W; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && Kr[j] === K.FIELD && F[j] >= 0 && F[j] !== o.id && !gone.has(F[j])) nb.set(F[j], (nb.get(F[j]) || 0) + 1); }
      let to = -1, best = 0; for (const [id, c] of nb) if (c > best) { best = c; to = id; }
      for (const i of o.px) { if (to >= 0) F[i] = to; else { Kr[i] = K.MEADOW; Br[i] = -1; F[i] = -1; } } }
    plan.fieldsMerged = small.length; }
  if (!plan.slots.some(c => c.kind === 'flak' && c.y < by0)) for (const q of isl) { const gs = bands ? 14 : 9, g = near(gs, gs, q.cx, q.cy, q.rx * 1.2, (x, y) => land[idx(x, y)] === q.id + 2); if (g) { gunPit(g[0] + (bands ? 7 : 5), g[1] + (bands ? 7 : 5)); break; } } /* (a band's pit is 12 px, its room 14: the Campaign's own search stays as it was) */ // the chain always has a flak gun
  plan.stage.total = +(now() - t0).toFixed(2);
  return plan;
}
// ---------- the desert (Enigma Run level 2): open desert with oasis villages and strongpoints ----------
// Built by its own function, as the islands are: a dirt track (the tank route) along the strip, and features placed on it by share of the length
// (P.features: { kind: 'oasis', at, size: 'small' | 'medium' | 'large', held } or { kind: 'post', at }). An oasis village (owner mockups G, H, I):
// a pool in a grove of date palms on one side of the track, packed flat-roofed houses sharing their walls on the other (and all round it when
// large), a small square with the white domed hall and a well; the larger the village, the heavier the damage. A held village and a strongpoint
// in the open (mockups D2, D3) carry the fortification kit: fire trenches in fire bays and traverses with their spoil on the enemy side, dug-in
// pits with sandbag rings (gun slots), belts of concertina wire, a marked minefield with a lane for the track, an anti-tank ditch with a
// roadblock where the track crosses, camouflage nets, a tank dug in hull-down, MG nests on flat roofs and a bunker; the track always keeps a way through.
function desertLand(o) {
  const P = Object.assign({}, PRESETS[o.preset] || PRESETS.oasis, o.params || {}), seed = o.seed | 0, W = P.W, L = P.L | 0, N = W * L, ox = Math.round((W - 224) / 2); /* (ox: the level's strip is laid out for 224 columns; in the wide world it stands in the middle, as the islands' land does, the rock and sand either side of it) */
  const rnd = (tag, i, j = 0) => h32(h32(seed, tag), h32(i | 0, j | 0)) / 4294967296, TD = 31;
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()), t0 = now();
  const Kr = new Uint8Array(N).fill(K.DESERT), Br = new Int32Array(N).fill(-1);
  const idx = (x, y) => y * W + x, inB = (x, y) => x >= 0 && x < W && y >= 0 && y < L;
  const plan = { v: 1, tunnels: [], seed, preset: o.preset, W, L, P, K: Kr, B: Br, F: new Int32Array(N).fill(-1), parcels: [], U: new Float32Array(L), D: new Float32Array(L), mx: new Float32Array(L), aw: new Float32Array(L).fill(9),
    streets: [], items: [], trees: [], slots: [], craters: [], fires: [], squares: [], churches: [], parks: [], lots: [], bridges: [], boats: [], stage: {}, ships: [], shipLanes: [], obstacles: [], farms: [], coast: null, quarters: [], trainRuns: [], stars: [], civic: [], works: [], heaps: [], steam: [], basins: [], cranes: [], stacks: [], gantries: [], wires: [], barrels: [], beachSlots: [], rivers: [], river: null,
    wells: [], caravans: [], pits: [], coils: [], mines: [], signs: [], nets: [], barriers: [], oasis: [], posts: [], tufts: [], plots: [], industry: [] };
  const addItem = it => { it.id = plan.items.length; plan.items.push(it); return it; };
  const set = (x, y, k, b = -1) => { if (inB(x, y)) { const i = idx(x, y); Kr[i] = k; Br[i] = b; } };
  const open = (x, y) => inB(x, y) && (Kr[idx(x, y)] === K.DESERT || Kr[idx(x, y)] === K.OASIS) && Br[idx(x, y)] === -1;
  // a chimney's black smoke, animated (the settlement's animated fire layer draws it): the chimney's top at (x, y)
  const smoke = (x, y, k) => plan.fires.push({ x, y, w: 3, h: 3, x0: Math.round(x) - 1, y0: Math.round(y) - 1, item: -1, seed: h32(seed, 99000 + Math.round(x) * 7 + Math.round(y) + k), smoke: true });
  const flareFx = (x, y, k) => plan.fires.push({ x, y, w: 3, h: 3, x0: Math.round(x) - 1, y0: Math.round(y) - 1, item: -1, seed: h32(seed, 99500 + Math.round(x) * 7 + Math.round(y) + k), flare: true }); // a flare's animated flame, its base at (x, y)
  // a box of open ground, clear of the road and of the railway's corridor (laid after the features): xa..xb, ya..yb
  const freeBox = (xa, xb, ya, yb) => { for (let yy = ya; yy <= yb; yy++) for (let xx = Math.min(xa, xb); xx <= Math.max(xa, xb); xx++) { if (!open(xx, yy)) return false; if (RX !== null && Math.abs(xx - RXat(yy)) < 14) return false; } return true; };
  // a site for an industrial yard, w x h with a 4 px margin: the first free box found scanning out from the middle of rows y0..y1, nearest the road first
  const findSite = (y0, y1, w, h, tag) => { const ym = (y0 + y1) / 2, rows = []; for (let y = Math.round(y0); y + h <= y1; y += 6) rows.push(y); rows.sort((a, b) => Math.abs(a + h / 2 - ym) + rnd(TD, tag, a) * 20 - (Math.abs(b + h / 2 - ym) + rnd(TD, tag, b) * 20));
    for (const y of rows) { const m = MX(y + h / 2), xs = []; for (let x = 6; x + w < W - 6; x += 4) xs.push(x); xs.sort((a, b) => Math.abs(a + w / 2 - m) - Math.abs(b + w / 2 - m)); for (const x of xs) if (freeBox(x - 4, x + w + 3, y - 4, y + h + 3)) return { x, y }; } return null; };
  const reserve = (xa, xb, ya, yb) => { for (let yy = ya; yy <= yb; yy++) for (let xx = xa; xx <= xb; xx++) if (open(xx, yy)) Br[idx(xx, yy)] = -51; };
  const rectOpen = (x0, y0, w, h) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (!inB(x, y) || Kr[idx(x, y)] !== K.DESERT || Br[idx(x, y)] !== -1) return false; return true; };
  // a gun slot's footprint never touches a road or a bridge, and keeps a margin from the railway, its corridor and a runway (the slot is then not made: its callers ignore a slot that is not in plan.slots)
  const onLine = (x, y, r) => { const m = Math.ceil(r) + 3, e = Math.ceil(r); for (let yy = -m; yy <= m; yy++) for (let xx = -m; xx <= m; xx++) { const X = Math.round(x) + xx, Y = Math.round(y) + yy; if (!inB(X, Y)) continue; const i = idx(X, Y), k = Kr[i]; if (k === K.RAIL || k === K.RBRIDGE || k === K.RUNWAY || (k === K.DESERT && Br[i] === -50)) return true; if ((k === K.ROAD || k === K.BRIDGE) && Math.abs(xx) <= e && Math.abs(yy) <= e) return true; } return false; };
  const slot = (kind, on, x, y, r, item) => { const c = { kind, on, x: Math.round(x), y: Math.round(y), r, id: plan.slots.length }; if (item !== undefined) c.item = item; if (kind !== 'parked' && on !== 'roof' && onLine(c.x, c.y, r)) return c; plan.slots.push(c); return c; };
  let nSeed = 0; const sd = () => h32(seed, 93000 + nSeed++);
  // 1. the track
  const c0 = 70 + rnd(TD, 1) * 84, amp = 6 + rnd(TD, 2) * 10, fr = 0.005 + rnd(TD, 3) * 0.006, ph = rnd(TD, 4) * 6.283;
  const feats = P.features || [], span = F => [Math.round(L * F.at0), Math.round(L * F.at1)];
  const lateIn = new Set(feats.filter(F => F.at0 !== undefined && F.kind !== 'pass' && feats.some(G => G.kind === 'pass' && Math.abs(span(G)[1] - span(F)[0]) < 3))); // a feature right after a pass takes the track over only past the pass's end: the fort stands on the track 40 to 80 px before it, and the track must run straight through its gates
  const roadT = y => { let sw = 0, st = 0; for (const F of feats) { if (F.at0 === undefined) continue; const [a, b] = span(F), a2 = lateIn.has(F) ? a + 60 : a, f = smooth(a2 - 70, a2, y) * (1 - smooth(b, b + 70, y)); sw += f; st += f * ((F.roadX !== undefined ? F.roadX : F.kind === 'airbase' ? 34 : 142) + ox); } return [sw ? st / sw : null, Math.min(1, sw)]; }; /* neighbouring features blend, so the track swings across smoothly */ // a valley, pass, junction or airbase sets where the track runs
  for (let y = 0; y < L; y++) { let m = clamp(c0 + ox + amp * Math.sin(y * fr + ph), 34 + ox, W - 34 - ox); const [t, w] = roadT(y); if (w > 0) m = lerp(m, t + 4 * Math.sin(y * 0.02 + ph), w); plan.mx[y] = P.road0 !== undefined ? lerp(P.road0, m, smooth(0, 200, y)) : m; }
  const ar = { cls: 'arterial', axis: 'v', tank: true, dirt: true, pts: [], y0: 0, y1: L - 1 }; ar.id = plan.streets.length; plan.streets.push(ar);
  for (let y = 0; y < L; y++) { ar.pts.push([plan.mx[y], y, 9]); for (let x = Math.floor(plan.mx[y] - 5); x <= plan.mx[y] + 5; x++) if (Math.abs(x + 0.5 - plan.mx[y]) < 4.5) set(x, y, K.ROAD, -2 - ar.id); }
  const MX = y => plan.mx[clamp(Math.round(y), 0, L - 1)];
  // rock walls (valley, pass): the strip's edges rise as rock (K.CLIFF, game type 'rock': the plane flies over, ground units keep off); edges per row in plan.walls
  const WL = plan.wallL = new Float32Array(L).fill(-1), WR = plan.wallR = new Float32Array(L).fill(W);
  for (const F of feats) { if (F.kind !== 'valley' && F.kind !== 'pass') continue; const [a, b] = span(F), ph2 = rnd(TD, 90, a);
    for (let y = Math.max(0, a - 40); y < Math.min(L, b + 40); y++) { const ramp = smooth(a - 40, a + 30, y) * (1 - smooth(b - 30, b + 40, y)) * smooth(0, 56, y); if (ramp <= 0) continue; /* (rising from the plan's first row, so the rock never starts as a straight edge where another plan joins) */
      let l, r; if (F.kind === 'valley') { l = ox + 34 + Math.sin(y * 0.02 + ph2) * 10 + vn(y * 0.05, 1 + ph2) * 10; r = ox + 194 - Math.sin(y * 0.017 + ph2) * 10 - vn(y * 0.05, 2 + ph2) * 10; }
      else { const nr = smooth(a, a + 110, y) * (1 - smooth(b - 60, b, y)); l = ox + lerp(20, 52, nr) + vn(y * 0.06, 4 + ph2) * 8; r = ox + lerp(204, 172, nr) - vn(y * 0.06, 5 + ph2) * 8; } // the pass closes in to a 120 px gorge
      WL[y] = Math.max(WL[y], lerp(-1, l, ramp)); WR[y] = Math.min(WR[y], lerp(W, r, ramp)); } }
  // the railway (P.rail): a main line straight down the strip, a 16 px corridor kept clear for the game's trains, level crossings where the track crosses it
  const RM = plan.RM = new Uint8Array(N), RX = P.rail ? P.rail.x : null, RA = P.rail && P.rail.x0 !== undefined ? P.rail.x0 : RX, RB = P.rail && P.rail.x1 !== undefined ? P.rail.x1 : RX;
  const RXbase = y => y < 160 ? lerp(RA, RX, smooth(0, 160, y)) : y > L - 161 ? lerp(RX, RB, smooth(L - 161, L - 1, y)) : RX; // (the line can come in and leave at another x, curving over 160 px)
  const RXat = RXbase; // (the line keeps its own smooth curve; the rock gives way to it, below)
  // the rock gives way to the line: a wall never comes nearer than 26 px to the line's centre (20 px from the rails, past the cliff's own shadow), receding smoothly
  const cutL = new Float32Array(L); // (how far the left wall receded: the pass's gorge keeps its width, so the right wall comes in by the same)
  if (RX !== null) for (const [A, sgn] of [[WL, 1], [WR, -1]]) { const d = new Float32Array(L); let any = false;
    for (let y = 0; y < L; y++) { const live = sgn > 0 ? A[y] >= 0 : A[y] < W; if (!live) continue; const want = RXat(y) - sgn * 26, over = sgn > 0 ? A[y] - want : want - A[y]; if (over > 0) { d[y] = over; any = true; } }
    if (!any) continue; const bl = new Float32Array(L); for (let pass = 0; pass < 2; pass++) { for (let y = 0; y < L; y++) { let t = 0, n = 0; for (let k = -12; k <= 12; k++) { const q = y + k; if (q >= 0 && q < L) { t += d[q]; n++; } } bl[y] = t / n; } for (let y = 0; y < L; y++) d[y] = Math.max(bl[y] * 1.6, d[y]); }
    for (let y = 0; y < L; y++) if (d[y] > 0) { const live = sgn > 0 ? A[y] >= 0 : A[y] < W; if (!live) continue; const want = RXat(y) - sgn * 26, v = A[y] - sgn * d[y]; const was = A[y]; A[y] = sgn > 0 ? Math.min(v, want) : Math.max(v, want); if (sgn > 0) cutL[y] = was - A[y]; if (sgn > 0 ? A[y] < 1 : A[y] > W - 2) A[y] = sgn > 0 ? -1 : W; } }
  for (const F of feats) { if (F.kind !== 'pass') continue; const [pa, pb] = span(F); for (let y = Math.max(0, pa - 40); y < Math.min(L, pb + 40); y++) if (cutL[y] > 0 && WL[y] >= 0 && WR[y] < W) WR[y] = Math.max(WR[y] - cutL[y], WL[y] + 60); }
  const gameRail = P.railLook === 'game'; // P.railLook 'game': the track as the game draws its own (level 2, so the plan's line matches the boss ground's)
  const layRail = (xAt, y0, y1) => { for (let y = y0; y <= y1; y++) { const c = Math.round(xAt(y)), c1 = Math.round(xAt(Math.min(y1, y + 1))), lo = Math.min(c, c1), hi = Math.max(c, c1); // (where the line bends a row's rails span the shift to the next row, so a curve stays one unbroken pair of rails)
    const bw = gameRail ? 4 : 6; // (the game's look: ballast and sleepers 4 px each side, as on the Campaign's own track)
    for (let x = lo - bw; x <= hi + bw; x++) { if (!inB(x, y)) continue; const i = idx(x, y), rail = (x >= lo - 3 && x <= hi - 3) || (x >= lo + 3 && x <= hi + 3), m = rail ? 2 : gameRail ? (y % 5 < 2 ? 3 : 1) : (y % 3 === 0 && x >= c - 5 && x <= c + 5) ? 3 : 1;
      if (Kr[i] === K.ROAD) { if (m === 2) RM[i] = 2; continue; } if (Kr[i] === K.RBRIDGE) { RM[i] = Math.max(RM[i], m); continue; } if (Kr[i] === K.RAIL && RM[i] === 2 && m !== 2) continue; Kr[i] = K.RAIL; Br[i] = -1; RM[i] = m; } } };
  if (RX !== null) { for (let y = 0; y < L; y++) { const c = Math.round(RXat(y)); for (let x = c - 8; x <= c + 8; x++) if (inB(x, y) && Kr[idx(x, y)] === K.DESERT) Br[idx(x, y)] = -50; } const r0 = RA === RX ? 0 : 160, r1 = RB === RX ? L - 1 : L - 161; plan.trainRuns.push({ x: RX, y0: r0, y1: r1, line: 'main' }); plan.rail = { x: RX }; }
  for (let y = 0; y < L; y++) for (let x = 0; x < W; x++) { if (x > WL[y] && x < WR[y]) continue; const i = idx(x, y); if (Kr[i] === K.DESERT) { Kr[i] = K.CLIFF; Br[i] = -1; } }
  // damage: kinds as the town's (1 a shell hole, 2 one end fallen in, 3 gutted, 4 collapsed), a share of the houses by the village's size
  const damage = (it, d) => { const v = rnd(TD, 500, it.id); if (v >= d) return; const q = v / d, t = q < 0.25 ? 1 : q < 0.5 ? 2 : q < 0.75 ? 3 : 4; it.dmg = (t >= 2 && t < 4 && (it.w < 6 || it.h < 6)) ? 4 : t;
    if (it.dmg === 2) it.cut = { end: rnd(TD, 501, it.id) < 0.5 ? 0 : 1, at: Math.max(2, Math.round((it.ori === 'h' ? it.w : it.h) * (0.35 + rnd(TD, 502, it.id) * 0.3))) };
    if (it.dmg >= 2) for (let y = it.y0; y < it.y0 + it.h; y++) for (let x = it.x0; x < it.x0 + it.w; x++) { const lx = x - it.x0, ly = it.y0 + it.h - 1 - y, inner = lx > 0 && ly > 0 && lx < it.w - 1 && ly < it.h - 1; if (it.dmg === 4 || (it.dmg === 3 && inner) || (it.dmg === 2 && inCut(it, lx, ly))) Kr[idx(x, y)] = K.RUBBLE; }
    it.fire = rnd(TD, 503, it.id) < [0, 0.05, 0.25, 0.3, 0.08][it.dmg] * clamp(d * 3, 0.3, 1); if (it.fire) plan.fires.push({ x: it.x0 + it.w / 2, y: it.y0 + it.h / 2, w: it.w, h: it.h, x0: it.x0, y0: it.y0, item: it.id, seed: h32(seed, 97000 + it.id) % 100000 }); };
  let wearK = 0, mixK = 1; // the wear of the village being built (P.wear times its style's share); 0 keeps the clean look exactly
  const roadFree = (x0, y0, w, h, m) => { for (let y = y0 - 1; y <= y0 + h; y++) { const mx = MX(y); if (!(x0 + w - 1 < mx - 4.5 - m || x0 > mx + 4.5 + m)) return false; } return true; }; // clear of the track by m px, row by row
  const cube = (x0, y0, w, h, g) => { const q = rnd(TD, 510, plan.items.length) * 20; const it = addItem({ t: 'cube', x0, y0, w, h, ori: w >= h ? 'h' : 'v', style: 'flat', wash: q < 9 ? 0 : q < 16 ? 1 : q < 18 ? 2 : 3, seed: sd(), dmg: 0, run: -93000 - plan.items.length, group: g });
    if (wearK > 0) it.age = rnd(TD, 521, it.id) < mixK ? +clamp(wearK * (0.55 + 0.9 * rnd(TD, 520, it.id)), 0, 1).toFixed(2) : 0; // (every house has the new shading, only where the plan asks for wear: P.wear; mixK is the share of this village's houses that are old, the rest age 0)
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(x, y, K.BLDG, it.id); return it; };
  // a packed block: houses of mixed sizes sharing their walls (a guillotine split, every house at least 9 px across), now and then a courtyard
  const block = (x0, y0, w, h, tag) => { const out = [], split = (a, b, w2, h2, d) => { const vert = w2 > h2 ? rnd(tag, d, a) < 0.8 : rnd(tag, d, b) < 0.2;
      if ((w2 < 30 && h2 < 30) || d > 4 || (vert ? w2 : h2) < 22) { out.push([a, b, w2, h2]); return; } if (vert) { const c = Math.round(w2 * (0.35 + rnd(tag, a, b) * 0.3)); split(a, b, c, h2, d + 1); split(a + c, b, w2 - c, h2, d + 1); } else { const c = Math.round(h2 * (0.35 + rnd(tag, b, a) * 0.3)); split(a, b, w2, c, d + 1); split(a, b + c, w2, h2 - c, d + 1); } };
    split(x0, y0, w, h, 0); const made = []; out.forEach(([a, b, w2, h2], k) => { if (rnd(tag, 900, k) < 0.12 && w2 > 8 && h2 > 8) { for (let y = b; y < b + h2; y++) for (let x = a; x < a + w2; x++) set(x, y, K.COURT); if (rnd(tag, 901, k) < 0.5) plan.trees.push({ x: Math.round(a + w2 / 2), y: Math.round(b + h2 / 2), r: 2, v: 1, palm: true }); return; } made.push(cube(a, b, w2, h2)); }); return made; };
  // the lived-in village: lean-tos built onto the houses, kitchen gardens, weeds and dry grass along the walls and the track, a few scrub bushes
  // (all of it stays clear of the track by 2 px, never on a building, and only where the plan asks for wear)
  const lived = (houses, dens) => {
    if (!(wearK > 0)) return;
    const all = houses.slice(), tuft = (x, y, k, n) => { if (open(x, y) && roadFree(x, y, 1, 1, 1) && !plan.tufts.some(q => Math.abs(q.x - x) < 2 && Math.abs(q.y - y) < 2)) plan.tufts.push({ x, y, k, n }); };
    for (const hs of all) { if (hs.dmg >= 4) continue; const age = hs.age || 0, id = hs.id;
      if (hs.dmg < 2 && age > 0.3 && rnd(TD, 530, id) < 0.2 + age * 0.45) { const lw = 4 + ((rnd(TD, 531, id) * 3) | 0), lh = 5 + ((rnd(TD, 532, id) * 4) | 0), side = rnd(TD, 533, id) < 0.5 ? -1 : 1, lx0 = side < 0 ? hs.x0 - lw : hs.x0 + hs.w, ly0 = hs.y0 + ((rnd(TD, 534, id) * Math.max(1, hs.h - lh)) | 0);
        if (rectOpen(side < 0 ? lx0 - 1 : lx0, ly0 - 1, lw + 1, lh + 2) && roadFree(lx0, ly0, lw, lh, 2)) { const it = addItem({ t: 'cube', lean: true, x0: lx0, y0: ly0, w: lw, h: lh, ori: 'v', style: 'flat', wash: 1, age, seed: h32(seed, 94000 + id), dmg: 0, run: -93000 - plan.items.length }); for (let y = ly0; y < ly0 + lh; y++) for (let x = lx0; x < lx0 + lw; x++) set(x, y, K.BLDG, it.id); } }
      if (rnd(TD, 540, id) < dens.plot) for (const [px, py] of [[hs.x0, hs.y0 + hs.h + 2], [hs.x0, hs.y0 - 6], [hs.x0 - 8, hs.y0], [hs.x0 + hs.w + 2, hs.y0]]) { const pw = 6, ph = 4; if (rectOpen(px - 1, py - 1, pw + 2, ph + 2) && roadFree(px, py, pw, ph, 3)) { for (let y = py; y < py + ph; y++) for (let x = px; x < px + pw; x++) set(x, y, K.ORCHARD, -1); plan.plots.push({ x: px, y: py, w: pw, h: ph, ori: rnd(TD, 541, id) < 0.5 ? 'h' : 'v' }); break; } }
      const nt = Math.round((1 + 4 * age) * dens.tuft); for (let k = 0; k < nt; k++) { const side = (rnd(TD, 550 + k, id) * 4) | 0, t = rnd(TD, 560 + k, id), x = side === 0 ? hs.x0 - 1 - ((t * 2) | 0) : side === 1 ? hs.x0 + hs.w + ((t * 2) | 0) : hs.x0 + ((t * hs.w) | 0), y = side === 2 ? hs.y0 - 1 - ((t * 2) | 0) : side === 3 ? hs.y0 + hs.h + ((t * 2) | 0) : hs.y0 + ((t * hs.h) | 0); tuft(x, y, rnd(TD, 570 + k, id) < 0.55 ? 'weed' : 'dry', 2 + ((rnd(TD, 580 + k, id) * 3) | 0)); } }
    const ys = all.map(h2 => h2.y0), ya = Math.min(...ys) - 30, yb = Math.max(...ys) + 30; // along the track: weeds on its edges, a few scrub bushes beyond
    for (let y = Math.max(2, ya); y < Math.min(L - 2, yb); y += 6) for (const sd2 of [-1, 1]) { if (rnd(TD, 600, y * 3 + sd2) > 0.5 * dens.tuft) continue; const x = Math.round(MX(y) + sd2 * (5.5 + rnd(TD, 601, y) * 3)); tuft(x, y, rnd(TD, 602, y) < 0.4 ? 'weed' : 'dry', 2); }
    for (let k = 0; k < Math.round(dens.scrub); k++) { const y = Math.round(ya + rnd(TD, 610, k) * (yb - ya)), sd2 = rnd(TD, 611, k) < 0.5 ? -1 : 1, x = Math.round(MX(y) + sd2 * (14 + rnd(TD, 612, k) * 44)); if (rectOpen(x - 3, y - 3, 6, 6) && roadFree(x - 3, y - 3, 6, 6, 2)) plan.trees.push({ x, y, r: 2, v: 3, scrub: true }); }
  };
  // 2. the features
  const SZ = { small: { rx: 30, ry: 32, d: 0.07, blocks: 2 }, medium: { rx: 40, ry: 64, d: 0.2, blocks: 10 }, large: { rx: 36, ry: 34, d: 0.42, blocks: 14 }, old: { rx: 30, ry: 52, d: 0.5, blocks: 12 } };
  const STYLE_WEAR = { oasis: 0.7, roadside: 1, old: 1.3 }, STYLE_PLANTS = { oasis: { plot: 0.35, tuft: 0.7, scrub: 4 }, roadside: { plot: 0.5, tuft: 1, scrub: 6 }, old: { plot: 0.08, tuft: 1.5, scrub: 9 } };
  for (const [fi, F] of (P.features || []).entries()) { const yc = Math.round(L * F.at);
    if (F.kind === 'oasis') { const style = F.style || 'oasis', Z0 = style === 'old' ? SZ.old : SZ[F.size || 'medium'], Z = F.big ? { rx: Math.round(Z0.rx * 1.4), ry: Math.round(Z0.ry * 1.35), d: Z0.d, blocks: Math.round(Z0.blocks * 1.8) } : Z0, m = MX(yc), /* (F.big: a loop's larger oasis) */ gy = yc, ry = Z.ry, houses = [], g0 = plan.items.length;
      const groveAt = s => { const rx = Math.min(Z.rx, (s > 0 ? W - m : m) / 2 - 10), gx = Math.round(m + s * (rx + 14)); let clear = 1e9; if (RX !== null) for (let k = -4; k <= 4; k++) clear = Math.min(clear, Math.abs(gx - RXat(gy + k * ry / 4)) - rx); return { s, rx, gx, clear }; };
      const g1 = groveAt(F.side || (W - m > m ? 1 : -1)), g2 = groveAt(-g1.s), gv = g1.clear >= 12 || g1.clear >= g2.clear ? g1 : g2; // the grove beside the track, and never across the railway (its pool and palms would be cut in two)
      const sGr = gv.s, rx = gv.rx, gx = gv.gx;
      for (let y = gy - ry - 3; y <= gy + ry + 3; y++) for (let x = gx - rx - 3; x <= gx + rx + 3; x++) { if (!inB(x, y) || Kr[idx(x, y)] !== K.DESERT || Br[idx(x, y)] !== -1) continue; const e = Math.hypot((x + 0.5 - gx) / rx, (y + 0.5 - gy) / ry) + (vn(x * 0.15, y * 0.15 + fi) - 0.5) * 0.3; if (e < 1) set(x, y, K.OASIS); }
      const prx = Math.max(8, Math.round(rx * 0.36)), pry = Math.max(7, Math.round(Math.min(ry * 0.26, prx * 1.3)));
      for (let y = gy - pry - 1; y <= gy + pry + 1; y++) for (let x = gx - prx - 1; x <= gx + prx + 1; x++) { const e = Math.hypot((x + 0.5 - gx) / prx, (y + 0.5 - gy) / pry) + (vn(x * 0.2, y * 0.2 + 7) - 0.5) * 0.2; if (e < 1 && inB(x, y) && Br[idx(x, y)] === -1 && (Kr[idx(x, y)] === K.OASIS || Kr[idx(x, y)] === K.DESERT)) set(x, y, K.WATER, -16); }
      wearK = clamp((P.wear || 0) * STYLE_WEAR[style], 0, 1); mixK = F.mix !== undefined ? F.mix : P.mixVillage !== undefined ? P.mixVillage : 1;
      const nP = Math.round(rx * ry * 0.034 * (style === 'old' ? 0.45 : 1)); for (let k = 0; k < nP; k++) { const a = k * 2.399 + rnd(TD, 20, fi) * 6, rr = Math.sqrt(0.12 + 0.88 * rnd(TD, 21, k + fi * 300)), px = Math.round(gx + Math.cos(a) * rx * rr * 0.92), py = Math.round(gy + Math.sin(a) * ry * rr * 0.92);
        if (!inB(px, py) || Kr[idx(px, py)] !== K.OASIS || (RX !== null && Math.abs(px - RXat(py)) < 12) || [[-2, 0], [2, 0], [0, -2], [0, 2]].some(([dx, dy]) => inB(px + dx, py + dy) && Kr[idx(px + dx, py + dy)] === K.WATER)) continue; plan.trees.push({ x: px, y: py, r: 2 + (rnd(TD, 22, k) < 0.35 ? 1 : 0), v: 1, palm: true, stump: style === 'old' && rnd(TD, 23, k) < 0.3 }); }
      // the houses: packed blocks on the other side of the track (all round the grove when the village is large), the square with the hall
      const hs = -sGr, span = F.size === 'large' ? 150 : F.size === 'small' ? 70 : 120, sq = { w: 30, h: 24 };
      const xsAt = y => Math.round(MX(y) + hs * 8), blocks = [];
      for (let yy = gy - span; yy < gy + span; ) { const bh = 26 + Math.round(rnd(TD, 30, yy) * 20); let xa = xsAt(yy), n = 0;
        while (n < (F.size === 'small' ? 1 : 3)) { const bw = 26 + Math.round(rnd(TD, 31, yy + n) * 20), x0 = hs > 0 ? xa : xa - bw; if (x0 < 4 || x0 + bw > W - 4) break; blocks.push([x0, yy, bw, bh]); xa += hs * (bw + 8); n++; }
        yy += bh + 8; }
      if (F.size === 'large') for (let yy = gy - span; yy < gy + span; yy += 40) { const x0 = sGr > 0 ? Math.min(W - 40, gx + rx + 8) : Math.max(4, gx - rx - 44); blocks.push([x0, yy, 36, 32]); } // beyond the grove too
      blocks.sort((a, b) => Math.abs(a[1] + a[3] / 2 - gy) - Math.abs(b[1] + b[3] / 2 - gy));
      let hall = null;
      { const bx = hs > 0 ? xsAt(gy) : xsAt(gy) - 34, by = gy - 14; if (rectOpen(bx, by - 2, 34, 30)) { for (let y = by; y < by + 26; y++) for (let x = bx; x < bx + 34; x++) set(x, y, K.PLAZA); // the square: the domed hall at its back, the well in front
          const g = 9300 + fi, hx = hs > 0 ? bx + 12 : bx, it = addItem({ t: 'civic', label: 'Domed hall', x0: hx, y0: by + 4, w: 22, h: 18, ori: 'h', style: 'flat', wash: 0, seed: sd(), dmg: 0, group: g }); if (wearK > 0) it.age = 0; for (let y = it.y0; y < it.y0 + it.h; y++) for (let x = it.x0; x < it.x0 + it.w; x++) set(x, y, K.BLDG, it.id);
          const r = 7, dcx = hx + 11, dcy = by + 13, dm = addItem({ t: 'civic', label: 'Domed hall', part: 'dome', round: true, x0: Math.floor(dcx - r), y0: Math.floor(dcy - r), w: 2 * r + 2, h: 2 * r + 2, acx: dcx, acy: dcy, r, roof: 5, seed: sd(), dmg: 0, group: g });
          for (let y = dm.y0; y < dm.y0 + dm.h; y++) for (let x = dm.x0; x < dm.x0 + dm.w; x++) if (inB(x, y) && Math.hypot(x + 0.5 - dcx, y + 0.5 - dcy) < r) set(x, y, K.BLDG, dm.id);
          plan.wells.push({ x: hs > 0 ? bx + 5 : bx + 29, y: by + 13 }); hall = { x0: bx, y0: by, w: 34, h: 26 }; plan.squares.push({ x0: bx, y0: by, w: 34, h: 26, cx: bx + 17, cy: by + 13, side: hs, village: true }); } }
      let nb = 0; for (const [x0, y0, w0, h0] of blocks) { if (nb >= Z.blocks) break; let w = w0, h = h0; while ((w > 18 || h > 18) && !rectOpen(x0 - 1, y0 - 1, w + 2, h + 2)) { if (w > 18) w -= 4; if (h > 18) h -= 4; } if (!rectOpen(x0 - 1, y0 - 1, w + 2, h + 2)) continue; /* a block that meets the square shrinks to fit */ houses.push(...block(x0, y0, w, h, 400 + fi * 50 + nb)); nb++; }
      for (const it of houses) damage(it, F.damage !== undefined ? F.damage : Z.d);
      lived(houses, STYLE_PLANTS[style]);
      const nc = F.size === 'small' ? 2 : F.size === 'medium' ? 4 : 7; for (let k = 0; k < nc * 3 && plan.craters.length < 400; k++) { const x = Math.round(16 + rnd(TD, 40, k + fi * 99) * (W - 32)), y = Math.round(gy - span - 30 + rnd(TD, 41, k + fi * 99) * (2 * span + 60)), r = 2 + rnd(TD, 42, k) * 3;
        let ok = true; for (let yy = y - 5; ok && yy <= y + 5; yy++) for (let xx = x - 5; xx <= x + 5; xx++) if (!inB(xx, yy) || Kr[idx(xx, yy)] !== K.DESERT || Br[idx(xx, yy)] !== -1) { ok = false; break; } if (ok && k % 3 === 0) plan.craters.push({ x, y, r }); }
      for (let y = Math.round(gy - span), k = 0; y < gy + span && !sideTrack(y, hs > 0 ? W - 6 : 5); y += 2, k++); // a track into the village, along the first gap between its blocks
      if (F.caravan) { // a caravan halted at the grove's edge, on whichever end has the room: where the game's camels start (plan.caravans, each { x, y }; the game draws and moves them)
        for (const sy of [gy + ry + 9, gy - ry - 9, gy + ry + 22, gy - ry - 22]) { const got = [];
          for (let k = 0; k < 6; k++) { const cx = gx - 46 + k * 21 + Math.round((rnd(TD, 60, k + fi) - 0.5) * 3), cy = sy + Math.round((rnd(TD, 61, k + fi) - 0.5) * 3);
            let ok = true; for (let yy = cy - 5; ok && yy <= cy + 5; yy++) for (let xx = cx - 9; xx <= cx + 9; xx++) if (!inB(xx, yy) || (Kr[idx(xx, yy)] !== K.DESERT && Kr[idx(xx, yy)] !== K.OASIS) || Br[idx(xx, yy)] !== -1 || (RX !== null && Math.abs(xx - RXat(yy)) < 14)) { ok = false; break; }
            if (ok) got.push({ x: cx, y: cy, s: k + fi * 7 }); }
          if (got.length >= 3) { plan.caravans.push(...got); break; } } }
      plan.oasis.push({ x: gx, y: gy, rx, ry, size: F.size || 'medium', houses: houses.length, ruins: houses.filter(h2 => h2.dmg >= 2).length, hall: !!hall, held: !!F.held, style, y0: gy - span, y1: gy + span });
      if (F.held) fortify(gy - span - 12, houses, { gx, gy, rx, ry });
    } else if (F.kind === 'roadside') { // a roadside hamlet: houses of mixed sizes strung along the track on both sides, a small square with a well and a shrine, gardens behind
      wearK = clamp((P.wear || 0) * STYLE_WEAR.roadside, 0, 1); mixK = F.mix !== undefined ? F.mix : P.mixVillage !== undefined ? P.mixVillage : 1;
      const span = F.span || 130, houses = [], g0 = plan.items.length, g = 9400 + fi; let gy = yc;
      if (RX !== null) { let best = -1; for (let dy = -(F.shift !== undefined ? F.shift : 170); dy <= (F.shift !== undefined ? F.shift : 170); dy += 10) { const c = yc + dy; if (c - span < 20 || c + span > L - 20) continue; let m = 1e9; for (let y = c - span; y <= c + span; y += 8) m = Math.min(m, Math.abs(MX(y) - RXat(y))); if (m > best + 0.5 || (Math.abs(m - best) <= 0.5 && Math.abs(dy) < Math.abs(gy - yc))) { best = m; gy = c; } } } // (the hamlet lies where the track runs well clear of the railway)
      const sq = F.side || (rnd(TD, 50 + fi) < 0.5 ? 1 : -1), pw = 28, ph2 = 22, py0 = gy - 11; let px0 = Math.round(sq > 0 ? MX(gy) + 4.5 + 4 : MX(gy) - 4.5 - 4 - pw), square = null;
      for (let t = 0; t < 8 && !square; t++) { const yy = py0 + (t % 2 ? 1 : -1) * Math.ceil(t / 2) * 6; if (rectOpen(px0 - 1, yy - 1, pw + 2, ph2 + 2) && roadFree(px0, yy, pw, ph2, 3)) square = { x0: px0, y0: yy, w: pw, h: ph2 }; }
      if (square) { for (let y = square.y0; y < square.y0 + ph2; y++) for (let x = square.x0; x < square.x0 + pw; x++) set(x, y, K.PLAZA);
        const hx = sq > 0 ? square.x0 + 14 : square.x0, hy = square.y0 + 5, hall = addItem({ t: 'civic', label: 'Shrine', x0: hx, y0: hy, w: 13, h: 11, ori: 'h', style: 'flat', wash: 0, seed: sd(), dmg: 0, group: g }); if (wearK > 0) hall.age = 0;
        for (let y = hall.y0; y < hall.y0 + hall.h; y++) for (let x = hall.x0; x < hall.x0 + hall.w; x++) set(x, y, K.BLDG, hall.id);
        const r = 4, dcx = hx + 6.5, dcy = hy + 5.5, dm = addItem({ t: 'civic', label: 'Shrine', part: 'dome', round: true, x0: Math.floor(dcx - r), y0: Math.floor(dcy - r), w: 2 * r + 2, h: 2 * r + 2, acx: dcx, acy: dcy, r, roof: 5, seed: sd(), dmg: 0, group: g });
        for (let y = dm.y0; y < dm.y0 + dm.h; y++) for (let x = dm.x0; x < dm.x0 + dm.w; x++) if (inB(x, y) && Math.hypot(x + 0.5 - dcx, y + 0.5 - dcy) < r) set(x, y, K.BLDG, dm.id);
        plan.wells.push({ x: sq > 0 ? square.x0 + 5 : square.x0 + pw - 6, y: square.y0 + 15 }); plan.squares.push({ x0: square.x0, y0: square.y0, w: pw, h: ph2, cx: square.x0 + pw / 2, cy: square.y0 + ph2 / 2, side: sq, village: true }); }
      for (const side of [-1, 1]) for (let y = gy - span + ((rnd(TD, 51 + fi, side) * 6) | 0); y < gy + span;) {
        const near = 1 - Math.abs(y - gy) / span, bh = 8 + Math.round(rnd(TD, 52 + fi, y) * 6 + near * 3), bw = 9 + Math.round(rnd(TD, 53 + fi, y) * 6 + near * 4), gap = 3 + Math.round(rnd(TD, 54 + fi, y + side) * 4), my = MX(y + bh / 2);
        const x0 = Math.round(side > 0 ? my + 4.5 + gap : my - 4.5 - gap - bw);
        if (rnd(TD, 55 + fi, y * 3 + side) < 0.1 || !rectOpen(x0 - 1, y - 1, bw + 2, bh + 2) || !roadFree(x0, y, bw, bh, 2)) { y += 5; continue; }
        houses.push(cube(x0, y, bw, bh, g)); y += bh + 2 + Math.round(rnd(TD, 56 + fi, y) * 9); }
      for (const it of houses) damage(it, F.damage !== undefined ? F.damage : 0.12);
      for (let k = 0; k < 9; k++) { const y = Math.round(gy - span + rnd(TD, 57 + fi, k) * 2 * span), side = rnd(TD, 58 + fi, k) < 0.5 ? -1 : 1, x = Math.round(MX(y) + side * (22 + rnd(TD, 59 + fi, k) * 30)); if (rectOpen(x - 3, y - 3, 6, 6) && roadFree(x - 3, y - 3, 6, 6, 3)) plan.trees.push({ x, y, r: 2 + (rnd(TD, 49 + fi, k) < 0.3 ? 1 : 0), v: 1, palm: true }); }
      lived(houses, STYLE_PLANTS.roadside);
      plan.oasis.push({ x: Math.round(MX(gy)), y: gy, rx: 0, ry: span, size: 'roadside', houses: houses.length, ruins: houses.filter(h2 => h2.dmg >= 2).length, hall: !!square, held: false, y0: gy - span, y1: gy + span, style: 'roadside' }); // (rx: no grove, only the strip along the track)
    } else if (F.kind === 'post') strongpoint(yc, fi);
    else if (F.kind === 'bastion') bastion(yc);
    else if (F.kind === 'valley') oilValley(F, fi); else if (F.kind === 'oilfield') oilValley(Object.assign({ at0: undefined }, F), fi); else if (F.kind === 'pass') fortPass(F, fi); else if (F.kind === 'junction') junction(F, fi); else if (F.kind === 'airbase') airbase(F, fi); else if (F.kind === 'works') brickworks(F); }
  if (RX !== null) layRail(RXat, 0, L - 1);
  // a side track (owner: tanks also take side roads): a dirt track 7 px wide from the main track's centre across to x1 at row y, a tank route
  // that the game's tanks may turn into; it ends where the ground is no longer open (at houses, a wall, the railway's corridor)
  // a brickworks (the quiet desert before the pass): two kiln halls, two tall chimneys, a clay pit and a coal heap, painted, on clear ground by the road
  function brickworks(F) { const yc = Math.round(L * F.at), w = 46, h = 44, st = findSite(yc - 120, yc + 120, w, h, 130); if (!st) return; reserve(st.x - 2, st.x + w + 1, st.y - 2, st.y + h + 1); plan.industry.push({ kind: 'brickworks', x: st.x + w / 2, y: st.y + h / 2, w, h }); smoke(st.x + w / 2 + 13, st.y + h / 2 - 4, 1); smoke(st.x + w / 2 + 13, st.y + h / 2 - 14, 2); }
  function sideTrack(y, x1) { const m = Math.round(MX(y)), d = x1 > m ? 1 : -1, st = { cls: 'collector', axis: 'h', tank: true, dirt: true, side: true, pts: [], yc: y, w: 7 }; st.id = plan.streets.length;
    for (let x = m; x !== x1; x += d) { let ok = true; for (let yy = y - 3; yy <= y + 3; yy++) { const i = inB(x, yy) ? idx(x, yy) : -1; if (i < 0 || (Kr[i] !== K.ROAD && !(open(x, yy) || Kr[i] === K.OASIS || Kr[i] === K.WORKS || Kr[i] === K.COURT || Kr[i] === K.SPOIL || Kr[i] === K.WADI))) ok = false; } /* (across a wadi: a ford) */ if (!ok) break; st.pts.push([x, y, 7]); }
    if (Math.abs(st.pts.length) < 24) return null; plan.streets.push(st); st.x0 = Math.min(st.pts[0][0], st.pts[st.pts.length - 1][0]); st.x1 = Math.max(st.pts[0][0], st.pts[st.pts.length - 1][0]);
    for (const [x] of st.pts) for (let yy = y - 3; yy <= y + 3; yy++) if (Kr[idx(x, yy)] !== K.ROAD) set(x, yy, K.ROAD, -2 - st.id); return st; }
  // the fortification kit
  function zigTrench(pts, side, gapX) { // a fire trench along a polyline: fire bays and traverses (a square zigzag), 3 px wide, its spoil on the enemy side (side: +1 the left of the direction of travel)
    const cells = []; for (let q = 0; q + 1 < pts.length; q++) { const [ax, ay] = pts[q], [bx, by] = pts[q + 1], Lg = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / Lg, uy = (by - ay) / Lg, nx = -uy * side, ny = ux * side;
      for (let t = 0; t <= Lg; t += 0.5) { const bay = Math.floor((q * 1000 + t) / 9) % 2 ? 3 : 0, px = ax + ux * t - nx * bay, py = ay + uy * t - ny * bay; if (gapX && Math.abs(px - MX(py)) < gapX) continue; cells.push([px, py, nx, ny]); } }
    const tr = new Set(); for (const [px, py] of cells) for (let yy = -1; yy <= 1; yy++) for (let xx = -1; xx <= 1; xx++) { const x = Math.round(px + xx), y = Math.round(py + yy); if (open(x, y) || (inB(x, y) && Kr[idx(x, y)] === K.SPOIL)) tr.add(idx(x, y)); }
    for (const i of tr) { Kr[i] = K.TRENCH; Br[i] = -1; }
    for (const [px, py, nx, ny] of cells) for (let k = 2; k <= 6; k++) { const x = Math.round(px + nx * k), y = Math.round(py + ny * k); if (!open(x, y)) continue; const t = (k - 2) / 4, lit = clamp(0.8 - t * 0.7 + (-nx + ny) * 0.15, 0, 1); set(x, y, K.SPOIL, -40 - Math.round(lit * 20)); } }
  function pitAt(xs, y, r, kind) { for (const x of xs) { let ok = true; for (let yy = y - r - 3; ok && yy <= y + r + 3; yy++) for (let xx = x - r - 3; xx <= x + r + 3; xx++) if (!open(xx, yy)) { ok = false; break; } if (ok) return pit(x, y, r, kind); } return null; } // a pit on the first open spot
  function pit(x, y, r, kind) { for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) { if (!inB(x + xx, y + yy) || Math.hypot(xx + 0.5, yy + 0.5) > r - 1) continue; const i = idx(x + xx, y + yy), k = Kr[i]; if (k === K.ROAD || k === K.BRIDGE || k === K.RAIL || k === K.RBRIDGE || (k === K.DESERT && Br[i] === -50)) return null; } /* (no gun on a track or the railway) */
    for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) { const k = inB(x + xx, y + yy) ? Kr[idx(x + xx, y + yy)] : -1; if (Math.hypot(xx + 0.5, yy + 0.5) < r - 1 && (k === K.DESERT || k === K.OASIS || k === K.SPOIL || k === K.COURT || k === K.WORKS)) set(x + xx, y + yy, K.TRENCH); } /* never into a building, a road or the railway */ plan.pits.push({ x, y, r }); return slot(kind, 'pit', x, y, r - 1); }
  function coil(pts, gapX) { let cur = []; const flush = () => { if (cur.length > 1) plan.coils.push(cur); cur = []; }; for (let q = 0; q + 1 < pts.length; q++) { const [ax, ay] = pts[q], [bx, by] = pts[q + 1], n = Math.ceil(Math.hypot(bx - ax, by - ay) / 4);
      for (let k = 0; k <= n; k++) { const px = ax + (bx - ax) * k / n, py = ay + (by - ay) * k / n; if (!inB(Math.round(px), Math.round(py)) || (gapX && Math.abs(px - MX(py)) < gapX) || (RX !== null && Math.abs(px - RXat(py)) < 9)) { flush(); continue; } cur.push([px, py]); } } flush(); }
  function minesAlong(pts, depth, side, gapX) { let k = 0; for (let q = 0; q + 1 < pts.length; q++) { const [ax, ay] = pts[q], [bx, by] = pts[q + 1], Lg = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / Lg, uy = (by - ay) / Lg, nx = -uy * side, ny = ux * side;
      for (let t = 0; t < Lg; t += 3, k++) { const px = ax + ux * t, py = ay + uy * t; if ((gapX && Math.abs(px - MX(py)) < gapX) || (RX !== null && Math.abs(px - RXat(py)) < 9)) continue; if (k % 5 === 0) plan.signs.push({ x: Math.round(px), y: Math.round(py), k: (k / 5) % 2 === 0 });
        for (let r = 1; r <= depth; r++) { if (rnd(TD, 60, k * 7 + r) < 0.45) continue; const x = Math.round(px + nx * (r * 3 + (k % 2) * 1.5)), y = Math.round(py + ny * (r * 3 + (k % 2) * 1.5)); if (open(x, y) && open(x + 1, y)) plan.mines.push({ x, y }); } } } }
  function ditch(y0, gapX) { const w = 8; for (let x = 0; x < W; x++) { const yc = y0 + 3 * Math.sin(x * 0.02 + seed) + (vn(x * 0.3, 5) - 0.5) * 1.6; if (Math.abs(x + 0.5 - MX(yc)) < gapX) continue;
      for (let q = -w / 2; q <= w / 2; q += 0.5) { const y = Math.round(yc - q); if (!open(x, y)) continue; const t = clamp((q + w / 2 + (vn(x * 0.5, y * 0.5) - 0.5) * 1.5) / w, 0, 1); set(x, y, K.DITCH, -70 - Math.round(t * 16)); } // the near (south) side in shadow, the far side lit
      for (let k = 1; k <= 4; k++) { const y = Math.round(yc + w / 2 + k); if (open(x, y)) set(x, y, K.SPOIL, -40 - [8, 13, 18, 12][k - 1]); } } } // its spoil on the defenders' side
  function roadblock(y) { const m = MX(y); for (const d of [-1, 1]) { const x0 = Math.round(m + d * 9 - (d < 0 ? 4 : 0)); if (RX !== null && x0 + 4 > RXat(y) - 10 && x0 < RXat(y) + 10) continue; /* (where the track runs beside the railway: no block in the trains' corridor) */ const it = addItem({ t: 'works', label: 'Roadblock', part: 'block', x0, y0: y - 3, w: 4, h: 6, ori: 'v', style: 'flat', roof: 3, seed: sd(), dmg: 0 }); for (let yy = it.y0; yy < it.y0 + 6; yy++) for (let x = x0; x < x0 + 4; x++) set(x, yy, K.BLDG, it.id);
      plan.obstacles.push({ kind: 'hedgehog', x: Math.round(m + d * 20), y: y + (d > 0 ? 1 : -1) }); } plan.barriers.push({ x0: Math.round(m - 6), x1: Math.round(m + 6), y }); }
  function dugTank(x, y, dir) { for (let yy = -9; yy <= 9; yy++) for (let xx = -7; xx <= 7; xx++) if (open(x + xx, y + yy)) set(x + xx, y + yy, K.OASIS); // a scrape, its spoil heaped in front and at the sides, a tank slot in it
    for (let xx = -10; xx <= 10; xx++) for (let k = 1; k <= 3; k++) { const yy = y - dir * (9 + k); if (open(x + xx, yy)) set(x + xx, yy, K.SPOIL, -40 - [16, 12, 7][k - 1]); }
    for (const sx of [-1, 1]) for (let yy = -8; yy <= 9; yy++) for (let k = 1; k <= 2; k++) { const xx = x + sx * (7 + k); if (open(xx, y + yy)) set(xx, y + yy, K.SPOIL, -40 - (sx < 0 ? 15 : 8)); }
    return slot('tank', 'pit', x, y, 6); }
  function bunkerPad(x, y) { if (onLine(x, y, 6)) return null; for (let yy = y - 6; yy < y + 6; yy++) for (let xx = x - 6; xx < x + 6; xx++) if (open(xx, yy)) set(xx, yy, K.APRON); return slot('bunker', 'pad', x, y, 6); }
  function netOver(x, y, rx, ry, under) { plan.nets.push({ x, y, rx, ry, s: plan.nets.length * 3.1, under }); }
  // a held village (mockup D2): its approach from the south closed by, going north: the ditch and the roadblock, the minefield, two belts of wire, the fire trench with its pits, a bunker at the track, a tank dug in on the flank
  function fortify(yT, houses, gr) { const across = (y, a = 2.5) => { const pts = []; for (let x = 0; x <= W; x += 16) pts.push([x, y + a * Math.sin(x * 0.025 + seed)]); return pts; };
    zigTrench(across(yT), -1, 10); for (let x = 22; x < W - 10; x += 46) { const y = yT + 9, m = MX(y); if (Math.abs(x - m) < 18) continue; pit(x, y, 4, (x / 46 | 0) % 2 ? 'arty' : 'flak'); }
    for (const dx of [16, -16, 26, -26, 36, -36]) if (bunkerPad(Math.round(MX(yT + 6) + dx), yT + 6)) break; /* (at the track, on whichever side the railway leaves room) */ const tx = MX(yT) > W / 2 ? 24 : W - 24; dugTank(tx, yT - 18, 1);
    coil(across(yT - 18, 3), 8); coil(across(yT - 25, 3), 8); minesAlong(across(yT - 32, 2), 3, -1, 9); const yD = yT - 54; ditch(yD, 8); roadblock(yD + 8);
    const fl = gr && pit(Math.round(gr.gx + (gr.gx > W / 2 ? -1 : 1) * (gr.rx - 4)), gr.gy - gr.ry + 10, 6, 'flak'); if (fl) netOver(fl.x, fl.y, 13, 10, false);
    const flat = houses.filter(h2 => !h2.dmg && h2.w >= 12 && h2.h >= 12).slice(0, 2); for (const h2 of flat) { slot('flak', 'roof', h2.x0 + h2.w / 2, h2.y0 + h2.h / 2, 3, h2.id); h2.wash = h2.wash; } }
  // a strongpoint in the open (mockup D3): a ring of six pits joined by fire trenches round a command bunker, two flak guns under nets, a tank dug in, ammunition under a net; wire and mines all round with one gap towards the track
  function strongpoint(yc, fi) { const m = MX(yc), s2 = W - m > m ? 1 : -1, rx = Math.max(30, Math.min(52, ((s2 > 0 ? W - m : m) - 64) / 2)), ry = 60, cx = Math.round(m + s2 * (rx + 34)), cy = yc, ring = [];
    for (let k = 0; k <= 12; k++) { const a = k / 12 * 6.283, j = k % 12 === 0 ? 0 : (rnd(TD, 70, k + fi * 20) - 0.5) * 12; ring.push([cx + Math.cos(a) * (rx + j), cy + Math.sin(a) * (ry + j * 0.8)]); } ring[12] = ring[0];
    for (let k = 0; k < 6; k++) zigTrench([ring[k * 2], ring[k * 2 + 1], ring[(k * 2 + 2) % 12]], -1, 0);
    for (let k = 0; k < 6; k++) { const [px, py] = ring[k * 2]; pit(Math.round(px), Math.round(py), 5, k % 3 === 0 ? 'arty' : 'flak'); }
    const cs = addItem({ t: 'works', label: 'Command bunker', part: 'casemate', x0: cx - 8, y0: cy - 5, w: 16, h: 11, ori: 'h', style: 'flat', roof: 3, seed: sd(), dmg: 0, sea: 1 }); for (let y = cs.y0; y < cs.y0 + cs.h; y++) for (let x = cs.x0; x < cs.x0 + cs.w; x++) set(x, y, K.BLDG, cs.id);
    for (const [dx, dy] of [[-18, -22], [20, 18]]) { const f = pit(cx + Math.round(dx * rx / 52), cy + dy, 6, 'flak'); if (f) netOver(f.x, f.y, 13, 10, false); }
    dugTank(cx + Math.round(18 * rx / 52), cy - 34, -1); netOver(cx - Math.round(18 * rx / 52), cy + 32, 12, 8, true);
    const outer = []; for (let k = 0; k <= 32; k++) { const a = k / 32 * 6.283; outer.push([cx + Math.cos(a) * (rx + 26), cy + Math.sin(a) * (ry + 30)]); }
    const segs = []; let cur = []; for (const p2 of outer) { if (s2 * (p2[0] - cx) < -(rx + 10) && Math.abs(p2[1] - cy) < 22) { if (cur.length > 1) segs.push(cur); cur = []; } else cur.push(p2); } if (cur.length > 1) segs.push(cur); // the gap towards the track
    for (const sg of segs) { coil(sg, 0); minesAlong(sg, 2, 1, 0); }
    plan.posts.push({ x: cx, y: cy, rx, ry }); }
  // a bastion (a loop's, on the approach to the village, the airbase and the pass): a chain of flak and artillery pits either side of the track and three tanks dug in, on
  // open ground only, so nothing lands on the track or in the railway's corridor (the pits and the dug tanks keep to their own margins)
  function bastion(yc) { const m = Math.round(MX(yc));
    for (let k = 0; k < 6; k++) { const y = yc - 70 + k * 28, mm = Math.round(MX(y)), sd = k % 2 ? 1 : -1, f = pitAt([mm + sd * 30, mm + sd * 42, mm - sd * 30, mm - sd * 42, mm + sd * 54], y, 5, k % 3 === 1 ? 'arty' : 'flak'); if (f) netOver(f.x, f.y, 12, 9, false); }
    for (const [dy, sd] of [[-40, 1], [40, -1], [0, 1]]) for (const dx of [30, 44, 58]) { const x = m + sd * dx; if (x > 12 && x < W - 12 && freeBox(x - 8, x + 8, yc + dy - 11, yc + dy + 11)) { dugTank(x, yc + dy, -1); break; } } }
  // the valley (owner mockup V): the wadi down its floor between the railway and the track, an oil field (derricks, pumpjacks, tanks on a pad, a
  // pipeline along the track, a flak pit), one well burning with an oil spill
  function oilValley(F, fi) { const [a, b] = F.half !== undefined ? [Math.max(0, Math.round(L * F.at) - F.half), Math.min(L - 1, Math.round(L * F.at) + F.half)] : span(F), lo = RX !== null ? RX + 12 : WL[(a + b) >> 1] + 12; plan.wadis = plan.wadis || []; plan.derricks = plan.derricks || []; plan.pumps = plan.pumps || []; plan.pipes = plan.pipes || []; plan.spills = plan.spills || [];
    const wc = new Float32Array(L).fill(NaN), rf = new Float32Array(L), ph2 = rnd(TD, 100, fi) * 6.283; for (let y = Math.max(0, a - 30); y < Math.min(L, b + 30); y++) { // the riverbed runs between the railway and the track; where the two come close (the valley's mouth) it narrows and fades out instead of jumping
      const lo2 = RX !== null ? RXat(y) + 12 : lo, hi = MX(y) - 14, room = hi - lo2; rf[y] = smooth(8, 26, room); wc[y] = room >= 24 ? clamp(lerp(lo2 + 8, hi - 8, 0.5) + Math.sin(y * 0.03 + ph2) * 9, lo2 + 8, hi - 8) : (lo2 + hi) / 2; }
    const wd = { xc: wc, w: 12, y0: Math.max(0, a - 30), y1: Math.min(L - 1, b + 29) }; if (F.dry) rf.fill(0); else plan.wadis.push(wd); // (F.dry: an oil field on the open desert, no riverbed)
    for (let y = wd.y0; y <= wd.y1; y++) { const fw = smooth(wd.y0, wd.y0 + 70, y) * (1 - smooth(wd.y1 - 70, wd.y1, y)) * rf[y]; /* the riverbed narrows to nothing at both ends, so it fades into the sand instead of stopping in a straight cut */ if (fw < 0.04) continue; for (let x = Math.floor(wc[y] - 9); x <= wc[y] + 9; x++) { if (!inB(x, y)) continue; const e = Math.abs(x + 0.5 - wc[y]) - wd.w / 2 * fw + (vn(x * 0.2, y * 0.2 + fi) - 0.5) * 3 * (0.4 + 0.6 * fw); if (e < 2 && Kr[idx(x, y)] === K.DESERT && Br[idx(x, y)] === -1) set(x, y, K.WADI, e > 0 ? -91 : e > -1.5 ? -92 : -93); } }
    const pipe = []; for (let y = a; y <= b; y += 8) pipe.push([Math.round(MX(y) + 9), y]); plan.pipes.push(pipe); for (const [x, y] of pipe) if (open(x, y)) Br[idx(x, y)] = -51;
    const spots = []; for (let k = 0; k < 40 && spots.length < 9; k++) { const y = Math.round(lerp(a + 20, b - 20, rnd(TD, 101, k + fi * 50))), sideR = rnd(TD, 102, k) < 0.45, x = Math.round(sideR ? lerp(MX(y) + 16, WR[y] - 10, rnd(TD, 103, k)) : lerp(lo + 2, MX(y) - 12, rnd(TD, 103, k)));
      let ok = true; for (let yy = y - 7; ok && yy <= y + 7; yy++) for (let xx = x - 7; xx <= x + 7; xx++) if (!open(xx, yy)) { ok = false; break; } if (!ok || spots.some(q => Math.hypot(q[0] - x, q[1] - y) < 24)) continue; spots.push([x, y]); }
    // a derrick stands on the side of the field away from the main track (d), the track out to it coming in from the other side: a flare stack burns
    // off gas on the far side where the ground is clear (the third derrick), the mud pit on the other side of it, or on the track side
    const clear = freeBox;
    spots.forEach(([x, y], k) => { if (k % 3 === 0) { const d = x > MX(y) ? 1 : -1, flare = k === 6 ? [d, -d].find(q => clear(x + q * 7, x + q * 18, y - 6, y + 12)) || 0 : 0, pit = (flare ? [-flare] : [-d, d]).find(q => clear(x + q * 7, x + q * 17, y - 7, y + 3)) || 0;
        plan.derricks.push({ x, y, burn: k === 3, d, flare, pit }); if (flare) flareFx(x + flare * 13, y + 5, 2); const set2 = (xa, xb, ya, yb) => { for (let yy = ya; yy <= yb; yy++) for (let xx = Math.min(xa, xb); xx <= Math.max(xa, xb); xx++) if (open(xx, yy)) Br[idx(xx, yy)] = -51; };
        set2(x - 7, x + 7, y - 6, y + 13); if (flare) set2(x + flare * 7, x + flare * 18, y - 6, y + 12); if (pit) set2(x + pit * 7, x + pit * 17, y - 7, y + 3); if (k === 3) { plan.spills.push({ x: x + 5, y: y + 6, r: 6 }); /* (the track out to the derrick comes in from below: the oil runs the other way) */ plan.fires.push({ x, y, w: 8, h: 8, x0: x - 4, y0: y - 4, item: -1, seed: h32(seed, 98000 + k) % 100000 }); } }
      else { plan.pumps.push({ x, y, d: x > MX(y) ? -1 : 1 }); for (let yy = y - 3; yy <= y + 3; yy++) for (let xx = x - 4; xx <= x + 5; xx++) Br[idx(xx, yy)] = -51; } });
    for (const dk of plan.derricks.filter(d => d.y >= a && d.y <= b)) sideTrack(dk.y - 12, dk.x); // a track out to each derrick
    { let done2 = false; for (let tries = 0, ty0 = Math.round(lerp(a, b, 0.55)); !done2 && tries < 14; tries++) { const ty = ty0 + (tries % 2 ? 1 : -1) * Math.ceil(tries / 2) * 20; // the tank farm: three tanks in a column on a fenced pad, wherever the floor has room beside the wadi
      for (let x0 = (RX !== null ? RX + 10 : 20); !done2 && x0 + 20 < WR[ty] - 2; x0 += 3) { if (!rectOpen(x0 - 1, ty - 27, 22, 56)) continue; done2 = true;
        for (let y = ty - 26; y < ty + 28; y++) for (let x = x0; x < x0 + 20; x++) set(x, y, K.WORKS);
        for (let k = -1; k <= 1; k++) { const cx = x0 + 10, cy = ty + k * 17, r = 7, it = addItem({ t: 'works', label: 'Oil tank', part: 'tank', round: true, x0: Math.floor(cx - r), y0: Math.floor(cy - r), w: 2 * r + 2, h: 2 * r + 2, acx: cx, acy: cy, r, dmg: 0, seed: sd() }); for (let y = it.y0; y < it.y0 + it.h; y++) for (let x = it.x0; x < it.x0 + it.w; x++) if (inB(x, y) && Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < r) set(x, y, K.BLDG, it.id); }
        const fp = pitAt([x0 + 34, x0 - 14, x0 + 48], ty + 38, 6, 'flak'); if (fp) netOver(fp.x, fp.y, 12, 9, false); sideTrack(ty - 32, x0 + 10); } } } // a track to the tank farm
    { const w = 44, h = 40, st = findSite(a + 5, a + 170, w, h, 120 + fi); if (st) { reserve(st.x - 2, st.x + w + 1, st.y - 2, st.y + h + 1); plan.industry.push({ kind: 'refinery', x: st.x + w / 2, y: st.y + h / 2, w, h }); smoke(st.x + w / 2 - 18, st.y + h / 2 + 12, 1); flareFx(st.x + w / 2 + 14, st.y + h / 2 + 13, 1); } } // a refinery (painted: tanks, columns, a rack, a flare and a chimney), on clear ground by the road
    for (let k = 0; k < 4; k++) { const x = Math.round(lerp(lo, WR[a] - 10, rnd(TD, 104, k + fi))), y = Math.round(lerp(a, b, rnd(TD, 105, k + fi))); let ok = true; for (let yy = y - 5; ok && yy <= y + 5; yy++) for (let xx = x - 5; xx <= x + 5; xx++) if (!open(xx, yy)) { ok = false; break; } if (ok) plan.craters.push({ x, y, r: 3 + rnd(TD, 106, k) * 2 }); }
    if (F.guard) { // a guarded field (a loop's): flak pits beside the derricks and tanks dug in along the track
      plan.derricks.filter(d => d.y >= a && d.y <= b).forEach((d, k) => { if (k % 2) return; const f = pitAt([d.x + 22, d.x - 22, d.x + 30, d.x - 30], d.y + 6, 5, 'flak'); if (f) netOver(f.x, f.y, 12, 9, false); });
      for (let k = 0; k < 3; k++) { const ty = Math.round(lerp(a + 25, b - 25, (k + 0.5) / 3)), m = Math.round(MX(ty)); for (const dx of [-26, 26, -38, 38, -50, 50]) { const x = m + dx; if (x > 12 && x < W - 12 && freeBox(x - 8, x + 8, ty - 11, ty + 11)) { dugTank(x, ty, -1); break; } } } } }
  // the pass (owner mockup P): the walls close in to a 120 px gorge; a deep ravine across it, the railway on a stone viaduct 20 px wide (16 px trains fit
  // between its parapets) and the track on its own bridge; stone sangars on the ledges; at the top a fort astride the track with a roadblock at its gate
  function fortPass(F, fi) { const [a, b] = span(F), yR = Math.round(lerp(a, b, F.ravine !== undefined ? F.ravine : 0.42)), depth = 44; plan.ravines = plan.ravines || []; plan.viaducts = plan.viaducts || []; plan.sangars = plan.sangars || [];
    const rv = { y0: yR, y1: yR + depth, s: fi * 7.3 }; plan.ravines.push(rv); const top = x => yR + depth - Math.round(vn(x * 0.15, 9 + rv.s) * 4), bot = x => yR + Math.round(vn(x * 0.15, 10 + rv.s) * 4); rv.top = top; rv.bot = bot;
    for (let x = 0; x < W; x++) for (let y = bot(x); y <= top(x); y++) { const i = idx(x, y); if (Kr[i] === K.ROAD) { Kr[i] = K.BRIDGE; continue; } if (RX !== null && Math.abs(x + 0.5 - RX) < 10) { Kr[i] = K.RBRIDGE; Br[i] = -21; continue; } Kr[i] = K.RAVINE; Br[i] = -1; }
    if (RX !== null) plan.viaducts.push({ x: RX, y0: bot(RX), y1: top(RX), piers: [yR + 12, yR + 28] });
    for (const [k, sd2] of F.strong ? [[0.1, 1], [0.2, -1], [0.3, 1], [0.5, -1], [0.7, -1], [0.8, 1], [0.9, -1]] : [[0.2, -1], [0.3, 1], [0.7, -1], [0.8, 1]]) { const y = Math.round(lerp(a, b, k)); if (Math.abs(y - yR - depth / 2) < depth) continue; const x = Math.round(sd2 < 0 ? WL[y] - 7 : WR[y] + 7); if (!inB(x, y) || Kr[idx(x, y)] !== K.CLIFF) continue; plan.sangars.push({ x, y, r: 6, s: k * 10 }); slot('flak', 'ledge', x, y, 4); }
    const fy = b - 60, fx = Math.round(MX(fy)), fw = 64, fh = 40, g = 9500 + fi, X0 = fx - fw / 2, Y0 = fy - fh / 2; // the fort
    const wall = (x0, y0, w, h, outer) => { const it = addItem({ t: 'works', label: 'Fort', part: 'fort', outer, x0, y0, w, h, ori: w > h ? 'h' : 'v', style: 'flat', roof: 3, seed: sd(), dmg: 0, group: g }); for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (inB(x, y) && Kr[idx(x, y)] !== K.ROAD && Kr[idx(x, y)] !== K.RAIL && Br[idx(x, y)] !== -50) set(x, y, K.BLDG, it.id); };
    for (let y = Y0 + 6; y < Y0 + fh - 6; y++) for (let x = X0 + 6; x < X0 + fw - 6; x++) if (open(x, y) || (inB(x, y) && Kr[idx(x, y)] === K.CLIFF)) set(x, y, K.COURT);
    wall(X0, Y0, fw / 2 - 9, 6, 'S'); wall(fx + 9, Y0, fw / 2 - 9, 6, 'S'); wall(X0, Y0 + fh - 6, fw / 2 - 9, 6, 'N'); wall(fx + 9, Y0 + fh - 6, fw / 2 - 9, 6, 'N'); wall(X0, Y0 + 6, 6, fh - 12, 'W'); wall(X0 + fw - 6, Y0 + 6, 6, fh - 12, 'E'); // gates north and south on the track
    for (const [tx2, ty2] of [[X0 - 3, Y0 - 3], [X0 + fw - 7, Y0 - 3], [X0 - 3, Y0 + fh - 7], [X0 + fw - 7, Y0 + fh - 7]]) { const it = addItem({ t: 'works', label: 'Fort tower', x0: tx2, y0: ty2, w: 10, h: 10, ori: 'h', style: 'flat', wash: 4, seed: sd(), dmg: 0, group: g }); for (let y = ty2; y < ty2 + 10; y++) for (let x = tx2; x < tx2 + 10; x++) if (inB(x, y) && Kr[idx(x, y)] !== K.ROAD && Kr[idx(x, y)] !== K.RAIL) set(x, y, K.BLDG, it.id); }
    const fp = pit(fx - 18, fy - 4, 5, 'flak'); const hb = cube(fx + 10, fy - 2, 14, 12, g); hb.wash = 1; roadblock(Y0 - 8); plan.fort = { x: fx, y: fy, w: fw, h: fh };
    if (F.strong) { /* a loop's stronger fort: flak in the courtyard and at the gates, a second roadblock, tanks dug in on the approach below it */
      for (const [dx, dy] of [[18, -8], [-18, 10], [16, 12], [0, -fh / 2 - 14], [-14, fh / 2 + 14]]) pit(fx + dx, fy + Math.round(dy), 4, 'flak');
      roadblock(Y0 + fh + 8); for (const [dx, dy] of [[-30, 40], [30, 52], [-30, 74], [30, 86]]) { const x = fx + dx, y = Y0 + fh + dy; if (freeBox(x - 8, x + 8, y - 11, y + 11)) dugTank(x, y, -1); } } }
  // the junction (owner mockup J): the main line and a branch curving in from the south, an island platform between the branch and a siding, the
  // station with its side platform and canopy, wagons on the siding, an engine shed at its end, a water tower
  function junction(F, fi) { if (RX === null) return; const [a, b] = span(F), x2 = RX - 50, yb0 = a + 30, yb1 = b - 20, xs = RX - 26; plan.wagons = plan.wagons || []; plan.canopies = plan.canopies || [];
    const bx = y => lerp(RX, x2, smooth(yb0, yb0 + 70, y)); layRail(bx, yb0, yb1); plan.tunnels; plan.trainRuns.push({ x: x2, y0: yb0 + 70, y1: yb1, line: 'branch' }); for (let y = yb0; y <= yb1 + 8; y++) for (let x = x2 - 8; x <= x2 + 8; x++) if (open(x, y)) Br[idx(x, y)] = -50; /* the branch's clear corridor */ plan.obstacles.push({ kind: 'buffer', x: x2, y: yb1 + 2 });
    const sx = y => lerp(RX, xs, smooth(yb0 + 30, yb0 + 80, y)); layRail(sx, yb0 + 30, yb1 - 40); // a siding
    const p0 = yb0 + 90, p1 = yb1 - 60; for (let y = p0; y < p1; y++) for (let x = x2 + 7; x <= xs - 7; x++) if (inB(x, y)) set(x, y, K.PLAZA, -5); // the island platform
    for (let y = p0; y < p1; y++) for (let x = RX + 9; x <= RX + 14; x++) set(x, y, K.PLAZA, -5); plan.canopies.push({ x0: RX + 9, x1: RX + 14, y0: p0 + 10, y1: p1 - 10 });
    const st = cube(RX + 16, Math.round((p0 + p1) / 2 - 30), 30, 60); st.t = 'station'; st.wash = 0; plan.wells; { const r = 6, cx = st.x0 + 15, cy = st.y0 + 30, it = addItem({ t: 'station', label: 'Station', part: 'dome', round: true, x0: cx - r, y0: cy - r, w: 2 * r + 2, h: 2 * r + 2, acx: cx, acy: cy, r, roof: 5, seed: sd(), dmg: 0, group: st.group = 9600 + fi }); for (let y = it.y0; y < it.y0 + it.h; y++) for (let x = it.x0; x < it.x0 + it.w; x++) if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < r) set(x, y, K.BLDG, it.id); }
    for (let k = 0; k < 4; k++) plan.wagons.push({ x: xs, y: yb1 - 70 - k * 31, kind: k % 2 ? 'box' : 'flat', burn: k === 1 }); plan.fires.push({ x: xs, y: yb1 - 101, w: 10, h: 24, x0: xs - 5, y0: yb1 - 113, item: -1, seed: h32(seed, 98500) % 100000 });
    { const ex0 = xs - 7, ey0 = yb1 - 50, it = addItem({ t: 'works', label: 'Engine shed', part: 'eshed', x0: ex0, y0: ey0, w: 15, h: 44, ori: 'v', style: 'flat', wash: 1, seed: sd(), dmg: 0 }); for (let y = ey0; y < ey0 + 44; y++) for (let x = ex0; x < ex0 + 15; x++) set(x, y, K.BLDG, it.id); plan.stacks.push({ x: ex0 + 7, y: ey0 + 30 }); } // (the siding runs into it)
    { const cx = RX + 30, cy = st.y0 + 72, r = 5; if (rectOpen(cx - r - 1, cy - r - 1, 2 * r + 3, 2 * r + 3)) { const it = addItem({ t: 'works', label: 'Water tower', part: 'watertower', round: true, x0: cx - r, y0: cy - r, w: 2 * r + 2, h: 2 * r + 2, acx: cx, acy: cy, r, dmg: 0, seed: sd() }); for (let y = it.y0; y < it.y0 + it.h; y++) for (let x = it.x0; x < it.x0 + it.w; x++) if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < r) set(x, y, K.BLDG, it.id); } }
    sideTrack(st.y0 - 8, RX + 12); // a track to the station
    const fp = pitAt([Math.round(MX(st.y0) + 22), Math.round(MX(st.y0) - 20), Math.round(MX(st.y0) + 40)], st.y0 + 20, 6, 'flak'); if (fp) netOver(fp.x, fp.y, 12, 9, false); for (let k = 0; k < 3; k++) { const x = Math.round(lerp(x2 - 10, W - 20, rnd(TD, 110, k))), y = Math.round(lerp(a, b, rnd(TD, 111, k))); if (open(x, y) && open(x + 4, y + 4) && open(x - 4, y - 4)) plan.craters.push({ x, y, r: 3 }); } }
  // the airbase (owner mockup A): a runway of rolled sand with white edge markers, a taxiway joined at both ends, blast pens of heaped sand with
  // parked-plane slots, tents, a canvas hangar, the tower in a ring of sandbags, fuel drums under a net, flak pits under nets; shell holes on the runway, a plane burning
  function airbase(F, fi) { const [a, b] = span(F), rx = RX !== null ? RX + 40 : 112, tx = rx + 30, y0 = a + 40, y1 = b - 40; plan.tents = plan.tents || []; plan.drums = plan.drums || [];
    const pave = (x, y, k) => { if (inB(x, y) && Kr[idx(x, y)] !== K.ROAD && Kr[idx(x, y)] !== K.RAIL && Br[idx(x, y)] !== -50) set(x, y, k); }; // (never over the track or the railway)
    for (let y = y0; y <= y1; y++) { for (let x = rx - 10; x < rx + 10; x++) pave(x, y, K.RUNWAY); for (let x = tx - 4; x < tx + 4; x++) pave(x, y, K.APRON); }
    for (const yy of [y0, (y0 + y1) >> 1, y1 - 7]) for (let y = yy; y < yy + 8; y++) for (let x = rx + 10; x < tx - 4; x++) pave(x, y, K.APRON);
    sideTrack(y0 - 14, rx - 12); sideTrack(y1 + 14, rx - 12); // tracks from the main track to both ends of the airfield
    plan.airbase = { rx, rw: 20, y0, y1, tx, desert: true };
    for (let k = 0; k < 4; k++) { const py = Math.round(lerp(y0 + 30, y1 - 30, k / 3)), px = tx + 22; if (px + 14 > W - 2) break; // a blast pen: sand heaped on three sides, open to the taxiway
      for (let y = py - 15; y <= py + 15; y++) for (let x = tx + 4; x <= px + 15; x++) { if (!inB(x, y)) continue; const dE = x - (px + 10), dN = y - (py + 10), dS = (py - 10) - y, edge = dE > 0 || dN > 0 || dS > 0; if (!open(x, y)) continue; if (!edge) { if (Math.abs(y - py) <= 10) set(x, y, K.APRON); continue; } if (x < px - 10) continue; const t = Math.max(dE, dN, dS), lv = dN > 0 ? (t >= 5 ? 9 : t >= 3 ? 20 : 15) : t >= 5 ? 0 : t >= 3 ? (dS > 0 ? 3 : 6) : 11; set(x, y, K.SPOIL, -40 - lv); } // banks 5 px thick: the north bank lit, the south and east banks in shade, a dark foot; the floor rolled hard
      slot('parked', 'pen', px, py, 7); }
    for (let k = 0; k < 6; k++) { const ty2 = Math.round(lerp(y0 + 20, y1 - 60, (k >> 1) / 2)) + (k % 2) * 14, tx2 = RX !== null ? RX + 12 : rx - 26; if (tx2 + 9 > rx - 11 || !rectOpen(tx2, ty2, 9, 7)) continue; const it = addItem({ t: 'works', label: 'Tent', part: 'tent', x0: tx2, y0: ty2, w: 9, h: 7, ori: 'h', style: 'flat', seed: sd(), dmg: 0 }); for (let y = ty2; y < ty2 + 7; y++) for (let x = tx2; x < tx2 + 9; x++) if (open(x, y)) set(x, y, K.BLDG, it.id); }
    { const hy = Math.round(lerp(y0, y1, 0.2)), hx = tx + 18; if (rectOpen(hx, hy, 34, 28) && hx + 34 < W) { const it = addItem({ t: 'works', label: 'Hangar', part: 'tenthangar', x0: hx, y0: hy, w: 34, h: 28, ori: 'v', style: 'flat', seed: sd(), dmg: 0 }); for (let y = hy; y < hy + 28; y++) for (let x = hx; x < hx + 34; x++) set(x, y, K.BLDG, it.id); } }
    { const ty2 = Math.round(lerp(y0, y1, 0.62)), t2 = cube(tx + 20, ty2, 12, 12); t2.t = 'works'; t2.label = 'Control tower'; t2.wash = 0; plan.pits.push({ x: tx + 26, y: ty2 + 6, r: 10 }); }
    { const dy = Math.round(lerp(y0, y1, 0.85)), dx = tx + 30; for (let k = 0; k < 6; k++) plan.drums.push({ x: dx - 8 + (k % 3) * 6, y: dy - 3 + ((k / 3) | 0) * 6 }); netOver(dx - 2, dy, 15, 11, false); }
    for (const f of [0.35, 0.92]) { const fp = pitAt([rx - 24, tx + 44, tx + 60, tx + 76], Math.round(lerp(y0, y1, f)), 6, 'flak'); if (fp) netOver(fp.x, fp.y, 12, 9, false); }
    for (const [f, r] of [[0.25, 5], [0.6, 4], [0.75, 3]]) plan.craters.push({ x: rx + Math.round((rnd(TD, 120, f * 10) - 0.5) * 10), y: Math.round(lerp(y0, y1, f)), r });
    const fy = Math.round(lerp(y0, y1, 0.47)); plan.fires.push({ x: rx, y: fy, w: 12, h: 12, x0: rx - 6, y0: fy - 6, item: -1, seed: h32(seed, 98700) % 100000 }); }
  // 3. scrub on the open sand
  for (let y = 4; y < L - 4; y += 11) for (let x = 4; x < W - 4; x += 11) { if (rnd(TD, 80, x * 7 + y) > 0.04) continue; const px = x + Math.round(rnd(TD, 81, x + y * 3) * 8), py = y + Math.round(rnd(TD, 82, x * 5 + y) * 8); let ok = true; for (let yy = py - 3; ok && yy <= py + 3; yy++) for (let xx = px - 3; xx <= px + 3; xx++) if (!open(xx, yy)) { ok = false; break; } if (ok && !plan.mines.some(q => Math.abs(q.x - px) < 4 && Math.abs(q.y - py) < 4)) plan.trees.push({ x: px, y: py, r: 2, v: 0, scrub: true }); }
  plan.craters = plan.craters.filter(c => { const R = Math.ceil(c.r); for (let yy = -R; yy <= R; yy++) for (let xx = -R; xx <= R; xx++) { const x = Math.round(c.x) + xx, y = Math.round(c.y) + yy; if (!inB(x, y) || Math.hypot(xx, yy) > c.r) continue; const k = Kr[idx(x, y)]; if (k === K.ROAD || k === K.BRIDGE || k === K.RAIL || k === K.RBRIDGE) return false; } return true; }); // (a side track laid later may run over a crater: no shell hole on a track or the railway)
  for (let y = 0; y < L; y++) { plan.U[y] = 0.1; plan.D[y] = 0.1; }
  if ((P.wear || 0) > 0) wearGround(plan); // packed earth round the houses
  plan.stage.total = +(now() - t0).toFixed(2);
  return plan;
}
// Packed earth round old houses (plan.worn, 3 next to a wall down to 1 three px away, on open sand only): the painter dithers it into the sand
function wearGround(plan) {
  const { W, L, K: Kr, B: Br } = plan, wn = plan.worn = new Uint8Array(W * L);
  for (const b of plan.items) { if (!(b.age > 0) || b.part) continue;
    for (let y = Math.max(0, b.y0 - 3); y < Math.min(L, b.y0 + b.h + 3); y++) for (let x = Math.max(0, b.x0 - 3); x < Math.min(W, b.x0 + b.w + 3); x++) { const i = y * W + x; if (Kr[i] !== K.DESERT || Br[i] !== -1) continue;
      const d = Math.max(b.x0 - x, x - (b.x0 + b.w - 1), b.y0 - y, y - (b.y0 + b.h - 1)); if (d >= 1 && d <= 3) wn[i] = Math.max(wn[i], 4 - d); } }
}
// ---------- Enigma Run level 2 (Sea of Sand): one plan over the whole level ----------
// o.params.segs: the sortie's segments in order, { t, n } (template, chunks of 64 px). The harbour and the beach town are the desert port
// (portDesert: the level opens over the sea, the end quay 1.5 chunks in, the east harbour beside it, the beach town at war after it, middle
// density), the rest is desert land with each segment's feature: the valley, the held oasis village, the junction, the small oasis (the
// level's landmark), the airbase, the fortified pass, and the quiet desert before the boss. The railway leaves the port along its west edge
// (x 18), runs at x 74 through the desert (inside the pass's gorge) and ends at x 18 again, where the Campaign's boss ground has its line.
// The two plans are generated apart and then joined row on row: buildings and streets renumbered, every position moved up by the port's length.
function sandSea(o) {
  const P0 = Object.assign({}, PRESETS[o.preset] && PRESETS[o.preset].builder === 'sandSea' ? PRESETS[o.preset] : PRESETS.sandSea, o.params || {}), segs = P0.segs, CHp = P0.chunk || 64, seed = o.seed | 0, W = P0.W || 224; /* (the wide world's 448: the port, the islets and the desert are each generated at the plan's width, as the islands builder's nested plans are) */
  const nPre = (() => { let k = 0; while (k < segs.length && ISLE_OPEN.has(segs[k].t)) k++; return k; })(), Li = segs.slice(0, nPre).reduce((a2, g) => a2 + g.n, 0) * CHp; /* (an island opener, plan 12.22: islet bands and open sea before the port; Li rows, the port's own sea made that much longer) */
  const variant = P0.variant | 0, vr = k => h32(seed, 7000 + k) / 4294967296; // variant > 0: the Campaign's loops (index.html, level 2): the same level with a moved railway and coast, a larger oasis, a stronger fort and guarded oil fields; 0 is the level as it was
  const port = segs.filter(g => g.t === 'harbour_commercial' || g.t === 'harbour_dock' || g.t === 'beach_town'), hn = (segs.find(g => g.t === 'harbour_commercial' || g.t === 'harbour_dock') || { n: 5 }).n, Lp = port.reduce((a, g) => a + g.n, 0) * CHp + Li;
  const L = segs.reduce((a, g) => a + g.n, 0) * CHp, Ld = L - Lp, yC = Math.round(CHp * 1.5) + Li, hl = Math.round(hn * CHp * 0.62 * (variant ? 0.9 + 0.2 * vr(1) : 1)), run = Math.max(120, Lp - (yC + 2 + hl) - 70);
  const pp = Object.assign({}, { W, railMargin: P0.railMargin | 0, wear: P0.wear, wearMix: P0.wear > 0 ? P0.mixPort : undefined, L: Lp, railSide: -1, portDensity: P0.portDensity, density: [[0, 0.85], [0.35, 0.8], [0.6, 0.4], [0.85, 0.15], [1, 0.04]], damage: P0.portDamage !== undefined ? clamp(P0.portDamage, 0, 1) : 0.6, damageCurve: PRESETS.portDesert.damageCurve,
    coast: Object.assign({}, PRESETS.portDesert.coast, { end: yC / Lp, side: P0.dockyard || segs.some(g => g.t === 'harbour_dock') ? [(yC - Li + 20) / Lp, (yC - Li + 20 + hl * 0.8) / Lp] : [hl / Lp, hl / Lp], beachRun: run }, P0.dockyard || segs.some(g => g.t === 'harbour_dock') ? { yard: true } : null) }); /* (a dockyard: the side harbour with its shipyard, as the city's, along the end quay) */
  const A = withPerimeter({ seed: h32(seed, 1), preset: 'portDesert', params: pp }); markSlotRoofs(A); calmWater(A); desertize(A);
  if (Li) { const fw = (A.shipLanes || []).filter(l => l.kind === 'fairway' || l.kind === 'channel' || l.kind === 'warships'), fx0 = Math.min(...fw.map(l => l.x - l.w / 2)), fx1 = Math.max(...fw.map(l => l.x + l.w / 2)); /* (the port's lanes run out to the plan's start: the islets keep clear of them) */
    const I = islands({ seed: h32(seed, 3), preset: 'islands', params: { W, segs: segs.slice(0, nPre).map(g => Object.assign({}, g)), climate: 'desert', opener: true, laneX: Math.round((fx0 + fx1) / 2), lane: Math.ceil(fx1 - fx0) + 8 } }); markSlotRoofs(I); calmWater(I); desertize(I); overlayIsles(A, I, Li); }
  // war areas: the front (port, held village), the junction, the airbase and the pass. A village's damage grows with how close it lies to one (in the aged look; only the
  // held village is old through and through, the others are mixed: mostly kept up, a few old houses)
  const WAR = new Set(['harbour_commercial', 'harbour_dock', 'beach_town', 'village', 'oasis_town', 'station_junction', 'airbase_desert', 'pass']), warAt = y => { let a2 = 0, s2 = 0, best = 0; for (const g of segs) { const s0 = s2, s1 = s2 + g.n * CHp; s2 = s1; if (!WAR.has(g.t)) continue; const d = y < s0 ? s0 - y : y > s1 ? y - s1 : 0; best = Math.max(best, Math.exp(-d / 220)); } return best; };
  let at = 0; const feats = []; for (const g of segs) { const s0 = at, s1 = at + g.n * CHp; at = s1; if (s0 < Lp) continue; const a0 = (s0 - Lp) / Ld, a1 = (s1 - Lp) / Ld, mid = (a0 + a1) / 2;
    if (g.t === 'valley') feats.push({ kind: 'valley', at0: a0 + 0.004, at1: a1, guard: variant > 0 }); else if (g.t === 'village') feats.push(Object.assign({ kind: 'oasis', at: mid, size: 'medium', held: true, big: variant > 0, caravan: variant > 0, style: P0.wear > 0 ? 'old' : undefined }, groundDials(g.p, DESERT_DIALS))); else if (g.t === 'station_junction') feats.push({ kind: 'junction', at0: a0, at1: a1 });
    else if (g.t === 'oasis_town') feats.push(Object.assign({ kind: 'oasis', at: mid, size: 'large', held: P0.townHeld !== 0, big: variant > 0, caravan: variant > 0, style: P0.wear > 0 ? 'old' : undefined }, groundDials(g.p, DESERT_DIALS))); // a large oasis town (the kit's new stretch)
    else if (g.t === 'airbase_desert') feats.push({ kind: 'airbase', at0: a0, at1: a1 }); else if (g.t === 'pass') feats.push({ kind: 'pass', at0: a0, at1: a1, strong: variant > 0 }); else if (g.t === 'desert_open' && !feats.some(f => f.size === 'small')) feats.push(Object.assign({ kind: 'oasis', at: mid, size: 'small', caravan: true }, P0.wear > 0 ? { mix: P0.mixVillage, damage: 0.06 + 0.5 * warAt(Lp + mid * Ld) } : {}, groundDials(g.p, DESERT_DIALS))); else if (g.t === 'desert_open') { feats.push({ kind: 'works', at: mid }); if (P0.wear > 0) { const hm = a0 + (a1 - a0) * 0.74; feats.push({ kind: 'roadside', at: hm, span: 90, shift: 50, mix: P0.mixVillage, damage: 0.06 + 0.5 * warAt(Lp + hm * Ld) }); } } } // (the quiet desert before the boss: the works at its middle, and in the new look a roadside hamlet beyond it, towards the boss)
  if (variant > 0) { // the loop's additions: guarded oil fields on the open desert (the valley's own is kept), and bastions on the approaches (the village, the airbase, the pass)
    let at2 = 0; for (const g of segs) { const s0 = at2, s1 = at2 + g.n * CHp; at2 = s1; if (s0 < Lp) continue; const a0 = (s0 - Lp) / Ld, a1 = (s1 - Lp) / Ld;
      if (g.t === 'desert_open') { const ln = (a1 - a0) * Ld; if (ln > 560) for (const q of [0.22, 0.62]) feats.push({ kind: 'oilfield', at: a0 + (a1 - a0) * q, half: Math.round(ln * 0.17), dry: true, guard: true }); else feats.push({ kind: 'oilfield', at: (a0 + a1) / 2, half: Math.max(60, Math.round(ln / 2) - 26), dry: true, guard: true }); } // (a long stretch gets two fields)
      if (g.t === 'village' || g.t === 'airbase_desert' || g.t === 'pass') feats.push({ kind: 'bastion', at: Math.max(0.02, a0 - 0.012) }); } }
  const B = desertLand({ seed: h32(seed, 2), preset: 'oasis', params: { W, wear: P0.wear, L: Ld, road0: A.mx[Lp - 1], rail: { x: 74 + Math.round((W - 224) / 2) + (variant ? Math.round((vr(2) - 0.5) * 28) : 0), x0: 18 + (P0.railMargin | 0), x1: 18 + (P0.railMargin | 0) }, railLook: 'game', features: feats } });
  // join: rasters row on row, lists with B's positions moved up by Lp and its ids renumbered
  const N = W * L, nI = A.items.length, nS = A.streets.length, cat = (T2, a, b) => { const r = new T2(a.length + b.length); r.set(a); r.set(b, a.length); return r; };
  const plan = Object.assign({}, B, { preset: 'sandSea', L, P: Object.assign({}, B.P, { climate: 'desert' }), seed });
  plan.K = cat(Uint8Array, A.K, B.K); plan.F = cat(Int32Array, A.F || new Int32Array(W * Lp).fill(-1), B.F); plan.RM = cat(Uint8Array, A.RM || new Uint8Array(W * Lp), B.RM);
  const Bb = Int32Array.from(B.B); for (let i = 0; i < Bb.length; i++) { const k = B.K[i], v = Bb[i]; if (v >= 0) Bb[i] = v + nI; else if (v <= -2 && (k === K.ROAD || k === K.BRIDGE || k === K.STREET)) Bb[i] = -2 - (-2 - v + nS); } plan.B = cat(Int32Array, A.B, Bb);
  for (const key of ['U', 'D', 'mx', 'aw']) plan[key] = cat(Float32Array, A[key], B[key]);
  if (A.shore) plan.shore = cat(Uint8Array, A.shore, new Uint8Array(W * Ld).fill(255)); plan.isleBand = Li; if (Li) plan.isles = A.isles;
  plan.wallL = cat(Float32Array, new Float32Array(Lp).fill(-1), B.wallL); plan.wallR = cat(Float32Array, new Float32Array(Lp).fill(W), B.wallR);
  const up = q => { const r = Object.assign({}, q); for (const k of ['y', 'y0', 'y1', 'ya', 'yb', 'yc', 'cy', 'acy', 'yFront', 'Y0', 'yMin', 'yMax']) if (typeof r[k] === 'number') r[k] += Lp; return r; };
  plan.items = A.items.concat(B.items.map(it => { const r = up(it); r.id = it.id + nI; if (r.group !== undefined && r.group >= 0) r.group = 'b' + r.group; if (r.run !== undefined && r.run >= 0) r.run = r.run + 1e6; return r; }));
  plan.streets = A.streets.concat(B.streets.map(st => { const r = up(st); r.id = st.id + nS; r.pts = st.pts.map(p => [p[0], p[1] + Lp, p[2]]); return r; }));
  plan.slots = A.slots.concat(B.slots.map(sl => { const r = up(sl); if (r.item !== undefined) r.item += nI; return r; })); plan.slots.forEach((sl, i) => { sl.id = i; });
  plan.fires = A.fires.concat(B.fires.map(f => { const r = up(f); if (r.item >= 0) r.item += nI; return r; }));
  for (const key of ['trees', 'tufts', 'plots', 'craters', 'trainRuns', 'obstacles', 'pits', 'mines', 'signs', 'nets', 'barriers', 'wells', 'caravans', 'derricks', 'pumps', 'spills', 'sangars', 'wagons', 'canopies', 'drums', 'squares', 'oasis', 'posts', 'stacks', 'boats', 'ships', 'shipLanes', 'cranes', 'gantries', 'heaps', 'steam', 'basins', 'tunnels', 'churches', 'parks', 'lots', 'quarters', 'farms', 'civic', 'works', 'stars', 'subSlots', 'beachSlots', 'industry'])
    plan[key] = (A[key] || []).concat((B[key] || []).map(up));
  if ((P0.wear || 0) > 0) plan.worn = cat(Uint8Array, A.worn || new Uint8Array(W * Lp), B.worn || new Uint8Array(W * Ld));
  plan.coils = (A.coils || []).concat((B.coils || []).map(c => c.map(p => [p[0], p[1] + Lp]))); plan.wires = A.wires || []; plan.barrels = A.barrels || [];
  plan.pipes = (B.pipes || []).map(c => c.map(p => [p[0], p[1] + Lp]));
  plan.viaducts = (B.viaducts || []).map(v => Object.assign(up(v), { piers: v.piers.map(y => y + Lp) }));
  plan.ravines = (B.ravines || []).map(r => Object.assign(up(r), { top: x => r.top(x) + Lp, bot: x => r.bot(x) + Lp }));
  plan.wadis = []; plan.airbase = B.airbase ? up(B.airbase) : null; plan.fort = B.fort ? up(B.fort) : null; plan.rail = B.rail; plan.coast = A.coast; plan.calm = A.calm ? cat(Uint8Array, A.calm, new Uint8Array(W * Ld)) : null;
  plan.beachTown = A.beachTown; plan.station = A.station; plan.harbour = A.harbour; plan.rivers = []; plan.river = null; plan.bridges = A.bridges || []; plan.perimeter = null; plan.oldTown = A.oldTown || null;
  // offshore rigs in the open sea off the port: a 43 x 47 px window of clear sea (the legs, the helipad, the flare boom), 8 px from any ship, outside the
  // ship lanes and the fleet's area and off the harbour's calm water, 22 to 60 px out from the shore; at most two, far apart
  { const cs = plan.coast ? plan.coast.cs : 1, ok = (x, y) => { for (let yy = y - 18; yy <= y + 28; yy++) for (let xx = x - 17; xx <= x + 25; xx++) { if (xx < 1 || xx >= W - 1 || yy < 1 || yy >= Lp - 1) return false; const i = yy * W + xx; if (plan.K[i] !== K.SEA || plan.B[i] === -10) return false; } return true; },
      boxes = (plan.ships || []).filter(sh => sh.y0 < Lp + 40).map(sh => ({ x0: sh.x0 - 8, x1: sh.x0 + sh.w + 8, y0: sh.y0 - 8, y1: sh.y0 + sh.h + 8 })).concat((plan.shipLanes || []).map(l => ({ x0: l.x - l.w / 2 - 4, x1: l.x + l.w / 2 + 4, y0: l.y0, y1: l.y1 })), plan.fleetArea ? [{ x0: plan.fleetArea.x0 - 4, x1: plan.fleetArea.x1 + 4, y0: plan.fleetArea.y0, y1: plan.fleetArea.y1 }] : []),
      free = (x, y) => !boxes.some(b => x + 25 >= b.x0 && x - 17 <= b.x1 && y + 28 >= b.y0 && y - 18 <= b.y1), cand = [];
    for (let y = 24; y < Lp - 40; y += 4) for (let x = 20; x < W - 28; x += 4) { if (!ok(x, y) || !free(x, y)) continue; let d = 0; while (d < 90 && x - cs * (d + 1) > 0 && x - cs * (d + 1) < W && plan.K[y * W + x - cs * (d + 1)] === K.SEA) d++; if (d < 22 || d > 60) continue; cand.push({ x, y, sc: Math.abs(d - 40) + h32(seed, 9100 + x * 7 + y) / 4294967296 * 30 }); }
    cand.sort((a, b) => a.sc - b.sc); plan.platforms = []; for (const c of cand) { if (plan.platforms.length >= 2) break; if (plan.platforms.every(q => Math.abs(q.y - c.y) > 150)) { plan.platforms.push({ x: c.x, y: c.y }); plan.fires.push({ x: c.x + 20, y: c.y + 19, w: 3, h: 3, x0: c.x + 19, y0: c.y + 18, item: -1, seed: h32(seed, 99600 + c.x * 7 + c.y), flare: true }); } } }
  plan.port = { y0: 0, y1: Lp - 1, quay: yC }; plan.roadBlend = [Lp - 40, Lp + 24]; plan.land = { y0: Lp, y1: L - 1 }; plan.stage = { port: A.stage && A.stage.total, land: B.stage.total };
  return plan;
}
function withPerimeter(o) {
  const P0 = Object.assign({}, PRESETS[o.preset || 'town'], o.params || {}), h = P0.perimeter | 0; if (!h) return generate(o);
  const L = P0.L | 0, L1 = L - h, k = L / L1, sc = f => f * k, cv = c => c && c.map(([f, v]) => [sc(f), v]), q = Object.assign({}, o.params, { L: L1, perimeter: 0 });
  for (const key of ['density', 'damageCurve']) if (P0[key]) q[key] = cv(P0[key]);
  for (const key of ['stationAt', 'industryAt', 'powerAt']) if (P0[key]) q[key] = P0[key].map(v => Array.isArray(v) ? v.map(sc) : sc(v));
  if (P0.river) q.river = Object.assign({}, P0.river, { at: sc(P0.river.at) }); if (P0.rivers) q.rivers = P0.rivers.map(r => Object.assign({}, r, { at: sc(r.at) }));
  const plan = generate(Object.assign({}, o, { params: q })); addPerimeter(plan, h); if (P0.cityArena) { if (P0.cityArenaSea) addSeaArena(plan, (P0.cityArena | 0) * (P0.chunk || 64)); else if (P0.cityArenaYard) addYardArena(plan, (P0.cityArena | 0) * (P0.chunk || 64)); else addAirfield(plan, (P0.cityArena | 0) * (P0.chunk || 64), { clim: 'city', tracks: P0.cityArenaTracks, scenes: !!P0.cityArenaScenes, bossTracks: P0.cityArenaBossTracks }); } return plan;
}
// The city's boss arena (params.cityArena: chunks past the level's end; the Daily Sortie's city kit, docs/daily-sortie-generator-audit.md A2): see addAirfield.
// The city's sea ending (params.cityArena with params.cityArenaSea: the ship, the wolfpack, the squadron, the ghost ship, the slipway), generated as its own small
// plan after the town as addAirfield's is: the coast of the Campaign's legacy coast_down chunk (grass, a band of sand with its tank traps, the surf, then the open
// sea), so the host paints it with its own colours (opts.arenaPix, every kind), on a shoreline of the day's own (its height, its swell, the beach's width) and with
// the day's beach defences (bunkers on the sand, flak behind it: slots marked arena). arena.coast[x]: the coastline's row (the sand's seaward edge); the surf is the
// 5 rows above it, the sea beyond. The open sea runs to the plan's end, where the Campaign's open sea goes on.
function addSeaArena(plan, h, o) {
  const { W } = plan, L0 = plan.L, sd = plan.seed | 0, N = W * h; let rk = 0; const R = () => h32(sd, 97700 + rk++) / 4294967296; o = o || {};
  const A = { v: plan.v, seed: plan.seed, preset: plan.preset, P: plan.P, W, L: h, y0: L0 + (o.gap | 0), K: new Uint8Array(N).fill(K.SEA), B: new Int32Array(N).fill(-1), RM: new Uint8Array(N), F: null,
    U: new Float32Array(h), D: new Float32Array(h), mx: new Float32Array(h).fill(plan.mx[L0 - 1]), aw: new Float32Array(h).fill(plan.aw[L0 - 1]),
    streets: [], items: [], trees: [], slots: [], craters: [], fires: [], squares: [], churches: [], parks: [], lots: [], bridges: [], boats: [], tunnels: [], rivers: [], river: null, trainRuns: [], quarters: [], tracks: [],
    stars: [], civic: [], works: [], farms: [], heaps: [], steam: [], basins: [], cranes: [], stacks: [], ships: [], gantries: [], shipLanes: [], subSlots: [], obstacles: [], wires: [], barrels: [], beachSlots: [], parcels: [],
    coast: null, oldTown: null, harbour: null, railway: null, station: null, yard: null, airbase: null, forest: null, perimeter: null, port: null, fleetArea: null, stage: {}, uAt: plan.uAt,
    pieces: [], arenaTracks: [], units: [], zones: [], isArena: true, sea: true };
  plan.arena = A; plan.arenaField = A;
  const slot = (kind, x, y, r) => { const c = { kind, on: 'arena', x: Math.round(x), y: Math.round(y), r, id: A.slots.length, arena: true }; A.slots.push(c); return c; };
  // the coastline, as the Campaign's (a mean of about 32 rows into its chunk, a slow swell of up to 13 rows either way, a short ripple), with the day's own mean, swell and sand
  const base = 26 + Math.floor(R() * 8), amp = 16 + Math.floor(R() * 14), fr = 0.035 + R() * 0.02, ph = R() * 6.283, sand = 10 + Math.floor(R() * 5); R();
  const coast = A.coast = new Int16Array(W);
  const nk = h32(sd, 97790), n1 = (tag, t) => { const i = Math.floor(t), f = t - i, a = h32(tag, i) / 4294967296, b = h32(tag, i + 1) / 4294967296; return a + (b - a) * f * f * (3 - 2 * f); };
  for (let x = 0; x < W; x++) coast[x] = Math.max(sand + 8, Math.round(base + (n1(nk, x * fr * 1.2) - 0.5) * amp * 1.3 + (n1(nk + 1, x * 0.21) - 0.5) * 5 + Math.sin(x * 0.09 + ph) * 3)); /* (never nearer the fence than the sand and a strip of grass) */ /* (a ragged line, as the Campaign's coastLine: slow noise, a fine ripple) */
  if (o.open) coast.fill(-999); /* (the temperate kit after the mainland's own cove: open sea from the plan's end) */
  if (!o.open) for (let x = 0; x < W; x++) for (let y = 0; y < Math.min(h, coast[x] + 6); y++) { const d = coast[x] - y; A.K[y * W + x] = d < 0 ? K.SURF : d < sand ? K.BEACH : K.MEADOW; }
  // the beach's defences: two to four bunkers on the sand, facing the sea, and up to three flak guns on the grass behind it, spread across the strip
  const nb = 2 + Math.floor(R() * 3), nf = Math.floor(R() * 4);
  for (let k = 0; k < nb; k++) { const x = Math.round(24 + (k + 0.25 + R() * 0.5) * (W - 48) / nb); if (o.open) continue; slot('bunker', x, coast[x] - Math.round(sand / 2), 6); }
  for (let k = 0; k < nf; k++) { const x = Math.round(24 + (k + 0.25 + R() * 0.5) * (W - 48) / Math.max(1, nf)); const y = coast[x] - sand - 10; if (y >= 8) slot('flak', x, y, 8); }
  A.units.push(o.open ? { coast: null } : { coast: { base, amp, sand }, bunkers: nb, flak: nf });
  if (o.isles) seaIsles(A, sd, o.open ? 0 : Math.max(...coast) + 6);
  return A;
}
// Islets in a sea ending's open sea (the temperate kit: its level's own sea has its islets): none to three small islands near the edges, out past the coast,
// with the Campaign coast's kinds (grass, a ring of sand, the surf round it), so the host paints them as its coast; on a larger one a bunker on the sand or a
// flak gun on the grass (slots marked arena). The channel x 64 to 160 stays open water for the ships. A.isleD[i]: rows from an islet's sand (255 far off), which
// the host lights the water by as near its coast.
function seaIsles(A, sd, yMin) {
  const { W, L: h } = A; let rk = 0; const R = () => h32(sd, 97900 + rk++) / 4294967296, n = Math.floor(R() * 4), D = A.isleD = new Uint8Array(W * h).fill(255), out = A.isles = [];
  for (let k = 0; k < n; k++) {
    const rx = 9 + R() * 12, ry = 13 + R() * 16, side = R() < 0.5, cx = side ? 10 + rx * 0.6 + R() * 14 : W - 10 - rx * 0.6 - R() * 14, cy = Math.max(yMin + 260, 320) + (k + 0.2 + R() * 0.6) * (h - Math.max(yMin + 260, 320) - 200) / Math.max(1, n), ph = R() * 6.283, sand = 3 + Math.floor(R() * 3);
    if (cy + ry + 30 >= h) continue; const q = { x: Math.round(cx), y: Math.round(cy), rx: Math.round(rx), ry: Math.round(ry), sand }; out.push(q);
    for (let y = Math.max(0, Math.floor(cy - ry - 48)); y < Math.min(h, cy + ry + 48); y++) for (let x = Math.max(0, Math.floor(cx - rx - 48)); x < Math.min(W, cx + rx + 48); x++) {
      const a = Math.atan2(y - cy, x - cx), rr = 1 + 0.18 * Math.sin(a * 3 + ph) + 0.1 * Math.sin(a * 5 + ph * 2) + (vn(x * 0.25, y * 0.25) - 0.5) * 0.16, e = Math.hypot((x - cx) / rx, (y - cy) / ry) / rr, dd = (e - 1) * Math.min(rx, ry), i = y * W + x; /* (dd: px outside the islet's sand line, roughly) */
      if (dd >= 0) D[i] = Math.min(D[i], Math.round(dd)); if (x >= 64 && x < 160) continue;
      if (dd < -sand) A.K[i] = K.MEADOW; else if (dd < 0) A.K[i] = K.BEACH; else if (dd < 3) A.K[i] = K.SURF; }
    const big = rx * ry > 260, slot = (kind, x, y, r) => { A.slots.push({ kind, on: 'arena', x: Math.round(x), y: Math.round(y), r, id: A.slots.length, arena: true }); };
    if (big && R() < 0.7) { if (R() < 0.5) slot('flak', cx, cy, 8); else slot('bunker', cx, cy - ry + sand, 6); } }
}
// The winter's sea ending (params.cityArena with params.cityArenaSea on the winter line; the Daily Sortie's winter kit, owner: variations of the winter's own
// ground): its own small plan after the freight harbour, the open sea of the winter level's own frozen sea (K.SEA, the host's water through opts.seaPix as the
// level's; K.ICE floes painted by the plan painter's own ice, B -80 a floe, -83 new ice on its rim), so it goes on from the harbour's last rows without a seam.
// The day's own drift ice: a band of floes along one or both edges, its width breathing and broken into fields by slow noise (the channel x 64 to 160 stays open
// water for the ships), a field of pancakes or, after a frozen harbour (o.ice), broken floes out from the harbour mouth thinning to open water, all from a jittered
// grid of the day's floe size. No targets: the legacy open sea has none (the game brings its boats as there). arena.drift: the day's numbers.
function addIceSeaArena(plan, h, o) {
  const { W } = plan, L0 = plan.L, sd = plan.seed | 0, N = W * h; let rk = 0; const R = () => h32(sd, 99500 + rk++) / 4294967296;
  const A = { v: plan.v, seed: plan.seed, preset: plan.preset, P: plan.P, W, L: h, y0: L0, K: new Uint8Array(N).fill(K.SEA), B: new Int32Array(N).fill(-1), RM: new Uint8Array(N), F: null,
    U: new Float32Array(h), D: new Float32Array(h), mx: new Float32Array(h).fill(plan.mx[L0 - 1]), aw: new Float32Array(h).fill(plan.aw[L0 - 1]),
    streets: [], items: [], trees: [], slots: [], craters: [], fires: [], squares: [], churches: [], parks: [], lots: [], bridges: [], boats: [], tunnels: [], rivers: [], river: null, trainRuns: [], quarters: [], tracks: [],
    stars: [], civic: [], works: [], farms: [], heaps: [], steam: [], basins: [], cranes: [], stacks: [], ships: [], gantries: [], shipLanes: [], subSlots: [], obstacles: [], wires: [], barrels: [], beachSlots: [], parcels: [],
    coast: null, oldTown: null, harbour: null, railway: null, station: null, yard: null, airbase: null, forest: null, perimeter: null, port: null, fleetArea: null, stage: {}, uAt: plan.uAt,
    pieces: [], arenaTracks: [], units: [], zones: [], isArena: true, iceSeaA: true };
  plan.arena = A; plan.arenaField = A;
  const Kr = A.K, Br = A.B, tag = h32(sd, 99590), rnd = (a, b, c) => h32(h32(tag, a), h32(b | 0, c | 0)) / 4294967296;
  const sideR = R(), left = sideR >= 0.2, right = sideR < 0.2 || sideR >= 0.4; /* (a fifth of the days the drift lies only along the right edge, a fifth only along the left) */
  const wL = 22 + R() * 34, wR = 22 + R() * 34, cover = 0.35 + R() * 0.4, /* (the share of the rows with drift along an edge) */ G = 15 + R() * 9, ph = R() * 1000;
  const lead = o && o.ice ? 160 + Math.floor(R() * 200) : R() < 0.5 ? 70 + Math.floor(R() * 120) : 0; R(); /* (after a frozen harbour its broken ice drifts out from the mouth; else a field of pancakes on half the days) */
  const C0 = 64, C1 = 160; /* (the open channel: never ice past the lead) */
  const nx = Math.ceil(W / G) + 2, ny = Math.ceil(h / G) + 2, cx = new Float32Array(nx * ny), cy = new Float32Array(nx * ny), keep = new Float32Array(nx * ny), rk2 = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const q = j * nx + i; cx[q] = (i - 1 + 0.1 + rnd(1, i, j) * 0.8) * G; cy[q] = (j - 1 + 0.1 + rnd(2, i, j) * 0.8) * G; keep[q] = rnd(3, q, 0); rk2[q] = 0.7 + 0.5 * rnd(4, q, 0); }
  let d1 = 0, d2 = 0, q1 = 0; const worley = (x, y) => { const bi = Math.floor(x / G) + 1, bj = Math.floor(y / G) + 1, px = x + 0.5, py = y + 0.5; d1 = d2 = 1e9;
    for (let j = bj - 1; j <= bj + 1; j++) for (let k = bi - 1; k <= bi + 1; k++) { if (j < 0 || j >= ny || k < 0 || k >= nx) continue; const q = j * nx + k, ex = px - cx[q], ey = py - cy[q], d = ex * ex + ey * ey; if (d < d1) { d2 = d1; d1 = d; q1 = q; } else if (d < d2) d2 = d; }
    d1 = Math.sqrt(d1); d2 = Math.sqrt(d2); };
  for (let y = 0; y < h; y++) {
    const fld = smooth(1 - cover - 0.08, 1 - cover + 0.08, vn(y * 0.0045 + ph, 3.3)), bL = left ? wL * (0.55 + 0.9 * vn(y * 0.009 + ph, 7.1)) * fld : 0, bR = right ? wR * (0.55 + 0.9 * vn(y * 0.009 + ph, 9.7)) * fld : 0, tl = lead ? clamp(1 - y / lead, 0, 1) : 0, tL = o && o.ice ? tl : tl * 0.7;
    if (bL < 2 && bR < 2 && tL <= 0.04) continue;
    for (let x = 0; x < W; x++) {
      let t = Math.max(bL > 2 ? (1 - (x + 0.5) / bL) * 1.25 : 0, bR > 2 ? (1 - (W - x - 0.5) / bR) * 1.25 : 0, tL);
      if (x >= C0 && x < C1 && y >= lead) t = 0; if (t <= 0.04) continue; t = Math.min(1, t);
      worley(x, y); if (keep[q1] > 0.25 + t) continue; /* (a floe is there or not as a whole) */
      const e = d2 - d1 + (hh(x >> 1, y >> 1) - 0.5) * 1.2, gap = lerp(5, 1.3, t), rc = lerp(2.5, G * 0.62, t) * rk2[q1];
      if (e > gap && d1 < rc) { const i = y * W + x; Kr[i] = K.ICE; Br[i] = e < gap + 0.9 && t > 0.5 ? -83 : -80; } } }
  A.drift = { left, right, wL: Math.round(wL), wR: Math.round(wR), cover: Math.round(cover * 100) / 100, G: Math.round(G * 10) / 10, lead };
  return A;
}
// The temperate kit's land arena (params.cityArena with params.cityArenaStyle 'land'; its land days, owner: more land): its own small plan after the level, 48 chunks of the
// same generated mainland the level ends in (the islands builder's mainland stretches, P.mainOnly: land from the first row; the level's main road goes on, P.phM, P.yOff and
// P.road0), so the host paints it as the level. The day's own walk of farmland, woods and streams; on a land ending's day open pasture (main_open: the road and grass, nothing
// built) every few stretches, from the sixth chunk on, as its scene zones (arena.zones, 272 rows of each). The mainland's gun pits and bunkers are its targets (planArena).
function addLandArena(plan, h, o) {
  const L0 = plan.L, sd = plan.seed | 0; let rk = 0; const R = () => h32(sd, 99800 + rk++) / 4294967296, n = Math.round(h / 64), segs = [], KN = o.scenes ? { main_farm: [4, 7], main_wood: [3, 5], main_river: [5, 7] } : { main_farm: [4, 7], main_wood: [3, 5], main_river: [5, 7], main_open: [3, 5] } /* (a day without a scene has meadows in its walk too) */, names = Object.keys(KN);
  let at = 0, prev = (plan.mainland && plan.mainland.stretches.length) ? plan.mainland.stretches[plan.mainland.stretches.length - 1].t : null;
  const pick = () => { const c = names.filter(t => t !== prev); const t = c[Math.floor(R() * c.length)], r = KN[t]; return [t, r[0] + Math.floor(R() * (r[1] - r[0] + 1))]; };
  if (o.scenes) { let first = true; while (at < n) { if (!first || at >= 6) { const z = Math.min(5, n - at); if (z >= 5) { segs.push({ t: 'main_open', n: z }); at += z; prev = 'main_open'; } else { segs.push({ t: 'main_farm', n: n - at }); at = n; break; } } first = false; if (at >= n) break; const [t, m] = pick(); const k = Math.min(m, n - at); segs.push({ t, n: k }); at += k; prev = t; } }
  else while (at < n) { const [t, m] = pick(); const k = Math.min(m, n - at); if (n - at - k > 0 && n - at - k < 3) { segs.push({ t, n: n - at }); at = n; break; } segs.push({ t, n: k }); at += k; prev = t; }
  const A = islands({ seed: h32(sd, 99877), preset: 'islands', params: { segs, mainOnly: true, phM: plan.mainPhM, yOff: L0, road0: plan.mx[L0 - 1] } }); markSlotRoofs(A);
  Object.assign(A, { y0: L0, isArena: true, landA: true, pieces: [], arenaTracks: [], units: [{ segs: segs.map(g => g.t + ':' + g.n) }], zones: [] });
  if (o.scenes) { let y = 0; for (const g of segs) { if (g.t === 'main_open') A.zones.push({ y0: y + 24, y1: y + 24 + 271 }); y += g.n * 64; } }
  for (const sl of A.slots) sl.arena = true; plan.arena = A; plan.arenaField = A; return A;
}
// The city's two-train yard (params.cityArena with params.cityArenaYard: the Campaign's two-train boss on a yard of eight tracks), generated as its own small plan
// after the town: every pixel the host's rail yard ground (kind RYARD, typed 'ryard' as the Campaign's; opts.arenaPix: the game's yard painter), in the day's own
// layout (arena.yardLayout): the platforms in two or three of the gaps the trains never use (0, 1, 5, 6: the crossovers take 2 to 4), a signal gantry every 160 to 240
// rows, and the six crossovers (from a track to its neighbour and back, for the boss trains on tracks 3 and 5) in the day's own order. The game reads the layout
// for the painter, for the crossovers the trains follow and for the Campaign's yard beyond the arena, so all three agree.
// The winter's land endings (params.cityArena with cityArenaStyle 'snow' on the winter line; owner: winter land endings, each climate its own look): the valley
// floor below the railhead opened out into a snowfield, as the arena's own small plan (plan.arena, A.snowFieldA), painted by the generator in the winter's own
// colours (snow, snowy slopes, frozen streams, snowy roofs, conifers). Low snow banks with conifer stands along both edges; elsewhere a gently rolling floor
// with copses, a dirt track down it, frozen streams across it, farmsteads (a house, a barn, a yard), and the arena's targets: flak on gravel lots, bunkers, a
// gun tower, trucks by the farms. Scene zones (A.zones, 272 rows of flat bare snow, one from the sixth chunk and then every 570 to 770 rows): the game lays the
// land ending's scene in the first zone still ahead when the boss comes (sceneZoneAt). Nothing is drawn from Math.random: its own stream, h32(seed, 99700+).
function addSnowArena(plan, h, o) {
  const { W } = plan, L0 = plan.L, L = h, N = W * L, sd = plan.seed | 0; let rk = 0; const R = () => h32(sd, 99700 + rk++) / 4294967296;
  const A = { v: plan.v, seed: plan.seed, preset: plan.preset, P: plan.P, W, L, y0: L0, K: new Uint8Array(N).fill(K.MEADOW), B: new Int32Array(N).fill(-1), RM: new Uint8Array(N), F: null, hgt: new Float32Array(N),
    U: new Float32Array(L).fill(plan.U[L0 - 1]), D: new Float32Array(L).fill(plan.D[L0 - 1]), mx: new Float32Array(L).fill(plan.mx[L0 - 1]), aw: new Float32Array(L).fill(plan.aw[L0 - 1]),
    streets: [], items: [], trees: [], slots: [], craters: [], fires: [], squares: [], churches: [], parks: [], lots: [], bridges: [], boats: [], tunnels: [], rivers: [], river: null, trainRuns: [], quarters: [], tracks: [],
    stars: [], civic: [], works: [], farms: [], heaps: [], steam: [], basins: [], cranes: [], stacks: [], ships: [], gantries: [], shipLanes: [], subSlots: [], obstacles: [], wires: [], barrels: [], beachSlots: [], parcels: [],
    coast: null, oldTown: null, harbour: null, railway: null, station: null, yard: null, airbase: null, forest: null, perimeter: null, port: null, fleetArea: null, stage: {}, uAt: plan.uAt,
    conifers: [[], [], []], softRock: true, zones: [], isArena: true, snowFieldA: true };
  plan.arena = A; const Kr = A.K, Br = A.B, Hg = A.hgt, idx = (x, y) => y * W + x, inB = (x, y) => x >= 0 && x < W && y >= 0 && y < L, reserved = new Uint8Array(N), ph = R() * 6.283;
  const slot = (kind, on, x, y, r) => { const c = { kind, on, x: Math.round(x), y: Math.round(y), r, id: A.slots.length, arena: true }; A.slots.push(c); return c; };
  // the scene zones
  if (o && o.scenes) for (let y = 6 * 64; y + 272 <= L - 60; y += 272 + 300 + Math.floor(R() * 200)) A.zones.push({ y0: y, y1: y + 271 });
  const zF = (y, m) => A.zones.reduce((a, z) => Math.max(a, smooth(z.y0 - m, z.y0, y) * (1 - smooth(z.y1, z.y1 + m, y))), 0), inZ = (y, m = 0) => A.zones.some(z => y >= z.y0 - m && y <= z.y1 + m);
  // the floor: banks at the edges (as the railhead's), a gentle roll elsewhere, flat in the zones
  for (let y = 0; y < L; y++) { const zf = zF(y, 40); for (let x = 0; x < W; x++) { const e = Math.min(x, W - 1 - x), bank = 9 * (1 - smooth(0, 22 + 8 * vn(x * 0.05, (y + L0) * 0.03), e)), roll = 5 * Math.pow(vn(x * 0.022 + 5, y * 0.016 + (sd & 63)), 2) * (1 - zf);
    Hg[idx(x, y)] = bank * (1 - zf * 0.6) + roll; } }
  // the dirt track: winding down the floor, snowed over in the zones
  const tr = { cls: 'lane', axis: 'v', pts: [], dirt: true, id: 0, y0: 0, y1: L - 1 }; A.streets.push(tr); const tx = y => 112 + 46 * Math.sin(y * 0.0042 + ph) + 14 * Math.sin(y * 0.013 + ph * 2);
  for (let y = 0; y < L; y++) { const cx = tx(y); tr.pts.push([cx, y, 6]); if (inZ(y, 6)) continue; const hw = 2.9 + (vn(y * 0.2, 7.1) - 0.5) * 0.6;
    for (let x = Math.floor(cx - 4); x <= cx + 4; x++) if (inB(x, y) && Math.abs(x + 0.5 - cx) < hw) { const i = idx(x, y); Kr[i] = K.ROAD; Br[i] = -2; reserved[i] = 1; Hg[i] = 0; } }
  // the gaps between the zones: frozen streams across, farmsteads, targets
  const gaps = []; { let a = 24; for (const z of A.zones) { gaps.push([a, z.y0 - 20]); a = z.y1 + 20; } gaps.push([a, L - 24]); }
  const free = (x0, y0, w, hh2, m = 0) => { for (let y = y0 - m; y < y0 + hh2 + m; y++) for (let x = x0 - m; x < x0 + w + m; x++) if (!inB(x, y) || reserved[idx(x, y)]) return false; return true; };
  const rect = (x0, y0, w, hh2, k, b) => { for (let y = y0; y < y0 + hh2; y++) for (let x = x0; x < x0 + w; x++) if (inB(x, y)) { const i = idx(x, y); Kr[i] = k; Br[i] = b; reserved[i] = 1; Hg[i] = 0; } };
  const addItem = it => { it.id = A.items.length; it.seed = h32(sd, 99800 + it.id); it.dmg = 0; A.items.push(it); return it; };
  const bld = (label, x0, y0, w, hh2, st, roof) => { if (!free(x0, y0, w, hh2, 2)) return null; const it = addItem({ t: 'works', label, x0, y0, w, h: hh2, ori: w >= hh2 ? 'h' : 'v', style: st, roof }); rect(x0, y0, w, hh2, K.BLDG, it.id); return it; };
  const lot = (x, y, kind, on) => { if (!free(x - 5, y - 5, 11, 11, 1)) return false; rect(x - 5, y - 5, 11, 11, K.LOT, -1); slot(kind, on || 'lot', x, y, 5); return true; };
  for (const [a, b] of gaps) { if (b - a < 60) continue;
    // a frozen stream across the floor, its bed of snow and gravel either side (as the railhead's meltwater)
    if (b - a >= 150 && R() < 0.8) { const yc = a + (b - a) * (0.3 + R() * 0.4), amp = 10 + R() * 14, p2 = R() * 6.283, sy = x => yc + amp * Math.sin(x * 0.028 + p2) + 5 * Math.sin(x * 0.083 + p2 * 3);
      for (let x = 0; x < W; x++) { const c = sy(x), hw = 3.4 + 1.2 * vn(x * 0.05, yc * 0.1), bw = 8.5 + 2 * vn(x * 0.04, 4.4 + yc);
        for (let y = Math.floor(c - bw - 2); y <= c + bw + 2; y++) { if (!inB(x, y)) continue; const i = idx(x, y), d = Math.abs(y + 0.5 - c) + (vn(x * 0.12, y * 0.1) - 0.5) * 2.4; if (Kr[i] === K.ROAD && d >= hw) continue; if (d < hw) { Kr[i] = K.ICE; Br[i] = -88; } else if (d < bw) { Kr[i] = K.ICE; Br[i] = -90; } else continue; reserved[i] = 1; Hg[i] = 0; } } }
    // farmsteads beside the track: a house, a barn, a yard; trucks in the yard
    for (let y = a + 30; y < b - 50; y += 170 + Math.floor(R() * 120)) { if (R() < 0.35) continue; const side = tx(y) > W / 2 ? -1 : 1, fx = Math.round(tx(y) + side * (26 + R() * 30)), x0 = side > 0 ? fx : fx - 40;
      if (!free(x0 - 4, y - 4, 48, 40, 0)) continue; bld('Farmhouse', x0 + 2, y + 18, 14, 10, 'gable', 1); bld('Barn', x0 + 20, y + 14, 18, 16, 'gable', 2); for (let yy = y + 2; yy < y + 32; yy++) for (let xx = x0; xx < x0 + 40; xx++) { const i = idx(xx, yy); if (!reserved[i]) { Kr[i] = K.LOT; Br[i] = -1; reserved[i] = 1; Hg[i] = 0; } } /* (the yard round them) */
      if (R() < 0.6) slot('parked', 'pad', x0 + 10, y + 7, 5); }
    // the arena's targets: flak on gravel lots, bunkers, now and then a gun tower
    for (let y = a + 40; y < b - 20; y += 90 + Math.floor(R() * 60)) { const q = R(), x = R() < 0.5 ? 34 + Math.round(R() * 40) : W - 34 - Math.round(R() * 40);
      if (q < 0.55) lot(x, y, 'flak'); else if (q < 0.85) { if (free(x - 6, y - 6, 13, 13, 1)) { rect(x - 6, y - 6, 13, 13, K.LOT, -1); slot('bunker', 'pad', x, y, 6); } } else lot(x, y, 'aatower'); } }
  // the kinds: banks and swells become snowy slopes, as on the valley's floor
  for (let y = 0; y < L; y++) for (let x = 0; x < W; x++) { const i = idx(x, y); if (reserved[i] || Kr[i] !== K.MEADOW) continue; if (Hg[i] >= 3) Kr[i] = K.SLOPE; }
  // conifers: stands on the banks, copses on the floor, none in the zones, on the track, the streams or the yards
  { const all = [], grid = new Map(), near = (x, y, r) => { for (let gy = (y >> 4) - 1; gy <= (y >> 4) + 1; gy++) for (let gx = (x >> 4) - 1; gx <= (x >> 4) + 1; gx++) { const g = grid.get(gy * 16 + gx); if (g) for (const t of g) if (Math.abs(t.x - x) < t.r + r && Math.abs(t.y - y) < t.r + r) return true; } return false; };
    for (let gy = 0; gy < L; gy += 5) for (let gx = 0; gx < W; gx += 5) { const x = gx + Math.floor(hh(gx + 7, gy + sd) * 5), y = gy + Math.floor(hh(gy + sd, gx * 3 + 1) * 5); if (!inB(x, y) || inZ(y, 12)) continue; const i = idx(x, y), e = Math.min(x, W - 1 - x);
      const stand = vn(x * 0.03 + 3, (y + L0) * 0.03), p = e < 30 ? 0.2 + stand * 0.6 : stand > 0.66 ? (stand - 0.66) * 2.6 : 0; if (hh(x * 3, y * 5 + sd) > p) continue;
      const r = 2 + ((hh(x * 7, y) * 3) | 0); let ok = true; for (let yy = y - r - 1; ok && yy <= y + r + 1; yy++) for (let xx = x - r - 1; xx <= x + r + 1; xx++) if (!inB(xx, yy) || reserved[idx(xx, yy)]) { ok = false; break; }
      if (ok && !near(x, y, r)) { const t = { x, y, r, sp: hh(x, y * 7) < 0.2 ? 1 : 0, lean: 0, rot: hh(x, y * 3) * 6.283, n: r >= 4 ? 8 : 6 }; all.push(t); const key = (y >> 4) * 16 + (x >> 4); let g = grid.get(key); if (!g) grid.set(key, g = []); g.push(t); } }
    for (const t of all) A.conifers[t.r <= 2 ? 0 : t.r <= 4 ? 1 : 2].push(t); for (const cls of A.conifers) cls.sort((p, q) => p.y - q.y || p.x - q.x); }
  // cast shadows (as the winter land's: light from the upper left)
  { const M = A.shadeM = new Uint8Array(N), hz = new Float32Array(N), drop = 1.05 * Math.SQRT2;
    for (let y = L - 1; y >= 0; y--) for (let x = 0; x < W; x++) { const i = idx(x, y); if (x === 0 || y === L - 1) { hz[i] = -1e9; continue; } const j = i + W - 1, v = Math.max(Hg[j], hz[j]) - drop; hz[i] = v; if (v > Hg[i]) M[i] = 1; } }
  return A;
}
// The generated airfield arena (owner: "Winter airport - give it destructible hangars etc", then a reference picture of a military airfield, "the airport could look
// more like this", and "give this layout also to the city and desert levels"): the city's (params.cityArena on a city day: the bosses that fight on a plain airfield,
// the land endings, the bosses on a rail of their own), the desert's airfield option (cityArenaStyle 'airfield') and the winter's (cityArenaStyle 'airfield' on the
// winter line). Its own small plan (plan.arena, A.airW, A.clim): rows numbered from 0 at the level's end (arena.y0 = the level's length).
// Across: snow, sand or grass at the outer edge, the runway, a verge, the taxiway, the apron with its buildings, a service road, the perimeter fence, the outer edge.
// The runway lies on one side (the day's own: left or right), everything else mirrors with it. The host paints the concrete, the markings and the hangar roofs
// (opts.arenaPix: the pieces 'runway', 'taxi', 'road', 'fence', 'stand', 'hpad', 'hangar'; the winter's under snow), the generator the buildings, the verges and
// the edges (the winter's conifers beyond the fence). Along the length, blocks of 40 to 110 rows: a group of arched hangars (each a target of its own, slot
// 'hangar'; the first block always), a row of parked jets on their stands, the control tower with the terminal, the radar and a SAM site, helipads, a supply area
// (tents, containers, crates, fuel trucks, a fuel farm), flak pads.
// o.tracks (params.cityArenaTracks: x of the rail yard's tracks that run on into the arena) go on through the perimeter fence and down the whole arena; o.bossTracks
// (params.cityArenaBossTracks: the rails a boss rides) are laid from a buffer stop just behind the fence. Nothing stands on a rail: the taxiway moves out past one,
// hangars fill the spans beside them, and a stand, a building or a target that would touch one is left out.
// o.scenes (params.cityArenaScenes, a land ending's day): scene zones (A.zones, {y0, y1}, 272 rows with no block), one about every seven chunks from the sixth; the
// game lays the ending's own scene in the first zone still ahead when the boss comes. Nothing from Math.random: its own stream, h32(seed, 99900+).
// (Kept beside addAirfield as the other airfield design: on a forest or desert airfield day the day's seed picks one or the other, see pickAirfield.)
// The city's boss arena (params.cityArena: chunks past the level's end; the Daily Sortie's city kit, docs/daily-sortie-generator-audit.md A2): generated
// from the pieces of the Campaign's own final airfield (the game's secretColor and finalAirfield), so it looks like it, in combinations the Campaign's
// repeating 300 px pattern never makes. The pieces (plan.arenaField.pieces, plain data, plan rows: y grows up the map):
//   hangar {x0, x1, y0, y1}: the great hangar roof, its warning stripes along its near (bottom) edge; ground kind AROOF ('roof', as the Campaign's)
//   pad {x, y}: a round steel pad (r 12, AROOF) carrying a flak gun or a fuel tank
//   heli {x, y}: the helipad ring with its cross; line {x, y0, y1}: the dashed centre line below a hangar
// The host paints AROOF and the arena's apron with opts.arenaPix (the game: the Campaign's own colour functions); without it a plain stand-in.
// A unit, from the bottom: an open stretch (a helipad, centred or to one side; parked planes; a stack of crates and drums; extra pads), then the centre
// line and a roof: one full hangar, a short one, two side by side, or none. Pads on both edges every 70 to 80 rows, flak and fuel alternating, as the
// Campaign's. The first unit is the Campaign's own start: line and full hangar at once. Every target is a slot marked arena (flak, fuel, parked,
// patrol, crate, drums), which the game fills as each chunk is built. tracks (params.cityArenaTracks: x of the rail yard's tracks that run on into the
// arena): they go on through the perimeter fence (a gap, no buffer stop) and down the whole arena; roofs stay between them, planes and crates inside them.
// scenes (params.cityArenaScenes, a land ending's day): scene zones (plan.arenaField.zones, {y0, y1}, 272 rows of bare apron with no pads), one about every
// seven chunks from the sixth; the game lays the ending's own scene (arenaScene) in the first zone still ahead when the boss comes, and holds the scroll there.
// bossTracks (params.cityArenaBossTracks: the rails a boss rides, the long train's at x 112 or the supergun's pair at 93 and 131): laid down the arena from a buffer
// stop just behind the fence; the roofs, planes and crates take the strips beside them, and a helipad only where a strip is wide enough for its ring.
function addArenaField(plan, h, tracks, scenes, bossTracks) {
  // its own small plan (plan.arena): the town's plan is not grown or copied; the arena's rows are numbered from 0 at the town's end (arena.y0 = the town's
  // length, so a town row is arena row + y0); pieces, slots and zones are in the arena's own rows
  const { W } = plan, L0 = plan.L, sd = plan.seed | 0, N = W * h; let rk = 0; const R = () => h32(sd, 96000 + rk++) / 4294967296;
  const A = { v: plan.v, seed: plan.seed, preset: plan.preset, P: plan.P, W, L: h, y0: L0, K: new Uint8Array(N).fill(K.APRON), B: new Int32Array(N).fill(-1), RM: new Uint8Array(N), F: null,
    U: new Float32Array(h).fill(plan.U[L0 - 1]), D: new Float32Array(h).fill(plan.D[L0 - 1]), mx: new Float32Array(h).fill(plan.mx[L0 - 1]), aw: new Float32Array(h).fill(plan.aw[L0 - 1]),
    streets: [], items: [], trees: [], slots: [], craters: [], fires: [], squares: [], churches: [], parks: [], lots: [], bridges: [], boats: [], tunnels: [], rivers: [], river: null, trainRuns: [], quarters: [], tracks: [],
    stars: [], civic: [], works: [], farms: [], heaps: [], steam: [], basins: [], cranes: [], stacks: [], ships: [], gantries: [], shipLanes: [], subSlots: [], obstacles: [], wires: [], barrels: [], beachSlots: [], parcels: [],
    coast: null, oldTown: null, harbour: null, railway: null, station: null, yard: null, airbase: null, forest: null, perimeter: null, port: null, fleetArea: null, stage: {}, uAt: plan.uAt,
    pieces: [], arenaTracks: [], units: [], zones: [], isArena: true };
  const Kr = A.K, Br = A.B, RM = A.RM, TR = A.arenaTracks, pieces = A.pieces, L = h;
  const inB = (x, y) => x >= 0 && x < W && y >= 0 && y < L;
  const slot = (kind, x, y, r) => { if (y < 0 || y >= L) return null; const c = { kind, on: 'arena', x: Math.round(x), y: Math.round(y), r, id: A.slots.length, arena: true }; A.slots.push(c); return c; };
  plan.arena = A; plan.arenaField = A; /* (arenaField: the same object, for the code that reads the pieces) */
  // the yard's tracks run on: in the town, from where the perimeter stopped them to its end; in the arena, its whole length; the town's last three rows of rail mask repeated (as addPerimeter does)
  const pm = plan.perimeter; if (tracks && tracks.length && pm) { const Lt = pm.y0, src = y => Lt - 3 + ((((y - Lt) % 3) + 3) % 3), TK = plan.K, TB = plan.B, TRM = plan.RM;
    for (const tx of tracks) { const st = pm.stops.find(b => Math.abs((b.x0 + b.x1) / 2 - tx) <= 4); if (!st) continue; pm.stops.splice(pm.stops.indexOf(st), 1); TR.push(tx);
      const a = st.x0 + 1, b = st.x1 - 1;
      for (let y = st.y - 1; y < L0 + L; y++) { const sy = src(y); for (let xx = a - 2; xx <= b + 2; xx++) { if (xx < 0 || xx >= W) continue; const m = TRM[sy * W + xx]; if (!m || m > 3) continue;
        if (y < L0) { const i = y * W + xx; TRM[i] = m; if (TK[i] !== K.ROAD) { TK[i] = K.RAIL; TB[i] = -1; } } else { const i = (y - L0) * W + xx; RM[i] = m; Kr[i] = K.RAIL; Br[i] = -1; } } } }
    pm.railGaps = TR.slice(); plan.bufs = null; }
  // a boss's own rails: the town's track look (rails 3 px either side of the centre, sleepers every third row, ballast 6 px either side), from row 16 to the end
  const BT = (bossTracks || []).slice(); A.bossTracks = BT;
  for (const c of BT) for (let y = 16; y < L; y++) for (let x = c - 6; x <= c + 6; x++) { if (!inB(x, y)) continue; const i = y * W + x, m = (x === c - 3 || x === c + 3) ? 2 : (y % 3 === 0 && Math.abs(x - c) <= 5) ? 3 : 1; RM[i] = m; Kr[i] = K.RAIL; Br[i] = -1; }
  // the strips of the roof's span (x 36 to 187) beside a boss's rails, 14 px clear of each
  const spans = []; if (BT.length) { let a = null; for (let x = 36; x <= 188; x++) { const free = x <= 187 && !BT.some(c => Math.abs(x - c) < 14); if (free && a === null) a = x; if (!free && a !== null) { if (x - a >= 30) spans.push([a, x - 1]); a = null; } } }
  const wide = spans.slice().sort((p, q) => (q[1] - q[0]) - (p[1] - p[0]));
  const tL = TR.length ? Math.min(...TR) : null, tR = TR.length ? Math.max(...TR) : null;
  const roofK = (x0, x1, y0, y1) => { for (let y = Math.max(0, y0); y <= Math.min(L - 1, y1); y++) for (let x = x0; x <= x1; x++) if (inB(x, y) && Kr[y * W + x] !== K.RAIL) { Kr[y * W + x] = K.AROOF; Br[y * W + x] = -1; } };
  const hangar = (x0, x1, y0, y1) => { pieces.push({ k: 'hangar', x0, x1, y0, y1 }); roofK(x0, x1, y0, y1); };
  const pad = (x, y, kind) => { if (y < 4 || y > L - 5) return; pieces.push({ k: 'pad', x, y }); for (let yy = y - 12; yy <= y + 12; yy++) for (let xx = x - 12; xx <= x + 12; xx++) if (inB(xx, yy) && Math.hypot(xx - x, yy - y) < 12 && Kr[yy * W + xx] === K.APRON) Kr[yy * W + xx] = K.AROOF; slot(kind, x, y, 8); };
  // the roof's span: the Campaign's (x 36 to 187), or between the yard's tracks
  const RX0 = TR.length ? tL + 12 : 36, RX1 = TR.length ? tR - 12 : 187, RXM = BT.length ? (wide.length && wide[0][1] - wide[0][0] >= 78 ? Math.round((wide[0][0] + wide[0][1]) / 2) : null) : Math.round((RX0 + RX1) / 2); /* (RXM null: no strip takes a helipad's ring) */
  const sc2 = sp => Math.round((sp[0] + sp[1]) / 2), planeX = BT.length ? (wide.length > 1 ? [sc2(wide[0]), sc2(wide[1])] : wide.length ? [wide[0][0] + 14, wide[0][1] - 14] : []) : TR.length ? [RXM - 26, RXM + 26] : [62, 162],
    crateX = BT.length ? (wide.length ? [sc2(wide[0]) - 8, sc2(wide[0]), wide.length > 1 ? sc2(wide[1]) : sc2(wide[0]) + 8] : []) : TR.length ? [RXM - 34, RXM - 26, RXM + 34] : [56, 64, 168];
  // the edge pads' rows, drawn first (the seeded draws keep their order; with scene zones the pads are laid after the units, to keep them out of the zones)
  const padYs = []; for (let y2 = 40; y2 < L - 12; y2 += 70 + Math.floor(R() * 11)) padYs.push(y2);
  const layPads = () => padYs.forEach((y2, k) => { if (A.zones.some(z => y2 > z.y0 - 16 && y2 < z.y1 + 16)) return; pad(18, y2, k % 2 === 0 ? 'flak' : 'fuel'); pad(206, y2, k % 2 === 0 ? 'fuel' : 'flak'); });
  if (!scenes) layPads(); /* (without scene zones the pads come first: their slots keep their order) */
  // the units (with scenes: a zone wherever the next one is due, between two units)
  let y = 0, first = true, nextZone = 6 * 64;
  while (y < L - 60) { if (scenes && y >= nextZone && y + 272 <= L - 40) { A.zones.push({ y0: y, y1: y + 271 }); pieces.push({ k: 'zone', y0: y, y1: y + 271 }); y += 272; nextZone = y + 150 + Math.floor(R() * 60); continue; }
    const u = { y0: y };
    if (!first) { // the open stretch: 70 to 150 rows, one or two of its features
      const len = 70 + Math.floor(R() * 81), mid = y + Math.round(len / 2), feats = [], pick = R();
      if (pick < 0.45) feats.push('heli'); else if (pick < 0.7) feats.push('parked'); else if (pick < 0.85) feats.push('heliSide'); else feats.push('crates');
      if (R() < 0.4) feats.push(feats[0] === 'crates' ? 'parked' : 'crates'); if (!TR.length && feats[0] !== 'heli' && feats[0] !== 'heliSide' && R() < 0.45) feats.push('innerPads'); /* (extra pads only beside planes or crates: never on a helipad's ring) */
      for (const f of feats) {
        if (f === 'heli' && len >= 84) { if (RXM !== null) pieces.push({ k: 'heli', x: RXM, y: mid }); }
        else if (f === 'heliSide' && len >= 84) { const sx = R() < 0.5 ? -1 : 1; if (RXM !== null) pieces.push({ k: 'heli', x: RXM + sx * (TR.length || BT.length ? 0 : 38), y: mid }); }
        else if (f === 'parked') for (const x of planeX) slot('parked', x, f === feats[0] ? mid : mid + 24, 8);
        else if (f === 'crates') { if (crateX.length) { const yc = y + 14; slot('crate', crateX[0], yc, 5); slot('drums', crateX[1], yc + 9, 5); slot('crate', crateX[2], yc, 5); } }
        else if (f === 'innerPads') { if (!BT.length) { pad(60, mid - 20, 'fuel'); pad(164, mid + 20, 'flak'); } } }
      u.open = feats; y += len; }
    // the centre line (38 rows) and the roof above it
    const roofs = first ? ['full'] : ['full', 'full', 'short', 'twin', 'none'], roof = first ? 'full' : roofs[Math.floor(R() * roofs.length)];
    const lineLen = 38, hl = roof === 'short' ? 70 + Math.floor(R() * 21) : 110 + Math.floor(R() * 31);
    if (roof === 'none') { if (R() < 0.55) slot('patrol', W / 2, y + 20, 6); y += 40; u.roof = 'none'; A.units.push(u); first = false; continue; }
    if (y + lineLen + hl > L - 4) break;
    if (RXM !== null && !BT.some(c => Math.abs(RXM - c) < 10)) pieces.push({ k: 'line', x: RXM, y0: y, y1: y + lineLen - 1 }); if (R() < 0.55) slot('patrol', W / 2, y + 20, 6);
    const r0 = y + lineLen, r1 = r0 + hl - 1;
    if (BT.length) { /* (a boss's rails: a roof in each strip beside them; short: only the widest; twin: the second one shorter) */ const h2 = roof === 'twin' ? hl - Math.floor(R() * 30) : hl; (roof === 'short' ? wide.slice(0, 1) : spans).forEach((sp, k) => hangar(sp[0], sp[1], r0, k && roof === 'twin' ? r0 + h2 - 1 : r1)); }
    else if (roof === 'twin' && !TR.length) { const h2 = hl - Math.floor(R() * 30); hangar(36, 107, r0, r1); hangar(116, 187, r0, r0 + h2 - 1); }
    else if (roof === 'short') { const w = Math.round((RX1 - RX0) * 0.62), sx = R() < 0.5 ? RX0 : RX1 - w + 1; hangar(sx, sx + w - 1, r0, r1); }
    else hangar(RX0, RX1, r0, r1);
    u.roof = roof; u.y1 = r1; A.units.push(u); y = r1 + 1; first = false; }
  if (scenes) layPads();
  return A;
}
// The forest's and the desert's airfield option: either design by the day (owner: "keep this airfield design as one option but also the other one; either, depending on
// the day"): the generated airfield (addAirfield) or the first one, the Campaign arena's own pieces in new combinations (addArenaField), on the day's own stream; then its end
function pickAirfield(p0, hA, q0, clim, ground) { if (h32(p0.seed | 0, 96700) & 1) addArenaField(p0, hA, null, !!q0.cityArenaScenes, q0.cityArenaBossTracks); else addAirfield(p0, hA, { clim, scenes: !!q0.cityArenaScenes, bossTracks: q0.cityArenaBossTracks }); airfieldEnd(p0, ground); }
// The airfield's end where it meets a level of open country (the forest's and the desert's airfield option): a verge across its first rows in the level's own ground
// (grass, or the desert's sand), the perimeter fence across it (posts and wire, as the coast's wire is drawn), and a gate where the level's road comes in, the road
// running on through it onto the apron. The airfield's own pieces are painted only on its apron, so they stop at the verge; rails run on through gaps in the fence.
function airfieldEnd(plan, ground) {
  const A = plan.arena, W = A.W, Kr = A.K, Br = A.B, L0 = plan.L, xr = Math.round(plan.mx[L0 - 1]), gate = x => Math.abs(x - xr) <= 7;
  // the level's railway, where it reaches the level's end (rails 6 px apart), curves away off the strip's nearer edge over the verge, so it does not run into the airfield
  const ends = []; if (plan.RM) for (let x = 0; x + 6 < W; x++) if (plan.RM[(L0 - 1) * W + x] === 2 && plan.RM[(L0 - 1) * W + x + 6] === 2 && !A.RM[x + 3]) ends.push(x + 3);
  const curves = ends.map(c => { const left = c < W / 2, d = left ? c + 12 : W + 12 - c, Y = Math.max(56, Math.round(d * 2.4)), R = (Y * Y + d * d) / (2 * d); return { c, dir: left ? -1 : 1, d, Y, R }; }); /* (a circular arc of radius R from the level's straight track, tangent to it, leaving the strip at row Y) */
  const VR = Math.max(9, ...curves.map(q => q.Y + 72)), FY = VR + 2, /* (then about a screen's third of the level's dunes before the fence: the track is gone well before the airfield starts) */ RK = new Set([K.ROAD, K.TRACK, K.STREET, K.WALK]), roadK = x => gate(x) && RK.has(plan.K[(L0 - 1) * W + x]) ? plan.K[(L0 - 1) * W + x] : -1, stMap = new Map(), stB = b => { if (b > -2 || !plan.streets[-2 - b]) return -1; if (!stMap.has(b)) { A.streets.push(Object.assign({}, plan.streets[-2 - b], { pts: [], id: A.streets.length })); stMap.set(b, -2 - (A.streets.length - 1)); } return stMap.get(b); }; /* (its street record too: a desert track's dirt and ruts) */ /* (the level's own road, its last row's cross-section, on through the verge and the gate) */
  for (const q of curves) { let u = 0; for (let y = 0; y <= q.Y; y++) { const off = q.R - Math.sqrt(Math.max(0, q.R * q.R - y * y)), xc = q.c + q.dir * off, sl = y / Math.sqrt(Math.max(1e-6, q.R * q.R - y * y)), k = Math.sqrt(1 + sl * sl); if (y) u += k; /* (the level's track in its own make: 9 px of ballast, rails 3 px either side of the centre, sleepers 2 rows in 5, here kept square to the curve: widths across it, the sleepers' spacing along it, in phase with the level's) */
    const sleeper = plan.RM[(L0 - 1 - (((-1 - Math.floor(u)) % 5 + 5) % 5)) * W + q.c] === 3, rl = Math.round(xc - 3 * k), rr = Math.round(xc + 3 * k);
    for (let x = Math.floor(xc - 4.6 * k); x <= Math.ceil(xc + 4.6 * k); x++) { if (x < 0 || x >= W || Math.abs(x - xc) > 4.6 * k) continue; const i = y * W + x; A.RM[i] = x === rl || x === rr ? 2 : sleeper ? 3 : 1; Kr[i] = K.RAIL; Br[i] = -1; } } }
  const GK = new Set([K.WOOD, K.MEADOW, K.FIELD, K.DESERT]), mir = (x, y) => { const yy = L0 - 1 - Math.min(y, L0 - 1), j = yy * W + x; return GK.has(plan.K[j]) ? [plan.K[j], plan.B[j]] : null; }; /* (the verge is the level's own ground going on: its last rows mirrored across the join, woods, meadows and fields as they are; anything else becomes the plain ground) */
  for (let y = 0; y <= FY + 1; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (Kr[i] === K.RAIL) continue; if (roadK(x) >= 0) { const j = (L0 - 1) * W + x; Kr[i] = plan.K[j]; Br[i] = stB(plan.B[j]); } else if (y <= VR || Kr[i] !== K.APRON) { const m = y <= VR ? mir(x, y) : null; Kr[i] = m ? m[0] : ground; Br[i] = m ? m[1] : -1; } }
  if (plan.conifers) { A.conifers = A.conifers || [[], [], []]; for (let c = 0; c < 3; c++) { for (const t of plan.conifers[c]) { if (t.y < L0 - 1 - VR - 6 || t.y >= L0) continue; const ya = L0 - 1 - t.y, xi = Math.round(t.x); if (ya < 0 || ya > VR - 2 || xi < 0 || xi >= W || Kr[ya * W + xi] !== K.WOOD) continue; A.conifers[c].push(Object.assign({}, t, { y: ya })); } A.conifers[c].sort((p2, q2) => p2.y - q2.y || p2.x - q2.x); } } /* (and the trees on them, mirrored with them) */
  // what the airfield built where the verge now lies goes: its buildings (all of each one that reaches into the verge, back to apron beyond it), their targets and the pieces painted there
  const top = FY + 3, gone = new Set(); for (const it of A.items) if (it.y0 <= top) { gone.add(it.id); it.gone = true; for (let y = it.y0; y < it.y0 + it.h; y++) for (let x = it.x0; x < it.x0 + it.w; x++) { if (x < 0 || x >= W || y < 0 || y >= A.L) continue; const i = y * W + x; if (Kr[i] === K.BLDG) { Kr[i] = y <= FY + 1 ? ground : K.APRON; Br[i] = -1; if (A.hgt) A.hgt[i] = 0; } } }
  A.slots = A.slots.filter(q => q.y > top + 6 && !(q.item !== undefined && gone.has(q.item))); A.slots.forEach((q, k) => { q.id = k; });
  A.pieces = A.pieces.filter(q => ['runway', 'taxi', 'road', 'fence'].includes(q.k) && !q.link ? true : !((q.y0 !== undefined ? q.y0 : q.y - 14) <= top));
  for (const q of A.pieces) if (q.k === 'runway' && q.ends && q.ends[0] < top + 34) q.ends = [top + 34, q.ends[1]]; /* (the runway's threshold just past the verge) */
  for (let y = FY + 2; y < FY + 14; y++) for (let x = xr - 4; x <= xr + 4; x++) { const i = y * W + x; if (Kr[i] === K.APRON) { Kr[i] = K.ROAD; Br[i] = -1; } } /* (the road on a little way past the gate) */
  for (const wy of [FY, FY + 2]) { let run = []; for (let x = 0; x < W; x++) { const rail = A.RM[wy * W + x] > 0; if (gate(x) || rail) { if (run.length > 3) A.wires.push(run); run = []; continue; } run.push([x, wy]); } if (run.length > 3) A.wires.push(run); } /* (two strands) */
  for (const x of [xr - 8, xr + 8]) A.obstacles.push({ kind: 'hedgehog', x, y: FY }); /* (the gate's posts) */
  A.units.push({ end: { verge: VR, fence: FY, gate: xr, railCurves: curves.map(q => q.c + (q.dir < 0 ? ' left' : ' right')) } });
}
function addAirfield(plan, h, o) {
  o = o || {}; const clim = o.clim || 'city', WN = clim === 'winter', tracks = o.tracks, bossTracks = o.bossTracks;
  const { W } = plan, L0 = plan.L, L = h, N = W * L, sd = plan.seed | 0; let rk = 0; const R = () => h32(sd, 99900 + rk++) / 4294967296;
  const A = { v: plan.v, seed: plan.seed, preset: plan.preset, P: plan.P, W, L, y0: L0, K: new Uint8Array(N).fill(K.APRON), B: new Int32Array(N).fill(-1), RM: new Uint8Array(N), F: null, hgt: new Float32Array(N),
    U: new Float32Array(L).fill(plan.U[L0 - 1]), D: new Float32Array(L).fill(plan.D[L0 - 1]), mx: new Float32Array(L).fill(plan.mx[L0 - 1]), aw: new Float32Array(L).fill(plan.aw[L0 - 1]),
    streets: [], items: [], trees: [], slots: [], craters: [], fires: [], squares: [], churches: [], parks: [], lots: [], bridges: [], boats: [], tunnels: [], rivers: [], river: null, trainRuns: [], quarters: [], tracks: [],
    stars: [], civic: [], works: [], farms: [], heaps: [], steam: [], basins: [], cranes: [], stacks: [], ships: [], gantries: [], shipLanes: [], subSlots: [], obstacles: [], wires: [], barrels: [], beachSlots: [], parcels: [],
    coast: null, oldTown: null, harbour: null, railway: null, station: null, yard: null, airbase: null, forest: null, perimeter: null, port: null, fleetArea: null, stage: {}, uAt: plan.uAt,
    conifers: [[], [], []], pieces: [], units: [], zones: [], arenaTracks: [], isArena: true, snowA: WN, airW: true, clim };
  plan.arena = A; plan.arenaField = A; const Kr = A.K, Br = A.B, RM = A.RM, TR = A.arenaTracks, pieces = A.pieces, idx = (x, y) => y * W + x, inB = (x, y) => x >= 0 && x < W && y >= 0 && y < L;
  // the yard's tracks run on: in the town, from where the perimeter stopped them to its end; in the arena, its whole length (as the town's last three rows of rail mask)
  const pm = plan.perimeter; if (tracks && tracks.length && pm) { const Lt = pm.y0, src = y => Lt - 3 + ((((y - Lt) % 3) + 3) % 3), TK = plan.K, TB = plan.B, TRM = plan.RM;
    for (const tx of tracks) { const st = pm.stops.find(b => Math.abs((b.x0 + b.x1) / 2 - tx) <= 4); if (!st) continue; pm.stops.splice(pm.stops.indexOf(st), 1); TR.push(tx);
      const a = st.x0 + 1, b = st.x1 - 1;
      for (let y = st.y - 1; y < L0 + L; y++) { const sy = src(y); for (let xx = a - 2; xx <= b + 2; xx++) { if (xx < 0 || xx >= W) continue; const m = TRM[sy * W + xx]; if (!m || m > 3) continue;
        if (y < L0) { const i = y * W + xx; TRM[i] = m; if (TK[i] !== K.ROAD) { TK[i] = K.RAIL; TB[i] = -1; } } else { const i = (y - L0) * W + xx; RM[i] = m; Kr[i] = K.RAIL; Br[i] = -1; } } } }
    pm.railGaps = TR.slice(); plan.bufs = null; }
  // a boss's own rails: the town's track look (rails 3 px either side of the centre, sleepers every third row, ballast 6 px either side), from row 16 to the end
  const BT = (bossTracks || []).slice(); A.bossTracks = BT;
  for (const c of BT) for (let y = 16; y < L; y++) for (let x = c - 6; x <= c + 6; x++) { if (!inB(x, y)) continue; const i = y * W + x, m = (x === c - 3 || x === c + 3) ? 2 : (y % 3 === 0 && Math.abs(x - c) <= 5) ? 3 : 1; RM[i] = m; Kr[i] = K.RAIL; Br[i] = -1; }
  const rails = TR.concat(BT), clear = (x0, x1, m) => rails.every(c => c < x0 - m || c > x1 + m), okX = (x, hw) => clear(x - hw, x + hw, 9);
  // the runway's side: the day's own, unless a rail runs where it would lie
  let side = R() < 0.5 ? -1 : 1; if (!clear(side < 0 ? 6 : W - 38, side < 0 ? 37 : W - 7, 9)) side = -side; A.runwaySide = side;
  const X = x => side < 0 ? x : W - 1 - x, XR = (a, b) => { const p = X(a), q = X(b); return [Math.min(p, q), Math.max(p, q)]; }, clearU = (a, b, m) => { const [x0, x1] = XR(a, b); return clear(x0, x1, m); };
  const slot = (kind, x, y, r) => { if (y < 2 || y >= L - 2 || !okX(x, r)) return null; const c = { kind, on: 'arena', x: Math.round(x), y: Math.round(y), r, id: A.slots.length, arena: true }; A.slots.push(c); return c; };
  const fill = (x0, x1, y0, y1, k) => { for (let y = Math.max(0, y0); y <= Math.min(L - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) { const i = idx(x, y); if (Kr[i] === K.RAIL) continue; Kr[i] = k; Br[i] = -1; } };
  const addItem = it => { it.id = A.items.length; it.seed = h32(sd, 99950 + it.id); it.dmg = 0; A.items.push(it); for (let y = it.y0; y < it.y0 + it.h; y++) for (let x = it.x0; x < it.x0 + it.w; x++) if (inB(x, y)) { Kr[idx(x, y)] = K.BLDG; Br[idx(x, y)] = it.id; } return it; };
  const bld = (label, a, b, y0, hh2, st, roof, part) => { const [x0, x1] = XR(a, b); if (!clear(x0, x1, 9)) return null; return addItem(Object.assign({ t: 'works', label, x0, y0, w: x1 - x0 + 1, h: hh2, ori: x1 - x0 + 1 >= hh2 ? 'h' : 'v', style: st, roof }, part ? { part } : null)); };
  // the taxiway: 14 px wide, from 48 px in, moved out past a rail
  let u0 = 48; while (u0 < 120 && !clearU(u0, u0 + 13, 9)) u0++; const uA = u0 + 14; A.taxiU = u0;
  // the long strips: the outer edge, the runway, the verge, the taxiway; the service road, the fence, the outer edge on the other side
  { const [a0, a1] = XR(0, 5), [v0, v1] = XR(38, u0 - 1), [f0, f1] = XR(216, 223); fill(a0, a1, 0, L - 1, K.MEADOW); fill(v0, v1, 0, L - 1, K.MEADOW); fill(f0, f1, 0, L - 1, K.MEADOW);
    const [r0, r1] = XR(6, 37), [t0, t1] = XR(u0, u0 + 13), [s0, s1] = XR(206, 212); pieces.push({ k: 'runway', x0: r0, x1: r1, y0: 0, y1: L - 1, ends: [70, L - 60] }, { k: 'taxi', x0: t0, x1: t1, y0: 0, y1: L - 1 }, { k: 'road', x0: s0, x1: s1, y0: 0, y1: L - 1 }, { k: 'fence', x0: X(214), x1: X(214), y0: 0, y1: L - 1 });
    if (WN) { for (let gy = 0; gy < L; gy += 6) for (let gx = f0; gx <= f1; gx += 6) { const x = gx + Math.floor(hh(gx + 3, gy + sd) * 6), y = gy + Math.floor(hh(gy + sd, gx) * 6); if (x < f0 + 1 || x > f1 - 1 || y >= L || hh(x * 5, y * 3 + sd) > 0.45) continue; const r = 2 + ((hh(x * 7, y) * 2) | 0); A.conifers[r <= 2 ? 0 : 1].push({ x, y, r, sp: 0, lean: 0, rot: hh(x, y * 3) * 6.283, n: 6 }); }
      for (const cls of A.conifers) cls.sort((p, q) => p.y - q.y || p.x - q.x); } }
  // the taxiway's links over the verge to the runway
  const link = y => { const [a, b] = XR(38, u0 - 1); pieces.push({ k: 'taxi', x0: a, x1: b, y0: y - 7, y1: y + 7, link: true }); fill(a, b, y - 7, y + 7, K.APRON); };
  // a group of arched hangars: across the spans of the apron and the buildings' strip that no rail crosses, two or three to a wide span
  const spans = []; { let a = null; for (let u = uA + 8; u <= 206; u++) { const free = u <= 205 && clearU(u, u, 12); if (free && a === null) a = u; if (!free && a !== null) { if (u - a >= 34) spans.push([a, u - 1]); a = null; } } }
  const hangars = (y, hgt, many) => { for (const [s0, s1] of spans) { const sw = s1 - s0 + 1, n = Math.max(1, Math.min(many ? 3 : 2, Math.floor((sw + 6) / 46))), w = Math.floor((sw - (n - 1) * 6) / n);
    for (let k = 0; k < n; k++) { const a = s0 + k * (w + 6), [x0, x1] = XR(a, a + w - 1); pieces.push({ k: 'hangar', x0, x1, y0: y, y1: y + hgt - 1, bay: true }); fill(x0, x1, y, y + hgt - 1, K.AROOF); const c = slot('hangar', (x0 + x1) / 2, y + hgt / 2, 0); if (c) { c.w = x1 - x0 + 1; c.h = hgt; } } } };
  const stand = (u, y) => { if (!okX(X(u), 12)) return; pieces.push({ k: 'stand', x: X(u), y, y0: y - 13, y1: y + 13, tx: X(u0 + 14) }); slot('parked', X(u), y, 8); };
  const hpad = (u, y) => { if (okX(X(u), 12)) pieces.push({ k: 'hpad', x: X(u), y, y0: y - 13, y1: y + 13 }); };
  const kinds = ['hangars', 'jets', 'tower', 'supply', 'jets', 'hangars', 'helis', 'flak']; let y = 26, first = true, last = '', nextZone = 6 * 64;
  while (y < L - 70) {
    if (o.scenes && y >= nextZone && y + 272 <= L - 40) { A.zones.push({ y0: y, y1: y + 271 }); pieces.push({ k: 'zone', y0: y, y1: y + 271 }); y += 272; nextZone = y + 150 + Math.floor(R() * 60); continue; } /* (a scene zone: no block in it) */
    let t = first ? 'hangars' : kinds[Math.floor(R() * kinds.length)]; if (t === last) t = t === 'jets' ? 'supply' : 'jets'; last = t; first = false; const u = { t, y0: y };
    if (t === 'hangars') { const many = R() < 0.5, hgt = 52 + Math.floor(R() * 24); hangars(y + 18, hgt, many); if (R() < 0.6) stand(uA + 32, y + 8); for (const [dx, dy, kd] of [[0, 0, 'crate'], [8, 0, 'crate'], [4, 9, 'drums']]) slot(kd, X(176 + dx), y + 6 + dy, 5); y += 18 + hgt + 22; }
    else if (t === 'jets') { const y1 = y + 20; for (let k = 0, uu = uA + 18; k < 4 && uu <= 155; k++, uu += 25) stand(uu, y1); link(y1); if (R() < 0.25) slot('ftruck', X(166), y1 + 4, 6); bld('Hangar shed', 172, 200, y + 4, 26, 'flat', 3); y += 48; }
    else if (t === 'tower') { const ty = y + 14; bld('Terminal', 166, 202, ty, 22, 'flat', 3); slot('tower', X(150), ty + 10, 8); slot('radar', X(120), ty + 34, 8); slot('sam', X(Math.max(90, uA + 14)), ty + 12, 10); slot('patrol', W / 2, ty + 46, 0); y += 66; }
    else if (t === 'helis') { const hy = y + 18; hpad(Math.max(84, uA + 20), hy); hpad(Math.max(120, uA + 56), hy); if (R() < 0.6) hpad(156, hy); bld('Crew hut', 180, 198, y + 8, 12, 'gable', 1); slot('crate', X(186), hy + 14, 5); slot('drums', X(194), hy + 14, 5); y += 46; }
    else if (t === 'supply') { const sy = y + 6; for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) { if (R() < 0.5) bld('Tent', 168 + c * 18, 182 + c * 18, sy + r * 14, 10, 'gable', 6, 'tent'); else bld('Container stack', 168 + c * 18, 182 + c * 18, sy + r * 14, 8, 'flat', 2); }
      for (let k = 0; k < 2; k++) slot('ftruck', X(132), sy + 4 + k * 20, 6); for (const [dx, dy, kd] of [[0, 0, 'crate'], [8, 0, 'crate'], [0, 8, 'crate'], [8, 8, 'drums']]) slot(kd, X(Math.max(84, uA + 6) + dx), sy + 6 + dy, 5); slot('fuel', X(104), sy + 30, 7); slot('fuel', X(Math.max(86, uA + 8)), sy + 34, 7); y += 52; }
    else { const fy = y + 14; slot('flak', X(Math.max(76, uA + 10)), fy, 6); slot('flak', X(150), fy, 6); if (R() < 0.5) slot('aatower', X(112), fy + 2, 8); link(fy); y += 40; }
    u.y1 = y - 1; A.units.push(u); y += 10 + Math.floor(R() * 20); }
  return A;
}
function addYardArena(plan, h) {
  const { W } = plan, L0 = plan.L, sd = plan.seed | 0, N = W * h; let rk = 0; const R = () => h32(sd, 98300 + rk++) / 4294967296;
  const A = { v: plan.v, seed: plan.seed, preset: plan.preset, P: plan.P, W, L: h, y0: L0, K: new Uint8Array(N).fill(K.RYARD), B: new Int32Array(N).fill(-1), RM: new Uint8Array(N), F: null,
    U: new Float32Array(h), D: new Float32Array(h), mx: new Float32Array(h).fill(plan.mx[L0 - 1]), aw: new Float32Array(h).fill(plan.aw[L0 - 1]),
    streets: [], items: [], trees: [], slots: [], craters: [], fires: [], squares: [], churches: [], parks: [], lots: [], bridges: [], boats: [], tunnels: [], rivers: [], river: null, trainRuns: [], quarters: [], tracks: [],
    stars: [], civic: [], works: [], farms: [], heaps: [], steam: [], basins: [], cranes: [], stacks: [], ships: [], gantries: [], shipLanes: [], subSlots: [], obstacles: [], wires: [], barrels: [], beachSlots: [], parcels: [],
    coast: null, oldTown: null, harbour: null, railway: null, station: null, yard: null, airbase: null, forest: null, perimeter: null, port: null, fleetArea: null, stage: {}, uAt: plan.uAt,
    pieces: [], arenaTracks: [], units: [], zones: [], isArena: true, yardA: true };
  plan.arena = A; plan.arenaField = A;
  const PLATS = [[1, 5], [0, 5], [1, 6], [0, 6], [0, 1, 5], [1, 5, 6], [0, 1, 6], [0, 5, 6]], plats = PLATS[Math.floor(R() * PLATS.length)].slice();
  const gantP = [160, 200, 240][Math.floor(R() * 3)], seq = [[3, 2], [2, 3], [3, 4], [4, 3], [5, 4], [4, 5]];
  for (let i = seq.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [seq[i], seq[j]] = [seq[j], seq[i]]; }
  A.yardLayout = { plats, gantP, seq }; /* (not .yard: that is a town's marshalling yard, which the painter dresses with wagons) */
  return A;
}
// The desert's boss arena (params.cityArena with params.cityArenaStyle 'desert'; the Daily Sortie's desert kit, owner: variations of the desert's own boss area, not
// the city's graphics): its own small plan after the level, in the Campaign's desert boss ground's own kinds, which the host paints with its own colours
// (opts.arenaPix: the theme's scrub, its sand, its dirt track; the rails in its rail look) and dresses with its own detail pass (palms, bushes, scars). The day's own
// layout: the level's sand easing into the scrub over the first 100 to 260 rows; one to three sand fields further on; the dirt track (one, a fork that splits and
// meets again, or none) going on from the level's road; the rail going on at x 18 from the level's railway (or a boss's own rails instead: bossTracks); two to
// four gun positions (a bunker and flak, slots marked arena); scene zones (scenes) for the land endings, as the city's. arena.track[y], arena.track2[y]: the
// tracks' centres (NaN where none).
function addDesertArena(plan, h, o) {
  const { W } = plan, L0 = plan.L, sd = plan.seed | 0, N = W * h; let rk = 0; const R = () => h32(sd, 98900 + rk++) / 4294967296;
  const A = { v: plan.v, seed: plan.seed, preset: plan.preset, P: plan.P, W, L: h, y0: L0, K: new Uint8Array(N).fill(K.MEADOW), B: new Int32Array(N).fill(-1), RM: new Uint8Array(N), F: null,
    U: new Float32Array(h), D: new Float32Array(h), mx: new Float32Array(h).fill(plan.mx[L0 - 1]), aw: new Float32Array(h).fill(plan.aw[L0 - 1]),
    streets: [], items: [], trees: [], slots: [], craters: [], fires: [], squares: [], churches: [], parks: [], lots: [], bridges: [], boats: [], tunnels: [], rivers: [], river: null, trainRuns: [], quarters: [], tracks: [],
    stars: [], civic: [], works: [], farms: [], heaps: [], steam: [], basins: [], cranes: [], stacks: [], ships: [], gantries: [], shipLanes: [], subSlots: [], obstacles: [], wires: [], barrels: [], beachSlots: [], parcels: [],
    coast: null, oldTown: null, harbour: null, railway: null, station: null, yard: null, airbase: null, forest: null, perimeter: null, port: null, fleetArea: null, stage: {}, uAt: plan.uAt,
    pieces: [], arenaTracks: [], units: [], zones: [], isArena: true, desertA: true };
  plan.arena = A; plan.arenaField = A;
  const Kr = A.K, RM = A.RM, L = h, at = (x, y) => y * W + x;
  const nk = h32(sd, 98990), BT = (o.bossTracks || []).slice(), sceneZ = !!o.scenes;
  // the sand: the level's sand eases into the scrub (a dithered edge that climbs over lead rows), and sand fields further on
  const lead = 100 + Math.floor(R() * 161), nF = 1 + Math.floor(R() * 3), fields = [];
  for (let k = 0; k < nF; k++) fields.push({ x: 30 + R() * (W - 60), y: lead + 200 + R() * (L - lead - 400), rx: 30 + R() * 50, ry: 50 + R() * 110 });
  const grid = (tag, fx, fy) => { const nx = Math.ceil(W * fx) + 2, ny = Math.ceil(L * fy) + 2, g = new Float32Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) g[j * nx + i] = h32(tag, i * 7919 + j * 104729) / 4294967296; /* (each lattice value once) */
    return (x, y) => { const X = x * fx, Y = y * fy, xi = Math.floor(X), yi = Math.floor(Y), u0 = X - xi, v0 = Y - yi, u = u0 * u0 * (3 - 2 * u0), v = v0 * v0 * (3 - 2 * v0), i = yi * nx + xi, a = g[i], b = g[i + 1], c = g[i + nx], d = g[i + nx + 1]; return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }; };
  const g1 = grid(nk, 0.06, 0.05), g2 = grid(nk + 1, 0.2, 0.2), nz = (x, y) => g1(x, y) * 0.7 + g2(x, y) * 0.3; /* (the noise only where sand can be: the lead rows and the fields' boxes) */
  for (let y = 0; y < Math.min(L, lead); y++) for (let x = 0; x < W; x++) if (nz(x, y) > y / lead) Kr[at(x, y)] = K.DESERT;
  for (const f of fields) for (let y = Math.max(0, Math.floor(f.y - f.ry * 1.25)); y <= Math.min(L - 1, Math.ceil(f.y + f.ry * 1.25)); y++) for (let x = Math.max(0, Math.floor(f.x - f.rx * 1.25)); x <= Math.min(W - 1, Math.ceil(f.x + f.rx * 1.25)); x++) {
    const e = ((x - f.x) / f.rx) ** 2 + ((y - f.y) / f.ry) ** 2; if (e < 1.5 && e < 1 + (nz(x, y) - 0.5) * 0.9) Kr[at(x, y)] = K.DESERT; }
  // the rails: a boss's own, or the level's railway going on at x 18 (when it reaches the level's end there)
  const lastRails = []; for (let x = 0; x < W; x++) if (plan.RM && plan.RM[(L0 - 1) * W + x] === 2) lastRails.push(x);
  const rails = BT.concat(lastRails.includes(15) && lastRails.includes(21) && !BT.some(c => Math.abs(c - 18) < 16) ? [18] : []); /* (the level's railway goes on beside a boss's own rails) */
  for (const c of rails) for (let y = BT.includes(c) ? 16 : 0; y < L; y++) for (let x = c - 4; x <= c + 4; x++) { if (x < 0 || x >= W) continue; const i = at(x, y), m = (x === c - 3 || x === c + 3) ? 2 : (y % 5 < 2 && Math.abs(x - c) <= 4) ? 3 : 1; RM[i] = m; Kr[i] = K.RAIL; }
  A.rails = rails;
  // the dirt track: from the level's road, wandering as the Campaign's; a fork that parts and meets again; or none
  const tkind = R(), x0 = plan.mx[L0 - 1], ph = R() * 6.283, ph2 = R() * 6.283, a1 = 14 + R() * 26, a2 = 6 + R() * 10, f1 = 0.004 + R() * 0.004, f2 = 0.013 + R() * 0.008;
  const clear = x => !rails.some(c => Math.abs(x - c) < 16), track = A.track = new Float32Array(L).fill(NaN), track2 = A.track2 = new Float32Array(L).fill(NaN);
  // the track keeps to the widest strip clear of the rails (16 px either side of each), its swing no wider than the strip
  const lo0 = rails.some(c => c < 40) ? 40 : 24, hi0 = W - 24, bands = []; { let a = null; for (let x = lo0; x <= hi0 + 1; x++) { const ok = x <= hi0 && clear(x); if (ok && a === null) a = x; if (!ok && a !== null) { bands.push([a, x - 1]); a = null; } } }
  const own = bands.find(b => x0 >= b[0] && x0 <= b[1] && b[1] - b[0] >= 40), band = own || bands.sort((p2, q2) => (q2[1] - q2[0]) - (p2[1] - p2[0]))[0] || [lo0, hi0], /* (the strip the level's road ends in, when it is wide enough: no jump at the join) */ mid = BT.length ? (band[0] + band[1]) / 2 : rails.includes(18) ? 120 : 112, half = (band[1] - band[0]) / 2, sw = Math.min(1, Math.max(0, half - 8) / (a1 + a2));
  const keep = x => Math.max(band[0] + 4, Math.min(band[1] - 4, x));
  if (tkind < 0.85) for (let y = 0; y < L; y++) { const t = Math.min(1, y / 160), s3 = t * t * (3 - 2 * t), want = keep(mid + (a1 * Math.sin(y * f1 + ph) + a2 * Math.sin(y * f2 + ph2)) * sw); track[y] = Math.max(24, Math.min(W - 24, x0 + (want - x0) * s3)); } /* (it eases from the level's road into its strip over 160 rows, crossing a boss's rail there if it must: a level crossing) */
  if (tkind < 0.3) { const y1 = 300 + Math.floor(R() * (L - 900)), y2 = y1 + 300 + Math.floor(R() * 300), side = R() < 0.5 ? -1 : 1; // the fork: a second track parts, runs 30 to 60 px off, and meets the first again
    for (let y = y1; y <= y2 && y < L; y++) { const u = (y - y1) / (y2 - y1), off = side * (30 + 30 * Math.sin(Math.PI * u)) * Math.sin(Math.PI * u); const x = keep(track[y] + off); if (clear(x) && !isNaN(track[y])) track2[y] = x; } }
  for (let y = 0; y < L; y++) for (const T of [track, track2]) { const c = T[y]; if (isNaN(c)) continue; for (let x = Math.floor(c - 6); x <= Math.ceil(c + 6); x++) { if (x < 0 || x >= W) continue; const i = at(x, y); if (Kr[i] !== K.RAIL && Math.abs(x - c) < 6) Kr[i] = K.ROAD; } }
  for (let y = 0; y < L; y++) if (!isNaN(track[y])) A.mx[y] = track[y];
  // scene zones for a land ending (as the city's: one about every seven chunks from the sixth, 272 rows, no guns in them)
  if (sceneZ) for (let y = 6 * 64; y + 272 <= L - 40; y += 272 + 150 + Math.floor(R() * 60)) { A.zones.push({ y0: y, y1: y + 271 }); A.pieces.push({ k: 'zone', y0: y, y1: y + 271 }); }
  const inZone = y => A.zones.some(z => y > z.y0 - 20 && y < z.y1 + 20);
  // gun positions: a bunker by the track and a flak gun or two beside it, on scrub, clear of the rails and the zones
  const nG = 2 + Math.floor(R() * 3);
  for (let k = 0; k < nG; k++) { const y = Math.round(lead + 120 + (k + 0.2 + R() * 0.6) * (L - lead - 240) / nG); if (inZone(y)) continue; const tx = isNaN(track[y]) ? 112 : track[y], sx = R() < 0.5 ? -1 : 1;
    const bx = Math.round(tx + sx * (24 + R() * 20)); if (bx > 20 && bx < W - 20 && clear(bx)) A.slots.push({ kind: 'bunker', on: 'arena', x: bx, y, r: 6, id: A.slots.length, arena: true });
    for (let j = 0; j < 1 + (R() < 0.5 ? 1 : 0); j++) { const fx = Math.round(tx - sx * (30 + R() * 40)), fy = y + Math.round((R() - 0.5) * 60); if (fx > 20 && fx < W - 20 && clear(fx) && !inZone(fy)) A.slots.push({ kind: 'flak', on: 'arena', x: fx, y: fy, r: 8, id: A.slots.length, arena: true }); } }
  A.units.push({ lead, fields: nF, track: tkind < 0.3 ? 'fork' : tkind < 0.85 ? 'one' : 'none', guns: nG });
  return A;
}
// The forest's boss arena (params.cityArena with params.cityArenaStyle 'forest'; the Daily Sortie's forest kit, owner: variations of the forest's own Campaign boss
// area, the castle ground, not the city's graphics): its own small plan after the level, in that ground's own kinds, which the host paints with its own colours
// (opts.arenaPix: the castle ground's grass with its flowers, the woods' floor, the castle's fields, its cobbled road; the rails in their rail look) and dresses with its
// own detail pass (the trees, the scars, the farms). The day's own layout: the level's forest patches running on and thinning out over the first 90 to 200 rows; the
// edge of the woods along one side, both or neither, deep or shallow, sometimes closing in round the road (a forest gate); copses in the meadow; the castle's cobbled
// road going on from the level's road, straight or winding, widening as the Campaign's over its first 70 rows; one to three of the castle's fields beside it; up to
// two farms (pieces: the host draws its farm there), each with a lane to the road; two to four gun positions (a bunker and flak, slots marked arena); a boss's own
// rails (bossTracks), and scene zones (scenes) for the land endings, as the city's and the desert's. arena.track[y]: the road's centre, arena.rw[y]: its half width.
function addForestArena(plan, h, o) {
  const { W } = plan, L0 = plan.L, sd = plan.seed | 0, N = W * h; let rk = 0; const R = () => h32(sd, 96900 + rk++) / 4294967296;
  const A = { v: plan.v, seed: plan.seed, preset: plan.preset, P: plan.P, W, L: h, y0: L0, K: new Uint8Array(N).fill(K.MEADOW), B: new Int32Array(N).fill(-1), RM: new Uint8Array(N), F: null,
    U: new Float32Array(h), D: new Float32Array(h), mx: new Float32Array(h).fill(plan.mx[L0 - 1]), aw: new Float32Array(h).fill(plan.aw[L0 - 1]),
    streets: [], items: [], trees: [], slots: [], craters: [], fires: [], squares: [], churches: [], parks: [], lots: [], bridges: [], boats: [], tunnels: [], rivers: [], river: null, trainRuns: [], quarters: [], tracks: [],
    stars: [], civic: [], works: [], farms: [], heaps: [], steam: [], basins: [], cranes: [], stacks: [], ships: [], gantries: [], shipLanes: [], subSlots: [], obstacles: [], wires: [], barrels: [], beachSlots: [], parcels: [],
    coast: null, oldTown: null, harbour: null, railway: null, station: null, yard: null, airbase: null, forest: null, perimeter: null, port: null, fleetArea: null, stage: {}, uAt: plan.uAt,
    pieces: [], arenaTracks: [], units: [], zones: [], pits: [], nets: [], cliffs: null, isArena: true, forestA: true };
  plan.arena = A; plan.arenaField = A;
  const Kr = A.K, RM = A.RM, L = h, at = (x, y) => y * W + x, nk = h32(sd, 96990), BT = (o.bossTracks || []).slice(), sceneZ = !!o.scenes;
  const grid = (tag, fx, fy) => { const nx = Math.ceil(W * fx) + 2, ny = Math.ceil(L * fy) + 2, g = new Float32Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) g[j * nx + i] = h32(tag, i * 7919 + j * 104729) / 4294967296; /* (each lattice value once) */
    return (x, y) => { const X = x * fx, Y = y * fy, xi = Math.floor(X), yi = Math.floor(Y), u0 = X - xi, v0 = Y - yi, u = u0 * u0 * (3 - 2 * u0), v = v0 * v0 * (3 - 2 * v0), i = yi * nx + xi, a = g[i], b = g[i + 1], c = g[i + nx], d = g[i + nx + 1]; return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }; };
  const g1 = grid(nk, 0.07, 0.06), g2 = grid(nk + 1, 0.22, 0.22), nz = (x, y) => g1(x, y) * 0.7 + g2(x, y) * 0.3, n1 = (tag, t) => { const i = Math.floor(t), f = t - i, a = h32(tag, i) / 4294967296, b = h32(tag, i + 1) / 4294967296; return a + (b - a) * f * f * (3 - 2 * f); };
  // the rails: a boss's own (from row 16, as the desert's), or the level's railway going on where it reaches the level's end
  const lastRails = []; for (let x = 0; x < W; x++) if (plan.RM && plan.RM[(L0 - 1) * W + x] === 2) lastRails.push(x);
  const goOn = []; for (const r of lastRails) if (lastRails.includes(r + 6) && !BT.some(c => Math.abs(c - (r + 3)) < 16)) goOn.push(r + 3);
  const rails = BT.concat(goOn), clear = (x, m) => !rails.some(c => Math.abs(x - c) < m);
  // the day's forest feature (o.feature, the composer's: burnt, fortified, logging, water, strip, cutting), drawn on its own hash stream so the rest of the layout is the
  // same with or without it; its ground in the level's own kinds (Br not -1: the level generator's painter, the forest's palette), its trees and dressing the host's
  let fk = 0; const RF = () => h32(sd, 95900 + fk++) / 4294967296, FE = o.feature || null, FX = A.feature = { kind: FE, built: false };
  const strip = FE === 'strip' ? (() => { const s = RF() < 0.5 ? 0 : 1; return { s, x: s ? W - 46 : 46 }; })() : null; /* (the hidden airstrip: 26 px of turf along one side; the road keeps 39 px from its axis) */
  // the road: the castle's cobbled road, going on from the level's road (x0) and widening over 70 rows from the level's width to the castle road's 13; straight on, or
  // winding within the widest strip clear of the rails (a level crossing where it must cross one while it eases in)
  const x0 = plan.mx[L0 - 1], rkind = R(), ph = R() * 6.283, ph2 = R() * 6.283, a1 = 12 + R() * 30, a2 = 4 + R() * 8, f1 = 0.003 + R() * 0.004, f2 = 0.011 + R() * 0.008;
  const lo0 = 34, hi0 = W - 34, bands = []; { let a = null; for (let x = lo0; x <= hi0 + 1; x++) { const ok = x <= hi0 && clear(x, 24) && (!strip || Math.abs(x - strip.x) > 39); if (ok && a === null) a = x; if (!ok && a !== null) { bands.push([a, x - 1]); a = null; } } }
  const own = bands.find(b => x0 >= b[0] && x0 <= b[1] && b[1] - b[0] >= 40), band = own || bands.slice().sort((p2, q2) => (q2[1] - q2[0]) - (p2[1] - p2[0]))[0] || [lo0, hi0];
  const mid = own && !rails.length ? x0 : (band[0] + band[1]) / 2, half = (band[1] - band[0]) / 2, sw = rkind < 0.3 && own && !rails.length ? 0 : Math.min(1, Math.max(0, half - 4) / (a1 + a2));
  const track = A.track = new Float32Array(L), rw = A.rw = new Float32Array(L), hw0 = Math.max(3, Math.min(6, (plan.aw[L0 - 1] || 9) / 2));
  for (let y = 0; y < L; y++) { const t = Math.min(1, y / 180), s3 = t * t * (3 - 2 * t), want = Math.max(band[0] + 2, Math.min(band[1] - 2, mid + (a1 * Math.sin(y * f1 + ph) + a2 * Math.sin(y * f2 + ph2)) * sw)); track[y] = x0 + (want - x0) * s3;
    const u = Math.min(1, y / 70); rw[y] = hw0 + (13 - hw0) * u * u * (3 - 2 * u); A.mx[y] = track[y]; }
  const roadD = (x, y) => Math.abs(x - track[Math.max(0, Math.min(L - 1, y | 0))]) - rw[Math.max(0, Math.min(L - 1, y | 0))]; /* (from the road's edge; negative on it) */
  // scene zones for a land ending (as the city's and the desert's: one about every seven chunks from the sixth, 272 rows); they stay open meadow
  if (sceneZ) for (let y = 6 * 64; y + 272 <= L - 40; y += 272 + 150 + Math.floor(R() * 60)) { A.zones.push({ y0: y, y1: y + 271 }); A.pieces.push({ k: 'zone', y0: y, y1: y + 271 }); }
  const inZone = (y, m = 20) => A.zones.some(z => y > z.y0 - m && y < z.y1 + m);
  // the woods: the level's own forest patches go on and thin out over the lead rows, as the desert's sand does
  const lead = 90 + Math.floor(R() * 111);
  const wr = new Float32Array(W); for (let x = 0; x < W; x++) { let n = 0; for (let d = -6; d <= 6; d++) { let w = 0; for (let r = 1; r <= 6; r++) if (x + d >= 0 && x + d < W && plan.K[(L0 - r) * W + x + d] === K.WOOD) w = 1; n += w; } wr[x] = n / 13; } /* (the share of woods about each column: the patches' sides fray too) */
  for (let x = 0; x < W; x++) { if (wr[x] === 0) continue; for (let y = 0; y < Math.min(L, lead); y++) if (nz(x, y) * 0.9 + (wr[x] - 0.5) * 0.7 > y / lead && roadD(x, y) > 3) { Kr[at(x, y)] = K.WOOD; if (y < lead * (0.45 + 0.4 * nz(x + 50, y + 30))) A.B[at(x, y)] = -2; } } /* (B -2: the part nearest the join in the level's own look, its floor and its conifers (see the end); further in, the castle ground's) */
  // the edge of the woods: along each side a belt whose depth swells and shrinks (a side may have none), and sometimes a forest gate, where both close in round the road
  const side = [0, 1].map(s => { const q = R(); return { d: q < 0.25 ? 0 : q < 0.6 ? 26 + R() * 18 : 46 + R() * 34, f: 0.004 + R() * 0.006, tag: nk + 10 + s }; }); /* (at least about 20 px where it is: the detail pass plants its trees only inside 12 px of woods) */
  if (FE === 'fortified') { const s = side[0].d >= side[1].d ? 0 : 1; FX.side = s; if (side[s].d < 30) side[s].d = 30 + RF() * 14; } /* (the fortified edge needs woods to dig in along) */
  const gate = R() < 0.4 ? (() => { const y1 = lead + 300 + Math.floor(R() * (L - lead - 900)); return { y1, y2: y1 + 200 + Math.floor(R() * 160) }; })() : null;
  for (let y = Math.max(0, lead - 60); y < L; y++) { const c = track[y], g = gate && y > gate.y1 - 80 && y < gate.y2 + 80 ? Math.min(1, (y - (gate.y1 - 80)) / 80, ((gate.y2 + 80) - y) / 80) : 0, ein = Math.min(1, (y - (lead - 60)) / 120);
    for (let s = 0; s < 2; s++) { const S = side[s], dep = (S.d * (0.5 + 0.5 * n1(S.tag, y * S.f)) * ein) * (inZone(y, 40) ? 0.4 : 1), room = s ? W - c - rw[y] - 30 : c - rw[y] - 30, gd = g ? g * room : 0, D = Math.min(Math.max(dep, gd), room);
      if (D < 2) continue; for (let k = 0; k < D + 8; k++) { const x = s ? W - 1 - k : k, e = (nz(x, y) - 0.5) * 16; if (k < D + e && roadD(x, y) > 4 && clear(x, 12)) Kr[at(x, y)] = K.WOOD; } } }
  // copses in the meadow, clear of the road, the rails and the zones
  const nC = 1 + Math.floor(R() * 4); for (let k = 0; k < nC; k++) { const cy = lead + 120 + R() * (L - lead - 240), rx = 11 + R() * 13, ry = 13 + R() * 18, sd2 = R() < 0.5 ? -1 : 1, cx = track[cy | 0] + sd2 * (rw[cy | 0] + 22 + rx + R() * 40);
    if (cx < rx + 4 || cx > W - rx - 4 || inZone(cy, ry + 20)) continue; for (let y = Math.max(0, Math.floor(cy - ry * 1.3)); y <= Math.min(L - 1, Math.ceil(cy + ry * 1.3)); y++) for (let x = Math.max(0, Math.floor(cx - rx * 1.3)); x <= Math.min(W - 1, Math.ceil(cx + rx * 1.3)); x++) {
      const e = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2; if (e < 1 + (nz(x, y) - 0.5) * 0.9 && roadD(x, y) > 6 && clear(x, 12)) Kr[at(x, y)] = K.WOOD; } }
  // the feature, before the farms and fields (which keep clear of its box)
  const boxes = [], setK = (x, y, k, b) => { if (x >= 0 && x < W && y >= 0 && y < L) { const i = at(x, y); Kr[i] = k; A.B[i] = b; } }, isK = (x, y, k) => x >= 0 && x < W && y >= 0 && y < L && Kr[at(x, y)] === k;
  const span = (n, a, b) => { for (let t = 0; t < 14; t++) { const y = Math.round(t < 10 ? a + RF() * Math.max(0, b - a) : a + (t - 10) * 60); if (y >= 20 && y + n < L - 40 && !A.zones.some(z => y < z.y1 + 24 && y + n > z.y0 - 24)) return y; } return -1; };
  const fa = lead + 20, fb = lead + 220, sceneN = A.zones.length ? A.zones[0].y0 - 24 - fa : 1e9; /* (where every fight sees it: the screen holds on rows 31 to 361 for some bosses; before the first zone on a land ending's day) */
  const slotF = (kind, x, y, r) => A.slots.push({ kind, on: 'arena', x: Math.round(x), y: Math.round(y), r, id: A.slots.length, arena: true });
  if (FE === 'burnt') { // a burnt stretch: the ground charred (the host's painter), the trees burnt, craters, smoke still rising
    const n = Math.min(260 + Math.floor(RF() * 220), Math.max(140, sceneN)), y0 = span(n, fa, fb);
    if (y0 >= 0) { A.burn = { y0, y1: y0 + n }; boxes.push([0, y0, W, y0 + n]); FX.built = true; FX.y0 = y0; FX.y1 = y0 + n;
      const nc = 8 + Math.floor(RF() * 8); for (let k = 0; k < nc; k++) { const x = Math.round(12 + RF() * (W - 24)), y = Math.round(y0 + 12 + RF() * (n - 24)), r = 3 + Math.floor(RF() * 3); if (roadD(x, y) > r + 3 && clear(x, r + 8)) A.craters.push({ x, y, r }); }
      for (let k = 0; k < 3; k++) { const x = Math.round(20 + RF() * (W - 40)), y = Math.round(y0 + 20 + RF() * (n - 40)); if (roadD(x, y) > 8) A.pieces.push({ k: 'smoke', x, y }); } } }
  if (FE === 'fortified') { // the woods' edge fortified: a zigzag trench along it, wire and tank traps in front, flak pits and bunkers on the line
    const s = FX.side, dir = s ? -1 : 1, n = Math.min(420 + Math.floor(RF() * 300), Math.max(140, sceneN)), y0 = span(n, fa, fb);
    if (y0 >= 0) { const xe = new Float32Array(n + 1); for (let j = 0; j <= n; j++) { let k = 0; while (k < W / 2 && isK(s ? W - 1 - k : k, y0 + j, K.WOOD)) k++; xe[j] = s ? W - 1 - k : k; }
      const sm = new Float32Array(n + 1); for (let j = 0; j <= n; j++) { let a = 0, c = 0; for (let d = -12; d <= 12; d++) if (j + d >= 0 && j + d <= n) { a += xe[j + d]; c++; } sm[j] = a / c; }
      const wire = [], tx = []; let run = [];
      for (let j = 0; j <= n; j++) { const y = y0 + j, zz = Math.abs(((j / 12) % 2) - 1) * 10 - 5, x = Math.round(sm[j] + dir * (10 + zz)); tx[j] = x; if (roadD(x, y) < 16 || inZone(y, 10)) { if (run.length) wire.push(run); run = []; continue; }
        for (let d = 0; d < 4; d++) setK(x + d * dir, y, K.TRENCH, -60); const xw = Math.round(sm[j] + dir * 22 + 1.5 * Math.sin(y * 0.4)); if (roadD(xw, y) > 6) run.push([xw, y]); else if (run.length) { wire.push(run); run = []; }
        if (j % 9 === 0 && roadD(sm[j] + dir * 33, y) > 6) A.obstacles.push({ kind: 'hedgehog', x: Math.round(sm[j] + dir * (29 + (j % 18 ? 4 : 0))), y }); }
      if (run.length) wire.push(run); for (const w of wire) if (w.length > 3) A.wires.push(w);
      for (let k = 0; k < 3; k++) { const j = Math.round((k + 0.5) * n / 3), y = y0 + j, x = Math.round(sm[j] - dir * 4); if (!inZone(y)) { for (let yy = y - 8; yy <= y + 8; yy++) for (let xx = x - 9; xx <= x + 9; xx++) if (isK(xx, yy, K.WOOD) && ((xx - x) / 9) ** 2 + ((yy - y) / 8) ** 2 < 1 + (nz(xx, yy) - 0.5) * 0.5) setK(xx, yy, K.MEADOW, -39); A.pits.push({ x, y, r: 5 }); slotF('flak', x, y, 5); } } /* (each pit in trampled earth cut into the woods' edge) */
      for (let k = 0; k < 2; k++) { const j = Math.round((k + 0.25 + RF() * 0.5) * n / 2), y = y0 + j, x = tx[j] + dir * 3; if (!inZone(y) && roadD(x, y) > 10) slotF('bunker', x, y, 6); }
      boxes.push([s ? Math.min(...sm) - 30 : 0, y0, s ? W : Math.max(...sm) + 30, y0 + n]); FX.built = true; FX.y0 = y0; FX.y1 = y0 + n; } }
  if (FE === 'logging') { // a logging camp: a clear-cut bitten into the woods on the roomier side (stumps and slash, the level's own), log piles, the sawmill and its smoke, a log road to the main road
    const hC = Math.min(120 + Math.floor(RF() * 80), Math.max(110, sceneN - 30)), y0 = span(hC + 30, fa, fb), my = y0 + 15 + (hC >> 1);
    if (y0 >= 0) { const s = track[my] < W / 2 ? 1 : 0, room = s ? W - track[my] - rw[my] - 20 : track[my] - rw[my] - 20, wC = Math.max(50, Math.min(64 + Math.floor(RF() * 28), room));
      const cx = s ? W - wC / 2 + 4 : wC / 2 - 4, rx = wC / 2 + 4, ry = hC / 2;
      for (let y = my - ry - 30; y <= my + ry + 30; y++) for (let k = 0; k < wC + 24; k++) { const x = s ? W - 1 - k : k, e = ((x - cx) / (rx + 20)) ** 2 + ((y - my) / (ry + 24)) ** 2; if (e < 1 + (nz(x, y) - 0.5) * 0.6 && roadD(x, y) > 6 && clear(x, 12) && !inZone(y, 4)) setK(x, y, K.WOOD, -1); } /* (the woods round the camp) */
      for (let y = my - ry - 6; y <= my + ry + 6; y++) for (let x = Math.floor(cx - rx - 6); x <= cx + rx + 6; x++) { const e = ((x - cx) / rx) ** 2 + ((y - my) / ry) ** 2; if (e < 1 + (nz(x, y) - 0.5) * 0.5 && roadD(x, y) > 8) setK(x, y, K.MEADOW, -34); }
      const xin = s ? cx - rx + 4 : cx + rx - 4, xr = s ? track[my] + rw[my] : track[my] - rw[my]; for (let y = my - 2; y <= my + 2; y++) for (let x = Math.round(Math.min(xin, xr)); x <= Math.max(xin, xr); x++) if (!isK(x, y, K.ROAD) && !isK(x, y, K.RAIL)) setK(x, y, K.MEADOW, -35); /* the log road */
      const mx2 = Math.round(cx + (s ? 6 : -6)), my2 = Math.round(my + ry * 0.45); A.pieces.push({ k: 'mill', x: mx2, y: my2 }, { k: 'smoke', x: mx2 + 6, y: my2 + 2 }); for (let y = my2 - 10; y <= my2 + 10; y++) for (let x = mx2 - 15; x <= mx2 + 15; x++) setK(x, y, K.MEADOW, -39);
      const heaps = []; for (let t = 0; t < 30 && heaps.length < 8; t++) { const x = Math.round(cx + (RF() - 0.5) * rx * 1.4), y = Math.round(my - ry * 0.6 + RF() * ry * 0.9); if (isK(x, y, K.MEADOW) && A.B[at(x, y)] === -34 && !heaps.some(q => Math.hypot(q.x - x, q.y - y) < 12)) heaps.push({ x, y }); }
      for (const q of heaps) for (let k = 0; k < 3; k++) A.heaps.push({ x: q.x + k * 4 - 4, y: q.y, r: 2.6, logs: true });
      heaps.slice(0, 3).forEach((q, k) => slotF(k === 2 ? 'drums' : 'crate', q.x + 2, q.y + 7, 4)); { const fx = Math.round(cx), fy = Math.round(my - ry + 14); A.pits.push({ x: fx, y: fy, r: 5 }); slotF('flak', fx, fy, 5); }
      boxes.push([s ? W - wC - 20 : 0, y0 - 10, s ? W : wC + 20, y0 + hC + 40]); FX.built = true; FX.y0 = y0; FX.y1 = y0 + hC + 30; FX.side = s; } }
  if (FE === 'water') { // a stream across the arena with a timber bridge for the road (a ford), or a lake at the woods' edge, in the level's own water and reeds
    FX.form = RF() < 0.55 ? 'stream' : 'lake';
    if (FX.form === 'stream') { const y0 = span(90, fa, fb); if (y0 >= 0) { const ys = y0 + 45, a = 10 + RF() * 14, f = 0.015 + RF() * 0.015, ph = RF() * 6.283, hw = 5 + RF() * 2.5, yc = x => ys + a * Math.sin(x * f + ph) + 4 * Math.sin(x * 0.07 + ph * 2);
        let b0 = 1e9, b1 = -1; for (let x = 0; x < W; x++) { const c = yc(x); for (let y = Math.floor(c - hw - 4); y <= c + hw + 4; y++) { const d = Math.abs(y - c); if (d < hw) setK(x, y, K.WATER, -18); else if (d < hw + 3 && !isK(x, y, K.WATER)) setK(x, y, K.MEADOW, -36); if (d < hw + 1 && roadD(x, y) < 2) { b0 = Math.min(b0, y); b1 = Math.max(b1, y); } } }
        if (b1 >= 0) A.pieces.push({ k: 'bridge', y0: b0 - 2, y1: b1 + 2 }); boxes.push([0, y0 - 10, W, y0 + 100]); FX.built = true; FX.y0 = y0; FX.y1 = y0 + 90; } }
    else { const ry = Math.max(30, Math.min(45 + Math.floor(RF() * 35), Math.floor((sceneN - 20) / 2))), y0 = span(ry * 2 + 20, fa, fb); /* (on a land ending's day no taller than the room before the first zone) */ if (y0 >= 0) { const cy = y0 + 10 + ry, s = track[cy] < W / 2 ? 1 : 0, room = s ? W - track[cy] - rw[cy] - 16 : track[cy] - rw[cy] - 16, rx = Math.max(24, Math.min(34 + RF() * 26, room / 1.3)), cx = s ? W - rx * 0.55 : rx * 0.55;
        for (let y = cy - ry - 6; y <= cy + ry + 6; y++) for (let x = Math.floor(cx - rx - 6); x <= cx + rx + 6; x++) { const e = Math.sqrt(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2) + (nz(x, y) - 0.5) * 0.25; if (roadD(x, y) < 6 || !clear(x, 10)) continue; if (e < 1) setK(x, y, K.WATER, -17); else if (e < 1 + 4 / rx) setK(x, y, K.MEADOW, -36); }
        boxes.push([s ? cx - rx - 10 : 0, cy - ry - 10, s ? W : cx + rx + 10, cy + ry + 10]); FX.built = true; FX.y0 = cy - ry; FX.y1 = cy + ry; FX.side = s; } } }
  if (FE === 'strip' && strip) { // the hidden airstrip: a turf runway cut through the woods along one side, its verges, planes parked on it, nets over the dispersals in the trees, flak by it
    const n = 520 + Math.floor(RF() * 240), y0 = span(n, fa, fb), xs = strip.x;
    if (y0 >= 0) { for (let y = y0 - 52; y <= y0 + n + 52; y++) for (let x = 0; x < W; x++) { const d = Math.abs(x - xs); if (roadD(x, y) < 8 || !clear(x, 10)) continue; const inR = y >= y0 && y <= y0 + n, ew = (nz(x, y) - 0.5) * 28; if (!inR && (y < y0 - 34 + ew || y > y0 + n + 34 - ew)) continue; /* (the woods round it end raggedly) */
        if (inR && d <= 13) setK(x, y, K.TURF, -50); else if (inR && d <= 16) setK(x, y, K.MEADOW, -35); else if (d <= 16 + 22 + (nz(x, y) - 0.5) * 14 || (strip.s ? x > xs : x < xs)) setK(x, y, K.WOOD, -1); }
      const sx = strip.s ? 1 : -1; for (let k = 0; k < 4; k++) { const y = Math.round(y0 + (k + 0.5) * n / 4), nx = xs + sx * 26; A.nets.push({ x: nx, y, rx: 9, ry: 8, s: k * 7.3, under: true }); for (let yy = y - 10; yy <= y + 10; yy++) for (let xx = nx - 12; xx <= nx + 12; xx++) if (isK(xx, yy, K.WOOD) && ((xx - nx) / 12) ** 2 + ((yy - y) / 10) ** 2 < 1 + (nz(xx, yy) - 0.5) * 0.5) setK(xx, yy, K.MEADOW, -39); if (k % 2 === 0) slotF('fuel', nx, y, 5); }
      for (let k = 0; k < 3; k++) slotF('parked', xs, Math.round(y0 + (k + 0.3) * n / 3), 8);
      { const y = Math.round(y0 + n * 0.6), x = xs - sx * 24; for (let yy = y - 7; yy <= y + 7; yy++) for (let xx = x - 7; xx <= x + 7; xx++) if (isK(xx, yy, K.WOOD)) setK(xx, yy, K.MEADOW, -39); A.pits.push({ x, y, r: 5 }); slotF('flak', x, y, 5); }
      A.pieces.push({ k: 'strip', x: xs, y0, y1: y0 + n }); boxes.push([xs - 50, y0 - 40, xs + 50, y0 + n + 40]); FX.built = true; FX.y0 = y0; FX.y1 = y0 + n; } }
  // the mountain (owner: mountain structures based on the level's cliffs): an escarpment across the arena in the cliff coast's own make, two or three tiers of rock face
  // with ledges between them, the road climbing through a gorge between rock walls, heath and then forest on top; rock towers (the coast's stacks) in the meadow below.
  // The level generator paints it (cragPix, ledgePix, its cliff shadows: arena.cliffs as the level's plan.cliffs).
  const massif = (yb, NT, FH, LW, nTor) => { const ph = RF() * 6.283, foot = [], rim = [], near = x => rails.some(c => Math.abs(x - c) < 16); let base = 0;
    for (let k = 0; k < NT; k++) { const fo = new Float32Array(W), ri = new Float32Array(W);
      for (let x = 0; x < W; x++) { const nr = near(x), notch = nr ? 0 : Math.max(0, vn(x * 0.28, 10 + k * 7 + ph) - 0.7) * 30, j = nr ? 0.3 : 1;
        fo[x] = k === 0 ? yb + (vn(x * 0.05, 3 + ph) - 0.5) * 14 * j : Math.max(rim[k - 1][x] + 3, yb + base + (vn(x * 0.04, 20 + k * 5 + ph) - 0.5) * 16 * j);
        ri[x] = fo[x] + Math.max(8, FH[k] * (0.72 + 0.56 * vn(x * 0.06, 30 + k * 3 + ph) * j + (1 - j) * 0.28) - notch); }
      foot.push(fo); rim.push(ri); base += FH[k] + (LW[k] || 0); }
    const top = rim[NT - 1], hs = new Float32Array(W), wt = new Float32Array(W); for (let x = 0; x < W; x++) { hs[x] = 8 + vn(x * 0.07, 40 + ph) * 8; wt[x] = 34 + vn(x * 0.05, 50 + ph) * 30; }
    const at2 = (x, y) => { if (y < foot[0][x]) return null; for (let k = 0; k < NT; k++) { if (y >= foot[k][x] && y < rim[k][x]) return [K.CRAG, -40 - k]; if (k + 1 < NT && y >= rim[k][x] && y < foot[k + 1][x]) return [K.LEDGE, -37]; } if (y < top[x] + hs[x]) return [K.MEADOW, -32]; if (y < top[x] + hs[x] + wt[x]) return [K.WOOD, -1]; return null; };
    let y0 = 1e9, y1 = 0; for (let x = 0; x < W; x++) { y0 = Math.min(y0, Math.floor(foot[0][x])); y1 = Math.max(y1, Math.ceil(top[x] + hs[x] + wt[x])); }
    for (let x = 0; x < W; x++) for (let y = y0; y <= y1; y++) { const q = at2(x, y); if (q) setK(x, y, q[0], q[1]); }
    // the road's gorge: through every tier to the top, the floor scree and grass, the walls either side (the coast's road gorge)
    const gw = 17, G = { rx: new Float32Array(L).fill(NaN), ww: new Float32Array(L), gw, y0, y1: Math.ceil(Math.max(...top)) + 6 };
    for (let y = y0 - 2; y <= G.y1; y++) { const rx = track[y], ww = 6 * Math.min(1, (y - y0 + 2) / 8) * Math.min(1, (G.y1 - y) / 12); G.rx[y] = rx; G.ww[y] = ww;
      for (let x = Math.floor(rx - gw - 7); x <= rx + gw + 7; x++) { if (x < 0 || x >= W) continue; const i = at(x, y), d = Math.abs(x + 0.5 - rx), k = Kr[i]; if (!(k === K.CRAG || k === K.LEDGE || (k === K.MEADOW && A.B[i] === -32) || k === K.WOOD)) continue;
        if (d < gw) setK(x, y, K.LEDGE, -36); else if (d < gw + ww && k !== K.WOOD) setK(x, y, K.CRAG, x < rx ? -50 : -51); } }
    // rock towers in the meadow below the escarpment (the coast's sea stacks, standing in grass)
    const stacks = []; for (let q = 0; q < 30 && stacks.length < nTor; q++) { const r = 5 + Math.round(RF() * 5), x = Math.round(16 + RF() * (W - 32)), hgt = 10 + Math.round(RF() * 9), ry = r * 0.6, y = Math.round(y0 - 40 - RF() * 120);
      if (y < 30 || roadD(x, y) < r + 10 || !clear(x, r + 14) || inZone(y, 30) || stacks.some(s2 => Math.abs(s2.x - x) < s2.r + r + 10 && Math.abs(s2.y - y) < s2.hgt + hgt + 6)) continue; stacks.push({ x, y, r, ry, hgt }); }
    stacks.forEach((st, si) => { st.e = new Float32Array(2 * st.r + 1); for (let x = st.x - st.r; x <= st.x + st.r; x++) { const u = (x + 0.5 - st.x) / st.r; if (Math.abs(u) >= 1) continue; const e = Math.sqrt(1 - u * u) * st.ry * (0.75 + 0.5 * vn(x * 0.45, si * 9 + 1)); st.e[x - st.x + st.r] = e;
      for (let y = Math.round(st.y - e); y < Math.round(st.y + st.hgt + e); y++) setK(x, y, y < Math.round(st.y - e + st.hgt) ? K.CRAG : K.LEDGE, y < Math.round(st.y - e + st.hgt) ? -60 - si : -61 - si); } });
    A.cliffs = { NT, foot, rim, stacks, gorge: G, at2, top, hs };
    boxes.push([0, Math.min(y0, ...stacks.map(st => st.y - 12)) - 10, W, y1 + 10]); FX.built = true; FX.y0 = y0; FX.y1 = y1; FX.tors = stacks.length;
    // flak on the heath along the top (the coast's clifftop defences), clear of the road and the rails
    for (let k = 0; k < 2; k++) { const x = Math.round(30 + (k + 0.2 + RF() * 0.6) * (W - 60) / 2), y = Math.round(top[x] + 5); if (roadD(x, y) > 14 && clear(x, 16)) { A.pits.push({ x, y, r: 5 }); slotF('flak', x, y, 5); } } };
  if (FE === 'mountain') { const y0 = span(170, fa, fb); if (y0 >= 0) massif(y0 + 60, 3, [30, 24, 20], [10, 12], 1 + Math.floor(RF() * 3)); }
  if (FE === 'cutting' && BT.length) { // a belt of forest across the arena where the fight is seen, the boss's rails running through a cleared opening in it (gravel verges, no trees), the road through its own opening
    const one = BT.length === 1, yr0 = one ? 176 + Math.floor(RF() * 30) : 296 + Math.floor(RF() * 16), yr1 = yr0 + 60 + Math.floor(RF() * 30), eL = RF() * 6.283; /* (the long train parks with its cars over rows 100 to 360: its belt runs behind the parked train; the supergun's fight scrolls on, its belt is where the fight begins) */
    for (let x = 0; x < W; x++) { const a = Math.round(6 * Math.sin(x * 0.05 + eL) + (nz(x, yr0) - 0.5) * 12), b = Math.round(6 * Math.sin(x * 0.04 + eL * 2) + (nz(x, yr1) - 0.5) * 12);
      for (let y = yr0 + a; y <= yr1 + b; y++) { const rd = Math.min(...rails.map(c => Math.abs(x - c))), open = 9 + (nz(x * 3, y) - 0.5) * 4; if (rd <= open || roadD(x, y) <= 3 + (nz(x, y * 3) - 0.5) * 3) setK(x, y, K.MEADOW, -35); else setK(x, y, K.WOOD, -1); } }
    boxes.push([0, yr0 - 20, W, yr1 + 20]); FX.built = true; FX.y0 = yr0; FX.y1 = yr1; }
  // the castle's fields beside the road (its field look), and farms: the farmyard and its paddock (the host draws them), with a lane to the road
  const freeBox = (bx0, by0, bx1, by1) => bx0 >= 4 && bx1 <= W - 4 && by0 >= lead && by1 < L - 20 && !boxes.some(b => bx0 < b[2] + 8 && bx1 > b[0] - 8 && by0 < b[3] + 8 && by1 > b[1] - 8) && !inZone(by0, 30) && !inZone(by1, 30) && !rails.some(c => c > bx0 - 12 && c < bx1 + 12);
  const nFm = R() < 0.3 ? 0 : R() < 0.72 ? 1 : 2, farms = [];
  for (let k = 0; k < nFm; k++) for (let tr = 0; tr < 6; tr++) { const top = Math.round(lead + 160 + R() * (L - lead - 420)), sx = R() < 0.5 ? -1 : 1, c = track[top - 34], gp = 10 + Math.floor(R() * 8), fx0 = sx < 0 ? Math.round(c - rw[top - 34] - gp - 74) : Math.round(c + rw[top - 34] + gp);
    if (!freeBox(fx0 - 2, top - 70, fx0 + 76, top + 4) || farms.some(f => (f.x0 < 112) === (fx0 < 112) && Math.abs(f.top - top) < 320)) continue;
    boxes.push([fx0 - 2, top - 70, fx0 + 76, top + 4]); farms.push({ x0: fx0, top }); A.pieces.push({ k: 'farm', x0: fx0, y: top });
    for (let y = top - 70; y <= top + 4; y++) for (let x = fx0 - 2; x <= fx0 + 76; x++) Kr[at(x, y)] = K.FRONT; /* (the farm's ground: no trees or scars of the detail pass, which draws the farm over it) */
    const ly = top - 12, xa = sx < 0 ? fx0 + 50 : Math.round(track[ly] + rw[ly]), xb = sx < 0 ? Math.round(track[ly] - rw[ly]) : fx0 - 2; for (let y = ly - 2; y <= ly + 2; y++) for (let x = Math.min(xa, xb); x <= Math.max(xa, xb); x++) if (Kr[at(x, y)] !== K.RAIL) Kr[at(x, y)] = K.ROAD; /* (the lane to the yard) */ boxes.push([Math.min(xa, xb), ly - 3, Math.max(xa, xb), ly + 3]);
    break; }
  const nFd = 1 + Math.floor(R() * 3); let fields = 0;
  for (let k = 0; k < nFd; k++) for (let tr = 0; tr < 6; tr++) { const w = 40 + Math.floor(R() * 44), fh = 44 + Math.floor(R() * 60), y0 = Math.round(lead + 60 + R() * (L - lead - 200)), sx = R() < 0.5 ? -1 : 1, c = track[y0 + (fh >> 1)], gap = 14 + Math.floor(R() * 20), bx0 = sx < 0 ? Math.round(c - rw[y0] - gap - w) : Math.round(c + rw[y0] + gap);
    if (!freeBox(bx0, y0, bx0 + w, y0 + fh)) continue; let ok = true; for (let y = y0; y <= y0 + fh && ok; y += 4) if (roadD(bx0, y) < 8 || roadD(bx0 + w, y) < 8) ok = false; if (!ok) continue;
    boxes.push([bx0, y0, bx0 + w, y0 + fh]); fields++; A.pieces.push({ k: 'field', x0: bx0, y0, x1: bx0 + w, y1: y0 + fh }); for (let y = y0; y <= y0 + fh; y++) for (let x = bx0; x <= bx0 + w; x++) Kr[at(x, y)] = K.FIELD; break; }
  // the road and the rails over everything else
  for (let y = 0; y < L; y++) { const c = track[y], r = rw[y]; for (let x = Math.max(0, Math.floor(c - r - 1)); x <= Math.min(W - 1, Math.ceil(c + r + 1)); x++) if (Math.abs(x - c) <= r) { Kr[at(x, y)] = K.ROAD; A.B[at(x, y)] = -1; } }
  for (const c of rails) for (let y = BT.includes(c) ? 16 : 0; y < L; y++) for (let x = c - 4; x <= c + 4; x++) { if (x < 0 || x >= W) continue; const i = at(x, y), m = (x === c - 3 || x === c + 3) ? 2 : (y % 5 < 2 && Math.abs(x - c) <= 4) ? 3 : 1; RM[i] = m; Kr[i] = K.RAIL; A.B[i] = -1; }
  A.rails = rails;
  // gun positions: a bunker by the road and a flak gun or two across it, on open ground, clear of the rails, the farms and the zones
  const nG = 2 + Math.floor(R() * 3), open = (x, y) => x > 16 && x < W - 16 && y >= 0 && y < L && (Kr[at(x, y)] === K.MEADOW || Kr[at(x, y)] === K.FIELD) && A.B[at(x, y)] === -1 && clear(x, 14);
  for (let k = 0; k < nG; k++) { const y = Math.round(lead + 120 + (k + 0.2 + R() * 0.6) * (L - lead - 240) / nG); if (inZone(y)) continue; const tx = track[y], sx = R() < 0.5 ? -1 : 1;
    const bx = Math.round(tx + sx * (rw[y] + 12 + R() * 16)); if (open(bx, y)) A.slots.push({ kind: 'bunker', on: 'arena', x: bx, y, r: 6, id: A.slots.length, arena: true });
    for (let j = 0; j < 1 + (R() < 0.5 ? 1 : 0); j++) { const fx = Math.round(tx - sx * (rw[y] + 18 + R() * 36)), fy = y + Math.round((R() - 0.5) * 60); if (open(fx, fy) && !inZone(fy)) A.slots.push({ kind: 'flak', on: 'arena', x: fx, y: fy, r: 8, id: A.slots.length, arena: true }); } }
  // the level's own trees on the level-look part of the lead woods: its conifers (and an autumn day's broadleaf crowns) from its last rows, mirrored across the join, so its
  // woods run on unchanged into the arena and give way to the castle ground's trees inside the woods, not at the join (the detail pass plants none there)
  A.conifers = [[], [], []]; let nCon = 0; const tpl = []; if (plan.conifers) for (let c = 0; c < 3; c++) for (const t of plan.conifers[c]) if (t.y >= L0 - 200 && t.y < L0) tpl.push([c, t]);
  if (tpl.length) for (let gy = 0; gy < Math.min(L, lead); gy += 7) for (let gx = 0; gx < W; gx += 7) { const hs = h32(sd + 96800, gx * 977 + gy), x = gx + (hs & 7) % 7, y = gy + ((hs >>> 3) & 7) % 7; /* (the level's density: about one crown per 50 px of its woods) */
    if (x >= W || y >= L || Kr[at(x, y)] !== K.WOOD || A.B[at(x, y)] !== -2) continue; const [c, t] = tpl[(hs >>> 8) % tpl.length]; A.conifers[c].push(Object.assign({}, t, { x, y })); nCon++; }
  for (const cls of A.conifers) cls.sort((p2, q2) => p2.y - q2.y || p2.x - q2.x);
  A.units.push({ conifers: nCon, feature: FE ? FE + (FX.form ? ':' + FX.form : '') + (FX.tors ? ' +' + FX.tors + ' tors' : '') + (FX.built ? '' : ' (no room)') : null, lead, road: sw ? 'winding' : 'straight', woods: side.map(s => Math.round(s.d)), gate: !!gate, copses: nC, farms: farms.length, fields, guns: nG });
  return A;
}
function addPerimeter(plan, h) {
  const { W } = plan, L0 = plan.L, L = L0 + h, grow = (a, T, fill) => { const b = new T(W * L); if (fill !== undefined) b.fill(fill); b.set(a); return b; };
  const Kr = plan.K = grow(plan.K, Uint8Array), Br = plan.B = grow(plan.B, Int32Array, -1), RM = plan.RM = grow(plan.RM, Uint8Array);
  for (const key of ['U', 'D', 'mx', 'aw']) { const a = new Float32Array(L); a.set(plan[key]); a.fill(plan[key][L0 - 1], L0); plan[key] = a; }
  plan.L = L; const mx = plan.mx[L0 - 1], aw = plan.aw[L0 - 1], yS = L0 + 4, fence = L0 + 11, apron = L0 + 26, gw = Math.round(aw + 6);
  const st = { cls: 'collector', axis: 'h', tank: true, pts: [], yc: yS, side: 1, x0: 0, x1: W - 1, w: 8, perimeter: true }; st.id = plan.streets.length; plan.streets.push(st);
  for (let x = 0; x < W; x++) st.pts.push([x, yS, 8]);
  const ar = { cls: 'arterial', axis: 'v', tank: true, pts: [], y0: L0, y1: L - 1 }; ar.id = plan.streets.length; plan.streets.push(ar);
  for (let y = L0; y < L; y++) { ar.pts.push([mx, y, aw]); for (let x = 0; x < W; x++) { const i = y * W + x, dS = Math.abs(y + 0.5 - (yS + 0.5)), dA = Math.abs(x + 0.5 - mx);
    if (dA < 5) { Kr[i] = K.ROAD; Br[i] = -2 - ar.id; } else if (dS < 3) { Kr[i] = K.ROAD; Br[i] = -2 - st.id; } else if (dS < 4.5 || dA < aw / 2) { Kr[i] = K.WALK; Br[i] = -2 - (dS < 4.5 ? st.id : ar.id); }
    else Kr[i] = y >= apron ? K.APRON : K.MEADOW; } }
  const stops = []; // the tracks run on over the perimeter road (a level crossing) and end before the fence
  { const xs = []; for (let x = 0; x < W; x++) if (RM[(L0 - 1) * W + x] === 2) xs.push(x); // the rails in the town's last row, in pairs 6 px apart
    for (let q = 0; q + 1 < xs.length; q++) { const a = xs[q], b = xs[q + 1]; if (b - a < 4 || b - a > 6) continue; q++;
      for (let y = L0; y < fence - 2; y++) { const src = y - 3 * Math.ceil((y - L0 + 1) / 3); for (let xx = a - 2; xx <= b + 2; xx++) { const i = y * W + xx, m = RM[src * W + xx]; if (!m || m > 3) continue; RM[i] = m; if (Kr[i] === K.MEADOW) Kr[i] = K.RAIL; } }
      stops.push({ x0: a - 1, x1: b + 1, y: fence - 3 }); } }
  for (const sd of [-1, 1]) { const x0 = Math.round(mx + sd * (gw / 2 + 3) - (sd < 0 ? 7 : 0)), it = { t: 'works', label: 'Guard house', part: 'shed', x0, y0: fence + 2, w: 7, h: 6, ori: 'h', style: 'flat', roof: 3, seed: h32(plan.seed, 72000 + x0), dmg: 0 };
    let ok = x0 >= 0 && x0 + 7 <= W; for (let y = it.y0; ok && y < it.y0 + it.h; y++) for (let x = x0; x < x0 + 7; x++) if (Kr[y * W + x] !== K.MEADOW) ok = false;
    if (ok) { it.id = plan.items.length; plan.items.push(it); for (let y = it.y0; y < it.y0 + it.h; y++) for (let x = x0; x < x0 + 7; x++) { Kr[y * W + x] = K.BLDG; Br[y * W + x] = it.id; } } }
  plan.perimeter = { y0: L0, road: yS, fence, apron, gate: mx, gw, stops };
}
// How calm the open sea is near a harbour basin (plan.calm, 0..255 per pixel): 255 in the basin, fading to 0 over 28 px of open sea, so
// a host's water (opts.seaPix) can blend the basin's calm water into the open sea where no breakwater divides them. Two chamfer passes.
function calmWater(plan) {
  if (!plan.coast) return; const { W, L, K: Kr, B: Br } = plan, D = new Float32Array(W * L).fill(1e9), R = 28;
  for (let i = 0; i < W * L; i++) if (Kr[i] === K.SEA && Br[i] === -10) D[i] = 0;
  for (let y = 0; y < L; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (Kr[i] !== K.SEA || !D[i]) continue; let d = D[i]; if (x > 0) d = Math.min(d, D[i - 1] + 1); if (y > 0) { d = Math.min(d, D[i - W] + 1); if (x > 0) d = Math.min(d, D[i - W - 1] + 1.41); if (x < W - 1) d = Math.min(d, D[i - W + 1] + 1.41); } D[i] = d; }
  for (let y = L - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; if (Kr[i] !== K.SEA || !D[i]) continue; let d = D[i]; if (x < W - 1) d = Math.min(d, D[i + 1] + 1); if (y < L - 1) { d = Math.min(d, D[i + W] + 1); if (x < W - 1) d = Math.min(d, D[i + W + 1] + 1.41); if (x > 0) d = Math.min(d, D[i + W - 1] + 1.41); } D[i] = d; }
  const c = plan.calm = new Uint8Array(W * L); for (let i = 0; i < W * L; i++) if (Kr[i] === K.SEA && D[i] < R) c[i] = Math.round(255 * (1 - D[i] / R));
}
// ---------- climate: the desert (Enigma Run level 2) ----------
// A pass over a finished plan (P.climate 'desert'), so a temperate plan is never touched: houses, terraces, blocks and farmsteads get flat
// plastered roofs in a few washes; the church becomes a whitewashed domed hall (its dome over the crossing, never a minaret); every tree is a
// date palm; the village pond is a well with a stone ring on a paved spot; and beyond the irrigated land round the settlement (about 20 to 46 px
// from the nearest house or garden) open meadow gives way to open desert (K.DESERT, game type 'sand'); fields are always sand (owner: no farmland in the desert).
function desertize(plan) {
  const { W, L, K: Kr, B: Br } = plan, N = W * L;
  for (const b of plan.items) { if (b.round || b.church || b.part) continue;
    if (b.t === 'house' || b.t === 'terrace' || b.t === 'block' || b.t === 'farmhouse' || b.t === 'barn' || b.t === 'farm') { b.style = 'flat'; const q = h32(b.seed | 0, 77) % 20; b.wash = q < 9 ? 0 : q < 16 ? 1 : q < 18 ? 2 : 3; if ((plan.P.wear || 0) > 0) b.age = h32(b.seed | 0, 79) / 4294967296 < (plan.P.wearMix !== undefined ? plan.P.wearMix : 1) ? +clamp(plan.P.wear * (0.55 + 0.9 * (h32(b.seed | 0, 78) / 4294967296)), 0, 1).toFixed(2) : 0; } }
  if ((plan.P.wear || 0) > 0) wearGround(plan);
  for (const ch of plan.churches || []) { const parts = ch.parts.map(id => plan.items[id]), nave = parts.find(p => p.part === 'nave'), tr = parts.find(p => p.part === 'trans'); if (!nave) continue;
    const D = ch.dome = { x: nave.x0 + nave.w / 2, y: tr ? tr.y0 + tr.h / 2 : nave.y0 + nave.h / 2, r: nave.w / 2 + (ch.big === true ? 3 : 2) };
    for (let y = Math.floor(D.y - D.r); y <= D.y + D.r; y++) for (let x = Math.floor(D.x - D.r); x <= D.x + D.r; x++) { if (x < 0 || x >= W || y < 0 || y >= L) continue; const i = y * W + x; // the dome overhangs the nave into the churchyard
      if (Kr[i] === K.CHYARD && Math.hypot(x + 0.5 - D.x, y + 0.5 - D.y) < D.r) { Kr[i] = K.BLDG; Br[i] = nave.id; } } }
  for (const t of plan.trees) { t.palm = true; t.fruit = false; }
  { let sx = 0, sy = 0, n = 0; for (let i = 0; i < N; i++) if (Kr[i] === K.WATER && Br[i] === -7) { sx += i % W; sy += (i / W) | 0; n++; Kr[i] = K.PLAZA; Br[i] = -1; }
    plan.wells = n ? [{ x: Math.round(sx / n), y: Math.round(sy / n) }] : []; }
  const S = new Float32Array(N).fill(1e9), set = k => k === K.BLDG || k === K.GARDEN || k === K.COURT || k === K.FRONT || k === K.ORCHARD || k === K.STREET || k === K.PLAZA || k === K.CHYARD || k === K.PARK || k === K.WORKS || k === K.QUAY;
  for (let i = 0; i < N; i++) if (set(Kr[i])) S[i] = 0;
  for (let y = 0; y < L; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!S[i]) continue; let d = S[i]; if (x > 0) d = Math.min(d, S[i - 1] + 1); if (y > 0) { d = Math.min(d, S[i - W] + 1); if (x > 0) d = Math.min(d, S[i - W - 1] + 1.41); if (x < W - 1) d = Math.min(d, S[i - W + 1] + 1.41); } S[i] = d; }
  for (let y = L - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; if (!S[i]) continue; let d = S[i]; if (x < W - 1) d = Math.min(d, S[i + 1] + 1); if (y < L - 1) { d = Math.min(d, S[i + W] + 1); if (x < W - 1) d = Math.min(d, S[i + W + 1] + 1.41); if (x > 0) d = Math.min(d, S[i + W - 1] + 1.41); } S[i] = d; }
  for (let i = 0; i < N; i++) { const k = Kr[i]; if (k !== K.FIELD && !(k === K.MEADOW && Br[i] === -1) && k !== K.NONE) continue; const x = i % W, y = (i / W) | 0;
    if (k === K.FIELD || S[i] > 20 + 26 * vn(x * 0.025 + 3, y * 0.02)) { Kr[i] = K.DESERT; if (plan.F) plan.F[i] = -1; } } // no farmland in the desert (owner): fields become open sand
}
// flat roofs with a slot get a gun platform; call once after generate (keeps paint() free of searches)
function markSlotRoofs(plan) { for (const s of plan.slots) if (s.on === 'roof' && s.item !== undefined) plan.items[s.item].slot = true; }

// ---------- Enigma Run level 4 (The Iron Forest): forest land ----------
// The Iron Forest's climate (P.climate 'forest'): the Campaign's stage 4 colours (index.html THEME_TR[4]) for grass and the forest floor,
// dark conifers of three kinds (spruce, pine, larch), grey crag for the cliffs, heath, shingle.
const C_FOREST = Object.assign({}, C_TEMP, {
  grass: HX(['#1e3a1a', '#264a20', '#305a28', '#3c6c30']), soil: HX(['#2e2618', '#3c3220', '#4c402a']),
  field: Object.assign({}, C_TEMP.field, { grass: HX(['#1e3a1a', '#264a20', '#305a28', '#3c6c30', '#4a7e3a']), hedge: HX(['#0e1e0c', '#162a12', '#203a18']) }),
  tree: HX(['#060e07', '#09140a', '#0c1a0d', '#102010', '#152814', '#1a3018']), // the forest floor in deep shade: needles and moss
  spruce: HX(['#030a07', '#06130c', '#0b1e13', '#122a1b', '#1a3824', '#244a30', '#336040']),
  pine: HX(['#0c1208', '#161e0c', '#212a12', '#2d3818', '#3a481e', '#4a5a26', '#5e6e30']),
  larch: HX(['#0c1608', '#14220c', '#1e3010', '#2a4016', '#38521e', '#486626', '#5a7a30']),
  crag: HX(['#121214', '#1c1c1e', '#272727', '#343230', '#43403c', '#54504a', '#68635b', '#7e786e', '#969086']),
  heath: HX(['#2a2216', '#3a2e1c', '#4c3c24', '#3e2a3c', '#58405a']), // dead bracken, heather
  sand: HX(['#4a463e', '#5e594e']), dirt: HX(['#3a3020', '#4c402c', '#5e523a', '#72664a']), gravel: HX(['#3e3c34', '#4c4a40', '#5c5a4e']),
  sea: HX(['#0c2026', '#102c34', '#163a44', '#1e4a56', '#2a5c6a', '#3e7282']), deep: HX(['#06100e', '#0a1614', '#0e1c1a', '#122220']),
  stone: HX(['#4a4844', '#64605a', '#7c7870', '#948e84']), bag: HX(['#bcb48c', '#a09872', '#7e7856', '#3a3826']), net: HX(['#1a2414', '#24301a', '#2c3a20', '#38482a', '#4a5a36']),
  wire: HX(['#141412', '#3a3832', '#221e18']), trench: HX(['#16120c', '#241e14']), spoil: HX(['#2a2216', '#3a3020', '#4c402a', '#5e523a', '#72664a']),
  hatch: HX(['#2a2016'])[0], canvas: HX(['#3a3c2a', '#4a4c34', '#5a5c3e', '#6a6c48']),
});
// Late autumn (params.autumn, the Iron Forest's first loop): the conifers stay dark, but a share of the forest is broadleaf and larch, each crown
// its own colour: birch and aspen in yellow, beech and oak in rust and copper, maples in red. The meadows are dry straw, with no flowers.
const dimRamp = (r, k, g) => r.map(c => { const m = (c[0] + c[1] + c[2]) / 3; return c.map(v => Math.round((m + (v - m) * g) * k)); }); /* a ramp darker (k) and a little greyer (g) */
const C_AUTUMN = Object.assign({}, C_FOREST, {
  grass: HX(['#4a4222', '#5e5428', '#766a34', '#8e8040']), tree: HX(['#0c0c06', '#14120a', '#1c180e', '#241e12', '#2e2616', '#382e1a']),
  heath: HX(['#3a2c18', '#4c3a20', '#5e4828', '#4a2e2a', '#5c3c38']), larch: HX(['#4a3408', '#6e500c', '#947212', '#b8941c', '#d4b02c', '#e6c844', '#f2dc70']),
  leaf: [
    [HX(['#5a3c0c', '#8a5c10', '#b88a1a', '#dcb02a', '#f0cc3c', '#f8e066', '#fff2a0']), HX(['#6a5a10', '#9a8418', '#c8b028', '#e4cc3a', '#f2e056', '#faf08a', '#fffbc0'])], /* birch, aspen */
    [HX(['#3a1608', '#5e240c', '#8a3a12', '#b4561c', '#d27428', '#e8943c', '#f6b45a']), HX(['#2e1a0c', '#4e2c12', '#72441a', '#96602a', '#b8803c', '#d4a054', '#e8c070'])], /* beech, oak */
    [HX(['#34080c', '#5a0e12', '#841820', '#ac2a2a', '#cc4430', '#e46a3c', '#f4905a']), HX(['#4a1006', '#741c0a', '#a02e0e', '#c8481a', '#e46a28', '#f48c3a', '#fcb058'])], /* maple */
  ],
});
C_AUTUMN.leaf = C_AUTUMN.leaf.map(sp => sp.map(r => dimRamp(r, 0.8, 0.85))); C_AUTUMN.larch = dimRamp(C_AUTUMN.larch, 0.78, 0.85);
// one conifer crown seen from above: a cone of branches round its tip, lit from the upper left (dy is up). Returns the light 0..1, or -1 off the crown.
// Spruce and larch are stars of branches with dark gaps between them; a pine is a rounder, clumpy crown.
function leafLit(t, dx, dy) { /* a broadleaf crown: a round mass of leaf clumps, wavy at the rim, lit from the upper left */
  const rr = Math.hypot(dx, dy), ang = Math.atan2(dy, dx), R = t.r + 0.9 + 0.35 * Math.sin(ang * 3 + t.rot) + 0.25 * Math.sin(ang * 5 + t.rot * 2); if (rr > R) return -1;
  const m = t.r >= 5 ? 6 : t.r >= 3 ? 5 : 4, cr = t.r * 0.62 + 0.9, off = t.r * 0.55; let best = -1, bx = 0, by = 0;
  for (let k = 0; k <= m; k++) { const a = t.rot + k * 6.283 / m, cx = k === m ? 0 : Math.cos(a) * off, cy = k === m ? 0 : Math.sin(a) * off, e = 1 - Math.hypot(dx - cx, dy - cy) / cr; if (e > best) { best = e; bx = dx - cx; by = dy - cy; } }
  const l = 0.34 + 0.3 * (-0.55 * bx + 0.75 * by) / cr + 0.3 * Math.max(best, 0) + 0.12 * (-0.55 * dx + 0.75 * dy) / (t.r + 1) - (best < 0.12 ? 0.14 : 0) - (rr > R - 0.9 ? 0.06 : 0);
  return l < 0 ? 0 : l > 1 ? 1 : l;
}
function coniferLit(t, dx, dy) {
  if (t.sp >= 3) return leafLit(t, dx, dy);
  const rr = Math.hypot(dx, dy); if (rr > t.r + 0.6) return -1;
  if (t.sp === 1) { const m = t.r >= 4 ? 5 : t.r >= 3 ? 4 : 3, cr = t.r * (t.r >= 4 ? 0.48 : 0.56) + 0.5, off = t.r - cr + 0.3; let best = -1, bx = 0, by = 0; // a pine: tufts round a middle one, each lit on its own
    for (let k = 0; k <= m; k++) { const a = t.rot + k * 6.283 / m, cx = k === m ? 0 : Math.cos(a) * off, cy = k === m ? 0 : Math.sin(a) * off, e = 1 - Math.hypot(dx - cx, dy - cy) / (k === m ? cr * 0.9 : cr); if (e > best) { best = e; bx = dx - cx; by = dy - cy; } }
    if (best < 0) return -1; const l = 0.26 + 0.34 * (-0.55 * bx + 0.75 * by) / cr + 0.34 * best - (best < 0.18 ? 0.12 : 0) + (rr < 1 ? 0.06 : 0); return l < 0 ? 0 : l > 1 ? 1 : l; }
  const br = Math.abs(Math.cos((Math.atan2(dy, dx) - t.rot) * t.n / 2)); // 1 along a branch, 0 between two
  const R = t.sp === 1 ? t.r * (0.8 + 0.2 * br) + 0.4 : t.r * (0.58 + 0.42 * Math.pow(br, 0.8)) + 0.45; if (rr > R) return -1;
  const q = rr / R; let l = 0.3 + 0.3 * (-0.55 * dx + 0.75 * dy) / (t.r + 0.5) + 0.32 * (1 - q) + (br - 0.5) * (t.sp === 1 ? 0.14 : 0.32) * q;
  if (q > 0.86) l -= 0.12; if (rr < 0.8) l += 0.18; return l < 0 ? 0 : l > 1 ? 1 : l;
}
const CONIF = ['spruce', 'pine', 'larch'];
// the conifers of a band of rows: per size class (small, medium, large) its shadows, then its crowns, so a taller tree's shadow falls on the smaller ones
const crownCache = new Map();
function crownOf(t) { const rq = Math.round(t.rot / 6.283 * 8) & 7, key = (t.sp >= 3 ? 3 : t.sp) * 1000 + t.r * 10 + rq; let c = crownCache.get(key); if (c) return c; c = [];
  const u = Object.assign({}, t, { rot: rq * 6.283 / 8 }); for (let dy = -t.r - 1; dy <= t.r + 1; dy++) for (let dx = -t.r - 1; dx <= t.r + 1; dx++) { const l = coniferLit(u, dx, dy); if (l >= 0) c.push(dx, dy, l); } crownCache.set(key, c); return c; }
function paintConifers(plan, put, y0, h) {
  for (const cls of plan.conifers) { let lo = 0, hi = cls.length; while (lo < hi) { const m = (lo + hi) >> 1; if (cls[m].y < y0 - 12) lo = m + 1; else hi = m; } let k1 = lo; while (k1 < cls.length && cls[k1].y <= y0 + h + 12) k1++;
    for (let k = lo; k < k1; k++) { const t = cls[k], s = Math.round(t.r * 0.55) + 1 + t.lean, c = crownOf(t); for (let q = 0; q < c.length; q += 3) put(t.x + c[q] + s, t.y + c[q + 1] - s, C.shadow, 0.5); }
    for (let k = lo; k < k1; k++) { const t = cls[k], ramp = t.sp >= 3 ? C.leaf[t.sp - 3][t.tone] : C[CONIF[t.sp]], c = crownOf(t); for (let q = 0; q < c.length; q += 3) { const px = t.x + c[q], py = t.y + c[q + 1]; put(px, py, C.snowRoof && c[q + 2] > 0.48 && hh(px, py) < 0.88 ? C.snowRoof[pickI(5, 0.35 + (c[q + 2] - 0.48) * 1.3, px, py)] : ramp[pickI(7, c[q + 2], px, py)]); } /* (winter: snow on the lit side of the branches) */ } }
}
// a cliff pixel (K.CRAG). Br -40 - k: the south face of tier k, rows from its foot to its rim; -50 / -51: the road gorge's left and right
// walls; -60 - s: sea stack s. Rock in strata, buttresses lighter and gullies darker, lit at the rim, darkening to the foot; a face that turns
// west catches more of the light from the upper left; tufts of grass on small ledges.
function cragPix(plan, x, y, b) {
  const CL = plan.cliffs; let l, t;
  if (b <= -60) { const s = CL.stacks[-60 - b], u = (x + 0.5 - s.x) / s.r, e = s.e[x - s.x + s.r]; t = clamp((s.y - e + s.hgt - y - 0.5) / s.hgt, 0, 1); l = 0.62 - t * 0.42 - u * 0.12; }
  else if (b === -50 || b === -51) { const G = CL.gorge, rx = G.rx[y], d = Math.abs(x + 0.5 - rx) - G.gw, wd = G.ww[y] || 1; t = clamp(1 - d / wd, 0, 1); l = (b === -51 ? 0.6 : 0.32) - t * 0.22; // the right wall faces west, into the light
    if (Math.floor(d * 1.4 + vn(y * 0.08, x * 0.1) * 2) % 3 === 0) l -= 0.1; if (d > wd - 1) l += 0.22; return C.crag[pickI(9, clamp(l, 0, 1), x, y)]; }
  else { const k = -40 - b, rim = CL.rim[k], foot = CL.foot[k], sl = (rim[Math.min(plan.W - 1, x + 1)] - rim[Math.max(0, x - 1)]) / 2; t = clamp((rim[x] - y - 0.5) / Math.max(1, rim[x] - foot[x]), 0, 1); l = 0.6 - t * 0.38 - clamp(sl, -1.5, 1.5) * 0.1 + k * 0.03; }
  const rib = vn(x * 0.32 + (b <= -60 ? b * 3 : 0), y * 0.04 + 11) - 0.5; l += rib * 0.4; // buttresses and gullies down the face
  if (((y + Math.round(x * 0.18) + Math.round(vn(x * 0.06, y * 0.2) * 5)) % 5) === 0) l -= 0.12; // strata
  if (t < 0.07) l += 0.24; else if (t > 0.92) l -= 0.15; // the lit rim, the dark foot
  if (t > 0.15 && t < 0.85 && vn(x * 0.45 + 3, y * 0.6) > 0.84) return C.grass[pickI(4, 0.25 + hh(x, y) * 0.3, x, y)]; // grass on a small ledge in the face
  return C.crag[pickI(9, clamp(l, 0, 1), x, y)];
}
// a ledge pixel (K.LEDGE): Br -36 the gorge's floor (scree and grass), -61 - s the top of sea stack s; otherwise a ledge between two tiers:
// grass and moss on rock, scree heaped at the foot of the face above it
function ledgePix(plan, x, y, b) {
  const n = vn(x * 0.22, y * 0.22), r = hh(x, y);
  if (b === -36) return n > 0.55 || r < 0.12 ? C.crag[pickI(9, 0.35 + n * 0.4 + (r - 0.5) * 0.3, x, y)] : C.grass[pickI(4, 0.2 + n * 0.4, x, y)];
  if (b <= -61) return n > 0.6 ? C.crag[pickI(9, 0.6 + (r - 0.5) * 0.3, x, y)] : C.grass[pickI(4, 0.4 + (r - 0.5) * 0.4, x, y)];
  const CL = plan.cliffs; let up = 99; for (let k = 1; k < CL.foot.length; k++) { const d = CL.foot[k][x] - y; if (d >= 0 && d < up) up = d; }
  if (up < 3 + n * 4) return C.crag[pickI(9, 0.4 + (r - 0.5) * 0.5 + (up < 2 ? -0.1 : 0.08), x, y)]; // scree
  return n > 0.66 ? C.crag[pickI(9, 0.45 + (r - 0.5) * 0.3, x, y)] : C.grass[pickI(4, 0.3 + (n - 0.5) * 0.6 + (r - 0.5) * 0.3, x, y)];
}
// open ground in the forest (K.MEADOW): Br -32 heath on the clifftop and in firebreaks (grass, heather, dead bracken), -33 a clearing's meadow
// with flowers, -34 a clear-cut (slash and stumps), -35 a road's verge
const LAKE = HX(['#12202a', '#18303a', '#1e404a', '#285260', '#346676', '#427a88']);
// a forest lake: smooth deep water, lighter toward the shore and in glints, a darker ripple, reeds on its outer pixels
function lakePix(plan, x, y, i, at, river) { const K_ = plan.K, edge = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].some(j => j >= 0 && K_[j] !== K.WATER);
  if (edge) return hh(x, y) < 0.5 ? C.heath[1] : C.dirt[0];
  const n = vn(x * 0.06, y * 0.09) * 0.7 + vn(x * 0.21, y * 0.3) * 0.3, rip = ((x * 3 + y) % 7) < 2 && vn(x * 0.5 + 9, y * 0.2) > 0.78;
  const cur = river && ((x + Math.floor(y * 7.3)) % 17) < 3 && hh(x >> 2, y) < 0.35; /* streaks of the current */
  return LAKE[pickI(6, clamp(0.42 + (n - 0.5) * 0.45 + (rip || cur ? 0.16 : 0), 0, 1), x, y)]; }
function forestMeadowPix(x, y, b) {
  const n = vn(x * 0.18, y * 0.18), r = hh(x, y);
  if (b === -36) return r < 0.4 ? C.heath[pickI(5, 0.55 + (r - 0.2) * 0.6, x, y)] : C.dirt[pickI(4, 0.2 + (n - 0.5) * 0.5 + (r - 0.5) * 0.3, x, y)]; /* the reeds and mud round a lake */
  if (b === -32) return n > 0.64 ? C.heath[pickI(5, 0.75 + (r - 0.5) * 0.5, x, y)] : n < 0.3 ? C.heath[pickI(5, 0.3 + (r - 0.5) * 0.5, x, y)] : C.grass[pickI(4, 0.35 + (n - 0.5) * 0.6, x, y)];
  if (b === -33) return C === C_AUTUMN ? C.grass[pickI(4, 0.5 + (n - 0.5) * 0.5, x, y)] : r < 0.02 ? C.field.wheat[4] : r < 0.035 ? C.fruit[0] : C.grass[pickI(4, 0.5 + (n - 0.5) * 0.5, x, y)];
  if (b === -34) return r < 0.035 ? C.stone[3] : r < 0.06 ? C.char[1] : n > 0.5 ? C.heath[pickI(5, 0.4 + (r - 0.5) * 0.4, x, y)] : C.grass[pickI(4, 0.2 + (r - 0.5) * 0.4, x, y)];
  if (b === -39) return n > 0.55 || r < 0.2 ? C.dirt[pickI(4, 0.35 + (n - 0.5) * 0.6 + (r - 0.5) * 0.3, x, y)] : C.grass[pickI(4, 0.15 + (r - 0.5) * 0.4, x, y)]; // a gun site's trampled earth
  return r < 0.35 ? C.gravel[pickI(3, 0.5 + (r - 0.2), x, y)] : C.grass[pickI(4, 0.3 + (n - 0.5) * 0.4, x, y)]; // -35
}
// the cliffs' shadows: each face shades the ledge (or the sea) at its foot, the light coming from behind the cliff
function paintCliffShade(plan, put, y0, h) {
  const CL = plan.cliffs, Kr = plan.K;
  for (let k = 0; k < CL.foot.length; k++) for (let x = 0; x < plan.W; x++) { const f = CL.foot[k][x], len = (CL.rim[k][x] - f) * 0.35; if (f - len > y0 + h || f < y0) continue;
    for (let y = Math.floor(f - len); y < f; y++) { if (y < y0 || y >= y0 + h || y < 0) continue; const kk = Kr[y * plan.W + x]; if (kk === K.CRAG || kk === K.ROAD) continue; put(x, y, C.shadow, 0.42 * (1 - (f - y) / (len + 1))); } }
}
// The forest land (presets cliffCoast, coniferForest): its own builder, as the desert's is. Features by share of the length (P.features):
// - cliffs: the level opens over the sea; a ragged, very high coast climbs in three tiers of cliff with ledges between them, coves bitten
//   into it and sea stacks standing in the water. The road comes up from a slipway on the shingle of the main cove through a gorge cut into the
//   cliffs; a heath strip runs along the clifftop with a battery of casemates (arty slots), a radar, a lighthouse on a headland, and pillboxes and
//   flak pits on the ledges.
// - conifer: dense conifer forest. Single crowns in six sizes (old stands of big spruces, young growth, pine stands, a few larches), plantations of
//   young trees in rows, firebreaks with a track, clearings, clear-cuts with stumps and log piles, and forest roads (tank routes) that leave the
//   main road and join it again, or end at a timber depot.
// Enigma Run level 4 (preset ironForest, params.segs: the sortie's segments in order, { t, n }): each segment's feature at its share of the
// length. The fortified forest is the conifer forest with more guns and firebreaks. Until their own ground is built the clearing village,
// the hidden airbase and the valley are forest too (with more clearings, more roads, fewer guns); the approach opens into meadow before the castle.
// Ground dials (docs/ground-variety-plan.md): a segment may carry p = { dial: value }, which a builder reads for that segment only. groundDials keeps the
// dials a builder knows, clamped to [lo, hi] and rounded when the dial is a count; anything else is ignored, so a plan without p is exactly the plan it was.
const FOREST_DIALS = { roads: [0, 4, 1], rides: [0, 6, 1], plantations: [0, 4, 1], clearings: [0, 5, 1], cuts: [0, 4, 1], guns: [0, 9, 1], crowns: [0.2, 1.8, 0] }; // crowns: a factor on the chance of a natural crown, eased over 60 px at the stretch's ends // [lo, hi, 1 = a count]
const WINTER_DIALS = { treeK: [0, 2.5, 0], floorW: [-8, 24, 0] }; // tree density (a factor on the chance of a tree) and valley width (px added to the floor), eased in and out at the segment's ends
const DESERT_DIALS = { damage: [0, 1, 0], mix: [0, 1, 0] }; // an oasis's or hamlet's own damage and share of aged houses (mix works with wear > 0)
function groundDials(p, table) { const out = {}; if (p && typeof p === 'object') for (const k in table) if (typeof p[k] === 'number' && isFinite(p[k])) { const [lo, hi, cnt] = table[k], v = Math.min(hi, Math.max(lo, p[k])); out[k] = cnt ? Math.round(v) : v; } return out; }
const FOREST_BASE = { forest_conifer: { roads: 2, rides: 3, plantations: 2, clearings: 1, cuts: 1, guns: 3 }, forest_fortified: { roads: 1, rides: 4, plantations: 1, clearings: 1, cuts: 2, guns: 7 }, clearing_village: { roads: 0, rides: 1, clearings: 3, cuts: 2, guns: 2 },
  airbase_forest_hidden: { roads: 2, rides: 2, plantations: 2, clearings: 1, cuts: 1, guns: 4 }, valley: { roads: 1, rides: 2, plantations: 1, clearings: 2, cuts: 1, guns: 3 } }; // what each forest template holds when no dial is given
function ironForestFeatures(segs) {
  const n = segs.reduce((a, g) => a + g.n, 0), out = []; let at = 0;
  for (const g of segs) { const a0 = at / n, a1 = (at + g.n) / n; at += g.n;
    if (g.t === 'beach_cliff') out.push({ kind: 'cliffs', at0: a0, at1: a1 });
    else if (g.t === 'farmland_approach') out.push({ kind: 'approach', at0: a0, at1: a1 });
    else { const o = FOREST_BASE[g.t] || { roads: 1, rides: 2, clearings: 1, guns: 3 };
      out.push(Object.assign({ kind: 'conifer', at0: a0, at1: a1, seg: g.t }, o, groundDials(g.p, FOREST_DIALS))); } }
  return out;
}
function forestLand(o) {
  const P = Object.assign({}, PRESETS[o.preset] || PRESETS.cliffCoast, o.params || {}), seed = o.seed | 0, W = P.W, L = P.L | 0, N = W * L;
  const rnd = (tag, i, j = 0) => h32(h32(seed, tag), h32(i | 0, j | 0)) / 4294967296, TF = 41;
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()), t0 = now();
  const Kr = new Uint8Array(N).fill(K.WOOD), Br = new Int32Array(N).fill(-1);
  const idx = (x, y) => y * W + x, inB = (x, y) => x >= 0 && x < W && y >= 0 && y < L;
  const plan = { v: 1, tunnels: [], seed, preset: o.preset, W, L, P, K: Kr, B: Br, F: new Int32Array(N).fill(-1), parcels: [], U: new Float32Array(L), D: new Float32Array(L), mx: new Float32Array(L), aw: new Float32Array(L).fill(9),
    streets: [], items: [], trees: [], slots: [], craters: [], fires: [], squares: [], churches: [], parks: [], lots: [], bridges: [], boats: [], stage: {}, ships: [], shipLanes: [], obstacles: [], farms: [], coast: null, quarters: [], trainRuns: [], stars: [], civic: [], works: [], heaps: [], steam: [], basins: [], cranes: [],
    pits: [], coils: [], nets: [], conifers: [[], [], []], cliffs: null, forest: { rides: [], clearings: [], cuts: [], plantations: [], roads: [] } };
  const addItem = it => { it.id = plan.items.length; plan.items.push(it); return it; };
  const set = (x, y, k, b = -1) => { if (inB(x, y)) { const i = idx(x, y); Kr[i] = k; Br[i] = b; } };
  const slot = (kind, on, x, y, r, item) => { const c = { kind, on, x: Math.round(x), y: Math.round(y), r, id: plan.slots.length }; if (item !== undefined) c.item = item; plan.slots.push(c); return c; };
  let nSeed = 0; const sd = () => h32(seed, 94000 + nSeed++);
  const feats = P.segs ? ironForestFeatures(P.segs) : P.features || [], span = F => [Math.round(L * F.at0), Math.round(L * F.at1)];
  if (P.autumn) for (const F of feats) if (F.seg === 'valley') Object.assign(F, { roads: 0, rides: 1, plantations: 0, clearings: 1, cuts: 0, guns: 2, river: true }); /* the first loop's valley: a river along the strip (4c), so no forest roads or clear-cuts of its own */
  const isWood = (x, y) => inB(x, y) && Kr[idx(x, y)] === K.WOOD;
  const lap = name => { plan.stage[name] = +(now() - t0).toFixed(2); };

  // 1. the cliff coast (decides where the road begins)
  let road0y = 0, roadX0 = null, rimTop = null; const RX = new Float32Array(L).fill(NaN);
  const CF = feats.find(F => F.kind === 'cliffs');
  if (CF) {
    const a = Math.round(L * CF.at0), seaRows = CF.sea || 56, ph = rnd(TF, 1) * 6.283, NT = 3, FH = CF.faces || [46, 36, 30], LW = CF.ledges || [15, 19];
    // coves: the main one with the shingle, the slipway and the road (in the middle of the strip), often a smaller one beside it
    const coves = [{ x: Math.round(lerp(72, 152, rnd(TF, 2))), w: 28 + rnd(TF, 3) * 8, d: 46 + rnd(TF, 4) * 14, road: true }];
    if (rnd(TF, 5) < 0.8) { const s = coves[0].x < 112 ? 1 : -1; coves.push({ x: Math.round(clamp(coves[0].x + s * (68 + rnd(TF, 6) * 34), 28, 196)), w: 16 + rnd(TF, 7) * 8, d: 26 + rnd(TF, 8) * 14 }); }
    const coveAt = (x, k) => coves.reduce((s, cv) => { const u = (x + 0.5 - cv.x) / (cv.w * (1 + k * 0.4)); return s + (Math.abs(u) < 1 ? cv.d * (1 - k * 0.3) * (0.5 + 0.5 * Math.cos(u * Math.PI)) : 0); }, 0); // shallower and wider in the upper tiers
    const sh = new Float32Array(W), foot = [], rim = [];
    for (let x = 0; x < W; x++) sh[x] = a + seaRows + (vn(x * 0.05, 3 + ph) - 0.5) * 16 + Math.sin(x * 0.09 + ph) * 2 + coveAt(x, 0);
    let base = 0;
    for (let k = 0; k < NT; k++) { const fo = new Float32Array(W), ri = new Float32Array(W);
      for (let x = 0; x < W; x++) { const notch = Math.max(0, vn(x * 0.28, 10 + k * 7 + ph) - 0.7) * 34; // gullies notched into the rim
        fo[x] = k === 0 ? sh[x] : Math.max(rim[k - 1][x] + 3, a + seaRows + base + (vn(x * 0.04, 20 + k * 5 + ph) - 0.5) * 18 + coveAt(x, k));
        ri[x] = fo[x] + Math.max(10, FH[k] * (0.72 + 0.56 * vn(x * 0.06, 30 + k * 3 + ph)) - notch); }
      foot.push(fo); rim.push(ri); base += FH[k] + (LW[k] || 0); }
    // stacks in the sea, clear of the main cove's approach
    const stacks = []; for (let q = 0; q < 40 && stacks.length < 2 + Math.floor(rnd(TF, 9) * 3); q++) { const r = 4 + Math.round(rnd(TF, 10, q) * 5), x = Math.round(lerp(12, W - 12, rnd(TF, 11, q))), hgt = 9 + Math.round(rnd(TF, 12, q) * 9), ry = r * 0.6;
      const y = Math.round(lerp(a + 14, a + seaRows - 8, rnd(TF, 13, q))); if (Math.abs(x - coves[0].x) < 34) continue;
      let ok = true; for (let xx = x - r - 3; ok && xx <= x + r + 3; xx++) { if (xx < 0 || xx >= W) { ok = false; break; } if (y + hgt + ry + 7 > sh[xx]) ok = false; } if (!ok || stacks.some(s => Math.abs(s.x - x) < s.r + r + 8 && Math.abs(s.y - y) < s.hgt + hgt)) continue;
      stacks.push({ x, y, r, ry, hgt }); }
    // rasterise: sea, the rocky foot or the shingle, the tiers' faces and the ledges between them; the plateau above stays forest
    const top = rim[NT - 1]; rimTop = top;
    for (let x = 0; x < W; x++) { const cv = coves[0], u = (x + 0.5 - cv.x) / cv.w, shingle = Math.abs(u) < 0.8 ? Math.round(14 * Math.cos(u * 1.95)) : 0, rk = 2 + Math.round(vn(x * 0.2, 5) * 3);
      for (let y = 0; y < Math.ceil(top[x]); y++) { if (y < a) continue; const i = idx(x, y); Br[i] = -1;
        if (y < sh[x] - Math.max(rk, shingle)) Kr[i] = K.SEA; else if (y < sh[x]) Kr[i] = shingle > rk ? K.BEACH : K.ROCK;
        else { let kk = K.LEDGE, bb = -1; for (let k = 0; k < NT; k++) if (y >= foot[k][x] && y < rim[k][x]) { kk = K.CRAG; bb = -40 - k; break; } Kr[i] = kk; Br[i] = bb; } } }
    stacks.forEach((s, si) => { s.e = new Float32Array(2 * s.r + 1); for (let x = s.x - s.r; x <= s.x + s.r; x++) { const u = (x + 0.5 - s.x) / s.r; if (Math.abs(u) >= 1) continue; const e = Math.sqrt(1 - u * u) * s.ry * (0.75 + 0.5 * vn(x * 0.45, si * 9 + 1)); s.e[x - s.x + s.r] = e;
      for (let y = Math.round(s.y - e); y < Math.round(s.y + s.hgt + e); y++) set(x, y, y < Math.round(s.y - e + s.hgt) ? K.CRAG : K.LEDGE, y < Math.round(s.y - e + s.hgt) ? -60 - si : -61 - si); } });
    // the road's gorge: from the main cove's shingle up through every tier to the plateau, winding a little; walls either side
    const cv = coves[0], yR0 = Math.round(sh[cv.x] - 6), yR1 = Math.round(top[cv.x] + 14), ph2 = rnd(TF, 14) * 6.283, gw = 12, G = { rx: new Float32Array(L).fill(NaN), ww: new Float32Array(L), gw, y0: yR0, y1: yR1 };
    for (let y = yR0; y <= Math.min(L - 1, yR1 + 40); y++) { RX[y] = cv.x + 9 * Math.sin((y - yR0) * 0.03 + ph2) - 9 * Math.sin(ph2); G.rx[y] = RX[y]; }
    for (let y = yR0; y <= yR1; y++) { const rx = G.rx[y], ww = 6 * smooth(yR0, yR0 + 10, y) * (1 - smooth(yR1 - 18, yR1, y)); G.ww[y] = ww;
      for (let x = Math.floor(rx - gw - 7); x <= rx + gw + 7; x++) { if (!inB(x, y)) continue; const i = idx(x, y), d = Math.abs(x + 0.5 - rx); if (Kr[i] === K.SEA || Kr[i] === K.BEACH) continue;
        if (d < gw) { Kr[i] = K.LEDGE; Br[i] = -36; } else if (d < gw + ww && (Kr[i] === K.CRAG || Kr[i] === K.LEDGE || Kr[i] === K.WOOD || Kr[i] === K.ROCK)) { Kr[i] = K.CRAG; Br[i] = x < rx ? -50 : -51; } } }
    plan.cliffs = { NT, foot, rim, sh, coves, stacks, gorge: G, a, seaRows };
    road0y = yR0; roadX0 = cv.x;
    // the slipway: concrete from the road down into the water, a landing barge moored beside it
    for (let y = yR0 - 9; y < yR0 + 2; y++) for (let x = Math.round(RX[yR0] - 4); x <= RX[yR0] + 4; x++) if (inB(x, y) && (Kr[idx(x, y)] === K.SEA || Kr[idx(x, y)] === K.BEACH || Kr[idx(x, y)] === K.ROCK)) set(x, y, K.APRON);
    for (let dy = 14, done = false; !done && dy < 70; dy += 3) for (const sd2 of [1, -1]) { const bx = sd2 > 0 ? Math.round(RX[yR0] + 7) : Math.round(RX[yR0] - 27), by = yR0 - dy; let ok = by > a + 2; // (the first berth on open water out from the slipway)
      for (let y = by - 2; ok && y < by + 9; y++) for (let x = bx - 2; x < bx + 22; x++) if (!inB(x, y) || Kr[idx(x, y)] !== K.SEA) { ok = false; break; } if (ok) { plan.boats.push({ x0: bx, y0: by, w: 20, h: 7, cargo: 2, dmg: 0 }); done = true; break; } }
    // the clifftop: a heath strip along the rim, then the forest
    const hs = CF.heath || 22; for (let x = 0; x < W; x++) for (let y = Math.ceil(top[x]); y < top[x] + hs + vn(x * 0.07, 40) * 10; y++) if (isWood(x, y)) set(x, y, K.MEADOW, -32);
    lap('cliffs');
  }

  // 1b. the approach to the castle (feature approach): the forest opens into meadow with copses; a defence line across it (wire, a trench,
  // pillboxes either side of the road)
  for (const F of feats) { if (F.kind !== 'approach') continue; const [a, b] = span(F);
    for (let y = Math.max(0, a - 30); y < Math.min(L, b); y++) { for (let x = 0; x < W; x++) { const i = idx(x, y); if (Kr[i] !== K.WOOD) continue; const e = y - a + (vn(x * 0.06, 71) - 0.5) * 50; if (e < 0) continue; if (vn(x * 0.05 + 3, y * 0.05) > 0.7 - Math.min(0.12, e * 0.0005)) continue; Kr[i] = K.MEADOW; Br[i] = -33; } }
    F.line = Math.round(lerp(a, b, 0.45)); }

  // 2. the main road: up the gorge, then a forest road along the strip (a tank route, 9 px), with a verge
  { const c0 = 70 + rnd(TF, 20) * 84, amp = 10 + rnd(TF, 21) * 16, fr = 0.004 + rnd(TF, 22) * 0.004, ph = rnd(TF, 23) * 6.283;
    for (let y = 0; y < L; y++) { let m = clamp(c0 + amp * Math.sin(y * fr + ph) + 6 * Math.sin(y * 0.017 + ph * 2), 34, W - 34);
      if (!isNaN(RX[y])) { const yr = plan.cliffs.gorge.y1; m = lerp(RX[y], m, smooth(yr, yr + 40, y)); } else if (y < road0y && roadX0 !== null) m = RX[road0y];
      if (P.roadEnd !== undefined) m = lerp(m, P.roadEnd, smooth(L - 260, L - 40, y)); // (the castle road's x at the plan's end)
      plan.mx[y] = P.road0 !== undefined && !CF ? lerp(P.road0, m, smooth(0, 200, y)) : m; }
    const ar = { cls: 'arterial', axis: 'v', tank: true, pts: [], y0: road0y, y1: L - 1 }; ar.id = plan.streets.length; plan.streets.push(ar);
    for (let y = road0y; y < L; y++) { ar.pts.push([plan.mx[y], y, 9]); for (let x = Math.floor(plan.mx[y] - 6); x <= plan.mx[y] + 6; x++) { if (!inB(x, y)) continue; const d = Math.abs(x + 0.5 - plan.mx[y]), k = Kr[idx(x, y)];
      if (d < 4.5) set(x, y, K.ROAD, -2 - ar.id); else if (d < 6 && (k === K.WOOD || k === K.MEADOW)) set(x, y, K.MEADOW, -35); } } }
  const MX = y => plan.mx[clamp(Math.round(y), 0, L - 1)];

  // 3. the clifftop's defences: casemates along the rim (arty), a radar, a lighthouse on a headland; on the ledges pillboxes and flak pits
  if (plan.cliffs) { const CL = plan.cliffs, top = CL.rim[CL.NT - 1];
    const heathRect = (x0, y0, w, h) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (!inB(x, y) || Kr[idx(x, y)] !== K.MEADOW || Br[idx(x, y)] !== -32) return false; return true; };
    let nCas = 0; for (const fx of [0.16, 0.5, 0.84, 0.33, 0.67]) { if (nCas >= 3) break; const cx = Math.round(fx * W); if (Math.abs(cx - MX(top[cx] + 8)) < 22) continue; const y0 = Math.round(Math.max(top[cx - 7] || 0, top[cx], top[cx + 6] || 0) + 4);
      if (!heathRect(cx - 7, y0, 14, 10)) continue; const it = addItem({ t: 'works', label: 'Casemate', part: 'casemate', x0: cx - 7, y0, w: 14, h: 10, ori: 'h', style: 'flat', sea: -1, seed: sd(), dmg: 0 });
      for (let y = y0; y < y0 + 10; y++) for (let x = cx - 7; x < cx + 7; x++) set(x, y, K.BLDG, it.id); slot('arty', 'pad', cx, y0 + 5, 6, it.id); nCas++; }
    { const cands = []; for (let x = 20; x < W - 20; x += 4) if (Math.abs(x - MX(top[x])) > 30) cands.push(x); cands.sort((p, q) => top[p] - top[q]); // the lighthouse on the most seaward headland; the radar on the heath
      for (const lx of cands) { const ly = [6, 9, 12, 15].map(d => Math.round(top[lx] + d)).find(yy => heathRect(lx - 5, yy - 5, 11, 11)); if (ly === undefined) continue; const it = addItem({ t: 'works', label: 'Lighthouse', part: 'lighthouse', round: true, x0: lx - 5, y0: ly - 5, w: 11, h: 11, acx: lx, acy: ly, r: 5, seed: sd(), dmg: 0 });
        for (let y = it.y0; y < it.y0 + it.h; y++) for (let x = it.x0; x < it.x0 + it.w; x++) if (Math.hypot(x + 0.5 - lx, y + 0.5 - ly) < 5.5) set(x, y, K.BLDG, it.id); break; }
      for (const rx of Array.from({ length: 31 }, (_, k) => k % 2 ? 112 + (k + 1) * 3 : 112 - k * 3)) { const ry = Math.round(top[rx] + 14); if (rx < 10 || rx > W - 10 || Math.abs(rx - MX(ry)) < 22 || !heathRect(rx - 6, ry - 6, 13, 13)) continue; const it = addItem({ t: 'works', label: 'Radar', part: 'radar', round: true, x0: rx - 6, y0: ry - 6, w: 13, h: 13, acx: rx, acy: ry, r: 6, seed: sd(), dmg: 0 });
        for (let y = it.y0; y < it.y0 + it.h; y++) for (let x = it.x0; x < it.x0 + it.w; x++) if (Math.hypot(x + 0.5 - rx, y + 0.5 - ry) < 6.5) set(x, y, K.BLDG, it.id); break; } }
    // on the ledges (the widest stretches, clear of the gorge): a pillbox facing the sea, flak pits in their sandbag rings
    const ledgeOK = (cx, cy, r) => { for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) if (!inB(x, y) || Kr[idx(x, y)] !== K.LEDGE || Br[idx(x, y)] !== -1) return false; return true; };
    let nPb = 0, nFl = 0; for (let k = 0; k < CL.NT - 1; k++) for (let q = 0; q < 40; q++) { const x = Math.round(lerp(14, W - 14, rnd(TF, 30 + k, q))), cy = Math.round((CL.rim[k][x] + CL.foot[k + 1][x]) / 2); if (Math.abs(x - CL.gorge.rx[clamp(cy, CL.gorge.y0, CL.gorge.y1)]) < 24) continue;
      if (k === 0 && nPb < 2 && ledgeOK(x, cy, 4)) { const it = addItem({ t: 'works', label: 'Pillbox', part: 'pillbox', round: true, x0: x - 4, y0: cy - 4, w: 9, h: 9, acx: x, acy: cy, r: 4, sea: -1, seed: sd(), dmg: 0 }); for (let y = it.y0; y < it.y0 + 9; y++) for (let xx = it.x0; xx < it.x0 + 9; xx++) if (Math.hypot(xx + 0.5 - x, y + 0.5 - cy) < 4.5) set(xx, y, K.BLDG, it.id); slot('bunker', 'ledge', x, cy, 5, it.id); nPb++; continue; }
      if (k === 1 && nFl < 2 && ledgeOK(x, cy, 5) && !plan.pits.some(p => Math.abs(p.x - x) < 40)) { plan.pits.push({ x, y: cy, r: 5 }); slot('flak', 'pit', x, cy, 5); nFl++; } }
    lap('defences'); }

  // 3b. the valley's river (the first loop, F.river), carved before the forest's open ground so that clearings, rides and gun sites keep to the dry land: a wide river along one side of the strip, winding a little, entering and leaving through the strip's edge, with a
  // harbour on its road-side bank: a quay and three piers. Water is K.WATER, tag -18; reeds (K.MEADOW, -36) on its banks. Placed after the main road, on the side
  // and at the distance where 10 px all round stay clear of the road; with no such place the valley has no river.
  if (P.autumn) { const rivers = plan.rivers2 = [], GAP = 10, free2 = (k, b) => (k === K.WOOD && b === -1) || (k === K.MEADOW && b >= -35 && b <= -32), sm = u => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
    feats.forEach((F, fi) => { if (!F.river) return; const [a, b] = span(F), ph = rnd(90 + fi, 1) * 6.283; let pick = null;
      const nf = []; for (let y = Math.max(0, a - 16); y < Math.min(L, b + 16); y++) for (let x = 0; x < W; x++) { const i = idx(x, y); if (!free2(Kr[i], Br[i])) nf.push(x, y); }
      const mk = (side, base) => { const R = { side, base, a, b, ph }; const se = u => { u = u <= 0 ? 0 : u >= 1 ? 1 : u; return u * u * u * (u * (u * 6 - 15) + 10); }; /* smootherstep: no kink where the river leaves the edge */ R.f = y => Math.min(se((y - a) / (0.3 * (b - a))), se((b - y) / (0.3 * (b - a))));
        R.c = y => base + 4 * Math.sin(y * 0.011 + ph) + (1 - R.f(y)) * 84; R.hw = y => (31 + 1.5 * Math.sin(y * 0.03 + ph * 2)) * (0.72 + 0.28 * R.f(y));
        R.d = (x, y) => R.hw(y) - Math.abs((side > 0 ? x : W - 1 - x) + 0.5 - R.c(y)) + (vn(x * 0.11 + 70, y * 0.11) - 0.5) * 4; return R; }; /* above 0: water */
      const clear = R => { for (let q = 0; q < nf.length; q += 2) { const x = nf[q], y = nf[q + 1]; if (y < a - 8 || y > b + 8) continue; if (R.d(x, y) > -(GAP + 4)) return false; } return true; };
      const sides = rnd(95 + fi, 1) < 0.5 ? [1, -1] : [-1, 1];
      for (const base of [174, 170, 178, 166, 182, 162]) { for (const side of sides) { const R = mk(side, base); if (clear(R)) { pick = R; break; } } if (pick) break; }
      if (!pick) return; rivers.push({ side: pick.side, base: pick.base, a, b, cx: [], hw: [] }); /* (cx, hw: the centre line and half-width at each row a to b, for the game's boats) */
      const R = pick, xb = y => Math.round((R.side > 0 ? R.c(y) - R.hw(y) : W - 1 - (R.c(y) - R.hw(y)))); /* the road-side bank's x, at row y */
      for (let y = a - 4; y <= b + 4; y++) for (let x = 0; x < W; x++) { if (!inB(x, y)) continue; const i = idx(x, y), d = R.d(x, y); if (d > 0) { Kr[i] = K.WATER; Br[i] = -18; } else if (d > -3 && Kr[i] !== K.WATER) { Kr[i] = K.MEADOW; Br[i] = -36; } }
      const qa = Math.round(a + 0.5 * (b - a)), qb = qa + 84, bank = R.side > 0 ? -1 : 1; /* the harbour: a quay along the bank, three piers out over the water */
      for (let y = qa; y <= qb; y++) for (let k = 0; k <= 8; k++) { const x = xb(y) + bank * k * (R.side > 0 ? 1 : 1) * (R.side > 0 ? 1 : 1); if (!inB(x, y)) continue; const i = idx(x, y); if (Kr[i] === K.WATER) continue; Kr[i] = K.QUAY; Br[i] = -13; }
      for (let q = 0; q < 3; q++) { const y0 = qa + 10 + q * 28; for (let dy = 0; dy < 3; dy++) for (let k = -2; k < 16; k++) { const x = xb(y0 + dy) - bank * k; if (!inB(x, y0 + dy)) continue; const i = idx(x, y0 + dy); if (Kr[i] === K.WATER || Kr[i] === K.QUAY) { Kr[i] = K.QUAY; Br[i] = -14; } } }
      for (let y = a; y <= b; y++) { const rv = rivers[rivers.length - 1]; rv.cx.push(Math.round((R.side > 0 ? R.c(y) : W - 1 - R.c(y)) * 10) / 10); rv.hw.push(Math.round(R.hw(y) * 10) / 10); }
      rivers[rivers.length - 1].qa = qa; rivers[rivers.length - 1].qb = qb; });
    lap('valley'); }

  // 4. the forest's open ground and its roads, per conifer feature: firebreaks with a track, clearings, clear-cuts with log piles, plantations
  // of young trees in rows, and forest roads (tank routes) that leave the main road and join it again, or end at a timber depot
  const blob = (cx, cy, rx, ry, tag, fn) => { for (let y = Math.floor(cy - ry - 4); y <= cy + ry + 4; y++) for (let x = Math.floor(cx - rx - 4); x <= cx + rx + 4; x++) { if (!inB(x, y)) continue; const e = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry) + (vn(x * 0.12 + tag, y * 0.12) - 0.5) * 0.45; if (e < 1) fn(x, y); } };
  const sideOf = y => (W - MX(y) > MX(y) ? 1 : -1); // the roomier side of the main road
  feats.forEach((F, fi) => { if (F.kind !== 'conifer') return; const [a, b] = span(F), len = b - a, FT = 100 + fi * 20;
    // forest roads first, so the rest keeps clear of them
    for (let q = 0; q < (F.roads || 0); q++) { const ya = Math.round(lerp(a, b, (q + 0.12) / F.roads)) + 20, yb = Math.min(b - 30, ya + Math.round(lerp(220, 340, rnd(FT, 1, q)))), s = sideOf((ya + yb) / 2), dead = q % 2 === 1 && rnd(FT, 2, q) < 0.6;
      if (yb - ya < 140) continue; const tx = s > 0 ? lerp(W - 36, W - 22, rnd(FT, 3, q)) : lerp(22, 36, rnd(FT, 3, q));
      const st = { cls: 'collector', axis: 'v', tank: true, gravel: true, pts: [], y0: ya, y1: dead ? yb - 60 : yb }; st.id = plan.streets.length; plan.streets.push(st);
      for (let y = ya; y <= st.y1; y++) { const f = smooth(ya, ya + 80, y) * (dead ? 1 : 1 - smooth(yb - 80, yb, y)), x0 = lerp(MX(y), tx + 5 * Math.sin(y * 0.02 + q), f); if (Math.abs(x0 - MX(y)) < 2 && y > ya + 40) continue; st.pts.push([x0, y, 8]);
        for (let x = Math.floor(x0 - 6); x <= x0 + 6; x++) { if (!inB(x, y)) continue; const d = Math.abs(x + 0.5 - x0), k = Kr[idx(x, y)]; if (k === K.ROAD) continue; if (d < 4) set(x, y, K.ROAD, -2 - st.id); else if (d < 5.5 && (k === K.WOOD || k === K.MEADOW)) set(x, y, K.MEADOW, -35); } }
      plan.forest.roads.push({ id: st.id, ya, yb: st.y1, dead });
      if (dead) { const dy = st.y1, dx = Math.round(st.pts[st.pts.length - 1][0]); blob(dx, dy + 14, 22, 18, 7 + q, (x, y) => { if (isWood(x, y)) set(x, y, K.MEADOW, -34); }); // a timber depot at the road's end: stacked logs in rows
        for (let k = 0; k < 6; k++) { const hx = dx - 14 + (k % 3) * 14, hy = dy + 8 + Math.floor(k / 3) * 12; if (inB(hx, hy) && Kr[idx(hx, hy)] === K.MEADOW) plan.heaps.push({ x: hx, y: hy, r: 4, logs: true }); } } }
    // firebreaks: straight cleared rides across the strip, a track along some of them
    for (let y = a + 90 + Math.round(rnd(FT, 10) * 80), q = 0; y < b - 40 && (F.rides === undefined || q < F.rides); y += 190 + Math.round(rnd(FT, 11, q) * 120), q++) {
      const sl = (rnd(FT, 12, q) - 0.5) * 0.5, hw = 3 + Math.round(rnd(FT, 13, q) * 1.5), trk = rnd(FT, 14, q) < 0.6; plan.forest.rides.push({ y, sl, hw, track: trk });
      for (let x = 0; x < W; x++) { const yc = y + (x - W / 2) * sl; for (let yy = Math.floor(yc - hw - 1); yy <= yc + hw + 1; yy++) { if (!inB(x, yy) || !isWood(x, yy)) continue; const d = Math.abs(yy + 0.5 - yc); if (d < hw) set(x, yy, trk && d < 1.6 ? K.TRACK : K.MEADOW, trk && d < 1.6 ? -1 : -32); } } }
    // plantations: blocks of young trees in rows (marked on the forest floor, Br -37 young, -38 pole stage)
    for (let q = 0, got = 0; q < 6 * (F.plantations || 0) && got < (F.plantations || 0); q++) { const pw = Math.round(lerp(48, 84, rnd(FT, 20, q))), ph2 = Math.round(lerp(40, 80, rnd(FT, 21, q))), y0 = Math.round(lerp(a + 20, b - ph2 - 20, rnd(FT, 22, q))), s = (rnd(FT, 23, q) < 0.5 ? 1 : -1) * (q % 2 ? -1 : 1);
      const x0 = s > 0 ? Math.round(Math.max(MX(y0), MX(y0 + ph2)) + 12) : Math.round(Math.min(MX(y0), MX(y0 + ph2)) - 12 - pw), age = rnd(FT, 24, q) < 0.5 ? -37 : -38; if (x0 < 2 || x0 + pw > W - 2 || plan.forest.plantations.some(o => o.y0 < y0 + ph2 + 20 && y0 < o.y0 + o.h + 20)) continue; got++;
      for (let y = y0; y < y0 + ph2; y++) for (let x = x0; x < x0 + pw; x++) if (isWood(x, y)) Br[idx(x, y)] = age; plan.forest.plantations.push({ x0, y0, w: pw, h: ph2, age }); }
    // clearings and clear-cuts on the roomier side
    const nCl = F.clearings || 0, nCu = F.cuts || 0, c0n = plan.forest.clearings.length, u0n = plan.forest.cuts.length, hasCl = () => plan.forest.clearings.length - c0n, hasCu = () => plan.forest.cuts.length - u0n; // (counted per feature)
    for (let q = 0; q < 5 * (nCl + nCu) && (hasCl() < nCl || hasCu() < nCu); q++) { const cut = hasCl() >= nCl || (hasCu() < nCu && q % 2 === 1); const cy = Math.round(lerp(a + 40, b - 40, rnd(FT, 30, q))), s = sideOf(cy), m = MX(cy), rx = Math.round(lerp(16, 26, rnd(FT, 31, q))), ry = Math.round(lerp(18, 34, rnd(FT, 32, q)));
      const cx = Math.round(clamp(m + s * (rx + 18 + rnd(FT, 33, q) * 20), rx + 4, W - rx - 4)); let n = 0; blob(cx, cy, rx, ry, 30 + q, (x, y) => { if (isWood(x, y) && Br[idx(x, y)] === -1) { set(x, y, K.MEADOW, cut ? -34 : -33); n++; } }); if (n < 200) continue;
      (cut ? plan.forest.cuts : plan.forest.clearings).push({ x: cx, y: cy, rx, ry });
      if (cut) for (let k = 0; k < 3; k++) { const hx = cx + Math.round((rnd(FT, 34, q * 3 + k) - 0.5) * rx), hy = cy + Math.round((rnd(FT, 35, q * 3 + k) - 0.5) * ry); if (inB(hx, hy) && Kr[idx(hx, hy)] === K.MEADOW) plan.heaps.push({ x: hx, y: hy, r: 3, logs: true }); }
      else { const hx = cx - 4, hy = cy - 3; let ok = true; for (let y = hy - 1; y < hy + 8; y++) for (let x = hx - 1; x < hx + 10; x++) if (!inB(x, y) || Kr[idx(x, y)] !== K.MEADOW) ok = false; // a forester's hut
        if (ok) { const it = addItem({ t: 'works', label: "Forester's hut", x0: hx, y0: hy, w: 9, h: 7, ori: 'h', style: 'gable', roof: 2, seed: sd(), dmg: 0 }); for (let y = hy; y < hy + 7; y++) for (let x = hx; x < hx + 9; x++) set(x, y, K.BLDG, it.id); } } } });
  // the forest's guns (owner: a fiercer forest, bunkers and flak in the open parts). Per conifer feature (F.guns sites per 1000 px, default 4):
  // - flak sites cut into the trees beside the road: a patch of trampled earth (Br -39) with two or three flak pits in sandbag rings, ammunition under a net;
  // - a bunker where a firebreak crosses the main road (a pillbox on the ride beside the road, its slit to the south), a Tobruk pit across the road;
  // - in each clearing a flak pit, and an AA tower in the largest; in each clear-cut an artillery pit under a net;
  // - shell craters on the open ground round the guns.
  const pitOK = (cx, cy, r) => { for (let y = cy - r - 1; y <= cy + r + 1; y++) for (let x = cx - r - 1; x <= cx + r + 1; x++) { if (!inB(x, y)) return false; const k = Kr[idx(x, y)]; if (k !== K.MEADOW || Br[idx(x, y)] === -35) return false; } return !plan.pits.some(p => Math.hypot(p.x - cx, p.y - cy) < p.r + r + 4); };
  const pit = (cx, cy, r, kind) => { if (!pitOK(cx, cy, r)) return null; const p = { x: cx, y: cy, r }; plan.pits.push(p); slot(kind, 'pit', cx, cy, r); return p; };
  const net = (x, y, rx, ry, under) => plan.nets.push({ x, y, rx, ry, s: plan.nets.length * 7.3, under });
  const crater = (x, y, r) => { for (const [dx, dy] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) { const xx = x + dx, yy = y + dy; if (!inB(xx, yy)) return; const k = Kr[idx(xx, yy)]; if (k !== K.MEADOW && k !== K.LEDGE && k !== K.TRACK) return; } plan.craters.push({ x, y, r }); };
  const round = (part, label, cx, cy, r, extra) => { for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) if (!inB(x, y) || Kr[idx(x, y)] !== K.MEADOW) return null; const it = addItem(Object.assign({ t: 'works', label, part, round: true, x0: cx - r, y0: cy - r, w: 2 * r + 1, h: 2 * r + 1, acx: cx, acy: cy, r, seed: sd(), dmg: 0 }, extra || {}));
    for (let y = it.y0; y < it.y0 + it.h; y++) for (let x = it.x0; x < it.x0 + it.w; x++) if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < r + 0.5) set(x, y, K.BLDG, it.id); return it; };
  plan.forest.sites = [];
  feats.forEach((F, fi) => { if (F.kind !== 'conifer' || F.guns === 0) return; const [a, b] = span(F), FT = 300 + fi * 20, per = F.guns || 4, n = Math.max(1, Math.round((b - a) / 1000 * per));
    // flak sites beside the road, spread along the feature, alternating sides where there is room
    for (let q = 0, got = 0; q < n * 6 && got < n; q++) { const cy = Math.round(lerp(a + 60, b - 60, ((got + 0.5) / n) + (rnd(FT, 1, q) - 0.5) * 0.5 / n)), m = MX(cy), s = (q + got) % 2 ? 1 : -1, rx = 15 + Math.round(rnd(FT, 2, q) * 4), ry = 13 + Math.round(rnd(FT, 3, q) * 5);
      const cx = Math.round(m + s * (rx + 8)); if (cx - rx < 4 || cx + rx > W - 4) continue; const cut = new Set(); let all = 0; blob(cx, cy, rx, ry, 50 + q, (x, y) => { all++; if (isWood(x, y)) cut.add(idx(x, y)); }); if (cut.size < all * 0.85) continue; // (a plantation may give way)
      const fits = ([px, py]) => { for (let y = py - 5; y <= py + 5; y++) for (let x = px - 5; x <= px + 5; x++) if (!cut.has(idx(x, y))) return false; return !plan.pits.some(p => Math.hypot(p.x - px, p.y - py) < p.r + 8); };
      const spots = [[-0.42, 0.28], [0.42, 0.28], [0, -0.38], [-0.34, -0.32], [0.34, -0.32]].map(([dx, dy]) => [Math.round(cx + dx * rx), Math.round(cy + dy * ry)]).filter(fits);
      if (spots.length < 2) continue; for (const i of cut) { Kr[i] = K.MEADOW; Br[i] = -39; } for (const [px, py] of spots.slice(0, 3)) pit(px, py, 4, 'flak'); got++; net(Math.round(cx + s * rx * 0.1), Math.round(cy - ry * 0.05), 5, 4, true); plan.forest.sites.push({ kind: 'flak', x: cx, y: cy });
      for (let k = 0; k < 3; k++) crater(Math.round(cx + (rnd(FT, 4, q * 3 + k) - 0.5) * rx * 1.6), Math.round(cy + (rnd(FT, 5, q * 3 + k) - 0.5) * ry * 1.6), 2 + Math.round(rnd(FT, 6, q * 3 + k) * 2)); }
    // bunkers where the firebreaks cross the main road
    for (const rd of plan.forest.rides) { if (rd.y < a || rd.y > b) continue; const m = MX(rd.y), ry = x => rd.y + (x - W / 2) * rd.sl;
      for (const s of [1, -1]) { const x0 = Math.round(m + s * 7), x1 = Math.round(m + s * 60), pts = []; for (let x = x0; s > 0 ? x <= x1 : x >= x1; x += s * 3) { if (x < 2 || x > W - 3) break; const k = Kr[idx(x, Math.round(ry(x) - rd.hw - 1))]; pts.push([x, Math.round(ry(x) - rd.hw + 1)]); } if (pts.length > 4) plan.coils.push(pts); } // wire along the ride's south edge, either side of the road
      for (const s of [1, -1]) { const cx = Math.round(m + s * 13), cy = Math.round(ry(cx) + rd.hw + 3);
        blob(cx, cy, 9, 7, 70 + s, (x, y) => { const k = Kr[idx(x, y)], bb = Br[idx(x, y)]; if (k === K.WOOD || (k === K.MEADOW && bb !== -35)) set(x, y, K.MEADOW, -39); }); // a pad behind the wire
        const it = round(s > 0 ? 'pillbox' : 'tobruk', s > 0 ? 'Pillbox' : 'Tobruk pit', cx, cy, s > 0 ? 3 : 2, { sea: -1 }); if (it && s > 0) { slot('bunker', 'ride', cx, cy, 4, it.id); plan.forest.sites.push({ kind: 'bunker', x: cx, y: cy }); } } }
    // the clearings and clear-cuts in this feature
    let big = null; for (const c of plan.forest.clearings) { if (c.y < a || c.y > b) continue; if (!big || c.rx * c.ry > big.rx * big.ry) big = c; const p = pit(Math.round(c.x + c.rx * 0.4), Math.round(c.y - c.ry * 0.35), 4, 'flak'); if (p) crater(c.x - Math.round(c.rx * 0.4), c.y - Math.round(c.ry * 0.4), 3); }
    if (big && pitOK(big.x, Math.round(big.y + big.ry * 0.4), 4)) { slot('aatower', 'clearing', big.x, Math.round(big.y + big.ry * 0.4), 6); plan.forest.sites.push({ kind: 'aatower', x: big.x, y: Math.round(big.y + big.ry * 0.4) }); }
    for (const c of plan.forest.cuts) { if (c.y < a || c.y > b) continue; let p = null; for (const [dx, dy] of [[0, 0], [0.3, 0.2], [-0.3, -0.2], [0.3, -0.3], [-0.3, 0.3]]) if (!p) p = pit(Math.round(c.x + dx * c.rx), Math.round(c.y + dy * c.ry), 5, 'arty'); if (p) { net(p.x, p.y, 7, 6, true); plan.forest.sites.push({ kind: 'arty', x: p.x, y: p.y }); } } });
  for (const F of feats) { if (F.kind !== 'approach' || F.line === undefined) continue; const ly = F.line, m = MX(ly); // the fortification line before the castle
    for (const s of [1, -1]) { const pts = []; for (let x = Math.round(m + s * 8); s > 0 ? x < W - 2 : x > 1; x += s * 3) pts.push([x, ly - 4]); plan.coils.push(pts); }
    for (let x = 4; x < W - 4; x++) { if (Math.abs(x - m) < 9) continue; const yy = ly + 4 + Math.round(Math.abs(((x >> 3) & 1) ? (x & 7) : 7 - (x & 7)) * 0.5); for (const d of [0, 1]) { const i = idx(x, yy + d); if (Kr[i] === K.MEADOW || Kr[i] === K.WOOD) { Kr[i] = K.TRENCH; Br[i] = -1; } } }
    for (const s of [1, -1]) { const cx = Math.round(m + s * 16), cy = ly + 12; const it = round('pillbox', 'Pillbox', cx, cy, 3, { sea: -1 }); if (it) slot('bunker', 'line', cx, cy, 4, it.id); }
    for (const fx of [0.15, 0.85]) pit(Math.round(fx * W), ly + 20, 4, 'flak'); }
  lap('forest');

  // 4b. lakes (params.lakes, the Iron Forest's first loop): one in each stretch of conifer forest, on the side of the road with room for it, half a screen
  // across and running off the strip's edge as if it went on. Placed after the roads, clearings and gun sites and only where a clear margin (LK_GAP px) round
  // the whole lake is plain forest or clearing, so no road, track, building or gun site is ever cut or touched. K.WATER, tag -17; a ring of reeds (K.MEADOW, -36).
  if (P.lakes) { const LK_GAP = 10, free = (k, b) => (k === K.WOOD && b === -1) || (k === K.MEADOW && b >= -35 && b <= -32), lakes = plan.lakes = [];
    const ev = (x, y, c) => Math.hypot((x + 0.5 - c.cx) / c.rx, (y + 0.5 - c.cy) / c.ry) + (vn(x * 0.09 + c.tag, y * 0.09 + 5) - 0.5) * 0.4 + (vn(x * 0.25 + c.tag, y * 0.25) - 0.5) * 0.12; /* below 1: water */
    feats.forEach((F, fi) => { if (F.kind !== 'conifer' || (F.seg !== 'forest_conifer' && F.seg !== 'forest_fortified' && F.seg !== 'clearing_village')) return; const [a, b] = span(F); let pick = null;
      const nf = []; for (let y = Math.max(0, a - 24); y < Math.min(L, b + 24); y++) for (let x = 0; x < W; x++) { const i = idx(x, y); if (!free(Kr[i], Br[i])) nf.push(x, y); } /* every pixel that is not plain forest or clearing: roads, tracks, buildings, gun sites, ... */
      const rowAt = y => { let lo = 0, hi = nf.length >> 1; while (lo < hi) { const m = (lo + hi) >> 1; if (nf[m * 2 + 1] < y) lo = m + 1; else hi = m; } return lo * 2; }; /* nf is in row order */
      const clear = c => { const y0c = Math.floor(c.cy - c.ry * 1.4 - LK_GAP - 2), cache = new Float32Array(W * (Math.ceil(c.ry * 2.8) + 2 * LK_GAP + 8)).fill(-1);
        const evc = (x, y) => { if (x < 0 || x >= W) return 9; const k = (y - y0c) * W + x; let v = cache[k]; if (v < 0) v = cache[k] = ev(x, y, c); return v; }; /* (each pixel's outline value once per candidate) */
        for (let q = rowAt(c.cy - c.ry * 1.4 - LK_GAP), q1 = rowAt(c.cy + c.ry * 1.4 + LK_GAP + 1); q < q1; q += 2) { const x = nf[q], y = nf[q + 1]; if (Math.abs(y - c.cy) > c.ry * 1.4 + LK_GAP || Math.abs(x - c.cx) > c.rx * 1.4 + LK_GAP || Math.hypot((x - c.cx) / c.rx, (y - c.cy) / c.ry) > 1.6) continue; /* near enough to matter: is any lake or reed pixel within LK_GAP of it? */
          for (let dy = -LK_GAP; dy <= LK_GAP; dy += 3) for (let dx = -LK_GAP; dx <= LK_GAP; dx += 3) if (evc(x + dx, y + dy) < 1.07) return false; } return true; };
      const area = c => { let n = 0; for (let y = Math.floor(c.cy - c.ry * 1.4); y <= c.cy + c.ry * 1.4; y += 4) for (let x = Math.max(0, Math.floor(c.cx - c.rx * 1.4)); x <= Math.min(W - 1, c.cx + c.rx * 1.4); x += 4) if (Math.hypot((x - c.cx) / c.rx, (y - c.cy) / c.ry) < 1) n++; return n * 16; }; /* (the plain ellipse: the rim's noise averages out) */
      const sides = rnd(70 + fi, 1) < 0.5 ? [1, -1] : [-1, 1];
      for (const [rx, ry] of [[98, 76], [90, 70], [84, 64], [76, 58], [68, 52], [60, 46]]) { for (let dy = 0; dy <= (b - a) / 2 - ry * 1.3 - LK_GAP && !pick; dy += 16) for (const sg of [1, -1]) for (const side of sides) { const cy = Math.round((a + b) / 2 + sg * dy);
        for (const off of [0, 18]) { const c = { cx: side > 0 ? W + off : -off, cy, rx, ry, tag: 400 + fi * 31 }; if (area(c) > 3400 && clear(c)) { pick = c; break; } } } }
      if (!pick) return; lakes.push(pick);
      for (let y = pick.cy - pick.ry - 8; y <= pick.cy + pick.ry + 8; y++) for (let x = 0; x < W; x++) { if (!inB(x, y)) continue; const e = ev(x, y, pick), i = idx(x, y); if (e < 1) { Kr[i] = K.WATER; Br[i] = -17; } else if (e < 1.07 && Kr[i] !== K.WATER) { Kr[i] = K.MEADOW; Br[i] = -36; } } });
    lap('lakes'); }

  // 5. the trees: single conifer crowns of six sizes. Old stands (big spruces), young growth and pine stands follow slow noise fields; a few
  // larches; young trees in rows in the plantations; small wind-bent pines on the ledges and the heath; now and then one in a clearing.
  { const cell = 16, cw = Math.ceil(W / cell), grid = new Map(), all = [];
    const near = (x, y, r, sp) => { const c0 = Math.floor((x - 16) / cell), c1 = Math.floor((x + 16) / cell), r0 = Math.floor((y - 16) / cell), r1 = Math.floor((y + 16) / cell);
      for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) { const g = grid.get(cy * cw + cx); if (g) for (const t of g) if (Math.hypot(t.x - x, t.y - y) < (t.r + r) * sp) return true; } return false; };
    const add = t => { const key = Math.floor(t.y / cell) * cw + Math.floor(t.x / cell); let g = grid.get(key); if (!g) grid.set(key, g = []); g.push(t); all.push(t); };
    const okAt = (x, y, r, ground) => { for (const [dx, dy] of [[0, 0], [r - 1, 0], [1 - r, 0], [0, r - 1], [0, 1 - r]]) { const xx = x + dx, yy = y + dy; if (!inB(xx, yy)) return false; const i = idx(xx, yy); if (!ground(Kr[i], Br[i])) return false; } return true; };
    const autumn = !!P.autumn, species = (x, y, r) => { const p = vn(x * 0.011 + 30, y * 0.011);
      if (autumn) { const g = vn(x * 0.017 + 90, y * 0.017 + 40), q = hh(x * 11, y * 5), grove = g > 0.4 ? 0.8 : 0.22; /* broadleaf groves in slow patches, single ones between */
        if (q < grove && p <= 0.62) { const kind = vn(x * 0.03 + 5, y * 0.03 + 60); return r <= 3 ? kind < 0.55 ? 3 : kind < 0.8 ? 4 : 5 : kind < 0.3 ? 3 : kind < 0.7 ? 4 : 5; }
        if (hh(x * 3, y * 7) < 0.05) return 2; }
      return hh(x * 3, y * 7) < 0.025 ? 2 : p > 0.62 ? 1 : 0; };
    const tree = (x, y, r, sp, lean = 0) => ({ x, y, r, sp, lean, rot: hh(x, y * 3) * 6.283, n: sp === 1 ? 5 : r >= 4 ? 8 : 6, tone: hh(x * 7, y * 13) < 0.5 ? 0 : 1 });
    const wood = (k, b) => k === K.WOOD && b === -1, any = (k) => k === K.WOOD;
    // plantations: rows of young trees (r 2, 5 px) or pole-stage trees (r 3, 7 px)
    for (const pl of plan.forest.plantations) { const r = pl.age === -37 ? 2 : 3, sp = r === 2 ? 5 : 7; for (let y = pl.y0 + r; y < pl.y0 + pl.h - r; y += sp) for (let x = pl.x0 + r; x < pl.x0 + pl.w - r; x += sp) { const i = idx(x, y); if (Kr[i] !== K.WOOD || Br[i] !== pl.age || hh(x, y) < 0.06) continue; add(tree(x, y, r, 0)); } }
    // the natural stands: large first, then medium and small filling the gaps
    const crowns = y => feats.reduce((a, F) => F.kind !== 'conifer' || F.crowns === undefined || F.at0 === undefined ? a : a + (F.crowns - 1) * smooth(span(F)[0] - 60, span(F)[0] + 30, y) * (1 - smooth(span(F)[1] - 30, span(F)[1] + 60, y)), 1); /* a stretch's crown factor at row y (1 where it has none) */
    const passes = [{ step: 10, sizes: [5, 6, 7], p: (age) => 0.15 + age * 0.75 }, { step: 6, sizes: [3, 4], p: (age) => 0.75 - age * 0.2 }, { step: 4, sizes: [2], p: () => 0.85 }];
    passes.forEach((ps, pi) => { for (let gy = 0; gy < L; gy += ps.step) for (let gx = 0; gx < W; gx += ps.step) { const x = gx + Math.floor(hh(gx + pi * 977, gy) * ps.step), y = gy + Math.floor(hh(gy + pi * 331, gx * 3) * ps.step); if (!inB(x, y)) continue;
      const k = Kr[idx(x, y)], b = Br[idx(x, y)], age = vn(x * 0.014 + 7, y * 0.014); let r = ps.sizes[Math.floor(hh(x * 5, y * 11) * ps.sizes.length)];
      if (k === K.WOOD && b === -1) { if (hh(x * 13, y * 7) > ps.p(age) * crowns(y)) continue; if (!okAt(x, y, r, wood) || near(x, y, r, 0.86 * Math.min(1.15, Math.max(0.7, 1 / Math.sqrt(crowns(y)))))) continue; add(tree(x, y, r, species(x, y, r))); continue; } /* (a thicker wood packs its crowns closer, a thinner one looser; 0.86 at 1) */
      if (pi === 2 && ((k === K.LEDGE && b === -1) || (k === K.MEADOW && b === -32))) { if (hh(x * 17, y * 5) > 0.07 || !okAt(x, y, 2, (kk, bb) => kk === k && bb === b) || near(x, y, 2, 1.4)) continue; add(tree(x, y, hh(x, y) < 0.7 ? 2 : 3, 1, 1)); continue; } // wind-bent pines
      if (pi === 0 && k === K.MEADOW && b === -33 && hh(x * 19, y * 3) < 0.05 && okAt(x, y, r, (kk, bb) => kk === K.MEADOW && bb === -33) && !near(x, y, r, 1.6)) add(tree(x, y, r, 0)); } });
    for (const t of all) plan.conifers[t.r <= 2 ? 0 : t.r <= 4 ? 1 : 2].push(t);
    for (const cls of plan.conifers) cls.sort((p, q) => p.y - q.y || p.x - q.x);
    lap('trees'); }

  // 6. the sea's surf: each sea pixel's distance to land (foam where the waves break on the rocks, the shingle and the stacks)
  if (plan.cliffs) { const sh = plan.shore = new Uint8Array(N).fill(255), q = []; for (let i = 0; i < N; i++) if (Kr[i] === K.SEA && [i - 1, i + 1, i - W, i + W].some(j => j >= 0 && j < N && Math.abs((j % W) - (i % W)) <= 1 && Kr[j] !== K.SEA)) { sh[i] = 1; q.push(i); }
    for (let h = 0; h < q.length; h++) { const i = q[h], d = sh[i]; if (d >= 90) continue; for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < N && Math.abs((j % W) - (i % W)) <= 1 && Kr[j] === K.SEA && sh[j] > d + 1) { sh[j] = d + 1; q.push(j); } } }
  for (let y = 0; y < L; y++) { plan.U[y] = 0.05; plan.D[y] = 0; }
  plan.stage.total = +(now() - t0).toFixed(2);
  return plan;
}
// ---------- Enigma Run level 5 (The Winter Line): the winter climate and the frozen sea ----------
// The winter climate (P.climate 'winter'): the Campaign's stage 5 colours (index.html THEME_TR[1]) for the snow, the fields under it, the
// bare hedges and the cold sea; snow on every roof (the tiles show where it slid off or a shell broke it), on the lit side of the conifers
// and on the boulders; leafless deciduous trees with snow on their branches; ploughed roads with banks of snow; frozen rivers and ponds;
// blue shadows. paint() switches on C.snowRoof, so no other climate is touched.
const C_WINTER = Object.assign({}, C_FOREST, {
  grass: HX(['#bcc4d4', '#d0d6e2', '#e2e7ef', '#f4f6fa']), soil: HX(['#6a645e', '#9c9ca2', '#c8ccd2']), yard: HX(['#8e96a4', '#a4acba', '#bac2ce']),
  field: { grass: HX(['#a6b0c2', '#bcc4d4', '#d0d6e2', '#e2e7ef', '#f4f6fa']), wheat: HX(['#b4bccc', '#c6cdda', '#d6dce6', '#e6eaf0', '#f6f8fb']), soil: HX(['#4e4842', '#6a645e', '#9c9ca2', '#c8ccd2']), crop: HX(['#8e98a8', '#a6aebe', '#c2c9d4', '#dfe3ea']), hedge: HX(['#2e3a30', '#3e4c40', '#58665e']) },
  tree: HX(['#5a6474', '#6e7888', '#828c9c', '#96a0b0', '#aab4c2', '#bec6d2']), // the forest floor: snow in the shade of the crowns
  sea: HX(['#16242e', '#1c303c', '#243c4a', '#2e4a5a', '#3c5a6c', '#566f80']), foam: HX(['#cddce6'])[0],
  river: HX(['#6e90a8', '#7ea0b8', '#98b8cc', '#b2cede', '#cce0ec', '#e2f0f8']), ice: HX(['#6e90a8', '#7ea0b8', '#98b8cc', '#b2cede', '#cce0ec', '#e2f0f8']), thin: HX(['#22323e', '#2c3e4c', '#38505e', '#466070']),
  water: HX(['#98b8cc', '#b2cede', '#cce0ec']), sand: HX(['#9298a4', '#c2c8d2']),
  asph: HX(['#4a4e58', '#565a64', '#62666f', '#6e727a']), cobble: HX(['#7e828c', '#9296a0', '#a8acb6', '#c0c4cc']), sett: HX(['#868a94', '#9a9ea8', '#b0b4bc', '#c6cad2']),
  side: HX(['#9ca2ac', '#b4bac4', '#ccd2da']), pave: HX(['#a8aeb8', '#bcc2cc', '#d0d6de', '#e4e8ee']), gravel: HX(['#8a8e96', '#a6aab2', '#c2c6ce']),
  conc: HX(['#6e727a', '#82868e', '#969aa2', '#aaaeb6']), shadow: HX(['#262c3a'])[0], bark: HX(['#3a332e', '#554c45', '#71675e']),
  snowRoof: HX(['#8a94a8', '#a8b2c4', '#c8d0dc', '#e2e8f0', '#f8fafc']), snowFlat: HX(['#9aa4b6', '#c0c8d6', '#dce2ea', '#f2f5f9']), fence: HX(['#5e5650'])[0],
  tun: HX(['#5a5e68', '#7a7e88', '#a8aeb8', '#d0d6de', '#eef1f6']), // a tunnel portal's hill: rock under snow
  rock: HX(['#22262e', '#343943', '#4b515c', '#666d79', '#868e9b', '#aab1bd']), // a gorge's walls
  chasm: HX(['#10141c', '#161b25', '#1e2430', '#2a3140', '#38404e', '#4c5564']), // the gorge finale's depths: the shaded west wall, the lit east wall
  steel: HX(['#3b2820', '#5f3a2c', '#8a5640']), // the supply trains' truss bridge
});
// A pass over a finished plan (P.climate 'winter'): the deciduous trees lose their leaves; the sea freezes into a crust 2 to 7 px wide
// along every quay, breakwater and shore (the harbour's water stays open, owner); and a 'shore' coast's sea freezes over (freezeSea).
function winterize(plan) {
  const { W, L, K: Kr, B: Br } = plan, N = W * L;
  for (const t of plan.trees) if (!t.palm && !t.scrub) t.bare = true;
  if (plan.coast && plan.coast.mode === 'shore' && plan.coast.yC !== null) freezeSea(plan);
  const D = new Float32Array(N).fill(1e9); for (let i = 0; i < N; i++) if (Kr[i] !== K.SEA && Kr[i] !== K.ICE) D[i] = 0;
  for (let y = 0; y < L; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!D[i]) continue; let d = D[i]; if (x > 0) d = Math.min(d, D[i - 1] + 1); if (y > 0) { d = Math.min(d, D[i - W] + 1); if (x > 0) d = Math.min(d, D[i - W - 1] + 1.41); if (x < W - 1) d = Math.min(d, D[i - W + 1] + 1.41); } D[i] = d; }
  for (let y = L - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; if (!D[i]) continue; let d = D[i]; if (x < W - 1) d = Math.min(d, D[i + 1] + 1); if (y < L - 1) { d = Math.min(d, D[i + W] + 1); if (x < W - 1) d = Math.min(d, D[i + W + 1] + 1.41); if (x > 0) d = Math.min(d, D[i + W - 1] + 1.41); } D[i] = d; }
  const lanes = (plan.shipLanes || []).map(l => [l.x - l.w / 2 - 1, l.x + l.w / 2, l.y0, l.y1]).concat(plan.fleetArea ? [[plan.fleetArea.x0 - 1, plan.fleetArea.x1 + 1, plan.fleetArea.y0, plan.fleetArea.y1]] : []); // the warships' fairways stay open
  for (let i = 0; i < N; i++) if (Kr[i] === K.SEA && D[i] < 8) { const x = i % W, y = (i / W) | 0; if (D[i] <= 1.5 + 5.5 * vn(x * 0.07 + 31, y * 0.05) && !lanes.some(a => x >= a[0] && x <= a[1] && y >= a[2] && y <= a[3])) { Kr[i] = K.ICE; Br[i] = -85; } }
  if (plan.coast && plan.P.coast && plan.P.coast.iceHarbour && plan.coast.side && plan.coast.hy0 !== null) freezeHarbour(plan);
}
// The small east harbour frozen over (coast.iceHarbour, owner): every pixel of its water, basin, pens and entrance, becomes ice: smooth fast ice with
// patches of pack, thin new ice in seams and a few ridges along the piers. The coasters and the fairway are gone; the U-boat pen's slot goes too,
// and in the middle of the basin's open part stands the one place where a U-boat breaks through (plan.iceBreaks, as in the frozen sea).
function freezeHarbour(plan) {
  const { W, L, K: Kr, B: Br } = plan, CO = plan.coast, cs = CO.cs, qx = CO.qx, y0 = CO.hy0 - 18, y1 = CO.hy1 + 18;
  for (let y = Math.max(0, y0 - 14); y <= Math.min(L - 1, y1 + 14); y++) for (let x = 0; x < W; x++) { if (cs * (x - qx) < 0) continue; const i = y * W + x; if (Kr[i] !== K.SEA) continue;
    const edge = Math.min(y - (y0 - 14), y1 + 14 - y) / 14; if (edge < 1 && vn(x * 0.25 + 3, y * 0.25) > edge) continue; // (the ice breaks up into pancakes over the last 14 rows each way)
    const n = vn(x * 0.06 + 11, y * 0.05), seam = Math.abs(vn(x * 0.11, y * 0.09 + 4) - 0.5) < 0.018;
    Kr[i] = K.ICE; Br[i] = seam ? -83 : n > 0.56 ? -81 : n < 0.2 && vn(x * 0.3, y * 0.3) < 0.3 ? -82 : -84; }
  const inH = y => y >= y0 && y <= y1;
  plan.ships = plan.ships.filter(q => !(inH(q.y0) && cs * (q.x0 - qx) > -2)); plan.shipLanes = plan.shipLanes.filter(l => l.kind !== 'channel' || !inH(l.y0 + 1));
  plan.slots = plan.slots.filter(q => !(q.kind === 'sub' && q.on === 'pen')); plan.subSlots = [];
  const frozen = (x, y) => x >= 0 && x < W && y >= 0 && y < L && Kr[y * W + x] === K.ICE && Br[y * W + x] <= -81 && Br[y * W + x] !== -85, mid = (CO.hy0 + CO.hy1) / 2; let best = null;
  for (let y = CO.hy0 + 40; y < CO.hy1 - 10; y += 3) for (let x = 0; x < W; x += 3) { let n = 0, m = 0; for (let yy = y - 32; yy <= y + 32; yy += 2) for (let xx = x - 13; xx <= x + 13; xx++) { m++; if (frozen(xx, yy)) n++; }
    if (n / m < 0.97) continue; const sc = Math.abs(y - mid) + Math.abs(x - (qx + cs * 40)) * 0.5; if (!best || sc < best.sc) best = { x, y, sc }; }
  if (best) plan.iceBreaks.push({ x: best.x, y: best.y, harbour: true });
}
// The frozen sea (a 'shore' coast in winter; the owner's landmark): from the level's start, open water with pancakes of ice, then broken floes
// closing up, then pack ice of large plates with refrozen cracks, pressure ridges and a few long leads of open water, and fast ice along the
// shore. The plates are cells of a jittered grid (the two nearest centres): a pixel is ice where it lies far enough inside its cell, the gap
// shrinking towards the shore; out at sea each floe is also cut to a round of its own size. Ice holes in the pack, long enough for a
// surfacing U-boat (rx 11, ry 30; the game's is 10 x 40 px), are 'sub' slots (on 'ice'); plan.iceBreaks are places in solid pack where one can break through (the game).
// Ice kinds (K.ICE, game type 'ice'), by B: -80 a floe, -81 pack, -82 a pressure ridge, -83 new ice in a crack or round a lead, -84 fast ice.
function freezeSea(plan) {
  const { W, L, K: Kr, B: Br } = plan, CO = plan.coast, seed = plan.seed | 0, TI = 4300;
  const rnd = (a, b = 0, c = 0) => h32(h32(seed, TI + a), h32(b | 0, c | 0)) / 4294967296;
  const ys = x => CO.ycol[clamp(Math.round(x), 0, W - 1)], yS0 = ys(W >> 1), YD = Math.max(60, yS0), pk = (plan.P.coast && plan.P.coast.pack) || 0.44, /* pk: the pack's share of the frozen sea, out from the shore */ nH = clamp(Math.round(YD * pk / 80), 2, 4), /* a short pack: holes at random places, more in a longer one */ fast = x => 10 + 12 * vn(x * 0.04 + 3, 7.7);
  // two jittered grids: large pack plates near the shore, smaller floes out at sea; worley(g, x, y) -> the two nearest centres
  const grid = (G, tag) => { const nx = Math.ceil(W / G) + 2, ny = Math.ceil((yS0 + 30) / G) + 2, cx = new Float32Array(nx * ny), cy = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const q = j * nx + i; cx[q] = (i - 1 + 0.08 + rnd(tag, i, j) * 0.84) * G; cy[q] = (j - 1 + 0.08 + rnd(tag + 1, i, j) * 0.84) * G; } return { G, nx, ny, cx, cy, tag }; };
  const big = grid(44, 1), small = grid(19, 3), R = { d1: 0, d2: 0, q1: 0, q2: 0 };
  const worley = (g, x, y) => { const bi = Math.floor(x / g.G) + 1, bj = Math.floor(y / g.G) + 1; R.d1 = R.d2 = 1e9;
    for (let j = bj - 1; j <= bj + 1; j++) for (let k = bi - 1; k <= bi + 1; k++) { if (j < 0 || j >= g.ny || k < 0 || k >= g.nx) continue; const q = j * g.nx + k, d = Math.hypot(x + 0.5 - g.cx[q], y + 0.5 - g.cy[q]); if (d < R.d1) { R.d2 = R.d1; R.q2 = R.q1; R.d1 = d; R.q1 = q; } else if (d < R.d2) { R.d2 = d; R.q2 = q; } } return R; };
  const pair = (g, a, b) => rnd(g.tag + 5, Math.min(a, b), Math.max(a, b));
  for (let y = 0; y < L; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (Kr[i] !== K.SEA) continue; const ds = ys(x) - y; if (ds < -2) continue;
    if (ds < fast(x)) { Kr[i] = K.ICE; Br[i] = -84; continue; } // fast ice along the shore
    const t = clamp(ds / YD, 0, 1), wob = (vn(x * 0.3, y * 0.3) - 0.5) * 2.2;
    if (t < pk + (vn(x * 0.035, 5.5) - 0.5) * 0.22 + (vn(x * 0.12, y * 0.05) - 0.5) * 0.08) { // the pack: large plates; a crack only between some of them (refrozen, a few open), a pressure ridge along a few
      const w = worley(big, x, y), e = w.d2 - w.d1 + wob * 0.5, pq = pair(big, w.q1, w.q2);
      if (pq < 0.16 && e < 3.2) { Kr[i] = K.ICE; Br[i] = -82; continue; }
      if (pq < 0.5 && e < 1.3) { if (pq < 0.4) { Kr[i] = K.ICE; Br[i] = -83; } continue; }
      const s = worley(small, x, y), ps = pair(small, s.q1, s.q2); Kr[i] = K.ICE; Br[i] = s.d2 - s.d1 < 0.9 && ps < 0.22 ? -83 : -81; continue; } // old seams across a plate
    const w = worley(small, x, y), gap = lerp(1.4, 4 + 4 * pair(small, w.q1, w.q2), smooth(0.42, 0.72, t)), e = w.d2 - w.d1 + wob * (0.8 + t);
    const rc = lerp(99, 3.5 + 6 * rnd(9, w.q1), smooth(0.64, 0.92, t)), round = w.d1 < rc * (0.88 + (vn(x * 0.4 + 9, y * 0.4) - 0.5) * 0.35);
    if (e > gap && round && !(t > 0.8 && rnd(10, w.q1) < (t - 0.8) * 3)) { Kr[i] = K.ICE; Br[i] = -80; } } // broken floes, then pancakes thinning out to open water
  const P = { leads: [], holes: [] }; plan.iceSea = P; plan.iceBreaks = [];
  const icy = (x, y) => x >= 0 && x < W && y >= 0 && y < L && Kr[y * W + x] === K.ICE && Br[y * W + x] !== -84, Y = f => Math.round(yS0 - YD * f); // Y(f): the row f of the way out from the shore
  // holes for the U-boats: 2 or 3 in the pack, each long enough for one to surface
  const fits = (x0, y0, rx, ry) => { for (let y = y0 - ry - 2; y <= y0 + ry + 2; y++) for (let x = x0 - rx - 2; x <= x0 + rx + 2; x++) if (!icy(x, y)) return false; return true; }, far = (x, y, d) => P.holes.concat(plan.iceBreaks).every(h => Math.hypot(h.x - x, (h.y - y) * 0.6) > d);
  const cover = (x0, y0, rx, ry) => { let n = 0, m = 0; for (let y = y0 - ry; y <= y0 + ry; y++) for (let x = x0 - rx; x <= x0 + rx; x++) { m++; if (icy(x, y)) n++; } return n / m; }; // a break needs pack, not a whole plate
  const carve = (x, y) => { for (let yy = y - 34; yy <= y + 34; yy++) for (let xx = x - 14; xx <= x + 14; xx++) { const e = Math.hypot((xx + 0.5 - x) / 11, (yy + 0.5 - y) / 30) + (vn(xx * 0.4, yy * 0.4) - 0.5) * 0.16; if (!icy(xx, yy) && e >= 1) continue; const i = yy * W + xx; if (e < 1) { Kr[i] = K.SEA; Br[i] = -1; } else if (e < 1.18) Br[i] = -83; } }; // a hole of open water edged with new ice
  // the U-boats come one band at a time, 130 to 150 px apart along the pack from its seaward edge towards the shore: a break, a hole, then mostly breaks (surprises)
  const KINDS = ['break', 'hole', 'break', 'break', 'hole', 'break', 'break'], y0B = Y(pk) + 40, y1B = Y(0.06), gapB = clamp((y1B - y0B) / (KINDS.length - 1), 130, 150);
  if (YD * pk < 500) { // a short pack (the lab's small frozen sea): a few holes and breaks at random places
    for (let a = 0; a < 320 && P.holes.length < nH; a++) { const x = Math.round(28 + rnd(11, a) * (W - 56)), y = Y(0.08 + rnd(12, a) * (pk - 0.14)) - 16; if (!(a < 160 ? fits(x, y, 11, 30) : cover(x, y, 13, 32) > 0.86) || !far(x, y, 56)) continue;
      P.holes.push({ x, y }); carve(x, y); plan.slots.push({ kind: 'sub', on: 'ice', x, y, r: 11, id: plan.slots.length }); }
    for (let a = 0; a < 160 && plan.iceBreaks.length < nH + 1; a++) { const x = Math.round(28 + rnd(13, a) * (W - 56)), y = Y(0.08 + rnd(14, a) * (pk - 0.12)) - 12; if (cover(x, y, 8, 25) > 0.9 && far(x, y, 46)) plan.iceBreaks.push({ x, y }); } }
  else KINDS.forEach((kind, k) => { const yb = y0B + k * gapB; if (yb > y1B + 10) return;
    for (let a = 0; a < 90; a++) { const x = Math.round(28 + rnd(11 + (kind === 'hole' ? 0 : 2), k * 97 + a) * (W - 56)), y = Math.round(yb + (rnd(12, k * 97 + a) - 0.5) * 24); // (a pass for the long hole, then one for pack with a few open cracks)
      if (kind === 'hole') { if (!(a < 45 ? fits(x, y, 11, 30) : cover(x, y, 13, 32) > 0.86) || !far(x, y, 56)) continue;
        P.holes.push({ x, y }); carve(x, y);
        plan.slots.push({ kind: 'sub', on: 'ice', x, y, r: 11, id: plan.slots.length }); break; }
      if (cover(x, y, 8, 25) > 0.9 && far(x, y, 46)) { plan.iceBreaks.push({ x, y }); break; } } }); // (a break: where one can break through, the game)
  const nearHole = (x, y) => P.holes.concat(plan.iceBreaks).some(h => Math.hypot((x - h.x) / 16, (y - h.y) / 36) < 1);
  // leads: long channels of open water across the pack, edged with new ice (clear of the holes)
  for (let k = 0; k < (YD > 220 ? 2 : 1); k++) { const yL = Y(0.12 + 0.17 * k + rnd(5, k) * 0.08), sl = (rnd(6, k) - 0.5) * 0.36, ph = rnd(7, k) * 6.283, w0 = 5 + rnd(8, k) * 4; P.leads.push({ y: yL, sl });
    for (let x = 0; x < W; x++) { const yc = yL + sl * (x - W / 2) + 6 * Math.sin(x * 0.04 + ph), w = w0 * (0.5 + 0.9 * vn(x * 0.05 + k * 9, 3)); for (let y = Math.floor(yc - w / 2 - 2); y <= yc + w / 2 + 2; y++) { if (!icy(x, y) || nearHole(x, y)) continue; const i = y * W + x; if (Math.abs(y + 0.5 - yc) < w / 2) { Kr[i] = K.SEA; Br[i] = -1; } else Br[i] = -83; } } }
}
// Level 5's plan from its segments (preset winterLine): a village-preset town with a 'shore' coast and a side harbour in a bay, its density
// low over the farmland, middling round the harbour and highest in the village (whose green sits at the peak).
function winterLine(o) {
  const P0 = Object.assign({}, PRESETS[o.preset] || PRESETS.winterLine, o.params || {}), CHp = P0.chunk || 64, segs = P0.segs, seed = o.seed | 0, W = P0.W || 224; /* (the wide world's 448: the town plan, the islets and the mountain land are each generated at the plan's width) */
  const k1 = segs.findIndex(g => g.t === 'farmland_winter'), low = segs.slice(0, k1 < 0 ? segs.length : k1 + 1), high = segs.slice(low.length); // the town plan up to the first farmland, the mountain land after it
  const L = low.reduce((a, g) => a + g.n, 0) * CHp, at = {}; { let y = 0; for (const g of low) { if (!at[g.t]) at[g.t] = [y, y + g.n * CHp]; y += g.n * CHp; } }
  const sea = at.open_sea_ice || [0, 192], hb = at.harbour_winter || [sea[1], sea[1] + 320], f = y => clamp(y / L, 0, 1);
  const yS = sea[1] - 6, hy0 = Math.max(hb[0] + 120, yS + 180), hy1 = Math.max(hy0 + 180, hb[1] + 40), mid = (hy0 + hy1) / 2;
  const dens = [[0, 0.01], [f(yS + 50), 0.02], [f(mid), 0.3], [f(hy1 + 110), 0.01], [1, 0.01]].sort((a, b) => a[0] - b[0]);
  const params = Object.assign({}, o.params, { L, density: dens, damage: 0.3, damageCurve: [[0, 0.2], [f(mid), 0.8], [f(hy1 + 200), 0.3], [1, 0.3]], farms: 0.1, oldTown: null,
    collectorOffset: [70, 56], coast: { mode: 'shore', dir: -1, end: yS / L, land: 0.68, amp: 9, beach: [7, 11], dune: 0, pier: [26, 40], channel: 28, pack: 0.78, iceHarbour: true, cs: 1, at: [hy0 / L, hy1 / L], bay: 40, quayTrack: false } }); // (owner: no quayside track or tunnel in the winter harbour)
  delete params.segs; delete params.builder;
  const A = withPerimeter({ seed, preset: 'villageWinter', params }); markSlotRoofs(A); calmWater(A); winterize(A);
  const nPre = (() => { let k = 0; while (k < segs.length && ISLE_OPEN.has(segs[k].t)) k++; return k; })(), Li = segs.slice(0, nPre).reduce((a2, g) => a2 + g.n, 0) * CHp; /* (an island opener, plan 12.22: islet bands in the frozen sea before the harbour; they take chunks of the open sea's own, so the length is the same) */
  if (Li) { const fw = (A.shipLanes || []).filter(l => l.y0 < Li), fx0 = Math.min(...fw.map(l => l.x - l.w / 2)), fx1 = Math.max(...fw.map(l => l.x + l.w / 2)), pr = { W, segs: segs.slice(0, nPre).map(g => Object.assign({}, g)), climate: 'winter', opener: true }; if (fw.length) Object.assign(pr, { laneX: Math.round((fx0 + fx1) / 2), lane: Math.ceil(fx1 - fx0) + 8 });
    const I = islands({ seed: h32(seed, 3), preset: 'islands', params: pr }); markSlotRoofs(I); calmWater(I); winterize(I);
    A.slots = A.slots.filter(q => !(q.kind === 'sub' && q.y < Li)); A.slots.forEach((q, i) => { q.id = i; }); A.iceBreaks = (A.iceBreaks || []).filter(q => q.y >= Li); if (A.iceSea) A.iceSea.holes = A.iceSea.holes.filter(q => q.y >= Li); /* (the U-boats' holes and breaks are among the open ice only) */
    overlayIsles(A, I, Li); }
  if (!high.length) { A.preset = o.preset || 'winterLine'; A.segs = segs.map(g => Object.assign({}, g)); return A; }
  const fin = P0.finale || null, Lr = high.reduce((a, g) => a + g.n, 0) * CHp, arenaOn = !!fin && fin !== 'depot' && fin !== 'railgorge' && fin !== 'airhead' && fin !== 'railend', depotRows = fin === 'depot' && P0.depotArena ? P0.depotArena * CHp : fin === 'railgorge' && P0.railArena ? P0.railArena * CHp : 0, Lb = Lr + (arenaOn ? (P0.arena || 16) * CHp : depotRows), feats = []; { let y = 0; for (const g of high) { const a0 = y / Lb, a1 = (y + g.n * CHp) / Lb; y += g.n * CHp; const kind = { village: 'village', lake_valley: 'lake', forest_conifer: 'forest', pass: 'pass', farmland_winter: 'throat' }[g.t] || 'plain'; feats.push(Object.assign({ kind, at0: kind === 'village' ? Math.max(a0, 60 / Lb) : a0, at1: a1, seg: g.t, basin: kind === 'pass' && !!P0.variant }, groundDials(g.p, WINTER_DIALS))); } } // (station and airbase are plain valley until their own ground is built)
  if (arenaOn) feats.push({ kind: 'arena', at0: Lr / Lb, at1: 1 }); // the finale reaches on past the level's end into the boss's arena
  const B = winterLand({ seed: h32(seed, 5), preset: 'mountainVillage', params: { W, L: Lb, road0: A.mx[L - 1], rise: 80, features: feats, finale: fin, joinRoad: P0.joinRoad, harbourIce: P0.harbourIce, depotRows } }); markSlotRoofs(B);
  for (let x = 0; x < A.W; x++) { const top = (L - 1) * A.W + x, n = 6 + Math.round(16 * vn(x * 0.045, 3.3)); if (A.K[top] !== K.FIELD) continue; for (let y = 0; y < n; y++) { const i = y * A.W + x; if (B.K[i] !== K.MEADOW || B.B[i] !== -1 || B.hgt[i] > 3) break; B.K[i] = K.FIELD; B.F[i] = A.F[top]; } } // the fields run on a little into the valley and end raggedly, not on a line
  const plan = stackPlans(A, B, o.preset || 'winterLine'); if (A.shore) { plan.shore = new Uint8Array(plan.W * plan.L).fill(255); plan.shore.set(A.shore); } plan.segs = segs.map(g => Object.assign({}, g)); if (fin === 'depot' || fin === 'railgorge' || fin === 'airhead' || fin === 'railend') plan.softRock = true; return plan;
}
// The winter land (Enigma Run level 5, builder 'winterLand', climate 'winter'; preset mountainVillage): a valley between mountains. Its floor is
// snow with the road along it; on both sides the mountains rise (a height per pixel, plan.hgt, from the valley's axis outward, with ridged noise
// for crests and spurs, rising over the first P.rise rows), painted lit from the upper left: snow on gentle slopes (K.SLOPE), bare rock where
// they are steep (K.CRAG, B -70); both are game type 'rock' (the plane flies over, ground units keep off). Snowy conifers up to the tree line.
// Features by share of the length (P.features):
// - village: the mountain village (owner: something special to the snow level, no village green): chalets with their gables to the road and
//   small fenced plots, two lanes climbing onto terraces with more chalets, a chapel with its bell tower in a little graveyard, a sawmill with
//   log piles, a ski jump down one slope (tower, in-run, the landing hill with its distance lines, the outrun), a cable car from a valley station
//   over pylons to a mountain station with a flak post, avalanche fences on the slopes above, flak by the chapel and a bunker at the village's entry.
function winterLand(o) {
  const P = Object.assign({}, PRESETS[o.preset] || PRESETS.mountainVillage, o.params || {}), seed = o.seed | 0, W = P.W, L = P.L | 0, N = W * L;
  const rnd = (tag, i, j = 0) => h32(h32(seed, 4400 + tag), h32(i | 0, j | 0)) / 4294967296;
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()), t0 = now();
  const Kr = new Uint8Array(N).fill(K.MEADOW), Br = new Int32Array(N).fill(-1), Hg = new Float32Array(N);
  const idx = (x, y) => y * W + x, inB = (x, y) => x >= 0 && x < W && y >= 0 && y < L;
  const plan = { v: 1, tunnels: [], seed, preset: o.preset, W, L, P, K: Kr, B: Br, F: new Int32Array(N).fill(-1), parcels: [], U: new Float32Array(L), D: new Float32Array(L), mx: new Float32Array(L), aw: new Float32Array(L).fill(9), hgt: Hg,
    streets: [], items: [], trees: [], slots: [], craters: [], fires: [], squares: [], churches: [], parks: [], lots: [], bridges: [], boats: [], stage: {}, ships: [], shipLanes: [], obstacles: [], farms: [], coast: null, quarters: [], trainRuns: [], stars: [], civic: [], works: [], heaps: [], steam: [], basins: [], cranes: [], stacks: [], gantries: [], wires: [], barrels: [], beachSlots: [], rivers: [], river: null,
    conifers: [[], [], []], avalanche: [], cables: [], jumps: [], alpine: {} };
  const addItem = it => { it.id = plan.items.length; if (it.seed === undefined) it.seed = h32(seed, 44000 + it.id); if (it.dmg === undefined) it.dmg = 0; plan.items.push(it); return it; };
  const slot = (kind, on, x, y, r, item) => { const c = { kind, on, x: Math.round(x), y: Math.round(y), r, id: plan.slots.length }; if (item !== undefined) c.item = item; plan.slots.push(c); return c; };
  const reserved = new Uint8Array(N), rect = (x0, y0, w, h, k, b, flat) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (inB(x, y)) { const i = idx(x, y); Kr[i] = k; Br[i] = b; reserved[i] = 1; if (flat !== undefined) Hg[i] = flat; } };
  const free = (x0, y0, w, h, m = 0) => { for (let y = y0 - m; y < y0 + h + m; y++) for (let x = x0 - m; x < x0 + w + m; x++) if (!inB(x, y) || reserved[idx(x, y)]) return false; return true; };
  // 1. the road along the valley floor (a tank route)
  const c0 = 96 + rnd(1) * 32, amp = 8 + rnd(2) * 12, fr = 0.006 + rnd(3) * 0.004, ph = rnd(4) * 6.283;
  const ox = Math.round((W - 224) / 2), thF0 = (P.features || []).find(F => F.kind === 'throat'), yT0 = thF0 ? Math.round(L * thF0.at0) + 24 : -1, holdOx = P.finale === 'gorge' && ox > 0, oxAt = y => !ox ? 0 : thF0 && !holdOx ? ox * (1 - smooth(yT0 - 640, yT0 - 160, y)) : ox; /* (the valley's strip is laid out for 224 columns: in the wide world it stands in the middle, mountain either side, and swings back to the finale's columns ahead of the throat, where the yard, the tunnels and the gorge are placed at fixed x; the gorge finale (holdOx) is placed in the middle too, its columns moved by ox: plan.gz, so the whole level stands in the middle and the mountains go on either side) */ const Dz = holdOx ? shiftGZ(ox) : GZ; if (holdOx) plan.gz = Dz;
  for (let y = 0; y < L; y++) { const m = clamp(c0 + oxAt(y) + amp * Math.sin(y * fr + ph), 70 + oxAt(y), W - 70 - oxAt(y)); plan.mx[y] = P.road0 !== undefined ? lerp(P.road0, m, smooth(0, 160, y)) : m; }
  const feats = P.features || [], span = F => [Math.round(L * F.at0), Math.round(L * F.at1)], fs = k => feats.filter(F => F.kind === k).map(span), vil = feats.find(F => F.kind === 'village'), vs = vil ? span(vil) : null;
  const inF = (k, y, m = 80) => fs(k).reduce((a, [p, q]) => Math.max(a, smooth(p - m, p + 20, y) * (1 - smooth(q - 20, q + m, y))), 0); // how far row y is inside a feature of kind k (eased at its ends)
  const lk = fs('lake')[0] || null, sL = rnd(40) < 0.5 ? -1 : 1, th = fs('throat')[0] || null, yT = th ? th[0] + 24 : L; // the lake's side; the throat's spur, where the valley ends
  const yM = th ? yT + 384 : L; // the massif's north face, where the tunnels come out: 384 rows (6 chunks) of high mountain, with the glacier, between the depot and the boss's gorge
  if (lk) for (let y = 0; y < L; y++) plan.mx[y] = clamp(plan.mx[y] - sL * 26 * inF('lake', y, 120) * (P.joinRoad ? smooth(0, 160, y) : 1), 40, W - 40); // the road skirts the lake (P.joinRoad: swinging out only from the plan's first row on, so it still meets the road of the plan below when the lake is the first feature)
  const basF = feats.find(F => F.kind === 'pass' && F.basin), bas = basF ? span(basF) : null; // a loop's pass (P.variant): a wide basin with a base in it, the road straight through it
  if (bas) { const m0 = 112 + (rnd(70) - 0.5) * 8; for (let y = 0; y < L; y++) plan.mx[y] = lerp(plan.mx[y], m0 + oxAt(y), inF('pass', y, 120)); }
  const thF = (P.features || []).find(F => F.kind === 'throat'), yEnd = thF ? Math.round(L * thF.at0) + 24 - 152 : L, yRoad = thF ? yEnd - 12 : L; // the road ends in a depot at the foot of the throat's mountain (owner: no tunnel for the road): paved, then gravel, then a dirt track, then the turnaround
  const ar = { cls: 'arterial', axis: 'v', tank: true, pts: [], y0: 0, y1: yRoad - 1, id: 0 }; plan.streets.push(ar);
  const gv = { cls: 'lane', axis: 'v', pts: [], gravel: true, y0: yEnd - 125, y1: yEnd - 56, id: 1 }, dt = { cls: 'lane', axis: 'v', pts: [], dirt: true, y0: yEnd - 55, y1: yEnd + 16, id: 2 }; if (thF) plan.streets.push(gv, dt); // (the same carriageway, painted by its own streets: ids 1 and 2 only colour it; the tank route is the arterial)
  for (let y = 0; y < yRoad; y++) { ar.pts.push([plan.mx[y], y, 9]); const sid = !thF || y < gv.y0 ? 0 : y < dt.y0 ? 1 : 2, hw = sid === 0 ? 4.5 : sid === 1 ? 4.1 : lerp(3.6, 2.9, smooth(dt.y0, yRoad, y)) + (vn(y * 0.2, 7.1) - 0.5) * 0.6; for (let x = Math.floor(plan.mx[y] - 5); x <= plan.mx[y] + 5; x++) if (inB(x, y) && Math.abs(x + 0.5 - plan.mx[y]) < hw) { const i = idx(x, y); Kr[i] = K.ROAD; Br[i] = -2 - sid; reserved[i] = 1; } }
  const MX = y => plan.mx[clamp(Math.round(y), 0, L - 1)];
  // 2. the mountains: height from the valley's axis outward, crests and spurs from ridged noise; the village's floor is wider
  const vx = y => MX(y) + 12 * Math.sin(y * 0.004 + ph * 2) * (bas ? 1 - inF('pass', y, 100) : 1) + sL * 30 * inF('lake', y, 120), wide = y => inF('village', y);
  const dial = (k, y, m = 80) => feats.reduce((a, F) => F[k] === undefined || F.at0 === undefined ? a : a + F[k] * smooth(span(F)[0] - m, span(F)[0] + 20, y) * (1 - smooth(span(F)[1] - 20, span(F)[1] + m, y)), 0); // a segment's own dial at row y (0 where it has none)
  const fw = y => lerp(26 + 12 * vn(y * 0.006, 5.5) + 16 * wide(y) + 34 * inF('lake', y, 120) + 6 * inF('forest', y) + dial('floorW', y), bas ? 74 + 4 * vn(y * 0.01, 8.8) : 13, inF('pass', y, bas ? 100 : 60)), rise = y => P.rise ? smooth(0, P.rise, y) : 1, ridged = (x, y, f, s) => 1 - Math.abs(2 * vn(x * f + s, y * f) - 1);
  const GW = (W >> 1) + 2, GL = (L >> 1) + 2, NZ = new Float32Array(GW * GL); // the large noise (spurs and gullies running down to the valley, crests) on a 2 px grid, interpolated
  for (let j = 0; j < GL; j++) for (let i = 0; i < GW; i++) { const x = i * 2, y = j * 2; NZ[j * GW + i] = 30 * (1 - Math.abs(2 * vn(x * 0.011 + seed % 13, y * 0.026) - 1)) + 10 * ridged(x, y, 0.045, 9); }
  const nz = (x, y) => { const i = x >> 1, j = y >> 1, fx = (x & 1) * 0.5, fy = (y & 1) * 0.5, a = NZ[j * GW + i], b = NZ[j * GW + i + 1], c = NZ[(j + 1) * GW + i], d = NZ[(j + 1) * GW + i + 1]; return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; };
  for (let y = 0; y < L; y++) { const a = vx(y), w = fw(y), r = rise(y) * (1 + 0.35 * inF('pass', y, 60)) * (th ? 1 - smooth(yT + 30, yT + 140, y) : 1); for (let x = 0; x < W; x++) { const d = Math.abs(x + 0.5 - a), e = smooth(w - 4, w + 70, d);
    let h = e > 0 ? r * (e * 74 + Math.pow(e, 0.8) * (nz(x, y) + 4 * vn(x * 0.14, y * 0.14))) : 0;
    if (th) h = Math.max(h, smooth(yT - 112, yT - 52, y) * (1 - smooth(yM - 4, yM + 1, y) * (holdOx ? 1 - smooth(20, 40, Math.max(0, 15 + ox - x, x - 205 - ox)) : 1)) * (86 + 64 * Math.sin(Math.PI * clamp((y - yT + 52) / (yM - yT + 52), 0, 1)) + 1.5 * nz(x, y) + 12 * vn(x * 0.14, y * 0.14)) * (0.85 + 0.3 * vn(x * 0.05, 3.7))); /* the massif that closes the valley, right across the map: a ramp, then 384 rows of high ground with the glacier on it, a rock face on its north side; the railway comes out of it */ Hg[idx(x, y)] = h; } }
  let tL = now(); const lap = k => { const t = now(); plan.stage[k] = +(t - tL).toFixed(2); tL = t; }; lap('mountains');
  const H = (x, y) => Hg[idx(clamp(Math.round(x), 0, W - 1), clamp(Math.round(y), 0, L - 1))];
  const flatten = (x0, y0, w, h, m) => { let lo = 1e9; for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (inB(x, y)) lo = Math.min(lo, Hg[idx(x, y)]);
    for (let y = y0 - m; y < y0 + h + m; y++) for (let x = x0 - m; x < x0 + w + m; x++) if (inB(x, y)) { const i = idx(x, y), dd = Math.max(x0 - x, x - (x0 + w - 1), y0 - y, y - (y0 + h - 1), 0) / (m + 1); Hg[i] = lerp(lo, Hg[i], Math.max(0, dd) * dd); } return lo; }; // a terrace: level ground round a building, easing back into the slope
  // 2b. the road's end (owner: no tunnel for the road): a depot at the foot of the massif. A turning circle of dirt; across the track before it a tank trap (dragon's
  // teeth, hedgehogs, wire); on the pads round it two gun turrets (artillery), a flak pit and a pillbox facing the road, a guard hut and two parked trucks.
  if (thF) { const cx = Math.round(MX(yEnd)), sd = cx < W / 2 ? 1 : -1;
    for (let y = yEnd - 15; y <= yEnd + 15; y++) for (let x = cx - 17; x <= cx + 17; x++) { if (!inB(x, y) || (x + 0.5 - cx) ** 2 / 289 + (y + 0.5 - yEnd) ** 2 / 225 > 1 || reserved[idx(x, y)] && Kr[idx(x, y)] !== K.ROAD) continue; const i = idx(x, y); Kr[i] = K.ROAD; Br[i] = -3; reserved[i] = 1; Hg[i] = 0; } // the turning circle (packed gravel)
    const pad = (x, y, w, h, kind, on, r) => { const x0 = x - (w >> 1), y0 = y - (h >> 1); if (!free(x0, y0, w, h)) return null; const lo = flatten(x0, y0, w, h, 5); for (let yy = y0; yy < y0 + h; yy++) for (let xx = x0; xx < x0 + w; xx++) if (((xx + 0.5 - x) / (w / 2)) ** 2 + ((yy + 0.5 - y) / (h / 2)) ** 2 <= 1) { const i = idx(xx, yy); Kr[i] = K.LOT; Br[i] = -1; reserved[i] = 1; Hg[i] = lo; } return kind ? slot(kind, on, x, y, r) : null; }; // a round gravel pad
    pad(cx + sd * 39, yEnd + 28, 17, 17, 'arty', 'lot', 6); pad(cx - sd * 36, yEnd + 8, 17, 17, 'arty', 'lot', 6); pad(cx - sd * 28, yEnd + 30, 13, 13, 'flak', 'lot', 5); pad(cx + sd * 2, yEnd + 44, 15, 15, 'bunker', 'pad', 6);
    { const hx = cx + (sd > 0 ? 19 : -26), hy = yEnd + 17; if (free(hx - 2, hy - 2, 11, 9)) { const it = addItem({ t: 'works', label: 'Guard hut', x0: hx, y0: hy, w: 7, h: 5, ori: 'h', style: 'gable', roof: 1 }); rect(hx, hy, 7, 5, K.BLDG, it.id, 0); } }
    slot('parked', 'pad', cx - sd * 15, yEnd - 3, 5); slot('parked', 'pad', cx + sd * 13, yEnd + 6, 5);
    for (const yy of [yEnd - 34, yEnd - 28]) for (let x = cx - 24; x <= cx + 24; x += yy === yEnd - 34 ? 6 : 7) { if (Math.abs(x - cx) < 6) continue; plan.obstacles.push({ kind: yy === yEnd - 34 ? 'trap' : 'hedgehog', x: x + ((rnd(41, x, yy) * 3) | 0) - 1, y: yy + ((rnd(42, x, yy) * 3) | 0) - 1 }); }
    for (const [x0, x1] of [[cx - 30, cx - 7], [cx + 7, cx + 30]]) { for (const dy of [0, 3]) { const wr = []; for (let x = x0; x <= x1; x += 2) wr.push([x, Math.round(yEnd - 39 - dy + 1.5 * Math.sin(x * 0.4))]); plan.wires.push(wr); } } // wire in front of the trap
    for (let x = cx - 26; x <= cx + 26; x += 8) if (Math.abs(x - cx) > 8) plan.obstacles.push({ kind: 'stake', x, y: yEnd - 22 + ((rnd(43, x) * 3) | 0) }); }
  // 2c. the water source (owner): a glacier lies in a cirque on the massif and flows north; its toe gives a meltwater stream (a frozen one: K.ICE, B -88) that
  // cuts a gully down the north slope and comes out of the rock face as the gorge's river. The glacier is K.ICE, B -89: blue-white ice with crevasses across its flow.
  if (th) { const gy0 = yT + 20, gy1 = yT + 250, phG = rnd(60) * 6.283, gxc = y => 112 + (holdOx ? ox : 0) + 14 * Math.sin(y * 0.013 + phG), A = y => 86 + 64 * Math.sin(Math.PI * clamp((y - yT + 52) / (yM - yT + 52), 0, 1)), gsf = y => 0.8 * A(y) - 18 * clamp((y - gy0) / (gy1 - gy0), 0, 1);
    const xEnd = P.finale === 'gorge' ? Dz.mid + 2.2 * Math.sin(yM * 0.027 + phG) + 1.4 * Math.sin(yM * 0.077 + phG * 2) : P.finale === 'depot' ? 140 : 112, sx0 = gxc(gy1);
    for (let y = gy0; y <= gy1; y++) { const t = (y - gy0) / (gy1 - gy0), hw = (58 * Math.pow(1 - t, 0.8) + 10 + (vn(y * 0.03, 3.3) - 0.5) * 10) * Math.sqrt(smooth(0, 0.14, t));
      for (let x = Math.floor(gxc(y) - hw - 8); x <= gxc(y) + hw + 8; x++) { if (!inB(x, y)) continue; const i = idx(x, y), d = Math.abs(x + 0.5 - gxc(y)) + (vn(x * 0.1, y * 0.1) - 0.5) * 6; if (d >= hw) continue; Kr[i] = K.ICE; Br[i] = -89; reserved[i] = 1; Hg[i] = lerp(Hg[i], gsf(y) + (vn(x * 0.07, y * 0.07) - 0.5) * 3, smooth(0, 7, hw - d)); } }
    for (let y = gy1 - 8; y < (P.finale === 'railgorge' ? gy1 - 8 : yM - 2); y++) { const u = smooth(gy1, yM - 2, y), sx = lerp(sx0, xEnd, u) + 5 * Math.sin(y * 0.045 + phG) * smooth(gy1, gy1 + 30, y) * (1 - smooth(yM - 62, yM - 2, y)), hwS = 1.6 + 5.2 * u, fl = lerp(gsf(gy1), 4, u);
      for (let x = Math.floor(sx - hwS - 26); x <= sx + hwS + 26; x++) { if (!inB(x, y)) continue; const i = idx(x, y), d = Math.abs(x + 0.5 - sx); if (Kr[i] === K.ICE && Br[i] === -89) { if (d < hwS) Br[i] = -88; continue; } Hg[i] = P.finale === 'depot' ? Math.min(Hg[i], fl + 1.45 * Math.max(0, d - hwS)) : lerp(fl, Hg[i], smooth(hwS, hwS + 9, d)); /* (the harbour finale: banks that rise at 1.45 px per px, so snow slopes and not a black rock face) */ if (d < hwS) { Kr[i] = K.ICE; Br[i] = -88; reserved[i] = 1; Hg[i] = fl; } } } }
  // 2d. a loop's pass (P.variant, features[].basin): the valley opens into a wide basin (a floor about 150 px across, the road straight through its middle) holding a base, in the order the player meets it:
  // the gate (a tank trap, wire, flak and bunkers, a guard hut), then side by side the airbase on the east (a runway beside the road, an apron with five hangars, a control tower) and the depot yard on the west (nine fuel tanks,
  // warehouses, trucks), then the factory on the west (two saw-roof halls, chimneys, a cooling tower, stores) with a clear patch on the east for the Drilling's tank pit, artillery on the rim; the road's old end (the depot at the foot of the massif) follows it.
  // Everything stands on the flat floor, clear of the road.
  if (bas) { const [pa, pb] = bas, cx0 = Math.round(MX((pa + pb) / 2)), B0 = plan.basin = { y0: pa, y1: pb, cx: cx0, parts: {} };
    const lay = (dx, u, w, h, k) => { for (let y = pa + u; y < pa + u + h; y++) for (let x = cx0 + dx; x < cx0 + dx + w; x++) if (inB(x, y) && !reserved[idx(x, y)]) { const i = idx(x, y); Kr[i] = k; Br[i] = -1; Hg[i] = 0; } }; // ground of a yard or a runway (not reserved: buildings go on it)
    const bld = (dx, u, w, h, props) => { const x0 = cx0 + dx, y0 = pa + u; if (!free(x0, y0, w, h, 1)) return null; const it = addItem(Object.assign({ t: 'works', x0, y0, w, h, ori: w >= h ? 'h' : 'v', style: 'gable', roof: 3 }, props)); rect(x0, y0, w, h, K.BLDG, it.id, 0); return it; };
    const rnd2 = (dx, u, r, props) => { const cx = cx0 + dx + 0.5, cy = pa + u + 0.5, x0 = Math.floor(cx - r), y0 = Math.floor(cy - r), w = Math.ceil(2 * r) + 2; if (!free(x0, y0, w, w, 1)) return null;
      const it = addItem(Object.assign({ t: 'works', round: true, x0, y0, w, h: w, acx: cx, acy: cy, r }, props)); for (let y = y0; y < y0 + w; y++) for (let x = x0; x < x0 + w; x++) if (inB(x, y) && Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < r) { const i = idx(x, y); Kr[i] = K.BLDG; Br[i] = it.id; reserved[i] = 1; Hg[i] = 0; } return it; };
    const pad = (dx, u, w, h, kind, on, r) => { const x0 = cx0 + dx - (w >> 1), y0 = pa + u - (h >> 1); if (!free(x0, y0, w, h)) return null; rect(x0, y0, w, h, K.LOT, -1, 0); return slot(kind, on, x0 + w / 2, y0 + h / 2, r); };
    const count = k => { B0.parts[k] = (B0.parts[k] || 0) + 1; };
    // the gate
    for (const [u, kind] of [[46, 'trap'], [54, 'hedgehog']]) for (let dx = -60; dx <= 60; dx += kind === 'trap' ? 6 : 7) { if (Math.abs(dx) < 8) continue; plan.obstacles.push({ kind, x: cx0 + dx + ((rnd(71, dx, u) * 3) | 0) - 1, y: pa + u + ((rnd(72, dx, u) * 3) | 0) - 1 }); }
    for (const [a, b] of [[-62, -9], [9, 62]]) for (const du of [0, 3]) { const wr = []; for (let x = cx0 + a; x <= cx0 + b; x += 2) wr.push([x, Math.round(pa + 40 - du + 1.5 * Math.sin(x * 0.4))]); plan.wires.push(wr); }
    for (const dx of [-50, 50]) if (pad(dx, 66, 13, 13, 'bunker', 'pad', 6)) count('bunker'); for (const dx of [-30, 30]) if (pad(dx, 78, 13, 13, 'flak', 'lot', 5)) count('flak');
    if (bld(12, 60, 7, 5, { label: 'Guard hut', style: 'gable', roof: 1 })) count('hut');
    // the airbase on the east side of the road: the runway beside it, an apron with five hangars and the tower; the depot yard on the west side: nine fuel tanks and warehouses
    const ry0 = pa + 96, ry1 = pa + 286; lay(10, 96, 18, 191, K.RUNWAY); lay(28, 104, 40, 173, K.APRON);
    plan.airbase = { rx: cx0 + 19, rw: 18, y0: ry0, y1: ry1, tx: cx0 + 36, planes: [], lamps: [], basin: true }; B0.runway = [ry0, ry1];
    for (const u of [108, 138, 168, 198, 228]) if (bld(46, u, 22, 22, { label: 'Hangar', style: 'gable', roof: 3 })) count('hangar');
    for (const u of [120, 150, 180, 210, 240]) if (slot('parked', 'apron', cx0 + 36, pa + u, 7)) count('plane');
    if (bld(30, 262, 10, 10, { label: 'Control tower', style: 'flat', roof: 3 })) count('tower');
    lay(-66, 88, 56, 84, K.WORKS);
    for (const u of [104, 124, 144]) for (const dx of [-56, -37, -18]) if (rnd2(dx, u, 7, { label: 'Fuel tank', part: 'tank' })) count('tank');
    for (const u of [186, 208]) if (bld(-62, u, 32, 16, { label: 'Warehouse', style: 'gable', roof: 1 })) count('warehouse');
    for (const [dx, u] of [[-20, 200], [-20, 232]]) if (slot('parked', 'pad', cx0 + dx, pa + u, 5)) count('truck');
    if (pad(-58, 236, 13, 13, 'flak', 'lot', 5)) count('flak'); if (pad(62, 290, 13, 13, 'flak', 'lot', 5)) count('flak');
    // the factory west of the road: two saw-roof halls, chimneys, a cooling tower, a store; the east side is left open (a tank pit goes there)
    lay(-66, 254, 58, 168, K.WORKS);
    for (const u of [262, 298]) if (bld(-64, u, 44, 26, { label: 'Factory', style: 'saw', roof: 3 })) count('factory');
    for (const u of [276, 312]) { const c = rnd2(-14, u, 2.7, { label: 'Chimney', part: 'chimney' }); if (c) { plan.stacks.push({ x: c.acx, y: c.acy, big: true }); count('chimney'); } }
    { const c = rnd2(-38, 364, 11, { label: 'Cooling tower', part: 'cooling' }); if (c) { plan.steam.push({ x: c.acx, y: c.acy, r: 11 }); count('cooling'); } }
    if (bld(-64, 392, 40, 20, { label: 'Warehouse', style: 'gable', roof: 1 })) count('warehouse');
    lay(10, 400, 48, 48, K.WORKS); for (const u of [404, 426]) if (bld(14, u, 34, 18, { label: 'Warehouse', style: 'gable', roof: 1 })) count('warehouse');
    if (pad(-56, 440, 15, 15, 'arty', 'lot', 6)) count('arty'); if (pad(58, 452, 15, 15, 'arty', 'lot', 6)) count('arty');
    for (const dx of [-56, 56]) if (pad(dx, 590, 13, 13, 'flak', 'lot', 5)) count('flak'); /* (beyond the road's old end: the basin's last rim guns) */ }
  // 3. the mountain village. The special places first (chapel, sawmill, cable car, ski jump, lanes), the chalets along the road last.
  const rndK = k => k ? (t, i, j) => rnd(t + 7000 * k, i, j) : rnd; // (a second village or lake draws its own numbers; the first keeps the plan's, so a plan with one of each is as it was)
  plan.alpines = []; plan.iceLakes = [];
  for (const [vk, vs] of fs('village').entries()) { const rnd = rndK(vk), [ya, yb] = vs, sC = rnd(10) < 0.5 ? -1 : 1, A = { y0: ya, y1: yb, chalets: 0, terraces: 0 }; if (!vk) plan.alpine = A; plan.alpines.push(A); /* (plan.alpine: the first, as before) */
    const house = (x0, y0, w, h, front, roof) => { const it = addItem({ t: 'house', label: 'Chalet', x0, y0, w, h, ori: front === 'W' || front === 'E' ? 'h' : 'v', front, style: 'gable', roof, run: -1 - plan.items.length }); rect(x0, y0, w, h, K.BLDG, it.id, flatten(x0, y0, w, h, 3)); return it; };
    const yard = (x, y, dx, dy, to) => { for (let k = 0; k < 9; k++) { const xx = x + dx * k, yy = y + dy * k; if (!inB(xx, yy)) return; const i = idx(xx, yy); if (Kr[i] === to) return; Kr[i] = K.FRONT; Br[i] = -1; reserved[i] = 1; } }; // the front yard, out to the street
    const side = (s, y, d) => Math.round(MX(y) + s * (4.5 + d)) - (s > 0 ? 0 : 1); // the first column d px beyond the road's edge on side s
    // the chapel on the floor, its bell tower to the south, a graveyard round it, flak beside it
    { const cy = Math.round(lerp(ya, yb, 0.45 + (rnd(11) - 0.5) * 0.1)), cx = sC > 0 ? side(1, cy + 8, 9) : side(-1, cy + 8, 9) - 8;
      if (free(cx - 5, cy - 9, 19, 31)) { rect(cx - 5, cy - 9, 19, 31, K.CHYARD, -1, flatten(cx - 5, cy - 9, 19, 31, 2)); yard(sC > 0 ? cx - 6 : cx + 14, cy + 6, -sC, 0, K.ROAD);
        const CH = { parts: [], chapel: true }, nave = addItem({ t: 'civic', label: 'Chapel', x0: cx, y0: cy - 2, w: 9, h: 18, ori: 'v', style: 'gable', roof: 0, church: CH }); rect(cx, cy - 2, 9, 18, K.BLDG, nave.id);
        const tw = addItem({ t: 'civic', label: 'Bell tower', part: 'tower', x0: cx + 1, y0: cy - 8, w: 7, h: 6, ori: 'v', style: 'hip', roof: 5, church: CH }); rect(cx + 1, cy - 8, 7, 6, K.BLDG, tw.id); CH.parts.push(nave.id, tw.id); A.chapel = { x: cx + 4, y: cy };
        const fx = cx + 4 + sC * 20, fy = cy + 30; if (free(fx - 5, fy - 5, 11, 11)) { rect(fx - 5, fy - 5, 11, 11, K.LOT, -1); slot('flak', 'lot', fx, fy, 5); } } }
    // a sawmill with its log piles and smoke
    { const s = -sC, sy = Math.round(lerp(ya, yb, 0.2)), x0 = s > 0 ? side(1, sy, 5) : side(-1, sy, 5) - 17; if (free(x0, sy - 6, 18, 17)) { const it = addItem({ t: 'works', label: 'Sawmill', x0, y0: sy, w: 18, h: 11, ori: 'h', style: 'gable', roof: 2 }); rect(x0, sy, 18, 11, K.BLDG, it.id, flatten(x0, sy - 6, 18, 17, 4)); yard(s > 0 ? x0 - 1 : x0 + 18, sy + 5, -s, 0, K.ROAD); plan.stacks.push({ x: x0 + 3, y: sy + 9, big: false });
      for (let k = 0; k < 3; k++) { const hx = x0 + 3 + k * 6, hy = sy - 4; rect(hx - 2, hy - 2, 5, 4, K.WORKS, -1); plan.heaps.push({ x: hx, y: hy, r: 2.6, logs: true }); } A.sawmill = true; } }
    // the cable car: a valley station by the road, pylons up the slope, a mountain station near the crest with a flak post
    { const s = -sC, yV = Math.round(lerp(ya, yb, 0.8)), xv = s > 0 ? side(1, yV + 4, 4) : side(-1, yV + 4, 4) - 9, yT = Math.min(L - 16, yV + 64), xT = s > 0 ? W - 20 - Math.round(oxAt(yV)) : 8 + Math.round(oxAt(yV));
      if (free(xv, yV, 10, 8, 1) && free(xT, yT, 12, 9, 2)) { const vs2 = addItem({ t: 'works', label: 'Valley station', x0: xv, y0: yV, w: 10, h: 8, ori: 'h', style: 'gable', roof: 0 }); rect(xv, yV, 10, 8, K.BLDG, vs2.id, flatten(xv, yV, 10, 8, 3)); yard(s > 0 ? xv - 1 : xv + 10, yV + 4, -s, 0, K.ROAD);
        const ms = addItem({ t: 'works', label: 'Mountain station', x0: xT, y0: yT, w: 12, h: 9, ori: 'h', style: 'flat', roof: 3 }); rect(xT, yT, 12, 9, K.BLDG, ms.id, flatten(xT - 8, yT - 10, 28, 24, 4));
        const lx = xT + 6 - s * 12, ly = yT - 6; if (free(lx - 5, ly - 5, 11, 11)) { rect(lx - 5, ly - 5, 11, 11, K.LOT, -1); slot('flak', 'lot', lx, ly, 5); }
        const a = [xv + 5, yV + 4], b = [xT + 6, yT + 4], n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 22)), pyl = []; for (let k = 1; k < n; k++) pyl.push([Math.round(lerp(a[0], b[0], k / n)), Math.round(lerp(a[1], b[1], k / n))]);
        plan.cables.push({ x0: a[0], y0: a[1], x1: b[0], y1: b[1], pylons: pyl, cabins: [0.3 + rnd(22) * 0.1, 0.65 + rnd(23) * 0.1] }); A.cable = true; } }
    // the ski jump down the other slope: tower at the top, the in-run, the take-off, the landing hill widening with its distance lines, the outrun on the floor
    for (let tryJ = 0; tryJ < 6 && !A.jump; tryJ++) { const s = vx(lerp(ya, yb, 0.65)) < W / 2 ? 1 : -1, yJ = Math.round(lerp(ya, yb, [0.66, 0.6, 0.72, 0.54, 0.78, 0.5][tryJ] + (rnd(21) - 0.5) * 0.04)), xo = side(s, yJ, 6), xl = Math.round(vx(yJ) + s * (fw(yJ) + 4)), xt = Math.round(vx(yJ) + s * (fw(yJ) + 34)), xtop = s > 0 ? W - 10 - Math.round(oxAt(yJ)) : 9 + Math.round(oxAt(yJ));
      let ok = s * (xtop - xt) > 12 && s * (xl - xo) > 6; for (let x = Math.min(xo, xtop); x <= Math.max(xo, xtop) && ok; x++) for (let d = -12; d <= 12; d++) if (!inB(x, yJ + d) || reserved[idx(x, yJ + d)]) ok = false;
      if (ok) { const hTop = H(xtop, yJ), hT = H(xt, yJ), J = { y: yJ, s, xo, xl, xt, xtop }, u0 = x => s * (x - xo), prof = x => { const u = u0(x); return u <= u0(xl) ? 1 : u <= u0(xt) ? lerp(1, hT, (u - u0(xl)) / (u0(xt) - u0(xl))) : lerp(hT + 2, hTop, (u - u0(xt)) / Math.max(1, u0(xtop) - u0(xt))); };
        for (let x = Math.min(xo, xtop); x <= Math.max(xo, xtop); x++) { const u = u0(x), hw = u < u0(xl) ? 9 : u <= u0(xt) ? lerp(9, 3, (u - u0(xl)) / (u0(xt) - u0(xl))) : 2; for (let d = -Math.ceil(hw); d <= hw; d++) { const i = idx(x, yJ + d); Kr[i] = K.PLAZA; Br[i] = u > u0(xt) ? -97 : -96; reserved[i] = 1; Hg[i] = prof(x); } }
        const tx = s > 0 ? xtop - 2 : xtop - 4, tw = addItem({ t: 'works', label: 'Ski jump tower', x0: tx, y0: yJ - 3, w: 7, h: 7, ori: 'v', style: 'flat', roof: 2 }); rect(tx, yJ - 3, 7, 7, K.BLDG, tw.id);
        const jx = xt - 2, jy = yJ + 13; if (free(jx, jy, 5, 5)) { const jt = addItem({ t: 'works', label: "Judges' tower", x0: jx, y0: jy, w: 5, h: 5, ori: 'v', style: 'flat', roof: 2 }); rect(jx, jy, 5, 5, K.BLDG, jt.id, flatten(jx, jy, 5, 5, 2)); }
        plan.jumps.push(J); A.jump = true; } }
    // lanes climbing onto terraces, chalets beside them
    for (let tk = 0; tk < 8; tk++) { const k = tk & 1; if (A.lanes && A.lanes[k]) continue; const s = k ? sC : -sC, yL = Math.round(lerp(ya, yb, (k ? [0.86, 0.76, 0.92, 0.7] : [0.33, 0.42, 0.26, 0.5])[tk >> 1])), x1 = Math.round(vx(yL) + s * (fw(yL) + 52)), xs0 = Math.round(MX(yL) + s * 4), pts = [];
      for (let x = xs0; s > 0 ? x <= x1 : x >= x1; x += s) pts.push([x, yL + Math.round(Math.max(0, s * (x - xs0) - 26) * 0.22), 5]);
      if (pts.length < 30 || pts.some((p, q) => q > 4 && (!inB(p[0], p[1] + 3) || !inB(p[0], p[1] - 3) || [-2, -1, 0, 1, 2].some(d => reserved[idx(p[0], p[1] + d)])))) continue;
      const st = { cls: 'local', axis: 'h', tank: false, pts, yc: yL, side: s, x0: Math.min(xs0, x1), x1: Math.max(xs0, x1), w: 5, lane: true }; st.id = plan.streets.length; plan.streets.push(st); (A.lanes || (A.lanes = []))[k] = true; // (each lane tries a few places along the village)
      for (const [x, yy] of pts) { const lv = H(x, yy); for (let d = -2; d <= 2; d++) { const i = idx(x, yy + d); if (Kr[i] === K.ROAD) continue; Kr[i] = K.STREET; Br[i] = -2 - st.id; reserved[i] = 1; Hg[i] = lv; } }
      for (let q = 16; q < pts.length - 8; q += 14 + ((rnd(18, k, q) * 6) | 0)) { const [x, yy] = pts[q], up = rnd(19, k, q) < 0.6, w = 9, h = 8, x0 = x - 4, y0 = up ? yy + 5 : yy - 5 - h;
        if (free(x0, y0, w, h, 1)) { house(x0, y0, w, h, up ? 'S' : 'N', [2, 6, 0][(rnd(20, k, q) * 3) | 0]); yard(x0 + 4, up ? y0 - 1 : y0 + h, 0, up ? -1 : 1, K.STREET); A.terraces++; } } }
    // the roadblock bunker at the village's entry
    { const by = ya + 6, bx = side(sC, by, 12) + sC * 4; if (free(bx - 5, by - 5, 11, 11)) { rect(bx - 5, by - 5, 11, 11, K.LOT, -1); slot('bunker', 'lot', bx, by, 5); } }
    // chalets along the road, gables to it, a small fenced plot behind some
    for (const s of [-1, 1]) { let y = ya + 14 + Math.round(rnd(12, s) * 10); while (y < yb - 12) { const w = 9 + ((rnd(13, y, s) * 4) | 0), h = 8 + ((rnd(14, y, s) * 3) | 0), x0 = s > 0 ? side(1, y + h / 2, 3) : side(-1, y + h / 2, 3) - w + 1;
        if (free(x0, y, w, h, 2) && H(x0 + w / 2, y + h / 2) < 14) { house(x0, y, w, h, s > 0 ? 'W' : 'E', [2, 2, 0, 6, 1][(rnd(15, y, s) * 5) | 0]); yard(s > 0 ? x0 - 1 : x0 + w, y + (h >> 1), -s, 0, K.ROAD); yard(s > 0 ? x0 - 1 : x0 + w, y + (h >> 1) - 2, -s, 0, K.ROAD); A.chalets++;
          const px = s > 0 ? x0 + w + 3 : x0 - 8; if (rnd(16, y, s) < 0.45 && free(px, y + 1, 5, 4, 1)) { const sh = addItem({ t: 'works', label: 'Woodshed', x0: px, y0: y + 1, w: 5, h: 4, ori: 'h', style: 'flat', roof: 2 }); rect(px, y + 1, 5, 4, K.BLDG, sh.id, flatten(px, y + 1, 5, 4, 1)); } y += h + 5 + ((rnd(17, y, s) * 10) | 0); } else y += 5; } } }
  // the frozen lake on the valley floor beside the road (lake_valley), fishing huts on it, and an ice road across it (a tank route) that leaves
  // the road at the lake's south end and joins it again at the north end
  for (const [lkK, lk] of fs('lake').entries()) { const rnd = rndK(lkK), [p0, p1] = lk, cy = (p0 + p1) / 2, ry = (p1 - p0) * 0.42, LK = { y0: Math.round(cy - ry), y1: Math.round(cy + ry), huts: 0, xc: [] }, xcAt = y => vx(y) + sL * 14; if (!lkK) plan.lake = LK; plan.iceLakes.push(LK); /* (plan.lake: the first, as before) */
    for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++) { const xc = xcAt(y), rx = 30 + 6 * vn(y * 0.03, 8.1); for (let x = Math.floor(xc - rx - 3); x <= xc + rx + 3; x++) { if (!inB(x, y)) continue; const i = idx(x, y), e = Math.hypot((x + 0.5 - xc) / rx, (y + 0.5 - cy) / ry) + (vn(x * 0.08, y * 0.08) - 0.5) * 0.16; if (e < 1 && !reserved[i]) { Kr[i] = K.ICE; Br[i] = -86; reserved[i] = 1; Hg[i] = 0; } } }
    const ya = Math.round(cy - ry * 0.9), yb = Math.round(cy + ry * 0.9), xl = y => { const f = smooth(ya, ya + 40, y) * (1 - smooth(yb - 40, yb, y)); return lerp(MX(y), xcAt(y), f); }, pts = [];
    for (let y = ya; y <= yb; y++) pts.push([xl(y), y, 8]); const st = { cls: 'collector', axis: 'v', tank: true, ice: true, pts, y0: ya, y1: yb }; st.id = plan.streets.length; plan.streets.push(st);
    for (const [xc, y] of pts) for (let x = Math.floor(xc - 4); x <= xc + 4; x++) { if (!inB(x, y)) continue; const i = idx(x, y); if (Kr[i] === K.ROAD) continue; if (Math.abs(x + 0.5 - xc) < 4) { Kr[i] = K.ROAD; Br[i] = -2 - st.id; reserved[i] = 1; Hg[i] = 0; } }
    for (let k = 0; k < 5; k++) { const y = Math.round(lerp(cy - ry * 0.6, cy + ry * 0.6, k / 4)) + ((rnd(41, k) * 8) | 0), x = Math.round(xcAt(y) + sL * (12 + rnd(42, k) * 10)) - 2; let ok = true; for (let yy = y - 1; yy < y + 5; yy++) for (let xx = x - 1; xx < x + 5; xx++) if (!inB(xx, yy) || Kr[idx(xx, yy)] !== K.ICE) ok = false;
      if (ok) { const it = addItem({ t: 'works', label: 'Fishing hut', x0: x, y0: y, w: 4, h: 4, ori: 'h', style: 'flat', roof: 2 }); rect(x, y, 4, 4, K.BLDG, it.id); LK.huts++; } } }
  // the throat into the boss yard (owner 1B): the spur closes the valley; two lines come out of its tunnel portals (the yard's tracks 3 and 4,
  // x 96 and 122) and fan out on long points (about 1 in 3.3), the outer tracks first, onto the yard's eight tracks (x 18 + 26 i), which run
  // on into the yard at the level's end. Ballast spreads between the tracks over the last rows, as in the yard. The road ends in a tunnel beside them.
  // the finale 'iceYard' (owner: mockup of options 3 and 2 combined): below the spur the two lines cross a deep gorge on a double-track stone
  // viaduct, fan out on steeper points (about 1 in 2.4) onto the yard's eight tracks, and run out onto the frozen lake, where the train boss's
  // yard lies on the ice (the plan reaches on past the level's end: feature 'arena'). Sleepers on the ice, snow drifted along the rails,
  // pressure ridges and refrozen shell holes between the tracks.
  // the finale 'gorge' (owner: option 1): the four tracks come out of the spur's tunnels at their places (x 36, 68 | 156, 188) and run up a narrow
  // valley on either side of a frozen river; the valley closes in and the river drops into a gorge, and each pair of tracks goes on as a hillside
  // viaduct along its wall (the plan reaches on past the level's end as the boss's arena: feature 'arena'). Along the gorge: avalanche
  // galleries over the outer tracks, rock spurs the tracks pass through in short tunnels, cornices on the wall tops above the open stretches (and
  // above some galleries), refuges bulging from the parapets, the supply trains' truss bridge, wrecks on the river ice (plan.gorge)
  if (th && P.finale === 'gorge') { const yP = yM - 2, RM = plan.RM = new Uint8Array(N), rank = [0, 3, 5, 4, 1, 2, 3], yG0 = yP + 110, yG = yG0 + 70, D = Dz, ph3 = rnd(60) * 6.283, oxG = holdOx ? ox : 0;
    const G = plan.gorge = { y0: yP, y1: L - 1, ya: yG0, yb: yG, cx: new Float32Array(L - yP), gal: [], spurs: [], corn: [], bridges: [], refuges: [], wrecks: [] };
    const cxAt = y => D.mid + 2.2 * Math.sin(y * 0.027 + ph3) + 1.4 * Math.sin(y * 0.077 + ph3 * 2), LWx = y => 15 + oxG + 3 * Math.sin(y * 0.024 + ph3) + 3 * vn(y * 0.06, 2.2), RWx = y => 205 + oxG + 3 * Math.sin(y * 0.021 + ph3 * 3) + 3 * vn(y * 0.06, 4.4);
    const z0 = yG + 30, z1 = L - 20, arF = fs('arena')[0], a0 = arF ? arF[0] : yG + 120; // the bridges: the first about 10 s into the boss fight, then one every 800 rows (about 33 s at the fight's scroll), each 240 rows long
    for (let k = 0, ya = a0 + 420; ya + 260 < z1; k++, ya += 800) G.bridges.push({ ya, yb: ya + 240, lr: k % 2 ? -1 : 1 });
    const busyB = (y, m) => G.bridges.some(b => y > b.ya - m && y < b.yb + m), busyS = (s, y, m) => G.spurs.some(q => q.s === s && y > q.y0 - m && y < q.y1 + m);
    { let s = rnd(62) < 0.5 ? -1 : 1; for (let y = z0 + 160 + ((rnd(61) * 120) | 0); y < z1 - 80; y += 420 + ((rnd(63, y) * 220) | 0)) { if (busyB(y, 50) || busyB(y + 60, 50)) continue; G.spurs.push({ s, y0: y, y1: y + 44 + ((rnd(64, y) * 16) | 0) }); s = -s; } }
    for (const s of [-1, 1]) { let y = z0 + ((rnd(65, s + 2) * 80) | 0), open = true;
      while (y < z1) { if (open) { const n = 90 + ((rnd(66, y, s + 2) * 90) | 0), mid = Math.round(y + n / 2); if (mid + 18 < L && !busyB(mid, 34) && !busyS(s, mid, 34)) G.corn.push({ s, y: mid, half: 14, over: 0 }); y += n; }
        else { const n = 60 + ((rnd(67, y, s + 2) * 50) | 0); let ok = y + n < z1 && !busyB(y + n, 30) && !busyS(s, y + n, 14); for (let yy = y; ok && yy <= y + n; yy += 4) if (busyB(yy, 30) || busyS(s, yy, 14)) ok = false;
          if (ok) { G.gal.push({ s, y0: y, y1: y + n }); if (rnd(68, y, s + 2) < 0.5) G.corn.push({ s, y: y + (n >> 1), half: 14, over: 1 }); } y += n; }
        open = !open; } }
    { let s = -1; for (let y = z0 + 40; y < z1 - 20; y += 150 + ((rnd(69, y) * 70) | 0)) { if (!busyB(y, 24) && !busyS(s, y, 24)) G.refuges.push({ s, y0: y, y1: y + 12 }); s = -s; } }
    for (let y = yG + 60; y < L - 20; y += 300 + ((rnd(70, y) * 260) | 0)) if (!busyB(y, 20)) G.wrecks.push({ y, r: rnd(71, y) * 6.283, d: (rnd(72, y) - 0.5) * 3 });
    const refAt = (s, y) => G.refuges.some(q => q.s === s && y >= q.y0 && y < q.y1);
    for (let y = yP; y < L; y++) { const cx = G.cx[y - yP] = cxAt(y), g = smooth(yG0, yG, y), lw = LWx(y), rw = RWx(y), full = y >= yG;
      for (let x = 0; x < W; x++) { const i = idx(x, y);
        if (x < lw || x > rw) { const e = x < lw ? lw - x : x - rw; Hg[i] = 6 + e * 1.3 + 12 * (1 - Math.abs(2 * vn(x * 0.09 + 5, y * 0.035) - 1)) * smooth(0, 8, e); if (oxG && e > 20) { const hS = (86 + 1.5 * nz(x, y) + 12 * vn(x * 0.14, y * 0.14)) * (0.85 + 0.3 * vn(x * 0.05, 3.7)); Hg[i] = lerp(Hg[i], lerp(hS, lerp(Hg[i], hS, smooth(20, 110, e)), smooth(yP, yP + 70, y)), smooth(20, 40, e)); } /* (the wide world: beyond the old strip the wall goes on as mountains, as the valley's do, the same noise) */ continue; } // the walls: snow, with rock ribs where they steepen (step 4)
        Hg[i] = 0; Kr[i] = K.MEADOW; Br[i] = -1;
        const inner = x > D.f0 + 4 && x < D.f1 - 4;
        if (y >= yG + Math.round(0.5 * Math.max(0, Math.abs(x + 0.5 - cx) - 24) + 6 * (vn(x * 0.2 + 4, 3.1) - 0.5)) && (x >= D.wl && x <= D.wr) && (!inner || (x <= D.c0 + 1 && refAt(-1, y)) || (x >= D.c1 - 1 && refAt(1, y)))) { Kr[i] = K.RBRIDGE; Br[i] = -23; reserved[i] = 1; continue; }
        if (full && inner) { Kr[i] = K.RAVINE; Br[i] = -71; reserved[i] = 1; continue; }
        const d = Math.abs(x + 0.5 - cx), hw = 23 * g + (vn(x * 0.2, y * 0.2) - 0.5) * 3 * g;
        if (g > 0 && d < hw) { Kr[i] = K.RAVINE; Br[i] = -71; reserved[i] = 1; continue; }
        if (d < 2.8 + (1 - g) * 4 + Math.sin(y * 0.11) * 0.6) { Kr[i] = K.ICE; Br[i] = -88; reserved[i] = 1; } } }
    const lay = (xs, y0, y1) => { for (let y = y0; y < y1; y++) { const xc = xs(y), xp = xs(y - 1), dd = xc - xp, sf = Math.sqrt(1 + dd * dd), rc = Math.round(xc), rp = Math.round(xp), rails = [[Math.min(rc, rp) - 3, Math.max(rc, rp) - 3], [Math.min(rc, rp) + 3, Math.max(rc, rp) + 3]];
      for (let x = Math.floor(xc - 8.6 * sf); x <= Math.ceil(xc + 8.6 * sf); x++) { if (!inB(x, y)) continue; const i = idx(x, y), dx = Math.abs(x + 0.5 - (xc + 0.5)) / sf; if (dx > 8.2) continue; const m = rails.some(r => x >= r[0] && x <= r[1]) ? 2 : dx <= 4 ? (y % 5 < 2 ? 3 : 1) : 4;
        if (Kr[i] === K.RBRIDGE) { if (rank[m] > rank[RM[i]]) RM[i] = m; continue; } if (Kr[i] === K.RAVINE || Kr[i] === K.ICE) continue;
        if (rank[m] > rank[RM[i]]) RM[i] = m; Kr[i] = K.RAIL; Br[i] = -1; reserved[i] = 1; Hg[i] = 0; } } };
    for (const tx of D.T) lay(() => tx, yP, L);
    for (const b of G.bridges) { const xs = y => gorgeBridgeX(b, y, D); // the truss over the faces and the chasm, then its rails across both decks
      for (let y = b.ya; y <= b.yb; y++) { const xc = xs(y), dd = xc - xs(y - 1), sf = Math.sqrt(1 + dd * dd); for (let x = Math.floor(xc - 10 * sf); x <= Math.ceil(xc + 10 * sf); x++) { if (!inB(x, y) || x < D.p0 || x > D.p1 + 1) continue; const i = idx(x, y); if (Math.abs(x + 0.5 - xc - 0.5) / sf <= 9.5) { Kr[i] = K.RBRIDGE; Br[i] = -25; RM[i] = 0; reserved[i] = 1; } } }
      lay(xs, b.ya, b.yb + 1); }
    for (const q of G.spurs) for (let y = q.y0; y <= q.y1; y++) for (let x = q.s < 0 ? oxG : D.p1 - 1; x <= (q.s < 0 ? D.p0 + 1 : oxG + 223); x++) { const i = idx(x, y), e = Math.min(y - q.y0, q.y1 - y); Kr[i] = e < 3 ? K.CRAG : K.SLOPE; Br[i] = e < 3 ? -70 : -1; reserved[i] = 1; Hg[i] = Math.max(Hg[i], 10 + Math.min(e, 14) * 1.1 + 14 * (1 - Math.abs(2 * vn(x * 0.11 + 3, y * 0.11) - 1))); } // a rock spur over the deck: the tracks run through it in a short tunnel
    for (const q of G.gal) for (let y = q.y0; y <= q.y1; y++) { const [xa, xb] = D.gal[q.s < 0 ? 0 : 1]; for (let x = xa; x <= xb; x++) { const i = idx(x, y); if (Kr[i] === K.CRAG) continue; Kr[i] = K.RBRIDGE; Br[i] = -24; reserved[i] = 1; Hg[i] = q.s < 0 ? Math.max(0, 3 - (x - xa) * 0.1) : 0; } }
    for (const q of G.corn) for (let y = q.y - q.half; y <= q.y + q.half; y++) { const w = Math.sqrt(Math.max(0, 1 - ((y - q.y) / q.half) ** 2)), e = q.over ? D.gal[q.s < 0 ? 0 : 1][q.s < 0 ? 0 : 1] + q.s : q.s < 0 ? LWx(y) : RWx(y); // (over a gallery: on the wall just beyond its roof)
      for (let k = q.over ? -2 - Math.round(6 * w) : -5; k <= (q.over ? 0 : 1 + Math.round(6 * w)); k++) { const x = Math.round(e + (q.s < 0 ? k : -k)), i = idx(x, y); if (!inB(x, y) || (Kr[i] === K.RBRIDGE && Br[i] === -24) || G.spurs.some(p => p.s === q.s && y >= p.y0 && y <= p.y1)) continue; Kr[i] = K.SLOPE; Br[i] = -72; reserved[i] = 1; } }
    for (const tx of D.T) plan.tunnels.push({ x: tx, y: yP, dir: -1 }); }
  else if (th && P.finale === 'iceYard') { const yP = yM - 2, RM = plan.RM = new Uint8Array(N), rank = [0, 3, 5, 4, 1, 2, 3], T = [18, 44, 70, 96, 122, 148, 174, 200], arF = fs('arena')[0], yA = arF ? arF[0] : L, TR = plan.throat = { y0: yP, tracks: [], ice: yA };
    const g0 = yP + 24, g1 = g0 + 58, ph2 = rnd(50) * 6.283, top = x => g1 + 4 * Math.sin(x * 0.05 + ph2) + 3 * vn(x * 0.2, 9), bot = x => g0 + 4 * Math.sin(x * 0.043 + ph2 * 2) + 3 * vn(x * 0.2, 19), VX0 = 84, VX1 = 134;
    plan.ravines = [{ y0: g0 - 8, y1: g1 + 8, s: 1, top, bot }]; plan.viaduct2 = { x0: VX0, x1: VX1, y0: g0 - 8, y1: g1 + 8 };
    for (let y = g0 - 8; y <= g1 + 8; y++) for (let x = 0; x < W; x++) { const i = idx(x, y); if (y > bot(x) && y < top(x)) { if (x >= VX0 && x <= VX1) { Kr[i] = K.RBRIDGE; Br[i] = -22; } else { Kr[i] = K.RAVINE; Br[i] = -1; } reserved[i] = 1; Hg[i] = 0; } }
    for (let y = yA - 8; y < L; y++) { for (let x = 0; x < W; x++) { const i = idx(x, y); if (reserved[i] || y < yA + 4 * Math.sin(x * 0.06 + ph2) + 2 * vn(x * 0.2, 4)) continue; Kr[i] = K.ICE; Br[i] = -87; reserved[i] = 1; Hg[i] = 0; } } // the lake's shore, the ice beyond it
    const yF = g1 + 16;
    for (let k = 0; k < 8; k++) { const x1 = T[k], x0 = x1 <= 96 ? 96 : 122, n = Math.abs(x1 - x0) / 26, ya = yF + (3 - n) * 40, len = Math.abs(x1 - x0) * 2.4, xs = y => y < ya ? x0 : y > ya + len ? x1 : x0 + (x1 - x0) * smooth(ya, ya + len, y);
      TR.tracks.push({ x0, x1, ya, yb: Math.round(ya + len) });
      for (let y = yP; y < L; y++) { if (n > 0 && y < ya - 1) continue; const xc = xs(y), xp = xs(y - 1), d = xc - xp, sf = Math.sqrt(1 + d * d), rc = Math.round(xc), rp = Math.round(xp), rails = [[Math.min(rc, rp) - 3, Math.max(rc, rp) - 3], [Math.min(rc, rp) + 3, Math.max(rc, rp) + 3]];
        for (let x = Math.floor(xc - 8.6 * sf); x <= Math.ceil(xc + 8.6 * sf); x++) { if (!inB(x, y)) continue; const i = idx(x, y), dx = Math.abs(x + 0.5 - (xc + 0.5)) / sf; if (dx > 8.2) continue; const m = rails.some(r => x >= r[0] && x <= r[1]) ? 2 : dx <= 4 ? (y % 5 < 2 ? 3 : 1) : 4;
          if (Kr[i] === K.RBRIDGE) { if (rank[m] > rank[RM[i]]) RM[i] = m; continue; } if (Kr[i] === K.RAVINE) continue;
          if (Kr[i] === K.ICE && Br[i] === -87 || (Kr[i] === K.RAIL && Br[i] === -99)) { if (dx > 4.2) continue; if (rank[m] > rank[RM[i]]) RM[i] = m; Kr[i] = K.RAIL; Br[i] = -99; continue; } // on the ice: sleepers and rails only
          if (rank[m] > rank[RM[i]]) RM[i] = m; Kr[i] = K.RAIL; Br[i] = -1; reserved[i] = 1; Hg[i] = 0; } }
      if (L - 1 - (ya + len) > 20) plan.trainRuns.push({ x: x1, y0: Math.ceil(ya + len), y1: L - 1, line: 'yard' }); }
    for (let y = yA + 30; y < L - 10; y += 34 + ((rnd(51, y) * 30) | 0)) { const k = (rnd(52, y) * 7) | 0, xa = T[k] + 9, xb = T[k + 1] - 9, kind = rnd(53, y); // between two tracks: a drift ridge, or a refrozen shell hole
      if (kind < 0.55) { const len = 20 + ((rnd(54, y) * 30) | 0); for (let yy = y; yy < Math.min(L, y + len); yy++) for (let x = xa + 1; x <= xb - 1; x++) { const i = idx(x, yy); if (Kr[i] === K.ICE && hh(x, yy) < 0.85) Br[i] = -82; } }
      else { const cx = (xa + xb) / 2, r = 3 + rnd(55, y) * 2; for (let yy = Math.floor(y - r); yy <= y + r; yy++) for (let x = Math.floor(cx - r); x <= cx + r; x++) { const i = idx(x, yy); if (inB(x, yy) && Kr[i] === K.ICE && Math.hypot(x + 0.5 - cx, yy + 0.5 - y) < r) Br[i] = -83; } } }
    plan.tunnels.push({ x: 96, y: yP, dir: -1 }, { x: 122, y: yP, dir: -1 }); }
  // the finale 'depot' (a Daily Sortie's sea ending: the winter's line ends at a freight harbour instead of the gorge). The two lines come out of the portals (x 96 and 122), a loading siding (x 148) leaves the second on a long point;
  // the yard has a platform with a goods office, freight sheds and warehouses, flak lots and container stacks, and the lines run on over the quay's apron onto a rail pier (buffer stops, two ships alongside). The quay is a concrete apron with
  // cranes along its edge, two finger piers with pier sheds, cranes and a ship each, a breakwater of rubble across the south with a gap for the fairway and a lighthouse at each end of it. P.harbourIce freezes the basin (fast ice along the
  // quay and piers, pack and floes in the middle, a lead of open water to the gap, the ships frozen in); without it the water is open and calm. The last rows are open sea, where the legacy sea follows.
  else if (th && P.finale === 'depot') { const Lh = L - (P.depotRows | 0), yP = yM - 2, RM = plan.RM = new Uint8Array(N), rank = [0, 3, 5, 4, 1, 2, 3], T = [96, 122, 148], yQ = Lh - 170, yS = yQ - 210, yShed = yS + 130, yE = yQ + 46, yWat = yQ + 14, yMole = Lh - 34, gap = [92, 132], TR = plan.throat = { y0: yP, tracks: [] }; /* (Lh: where the harbour ends; P.depotRows more rows after it are the frozen sea of the boss's arena) */
    const fillK = (x0, y0, x1, y1, k, b) => { for (let y = Math.max(0, y0); y <= Math.min(L - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) { const i = idx(x, y); Kr[i] = k; Br[i] = b; reserved[i] = 1; Hg[i] = 0; } };
    const iceOn = !!P.harbourIce, pierLen = 80 + Math.round(rnd(80) * 28), pxs = [30 + Math.round(rnd(81) * 6), W - 32 - Math.round(rnd(82) * 6)];
    fillK(0, yWat, W - 1, Lh - 1, K.SEA, -10); for (let y = yMole + 8; y < Lh; y++) for (let x = 0; x < W; x++) Br[idx(x, y)] = -1; // (the open sea beyond the breakwater)
    fillK(0, yQ, W - 1, yWat - 1, K.QUAY, -16); /* the apron (B -16: dark harbour concrete with its edge line and bollards) */ fillK(82, yWat, 162, yWat + 34, K.QUAY, -16); /* the rail pier */ for (const px of pxs) fillK(px - 7, yWat, px + 6, yWat + pierLen, K.QUAY, -14); /* (the finger piers: planks across, a rail along each side) */
    for (const sx of [5]) { fillK(sx, yWat - 12, sx + 9, yWat + 30, K.QUAY, -12); plan.ships.push({ kind: 'hull', ori: 'v', bow: 1, x0: sx, y0: yWat - 6, w: 9, h: 36, dmg: false }); } /* (a slipway with a hull on it, running down into the basin) */
    for (const [a, b] of [[0, gap[0] - 1], [gap[1] + 1, W - 1]]) fillK(a, yMole, b, yMole + 6, K.QUAY, -11); /* the breakwater (dressed stone, rubble where the sea breaks on it) */
    for (let k = 0; k < 3; k++) { const x0 = [44, 70, 122][k], x1 = T[k], ya = k === 2 ? yP + 120 : yP + 14, len = k === 2 ? 57 : 106, /* (the siding leaves the second line on the very row where that line has finished its bend and runs straight at x 122: the two are the same rails there) */ xs = y => y < ya ? x0 : y > ya + len ? x1 : x0 + (x1 - x0) * smooth(ya, ya + len, y), yEk = k === 2 ? yShed : yE; /* (the two lines come out of tunnels in the mountain's west side and bend in to the yard; the siding leaves the second once it is there and ends at the engine shed) */
      TR.tracks.push({ x0, x1, ya, yb: Math.round(ya + len) });
      for (let y = k === 2 ? ya : yP; y < yEk; y++) { const xc = xs(y), xp = xs(y - 1), d = xc - xp, sf = Math.sqrt(1 + d * d), rc = Math.round(xc), rp = Math.round(xp), rails = [[Math.min(rc, rp) - 3, Math.max(rc, rp) - 3], [Math.min(rc, rp) + 3, Math.max(rc, rp) + 3]];
        for (let x = Math.floor(xc - 8.6 * sf); x <= Math.ceil(xc + 8.6 * sf); x++) { if (!inB(x, y)) continue; const i = idx(x, y), dx = Math.abs(x + 0.5 - (xc + 0.5)) / sf; if (dx > 8.2) continue; const m = rails.some(r => x >= r[0] && x <= r[1]) ? 2 : dx <= 4 ? (y % 5 < 2 ? 3 : 1) : 4;
          if (rank[m] > rank[RM[i]]) RM[i] = m; Kr[i] = K.RAIL; Br[i] = -1; reserved[i] = 1; Hg[i] = 0; } }
      for (let q = -3; q <= 3; q += 6) for (let y = yEk; y < yEk + 3; y++) { const x = x1 + q; if (inB(x, y)) { Kr[idx(x, y)] = K.BLDG; Br[idx(x, y)] = -1; reserved[idx(x, y)] = 1; } } /* (the buffer stop) */
      if (k < 2 && yE - (ya + len) > 20) plan.trainRuns.push({ x: x1, y0: Math.ceil(ya + len), y1: yQ - 1, line: 'throat' }); } /* (the siding carries parked wagons, no trains) */
    { /* the glacier's meltwater runs on as a river: out of the stream's end (x 112 at the mountain's foot) it bends east across the plain and runs down the east side, in a bed of gravel and snow, to the quay's wall */
      const ph = rnd(87) * 6.283, rvx = y => 140 + 68 * smooth(yM, yM + 150, y) + 5 * Math.sin((y - yM) * 0.04 + ph) * smooth(yM, yM + 60, y) * (1 - smooth(yM + 150, yM + 190, y));
      for (let y = yM - 2; y < yQ; y++) { const cx = rvx(y), hw = 3.6 + 1.2 * vn(y * 0.05, 9.1), bw = 9.5 + 2 * vn(y * 0.04, 4.4);
        for (let x = Math.floor(cx - bw - 3); x <= cx + bw + 3; x++) { if (!inB(x, y)) continue; const i = idx(x, y); if (Kr[i] === K.RAIL || Kr[i] === K.BLDG) continue; const d = Math.abs(x + 0.5 - cx) + (vn(x * 0.12, y * 0.1) - 0.5) * 2.4; if (d < hw) { Kr[i] = K.ICE; Br[i] = -88; } else if (d < bw) { if (Kr[i] === K.ICE && Br[i] === -88) continue; Kr[i] = K.ICE; Br[i] = -90; } else continue; reserved[i] = 1; Hg[i] = 0; } } plan.rivercourse = { x: 208, y0: yM - 2, y1: yQ - 1 }; fillK(204, yQ, 212, yWat - 1, K.SEA, -10); /* the outlet: the river runs on through the apron in a stone-walled channel and empties into the basin */ }
    for (const [ry, m] of [[yQ + 9, 2], [yQ + 10, 3], [yQ + 11, 1], [yQ + 12, 2]]) for (let x = 2; x < W - 2; x++) { const i = idx(x, ry); if (Kr[i] === K.RAIL || Kr[i] === K.BLDG || (x >= 3 && x <= 16) || (x >= 200 && x <= 216)) continue; Kr[i] = K.RAIL; Br[i] = -1; RM[i] = m; reserved[i] = 1; } /* (the cranes' own track along the edge of the apron) */
    plan.heaps.push({ x: 74, y: yQ - 52, r: 5, coal: true }, { x: 172, y: yQ - 58, r: 4.5, coal: true }, { x: 186, y: yQ - 46, r: 3.5, coal: true });
    const shed = (label, x0, y0, w, h, st, part) => { if (!free(x0, y0, w, h, 2)) return null; const it = addItem(Object.assign({ t: 'works', label, x0, y0, w, h, ori: 'h', style: st || 'flat', roof: 2 }, part ? { part } : null)); rect(x0, y0, w, h, K.BLDG, it.id, 0); return it; };
    const roundB = (cx, cy, r, o) => { if (!free(Math.floor(cx - r - 1), Math.floor(cy - r - 1), 2 * r + 3, 2 * r + 3, 0)) return null; const it = addItem(Object.assign({ t: 'works', round: true, x0: Math.floor(cx - r), y0: Math.floor(cy - r), w: 2 * r + 2, h: 2 * r + 2, acx: cx, acy: cy, r, dmg: 0 }, o)); for (let y = it.y0; y < it.y0 + it.h; y++) for (let x = it.x0; x < it.x0 + it.w; x++) if (inB(x, y) && Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < r) { Kr[idx(x, y)] = K.BLDG; Br[idx(x, y)] = it.id; reserved[idx(x, y)] = 1; } return it; };
    /* the station (the generator's own station parts, as the city's and the desert's: hall with a clock tower, platform with a canopy, goods shed, water tower, engine shed, signal box, wagons) */
    rect(104, yS + 6, 10, yQ - yS - 70, K.PLAZA, -5, 0); /* (the platform between the first two lines) */ plan.canopies = plan.canopies || []; plan.canopies.push({ x0: 104, x1: 113, y0: yS + 18, y1: yS + 128 });
    rect(40, yS + 4, 24, 52, K.PLAZA, -5, 0); /* (the forecourt: the platform's paving, not the checkered square) */
    { const g = 9700, hall = addItem({ t: 'civic', label: 'Station', part: 'hall', x0: 70, y0: yS + 8, w: 13, h: 44, ori: 'v', front: 'W', style: 'hip', roof: 3, seed: h32(seed, 54001), dmg: 0, group: g }); rect(70, yS + 8, 13, 44, K.BLDG, hall.id, 0);
      const tw = addItem({ t: 'civic', label: 'Station', part: 'tower', x0: 64, y0: yS + 27, w: 6, h: 6, ori: 'v', style: 'hip', roof: 5, seed: h32(seed, 54002), dmg: 0, group: g }); rect(64, yS + 27, 6, 6, K.BLDG, tw.id, 0); plan.civic.push({ label: 'Station', x0: 64, y0: yS + 8, w: 19, h: 44, group: g }); }
    roundB(56, yS + 66, 4.5, { label: 'Water tower', part: 'watertower' }); shed('Signal box', 76, yS + 58, 9, 7, 'flat'); shed('Goods shed', 158, yS + 14, 34, 18, 'gable'); shed('Coaling stage', 160, yS + 60, 12, 20, 'flat');
    shed('Freight shed', 34, yS + 76, 40, 15); shed('Freight shed', 34, yS + 106, 40, 15); const es = shed('Engine shed', 141, yShed + 4, 15, 44, 'flat', 'eshed'); if (es) plan.stacks.push({ x: 148, y: yShed + 34 });
    plan.wagons = plan.wagons || []; for (let k = 0; k < 2; k++) plan.wagons.push({ x: 148, y: yShed - 22 - k * 26, kind: k ? 'box' : 'flat', burn: false }); /* (parked on the siding) */
    plan.signs = plan.signs || []; plan.signs.push({ x: 90, y: yS + 22 }, { x: 118, y: yS + 22 });
    plan.gantries.push({ h: true, y: yS + 150, x0: 90, x1: 156 }); /* (a portal crane across the lines where the freight is handled) */ plan.cranes.push({ x: 157, y: yS + 112, dx: -1, dy: 0.3 }, { x: 157, y: yS + 138, dx: -1, dy: 0.3 });
    shed('Goods office', 105, yQ - 100, 8, 14, 'gable'); shed("Harbour master", 130, yQ - 40, 14, 12, 'gable');
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) shed('Container stack', 160 + c * 12, yS + 120 + r * 11, 10, 7); /* (a block of containers) */
    for (const [x0, w] of [[6, 46], [56, 28]]) shed('Quay warehouse', x0, yQ - 38, w, 24, 'gable'); for (const [x0, w] of [[160, 34]]) shed('Quay warehouse', x0, yQ - 34, w, 20, 'gable');
    for (const [lx, ly] of [[84, yS + 130], [186, yS + 8], [62, yS - 18], [20, yQ - 70], [196, yQ - 72]]) if (free(lx - 5, ly - 5, 11, 11)) { rect(lx - 5, ly - 5, 11, 11, K.LOT, -1); slot('flak', 'lot', lx, ly, 5); }
    for (let x = 24; x < W - 12; x += 34) if (Math.abs(x - 122) > 40) plan.cranes.push({ x, y: yQ + 4, dx: 0.3, dy: 1 }); /* (cranes along the quay's edge, jibs over the basin) */
    pxs.forEach((px, k) => { const it = shed('Pier shed', px - 3, yWat + 8, 7, pierLen - 22); if (it) { for (const q of [6, 30, 54]) { if (q > pierLen - 16) break; plan.cranes.push({ x: px - 6, y: yWat + q + 8, dx: -1, dy: 0.3 }); plan.cranes.push({ x: px + 5, y: yWat + q + 14, dx: 1, dy: 0.3 }); } }
      const sd = k ? 1 : -1, kinds = ['freighter', 'tanker', 'coaster']; plan.ships.push({ kind: kinds[(rnd(83, k) * 3) | 0], ori: 'v', bow: 1, x0: sd < 0 ? px - 19 : px + 9, y0: yWat + 6, w: 10, h: Math.min(pierLen - 14, 34 + Math.round(rnd(84, k) * 12)), dmg: false }); });
    plan.ships.push({ kind: 'freighter', ori: 'v', bow: 1, x0: 70, y0: yWat + 4, w: 10, h: 36, dmg: false }, { kind: 'hull', ori: 'v', bow: 1, x0: 164, y0: yWat + 4, w: 9, h: 32, dmg: false }); /* (a ship each side of the rail pier) */
    plan.gantries.push({ x: 90, y0: yWat + 4, y1: yWat + 30 }, { x: 154, y0: yWat + 4, y1: yWat + 30 });
    plan.boats.push({ x0: 100, y0: yWat + 50, w: 8, h: 4, cargo: 1, dmg: false }, { x0: 134, y0: yWat + 62, w: 8, h: 4, cargo: 0, dmg: false });
    for (const [lx, up] of [[gap[0] - 5, 1], [gap[1] + 4, 0]]) { const it = addItem({ t: 'works', label: 'Lighthouse', part: 'lighthouse', red: !!up, x0: lx - 3, y0: yMole - 3, w: 7, h: 7, ori: 'h', style: 'flat', roof: 1 }); fillK(lx - 3, yMole - 3, lx + 3, yMole + 3, K.BLDG, it.id); }
    if (iceOn) { /* the frozen basin: fast ice along the land, pack and floes inside, a lead to the gap, the open sea beyond the breakwater */
      const land = (x, y) => !inB(x, y) || Kr[idx(x, y)] !== K.SEA, nearLand = (x, y, r) => { for (let yy = y - r; yy <= y + r; yy++) for (let xx = x - r; xx <= x + r; xx++) if (land(xx, yy)) return true; return false; };
      const leadX = y => 112 + 22 * Math.sin((y - yWat) * 0.035 + rnd(85) * 6.283) * smooth(yWat + 60, yMole - 10, y), phase = rnd(86) * 6.283;
      for (let y = yWat; y < yMole; y++) for (let x = 0; x < W; x++) { const i = idx(x, y); if (Kr[i] !== K.SEA) continue;
        const lead = Math.abs(x - leadX(y)) < 9 + 4 * Math.sin(y * 0.05 + phase); if (lead && y > yWat + 50) continue;
        const n = vn(x * 0.06 + 11, y * 0.05), seam = Math.abs(vn(x * 0.11, y * 0.09 + 4) - 0.5) < 0.018, deep = smooth(yMole - 60, yMole - 6, y); /* (the ice thins out towards the breakwater) */
        if (nearLand(x, y, 6)) { Kr[i] = K.ICE; Br[i] = -85; continue; }
        if (n > 0.3 + 0.5 * deep) { Kr[i] = K.ICE; Br[i] = seam ? -83 : n > 0.62 ? -81 : -80; } } }
    if (P.depotRows > 0) { /* the wolfpack's arena: past the breakwater the sea is one sheet of pack ice, plates with refrozen seams and a few pressure ridges (the boats break up through it) */
      for (let y = yMole + 8; y < L; y++) for (let x = 0; x < W; x++) { const i = idx(x, y), n = vn(x * 0.05 + 7, y * 0.045), seam = Math.abs(vn(x * 0.1, y * 0.08 + 4) - 0.5) < 0.016; Kr[i] = K.ICE; Br[i] = seam ? -83 : n > 0.82 && y < Lh + 40 ? -82 : -81; reserved[i] = 1; } plan.iceArena = { y0: yMole + 8, y1: L - 1 }; }
    plan.tunnels.push({ x: 44, y: yP, dir: -1 }, { x: 70, y: yP, dir: -1 }); plan.harbour = { yQ, yWat, yMole, ice: iceOn, piers: pxs, arena: (P.depotRows | 0) > 0 }; }
  // the finale 'railgorge' (a Daily Sortie's winter supergun, plan 12.18; owner: the Night Hammer needs a gorge with two tracks in the middle, as its level 3 stage, in an icy environment): the two lines come out of tunnel portals at x 93 and 131, the supergun's own
  // rails, and run straight on through the arena, a narrow gorge: a snow floor about 100 px across between rock walls that rise from the mountain's face and tower over both sides.
  else if (th && P.finale === 'railgorge') { const yP = yM - 2, RM = plan.RM = new Uint8Array(N), rank = [0, 3, 5, 4, 1, 2, 3], T = [93, 131], Lh = L - (P.depotRows | 0), TR = plan.throat = { y0: yP, tracks: [] };
    for (let k = 0; k < 2; k++) { const xc = T[k]; TR.tracks.push({ x0: xc, x1: xc, ya: yP, yb: yP });
      for (let y = yP; y < L; y++) for (let x = xc - 9; x <= xc + 9; x++) { if (!inB(x, y)) continue; const i = idx(x, y), dx = Math.abs(x + 0.5 - (xc + 0.5)); if (dx > 8.2) continue; const m = dx >= 2.5 && dx <= 3.5 ? 2 : dx <= 4 ? (y % 5 < 2 ? 3 : 1) : 4; if (rank[m] > rank[RM[i]]) RM[i] = m; Kr[i] = K.RAIL; Br[i] = -1; reserved[i] = 1; Hg[i] = 0; }
      plan.trainRuns.push({ x: xc, y0: yP + 80, y1: Lh - 1, line: 'throat' }); }
    for (let y = yM; y < L; y++) { const ent = smooth(yM, yM + 80, y); for (let x = 0; x < W; x++) { const i = idx(x, y); if (reserved[i]) continue; const d = Math.abs(x + 0.5 - 112) + (vn(x * 0.07 + 3, y * 0.035) - 0.5) * 16, wall = 78 * smooth(54, 94, d) * ent + 6 * vn(x * 0.1, y * 0.1) * smooth(40, 60, d); if (wall > Hg[i]) Hg[i] = wall; } } /* (the walls: the heights the generator turns into snow slopes and bare rock) */
    plan.tunnels.push({ x: 93, y: yP, dir: -1 }, { x: 131, y: yP, dir: -1 }); plan.railArena = { y0: Lh, y1: L - 1 }; }
  // the finale 'airhead' (a Daily Sortie's winter airfield ending, owner: the city's final airfield as one option, with hangars that can be destroyed): the two lines come out of the portals (x 96 and 122) and end at the
  // airfield's railhead: a platform with a canopy between them and buffer stops, a siding (x 148) with wagons, a fuel depot of round tanks in a bund on the west, freight sheds, a goods office, flak on gravel lots, a few trucks;
  // then the snow is cleared to the airfield's concrete: a band of apron with a wire fence and a guard house each side of the gate, where the airfield (CityGen addAirfield, its own small plan) begins at the plan's end.
  else if (th && (P.finale === 'airhead' || P.finale === 'railend')) { const AF = P.finale === 'airhead'; /* (railend: a winter land ending's railhead, the same without the airfield's edge: the valley floor runs on into the snowfield) */ const yP = yM - 2, RM = plan.RM = new Uint8Array(N), rank = [0, 3, 5, 4, 1, 2, 3], T = [96, 122, 148], yA = L - 34, yF = yA - 10, yE = yF - 44, yS = yE - 190, yShed = yS + 40, TR = plan.throat = { y0: yP, tracks: [] };
    const fillK = (x0, y0, x1, y1, k, b) => { for (let y = Math.max(0, y0); y <= Math.min(L - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) { const i = idx(x, y); Kr[i] = k; Br[i] = b; reserved[i] = 1; Hg[i] = 0; } };
    for (let y = yM + 20; y < L; y++) { const f = smooth(yM + 20, yM + 120, y); for (let x = 0; x < W; x++) { const i = idx(x, y); if (reserved[i]) continue; const e = Math.min(x, W - 1 - x), wall = 9 * (1 - smooth(0, 22 + 8 * vn(x * 0.05, y * 0.03), e)); Hg[i] = lerp(Hg[i], wall, f); } } /* (the floor opens out flat below the massif: gentle snow banks at the edges only, no rock) */
    for (let k = 0; k < 3; k++) { const x0 = k === 2 ? 122 : T[k], x1 = T[k], ya = k === 2 ? yP + 90 : yP, len = k === 2 ? 57 : 0, xs = y => y < ya ? x0 : y > ya + len ? x1 : x0 + (x1 - x0) * smooth(ya, ya + len, y), yEk = k === 2 ? yShed : yE;
      TR.tracks.push({ x0, x1, ya, yb: Math.round(ya + len) });
      for (let y = ya; y < yEk; y++) { const xc = xs(y), xp = xs(y - 1), d = xc - xp, sf = Math.sqrt(1 + d * d), rc = Math.round(xc), rp = Math.round(xp), rails = [[Math.min(rc, rp) - 3, Math.max(rc, rp) - 3], [Math.min(rc, rp) + 3, Math.max(rc, rp) + 3]];
        for (let x = Math.floor(xc - 8.6 * sf); x <= Math.ceil(xc + 8.6 * sf); x++) { if (!inB(x, y)) continue; const i = idx(x, y), dx = Math.abs(x + 0.5 - (xc + 0.5)) / sf; if (dx > 8.2) continue; const m = rails.some(r => x >= r[0] && x <= r[1]) ? 2 : dx <= 4 ? (y % 5 < 2 ? 3 : 1) : 4;
          if (rank[m] > rank[RM[i]]) RM[i] = m; Kr[i] = K.RAIL; Br[i] = -1; reserved[i] = 1; Hg[i] = 0; } }
      for (let q = -3; q <= 3; q += 6) for (let y = yEk; y < yEk + 3; y++) { const x = x1 + q; if (inB(x, y)) { Kr[idx(x, y)] = K.BLDG; Br[idx(x, y)] = -1; reserved[idx(x, y)] = 1; } } /* (the buffer stop) */
      if (k < 2) plan.trainRuns.push({ x: x1, y0: yP + 60, y1: yE - 1, line: 'throat' }); }
    const shed = (label, x0, y0, w, h, st, part) => { if (!free(x0, y0, w, h, 2)) return null; const it = addItem(Object.assign({ t: 'works', label, x0, y0, w, h, ori: w >= h ? 'h' : 'v', style: st || 'flat', roof: 2 }, part ? { part } : null)); rect(x0, y0, w, h, K.BLDG, it.id, 0); return it; };
    const roundB = (cx, cy, r, o) => { if (!free(Math.floor(cx - r - 1), Math.floor(cy - r - 1), 2 * r + 3, 2 * r + 3, 0)) return null; const it = addItem(Object.assign({ t: 'works', round: true, x0: Math.floor(cx - r), y0: Math.floor(cy - r), w: 2 * r + 2, h: 2 * r + 2, acx: cx, acy: cy, r, dmg: 0 }, o)); for (let y = it.y0; y < it.y0 + it.h; y++) for (let x = it.x0; x < it.x0 + it.w; x++) if (inB(x, y) && Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < r) { Kr[idx(x, y)] = K.BLDG; Br[idx(x, y)] = it.id; reserved[idx(x, y)] = 1; } return it; };
    rect(104, yS + 20, 10, yE - yS - 32, K.PLAZA, -5, 0); plan.canopies = plan.canopies || []; plan.canopies.push({ x0: 104, x1: 113, y0: yS + 60, y1: yS + 150 }); /* (the platform between the two lines, a canopy over its middle) */
    plan.wagons = plan.wagons || []; for (let k = 0; k < 3; k++) plan.wagons.push({ x: 148, y: yShed - 24 - k * 27, kind: k === 1 ? 'box' : 'flat', burn: false }); /* (parked on the siding) */
    shed('Goods shed', 162, yS + 10, 30, 18, 'gable'); shed('Freight shed', 162, yS + 96, 34, 16, 'gable'); shed('Goods office', 70, yE - 40, 12, 10, 'gable'); shed('Signal box', 72, yS + 40, 9, 7, 'flat');
    /* the fuel depot on the west: round tanks in a gravel bund, a pump house */
    { const bx0 = 14, bx1 = 74, by0 = yS + 70, by1 = yS + 150; for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) if (free(x, y, 1, 1)) { const i = idx(x, y); Kr[i] = K.LOT; Br[i] = -1; Hg[i] = 0; }
      for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) roundB(24 + c * 20, by0 + 18 + r * 26 + (c % 2) * 6, 7, { label: 'Fuel tank', part: 'tank', seed: h32(seed, 46100 + r * 3 + c) });
      shed('Pump house', 30, by1 - 14, 12, 8, 'flat'); }
    for (const [lx, ly] of [[40, yS + 20], [186, yS + 60], [40, yE - 20], [188, yE - 14], [60, yS - 40]]) if (free(lx - 5, ly - 5, 11, 11)) { rect(lx - 5, ly - 5, 11, 11, K.LOT, -1, 0); slot('flak', 'lot', lx, ly, 5); }
    for (const [px, py] of [[176, yS + 130], [62, yE - 6]]) if (free(px - 4, py - 6, 9, 13)) slot('parked', 'pad', px, py, 5); /* (trucks by the sheds) */
    /* the airfield's edge: the snow cleared to a band of concrete, a wire fence across it with a gate in the middle and a guard house each side */
    if (AF) { fillK(0, yA, W - 1, L - 1, K.APRON, -1); for (let y = yF - 6; y < yA; y++) for (let x = 0; x < W; x++) { const i = idx(x, y); if (reserved[i]) continue; Hg[i] = 0; }
    { const wr = [], wr2 = []; for (let x = 0; x < W; x += 2) { if (Math.abs(x - 112) < 18) { if (wr.length) plan.wires.push(wr.splice(0)); if (wr2.length) plan.wires.push(wr2.splice(0)); continue; } wr.push([x, yF]); wr2.push([x, yF + 2]); } if (wr.length) plan.wires.push(wr); if (wr2.length) plan.wires.push(wr2); }
    for (let x = 4; x < W; x += 10) if (Math.abs(x - 112) >= 18) plan.obstacles.push({ kind: 'stake', x, y: yF + 1 });
    for (const x0 of [86, 131]) shed('Guard house', x0, yF - 3, 7, 6, 'flat'); }
    plan.tunnels.push({ x: 96, y: yP, dir: -1 }, { x: 122, y: yP, dir: -1 }); if (AF) plan.airhead = { yS, yE, yF, yA }; else plan.railend = { yS, yE }; }
  else if (th) { const yP = yM - 2, RM = plan.RM = new Uint8Array(N), rank = [0, 3, 5, 4, 1, 2, 3], T = [18, 44, 70, 96, 122, 148, 174, 200], TR = plan.throat = { y0: yP, tracks: [] };
    for (let k = 0; k < 8; k++) { const x1 = T[k], x0 = x1 <= 96 ? 96 : 122, n = Math.abs(x1 - x0) / 26, ya = yP + 12 + (3 - n) * 48, len = Math.abs(x1 - x0) * 3.3, xs = y => y < ya ? x0 : y > ya + len ? x1 : x0 + (x1 - x0) * smooth(ya, ya + len, y);
      TR.tracks.push({ x0, x1, ya, yb: Math.round(ya + len) });
      for (let y = yP; y < L; y++) { const xc = xs(y), xp = xs(y - 1), d = xc - xp, sf = Math.sqrt(1 + d * d), rc = Math.round(xc), rp = Math.round(xp), rails = [[Math.min(rc, rp) - 3, Math.max(rc, rp) - 3], [Math.min(rc, rp) + 3, Math.max(rc, rp) + 3]];
        for (let x = Math.floor(xc - 8.6 * sf); x <= Math.ceil(xc + 8.6 * sf); x++) { if (!inB(x, y)) continue; const i = idx(x, y), dx = Math.abs(x + 0.5 - (xc + 0.5)) / sf; if (dx > 8.2) continue; const m = rails.some(r => x >= r[0] && x <= r[1]) ? 2 : dx <= 4 ? (y % 5 < 2 ? 3 : 1) : 4;
          if (rank[m] > rank[RM[i]]) RM[i] = m; Kr[i] = K.RAIL; Br[i] = -1; reserved[i] = 1; Hg[i] = 0; } }
      if (L - 1 - (ya + len) > 20) plan.trainRuns.push({ x: x1, y0: Math.ceil(ya + len), y1: L - 1, line: 'throat' }); }
    for (let y = L - 72; y < L; y++) for (let x = 0; x < W; x++) { const i = idx(x, y), f = (y - (L - 72)) / 60; if (RM[i] === 2 || RM[i] === 3) continue; if ((!reserved[i] || Kr[i] === K.RAIL) && hh(x, y) < f) { Kr[i] = K.RAIL; Br[i] = -98; RM[i] = 1; reserved[i] = 1; Hg[i] = 0; } } // the yard's ballast spreading between the tracks (B -98: a host paints it in its yard's own colours, opts.yardPix)
    plan.tunnels.push({ x: 96, y: yP, dir: -1 }, { x: 122, y: yP, dir: -1 }); }
  lap('places');
  // 4. kinds: the floor stays snow; slopes become K.SLOPE, steep ones bare rock
  for (let y = 0; y < L; y++) for (let x = 0; x < W; x++) { const i = idx(x, y); if (reserved[i] || Kr[i] !== K.MEADOW || Br[i] !== -1) continue; const h = Hg[i]; if (h < 3) continue;
    const gx = (H(x + 1, y) - H(x - 1, y)) / 2, gy = (H(x, y + 1) - H(x, y - 1)) / 2, s = Math.hypot(gx, gy); if (s > 2.1 + (vn(x * 0.2, y * 0.2) - 0.5) * 0.9) { Kr[i] = K.CRAG; Br[i] = -70; } else Kr[i] = K.SLOPE; }
  lap('kinds');
  // cast shadows: the light comes from the upper left, fairly high (rising 1.05 px per px); a pixel is in shadow when the ground along the ray towards
  // the light rises above it (the horizon height carried diagonally from the upper left) (plan.shadeM, painted darker and bluer)
  { const M = plan.shadeM = new Uint8Array(N), hz = new Float32Array(N), drop = 1.05 * Math.SQRT2; // the horizon along the light's diagonal, carried from the upper left in one pass
    for (let y = L - 1; y >= 0; y--) for (let x = 0; x < W; x++) { const i = idx(x, y); if (x === 0 || y === L - 1) { hz[i] = -1e9; continue; } const j = i + W - 1, v = Math.max(Hg[j], hz[j]) - drop; hz[i] = v; if (v > Hg[i]) M[i] = 1; } }
  lap('shadows');
  // avalanche fences on the steeper snow slopes above the village, along the contour
  for (const vs of fs('village')) for (let y = vs[0] - 20; y < vs[1] + 20; y += 9) for (let x = 4; x < W - 4; x += 11) { const xx = x + Math.round(rnd(30, x, y) * 6), yy = y + Math.round(rnd(31, x, y) * 5); if (!inB(xx, yy) || Kr[idx(xx, yy)] !== K.SLOPE || rnd(32, x, y) > 0.45) continue;
    const h = H(xx, yy), gx = (H(xx + 1, yy) - H(xx - 1, yy)) / 2, gy = (H(xx, yy + 1) - H(xx, yy - 1)) / 2, s = Math.hypot(gx, gy); if (h < 26 || h > 80 || s < 0.45) continue; const tx = -gy / s, ty = gx / s, n = 4 + ((rnd(33, x, y) * 3) | 0), seg = [];
    for (let k = -n; k <= n; k++) { const px = Math.round(xx + tx * k), py = Math.round(yy + ty * k); if (!inB(px, py) || Kr[idx(px, py)] !== K.SLOPE) break; seg.push([px, py]); } if (seg.length >= 6) plan.avalanche.push(seg); }
  // 5. snowy conifers up to the tree line, in stands; clear of buildings, lanes, the jump and the cable car's line
  { const nearCable = (x, y) => plan.cables.some(c => { const dx = c.x1 - c.x0, dy = c.y1 - c.y0, t = clamp(((x - c.x0) * dx + (y - c.y0) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(x - c.x0 - dx * t, y - c.y0 - dy * t) < 9; }), all = [], grid = new Map();
    const tk = y => { for (const F of feats) if (F.treeK !== undefined && F.at0 !== undefined && y >= span(F)[0] && y < span(F)[1]) return F.treeK; return 1; }; /* (a segment's tree density factor; 1 where it has none) */
    const near = (x, y, r) => { for (let gy = (y >> 4) - 1; gy <= (y >> 4) + 1; gy++) for (let gx = (x >> 4) - 1; gx <= (x >> 4) + 1; gx++) { const g = grid.get(gy * 16 + gx); if (g) for (const t of g) if (Math.abs(t.x - x) < t.r + r && Math.abs(t.y - y) < t.r + r) return true; } return false; };
    for (let gy = 0; gy < L; gy += 5) for (let gx = 0; gx < W; gx += 5) { const x = gx + Math.floor(hh(gx + 7, gy) * 5), y = gy + Math.floor(hh(gy, gx * 3 + 1) * 5); if (!inB(x, y)) continue; const i = idx(x, y), k = Kr[i], h = Hg[i];
      const stand = vn(x * 0.03 + 3, y * 0.03), fo = inF('forest', y, 60), p = k === K.SLOPE ? (h < 54 + fo * 20 ? 0.15 + stand * 0.7 - h * 0.006 + fo * 0.4 : 0) : k === K.MEADOW && Br[i] === -1 && (h >= 1.2 || fo > 0.3) ? 0.25 + fo * 0.45 : 0; /* (the forest: dense on the floor and higher up the slopes) */ if (hh(x * 3, y * 5) > p * tk(y)) continue;
      const r = h > 40 ? 2 : 2 + ((hh(x * 7, y) * 3) | 0); let ok = !nearCable(x, y); for (let yy = y - r - 1; ok && yy <= y + r + 1; yy++) for (let xx = x - r - 1; xx <= x + r + 1; xx++) if (!inB(xx, yy) || reserved[idx(xx, yy)] || Kr[idx(xx, yy)] === K.CRAG) { ok = false; break; }
      if (ok && !near(x, y, r)) { const t = { x, y, r, sp: hh(x, y * 7) < 0.2 ? 1 : 0, lean: 0, rot: hh(x, y * 3) * 6.283, n: r >= 4 ? 8 : 6 }; all.push(t); const key = (y >> 4) * 16 + (x >> 4); let g = grid.get(key); if (!g) grid.set(key, g = []); g.push(t); } }
    for (const t of all) plan.conifers[t.r <= 2 ? 0 : t.r <= 4 ? 1 : 2].push(t); for (const cls of plan.conifers) cls.sort((p, q) => p.y - q.y || p.x - q.x); }
  lap('trees'); plan.stage.total = +(now() - t0).toFixed(2);
  return plan;
}
// Two plans one above the other (rasters row on row; B's positions moved up by A's length and its ids renumbered): A is the complex plan at the
// bottom (left as it is), B a land builder's plan on top. (As sandSea joins its port and desert land.)
const ISLE_OPEN = new Set(['open_sea', 'island_chain', 'island_fortress', 'island_archipelago', 'island_lagoon']);
// An island opener's islets laid into the port plan's first rows (both start at row 0, nothing moves): where the islands plan has land, its raster, items,
// slots, trees, lots, parcels and streets are copied in (ids renumbered); plan.shore holds the surf's distance there, 255 (far) elsewhere
function overlayIsles(A, I, Li) {
  const W = A.W, nI = A.items.length, nS = A.streets.length, nP = A.parcels.length, nL = A.slots.length;
  A.F = A.F || new Int32Array(W * A.L).fill(-1); A.shore = new Uint8Array(W * A.L).fill(255);
  for (let y = 0; y < Li; y++) for (let x = 0; x < W; x++) { const i = y * W + x; A.shore[i] = I.shore[i]; if (I.K[i] === K.SEA) continue;
    let b = I.B[i]; if (b >= 0) b += nI; else if (b <= -2 && (I.K[i] === K.ROAD || I.K[i] === K.BRIDGE || I.K[i] === K.STREET)) b = -2 - (-2 - b + nS);
    A.K[i] = I.K[i]; A.B[i] = b; A.F[i] = I.F[i] >= 0 ? I.F[i] + nP : -1; }
  const up = q => q; /* (no shift) */
  A.items = A.items.concat(I.items.map(it => { const r = Object.assign({}, it); r.id = it.id + nI; if (typeof r.run === 'number' && r.run < 0) r.run -= 1e6; return r; }));
  A.streets = A.streets.concat(I.streets.map(st => Object.assign({}, st, { id: st.id + nS })));
  A.parcels = A.parcels.concat(I.parcels); A.slots = A.slots.concat(I.slots.map(sl => { const r = Object.assign({}, sl); if (r.item !== undefined) r.item += nI; return r; })); A.slots.forEach((sl, i) => { sl.id = i; });
  for (const key of ['trees', 'lots', 'farms', 'pastures', 'craters', 'fires', 'boats', 'isles']) A[key] = (A[key] || []).concat((I[key] || []).map(up));
  A.isleBand = Li; return A;
}
const JOIN_LISTS = ['trees', 'craters', 'trainRuns', 'obstacles', 'pits', 'mines', 'signs', 'nets', 'barriers', 'wells', 'caravans', 'derricks', 'pumps', 'spills', 'sangars', 'wagons', 'canopies', 'drums', 'squares', 'oasis', 'posts', 'stacks', 'boats', 'ships', 'shipLanes', 'cranes', 'gantries', 'heaps', 'steam', 'basins', 'tunnels', 'churches', 'parks', 'lots', 'quarters', 'farms', 'civic', 'works', 'stars', 'subSlots', 'beachSlots', 'jumps'];
function stackPlans(A, B, preset) {
  const W = A.W, La = A.L, L = La + B.L, nI = A.items.length, nS = A.streets.length, cat = (T2, a, b) => { const r = new T2(a.length + b.length); r.set(a); r.set(b, a.length); return r; };
  const plan = Object.assign({}, A, { preset, L, seed: A.seed });
  plan.K = cat(Uint8Array, A.K, B.K); plan.F = cat(Int32Array, A.F || new Int32Array(W * La).fill(-1), B.F || new Int32Array(W * B.L).fill(-1)); plan.RM = cat(Uint8Array, A.RM || new Uint8Array(W * La), B.RM || new Uint8Array(W * B.L));
  const Bb = Int32Array.from(B.B); for (let i = 0; i < Bb.length; i++) { const k = B.K[i], v = Bb[i]; if (v >= 0) Bb[i] = v + nI; else if (v <= -2 && (k === K.ROAD || k === K.BRIDGE || k === K.STREET)) Bb[i] = -2 - (-2 - v + nS); } plan.B = cat(Int32Array, A.B, Bb);
  for (const key of ['U', 'D', 'mx', 'aw']) plan[key] = cat(Float32Array, A[key], B[key]);
  plan.hgt = cat(Float32Array, A.hgt || new Float32Array(W * La), B.hgt || new Float32Array(W * B.L)); if (B.shadeM) plan.shadeM = cat(Uint8Array, A.shadeM || new Uint8Array(W * La), B.shadeM);
  const up = q => { const r = Object.assign({}, q); for (const k of ['y', 'y0', 'y1', 'ya', 'yb', 'yc', 'cy', 'acy', 'yFront', 'Y0', 'yMin', 'yMax']) if (typeof r[k] === 'number') r[k] += La; return r; };
  const chs = new Map(), churchOf = c => { let o = chs.get(c); if (!o) chs.set(c, o = Object.assign({}, c, c.parts ? { parts: c.parts.map(p => p + nI) } : {})); return o; }; // one church object per church, its parts renumbered
  plan.items = A.items.concat(B.items.map(it => { const r = up(it); r.id = it.id + nI; if (typeof r.run === 'number' && r.run < 0) r.run -= 1e6; if (r.church) r.church = churchOf(it.church); return r; }));
  plan.streets = A.streets.concat(B.streets.map(st => { const r = up(st); r.id = st.id + nS; r.pts = st.pts.map(p => [p[0], p[1] + La, p[2]]); return r; }));
  plan.slots = A.slots.concat(B.slots.map(sl => { const r = up(sl); if (r.item !== undefined) r.item += nI; return r; })); plan.slots.forEach((sl, i) => { sl.id = i; });
  plan.fires = A.fires.concat(B.fires.map(f => { const r = up(f); if (r.item >= 0) r.item += nI; return r; }));
  for (const key of JOIN_LISTS) plan[key] = (A[key] || []).concat((B[key] || []).map(up));
  plan.wires = (A.wires || []).concat((B.wires || []).map(w => w.map(p => [p[0], p[1] + La]))); // (lines of points, not objects)
  plan.conifers = [0, 1, 2].map(k => ((A.conifers || [])[k] || []).concat(((B.conifers || [])[k] || []).map(up)));
  plan.avalanche = (A.avalanche || []).concat((B.avalanche || []).map(s => s.map(p => [p[0], p[1] + La])));
  plan.cables = (A.cables || []).concat((B.cables || []).map(c => Object.assign(up(c), { pylons: c.pylons.map(p => [p[0], p[1] + La]) })));
  plan.alpine = B.alpine && B.alpine.y0 !== undefined ? Object.assign(up(B.alpine), B.alpine.chapel ? { chapel: up(B.alpine.chapel) } : {}) : A.alpine || null;
  plan.ravines = (A.ravines || []).concat((B.ravines || []).map(r => Object.assign(up(r), { top: x => r.top(x) + La, bot: x => r.bot(x) + La }))); plan.viaduct2 = B.viaduct2 ? up(B.viaduct2) : null;
  plan.gorge = B.gorge ? Object.assign(up(B.gorge), { cx: B.gorge.cx, gal: B.gorge.gal.map(up), spurs: B.gorge.spurs.map(up), corn: B.gorge.corn.map(up), bridges: B.gorge.bridges.map(up), refuges: B.gorge.refuges.map(up), wrecks: B.gorge.wrecks.map(up) }) : null;
  if (B.gz) plan.gz = B.gz; plan.basin = B.basin ? up(B.basin) : null; plan.airbase = B.airbase ? up(B.airbase) : A.airbase || null;
  plan.alpines = (B.alpines || []).map(q => Object.assign(up(q), q.chapel ? { chapel: up(q.chapel) } : {})); plan.iceLakes = (B.iceLakes || []).map(up); // every mountain village and frozen lake (plan.alpine and plan.lake are the first of each)
  plan.lake = B.lake ? up(B.lake) : null; plan.throat = B.throat ? Object.assign(up(B.throat), { tracks: B.throat.tracks.map(t => Object.assign({}, t, { ya: t.ya + La, yb: t.yb + La })) }) : null;
  if (B.railend) plan.railend = { yS: B.railend.yS + La, yE: B.railend.yE + La };
  if (B.airhead) plan.airhead = { yS: B.airhead.yS + La, yE: B.airhead.yE + La, yF: B.airhead.yF + La, yA: B.airhead.yA + La }; /* (the winter's airfield ending: its railhead's rows) */
  plan.parts = [{ preset: A.preset, y0: 0, y1: La - 1 }, { preset: B.preset, y0: La, y1: L - 1 }]; plan.stage = Object.assign({}, A.stage, { land: B.stage.total });
  return plan;
}
// a mountain pixel (K.SLOPE, or K.CRAG with B -70), from plan.hgt, lit from the upper left: snow on the slopes (blue in the shade, a few
// rocks showing), bare rock in strata where it is steep, snow lying on its ledges; higher is a little brighter
// The gorge finale's columns (owner: option 1): the left viaduct's retaining wall, deck, parapet and arcade face, the chasm, then the right
// viaduct's face, parapet, deck and wall; its four tracks (the boss on the inner two, the supply trains on the outer two, 32 px apart: the boss
// train is about 26 px wide); the galleries over the outer tracks
const GZ = { wl: 20, d0: 22, d1: 81, p0: 82, f0: 84, c0: 89, c1: 134, f1: 139, p1: 140, e0: 142, e1: 201, wr: 203, mid: 112, T: [36, 68, 156, 188], gal: [[12, 49], [175, 212]] };
// the supply trains' bridge: from one outer track (ya) on an S-curve across both inner tracks and the chasm to the other outer track (yb)
function gorgeBridgeX(b, y, D = GZ) { const f = clamp((y - b.ya) / (b.yb - b.ya), 0, 1), s = f * f * (3 - 2 * f), x0 = b.lr > 0 ? D.T[0] : D.T[3], x1 = b.lr > 0 ? D.T[3] : D.T[0]; return x0 + (x1 - x0) * s; }
// the gorge's columns moved sideways by o (the wide world: the whole finale stands in the middle; plan.gz)
function shiftGZ(o) { const r = {}; for (const k of Object.keys(GZ)) r[k] = Array.isArray(GZ[k]) ? GZ[k].map(v => Array.isArray(v) ? v.map(q => q + o) : v + o) : GZ[k] + o; return r; }
const shadeC = (c, f) => [c[0] * f | 0, c[1] * f | 0, c[2] * f | 0];
// a pixel of a hillside viaduct (K.RBRIDGE): -23 its deck (snow, ballast, sleepers, rails), the parapet with its refuges bulging over the chasm
// and the arcade's face below it (piers, arches; the left face in shade, the right one lit), the retaining wall against the rock; -24 an
// avalanche gallery's roof (snow on it, its pillars and openings on the track side, end walls); -25 the truss bridge (girders, cross members, rails)
function gorgeDeckPix(plan, x, y, b, m) {
  const G = plan.gorge, D = plan.gz || GZ, n = hh(x, y), rail = () => C.rail[(y & 1) ? 0 : 1];
  if (b === -24) { const s = x < D.mid ? -1 : 1, q = G.gal.find(g => g.s === s && y >= g.y0 && y <= g.y1), inner = s < 0 ? D.gal[0][1] - x : x - D.gal[1][0], end = q ? Math.min(y - q.y0, q.y1 - y) : 9;
    if (end < 2) return C.stone[1]; if (inner < 2) return ((y - (q ? q.y0 : 0)) % 9) < 4 ? C.dark : C.conc[1]; if (inner < 4) return C.conc[2];
    return C.snowRoof[pickI(5, 0.78 + (vn(x * 0.25, y * 0.25) - 0.5) * 0.4, x, y)]; }
  if (b === -25) { if (m === 2) return rail(); if (m === 3) return C.beam; const B2 = G.bridges.find(q => y >= q.ya - 3 && y <= q.yb + 3), d = B2 ? Math.abs(x - gorgeBridgeX(B2, y, D)) : 0;
    if (d > 7) return (y % 6 < 2) ? C.steel[2] : C.steel[0]; if (y % 6 === 0) return C.steel[1]; return n < 0.3 ? C.snowRoof[3] : C.steel[1]; }
  const ref = s => G.refuges.some(q => q.s === s && y >= q.y0 && y < q.y1), k = ((y % 40) + 40) % 40, pier = k < 9, arch = (k > 20 ? 40 - k : k) * 0.12;
  { const fy = G.yb + 60 + 0.5 * Math.max(0, Math.abs(x + 0.5 - G.cx[clamp(y - G.y0, 0, G.cx.length - 1)]) - 24); if (m !== 2 && m !== 3 && y < fy && hh(x, y) < Math.pow((fy - y) / 60, 1.3)) return C.grass[pickI(4, 0.5 + (vn(x * 0.07, y * 0.07) - 0.5) * 0.7 + (hh(x, y) - 0.5) * 0.15, x, y)]; } // where the deck leaves the ground its start slants away from the chasm and the valley's own snow (the meadow's colour) fades out over 60 rows: no abutment wall, no line, no change of tone
  if (x < D.d0 || x > D.e1) return (y % 3 === 0) ? C.stone[0] : C.stone[1];
  if (x <= D.mid && x >= D.p0) { if (ref(-1)) return x === D.c0 + 1 ? C.stone[0] : C.stone[3]; if (x < D.f0) return x === D.p0 + 1 ? C.stone[1] : C.stone[3]; return !pier && x - D.f0 > 1 + arch ? C.dark : n < 0.2 ? C.stone[0] : C.stone[1]; }
  if (x > D.mid && x <= D.p1 + 1) { if (ref(1)) return x === D.c1 - 1 ? C.stone[1] : C.stone[3]; if (x >= D.p1) return C.stone[3]; return !pier && D.f1 - x > 1 + arch ? C.stone[0] : n < 0.2 ? C.stone[2] : C.stone[3]; }
  if (m === 2) return rail(); if (m === 3) return C.beam;
  let c = m === 1 && hh(y, x) > 0.45 ? C.gravel[pickI(3, 0.4 + (n - 0.5) * 0.5, x, y)] : C.snowRoof[pickI(5, 0.72 + (vn(x * 0.3, y * 0.15) - 0.5) * 0.4, x, y)];
  if (x > D.gal[0][1] && x <= D.gal[0][1] + 4 && G.gal.some(q => q.s < 0 && y >= q.y0 - 3 && y <= q.y1 - 3)) c = shadeC(c, 0.72); // the left gallery's shadow on the deck
  return c;
}
// a pixel of the gorge's chasm (K.RAVINE, B -71): the frozen river far below, the west wall in shade (and in the left arcade's shadow), the east
// wall lit in strata, drifting mist; the bridge's shadow; where the valley opens into the gorge, a rock lip at the edge
function chasmPix(plan, x, y) {
  const G = plan.gorge, D = plan.gz || GZ, { W, L, K: Kr, B: Br } = plan, cx = G.cx[clamp(y - G.y0, 0, G.cx.length - 1)], d = x + 0.5 - cx, n = hh(x, y), i = y * W + x, ch = j => Kr[j] === K.RAVINE;
  if (y < G.yb) { if (x > 0 && !ch(i - 1) || x > 1 && !ch(i - 2)) return C.rock[2]; if (x < W - 1 && !ch(i + 1) || x < W - 2 && !ch(i + 2)) return C.rock[4]; }
  if (Math.abs(d) < 3) return C.ice[Math.min(3, pickI(6, 0.3 + (vn(x * 0.3, y * 0.15) - 0.5) * 0.5, x, y))];
  if (Math.abs(d) < 4.2) return n < 0.5 ? C.snowRoof[0] : C.chasm[3];
  const j = (y + 5) * W + x - 5; if (y + 5 < L && x >= 5 && Kr[j] === K.RBRIDGE && Br[j] === -25) return C.chasm[0];
  const mist = Math.sin(y * 0.043 + Math.sin(y * 0.016) * 2) > 0.93 && n < 0.45;
  if (d < 0) { if (y >= G.yb && x <= D.c0 + 4) return C.chasm[0]; return mist || n < 0.1 || (vn(x * 0.3, y * 0.3) > 0.7 && -d < 9) ? C.chasm[2] : C.chasm[1]; }
  if (mist) return C.chasm[5]; const st = Math.sin((y + x * 1.5) / 3.1 + vn(x * 0.17, y * 0.17) * 4);
  return st > 0.7 ? C.chasm[5] : d > 9 || n < 0.3 ? C.chasm[4] : C.chasm[3];
}
// a cornice (K.SLOPE, B -72): an overhang of snow on the wall top above an outer track, bright, with a blue shadow along its edge over the track
function cornicePix(plan, x, y) {
  const { W, K: Kr, B: Br } = plan, i = y * W + x, cn = j => Kr[j] === K.SLOPE && Br[j] === -72, s = x < (plan.gz || GZ).mid ? -1 : 1;
  if (!cn(i - s) || !cn(i - 2 * s)) return C.ice[1]; return hh(x, y) < 0.15 ? C.snowRoof[3] : C.snowRoof[4];
}
// overlays of the gorge finale: the tunnel mouths at both ends of a spur (wide enough for the boss train), the wrecks lying on the river ice
function paintGorge(plan, put, y0, h) {
  const G = plan.gorge, D = plan.gz || GZ; if (G.y1 < y0 || G.y0 > y0 + h) return;
  for (const q of G.spurs) { if (q.y1 + 6 < y0 || q.y0 - 6 > y0 + h) continue;
    for (const tx of q.s < 0 ? D.T.slice(0, 2) : D.T.slice(2)) for (const [yy, dir] of [[q.y0, 1], [q.y1, -1]]) for (let r = 0; r < 5; r++) for (let xx = tx - 14; xx <= tx + 14; xx++) { const e = Math.abs(xx + 0.5 - tx);
      put(xx, yy + dir * r, r === 4 || e > 13 ? C.stone[1] : r === 3 && e > 10 ? C.stone[0] : C.dark); } }
  for (const w of G.wrecks) { if (w.y < y0 - 8 || w.y > y0 + h + 8) continue; const cx = G.cx[w.y - G.y0] + w.d, ca = Math.cos(w.r), sa = Math.sin(w.r);
    for (let v = -5; v <= 5; v++) for (let u = -3; u <= 3; u++) { const X = Math.round(cx + u * ca - v * sa), Y = Math.round(w.y + u * sa + v * ca); put(X, Y, Math.abs(u) === 3 || Math.abs(v) === 5 ? C.dark : v > 2 && u < 0 ? C.snowRoof[3] : (u + v) % 3 === 0 ? C.bark[1] : C.bark[0]); } }
}
function mountainPix(plan, x, y, rock) {
  const { W, L } = plan, Hg = plan.hgt, H = (xx, yy) => Hg[clamp(yy, 0, L - 1) * W + clamp(xx, 0, W - 1)], gx = (H(x + 1, y) - H(x - 1, y)) / 2, gy = (H(x, y + 1) - H(x, y - 1)) / 2, s = Math.hypot(gx, gy), h = H(x, y);
  const lit = clamp(0.6 + (0.62 * gx - 0.62 * gy) * 0.5 / (1 + s * 0.15) + h * 0.0012 + (vn(x * 0.3, y * 0.3) - 0.5) * 0.1, 0, 1);
  if (!rock) return hh(x, y) < 0.004 + s * 0.006 ? C.crag[pickI(9, lit * 0.6, x, y)] : C.snowRoof[pickI(5, lit, x, y)];
  if (((y + Math.round(x * 0.35 + vn(x * 0.08, y * 0.08) * 5)) % 5) === 0 && lit > 0.3) return C.snowRoof[pickI(5, lit * 0.85, x, y)]; // snow lying along the strata
  return C.crag[pickI(9, plan.softRock ? clamp(0.34 + lit * 0.55, 0, 1) : clamp(0.15 + lit * 0.7, 0, 1), x, y)]; /* (plan.softRock, the Daily Sortie's winter finales: no black rock faces, the darkest rock a dull grey) */
}
// the ski jump's surfaces (K.PLAZA): -96 the landing hill and the outrun (packed snow, smooth and bright), -97 the in-run (two wooden rails with
// the track between them)
function jumpPix(plan, x, y, b) {
  const J = plan.jumps.find(j => Math.abs(y - j.y) <= 12) || plan.jumps[0], d = y - J.y;
  if (b === -97) return Math.abs(d) === 2 ? C.bark[1] : C.snowRoof[d === 1 ? 3 : 4];
  return C.snowRoof[pickI(5, 0.8 + (hh(x, y) - 0.5) * 0.15 + (d > 0 ? 0.08 : -0.05), x, y)];
}
// overlays of the mountain village: avalanche fences, the ski jump's distance lines and flags, the cable car (pylons, cable, cabins)
function paintAlpine(plan, put, y0, h) {
  for (const seg of plan.avalanche) { if (seg[0][1] < y0 - 3 && seg[seg.length - 1][1] < y0 - 3 || seg[0][1] > y0 + h + 3 && seg[seg.length - 1][1] > y0 + h + 3) continue;
    seg.forEach(([x, y], k) => { put(x + 1, y - 1, C.shadow, 0.3); put(x, y, k % 3 === 0 ? C.bark[0] : C.bark[1]); }); }
  for (const J of plan.jumps) { if (J.y + 12 < y0 || J.y - 12 > y0 + h) continue; const s = J.s;
    for (let u = 4; u < s * (J.xt - J.xl); u += 6) { const x = J.xl + s * u, hw = Math.round(lerp(9, 3, u / (s * (J.xt - J.xl)))); for (let d = -hw; d <= hw; d++) put(x, J.y + d, C.water[0], 0.55); put(x, J.y - hw - 1, C.fire[(u / 6) & 1 ? 2 : 0]); put(x, J.y + hw + 1, C.fire[(u / 6) & 1 ? 2 : 0]); }
    for (let u = 0; u <= s * (J.xl - J.xo); u += 3) { put(J.xo + s * u, J.y - 10, C.fire[2]); put(J.xo + s * u, J.y + 10, C.fire[2]); } }
  for (const c of plan.cables) { if (Math.max(c.y0, c.y1) < y0 - 4 || Math.min(c.y0, c.y1) > y0 + h + 4) continue; const n = Math.ceil(Math.hypot(c.x1 - c.x0, c.y1 - c.y0));
    for (const [px, py] of c.pylons) { put(px + 2, py - 2, C.shadow, 0.35); put(px + 3, py - 3, C.shadow, 0.35); for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) put(px + dx, py + dy, C.dark); }
    for (let k = 0; k <= n; k++) { const x = Math.round(lerp(c.x0, c.x1, k / n)), y = Math.round(lerp(c.y0, c.y1, k / n)); put(x + 3, y - 3, C.shadow, 0.2); put(x, y, C.dark); }
    for (const f of c.cabins) { const x = Math.round(lerp(c.x0, c.x1, f)), y = Math.round(lerp(c.y0, c.y1, f)); for (let dy = -1; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) { put(x + dx + 3, y + dy - 3, C.shadow, 0.3); } for (let dy = -1; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) put(x + dx, y + dy, dy === 1 ? C.fire[2] : C.roofs[0][3]); } }
}
// a ploughed road: the bank the plough threw up along each edge, slush inside it, the asphalt dark and wet, two worn ruts along the main road
function snowRoadPix(plan, i, x, y, st) {
  if (st && st.ice) { const p = st.pts[clamp(y - st.y0, 0, st.pts.length - 1)], d = Math.abs(x + 0.5 - p[0]); return d > 3 ? C.snowRoof[1] : Math.abs(d - 1.8) < 0.7 ? C.ice[2] : C.snowRoof[pickI(5, 0.62 + (hh(x, y) - 0.5) * 0.3, x, y)]; } // the ice road: packed snow on the ice, two tracks worn into it
  const { W, L, K: Kr } = plan, N = W * L, rd = j => j < 0 || j >= N || Kr[j] === K.ROAD || Kr[j] === K.BRIDGE || Kr[j] === K.STREET;
  if ((x > 0 && !rd(i - 1)) || (x < W - 1 && !rd(i + 1)) || !rd(i - W) || !rd(i + W)) return C.grass[pickI(4, 0.5 + (hh(x, y) - 0.5) * 0.7, x, y)];
  if ((x > 1 && !rd(i - 2)) || (x < W - 2 && !rd(i + 2)) || !rd(i - 2 * W) || !rd(i + 2 * W)) return C.side[pickI(3, 0.45 + (hh(x, y) - 0.5) * 0.7, x, y)];
  if (st && st.cls === 'arterial' && Math.abs(Math.abs(x + 0.5 - plan.mx[y]) - plan.aw[y] / 4) < 0.8) return C.asph[0];
  return C.asph[pickI(4, 0.55 + (vn(x * 0.2, y * 0.3) - 0.5) * 0.6, x, y)];
}
// a frozen river: ice with snow drifted over it in streaks, cracks, snow along the banks, the bridges' shadows
function iceRiverPix(x, y, e, sh) {
  const n = vn(x * 0.08, y * 0.2); let l = 0.5 + (n - 0.5) * 0.4 + Math.sin(x * 0.05 + y * 0.3) * 0.06;
  if (vn(x * 0.06 + 7, y * 0.16) > 0.58) l += 0.32;
  if (Math.abs(Math.sin(x * 0.23 + y * 0.61 + n * 6)) < 0.045 || Math.abs(Math.sin(x * 0.41 - y * 0.37 + n * 4)) < 0.03) l = 0.02;
  if (e < 1.5) l = 0.98; else if (e < 3.5) l += 0.18;
  if (sh) l -= 0.4;
  return C.river[pickI(6, clamp(l, 0, 1), x, y)];
}
// open water beside the ice lies in its lee: darker where a floe stands to its upper left (the light comes from there)
function seaIceShade(plan, x, y) { const { W, L, K: Kr } = plan, ic = (xx, yy) => xx >= 0 && xx < W && yy >= 0 && yy < L && Kr[yy * W + xx] === K.ICE; return ic(x - 1, y + 1) ? 0.78 : ic(x - 2, y + 2) ? 0.9 : 1; }
// a pixel of sea ice (K.ICE, B as in freezeSea; -85 the crust along a quay): snow lying in patches on blue ice swept bare by the wind, a lit
// rim on the floe's upper left and its shaded side on the lower right where it meets open water, tumbled blocks along a ridge, dark new ice
function icePixK(plan, x, y, b) {
  const { W, L, K: Kr } = plan, wat = (xx, yy) => xx >= 0 && xx < W && yy >= 0 && yy < L && Kr[yy * W + xx] === K.SEA, n = vn(x * 0.07, y * 0.07), r = hh(x, y);
  if (b === -90) { const n2 = vn(x * 0.2, y * 0.2), q = hh(x, y); return q < 0.1 ? C.gravel[0] : q > 0.985 ? C.shadow : n2 > 0.56 ? C.snowRoof[pickI(5, 0.5 + (hh(y, x) - 0.5) * 0.35, x, y)] : C.gravel[pickI(3, 0.25 + (n2 - 0.4) * 1.1, x, y)]; } /* a river's bed: gravel and boulders with snow lying in patches, the meltwater in the channel (-88) */
  if (b === -88) { const ic = (xx, yy) => xx >= 0 && xx < W && yy >= 0 && yy < L && Kr[yy * W + xx] === K.ICE; return !ic(x - 1, y) || !ic(x + 1, y) ? C.snowRoof[2] : C.river[pickI(6, 0.62 + (vn(x * 0.2, y * 0.08) - 0.5) * 0.5 + (Math.abs(Math.sin(x * 0.4 + y * 0.23)) < 0.05 ? -0.4 : 0), x, y)]; } // the gorge's river frozen on the valley floor: snow on its banks
  if (b === -89) { const ic = (xx, yy) => xx >= 0 && xx < W && yy >= 0 && yy < L && Kr[yy * W + xx] === K.ICE; if (!ic(x - 1, y) || !ic(x + 1, y) || !ic(x, y - 1) || !ic(x, y + 1)) return C.snowRoof[2]; // the glacier: a snow rim, then ice with crevasses across its flow
    const cr = Math.abs(Math.sin(y * 0.11 + 5 * vn(x * 0.04, y * 0.03))) < 0.05 && vn(x * 0.06 + 9, y * 0.05) > 0.45; if (cr) return C.river[hh(x, y) < 0.5 ? 0 : 1];
    if (vn(x * 0.15 + 3, y * 0.02) > 0.64) return C.grass[pickI(4, 0.5 + (r - 0.5) * 0.5, x, y)]; return C.ice[pickI(6, 0.3 + (n - 0.5) * 0.7 + (r - 0.5) * 0.15, x, y)]; }
  if (b === -83) return C.thin[pickI(4, 0.5 + (vn(x * 0.2, y * 0.5) - 0.5) * 0.6 + (wat(x, y + 1) || wat(x, y - 1) || wat(x - 1, y) || wat(x + 1, y) ? -0.35 : 0), x, y)];
  if (b === -82) { const q = hh(x >> 1, y >> 1); return q < 0.3 ? C.ice[1] : q < 0.62 ? C.ice[4] : hh((x + 1) >> 1, y >> 1) < 0.5 ? C.grass[3] : C.ice[3]; }
  if (wat(x - 1, y + 1) || wat(x, y + 1) || wat(x - 1, y)) return C.grass[3];
  if (wat(x + 1, y - 1) || wat(x, y - 1) || wat(x + 1, y)) return C.ice[1];
  if (vn(x * 0.03 + (-b & 7) * 13, y * 0.16) * 0.8 + vn(x * 0.2, y * 0.25) * 0.2 > (b === -84 ? 0.3 : b === -87 ? 0.4 : 0.52)) return C.grass[pickI(4, 0.4 + (n - 0.5) * 0.8 + (r - 0.5) * 0.2, x, y)]; // snow drifted in streaks by the wind
  return C.ice[pickI(6, 0.45 + (n - 0.5) * 0.6 + Math.sin(x * 0.17 + y * 0.43) * 0.06, x, y)];
}
// a leafless tree from above: a dark trunk, branches spreading from it with twigs between, snow on their upper left; a faint shadow
function bareTreePix(t, put) {
  const r = t.r + 0.7, rot = hh(t.x, t.y) * 6.283, n = 4 + ((hh(t.y, t.x) * 3) | 0), px = [];
  for (let dy = -t.r - 1; dy <= t.r + 1; dy++) for (let dx = -t.r - 1; dx <= t.r + 1; dx++) { const rr = Math.hypot(dx, dy); if (rr > r) continue; const q = rr / r, br = Math.abs(Math.cos((Math.atan2(dy, dx) - rot) * n / 2));
    if (rr < 1 || (br > 0.86 && q < 0.75) || hh(t.x * 7 + dx, t.y * 5 + dy) < 0.62 - q * 0.42) px.push(dx, dy, rr); } // a dark heart, a few boughs, a haze of twigs thinning out to the crown's edge
  for (let k = 0; k < px.length; k += 3) put(t.x + px[k] + 2, t.y + px[k + 1] - 2, C.shadow, 0.16);
  for (let k = 0; k < px.length; k += 3) { const dx = px[k], dy = px[k + 1], X = t.x + dx, Y = t.y + dy, lit = (-0.55 * dx + 0.75 * dy) / r;
    put(X, Y, px[k + 2] < 1 ? C.bark[0] : lit > 0.15 && hh(X, Y * 3) < 0.5 ? C.snowRoof[pickI(5, 0.55 + (hh(X, Y) - 0.5) * 0.6, X, Y)] : C.bark[pickI(3, 0.55 + lit * 0.4 + (hh(Y, X) - 0.5) * 0.4, X, Y)]); }
}

// a spot within r px of a cow paddock (plan.pastures), where a dug-in tank would have cows grazing on it
const nearPasture = (plan, x, y, r) => (plan.pastures || []).some(q => Math.hypot(Math.max(q.x0 - x, 0, x - q.x1), Math.max(q.y0 - y, 0, y - q.y1)) < r);
// ---------- the plan's span: which sortie chunks a plan covers ----------
// The one place that says how far a plan reaches, for the game (sortiePlanComposed) and the tests. A plan starts at the sortie's chunk 0
// and covers its own rows (plan.L). A plan with a boss arena (plan.arena: rows y0 to y0 + L) reaches to the arena's end. An arena that
// starts past plan.L leaves a gap between them, which the game fills with legacy ground (the temperate kit's old land before its sea ending).
// Every plan and arena ends on a whole chunk; a part chunk means a builder broke that rule, and this throws rather than round it away.
// Returns, in sortie chunks: end, where the level's own plan ends; c1, the first chunk after everything the plan covers;
// gap, [first, end) of the chunks between the plan and its arena, or null.
const SPAN_CH = 64; // rows per chunk (the game's CH)
function planSpan(plan) {
  const A = plan.arena && typeof plan.arena === 'object' ? plan.arena : null, last = A ? A.y0 + A.L : plan.L;
  for (const [what, rows] of [['plan', plan.L], ['arena start', A ? A.y0 : 0], ['arena end', last]]) if (rows % SPAN_CH) throw new Error(`planSpan: the ${what} is not on a chunk line (row ${rows})`);
  const end = plan.L / SPAN_CH, c1 = last / SPAN_CH, a0 = A ? A.y0 / SPAN_CH : end;
  if (a0 < end) throw new Error(`planSpan: the arena starts inside the plan (chunk ${a0}, plan ends at ${end})`);
  return { end, c1, gap: a0 > end ? [end, a0] : null };
}
// ---------- tank pits for the Drilling (Enigma Run, owner) ----------
// Added to a finished plan by the game: one pit in each wanted row band [y0, y1] (plan rows), on open ground (fields, meadows, gardens, rubble,
// sand, wood, snowy slopes) beside the main road (22 to 90 px off it, best about 36, at least 26 px from the screen's edges), clear of buildings,
// roads, the railway and water by 18 px (15 where nothing else fits), of every other
// slot by 44 px (an AA tower is 38 px across), of every cow paddock by 28 px (more than a Drilling's reach; where nothing else fits, a paddock that close gets no cows) and of every other tank pit by 520 rows (more than the tallest screen). In the desert a ragged oval scrape with its sand heaped in a lit crescent in front and at the sides;
// elsewhere a dark trench ring inside a thick horseshoe earth bank, open at the back. The pit is cut short where it meets anything but open ground. Trees on it are cleared; in woodland it stands in a clearing. Each pit is a 'tank' slot ('pit', r 6). Pure: the same plan and bands give the same pits.
function tankPits(plan, bands) {
  const { W, L, K: Kr, B: Br } = plan, desert = !!(plan.P && plan.P.climate === 'desert'), out = [];
  const OPEN = new Set([K.FIELD, K.MEADOW, K.DESERT, K.OASIS, K.PARK, K.LOT, K.RUBBLE, K.TURF, K.ORCHARD, K.GARDEN, K.COURT, K.BEACH, K.WOOD, K.SLOPE, K.CHYARD]);
  const HARD = new Set([K.ROAD, K.STREET, K.BLDG, K.RAIL, K.RBRIDGE, K.BRIDGE, K.RUNWAY, K.WATER, K.RIVER, K.SEA, K.QUAY, K.ICE, K.CLIFF, K.RAVINE, K.CRAG, K.TRENCH, K.WORKS, K.APRON, K.TRACK]);
  const fits = (x, y, rH, rO) => { for (let yy = -23; yy <= 23; yy++) for (let xx = -23; xx <= 23; xx++) { const X = x + xx, Y = y + yy; if (X < 0 || X >= W || Y < 0 || Y >= L) return false; const i = Y * W + X, k = Kr[i], d = Math.hypot(xx, yy);
    if (d <= rH && HARD.has(k)) return false; if (d <= rO && (!OPEN.has(k) || (Br[i] >= 0 && Kr[i] !== K.GARDEN))) return false; } return true; }; // (a garden's B is its house's: it may be dug up)
  bands.forEach(([y0, y1], bi) => {
    let best = null;
    for (const avoid of [true, false]) for (const [rH, rO] of [[22.5, 22], [18.5, 18], [15, 15]]) { if (best) break; // (avoid: first clear of the cow paddocks) // (where nothing fits, a tighter spot: the pit is then cut short where it meets something)
    for (let y = Math.max(20, Math.round(y0)); y <= Math.min(L - 20, Math.round(y1)); y += 3) { const m = plan.mx && plan.mx[y] ? plan.mx[y] : W / 2;
      for (let x = 26; x <= W - 26; x += 3) { const d = Math.abs(x - m); if (d < 22 || d > 90) continue;
        if (plan.slots.some(s => Math.hypot(s.x - x, s.y - y) < 44 || (s.kind === 'tank' && Math.abs(s.y - y) < 520))) continue; // (pits 520 rows apart, more than a screen: one Drilling at a time)
        if (avoid && nearPasture(plan, x, y, 28)) continue; // (not in or by a cow paddock: the cows would graze on the tank)
        const sc = Math.abs(d - 36) + h32(plan.seed | 0, bi * 7919 + y * 31 + x) * 8; if (best && sc >= best.sc) continue; if (!fits(x, y, rH, rO)) continue; best = { x, y, sc }; } } }
    if (!best) return; const { x, y } = best, set = (X, Y, k, b) => { if (X < 0 || X >= W || Y < 0 || Y >= L) return; const i = Y * W + X; if (!OPEN.has(Kr[i]) || (Br[i] >= 0 && Kr[i] !== K.GARDEN)) return; Kr[i] = k; Br[i] = b; }; // (only free open ground is dug)
    // in woodland a clearing round it (a Lichtung, owner): the wood's ground (a plantation's too) becomes meadow (the forest's clearing meadow, Br -33) in a ragged oval
    // about 48 x 56 px, and the conifers in it are felled
    // (its edge fades: across a band about 6 px wide the shaded forest floor and the meadow are dithered with an ordered 4 x 4 pattern, and only the
    // trees standing in the meadow are felled, so the crowns at the edge overhang it)
    { const edge = (X, Y) => 0.8 + 0.35 * vn(X * 0.12 + 7, Y * 0.12 + 3), rN = (X, Y) => Math.hypot((X - x) / 24, (Y - y) / 28), BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
      let n = 0; for (let yy = -40; yy <= 40; yy++) for (let xx = -34; xx <= 34; xx++) { const X = x + xx, Y = y + yy; if (X < 0 || X >= W || Y < 0 || Y >= L) continue; const i = Y * W + X;
        if (Kr[i] !== K.WOOD || Br[i] >= 0) continue; const f = (edge(X, Y) + 0.12 - rN(X, Y)) / 0.24; if (f <= (BAY[(Y & 3) * 4 + (X & 3)] + 0.5) / 16) continue;
        Kr[i] = K.MEADOW; Br[i] = plan.P && plan.P.climate === 'forest' ? -33 : -1; n++; }
      if (n && plan.conifers) plan.conifers = plan.conifers.map(cls => cls.filter(t => rN(t.x, t.y) > edge(t.x, t.y) - 0.02)); }
    if (desert) { // a ragged oval scrape, its sand heaped in a crescent in front and at the sides, lit from the north-west (Br -40 - light 0..20)
      for (let yy = -24; yy <= 24; yy++) for (let xx = -20; xx <= 20; xx++) { const X = x + xx, Y = y + yy, dn = Math.hypot(xx / 12, yy / 15) - 0.14 * (vn(X * 0.2 + 5, Y * 0.2 + 9) - 0.5);
        if (dn <= 1) set(X, Y, K.OASIS, -1);
        else if (dn <= 1.45 && yy < 6) { const nx = xx / 12 / dn, ny = yy / 15 / dn, crest = 1 - Math.abs(dn - 1.2) / 0.25; set(X, Y, K.SPOIL, -40 - Math.round(clamp(10 + 7 * (ny - nx) * 0.7 + 4 * crest, 0, 20))); } } }
    else for (let yy = -22; yy <= 22; yy++) for (let xx = -22; xx <= 22; xx++) { const d = Math.hypot(xx, yy * 0.85); if (yy >= 8) continue; // (the open side faces up the level, away from the ship)
      if (d >= 13 && d < 16) set(x + xx, y + yy, K.TRENCH, -1); else if (d >= 16 && d <= 20.5) set(x + xx, y + yy, K.BERM, -1); } // a dark ring inside a thick bank, so the pit reads round the tank
    if (plan.trees) plan.trees = plan.trees.filter(t => Math.hypot(t.x - x, t.y - y) > 20);
    for (const q of plan.pastures || []) if (nearPasture({ pastures: [q] }, x, y, 28)) q.n = 0; // (where no spot clear of a paddock was left, the paddock gets no cows)
    const c = { kind: 'tank', on: 'pit', x, y, r: 6, id: plan.slots.length }; plan.slots.push(c); out.push(c);
  });
  return out;
}
// ---------- side emplacements for the Buechse (Enigma Run, owner) ----------
// Added to a finished plan by the game, after the tank pits: one emplacement in each wanted row band [y0, y1] (plan rows; in order, up to max), at the left or the right
// edge of the screen, near the band's middle (the tank 18 to 44 px in from it, as near as fits, lying across the screen, its gun towards the middle), so it covers the play area along a long
// firing line. On open ground (as for the tank pits) within 12 px of it and clear of buildings, roads, the railway and water by 14 px (cut off by
// the screen's edge, which counts as clear); 44 px from every other slot, 40 px from every cow paddock, 420 rows from every tank pit and 520 from every other emplacement (one on
// the screen at a time). A dug-in horseshoe open towards the middle of the screen: in the desert a scrape with its sand heaped round the outer side,
// elsewhere a dark trench ring inside an earth bank. Trees on it are cleared. Each is a 'nest' slot (side -1: the left edge, 1: the right). Pure.
function edgeNests(plan, bands, max = bands.length) {
  const { W, L, K: Kr, B: Br } = plan, desert = !!(plan.P && plan.P.climate === 'desert'), out = [];
  const OPEN = new Set([K.FIELD, K.MEADOW, K.DESERT, K.OASIS, K.PARK, K.LOT, K.RUBBLE, K.TURF, K.ORCHARD, K.GARDEN, K.COURT, K.BEACH, K.WOOD, K.SLOPE, K.CHYARD]);
  const HARD = new Set([K.ROAD, K.STREET, K.BLDG, K.RAIL, K.RBRIDGE, K.BRIDGE, K.RUNWAY, K.WATER, K.RIVER, K.SEA, K.QUAY, K.ICE, K.CLIFF, K.RAVINE, K.CRAG, K.TRENCH, K.WORKS, K.APRON, K.TRACK]);
  const fits = (x, y) => { for (let yy = -16; yy <= 16; yy++) for (let xx = -24; xx <= 24; xx++) { const X = x + xx, Y = y + yy; if (X < 0 || X >= W) continue; if (Y < 0 || Y >= L) return false; const i = Y * W + X, d = Math.hypot(xx / 24, yy / 16) * 14;
    if (d <= 14 && HARD.has(Kr[i])) return false; if (d <= 12 && (!OPEN.has(Kr[i]) || (Br[i] >= 0 && Kr[i] !== K.GARDEN))) return false; } return true; };
  bands.forEach(([y0, y1], bi) => {
    if (out.length >= max) return; let best = null;
    for (let y = Math.max(20, Math.round(y0)); y <= Math.min(L - 20, Math.round(y1)); y += 3) for (const side of [-1, 1]) for (let e = 18; e <= 44; e += 2) {
      const x = side < 0 ? e : W - e;
      if (plan.slots.some(q => Math.hypot(q.x - x, q.y - y) < 44 || (q.kind === 'tank' && Math.abs(q.y - y) < 420) || (q.kind === 'nest' && Math.abs(q.y - y) < 520)) || nearPasture(plan, x, y, 40)) continue; // (not by a cow paddock)
      const sc = e + Math.abs(y - (y0 + y1) / 2) / 40 + (h32(plan.seed | 0, bi * 7919 + y * 31 + x) % 1000) / 100; if (best && sc >= best.sc) continue; if (!fits(x, y)) continue; best = { x, y, side, sc }; } // (near the edge and the band's middle)
    if (!best) return; const { x, y, side } = best, set = (X, Y, k, b) => { if (X < 0 || X >= W || Y < 0 || Y >= L) return; const i = Y * W + X; if (!OPEN.has(Kr[i]) || (Br[i] >= 0 && Kr[i] !== K.GARDEN)) return; Kr[i] = k; Br[i] = b; }; // (only free open ground is dug)
    for (let yy = -20; yy <= 20; yy++) for (let xx = -30; xx <= 30; xx++) { const d = Math.hypot(xx / 20, yy / 11), inward = -xx * side; // (inward > 0: towards the middle of the screen)
      if (inward > 10) continue; // (open towards the middle)
      if (desert) { if (d <= 1) set(x + xx, y + yy, K.OASIS, -1); else if (d <= 1.45 && inward < 4) { const crest = 1 - Math.abs(d - 1.2) / 0.25; set(x + xx, y + yy, K.SPOIL, -40 - Math.round(clamp(10 - 6 * yy / 11 + 4 * crest, 0, 20))); } }
      else if (d >= 0.95 && d < 1.12) set(x + xx, y + yy, K.TRENCH, -1); else if (d >= 1.12 && d <= 1.45) set(x + xx, y + yy, K.BERM, -1); }
    if (plan.trees) plan.trees = plan.trees.filter(t => Math.hypot((t.x - x) / 24, (t.y - y) / 16) > 1);
    if (plan.conifers) plan.conifers = plan.conifers.map(cls => cls.filter(t => Math.hypot((t.x - x) / 26, (t.y - y) / 18) > 1));
    const c = { kind: 'nest', on: 'nest', x, y, side, r: 6, id: plan.slots.length }; plan.slots.push(c); out.push(c);
  });
  return out;
}
// The Long Night (level 3) from a segment list, for the Daily Sortie's night kit: preset 'longNight' with params.segs [{ t, n }] (chunks of 64 px)
// works out the preset's feature places from the stretches, as the game's sortiePlanLevel3 does for the Campaign's level 3 and its first loop
// (whose stretches move): each feature at its stretch's share of the length, and the density and damage curves through each stretch's middle
// from NIGHT_UD. Every feature is optional (a list without the airbase has none), and a template given twice keeps its first stretch for the
// feature (power works, airbase, forest, rail corridor); a second industrial_light adds a second works estate. The marshalling yard is the
// last stretch in every list (its tracks run on into the supergun's arena). Without params.segs nothing here is touched (every Campaign plan).
const NIGHT_UD = { beach_fortified: [0.12, 0.3], industrial_power: [0.5, 0.35], farmland: [0.06, 0.1], city_small: [0.58, 0.95], airbase_searchlight: [0.05, 0.3], forest_deciduous: [0.03, 0.3], industrial_light: [0.64, 0.3], rail_corridor: [0.1, 0.3], station_marshalling: [0.18, 0.4] }; // [density, damage] per template: the game's L3D (sortiePlanLevel3)
const NIGHT_DIALS = { urban: [-0.25, 0.25, 0], damage: [0.3, 1.7, 0] }; // a night stretch's own dials (segs[i].p): its density, an offset; its damage, a factor (as the city's)
const NIGHT_BEACH = 68; // px of beach before the land (the Campaign's level 3: coast.end 0.021 of its 3264 px)
function nightFromSegs(o) {
  const q = o && o.params; if (!q || !q.segs || o.preset !== 'longNight') return o;
  const n = q.segs.reduce((a, g) => a + g.n, 0); let at = 0; const segs = q.segs.map(g => { const r = { t: g.t, start: at, n: g.n, p: g.p }; at += g.n; return r; });
  const span = g => [g.start / n, (g.start + g.n) / n], first = t => segs.find(g => g.t === t), fr = t => { const g = first(t); return g ? span(g) : null; };
  const dens = [], dmg = []; for (const g of segs) { const v = NIGHT_UD[g.t] || [0.1, 0.3], f = (g.start + g.n / 2) / n, pd = groundDials(g.p, NIGHT_DIALS); dens.push([f, pd.urban ? Math.min(0.9, Math.max(0, v[0] + pd.urban)) : v[0]]); dmg.push([f, pd.damage !== undefined ? Math.min(1, v[1] * pd.damage) : v[1]]); } /* (a stretch's dials: left out, nothing changes) */
  dens.unshift([0, dens[0][1]]); dens.push([1, dens[dens.length - 1][1]]); dmg.unshift([0, dmg[0][1]]); dmg.push([1, dmg[dmg.length - 1][1]]);
  const pw = first('industrial_power'), works = segs.filter(g => g.t === 'industrial_power' || g.t === 'industrial_light').slice(0, 3).map(span);
  const farm = pw ? segs.find(g => g.t === 'farmland' && g.start > pw.start) : null, yd = first('station_marshalling');
  const d = { L: n * (q.chunk || 64), density: dens, damageCurve: dmg, industryAt: works.length ? works : null, power: !!pw, powerAt: pw ? span(pw) : null, nightPower: true,
    pylons: farm ? { to: span(farm)[1] } : null, airbase: fr('airbase_searchlight') ? { at: fr('airbase_searchlight') } : null, forestAt: fr('forest_deciduous'),
    railCorridor: fr('rail_corridor') ? { at: fr('rail_corridor') } : null, yard: yd ? { at: [span(yd)[0], 1] } : null };
  d.coast = Object.assign({}, PRESETS.longNight.coast, { end: NIGHT_BEACH * (q.variant ? 1.3 : 1) / d.L }); /* (the beach's depth in px, not a share of the length: as deep as the Campaign's on any length) */
  const mt = segs.filter(g => g.t === 'mountain'); if (mt.length) d.mtnRows = mt.map(g => [g.start * (q.chunk || 64), (g.start + g.n) * (q.chunk || 64)]); /* (the station and the branch line keep out of a mountain stretch, as the city's) */
  if (q.variant) d.shadows = 1; /* (the first loop's ground: the beach a little deeper, more searchlight posts, as sortiePlanLevel3) */
  const p = Object.assign({}, q, d); delete p.segs; return Object.assign({}, o, { params: p });
}
// The city (level 6, docs/daily-sortie-plan.md section 12): the south harbour city from a segment list, as sandSea, ironForest and winterGorge take theirs. preset 'portSouth' with
// params.segs [{ t, n }] (chunks of 64 px) works out the plan's parameters from the stretches, exactly as the game's sortiePlanHarbour does for the Campaign's level 6 (the
// density and damage curves from each template's own urbanisation and damage, the station and the works as shares of the length, the coast ending after the sea and running along
// the harbour), so a plan from a segment list and one from those parameters are the same plan. Without params.segs nothing here is touched (every Campaign plan, and every other preset).
const CITY_UD = { mountain: [0.15, 0], harbour_south: [0.85, 0.35], harbour_dock: [0.85, 0.35], open_sea: [0, 0], coast_plain: [0, 0], farmland: [0.05, 0], village: [0.3, 0], city_suburb: [0.5, 0.15], city_town: [0.65, 0.25], city_river: [0.8, 0.4], city_centre: [1, 0.6], industrial_power: [null, 0.75], ruins: [0.9, 1], station_main: [null, 0.8], rail_yard: [null, 0.3] }; // [urbanisation, damage] per template; null: as the stretch before
const ISLES_DIALS = { count: [-2, 2, 1], size: [0.8, 1.25, 0] }; // an islet band's own dials (islands with a segment list): how many islets more or fewer, and their size
const CITY_DIALS = { urban: [-0.25, 0.25, 0], damage: [0.3, 1.7, 0], riverW: [18, 40, 0], riverAmp: [3, 12, 0], riverIsland: [0, 1, 1], riverPort: [0, 1, 1] }; // a city stretch's own dials, read by cityFromSegs (a river stretch: its width, its wobble, an island or not, a harbour district on its bank)
const HARBOUR6_COAST = { land: 0.56, pier: [30, 50], sideChannel: 62 }; // the first loop's harbour: the shore moved, longer piers, a wider side channel
function cityFromSegs(o) {
  const q = o && o.params; if (!q || !q.segs || o.preset !== 'portSouth') return o;
  const CHp = q.chunk || 64, n = q.segs.reduce((a, g) => a + g.n, 0), L = n * CHp; let at = 0; const segs = q.segs.map(g => { const r = { t: g.t, start: at, n: g.n, p: g.p }; at += g.n; return r; });
  const dens = [], dmg = []; let lastU = 0; const dl = groundDials; /* a stretch's own dials (p): urban, an offset of its urbanisation; damage, a factor on its damage; both left out, nothing changes */
  for (const g of segs) { const v = CITY_UD[g.t] || [lastU, 0], pd = dl(g.p, CITY_DIALS), u0 = v[0] === null ? lastU : v[0], u = pd.urban ? Math.min(1, Math.max(0, u0 + pd.urban)) : u0; lastU = u; const f = (g.start + g.n / 2) / n; dens.push([f, u]); dmg.push([f, v[1] * 0.6 * (pd.damage !== undefined ? pd.damage : 1)]); }
  dens.unshift([0, dens[1] ? dens[1][1] : dens[0][1]]); dens.push([1, dens[dens.length - 1][1]]); dmg.unshift([0, dmg[1] ? dmg[1][1] : dmg[0][1]]); dmg.push([1, dmg[dmg.length - 1][1]]);
  const fr = t => { const g = segs.find(r => r.t === t); return g ? [g.start / n, (g.start + g.n) / n] : null; }, sea = segs.find(g => g.t === 'open_sea'), hb = segs.find(g => g.t === 'harbour_south' || g.t === 'harbour_dock'), st = fr('station_main'), ind = fr('industrial_power');
  const d = { L, density: dens, damageCurve: dmg, damage: 1, power: !!ind, perimeter: CHp,
    coast: Object.assign({}, PRESETS.portSouth.coast, { mode: 'corner', cs: 1, openSide: true, end: ((sea ? sea.n : 5) * CHp + 40) / L, side: [(hb ? hb.n : 14) * CHp * 0.55 / L, (hb ? hb.n : 14) * CHp * 0.7 / L] }, q.harbour6 ? HARBOUR6_COAST : null) };
  /* the river city (a city_river stretch: a river across the city at its middle, with its bridges; the first may have an island, a second river has none; riverPort: a harbour district on the bank) */
  const rv = segs.filter(g => g.t === 'city_river');
  if (rv.length) { const mkR = (g, k) => { const pd = dl(g.p, CITY_DIALS); return { at: (g.start + g.n / 2) / n, width: pd.riverW || 28, amp: pd.riverAmp || 6, island: k === 0 && pd.riverIsland !== 0 && !fr('rail_yard') /* (with a rail yard an island river lost a bridge in 8 of 60 lists, and an island needs two) */, rx: k === 0 ? 42 : 0, ry: k === 0 ? 16 : 0, channel: k === 0 ? 11 : 0 }; };
    if (rv.length === 1) d.river = mkR(rv[0], 0); else d.rivers = rv.slice(0, 2).map(mkR); if (rv.some(g => dl(g.p, CITY_DIALS).riverPort)) d.harbour = true; }
  /* the harbour's and the old town's own dials (whole level): the side channel's width, the shore's waviness, the old town's size (probed: the channel is safe from 41, 30 to 36 block the ship lanes; the old town from 1; the pier length is capped by the sea's width and does nothing, and the shore's position (coast.land) blocked the ship lanes in every invalid draw even in a narrow range: no dials for those two) */
  if (q.dockyard || segs.some(g => g.t === 'harbour_dock')) d.coast.yard = true; /* the dockyard: the side harbour's shipyard (slipways with hulls on them under gantries) in the corner form too */
  if (q.sideChannel) d.coast.sideChannel = Math.min(70, Math.max(28, q.sideChannel)); if (q.shoreAmp) d.coast.amp = Math.min(16, Math.max(3, q.shoreAmp));
  if (q.oldTownK) { const k = Math.min(1.3, Math.max(0.75, q.oldTownK)), ot = PRESETS.portSouth.oldTown; d.oldTown = Object.assign({}, ot, { rx: ot.rx.map(v => Math.round(v * k)), ry: ot.ry.map(v => Math.round(v * k)) }); }
  /* the rail city: a rail_yard stretch is a marshalling yard to the end of the plan (as level 3's), its tracks running on into the arena; it takes the place of the main station */
  const ry = fr('rail_yard'); if (ry) d.yard = { at: [ry[0], 1] };
  const mt = segs.filter(g => g.t === 'mountain'); if (mt.length) d.mtnRows = mt.map(g => [g.start * CHp, (g.start + g.n) * CHp]); /* (the station and the branch line keep out of a mountain stretch: the railway) */
  if (st) { d.stationAt = [st[0], 1 - 170 / L]; d.stationRoom = 64; } if (ind) d.industryAt = ind; else d.industry = 0; /* (no works stretch in the list: no scattered industrial quarters either, they would be works in a stretch that names none) */
  const rest = Object.assign({}, q); for (const k of ['segs', 'chunk', 'harbour6', 'dockyard', 'sideChannel', 'shoreAmp', 'oldTownK']) delete rest[k];
  return Object.assign({}, o, { params: Object.assign(d, rest) });
}
// ---------- mountains: a 'mountain' stretch in any kit (owner, 2026-11-27: "mountain sections for the generator and daily sortie of all climates") ----------
/* A 'mountain' segment (or 'main_mountain' on the temperate mainland) in a kit's list. The kit's own builder lays those rows as open country with its rail
   and main road; mountainStretches (called by generate) then rebuilds them. Per stretch: a height field from its climate's recipe, of one of two kinds (g.mtn,
   else drawn from the plan's seed): 'cliff', stepped rock faces, or 'incline', slopes shown by hill-shading and by what follows them; the ground lit from the
   upper left and shadowed to the lower right, as the rest of the game's ground. The rules every recipe keeps (and tests/mountains.mjs checks):
   - the kit's rail stays where the host laid it and is graded through the ground at MT_RAIL_G at most: where the ground rises faster it runs in a cutting
     between rock walls (a tunnel would hide the trains; owner question left open, so the line stays in sight);
   - the main road is laid again row by row (one x per row, so the game's convoys can follow it: sortieRoutes), joining the host's road at both ends; found
     over the ground (steep ground and rock cost more) and graded in at MT_ROAD_G: a cutting with rock walls where the ground is steeper, a dry-stone
     retaining wall where it is built out;
   - rock faces (steeper than the recipe's cliff) are K.CLIFF, game type 'rock': the plane flies over, ground units keep off;
   - houses, towers, pits and flak stand on level ground only; flak sites (plan.slots, kind 'flak') stand where they rise above their surroundings, near
     what they defend, at least MT_FLAK_GAP apart, each reached by a track from a road at the road's grade;
   - the stretch's height falls to the plain at both ends and its colours blend into the host's over MT_SEAM rows, so no line shows at a join.
   Coordinates inside a stretch: x across, ys down from the stretch's top row (screen order); plan row y = y1 - 1 - ys. The colours are painted once into
   plan.mtn[k].rgb; paint() copies them for every pixel but the host's rail and road (plan.mtn[k].keep). */
const MT_ROAD_G = 0.5, MT_RAIL_G = 0.25, MT_CLIFF = 1.1, MT_FLAK_GAP = 40, MT_SEAM = 14;
const MP = {
  grassT: HX(['#24401a', '#2e4a22', '#38582a', '#446832', '#52783c', '#5e8e40']), treeT: HX(['#0e1e0a', '#183014', '#22441a', '#2f5a22', '#40722c', '#58903a']),
  dune: HX(['#9e7440', '#b4884c', '#c69c5c', '#d6b070', '#e4c488', '#f0d6a2']), rockD: HX(['#3a2c1e', '#4e3c2a', '#6a5238', '#88694a', '#a6865e', '#c2a276', '#dabd92']),
  hamada: HX(['#5a4430', '#76593c', '#8e6e4a', '#a2825a', '#b6966a']), dirt: HX(['#4c3a26', '#5e4c34', '#7a6448', '#94805e', '#a8946e']),
  crag: HX(['#121214', '#1c1c1e', '#272727', '#343230', '#43403c', '#54504a', '#68635b', '#7e786e', '#969086']), fgrass: HX(['#16301a', '#1e3a1a', '#264a20', '#305a28', '#3c6c30', '#4a7c38']),
  ftree: HX(['#060e07', '#0c1a0d', '#102010', '#152814', '#1a3018', '#24401e', '#2e5024']), heath: HX(['#2a2216', '#3a2e1c', '#4c3c24', '#3e2a3c', '#58405a']),
  snow: HX(['#6e7a90', '#8a94a8', '#a8b2c4', '#c8d0dc', '#e2e8f0', '#f8fafc']), wrock: HX(['#1a1d24', '#22262e', '#343943', '#4b515c', '#666d79', '#868e9b', '#aab1bd']),
  ice: HX(['#6f93ad', '#86a8c0', '#98b8cc', '#b2cede', '#cce0ec', '#e4f0f6']), wtree: HX(['#16241c', '#203024', '#2e4234', '#5a6474', '#e2e8f0']),
  quarry: HX(['#5c5a56', '#74716b', '#8e8a82', '#a8a39a', '#c2bdb2', '#d8d3c8']), cgrass: HX(['#26361e', '#2e4224', '#384e2a', '#445c32', '#506a3a']),
  roofs: HX(['#4e160e', '#701f14', '#93301e', '#b2472e', '#cc6644']), roofs2: HX(['#2e2c34', '#3e3c46', '#545260', '#6c6a78', '#86849a']), roofs3: HX(['#3a2618', '#523622', '#6c482e', '#86603e', '#a07a54']),
  slate: HX(['#262a36', '#363c4c', '#4a5266', '#626c82', '#7a849a']), asphalt: HX(['#26262c', '#34343c', '#44444e', '#56565f']),
  chalk: HX(['#7e8078', '#9ea094', '#bcbeb2', '#d6d6ca', '#eaeae0', '#f8f8f0']), downs: HX(['#3a5a26', '#46682c', '#527834', '#5e883c', '#6c9846', '#7aa652']),
  wheat: HX(['#9a8236', '#b8a048', '#d4bc64', '#e8d488']), soil: HX(['#3a2818', '#523a22', '#6c4e30', '#86643e']), vine: HX(['#1e3a14', '#2a4e1a', '#3a6424', '#4e7c30']),
  stone: HX(['#4a4844', '#64605a', '#7c7870', '#948e84', '#aaa498']), water: HX(['#123a44', '#1c4e5a', '#2a6a74', '#3e8a90', '#7cc0c4', '#dff4f4']),
  bag: HX(['#3a3826', '#5e5a40', '#7e7856', '#a09872', '#bcb48c']), scrub: HX(['#26240e', '#4a5a24', '#728a3a']) };
const MBAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16 - 0.47);
const mSS = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mH = (x, y, s) => { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 982451653)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const mV = (x, y, s) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), a = mH(xi, yi, s), b = mH(xi + 1, yi, s), c = mH(xi, yi + 1, s), d = mH(xi + 1, yi + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
const mF = (x, y, s, o = 4) => { let t = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { t += a * mV(x * f, y * f, s + i * 31); n += a; f *= 2; a *= 0.5; } return t / n; };
const mR = (x, y, s, o = 4) => { let t = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { t += a * (1 - Math.abs(2 * mV(x * f, y * f, s + i * 37) - 1)); n += a; f *= 2; a *= 0.5; } return t / n; };
const mPick = (pal, t, x, y) => pal[clamp(Math.floor(clamp(t, 0, 0.999) * pal.length + MBAY[(y & 3) * 4 + (x & 3)] * 0.9), 0, pal.length - 1)];
const mTerr = (t, step, riser) => { const q = t / step, f = q - Math.floor(q); return (Math.floor(q) + mSS(1 - riser, 1, f)) * step; };
const mSeg = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? clamp(((px - ax) * dx + (py - ay) * dy) / l, 0, 1) : 0; return Math.hypot(px - ax - t * dx, py - ay - t * dy); };
const mChaikin = (p, n = 2) => { for (let k = 0; k < n; k++) { const q = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } q.push(p[p.length - 1]); p = q; } return p; };
const mRdp = (p, eps) => { if (p.length < 3) return p; let m = 0, k = 0; const a = p[0], b = p[p.length - 1]; for (let i = 1; i < p.length - 1; i++) { const d = mSeg(p[i][0], p[i][1], a[0], a[1], b[0], b[1]); if (d > m) { m = d; k = i; } } return m > eps ? mRdp(p.slice(0, k + 1), eps).slice(0, -1).concat(mRdp(p.slice(k), eps)) : [a, b]; };
const mDense = (p, step = 1) => { const out = [p[0]], s = [0]; for (let k = 1; k < p.length; k++) { const [ax, ay] = p[k - 1], [bx, by] = p[k], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step)); for (let j = 1; j <= n; j++) { out.push([lerp(ax, bx, j / n), lerp(ay, by, j / n)]); s.push(s[s.length - 1] + Math.hypot(bx - ax, by - ay) / n); } } return { p: out, s }; };
function mInPoly(x, y, poly) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
const MT_KEEP = 255; /* (a pixel the host paints: its rail, the main road) */
function mHeap(cap, E) { if (E && E.heap && E.heap.cap === cap) { E.heap.clear(); return E.heap; } const id = new Int32Array(cap), key = new Float32Array(cap); let n = 0; /* a binary min-heap on typed arrays (the floods and path searches; one per stretch, reused) */
  const Hp = { cap, clear() { n = 0; }, size: () => n, top: () => key[0], push(i, k) { if (n >= cap) return; let c = n++; while (c > 0) { const q = (c - 1) >> 1; if (key[q] <= k) break; id[c] = id[q]; key[c] = key[q]; c = q; } id[c] = i; key[c] = k; },
    pop() { const t = id[0]; n--; if (n > 0) { const li = id[n], lk = key[n]; let c = 0; for (;;) { let l = 2 * c + 1; if (l >= n) break; if (l + 1 < n && key[l + 1] < key[l]) l++; if (key[l] >= lk) break; id[c] = id[l]; key[c] = key[l]; c = l; } id[c] = li; key[c] = lk; } return t; } }; if (E) E.heap = Hp; return Hp; }

/* the stretch's working surface: heights, slope, light, cast shadow, colours and kinds; every check that fails goes into E.issues */
function mEngine(W, H) {
  const N = W * H, E = { W, H, hf: new Float32Array(N), rs: new Float32Array(N), lit: new Float32Array(N), sl: new Float32Array(N), shade: new Uint8Array(N), rock: new Uint8Array(N), blocked: new Uint8Array(N),
    rd: new Float32Array(N).fill(1e9), busy: new Uint8Array(N), railM: new Uint8Array(N), wet: new Uint8Array(N), rgb: new Uint8ClampedArray(N * 3), kind: new Uint8Array(N), issues: [], flak: [] };
  const idx = (x, y) => clamp(Math.round(y), 0, H - 1) * W + clamp(Math.round(x), 0, W - 1);
  Object.assign(E, { idx, hg: (x, y) => E.hf[idx(x, y)], rsAt: (x, y) => E.rs[idx(x, y)], litAt: (x, y) => E.lit[idx(x, y)], slAt: (x, y) => E.sl[idx(x, y)],
    put(x, y, c, a = 1) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return; const q = (y * W + x) * 3; if (a >= 1) { E.rgb[q] = c[0]; E.rgb[q + 1] = c[1]; E.rgb[q + 2] = c[2]; } else { E.rgb[q] += (c[0] - E.rgb[q]) * a; E.rgb[q + 1] += (c[1] - E.rgb[q + 1]) * a; E.rgb[q + 2] += (c[2] - E.rgb[q + 2]) * a; } },
    dim(x, y, k) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return; const q = (y * W + x) * 3; E.rgb[q] *= k * 0.92; E.rgb[q + 1] *= k * 0.95; E.rgb[q + 2] *= Math.min(1, k * 1.15); },
    setK(x, y, k) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; if (E.kind[i] !== MT_KEEP) E.kind[i] = k; },
    claim(x, y, r) { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W && Y < H) E.busy[Y * W + X] = 1; } },
    free: (x, y, r = 0) => { const i = idx(x, y); return E.rd[i] > r && !E.busy[i] && !E.railM[i] && !E.wet[i]; } });
  return E;
}
/* the light: slope, lit (upper left), the cast shadow (to the lower right), rock (steeper than cliff) and the ground a road keeps 3 px clear of */
function mShade(E, cfg, light = true) {
  const { W, H, hf } = E, Z = cfg.z || 1, tanE = cfg.sun || 1.4, cliff = cfg.cliff || MT_CLIFF, hg = (x, y) => hf[clamp(Math.round(y), 0, H - 1) * W + clamp(Math.round(x), 0, W - 1)]; let maxH = -1e9; for (let i = 0; i < W * H; i++) if (hf[i] > maxH) maxH = hf[i];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, h = hf[i], gx = (hg(x + 1, y) - hg(x - 1, y)) / 2, gy = (hg(x, y + 1) - hg(x, y - 1)) / 2; E.rs[i] = Math.hypot(gx, gy);
    const hx = gx * Z, hy = gy * Z, s = Math.hypot(hx, hy); E.sl[i] = s; E.lit[i] = clamp(0.5 + (0.62 * hx + 0.5 * hy) / Math.sqrt(1 + s * s) * 0.9, 0, 1);
    E.shade[i] = 0; if (light && ((x | y) & 1)) { E.shade[i] = E.shade[(y & ~1) * W + (x & ~1)]; } else if (light) for (let k = 1; k < 70; k++) { if (k * tanE > maxH - h) break; const sx = Math.round(x - k * 0.78), sy = Math.round(y - k * 0.62); if (sx < 0 || sy < 0) break; if (hf[sy * W + sx] - h > k * tanE) { E.shade[i] = 1; break; } } /* (no ground left high enough to shade it: stop) */
    E.rock[i] = E.rs[i] > cliff ? 1 : 0; }
  E.blocked.fill(0); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!E.rock[y * W + x]) continue; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W && Y < H && dx * dx + dy * dy <= 10) E.blocked[Y * W + X] = 1; } }
}
/* a line graded into the ground (a rail, the main road, a ramp): the corridor's height set to the line's own profile. The profile follows the ground, but
   never steeper than gm: up a rise from both ends (the lower of the two), so a rise is cut through, never climbed; h0/h1 force a straight grade instead */
function mGrade(E, pts, w, gm, o = {}) {
  const { W, H, hf } = E, { p, s } = mDense(pts, o.step || 0.5), n = p.length, g = p.map(q => { const f = o.fix ? o.fix(q[0], q[1]) : undefined; return f !== undefined ? f : E.hg(q[0], q[1]); }); let prof; /* (o.fix: a height the line must meet there, the rail's at a level crossing) */
  if (o.h1 !== undefined) { const h0 = o.h0 !== undefined ? o.h0 : g[0], L = s[n - 1]; prof = s.map(v => lerp(h0, o.h1, v / L)); }
  else { const f = g.slice(), b = g.slice(); for (let k = 1; k < n; k++) f[k] = Math.min(g[k], f[k - 1] + gm * (s[k] - s[k - 1])); for (let k = n - 2; k >= 0; k--) b[k] = Math.min(g[k], b[k + 1] + gm * (s[k + 1] - s[k])); prof = f.map((v, k) => Math.min(v, b[k]));
    for (let k = 1; k < n; k++) prof[k] = Math.max(prof[k], prof[k - 1] - gm * (s[k] - s[k - 1])); for (let k = n - 2; k >= 0; k--) prof[k] = Math.max(prof[k], prof[k + 1] - gm * (s[k + 1] - s[k])); } /* (then down from both ends: a dip is filled, never dived into) */
  if (o.fix) { const fx = p.map(q => o.fix(q[0], q[1])); for (let k = 0; k < n; k++) if (fx[k] !== undefined) prof[k] = fx[k]; for (let it = 0; it < 2; it++) { for (let k = 1; k < n; k++) if (fx[k] === undefined) prof[k] = clamp(prof[k], prof[k - 1] - gm * (s[k] - s[k - 1]), prof[k - 1] + gm * (s[k] - s[k - 1])); for (let k = n - 2; k >= 0; k--) if (fx[k] === undefined) prof[k] = clamp(prof[k], prof[k + 1] - gm * (s[k + 1] - s[k]), prof[k + 1] + gm * (s[k + 1] - s[k])); } } /* (a fixed height is met exactly, the slopes either side fitted to it) */
  const r = w / 2, R = r + (o.bank || 3), best = new Float32Array(W * H).fill(1e9), at = new Int32Array(W * H);
  for (let k = 0; k < n; k++) { const [px, py] = p[k], x0 = Math.max(0, Math.floor(px - R)), x1 = Math.min(W - 1, Math.ceil(px + R)), y0 = Math.max(0, Math.floor(py - R)), y1 = Math.min(H - 1, Math.ceil(py + R)); for (let y = y0; y <= y1; y++) { const dy = y + 0.5 - py; for (let x = x0; x <= x1; x++) { const dx = x + 0.5 - px, d = dx * dx + dy * dy, i = y * W + x; if (d < best[i]) { best[i] = d; at[i] = k; } } } }
  for (let i = 0; i < W * H; i++) if (best[i] < 1e9) best[i] = Math.sqrt(best[i]);
  const before = o.keepOrig ? Float32Array.from(hf) : null; for (let i = 0; i < W * H; i++) if (best[i] <= R && !(o.skip && o.skip[i])) hf[i] = lerp(hf[i], prof[at[i]], clamp((R - best[i]) / (R - r), 0, 1)); /* (o.skip: pixels another line owns) */
  return { p, s, prof, ground: g, before };
}
/* the main road: one x per row from the host's road at the bottom to the host's road at the top, found by dynamic programming over the rows: each row's cost
   is the ground's steepness along and across, rock, the rail (a crossing costs, running beside it more) and the turn; at most 2 px aside a row */
function mRoadDP(E, xIn, xOut, o = {}) {
  const { W, H } = E, X0 = 6, X1 = W - 7, NX = X1 - X0 + 1, cost = new Float32Array(H * NX).fill(Infinity), from = new Int8Array(H * NX);
  const cell = (x, y) => { const h = E.hg(x, y), dy = Math.abs(E.hg(x, y - 1) - h), dx = Math.abs(E.hg(x + 3, y) - E.hg(x - 3, y)) / 6; let c = 1 + 4 * (dy / MT_ROAD_G) ** 2 + 2 * dx * dx;
    if (E.rs[y * W + x] > (o.cliff || MT_CLIFF)) c += 12; if (E.railM[y * W + x]) c += 6; for (let k = -18; k <= 18; k += 3) if (E.railM[y * W + clamp(x + k, 0, W - 1)]) c += 6; /* (beside the rail the two cuttings would meet: keep 18 px off it, or cross it) */ if (E.wet[y * W + x]) c += 30; if (o.cost) c += o.cost(x, y); return c; };
  const y0 = H - 1; for (let x = X0; x <= X1; x++) cost[y0 * NX + x - X0] = Math.abs(x - xIn) < 0.5 ? 0 : Infinity;
  for (let y = H - 2; y >= 0; y--) { const pull = y < 40 ? (40 - y) * 0.15 : 0; for (let x = X0; x <= X1; x++) { let best = Infinity, bd = 0; for (let d = -2; d <= 2; d++) { const px = x + d; if (px < X0 || px > X1) continue; const v = cost[(y + 1) * NX + px - X0] + d * d * 0.8; if (v < best) { best = v; bd = d; } }
      if (best === Infinity) continue; cost[y * NX + x - X0] = best + cell(x, y) + pull * Math.abs(x - xOut) * 0.2; from[y * NX + x - X0] = bd; } }
  let x = Math.round(xOut); if (cost[x - X0] === Infinity) { let b = Infinity; for (let xx = X0; xx <= X1; xx++) if (cost[xx - X0] < b) { b = cost[xx - X0]; x = xx; } }
  const xs = new Float32Array(H); for (let y = 0; y < H; y++) { xs[y] = x; if (y < H - 1) x += from[y * NX + x - X0]; }
  const sm = Float32Array.from(xs); for (let it = 0; it < 3; it++) for (let y = 3; y < H - 3; y++) { let a = 0; for (let k = -3; k <= 3; k++) a += xs[y + k]; sm[y] = a / 7; } for (let y = 0; y < 6; y++) { sm[y] = lerp(xOut, sm[y], y / 6); sm[H - 1 - y] = lerp(xIn, sm[H - 1 - y], y / 6); }
  sm[0] = xOut; sm[H - 1] = xIn; for (let it = 0; it < 4; it++) { for (let y = 1; y < H - 1; y++) sm[y] = clamp(sm[y], sm[y - 1] - 2, sm[y - 1] + 2); for (let y = H - 2; y > 0; y--) sm[y] = clamp(sm[y], sm[y + 1] - 2, sm[y + 1] + 2); } /* (at most 2 px aside a row, both ends held: a convoy never steps sideways) */
  return sm;
}
/* a road or track found over the ground (A*): rock is impassable, no step steeper than gm; tracks to flak, a lookout, a castle (not the main road) */
const MDIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1], [2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]];
function mAstar(E, a, b, o = {}) {
  const { W, H, hf } = E, N = W * H; if (!E.ab || E.ab.g.length !== N) E.ab = { g: new Float32Array(N).fill(Infinity), from: new Int32Array(N).fill(-1), done: new Uint8Array(N) }; const { g, from, done } = E.ab, touched = [], Q = mHeap(N * 4, E), push = (i, k) => Q.push(i, k), pop = () => Q.pop();
  const s = Math.round(a[1]) * W + Math.round(a[0]), t = Math.round(b[1]) * W + Math.round(b[0]), tx = Math.round(b[0]), ty = Math.round(b[1]), gm = (o.gmax || MT_ROAD_G) * 0.85;
  g[s] = 0; touched.push(s); push(s, 0);
  while (Q.size()) { if (o.maxCost && Q.top() > o.maxCost) break; const i = pop(); if (done[i]) continue; done[i] = 1; if (i === t) break; const x = i % W, y = (i / W) | 0;
    for (const [dx, dy] of MDIRS) { const X = x + dx, Y = y + dy; if (X < 2 || X > W - 3 || Y < 0 || Y > H - 1) continue; const j = Y * W + X; if (done[j]) continue;
      if (E.blocked[j] && j !== t) continue; const len = Math.hypot(dx, dy), gr = Math.abs(hf[j] - hf[i]) / len; if (gr > gm) continue;
      const c = len * (1 + 3 * (gr / gm) ** 2 + (E.railM[j] ? 25 : 0) + (E.wet[j] ? 30 : 0) + (E.busy[j] ? 6 : 0)), ng = g[i] + c;
      if (ng < g[j]) { if (g[j] === Infinity) touched.push(j); g[j] = ng; from[j] = i; push(j, ng + Math.hypot(X - tx, Y - ty)); } } }
  let res = null; if (from[t] >= 0 || s === t) { const out = []; for (let i = t; i >= 0; i = from[i]) { out.push([i % W, (i / W) | 0]); if (i === s) break; } res = mChaikin(mRdp(out.reverse(), 0.6), 1); }
  for (const i of touched) { g[i] = Infinity; from[i] = -1; done[i] = 0; } return res;
}
function mSteep(E, pts) { const { p, s } = mDense(pts, 1); let w = 0, rock = 0; for (let k = 0; k < p.length; k++) { if (E.rock[E.idx(p[k][0], p[k][1])]) rock++; if (k >= 8) w = Math.max(w, Math.abs(E.hg(p[k][0], p[k][1]) - E.hg(p[k - 8][0], p[k - 8][1])) / (s[k] - s[k - 8] || 1)); } return { w, rock }; }
/* drawing a track into the stretch: its own kind (K.TRACK unless given), the road distance updated, shaded with the ground */
function mTrack(E, pts, w, pal, o = {}) {
  if (!pts || pts.length < 2) return; const { W, H } = E, r = w / 2, dist = new Float32Array(W * H).fill(1e9);
  for (let k = 1; k < pts.length; k++) { const [ax, ay] = pts[k - 1], [bx, by] = pts[k]; for (let y = Math.floor(Math.min(ay, by) - r - 2); y <= Math.max(ay, by) + r + 2; y++) for (let x = Math.floor(Math.min(ax, bx) - r - 2); x <= Math.max(ax, bx) + r + 2; x++) { if (x < 0 || y < 0 || x >= W || y >= H) continue; const d = mSeg(x + 0.5, y + 0.5, ax, ay, bx, by), i = y * W + x; if (d < dist[i]) dist[i] = d; } }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, d = dist[i]; if (d > r + 1 || E.kind[i] === MT_KEEP) continue; if (d < E.rd[i]) E.rd[i] = d;
    if (d > r) { E.put(x, y, o.edge || pal[0], 0.85); continue; } let c = mPick(pal, 0.35 + (E.lit[i] - 0.5) * 0.5 + (mH(x, y, 7) - 0.5) * 0.25, x, y); if (o.ruts && Math.abs(d - r * 0.45) < 0.5) c = pal[0];
    E.put(x, y, c); if (E.shade[i]) E.dim(x, y, 0.62); E.setK(x, y, o.k !== undefined ? o.k : K.TRACK); }
}
/* a graded road's edges: a rock cutting on the side the ground stands above it, a dry-stone retaining wall where it is built out */
function mRoadEdges(E, G, r, o = {}) {
  const { p } = G; for (let k = 2; k < p.length - 2; k += 2) { const [x, y] = p[k], tx = p[k + 2][0] - p[k - 2][0], ty = p[k + 2][1] - p[k - 2][1], tl = Math.hypot(tx, ty) || 1, nx = -ty / tl, ny = tx / tl, hr = G.prof[k];
    for (const sd of [-1, 1]) { const ox = x + nx * sd * (r + 4), oy = y + ny * sd * (r + 4), g0 = G.before ? G.before[E.idx(ox, oy)] : E.hg(ox, oy), dh = g0 - hr;
      if (dh > 2) for (let d = r + 0.5; d <= r + Math.min(4.5, 1 + dh * 0.4); d += 0.5) { const X = x + nx * sd * d, Y = y + ny * sd * d, st = Math.floor(d * 2 + k * 0.2) % 3 === 0; E.put(X, Y, mPick(o.rock || MP.crag, 0.2 + E.litAt(X, Y) * 0.6 + (st ? 0.15 : 0) - (d - r) * 0.04, X | 0, Y | 0)); E.setK(X, Y, K.CLIFF); }
      else if (dh < -2) { const X = x + nx * sd * (r + 1), Y = y + ny * sd * (r + 1); E.put(X, Y, (k & 2) ? MP.stone[4] : MP.stone[3]); E.put(X + nx * sd, Y + ny * sd, MP.stone[1]); E.dim(X + nx * sd * 2 + 1, Y + ny * sd * 2 + 1, 0.6); } } }
}
function mLevel(E, x, y, r, maxS) { if (x < r || y < r + MT_SEAM || x >= E.W - r || y >= E.H - r - MT_SEAM) return false; /* the site's own plane: its tilt at most maxS, no bump more than 2.5 off it */
  const gx = (E.hg(x + r, y) - E.hg(x - r, y)) / (2 * r), gy = (E.hg(x, y + r) - E.hg(x, y - r)) / (2 * r), h0 = E.hg(x, y); if (Math.hypot(gx, gy) > maxS) return false;
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const X = x + dx, Y = y + dy, j = Y * E.W + X; if (Math.abs(E.hf[j] - (h0 + gx * dx + gy * dy)) > 2.5 || E.rd[j] < 3 || E.busy[j] || E.railM[j] || E.rock[j] || E.wet[j] || E.kind[j] === MT_KEEP) return false; } return true; }
function mFlat(E, x, y, r = 4, what = 'a building', maxS = 0.35, far = 40, quiet = false) {
  for (let d = 0; d <= far; d++) for (let k = 0; k < Math.max(1, d * 6); k++) { const a = k / Math.max(1, d * 6) * 6.283, X = Math.round(x + Math.cos(a) * d), Y = Math.round(y + Math.sin(a) * d); if (mLevel(E, X, Y, r, maxS)) { E.claim(X, Y, r + 1); return [X, Y]; } }
  if (!quiet) E.issues.push('no level ground for ' + what + ' near ' + Math.round(x) + ',' + Math.round(y)); return null;
}
function mTree(E, x, y, r, pal, o = {}) {
  for (let dy = -r - 1; dy <= r + 1; dy++) for (let dx = -r - 1; dx <= r + 1; dx++) if (Math.hypot(dx, dy) < r + 0.3) E.dim(x + dx + 2, y + dy + 2, 0.55);
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const d = o.con ? Math.abs(dx) + Math.abs(dy) * 0.9 + (mH(x + dx, y + dy, 5) - 0.5) * 0.9 : Math.hypot(dx, dy) + (mH(x + dx, y + dy, 5) - 0.5) * 0.8; if (d > r + 0.2) continue;
    let c = mPick(pal, 0.55 + (-dx - dy) / (2 * r + 1) * 0.5 - d / r * 0.2, x + dx, y + dy); if (o.snow && mH(x + dx, y + dy, 9) < 0.35 && (-dx - dy) >= 0) c = MP.snow[4]; E.put(x + dx, y + dy, c); if (o.k !== undefined) E.setK(x + dx, y + dy, o.k); }
}
function mScatter(E, step, seed, prob, draw, keep = 3) {
  for (let gy = -step; gy < E.H + step; gy += step) for (let gx = -step; gx < E.W + step; gx += step) { const x = Math.round(gx + mH(gx, gy, seed) * step), y = Math.round(gy + mH(gx, gy, seed + 1) * step);
    if (x < 0 || y < (MT_SEAM >> 1) || x >= E.W || y >= E.H - (MT_SEAM >> 1)) continue; const i = y * E.W + x; if (!E.free(x, y, keep) || E.rock[i] || E.kind[i] === MT_KEEP) continue; const p = prob(x, y); if (p > 0 && mH(gx, gy, seed + 2) < p) draw(x, y, mH(gx, gy, seed + 3)); }
}
function mHouse(E, x, y, w, l, ang, pal, o = {}) {
  const ca = Math.cos(ang), sa = Math.sin(ang), R = Math.ceil(Math.hypot(w, l) / 2) + 3;
  const inside = (px, py) => { const u = (px - x) * ca + (py - y) * sa, v = -(px - x) * sa + (py - y) * ca; return Math.abs(u) <= l / 2 && Math.abs(v) <= w / 2 ? [u, v] : null; };
  for (let py = y - R; py <= y + R; py++) for (let px = x - R; px <= x + R; px++) if (inside(px - 2, py - 2) && !inside(px, py)) E.dim(px, py, 0.55);
  for (let py = y - R; py <= y + R; py++) for (let px = x - R; px <= x + R; px++) { const q = inside(px, py); if (!q) continue; const [u, v] = q, edge = Math.abs(u) > l / 2 - 1 || Math.abs(v) > w / 2 - 1;
    if (px >= 0 && py >= 0 && px < E.W && py < E.H) E.busy[py * E.W + px] = 1;
    const sideLit = (v * ca < 0 ? 1 : -1), t = o.flat ? 0.5 + mH(px, py, 1) * 0.15 : (Math.abs(v) < 0.6 ? 0.9 : sideLit > 0 ? 0.62 : 0.3);
    E.put(px, py, edge ? pal[0] : mPick(pal, t, px, py)); E.setK(px, py, o.k !== undefined ? o.k : K.AROOF); }
}
const mRing = (E, x, y, r, c) => { for (let a = 0; a < 6.3; a += 0.25) E.put(x + Math.cos(a) * r, y + Math.sin(a) * r, c); };
/* a flak emplacement (a sandbag ring, a twin gun, a ready-ammunition niche) and its slot in the plan */
function mFlakAt(E, x, y, o = {}) {
  const bags = o.bags || MP.bag, floor = o.floor || [54, 46, 34];
  for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) if (Math.hypot(dx, dy) <= 5.2) E.dim(x + dx + 2, y + dy + 2, 0.6);
  for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) { const d = Math.hypot(dx, dy); if (d > 5.2) continue;
    if (d > 3.6) E.put(x + dx, y + dy, o.snow && mH(x + dx, y + dy, 171) < 0.45 ? MP.snow[4] : mPick(bags, 0.35 + ((dx * 3 + dy * 5) & 2 ? 0.25 : 0) + (-dx - dy) * 0.04, x + dx, y + dy)); else E.put(x + dx, y + dy, floor); E.setK(x + dx, y + dy, K.BERM); } /* (game type 'mud', as a trench; not K.TRENCH, the forest's own trench lines) */
  const a = -Math.PI / 2 + (mH(x, y, 172) - 0.5) * 1.6, ca = Math.cos(a), sa = Math.sin(a);
  for (let k = 0; k <= 6; k++) for (const off of [-0.8, 0.8]) E.put(x + ca * k - sa * off, y + sa * k + ca * off, k > 5 ? [20, 20, 22] : [44, 46, 50]);
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) E.put(x + dx, y + dy, dx + dy < 0 ? [92, 96, 100] : [58, 60, 64]);
  E.flak.push([x, y]); E.claim(x, y, 7);
}
/* how far every pixel is from a road over passable ground (no rock, no step steeper than the road grade): one flood from every road pixel; a track back to the road
   is the flood's own path (E.reach.from) */
function mReach(E, gm = MT_ROAD_G) {
  const { W, H, hf } = E, N = W * H, d = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), Q = mHeap(N * 4, E), push = (i, k) => Q.push(i, k);
  for (let i = 0; i < N; i++) if ((E.rd[i] < 1.5 && !E.railM[i]) || (!E.railM[i] && ((i % W > 0 && E.railM[i - 1]) || (i % W < W - 1 && E.railM[i + 1])))) { d[i] = 0; push(i, 0); } /* (from the roads, and from beside the rail: a gun is supplied along the line too) */
  while (Q.size()) { const k0 = Q.top(), i = Q.pop(); if (k0 > d[i]) continue; if (k0 > (E.reachMax || 80)) break; const x = i % W, y = (i / W) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const X = x + dx, Y = y + dy; if (X < 2 || Y < 0 || X > W - 3 || Y >= H) continue; const j = Y * W + X; if (E.blocked[j] || E.wet[j] || E.railM[j]) continue;
      const len = dx && dy ? 1.414 : 1, gr = Math.abs(hf[j] - hf[i]) / len; if (gr > gm * 0.85) continue; const nd = d[i] + len * (1 + (E.busy[j] ? 4 : 0)); if (nd < d[j]) { d[j] = nd; from[j] = i; push(j, nd); } } }
  return { d, from, path(i) { const out = []; for (let k = i, n = 0; k >= 0 && n < 400; k = from[k], n++) out.push([k % W, (k / W) | 0]); return out.length > 1 ? mChaikin(mRdp(out, 0.6), 1) : null; } };
}
function mRoadDist(E) { const { W, H } = E, d = new Float32Array(W * H).fill(1e9), nx = new Int16Array(W * H), ny = new Int16Array(W * H);
  for (let i = 0; i < W * H; i++) if (E.rd[i] < 1.5 || E.kind[i] === MT_KEEP) { d[i] = 0; nx[i] = i % W; ny[i] = (i / W) | 0; }
  const pass = (y0, y1, dy, x0, x1, dx) => { for (let y = y0; y !== y1; y += dy) for (let x = x0; x !== x1; x += dx) { const i = y * W + x; for (const [ox, oy] of [[-dx, 0], [0, -dy], [-dx, -dy], [dx, -dy]]) { const X = x + ox, Y = y + oy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const j = Y * W + X; if (d[j] >= 1e9) continue; const nd = Math.hypot(x - nx[j], y - ny[j]); if (nd < d[i]) { d[i] = nd; nx[i] = nx[j]; ny[i] = ny[j]; } } } };
  pass(0, H, 1, 0, W, 1); pass(H - 1, -1, -1, W - 1, -1, -1); pass(0, H, 1, W - 1, -1, -1); pass(H - 1, -1, -1, 0, W, 1); return { d, nx, ny }; }
/* flak by rule: level ground, not on a road, rail, building, rock or water; scored by how far it stands above its surroundings and how close it is to what it
   defends; reached by a track from a road; MT_FLAK_GAP apart. Fewer than asked is fine; none at all is reported. */
function mFlak(E, n, poi, o = {}) {
  const { W, H } = E, RD = o.reach || mReach(E), maxS = o.maxS || 0.35, cand = []; /* (o.reach: a flood already made, shared) */
  for (let y = 10; y < H - 10; y += 3) for (let x = 8; x < W - 8; x += 3) { const i = y * W + x; if (!(RD.d[i] <= 60) || !mLevel(E, x, y, 5, maxS)) continue;
    let ring = 0; for (let k = 0; k < 8; k++) ring += E.hg(x + Math.cos(k * 0.785) * 16, y + Math.sin(k * 0.785) * 16); const prom = E.hg(x, y) - ring / 8;
    const dp = poi.length ? Math.min(...poi.map(p => Math.hypot(x - p[0], y - p[1]))) : 60; cand.push([prom * 1.5 + 25 * Math.exp(-dp / 35) - RD.d[i] * 0.15 + (o.score ? o.score(x, y) : 0), x, y]); }
  cand.sort((a, b) => b[0] - a[0]); let placed = 0;
  for (const [, x, y] of cand) { if (placed >= n) break; if (E.flak.some(g => Math.hypot(g[0] - x, g[1] - y) < MT_FLAK_GAP) || !mLevel(E, x, y, 5, maxS)) continue;
    const i = y * W + x; if (RD.d[i] > 7) { const tr = RD.path(i); if (!tr) continue; mTrack(E, tr, 2.5, o.track || MP.dirt); }
    mFlakAt(E, x, y, o); placed++; }
  if (!placed && n) E.issues.push('no sensible flak position'); return placed;
}
/* a hilltop castle laid out from the ground: the curtain wall on a contour just below the summit, the keep on the side where the hill stays highest (never the
   gate's side) behind a neck ditch, the hall and chapel against the wall inside, the gate facing the approach with an outer bailey on the next contour down;
   intact (a town castle: wings all round a paved court, a garden in the bailey) or a ruin (a roofless hall, collapsed stretches of wall) */
function mCastlePlan(E, top, toward, o = {}) {
  const hT = E.hg(top[0], top[1]), N = 72, ang = k => k / N * 6.2832, dir = a => [Math.cos(a), Math.sin(a)];
  const contour = (lv, cap) => { let r = []; for (let k = 0; k < N; k++) { const [c, s] = dir(ang(k)); let d = 2; while (d < cap && E.hg(top[0] + c * d, top[1] + s * d) >= lv) d += 0.5; r.push(Math.min(d, cap)); }
    for (let it = 0; it < 3; it++) r = r.map((v, k) => (r[(k + N - 1) % N] + 2 * v + r[(k + 1) % N]) / 4); return r; };
  const r = contour(hT - (o.drop || 2.2), o.max || 20).map(v => clamp(v, o.min || 12, o.max || 20)), at = (rr, a) => rr[((Math.round(a / 6.2832 * N) % N) + N) % N];
  const gateA = Math.atan2(toward[1] - top[1], toward[0] - top[0]);
  let threatA = gateA + Math.PI, best = -1e9; for (let k = 0; k < N; k++) { if (Math.abs(Math.atan2(Math.sin(ang(k) - gateA), Math.cos(ang(k) - gateA))) < 1.8) continue; const [c, s] = dir(ang(k)), h = E.hg(top[0] + c * (r[k] + 16), top[1] + s * (r[k] + 16)); if (h > best) { best = h; threatA = ang(k); } }
  const bl = o.bailey || [8, 13], ro = contour(hT - (o.drop || 2.2) - 4, 40).map((v, k) => clamp(v, r[k] + bl[0], r[k] + bl[1]));
  const pt = (rr, a, off = 0) => { const [c, s] = dir(a), d = (typeof rr === 'number' ? rr : at(rr, a)) + off; return [top[0] + c * d, top[1] + s * d]; };
  return { top, r, ro, threatA, gateA, pt, at, inner: Array.from({ length: N }, (_, k) => pt(r, ang(k))), outerGate: pt(ro, gateA), approach: [pt(ro, gateA + 0.9, 9), pt(ro, gateA, 7)] };
}
function mCastle(E, C, o = {}) {
  const st = MP.stone, slate = MP.slate, [tx, ty] = C.top, ad = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const far = avoid => { let bA = 0, bD = -1; for (let a = 0; a < 6.28; a += 0.05) { const d = Math.min(...avoid.map(q => ad(a, q))); if (d > bD) { bD = d; bA = a; } } return bA; };
  const wall = (pts, closed, gaps = []) => { const q = closed ? pts.concat([pts[0]]) : pts, gap = (x, y) => gaps.some(g => Math.hypot(x - g[0], y - g[1]) < 3);
    for (let k = 1; k < q.length; k++) { const [ax, ay] = q[k - 1], [bx, by] = q[k], n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2); for (let j = 0; j <= n; j++) { const x = lerp(ax, bx, j / n), y = lerp(ay, by, j / n); if (gap(x, y)) { if (mH(x | 0, y | 0, 150) < 0.4) E.put(x, y, st[2]); continue; } E.dim(x + 1, y + 1, 0.72); E.dim(x + 2, y + 2, 0.82); } }
    for (let k = 1; k < q.length; k++) { const [ax, ay] = q[k - 1], [bx, by] = q[k], n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2), nx = -(by - ay), ny = bx - ax, nl = Math.hypot(nx, ny) || 1;
      for (let j = 0; j <= n; j++) { const x = lerp(ax, bx, j / n), y = lerp(ay, by, j / n); if (gap(x, y)) continue; E.put(x, y, mPick(st, 0.75 + (mH(x | 0, y | 0, 151) - 0.5) * 0.3, x | 0, y | 0)); E.put(x + nx / nl, y + ny / nl, st[1]); E.setK(x, y, K.CLIFF); E.setK(x + nx / nl, y + ny / nl, K.CLIFF); } } };
  const tower = (x, y, rad, roof) => { for (let dy = -rad - 2; dy <= rad + 2; dy++) for (let dx = -rad - 2; dx <= rad + 2; dx++) if (Math.hypot(dx, dy) <= rad) E.dim(x + dx + 2, y + dy + 2, 0.55);
    for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) { const d = Math.hypot(dx, dy); if (d > rad + 0.3) continue; const rim = d > rad - 1.2, cren = rim && (Math.round(Math.atan2(dy, dx) * 3) & 1);
      E.put(x + dx, y + dy, roof ? (d > rad - 0.7 ? roof[0] : mPick(roof, 0.75 - (dx + dy) / (4 * rad), x + dx, y + dy)) : rim ? (cren ? st[4] : st[2]) : mPick(st, 0.35 + (-dx - dy) / (4 * rad), x + dx, y + dy)); E.setK(x + dx, y + dy, K.AROOF); } };
  const a0 = C.gateA - 0.75, a1 = C.gateA + 0.75, ob = [C.pt(C.r, a0)]; for (let a = a0; a <= a1 + 1e-6; a += 0.1) ob.push(C.pt(C.ro, a)); ob.push(C.pt(C.r, a1));
  const obPoly = ob.concat(Array.from({ length: 16 }, (_, k) => C.pt(C.r, a1 - (a1 - a0) * k / 15)));
  for (let y = ty - 50; y <= ty + 50; y++) for (let x = tx - 50; x <= tx + 50; x++) { if (x < 0 || y < 0 || x >= E.W || y >= E.H) continue;
    if (mInPoly(x, y, C.inner)) { const pth = mSeg(x, y, ...C.pt(C.r, C.gateA), ...C.pt(C.r, C.threatA, -6)) < 1.6; E.put(x, y, o.intact ? mPick(st, 0.62 + ((x + y) & 1 ? 0.06 : -0.06) + (mH(x, y, 153) - 0.5) * 0.1, x, y) : pth ? mPick(MP.dirt, 0.6, x, y) : mPick(MP.grassT, 0.45 + (mH(x, y, 153) - 0.5) * 0.25, x, y)); E.busy[y * E.W + x] = 1; E.setK(x, y, o.intact ? K.PLAZA : K.MEADOW); }
    else if (mInPoly(x, y, obPoly)) { const u = (x - tx) * Math.cos(C.gateA) + (y - ty) * Math.sin(C.gateA), v = -(x - tx) * Math.sin(C.gateA) + (y - ty) * Math.cos(C.gateA), gp = o.intact && ((u % 6 + 6) % 6 < 1.2 || Math.abs(v) < 1);
      E.put(x, y, gp ? mPick(MP.quarry, 0.7, x, y) : o.intact ? mPick(MP.grassT, 0.35 + ((x ^ y) & 1) * 0.12, x, y) : mPick(MP.grassT, 0.55 + (mH(x, y, 154) - 0.5) * 0.3, x, y)); E.busy[y * E.W + x] = 1; E.setK(x, y, K.PARK); } }
  for (let a = C.threatA - 0.6; a <= C.threatA + 0.6; a += 0.01) for (let d = 6; d <= 12; d++) { const [x, y] = C.pt(C.r, a, d), e = Math.abs(d - 9); E.put(x, y, e > 2 ? st[1] : mPick(MP.soil, 0.2 + (a - C.threatA + 0.6) * 0.2, x | 0, y | 0)); if (e <= 1) E.dim(x, y, 0.7); E.claim(Math.round(x), Math.round(y), 0); E.setK(x, y, K.DITCH); }
  const gapA = o.intact ? [] : [C.threatA + 2.1, C.threatA - 2.4].map(a => C.pt(C.r, a));
  wall(C.inner, true, gapA.concat([C.pt(C.r, C.gateA)])); wall(ob, false, [C.outerGate]);
  for (const g of gapA) for (let k = 0; k < 10; k++) E.put(g[0] + (mH(k, 1, 155) - 0.5) * 7, g[1] + (mH(k, 2, 155) - 0.5) * 7, st[mH(k, 3, 155) < 0.5 ? 1 : 3]);
  const palA = far([C.gateA, C.threatA, C.gateA + 0.75, C.gateA - 0.75]), chA = far([C.gateA, C.threatA, palA]), inward = (a, d) => C.pt(C.r, a, -d), pal = inward(palA, 5), pa = palA + Math.PI / 2;
  if (o.intact) { const ranges = []; for (let k = 0; k < 9; k++) { const a = palA + k * 0.7; if (ad(a, C.gateA) < 0.5 || ad(a, C.threatA) < 0.55) continue; ranges.push(a); }
    ranges.forEach((a, k) => { const rr = C.at(C.r, a), q = C.pt(C.r, a, -5), len = Math.max(8, Math.min(17, (rr - 5) * 0.62)) * (k === 0 ? 1.1 : 1); mHouse(E, Math.round(q[0]), Math.round(q[1]), k === 1 ? 6 : 8, Math.round(k === 1 ? len * 0.7 : len), a + Math.PI / 2, k <= 1 ? slate : k % 2 ? MP.roofs : MP.roofs2); }); }
  else { const [x, y] = pal, ca = Math.cos(pa), sa = Math.sin(pa); for (let v = -3; v <= 3; v++) for (let u = -7; u <= 7; u++) { const X = Math.round(x + u * ca - v * sa), Y = Math.round(y + u * sa + v * ca), edge = Math.abs(u) === 7 || Math.abs(v) === 3; if (edge) { E.dim(X + 1, Y + 1, 0.55); E.dim(X + 2, Y + 2, 0.75); } }
    for (let v = -3; v <= 3; v++) for (let u = -7; u <= 7; u++) { const X = Math.round(x + u * ca - v * sa), Y = Math.round(y + u * sa + v * ca), edge = Math.abs(u) === 7 || Math.abs(v) === 3, part = u === 1 && Math.abs(v) < 3; E.put(X, Y, edge || part ? st[(u + v) & 1 ? 4 : 3] : mH(X, Y, 156) < 0.35 ? st[1] : MP.grassT[0]); if (edge || part) E.setK(X, Y, K.RUBBLE); }
    const chp = inward(chA, 5); mHouse(E, Math.round(chp[0]), Math.round(chp[1]), 5, 8, chA + Math.PI / 2, slate); }
  const well = [tx + Math.cos(C.gateA + 0.6) * 6, ty + Math.sin(C.gateA + 0.6) * 6]; mRing(E, well[0], well[1], 1.6, st[3]); E.put(well[0], well[1], [10, 20, 26]);
  const keep = inward(C.threatA, 4); tower(Math.round(keep[0]), Math.round(keep[1]), 5, o.intact ? slate : null);
  for (const a of [C.gateA + 0.55, C.gateA + 0.9]) { const q = C.pt(C.ro, a, -5); mHouse(E, Math.round(q[0]), Math.round(q[1]), 4, 7, a + Math.PI / 2, MP.roofs); }
  const gt = C.pt(C.r, C.gateA); { const ca = Math.cos(C.gateA), sa = Math.sin(C.gateA); for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) E.dim(Math.round(gt[0] + u * ca - v * sa) + 2, Math.round(gt[1] + u * sa + v * ca) + 2, 0.6);
    for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) { const X = Math.round(gt[0] + u * ca - v * sa), Y = Math.round(gt[1] + u * sa + v * ca); E.put(X, Y, Math.abs(v) <= 1 ? [24, 20, 16] : mPick(st, 0.55 + (u + v) * 0.04, X, Y)); E.setK(X, Y, Math.abs(v) <= 1 ? K.PLAZA : K.AROOF); } }
  for (const a of [a0, a1]) { const [x, y] = C.pt(C.ro, a); tower(Math.round(x), Math.round(y), 3, o.intact ? MP.roofs : null); }
  { const [x, y] = C.outerGate; for (let k = -2; k <= 2; k++) { E.put(x - Math.sin(C.gateA) * k, y + Math.cos(C.gateA) * k, [30, 24, 18]); E.setK(x - Math.sin(C.gateA) * k, y + Math.cos(C.gateA) * k, K.PLAZA); } }
  return { keep, courtyard: [Math.round(tx), Math.round(ty)], garden: C.pt(C.ro, C.gateA - 0.45, -7).map(Math.round) };
}
/* The recipes, one per climate and kind. Shapes are in nominal rows (Y 0..448, the stretch's top to bottom) and scale with its length; noise takes the
   stretch's own offset (c.so). c: the stretch (H, Y(ys) nominal row, ys(Y) back, so, railX, xIn/xOut and road(Y) the main road's straight line, free(r) the x
   with the most room from both lines, clear(x, r) whether a feature of half-width r at x keeps off both). Each gives height(x, Y), mat(x, ys, Y, h, s, l),
   optionally kind(x, ys, Y, h) and over(E, c) for what stands on the ground; z, sun and cliff tune the light and what counts as rock. */
const mBell = Y => mSS(0, 90, Y) * mSS(448, 358, Y); /* (every relief falls to the plain at both ends of the stretch: no rock face at a join) */
const MT_RECIPES = {
  desert: {
    cliff: c => { const so = c.so, gx = (c.xIn + c.xOut) / 2, esc = (x, y) => 250 + Math.sin(x * 0.03 + so) * 24 + (mF(x * 0.03, y * 0.03, 11 + so) - 0.5) * 50;
      const bx = c.free(26), b2 = clamp(bx + (bx < 112 ? 64 : -64), 24, 200), bt = [[bx, 330, 22], [b2, 392, 14]].filter(b => c.clear(b[0], b[2] + 10));
      const gul = (x, y) => Math.exp(-(((x - gx - Math.sin(y * 0.02) * 6) / 19) ** 2)), but = (x, y, b) => mSS(b[2] + 4, b[2] - 4, Math.hypot(x - b[0], (y - b[1]) * 1.2) + (mF(x * 0.08, y * 0.08, 13 + so) - 0.5) * 16);
      return { height(x, y) { const e = esc(x, y), dip = mSS(-10 + (mF(x * 0.03, 7, 15 + so) - 0.5) * 60, 130, y); let t = mTerr(56 * mSS(e + 30, e - 30, y), 28, 0.32) * dip; t = lerp(t, 56 * mSS(e + 150, e - 150, y) * dip, gul(x, y));
          for (const b of bt) t = Math.max(t, mTerr(46 * but(x, y, b), 23, 0.32)); return t * mSS(448, 400, y) + mF(x * 0.05, y * 0.05, 14 + so) * 3; },
        mat(x, ys, y, h, s, l) { const ri = Math.floor(h / 4 + mF(x * 0.1, y * 0.1, 3 + so) * 2);
          if (s > 2.2) return mPick(MP.rockD, 0.15 + l * 0.75 + (ri % 3 === 0 ? -0.12 : 0.04), x, ys);
          if (s > 0.55) return mPick(MP.rockD, 0.35 + l * 0.5 + (mH(x, ys, 4) - 0.5) * 0.5, x, ys);
          if (h > 22) return mPick(MP.hamada, 0.35 + l * 0.4 + (mH(x, ys, 6) < 0.06 ? -0.3 : 0) + (mF(x * 0.06, y * 0.06, 8 + so) - 0.5) * 0.4, x, ys);
          const rip = Math.sin((x * 0.5 + y * 0.18) + mF(x * 0.05, y * 0.05, 9 + so) * 8) * 0.08; return mPick(MP.dune, 0.45 + rip + (l - 0.5) * 0.5 + (mF(x * 0.02, y * 0.04, 10 + so) - 0.5) * 0.3, x, ys); },
        over(E) { mFlak(E, 3, [[gx, c.ys(150)], [c.railX ? c.railX[c.ys(250)] : gx, c.ys(255)]], { bags: MP.dune, floor: [96, 72, 44] });
          mScatter(E, 14, 21 + so, (x, y) => E.hg(x, y) < 4 && E.slAt(x, y) < 0.3 ? 0.18 : 0, (x, y) => mTree(E, x, y, 1, MP.scrub)); } }; },
    incline: c => { const so = c.so, rl = y => 30 + y * 0.36 + Math.sin(y * 0.02 + so) * 18, gx = (c.xIn + c.xOut) / 2; let yc = 224; { let bd = 1e9; for (let y = 120; y < 330; y++) { const d = Math.abs(rl(y) - gx); if (d < bd) { bd = d; yc = y; } } } /* (the saddle where the main road crosses the ridge) */
      return { z: 1.6, cliff: 2.5,
        height(x, y) { const d = x - rl(y), col = mSS(70, 0, Math.abs(y - yc)) * 34; return (Math.max(0, 80 * Math.exp(-((d / 56) ** 2)) - col) + 36 * mR(x * 0.022, y * 0.022, 31 + so) * Math.exp(-((d / 70) ** 2))) * mBell(y) + mF(x * 0.06, y * 0.06, 33 + so) * 4; },
        mat(x, ys, y, h, s, l) { const sand = 22 + mF(x * 0.03, y * 0.03, 34 + so) * 26 + lerp(8, -6, mSS(70, 150, x));
          if (h < sand) { const rip = Math.sin(x * 0.55 - y * 0.25 + mF(x * 0.05, y * 0.05, 35 + so) * 7) * 0.08; return mPick(MP.dune, 0.45 + rip + (l - 0.5) * 0.9, x, ys); }
          return mPick(MP.rockD, 0.22 + l * 0.75 + (mR(x * 0.09, y * 0.09, 36 + so) - 0.5) * 0.25 + (mH(x, ys, 37) - 0.5) * 0.12, x, ys); },
        over(E) { const top = c.road.reduce((m, p) => E.hg(p[0], p[1]) > E.hg(m[0], m[1]) ? p : m, c.road[0]), got = [];
          for (const [dx, dy] of [[16, 8], [-16, -8], [-16, 8], [16, -8], [0, 20], [0, -20]]) { if (got.length === 2) break; const q = mFlat(E, top[0] + dx, top[1] + dy, 3, 'a sangar', 0.8, 30, true); if (q) got.push(q); }
          for (const [x, y] of got) { mRing(E, x, y, 6, MP.stone[3]); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) E.put(x + a, y + b, MP.stone[1]); }
          mFlak(E, 2, [top], { bags: MP.dune, floor: [96, 72, 44], maxS: 0.6 });
          mScatter(E, 11, 41 + so, (x, y) => E.rsAt(x, y) > 0.55 && E.rsAt(x, y) < 1.3 ? 0.25 : 0, (x, y) => { for (let k = 0; k < 4; k++) E.put(x + k * 0.3, y - k, MP.rockD[1], 0.6); }); } }; } },
  forest: {
    cliff: c => { const so = c.so, band = x => 228 + Math.sin(x * 0.035 + so) * 16 + (mF(x * 0.05, 0, 51 + so) - 0.5) * 30, gx = (c.xIn + c.xOut) / 2, b0 = band(gx);
      const ncx = y => gx + Math.sin(y * 0.05) * 3, notch = (x, y) => mSS(29 + (mF(x * 0.1, y * 0.1, 59 + so) - 0.5) * 4, 25, Math.abs(x - ncx(y))); /* (the ravine the main road climbs, sheer granite on both sides) */
      const sx = c.free(16), strm = y => sx + Math.sin(y * 0.03 + so) * 8, wet = (x, y) => (y > 70 && y < band(strm(y)) + 30 && Math.abs(x - strm(y)) < 2.5) || Math.hypot(x - strm(y), (y - band(strm(y)) - 34) * 1.5) < 9;
      const bandH = (x, y) => { const b = band(x); return (22 * mSS(b + 10, b - 4, y) + 16 * mSS(b - 40, b - 56, y)) * mSS(-10, 110, y); }, floor = y => 38 * mSS(b0 + 26, b0 - 72, y) * mSS(-10, 110, y);
      return { sun: 0.9, wet,
        height(x, y) { let t = lerp(bandH(x, y), floor(y), notch(x, y)) + 10 * mBell(y); t -= 3 * mSS(6, 1, Math.abs(x - strm(y))) * mSS(60, 80, y); return t + mF(x * 0.06, y * 0.06, 52 + so) * 3; },
        mat(x, ys, y, h, s, l) { const b = band(x), n = notch(x, y);
          if (wet(x, y)) return mPick(MP.water, 0.45 + l * 0.3 + (mH(x, ys, 3) - 0.5) * 0.3, x, ys);
          if (s > 1.3) { const st = Math.floor((x * 0.3 + h * 0.6 + mF(x * 0.12, y * 0.12, 53 + so) * 4)) % 4 === 0; return mPick(MP.crag, 0.1 + l * 0.8 + (st ? 0.12 : 0), x, ys); }
          if (n > 0.5 && y > b0 - 90 && y < b0 + 50) return mH(x >> 1, ys >> 1, 61) < 0.45 ? mPick(MP.crag, 0.4 + l * 0.4 + (mH(x, ys, 62) - 0.5) * 0.4, x, ys) : mPick(MP.fgrass, 0.25 + l * 0.5, x, ys);
          if (y > b && y < b + 20 + mF(x * 0.1, 0, 54 + so) * 14 && n < 0.5) return mPick(MP.crag, 0.45 + (mH(x, ys, 55) - 0.5) * 0.6, x, ys);
          if (y < b && y > b - 12 - mF(x * 0.1, 1, 56 + so) * 10 && n < 0.5) return mPick(MP.heath, 0.3 + mH(x, ys, 57) * 0.6, x, ys);
          return mPick(MP.fgrass, 0.3 + l * 0.5 + (mF(x * 0.08, y * 0.08, 58 + so) - 0.5) * 0.3, x, ys); },
        over(E) { for (let ys = 0; ys < c.H; ys++) { const y = c.Y(ys), x = strm(y), b = band(x); if (y >= b - 4 && y < b + 26) for (let dx = -3; dx <= 3; dx++) E.put(x + dx, ys, mH(x + dx, ys, 60) < 0.6 ? MP.water[5] : MP.water[3], 0.9); }
          mFlak(E, 2, [[c.railX ? c.railX[c.ys(b0)] : gx, c.ys(b0)], [sx, c.ys(band(sx))]], {});
          mScatter(E, 4, 63 + so, (x, ys) => { const y = c.Y(ys), n = notch(x, y); return n > 0.3 && y > b0 - 95 && y < b0 + 60 && E.rsAt(x, ys) < 1.2 ? 0.28 : 0; }, (x, y, r) => { const R = r < 0.6 ? 1 : 2; for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) if (dx * dx + dy * dy <= R * R + 0.5) E.dim(x + dx + 1, y + dy + 1, 0.6); for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) if (dx * dx + dy * dy <= R * R + 0.5) E.put(x + dx, y + dy, mPick(MP.crag, 0.55 - (dy + dx) * 0.12, x + dx, y + dy)); }, 4);
          mScatter(E, 5, 62 + so, (x, ys) => { const y = c.Y(ys), yb = band(x), n = notch(x, y); if (E.rsAt(x, ys) > 0.8 || wet(x, y) || Math.abs(x - strm(y)) < 5) return 0; if (n > 0.3 && y > b0 - 95 && y < b0 + 50) return 0.15; if (n < 0.5 && ((y > yb && y < yb + 30) || (y < yb && y > yb - 16))) return 0; return 0.92; }, (x, y, r) => mTree(E, x, y, r < 0.5 ? 2 : 3, MP.ftree, { con: true, k: K.WOOD }), 4); } }; },
    incline: c => { const so = c.so, hx = c.free(60), hy = 210, d0 = (x, y) => Math.hypot((x - hx) * 0.9, (y - hy) * 0.7), bx = clamp(hx + (hx < 112 ? 60 : -60), 30, 194);
      return { z: 1.8, cliff: 2.5,
        height(x, y) { const d = d0(x, y); return (70 * Math.exp(-((d / 110) ** 2)) + 26 * Math.exp(-((Math.hypot(x - bx, y - 330) / 50) ** 2)) + mR(x * 0.03, y * 0.03, 71 + so) * 18 * Math.exp(-((d / 140) ** 2))) * mBell(y) + mF(x * 0.05, y * 0.05, 72 + so) * 4; },
        mat(x, ys, y, h, s, l) { if (h > 62 + mF(x * 0.1, y * 0.1, 73 + so) * 10) return mPick(MP.crag, 0.25 + l * 0.7 + (mH(x, ys, 74) - 0.5) * 0.25, x, ys);
          if (h > 54 && mH(x, ys, 79) < 0.45) return mPick(MP.fgrass, 0.3 + l * 0.5, x, ys); if (mF(x * 0.02, y * 0.02, 76 + so) > 0.66 && h < 46) return mPick(MP.heath.slice(0, 3), 0.35 + l * 0.4 + (mH(x, ys, 77) - 0.5) * 0.5, x, ys);
          if (h > 54) return mPick(MP.heath.slice(0, 3), 0.2 + l * 0.6 + mH(x, ys, 75) * 0.3, x, ys); return mPick(MP.fgrass, 0.2 + l * 0.7, x, ys); },
        over(E) { let top = [0, 0]; for (let y = 0; y < c.H; y += 2) for (let x = 0; x < c.W; x += 2) if (E.hg(x, y) > E.hg(top[0], top[1])) top = [x, y];
          const look = mFlat(E, top[0], top[1], 3, 'the lookout', 0.5); if (look) { E.reachMax = 400; const RD = mReach(E, MT_ROAD_G); E.reachMax = 0; const i0 = E.idx(look[0] + 5, look[1] + 4), tr = RD.d[i0] < 400 ? RD.path(i0) : null; if (tr) mTrack(E, tr, 4, MP.dirt, { ruts: true }); else E.issues.push('no logging road to the lookout');
            const [x, y] = look; for (let dx = -3; dx <= 3; dx++) for (let dy = -3; dy <= 3; dy++) E.dim(x + dx + 3, y + dy + 3, 0.5); for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) { E.put(x + dx, y + dy, (dx + dy) & 1 ? [90, 64, 40] : [124, 92, 56]); E.setK(x + dx, y + dy, K.AROOF); } }
          mFlak(E, 2, look ? [look] : [], { maxS: 0.45 });
          mScatter(E, 5, 78 + so, (x, y) => { const h = E.hg(x, y); if (h > 60) return 0; if (mF(x * 0.02, c.Y(y) * 0.02, 76 + so) > 0.66 && h < 46) return 0.05; return clamp(1.05 - h / 60, 0.12, 0.95); }, (x, y, r) => mTree(E, x, y, E.hg(x, y) > 42 ? 1 : r < 0.4 ? 2 : 3, MP.ftree, { con: true, k: K.WOOD }), 4);
          mScatter(E, 4, 81 + so, (x, y) => E.rsAt(x, y) > 0.7 && E.hg(x, y) > 38 && E.litAt(x, y) < 0.42 ? 0.4 : 0, (x, y) => { for (let k = 0; k < 5; k++) E.put(x - k * 0.2, y + k, MP.crag[6 + (k & 1)], 0.5); }); } }; } },
  winter: {
    cliff: c => { const so = c.so, gside = c.free(40) < 112 ? -1 : 1, rx = y => 112 - gside * 70 + gside * y * 0.3 + Math.sin(y * 0.016 + so) * 18; /* (the arête slants across the strip; the glacier comes down on the side with room) */
      const gx = y => 112 + gside * 60 + Math.sin(y * 0.018 + 0.6 + so) * 10, gw = y => (30 - (y - 130) * 0.045) * (1 + (mF(0, y * 0.03, 88 + so) - 0.5) * 0.3);
      const onG = (x, y) => { if (y < 110) return -1; const w = gw(y), dy = Math.max(0, y - 380 + w * 0.8) / (w * 0.8); return Math.abs(x - gx(y)) / w + dy * dy * 0.9 + Math.max(0, (160 - y) / 40); };
      return { z: 1.3, ice: (x, y) => { const e = onG(x, y); return e >= 0 && e < 1; },
        height(x, y) { const d = Math.abs(x - rx(y)); let t = 120 * Math.exp(-(((y - 210) / 150) ** 2)) - d * (0.9 + mR(x * 0.03, y * 0.03, 81 + so) * 0.7); t = Math.max(t, 6 + mF(x * 0.03, y * 0.03, 82 + so) * 8) + mR(x * 0.08, y * 0.08, 83 + so) * 6; const e = onG(x, y); if (e >= 0) t -= 5 * mSS(1.3, 0.4, e); return t * mBell(y); },
        mat(x, ys, y, h, s, l) { const e = onG(x, y);
          if (e >= 0 && e < 1) { const u = x - gx(y), v = y + u * u * 0.012, w = gw(y), cr = (v / 8 - Math.floor(v / 8)) < 0.16 && Math.abs(u) < w * 0.75 && mH(Math.floor(u / 3), Math.floor(v / 8), 84) < 0.55, med = Math.abs(u - 4 - Math.sin(y * 0.05) * 2) < 1.2 && mH(x, ys, 89) < 0.7;
            if (med) return mPick(MP.wrock, 0.3 + mH(x, ys, 90) * 0.4, x, ys); const bare = mSS(250, 330, y + (mF(x * 0.05, y * 0.05, 92 + so) - 0.5) * 50); if (cr) return bare > 0.5 ? MP.ice[0] : MP.ice[2]; return bare > 0.5 ? mPick(MP.ice, 0.3 + l * 0.5 + (mF(x * 0.2, y * 0.04, 91 + so) - 0.5) * 0.3, x, ys) : mPick(MP.snow, 0.45 + l * 0.5, x, ys); }
          if (e >= 0.95 && e < 1.25 && y > 230 && mF(x * 0.15, y * 0.15, 87 + so) > 0.42) return mH(x, ys, 85) < 0.7 ? mPick(MP.wrock, 0.1 + mH(x, ys, 86) * 0.35, x, ys) : mPick(MP.snow, 0.3 + l * 0.4, x, ys);
          if (s > 1.5) { const ledge = Math.floor(h / 6 + mF(x * 0.1, y * 0.1, 86 + so) * 2) % 3 === 0 && l > 0.35; return ledge ? mPick(MP.snow, 0.3 + l * 0.6, x, ys) : mPick(MP.wrock, 0.2 + l * 0.75, x, ys); }
          return mPick(MP.snow, 0.15 + l * 0.85, x, ys); },
        kind(x, ys, y) { const e = onG(x, y); return e >= 0 && e < 1 ? K.ICE : null; },
        over(E) { for (let ys = 0; ys < c.H; ys++) { const y = c.Y(ys); if (y < 70 || y > 340) continue; const x = rx(y) + 1; if (E.hg(x, ys) < 40) continue; E.put(x, ys, MP.snow[5]); E.put(x + 1, ys, MP.snow[4], 0.7); E.put(x - 1, ys, MP.snow[3], 0.4); }
          mFlak(E, 2, c.railX ? [[c.railX[c.ys(200)], c.ys(200)]] : [], { snow: true, floor: [70, 74, 84], track: MP.snow.slice(1, 4), maxS: 0.45 });
          mScatter(E, 6, 87 + so, (x, ys) => { const y = c.Y(ys), e = onG(x, y); return E.hg(x, ys) < 26 && E.rsAt(x, ys) < 0.6 && (e < 0 || e > 1.6) ? 0.5 : 0; }, (x, y) => mTree(E, x, y, 2, MP.wtree, { con: true, snow: true, k: K.WOOD }), 6); } }; },
    incline: c => { const so = c.so, side = c.free(40) < 112 ? 0 : 224;
      return { z: 2.4, cliff: 2.5,
        height(x, y) { return (60 * mF(x * 0.008 + 3, y * 0.008, 91 + so, 3) + 50 * mSS(224 - side, side, x) * Math.exp(-(((y - 224) / 150) ** 2)) + mR(x * 0.02, y * 0.02, 92 + so) * 14) * mBell(y) + mF(x * 0.05, y * 0.05, 93 + so) * 3; },
        mat(x, ys, y, h, s, l) { if (s > 2.6 && mH(x >> 1, ys >> 1, 94) < 0.6) return mPick(MP.wrock, 0.2 + l * 0.7, x, ys); return mPick(MP.snow, 0.1 + l * 0.9 + (mH(x, ys, 95) - 0.5) * 0.08, x, ys); },
        over(E) { const hut = mFlat(E, side ? 196 : 28, c.ys(140), 6, 'the ski hut', 0.4, 60); if (hut) mHouse(E, hut[0], hut[1], 8, 12, 0.3, MP.snow.slice(1));
          { const p = c.road; let best = -1, bi = -1; for (let k = 24; k < p.length - 24; k += 2) { const a = p[k - 6], b = p[k + 6], nx = -(b[1] - a[1]), ny = b[0] - a[0], n = Math.hypot(nx, ny) || 1, sd = Math.abs(E.hg(p[k][0] + nx / n * 9, p[k][1] + ny / n * 9) - E.hg(p[k][0] - nx / n * 9, p[k][1] - ny / n * 9)); if (sd > best) { best = sd; bi = k; } }
            if (bi > 0 && best > 6) for (let k = bi - 14; k <= bi + 14; k++) { const a = p[k - 1], b = p[k + 1], nx = -(b[1] - a[1]), ny = b[0] - a[0], n = Math.hypot(nx, ny) || 1; for (let d = -7; d <= 7; d++) { const X = Math.round(p[k][0] + nx / n * d), Y = Math.round(p[k][1] + ny / n * d); E.put(X, Y, Math.abs(d) >= 6 ? MP.wrock[1] : (k & 3) < 2 ? MP.snow[3] : MP.snow[2]); E.mine[E.idx(X, Y)] = 1; } E.dim(p[k][0] + nx / n * 8 + 1, p[k][1] + ny / n * 8 + 1, 0.6); } } /* (a snow gallery over the road on its most exposed traverse: painted over the road, the road's kind kept) */
          mFlak(E, 2, hut ? [hut] : [], { snow: true, floor: [70, 74, 84], track: MP.snow.slice(1, 4), maxS: 0.45 });
          mScatter(E, 9, 96 + so, (x, y) => E.rsAt(x, y) > 0.55 ? 0.55 : 0, (x, y) => { for (let k = -4; k <= 4; k++) { E.put(x + k, y + k * 0.2, MP.wtree[1]); E.put(x + k + 1, y + k * 0.2 + 1, MP.snow[1], 0.5); } }, 8);
          mScatter(E, 6, 97 + so, (x, y) => E.hg(x, y) < 40 && E.rsAt(x, y) < 0.5 ? clamp(0.8 - E.hg(x, y) / 50, 0, 0.7) : 0, (x, y, r) => mTree(E, x, y, r < 0.5 ? 1 : 2, MP.wtree, { con: true, snow: true, k: K.WOOD }), 5); } }; } },
  city: {
    cliff: c => { const so = c.so, QX = c.free(52), QY = 300, R = 70, hill = (x, y) => 90 * Math.exp(-((Math.hypot(x - QX, (y - 230) * 0.8) / 120) ** 2)) * mBell(y) + mF(x * 0.03, y * 0.03, 101 + so) * 6;
      const qr = (x, y) => Math.hypot(x - QX, (y - QY) * 0.62), qe = (x, y) => (mF(x * 0.08, y * 0.08, 105 + so) - 0.5) * 12, qm = (x, y) => mSS(3, -3, qr(x, y) - R + qe(x, y)), qb = (x, y) => mTerr(Math.max(0, qr(x, y) - 14) * 1.05, 10, 0.32) + 2, cut0 = (x, y) => qm(x, y) > 0.5 && qb(x, y) < hill(x, y) - 0.5, cutM = new Int8Array(c.W * c.H).fill(-1), cut = (x, y) => { const xi = Math.round(x), ys = c.ys(y); if (xi < 0 || xi >= c.W) return cut0(x, y); const j = ys * c.W + xi; if (cutM[j] < 0) cutM[j] = cut0(xi, c.Y(ys)) ? 1 : 0; return cutM[j] === 1; }; /* (cached per pixel: the colours, the kinds and the trees all ask) */
      const HR = (() => { const legs = [[QX, c.ys(QY + 40)]]; for (let k = 0; k < 6; k++) legs.push([k % 2 ? QX + 30 : QX - 30, c.ys(QY + 20 - k * 22)]); return mChaikin(legs, 2); })(); /* (the haul ramp: zigzagging up the pit's benches) */
      return { z: 1.2,
        height(x, y) { const hl = hill(x, y); return lerp(hl, Math.min(hl, qb(x, y)), qm(x, y)); },
        cuts(E) { mGrade(E, HR, 8, 0.44, { bank: 3 }); }, /* (cut in at a steady grade: trucks cannot drive up a riser) */
        mat(x, ys, y, h, s, l) { if (cut(x, y)) { if (s > 0.9) return mPick(MP.stone, 0.08 + l * 0.5 + (mH(x, ys >> 2, 104) < 0.25 ? -0.12 : 0), x, ys); if (mF(x * 0.05, y * 0.05, 107 + so) > 0.66 && h < 6) return mPick(MP.water, 0.25 + l * 0.2, x, ys); return mPick(MP.quarry, 0.42 + l * 0.35 + (mH(x, ys, 102) - 0.5) * 0.3, x, ys); }
          return mPick(MP.cgrass, 0.2 + l * 0.65 + (mH(x, ys, 103) - 0.5) * 0.25, x, ys); },
        kind(x, ys, y) { return cut(x, y) ? K.SPOIL : null; },
        over(E) { mTrack(E, HR, 6, MP.quarry.slice(0, 4), { ruts: true, k: K.SPOIL });
          const works = mFlat(E, QX + (QX < 112 ? 30 : -30), c.ys(QY + 70), 6, 'the stone works', 0.4, 50), crusher = mFlat(E, QX, c.ys(QY + 30), 4, 'the crusher', 0.4, 30);
          if (works) mHouse(E, works[0], works[1], 10, 20, 1.3, MP.roofs2, { flat: true }); if (crusher) mHouse(E, crusher[0], crusher[1], 7, 9, 0.2, MP.roofs2, { flat: true });
          if (works && crusher) { const n = Math.ceil(Math.hypot(works[0] - crusher[0], works[1] - crusher[1])); for (let k = 0; k <= n; k++) { const x = lerp(crusher[0], works[0], k / n), y = lerp(crusher[1], works[1], k / n); E.dim(x + 2, y + 2, 0.6); E.put(x, y, [44, 40, 34]); E.put(x + 1, y, [70, 64, 54]); E.claim(Math.round(x), Math.round(y), 3); } }
          { const rim = []; for (let an = Math.PI; an <= 2 * Math.PI; an += 0.04) for (const off of [7, 9, 11]) { const x = Math.round(QX + Math.cos(an) * (R + off)), y = c.ys(QY + Math.sin(an) * (R + off) / 0.62); if (x < 8 || x > c.W - 9 || y < 8 || y > c.H - 9) continue; const yn = c.Y(y); if (cut(x, yn) || qm(x, yn) > 0.05 || !mLevel(E, x, y, 5, 0.45)) continue; rim.push([E.hg(x, y) - off * 0.8, x, y]); }
            rim.sort((p, q) => q[0] - p[0]); let n = 0; const RD = mReach(E); for (const [, x, y] of rim) { if (n >= 2) break; if (E.flak.some(g => Math.hypot(g[0] - x, g[1] - y) < 56) || !mLevel(E, x, y, 5, 0.45)) continue; const i = y * E.W + x; if (!(RD.d[i] <= 80)) continue; const tr = RD.d[i] > 7 ? RD.path(i) : null; if (tr) mTrack(E, tr, 3, MP.quarry.slice(0, 4)); mFlakAt(E, x, y, { bags: MP.stone, floor: [60, 58, 54] }); n++; }
            if (n < 2) mFlak(E, 2 - n, [[QX, c.ys(QY - R / 0.62)]], { bags: MP.stone, floor: [60, 58, 54], maxS: 0.45, reach: RD }); E.qReach = RD; } /* (the rim's guns: the highest level ground on the lip of the pit, a track each to the nearest road) */
          mFlak(E, 1, [works || [QX, 0]], { bags: MP.stone, floor: [60, 58, 54], maxS: 0.45, reach: E.qReach });
          mScatter(E, 6, 104 + so, (x, ys) => { const y = c.Y(ys); return !cut(x, y) && qr(x, y) > R + 4 && E.rsAt(x, ys) < 0.9 ? 0.7 : 0; }, (x, y, r) => mTree(E, x, y, r < 0.5 ? 2 : 3, MP.treeT, { k: K.PARK }), 4); } }; },
    incline: c => { const so = c.so, cx = c.free(70), cy = 224, wx = (x, y) => x + (mF(x * 0.012, y * 0.012, 117 + so) - 0.5) * 60, wy = (x, y) => y + (mF(x * 0.012, y * 0.012, 118 + so) - 0.5) * 60;
      const HT = (x, y) => 84 * Math.exp(-((Math.hypot(wx(x, y) - cx, (wy(x, y) - cy) * 0.8) / 110) ** 2)) * mBell(y) + mF(x * 0.04, y * 0.04, 111 + so) * 3;
      return { z: 2.2, cliff: 2.5, height: HT,
        mat(x, ys, y, h, s, l) { return mPick(MP.cgrass, 0.15 + l * 0.75, x, ys); },
        over(E) { const ST = 13, W = c.W, H = c.H, G = new Float32Array(W * H * 4);
          for (let ys = 0; ys < H; ys++) for (let x = 0; x < W; x++) { const h = E.hf[ys * W + x], gx = (E.hg(x + 1, ys) - E.hg(x - 1, ys)) / 2, gy = (E.hg(x, ys + 1) - E.hg(x, ys - 1)) / 2, g = Math.hypot(gx, gy) || 1e-3, lv = Math.round(h / ST) * ST, i = (ys * W + x) * 4; G[i] = Math.abs(h - lv) / g; G[i + 1] = gx; G[i + 2] = gy; G[i + 3] = lv; }
          const gi = (x, y) => (clamp(y, 0, H - 1) * W + clamp(x, 0, W - 1)) * 4;
          for (let ys = 0; ys < H; ys++) for (let x = 0; x < W; x++) { const i = gi(x, ys), lv = G[i + 3], j = ys * W + x; if (lv < 12 || lv > 65 || E.kind[j] === MT_KEEP || E.railM[j]) continue; const d = G[i]; if (d < 2.4) { E.put(x, ys, mPick(MP.asphalt, 0.45 + E.lit[j] * 0.3, x, ys)); E.rd[j] = Math.min(E.rd[j], d); E.setK(x, ys, K.STREET); } else if (d < 3.2) E.put(x, ys, MP.asphalt[0], 0.7); } /* (the streets are the hill's own contour lines: level by construction) */
          let top = [Math.round(cx), c.ys(cy)]; for (let ys = 0; ys < H; ys++) for (let x = 20; x < W - 20; x++) if (E.hf[ys * W + x] > E.hg(top[0], top[1])) top = [x, ys];
          const C = mCastlePlan(E, top, [c.road[c.road.length - 1][0], H - 1], { drop: 4.5, min: 17, max: 25, bailey: [12, 18] }), Kc = mCastle(E, C, { intact: true });
          mFlakAt(E, Kc.courtyard[0], Kc.courtyard[1], { floor: [40, 36, 30] }); if (mLevel(E, Kc.garden[0], Kc.garden[1], 0, 9)) mFlakAt(E, Kc.garden[0], Kc.garden[1], { floor: [40, 36, 30] });
          { const RD = mReach(E, MT_ROAD_G * 1.2), a0 = C.approach[0].map(Math.round), i0 = E.idx(a0[0], a0[1]), near = RD.d[i0] < 2, RP = !near && RD.d[i0] < 80 ? RD.path(i0) : null, R2 = mAstar(E, a0, C.approach[1].map(Math.round), { gmax: MT_ROAD_G * 1.5 }); /* (the last stretch along the wall is the castle's own ramp, steeper than a road) */ /* (the castle ramp: from the nearest street up to the approach, then along the outer wall to the gate) */
            if (RP) mTrack(E, RP, 4, MP.stone.slice(1), { k: K.STREET }); if (R2) mTrack(E, R2, 4, MP.stone.slice(1), { k: K.STREET }); else { mTrack(E, [a0, C.approach[1].map(Math.round)], 3, MP.stone.slice(2), { k: K.WALK }); } /* (too steep for the ramp: the last stretch is a stair) */ if (!RP && !near) E.issues.push('no ramp to the castle'); }
          for (const a of [0.3, 1.5, 2.6, 3.9, 5.0]) { const p = [[top[0] + Math.cos(a) * 30, top[1] + Math.sin(a) * 36], [top[0] + Math.cos(a) * 160, top[1] + Math.sin(a) * 200]]; let on = false;
            for (let k = 0; k < 160; k++) { const t = k / 160, x = lerp(p[0][0], p[1][0], t), y = lerp(p[0][1], p[1][1], t), i = E.idx(x, y); if (!on && (E.busy[i] || E.hf[i] > 66)) continue; if (E.hf[i] < 12 || E.kind[i] === MT_KEEP || E.railM[i]) break; on = true; E.put(x, y, k % 2 ? MP.stone[4] : MP.stone[1]); E.put(x + 1, y, k % 2 ? MP.stone[2] : MP.stone[0]); E.claim(Math.round(x), Math.round(y), 1); E.setK(x, y, K.WALK); } }
          mScatter(E, 5, 120 + so, (x, ys) => { const i = gi(x, ys), h = E.hf[ys * W + x]; if (h < 13 || h > 66 || G[i] < 4.2) return 0; return 0.52; }, (x, ys, r) => { const i = gi(x, ys), ang = Math.atan2(G[i + 2], G[i + 1]) + Math.PI / 2; mHouse(E, x, ys, 6, r < 0.5 ? 7 : 10, ang, r < 0.55 ? MP.roofs : r < 0.8 ? MP.roofs2 : MP.roofs3); }, 4);
          mScatter(E, 6, 114 + so, (x, ys) => E.hf[ys * W + x] < 11 ? 0.55 : 0, (x, y) => mTree(E, x, y, 2, MP.treeT, { k: K.PARK }), 4);
          mScatter(E, 5, 116 + so, (x, ys) => E.hf[ys * W + x] > 67 ? 0.75 : 0, (x, y, r) => mTree(E, x, y, r < 0.5 ? 2 : 3, MP.treeT, { k: K.PARK }), 3); } }; } },
  temperate: {
    cliff: c => { const so = c.so, edge = x => 220 + Math.sin(x * 0.025 + 1 + so) * 26 + (mF(x * 0.04, 5, 121 + so) - 0.5) * 30;
      const field = (x, y) => { const fx = Math.floor((x + mF(x * 0.02, y * 0.02, 126 + so) * 30) / 46), fy = Math.floor((y + mF(x * 0.02, y * 0.02, 127 + so) * 30) / 34); return mH(fx, fy, 128 + so); };
      return { sun: 0.65,
        height(x, y) { const e = edge(x); return (46 * mSS(e + 6, e - 6, y) + mSS(e - 6, 0, y) * 20) * mSS(-10, 120, y) * mSS(448, 400, y) + mF(x * 0.02, y * 0.02, 122 + so) * 8; },
        mat(x, ys, y, h, s, l) { const e = edge(x);
          if (s > 1.2) return mPick(MP.chalk, 0.2 + l * 0.8 + ((Math.floor(h / 3) % 4 === 0) ? -0.15 : 0), x, ys);
          if (y > e && y < e + 16 + mF(x * 0.12, 0, 123 + so) * 12) return mPick(MP.chalk, 0.45 + (mH(x, ys, 124) - 0.5) * 0.7, x, ys);
          if (y < e) return mPick(MP.downs, 0.35 + l * 0.5 + (mF(x * 0.05, y * 0.05, 125 + so) - 0.5) * 0.3, x, ys);
          const k = field(x, y), pal = k < 0.35 ? MP.grassT : k < 0.6 ? MP.wheat : k < 0.8 ? MP.soil : MP.downs, stripe = k > 0.35 && k < 0.8 ? Math.sin((x + y * (k - 0.5)) * 1.2) * 0.12 : 0;
          return mPick(pal, 0.45 + stripe + (l - 0.5) * 0.4 + (mH(x, ys, 129) - 0.5) * 0.15, x, ys); },
        kind(x, ys, y) { const e = edge(x); return y > e + 24 && field(x, y) >= 0.35 && field(x, y) < 0.8 ? K.FIELD : null; },
        over(E) { const fx = c.free(20), farm = mFlat(E, fx, c.ys(330), 7, 'the farm', 0.35, 60);
          if (farm) { for (const [dx, dy, a] of [[0, 0, 0.2], [6, -6, 1.7], [-4, -9, 0.1]]) mHouse(E, farm[0] + dx, farm[1] + dy, 6, 10, a, MP.roofs); const near = c.road.reduce((m, p) => Math.hypot(p[0] - farm[0], p[1] - farm[1]) < Math.hypot(m[0] - farm[0], m[1] - farm[1]) ? p : m, c.road[0]), FL = mAstar(E, [farm[0] + (near[0] > farm[0] ? 9 : -9), farm[1]], near); if (FL) mTrack(E, FL, 3, MP.dirt); }
          const ew = mFlat(E, c.free(12), c.ys(110), 9, 'the earthwork', 0.4, 60, true); if (ew) { const [x, y] = ew; for (let k = -8; k <= 8; k++) for (let j = -6; j <= 6; j++) if (Math.abs(Math.abs(k) - 8) < 1 || Math.abs(Math.abs(j) - 6) < 1) { E.put(x + k, y + j, MP.stone[2]); E.setK(x + k, y + j, K.BERM); } }
          mFlak(E, 2, [[(c.xIn + c.xOut) / 2, c.ys(220)]].concat(ew ? [ew] : []), {});
          mScatter(E, 4, 130 + so, (x, ys) => { const y = c.Y(ys), e = edge(x); if (y < e + 24) return 0; const fx2 = (x + mF(x * 0.02, y * 0.02, 126 + so) * 30) / 46, fy = (y + mF(x * 0.02, y * 0.02, 127 + so) * 30) / 34; return Math.min(Math.abs(fx2 - Math.round(fx2)) * 46, Math.abs(fy - Math.round(fy)) * 34) < 2.5 ? 0.85 : 0; }, (x, y) => mTree(E, x, y, 1, MP.treeT));
          mScatter(E, 6, 131 + so, (x, ys) => { const y = c.Y(ys); return y < edge(x) - 20 && mF(x * 0.03, y * 0.03, 132 + so) > 0.58 ? 0.8 : 0; }, (x, y, r) => mTree(E, x, y, r < 0.5 ? 2 : 3, MP.treeT, { k: K.WOOD }), 4); } }; },
    incline: c => { const so = c.so, hx = c.free(60), hy = 200, bx = clamp(hx + (hx < 112 ? 70 : -70), 30, 194);
      const vineH = (x, y) => (70 * Math.exp(-((Math.hypot(x - hx, y - hy) / 120) ** 2)) + 26 * Math.exp(-((Math.hypot(x - bx, y - 330) / 70) ** 2))) * mBell(y) + mF(x * 0.02, y * 0.02, 141 + so) * 14 * mBell(y);
      const vine = (x, y, h, l) => h > 20 && h < 68 && (l - 0.5) * 1.6 + (mF(x * 0.025, y * 0.025, 147 + so) - 0.5) * 1.4 > -0.12;
      return { z: 2.0, cliff: 2.5, height: vineH,
        mat(x, ys, y, h, s, l) { if (vine(x, y, h, l) && s > 0.3) { const q = h / 4, f = q - Math.floor(q); if (f < 0.1) return mPick(MP.stone, 0.45 + l * 0.5, x, ys); return Math.floor(f * 6) % 2 ? mPick(MP.vine, 0.1 + l * 0.7, x, ys) : mPick(MP.dirt, 0.45 + l * 0.5, x, ys); }
          return mPick(MP.grassT, 0.2 + l * 0.8 + (mF(x * 0.05, y * 0.05, 143 + so) - 0.5) * 0.2, x, ys); },
        kind(x, ys, y, h, l, s) { return vine(x, y, h, l) && s > 0.3 ? K.ORCHARD : null; },
        over(E) { let top = [0, 0]; for (let y = 0; y < c.H; y += 2) for (let x = 20; x < c.W - 20; x += 2) if (E.hg(x, y) > E.hg(top[0], top[1])) top = [x, y];
          const farm = mFlat(E, bx, c.ys(336), 8, 'the wine farm', 0.4, 60), C = mCastlePlan(E, top, farm || c.road[c.road.length >> 1]);
          const near = q => c.road.reduce((m, p) => Math.hypot(p[0] - q[0], p[1] - q[1]) < Math.hypot(m[0] - q[0], m[1] - q[1]) ? p : m, c.road[0]);
          const LN = mAstar(E, near(farm || C.approach[0]), farm ? [farm[0] + 10, farm[1] - 4] : C.approach[0]), LN2 = mAstar(E, farm ? [farm[0] + 10, farm[1] - 4] : near(C.approach[0]), C.approach[0]), LN3 = mAstar(E, C.approach[0], C.approach[1].map(Math.round));
          for (const l of [LN, LN2, LN3]) if (l) mTrack(E, l, 4, MP.dirt); else E.issues.push('no lane to the castle');
          const Kc = mCastle(E, C, {}); mFlakAt(E, Kc.courtyard[0], Kc.courtyard[1], {});
          if (farm) for (const [dx, dy, a] of [[0, 0, 0.2], [-6, -12, 1.6], [8, -12, 0.1]]) mHouse(E, farm[0] + dx, farm[1] + dy, 7, 12, a, MP.roofs);
          mFlak(E, 1, farm ? [farm] : [], {});
          mScatter(E, 5, 145 + so, (x, ys) => { const y = c.Y(ys), h = E.hf[ys * c.W + x]; return !(vine(x, y, h, E.lit[ys * c.W + x]) && E.sl[ys * c.W + x] > 0.3) && h < 60 ? (mF(x * 0.03, y * 0.03, 146 + so) > 0.5 ? 0.85 : 0.08) : 0; }, (x, y, r) => mTree(E, x, y, r < 0.5 ? 2 : 3, MP.treeT, { k: K.WOOD }), 4); } }; } }
};
/* what a builder left in a stretch's rows that the mountain takes over: lists whose things stand there (trees, pits, plots, craters, ...) lose them; the
   streets, items, rail runs and tunnels stay (their pixels are repainted; the main road is relaid) */
const MT_KEEP_LISTS = new Set(['streets', 'items', 'parcels', 'slots', 'trainRuns', 'tunnels', 'segs', 'shipLanes', 'viaducts', 'ravines', 'bridges', 'rivers', 'mtn', 'isles', 'stars']);
const MT_GROUND = { desert: K.DESERT, forest: K.MEADOW, winter: K.MEADOW, city: K.MEADOW, temperate: K.MEADOW };
const MT_TREE_LISTS = new Set(['trees', 'conifers', 'tufts']); /* (trees are cleared only inside the seam, so the host's woods and the stretch's mingle at a join) */
function mClearLists(plan, s0, s1) {
  for (const key of Object.keys(plan)) { const a = plan[key]; if (!Array.isArray(a) || MT_KEEP_LISTS.has(key) || !a.length) continue;
    const t = MT_TREE_LISTS.has(key) ? MT_SEAM >> 1 : -2, inR = y => typeof y === 'number' && y >= s0 + t && y < s1 - t;
    const keep = e => { if (Array.isArray(e)) return !(e.length && Array.isArray(e[0]) && e.some(p => inR(p[1]))); if (!e || typeof e !== 'object') return true;
      if (typeof e.y === 'number') return !inR(e.y); if (typeof e.y0 === 'number' && typeof e.y1 === 'number') return !inR((e.y0 + e.y1) / 2); /* (a feature reaching in from a neighbouring stretch, as a village eases in, stays) */ if (typeof e.y0 === 'number') return !inR(e.y0); return true; };
    plan[key] = a.every(e => Array.isArray(e) && (!e.length || (e[0] && typeof e[0] === 'object' && !Array.isArray(e[0])))) ? a.map(sub => sub.filter(keep)) : a.filter(keep); } /* (a list of lists of things, the forest's conifers by kind: each list filtered) */
}
function mStretch(plan, s0, s1, climate, kind, seed) {
  const W = plan.W, H = s1 - s0, Kr = plan.K, Br = plan.B, py = ys => s1 - 1 - ys, so = (seed >>> 0) % 9973, E = mEngine(W, H); E.mine = new Uint8Array(W * H);
  const recipe = (MT_RECIPES[climate] || MT_RECIPES.temperate)[kind];
  /* the host's lines: its main road where it enters and leaves the stretch, its rail pixels row by row */
  const arts = plan.streets.filter(st => st.cls === 'arterial' && st.axis !== 'h' && st.pts && st.pts.length), near = y => { let best = null, bd = 4; for (const st of arts) for (const q of st.pts) { const d = Math.abs(q[1] - y); if (q[2] && d < bd) { bd = d; best = q; } } return best; };
  const art = (() => { const a = near(s0 - 1), b = near(s1); if (!a || !b) return null; let st = null, cov = -1; for (const t of arts) { const n = t.pts.filter(q => q[1] >= s0 && q[1] < s1).length; if (n > cov) { cov = n; st = t; } } return st ? { st, a, b } : null; })(); /* (the main road may be one street or several end to end: its points where it meets the stretch, and the street that runs through it) */
  if (!art) { for (let ys = 0; ys < H; ys++) for (let x = 0; x < W; x++) { const k = Kr[py(ys) * W + x]; if (k === K.ROAD || k === K.BRIDGE) E.kind[ys * W + x] = MT_KEEP; } E.issues.push('no main road found through the stretch'); }
  const xIn = art ? art.a[0] : 112, xOut = art ? art.b[0] : 112, roadW = art ? Math.max(8, art.a[2] || 9) : 9;
  const railRow = new Float32Array(H).fill(NaN), railSpan = new Float32Array(H); let railN = 0;
  for (let ys = 0; ys < H; ys++) { const y = py(ys); let a = 0, n = 0, lo = W, hi = -1; for (let x = 0; x < W; x++) { const k = Kr[y * W + x]; if (k === K.RAIL || k === K.RBRIDGE || (plan.RM && plan.RM[y * W + x] === 2)) { if (k !== K.RAIL && k !== K.RBRIDGE) { Kr[y * W + x] = K.RAIL; Br[y * W + x] = -1; plan.RM[y * W + x] = 1; } /* (the host's old level crossing: rail again, the road is relaid) */ a += x; n++; lo = Math.min(lo, x); hi = Math.max(hi, x); E.kind[ys * W + x] = MT_KEEP; for (let d = -2; d <= 2; d++) if (x + d >= 0 && x + d < W) E.railM[ys * W + x + d] = 1; } } if (n) { railRow[ys] = a / n; railSpan[ys] = hi - lo + 1; railN++; } }
  const railX = railN > H * 0.6 ? (() => { const r = Float32Array.from(railRow); let last = NaN; for (let ys = 0; ys < H; ys++) { if (isNaN(r[ys])) r[ys] = last; else last = r[ys]; } for (let ys = H - 1; ys >= 0; ys--) if (isNaN(r[ys])) r[ys] = r[Math.min(H - 1, ys + 1)]; const sm = Float32Array.from(r); for (let ys = 0; ys < H; ys++) { const a = [], b = Math.max(0, ys - 6), e = Math.min(H - 1, ys + 6); for (let k = b; k <= e; k++) a.push(r[k]); a.sort((u, v) => u - v); sm[ys] = a[a.length >> 1]; } return sm; })() : null; /* (its middle row by row, a running median: a crossing or a siding does not jolt it) */
  const Y = ys => ys * 448 / H, YS = v => clamp(Math.round(v * H / 448), 0, H - 1), lineD = (x, ys) => Math.min(Math.abs(x - lerp(xOut, xIn, ys / H)), railX ? Math.abs(x - railX[ys]) : 1e9);
  const clear = (x, r) => { for (let ys = 0; ys < H; ys += 8) if (lineD(x, ys) < r) return false; return true; };
  const free = r => { let bx = 112, bd = -1; for (let x = r + 6; x <= W - r - 6; x += 2) { let m = 1e9; for (let ys = Math.round(H * 0.15); ys < H * 0.85; ys += 8) m = Math.min(m, lineD(x, ys)); if (m > bd) { bd = m; bx = x; } } return bx; };
  const c = { W, H, so, Y, ys: YS, xIn, xOut, railX, clear, free, road: Array.from({ length: H }, (_, ys) => [lerp(xOut, xIn, ys / H), ys]) };
  const R = recipe(c);
  { const CW = (W >> 1) + 1, CHn = (H >> 1) + 1, cg = new Float32Array(CW * CHn); for (let cy = 0; cy < CHn; cy++) { const yn = Y(Math.min(H - 1, cy * 2)); for (let cx = 0; cx < CW; cx++) cg[cy * CW + cx] = R.height(Math.min(W - 1, cx * 2), yn); } /* (the recipe sampled every 2 px and filled in between: its relief is smoother than that, and the stretch costs half the time) */
    for (let ys = 0; ys < H; ys++) { const yn = Y(ys), env = mSS(0, 60, ys) * mSS(H - 1, H - 61, ys), cy = ys >> 1, fy = (ys & 1) * 0.5, cy1 = Math.min(CHn - 1, cy + 1); /* (the relief fades to the plain over 60 rows at both ends: no rock face at a join) */
      for (let x = 0; x < W; x++) { const cx = x >> 1, fx = (x & 1) * 0.5, cx1 = Math.min(CW - 1, cx + 1), a = cg[cy * CW + cx], b = cg[cy * CW + cx1], c2 = cg[cy1 * CW + cx], d = cg[cy1 * CW + cx1];
        E.hf[ys * W + x] = (a + (b - a) * fx + (c2 - a) * fy + (a - b - c2 + d) * fx * fy) * env; if (R.wet && R.wet(x, yn)) E.wet[ys * W + x] = 1; } } }
  const railW = railX ? Math.max(12, railSpan.reduce((m, v) => Math.max(m, v), 0) + 8) : 0, gradeRail = skip => mGrade(E, Array.from({ length: H }, (_, ys) => [railX[ys], ys]), railW, MT_RAIL_G * 0.9, { bank: 4, skip }); /* (a tenth under the limit: the bank's blend and the rows' rounding stay inside it) */
  let railG = railX ? gradeRail() : null;
  mShade(E, R, false); let G = null, xs = null;
  if (art) { xs = mRoadDP(E, xIn, xOut, { cliff: R.cliff }); c.road = Array.from(xs, (x, ys) => [x, ys]); G = mGrade(E, c.road, roadW + 1, MT_ROAD_G * 0.85, { bank: 3, keepOrig: true, fix: railX ? (x, ys) => { const r = Math.round(clamp(ys, 0, H - 1)); return Math.abs(x - railX[r]) < railW / 2 + 3 ? railG.prof[clamp(Math.round(r * 2), 0, railG.prof.length - 1)] : undefined; } : null }); if (railX && xs.some((x, ys) => Math.abs(x - railX[ys]) < railW / 2 + roadW / 2 + 6)) { const sk = new Uint8Array(W * H); for (let ys = 0; ys < H; ys++) for (let x = 0; x < W; x++) if (Math.abs(x + 0.5 - xs[ys]) <= roadW / 2 + 3 && Math.abs(x + 0.5 - railX[ys]) > 5) sk[ys * W + x] = 1; railG = gradeRail(sk); } } /* (at a level crossing the road meets the rail's height; the rail is graded again last, so the line always keeps its own) */
  if (R.cuts) R.cuts(E); mShade(E, R);
  if (xs) for (let ys = 0; ys < H; ys++) for (let x = 0; x < W; x++) { const d = Math.abs(x + 0.5 - xs[ys]); E.rd[ys * W + x] = Math.min(E.rd[ys * W + x], d); if (d <= roadW / 2) E.kind[ys * W + x] = MT_KEEP; }
  const ground = MT_GROUND[climate] || K.MEADOW;
  for (let ys = 0; ys < H; ys++) { const yn = Y(ys); for (let x = 0; x < W; x++) { const j = ys * W + x, h = E.hf[j], s = E.sl[j], l = E.lit[j]; E.put(x, ys, R.mat(x, ys, yn, h, s, l)); if (E.shade[j]) E.dim(x, ys, 0.6);
      if (E.kind[j] === MT_KEEP) continue; const k = R.kind ? R.kind(x, ys, yn, h, l, s) : null; E.kind[j] = E.rock[j] ? K.CLIFF : E.wet[j] ? K.RIVER : k !== null && k !== undefined ? k : ground; } }
  if (G) mRoadEdges(E, G, roadW / 2 + 0.5, { rock: climate === 'winter' ? MP.wrock : climate === 'desert' ? MP.rockD : climate === 'temperate' ? MP.chalk : MP.crag });
  if (R.over) R.over(E, c);
  { const st = mSteep(E, railX ? Array.from({ length: H }, (_, ys) => [railX[ys], ys]) : [[0, 0], [0, 1]]); if (railX && st.w > MT_RAIL_G * 1.2) E.issues.push('rail climbs ' + st.w.toFixed(2)); }
  if (xs) { const st = mSteep(E, c.road); if (st.w > MT_ROAD_G * 1.2) E.issues.push('road climbs ' + st.w.toFixed(2)); }
  /* into the plan: the kinds, the main road (its street's points and plan.mx), the flak slots, the colours */
  const artId = art ? plan.streets.indexOf(art.st) : -1, RM = plan.RM, alphaOf = ys => Math.min(1, Math.min(ys, H - 1 - ys) / MT_SEAM);
  for (let ys = 0; ys < H; ys++) { const y = py(ys); for (let x = 0; x < W; x++) { const j = ys * W + x, i = y * W + x, hostRail = Kr[i] === K.RAIL || Kr[i] === K.RBRIDGE;
      if (xs && Math.abs(x + 0.5 - xs[ys]) <= roadW / 2) { if (hostRail) { if (RM) RM[i] = 2; } Kr[i] = K.ROAD; Br[i] = -2 - artId; continue; }
      if (hostRail) continue; if (alphaOf(ys) < 1) { if (xs && Kr[i] === K.ROAD && Br[i] <= -2 && plan.streets[-2 - Br[i]] && plan.streets[-2 - Br[i]].cls === 'arterial') { let q = x; for (let d = 6; d < 20; d++) { const xx = x + (x < xs[ys] ? -d : d); if (xx >= 0 && xx < W && Kr[y * W + xx] !== K.ROAD) { q = xx; break; } } Kr[i] = Kr[y * W + q]; Br[i] = Br[y * W + q]; if (plan.F) plan.F[i] = plan.F[y * W + q]; } continue; } /* (the seam rows keep the host's ground; only its old road is gone) */
      Kr[i] = E.kind[j] === MT_KEEP ? ground : E.kind[j]; Br[i] = -1; if (plan.F && i < plan.F.length) plan.F[i] = -1; if (RM && RM[i] === 2) RM[i] = 0; } }
  if (art) { const w = art.a[2] || 9, keep = art.st.pts.filter(q => q[1] < s0 || q[1] >= s1), add = Array.from(xs, (x, ys) => [x, py(ys), w]); art.st.pts = keep.concat(add).sort((a, b) => a[1] - b[1]); for (let ys = 0; ys < H; ys++) plan.mx[py(ys)] = xs[ys]; }
  for (const st of plan.streets) if (!art || st !== art.st) st.pts = st.pts.filter(q => q[1] < s0 || q[1] >= s1);
  { const gone = new Set(); plan.items.forEach((it, k) => { if (it.y0 + it.h > s0 + MT_SEAM && it.y0 < s1 - MT_SEAM) { gone.add(k); Object.assign(it, { w: 0, h: 0, t: 'gone', dmg: 0, fire: false, gone: true }); } }); /* (a building of the host's in the stretch: retired, its index kept, since the plan's pixels refer to items by index) */
    if (gone.size) for (let y = Math.max(0, s0 - 4); y < Math.min(plan.L, s1 + 4); y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (Br[i] >= 0 && gone.has(Br[i])) { Kr[i] = ground; Br[i] = -1; } }
    plan.items.forEach((it, k) => { if (gone.has(k) || it.round || it.part === 'apse' || it.part === 'bunker' || it.y0 + it.h < s0 - 2 || it.y0 > s1 + 2) return; let cut = false; /* (a building near a seam that the relaid road or the stretch cut into: retired) */
      for (let y = it.y0; y < it.y0 + it.h && !cut; y++) for (let x = it.x0; x < it.x0 + it.w; x++) { const kk = Kr[y * W + x]; if (Br[y * W + x] !== k || (kk !== K.BLDG && kk !== K.RUBBLE)) { cut = true; break; } }
      if (cut) { gone.add(k); for (let y = it.y0; y < it.y0 + it.h; y++) for (let x = it.x0; x < it.x0 + it.w; x++) { const i = y * W + x; if (Br[i] === k) { Kr[i] = y >= s0 && y < s1 ? ground : K.GARDEN; Br[i] = -1; } } Object.assign(it, { w: 0, h: 0, t: 'gone', dmg: 0, fire: false, gone: true }); } });
    plan.items.forEach((it, k) => { if (gone.has(k) || !(it.t === 'house' || it.t === 'terrace' || it.t === 'block') || it.y0 + it.h < s0 - 48 || it.y0 > s1 + 48 || it.quayFront) return; /* (a house near the stretch whose street ran into it and is gone: retired too) */
      const cx = (it.x0 + it.w / 2) | 0, cy = (it.y0 + it.h / 2) | 0, dir = { W: [-1, 0, it.x0 - 1, cy], E: [1, 0, it.x0 + it.w, cy], S: [0, -1, cx, it.y0 - 1], N: [0, 1, cx, it.y0 + it.h] }[it.front]; if (!dir) return; let ok = false;
      for (let q = 0; q < 8 && !ok; q++) { const x = dir[2] + dir[0] * q, y = dir[3] + dir[1] * q; if (x >= 0 && x < W && y >= 0 && y < plan.L) { const kk = Kr[y * W + x]; if (kk === K.ROAD || kk === K.STREET || kk === K.WALK || kk === K.PLAZA) ok = true; else if (kk !== K.FRONT && kk !== K.RUBBLE && kk !== K.RAIL) break; } } /* (as validate reads a frontage) */
      if (!ok) { gone.add(k); for (let y = it.y0; y < it.y0 + it.h; y++) for (let x = it.x0; x < it.x0 + it.w; x++) { const i = y * W + x; if (Br[i] === k) { Kr[i] = y >= s0 && y < s1 ? ground : K.GARDEN; Br[i] = -1; } } Object.assign(it, { w: 0, h: 0, t: 'gone', dmg: 0, fire: false, gone: true }); } });
    plan.fires = plan.fires.filter(f => !(f.item >= 0 && gone.has(f.item))); for (const q of plan.slots) if (q.item !== undefined && gone.has(q.item)) q.y = -1e9; }
  mClearLists(plan, s0, s1); plan.slots = plan.slots.filter(q => q.y >= 0 && (q.y < s0 || q.y >= s1));
  for (const [x, ys] of E.flak) plan.slots.push({ kind: 'flak', on: 'mountain', x, y: py(ys), r: 8 }); plan.slots.forEach((q, i) => { q.id = i; });
  if (plan.wallL) for (let y = s0 + MT_SEAM; y < s1 - MT_SEAM; y++) { plan.wallL[y] = -1; plan.wallR[y] = W; } /* (the host's rock walls stay in the seam rows, where its ground is kept) */
  const keepM = new Uint8Array(W * H); for (let j = 0; j < W * H; j++) keepM[j] = E.kind[j] === MT_KEEP && !E.mine[j] ? 1 : 0;
  const alpha = Float32Array.from({ length: H }, (_, ys) => Math.min(1, Math.min(ys, H - 1 - ys) / MT_SEAM));
  plan.mtn.push({ y0: s0, y1: s1, H, kind, climate, rgb: E.rgb, keep: keepM, alpha, road: xs, rail: railX, flak: E.flak.map(([x, ys]) => [x, py(ys)]), issues: E.issues, hf: E.hf, rock: E.rock });
}
/* every mountain stretch of a plan's segment list; the kind (cliff or incline) is the segment's own (g.mtn, the lab's) or drawn from the plan's seed */
function mountainStretches(plan, segs, climate, CHp = 64) {
  if (!segs || !segs.some(g => g.t === 'mountain' || g.t === 'main_mountain')) return plan;
  plan.mtn = plan.mtn || []; let at = 0;
  for (const g of segs) { const s0 = at, s1 = at + g.n * CHp; at = s1; if (g.t !== 'mountain' && g.t !== 'main_mountain') continue; if (s1 > plan.L || s0 < 1) continue;
    const kind = g.mtn === 'cliff' || g.mtn === 'incline' ? g.mtn : (h32(plan.seed | 0, 88000 + s0) & 1 ? 'cliff' : 'incline'); mStretch(plan, s0, s1, climate, kind, h32(plan.seed | 0, 88100 + s0)); }
  plan.mtnRow = new Int16Array(plan.L).fill(-1); plan.mtn.forEach((M, k) => { for (let y = M.y0; y < M.y1; y++) plan.mtnRow[y] = k; });
  mTankNet(plan); return plan;
}
/* the tank network after the stretches: a host's tank road that met the main road only through a stretch's rows is cut off; it becomes an ordinary street (no tank is
   routed onto it), as validate floods the network: from the lowest row with a tank road (and the mainland's), through tank road and tank bridges */
function mTankNet(plan) {
  const { W, L, K: Kr, B: Br } = plan, seen = new Uint8Array(W * L), st = [], seed = y0 => { let y = y0; while (y < L - 1 && !Kr.subarray(y * W, y * W + W).includes(K.ROAD)) y++; for (let x = 0; x < W; x++) if (Kr[y * W + x] === K.ROAD && !seen[y * W + x]) { seen[y * W + x] = 1; st.push(y * W + x); } };
  seed(0); if (plan.mainland) seed(plan.mainland.y0);
  while (st.length) { const i = st.pop(), x = i % W; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < W * L && !seen[j] && (Kr[j] === K.ROAD || (Kr[j] === K.BRIDGE && plan.streets[-2 - Br[j]] && plan.streets[-2 - Br[j]].tank))) { seen[j] = 1; st.push(j); } }
  const reached = new Map(), cut = new Set(); for (let i = 0; i < W * L; i++) if (Kr[i] === K.ROAD) { const id = -2 - Br[i]; if (seen[i]) reached.set(id, true); else { Kr[i] = K.STREET; cut.add(id); } }
  for (const id of cut) if (!reached.get(id) && plan.streets[id]) plan.streets[id].tank = false;
}

const CityGen = { VERSION: 1, planSpan, CITY_UD, CITY_DIALS, NIGHT_DIALS, ISLES_DIALS, FOREST_BASE, FOREST_DIALS, WINTER_DIALS, DESERT_DIALS, setHedgeSoft: t => { HEDGE_SOFT = t; }, getHedgeSoft: () => HEDGE_SOFT, K, KIND_NAMES, TT, PRESETS, GZ, gorgeBridgeX, bufferStops, generate: o => { o = nightFromSegs(cityFromSegs(o)); const bd = (PRESETS[o.preset] || {}).builder; if (bd === 'sandSea') { const q0 = o.params || {}, qs = Object.assign({}, q0); for (const k of ['cityArena', 'cityArenaSea', 'cityArenaStyle', 'cityArenaScenes', 'cityArenaBossTracks', 'cityArenaTracks', 'cityArenaYard']) delete qs[k]; const p0 = sandSea(Object.assign({}, o, { params: qs })); /* (the arena's parameters stay out of the desert builder: it passes its own on to the sub-plans it builds, and one would build an arena of its own) */ if (q0.cityArena) { const hA = (q0.cityArena | 0) * 64; if (q0.cityArenaSea) addSeaArena(p0, hA); else if (q0.cityArenaStyle === 'airfield') pickAirfield(p0, hA, q0, 'desert', K.DESERT); else addDesertArena(p0, hA, { scenes: !!q0.cityArenaScenes, bossTracks: q0.cityArenaBossTracks }); } return p0; } /* (the desert's generated boss arena: its own small plan after the level) */ if (bd === 'winterLine') { const q0 = o.params || {}; if (!q0.cityArena) return winterLine(o); const qs = Object.assign({}, q0); for (const k of ['cityArena', 'cityArenaSea', 'cityArenaStyle', 'cityArenaScenes', 'cityArenaBossTracks', 'cityArenaTracks', 'cityArenaYard']) delete qs[k]; const p0 = winterLine(Object.assign({}, o, { params: qs })), hA = (q0.cityArena | 0) * 64; if (q0.cityArenaSea) addIceSeaArena(p0, hA, { ice: !!q0.harbourIce }); else if (q0.cityArenaStyle === 'airfield') addAirfield(p0, hA, { clim: 'winter' }); else if (q0.cityArenaStyle === 'snow') addSnowArena(p0, hA, { scenes: !!q0.cityArenaScenes }); return p0; } /* (the winter's generated sea ending: its own small plan after the freight harbour) */ if (bd === 'forest' && o.params && o.params.cityArena) { const q0 = o.params, qs = Object.assign({}, q0); for (const k of ['cityArena', 'cityArenaSea', 'cityArenaStyle', 'cityArenaFeature', 'cityArenaScenes', 'cityArenaBossTracks', 'cityArenaTracks', 'cityArenaYard']) delete qs[k]; const p0 = forestLand(Object.assign({}, o, { params: qs })); markSlotRoofs(p0); calmWater(p0); const hA = (q0.cityArena | 0) * 64; /* (the forest's generated boss arena: its own small plan after the level, whose own plan never sees the arena's parameters) */ if (q0.cityArenaSea) addSeaArena(p0, hA); else if (q0.cityArenaStyle === 'airfield') pickAirfield(p0, hA, q0, 'forest', K.MEADOW); else addForestArena(p0, hA, { scenes: !!q0.cityArenaScenes, bossTracks: q0.cityArenaBossTracks, feature: q0.cityArenaFeature }); return p0; } if ((o.preset === 'islands' || bd === 'islands') && o.params && o.params.cityArena) { const q0 = o.params, qs = Object.assign({}, q0); for (const k of ['cityArena', 'cityArenaSea', 'cityArenaGap', 'cityArenaOpen', 'cityArenaIsles', 'cityArenaStyle', 'cityArenaScenes']) delete qs[k]; const p1 = islands(Object.assign({}, o, { params: qs })); markSlotRoofs(p1); calmWater(p1); if (p1.P.climate === 'desert') desertize(p1); else if (p1.P.climate === 'winter') { winterize(p1); addIceSeaArena(p1, (q0.cityArena | 0) * 64, {}); return p1; } /* (an archipelago day in another climate: its islets in that climate's look; the winter's arena is its own sea with drift ice) */ if (q0.cityArenaStyle === 'land') { addLandArena(p1, (q0.cityArena | 0) * 64, { scenes: !!q0.cityArenaScenes }); return p1; } /* (a land day: the mainland goes on as the arena) */ addSeaArena(p1, ((q0.cityArena | 0) - (q0.cityArenaGap | 0)) * 64, { gap: (q0.cityArenaGap | 0) * 64, open: !!q0.cityArenaOpen, isles: !!q0.cityArenaIsles }); return p1; } /* (the temperate kit's generated sea ending: its own small plan, after the old land's built-up stretches when there are any) */ const p = o.preset === 'islands' || bd === 'islands' ? islands(o) : bd === 'desert' ? desertLand(o) : bd === 'forest' ? forestLand(o) : bd === 'winterLand' ? winterLand(o) : withPerimeter(o); markSlotRoofs(p); calmWater(p); if (p.P && p.P.climate === 'desert' && p.P.builder !== 'desert') desertize(p); if (p.P && p.P.climate === 'winter') winterize(p); return p; }, validate, typeAt, tankPits, edgeNests, paint, paintFx, riverFx, fireBox, nightLights, nightGrade, sunsetGrade, morningGrade, moonGrade, hazeGrade, cloud, CLOUD_KINDS, palette: C_TEMP, desert: C_DESERT, winter: C_WINTER };
{ const genBase = CityGen.generate, MT_CLIMATE = { sandSea: 'desert', forest: 'forest', winterLine: 'winter', islands: 'temperate' };
  CityGen.generate = o => { const p = genBase(o), segs = o && o.params && o.params.segs; if (!segs || !segs.some(g => g.t === 'mountain' || g.t === 'main_mountain')) return p;
    const bd = (PRESETS[o.preset] || {}).builder, climate = MT_CLIMATE[bd] || (o.preset === 'portSouth' ? 'city' : 'temperate'); return mountainStretches(p, segs, climate); };
  CityGen.MT = { RECIPES: MT_RECIPES, ROAD_G: MT_ROAD_G, RAIL_G: MT_RAIL_G, CLIFF: MT_CLIFF, FLAK_GAP: MT_FLAK_GAP, SEAM: MT_SEAM }; } /* (the mountain stretches: mountainStretches) */
if (typeof module !== 'undefined' && module.exports) module.exports = CityGen;
root.CityGen = CityGen;
})(typeof globalThis !== 'undefined' ? globalThis : this);
