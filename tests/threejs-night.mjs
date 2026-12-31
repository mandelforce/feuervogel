/* The Three.js demo (demos/threejs/), level 3 on its new night land (?land=valley): its scenes and the dive on the Night Hammer (demos/threejs/night-rules.js).
   Flown from start to end by a simple pilot: the scenes come in their order (the far gun's shells, the power station or the searchlight belt it feeds, the Shadow Wing, the ammunition train, the Hammer), the level is over in about five minutes.
   Then one thing at a time: a shell from beyond the horizon kills in its lane and not beside it; the turbine hall gone, the land and its searchlights are dark; a car of shells sets off the next; the dive: up, over, down, the camera
   straight above; pulled out late pays more; not at all, it is a crash that costs one life and the attack is flown again; off the mark the bomb misses.
   Serve the folder (python3 -m http.server), then: node tests/threejs-night.mjs   (about two minutes; STARFALL_URL for another server) */
import { chromium } from 'playwright';
const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/'), browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let ok = 0, bad = 0; const errors = [], check = (name, good, info) => { if (good) { ok++; if (process.argv.includes('--verbose')) console.log('ok   ' + name + '  ' + JSON.stringify(info)); } else { bad++; console.log('FAIL ' + name + '  ' + JSON.stringify(info)); } };
async function open(q) {
  const page = await browser.newPage({ viewport: { width: 200, height: 360 } }); page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE + 'demos/threejs/?level=3&land=valley&sound=0&quality=low&clouds=0' + q); await page.waitForFunction(() => window.__fv3 && __fv3.info && __fv3.info.state === 'play' && document.getElementById('loading').style.display === 'none', null, { timeout: 120000 });
  await page.evaluate(() => {
    const f = __fv3, B = f.B; f.opt.paused = true; window.sf = document.querySelector('iframe').contentWindow.__sf; window.N = 0; const D = B.NIGHT.dive;
    /* steers at the next enemy in range, out of a shell's lane; in the dive at the gun, round what is in the way, and pulls out at `late` px over the last moment (null: never) */
    window.late = 90; window.pilot = () => { const n = B.night3(), k = B.keys, P = f.info.p; k.arrowdown = k.arrowup = k.arrowleft = k.arrowright = false; if (!P || P.dead || !n) return; const h = n.high;
      if (h) { if (h.st !== 'dive') return; let tx = h.gx + (window.aside || 0), ty = h.gy; if (!window.aside) for (const o of [...h.hz, ...h.shells]) if (!o.gone && o.x !== null && Math.hypot(P.x - o.x, P.y - o.y) < (o.k === 'balloon' && h.alt < o.h ? 9 : o.r + 9)) { tx = P.x + (P.x - o.x || 1) * 9; ty = P.y + (P.y - o.y || 1) * 9; }
        if (P.x < tx - 2) k.arrowright = true; if (P.x > tx + 2) k.arrowleft = true; if (h.open) { if (late !== null && h.alt < D.floor + late) k.arrowdown = true; } else { if (P.y < ty - 2) k.arrowdown = true; if (P.y > ty + 2) k.arrowup = true; } return; }
      let x = sf('(() => { const e = world.enemies.find(e => e.type === "boss" && !e.dying); if (e) { const L = e.parts.filter(p => !p.dead && !p.off); L.sort((a, b) => Math.abs(e.x + a.ox - player.x) - Math.abs(e.x + b.ox - player.x)); return L[0] ? e.x + L[0].ox : null; } const L = world.enemies.filter(e => !e.dead && !e.dying && (!e.harmless || e.train || e.type === "wing") && e.y > 0 && e.y < player.y - 20 && Math.abs(e.x - 224) < 200); L.sort((a, b) => b.y - a.y); return L[0] ? L[0].x : null; })()');
      const s = n.shell; if (s && Math.abs(P.x - s.x) < 44) x = P.x + (P.x >= s.x ? 40 : -40); if (x !== null) { if (P.x < x - 3) k.arrowright = true; if (P.x > x + 3) k.arrowleft = true; } };
    window.go = (max, until) => { for (let i = 0; i < max; i++) { pilot(); f.step(1); N++; if (N % 4 === 0) f.groundWork(); if (N % 120 === 0) f.draw(); const q = B.night3(); if (until(q, f.info)) return true; } return false; };
    window.boss = () => B.night3().boss; });
  return page;
}
/* 1: the whole level */
async function flight() {
  const page = await open('&god=1'), o = { seen: [], st: [], end: 0 };
  Object.assign(o, await page.evaluate(() => { const o = { seen: [], st: [], shells: 0, top: 0 }; let was = 0, end = 0; const note = k => { if (!o.seen.includes(k)) o.seen.push(k); };
    for (let i = 0; i < 24000 && !end; i++) { sf('player.lvl = Math.max(2, player.lvl); 0'); go(1, () => true); const n = __fv3.B.night3(); if (!n) break; if (n.shell && !was) o.shells++; was = !!n.shell; if (n.shell) note('shell'); if (n.lamps.length || n.dark) note('belt'); if (n.train && n.train.on) note('train'); if (i % 30 === 0 && sf('world.enemies.some(e => e.type === "wing")')) note('wing');
      if (n.boss) { note('boss'); const k = n.boss.st + n.boss.stage; if (o.st[o.st.length - 1] !== k) o.st.push(k); if (n.high) o.top = Math.max(o.top, n.high.alt); } else if (o.seen.includes('boss')) end = N / 60; }
    return { ...o, end, warn: __fv3.B.warn }; })); await page.close(); return o;
}
/* 2: one thing at a time */
async function lanes() {
  const page = await open('&at=80'); const o = await page.evaluate(() => { const f = __fv3, out = {}; const B = f.B; window.pilot = () => { const n = B.night3(); sf('world.ebul.length = 0; for (const e of world.enemies) if (e.type !== "search") e.dead = true; 0'); const s = n && n.shell; if (s && s.k !== 'seek') sf('player.x = ' + (s.x + off) + '; player.inv = 0; 0'); };
    window.off = 40; const l0 = f.info.lives; out.came = go(1500, n => n.shell && n.shell.k === 'lock'); go(200, n => !n.shell); out.beside = l0 - f.info.lives; out.paid = B.night3().dodged; out.holes = B.night3().holes; window.off = 6; out.again = go(3000, n => n.shell && n.shell.k === 'lock'); go(200, (n, i) => !n.shell); out.inLane = l0 - f.info.lives; return out; }); await page.close(); return o;
}
async function dark() {
  const page = await open('&at=1700&god=1'); const o = await page.evaluate(() => { const f = __fv3, B = f.B, out = {}; go(120, () => false); out.lamps = B.night3().lamps.length; for (const b of B.works().list) if (b.it.label === 'Turbine hall') b.dead = true; go(400, n => n.dark && !n.dark.go); out.after = B.night3().lamps.length; const d = B.night3().dark; out.dark = d && [d.a, d.b]; return out; }); await page.close(); return o;
}
async function train() {
  const page = await open('&at=2660&god=1'); const o = await page.evaluate(() => { const f = __fv3, B = f.B, out = {}; sf('world.midDone = true; world.enemies.length = 0; world.enc = null; 0'); window.pilot = () => sf('world.shots.length = 0; for (const e of world.enemies) if (e.type === "wing") e.dead = true; 0'); out.came = go(900, n => n.train && n.train.on); go(330, () => false); const T = B.night3().train; out.y = T.loco.y; out.cars = T.cars.filter(e => !e.dead).length; sf('{ const e = world.enemies.find(e => e.type === "ammocar" && !e.dead && e.scripted); if (e) { e.hp = 0; kill(e); } } 0'); go(110, () => false); out.left = T.cars.filter(e => !e.dead).length; out.burnt = B.night3().burnt; return out; }); await page.close(); return o;
}
async function dives() {
  const page = await open('&at=4300'); const o = await page.evaluate(() => { const f = __fv3, B = f.B, out = { k: [] }, D = B.NIGHT.dive; const calm = 'player.inv = 0; world.ebul.length = 0; for (const e of world.enemies) if (e.type !== "boss") e.dead = true; 0', fly = window.pilot;
    window.pilot = () => { const n = B.night3(); if (n && n.high) { n.high.hz.length = 0; n.high.shells.length = 0; n.high.fire.length = 0; } sf(calm); if (!n || !n.high) sf('player.inv = 60; 0'); fly(); };
    const next = () => { go(1500, n => n.boss && (n.boss.st === 'run' || n.boss.st === 'low')); sf('{ const e = world.enemies.find(e => e.nh); e.nh.t = 5000; } 0'); return go(900, n => n.high && n.high.st === 'dive'); }, stage = () => boss() && boss().stage;
    out.up = next(); out.alt = B.night3().high.alt; go(60, () => false); f.draw(); const c = f.camera; out.down = [c.rotation.x, c.position.y > f.info.H + 1500, f.ov.width > 0];
    window.late = null; go(900, n => !n.high); out.first = stage(); /* (the first time it pulls out by itself) */
    const l0 = f.info.lives; next(); go(900, n => !n.high); out.crash = [l0 - f.info.lives, stage(), B.night3().crashed]; go(400, (n, i) => i.p && !i.p.dead);
    window.late = 90; window.aside = 70; next(); go(900, n => n.high && n.high.st === 'pull'); out.miss = B.night3().high.hit; go(300, n => !n.high); out.missStage = stage(); window.aside = 0;
    window.late = 45; next(); go(900, n => n.high && n.high.st === 'pull'); out.k.push(B.night3().high.k); const s0 = f.info.score; go(300, n => !n.high); out.pay = f.info.score - s0; out.second = stage();
    window.late = 260; next(); go(900, n => n.high && n.high.st === 'pull'); out.k.push(B.night3().high.k); go(400, n => !n || !n.boss); out.won = !B.night3() || !B.night3().boss; f.draw(); out.back = [Math.abs(f.camera.fov - 40) < 0.01, f.camera.position.y < 700]; out.warn = B.warn; return out; }); await page.close(); return o;
}
async function places() {
  const page = await open('&at=1270&god=1'); const o = await page.evaluate(() => { const f = __fv3, B = f.B, out = {}; window.pilot = () => sf('world.shots.length = 0; for (const e of world.enemies) if (e.type === "wing") e.dead = true; 0');
    go(110, () => false); out.boats = sf('world.enemies.filter(e => e.type === "pt" && e.nrv && !e.dead).length'); out.lights = B.night3().lamps.length; const x0 = sf('world.enemies.filter(e => e.nrv).map(e => e.wx).join()'); go(60, () => false); out.moved = x0 !== sf('world.enemies.filter(e => e.nrv).map(e => e.wx).join()');
    out.wet = sf('world.enemies.filter(e => e.nrv).every(e => Math.abs((run.sortie.planY0 - e.wy) - run.sortie.plan.land3.riverRow(e.wx)) < 50)'); return out; }); await page.close();
  const q = await open('&at=2880&god=1'); Object.assign(o, await q.evaluate(() => { const f = __fv3, B = f.B, out = {}; window.pilot = () => sf('world.shots.length = 0; world.ebul.length = 0; for (const e of world.enemies) if (e.type === "wing") e.dead = true; 0'); go(100, () => false); const lit = () => B.night3().refinery.filter(t => t.lit).length; out.lit0 = lit(); sf('{ const e = world.enemies.find(e => e.type === "ngtank" && !e.dead); if (e) { e.hp = 0; kill(e); } } 0'); go(120, () => false); out.lit1 = lit();
    return out; })); await q.close();
  const r3 = await open('&at=3130&god=1'); Object.assign(o, await r3.evaluate(() => { const f = __fv3, B = f.B, out = {}; window.pilot = () => sf('world.shots.length = 0; world.ebul.length = 0; for (const e of world.enemies) if (e.type === "wing") e.dead = true; 0'); out.off = 0; out.ang = 0; go(700, n => { if (n.train && !n.train.loco.dead) { const L = n.train.loco, r = sf('run.sortie.planY0 - world.enemies.find(e => e.type === "loco").wy'), D = B.plan().plan.land3, row = D.rails[Math.round(r / 4)]; if (row && D.swingAt(r)) { out.off = Math.max(out.off, Math.min(...row[1].map(x => Math.abs(x - L.wx)))); out.ang = Math.max(out.ang, Math.abs(L.ang || 0)); } } return false; }); return out; })); await r3.close(); return o;
}
const only = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7), run = (k, f) => !only || only === k ? f() : null;
const [F, L, K, T, V, S] = await Promise.all([run('flight', flight), run('lanes', lanes), run('dark', dark), run('train', train), run('dives', dives), run('places', places)]);
if (F) { check('the scenes come in their order', F.seen.join() === 'shell,belt,wing,train,boss', F.seen); check('about five minutes, the boss beaten', F.end > 240 && F.end < 325, F.end); check('the far gun fires again and again', F.shells >= 6, F.shells); check('the Hammer: the chase, then three attacks from above', ['run0', 'climb0', 'dive0', 'low1', 'dive1', 'low2', 'dive2'].every((k, i, a) => F.st.includes(k) && (!i || F.st.indexOf(k) > F.st.indexOf(a[i - 1]))), F.st); check('they start very high up', F.top > 2300, F.top); check('no warnings', !F.warn.length, F.warn); }
if (L) { check('a shell comes; 40 px beside its lane it does no harm, digs its hole and pays', L.came && L.beside === 0 && L.paid === 1 && L.holes === 1, L); check('in its lane it costs a life', L.again && L.inLane === 1, L); }
if (K) check('without its power station the searchlight belt is dark', K.lamps > 0 && K.after === 0 && K.dark && K.dark[1] > 2600, K);
if (T) check('the ammunition train keeps level with the ship; one car of shells sets off the others', T.came && T.y > 20 && T.y < 260 && T.cars === 6 && T.left <= 2 && T.burnt === 4, T);
if (V) { check('up and over: the camera looks straight down from far above', V.up && V.alt > 2300 && Math.abs(V.down[0] + Math.PI / 2) < 0.12 && V.down[1], V); check('the first dive pulls out by itself and hits', V.first === 1, V.first); check('not pulled out: a crash, one life, the same attack again', V.crash[0] === 1 && V.crash[1] === 1 && V.crash[2] === 1, V.crash); check('off the mark the bomb misses', V.miss === false && V.missStage === 1, [V.miss, V.missStage]); check('the later, the more it pays', V.k[0] === 3 && V.k[1] === 1 && V.pay >= 15000 && V.second === 2, [V.k, V.pay, V.second]); check('the third hit bursts the barrel, and the camera is back', V.won && V.back.every(Boolean), [V.won, V.back]); check('no warnings in the dive', !V.warn.length, V.warn); }
if (S) { check('the great river: three boats on patrol on the water, each with its searchlight', S.boats === 3 && S.lights === 3 && S.moved && S.wet, S); check('the refinery: some tanks burn already, one shot sets off its neighbours', S.lit0 === 3 && S.lit1 >= 5, [S.lit0, S.lit1]); check('the train keeps to the rails where they swing out, and turns with them', S.off < 6 && S.ang > 0.2, [S.off, S.ang]); }
check('no errors', !errors.length, errors); await browser.close(); console.log(bad ? bad + ' FAILED, ' + ok + ' passed' : 'all ' + ok + ' passed'); process.exit(bad ? 1 : 0);
