/* Feuervogel 3D, level 3's rules (night.js: its land; night-scenes.js: how all this is drawn). Read as text and put into bridge.js where it says NIGHT RULES, so it runs inside the game and sees all of it.
   The Night Hammer reaches very far: from the first minute its shells come from beyond the horizon, down a lane that is warned of. The power station feeds the searchlights further on: with its turbine hall gone the land goes dark.
   An ammunition train steams north beside the ship: every car of shells that burns is a shell less for the gun. At the end the gun itself: first a chase along the rails; then it takes up its firing position, its armour too thick
   from the side, and the only way in is from straight above: up through the clouds (the player steers between its shells from below and the flak ahead), over the top, down on it at ninety degrees, and out at the last moment.
   Three attacks, each with a danger of its own (NIGHT.acts): balloons and flak; searchlights and the gun's own shells; everything, with the barrel straight up, loading. The last one takes a Nova, and one floats by to be caught; dropped into
   the muzzle it is followed down the barrel in a film shot (NIGHT.film).
   Only block comments here (the text goes into a page) */
const NIGHT = {
  shell: { at: [300, 790, 1190, 1440, 2060, 3100, 3400, 3800], seek: 55, warn: 62, cross: 24, r: 25, near: 46, pay: 500, hole: 25, burn: 40 },
  power: { hp: 80, pay: 5000, from: 420, to: 2760, v: 13 },
  belt: { from: 1560, to: 2060, lamps: [[60, 1600], [392, 1650], [118, 1745], [330, 1800], [70, 1895], [385, 1960]], r: 24, v: 1.25, high: 150, hold: 46, burst: 17, hp: 7, pay: 800 },
  train: { at: 2750, last: 3560, y: 235, cars: ['flatcar', 'ammocar', 'ammocar', 'ammocar', 'ammocar', 'flatcar'], stay: 1150, pay: 6000, spread: 15 },
  gun: { run: 1400, low: [400, 400], y: 222, up: [0.8, 0.45, 0.15], down: [0.6, 0.28, 0], raise: [0.55, 1.05, Math.PI / 2], stand: 150, climb: 390, pull: 120, out: 60 },
  dive: { top: 2400, v: [2.6, 6.6], ramp: 380, open: 560, floor: 240, slow: 3.7, r: [34, 30, 27], miss: 8, auto: 120, nerve: [70, 170], pay: 5000, half: 92 },
  /* the climb: from a to b (shares of it) the player steers and is shot at; v: how fast things come, sight: from how far; r: how near is a hit */
  rise: { a: 0.17, b: 0.80, v: 4.2, sight: 270, flak: 17, shell: 14, tell: 52, lift: [-70, 60], reach: 84 },
  /* climb: what comes, one after the other ('f' flak ahead, 's' a shell from the gun behind); dive: balloons, flak, searchlights, the heights at which the gun fires */
  acts: [{ climb: 'ffsf', balloons: 4, flak: 6, lights: 0, fire: [] }, { climb: 'ssfs', balloons: 2, flak: 3, lights: 3, fire: [1750, 1120] }, { climb: 'fsfsfs', balloons: 4, flak: 7, lights: 2, fire: [1850, 1080] }],
  light: { r: 22, hold: 34, half: 62, v: 0.02 },
  nova: { at: 0.34, v: 3, r: 22, again: 1500, pay: 500 },
  film: { muzzle: 112, boom: 190, thud: 322, n: 372, skip: 45 }
};
B.NIGHT = NIGHT; let ng = null;
const nightRun = () => !!(run.sortie && run.sortie.night3), nightRow = () => run.sortie.planY0 + world.scroll; /* (the plan's row at the screen's top edge) */
const nightWy = y => run.sortie.planY0 - y, nightTone = (...a) => { if (!muted && actx) tone(...a); };
const nightNew = S => ({ S, t: 0, shell: null, holes: 0, shells: NIGHT.shell.at.slice(), dodged: 0, power: null, dark: null, lamps: null, caught: 0, flak: 0, train: null, trainDone: false, burnt: 0, high: null, safe: false, mine: false, drag: 0, downWas: false });
const nightHigh = () => ng && ng.high; /* (the climb, the dive and the pull-out: the ship is far above the game's plane, and nothing of it reaches the ship) */
{ const real = die; die = function (why) { if (ng && nightRun() && (ng.safe || ng.high) && !ng.mine) return; return real.apply(this, arguments); }; }
{ const real = firing; firing = function (p = player) { if (nightHigh()) { p.charge = 0; return; } return real.apply(this, arguments); }; }
{ const real = encHeld; encHeld = function (k) { return real.apply(this, arguments) || (!!ng && nightRun() && (!!ng.high || !!ng.stand || (!!ng.train && ng.train.on && k === 'air') || (!!ng.belt && k === 'air'))); }; }
{ const real = canFire; canFire = function (e) { return real.apply(this, arguments) && !(ng && ng.dark && e.wy !== undefined && nightRun() && nightDark(e.wy) && ((gf >> 6) + (e.__fv | 0)) % 2); }; } /* (in the dark every gunner sees the ship half of the time) */
const nightDark = wy => { const y = run.sortie.planY0 - wy; return ng.dark && y > ng.dark.a && y < ng.dark.b; };
const nightHit = why => { ng.mine = true; try { return hitShip(why); } finally { ng.mine = false; } };
{ const real = B.nudge; B.nudge = (dx, dy) => { if (ng && ng.high && dy > 0) ng.drag += dy; if (ng && ng.high && ng.high.st !== 'dive' && ng.high.st !== 'climb') return; real(dx, dy); }; }
{ const real = B.bomb; B.bomb = () => { if (nightHigh()) { ng.drop = true; return; } real(); }; } /* (up there the Nova's button lets go of the bomb and pulls out; it costs no Nova) */

