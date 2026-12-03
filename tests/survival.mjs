// Survival (Settings > Survival): Enigma level 1 for five minutes with HP, medals as XP and level-up cards.
// Needs Node and Playwright; serve the folder first (python3 -m http.server 8000).
//   node tests/survival.mjs             prints only failures and the number of checks that passed
//   node tests/survival.mjs --verbose   also every check that passes, with what it measured
// Checks:
//   1. the entry: Settings > Survival at the title only; the width button toggles 448 <-> 224 and settings.svWide.
//   2. Play at 448: run.survival (HP 100, level 1), the wide world, level 1, unranked, no lives, one player, the screen still 224.
//   3. a bullet hit costs HP and does not kill: invulnerable for a while, the weapon level and the Talons stay.
//   4. HP at 0 is game over with no continue, and the mode's record keeps a lost run.
//   5. XP: medals fill the bar, the level-up dialog opens with 3 buttons (enabled after ~400 ms), the game waits under it, a click applies a card.
//   6. squadrons: a whole wave shot down drops one medal per plane and counts; a partly destroyed wave drops none.
//   7. the repair kit heals, never above the maximum.
//   8. the laser: holding still does not charge the ship; a full meter and C fire the beam; a half meter does nothing.
//   9. flying 3,000 steps immortal: no error, air enemies appear.
//  10. resume: the saved run comes back in the wide world with the same HP, level and clock.
//  11. the clock: the boss comes at about 5:00.
//  12. the 224 option: W 224, no wide camera.
//  13. nothing left behind: after the title run.survival is null, W 224; a Campaign afterwards has no Survival and a hit kills.
import { chromium } from 'playwright';
const PAGE = process.env.STARFALL_URL || 'http://localhost:8000/';
const verbose = process.argv.includes('--verbose');
let bad = 0, passed = 0;
const ok = (cond, msg) => { if (cond) { passed++; if (verbose) console.log('ok   ' + msg); } else { bad++; console.error('FAIL ' + msg); } return cond; };
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 400, height: 760 } });
await page.route(/workers\.dev/, r => r.abort());
page.on('pageerror', e => { bad++; console.error('page error:', e.message); });
await page.addInitScript(() => { if (!sessionStorage.getItem('sv-init')) { sessionStorage.setItem('sv-init', '1'); localStorage.clear(); } });
await page.goto(PAGE);
const boot = () => page.waitForFunction(() => typeof window.__sf === 'function' && window.__sf('!app.booting'), null, { polling: 100, timeout: 60000 });
await boot();
const peek = code => page.evaluate(c => window.__sf(c), code);
const J = async code => JSON.parse(await peek(code));
/* n steps of the simulation, the ship immortal and Survival's HP topped up */
const STEP = n => `(() => { for (let i = 0; i < ${n}; i++) { if (app.state !== 'play') break; if (player) { player.inv = 999; run.lives = 0; if (run.survival) run.survival.hp = run.survival.max; } update(); } render(); return 0; })()`;
/* steps until the ship can be steered (it starts from the carrier) */
const READY = `(() => { for (let i = 0; i < 1500 && !canSteer(); i++) { if (player) player.inv = 999; update(); } return canSteer(); })()`;
const openSettings = async () => { await page.click('#menuBtn'); await page.waitForTimeout(200); await page.click('#pmSettings'); await page.waitForTimeout(200); };

// ---------- 1. the entry ----------
await openSettings();
ok(await page.isVisible('#sSurvRow'), 'Settings shows the Survival row at the title');
const w0 = await page.textContent('#sSurvW');
await page.click('#sSurvW');
const w1 = await page.textContent('#sSurvW'), sw1 = await peek('settings.svWide');
await page.click('#sSurvW');
const w2 = await page.textContent('#sSurvW'), sw2 = await peek('settings.svWide');
ok(w0 === '448' && w1 === '224' && sw1 === false && w2 === '448' && sw2 !== false, `the width button toggles 448 <-> 224 and settings.svWide (${w0}, ${w1}/${sw1}, ${w2}/${sw2})`);

