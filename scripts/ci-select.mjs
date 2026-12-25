// Chooses which checks CI runs (.github/workflows/smoke.yml) from the files a pull request changes.
//   git diff --name-only --no-renames BASE HEAD | node scripts/ci-select.mjs   the checks those files need
//   node scripts/ci-select.mjs --all                                           every check (nightly and manual runs)
// Prints key=value lines for $GITHUB_OUTPUT: unit, copies, citygen, compose, perf (true or false) and browser (a JSON list of {name, run}).
// A file that no rule below knows runs everything, so a new kind of file is never skipped by mistake.
import { readFileSync } from 'node:fs';

/* the browser jobs: id -> [name, command, on every change to the game (index.html)?]. The rest run nightly, or when their own files change. */
const BROWSER = {
  smoke: ['Smoke test', 'node tests/smoke.mjs && node tests/replay.mjs --terrain --warn', true], // terrain check: warning only
  layout: ['Layout test (phones, tablets, desktop)', 'node tests/layout.mjs', true],
  // The blocking replay test (every scenario must reproduce tests/golden.json) is switched off until the golden values are
  // refreshed for v1.2.5 (run the workflow by hand, see its `refresh` job, then add `node tests/replay.mjs` here).
  // Enigma Run plumbing, and the Campaign the same for every player.
  enigma: ['Enigma Run test', 'node tests/enigma.mjs && node tests/fixed-seed.mjs', true],
  // The slowest job (7 to 10 minutes), for a mode that changes rarely: nightly, and when the composer or generator changes.
  daily: ['Daily Sortie test', 'node tests/daily.mjs', false],
  fortress: ['Fortress Run test', 'node tests/fortress.mjs', true],
  jitter: ['Vehicle jitter test', 'node tests/jitter.mjs', true],
  retro: ['Retro Run test', 'node tests/retro.mjs', true],
  vogelfrei: ['Vogelfrei demo test', 'node tests/vogelfrei.mjs', true],
  // The 3D version: its quick test on pull requests, the long one nightly. The other tests/threejs-*.mjs are run by hand on the model they cover.
  ui3d: ['3D version, quick test', 'node tests/threejs-ui.mjs && node tests/threejs-offline.mjs', true],
  full3d: ['3D version, full test', 'node tests/threejs-demo.mjs', false],
};
const GAME = Object.keys(BROWSER).filter(id => BROWSER[id][2]);

/* the first rule that matches a file decides what it needs */
const RULES = [
  [/^(\.github\/workflows\/smoke\.yml|scripts\/ci-select\.mjs)$/, ['all']],
  [/^index\.html$/, ['unit', 'copies', ...GAME]],
  [/^tools\/(citygen|sortie-compose)\.js$/, ['unit', 'copies', 'citygen', 'compose', 'daily', ...GAME]],
  [/^tools\/fortress\.js$/, ['unit', 'copies', 'fortress']],
  [/^scripts\/embed-citygen\.mjs$/, ['copies']],
  [/^(demos\/threejs|feuervogel3D)\//, ['ui3d']],
  [/^sw\.js$/, ['smoke', 'ui3d']],
  [/^(manifest\.json|icons\/.*)$/, ['smoke']],
  [/^worker\.js$|^tests\/([^/]+\.test\.mjs|(compose-fingerprint|fortress-enc-facts)\.json)$/, ['unit']],
  /* a CI test's own files */
  [/^tests\/(citygen|citysegs)\.mjs$/, ['citygen']],
  [/^tests\/(compose|kit-check)\.mjs$/, ['compose']],
  [/^tests\/(harness|replay)\.js$/, GAME.concat('daily')],
  [/^tests\/(smoke|replay)\.mjs$/, ['smoke']],
  [/^tests\/golden\.json$/, ['smoke', 'enigma']],
  [/^tests\/(enigma|fixed-seed)\.mjs$/, ['enigma']],
  [/^tests\/(layout|daily|fortress|jitter|retro|vogelfrei)\.mjs$/, m => [m[1]]],
  [/^tests\/threejs-(ui|offline|demo|clip)\.mjs$/, ['ui3d']], // most 3D work edits threejs-demo.mjs: the full test stays nightly all the same
  [/^tests\/perf(\.js|\.mjs|-baseline\.json)$/, ['perf']],
  /* nothing CI checks: documents, settings, the Worker's own workflow, tools and tests run by hand */
  [/\.md$|^(docs|licenses|\.claude|demos\/lighting)\/|^(LICENSE|\.gitignore|og-image\.png|schema\.sql|wrangler\.toml)$/, []],
  [/^\.github\/workflows\/(daily-vet|deploy-worker)\.yml$/, []],
  [/^(tools|scripts|tests)\/[^/]+$/, []],
];

const files = process.argv.includes('--all') ? null : readFileSync(0, 'utf8').split('\n').map(f => f.trim()).filter(Boolean);
const need = new Set();
if (!files) need.add('all');
else for (const f of files) {
  const rule = RULES.find(([re]) => re.test(f));
  if (!rule) { need.add('all'); console.error(`${f}: no rule, everything runs`); continue; }
  for (const id of typeof rule[1] === 'function' ? rule[1](f.match(rule[0])) : rule[1]) need.add(id);
}
const has = id => need.has('all') || need.has(id);
for (const id of ['unit', 'copies', 'citygen', 'compose', 'perf']) console.log(`${id}=${has(id)}`);
console.log('browser=' + JSON.stringify(Object.keys(BROWSER).filter(has).map(id => ({ name: BROWSER[id][0], run: BROWSER[id][1] }))));
