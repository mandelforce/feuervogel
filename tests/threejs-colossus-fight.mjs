/* Feuervogel 3D (demos/threejs/), the fight with the Sand Colossus on level 2's new land (?land=valley; COL in bridge.js) and its two film shots (colossus-film3d.js). Two pages play it from the last stretch of the level to the score screen:
   one watches both films and sits still in the lane of the jump, the other cuts both short and flies out of the lane. Checked: the warning and the film as it comes, slow motion, that nothing can hurt the ship meanwhile and that nobody else is in the picture;
   that the fight begins at once and where it came down; what a gun shot off does; the jump: the lane, who is hit, who is paid, the crater, how it lies there open; its turret's locked salvos; the end: it burns where it stands, the film, the
   turret in the air and in the sand, the wreck still there at the score screen, and the next level begins without anything left over.
   Serve the folder (python3 -m http.server), then: node tests/threejs-colossus-fight.mjs [--verbose] */
import { chromium } from 'playwright';

const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/'), VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0; const errors = [], check = (name, ok, info) => { if (ok) { pass++; if (VERBOSE) console.log('ok   ' + name + '  ' + JSON.stringify(info)); } else { fail++; console.log('FAIL ' + name + '  ' + JSON.stringify(info)); } };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function fight(how) {
  const page = await browser.newPage({ viewport: { width: 240, height: 420 } }); page.on('pageerror', e => errors.push(how + ': ' + e.message)); page.on('console', m => { if (m.type() === 'error' && !/leaderboard|workers\.dev|Failed to load resource|net::ERR/i.test(m.text())) errors.push(how + ': ' + m.text()); });
  await page.goto(BASE + 'demos/threejs/?level=2&sound=0&quality=low&clouds=0&god=1&land=valley&at=4640');
  await page.waitForFunction(() => { const f = window.__fv3; return f && f.info && f.info.state === 'play' && document.getElementById('loading').style.display === 'none'; }, null, { timeout: 90000 });
  const r = await page.evaluate(async how => {
    const f = window.__fv3, B = f.B, sf = document.querySelector('iframe').contentWindow.__sf, skip = how === 'skip', o = { rumble: 0, warn: 0, leap: 0, end: 0, foes: 0, hurt: 0, slow: 1, alone: true }; f.opt.paused = true; f.opt.god = false; B.god = false;
    const boss = () => sf("world.enemies.find(e => e.type === 'boss')"), core = () => boss().parts.find(p => p.k === 'core'), quiet = () => sf("world.enemies = world.enemies.filter(e => e.type === 'boss'); world.ebul.length = 0; 0"), hurt = () => sf('player.dead ? 1 : 0'), key = () => dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyK' }));
    const step = (n, x, y, each) => { for (let i = 0; i < n; i++) { quiet(); sf(`run.lives = 5; player.inv = Math.max(player.inv, 3); player.x = ${x}; player.y = ${y}; 0`); f.step(1); f.groundWork(); if (each && each(i) === false) return i; } return n; };
    /* it comes */
    let n = 0; while (!B.film() && n++ < 2500) { step(1, 224, 330); o.rumble = Math.max(o.rumble, B.rumble()); o.warn = Math.max(o.warn, B.ui().warn || 0); }
    const c0 = B.film(); if (!c0) return Object.assign(o, { never: true });
    while (B.film() && o.leap < 600) { const q = B.film(); if (skip && q.t === 31) key(); sf("world.ebul.push(Object.assign({}, { x: player.x, y: player.y, vx: 0, vy: 0, r: 4, life: 99, kind: 'orb' })); 0"); f.step(1); o.leap++; o.hurt += hurt(); o.foes = Math.max(o.foes, sf("world.enemies.filter(e => e.type !== 'boss' && !e.dead).length")); o.slow = Math.min(o.slow, f.colFilm.pace()); if (o.leap % 12 === 0 || q.t === q.crest + 90) { f.draw(); if (B.ui().cine < 1) o.bars = false; } if (q.t === q.crest + 90) { o.model = !!(f.colFilm.col && f.colFilm.col.grp.position.y > 60); const v = f.colFilm.view(); o.under = Math.hypot(v.plane.x - f.colFilm.col.grp.position.x) < 40 && v.plane.y < f.colFilm.col.grp.position.y; } }
    f.draw(); const b = boss(); o.kind = b && b.kind; if (!b) return o; o.at = [b.y, b.x - c0.x, b.y - f.info.scroll - c0.wy].map(v => +v.toFixed(1)); o.gone = !f.colFilm.view() && !f.colFilm.col; o.fires = step(240, 224, 330, () => { o.shots = (o.shots | 0) + sf('world.ebul.length'); return !o.shots; }); o.state = b.co.st;
    /* a gun shot off: the blow, the clock holds, a piece flies */
    { const p = b.parts.find(q => q.k === 'main' && !q.dead); step(60, 224, 330); sf("feel.hitStop = feel.slowT = 0; (e => { e.parts.filter(p => p.k === 'main')[0].hp = 1; damagePart(e, e.parts.filter(p => p.k === 'main')[0], 50); })(world.enemies.find(e => e.type === 'boss')); 0"); o.mainDead = !!p.dead; o.hold = 0; for (let i = 0; i < 60; i++) if (B.hold()) o.hold++; }
    /* the jump */
    b.stormN = 9; for (const p of b.parts) if (!p.dead) p.hp = p.maxhp; let y = 330, air = null; const seen = new Set(), J = { lane: false, up: 0, hit: 0, paid: 0, there: true };
    for (let i = 0; i < 1500; i++) { const e = boss(); if (!e) { J.there = false; break; } const q = B.leap(), st = e.co.st; seen.add(st); if (st === 'back') break; for (const p of e.parts) if (!p.dead) p.hp = Math.max(p.hp, p.maxhp * 0.9); if (q && skip && (q.k === 'air' || q.t > 68)) y = Math.max(q.y - 66, y - 5);
      if (q && q.k === 'warn' && q.t === 90) { f.draw(); J.lane = f.chase.lane.visible; } if (q) J.up = Math.max(J.up, q.up); if (q && q.k === 'air') air = [e.x, e.y - f.info.scroll]; const s0 = sf('run.score');
      quiet(); sf(`run.lives = 5; player.x = 224; player.y = ${y}; player.inv = ${st === 'air' ? 0 : 9}; 0`); f.step(1); f.groundWork(); if (st === 'air') { if (sf('player.dead')) J.hit++; J.paid = Math.max(J.paid, sf('run.score') - s0); }
      if (st === 'down') { J.down = (J.down | 0) + 1; J.shots = (J.shots | 0) + sf("world.ebul.length"); if (J.down < 60) f.draw(); if (J.down === 60) { for (let k = 0; k < 80 && f.chase.busy; k++) f.draw(); J.pit = Math.max(...[24, 30, 34].map(d => f.hAt(air[0] + d, air[1]))) - f.hAt(air[0], air[1]); } if (J.down === 120) { J.above = y - e.y; J.on = e.y > 40; const c = core(), h = c.hp; c.armored = false; sf("(e => damagePart(e, e.parts.find(p => p.k === 'core'), 4))(world.enemies.find(e => e.type === 'boss')); 0"); J.soft = h - c.hp; J.dead = b.parts.some(p => p.k === 'main' && !p.dead); } } }
    J.seen = [...seen]; o.J = J; step(260, 224, 330, () => boss().co.st !== 'fight'); { const e = boss(), c = core(), h = c.hp; sf("(e => damagePart(e, e.parts.find(p => p.k === 'core'), 4))(world.enemies.find(e => e.type === 'boss')); 0"); J.hard = h - c.hp; o.lock = 0; o.big = 0; step(500, 224, 330, () => { const g = boss().co.gun; if (g && g.aim > 0) o.lock++; core().hp = Math.max(core().hp, core().maxhp * 0.9); if (g && !g.aim) o.big += sf("world.ebul.filter(b => b.kind === 'B').length") ? 1 : 0; }); }
    /* and once more */
    o.again = 0; for (let i = 0; i < 1500 && !(o.again && boss().co.st === 'fight'); i++) { const st = boss().co.st, c = core(); c.hp = c.maxhp * 0.6; if (st !== 'fight') o.again++; step(1, 224, 60); } o.jumps = boss().co.jn; step(420, 224, 330, () => { core().hp = core().maxhp * 0.6; }); o.third = boss().co.st !== 'fight';
    /* the end */
    sf("(e => { const c = e.parts.find(p => p.k === 'core'); e.last = true; c.hp = 1; c.armored = false; damagePart(e, c, 99999); })(world.enemies.find(e => e.type === 'boss')); 0"); o.burn = 0; const y0 = boss().y; while (!B.film() && o.burn < 900) { step(1, 224, 330); o.burn++; if (!boss()) { o.lost = o.burn; break; } if (o.burn % 10 === 0) f.draw(); } o.stood = Math.abs((boss() || {}).y - y0);
    const c1 = B.film(); o.film2 = c1 && c1.k; if (!c1) return o; let top = 0; while (!sf('app.results') && o.end < 1200) { const q = B.film(); if (skip && q && (q.t === 46 || q.t === q.boom + 40)) key(); sf("world.ebul.push({ x: player.x, y: player.y, vx: 0, vy: 0, r: 4, life: 99, kind: 'orb' }); 0"); f.step(1); o.end++; o.hurt += hurt(); if (q && !o.gone2 && f.colFilm.tur) o.gone2 = q.t; if (o.end % 8 === 0) { f.draw(); if (f.colFilm.tur) top = Math.max(top, f.colFilm.tur.position.y); o.fort = !!f.fort3; const k = f.fort3 && f.fort3.guns[f.fort3.e.bp.findIndex(p => p.k === 'core')]; if (q && q.t > q.boom + 12) o.hull = !!k && !k.m.grp.visible; } if (q && q.t === q.banner + 20) o.clear = B.ui().clear > 0; }
    f.draw(); o.top = top; const T = f.colFilm.tur; o.low = T ? T.position.y - f.hAt(224, c1.wy) : -99; o.results = !!sf('app.results'); o.wreck = !!boss() && !!f.fort3; if (skip) { for (let i = 0; i < 1500 && f.info.level === 2; i++) { B.confirm(); f.step(4); } for (let i = 0; i < 40; i++) f.step(1); f.draw(); o.next = [f.info.level, !!f.colFilm.view(), !!f.colFilm.tur, !!f.fort3, sf('player.y'), sf('!!world.enemies.find(e => e.kind === "fortress")')]; } o.bwarn = B.warn.slice(); return o;
  }, how);
  await page.close(); return r;
}
const [A, S] = await Promise.all([fight('watch'), fight('skip')]);
check('the ground shakes and WARNING stands there before it comes', A.rumble > 100 && A.warn > 0, [A.rumble, A.warn]);
check('it comes in a film shot, in slow motion, over the ship, which slips through under it; nobody else is there and nothing can hurt the ship', A.leap > 300 && A.slow < 0.4 && A.model && A.under && A.foes === 0 && A.hurt === 0 && A.bars !== false, A);
check('a key cuts it short', S.leap < A.leap - 200 && S.kind === 'fortress', S.leap);
check('it stands where it came down, before the ship, and the fight begins at once', [A, S].every(r => r.kind === 'fortress' && r.gone && Math.abs(r.at[1]) < 3 && r.at[0] > 60 && r.at[0] < 260 && r.fires < 240 && r.state === 'fight'), [A.at, A.fires, S.at, S.fires]);
check('a main gun shot off stops the clock for a moment', A.mainDead && A.hold >= 6 && A.hold < 40, [A.mainDead, A.hold]);
check('its first main gun gone, it drives off, a lane shows where it jumps back; who stays is hit, who leaves is paid', [A.J, S.J].every(j => j.there && j.lane && j.up > 45 && ['off', 'warn', 'air', 'down', 'back'].every(s => j.seen.includes(s))) && A.J.hit > 0 && S.J.hit === 0 && S.J.paid >= 1000, [A.J, S.J]);
check('it digs a crater and lies open before the ship: nothing fires, it takes twice the damage', [A.J, S.J].every(j => j.pit > 4 && j.shots === 0 && j.down >= 150 && j.on) && A.J.above > 80 && Math.abs(A.J.soft / A.J.hard - 2) < 0.1, [A.J, S.J]);
check('from then on its great turret locks on and fires big shells', A.lock > 30 && A.big > 0, [A.lock, A.big]);
check('with its core at two thirds it jumps a second time, not a third', [A, S].every(r => r.again > 300 && r.jumps === 2 && !r.third), [A.again, A.jumps, A.third, S.again, S.jumps, S.third]);
check('beaten, it burns where it stands until the last shot begins', [A, S].every(r => !r.lost && r.burn >= 190 && r.burn <= 400 && r.stood < 60 && r.film2 === 'end'), [A.burn, A.stood, A.lost, S.burn]);
check('its turret is blown high into the air and comes down in the sand; the hull stays without it', A.gone2 >= 118 && A.top > 120 && A.low < 45 && A.hull && A.clear && A.hurt === 0, A);
check('a key cuts the last shot short too', S.end < A.end - 150, [S.end, A.end]);
check('at the score screen the wreck is still there', [A, S].every(r => r.results && r.wreck), [A.results, A.wreck, S.results, S.wreck]);
check('the next level begins with nothing left of it', S.next && S.next[0] === 3 && !S.next[1] && !S.next[2] && !S.next[3] && S.next[4] > 0 && !S.next[5], S.next);
check('neither page nor bridge reports errors', !errors.length && !(A.bwarn || []).length && !(S.bwarn || []).length, { errors, a: A.bwarn, s: S.bwarn });
console.log(`${pass} passed, ${fail} failed`); await browser.close(); process.exit(fail ? 1 : 0);
