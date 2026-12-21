// Unit tests for the leaderboard Worker's rules (worker.js). No browser or network needed.
// Run:  node --test tests/
// The database is a small fake that records what the Worker would write.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker.js';

const ORIGIN = 'https://mandelforce.github.io';
const PLAYER = 'p-0123456789abcdef0123';

// A run that passes every check; each test changes one field.
const goodRun = () => ({ player: PLAYER, name: 'ACE', mode: 'camp', plat: 'pc', diff: 1, score: 50000, stage: 3, conts: 0, dur: 600, version: '1.2.0' });

function fakeDb({ recent = 0, today = 0, noTwistCols = false, noGroundCols = false } = {}) {
  const inserts = [];
  const prep = sql => ({
    bind: (...args) => ({
      first: async () => {
        if (/COUNT/.test(sql) && args.length === 2 && /created > \?2/.test(sql)) return { n: args[1] > Date.now() - 60000 ? recent : today };
        return null;
      },
      all: async () => ({ results: [] }),
      run: async () => { if (noTwistCols && /twist/.test(sql)) throw new Error('D1_ERROR: table daily_ratings has no column named twist'); if (noGroundCols && /\btod\b/.test(sql)) throw new Error('D1_ERROR: table daily_ratings has no column named tod'); inserts.push(args); },
    }),
  });
  return { db: { prepare: prep }, inserts };
}

async function submit(body, { origin = ORIGIN, ...dbOpts } = {}) {
  const { db, inserts } = fakeDb(dbOpts);
  const req = new Request('https://worker.test/submit', { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const res = await worker.fetch(req, { DB: db });
  return { status: res.status, body: await res.json(), inserts };
}

test('a valid run is stored', async () => {
  const r = await submit(goodRun());
  assert.equal(r.status, 200);
  assert.equal(r.inserts.length, 1);
  const [player, name, mode, plat, diff, score, stage] = r.inserts[0];
  assert.deepEqual([player, name, mode, plat, diff, score, stage], [PLAYER, 'ACE', 'camp', 'pc', 1, 50000, 3]);
});

test('names: 12 characters max, limited character set, no bad words', async () => {
  assert.equal((await submit({ ...goodRun(), name: 'ABCDEFGHIJKL' })).status, 200);
  assert.equal((await submit({ ...goodRun(), name: 'ABCDEFGHIJKLM' })).status, 400);
  assert.equal((await submit({ ...goodRun(), name: '' })).status, 400);
  assert.equal((await submit({ ...goodRun(), name: 'a<b>' })).status, 400);
  assert.equal((await submit({ ...goodRun(), name: 'x-NaZi-x' })).status, 400);
  assert.equal((await submit({ ...goodRun(), name: '  ACE   ONE ' })).inserts[0][1], 'ACE ONE'); // trimmed, spaces collapsed
});

test('fairness: only Campaign runs from Stage 1 are ranked', async () => {
  assert.equal((await submit({ ...goodRun(), start: 3 })).status, 400);
  assert.equal((await submit({ ...goodRun(), start: 1 })).status, 200);
  assert.equal((await submit({ ...goodRun() })).status, 200); // start missing counts as Stage 1
  assert.equal((await submit({ ...goodRun(), mode: 'endless', start: 3 })).status, 200); // Endless has no such rule
});

test('fairness: at most 2 continues', async () => {
  assert.equal((await submit({ ...goodRun(), conts: 2 })).status, 200);
  assert.equal((await submit({ ...goodRun(), conts: 3 })).status, 400);
  assert.equal((await submit({ ...goodRun(), conts: -1 })).status, 400);
});

test('only known modes, platforms and difficulties', async () => {
  assert.equal((await submit({ ...goodRun(), mode: 'generative' })).status, 400);
  assert.equal((await submit({ ...goodRun(), plat: 'console' })).status, 400);
  assert.equal((await submit({ ...goodRun(), diff: 3 })).status, 400);
  assert.equal((await submit({ ...goodRun(), diff: 0 })).status, 200);
  assert.equal((await submit({ ...goodRun(), diff: 2 })).status, 200);
});

test('score plausibility', async () => {
  assert.equal((await submit({ ...goodRun(), score: 3 * 3000000 })).status, 200);
  assert.equal((await submit({ ...goodRun(), score: 3 * 3000000 + 1 })).status, 400);
  assert.equal((await submit({ ...goodRun(), score: -5 })).status, 400);
  assert.equal((await submit({ ...goodRun(), score: 'lots' })).status, 400);
  assert.equal((await submit({ ...goodRun(), stage: 0 })).status, 400);
  assert.equal((await submit({ ...goodRun(), dur: 3 * 45 - 1 })).status, 400); // too fast for 3 stages
  assert.equal((await submit({ ...goodRun(), dur: 3 * 45 })).status, 200);
});

test('player ids must look like the ones the game makes', async () => {
  assert.equal((await submit({ ...goodRun(), player: 'short' })).status, 400);
  assert.equal((await submit({ ...goodRun(), player: 'x'.repeat(41) })).status, 400);
});

test('rate limits', async () => {
  assert.equal((await submit(goodRun(), { recent: 1 })).status, 429);
  assert.equal((await submit(goodRun(), { today: 40 })).status, 429);
  assert.equal((await submit(goodRun(), { today: 39 })).status, 200);
});

test('submissions from other sites are refused; the board can still be read', async () => {
  assert.equal((await submit(goodRun(), { origin: 'https://evil.example' })).status, 403);
  const { db } = fakeDb();
  const res = await worker.fetch(new Request('https://worker.test/top?mode=camp&plat=pc&diff=1', { headers: { Origin: 'https://evil.example' } }), { DB: db });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), ORIGIN); // never echoes a foreign origin
});

