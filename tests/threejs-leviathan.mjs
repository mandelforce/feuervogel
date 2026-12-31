/* Level 1's boss, the Iron Leviathan, in the 3D version (LEV in demos/threejs/bridge.js, demos/threejs/leviathan3d.js): one fight without a break: off the coast, the curve after it, the low passes; that the ship never jumps; what fires, and when; what stands in
   the ship's way; and what is shot off it, which stays shot off. Needs a server at STARFALL_URL (default http://localhost:8000/).
   Usage: node tests/threejs-leviathan.mjs [--verbose] */
import { chromium } from 'playwright';
const BASE = process.env.STARFALL_URL || 'http://localhost:8000/', browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
async function open(q = '&land=valley&at=4662') {
  const page = await browser.newPage({ viewport: { width: 200, height: 360 } }), errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE + 'demos/threejs/?level=1&god=1&sound=0&quality=low&clouds=0' + q); await page.waitForFunction(() => window.__fv3 && __fv3.info && __fv3.info.state === 'play' && document.getElementById('loading').style.display === 'none', null, { timeout: 90000 });
  await page.evaluate(() => {
    const f = __fv3, sf = window.sf = document.querySelector('iframe').contentWindow.__sf; f.opt.paused = true; f.B.auto = false; sf('window.hits = 0; window.why = []; die = function (w) { window.hits++; window.why.push(w); }; window.boss = () => world.enemies.find(e => e.type === "boss"); 0');
    window.go = (n, x, y, each, until) => { for (let i = 0; i < n; i++) { sf('world.shots.length = 0; world.enemies = world.enemies.filter(e => e.type === "boss"); player.x = ' + x + '; player.y = ' + y + '; player.inv = 0; 0'); f.step(1); if (i % 4 === 0) f.groundWork(); const w = f.B.lev(); if (each) each(w, i); if (until && w && until(w)) return i; } return n; };
    go(2600, 224, 380, null, w => w.st === 'high' && w.t > 1);
  });
  return { page, errors };
}
/* the whole fight with nothing shot off: two laps' worth of it. Step by step: how far the ship moves, turns and grows on the screen, and how suddenly; how far its hull stays off the beach; and whether it is in the picture */
async function runs(q) {
  const { page, errors } = await open(q), o = await page.evaluate(() => {
    const f = __fv3, o = { seen: [], off: 0, behind: 0, blind: 0, shots: 0, low: [], calls: 0, tris: 0, turnShots: 0, jump: 0, jerk: 0, spin: 0, grow: 0, slip: 0, big: 9, shore: 999, lost: 0 }; let was = '', at = 0, i = 0, last = null;
    const ev = f.B.events, push = ev.push; ev.push = function (e) { if (e.k === 'Qgun') { const w = f.B.lev(), y = e.wy + f.info.scroll; o.shots++; if (w.K > 1 && (Math.abs(e.x - f.B.camX()) > sf('SW') / 2 + 6 || y < 0 || y > f.info.H)) o.off++; if (w.st === 'deck' && Math.sin(e.a) < 0) o.behind++; if (w.st === 'turn') o.turnShots++; if (w.st === 'deck') { const p = sf('[player.x, player.y]'), d = Math.atan2(p[1] - y, p[0] - e.x) - e.a; if (Math.hypot(p[1] - y, p[0] - e.x) > 60 && Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) > 0.45) o.blind++; } } return push.apply(this, arguments); };
    go(6000, 224, 350, (w, n) => { if (!w) return; i = n; const k = w.st + w.run + '/' + w.lap; if (k !== was) { o.seen.push([k, n - at, w.K]); was = k; at = n; } if (n % 40 === 0) { f.draw(); const r = f.renderer.info.render; o.calls = Math.max(o.calls, r.calls); o.tris = Math.max(o.tris, r.triangles); o.low.push([k, +w.low.toFixed(2)]); }
      if (last) { const v = [w.x - last.x, w.y - last.y], j = Math.hypot(...v), a = last.v ? Math.hypot(v[0] - last.v[0], v[1] - last.v[1]) : 0; if (j > o.jump) { o.jump = +j.toFixed(1); o.jumpAt = [k, w.t]; } if (a > o.jerk) { o.jerk = +a.toFixed(1); o.jerkAt = [k, w.t]; } o.spin = Math.max(o.spin, Math.abs(w.hd - last.hd)); o.grow = Math.max(o.grow, Math.abs(w.K - last.K)); if (w.st === 'turn') o.slip = Math.max(o.slip, Math.abs(w.yaw + w.hd - last.yaw - last.hd)); last = { x: w.x, y: w.y, hd: w.hd, yaw: w.yaw, K: w.K, v }; } else last = { x: w.x, y: w.y, hd: w.hd, yaw: w.yaw, K: w.K };
      o.big = Math.min(o.big, w.K); const ends = [-1, -0.5, 0, 0.5, 1].map(q => [w.x - Math.sin(w.hd) * 116 * w.K * q, w.y + Math.cos(w.hd) * 116 * w.K * q]);
      if (w.st === 'high' && w.t > 300 && w.t < 900 && n % 20 === 0) { let y = f.info.H; while (y > 150 && !f.B.water(224, y - f.info.scroll)) y -= 2; o.shore = Math.min(o.shore, Math.round(y - Math.max(...ends.map(q => q[1])) - 34 * w.K * Math.abs(Math.sin(w.hd)))); }
      if ((w.st === 'turn' && w.lap === 0) || (w.st === 'high' && w.t > 300)) { if (!ends.some(([x, y]) => y < f.info.H && Math.abs(x - 224) < 112 + Math.max(0, 350 - y) * 0.45)) o.lost++; } }, w => w.lap === 2 && w.st === 'side' && w.t > 440);
    o.warn = f.B.warn; return o; });
  await page.close(); return { ...o, errors };
}
/* the heavy shells of the big turrets: when they fall, that every salvo leaves a way out, that no ring lies on the ship, and that they come down where the ring is; the planes in the curves: how many, that they fly them, banked, ahead of the player, without a shot, and are gone; what a part shot off
   does; and the end: how long the ship burns, that it lies deeper and deeper and is not taken away before it is under */