/* ================= the shells from beyond the horizon */
function farShell(near) { ng.shell = { k: 'seek', t: 0, x: clamp(player ? player.x + rnd(-40, 40) : W / 2, 40, W - 40), near: !!near, n: ng.holes }; sfx(near ? 'charge' : 'horn'); haptic('warn'); if (!near) B.events.push({ k: 'Nflash', big: 0.6 });  }
/* s.y: where it is over the ground; s.iy: where it strikes (marked while it is locked); s.alt: how high it still is. It sweeps its lane on the way down, and the blast runs on down the lane */
function farTick() {
  const F = NIGHT.shell, s = ng.shell, p = player; if (!s) return; s.t++; const gun = s.near && world.enemies.find(e => e.nh && !e.dying);
  if (s.k === 'seek') { if (p && !p.dead) s.x += clamp((p.x - s.x) * 0.1, -3, 3); if (s.t >= F.seek) { s.k = 'lock'; s.t = 0; s.iy = clamp(p ? p.y - 30 : H * 0.62, H * 0.4, H * 0.72); nightTone(880, 0.12, 'square', 0.03, 660); } return; }
  if (s.k === 'lock') { if (gun) gun.nh.heat = s.t < F.warn - 14 ? s.t / (F.warn - 14) : 0; /* (the gun itself: its rings light up, and it kicks) */ if (s.t === F.warn - 34) nightTone(1700, 1, 'sine', 0.04, 260); if (s.t === F.warn - 14) { sfx('cannon'); B.events.push({ k: 'Nflash', big: 1 }); } if (s.t >= F.warn) { s.k = 'fly'; s.t = 0; s.y = -60; s.alt = 150; } return; }
  if (s.k === 'fly') { const y0 = s.y, u = s.t / F.cross; s.y = -60 + (s.iy + 60) * u; s.alt = 150 * (1 - u * u); feel.shake = Math.max(feel.shake, 2 + 4 * u); const hit = u >= 1;
    for (const e of world.enemies.slice()) if (!e.dead && !e.dying && !e.ground && !e.surface && e.type !== 'boss' && e.type !== 'wing' && e.type !== 'pod' && Math.abs(e.x - s.x) < F.r + 6 && e.y > y0 - 10 && (hit || e.y < s.y + 10)) { e.hp = 0; kill(e); }
    for (const b of world.ebul) if (Math.abs(b.x - s.x) < F.r) b.dead = true;
    if (p && !p.dead && !s.past && (hit || s.y > p.y)) { s.past = true; const d = Math.abs(p.x - s.x); if (d < F.r) nightHit('hammershell'); else if (d < F.near) { ng.dodged++; addScore(F.pay); label(p.x, p.y - 18, 'CLOSE ' + F.pay); checkExtend(); p.x = clamp(p.x + Math.sign(p.x - s.x || 1) * 5, 8, W - 8); } }
    if (hit) { const [gx, gwy] = underShip(s.x, s.iy); ng.holes++; feel.shake = Math.max(feel.shake, 16); feel.flashFx = Math.max(feel.flashFx, 2); sfx('bigboom'); sfx('gboom'); haptic('big'); nightTone(95, 1.1, 'sine', 0.16, 26); B.events.push({ k: 'dmg', x: gx, wy: gwy, r: F.burn, bare: true }, { k: 'Nhole', x: gx, wy: gwy, r: F.hole, lane: true }); wreckAll((x, wy) => Math.hypot(x - gx, wy - gwy) < F.burn); worksBlast(gx, gwy, F.burn); boom(gx, gwy + world.scroll, 30, 'g'); ng.shell = null; } }
}

/* ================= the power station, and the dark */
function powerTick(top) {
  const S = run.sortie, w = worksAll(); if (!w || ng.dark) { if (ng.dark && ng.dark.b < NIGHT.power.to) { const D = ng.dark; D.b = Math.min(NIGHT.power.to, D.b + NIGHT.power.v); D.go = D.b < NIGHT.power.to; if (gf % 7 === 0 && D.b < top + 60) sfx('clunk'); } return; }
  if (!ng.power) { ng.power = w.list.filter(b => b.it.label === 'Turbine hall' && b.hit); for (const b of ng.power) if (!b.dead) b.hp = b.max = Math.max(b.max, NIGHT.power.hp); } if (!ng.power.length) return; const y = Math.min(...ng.power.map(b => S.planY0 - b.wy));
  if (ng.power.every(b => b.dead)) { const b = ng.power[0]; ng.dark = { a: y - NIGHT.power.from, b: y - 40, t: 0, go: true }; addScore(NIGHT.power.pay); checkExtend(); label(b.x, b.wy + world.scroll, '+' + NIGHT.power.pay); sfx('power'); sfx('gboom'); feel.shake = Math.max(feel.shake, 8); nightTone(320, 1.8, 'sawtooth', 0.03, 40); }
}

/* ================= the refinery beside the line: some of its tanks burn already; one shot takes the next with it, and what stands near them */
const REF = B.REFINERY = { hp: 9, reach: 74, blast: 44, spread: 17, pay: 800, all: 6000 };
ENT.ngtank = { stats: { hp: REF.hp, hw: 14, hh: 14, score: 300 }, update(e) { e.x = e.wx; e.y = e.wy + Math.floor(world.scroll); if (e.y > H + 40) e.dead = true; }, onKill(e) { e.dead = true; refGone(e.rt); return true; } }; if (typeof DEATHS === 'object') DEATHS.ngtank = { onKill: ENT.ngtank.onKill };
function refGone(t) { if (t.lit) return; t.lit = true; t.at = gf; const y = nightWy(t.y) + world.scroll; addScore(REF.pay); label(t.x, y - 12, String(REF.pay)); sfx('bigboom'); haptic('big'); feel.shake = Math.max(feel.shake, 8); boom(t.x, y, 28, 'g'); B.events.push({ k: 'dmg', x: t.x, wy: nightWy(t.y), r: REF.blast, bare: true }, { k: 'Nburst', x: t.x, wy: nightWy(t.y) }); wreckAll((x, wy) => Math.hypot(x - t.x, wy - nightWy(t.y)) < REF.blast);
  for (const e of world.enemies.slice()) if (e.ground && !e.dead && !e.dying && e.type !== 'ngtank' && !e.shells && Math.hypot(e.wx - t.x, e.wy - nightWy(t.y)) < REF.blast) damage(e, 40);
  for (const o of ng.ref) if (!o.lit && Math.hypot(o.x - t.x, o.y - t.y) < REF.reach) world.later.push({ at: gf + REF.spread, fn: () => { if (o.e && !o.e.dead && !o.lit) { o.e.hp = 0; kill(o.e); } } });
  if (ng.ref.every(o => o.lit)) { addScore(REF.all); checkExtend(); label(t.x, y - 26, '+' + REF.all); sfx('power'); world.items.push(mkItem('W', clamp(t.x, 30, W - 30), clamp(y, 40, H - 60))); } }
function refTick() { const R = run.sortie.plan.land3 && run.sortie.plan.land3.refinery; if (!R) return; if (!ng.ref) ng.ref = R.tanks.map(t => ({ ...t })); for (const t of ng.ref) { const y = nightWy(t.y) + world.scroll; if (t.e || t.lit || y < -40 || y > H) continue; t.e = G('ngtank', t.x, nightWy(t.y), { rt: t, hp: REF.hp * hpm(), hw: t.r * 0.8, hh: t.r * 0.8, noGuard: true }); world.enemies.push(t.e); } }

