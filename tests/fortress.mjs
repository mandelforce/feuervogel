// The Fortress Run in the game (docs/fortress-run-assessment.md, milestone 1: the mode shell). Its rules are tools/fortress.js
// (tests/fortress.test.mjs); this test checks the game's side.
// Needs Node and Playwright; serve the folder first (python3 -m http.server 8000).
//   node tests/fortress.mjs             prints only failures and the number of checks that passed
//   node tests/fortress.mjs --verbose   also every check that passes, with what it measured
//   node tests/fortress.mjs --update-facts   rewrites tests/fortress-enc-facts.json from the game's ENC (after a change to the encounters)
// Checks:
//   1. the entry: Settings > Fortress Run at the title only, on every build; a new run picks its difficulty; the hub shows the fortress and the next sortie.
//   2. a sortie: the brief's composed sortie flies, tagged with its mission, never ranked, no continues, at the run's difficulty, while the
//      player's own difficulty stays saved (even when Settings are saved mid-sortie) and comes back at the title.
//   3. the three ends: cleared (results -> hub), lost (game over -> hub), withdrawn (Pause > Quit -> hub); each outcome applies once.
//   4. a sortie that never reported back counts as withdrawn when the hub opens, unless its resume record still holds it.
//   5. resume: a sortie saved mid-flight goes on exactly in a fresh page, still tagged; the run's difficulty again, the player's kept; its end applies once.
//   6. restart from the pause menu: the same sortie, still the active one, still tagged.
//   8. situations (milestone 3): the hub lists every formation and a patrol, out-of-reach ones disabled; Hold position moves the world a step
//      and reports it; a formation's situation flies with its purpose, its sortie holds the encounters the brief promised, and the sub-seed
//      it was composed with is saved for resume.
//   9. the challenge (milestone 4): each situation in reach shows its brief's challenge, as the core works it out from the sortie the brief
//      flies; the brief shows the category, pips and main threat; the run's mode difficulty changes none of them.
//  10. consequences (milestone 5): the hub shows the hull, the Orbs and the enemy's stock, and each brief's stakes; a cleared interception
//      destroys its convoy and pays its Orbs, and the debrief says so; a lost sortie costs an Orb; a hull at 0 ends the run: the hub says so,
//      offers no sortie and no hold, and Abandon begins a new run.
//  11. development (milestone 6): Develop lists the upgrades and a repair with their costs; buying through the buttons spends the Orbs,
//      repairs the hull, widens the reach with the radar mast and is reported; the hangar's loadout reaches the action game: one more Nova
//      and the weapon at level 2 at the sortie's start, and again after a restart.
//  12. the fog of war (milestone 7): a new run sees only Graf Zeppelin's surroundings; the map is ash grey beyond; the hub names no hidden
//      place; a sortie (whatever its end) reveals its place and those around it for good, and shows the enemy there for SIGHT_STEPS steps.
//  13. moving (milestone 8): Move lists the explored places Graf Zeppelin can reach; a move takes a step, explores around the new place and
//      is reported; assault groups then head for the new place; engines let it move two places.
//  14. the goal (owner: destroy the enemy's sky fortress): unexplored, the hub says it lies in the north; explored and in reach it is the
//      objective, its brief flies the sky fortress itself as the boss, and a cleared attack wins the run: the hub says so and offers no sortie.
//  15. the visual hub (milestone 11): the strip shows the hull as segments, those the next step costs blinking; an assault group a step away
//      raises the alert with the hull it would cost; the card and the alert are symbols, the full brief their words for screen readers; real taps on
//      the map select a unit's situation, or a place in reach with Move here, which moves Graf Zeppelin; closing the hub stops the blink.
//      Develop's tiles are symbols with tooltips; on a touch screen the first tap shows a tile's tooltip, the second buys (section 11).
//   7. nothing left behind: the Campaign and a Daily Sortie started afterwards carry no Fortress tag, at the player's own difficulty,
//      and no other mode's saved data changed.
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';

const PAGE = process.env.STARFALL_URL || 'http://localhost:8000/';
const harness = readFileSync(new URL('./harness.js', import.meta.url), 'utf8');
const verbose = process.argv.includes('--verbose');
let bad = 0, passed = 0;
const ok = (cond, msg) => { if (cond) { passed++; if (verbose) console.log('ok   ' + msg); } else { bad++; console.error('FAIL ' + msg); } return cond; };
const browser = await chromium.launch();

/* The player's own difficulty is Ace (2): every Fortress run below is Rookie or Veteran, so a leak shows. */
async function freshPage(pageSeed, keep) {
  const page = await browser.newPage({ viewport: { width: 400, height: 700 } });
  await page.route(/workers\.dev/, r => r.abort());
  page.on('pageerror', e => { bad++; console.error('page error:', e.message); });
  await page.addInitScript(([s, keep]) => {
    let a = s;
    Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    window.requestAnimationFrame = () => 0;
    if (!keep && !sessionStorage.getItem('ft-init')) { sessionStorage.setItem('ft-init', '1'); localStorage.clear(); localStorage.setItem('starfall-settings', JSON.stringify({ diff: 2 })); localStorage.setItem('starfall44-hi', '123456'); localStorage.setItem('starfall-loops', '3'); }
  }, [pageSeed, keep]);
  await page.goto(PAGE);
  await page.waitForFunction(() => typeof window.__sf === 'function', null, { polling: 100, timeout: 60000 });
  await page.evaluate(h => window.__sf(h), harness);
  await page.evaluate(() => window.SF.peek('app.booting && finishBoot(), 0'));
  return page;
}
const peek = (page, code) => page.evaluate(c => window.SF.peek(c), code);
const J = async (page, code) => JSON.parse(await peek(page, code));
/* what the game is doing, in a line: compared between a sortie flown on and the same sortie resumed */
const DUMP = 'JSON.stringify([gf, simS, run.score, Math.round(player.x), Math.round(player.y), world.enemies.length, world.ebul.length, run.lives])';
const SAVED = "JSON.parse(localStorage.getItem('starfall-settings')).diff";
const FORT = "JSON.parse(localStorage.getItem('feuervogel-fortress'))";
/* harness set-up (the bot, an immortal ship), then back to the title with the player's own difficulty, Ace, as saved */
const SETUP = "SF.setMode('immortal'); SF.start(2, 1); SF.human(8, 15); settings.diff = 2; saveSettings(); toTitle();";

