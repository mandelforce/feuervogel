// Survival (Settings > Survival): Enigma level 1 for three minutes with HP, medals as XP and level-up cards.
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
//  11. the clock: the boss comes at about 3:00.
//  12. the 224 option: W 224, no wide camera.
//  v0.7: medal XP by kind, at most 3 medals a squadron, elite/Wing/boss medals, hits rising with the clock, a boss's doubled health and its escort.
//  v0.9: the guns' level tables: range, fire rate and spread by level, the Lance's pierce, the Seekers turning to planes below, the Arc's aura and stun, the card lines, the super forms unchanged;
//        the new guns: the Heckschütze (fires only behind and beside the ship, more barrels, the bounce) and the Flak (no burst up close, bursts by planes, air only, clouds).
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
const T = await J(`(() => { const s = run.survival, t0 = s.t, x0 = player.x, y0 = player.y; keys.ArrowLeft = true; for (let i = 0; i < 60; i++) update(); keys.ArrowLeft = false; return JSON.stringify({ t0, t1: s.t, pick: !!s.pick, moved: player.x !== x0 || player.y !== y0, inv: player.inv > 0, slow: document.getElementById('svAsk').classList.contains('slow') }); })()`);
ok(T.t1 - T.t0 === 15 && T.pick && !T.moved && T.inv && T.slow, `v0.6: behind the cards the world runs at a quarter (t ${T.t0} -> ${T.t1} in 60 steps), the ship holds still and can't be hit, the veil is light (${JSON.stringify(T)})`);
const first = await J('JSON.stringify(run.survival.pick[0])');
await page.click('#svCards button:nth-child(1)');
await page.waitForTimeout(100);
const C = await J(`(() => { const s = run.survival; return JSON.stringify({ open: document.getElementById('svAsk').classList.contains('open'), pick: s.pick, picks: s.tele.picks, cards: s.cards, guns: s.guns.map(g => g.w + g.L).join() }); })()`);
ok(!C.open && C.pick === null && C.picks.length === 1 && C.picks[0] === first && (first[0] === 'g' ? C.guns !== 'S1' : C.cards[first] === 1), `a click applies the first card (${first}), records it in tele.picks and closes the dialog (${JSON.stringify(C)})`);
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
ok(Q.med === Math.min(3, Q.n) && Q.sq === 1 && Q.gone, `a whole squadron of ${Q.n} shot down drops ${Q.med} medals (one per plane, at most 3) and tele.sq +${Q.sq}`);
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
const B = await J(`(() => { const s = run.survival; s.hp = 63; s.lv = 4; s.max = 120; s.guns = [{ w: 'S', L: 4, evo: false }, { w: 'H', L: 2, evo: false }]; s.cards = { dmg: 2 }; snapNow(); saveResume(); return JSON.stringify({ hp: s.hp, lv: s.lv, t: s.t, surv: (JSON.parse(localStorage.getItem('starfall-resume')) || {}).surv }); })()`);
ok(B.surv === 1, `saveResume marks the run as Survival (surv ${B.surv})`);
await page.reload(); await boot();
const RS = await J(`(() => { const r = loadResume(); if (!r) return JSON.stringify({ none: true }); resumeRun(r); const s = run.survival; return JSON.stringify({ s: !!s, hp: s && s.hp, lv: s && s.lv, t: s && s.t, max: s && s.max, guns: s && JSON.stringify(s.guns.map(g => ({ w: g.w, L: g.L, evo: g.evo }))), cards: s && JSON.stringify(s.cards), W, on: VF.on, level: run.sortie && run.sortie.level, state: app.state }); })()`);
ok(RS.s && RS.hp === B.hp && RS.lv === B.lv && Math.abs(RS.t - B.t) <= 30 && RS.max === 120, `the resumed run has the same HP ${RS.hp}/${RS.max}, level ${RS.lv}, clock ${RS.t} (saved ${B.hp}, ${B.lv}, ${B.t})`);
ok(RS.guns === JSON.stringify([{ w: 'S', L: 4, evo: false }, { w: 'H', L: 2, evo: false }]) && RS.cards === JSON.stringify({ dmg: 2 }), `the resumed run keeps its guns and cards (${RS.guns}, ${RS.cards})`);
ok(RS.W === 448 && RS.on && RS.level === 1, `it comes back in the wide world, level 1 (W ${RS.W})`);
await peek("(app.paused = false, app.resumeT = 0, 0)");
await peek(STEP(120));

// ---------- 11. the clock ----------
await peek('(startSurvival(), 0)');
let boss = null;
for (let k = 0; k < 400 && !boss; k++) {
  const r = await J(`(() => { for (let i = 0; i < 300; i++) { if (app.state !== 'play') break; player.inv = 999; run.survival.hp = run.survival.max; if (run.survival.pick) svChoose(0); if (run.survival.crate) svCrateClose(); if (world.bossSpawned) break; update(); }
    return JSON.stringify({ state: app.state, boss: !!world.bossSpawned, t: run.survival.t }); })()`);
  if (r.state !== 'play') { ok(false, 'the run ended before the boss: ' + JSON.stringify(r)); break; }
  if (r.boss) boss = r;
}
ok(boss && boss.t / 60 >= 170 && boss.t / 60 <= 200, `the boss comes at about 3:00 (${boss ? (boss.t / 60).toFixed(1) : '?'} s of the run clock)`);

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

// ---------- 14. v0.2: guns, cards, evolution ----------
await peek('(toTitle(), startSurvival(), 0)'); await peek(READY);
const G0 = await J(`JSON.stringify({ guns: run.survival.guns, lvl: player.lvl, wpn: player.wpn, lvN: run.survival.lvN, evos: run.survival.evos })`);
ok(G0.guns.length === 1 && G0.guns[0].w === 'S' && G0.guns[0].L === 1 && !G0.guns[0].evo && G0.lvl === 1 && G0.wpn === 'S' && G0.lvN === 1, `the ship starts at Scatter level 1 with one gun (${JSON.stringify(G0)})`);
const GA = await J(`(() => { const s = run.survival; svApply('g:H'); const a = JSON.stringify(s.guns); svApply('g:S'); const b = s.guns[0].L; svApply('g:H'); const c = s.guns[1].L;
  svApply('g:L'); const n3 = s.guns.length; svApply('g:A'); const n4 = s.guns.length; const hasA = s.guns.some(g => g.w === 'A'); return JSON.stringify({ a, b, c, n3, n4, hasA }); })()`);
ok(JSON.parse(GA.a).length === 2 && JSON.parse(GA.a)[1].w === 'H' && JSON.parse(GA.a)[1].L === 1, `a gun card adds a gun at level 1 (${GA.a})`);
ok(GA.b === 2 && GA.c === 2, `a gun card for a carried gun levels it (S ${GA.b}, H ${GA.c})`);
ok(GA.n3 === 3 && GA.n4 === 3 && !GA.hasA, `at most 3 guns: a 4th gun card adds nothing (${GA.n4} guns, Arc ${GA.hasA})`);
const OF = await J(`(() => { const s = run.survival; let noGun = 0, bad = 0; for (let i = 0; i < 200; i++) { const o = svOffer(); if (!o || o.length !== 3 || new Set(o).size !== 3) bad++; else if (!o.some(k => k[0] === 'g')) noGun++; } return JSON.stringify({ noGun, bad, ok: svCardsOK().map(c => c[0]).filter(k => k[0] === 'g') }); })()`);
ok(OF.noGun === 0 && OF.bad === 0, `200 offers: always 3 distinct cards, always a gun card among them (${OF.noGun} without, ${OF.bad} malformed)`);
ok(OF.ok.every(k => ['g:S', 'g:L', 'g:H'].includes(k)) && !OF.ok.includes('g:A'), `with 3 guns only those 3 are offered (${OF.ok.join(',')})`);
const GM = await J(`(() => { const s = run.survival; for (let i = 0; i < 30; i++) svApply('g:S'); return JSON.stringify({ L: s.guns[0].L, evo: s.guns[0].evo, evos: s.evos, offer: svCardsOK().map(c => c[0]).includes('g:S') }); })()`);
ok(GM.L === 10 && !GM.evo && GM.evos.length === 0 && !GM.offer, `a gun stops at level 10 and is no longer offered; no evolution without its partner (${JSON.stringify(GM)})`);
const EV = await J(`(() => { const s = run.survival; for (let i = 0; i < 30; i++) svApply('g:H'); const o = { hs: s.guns.map(g => [g.w, g.L, g.evo]), evos: s.evos.slice() };
  for (let i = 0; i < 5; i++) svFire(); o.shots = world.shots.length; o.offer = svCardsOK().map(c => c[0]).filter(k => k[0] === 'g'); return JSON.stringify(o); })()`);