/* ================= the patrol boats on the great river: each with a searchlight of the belt's kind */
const RBOATS = [[70, -26, 1], [372, 24, -1], [214, -2, 1]];
{ const real = ENT.pt.update; ENT.pt.update = function (e) { if (!e.nrv) return real.apply(this, arguments); const L = run.sortie.plan.land3; e.wx += e.nrv * 0.34; if (e.wx > W - 26 || e.wx < 26) e.nrv *= -1; const at = x => nightWy(L.riverRow(x) + e.off); e.wy += (at(e.wx) - e.wy) * 0.1; const hd = Math.atan2(at(e.wx + e.nrv * 12) - at(e.wx), e.nrv * 12); e.hd += clamp(angDiff(e.hd, hd), -0.05, 0.05); e.x = e.wx; e.y = e.wy + Math.floor(world.scroll); if (gf % 5 === 0) foam(e.x - Math.cos(e.hd) * 15, e.y - Math.sin(e.hd) * 15); if (hasT()) e.ta += clamp(angDiff(e.ta, aim(e.x, e.y)), -0.06, 0.06); if (--e.cd <= 0 && canFire(e, 90)) { e.cd = Math.round(100 * fireSlow()); eshot(e.x, e.y, e.ta, bspeed()); sfx('gun'); } if (e.y > H + 40) e.dead = true; }; }
function boatOf(l) { const L = run.sortie.plan.land3, wy = nightWy(L.riverRow(l.x0) + l.boat[1]), y = wy + world.scroll; if (!l.e && !l.out && y > -40 && y < H) { l.e = G('pt', l.x0, wy, { nrv: l.boat[2], off: l.boat[1], hd: l.boat[2] > 0 ? 0 : PI, ta: PI / 2, cd: 70 + l.i * 20, keep: true, noGuard: true, dx: 0 }); l.e.hp *= 1.6; l.e.ground = false; l.e.surface = true; world.enemies.push(l.e); l.x = l.x0; l.y = Math.max(60, y + 60); } if (l.e) { l.x0 = l.e.wx; l.y0 = run.sortie.planY0 - l.e.wy; } }

/* ================= the searchlight belt: a beam that holds the ship long enough brings the flak down on it */
function beltTick(top) {
  const L = NIGHT.belt; if (!ng.lamps) { const R = run.sortie.plan.land3, r = R && R.river && R.riverRow ? R.river.y : 1e9; if (top < Math.min(L.from, r - R.river.w - 30) - 30) return; ng.lamps = [...(r < 1e9 ? RBOATS.map((b, i) => ({ i, x0: b[0], y0: r, boat: b, e: null, x: b[0], y: 0, a: i * 2.1, on: 0, held: 0 })) : []), ...L.lamps.map(([x, y], i) => ({ i, x0: x, y0: y, e: null, x, y: 0, a: i * 2.4, on: 0, held: 0 }))]; }
  const p = player, live = p && !p.dead; ng.belt = false; let held = false;
  for (const l of ng.lamps) { if (l.boat) boatOf(l); const wy = nightWy(l.y0), y = wy + world.scroll;
    if (!l.boat && !l.e && !l.out && y > -40 && y < H) { l.e = G('search', l.x0, wy, { hp: L.hp * hpm(), score: L.pay, war: true, off: 99, ph: 0, ba: PI / 2, keep: true }); l.e.gen = { dead: true }; world.enemies.push(l.e); l.x = l.x0; l.y = Math.max(60, y + 60); }
    if (!l.e) continue; if (l.e.dead || y > H + 60 || nightDark(wy)) { if (l.e.dead && !l.out) ng.shot = (ng.shot || 0) + 1; l.out = true; l.on = 0; if (l.e.dead || y > H + 60) l.e = null; continue; }
    ng.belt = true; l.on = Math.min(1, l.on + 0.02); l.a += 0.017; const seesIt = live && Math.hypot(p.x - l.x, p.y - l.y) < L.r + 2; l.held = seesIt ? 30 : Math.max(0, l.held - 1); if (seesIt) held = true;
    const tx = l.held && live ? p.x : l.x0 + (W / 2 - l.x0) * 0.55 + Math.sin(l.a) * 105, ty = l.held && live ? p.y : 235 + Math.sin(l.a * 0.63 + l.i) * 130, d = Math.hypot(tx - l.x, ty - l.y) || 1, v = Math.min(d * 0.08, l.held ? L.v : 1.6); l.x += (tx - l.x) / d * v; l.y += (ty - l.y) / d * v; }
  if (!ng.beltTold && ng.belt) { ng.beltTold = true; sfx('horn'); }
  if (!held) { ng.caught = Math.max(0, ng.caught - 2); return; } if (ng.caught === 0) { sfx('tick'); haptic('warn'); } ng.caught = Math.min(200, ng.caught + 1);
  if (ng.caught > L.hold && gf % L.burst === 0 && live) { const a = rnd(0, TAU), r = rnd(16, 40); flakShot(clamp(p.x + Math.cos(a) * r * 3, 10, W - 10), Math.max(12, p.y - 130 - rnd(0, 40))); ng.flak++; sfx('gun'); }
}

