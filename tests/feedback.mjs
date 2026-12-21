// The owner's in-game feedback (docs/feedback.md): the pause menu's Send feedback, the panel, the report it posts, the offline queue,
// the Share fallback, and the resume record that puts a fresh page back at the moment it was sent. The Worker's side is in
// tests/worker.test.mjs; here its address is a fake one the test answers (STARFALL_FEEDBACK), so nothing leaves the machine.
// Needs Node and Playwright; serve the folder first (python3 -m http.server 8000).
//   node tests/feedback.mjs             prints only failures and a count of the checks that passed
//   node tests/feedback.mjs --verbose   also prints every check that passes
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const PAGE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/');
const harness = readFileSync(new URL('./harness.js', import.meta.url), 'utf8');
const VERBOSE = process.argv.includes('--verbose'), KEYV = 'test-key-123456', FAKE = 'https://feedback.test';
let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) { pass++; if (VERBOSE) console.log('ok   ' + msg); } else { fail++; console.error('FAIL ' + msg); } };
const q = (page, code) => page.evaluate(c => window.__sf(c), code);
const qj = async (page, code) => JSON.parse(await q(page, `JSON.stringify(${code})`));

const browser = await chromium.launch();
const errors = [];
let answer = { status: 200, body: { ok: true, issue: 41 } }, posts = [];
async function newCtx(key) {
  const ctx = await browser.newContext({ viewport: { width: 420, height: 820 }, acceptDownloads: true });
  await ctx.addInitScript(([fake, key]) => { window.STARFALL_FEEDBACK = fake; if (key) localStorage.setItem('feuervogel-fbkey', key); }, [FAKE, key]);
  await ctx.route(FAKE + '/**', r => { posts.push(r.request().postData()); if (answer === 'down') return r.abort('internetdisconnected');
    r.fulfill({ status: answer.status, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(answer.body) }); });
  return ctx;
}
async function open(ctx, url = PAGE) {
  const page = await ctx.newPage(); page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url); await page.waitForFunction(() => typeof window.__sf === 'function', null, { timeout: 60000 });
  await q(page, harness); return page;
}
const vis = (page, sel) => page.isVisible(sel);
const msg = page => page.textContent('#fbMsg');

// --- the key: ?fb=<key> keeps it and leaves the address bar; ?fb=off forgets it; without it the menu has no button
{ const ctx = await newCtx(null), page = await open(ctx, PAGE + '?fb=' + KEYV + '&x=1#h');
  ok(await page.evaluate(() => localStorage.getItem('feuervogel-fbkey')) === KEYV && !page.url().includes('fb=') && page.url().endsWith('?x=1#h'), `?fb=<key> is kept on the device and taken out of the address (${page.url()})`);
  await q(page, 'app.booting && finishBoot(), showPauseMenu(true), 0');
  ok(await vis(page, '#pmFeedback'), 'the menu shows Send feedback once the device has the key');
  await page.goto(PAGE + '?fb=off'); await page.waitForFunction(() => typeof window.__sf === 'function');
  ok(await page.evaluate(() => localStorage.getItem('feuervogel-fbkey')) === null, '?fb=off forgets the key');
  await q(page, 'app.booting && finishBoot(), showPauseMenu(true), 0');
  ok(!(await vis(page, '#pmFeedback')), 'without the key the menu has no Send feedback');
  await ctx.close(); }

// --- a report from a Daily Sortie in flight
const ctx = await newCtx(KEYV), page = await open(ctx);
await q(page, "app.booting && finishBoot(), SF.setMode('immortal'), SF.start(1, 1), startDaily('2026-12-22'), SF.human(8, 15), SF.run(2400), openMenu(), 0");
ok(await vis(page, '#pmFeedback') && await q(page, 'app.paused'), 'in flight: the pause menu has Send feedback');
const before = await qj(page, '{ x: player.x, y: player.y, gf, score: run.score, H }');
await page.click('#pmFeedback');
ok(await vis(page, '#fbPanel') && !(await vis(page, '#pauseMenu')) && await q(page, 'app.paused'), 'Send feedback opens the panel over the paused game');
{ const m = await qj(page, `(() => { const a = fb.src.getContext('2d').getImageData(0, 0, W, H).data, b = ctx.getImageData(0, 0, W, H).data; let sa = 0, sb = 0; for (let i = 0; i < a.length; i += 4) { sa += a[i] + a[i + 1] + a[i + 2]; sb += b[i] + b[i + 1] + b[i + 2]; } return { a: sa / a.length, b: sb / b.length, w: fb.src.width, h: fb.src.height }; })()`);
  ok(m.w === 224 && m.h === before.H && m.a > m.b * 1.25, `the screenshot is the frame without the pause dimming (brightness ${m.a.toFixed(1)} against the dimmed ${m.b.toFixed(1)})`); }
