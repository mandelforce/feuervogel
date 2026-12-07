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
//      (the super weapon) start at the screen, not across the wide world; with the ship steering fast no air enemy is born on the screen.
//   5. the run: level 1's boss falls and level 2 follows at 448; a demo started at level 6 (Settings' level picker) ends at the title after its boss, everything back at 224 (the world, the camera, the drawing); no resume record.
//   6. Pause > Quit ends the demo the same way. 6b: two players: the camera on their midpoint, both ships held on the screen.
//   6c. level 3's arena: the supergun, its rails, the yard's outer tracks and the yard of the plan are the 224 layout moved into the middle at 448, as they were at 224.
//   6d. level 4's arena: Ravenhold, its gates, its wall guns and the road to it are the 224 layout moved into the middle at 448 (the forest at both sides has its own tanks, on a dirt track each side, and fighters); at 224 nothing moved.
//   6e. level 5's arena: the gorge, its tunnels and the boss trains' tracks are the 224 layout moved into the middle at 448 with mountains either side, as they were at 224.
//   7. nothing left behind: the Campaign started afterwards is 224 wide, its plan too.
//   9. the railway 80 px in from the world's edge at 448 (docs/vogelfrei-rail-margin.md): level 1's old line and its road, level 2's beach town and boss ground, the generated main line
//      of levels 3 and 6 with the airbase and forest beside it, the trains on it, no gun slot beside it; at 224 all of it at x 18 as before.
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
const LV = []; for (let i = 0; i < 6; i++) { await page.click('#sVogelLv'); LV.push(await page.textContent('#sVogelLv')); }
ok(LV.join() === 'Level 2,Level 3,Level 4,Level 5,Level 6,Level 1' && (await J('JSON.stringify(settings.vfLevel)')) === 1, `the starting level cycles 1 to 6 and is kept in the settings (${LV.join()})`);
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

// ---------- 4c. no attacker is born on the screen ----------
/* the ship swept fast across the world (about 3 px a frame), so the camera slides while waves come in: an air enemy must appear beyond the screen's edges, not on it
   (missiles are fired by something already on the screen and are left out) */
const BV = await J(`(() => { const seen = new WeakSet(); for (const e of world.enemies) seen.add(e); let n = 0; const vis = [];
  for (let i = 0; i < 2400; i++) { if (app.state !== 'play') break; player.inv = 999; run.lives = 9; player.lvl = 4; player.sup = i < 1200 ? SUP_MAX : 0; if (canSteer()) player.x = 224 + Math.sin(i * 0.015) * 210; update();
    const c = vfCam(); for (const e of world.enemies) { if (seen.has(e) || e.ground || e.type === 'boss' || e.type === 'missile') continue; seen.add(e); n++; const hw = e.hw || 10, hh = e.hh || 10;
      if (e.x + hw > c && e.x - hw < c + SW && e.y + hh > 0 && e.y - hh < H) vis.push(e.type + '@' + Math.round(e.x - c) + ',' + Math.round(e.y)); } }
  player.sup = 0; return JSON.stringify({ n, vis: vis.slice(0, 6), nv: vis.length }); })()`);
ok(BV.n >= 20 && BV.nv === 0, `with the ship steering fast, no air enemy is born on the screen (${BV.n} born, ${BV.nv} on the screen${BV.nv ? ': ' + BV.vis.join(' ') : ''})`);

// ---------- 5. on to the next level, and the end ----------
const BOSSKILL = `(() => { for (let i = 0; i < 300; i++) { if (app.state !== 'play') break; const bs = world.enemies.find(e => e.type === 'boss' && !e.dead);
      if (player) { player.inv = 999; run.lives = 9; } if (bs && bs.y > 60 && !bs.dying) { bs.dead = true; bossDead(bs); } if ((app.results || app.congrats) && gf % 90 === 0) skipResults(); update(); }
    return JSON.stringify({ state: app.state, on: VF.on, W, level: run.sortie && run.sortie.level, planW: run.sortie && run.sortie.plan && run.sortie.plan.W }); })()`;
