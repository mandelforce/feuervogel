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
const { DIFFS, ACTION, PATROL_KITS, HISTORY_MAX, VERSION, WORLD_VERSION, THEATRES, NAMES, BANDS, MAP_SIZE, worldOf, neighbours, picture, newFortress, validate, brief, launch, applyOutcome, hold, advance, situations, routeBetween, distance, locationOf, hashInt,
  FORMATIONS, FORMATIONS_MAX, FORMATIONS_START, REACH, LOG_MAX, PURPOSE_ENC, SUB_TRIES,
  HULL_MAX, GUNS, CARGO, FOUND, REPLACE, CLEARED_DAMAGE, STOCK_STEP, ASSAULT_GROWTH, strengthOf, stakes } = Fortress;
const json = x => JSON.parse(JSON.stringify(x));
const compose = (k, s, u) => SortieCompose.composeSortie(k, s, u, 'plain', 'none', 'off', 'day');
const world = (seed = 12345, diff = 'veteran') => newFortress(seed, diff);
/* a state with its hull made whole again: the long-run tests below are about the map, and unchecked assault groups would sink the run (milestone 5) */
const alive = s => ({ ...s, hull: HULL_MAX, over: null });
/* the whole map explored and lit far into the future: for tests about something other than the fog (formations, briefs, consequences),
   which would otherwise depend on what Graf Zeppelin happens to see. The fog's own tests (the end of the file) use the real thing. */
/* what a sortie over `target` does to the fog (explore and light up the place and its neighbours), applied by hand to a state: for tests that expect applyOutcome == advance(by hand) */
const overflown = (s, target) => { const w = worldOf(s.seed), ids = [target, ...neighbours(w, target).map(l => l.id)];
  s.explored = [...new Set([...s.explored, ...ids])].sort((a, b) => +a.slice(1) - +b.slice(1)); for (const p of ids) s.sight[p] = Math.max(s.sight[p] || 0, s.step + Fortress.SIGHT_STEPS); return s; }; /* (as lightUp: a sight is never shortened) */
const lit = s => { const ids = worldOf(s.seed).locations.map(l => l.id); return { ...json(s), explored: ids, sight: Object.fromEntries(ids.map(id => [id, 1e9])) }; };
/* fly one patrol sortie: launch the patrol brief and apply an outcome (the world moves one step on) */
const fly = (s, result = 'cleared') => { const b = brief(s, 'patrol', compose); return alive(applyOutcome(launch(s, b), b.id, { result, score: 10, frames: 20 }).state); };