ok(EV.hs[0][2] === true && EV.hs[1][2] === true && EV.evos.length === 1 && EV.evos[0] === 'HORNISSE', `Scatter and Hornet at level 10 both evolve into HORNISSE (${JSON.stringify(EV.hs)}, ${EV.evos})`);
ok(!EV.offer.includes('g:S') && !EV.offer.includes('g:H'), `evolved guns are no longer offered (${EV.offer})`);
const EV2 = await J(`(() => { const s = run.survival; s.guns = [{ w: 'L', L: 10, evo: false }, { w: 'A', L: 9, evo: false }]; s.evos = []; svApply('g:A'); return JSON.stringify({ evo: s.guns.map(g => g.evo), evos: s.evos }); })()`);
ok(EV2.evo.every(Boolean) && EV2.evos.length === 1 && EV2.evos[0] === 'GEWITTER', `Laser and Arc at level 10 evolve into GEWITTER (${JSON.stringify(EV2)})`);
const EV3 = await J(`(() => { const s = run.survival; s.guns = [{ w: 'S', L: 10, evo: false }, { w: 'L', L: 10, evo: false }]; s.evos = []; svApply('g:S'); return JSON.stringify({ evo: s.guns.map(g => g.evo), evos: s.evos }); })()`);
ok(EV3.evo.every(e => !e) && EV3.evos.length === 0, `two level-10 guns that are not partners do not evolve (${JSON.stringify(EV3)})`);

// ---------- 15. v0.2: enemy health ----------
const HK = await J(`(() => { const s = run.survival; const k = []; for (const T of [0, 1800, 3600, 18000, 36000]) { s.T = T; k.push(svHpK()); } s.T = 0; return JSON.stringify(k); })()`);
ok(HK[0] === 1 && Math.abs(HK[2] - 1.145) < 0.001 && Math.abs(HK[3] - 2.225) < 0.001 && Math.abs(HK[4] - 4.7) < 0.001, `svHpK is 1 at 0:00, 1.145 at 1:00, 2.225 at 5:00, 4.7 at 10:00 (${HK.map(x => x.toFixed(3))})`);
const EH = await J(`(() => { const s = run.survival; const mk = () => E('heavy', { x: 100, y: 50 });
  s.T = 0; const a = mk().hp; s.T = 18000; const b = mk().hp; const bs = E('pod', { x: 100, y: 50 }).hp; const bb = bs;
  const sv = run.survival; run.survival = null; const c = mk().hp; const pod0 = E('pod', { x: 100, y: 50 }).hp; run.survival = sv; s.T = 0;
  return JSON.stringify({ a, b, c, bs, pod0 }); })()`);
ok(EH.a === EH.c && Math.abs(EH.b / EH.c - 2.225) < 0.001, `an enemy made in Survival at 5:00 has 2.225x the health (${EH.c} -> ${EH.b}); at 0:00 the same as outside (${EH.a})`);
ok(EH.bs === EH.pod0, `a weapon pod is not scaled (${EH.bs} vs ${EH.pod0})`);

// ---------- 16. v0.2: damage numbers ----------
await peek('(startSurvival(), 0)'); await peek(READY);
const DN = await J(`(() => { const s = run.survival; s.cd = 1e9; player.inv = 999; SVN.length = 0; const e = E('heavy', { x: player.x, y: player.y - 60 }); world.enemies.push(e); const hp0 = e.hp;
  damage(e, 2); const n1 = SVN.length, v1 = SVN[0] && SVN[0].v; damage(e, 1); const n2 = SVN.length, v2 = SVN[0] && SVN[0].v; e.dead = true; return JSON.stringify({ hp0, hp: e.hp, n1, v1, n2, v2, low: !!lowFX }); })()`);
ok(DN.hp < DN.hp0 && (DN.low || (DN.n1 === 1 && DN.v1 > 0)), `hitting an enemy makes a damage number (${DN.n1}, value ${DN.v1}, hp ${DN.hp0} -> ${DN.hp}${DN.low ? ', lowFX' : ''})`);
ok(DN.low || (DN.n2 === 1 && DN.v2 > DN.v1), `a second hit on the same enemy adds to its number instead of a new one (${DN.n2} number, ${DN.v1} -> ${DN.v2})`);
const DC = await J(`(() => { const s = run.survival; SVN.length = 0; const e = E('heavy', { x: 100, y: 50 }); world.enemies.push(e); const a = e.hp; damage(e, 1); const h1 = a - e.hp; s.dmg = 2; const b = e.hp; damage(e, 1); const h2 = b - e.hp; s.dmg = 1; e.dead = true; return JSON.stringify({ h1, h2 }); })()`);
ok(Math.abs(DC.h2 / DC.h1 - 2) < 0.01, `the Firepower factor multiplies damage (${DC.h1} -> ${DC.h2} at x2)`);

// ---------- 17. v0.2: the supply crate ----------
const CR = await J(`(() => { const s = run.survival; s.cd = 1e9; player.inv = 999; s.guns = [{ w: 'S', L: 1, evo: false }]; s.cards = {}; const n = svCrateRoll(); const rolls = [1, 3, 5].includes(n);
  const lv0 = s.guns[0].L, c0 = Object.keys(s.cards).length; svCrateOpen(3); const o = { rolls, crate: s.crate && s.crate.slice(), nOrbs: s.crate && s.crate.length, lv0, lv1: s.guns[0].L, cards: Object.keys(s.cards).length - c0, tele: s.tele.crates, orbs: s.tele.orbs };
  const t0 = s.t, gf0 = gf; for (let i = 0; i < 90; i++) update(); o.t0 = t0; o.t1 = s.t; o.held = !!s.crate; return JSON.stringify(o); })()`);
ok(CR.rolls && CR.nOrbs === 3 && CR.tele === 1 && CR.orbs === 3, `a 3-orb crate draws 3 upgrades at once (${JSON.stringify(CR.crate)}, crates ${CR.tele}, orbs ${CR.orbs})`);
ok(CR.lv1 > CR.lv0 || CR.cards > 0, `the orbs were applied immediately (Scatter ${CR.lv0} -> ${CR.lv1}, ${CR.cards} new cards)`);
ok(CR.held && CR.t0 === CR.t1, `update() waits while the crate is open (t ${CR.t0} -> ${CR.t1})`);
await page.waitForTimeout(100);
const CS = await J(`JSON.stringify({ open: document.getElementById('svAsk').classList.contains('open'), btn: !!document.getElementById('svCollect') })`);
ok(CS.open && CS.btn, `the crate dialog is up with a Collect button (${JSON.stringify(CS)})`);
const CC = await J(`(() => { const s = run.survival; svCrateClose(); const t0 = s.t; for (let i = 0; i < 60; i++) { player.inv = 999; update(); } return JSON.stringify({ crate: s.crate, open: document.getElementById('svAsk').classList.contains('open'), t0, t1: s.t }); })()`);
ok(CC.crate === null && !CC.open && CC.t1 >= CC.t0 + 55, `svCrateClose lets the game run on (t ${CC.t0} -> ${CC.t1})`);
const CF = await J(`(() => { const s = run.survival; s.guns = [{ w: 'S', L: 10, evo: false }, { w: 'L', L: 10, evo: false }, { w: 'H', L: 10, evo: false }]; s.evos = []; for (const k in SV_CARDS) s.cards[k] = SV_CARDS[k].max; const x0 = s.xp; svCrateOpen(3); return JSON.stringify({ crate: s.crate, evo: s.guns.map(g => g.evo), xp: s.xp - x0, lv: s.lv }); })()`);
ok(CF.crate === null || CF.crate.every(k => typeof k === 'string'), `a crate on an almost maxed build draws only real cards (${JSON.stringify(CF.crate)})`);
await peek('(svCrateClose(), 0)');
const BD = await J(`(() => { const s = run.survival; s.crate = null; s.crateAt = 0; const e = E('heavy', { x: 100, y: 60, kind: 'x' }); e.dying = 220; const sh = feel.shake; svBossDown(e); return JSON.stringify({ d0: e.svD0, shake: feel.shake, crateAt: s.crateAt, gf, orbs: s.bossOrbs }); })()`);
ok(BD.d0 === 220 && BD.shake >= 18 && BD.crateAt > BD.gf && BD.crateAt <= BD.gf + 150 && [2, 3, 5].includes(BD.orbs), `svBossDown sets svD0, a shake and a crate time within 2.5 s (${JSON.stringify(BD)})`);
await peek('(run.survival.crateAt = 0, 0)');
const BM = await J(`(() => { const s = run.survival; s.crateAt = 0; const n0 = world.items.filter(i => i.kind === 'C').length; const e = E('heavy', { x: 100, y: 60, kind: 'x' }); e.dying = 90; svBossDown(e); const w = E('wing', { x: 120, y: 60 }); svSqKill(w); return JSON.stringify({ crates: world.items.filter(i => i.kind === 'C').length - n0, crateAt: s.crateAt }); })()`);
ok(BM.crates === 2 && BM.crateAt === 0, `a mid-level boss (90 frames to die) and the Shadow Wing each drop a crate, no boss roulette (${JSON.stringify(BM)})`);

