/* The Three.js demo (demos/threejs/), level 1's Landing on the chalk coast (?land=valley; bridge.js, LAND).
   Checks: boats come and land; the cliff guns mark a lane before every shell, the shell sinks what is in it and nothing else; it kills the ship inside the lane only; the chalk brings the cliff down and buries what stands
   below; with the guns gone tanks come ashore; the battle across the river, its states in order, won with and without the player's help; the Shadow Wing arrives after that and marks every strike; the tanks it is made to miss are saved, three at most.
   Serve the folder (python3 -m http.server), then: node tests/threejs-landing.mjs [--verbose] */
import { chromium } from 'playwright';

const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/'), VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const check = (name, ok, info) => { if (ok) { pass++; if (VERBOSE) console.log('ok   ' + name + '  ' + JSON.stringify(info)); } else { fail++; console.log('FAIL ' + name + '  ' + JSON.stringify(info)); } };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errors = [];
/* in the page: how many pairs of craft lie in each other now, as turned boxes of their drawn size (SIZE: half the width, bow with its ramp down, stern), and of craft and the beach's wrecks */
const SIZE = { small: [7.4, 24, 17.4], big: [22.9, 47.2, 40.2] };
const overlaps = `window.overlaps = l => { const S = ${JSON.stringify(SIZE)}, box = (x, y, h, [w, f, r]) => { const c = Math.cos(h), s = Math.sin(h); return [[-w, -f], [w, -f], [w, r], [-w, r]].map(([a, b]) => [x + a * c + b * s, y - a * s + b * c]); };
  const hit = (A, B) => { for (const P of [A, B]) for (let i = 0; i < 2; i++) { const nx = P[i + 1][1] - P[i][1], ny = P[i][0] - P[i + 1][0], a = A.map(p => p[0] * nx + p[1] * ny), b = B.map(p => p[0] * nx + p[1] * ny); if (Math.max(...a) <= Math.min(...b) || Math.max(...b) <= Math.min(...a)) return false; } return true; };
  const PL = __fv3.B.plan(), L = l.boats.filter(b => b.k !== 'sunk' || b.t < 150).map(b => box(b.x, b.wy, b.h, b.big ? S.big : S.small)), W = PL.plan.land3.wrecks.map(q => box(q.x, PL.planY0 - q.y, q.a, [5, 17.8, 12.9])); let n = 0; L.forEach((a, i) => { for (const b of [...L.slice(i + 1), ...W]) if (hit(a, b)) n++; }); return n; }; 0`;