// ---------- 2. Play at 448 ----------
await page.click('#sSurv'); await page.waitForTimeout(300);
const S = await J(`JSON.stringify({ s: !!run.survival, hp: run.survival.hp, max: run.survival.max, lv: run.survival.lv, W, on: VF.on, level: run.sortie && run.sortie.level, ranked: run.ranked, lives: run.lives, p2: !!p2, cvw: cv.width, state: app.state, panel: setPanel.classList.contains('open') })`);
ok(S.s && S.hp === 100 && S.max === 100 && S.lv === 1 && S.state === 'play' && !S.panel, `Play starts Survival: HP 100/100, level 1 (${JSON.stringify(S)})`);
ok(S.W === 448 && S.on && S.level === 1 && !S.ranked && S.lives === 0 && !S.p2 && S.cvw === 224, `it flies level 1 in the 448 world, unranked, 0 lives, one player, the canvas 224 (${JSON.stringify(S)})`);
await peek('(openSettings(), syncSettingsUI(), 0)');
ok(!(await page.isVisible('#sSurvRow')), 'in flight Settings does not offer Survival');
await peek("(setPanel.classList.remove('open'), app.paused = false, app.resumeT = 0, 0)");

// ---------- 3. a hit costs HP ----------
ok(await peek(READY), 'the ship can be steered after the start');
const H = await J(`(() => { const p = player, s = run.survival; p.lvl = 3; p.drones = 2; p.inv = 0; p.dead = 0; const hp0 = s.hp, lvl0 = p.lvl;
  world.ebul.push({ x: p.x, y: p.y, vx: 0, vy: 0, r: 2, kind: 's' }); update();
  return JSON.stringify({ hp0, hp: s.hp, dead: p.dead, inv: p.inv, lvl: p.lvl, lvl0, drones: p.drones, hits: s.tele.hits, medalMul: run.medalMul, state: app.state }); })()`);
ok(H.hp < H.hp0 && H.hp > 0 && H.dead === 0 && H.state === 'play' && H.hits === 1, `a bullet hit costs HP and does not kill (HP ${H.hp0} -> ${H.hp}, dead ${H.dead})`);
ok(H.inv > 0 && H.lvl === H.lvl0 && H.drones === 2 && H.medalMul === 1, `after the hit: invulnerable ${H.inv} frames, weapon level ${H.lvl}, Talons ${H.drones}, medal chain broken`);

// ---------- 4. HP 0 is game over ----------
const G = await J(`(() => { const p = player, s = run.survival; s.hp = 1; p.inv = 0; p.dead = 0; world.ebul.push({ x: p.x, y: p.y, vx: 0, vy: 0, r: 2, kind: 's' });
  for (let i = 0; i < 900 && app.state === 'play'; i++) update();
  const rec = JSON.parse(localStorage.getItem('feuervogel-survival') || 'null');
  return JSON.stringify({ state: app.state, cont: app.cont, maxCont: maxCont(), lives: run.lives, rec }); })()`);
ok(G.state === 'over' && !(G.cont > 0) && G.maxCont === 0 && G.lives === 0, `HP 0 leads to game over with no continue (${G.state}, cont ${G.cont}, maxCont ${G.maxCont})`);
ok(G.rec && G.rec.runs === 1 && G.rec.wins === 0 && G.rec.last && G.rec.last.won === false && G.rec.last.w === 448, `the record holds one lost run (${JSON.stringify(G.rec && { runs: G.rec.runs, wins: G.rec.wins, w: G.rec.last && G.rec.last.w, t: G.rec.last && G.rec.last.t })})`);
await peek('(toTitle(), 0)');

// ---------- 5. XP and the level-up cards ----------
await peek('(startSurvival(), 0)'); await peek(READY);
const X0 = await J(`(() => { const s = run.survival; s.cd = 1e9; const need = s.need; for (let i = 0; i < need - 1; i++) svMedal(); const before = { pick: !!s.pick, xp: s.xp, lv: s.lv };
  svMedal(); return JSON.stringify({ need, before, pick: s.pick, lv: s.lv, xp: s.xp, need2: s.need }); })()`);