/* ================= the ammunition train beside the ship */
function trainStart() {
  const T = NIGHT.train, wy = H + 40 - Math.floor(world.scroll), tid = ++world.trainId, m = hpm(), n = T.cars.length, x = 206, add = (type, k, o) => { const e = G(type, x, wy + k * 30 + (k ? 6 : 0), { train: tid, v: -1, up: true, scripted: true, shells: true, ga: -PI / 2, cd: 60 + k * 20, war: true, ...o }); world.enemies.push(e); return e; };
  world.trainLeft[tid] = n + 1; trainBonus[tid] = T.pay; const loco = add('loco', 0, { hp: 60 * m, hh: 20, cd: 999 });
  ng.train = { on: true, t: 0, tid, loco, cars: T.cars.map((k, i) => add(k, i + 1, { hp: (k === 'ammocar' ? 13 : 11) * m, hh: 13, hw: 6 })), chain: [], n: T.cars.filter(k => k === 'ammocar').length }; ng.trainDone = true; sfx('whistle'); 
}
function trainTick() {
  const R = ng.train, T = NIGHT.train; if (!R || !R.on) return; R.t++; const all = [R.loco, ...R.cars], live = all.filter(e => !e.dead), sv = world.scrollV;
  /* it catches up, keeps level with the ship for a while, then it steams away */
  if (!R.loco.dead) { const y = R.loco.y, goal = R.t < T.stay ? T.y - 150 + 40 * Math.sin(R.t * 0.008) : -260, dv = clamp((y - goal) * 0.02, -0.5, R.t < T.stay ? 1.5 : 1.2); R.v = R.v === undefined ? -1.6 : R.v + (-(sv + dv) - R.v) * 0.04; for (const e of live) e.v = R.v; }
  R.cars.forEach((e, i) => { if (!e.dead || R.chain.includes(i)) return; R.chain.push(i); if (e.type !== 'ammocar') return; ng.burnt++; feel.shake = Math.max(feel.shake, 10); sfx('bigboom'); haptic('big'); boom(e.x, e.y, 30, 'g'); B.events.push({ k: 'dmg', x: e.wx, wy: e.wy, r: 34, bare: true }, { k: 'Nburst', x: e.wx, wy: e.wy });
    for (const j of [i - 1, i + 1]) { const o = R.cars[j]; if (o && !o.dead) world.later.push({ at: gf + T.spread, fn: () => { if (!o.dead && !o.dying) { o.hp = 0; o.turDead = true; kill(o); } } }); } });
  if (R.chain.length === R.cars.length && !R.all) { R.all = true; if (!R.loco.dead) world.later.push({ at: gf + 20, fn: () => { if (!R.loco.dead) { R.loco.hp = 0; kill(R.loco); } } }); }
  if (!live.length || R.t > 60 && live.every(e => e.y < -60 || e.y > H + 70)) { R.on = false; for (const e of live) e.dead = true; }
}

{ const real = blockedMove; blockedMove = function (e) { return e && e.shells ? false : real.apply(this, arguments); }; } /* (nothing stops this one) */
/* (and every train keeps to its track through the swings and the points, and turns with it; a standing wagon stands) */
{ const real = trainMove; trainMove = function (e) {
  const D = nightRun() && run.sortie.plan && run.sortie.plan.land3; if (!D || !D.railAt) return real.apply(this, arguments); if (e.stands) { groundPos(e); return; }
  const row = () => run.sortie.planY0 - e.wy, y = row(), at = D.swingAt, was = e.scripted, x = e.wx; if (at(y) || at(y + 34) || at(y - 34)) e.scripted = true; const r = real.apply(this, arguments); e.scripted = was; const z = row(), s0 = e.slope || 0, goal = x + s0 * (z - y); let b = null, c = 0;
  for (const q of D.railAt(z)) { const d = Math.abs(q[0] - goal) + 8 * Math.abs(q[1] - s0); if (Math.abs(q[0] - goal) < 14 && (!b || d < c)) { b = q; c = d; } } if (!b) return r;
  e.slope = b[1]; e.wx = goal + clamp(b[0] - goal, -0.8, 0.8); e.x = e.wx; e.ang = Math.atan(b[1]); return r; }; }
/* wagons stand in the marshalling yard and on the heath's sidings: real ones, that burn like any other. They come on far above the picture */
function yardStock(top) {
  const D = run.sortie.plan.land3; if (!D || !D.stock) return; if (ng.stock === undefined) ng.stock = top - H - 40; for (const e of world.enemies) if (e.stands && e.y > H + 45) e.dead = true; const b = top + 170; if (b <= ng.stock) return; const list = D.stock(ng.stock, b); ng.stock = b;
  for (const w of list) world.enemies.push(G(w.k === 2 ? 'flatcar' : 'boxcar', w.x, nightWy(w.y), { stands: true, far: 420, v: 0, ga: PI / 2, medals: 0, cd: w.k === 2 ? 90 + Math.floor(rnd(0, 120)) : 999 }));
}
/* in the gun's own country a second train, on the outer track the first one has left free: it comes from behind and overtakes the ship */
{ const real = planTrains; planTrains = function (sc) {
  const S = run.sortie, n0 = world.enemies.length, r = real.apply(this, arguments); if (!nightRun() || !S.arenaRails || !ng) return r; for (let k = n0; k < world.enemies.length; k++) { world.enemies[k].wy -= 110; world.enemies[k].far = 420; } /* (the 3D picture reaches further up) */
  for (const l of world.enemies) if (l.north && l.type === 'loco' && !l.dead && l.y < -240) { const all = world.enemies.filter(e => e.train === l.train && !e.dead); if (all.every(e => e.y < -110)) for (const e of all) e.dead = true; } /* (the whole train out of sight ahead: gone, and the next may come) */
  if (nightRow() < S.plan.L + H + 120 || ng.high || (ng.northCd = (ng.northCd === undefined ? 200 : ng.northCd) - 1) > 0 || world.enemies.some(e => e.type === 'loco' && e.up && !e.dead)) return r;
  const free = S.arenaRails.filter(x => !world.enemies.some(o => TRAIN_CARS.has(o.type) && !o.dead && !o.stands && Math.abs(o.wx - x) < 20)); ng.northCd = 420 + Math.floor(rnd(0, 260)); if (!free.length) { ng.northCd = 90; return r; }
  const x = free[Math.floor(rnd(0, free.length - 0.01))], m = hpm(), tid = ++world.trainId, n = 3 + Math.floor(rnd(0, 2.99)), v = -0.95, wy = H + 40 - sc; world.trainLeft[tid] = n + 1; trainBonus[tid] = 1500 * (n + 1);
  world.enemies.push(G('loco', x, wy, { train: tid, diesel: true, hp: 26 * m, hh: 19, v, up: true, north: true, far: 420, scripted: true })); for (let k = 0; k < n; k++) { const kd = carKind(0.35); world.enemies.push(G(kd, x, wy + 36 + k * 30, { train: tid, v, up: true, north: true, far: 420, scripted: true, ga: -PI / 2, cd: kd !== 'boxcar' ? 60 + Math.floor(rnd(0, 60)) : 999 })); } return r; }; }
/* (no other train on the line while the shells are on their way) */
{ const real = planTrain; planTrain = function () { if (ng && nightRun() && !run.sortie.arenaRails && ((ng.train && ng.train.on) || !ng.trainDone && nightRow() > NIGHT.train.at - 350)) return; return real.apply(this, arguments); }; }