const A = await freshPage(5);

// ---------- 1. the entry ----------
{ const r = await J(A, `(() => { syncSettingsUI(); const title = document.getElementById('sFortRow').hidden, above = document.getElementById('sFortRow').nextElementSibling === document.getElementById('sDailyRow');
    document.getElementById('sFort').click(); const q = id => document.getElementById(id), o = { title, above, open: q('fortAsk').classList.contains('open'), fresh: !q('fortNew').hidden && q('fortHub').hidden, store: localStorage.getItem('feuervogel-fortress') };
    q('fortBack').click(); o.closed = !q('fortAsk').classList.contains('open'); return JSON.stringify(o); })()`);
  ok(r.title === false, 'Settings > Fortress Run is shown at the title');
  ok(r.above, 'its row sits right above the Daily Sortie\'s');
  ok(r.open && r.fresh && r.store === null, 'it opens the hub; with no run yet it asks for a difficulty and stores nothing');
  ok(r.closed, 'Back closes the hub'); }
{ const r = await J(A, `(() => { openFortress(); const b = [...document.querySelectorAll('#fortNew [data-fd]')]; const o = { n: b.length, said: b.map(x => x.querySelector('small') && x.querySelector('small').textContent).filter(Boolean).length, note: document.getElementById("fortNew").textContent.includes("own challenge") }; closeFortress(); return JSON.stringify(o); })()`);
  ok(r.n === 3 && r.said === 3 && r.note, 'the new-run picker says what each difficulty does to the war, and that a sortie\'s challenge is its own'); }
{ const r = await J(A, `(() => { ${SETUP} openFortress(); document.querySelector('#fortNew [data-fd="rookie"]').click(); const q = id => document.getElementById(id);
    return JSON.stringify({ F: ${FORT}, V: Fortress.VERSION, hub: !q('fortHub').hidden, info: q('fortInfo').textContent, brief: q('fortCard').getAttribute('aria-label'), saved: ${SAVED} }); })()`);
  ok(r.F && r.F.v === r.V && r.F.diff === 'rookie' && r.F.missions === 0 && r.F.active === null, `a new Rookie run is saved under its own key (${JSON.stringify(r.F)})`);
  ok(r.hub && /Graf Zeppelin/.test(r.info) && /Rookie/.test(r.info) && /^Sortie 1: /.test(r.brief), `the hub shows the fortress and the next sortie ("${r.info}" "${r.brief}")`);
  ok(r.saved === 2, 'choosing the run\'s difficulty leaves the player\'s own saved difficulty (Ace)'); }

// ---------- 2 and 3a. a sortie, cleared ----------
{ const m = await J(A, `(() => { const c = document.getElementById('fortMap'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, cols = new Set(); for (let i = 0; i < d.length; i += 4) cols.add(d[i] << 16 | d[i + 1] << 8 | d[i + 2]);
    const F = fortressLoad(), b = Fortress.brief(F, fortSel, fortCompose), P = Fortress.picture(F), t = P.locations.find(l => l.id === b.target) || { id: b.target, name: 'unexplored ground', kit: b.kit }; /* (the picked situation may be a radar contact over unexplored ground) */
    return JSON.stringify({ cols: cols.size, yellow: cols.has(0xffd040), b, t, brief: document.getElementById('fortCard').getAttribute('aria-label'), info: document.getElementById('fortInfo').textContent, at: P.locations.find(l => l.id === P.pos).name }); })()`);
  ok(m.cols >= 6 && m.yellow, `the hub draws the battlefield (${m.cols} colours) with the next patrol's place framed`);
  ok(m.brief.includes(m.t.name) && m.info.includes('at ' + m.at), `it names the next patrol's place and where Graf Zeppelin lies ("${m.brief}" "${m.info}")`);
  globalThis.M1T = m.t; }
{ const r = await J(A, `(() => { document.getElementById('fortGo').click(); const S = run.sortie;
    const o = { state: app.state, tag: S && S.fortress, kit: S && S.daily && S.daily.kit, ranked: run.ranked, lb: lbEligible(), conts: maxCont(), diff: settings.diff, runDiff: run.diff, saved: ${SAVED}, msg: app.msg && app.msg.a, active: ${FORT}.active, hub: document.getElementById('fortAsk').classList.contains('open') };
    o.run = SF.run(900); saveSettings(); o.savedMid = ${SAVED}; o.hi = hi; return JSON.stringify(o); })()`);
  ok(r.state === 'play' && r.tag && r.tag.id === 'M1' && r.tag.n === 1 && r.tag.target === globalThis.M1T.id && r.kit === globalThis.M1T.kit, `Launch flies sortie M1 over its place, in that place's climate (${JSON.stringify(r.tag)}, ${r.kit})`);
  ok(r.active && r.active.id === 'M1' && !r.hub, 'the sortie is the run\'s active one; the hub is closed');
  ok(r.ranked === false && r.lb === false && r.conts === 0, 'never ranked, not eligible for the board, no continues');
  ok(r.diff === 0 && r.runDiff === 0 && r.saved === 2 && r.savedMid === 2, `it flies at the run's difficulty (${r.diff}) and the player's stays saved (${r.saved}, ${r.savedMid} after saving Settings mid-sortie)`);
  ok(r.msg === 'FORTRESS RUN' && r.run === 'ok', `its banner is the Fortress Run's; it flies (${r.run})`);
  ok(r.hi === 123456, 'the best score is untouched'); }
{ const r = await J(A, `(() => { if (!app.results) app.results = { lines: [], done: true }; finishResults(); const fn = app.fade && app.fade.fn === fortressCleared; app.fade.fn(); const q = id => document.getElementById(id);
    const o = { fn, state: app.state, diff: settings.diff, saved: ${SAVED}, hub: q('fortAsk').classList.contains('open'), deb: q('fortDebrief').textContent, F: ${FORT}, sortie: run.sortie };
    fortressEnd('cleared'); o.again = ${FORT}.history.length; o.loops = localStorage.getItem('starfall-loops'); return JSON.stringify(o); })()`);
  ok(r.fn, 'after the results a Fortress Run sortie goes to the fortress, not the Campaign\'s next level');
  ok(r.state === 'title' && r.hub && /cleared/.test(r.deb) && (r.deb.includes(globalThis.M1T.name) || globalThis.M1T.name === 'unexplored ground'), `the title comes back with the hub and its debrief, naming the place ("${r.deb}")`);
  ok(r.diff === 2 && r.saved === 2, 'the player\'s own difficulty is back');
  ok(r.F.active === null && r.F.history.length === 1 && r.F.history[0].result === 'cleared' && r.F.history[0].id === 'M1', 'the outcome is in the run\'s history');
  ok(r.again === 1, 'a second end of the same sortie changes nothing');
  ok(r.loops === '3', 'the loop count is untouched'); }

