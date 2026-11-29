/* Guards the Fortress Run's pure core (tools/fortress.js): the seeded battlefield (places, climates, roads and railways),
   the save state's shape, validation and upgrade from older saves, deterministic and outcome-independent briefs aimed at a
   place next to Graf Zeppelin, purity (no input is mutated), once-only outcomes, its fit with the Daily Sortie's composer,
   its hash matching the composer's, and that the copy embedded in index.html is current.
   Run: node --test tests/fortress.test.mjs   (CI: node --test tests/) */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const Fortress = require('../tools/fortress.js');
const SortieCompose = require('../tools/sortie-compose.js');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { DIFFS, ACTION, PATROL_KITS, HISTORY_MAX, VERSION, WORLD_VERSION, THEATRES, NAMES, BANDS, MAP_SIZE, worldOf, neighbours, picture, newFortress, validate, nextBrief, launch, applyOutcome } = Fortress;
const json = x => JSON.parse(JSON.stringify(x));
const world = (seed = 12345, diff = 'veteran') => newFortress(seed, diff);
/* fly one sortie: launch the next brief and apply an outcome */
const fly = (s, result = 'cleared') => { const b = nextBrief(s); return applyOutcome(launch(s, b), b.id, { result, score: 10, frames: 20 }).state; };

test('newFortress: shape for every difficulty', () => {
  for (const d of DIFFS) assert.deepEqual(newFortress(77, d), { v: VERSION, wv: WORLD_VERSION, seed: 77, diff: d, pos: worldOf(77).start, orbs: 0, missions: 0, active: null, history: [] });
});
test('newFortress: version 2, world version, and Graf Zeppelin at the start', () => {
  for (const seed of [0, 1, 77, -5, 2 ** 31 + 9]) {
    const s = newFortress(seed, 'ace');
    assert.equal(s.v, 2); assert.equal(s.v, VERSION);
    assert.equal(s.wv, WORLD_VERSION);
    assert.equal(s.pos, worldOf(seed).start);
  }
});
test('newFortress: unknown difficulty throws', () => {
  assert.throws(() => newFortress(1, 'god'));
  assert.throws(() => newFortress(1));
});
test('ACTION maps rookie/veteran/ace to 0/1/2 and has exactly the DIFFS keys', () => {
  assert.deepEqual(ACTION, { rookie: 0, veteran: 1, ace: 2 });
  assert.deepEqual(Object.keys(ACTION).sort(), [...DIFFS].sort());
});

test('nextBrief: same state, same brief', () => {
  const s = world();
  assert.deepEqual(nextBrief(s), nextBrief(json(s)));
});
test('nextBrief: ids and n count from 1', () => {
  let s = world();
  for (let i = 1; i <= 4; i++) { const b = nextBrief(s); assert.equal(b.id, 'M' + i); assert.equal(b.n, i); s = fly(s); }
});
test('nextBrief: the target is a neighbour of pos, an enemy one when there is one, and the kit is its kit', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const s = newFortress(seed, 'veteran'), w = worldOf(seed), near = neighbours(w, s.pos), b = nextBrief(s);
    const t = near.find(l => l.id === b.target);
    assert.ok(t, 'seed ' + seed + ': target ' + b.target + ' is not next to ' + s.pos);
    if (near.some(l => l.side === 'enemy')) assert.equal(t.side, 'enemy', 'seed ' + seed);
    assert.equal(b.kit, t.kit); assert.ok(PATROL_KITS.includes(b.kit));
    assert.equal(b.purpose, 'patrol');
  }
});
test('nextBrief: later briefs keep to the same rule', () => {
  let s = world();
  for (let i = 0; i < 12; i++) {
    const b = nextBrief(s), t = worldOf(s.seed).locations.find(l => l.id === b.target);
    assert.ok(neighbours(worldOf(s.seed), s.pos).some(l => l.id === b.target)); assert.equal(b.kit, t.kit);
    s = fly(s);
  }
});
test('nextBrief: different world seeds give different mission seeds', () => {
  assert.notEqual(nextBrief(world(1)).seed, nextBrief(world(2)).seed);
});
test('nextBrief: different missions mostly get different seeds', () => {
  const seeds = new Set(); let s = world();
  for (let i = 0; i < 20; i++) { seeds.add(nextBrief(s).seed); s = fly(s); }
  assert.ok(seeds.size >= 19, 'only ' + seeds.size + ' distinct seeds in 20 briefs');
});
test('nextBrief: does not depend on earlier outcomes', () => {
  const a = fly(world(), 'cleared'), b = fly(world(), 'lost'), c = fly(world(), 'withdrawn');
  assert.deepEqual(nextBrief(a), nextBrief(b));
  assert.deepEqual(nextBrief(a), nextBrief(c));
});