test('/top rejects bad parameters', async () => {
  const { db } = fakeDb();
  for (const q of ['mode=x&diff=1', 'mode=camp&diff=7', 'mode=camp&diff=1&plat=toaster']) {
    const res = await worker.fetch(new Request('https://worker.test/top?' + q), { DB: db });
    assert.equal(res.status, 400, q);
  }
  assert.equal((await worker.fetch(new Request('https://worker.test/nope'), { DB: db })).status, 404);
});

// The week label decides which weekly board a score lands on. Checked at the ISO year boundaries.
test('weekly boards use ISO weeks', async () => {
  const realNow = Date.now;
  try {
    for (const [iso, week] of [['2026-01-01T12:00:00Z', '2026-W01'], ['2024-12-30T12:00:00Z', '2025-W01'], ['2021-01-03T12:00:00Z', '2020-W53'], ['2026-10-07T12:00:00Z', '2026-W41']]) {
      Date.now = () => Date.parse(iso);
      const r = await submit(goodRun());
      assert.equal(r.inserts[0][9], week, iso);
    }
  } finally { Date.now = realNow; }
});

// ---- /status: the red dot on the SCORES button (rank like /top) ----
// A tiny in-memory stand-in for the two queries /status makes.
function memoryDb(rows) {
  const run = (sql, args) => {
    if (/GROUP BY mode, plat, diff/.test(sql)) { // the player's best score on each board
      const best = new Map();
      for (const r of rows) if (r.player === args[0]) { const k = `${r.mode}|${r.plat}|${r.diff}`; best.set(k, Math.max(best.get(k) ?? -1, r.score)); }
      return [...best].map(([k, score]) => { const [mode, plat, diff] = k.split('|'); return { mode, plat, diff: +diff, score }; });
    }
    if (/FROM \(SELECT player, MAX\(score\)/.test(sql)) { // how many players have a better best score
      const [mode, diff, plat, mine] = args, per = new Map();
      for (const r of rows) if (r.mode === mode && r.diff === diff && r.plat === plat) per.set(r.player, Math.max(per.get(r.player) ?? -1, r.score));
      return [{ n: [...per.values()].filter(s => s > mine).length }];
    }
    throw new Error('unexpected query: ' + sql);
  };
  const prepare = sql => ({ bind: (...args) => ({ sql, args, all: async () => ({ results: run(sql, args) }), first: async () => run(sql, args)[0] ?? null }) });
  return { prepare, batch: async list => list.map(s => ({ results: run(s.sql, s.args) })) };
}
const pid = name => 'p-' + name.padEnd(18, '0');
const ME = pid('me'), A = pid('a'), B = pid('b'), C = pid('c');
const row = (player, score, o = {}) => ({ player, score, mode: 'camp', plat: 'pc', diff: 1, ...o });
async function status(rows, query, origin = ORIGIN) {
  const res = await worker.fetch(new Request('https://worker.test/status?' + query, { headers: { Origin: origin } }), { DB: memoryDb(rows) });
  return { status: res.status, body: await res.json(), allow: res.headers.get('Access-Control-Allow-Origin') };
}

test('/status: rank counts players with a better best score, like /top', async () => {
  const rows = [row(ME, 500), row(A, 900), row(A, 100), row(B, 700), row(C, 500)]; // A's lower second score must not count twice; a tie does not outrank
  const r = await status(rows, `player=${ME}`);
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.boards, [{ mode: 'camp', plat: 'pc', diff: 1, rank: 3 }]);
});

