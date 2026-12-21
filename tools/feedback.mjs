// Open a feedback report from the game's pause menu (docs/feedback.md) at the moment it was sent.
//
//   node tools/feedback.mjs <issue number | report id | path to a report .json> [--frames N] [--out DIR] [--headed] [--list]
//
// An issue number needs `gh` (it reads the issue to find the report); a report id or a path needs only git (the reports are on the
// `feedback` branch). A path is a report.json from the branch or the .json a Share saved. The tool prints the comment and the
// context, saves the screenshot that was sent, resumes the run from the report's resume record in a browser (the game served at
// STARFALL_URL, default http://localhost:8000; start it with `python3 -m http.server`) and saves what the game shows there,
// paused after the three-second countdown. --frames N plays N more frames with no input and saves that too. --headed opens a
// visible browser and leaves the game running from that moment, to play on by hand. --list lists the open feedback issues (gh).
// The snapshot needs the build that sent it: on another build the game restarts the stage instead (the tool says so).
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';

const REPO = process.env.FEEDBACK_REPO || 'mandelforce/feuervogel', BRANCH = process.env.FEEDBACK_BRANCH || 'feedback';
const URL0 = (process.env.STARFALL_URL || 'http://localhost:8000').replace(/\/+$/, '') + '/';
const args = process.argv.slice(2), opt = n => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : null; }, flag = n => { const i = args.indexOf(n); return i >= 0 && args.splice(i, 1).length > 0; };
const frames = +(opt('--frames') || 0), headed = flag('--headed'), list = flag('--list');
const sh = (cmd, a, o = {}) => execFileSync(cmd, a, { encoding: o.bin ? undefined : 'utf8', maxBuffer: 64e6, stdio: ['ignore', 'pipe', 'pipe'] });

if (list) {
  const issues = JSON.parse(sh('gh', ['api', `repos/${REPO}/issues?labels=feedback&state=open&per_page=100`]));
  if (!issues.length) console.log('No open feedback issues.');
  for (const i of issues) console.log(`#${i.number}  ${i.created_at.slice(0, 10)}  ${i.labels.map(l => l.name).filter(n => n !== 'feedback').join(',') || '-'}  ${i.title}`);
  process.exit(0);
}
const what = args[0];
if (!what) { console.error('usage: node tools/feedback.mjs <issue number | report id | report .json> [--frames N] [--out DIR] [--headed] | --list'); process.exit(2); }

function fromBranch(id) { // the report's folder on the feedback branch, by its id
  sh('git', ['fetch', '-q', 'origin', BRANCH]);
  const path = sh('git', ['ls-tree', '-r', '--name-only', 'FETCH_HEAD']).split('\n').find(p => p.endsWith(`/${id}/report.json`));
  if (!path) throw new Error(`no report ${id} on the ${BRANCH} branch`);
  const dir = path.slice(0, -'/report.json'.length);
  return { report: JSON.parse(sh('git', ['show', `FETCH_HEAD:${path}`])), shot: sh('git', ['show', `FETCH_HEAD:${dir}/shot.png`], { bin: true }) };
}
let rep, shot = null, issue = null;
if (/^\d+$/.test(what)) {
  issue = JSON.parse(sh('gh', ['api', `repos/${REPO}/issues/${what}`]));
  const id = ((issue.body || '').match(/report (fb-[a-z0-9-]+)/) || [])[1];
  if (!id) throw new Error(`issue #${what} is not a feedback report`);
  ({ report: rep, shot } = fromBranch(id));
} else if (/^fb-[a-z0-9-]+$/.test(what)) ({ report: rep, shot } = fromBranch(what));
else { rep = JSON.parse(readFileSync(what, 'utf8')); if (rep.shot) shot = Buffer.from(rep.shot, 'base64'); const png = what.replace(/\.json$/, '.png'); if (!shot && png !== what && existsSync(png)) shot = readFileSync(png); }

const out = opt('--out') || `feedback-out/${rep.id}`; mkdirSync(out, { recursive: true });
console.log(issue ? `#${issue.number} ${issue.title} (${issue.state})` : `report ${rep.id}`);
console.log(`sent ${new Date(rep.at).toISOString()}${rep.tag ? ' · ' + rep.tag : ''}\n\n${rep.text || '(no comment)'}\n`);
for (const k in rep.ctx || {}) console.log(`  ${k.padEnd(11)} ${rep.ctx[k]}`);
if (shot) { writeFileSync(`${out}/sent.png`, shot); console.log(`\nthe screenshot sent: ${out}/sent.png`); }
if (!rep.rec) { console.log('no resume record (not in a run when it was sent): nothing to open'); process.exit(0); }