let nx = null;
for (let k = 0; k < 120 && !nx; k++) { const r = await J(BOSSKILL); if (r.state !== 'play' || r.level !== 1) nx = r; }
ok(nx && nx.state === 'play' && nx.level === 2 && nx.on && nx.W === 448 && nx.planW === 448, `level 1's boss falls and level 2 follows, 448 wide (${JSON.stringify(nx)})`);
await peek("(settings.vfLevel = 6, toTitle(), startVogelfrei(), 0)");
const ST6 = await J('JSON.stringify({ on: VF.on, W, level: run.sortie && run.sortie.level })');
ok(ST6.on && ST6.W === 448 && ST6.level === 6, `the demo starts at the chosen level (${JSON.stringify(ST6)})`);
await peek("(settings.vfLevel = 1, 0)");
let end = null;
for (let k = 0; k < 120 && !end; k++) {
  const r = await J(`(() => { for (let i = 0; i < 300; i++) { if (app.state !== 'play') break; const bs = world.enemies.find(e => e.type === 'boss' && !e.dead);
      if (player) { player.inv = 999; run.lives = 9; } if (bs && bs.y > 60) { bs.dead = true; bossDead(bs); } if ((app.results || app.congrats) && gf % 90 === 0) skipResults(); update(); }
    return JSON.stringify({ state: app.state, on: VF.on }); })()`);
  if (r.state === 'title') end = r;
}
ok(end && !end.on, 'level 6\'s boss falls and the demo ends at the title');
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

// ---------- 6c. level 3: the supergun's arena in the middle of the wide world ----------
/* the arena's tracks, the supergun's rails and the boss itself at 448 are the 224 layout moved by 112, the yard's plan too; at 224 nothing moves */
const ARENA = wide => J(`(() => { ${wide ? 'vfSetup();' : ''} startEnigma(3, false); const S = run.sortie, I = info(world.stageBaseP + S.len), rails = I.rails.slice().sort((a, b) => a - b);
    spawnBoss(); const b = world.enemies.find(e => e.type === 'boss'); let err = null;
    try { for (let i = 0; i < 600; i++) { if (app.state !== 'play') break; player.inv = 999; run.lives = 9; update(); } render(); } catch (e) { err = e.message; }
    const r = { W, arenaRails: S.arenaRails, rails, kind: b.kind, bx: b.x, yardShift: S.plan.P && S.plan.P.yardShift || 0, pair: S.plan.yard && S.plan.yard.pair, err }; toTitle(); return JSON.stringify(r); })()`);
const A4 = await ARENA(true), A2 = await ARENA(false);
ok(A4.W === 448 && A4.kind === 'railgun' && A4.bx === 224 && A4.arenaRails.join() === '167,281' && A4.rails.join() === '130,167,205,243,281' && A4.pair.join() === '205,243' && !A4.err, `level 3 at 448: the supergun, its rails and the yard's outer tracks are in the middle (${JSON.stringify(A4)})`);
ok(A2.W === 224 && A2.kind === 'railgun' && A2.bx === 112 && A2.arenaRails.join() === '55,169' && A2.rails.join() === '18,55,93,131,169' && A2.pair.join() === '93,131' && !A2.err && !A2.yardShift, `level 3 at 224 is as it was (${JSON.stringify(A2)})`);
// ---------- 6d. level 4: Ravenhold in the middle of the wide world ----------
/* the castle, its gates, the wall guns and the cobbled road to it are the 224 layout moved by 112 at 448; the side bands get tanks and fighters of their own, at 224 nothing */
const CASTLE = wide => J(`(() => { ${wide ? 'vfSetup();' : ''} startEnigma(4, false); const S = run.sortie;
    spawnBoss(); const b = world.enemies.find(e => e.type === 'boss'); let err = null, flank = 0, tanks = 0, planes = 0, xs = [], lo = 1e9, hi = -1e9, off = 0;
    try { for (let i = 0; i < 2400; i++) { if (app.state !== 'play') break; player.inv = 999; run.lives = 9; player.x = ${wide ? 224 : 112}; update();
        if (i % 20 === 0) for (const e of world.enemies) { if (e.dead) continue; if (e.type === 'bunker' && e.keep) xs.push(Math.round(e.x)); if (${wide} && (e.x < 100 || e.x > 348)) { if (e.type === 'tank' || e.type === 'htank') { tanks++; if (e.flank && e.y > 0 && e.y < H) off = Math.max(off, Math.abs(e.wx - castleTrackX(e.wx < 224 ? -1 : 1, e.wy))); } if (e.type === 'fighter') planes++; } } } render(); } catch (e) { err = e.message; }
    const tw = [], tt = []; for (let k = 0; k < 12; k++) { const wy = castleInfo().wy0 - 40 - k * 60; for (const sd of [-1, 1]) { const x = castleTrackX(sd, wy); tt.push(terrainType(x, wy)); tw.push(treeList(x, wy, 8).length); } }
    const g2 = b.gate2, wallX = [Math.min(...xs), Math.max(...xs)], r = { W, kind: b.kind, bx: b.x, wx: b.wx, gate2: g2 && Math.round(g2.x), wallX, tanks: tanks > 0, planes: planes > 0, off: Math.round(off * 10) / 10, track: tt.filter(t => t === 'track').length, trees: tw.reduce((a, c) => a + c, 0), err }; toTitle(); return JSON.stringify(r); })()`);