// ---------- 3b. lost ----------
{ const r = await J(A, `(() => { document.getElementById('fortGo').click(); SF.run(300); const o = { tag: run.sortie.fortress.id, conts: maxCont() }; gameOver(); o.over = app.state; o.F = ${FORT}; toTitle();
    const q = id => document.getElementById(id); o.hub = q('fortAsk').classList.contains('open'); o.deb = q('fortDebrief').textContent; o.diff = settings.diff; return JSON.stringify(o); })()`);
  const h = r.F.history[r.F.history.length - 1];
  ok(r.tag === 'M2' && r.conts === 0 && r.over === 'over', 'sortie M2: with no continues a game over ends it');
  ok(h && h.id === 'M2' && h.result === 'lost' && r.F.active === null, 'it is recorded as lost');
  ok(r.hub && /lost/.test(r.deb) && r.diff === 2, `the title brings the hub back with the debrief ("${r.deb}"), the player's difficulty back`); }

// ---------- 3c. withdrawn ----------
{ const r = await J(A, `(() => { document.getElementById('fortGo').click(); SF.run(300); const o = { tag: run.sortie.fortress.id }; showPauseMenu(true); document.getElementById('pmQuit').click();
    const q = id => document.getElementById(id); o.state = app.state; o.F = ${FORT}; o.hub = q('fortAsk').classList.contains('open'); o.deb = q('fortDebrief').textContent; o.diff = settings.diff; return JSON.stringify(o); })()`);
  const h = r.F.history[r.F.history.length - 1];
  ok(r.tag === 'M3' && r.state === 'title' && h.id === 'M3' && h.result === 'withdrawn' && !h.abandoned, 'sortie M3: Pause > Quit is a withdrawal');
  ok(r.hub && /withdrawn/.test(r.deb) && r.diff === 2, 'the hub shows it; the player\'s difficulty is back'); }

// ---------- 6. restart ----------
{ const r = await J(A, `(() => { document.getElementById('fortGo').click(); SF.run(300); const a = run.sortie.fortress.id, segs = JSON.stringify(run.sortie.segs); restartStage();
    return JSON.stringify({ a, b: run.sortie.fortress && run.sortie.fortress.id, same: JSON.stringify(run.sortie.segs) === segs, active: ${FORT}.active, diff: settings.diff, saved: ${SAVED}, frames: run.frames }); })()`);
  ok(r.a === 'M4' && r.b === 'M4' && r.same && r.active && r.active.id === 'M4', 'Pause > Restart flies the same sortie again, still the active one and tagged');
  ok(r.diff === 0 && r.saved === 2, 'still at the run\'s difficulty, the player\'s kept'); }

// ---------- 4. never reported back ----------
{ const r = await J(A, `(() => { toTitle(); clearResume(); const before = ${FORT}.active; openFortress(); const F = ${FORT}, h = F.history[F.history.length - 1];
    return JSON.stringify({ before, active: F.active, h, deb: document.getElementById('fortDebrief').textContent, diff: settings.diff }); })()`);
  ok(r.before && r.before.id === 'M4' && r.active === null && r.h.id === 'M4' && r.h.result === 'withdrawn' && r.h.abandoned, 'a sortie left without an end (no resume record) counts as withdrawn when the hub opens');
  ok(/never reported back/.test(r.deb) && r.diff === 2, `the hub says so ("${r.deb}")`); }

// ---------- 8. situations ----------
{ const r = await J(A, `(() => { closeFortress(); openFortress(); const F0 = fortressLoad(), sits = Fortress.situations(F0), btns = [...document.querySelectorAll('#fortSits button')];
    const o = { n: btns.length, want: sits.length, disabledOk: btns.every((b, i) => b.disabled === !sits[i].reach), keysOk: btns.every((b, i) => b.dataset.key === sits[i].key), step0: F0.step };
    document.getElementById('fortHold').click(); const F1 = fortressLoad(); o.step1 = F1.step; o.reports = document.getElementById('fortDebrief').textContent; o.logged = F1.log.filter(e => e.step === F1.step).length;
    let F = F1, k = 0; while (!Fortress.situations(F).some(q => q.reach && q.side !== 'patrol') && k++ < 12) { document.getElementById('fortHold').click(); F = fortressLoad(); }
    const q = Fortress.situations(F).find(q => q.reach && q.side !== 'patrol'); o.found = !!q; if (!q) return JSON.stringify(o);
    document.querySelector('#fortSits button[data-key="' + q.key + '"]').click(); o.pressed = document.querySelector('#fortSits button[data-key="' + q.key + '"]').getAttribute('aria-pressed');
    o.brief = document.getElementById('fortCard').getAttribute('aria-label'); const b = Fortress.brief(fortressLoad(), q.key, fortCompose); o.b = b; o.stepLaunch = fortressLoad().step;
    document.getElementById('fortGo').click(); const S = run.sortie; o.tag = S.fortress; o.encs = (S.encPlan || []).map(e => e.id); o.dailySub = S.daily.sub; o.diff = settings.diff;
    SF.run(300); showPauseMenu(true); document.getElementById('pmQuit').click(); const F2 = fortressLoad(); o.after = { step: F2.step, last: F2.history[F2.history.length - 1] }; return JSON.stringify(o); })()`);
  ok(r.n === r.want && r.disabledOk && r.keysOk, `the hub lists every situation (${r.n}), out-of-reach ones disabled`);
  ok(r.step1 === r.step0 + 1 && r.logged > 0 ? r.reports.length > 0 : r.step1 === r.step0 + 1, `Hold position moves the world one step (${r.step0} -> ${r.step1}) and reports it ("${r.reports}")`);
  if (ok(r.found, 'within 12 steps a formation comes within reach')) {
    ok(r.pressed === 'true' && /^Sortie \d+: (Intercept|Meet|Investigate)/.test(r.brief), `picking it shows its brief ("${r.brief}")`);
    ok(r.tag.key === r.b.key && r.tag.purpose === r.b.purpose && r.tag.formation === r.b.formation && r.tag.target === r.b.target && r.tag.sub === r.b.sub, `it flies with its purpose (${r.tag.purpose}, ${r.tag.formation} over ${r.tag.target}, sub-seed ${r.tag.sub})`);
    ok(r.b.fits.every(id => r.encs.includes(id)) && r.dailySub === r.b.sub, `its sortie holds the promised encounters (${r.b.fits.join(', ') || 'none in this climate'}; plan ${r.encs.join(', ')}) and saves its sub-seed for resume`);
    ok(r.after.step === r.stepLaunch + 1, `its end moves the world one step on (${r.stepLaunch} -> ${r.after.step})`);
    ok(r.after.last.purpose === r.b.purpose && r.after.last.target === r.b.target && r.after.last.result === 'withdrawn', 'and is recorded with its purpose and place'); } }