// ---------- 18. v0.2: level 2 ----------
await peek('(startSurvival(), 0)'); await peek(READY);
const L2 = await J(`(() => { const s = run.survival, p = player; s.guns = [{ w: 'S', L: 5, evo: false }, { w: 'H', L: 3, evo: false }]; s.max = 150; s.hp = 30; s.cards = { dmg: 1 }; s.T = 5000; s.t = 5000;
  const g0 = JSON.stringify(s.guns), lv0 = s.lv, run0 = run.survival; run.score = 777; run.bombs = 4;
  svLevelDone();
  const s2 = run.survival; return JSON.stringify({ same: s2 === run0, g0, g1: JSON.stringify(s2.guns), lvN: s2.lvN, level: run.sortie && run.sortie.level, t: s2.t, T: s2.T, hp: s2.hp, hpExp: 30 + 50, lv: s2.lv, lv0, cards: JSON.stringify(s2.cards), score: run.score, bombs: run.bombs, lives: run.lives, pl: player.lvl, wpn: player.wpn, state: app.state, lvT: s2.tele.lvT }); })()`);
ok(L2.lvN === 2 && L2.level === 2 && L2.t === 0 && L2.state === 'play', `svLevelDone starts level 2 (lvN ${L2.lvN}, level ${L2.level}, level clock ${L2.t})`);
ok(L2.same && L2.g0 === L2.g1 && L2.lv === L2.lv0 && L2.cards === '{"dmg":1}', `level 2 keeps the same run: guns ${L2.g1}, LV ${L2.lv}, cards ${L2.cards}`);
ok(L2.hp === L2.hpExp && L2.T === 5000, `HP is topped up by a third of the maximum (30 -> ${L2.hp}), the run clock goes on (${L2.T})`);
ok(L2.score === 777 && L2.bombs === 4 && L2.lives === 0 && L2.pl === 1 && L2.lvT.length === 1, `score and bombs carry over, no lives, the ship's own tier is 1 again (score ${L2.score}, bombs ${L2.bombs}, tier ${L2.pl})`);
await peek(READY); await peek(STEP(600));
const L2b = await J(`JSON.stringify({ state: app.state, t: run.survival.t, lvN: run.survival.lvN, err: localStorage.getItem('starfall-lasterror') })`);
ok(L2b.state === 'play' && L2b.t > 400 && L2b.lvN === 2, `level 2 flies 600 steps (t ${L2b.t})`);
const L3 = await J(`(() => { const s = run.survival; svLevelDone(); return JSON.stringify({ lvN: s.lvN, level: run.sortie && run.sortie.level, state: app.state, end: s.end, route: s.route }); })()`);
ok(L3.lvN === 3 && L3.level === 3 && L3.state === 'play' && !L3.end && !L3.route, `after level 2 comes level 3 (lvN ${L3.lvN}, level ${L3.level})`);
const RT = await J(`(() => { const s = run.survival, t0 = s.t; svLevelDone(); const r = JSON.stringify(s.route); update(); const held = s.t === t0; const open = document.getElementById('svAsk').classList.contains('open'), btn = document.querySelectorAll('#svCards button').length; return JSON.stringify({ r, held, open, btn, lvN: s.lvN }); })()`);
ok(RT.r === '[4,5]' && RT.held && RT.open && RT.btn === 2 && RT.lvN === 3, `after level 3 the game waits on the route choice: two routes, 4 or 5 (${JSON.stringify(RT)})`);
const R5 = await J(`(() => { const s = run.survival; s.w = 448; svRouteGo(1); return JSON.stringify({ lvN: s.lvN, level: run.sortie && run.sortie.level, route: s.route, vf: VF.on, W, open: document.getElementById('svAsk').classList.contains('open'), tr: s.tele.route }); })()`);
ok(R5.lvN === 5 && R5.level === 5 && R5.route === null && !R5.open && R5.tr === 5, `the Winter Line route starts level 5 (${JSON.stringify(R5)})`);
ok(R5.vf === true && R5.W === 448, `level 5 flies in the wide world (its ground is generated 448 wide) (VF ${R5.vf}, W ${R5.W})`);
const R5b = await J(`(() => { const s = run.survival; const k = svHpK(); s.lvN = 4; const k4 = svHpK(); s.lvN = 5; s.T = 60 * 3600; const kb = svBossK(); s.T = 3000; return JSON.stringify({ r: +(k / k4).toFixed(3), kb }); })()`);
ok(R5b.r === 1.2 && R5b.kb === 5, `the Winter Line's enemies have 20 % more health; a boss's factor stops at x5 (${JSON.stringify(R5b)})`);
await peek(READY); await peek(STEP(300));
const WF = await J(`(() => { const s = run.survival, w0 = SV_LEVEL[6].wide; SV_LEVEL[6].wide = false; svLevelDone(); const r = { vf: VF.on, W, lvN: s.lvN }; SV_LEVEL[6].wide = w0; s.lvN = 5; return JSON.stringify(r); })()`);
ok(WF.vf === false && WF.W === 224 && WF.lvN === 6, `a level marked wide: false flies at 224 inside a wide run (${JSON.stringify(WF)})`);
const L6 = await J(`(() => { const s = run.survival; svLevelDone(); return JSON.stringify({ lvN: s.lvN, level: run.sortie && run.sortie.level, vf: VF.on, err: localStorage.getItem('starfall-lasterror') }); })()`);
ok(L6.lvN === 6 && L6.level === 6 && L6.vf === true && !L6.err, `after level 5 comes level 6, back in the wide world (${JSON.stringify(L6)})`);
const LE = await J(`(() => { const s = run.survival; svLevelDone(); return JSON.stringify({ state: app.state, end: s.end, open: document.getElementById('svAsk').classList.contains('open'), rec: JSON.parse(localStorage.getItem('feuervogel-survival') || 'null') }); })()`);
ok(LE.state === 'over' && LE.end === 'won' && !LE.open && LE.rec && LE.rec.won1 === true && LE.rec.last && LE.rec.last.won === true && LE.rec.last.level === 6, `finishing level 6 ends the run as a win (no loop question), the record marks loop 1 won (${LE.state}, ${LE.end}, level ${LE.rec && LE.rec.last && LE.rec.last.level})`);
await peek('(toTitle(), 0)');

// ---------- v0.8: loop 2, its own run ----------
/* loop 2 is a run of its own from the title (Settings > Survival, the Loop button, open once loop 1 has been won): from zero (Scatter 1,
   ship level 1, 100 HP) on the Campaign's loop levels; every plane shot down fires back, enemies have 25 % more health, medals give 1 XP;
   its level 6 ends the run as a win of loop 2 */
const UI = await J(`(() => { const rec = localStorage.getItem('feuervogel-survival'), r = {}; const b = document.getElementById('sSurvL');
  localStorage.setItem('feuervogel-survival', '{}'); settings.svLoop = 1; svLoopUI(); r.lockT = b.textContent; r.lockD = b.disabled; r.lockL = settings.svLoop;
  localStorage.setItem('feuervogel-survival', rec); svLoopUI(); r.openD = b.disabled; b.click(); r.t1 = b.textContent; r.l1 = settings.svLoop; b.click(); r.t0 = b.textContent; r.l0 = settings.svLoop;
  return JSON.stringify(r); })()`);
ok(UI.lockT === 'Loop 1' && UI.lockD && UI.lockL === 0, `before loop 1 is won the Loop button is shut at Loop 1 (${JSON.stringify(UI)})`);
ok(!UI.openD && UI.t1 === 'Loop 2' && UI.l1 === 1 && UI.t0 === 'Loop 1' && UI.l0 === 0, `after a win it switches Loop 1 <-> Loop 2 and settings.svLoop (${UI.t1}/${UI.l1}, ${UI.t0}/${UI.l0})`);
await peek('(startSurvival(1), 0)');
const LP = await J(`(() => { const s = run.survival, r = { loop: s.loop, lvN: s.lvN, level: run.sortie && run.sortie.level, loops: run.loops, W, vf: VF.on, guns: s.guns.map(g => g.w + g.L).join(), lv: s.lv, hp: s.hp, state: app.state };
  const x0 = s.xp; run.medalMul = 1; s.need = 1e9; svMedal(); r.xp = +(s.xp - x0).toFixed(2);
  const lp = run.loop; r.hk = hpm(); run.loop = 0; r.hk0 = hpm(); run.loop = lp;
  for (let i = 0; i < 60; i++) { player.inv = 999; update(); }
  const b0 = world.ebul.length; for (let i = 0; i < 50; i++) svRevenge({ x: player.x, y: Math.max(20, player.y - 110), pop: 0 }); r.rev = world.ebul.length - b0;
  return JSON.stringify(r); })()`);
