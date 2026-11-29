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

   Milestone 2 (the map): a seeded battlefield of named places joined by roads and railways; Graf Zeppelin at one of them; a patrol
   flies over a place next to it, in that place's climate. Nothing on the map changes yet; no Orbs earned, no upgrades. */
(function (root) {
'use strict';
const VERSION = 2; // the save format: raise it with any change to the shape of the state (validate() upgrades older ones it knows)
const WORLD_VERSION = 1; // the geography's rules: raise it with any change that alters what a seed gives (a saved run of another one is refused, its map would move)

// The mode difficulty (design section 5.1): the pressure of the whole run. Kept by name, never by the game's number, so it can
// grow its own rules without being confused with the action difficulty. ACTION maps it to the game's difficulty column for the
// sorties (owner, 2026-11-29: the mode difficulty also picks the sorties' action difficulty).
const DIFFS = ['rookie', 'veteran', 'ace'];
const ACTION = { rookie: 0, veteran: 1, ace: 2 };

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
// the places a route joins to this one, in id order
function neighbours(world, id) {
  const ids = world.routes.filter(q => q.a === id || q.b === id).map(q => q.a === id ? q.b : q.a);
  return world.locations.filter(l => ids.includes(l.id));
}

/* What the player is shown of the battlefield: the seam where the fog of war will go (design section 8: the actual world, what
   was explored, what is believed, and what a device shows are four things). For now the player sees the whole map; the game draws
   only what this returns, so hiding things later changes this function, not the drawing. */
function picture(s) {
  const w = worldOf(s.seed);
  return { locations: copy(w.locations), routes: copy(w.routes), pos: s.pos };
}

/* ---------------- the run's state ---------------- */

// A new Fortress Run. seed: a 32-bit integer (the game picks one when the run is created; other numbers are cut to 32 bits); diff: one of DIFFS.
// Graf Zeppelin starts at the world's start, the friendly harbour.
function newFortress(seed, diff) {
  if (!DIFFS.includes(diff)) throw new Error('fortress: no difficulty ' + diff);
  return { v: VERSION, wv: WORLD_VERSION, seed: seed | 0, diff, pos: worldOf(seed | 0).start, orbs: 0, missions: 0, active: null, history: [] };
}

// An older save brought up to this format, or null when it can't be (each step is one version: 1 -> 2 adds the map's fields).
function upgrade(s) {
  if (s.v === 1) { const u = copy(s); u.v = 2; u.wv = WORLD_VERSION; u.pos = worldOf(s.seed | 0).start; return u; }
  return s.v === VERSION ? s : null;
}

// A saved state checked before use: returns a clean copy of this version, or null if it is not a Fortress Run state this file can read.
function validate(s0) {
  if (!s0 || typeof s0 !== 'object') return null;
  const s = upgrade(s0);
  if (!s || s.wv !== WORLD_VERSION || !DIFFS.includes(s.diff)) return null;
  if (!Number.isInteger(s.seed) || (s.seed | 0) !== s.seed || !Number.isInteger(s.missions) || s.missions < 0 || !Number.isInteger(s.orbs) || s.orbs < 0) return null;
  const w = worldOf(s.seed);
  if (!Array.isArray(s.history) || !locationOf(w, s.pos)) return null;
  /* an active brief: a v1 one has no target (it flew a climate, not a place); a later one's target is a place of this world, in its climate */
  const okTarget = b => b.target === undefined ? s0.v === 1 : !!locationOf(w, b.target) && locationOf(w, b.target).kit === b.kit;
  const okBrief = b => b && typeof b.id === 'string' && PATROL_KITS.includes(b.kit) && Number.isInteger(b.seed) && Number.isInteger(b.n) && okTarget(b);
  if (s.active !== null && !okBrief(s.active)) return null;
  const history = s.history.filter(h => h && typeof h.id === 'string' && RESULTS.includes(h.result)).slice(-HISTORY_MAX).map(entry);
  return { v: VERSION, wv: WORLD_VERSION, seed: s.seed, diff: s.diff, pos: s.pos, orbs: s.orbs, missions: s.missions, active: s.active ? copy(s.active) : null, history };
}

// The next sortie the fortress offers: a patrol over a place next to Graf Zeppelin (an enemy one when there is one), in that place's
// climate. n counts from 1; the id is stable ("M1", "M2", ...); the target and the seed come from the world seed and n.
function nextBrief(s) {
  const n = s.missions + 1, w = worldOf(s.seed), near = neighbours(w, s.pos), enemy = near.filter(l => l.side === 'enemy');
  const from = enemy.length ? enemy : near.length ? near : [locationOf(w, s.pos)];
  const t = from[Math.floor(hash(s.seed + SALT_TARGET, n) * from.length)];
  return { id: 'M' + n, n, purpose: 'patrol', target: t.id, kit: t.kit, seed: hashInt(s.seed + SALT_MISSION, n) };
}

// The player launches a brief: it becomes the active sortie until its outcome is applied.
function launch(s, brief) {
  if (s.active) throw new Error('fortress: sortie ' + s.active.id + ' is still active');
  if (!brief || JSON.stringify(brief) !== JSON.stringify(nextBrief(s))) throw new Error('fortress: not the next brief (nextBrief gives it)');
  const out = copy(s); out.active = copy(brief); out.missions = brief.n; return out;
}

// A sortie's outcome: { result: 'cleared' | 'lost' | 'withdrawn', score, frames, abandoned }. It applies only to the active sortie
// with that id, once: a second call (a resumed sortie that ends again, a stale page) changes nothing. Returns { state, applied }.
function applyOutcome(s, id, outcome) {
  if (!s.active || s.active.id !== id || !outcome || !RESULTS.includes(outcome.result)) return { state: s, applied: false };
  const out = copy(s), b = out.active;
  out.history.push(entry({ id: b.id, n: b.n, purpose: b.purpose, target: b.target, kit: b.kit, result: outcome.result, score: outcome.score, frames: outcome.frames, abandoned: outcome.abandoned }));
  if (out.history.length > HISTORY_MAX) out.history.splice(0, out.history.length - HISTORY_MAX);
  out.active = null;
  return { state: out, applied: true };
}

const Fortress = { VERSION, WORLD_VERSION, DIFFS, ACTION, PATROL_KITS, RESULTS, HISTORY_MAX, MAP_SIZE, BANDS, THEATRES, SITES, NAMES,
  hash, hashInt, worldOf, locationOf, neighbours, picture, newFortress, validate, nextBrief, launch, applyOutcome };
if (typeof module !== 'undefined' && module.exports) module.exports = Fortress;
root.Fortress = Fortress;
})(typeof globalThis !== 'undefined' ? globalThis : this);