// ---------- 9. the challenge ----------
{ const FACTS_FILE = new URL('./fortress-enc-facts.json', import.meta.url), live = await peek(A, 'JSON.stringify(Fortress.encounterFacts(ENC), null, 1)');
  if (process.argv.includes('--update-facts')) writeFileSync(FACTS_FILE, live + '\n');
  let kept = ''; try { kept = readFileSync(FACTS_FILE, 'utf8').trim(); } catch (e) {}
  ok(kept === live.trim(), 'tests/fortress-enc-facts.json (the Node test\'s encounter facts) is the game\'s ENC (if not: node tests/fortress.mjs --update-facts)'); }
{ const r = await J(A, `(() => { closeFortress(); openFortress(); const F = fortressLoad(), shown = {}, want = {};
    for (const btn of document.querySelectorAll('#fortSits button')) { const t = btn.querySelector('.chal'); if (t) shown[btn.dataset.key] = t.dataset.label; }
    for (const q of Fortress.situations(F).filter(q => q.reach)) want[q.key] = fortChallengeOf(F, Fortress.brief(F, q.key, fortCompose)).label;
    const chal = document.getElementById('fortChal').dataset.tip;
    const G = JSON.parse(JSON.stringify(F)); G.diff = G.diff === 'ace' ? 'rookie' : 'ace'; fortressSave(G); openFortress(); const shown2 = {};
    for (const btn of document.querySelectorAll('#fortSits button')) { const t = btn.querySelector('.chal'); if (t) shown2[btn.dataset.key] = t.dataset.label; }
    const chal2 = document.getElementById('fortChal').dataset.tip; fortressSave(F); openFortress();
    return JSON.stringify({ shown, want, chal, shown2, chal2 }); })()`);
  ok(Object.keys(r.want).length > 0 && JSON.stringify(r.shown) === JSON.stringify(r.want), `every situation in reach shows its challenge, as the core works it out (${JSON.stringify(r.shown)})`);
  ok(/^Challenge: (Low|Moderate|High|Extreme)\. Main threat: .+\.$/.test(r.chal), `the brief names the category and main threat ("${r.chal}")`);
  ok(JSON.stringify(r.shown2) === JSON.stringify(r.shown) && r.chal2 === r.chal, 'another mode difficulty changes no challenge'); }

// ---------- 10. consequences ----------
{ const r = await J(A, `(() => { closeFortress(); openFortress(); const q = id => document.getElementById(id); q('fortQuit').click(); q('fortQuit').click(); document.querySelector('#fortNew [data-fd="rookie"]').click(); /* (a fresh run: the earlier sections left this one battered) */
    { const F0 = fortressLoad(), all = Fortress.worldOf(F0.seed).locations.map(l => l.id); F0.explored = all; F0.sight = Object.fromEntries(all.map(id => [id, 9999])); Object.assign(F0.upgrades, { radar: 1, guns: 2 }); /* (only these two: the run's other upgrades stay as they are) */ fortressSave(F0); openFortress(); } /* (this section tests consequences, not the fog or the pressure: the whole map is lit, the radar mast reaches far and the guns stop most strikes) */
    const o = { info: q('fortInfo').textContent, brief: q('fortCard').getAttribute('aria-label') };
    let F = fortressLoad(), k = 0; const convoyInReach = F => Fortress.situations(F).find(s => s.reach && s.side === 'opportunity');
    while (!convoyInReach(F) && k++ < 25) { q('fortHold').click(); F = fortressLoad(); }
    const s = convoyInReach(F); o.found = !!s; if (!s || F.over) return JSON.stringify(o);
    q('fortSits').querySelector('button[data-key="' + s.key + '"]').click(); o.stakes = q('fortCard').getAttribute('aria-label'); const orbs0 = F.orbs, conv = F.formations.find(f => f.id === s.formation);
    q('fortGo').click(); SF.run(200); if (!app.results) app.results = { lines: [], done: true }; finishResults(); app.fade.fn();
    const G = fortressLoad(); o.gone = !G.formations.some(f => f.id === conv.id); o.orbs = G.orbs - orbs0; o.cargo = Fortress.pressure(G).cargo; o.replace = Fortress.pressure(G).replace; /* (the run's own numbers: milestone 9) */ o.convStrength = conv.strength; o.deb = q('fortDebrief').textContent; o.info2 = q('fortInfo').textContent;
    closeFortress(); openFortress(); const H = fortressLoad(); if (H.over) { o.sunkFirst = true; return JSON.stringify(o); } /* (the holds may have let an assault sink it) */
    q('fortSits').querySelector('button[data-key="patrol"]').click(); q('fortGo').click(); SF.run(200);
    gameOver(); toTitle(); const L = fortressLoad(); o.lostCost = H.orbs - L.orbs; o.lostWant = Math.min(Fortress.pressure(H).replace, H.orbs); o.lostDeb = q('fortDebrief').textContent;
    return JSON.stringify(o); })()`);
  ok(/Hull \d+\/10, \d+ Orbs\. Enemy Orb stock \d+\./.test(r.info), `the hub shows the hull, the Orbs and the enemy's stock ("${r.info}")`);
  if (ok(r.found, 'within 25 steps an Orb convoy comes within reach')) {
    ok(r.stakes.includes('Clear it to destroy it and capture its ' + r.cargo + ' Orbs.'), `its brief says what is at stake ("${r.stakes}")`);
    ok(r.convStrength <= 2 && r.gone && r.orbs === r.cargo, `cleared, the interception destroys the convoy and captures its ${r.cargo} Orbs (+${r.orbs})`);
    ok(r.deb.includes('destroyed: ' + r.cargo + ' Orbs captured.'), `the debrief says so ("${r.deb}")`);
    if (r.sunkFirst) console.log('note: the run sank before the lost-sortie check; it was skipped this time');
    else ok(r.lostCost === r.lostWant && (r.replace ? /cost \d+ Orbs? to replace/.test(r.lostDeb) : /The aircraft was lost\./.test(r.lostDeb)), `a lost sortie costs the difficulty's replacement (${r.replace}; paid ${r.lostCost}: "${r.lostDeb}")`); } }
{ const r = await J(A, `(() => { closeFortress(); openFortress(); const q = id => document.getElementById(id); q('fortQuit').click(); q('fortQuit').click(); document.querySelector('#fortNew [data-fd="rookie"]').click(); /* (a fresh run of its own) */
    const F = fortressLoad(); F.hull = 1; fortressSave(F); let k = 0;
    openFortress(); while (!fortressLoad().over && k++ < 40) q('fortHold').click(); const G = fortressLoad();
    const o = { over: G.over, hull: G.hull, info: q('fortInfo').textContent, brief: q('fortCard').getAttribute('aria-label'), sits: q('fortSits').children.length, go: q('fortGo').disabled, hold: q('fortHold').disabled, quit: q('fortQuit').disabled, deb: q('fortDebrief').textContent };
    q('fortQuit').click(); q('fortQuit').click(); o.fresh = !q('fortNew').hidden && localStorage.getItem('feuervogel-fortress') === null; q('fortBack').click(); return JSON.stringify(o); })()`);
  ok(r.over === 'sunk' && r.hull === 0, 'a hull struck to 0 ends the run');
  ok(/is lost/.test(r.info) && /Graf Zeppelin is lost\./.test(r.deb) && /run is over/.test(r.brief), `the hub says so ("${r.info}" "${r.brief}")`);
  ok(r.sits === 0 && r.go && r.hold && !r.quit, 'it offers no sortie and no hold; Abandon stays');
  ok(r.fresh, 'Abandon begins a new run');
  await peek(A, "document.getElementById('sFort').click(), document.querySelector('#fortNew [data-fd=\"rookie\"]').click(), closeFortress(), 0"); }