const K4 = await CASTLE(true), K2 = await CASTLE(false);
ok(K4.W === 448 && K4.kind === 'castle' && K4.bx === 224 && K4.gate2 === 224 && K4.wallX.join() === '129,319' && !K4.err, `level 4 at 448: Ravenhold, its inner gate and its wall guns are in the middle (${JSON.stringify(K4)})`);
ok(K4.tanks && K4.planes, `level 4 at 448: tanks and fighters come down the forest at both sides of the castle (${K4.tanks}, ${K4.planes})`);
ok(K4.track === 24 && K4.trees === 0 && K4.off < 3, `level 4 at 448: a dirt track runs down each side, clear of trees, and the side tanks keep to it (track ${K4.track}/24, trees ${K4.trees}, off ${K4.off} px)`);
ok(K2.track === 0, `level 4 at 224: no side tracks (${K2.track})`);
ok(K2.W === 224 && K2.kind === 'castle' && K2.bx === 112 && K2.gate2 === 112 && K2.wallX.join() === '17,207' && !K2.err, `level 4 at 224 is as it was (${JSON.stringify(K2)})`);

// ---------- 6e. level 5: the train boss's gorge in the middle of the wide world ----------
/* the gorge's columns (the plan's, the tunnels', the boss trains' tracks, the supply trains' outer tracks) are the 224 layout moved by 112 at 448, mountains either side of the plan's strip; at 224 nothing moves and the plan has no moved columns */
const GORGE5 = wide => J(`(() => { ${wide ? 'vfSetup();' : ''} startEnigma(5, false); const S = run.sortie, P = S.plan; spawnBoss(); const b = world.enemies.find(e => e.type === 'boss'); let err = null;
    try { for (let i = 0; i < 600; i++) { if (app.state !== 'play') break; player.inv = 999; run.lives = 9; update(); } render(); } catch (e) { err = e.message; }
    const row = P.gorge.y0 + 200, sideH = [8, P.W - 9].map(x => Math.round(P.hgt[row * P.W + x]));
    const r = { W, planW: P.W, gz: !!P.gz, mid: P.gz ? P.gz.mid : CityGen.GZ.mid, tunnels: P.tunnels.filter(t => t.y === P.gorge.y0).map(t => t.x), kind: b && b.kind, bx: b && b.x, trains: b && b.trains ? b.trains.map(t => t.x) : null, sideH, err }; toTitle(); return JSON.stringify(r); })()`);
const G4 = await GORGE5(true), G2 = await GORGE5(false);
ok(G4.W === 448 && G4.planW === 448 && G4.gz && G4.mid === 224 && G4.tunnels.join() === '148,180,268,300' && G4.kind === 'train' && G4.bx === 224 && G4.trains.join() === '180,268' && G4.sideH.every(h => h > 60) && !G4.err, `level 5 at 448: the gorge, its tunnels and the boss trains' tracks are in the middle, mountains either side (${JSON.stringify(G4)})`);
ok(G2.W === 224 && G2.planW === 224 && !G2.gz && G2.mid === 112 && G2.tunnels.join() === '36,68,156,188' && G2.kind === 'train' && G2.bx === 112 && G2.trains.join() === '68,156' && !G2.err, `level 5 at 224 is as it was (${JSON.stringify(G2)})`);