const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node-tools/node_modules/playwright')); }
const browser = await chromium.launch({ headless: !headed });
const errors = [], wantH = +(String((rep.ctx && rep.ctx.screen) || '').split('x')[1]) || 0;
async function openPage(h) { /* the game sizes its playfield from the window once, at load; a snapshot needs the sender's height (within 24 px) */
  const p = await browser.newPage({ viewport: { width: 420, height: h } }); p.on('pageerror', e => errors.push(String(e)));
  await p.goto(URL0);
  await p.waitForFunction(() => typeof window.__sf === 'function', null, { timeout: 60000 }).catch(() => { throw new Error(`no test hook at ${URL0}: serve the game locally (python3 -m http.server)`); });
  return { p, H: await p.evaluate(() => window.__sf('H')) };
}
let h = 860, page, gotH;
for (let tries = 0; ; tries++) { /* find a window height that gives the report's playfield height */
  ({ p: page, H: gotH } = await openPage(h));
  if (!wantH || gotH === wantH || tries >= 5) break;
  await page.close(); h = Math.max(500, Math.min(2000, Math.round(h + (wantH - gotH) * 420 / 224 + Math.sign(wantH - gotH))));
}
if (wantH && gotH !== wantH) console.log(`(the playfield is ${gotH} px high here, the report's ${wantH})`);
const rec = Object.assign({}, rep.rec, { at: Date.now() }); /* (loadResume keeps a record for 48 hours) */
const r = JSON.parse(await page.evaluate(rec => window.__sf(`(() => {
  if (app.booting) finishBoot();
  store.set(KEY.resume, ${JSON.stringify(JSON.stringify(rec))});
  const r = loadResume(); if (!r) return JSON.stringify({ error: 'the game would not take this record (another build or level numbering)', build: VERSION });
  resumeRun(r); const exact = app.resumeT === 180; app.fade = null; /* (a resume fades in from black, and the fade only runs after the countdown) */
  for (let i = 0; i < 180; i++) update();
  app.paused = true; app.cleanShot = true; resetCtx(); render(); app.cleanShot = false;
  return JSON.stringify({ exact, build: VERSION, state: app.state, ship: player ? Math.round(player.x) + ', ' + Math.round(player.y) : '', score: run.score, frame: gf });
})()`), rec));
if (r.error) { console.error(`\n${r.error}; this build is ${r.build}, the report's ${rep.rec.v}`); await browser.close(); process.exit(1); }
console.log(`\nresumed on build ${r.build}: ${r.exact ? 'the exact moment' : `NOT exact (the report is from ${rep.rec.sv || rep.rec.v}${rep.rec.snap ? '' : ', without a snapshot'}): the stage restarted`}`);
console.log(`  ship ${r.ship} (sent: ${rep.ctx && rep.ctx.ship}), score ${r.score}, frame ${r.frame}`);
await page.evaluate(() => window.__sf('(fb.src = fbCleanShot(), fbDraw(false).toDataURL())')).then(u => writeFileSync(`${out}/resumed.png`, Buffer.from(u.split(',')[1], 'base64'))); console.log(`what the game shows now: ${out}/resumed.png`);
if (frames > 0) {
  const u = await page.evaluate(n => window.__sf(`app.paused = false; for (let i = 0; i < ${n}; i++) update(); app.paused = true; (fb.src = fbCleanShot(), fbDraw(false).toDataURL())`), frames);
  writeFileSync(`${out}/after-${frames}.png`, Buffer.from(u.split(',')[1], 'base64')); console.log(`${frames} frames later: ${out}/after-${frames}.png`);
}
if (errors.length) console.log('page errors:\n  ' + errors.join('\n  '));
if (headed) { await page.evaluate(() => window.__sf('app.paused = false; app.resumeT = 180; 0')); console.log('\nthe game runs on in the open browser; close it to finish'); await new Promise(res => browser.on('disconnected', res)); }
else await browser.close();
