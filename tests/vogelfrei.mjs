// The Vogelfrei demo (Settings > Vogelfrei demo): Campaign level 1 in a world twice as wide as the screen, the proportional camera.
// Needs Node and Playwright; serve the folder first (python3 -m http.server 8000).
//   node tests/vogelfrei.mjs             prints only failures and the number of checks that passed
//   node tests/vogelfrei.mjs --verbose   also every check that passes, with what it measured
// Checks:
//   1. the entry: Settings > Vogelfrei demo at the title only, on a published build too; it starts level 1 as a practice run, the world 448 wide,
//      the level's ground plan generated 448 wide, the screen (the canvas) still 224.
//   2. the camera: the ship at the left edge shows the far left, in the middle the middle, at the right edge the far right; the drawn frame is the
//      wide world's window (a pixel of the screen is the world canvas's pixel at the camera's offset).
//   3. steering: a drag on the screen moves the ship in the wide world, past the screen's old right edge.
//   4. flying: a stretch of the level without an error; enemies use the whole width; the run saves a resume record marked as wide, and a reloaded
//      page resumes it in the wide world where it was; the frenzy's waves
//      (the super weapon) start at the screen, not across the wide world.
//   5. the end: the boss falls, the level ends at the title, everything back at 224 (the world, the camera, the drawing); no resume record.
//   6. Pause > Quit ends the demo the same way. 6b: two players: the camera on their midpoint, both ships held on the screen.
//   6d. level 4's arena: Ravenhold, its gates, its wall guns and the road to it are the 224 layout moved into the middle at 448 (the forest at both sides has its own tanks and fighters); at 224 nothing moved.
//   7. nothing left behind: the Campaign started afterwards is 224 wide, its plan too.
import { chromium } from 'playwright';
const PAGE = process.env.STARFALL_URL || 'http://localhost:8000/';
const verbose = process.argv.includes('--verbose');
let bad = 0, passed = 0;
const ok = (cond, msg) => { if (cond) { passed++; if (verbose) console.log('ok   ' + msg); } else { bad++; console.error('FAIL ' + msg); } return cond; };
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 400, height: 760 } });
await page.route(/workers\.dev/, r => r.abort());
page.on('pageerror', e => { bad++; console.error('page error:', e.message); });
await page.addInitScript(() => { if (!sessionStorage.getItem('vf-init')) { sessionStorage.setItem('vf-init', '1'); localStorage.clear(); } });
await page.goto(PAGE);
await page.waitForFunction(() => typeof window.__sf === 'function' && window.__sf('!app.booting'), null, { polling: 100, timeout: 60000 });
const peek = code => page.evaluate(c => window.__sf(c), code);
const J = async code => JSON.parse(await peek(code));
/* n steps of the simulation, the ship immortal; sweep: the ship's x follows a slow sine across the world */
const STEP = (n, sweep) => `(() => { for (let i = 0; i < ${n}; i++) { if (app.state !== 'play') break; if (player) { player.inv = 999; run.lives = 9; ${sweep ? "if (canSteer()) player.x = 224 + Math.sin(gf * 0.004) * 200;" : ''} } update(); } render(); return 0; })()`;

// ---------- 1. the entry ----------
await page.click('#menuBtn'); await page.waitForTimeout(200); await page.click('#pmSettings'); await page.waitForTimeout(200);
ok(await page.isVisible('#sVogelRow'), 'Settings shows the Vogelfrei demo at the title');
await page.click('#sVogel'); await page.waitForTimeout(300);
const S = await J(`JSON.stringify({ on: VF.on, W, SW, state: app.state, level: run.sortie && run.sortie.level, ranked: run.ranked, planW: run.sortie && run.sortie.plan && run.sortie.plan.W, cvw: cv.width, wcv: VF.cv.width, settings: setPanel.classList.contains('open') })`);
ok(S.on && S.W === 448 && S.SW === 224 && S.state === 'play' && S.level === 1 && !S.ranked && !S.settings, `it starts level 1, unranked, the world 448 wide (${JSON.stringify(S)})`);
ok(S.planW === 448 && S.cvw === 224 && S.wcv === 448, `the ground plan is 448 wide, the screen 224, the world canvas 448 (${S.planW}, ${S.cvw}, ${S.wcv})`);
await peek('(openSettings(), syncSettingsUI(), 0)');
ok(!(await page.isVisible('#sVogelRow')), 'in flight Settings does not offer it');
await peek("(setPanel.classList.remove('open'), app.paused = false, 0)");

// ---------- 2. the camera ----------
await peek(STEP(400));
const cam = [];
for (const x of [8, 224, 440]) cam.push(await J(`(() => { player.x = ${x}; player.dead = 0; render(); const a = ctx.getImageData(5, 200, 1, 1).data, b = VF.x.getImageData(VF.cam + 5, 200, 1, 1).data; return JSON.stringify({ cam: VF.cam, same: a[0] === b[0] && a[1] === b[1] && a[2] === b[2] }); })()`));
ok(cam[0].cam === 0 && cam[1].cam === 112 && cam[2].cam === 224, `the proportional camera: left edge 0, middle 112, right edge 224 (${cam.map(c => c.cam)})`);
ok(cam.every(c => c.same), 'the screen shows the world canvas at the camera\'s offset');