test('purity: launch does not mutate its input', () => {
  const s = world(), brief = nextBrief(s), s0 = json(s), b0 = json(brief);
  const out = launch(s, brief);
  assert.deepEqual(s, s0); assert.deepEqual(brief, b0);
  assert.notEqual(out, s);
  out.active.kit = 'x'; assert.deepEqual(brief, b0);
});
test('purity: applyOutcome does not mutate its input', () => {
  const s = launch(world(), nextBrief(world())), s0 = json(s);
  const r = applyOutcome(s, 'M1', { result: 'cleared', score: 5, frames: 6 });
  assert.deepEqual(s, s0); assert.ok(r.applied); assert.notEqual(r.state, s);
});

test('launch: sets active and missions', () => {
  const s = world(), b = nextBrief(s), out = launch(s, b);
  assert.deepEqual(out.active, b); assert.equal(out.missions, b.n);
});
test('launch: throws while a sortie is active', () => {
  const s = launch(world(), nextBrief(world()));
  assert.throws(() => launch(s, nextBrief(s)));
});

test('launch: refuses a brief that is not the next one', () => {
  const s = world(), b = nextBrief(s);
  assert.throws(() => launch(s, Object.assign({}, b, { n: b.n + 1 })));
  assert.throws(() => launch(s, null));
});
test('applyOutcome: a large score is kept whole (no 32-bit wrap)', () => {
  const s = world(), b = nextBrief(s), r = applyOutcome(launch(s, b), b.id, { result: 'cleared', score: 5e9, frames: 12.7 });
  assert.equal(r.state.history[0].score, 5e9); assert.equal(r.state.history[0].frames, 12);
});
test('validate: cleans the numbers of history entries', () => {
  const s = fly(world()), bad = json(s); bad.history[0].score = 'lots'; bad.history[0].frames = -5; bad.history[0].abandoned = 'yes';
  const h = validate(bad).history[0];
  assert.equal(h.score, 0); assert.equal(h.frames, 0); assert.equal(h.abandoned, true);
});
test('applyOutcome: applies once, then is idempotent', () => {
  const s = launch(world(), nextBrief(world()));
  const r1 = applyOutcome(s, 'M1', { result: 'cleared', score: 100, frames: 600 });
  assert.equal(r1.applied, true); assert.equal(r1.state.history.length, 1); assert.equal(r1.state.active, null);
  assert.equal(r1.state.history[0].id, 'M1'); assert.equal(r1.state.history[0].result, 'cleared');
  const r2 = applyOutcome(r1.state, 'M1', { result: 'cleared', score: 100, frames: 600 });
  assert.equal(r2.applied, false); assert.deepEqual(r2.state, r1.state);
});
test('applyOutcome: a wrong id is not applied', () => {
  const s = launch(world(), nextBrief(world()));
  const r = applyOutcome(s, 'M9', { result: 'cleared' });
  assert.equal(r.applied, false); assert.deepEqual(r.state, s);
});
test('applyOutcome: an invalid result is not applied', () => {
  const s = launch(world(), nextBrief(world()));
  for (const o of [{ result: 'won' }, {}, null, undefined]) { const r = applyOutcome(s, 'M1', o); assert.equal(r.applied, false); assert.deepEqual(r.state, s); }
});
test('applyOutcome: nothing active is not applied', () => {
  assert.equal(applyOutcome(world(), 'M1', { result: 'cleared' }).applied, false);
});
test('applyOutcome: bad score/frames clamp to 0, abandoned stays boolean', () => {
  const s = launch(world(), nextBrief(world()));
  for (const bad of [-5, 'abc', undefined, null, NaN]) {
    const h = applyOutcome(s, 'M1', { result: 'lost', score: bad, frames: bad }).state.history[0];
    assert.equal(h.score, 0); assert.equal(h.frames, 0);
  }
  assert.equal(applyOutcome(s, 'M1', { result: 'withdrawn', abandoned: 1 }).state.history[0].abandoned, true);
  assert.equal(applyOutcome(s, 'M1', { result: 'withdrawn' }).state.history[0].abandoned, false);
});
test('applyOutcome: history is capped at HISTORY_MAX, oldest first out', () => {
  let s = world();
  for (let i = 0; i < HISTORY_MAX + 5; i++) s = fly(s);
  assert.equal(s.history.length, HISTORY_MAX);
  assert.equal(s.history[0].id, 'M6');
  assert.equal(s.history[HISTORY_MAX - 1].id, 'M' + (HISTORY_MAX + 5));
});