/* ================= the Night Hammer itself. e.nh: st (run, stand, climb, dive, pull, out, low), stage (0 to 2: the breech, the shell hoist, the muzzle), raise (its barrel's angle), heat */
const GUN_AT = e => [e.x, e.y - 15 - (e.nh && e.nh.stage === 2 ? 21 : 0)]; /* (the last time its barrel stands straight up, and what is aimed at is the muzzle: models-hammer.js, axis) */
{ const real = damagePart; damagePart = function (e, p, d) { const n = e.nh; if (!n || p.k !== 'core' || n.kill || p.dead || e.dying) return real.apply(this, arguments);
  const lo = NIGHT.gun.up[n.stage] * p.maxhp; if (ng.high || p.hp - d < lo) { if (!ng.high && p.hp > lo) { p.hp = lo; p.hit = 3; } else if (gf % 6 === 0) { sfx('ping'); p.hit = 2; } n.shut = p.hp <= lo + 0.01; return; } return real.apply(this, arguments); }; }
{ const real = BOSS.railgun.move; BOSS.railgun.move = function (e) { const r = real.apply(this, arguments); if (nightRun()) hammerNight(e, r); return r; }; }
{ const real = BOSS.railgun.tick; BOSS.railgun.tick = function (e) { if (e.nh && e.nh.st !== 'run' && e.nh.st !== 'low') return; return real.apply(this, arguments); }; }
{ const real = BOSS.railgun.holdFire; BOSS.railgun.holdFire = function (e) { return e.nh && e.nh.st !== 'run' && e.nh.st !== 'low' ? 45 : real ? real.apply(this, arguments) : 0; }; }
const hammerGo = (e, st) => { e.nh.st = st; e.nh.t = 0; };
function hammerStand(e) { hammerGo(e, 'stand'); ng.stand = true; e.hb = null; e.chargeT = 0; e.lock = null; if (e.nr) e.nr.zones = []; for (const p of e.parts) p.caught = 0; sfx('horn'); haptic('warn'); }
function hammerNight(e, ready) {
  const n = e.nh || (e.nh = { st: 'run', t: 0, stage: 0, raise: 0, heat: 0, tries: 0, best: 0, dives: 0 }), N = NIGHT.gun, core = e.parts.find(p => p.k === 'core'); if (!ready && n.st === 'run') return; if (core.dead) return; const t = ++n.t; if (n.st !== 'run' && n.st !== 'low') core.ang += angDiff(core.ang, PI / 2) * 0.05;
  const up = n.st === 'stand' || ng.high ? N.raise[n.stage] : 0; n.raise += clamp(up - n.raise, -0.012, 0.012);
  if (n.st === 'run') { if (t === 420 || (t === 980 && ng.burnt < 3)) { if (!ng.shell) farShell(true); } if (!ng.shell && (t >= N.run || (n.shut && t > 760))) hammerStand(e); return; }
  if (n.st === 'low') { n.cy = undefined; if (t === 1) n.shut = false; if (t >= (n.failed ? 260 : N.low[Math.min(1, n.stage - 1)] || 300) || (n.shut && t > 300)) hammerStand(e); return; }
  /* from here on it stands still on its rails, in the middle of the picture */
  world.scrollTarget = 0; world.waveCd = Math.max(world.waveCd, 60); e.sta = 1; e.dwell = 200; e.arr = true; n.cy = n.cy === undefined ? e.cy : n.cy; n.cy += clamp((N.y - n.cy) * 0.03, -1.4, 1.4); e.y = e.cy = n.cy; if (e.recoil) e.recoil *= 0.9;
  if (n.st === 'stand') { if (t >= N.stand && Math.abs(N.y - e.cy) < 4 && player && !player.dead && !(app.resumeT > 0)) diveStart(e); return; }
  diveTickNight(e, n, core);
}

