/* Three.js demo: the bridge into the real game. Run inside the game's closure (window.__sf, a test build's hook; the demo's copy of the page
   is opened like the lighting demo's), it lets the 3D page own the clock and read the run:
     FV3B.start(level)   a Campaign level in the Vogelfrei wide world (448 px), as Settings > Vogelfrei demo flies it
     FV3B.step()         one simulation step (the game's own update(); its own frame loop no longer steps)
     FV3B.info()         the run's numbers, the ship, the camera
     FV3B.ui()           what the in-game UI shows (hud.js); FV3B.confirm() answers its screens, FV3B.resume() starts GET READY
     FV3B.drawAtlas(A)   every enemy and boss drawn by the game's own drawEnemy / drawBoss into the 3D page's atlas canvas, each in its slot
     FV3B.drawOverlay(A, ox, oy)   the shots, the enemy bullets and the pickups, drawn by the game's own code (cut from renderMain), over a W x H window
     FV3B.hunt(kind, side)   level 1's hunting tanks ('side', 'rear', 'break': out of a convoy; side -1 or 1); FV3B.hunters() lists them
     FV3B.dive(kind)         planes that dive from high above ('peel', 'side', 'rear'); FV3B.divers() lists them
     FV3B.fleet(kind, side)  level 1's ships under way in formation ('line', 'wedge', 'chase', 'escort'); FV3B.fleets() lists the ships that steer
     FV3B.warStart()         level 2's scene on the ground, the pinned patrol (WAR); FV3B.war() what is going on in it, null while there is none
     FV3B.traffic            the traffic: vehicles that brake, give way, pass over each other or crash (TRAFFIC, every level); FV3B.clipList() names any that overlap
     FV3B.reshape        what the 3D page does to a level's plan before the game reads it (landform.js); FV3B.jump(scroll) flies on to a place along the level
     FV3B.events         what happened since the last read: explosions (boom), ground damage, the Nova, splashes, a boat sunk (sink)
   The game's own drawing is switched off (render does nothing): the 3D page draws. Saves stay in memory (sandboxStore, as the lighting demo).
   The game's file is not changed. */
