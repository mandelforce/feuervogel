// Records the ground of the Campaign's six levels for the Vogelfrei demo (tools/widescroll.html), which flies them 448 px wide.
// The game builds each level's ground with CityGen.generate(opts) when the level starts; this runs the real game, starts levels 1 to 6
// and writes each level's opts (preset, seed, params) to tools/vogelfrei-levels.js. The demo calls CityGen.generate with the same opts
// and W = 448. Run it again when a level's ground changes (a new segment list, new params):
//   python3 -m http.server 8000 &   then   node scripts/vogelfrei-levels.mjs   (STARFALL_URL for another server or port)
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const URL0 = process.env.STARFALL_URL || 'http://localhost:8000/';
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 420, height: 800 } });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto(URL0);
await page.waitForFunction(() => typeof window.__sf === 'function' && window.__sf('!app.booting'), null, { timeout: 60000 });
/* wrap the generator: every call's opts are kept (JSON: the params are plain data) */
await page.evaluate(() => window.__sf(`(() => { const g = CityGen.generate; window.__vfCalls = []; CityGen.generate = o => { window.__vfCalls.push(JSON.parse(JSON.stringify(o))); return g(o); }; })()`));
const levels = [];
for (let L = 1; L <= 6; L++) {
  await page.evaluate(() => { window.__vfCalls.length = 0; });
  await page.evaluate(L => window.__sf(`startEnigma(${L}, false)`), L);
  await page.waitForTimeout(300);
  const got = await page.evaluate(() => window.__sf(`(() => { const S = run.sortie; return { calls: window.__vfCalls.slice(), time: S && S.timeOfDay, len: S && S.len, segs: S && S.segs.map(g => [g.t, g.n]) }; })()`));
  const opts = got.calls.find(o => o && o.preset) || null; /* (the level's own plan: the first generate call of the start) */
  if (!opts) throw new Error('level ' + L + ': no CityGen.generate call at the start');
  levels.push({ level: L, time: got.time || 'day', opts, segs: got.segs });
  console.log('level ' + L + ': ' + opts.preset + ', seed ' + opts.seed + ', ' + got.calls.length + ' generate call(s), ' + (got.time || 'day'));
  await page.evaluate(() => window.__sf('toTitle()'));
}
await browser.close();
if (errs.length) { console.error('page errors:', errs); process.exit(1); }
const out = '/* Written by scripts/vogelfrei-levels.mjs from the running game: the opts each Campaign level passes to CityGen.generate when it starts.\n' +
  '   The Vogelfrei demo (tools/widescroll.html) builds them again at W = 448. Do not edit by hand; run the script again instead. */\n' +
  'window.VOGELFREI_LEVELS = ' + JSON.stringify(levels) + ';\n';
writeFileSync(new URL('../tools/vogelfrei-levels.js', import.meta.url), out);
console.log('tools/vogelfrei-levels.js: ' + levels.length + ' levels, ' + Math.round(out.length / 1024) + ' KB');
