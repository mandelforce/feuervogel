/* Feuervogel 3D: level 5's fight in the gorge, its rules (?level=5&land=valley). Run inside the game after bridge.js, as that is; gorge.js gives the gorge's shape (B.gorgeShape), gorge3d.js draws it from B.gw().
   The game's own Winter Wolf (BOSS.train) lends its two trains, their guns and the way they take damage; where they drive, what they do and how it ends is all here:
     mouth   the ship flies into the mountain; the view leans forward; from here on the gorge moves under the ship by itself (gw.u), the game's own ground stands still behind it
     alpha   the grey train flees ahead on its ledge, its locomotive leading. Its wagons are shot off from the tail: one without guns is uncoupled and falls. Cut it in the middle and all behind goes with it.
             Left alone, the locomotive comes back facing the ship, its core open, and charges down its rails; beaten, it flees up the line, burning
     omega   the white train comes from behind, passes the ship with its guns run out, then holds ahead of it. Its core is shut in ice but for the howls; it brings the snow down from the walls, and
             lets bomb wagons roll back down the line
     quake   its core cracks, and the mountain comes down over both rims: white everywhere, no sky left to climb into. Its wagons fall; the locomotive gets away
     dive    ahead the glacier closes the gorge; the one way that is left is the cave in its foot. Omega runs in there before the ship
     run     through the ice, the avalanche behind: boulders, slides, curtains of ice to shoot through, icicles from the vault. The rails go on in there, and so do the wolves (DEN): Alpha breaks out of the
             avalanche with new wagons and passes; then both trains face the ship, one on either ledge, cores open, and charge in turn. Who is not shot down runs into the avalanche in a last charge
     out     into the daylight on the far side of the mountain
     turn    the plane swings round by itself and sees the snow burst out of the ice and come to rest (end)
   Snow hangs over the rim (the shape's cornices): shots that go into the wall there bring it down, on a train below it too. */