// ---------- 11. development ----------
{ const r = await J(A, `(() => { closeFortress(); openFortress(); const q = id => document.getElementById(id); q('fortQuit').click(); q('fortQuit').click(); document.querySelector('#fortNew [data-fd="rookie"]').click();
    const F = fortressLoad(); F.orbs = 20; F.hull = 6; fortressSave(F); openFortress(); const seen = el => el.getClientRects().length > 0; /* (really shown, not only marked) */ const o = { hiddenFirst: !seen(q('fortUps')) }; q('fortDev').click(); o.shown = seen(q('fortUps'));
    const up = id => q('fortUps').querySelector('[data-up="' + id + '"]'); o.labels = [...q('fortUps').children].map(b => b.getAttribute('aria-label')); o.tips = [...q('fortUps').children].every(b => b.dataset.tip && b.querySelector('canvas'));
    const tap = b => { b.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true })); b.click(); }, o0 = fortressLoad().orbs; tap(up('repair')); o.firstTap = [fortressLoad().orbs === o0, !q('fortTip').hidden && q('fortTip').textContent === up('repair').dataset.tip]; tap(up('repair')); o.secondTap = fortressLoad().orbs === o0 - Fortress.REPAIR_COST; const R = fortressLoad(); R.orbs = o0; R.hull = 6; fortressSave(R); openFortress(); q('fortDev').click();
    const reach0 = Fortress.situations(fortressLoad()).filter(x => x.reach).length;
    up('repair').click(); let G = fortressLoad(); o.repair = [G.hull, G.orbs, 6 + Fortress.pressure(G).repairHull];
    up('radar').click(); G = fortressLoad(); o.radar = [G.upgrades.radar, G.orbs, Fortress.reachOf(G)]; o.reach = [reach0, Fortress.situations(G).filter(x => x.reach).length];
    up('hangar').click(); up('hangar').click(); G = fortressLoad(); o.hangar = [G.upgrades.hangar, G.orbs]; o.radarBuilt = up('radar').disabled && /built/.test(up('radar').getAttribute('aria-label'));
    o.deb = q('fortDebrief').textContent; o.unaffordable = up('guns').disabled;
    q('fortSits').querySelector('button[data-key="patrol"]').click(); const base = DIFF.bombs[Fortress.ACTION[G.diff]]; q('fortGo').click();
    o.start = { bombs: run.bombs, base, lvl: player.lvl }; SF.run(120); restartStage(); o.restart = { bombs: run.bombs, lvl: player.lvl };
    showPauseMenu(true); q('pmQuit').click();
    const pn = document.querySelector('#fortAsk .panel'); o.scroll = { style: getComputedStyle(pn).overflowY, tall: pn.scrollHeight > pn.clientHeight }; pn.scrollTop = pn.scrollHeight;
    const go = q('fortGo').getBoundingClientRect(), box = pn.getBoundingClientRect(); o.barSeen = go.top >= box.top && go.bottom <= box.bottom + 1; pn.scrollTop = 0; go.top;
    const go0 = q('fortGo').getBoundingClientRect(); o.barSeen0 = go0.bottom <= pn.getBoundingClientRect().bottom + 1;
    return JSON.stringify(o); })()`);
  ok(r.scroll.style === 'auto', `the hub scrolls when it is taller than the screen (overflow ${r.scroll.style}, taller: ${r.scroll.tall})`);
  ok(r.barSeen && r.barSeen0, 'Launch and Hold stay in view at the top and the bottom of the scroll');
  ok(r.hiddenFirst && r.shown && r.labels.length === 5 && r.tips, `Develop opens the list, symbols with tooltips: ${r.labels.join(' | ')}`);
  ok(r.firstTap[0] && r.firstTap[1] && r.secondTap, `on a touch screen the first tap shows what a tile is, the second buys it (${JSON.stringify(r.firstTap)} ${r.secondTap})`);
  ok(r.repair[0] === r.repair[2] && r.repair[1] === 18, `a repair spends 2 Orbs for the difficulty's hull (hull ${r.repair[0]}, ${r.repair[1]} Orbs)`);
  ok(r.radar[0] === 1 && r.radar[1] === 13 && r.radar[2] === 3 && r.reach[1] >= r.reach[0] && r.radarBuilt, `the radar mast costs 5 and reaches 3 places (situations in reach ${r.reach[0]} -> ${r.reach[1]})`);
  ok(r.hangar[0] === 2 && r.hangar[1] === 4, `the hangar's two levels cost 3 and 6 (${r.hangar[1]} Orbs left)`);
  ok(r.deb.includes('Hull repaired to ' + r.repair[2] + '.') && /Radar mast built/.test(r.deb) && /Hangar 2 built/.test(r.deb), `the hub reports what was built ("${r.deb}")`);
  ok(r.start.bombs === r.start.base + 1 && r.start.lvl >= 2, `the hangar arms the sortie: ${r.start.bombs} Novas (${r.start.base} + 1), weapon level ${r.start.lvl}`);
  ok(r.restart.bombs === r.start.base + 1 && r.restart.lvl >= 2, `and again after a restart (${r.restart.bombs} Novas, level ${r.restart.lvl})`); }

