// Fortress Run playtest (by hand; docs/fortress-run-assessment.md, milestone 10): does a sortie's challenge rating (Fortress.challenge) say
// how hard the flight is? Fortress briefs of every challenge level are flown to their end in the real game by the harness's fallible
// "human" bot (tests/harness.js: SF.human, held decisions and late reactions), immortal so every flight ends, counting the hits a mortal
// ship would have taken. Prints one line per flight and, per level, the mean hits per minute, with the rank correlation between the
// rating's points and the hits per minute (Spearman). A rating that means something gives more hits at higher levels.
// Needs Node and Playwright; serve the folder first (python3 -m http.server 8000).
//   node tests/fortress-playtest.mjs [--per=3] [--diff=veteran] [--seed0=1] [--json=FILE]   (--json: every flight with the rating's parts, to fit the weights against)
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';

const PAGE = process.env.STARFALL_URL || 'http://localhost:8000/';
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : d; };
const PER = +arg('per', 3), DIFF = arg('diff', 'veteran'), JSON_OUT = arg('json', ''), SEED0 = +arg('seed0', 1); /* (--seed0: another range of runs, to check a rule on sorties it was not tuned on) */
const harness = readFileSync(new URL('./harness.js', import.meta.url), 'utf8');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 400, height: 700 } });
await page.route(/workers\.dev/, r => r.abort());
page.on('pageerror', e => console.error('page error:', e.message));
await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
await page.goto(PAGE);
await page.waitForFunction(() => typeof window.__sf === 'function', null, { polling: 100, timeout: 60000 });
await page.evaluate(h => window.__sf(h), harness);
await page.evaluate(() => window.SF.peek('app.booting && finishBoot(), 0'));
const peek = c => page.evaluate(c => window.SF.peek(c), c);

/* the candidates: every reachable brief of lit runs (the whole map explored and lit, so formations are identified) over a range of seeds and
   steps, with their challenge; up to PER per level, spread over purposes (picked in the page, where the game's composer and facts are) */
const picks = JSON.parse(await peek(`(() => { const lit = s => { const ids = Fortress.worldOf(s.seed).locations.map(l => l.id); s.explored = ids; s.sight = Object.fromEntries(ids.map(id => [id, 1e9])); return s; };
  const by = [[], [], [], []];
  for (let sd = ${SEED0}; sd < ${SEED0} + 400 && by.some(l => l.length < ${PER}); sd++) { let F = lit(Fortress.newFortress(sd * 7919, '${DIFF}'));
    for (let i = 0; i < 5 && !F.over; i++) { for (const q of Fortress.situations(F).filter(q => q.reach)) { const b = Fortress.brief(F, q.key, fortCompose), c = fortChallengeOf(F, b);
        const L = by[c.level], same = by.flat().some(x => x.kit === b.kit && x.seed === b.seed && x.sub === b.sub); /* (never the same sortie twice) */
        if (!same && L.length < ${PER} && !L.some(x => x.purpose === b.purpose && L.length < 2)) L.push({ F: JSON.parse(JSON.stringify(F)), key: q.key, purpose: b.purpose, kit: b.kit, seed: b.seed, sub: b.sub, level: c.level, label: c.label, points: c.points, parts: c.parts, main: fortMainThreat(c) }); }
      F.hull = 10; F = Fortress.hold(F); } }
  return JSON.stringify(by.flat()); })()`));

const rows = [];
for (const p of picks) {
  const r = JSON.parse(await peek(`(() => { SF.setMode('immortal'); SF.start(1, 1); toTitle(); const F = ${JSON.stringify(p.F)}; fortressSave(F);
    const b = Fortress.brief(F, '${p.key}', fortCompose); fortressSave(Fortress.launch(F, b)); fortressFly(b); SF.human(8, 15); SF.R.hits.length = 0;
    const f0 = gf; let st = 'ok'; for (let k = 0; k < 40 && st === 'ok'; k++) st = SF.run(500);
    const frames = gf - f0, hits = SF.R.hits.filter(h => h.why !== 'flame').length, last = fortressLoad().history.slice(-1)[0];
    return JSON.stringify({ frames, hits, end: st, result: last ? last.result : 'unfinished', kit: b.kit, boss: b.boss || '' }); })()`));
  const min = r.frames / 3600, row = Object.assign({}, p, r, { min, hpm: r.hits / Math.max(min, 0.1) }); delete row.F; rows.push(row);
  console.log(`${p.label.padEnd(8)} ${String(p.points).padStart(5)}  ${p.purpose.padEnd(11)} ${r.kit.padEnd(9)} ${min.toFixed(1).padStart(4)} min  ${String(r.hits).padStart(3)} hits  ${row.hpm.toFixed(1).padStart(5)}/min  ${r.result}  (${p.main})`);
}
const rank = a => { const s = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]), out = []; s.forEach(([, i], k) => { out[i] = k; }); return out; };
const rp = rank(rows.map(r => r.points)), rh = rank(rows.map(r => r.hpm)), n = rows.length;
const rho = 1 - 6 * rp.reduce((a, v, i) => a + (v - rh[i]) ** 2, 0) / (n * (n * n - 1));
console.log('\nper level (mean hits per minute, mean minutes):');
for (let l = 0; l < 4; l++) { const L = rows.filter(r => r.level === l); if (L.length) console.log(`  ${['Low', 'Moderate', 'High', 'Extreme'][l].padEnd(9)} ${(L.reduce((a, r) => a + r.hpm, 0) / L.length).toFixed(2).padStart(5)}  ${(L.reduce((a, r) => a + r.min, 0) / L.length).toFixed(1)} min  (${L.length} flights)`); }
console.log(`rank correlation of the rating's points with hits per minute: ${rho.toFixed(2)} over ${n} flights (${DIFF})`);
if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify(rows.map(r => ({ kit: r.kit, purpose: r.purpose, points: r.points, parts: r.parts, hits: r.hits, min: r.min, hpm: r.hpm, result: r.result })), null, 1) + '\n');
await browser.close();