test('newFortress: shape for every difficulty', () => {
  for (const d of DIFFS) {
    const s = newFortress(77, d);
    assert.deepEqual(Object.keys(s).sort(), ['active', 'diff', 'enemy', 'explored', 'formations', 'history', 'hull', 'log', 'made', 'missions', 'orbs', 'over', 'pos', 'seed', 'sight', 'step', 'upgrades', 'v', 'wv']);
    const { formations, log, explored, sight, ...rest } = s;
    assert.deepEqual(sight, {}); assert.ok(explored.includes(s.pos));
    assert.deepEqual(rest, { v: VERSION, wv: WORLD_VERSION, seed: 77, diff: d, pos: worldOf(77).start, step: 0, hull: HULL_MAX, over: null, orbs: 0, enemy: { stock: 0 }, upgrades: { radar: 0, guns: 0, hangar: 0, engines: 0 }, missions: 0, made: FORMATIONS_START.length, active: null, history: [] });
    assert.equal(formations.length, FORMATIONS_START.length); assert.equal(log.length, FORMATIONS_START.length);
  }
});
test('newFortress: version 7, world version, and Graf Zeppelin at the start', () => {
  for (const seed of [0, 1, 77, -5, 2 ** 31 + 9]) {
    const s = newFortress(seed, 'ace');
    assert.equal(s.v, 7); assert.equal(s.v, VERSION);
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

test('brief (patrol): same state, same brief', () => {
  const s = world();
  assert.deepEqual(brief(s, 'patrol', compose), brief(json(s), 'patrol', compose));
});
test('brief (patrol): ids and n count from 1', () => {
  let s = world();
  for (let i = 1; i <= 4; i++) { const b = brief(s, 'patrol', compose); assert.equal(b.id, 'M' + i); assert.equal(b.n, i); s = fly(s); }
});
test('brief (patrol): the target is a neighbour of pos, an enemy one when there is one, and the kit is its kit', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const s = newFortress(seed, 'veteran'), w = worldOf(seed), near = neighbours(w, s.pos), b = brief(s, 'patrol', compose);
    const t = near.find(l => l.id === b.target);
    assert.ok(t, 'seed ' + seed + ': target ' + b.target + ' is not next to ' + s.pos);
    if (near.some(l => l.side === 'enemy')) assert.equal(t.side, 'enemy', 'seed ' + seed);
    assert.equal(b.kit, t.kit); assert.ok(PATROL_KITS.includes(b.kit));
    assert.equal(b.purpose, 'patrol');
  }
});
test('brief (patrol): later briefs keep to the same rule', () => {
  let s = world();
  for (let i = 0; i < 12; i++) {
    const b = brief(s, 'patrol', compose), t = worldOf(s.seed).locations.find(l => l.id === b.target);
    assert.ok(neighbours(worldOf(s.seed), s.pos).some(l => l.id === b.target)); assert.equal(b.kit, t.kit);
    s = fly(s);
  }
});
test('brief (patrol): different world seeds give different mission seeds', () => {
  assert.notEqual(brief(world(1), 'patrol', compose).seed, brief(world(2), 'patrol', compose).seed);
});
test('brief (patrol): different missions mostly get different seeds', () => {
  const seeds = new Set(); let s = world();
  for (let i = 0; i < 20; i++) { seeds.add(brief(s, 'patrol', compose).seed); s = fly(s); }
  assert.ok(seeds.size >= 19, 'only ' + seeds.size + ' distinct seeds in 20 briefs');
});
test('brief (patrol): does not depend on earlier outcomes', () => {
  const a = fly(world(), 'cleared'), b = fly(world(), 'lost'), c = fly(world(), 'withdrawn');
  assert.deepEqual(brief(a, 'patrol', compose), brief(b, 'patrol', compose));
  assert.deepEqual(brief(a, 'patrol', compose), brief(c, 'patrol', compose));
});

test('purity: launch does not mutate its input', () => {
  const s = world(), b = brief(s, 'patrol', compose), s0 = json(s), b0 = json(b);
  const out = launch(s, b);
  assert.deepEqual(s, s0); assert.deepEqual(b, b0);
  assert.notEqual(out, s);
  out.active.kit = 'x'; assert.deepEqual(b, b0);
});
test('purity: applyOutcome does not mutate its input', () => {
  const s = launch(world(), brief(world(), 'patrol', compose)), s0 = json(s);
  const r = applyOutcome(s, 'M1', { result: 'cleared', score: 5, frames: 6 });
  assert.deepEqual(s, s0); assert.ok(r.applied); assert.notEqual(r.state, s);
});

test('launch: sets active and missions', () => {
  const s = world(), b = brief(s, 'patrol', compose), out = launch(s, b);
  assert.deepEqual(out.active, b); assert.equal(out.missions, b.n);
});
test('launch: throws while a sortie is active', () => {
  const s = launch(world(), brief(world(), 'patrol', compose));
  assert.throws(() => launch(s, brief(s, 'patrol', compose)));
});

test('launch: refuses a brief that is not the next one', () => {
  const s = world(), b = brief(s, 'patrol', compose);
  assert.throws(() => launch(s, Object.assign({}, b, { n: b.n + 1 })));
  assert.throws(() => launch(s, null));
});
test('applyOutcome: a large score is kept whole (no 32-bit wrap)', () => {
  const s = world(), b = brief(s, 'patrol', compose), r = applyOutcome(launch(s, b), b.id, { result: 'cleared', score: 5e9, frames: 12.7 });
  assert.equal(r.state.history[0].score, 5e9); assert.equal(r.state.history[0].frames, 12);
});
test('validate: cleans the numbers of history entries', () => {
  const s = fly(world()), bad = json(s); bad.history[0].score = 'lots'; bad.history[0].frames = -5; bad.history[0].abandoned = 'yes';
  const h = validate(bad).history[0];
  assert.equal(h.score, 0); assert.equal(h.frames, 0); assert.equal(h.abandoned, true);
});
test('applyOutcome: applies once, then is idempotent', () => {
  const s = launch(world(), brief(world(), 'patrol', compose));
  const r1 = applyOutcome(s, 'M1', { result: 'cleared', score: 100, frames: 600 });
  assert.equal(r1.applied, true); assert.equal(r1.state.history.length, 1); assert.equal(r1.state.active, null);
  assert.equal(r1.state.history[0].id, 'M1'); assert.equal(r1.state.history[0].result, 'cleared');
  const r2 = applyOutcome(r1.state, 'M1', { result: 'cleared', score: 100, frames: 600 });
  assert.equal(r2.applied, false); assert.deepEqual(r2.state, r1.state);
});
test('applyOutcome: a wrong id is not applied', () => {
  const s = launch(world(), brief(world(), 'patrol', compose));
  const r = applyOutcome(s, 'M9', { result: 'cleared' });
  assert.equal(r.applied, false); assert.deepEqual(r.state, s);
});
test('applyOutcome: an invalid result is not applied', () => {
  const s = launch(world(), brief(world(), 'patrol', compose));
  for (const o of [{ result: 'won' }, {}, null, undefined]) { const r = applyOutcome(s, 'M1', o); assert.equal(r.applied, false); assert.deepEqual(r.state, s); }
});
test('applyOutcome: nothing active is not applied', () => {
  assert.equal(applyOutcome(world(), 'M1', { result: 'cleared' }).applied, false);
});
test('applyOutcome: bad score/frames clamp to 0, abandoned stays boolean', () => {
  const s = launch(world(), brief(world(), 'patrol', compose));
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
  const busy = launch(fly(world()), brief(fly(world()), 'patrol', compose));
  assert.deepEqual(validate(json(busy)), busy);
});
test('validate: refuses what is not a Fortress state', () => {
  const s = world();
  const bad = [null, undefined, 'x', 5, {}, { ...s, v: VERSION + 1 }, { ...s, v: 'x' }, { ...s, v: 0 }, { ...s, step: -1 }, { ...s, made: -1 }, { ...s, formations: {} }, { ...s, log: null }, { ...s, wv: WORLD_VERSION + 1 }, { ...s, wv: undefined }, { ...s, pos: 'L99' }, { ...s, pos: undefined }, { ...s, diff: 'god' }, { ...s, seed: 1.5 }, { ...s, seed: '1' },
    { ...s, orbs: -1 }, { ...s, missions: -1 }, { ...s, history: {} }, { ...s, history: null },
    { ...s, active: { id: 'M1', n: 1, kit: 'nope', seed: 3 } }, { ...s, active: {} }];
  for (const b of bad) assert.equal(validate(b), null, JSON.stringify(b));
});
test('validate: upgrades a v1 state to v5 at the start, history kept', () => {
  const hist = [{ id: 'M1', n: 1, purpose: 'patrol', kit: 'desert', result: 'cleared', score: 40, frames: 90, abandoned: false },
    { id: 'M2', n: 2, purpose: 'patrol', kit: 'city', result: 'lost', score: 7, frames: 30, abandoned: true }];
  const v1 = { v: 1, seed: 4242, diff: 'ace', orbs: 0, missions: 2, active: null, history: hist }, v10 = json(v1);
  const u = validate(v1);
  assert.deepEqual(v1, v10);
  assert.equal(u.v, VERSION); assert.equal(u.formations.length, FORMATIONS_START.length); assert.equal(u.wv, WORLD_VERSION); assert.equal(u.pos, worldOf(4242).start);
  assert.equal(u.seed, 4242); assert.equal(u.diff, 'ace'); assert.equal(u.missions, 2);
  assert.deepEqual(u.history.map(h => [h.id, h.kit, h.result, h.score, h.frames, h.abandoned]), hist.map(h => [h.id, h.kit, h.result, h.score, h.frames, h.abandoned]));
  assert.deepEqual(validate(u), u);
});
test('validate: an upgraded v1 state with a sortie in flight keeps it', () => {
  const v1 = { v: 1, seed: 9, diff: 'rookie', orbs: 0, missions: 1, active: { id: 'M1', n: 1, purpose: 'patrol', kit: 'forest', seed: 55 }, history: [] };
  const u = validate(v1);
  assert.equal(u.v, VERSION); assert.equal(u.active.id, 'M1'); assert.equal(u.active.kit, 'forest');
});
test('validate: a bad v1 state is still refused', () => {
  assert.equal(validate({ v: 1, seed: 1.5, diff: 'ace', orbs: 0, missions: 0, active: null, history: [] }), null);
  assert.equal(validate({ v: 1, seed: 1, diff: 'god', orbs: 0, missions: 0, active: null, history: [] }), null);
});
test('validate: a pos that is any location of its world is accepted', () => {
  const w = worldOf(12345);
  for (const l of w.locations) assert.equal(validate({ ...world(12345), pos: l.id, explored: [...new Set([...world(12345).explored, l.id])] }).pos, l.id); /* (explored must hold pos) */
});
test('validate: drops malformed history entries', () => {
  const s = { ...world(), history: [{ id: 'M1', result: 'cleared' }, null, { id: 5, result: 'cleared' }, { id: 'M2', result: 'won' }, 'x', { id: 'M3', result: 'lost' }] };
  assert.deepEqual(validate(s).history.map(h => h.id), ['M1', 'M3']);
});
test('validate: returns a copy', () => {
  const s = launch(fly(world()), brief(fly(world()), 'patrol', compose)), s0 = json(s);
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
      const b = brief(s, 'patrol', compose);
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
test('picture: carries the world and where Graf Zeppelin is (all of it, once it is explored)', () => {
  for (const sd of [1, 77, 999, -4]) {
    const s = lit(newFortress(sd, 'rookie')), p = picture(s), w = worldOf(sd);
    assert.deepEqual(p.leads, []);
    assert.deepEqual(p.locations, w.locations); assert.deepEqual(p.routes, w.routes); assert.equal(p.pos, s.pos);
  }
});
test('picture: changing it does not change the world', () => {
  const s = lit(world()), before = json(worldOf(s.seed)), p = picture(s); /* (lit: a picture with every place to change) */
  p.locations[0].name = 'X'; p.locations.push({}); p.routes[0].kind = 'air'; p.routes.pop(); p.pos = 'L5';
  assert.deepEqual(worldOf(s.seed), before);
  assert.deepEqual(picture(s).locations, before.locations);
  const w = worldOf(s.seed); w.locations[0].x = -1;
  assert.deepEqual(worldOf(s.seed), before);
});
test('applyOutcome: history entries carry the target', () => {
  const s = world(), b = brief(s, 'patrol', compose), r = applyOutcome(launch(s, b), b.id, { result: 'cleared', score: 1, frames: 2 });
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
  const s = newFortress(4242, 'ace'), b = brief(s, 'patrol', compose), w = Fortress.worldOf(s.seed), other = w.locations.find(l => l.id !== b.target);
  assert.throws(() => launch(s, Object.assign({}, b, { target: other.id })));
  assert.throws(() => launch(s, Object.assign({}, b, { kit: b.kit === 'desert' ? 'winter' : 'desert' })));
  assert.doesNotThrow(() => launch(s, brief(s, 'patrol', compose)));
});
test('validate: an active brief must name a place of its world, in that place\'s climate', () => {
  const s = launch(newFortress(4242, 'ace'), brief(newFortress(4242, 'ace'), 'patrol', compose));
  assert.ok(validate(json(s)));
  const gone = json(s); gone.active.target = 'L99'; assert.equal(validate(gone), null);
  const wrong = json(s); wrong.active.kit = wrong.active.kit === 'desert' ? 'winter' : 'desert'; assert.equal(validate(wrong), null);
  const none = json(s); delete none.active.target; assert.equal(validate(none), null, 'a v2 brief without a target');
});
test('validate: a seed outside 32 bits is refused', () => {
  const s = json(newFortress(5, 'rookie')); s.seed = 2 ** 32 + 5; assert.equal(validate(s), null);
});

/* ---------------- milestone 3: formations, steps, situations, briefs ---------------- */
/* an independent breadth-first distance (not routeBetween): from the routes alone */
function bfs(w, from) {
  const adj = {}; for (const l of w.locations) adj[l.id] = [];
  for (const q of w.routes) { adj[q.a].push(q.b); adj[q.b].push(q.a); }
  const d = { [from]: 0 }, todo = [from];
  for (let i = 0; i < todo.length; i++) for (const n of adj[todo[i]]) if (!(n in d)) { d[n] = d[todo[i]] + 1; todo.push(n); }
  return d;
}
const isNear = (w, a, b) => neighbours(w, a).some(l => l.id === b);
const holds = (s, n) => { for (let i = 0; i < n; i++) s = alive(hold(s)); return s; };
const SEEDS100 = SEEDS.slice(0, 100);

test('routeBetween: [] for the same place; a shortest path along neighbours that ends at `to`; distance is its length', () => {
  let pairs = 0;
  for (const sd of SEEDS100) {
    const w = worldOf(sd), ids = w.locations.map(l => l.id);
    assert.deepEqual(routeBetween(w, 'L0', 'L0'), []); assert.equal(distance(w, 'L3', 'L3'), 0);
    for (let k = 0; k < 12; k++) {
      const a = ids[Math.floor(hash01(sd, k * 2) * ids.length)], b = ids[Math.floor(hash01(sd, k * 2 + 1) * ids.length)];
      const path = routeBetween(w, a, b), d = bfs(w, a)[b];
      assert.ok(path, 'seed ' + sd + ' ' + a + '->' + b + ' has no path');
      if (a === b) assert.deepEqual(path, []); else assert.equal(path[path.length - 1], b);
      let prev = a; for (const p of path) { assert.ok(isNear(w, prev, p), 'seed ' + sd + ': ' + prev + ' and ' + p + ' are not neighbours'); prev = p; }
      assert.equal(path.length, d, 'seed ' + sd + ' ' + a + '->' + b + ' is not a shortest path');
      assert.equal(distance(w, a, b), path.length); pairs++;
    }
  }
  assert.ok(pairs >= 1000);
});
function hash01(a, b) { return Fortress.hash(a, b + 777); }
test('routeBetween: an unknown place has no route (null, distance Infinity)', () => {
  const w = worldOf(5);
  assert.equal(routeBetween(w, 'L0', 'L99'), null); assert.equal(distance(w, 'L0', 'L99'), Infinity);
});

test('newFortress: FORMATIONS_START valid formations E1.., convoys and assaults from the right places, and the log says they appeared', () => {
  for (const sd of SEEDS) {
    const s = newFortress(sd, 'veteran'), w = worldOf(sd);
    assert.equal(s.formations.length, FORMATIONS_START.length); assert.equal(s.made, FORMATIONS_START.length); assert.equal(s.step, 0);
    assert.deepEqual(s.formations.map(f => f.kind), FORMATIONS_START, 'seed ' + sd + ': a run starts with a convoy and an assault');
    s.formations.forEach((f, i) => {
      assert.equal(f.id, 'E' + (i + 1));
      assert.ok(FORMATIONS[f.kind]); assert.equal(f.strength, FORMATIONS[f.kind].strength);
      assert.ok(f.path.length > 0); assert.equal(f.path[f.path.length - 1], f.to);
      assert.ok(isNear(w, f.at, f.path[0]), 'seed ' + sd + ' ' + f.id + ': first step is not next to ' + f.at);
      const way = f.kind === 'convoy' ? routeBetween(w, f.at, f.to, l => l.side === 'enemy') || routeBetween(w, f.at, f.to) : routeBetween(w, f.at, f.to); /* (a convoy keeps to the enemy's country when it can) */
      assert.deepEqual(way, f.path);
      const from = locationOf(w, f.at), to = locationOf(w, f.to);
      if (f.kind === 'convoy') { assert.equal(from.kind, 'orbsite'); assert.ok((to.kind === 'factory' || to.kind === 'stronghold') && to.side === 'enemy'); assert.notEqual(f.at, f.to); }
      else { assert.equal(from.kind, 'stronghold'); assert.equal(f.to, s.pos); }
    });
    assert.equal(s.log.length, FORMATIONS_START.length);
    s.log.forEach((e, i) => { assert.equal(e.what, 'appeared'); assert.equal(e.step, 0); assert.equal(e.id, s.formations[i].id); assert.equal(e.kind, s.formations[i].kind); assert.equal(e.at, s.formations[i].at); assert.equal(e.to, s.formations[i].to); });
  }
});

test('advance: one step; formations move one place along their path; arrivals leave with a log entry; at most one new', () => {
  let delivered = 0, struck = 0, appeared = 0;
  for (const sd of SEEDS100) {
    let s = newFortress(sd, 'ace'); const ever = new Set(s.formations.map(f => f.id));
    for (let i = 0; i < 50; i++) {
      const before = json(s), n = advance(s);
      assert.deepEqual(s, before, 'advance changed its input');
      assert.equal(n.step, s.step + 1);
      const survivors = before.formations.filter(f => f.path.length > 1), gone = before.formations.filter(f => f.path.length === 1);
      assert.deepEqual(n.formations.slice(0, survivors.length), survivors.map(f => ({ ...f, at: f.path[0], path: f.path.slice(1) })), 'seed ' + sd + ' step ' + i);
      const fresh = n.formations.slice(survivors.length);
      assert.ok(fresh.length <= 1);
      if (survivors.length >= FORMATIONS_MAX) assert.equal(fresh.length, 0);
      assert.ok(n.formations.length <= FORMATIONS_MAX);
      assert.equal(n.made, survivors.length < FORMATIONS_MAX ? s.made + 1 : s.made);
      for (const f of fresh) { assert.equal(f.id, 'E' + n.made); assert.ok(!ever.has(f.id), 'id ' + f.id + ' repeats'); ever.add(f.id); assert.equal(n.log.some(e => e.what === 'appeared' && e.id === f.id && e.step === n.step), true); appeared++; }
      for (const f of gone) {
        const e = n.log.find(e => e.id === f.id && e.what !== 'appeared');
        assert.ok(e || n.log.length === LOG_MAX, 'no log entry for ' + f.id);
        if (e) { assert.equal(e.what, f.kind === 'convoy' ? 'delivered' : 'struck'); assert.equal(e.at, f.to); assert.equal(e.kind, f.kind); assert.equal(e.step, n.step); }
        f.kind === 'convoy' ? delivered++ : struck++;
      }
      assert.ok(!n.formations.some(f => gone.some(g => g.id === f.id)));
      assert.ok(n.log.length <= LOG_MAX);
      assert.deepEqual(advance(json(s)), n, 'not deterministic');
      s = alive(n);
    }
    assert.equal(s.log.length, LOG_MAX);
    for (let i = 1; i < s.log.length; i++) assert.ok(s.log[i].step >= s.log[i - 1].step);
  }
  assert.ok(delivered > 20 && struck > 20 && appeared > 100, 'too few events: ' + [delivered, struck, appeared]);
});

test('situations: one per formation plus a final patrol; threats first, then by eta; reach matches distance; patrol next to pos', () => {
  for (const sd of SEEDS100) {
    let s = lit(newFortress(sd, 'veteran')); /* (lit: every formation is known; the fog has its own tests) */
    for (let i = 0; i < 10; i++, s = alive(hold(s))) {
      const w = worldOf(sd), all = situations(s), list = all.filter(q => q.key !== 'skyfort'), last = list[list.length - 1];
      assert.equal(all[0].key, 'skyfort'); assert.equal(all.length, list.length + 1); /* (lit: the objective's place is known, and it comes first) */
      assert.equal(list.length, s.formations.length + 1);
      assert.deepEqual(list.slice(0, -1).map(q => q.key).sort(), s.formations.map(f => f.id).sort());
      assert.equal(last.key, 'patrol'); assert.equal(last.side, 'patrol'); assert.equal(last.purpose, 'patrol'); assert.equal(last.formation, null); assert.equal(last.eta, null);
      assert.equal(last.reach, true); assert.ok(isNear(w, s.pos, last.target), 'patrol target not next to pos');
      const rank = q => q.side === 'threat' ? 0 : 1;
      list.slice(0, -1).forEach((q, k) => {
        const f = s.formations.find(f => f.id === q.key);
        assert.equal(q.formation, f.id); assert.equal(q.target, f.at); assert.equal(q.eta, f.path.length);
        assert.equal(q.side, FORMATIONS[f.kind].side); assert.equal(q.purpose, FORMATIONS[f.kind].purpose);
        assert.equal(q.reach, distance(w, s.pos, f.at) <= REACH);
        if (k > 0) { const p = list[k - 1]; assert.ok(rank(p) < rank(q) || (rank(p) === rank(q) && p.eta <= q.eta), 'order of ' + p.key + ', ' + q.key); }
      });
      assert.deepEqual(situations(json(s)), all);
    }
  }
});

test('brief: unknown and out-of-reach keys throw; purpose, kit, sub and fits follow the rules', () => {
  let farOnes = 0, withFits = 0;
  for (const sd of SEEDS100) {
    let s = lit(newFortress(sd, 'veteran')); const w = worldOf(sd); /* (lit: every formation is a situation) */
    for (let i = 0; i < 6; i++, s = hold(s)) {
      assert.throws(() => brief(s, 'nope', compose)); assert.throws(() => brief(s, 'E99999', compose));
      for (const q of situations(s)) {
        if (!q.reach) { farOnes++; assert.throws(() => brief(s, q.key, compose), /out of reach/); continue; }
        const b = brief(s, q.key, compose), n = s.missions + 1;
        assert.deepEqual(b, brief(json(s), q.key, compose), 'not deterministic');
        assert.equal(b.id, 'M' + n); assert.equal(b.n, n); assert.equal(b.key, q.key); assert.equal(b.target, q.target); assert.equal(b.formation, q.formation);
        assert.equal(b.seed, hashInt(s.seed + 1000, n));
        assert.equal(b.kit, locationOf(w, q.target).kit);
        assert.equal(b.purpose, q.formation ? (s.formations.find(f => f.id === q.formation).kind === 'convoy' ? 'intercept' : 'defend') : 'patrol');
        assert.ok(Number.isInteger(b.sub) && b.sub >= 0 && b.sub < SUB_TRIES);
        if (q.key === 'patrol') { assert.equal(b.sub, 0); assert.deepEqual(b.fits, []); continue; }
        if (!b.fits.length) { assert.equal(b.sub, 0); continue; }
        withFits++;
        const want = PURPOSE_ENC[b.purpose], ids = k => compose(b.kit, b.seed, k).encPlan.map(e => e.id);
        for (const id of b.fits) { assert.ok(ids(b.sub).includes(id)); assert.ok(want.includes(id), id + ' does not serve ' + b.purpose); }
        assert.deepEqual(b.fits, ids(b.sub).filter(id => want.includes(id)));
        for (let k = 0; k < b.sub; k++) assert.ok(!ids(k).some(id => want.includes(id)), 'sub ' + k + ' already fits');
      }
    }
  }
  assert.ok(farOnes > 20 && withFits > 50, 'too little covered: ' + [farOnes, withFits]);
});

test('launch: accepts the brief of every situation in reach; refuses tampered ones', () => {
  let tried = 0;
  for (const sd of SEEDS100.slice(0, 40)) {
    let s = holds(newFortress(sd, 'rookie'), sd % 5); const w = worldOf(sd), sits = situations(s);
    for (const q of sits) {
      if (!q.reach) { assert.throws(() => launch(s, Object.assign(brief(s, 'patrol', compose), { key: q.key }))); continue; }
      const b = brief(s, q.key, compose), out = launch(s, b);
      assert.deepEqual(out.active, b); assert.equal(out.missions, b.n); tried++;
      const bad = ch => assert.throws(() => launch(s, Object.assign({}, b, ch)), undefined, JSON.stringify(ch));
      bad({ target: w.locations.find(l => l.id !== b.target).id });
      bad({ purpose: b.purpose === 'patrol' ? 'defend' : 'patrol' });
      bad({ sub: SUB_TRIES }); bad({ sub: -1 }); bad({ sub: 1.5 });
      bad({ seed: b.seed + 1 }); bad({ n: b.n + 1 }); bad({ id: 'M' + (b.n + 1) }); bad({ key: 'nope' });
      bad({ formation: b.formation ? null : 'E1' }); bad({ kit: b.kit === 'desert' ? 'winter' : 'desert' }); bad({ fits: 'x' });
      assert.throws(() => launch(s, undefined));
    }
  }
  assert.ok(tried > 60);
});

test('applyOutcome moves the world exactly one step on; hold() is advance() and refuses while a sortie is active', () => {
  for (const sd of SEEDS100.slice(0, 30)) {
    const s = holds(lit(newFortress(sd, 'ace')), 3), b = brief(s, situations(s).find(q => q.reach).key, compose), L = launch(s, b);
    const r = applyOutcome(L, b.id, { result: 'lost', score: 12, frames: 34 });
    assert.ok(r.applied);
    const pre = json(L); pre.active = null;
    pre.history.push({ id: b.id, n: b.n, purpose: b.purpose, target: b.target, kit: b.kit, result: 'lost', score: 12, frames: 34, abandoned: false });
    pre.log.push({ step: pre.step, by: b.id, what: 'replaced', orbs: 0 }); /* (a lost sortie's effect; no Orbs to pay) */
    overflown(pre, b.target); /* (the sortie lit up where it flew) */
    assert.deepEqual(r.state, advance(pre)); assert.equal(r.state.step, s.step + 1);
    assert.deepEqual(hold(s), advance(s)); assert.equal(hold(s).step, s.step + 1);
    assert.throws(() => hold(L), /still active/);
    const same = applyOutcome(r.state, b.id, { result: 'lost' });
    assert.equal(same.applied, false); assert.equal(same.state.step, r.state.step, 'a repeated outcome advanced the world again');
  }
});

test('validate: a v2 state upgrades to v7 with the start formations; history and an active patrol brief are kept', () => {
  const sd = 2024, w = worldOf(sd), t = neighbours(w, w.start)[0];
  const hist = [{ id: 'M1', n: 1, purpose: 'patrol', target: t.id, kit: t.kit, result: 'cleared', score: 9, frames: 8, abandoned: false }];
  const v2 = { v: 2, wv: WORLD_VERSION, seed: sd, diff: 'veteran', pos: w.start, orbs: 0, missions: 2, active: { id: 'M2', n: 2, purpose: 'patrol', target: t.id, kit: t.kit, seed: 99 }, history: hist }, v20 = json(v2);
  const u = validate(v2);
  assert.deepEqual(v2, v20); assert.ok(u);
  assert.equal(u.v, 7); assert.deepEqual(u.explored, newFortress(sd, 'veteran').explored); assert.deepEqual(u.sight, {}); assert.deepEqual(u.upgrades, { radar: 0, guns: 0, hangar: 0, engines: 0 }); assert.equal(u.step, 0); assert.equal(u.hull, HULL_MAX); assert.equal(u.over, null); assert.deepEqual(u.enemy, { stock: 0 }); assert.equal(u.made, FORMATIONS_START.length);
  assert.deepEqual(u.formations, newFortress(sd, 'veteran').formations); assert.equal(u.formations.length, FORMATIONS_START.length);
  assert.deepEqual(u.history, hist);
  assert.deepEqual(u.active, { id: 'M2', n: 2, purpose: 'patrol', target: t.id, kit: t.kit, seed: 99, key: 'patrol', sub: 0, formation: null, fits: [] });
  assert.deepEqual(validate(u), u);
  assert.equal(validate({ ...v2, active: { ...v2.active, target: undefined } }), null, 'a v2 brief without a target');
  const idle = validate({ ...v2, active: null }); assert.equal(idle.active, null);
});
test('validate: refuses malformed formations, places outside the world and a negative step', () => {
  const s = newFortress(4242, 'ace'), f0 = s.formations[0];
  const mut = fn => { const c = json(s); fn(c); return validate(c); };
  assert.ok(validate(json(s)));
  assert.equal(mut(c => { c.formations[0].kind = 'zeppelin'; }), null);
  assert.equal(mut(c => { c.formations[0].path = [f0.path[0]]; if (f0.path.length === 1) c.formations[0].path = [f0.at]; c.formations[0].to = 'L0'; if (f0.to === 'L0') c.formations[0].to = 'L1'; }), null);
  assert.equal(mut(c => { c.formations[0].path.push(f0.to === 'L1' ? 'L2' : 'L1'); }), null, 'path not ending at to');
  assert.equal(mut(c => { c.formations[0].path = []; }), null);
  assert.equal(mut(c => { c.formations[0].at = 'L99'; }), null);
  assert.equal(mut(c => { c.formations[0].to = 'L99'; c.formations[0].path[c.formations[0].path.length - 1] = 'L99'; }), null);
  assert.equal(mut(c => { c.formations[0].path.unshift('L99'); }), null);
  assert.equal(mut(c => { c.formations.push(null); }), null);
  assert.equal(mut(c => { c.step = -1; }), null);
  assert.equal(mut(c => { c.step = 1.5; }), null);
  assert.equal(mut(c => { c.made = -2; }), null);
});
test('validate: round-trips a state after 10 holds and a few sorties of every kind', () => {
  for (const sd of [1, 4242, 99991, -77]) {
    let s = holds(newFortress(sd, 'veteran'), 10);
    assert.deepEqual(validate(json(s)), s);
    for (let k = 0; k < 3; k++) {
      const reach = situations(s).filter(q => q.reach), q = reach[k % reach.length], b = brief(s, q.key, compose), L = launch(s, b);
      assert.deepEqual(validate(json(L)), L);
      s = alive(applyOutcome(L, b.id, { result: 'cleared', score: 3, frames: 4 }).state);
      assert.deepEqual(validate(json(s)), s);
      s = alive(hold(s));
    }
  }
});

test('briefs for formations find a fitting encounter in the sub-seeds most of the time (intercept and defend)', () => {
  const rate = { intercept: [0, 0], defend: [0, 0] };
  for (let sd = 1; sd <= 200; sd++) {
    let s = lit(newFortress(sd * 7919, 'veteran')); /* (lit: every formation is known) */
    for (let i = 0; i < 8; i++, s = alive(hold(s))) for (const q of situations(s)) {
      if (q.key === 'patrol' || !q.reach) continue;
      const b = brief(s, q.key, compose); rate[b.purpose][0] += b.fits.length ? 1 : 0; rate[b.purpose][1]++;
    }
  }
  for (const p of ['intercept', 'defend']) {
    assert.ok(rate[p][1] >= 100, p + ': only ' + rate[p][1] + ' reachable briefs');
    assert.ok(rate[p][0] / rate[p][1] >= 0.7, p + ' fits only ' + rate[p][0] + ' of ' + rate[p][1]);
    if (process.argv.includes('--verbose')) console.log('fit rate ' + p + ': ' + (100 * rate[p][0] / rate[p][1]).toFixed(1) + '% of ' + rate[p][1]);
  }
});

test('validate: a formation whose path is not a way along the routes is refused', () => {
  const s = json(newFortress(9090, 'veteran')), w = Fortress.worldOf(s.seed), f = s.formations[0];
  const far = w.locations.find(l => l.id !== f.at && !Fortress.neighbours(w, f.at).some(n => n.id === l.id) && l.id !== f.to);
  f.path = [far.id].concat(f.path); assert.equal(validate(s), null);
});

// ---- the challenge (milestone 4) ----
/* the game's encounter facts (Fortress.encounterFacts(ENC) in the game, kept in tests/fortress-enc-facts.json; tests/fortress.mjs fails while
   that file differs from the game's ENC and rewrites it with --update-facts), and the composer's heat: the facts the game passes */
const ENC_FACTS = JSON.parse(readFileSync(join(root, 'tests', 'fortress-enc-facts.json'), 'utf8'));
const FACTS = { encounters: ENC_FACTS, heat: Fortress.heatFacts(SortieCompose.KITS) };
const composeC = (k, sd, u) => SortieCompose.composeSortie(k, sd, u, 'plain', 'none', 'off', 'day');
const reachable = s => Fortress.situations(s).filter(q => q.reach);
test('challenge: the facts hold every encounter a Fortress brief may want, with its budget', () => {
  assert.ok(Object.keys(ENC_FACTS).length >= 30, 'ENC entries read from index.html: ' + Object.keys(ENC_FACTS).length);
  for (const ids of Object.values(Fortress.PURPOSE_ENC)) for (const id of ids) assert.ok(ENC_FACTS[id] && ENC_FACTS[id].budget.length === 3, id);
});
test('challenge: never depends on the mode difficulty', () => {
  for (const sd of [1, 22, 333, 4444, 55555]) { let s = newFortress(sd, 'rookie');
    for (let i = 0; i < 5; i++) { for (const q of reachable(s)) { const b = brief(s, q.key, composeC), C = composeC(b.kit, b.seed, b.sub), c0 = Fortress.challenge(s, b, C, FACTS);
        for (const d of DIFFS) assert.deepEqual(Fortress.challenge(Object.assign(json(s), { diff: d }), b, C, FACTS), c0); }
      s = alive(Fortress.hold(s)); } }
});
test('challenge: level and label follow the bounds; the main threat is the largest part', () => {
  const K = Fortress.CHALLENGE; let s = newFortress(808, 'ace');
  for (let i = 0; i < 10; i++) { for (const q of reachable(s)) { const b = brief(s, q.key, composeC), c = Fortress.challenge(s, b, composeC(b.kit, b.seed, b.sub), FACTS);
      assert.equal(c.level, K.bounds.filter(x => c.points >= x).length); assert.equal(c.label, K.labels[c.level]);
      const max = Math.max(...Object.values(c.parts)); assert.equal(c.parts[c.main.part], max);
      if (c.main.part === 'encounters' && c.main.encounter) assert.ok(composeC(b.kit, b.seed, b.sub).encPlan.some(e => e.id === c.main.encounter)); }
    s = alive(Fortress.hold(s)); }
});
test('challenge: follows the sortie, not its name: more encounters, a stronger boss, hotter ground, a stronger force all raise it', () => {
  const s = lit(newFortress(31337, 'veteran')), b = brief(s, 'patrol', composeC) /* (lit: a formation to fly against is known) */, C = composeC(b.kit, b.seed, b.sub), base = Fortress.challenge(s, b, C, FACTS).points;
  const more = json(C); more.encPlan.push({ id: 'fuelconvoy', c: 1, until: 2, live: true }); assert.ok(Fortress.challenge(s, b, more, FACTS).points > base, 'an encounter more');
  const boss = json(C); boss.bossVar = Object.assign({}, boss.bossVar, { hpK: 1.25 }); assert.ok(Fortress.challenge(s, b, boss, FACTS).points > base || (C.bossVar && C.bossVar.hpK >= 1.25), 'a stronger boss');
  const hot = json(FACTS); for (const t in hot.heat[b.kit]) hot.heat[b.kit][t] = 1; assert.ok(Fortress.challenge(s, b, C, hot).points >= base, 'hotter ground');
  const q = Fortress.situations(s).find(q => q.formation); if (q) { const fb = Object.assign({}, b, { formation: q.formation }); assert.ok(Fortress.challenge(s, fb, C, FACTS).points > base, 'a force to fly against'); }
});
test('challenge: over many briefs every level occurs, patrols lean low and defences high (design 5.4: different sorties, different challenges)', () => {
  const by = { patrol: [0, 0, 0, 0], intercept: [0, 0, 0, 0], defend: [0, 0, 0, 0] };
  for (let sd = 0; sd < 120; sd++) { let s = lit(newFortress(sd, 'veteran'));
    for (let i = 0; i < 4; i++) { for (const q of reachable(s)) { const b = brief(s, q.key, composeC); by[b.purpose][Fortress.challenge(s, b, composeC(b.kit, b.seed, b.sub), FACTS).level]++; } s = Fortress.hold(s); } }
  const all = [0, 1, 2, 3].map(l => by.patrol[l] + by.intercept[l] + by.defend[l]), mean = a => a.reduce((t, n, l) => t + n * l, 0) / a.reduce((t, n) => t + n, 0);
  if (process.argv.includes('--verbose')) console.log('challenge levels', JSON.stringify(by));
  assert.ok(all.every(n => n > 0), 'every level occurs: ' + all); assert.ok(mean(by.patrol) < mean(by.defend), 'patrols lower than defences');
});

/* ---------------- consequences (milestone 5): strengthOf, sortie effects, arrivals, stakes, v4 saves, long runs ---------------- */
const putF = (s, ...fs) => { const c = json(s); c.formations = fs.map(f => json(f)); return c; };
const conv = (s, strength = 2) => { const w = worldOf(s.seed), to = neighbours(w, s.pos)[0].id; return { id: 'E9', kind: 'convoy', at: to, to, path: [to], strength }; };
const raid = (s, strength) => { const w = worldOf(s.seed), at = neighbours(w, s.pos)[0].id; return { id: 'E8', kind: 'assault', at, to: s.pos, path: [s.pos], strength }; };
/* the first fresh-run state (after a few holds) with a formation of this kind in reach, and its situation */
const findReach = kind => {
  for (const sd of SEEDS100) { let s = newFortress(sd, 'veteran');
    for (let i = 0; i < 6; i++, s = alive(hold(s))) { const q = situations(s).find(q => q.formation && q.reach && s.formations.find(f => f.id === q.formation).kind === kind); if (q) return { s, q }; } }
  throw new Error('no ' + kind + ' in reach');
};
const hash3 = (a, b, c) => hashInt(a * 3 + c, b) >>> 0;
const sortie = (s, key, result) => { const b = brief(s, key, compose), L = launch(s, b); return applyOutcome(L, b.id, { result, score: 5, frames: 9 }).state; };

test('strengthOf: a convoy is always its base strength; an assault grows one per STOCK_STEP of stock, at most ASSAULT_GROWTH', () => {
  for (let stock = 0; stock <= 10; stock++) {
    assert.equal(strengthOf('convoy', stock), FORMATIONS.convoy.strength);
    assert.equal(strengthOf('assault', stock), FORMATIONS.assault.strength + Math.min(ASSAULT_GROWTH, Math.floor(stock / STOCK_STEP)), 'stock ' + stock);
  }
  assert.equal(strengthOf('assault', 0), FORMATIONS.assault.strength);
  assert.equal(strengthOf('assault', 10), FORMATIONS.assault.strength + ASSAULT_GROWTH);
});

test('applyOutcome cleared against a convoy in reach: it is destroyed, its cargo captured, and the log says so before the world moves', () => {
  const { s, q } = findReach('convoy'), f = s.formations.find(f => f.id === q.formation);
  assert.equal(f.strength, 2); assert.ok(f.strength <= CLEARED_DAMAGE);
  const n = sortie(s, q.key, 'cleared'), e = n.log.find(e => e.what === 'destroyed');
  assert.ok(!n.formations.some(g => g.id === f.id)); assert.equal(n.orbs, s.orbs + CARGO);
  assert.ok(e); assert.equal(e.id, f.id); assert.equal(e.orbs, CARGO); assert.equal(e.kind, 'convoy'); assert.equal(e.at, f.at); assert.equal(e.step, s.step, 'noted before the world moved'); assert.equal(e.by, 'M' + (s.missions + 1));
  assert.equal(n.step, s.step + 1);
});
test('applyOutcome cleared against an assault of strength 3: weakened to 1, and it still moves on', () => {
  const { s, q } = findReach('assault'), f = s.formations.find(f => f.id === q.formation);
  assert.equal(f.strength, 3);
  const n = sortie(s, q.key, 'cleared'), g = n.formations.find(e => e.id === f.id), e = n.log.find(e => e.what === 'weakened');
  assert.equal(n.orbs, s.orbs);
  assert.ok(g, 'the assault is still on the map'); assert.equal(g.strength, 3 - CLEARED_DAMAGE); assert.equal(g.strength, 1);
  assert.ok(e); assert.equal(e.id, f.id); assert.equal(e.strength, 1); assert.equal(e.step, s.step); assert.equal(e.by, 'M' + (s.missions + 1));
  /* it moved one place on, as in advance() */
  const b = brief(s, q.key, compose), pre = json(launch(s, b)); pre.active = null; pre.formations.find(x => x.id === f.id).strength = 1;
  assert.deepEqual(g.path, f.path.slice(1)); assert.equal(g.at, f.path[0]);
  assert.deepEqual(n.formations.map(x => x.id), advance(pre).formations.map(x => x.id));
});
test('applyOutcome cleared over a patrol finds FOUND Orbs; withdrawn changes nothing but the step; lost pays REPLACE Orbs, never more than there are', () => {
  for (const sd of SEEDS100.slice(0, 20)) {
    const s = alive(holds(newFortress(sd, 'ace'), 2)), b = brief(s, 'patrol', compose), L = launch(s, b);
    const run = (st, result) => applyOutcome(st, b.id, { result, score: 5, frames: 9 }).state;
    const found = run(L, 'cleared'), e = found.log.find(e => e.what === 'found');
    assert.equal(found.orbs, s.orbs + FOUND); assert.ok(e); assert.equal(e.orbs, FOUND); assert.equal(e.at, b.target); assert.equal(e.step, s.step); assert.equal(e.by, b.id);
    /* withdrawn: the state is exactly what advance() makes of the state with the sortie booked and nothing else */
    const w = run(L, 'withdrawn'), pre = json(L); pre.active = null; pre.history.push({ id: b.id, n: b.n, purpose: b.purpose, target: b.target, kit: b.kit, result: 'withdrawn', score: 5, frames: 9, abandoned: false }); overflown(pre, b.target);
    assert.deepEqual(w, advance(pre)); assert.equal(w.orbs, s.orbs);
    /* lost: with no Orbs nothing is paid ('replaced' with 0); with some, REPLACE */
    const none = run(L, 'lost'), r0 = none.log.find(e => e.what === 'replaced'); assert.equal(none.orbs, 0); assert.ok(r0); assert.equal(r0.orbs, 0);
    const rich = json(L); rich.orbs = 5; const paid = run(rich, 'lost'), r1 = paid.log.find(e => e.what === 'replaced');
    assert.equal(paid.orbs, 5 - REPLACE); assert.equal(r1.orbs, REPLACE); assert.equal(r1.step, s.step); assert.equal(r1.by, b.id);
  }
});

test('arrival: a convoy reaching its goal raises the enemy stock by one and logs delivered with the new stock', () => {
  const s0 = world(), s = putF(s0, conv(s0)); s.enemy.stock = 3;
  const n = advance(s), e = n.log.find(e => e.what === 'delivered');
  assert.equal(n.enemy.stock, 4); assert.ok(e); assert.equal(e.stock, 4); assert.equal(e.id, 'E9'); assert.equal(e.step, n.step);
  assert.ok(!n.formations.some(f => f.id === 'E9')); assert.equal(n.hull, HULL_MAX); assert.equal(s.enemy.stock, 3, 'input untouched');
});
test('arrival: an assault reaching Graf Zeppelin strikes the hull for its strength less GUNS; a weakened one does nothing', () => {
  for (const strength of [1, GUNS, GUNS + 1, 3, 5]) {
    const s0 = world(), s = putF(s0, raid(s0, strength)), n = advance(s), e = n.log.find(e => e.what === 'struck'), damage = Math.max(0, strength - GUNS);
    assert.ok(e, 'strength ' + strength); assert.equal(e.damage, damage); assert.equal(e.hull, HULL_MAX - damage); assert.equal(n.hull, HULL_MAX - damage); assert.equal(e.strength, strength);
    assert.equal(n.over, null); assert.ok(!n.log.some(e => e.what === 'sunk'));
  }
  const s0 = world(), weak = advance(putF(s0, raid(s0, GUNS)));
  assert.equal(weak.hull, HULL_MAX); assert.equal(weak.log.find(e => e.what === 'struck').damage, 0);
});
test('arrival: an assault whose goal Graf Zeppelin has left pursues him (milestone 8) and strikes where he lies now', () => {
  const s0 = world(), f = raid(s0, 5), other = neighbours(worldOf(s0.seed), s0.pos).find(l => l.id !== f.at && l.id !== s0.pos).id;
  const s = putF(s0, { ...f, to: other, path: [other] }), n = advance(s);
  assert.equal(n.hull, HULL_MAX - (5 - GUNS)); assert.equal(n.log.find(e => e.what === 'struck').at, s0.pos);
  /* with Graf Zeppelin at the goal itself nothing changes: the assault keeps its goal */
  const t = advance(putF(s0, f)); assert.equal(t.hull, HULL_MAX - (5 - GUNS));
});
test('arrival: the hull reaching 0 sinks the run; afterwards nothing moves and hold() and launch() refuse', () => {
  const s0 = world(), s = putF(s0, raid(s0, 5)); s.hull = 2;
  const n = advance(s), e = n.log.find(e => e.what === 'sunk');
  assert.equal(n.hull, 0); assert.equal(n.over, 'sunk'); assert.ok(e); assert.equal(e.at, s.pos);
  assert.equal(n.log.find(e => e.what === 'struck').hull, 0);
  assert.deepEqual(advance(n), n, 'a sunk run does not move');
  assert.deepEqual(advance(advance(n)), n);
  assert.throws(() => hold(n), /over/);
  assert.throws(() => launch(n, brief(n, 'patrol', compose)), /over/);
  assert.deepEqual(validate(json(n)), n, 'a sunk run round-trips');
  /* no new formation appears in the step that sinks the run */
  assert.equal(n.made, s.made); assert.equal(n.formations.length, 0);
});

test('assaults made after the stock has grown are stronger (+2 at stock 6 and Veteran stockStep 3); convoys stay as they were', () => {
  let s = world(77), seen = { assault: 0, convoy: 0 }; const ever = new Set(s.formations.map(f => f.id)), step = Fortress.pressure(s).stockStep;
  s.enemy.stock = 6; assert.equal(Math.min(Fortress.ASSAULT_GROWTH, Math.floor(6 / step)), 2, 'Veteran: stock 6 gives the full growth');
  for (let i = 0; i < 60 && (seen.assault < 3 || seen.convoy < 1); i++) {
    s = advance(s); s.hull = HULL_MAX; s.over = null; s.enemy.stock = 6;
    for (const f of s.formations) if (!ever.has(f.id)) { ever.add(f.id); seen[f.kind]++;
      assert.equal(f.strength, f.kind === 'assault' ? FORMATIONS.assault.strength + 2 : FORMATIONS.convoy.strength, f.id + ' ' + f.kind); }
  }
  assert.ok(seen.assault >= 3 && seen.convoy >= 1, JSON.stringify(seen));
});

test('stakes: a patrol puts FOUND Orbs at stake; a convoy of 2 is destroyed for its cargo; an assault of 3 is only weakened and would strike for 3 - GUNS', () => {
  const s0 = world();
  assert.deepEqual(stakes(s0, brief(s0, 'patrol', compose)), { orbs: FOUND, damage: 0, strike: 0 });
  const c = putF(s0, conv(s0, 2)); assert.deepEqual(stakes(c, { formation: 'E9' }), { orbs: CARGO, damage: 2, destroys: true, strike: 0 });
  const a = putF(s0, raid(s0, 3)); assert.deepEqual(stakes(a, { formation: 'E8' }), { orbs: 0, damage: CLEARED_DAMAGE, destroys: false, strike: 3 - GUNS });
  const gone = stakes(a, { formation: 'E404' }); assert.deepEqual(gone, { orbs: FOUND, damage: 0, strike: 0 });
});

test('validate: a v3 state upgrades to v7 with a whole hull, no ending and no stock; bad hull, ending and stock values are refused', () => {
  const v3 = json(world(555)); v3.v = 3; delete v3.hull; delete v3.over; delete v3.enemy; const v30 = json(v3);
  const u = validate(v3); assert.deepEqual(v3, v30); assert.ok(u);
  assert.equal(u.v, 7); assert.equal(u.hull, HULL_MAX); assert.equal(u.over, null); assert.deepEqual(u.enemy, { stock: 0 });
  assert.deepEqual(u, world(555)); assert.deepEqual(validate(u), u);
  const s = world(555), mut = fn => { const c = json(s); fn(c); return validate(c); };
  assert.ok(mut(c => { c.hull = HULL_MAX; })); assert.ok(mut(c => { c.hull = 1; }));
  assert.equal(mut(c => { c.hull = HULL_MAX + 1; }), null, 'hull above the maximum');
  assert.equal(mut(c => { c.hull = -1; }), null, 'negative hull');
  assert.equal(mut(c => { c.hull = 1.5; }), null);
  assert.equal(mut(c => { c.over = 'sunk'; }), null, 'sunk with a hull');
  assert.equal(mut(c => { c.hull = 0; }), null, 'no hull but not over');
  assert.equal(mut(c => { c.hull = 0; c.over = 'burnt'; }), null);
  assert.equal(mut(c => { delete c.enemy; }), null, 'no enemy');
  assert.equal(mut(c => { c.enemy = { stock: -1 }; }), null, 'negative stock');
  assert.equal(mut(c => { c.enemy = { stock: 1.5 }; }), null);
  assert.ok(mut(c => { c.hull = 0; c.over = 'sunk'; }), 'a sunk state is a state');
});

test('long run, holding only: every run is sunk within 40 steps, the hull only falls and never below 0, nothing is taken twice', () => {
  for (let sd = 1; sd <= 200; sd++) {
    let s = newFortress(sd * 104729, ['rookie', 'veteran', 'ace'][sd % 3]), taken = 0, steps = 0;
    while (!s.over && steps < 40) {
      const n = hold(s); steps++;
      assert.ok(n.hull >= 0 && n.hull <= s.hull, 'seed ' + sd + ': hull went ' + s.hull + ' -> ' + n.hull);
      taken += s.hull - n.hull;
      assert.equal(n.over === 'sunk', n.hull === 0);
      s = n;
    }
    assert.equal(s.over, 'sunk', 'seed ' + sd + ' still afloat after ' + steps + ' steps (hull ' + s.hull + ')');
    assert.equal(s.hull, 0); assert.equal(taken, HULL_MAX, 'seed ' + sd + ': damage taken'); assert.ok(steps <= 40);
    assert.deepEqual(advance(s), s);
  }
});
test('long run, mixed outcomes: Orbs never go negative or fractional, the hull stays within its bounds, and a sunk run stays put', () => {
  const results = ['cleared', 'withdrawn', 'lost']; let sunk = 0, flown = 0;
  for (let sd = 1; sd <= 200; sd++) {
    let s = newFortress(sd * 7717, 'veteran');
    for (let i = 0; i < 40 && !s.over; i++) {
      const reach = situations(s).filter(q => q.reach), pick = hash3(sd, i, 1) % (reach.length + 1);
      if (pick === reach.length) s = hold(s);
      else { const b = brief(s, reach[pick].key, compose); s = applyOutcome(launch(s, b), b.id, { result: results[hash3(sd, i, 2) % 3], score: 1, frames: 1 }).state; flown++; }
      assert.ok(Number.isInteger(s.orbs) && s.orbs >= 0, 'seed ' + sd + ' step ' + i + ': orbs ' + s.orbs);
      assert.ok(Number.isInteger(s.hull) && s.hull >= 0 && s.hull <= HULL_MAX); assert.ok(s.enemy.stock >= 0);
      assert.equal(s.over === 'sunk', s.hull === 0);
      assert.deepEqual(validate(json(s)), s);
    }
    if (s.over) { sunk++; assert.deepEqual(advance(s), s); }
  }
  assert.ok(flown > 1000 && sunk > 20, 'too little happened: ' + [flown, sunk]);
});

/* ---------------- developing Graf Zeppelin (milestone 6): upgrades, repair, reach, guns, loadout, support ---------------- */
const { UPGRADES, REPAIR_COST, REPAIR_HULL, reachOf, gunsOf, loadout, nextUpgrade, buy, repair } = Fortress;
const rich = (seed = 99, orbs = 100, up = {}) => { const s = newFortress(seed, 'veteran'); s.orbs = orbs; Object.assign(s.upgrades, up); return s; };
const active = s => { const b = brief(s, 'patrol', compose); return launch(s, b); };

test('nextUpgrade: level and cost for each id from 0 to its maximum, null when fully built', () => {
  assert.deepEqual(Object.keys(UPGRADES).sort(), ['engines', 'guns', 'hangar', 'radar']);
  for (const id of Object.keys(UPGRADES)) {
    const s = rich();
    for (let lv = 0; lv < UPGRADES[id].costs.length; lv++) { s.upgrades[id] = lv; assert.deepEqual(nextUpgrade(s, id), { id, level: lv + 1, cost: UPGRADES[id].costs[lv] }, id + ' at ' + lv); }
    s.upgrades[id] = UPGRADES[id].costs.length; assert.equal(nextUpgrade(s, id), null, id + ' fully built');
  }
  assert.equal(nextUpgrade(rich(), 'bogus'), null);
});
test('buy: deducts the cost, raises the level, logs built; pure; does not advance the world', () => {
  for (const id of Object.keys(UPGRADES)) {
    let s = rich(5, 100);
    for (let lv = 1; lv <= UPGRADES[id].costs.length; lv++) {
      const before = json(s), up = nextUpgrade(s, id), n = buy(s, id);
      assert.deepEqual(s, before, 'input untouched'); assert.notEqual(n, s);
      assert.equal(n.orbs, s.orbs - up.cost); assert.equal(n.upgrades[id], lv);
      for (const o of Object.keys(UPGRADES)) if (o !== id) assert.equal(n.upgrades[o], s.upgrades[o]);
      assert.deepEqual(n.log.at(-1), { step: s.step, what: 'built', id, level: lv, orbs: up.cost });
      assert.equal(n.step, s.step); assert.deepEqual(n.formations, s.formations); assert.equal(n.hull, s.hull); assert.equal(n.missions, s.missions);
      assert.deepEqual(validate(json(n)), n); s = n;
    }
    assert.throws(() => buy(s, id), /no further/, 'fully built');
  }
  assert.throws(() => buy(rich(), 'bogus'));
  assert.throws(() => buy(rich(5, 2), 'radar'), /costs/, 'unaffordable');
  assert.ok(buy(rich(5, UPGRADES.radar.costs[0]), 'radar'), 'exactly affordable');
  assert.throws(() => buy(active(rich()), 'guns'), /active/);
  assert.throws(() => buy({ ...rich(), over: 'sunk', hull: 0 }, 'guns'), /over/);
});
test('repair: costs REPAIR_COST Orbs, gives REPAIR_HULL hull up to HULL_MAX, logs repaired; pure; no step', () => {
  const s = rich(7, 10); s.hull = 5; const before = json(s), n = repair(s);
  assert.deepEqual(s, before); assert.equal(n.orbs, 10 - REPAIR_COST); assert.equal(n.hull, 5 + REPAIR_HULL);
  assert.deepEqual(n.log.at(-1), { step: s.step, what: 'repaired', hull: n.hull, orbs: REPAIR_COST });
  assert.equal(n.step, s.step); assert.deepEqual(n.formations, s.formations);
  const near = { ...s, hull: HULL_MAX - 1 }; assert.equal(repair(near).hull, HULL_MAX, 'capped');
  assert.equal(repair({ ...s, hull: HULL_MAX - REPAIR_HULL }).hull, HULL_MAX);
  assert.throws(() => repair({ ...s, orbs: REPAIR_COST - 1 }), /costs/); assert.ok(repair({ ...s, orbs: REPAIR_COST }));
  assert.throws(() => repair({ ...s, hull: HULL_MAX }), /whole/);
  assert.throws(() => repair(active(s)), /active/);
  assert.throws(() => repair({ ...s, over: 'sunk', hull: 0 }), /over/);
});
test('reachOf and gunsOf: REACH + radar, GUNS + guns', () => {
  for (const r of [0, 1]) for (const g of [0, 1, 2]) { const s = rich(1, 0, { radar: r, guns: g }); assert.equal(reachOf(s), REACH + r); assert.equal(gunsOf(s), GUNS + g); }
});
test('situations: reach follows reachOf; with the radar every formation at distance REACH+1 is reachable', () => {
  let checked = 0;
  for (let sd = 1; sd <= 40; sd++) {
    const base = lit(newFortress(sd, 'veteran')), w = worldOf(base.seed); /* (lit: a formation REACH+1 away is known) */
    const far = w.locations.filter(l => distance(w, base.pos, l.id) === REACH + 1);
    for (const l of far.slice(0, 3)) {
      const f = { id: 'E9', kind: 'convoy', at: l.id, to: l.id, path: [l.id], strength: 2 };
      const s0 = { ...base, formations: [f] }, s1 = { ...s0, upgrades: { ...s0.upgrades, radar: 1 } };
      assert.equal(situations(s0).find(q => q.key === 'E9').reach, false); assert.equal(situations(s1).find(q => q.key === 'E9').reach, true);
      assert.ok(brief(s1, 'E9', compose)); assert.throws(() => brief(s0, 'E9', compose), /out of reach/); checked++;
    }
    for (const q of situations(base)) assert.equal(q.reach, q.formation || q.key === 'skyfort' ? distance(w, base.pos, q.target) <= reachOf(base) : true);
  }
  assert.ok(checked >= 20, 'places at REACH+1 found: ' + checked);
});
test('guns: an assault stopped by the guns does no damage; stakes().strike follows gunsOf', () => {
  const base = newFortress(321, 'veteran'), w = worldOf(base.seed), from = neighbours(w, base.pos)[0].id;
  const f = { id: 'E9', kind: 'assault', at: from, to: base.pos, path: [base.pos], strength: 3 };
  const run = g => { const s = { ...json(base), formations: [json(f)], hull: HULL_MAX }; s.upgrades.guns = g; return s; };
  assert.equal(GUNS + 2, 3);
  const n2 = hold(run(2)); assert.equal(n2.hull, HULL_MAX); assert.equal(n2.log.find(e => e.what === 'struck').damage, 0);
  const n1 = hold(run(1)); assert.equal(n1.hull, HULL_MAX - 1); assert.equal(n1.log.find(e => e.what === 'struck').damage, 1);
  const n0 = hold(run(0)); assert.equal(n0.hull, HULL_MAX - 2);
  for (const g of [0, 1, 2]) { const s = run(g); assert.equal(stakes(s, { formation: 'E9' }).strike, Math.max(0, 3 - gunsOf(s))); }
});
test('loadout: hangar 0 -> no Nova, weapon 1; 1 -> a Nova; 2 -> a Nova and weapon 2', () => {
  assert.deepEqual(loadout(rich(1, 0, { hangar: 0 })), { novas: 0, weaponLevel: 1 });
  assert.deepEqual(loadout(rich(1, 0, { hangar: 1 })), { novas: 1, weaponLevel: 1 });
  assert.deepEqual(loadout(rich(1, 0, { hangar: 2 })), { novas: 1, weaponLevel: 2 });
});
test('challenge: a hangar lowers the points by exactly CHALLENGE.support per level; support is never the main threat', () => {
  const K = Fortress.CHALLENGE; assert.ok(K.support < 0);
  for (const sd of [3, 14, 159, 2653]) { let s = newFortress(sd, 'veteran');
    for (let i = 0; i < 4; i++) { for (const q of reachable(s)) { const b = brief(s, q.key, composeC), C = composeC(b.kit, b.seed, b.sub), c0 = Fortress.challenge(s, b, C, FACTS);
        assert.ok(c0.parts.support === 0, "no hangar, no support");
        for (const h of [1, 2]) { const t = json(s); t.upgrades.hangar = h; const c = Fortress.challenge(t, b, C, FACTS);
          assert.equal(c.parts.support, K.support * h); assert.ok(Math.abs((c0.points - c.points) - (-K.support * h)) <= 0.011, 'points differ by ' + (c0.points - c.points));
          for (const k of ['encounters', 'boss', 'ground', 'length', 'force']) assert.equal(c.parts[k], c0.parts[k]);
          assert.notEqual(c.main.part, 'support'); assert.equal(c.main.part, c0.main.part); } }
      s = alive(hold(s)); } }
});
test('validate: a v4 state upgrades to v7 with no upgrades; bad upgrade levels are refused; bought upgrades round-trip', () => {
  const v4 = json(world(555)); v4.v = 4; delete v4.upgrades; const v40 = json(v4), u = validate(v4);
  assert.deepEqual(v4, v40); assert.ok(u); assert.equal(u.v, 7); assert.deepEqual(u.upgrades, { radar: 0, guns: 0, hangar: 0, engines: 0 }); assert.deepEqual(u, world(555));
  const mut = fn => { const c = json(world(555)); fn(c); return validate(c); };
  for (const id of Object.keys(UPGRADES)) {
    assert.equal(mut(c => { c.upgrades[id] = -1; }), null, id + ' negative'); assert.equal(mut(c => { c.upgrades[id] = 0.5; }), null, id + ' fractional');
    assert.equal(mut(c => { c.upgrades[id] = UPGRADES[id].costs.length + 1; }), null, id + ' above max'); assert.equal(mut(c => { delete c.upgrades[id]; }), null, id + ' missing');
    assert.equal(mut(c => { c.upgrades[id] = '1'; }), null, id + ' a string'); assert.ok(mut(c => { c.upgrades[id] = UPGRADES[id].costs.length; }), id + ' at max');
  }
  for (const bad of [null, 3, 'x', [], []]) assert.equal(mut(c => { c.upgrades = bad; }), null, 'upgrades ' + JSON.stringify(bad));
  assert.equal(mut(c => { delete c.upgrades; }), null, 'no upgrades on a v6 state');
  let s = rich(555, 100); for (const id of ['radar', 'guns', 'guns', 'hangar', 'hangar']) s = buy(s, id);
  assert.deepEqual(s.upgrades, { radar: 1, guns: 2, hangar: 2, engines: 0 }); assert.deepEqual(validate(json(s)), s);
});
test('policy: spending Orbs on repairs and upgrades sinks fewer runs than flying the same and keeping them (150 seeds x 30 steps)', () => {
  const flyRun = (sd, spend) => {
    let s = newFortress(sd * 6151, 'veteran');
    for (let i = 0; i < 30 && !s.over; i++) {
      if (spend) {
        while (s.hull <= 6 && s.hull < HULL_MAX && s.orbs >= REPAIR_COST) s = repair(s);
        for (const id of ['guns', 'radar', 'hangar']) { const up = nextUpgrade(s, id); if (up && s.orbs >= up.cost + 2) s = buy(s, id); }
      }
      const q = situations(s).find(q => q.formation && q.reach) || situations(s).find(q => q.key === 'patrol'), b = brief(s, q.key, compose);
      s = applyOutcome(launch(s, b), b.id, { result: 'cleared', score: 10, frames: 20 }).state;
    }
    return s.over === 'sunk';
  };
  let spent = 0, kept = 0;
  for (let sd = 1; sd <= 150; sd++) { if (flyRun(sd, true)) spent++; if (flyRun(sd, false)) kept++; }
  if (process.argv.includes('--verbose')) console.log('sunk with spending', spent, 'without', kept, 'of 150');
  assert.ok(spent < kept, 'with spending ' + spent + ', without ' + kept);
});

/* ---------------- the fog of war (milestone 7): explored ground, what is identified, what is a contact, what is hidden ---------------- */
const { VISUAL, RADAR, SIGHT_STEPS, LEAD, radarOf, knowledge, stakes: stakesOf } = Fortress;
const byNum = (a, b) => +a.slice(1) - +b.slice(1);
const sortedIds = ids => [...new Set(ids)].sort(byNum);
const around = (w, id) => sortedIds([id, ...neighbours(w, id).map(l => l.id)]);
/* a convoy of the given strength standing at `at`, one place from its goal (a valid formation: its goal is a neighbour of `at`) */
const convoyAt = (s, at, strength = 9) => { const to = neighbours(worldOf(s.seed), at)[0].id; return { id: 'E9', kind: 'convoy', at, to, path: [to], strength }; };
/* a place exactly `d` routes from pos, or null */
const placeAt = (s, d) => { const w = worldOf(s.seed); const l = w.locations.find(l => distance(w, s.pos, l.id) === d); return l ? l.id : null; };
/* a fresh run with one extra formation standing at `at`, nothing else on the map (so the situations are easy to read) */
const withConvoy = (s, at, strength) => putF(s, convoyAt(s, at, strength));

test('fog: newFortress explores Graf Zeppelin\'s place and its neighbours (sorted by number), lights nothing; picture shows exactly those and the roads between them', () => {
  for (const sd of SEEDS100) {
    const s = newFortress(sd, 'veteran'), w = worldOf(sd), p = picture(s), ex = new Set(s.explored);
    assert.deepEqual(s.explored, around(w, s.pos), 'seed ' + sd); assert.deepEqual(s.sight, {});
    assert.deepEqual(p.locations.map(l => l.id), w.locations.filter(l => ex.has(l.id)).map(l => l.id));
    assert.deepEqual(p.routes, w.routes.filter(r => ex.has(r.a) && ex.has(r.b)), 'seed ' + sd + ': only routes between explored places');
    assert.ok(p.routes.length > 0);
    const out = w.routes.filter(r => ex.has(r.a) !== ex.has(r.b));
    assert.equal(p.leads.length, out.length, 'seed ' + sd + ': a lead for every road into the fog');
    for (const r of out) {
      const a = locationOf(w, ex.has(r.a) ? r.a : r.b), b = locationOf(w, ex.has(r.a) ? r.b : r.a), l = p.leads.find(l => l.from === a.id && l.x === Math.round(a.x + (b.x - a.x) * LEAD) && l.y === Math.round(a.y + (b.y - a.y) * LEAD));
      assert.ok(l, 'seed ' + sd + ': no lead from ' + a.id + ' towards ' + b.id); assert.equal(l.kind, r.kind);
      assert.ok(Math.hypot(l.x - a.x, l.y - a.y) < Math.hypot(b.x - a.x, b.y - a.y) + 1, 'a stub stops short of the unexplored place');
    }
    for (const l of p.leads) assert.ok(ex.has(l.from)); /* (leads start on explored ground) */
    assert.equal(p.pos, s.pos);
  }
});

test('fog: knowledge is identified within VISUAL or when lit, a contact within the radar (one place more with the mast), else null', () => {
  let seen = { identified: 0, contact: 0, null: 0, lit: 0 };
  for (const sd of SEEDS100.slice(0, 30)) {
    const base = newFortress(sd, 'veteran'), w = worldOf(sd);
    for (const pos of w.locations.map(l => l.id)) for (const mast of [0, 1]) {
      const s = json(base); s.pos = pos; s.upgrades.radar = mast; s.step = 5;
      const k = i => (w.locations[i].id.length + i) % 3; /* (a spread of lit, just-dark and never-lit places) */
      w.locations.forEach((l, i) => { if (k(i) === 0) s.sight[l.id] = 5; else if (k(i) === 1) s.sight[l.id] = 4; });
      assert.equal(radarOf(s), RADAR + mast);
      for (const [i, l] of w.locations.entries()) {
        const d = distance(w, pos, l.id), isLit = k(i) === 0, want = d <= VISUAL || isLit ? 'identified' : d <= RADAR + mast ? 'contact' : null;
        assert.equal(knowledge(s, w, l.id), want, 'seed ' + sd + ' pos ' + pos + ' mast ' + mast + ' place ' + l.id + ' d ' + d + (isLit ? ' lit' : ''));
        seen[want === null ? 'null' : want]++; if (isLit && d > VISUAL) seen.lit++;
      }
    }
  }
  assert.ok(seen.identified > 100 && seen.contact > 100 && seen.null > 100 && seen.lit > 50, JSON.stringify(seen));
  /* the radar mast widens contacts by exactly one place, and a lit place is identified from anywhere until its step has passed */
  const s = json(newFortress(3, 'veteran')), w = worldOf(3), far = placeAt(s, RADAR + 1);
  assert.ok(far); assert.equal(knowledge(s, w, far), null); s.upgrades.radar = 1; assert.equal(knowledge(s, w, far), 'contact');
  s.sight[far] = s.step; assert.equal(knowledge(s, w, far), 'identified'); s.step += 1; assert.equal(knowledge(s, w, far), 'contact', 'sight lapses the step after');
  assert.equal(knowledge(s, w, 'L99'), null, 'a place that is not on the map is known as nothing');
});

test('fog: situations hold no hidden formation; contacts are investigate with no eta; a hidden formation still moves and arrives (its log entry has seen null)', () => {
  const kinds = { identified: 0, contact: 0, hidden: 0 };
  for (const sd of SEEDS100) {
    let s = newFortress(sd, 'veteran'); const w = worldOf(sd);
    for (let i = 0; i < 10; i++, s = alive(i % 3 === 2 ? fly(s) : hold(s))) {
      const list = situations(s), known = s.formations.filter(f => knowledge(s, w, f.at));
      assert.deepEqual(list.slice(0, -1).map(q => q.key).sort(), known.map(f => f.id).sort(), 'seed ' + sd + ' step ' + s.step);
      for (const f of s.formations) {
        const k = knowledge(s, w, f.at), q = list.find(q => q.key === f.id); kinds[k || 'hidden']++;
        if (!k) { assert.equal(q, undefined, f.id + ' is hidden but is a situation'); continue; }
        assert.equal(q.target, f.at); assert.equal(q.formation, f.id); assert.equal(q.reach, distance(w, s.pos, f.at) <= reachOf(s));
        if (k === 'contact') { assert.equal(q.side, 'contact'); assert.equal(q.purpose, 'investigate'); assert.equal(q.eta, null); }
        else { assert.equal(q.side, FORMATIONS[f.kind].side); assert.equal(q.purpose, FORMATIONS[f.kind].purpose); assert.equal(q.eta, f.path.length); }
      }
      const order = list.slice(0, -1).map(q => q.side), rank = { threat: 0, contact: 1, opportunity: 2 };
      assert.deepEqual(order, [...order].sort((a, b) => rank[a] - rank[b]), 'threats, contacts, opportunities');
      assert.equal(list[list.length - 1].key, 'patrol');
    }
  }
  assert.ok(kinds.identified > 100 && kinds.contact > 100 && kinds.hidden > 100, JSON.stringify(kinds));
  /* a hidden convoy: unknown to the player, it moves on and delivers anyway */
  let delivered = 0;
  for (const sd of SEEDS100.slice(0, 40)) {
    const s0 = newFortress(sd, 'veteran'), w = worldOf(sd), far = w.locations.filter(l => distance(w, s0.pos, l.id) > Math.max(RADAR, VISUAL));
    for (const l of far.slice(0, 2)) {
      const nb = neighbours(w, l.id).find(n => distance(w, s0.pos, n.id) > RADAR); if (!nb) continue; /* (both it and its goal out of every sight) */
      const before = nb.id;
      const s = putF(s0, { id: 'E9', kind: 'convoy', at: before, to: l.id, path: [l.id], strength: 2 });
      assert.equal(knowledge(s, w, l.id), null); assert.ok(!situations(s).some(q => q.key === 'E9'));
      const n = advance(s), e = n.log.find(e => e.what === 'delivered' && e.id === 'E9');
      assert.ok(e, 'a hidden convoy still delivers'); assert.equal(e.seen, null); assert.equal(n.enemy.stock, 1); assert.ok(!n.formations.some(f => f.id === 'E9')); delivered++;
    }
    const f = { id: 'E9', kind: 'convoy', at: far[0].id, to: far[0].id, path: [neighbours(w, far[0].id)[0].id, far[0].id], strength: 2 }, m = advance(putF(s0, f)).formations.find(g => g.id === 'E9');
    assert.equal(m.at, f.path[0]); assert.deepEqual(m.path, [far[0].id]); /* (a hidden formation moves a place on) */
  }
  assert.ok(delivered >= 30, 'hidden deliveries checked: ' + delivered);
  /* a hidden assault still strikes, and the log says seen null for it */
  const s0 = newFortress(11, 'veteran'), a = raid(s0, 5), n = advance(putF({ ...s0, pos: s0.pos }, { ...a, at: neighbours(worldOf(11), s0.pos)[0].id }));
  assert.equal(n.log.find(e => e.what === 'struck').seen, 'identified', 'an assault at Graf Zeppelin\'s own place is seen');
});

test('fog: log entries carry how much of the formation the player saw (appeared, delivered, struck)', () => {
  const w0 = worldOf(2024), s0 = newFortress(2024, 'veteran');
  for (const e of s0.log) assert.equal(e.seen, knowledge(s0, w0, e.at), 'appeared: seen follows knowledge at its first place');
  const near = neighbours(w0, s0.pos)[0].id, far = w0.locations.find(l => distance(w0, s0.pos, l.id) > RADAR).id;
  const contact = placeAt(s0, RADAR);
  const run = (kind, at, to) => advance(putF(s0, { id: 'E9', kind, at: neighbours(w0, to)[0].id, to, path: [to], strength: 1 })).log.find(e => e.id === 'E9');
  assert.equal(run('convoy', 'x', far).seen, null); assert.equal(run('convoy', 'x', contact).seen, 'contact'); assert.equal(run('convoy', 'x', near).seen, 'identified');
  assert.equal(run('assault', 'x', s0.pos).seen, 'identified');
});

test('fog: picture never leaks (200 seeds x 10 steps): only explored places, routes, paths and goals; contacts carry neither kind nor strength', () => {
  let ids = 0, contacts = 0, cuts = 0;
  for (let sd = 1; sd <= 200; sd++) {
    let s = newFortress(sd * 6151, 'veteran'); const w = worldOf(s.seed);
    for (let i = 0; i < 10; i++, s = alive(i % 2 ? hold(s) : fly(s))) {
      const p = picture(s), ex = new Set(s.explored), known = f => knowledge(s, w, f.at);
      assert.deepEqual(Object.keys(p).sort(), ['contacts', 'formations', 'leads', 'locations', 'pos', 'routes', 'skyfort']);
      assert.equal(p.skyfort, ex.has(Fortress.skyfortOf(w)) ? Fortress.skyfortOf(w) : null, 'seed ' + sd);
      for (const l of p.locations) assert.ok(ex.has(l.id), 'seed ' + sd + ': ' + l.id + ' is not explored');
      for (const r of p.routes) assert.ok(ex.has(r.a) && ex.has(r.b), 'seed ' + sd + ': route ' + r.id + ' leaves the explored ground');
      for (const l of p.leads) { assert.deepEqual(Object.keys(l).sort(), ['from', 'kind', 'x', 'y']); assert.ok(ex.has(l.from)); }
      assert.deepEqual(p.formations.map(f => f.id).sort(), s.formations.filter(f => known(f) === 'identified').map(f => f.id).sort());
      assert.deepEqual(p.contacts.map(c => c.id).sort(), s.formations.filter(f => known(f) === 'contact').map(f => f.id).sort());
      for (const f of p.formations) {
        const real = s.formations.find(g => g.id === f.id);
        assert.deepEqual(Object.keys(f).sort(), ['at', 'eta', 'id', 'kind', 'path', 'strength', 'to']);
        assert.equal(f.strength, real.strength); assert.equal(f.kind, real.kind); assert.equal(f.eta, real.path.length);
        assert.ok(ex.has(f.at), 'seed ' + sd + ' ' + f.id + ' at ' + f.at + ' is identified on unexplored ground');
        for (const id of f.path) assert.ok(ex.has(id), 'seed ' + sd + ': path of ' + f.id + ' shows ' + id);
        assert.deepEqual(f.path, real.path.slice(0, f.path.length)); /* (the path is cut, never changed) */
        if (f.to === null) { assert.ok(!ex.has(real.to)); cuts++; } else { assert.equal(f.to, real.to); assert.ok(ex.has(f.to)); }
        if (f.path.length < real.path.length) assert.ok(!ex.has(real.path[f.path.length]), 'cut at the first unexplored place');
        ids++;
      }
      for (const c of p.contacts) {
        assert.deepEqual(Object.keys(c).sort(), ['id', 'place', 'x', 'y']); contacts++;
        const real = s.formations.find(g => g.id === c.id), l = locationOf(w, real.at);
        assert.equal(c.x, l.x); assert.equal(c.y, l.y);
        assert.equal(c.place, ex.has(real.at) ? real.at : null, 'a contact on unexplored ground names no place');
      }
      /* nothing about an unexplored place, a hidden formation or the world's own data is anywhere in the picture */
      const text = JSON.stringify(p);
      for (const id of (text.match(/"L\d+"/g) || [])) assert.ok(ex.has(id.slice(1, -1)), 'seed ' + sd + ': ' + id + ' in the picture');
      for (const f of s.formations.filter(f => !known(f))) assert.ok(!text.includes('"' + f.id + '"'), 'seed ' + sd + ': hidden ' + f.id + ' in the picture');
    }
  }
  assert.ok(ids > 200 && contacts > 100 && cuts > 20, 'too little covered: ' + [ids, contacts, cuts]);
});

test('fog: a sortie (cleared, withdrawn or lost) explores its target and the neighbours for good and lights them for SIGHT_STEPS steps; then they go dark again', () => {
  let checked = 0;
  for (const sd of SEEDS100.slice(0, 40)) {
    const s0 = newFortress(sd, 'veteran'), w = worldOf(sd), P = placeAt(s0, 2);
    if (!P) continue;
    const dark = neighbours(w, P).map(l => l.id).filter(id => distance(w, s0.pos, id) > Math.max(RADAR, VISUAL))[0]; /* a place next to the target the radar does not reach */
    for (const result of ['cleared', 'withdrawn', 'lost']) {
      const s = withConvoy(s0, P, 9), b = brief(s, 'E9', compose), T = s.step, spot = around(w, P);
      assert.ok(!s.explored.includes(P) || s0.explored.includes(P));
      assert.equal(knowledge(s, w, P), 'contact', 'the convoy two places out is a contact');
      const n = applyOutcome(launch(s, b), b.id, { result, score: 5, frames: 9 }).state;
      for (const id of spot) { assert.ok(n.explored.includes(id), result + ': ' + id + ' explored'); assert.equal(n.sight[id], T + SIGHT_STEPS, result + ': ' + id + ' lit through step ' + (T + SIGHT_STEPS)); }
      assert.deepEqual(n.explored, sortedIds([...s.explored, ...spot])); assert.equal(n.step, T + 1);
      assert.deepEqual(Object.keys(n.sight).sort(byNum), spot);
      assert.equal(knowledge(n, w, P), 'identified', result + ': what was flown over is seen');
      /* the sight lapses; the ground stays explored */
      let h = n, held = 0;
      while (h.step < T + SIGHT_STEPS) { assert.equal(knowledge(h, w, P), 'identified'); h = alive(hold(h)); held++; }
      assert.equal(knowledge(h, w, P), 'identified', 'still lit at step ' + h.step); assert.equal(held, SIGHT_STEPS - 1);
      if (dark) assert.equal(knowledge(h, w, dark), 'identified');
      h = alive(hold(h));
      assert.equal(knowledge(h, w, P), 'contact', result + ': back to a contact'); if (dark) assert.equal(knowledge(h, w, dark), null, result + ': hidden again');
      for (const id of spot) assert.ok(h.explored.includes(id), 'explored for good');
      const lateF = putF(h, convoyAt(h, P, 3)); /* (a formation there now: a contact in the situations, as it was identified before) */
      assert.equal(situations(lateF).find(q => q.key === 'E9').side, 'contact');
      assert.equal(situations(putF({ ...n, hull: HULL_MAX }, convoyAt(n, P, 3))).find(q => q.key === 'E9').side, 'opportunity');
      if (dark) { assert.ok(!situations(putF(h, convoyAt(h, dark, 3))).some(q => q.key === 'E9'), 'a formation on dark ground is hidden again'); }
      checked++;
    }
  }
  assert.ok(checked >= 60, 'cases: ' + checked);
});

test('fog: stakes for a contact is { unknown: true }; challenge for an investigate brief is unknown and counts no force; identified ones are not', () => {
  let n = 0;
  for (const sd of SEEDS100.slice(0, 40)) {
    const s0 = newFortress(sd, 'veteran'), P = placeAt(s0, 2); if (!P) continue;
    const s = withConvoy(s0, P, 9), b = brief(s, 'E9', composeC), C = composeC(b.kit, b.seed, b.sub), c = Fortress.challenge(s, b, C, FACTS);
    assert.deepEqual(stakesOf(s, b), { unknown: true }); assert.deepEqual(stakesOf(s, { formation: 'E9' }), { unknown: true });
    assert.equal(c.unknown, true); assert.equal(c.parts.force, 0); assert.notEqual(c.main.part, 'force'); assert.equal(b.purpose, 'investigate');
    const known = lit(s), kb = brief(known, 'E9', composeC), kc = Fortress.challenge(known, kb, composeC(kb.kit, kb.seed, kb.sub), FACTS);
    assert.equal(kc.unknown, false); assert.equal(kc.parts.force, Fortress.CHALLENGE.force * 9); assert.ok(kc.points > c.points - 0.011 || kb.sub !== b.sub);
    assert.equal(stakesOf(known, { formation: 'E9' }).damage, CLEARED_DAMAGE);
    assert.equal(Fortress.challenge(s, brief(s, 'patrol', composeC), C, FACTS).unknown, false, 'a patrol is not unknown, only a force that is');
    n++;
  }
  assert.ok(n >= 30, 'cases: ' + n);
});

test('fog: brief and launch work for a reachable contact (investigate, no fits, sub 0); a hidden or unreachable one is no situation', () => {
  let n = 0;
  for (const sd of SEEDS100.slice(0, 40)) {
    const s0 = newFortress(sd, 'veteran'), w = worldOf(sd), P = placeAt(s0, 2); if (!P) continue;
    const s = withConvoy(s0, P, 2), q = situations(s).find(q => q.key === 'E9');
    assert.deepEqual(q, { key: 'E9', side: 'contact', purpose: 'investigate', target: P, formation: 'E9', eta: null, reach: true });
    const b = brief(s, 'E9', compose), L = launch(s, b);
    assert.equal(b.purpose, 'investigate'); assert.deepEqual(b.fits, []); assert.equal(b.sub, 0); assert.equal(b.formation, 'E9'); assert.equal(b.target, P); assert.equal(b.kit, locationOf(w, P).kit);
    assert.deepEqual(L.active, b); assert.deepEqual(validate(json(L)), L);
    assert.throws(() => launch(s, { ...b, purpose: 'intercept' }));
    /* the same convoy on hidden ground: no situation, no brief */
    const far = placeAt(s0, RADAR + 1);
    if (far) { const h = withConvoy(s0, far, 2); assert.throws(() => brief(h, 'E9', compose), /no situation/); assert.ok(!situations(h).some(q => q.key === 'E9'));
      const m = json(h); m.upgrades.radar = 1; const q2 = situations(m).find(q => q.key === 'E9'); assert.equal(q2.side, 'contact'); assert.equal(q2.reach, true, 'with the mast the contact is also in reach'); assert.equal(brief(m, 'E9', compose).purpose, 'investigate'); }
    /* an out-of-reach contact: seen on the radar (RADAR 2 = REACH 2 without the mast, so only with the mast does RADAR + 1 > REACH show it) */
    n++;
  }
  assert.ok(n >= 30, 'cases: ' + n);
});

test('fog: validate upgrades v5 to v7 (explored = pos and neighbours, sight empty); refuses bad explored and sight; round-trips after sorties', () => {
  for (const sd of [1, 77, 4242, -9]) {
    const s = newFortress(sd, 'ace'), v5 = json(s); v5.v = 5; delete v5.explored; delete v5.sight; const v50 = json(v5), u = validate(v5);
    assert.deepEqual(v5, v50); assert.ok(u); assert.equal(u.v, 7); assert.deepEqual(u.explored, around(worldOf(sd), s.pos)); assert.deepEqual(u.sight, {}); assert.deepEqual(u, s);
    const moved = json(s); moved.v = 5; delete moved.explored; delete moved.sight; moved.pos = 'L3'; assert.deepEqual(validate(moved).explored, around(worldOf(sd), 'L3'), 'a v5 state at another place explores around it');
  }
  const s = newFortress(555, 'veteran'), mut = fn => { const c = json(s); fn(c); return validate(c); };
  assert.ok(mut(c => { c.explored.push('L5'); }), 'more explored ground is fine'); assert.ok(mut(c => { c.sight = { L5: 0, L6: 7 }; }), 'a sight map is fine');
  assert.equal(mut(c => { c.explored.push('L99'); }), null, 'unknown place in explored');
  assert.equal(mut(c => { c.explored = c.explored.filter(id => id !== c.pos); }), null, 'explored must hold pos');
  assert.equal(mut(c => { c.explored = []; }), null);
  assert.equal(mut(c => { c.explored = 'L0'; }), null); assert.equal(mut(c => { delete c.explored; }), null); assert.equal(mut(c => { c.explored.push(3); }), null);
  assert.equal(mut(c => { c.sight = { L99: 3 }; }), null, 'unknown place in sight');
  assert.equal(mut(c => { c.sight = { L1: -1 }; }), null, 'negative step'); assert.equal(mut(c => { c.sight = { L1: 1.5 }; }), null, 'fractional step');
  assert.equal(mut(c => { c.sight = { L1: '3' }; }), null); assert.equal(mut(c => { c.sight = []; }), null, 'sight as an array');
  assert.equal(mut(c => { c.sight = [1, 2]; }), null); assert.equal(mut(c => { c.sight = null; }), null); assert.equal(mut(c => { delete c.sight; }), null);
  /* a state with sorties behind it round-trips, with its sight and explored ground */
  for (const sd of [1, 4242, 99991, -77]) {
    let t = newFortress(sd, 'veteran');
    for (let i = 0; i < 6; i++) { t = alive(i % 2 ? hold(t) : fly(t)); assert.deepEqual(validate(json(t)), t); }
    assert.ok(Object.keys(t.sight).length > 0 && t.explored.length > around(worldOf(sd), t.pos).length - 1);
    const dup = json(t); dup.explored = [...dup.explored, ...dup.explored]; assert.deepEqual(validate(dup).explored, t.explored, 'duplicates are folded');
  }
});

test('fog: exploration grows: 15 steps of flying the first reachable situation explore more than half the map on average (100 seeds)', () => {
  let share = 0, min = 1;
  for (let sd = 1; sd <= 100; sd++) {
    let s = newFortress(sd * 3571, 'veteran');
    for (let i = 0; i < 15 && !s.over; i++) {
      const q = reachable(s)[0], b = brief(s, q.key, compose);
      s = alive(applyOutcome(launch(s, b), b.id, { result: 'cleared', score: 5, frames: 9 }).state);
    }
    const f = s.explored.length / worldOf(s.seed).locations.length; share += f; min = Math.min(min, f);
    assert.ok(s.explored.includes(s.pos));
  }
  const mean = share / 100;
  if (process.argv.includes('--verbose')) console.log('explored share after 15 steps: mean ' + (100 * mean).toFixed(1) + '%, lowest ' + (100 * min).toFixed(1) + '%');
  assert.ok(mean > 0.5, 'mean explored share ' + mean);
});

test('fog: a later sortie never shortens a longer sight', () => {
  const s = json(newFortress(2468, 'veteran')), w = worldOf(s.seed), t = brief(s, 'patrol', compose).target;
  s.sight[t] = s.step + 50; const b = brief(s, 'patrol', compose), out = applyOutcome(launch(s, b), b.id, { result: 'withdrawn' }).state;
  assert.equal(out.sight[t], s.step + 50);
  for (const n of neighbours(w, t)) if (s.sight[n.id] === undefined) assert.equal(out.sight[n.id], s.step + Fortress.SIGHT_STEPS);
});

/* ---------------- moving Graf Zeppelin (milestone 8): moves, move, pursuit, engines ---------------- */
const { moves, move, speedOf, buy: buyUp } = Fortress;
/* the state a move to `to` must give before the world moves on, built by hand: new place, explored around it, the 'moved' entry */
const movedByHand = (s, to) => { const c = json(s), w = worldOf(c.seed); c.pos = to; c.explored = sortedIds([...c.explored, ...around(w, to)]); return c; };
/* a move's note, added after the world's step it took (with that step), as move() does */
const notedMove = (n, from, to) => { const c = json(n); c.log.push({ step: c.step, what: 'moved', from, to }); if (c.log.length > LOG_MAX) c.log.splice(0, c.log.length - LOG_MAX); return c; };
const withEngines = s => { const c = json(s); c.upgrades.engines = 1; return c; };

test('move: moves() is empty while a sortie is active or the run is over', () => {
  const s = world(), b = brief(s, 'patrol', compose), L = launch(s, b);
  assert.ok(moves(s).length > 0); assert.deepEqual(moves(L), []);
  const over = { ...json(s), hull: 0, over: 'sunk' }; assert.deepEqual(moves(over), []);
  assert.deepEqual(moves(withEngines(L)), []);
});
test('move: moves() lists only explored places other than pos, each within speed along the routes, nearest first then by number; engines widen it to 2 steps', () => {
  let saw2 = 0;
  for (const sd of [1, 77, 4242, 99991, -9, 555]) {
    const s0 = newFortress(sd, 'veteran'), w = worldOf(sd);
    for (const s of [s0, lit(s0)]) for (const e of [0, 1]) {
      const t = e ? withEngines(s) : s, m = moves(t), max = speedOf(t);
      assert.equal(max, e ? 2 : 1);
      for (const x of m) { assert.ok(t.explored.includes(x.id)); assert.notEqual(x.id, t.pos); assert.equal(x.steps, distance(w, t.pos, x.id)); assert.ok(x.steps >= 1 && x.steps <= max); }
      const want = t.explored.filter(id => id !== t.pos && distance(w, t.pos, id) <= max);
      assert.deepEqual(m.map(x => x.id).sort(byNum), want.sort(byNum), 'every explored place within speed, no other');
      for (let k = 1; k < m.length; k++) assert.ok(m[k - 1].steps < m[k].steps || (m[k - 1].steps === m[k].steps && +m[k - 1].id.slice(1) < +m[k].id.slice(1)), 'sorted');
      if (e && m.some(x => x.steps === 2)) saw2++;
    }
    assert.ok(moves(s0).every(x => x.steps === 1), 'without engines only the next places');
    assert.deepEqual(moves(s0).map(x => x.id), neighbours(w, s0.pos).map(l => l.id).sort(byNum), 'a new run has explored pos and its neighbours');
    assert.ok(moves(lit(s0)).length === neighbours(w, s0.pos).length, 'speed 1 reaches neighbours only, even with everything explored');
    assert.ok(moves(lit(withEngines(s0))).length > moves(lit(s0)).length, 'engines widen the set');
  }
  assert.ok(saw2 > 0);
  /* with engines, a place two steps away that is not explored is still not offered */
  const s = withEngines(newFortress(4242, 'veteran')), w = worldOf(4242);
  assert.ok(moves(s).every(x => s.explored.includes(x.id)));
  assert.ok(w.locations.some(l => distance(w, s.pos, l.id) === 2 && !s.explored.includes(l.id)) ? !moves(s).some(x => !s.explored.includes(x.id)) : true);
});
test('move: refuses an unexplored place, pos, a place beyond speed, an unknown place, while a sortie is active and when the run is over', () => {
  const s = world(4242), w = worldOf(s.seed), t = lit(s);
  const unexplored = w.locations.find(l => !s.explored.includes(l.id)).id;
  assert.throws(() => move(s, unexplored), /cannot move/); assert.throws(() => move(s, s.pos), /cannot move/); assert.throws(() => move(s, 'L99'), /cannot move/);
  const far = w.locations.find(l => distance(w, s.pos, l.id) === 2).id;
  assert.throws(() => move(t, far), /cannot move/, 'two steps away at speed 1, though explored');
  assert.doesNotThrow(() => move(withEngines(t), far));
  assert.throws(() => move(withEngines(s), far), /cannot move/, 'two steps away and unexplored, even with engines');
  const L = launch(s, brief(s, 'patrol', compose)); assert.throws(() => move(L, moves(s)[0].id), /active/);
  const over = { ...json(s), hull: 0, over: 'sunk' }; assert.throws(() => move(over, moves(s)[0].id), /over/);
  assert.throws(() => move(s), /cannot move/);
});
test('move: sets the place, explores around it, passes exactly one step, logs moved with that step and leaves its input unchanged', () => {
  for (const sd of [1, 77, 4242, 99991, -9, 555]) for (const e of [0, 1]) {
    const s = e ? withEngines(lit(newFortress(sd, 'veteran'))) : newFortress(sd, 'veteran');
    for (const m of moves(s)) {
      const before = json(s), n = move(s, m.id);
      assert.deepEqual(s, before, 'input untouched');
      assert.equal(n.pos, m.id); assert.equal(n.step, s.step + 1);
      for (const id of around(worldOf(sd), m.id)) assert.ok(n.explored.includes(id));
      assert.deepEqual(n, notedMove(advance(movedByHand(s, m.id)), s.pos, m.id), 'a move is the moved state advanced once, then noted');
      assert.deepEqual(n.log.at(-1), { step: s.step + 1, what: 'moved', from: s.pos, to: m.id });
      assert.deepEqual(validate(json(n)), n);
    }
  }
  /* the 'moved' entry carries the step the move took, even late in a run (the log is trimmed) */
  let s = world(7); for (let i = 0; i < 6; i++) s = alive(i % 2 ? hold(s) : move(s, moves(s)[0].id));
  const to = moves(s)[0].id, n = move(s, to);
  assert.deepEqual(n.log.at(-1), { step: s.step + 1, what: 'moved', from: s.pos, to }); assert.deepEqual(n, notedMove(advance(movedByHand(s, to)), s.pos, to));
});
test('move: pursuit: after a move every assault has the new place as its goal and a shortest route to it; a convoy keeps its goal', () => {
  let assaults = 0, convoys = 0;
  for (const sd of [1, 77, 4242, 99991, -9, 555, 31337, 8, 12]) {
    let s = newFortress(sd, 'veteran');
    for (let i = 0; i < 6 && !s.over; i++) {
      const m = moves(s); if (!m.length) break;
      const to = m[i % m.length].id, w = worldOf(sd), n = move(s, to);
      for (const f of s.formations) {
        const g = n.formations.find(x => x.id === f.id);
        if (f.kind === 'convoy') { convoys++; if (g) assert.equal(g.to, f.to, 'a convoy keeps its goal'); continue; }
        assaults++;
        const way = routeBetween(w, f.at, to);
        if (!way || !way.length) continue;
        if (way.length === 1) { assert.ok(!g, 'an assault one place away arrives'); assert.ok(n.log.some(x => x.what === 'struck' && x.id === f.id && x.at === to)); continue; }
        assert.ok(g, 'an assault further away is still on the map'); assert.equal(g.to, to); assert.equal(g.at, way[0]);
        assert.deepEqual(g.path, way.slice(1), 'the rest of a shortest route'); assert.equal(g.path.length, distance(w, g.at, to)); assert.equal(g.path.at(-1), to);
      }
      s = alive(n);
    }
  }
  assert.ok(assaults > 10 && convoys > 10, assaults + ' assaults, ' + convoys + ' convoys checked');
});
test('move: pursuit: an assault that reaches the new place strikes it, identified', () => {
  let tested = 0;
  for (let sd = 1; sd <= 40 && tested < 5; sd++) {
    const s0 = world(sd), w = worldOf(sd);
    for (const m of moves(s0)) {
      const nb = neighbours(w, m.id).find(l => l.id !== m.id && l.id !== s0.pos); if (!nb) continue;
      const f = { id: 'E8', kind: 'assault', at: nb.id, to: s0.pos, path: [s0.pos], strength: 5 }, s = putF(s0, f), n = move(s, m.id);
      assert.equal(n.pos, m.id); assert.equal(n.hull, HULL_MAX - (5 - GUNS));
      const e = n.log.find(x => x.what === 'struck' && x.id === 'E8'); assert.ok(e); assert.equal(e.at, m.id); assert.equal(e.damage, 5 - GUNS); assert.equal(e.seen, 'identified');
      assert.ok(!n.formations.some(x => x.id === 'E8')); tested++; break;
    }
  }
  assert.ok(tested >= 3, 'cases built: ' + tested);
});
test('move: fleeing: moving away from an assault two places off delays its arrival by at least one step compared with staying', () => {
  const arrival = (s, E) => { for (let k = 1; k <= 10; k++) { s = alive(s); const n = s.step === 0 && k === 1 && E.first ? E.first(s) : hold(s); s = n; if (s.log.some(x => x.what === 'struck' && x.id === 'E8')) return k; } return null; };
  let cases = 0;
  for (let sd = 1; sd <= 60; sd++) {
    const s0 = world(sd), w = worldOf(sd);
    for (const A of w.locations) {
      if (distance(w, s0.pos, A.id) !== 2) continue;
      const away = moves(s0).find(m => distance(w, m.id, A.id) > 2); if (!away) continue;
      const s = putF(s0, { id: 'E8', kind: 'assault', at: A.id, to: s0.pos, path: routeBetween(w, A.id, s0.pos), strength: 3 });
      const stay = arrival(s, {}), flee = arrival(s, { first: x => move(x, away.id) });
      assert.equal(stay, 2, 'staying: it arrives in two steps');
      assert.ok(flee !== null && flee >= stay + 1, 'fleeing delays it: ' + flee + ' vs ' + stay);
      cases++; break;
    }
  }
  assert.ok(cases >= 3, 'cases built: ' + cases);
});
test('move: engines cost 4 Orbs and make the speed 2; validate upgrades v6 to v7 with engines 0 and refuses bad levels', () => {
  const s = rich(5, 100); assert.equal(speedOf(s), 1); assert.deepEqual(nextUpgrade(s, 'engines'), { id: 'engines', level: 1, cost: 4 });
  const n = buyUp(s, 'engines'); assert.equal(n.orbs, 96); assert.equal(n.upgrades.engines, 1); assert.equal(speedOf(n), 2); assert.equal(speedOf(s), 1, 'input untouched');
  assert.deepEqual(n.log.at(-1), { step: s.step, what: 'built', id: 'engines', level: 1, orbs: 4 }); assert.equal(n.step, s.step);
  assert.throws(() => buyUp(n, 'engines'), /no further/);
  assert.throws(() => buyUp(rich(5, 3), 'engines'), /costs 4/); assert.equal(buyUp(rich(5, 4), 'engines').orbs, 0);
  const v6 = json(world(555)); v6.v = 6; delete v6.upgrades.engines; const v60 = json(v6), u = validate(v6);
  assert.deepEqual(v6, v60); assert.ok(u); assert.equal(u.v, 7); assert.equal(u.upgrades.engines, 0); assert.deepEqual(u, world(555));
  const v6b = json(world(555)); v6b.v = 6; v6b.upgrades = { radar: 1, guns: 2, hangar: 1 }; assert.deepEqual(validate(v6b).upgrades, { radar: 1, guns: 2, hangar: 1, engines: 0 });
  const mut = v => { const c = json(world(555)); c.upgrades.engines = v; return validate(c); };
  assert.ok(mut(0)); assert.ok(mut(1)); assert.equal(mut(2), null); assert.equal(mut(-1), null); assert.equal(mut(0.5), null); assert.equal(mut('1'), null); assert.equal(mut(undefined), null);
});
test('move: sanity over 100 seeds x 20 actions of move, hold, patrol (and repair, engines): pos explored, validate accepts, the hull rises only by repair', () => {
  let moved = 0;
  for (let sd = 1; sd <= 100; sd++) {
    let s = newFortress(sd * 7919, 'veteran');
    for (let i = 0; i < 20 && !s.over; i++) {
      const r = Fortress.hash(sd, i), m = moves(s); let n, repaired = false;
      if (r < 0.4 && m.length) { n = move(s, m[Math.floor(Fortress.hash(i, sd) * m.length)].id); moved++; }
      else if (r < 0.6) n = hold(s);
      else if (r < 0.8) { const b = brief(s, 'patrol', compose); n = applyOutcome(launch(s, b), b.id, { result: 'cleared', score: 5, frames: 9 }).state; }
      else if (s.orbs >= REPAIR_COST && s.hull < HULL_MAX) { n = Fortress.repair(s); repaired = true; }
      else if (s.orbs >= 4 && s.upgrades.engines === 0) n = buyUp(s, 'engines');
      else n = hold(s);
      if (!repaired) assert.ok(n.hull <= s.hull, 'the hull rose without a repair');
      assert.ok(n.explored.includes(n.pos), 'pos is explored'); assert.deepEqual(validate(json(n)), n);
      s = n;
    }
  }
  assert.ok(moved > 200, 'moves made: ' + moved);
});

test('move: onto the place an assault group holds: it strikes at once', () => {
  let made = 0;
  for (let sd = 1; sd < 400 && made < 3; sd++) {
    const s = lit(newFortress(sd, 'ace')), w = worldOf(s.seed), a = s.formations.find(f => f.kind === 'assault'); if (!a) continue;
    const dest = Fortress.moves(s).find(m => m.steps === 1); if (!dest) continue;
    a.at = dest.id; a.path = [s.pos]; a.to = s.pos; a.strength = 4; /* (an assault group standing where Graf Zeppelin is about to move) */
    if (!validate(json(s))) continue; made++;
    const out = Fortress.move(s, dest.id), hit = out.log.find(e => e.what === 'struck' && e.id === a.id);
    assert.ok(hit && hit.fortress && hit.at === dest.id, 'it struck Graf Zeppelin at its new place');
    assert.equal(out.hull, Fortress.HULL_MAX - (4 - Fortress.gunsOf(s))); assert.ok(!out.formations.some(f => f.id === a.id));
  }
  assert.ok(made >= 3, 'cases built: ' + made);
});

// ---- the mode difficulty's pressure (milestone 9) ----
const PFIELDS = ['assaultShare', 'cargo', 'formationsMax', 'found', 'repairHull', 'replace', 'spawnEvery', 'stockStep'];
test('pressure: PRESSURE has exactly the DIFFS and the same fields; the rows are ordered Rookie, Veteran, Ace; Veteran is the named constants', () => {
  const P = Fortress.PRESSURE; assert.deepEqual(Object.keys(P).sort(), [...DIFFS].sort());
  for (const d of DIFFS) { assert.deepEqual(Object.keys(P[d]).sort(), PFIELDS, d); for (const k of PFIELDS) assert.ok(Number.isFinite(P[d][k]) && P[d][k] >= 0, d + ' ' + k); assert.ok(P[d].spawnEvery >= 1 && P[d].stockStep >= 1); }
  const [r, v, a] = DIFFS.map(d => P[d]);
  for (const k of ['formationsMax', 'replace']) assert.ok(r[k] <= v[k] && v[k] <= a[k], k + ' rises with the difficulty');
  assert.ok(r.assaultShare <= v.assaultShare && v.assaultShare <= a.assaultShare && r.assaultShare > 0 && a.assaultShare < 1, 'assaultShare: Rookie <= Veteran <= Ace');
  for (const k of ['stockStep', 'repairHull', 'cargo', 'found']) assert.ok(r[k] >= v[k] && v[k] >= a[k], k + ' falls with the difficulty');
  assert.deepEqual({ cargo: CARGO, found: FOUND, replace: REPLACE, stockStep: STOCK_STEP, repairHull: Fortress.REPAIR_HULL, formationsMax: FORMATIONS_MAX },
    { cargo: v.cargo, found: v.found, replace: v.replace, stockStep: v.stockStep, repairHull: v.repairHull, formationsMax: v.formationsMax });
  assert.equal(Fortress.pressure({ diff: 'ace' }), P.ace); assert.equal(Fortress.pressure(newFortress(1, 'rookie')), P.rookie);
});

test('pressure: the same seed gives the same world, start place and explored ground at every difficulty', () => {
  for (let seed = 1; seed <= 40; seed++) { const [r, v, a] = DIFFS.map(d => newFortress(seed * 7919, d));
    for (const o of [v, a]) { assert.equal(o.pos, r.pos); assert.deepEqual(o.explored, r.explored); }
    assert.deepEqual(worldOf(seed * 7919), worldOf(seed * 7919)); }
});

test('pressure: formations on the map never exceed formationsMax; at spawnEvery 1 one is made at every step that has room', () => {
  for (const d of DIFFS) { const P = Fortress.PRESSURE[d]; assert.equal(P.spawnEvery, 1, d + ' spawns every step');
    for (let seed = 1; seed <= 100; seed++) { let s = newFortress(seed * 131, d);
      for (let i = 0; i < 30; i++) { const before = s.made; s = advance(s); const sunk = !!s.over; s.hull = HULL_MAX; s.over = null;
        assert.ok(s.formations.length <= P.formationsMax, d + ' ' + seed + ' step ' + s.step);
        /* (made counts every formation made, placed or not; a step that sank the run makes none) */
        assert.ok(s.made - before === 0 || (s.made - before === 1 && !sunk));
        if (!sunk && s.formations.length < P.formationsMax) assert.equal(s.made - before, 1, d + ' ' + seed + ' step ' + s.step + ': room, so one was made'); } } }
});

test('pressure: the share of assault groups among the formations made after the start matches assaultShare', () => {
  for (const d of DIFFS) { let n = 0, assaults = 0;
    for (let seed = 1; seed <= 300; seed++) { let s = newFortress(seed * 37 + 5, d);
      for (let i = 0; i < 30; i++) { s = advance(s); s.hull = HULL_MAX; s.over = null;
        for (const e of s.log) if (e.what === 'appeared' && e.step === s.step) { n++; if (e.kind === 'assault') assaults++; } } } /* (the log keeps only LOG_MAX events: read each step's) */
    assert.ok(n > 500, d + ' formations made: ' + n);
    assert.ok(Math.abs(assaults / n - Fortress.PRESSURE[d].assaultShare) <= 0.07, d + ' share ' + (assaults / n).toFixed(3) + ' of ' + n); }
});

test('pressure: assault strength, cargo, found, the cost of a lost sortie and a repair follow the run\'s own difficulty', () => {
  const nothing = () => ({ encPlan: [] }), done = { result: 'cleared', score: 1, frames: 1 };
  for (const d of DIFFS) { const P = Fortress.PRESSURE[d], s0 = newFortress(4242, d), step = Fortress.pressure(s0).stockStep;
    for (const stock of [0, 1, 2, 3, 4, 5, 6, 9]) { assert.equal(strengthOf('assault', stock, step), FORMATIONS.assault.strength + Math.min(Fortress.ASSAULT_GROWTH, Math.floor(stock / P.stockStep)), d + ' stock ' + stock);
      assert.equal(strengthOf('convoy', stock, step), FORMATIONS.convoy.strength); }
    /* an assault made while the stock is 5 carries that strength */
    let s = json(s0), got = null, stock = 0; s.enemy.stock = 5;
    for (let i = 0; i < 80 && !got; i++) { s = advance(s); s.hull = HULL_MAX; s.over = null; stock = s.enemy.stock; /* (a convoy delivered in the step raises it before the spawn) */
      got = s.formations.find(f => f.kind === 'assault' && s.log.some(e => e.what === 'appeared' && e.id === f.id && e.step === s.step)); s.enemy.stock = 5; }
    assert.ok(got, d + ' an assault was made'); assert.equal(got.strength, strengthOf('assault', stock, P.stockStep), d);
    /* a convoy cleared pays cargo; a patrol pays found */
    const c = putF(s0, conv(s0, 2)), bc = { id: 'M1', n: 1, key: 'E9', purpose: 'intercept', formation: 'E9', target: c.formations[0].at, kit: 'temperate', seed: 1, sub: 0, fits: [] };
    assert.equal(stakes(c, bc).orbs, P.cargo, d);
    const cl = json(c); cl.active = bc; cl.missions = 1; const after = applyOutcome(cl, 'M1', done).state;
    assert.equal(after.log.find(e => e.what === 'destroyed').orbs, P.cargo, d); assert.equal(after.orbs, P.cargo, d);
    const pb = brief(s0, 'patrol', nothing); assert.equal(stakes(s0, pb).orbs, P.found, d);
    assert.equal(applyOutcome(launch(s0, pb), pb.id, done).state.orbs, P.found, d);
    /* a lost sortie costs min(replace, orbs) */
    for (const orbs of [0, 1, 5]) { const l = json(s0); l.orbs = orbs; const lb = brief(l, 'patrol', nothing), lost = applyOutcome(launch(l, lb), lb.id, { result: 'lost', score: 0, frames: 1 }).state;
      assert.equal(lost.orbs, orbs - Math.min(P.replace, orbs), d + ' orbs ' + orbs); }
    /* a repair gives min(HULL_MAX - hull, repairHull) */
    for (const hull of [1, 5, 8, 9]) { const r = json(s0); r.hull = hull; r.orbs = 4; const fixed = Fortress.repair(r); assert.equal(fixed.hull, hull + Math.min(HULL_MAX - hull, P.repairHull), d + ' hull ' + hull); assert.equal(fixed.orbs, 2); } }
});

test('pressure: the challenge never reads the difficulty, with upgrades, damage and a formation to fly against too', () => {
  for (const sd of [3, 99, 2024]) { const s = lit(newFortress(sd, 'rookie')); s.upgrades = { radar: 1, guns: 1, hangar: 2, engines: 0 }; s.hull = 4; s.enemy.stock = 5;
    for (const q of reachable(s)) { const b = brief(s, q.key, composeC), C = composeC(b.kit, b.seed, b.sub), c0 = Fortress.challenge(s, b, C, FACTS);
      for (const d of DIFFS) assert.deepEqual(Fortress.challenge(Object.assign(json(s), { diff: d }), b, C, FACTS), c0, d + ' ' + q.key); } }
});

test('pressure: one fixed policy loses strictly more runs at every step up in difficulty (Rookie < Veteran < Ace)', () => {
  const nothing = () => ({ encPlan: [] }), lost = {};
  for (const d of DIFFS) { lost[d] = 0;
    for (let seed = 1; seed <= 150; seed++) { let s = newFortress(seed * 104729 + 3, d);
      for (let i = 0; i < 30 && !s.over; i++) {
        if (s.hull <= 6 && s.orbs >= Fortress.REPAIR_COST) s = Fortress.repair(s);
        for (const id of ['guns', 'radar', 'hangar']) { const up = Fortress.nextUpgrade(s, id); if (up && s.orbs >= up.cost + 2) s = Fortress.buy(s, id); }
        const open = reachable(s), q = open.find(q => q.formation) || open[0], b = brief(s, q.key, nothing), r = Fortress.hash(s.seed, s.step * 31 + 7);
        s = applyOutcome(launch(s, b), b.id, { result: r < 0.7 ? 'cleared' : r < 0.85 ? 'withdrawn' : 'lost', score: 10, frames: 20 }).state; }
      if (s.over) lost[d]++; } }
  if (process.argv.includes('--verbose')) console.log('pressure: runs lost of 150 (rookie, veteran, ace)', lost.rookie, lost.veteran, lost.ace);
  assert.ok(lost.rookie < lost.veteran && lost.veteran < lost.ace, JSON.stringify(lost));
});


/* ---------------- the win condition: the sky fortress ---------------- */
const { skyfortOf, SKYFORT_STRENGTH, CHALLENGE } = Fortress;
const memo = new Map();
const composeM = (k, s, u) => { const key = k + '|' + s + '|' + u; if (!memo.has(key)) memo.set(key, compose(k, s, u)); return memo.get(key); };
/* a lit state with Graf Zeppelin next to the sky fortress (so the objective is in reach), no formations, hull whole */
const atSky = (seed, diff = 'veteran') => { const s = lit(newFortress(seed, diff)), w = worldOf(seed); s.pos = neighbours(w, skyfortOf(w))[0].id; s.formations = []; return s; };

test('win: skyfortOf is the stronghold with the greatest y in the north band (ties: lowest id number), the same at every difficulty, deterministic', () => {
  for (let seed = 1; seed <= 150; seed++) {
    const w = worldOf(seed * 7919), id = skyfortOf(w), l = locationOf(w, id), strong = w.locations.filter(x => x.kind === 'stronghold');
    assert.equal(l.kind, 'stronghold'); assert.equal(l.band, BANDS - 1, 'seed ' + seed + ': the north band');
    for (const o of strong) assert.ok(o.y < l.y || (o.y === l.y && +o.id.slice(1) > +l.id.slice(1)) || o.id === id, 'seed ' + seed + ': ' + o.id + ' is further north than ' + id);
    assert.equal(skyfortOf(worldOf(seed * 7919)), id);
    for (const d of DIFFS) assert.equal(skyfortOf(worldOf(newFortress(seed * 7919, d).seed)), id);
  }
});

test('win: before its place is explored there is no skyfort situation and picture().skyfort is null; once explored the objective comes first and reach follows reachOf', () => {
  let hidden = 0, shown = 0;
  for (let seed = 1; seed <= 80; seed++) {
    const s = newFortress(seed * 101, 'veteran'), w = worldOf(s.seed), sky = skyfortOf(w);
    assert.ok(!s.explored.includes(sky));
    assert.equal(picture(s).skyfort, null); assert.ok(!situations(s).some(q => q.key === 'skyfort')); hidden++;
    const e = { ...json(s), explored: [...s.explored, sky] }; e.explored.sort((a, b) => +a.slice(1) - +b.slice(1));
    const list = situations(e), q = list[0];
    assert.deepEqual(q, { key: 'skyfort', side: 'objective', purpose: 'attack', target: sky, formation: null, eta: null, reach: distance(w, e.pos, sky) <= reachOf(e) });
    assert.equal(list.filter(x => x.key === 'skyfort').length, 1); assert.equal(picture(e).skyfort, sky);
    const r = { ...json(e), upgrades: { ...e.upgrades, radar: 1 } }; assert.equal(situations(r)[0].reach, distance(w, r.pos, sky) <= reachOf(r)); shown++;
    const near = atSky(seed * 101); assert.equal(situations(near)[0].reach, true); assert.equal(situations(near)[0].key, 'skyfort');
  }
  assert.ok(hidden === 80 && shown === 80);
});

test('win: brief(skyfort) in reach is an attack with the sky fortress as its boss, no smaller sub-seed giving it, no fits; out of reach it throws; 95 % of 60 seeds', () => {
  let boss = 0, far = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const s = atSky(seed * 613), b = brief(s, 'skyfort', composeM);
    assert.equal(b.purpose, 'attack'); assert.deepEqual(b.fits, []); assert.equal(b.formation, null); assert.equal(b.key, 'skyfort'); assert.equal(b.target, skyfortOf(worldOf(s.seed)));
    assert.deepEqual(b, brief(json(s), 'skyfort', composeM));
    if (b.boss === 'skyfort') { boss++; assert.equal(composeM(b.kit, b.seed, b.sub).bossVar.kind, 'skyfort');
      for (let k = 0; k < b.sub; k++) { const C = composeM(b.kit, b.seed, k); assert.ok(!(C.bossVar && C.bossVar.kind === 'skyfort'), 'seed ' + seed + ': sub ' + k + ' already gives it'); } }
    else { assert.equal(b.boss, null); assert.equal(b.sub, 0); }
    assert.deepEqual(launch(s, b).active, b);
    const w = worldOf(s.seed), farPos = w.locations.find(l => distance(w, l.id, b.target) > reachOf(s)); /* (the far place must be explored and the objective known: lit) */
    if (farPos) { const f = { ...json(s), pos: farPos.id }; assert.equal(situations(f)[0].reach, false); assert.throws(() => brief(f, 'skyfort', composeM), /out of reach/); far++; }
  }
  assert.ok(boss / 60 >= 0.95, 'boss is the sky fortress in ' + boss + ' of 60'); assert.ok(far >= 50, 'out-of-reach cases ' + far);
  for (const s of [newFortress(5, 'rookie')]) assert.throws(() => brief(s, 'skyfort', composeM), /no situation/);
  assert.equal(brief(newFortress(5, 'rookie'), 'patrol', composeM).boss, null);
  for (const q of reachable(lit(newFortress(9, 'ace')))) if (q.key !== 'skyfort') assert.equal(brief(lit(newFortress(9, 'ace')), q.key, composeM).boss, null);
});

test('win: a cleared attack ends the run as won and the world stops; a withdrawn or lost one does not', () => {
  for (let seed = 1; seed <= 30; seed++) for (const d of DIFFS) {
    const s = atSky(seed * 29, d); s.orbs = 5; const b = brief(s, 'skyfort', composeM), l = launch(s, b);
    const won = applyOutcome(l, b.id, { result: 'cleared', score: 9, frames: 9 }).state;
    assert.equal(won.over, 'won'); assert.equal(won.step, s.step); assert.equal(won.active, null); assert.ok(won.hull > 0);
    assert.equal(won.log.filter(e => e.what === 'won').length, 1);
    const e = won.log.find(x => x.what === 'won'); assert.equal(e.at, b.target); assert.equal(e.by, b.id);
    assert.deepEqual(advance(won), won); assert.deepEqual(validate(won), won);
    assert.throws(() => hold(won)); assert.throws(() => launch(won, b)); assert.throws(() => buy(won, 'guns')); assert.throws(() => repair({ ...won, hull: 3 }));
    assert.throws(() => move(won, s.explored.find(id => id !== won.pos)));
    for (const result of ['withdrawn', 'lost']) {
      const o = applyOutcome(launch(s, b), b.id, { result, score: 1, frames: 1 }).state;
      assert.notEqual(o.over, 'won'); assert.ok(!o.log.some(x => x.what === 'won')); assert.equal(o.step, s.step + 1, result);
      if (result === 'lost') assert.equal(o.orbs, s.orbs - Math.min(Fortress.pressure(s).replace, s.orbs));
    }
  }
});

test('win: stakes of an attack is { objective: true }; its challenge counts the sky fortress as the force and names it when force is the largest part; mode difficulty changes nothing', () => {
  const nothing = { encPlan: [], segs: [], len: 40, bossVar: null };
  let real = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const s = atSky(seed * 37), b = brief(s, 'skyfort', composeM);
    assert.deepEqual(stakes(s, b), { objective: true });
    const c = Fortress.challenge(s, b, composeM(b.kit, b.seed, b.sub), FACTS);
    assert.equal(c.parts.force, CHALLENGE.force * SKYFORT_STRENGTH);
    const top = Object.keys(c.parts).filter(k => k !== 'support').reduce((a, k) => c.parts[k] > c.parts[a] ? k : a, 'encounters');
    assert.equal(c.main.part, top); if (top === 'force') { assert.equal(c.main.kind, 'skyfort'); assert.equal(c.main.strength, SKYFORT_STRENGTH); real++; }
    for (const d of DIFFS) assert.deepEqual(Fortress.challenge({ ...json(s), diff: d }, b, composeM(b.kit, b.seed, b.sub), FACTS), c);
    const n = Fortress.challenge(s, b, nothing, FACTS), nTop = Object.keys(n.parts).filter(k => k !== 'support').reduce((a, k) => n.parts[k] > n.parts[a] ? k : a, 'encounters'); /* (with no encounters the force or, since milestone 10, a hard climate leads) */
    assert.equal(n.main.part, nTop); assert.ok(nTop === 'force' || nTop === 'climate'); if (nTop === 'force') assert.deepEqual(n.main, { part: 'force', kind: 'skyfort', strength: SKYFORT_STRENGTH }); assert.equal(n.parts.force, CHALLENGE.force * SKYFORT_STRENGTH);
    for (const d of DIFFS) assert.deepEqual(Fortress.challenge({ ...json(s), diff: d }, b, nothing, FACTS), n);
  }
  if (process.argv.includes('--verbose')) console.log('win: real sky-fortress sorties with force as the main threat:', real, 'of 20');
});

test('win: validate accepts over won with hull above 0, refuses it with hull 0 and refuses unknown over values', () => {
  const s = newFortress(8, 'ace');
  assert.deepEqual(validate({ ...json(s), over: 'won' }), { ...json(s), over: 'won' });
  assert.equal(validate({ ...json(s), over: 'won', hull: 0 }), null);
  assert.equal(validate({ ...json(s), over: 'sunk', hull: 0 }) && validate({ ...json(s), over: 'sunk', hull: 0 }).over, 'sunk');
  for (const over of ['lost', 'win', '', 1, true, 'WON']) assert.equal(validate({ ...json(s), over }), null, String(over));
  assert.equal(validate({ ...json(s), over: null, hull: 0 }), null);
});

test('win: a purposeful fixed policy wins some runs at every difficulty; wins fall and losses rise from Rookie to Veteran to Ace', () => {
  const won = {}, sunk = {}, steps = 40, N = 120;
  for (const d of DIFFS) { won[d] = 0; sunk[d] = 0;
    for (let seed = 1; seed <= N; seed++) { let s = newFortress(seed * 104729 + 11, d);
      for (let i = 0; i < steps && !s.over; i++) {
        if (s.hull <= 6 && s.orbs >= Fortress.REPAIR_COST) s = repair(s);
        for (const id of ['guns', 'radar', 'engines', 'hangar']) { const up = nextUpgrade(s, id); if (up && s.orbs >= up.cost + 2) s = buy(s, id); }
        const open = reachable(s), w = worldOf(s.seed), sky = skyfortOf(w);
        let q = open.find(q => q.key === 'skyfort') || open.find(q => q.side === 'threat');
        if (!q && picture(s).skyfort) { const here = distance(w, s.pos, sky), best = moves(s).filter(m => distance(w, m.id, sky) < here).sort((a, b) => distance(w, a.id, sky) - distance(w, b.id, sky) || a.steps - b.steps)[0];
          if (best) { s = move(s, best.id); continue; } }
        q = q || open.find(q => q.formation) || open[0];
        const b = brief(s, q.key, composeM), r = Fortress.hash(s.seed, s.step * 31 + 7);
        s = applyOutcome(launch(s, b), b.id, { result: r < 0.7 ? 'cleared' : r < 0.85 ? 'withdrawn' : 'lost', score: 10, frames: 20 }).state; }
      if (s.over === 'won') won[d]++; else if (s.over === 'sunk') sunk[d]++; } }
  if (process.argv.includes('--verbose')) console.log('win: of ' + N + ' runs (rookie, veteran, ace): won', won.rookie, won.veteran, won.ace, '· sunk', sunk.rookie, sunk.veteran, sunk.ace);
  for (const d of DIFFS) assert.ok(won[d] > 0, d + ' wins none: ' + JSON.stringify(won));
  assert.ok(won.rookie >= won.veteran && won.veteran >= won.ace, 'wins ' + JSON.stringify(won));
  assert.ok(sunk.rookie <= sunk.veteran && sunk.veteran <= sunk.ace, 'losses ' + JSON.stringify(sunk));
});

test('challenge: the climate part is the measured hits per minute of the brief\'s climate (milestone 10); the city, the hardest measured, weighs most', () => {
  const s = lit(newFortress(1357, 'veteran')), nothing = { encPlan: [], segs: [], len: 40, bossVar: null };
  for (const q of Fortress.situations(s).filter(q => q.reach)) { const b = brief(s, q.key, composeM), c = Fortress.challenge(s, b, nothing, FACTS);
    assert.equal(c.parts.climate, CHALLENGE.climate * Fortress.CLIMATE_HITS[b.kit]); }
  for (const k of Fortress.PATROL_KITS) assert.ok(Fortress.CLIMATE_HITS[k] > 0, k);
  for (const k of Fortress.PATROL_KITS) if (k !== 'city') assert.ok(Fortress.CLIMATE_HITS.city > Fortress.CLIMATE_HITS[k], k);
});

/* ---- threatsDue: the visible clock ---- */
/* a lit state whose formations are replaced by hand: [id, kind, at, strength] */
const withForms = (s, list) => { const t = lit(s); t.formations = list.map(([id, kind, at, strength]) => ({ id, kind, at, to: t.pos, path: [at], strength })); return t; };
const placesBy = (s) => { const w = worldOf(s.seed); return w.locations.map(l => l.id).filter(id => id !== s.pos).sort((a, b) => distance(w, a, s.pos) - distance(w, b, s.pos) || (a < b ? -1 : 1)); };
const refThreats = s => { const w = worldOf(s.seed);
  return s.formations.filter(f => f.kind === 'assault').map(f => ({ id: f.id, at: f.at, eta: distance(w, f.at, s.pos), strength: f.strength, damage: Math.min(s.hull, Math.max(0, f.strength - (GUNS + s.upgrades.guns))) }))
    .sort((a, b) => a.eta - b.eta || (a.id < b.id ? -1 : 1)); };
test('threatsDue: an ended run has no threats', () => {
  const places = placesBy(world());
  for (const over of ['sunk', 'won']) { const s = withForms(world(), [['A1', 'assault', places[0], 5]]); s.over = over; assert.deepEqual(Fortress.threatsDue(s), []); }
});
test('threatsDue: a fresh lit state lists exactly its identified assaults, as computed independently', () => {
  for (const seed of [1, 77, 12345]) { const s = lit(newFortress(seed, 'veteran')), got = Fortress.threatsDue(s);
    assert.deepEqual(got, refThreats(s)); assert.deepEqual(got.map(t => t.id), s.formations.filter(f => f.kind === 'assault').map(f => f.id).sort((a, b) => refThreats(s).findIndex(t => t.id === a) - refThreats(s).findIndex(t => t.id === b))); }
});
test('threatsDue: convoys are not threats', () => {
  const p = placesBy(world()), s = withForms(world(), [['C1', 'convoy', p[0], 4], ['C2', 'convoy', p[1], 9]]);
  assert.deepEqual(Fortress.threatsDue(s), []);
  const t = withForms(world(), [['C1', 'convoy', p[0], 4], ['A1', 'assault', p[1], 3]]);
  assert.deepEqual(Fortress.threatsDue(t).map(x => x.id), ['A1']);
});
test('threatsDue: unidentified assaults (contact or unknown) are left out', () => {
  const s0 = world(), w = worldOf(s0.seed), all = w.locations.map(l => l.id), vis = id => distance(w, id, s0.pos) <= Fortress.SIGHT_STEPS * 0 + 1;
  const near = all.find(id => id !== s0.pos && vis(id)), contact = all.find(id => distance(w, id, s0.pos) === 2), far = all.find(id => distance(w, id, s0.pos) > 2);
  assert.ok(near && contact && far, 'the test map has places at each range');
  const s = json(s0); s.formations = [['Aa', near], ['Ab', contact], ['Ac', far]].map(([id, at]) => ({ id, kind: 'assault', at, to: s.pos, path: [at], strength: 4 }));
  assert.equal(Fortress.threatsDue(s).length, 1); assert.equal(Fortress.threatsDue(s)[0].id, 'Aa');
  s.sight = { [far]: 1e9 }; assert.deepEqual(Fortress.threatsDue(s).map(t => t.id).sort(), ['Aa', 'Ac']);
});
test('threatsDue: each entry has id, at, eta, strength, damage and nothing else', () => {
  const p = placesBy(world()), s = withForms(world(), [['A1', 'assault', p[2], 3]]), [t] = Fortress.threatsDue(s);
  assert.deepEqual(Object.keys(t).sort(), ['at', 'damage', 'eta', 'id', 'strength']);
  assert.deepEqual(t, { id: 'A1', at: p[2], eta: distance(worldOf(s.seed), p[2], s.pos), strength: 3, damage: 2 });
  assert.ok(t.eta >= 1);
});
test('threatsDue: eta is the distance to Graf Zeppelin where it lies now', () => {
  const s0 = world(), w = worldOf(s0.seed), p = placesBy(s0);
  const s = withForms(s0, p.slice(0, 6).map((at, i) => ['A' + i, 'assault', at, 3]));
  for (const t of Fortress.threatsDue(s)) assert.equal(t.eta, distance(w, t.at, s.pos));
  const moved = { ...s, pos: p[3] }; /* (Graf Zeppelin elsewhere: the clock follows it) */
  for (const t of Fortress.threatsDue(moved)) assert.equal(t.eta, distance(w, t.at, p[3]));
  assert.deepEqual(Fortress.threatsDue(moved), refThreats(moved));
});
test('threatsDue: sorted by eta, then id', () => {
  const s0 = world(), p = placesBy(s0), w = worldOf(s0.seed);
  const s = withForms(s0, [['Z', 'assault', p[p.length - 1], 3], ['B', 'assault', p[0], 3], ['A', 'assault', p[0], 3], ['M', 'assault', p[Math.floor(p.length / 2)], 3]]);
  const got = Fortress.threatsDue(s);
  assert.equal(got.length, 4);
  for (let i = 1; i < got.length; i++) assert.ok(got[i - 1].eta < got[i].eta || (got[i - 1].eta === got[i].eta && got[i - 1].id < got[i].id), 'order at ' + i);
  assert.deepEqual(got.slice(0, 2).map(t => t.id), ['A', 'B']);
  assert.equal(got[3].eta, distance(w, p[p.length - 1], s.pos));
  const rev = withForms(s0, [...s.formations].reverse().map(f => [f.id, f.kind, f.at, f.strength])); /* (input order does not matter) */
  assert.deepEqual(Fortress.threatsDue(rev), got);
});
test('threatsDue: damage is the strength less the guns, never below 0', () => {
  const p = placesBy(world()), s = withForms(world(), [['A1', 'assault', p[0], 1], ['A2', 'assault', p[1], 2], ['A3', 'assault', p[2], 6]]);
  const by = Object.fromEntries(Fortress.threatsDue(s).map(t => [t.id, t.damage]));
  assert.deepEqual(by, { A1: 0, A2: 1, A3: 5 }); /* (GUNS is 1) */
  assert.equal(GUNS, 1);
});
test('threatsDue: damage is capped by the hull', () => {
  const p = placesBy(world()), s = withForms(world(), [['A1', 'assault', p[0], 9], ['A2', 'assault', p[1], 1]]);
  s.hull = 1;
  const by = Object.fromEntries(Fortress.threatsDue(s).map(t => [t.id, t])); assert.equal(by.A1.damage, 1); assert.equal(by.A1.strength, 9); assert.equal(by.A2.damage, 0);
  s.hull = 4; assert.equal(Fortress.threatsDue(s).find(t => t.id === 'A1').damage, 4);
});
test('threatsDue: a guns upgrade lowers the damage', () => {
  const p = placesBy(world()), s = withForms(world(), [['A1', 'assault', p[0], 5]]);
  const before = Fortress.threatsDue(s)[0].damage; s.upgrades.guns = 2;
  const after = Fortress.threatsDue(s)[0].damage;
  assert.equal(before, 4); assert.equal(after, 2); assert.equal(after, Math.max(0, 5 - Fortress.gunsOf(s)));
  s.upgrades.guns = 9; assert.equal(Fortress.threatsDue(s)[0].damage, 0);
});
test('threatsDue: pure (the input is not mutated) and repeatable', () => {
  const p = placesBy(world()), s = withForms(world(), [['A2', 'assault', p[1], 4], ['A1', 'assault', p[0], 4], ['C1', 'convoy', p[2], 2]]);
  const before = json(s), a = Fortress.threatsDue(s), b = Fortress.threatsDue(s);
  assert.deepEqual(json(s), before); assert.deepEqual(a, b); assert.notEqual(a, b);
  a[0].damage = 99; a.pop(); assert.deepEqual(json(s), before); assert.deepEqual(Fortress.threatsDue(s), b);
  const o = { ...s, over: 'sunk' }; Fortress.threatsDue(o); assert.equal(o.over, 'sunk');
});
test('threatsDue: follows the real war (a lit run stepped on stays consistent with the reference)', () => {
  let s = lit(newFortress(2024, 'veteran'));
  for (let i = 0; i < 12 && !s.over; i++) { s = lit(advance(alive(s))); assert.deepEqual(Fortress.threatsDue(s), refThreats(s)); }
});