async function shells() {
  const { page, errors } = await open(), o = await page.evaluate(() => {
    const f = __fv3, o = { fired: {}, killed: {}, off: 0, deck: 0, tight: 0, planes: {}, bank: 0, back: 0, far: 0, arcShots: 0, blows: [], sink: [] }, seen = new Set(), born = new Set(); let runNo = 0;
    const ev = f.B.events, push = ev.push; ev.push = function (e) { const w = f.B.lev(); if (e.k === 'Qheavy' && w) { const k = w.st + '/' + w.lap; o.fired[k] = o.fired[k] || []; if (o.fired[k].at(-1) !== w.t) o.fired[k].push(w.t); } if (e.k === 'Iblow') o.blows.push([e.part, e.n]); return push.apply(this, arguments); };
    const step = (n, until, keep) => { for (let i = 0; i < n; i++) { sf('world.shots.length = 0; world.enemies = world.enemies.filter(e => e.type === "boss" || e.arc); player.x = 224; player.y = 350; player.inv = 0; 0'); f.step(1); if (i % 4 === 0) f.groundWork(); const w = f.B.lev(); if (!w) { if (!keep) return; continue; }
      const sc = f.info.scroll, g = f.B.sideGuns(); for (const m of g.marks) if (m.heavy && m.t >= m.n - 1) { if (m.wy + sc > 420 || m.wy + sc < 150) { o.off++; o.offAt = [w.st, w.t, m.wy + sc]; } } for (const c of g.cols) if (c.heavy && !seen.has(c)) { seen.add(c); if (Math.abs(c.x - w.x) < 20 && Math.abs(c.wy + sc - w.y) < 100) o.deck++; const L = [...g.marks, ...g.cols].filter(q => q.heavy && Math.abs(q.wy - c.wy) < 40 && (q.n ? q.n - q.t : q.t) < 12); let free = 0; for (let x = 150; x <= 298; x += 4) if (L.every(q => Math.abs(q.x - x) > q.r)) free += 4; if (free < 30) o.tight++; }
      for (const e of sf('world.enemies.filter(e => e.arc).map(e => ({ e, x: e.x, y: e.y, b: e.bank || 0, h: e.h, up: !e.crash }))')) { const k = 'turn/' + w.lap; if (!born.has(e.e)) { born.add(e.e); o.planes[k] = (o.planes[k] || 0) + 1; } if (w.st === 'turn' && Math.abs(w.bank) > 0.6 && e.e.arc.t > 90 && e.up) { if (Math.sign(e.b) !== Math.sign(w.bank)) o.back++; o.bank = Math.max(o.bank, Math.abs(e.b)); if (e.y > 260) o.far++; } if (w.st !== 'turn' && w.t > 100) o.left = true; }
      if (w.st === 'turn' && w.t > 2 && sf('world.ebul.length')) o.arcShots++; if (until && until(w)) return; } };
    step(3300, w => w.lap === 1 && w.st !== 'turn' && w.t > 160);
    sf('(e => { for (const p of e.parts) if (p.k !== "core" && p.k !== "tower") { p.hp = 0; p.dead = true; } })(boss()); 0'); step(4000, w => w.st === 'deck' && w.core.y > 110);
    const kill = k => sf('(e => { const p = e.parts.find(p => p.k === "' + k + '"); p.off = false; p.hp = 1; damagePart(e, p, 9999); })(boss()); 0'); kill('tower'); o.shake = sf('[feel.shake, feel.hitStop, feel.slowT]'); step(30); f.draw(); o.bits = f.lev3.bits; kill('core'); o.at = f.info.gf;
    o.cine = []; for (let i = 0; i < 74; i++) { step(20, null, true); f.draw(); const b = f.boss3, q = f.B.fin(), u = f.B.ui(); if (b) o.sink.push([f.info.gf - o.at, +(-b.deep).toFixed(1), +b.grp.rotation.z.toFixed(2)]);
      if (q) { const v = f.ship.position.clone(), d = f.camera.position.distanceTo(v), nose = f.ship.getWorldDirection(v.clone()).negate(), to = f.camera.position.clone().sub(f.ship.position).normalize(); v.project(f.camera); o.cine.push([q.t, Math.round(d), +nose.dot(to).toFixed(2), +v.x.toFixed(2), +v.y.toFixed(2), f.ship.visible, u.clear > 0, !!u.results, sf('[player.y, player.exitT, world.shots.length]'), b ? +b.deep.toFixed(2) : null]); } }
    o.state = f.info.state; o.res = !!f.B.ui().results; return o; });
  await page.close(); return { ...o, errors };
}
/* what is shot off: put down by hand, each looked at in the picture's objects and in the rules; and the tower and the hit areas */
async function damage() {
  const { page, errors } = await open(), o = await page.evaluate(() => {
    const f = __fv3, o = {}, kill = q => sf('(e => { for (const p of e.parts) if (' + q + ') { p.hp = 0; damagePart ? damagePart(e, p, 1) : 0; } })(boss()); 0'); f.draw(); const S = f.boss3; o.whole = [S.guns.filter(g => g.stub.visible).length, S.holes.visible]; o.armour0 = sf('boss().parts.find(p => p.k === "core").armored');
    kill('(p.k === "main" && p.oy > 0) || (p.k === "aa" && p.ox > 0)'); go(5, 224, 350); f.draw(); o.wrecks = [S.guns.filter(g => g.stub.visible && !g.m.grp.visible).length, S.guns.every((g, i) => g.stub.geometry === (i < 4 ? S.K.wreck.main : S.K.wreck.aa) || !g.stub.visible)]; o.holes = S.holes.count;
    go(2200, 224, 350, null, w => w.t > 300); f.draw(); o.across = [S.guns.filter(g => g.stub.visible).length, S.holes.count, +S.grp.scale.x.toFixed(2), S.detail.visible]; const w1 = f.B.lev(), g = w1.guns.find(q => q.k === 'main'); o.hw = [g.hw, w1.core.hw];
    go(700, 224, 350, null, w => w.t > 520); kill('p.k === "side" && !p.off && p.i < 3'); o.lean0 = Math.round(f.tilt * 180 / Math.PI); go(3, 224, 350); f.draw(); o.sides = [f.B.lev().sides.filter(q => q.dead).length, S.holes.count];
    go(1500, 224, 350, null, w => w.st === 'deck' && w.tower.y > 190); f.draw(); const w = f.B.lev(); o.deck = [S.guns.filter(g => g.stub.visible).length, w.sides.filter(q => q.dead).length, +S.grp.scale.x.toFixed(2), w.open, S.detail.visible]; o.marks = f.lev3.marks.map(m => m.visible);
    const T = w.tower, m = f.lev3.marks[0]; o.mark = [m.scale.x * 60 / 64 - T.hw - 2, m.scale.z * 60 / 64 - T.hh - 2];
    const at = (dx, dy) => { sf('window.hits = 0; 0'); const q = f.B.lev().tower; for (let k = 0; k < 4; k++) { const p = f.B.lev().tower; sf('world.ebul.length = 0; world.shots.length = 0; player.inv = 0; player.x = ' + (p.x + dx * p.hw) + '; player.y = ' + (p.y + dy * p.hh + 1) + '; 0'); f.step(1); } return sf('window.hits'); };
    o.tower = [at(0, 0), at(0.8, 0.7), at(1.45, 0), at(0, 1.5)]; o.shut = [f.B.lev().open]; kill('p.k === "tower" || p.k === "funnel"'); go(90, 224, 350); f.draw(); o.fell = S.falls.map(q => [+q.fell.toFixed(2), Math.abs(q.g.rotation.z) > 1]); o.after = at(0, 0); o.marks2 = f.lev3.marks.some(m => m.visible);
    go(4000, 224, 350, null, w => w.lap > 0 && w.st === 'deck' && w.t > 100); f.draw(); o.kept = [S.guns.filter(g => g.stub.visible).length, f.B.lev().sides.filter(q => q.dead).length, S.falls.map(q => q.fell)]; o.same = f.boss3 === S;
    /* the view leans forward here, and the ship's own shots hit the core where it is seen */
    kill('p.k === "main" || p.k === "aa"'); sf('(e => { for (const p of e.parts) if (p.k === "side") { p.hp = 0; p.dead = true; } })(boss()); 0'); go(3, 224, 350); o.shut.push(f.B.lev().open); go(700, 224, 350, null, w => w.core.y > 100); o.lean = Math.round(f.tilt * 180 / Math.PI); { const g = f.boss3.grp; f.boss3.grp.updateMatrixWorld(true); const b = f.boss3.falls.map(q => q.m.geometry.boundingBox || (q.m.geometry.computeBoundingBox(), q.m.geometry.boundingBox)); o.tall = [g.scale.y / g.scale.x, (b[0].max.y * f.boss3.falls[0].m.scale.y + f.boss3.falls[0].at[1]) * g.scale.y / (232 * g.scale.z)]; } const W = f.B.lev(); o.seen = f.seenAt(sf('boss()'), W.core.x, W.core.y, sf('boss().parts.find(p => p.k === "core")')); const hp = () => sf('boss().parts.find(p => p.k === "core").hp'), h0 = hp(); for (let i = 0; i < 160; i++) { sf('world.enemies = world.enemies.filter(e => e.type === "boss"); world.ebul.length = 0; player.x = ' + f.B.lev().core.x + '; player.y = 350; 0'); f.step(1); } o.core = [Math.round(h0), Math.round(hp())];
    go(1500, 224, 350, null, w => w.st === 'deck' && w.core.y > 100); sf('(e => { const c = e.parts.find(p => p.k === "core"); c.hp = 1; damagePart(e, c, 50); })(boss()); 0'); go(60, 224, 350); o.dying = sf('(e => !e || !!e.dying)(boss())'); for (let i = 0; i < 700; i++) f.step(1); o.back = Math.round(f.tilt * 180 / Math.PI); return o; });
  await page.close(); return { ...o, errors };
}
/* the guns' arcs: the ship put at an angle, the player where it is told; which guns fire, and whether a shot is ever inside what stands there */
async function arcs() {
  const { page, errors } = await open(), o = await page.evaluate(LOW => {
    const f = __fv3, o = { fired: {}, inside: 0, aim: 0, shots: 0 }; let who = 'bow';
    const ev = f.B.events, push = ev.push; ev.push = function (e) { if (e.k === 'Qgun' && e.by !== undefined) { const by = e.by; (o.fired[who] = o.fired[who] || {})[by] = 1 + (o.fired[who][by] || 0); } return push.apply(this, arguments); };
    const look = () => { const w = f.B.lev(), S = [w.tower, ...w.funnels].filter(q => !q.dead); for (const [x, y] of sf('world.ebul.map(b => [b.x, b.y])')) { o.shots++; if (S.some(q => Math.abs(x - q.x) < q.hw - 3 && Math.abs(y - q.y) < q.hh - 3)) o.inside++; } };
    const hold = (name, hd, y, x, py) => { who = name; for (let i = 0; i < 420; i++) { sf('(e => { Object.assign(e.lv, { st: "deck", run: 1, K: 1, t: 5, v: 0 }); e.hd = ' + hd + '; e.x = 224; e.y = ' + y + '; for (const p of e.parts) if (p.k === "core") p.hp = p.maxhp; world.ebul = world.ebul.filter(b => b.y < 380); })(boss()); 0'); go(1, x, py); look(); if (i % 30 === 0) f.draw(); } };
    hold('bow', 0, 150, 224, 370); hold('beam', 1.45, 150, 224, 370); hold('stern', 3.1, 150, 224, 370); who = 'deck'; eval(LOW);
    go(2600, 224, 350, () => look(), w => w.st === 'deck' && w.t > 110); who = 'near'; go(200, 224, 350, () => look()); who = 'past'; go(900, 224, 350, () => look(), w => w.lap === 1); return o; }, LOW);
  await page.close(); return { ...o, errors };
}
/* on to the low passes at once */
const LOW = `sf('(e => { Object.assign(e.lv, { st: "high", run: 2, K: 1.5, t: 1500, out: 0, px: 400, py: -450 }); })(boss()); 0');`;
/* the turns; the ship steady under a player who moves; what a nova does; the order of the attacks as guns are lost */
async function passes() {
  const { page, errors } = await open(), o = await page.evaluate(LOW => {
    const f = __fv3, o = { from: [], slide: 0, turns: [], nova: null, bank: 0 }; eval(LOW); const V = f.camera.position.clone(), at = () => { f.draw(); return V.copy(f.boss3.grp.position).project(f.camera).x * 100; };
    go(900, 224, 350, null, w => w.st === 'deck' && w.t > 60);
    { for (let i = 0; i < 30; i++) f.draw(); const a = at(); for (const x of [150, 298, 224]) { go(1, x, 350); for (let i = 0; i < 30; i++) f.draw(); o.slide = Math.max(o.slide, Math.abs(at() - a)); } go(1, 20, 350); o.held = sf('player.x'); }
    const next = () => { go(1600, 224, 350, null, w => w.st === 'turn'); const w0 = f.B.lev(); let low = 9; go(400, 224, 350, w => { o.bank = Math.max(o.bank, Math.abs(w.bank)); if (sf('world.ebul.length')) o.fire = true; }, w => w.st !== 'turn'); const w = f.B.lev(); o.from.push(w.from); o.turns.push([+(w.yaw - w0.yaw).toFixed(2), +Math.cos(w.hd).toFixed(2), +Math.sin(w.hd).toFixed(2), Math.round(w.x), w.y < -140]); return w; };
    const kill = q => sf('(e => { for (const p of e.parts) if (' + q + ') { p.hp = 0; p.dead = true; } })(boss()); 0');
    next(); go(600, 224, 350, null, w => w.st === 'side' && w.t > 200); const L = s => f.B.lev().sides.filter(q => q.s === s).map(q => q.hp); sf('run.bombs = 3; player.inv = 0; bomb(); 0'); { const p = L(1), s = L(-1); o.nova = [Math.max(...p) < 1, Math.min(...p) > 0.3, Math.min(...s) === 1, f.B.lev().sides.filter(q => q.dead).length]; }
    o.reach = new Set(); go(700, 224, 350, w => { if (w.st === 'side') w.sides.forEach(q => { if (!q.off && Math.abs(q.x - 224) < 88) o.reach.add(q.i); }); }, w => w.st === 'turn'); o.reach = o.reach.size;
    kill('p.k === "side" || p.k === "aa" || (p.k === "main" && p.by > 0)'); next(); o.open = f.B.lev().open; kill('p.k === "main"'); next(); o.open2 = f.B.lev().open; return o; }, LOW);
  await page.close(); return { ...o, errors };
}
/* a pilot who keeps out of the way of everything, in every run */
async function pilot(k, low) {
  const { page, errors } = await open(), o = await page.evaluate(([k, LOW]) => {
    const f = __fv3, B = f.B, o = { hits: {}, n: 0 }, laps = LOW ? 3 : 1; if (LOW) eval(LOW); let px = 224 + k * 40, py = 350; sf('window.hits = 0; 0'); let was = 0, at0 = -99;
    for (; o.n < 4100; o.n++) { const w = B.lev(); if (!w || w.lap >= laps) break; const g = B.sideGuns(), sc = f.info.scroll, L = sf('world.ebul.map(q => [q.x, q.y, q.vx, q.vy, q.r])'), tall = w.st === 'deck' || w.st === 'side' ? [w.tower, ...w.funnels].filter(q => !q.dead) : [];
      const cost = (x, y) => { let c = Math.abs(x - 224) * 0.004 + Math.abs(y - 340) * 0.004; for (const q of tall) for (const h of [0, 15, 30, 45, 60]) { const dx = Math.max(0, Math.abs(x - q.x) - q.hw), dy = Math.max(0, Math.abs(y - q.y - h) - q.hh), d = Math.hypot(dx, dy); if (d < 9) c += (10 - d) * 40 + Math.max(0, q.hw - Math.abs(x - q.x)) * 20; } for (const m of g.marks) { const left = m.n - m.t; if (left < 40) { const d = Math.hypot(x - m.x, y - (m.heavy ? m.at + 6 : m.wy + sc)); if (d < m.r + 8) c += (m.r + 9 - d) * (left < 14 ? 6 : 2); } } for (const m of g.cols) if (m.t < 14 && Math.hypot(x - m.x, y - m.wy - sc) < m.r + 4) c += 90; for (const q of L) for (let t = 1; t < 26; t += 3) { const d = Math.hypot(x - q[0] - q[2] * t, y - q[1] - q[3] * t); if (d < 12) c += (13 - d) * 9 / (1 + t * 0.12); } return c; };
      let best = 1e9, at = [px, py]; for (let a = 0; a < 17; a++) { const s = a ? 1.9 : 0, x = Math.max(150, Math.min(298, px + Math.cos(a * Math.PI / 8) * s)), y = Math.max(230, Math.min(384, py + Math.sin(a * Math.PI / 8) * s)), c = cost(x + (x - px) * 4, y + (y - py) * 4) + cost(x, y); if (c < best) { best = c; at = [x, y]; } } [px, py] = at;
      go(1, px, py); const h = sf('window.hits'); if (h > was && o.n - at0 < 40) was = h; if (h > was) { at0 = o.n; const key = w.st + w.run; o.hits[key] = (o.hits[key] || 0) + 1; o.why = sf('window.why').slice(-1)[0]; was = h; } if (o.n % 60 === 0) f.draw(); }
    o.end = B.lev() && [B.lev().st, B.lev().lap]; return o; }, [k, low ? LOW : '']);
  await page.close(); return { ...o, errors };
}
const [a, b, d, g] = await Promise.all([runs(), runs('&at=4200'), damage(), arcs()]), [p, p2, p3, w, h] = await Promise.all([pilot(-1), pilot(1), pilot(1, true), passes(), shells()]); await browser.close();
let bad = 0, n = 0; const ok = (c, name, ...x) => { n++; if (!c) { bad++; console.log('FAIL ' + name, ...x.map(v => JSON.stringify(v))); } else if (process.argv.includes('--verbose')) console.log('ok   ' + name, ...x.map(v => JSON.stringify(v))); };
const R = [a, b], len = (r, k) => (r.seen[r.seen.findIndex(s => s[0] === k) + 1] || [0, 0])[1], order = 'high1/0 high2/0 turn2/0 deck2/0 turn2/1 side2/1 turn2/2 side2/2';
ok(R.every(r => r.seen.map(s => s[0]).join(' ') === order), 'off the coast, out to sea, then the passes, the plane turning by itself between them: from the stern, at its one side, at the other', R.map(r => r.seen));
ok(R.every(r => { const n = len(r, 'high1/0') + len(r, 'high2/0'); return n > 1400 && n < 1650; }), 'it fights off the coast, and on its way out to sea, for some twenty-five seconds', R.map(r => len(r, 'high1/0')));
ok(R.every(r => len(r, 'turn2/0') > 110 && len(r, 'turn2/0') < 230 && ['turn2/1', 'turn2/2'].every(k => len(r, k) > 240 && len(r, k) < 460) && !r.turnShots), 'the curves take three to seven seconds, and nothing fires in them', R.map(r => [len(r, 'turn2/0'), len(r, 'turn2/1'), len(r, 'turn2/2'), r.turnShots]));
ok(R.every(r => { const m = k => Math.max(...r.low.filter(q => q[0] === k).map(q => q[1])); return r.big === 1.5 && m('high1/0') === 1 && m('deck2/0') > 2.4; }), 'the ship is half as big again from the first, two and a half times as big in the low passes', R.map(r => r.big));
ok(R.every(r => r.shore > 110 && r.shore < 220), 'it stays well clear of the beach', R.map(r => r.shore));
ok(R.every(r => r.lost === 0), 'from its arrival to the first pass over it, it is never out of the picture', R.map(r => r.lost));
ok(R.every(r => r.shots > 25 && !r.off && !r.behind && !r.blind), 'close to, no gun fires from beyond the screen, from behind, or before it points at the player', R.map(r => [r.shots, r.off, r.behind, r.blind]));
ok(R.every(r => r.jump < 40 && r.jerk < 6 && r.spin < 0.034 && r.grow < 0.02 && r.slip < 1e-9), 'the ship never jumps, in no step of the fight: not its place, its heading or its size; and in a curve it turns on the screen just as the sea does', R.map(r => [r.jump, r.jumpAt, r.jerk, r.jerkAt, r.spin, r.grow, r.slip]));
ok(R.every(r => r.calls <= 200 && r.tris <= 450000), 'within the budget (200 draws, 450k triangles)', R.map(r => [r.calls, r.tris]));
ok(d.whole[0] === 0 && !d.whole[1] && d.wrecks[0] === 4 && d.wrecks[1] && d.holes > 0, 'a gun that is shot off leaves a wreck of its own kind, and holes open in the deck', d.whole, d.wrecks, d.holes);
ok(d.across[0] === 5 && /* (both forward turrets are gone: their magazine has taken the flak left at that end) */ d.across[1] >= d.holes && d.across[2] === 1.5 && d.hw[0] > 13 && d.hw[1] > 16 && d.sides[0] === 3 && d.sides[1] >= d.across[1] + 3, 'the wrecks stay, its guns are big targets, and the guns in its side can be shot off', d.across, d.hw, d.sides);
ok(d.deck[0] === 5 && d.deck[1] === 3 && d.deck[2] === 2.4 && !d.deck[3] && d.deck[4], 'over the deck: the same wrecks, the core still shut, the small things of the deck shown', d.deck);
ok(d.marks.every(Boolean) && Math.abs(d.mark[0]) < 0.5 && Math.abs(d.mark[1]) < 0.5 && d.tower[0] > 0 && d.tower[1] > 0 && !d.tower[2] && !d.tower[3], 'the outline round the tower shows just what kills', d.marks, d.mark, d.tower);
ok(d.fell.every(q => q[0] === 1 && q[1]) && !d.after && !d.marks2, 'the tower and the funnels fall when shot, and are no longer in the way', d.fell, d.after, d.marks2);
ok(d.kept[0] >= 5 && d.kept[1] >= 3 && d.kept[2].every(q => q === 1) && d.same && d.dying, 'all of it is still so when the ship comes back, and it can be sunk there', d.kept, d.same, d.dying);
ok(d.lean0 === 18 && d.lean === 64 && d.back === 18 && d.core[1] < d.core[0], 'the view leans forward for the run over the deck only, and the shots hit the core where it is seen', d.lean0, d.lean, d.back, d.seen, d.core);
ok(d.tall[0] > 1.3 && d.tall[1] > 0.25, 'there it has the height of a battleship: the mast stands more than a quarter of its length above the water', d.tall);
const fired = (k, L) => L.every(z => g.fired[k] && g.fired[k][z] > 0), still = (k, L) => L.every(z => !g.fired[k] || !g.fired[k][z]);
ok(fired('bow', [76, 52]) && still('bow', [-60, -84]) && fired('beam', [76, 52, -60, -84]) && fired('stern', [-60, -84]) && still('stern', [76, 52]) && still('near', [76, 52]), 'the after guns fire to the side and astern, never forward through the ship; the forward ones never aft', g.fired);
ok(g.shots > 2000 && g.inside === 0 && !g.errors.length, 'no shot is ever inside the tower or the funnel', g.shots, g.inside, g.errors);
ok(w.from.join() === 'port,stern,bow' && w.turns.every(t => Math.abs(t[0]) > 1.5 && t[3] === 224 && t[4]) && w.turns[0][2] === 1 && w.turns[1][1] === -1 && w.bank > 0.9 && !w.fire, 'the plane turns round to where guns are left, banking, in peace; then the ship lies ahead', w.from, w.turns, w.bank, w.fire);
ok(w.slide < 0.5 && w.held >= 136, 'the ship does not slide about when the player moves, and the player stays in the view', w.slide, w.held);
ok(w.nova[0] && w.nova[1] && w.nova[2] && w.nova[3] === 0, 'a nova hurts the guns of the side that is attacked, and only those; it sinks none of them', w.nova);
ok(w.reach === 8, 'every gun of that side comes before the player', w.reach);
ok(!d.shut[0] && d.shut[1] && !w.open && w.open2, 'the core opens when every gun is gone, not before', d.shut, w.open, w.open2);
ok([p, p2, { ...p3, end: [0, p3.end && p3.end[1] === 3 ? 1 : 0] }].every(q => q.end && q.end[1] === 1 && Object.values(q.hits).reduce((s, v) => s + v, 0) <= 1), 'a pilot who keeps out of the way comes through every run (one hit at the most)', p.hits, p.why, p.end, p2.hits, p2.why, p2.end, p3.hits, p3.why, p3.end);
ok((h.fired['high/0'] || []).length === 5 && ['deck/0', 'side/1'].every(k => (h.fired[k] || []).length === 2 && h.fired[k].every(t => t < 70)) && Object.keys(h.fired).every(k => !/^turn/.test(k)), 'its big turrets shell the sea round the player while it runs for the open sea, and again as the player comes up to it out of each curve', h.fired);
ok(!h.off && !h.deck && !h.tight, 'the heavy shells fall round the player, never on the ship itself, and always leave a way through', h.off, h.offAt, h.deck, h.tight);
ok(h.planes['turn/0'] === 7 && h.planes['turn/1'] === 12 && h.bank > 1 && !h.back && !h.far && !h.arcShots && !h.left, 'enemy planes fly every curve with the player: banked the same way, ahead of it, without a shot, and gone before the ship is near', h.planes, h.bank, h.back, h.far, h.arcShots, h.left);
ok(h.blows.length >= 2 && h.blows[0][0] === 'tower' && h.blows[0][1] === 3 && h.shake[0] >= 16 && h.shake[1] > 5 && h.bits > 5 && h.blows.some(q => q[1] === 4), 'a big part goes with a great explosion: the picture shakes, pieces fly off; and there is one more at the end', h.shake, h.blows, h.bits);
{ const S = h.sink, C = h.cine; ok(S.length === 74 && S.every((q, i) => !i || q[1] <= S[i - 1][1] + 0.01) && C.filter(q => q[0] < 210).length > 5 && C.filter(q => q[0] < 210).every(q => q[9] === 0) && S.at(-1)[1] < -80, 'beaten, it burns afloat, and does not sink before the last shot has been played; then it goes down, always deeper, until it is under', S.filter((q, i) => i % 8 === 0), C.map(q => [q[0], q[9]])); }
{ const C = h.cine, front = C.filter(q => q[0] > 60 && q[0] < 190); ok(front.length > 4 && front.every((q, i) => q[2] > 0.8 && Math.abs(q[3]) < 0.6 && Math.abs(q[4]) < 0.6 && q[5] && (!i || q[1] < front[i - 1][1])) && front.at(-1)[1] < 130, 'then the last shot: the player is seen from the front, in the middle of the picture, coming nearer', front);
  ok(C.filter(q => q[0] > 215).every(q => !q[5]) && C.filter(q => q[0] < 330).every(q => !q[6]) && C.filter(q => q[0] > 335 && q[0] < 600).every(q => q[6]) && h.res, 'it flies past the camera, STAGE CLEAR comes, and the score screen after it', C.filter(q => q[0] > 190), h.res); }
ok([a, b, d, p, p2, p3, w, h].every(q => !q.errors.length) && R.every(r => !r.warn.length), 'no page errors', [a, b, d, p, p2, p3, w, h].map(q => q.errors), R.map(r => r.warn));
console.log(bad ? `${bad} FAILED, ${n - bad} passed` : `all ${n} passed`); process.exit(bad ? 1 : 0);