// ---------- 3. steering ----------
await peek('(player.x = 224, 0)');
const box = await (await page.$('#game')).boundingBox(), sc = box.width / 224;
await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.7); await page.mouse.down();
for (let i = 1; i <= 20; i++) await page.mouse.move(box.x + box.width / 2 + i * 7 * sc, box.y + box.height * 0.7);
await page.mouse.up();
const px = await J('JSON.stringify(Math.round(player.x))');
ok(px > 300 && px <= 440, `a drag moves the ship past the screen's old right edge (x ${px})`);

// ---------- 4. flying ----------
await peek("(localStorage.removeItem('starfall-resume'), app.snap = null, 0)");
let maxX = 0, thrown = null;
for (let k = 0; k < 10; k++) { const r = await J(`(() => { try { ${STEP(300, true)}; } catch (e) { return JSON.stringify({ err: e.message }); } return JSON.stringify({ x: Math.max(0, ...world.enemies.filter(e => !e.ground).map(e => e.x)) }); })()`); if (r.err) { thrown = r.err; break; } maxX = Math.max(maxX, r.x); }
ok(!thrown, `3000 steps of the level without an error${thrown ? ': ' + thrown : ''}`);
ok(maxX > 260, `enemies fly in the whole width (an air enemy as far as x ${Math.round(maxX)})`);
await peek('(snapNow(), saveResume(), 0)');
const R0 = await J(`JSON.stringify({ x: Math.round(player.x), scroll: Math.round(world.scroll), score: run.score, rec: JSON.parse(localStorage.getItem('starfall-resume') || 'null') })`);
ok(R0.rec && R0.rec.vf === 1 && !!R0.rec.snap, `the wide run writes a resume record, with its snapshot, marked as wide (vf ${R0.rec && R0.rec.vf})`);
/* a reloaded page starts at 224; resuming the record brings the wide world back, exactly where it was */
await page.reload(); await page.waitForFunction(() => typeof window.__sf === 'function' && window.__sf('!app.booting'), null, { polling: 100, timeout: 60000 });
const R1 = await J(`(() => { const w0 = W, r = loadResume(); if (!r) return JSON.stringify({ none: 1 }); resumeRun(r); return JSON.stringify({ w0, on: VF.on, W, state: app.state, planW: run.sortie && run.sortie.plan && run.sortie.plan.W, ranked: run.ranked, x: Math.round(player.x), scroll: Math.round(world.scroll), score: run.score }); })()`);
ok(R1.w0 === 224 && R1.on && R1.W === 448 && R1.planW === 448 && !R1.ranked && R1.x === R0.x && Math.abs(R1.scroll - R0.scroll) <= 8 && R1.score === R0.score, `a reloaded page resumes it in the wide world, where it was (the scroll within a few frames, as at 224) (${JSON.stringify(R1)}; saved x ${R0.x}, scroll ${R0.scroll})`);
await peek('(app.resumeT = 0, 0)');

// ---------- 4b. the frenzy comes at the screen ----------
/* the ship at the right of the world, the super weapon held: every frenzy plane starts in the screen's window (or just past its sides), none at the world's far left */
const FZ = await J(`(() => { const ft = frenzyTick, xs = []; frenzyTick = () => { const n0 = world.enemies.length, l0 = world.later.length; ft();
    for (let k = n0; k < world.enemies.length; k++) xs.push(world.enemies[k].x - vfCam());
    for (let k = l0; k < world.later.length; k++) { const it = world.later[k], f = it.fn; it.fn = () => { const m = world.enemies.length; f(); for (let j = m; j < world.enemies.length; j++) xs.push(world.enemies[j].x - vfCam()); }; } };
  try { for (let i = 0; i < 900; i++) { if (app.state !== 'play') break; player.inv = 999; run.lives = 9; player.lvl = 4; player.sup = SUP_MAX; player.x = 400; update(); } } finally { frenzyTick = ft; }
  player.sup = 0; const out = { n: xs.length, lo: Math.round(Math.min(...xs)), hi: Math.round(Math.max(...xs)) }; return JSON.stringify(out); })()`);
ok(FZ.n >= 10 && FZ.lo >= -40 && FZ.hi <= 264, `the frenzy's planes start at the screen, not across the world (${FZ.n} planes, ${FZ.lo} to ${FZ.hi} px from the screen's left edge)`);