async function fly(mode, frames) {
  const page = await browser.newPage({ viewport: { width: 200, height: 360 } }); page.on('pageerror', e => errors.push(e.stack.slice(0, 300)));
  await page.goto(BASE + 'demos/threejs/?level=1&land=valley&at=2344&god=1&sound=0&quality=low&clouds=0');
  await page.waitForFunction(() => { const f = window.__fv3; return f && f.info && f.info.state === 'play' && document.getElementById('loading').style.display === 'none'; }, null, { timeout: 90000 });
  await page.evaluate(overlaps); const r = await page.evaluate(([mode, frames]) => {
    const f = window.__fv3, B = f.B, sf = document.querySelector('iframe').contentWindow.__sf, o = { st: [], fired: 0, short: 0, boats: 0, tanksMax: 0, marks: 0, wing: 0, wingBefore: 0, hitIn: 0, hitOut: 0, minScroll: 9, over: 0, pairs: 0, back: 0, bigs: 0, end: 0, foesMax: 0, enemyMax: 0, menBank: 0, wet: 0, inside: 0, stT: {} }; f.opt.paused = true;
    let was = [null, null], lockT = [0, 0], lost0 = 0;
    for (let n = 0; n < frames; n++) {
      const l = B.landing(); if (l) { o.over += overlaps(l); o.pairs += l.boats.length * (l.boats.length - 1) / 2; if (l.boats.some(b => b.k === 'back')) o.back++; if (l.boats.some(b => b.big)) o.bigs++;
        if (o.st.at(-1) !== l.st) o.st.push(l.st); o.stT[l.st] = (o.stT[l.st] || 0) + 1; if (l.st === 'after' && ++o.end > 420) break; o.foesMax = Math.max(o.foesMax, l.foes.length); o.enemyMax = Math.max(o.enemyMax, l.enemy); if (l.st === 'duel') o.menBank = Math.max(o.menBank, l.men.filter(m => m.bank).length); if (l.st === 'joy' && !o.alive) o.alive = l.tanks.filter(t => t.k === 'go').length;
        { const F = B.plan().plan.land3.duel, py = B.plan().planY0, G = l.tanks.filter(t => t.k === 'go' && t.ashore); for (const t of G) { const y = py - t.wy; if (F && y > F.y0 + 2 && y < F.y1 - 2 && Math.abs(t.x - F.x) > F.hw - 8) o.wet++; } if (n % 5 === 0) G.forEach((t, i) => { for (const u of [...G.slice(i + 1), ...l.tanks.filter(q => q.k === 'dead')]) if (Math.hypot(t.x - u.x, t.wy - u.wy) < 13) o.inside++; }); } o.boats = Math.max(o.boats, l.boats.length); o.tanksMax = Math.max(o.tanksMax, l.tanks.length); if (l.mark && l.mark.t === 1) o.marks++;
        l.guns.forEach((g, i) => { if (g.k === 'lock') lockT[i]++; if (g.k === 'fire' && was[i] !== 'fire') { o.fired++; if (lockT[i] < 50) o.short++; } if (g.k !== 'lock' && g.k !== 'fire') lockT[i] = 0; was[i] = g.k; if (g.out && !o['out' + i]) o['out' + i] = g.out; });
        const g = l.guns.find(q => !q.out); if (g && g.gun >= 0 && (mode === 'gun' || mode === 'chalk')) sf('player.x += Math.max(-3, Math.min(3, ' + (mode === 'gun' ? g.x : g.cx) + ' - player.x)); 0');
        const w = sf('world.enemies.some(e => e.type === "wing")'); if (w) { o.wing = o.wing || n; if (l.st !== 'hunt' && l.st !== 'after') o.wingBefore++; }
        if (mode === 'gun' && l.st !== 'run') sf("{ const e = world.enemies.find(e => e.type === 'wing' && !e.dead) || world.enemies.filter(e => e.lf && !e.dead && !e.dying && e.y > 0).sort((a, b) => Math.abs(a.x - player.x) - Math.abs(b.x - player.x))[0]; if (e) player.x += Math.max(-3, Math.min(3, e.x - player.x)); } 0");
      }
      f.step(1);
    }
    const l = B.landing(); return Object.assign(o, l && { landed: l.landed, lost: l.lost, died: l.died, hits: l.hits, saved: l.saved, quota: l.quota, fallen: l.fallen }, { warn: B.warn.slice() });
  }, [mode, frames]);
  await page.close(); return r;
}
/* the lane, seen from the ship: hold it inside, then outside */
async function lane() {
  const page = await browser.newPage({ viewport: { width: 200, height: 360 } }); page.on('pageerror', e => errors.push(e.stack.slice(0, 300)));
  await page.goto(BASE + 'demos/threejs/?level=1&land=valley&at=2464&god=1&sound=0&quality=low&clouds=0');
  await page.waitForFunction(() => { const f = window.__fv3; return f && f.info && f.info.state === 'play' && document.getElementById('loading').style.display === 'none'; }, null, { timeout: 90000 });
  const r = await page.evaluate(() => {
    const f = window.__fv3, B = f.B, sf = document.querySelector('iframe').contentWindow.__sf, out = { in: [], beside: [] }; f.opt.paused = true; sf('window.hits = 0; die = function (k) { if (k === "cliffgun") window.hits++; }; 0'); let shots = 0, was = [0, 0];
    for (let n = 0; n < 2200 && shots < 6; n++) { const l = B.landing(); if (l) { const g = l.guns.find(q => q.k === 'lock' || q.k === 'fire'); sf('world.enemies = world.enemies.filter(e => e.ground); world.shots.length = 0; player.inv = 0; 0');
        if (g && !l.guns.some(q => q !== g && (q.k === 'fire' || q.k === 'lock'))) { const side = shots % 2 ? B.LAND.hw + 9 : 0, u = Math.min(120, g.L - 30); sf('player.x = ' + (g.mx + Math.cos(g.a) * u - Math.sin(g.a) * side) + '; player.y = ' + (g.my + Math.sin(g.a) * u + Math.cos(g.a) * side) + '; 0'); }
        l.guns.forEach((q, i) => { if (was[i] === 'fire' && q.k !== 'fire') { out[shots % 2 ? 'beside' : 'in'].push(sf('window.hits')); sf('window.hits = 0; 0'); shots++; } was[i] = q.k; }); }
      f.step(1); }
    return out; });
  await page.close(); return r;
}
/* the crossing before it, and what the boats show of what they carry */
async function crossing() {
  const page = await browser.newPage({ viewport: { width: 200, height: 400 } }); page.on('pageerror', e => errors.push(e.stack.slice(0, 300)));
  await page.goto(BASE + 'demos/threejs/?level=1&land=valley&at=2080&god=1&sound=0&quality=low&clouds=0&shadows=0');
  await page.waitForFunction(() => { const f = window.__fv3; return f && f.info && f.info.state === 'play' && document.getElementById('loading').style.display === 'none'; }, null, { timeout: 90000 });
  await page.evaluate(overlaps); const r = await page.evaluate(SIZE => {
    const f = window.__fv3, B = f.B, sf = document.querySelector('iframe').contentWindow.__sf, H = f.info.H, o = { land: 0, sailed: 0, both: 0, touch: 0, near: 0, ranks: true, decks: true, bigs: 0, drove: 0, over: 0, fits: true }; f.opt.paused = true; sf('world.carrier = null; world.scrollTarget = world.scrollV = 0.4; 0');
    const wet = y => [60, 140, 224, 300, 390].every(x => B.water(x, y - f.info.scroll)); let out = false; const was = new Map();
    for (let n = 0; n < 2700; n++) {
      f.step(1); const l = B.landing(), sc = f.info.scroll; if (!l) continue; o.over += overlaps(l);
      const on = l.boats.filter(b => b.k === 'go' && b.wy + sc < H - 10); if (l.guns[0].wy + sc < -40 && on.length) { o.sailed++; o.both = Math.max(o.both, on.length); if (l.st === 'sea' && n % 10 === 0 && ![40, 120, 200, 280, 360, H - 8].every(wet)) o.land++; }
      if (n % 5 === 0) { const E = sf("world.enemies.filter(e => !e.dead && (e.type === 'pt' || e.type === 'destroyer')).map(e => [e.wx, e.wy, e.hd === undefined ? Math.PI / 2 : e.hd, e.type === 'pt' ? 14 : 36])"); for (const b of on) { o.near++; if (E.some(([x, wy, h, L]) => [-1, -0.5, 0, 0.5, 1].some(q => Math.abs(x + Math.cos(h) * L * q - b.x) < (b.big ? 22 : 6) && Math.abs(wy + Math.sin(h) * L * q - b.wy) < (b.big ? 34 : 15)))) o.touch++; } }
      if (l.st === 'run' && !out && l.guns[0].gun >= 0 && l.guns[0].wy + sc > 40) { out = true; sf("for (const e of world.enemies) if (e.war && e.maxhp === 46) e.hp = 0; 0"); }
      if (n % 6 === 0) { f.draw(); for (const b of l.boats) { const m = f.landing.boats.get(b.id); if (!m) continue; { const g = m.geometry, k = m.scale.x, S = b.big ? SIZE.big : SIZE.small; if (!g.boundingBox) g.computeBoundingBox(); const q = g.boundingBox; if (Math.max(-q.min.x, q.max.x) * k > S[0] || -q.min.z * k > S[1] || q.max.z * k > S[2]) o.fits = [b.big, q.min.toArray(), q.max.toArray()]; } if (b.big) { o.bigs = Math.max(o.bigs, b.full); if (m.userData.tanks.filter(q => q.visible).length !== b.load) o.decks = false; if (b.load < b.full) o.drove = Math.max(o.drove, b.full - b.load); } else { const v = m.geometry.attributes.position.count; if (was.get(b.id) && was.get(b.id)[0] !== b.load && v >= was.get(b.id)[1]) o.ranks = false; was.set(b.id, [b.load, v]); } } }
    }
    o.tanks = B.landing().tanks.length + B.landing().saved; o.emptied = [...was.values()].filter(q => q[0] === 0).length; return o; }, SIZE);
  await page.close(); return r;
}
/* the soldiers, each followed from step to step until the battle is over; and what stands just above the flat game's top edge while the view stands still: every weapon reaches it */
async function soldiers() {
  const page = await browser.newPage({ viewport: { width: 200, height: 435 } }); page.on('pageerror', e => errors.push(e.stack.slice(0, 300)));
  await page.goto(BASE + 'demos/threejs/?level=1&land=valley&at=2344&god=1&sound=0&quality=low&clouds=0');
  await page.waitForFunction(() => { const f = window.__fv3; return f && f.info && f.info.state === 'play' && document.getElementById('loading').style.display === 'none'; }, null, { timeout: 90000 });
  const r = await page.evaluate(() => {
    const f = window.__fv3, B = f.B, sf = document.querySelector('iframe').contentWindow.__sf, o = { gone: [], fast: 0, steps: 0, fell: { ally: 0, foe: 0 }, held: 0, hit: {}, still: 0 }; f.opt.paused = true; let prev = new Map(), duel = 0;
    for (let n = 0; n < 6000; n++) { f.step(1); const l = B.landing(); if (!l) continue; if (l.st === 'shade') break; if (l.st === 'run' && n % 40 === 0) sf('world.enemies.filter(e => e.lg && e.hw === 12).forEach(e => damage(e, 20)); 0');
      if (l.st === 'duel') { duel++; o.held = Math.max(o.held, l.foes.filter(m => m.k === 'post').length); if (duel > 420 && duel % 60 === 0) sf('{ const e = world.enemies.find(e => e.lf && !e.dead && !e.dying); if (e) damage(e, 30); } 0'); }
      if (l.st === 'duel' && duel === 1) for (const w of ['S', 'L', 'H', 'A']) { sf('{ const wx = player.x; world.enemies = world.enemies.filter(e => e.lf); window.__t = G("tank", wx, -6 - world.scroll, tankStats({ road: false, hd: PI / 2, v: 0, summit: true })); window.__t.hp = window.__t.maxhp = 6; world.enemies.push(window.__t); player.y = 150; player.wpn = "' + w + '"; player.lv = 3; } 0'); let k = 0; for (; k < 260 && !sf('window.__t.dead || window.__t.dying || window.__t.hp < 6'); k++) { sf('beam = null; player.charge = 0; /* (the weapon alone, not the laser) */ player.x = window.__t.x; player.y = 150; world.enemies = world.enemies.filter(e => e.lf || e === window.__t); 0'); f.step(1); } o.hit[w] = k; }
      const sc = f.info.scroll, now = new Map(); for (const [s, L] of [['ally', l.men], ['foe', l.foes]]) for (const m of L) { now.set(s + m.id, { s, k: m.k, x: m.x, wy: m.wy, y: m.wy + sc }); const q = prev.get(s + m.id); if (q && n && m.k !== 'dead' && !(l.st === 'duel' && duel === 1)) { const v = Math.hypot(m.x - q.x, m.wy - q.wy); o.steps++; o.fast = Math.max(o.fast, v); } if (q && q.k !== 'dead' && m.k === 'dead') o.fell[s]++; }
      if (!(l.st === 'duel' && duel === 1)) for (const [id, q] of prev) if (!now.has(id) && q.y > -100 && q.y < f.info.H) o.gone.push([l.st, q.s, q.k, q.x | 0, q.y | 0]); prev = now; }
    o.end = B.landing().st; return o; });
  await page.close(); return r;
}
const [a, b, c, d, x] = await Promise.all([fly('gun', 6500), fly('chalk', 1700), fly('idle', 8000), lane(), crossing()]), m = await soldiers();
check('no soldier vanishes in sight, none runs faster than a man', m.gone.length === 0 && m.fast < 0.7 && m.steps > 20000 && m.end === 'shade', m);
check('both sides lose men, and the enemy holds his bank', m.fell.ally >= 5 && m.fell.foe >= 12 && m.held >= 4, m);
check('a tank in sight above the flat game\'s top edge can be shot during the battle, with every weapon', ['S', 'L', 'H', 'A'].every(w => m.hit[w] < 260), m.hit);
check('before the coast is seen six boats sail along with the ship over open sea, the island gone', x.both === 6 && x.sailed > 250 && x.land === 0, x);
check('they keep clear of the enemy\'s hulls', x.near > 300 && x.touch / x.near < 0.02, x);
check('no craft ever lies in another, nor in a wreck on the beach: at sea, landing, backing out, beside the big ones, with or without the guns', [a, b, c, x].every(q => q.over === 0) && x.fits === true && a.pairs > 3000 && c.back > 100 && a.bigs > 100, [a, b, c, x]);
check('a boat shows what it carries: rank by rank the men go ashore, and the tanks on a big craft\'s deck are those that drive off', x.ranks && x.emptied >= 3 && x.decks && x.bigs >= 3 && x.drove >= 3 && x.tanks >= 5, x);
check('boats come in waves and land; the guns sink some', a.landed >= 5 && c.lost >= 6 && c.landed >= 3 && a.boats >= 6, [a, c]);
check('no shell without its lane marked for 50 frames first', c.fired >= 10 && c.short === 0 && a.short === 0, [a, c]);
check('inside the lane the shell kills the ship, beside it never', d.in.length >= 2 && d.beside.length >= 2 && d.in.some(q => q > 0) && d.beside.every(q => q === 0), d);
check('the gun can be shot down, and the chalk brings down the cliff', a.out0 === 'gun' && a.out1 === 'gun' && b.out0 === 'cliff' && b.out1 === 'cliff', [a, b]);
const ORDER = 'run,won,meet,duel,joy,shade,hunt,after';
check('then the men storm the trench, the tanks fight across the river, are cheered, and only then comes the shadow and the Shadow Wing', a.st.join() === ORDER && c.st.join() === ORDER && a.wing > 0 && a.wingBefore === 0 && c.wingBefore === 0, [a, c]);
check('men and tanks on both sides', a.foesMax >= 16 && a.enemyMax >= 5 && c.enemyMax >= 5 && a.tanksMax >= 6 && c.tanksMax >= 4 && a.menBank >= 6 && c.menBank >= 6, [a, c]);
check('the battle is won without help too, but slower and at a higher price', c.stT.duel > a.stT.duel && c.stT.duel < 2600 && a.stT.duel > 200 && a.alive >= 5 && c.alive >= 2, [a, c]);
check('no tank in the river, none in another or in a wreck', a.wet + c.wet === 0 && a.inside + c.inside === 0, [a, c]);
check('the Wing marks and strikes the tanks; one it is hit hard over is saved, three at most, never all', a.marks >= 3 && a.hits >= 3 && a.died >= 1 && a.saved >= 1 && a.saved <= 3 && a.died + a.saved === a.quota && c.saved <= 1 && c.died >= 1, [a, c]);
check('no warnings, no page errors', !a.warn.length && !b.warn.length && !c.warn.length && !errors.length, [a.warn, errors.slice(0, 4)]);
await browser.close();
console.log(fail ? `${fail} FAILED, ${pass} passed` : `all ${pass} passed`);
process.exit(fail ? 1 : 0);