/* ================= up, over, and down on it from ninety degrees. The game's own x and y go on counting as where the ship is over the ground; ng.high.alt is how high over the plane the game is played in */
function diveStart(e) {
  const n = e.nh; hammerGo(e, 'climb'); ng.stand = false; const p = player; ng.high = { st: 'climb', t: 0, alt: 0, v: 0, stage: n.stage, hz: [], shells: [], fire: [], rise: [], lights: [], caught: 0, nova: null, lift: 0, sx: p.x, sy: p.y, free: false, x0: p.x, y0: p.y, tx: W / 2 + (Math.random() < 0.5 ? -1 : 1) * rnd(42, 62), ty: NIGHT.gun.y - 15 + rnd(-34, 34), wind: rnd(-1, 1), open: false, puffs: 0, id: gf }; ng.drop = false; ng.drag = 0; n.dives++; n.heat = 0;
  world.ebul.length = 0; world.shots.length = 0; for (const o of world.enemies) if (o.type !== 'boss' && !o.ground && !o.surface && o.type !== 'pod') o.dead = true; if (typeof beam !== 'undefined') beam = null; sfx('power'); nightTone(90, 3, 'sawtooth', 0.04, 420); 
}
function diveHazards(e, h) {
  const [gx, gy] = GUN_AT(e), A = NIGHT.acts[h.stage], n = A.balloons;
  for (let i = 0; i < n; i++) { const a = i / n * TAU + rnd(-0.4, 0.4), r = rnd(30, 74); h.hz.push({ k: 'balloon', x: gx + Math.cos(a) * r, y: gy + Math.sin(a) * r * 0.9, h: 620 + (i + rnd(0.2, 0.8)) / n * 1150, hp: 3, r: 13 }); }
  for (let i = 0; i < A.flak; i++) h.hz.push({ k: 'flak', h: 1950 - i * (1300 / A.flak), r: 17, x: null, y: null });
  for (let i = 0; i < A.lights; i++) h.lights.push({ i, a: i / A.lights * TAU + rnd(0, 1), bx: gx + (i % 2 ? 1 : -1) * (70 + i * 14), by: gy + 50 - i * 46, x: gx, y: gy, held: 0, on: 0 });
  h.fire = A.fire.slice(); h.rise = [...A.climb].map((k, i, L) => ({ k, at: NIGHT.rise.a + (NIGHT.rise.b - NIGHT.rise.a - 0.1) * i / L.length, x: null, d: 0, t: 0 }));
}
/* ---- the climb: seen from behind, the ship goes up the picture. d: how far something is above the ship's own line; h.lift: how far the player has steered it up or down from there */
function riseTick(h, u, p) {
  const R = NIGHT.rise, gx = h.gx; h.free = u > R.a && u < R.b;
  const near = x => clamp(x, gx - R.reach, gx + R.reach);
  for (const o of h.rise) { if (o.gone || u < o.at) continue; o.t++;
    if (o.k === 'f') { if (o.x === null) { o.x = near(p.x + rnd(-16, 16)); o.d = R.sight; } o.d -= R.v; if (o.d <= h.lift) { o.gone = true; B.events.push({ k: 'Nflak', x: o.x, y: p.y, alt: h.alt + o.d, side: true }); sfx('gboom'); feel.shake = Math.max(feel.shake, 5); if (Math.abs(p.x - o.x) < R.flak) nightHit('flak'); else if (Math.abs(p.x - o.x) < R.flak + 14) addScore(100); } continue; }
    /* a shell from the gun: a strip shows where, follows the ship for a moment, stands still, and up it comes */
    if (o.x === null) { o.x = near(p.x); sfx('charge'); } if (o.t < 20) o.x += clamp(near(p.x) - o.x, -2.4, 2.4); o.d = -330 + Math.max(0, o.t - R.tell) * 30; if (o.t === R.tell - 8) { sfx('cannon'); B.events.push({ k: 'Nflash', big: 0.8 }); }
    if (!o.past && o.d >= h.lift) { o.past = true; feel.shake = Math.max(feel.shake, 8); if (Math.abs(p.x - o.x) < R.shell) nightHit('hammershell'); else if (Math.abs(p.x - o.x) < R.shell + 22) { ng.dodged++; addScore(NIGHT.shell.pay); } } if (o.d > 420) o.gone = true; }
}
/* the Nova that floats by before the last attack: in the climb, and, if it was missed, once more on the way down */
function novaTake(h, p) { h.nova.got = true; if (run.bombs >= 6) addScore(2000); else { run.bombs++; addScore(NIGHT.nova.pay); startFx(1, 'nova'); } sfx('power'); haptic('power'); B.events.push({ k: 'Ngot', x: p.x, y: p.y, alt: h.alt }); }
function novaTick(h, u, p) {
  const N = NIGHT.nova, o = h.nova; if (h.stage !== 2 || o && o.got) return;
  if (h.st === 'climb') { if (!o) { if (u > N.at) h.nova = { x: clamp(h.gx + (p.x > h.gx ? -1 : 1) * 44, 20, W - 20), d: NIGHT.rise.sight, t: 0, side: true }; return; } o.t++; o.d -= N.v; o.h = h.alt + o.d; o.y = p.y; o.x += Math.cos(o.t * 0.05) * 0.5; if (Math.hypot(p.x - o.x, o.d - h.lift) < N.r) novaTake(h, p); return; }
  if (!o || o.side) { const a = rnd(0, TAU); h.nova = { x: h.gx + Math.cos(a) * 34, y: h.gy + Math.sin(a) * 34, h: N.again, t: 0 }; return; } o.t++; if (!o.past && h.alt <= o.h) { o.past = true; if (Math.hypot(p.x - o.x, p.y - o.y) < N.r + 4) novaTake(h, p); }
}
/* the searchlights on the way down: who stays in a beam gets flak */
function lightsTick(h, p) {
  const L = NIGHT.light; let held = false;
  for (const l of h.lights) { l.on = h.alt > 700 ? Math.min(1, l.on + 0.03) : Math.max(0, l.on - 0.05); l.a += L.v * (l.i % 2 ? -1 : 1); const seen = l.on > 0.5 && Math.hypot(p.x - l.x, p.y - l.y) < L.r; l.held = seen ? 20 : Math.max(0, l.held - 1); const tx = l.held ? p.x : h.gx + Math.cos(l.a) * L.half, ty = l.held ? p.y : h.gy + Math.sin(l.a * 1.3 + l.i) * L.half, d = Math.hypot(tx - l.x, ty - l.y) || 1, v = Math.min(d, l.held ? 0.75 : 1.5); l.x += (tx - l.x) / d * v; l.y += (ty - l.y) / d * v; if (seen) held = true; }
  if (!held) { h.caught = Math.max(0, h.caught - 2); return; } if (!h.caught) { sfx('tick'); haptic('warn'); } if (++h.caught >= L.hold) { h.caught = 0; h.hz.push({ k: 'flak', h: h.alt - h.v * 34, r: 17, x: p.x, y: p.y, t: 0 }); sfx('gun'); }
}
function diveTickNight(e, n, core) {
  const h = ng.high, D = NIGHT.dive, N = NIGHT.gun, p = player, [gx, gy] = GUN_AT(e); h.t++; h.gx = gx; h.gy = gy;
  if (h.st === 'film') { hammerFilm(e, n, h); return; }
  if (h.st === 'climb') { const u = clamp(h.t / N.climb, 0, 1), k = u * u * (3 - 2 * u), R = NIGHT.rise; h.alt = D.top * k; if (h.t === 1) diveHazards(e, h); if (!p || p.dead) { diveEnd(e, h, 'lost'); return; }
    /* (up and down move the ship in the picture, which here is height; over the top it is taken to where the dive begins) */
    const dy = p.y - h.sy, over = clamp((u - R.b) / (1 - R.b), 0, 1); h.lift = clamp(h.lift - (h.free ? dy : 0), ...R.lift) * (h.free ? 1 : 0.94); p.y = h.sy = h.y0 + (h.ty - h.y0) * k; if (over > 0) p.x += (h.tx - p.x) * 0.06; { const x = clamp(p.x, gx - R.reach, gx + R.reach); p.x = h.free ? x : p.x + (x - p.x) * 0.07; }
    riseTick(h, u, p); novaTick(h, u, p); if (p.dead) { diveEnd(e, h, 'lost'); return; }
    if (h.t >= N.climb) { hammerGo(e, 'dive'); h.st = 'dive'; h.t = 0; h.lift = 0; h.v = D.v[0]; sfx('roar'); nightTone(1500, 5.5, 'sine', 0.02, 420); } return; }
  if (h.st === 'dive') {
    if (!p || p.dead) { diveEnd(e, h, 'lost'); return; }
    h.open = h.alt < D.open; const want = h.open ? D.slow : D.v[0] + (D.v[1] - D.v[0]) * clamp(h.t / D.ramp, 0, 1); h.v += (want - h.v) * (h.open ? 0.12 : 1); const a0 = h.alt; h.alt -= h.v;
    /* the wind takes it aside; it keeps within sight of the gun */
    p.x += Math.sin(h.t * 0.011 + h.wind * 3) * 0.28; p.y += Math.cos(h.t * 0.009 + h.wind * 5) * 0.16; p.x = clamp(p.x, gx - D.half, gx + D.half); p.y = clamp(p.y, gy - D.half, gy + D.half);
    const off = Math.hypot(p.x - gx, p.y - gy); h.r = D.r[h.stage] + D.miss * n.tries; h.off = off; h.on = off < h.r; if (h.open && off < h.r * 1.6) { p.x += (gx - p.x) * 0.012; p.y += (gy - p.y) * 0.012; }
    lightsTick(h, p); novaTick(h, 0, p);
    for (const o of h.hz) { if (o.gone) continue; const d = o.x === null ? 999 : Math.hypot(p.x - o.x, p.y - o.y);
      if (o.k === 'flak') { if (o.x === null && a0 - o.h < h.v * 46) { const b = h.stage === 0 ? 18 : 13; o.x = p.x + rnd(-b, b); o.y = p.y + rnd(-b, b); o.t = 0; } if (o.x !== null) o.t++; if (h.alt <= o.h) { o.gone = true; B.events.push({ k: 'Nflak', x: o.x, y: o.y, alt: o.h }); sfx('gboom'); feel.shake = Math.max(feel.shake, 5); if (Math.hypot(p.x - o.x, p.y - o.y) < o.r) nightHit('flak'); } continue; }
      if (o.k === 'balloon') { const dh = h.alt - o.h; if (dh > 0 && dh < 620 && d < 15 && h.t % 5 === 0 && --o.hp <= 0) { o.gone = true; addScore(500); label(p.x, p.y - 20, '500'); B.events.push({ k: 'Nflak', x: o.x, y: o.y, alt: o.h, balloon: true }); sfx('gboom'); ng.popped = (ng.popped || 0) + 1; continue; }
        if (a0 >= o.h && h.alt < o.h && d < o.r) { o.gone = true; B.events.push({ k: 'Nflak', x: o.x, y: o.y, alt: o.h, balloon: true }); nightHit('balloon'); } else if (h.alt < o.h && h.alt > 260 && d < 4) { o.gone = true; nightHit('cable'); } } }
    /* the gun fires up at it: a ring round where the ship is, then the shell, straight up */
    if (h.fire.length && h.alt < h.fire[0]) { h.fire.shift(); h.shells.push({ x: p.x, y: p.y, t: 0, h: 0, r: 21 }); sfx('charge'); haptic('charge'); }
    for (const s of h.shells) { if (s.gone) continue; s.t++; n.heat = s.t < 52 ? s.t / 52 : 0; if (s.t === 52) { sfx('bigboom'); feel.shake = Math.max(feel.shake, 10); B.events.push({ k: 'Nflash', big: 1 }); } if (s.t > 52) { s.h += 34; if (s.h >= h.alt) { s.gone = true; feel.shake = Math.max(feel.shake, 9); if (Math.hypot(p.x - s.x, p.y - s.y) < s.r) nightHit('hammershell'); else { ng.dodged++; addScore(NIGHT.shell.pay); label(p.x, p.y - 18, 'CLOSE ' + NIGHT.shell.pay); } } } }
    if (h.stage === 2 && !h.shells.some(s => !s.gone)) n.heat = Math.min(0.85, Math.max(0, 1 - h.alt / 1500)); /* (the third time it is about to fire: the rings up its barrel light one by one) */
    if (p.dead) { diveEnd(e, h, 'lost'); return; }
    if (h.open) { if (h.t % 8 === 0) nightTone(h.t % 16 ? 980 : 740, 0.09, 'square', 0.05, h.t % 16 ? 980 : 740); feel.shake = Math.max(feel.shake, 2 + 5 * (1 - (h.alt - D.floor) / (D.open - D.floor))); }
    /* (whoever was still steering down as the time came has not asked to pull out: the key has to be pressed anew, and a tap in the first moments does not count) */
    const down = !!keys.arrowdown; if (h.open) { h.openT = (h.openT || 0) + 1; h.want = down && (h.want || !ng.downWas); }
    const margin = h.alt - D.floor, pull = h.open && ((h.want || ng.drag > 9) && h.openT > 14 || ng.drop); ng.downWas = down; ng.drag = h.open ? ng.drag * 0.86 : 0; if (!h.open) ng.drop = false;
    if (pull) divePull(e, h, n, margin, false); else if (n.dives === 1 && margin < D.auto || B.god && margin < 60) divePull(e, h, n, margin, true);
    else if (margin <= 0) { boom(p.x, p.y, 40, 'g'); B.events.push({ k: 'Nhole', x: p.x, wy: p.y - world.scroll, r: 18 }); h.alt = 0; ng.crashed = (ng.crashed || 0) + 1; nightHit('crash'); diveEnd(e, h, 'crash'); } return; }
  if (h.st === 'pull') { const u = clamp(h.t / N.pull, 0, 1), low = Math.max(12, h.a1 - 215); /* (it goes on down while the nose comes up, skims over the gun, and settles to its height) */ h.alt = u < 0.4 ? low + (h.a1 - low) * (1 - u / 0.4) ** 2 : low * (1 - (u - 0.4) / 0.6) ** 2; if (p && !p.dead) { p.y += (H - 90 - p.y) * 0.03; p.x += (W / 2 + (h.x1 > gx ? 34 : -34) - p.x) * 0.015; }
    if (h.t === 26) diveBlow(e, h, n, core); if (h.t >= N.pull) { diveEnd(e, h, h.hit ? 'hit' : 'miss'); } return; }
  if (h.st === 'out') { h.alt *= 0.9; if (h.t >= N.out) { ng.high = null; ng.safe = false; n.heat = 0; hammerGo(e, 'low'); world.scrollTarget = 0.4; } }
}
function divePull(e, h, n, margin, auto) {
  const D = NIGHT.dive, last = h.stage === 2, armed = !last || run.bombs > 0; if (last && armed) run.bombs--; /* (the kill takes a Nova; without one there is nothing to drop, and the next climb brings another) */
  h.st = 'pull'; h.t = 0; h.a1 = h.alt; h.x1 = player.x; h.armed = armed; h.hit = h.on && armed; h.auto = auto; h.k = auto ? 1 : margin <= D.nerve[0] ? 3 : margin <= D.nerve[1] ? 2 : 1; h.margin = margin; h.bomb = { x: player.x, y: player.y, a: h.alt }; hammerGo(e, 'pull'); ng.drop = false; ng.drag = 0; sfx('rocket'); nightTone(180, 0.9, 'sawtooth', 0.05, 700); haptic('power'); n.best = Math.max(n.best, h.k);
  if (last && h.hit) { h.st = 'film'; h.id = ++filmN; h.sy = player.y; h.mx = h.gx; h.my = h.gy; n.heat = 0; h.shells.length = h.hz.length = h.lights.length = 0; world.ebul.length = world.shots.length = 0; }
}
/* ---- the film shot of the last attack (drawn by night-scenes.js): the Nova falls into the muzzle, its light runs down the barrel, a moment of nothing, and the gun goes up from within. muzzle: it drops in; boom; thud: the barrel comes down; n: the end */
let filmN = 0;
function hammerFilm(e, n, h) {
  const F = NIGHT.film, t = h.t, p = player; if (app.state !== 'play') { h.t--; return; } if (p) { p.x = h.x1; p.y = h.sy; p.inv = Math.max(p.inv, 60); } for (const o of world.enemies) if (o.type !== 'boss' && !o.ground && !o.surface && o.type !== 'pod') o.dead = true; world.ebul.length = world.shots.length = 0;
  if (t === 1) { nightTone(1300, 1.8, 'sine', 0.05, 300); }
  if (t === F.muzzle) { sfx('clunk'); haptic('warn'); nightTone(210, 1.3, 'sawtooth', 0.05, 46); } if (t > F.muzzle && t < F.boom - 12) feel.shake = Math.max(feel.shake, 1 + 4 * (t - F.muzzle) / (F.boom - F.muzzle)); if (t === F.boom - 44) sfx('charge');
  if (t === F.boom) { const v = NIGHT.dive.pay * h.k; addScore(v); checkExtend(); feel.shake = 22; feel.flashFx = 10; sfx('bigboom'); sfx('gboom'); haptic('boss'); nightTone(84, 2.4, 'sine', 0.22, 20); n.blown = true; B.events.push({ k: 'Nflash', big: 1.6 }, { k: 'dmg', x: e.x, wy: e.y - world.scroll, r: 60, bare: true }); }
  if (t > F.boom && t < F.thud && t % 23 === 0) { sfx('boom'); feel.shake = Math.max(feel.shake, 5); } if (t === F.thud) { sfx('bigboom'); haptic('big'); feel.shake = Math.max(feel.shake, 16); }
  if (t >= F.n) { if (p) { p.x = W / 2; p.y = H - 90; p.inv = 90; } n.last = true; diveEnd(e, h, 'hit'); }
}
{ const real = B.finSkip; B.finSkip = () => { real(); const h = ng && ng.high, F = NIGHT.film; if (!h || h.st !== 'film' || h.t < F.skip) return; for (const q of [F.boom, F.n]) if (h.t < q - 1) { h.t = q - 1; return; } }; }
function diveBlow(e, h, n, core) {
  if (!h.armed) return; const D = NIGHT.dive, sc = world.scroll; B.events.push({ k: 'Nbomb', x: h.bomb.x, wy: h.bomb.y - sc, hit: h.hit }); feel.shake = Math.max(feel.shake, 14); sfx('bigboom'); haptic('big'); if (!h.hit) { boom(h.bomb.x, h.bomb.y, 26, 'g'); return; }
  feel.flashFx = Math.max(feel.flashFx, 5); const v = D.pay * h.k; addScore(v); checkExtend(); label(h.bomb.x, h.bomb.y - 20, '+' + v); 
  for (let i = 0; i < 4; i++) world.later.push({ at: gf + 5 + i * 7, fn: () => boom(e.x + rnd(-22, 22), e.y - 15 + rnd(-40, 40), 26, 'g') });
  B.inChain = true; try { let q = h.k; for (const o of e.parts.filter(o => o.k !== 'core' && !o.dead)) { if (q-- <= 0) break; damagePart(e, o, 9999); } } finally { B.inChain = false; }
  core.hp = NIGHT.gun.down[h.stage] * core.maxhp; core.hit = 6;
}
function diveEnd(e, h, how) {
  const n = e.nh, core = e.parts.find(p => p.k === 'core'); n.failed = how !== 'hit'; ng.safe = true;
  if (how === 'hit') { n.tries = 0; if (n.last) { /* (the barrel is gone already: hammerFilm) */ ng.high = null; ng.safe = false; n.kill = true; n.heat = 0; feel.shake = 10; damagePart(e, core, 1e6); return; } n.stage++; ng.high = null; ng.safe = false; hammerGo(e, 'low'); world.scrollTarget = 0.4; return; }
  n.tries++; h.st = 'out'; h.t = 0; hammerGo(e, 'out');
}