ok(LP.loop === 1 && LP.lvN === 1 && LP.level === 1 && LP.loops === 1 && LP.W === 448 && LP.vf && LP.guns === 'S1' && LP.lv === 1 && LP.hp === 100 && LP.state === 'play', `loop 2 starts from zero on the Campaign's loop level 1 at 448 (${JSON.stringify(LP)})`);
ok(LP.xp === 1 && LP.rev === 50 && LP.hk / LP.hk0 > 1.15 && LP.hk / LP.hk0 < 1.3, `in loop 2 a medal gives 1 XP, every plane shot down fires back, enemies have the Campaign's loop health (xp ${LP.xp}, ${LP.rev}/50, x${(LP.hk / LP.hk0).toFixed(2)})`);
const LP2 = await J(`(() => { const s = run.survival; s.lvN = 6; svLevelDone(); return JSON.stringify({ state: app.state, end: s.end, rec: JSON.parse(localStorage.getItem('feuervogel-survival') || 'null') }); })()`);
ok(LP2.state === 'over' && LP2.end === 'won' && LP2.rec.last.loop === 1 && LP2.rec.won2 === true, `loop 2's level 6 ends the run as a win of loop 2 (${JSON.stringify({ state: LP2.state, end: LP2.end, loop: LP2.rec.last.loop, won2: LP2.rec.won2 })})`);
await peek('(toTitle(), 0)');

// ---------- v0.6: feel (small freezes, the shake setting, the run summary) ----------
await peek('(startSurvival(), 0)');
const FE = await J(`(() => { const s = run.survival, r = {}; feel.hitStop = 0;
  s.sqs[77] = { need: 3, k: 2, at: gf }; const e = { x: 100, y: 100, sq: 77, type: 'fighter' }; svSqKill(e); r.sq = feel.hitStop; feel.hitStop = 0;
  svSqKill({ x: 100, y: 100, elite: 1, type: 'heavy' }); r.elite = feel.hitStop; feel.hitStop = 0;
  s.guns = [{ w: 'S', L: 10, evo: false }, { w: 'H', L: 10, evo: false }]; const ev = typeof svEvolve === 'function'; r.ev = ev;
  const k0 = settings.shake; feel.shake = 4; settings.shake = 'full'; r.kFull = shakeK(); feel.shake = 12; r.kBig = shakeK(); settings.shake = 'low'; r.kLow = shakeK(); settings.shake = 'off'; r.kOff = shakeK(); settings.shake = k0;
  svDmgW = 'S'; const t = E('heavy', { x: 50, y: 50, cd: 999 }); t.hp = t.maxhp = 5; world.enemies.push(t); damage(t, 3); svDmgW = 'H'; damage(t, 99); svDmgW = ''; r.gd = s.tele.gdmg;
  run.medalMul = 7; svMedal(); r.chain = s.tele.chain; player.inv = 0; s.hp = 40; svHit('shot:b'); r.low = s.tele.low && s.tele.low[0];
  return JSON.stringify(r); })()`);
ok(FE.sq >= 3 && FE.elite >= 5, `small freezes: a whole squadron ${FE.sq} frames, an elite ${FE.elite}`);
ok(FE.kFull === 0.5 && FE.kBig === 1 && FE.kLow === 0.4 && FE.kOff === 0, `the shake: in Survival small shakes are halved, big ones full; Low 0.4 of a big one, Off none (${FE.kFull}, ${FE.kBig}, ${FE.kLow}, ${FE.kOff})`);
ok(FE.gd && Math.round(FE.gd.S) === 3 && Math.round(FE.gd.H) === 2 && FE.chain === 7 && FE.low > 0 && FE.low < 40, `the summary's tally: damage by gun without overkill (${JSON.stringify(FE.gd)}), best chain ${FE.chain}, closest call ${FE.low} HP`);
await peek('(toTitle(), 0)');
await page.click('#menuBtn'); await page.waitForTimeout(200); await page.click('#pmSettings'); await page.waitForTimeout(200);
const SH = []; for (let i = 0; i < 3; i++) { await page.click('#sShake'); SH.push(await page.textContent('#sShake')); }
ok(SH.join() === 'Low,Off,Full' && (await J('JSON.stringify(settings.shake)')) === 'full', `Settings > Screen shake cycles Full, Low, Off (${SH.join()})`);
await peek("(setPanel.classList.remove('open'), app.paused = false, 0)");

// ---------- v0.4: density (popcorn swarms, bursts, revenge shots) ----------
await peek('(startSurvival(), 0)');
const PC = await J(`(() => { const s = run.survival; s.T = 6 * 3600; const n = svSwarm(4); for (let i = 0; i < 140; i++) { player.inv = 999; s.hp = s.max; update(); } const pops = world.enemies.filter(e => e.pop && !e.dead);
  const f = mkFighter(100, 50, PI / 2, 2); f.t = f.fireAt = 5; f.bn = undefined; svBurst(f); const burst = { bn: f.bn, next: f.fireAt };
  const ex = player.x, ey = player.y; let far = 0, near = 0; s.T = 12 * 3600; const b0 = world.ebul.length;
  for (let i = 0; i < 400; i++) svRevenge({ x: ex, y: Math.max(20, ey - 110), pop: 0 }); far = world.ebul.length - b0; const b1 = world.ebul.length;
  for (let i = 0; i < 200; i++) svRevenge({ x: ex + 10, y: ey - 20, pop: 0 }); near = world.ebul.length - b1;
  return JSON.stringify({ n, pops: pops.length, hp: pops.length ? +Math.max(...pops.map(e => e.maxhp)).toFixed(2) : 0, burst, far, near }); })()`);
ok(PC.n >= 8 && PC.n <= 16 && PC.pops >= PC.n - 3 && PC.hp > 0 && PC.hp <= 2.21, `a popcorn swarm is 8 to 16 weak planes, health 1 + 0.2 a minute whatever the clock's factor (${JSON.stringify(PC)})`);
ok(PC.burst.bn === 1 && PC.burst.next === 14, `at 6:00 a fighter's shot is a burst: two more, 9 frames apart (${JSON.stringify(PC.burst)})`);
ok(PC.far >= 130 && PC.far <= 230 && PC.near === 0, `a plane shot down at 12:00 fires back about 45 % of the time, never point-blank (${PC.far}/400, near ${PC.near})`);
await peek('(toTitle(), 0)');

// ---------- v0.7: balance (3:00 levels, medals at most 3 a squadron, bronze/silver/gold, harder hits, stronger bosses with an escort) ----------
await peek('(startSurvival(), 0)'); await peek(READY);
const V7 = await J(`(() => { const s = run.survival, r = {}; s.cd = 1e9; s.need = 1e9; run.medalMul = 1; run.medalT = 0;
  const xp = mt => { const x0 = s.xp; run.medalMul = 1; svMedal(0, mt); return +(s.xp - x0).toFixed(2); }; r.xb = xp(undefined); r.xs = xp('s'); r.xg = xp('g');
  const meds = () => world.items.filter(i => i.kind === 'M'); world.items = [];
  s.sqs[901] = { need: 12, k: 11, at: gf }; svSqKill({ x: 100, y: 100, sq: 901, type: 'fighter' }); r.pop = meds().map(i => i.mt || 'b').sort().join(''); world.items = [];
  s.sqs[902] = { need: 5, k: 4, at: gf }; svSqKill({ x: 100, y: 100, sq: 902, type: 'fighter' }); r.five = meds().map(i => i.mt || 'b').join(''); world.items = [];
  s.eliteK = 0; const el = () => { svSqKill({ x: 100, y: 100, elite: 1, type: 'heavy' }); const o = world.items.map(i => i.kind + (i.kind === 'C' ? i.n : i.mt || '')).sort().join(); world.items = []; return o; }; r.elite = el(); r.elite2 = el(); el(); r.elite4 = el();
  svSqKill({ x: 100, y: 100, type: 'wing' }); r.wing = world.items.filter(i => i.kind === 'M').map(i => i.mt).join(''); r.wingN = (world.items.find(i => i.kind === 'C') || {}).n; world.items = [];
  r.bm0 = svBossMedals().join(''); const lt = s.tele.lvT; s.tele.lvT = [1, 2, 3, 4, 5, 6, 7, 8, 9]; r.bm9 = svBossMedals().join(''); s.tele.lvT = lt;
  const T0 = s.T; s.T = 0; r.k0 = svDmgK(); s.T = 15 * 3600; r.k15 = svDmgK(); s.T = 30 * 3600; r.k30 = svDmgK(); s.loop = 1; r.kL = svDmgK(); s.loop = 0;
  s.T = 5 * 3600; s.armor = 0; const h0 = s.hp = 100; player.inv = 0; svHit('shot:s'); r.hitS = h0 - s.hp; s.hp = s.max; s.T = T0;
  return JSON.stringify(r); })()`);