test('/status: one entry per board the player has a score on, others are ignored', async () => {
  const rows = [row(ME, 500), row(ME, 40, { mode: 'endless', plat: 'mobile', diff: 0 }), row(A, 900, { diff: 2 })];
  const r = await status(rows, `player=${ME}`);
  const keys = r.body.boards.map(b => `${b.mode}|${b.plat}|${b.diff}|${b.rank}`).sort();
  assert.deepEqual(keys, ['camp|pc|1|1', 'endless|mobile|0|1']);
});

test('/status: the best score leads, whoever else played', async () => {
  const r = await status([row(ME, 900), row(A, 500), row(B, 100)], `player=${ME}`);
  assert.equal(r.body.boards[0].rank, 1);
});

test('/status: unknown or invalid players get an empty list, not an error', async () => {
  assert.deepEqual((await status([row(ME, 500)], `player=${pid('nobody')}`)).body, { boards: [] });
  assert.deepEqual((await status([row(ME, 500)], 'player=short')).body, { boards: [] });
  assert.deepEqual((await status([row(ME, 500)], '')).body, { boards: [] });
});

test('/status: answers the game page, never echoes a foreign origin, reads only', async () => {
  assert.equal((await status([row(ME, 500)], `player=${ME}`)).allow, ORIGIN);
  assert.equal((await status([row(ME, 500)], `player=${ME}`, 'https://evil.example')).allow, ORIGIN);
  const res = await worker.fetch(new Request('https://worker.test/status?player=' + ME, { method: 'POST', headers: { Origin: ORIGIN } }), { DB: memoryDb([]) });
  assert.equal(res.status, 404);
});

// ---- Daily Sortie ratings (/rate) ----
async function rate(body, { origin = ORIGIN, ...dbOpts } = {}) {
  const { db, inserts } = fakeDb(dbOpts);
  const res = await worker.fetch(new Request('https://w.test/rate', { method: 'POST', headers: { Origin: origin }, body: JSON.stringify(body) }), { DB: db });
  return { status: res.status, inserts };
}
const today = () => new Date().toISOString().slice(0, 10);
const goodRating = () => ({ player: PLAYER, v: '1.2.6.43', plat: 'mobile', date: today(), kit: 'desert', sub: 0, cv: 1, diff: 1, score: 400000, dur: 300, stars: 4 });

test('rating: a good rating is stored once per player, date and version', async () => {
  const r = await rate(goodRating());
  assert.equal(r.status, 200); assert.equal(r.inserts.length, 1);
  const [player, date, cv, kit, sub, diff, plat, stars] = r.inserts[0];
  assert.deepEqual([player, date, cv, kit, sub, diff, plat, stars], [PLAYER, today(), 1, 'desert', 0, 1, 'mobile', 4]);
});

test('rating: the twist and the flavour of the day are stored with it, and only as words', async () => {
  const r = await rate({ ...goodRating(), twist: 'night', flavour: 'loop' });
  assert.equal(r.inserts.length, 1); assert.equal(r.inserts[0].length, 16); assert.deepEqual(r.inserts[0].slice(12, 14), ['night', 'loop']);
  const old = await rate(goodRating()); assert.deepEqual(old.inserts[0].slice(12), [null, null, null, null]);
  const bad = await rate({ ...goodRating(), twist: "x'; DROP", flavour: 'A'.repeat(40) }); assert.equal(bad.status, 200); assert.deepEqual(bad.inserts[0].slice(12), [null, null, null, null]);
});

test('rating: the light of the day and the ground dials are stored with it, only in their own shapes', async () => {
  const r = await rate({ ...goodRating(), twist: 'fog', flavour: 'rank', tod: 'sunset', dials: 'clearings+lakes+treeK' });
  assert.equal(r.status, 200); assert.equal(r.inserts[0].length, 16); assert.deepEqual(r.inserts[0].slice(12), ['fog', 'rank', 'sunset', 'clearings+lakes+treeK']);
  const none = await rate({ ...goodRating(), tod: 'day', dials: '' }); assert.deepEqual(none.inserts[0].slice(14), ['day', null]); /* a day with no dials sends nothing for them */
  for (const dials of ["a'; DROP TABLE x", 'one+two+three+four+five', 'x'.repeat(60), 'a+', '+a', 'ab cd', 'ab,cd', 123]) { const b = await rate({ ...goodRating(), tod: 'day', dials }); assert.equal(b.status, 200); assert.equal(b.inserts[0][15], null, 'dials ' + JSON.stringify(dials)); }
  const t = await rate({ ...goodRating(), tod: "x'; DROP", dials: 'ab+cd' }); assert.deepEqual(t.inserts[0].slice(14), [null, 'ab+cd']);
});