/* ================= every frame, and what the page draws */
function nightTick() {
  if (!nightRun()) { ng = null; return; } if (!ng || ng.S !== run.sortie) ng = nightNew(run.sortie); if (app.state !== 'play' || !player || app.results || !run.sortie.plan) return; ng.t++; const top = nightRow(), boss = world.enemies.find(e => e.type === 'boss'), F = NIGHT.shell;
  if (!boss || boss.dying) { if (ng.high) { ng.high = null; ng.safe = false; } ng.stand = false; }
  const busy = world.enemies.some(e => e.type === 'wing') || ng.belt || (ng.train && ng.train.on) || player.dead || app.resumeT > 0;
  while (ng.shells.length && top > ng.shells[0] + 170) ng.shells.shift(); /* (too late for this one) */ if (!boss && !world.bossSpawned && ng.shells.length && top > ng.shells[0] && !busy && !ng.shell) { ng.shells.shift(); if (!(ng.burnt >= 3 && ng.shells.length % 2)) farShell(false); }
  farTick(); if (boss) return; powerTick(top); refTick(); beltTick(top);
  yardStock(top);
  if (!ng.trainDone && top > NIGHT.train.at && !world.enemies.some(e => e.type === 'wing') && !ng.shell) { if (top < NIGHT.train.last) trainStart(); else ng.trainDone = true; } trainTick();
}
B.night3 = () => { if (!ng || !nightRun()) return null; const h = ng.high, b = world.enemies.find(e => e.type === 'boss' && e.kind === 'railgun'), n = b && b.nh;
  return { t: ng.t, shell: ng.shell, shells: ng.shells, dark: ng.dark, caught: ng.caught, hold: NIGHT.belt.hold, lamps: ng.lamps ? ng.lamps.filter(l => l.e && l.on > 0).map(l => ({ gx: l.x0, wy: nightWy(l.y0), x: l.x, y: l.y, on: l.on, red: l.held > 0 })) : [], refinery: ng.ref ? ng.ref.map(t => ({ x: t.x, y: t.y, r: t.r, i: t.i, lit: t.lit })) : null, train: ng.train, burnt: ng.burnt, dodged: ng.dodged, holes: ng.holes, crashed: ng.crashed || 0, popped: ng.popped || 0, novas: run.bombs, high: h, boss: n ? { st: n.st, t: n.t, stage: n.stage, raise: n.raise, heat: n.heat, dives: n.dives, best: n.best, tries: n.tries } : null }; };