test('validate: accepts a fresh state and round-trips through JSON', () => {
  const s = world();
  assert.deepEqual(validate(s), s);
  assert.deepEqual(validate(JSON.parse(JSON.stringify(s))), s);
  const busy = launch(fly(world()), nextBrief(fly(world())));
  assert.deepEqual(validate(json(busy)), busy);
});
test('validate: refuses what is not a Fortress state', () => {
  const s = world();
  const bad = [null, undefined, 'x', 5, {}, { ...s, v: VERSION + 1 }, { ...s, v: 3 }, { ...s, v: 0 }, { ...s, wv: WORLD_VERSION + 1 }, { ...s, wv: undefined }, { ...s, pos: 'L99' }, { ...s, pos: undefined }, { ...s, diff: 'god' }, { ...s, seed: 1.5 }, { ...s, seed: '1' },
    { ...s, orbs: -1 }, { ...s, missions: -1 }, { ...s, history: {} }, { ...s, history: null },
    { ...s, active: { id: 'M1', n: 1, kit: 'nope', seed: 3 } }, { ...s, active: {} }];
  for (const b of bad) assert.equal(validate(b), null, JSON.stringify(b));
});
test('validate: upgrades a v1 state to v2 at the start, history kept', () => {
  const hist = [{ id: 'M1', n: 1, purpose: 'patrol', kit: 'desert', result: 'cleared', score: 40, frames: 90, abandoned: false },
    { id: 'M2', n: 2, purpose: 'patrol', kit: 'city', result: 'lost', score: 7, frames: 30, abandoned: true }];
  const v1 = { v: 1, seed: 4242, diff: 'ace', orbs: 0, missions: 2, active: null, history: hist }, v10 = json(v1);
  const u = validate(v1);
  assert.deepEqual(v1, v10);
  assert.equal(u.v, 2); assert.equal(u.wv, WORLD_VERSION); assert.equal(u.pos, worldOf(4242).start);
  assert.equal(u.seed, 4242); assert.equal(u.diff, 'ace'); assert.equal(u.missions, 2);
  assert.deepEqual(u.history.map(h => [h.id, h.kit, h.result, h.score, h.frames, h.abandoned]), hist.map(h => [h.id, h.kit, h.result, h.score, h.frames, h.abandoned]));
  assert.deepEqual(validate(u), u);
});
test('validate: an upgraded v1 state with a sortie in flight keeps it', () => {
  const v1 = { v: 1, seed: 9, diff: 'rookie', orbs: 0, missions: 1, active: { id: 'M1', n: 1, purpose: 'patrol', kit: 'forest', seed: 55 }, history: [] };
  const u = validate(v1);
  assert.equal(u.v, 2); assert.equal(u.active.id, 'M1'); assert.equal(u.active.kit, 'forest');
});
test('validate: a bad v1 state is still refused', () => {
  assert.equal(validate({ v: 1, seed: 1.5, diff: 'ace', orbs: 0, missions: 0, active: null, history: [] }), null);
  assert.equal(validate({ v: 1, seed: 1, diff: 'god', orbs: 0, missions: 0, active: null, history: [] }), null);
});
test('validate: a pos that is any location of its world is accepted', () => {
  const w = worldOf(12345);
  for (const l of w.locations) assert.equal(validate({ ...world(12345), pos: l.id }).pos, l.id);
});
test('validate: drops malformed history entries', () => {
  const s = { ...world(), history: [{ id: 'M1', result: 'cleared' }, null, { id: 5, result: 'cleared' }, { id: 'M2', result: 'won' }, 'x', { id: 'M3', result: 'lost' }] };
  assert.deepEqual(validate(s).history.map(h => h.id), ['M1', 'M3']);
});
test('validate: returns a copy', () => {
  const s = launch(fly(world()), nextBrief(fly(world()))), s0 = json(s);
  const v = validate(s);
  v.active.kit = 'x'; v.history.push({}); v.orbs = 9;
  assert.deepEqual(s, s0);
});