// ---------- 5. the end ----------
let end = null;
for (let k = 0; k < 120 && !end; k++) {
  const r = await J(`(() => { for (let i = 0; i < 300; i++) { if (app.state !== 'play') break; const bs = world.enemies.find(e => e.type === 'boss' && !e.dead);
      if (player) { player.inv = 999; run.lives = 9; } if (bs && bs.y > 60) { bs.dead = true; bossDead(bs); } if ((app.results || app.congrats) && gf % 90 === 0) skipResults(); update(); }
    return JSON.stringify({ state: app.state, on: VF.on }); })()`);
  if (r.state === 'title') end = r;
}
ok(end && !end.on, 'the boss falls and the level ends at the title');
await page.waitForTimeout(200);
const T = await J(`JSON.stringify({ W, cam: VF.cam, cvw: cv.width, resume: !!localStorage.getItem('starfall-resume') })`);
ok(T.W === 224 && T.cam === 0 && T.cvw === 224 && !T.resume, `back at 224, no resume record (${JSON.stringify(T)})`);

// ---------- 6. Pause > Quit ----------
await peek('(startVogelfrei(), 0)'); await peek(STEP(200));
await peek('(toTitle(), 0)');
const Q = await J('JSON.stringify({ on: VF.on, W, state: app.state })');
ok(!Q.on && Q.W === 224 && Q.state === 'title', `quitting ends the demo at 224 (${JSON.stringify(Q)})`);

// ---------- 6b. two players: the camera on their midpoint, both held on the screen ----------
const P2 = await J(`(() => { settings.p2 = 'pad'; startVogelfrei(); if (!p2) setP2(); const out = [];
    for (const [a, b] of [[40, 420], [120, 300], [400, 430]]) { player.x = a; p2.x = b; for (let i = 0; i < 4; i++) { player.inv = p2.inv = 999; update(); }
      const c = vfCam(), m = (player.x + p2.x) / 2; out.push({ c, want: Math.round(clamp((m - 8) / (VF.W - 16), 0, 1) * (VF.W - SW)), a: Math.round(player.x - c), b: Math.round(p2.x - c) }); }
    const r = { two: !!p2, out }; toTitle(); settings.p2 = 'off'; p2 = null; return JSON.stringify(r); })()`);
ok(P2.two && P2.out.every(o => o.c === o.want && o.a >= 8 && o.a <= 216 && o.b >= 8 && o.b <= 216), `two players: the camera follows their midpoint and holds both on the screen (${JSON.stringify(P2.out)})`);

// ---------- 6d. level 4: Ravenhold in the middle of the wide world ----------
/* the castle, its gates, the wall guns and the cobbled road to it are the 224 layout moved by 112 at 448; the side bands get tanks and fighters of their own, at 224 nothing */
const CASTLE = wide => J(`(() => { ${wide ? 'vfSetup();' : ''} startEnigma(4, false); const S = run.sortie;
    spawnBoss(); const b = world.enemies.find(e => e.type === 'boss'); let err = null, flank = 0, tanks = 0, planes = 0, xs = [], lo = 1e9, hi = -1e9;
    try { for (let i = 0; i < 2400; i++) { if (app.state !== 'play') break; player.inv = 999; run.lives = 9; player.x = ${wide ? 224 : 112}; update();
        if (i % 20 === 0) for (const e of world.enemies) { if (e.dead) continue; if (e.type === 'bunker' && e.keep) xs.push(Math.round(e.x)); if (${wide} && (e.x < 100 || e.x > 348)) { if (e.type === 'tank' || e.type === 'htank') tanks++; if (e.type === 'fighter') planes++; } } } render(); } catch (e) { err = e.message; }
    const g2 = b.gate2, wallX = [Math.min(...xs), Math.max(...xs)], r = { W, kind: b.kind, bx: b.x, wx: b.wx, gate2: g2 && Math.round(g2.x), wallX, tanks: tanks > 0, planes: planes > 0, err }; toTitle(); return JSON.stringify(r); })()`);
const K4 = await CASTLE(true), K2 = await CASTLE(false);
ok(K4.W === 448 && K4.kind === 'castle' && K4.bx === 224 && K4.gate2 === 224 && K4.wallX.join() === '129,319' && !K4.err, `level 4 at 448: Ravenhold, its inner gate and its wall guns are in the middle (${JSON.stringify(K4)})`);
ok(K4.tanks && K4.planes, `level 4 at 448: tanks and fighters come down the forest at both sides of the castle (${K4.tanks}, ${K4.planes})`);
ok(K2.W === 224 && K2.kind === 'castle' && K2.bx === 112 && K2.gate2 === 112 && K2.wallX.join() === '17,207' && !K2.err, `level 4 at 224 is as it was (${JSON.stringify(K2)})`);

// ---------- 7. nothing left behind ----------
const C = await J('(() => { startEnigma(1, true); for (let i = 0; i < 120; i++) update(); render(); const r = { W, on: VF.on, planW: run.sortie.plan.W, ranked: run.ranked }; toTitle(); return JSON.stringify(r); })()');
ok(C.W === 224 && !C.on && C.planW === 224 && C.ranked, `the Campaign afterwards is 224 wide, its plan too (${JSON.stringify(C)})`);

await browser.close();
console.log(bad ? `${bad} Vogelfrei check(s) failed, ${passed} passed.` : `Vogelfrei checks pass (${passed}).`);
process.exit(bad ? 1 : 0);