ok(!X0.before.pick && X0.pick && X0.pick.length === 3 && X0.lv === 2 && X0.need2 > X0.need, `${X0.need} medals fill the bar: level 2, 3 cards offered (${JSON.stringify(X0.pick)}), next level needs ${X0.need2}`);
await peek('(update(), 0)');
const D0 = await J(`JSON.stringify({ open: document.getElementById('svAsk').classList.contains('open'), n: document.querySelectorAll('#svCards button').length, dis: [...document.querySelectorAll('#svCards button')].map(b => b.disabled) })`);
ok(D0.open && D0.n === 3 && D0.dis.every(Boolean), `update() opens the dialog with 3 buttons, disabled at first (${JSON.stringify(D0)})`);
await page.waitForTimeout(550);
const D1 = await J(`JSON.stringify({ dis: [...document.querySelectorAll('#svCards button')].map(b => b.disabled) })`);
ok(D1.dis.length === 3 && D1.dis.every(d => !d), 'after about 500 ms all 3 buttons are enabled');
const T = await J(`(() => { const s = run.survival, t0 = s.t, gf0 = gf; for (let i = 0; i < 60; i++) update(); return JSON.stringify({ t0, t1: s.t, pick: !!s.pick }); })()`);
ok(T.t0 === T.t1 && T.pick, `the clock stands while the dialog is open (t ${T.t0} -> ${T.t1})`);
const first = await J('JSON.stringify(run.survival.pick[0])');
await page.click('#svCards button:nth-child(1)');
await page.waitForTimeout(100);
const C = await J(`(() => { const s = run.survival; return JSON.stringify({ open: document.getElementById('svAsk').classList.contains('open'), pick: s.pick, picks: s.tele.picks, cards: s.cards }); })()`);
ok(!C.open && C.pick === null && C.picks.length === 1 && C.picks[0] === first && C.cards[first] === 1, `a click applies the first card (${first}), records it in tele.picks and closes the dialog (${JSON.stringify(C)})`);
const R = await J(`(() => { const s = run.survival, t0 = s.t; for (let i = 0; i < 60; i++) { player.inv = 999; update(); } return JSON.stringify({ t0, t1: s.t }); })()`);
ok(R.t1 >= R.t0 + 55, `the game runs on after the pick (t ${R.t0} -> ${R.t1})`);

// ---------- 6. squadrons ----------
const Q = await J(`(() => { const s = run.survival; s.cd = 1e9; player.inv = 999;
  const clean = () => { for (const e of world.enemies) if (!e.ground && e.type !== 'boss') e.dead = true; world.items = world.items.filter(i => i.kind !== 'M'); world.later.length = 0; };
  const planes = id => world.enemies.filter(e => e.sq === id && !e.dead);
  const make = () => { clean(); svWave('dive', 2); const id = s.sqN; for (let i = 0; i < 200 && !world.later.every(l => l.t > 0 ? false : true) && world.later.length; i++) update(); for (let i = 0; i < 400 && world.later.length; i++) { player.inv = 999; update(); } return id; };
  const out = {};
  let id = make(); let ps = planes(id); out.n = ps.length; out.reg = !!s.sqs[id]; out.need = s.sqs[id] && s.sqs[id].need; const sq0 = s.tele.sq; const m0 = world.items.filter(i => i.kind === 'M').length;
  for (const e of ps) kill(e);
  out.med = world.items.filter(i => i.kind === 'M').length - m0; out.sq = s.tele.sq - sq0; out.gone = !s.sqs[id];
  id = make(); ps = planes(id); out.n2 = ps.length; const sq1 = s.tele.sq, m1 = world.items.filter(i => i.kind === 'M').length;
  for (let i = 0; i < ps.length - 1; i++) kill(ps[i]);
  out.med2 = world.items.filter(i => i.kind === 'M').length - m1; out.sq2 = s.tele.sq - sq1;
  id = make(); ps = planes(id); const one = ps[0]; const m3 = world.items.filter(i => i.kind === 'M').length; if (one) { s.sqs[id] = null; delete s.sqs[id]; kill(one); } out.med3 = world.items.filter(i => i.kind === 'M').length - m3;
  clean(); return JSON.stringify(out); })()`);