// ---------- 7. nothing left behind ----------
const C = await J('(() => { startEnigma(1, true); for (let i = 0; i < 120; i++) update(); render(); const r = { W, on: VF.on, planW: run.sortie.plan.W, ranked: run.ranked }; toTitle(); return JSON.stringify(r); })()');
ok(C.W === 224 && !C.on && C.planW === 224 && C.ranked, `the Campaign afterwards is 224 wide, its plan too (${JSON.stringify(C)})`);

// ---------- 8. level 6's arena: the final airfield and the Black Fortress, centred at 448, as before at 224; the airbase to both sides ----------
const L6 = wide => J(`(() => { ${wide ? 'vfSetup();' : ''} startEnigma(6, false); for (let i = 0; i < 30; i++) update(); spawnBoss(); const b = world.enemies.find(e => e.type === 'boss'), S = run.sortie, off = secOff(), wy = -off + 300 * 40, at = x => secretType(x, wy + 60), n0 = world.enemies.length;
    for (let p = world.stageBaseP + S.len; p < world.stageBaseP + S.len + 40; p++) finalAirfield(p);
    const side = world.enemies.slice(n0).filter(e => e.type === 'parked' && e.dep !== undefined), tk = world.enemies.slice(n0).filter(e => (e.type === 'tank' || e.type === 'htank') && (e.wx < AX(0) || e.wx > AX(224)));
    const r = { W, kind: b.kind, bx: b.x, bwx: b.wx, ax: AX(112), pad: secretColor(AX(112), wy + 225).join(), hl: [at(AX(35)), at(AX(36))], side: [at(60), at(100), at(20)], planesL: side.filter(e => e.wx < AX(0)).length, planesR: side.filter(e => e.wx > AX(224)).length, tanks: tk.length, flakX: world.enemies.slice(n0).filter(e => e.type === 'flak').map(e => e.wx).sort((x, y) => x - y).filter((x, i, a) => a.indexOf(x) === i).join() };
    toTitle(); return JSON.stringify(r); })()`);
const L6w = await L6(true), L6n = await L6(false);
ok(L6w.W === 448 && L6w.kind === 'skyfort' && L6w.bx === 224 && L6w.bwx === 224 && L6w.ax === 224 && L6w.pad === '216,214,204', `level 6 at 448: the Black Fortress lands on the pad in the middle of the world, x 224 (${L6w.bx})`);
ok(L6w.hl.join() === 'apron,roof' && L6w.side.join() === 'roof,roof,apron' && L6w.flakX === '130,318', `level 6 at 448: the arena's hangar (from x 148) and gun discs (130, 318) are moved 112 px in, a hangar row on each side (${L6w.hl}, ${L6w.side}, ${L6w.flakX})`);
ok(L6w.planesL >= 8 && L6w.planesR >= 8 && L6w.tanks >= 4, `level 6 at 448: planes on the stands of both side airfields, tanks on the sides (${L6w.planesL} left, ${L6w.planesR} right, ${L6w.tanks} tanks)`);
ok(L6n.W === 224 && L6n.bx === 112 && L6n.bwx === 112 && L6n.pad === '216,214,204' && L6n.hl.join() === 'apron,roof' && L6n.side.join() === 'roof,roof,apron' && L6n.planesL + L6n.planesR === 0 && L6n.tanks === 0 && L6n.flakX === '18,206', `level 6 at 224 is as before: the fortress at x 112, the hangar from x 36, no side airbase (${JSON.stringify(L6n)})`);

// ---------- 9. the railway 80 px in from the left edge at 448, as before at 224 ----------
/* level 1's old ground: the line on every chunk from the beach to the coast, the road kept as far from it as at 224; level 2: the beach town's line and the boss ground's; levels 3 and 6: the
   generator's main line and its train run, every row of it on the track (the airbase and the forest laid beside it, not over it); a train made by the old ground's spawner runs on the line */
