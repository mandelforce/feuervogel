/* FEUERVOGEL 89 Fortress Run core (docs/fortress-run-assessment.md): the rules of the Fortress Run, apart from the game.
   Pure and deterministic: plain data in, plain data out. No DOM, no game globals, no Math.random, no clock. The same state and
   the same input always give the same result, so the Node test (tests/fortress.test.mjs) and the game run this same file.
   The game carries a copy in index.html (the block with id fortressSrc, refreshed by node scripts/embed-citygen.mjs;
   tests/fortress.test.mjs fails while it is old).

   What it owns: the Fortress Run's save state (its own format and version, never mixed with other modes' data), the mode
   difficulty, the battlefield's geography, the next sortie's brief, and what a sortie's outcome does to the state.
   What it does not own: flying and drawing. A brief names a composer kit and a seed; the game composes and flies it (index.html,
   the fortress section) and hands back an outcome. The game draws the map from picture(), never from the world itself.

   Functions never change their input: each returns a new value.

   The goal (owner, 2026-11-29): destroy the enemy's sky fortress, at the northernmost stronghold. Its place has to be explored and
   reached first; a cleared sortie against it wins the run (over: 'won'). Graf Zeppelin's hull at 0 loses it (over: 'sunk').
   Milestone 9 (mode difficulty): Rookie, Veteran and Ace set the world's pressure (PRESSURE): how many formations, how fast, how
   aggressive, how fast the enemy grows, how forgiving repairs and resources are. The map and the systems stay the same.
   Milestone 8 (moving): Graf Zeppelin moves to explored places (one a step, two with engines); assault groups pursue it.
   Milestone 7 (the fog of war): the player sees only explored ground, formations next to Graf Zeppelin or where a sortie flew lately,
   and radar contacts; picture() and situations() show only that.
   Milestone 6 (development): Orbs buy upgrades (a radar mast for reach, flak batteries, a hangar that arms each sortie better) and repairs.
   Milestone 5 (consequences): a sortie's end changes the formation it was flown against and pays Orbs; arrivals change the war (the
   enemy's Orb stock, Graf Zeppelin's hull; a hull at 0 ends the run).
   Milestone 3 (situations): enemy formations (Orb convoys, assault groups) move along the routes one place per strategic step (a step
   passes when a sortie ends or the player holds position). Each is a threat or an opportunity; with a patrol they are the situations
   the player picks from. A brief carries its purpose, and its sortie holds an encounter that fits it where the climate has one.
   */