ok(Q.n >= 3 && Q.reg && Q.need === Q.n, `svWave('dive', 2) makes a squadron of ${Q.n} planes, registered (need ${Q.need})`);
ok(Q.med === Q.n && Q.sq === 1 && Q.gone, `a whole squadron shot down drops ${Q.med} medals (one per plane) and tele.sq +${Q.sq}`);
ok(Q.n2 >= 3 && Q.med2 === 0 && Q.sq2 === 0, `a wave of ${Q.n2} with all but one shot down drops no squadron medals (${Q.med2}) and does not count (${Q.sq2})`);
ok(Q.med3 === 0, `a lone plane outside a registered squadron drops none (${Q.med3})`);

// ---------- 7. the repair kit ----------
const K = await J(`(() => { const s = run.survival, p = player; s.cd = 1e9; p.inv = 999; world.items = world.items.filter(i => i.kind !== 'M' && i.kind !== 'R'); s.hp = 40; const k0 = s.tele.kits;
  svDropKit(p.x, p.y); for (let i = 0; i < 30; i++) { p.inv = 999; update(); } const a = s.hp;
  s.hp = s.max - 5; svDropKit(p.x, p.y); for (let i = 0; i < 30; i++) { p.inv = 999; update(); } const b = s.hp;
  return JSON.stringify({ a, b, max: s.max, kits: s.tele.kits - k0, left: world.items.filter(i => i.kind === 'R').length }); })()`);
ok(K.a >= 40 + 25 - 2 && K.a <= 65 + 3, `a repair kit heals about 25 HP (40 -> ${K.a})`);
ok(K.b === K.max && K.kits === 2, `a kit never lifts HP above the maximum (${K.b} of ${K.max}, ${K.kits} kits taken)`);

// ---------- 8. the laser ----------
const Lz = await J(`(() => { const s = run.survival, p = player; s.cd = 1e9; s.laser = 0; beam = null; overheatT = 0; for (const k in keys) keys[k] = false; let ch = 0;
  for (let i = 0; i < 240; i++) { p.inv = 999; update(); ch = Math.max(ch, p.charge); } return JSON.stringify({ charge: ch, laser: s.laser }); })()`);
ok(Lz.charge === 0 && Lz.laser > 0, `holding still leaves player.charge at 0 while the meter fills (${Lz.laser.toFixed(1)}%)`);
await peek('(run.survival.laser = 50, beam = null, 0)');
await page.keyboard.press('c'); await page.waitForTimeout(50);
const L50 = await J('JSON.stringify({ beam: !!beam, laser: run.survival.laser })');
ok(!L50.beam && L50.laser >= 50 && L50.laser < 52, `C at 50% does nothing (beam ${L50.beam}, meter ${L50.laser.toFixed(1)}: the live loop adds a little)`);
await peek('(run.survival.laser = 100, 0)');
await page.keyboard.press('c'); await page.waitForTimeout(50);
const L100 = await J('JSON.stringify({ beam: !!beam, laser: run.survival.laser, n: run.survival.tele.lasers })');
ok(L100.beam && L100.laser < 3 && L100.n === 1, `C at 100% fires the beam and empties the meter (beam ${L100.beam}, meter ${L100.laser.toFixed(1)}, lasers ${L100.n})`);
await peek('(beam = null, 0)');

// ---------- 9. flying ----------
await peek('(startSurvival(), 0)');
const F = await J(`(() => { let seen = 0, max = 0, err = null; try { for (let i = 0; i < 3000; i++) { if (app.state !== 'play') break; player.inv = 999; run.survival.hp = run.survival.max; update(); const n = svAirUp(); if (n > max) max = n; if (n > 0) seen++; if (run.survival.pick) svChoose(0); } } catch (e) { err = String(e && e.stack || e); }
  render(); return JSON.stringify({ err, state: app.state, t: run.survival.t, seen, max, errLog: localStorage.getItem('starfall-lasterror') }); })()`);
ok(!F.err && F.state === 'play' && F.t > 2500, `3,000 steps flown without an error (t ${F.t}, state ${F.state}${F.err ? ', ' + F.err : ''})`);
ok(F.seen > 100 && F.max >= 3, `air enemies appear (up to ${F.max} at once, present in ${F.seen} steps)`);