ok(V7.xb === 1 && V7.xs === 3 && V7.xg === 10, `a bronze medal gives 1 XP, a silver 3, a gold 10 (${V7.xb}, ${V7.xs}, ${V7.xg})`);
ok(V7.pop === 'bbs' && V7.five === 'bbb', `a squadron pays at most 3 medals: a line of 12 two bronze and a silver (${V7.pop}), a wave of 5 three bronze (${V7.five})`);
ok(V7.elite === 'C1,Ms' && V7.elite2 === 'Ms,Ms' && V7.elite4 === 'C1,Ms' && V7.wing === 'sss' && [1, 3].includes(V7.wingN), `the first elite and every third drop a one-orb crate and a silver medal (${V7.elite}, ${V7.elite4}), the others two silver (${V7.elite2}); the Shadow Wing three silver and a crate of 1 or 3 (${V7.wing}, ${V7.wingN})`);
ok(V7.bm0 === 'ggsss' && V7.bm9 === 'ggggggsss', `a boss pays gold, more for each level flown: level 1 ${V7.bm0}, the tenth ${V7.bm9}`);
ok(V7.k0 === 1 && Math.abs(V7.k15 - 1.375) < 1e-9 && V7.k30 === 1.6 && Math.abs(V7.kL - 1.92) < 1e-9 && V7.hitS === 16, `hits cost more as the clock runs (x${V7.k0}, x${V7.k15} at 15:00, x${V7.k30} at 30:00, x${V7.kL} in the loop); a bullet at 5:00 costs ${V7.hitS} HP`);
const BH = await J(`(() => { const s = run.survival, r = {}; const hp = () => { const b = world.enemies.filter(e => e.type === 'boss').pop(); return b.parts.reduce((a, q) => a + q.hp, 0); };
  SV.BOSS_HP = 1; spawnBoss(); r.h1 = hp(); world.enemies = world.enemies.filter(e => e.type !== 'boss'); SV.BOSS_HP = 2; spawnBoss(); r.h2 = hp();
  s.loop = 1; s.lvN = 6; world.enemies = world.enemies.filter(e => e.type !== 'boss'); spawnBoss(); r.h6 = hp(); s.loop = 0; s.lvN = 1; world.enemies = world.enemies.filter(e => e.type !== 'boss'); spawnBoss();
  world.bossSpawned = true; s.escT = 0; s.escCd = 0; const q0 = s.sqN, T0 = s.T, D0 = svD(s); let air = 0;
  for (let i = 0; i < SV.ESC_WAIT + 600; i++) { player.inv = 999; s.hp = s.max; if (s.pick) svChoose(0); if (s.crate) svCrateClose(); update(); air = Math.max(air, svAirUp()); }
  r.waves = s.sqN - q0; r.air = air; r.dT = s.T - T0; r.dD = svD(s) - D0; r.boss = world.enemies.some(e => e.type === 'boss' && !e.dying); return JSON.stringify(r); })()`);
ok(Math.abs(BH.h2 / BH.h1 - 2) < 1e-6, `a boss has twice the health (${Math.round(BH.h1)} -> ${Math.round(BH.h2)})`);
ok(Math.abs(BH.h6 / BH.h2 - 0.75) < 1e-6, `loop 2's level 6 boss has 0.75 of that (the same boss kind and clock: ${Math.round(BH.h2)} -> ${Math.round(BH.h6)})`);
ok(BH.dT > 1000 && BH.dD === 0, `the difficulty clock stands during a boss fight (run clock +${BH.dT}, difficulty clock +${BH.dD})`);
ok(BH.boss && BH.waves >= 1 && BH.waves <= 5 && BH.air >= 3, `planes join the boss fight: ${BH.waves} escort waves in 10 s after the first 8, up to ${BH.air} planes up`);
await peek('(toTitle(), 0)');

// ---------- v0.9: the guns' level tables (docs/survival-design.md section 13) ----------
await peek('(startSurvival(), 0)'); await peek(READY);
/* a plane that holds still where the test puts it (fire: it shoots straight down every 20 frames) */
await peek(`(ENT.svDummy = Object.assign({}, ENT.fighter, { update(e) { if (e.fire && gf % 20 === 0) eshot(e.x, e.y, PI / 2, 1); } }), 0)`);
/* F frames with one gun (w, L), planes at [dx, dy] from the ship (dy up), the ship held at 72 % of the screen; damage taken by each plane, shots made, enemy bullets made */
const GUN = (w, L, pts, F, fire = 0) => J(`(() => { const s = run.survival; s.guns = [{ w: '${w}', L: ${L}, evo: false }]; s.cd = 1e9; world.enemies.length = 0; world.shots.length = 0; world.ebul.length = 0; SVB.length = 0; SVM.length = 0; SVU.length = 0; SVZ.length = 0;
  const px = player.x, py = Math.round(H * 0.72), P = ${JSON.stringify(pts)}, es = P.map(([dx, dy]) => { const e = E('svDummy', { x: px + dx, y: py - dy, hp: 1e6, fire: ${fire} }); world.enemies.push(e); return e; });
  const hp0 = es.map(e => e.hp), sh0 = run.stats.shots; let eb = 0, maxRg = 0, maxDd = 0;
  for (let i = 0; i < ${F}; i++) { player.inv = 999; s.hp = s.max; player.x = px; player.y = py; es.forEach((e, k) => { e.x = px + P[k][0]; e.y = py - P[k][1]; }); const b0 = world.ebul.length; update(); eb += Math.max(0, world.ebul.length - b0);
    for (const q of world.shots) if (q.svg === '${w}' && q.rg) { maxRg = Math.max(maxRg, q.rg); maxDd = Math.max(maxDd, q.dd || 0); } }
  const r = { dmg: es.map((e, i) => Math.round(hp0[i] - e.hp)), shots: run.stats.shots - sh0, eb, rgH: maxRg / H, ddOver: maxDd > maxRg + 8, svb: SVB.length };
  world.enemies.length = 0; world.shots.length = 0; world.ebul.length = 0; return JSON.stringify(r); })()`);
const TB = await J(`(() => { const ok = SV_GUN_ALL.every(w => SV_GUNS[w].length === 10), lines = {}; for (const w of SV_GUN_ALL) lines[w] = [2, 3, 4, 5, 6, 7, 8, 9, 10].map(L => svGunLine(w, L));
  const s = run.survival; s.guns = [{ w: 'L', L: 6, evo: false }]; const card = svCardInfo('g:L'); return JSON.stringify({ ok, lines, card }); })()`);