test('every patrol kit is a composer kit', () => {
  for (const k of PATROL_KITS) assert.ok(SortieCompose.KITS[k], 'no composer kit ' + k);
});
test('the first 5 briefs of 30 worlds compose, and compose the same twice', () => {
  for (let seed = 1; seed <= 30; seed++) {
    let s = newFortress(seed * 7919, 'veteran');
    for (let i = 0; i < 5; i++) {
      const b = nextBrief(s);
      const a = SortieCompose.composeSortie(b.kit, b.seed, 0, 'plain', 'none', 'off', 'day');
      assert.ok(a && a.segs, 'no segs for seed ' + seed + ' ' + b.id);
      const again = SortieCompose.composeSortie(b.kit, b.seed, 0, 'plain', 'none', 'off', 'day');
      assert.equal(JSON.stringify(again), JSON.stringify(a), 'composing seed ' + seed + ' ' + b.id + ' twice differs');
      s = fly(s);
    }
  }
});

/* ---------------- the battlefield ---------------- */
const SEEDS = Array.from({ length: 500 }, (_, i) => i * 104729 - 20000);
const RAIL = ['harbour', 'station', 'factory', 'orbsite'];

test('worldOf: same seed, same world; different seeds differ', () => {
  assert.deepEqual(worldOf(31337), worldOf(31337));
  assert.deepEqual(worldOf(31337), worldOf(31337 + 2 ** 32));
  const seen = new Set(SEEDS.slice(0, 100).map(sd => JSON.stringify(worldOf(sd))));
  assert.ok(seen.size >= 95, 'only ' + seen.size + ' distinct worlds from 100 seeds');
  assert.notDeepEqual(worldOf(1), worldOf(2));
});
test('worldOf: 8 to 11 places, ids L0.. and routes R0.. in order', () => {
  for (const sd of SEEDS) {
    const w = worldOf(sd);
    assert.ok(w.locations.length >= 8 && w.locations.length <= 11, 'seed ' + sd + ': ' + w.locations.length + ' places');
    w.locations.forEach((l, i) => assert.equal(l.id, 'L' + i));
    w.routes.forEach((q, i) => assert.equal(q.id, 'R' + i));
    assert.equal(w.v, WORLD_VERSION); assert.equal(w.seed, sd | 0);
  }
});
test('worldOf: each place has its band, its theatre climate and a position on the map', () => {
  for (const sd of SEEDS) {
    const w = worldOf(sd);
    assert.ok(w.theatre >= 0 && w.theatre < THEATRES.length);
    for (const l of w.locations) {
      assert.ok(PATROL_KITS.includes(l.kit), l.kit);
      assert.equal(l.kit, THEATRES[w.theatre][l.band], 'seed ' + sd + ' ' + l.id);
      assert.equal(l.band, Math.floor(l.y / (MAP_SIZE / BANDS)), 'seed ' + sd + ' ' + l.id + ' y ' + l.y);
      assert.ok(l.x >= 0 && l.x <= MAP_SIZE && l.y >= 0 && l.y <= MAP_SIZE, 'seed ' + sd + ' ' + l.id + ' off the map');
      assert.equal(l.side, l.band === 0 ? 'allied' : 'enemy');
    }
  }
});
test('worldOf: names are unique in a world and come from the climate', () => {
  for (const sd of SEEDS) {
    const w = worldOf(sd);
    assert.equal(new Set(w.locations.map(l => l.name)).size, w.locations.length, 'seed ' + sd + ' repeats a name');
    for (const l of w.locations) assert.ok(NAMES[l.kit].includes(l.name), l.name + ' is not a ' + l.kit + ' name');
  }
});
test('worldOf: Graf Zeppelin starts at L0, a harbour on the friendly coast', () => {
  for (const sd of SEEDS) {
    const w = worldOf(sd), l0 = w.locations[0];
    assert.equal(w.start, 'L0'); assert.equal(l0.kind, 'harbour'); assert.equal(l0.band, 0); assert.equal(l0.side, 'allied');
  }
});
test('worldOf: the enemy has an Orb site in the two north bands and a stronghold in the north one', () => {
  for (const sd of SEEDS) {
    const w = worldOf(sd);
    assert.ok(w.locations.some(l => l.kind === 'orbsite' && (l.band === 2 || l.band === 3)), 'seed ' + sd + ': no orbsite');
    assert.ok(w.locations.some(l => l.kind === 'stronghold' && l.band === 3), 'seed ' + sd + ': no stronghold');
  }
});
test('worldOf: every place can be reached from the start', () => {
  for (const sd of SEEDS) {
    const w = worldOf(sd), seen = new Set([w.start]), todo = [w.start];
    while (todo.length) for (const n of neighbours(w, todo.pop())) if (!seen.has(n.id)) { seen.add(n.id); todo.push(n.id); }
    assert.equal(seen.size, w.locations.length, 'seed ' + sd + ' has places cut off');
  }
});
test('worldOf: routes join real, different places, once each; railway only between rail kinds', () => {
  for (const sd of SEEDS) {
    const w = worldOf(sd), by = Object.fromEntries(w.locations.map(l => [l.id, l])), keys = new Set();
    for (const q of w.routes) {
      assert.ok(by[q.a] && by[q.b] && q.a !== q.b, 'seed ' + sd + ' ' + q.id);
      const k = [q.a, q.b].sort().join('-');
      assert.ok(!keys.has(k), 'seed ' + sd + ' joins ' + k + ' twice'); keys.add(k);
      assert.equal(q.kind, RAIL.includes(by[q.a].kind) && RAIL.includes(by[q.b].kind) ? 'rail' : 'road', 'seed ' + sd + ' ' + q.id);
    }
  }
});
test('neighbours: symmetric, and never the place itself', () => {
  for (const sd of SEEDS.slice(0, 100)) {
    const w = worldOf(sd);
    for (const a of w.locations) for (const b of w.locations) {
      assert.equal(neighbours(w, a.id).some(l => l.id === b.id), neighbours(w, b.id).some(l => l.id === a.id), 'seed ' + sd + ' ' + a.id + '/' + b.id);
    }
    for (const a of w.locations) assert.ok(!neighbours(w, a.id).some(l => l.id === a.id));
  }
});
test('picture: carries the world and where Graf Zeppelin is', () => {
  for (const sd of [1, 77, 999, -4]) {
    const s = newFortress(sd, 'rookie'), p = picture(s), w = worldOf(sd);
    assert.deepEqual(p.locations, w.locations); assert.deepEqual(p.routes, w.routes); assert.equal(p.pos, s.pos);
  }
});
test('picture: changing it does not change the world', () => {
  const s = world(), before = json(worldOf(s.seed)), p = picture(s);
  p.locations[0].name = 'X'; p.locations.push({}); p.routes[0].kind = 'air'; p.routes.pop(); p.pos = 'L5';
  assert.deepEqual(worldOf(s.seed), before);
  assert.deepEqual(picture(s).locations, before.locations);
  const w = worldOf(s.seed); w.locations[0].x = -1;
  assert.deepEqual(worldOf(s.seed), before);
});
test('applyOutcome: history entries carry the target', () => {
  const s = world(), b = nextBrief(s), r = applyOutcome(launch(s, b), b.id, { result: 'cleared', score: 1, frames: 2 });
  assert.equal(r.state.history[0].target, b.target); assert.ok(b.target);
  assert.equal(r.state.history[0].kit, b.kit);
  assert.deepEqual(validate(r.state), r.state);
});
test('the state does not move on its own: pos stays at the start after sorties', () => {
  let s = world();
  for (let i = 0; i < 5; i++) s = fly(s);
  assert.equal(s.pos, worldOf(s.seed).start);
});