(function () {
const B = window.FV3B, LIFT = 1.25, NAME = ['WINTER WOLF: ALPHA', 'WINTER WOLF: OMEGA'], SLIDE = B.SLIDE = { warn: 78, fall: 26, hold: 40, over: 34 }, RUN = B.RUN = { v: 2.7 }, GW = B.GW = { alpha: [0.45, 0.45, 0.45, 0.62], omega: [0.5, 0.6, 0.45, 0.95], calm: 46 };
/* the trains in the ice: what of its strength each part has again (guns, core); frames: Alpha's call before it comes, how long it flees with its wagons, one round of the two together; near: px before the daylight at which the last charge begins */
const DEN = B.DEN = { guns: 0.36, core: [0.36, 0.3], call: 84, flee: 400, round: 320, near: 640, room: 1300 };
let gw = null; const G = () => B.gorgeShape, sm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, say = (a, b, n) => showMsg(a, b, n || 150), ev = o => gw.ev.push(o);
const on = () => { const S = run.sortie; return !!(S && S.winterLand && S.plan && S.plan.land3 && S.plan.land3.winter && B.gorgeShape); };
/* between the screen and the gorge: u at a row, across from the world's middle at a column, and back */
const turning = () => gw.ph === 'turn', uAt = y => gw.back ? gw.u - (H - y) : gw.u + (H - y), yAt = u => gw.back ? H - (gw.u - u) : H - (u - gw.u), aAt = x => gw.back ? W / 2 - x : x - W / 2, xAt = a => gw.back ? W / 2 - a : W / 2 + a;
/* the free air at a row: [left, right] on the screen */
const walls = y => { const u = uAt(y), g = G(), c = g.CX(u), l = c - g.footAt(u, 0), r = c + g.footAt(u, 1), a = xAt(l), b = xAt(r); return a < b ? [a, b] : [b, a]; };
const rowU = () => run.sortie.planY0 - H + world.scroll - run.sortie.plan.land3.G0; /* (u at the picture's lower edge while the ground still scrolls) */
const hurt = why => { if (player && !player.dead && !player.inv) { die(why); return true; } return false; };

/* ================= the trains. t.u: where the car nearest the ship's side stands (the locomotive's middle for Omega and the lone Alpha, else the locomotive's too); cars at t.off[i] from it, up the gorge */
const OFF = [0, 50, 98, 146];
function start(e) {
  yardInit(e); const T = e.trains; T.forEach((t, i) => { t.white = i === 1; t.flip = false; t.y = H + 400; t.x = W / 2; t.cars = [0, 1, 2, 3].map(() => ({ st: 'on' })); t.line = i; t.t = 0; t.shut = i === 1; });
  for (const p of e.parts) { if (p.tr === 1) { p.ly = -146 - p.ly; } p.car = OFF.reduce((b, o, j) => Math.abs(-o - p.ly) < Math.abs(-OFF[b] - p.ly) ? j : b, 0); p.lz = p.ly + OFF[p.car]; const k = GW[p.tr ? 'omega' : 'alpha'][p.k === 'core' ? 3 : p.car === 1 ? 0 : p.car === 2 ? 1 : 2]; p.hp *= k; p.maxhp = p.full = p.hp; p.off = true; p.dead = false; if (p.k !== 'core') { p.hw = Math.max(p.hw, 9); p.hh = Math.max(p.hh, 9); } else { p.hw = 13; p.hh = 13; } }
  { const m = e.parts.filter(p => p.tr === 1 && p.k === 'aa')[1]; m.mortar = true; m.hw = m.hh = 9; }
  e.gw = true; e.x = W / 2; e.y = H / 2; T[0].on = false; T[1].on = false; T[0].away = true;
  gw = { e, run: run, S: run.sortie, ph: 'mouth', t: 0, all: 0, u: rowU(), v: 0, back: false, yaw: 0, bank: 0, cam: 0, lean: 0, slides: [], corn: G().CORNICES.map(c => ({ ...c, hp: 9, down: 0 })), ev: [], wrecks: [], front: H + 60, surge: null, held: true, next: 0, wave: 0, hint: 0, total: 1, dust: 0, cut: 0, rows: 0, den: null };
  world.scrollTarget = LIFT; world.quiet = true; for (const o of world.enemies) if (o !== e && o.type === 'wing' && !o.dying) o.mt = 1e5; /* (it flies off) */
}
/* where car i of the train stands: its middle on the screen, how it is turned (0: it faces down the screen), and u */
function pose(t, i) {
  const u = t.u + (t.away ? OFF[3] - OFF[i] : OFF[i]) + (t.cars[i].drop || 0), g = G(), a1 = g.trackA(t.line, u + 14), a2 = g.trackA(t.line, u - 14), xa = xAt(a1), xb = xAt(a2); return { x: (xa + xb) / 2, y: yAt(u), a: -Math.atan2(xb - xa, 28) + (t.away ? PI : 0), u, at: (a1 + a2) / 2 };
}
B.wolfCars = (e, t) => t.cars.map((c, i) => { const p = pose(t, i); return [p.x - e.x, p.y - e.y, p.a]; });
const partsOf = (e, ti, i) => e.parts.filter(p => p.tr === ti && (i === undefined || p.car === i)), coreOf = (e, ti) => e.parts.find(p => p.tr === ti && p.k === 'core');
function place(e) {
  e.trains.forEach((t, ti) => { if (!t.on) return; const P = t.cars.map((c, i) => pose(t, i)); t.y = P[0].y; t.x = P[0].x;
    for (const p of e.parts) if (p.tr === ti) { const q = P[p.car], c = Math.cos(q.a), s = Math.sin(q.a); p.ox = q.x + p.lx * c - p.lz * s - e.x; p.oy = q.y + p.lx * s + p.lz * c - e.y; p.off = t.cars[p.car].st !== 'on' && !p.dead || !!t.hidden || (p.k === 'core' && !!t.away) || (ti === 0 && p.car === 0 && !!t.away); } });
}
/* a car is lost: it leaves the rails and falls into the gorge; it lies there (or hangs burning on its ledge) when the ship comes back */
function drop(e, ti, i, why) {
  const t = e.trains[ti], c = t.cars[i], q = pose(t, i); if (c.st !== 'on') return; c.st = 'gone'; for (const p of partsOf(e, ti, i)) p.dead = true;
  const s = Math.sign(q.at - G().CX(q.u)) || 1; gw.wrecks.push({ w: t.white ? 1 : 0, car: i, u: q.u, a: q.at, s, h: q.a, t: 0, falls: why !== 'stay' }); boom(q.x, q.y, 24, 'g'); sfx('gboom'); feel.shake = Math.max(feel.shake, 7); ev({ k: 'fall', u: q.u, a: q.at, s });
}
const alive = (e, ti, i) => partsOf(e, ti, i).some(p => !p.dead);
/* the ways of shooting. All from [x, y] on the screen */
const gunsOf = (e, ti, k) => e.parts.filter(p => p.tr === ti && !p.dead && !p.off && (!k || p.k === k)), at = (e, p, L = 0) => [e.x + p.ox + Math.cos(p.ang) * L, e.y + p.oy + Math.sin(p.ang) * L], calm = y => y > 8 && y < H - 40;
const slow = n => Math.round(n * fireSlow());
function fan(x, y, n, w, sp, kind) { const a = aim(x, y); for (let k = 0; k < n; k++) eshot(x, y, a + (k - (n - 1) / 2) * w, sp, kind); flash(x, y, 5); }
function gunsFire(e, ti, quick = 1) {
  if (!hasT()) return; const sp = bspeed(), t = gw.all;
  for (const p of gunsOf(e, ti)) { const [x, y] = at(e, p, p.k === 'main' ? 15 : 8); if (!calm(y) || p.mortar || p.k === 'core') continue; p.fd = (p.fd === undefined ? 30 + 17 * p.car : p.fd) - 1; if (p.fd > 0) continue;
    if (p.k === 'aa') { p.n = (p.n | 0) + 1; p.fd = slow((p.n % 4 ? 13 : 88) / quick); eshot(x, y, p.ang, sp * 1.12); sfx('gun'); }
    else if (p.k === 'rocket') { p.n = (p.n | 0) + 1; p.fd = slow(165 / quick); for (const s of [-1, 1]) eshot(x, y, p.ang + s * 0.5, 1.35, 'rocket'); smokePuff(x, y); sfx('rocket'); }
    else { p.fd = slow(118 / quick); fan(x, y, 3, 0.19, sp * 0.85, 'B'); smokePuff(x, y); feel.shake = Math.max(feel.shake, 2); sfx('cannon'); } }
}

/* ================= snow and rock from the walls. s: which wall (-1: to the left going in) */
function slide(u, s, k, half = 34, warn = SLIDE.warn) { if (gw.slides.some(q => q.t < warn + SLIDE.fall && Math.abs(q.u - u) < half + q.half && q.s === s)) return null; const q = { u, s, half, k, t: 0, warn }; gw.slides.push(q); ev({ k: 'crack', u, s }); if (gf % 2) sfx('warn'); return q; }
const reach = q => { const g = G(), c = g.CX(q.u); return q.s < 0 ? [c - 130, c + SLIDE.over] : [c - SLIDE.over, c + 130]; };
function slidesTick(e) {
  for (const q of gw.slides) { q.t++; const y = yAt(q.u); if (q.t === q.warn) { sfx('gboom'); feel.shake = Math.max(feel.shake, 8); ev({ k: 'slide', u: q.u, s: q.s, half: q.half }); }
    if (q.t < q.warn + 6 || q.t > q.warn + SLIDE.fall + 14) continue; const f = Math.min(1, (q.t - q.warn) / SLIDE.fall), [l, r] = reach(q), a0 = q.s < 0 ? l : r - (r - l) * f, a1 = q.s < 0 ? l + (r - l) * f : r;
    if (player && !player.dead) { const a = aAt(player.x); if (Math.abs(player.y - y) < q.half - 7 && a > a0 && a < a1 - 0) hurt('slide'); }
    if (!q.hit) for (const p of e.parts) { if (p.dead || p.off || !e.trains[p.tr].on) continue; const a = aAt(e.x + p.ox), py = e.y + p.oy; if (Math.abs(py - y) < q.half + 6 && a > a0 && a < a1) { q.buried = true; const t = e.trains[p.tr]; t.stun = 100; damagePart(e, p, q.shot ? 26 : 14); } }
    if (q.buried && !q.told && q.shot) { q.told = true; addScore(2500); label(xAt((a0 + a1) / 2), y, 'BURIED 2500'); }
    for (const b of world.ebul) if (!b.dead && Math.abs(b.y - y) < q.half && aAt(b.x) > a0 && aAt(b.x) < a1) b.dead = true; if (q.buried && q.t > q.warn + 12) q.hit = true; }
  gw.slides = gw.slides.filter(q => q.t < q.warn + 420);
}
/* the walls stop all shots; under a cornice each one shakes it */
function wallsTick() {
  const lim = Array.from({ length: 13 }, (_, i) => walls(i * H / 12)), at = y => { const f = clamp(y / H * 12, 0, 11.999), i = f | 0, k = f - i; return [lerp(lim[i][0], lim[i + 1][0], k), lerp(lim[i][1], lim[i + 1][1], k)]; };
  for (const L of [world.shots, world.ebul]) for (const b of L) { if (b.dead || b.kind === 'mortar' || b.y < 0 || b.y > H) continue; const [l, r] = at(b.y); if (b.x > l - 3 && b.x < r + 3) continue; b.dead = true; const s = (b.x < l) !== gw.back ? -1 : 1, u = uAt(b.y); ev({ k: 'spark', x: b.x, y: b.y, mine: L === world.shots });
    if (L === world.shots) for (const c of gw.corn) if (!c.down && c.s === s && Math.abs(c.u - u) < c.half + 14) { c.hp -= Math.max(1, b.dmg || 1); if (c.hp <= 0) shoot(c); } }
  const p = player; if (p && !p.dead) { const [l, r] = at(p.y), x = clamp(p.x, l + 9, r - 9); if (x !== p.x) { p.x = x; if (gf % 4 === 0) ev({ k: 'scrape', x: p.x, y: p.y, s: p.x < W / 2 ? -1 : 1 }); } }
}
function shoot(c) { c.down = gw.all; const q = slide(c.u, c.s, 'snow', c.half + 6, 20); if (q) { q.shot = true; addScore(500); label(xAt(c.s * 80), yAt(c.u), 'CORNICE 500'); } }
{ const real = bomb; bomb = function () { const n = run.novas, b0 = run.bombs, r = real.apply(this, arguments); if (gw && !gw.over && run.bombs < b0) { for (const c of gw.corn) if (!c.down && yAt(c.u) > 0 && yAt(c.u) < H - 60) shoot(c); if (gw.ph === 'run') gw.surge = null; } return r; }; }

/* ================= what comes loose in the gorge and can be shot: boulders, curtains of ice, bomb wagons. They fly at the ship's height, so they are where they are seen */
ENT.gwthing = { stats: { hp: 5, hw: 11, hh: 11, score: 200 }, blast: 16, update(e) {
  if (!gw || gw.over) { e.dead = true; return; } e.gt = (e.gt | 0) + 1; const p = player;
  if (e.k === 'boulder') { e.u += e.vu; e.a += e.va; e.spin += 0.09; const g = G(), c = g.CX(e.u), s = Math.sign(e.a - c); if (Math.abs(e.a - c) > g.footAt(e.u, s < 0 ? 0 : 1) - 12 && s === Math.sign(e.va) && e.gt > 26) { e.va *= -0.7; ev({ k: 'spark', x: xAt(e.a), y: yAt(e.u) }); } }
  else if (e.k === 'spike') { if (e.gt === e.wait) { e.untarget = false; sfx('clunk'); feel.shake = Math.max(feel.shake, 4); ev({ k: 'ice', x: e.x, y: e.y }); } e.x = xAt(e.a); e.y = yAt(e.u); if (e.gt < e.wait) { if (e.y > H + 60) e.dead = true; e.y = -200; return; } /* (still up in the vault: nothing can touch it) */ if (e.gt > e.wait + 34) { e.dead = true; return; } }
  else if (e.k === 'wagon') { e.vu -= 0.012; e.u += e.vu; e.a = G().trackA(gw.e.trains[1].line, e.u); if (e.gt % 24 === 0) tone(1300, 0.05, 'square', 0.02); if (p && !p.dead && yAt(e.u) > p.y - 34) { e.hp = 0; blast(e, true); return; } }
  e.x = xAt(e.a); e.y = yAt(e.u); if (e.y > H + 60 || e.y < -700) { e.dead = true; return; }
  if (p && !p.dead && Math.abs(p.x - e.x) < e.hw - 1 && Math.abs(p.y - e.y) < e.hh - 1) { if (hurt(e.k) || p.inv) { if (e.k !== 'ice') kill(e); } }
}, onKill(e) { if (e.k === 'wagon') { blast(e, false); return true; } if (e.k === 'ice') { e.dead = true; addScore(150); sfx('clunk'); ev({ k: 'ice', x: e.x, y: e.y }); if (e.thin) for (const o of world.enemies) if (o.type === 'gwthing' && o.k === 'ice' && o.row === e.row && !o.dead && Math.abs(o.x - e.x) < 34) { o.dead = true; ev({ k: 'ice', x: o.x, y: o.y }); } return true; } ev({ k: 'stone', x: e.x, y: e.y }); } };
if (typeof DEATHS === 'object') DEATHS.gwthing = { onKill: ENT.gwthing.onKill, blast: 16 };
function blast(e, near) { e.dead = true; boom(e.x, e.y, 30, 'a'); sfx('bigboom'); feel.shake = Math.max(feel.shake, 9); if (near) ring(e.x, e.y, 11, bspeed() * 0.9, e.gt * 0.1, 'B'); else { addScore(1000); label(e.x, e.y, '1000'); const b = gw.e, t = b.trains[1]; for (const p of b.parts) if (!p.dead && !p.off && Math.hypot(b.x + p.ox - e.x, b.y + p.oy - e.y) < 74) { t.stun = 80; damagePart(b, p, 20); } } }
const thing = (k, u, a, o) => { const e = E('gwthing', Object.assign({ k, u, a, x: xAt(a), y: yAt(u), vu: 0, va: 0, spin: Math.random() * 6, air: true, far: 800 }, o)); /* (far: the game drops what is further out than 140 px) */ if (k === 'spike') e.y = -200; e.t = 1; /* (the fight is world.quiet: the game takes away what is new, t 0) */ e.hp = o.hp * hpm(); e.maxhp = e.hp; world.enemies.push(e); return e; };

/* ================= Alpha */
const want = (t, y, k = 0.03, m = 2.4) => { const d = y - yAt(t.u); t.u -= clamp(d * k, -m, m); t.u += gw.v * (gw.back ? -1 : 1); }; /* (it keeps to a row of the screen as the gorge goes by) */
const wagons = t => [3, 2, 1].filter(i => t.cars[i].st === 'on' && !t.cars[i].due);
/* Alpha's wagons: one without guns is uncoupled, and all behind it */
function shed(e, left) { const t = e.trains[0]; for (const i of left) if (!alive(e, 0, i)) { const cut = left.filter(j => j >= i); if (cut.length > 1) { addScore(5000); label(pose(t, i).x, pose(t, i).y - 16, 'LINE CUT 5000'); gw.cut++; } cut.forEach((j, n) => { for (const p of partsOf(e, 0, j)) p.dead = true; world.later.push({ at: gf + 6 + n * 16, fn: () => gw && gw.e === e && drop(e, 0, j) }); t.cars[j].due = true; }); break; } }
/* beaten, it flees up the line, burning, until it is out of sight */
function rout(t) { t.rt = (t.rt | 0) + 1; t.u += gw.v + 0.4 + t.rt * 0.05; if (gf % 2) { const q = pose(t, 0); ev({ k: 'burn', u: q.u, a: q.at }); } if (yAt(t.u) < -520) t.on = false; }
function alphaTick(e) {
  const t = e.trains[0], left = wagons(t); t.t++; if (t.stun > 0) t.stun--;
  if (t.st === undefined) { t.st = 'flee'; t.on = true; t.u = gw.u + H + 90; for (const p of partsOf(e, 0)) p.off = false; sfx('whistle'); }
  if (t.st === 'flee') {
    const tail = left[0]; if (tail === undefined) { t.st = 'gone'; t.t = 0; sfx('whistle'); say('IT IS TURNING', 'THE LOCOMOTIVE COMES BACK', 130); return; }
    /* t.u is the tail's place while it flees (OFF[3] - OFF[i] from there up): so as cars go, the rest falls back to the same row */
    want(t, 176 + BY * 0.6 + (OFF[3] - OFF[tail]) + 15 * Math.sin(t.t / 70), 0.022, 1.7);
    if (!t.stun && t.t > 60) gunsFire(e, 0, 0.8 + 0.25 * (3 - left.length));
    shed(e, left);
    /* its rockets bring rock down on the side where the ship is */
    if (t.t % 330 === 200 && hasT()) { const c = G().CX(uAt(player.y)); slide(uAt(player.y) + gw.v * SLIDE.warn - 10, aAt(player.x) < c ? -1 : 1, 'rock'); }
    return; }
  if (t.st === 'gone') { if (t.t < 95) { t.u += gw.v + 0.6 + t.t * 0.07; return; } if (t.t === 95) { t.away = false; t.cars.forEach((c, i) => { if (i) c.st = 'gone'; }); t.u = gw.u + H + 260; for (const p of partsOf(e, 0, 0)) p.off = false; } if (t.t === 120) { sfx('howl'); haptic('warn'); } want(t, 78 + BY * 0.4, 0.04, 5); if (t.t > 170) { t.st = 'duel'; t.t = 0; } return; }
  /* the duel: it fires, then its eyes flare and it charges down the rails; it brakes in time, and backs away */
  const c = t.t % 330, core = coreOf(e, 0), [x, y] = [e.x + core.ox, e.y + core.oy]; if (t.stun) { t.ram = 0; want(t, 78 + BY * 0.4, 0.05, 3); return; }
  if (c < 170 || c >= 292) { t.ram = 0; want(t, 78 + BY * 0.4 + 16 * Math.sin(t.t / 50), 0.045, 3); if (hasT() && calm(y)) { if (c % 58 === 30) { fan(x, y + 8, 5, 0.2, bspeed() * 0.88); sfx('cannon'); core.cd = 60; } if (c === 118) { ring(x, y + 6, 10, bspeed() * 0.7, t.t * 0.05, 'B'); core.cd = 60; } } const m = partsOf(e, 0, 0).find(p => p.k === 'main'); if (m && !m.dead && hasT() && c % 90 === 70) { const [a, b] = at(e, m, 15); fan(a, b, 2, 0.14, bspeed() * 0.95, 'B'); sfx('cannon'); } }
  else if (c < 222) { want(t, 58 + BY * 0.4, 0.05, 3); t.ram = 1; if (c === 172) { sfx('whistle'); haptic('warn'); } }
  else { t.ram = 2; const y1 = c < 262 ? Math.min(H - 34, (player ? player.y : H * 0.7) + 40) : 58; want(t, y1, c < 262 ? 0.09 : 0.03, c < 262 ? 8 : 4); if (player && !player.dead && Math.abs(player.x - t.x) < 15 && Math.abs(player.y - t.y) < 27) hurt('train'); if (gf % 3 === 0) feel.shake = Math.max(feel.shake, 2.5); }
}

/* ================= Omega */
function broadside(e, guns) { for (const p of guns) { const y = e.y + p.oy, x = e.x + p.ox; if (y < H - 30 && !p.side && y < (player ? player.y : H) + 34) { p.side = true; const d = x < xAt(G().CX(uAt(y))) ? 0 : PI; for (let k = -1; k <= 1; k++) eshot(x, y, d + k * 0.2, bspeed() * 1.05, p.k === 'main' ? 'B' : 's'); flash(x, y, 7); smokePuff(x, y); sfx('cannon'); } } }
function omegaTick(e) {
  if (e.trains[0].on) rout(e.trains[0]);
  const t = e.trains[1], core = coreOf(e, 1), guns = e.parts.filter(p => p.tr === 1 && p.k !== 'core' && !p.dead); t.t++; if (t.stun > 0) t.stun--;
  if (t.st === undefined) { if (gw.t < 100) return; if (gw.t === 100) { sfx('whistle'); haptic('warn'); say('BEHIND YOU', 'THE WHITE WOLF', 130); return; } if (gw.t < 170) { feel.shake = Math.max(feel.shake, 1 + (gw.t - 100) * 0.03); return; } t.st = 'pass'; t.on = true; t.t = 0; { const sd = aAt(player.x) < G().CX(uAt(player.y)) ? 1 : -1; t.line = G().lineAt(0, uAt(player.y)) === sd ? 0 : 1; } /* (on the side the ship is not on) */ t.u = gw.u - 330; for (const p of partsOf(e, 1)) { p.dead = false; p.off = false; } sfx('howl'); }
  if (t.st === 'pass') { want(t, 118 + BY * 0.6, 0.014, 2.7); feel.shake = Math.max(feel.shake, 1.5);
    /* broadsides as its wagons go by: each gun straight across the gorge, in turn */
    broadside(e, guns);
    if (yAt(t.u) < 134 + BY * 0.6) { t.st = 'hold'; t.t = 0; } return; }
  want(t, 104 + BY * 0.6 + 16 * Math.sin(t.t / 80), 0.03, 2.6); const C = 560, c = t.t % C, [x, y] = [e.x + core.ox, e.y + core.oy], bare = guns.length === 0;
  /* the howl: the ice over its core breaks open, its rockets climb, and all the snow within hearing trembles */
  if (c === 150) { sfx('howl'); haptic('warn'); t.pack = { t: 0, n: 0 }; cancelBullets(x, y, 60); if (!t.told) { t.told = true; say('ITS CORE IS OPEN', 'WHILE IT HOWLS', 120); } }
  if (t.pack) { t.pack.t++; const rk = partsOf(e, 1, 2)[0]; if (t.pack.t >= 70 && t.pack.t % 16 === 6 && t.pack.n < 5) { t.pack.n++; if (rk && !rk.dead && hasT()) { const [a, b] = at(e, rk), s = t.pack.n % 2 ? 1 : -1; eshot(a + s * 4, b, PI / 2 + s * (0.5 + 0.1 * t.pack.n), 1.4, 'rocket'); sfx('rocket'); } } if (t.pack.t > 250) t.pack = null; }
  t.shut = !t.pack && !bare && !t.stun; core.armored = t.shut;
  if (t.stun || !hasT()) return;
  if (t.pack && t.pack.t > 84 && t.pack.t % 34 === 0) { t.spin = (t.spin || 0) + 0.37; for (let k = 0; k < 7; k++) eshot(x, y + 6, t.spin + k * TAU / 7, bspeed() * 0.72, 'B'); core.cd = 60; sfx('cannon'); }
  if (!t.pack) gunsFire(e, 1, 0.9); else core.cd = Math.max(0, (core.cd | 0) - 1);
  if (bare && c % 74 === 40) { fan(x, y + 8, 5, 0.17, bspeed()); core.cd = 60; sfx('cannon'); }
  /* the mortar: at the walls, not at the ship; twice on either side, the second where one flees to */
  const mo = e.parts.find(p => p.tr === 1 && p.mortar); if (mo && !mo.dead && (c === 30 || c === 96 || c === 430)) { const s = aAt(player.x) < G().CX(uAt(player.y)) ? -1 : 1, [a, b] = at(e, mo); flash(a, b, 7); smokePuff(a, b); sfx('cannon'); slide(uAt(player.y) + gw.v * SLIDE.warn - 6, s, 'snow', 40); }
  /* a bomb wagon, uncoupled from behind its core */
  if (c === 470 || (bare && c === 250)) { sfx('chain'); thing('wagon', t.u - 34, G().trackA(t.line, t.u - 34), { hp: 9, hw: 12, hh: 14, vu: gw.v - 0.35, score: 1000 }); }
  if (c === 540 && gw.wave++ < 9) { const g = G(), side = Math.random() < 0.5 ? 0 : 1, u = gw.u + H + 60; for (let i = 0; i < 3; i++) thing('boulder', u + i * 34, g.CX(u) + (side ? 1 : -1) * 78, { hp: 3, va: (side ? -1 : 1) * (0.55 + 0.2 * i), vu: gw.v * 0.35 }); }
}

/* ================= the end: the mountain comes down */
function quake() { const e = gw.e, t = e.trains[1]; gw.ph = 'quake'; gw.t = 0; gw.slides.length = 0; for (const p of e.parts) p.off = p.dead = true; cancelBullets(0, 0, 0); for (const o of world.enemies) if (o.type === 'gwthing') o.dead = true; if (player) player.inv = Math.max(player.inv, 200); feel.slowT = 60; feel.flashFx = 8; feel.hitStop = 6; addScore(15000); label(t.x, t.y - 12, '15000'); sfx('bigboom'); boom(t.x, t.y, 44, 'g'); stopMusic(); t.shut = false; t.pack = null; }
function quakeTick(e) { const t = e.trains[1]; gw.v = lerp(gw.v, 0.7, 0.03); t.u += gw.v * 0.8; feel.shake = Math.max(feel.shake, 3 + gw.t * 0.05); [3, 2, 1, 0].forEach((i, n) => { if (gw.t === 24 + n * 22) if (i) drop(e, 1, i, ''); else { sfx('whistle'); t.fled = true; } }); if (t.fled) rout(t); if (gw.t % 17 === 0 && gw.t < 90) boom(t.x + rnd(-12, 12), t.y - rnd(0, 120), 24, 'g');
  if (gw.t === 70) { say('AVALANCHE', 'IT COMES DOWN OVER BOTH RIMS', 130); sfx('roar'); haptic('big'); } if (player) player.inv = Math.max(player.inv, 60);
  gw.white = sm((gw.t - 128) / 38);
  /* wherever the fight has come to: in the white the gorge's last stretch before the glacier takes its place */
  if (gw.t >= 172) { gw.ph = 'dive'; gw.t = 0; gw.white = 1; gw.wrecks.length = 0; gw.slides.length = 0; for (const c of gw.corn) c.down = 1; const p = player, k = p ? aAt(p.x) - G().CX(uAt(p.y)) : 0; gw.u = G().ICE_A - 560 - (H - (p ? p.y : H * 0.7)); if (p) p.x = xAt(G().CX(uAt(p.y)) + clamp(k, -60, 60)); gw.camX = undefined; gw.v = 1.6;
    /* Omega runs for the cave, in sight as the white clears */ gone(e, 0); Object.assign(t, { on: true, away: true, line: 1, rt: 0, u: G().ICE_A - 390 - OFF[3] }); } }
const TURN = 118;
function diveTick() { const p = player; gw.white = 1 - sm(gw.t / 55); gw.v = lerp(gw.v, 2.9, 0.014); feel.shake = Math.max(feel.shake, 3); if (p) p.inv = Math.max(p.inv, 40); gw.front = lerp(H + 160, H + 6, sm(gw.t / 200)); if (gw.t === 40) { say('NO WAY UP', 'AFTER IT, INTO THE GLACIER', 130); sfx('whistle'); }
  { const t = gw.e.trains[1]; if (t.on) { t.rt++; t.u += 2.1 + t.rt * 0.016; if (t.rt % 2) { const q = pose(t, 0); ev({ k: 'burn', u: q.u, a: q.at }); } if (t.u > G().ICE_A + 900) t.on = false; } }
  if (uAt(p ? p.y : H * 0.7) > G().ICE_A + 50) { gw.ph = 'run'; gw.t = 0; gw.e.trains[1].on = false; gw.total = left(); gw.v0 = RUN.v; gw.next = 60; gw.wave = 0; gw.front = H + 6; playSong('boss', false); } }
const left = () => Math.max(0, G().ICE_B - uAt(player ? player.y : H * 0.7));
function turnTick() {
  const f = Math.min(1, gw.t / TURN), k = sm(f), p = player; p.inv = Math.max(p.inv, 90); if (gw.t === 1) sfx('whoosh');
  gw.fu = G().ICE_B - 40; gw.yaw = PI * k; gw.bank = Math.sin(PI * f); gw.pa *= 0.97; gw.pu += gw.v * Math.cos(gw.yaw); gw.v = lerp(gw.v, 0.5, 0.03); p.x = lerp(gw.p0[0], W / 2 - gw.pa, k); p.y = lerp(gw.p0[1], H * 0.8, k); gw.pivot = [p.x, p.y, gw.pa, gw.pu]; world.ebul.length = 0;
  if (f >= 1) { gw.back = true; gw.yaw = PI; gw.bank = 0; gw.pivot = null; gw.u = gw.pu + (H - p.y); p.x = xAt(gw.pa); gw.ph = 'end'; gw.t = 0; sfx('bigboom'); sfx('roar'); haptic('big'); feel.shake = 12; ev({ k: 'burst' }); say('THE WINTER LINE IS CUT', '', 200); }
}
/* the way out. What waits, one after another; the easy ones first */
const PLAN = ['boulders', 'spikes', 'den', 'boulders2', 'ice', 'surge', 'slideB', 'spikes2', 'ice2', 'surge2', 'slideC'], PACK = ['surge', 'ice', 'spikes', 'surge', 'ice'];
/* ---------- the wolves in the ice. gw.den: { k: 'alpha' | 'pack', t } */
/* a train there again: its parts whole (as far as DEN says), its cars on the rails */
function revive(e, ti, o) { const t = e.trains[ti]; for (const p of partsOf(e, ti)) { p.dead = false; p.off = false; p.side = false; p.armored = false; p.fd = undefined; p.hit = 0; p.hp = p.maxhp = p.full * (p.k === 'core' ? DEN.core[ti] : DEN.guns); } t.cars = [0, 1, 2, 3].map(() => ({ st: 'on' })); Object.assign(t, { on: true, hidden: false, shut: false, pack: null, stun: 0, ram: 0, t: 0, rt: 0, away: false }, o); }
function gone(e, ti) { const t = e.trains[ti]; t.on = false; t.ram = 0; for (const p of partsOf(e, ti)) p.off = p.dead = true; }
/* who is under its wheels; what stands on its rails is broken */
function plough(e, ti, kills) { const t = e.trains[ti], p = player; t.cars.forEach((c, i) => { if (c.st !== 'on') return; const q = pose(t, i); if (kills && p && !p.dead && Math.abs(p.x - q.x) < 15 && Math.abs(p.y - q.y) < 27) hurt('train');
  for (const o of world.enemies) if (o.type === 'gwthing' && !o.dead && (o.k === 'ice' || o.k === 'boulder') && Math.abs(o.x - q.x) < 21 && Math.abs(o.y - q.y) < 32) { o.dead = true; ev({ k: o.k === 'ice' ? 'ice' : 'stone', x: o.x, y: o.y }); if (gf % 2) sfx('clunk'); } }); }
function den() { const e = gw.e, sd = aAt(player.x) < G().CX(uAt(player.y)) ? 1 : -1; gw.den = { k: 'alpha', t: 0, n: 0 }; revive(e, 0, { st: 'den', away: true, line: G().lineAt(0, uAt(player.y)) === sd ? 0 : 1, u: gw.u - 330, on: false }); for (const p of partsOf(e, 0)) p.off = true; sfx('whistle'); haptic('warn'); say('BEHIND YOU', 'ALPHA IS NOT DONE', 130); }
const denOn = () => !!(gw && gw.den && gw.ph === 'run' && gw.e.trains.some(t => t.on));
function denDown(e, ti) { const t = e.trains[ti], q = pose(t, 0); t.st = 'down'; t.t = 0; t.ram = 0; for (const p of partsOf(e, ti)) p.dead = true; addScore(10000); label(q.x, q.y - 20, '10000'); cancelBullets(0, 0, 0); dropMedals(q.x, q.y, 5); sfx('bigboom'); haptic('big'); boom(q.x, q.y, 40, 'g'); feel.slowT = 40; feel.hitStop = 5; feel.flashFx = 6; feel.shake = Math.max(feel.shake, 10);
  if (!e.trains[1 - ti].on || e.trains[1 - ti].st === 'down') { gw.broken = true; addScore(15000); say('THE PACK IS BROKEN', 'NOW OUT OF HERE', 140); } }
function denTick(e) {
  const D = gw.den, [A, O] = e.trains, near = left(); D.t++;
  e.trains.forEach((t, ti) => { if (!t.on) return; t.t++; if (t.stun > 0) t.stun--;
    /* off the rails: it stays behind, one car after the other falls */
    if (t.st === 'down') { const i = t.t === 1 ? 0 : t.t % 12 === 0 ? t.t / 12 : -1; if (i >= 0 && i < 4 && t.cars[i].st === 'on') drop(e, ti, i, ''); if (t.t > 50) gone(e, ti); return; }
    /* the last charge: past the ship, into the avalanche */
    if (t.st === 'last') { if (t.t < 60) { t.ram = 1; want(t, 62 + BY * 0.4, 0.05, 3); } else { t.ram = 2; t.u += gw.v - Math.min(7, (t.t - 60) * 0.25); feel.shake = Math.max(feel.shake, 3); } plough(e, ti, t.t >= 60); if (yAt(t.u) > H + 40 && !t.paid) { t.paid = true; addScore(3000); label(pose(t, 0).x, H - 50, 'BURIED 3000'); ev({ k: 'through', u: t.u, a: pose(t, 0).at }); sfx('gboom'); } if (yAt(t.u + OFF[3]) > H + 60) gone(e, ti); } });
  if (D.k === 'alpha') {
    if (D.t < DEN.call) { feel.shake = Math.max(feel.shake, 1 + D.t * 0.03); if (D.t > 40 && gf % 5 === 0) ev({ k: 'through', u: uAt(H - 20), a: G().trackA(A.line, uAt(H - 20)), few: true }); return; }
    if (D.t === DEN.call) { A.on = true; A.dp = 'pass'; A.t = 0; A.u = gw.u - 260; for (const p of partsOf(e, 0)) p.off = false; sfx('howl'); ev({ k: 'through', u: gw.u + 20, a: G().trackA(A.line, gw.u + 20) }); }
    const on = wagons(A), tail = on[0], row = () => 168 + BY * 0.6 + (OFF[3] - OFF[tail === undefined ? 0 : tail]);
    if (A.dp === 'pass') { want(A, row(), 0.03, 3); plough(e, 0, true); feel.shake = Math.max(feel.shake, 1.5); broadside(e, partsOf(e, 0).filter(p => !p.dead && p.car)); shed(e, on); if (yAt(A.u) < row() + 12) { A.dp = 'flee'; A.t = 0; } return; }
    if (A.dp === 'flee') { plough(e, 0, false); if (tail === undefined || A.t > DEN.flee) { A.dp = 'ahead'; A.t = 0; sfx('whistle'); return; } want(A, row() + 12 * Math.sin(A.t / 60), 0.024, 1.8); shed(e, on); if (!A.stun && A.t > 30) gunsFire(e, 0, 0.8); if (A.t === 150) wave('spikes'); if (A.t === 300) wave('surge'); return; }
    /* ahead, out of sight, it turns; the other one waits there */
    A.u += gw.v + 0.6 + A.t * 0.07; plough(e, 0, false); if (A.t < 90) return;
    if (near < DEN.room) { gone(e, 0); gw.den = null; gw.next = 30; return; }
    { const hp = partsOf(e, 0, 0).map(p => p.dead ? 0 : p.hp); revive(e, 0, { st: 'pack', line: A.line, u: gw.u + H + 300 }); partsOf(e, 0, 0).forEach((p, i) => { if (!hp[i]) { p.dead = true; p.hp = 0; } }); A.cars.forEach((c, i) => { if (i) c.st = 'gone'; }); for (const p of partsOf(e, 0)) if (p.car) p.dead = true; }
    revive(e, 1, { st: 'pack', line: 1 - A.line, u: gw.u + H + 380 }); gw.den = { k: 'pack', t: 0, n: 0 }; gw.next = 210; sfx('howl'); haptic('warn'); say('BOTH WOLVES', 'THEIR CORES ARE OPEN', 130); return;
  }
  /* the two together: they fire in turn, and one after the other charges */
  const live = e.trains.filter(t => t.on && t.st === 'pack'); if (!live.length) { if (!e.trains.some(t => t.on)) { gw.den = null; gw.next = 40; } return; }
  if (near < DEN.near) { sfx('howl'); haptic('warn'); if (player && !player.dead) say('THE LAST CHARGE', 'OFF THE RAILS', 100); for (const t of live) { t.st = 'last'; t.t = 0; } return; }
  const c = D.t % DEN.round, lead = live[Math.floor(D.t / DEN.round) % live.length], alone = live.length === 1, hunt = D.t > 130 && hasT();
  for (const t of live) { const ti = e.trains.indexOf(t), core = coreOf(e, ti), x = e.x + core.ox, y = e.y + core.oy, row = (ti ? 92 : 80) + BY * 0.5; core.cd = Math.max(0, (core.cd | 0) - 1);
    if (t === lead && !t.stun && D.t > 130 && c >= 190 && c < 290) { if (c === 190) { sfx('whistle'); haptic('warn'); }
      if (c < 240) { t.ram = 1; want(t, row - 20, 0.05, 3); } else { t.ram = 2; const y1 = c < 276 ? Math.min(H - 40, (player ? player.y : H * 0.7) + 40) : row; want(t, y1, c < 276 ? 0.09 : 0.03, c < 276 ? 8 : 4); if (gf % 3 === 0) feel.shake = Math.max(feel.shake, 2.5); }
      plough(e, ti, t.ram === 2); continue; }
    t.ram = 0; want(t, row + 14 * Math.sin(D.t / 50 + ti * 2), 0.045, 4); plough(e, ti, false); if (t.stun || !hunt || !calm(y)) continue;
    if (!ti) { if (c % (alone ? 54 : 76) === 30) { fan(x, y + 8, 5, 0.2, bspeed() * 0.85); core.cd = 60; sfx('cannon'); } }
    else if (c % (alone ? 74 : 104) === 64) { t.spin = (t.spin || 0) + 0.37; ring(x, y + 6, 9, bspeed() * 0.7, t.spin, 'B'); core.cd = 60; sfx('cannon'); }
  }
}
function wave(k) {
  if (k === 'den') { if (left() < DEN.room + 1200) return 1; den(); return 1; }
  const g = G(), p = player, far = uAt(-70), c = g.CX(far), s = aAt(p.x) < g.CX(uAt(p.y)) ? -1 : 1, lead = n => uAt(p.y) + gw.v * n; /* (lead: the place the ship will be at in n frames) */
  if (k === 'boulders' || k === 'boulders2') { const n = k === 'boulders' ? 3 : 5; for (let i = 0; i < n; i++) { const d = i % 2 ? 1 : -1, u = far + i * 58; thing('boulder', u, g.CX(u) + d * 86, { hp: 5, hw: 13, hh: 13, va: -d * (0.75 + 0.35 * Math.random()), vu: -0.4 }); } sfx('gboom'); return 130; }
  if (k === 'slideA') { slide(lead(100), s, 'snow', 44, 88); return 110; }
  if (k === 'slideB') { slide(lead(96), s, 'snow', 40, 84); slide(lead(96) + 190, -s, 'snow', 40, 128); return 165; }
  if (k === 'slideC') { for (let i = 0; i < 4; i++) slide(lead(96) + i * 150, i % 2 ? -s : s, 'snow', 34, 84 + i * 42); return 250; }
  if (k === 'ice' || k === 'ice2') { const row = gw.rows++, u = far + 60, n = 11, th = 2 + ((Math.random() * 7) | 0); for (const r of k === 'ice2' ? [0, 1] : [0]) for (let i = 0; i < n; i++) { const uu = u + r * 190, a = g.CX(uu) - 96 + 192 * (i + 0.5) / n, thin = r ? i === (th + 5) % 9 + 1 : i === th; thing('ice', uu, a, { hp: thin ? 5 : 26, hw: 9.4, hh: 8, thin, row: row * 2 + r, score: 150 }); } if (!gw.ice) { gw.ice = 1; say('ICE AHEAD', 'SHOOT THE CRACKED PILLAR', 90); } return k === 'ice2' ? 210 : 165; }
  /* icicles break from the vault: a ring where each will come down, the first where the ship is going */
  if (k === 'spikes' || k === 'spikes2') { const n = k === 'spikes' ? 6 : 10, a0 = aAt(p.x) - g.CX(uAt(p.y)); sfx('snap'); for (let i = 0; i < n; i++) { const wait = 76 + i * 14, u = lead(wait), a = g.CX(u) + (i % 3 ? clamp((Math.random() * 2 - 1) * 82, -82, 82) : clamp(a0 + rnd(-8, 8), -82, 82)); thing('spike', u, a, { hp: 9, hw: 11, hh: 11, wait, untarget: true, score: 300 }); } return 110 + n * 14; }
  gw.surge = { t: 0, up: k === 'surge2' ? 118 : 96 }; sfx('roar'); return 150;
}
function runTick(e) {
  const p = player, near = left(); gw.v = lerp(gw.v, p && p.dead ? gw.v0 * 0.75 : gw.v0, 0.03); feel.shake = Math.max(feel.shake, 1.3);
  if (gw.den) denTick(e);
  const D = gw.den; if (near > (D ? DEN.near + 260 : 620) && !(D && D.k === 'alpha') && !(p && p.dead) && --gw.next <= 0) { if (D) gw.next = wave(PACK[D.n++ % PACK.length]) + 50; else { gw.next = wave(PLAN[gw.wave % PLAN.length]); gw.wave++; } }
  /* the front: it rolls along the lower edge, and now and then it reaches for the ship, first a roar, then the wave */
  let y = H - 26 + 3 * Math.sin(gf / 23); const S = gw.surge; if (S) { S.t++; const f = S.t < 50 ? 0 : S.t < 95 ? sm((S.t - 50) / 45) : S.t < 135 ? 1 : 1 - sm((S.t - 135) / 60); y -= S.up * f; if (S.t > 200) gw.surge = null; } if (p && p.dead) { gw.surge = null; y = H + 60; } gw.front = lerp(gw.front, y, 0.12);
  if (p && !p.dead && p.y > gw.front - 5) { if (hurt('avalanche')) gw.surge = null; else p.y = Math.max(20, gw.front - 6); }
  if (gf % 55 === 0) sfx('gboom');
  if (left() <= 0) { gw.ph = 'out'; gw.t = 0; gw.den = null; gone(e, 0); gone(e, 1); for (const o of world.enemies) if (o.type === 'gwthing') o.dead = true; gw.slides.length = 0; gw.surge = null; if (p) p.inv = Math.max(p.inv, 400); sfx('bigboom'); sfx('roar'); feel.shake = 14; feel.flashFx = 6; ev({ k: 'burst' }); say('DAYLIGHT', '', 110); addScore(gw.deaths ? 10000 : 25000); if (p) label(p.x, p.y - 20, gw.deaths ? '10000' : 'ESCAPE 25000'); }
}

/* ================= every frame */
const far = () => clamp((8000 - gw.u) / 1800, 0, 1); /* (the gorge has an end: a fight that takes very long is flown ever slower) */
function tick(e) {
  gw.t++; gw.all++; const p = player;
  if (gw.held) { gw.v = world.scrollV; gw.u = rowU(); } else if (!turning()) gw.u += gw.v * (gw.back ? -1 : 1);
  if (gw.held && gw.u > 60) { gw.held = false; world.scrollTarget = 0; world.scrollV = 0; }
  if (!gw.held) { world.scrollV = 0; world.scrollTarget = 0; }
  if (gw.ph === 'mouth') { if (gw.u > -150) gw.lean = 1; if (gw.u > -40) { gw.ph = 'alpha'; gw.t = 0; } }
  else if (gw.ph === 'alpha') { gw.v = gw.held ? gw.v : lerp(gw.v, LIFT * far(), 0.02); alphaTick(e); }
  else if (gw.ph === 'omega') { gw.v = lerp(gw.v, 1.55 * far(), 0.02); omegaTick(e); }
  else if (gw.ph === 'quake') quakeTick(e); else if (gw.ph === 'dive') diveTick(); else if (gw.ph === 'turn') turnTick(); else if (gw.ph === 'run') runTick(e);
  else if (gw.ph === 'out') { gw.v = lerp(gw.v, 2.9, 0.03); gw.front = H + 80; gw.fu = Math.min(G().ICE_B - 40, gw.u - 40); if (p) p.inv = Math.max(p.inv, 60); if (p && !p.dead && uAt(p.y) > G().ICE_B + 350) { gw.ph = 'turn'; gw.t = 0; gw.p0 = [p.x, p.y]; gw.pa = aAt(p.x); gw.pu = uAt(p.y); } }
  else if (gw.ph === 'end') { gw.v = lerp(gw.v, 0.12, 0.03); if (p) p.inv = Math.max(p.inv, 60); gw.fu = G().ICE_B + lerp(-40, 185, 1 - (1 - Math.min(1, gw.t / 170)) ** 2.4); if (gw.t < 120) feel.shake = Math.max(feel.shake, 5 * (1 - gw.t / 120)); if (gw.t === 185) { gw.over = true; e.dead = true; world.quiet = true; e.gw = false; if (e.seenC && !e.kc) { e.kc = true; run.stats.kills++; } addScore(e.score); checkExtend(); bossDead(e); world.scrollTarget = 0; } }
  if (e.dead) return false;
  if (!turning()) { for (const w of gw.wrecks) w.t++; if (gw.ph === 'mouth' || gw.ph === 'out' || gw.ph === 'end') { /* open country */ } else wallsTick(); slidesTick(e); } place(e);
  if (p && p.dead && !gw.wasDead) gw.deaths = (gw.deaths | 0) + 1; gw.wasDead = !!(p && p.dead);
  if (gw.hint === 0 && gw.ph === 'alpha' && gw.t > 420) { gw.hint = 1; say('SNOW ON THE RIM', 'SHOOT IT DOWN ON THEM', 130); }
  return gw.ph === 'alpha' || gw.ph === 'omega' || denOn();
}
{ const real = BOSS.train.move; BOSS.train.move = function (e) { if (!e.gw && !e.trains && on()) start(e); return e.gw ? tick(e) : real.apply(this, arguments); }; }
for (const [k, f] of [['holdFire', () => 40], ['shielded', () => false], ['coreFire', () => {}], ['tick', () => {}]]) { const real = BOSS.train[k]; BOSS.train[k] = function (e) { return e.gw ? f(e) : real ? real.apply(this, arguments) : undefined; }; }
/* the escape is part of the fight: Omega's core does not end it */
{ const real = damagePart; damagePart = function (e, p, d) { if (!e.gw) return real.apply(this, arguments); if (p.off || p.dead || !gw || (gw.ph !== 'alpha' && gw.ph !== 'omega' && !denOn()) || !e.trains[p.tr].on) return; if (p.k === 'core' && p.armored) { d *= 0.1; if (gf % 6 === 0) ev({ k: 'clang', x: e.x + p.ox, y: e.y + p.oy }); }
  if (p.k === 'core' && p.hp - d <= 0) { p.hp = 0; if (gw.ph === 'run') { denDown(e, p.tr); return; } if (p.tr === 1) { quake(); return; } } return real.call(this, e, p, d); }; }
{ const real = yardTrainDown; yardTrainDown = function (e, p) { if (!e.gw) return real.apply(this, arguments); const t = e.trains[0]; addScore(10000); label(t.x, t.y - 20, '10000'); cancelBullets(t.x, t.y, 0); dropMedals(t.x, t.y, 5); boom(t.x, t.y, 30, 'g'); say('ALPHA FLEES', 'BURNING, UP THE LINE', 90); t.rt = 0; t.ram = 0; t.stun = 0; e.dying = 0; gw.ph = 'omega'; gw.t = 0; gw.slides.length = 0; world.enemies.push(E('pod', { x: clamp(xAt(G().CX(uAt(0))), 30, W - 30), y: -16, bossPod: true })); return false; }; }
/* the view follows the gorge's bends, and the ship a little */
{ const real = vfCam; vfCam = function () { const c = real.apply(this, arguments); return gw && gw.cam > 0 ? Math.round(lerp(c, clamp(gw.camX, 0, VF.W - SW), sm(gw.cam))) : c; }; }
{ const real = B.ui; B.ui = () => { const u = real(); if (!gw || !gw.e || gw.over || gw.run !== run) return u; const e = gw.e, ti = gw.ph === 'omega' ? 1 : 0, sum = k => e.parts.reduce((n, p) => p.tr === ti ? n + Math.max(0, p.dead && k === 'hp' ? 0 : p[k]) : n, 0);
  if (gw.ph === 'alpha' || (gw.ph === 'omega' && e.trains[1].on)) u.boss = { ref: 90001 + ti, boss: true, name: NAME[ti], hp: sum('hp'), mx: sum('maxhp'), ar: 0, am: 0 }; else if (denOn()) { const both = gw.den.k === 'pack', q = e.parts.filter(p => p.full && (both ? p.k === 'core' : p.tr === 0)), m = Math.max(0, Math.round(left() / 40) * 10); u.boss = { ref: both ? 90005 : 90004, boss: true, name: (both ? 'ALPHA AND OMEGA: ' : 'ALPHA: ') + m + ' M', hp: q.reduce((n, p) => n + (p.dead ? 0 : Math.max(0, p.hp)), 0), mx: q.reduce((n, p) => n + p.maxhp, 0), ar: 0, am: 0 }; } else if (gw.ph === 'run') u.boss = { ref: 90003, boss: true, name: 'TO THE LIGHT: ' + Math.max(0, Math.round(left() / 40) * 10) + ' M', hp: Math.max(1, left()), mx: gw.total, ar: 0, am: 0 }; else u.boss = null; return u; }; }
{ const real = B.step; B.step = () => { const r = real(); if (on() && (gf & 3) === 0) { const S = run.sortie, wy = S.planY0 - S.plan.land3.G0 + 14; for (const o of world.enemies) if (o.ground && o.wy !== undefined && o.wy < wy && o.type !== 'boss') o.dead = true; } /* (nothing of the plan's own gorge) */ if (gw && (gw.run !== run || gw.S !== run.sortie || app.state === 'title')) gw = null; if (!gw) return r;
  if (gw.over) { gw.u += gw.v * (gw.back ? -1 : 1); }
  const p = player, y = H * 0.5, c = xAt(G().CX(uAt(y))), t = turning() ? (p ? p.x : W / 2) : c + ((p && !p.dead ? p.x : c) - c) * 0.5; if (gw.ph !== 'mouth' || gw.u > -100) gw.cam = Math.min(1, gw.cam + 0.012); if (gw.ph === 'dive' && gw.t < 2) gw.camX = undefined; gw.camX = gw.camX === undefined ? t - SW / 2 : lerp(gw.camX, t - SW / 2, 0.07); return r; }; }
/* for the page: everything gorge3d.js draws */
B.gw = () => { if (!gw || gw.run !== run) return null; const e = gw.e, V = gw.pivot || [W / 2, H, 0, gw.u]; return { ph: gw.ph, t: gw.t, all: gw.all, u: gw.u, v: gw.v, held: gw.held, back: gw.back, fu: gw.fu, white: gw.white || 0, yaw: gw.yaw, bank: gw.bank, lean: gw.lean, pivot: V, front: gw.front, surge: gw.surge ? gw.surge.t : 0, slides: gw.slides, corn: gw.corn, wrecks: gw.wrecks, over: !!gw.over, ram: e.trains[0].ram | 0, things: world.enemies.filter(o => o.type === 'gwthing' && !o.dead), G0: run.sortie.plan.land3.G0, planY0: run.sortie.planY0, trains: e.trains, den: gw.den }; };
B.gwEvents = () => { if (!gw || !gw.ev.length) return []; const v = gw.ev; gw.ev = []; return v; };
B.gwState = () => gw; /* (for the tests) */
B.gwTest = { quake, slide, thing, pose, uAt, yAt, aAt, xAt, walls, wave, den };
})();