ok(TB.ok && Object.values(TB.lines).every(a => a.every(x => x.length > 0)), `every gun has 10 levels and every level's card names its change (Lance: ${TB.lines.L.join(' / ')})`);
ok(TB.card[3].startsWith(TB.lines.L[5]), `a carried gun's card shows the next level's change (${TB.card[2]}: ${TB.card[3]})`);
const S1 = await GUN('S', 1, [], 180), S10 = await GUN('S', 10, [], 180), L1 = await GUN('L', 1, [], 180);
ok(Math.abs(S1.rgH - SV_RG('S', 1)) < 0.01 && Math.abs(S10.rgH - SV_RG('S', 10)) < 0.01 && Math.abs(L1.rgH - SV_RG('L', 1)) < 0.01 && !S1.ddOver && !L1.ddOver, `the range follows the level: Scatter ${S1.rgH.toFixed(2)} H at level 1, ${S10.rgH.toFixed(2)} at 10; Lance ${L1.rgH.toFixed(2)} at 1 (no shot flies past it)`);
ok(S1.shots >= 27 && S1.shots <= 33 && S10.shots >= 220 && S10.shots <= 260 && L1.shots >= 5 && L1.shots <= 7, `the fire rate and pellets follow the level (3 s: Scatter 1 ${S1.shots} pellets, Scatter 10 ${S10.shots}, Lance 1 ${L1.shots} bolts)`);
function SV_RG(w, L) { return { S: [0.28, 0.58], L: [0.45, 1] }[w][L === 1 ? 0 : 1]; }
const SP = await J(`(() => { const s = run.survival; s.guns = [{ w: 'S', L: 1, evo: false }]; s.guns[0].cd = 0; world.shots.length = 0; svFire(); const a = world.shots.filter(q => q.svg === 'S').map(q => Math.atan2(q.vy, q.vx)); world.shots.length = 0; return JSON.stringify({ n: a.length, fan: Math.max(...a) - Math.min(...a) }); })()`);
ok(SP.n === 3 && Math.abs(SP.fan - 0.32) < 0.01, `Scatter level 1 fires 3 pellets in a narrow fan (${SP.n}, ${SP.fan.toFixed(2)} rad)`);
const col = [[0, 40], [0, 62], [0, 84], [0, 106]];
const P1 = await GUN('L', 1, col, 120), P7 = await GUN('L', 7, col, 120);
ok(P1.dmg[0] > 0 && P1.dmg[1] > 0 && P1.dmg[2] === 0 && P1.dmg[3] === 0 && P7.dmg.every(d => d > 0), `the Lance pierces: level 1 hurts 2 planes of a column (${P1.dmg}), level 7 all of them (${P7.dmg})`);
const B10 = await GUN('L', 10, [], 30);
ok(B10.svb > 0 && (await GUN('L', 1, [], 100)).svb === 0, `the Lance's level 10 leaves burning lines (${B10.svb}), which go out once their bolts are gone`);
const HB = await GUN('H', 4, [[0, -40]], 300), A1 = await GUN('A', 1, [[0, -30], [0, 80]], 120);
ok(HB.dmg[0] > 0, `the Seekers turn to a plane below the ship (${HB.dmg[0]} damage)`);
ok(A1.dmg[0] > 0 && A1.dmg[1] === 0, `the Arc is an aura: it hurts a plane 30 px below the ship (${A1.dmg[0]}), not one 80 px ahead (${A1.dmg[1]})`);
const ST9 = await GUN('A', 9, [[0, 30]], 120, 1), ST10 = await GUN('A', 10, [[0, 30]], 120, 1);
ok(ST9.eb >= 4 && ST10.eb === 0, `the Arc's level 10 stuns: the plane it holds stops firing (level 9: ${ST9.eb} bullets, level 10: ${ST10.eb})`);
const EV9 = await J(`(() => { const s = run.survival; s.guns = [{ w: 'S', L: 10, evo: true }]; s.guns[0].cd = 0; world.shots.length = 0; svFire(); const r = world.shots.filter(q => q.svg === 'S'); const o = { n: r.length, sup: r.every(q => q.bd !== undefined) }; world.shots.length = 0; return JSON.stringify(o); })()`);
ok(EV9.n >= 13 && EV9.sup, `an evolved gun still fires the super form (${EV9.n} super pellets)`);
ok(TB.lines.T.length === 9 && TB.lines.F.length === 9, `the Heckschütze's and the Flak's cards too (Flak: ${TB.lines.F.join(' / ')})`);
const T1 = await GUN('T', 1, [[0, 60]], 180), T1b = await GUN('T', 1, [[20, -40]], 180), T1s = await GUN('T', 1, [[-70, 5]], 180);
ok(T1.shots === 0 && T1.dmg[0] === 0, `the Heckschütze holds its fire with nothing behind (a plane ahead: ${T1.shots} shots)`);
ok(T1b.dmg[0] > 0 && T1b.shots >= 5 && T1b.shots <= 7 && T1s.dmg[0] > 0, `it shoots a plane behind (${T1b.dmg[0]} damage, ${T1b.shots} shots in 3 s) and one beside the ship (${T1s.dmg[0]})`);
const Tw = await GUN('T', 1, [[60, 15]], 180), Tf = await GUN('T', 1, [[45, 45]], 180);
ok(Tw.dmg[0] > 0 && Tf.dmg[0] === 0, `it reaches a plane just ahead of the wing (14° above sideways: ${Tw.dmg[0]}) but not one ahead at 45° (${Tf.dmg[0]})`);
const T4 = await GUN('T', 4, [[0, -40]], 120);
ok(T4.shots >= 2 * 4, `more barrels from level 4 (${T4.shots} shots in 2 s)`);
const MK = await J(`(() => { const s = run.survival; s.guns = [{ w: 'T', L: 10, evo: false }]; world.enemies.length = 0; world.shots.length = 0; const px = player.x, py = Math.round(H * 0.72);
  const a = E('svDummy', { x: px, y: py + 40, hp: 1e6 }), b = E('svDummy', { x: px - 60, y: py - 150, hp: 1e6 }); world.enemies.push(a, b);
  for (let i = 0; i < 40; i++) { player.inv = 999; s.hp = s.max; player.x = px; player.y = py; a.x = px; a.y = py + 40; b.x = px - 60; b.y = py - 150; update(); }
  const marked = a.svMark > gf, other = b.svMark > gf; let h = a.hp; damage(a, 10); const ma = h - a.hp; h = b.hp; damage(b, 10); const mb = h - b.hp;
  s.guns = [{ w: 'T', L: 9, evo: false }]; a.svMark = 0; for (let i = 0; i < 40; i++) { player.inv = 999; player.x = px; player.y = py; a.x = px; a.y = py + 40; update(); }
  const r = { marked, other, k: +(ma / mb).toFixed(3), nine: a.svMark > gf }; world.enemies.length = 0; world.shots.length = 0; s.guns = [{ w: 'S', L: 1, evo: false }]; return JSON.stringify(r); })()`);
ok(MK.marked && !MK.other && Math.abs(MK.k - 1.25) < 0.001 && !MK.nine, `at level 10 what it hits is marked and takes 25 % more from every hit (x${MK.k}); a plane it hasn't hit isn't, and level 9 marks nothing`);
const SPOT = await J(`(() => { const s = run.survival; s.guns = [{ w: 'T', L: 10, evo: false }]; world.enemies.length = 0; world.shots.length = 0; const px = player.x, py = Math.round(H * 0.72);
  const P = [[0, -40], [-100, 5], [100, 80]], es = P.map(([dx, dy]) => { const e = E('svDummy', { x: px + dx, y: py - dy, hp: 1e9 }); world.enemies.push(e); return e; });
  for (let i = 0; i < 130; i++) { player.inv = 999; s.hp = s.max; player.x = px; player.y = py; es.forEach((e, k) => { e.x = px + P[k][0]; e.y = py - P[k][1]; }); update(); }
  const r = es.map(e => e.svMark > gf ? 1 : 0).join(''); world.enemies.length = 0; world.shots.length = 0; s.guns = [{ w: 'S', L: 1, evo: false }]; return JSON.stringify({ r }); })()`);
ok(SPOT.r === '110', `the spotter also marks a plane beside the ship it isn't shooting at, never one ahead (behind, beside, ahead: ${SPOT.r})`);
const F1 = await GUN('F', 1, [[0, 30]], 120), F1f = await GUN('F', 1, [[0, 120], [8, 124], [-8, 116]], 120);
ok(F1.dmg[0] === 0 && F1f.dmg.every(d => d > 0), `the Flak does nothing up close (a plane 30 px ahead: ${F1.dmg[0]}) and bursts among planes further out (${F1f.dmg})`);
const FG = await J(`(() => { const s = run.survival; s.guns = [{ w: 'F', L: 1, evo: false }]; world.enemies.length = 0; world.shots.length = 0; const px = player.x, py = Math.round(H * 0.72);
  const a = E('svDummy', { x: px, y: py - 120, hp: 1e6 }), g = E('svDummy', { x: px + 6, y: py - 120, hp: 1e6, ground: true }); world.enemies.push(a, g); const a0 = a.hp, g0 = g.hp;
  for (let i = 0; i < 120; i++) { player.inv = 999; s.hp = s.max; player.x = px; player.y = py; a.x = px; a.y = py - 120; g.x = px + 6; g.y = py - 120; update(); }
  const r = { air: Math.round(a0 - a.hp), ground: Math.round(g0 - g.hp) }; world.enemies.length = 0; return JSON.stringify(r); })()`);
ok(FG.air > 0 && FG.ground === 0, `the Flak's bursts hurt planes, not the ground (air ${FG.air}, ground ${FG.ground})`);
const F10 = await J(`(() => { const s = run.survival; s.guns = [{ w: 'F', L: 10, evo: false }]; world.enemies.length = 0; world.shots.length = 0; SVF.length = 0; const px = player.x, py = Math.round(H * 0.72);
  const a = E('svDummy', { x: px, y: py - 200, hp: 1e6 }); world.enemies.push(a); let n = 0;
  for (let i = 0; i < 90; i++) { player.inv = 999; s.hp = s.max; player.x = px; player.y = py; a.x = px; a.y = py - 200; update(); n = Math.max(n, SVF.length); }
  world.enemies.length = 0; world.shots.length = 0; s.guns = [{ w: 'S', L: 1, evo: false }]; for (let i = 0; i < 80; i++) { player.inv = 999; update(); } const left = SVF.length; return JSON.stringify({ n, left }); })()`);
ok(F10.n > 0 && F10.left === 0, `the Flak's level 10 leaves clouds (${F10.n} at once) that clear after a second (${F10.left} left)`);
const MIX = await J(`(() => { const s = run.survival; s.guns = [{ w: 'S', L: 5, evo: false }, { w: 'T', L: 6, evo: false }, { w: 'F', L: 6, evo: false }]; world.enemies.length = 0; s.cd = 0;
  let err = ''; try { for (let i = 0; i < 1200; i++) { player.inv = 999; s.hp = s.max; if (s.pick) svChoose(0); if (s.crate) svCrateClose(); update(); render(); } } catch (e) { err = String(e); }
  return JSON.stringify({ err, g: s.tele.gdmg, wpn: player.wpn }); })()`);
ok(!MIX.err && MIX.wpn === 'S', `20 s of a live level with Scatter, Heckschütze and Flak, drawn every frame: no error, the Talons keep the Scatter (${MIX.err || JSON.stringify(MIX.g)})`);
await peek('(delete ENT.svDummy, toTitle(), 0)');

// ---------- v0.9b: returners, tank trains, more tanks, popcorn broken up ----------
await peek('(startSurvival(), 0)'); await peek(READY);
const RET = await J(`(() => { const s = run.survival, sh = T => { s.T = T; s.bT = 0; let n = 0; for (let i = 0; i < 3000; i++) if (mkFighter(100, 50, PI / 2, 2).boom) n++; return +(n / 3000).toFixed(2); };
  const r = { early: sh(0), late: sh(12 * 3600) }; s.T = 3600; world.enemies.length = 0; world.ebul.length = 0;
  const f = mkFighter(player.x, player.y + 50, -PI / 2, 2, { boom: true }); f.t = 50; f.back = 1; f.fireAt = -1; world.enemies.push(f); const b0 = world.ebul.length;
  for (let i = 0; i < 40; i++) { player.inv = 999; s.hp = s.max; f.t++; ENT.fighter.update(f); gf++; }
  r.back = f.back; r.shots = world.ebul.length - b0; world.enemies.length = 0; world.ebul.length = 0; return JSON.stringify(r); })()`);