const RAILS = wide => J(`(() => { const out = {}; let err = null; try {
    ${wide ? 'vfSetup();' : ''} startEnigma(1, false); { const S = run.sortie, B = world.stageBaseP; const seg = t => S.segs.find(g => g.t === t), a = seg('beach_fortified').start, b = seg('coast_down').start; let ok = 0, n = 0, dmin = 1e9;
      for (let q = a; q <= b; q++) { const I = info(B + q); n++; if (I.rails.length === 1 && I.rails[0] === RAILX) ok++; for (let k = 0; k < CH; k += 8) dmin = Math.min(dmin, Math.abs(roadX(-(B + q) * CH - k) - RAILX)); }
      out.l1 = { railx: RAILX, ok, n, dmin: Math.round(dmin) };
      const tid = ++world.trainId; world.enemies.push(G('loco', RAILX, 40 - world.scroll, { train: tid, hp: 20, hh: 20, v: 0.3 })); for (let i = 0; i < 30; i++) { player.inv = 999; update(); } const lo = world.enemies.find(e => e.type === 'loco'); out.l1.loco = lo ? Math.round(lo.x) : null; }
    toTitle(); ${wide ? 'vfSetup();' : ''} startEnigma(2, false); { const S = run.sortie, P = S.plan, K = CityGen.K, B = world.stageBaseP, g = S.segs.find(q => q.t === 'beach_town'), yr = Math.round((g.start + g.n / 2) * CH), at = x => P.K[yr * P.W + x] === K.RAIL;
      out.l2 = { town: [98, 18].map(at).join(), boss: info(B + S.len + 2).rails.join() }; }
    for (const L of [3, 6]) { toTitle(); ${wide ? 'vfSetup();' : ''} startEnigma(L, false); const P = run.sortie.plan, R = P.trainRuns[0]; let on = 0, n = 0;
      for (let y = R.y0; y <= R.y1; y += 16) { n++; if (P.RM[y * P.W + R.x - 3] === 2 || P.RM[y * P.W + R.x + 3] === 2) on++; } /* (the rails' mask: it stays under level crossings and the train shed) */
      out['l' + L] = { xA: P.railway.xA, run: R.x, on, n, ab: P.airbase ? P.airbase.x0 : null, fo: P.forest ? P.forest.x0 : null, guns: P.slots.filter(q => q.kind !== 'parked' && q.y >= R.y0 && q.y <= R.y1 && Math.abs(q.x - R.x) < q.r + 11).length }; }
    toTitle(); } catch (e) { err = e.message; } out.err = err; out.W = W; return JSON.stringify(out); })()`);
const RW = await RAILS(true), RN = await RAILS(false);
ok(!RW.err && RW.l1.railx === 98 && RW.l1.ok === RW.l1.n && RW.l1.dmin >= 20 && RW.l1.loco === 98, `level 1 at 448: the old line at x 98 on every chunk from the beach to the coast, the road kept clear of it, a train on it (${JSON.stringify(RW.l1)}${RW.err ? ' ' + RW.err : ''})`);
ok(!RW.err && RW.l2.town === 'true,false' && RW.l2.boss === '98', `level 2 at 448: the beach town's line and the boss ground's at x 98 (${JSON.stringify(RW.l2)})`);
ok(!RW.err && [RW.l3, RW.l6].every(r => r.xA === 98 && r.run === 98 && r.on === r.n && r.guns === 0) && RW.l3.ab >= 107, `levels 3 and 6 at 448: the main line and its train run at x 98, its rails on every row, no gun slot beside it (level 3's airbase beside it from x ${RW.l3.ab}) (${JSON.stringify([RW.l3, RW.l6])})`);
ok(!RN.err && RN.W === 224 && RN.l1.railx === 18 && RN.l1.ok === RN.l1.n && RN.l1.loco === 18 && RN.l2.town === 'false,true' && RN.l2.boss === '18' && RN.l3.xA === 18 && RN.l6.xA === 18 && RN.l3.ab === 27, `at 224 every line is at x 18 as before (${JSON.stringify(RN)})`);

await browser.close();
console.log(bad ? `${bad} Vogelfrei check(s) failed, ${passed} passed.` : `Vogelfrei checks pass (${passed}).`);
process.exit(bad ? 1 : 0);
