/* FEUERVOGEL 89 Fortress Run core (docs/fortress-run-assessment.md): the rules of the Fortress Run, apart from the game.
   Pure and deterministic: plain data in, plain data out. No DOM, no game globals, no Math.random, no clock. The same state and
   the same input always give the same result, so the Node test (tests/fortress.test.mjs) and the game run this same file.
   The game carries a copy in index.html (the block with id fortressSrc, refreshed by node scripts/embed-citygen.mjs;
   tests/fortress.test.mjs fails while it is old).

   What it owns: the Fortress Run's save state (its own format and version, never mixed with other modes' data), the mode
   difficulty, the next sortie's brief, and what a sortie's outcome does to the state.
   What it does not own: flying. A brief names a composer kit and a seed; the game composes and flies it (index.html, the
   fortress section) and hands back an outcome.

   Functions never change their input: each returns a new state.

   Milestone 1 (the mode shell): one kind of sortie, a patrol, over each kit in turn. No map, no Orbs earned, no upgrades yet. */
(function (root) {
'use strict';
const VERSION = 1; // the save format: raise it with any change to the shape of the state (validate() refuses other versions)

// The mode difficulty (design section 5.1): the pressure of the whole run. Kept by name, never by the game's number, so it can
// grow its own rules without being confused with the action difficulty. ACTION maps it to the game's difficulty column for the
// sorties (owner, 2026-11-29: the mode difficulty also picks the sorties' action difficulty).
const DIFFS = ['rookie', 'veteran', 'ace'];
const ACTION = { rookie: 0, veteran: 1, ace: 2 };

// The composer's kits a patrol may fly, in turn. Every id must be a kit of tools/sortie-compose.js (the Node test checks it).
const PATROL_KITS = ['temperate', 'desert', 'forest', 'winter', 'city'];
const RESULTS = ['cleared', 'lost', 'withdrawn'];
const HISTORY_MAX = 50; // the sorties kept in the save (the oldest go first)

// The game's sortieHash, bit for bit: a pure hash of two integers, 0 <= result < 1.
function hash(a, b) { let h = Math.imul(a | 0, 0x9E3779B1) ^ Math.imul(b | 0, 0x85EBCA6B); h = Math.imul(h ^ (h >>> 15), 0x2C1B3C6D); h = Math.imul(h ^ (h >>> 12), 0x297A2D39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; }
const hashInt = (a, b) => (hash(a, b) * 4294967296) | 0;

// Sub-seeds: each thing derived from the world seed has its own salt, so making one never changes another.
const SALT_MISSION = 1000;

function copy(s) { return JSON.parse(JSON.stringify(s)); }
const count = v => Number.isFinite(+v) ? Math.max(0, Math.floor(+v)) : 0; // a score or a frame count: a whole number, never negative (no 32-bit wrap)
const entry = h => ({ id: h.id, n: count(h.n), purpose: String(h.purpose || 'patrol'), kit: String(h.kit || ''), result: h.result, score: count(h.score), frames: count(h.frames), abandoned: !!h.abandoned });

// A new Fortress Run. seed: a 32-bit integer (the game picks one when the run is created; other numbers are cut to 32 bits); diff: one of DIFFS.
function newFortress(seed, diff) {
  if (!DIFFS.includes(diff)) throw new Error('fortress: no difficulty ' + diff);
  return { v: VERSION, seed: seed | 0, diff, orbs: 0, missions: 0, active: null, history: [] };
}

// A saved state checked before use: returns a clean copy, or null if it is not a Fortress Run state of this version.
function validate(s) {
  if (!s || typeof s !== 'object' || s.v !== VERSION || !DIFFS.includes(s.diff)) return null;
  if (!Number.isInteger(s.seed) || !Number.isInteger(s.missions) || s.missions < 0 || !Number.isInteger(s.orbs) || s.orbs < 0) return null;
  if (!Array.isArray(s.history)) return null;
  const okBrief = b => b && typeof b.id === 'string' && PATROL_KITS.includes(b.kit) && Number.isInteger(b.seed) && Number.isInteger(b.n);
  if (s.active !== null && !okBrief(s.active)) return null;
  const history = s.history.filter(h => h && typeof h.id === 'string' && RESULTS.includes(h.result)).slice(-HISTORY_MAX).map(entry);
  return { v: VERSION, seed: s.seed, diff: s.diff, orbs: s.orbs, missions: s.missions, active: s.active ? copy(s.active) : null, history };
}

// The next sortie the fortress offers. n counts from 1; the id is stable ("M1", "M2", ...), the seed comes from the world seed and n.
function nextBrief(s) {
  const n = s.missions + 1;
  return { id: 'M' + n, n, purpose: 'patrol', kit: PATROL_KITS[(n - 1) % PATROL_KITS.length], seed: hashInt(s.seed + SALT_MISSION, n) };
}

// The player launches a brief: it becomes the active sortie until its outcome is applied.
function launch(s, brief) {
  if (s.active) throw new Error('fortress: sortie ' + s.active.id + ' is still active');
  if (!brief || brief.n !== s.missions + 1) throw new Error('fortress: not the next brief (nextBrief gives it)');
  const out = copy(s); out.active = copy(brief); out.missions = brief.n; return out;
}

// A sortie's outcome: { result: 'cleared' | 'lost' | 'withdrawn', score, frames, abandoned }. It applies only to the active sortie
// with that id, once: a second call (a resumed sortie that ends again, a stale page) changes nothing. Returns { state, applied }.
function applyOutcome(s, id, outcome) {
  if (!s.active || s.active.id !== id || !outcome || !RESULTS.includes(outcome.result)) return { state: s, applied: false };
  const out = copy(s), b = out.active;
  out.history.push(entry({ id: b.id, n: b.n, purpose: b.purpose, kit: b.kit, result: outcome.result, score: outcome.score, frames: outcome.frames, abandoned: outcome.abandoned }));
  if (out.history.length > HISTORY_MAX) out.history.splice(0, out.history.length - HISTORY_MAX);
  out.active = null;
  return { state: out, applied: true };
}

const Fortress = { VERSION, DIFFS, ACTION, PATROL_KITS, RESULTS, HISTORY_MAX, hash, hashInt, newFortress, validate, nextBrief, launch, applyOutcome };
if (typeof module !== 'undefined' && module.exports) module.exports = Fortress;
root.Fortress = Fortress;
})(typeof globalThis !== 'undefined' ? globalThis : this);