test('rating: before schema.sql is applied the rating is kept with the columns the table has', async () => {
  const a = await rate({ ...goodRating(), twist: 'fog', flavour: 'rank', tod: 'morning', dials: 'guns+cuts' }, { noGroundCols: true });
  assert.equal(a.status, 200); assert.equal(a.inserts.length, 1); assert.equal(a.inserts[0].length, 14); assert.deepEqual(a.inserts[0].slice(12), ['fog', 'rank']); /* the twist and flavour columns exist, the light and dials do not */
  const r = await rate({ ...goodRating(), twist: 'fog', flavour: 'rank', tod: 'morning', dials: 'guns+cuts' }, { noTwistCols: true });
  assert.equal(r.status, 200); assert.equal(r.inserts.length, 1); assert.equal(r.inserts[0].length, 12); assert.equal(r.inserts[0][7], 4);
});

test('rating: stars 1 to 5 only', async () => {
  for (const stars of [1, 5]) assert.equal((await rate({ ...goodRating(), stars })).status, 200);
  for (const stars of [0, 6, -1, 'many', null]) assert.equal((await rate({ ...goodRating(), stars })).status, 400);
});

test('rating: a real recent date, a plain kit name, a known platform', async () => {
  assert.equal((await rate({ ...goodRating(), date: '2001-01-01' })).status, 400);
  assert.equal((await rate({ ...goodRating(), date: 'tomorrow' })).status, 400);
  assert.equal((await rate({ ...goodRating(), kit: 'Desert; DROP' })).status, 400);
  assert.equal((await rate({ ...goodRating(), plat: 'console' })).status, 400);
  assert.equal((await rate({ ...goodRating(), player: 'x' })).status, 400);
});

test('rating: allowed origins and a daily limit', async () => {
  assert.equal((await rate(goodRating(), { origin: 'https://evil.example' })).status, 403);
  assert.equal((await rate(goodRating(), { today: 40 })).status, 429);
  assert.equal((await rate(goodRating(), { today: 39 })).status, 200);
});

/* ---------- /feedback: the owner's in-game reports become GitHub issues (a fake GitHub API records the calls) ---------- */
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const goodFb = () => ({ key: 'owner-key-123456', id: 'fb-0123456789ab', at: Date.UTC(2026, 11, 21, 10), text: 'The flak sits on the tracks\nsecond line', tag: 'looks', shot: PNG,
  ctx: { build: '1.2.6.113', mode: 'daily', where: 'night · city_small', 'odd|key': 'a|b', nested: { x: 1 } }, rec: { v: '1.2.6.113', stage: 1, snap: '{}' } });
