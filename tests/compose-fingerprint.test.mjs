// Regression guard for the Daily Sortie composer (tools/sortie-compose.js): what every existing call returns must stay
// byte-identical. It hashes composeDaily for every UTC date from 2026-01-01 to 2027-12-31, and composeSortie(kit, seed, 0)
// for every kit in KIT_ORDER and seeds 1..40, and compares the result with tests/compose-fingerprint.json.
// A call that throws is pinned too: its error message stands in for the hash.
// On a mismatch the failure names the kits and the (first-of-the-month) dates that changed.
// No browser or network needed.
//
// Run:      node --test tests/compose-fingerprint.test.mjs
// Refresh:  UPDATE_FINGERPRINT=1 node --test tests/compose-fingerprint.test.mjs
// Only refresh when a change to what a date gives is intended, and then also raise SortieCompose.VERSION
// (see the note at its definition in tools/sortie-compose.js). Adding optional arguments must NOT need a refresh.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SC = createRequire(import.meta.url)('../tools/sortie-compose.js');
const FIXTURE = fileURLToPath(new URL('./compose-fingerprint.json', import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const digest = fn => { try { return sha(JSON.stringify(fn())); } catch (e) { return 'throws: ' + (e && e.message); } };

function fingerprint() {
  const dates = [];
  for (let t = Date.UTC(2026, 0, 1); t <= Date.UTC(2027, 11, 31); t += 864e5) dates.push(new Date(t).toISOString().slice(0, 10));
  const daily = [], sample = {};
  for (const d of dates) {
    const h = digest(() => SC.composeDaily(d));
    daily.push(h);
    if (d.endsWith('-01')) sample[d] = h;
  }
  const kits = {};
  for (const kit of SC.KIT_ORDER) {
    const hs = [];
    for (let seed = 1; seed <= 40; seed++) hs.push(digest(() => SC.composeSortie(kit, seed, 0)));
    kits[kit] = sha(hs.join(''));
  }
  return { composeVersion: SC.VERSION, daily: sha(daily.join('')), kits, sample };
}

test('composer output is unchanged for every existing call', () => {
  const now = fingerprint();
  if (process.env.UPDATE_FINGERPRINT === '1' || !existsSync(FIXTURE)) {
    writeFileSync(FIXTURE, JSON.stringify(now, null, 2) + '\n');
    if (process.env.UPDATE_FINGERPRINT !== '1') assert.fail('tests/compose-fingerprint.json was missing and has been written; run again');
    return;
  }
  const want = JSON.parse(readFileSync(FIXTURE, 'utf8'));
  const bad = [];
  if (want.composeVersion !== now.composeVersion) bad.push(`composeVersion ${want.composeVersion} -> ${now.composeVersion}`);
  if (want.daily !== now.daily) bad.push('composeDaily differs over 2026-01-01..2027-12-31');
  const kitsOff = Object.keys({ ...want.kits, ...now.kits }).filter(k => want.kits[k] !== now.kits[k]);
  if (kitsOff.length) bad.push('composeSortie differs for kits: ' + kitsOff.join(', '));
  const datesOff = Object.keys({ ...want.sample, ...now.sample }).filter(d => want.sample[d] !== now.sample[d]);
  if (datesOff.length) bad.push('sampled dates that differ: ' + datesOff.slice(0, 5).join(', ') + (datesOff.length > 5 ? ` (+${datesOff.length - 5} more)` : ''));
  assert.equal(bad.length, 0, 'the composer no longer gives what it gave. ' + bad.join('; ') +
    '. If that is intended, raise SortieCompose.VERSION and refresh with UPDATE_FINGERPRINT=1.');
});