ok(RET.early >= 0.2 && RET.early <= 0.3 && RET.late >= 0.45 && RET.late <= 0.55, `a quarter of the fighters come back from level 1, half late in a run (${RET.early}, ${RET.late})`);
ok(RET.back === 2 && RET.shots === 3, `a returner fires a burst of three as it turns back on the ship (back ${RET.back}, ${RET.shots} shots)`);
const TC = await J(`(() => { const s = run.survival, r = {}; s.T = 0; s.bT = 0; const k = {}; for (let i = 0; i < 4000; i++) { const t = carKind(0.4); k[t] = (k[t] | 0) + 1; } r.tank = +(k.tankcar / 4000).toFixed(2);
  world.enemies.length = 0; world.ebul.length = 0; const px = player.x, sc = Math.floor(world.scroll), c = G('tankcar', px + 40, Math.round(H * 0.3) - sc, { train: 999, v: 0, ga: PI / 2, cd: 5 }); world.enemies.push(c);
  let err = ''; try { for (let i = 0; i < 300; i++) { player.inv = 999; s.hp = s.max; c.wx = px + 40; c.wy = Math.round(H * 0.3) - Math.floor(world.scroll); c.v = 0; ENT.tankcar.update(c); gf++; } render(); } catch (e) { err = String(e); }
  r.shots = world.ebul.length; r.err = err; r.train = TRAIN_CARS.has('tankcar');
  damage(c, 0.5); r.tur = !!c.turDead; const b1 = world.ebul.length; for (let i = 0; i < 300; i++) { ENT.tankcar.update(c); gf++; } r.after = world.ebul.length - b1; render();
  const d0 = world.decals.length; damage(c, 999); for (let i = 0; i < 10; i++) { world.later = world.later.filter(l => { if (l.at <= gf) { l.fn(); return false; } return true; }); gf++; }
  const wr = world.decals.slice(d0).find(d => d.kind === 'wreck'); r.wreck = !!(wr && wr.s && wr.s.w); try { render(); r.wreckDrawn = true; } catch (e) { r.wreckDrawn = String(e); }
  world.enemies.length = 0; world.ebul.length = 0; world.decals.length = 0; return JSON.stringify(r); })()`);
ok(TC.tank >= 0.25 && TC.tank <= 0.35, `in Survival a train's cars are tanks on flatcars about 30 % of the time early on (${TC.tank})`);
ok(!TC.err && TC.train && TC.shots >= 2 && TC.tur && TC.after === 0, `a tank car is a train car whose turret shells the ship while it rolls, and stops once its turret is shot off (${JSON.stringify(TC)})`);
ok(TC.wreck && TC.wreckDrawn === true, `a tank car shot down leaves a wreck with a sprite (its flatcar), and the frame still draws (${JSON.stringify({ wreck: TC.wreck, drawn: TC.wreckDrawn })})`);
const SW2 = await J(`(() => { const s = run.survival, r = { groups: [], rise: 0, flank: 0, sq: 0 }; s.T = 6 * 3600; s.bT = 0;
  for (let w = 0; w < 14; w++) { world.enemies.length = 0; world.later.length = 0; const q0 = s.sqN, n = svSwarm(3), seen = new Set(), sqs = new Set();
    for (let i = 0; i < 160; i++) { player.inv = 999; s.hp = s.max; update(); for (const e of world.enemies) if (e.pop && !seen.has(e)) { seen.add(e); sqs.add(e.sq); if (e.rise) r.rise++; else if ((e.x < vfX0() || e.x > vfX0() + SW) && e.y > H * 0.25) r.flank++; } }
    let need = 0; for (let id = q0 + 1; id <= s.sqN; id++) if (s.sqs[id] || sqs.has(id)) need++; r.groups.push(sqs.size); r.sq += sqs.size >= 2 && [...sqs].every(id => id > q0) ? 1 : 0; void need; void n; }
  world.enemies.length = 0; world.later.length = 0; return JSON.stringify(r); })()`);
ok(SW2.groups.every(g => g >= 2 && g <= 4) && SW2.sq === 14, `a popcorn swarm comes as 2 to 4 groups, each its own squadron (${SW2.groups.join(',')})`);
ok(SW2.rise > 0 && SW2.flank > 0, `some popcorn groups cross the middle from a flank (${SW2.flank} planes) and some climb from below at the edges (${SW2.rise})`);
const TK = await J(`(() => { world.enemies.length = 0; const sc = Math.floor(world.scroll), add = () => world.enemies.push(G('tank', 40, -300 - sc, tankStats({ v: 0 })));
  for (let i = 0; i < 4; i++) add(); const r = { four: tankRoom() }; add(); r.five = tankRoom(); r.p = SV.TANKS; world.enemies.length = 0; return JSON.stringify(r); })()`);
ok(TK.four && !TK.five && TK.p > 0, `Survival has room for 5 tanks (3 elsewhere) and tries a road convoy first on some of its ground spawns (${JSON.stringify(TK)})`);
await peek('(toTitle(), 0)');

// ---------- v0.9c: the other six guns (Trabant, Minenleger, Breitseite, Bumerang, Flammenwerfer, Feuerspur) ----------
await peek('(startSurvival(), 0)'); await peek(READY);
await peek(`(ENT.svDummy = Object.assign({}, ENT.fighter, { update(e) { if (e.fire && gf % 20 === 0) eshot(e.x, e.y, PI / 2, 1); } }), 0)`);
const O1 = await GUN('O', 1, [[20, 0], [0, 80]], 150);
ok(O1.dmg[0] > 0 && O1.dmg[1] === 0, `the Trabant's orb hurts a plane on its circle (${O1.dmg[0]}) and nothing further out (${O1.dmg[1]})`);
const OE = await J(`(() => { const s = run.survival, r = {}; for (const L of [9, 10]) { s.guns = [{ w: 'O', L, evo: false }]; s.cd = 1e9; world.enemies.length = 0; world.ebul.length = 0; const px = player.x, py = Math.round(H * 0.72), R = SV_GUNS.O[L - 1].r;
    for (let i = 0; i < 40; i++) { const a = i * TAU / 40; world.ebul.push({ x: px + Math.cos(a) * R, y: py + Math.sin(a) * R, vx: 0, vy: 0, r: 2, kind: 's', a: 0 }); }
    for (let i = 0; i < 100; i++) { player.inv = 999; s.hp = s.max; player.x = px; player.y = py; for (const b of world.ebul) { b.vx = 0; b.vy = 0; } update(); } r['L' + L] = world.ebul.length; } world.ebul.length = 0; return JSON.stringify(r); })()`);
ok(OE.L10 < OE.L9 / 2, `the Trabant's level 10 orbs eat small bullets on their circle (bullets left of 40: level 9 ${OE.L9}, level 10 ${OE.L10})`);
const M1 = await GUN('M', 1, [[0, 36], [0, 150]], 180);
ok(M1.dmg[0] > 0 && M1.dmg[1] === 0, `the Minenleger's mines, tossed a little ahead, burst by a plane there (${M1.dmg[0]}) and not far ahead (${M1.dmg[1]})`);
const B1 = await GUN('B', 1, [[30, 0], [0, 60]], 120), BS9 = await GUN('B', 9, [[60, -36]], 120), BS10 = await GUN('B', 10, [[60, -36]], 120);
ok(B1.dmg[0] > 0 && B1.dmg[1] === 0, `the Breitseite fires to the sides (${B1.dmg[0]}), not ahead (${B1.dmg[1]})`);
ok(BS10.dmg[0] > 0 && BS9.dmg[0] === 0, `the Breitseite's level 10 turns its volley to a plane off its line (level 9 ${BS9.dmg[0]}, level 10 ${BS10.dmg[0]})`);
const U1 = await GUN('U', 1, [[0, 60], [0, -40]], 140);
ok(U1.dmg[0] >= 2 * 5 && U1.dmg[1] === 0, `the Bumerang's blade hits a plane ahead on its way out and back (${U1.dmg[0]}), nothing behind (${U1.dmg[1]})`);
const W1 = await GUN('W', 1, [[0, 25], [0, 80]], 60);
ok(W1.dmg[0] > 0 && W1.dmg[1] === 0, `the Flammenwerfer burns a plane close ahead (${W1.dmg[0]}), not one beyond its cone (${W1.dmg[1]})`);
const WB = await J(`(() => { const s = run.survival; s.guns = [{ w: 'W', L: 10, evo: false }]; world.enemies.length = 0; const px = player.x, py = Math.round(H * 0.72);
  const a = E('svDummy', { x: px, y: py - 30, hp: 1e6 }), b = E('svDummy', { x: px + 12, y: py - 120, hp: 1e6 }); world.enemies.push(a, b);
  for (let i = 0; i < 20; i++) { player.inv = 999; s.hp = s.max; player.x = px; player.y = py; a.x = px; a.y = py - 30; b.x = px + 12; b.y = py - 120; update(); }
  const lit = !!a.svFire; a.x = px + 6; a.y = py - 112; s.guns = [{ w: 'S', L: 1, evo: false }]; player.x = px + 90; const h0 = a.hp;
  for (let i = 0; i < 40; i++) { player.inv = 999; s.hp = s.max; player.x = px + 90; a.x = px + 6; a.y = py - 112; b.x = px + 12; b.y = py - 120; update(); }
  const r = { lit, after: Math.round(h0 - a.hp), spread: !!b.svFire }; world.enemies.length = 0; return JSON.stringify(r); })()`);