// ---------- 12. the fog of war ----------
{ const r = await J(A, `(() => { closeFortress(); openFortress(); const q = id => document.getElementById(id); q('fortQuit').click(); q('fortQuit').click(); document.querySelector('#fortNew [data-fd="rookie"]').click(); /* (Rookie: the resume section below flies this run) */
    const F = fortressLoad(), W = Fortress.worldOf(F.seed), P = Fortress.picture(F), hidden = W.locations.filter(l => !F.explored.includes(l.id));
    const text = q('fortAsk').textContent, c = q('fortMap'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let ash = 0;
    for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - d[i + 1]) < 6 && Math.abs(d[i + 1] - d[i + 2]) < 10 && d[i] > 60 && d[i] < 110) ash++;
    const o = { places: P.locations.length, all: W.locations.length, hiddenNamed: hidden.filter(l => text.includes(l.name)).map(l => l.name), ash: ash / (d.length / 4) };
    const sits = Fortress.situations(F); o.sitsKnown = sits.every(s => s.side === 'patrol' || Fortress.knowledge(F, W, s.target)); const tgt = sits.find(s => s.reach && s.side === 'patrol').target;
    q('fortSits').querySelector('button[data-key="patrol"]').click(); q('fortGo').click(); SF.run(200); showPauseMenu(true); q('pmQuit').click();
    const G = fortressLoad(), around = [tgt].concat(Fortress.neighbours(W, tgt).map(l => l.id)); o.revealed = around.every(id => G.explored.includes(id)); o.lit = around.every(id => G.sight[id] === G.step - 1 + Fortress.SIGHT_STEPS);
    o.places2 = Fortress.picture(G).locations.length; let H = G; for (let k = 0; k < Fortress.SIGHT_STEPS + 1; k++) H = Fortress.hold(H);
    o.stillExplored = around.every(id => H.explored.includes(id)); o.faded = around.every(id => !(H.sight[id] >= H.step));
    fortressSave(G); openFortress(); return JSON.stringify(o); })()`);
  ok(r.places < r.all, `a new run knows ${r.places} of ${r.all} places`);
  ok(r.ash > 0.25, `the map is ash grey beyond what is known (${Math.round(r.ash * 100)} % of it)`);
  ok(r.hiddenNamed.length === 0, `the hub names no unexplored place${r.hiddenNamed.length ? ' (named: ' + r.hiddenNamed.join(', ') + ')' : ''}`);
  ok(r.sitsKnown, 'every situation is something the player knows of');
  ok(r.revealed && r.places2 >= r.places, `a sortie reveals its place and those around it (${r.places} -> ${r.places2} places known; some may have been known already), even withdrawn`);
  ok(r.lit && r.stillExplored && r.faded, `it shows the enemy there for ${2} steps; the ground stays explored, the sight fades`); }

// ---------- 13. moving ----------
{ const r = await J(A, `(() => { closeFortress(); openFortress(); const q = id => document.getElementById(id), F = fortressLoad(), list = Fortress.moves(F);
    const seen = el => el.getClientRects().length > 0; const o = { hidden: !seen(q('fortMoves')) }; q('fortMoveBtn').click(); o.shownMoves = seen(q('fortMoves')); const btns = [...q('fortMoves').querySelectorAll('button')]; o.n = btns.length; o.want = list.length; o.ids = btns.map(b => b.dataset.move).join() === list.map(m => m.id).join();
    const to = list[0].id; btns[0].click(); const G = fortressLoad(); o.pos = G.pos === to; o.step = G.step - F.step; o.explored = G.explored.length - F.explored.length; o.deb = q('fortDebrief').textContent; o.name = (Fortress.picture(G).locations.find(l => l.id === to) || {}).name;
    o.pursue = G.formations.filter(f => f.kind === 'assault').every(f => f.to === G.pos); o.closed = q('fortMoves').hidden;
    const H = fortressLoad(); H.orbs += 4; fortressSave(H); openFortress(); q('fortDev').click(); q('fortUps').querySelector('[data-up="engines"]').click(); const E = fortressLoad(); o.engines = E.upgrades.engines;
    o.far = Fortress.moves(E).some(m => m.steps === 2) || Fortress.moves(E).length === E.explored.length - 1; q('fortDev').click();
    return JSON.stringify(o); })()`);
  ok(r.hidden && r.shownMoves && r.n === r.want && r.n > 0 && r.ids, `Move opens a list of the places Graf Zeppelin can reach (${r.n}), hidden until asked for`);
  ok(r.pos && r.step === 1 && r.explored >= 0 && r.closed, 'a move takes Graf Zeppelin there in one step');
  ok(r.deb.includes('Graf Zeppelin moved to ' + r.name), `and is reported ("${r.deb}")`);
  ok(r.pursue, 'assault groups head for its new place');
  ok(r.engines === 1 && r.far, 'engines let it move two places in a step'); }