(function (root) {
'use strict';
const VERSION = 7; // the save format: raise it with any change to the shape of the state (validate() upgrades older ones it knows)
const WORLD_VERSION = 1; // the geography's rules: raise it with any change that alters what a seed gives (a saved run of another one is refused, its map would move)

// The mode difficulty (design section 5.1): the pressure of the whole run. Kept by name, never by the game's number, so it can
// grow its own rules without being confused with the action difficulty. ACTION maps it to the game's difficulty column for the
// sorties (owner, 2026-11-29: the mode difficulty also picks the sorties' action difficulty).
const DIFFS = ['rookie', 'veteran', 'ace'];
const ACTION = { rookie: 0, veteran: 1, ace: 2 };
/* What the mode difficulty does to the world (design 5.1: the pressure, not enemies' hit points). The same seed gives the same map,
   systems and kinds of situations at every difficulty (design 5.1, "playing together"); only these numbers differ. The sorties'
   challenge never reads them (design 5.4, 18.8). The named constants below (FORMATIONS_MAX, STOCK_STEP, CARGO, ...) are Veteran's.
   Tuned (milestone 9) with one fixed playing policy, the same at every difficulty (repair at hull 6, build when affordable, fly the most
   urgent formation in reach; a fallible pilot: 70 % cleared, 15 % withdrawn, 15 % lost): over 300 runs of 30 steps Rookie lost 1 %,
   Veteran 39 %, Ace 72 % (mean hull at the end 7.6, 4.0, 1.4). Every lever is ordered from Rookie to Ace.
     formationsMax: enemy formations on the map at once (how many threats at a time)
     spawnEvery:    a new formation may appear every n-th step (the pace of the enemy's operations)
     assaultShare:  the share of new formations that are assault groups (aggression)
     stockStep:     delivered convoys per point of strength the enemy's new assaults gain (how fast the enemy grows stronger)
     repairHull:    hull a repair gives back (recovery)
     cargo, found:  Orbs from a destroyed convoy and from a patrol (resources)
     replace:       Orbs a lost aircraft costs (the cost of a setback) */
const PRESSURE = {
  rookie: { formationsMax: 2, spawnEvery: 1, assaultShare: 0.45, stockStep: 3, repairHull: 3, cargo: 4, found: 2, replace: 0 },
  veteran: { formationsMax: 3, spawnEvery: 1, assaultShare: 0.45, stockStep: 3, repairHull: 3, cargo: 3, found: 1, replace: 1 },
  ace: { formationsMax: 3, spawnEvery: 1, assaultShare: 0.55, stockStep: 2, repairHull: 2, cargo: 3, found: 1, replace: 1 },
};
const pressure = s => PRESSURE[s.diff] || PRESSURE.veteran;

// The composer's kits (climates) a place may have. Every id must be a kit of tools/sortie-compose.js (the Node test checks it).
const PATROL_KITS = ['temperate', 'desert', 'forest', 'winter', 'city'];
const RESULTS = ['cleared', 'lost', 'withdrawn'];
const HISTORY_MAX = 50; // the sorties kept in the save (the oldest go first)

// The game's sortieHash, bit for bit: a pure hash of two integers, 0 <= result < 1.
function hash(a, b) { let h = Math.imul(a | 0, 0x9E3779B1) ^ Math.imul(b | 0, 0x85EBCA6B); h = Math.imul(h ^ (h >>> 15), 0x2C1B3C6D); h = Math.imul(h ^ (h >>> 12), 0x297A2D39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; }
const hashInt = (a, b) => (hash(a, b) * 4294967296) | 0;
// A stream of numbers 0 <= x < 1 from a seed and a salt: the n-th draw is hash(base, n), so nothing outside it can shift it.
function stream(seed, salt) { const base = hashInt(seed, salt); let n = 0; return () => hash(base, n++); }

// Sub-seeds: each thing derived from the world seed has its own salt, so making one never changes another.
const SALT_MISSION = 1000, SALT_TARGET = 2000, SALT_WORLD = 3000;

function copy(s) { return JSON.parse(JSON.stringify(s)); }
const count = v => Number.isFinite(+v) ? Math.max(0, Math.floor(+v)) : 0; // a score or a frame count: a whole number, never negative (no 32-bit wrap)
const entry = h => ({ id: h.id, n: count(h.n), purpose: String(h.purpose || 'patrol'), target: String(h.target || ''), kit: String(h.kit || ''), result: h.result, score: count(h.score), frames: count(h.frames), abandoned: !!h.abandoned });

/* ---------------- the battlefield (design sections 7 and 9) ----------------
   A world is plain data made from the run's seed alone, so it is never saved: { v, seed, theatre, locations, routes, start }.
   The map is 100 x 100 units, y growing north. It is cut into four bands, south to north: the friendly coast where Graf Zeppelin
   lies, then three bands held by the enemy. Each band has one climate, from a theatre (a short authored list, so the map stays
   coherent: design 9.5, a few good patterns rather than a generator of incoherent maps).
   location: { id: 'L0'.., name, kind, kit (its climate: a composer kit), band, x, y, side: 'allied' | 'enemy' }
   route:    { id: 'R0'.., a, b (location ids), kind: 'road' | 'rail' }
   The units mean nothing on screen: the game scales them to its map (and a future client may read them its own way). */
const MAP_SIZE = 100, BANDS = 4, BAND_H = MAP_SIZE / BANDS;
const THEATRES = [
  ['temperate', 'temperate', 'forest', 'winter'],
  ['temperate', 'city', 'desert', 'desert'],
  ['temperate', 'forest', 'city', 'winter'],
  ['temperate', 'city', 'forest', 'forest'],
];
// What a place of each climate may be (the composer has ground for each: towns, airbases, stations, works, harbours, forts).
const SITES = {
  temperate: ['town', 'airbase', 'station', 'factory'], city: ['factory', 'station', 'town', 'harbour'],
  forest: ['town', 'airbase', 'stronghold', 'station'], desert: ['town', 'airbase', 'station', 'orbsite'], winter: ['station', 'airbase', 'town', 'stronghold'],
};
const RAIL_KINDS = ['harbour', 'station', 'factory', 'orbsite']; // two of these joined: a railway, else a road
const NAMES = { // invented places; at least six per climate (a climate fills at most two bands of at most three places)
  temperate: ['Kestrel Bay', 'Marlow Sands', 'Ashby Cross', 'Wendmoor', 'Halden', 'Saltmarsh', 'Corrie Point', 'Fenwick'],
  city: ['Eisenstadt', 'Kohlhafen', 'Brandheim', 'Neuwerk', 'Stahlberg', 'Altmarkt', 'Funkenau', 'Rauchfeld'],
  forest: ['Rabenwald', 'Dunkelau', 'Tannrode', 'Moosbach', 'Fichtenhof', 'Hirschgrund', 'Wolfsrain', 'Eulenbruch'],
  desert: ['Qasr Hamra', 'Bir Sahel', 'Wadi Naar', 'Ain Dhahab', 'Ras Ghibli', 'Tell Ramla', 'Sidi Barra', 'Jebel Safra'],
  winter: ['Frostheim', 'Eisgrat', 'Schneekamm', 'Weissfurt', 'Gletscherau', 'Nordwacht', 'Kaltenstein', 'Reifholm'],
};

// picks from a list with a stream; avoid: values to pass over while others are left
function pick(list, r, avoid) { const free = list.filter(v => !avoid.includes(v)), from = free.length ? free : list; return from[Math.floor(r() * from.length)]; }

function placeLocations(kits, r) {
  const locations = [], names = [];
  for (let b = 0; b < BANDS; b++) {
    const n = b === 0 ? 2 : 2 + (r() < 0.5 ? 1 : 0), kit = kits[b], kinds = [];
    for (let k = 0; k < n; k++) {
      const x = Math.round((k + 0.5) / n * MAP_SIZE + (r() - 0.5) * (MAP_SIZE * 0.6 / n)); // spread across the band, jittered within its share
      const y = Math.round(b * BAND_H + BAND_H * 0.2 + r() * BAND_H * 0.6);
      const kind = b === 0 ? (k === 0 ? 'harbour' : 'town') : pick(SITES[kit], r, kinds);
      const name = pick(NAMES[kit], r, names);
      kinds.push(kind); names.push(name);
      locations.push({ id: 'L' + locations.length, name, kind, kit, band: b, x, y, side: b === 0 ? 'allied' : 'enemy' });
    }
  }
  return locations;
}

// The enemy's war needs a heart and a source (design 6.2): a stronghold in the north band, an Orb site in one of the two north bands.
// They are placed in whatever climate is there, past SITES (which lists what a climate offers on its own): every theatre has both.
function ensureEnemyHeart(locations) {
  const north = locations.filter(l => l.band === BANDS - 1);
  if (!north.some(l => l.kind === 'stronghold')) north[0].kind = 'stronghold';
  const far = locations.filter(l => l.band >= BANDS - 2);
  if (!far.some(l => l.kind === 'orbsite')) far.find(l => l.kind !== 'stronghold').kind = 'orbsite';
}

// Roads and railways: each band's places joined west to east, and each place to the nearest place of the band south of it,
// so every place can be reached from the coast.
function joinLocations(locations) {
  const routes = [], has = (a, b) => routes.some(q => (q.a === a.id && q.b === b.id) || (q.a === b.id && q.b === a.id));
  const add = (a, b) => { if (!has(a, b)) routes.push({ id: 'R' + routes.length, a: a.id, b: b.id, kind: RAIL_KINDS.includes(a.kind) && RAIL_KINDS.includes(b.kind) ? 'rail' : 'road' }); };
  const d2 = (a, b) => (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y);
  for (let b = 0; b < BANDS; b++) {
    const band = locations.filter(l => l.band === b).sort((p, q) => p.x - q.x);
    for (let k = 1; k < band.length; k++) add(band[k - 1], band[k]);
    if (b === 0) continue;
    const south = locations.filter(l => l.band === b - 1);
    for (const l of band) add(l, south.reduce((m, s) => d2(l, s) < d2(l, m) ? s : m));
  }
  return routes;
}

function worldOf(seed) {
  const r = stream(seed, SALT_WORLD), theatre = Math.floor(r() * THEATRES.length);
  const locations = placeLocations(THEATRES[theatre], r);
  ensureEnemyHeart(locations);
  return { v: WORLD_VERSION, seed: seed | 0, theatre, locations, routes: joinLocations(locations), start: 'L0' };
}
const locationOf = (world, id) => world.locations.find(l => l.id === id) || null;
/* The enemy's sky fortress (owner, 2026-11-29: destroying it wins the run): it lies at the northernmost stronghold, from the map alone,
   so it needs nothing saved. The game's sky fortress boss (the composer's 'skyfort') is the one a brief against it flies. */
const SKYFORT_KIND = 'skyfort', SKYFORT_STRENGTH = 6;
function skyfortOf(world) { return world.locations.filter(l => l.kind === 'stronghold').reduce((a, l) => l.y > a.y || (l.y === a.y && +l.id.slice(1) < +a.id.slice(1)) ? l : a).id; }
// the places a route joins to this one, in id order
function neighbours(world, id) {
  const ids = world.routes.filter(q => q.a === id || q.b === id).map(q => q.a === id ? q.b : q.a);
  return world.locations.filter(l => ids.includes(l.id));
}

/* ---------------- enemy formations (design 3.5 and 7.2) ----------------
   An enemy formation has an objective and moves towards it along the roads and railways, one place per strategic step (design
   section 17: the world moves between sorties, never during one). Two kinds for now:
     convoy:  Orbs from an Orb site to a works or a stronghold (design 6.2: the enemy's supply). An opportunity: intercept it.
     assault: from a stronghold towards Graf Zeppelin's place. A threat: defend against it.
   formation: { id: 'E1'.., kind, at (its place), to (its goal), path (the places still to pass, ending at its goal), strength }
   When it reaches its goal it leaves the map, has its effect (arrive(), below) and the log says so. */
const FORMATIONS = { convoy: { strength: 2, purpose: 'intercept', side: 'opportunity' }, assault: { strength: 3, purpose: 'defend', side: 'threat' } };
const FORMATIONS_MAX = PRESSURE.veteran.formationsMax; // Veteran's: on the map at once (the run's own: pressure(s).formationsMax)
const FORMATIONS_START = ['convoy', 'assault']; // on the map when a run begins: an opportunity and a threat (design 16: the first thing the player sees)
const REACH = 2; // places (steps along the routes) from Graf Zeppelin a sortie can fly to; farther ones are out of reach (the radar mast adds to it: reachOf)
const LOG_MAX = 20; // events kept in the save
const SALT_SPAWN = 4000;

// The shortest way from one place to another along the routes: the places after `from`, ending at `to` ([] when they are the same, null if none).
// Breadth first in id order, so the same world always gives the same way. pass(place): may the way go through it (default: any place).
function routeBetween(world, from, to, pass) {
  if (from === to) return [];
  const prev = { [from]: null }, queue = [from];
  while (queue.length) { const id = queue.shift(); for (const n of neighbours(world, id)) { if (n.id in prev || (pass && n.id !== to && !pass(n))) continue; prev[n.id] = id; if (n.id === to) { const out = [to]; let p = id; while (p !== from) { out.unshift(p); p = prev[p]; } return out; } queue.push(n.id); } }
  return null;
}
const distance = (world, a, b) => { const r = routeBetween(world, a, b); return r ? r.length : Infinity; };

// The k-th formation the run makes (k counts from 1): its kind, origin and goal come from the world seed and k only. It is never the
// same as one already on the map (kind, place and goal): up to FORMATION_TRIES draws, else none this time.
// kind0: the kind it must be (the run's start: one of each), else drawn.
const FORMATION_TRIES = 4;
function makeFormation(s, world, k, kind0) {
  const r = stream(s.seed + SALT_SPAWN, k), same = f => s.formations.some(e => e.kind === f.kind && e.at === f.at && e.to === f.to);
  for (let t = 0; t < FORMATION_TRIES; t++) { const f = drawFormation(world, s, r, k, kind0); if (f && !same(f)) return f; }
  return null;
}
function drawFormation(world, s, r, k, kind0) { /* (kind: a convoy when the draw is below 1 - assaultShare) */
  const of = kind => world.locations.filter(l => l.kind === kind), choose = list => list[Math.floor(r() * list.length)];
  const sites = of('orbsite'), forts = of('stronghold'), uses = world.locations.filter(l => (l.kind === 'factory' || l.kind === 'stronghold') && l.side === 'enemy');
  let kind = r() < 1 - pressure(s).assaultShare ? 'convoy' : 'assault', from, to; if (kind0) kind = kind0;
  if (kind === 'convoy') { from = choose(sites); const dest = uses.filter(l => l.id !== from.id); if (dest.length) to = choose(dest).id; else kind = 'assault'; }
  if (kind === 'assault') { from = choose(forts); to = s.pos; }
  const path = kind === 'convoy' ? routeBetween(world, from.id, to, l => l.side === 'enemy') || routeBetween(world, from.id, to) : routeBetween(world, from.id, to); /* (a convoy keeps to the enemy's own country when it can) */
  return path && path.length ? { id: 'E' + k, kind, at: from.id, to, path, strength: strengthOf(kind, s.enemy.stock, pressure(s).stockStep) } : null;
}
// adds one formation (if the next one has a way to its goal); `made` counts every formation made, so ids never repeat
function addFormation(s, world, kind) {
  const k = s.made + 1, f = makeFormation(s, world, k, kind); s.made = k;
  if (f) { s.formations.push(f); note(s, { what: 'appeared', id: f.id, kind: f.kind, at: f.at, to: f.to, seen: knowledge(s, world, f.at) }); }
}
function note(s, ev) { noteLog(s, ev); }
function noteLog(s, ev) { s.log.push(Object.assign({ step: s.step }, ev)); if (s.log.length > LOG_MAX) s.log.splice(0, s.log.length - LOG_MAX); }

// One strategic step: every formation moves one place on; those that reach their goal leave the map and have their effect (arrive());
// then one formation appears if there are fewer than the difficulty's formationsMax and the step is one of every spawnEvery. Nothing
// moves once the run is over. Returns a new state.
function advance(s0) {
  const s = copy(s0), world = worldOf(s.seed); if (s.over) return s;
  s.step += 1;
  for (const f of s.formations) { /* (an assault group pursues Graf Zeppelin, design 7.2; one already where it now lies has arrived) */
    if (f.kind !== 'assault') continue;
    if (f.at === s.pos) { f.to = s.pos; f.path = []; continue; }
    if (f.to !== s.pos) { const way = routeBetween(world, f.at, s.pos); if (way && way.length) { f.to = s.pos; f.path = way; } } }
  for (const f of s.formations) if (f.path.length) f.at = f.path.shift();
  for (const f of s.formations.filter(f => !f.path.length)) arrive(s, f);
  s.formations = s.formations.filter(f => f.path.length);
  const P = pressure(s); if (!s.over && s.formations.length < P.formationsMax && s.step % P.spawnEvery === 0) addFormation(s, world);
  return s;
}

/* ---------------- consequences (design 2.4, 6.1, 13, 14.2) ----------------
   What the war does to the run, and what the run does to the war. Each effect is noted in the log, so the hub can say what changed.
   The enemy: a convoy that reaches its goal adds its Orbs to the enemy's stock (stock: convoys delivered), and every STOCK_STEP of stock
   makes the assault groups it sends from then on one stronger (at most ASSAULT_GROWTH). An assault that reaches Graf Zeppelin strikes its
   hull for its strength less what the fortress's guns stop (GUNS: small threats are the guns' work, design 3.5); a hull at 0 ends the run.
   The player: a sortie flown to its end (cleared) costs the formation it was flown against CLEARED_DAMAGE strength; a convoy brought to 0
   is destroyed and its cargo captured (CARGO Orbs). A patrol, or a sortie whose formation is gone, finds FOUND Orbs. A withdrawal changes
   nothing (design 4.3: a legitimate choice). A lost sortie costs REPLACE Orbs, for a new aircraft, if there are any (design 11.2: not more). */
const HULL_MAX = 10, GUNS = 1, CLEARED_DAMAGE = 2, ASSAULT_GROWTH = 2;
const { cargo: CARGO, found: FOUND, replace: REPLACE, stockStep: STOCK_STEP } = PRESSURE.veteran; /* (Veteran's; a run reads its own: pressure(s)) */
function strengthOf(kind, stock, stockStep = STOCK_STEP) { return FORMATIONS[kind].strength + (kind === 'assault' ? Math.min(ASSAULT_GROWTH, Math.floor(stock / stockStep)) : 0); }
function arrive(s, f) {
  const seen = knowledge(s, worldOf(s.seed), f.at);
  if (f.kind === 'convoy') { s.enemy.stock += 1; note(s, { what: 'delivered', id: f.id, kind: f.kind, at: f.at, stock: s.enemy.stock, seen }); return; }
  const damage = f.at === s.pos ? Math.min(s.hull, Math.max(0, f.strength - gunsOf(s))) : 0; /* (an assault whose goal Graf Zeppelin has left strikes nothing; the damage noted is what the hull lost) */
  s.hull -= damage; note(s, { what: 'struck', id: f.id, kind: f.kind, at: f.at, strength: f.strength, damage, hull: s.hull, seen, fortress: f.at === s.pos }); /* (fortress: it reached Graf Zeppelin, wherever that is later) */
  if (s.hull === 0) { s.over = 'sunk'; note(s, { what: 'sunk', at: s.pos }); }
}
// a sortie's effect on the run and the formation it was flown against (b: its brief; called by applyOutcome before the world moves on)
function sortieEffects(s, b, result) {
  const f = b.formation && s.formations.find(e => e.id === b.formation), note = (s, ev) => noteLog(s, Object.assign({ by: b.id }, ev)); /* (each noted with the sortie's id: the debrief's own lines) */
  const P = pressure(s);
  if (result === 'lost') { const paid = Math.min(P.replace, s.orbs); s.orbs -= paid; note(s, { what: 'replaced', orbs: paid }); return; }
  if (result !== 'cleared') return;
  if (b.purpose === 'attack') return; /* (the attack on the sky fortress: its effect is the win, in applyOutcome) */
  if (!f) { s.orbs += P.found; note(s, { what: 'found', at: b.target, orbs: P.found }); return; }
  f.strength = Math.max(0, f.strength - CLEARED_DAMAGE);
  if (f.strength > 0) { note(s, { what: 'weakened', id: f.id, kind: f.kind, at: f.at, strength: f.strength }); return; }
  s.formations = s.formations.filter(e => e !== f);
  const orbs = f.kind === 'convoy' ? P.cargo : 0; s.orbs += orbs; note(s, { what: 'destroyed', id: f.id, kind: f.kind, at: f.at, orbs });
}
/* The visible clock (owner, 2026-11-29: urgency from a visible clock): the assault groups the player has identified, how many steps each
   needs to reach Graf Zeppelin where it lies now (they pursue it, so it is their distance to it), and the hull each would take if it
   arrived as it is, after the guns. Nearest first. Hidden and unidentified ones are not counted: what the fog hides stays hidden. */
function threatsDue(s) {
  if (s.over) return [];
  const w = worldOf(s.seed), out = [];
  for (const f of s.formations) { if (f.kind !== 'assault' || knowledge(s, w, f.at) !== 'identified') continue;
    out.push({ id: f.id, at: f.at, eta: distance(w, f.at, s.pos), strength: f.strength, damage: Math.min(s.hull, Math.max(0, f.strength - gunsOf(s))) }); }
  return out.sort((a, b) => a.eta - b.eta || (a.id < b.id ? -1 : 1));
}
// what a brief puts at stake, for the hub to say before launch: { orbs: captured if cleared, damage: to its formation, strike: what its
// formation would do to the hull if it arrived as it is now, after the guns }
function stakes(s, b) {
  if (b.purpose === 'attack') return { objective: true }; /* (clear it and the war is won) */
  const f = b.formation && s.formations.find(e => e.id === b.formation);
  if (!f) return { orbs: pressure(s).found, damage: 0, strike: 0 };
  if (knowledge(s, worldOf(s.seed), f.at) !== 'identified') return { unknown: true }; /* (a radar contact: what is at stake is not known) */
  const destroys = f.strength <= CLEARED_DAMAGE;
  return { orbs: f.kind === 'convoy' && destroys ? pressure(s).cargo : 0, damage: Math.min(CLEARED_DAMAGE, f.strength), destroys, strike: f.kind === 'assault' && f.to === s.pos ? Math.max(0, f.strength - gunsOf(s)) : 0 };
}

/* ---------------- the fog of war (design section 8) ----------------
   The simulation knows everything; the player knows what was explored, seen or picked up by radar (design 14.4).
   Ground: a place is explored once Graf Zeppelin lies next to it or a sortie has flown over it or next to it (`explored`: for good).
   Enemy activity, per formation, from where it is now:
     identified (its kind, strength and goal known): next to Graf Zeppelin (VISUAL), or in the area a sortie flew over, for SIGHT_STEPS
       steps after it (`sight`: owner, 2026-11-29: "where players fly the fog also evades for the time being");
     contact (something is there, nothing more): within the radar's range (RADAR places, one more with the radar mast);
     hidden: anywhere else. A hidden formation still moves, delivers and strikes.
   The log notes, with each event about a formation, how much of it the player saw then (`seen`), so the hub reports only that. */
const VISUAL = 1, RADAR = 2, SIGHT_STEPS = 2;
const radarOf = s => RADAR + (s.upgrades ? s.upgrades.radar : 0);
function knowledge(s, world, place) {
  const d = distance(world, s.pos, place), lit = s.sight && s.sight[place] !== undefined && s.sight[place] >= s.step;
  return d <= VISUAL || lit ? 'identified' : d <= radarOf(s) ? 'contact' : null;
}
const around = (world, id) => [id].concat(neighbours(world, id).map(l => l.id));
function explore(s, world, id) { s.explored = [...new Set(s.explored.concat(around(world, id)))].sort((a, b) => +a.slice(1) - +b.slice(1)); }
function lightUp(s, world, id) { for (const p of around(world, id)) s.sight[p] = Math.max(s.sight[p] || 0, s.step + SIGHT_STEPS); } /* (lit through that step: the next SIGHT_STEPS steps) */

/* What the player is shown of the battlefield: only what they know. The game draws this and nothing else.
   { locations: the explored places; routes: those between two of them; leads: roads from an explored place into the fog (a stub
     towards the unexplored end, cut at LEAD of its length); pos; formations: the identified ones, their way and goal cut where the
     fog begins (to: null when the goal is unexplored); contacts: [{ id, x, y, place (null on unexplored ground) }] } */
const LEAD = 0.4;
function picture(s) {
  const w = worldOf(s.seed), ex = new Set(s.explored), at = id => locationOf(w, id);
  const leads = w.routes.filter(r => ex.has(r.a) !== ex.has(r.b)).map(r => { const a = at(ex.has(r.a) ? r.a : r.b), b = at(ex.has(r.a) ? r.b : r.a);
    return { from: a.id, kind: r.kind, x: Math.round(a.x + (b.x - a.x) * LEAD), y: Math.round(a.y + (b.y - a.y) * LEAD) }; });
  const formations = [], contacts = [];
  for (const f of s.formations) { const k = knowledge(s, w, f.at);
    if (k === 'identified') { const cut = f.path.findIndex(id => !ex.has(id)); formations.push({ id: f.id, kind: f.kind, at: f.at, strength: f.strength, to: ex.has(f.to) ? f.to : null, path: cut < 0 ? f.path.slice() : f.path.slice(0, cut), eta: f.path.length }); }
    else if (k === 'contact') { const l = at(f.at); contacts.push({ id: f.id, x: l.x, y: l.y, place: ex.has(f.at) ? f.at : null }); } }
  const sky = skyfortOf(w);
  return { skyfort: ex.has(sky) ? sky : null, locations: copy(w.locations.filter(l => ex.has(l.id))), routes: copy(w.routes.filter(r => ex.has(r.a) && ex.has(r.b))), leads, pos: s.pos, formations, contacts };
}

/* ---------------- situations and briefs (design section 4) ----------------
   A situation is something the player may fly a sortie for: each formation the player knows of (a threat, an opportunity, or a radar
   contact), and a patrol over a place
   next to Graf Zeppelin. Each has a purpose; a place within REACH can be flown to, the others are shown out of reach.
   situation: { key ('patrol' or a formation id), side: 'threat' | 'opportunity' | 'contact' | 'patrol', purpose, target (a place), formation,
   eta (steps before it reaches its goal; null for a patrol or a contact), reach }
   Only formations the player knows of are situations: an identified one as what it is, a radar contact as something to investigate.
   A brief is the sortie for one situation. Its purpose picks the encounters it wants (PURPOSE_ENC: ids of the game's encounters, the
   composer's kits hold them); the brief takes the first of the composer's sub-seeds whose sortie holds one of them, so the action fits
   the purpose without changing the composer (every Daily Sortie stays what it was). A climate with no such encounter flies a sortie
   without one: brief.fits is then empty. */
const PURPOSE_ENC = {
  intercept: ['fuelconvoy', 'junctionrun', 'iceroad', 'stationraid', 'stationrun', 'yardbreakout', 'reefpatrol', 'dockraid', 'harbourraid'],
  defend: ['anvil', 'formations', 'firstcontact', 'ridgesweep', 'dunesweep', 'whiteoutraid', 'iceraid', 'cityflak'],
  patrol: [],
  investigate: [],
  attack: [], /* (the sky fortress: the brief looks for its boss, not for an encounter) */
};
const SUB_TRIES = 64; // the composer's sub-seeds a brief looks through for a fitting sortie (most find one in the first few)

function patrolTarget(s, world) {
  const near = neighbours(world, s.pos), enemy = near.filter(l => l.side === 'enemy'), from = enemy.length ? enemy : near.length ? near : [locationOf(world, s.pos)];
  return from[Math.floor(hash(s.seed + SALT_TARGET, s.missions + 1) * from.length)];
}
const SIDE_ORDER = { objective: -1, threat: 0, contact: 1, opportunity: 2 };
function situations(s) {
  const w = worldOf(s.seed), list = [];
  for (const f of s.formations) { const k = knowledge(s, w, f.at), reach = distance(w, s.pos, f.at) <= reachOf(s);
    if (k === 'identified') list.push({ key: f.id, side: FORMATIONS[f.kind].side, purpose: FORMATIONS[f.kind].purpose, target: f.at, formation: f.id, eta: f.path.length, reach });
    else if (k === 'contact') list.push({ key: f.id, side: 'contact', purpose: 'investigate', target: f.at, formation: f.id, eta: null, reach }); }
  list.sort((a, b) => SIDE_ORDER[a.side] - SIDE_ORDER[b.side] || (a.eta === null ? 99 : a.eta) - (b.eta === null ? 99 : b.eta) || (a.key < b.key ? -1 : 1)); /* (threats first, the most urgent first; then contacts, then opportunities) */
  const sky = skyfortOf(w); /* (the objective, once its place is explored: listed out of reach until Graf Zeppelin is near enough) */
  if (s.explored.includes(sky)) list.unshift({ key: 'skyfort', side: 'objective', purpose: 'attack', target: sky, formation: null, eta: null, reach: distance(w, s.pos, sky) <= reachOf(s) });
  list.push({ key: 'patrol', side: 'patrol', purpose: 'patrol', target: patrolTarget(s, w).id, formation: null, eta: null, reach: true });
  return list;
}

// The brief for a situation. compose(kit, seed, sub) is the composer (the game passes SortieCompose's; so does the Node test): it must
// be pure, and give a sortie with an encPlan ([{ id, .. }]).
function brief(s, key, compose) {
  const sit = situations(s).find(q => q.key === key);
  if (!sit) throw new Error('fortress: no situation ' + key);
  if (!sit.reach) throw new Error('fortress: ' + key + ' is out of reach');
  const n = s.missions + 1, seed = hashInt(s.seed + SALT_MISSION, n), kit = locationOf(worldOf(s.seed), sit.target).kit, want = PURPOSE_ENC[sit.purpose];
  let sub = 0, fits = [], boss = null;
  if (sit.purpose === 'attack') { for (let k = 0; k < SUB_TRIES; k++) { const C = compose(kit, seed, k); if (C.bossVar && C.bossVar.kind === SKYFORT_KIND) { sub = k; boss = SKYFORT_KIND; break; } } } /* (its boss is the sky fortress; if no sub-seed gives it, the boss is the climate's and boss stays null) */
  else if (want.length) for (let k = 0; k < SUB_TRIES; k++) { const ids = compose(kit, seed, k).encPlan.map(e => e.id).filter(id => want.includes(id)); if (ids.length) { sub = k; fits = ids; break; } }
  return { id: 'M' + n, n, key, purpose: sit.purpose, formation: sit.formation, target: sit.target, kit, seed, sub, fits, boss };
}

/* ---------------- a sortie's challenge (design 5.2 to 5.4) ----------------
   How hard one brief's sortie is expected to be, from the sortie itself: its encounters, its boss, how fortified its ground is, its
   length, and the force it is flown against. It is not the mode difficulty and never reads it: the encounters are weighed at the
   game's middle column (REF_COLUMN) whatever the run's difficulty, so Rookie, Veteran and Ace see the same rating for the same
   sortie. An estimate, shown as a category and its main threat, never as a number (no false precision).
   challenge(s, brief, sortie, facts):
     sortie: the composer's sortie for the brief (compose(brief.kit, brief.seed, brief.sub));
     facts:  what the game knows about its content: { encounters: { id: { name, budget: [rookie, veteran, ace] } },
             heat: { kit: { template: 0..1 } } } (the game builds it from ENC and SortieCompose.KITS; the Node test likewise).
   Returns { level: 0..3, label, points, parts: { encounters, boss, ground, length, force }, main: { part, ... } }.
   The weights and the bounds are tuned on the spread of real briefs (tests/fortress.test.mjs prints it); change them here only. */
const REF_COLUMN = 1; // the encounters' bullet budgets are read at Veteran's column, whatever the run's difficulty
/* How hard each climate is to fly in a Fortress Run sortie, measured: the mean hits per minute the harness's fallible bot took in milestone
   10's playtest (tests/fortress-playtest.mjs --per=6, 24 flights on Veteran; winter had no flight and takes the Daily Sortie baseline's
   0.74). The Daily Sortie's own baseline (tests/daily-baseline.json: forest 2.97, city 2.14 ...) did not carry over: its levels are
   hand-made, and in Fortress sorties the forest flew easy and the city hard. Refresh from a new playtest's --json.
   The weights below were fitted on those 24 flights and checked on 24 others the fit never saw (--seed0=5001): the rating's points
   then ranked the bot's hits per minute with a correlation of 0.45 (it was 0.01 before), rising level by level (Low 0.60, Moderate
   0.76, High 0.95, Extreme 1.07 hits a minute). A bot is not a person: playtests with people should check it again. */
const CLIMATE_HITS = { city: 1.46, desert: 0.76, forest: 0.70, temperate: 0.47, winter: 0.74 };
const CHALLENGE = {
  encounter: 0.25 / 26, // per encounter: its budget at REF_COLUMN over a typical one's (26), a quarter (milestone 10: the set pieces' count barely moved the bot's hits)
  boss: 1, // times the boss's hit-point factor (a heavy form 1.2, a light one 0.65)
  ground: 5, // times the mean heat of the sortie's middle stretches (0 quiet .. 1 hot: the composer's own estimate); milestone 10: the part that best followed the bot's hits
  length: 1, // times how far the sortie is past 40 chunks, over 48 (0 .. 1)
  force: 0.4, // times the strength of the formation it is flown against (none for a patrol)
  climate: 3, // times the climate's measured hits per minute (CLIMATE_HITS): its ground and bosses, as a pilot meets them
  support: -0.5, // per hangar level: a better-armed start makes the same sortie easier (design 5.2: the player's equipment)
  bounds: [6.3, 8.5, 10.2], // points at which Moderate, High and Extreme begin (milestone 10: re-set after re-weighting, about 30 / 30 / 28 / 12 %)
  labels: ['Low', 'Moderate', 'High', 'Extreme'],
};
// The facts challenge() needs, built from the game's and the composer's own tables (so the game and the Node test build them alike):
//   encounterFacts(ENC): { id: { name, budget } } from the game's encounter table;
//   heatFacts(KITS): { kit: { template: heat } } from the composer's kits, with their land, mainland and archipelago variants.
function encounterFacts(ENC) { const out = {}; for (const id in ENC) out[id] = { name: ENC[id].name, budget: ENC[id].budget || null }; return out; }
function heatFacts(KITS) {
  const out = {};
  for (const k in KITS) { const K = KITS[k], t = out[k] = {};
    for (const m of [K.middle, K.main && K.main.middle, K.landKit && K.landKit.middle, K.archiKit && K.archiKit.middle]) if (m) for (const name in m) if (t[name] === undefined) t[name] = m[name].heat; }
  return out;
}
function challenge(s, b, sortie, facts) {
  const K = CHALLENGE, encs = sortie.encPlan.map(e => e.id).filter(id => facts.encounters[id] && facts.encounters[id].budget);
  const weigh = id => facts.encounters[id].budget[REF_COLUMN] * K.encounter, heat = facts.heat[b.kit] || {};
  const mid = sortie.segs.filter(g => heat[g.t] !== undefined), chunks = mid.reduce((a, g) => a + g.n, 0);
  const f0 = b.formation && s.formations.find(e => e.id === b.formation), unknown = !!f0 && knowledge(s, worldOf(s.seed), f0.at) !== 'identified', f = unknown ? null : f0, hpK = sortie.bossVar && sortie.bossVar.hpK ? sortie.bossVar.hpK : 1;
  const parts = {
    encounters: encs.reduce((a, id) => a + weigh(id), 0),
    boss: K.boss * hpK,
    ground: K.ground * (chunks ? mid.reduce((a, g) => a + heat[g.t] * g.n, 0) / chunks : 0),
    length: K.length * Math.min(1, Math.max(0, (sortie.len - 40) / 48)),
    force: K.force * (b.purpose === 'attack' ? SKYFORT_STRENGTH : f ? f.strength : 0),
    climate: K.climate * (CLIMATE_HITS[b.kit] || 0),
    support: s.upgrades && s.upgrades.hangar ? K.support * s.upgrades.hangar : 0, /* (0, not -0, without a hangar) */
  };
  const points = Object.values(parts).reduce((a, v) => a + v, 0), level = K.bounds.filter(x => points >= x).length;
  const top = Object.keys(parts).filter(k => k !== 'support').reduce((a, k) => parts[k] > parts[a] ? k : a, 'encounters'); /* (support lowers the points; it is never the main threat) */
  const main = { part: top };
  if (top === 'encounters') { const hardest = encs.reduce((a, id) => weigh(id) > weigh(a) ? id : a, encs[0]); Object.assign(main, { encounter: hardest, more: encs.length - 1 }); }
  if (top === 'boss') Object.assign(main, { boss: sortie.bossVar ? sortie.bossVar.kind : null, hpK });
  if (top === 'climate') Object.assign(main, { kit: b.kit });
  if (top === 'force') Object.assign(main, b.purpose === 'attack' ? { kind: SKYFORT_KIND, strength: SKYFORT_STRENGTH } : { kind: f.kind, strength: f.strength });
  return { level, label: K.labels[level], points: Math.round(points * 100) / 100, parts, main, unknown }; /* (unknown: flown against a radar contact, whose force is not counted) */
}

/* ---------------- developing Graf Zeppelin (design 3.4, 6.3) ----------------
   Orbs buy upgrades that change what the player can do, not only numbers (design 6.3), and repairs. One resource only (design 6.3).
     radar:  a radar mast: a sortie can fly one place farther (REACH + 1), so convoys deep in the enemy's country can be met;
     guns:   flak batteries: the guns stop one more strength of every strike (GUNS + level), so more assaults are driven off;
     hangar: sorties start better armed: level 1 one more Nova, level 2 also the weapon at level 2 (loadout(): the one thing the
             Fortress Run hands to the action game, besides the sortie itself);
     engines: Graf Zeppelin moves two places in a step, not one (speedOf).
   Repair is not an upgrade: REPAIR_COST Orbs give back the difficulty's repairHull (Veteran: REPAIR_HULL), up to HULL_MAX.
   Buying and repairing take no time (the world does not move): the cost is the Orbs. Not after the run is over, nor while a sortie flies. */
const UPGRADES = {
  radar: { costs: [5] },
  guns: { costs: [4, 8] },
  hangar: { costs: [3, 6] },
  engines: { costs: [4] },
};
const REPAIR_COST = 2, REPAIR_HULL = PRESSURE.veteran.repairHull; /* (Veteran's hull per repair; a run's own: pressure(s).repairHull) */
const reachOf = s => REACH + s.upgrades.radar;
const SPEED = 1; // places Graf Zeppelin moves in a step (engines add to it)
const speedOf = s => SPEED + (s.upgrades.engines || 0);
const gunsOf = s => GUNS + s.upgrades.guns;
// what a sortie starts with, for the game to apply at its start: { novas: extra Nova bombs, weaponLevel: the lowest weapon level }
function loadout(s) { const h = s.upgrades.hangar; return { novas: h >= 1 ? 1 : 0, weaponLevel: h >= 2 ? 2 : 1 }; }
// the next level of an upgrade and its price, or null when it is fully built
function nextUpgrade(s, id) { const u = UPGRADES[id], level = s.upgrades[id]; return u && level < u.costs.length ? { id, level: level + 1, cost: u.costs[level] } : null; }
function canChange(s) { if (s.active) throw new Error('fortress: sortie ' + s.active.id + ' is still active'); if (s.over) throw new Error('fortress: the run is over'); }
function buy(s0, id) {
  canChange(s0); const up = nextUpgrade(s0, id);
  if (!up) throw new Error('fortress: no further ' + id); if (s0.orbs < up.cost) throw new Error('fortress: ' + id + ' costs ' + up.cost + ' Orbs');
  const s = copy(s0); s.orbs -= up.cost; s.upgrades[id] = up.level; note(s, { what: 'built', id, level: up.level, orbs: up.cost }); return s;
}
function repair(s0) {
  canChange(s0);
  if (s0.orbs < REPAIR_COST) throw new Error('fortress: a repair costs ' + REPAIR_COST + ' Orbs'); if (s0.hull >= HULL_MAX) throw new Error('fortress: the hull is whole');
  const s = copy(s0); s.orbs -= REPAIR_COST; s.hull = Math.min(HULL_MAX, s.hull + pressure(s).repairHull); note(s, { what: 'repaired', hull: s.hull, orbs: REPAIR_COST }); return s;
}

/* ---------------- moving Graf Zeppelin (design 3.4, 11.1) ----------------
   Its place decides what it can reach, what its radar and lookouts see, and how soon the enemy's assaults reach it. It moves to an
   explored place (never into the fog) at most speedOf(s) places away along the routes, and the move takes a step: the world moves on,
   and assault groups re-route after it (they pursue it). Not while a sortie flies, nor after the run is over. */
// where Graf Zeppelin can move now: explored places within its speed, nearest first, then by id: [{ id, steps }] (steps along the routes)
function moves(s) {
  if (s.active || s.over) return [];
  const w = worldOf(s.seed), out = [];
  for (const id of s.explored) { if (id === s.pos) continue; const d = distance(w, s.pos, id); if (d <= speedOf(s)) out.push({ id, steps: d }); }
  return out.sort((a, b) => a.steps - b.steps || +a.id.slice(1) - +b.id.slice(1));
}
function move(s0, to) {
  canChange(s0);
  if (!moves(s0).some(m => m.id === to)) throw new Error('fortress: Graf Zeppelin cannot move to ' + to + ' now');
  const s = copy(s0), from = s.pos; s.pos = to; explore(s, worldOf(s.seed), to);
  const out = advance(s); note(out, { what: 'moved', from, to }); return out; /* (noted with the step it took, so the hub reports it with that step's news) */
}

/* ---------------- the run's state ---------------- */

// A new Fortress Run. seed: a 32-bit integer (the game picks one when the run is created; other numbers are cut to 32 bits); diff: one of DIFFS.
// Graf Zeppelin starts at the world's start, the friendly harbour; FORMATIONS_START formations are on the map.
function newFortress(seed, diff) {
  if (!DIFFS.includes(diff)) throw new Error('fortress: no difficulty ' + diff);
  const s = { v: VERSION, wv: WORLD_VERSION, seed: seed | 0, diff, pos: worldOf(seed | 0).start, step: 0, hull: HULL_MAX, over: null, orbs: 0, enemy: { stock: 0 }, upgrades: { radar: 0, guns: 0, hangar: 0, engines: 0 }, explored: [], sight: {}, missions: 0, made: 0, formations: [], log: [], active: null, history: [] };
  const w = worldOf(s.seed); explore(s, w, s.pos); for (const kind of FORMATIONS_START) addFormation(s, w, kind);
  return s;
}

// An older save brought up to this format, or null when it can't be (each step is one version).
//   1 -> 2: the map's fields (wv, pos).  2 -> 3: formations (step, made, formations, log; the start's formations appear), and an
//   active brief gets the fields a brief has now (a patrol: key, sub 0, no formation, fits []).  3 -> 4: consequences (hull, over, enemy stock).  4 -> 5: upgrades.  5 -> 6: the fog of war (explored: Graf Zeppelin's surroundings; sight: none).  6 -> 7: engines.
function upgrade(s0) {
  let s = s0;
  if (s.v === 1) { s = copy(s); s.v = 2; s.wv = WORLD_VERSION; s.pos = worldOf(s.seed | 0).start; }
  if (s.v === 2) { s = copy(s); s.v = 3; s.step = 0; s.made = 0; s.formations = []; s.log = [];
    if (s.active) Object.assign(s.active, { key: 'patrol', formation: null, sub: 0, fits: [] });
    s.enemy = { stock: 0 }; const w = worldOf(s.seed | 0); for (const kind of FORMATIONS_START) addFormation(s, w, kind); delete s.enemy; }
  if (s.v === 3) { s = copy(s); s.v = 4; s.hull = HULL_MAX; s.over = null; s.enemy = { stock: 0 }; }
  if (s.v === 4) { s = copy(s); s.v = 5; s.upgrades = { radar: 0, guns: 0, hangar: 0 }; }
  if (s.v === 5) { s = copy(s); s.v = 6; s.explored = []; s.sight = {}; explore(s, worldOf(s.seed | 0), s.pos); }
  if (s.v === 6) { s = copy(s); s.v = 7; s.upgrades = Object.assign({}, s.upgrades, { engines: 0 }); }
  return s.v === VERSION ? s : null;
}

// A saved state checked before use: returns a clean copy of this version, or null if it is not a Fortress Run state this file can read.
function validate(s0) {
  if (!s0 || typeof s0 !== 'object') return null;
  const s = upgrade(s0);
  if (!s || s.wv !== WORLD_VERSION || !DIFFS.includes(s.diff)) return null;
  const int = v => Number.isInteger(v) && v >= 0;
  if (!Number.isInteger(s.seed) || (s.seed | 0) !== s.seed || !int(s.missions) || !int(s.orbs) || !int(s.step) || !int(s.made)) return null;
  if (!Array.isArray(s.explored) || !s.explored.every(id => typeof id === 'string') || !s.sight || typeof s.sight !== 'object' || Array.isArray(s.sight) || !Object.values(s.sight).every(v => Number.isInteger(v) && v >= 0)) return null;
  if (!s.upgrades || Object.keys(UPGRADES).some(id => !int(s.upgrades[id]) || s.upgrades[id] > UPGRADES[id].costs.length)) return null;
  if (!int(s.hull) || s.hull > HULL_MAX || (s.over !== null && s.over !== 'sunk' && s.over !== 'won') || (s.over === 'sunk') !== (s.hull === 0) || !s.enemy || !int(s.enemy.stock)) return null;
  const w = worldOf(s.seed), at = id => !!locationOf(w, id);
  if (!Array.isArray(s.history) || !Array.isArray(s.formations) || !Array.isArray(s.log) || !at(s.pos) || !s.explored.every(at) || !Object.keys(s.sight).every(at) || !s.explored.includes(s.pos)) return null;
  const joined = (a, b) => neighbours(w, a).some(l => l.id === b); /* (a path is a way along the routes: each place next to the one before) */
  const okF = f => f && typeof f.id === 'string' && FORMATIONS[f.kind] && at(f.at) && at(f.to) && Array.isArray(f.path) && f.path.length > 0 && f.path.every(at) && f.path[f.path.length - 1] === f.to
    && f.path.every((id, k) => joined(k ? f.path[k - 1] : f.at, id)) && int(f.strength);
  if (!s.formations.every(okF)) return null;
  /* an active brief: a v1 one has no target (it flew a climate, not a place); a later one's target is a place of this world, in its climate */
  const okTarget = b => b.target === undefined ? s0.v === 1 : at(b.target) && locationOf(w, b.target).kit === b.kit;
  const okBrief = b => b && typeof b.id === 'string' && typeof b.key === 'string' && PURPOSE_ENC[b.purpose] && PATROL_KITS.includes(b.kit) && Number.isInteger(b.seed) && int(b.n) && int(b.sub) && b.sub < SUB_TRIES && Array.isArray(b.fits) && okTarget(b);
  if (s.active !== null && !okBrief(s.active)) return null;
  const history = s.history.filter(h => h && typeof h.id === 'string' && RESULTS.includes(h.result)).slice(-HISTORY_MAX).map(entry);
  const log = s.log.filter(e => e && typeof e.what === 'string' && int(e.step)).slice(-LOG_MAX);
  return { v: VERSION, wv: WORLD_VERSION, seed: s.seed, diff: s.diff, pos: s.pos, step: s.step, hull: s.hull, over: s.over, orbs: s.orbs, enemy: { stock: s.enemy.stock }, upgrades: { radar: s.upgrades.radar, guns: s.upgrades.guns, hangar: s.upgrades.hangar, engines: s.upgrades.engines }, explored: [...new Set(s.explored)], sight: Object.assign({}, s.sight), missions: s.missions, made: s.made,
    formations: copy(s.formations), log: copy(log), active: s.active ? copy(s.active) : null, history };
}

// The player launches a brief: it becomes the active sortie until its outcome is applied. It must be the brief for a situation the
// player can fly now (the next mission number, the situation's purpose and place, the mission's seed, a sub-seed the brief may take).
function launch(s, b) {
  if (s.active) throw new Error('fortress: sortie ' + s.active.id + ' is still active');
  if (s.over) throw new Error('fortress: the run is over');
  const sit = b && situations(s).find(q => q.key === b.key), n = s.missions + 1;
  if (!sit || !sit.reach || b.n !== n || b.id !== 'M' + n || b.purpose !== sit.purpose || b.target !== sit.target || b.formation !== sit.formation
    || b.kit !== locationOf(worldOf(s.seed), sit.target).kit || b.seed !== hashInt(s.seed + SALT_MISSION, n) || !Number.isInteger(b.sub) || b.sub < 0 || b.sub >= SUB_TRIES || !Array.isArray(b.fits))
    throw new Error('fortress: not a brief for a situation in reach now (brief() gives one)');
  const out = copy(s); out.active = copy(b); out.missions = n; return out;
}

// A sortie's outcome: { result: 'cleared' | 'lost' | 'withdrawn', score, frames, abandoned }. It applies only to the active sortie
// with that id, once: a second call (a resumed sortie that ends again, a stale page) changes nothing. Its effects apply (sortieEffects),
// then, as the sortie took time, the world moves one step on. Returns { state, applied }.
function applyOutcome(s, id, outcome) {
  if (!s.active || s.active.id !== id || !outcome || !RESULTS.includes(outcome.result)) return { state: s, applied: false };
  const out = copy(s), b = out.active;
  out.history.push(entry({ id: b.id, n: b.n, purpose: b.purpose, target: b.target, kit: b.kit, result: outcome.result, score: outcome.score, frames: outcome.frames, abandoned: outcome.abandoned }));
  if (out.history.length > HISTORY_MAX) out.history.splice(0, out.history.length - HISTORY_MAX);
  out.active = null; sortieEffects(out, b, outcome.result);
  if (b.purpose === 'attack' && outcome.result === 'cleared') { out.over = 'won'; noteLog(out, { what: 'won', at: b.target, by: b.id }); } /* (the sky fortress is destroyed: the war is won) */
  const w = worldOf(out.seed); explore(out, w, b.target); lightUp(out, w, b.target); /* (wherever it ended: it flew there) */
  return { state: advance(out), applied: true };
}

// The player holds position: no sortie, the world moves one step on.
function hold(s) {
  if (s.active) throw new Error('fortress: sortie ' + s.active.id + ' is still active');
  if (s.over) throw new Error('fortress: the run is over');
  return advance(s);
}

const Fortress = { VERSION, WORLD_VERSION, DIFFS, ACTION, PRESSURE, pressure, PATROL_KITS, RESULTS, HISTORY_MAX, MAP_SIZE, BANDS, THEATRES, SITES, NAMES,
  FORMATIONS, FORMATIONS_MAX, FORMATIONS_START, REACH, LOG_MAX, PURPOSE_ENC, SUB_TRIES, REF_COLUMN, CLIMATE_HITS, CHALLENGE, encounterFacts, heatFacts,
  HULL_MAX, GUNS, CARGO, FOUND, REPLACE, CLEARED_DAMAGE, STOCK_STEP, ASSAULT_GROWTH, strengthOf, stakes, threatsDue,
  UPGRADES, REPAIR_COST, REPAIR_HULL, reachOf, gunsOf, loadout, nextUpgrade, buy, repair,
  VISUAL, RADAR, SIGHT_STEPS, LEAD, radarOf, knowledge, SPEED, speedOf, moves, move, SKYFORT_KIND, SKYFORT_STRENGTH, skyfortOf,
  hash, hashInt, worldOf, locationOf, neighbours, routeBetween, distance, advance, picture, situations, brief, challenge, newFortress, validate, launch, applyOutcome, hold };
if (typeof module !== 'undefined' && module.exports) module.exports = Fortress;
root.Fortress = Fortress;
})(typeof globalThis !== 'undefined' ? globalThis : this);