ok(WB.lit && WB.after > 0 && WB.spread, `a plane the Flammenwerfer hits burns on, and at level 10 sets the plane next to it alight (${JSON.stringify(WB)})`);
const Z1 = await GUN('Z', 1, [[0, -14], [0, 60]], 120);
ok(Z1.dmg[0] > 0 && Z1.dmg[1] === 0, `the Feuerspur's trail burns a plane just behind the ship (${Z1.dmg[0]}), not one ahead (${Z1.dmg[1]})`);
const MIX2 = await J(`(() => { const s = run.survival; world.enemies.length = 0; let err = '', snap = true;
  for (const set of [['O', 'M', 'B'], ['U', 'W', 'Z']]) { s.guns = set.map(w => ({ w, L: 10, evo: false })); s.cd = 0;
    try { for (let i = 0; i < 900; i++) { player.inv = 999; s.hp = s.max; if (s.pick) svChoose(0); if (s.crate) svCrateClose(); update(); render(); } } catch (e) { err = String(e); }
    world.later.length = 0; if (!takeSnapshot()) snap = false; } /* (a pending wave's callback holds a snapshot back in any run: cleared, what is left is the guns' own state) */
  const g = s.tele.gdmg; s.guns = [{ w: 'S', L: 1, evo: false }]; return JSON.stringify({ err, snap, g: Object.fromEntries(Object.entries(g).map(([k, v]) => [k, Math.round(v)])) }); })()`);
ok(!MIX2.err && MIX2.snap && ['O', 'M', 'B', 'U', 'W', 'Z'].every(w => MIX2.g[w] > 0), `15 s each of a live level with the six new guns at level 10, drawn every frame: no error, a snapshot can be taken, every gun does damage (${MIX2.err || JSON.stringify(MIX2.g)})`);
// ---------- v0.9d: the evolutions PHOENIX, SPERRFEUER, KARUSSELL; the Reach, Calibre and Ammo cards ----------
const RW = await J(`(() => { const s = run.survival, g = { w: 'S', L: 1, evo: false }, f = { w: 'F', L: 1, evo: false }, b0 = svRow(g), r = { rg0: b0.rg, n0: b0.n, bl0: svRow(f).blast };
  s.reach = 1.3; s.cal = 1.4; s.ammo = 1; const b1 = svRow(g); r.rg1 = +b1.rg.toFixed(3); r.n1 = b1.n; r.bl1 = +svRow(f).blast.toFixed(1); r.same = SV_GUNS.S[0].rg === b0.rg; s.reach = 1; s.cal = 1; s.ammo = 0;
  s.guns = [{ w: 'S', L: 1, evo: false }]; r.cards = ['reach', 'cal', 'ammo'].every(k => svCardsOK().some(c => c[0] === k)); return JSON.stringify(r); })()`);
ok(Math.abs(RW.rg1 - RW.rg0 * 1.3) < 0.002 && RW.n1 === RW.n0 + 1 && Math.abs(RW.bl1 - RW.bl0 * 1.4) < 0.11 && RW.same && RW.cards, `the Reach, Calibre and Ammo cards change a gun's row as it fires, not its table, and are offered (${JSON.stringify(RW)})`);
const EVO9 = await J(`(() => { const s = run.survival, r = {}; world.enemies.length = 0; world.shots.length = 0; SVM.length = 0; const px = player.x, py = Math.round(H * 0.72);
  s.guns = [{ w: 'W', L: 10, evo: false }, { w: 'Z', L: 10, evo: false }]; s.evos = []; svEvoCheck(s.guns[0]); r.phx = s.evos.includes('PHOENIX') && s.guns.every(g => g.evo);
  const a = E('svDummy', { x: px, y: py - 100, hp: 1e6 }), b = E('svDummy', { x: px + 10, y: py - 104, hp: 1e6 }); world.enemies.push(a, b); a.svFire = { t: 60, dmg: 1, sp: 0 }; const h0 = b.hp; svSqKill(a); r.burst = Math.round(h0 - b.hp); r.lit = !!b.svFire;
  world.enemies.length = 0; s.guns = [{ w: 'F', L: 10, evo: false }, { w: 'M', L: 10, evo: false }]; s.evos = []; svEvoCheck(s.guns[1]); r.sperr = s.evos.includes('SPERRFEUER'); const m0 = SVM.length; svFlakBurst({ x: px, y: py - 120, blast: 24, dmg: 10, sperr: true }); r.mines = SVM.length - m0;
  SVM.length = 0; s.guns = [{ w: 'O', L: 10, evo: false }, { w: 'B', L: 10, evo: false }]; s.evos = []; svEvoCheck(s.guns[0]); r.kar = s.evos.includes('KARUSSELL'); s.cd = 1e9;
  for (let i = 0; i < 40; i++) { player.inv = 999; s.hp = s.max; update(); } r.orbShots = world.shots.filter(q => q.svg === 'O').length;
  let err = ''; try { for (const set of [['W', 'Z', 'PHOENIX'], ['F', 'M', 'SPERRFEUER'], ['O', 'B', 'KARUSSELL']]) { s.guns = [{ w: 'S', L: 4, evo: false }, { w: set[0], L: 10, evo: true }, { w: set[1], L: 10, evo: true }]; s.evos = [set[2]]; s.cd = 0;
    for (let i = 0; i < 600; i++) { player.inv = 999; s.hp = s.max; if (s.pick) svChoose(0); if (s.crate) svCrateClose(); update(); render(); } } } catch (e) { err = String(e); }
  r.err = err; s.guns = [{ w: 'S', L: 1, evo: false }]; s.evos = []; world.enemies.length = 0; return JSON.stringify(r); })()`);
ok(EVO9.phx && EVO9.burst > 0 && EVO9.lit, `PHOENIX: the Flammenwerfer and the Feuerspur at level 10 evolve, and a burning plane going down bursts and sets its neighbour alight (${JSON.stringify(EVO9)})`);
ok(EVO9.sperr && EVO9.mines === 3, `SPERRFEUER: a Flak burst scatters 3 mines (${EVO9.mines})`);
ok(EVO9.kar && EVO9.orbShots > 0, `KARUSSELL: the Trabant's orbs fire outward (${EVO9.orbShots} shots in flight)`);
ok(!EVO9.err, `10 s of a live level with each new evolution, drawn every frame: no error (${EVO9.err || 'ok'})`);
// ---------- v0.9e: the Heckschütze loads the other guns in a boss fight ----------
const LD = await J(`(() => { const s = run.survival, r = {}; world.enemies.length = 0; world.shots.length = 0; const px = player.x, py = Math.round(H * 0.72); player.x = px; player.y = py;
  s.guns = [{ w: 'S', L: 1, evo: false }, { w: 'T', L: 1, evo: false }]; r.none = svLoader(s); spawnBoss(); r.l1 = +svLoader(s).toFixed(3); s.guns[1].L = 10; r.l10 = +svLoader(s).toFixed(3);
  const d = E('svDummy', { x: px + 30, y: py + 40, hp: 1e6 }); world.enemies.push(d); r.behind = svLoader(s); world.enemies = world.enemies.filter(e => e !== d);
  const cd = k => { s.guns = [{ w: 'S', L: 1, evo: false, cd: 60 }].concat(k ? [{ w: 'T', L: 10, evo: false }] : []); for (let i = 0; i < 20; i++) { player.x = px; player.y = py; svFire(); } return s.guns[0].cd; };
  r.cdOff = cd(false); r.cdOn = cd(true); world.enemies.length = 0; world.shots.length = 0; s.guns = [{ w: 'S', L: 1, evo: false }]; return JSON.stringify(r); })()`);
ok(LD.none === 0 && LD.l1 === 0.15 && LD.l10 === 0.35 && LD.behind === 0, `the Heckschütze loads only in a boss fight with nothing behind the ship: 15 % at level 1, 35 % at level 10 (${JSON.stringify(LD)})`);
ok(LD.cdOff === 40 && LD.cdOn >= 33 && LD.cdOn <= 34, `while it loads, another gun's cooldown runs 35 % faster (60 frames, after 20: ${LD.cdOff} alone, ${LD.cdOn} loaded)`);
await peek('(delete ENT.svDummy, toTitle(), 0)');

await browser.close();
console.log(bad ? `${bad} Survival check(s) failed, ${passed} passed.` : `Survival checks pass (${passed}).`);
process.exit(bad ? 1 : 0);