// ---------- 14. the goal ----------
{ const r = await J(A, `(() => { closeFortress(); openFortress(); const q = id => document.getElementById(id); q('fortQuit').click(); q('fortQuit').click(); document.querySelector('#fortNew [data-fd="rookie"]').click();
    const o = { hint: q('fortInfo').textContent.includes('sky fortress lies somewhere in the north') }; const F = fortressLoad(), W = Fortress.worldOf(F.seed), sky = Fortress.skyfortOf(W);
    o.hidden = !Fortress.situations(F).some(s => s.key === 'skyfort');
    const G = JSON.parse(JSON.stringify(F)); G.pos = Fortress.neighbours(W, sky)[0].id; G.explored = W.locations.map(l => l.id); fortressSave(G); openFortress(); /* (set up: Graf Zeppelin next to it, the map explored) */
    const btn = q('fortSits').querySelector('button[data-key="skyfort"]'); o.listed = !!btn && q('fortSits').firstElementChild === btn && !btn.disabled; btn.click();
    o.brief = q('fortCard').getAttribute('aria-label'); o.chal = q('fortChal').dataset.tip; q('fortGo').click(); o.tag = run.sortie.fortress.purpose; o.boss = run.sortie.bossVar && run.sortie.bossVar.kind;
    SF.run(120); if (!app.results) app.results = { lines: [], done: true }; finishResults(); app.fade.fn(); const H = fortressLoad();
    o.over = H.over; o.info = q('fortInfo').textContent; o.deb = q('fortDebrief').textContent; o.go = q('fortGo').disabled && q('fortHold').disabled; o.end = q('fortQuit').textContent;
    const seen = el => el.getClientRects().length > 0; o.noDev = !seen(q('fortDev')) && !seen(q('fortUps')) && !seen(q('fortMoveBtn')) && !seen(q('fortMoves'));
    q('fortQuit').click(); q('fortQuit').click(); document.querySelector('#fortNew [data-fd="rookie"]').click(); closeFortress(); /* (a fresh Rookie run for the sections below) */
    return JSON.stringify(o); })()`);
  ok(r.hint && r.hidden, 'unexplored, the sky fortress is only a hint: it lies somewhere in the north');
  ok(r.listed, 'explored and in reach, it is the first situation, the objective');
  ok(/Attack the enemy's sky fortress/.test(r.brief) && /the war is won/.test(r.brief), `its brief says what is at stake ("${r.brief}")`);
  ok(r.tag === 'attack' && r.boss === 'skyfort', `the sortie flies the sky fortress itself as its boss (${r.boss})`);
  ok(r.over === 'won' && /Victory/.test(r.info) && /The war is won/.test(r.deb) && !/found/.test(r.deb) && /1 sortie\./.test(r.info), `cleared, it wins the run, and pays no patrol's find ("${r.info}" "${r.deb}")`);
  ok(r.go && r.end === 'End run' && r.noDev, 'then the hub offers no sortie, hold, development or move, only End run'); }

// ---------- 15. the visual hub ----------
/* real taps on the map (the canvas scaled to the panel's width): a mark's map coordinates scaled by the canvas's box on the page */
async function tapMark(page, m) { const loc = page.locator('#fortMap'); await loc.scrollIntoViewIfNeeded(); const b = await loc.boundingBox();
  await page.mouse.click(b.x + m.x * b.width / 168, b.y + m.y * b.height / 150); }
{ const setup = await J(A, `(() => { closeFortress(); const q = id => document.getElementById(id), F = fortressLoad(), W = Fortress.worldOf(F.seed);
    F.explored = W.locations.map(l => l.id); F.sight = Object.fromEntries(F.explored.map(id => [id, 1e9])); const a = F.formations.find(f => f.kind === 'assault');
    a.at = Fortress.neighbours(W, F.pos)[0].id; a.to = F.pos; a.path = [F.pos]; if (!Fortress.validate(F)) return JSON.stringify({ bad: true }); fortressSave(F); /* (an assault group a step away, heading for Graf Zeppelin) */ fortSel = null; openFortress(); const due = Fortress.threatsDue(F), now = due.filter(t => t.eta <= 1).reduce((s, t) => s + t.damage, 0);
    const segs = [...q('fortStrip').querySelectorAll('.forthull i')], S = fortMapState, mark = S.marks.find(m => m.key === a.id);
    const moves = Fortress.moves(F).map(m => m.id), free = S.marks.find(m => !m.key && !m.zeppelin && moves.includes(m.place) && !Fortress.situations(F).some(s => s.target === m.place && s.reach && (s.formation === null || s.side === 'objective')) && S.marks.every(n => n === m || Math.hypot(n.x - m.x, n.y - m.y) > 2));
    return JSON.stringify({ id: a.id, hull: F.hull, step: F.step, segs: segs.length, lit: segs.filter(s => s.style.background !== 'rgb(58, 52, 72)').length, lose: segs.filter(s => s.className === 'lose').length, now,
      strip: q('fortStrip').getAttribute('aria-label'), alert: q('fortAlert').hidden ? null : q('fortAlert').getAttribute('aria-label'), pulse: fortPulseT !== 0, mark, free: free || null,
      line: q('fortCard').innerText.replace(/\s+/g, ' ').trim(), icons: q('fortAlert').querySelectorAll('canvas').length + q('fortBrief').querySelectorAll('canvas').length, full: q('fortCard').getAttribute('aria-label') }); })()`);
  ok(setup.segs === 10 && setup.lit === setup.hull && setup.lose === Math.min(setup.now, setup.hull) && setup.now > 0 && /^Hull \d+ of 10/.test(setup.strip), `the strip shows the hull as segments, the ones the next step would cost blinking (${setup.lit} lit, ${setup.lose} blinking)`);
  ok(setup.alert && new RegExp('Assault next step: hull −' + setup.now + '$').test(setup.alert) && setup.pulse, `an assault group a step away raises the alert, with the hull it would cost ("${setup.alert}")`);
  ok(setup.line.length < 40 && setup.full.length > 2 * setup.line.length && setup.icons >= 3, `the card and the alert are symbols, a place's name and figures; the full brief is their words for screen readers ("${setup.line}", ${setup.icons} symbols)`);
  ok(!!setup.mark, 'the assault group is a mark on the map');
  await tapMark(A, setup.mark);
  const t1 = await J(A, `(() => JSON.stringify({ sel: fortSel, pressed: (document.querySelector('#fortSits button[data-key="${setup.id}"]') || {}).ariaPressed, go: document.getElementById('fortGo').textContent }))()`);
  ok(t1.sel === setup.id && t1.pressed === 'true' && t1.go === 'Launch', `tapping its symbol selects its situation (${t1.sel})`);
  if (ok(!!setup.free, 'a place Graf Zeppelin can reach is a mark on the map')) {
    await tapMark(A, setup.free);
    const t2 = await J(A, `(() => { const q = id => document.getElementById(id), o = { sel: fortSel, go: q('fortGo').textContent, dis: q('fortGo').disabled }; q('fortGo').click(); const G = fortressLoad();
      o.pos = G.pos; o.step = G.step; closeFortress(); o.pulse = fortPulseT !== 0; return JSON.stringify(o); })()`);
    ok(t2.sel === 'place:' + setup.free.place && t2.go === 'Move here' && !t2.dis, `tapping a place in reach offers Move here (${t2.sel})`);
    ok(t2.pos === setup.free.place && t2.step === setup.step + 1, 'Move here takes Graf Zeppelin there in a step');
    ok(!t2.pulse, 'closing the hub stops the alert\'s blink'); } }

// ---------- 5. resume ----------
{ const R = await J(A, `(() => { closeFortress(); document.getElementById('fortGo').click(); SF.human(8, 15); const tag = run.sortie.fortress.id; let F = 0; /* (a fresh bot, as the resumed page has; its held arrows go across with the record, SF.humHeld) */
    for (F of [4200, 3600, 3000, 2400, 1800]) { SF.run(F); /* (the moments tests/daily.mjs saves at, where a snapshot can be taken) */ app.snap = null; snapNow(); if (app.snap) break; } saveResume(); const rec = localStorage.getItem('starfall-resume'), held = SF.humHeld();
    openFortress(); const kept = ${FORT}.active, hubGo = document.getElementById('fortGo').disabled && document.getElementById('fortQuit').disabled; closeFortress();
    const samples = [${DUMP}]; for (let f = 0; f < 900; f += 60) { const st = SF.run(60); samples.push(${DUMP}); if (st !== 'ok') break; }
    return JSON.stringify({ tag, rec, held, kept, hubGo, samples, fort: localStorage.getItem('feuervogel-fortress') }); })()`);
  const rec = JSON.parse(R.rec || 'null');
  ok(rec && rec.snap && rec.sortie && rec.sortie.fortress && rec.sortie.fortress.id === R.tag && rec.sortie.daily, `the resume record has a snapshot and the sortie's mission (${R.tag})`);
  ok(rec && rec.diff === 0, `the record carries the run's difficulty, Rookie (${rec && rec.diff})`);
  ok(R.kept && R.kept.id === R.tag && R.hubGo === true, 'while its resume record holds it, the hub keeps the sortie active: no new one, and the run cannot be abandoned');
  await A.close();
  /* a fresh page, as after the phone closed the game: the same saved data */
  const B = await freshPage(77);
  await peek(B, `(() => { localStorage.setItem('feuervogel-fortress', ${JSON.stringify(R.fort)}); localStorage.setItem('starfall-resume', ${JSON.stringify(R.rec)}); return 0; })()`);
  const G = await J(B, `(() => { SF.setMode('immortal'); SF.human(8, 15); settings.diff = 2; audio(); resumeRun(loadResume()); /* (audio on, as in page A, whose hub buttons started it, and as after a real Resume tap. Sound no longer changes a run, build 1.2.6.111: before it, a composed sortie's sound code could draw from the simulation's stream; docs/fortress-run-assessment.md, section 7) */ const exact = app.resumeT === 180 && !app.paused; for (let i = 0; i < 180; i++) update(); SF.humHeld(${JSON.stringify(R.held)}); /* (the bot's held arrows: tests/harness.js humHeld) */
    const o = { exact, tag: run.sortie && run.sortie.fortress && run.sortie.fortress.id, diff: settings.diff, saved: ${SAVED}, ranked: run.ranked, conts: maxCont() };
    const samples = [${DUMP}]; for (let f = 0; f < 900; f += 60) { const st = SF.run(60); samples.push(${DUMP}); if (st !== 'ok') break; } o.samples = samples;
    if (!app.results) app.results = { lines: [], done: true }; finishResults(); app.fade.fn(); o.F = ${FORT}; fortressEnd('cleared'); o.again = ${FORT}.history.length; o.diffAfter = settings.diff; return JSON.stringify(o); })()`);
  let first = -1; for (let i = 0; i < Math.min(R.samples.length, G.samples.length); i++) if (R.samples[i] !== G.samples[i]) { first = i; break; }
  ok(G.exact && first < 0 && R.samples.length === G.samples.length, `resumed in a fresh page it goes on exactly (${G.samples.length} samples over 900 frames${first >= 0 ? ', first difference at ' + first + ': ' + R.samples[first] + ' / ' + G.samples[first] : ''})`);
  ok(G.tag === R.tag && G.ranked === false && G.conts === 0, 'still the Fortress Run\'s sortie: tagged, never ranked, no continues');
  ok(G.diff === 0 && G.saved === 2, `at the run's difficulty (${G.diff}); the player's kept (${G.saved})`);
  const h = G.F.history[G.F.history.length - 1];
  ok(G.F.active === null && h.id === R.tag && h.result === 'cleared' && G.again === G.F.history.length, 'its end applies once');
  ok(G.diffAfter === 2, 'the player\'s difficulty is back afterwards');

  // ---------- 7. nothing left behind ----------
  const N = await J(B, `(() => { toTitle(); closeFortress(); startEnigma(1, true); const a = { tag: run.sortie.fortress, daily: run.sortie.daily, ranked: run.ranked, diff: settings.diff, conts: maxCont() }; SF.run(300); toTitle();
    startDaily('2026-11-17'); const b = { tag: run.sortie.fortress, daily: !!run.sortie.daily, diff: settings.diff, conts: maxCont() }; SF.run(300); toTitle();
    return JSON.stringify({ a, b, saved: ${SAVED}, F: ${FORT}.history.length }); })()`);
  ok(N.a.tag === undefined && N.a.daily === null && N.a.ranked === true && N.a.diff === 2 && N.a.conts === 2, `the Campaign afterwards: no Fortress tag, ranked, the player's difficulty, its continues (${JSON.stringify(N.a)})`);
  ok(N.b.tag === undefined && N.b.daily && N.b.diff === 2 && N.b.conts === 2, `a Daily Sortie afterwards: no Fortress tag, the player's difficulty, its continues (${JSON.stringify(N.b)})`);
  ok(N.saved === 2, 'the saved difficulty is still the player\'s');
  await B.close(); }

await browser.close();
console.log(bad ? `${bad} Fortress Run check(s) failed, ${passed} passed.` : `Fortress Run checks pass (${passed}).`);
process.exit(bad ? 1 : 0);