// ---------- 10. resume ----------
const B = await J(`(() => { const s = run.survival; s.hp = 63; s.lv = 4; s.max = 120; snapNow(); saveResume(); return JSON.stringify({ hp: s.hp, lv: s.lv, t: s.t, surv: (JSON.parse(localStorage.getItem('starfall-resume')) || {}).surv }); })()`);
ok(B.surv === 1, `saveResume marks the run as Survival (surv ${B.surv})`);
await page.reload(); await boot();
const RS = await J(`(() => { const r = loadResume(); if (!r) return JSON.stringify({ none: true }); resumeRun(r); const s = run.survival; return JSON.stringify({ s: !!s, hp: s && s.hp, lv: s && s.lv, t: s && s.t, max: s && s.max, W, on: VF.on, level: run.sortie && run.sortie.level, state: app.state }); })()`);
ok(RS.s && RS.hp === B.hp && RS.lv === B.lv && Math.abs(RS.t - B.t) <= 30 && RS.max === 120, `the resumed run has the same HP ${RS.hp}/${RS.max}, level ${RS.lv}, clock ${RS.t} (saved ${B.hp}, ${B.lv}, ${B.t})`);
ok(RS.W === 448 && RS.on && RS.level === 1, `it comes back in the wide world, level 1 (W ${RS.W})`);
await peek("(app.paused = false, app.resumeT = 0, 0)");
await peek(STEP(120));

// ---------- 11. the clock ----------
await peek('(startSurvival(), 0)');
let boss = null;
for (let k = 0; k < 400 && !boss; k++) {
  const r = await J(`(() => { for (let i = 0; i < 300; i++) { if (app.state !== 'play') break; player.inv = 999; run.survival.hp = run.survival.max; if (run.survival.pick) svChoose(0); if (world.bossSpawned) break; update(); }
    return JSON.stringify({ state: app.state, boss: !!world.bossSpawned, t: run.survival.t }); })()`);
  if (r.state !== 'play') { ok(false, 'the run ended before the boss: ' + JSON.stringify(r)); break; }
  if (r.boss) boss = r;
}
ok(boss && boss.t / 60 >= 280 && boss.t / 60 <= 320, `the boss comes at about 5:00 (${boss ? (boss.t / 60).toFixed(1) : '?'} s of the run clock)`);

// ---------- 12. the 224 option ----------
await peek('(toTitle(), settings.svWide = false, startSurvival(), 0)');
const N = await J(`JSON.stringify({ s: !!run.survival, W, on: VF.on, level: run.sortie && run.sortie.level, cvw: cv.width })`);
ok(N.s && N.W === 224 && !N.on && N.level === 1 && N.cvw === 224, `svWide false starts at W 224 without the wide camera (${JSON.stringify(N)})`);
await peek(STEP(300));
ok((await J('JSON.stringify(app.state)')) === 'play', 'the 224 run flies');
await peek('(settings.svWide = true, 0)');

// ---------- 13. nothing left behind ----------
await peek('(startSurvival(), 0)'); await peek(STEP(60));
const E = await J(`(() => { toTitle(); const o = { surv: run.survival, W, on: VF.on, open: document.getElementById('svAsk').classList.contains('open') };
  startEnigma(1, false); for (let i = 0; i < 1500 && !canSteer(); i++) { player.inv = 999; update(); }
  o.surv2 = run.survival; o.W2 = W; player.inv = 0; player.dead = 0; world.ebul.push({ x: player.x, y: player.y, vx: 0, vy: 0, r: 2, kind: 's' }); update(); o.dead = player.dead; toTitle();
  return JSON.stringify(o); })()`);
ok(E.surv === null && E.W === 224 && !E.on && !E.open, `after the title: run.survival null, W ${E.W}, no wide camera, no dialog`);
ok(E.surv2 === null && E.W2 === 224 && E.dead > 0, `a Campaign afterwards has no Survival and a hit kills (dead ${E.dead})`);

await browser.close();
console.log(bad ? `${bad} Survival check(s) failed, ${passed} passed.` : `Survival checks pass (${passed}).`);
process.exit(bad ? 1 : 0);