function fakeGitHub({ branch = true, seen = false, moved = 0 } = {}) {
  const calls = [];
  const fetchFn = async (url, init) => {
    const path = url.replace('https://api.github.com/repos/mandelforce/feuervogel', ''), m = init.method, body = init.body ? JSON.parse(init.body) : null;
    calls.push({ m, path, body, auth: init.headers.Authorization });
    const res = (status, data) => new Response(data === undefined ? null : JSON.stringify(data), { status });
    if (m === 'GET' && path.startsWith('/contents/')) return seen ? res(200, { sha: 'x' }) : res(404, { message: 'Not Found' });
    if (m === 'GET' && path === '/git/ref/heads/feedback') return branch ? res(200, { object: { sha: 'head1' } }) : res(404, { message: 'Not Found' });
    if (m === 'GET' && path.startsWith('/git/commits/')) return res(200, { tree: { sha: 'tree0' } });
    if (m === 'POST' && path === '/git/blobs') return res(201, { sha: 'blob' + calls.length });
    if (m === 'POST' && path === '/git/trees') return res(201, { sha: 'tree' + calls.length });
    if (m === 'POST' && path === '/git/commits') return res(201, { sha: 'commit' + calls.length });
    if (m === 'POST' && path === '/git/refs') return res(201, {});
    if (m === 'PATCH' && path === '/git/refs/heads/feedback') return moved-- > 0 ? res(422, { message: 'not a fast forward' }) : res(200, {});
    if (m === 'POST' && path === '/issues') return res(201, { number: 77, html_url: 'https://github.com/mandelforce/feuervogel/issues/77' });
    return res(500, {});
  };
  return { fetchFn, calls };
}
async function feedback(body, { env = {}, gh = {} } = {}) {
  const G = fakeGitHub(gh);
  const req = new Request('https://worker.test/feedback', { method: 'POST', headers: { Origin: ORIGIN, 'Content-Type': 'text/plain' }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  const res = await worker.fetch(req, { DB: fakeDb().db, FEEDBACK_KEY: 'owner-key-123456', GITHUB_TOKEN: 'ghp-test', FETCH: G.fetchFn, ...env });
  return { status: res.status, body: await res.json(), calls: G.calls };
}

test('feedback is off without both secrets', async () => {
  for (const env of [{ FEEDBACK_KEY: undefined }, { GITHUB_TOKEN: undefined }]) { const r = await feedback(goodFb(), { env }); assert.equal(r.status, 503); assert.equal(r.calls.length, 0); }
});
test('feedback needs the right key, an id and a PNG screenshot', async () => {
  assert.equal((await feedback({ ...goodFb(), key: 'owner-key-12345' })).status, 403);
  assert.equal((await feedback({ ...goodFb(), key: undefined })).status, 403);
  assert.equal((await feedback({ ...goodFb(), id: '../x' })).status, 400);
  assert.equal((await feedback({ ...goodFb(), shot: 'R0lGODlhAQABAAAAACw=' })).status, 400);
  assert.equal((await feedback({ ...goodFb(), shot: 'iVBORw0KGgo<script>' })).status, 400);
  assert.equal((await feedback('not json')).status, 400);
  const r = await feedback({ ...goodFb(), key: 'wrong-key-123456' }); assert.equal(r.calls.length, 0);
});
test('feedback commits the screenshot and the report, then opens an issue', async () => {
  const r = await feedback(goodFb());
  assert.equal(r.status, 200); assert.equal(r.body.issue, 77);
  assert.ok(r.calls.every(c => c.auth === 'Bearer ghp-test'));
  const blobs = r.calls.filter(c => c.path === '/git/blobs');
  assert.deepEqual(blobs.map(c => c.body.encoding), ['base64', 'utf-8']);
  const report = JSON.parse(blobs[1].body.content); assert.equal(report.text, goodFb().text); assert.deepEqual(report.rec, goodFb().rec); assert.equal(report.tag, 'looks');
  const tree = r.calls.find(c => c.path === '/git/trees'); assert.equal(tree.body.base_tree, 'tree0');
  assert.deepEqual(tree.body.tree.map(t => t.path), ['2026-12-21/fb-0123456789ab/shot.png', '2026-12-21/fb-0123456789ab/report.json']);
  const ref = r.calls.find(c => c.m === 'PATCH'); assert.equal(ref.body.force, false);
  const issue = r.calls.find(c => c.path === '/issues');
  assert.equal(issue.body.title, 'Feedback: The flak sits on the tracks'); assert.deepEqual(issue.body.labels, ['feedback', 'looks']);
  assert.match(issue.body.body, /!\[screenshot\]\(https:\/\/github\.com\/mandelforce\/feuervogel\/blob\/feedback\/2026-12-21\/fb-0123456789ab\/shot\.png\?raw=true\)/);
  assert.match(issue.body.body, /\| mode \| daily \|/); assert.match(issue.body.body, /\| odd\\\|key \| a\\\|b \|/); assert.doesNotMatch(issue.body.body, /nested/);
  assert.match(issue.body.body, /exact snapshot/);
});
test('feedback makes the branch on first use, without the game\'s history', async () => {
  const r = await feedback(goodFb(), { gh: { branch: false } });
  assert.equal(r.status, 200);
  const root = r.calls.find(c => c.path === '/git/commits' && c.body.parents.length === 0); assert.ok(root);
  assert.ok(r.calls.some(c => c.path === '/git/refs' && c.body.ref === 'refs/heads/feedback'));
});
test('feedback sent twice opens one issue', async () => {
  const r = await feedback(goodFb(), { gh: { seen: true } });
  assert.equal(r.status, 200); assert.equal(r.body.dup, true); assert.ok(!r.calls.some(c => c.m === 'POST'));
});
test('feedback tries again when the branch moved meanwhile, and reports a GitHub failure', async () => {
  const r = await feedback(goodFb(), { gh: { moved: 1 } });
  assert.equal(r.status, 200); assert.equal(r.calls.filter(c => c.m === 'PATCH').length, 2);
  const bad = await feedback(goodFb(), { gh: { moved: 5 } });
  assert.equal(bad.status, 502); assert.match(bad.body.error, /422/); assert.doesNotMatch(bad.body.error, /ghp/);
});
test('feedback without a tag or comment still has a title', async () => {
  const r = await feedback({ ...goodFb(), text: '', tag: 'nonsense' });
  const issue = r.calls.find(c => c.path === '/issues'); assert.deepEqual(issue.body.labels, ['feedback']); assert.equal(issue.body.title, 'Feedback: daily night · city_small');
});