test('the copy embedded in index.html is current', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const open = '<script type="text/plain" id="fortressSrc">\n';
  const i = html.indexOf(open);
  assert.ok(i >= 0, 'index.html has no fortressSrc block');
  const j = html.indexOf('</script>', i);
  const embedded = html.slice(i + open.length, j);
  const src = readFileSync(join(root, 'tools/fortress.js'), 'utf8');
  assert.ok(embedded === src, 'embedded copy of tools/fortress.js is old: run node scripts/embed-citygen.mjs');
});

test('Fortress.hash equals SortieCompose.hash bit for bit', () => {
  assert.equal(typeof SortieCompose.hash, 'function');
  for (let i = 0; i < 400; i++) {
    const a = (i * 7919 - 1500) | 0, b = (i * i * 104729 + 13) | 0;
    assert.equal(Fortress.hash(a, b), SortieCompose.hash(a, b));
    assert.equal(Fortress.hash(b, a), SortieCompose.hash(b, a));
  }
});

// ---- hardening (milestone 2 review) ----
test('launch: only the exact next brief (not one with another target or kit)', () => {
  const s = newFortress(4242, 'ace'), b = nextBrief(s), w = Fortress.worldOf(s.seed), other = w.locations.find(l => l.id !== b.target);
  assert.throws(() => launch(s, Object.assign({}, b, { target: other.id })));
  assert.throws(() => launch(s, Object.assign({}, b, { kit: b.kit === 'desert' ? 'winter' : 'desert' })));
  assert.doesNotThrow(() => launch(s, nextBrief(s)));
});
test('validate: an active brief must name a place of its world, in that place\'s climate', () => {
  const s = launch(newFortress(4242, 'ace'), nextBrief(newFortress(4242, 'ace')));
  assert.ok(validate(json(s)));
  const gone = json(s); gone.active.target = 'L99'; assert.equal(validate(gone), null);
  const wrong = json(s); wrong.active.kit = wrong.active.kit === 'desert' ? 'winter' : 'desert'; assert.equal(validate(wrong), null);
  const none = json(s); delete none.active.target; assert.equal(validate(none), null, 'a v2 brief without a target');
});
test('validate: a seed outside 32 bits is refused', () => {
  const s = json(newFortress(5, 'rookie')); s.seed = 2 ** 32 + 5; assert.equal(validate(s), null);
});