(() => {
if (window.FV3B) return;
const B = window.FV3B = { god: false, auto: true, /* (auto: this page's own attacks, HUNT, DIVE and SAIL below, come by themselves; the tests switch them off to stage one) */ events: [], warn: [] };

/* the demo must not touch a player's saves: on the game's own site it shares their storage */
(function sandboxStore() {
  const mem = new Map(), get = store.get.bind(store), getJSON = store.getJSON.bind(store);
  store.set = (k, v) => { mem.set(k, String(v)); }; store.setJSON = (k, v) => { mem.set(k, JSON.stringify(v)); }; store.remove = k => { mem.set(k, null); };
  store.get = (k, fb = null) => mem.has(k) ? (mem.get(k) === null ? fb : mem.get(k)) : get(k, fb);
  store.getJSON = (k, fb = null) => { if (!mem.has(k)) return getJSON(k, fb); const v = mem.get(k); try { return v === null ? fb : JSON.parse(v); } catch (e) { return fb; } };
})();

/* the game no longer draws or steps by itself */
render = function () {};
acc = -1e15;
/* nor lights: its light pass (Settings > Lighting) would darken the overlay's empty ground to black blocks; the 3D page has lights of its own.
   (Off for this page only: the player's setting is not touched) */
if (typeof LIGHT !== 'undefined') LIGHT.tooSlow();

/* hooks: what the 3D page shows on its own */
const realDie = die;
die = function (why) { if (B.god) { player.inv = 90; return; } return realDie.apply(this, arguments); };
/* (a shot: the gun's countdown starts anew) */
const talonIds = new WeakMap(); let talonN = 0;
let firedAt = -99; const realFiring = firing;
firing = function (p = player) { const cd = p.cd, r = realFiring.apply(this, arguments); if (p === player && p.cd > cd) firedAt = gf; return r; };
const realBoom = boom;
boom = function (x, y, size, layer = 'a') { B.events.push({ k: 'boom', x, wy: y - world.scroll, size: size || 8, layer }); return realBoom.apply(this, arguments); };
const realWD = worldDamage;
worldDamage = function (wx, wy, r) { B.events.push({ k: 'dmg', x: wx, wy, r }); worksBlast(wx, wy, r); return realWD.apply(this, arguments); };
const realSplash = splash;
splash = function (x, y, size) { B.events.push({ k: 'splash', x, wy: y - world.scroll, size: size || 8 }); return realSplash.apply(this, arguments); };
/* is the ground at (x, wy) water (a plane shot down there splashes, as the game decides it) */
B.water = (x, wy) => WATER.has(terrainType(Math.floor(x), Math.floor(wy)));
const realBomb = bomb;
bomb = function () { const b0 = run.bombs, shots = world.ebul.map(b => [b.x, b.y - world.scroll]), r = realBomb.apply(this, arguments); if (run.bombs < b0 && player) B.events.push({ k: 'nova', x: player.x, wy: player.y - world.scroll, shots }); return r; }; /* (shots: the bullets it wipes out) */

/* the run */
B.keys = keys;
/* the Enigma Run's own sprites (PNGs) come in a moment after a level's start: true once they are in use */
B.artReady = () => ENIG_ART.on;
B.start = (level, loops) => { /* (loops: 1 for the Campaign's second loop, with The Moth) */
  if (app.booting) finishBoot();
  warOff(); chaseOff(); settings.diff = 1; VF.level = level; vfSetup(); startEnigma(level, false, loops || 0);
  acc = -1e15; app.paused = false; B.events.length = 0;
};
/* a Daily Sortie (?daily=2026-12-24&kit=desert): the composer's own sortie of that date, in the wide world */
B.daily = (date, kit) => {
  if (app.booting) finishBoot();
  warOff(); chaseOff(); settings.diff = 1; const C = SortieCompose.composeDaily(date, kit || undefined); VF.level = C.level; vfSetup(); startComposed(C);
  acc = -1e15; app.paused = false; B.events.length = 0; return C.level;
};
B.step = () => {
  if (app.state !== 'play' && app.state !== 'over') return app.state;
  if (app.paused) { app.paused = false; app.blurPaused = false; }
  update(); landGuns(); if (B.auto) { huntTick(); diveTick(); sailTick(); } warTick(); chaseTick(); worksTick(); trafficTick(); acc = -1e15;
  return app.state;
};
/* Enter, a click or a tap while the game waits for one: the results, the congratulations, the continue countdown, game over. False: it was not waiting */
B.confirm = () => {
  if (app.state === 'over') { if (app.overT > 60) leaveOver(); return true; }
  if (app.state !== 'play') return false;
  if (app.results || app.congrats) { skipResults(); return true; }
  if (app.cont > 0) { doContinue(); return true; }
  return false;
};
/* back from the pause menu: the game's own GET READY count (its update() stands still while it runs) */
B.resume = () => { if (app.state === 'play' && !app.results && !app.congrats && !(app.cont > 0)) app.resumeT = 180; };
B.bomb = () => { if (app.state === 'play' && !app.results) bomb(); };
/* a drag on the 3D page moves the ship, as the game's own drag does */
B.nudge = (dx, dy) => { if (!player || player.dead || app.resumeT > 0) return; player.x = clamp(player.x + dx, 8, W - 8); player.y = clamp(player.y + dy, 16, H - 16); };
/* the game's sound: started from a key or tap on the 3D page, which the game's own page never sees */
B.sound = on => { muted = !on; if (on) audio(); if (master) master.gain.value = on ? 1 : 0; };
/* Music and Sound, the pause menu's two switches (settings.musicOn / sfxOn), as the game's toggleAudio sets them */
B.audioOn = k => settings[k] !== false;
B.setAudio = (k, on) => { settings[k] = on; saveSettings(); applyVolumes(); };
B.K = () => CityGen.K;
/* the 3D page may change a level's plan before the game reads it (landform.js): B.reshape(S, plan, K), set before a level starts. The 2D game never comes here */
{ const build = sortiePlanBuild; sortiePlanBuild = S => { const P = build(S); if (P && B.reshape) B.reshape(S, P, CityGen.K); return P; }; }
/* on to a place along the level (the scroll in px), as the game's own bossJump does it: for a trial flight (?at=) and the tests */
B.jump = sc => {
  world.enemies.length = 0; world.ebul.length = 0; world.carrier = null; world.scroll = sc; if (run.sortie && run.sortie.plan && sc > run.sortie.plan.L * 0.6) world.midDone = true; /* (past the Shadow Wing's place) */ world.chunks = new Map(); world.chunkInfo = new Map(); world.chunkJobs = []; world.genP = -Math.floor((-sc + H) / CH) - 2;
  for (let i = 0; i < 6000; i++) { ensureChunks(); if (!world.chunkJobs.length && world.genP >= Math.ceil((sc + 420) / CH)) break; }
};
/* the guns of the new landscape (landform.js: slots marked `land`): each stands in its pit for certain, as level 1's do (the game's planGuns), whatever the director picks */
function landGuns() {
  const S = run.sortie, P = S && S.plan; if (!P || !P.land3 || S.planFor !== world.stageBaseP) return; const wy = -34 - world.scroll, used = S.slotUsed || (S.slotUsed = new Set());
  for (let i = 0; i < P.slots.length; i++) { const sl = P.slots[i]; if (!sl.land || used.has(i)) continue; const y = S.planY0 - sl.y; if (y < wy - 48 || y > wy + 12) continue; used.add(i); if (placeOK(sl.x, y, 10)) makeFlak(sl.x, y); }
  for (const q of P.land3.tanks || []) { if (q.done) continue; const y = S.planY0 - q.y; if (y < wy - 48 || y > wy + 12) continue; q.done = true; if (!placeOK(q.x, y, 2)) continue; if (q.t === 'flak') makeFlak(q.x, y); else world.enemies.push(G(q.t, q.x, y, tankStats({ road: false, hd: PI / 2, v: 0, summit: true }))); } /* (a company waiting on a summit) */
  for (const o of P.land3.depots || []) { /* a hidden depot (place.js): its lorries stand still; all three wrecked, it pays */
    if (!o.crew) { const y = S.planY0 - o.y; if (y < wy - 30 || y > wy + 40) continue; o.crew = []; for (const q of o.men) { const qy = S.planY0 - q.y; if (!placeOK(q.x, qy, 2)) continue; if (q.t === 'flak') makeFlak(q.x, qy); else { const e = G('truck', q.x, qy, { road: false, hd: PI / 2, v: 0, depot: true }); world.enemies.push(e); o.crew.push(e); } } }
    else if (!o.paid && o.crew.length && o.crew.every(e => e.dead)) { o.paid = true; const x = o.x, y = S.planY0 - o.y + world.scroll; if (y > 0 && y < H) { dropMedals(x, y, 6); world.items.push(mkItem('W', x, y - 14)); addScore(3000); label(x, y - 20, 'DEPOT 3000'); checkExtend(); B.depots = (B.depots | 0) + 1; } } }
}
/* a viaduct shot down (its number in the plan) */
B.spanDown = i => bridgeDown.has('via' + i);
/* the in-game UI (hud.js): the game's pixel font and its two icons, and all the HUD, the messages and the screens over the game show, read from the
   game's state as drawHUDBody, drawBossBar and renderMain read it. A boss's name is worked out by drawBossBar's own line, cut from its source */
B.uiArt = () => ({ font: FONT, life: SPR.life, nova: SPR.novaIcon });
let bossName = () => '';
try {
  const src = drawBossBar.toString(), a = src.indexOf('const nm = '), b = src.indexOf('if (nm)', a);
  if (a < 0 || b < 0) throw new Error('drawBossBar has changed: the name is not found');
  bossName = eval('(function (big) { ' + src.slice(a, b) + ' return nm; })');
} catch (err) { B.warn.push('boss name: ' + err.message); }
const ids = new WeakMap(); let idN = 0;
const idOf = o => { if (!ids.has(o)) ids.set(o, ++idN); return ids.get(o); };
B.ui = () => {
  const p = player, w = p && (WPN[p.wpn] || WPN.S), sum = (e, k) => e.parts ? e.parts.reduce((n, q) => n + Math.max(0, q[k] || 0), 0) : Math.max(0, e[k] || 0);
  const big = app.state === 'over' ? null : world.enemies.find(e => e.big && !e.dying && !e.barHide && (e.y > -20 || e.type === 'boss'));
  if (app.medalPop > 0) app.medalPop--; /* (the game counts these two down where it draws them) */
  if (app.roll && app.roll.t < 30) app.roll.t++;
  return {
    gf, state: app.state, score: run.score, lives: run.lives, bombs: run.bombs, stage: stageLabel(run.stage), player: !!p,
    medals: run.stats ? run.stats.medals : 0, artifact: !!(run.stats && run.stats.artifact), medalT: run.medalT, medalWin: MEDAL_WIN, medalMul: run.medalMul, medalPop: app.medalPop || 0, roll: app.roll && app.roll.t < 30 ? app.roll : null,
    wpn: w ? { name: w.name, hud: w.hud, lvl: p.lvl, sup: p.sup || 0, supT: p.supT === undefined ? SUP_TIME : p.supT, supMax: SUP_MAX, supTime: SUP_TIME } : null,
    boss: big ? { ref: idOf(big), boss: big.type === 'boss', name: bossName(big), hp: sum(big, 'hp'), mx: sum(big, 'maxhp'), ar: sum(big, 'armor'), am: sum(big, 'armorMax') } : null,
    msg: app.msg ? { id: idOf(app.msg), a: app.msg.a, b: app.msg.b, c: app.msg.c, t: app.msg.t } : null,
    chain: app.chainBan ? { id: idOf(app.chainBan), n: app.chainBan.n, rec: app.chainBan.rec } : null,
    labels: world.parts.filter(q => q.kind === 'label').map(q => ({ x: q.x, y: q.y, s: q.text, life: q.life })),
    resumeT: app.resumeT || 0, cont: app.cont, contsLeft: maxCont() - run.conts, contsUsed: run.camp ? Math.max(0, app.credits - run.camp.credits0) : 0,
    results: app.results, congrats: app.congrats, camp: run.camp, overT: app.overT, leaving: !!(app.flyby && app.flyby.rt >= 0),
    fade: app.fade ? clamp(app.fade.phase === 'out' ? app.fade.t / 24 : 1 - app.fade.t / 32, 0, 1) : 0,
  };
};
/* Enigma level 1's carrier (the Graf Zeppelin): its state, and what lives on its deck, by drawCarrier's own numbers, in carrier units: the parked and
   the burnt-out planes [u, v], the guns shot off, the lamps, the crew [u, v, coat], and the scale of planes and people against the ship's (k) */
B.carrier = () => { const C = world.carrier; if (!C || C.gone) return null; return { x: C.x, y: C.y, wy: C.y - world.scroll, s: C.s, t: C.t, fly: !!C.fly, over: !!C.over }; };
/* the soldiers about the screen: men (what each does: walk, march, run, idle, gun (at his gun), flag (gives up), hose; crate: he carries one), those thrown by a blast, those under a parachute (f: 0 up where
   the plane was, 1 down; torn: his canopy is shot through), the dead on the ground. The game's 2D drawing had the last three as ground marks and overlay, neither of which the 3D page shows */
const bodyIds = new WeakMap(); let bodyN = 0;
const manId = o => { if (!bodyIds.has(o)) bodyIds.set(o, ++bodyN); return bodyIds.get(o); };
B.troops = () => {
  const sc = world.scroll, near = wy => wy + sc > -24 && wy + sc < H + 30, men = [];
  for (const e of world.enemies) { if (e.type !== 'troop' || e.dead || !near(e.wy)) continue;
    const g = e.post, at = g ? Math.atan2(g.wy - e.wy, g.wx - e.wx) : e.hd || 0;
    men.push({ id: manId(e), x: e.x, wy: e.wy, h: at, k: e.flag ? 'flag' : g ? 'gun' : e.spray ? 'hose' : e.scared > 0 ? 'run' : e.march ? 'march' : e.idle > 0 ? 'idle' : 'walk', crate: !!e.carry, cd: g ? g.cd || 0 : 0 }); }
  return { men, thrown: world.parts.filter(q => q.kind === 'thrown').map(q => ({ id: manId(q), x: q.wx, wy: q.wy, z: q.z, a: q.life * 0.4 })),
    chutes: chutes.filter(c => c.t >= 0).map(c => ({ id: manId(c), x: c.x, wy: c.y - sc, f: Math.min(1, c.t / c.life), t: c.t, ph: c.ph, torn: !!c.falling })),
    dead: world.decals.filter(d => d.kind === 'body' && near(d.wy)).slice(-60).map(d => ({ id: manId(d), x: d.wx, wy: d.wy, a: d.rot * PI / 2 + (d.flip ? 0.5 : -0.3), pv: d.pv })) };
};
B.carrierLive = () => {
  const C = world.carrier; if (!C || C.gone) return null; const T = C.t, crew = [];
  if (C.fly) { for (const b of C.boards || []) if (!b.e.dead) { const f = Math.min(1, (T - b.t0) / (CVF.BOARD - 12)); if (f < 1) for (let k = 0; k < 2; k++) crew.push([lerp(CVF.RUN[b.e.u <= -4 ? 0 : 1], b.e.u + (k ? 4 : -4), f), lerp(b.e.v + (k ? 9 : -7), b.e.v + 2, f), k ? 0 : 1]); } }
  else for (let i = 0; i < 16; i++) { const dur = 34 + ((hash(i, 3) * 40) | 0), k = Math.floor((T + i * 13) / dur), f = Math.min(1, ((T + i * 13) % dur) / dur * 1.7), tg = j => [-40 + 72 * hash(i * 31 + j, 7), -140 + 300 * hash(i * 17 + j, 9)], a = tg(k), b = tg(k + 1); crew.push([lerp(a[0], b[0], f), lerp(a[1], b[1], f), i % 3 ? 0 : i % 2 ? 1 : 2]); }
  return { k: carrierPK(C) / C.s, parked: CV.PARKED.slice(CV.PARKED.length - C.parked), burnt: C.burnt || [], gunDead: Array.from(C.gunDead, q => !!q), lamp: !!((gf >> 3) & 1), crew };
};
B.CV = { GUNS: CV.GUNS, BOW: CV.BOW, CATS: CV.CATS };
/* the planes, for the 3D page's models: which art each plane type flies (its nose-south sprite), its heading, and where its propellers turn
   (in that sprite's pixels from its centre, nose at +y: [x, y, half-width]) */
const planeOf = e => { const t = e.type;
  if (t === 'fighter') return e.leader ? 'fighterL' : 'fighter';
  if ((t === 'pfeil' || t === 'kolibri') && SPR.pfeil) return t === 'pfeil' && e.isLead ? 'pfeilL' : 'pfeil';
  if ((t === 'heavy' || t === 'bomber' || t === 'sower') && SPR[t]) return t;
  if (t === 'cfighter' || t === 'cparked' || t === 'parked') return 'fighter';
  return null; };
const headOf = e => e.type === 'fighter' ? e.h : e.type === 'pfeil' || e.type === 'kolibri' ? (e.face === undefined ? PI / 2 : e.face) : e.type === 'parked' ? e.hd : e.type === 'cfighter' || e.type === 'cparked' ? -PI / 2 : PI / 2;
B.planeSprite = key => {
  const s = key === 'fighter' ? SPR.fighter[dirIdx(PI / 2)] : key === 'fighterL' ? SPR.fighterL[dirIdx(PI / 2)] : key === 'pfeil' ? SPR.pfeil
    : key === 'pfeilL' ? (SPR.pfeil.lrot || (SPR.pfeil.lrot = leaderSet(SPR.pfeil)))[dirIdx(PI / 2, 64)] : SPR[key];
  return s ? { c: s.c, w: s.w, h: s.h } : null;
};
/* the tanks (and the Enigma Run's Buechse and Drilling): which art each flies, nose south (index 4 of the game's 16 headings is the art unturned) */
const tankOf = e => e.type !== 'tank' && e.type !== 'htank' ? null : e.drill ? (e.silver ? 'drillS' : 'drillG') : e.buechse ? (e.silver ? 'buechseN' : 'buechseD') : e.type;
B.tankSprites = key => {
  const S2 = key === 'tank' ? { h: SPR.tank, t: SPR.tankTur } : key === 'htank' ? { h: SPR.htank, t: SPR.htankTur } : SPR[key]; if (!S2) return null;
  const one = s => s ? { c: s.c, w: s.w, h: s.h } : null, i = dirIdx(PI / 2);
  return { h0: one(S2.h[0][i]), h1: one(S2.h[1][i]), t: one(S2.t[i]), b: S2.b ? one(S2.b[i]) : null, gunL: S2.b ? BUECHSE_L : 0 };
};
/* the trains: each car's art (nose south, as the game draws a train running down the screen; it turns the art by PI when the train runs
   up, and by e.ang on a curve), and the flatcar's flak gun, nose south */
const carOf = e => !TRAIN_CARS.has(e.type) ? null : e.type === 'loco' ? (e.diesel ? 'locoD' : 'loco') : e.type;
B.trainSprite = key => { const s = key === 'tankcar' ? SPR.flatcar : SPR[key]; return s ? { c: s.c, w: s.w, h: s.h } : null; };
B.flakSprite = () => { const s = SPR.flakGun[dirIdx(PI / 2)]; return { c: s.c, w: s.w, h: s.h }; };
/* the boats: the PT boat, the destroyer and the submarine. Their art bow south, as the game draws them (unturned; a PT boat on a river
   turned to e.hd), and their guns' art, unturned (the PT boat's twin gun is the submarine's too). A boat sunk: its wreck (the game's
   sinking hull, oil and swimmers) tells the 3D page, which sinks the model */
const BOATS = new Set(['pt', 'destroyer', 'sub']);
/* the road vehicles: the truck (the Blitz), the armoured car, the motorcycle and sidecar, the staff car (the Kuebel), the fuel truck; their
   nose-south art (the Enigma Run's own where it has it) for the 3D page */
const RVS = new Set(['truck', 'acar', 'moto', 'staff', 'ftruck']);
B.rvSprite = key => { const s = SPR[key]; return !s ? null : Array.isArray(s) ? s[dirIdx(PI / 2)] : s; };
B.boatSprites = key => { const one = s => s ? { c: s.c, w: s.w, h: s.h } : null; return { hull: one(SPR[key]), gun: one((key === 'destroyer' ? SPR.dGun : SPR.ptGun)[dirIdx(PI / 2)]) }; };
/* what is destroyed on the ground leaves its wreck (remains.js), as the game's own decals do */
{ const real = killE; killE = function (e) { const was = e.dead, r = real.apply(this, arguments); if (!was && e.dead && e.ground && !e.surface && e.type !== 'troop' && e.type !== 'bridge' && e.wx !== undefined) B.events.push({ k: 'wreck', id: e.__fv, t: e.type, x: e.wx, wy: e.wy, r: Math.max(e.hw || 6, e.hh || 6) }); return r; }; }
for (const t of BOATS) { const real = ENT[t].wreck; ENT[t].wreck = function (e) { B.events.push({ k: 'sink', id: e.__fv }); return real.apply(this, arguments); }; }
/* the ground defences: which art each draws (its base, and its gun unturned, pointing south), as the game picks it: the Enigma Run's twin
   flak (2 and 4 barrels) sits in a sandbag pit; the SAM's rack has a second picture with one missile gone (just fired) */
const DEF_ART = { flak: ['flakBase', 'flakGun'], flak2: ['flakBase', 'flakGun2'], flak4: ['flakBase', 'flakGun4'], flakZ: ['aaPit', 'aaZw'], bunker: ['bunker', 'bunkerGun'], aatower: ['aatower', 'aaQ'],
  fortgun: ['fortBase', 'fortGun'], sam: ['samBase', 'samRack'], search: ['searchBase', null], radar: ['radarBase', 'dish'], arty: ['artyBase', null], popup: [null, null] };
const defOf = e => e.type === 'flak' ? (ENIG_GUN.on && e.barrels >= 2 ? 'flakZ' : e.barrels === 4 ? 'flak4' : e.barrels === 2 ? 'flak2' : 'flak') : DEF_ART[e.type] ? e.type : null;
B.defSprites = key => { const A = DEF_ART[key]; if (!A) return null; const one = k => { if (!k) return null; let s = SPR[k]; if (Array.isArray(s)) s = s[dirIdx(PI / 2)]; return s ? { c: s.c, w: s.w, h: s.h } : null; };
  return { base: one(A[0]), gun: one(A[1]), gun2: key === 'sam' ? one('samRack2') : null }; };
B.planeProps = key => key === 'fighter' || key === 'fighterL' ? [[0, 9, 4]] : key === 'heavy' ? [-7, 7].map(x => [x, ENIG_ART.on ? 10 : 6, 3.5]) : key === 'bomber' ? (run.sortie ? BOMBER_E : [-14, -7, 7, 14]).map(x => [x, 5, 3.5]) : [];

/* the standard Feuervogel, level flight (the game builds it at boot; the 3D page lofts its model from these pixels) */
B.shipSprite = () => { const s = SPR.playerSet[1]; return { c: s.c, w: s.w, h: s.h }; };
B.houses = p => chunkHouses.get(p) || null;
B.camX = () => (VF.on ? vfCam() : 0) + SW / 2; /* (the middle of the view, for the page's aim: main.js, seenAt) */
B.info = () => {
  const S = run.sortie, p = player;
  return {
    gf, state: app.state, W, H, scroll: world.scroll, cam: VF.on ? vfCam() : 0,
    level: S ? S.level : 0, loops: run.loops | 0, tod: (S && S.timeOfDay) || 'day', night: S ? S.timeOfDay === 'night' : (world.nightF || 0) > 0.5, /* (a level's own time of day: nightF still holds the dark of the level before) */
    results: !!(app.results || app.congrats), score: run.score, lives: run.lives, bombs: run.bombs,
    boss: world.enemies.some(e => e.type === 'boss' && !e.dying),
    nova: feel.bombFx > 0 ? { k: 64 - feel.bombFx, x: feel.bombX, y: feel.bombY, shake: 10 * 0.88 ** (64 - feel.bombFx) * shakeK() } : null, /* (the Nova: frames since, where on the screen; the shake as in Settings) */
    storm: world.stormK > 0 ? [world.stormK, world.stormStreaks[0] ? world.stormStreaks[0].d : 1] : null, /* (the Sand Colossus's sandstorm: how thick, which way) */
    p: p ? { x: p.x, y: p.y, dead: !!p.dead, inv: p.inv | 0, out: !!p.out, alt: p.alt === undefined ? 1 : p.alt, deck: !!p.deck, fires: gf - firedAt >= 0 && gf - firedAt < 20,
      /* its Talons (the escort drones), left one first; dcd: the frames to their next shot; bonus: a third one was just picked up */
      charge: !beam && overheatT === 0 && p.charge > 8 ? Math.min(1, p.charge / 100) : 0, laser: beam ? 'fire' : overheatT > 0 ? 'over' : '', /* (the laser: charge 1 = ready) */
      talons: p.dead || p.out ? [] : p.dr.slice(0, p.drones).map(d => ({ x: d.x, y: d.y })), dcd: p.dcd || 0, bonus: glowsOf(1).some(g => g.kind === 'bonus' && g.t < 10) } : null,
    talonItems: world.items.filter(i => i.kind === 'T').map(i => { if (!talonIds.has(i)) talonIds.set(i, ++talonN); return { id: talonIds.get(i), x: i.x, y: i.y, t: i.t }; }),
  };
};
/* the ground: the game's chunk canvases (CH rows each, chunk p covers world rows -p*CH ... -p*CH + CH - 1; screen y = world y + scroll) */
B.CH = CH;
B.chunk = p => world.chunks.get(p) || null;
B.chunkInfo = p => world.chunkInfo.get(p) || null;
/* the older ground's lines at a row: the road's middle and half width, the rails (a level plan has its own, in its terrain kinds) */
B.lines = wy => ({ road: roadX(wy), half: roadHalf(wy), rails: info(-Math.floor(wy / CH)).rails });
/* the older farmland's field at a place: its number, or null where no field is */
B.field = (x, wy) => { x = Math.floor(x); wy = Math.floor(wy); if (themeAtWy(wy) !== 0) return null; const P = parcel(x, wy); return P.meadow || nearRiver(x, wy) || terrainType(x, wy) !== 'field' ? null : P.key; };
B.genP = () => world.genP;
B.plan = () => { const S = run.sortie; return S && S.plan ? { plan: S.plan, planY0: S.planY0 } : null; };

/* the atlas: one slot per enemy (a boss gets the big one), drawn by the game's own code */
const LAYOUT = { boss: { x: 0, y: 0, s: 512, n: 1, cols: 1 }, big: { x: 512, y: 0, s: 128, n: 16, cols: 4 }, small: { x: 512, y: 512, s: 64, n: 64, cols: 8 } };
B.LAYOUT = LAYOUT;
let nid = 0;
const MODELLED = new Set(['ship', 'fortress', 'railgun', 'castle', 'train', 'skyfort']); /* (the bosses that are models in the 3D page) */
B.drawAtlas = A => {
  const keep = ctx, keepW = W; ctx = A; W = VF.on ? VF.W : W;
  A.setTransform(1, 0, 0, 1, 0, 0); A.clearRect(0, 0, A.canvas.width, A.canvas.height); A.imageSmoothingEnabled = false;
  const used = { boss: 0, big: 0, small: 0 }, out = [];
  try {
    for (const e of world.enemies) {
      if (e.type === 'troop') continue; /* (the soldiers are models: B.troops) */
      const boss = e.type === 'boss';
      const cls = boss ? 'boss' : (e.big || e.hw > 13 || e.hh > 13 || e.surface || e.long) ? 'big' : 'small';
      let L = LAYOUT[cls], i = used[cls];
      if (i >= L.n) { if (cls === 'small' && used.big < LAYOUT.big.n) { L = LAYOUT.big; i = used.big++; } else continue; } else used[cls]++;
      const sx = L.x + (i % L.cols) * L.s, sy = L.y + Math.floor(i / L.cols) * L.s, s = L.s;
      if (e.__fv === undefined) e.__fv = ++nid;
      A.save(); A.beginPath(); A.rect(sx, sy, s, s); A.clip();
      A.translate(sx + s / 2 - Math.round(e.x), sy + s / 2 - Math.round(e.y));
      /* the flagship's turn ("Hard to port"): the game turns its hull art by e.hd round its centre. Here it is drawn straight,
         turned back by the same angle, so the art keeps lying on the 3D hull, and the 3D page turns the hull instead */
      const model = boss && MODELLED.has(e.kind), hd = model ? e.hd || 0 : 0;
      if (hd) { A.translate(Math.round(e.x), Math.round(e.y)); A.rotate(-hd); A.translate(-Math.round(e.x), -Math.round(e.y)); }
      /* the flagship's turrets and AA guns are 3D mounts in the 3D page: left out of its art (their places and aims go out in bp) */
      const hid = boss && e.kind === 'ship' ? e.parts.filter(p => (p.k === 'main' || p.k === 'aa') && !p.off) : [];
      for (const p of hid) p.off = true;
      try { if (boss) { if (!MODELLED.has(e.kind) || e.kind === 'ship') drawBoss(e); /* (every other modelled boss is a model whole: no art) */ } else if (!RAVENS.has(e.type) && e.type !== 'wing' && !SMALLS.has(e.type)) drawEnemy(e); /* (the Ravens' prototypes, the Shadow Wing and the small flyers are models whole too) */ } catch (err) { if (B.warn.length < 20) B.warn.push(e.type + ': ' + err.message); }
      for (const p of hid) p.off = false;
      A.restore();
      out.push({ id: e.__fv, type: e.type, x: e.x, y: e.y, wy: e.y - world.scroll, sx, sy, s, boss, ground: !!e.ground, surface: !!e.surface, air: boss ? !!e.air && e.phase !== 'parked' && e.phase !== 'spool' : !e.ground && !e.surface, dying: !!e.dying, hw: e.hw, hh: e.hh, hd, onCv: e.type === 'cgun' ? 'gun' : e.type === 'cparked' || e.type === 'cfighter' ? 'deck' : null, cvAir: e.type === 'cfighter' ? e.air || 0 : 0, ga: e.ga || 0, cd: e.cd || 0, hit: e.hit || 0, plane: planeOf(e), h: headOf(e), bank: e.bank || 0, k: e.k || 1, crash: e.crash ? (e.ct || 0) : -1, tank: tankOf(e), hunt: e.hunt ? e.hunt.aim : -1, car: carOf(e), up: !!e.up, ang: e.ang || 0, hdT: e.hd || 0, ta: e.ta === undefined ? e.hd || 0 : e.ta, moving: !!e.moving, turDead: !!e.turDead, rv: RVS.has(e.type) ? e.type : null, kind: boss ? e.kind : null, fort: boss && e.kind === 'fortress' ? fortOf(e) : null, rail: boss && e.kind === 'railgun' ? railOf(e) : null, cas: boss && e.kind === 'castle' ? castleOf(e) : null, wolf: boss && e.kind === 'train' ? wolfOf(e) : null, sky: boss && e.kind === 'skyfort' ? skyOf(e) : null, esc: e.escape || 0, raven: RAVENS.has(e.type) ? ravenOf(e) : null, wing: e.type === 'wing' ? wingOf(e) : null, small: SMALLS.has(e.type) ? { h: e.type === 'pod' || e.type === 'flare' ? PI / 2 : e.h, ft: e.ft || 0 } : null, yard: e.type === 'cgate' ? 'gate'  : e.type === 'bldg' && HOUSES.has(e.bk) ? e.bk : null, lit: e.type === 'flare' && !e.dead && e.r > 1 ? [e.r, e.caught > 0] : null, bp: model ? e.parts.filter(p => e.kind !== 'ship' || p.k === 'main' || p.k === 'aa').map(p => ({ k: p.mortar ? 'mortar' : p.k, x: p.box !== undefined ? p.box : p.bx === undefined ? p.ox : p.bx, y: p.boy !== undefined ? p.boy : p.by === undefined ? p.oy : p.by, a: p.ang || 0, dead: !!p.dead, hit: p.hit > 0, off: !!p.off })) : null, core: boss && e.kind === 'ship' ? coreOf(e) : null, men: boss && e.kind === 'ship' && e.crew ? e.crew.map(c => [c.ox, c.oy]) : null, boat: BOATS.has(e.type) ? e.type : null, bh: (e.rv || e.sail) && e.hd !== undefined ? e.hd : PI / 2, dv: e.dive ? { a: e.dive.a, p: e.dive.p, r: e.dive.r, g: e.dive.g } : null, z: planeOf(e) || e.type === 'wing' ? heightOf(e) : 0, evade: e.liftV || 0, tb: e.tb || 0, st: e.st || '', stT: e.stT || 0, mother: !!e.mother, def: defOf(e), gas: e.gas ? e.gas.slice() : null, rc: e.rc ? (Array.isArray(e.rc) ? e.rc.slice() : e.rc) : 0, rot: e.rot || 0, ba: e.ba === undefined ? PI / 2 : e.ba, off: !!(e.off && e.off > 60), empty: !!e.empty, rocket: !!e.rocket });
    }
  } finally { ctx = keep; W = keepW; }
  return out;
};

/* the overlay: the part of renderMain that draws the shots, the beams and arcs, the enemy bullets and the pickups, cut from the game's own source
   so it follows the game; what the 3D page draws itself (the ship, the clouds, the dust, its particles) is left out */
let overlayFn = null;
try {
  const src = renderMain.toString(), a = src.indexOf('for (const s of world.shots) {'), b0 = src.indexOf("for (const it of world.items) if (it.kind !== 'M' && it.kind !== 'A') drawItem(it);");
  const m0 = src.indexOf("for (const it of world.items) if (it.kind === 'M' || it.kind === 'A') drawMedal(it);");
  if (a < 0 || b0 < 0 || m0 < 0) throw new Error('renderMain has changed: the overlay cut is not found');
  let body = src.slice(m0, a) + src.slice(a, b0 + "for (const it of world.items) if (it.kind !== 'M' && it.kind !== 'A') drawItem(it);".length);
  for (const f of ['drawStorm(); drawGust2();', 'drawP2();', 'drawPlayer();', "drawParts('a');", 'drawHitbox();', 'drawHiClouds();', 'drawDust();']) body = body.split(f).join('');
  /* (what is picked up is a model: B.shots, a Talon talonItems; only Survival's crates and kits, which the Campaign has not, would still be drawn) */
  for (const [a1, b1] of [["it.kind !== 'A') drawItem(it);", "!ITEM3[it.kind]) drawItem(it);"], ["if (it.kind === 'M' || it.kind === 'A') drawMedal(it);", 'if (false) drawMedal(it);']]) { if (body.split(a1).length !== 2) throw new Error('the pickups would show twice: ' + a1); body = body.replace(a1, b1); }
  /* the shots and bullets are models too (models-shots.js, B.shots): their pictures, the soft disc under each bullet and the great laser's column are left out; the marks on the ground (danger zones, where a mortar's
     shell will land) and the overheated muzzle stay */
  for (const [a1, b1] of [['for (const s of world.shots) {', 'for (const s of world.shots) { if (SHOT3[s.k]) continue;'], ['drawBeam();', 'if (player && !player.dead) drawBeamOf(null, beam ? Object.assign({}, player, { charge: 0 }) : player, laserHeat, overheatT);'], ['drawPlayerArcs();', ''],
    ["if (b.kind !== 'mortar' && b.kind !== 'zone') dk(", 'if (false) dk('], ['for (const b of world.ebul) if (b.big) {', 'for (const b of world.ebul) if (false) {'], ['for (const b of world.ebul) {\n', "for (const b of world.ebul) { if (b.kind !== 'mortar' && b.kind !== 'zone') continue;\n"],
    ['ctx.drawImage(SPR.mortarShell.c,', '0 && ctx.drawImage(SPR.mortarShell.c,']]) {
    if (body.split(a1).length !== 2) throw new Error('renderMain has changed: ' + a1); body = body.replace(a1, () => b1); }
  overlayFn = eval('(function () {' + body + '\n})');
} catch (err) { B.warn.push('overlay: ' + err.message); }
/* everything fired, for the 3D page's models: [model, x, y (the screen's), heading, width, length, extra] with sizes in the art's pixels. extra: { t: age or phase, lv, wing (an outer dart of the Scatter), tail: length of
   its trail, blink, up: height above flying height } */
const ITEM3 = { M: 'medal', A: 'gem', S: 'spark', W: 'weapon', B: 'nova', T: 'talon' };
const SHOT3 = { s: 1, l: 1, h: 1 }, EB3 = { B: 'big', shell: 'shell', flak: 'flak', rocket: 'rocket', srocket: 'salvo', mega: 'mega', amine: 'mine', fbomb: 'bomb' }, EB_SIZE = { orb: [5, 5], big: [7, 7], shell: [3, 7], flak: [5, 5], rocket: [3, 8], salvo: [4, 8], mega: [12, 12], mine: [7, 7], bomb: [5, 9] };
B.shots = () => {
  const mine = [], foe = [], up = -PI / 2;
  for (const s of world.shots) {
    if (s.k === 's') {
      if (s.hl && !s.drone) { const g = SEEK_LASER[s.hl]; mine.push(['laser', s.x, s.y, up, g.w, g.len, { lv: s.hl, t: s.t || 0, tail: s.hl > 2 ? g.w : 0 }]); }
      else if (s.sl && !s.drone) { const k = scatClass(s.sl, s.rk); mine.push(['dart', s.x, s.y, s.a, k.body === WPN.S.ramp[2] || s.sl < 2 ? 2.6 : 3 + (s.sl > 4 ? 1.4 : 0), k.len + 1, { lv: s.sl, wing: s.rk > 0.6, tail: k.tl }]); }
      else mine.push(['bolt', s.x, s.y, s.a, 2, 9, { lv: 1, teal: true }]);
    } else if (s.k === 'l') {
      if (s.drone) mine.push(['bolt', s.x, s.y, up, Math.max(2, s.w), 14, { lv: 1 }]);
      else { const L = Math.min(s.lv || 1, 5); mine.push(['lance', s.x, s.y - L, Math.atan2(s.vy, s.vx), [7, 9, 11, 11, 17][L - 1], 15 + 2 * L, { lv: L, t: s.t || 0, tail: Math.min(Math.round((s.t || 0) * 1.2), 4 + L * 3) }]); }
    } else if (s.k === 'h') { const L = s.lv || 1, R = SEEK_ROWS[L]; mine.push(['seeker', s.x, s.y, Math.atan2(s.vy, s.vx), Math.min(R[0].length, 9) * 0.9, R.length, { lv: L, tail: SEEK[L].fl }]); }
  }
  for (const b of world.ebul) {
    if (b.kind === 'zone') continue;
    if (b.kind === 'mortar') { const h = Math.sin((1 - b.life / b.max) * PI), z = 6 * (1 + h * 1.4); foe.push(['mortar', b.x, b.y, Math.atan2(b.ty - b.sy, b.tx - b.sx), z * 0.85, z, { up: h * 40, dive: Math.cos((1 - b.life / b.max) * PI) }]); continue; }
    if (b.kind === 'amine' && !(b.life > 40 || (gf >> 2) & 1)) continue; /* (about to go off: it flickers, as the game's) */
    const k = EB3[b.kind] || 'orb', [w, l] = EB_SIZE[k], z = b.big ? 1.4 : 1;
    foe.push([k, b.x, b.y, b.a || 0, w * z, l * z, { t: gf + b.x * 0.3, blink: b.kind === 'amine' ? ((gf + Math.round(b.x) * 7 + Math.round(b.y) * 3) >> 3) & 1 : b.kind === 'fbomb' ? (b.fuse >> 2) & 1 : 0 }]);
  }
  /* the great laser: from the nose to the picture's edge, or to where it meets the boss's */
  const L = beam && player && !player.dead ? { x: player.x, y0: player.y - 18, y1: Math.round(beam.clashY ?? 0), w: beam.w * (0.6 + 0.4 * beam.t / beam.max), f: beam.t / beam.max, gf } : null;
  /* what is picked up: [model, x, y, its clock, the weapon's letter]; a spark about to go out flickers */
  const items = [];
  for (const i of world.items) { const k = ITEM3[i.kind]; if (k && k !== 'talon' && !(k === 'spark' && i.life < 60 && (i.life >> 2) & 1)) items.push([k, i.x, i.y, i.t || 0, WPN[i.w] ? i.w : 'S']); }
  /* the bosses' beams, where the game's drawSkyLaser and drawSkyLance have them: { k, x, y, a, w, l, env (0..1: how far it is lit), clash: [x, y, radius] where the fire laser meets the player's }; and the second loop's rocket
     salvo at the Night Hammer */
  const beams = [];
  for (const e of world.enemies) { if (e.type !== 'boss' || e.dying) continue;
    if (e.kind === 'railgun' && e.nr) for (const z of e.nr.zones) if (z.ph === 1) { const f = Math.min(1, z.t / NR.FLY), [x, y] = nrPos(z, f), [x2, y2] = nrPos(z, Math.min(1, f + 0.04)); foe.push(['salvo', x, y, Math.atan2(y2 - y + 0.001, x2 - x), 4.5, 13, { t: gf }]); }
    if (e.kind !== 'skyfort' || e.phase !== 'fight') continue;
    const F = e.fl, N = e.ln, core = e.parts.find(p => p.k === 'core');
    if (F && F.ph === 'fire' && core && !core.dead) { const C = F.clash, x = e.x + core.ox, y = e.y + core.oy, px = (F.who === p2 && p2 ? p2 : player).x, env = C ? 1 : clamp(Math.min(F.t / 24, (FL_FIRE - F.t) / 8), 0, 1);
      beams.push({ k: 'fire', x, y, a: F.a, w: 22 * env, l: C ? Math.hypot(px - x, C.y - y) - 6 : 700, env, clash: C ? [px, C.y, 13 + gf % 3 + 4 * C.t / 60] : null }); }
    if (N && N.ph === 'fire') { const ends = lanceEnds(e, N), env = clamp(Math.min(N.t / 10, (LANCE.close + LANCE.hold + LANCE.fade - N.t) / LANCE.fade), 0, 1);
      for (const p of lancePods(e)) { const x = e.x + p.ox, y = e.y + p.oy; beams.push({ k: 'lance', x, y: y + 8, a: Math.atan2(H + 40 - y, ends[p.ox < 0 ? '-1' : '1'] - x), w: 5, l: 700, env }); } } }
  return { mine, foe, beam: L, arcs: arcLines(), items, beams, gf };
};
/* the Arc's lightning: the game's own drawing of it, listened to instead of painted: its strokes as [points, colour, width, strength] */
const arcPen = { lines: null, P: null, globalAlpha: 1, strokeStyle: '', lineWidth: 1, lineCap: '', lineJoin: '', fillStyle: '', beginPath() { this.P = []; }, moveTo(x, y) { this.P.push([x, y]); }, lineTo(x, y) { this.P.push([x, y]); }, stroke() { this.lines.push([this.P, this.strokeStyle, this.lineWidth, this.globalAlpha]); }, fillRect() {} };
function arcLines() { if (!arcs.length) return []; const keep = ctx; arcPen.lines = []; ctx = arcPen; try { drawArcs(); } finally { ctx = keep; } return arcPen.lines; }
B.drawOverlay = (A, ox, oy) => {
  if (!overlayFn) return;
  const keep = ctx, keepW = W; ctx = A; W = VF.on ? VF.W : W;
  try { A.save(); A.setTransform(1, 0, 0, 1, ox, oy); A.imageSmoothingEnabled = false; overlayFn(); if (app.state === 'over') drawFlyby(); /* (game over: the wreck's orb, the squadron) */ }
  catch (err) { if (B.warn.length < 20) B.warn.push('overlay: ' + err.message); }
  try { huntMarks(A); fortMarks(A); hammerMarks(A); skyMarks(A); for (const e of world.enemies) if (e.type === 'protoDuel' && isMoth(e) && !e.dead && !e.dying) drawDustTell(e); /* (the Moth's warning: the rings and the cones' dotted edges) */ } finally { A.restore(); ctx = keep; W = keepW; }
};
/* the showroom (main.js ?showroom): the level's boss, spawned by the game's own spawnBoss and drawn by drawBoss into slot (sx, sy, s) of
   the 3D page's atlas, then taken out of the run again (nothing steps it) */
const coreOf = e => { const c = e.parts.find(p => p.k === 'core'); return c && { dead: !!c.dead, armored: c.armored === undefined ? e.parts.some(p => p.k === 'main' && !p.dead) : !!c.armored, hit: c.hit > 0 }; }; /* (armored: the game works it out once the boss has sailed in) */
/* the Sand Colossus beyond its guns: how much of its core is left, its last stand; there it fires along the art's sixteen directions (qa), so its turret points that way */
const fortOf = e => { const c = e.parts.find(p => p.k === 'core'); return { hp: c.dead ? 0 : c.hp / c.maxhp, last: !!e.last, qa: e.last && run.sortie ? dirIdx(c.ang) * TAU / 16 : null }; };
/* the Night Hammer beyond its guns: how much of its core is left; how far it has wound up a shot (heat, 0 to 1; blow: the great one, "Hammer Blow"), its lock-on's frames (-1: none), its
   searchlights' pools on the screen: [x, y, has it caught the ship], null while off (the game lights them one after the other as the fight starts) */
const railOf = e => { const c = e.parts.find(p => p.k === 'core'); return { hp: c.dead ? 0 : c.hp / c.maxhp, heat: c.dead ? 0 : e.hb ? Math.min(1, e.hb.t / 120) : e.chargeT > 0 ? 1 - e.chargeT / 75 : 0, blow: !!e.hb, lock: e.lock ? e.lock.t : -1,
  spots: e.parts.filter(p => p.k === 'light').map(p => p.dead || e.dying || p.sx === undefined || e.lightT === undefined || e.lightT <= (p.ox < 0 ? 1 : 25) ? null : [p.sx, p.sy - world.scroll, p.caught > 0]) }; };
/* the Black Fortress: its phase (parked, spool, lift, fight) and how long it has been in it, its size on the screen (up: 0 on the pad, 1 in the air), its lean, how far its bay is open (by the bay's own clock),
   what its core does (charge 0 to 1, fire, stunned), how long it has been dying and since when it is in two */
const skyOf = e => { const c = e.parts.find(p => p.k === 'core'), b = e.parts.find(p => p.k === 'bay'), T = Math.round(Math.max(270, 330 - run.loop * 30) * fireSlow()), F = e.fl, s = (e.scale || 1) / skySmall(); return { ph: e.phase || 'fight', pt: e.pt || 0, size: (e.scale || 1) * (e.sag || 1), up: Math.max(0, (s - 0.72) / 0.28), tilt: e.tilt || 0,
  bay: b.dead || e.phase !== 'fight' ? 0 : Math.max(b.cd < 24 ? 1 - b.cd / 24 : 0, b.cd > T - 40 ? (b.cd - T + 40) / 40 : 0), hp: c.dead ? 0 : c.hp / c.maxhp, hit: c.hit > 0, charge: F && F.ph === 'charge' ? F.t / FL_CHARGE : 0, fire: !!F && F.ph === 'fire', aim: F && F.a !== undefined ? F.a : PI / 2, stun: e.stun > 0, lance: e.ln ? e.ln.ph : '', die: e.dying ? 340 - e.dying : -1, split: e.split === undefined ? -1 : e.split }; };
B.sky = () => ({ id: -1, kind: 'skyfort', hd: 0, x: W / 2, wy: 0, dying: false, sky: { ph: 'fight', pt: 0, size: 1, up: 1, tilt: 0, bay: 0, hp: 1, hit: false, charge: 0, fire: false, aim: PI / 2, stun: false, lance: '', die: -1, split: -1 },
  bp: [...BOSS.skyfort.parts, { k: 'lance', ox: -LANCE.podX, oy: LANCE.podY }, { k: 'lance', ox: LANCE.podX, oy: LANCE.podY }].map(p => ({ k: p.k, x: p.ox, y: p.oy, a: PI / 2, dead: false, hit: false, off: p.k === 'lance' })) });
B.hammer = () => ({ id: -1, kind: 'railgun', hd: 0, x: W / 2, wy: 0, rail: { hp: 1, heat: 0, blow: false, lock: -1, spots: [null, null] }, bp: BOSS.railgun.parts.map(p => ({ k: p.k, x: p.ox, y: p.oy, a: PI / 2, dead: false, hit: false, off: false })) });
/* the Winter Wolf: its two trains, for each its four cars, the locomotive first ([x, y from the boss's middle, the way it is turned]), its guns (at: the part's number, the car it stands on, where in the car's own
   frame), how much of its core is left, that core's countdown to its next shot (it fires as this jumps up), its Wolf Pack (pack: its frames, the rockets gone) and its avalanche mortar winding up (av) */
const wolfTrain = (e, t, ti) => { const f = t.flip ? -1 : 1, vcs = YARD_CARS.map(o => t.flip ? -146 - o : o), core = e.parts.findIndex(p => p.tr === ti && p.k === 'core'), c = e.parts[core];
  return { on: !!t.on, dead: !!t.dead, white: !!t.flip, ready: !!t.ready, core, hp: c.dead ? 0 : c.hp / c.maxhp, cd: c.cd, pack: t.pack ? [t.pack.t, t.pack.n] : null, av: !!t.av, cars: vcs.map(v => { const P = yardPose(t, t.y + v); return [P.x - e.x, t.y + v - e.y, P.a + (t.flip ? PI : 0)]; }),
    guns: e.parts.flatMap((p, i) => { if (p.tr !== ti || p.k === 'core') return []; const n = vcs.reduce((b, o, j) => Math.abs(o - p.ly) < Math.abs(vcs[b] - p.ly) ? j : b, 0); return [{ at: i, car: n, x: f * p.lx, z: f * (p.ly - vcs[n]) }]; }) }; };
const wolfOf = e => e.trains ? e.trains.map((t, i) => wolfTrain(e, t, i)) : [];
/* the Ravens' prototypes: which hull (moth: The Moth), where (pad, fly: past from behind, duel), its phase, its engines (flare: 0 to 1 through a lunge; blink: just before it),
   mouth: 0 to 1 as it winds up its nose's salvo or a rocket and just after, by the game's own clock; how much of it is left, whether it is breaking off, the frames of its fall; the dust: 0 at rest, up to 1 as the rings warn, 2 while they spray. The dust itself: [x, world y, age], and how long a puff lasts */
/* the Shadow Wing: which of its six ships; whether it is still coming in or leaves; what it winds up (tell: 0 to 1, the guns that will fire and their colour) or fires; which guns fired in the last frames (kicks: [the
   muzzle, frames ago]); where the ship is, seen from it; how long it has been dying */
const wingOf = e => { const v = e.v === undefined ? 0 : e.v, V = WING_V[v], name = V.seq[e.si || 0], t = player && !player.dead ? player : { x: e.x, y: e.y + 100 }; if (e.__k) e.__k = e.__k.filter(k => gf - k[1] < 14);
  return { v, mt: e.mt || 0, y: e.y, leave: !!e.leaving, name, fire: e.ph === 2, st: e.st || 0, tell: e.ph === 1 ? Math.min(1, e.st / WING_TELL[name]) : 0, col: WING_COL[name], at: e.ph === 1 ? wingGuns(V, name).map(String) : [], kicks: (e.__k || []).map(k => [k[0], gf - k[1]]), aim: Math.atan2(t.y - e.y - 1, t.x - e.x), hp: Math.max(0, e.hp / e.maxhp), die: e.dying ? 90 - e.dying : -1 }; };
{ const real = wingShot; wingShot = function (e, m) { (e.__k || (e.__k = [])).push([String(m), gf]); return real.apply(this, arguments); }; }
B.WING_V = WING_V;
B.wing = v => ({ id: -1, x: W / 2, wy: 0, hit: 0, wing: { v, mt: 99, y: 70, leave: false, name: 'burst', fire: false, st: 0, tell: 0, col: '#ffd24a', at: [], kicks: [], aim: PI / 2, hp: 1, die: -1 } });
/* the weapon pod, the missile, the Black Fortress's drone, the star shell */
const SMALLS = new Set(['pod', 'missile', 'rdrone', 'flare']);
const RAVENS = new Set(['proto', 'protoFly', 'protoDuel']);
const mouthOf = e => { if (e.type !== 'protoDuel' || !e.t2 || e.t2 < 110 || e.dying || e.flee) return 0; const k = e.t2 - 110, at = (P, t) => { const q = ((k - t) % P + P) % P; return q < 14 ? 1 : q > P - 26 ? (q - P + 26) / 26 : 0; };
  return Math.max(at(Math.round(210 * fireSlow() * (e.weak ? 1.5 : 1)), 120), e.ph >= 1 && !e.castle && !e.weak ? at(Math.round(300 * fireSlow()), 200) : 0, e.flare > 0.3 ? 1 : 0); };
const ravenOf = e => { const d = e.dd; return { mouth: isMoth(e) ? 0 : mouthOf(e), moth: isMoth(e), at: e.type === 'proto' ? 'pad' : e.type === 'protoFly' ? 'fly' : 'duel', t: e.t2 || 0, ph: e.ph || 0, flare: e.flare || 0, blink: !!e.blink, weak: !!e.weak || (e.type === 'proto' && e.dmg > 0), hp: e.maxhp ? Math.max(0, e.hp / e.maxhp) : 1, flee: !!e.flee, die: e.dying ? 90 - e.dying : -1, dust: !d || d.s === 'wait' ? 0 : d.s === 'tel' ? 1 - d.t / DUST.tel : 2 }; };
B.dust = () => (world.dust || []).map(d => [d.x, d.y - world.scroll, d.age]); B.DUST = { life: DUST.life, ring: DUST.ring };
B.moth = () => ({ id: -1, x: W / 2, wy: 0, hit: 0, esc: 0, raven: { moth: true, at: 'duel', t: 999, ph: 0, flare: 0, blink: false, weak: false, hp: 1, flee: false, die: -1, dust: 0 } });
B.loops = () => run.loops | 0;
B.raven = () => { const e = B.moth(); e.raven.moth = false; e.raven.mouth = 0; return e; };
for (const k of ['spawnProtoDuel', 'spawnProtoFly']) { const real = eval(k), f = function () { const had = new Set(world.enemies), r = real.apply(this, arguments); for (const e of world.enemies) if (!had.has(e) && RAVENS.has(e.type)) e.x = AX(e.x); return r; }; if (k === 'spawnProtoDuel') spawnProtoDuel = f; else spawnProtoFly = f; } /* (into the middle of the wide world) */
B.snowy = () => !!(run.sortie && run.sortie.climate === 'winter');
B.wolf = () => { const e = { x: W / 2, y: H / 2, parts: [] }, e0 = { x: W / 2, y: H / 2, maxhp: 1, parts: BOSS.train.parts.map(p => Object.assign({ maxhp: p.hp }, p)) }; e.parts = e0.parts; yardInit(e); e.trains.forEach((t, i) => { t.on = true; t.x = W / 2 + (i ? 22 : -22); t.y = H / 2 + 73; });
  return { id: -1, kind: 'train', x: e.x, wy: 0, hd: 0, wolf: wolfOf(e), bp: e.parts.map(p => ({ k: p.mortar ? 'mortar' : p.k, x: 0, y: 0, a: PI / 2, dead: false, hit: false, off: false })) }; };
/* Ravenhold beyond its guns: where its gate is (gate: world y), its tower (t: where its top stands, seen from the keep's middle; th: how much of it stands, 1 to 0), whether the core's armour is open, the
   Raven's Wheel (its frames, the way it turns, where its arms point), the crows that circle, the core's spiral */
const HOUSES = new Set(['barracks', 'rbarracks', 'chapel', 'armoury', 'rarmoury']); let crowsOf = [];
const castleOf = e => { const c = e.parts.find(p => p.k === 'core'), W2 = e.wheel; if (W2) crowsOf = W2.crows; crowsOf = crowsOf.filter(b => b.y > -30 && b.y < H + 30 && b.x > -30 && b.x < W + 30);
  return { gate: e.gateWy, t: keepTop(e), th: (e.towerH === undefined ? 70 : e.towerH) / 70, hp: c.dead ? 0 : c.hp / c.maxhp, open: !!e.open || e.parts.filter(p => p.k !== 'core' && !p.dead).length <= 4, wheel: W2 ? [W2.t, W2.dir, W2.a] : null, spin: e.spin || 0, awake: !!e.halt, ruin: !!(run.sortie && run.sortie.autumn) || castleRuinOn(), crows: crowsOf.map(b => [b.x, b.y - world.scroll, b.ph]) }; };
B.trackX = (side, wy) => castleTrackX(side, wy);
B.castle = () => ({ id: -1, kind: 'castle', hd: 0, x: W / 2, wy: -1120, cas: { gate: 0, t: [0, -47], th: 1, hp: 1, open: false, wheel: null, spin: 0, awake: true, ruin: false, crows: [] }, bp: BOSS.castle.parts.map(p => ({ k: p.k, x: p.tw ? p.tw[0] : p.ox, y: p.tw ? p.tw[1] - 47 : p.oy, a: PI / 2, dead: false, hit: false, off: false })) });
/* the same for the showroom, from the game's table: nothing of the running game is touched */
B.fortress = () => ({ id: -1, kind: 'fortress', hd: 0, x: W / 2, wy: 0, fort: { hp: 1, last: false, qa: null }, bp: BOSS.fortress.parts.map(p => ({ k: p.k, x: p.ox, y: p.oy, a: PI / 2, dead: false, hit: false, off: false })) });
B.bossArt = (A, sx, sy, s) => {
  spawnBoss();
  const e = world.enemies[world.enemies.length - 1]; if (!e || e.type !== 'boss') return null;
  world.enemies.pop();
  const keep = ctx, keepW = W; ctx = A; W = VF.on ? VF.W : W;
  try { A.setTransform(1, 0, 0, 1, 0, 0); A.clearRect(sx, sy, s, s); A.imageSmoothingEnabled = false; A.save(); A.beginPath(); A.rect(sx, sy, s, s); A.clip();
    A.translate(sx + s / 2 - Math.round(e.x), sy + s / 2 - Math.round(e.y)); const hid = e.kind === 'ship' ? e.parts.filter(p => p.k === 'main' || p.k === 'aa') : []; for (const p of hid) p.off = true; drawBoss(e); for (const p of hid) p.off = false; A.restore(); }
  catch (err) { if (B.warn.length < 20) B.warn.push('boss art: ' + err.message); }
  finally { ctx = keep; W = keepW; }
  return { id: -1, kind: e.kind, core: { dead: false, armored: false, hit: false }, men: [], sx, sy, s, hd: 0, x: e.x, y: e.y, bp: e.kind === 'ship' ? e.parts.filter(p => p.k === 'main' || p.k === 'aa').map(p => ({ k: p.k, x: p.ox, y: p.oy, a: p.ang === undefined ? PI / 2 : p.ang, dead: false, hit: false, off: false })) : null };
};
/* the hunting tanks (this page only, level 1): a tank leaves its convoy, or one drives in from the side or from behind, takes a place beside or
   behind the ship, keeps up with it over the fields and fires a few shells, then falls back. Fair play: at most HUNT.max at a time, an arrow at the
   screen's edge before one comes in, a glow at the muzzle for HUNT.aim frames before each shell (after that the turret hardly turns),
   slower shells from behind, none from closer than HUNT.near. The timetable's own tanks are placed as ever. */
const HUNT = { max: 2, v: 0.85, aim: 42, near: 48, far: 200, gap: [600, 900], shots: 3, life: 700 };
let huntAt = 0, huntN = 0;
const hunters = () => world.enemies.filter(e => e.hunt && !e.dead);
function huntFree(x, wy) {
  const cx = clamp(x, 2, W - 3), t = terrainType(Math.floor(cx), Math.floor(wy));
  return !WATER.has(t) && t !== 'roof' && !critterHouse(cx, wy, 9) && !inTent(cx, wy, 8) && !inStation(cx, wy, 8);
}
const huntClear = (x, wy) => [[0, 0], [-8, 0], [8, 0], [0, -9], [0, 9]].every(([a, b]) => huntFree(x + a, wy + b));
const huntSeen = e => { const c = vfCam(); return e.x > c + 5 && e.x < c + SW - 5 && e.y > 8 && e.y < H - 10; };
function huntStep(e) {
  const h = e.hunt, s = hasT() ? nearShip(e.x, e.y) : null, cam = vfCam(); h.t++;
  if (!h.leave && (!s || e.turDead || h.shots <= 0 || h.t > HUNT.life || h.stuck > 150 || world.enemies.some(o => o.type === 'boss'))) { h.leave = true; h.aim = 0; }
  /* where it wants to be on the screen, and the way over the ground there (holding its place takes the scroll's speed) */
  let vx = 0, vy = 0;
  if (h.leave) { if (h.kind !== 'rear') vx = h.side * 0.3; }
  else {
    let gx = s.x + h.side * (h.kind === 'rear' ? 34 : 78), gy = h.kind === 'rear' ? Math.min(s.y + 95, H - 26) : clamp(s.y - 10, 50, H - 60);
    if (gx < cam + 16 || gx > cam + SW - 16) { h.side = -h.side; gx = s.x + h.side * (h.kind === 'rear' ? 34 : 78); }
    vx = (clamp(gx, cam + 16, cam + SW - 16) - e.x) * 0.04; vy = (gy - e.y) * 0.04 - world.scrollV;
  }
  const v = Math.min(HUNT.v, Math.hypot(vx, vy)); e.moving = false;
  if (v > 0.08) {
    const want = Math.atan2(vy, vx); let a = null;
    for (const o of [0, 0.4, 0.8, 1.2, 1.7]) { for (const sg of o ? [h.turn, -h.turn] : [1]) { const q = want + o * sg, c = Math.cos(q), n = Math.sin(q); if ([10, 19, 28].every(l => huntFree(e.wx + c * l, e.wy + n * l)) && !blockedMove(e, c * v, n * v)) { a = q; if (o) h.turn = sg; break; } } if (a !== null) break; }
    if (a !== null) {
      const d = angDiff(e.hd, a); e.hd += clamp(d, -0.05, 0.05);
      const k = v * clamp(1.4 - Math.abs(d), 0, 1), mx = Math.cos(e.hd) * k, my = Math.sin(e.hd) * k; /* (it turns on its tracks first, then drives the way it points) */
      if (k > 0.02 && huntFree(e.wx + Math.cos(e.hd) * 11, e.wy + Math.sin(e.hd) * 11) && (huntFree(e.wx + mx, e.wy + my) || !huntFree(e.wx, e.wy)) && !blockedMove(e, mx, my)) { e.wx += mx; e.wy += my; e.moving = true; h.stuck = 0; }
      else if (Math.abs(d) < 0.3) h.stuck++;
    } else h.stuck++;
  }
  groundPos(e);
  if (!s || h.leave || e.turDead) return;
  const to = aim(e.x, e.y), off = angDiff(e.ta, to), far = Math.hypot(s.x - e.x, s.y - e.y), ok = huntSeen(e) && far > HUNT.near && far < HUNT.far;
  e.ta += clamp(off, h.aim ? -0.012 : -0.05, h.aim ? 0.012 : 0.05);
  if (h.aim) {
    if (!ok) { h.aim = 0; h.cd = 30; return; }
    if (--h.aim > 0) return;
    h.cd = Math.round(rnd(95, 140) * fireSlow()); h.shots--;
    const bx = e.x + Math.cos(e.ta) * 14, by = e.y + Math.sin(e.ta) * 14;
    eshot(bx, by, e.ta, bspeed() * (h.kind === 'rear' ? 0.85 : 1), 'shell'); flash(bx, by, 3); smokePuff(bx, by); sfx('cannon');
  } else if (h.cd > 0) h.cd--;
  else if (ok && Math.abs(off) < 0.12 && volleyOK(1)) h.aim = HUNT.aim;
}
{ const real = ENT.tank.update; ENT.tank.update = function (e) { return e.hunt ? huntStep(e) : real.apply(this, arguments); }; }
const newHunt = (kind, side) => ({ kind, side, turn: 1, t: 0, cd: 40, aim: 0, shots: HUNT.shots, stuck: 0, leave: false });
/* one more hunter of a kind; false: no place for it now */
B.hunt = (kind, side) => {
  if (!player || player.dead) return false;
  const cam = vfCam(), sc = Math.floor(world.scroll);
  if (kind === 'break') {
    const e = world.enemies.filter(e => e.type === 'tank' && e.road && !e.hunt && !e.drill && !e.buechse && !e.toRoad && !e.enc && !e.dead && !e.turDead && e.y > 20 && e.y < H * 0.75 && e.x > cam + 5 && e.x < cam + SW - 5 && huntClear(e.wx, e.wy))
      .sort((a, b) => Math.abs(a.y - player.y) - Math.abs(b.y - player.y))[0];
    if (!e) return false;
    e.road = false; e.hunt = newHunt('break', side); return true;
  }
  const spots = kind === 'rear' ? [0, 24, -24, 48, -48, 72, -72].map(d => [clamp(player.x + side * 34 + d, cam + 16, cam + SW - 16), H + 24]) : [0, 24, -24, 48, -48, 72].map(d => [side < 0 ? cam - 34 : cam + SW + 34, clamp(player.y + 20 + d, 40, H - 40)]);
  for (const [x, y] of spots) {
    const wy = y - sc; if (!huntClear(x, wy) || !placeOK(x, wy, 16)) continue;
    const hd = kind === 'rear' ? -PI / 2 : side < 0 ? 0 : PI; if (![14, 28, 42].every(l => huntFree(x + Math.cos(hd) * l, wy + Math.sin(hd) * l))) continue;
    world.enemies.push(G('tank', x, wy, tankStats({ v: 0, hd, ta: hd, hunt: newHunt(kind, side) }))); sfx('horn');
    return true;
  }
  return false;
};
function huntTick() {
  const S = run.sortie; if (!S || S.level !== 1 || app.state !== 'play' || app.results || app.congrats || app.cont > 0 || app.resumeT > 0 || world.quiet || !player || player.dead || flyLow()) return;
  if (huntAt > gf + HUNT.gap[1] || huntAt < gf - 60) huntAt = gf + 60; /* (a new run, or a long wait) */
  if (gf < huntAt) return;
  huntAt = gf + 40;
  if (hunters().length >= HUNT.max || world.scrollV < 0.2 || world.enemies.some(e => e.type === 'boss')) return;
  const kinds = ['break', 'side', 'rear'], side = player.x - vfCam() > SW / 2 ? -1 : 1;
  for (let i = 0; i < 3; i++) { const k = kinds[(huntN + i) % 3], sd = Math.random() < 0.7 ? side : -side; if (B.hunt(k, sd) || B.hunt(k, -sd)) { huntN = (huntN + i + 1) % 3; huntAt = gf + rnd(HUNT.gap[0], HUNT.gap[1]) | 0; return; } }
}
/* the arrow at the screen's edge while a hunter is still outside */
/* the Sand Colossus's wind-up in its last stand: the game's aim lines from the three barrel tips (BOSS_LOOKS.fortress draws them with the art) */
function fortMarks(A) {
  for (const h of [ch && ch.charge, lp]) if (h && h.aim > 0) { const f = 1 - h.aim / CHASE.aimT, c = Math.cos(h.ang), s = Math.sin(h.ang); for (const l of [-6, 0, 6]) { const ox = h.px + c * 38 - s * l, oy = h.py + s * 38 + c * l, dot = (r, col) => { A.fillStyle = col; A.beginPath(); A.arc(ox, oy, r, 0, TAU); A.fill(); }; A.fillStyle = (gf >> 1) & 1 ? '#ff5a3a' : '#ffd08a'; for (let d = 6; d < 300; d += 5) A.fillRect(Math.round(ox + c * d) - 1, Math.round(oy + s * d) - 1, 2, 2); A.globalAlpha = 0.35 + 0.3 * f; dot(3 + f * 3, '#ff6a1a'); A.globalAlpha = 1; dot(1 + f * 2, f > 0.7 && (gf & 2) ? '#ffffff' : '#ffd060'); } } /* (level 2's hunt: the same three lines) */
  for (const e of world.enemies) { if (e.type !== 'boss' || e.kind !== 'fortress' || !(e.wind > 0) || !e.last || !run.sortie || e.dying) continue;
    const p = e.parts.find(q => q.k === 'core'); if (p.dead) continue;
    const qa = dirIdx(p.ang) * TAU / 16, c = Math.cos(qa), s = Math.sin(qa), f = 1 - e.wind / 25;
    for (const lat of [-5, 1, 7]) { const ox = e.x + p.ox + c * 40 + s * lat, oy = e.y + p.oy + s * 40 - c * lat, dot = (r, col) => { A.fillStyle = col; A.beginPath(); A.arc(ox, oy, r, 0, TAU); A.fill(); };
      A.fillStyle = (gf >> 1) & 1 ? '#ff5a3a' : '#ffd08a'; for (let d = 6; d < 240; d += 5) A.fillRect(Math.round(ox + c * d) - 1, Math.round(oy + s * d) - 1, 2, 2);
      A.globalAlpha = 0.35 + 0.3 * f; dot(3 + f * 3, '#ff6a1a'); A.globalAlpha = 1; dot(1 + f * 2, f > 0.7 && (gf & 2) ? '#ffffff' : '#ffd060'); } }
}
/* the Black Fortress's beams, as the game draws them: the fire laser with its ring and warning line, the lances (their pods are models) */
function skyMarks(A) {
  for (const e of world.enemies) { if (e.type !== 'boss' || e.kind !== 'skyfort' || e.dying || e.phase !== 'fight') continue;
    /* (the warnings only: the beams themselves are models, B.shots) */
    A.save(); try { if (e.fl && e.fl.ph === 'charge') drawSkyLaser(e); if (e.ln && e.ln.ph === 'charge' && e.parts.some(p => p.k === 'lance' && !p.off)) { const pod = drawLancePod; drawLancePod = () => {}; try { drawSkyLance(e); } finally { drawLancePod = pod; } } } finally { A.restore(); } }
}
/* the Night Hammer winding up its shell: the game's aim line from the muzzle (BOSS_LOOKS.railgun draws it with the art); in the first loop its rockets and their red areas */
function hammerMarks(A) {
  for (const e of world.enemies) { if (e.type !== 'boss' || e.kind !== 'railgun') continue;
    if (run.sortie && run.sortie.moon) { drawNRzones(e); /* (its rockets are models: B.shots) */ }
    const p = e.parts.find(q => q.k === 'core'); if (!(e.chargeT > 0) || p.dead || e.dying) continue;
    const c = Math.cos(p.ang), s = Math.sin(p.ang), x = e.x + p.ox, y = e.y + p.oy; A.fillStyle = (gf >> 1) & 1 ? '#ff5a3a' : '#ffd08a'; for (let d = 66; d < 420; d += 6) A.fillRect(Math.round(x + c * d) - 1, Math.round(y + s * d) - 1, 2, 2); }
}
function huntMarks(A) {
  if (app.state !== 'play') return;
  const cam = vfCam();
  for (const e of hunters()) {
    if (e.hunt.leave || e.hunt.kind === 'break' || (gf >> 3) % 2) continue;
    const below = e.y > H - 4, L = e.x < cam + 4, R = e.x > cam + SW - 4; if (!below && !L && !R) continue;
    A.save(); A.translate(Math.round(clamp(e.x, cam + 12, cam + SW - 12)), Math.round(clamp(e.y, 20, H - 14))); A.rotate(below ? -PI / 2 : L ? 0 : PI);
    for (const [c, g] of [['#1a0a10', 1], ['#ff5040', 0]]) { A.fillStyle = c; for (let i = -g; i < 6 + g; i++) A.fillRect(i - 3, -(5 - i) - g, 1, Math.max(1, (5 - i) * 2 + 1) + 2 * g); }
    A.restore();
  }
}
B.hunters = () => hunters().map(e => ({ id: e.rs0, kind: e.hunt.kind, side: e.hunt.side, t: e.hunt.t, aim: e.hunt.aim, shots: e.hunt.shots, leave: e.hunt.leave, stuck: e.hunt.stuck, x: e.x, y: e.y, wy: e.wy, hd: e.hd, moving: !!e.moving }));

/* the diving planes (this page only): fighters cross high above, roll over one after another and dive on the ship, fire a short burst, pull out in a hard
   bank and climb away. peel: an echelon from the top; side: a pair from both sides, crossing; rear: a pair overtakes high overhead, then half a loop
   down (a split-S) brings them back head-on. Each has a height above the ship's (a), its nose down (p), its roll (r). Fair play: while high they can
   neither be shot nor touch the ship, and do not fire; a falling whistle as one goes over; the dive passes beside where the ship was; one burst each. */
const DIVE = { high: 150, low: 42, touch: 12, gap: [620, 960], shots: 3 };
let diveAt = 0, diveN = 0;
const divers = () => world.enemies.filter(e => e.dive && !e.dead);
const diveWhistle = () => { if (!muted && actx) tone(1500, 1.1, 'sine', 0.035, 520); };
const ease = (v, to, k) => v + (to - v) * k;
function diveStep(e) {
  const d = e.dive, s = hasT() ? nearShip(e.x, e.y) : null; d.t++; d.g = 0;
  const go = st => { d.st = st; d.t = 0; };
  if (!s && d.st !== 'out') go('out');
  if (d.st === 'high') {
    d.r = ease(d.r, 0, 0.1); d.p = ease(d.p, 0, 0.1); e.v = d.v0;
    if (d.kind === 'rear' ? e.y < s.y - 95 || e.y < 60 : d.t > d.wait) { go(d.kind === 'rear' ? 'flip' : 'over'); diveWhistle(); }
  } else if (d.st === 'flip') { /* on its back, then half a loop down: heading and height come out of the loop */
    d.r = PI * Math.min(1, d.t / 22); if (d.t >= 22) go('loop');
  } else if (d.st === 'loop') {
    const w = 0.042, R = d.a0 / 2; d.p = Math.min(PI, d.t * w); d.a = R * (1 + Math.cos(d.p)); d.g = 1; e.v = R * w;
    e.x += Math.cos(e.h) * e.v * Math.cos(d.p); e.y += Math.sin(e.h) * e.v * Math.cos(d.p);
    if (d.p >= PI) { e.h += PI; d.p = 0; d.r = 0; d.a = 0; e.v = 2.1; go('dive'); }
  } else if (d.st === 'over') { /* it rolls on its wing and drops its nose, turning towards the ship */
    const k = Math.min(1, d.t / 26); d.r = d.side * 2.1 * Math.sin(k * PI * 0.62); d.p = 0.95 * k * k; e.h += clamp(angDiff(e.h, aim(e.x, e.y)), -0.05, 0.05); d.g = 1;
    if (k >= 1) go('dive');
  } else if (d.st === 'dive') {
    if (d.t === 1) { d.tx = s.x + d.side * 26; d.ty = s.y; }
    d.tx = ease(d.tx, s.x + d.side * 26, 0.03); d.ty = ease(d.ty, s.y, 0.03);
    const far = Math.hypot(d.tx - e.x, d.ty - e.y), left = Math.max(20, far - 85);
    e.h += clamp(angDiff(e.h, Math.atan2(d.ty - e.y, d.tx - e.x)), -0.04, 0.04); d.r = ease(d.r, 0, 0.09); e.v = Math.min(3, e.v + 0.03);
    d.p = ease(d.p, d.a > 3 ? clamp(Math.atan2(d.a, left), 0, 1.25) : 0, 0.16);
    if (d.a < 14 && far > 45 && far < 210 && !d.fired && e.y > 6 && e.y < H - 20 && !vfOffScreen(e.x) && volleyOK(2)) { d.fired = true; d.burst = DIVE.shots; d.next = d.t; }
    if (d.burst > 0 && d.t >= d.next) { d.burst--; d.next = d.t + 7; eshot(e.x, e.y, aim(e.x, e.y), bspeed() * 1.05); sfx('gun'); }
    if (far < 34 || d.t > 150 || Math.abs(angDiff(e.h, Math.atan2(d.ty - e.y, d.tx - e.x))) > 1.3) go('out');
  } else { /* out: the hard pull, a steep bank, and up */
    const k = Math.min(1, d.t / 24); d.p = ease(d.p, d.t < 10 ? 0 : -0.62, 0.09); d.r = ease(d.r, d.t < 60 ? d.side * 1.25 : 0, 0.12); e.h += d.t < 60 ? d.side * 0.03 * k : 0; e.v = ease(e.v, 2.5, 0.03); d.g = d.t < 46 ? 1 : 0;
  }
  if (d.st !== 'loop') { const c = Math.cos(d.p); e.x += Math.cos(e.h) * e.v * c; e.y += Math.sin(e.h) * e.v * c; d.a = Math.max(0, d.a - Math.sin(d.p) * e.v * (d.st === 'dive' ? 1.25 : 1)); }
  e.untarget = d.a > DIVE.low; e.ghost = d.a > DIVE.touch;
  const c = VF.on ? vfCam() : 0; if (d.t > 700 || (d.st === 'out' && (d.a > 170 || e.x < c - 70 || e.x > c + SW + 70 || e.y < -70 || e.y > H + 70))) e.dead = true;
}
{ const real = ENT.fighter.update; ENT.fighter.update = function (e) { if (e.dive && !e.crash) return diveStep(e); if (e.crash) { e.untarget = false; if (e.dive) e.dive.g = 0; } return real.apply(this, arguments); }; }
function newDiver(kind, x, y, h, v, side, wait) {
  const e = mkFighter(x, y, h, v, { turn: 0, boom: false, fireAt: -1, far: 260, untarget: true, ghost: true }); e.fireAt = -1; e.boom = false;
  e.dive = { kind, st: 'high', t: 0, a: DIVE.high, a0: DIVE.high, p: 0, r: 0, g: 0, v0: v, side, wait, fired: false, burst: 0, next: 0 }; world.enemies.push(e); return e;
}
B.dive = kind => {
  if (!player || player.dead) return false;
  const cam = VF.on ? vfCam() : 0, sd = player.x - cam > SW / 2 ? -1 : 1;
  if (kind === 'peel') { const n = 3 + (Math.random() < 0.4 ? 1 : 0), x0 = cam + SW / 2 + sd * 8; for (let i = 0; i < n; i++) newDiver(kind, x0 + sd * i * 26, /* (the one nearest to the ship goes first, so none cuts under the others) */ -40 - i * 20, PI / 2, 1.7, sd * (i % 2 ? -1 : 1), 66 + i * 34); }
  else if (kind === 'side') for (const q of [-1, 1]) newDiver(kind, q < 0 ? cam - 60 : cam + SW + 60, clamp(player.y - 150, 20, H * 0.4), q < 0 ? 0.12 : PI - 0.12, 1.7, q, q < 0 ? 38 : 54);
  else for (const q of [-1, 1]) newDiver(kind, clamp(player.x + q * 44, cam + 20, cam + SW - 20), H + 60 + (q > 0 ? 34 : 0), -PI / 2, 2.6, q, 0);
  return true;
};
function diveTick() {
  if (!run.sortie || app.state !== 'play' || app.results || app.congrats || app.cont > 0 || app.resumeT > 0 || world.quiet || !player || player.dead || flyLow()) return;
  if (diveAt > gf + DIVE.gap[1] || diveAt < gf - 60) diveAt = gf + 420; /* (a new run, or a long wait) */
  if (gf < diveAt) return;
  diveAt = gf + 40;
  if (war || world.enemies.some(e => e.type === 'boss' || e.type === 'wing' || e.dive) || world.enemies.reduce((n, e) => n + (!e.ground && !e.surface && !e.dead ? 1 : 0), 0) > 7) return;
  if (B.dive(['peel', 'side', 'rear'][diveN % 3])) { diveN++; diveAt = gf + rnd(DIVE.gap[0], DIVE.gap[1]) | 0; }
}
B.divers = () => divers().map(e => ({ id: e.rs0, kind: e.dive.kind, st: e.dive.st, a: e.dive.a, p: e.dive.p, r: e.dive.r, x: e.x, y: e.y, h: e.h, fired: e.dive.fired, safe: !!e.untarget, ghost: !!e.ghost }));

/* the ships under way (this page only, level 1's sea): PT boats and destroyers steer a course of their own instead of only coming down the screen, and come in
   formation from the sides, the top and from behind. line: line astern across the screen, weaving; wedge: a V from the top that turns together and
   crosses; chase: from behind, past the ship, then across its bows; escort: a destroyer broadside on with a PT boat either side. A ship turns at its own rate, keeps
   its place on the leader, keeps off the land and the others; its guns, its hit box and its turret's blast turn with it. Of the ships the timetable
   sends, more than half take a slanting course too. */
const SAIL = { gap: [700, 1000], pt: { v: 0.75, turn: 0.022, L: 14, B: 5 }, destroyer: { v: 0.38, turn: 0.006, L: 36, B: 12 } };
let sailAt = 0, sailN = 0;
const sailors = () => world.enemies.filter(e => e.sail && !e.dead);
const wetAt = (x, wy) => terrainType(Math.floor(clamp(x, 2, W - 3)), Math.floor(wy)) === 'sea';
const seaAhead = (e, h, L) => { const c = Math.cos(h), s = Math.sin(h); for (const k of [L + 6, L + 20, L + 36]) if (!wetAt(e.wx + c * k, e.wy + s * k) || !wetAt(e.wx + c * k - s * 9, e.wy + s * k + c * 9) || !wetAt(e.wx + c * k + s * 9, e.wy + s * k - c * 9)) return false; return true; };
function sailBox(e) { const K = SAIL[e.type], c = Math.abs(Math.cos(e.hd)), s = Math.abs(Math.sin(e.hd)); e.hw = c * K.L + s * K.B; e.hh = s * K.L + c * K.B; }
function sailStep(e) {
  const S = e.sail, K = SAIL[e.type]; S.t++;
  if (S.lead && (S.lead.dead || S.lead.dying)) { S.lead = null; S.h = e.hd; S.legs = []; } /* (the leader gone: each holds its course) */
  let want, v = S.v;
  if (S.lead) {
    const L = S.lead, c = Math.cos(L.hd), s = Math.sin(L.hd), gx = L.wx + S.ox * c - S.oy * s, gy = L.wy + S.ox * s + S.oy * c, ahead = 46; /* (it steers for a point ahead of its place; faster when behind) */
    const dx = gx + c * ahead - e.wx, dy = gy + s * ahead - e.wy, lag = (gx - e.wx) * c + (gy - e.wy) * s; want = Math.atan2(dy, dx); v = clamp(L.sail.v + lag * 0.02, L.sail.v * 0.35, L.sail.v * 1.6);
  } else { if (S.cross !== undefined && (S.t > 420 || (player && e.y < player.y - 55))) { S.h = S.cross; S.cross = undefined; } while (S.legs.length && S.t >= S.legs[0][0]) S.h = S.legs.shift()[1]; want = S.h + S.weave * Math.sin(S.t * 0.02); }
  const gw = giveWay(e); if (gw) { want = e.hd + gw * 0.9; v *= 0.75; }
  if (!seaAhead(e, e.hd, K.L)) { let a = null; for (const o of [0.5, 1, 1.5, 2.1, 2.8]) { for (const q of [S.turn, -S.turn]) if (seaAhead(e, e.hd + q * o, K.L)) { a = e.hd + q * o; S.turn = q; break; } if (a !== null) break; } if (a === null) v = 0; else { want = a; v *= 0.6; if (!S.lead) { S.h = a; S.legs = []; } } }
  e.hd += clamp(angDiff(e.hd, want), -K.turn, K.turn);
  const mx = Math.cos(e.hd) * v, my = Math.sin(e.hd) * v; S.go = ease(S.go, v > 0 && !blockedMove(e, mx, my) && !underFlagship(e.x + mx, e.y + my, e.hw) && !underCarrier(e.x + mx, e.y + my, e.hw, 0) ? 1 : 0, 0.08);
  if (S.go > 0.05 && !blockedMove(e, mx * S.go, my * S.go)) { e.wx += mx * S.go; e.wy += my * S.go; }
  groundPos(e); sailBox(e);
  const c = Math.cos(e.hd), s = Math.sin(e.hd), cam = VF.on ? vfCam() : 0, near = e.x > cam + 4 && e.x < cam + SW - 4;
  const gun = (f, key, cd, gap, two) => { const gx = e.x + c * f, gy = e.y + s * f; if (hasT()) e[key] += clamp(angDiff(e[key], aim(gx, gy)), -0.05, 0.05);
    if (--e[cd] <= 0 && near && canFire(e, 60)) { e[cd] = Math.round(gap * fireSlow()); const mxx = gx + Math.cos(e[key]) * (two ? 12 : 6), myy = gy + Math.sin(e[key]) * (two ? 12 : 6); if (two) { for (const q of [-0.05, 0.05]) eshot(mxx, myy, e[key] + q, bspeed()); flash(mxx, myy); sfx('cannon'); } else { eshot(mxx, myy, e[key], bspeed()); sfx('gun'); } } };
  if (e.type === 'pt') gun(7, 'ta', 'cd', 95, false); else { gun(22, 'ta', 'cdA', 120, true); gun(-24, 'tb', 'cdB', 120, true); }
}
for (const t of ['pt', 'destroyer']) { const real = ENT[t].update; ENT[t].update = function (e) { return e.sail ? sailStep(e) : real.apply(this, arguments); }; }
/* (a turret's blast is where the turret is on a turned ship) */
{ const real = popTurretE; popTurretE = function (e) { if (!e.sail) return real.apply(this, arguments); const T = ENT[e.type], at = T.turretAt; T.turretAt = [Math.cos(e.hd) * at[1], Math.sin(e.hd) * at[1]]; try { return real.apply(this, arguments); } finally { T.turretAt = at; } }; }
const newSail = (h, o) => Object.assign({ t: 0, h, legs: [], weave: 0, lead: null, ox: 0, oy: 0, v: 0.75, go: 1, turn: 1, fleet: 0 }, o);
/* a formation: ships [type, ahead, abeam] round the leader (the first), which starts at screen (x, y) on heading h. False: no room there now */
function putFleet(kind, ships, x, y, h, o) {
  const sc = Math.floor(world.scroll), c = Math.cos(h), s = Math.sin(h), at = ships.map(([t, ox, oy]) => [t, x + ox * c - oy * s, y - sc + ox * s + oy * c, ox, oy]);
  for (const [t, wx, wy] of at) { const K = SAIL[t]; if (![-1, -0.5, 0, 0.5, 1].every(q => wetAt(wx + c * K.L * q, wy + s * K.L * q)) || !seaAhead({ wx, wy }, h, K.L) || !placeOK(wx, wy, K.L)) return false; }
  let lead = null; const m = hpm();
  for (const [t, wx, wy, ox, oy] of at) {
    const S = newSail(h, Object.assign({ kind, lead, ox, oy, fleet: sailN + 1 }, lead ? {} : o)); S.legs = lead ? [] : (o.legs || []).slice();
    const e = t === 'pt' ? G('pt', wx, wy, { ta: h, cd: rnd(60, 130) | 0, v: 0, dx: 0, hd: h, far: 260, sail: S }) : G('destroyer', wx, wy, { hp: 50 * m, maxhp: 50 * m, ta: h, tb: h, cdA: 110, cdB: 160, v: 0, hd: h, far: 260, sail: S });
    if (!lead) lead = e; sailBox(e); world.enemies.push(e);
  }
  return true;
}
B.fleet = (kind, side) => {
  if (!player || player.dead) return false;
  const cam = vfCam(), X = d => side < 0 ? cam - d : cam + SW + d, hx = side < 0 ? 0 : PI, dn = a => side < 0 ? a : PI - a; /* (side: where it comes from) */
  const L3 = [['pt', 0, 0], ['pt', -42, 0], ['pt', -84, 0]];
  for (const y of [70, 110, 40, 150]) {
    if (kind === 'line' && putFleet(kind, L3, X(24), y, dn(0.05), { v: 0.8, weave: 0.35 })) return true;
    if (kind === 'escort' && putFleet(kind, [['destroyer', 0, 0], ['pt', 8, 34], ['pt', 8, -34]], X(44), y, dn(0.06), { v: 0.5 })) return true;
  }
  for (const dx of [0, 40, -40, 80, -80]) {
    const x = clamp(cam + SW / 2 + dx, 30, W - 30);
    if (kind === 'wedge' && putFleet(kind, [['pt', 0, 0], ['pt', -26, 26], ['pt', -26, -26], ['pt', -52, 52]], x, -34, PI / 2 + side * 0.25, { v: 0.7, legs: [[120, side < 0 ? 0.1 : PI - 0.1]] })) return true;
    if (kind === 'chase' && putFleet(kind, [['pt', 0, 0], ['pt', -30, side * -26]], clamp(cam + SW / 2 + side * (60 + dx / 2), 24, W - 24), H + 34, -PI / 2, { v: 1.15, cross: side < 0 ? -0.1 : PI + 0.1 })) return true;
  }
  return false;
};
function sailTick() {
  const S = run.sortie; if (!S || S.level !== 1 || app.state !== 'play') return;
  if (world.enemies.some(e => e.type === 'boss')) return;
  /* the timetable's own ships: a slanting course for more than half of them */
  for (const e of world.enemies) if ((e.type === 'pt' || e.type === 'destroyer') && !e.sailSeen && !e.dead) { e.sailSeen = true; if (e.sail || e.rv || e.enc || e.slip || e.homeY !== undefined || e.y > 0 || Math.random() > 0.65) continue;
    const q = e.wx < W * 0.35 ? -1 : e.wx > W * 0.65 ? 1 : Math.random() < 0.5 ? -1 : 1, big = e.type === 'destroyer', h = PI / 2 + q * rnd(big ? 0.35 : 0.5, big ? 0.7 : 1.15); if (!seaAhead(e, h, SAIL[e.type].L)) continue;
    e.hd = h; e.far = 200; if (big) { e.tb = e.tb || h; } e.sail = newSail(h, { kind: 'solo', v: big ? 0.32 : 0.6, weave: big ? 0 : 0.2 }); sailBox(e); }
  if (app.results || app.congrats || app.cont > 0 || app.resumeT > 0 || world.quiet || !player || player.dead || flyLow()) return;
  if (sailAt > gf + SAIL.gap[1] || sailAt < gf - 60) sailAt = gf + 90;
  if (gf < sailAt) return;
  sailAt = gf + 50;
  if (sailors().length > 3 || world.scrollV < 0.2) return;
  const kinds = ['line', 'wedge', 'escort', 'chase'];
  for (let i = 0; i < 4; i++) { const k = kinds[(sailN + i) % 4], sd = Math.random() < 0.5 ? -1 : 1; if (B.fleet(k, sd) || B.fleet(k, -sd)) { sailN += i + 1; sailAt = gf + rnd(SAIL.gap[0], SAIL.gap[1]) | 0; return; } }
}
B.fleets = () => sailors().map(e => ({ id: e.rs0, type: e.type, kind: e.sail.kind, lead: !e.sail.lead, x: e.x, y: e.y, wy: e.wy, hd: e.hd, hw: e.hw, hh: e.hh, go: e.sail.go, fleet: e.sail.fleet }));

/* the war on the ground (this page only, level 2): a scene beside the fight, not part of it. An Allied patrol crosses open ground, a machine gun in a bunker catches it: some fall, the rest lie
   flat. Shoot the gun off or the bunker down and they get up, run on past it and are worth WAR.pay each; leave it and they stay where they are, nothing lost. Fair play: the gun fires at the
   patrol only, its tracers cannot hit the ship, the men are no targets and in nobody's way (they are not in world.enemies), and no planes dive while it goes on. It comes once, between shares
   from and to of the level, where a lane of clear ground comes up; without one it is left out. */
const WAR = { level: 2, from: 0.13, to: 0.33, men: 12, fall: 4, gap: 78, pay: 200, hold: 260 };
let war = null, warDone = false, manN = 0;
const warOff = () => { war = null; warDone = false; };
{ const real = ENT.bunker.update; ENT.bunker.update = function (e) { if (e.war) { groundPos(e); return; } return real.apply(this, arguments); }; } /* (its gun is turned and fired below) */
/* all clear from behind the patrol to beyond the bunker, wide enough for the men */
const warLane = (x, wy) => { for (let y = wy - 60; y <= wy + WAR.gap + 60; y += 12) for (const d of [-20, 0, 20]) if (!huntFree(x + d, y)) return false; return placeOK(x, wy, 16); };
B.warStart = () => {
  if (war || !player) return false;
  const cam = vfCam(), wy = -(WAR.gap + 90) - Math.floor(world.scroll), left = player.x > cam + SW / 2; /* (the side the ship is not on first: out of the way) */
  const xs = [72, 60, 84, 48, 96, 108, 36].flatMap(d => left ? [cam + d, cam + SW - d] : [cam + SW - d, cam + d]), x = xs.find(q => warLane(q, wy)); if (x === undefined) return false;
  const gun = G('bunker', x, wy, { war: true, far: 260, ga: PI / 2, cd: 9999, hp: 10, maxhp: 10 }); world.enemies.push(gun);
  war = { st: 'march', t: 0, x, wy, gun, saved: 0, shots: [], men: Array.from({ length: WAR.men }, (_, i) => ({ id: ++manN, x: x + ((i % 4) - 1.5) * 11 + rnd(-2, 2), wy: wy + WAR.gap + 26 + Math.floor(i / 4) * 12 + rnd(-3, 3), h: -PI / 2, way: i * 0.4, k: 'walk', mg: i % 4 === 1, t: 0, v: rnd(0.9, 1.1) })) };
  war.order = war.men.map((m, i) => i).sort(() => Math.random() - 0.5); return true;
};
/* room for it to be seen: the game's own timers for ground units stand still from its start, those for planes and pods from just before the bunker shows, both until it is decided or WAR.hold frames after the
   first shot (never longer, or the air is dead); they go on from where they stood, as in an encounter */
{ const real = encHeld; encHeld = function (k) { return real.apply(this, arguments) || (!!war && warHolds(k)); }; }
const warHolds = k => war.st === 'march' ? k === 'ground' || war.gun.wy + world.scroll > -50 : war.st === 'caught' || (war.st === 'pinned' && war.t < WAR.hold);
const warQuiet = () => !world.enc && !world.enemies.some(e => e.type === 'boss' || e.type === 'wing' || e.dive);
const walk = (m, v) => { m.x += Math.cos(m.h) * v; m.wy += Math.sin(m.h) * v; m.way += v; };
function warTick() {
  const S = run.sortie; if (!S || S.level !== WAR.level || world.bossSpawned) { if (war) war = null; return; }
  if (app.state !== 'play' || app.results || app.congrats || app.cont > 0 || app.resumeT > 0) return;
  if (!war) { const u = world.ARC_U || 0; if (B.auto && !warDone && u > WAR.from && u < WAR.to && gf % 6 === 0 && player && !player.dead && !world.quiet && warQuiet()) warDone = B.warStart(); return; }
  const w = war, sc = world.scroll, g = w.gun, out = g.dead || g.dying || g.turDead || !world.enemies.includes(g), up = w.men.filter(m => m.k !== 'dead'); w.t++;
  w.shots = w.shots.filter(s => ++s.t < s.n);
  if (w.st === 'free') w.men = w.men.filter(m => m.wy + sc > -30); /* (away over the top edge) */
  if (w.men.every(m => m.wy + sc > H + 40)) { war = null; return; }
  if (out && w.st !== 'free') { w.st = 'free'; w.t = 0; w.saved = up.length; const x = up.reduce((n, m) => n + m.x, 0) / up.length, y = up.reduce((n, m) => n + m.wy, 0) / up.length + sc; addScore(up.length * WAR.pay); label(x, y - 12, '+' + up.length * WAR.pay); }
  if (w.st === 'march') { if (g.wy + sc > -75) for (const m of up) walk(m, 0.13 * m.v); if (g.wy + sc > 14) { w.st = 'caught'; w.t = 0; } }
  else if (w.st === 'caught') { /* they run for it; one after another is hit; then all are down */
    for (const m of up) { m.k = 'run'; walk(m, 0.3 * m.v); }
    if (w.t % 16 === 10 && w.men.length - up.length < WAR.fall) { const m = w.men[w.order[w.men.length - up.length]]; m.k = 'dead'; m.t = gf; }
    if (w.t > 76) { w.st = 'pinned'; w.t = 0; for (const m of w.men) if (m.k === 'run') m.k = 'prone'; }
  } else if (w.st === 'free') { for (const m of up) { if (w.t < 14 + (m.id % 5) * 7) continue; if (m.k !== 'charge') m.k = 'charge'; const side = m.x < g.wx ? -1 : 1, near = Math.abs(m.x - g.wx) < 17 && m.wy > g.wy - 14 && m.wy < g.wy + 34; m.h += clamp(angDiff(m.h, near ? -PI / 2 + side * 0.9 : -PI / 2), -0.09, 0.09); if (huntFree(m.x + Math.cos(m.h) * 5, m.wy + Math.sin(m.h) * 5)) walk(m, 0.85 * m.v); else m.k = 'prone'; } }
  /* the gun: bursts, swept across them; it falls silent below the ship's reach */
  if (!out && w.st !== 'march' && up.length) {
    const a = up[Math.floor(w.t / 34) % up.length], to = Math.atan2(a.wy - g.wy, a.x - g.wx); g.ga += clamp(angDiff(g.ga, to), -0.05, 0.05);
    if (w.t % 5 === 0 && w.t % 70 < 40 && g.wy + sc < H + 10) { const d = Math.hypot(a.x - g.wx, a.wy - g.wy) + (w.st === 'pinned' ? rnd(-22, -7) : rnd(-8, 12)), q = g.ga + rnd(-0.05, 0.05), c = Math.cos(q), s = Math.sin(q); w.shots.push({ x: g.wx + c * 9, wy: g.wy + s * 9, dx: c, dy: s, d: d - 9, a: q, t: 0, n: Math.max(4, Math.round(d / 4.5)) }); if (!muted && actx && w.t % 10 === 0) tone(170, 0.05, 'square', 0.012, 80); }
  }
}
B.war = () => war && ({ st: war.st, t: war.t, saved: war.saved, gun: { x: war.gun.wx, wy: war.gun.wy, dead: !!war.gun.dead, turDead: !!war.gun.turDead }, men: war.men, shots: war.shots.map(s => ({ x: s.x + s.dx * s.d * s.t / s.n, wy: s.wy + s.dy * s.d * s.t / s.n, a: s.a, end: s.t === s.n - 1 })) });

/* what can be shot down on the new land (this page only, ?land=valley): the plan's works, warehouses, tanks and stations and all of bases.js: fort, halls, hangars, derricks, platforms; not the houses and holy places of
   the people who live there, which fall to a blast alone. The ship's shots strike them where they are SEEN and fly on, so no roof shields an enemy from them. Half shot down, a building shows it; fuel and shells blow up,
   hurt what stands near and set each other off. main.js is told by events: 'chip' (a hit), 'hurt', 'raze' */
const WORKS = { soft: 0.42, /* (of the hit points written in bases.js: the first gun brings a derrick down in about two seconds, a platform in four) */ hp: 8, per: 15, most: 70, beam: 0.9, arc: 0.35, reach: 130 };
let works = null;
function worksAll() {
  const S = run.sortie, P = S && S.plan; if (!P || !P.land3 || !B.land3) return works = null; if (works && works.P === P && works.run === run) return works;
  const list = []; for (const it of [...P.items, ...(P.built || [])]) { if (it.gone || it.t === 'gone' || !(it.w > 1 && it.h > 1) || it.dmg === 4) continue; const own = it.t === 'built', hit = own ? it.part !== 'house' : (it.t === 'works' || it.t === 'station' || it.label === 'Station') && it.dmg !== 3, hp = WORKS.soft * (it.hp || Math.min(WORKS.most, WORKS.hp + it.w * it.h / WORKS.per));
    list.push({ it, hit, x: it.x0 + it.w / 2, wy: S.planY0 - it.y0 - it.h / 2 + 1, hw: it.w / 2, hh: it.h / 2, hp, max: hp, fuel: it.fuel || (it.part === 'tank' ? 26 : 0), dead: false, half: false }); }
  return works = { P, run, list, of: new Map(list.map(b => [b.it, b])), late: [], t: 0, lost: 0 };
}
B.works = () => worksAll(); B.isDown = it => { const w = worksAll(), b = w && w.of.get(it); return b ? b.dead ? 2 : b.half ? 1 : 0 : 0; };
function worksFall(b, mine) {
  if (b.dead) return; b.dead = true; const sc = world.scroll, y = b.wy + sc, m = Math.max(b.hw, b.hh); works.lost++; B.events.push({ k: 'raze', it: b.it, x: b.x, wy: b.wy, fuel: b.fuel }); if (b.it.part === 'fortgate' && !b.it.open && ch && !ch.open) breach('gate');
  if (b.fuel) { boom(b.x, y, b.fuel, 'g'); feel.shake = Math.max(feel.shake, 6); for (const e of world.enemies) if (e.ground && !e.dead && !e.dying && e.type !== 'boss' && e.type !== 'bridge' && !e.war && Math.hypot(e.x - b.x, e.y - y) < b.fuel * 0.8 + (e.hw || 6)) damage(e, 14); }
  else { const n = Math.min(5, 1 + (m / 9 | 0)); for (let i = 0; i < n; i++) boom(b.x + (n > 1 ? rnd(-0.7, 0.7) * b.hw : 0), y + (n > 1 ? rnd(-0.7, 0.7) * b.hh : 0), i ? 11 : 13, 'g'); }
  if (mine) { const v = Math.max(1, Math.round(b.max / 4)) * 100; addScore(v); if (v >= 500) label(b.x, y - 10, '+' + v); checkExtend(); }
}
/* a blast on the ground (the same reach as main.js's groundDamage has): fuel it catches goes up a moment later */
function worksBlast(x, wy, r) { const w = worksAll(); if (!w) return; for (const b of w.list) if (!b.dead && Math.abs(b.wy - wy) < b.hh + r && Math.hypot(Math.max(0, Math.abs(b.x - x) - b.hw), Math.max(0, Math.abs(b.wy - wy) - b.hh)) < r * 0.7) { if (b.fuel) w.late.push([w.t + 9, b]); else { b.dead = true; w.lost++; if (b.it.part === 'fortgate' && !b.it.open && ch && !ch.open) breach('gate'); } } }
function worksTick() {
  const w = worksAll(); if (!w || app.state !== 'play') return; const sc = world.scroll, p = player; w.t++; for (const q of w.late.filter(q => q[0] <= w.t)) worksFall(q[1], true); w.late = w.late.filter(q => q[0] > w.t);
  if (!world.shots.length && !beam && !(p && p.wpn === 'A')) return; const on = []; for (const b of w.list) if (b.hit && !b.dead) { const y = b.wy + sc; if (y > 2 && y - b.hh < H) { [b.sx, b.sy] = seenG(b.x, b.wy); on.push(b); } } if (!on.length) return;
  const strike = (b, d, x, y) => { b.hp -= d; if (w.t % 3 === 0 || d >= 1 && w.t % 2) B.events.push({ k: 'chip', x: clamp(x + b.x - b.sx, b.x - b.hw, b.x + b.hw), wy: clamp(y + b.wy - b.sy, b.wy - b.hh, b.wy + b.hh), it: b.it }); if (b.hp <= 0) worksFall(b, true); else if (!b.half && b.max >= 9 && b.hp < b.max / 2) { b.half = true; B.events.push({ k: 'hurt', it: b.it, x: b.x, wy: b.wy }); } };
  for (const s of world.shots) { if (s.dead || s.y < 4) continue; for (const b of on) if (!b.dead && Math.abs(s.x - b.sx) < b.hw + (s.w || 3) / 2 && Math.abs(s.y - b.sy) < b.hh + (s.h || 6) / 2) { const got = s.fw || (s.fw = new Set()); if (got.has(b)) continue; got.add(b); strike(b, s.dmg || 1, s.x, s.y); } }
  if (p && !p.dead) { if (beam) for (const b of on) if (!b.dead && b.sy < p.y && Math.abs(b.sx - p.x) < b.hw + beam.w / 2) strike(b, WORKS.beam * (0.5 + beam.pw || 1), p.x, b.sy);
    if (p.wpn === 'A' && gf - firedAt < 12) { const t = on.filter(b => !b.dead && b.sy < p.y - 6 && p.y - b.sy - b.hh < WORKS.reach && Math.abs(b.sx - p.x) < b.hw + 12).sort((a, b) => b.sy - a.sy)[0]; if (t) strike(t, WORKS.arc * (p.lvl || 1), p.x, t.sy); } }
}

/* the hunt (this page only, level 2 on the new land, ?land=valley): the Sand Colossus is after the ship and can be used against its own side. In the last third, between the gorge and the fort on its crest: Allied tanks
   stand before the fort's gate, two heavy machine guns hold them there. Out of sight the Colossus shells the ship: a ring follows it (seek), locks (lock) and there the shell comes down; the first one falls beside, for
   show. Then it charges itself, once, from one side of the map to the other, along the row where the ship was. Both kill the ship, and both break whatever is there: guns, tanks, the fort, and Allied tanks too. The fort's
   gate is shut: broken in by a shell or the charge, shot down, or opened once its two guns are silent, it lets the tanks drive on through, CHASE.pay each. Never a shell and the charge at once; no waves set out while either is on its way. Getting out late pays (near).
   The land goes on scrolling under the ship: the lane is laid `lead` px ahead of it, so that it is over the ship when the Colossus gets there.
   Where things on the ground are SEEN from the flying height counts, as for the shots (AIM in main.js). B.land3: the page has the land for it */
const CHASE = { level: 2, tanks: 6, gap: 32, r: 30, crater: 27, seek: 50, rest: 130, first: 70, most: 7, warn: 110, aim: 60, lead: 170, v: 2.1, hl: 56, hw: 48, gun: 150, pay: 500, near: [500, 1000], fort: 3000,
  lock: 64, gunR: 0.045, aimT: 36, again: 62, fan: 0.15, fast: 1.45, hit: 10, dent: 0.12, leap: { before: 250, warn: 110, aim: 64, air: 66, up: 58, lead: 34, r: 30 } };
let ch = null, chDone = false;
let lp = null, lpDone = false, dents = 0; const chaseOff = () => { ch = null; chDone = false; lp = null; lpDone = false; dents = 0; };
const seenG = (x, wy) => window.fvSeen({ ground: true, type: 'spot' }, x, wy + world.scroll);
const underShip = (x, y) => { let gx = x, gy = y; for (let i = 0; i < 4; i++) { const s = seenG(gx, gy - world.scroll); gx += x - s[0]; gy += y - s[1]; } return [clamp(gx, 4, W - 4), gy - world.scroll]; };
function chaseStart() {
  const S = run.sortie, F = S.plan.fort, box = { x: F.x, wy: S.planY0 - F.y, w: F.w / 2 + 4, h: F.h / 2 + 4 }, gate = box.wy + box.h, tail = gate + 40 + (CHASE.tanks - 1) * CHASE.gap;
  if (tail + world.scroll < -70) return; chDone = true; if (tail + world.scroll > 0 || world.enc || world.enemies.some(e => e.type === 'boss' || e.type === 'wing')) { chDone = tail + world.scroll > 0; return; }
  const gun = sd => { const x = roadX(gate) + sd * 27, e = G('bunker', x, gate + 9, { war: true, far: 400, ga: PI / 2, cd: 9999, turHp: CHASE.gun }); world.enemies.push(e); return e; };
  ch = { t: 0, box, gate, open: false, how: null, guns: [gun(-1), gun(1)], shots: [], n: 0, next: CHASE.first, shell: null, charge: null, charged: false, hurt: 0, lured: 0,
    tanks: Array.from({ length: CHASE.tanks }, (_, i) => { const wy = gate + 40 + i * CHASE.gap; return { id: 'al' + i, x: roadX(wy) + (i ? 0 : -9), wy, h: -PI / 2 + (i ? 0 : -0.5), ta: -PI / 2, k: i ? 'wait' : 'dead', off: 0, t: 0 }; }) };
  if (F.gate && B.isDown(F.gate) === 2) breach('gate'); /* (shot down from afar, before anyone got there) */
}
const ROADERS = new Set(['tank', 'htank', 'truck', 'ftruck', 'acar', 'staff', 'moto']);
/* what stands on the ground within `hit` is destroyed, as if the ship had shot it; bridges hold */
function wreckAll(hit) { for (const e of world.enemies.slice()) if (e.ground && !e.dead && !e.dying && e.type !== 'bridge' && e.wx !== undefined && hit(e.wx, e.wy, e.hw || 6)) { if (e.type !== 'troop' && ch) ch.lured++; e.turDead = true; e.hp = 0; kill(e); }
  if (ch) for (const q of ch.tanks) if (q.k !== 'dead' && q.k !== 'away' && hit(q.x, q.wy, 8)) { q.k = 'dead'; q.t = ch.t; boom(q.x, q.wy + world.scroll, 18, 'g'); } }
/* the fort's shut gate falls, and with it its guns; a shell or the Colossus takes the walls round where it struck (at) too */
function breach(how, at) {
  if (ch.open) return; ch.open = true; ch.how = how; ch.openT = ch.t; const w = worksAll(), g = w && w.of.get(run.sortie.plan.fort.gate); if (g && !g.dead) worksFall(g, false); if (how === 'guns' || how === 'gate') { if (how === 'gate') { addScore(1000); label(ch.box.x, ch.gate + world.scroll - 16, '+1000'); } return; }
  const b = ch.box, y = b.wy + world.scroll; wreckAll((x, wy) => Math.hypot(x - at[0], wy - at[1]) < 60 || Math.abs(wy - ch.gate) < 20 && Math.abs(x - roadX(ch.gate)) < 44); B.events.push({ k: 'dmg', x: at[0], wy: at[1], r: 56, bare: true }, { k: 'breach', box: b, at }); worksBlast(at[0], at[1], 56);
  for (const [dx, dy] of [[-24, -14], [22, 12], [-18, 16], [20, -16], [0, 0]]) boom(at[0] + dx, at[1] + dy + world.scroll, 13, 'g'); addScore(CHASE.fort); label(b.x, y - 20, '+' + CHASE.fort); checkExtend();
}
/* the Colossus on its way (c: x, wy the ground under it, up its height over the land, hd its heading, ang its turret): where a point h high on it, (ox, oy) from its middle, is seen on the screen of the flying height */
const hunterAt = (c, ox = 0, oy = 0, h = 26) => { const s = Math.sin(c.hd), k = Math.cos(c.hd), x = c.x + ox * k - oy * s, wy = c.wy + ox * s + oy * k, g = seenG(clamp(x, 0, W), wy), f = clamp((h + (c.up || 0)) / 36, 0, 1.4); return [lerp(g[0] + x - clamp(x, 0, W), x, f), lerp(g[1], wy + world.scroll, f)]; };
/* its three barrels, as in its last stand as a boss: the turret follows the ship, locks (aim: the lines show where), and lets go three salvos of three, the second and third to either side */
function hunterGun(c) {
  const p = player, [px, py] = hunterAt(c, 0, -6), on = px > vfCam() + 26 && px < vfCam() + SW - 26 && py > 6 && py < H - 40; c.px = px; c.py = py;
  if (c.salvo) { const v = c.salvo; if (v.t++ % 8 === 0) { const a = c.ang + [0, CHASE.fan, -CHASE.fan][v.n], k = Math.cos(a), s = Math.sin(a); if (hasT()) for (const l of [-6, 0, 6]) eshot(px + k * 38 - s * l, py + s * 38 + k * l, a, bspeed() * CHASE.fast, 'B'); flash(px + k * 40, py + s * 40, 6); feel.shake = Math.max(feel.shake, 6); sfx('cannon'); if (++v.n > 2) { c.salvo = null; c.cd = CHASE.again; c.volleys++; } } return; }
  if (c.aim > 0) { if (--c.aim === 0) c.salvo = { t: 0, n: 0 }; return; }
  if (!p || p.dead) return; const to = Math.atan2(p.y - py, p.x - px); c.ang += clamp(angDiff(c.ang, to), -CHASE.gunR, CHASE.gunR); if (c.cd > 0) c.cd--; if (on && c.cd <= 0 && Math.abs(angDiff(c.ang, to)) < 0.06) { c.aim = CHASE.aimT; sfx('charge'); }
}
/* the ship's shots ring on its armour; what they do is kept for the fight (dents) */
function hunterHit(c) { const [x, y] = hunterAt(c, 0, 0, 18); for (const s of world.shots) if (!s.dead && Math.abs(s.x - x) < CHASE.hl - 6 && Math.abs(s.y - y) < CHASE.hw - 6) { s.dead = true; dents += s.dmg || 1; addScore(CHASE.hit); if ((++c.rung | 0) % 2 === 0 || !c.rung) { c.rung = c.rung || 0; B.events.push({ k: 'clang', x: s.x, y: s.y }); } } }
/* before the last fight: it comes once more, over the ridge at the map's edge, and jumps at the ship. A lane shows its way through the air at the flying height; it comes down where the ship was, digs its crater, turns to face the
   ship and backs away up the screen, firing. There the boss fight begins. Only in the air does it ram: on the ground the ship flies over it */
function leapStart() { const p = player, dir = p.x > vfCam() + SW / 2 ? 1 : -1; lp = { leap: true, k: 'warn', t: 0, dir, x: dir > 0 ? -90 : W + 90, hd: dir > 0 ? -PI / 2 : PI / 2, ang: dir > 0 ? 0 : PI, up: 0, aim: 0, cd: 20, volleys: 0, wy: underShip(p.x, p.y)[1] - CHASE.leap.lead, tx: p.x, y: p.y }; }
function leapTick() {
  const c = lp, L = CHASE.leap, p = player, off = c.dir > 0 ? -60 : W + 60, sc = world.scroll; c.t++;
  if (c.k === 'warn') {
    if (c.t < L.aim && p && !p.dead) { c.wy += (underShip(p.x, p.y)[1] - L.lead - c.wy) * 0.16; c.tx += ((c.dir > 0 ? clamp(p.x, 170, W - 80) : clamp(p.x, 80, W - 170)) - c.tx) * 0.16; }
    c.x0 = off; c.y = seenG(vfCam() + SW / 2, c.wy)[1]; feel.shake = Math.max(feel.shake, 0.8 + 2.6 * c.t / L.warn); if (c.t % 18 === 0 && !muted && actx) tone(58 + c.t * 0.2, 0.3, 'sawtooth', 0.05, 40);
    if (c.t >= L.warn) { c.k = 'air'; c.t = 0; sfx('roar'); } return; }
  if (c.k === 'air') {
    const f = c.t / L.air; c.x = lerp(c.x0, c.tx, f); c.up = 4 * L.up * f * (1 - f) + 18 * (1 - f); c.y = seenG(clamp(c.x, 0, W), c.wy)[1]; hunterHit(c); feel.shake = Math.max(feel.shake, 2);
    if (p && !p.dead) { const dx = Math.abs(p.x - c.x), dy = Math.abs(p.y - c.y); if (dx < CHASE.hl - 4 && dy < CHASE.hw - 4) { if (hitShip('colossus')) c.hit = true; } else if (dx < CHASE.hl + 10 && dy < CHASE.hw + 26) c.near = true; }
    if (f >= 1) { c.k = 'down'; c.t = 0; c.up = 0; B.events.push({ k: 'shell', x: c.x, wy: c.wy, r: L.r, wet: B.water(c.x, c.wy) }); boom(c.x, c.y, 26, 'g'); feel.shake = Math.max(feel.shake, 20); sfx('bigboom'); haptic('big'); worksBlast(c.x, c.wy, 40); wreckAll((x, wy, w) => Math.abs(x - c.x) < CHASE.hl && Math.abs(wy - c.wy) < CHASE.hw + w * 0.5); if (c.near && !c.hit && p && !p.dead) { addScore(CHASE.near[1]); label(p.x, p.y - 18, '+' + CHASE.near[1]); } }
    return; }
  /* down: it slides, swings round and backs away up the screen */
  c.x = clamp(c.x + c.dir * 2.4 * Math.max(0, 1 - c.t / 26), 62, W - 62); if (c.t > 22) c.hd += clamp(angDiff(c.hd, 0), -0.035, 0.035); if (c.t > 48) c.wy -= world.scrollV + Math.min(1.5, (c.t - 48) * 0.03);
  c.y = seenG(c.x, c.wy)[1]; if (c.t > 40) hunterGun(c); hunterHit(c); wreckAll((x, wy, w) => Math.abs(x - c.x) < CHASE.hl - 6 && Math.abs(wy - c.wy) < CHASE.hw + w * 0.5); if (c.wy + sc < -100 || c.t > 520) lp = null;
}
const hitShip = why => { if (player && !player.dead && !player.inv) { if (ch) ch.hurt++; die(why); return true; } return false; };
function shellTick() {
  const s = ch.shell, sc = world.scroll, p = player; s.t++;
  if (s.k === 'seek') { if (p && !p.dead) { s.x += (p.x - s.x) * 0.16; s.y += (p.y - s.y) * 0.16; } if (s.t >= CHASE.seek) { s.k = 'lock'; s.t = 0; [s.gx, s.gwy] = underShip(s.x, s.y); if (!muted && actx) tone(880, 0.12, 'square', 0.03, 660); } return; }
  [s.x, s.y] = seenG(s.gx, s.gwy); if (s.t === CHASE.lock - 26 && !muted && actx) tone(1500, 0.42, 'sine', 0.035, 300);
  if (s.t < CHASE.lock) return;
  const d = p && !p.dead ? Math.hypot(p.x - s.x, p.y - s.y) : 999; ch.shell = null; ch.n++; ch.next = ch.t + CHASE.rest;
  B.events.push({ k: 'shell', x: s.gx, wy: s.gwy, r: CHASE.crater, wet: B.water(s.gx, s.gwy) }); boom(s.x, s.y, 26, 'g'); feel.shake = Math.max(feel.shake, 14); sfx('bigboom'); haptic('big');
  if (d < CHASE.r - 2) hitShip('shell'); else if (!s.show && d < CHASE.r + 24) { addScore(CHASE.near[0]); label(p.x, p.y - 18, '+' + CHASE.near[0]); }
  worksBlast(s.gx, s.gwy, CHASE.crater); wreckAll((x, wy, w) => Math.hypot(x - s.gx, wy - s.gwy) < CHASE.r + w * 0.4);
  const b = ch.box, ox = Math.max(0, Math.abs(s.gx - b.x) - b.w), oy = Math.max(0, Math.abs(s.gwy - b.wy) - b.h); if (Math.hypot(ox, oy) < CHASE.r * 0.6) breach('shell', [s.gx, s.gwy]);
}
function chargeTick() {
  const c = ch.charge, sc = world.scroll, p = player; c.t++;
  if (c.k === 'warn') {
    if (c.t < CHASE.aim && p && !p.dead) { const wy = underShip(p.x, p.y)[1] - CHASE.lead; c.wy += (clamp(wy, ch.gate - 88, ch.gate + 122) - c.wy) * 0.14; }
    c.y = seenG(vfCam() + SW / 2, c.wy)[1]; feel.shake = Math.max(feel.shake, 0.8 + 2.4 * c.t / CHASE.warn); if (c.t % 22 === 0 && !muted && actx) tone(58, 0.3, 'sawtooth', 0.05, 40);
    if (c.t >= CHASE.warn) { c.k = 'run'; c.t = 0; sfx('bigboom'); } return; }
  c.x += c.dir * CHASE.v * (c.aim > 0 ? 0.35 : 1); c.y = seenG(clamp(c.x, 0, W), c.wy)[1]; feel.shake = Math.max(feel.shake, 1.5); hunterGun(c); hunterHit(c);
  wreckAll((x, wy, w) => Math.abs(x - c.x) < CHASE.hl + 2 && Math.abs(wy - c.wy) < CHASE.hw + w * 0.5);
  const b = ch.box; if (Math.abs(c.x - b.x) < CHASE.hl + 8 && Math.abs(c.wy - b.wy) < CHASE.hw + b.h * 0.6) breach('charge', [clamp(c.x, b.x - b.w, b.x + b.w), clamp(c.wy, b.wy - b.h, b.wy + b.h)]); if (c.t % 8 === 0 && c.x > 0 && c.x < W) for (const d of [-26, 0, 26]) { B.events.push({ k: 'dmg', x: c.x + c.dir * 20, wy: c.wy + d, r: 34, bare: true }); worksBlast(c.x + c.dir * 20, c.wy + d, 34); } /* (whatever stands in its way is run down) */
  if (c.dir > 0 ? c.x > W + 90 : c.x < -90) { ch.charge = null; ch.next = ch.t + CHASE.rest; }
}
{ const real = encHeld; encHeld = function (k) { return real.apply(this, arguments) || (!!ch && (k === 'ground' ? ch.gate - 28 + world.scroll < H : !!(ch.shell || ch.charge))) || !!lp; }; }
function chaseTick() {
  const S = run.sortie; if (!S || S.level !== CHASE.level || !B.land3 || !S.plan || !S.plan.fort || world.bossSpawned) { ch = lp = null;
    if (dents && world.bossSpawned) { const e = world.enemies.find(e => e.type === 'boss' && e.kind === 'fortress'), c = e && e.parts.find(p => p.k === 'core'); if (c) { c.hp -= c.maxhp * Math.min(CHASE.dent, dents * 0.001); dents = 0; } } /* (what it was hit with on its way here still shows) */ return; }
  if (app.state !== 'play' || app.results || app.congrats || app.cont > 0 || app.resumeT > 0) return;
  if (lp) { leapTick(); return; } if (!ch && !lpDone && B.auto && S.bossAt != null && player && !player.dead && !world.enc) { const at = (S.bossAt + Math.ceil(XH / CH) + world.stageBaseP) * CH - 114 - CHASE.leap.before; if (world.scroll >= at) { lpDone = true; if (world.scroll < at + 60) leapStart(); return; } }
  if (!ch) { if (B.auto && !chDone && player && !world.quiet) chaseStart(); return; }
  const sc = world.scroll, b = ch.box, fy = ch.gate - 28 + sc, p = player; ch.t++;
  for (const e of world.enemies) if (ROADERS.has(e.type) && !e.summit && !e.depot && !e.seenC && e.wy + sc < -12 && e.wy > b.wy - 200 && e.wy < ch.gate + 230) e.dead = true; /* (nobody comes down the road the tanks are on) */
  if (ch.shell) shellTick(); if (ch.charge) chargeTick();
  if (!ch.shell && !ch.charge && p && !p.dead && fy < H - 50) {
    if (!ch.charged && fy > 150) { ch.charged = true; const dir = p.x > vfCam() + SW / 2 ? 1 : -1; ch.charge = { k: 'warn', t: 0, dir, x: dir > 0 ? -90 : W + 90, hd: dir > 0 ? -PI / 2 : PI / 2, ang: dir > 0 ? 0 : PI, aim: 0, cd: 24, volleys: 0, wy: underShip(p.x, p.y)[1] - CHASE.lead, y: p.y }; ch.charge.wy = clamp(ch.charge.wy, ch.gate - 88, ch.gate + 122); }
    else if (ch.t >= ch.next && ch.n < CHASE.most && !(ch.open && ch.charged)) { const show = !ch.n; ch.shell = { k: show ? 'lock' : 'seek', t: show ? -26 : 0, show, x: p.x, y: p.y }; if (show) { ch.shell.gx = roadX(-sc + 130) - 40; ch.shell.gwy = -sc + 130; [ch.shell.x, ch.shell.y] = seenG(ch.shell.gx, ch.shell.gwy); } B.events.push({ k: 'gun' }); if (!muted && actx) tone(46, 0.7, 'sawtooth', 0.06, 30); }
  }
  /* the guns at the gate and the tanks: thin pale fire at each other, harmless */
  const live = ch.guns.filter(g => !g.dead && !g.turDead && world.enemies.includes(g)), wait = ch.tanks.filter(q => q.k === 'wait'); ch.shots = ch.shots.filter(s => ++s.t < s.n);
  const trace = (x, wy, a, d) => ch.shots.push({ x, wy, dx: Math.cos(a), dy: Math.sin(a), d, a, t: 0, n: Math.max(4, Math.round(d / 4.5)) });
  if (!live.length && !ch.open) breach('guns');
  if (wait.length) live.forEach((g, i) => { const q = wait[(Math.floor(ch.t / 60) + i) % wait.length], to = Math.atan2(q.wy - g.wy, q.x - g.wx); g.ga += clamp(angDiff(g.ga, to), -0.05, 0.05); if ((ch.t + i * 37) % 6 === 0 && (ch.t + i * 40) % 90 < 44) trace(g.wx + Math.cos(g.ga) * 9, g.wy + Math.sin(g.ga) * 9, g.ga + rnd(-0.05, 0.05), Math.hypot(q.x - g.wx, q.wy - g.wy) - rnd(9, 18)); });
  ch.tanks.forEach((q, i) => {
    if (q.k === 'dead' || q.k === 'away') return; const g = live[i % 2] || live[0];
    if (q.k === 'wait') { if (g) { const to = Math.atan2(g.wy - q.wy, g.wx - q.x); q.ta += clamp(angDiff(q.ta, to), -0.03, 0.03); if ((ch.t + i * 47) % 130 === 0 && i < 3) trace(q.x + Math.cos(to) * 15, q.wy + Math.sin(to) * 15, to, Math.hypot(g.wx - q.x, g.wy - q.wy) - 22); } if (ch.open && ch.t > ch.openT + 60 + i * 24) q.k = 'go'; return; }
    const ahead = ch.tanks.find(o => o !== q && o.k === 'go' && o.wy < q.wy && q.wy - o.wy < 25), block = ch.tanks.find(o => o.k === 'dead' && o.wy < q.wy + 24 && q.wy - o.wy < 46), charge = ch.charge && Math.abs(q.wy - ch.charge.wy) < 120 && q.wy > ch.charge.wy; /* (round a wreck; they wait for the Colossus to pass) */
    if (ahead || charge) { q.still = true; return; } q.still = false; q.off += clamp((block ? (block.x > roadX(block.wy) + 2 ? -13 : 13) : 0) - q.off, -0.35, 0.35);
    const x = roadX(q.wy - 1) + q.off, dx = clamp(x - q.x, -0.5, 0.5); q.wy -= 0.95; q.x += dx; q.h += clamp(angDiff(q.h, Math.atan2(-0.95, dx)), -0.03, 0.03); q.ta += clamp(angDiff(q.ta, q.h), -0.03, 0.03);
    if (!q.paid && q.wy < b.wy - b.h) { q.paid = true; addScore(CHASE.pay); label(q.x, q.wy + sc - 12, '+' + CHASE.pay); } if (q.wy + sc < -40) q.k = 'away';
  });
  if (fy > H + 90 && !ch.shell && !ch.charge) ch = null;
}
B.leap = () => lp && { ...lp };
B.chase = () => ch && ({ t: ch.t, open: ch.open, how: ch.how, n: ch.n, hurt: ch.hurt, lured: ch.lured, box: ch.box, gate: ch.gate, guns: ch.guns, tanks: ch.tanks, seek: CHASE.seek, lock: CHASE.lock, warn: CHASE.warn, r: CHASE.r, hw: CHASE.hw, shell: ch.shell && { ...ch.shell }, charge: ch.charge && { ...ch.charge },
  shots: ch.shots.map(s => ({ x: s.x + s.dx * s.d * s.t / s.n, wy: s.wy + s.dy * s.d * s.t / s.n, a: s.a, end: s.t === s.n - 1 })) });

/* the traffic (this page only): no vehicle runs through another. On the ground each brakes before it would touch the one ahead, and waits for a train that is
   coming; ships give way in good time, the smaller to the bigger (giveWay), and stop short; a submarine stays down while a hull is over it; planes whose
   ways cross pass one over the other (lift: a height of this page's, in steps of LIFT; the game's own rules do not see it, but a plane lifted clear cannot ram the
   ship either). Should two touch all the same, they crash: the lighter is lost and the heavier hurt, two of about the same weight are both lost; no points for that.
   Each type: where it moves, its weight, half its length, half its width. */
const TRAFFIC = { moto: ['g', 1, 5, 3], staff: ['g', 2, 7, 4], acar: ['g', 3, 9.5, 5], truck: ['g', 3, 10.5, 5.5], ftruck: ['g', 3, 9.5, 5], tank: ['g', 6, 9.5, 7], htank: ['g', 8, 12, 9], loco: ['g', 60, 0, 6], boxcar: ['g', 60, 0, 6], ammocar: ['g', 60, 0, 6], flatcar: ['g', 60, 0, 6], tankcar: ['g', 60, 0, 6],
  pt: ['s', 1, 14, 5], sub: ['s', 3, 21, 5], destroyer: ['s', 6, 36, 12], fighter: ['a', 1, 7, 9], cfighter: ['a', 1, 7, 9], pfeil: ['a', 2, 12, 12], kolibri: ['a', 2, 12, 12], heavy: ['a', 4, 11, 15], bomber: ['a', 8, 14, 24], sower: ['a', 12, 30, 44], wing: ['a', 20, 20, 50] };
const LIFT = 15, TOUCH_Z = 5;
B.traffic = { on: true, crashes: [], braked: 0, lifted: 0, queued: 0, left: 0, longest: 0 };
let queueOf = null;
/* the height of a plane above the ship's: a diving plane's own; a fighter comes down out of the sky as it enters at the top; and the lift */
const entry = e => e.type === 'fighter' && !e.dive && !e.crash && Math.sin(e.h) > 0.3 ? clamp((70 - e.y) / 110, 0, 1) : 0;
function heightOf(e) { const f = entry(e); return (e.dive ? e.dive.a : 46 * f * f) + (e.lift || 0); }
const roams = e => { const T = TRAFFIC[e.type]; return T && !e.dead && !e.dying && !e.crash && !(e.type === 'sub' && (e.st === 'under' || e.st === 'break')) && !(e.type === 'cfighter' && !(e.air > 0.9)) ? T : null; };
function boxOf(e, x, y, hd, pad = 0) {
  const T = TRAFFIC[e.type], a = hd !== undefined ? hd : T[0] === 'a' ? headOf(e) : TRAIN_CARS.has(e.type) ? PI / 2 - (e.ang || 0) : T[0] === 's' && !e.sail && !e.rv ? PI / 2 : e.hd === undefined ? PI / 2 : e.hd;
  return { x, y, c: Math.cos(a), s: Math.sin(a), L: (T[2] || e.hh || 13) * (e.mother ? 2 : 1) + pad, B: T[3] * (e.mother ? 2 : 1) + pad };
}
function boxesTouch(p, q) { /* two turned boxes: apart if any of their four sides' directions parts them */
  const dx = q.x - p.x, dy = q.y - p.y, R = p.L + p.B + q.L + q.B; if (Math.abs(dx) > R || Math.abs(dy) > R) return false;
  const cc = Math.abs(p.c * q.c + p.s * q.s), ss = Math.abs(p.c * q.s - p.s * q.c);
  return Math.abs(dx * p.c + dy * p.s) < p.L + q.L * cc + q.B * ss && Math.abs(-dx * p.s + dy * p.c) < p.B + q.L * ss + q.B * cc && Math.abs(dx * q.c + dy * q.s) < q.L + p.L * cc + p.B * ss && Math.abs(-dx * q.s + dy * q.c) < q.B + p.L * ss + p.B * cc;
}
const seat = e => TRAFFIC[e.type][0] === 'a' ? [e.x, e.y] : [e.wx, e.wy];
/* would e, going from (x0, y0, h0) to where it is now, run into another? A train takes the track it is about to run over as well */
function runsInto(e, x0, y0, h0) {
  const dom = TRAFFIC[e.type][0], now = boxOf(e, e.wx, e.wy, undefined, 1.2), was = boxOf(e, x0, y0, h0, 1.2);
  for (const o of world.enemies) {
    if (o === e || !roams(o) || TRAFFIC[o.type][0] !== dom || Math.abs(o.wx - e.wx) > 150 || Math.abs(o.wy - e.wy) > 260) continue;
    const b = boxOf(o, o.wx, o.wy);
    if (TRAIN_CARS.has(o.type) && Math.abs(o.v || 0) > 0.05) { const r = Math.min(150, Math.abs(o.v) * 75 + 10); b.L += r / 2; b.y += Math.sign(o.v) * r / 2; b.x += 0; }
    if (!boxesTouch(now, b)) continue;
    if (boxesTouch(boxOf(e, e.wx, e.wy), b) && !boxesTouch(boxOf(e, x0, y0, h0), b)) return true;
    if (boxesTouch(was, b) && Math.hypot(o.wx - e.wx, o.wy - e.wy) >= Math.hypot(o.wx - x0, o.wy - y0) - 1e-6) continue; /* (already that close, and on its way out) */
    if (boxesTouch(was, b) && TRAIN_CARS.has(o.type)) continue; /* (on the crossing already: get off it) */
    return true;
  }
  return false;
}
for (const t in TRAFFIC) if (TRAFFIC[t][0] !== 'a' && !TRAIN_CARS.has(t) && ENT[t]) {
  const real = ENT[t].update; ENT[t].update = function (e) {
    if (!B.traffic.on) return real.apply(this, arguments);
    if (t === 'sub' && e.st === 'under' && e.stT <= 61 && world.enemies.some(o => o !== e && roams(o) && TRAFFIC[o.type][0] === 's' && boxesTouch(boxOf(e, e.wx, e.wy, undefined, 10), boxOf(o, o.wx, o.wy)))) e.stT = 62;
    const x = e.wx, y = e.wy, h = e.hd, r = real.apply(this, arguments);
    if (!e.dead && (e.wx !== x || e.wy !== y || e.hd !== h) && roams(e) && runsInto(e, x, y, h)) {
      e.wx = x; e.wy = y; if (runsInto(e, x, y, h)) e.hd = h; e.moving = false; B.traffic.braked++; e.brakes = (e.brakeAt >= gf - 1 ? e.brakes : 0) + 1; e.brakeAt = gf; if (e.y > 0 && e.y < H) B.traffic.longest = Math.max(B.traffic.longest, e.brakes); if (e.hunt) e.hunt.stuck++; groundPos(e); if (e.sail) sailBox(e);
    }
    return r; };
}
/* the closest two come within T frames as they go now: [when, how near] */
function closest(p, q, T) { const dx = q.X - p.X, dy = q.Y - p.Y, vx = q.VX - p.VX, vy = q.VY - p.VY, vv = vx * vx + vy * vy, t = vv < 1e-4 ? 0 : clamp(-(dx * vx + dy * vy) / vv, 0, T); return [t, Math.hypot(dx + vx * t, dy + vy * t), vv]; }
const track = e => e.trk && e.trk.n > 1 ? e.trk : null;
/* a ship under way: which way to turn for one it would come too close to (0: none). The lighter gives way; of two alike, both, each to its right */
function giveWay(e) {
  const me = track(e); if (!me || !B.traffic.on) return 0; const T = TRAFFIC[e.type];
  for (const o of world.enemies) { if (o === e || !roams(o) || TRAFFIC[o.type][0] !== 's' || TRAFFIC[o.type][1] < T[1]) continue; const q = track(o); if (!q) continue;
    const [t, near, vv] = closest(me, q, 130); if (vv < 0.02 || t < 1 || near > (T[2] + TRAFFIC[o.type][2]) * 0.75 + 8) continue;
    const s = Math.cos(e.hd) * (q.Y + q.VY * t - me.Y - me.VY * t) - Math.sin(e.hd) * (q.X + q.VX * t - me.X - me.VX * t); return Math.abs(s) < 3 ? 1 : s > 0 ? -1 : 1; }
  return 0;
}
/* lost in a crash: as when it is shot, but nobody's points, medals or count */
function crashOut(e) {
  const kind = TRAFFIC[e.type][0]; if (kind === 's') { crushShip(e); return; }
  const T = ENT[e.type], keep = [T.medals, T.revenge, label, run.stats.air, run.stats.kills, run.stats.ground]; e.score = 0; e.kc = true; T.medals = 0; T.revenge = 0; label = () => {};
  try { if (e.type === 'fighter') { if (e.dive) { e.dive.g = 0; } e.lead = null; startCrash(e); boom(e.x, e.y, 9); } else fate(e, 'fs', () => killE(e)); }
  finally { [T.medals, T.revenge, label, run.stats.air, run.stats.kills, run.stats.ground] = keep; }
}
{ const real = crushShipE; crushShipE = function (o) { B.events.push({ k: 'sink', id: o.__fv }); return real.apply(this, arguments); }; } /* (the 3D page sinks its model, whoever ran it down) */
let touching = new Set(), tidN = 0, queue = [];
/* the game puts a new vehicle in at the edge without a look at what still waits there: such a one waits outside until its place is free (or is left out, once it would appear in the picture) */
const clearAt = e => { const b = boxOf(e, e.wx, e.wy, undefined, 3), d = TRAFFIC[e.type][0]; return !world.enemies.some(o => o !== e && roams(o) && TRAFFIC[o.type][0] === d && boxesTouch(b, boxOf(o, o.wx, o.wy))); };
function queueTick() {
  const sc = Math.floor(world.scroll);
  if (queue.length) queue = queue.filter(e => { if (e.wy + sc > -8) { B.traffic.left++; return false; } if (!clearAt(e)) return true; groundPos(e); world.enemies.push(e); return false; });
  for (let i = world.enemies.length - 1; i >= 0; i--) { const e = world.enemies[i], T = TRAFFIC[e.type]; if (!T || T[0] === 'a' || TRAIN_CARS.has(e.type) || e.trk || e.queued || e.y > -8 || !roams(e) || clearAt(e)) continue; e.queued = true; world.enemies.splice(i, 1); queue.push(e); B.traffic.queued++; }
}
B.clips = () => { const V = world.enemies.filter(roams), out = []; for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) { const p = V[i], q = V[j], d = TRAFFIC[p.type][0]; if (d !== TRAFFIC[q.type][0] || (TRAIN_CARS.has(p.type) && TRAIN_CARS.has(q.type))) continue; if (d === 'a' && Math.abs(heightOf(p) - heightOf(q)) >= TOUCH_Z) continue; if (boxesTouch(boxOf(p, ...seat(p)), boxOf(q, ...seat(q)))) out.push([p, q]); } return out; };
B.clipList = () => B.clips().map(([p, q]) => [p.type + (p.dive ? ':dive' : p.sail ? ':sail' : p.hunt ? ':hunt' : ''), q.type + (q.dive ? ':dive' : q.sail ? ':sail' : q.hunt ? ':hunt' : ''), Math.round(p.x), Math.round(p.y), p.tid, q.tid].join(' '));
function trafficTick() {
  if (app.state !== 'play') return;
  if (world !== queueOf) { queueOf = world; queue = []; touching = new Set(); }
  if (B.traffic.on) queueTick();
  const air = [];
  for (const e of world.enemies) { const T = roams(e); if (!T) continue; const [X, Y] = seat(e), k = e.trk; if (!e.tid) e.tid = ++tidN;
    if (!k) e.trk = { X, Y, VX: 0, VY: 0, n: 0 }; else { const a = k.n ? 0.25 : 1; k.VX += (X - k.X - k.VX) * a; k.VY += (Y - k.Y - k.VY) * a; k.X = X; k.Y = Y; k.n++; }
    if (T[0] === 'a') air.push(e); }
  if (!B.traffic.on) return;
  /* the planes: the heaviest fly on; each lighter one takes the lowest step at which nobody already placed comes near it soon */
  air.sort((a, b) => TRAFFIC[b.type][1] - TRAFFIC[a.type][1] || a.tid - b.tid);
  for (let i = 0; i < air.length; i++) { const e = air[i], T = TRAFFIC[e.type], base = heightOf(e) - (e.lift || 0), must = new Set(), bad = new Set(), by = []; let want = 0;
    /* (it leaves its step only for one placed before it, and never takes a step anybody holds: so nobody swaps for nothing) */
    if (T[1] < 20) { for (let j = 0; j < air.length; j++) { const o = air[j]; if (j === i || o.lift === undefined) continue; const Q = TRAFFIC[o.type];
      if (Math.abs(o.x - e.x) < 80 && Math.abs(o.y - e.y) < 80 && boxesTouch(boxOf(e, e.x, e.y, undefined, 2), boxOf(o, o.x, o.y))) by.push(o);
      const [t, near, vv] = closest(e.trk, o.trk, 60);
      if (vv < 0.03 ? !boxesTouch(boxOf(e, e.x, e.y, undefined, 2), boxOf(o, o.x, o.y)) : near > Math.max(T[2], T[3]) + Math.max(Q[2], Q[3]) + 4) continue;
      const oz = heightOf(o) - o.lift + o.liftTo; for (let k = 0; k < 7; k++) if (Math.abs(base + k * LIFT - oz) < LIFT - 4) { bad.add(k); if (j < i) must.add(k); } }
      const at = Math.round((e.liftTo || 0) / LIFT); if (e.lift !== undefined && at > 0 && !must.has(at) && bad.size) want = at; else { while (bad.has(want) && want < 6) want++; if (e.lift !== undefined && at === 0 && !must.has(0)) want = 0; } }
    want *= LIFT;
    if (e.lift === undefined) { e.lift = e.liftTo = want; e.liftT = 0; }
    if (want > 0) e.liftT = 24; else if (e.liftT > 0) { e.liftT--; want = e.liftTo; } /* (it stays up until the other is well clear) */
    e.liftTo = want; const go = clamp((want - e.lift) * 0.12, -0.75, 0.75), z = base + e.lift, v = by.some(o => { const d = z - heightOf(o); return Math.abs(d + go) < 9 && Math.abs(d + go) < Math.abs(d); }) ? 0 : go; e.liftV = v; /* (never through one right above or below) */ e.lift = Math.abs(want - e.lift) < 0.05 && v ? want : e.lift + v; if (e.lift > 1) B.traffic.lifted++;
    if (!e.dive && e.type !== 'sower') { const g = e.lift > 9; if (g !== !!e.liftG) { e.liftG = g; e.ghost = g; } } }
  /* and those that touch now and did not before: a crash */
  const now = new Set();
  for (const [p, q] of B.clips()) { const key = p.tid + ',' + q.tid; now.add(key); if (touching.has(key) || p.trk.n < 2 || q.trk.n < 2) continue;
    const a = TRAFFIC[p.type][1], b = TRAFFIC[q.type][1], [big, small, k] = a >= b ? [p, q, a / b] : [q, p, b / a];
    B.traffic.crashes.push([gf, big.type, small.type, Math.round(small.x), Math.round(small.y)]); if (B.traffic.crashes.length > 200) B.traffic.crashes.shift();
    crashOut(small); if (k < 1.5) crashOut(big); else if (big.hp > 1) { big.hp = Math.max(1, big.hp - TRAFFIC[small.type][1] * 4); big.hit = 4; } sfx('clunk'); }
  touching = now;
}

B.ready = true;
})();