const box = await page.locator('#fbShot').boundingBox(); await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.25);
{ const mk = await qj(page, 'fb.mark'); ok(mk && Math.abs(mk[0] - 0.5) < 0.03 && Math.abs(mk[1] - 0.25) < 0.03, `a tap on the picture marks that spot (${mk})`); }
await page.click('#fbTags [data-v="bug"]'); await page.click('#fbTags [data-v="looks"]');
ok(await qj(page, 'fb.tag') === 'looks' && await page.getAttribute('#fbTags [data-v="looks"]', 'aria-pressed') === 'true' && await page.getAttribute('#fbTags [data-v="bug"]', 'aria-pressed') === 'false', 'one kind at a time');
await page.click('#fbText'); await page.keyboard.type('Flak on the tracks: p, x, b and arrows'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('Space');
{ const s = await qj(page, '{ x: player.x, y: player.y, gf, keys: Object.keys(keys).filter(k => keys[k]), paused: app.paused, open: fbPanel.classList.contains("open") }');
  ok(s.x === before.x && s.y === before.y && s.gf === before.gf && !s.keys.length && s.paused && s.open, `typing a comment flies nothing and opens nothing (keys held: ${s.keys})`); }
await page.click('#fbSend'); await page.waitForTimeout(500);
ok((await msg(page)).startsWith('Sent: issue #41'), `Send posts it and names the issue (${await msg(page)})`);
await page.waitForTimeout(1300);
ok(!(await vis(page, '#fbPanel')) && await vis(page, '#pauseMenu') && await q(page, 'app.paused'), 'then the panel closes back to the pause menu, still paused');
const P = JSON.parse(posts[0] || '{}'), png = Buffer.from(P.shot || '', 'base64');
ok(P.key === KEYV && /^fb-[a-z0-9-]+$/.test(P.id) && P.tag === 'looks' && P.text === 'Flak on the tracks: p, x, b and arrow s' && P.at > 0, `the report holds the key, an id, the kind and the comment (${JSON.stringify(P.text)})`);
ok(png.slice(1, 4).toString() === 'PNG' && png.readUInt32BE(16) === 672 && png.readUInt32BE(20) === before.H * 3, `the screenshot is a PNG at 3x (${png.length && png.readUInt32BE(16)} x ${png.length && png.readUInt32BE(20)})`);
{ const c = P.ctx || {}; ok(c.mode === 'daily' && c.kit === 'night' && c.date === '2026-12-22' && c.difficulty === 'Veteran' && c.frame === before.gf && c.score === before.score && /^night · /.test(c.where) && c.ship === Math.round(before.x) + ', ' + Math.round(before.y) && c.screen === '224x' + before.H && c.composer === 9,
  `the context names the run and the moment (${c.mode}, ${c.where}, frame ${c.frame}, ${c.encounter || 'no encounter'})`); }
ok(P.rec && P.rec.snap && P.rec.sv === P.ctx.build && P.rec.sortie && P.rec.sortie.daily && P.rec.sortie.daily.date === '2026-12-22', 'it carries the resume record with the snapshot of that moment');

// --- the record puts a fresh page back at that moment
{ const c2 = await newCtx(null), p2 = await open(c2);
  const r = await qj(p2, `(() => { if (app.booting) finishBoot(); const rec = ${JSON.stringify(JSON.stringify(Object.assign({}, P.rec, { at: Date.now() })))}; store.set(KEY.resume, rec); resumeRun(loadResume()); return { exact: app.resumeT === 180, x: player.x, y: player.y, gf, score: run.score }; })()`);
  ok(r.exact && r.x === before.x && r.y === before.y && r.gf === before.gf && r.score === before.score, `a fresh page resumes at the same moment (exact ${r.exact}, frame ${r.gf}, ship ${Math.round(r.x)}, ${Math.round(r.y)})`);
  await c2.close(); }

// --- what the server says
async function sendWith(a, text) { answer = a; posts = []; await page.click('#pmFeedback'); await page.fill('#fbText', text); await page.click('#fbSend'); await page.waitForTimeout(700); const m = await msg(page); return m; }
{ const m = await sendWith({ status: 403, body: { error: 'wrong key' } }, 'k'); ok(/does not know this key/.test(m) && await vis(page, '#fbPanel') && !(await page.evaluate(() => localStorage.getItem('feuervogel-fbqueue'))), `a wrong key says so and keeps nothing (${m})`); await page.keyboard.press('Escape'); }
ok(!(await vis(page, '#fbPanel')) && await vis(page, '#pauseMenu'), 'Escape closes the panel back to the menu');
{ const m = await sendWith({ status: 503, body: { error: 'feedback is off' } }, 'o'); ok(/off on the server/.test(m), `feedback off on the server says so (${m})`); await page.click('#fbCancel'); }
{ const m = await sendWith('down', 'offline one'); const n = await page.evaluate(() => JSON.parse(localStorage.getItem('feuervogel-fbqueue') || '[]').length);
  ok(/Kept on this device/.test(m) && n === 1, `without a connection it is kept to send later (${m}; ${n} waiting)`);
  answer = { status: 200, body: { ok: true, issue: 42 } }; posts = []; await q(page, 'fbFlush(), 0'); await page.waitForTimeout(800);
  const n2 = await page.evaluate(() => JSON.parse(localStorage.getItem('feuervogel-fbqueue') || '[]').length);
  ok(posts.length === 1 && JSON.parse(posts[0]).text === 'offline one' && n2 === 0, `once online it goes out and leaves the queue (${posts.length} sent, ${n2} waiting)`); }
{ answer = { status: 502, body: { error: 'GitHub POST /issues: 500' } }; const m = await sendWith(answer, 'server trouble'); ok(/Kept on this device/.test(m) && /GitHub/.test(m), `a server error keeps it too (${m})`); await page.evaluate(() => localStorage.removeItem('feuervogel-fbqueue')); }

// --- Share: with no share sheet (a desktop browser) both files are downloaded; the report has no key
{ await page.waitForTimeout(1900); if (!(await vis(page, '#fbPanel'))) { if (!(await vis(page, '#pmFeedback'))) await q(page, 'openMenu(), 0'); await page.click('#pmFeedback'); }
  await page.fill('#fbText', 'shared one');
  const dl = []; page.on('download', d => dl.push(d));
  await page.click('#fbShare'); await page.waitForTimeout(1200);
  const names = dl.map(d => d.suggestedFilename()), js = dl.find(d => d.suggestedFilename().endsWith('.json'));
  const rep = js ? JSON.parse(readFileSync(await js.path(), 'utf8')) : {};
  ok(names.length === 2 && names[0].endsWith('.png') && names[1].endsWith('.json') && rep.text === 'shared one' && !('key' in rep) && !('shot' in rep) && rep.rec && rep.rec.snap, `Share saves the screenshot and the report, without the key (${names})`);
  await page.click('#fbCancel'); }

// --- from the title screen: a report with no run in it
{ answer = { status: 200, body: { ok: true, issue: 43 } }; posts = [];
  await q(page, 'toTitle(), app.paused = false, 0'); await page.waitForTimeout(300); await q(page, 'openMenu(), 0'); await page.click('#pmFeedback'); await page.fill('#fbText', 'title'); await page.click('#fbSend'); await page.waitForTimeout(600);
  const T = JSON.parse(posts[0] || '{}'); ok(T.ctx && T.ctx.state === 'title' && T.rec === null && !T.ctx.mode, `on the title screen it sends without a resume record (${T.ctx && T.ctx.state})`); }

ok(!errors.length, `no page errors${errors.length ? ': ' + errors.join(' | ').slice(0, 400) : ''}`);
await browser.close();
if (fail) { console.error(`${fail} feedback check(s) failed, ${pass} passed.`); process.exit(1); }
console.log(`Feedback checks pass (${pass}).`);
