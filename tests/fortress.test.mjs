/* Guards the Fortress Run's pure core (tools/fortress.js): the save state's shape and validation, deterministic and
   outcome-independent briefs, purity (no input is mutated), once-only outcomes, its fit with the Daily Sortie's composer,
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
const { DIFFS, ACTION, PATROL_KITS, HISTORY_MAX, VERSION, newFortress, validate, nextBrief, launch, applyOutcome } = Fortress;
const json = x => JSON.parse(JSON.stringify(x));
const world = (seed = 12345, diff = 'veteran') => newFortress(seed, diff);
/* fly one sortie: launch the next brief and apply an outcome */
const fly = (s, result = 'cleared') => { const b = nextBrief(s); return applyOutcome(launch(s, b), b.id, { result, score: 10, frames: 20 }).state; };

test('newFortress: shape for every difficulty', () => {
  for (const d of DIFFS) assert.deepEqual(newFortress(77, d), { v: VERSION, seed: 77, diff: d, orbs: 0, missions: 0, active: null, history: [] });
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
test('nextBrief: kits rotate through PATROL_KITS', () => {
  let s = world();
  for (let i = 0; i < PATROL_KITS.length * 2 + 1; i++) { assert.equal(nextBrief(s).kit, PATROL_KITS[i % PATROL_KITS.length]); s = fly(s); }
});
test('nextBrief: different world seeds give different mission seeds', () => {
  assert.notEqual(nextBrief(world(1)).seed, nextBrief(world(2)).seed);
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
  const bad = [null, undefined, 'x', 5, {}, { ...s, v: VERSION + 1 }, { ...s, diff: 'god' }, { ...s, seed: 1.5 }, { ...s, seed: '1' },
    { ...s, orbs: -1 }, { ...s, missions: -1 }, { ...s, history: {} }, { ...s, history: null },
    { ...s, active: { id: 'M1', n: 1, kit: 'nope', seed: 3 } }, { ...s, active: {} }];
  for (const b of bad) assert.equal(validate(b), null, JSON.stringify(b));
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
test('the first 20 briefs compose, and compose the same twice', () => {
  let s = world(12345);
  for (let i = 0; i < 20; i++) {
    const b = nextBrief(s);
    const a = SortieCompose.composeSortie(b.kit, b.seed, 0, 'plain', 'none', 'off', 'day');
    assert.ok(a && a.segs, 'no segs for ' + b.id);
    const again = SortieCompose.composeSortie(b.kit, b.seed, 0, 'plain', 'none', 'off', 'day');
    assert.equal(JSON.stringify(again), JSON.stringify(a), 'composing ' + b.id + ' twice differs');
    s = fly(s);
  }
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
