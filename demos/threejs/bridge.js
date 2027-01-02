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
     FV3B.landing()          level 1's Landing (LAND); FV3B.convoys counts what the convoys did (CONVOY)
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
/* what the player's weapons hit, for the 3D page's splinters (main.js, hitsPose): { w: the weapon's letter ('T' a Talon's bolt, 'B' the great laser, 'Z' a bullet it wipes out), lv, x, wy, a: the shot's heading }. A shot's own hit is reported
   by the game's copy (fvHit: main.js, AIM); a Seeker's burst, the Arc and the laser are listened to here. Nothing of the game's changes, its random numbers neither */
const hitEv = (w, x, y, lv, a, o) => B.events.push(Object.assign({ k: 'hit', w, x, wy: y - world.scroll, lv, a }, o));
window.fvHit = s => hitEv(s.drone ? 'T' : s.k === 'l' ? 'L' : s.k === 'h' || s.hl ? 'H' : 'S', s.x, s.y, s.lv || s.sl || s.hl || 1, Math.atan2(s.vy, s.vx));
{ const real = seekBurst; seekBurst = function (s) { hitEv('H', s.x, s.y, s.lv || 4, 0, { r: (s.sk || SEEK[s.lv || 4]).splash }); return real.apply(this, arguments); }; }
{ const real = arcHit; arcHit = function (t) { hitEv('A', t.x, t.y, wl(player), -PI / 2); return real.apply(this, arguments); }; }
let inBeam = false;
{ const real = updBeam; updBeam = function () { const live = beam ? world.ebul.filter(b => !b.dead) : null; inBeam = !!beam; try { return real.apply(this, arguments); } finally { inBeam = false; if (live) for (const b of live) if (b.dead) hitEv('Z', b.x, b.y, 1, -PI / 2); } }; }
{ const real = damage; damage = function (e) { if (inBeam && gf % 3 === 0) { const q = window.fvSeen(e, e.x, e.y); hitEv('B', q[0], q[1], 4, -PI / 2); } return real.apply(this, arguments); }; }
{ const real = damagePart; damagePart = function (e, p) { if (inBeam && gf % 3 === 0) { const q = window.fvSeen(e, e.x + p.ox, e.y + p.oy, p); hitEv('B', q[0], q[1], 4, -PI / 2); } return real.apply(this, arguments); }; }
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
bomb = function () { const b0 = run.bombs, shots = world.ebul.map(b => [b.x, b.y - world.scroll]); B.inNova = true; let r; try { r = realBomb.apply(this, arguments); } finally { B.inNova = false; } if (run.bombs < b0 && player) B.events.push({ k: 'nova', x: player.x, wy: player.y - world.scroll, shots }); return r; }; /* (shots: the bullets it wipes out) */

/* the run */
B.keys = keys;
/* the Enigma Run's own sprites (PNGs) come in a moment after a level's start: true once they are in use */
B.artReady = () => ENIG_ART.on;
/* the weapons' sprites, which the game makes one a frame in its own loop (stopped here): all behind the loading screen */
B.warmArt = () => { while (warmJob < warmJobs.length) warmJobs[warmJob++](); void SPR.drillG; void SPR.drillS; const s = SPR.pfeil; if (s) { s.rot64 = s.rot64 || rotSet(s, 64); s.lrot = s.lrot || leaderSet(s); } }; /* (and those it turns to every heading when they are first seen) */
B.start = (level, loops) => { clearedAt = -1; won = false; /* (loops: 1 for the Campaign's second loop, with The Moth) */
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
  update(); landGuns(); if (B.auto) { huntTick(); diveTick(); sailTick(); } warTick(); chaseTick(); worksTick(); trafficTick(); landTick(); broadTick(); sideTick(); finTick(); filmTick(); woodsTick(); convoyTick(); nightTick(); acc = -1e15;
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
B.bomb = () => { if (app.state === 'play' && !app.results && !fm) bomb(); };
/* a drag on the 3D page moves the ship, as the game's own drag does */
B.nudge = (dx, dy) => { if (!player || player.dead || app.resumeT > 0) return; player.x = clamp(player.x + dx, 8, W - 8); player.y = clamp(player.y + dy, 16, H - 16); };
/* the ship shot down and put together again, in the numbers of the game's drawRebirth (which rebirth3d.js draws in 3D): where; out: how far its pieces are (0 .. 1), sag, heat, size (0: gone, no lives left);
   glow: the radius of the light they fall into. Null: the ship is whole, or gone */
B.rebirth = () => {
  const p = player; if (!p || !(p.dead > 0) || p.dx === undefined) return null;
  const sx = W / 2, sy = Math.round(H * 0.71), e = p.rbMode ? RB_BURST + RB_HOLD + (RB_BURST - p.dead) : RB_TOTAL - p.dead, back = e >= RB_BURST + RB_HOLD, lost = run.gameOverPending && !p.rbMode;
  let k = e < RB_BURST ? e / RB_BURST : back ? 1 - (e - RB_BURST - RB_HOLD) / RB_BURST : 1, x = sx, y = sy, size = 1;
  if (e < RB_BURST) { x = p.dx; y = p.dy; } else if (!back) { const m = (e - RB_BURST) / RB_HOLD, u = m * m * (3 - 2 * m); x = lerp(p.dx, sx, u); y = lerp(p.dy, sy, u); }
  if (lost && e >= RB_BURST) { k = 1; x = p.dx; y = p.dy; size = 1 - clamp((e - RB_BURST) / 40, 0, 1); if (size <= 0) return null; }
  const t = back && !lost ? k * 44 : 0;
  return { x, y, out: 1 - Math.pow(1 - k, 2.2), sag: k * k * 6, heat: back && !lost ? k * 0.7 : clamp(1 - k * 1.3, 0, 1), size, glow: t < 28 ? t * 1.1 : 0 };
};
/* the game's sound: started from a key or tap on the 3D page, which the game's own page never sees */
/* The game drops a song asked for before there is any sound (its own page has had a tap by then, this one has not when a level starts): so it is remembered, and played when the sound comes on.
   B.sound(true) may be called on every tap and key: the game's audio() also wakes a sound that was refused or that the device has stopped */
let songWanted = null, songHeld = false, songNo = 0, songEnd = false, bossGoing = false;
/* the levels' songs are played by the page's own scores (stage-music.js, level-scores.js), which follow the flight: B.cue says which score, what is happening, as one of its parts, and songNo that the level began anew.
   Level 1's parts are its own (LAND, BROAD); the others: fly, hot, hush, back, wing, boss, last, fall, end, and run in level 5 */
let songOf = 'stage'; const scored = name => STAGE_SONGS.includes(name) || name === 'boss' || name === 'final';
{ const play = playSong; playSong = function (name) { songWanted = name; songEnd = false; if (name !== 'boss' && name !== 'final') { songNo++; bossGoing = false; if (scored(name)) songOf = name; } if (songHeld) return; if (scored(name)) { stop.call(this); return; } return play.apply(this, arguments); };
  const stop = stopMusic; stopMusic = function () { songEnd = !!songWanted && scored(songWanted) && bossGoing && app.state === 'play'; songWanted = null; return stop.apply(this, arguments); }; }
/* what the other levels' own rules tell: their fights, what comes before them, what is won */
let darkAt = -1; const levelPart = () => {
  const C = B.city && B.city(); if (C && C.scene) { if (C.scene === 'avenue') return 'hot'; if (C.scene === 'river') return 'back'; if (C.scene === 'ruins' || C.scene === 'square' && C.tower && C.tower.st !== 'on') return 'hush'; return 'fly'; }
  if (lp || ch) return 'hot'; const N = B.night3 && B.night3(); if (N) { if (!N.dark) darkAt = -1; else { if (darkAt < 0 || darkAt > N.t) darkAt = N.t; if (N.t - darkAt < 900) return 'hush'; } /* (the lamps go out: a quarter of a minute of almost nothing, then the pulse again) */ if (N.shell || N.train && N.train.on || N.lamps.some(l => l.red)) return 'hot'; }
  if (wd) { const d = wd.dam && wd.dam.st, k = wd.knoll && wd.knoll.st; if (d === 'flood') return 'back'; if (wd.burning || k === 'up' || k === 'fall' || d === 'hold' || d === 'crack') return 'hot'; if (d === 'near') return 'hush'; }
  return world.enc ? 'hot' : 'fly';
};
const bossPart = e => {
  const g = B.gwState && B.gwState(); if (g && g.e === e && !g.over) return { mouth: 'hush', alpha: 'boss', omega: 'last', quake: 'fall', dive: 'run', run: 'run' }[g.ph] || 'end';
  const C = B.city && B.city(), G = C && C.gol; if (G) return { over: 'hush', hatch: 'last', in: 'last', out: 'fall' }[G.st] || 'boss';
  const N = B.night3 && B.night3(); if (N && N.high && N.high.st === 'climb') return 'hush'; if (e.pr && e.pr.st !== 'pad') return 'last';
  let hp = 0, mx = 0; for (const p of e.parts) { hp += Math.max(0, p.hp || 0); mx += p.maxhp || 0; } return hp < mx * 0.34 ? 'last' : 'boss';
};
B.cue = () => {
  const say = part => ({ score: songOf, part, no: songNo }); if (won && app.state === 'over') return { score: 'victory', part: 'theme', no: songNo };
  { const g = B.gwState && B.gwState(); if (g && g.e && !g.over && g.run === run && app.state === 'play' && songOf !== 'stage') { bossGoing = true; return say(bossPart(g.e)); } } /* (the fight in the gorge stops the game's song when the mountain falls, and it is far from over) */
  if (songEnd) return say('end'); if (!songWanted || !scored(songWanted)) return null;
  let wing = false; for (const e of world.enemies) { if (e.type === 'wing' && !e.dead && !e.dying) wing = true; if (e.type === 'boss' && e.parts && !e.dead) { bossGoing = true; return say(e.dying ? 'fall' : bossPart(e)); } }
  if (songOf !== 'stage') return say(bossGoing ? 'fall' : wing ? 'wing' : levelPart());
  let part = 'sea'; const st = la && la.run === run ? la.st : null; if (bossGoing) part = 'fall'; else if (wing || st === 'hunt' || st === 'shade') part = 'shadow'; else if (st === 'run') part = 'guns'; else if (st === 'won') part = 'push'; else if (st === 'meet') part = 'hush'; else if (st === 'duel') part = 'duel'; else if (st === 'joy') part = 'won'; else if (st === 'after' || br && br.st !== 'wait') part = 'broad';
  return say(part);
};
/* the title screen has its own music (title-music.js): the level's song waits meanwhile, and B.playHeld starts it. B.tune: level 1's theme; B.audio: where that music goes, and how loud the game's music is set */
B.holdSong = on => { songHeld = on; if (on) Music.song = null; };
B.playHeld = () => { if (actx && songWanted) playSong(songWanted, true); };
B.tune = name => SONGS[name || 'stage'];
B.audio = () => actx ? { ctx: actx, out: master, volume: musicBase() } : null;
B.sounds = () => !!actx && actx.state === 'running';
B.sound = on => { const first = !actx; muted = !on; if (on) audio(); if (first && actx && songWanted && !songHeld) playSong(songWanted, true); if (master) master.gain.value = on ? 1 : 0; };
/* Music and Sound, the pause menu's two switches (settings.musicOn / sfxOn), as the game's toggleAudio sets them */
B.audioOn = k => settings[k] !== false;
B.setAudio = (k, on) => { settings[k] = on; saveSettings(); applyVolumes(); };
B.K = () => CityGen.K;
/* the 3D page may change a level's plan before the game reads it (landform.js): B.reshape(S, plan, K), set before a level starts. The 2D game never comes here */
/* level 1's new land (coast.js): after the airbase island the level goes on over a mainland of the generator's own (its main_* stretches), longer than the old painted one. Not for a composed sortie */
{ const real = buildSortie; buildSortie = function (level, seed, C) { const S = real.apply(this, arguments); if (level === 4 && !C && !S.autumn && B.land3 && B.woodland) { const M = B.woodland(); S.segs = M.segs; S.len = M.len; S.forest3 = true; S.arcLen = M.len - 3; S.bossAt = M.len - 1; S.ud = sortieUD(S.segs, S.len); S.wingU = Infinity; /* (after the ruin's hill: knollTick) */ return S; } /* (level 4's new land: forest.js) */ if (level !== 1 || C || !B.land3 || !B.mainland) return S; const M = B.mainland(S.segs); if (!M) return S; S.segs = M.segs; S.len = M.len; S.coast = true; S.arcLen = M.segs[M.segs.length - 1].start + 1; S.bossAt = S.arcLen - 2; /* (the beach is still in sight: SIDE.shore) */ const at = t => S.segs.find(g => g.t === t).start;
    S.encPlan = [{ id: 'firstcontact', c: 4, until: 10, live: true }, { id: 'formations', c: at('main_wood') - 1, until: at('main_wood') + 6, live: true }]; S.wingU = Infinity; /* (the Shadow Wing comes when the landing has been won: LAND) */ return S; };
  const isl = sortiePlanIslands; sortiePlanIslands = function (S) { if (!S.coast) return isl.apply(this, arguments);
    const n = S.len, L = n * CH, seg = t => S.segs.find(g => g.t === t), ch = seg('island_chain'), ab = seg('island_airbase'), params = { L, W, chain: [ch.start / n, (ch.start + ch.n) / n], big: [ab.start / n, (ab.start * CH + 620) / L], segs: S.segs.map(g => ({ ...g })) }; if (S.timeOfDay === 'sunset') params.burn = true;
    S.plan = CityGen.generate({ seed: (S.rng(61) * 2147483647) | 0, preset: 'islands', params }); S.planC0 = 0; S.planC1 = n; S.planY0 = -world.stageBaseP * CH + CH - 1; S.planBiome = planBiomeOf(S.plan, n); return S.plan; }; }
/* level 5's winter land (winter.js): its stretches shorter, the fight in the gorge longer (gorge-rules.js) */
{ const real = buildSortie; buildSortie = function (level, seed, C) { const S = real.apply(this, arguments); if (level !== 5 || C || !B.land3 || !B.winterland) return S; const M = B.winterland(); S.segs = M.segs; S.len = M.len; S.arcLen = M.len - 1; S.bossAt = M.bossAt; S.winterLand = true; S.ud = sortieUD(M.segs, M.len); return S; }; }
/* level 3's new land (night.js): its own order of stretches, a little longer; the generator is told of them as the game's sortiePlanLevel3 tells it of its own */
{ const real = buildSortie; buildSortie = function (level, seed, C) { const S = real.apply(this, arguments); if (level !== 3 || C || S.variant || !B.land3 || !B.night) return S; const M = B.night.segs(); S.segs = M.segs; S.len = M.len; S.night3 = true; S.arcLen = S.bossAt = M.len + 1; S.wingU = 0.52; return S; };
  const pl = sortiePlanLevel3; sortiePlanLevel3 = function (S) { if (!S.night3) return pl.apply(this, arguments); const y0w = -world.stageBaseP * CH + CH - 1;
    S.plan = CityGen.generate({ seed: (S.rng(61) * 2147483647) | 0, preset: 'longNight', params: Object.assign(B.night.params(S), { road0: roadXl(y0w) }, W > SW ? { yardShift: (W - SW) / 2 } : null) }); S.planC0 = 0; S.planC1 = S.len; S.planY0 = y0w; return S.plan; }; }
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
  for (const q of P.land3.tanks || []) { if (q.done) continue; const y = S.planY0 - q.y; if (y < wy - 48 || y > wy + 12 && !(q.wall && world.scroll < 40)) continue; /* (the coast wall's first line is in sight when level 4 begins) */ q.done = true; if (!placeOK(q.x, y, 2)) continue; if (q.t === 'flak') { const e = makeFlak(q.x, y); if (q.wall) { e.wall = true; e.line = q.line; } } else if (q.t === 'fuel' || q.t === 'radar') world.enemies.push(G(q.t, q.x, y, { wall: true, line: q.line, rot: 0 })); else if (q.t === 'pt') world.enemies.push(G('pt', q.x, y, { wall: true, line: 0, moored: true, v: 0, dx: 0, hd: PI / 2, ta: PI / 2, cd: 120 })); else if (q.t === 'bunker') world.enemies.push(G('bunker', q.x, y, q.wall ? { wall: true, line: q.line, ga: PI / 2, cd: rnd(70, 150) | 0 } : {})); else if (q.t === 'casemate') { const e = G('bunker', q.x, y, { cas: true, wall: true, line: q.line, ga: PI / 2, cd: rnd(70, 130) | 0, hw: 14, hh: 11, score: 2000, rad: 17, turHp: 8 * hpm() }); e.hp *= 1.3; if (e.maxhp) e.maxhp *= 1.3; /* (its gun is armoured; a bunker's goes at the first hit) */ world.enemies.push(e); } else world.enemies.push(G(q.t, q.x, y, tankStats({ road: false, hd: PI / 2, v: 0, summit: true }))); } /* (a company waiting on a summit) */
  for (const o of P.land3.depots || []) { /* a hidden depot (place.js): its lorries stand still; all three wrecked, it pays */
    if (!o.crew) { const y = S.planY0 - o.y; if (y < wy - 30 || y > wy + 40) continue; o.crew = []; for (const q of o.men) { const qy = S.planY0 - q.y; if (!placeOK(q.x, qy, 2)) continue; if (q.t === 'flak') makeFlak(q.x, qy); else { const e = G('truck', q.x, qy, { road: false, hd: PI / 2, v: 0, depot: true }); world.enemies.push(e); o.crew.push(e); } } }
    else if (!o.paid && o.crew.length && o.crew.every(e => e.dead)) { o.paid = true; const x = o.x, y = S.planY0 - o.y + world.scroll; if (y > 0 && y < H) { dropMedals(x, y, 6); world.items.push(mkItem('W', x, y - 14)); addScore(3000); label(x, y - 20, 'DEPOT 3000'); checkExtend(); B.depots = (B.depots | 0) + 1; } } }
}
/* level 4's coast wall (wall.js): a dozen guns on one screen, so each takes longer to load than elsewhere (WALL_LOAD times); a casemate's long gun sits in a slit and reaches only so far to either side */
const WALL_LOAD = 2.2;
for (const k of ['bunker', 'flak']) { const real = ENT[k].update; ENT[k].update = function (e) { const cd = e.cd, r = real.apply(this, arguments); if (e.wall && e.cd > cd + 20) e.cd = Math.round(e.cd * WALL_LOAD); if (e.cas) e.ga = clamp(e.ga, PI / 2 - 0.85, PI / 2 + 0.85); return r; }; }
/* a viaduct shot down (its number in the plan) */
B.spanDown = i => bridgeDown.has('via' + i);
/* the in-game UI (hud.js): the game's pixel font and its two icons, and all the HUD, the messages and the screens over the game show, read from the
   game's state as drawHUDBody, drawBossBar and renderMain read it. A boss's name is worked out by drawBossBar's own line, cut from its source */
B.logo = () => ({ font: LOGO_FONT, kanji: KANJI, version: VERSION.split('.').slice(0, 3).join('.') }); /* (the title screen's letters: title3d.js) */
B.uiArt = () => ({ font: FONT, life: SPR.life, nova: SPR.novaIcon });
let bossName = () => '';
try {
  const src = drawBossBar.toString(), a = src.indexOf('const nm = '), b = src.indexOf('if (nm)', a);
  if (a < 0 || b < 0) throw new Error('drawBossBar has changed: the name is not found');
  bossName = eval('(function (big) { ' + src.slice(a, b) + ' return nm; })');
} catch (err) { B.warn.push('boss name: ' + err.message); }
const ids = new WeakMap(); let idN = 0;
const idOf = o => { if (!ids.has(o)) ids.set(o, ++idN); return ids.get(o); };
/* after level 6, its score card and the summary: the first loop leads into the second, as the Campaign does (its endEnigmaLevel; the wide world, a demo there, stops after level 6): level 1 again, one loop
   harder, with score, lives and weapon. The second loop ends the game: it would go to its title, which this page does not have (it flew on into a new run at once). So the run ends here,
   on a screen of its own (won: hud.js) that waits for the player as GAME OVER does. (A Daily Sortie is one level: as before) */
let won = false;
{ const real = endEnigmaLevel; endEnigmaLevel = function () {
  if (!run.sortie || run.sortie.daily || run.survival || ENIGMA_NEXT[run.sortie.level - 1]) return real.apply(this, arguments);
  if (!(run.loops > 0)) {
    const keep = {}, p = player, pw = p && { wpn: p.wpn, lvl: p.lvl, sup: p.sup || 0, supT: p.supT || 0, drones: p.drones }; for (const k of ['score', 'lives', 'bombs', 'conts', 'nextExtend', 'extendsGot', 'medalLv', 'medalMul', 'frames', 'ranked', 'start']) keep[k] = run[k];
    app.congrats = null; carrierFlyNext = true; VF.level = 1; vfSetup(); startEnigma(1, run.ranked, 1); world.rkOrb = 0; Object.assign(run, keep); if (player && pw) Object.assign(player, pw); run.camp = newCamp(); run.camp.credits0 = app.credits; return;
  }
  stopMusic(); cutSfx(); app.flyby = null; app.results = null; won = true; app.state = 'over'; app.overT = 0; }; }
let clearedAt = -1; { const real = clearBanner; clearBanner = function () { clearedAt = gf; return real.apply(this, arguments); }; }
B.ui = () => {
  const p = player, w = p && (WPN[p.wpn] || WPN.S), sum = (e, k) => e.parts ? e.parts.reduce((n, q) => n + (e.cl && q.k === 'wing' ? 0 : Math.max(0, q[k] || 0)), 0) : Math.max(0, e[k] || 0);
  const big = app.state === 'over' ? null : world.enemies.find(e => e.big && !e.dying && !e.barHide && (e.y > -20 || e.type === 'boss'));
  if (app.medalPop > 0) app.medalPop--; /* (the game counts these two down where it draws them) */
  if (app.roll && app.roll.t < 30) app.roll.t++;
  return {
    gf, state: app.state, score: run.score, lives: run.lives, bombs: run.bombs, stage: stageLabel(run.stage), player: !!p,
    medals: run.stats ? run.stats.medals : 0, artifact: !!(run.stats && run.stats.artifact), medalT: run.medalT, medalWin: MEDAL_WIN, medalMul: run.medalMul, medalPop: app.medalPop || 0, roll: app.roll && app.roll.t < 30 ? app.roll : null,
    wpn: w ? { name: w.name, hud: w.hud, lvl: p.lvl, sup: p.sup || 0, supT: p.supT === undefined ? SUP_TIME : p.supT, supMax: SUP_MAX, supTime: SUP_TIME } : null,
    boss: big ? { ref: idOf(big), boss: big.type === 'boss', name: bossName(big), hp: sum(big, 'hp'), mx: sum(big, 'maxhp'), ar: sum(big, 'armor'), am: sum(big, 'armorMax') } : null,
    /* (no words over the action, the owner's wish: the game's messages are not handed out; of what is won only the number. But for three, by the owner's wish too: WARNING before a boss (warn: the steps it still has), STAGE and its number, without the
       level's name, as a level begins (begin: the same), and STAGE CLEAR from the boss's end until the score screen, whose title it becomes (clear: the steps since)) */
    warn: app.msg && app.msg.a === 'WARNING' ? app.msg.t : 0, begin: app.msg && /^(LEVEL|STAGE) \d/.test(app.msg.a) && !(app.resumeT > 0) ? app.msg.t : 0,
    clear: clearedAt >= 0 && gf - clearedAt < 300 && !app.results && !app.congrats && !app.fade ? gf - clearedAt + 1 : 0,
    cine: fin ? fin.t : fm ? fm.t : ng && ng.high && ng.high.st === 'film' ? ng.high.t : 0, cineOver: fin ? fin.t >= FIN.banner : !!fm && fm.k === 'end' && fm.t >= COL.end.banner, /* (a film shot: no figures, two dark bars; cineOver: the menu's button is back) */
    chain: app.chainBan ? { id: idOf(app.chainBan), n: app.chainBan.n, rec: app.chainBan.rec } : null,
    labels: world.parts.filter(q => q.kind === 'label' && /\d/.test(q.text)).map(q => ({ x: q.x, y: q.y, s: String(q.text).replace(/[^\d]*?(\+?\d[\d,.]*).*/, '$1'), life: q.life })),
    resumeT: app.resumeT || 0, cont: app.cont, contsLeft: maxCont() - run.conts, contsUsed: run.camp ? Math.max(0, app.credits - run.camp.credits0) : 0,
    results: app.results, congrats: app.congrats, next: !run.sortie || run.sortie.daily ? '' : run.loops > 0 ? 'END' : stageLabel(run.stage + 1), camp: run.camp, overT: app.overT, won: won && app.state === 'over', leaving: !!(app.flyby && app.flyby.rt >= 0),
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
  const sc = world.scroll, near = wy => wy + sc > LAND.top && wy + sc < H + 30, men = [];
  for (const e of world.enemies) { if (e.type !== 'troop' || e.dead || !near(e.wy)) continue;
    const g = e.post, at = g ? Math.atan2(g.wy - e.wy, g.wx - e.wx) : e.hd || 0;
    men.push({ id: manId(e), x: e.x, wy: e.wy, h: at, k: e.flag ? 'flag' : e.cvm ? e.cvm.st === 'aim' ? 'aim' : 'dash' : g ? 'gun' : e.spray ? 'hose' : e.scared > 0 ? 'run' : e.march ? 'march' : e.idle > 0 ? 'idle' : 'walk', crate: !!e.carry, cd: g ? g.cd || 0 : 0 }); }
  if (la && la.st !== 'over') for (const f of la.foes) if (near(f.wy) && f.k !== 'dead') men.push({ id: manId(f), x: f.x, wy: f.wy, h: f.h, k: f.k === 'post' ? 'fire' : f.k === 'come' ? 'march' : f.k, crate: false, cd: 0 }); /* (the men of the Landing's trench and of the far bank) */
  return { men, thrown: world.parts.filter(q => q.kind === 'thrown').map(q => ({ id: manId(q), x: q.wx, wy: q.wy, z: q.z, a: q.life * 0.4 })),
    chutes: chutes.filter(c => c.t >= 0).map(c => ({ id: manId(c), x: c.x, wy: c.y - sc, f: Math.min(1, c.t / c.life), t: c.t, ph: c.ph, torn: !!c.falling })),
    dead: [...world.decals.filter(d => d.kind === 'body' && near(d.wy)).slice(-60).map(d => ({ id: manId(d), x: d.wx, wy: d.wy, a: d.rot * PI / 2 + (d.flip ? 0.5 : -0.3), pv: d.pv })), ...(la && la.st !== 'over' ? la.foes.filter(f => f.k === 'dead' && near(f.wy)).map(f => ({ id: manId(f), x: f.x, wy: f.wy, a: f.id * 1.7, pv: f.id % 3 })) : [])] };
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
B.shake = () => feel.shake * shakeK(); /* (how hard the picture shakes now, as in Settings) */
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
    rb: B.rebirth(),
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
B.plan = () => { const S = run.sortie; if (S && (S.gen || S.isles)) sortiePlan(S); /* (built now if it is not yet: level 1 begins at sea, where the game does not need it, and the new land then never came) */ return S && S.plan ? { plan: S.plan, planY0: S.planY0 } : null; };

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
      if (e.type === 'troop' || e.lg || e.type === 'gwthing') continue; /* (the soldiers are models: B.troops; the cliff guns: landing3d.js) */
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
      const blind = e.type === 'bunker' && e.ga === undefined; if (blind) e.ga = PI / 2; /* (just placed: the game has not turned its gun yet) */
      const hid = boss && e.kind === 'ship' ? e.parts.filter(p => (p.k === 'main' || p.k === 'aa') && !p.off) : [];
      for (const p of hid) p.off = true;
      try { if (boss) { if (!MODELLED.has(e.kind) || e.kind === 'ship') drawBoss(e); /* (every other modelled boss is a model whole: no art) */ } else if (!RAVENS.has(e.type) && e.type !== 'wing' && !SMALLS.has(e.type)) drawEnemy(e); /* (the Ravens' prototypes, the Shadow Wing and the small flyers are models whole too) */ } catch (err) { if (B.warn.length < 20) B.warn.push(e.type + ': ' + err.message); }
      for (const p of hid) p.off = false; if (blind) delete e.ga;
      A.restore();
      out.push({ id: e.__fv, type: e.type, cover: e.type === 'camo' ? { k: e.cv, warn: !!e.warn } : null, rpg: !!e.rpg, x: e.x, y: e.y, wy: e.wy !== undefined && Math.abs(e.y - e.wy - Math.floor(world.scroll)) < 0.01 ? e.wy : e.y - world.scroll /* (the game keeps what stands on the ground on whole pixels of the screen; drawn there it would hop against the ground, which glides) */, sx, sy, s, boss, ground: !!e.ground, surface: !!e.surface, air: boss ? !!e.air && e.phase !== 'parked' && e.phase !== 'spool' : !e.ground && !e.surface, dying: !!e.dying, hw: e.hw, hh: e.hh, hd, onCv: e.type === 'cgun' ? 'gun' : e.type === 'cparked' || e.type === 'cfighter' ? 'deck' : null, cvAir: e.type === 'cfighter' ? e.air || 0 : 0, rise: e.rise || 0, dam: !!e.dam, ga: e.ga || 0, cd: e.cd || 0, hit: e.hit || 0, plane: planeOf(e), h: headOf(e), arc: !!e.arc, bank: e.bank || 0, k: e.k || 1, crash: e.crash ? (e.ct || 0) : -1, tank: tankOf(e), hunt: e.hunt ? e.hunt.aim : e.cty && e.cty.aim > 0 ? e.cty.aim : -1, car: carOf(e), up: !!e.up, ang: e.ang || 0, hdT: e.hd || 0, ta: e.ta === undefined ? e.hd || 0 : e.ta, moving: !!e.moving, turDead: !!e.turDead, rv: RVS.has(e.type) ? e.type : null, kind: boss ? e.kind : null, fort: boss && e.kind === 'fortress' ? fortOf(e) : null, rail: boss && e.kind === 'railgun' ? railOf(e) : null, cas: boss && e.kind === 'castle' ? castleOf(e) : null, wolf: boss && e.kind === 'train' ? wolfOf(e) : null, sky: boss && e.kind === 'skyfort' ? skyOf(e) : null, esc: e.escape || 0, raven: RAVENS.has(e.type) ? ravenOf(e) : null, wing: e.type === 'wing' ? wingOf(e) : null, small: SMALLS.has(e.type) ? { h: e.type === 'pod' || e.type === 'flare' ? PI / 2 : e.h, ft: e.ft || 0 } : null, yard: e.type === 'cgate' ? 'gate'  : e.type === 'bldg' && HOUSES.has(e.bk) ? e.works || e.bk : null, lit: e.type === 'flare' && !e.dead && e.r > 1 ? [e.r, e.caught > 0] : null, bp: model ? e.parts.filter(p => e.kind !== 'ship' || p.k === 'main' || p.k === 'aa').map(p => ({ k: p.mortar ? 'mortar' : p.k, x: p.box !== undefined ? p.box : p.bx === undefined ? p.ox : p.bx, y: p.boy !== undefined ? p.boy : p.by === undefined ? p.oy : p.by, a: p.ang || 0, dead: !!p.dead, hit: p.hit > 0, off: !!p.off })) : null, core: boss && e.kind === 'ship' ? coreOf(e) : null, side: boss && e.lv ? { sd: e.lv.sd, out: e.lv.out, rec: e.lv.rec, roll: e.lv.roll } : null, K: boss && e.lv ? e.lv.K : 1, men: boss && e.kind === 'ship' && e.crew ? e.crew.map(c => [c.ox, c.oy]) : null, boat: BOATS.has(e.type) ? e.type : null, bh: (e.rv || e.sail) && e.hd !== undefined ? e.hd : PI / 2, dv: e.dive ? { a: e.dive.a, p: e.dive.p, r: e.dive.r, g: e.dive.g } : null, z: planeOf(e) || e.type === 'wing' ? heightOf(e) : 0, evade: e.liftV || 0, tb: e.tb || 0, st: e.st || '', stT: e.stT || 0, mother: !!e.mother, def: e.cas ? 'casemate' : e.wall && e.type === 'fuel' ? 'store' : defOf(e), gas: e.gas ? e.gas.slice() : null, rc: e.rc ? (Array.isArray(e.rc) ? e.rc.slice() : e.rc) : 0, rot: e.rot || 0, ba: e.ba === undefined ? PI / 2 : e.ba, off: !!(e.off && e.off > 60), empty: !!e.empty, rocket: !!e.rocket });
    }
  } finally { ctx = keep; W = keepW; }
  const pro = proOut(); if (pro) out.push(pro); return out;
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
      else if (s.sl && !s.drone) { const k = scatClass(s.sl, s.rk); mine.push(['dart', s.x, s.y, s.a, k.body === WPN.S.ramp[2] || s.sl < 2 ? 2.6 : 3 + (s.sl > 4 ? 1.4 : 0), k.len + 1, { lv: s.sl, wing: s.rk > 0.6, t: s.t || 0, tail: k.tl + 2 }]); }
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
  /* the great laser: from the nose to beyond the picture's edge (the leaning camera sees further than the game's screen), or to where it meets the boss's */
  const L = beam && player && !player.dead ? { x: player.x, y0: player.y - 18, y1: Math.round(beam.clashY ?? -90), met: beam.clashY !== undefined, w: beam.w * (0.6 + 0.4 * beam.t / beam.max), f: beam.t / beam.max, gf } : null;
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
  /* the flash at the nose: the weapon, its level, frames since the last shot (the Arc burns on as long as its rope is out) */
  const muz = player && !player.dead && !player.out && gf - firedAt >= 0 && gf - firedAt < (player.wpn === 'A' ? 12 : 5) && !beam ? { x: player.x, y: player.y, w: player.wpn, lv: wl(player), t: player.wpn === 'A' ? 0 : gf - firedAt } : null;
  return { mine, foe, beam: L, arcs: arcLines(), items, beams, gf, muz };
};
/* the Arc's strands, this frame's: { pts, w, hit, sup, link, edge } (the 3D page draws the lightning along them: bolts3d.js) */
const arcLines = () => { const f = Math.max(...arcs.map(a => a.f)); return arcs.filter(a => a.f === f && a.pts.length > 1); };
/* the Seekers in the air, for their trails (ph: one side's curl the other way round) */
B.seekers = () => world.shots.filter(s => s.k === 'h' && !s.dead).map(s => ({ x: s.x, y: s.y, a: Math.atan2(s.vy, s.vx), lv: s.lv || 1, t: s.t || 0, ph: s.ph3 === undefined ? (s.ph3 = s.vx < 0 ? Math.PI : 0) : s.ph3 }));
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
const fortOf = e => { const c = e.parts.find(p => p.k === 'core'), o = e.co; return { up: o ? o.up || 0 : 0, pitch: o ? o.pitch || 0 : 0, dip: o && o.st === 'land' ? o.t : -1, vent: !!o && o.st === 'down', die: o && e.dying ? o.die || 0 : -1, blown: !!o && !!o.blown, hp: c.dead ? 0 : c.hp / c.maxhp, last: !!e.last, qa: e.last && run.sortie ? dirIdx(c.ang) * TAU / 16 : null }; };
/* the Night Hammer beyond its guns: how much of its core is left; how far it has wound up a shot (heat, 0 to 1; blow: the great one, "Hammer Blow"), its lock-on's frames (-1: none), its
   searchlights' pools on the screen: [x, y, has it caught the ship], null while off (the game lights them one after the other as the fight starts) */
const railOf = e => { const c = e.parts.find(p => p.k === 'core'); return { hp: c.dead ? 0 : c.hp / c.maxhp, raise: e.nh ? e.nh.raise : 0, blown: !!(e.nh && e.nh.blown), heat: c.dead ? 0 : e.nh && (e.nh.st !== 'run' && e.nh.st !== 'low' || ng && ng.shell && ng.shell.near && !e.hb && !(e.chargeT > 0)) ? e.nh.heat : e.hb ? Math.min(1, e.hb.t / 120) : e.chargeT > 0 ? 1 - e.chargeT / 75 : 0, blow: !!e.hb, lock: e.lock ? e.lock.t : -1,
  spots: e.parts.filter(p => p.k === 'light').map(p => p.dead || e.dying || e.nh && e.nh.st !== 'run' && e.nh.st !== 'low' || p.sx === undefined || e.lightT === undefined || e.lightT <= (p.ox < 0 ? 1 : 25) ? null : [p.sx, p.sy - world.scroll, p.caught > 0]) }; };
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
  return { on: !!t.on, dead: !!t.dead, white: !!t.flip, ready: !!t.ready, core, hp: c.dead ? 0 : c.hp / c.maxhp, cd: c.cd, pack: t.pack ? [t.pack.t, t.pack.n] : null, av: !!t.av, ...(e.gw ? { white: !!t.white, st: t.cars.map(c => c.st === 'on' && !t.hidden), shut: !!t.shut, ram: t.ram === 1 || t.ram === 2 } : null), cars: e.gw ? B.wolfCars(e, t) : vcs.map(v => { const P = yardPose(t, t.y + v); return [P.x - e.x, t.y + v - e.y, P.a + (t.flip ? PI : 0)]; }),
    guns: e.parts.flatMap((p, i) => { if (p.tr !== ti || p.k === 'core') return []; const n = vcs.reduce((b, o, j) => Math.abs(o - p.ly) < Math.abs(vcs[b] - p.ly) ? j : b, 0); return [{ at: i, car: n, x: f * p.lx, z: f * (p.ly - vcs[n]) }]; }) }; };
const wolfOf = e => e.trains ? e.trains.map((t, i) => wolfTrain(e, t, i)) : [];
/* the Ravens' prototypes: which hull (moth: The Moth), where (pad, fly: past from behind, duel), its phase, its engines (flare: 0 to 1 through a lunge; blink: just before it),
   mouth: 0 to 1 as it winds up its nose's salvo or a rocket and just after, by the game's own clock; how much of it is left, whether it is breaking off, the frames of its fall; the dust: 0 at rest, up to 1 as the rings warn, 2 while they spray. The dust itself: [x, world y, age], and how long a puff lasts */
/* the Shadow Wing: which of its six ships; whether it is still coming in or leaves; what it winds up (tell: 0 to 1, the guns that will fire and their colour) or fires; which guns fired in the last frames (kicks: [the
   muzzle, frames ago]); where the ship is, seen from it; how long it has been dying */
const wingOf = e => { const v = e.v === undefined ? 0 : e.v, V = WING_V[v], name = V.seq[e.si || 0], t = player && !player.dead ? player : { x: e.x, y: e.y + 100 }; if (e.__k) e.__k = e.__k.filter(k => gf - k[1] < 14);
  return { v, mt: e.mt || 0, y: e.y, leave: !!e.leaving, name, fire: e.ph === 2, st: e.st || 0, tell: e.ph === 1 ? Math.min(1, e.st / WING_TELL[name]) : 0, col: WING_COL[name], at: e.ph === 1 ? wingGuns(V, name).map(String) : [], kicks: (e.__k || []).map(k => [k[0], gf - k[1]]), aim: Math.atan2(t.y - e.y - 1, t.x - e.x), hp: Math.max(0, e.hp / e.maxhp), die: e.dying ? 90 - e.dying : -1 }; };
/* in the air the Shadow Wing is WING_K times its art's size, for it flies high; falling it shrinks to WING_G times, and lies there at that size (main.js, swingFrame). What can be hit and where its guns stand grow with it; its aimed shots still aim at the ship */
const WING_K = B.WING_K = 1.75, WING_G = B.WING_G = 1.5, WING_AIMED = new Set(['burst', 'fan', 'triple']);
{ const real = wingShot; wingShot = function (e, m, a, ...rest) {
  (e.__k || (e.__k = [])).push([String(m), gf]); const q = [50 + (m[0] - 50) * WING_K, 20 + (m[1] - 20) * WING_K];
  if (e.v !== undefined && WING_AIMED.has(WING_V[e.v].seq[e.si])) a += angDiff(aim(e.x + m[0] - 50, e.y + m[1] - 20), aim(e.x + q[0] - 50, e.y + q[1] - 20)); return real.call(this, e, q, a, ...rest); }; }
{ const real = ENT.wing.update; ENT.wing.update = function (e) { const V = WING_V[e.v || 0], k = e.dying ? WING_G : WING_K; e.hw = V.hw * k; e.hh = V.hh * k; const D = world.decals, was = D[0], r = real.apply(this, arguments); if (e.dead && D[0] !== was && D[0].kind === 'crater') D[0].r *= WING_G; /* (and its crater with it) */ return r; }; }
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
/* on the new land the Prototype has fallen with the tower of level 4 (PRO): no flyby before level 5's boss, no duel in level 6, and no fight over the castle's yard in the second loop (a mid-level duel of the Daily Sortie stays) */
{ const fly = spawnProtoFly, duel = spawnProtoDuel, yard = castleAerial, gone = () => !!(B.land3 && run && !run.loops && !(run.sortie && run.sortie.daily)); /* (the second loop's level 4 is another, without the climb, and a Daily Sortie is a single level: the Prototype still flies there) */
  spawnProtoFly = function () { if (!gone()) fly.apply(this, arguments); }; spawnProtoDuel = function (done, mid) { if (!gone() || mid) return duel.apply(this, arguments); if (done) done(); }; castleAerial = function (e) { if (towOn()) e.aerialT0 = gf; else yard.apply(this, arguments); }; }
B.snowy = () => !!(run.sortie && run.sortie.climate === 'winter');
B.wolf = () => { const e = { x: W / 2, y: H / 2, parts: [] }, e0 = { x: W / 2, y: H / 2, maxhp: 1, parts: BOSS.train.parts.map(p => Object.assign({ maxhp: p.hp }, p)) }; e.parts = e0.parts; yardInit(e); e.trains.forEach((t, i) => { t.on = true; t.x = W / 2 + (i ? 22 : -22); t.y = H / 2 + 73; });
  return { id: -1, kind: 'train', x: e.x, wy: 0, hd: 0, wolf: wolfOf(e), bp: e.parts.map(p => ({ k: p.mortar ? 'mortar' : p.k, x: 0, y: 0, a: PI / 2, dead: false, hit: false, off: false })) }; };
/* Ravenhold beyond its guns: where its gate is (gate: world y), its tower (t: where its top stands, seen from the keep's middle; th: how much of it stands, 1 to 0), whether the core's armour is open, the
   Raven's Wheel (its frames, the way it turns, where its arms point), the crows that circle, the core's spiral */
const HOUSES = new Set(['barracks', 'rbarracks', 'chapel', 'armoury', 'rarmoury']); let crowsOf = [];
const castleOf = e => { const c = e.parts.find(p => p.k === 'core'), W2 = e.wheel; if (W2) crowsOf = W2.crows; crowsOf = crowsOf.filter(b => b.y > -30 && b.y < H + 30 && b.x > -30 && b.x < W + 30);
  return { up: !!e.cl, tower: !!(run.sortie && run.sortie.forest3), gate: e.gateWy, t: keepTop(e), th: (e.towerH === undefined ? 70 : e.towerH) / 70, hp: c.dead ? 0 : c.hp / c.maxhp, open: !!e.open || e.parts.filter(p => p.k !== 'core' && !p.dead).length <= 4, wheel: W2 ? [W2.t, W2.dir, W2.a] : null, spin: e.spin || 0, awake: !!e.halt, ruin: !!(run.sortie && run.sortie.autumn) || castleRuinOn(), crows: crowsOf.map(b => [b.x, b.y - world.scroll, b.ph]) }; };
B.trackX = (side, wy) => castleTrackX(side, wy);
B.castle = () => ({ id: -1, kind: 'castle', hd: 0, x: W / 2, wy: -1120, cas: { tower: !!(run.sortie && run.sortie.forest3), gate: 0, t: [0, -47], th: 1, hp: 1, open: false, wheel: null, spin: 0, awake: true, ruin: false, crows: [] }, bp: BOSS.castle.parts.map(p => ({ k: p.k, x: p.tw ? p.tw[0] : p.ox, y: p.tw ? p.tw[1] - 47 : p.oy, a: PI / 2, dead: false, hit: false, off: false })) });
/* the same for the showroom, from the game's table: nothing of the running game is touched */
B.ship = () => ({ id: -1, kind: 'ship', hd: 0, x: W / 2, wy: 0, dying: false, men: [[0, 0]], core: { dead: false, armored: true, hit: false }, bp: BOSS.ship.parts.map(p => ({ k: p.k, x: p.ox, y: p.oy, a: PI / 2, dead: false, hit: false, off: p.k === 'core' })) });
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
  for (const h of [ch && ch.charge, coGun()]) if (h && h.aim > 0) { const f = 1 - h.aim / CHASE.aimT, c = Math.cos(h.ang), s = Math.sin(h.ang); for (const l of [-6, 0, 6]) { const ox = h.px + c * 38 - s * l, oy = h.py + s * 38 + c * l, dot = (r, col) => { A.fillStyle = col; A.beginPath(); A.arc(ox, oy, r, 0, TAU); A.fill(); }; A.fillStyle = (gf >> 1) & 1 ? '#ff5a3a' : '#ffd08a'; for (let d = 6; d < 300; d += 5) A.fillRect(Math.round(ox + c * d) - 1, Math.round(oy + s * d) - 1, 2, 2); A.globalAlpha = 0.35 + 0.3 * f; dot(3 + f * 3, '#ff6a1a'); A.globalAlpha = 1; dot(1 + f * 2, f > 0.7 && (gf & 2) ? '#ffffff' : '#ffd060'); } } /* (level 2's hunt: the same three lines) */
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
/* the carrier sails alone: no ship or submarine is put into the sea near it, neither by its own scene nor by the level, until it has fallen behind */
CV.SCENE = CV.SCENE.filter(q => q[1] !== 'pt');
{ const real = placeOK; placeOK = function (wx, wy, r) { const C = world.carrier; return !(C && !C.gone) && real.apply(this, arguments); }; }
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
  if (gf < sailAt || la && la.boats.some(b => b.k === 'go')) return; /* (no formation into the landing's boats) */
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
  lock: 64, gunR: 0.045, aimT: 36, again: 62, fan: 0.15, fast: 1.45, hit: 10, dent: 0.12, leap: { before: 5, warn: 110, aim: 64, air: 66, up: 58, lead: 34, r: 30 } }; /* (leap: before: how far ahead of the boss's place on the map it comes; the rest is its jump in the fight, COL) */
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
/* before the last fight: the ground shakes, WARNING, and then it comes, in a film shot of its own (COL, below): over a dune, through the air above the ship, down in front of it. Where it comes down the fight begins */
function leapStart() { lp = { k: 'warn', t: 0 }; world.waveCd = world.groundCd = 99; fadeMusicOut(1.6); showMsg('WARNING', BOSS.fortress.warn, COL.rumble - 10); sfx('warn'); haptic('warn'); }
function leapTick() {
  const p = player; if (lp.k !== 'warn') return; const t = ++lp.t; world.waveCd = world.groundCd = 99; feel.shake = Math.max(feel.shake, 0.6 + 3 * Math.min(1, t / COL.rumble)); if (t % 18 === 0 && !muted && actx) tone(52 + t * 0.2, 0.3, 'sawtooth', 0.05, 38);
  if (t >= COL.rumble && p && !p.dead && !(p.fly > 0)) { lp.k = 'film'; filmStart('leap'); }
}
const hitShip = B.hitShip = why => { if (player && !player.dead && !player.inv) { if (ch) ch.hurt++; die(why); return true; } return false; };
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
  if (lp) { leapTick(); return; } if (!ch && !lpDone && B.auto && S.bossAt != null && player && !player.dead && !world.enc) { const at = (S.bossAt + Math.ceil(XH / CH) + world.stageBaseP) * CH - 114 - CHASE.leap.before; if (world.scroll >= at) { lpDone = true; leapStart(); return; } }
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
B.leap = () => { const e = colossusNow(), o = e && !e.dying && e.co; return o && (o.st === 'warn' || o.st === 'air') ? { leap: true, boss: true, k: o.st, t: o.t, dir: o.dir, tx: o.tx, wy: o.wy, y: e.y, x: e.x, up: o.up || 0 } : null; }; /* (its jump in the fight: the lane, chase3d.js) */
B.rumble = () => lp && lp.k === 'warn' ? lp.t : 0;
B.chase = () => ch && ({ t: ch.t, open: ch.open, how: ch.how, n: ch.n, hurt: ch.hurt, lured: ch.lured, box: ch.box, gate: ch.gate, guns: ch.guns, tanks: ch.tanks, seek: CHASE.seek, lock: CHASE.lock, warn: CHASE.warn, r: CHASE.r, hw: CHASE.hw, shell: ch.shell && { ...ch.shell }, charge: ch.charge && { ...ch.charge },
  shots: ch.shots.map(s => ({ x: s.x + s.dx * s.d * s.t / s.n, wy: s.wy + s.dy * s.d * s.t / s.n, a: s.a, end: s.t === s.n - 1 })) });

/* The Landing (this page only, level 1 on its new land: coast.js; drawn by landing3d.js). The Allies' first boats overtake the ship out at sea, sail along with it until the coast is in sight, and run for the one beach where the cliffs open; two heavy guns in the chalk on either
   side of the gap fire flat over the water. A gun turns, its lane is marked, then the shell comes along exactly that lane: whatever is in it, boat or ship, is lost. Two ways to silence one: shoot the gun itself, quick, but
   from inside its field of fire; or the cracked chalk above it, slower and off to the side of it, which brings the cliff down on the gun and all that stands below. Every boat that lands pays. With the guns gone the big craft
   bring tanks, and the men storm the trench. Then the battle (BATTLE), fought across the first river behind the beach (coast.js, D.duel): the Allies' tanks line the near bank, the enemy's come down the road and line the far one. It cannot be lost and
   cannot stop; what the ship shoots decides how soon it is won and how many of the Allies' tanks live to see it. They cheer, form their column and cross the bridge, and then a shadow passes over them: the Shadow Wing takes the tanks one by one, each marked
   before it is struck; hit hard enough meanwhile it misses, and that tank is saved: three at most (LAND.save), and never the last one. Then its own fight begins.
   The states: sea, run, won (the storm), meet (the enemy's tanks come), duel, joy, shade, hunt, after; over: flown past */
/* fleet: how far below the screen's top edge, less its height, the guns may be when the first six boats set out (by then the island has left the screen), go: where the guns are when they break for the beach;
   deck: where a big craft's tanks stand (across, along; the bow is -), by how many it carries: what is seen on it is what drives off (landing3d.js) */
const LAND = { fleet: 795, go: -40, deck: { 1: [[0, -8]], 2: [[-10, -3], [10, -3]], 3: [[-10, -17], [10, -17], [0, 10]], 4: [[-10, -17], [10, -17], [-10, 10], [10, 10]] }, boat: 0.95, hw: 11, turn: 70, lock: 58, rest: 84, fly: 12, gun: 46, chalk: 74, slow: 0.2, limit: 2300, waves: 6, top: -130, /* (no man is taken away below this: the view reaches some 100 px beyond the flat game's top edge) */ pay: { boat: 300, gun: 2500, cliff: 6000, tank: 500, man: 50, save: 3000 }, save: 3, mark: 54, bomb: 17, flinch: 36, aim: 17 };
let la = null, laN = 0;
const lyOf = y => run.sortie.planY0 - y, laEase = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const laOut = g => !!g.out, laLive = () => la && la.guns.some(g => !g.out);
{ const real = encHeld; encHeld = function (k) { return real.apply(this, arguments) || (!!la && !['sea', 'after', 'over'].includes(la.st)); }; }
/* No two craft ever overlap. Each has a lane of its own from the sea to the beach: the big ones the two on either side of the gap, the small ones the rest (LANE: from the middle of the gap), clear of the wrecks on the beach. A small one that
   is empty backs out to sea again, and only then is its lane free for the next. Whatever pushes a boat about (the swell, an enemy's hull in its way), it takes no step that would bring it into another (laStep) */
const LANE = { small: [1, -66, 68, -84, 86, -102, 104, -120, 122, -138, 140], big: [-32, 34], sink: 190 };
const laHull = b => b.big ? [23.2, 48, 41] : [7.6, 24.5, 18]; /* (half its width, how far it reaches to the bow with the ramp down, to the stern) */
const laAfloat = b => b.k !== 'sunk' || b.t < LANE.sink;
/* would a at x, wy, turned by h, touch b? (both as upright boxes round the turned hull, a little to spare) */
function laTouch(a, x, wy, h, b) { const [w, f, r] = laHull(a), [W2, F2, R2] = laHull(b), t = Math.abs(Math.sin(h)), u = Math.abs(Math.sin(b.h)); return Math.abs(x - b.x) < w + W2 + t * f + u * F2 + 0.3 && wy - f - t * w < b.wy + R2 + u * W2 + 1 && b.wy - F2 - u * W2 < wy + r + t * w + 1; }
const laFree = (b, x, wy, h) => !la.boats.some(o => o !== b && laAfloat(o) && laTouch(b, x, wy, h, o));
function laStep(b, x, wy, h) { for (const [X, Y, A] of [[x, wy, h], [b.x, wy, h], [x, wy, b.h], [b.x, wy, b.h], [x, b.wy, b.h]]) if (laFree(b, X, Y, A)) { b.x = X; b.wy = Y; b.h = A; return; } }
const laLanes = () => { const m = la.D.shore.mx; return LANE.small.map(d => m + d).filter(x => x > 16 && x < W - 16 && !la.D.wrecks.some(q => Math.abs(q.x - x) < 21)); };
function laBoat(x, big, late = 0) { const D = la.D, to = lyOf(D.shore.sY[clamp(Math.round(x), 0, W - 1)]) + 7, b = { id: 'lc' + (++laN), x, tx: x, wy: H + 50 + late - world.scroll, to, big: !!big, k: 'go', t: 0, h: 0, v: big ? 1.15 : LAND.boat * rnd(0.96, 1.05), load: big || 6, full: big || 6 };
  while (!laFree(b, b.x, b.wy, 0)) b.wy += 12; la.boats.push(b); return b; }
/* a wave wants three places on the beach; each boat takes the free lane nearest to its own, or waits for one */
function laWave() { const m = la.D.shore.mx, n = la.wave++; la.due.push(...[[-66, 1, 68], [-102, -84, 86], [-66, 1, 104], [-120, -84, 68], [1, 86, 122], [-102, 1, 104]][n % 6].map((d, i) => ({ x: m + d, late: i * 24 }))); return laDue(); }
function laDue() { const out = []; la.due = la.due.filter(q => { const L = laLanes().filter(x => !la.boats.some(b => !b.big && laAfloat(b) && b.tx === x)).sort((a, b) => Math.abs(a - q.x) - Math.abs(b - q.x)); if (!L.length) return true; out.push(laBoat(L[0], 0, q.late)); return false; }); return out; }
/* the first two waves, in two lines, abreast of the ship */
function laFleet() { [0, 1].forEach(r => laWave().forEach((b, i) => { b.wy += r * 60; b.sail = H * 0.64 + r * 62 + (i === 1 ? -14 : 6); })); }
function laSink(b) { if (b.k !== 'back') la.lost++; b.k = 'sunk'; b.t = 0; const y = b.wy + world.scroll; boom(b.x, y, b.big ? 24 : 16, 'g'); B.events.push({ k: 'Lsink', x: b.x, wy: b.wy, big: b.big }); feel.shake = Math.max(feel.shake, 5); sfx('bigboom'); }
function laGunOut(g, cliff) {
  if (g.out) return; g.out = cliff ? 'cliff' : 'gun'; g.k = 'out'; g.t = 0; for (const e of [g.eg, g.ec]) if (e && !e.dead) { e.dead = true; }
  const [x, y] = seenG(g.x, g.wy), pay = cliff ? LAND.pay.cliff : LAND.pay.gun; addScore(pay); label(x, y - 10, '+' + pay); checkExtend(); sfx('bigboom'); haptic('big'); feel.shake = Math.max(feel.shake, cliff ? 20 : 11); dropMedals(clamp(x, 20, W - 20), y + 10, cliff ? 7 : 3);
  B.events.push({ k: cliff ? 'Lcliff' : 'Lgun', i: g.i, x: cliff ? (g.x + g.cx) / 2 : g.x, wy: g.wy }); boom(x, y, 24, 'g');
  if (cliff) for (const e of world.enemies) if (e.ground && !e.dead && !e.dying && e.type !== 'boss' && Math.abs(e.x - (g.x + g.cx) / 2) < 54 && e.y - (g.wy + world.scroll) > -30 && e.y - (g.wy + world.scroll) < 44) damage(e, 99); /* (everything under the cliff) */
}
function laGuns() {
  const w = la, sc = world.scroll, p = player;
  for (const g of w.guns) { if (w.st === 'sea' || w.st === 'over') break;
    const y = g.wy + sc; if (!g.eg && !g.out && y > -70) { /* the gun in its embrasure, low; the cracked chalk above and behind it */
      g.eg = G('crate', g.x, g.wy + 4, { war: true, lg: true, keep: true, hp: LAND.gun, maxhp: LAND.gun, hw: 12, hh: 9, score: 0, rad: 10 }); g.ec = G('crate', g.cx, g.cwy, { war: true, lg: true, keep: true, hp: LAND.chalk, maxhp: LAND.chalk, hw: 18, hh: 10, score: 0, rad: 6 }); world.enemies.push(g.eg, g.ec); }
    if (g.out || !g.eg) continue; for (const e of [g.eg, g.ec]) if (e.hp > 0 && (e.dead || !world.enemies.includes(e))) { e.dead = e.dying = false; if (!world.enemies.includes(e)) world.enemies.push(e); } /* (only the ship's fire silences them: nothing that drives past, no tidying up) */ if (g.ec.hp <= 0 || g.ec.dead || g.ec.dying) { laGunOut(g, true); continue; } if (g.eg.hp <= 0 || g.eg.dead || g.eg.dying) { laGunOut(g, false); continue; }
    const c = g.ec.hp / LAND.chalk, st = c < 0.34 ? 2 : c < 0.67 ? 1 : 0; if (st > g.crack) { g.crack = st; B.events.push({ k: 'Lcrack', i: g.i, st, x: g.cx, wy: g.cwy }); sfx('cannon'); feel.shake = Math.max(feel.shake, 4); }
    const [mx, my] = seenG(g.x + Math.cos(g.a) * 16, g.wy + 6 + Math.sin(g.a) * 16); g.mx = mx; g.my = my; g.t++;
    if (g.k === 'rest') { g.a += clamp(angDiff(g.a, PI / 2), -0.01, 0.01); if (g.t >= g.wait && y > 6 && y < H * 0.75) { const far = w.boats.filter(b => b.k === 'go' && b.wy + sc > my + 46 && b.wy + sc < H + 10 && !w.guns.some(q => q !== g && q.at === b)).sort((a, b) => a.wy - b.wy), ship = p && !p.dead && p.y > my + 50; g.at = g.n % 2 === 0 && ship || !far.length ? ship ? 'ship' : null : far[g.n % Math.min(2, far.length)]; if (g.at) { g.k = 'turn'; g.t = 0; g.n++; } } }
    else if (g.k === 'turn') { let tx, ty; if (g.at === 'ship') { if (!p || p.dead) { g.k = 'rest'; g.t = 0; continue; } tx = p.x; ty = p.y; } else { if (g.at.k !== 'go') { g.k = 'rest'; g.t = LAND.rest * 0.6; continue; } const lead = LAND.turn - g.t + LAND.lock + 10; [tx, ty] = seenG(g.at.x, Math.max(g.at.to, g.at.wy - g.at.v * lead)); }
      const to = clamp(Math.atan2(ty - my, tx - mx), 0.3, PI - 0.3); g.a += clamp(angDiff(g.a, to), -0.035, 0.035); g.L = clamp(Math.hypot(tx - mx, ty - my) + (g.at === 'ship' ? 46 : 16), 90, 560); if (g.t >= LAND.turn) { g.k = 'lock'; g.t = 0; if (!muted && actx) tone(520, 0.08, 'square', 0.03, 520); } }
    else if (g.k === 'lock') { if (!muted && actx && g.t > LAND.lock - 24 && g.t % 8 === 0) tone(760, 0.05, 'square', 0.03, 760); if (g.t >= LAND.lock) { g.k = 'fire'; g.t = 0; g.s = 0; B.events.push({ k: 'Lfire', i: g.i, a: g.a }); sfx('cannon'); feel.shake = Math.max(feel.shake, 7); haptic('big'); } }
    else if (g.k === 'fire') { const s0 = g.s; g.s = Math.min(g.L, g.s + LAND.fly); const cx = Math.cos(g.a), cy = Math.sin(g.a), inLane = (x, y, hw, r) => { const u = (x - mx) * cx + (y - my) * cy; return u > s0 - 10 - r && u < g.s + 6 + r && Math.abs((y - my) * cx - (x - mx) * cy) < hw; };
      for (const b of w.boats) if (b.k === 'go' || b.k === 'land' || b.k === 'back') { const [bx, by] = seenG(b.x, b.wy); if (inLane(bx, by, LAND.hw + (b.big ? 20 : 5), b.big ? 30 : 11)) laSink(b); } if (p && !p.dead && inLane(p.x, p.y, LAND.hw, 2)) hitShip('cliffgun');
      if (g.s >= g.L) { const [gx, gwy] = underShip(mx + cx * g.L, my + cy * g.L); B.events.push(B.water(gx, gwy) ? { k: 'Lcol', x: gx, wy: gwy } : { k: 'shell', x: gx, wy: gwy, r: 13 }); sfx('bigboom'); g.k = 'rest'; g.t = 0; g.wait = LAND.rest + (g.i ? 14 : 0); g.at = null; } }
  }
}
/* the battle. hp: an enemy tank's hit points (the ship's own fire); ally: how many shells one of the Allies' takes; load: frames between two shells; hit: how often they strike (ours, theirs); floor: below this many the Allies lose none;
   late: from here on ours strike harder, so that it ends */
const BATTLE = { hp: 80, ally: 3, load: 150, hit: [0.42, 0.36], floor: 4, late: 1200, joy: 460, shade: 210, line: 0.4,
  /* the men's speeds: storming, called up from the beach, the enemy's coming and running away, marching on, into cover; guns: how far a tank's machine gun reaches, the frames between two bursts, how often a burst brings its man down (one who runs, one in cover); wide: who lies so near a shell falls */
  pace: { storm: [0.4, 0.52], up: [0.56, 0.66], come: 0.52, flee: 0.46, march: [0.3, 0.37], cover: [0.52, 0.62] }, guns: { far: 190, rest: [46, 100], hit: [0.75, 0.25] }, wide: 13 };
const laRun = (m, x, wy, v) => { const dx = x - m.x, dy = wy - m.wy, d = Math.hypot(dx, dy); if (d < 3) return true; m.h += clamp(angDiff(m.h, Math.atan2(dy, dx)), -0.16, 0.16); m.x += Math.cos(m.h) * v; m.wy += Math.sin(m.h) * v; m.way = (m.way || 0) + v; return false; };
const laTracer = (a, b, off = 0.05, v = 5) => { const q = Math.atan2(b.wy - a.wy, b.x - a.x) + rnd(-off, off), d = Math.hypot(b.wy - a.wy, b.x - a.x); la.shots.push({ x: a.x + Math.cos(q) * 6, wy: a.wy + Math.sin(q) * 6, dx: Math.cos(q), dy: Math.sin(q), d: Math.max(8, d - 6 + rnd(-10, 6)), a: q, t: 0, n: Math.max(4, Math.round(d / v)) }); return q; };
const laFall = m => { m.k = 'dead'; m.t = gf; };
/* nobody falls without a shot that is seen: it flies from a to the man, and he falls when it is there */
const laHit = (a, m) => { if (m.shot) return; m.shot = true; const d = Math.hypot(m.wy - a.wy, m.x - a.x); laTracer(a, m, 0.01, 8); world.later.push({ at: gf + Math.max(4, Math.round(d / 8)), fn: () => { if (m.k !== 'dead') laFall(m); } }); };
const laNear = (L, m) => L.reduce((b, q) => { const d = Math.hypot(q.x - m.x, q.wy - m.wy); return d < b[1] ? [q, d] : b; }, [null, 260])[0];
/* the tanks' machine guns, both sides': a burst at a man in reach, one that runs before one in cover; its last shot may bring him down. Who has given up is left alone, and on both banks enough are left to hold them */
function laBursts() {
  const w = la, sc = world.scroll, G = BATTLE.guns, on = m => m.k !== 'dead' && m.k !== 'flag' && !m.shot && m.wy + sc > -70 && m.wy + sc < H - 10, foes = w.foes.filter(on), men = w.men.filter(on), held = foes.filter(f => f.k === 'post').length, hold = ['meet', 'duel'].includes(w.st) && foes.filter(f => f.k !== 'run').length < 8, lying = men.filter(m => m.k === 'prone').length;
  const gun = (t, x, wy, L, few) => { if (t.mg) { const q = t.mg; if (q.at.k === 'dead' || --q.n < 0) { t.mg = null; t.mgw = rnd(...G.rest) | 0; return; } if (q.n % 5) return; if (q.n) laTracer({ x, wy }, q.at, 0.07, 8); else if (Math.random() < G.hit[q.at.k === 'run' || q.at.k === 'come' || q.at.k === 'walk' ? 0 : 1]) laHit({ x, wy }, q.at); return; }
    if (t.mgw === undefined) t.mgw = rnd(0, G.rest[1]) | 0; if (--t.mgw > 0) return; let b = null, bd = G.far; for (const m of L) { const still = m.k === 'post' || m.k === 'prone'; if (still && few) continue; const d = Math.hypot(m.x - x, m.wy - wy) + (still ? 60 : 0); if (d < bd) { bd = d; b = m; } } if (b) t.mg = { at: b, n: 31 }; else t.mgw = 12; };
  for (const t of laAlive()) if (t.ashore && t.wy + sc < H) gun(t, t.x, t.wy, hold ? [] : foes, w.st === 'duel' && held < 6); for (const e of laFoeT()) if (e.y > -40) gun(e.lf, e.wx, e.wy, lying < 14 ? [] : men, false);
}
/* the ground stands still during the battle, and the view shows more of it than the flat game's screen: what stands up there in sight can be shot too (main.js, AIM) */
function laReach(still) { for (const e of world.enemies) if (e.ground && (still || e.reach)) e.reach = still && e.y > -40 && seenG(e.x, e.wy)[1] > 2; }
/* the enemy's men: in the trench on both sides of the gap and behind the teeth; later along the far bank */
function laGarrison() { const w = la, D = w.D, m = D.shore.mx; for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const x = clamp(m + s * (26 + i * 17 + rnd(-4, 4)), 16, W - 16); w.foes.push({ id: ++laN, x, wy: lyOf(D.shore.sY[Math.round(x)] + 40), h: PI / 2, k: 'post', at: 'trench', n: i }); } for (const s of [-1, 1]) for (let i = 0; i < 2; i++) w.foes.push({ id: ++laN, x: m + s * (20 + i * 15), wy: lyOf(D.shore.y + 25 + i * 3), h: PI / 2, k: 'post', at: 'teeth', n: 9 + i }); }
/* one of them is beaten: most fall, some give up, some run */
function laBeat(f) { const u = Math.random(); if (u < 0.6) laFall(f); else if (u < 0.78) { f.k = 'flag'; f.t = gf; } else { f.k = 'run'; f.t = gf; } }
function laFoes() {
  const w = la, D = w.D, sc = world.scroll, F = D.duel; for (const f of w.foes) {
    if (f.k === 'post' || f.k === 'come' || f.k === 'run') { const [fx, fy] = seenG(f.x, f.wy); for (const s of world.shots) if (Math.abs(s.x - fx) < 6 && Math.abs(s.y - fy) < 9) { laFall(f); addScore(LAND.pay.man); break; } } /* (the ship's fire) */
    if (f.k === 'come' && laRun(f, f.to[0], f.to[1], BATTLE.pace.come)) f.k = 'post';
    if (f.k === 'run') { const y = run.sortie.planY0 - f.wy; laRun(f, w.P.mx[clamp(Math.round(y + 30), 0, w.P.L - 1)] + (f.id % 2 ? 13 : -13), f.wy - 30, BATTLE.pace.flee * (0.9 + 0.2 * (f.id % 5) / 4)); }
    if (f.k === 'post') { if (f.see) f.h += clamp(angDiff(f.h, Math.atan2(f.see.wy - f.wy, f.see.x - f.x)), -0.1, 0.1); if (f.see && (f.see.k === 'dead' || f.see.gone)) f.see = null; }
  }
  w.foes = w.foes.filter(f => f.wy + sc < H + 30 && (f.k !== 'run' || f.wy + sc > LAND.top));
}
function laMen() {
  const w = la, D = w.D, m0 = D.shore.mx, open = w.st !== 'run', sc = world.scroll, F = D.duel, posts = w.foes.filter(f => f.k === 'post'), T = w.foes.filter(f => (f.k === 'post') && f.at !== 'bank');
  for (const m of w.men) { if (m.k === 'dead') continue;
    if (m.k === 'cheer') { if (gf > m.up) m.k = 'walk'; continue; }
    if (m.k === 'prone') { if (m.bank || (!open && gf < m.up)) { if (m.bank && posts.length) { const f = posts[(m.id + (gf / 90 | 0)) % posts.length]; m.h += clamp(angDiff(m.h, Math.atan2(f.wy - m.wy, f.x - m.x)), -0.06, 0.06); } continue; } if (open && gf < m.up2) continue; m.k = 'run'; }
    const P0 = m.way3[0]; if (!P0) { if (m.toBank) { m.k = 'prone'; m.bank = true; m.h = -PI / 2; } else if (m.wy + sc < LAND.top || m.wy + sc > H + 20) m.gone = true; else { m.k = 'prone'; m.bank = true; } continue; } /* (nobody goes up in smoke: who has nowhere to go lies down) */
    if (w.st === 'won' && m.k === 'run' && m.sent && m.wy + sc < 74 + (m.id % 6) * 13) { m.k = 'prone'; m.up2 = gf + rnd(80, 150); continue; } /* (not out of sight ahead of the tanks: down, until they are up with him) */
    if (laRun(m, P0[0], P0[1], m.v)) { m.way3.shift(); if (m.cover) { m.cover = false; if (!open) { if (Math.random() < 0.2) laFall(m); else { m.k = 'prone'; m.up = gf + 1e5; m.up2 = 0; } } } } }
  /* the storm: up in waves, over the trench, then up the valley to the river, or away over the hill when there is no field */
  if (open && !w.storm) { w.storm = gf; w.men.forEach((m, i) => { m.up2 = gf + 16 + (i % 4) * 26; }); sfx('horn'); }
  for (const m of w.men) if (open && !m.sent && m.k !== 'dead') { m.sent = true; const s = m.x < m0 ? -1 : 1, x = clamp(m.x + rnd(-10, 10), 14, W - 14), c = Math.abs(x - m0) > 24; m.way3 = m.wy > lyOf(D.shore.sY[clamp(Math.round(x), 0, W - 1)] + 30) && c ? [[x, lyOf(D.shore.sY[clamp(Math.round(x), 0, W - 1)] + 36)]] : []; m.way3.push([m0 + s * rnd(6, 26), lyOf(D.shore.y + rnd(0, 14))], [m0 + s * rnd(8, 34), lyOf(D.shore.y + 200)]); m.v = rnd(...BATTLE.pace.storm);
      const spot = F && w.men.filter(o => o.toBank && o.k !== 'dead').length < 24 && F.near.men.find((q, i) => !w.spots.has(i) && w.spots.add(i)); if (spot) { m.toBank = true; const f = F.near.tanks[0].via[0]; m.way3.push([f[0] + rnd(-12, 12), lyOf(f[1]) + rnd(-6, 6)], [spot[0], lyOf(spot[1])]); } else m.way3.push([m0 + s * rnd(8, 40), lyOf(D.shore.y + 330)]); }
  if (w.storm && T.length && (gf - w.storm) > 40 && gf % 17 === 0) { const M = w.men.filter(m => m.k === 'run'); let b = null, bd = 1e9; for (const f of T) { let d = 60 + f.n * 3; for (const m of M) d = Math.min(d, Math.hypot(m.x - f.x, m.wy - f.wy)); if (d < bd) { bd = d; b = f; } } if (b) { const by = laNear(M, b); if (by) laTracer(by, b, 0.01, 8); laBeat(b); if (M.length > 6 && Math.random() < 0.22) laHit(b, M[Math.floor(Math.random() * M.length)]); } }
  w.men = w.men.filter(m => !m.gone && m.wy + sc < H + (m.k === 'dead' ? 30 : 110) && (m.wy + sc > LAND.top || m.toBank));
  w.shots = w.shots.filter(s => ++s.t < s.n); if (gf % 6 === 0 && ['run', 'won', 'meet', 'duel'].includes(w.st)) { /* the rifles, both ways; and the bunkers */
    const L = w.men.filter(m => m.k !== 'dead' && m.wy + sc < H), E2 = posts.filter(f => f.wy + sc > 0), k = gf / 6 | 0; if (L.length && E2.length) { const f = E2[(k * 7) % E2.length], m = L[(k * 5) % L.length], g = L[(k * 3) % L.length], q = E2[(k * 11) % E2.length]; if (k % 5 < 3 && Math.hypot(f.x - m.x, f.wy - m.wy) < 200) { f.see = m; laTracer(f, m); } if (k % 4 < 2 && (g.k === 'prone' || k % 8 < 2) && Math.hypot(g.x - q.x, g.wy - q.wy) < 200) laTracer(g, q); }
    const G2 = world.enemies.filter(e => e.type === 'bunker' && !e.dead && !e.dying && !e.war && e.y > 0 && e.y < H - 20); if (L.length && G2.length) { const g = G2[(gf / 63 | 0) % G2.length], m = L[(gf / 21 | 0) % L.length]; if (Math.hypot(m.wy - g.wy, m.x - g.wx) < 190 && gf % 63 < 40) { if (L.length > 14 && gf % 63 >= 34 && Math.random() < 0.12) laHit({ x: g.wx, wy: g.wy }, m); else laTracer({ x: g.wx, wy: g.wy }, m); } } }
}
/* a tank along its way (points [x, wy]); it waits for one that is in front of it, and goes round a wreck. true: it has arrived */
function laDrive(t, v, list) {
  const P0 = t.path[0]; if (!P0) { t.v += clamp(-t.v, -0.04, 0.04); t.still = t.v < 0.06; return true; }
  let a = Math.atan2(P0[1] - t.wy, P0[0] - t.x); const d = Math.hypot(P0[0] - t.x, P0[1] - t.wy); if (d < (t.path.length > 1 ? 9 : 3)) { t.path.shift(); return !t.path.length; }
  let wait = false; for (const o of list) { if (o === t) continue; const dx = o.x - t.x, dy = o.wy - t.wy, q = Math.hypot(dx, dy); if (q > 29) continue; const off = angDiff(t.h, Math.atan2(dy, dx)); if (Math.abs(off) > 0.95) continue; if (o.k === 'dead' || o.path && !o.path.length && o.still) a += (off > 0 ? -1 : 1) * 0.9 * (1 - q / 34); else if (Math.abs(angDiff(t.h, o.h)) < 1.2 || o.i < t.i) wait = true; }
  t.jam = wait ? (t.jam || 0) + 1 : 0; if (wait && t.jam > 150) { wait = false; if (t.jam > 210) t.jam = 0; } /* (nobody waits for ever) */
  const e = angDiff(t.h, a), w2 = (wait ? 0 : v) * clamp(1.35 - Math.abs(e), 0.12, 1); t.h += clamp(e, -0.045, 0.045); t.v += clamp(w2 - t.v, -0.04, 0.03); t.x += Math.cos(t.h) * t.v; t.wy += Math.sin(t.h) * t.v; t.still = t.v < 0.06; laApart(t, list); return false;
}
/* none stands in another: what touches is pushed off; a wreck in the way is shoved aside, along the bank where the water stops it, and never left before the bridge */
function laApart(t, list) { for (const o of list) { if (o === t) continue; const dx = t.x - o.x, dy = t.wy - o.wy, q = Math.hypot(dx, dy); if (q >= 22 || q < 0.01) continue; let k = Math.min(0.9, 22 - q) / q; if (o.k === 'dead') { const F = la.D.duel, sd = F && o.x < F.x ? -0.9 : 0.9, dry = (x, y) => ![[-10, 0], [10, 0], [0, -11], [0, 11]].some(([a, b]) => B.water(x + a, y + b)) && !(F && Math.abs(x - F.x) < F.hw + 9 && Math.abs(y - lyOf(F.y0)) < 30); for (const [a, b] of [[-dx * k * 0.75, -dy * k * 0.75], [sd, 0], [sd, 0.5], [0, 0.9], [sd * 1.3, 1]]) if (dry(o.x + a, o.wy + b) || !dry(o.x, o.wy) && a === sd) { o.x = clamp(o.x + a, 10, W - 10); o.wy += b; break; } k *= 0.25; } const x = t.x + dx * k, wy = t.wy + dy * k; if (!B.water(x, wy + Math.sign(dy) * 8)) { t.x = x; t.wy = wy; } else t.x = x; } }
const laPath = q => q.via.map(([x, y]) => [x, lyOf(y)]), laAlive = () => la.tanks.filter(t => t.k === 'go'), laFoeT = () => world.enemies.filter(e => e.lf && !e.dead && !e.dying);
/* the enemy's tanks are the game's own (so the ship's weapons, their bursting and their points are too); only where they drive and at whom they fire is decided here */
{ const real = ENT.tank.update; ENT.tank.update = function (e) { if (!e.lf) return real.apply(this, arguments); if (!la || la.run !== run) { e.lf = null; e.v = 0; return; } const t = e.lf; t.k = 'go'; laDrive(t, 0.86, [...laFoeT().map(o => o.lf)]); e.wx = t.x; e.wy = t.wy; e.hd = t.h; e.moving = !t.still; groundPos(e); if (t.aim) e.ta += clamp(angDiff(e.ta, t.aim === 'ship' ? hasT() ? aim(e.x, e.y) : e.ta : Math.atan2(t.aim.wy - e.wy, t.aim.x - e.wx)), -0.05, 0.05); else e.ta += clamp(angDiff(e.ta, e.hd), -0.04, 0.04); }; }
/* a second wave: while fewer than ten hold the near bank or are on their way there within reach, two more come up the road from below; the places of those who were left behind are free again */
function laSecond() { const w = la, F = w.D.duel, sc = world.scroll, near = w.men.filter(m => m.toBank && m.k !== 'dead' && m.wy + sc < H + 60); if (near.length >= 10) return; const taken = near.map(m => m.way3.length ? m.way3[m.way3.length - 1] : [m.x, m.wy]), free = F.near.men.filter(q => !taken.some(t => Math.hypot(t[0] - q[0], t[1] - lyOf(q[1])) < 6)), f = F.near.tanks[0].via[0];
  for (let i = 0; i < Math.min(2, free.length); i++) { const q = free[i], x = clamp(f[0] + (i ? 9 : -9) + rnd(-3, 3), 8, W - 8); w.men.push({ id: 9000 + (++laN), x, wy: H + 16 + i * 5 - sc, h: -PI / 2, way: rnd(0, 6), k: 'run', mg: i === 1 && w.men.length % 4 === 0, t: 0, v: rnd(...BATTLE.pace.up), toBank: true, sent: true, way3: [[f[0] + rnd(-12, 12), Math.min(lyOf(f[1]) + rnd(-6, 6), H - sc)], [q[0], lyOf(q[1])]] }); } }
function laMeet() { const w = la, F = w.D.duel, n = clamp(laAlive().length, 5, Math.min(7, F.far.tanks.length)); w.st = 'meet'; w.t = 0; w.foeN = n; const top = -80 - world.scroll;
  for (let i = 0; i < n; i++) { const q = F.far.tanks[n - 1 - i], y = Math.min(top, lyOf(F.far.from[1]) - 60) - i * 34, path = laPath(q), x0 = w.P.mx[clamp(Math.round(run.sortie.planY0 - y), 0, w.P.L - 1)], e = G('tank', x0, y, tankStats({ v: 0, hd: PI / 2, ta: PI / 2, keep: true, score: 800, lf: { i, x: x0, wy: y, h: PI / 2, v: 0.6, path, still: false } })); e.hp = e.maxhp = BATTLE.hp * hpm(); e.lf.load = 40 + i * 21; world.enemies.push(e); }
  F.far.men.slice(0, 13).forEach((q, i) => { const y = top - 32 - (i % 4) * 14, x = lerp(w.P.mx[clamp(Math.round(run.sortie.planY0 - y), 0, w.P.L - 1)], q[0], 0.7); /* (on a broad front, over the fields) */ w.foes.push({ id: ++laN, x, wy: y, h: PI / 2, k: 'come', at: 'bank', n: 20 + i, to: [q[0], lyOf(q[1])] }); }); }
/* one tank fires at another (or at the ship): a flash, the shell's flight, and what it does when it is there */
function laShell(from, x, wy, to, ours) { const tx = ours ? to.wx : to.x, a = Math.atan2(to.wy - wy, tx - x), d = Math.hypot(to.wy - wy, tx - x), hit = Math.random() < BATTLE.hit[ours ? 0 : 1], m = hit ? 0 : rnd(12, 24) * (Math.random() < 0.5 ? -1 : 1), n = Math.max(4, Math.round(d / 9)); B.events.push({ k: 'Lmuz', x: x + Math.cos(a) * 14, wy: wy + Math.sin(a) * 14 }); sfx('cannon');
  const X = tx + Math.cos(a + PI / 2) * m, Y = to.wy + Math.sin(a + PI / 2) * m; laTracer({ x: x + Math.cos(a) * 8, wy: wy + Math.sin(a) * 8 }, { x: X, wy: Y }, 0, 9); la.fly.push({ t: 0, n, x: X, wy: Y, to, hit, ours }); }
function laBattle() {
  const w = la, A = laAlive(), E2 = laFoeT(), sc = world.scroll, hot = w.st === 'duel';
  w.fly = w.fly.filter(q => { if (++q.t < q.n) return true; const wet = B.water(q.x, q.wy); if (!q.hit) { for (const m of q.ours ? w.foes : w.men) if (m.k !== 'dead' && m.k !== 'flag' && Math.hypot(m.x - q.x, m.wy - q.wy) < BATTLE.wide) laFall(m); B.events.push(wet ? { k: 'Lcol', x: q.x, wy: q.wy } : { k: 'shell', x: q.x, wy: q.wy, r: 6 }); return false; } B.events.push({ k: 'Lhit', x: q.x, wy: q.wy });
    if (q.ours) { if (!q.to.dead && !q.to.dying) damage(q.to, q.to.maxhp * (w.t > BATTLE.late ? 0.5 : 0.21)); } else if (q.to.k === 'go') { if (q.to.hp > 1 || laAlive().length > Math.min(BATTLE.floor, w.landedT - 1)) q.to.hp--; if (q.to.hp <= 0) { q.to.k = 'dead'; q.to.t = 0; w.fallen++; boom(q.to.x, q.to.wy + sc, 20, 'g'); sfx('bigboom'); feel.shake = Math.max(feel.shake, 5); } } return false; });
  if (!hot) return; const pick = (L, x, i) => L.length ? L.slice().sort((a, b) => Math.abs((a.lf || a).x - x) - Math.abs((b.lf || b).x - x))[i % Math.min(2, L.length)] : null;
  for (const t of A) { if (t.foe && (t.foe.dead || t.foe.dying)) t.foe = null; if (!t.foe) t.foe = pick(E2, t.x, t.shots || 0); if (!t.foe || t.path.length > 1) continue; const a = Math.atan2(t.foe.wy - t.wy, t.foe.wx - t.x); if (--t.load <= 0 && Math.abs(angDiff(t.ta, a)) < 0.08) { t.load = BATTLE.load * rnd(0.8, 1.2); t.shots = (t.shots || 0) + 1; t.kick = gf; laShell(t, t.x, t.wy, t.foe, true); } }
  for (const e of E2) { const t = e.lf; if (t.aim && t.aim !== 'ship' && t.aim.k !== 'go') t.aim = null; if (!t.aim) t.aim = (t.shots = (t.shots || 0) + 1) % 4 === 0 ? 'ship' : pick(A, t.x, t.shots); if (!t.aim) continue; if (--t.load > 0 || e.y < 8) continue;
    if (t.aim === 'ship') { if (canFire(e, 90) && volleyOK(1)) { const a = e.ta, bx = e.x + Math.cos(a) * 14, by = e.y + Math.sin(a) * 14; eshot(bx, by, a, bspeed(), 'shell'); flash(bx, by, 3); sfx('cannon'); } t.load = 60; t.aim = null; }
    else if (Math.abs(angDiff(e.ta, Math.atan2(t.aim.wy - e.wy, t.aim.x - e.wx))) < 0.08) { t.load = BATTLE.load * rnd(0.85, 1.25); laShell(e, e.wx, e.wy, t.aim, false); t.aim = null; } }
  /* the men on the banks */
  if (gf % 48 === 0) { const f = w.foes.filter(q => q.k === 'post' && q.at === 'bank'), m = w.men.filter(q => q.k === 'prone' && q.bank); if (f.length > 3 && m.length && Math.random() < 0.45) { const q = f[Math.floor(Math.random() * f.length)]; laHit(laNear(m, q) || m[0], q); } if (m.length > 7 && f.length && Math.random() < 0.25) { const q = m[Math.floor(Math.random() * m.length)]; laHit(laNear(f, q) || f[0], q); } }
}
/* won: the enemy's men run or give up, ours stand and cheer, every tank that lives pays; then the column over the bridge */
function laJoy() { const w = la; w.st = 'joy'; w.t = 0; w.alive0 = laAlive().length; for (const f of w.foes) if (f.k === 'post' || f.k === 'come') { f.k = Math.random() < 0.3 && f.k === 'post' ? 'flag' : 'run'; f.t = gf; } for (const m of w.men) if (m.k !== 'dead') { m.k = 'cheer'; m.bank = false; m.h = -PI / 2 + rnd(-0.6, 0.6); m.up = gf + rnd(190, 260); laMarch(m); } feel.shake = Math.max(feel.shake, 10); sfx('bigboom'); haptic('big'); }
function laMarch(m) { const F = la.D.duel; m.toBank = false; m.v = rnd(...BATTLE.pace.march); m.way3 = m.wy < lyOf(F.y1) ? [[F.x + rnd(-16, 16), lyOf(F.y1 + 200)]] : [[F.x + rnd(-11, 11), lyOf(F.y0 - 14)], [F.x + rnd(-11, 11), lyOf(F.y1 + 12)], [F.x + rnd(-18, 18), lyOf(F.y1 + 200)], [F.x + rnd(-18, 18), lyOf(F.y1 + 420)]]; }
function laColumn() { const w = la, F = w.D.duel, A = laAlive().sort((a, b) => Math.abs(a.x - F.x) - Math.abs(b.x - F.x)); A.forEach((t, i) => { t.i = i; t.out = i * 46; t.foe = null; t.path = [...(Math.abs(t.x - F.x) > 14 ? [[t.x, lyOf(F.y0 - 40)], [F.x, lyOf(F.y0 - 36)]] : []), [F.x, lyOf(F.y0 - 14)], [F.x, lyOf(F.y1 + 14)]]; t.col = true; }); }
function laShade() { const w = la; w.st = 'shade'; w.t = 0; w.mark = null; for (const m of w.men) if (m.k !== 'dead') { m.k = 'run'; m.bank = false; m.v = rnd(...BATTLE.pace.cover); const s = m.x < w.D.duel.x ? -1 : 1, wy = m.wy + rnd(-16, 16); m.toBank = true; m.flee = gf + rnd(30, 80); m.way3 = [[clamp(m.x + s * rnd(30, 95), 12, W - 12), B.water(m.x + s * 40, wy) ? m.wy : wy]]; } if (!muted && actx) { tone(58, 2.6, 'sawtooth', 0.06, 40); tone(87, 2.4, 'sine', 0.08, 52); } haptic('boss'); }
/* a boat keeps clear of the enemy's hulls: it steers round them in good time (sideways only: it is never slower for it) */
function laClear(b) {
  let push = 0; const hw = b.big ? 23 : 7, hl = b.big ? 36 : 17;
  for (const e of world.enemies) { const T = TRAFFIC[e.type]; if (!T || T[0] !== 's' || e.dead || e.wx === undefined || e.type === 'sub' && e.st === 'under') continue; const a = e.hd === undefined ? PI / 2 : e.hd, ex = Math.abs(Math.cos(a)) * T[2] + Math.abs(Math.sin(a)) * T[3], ey = Math.abs(Math.sin(a)) * T[2] + Math.abs(Math.cos(a)) * T[3], dx = b.x - e.wx, dy = Math.abs(b.wy - e.wy), over = ex + hw + 5 - Math.abs(dx);
    if (over > 0 && dy < ey + hl + 40) push += (dx < 0 ? -1 : 1) * Math.min(1, over / 12); }
  b.dodge = lerp(b.dodge || 0, clamp(push, -1, 1) * 0.85, 0.06); return b.dodge;
}
/* one step: along to wy, back towards the middle of its lane (pull), on the swell, clear of the enemy */
function laMove(b, pull, wy) { const d = laClear(b), hw = b.big ? 23 : 7; laStep(b, clamp(b.x + (b.tx - b.x) * pull + Math.sin(gf * 0.03 + b.tx) * 0.02 + d, hw + 2, W - hw - 2), wy, Math.sin(gf * 0.022 + b.tx) * (b.big ? 0.008 : 0.03) - d * 0.22); }
function laBoats() {
  const w = la, sc = world.scroll, D = w.D, m0 = D.shore.mx;
  for (const b of w.boats) { b.t++;
    if (b.sail) { const sy = b.wy + sc, wy = b.wy - world.scrollV + clamp((b.sail - sy) * 0.02, -0.75, 0.3); laMove(b, 0, wy); continue; }
    if (b.k === 'go') { const near = 1 - 0.62 * laEase(90, 0, b.wy - b.to); laMove(b, 0.01, b.wy - b.v * near); if (b.wy <= b.to) { b.k = 'land'; b.t = 0; w.landed++; const y = b.wy + sc; if (y < H + 10) { addScore(LAND.pay.boat); label(b.x, y - 14, '+' + LAND.pay.boat); } } }
    else if (b.k === 'back') { b.v = Math.min(1.35, b.v + 0.012); laMove(b, 0.03, b.wy + b.v); }
    else if (b.k === 'land') { const n = b.big ? 74 : 15; if (!b.big && !b.load && b.t > 150) { b.k = 'back'; b.t = 0; b.v = 0; continue; } if (b.t > 24 && (b.t - 24) % n === 0 && b.load > 0) { const at = b.big && LAND.deck[b.full][b.full - b.load]; b.load--; const wy = b.wy - 22;
        if (b.big) { const i = w.tanks.length; w.tanks.push({ id: 'at' + (++laN), i, x: b.x + at[0], wy: b.wy + at[1], h: -PI / 2, ta: -PI / 2, k: 'go', t: 0, ramp: b.wy - 46, off: i % 2 ? 12 : -12, still: false, v: 0.5, hp: BATTLE.ally, load: 30 + i * 17, path: null }); w.landedT = w.tanks.length; if (D.duel) for (const q of [-1, 1, 0]) if (w.men.length < 60) w.men.push({ id: 9000 + (++laN), x: b.x + q * 6, wy: b.wy + at[1] + 16, h: -PI / 2, way: rnd(0, 6), k: 'run', mg: q === 0, t: 0, v: 0.62, way3: [[b.x + q * 6, b.wy - 58]] }); /* (men come ashore behind it) */ }
        else for (const q of [-1, 1]) if (w.men.length < 44) { const x = clamp(b.x + rnd(-15, 15), 12, W - 12), y0 = D.shore.sY[Math.round(x)]; w.men.push({ id: 9000 + (++laN), x: b.x + q * 2.4, wy, h: -PI / 2, way: rnd(0, 6), k: 'run', mg: laN % 5 === 1, t: 0, v: rnd(0.36, 0.5), cover: true, way3: [[x, lyOf(y0 + rnd(9, 21))]] }); } } } }
  w.boats = w.boats.filter(b => b.wy + sc < (b.k === 'back' ? H + 40 : H + 420) && !(b.k === 'sunk' && b.t > 260));
}
function laTanks() {
  const w = la, S = run.sortie, P = w.P, D = w.D, F = D.duel, sc = world.scroll, live = laAlive(), W2 = w.tanks.filter(t => t.k !== 'away'); live.forEach((t, n) => {
    const y = S.planY0 - t.wy, sy = t.wy + sc, on = y > D.shore.base + 40; let done = false; if (on) t.ashore = true;
    /* to its place on the near bank, once it is through the valley; in the column over the bridge; else along the road, spread out at the ship's pace */
    if (F && !t.path && ['won', 'meet', 'duel'].includes(w.st) && y > F.near.tanks[0].via[0][1] - 90) { const i = F.near.tanks.findIndex((q, k) => !w.slots.has(k)); if (i >= 0) { w.slots.add(i); t.path = laPath(F.near.tanks[i]); t.i = i; } else t.path = [[t.x, lyOf(F.y0 - 100)]]; }
    if (t.path && !(t.col && !t.path.length)) { done = laDrive(t, t.col && (w.t < t.out + 60 && w.st === 'joy') ? 0 : 0.8, W2); if (done && !t.col) t.h += clamp(angDiff(t.h, -PI / 2), -0.02, 0.02); }
    else { const mx = P.mx[clamp(Math.round(y + 14), 0, P.L - 1)], br = (P.bridges || []).reduce((d, b) => b.y0 > D.shore.base ? Math.min(d, Math.max(b.y0 - y, y - b.y1)) : d, 999), off = t.off * laEase(18, 70, br), tx = mx + off, want = w.away ? -80 : H * 0.36 + Math.floor(n / 2) * 34 + (n % 2) * 9;
      const ahead = live.some(o => o !== t && Math.abs(o.x - t.x) < 11 && t.wy - o.wy > 0 && t.wy - o.wy < 27), wreck = w.tanks.find(o => o.k === 'dead' && Math.abs(o.x - t.x) < 15 && t.wy - o.wy > 0 && t.wy - o.wy < 34), v = ahead ? 0.12 : clamp(world.scrollV + (sy - want) * 0.012, 0.08, w.away ? 1.1 : 0.78); t.v += clamp(v - t.v, -0.03, 0.03); const h = t.wy > t.ramp ? -PI / 2 : -PI / 2 + clamp((tx + (wreck && br > 24 ? (wreck.x > t.x ? -26 : 26) : 0) - t.x) * 0.05, -0.6, 0.6); /* (straight ahead until it is off the ramp) */ t.h += clamp(angDiff(t.h, h), -0.035, 0.035); t.x += Math.cos(t.h) * t.v; t.wy += Math.sin(t.h) * t.v; t.still = t.v < 0.1; if (F && t.col) laApart(t, W2); }
    let q = null, bd = 118; for (const e of world.enemies) if (e.ground && !e.dead && !e.dying && !e.untarget && !e.lg && !e.lf && e.y > 0 && e.y < H && e.type !== 'boss' && e.type !== 'bridge') { const d = Math.hypot(e.x - t.x, e.wy - t.wy); if (d < bd) { bd = d; q = e; } }
    if (w.st === 'shade' && w.shadow) { t.ta += clamp(angDiff(t.ta, Math.atan2(w.shadow.wy - t.wy, w.shadow.x - t.x)), -0.06, 0.06); if (n === 0 && w.t > 60 && w.t % 26 === 0 && w.t < 170) { B.events.push({ k: 'Lmuz', x: t.x + Math.cos(t.ta) * 14, wy: t.wy + Math.sin(t.ta) * 14 }); sfx('cannon'); } return; } /* (one of them fires at the sky) */
    if (w.st === 'duel' && t.foe) q = null; const T = t.foe && w.st === 'duel' ? { wy: t.foe.wy, x: t.foe.wx } : q, a = T ? Math.atan2(T.wy - t.wy, T.x - t.x) : t.h; t.ta += clamp(angDiff(t.ta, a), -0.05, 0.05); if (t.ashore && q && ++t.t % 64 === 0 && Math.abs(angDiff(t.ta, a)) < 0.2) { laTracer(t, { x: q.x, wy: q.wy }, 0, 9); B.events.push({ k: 'Lmuz', x: t.x + Math.cos(a) * 14, wy: t.wy + Math.sin(a) * 14 }); damage(q, 4); }
    if (sy < -40 && w.st === 'after') { t.k = 'away'; w.saved++; } });
  w.tanks = w.tanks.filter(t => t.k !== 'away' && t.wy + sc < H + 60);
}
/* the Shadow Wing takes the tanks: held above them until it is done, over each in turn; the blast is where the ring is. A tank it was made to miss is saved: it does not come back for it */
function laHunt() {
  const w = la, e = world.enemies.find(q => q.type === 'wing' && !q.dead), live = w.tanks.filter(t => t.k === 'go'), sc = world.scroll, p = player; w.ht++;
  if (!e || e.dying || e.leaving) { if (w.met || w.ht > 900) { w.mark = null; laEnd(live); } return; }
  w.met = true; if (e.y < 40) return; const prey = live.filter(t => !t.safe), cap = Math.min(LAND.save, w.quota - 1), safe = w.nsafe, more = prey.length > 0 && w.ht < 2400; if (more || w.mark) { e.mt = 0; e.y = Math.min(e.y, 62); }
  if (!w.mark && more && ++w.gapT > 16) { const on = prey.filter(t => t.wy + sc > 96 && t.wy + sc < H - 20 && !(w.D.duel && Math.abs((lyOf(w.D.duel.y0) + lyOf(w.D.duel.y1)) / 2 - t.wy) < 34)); /* (none on the bridge itself: it carries the others) */ if (on.length) { const t = on[Math.floor(Math.random() * on.length)]; w.mark = { t: 0, tank: t, x: t.x, wy: t.wy, hp: e.hp }; w.gapT = 0; } }
  const m = w.mark; if (m) { m.t++; if (m.t < LAND.mark * 0.55 && !m.off) { m.x = m.tank.x; m.wy = m.tank.wy - 8; } const [sx, sy] = seenG(m.x, m.wy); m.sx = sx; m.sy = sy; e.x += clamp((sx - e.x) * 0.05, -2.2, 2.2);
    /* saved by aim, not by the gun's strength: the ship stays under the Wing's middle and hits it while the ring is on a tank (LAND.flinch steps of LAND.mark, within LAND.aim px) */
    if (e.hp < (m.last ?? e.hp)) m.felt = 14; m.last = e.hp; if (m.felt > 0) { m.felt--; if (p && !p.dead && Math.abs(p.x - e.x) < LAND.aim) m.aim = (m.aim | 0) + 1; }
    if (!m.off && safe < cap && m.aim >= LAND.flinch) { m.off = true; m.tank.safe = true; w.nsafe++; const s = [-1, 1].sort((a, b) => live.filter(t => Math.hypot(t.x - m.x - a * 40, t.wy - m.wy) < 26).length - live.filter(t => Math.hypot(t.x - m.x - b * 40, t.wy - m.wy) < 26).length || (m.x < W / 2 ? b - a : a - b))[0]; m.x += s * 40; w.best = 0; e.hit = 6; if (m.t > LAND.mark * 0.5) m.t = Math.floor(LAND.mark * 0.5); label(e.x, e.y + 16, '+500'); addScore(500); }
    if (m.t >= LAND.mark) { w.dmg.push(m.aim | 0); B.events.push({ k: 'shell', x: m.x, wy: m.wy, r: 12, wet: B.water(m.x, m.wy) }); B.events.push({ k: 'Lbolt', x: e.x, y: e.y, tx: m.x, wy: m.wy }); boom(m.x, m.wy + sc, 22, 'g'); sfx('bigboom'); feel.shake = Math.max(feel.shake, 9); w.hits++; for (const t of w.tanks) if (t.k === 'go' && !t.safe && Math.hypot(t.x - m.x, t.wy - m.wy) < LAND.bomb + 3) { t.k = 'dead'; t.t = 0; w.died++; } if (p && !p.dead && Math.hypot(p.x - sx, p.y - sy) < LAND.bomb) hitShip('wing'); w.mark = null; } }
  else if (!more || w.gapT > 300) { if (Math.abs(e.x - W / 2) > 2) { e.mt = 0; e.y = Math.min(e.y, 62); e.x += clamp((W / 2 - e.x) * 0.06, -2, 2); } else laEnd(live); }
}
function laEnd(live) { const w = la; w.st = 'after'; w.away = true; w.mark = null; for (const t of live) if (t.safe) { addScore(LAND.pay.save); label(t.x, t.wy + world.scroll - 16, '+' + LAND.pay.save); } if (live.some(t => t.safe)) { checkExtend(); sfx('horn'); } }
/* The Broadside (this page only; drawn by broadside3d.js), on the last stretch before the boss: the Leviathan, still out of sight at sea, has the player's range. Every shell has its ring where it will strike, and kills in just that
   ring for the moment its column shoots up; on the sea the column then stands a while and stops bullets, on land a crater stays. Two kinds: a salvo in rows that walk towards the ship, each with one wide gap, never far from the
   last one's; and a salvo that follows the ship, stops, and strikes there: lured over the enemy's guns and vehicles it wrecks them. ahead: how far before the boss it starts, and the last place it still may */
const BROAD = { ahead: 170, late: 90, slow: 0.5, r: 18, lead: 88, step: 32, gap: 46, space: 46, follow: 44, lock: 50, kill: 11, stand: 76, dmg: 60, pay: { all: 3000, lure: 500 },
  plan: [[70, 'rows', 3, 0], [310, 'hunt'], [410, 'hunt'], [550, 'rows', 4, 0], [790, 'hunt'], [880, 'hunt'], [970, 'hunt'], [1110, 'rows', 5, 0.32]], over: 1430 };
let br = null; const bossScroll = () => run.sortie.bossAt * CH;
function brRows(q, n, slope) {
  const sc = world.scroll, s = Math.random() < 0.5 ? 1 : -1; let g = clamp((player ? player.x : W / 2) + s * rnd(25, 60), 74, W - 74);
  for (let k = 0; k < n; k++) { const y = 372 - (n - 1 - k) * 66, off = k % 2 ? BROAD.space / 2 : 0; q.gaps.push({ x: g, wy: y - sc });
    for (let i = 0, x = off; x <= W; x += BROAD.space, i++) if (Math.abs(x - g) > BROAD.gap + BROAD.r - 4) q.marks.push({ x, wy: y - sc + (x - g) * slope * s, t: -(k * BROAD.step + i * 1.5 | 0), n: BROAD.lead, r: BROAD.r, row: k, big: i % 3 === 0 });
    g = clamp(g + (g < 130 ? 1 : g > W - 130 ? -1 : Math.random() < 0.5 ? 1 : -1) * rnd(38, 62), 74, W - 74); }
}
function brFire(q, x) { B.events.push({ k: 'Qfire', x: x === undefined ? W / 2 + rnd(-70, 70) : x }); sfx('cannon'); sfx('bigboom'); feel.shake = Math.max(feel.shake, 5); haptic('big'); if (!muted && actx) tone(1250, 1.3, 'sine', 0.018, 420); q.salvos++; }
function brStart() { br.st = 'broad'; world.scrollTarget = SCROLL * BROAD.slow; }
function brHit(m) {
  const q = br, sc = world.scroll; heavyHit(q.cols, m);
  for (const e of world.enemies) if (!e.dead && !e.dying && e.type !== 'boss' && e.type !== 'wing' && Math.abs(e.x - m.x) < m.r + Math.min(e.hw || 6, 14) - 2 && Math.abs(e.y - (m.wy + sc)) < m.r + Math.min(e.hh || 6, 36) - 2) { const alive = e.hp > 0; damage(e, BROAD.dmg); if (alive && (e.dead || e.dying || e.hp <= 0) && e.score !== 0 && (e.ground || e.surface)) { q.lured++; addScore(BROAD.pay.lure); label(e.x, e.y - 16, 'THEIR OWN SHELLS +' + BROAD.pay.lure); } }
}
function brTick() {
  const q = br, sc = world.scroll, p = player, live = p && !p.dead; q.t++; world.waveCd = Math.max(world.waveCd, 60); /* (one thing at a time) */
  while (q.at < BROAD.plan.length && q.t >= BROAD.plan[q.at][0]) { const [, k, n, s] = BROAD.plan[q.at++]; if (k === 'rows') { brFire(q); brRows(q, n, s); } else if (k === 'hunt') { brFire(q, live ? p.x : W / 2); const id = q.salvos; [[0, 0], [-34, -26], [34, -26], [-34, 26], [34, 26]].forEach(([ox, oy], i) => q.marks.push({ x: (live ? p.x : W / 2) + ox, wy: (live ? p.y : H * 0.7) + oy - sc, ox, oy, t: 0, n: BROAD.follow + BROAD.lock + i * 2, r: BROAD.r, free: id, big: i < 2 })); }
  }
  for (const m of q.marks) { m.t++; if (m.free && m.t < BROAD.follow && live) { const ease = m.t < BROAD.follow - 12 ? 0.16 : 0.07; m.x += (p.x + m.ox - m.x) * ease; m.wy += (p.y + m.oy - sc - m.wy) * ease; } if (m.free && m.t === BROAD.follow && !m.ox && !muted && actx) tone(620, 0.07, 'square', 0.03, 620); if (m.t >= m.n) { m.done = true; brHit(m); } }
  q.marks = q.marks.filter(m => !m.done);
  for (const o of q.cols) { o.t++; const y = o.wy + sc; if (o.t <= BROAD.kill && live && Math.hypot(p.x - o.x, p.y - y) < o.r) hitShip('broadside');
    if (!o.land && o.t < BROAD.stand - 14) for (const s of world.ebul) if (s.kind !== 'zone' && s.kind !== 'mortar' && !s.stopped && Math.hypot(s.x - o.x, s.y - y) < o.r) { s.stopped = true; q.stopped++; } }
  world.ebul = world.ebul.filter(s => !s.stopped); q.cols = q.cols.filter(o => o.t < BROAD.stand);
  if (q.t >= BROAD.over || world.bossSpawned) { q.st = 'pass'; q.marks.length = 0; world.scrollTarget = SCROLL; addScore(BROAD.pay.all); checkExtend(); }
}
function broadTick() {
  const S = run.sortie, D = S && S.plan && S.plan.land3; if (!S || !S.coast || !D || !D.coast || S.planFor !== world.stageBaseP || S.bossAt == null) { br = null; return; } if (br && br.run !== run) br = null;
  if (!br) br = { run, st: 'wait', t: 0, at: 0, marks: [], cols: [], gaps: [], salvos: 0, lured: 0, stopped: 0 }; if (app.state !== 'play' || app.results || app.congrats || app.cont > 0 || app.resumeT > 0) return;
  if (world.enemies.some(e => e.type === 'wing' && !e.dead && !e.dying)) world.waveCd = Math.max(world.waveCd, 60); /* (the Shadow Wing has the sky to itself) */
  const left = bossScroll() - world.scroll; if (br.st === 'wait') { if (left < BROAD.ahead && left > BROAD.late && !world.bossSpawned) brStart(); return; }
  if (br.st === 'broad') brTick(); else if (br.cols.length) { for (const o of br.cols) o.t++; br.cols = br.cols.filter(o => o.t < BROAD.stand); }
}
/* the fight with the Iron Leviathan (this page's; the 2D game's own shipRam is not used). One fight without a break: the ship and the player's plane both have a course, and the ship is always seen where the two courses put it. It never leaves
   the world and is never set down elsewhere:
     high     the ship that shelled the coast comes in from the sea, comes about and lies off the beach, half as big again as in the 2D game and well clear of the shore; it creeps along and fires its side's guns, one after the other. Then it
              turns for the open sea, and the player goes after it: the coast falls behind
     turn     the plane flies a curve by itself, down towards the water, and comes in over the ship: first from astern, for it is running. The curve (levPlan) starts where the plane is and ends with the ship ahead; ship, sea, wake and smoke swing round it
     deck,    the low passes: two and a half times as big, the view leaning forward to the horizon, the camera fixed on the ship: from the bow, from the stern (deck), at its side with the guns there out (side). Flown past it, the plane turns again
     side     and comes in from the next side that still has guns. Only when every gun is gone does the core lie open, for the last pass
   e.lv keeps it all: run (1: high, 2: low), K the ship's size (every gun's place and hit area grow with it), hw its heading on the sea, yaw the plane's (e.hd, the heading on the screen, is the one less the other).
   More of it can be shot off here: the guns in its sides while they are out, and in the deck run its tower and funnels, which stand in the way of ship and shots. */
const LEV = { K: [1, 1.5, 2.5],
  /* off the coast: its headings (from bow on: as it comes in, along the beach, out to sea) and its speeds; x, y: where it lies when it has come in; from when on its guns fire; the guns in its side run out, fire, go in; it comes about and leaves, at full steam; low: from when on the view leans forward after it */
  high: { ang: [0.5, 1.4, 3.05], v: [2.3, 0.12, 2.2], x: 80, y: 118, come: [40, 300], ready: 200, out: [430, 500], volleys: [530, 640, 780, 890], shut: [930, 980], off: 910, veer: 1200, full: [920, 1300], low: 1340, end: 1520, calm: 930, scroll: [0.25, 0.7, 1200] },
  /* the curve: its radius, how softly it goes into a bank and how fast it is flown (in the ship's own units); how far ahead the ship is at its end (px): in the first, and before a pass along it, at its side */
  turn: { r: [80, 86], soft: [28, 40], v: [1.45, 2.15], to: { first: 860, deck: 860, side: 720 } }, from: { bow: 0, stern: PI, port: PI / 2, starboard: -PI / 2 }, passK: { bow: 2.5, stern: 2.5, port: 1.9, starboard: 1.9 }, side: { y: 185, wide: 1.6, out: [110, 160], volleys: [175, 265, 355, 445], end: 510, pad: 28, to: 80 }, half: 88, hard: { main: 3.4, aa: 3.4, side: 3, core: 4 }, /* (so close, shots do more) */ chain: [4, 7], /* (a side's battery goes up when so many of its guns are gone, one gun every so many frames) */ core: { y: 150, stay: 600 }, /* (the last pass: the core stays in reach so long) */
  deck: { v: 1.6, slow: 0.8, near: 3.2, fast: 4.5, to: 270 },
  /* the big turrets' heavy shells, as in the Broadside: while the ship runs for the open sea, and again as the player comes towards it out of a curve (near); [step, kind, how many rows]. n: from the ring to the shell; gap: half as wide as the way
     through a row; follow, lock: how long a salvo follows the ship, how long it then stands still. No turret left, no shells */
  shells: { high: [[960, 'hunt'], [1050, 'rows', 3], [1200, 'hunt'], [1290, 'rows', 3], [1410, 'hunt']], near: { stern: [[1, 'rows', 2], [66, 'hunt']], bow: [[1, 'rows', 2], [66, 'hunt']], port: [[1, 'hunt'], [50, 'rows', 1]], starboard: [[1, 'hunt'], [50, 'rows', 1]] }, n: 84, step: 40, gap: 44, follow: 40, lock: 46, kill: 8 },
  /* the planes that fly the curves with the player: [when, as a part of the curve; how they come: 'vee' from its outer side, 'pass' from behind, overtaking; how many] */
  wing: [[[0.06, 'vee', 5], [0.34, 'pass', 2]], [[0.05, 'vee', 5], [0.22, 'pass', 4], [0.42, 'vee', 3]]],
  blow: [[3, 0, 7, 0], [4, 0, 10, 3], [9, 26, 18, 8]], /* (a part shot off, by its size: the frames the clock stands still, runs at half speed, the shake, the flash) */
  die: 420, /* (how long it burns until the level is won. It is not taken away then: it lies there afloat while the medals are gathered and through the last shot (FIN), and only then goes under: main.js, levSink) */
  hp: { side: 24, funnel: 34, tower: 62 }, pay: { side: 500, funnel: 1000, tower: 3000 }, tower: { y: 0, w: 6.4, h: 5.8 }, funnels: [[-15.9, 5.4, 7]],
  /* what no gun can fire through: [x, z, half width, half length], in the hull's own units: the houses amidships; for the outer turrets the inner ones too */
  solid: [0, 0.4, 12, 35.4], inner: [[0, 52, 7, 7], [0, -60, 7, 7]], train: 2.3 };
const SIDE = { z: [-86, -66, -46, -26, -6, 14, 34, 54], ripple: 4, muzzle: 19, r: 11, lead: 46, near: 300, far: 84, shore: Math.max(322, H - 78) }; /* (far: how far inland its shells still fall; shore: how low on the screen the beach is held) */
const sb = { marks: [], cols: [], wet: 0, dry: 0, fired: 0, heavy: 0 }; let shoreY = null;
const levK = e => e.lv ? e.lv.K : 1, levAt = (e, lx, ly) => { const c = Math.cos(e.hd), s = Math.sin(e.hd), K = levK(e); return [e.x + (lx * c - ly * s) * K, e.y + (lx * s + ly * c) * K]; };
{ const real = placeTankParts; placeTankParts = function (e) { real.apply(this, arguments); if (e.kind !== 'ship' || !e.lv) return; const K = levK(e); BOSS.ship.hull = [0, 0, 34 * K, 114 * K]; for (const p of e.parts) { p.ox *= K; p.oy *= K; if (p.hw0 === undefined) { p.hw0 = p.hw; p.hh0 = p.hh; } const across = (p.k === 'side' || p.k === 'tower' || p.k === 'funnel') && Math.abs(Math.sin(e.hd)) > 0.7; p.hw = (across ? p.hh0 : p.hw0) * K; p.hh = (across ? p.hw0 : p.hh0) * K; if (e.lv.run === 2 && window.fvPart) { const q = window.fvPart(e, p); if (q) { p.ox = q[0] - e.x; p.oy = q[1] - e.y; p.hw = across ? p.hh0 * q[3] : p.hw0 * q[2]; p.hh = across ? p.hw0 * q[2] : p.hh0 * q[3]; if (e.lv.st === 'side' && p.k === 'side') p.hw *= LEV.side.wide; } } levAim(e, p); } levStop(e); /* (here, not in the fight's own tick: that one rests while the ship sails off) */ }; }
{ const real = hullOver; hullOver = function (b, x, y, r) { const K = levK(b); return K === 1 ? real.apply(this, arguments) : real.call(this, b, b.x + (x - b.x) / K, b.y + (y - b.y) / K, r / K); }; }
function levStart(e) {
  const m = e.parts.find(p => p.k === 'core').maxhp / 170, add = (k, ox, oy, hw, hh, o) => e.parts.push(Object.assign({ k, ox, oy, bx: ox, by: oy, hw, hh, hp: LEV.hp[k] * m, maxhp: LEV.hp[k] * m, ang: PI / 2, cd: 1e9, hit: 0, dead: false, off: true }, o));
  const A = LEV.high, dir = nearShip(W / 2, 0).x < W / 2 ? 1 : -1; let x = 0, y = 0; for (let t = 1; t <= A.come[1]; t++) { const [h, v] = levCourse(t); x -= Math.sin(h) * dir * v; y += Math.cos(h) * v; } /* (its course in: laid from its berth backwards, so that it sails every yard of it) */
  e.far = 2000; /* (the game takes away what is far beside the screen) */ e.x = W / 2 + dir * A.x - x; e.y = A.y + BY * 0.25 - y;
  e.lv = { st: 'high', run: 1, lap: 0, t: 0, dir, K: LEV.K[1], low: 1, v: 0, hw: 0, kick: 0, px: e.x, py: e.y, vx: 0, vy: 0, sd: dir, out: 0, rec: SIDE.z.map(() => 0), roll: 0, rw: 0, from: 'bow', yaw: 0, bank: 0, gone: false };
  LEV.funnels.forEach(([y, w, h], i) => add('funnel', 0, y, w, h, { i })); add('tower', 0, LEV.tower.y, LEV.tower.w, LEV.tower.h, { i: 0 }); for (const s of [-1, 1]) SIDE.z.forEach((z, i) => add('side', s * (shipHalf(z) + 9), z, 8, 6, { i, s }));
}
/* the guns' arcs. A big turret turns to 130 degrees from its own end of the ship and no further; and no gun fires while the ship's own houses, or a turret of its own, stand between it and the player: those aft have to wait until one
   comes from the side or from astern */
const cuts = (x0, y0, x1, y1, [cx, cy, w, h]) => { let a = 0, b = 1; for (const [p, d, c, r] of [[x0, x1 - x0, cx, w], [y0, y1 - y0, cy, h]]) { if (Math.abs(d) < 1e-6) { if (Math.abs(p - c) > r) return false; continue; } const u = (c - r - p) / d, v = (c + r - p) / d; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); } return a < b; };
function levSees(e, p) { const t = player; if (!t || t.dead) return true; const K = levK(e), q = e.lv.run === 2 && window.fvPose ? window.fvPose(K) : { x: K, z: K }, c = Math.cos(e.hd), s = Math.sin(e.hd), dx = t.x - e.x, dy = t.y - e.y, x = (dx * c + dy * s) / q.x, y = (-dx * s + dy * c) / q.z; return !cuts(p.bx, p.by, x, y, LEV.solid) && !(p.k === 'main' && LEV.inner.some(r => r[1] !== p.by && r[1] * p.by > 0 && cuts(p.bx, p.by, x, y, r))); }
function levAim(e, p) { if (p.dead || (p.k !== 'main' && p.k !== 'aa')) return; if (p.k === 'main') { const mid = e.hd + (p.by > 0 ? PI / 2 : -PI / 2), d = angDiff(mid, p.ang); if (Math.abs(d) > LEV.train) p.ang = mid + Math.sign(d) * LEV.train; } p.masked = !levSees(e, p); if (p.masked) p.cd = Math.max(p.cd, 10); }
/* nothing flies through the tower or the funnel while they stand: neither the enemy's shots nor the player's */
function levStop(e) { const S = e.parts.filter(p => (p.k === 'tower' || p.k === 'funnel') && !p.dead).map(p => [e.x + p.ox, e.y + p.oy, p.hw, p.hh]), inside = (x, y, r) => S.some(q => Math.abs(x - q[0]) < q[2] + r && Math.abs(y - q[1]) < q[3] + r), hit = b => inside(b.x, b.y, 1) || inside(b.x + (b.vx || 0), b.y + (b.vy || 0), 1); /* (where it is, and where it will be when the picture is drawn) */ if (!S.length) return;
  for (let i = world.ebul.length - 1; i >= 0; i--) { const b = world.ebul[i]; if (hit(b)) { world.ebul.splice(i, 1); e.lv.stopped = (e.lv.stopped || 0) + 1; if (e.lv.stopped % 3 === 0) smokePuff(b.x, b.y); } }
  if (!levLow(e)) for (let i = world.shots.length - 1; i >= 0; i--) if (hit(world.shots[i])) { world.shots.splice(i, 1); if (gf % 6 === 0) sfx('ping'); } }
const levLow = e => e.lv.st === 'deck' || e.lv.st === 'side', isGun = p => p.k === 'main' || p.k === 'aa' || p.k === 'side', levGunsLeft = e => e.parts.filter(p => isGun(p) && !p.dead);
const levOpen = e => !e.lv || (levLow(e) && !levGunsLeft(e).length);
/* from where the next pass comes: round the ship, wherever guns are left; with none left, bow or stern on, to the core */
function levNext(e) {
  const G = levGunsLeft(e), O = ['bow', 'stern', 'port', 'starboard'], L = e.lv; if (!G.length) return L.from === 'bow' ? 'stern' : 'bow'; const has = { bow: G.some(p => p.k === 'aa' || (p.k === 'main' && p.by > 0)), stern: G.some(p => p.k === 'aa' || (p.k === 'main' && p.by < 0)), port: G.some(p => p.k === 'side' && p.s > 0), starboard: G.some(p => p.k === 'side' && p.s < 0) };
  for (let i = 1; i <= 4; i++) { const k = O[(O.indexOf(L.from) + i) % 4]; if (has[k]) return k; } return 'bow';
}
/* its course off the coast: [heading, speed] at the step t */
const levCourse = t => { const A = LEV.high, S = (a, b) => { const u = clamp((t - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); }, a = S(...A.come), mix = (q, b) => q[0] + (q[1] - q[0]) * a + (q[2] - q[1]) * b; return [mix(A.ang, S(A.off, A.veer)), mix(A.v, S(...A.full))]; };
/* a way for the plane, seen from the ship: from [x, y, heading] to [x, y, heading], in the ship's own units: a bend, a straight, a bend, or three bends, whichever way round is shortest, with the bank put on and taken off softly.
   Returns its length and the pose at every hundredth part of it; it begins and ends exactly there */
function levPlan(p0, p1, r, w) {
  const N = 300, dir = a => [Math.cos(a), Math.sin(a)], mod = a => { a = ((a % TAU) + TAU) % TAU; return a > TAU - 1e-4 ? 0 : a; }, [ax, ay] = dir(p0[2]), [bx, by] = dir(p1[2]), sx = p0[0] + ax * w, sy = p0[1] + ay * w; let ex = p1[0] - bx * w, ey = p1[1] - by * w, out;
  for (let go = 0; go < 4; go++) { let best = null; const take = (...P) => { const n = P.reduce((v, [k, l]) => v + l, 0); if (!best || n < best.n) best = { n, P }; }; /* (P: the parts: [which way it turns, or 0; how long]) */
    for (const a of [-1, 1]) for (const b of [-1, 1]) { const x0 = sx - a * r * ay, y0 = sy + a * r * ax, dx = ex - b * r * by - x0, dy = ey + b * r * bx - y0, d = Math.hypot(dx, dy), g = Math.atan2(dy, dx);
      if (a === b || d >= 2 * r) { const h = g + (a === b ? 0 : a * Math.asin(2 * r / d)); take([a, r * mod(a * (h - p0[2]))], [0, a === b ? d : Math.sqrt(d * d - 4 * r * r)], [b, r * mod(b * (p1[2] - h))]); }
      if (a === b && d < 4 * r) for (const m of [-1, 1]) { const q = m * Math.acos(d / (4 * r)), h0 = g + q + a * PI / 2, h1 = g + PI - q + a * PI / 2; take([a, r * mod(a * (h0 - p0[2]))], [-a, r * mod(a * (h0 - h1))], [a, r * mod(a * (p1[2] - h1))]); } } /* (three bends: out to one side and back the other way, to come back the way one went) */
    const { n, P } = best, L = n + 2 * w, turned = s => { let v = p0[2]; s -= w; for (const [k, l] of P) { v += k * clamp(s, 0, l) / r; s -= l; } return v; }, soft = s => { let v = 0, m = 0; for (let k = -8; k <= 8; k++) { const q = 1 + Math.cos(k * PI / 9); v += q * turned(s + k * w / 9); m += q; } return v / m; };
    out = { L, at: [] }; let x = p0[0], y = p0[1]; for (let i = 0; i <= N; i++) { if (i) { const q = dir(soft(L * (i - 0.5) / N)); x += q[0] * L / N; y += q[1] * L / N; } out.at.push([x, y, soft(L * i / N)]); }
    const fx = p1[0] - x, fy = p1[1] - y; if (go < 3) { ex += fx; ey += fy; } else out.at.forEach((q, i) => { const u = i / N, k = u * u * (3 - 2 * u); q[0] += fx * k; q[1] += fy * k; }); }
  return out;
}
/* the plane turns, by itself, along such a way: the ship is put where it is seen from there, and grows as the plane comes down to it */
function levTurn(e) {
  const L = e.lv, t = L.t, T = LEV.turn, p = player, cx = W / 2, cy = 350, spin = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; world.waveCd = Math.max(world.waveCd, 60);
  if (t === 1) {
    const to = L.to = levNext(e), K1 = LEV.passK[to], deck = to === 'bow' || to === 'stern', D = L.lap ? T.to[deck ? 'deck' : 'side'] : T.to.first, h1 = LEV.from[to], a = spin(cx - e.x, cy - e.y, -e.hd), b = spin(0, D, -h1), k = L.K; L.v1 = LEV.deck.near;
    const plan = L.plan = levPlan([a[0] / k, a[1] / k, -e.hd - PI / 2], [b[0] / K1, b[1] / K1, -h1 - PI / 2], T.r[L.lap ? 1 : 0], T.soft[L.lap ? 1 : 0]); L.n = Math.round(plan.L / T.v[L.lap ? 1 : 0]); L.K0 = k; L.K1 = K1; L.D = D; L.v0 = clamp(L.vy / k, 0, 2); L.sx = L.vx; L.sy = L.vy - L.v0 * k; L.s0 = 0; world.ebul.length = 0; sfx('horn'); }
  if (t === 1) { L.turn = Math.sign(L.plan.at[300][2] - L.plan.at[0][2]) || 1; L.group = 0; } const G = LEV.wing[L.lap ? 1 : 0]; while (L.group < G.length && t >= G[L.group][0] * L.n) levWing(e, G[L.group][1], G[L.group++][2]);
  const n = L.n, u = t / n, l = L.plan.L, s = l * u * u * (3 - 2 * u) + n * L.v0 * u * (1 - u) ** 2 + n * L.v1 / L.K1 * u * u * (u - 1), i = clamp(s / l * 300, 0, 300), j = Math.min(299, i | 0), q = L.plan.at[j].map((v, m) => v + (L.plan.at[j + 1][m] - v) * (i - j)), was = L.yaw, wasK = L.K, k = u * u * (3 - 2 * u), slip = t * (1 - u) ** 3;
  L.K = L.K0 + (L.K1 - L.K0) * k; e.hd = -(q[2] + PI / 2); L.yaw = L.hw - e.hd; const o = spin(q[0] * L.K, q[1] * L.K, e.hd); e.x = cx - o[0] + L.sx * slip; e.y = cy - o[1] + L.sy * slip; /* (slip: how the ship was drifting across the view as the curve began dies away) */
  levSwing(L.yaw - was, L.K / wasK); L.bank = clamp((L.yaw - was) * 40, -1, 1); world.scrollV = world.scrollTarget = clamp((s - L.s0) * L.K / levSea(L), 0, 3.4); L.s0 = s; if (p && !p.dead) { p.x += (cx - p.x) * 0.02; p.y += (cy - p.y) * 0.015; p.bank = L.bank; }
  if (t === Math.round(n * 0.6)) haptic('warn');
  if (t >= n) { L.from = L.to; L.bank = 0; e.x = cx; e.y = cy - L.D; L.v = L.v1; L.gone = false; L.fz = undefined; if (L.lap % 2 === 0) world.enemies.push(E('pod', { x: W / 2 + rnd(-50, 50), y: -16, bossPod: true })); levGo(e, L.to === 'bow' || L.to === 'stern' ? 'deck' : 'side'); }
  placeTankParts(e); levGuns(e);
}
/* how much faster than the game's own ground the sea goes by, seen from lower down (main.js: seaFrame) */
const levSea = L => 1 + (L.low - 1) * 0.8;
/* while the player is low over the ship the camera keeps to its middle line: a ship so near and so far below would slide about under a camera that moves; and the player stays where it sees */
let camLock = 0;
{ const real = vfCam; vfCam = function () { const c = real.apply(this, arguments); return camLock > 0 ? Math.round(c + ((VF.W - SW) / 2 - c) * camLock) : c; }; }
{ const real = vfHold; vfHold = function (q) { real.apply(this, arguments); if (camLock > 0) { const w = (W / 2 - 8) + (LEV.half - W / 2 + 8) * camLock; q.x = clamp(q.x, W / 2 - w, W / 2 + w); } }; }
/* one gun of the side sd (its place i along the hull) fires; the shell comes down where its ring is */
function sideGun(e, sd, i, vi) {
  const L = e.lv, z = SIDE.z[i], gun = e.parts.find(p => p.k === 'side' && p.s === sd && p.i === i), [x, y] = L.run === 2 ? [e.x + gun.ox, e.y + gun.oy + 16] : levAt(e, sd * (shipHalf(z) + SIDE.muzzle), z), a = sd > 0 ? e.hd : e.hd + PI; if (gun.dead || vfOffScreen(x)) return false;
  const m0 = world.ebul.length; eshot(x, y, a, bspeed() * 0.95, 'B'); const b = world.ebul[world.ebul.length - 1]; L.rec[i] = 1; L.rw += sd * 0.0017; sb.fired++; B.events.push({ k: 'Qgun', x, wy: y - world.scroll, a }); feel.shake = Math.max(feel.shake, 4);
  if (world.ebul.length > m0 && b.vy > 0.2) { const goal = SIDE.near + (Math.min(H - 12, SIDE.shore + SIDE.far) - SIDE.near) * ((i * 0.618 + vi * 0.31) % 1), n = Math.max(SIDE.lead, Math.round((goal - y) / b.vy)); sb.marks.push({ x: x + b.vx * n, wy: y + b.vy * n - world.scroll - world.scrollV * n, t: SIDE.lead - n, n: SIDE.lead, r: SIDE.r, b, flat: true, big: i % 2 === 0 }); }
  return true;
}
function sideVolleys(e, t, V) { let kick = 0; V.forEach((v0, vi) => { const d = t - v0; if (d < 0 || d % SIDE.ripple || d / SIDE.ripple >= SIDE.z.length) return; const n = d / SIDE.ripple; if (sideGun(e, e.lv.sd, vi % 2 ? SIDE.z.length - 1 - n : n, vi)) { kick += 0.9; if (n % 2 === 0) sfx('cannon'); } if (!n) { sfx('gboom'); haptic('big'); } }); return kick; }
/* the turrets' heavy shells: rings on the water, which come nearer with it, and columns where they strike. The two kinds are the Broadside's */
function levFire(e, kind, rows) {
  const A = LEV.shells, live = e.parts.filter(p => p.k === 'main' && !p.dead), G = live.filter(p => !p.masked), p = player && !player.dead ? player : { x: W / 2, y: 350 }, sc = world.scroll, sea = world.scrollV * levSea(e.lv); if (!live.length) return;
  for (const g of (G.length ? G : live).slice(0, 2)) B.events.push({ k: 'Qheavy', x: e.x + g.ox, wy: e.y + g.oy - sc, a: g.ang, up: e.lv.run === 2, size: levK(e) }); e.lv.rw += (e.lv.sd || 1) * 0.004; e.lv.heavy = (e.lv.heavy || 0) + 1; sfx('cannon'); sfx('bigboom'); feel.shake = Math.max(feel.shake, 6); haptic('big'); if (!muted && actx) tone(1250, 1.2, 'sine', 0.018, 420);
  const put = (x, y, o) => sb.marks.push(Object.assign({ x, at: y, v: sea, wy: y - sea * (o.n - o.t) - sc, r: BROAD.r, heavy: true }, o)); /* (at: where on the screen it strikes; v: how fast it comes nearer with the sea) */
  if (kind === 'hunt') { [[0, 0], [-34, -26], [34, -26], [-34, 26], [34, 26]].forEach(([ox, oy], i) => put(p.x + ox, p.y + oy, { ox, oy, t: 0, n: A.follow + A.lock + i * 2, free: true, big: i < 2 })); return; }
  const near = e.lv.st !== 'high', lo = near ? W / 2 - 58 : 74, hi = W - lo; let g = clamp(p.x + (Math.random() < 0.5 ? 1 : -1) * rnd(20, 50), lo, hi);
  for (let k = 0; k < rows; k++) { for (let i = 0, x = k % 2 ? BROAD.space / 2 : 0; x <= W; x += BROAD.space, i++) if (Math.abs(x - g) > A.gap + BROAD.r - 4) put(x, 350 - (rows - 1 - k) * (near ? 0 : 60), { t: -k * A.step, n: A.n, big: i % 3 === 0 });
    g = clamp(g + (g < W / 2 - 40 ? 1 : g > W / 2 + 40 ? -1 : Math.random() < 0.5 ? 1 : -1) * rnd(32, 52), lo, hi); }
}
function levShells(e, plan) { for (const [t, kind, rows] of plan) if (e.lv.t === t) levFire(e, kind, rows); }
/* the step of a heavy shell's ring, and of the water it throws up: both lie on the sea, which goes by faster than the game's own ground the lower one flies */
function heavyTick(m, sc, p, live, sea) {
  const A = LEV.shells; m.t++; if (m.free && m.t < A.follow && live) { const k = m.t < A.follow - 12 ? 0.16 : 0.07; m.x += (p.x + m.ox - m.x) * k; m.at += (p.y + m.oy - m.at) * k; } m.v = sea; m.wy = m.at - sea * (m.n - m.t) - sc; if (m.free && m.t === A.follow && !m.ox && !muted && actx) tone(620, 0.07, 'square', 0.03, 620);
  if (m.t >= m.n) { m.done = true; { const b = flagship(); if (b && hullOver(b, m.x, m.wy + sc, m.r)) return; } /* (never on its own deck) */ heavyHit(sb.cols, m); const o = sb.cols[sb.cols.length - 1]; o.heavy = true; sb.heavy++; }
}
/* the planes that fly the curves with the player, the same way, at the same bank: they come in from the outer side of the curve, or from behind, hold their places ahead for a while, weaving, and are off again before it ends. They do not fire: they are there to be shot at */
function levWing(e, kind, n) {
  const L = e.lv, out = L.turn > 0 ? -1 : 1, far = L.group > 1 ? 44 : 0; for (let i = 0; i < n; i++) { const k = i - (n - 1) / 2, vee = kind === 'vee', x0 = vee ? W / 2 + out * (170 + i * 16) : W / 2 + (i % 2 ? 1 : -1) * (74 + (i >> 1) * 15), y0 = vee ? 250 + i * 12 : H + 26 + i * 16;
    const f = mkFighter(x0, y0, -PI / 2, 1.5, { arc: { t: 0, kind, n: vee ? 80 : 95, x0, y0, sx: vee ? W / 2 + k * 30 : W / 2 + k * 42, sy: vee ? 96 - far + Math.abs(k) * 20 : 168 + Math.abs(k) * 8, f: rnd(0, TAU), v: 0 } }); f.fireAt = -1; f.boom = false; f.far = 700; world.enemies.push(f); } sfx('whistle');
}
function arcStep(e) {
  const a = e.arc, b = flagship(), L = b && b.lv, on = L && L.st === 'turn' && !b.dying, x = e.x, y = e.y, t = ++a.t, u = clamp(t / a.n, 0, 1), k = u * u * (3 - 2 * u), way = on ? L.bank : 0; if (!on || L.t > L.n - 92) a.off = (a.off || 0) + 1;
  const w = k * (1 - clamp((a.off || 0) / 60, 0, 1)); a.v = a.off ? Math.min(7, a.v + 0.09) : 0; a.up = (a.up || 0) + a.v; e.x = a.x0 + (a.sx - a.x0) * k + Math.sin(t * 0.04 + (a.kind === 'vee' ? 0 : a.f)) * 24 * w + way * 16 * k; e.y = a.y0 + (a.sy - a.y0) * k + Math.sin(t * 0.027 + a.f) * 7 * w - a.up;
  const vx = e.x - x, vy = e.y - y; if (t > 1) e.h += clamp(angDiff(e.h, Math.atan2(vy - 4.5, vx)), -0.05, 0.05); e.bank = (e.bank || 0) + (clamp(way * 1.35 + vx * 0.3, -1.7, 1.7) - (e.bank || 0)) * 0.12; if (e.y < -620) e.dead = true;
}
{ const real = ENT.fighter.update; ENT.fighter.update = function (e) { return e.arc && !e.crash ? arcStep(e) : real.apply(this, arguments); }; }
/* what the plane leaves on the sea or falls into it, while it turns: it goes round with the water (a: how far the plane has turned, k: how much nearer the sea has come) */
function levSwing(a, k) {
  const c = Math.cos(-a) * k, s = Math.sin(-a) * k, sc = world.scroll, go = (x, y) => [W / 2 + (x - W / 2) * c - (y - 350) * s, 350 + (x - W / 2) * s + (y - 350) * c]; for (const o of [...sb.cols, ...sb.marks]) { const q = go(o.x, o.wy + sc); o.x = q[0]; o.wy = q[1] - sc; }
  for (const o of world.enemies) if (o.arc && o.crash) { const q = go(o.x, o.y), f = clamp(o.ct / 60, 0, 1); o.x += (q[0] - o.x) * f; o.y += (q[1] - o.y) * f; o.h -= a * f; }
}
function levGuns(e) { const L = e.lv; L.rec = L.rec.map(v => v * 0.94); for (const p of e.parts) { if (p.k === 'side' && !p.dead) p.off = !(p.s === L.sd && L.out > 0.8); if ((p.k === 'tower' || p.k === 'funnel') && !p.dead) p.off = !levLow(e); } }
function levCrush(e) { for (const o of world.enemies) if (!o.dead && o.ground && CRUSHABLE.has(o.type) && hullOver(e, o.x, o.y, Math.min(o.hw, 8))) crushShip(o); }
/* off the coast */
function levHigh(e) {
  const L = e.lv, A = LEV.high; if (L.t === A.out[0] && !hasT()) L.t--; /* (it waits for a player who has just been shot down) */ const t = L.t, [h, v] = levCourse(t), was = e.hd || 0; e.mt = Math.max(1, t - A.ready); if (e.reactRam) e.reactDone = true;
  e.hd = L.hw = h * L.dir; L.px -= Math.sin(e.hd) * v; L.py += Math.cos(e.hd) * v; const c = Math.cos(e.hd), s = Math.sin(e.hd), sd = L.sd = L.dir; if (t > A.off) { world.scrollTarget = A.scroll[t < A.scroll[2] ? 0 : 1]; /* (slowly while it comes about, so that it is not flown over) */ L.py += world.scrollV; }
  L.kick *= 0.93; e.x = L.px - sd * c * L.kick; e.y = L.py - sd * s * L.kick; L.rw += (-(t > 1 ? e.hd - was : 0) * (0.4 + v) * 17 - L.roll) * 0.004 - L.rw * 0.05; L.roll += L.rw; /* (it leans, and rocks when the guns fire) */
  if (t === 60 || t === A.off + 1) { sfx('horn'); haptic('warn'); } if (t === A.out[0]) sfx('charge'); L.out = clamp((t - A.out[0]) / (A.out[1] - A.out[0]), 0, 1) * (1 - clamp((t - A.shut[0]) / (A.shut[1] - A.shut[0]), 0, 1));
  L.kick += sideVolleys(e, t, A.volleys); placeTankParts(e); levGuns(e); levCrush(e); levShells(e, LEV.shells.high);
  if (t === A.low) L.run = 2; if (t >= A.end) { L.run = 2; levGo(e, 'turn'); return false; } return t > A.ready;
}
/* the magazines: guns at one end of the ship, or in one side, are fed from one. Once both turrets of that end, or half of that side's guns, are gone, it goes up and takes the rest with it, one after the other */
const LEV_MAG = [['THE FORWARD MAGAZINE', p => p.by > 0 && (p.k === 'main' || p.k === 'aa')], ['THE AFTER MAGAZINE', p => p.by < 0 && (p.k === 'main' || p.k === 'aa')], ['THE PORT BATTERY', p => p.k === 'side' && p.s > 0], ['THE STARBOARD BATTERY', p => p.k === 'side' && p.s < 0]];
function levMag(e) {
  const L = e.lv, M = L.mag || (L.mag = LEV_MAG.map(() => null)); LEV_MAG.forEach(([name, own], i) => {
    if (M[i] === 'done') return; const G = e.parts.filter(own), live = G.filter(p => !p.dead);
    if (!M[i]) { const go = i < 2 ? !live.some(p => p.k === 'main') : G.length - live.length >= LEV.chain[0]; if (!go) return; if (!live.length) { M[i] = 'done'; return; } M[i] = { t: 0 }; feel.shake = Math.max(feel.shake, 12); sfx('bigboom'); haptic('big'); }
    if (++M[i].t % LEV.chain[1] === 0 && live.length) { const p = live[0]; B.inChain = true; try { p.off = false; damagePart(e, p, 9999); } finally { B.inChain = false; } boom(e.x + p.ox, e.y + p.oy, 20, 'a'); feel.shake = Math.max(feel.shake, 7); }
    if (!e.parts.some(p => own(p) && !p.dead)) M[i] = 'done'; });
}
function levGo(e, st) { const L = e.lv; L.st = st; L.t = 0; L.out = 0; }
BOSS.ship.move = function (e) { if (!e.lv) levStart(e); const L = e.lv, x = e.x, y = e.y, r = levMove(e); L.vx = e.x - x; L.vy = e.y - y; return r; };
function levMove(e) {
  const L = e.lv, core = e.parts.find(p => p.k === 'core'), t = ++L.t; if (L.run > 1) L.low += (LEV.K[2] - L.low) * 0.03;
  if (L.st === 'high') return levHigh(e); if (e.reactRam) e.reactDone = true;
  L.roll += L.rw = L.rw * 0.95 - L.roll * 0.004;
  world.waveCd = Math.max(world.waveCd, 60); /* (one thing at a time, and no plane out of nowhere before the horizon) */ if (L.st === 'turn') { levTurn(e); return false; }
  levShells(e, LEV.shells.near[L.from]); const D = LEV.deck; world.scrollTarget = clamp((L.v + (L.from === 'stern' ? 1 : L.from === 'bow' ? -1 : 0) * 0.7) / levSea(L), 0.3, 3); /* (the ship makes way through the water, and the plane flies faster) */ const seen = q => e.y + q.oy, goal = levGunsLeft(e).filter(q => q.k !== 'side').concat(levOpen(e) && !core.dead ? [core] : []);
  if (L.st === 'deck') { /* it comes towards the player and passes below from end to end: fast until its first guns are near and once the last is behind; with the core open it stays until that is done for */
    L.sd = 0; const stay = levOpen(e) && !core.dead && t < LEV.core.stay; const ys = goal.map(seen), v = stay ? clamp((LEV.core.y - seen(core)) * 0.05, 0, D.fast) : !ys.length || Math.min(...ys) > H + 10 || Math.max(...ys) < 40 ? (t < 170 ? D.near : D.fast) : levOpen(e) ? D.slow : D.v; L.v += (v - L.v) * 0.04; e.x = W / 2; e.y += L.v; placeTankParts(e); if (e.y > H + D.to) { L.lap++; levGo(e, 'turn'); return false; } }
  else { /* at its side: it lies across the way, sails slowly on, and fires in volleys, until these guns are gone or it is let go; then the player flies over it */
    const A = LEV.side, sd = L.sd = L.from === 'port' ? 1 : -1, G = e.parts.filter(q => q.k === 'side' && q.s === sd), live = G.filter(q => !q.dead); if (t > A.end || !live.length) L.gone = true;
    const y = G.reduce((a, q) => a + seen(q), 0) / G.length, v = L.gone ? 3 : clamp((A.y - y) * 0.03, -0.5, D.near); L.v += (v - L.v) * 0.06; e.y += L.v; const sz = window.fvPose ? window.fvPose(L.K).z : L.K; if (live.length) { const z = live.map(q => q.by), lo = Math.min(...z), hi = Math.max(...z), m = (lo + hi) / 2, h = Math.max(0, (hi - lo) / 2 - A.pad); L.fz = m + h * (1 - 2 * clamp((t - A.out[1]) / (A.end - A.out[1] - 60), 0, 1)); } /* (it steams on, so that each gun left comes before the player) */ if (L.fz !== undefined) e.x += clamp((W / 2 + L.fz * sz * sd - e.x) * 0.03, -1.6, 1.6);
    if (t === A.out[0]) sfx('charge'); L.out = L.gone ? Math.max(0, L.out - 0.02) : clamp((t - A.out[0]) / (A.out[1] - A.out[0]), 0, 1); placeTankParts(e); if (!L.gone) sideVolleys(e, t, A.volleys); if (e.y > H + A.to) { L.lap++; levGo(e, 'turn'); return false; } }
  levGuns(e); levCrush(e);
  const p = player; if (p && !p.dead) for (const o of e.parts) if ((o.k === 'tower' || o.k === 'funnel') && !o.dead && Math.abs(p.x - e.x - o.ox) < o.hw && Math.abs(p.y - e.y - o.oy) < o.hh) hitShip('tower');
  return true;
}
Object.assign(BOSS.ship, {
  tick(e, core) { if (e.lv && !e.dying) levMag(e); core.armored = !levOpen(e); },
  /* the core lies under its armour until every gun is gone. What cannot be reached cannot be hurt, not by a nova either: the guns in the side that is turned away or still behind their ports, the tower from high above */
  deflect(e, p) { if (!e.lv || B.inChain || (p.k === 'core' ? levOpen(e) : !p.off)) return false; if (p.k === 'core') { if (gf % 6 === 0) sfx('ping'); p.hit = 2; } return true; },
  damageScale(e, p) { return B.inNova ? (p.k === 'side' ? 0.8 : 1) /* (half of a side gun, never the whole row) */ : e.lv && e.lv.run === 2 && LEV.hard[p.k] || 1; },
  /* the turrets are still while the broadside is fired; nothing fires from beyond the screen; close above the deck, nothing fires from behind either */
  holdFire(e, py) { return (e.lv && e.lv.st === 'high' && e.lv.t > LEV.high.out[0] - 40 && (e.lv.t < LEV.high.shut[1] || e.lv.t > LEV.high.calm)) || py < 8 || py > H - 26 || (levK(e) > 1 && player && py > player.y - 20) ? 14 : 0; },
  /* close to: fewer shots, bigger ones, and only once the barrels point at the ship */
  mainFire(e, p, mz, sp) { const K = levK(e), px = e.x + p.ox; if (vfOffScreen(px) || p.masked || Math.abs(angDiff(p.ang, aim(px, e.y + p.oy))) > 0.2) { p.cd = 12; return; } const [bx, by] = mz(16 * K); if (K > 1) p.cd = Math.round(p.cd * 1.5);
    for (const k of K > 1 ? [-0.5, 0.5] : [-1, 0, 1]) eshot(bx, by, p.ang + k * (K > 1 ? 0.2 : 0.12), sp * (K > 1 ? 0.85 : 0.95), 'B'); flash(bx, by, 5); smokePuff(bx, by); B.events.push({ k: 'Qgun', x: bx, wy: by - world.scroll, a: p.ang, by: p.by, up: e.lv && e.lv.run === 2 }); feel.shake = Math.max(feel.shake, 2); sfx('cannon'); },
  /* a part shot off: the bigger it is, the harder it goes: a turret with what lies under it, the tower and the funnel with a crash when they come down. In a magazine's chain (inChain) the first blow has stopped the clock already */
  partLost(e, p) {
    p.at = gf; const v = LEV.pay[p.k], x = e.x + p.ox, y = e.y + p.oy; if (v) { addScore(v); label(x, y, String(v)); checkExtend(); } p.fall = player && player.x > x ? 1 : -1; if (!e.lv || p.k === 'core') return;
    const big = p.k === 'main' || p.k === 'tower' || p.k === 'funnel', n = big ? 3 : p.k === 'aa' ? 2 : 1, K = levK(e), [stop, slow, shake, flashN] = LEV.blow[n - 1]; B.events.push({ k: 'Iblow', x, wy: y - world.scroll, n, K, up: e.lv.run === 2, side: p.k === 'side' ? p.s : 0, part: p.k }); e.lv.rw += (p.ox >= 0 ? 1 : -1) * 0.004 * n; e.lv.blows = (e.lv.blows || 0) + 1;
    feel.shake = Math.max(feel.shake, shake); if (!B.inChain) { feel.hitStop = Math.max(feel.hitStop, stop); feel.slowT = Math.max(feel.slowT, slow); feel.flashFx = Math.max(feel.flashFx, flashN); } sfx(big ? 'bigboom' : 'gboom'); haptic(big ? 'big' : 'gkill'); if (!muted && actx) tone(big ? 92 : 130, big ? 0.9 : 0.4, 'sine', big ? 0.16 : 0.09, big ? 26 : 45);
    if (big) for (let i = 0; i < 5; i++) world.later.push({ at: gf + 9 + i * 8, fn: () => { if (e.dead) return; const q = [e.x + p.ox + rnd(-14, 14) * K, e.y + p.oy + rnd(-14, 14) * K]; boom(q[0], q[1], i === 2 ? 26 : 16, 'a'); sfx('boom'); feel.shake = Math.max(feel.shake, 6); } }); if (p.k === 'tower' || p.k === 'funnel') world.later.push({ at: gf + 60, fn: () => { feel.shake = Math.max(feel.shake, 16); sfx('bigboom'); sfx('gboom'); haptic('big'); } });
  },
  /* beaten, it does not blow up and vanish: a last great explosion amidships, then it burns from end to end, still afloat; only after the last shot (FIN) does it settle by the stern, roll over and go under */
  dyingFrames: LEV.die,
  breakup(e) {
    if (!e.lv) return false; const t = e.lv.die = (e.lv.die || 0) + 1; e.dying = 60; const s0 = e.lv.sunk || 0, s1 = e.lv.sunk = s0 + (e.lv.free || fin && fin.e === e && fin.t >= FIN.pass ? 2.7 : 0); /* (it stays afloat, burning, until the last shot has been played) */ const K = levK(e), at = z => { const c = Math.cos(e.hd), s = Math.sin(e.hd), x = rnd(-14, 14); return [e.x + (x * c - z * s) * K, e.y + (x * s + z * c) * K]; };
    if (t < 380 && t % (t < 150 ? 9 : 22) === 0) { const [x, y] = at(rnd(-96, 96)); boom(x, y, t < 150 && Math.random() < 0.4 ? 30 : 18, 'a'); sfx('boom'); feel.shake = Math.max(feel.shake, t < 150 ? 5 : 3); }
    if (t === 100) { B.events.push({ k: 'Iblow', x: e.x, wy: e.y - world.scroll, n: 4, K, up: e.lv.run === 2, side: 0, part: 'core' }); for (let i = -2; i <= 2; i++) { const [x, y] = at(i * 40); boom(x, y, 40, 'a'); } feel.hitStop = 10; feel.shake = 20; feel.flashFx = 12; sfx('bigboom'); sfx('gboom'); haptic('boss'); if (!muted && actx) tone(80, 1.8, 'sine', 0.2, 22); }
    if ([90, 420, 700].some(q => s0 < q && s1 >= q)) { sfx('gboom'); feel.shake = Math.max(feel.shake, 8); if (!muted && actx) tone(70, 1.6, 'sawtooth', 0.035, 38); } /* (its hull groans) */
    if (t === LEV.die && e.onDead) fate(e, 'fs', () => e.onDead(e)); return true;
  },
  dyingDrift(e) { e.y += e.lv ? world.scrollV * clamp((e.lv.die || 0) / 240, 0.1, 1) : 0.12; /* (it loses its way, and lies still in the water) */ world.scrollTarget = SCROLL * 0.6; if (e.lv) { e.lv.out = Math.max(0, e.lv.out - 0.02); } },
});
{ const real = BOSS.ship.coreFire; BOSS.ship.coreFire = function (e, p, px, py, core, others, sp) { if (!e.lv || e.lv.run < 2) return real.apply(this, arguments); if (core.armored) { p.cd = 60; return; } p.cd = Math.round(72 * fireSlow()); e.spin += 0.31; for (let i = 0; i < 9; i++) eshot(px, py, e.spin + i * TAU / 9, sp * 0.72, 'B'); flash(px, py, 5); sfx('cannon'); }; }
/* (what leviathan3d.js draws) */
B.LEV = LEV; B.lev = () => { const e = world.enemies.find(q => q.type === 'boss' && q.kind === 'ship' && !q.dead), L = e && e.lv; if (!L) return null; const one = p => ({ dead: !!p.dead, at: p.at || 0, fall: p.fall || 1, hp: Math.max(0, p.hp / p.maxhp), hit: p.hit > 0, off: !!p.off, x: e.x + p.ox, y: e.y + p.oy, hw: p.hw, hh: p.hh });
  return { id: e.__fv, from: L.from, yaw: L.yaw, bank: L.bank, st: L.st, run: L.run, lap: L.lap, t: L.t, K: L.K, low: L.low, to: L.to, sv: world.scrollV || 0, x: e.x, y: e.y, hd: e.hd || 0, dying: !!e.dying, dieT: e.dying ? L.die || 0 : -1, sinkT: L.sunk || 0, open: levOpen(e), left: bossLeft(e), tower: one(e.parts.find(p => p.k === 'tower')), funnels: e.parts.filter(p => p.k === 'funnel').map(one), sides: e.parts.filter(p => p.k === 'side').map(p => ({ s: p.s, i: p.i, ...one(p) })), guns: e.parts.filter(p => p.k === 'main' || p.k === 'aa').map(p => ({ k: p.k, ...one(p) })), core: one(e.parts.find(p => p.k === 'core')) }; };
/* a heavy shell strikes: a column of water, or a crater with the earth it throws up */
function heavyHit(L, m) { const wet = B.water(m.x, m.wy); L.push({ x: m.x, wy: m.wy, t: 0, r: m.r, hot: [], land: !wet }); B.events.push({ k: wet ? 'Qhit' : 'Qland', x: m.x, wy: m.wy, r: m.r, big: m.big }); if (m.big) { sfx(wet ? 'boom' : 'gboom'); feel.shake = Math.max(feel.shake, wet ? 4 : 6); } return wet; }
function sideTick() {
  const p = player, live = p && !p.dead, sc = world.scroll, b = flagship(); { const low = B.lowCity || (b && b.lv && b.lv.run === 2 && !b.dying) || towOf() ? 1 : 0; camLock = clamp(camLock + clamp(low - camLock, -0.012, 0.012), 0, 1); } if (app.state !== 'play') return; if (!world.bossSpawned) { sb.marks.length = sb.cols.length = 0; shoreY = null; }
  const sea = b && b.lv ? world.scrollV * levSea(b.lv) : world.scrollV; if (!b) sb.marks = sb.marks.filter(m => !m.heavy); /* (beaten: none comes down any more) */ for (const o of sb.cols) if (o.heavy) o.wy += sea - world.scrollV;
  for (const m of sb.marks) { if (m.heavy) { heavyTick(m, sc, p, live, sea); continue; } if (!world.ebul.includes(m.b)) { m.done = true; continue; } { const n = m.n - m.t; m.b.vx = (m.x - m.b.x) / n; m.b.vy = (m.wy + sc + world.scrollV * n - m.b.y) / n; } /* (whatever the ground does under it, it comes down in its ring) */ if (++m.t >= m.n) { m.done = true; world.ebul.splice(world.ebul.indexOf(m.b), 1); if (heavyHit(sb.cols, m)) sb.wet++; else sb.dry++; } }
  sb.marks = sb.marks.filter(m => !m.done); for (const o of sb.cols) if (++o.t <= (o.heavy ? LEV.shells.kill : BROAD.kill) && live && Math.hypot(p.x - o.x, p.y - o.wy - sc) < o.r) hitShip('broadside'); sb.cols = sb.cols.filter(o => o.t < BROAD.stand);
  /* the coast: the screen stays with the beach behind the player until the first broadside is over */
  if (!b || !run.sortie || !run.sortie.coast) return; if (shoreY === null) { shoreY = -1; for (let y = H + 40; y > 150; y -= 4) if (!B.water(W / 2, y - sc)) shoreY = y - sc; }
  if (shoreY === -1 || b.shoreOff) return; if (!b.lv || b.lv.st !== 'high' || b.lv.t > LEV.high.off) { b.shoreOff = !!b.lv; return; } world.scrollTarget = shoreY + sc >= SIDE.shore ? 0 : 0.5;
}
/* the level's last shot (drawn by finale3d.js): once the medals are in, the player's plane is taken out of the player's hands and seen from the front as it flies out of the fire and smoke of the wreck. pass: the step at which it is past the camera; the wreck begins to sink then; banner: STAGE CLEAR; skip: from when on
   a touch or a key cuts to there */
const FIN = B.FIN = { pass: 210, banner: 330, skip: 45 }; let fin = null, finN = 0;
{ const real = startExit; startExit = function () { const e = world.enemies.find(q => q.type === 'boss' && q.kind === 'ship' && q.lv && q.dying && !q.dead), p = player; if (!e || fin || !p || p.dead || p2) { if (e && !fin) e.lv.free = true; /* (no last shot: it may sink at once) */ return real.apply(this, arguments); }
  world.collect = null; world.ebul.length = world.shots.length = 0; fin = { t: 0, id: ++finN, run, e, x: p.x, y: p.y }; for (const q of world.enemies) if (q !== e) q.dead = true; sfx('charge'); }; }
function finTick() {
  if (!fin) return; const p = player; if (fin.run !== run || !world.enemies.includes(fin.e) || !p) { fin = null; return; } if (app.state !== 'play' || app.results || app.congrats) return; const t = ++fin.t;
  world.waveCd = world.groundCd = 99; if (t <= FIN.banner) { p.exitT = 80; p.inv = 60; p.x = fin.x; p.y = fin.y; } if (t === 62 || t === 94 || t === 126 || t === 156) { sfx(t === 62 ? 'bigboom' : 'gboom'); feel.shake = Math.max(feel.shake, t === 62 ? 10 : 6); haptic('big'); } if (t === FIN.pass - 16) boostOutSfx(); if (t === FIN.pass) haptic('boss');
  if (t === FIN.banner) { p.exitT = 0; p.y = -60; clearBanner(); }
}
B.fin = () => fin ? { t: fin.t, id: fin.id, pass: FIN.pass, x: fin.e.x, wy: fin.e.y - world.scroll, hd: fin.e.hd || 0 } : null;
B.finSkip = () => { if (fin && fin.t >= FIN.skip && fin.t < FIN.banner - 1) fin.t = (fin.t < FIN.pass ? FIN.pass : FIN.banner) - 1; };
/* The Sand Colossus, this page's own fight (level 2 on its new land). The game's fight was one long retreat; now:
   it comes in a film shot (filmTick, 'leap') and stands before the player at once; it backs away firing (the game's own fight, st 'fight'), whips up its sandstorm at 85 %;
   once its first main gun is gone (after COL.first steps at the latest), and again as its core is down to COL.jump, it turns, drives off the map at one side (off) and comes back through the air (warn: the lane shows where; air: the only time it rams), lands in its own crater and skids to rest above the ship and lies there for COL.stun steps, its hatches
   blown open: nothing fires, and it takes COL.soft times the damage (down). It backs away (back), and from then on its great turret also locks on: three lines, then three salvos of three (gun). The second storm at 45 %, the last stand at 30 %, as in the game.
   A gun shot off goes with a blow of its own, and the clock stops for a moment (B.hold: the 3D page's loop asks it).
   Beaten, it does not flash and turn black: it burns where it stands, the ground stands still, and once the medals are in, the last shot ('end') blows its great turret into the sky. The wreck stays until the level is left.
   The film shots are drawn by colossus-film3d.js, everything in them follows from the step t. leap: crest: it breaks over the dune; down: it lands (the boss is there from this step on); n: back to the player. end: boom: the turret goes; thud: it comes down; banner: STAGE CLEAR.
   In both the player's plane is held where it is, nothing fires and nothing can hurt it; from `skip` on a touch or a key cuts ahead */
const COL = B.COL = { rumble: 130, jump: 0.66, first: 1200, off: 3, turn: 0.024, stun: 170, soft: 2, y: 112, die: 190, medals: 200, blow: { aa: [2, 4, 14, 10], mortar: [2, 4, 14, 10], main: [3, 8, 26, 16] }, leap: { crest: 56, down: 262, n: 350, skip: 30 }, end: { boom: 118, thud: 318, banner: 372, skip: 45 } };
let fm = null, fmN = 0;
const colossusNow = () => world.enemies.find(e => e.type === 'boss' && e.kind === 'fortress' && !e.dead) || null, colOn = () => !!(B.land3 && run.sortie && run.sortie.level === CHASE.level && !run.sortie.daily);
const filmClear = () => { world.ebul.length = world.shots.length = 0; for (const e of world.enemies) if (e.type !== 'boss') e.dead = true; }; /* (the stage is theirs alone: nobody else flies, stands or shoots there) */
function filmStart(k) {
  const p = player; fm = { k, t: 0, id: ++fmN, run, x: p.x, y: p.y }; filmClear(); world.scrollTarget = 0; world.scrollV = 0;
  if (k === 'leap') { fm.cx = clamp(vfCam() + SW / 2, 84, W - 84); fm.wy = COL.y + BY - world.scroll; prewarmBoss(world.curTheme); }
  else { const e = fm.e = colossusNow(), c = e.parts.find(q => q.k === 'core'); e.hd = 0.44; placeTankParts(e); c.ang = e.hd + PI / 2; fm.cx = e.x; fm.wy = e.y - world.scroll; }
}
function filmTick() {
  if (!fm) { const e = world.collect && colossusNow(); if (e && e.co) world.collect.t = Math.min(world.collect.t, COL.medals); /* (it does not wait long for the medals) */ return; } const p = player, t = fm.t + 1, C = COL[fm.k]; if (fm.run !== run || !p || (fm.e && !world.enemies.includes(fm.e))) { fm = null; return; } if (app.state !== 'play' || app.results || app.congrats) return; fm.t = t;
  world.waveCd = world.groundCd = 99; world.scrollTarget = 0; world.scrollV = 0; filmClear(); const hum = (f, l, v, to) => { if (!muted && actx) tone(f, l, 'sine', v, to); };
  if (fm.k === 'leap') {
    p.exitT = 80; p.inv = 60; p.x = fm.x; p.y = fm.y; if (t < C.crest) feel.shake = Math.max(feel.shake, 2 + 3 * t / C.crest);
    if (t === C.crest) { sfx('roar'); sfx('bigboom'); haptic('big'); feel.shake = 12; } if (t === C.crest + 40) hum(150, 2.2, 0.12, 40); if (t === C.down - 34) hum(60, 0.9, 0.12, 120);
    if (t === C.down) { world.bossSpawned = true; spawnBoss(); const e = colossusNow(); e.x = fm.cx; e.y = fm.wy + world.scroll; e.hd = 0; e.mt = 1; e.co = { st: 'land', t: 0 }; placeTankParts(e); colDown(e, fm.wy); }
    if (t === C.n - 26) sfx('charge'); if (t >= C.n) { p.exitT = 0; p.inv = 100; p.x = fm.x; p.y = fm.y; fm = lp = null; world.scrollTarget = SCROLL; world.waveCd = world.groundCd = 240; } return;
  }
  const e = fm.e; if (t <= C.banner) { p.exitT = 80; p.inv = 60; p.x = fm.x; p.y = fm.y; } if (t < C.boom && t % 17 === 0) { sfx('boom'); feel.shake = Math.max(feel.shake, 3); }
  if (t === C.boom - 46) { sfx('charge'); hum(60, 1, 0.12, 190); } if (t === C.boom - 30) boostOutSfx(); if (t === C.boom) { e.co.blown = true; feel.shake = 22; feel.flashFx = 10; sfx('bigboom'); sfx('gboom'); haptic('boss'); hum(84, 2.4, 0.22, 20); }
  if (t === C.thud) { feel.shake = 18; sfx('bigboom'); haptic('big'); hum(70, 0.9, 0.2, 28); } if (t === C.banner) { p.exitT = 0; p.y = -60; clearBanner(); }
}
/* it comes down out of the air: the crater, what stood there, the shock */
function colDown(e, wy) { B.events.push({ k: 'shell', x: e.x, wy, r: CHASE.leap.r, wet: B.water(e.x, wy) }); feel.shake = Math.max(feel.shake, 20); sfx('bigboom'); sfx('gboom'); haptic('big'); worksBlast(e.x, wy, 40); const c0 = ch; ch = ch || { lured: 0, tanks: [] }; wreckAll((x, y, w) => Math.abs(x - e.x) < CHASE.hl && Math.abs(y - wy) < CHASE.hw + w * 0.5); ch = c0; }
B.film = () => fm ? { k: fm.k, t: fm.t, id: fm.id, x: fm.cx, wy: fm.wy, hd: fm.e ? fm.e.hd : 0, ...COL[fm.k] } : null;
{ const real = B.finSkip; B.finSkip = () => { real(); if (!fm || fm.t < COL[fm.k].skip) return; const C = COL[fm.k], to = fm.k === 'leap' ? [C.down, C.n] : [C.boom, C.banner]; for (const q of to) if (fm.t < q - 1) { fm.t = q - 1; return; } }; }
{ const real = startExit; startExit = function () { const e = colossusNow(), p = player; if (!e || !e.co || !e.dying || fm) return real.apply(this, arguments); if (!p || p.dead || p2) { e.co.free = true; return real.apply(this, arguments); } /* (no film without the player: it blows up as it stands) */ world.collect = null; filmStart('end'); }; }
/* the clock stands still for a moment, then runs at half speed (the game's own feel.hitStop and feel.slowT, which its loop uses and this page's did not): only in this fight */
B.hold = () => { if (!colossusNow() || !colossusNow().co || fm) return false; if (feel.hitStop > 0) { feel.hitStop--; return true; } if (feel.slowT > 0) { feel.slowT--; return !!(feel.slowT & 1); } return false; };
const coGun = () => { const e = colossusNow(), g = e && !e.dying && e.co && e.co.gun; if (!g || !(g.aim > 0)) return null; const c = e.parts.find(p => p.k === 'core'); return { aim: g.aim, ang: g.ang, px: e.x + c.ox, py: e.y + c.oy }; };
{
  const F = BOSS.fortress, real = { move: F.move, coreFire: F.coreFire, damageScale: F.damageScale };
  F.move = function (e) {
    if (!e.co) { if (!colOn()) return real.move.apply(this, arguments); e.co = { st: 'come', t: 0 }; } e.far = 2000; /* (the game takes away what is far beside the screen) */ const o = e.co, core = e.parts.find(p => p.k === 'core'), sc = world.scroll, p = player; o.t++; const go = st => { o.st = st; o.t = 0; };
    if (o.st === 'come') { const r = real.move.apply(this, arguments); if (r) go('fight'); return r; }
    if (o.st === 'land') { e.moving = false; e.y += world.scrollV; e.stun = 2; if (fm) o.t = Math.min(o.t, COL.leap.n - COL.leap.down); else if (o.t > COL.leap.n - COL.leap.down + 30) { go('fight'); e.stun = 0; } return true; }
    if (o.st === 'fight') { const why = !o.jn ? o.t > COL.first || e.parts.some(q => q.k === 'main' && q.dead) : o.jn === 1 && core.hp < core.maxhp * COL.jump; o.ask = why && !e.last && !e.storm && !(e.calm > 0) && !core.dead && core.hp > core.maxhp * 0.32 ? (o.ask | 0) + 1 : 0; if (o.ask > 50 && o.t > 200) { o.jn = (o.jn | 0) + 1; o.jumped = true; o.near = o.hit = false; o.ask = 0; o.sd = e.x > vfCam() + SW / 2 ? 1 : -1; o.gun = null; go('off'); sfx('roar'); } else return real.move.apply(this, arguments); }
    if (!e.last && core.hp < core.maxhp * 0.2) core.hp = core.maxhp * 0.2; e.moving = true; world.waveCd = Math.max(world.waveCd, 60);
    if (o.st === 'off') { const want = -o.sd * PI / 2; e.hd += clamp(angDiff(e.hd, want), -COL.turn, COL.turn); const k = 1 - Math.min(1, Math.abs(angDiff(e.hd, want)) / 1.1), v = COL.off * k * Math.min(1, o.t / 40); e.x += -Math.sin(e.hd) * v; e.y += Math.cos(e.hd) * v * 0.6 + world.scrollV; placeTankParts(e); if (e.x < -110 || e.x > W + 110) { go('warn'); o.dir = -o.sd; o.tx = p.x; o.wy = underShip(p.x, p.y)[1] - CHASE.leap.lead; e.hd = -o.dir * PI / 2; placeTankParts(e); } return true; }
    const L = CHASE.leap, x0 = o.dir > 0 ? -60 : W + 60; e.stun = 2;
    if (o.st === 'warn') {
      if (o.t < L.aim && p && !p.dead) { o.wy += (underShip(p.x, p.y)[1] - L.lead - o.wy) * 0.16; o.tx += ((o.dir > 0 ? clamp(p.x, 170, W - 80) : clamp(p.x, 80, W - 170)) - o.tx) * 0.16; }
      e.x = o.dir > 0 ? -140 : W + 140; e.y = seenG(vfCam() + SW / 2, o.wy)[1]; placeTankParts(e); feel.shake = Math.max(feel.shake, 0.8 + 2.6 * o.t / L.warn); if (o.t % 18 === 0 && !muted && actx) tone(58 + o.t * 0.2, 0.3, 'sawtooth', 0.05, 40); if (o.t >= L.warn) { go('air'); sfx('roar'); } return true; }
    if (o.st === 'air') {
      const f = o.t / L.air; e.x = lerp(x0, o.tx, f); o.up = Math.max(0.01, 4 * L.up * f * (1 - f) + 18 * (1 - f)); o.pitch = -0.42 * (1 - 2 * f); e.y = seenG(clamp(e.x, 0, W), o.wy)[1]; placeTankParts(e); feel.shake = Math.max(feel.shake, 2);
      if (p && !p.dead) { const dx = Math.abs(p.x - e.x), dy = Math.abs(p.y - e.y); if (dx < CHASE.hl - 4 && dy < CHASE.hw - 4) { if (hitShip('colossus')) o.hit = true; } else if (dx < CHASE.hl + 10 && dy < CHASE.hw + 26) o.near = true; }
      if (f >= 1) { go('down'); o.up = o.pitch = 0; e.y = o.wy + sc; colDown(e, o.wy); if (o.near && !o.hit && p && !p.dead) { addScore(CHASE.near[1]); label(p.x, p.y - 18, '+' + CHASE.near[1]); } } return true; }
    if (o.st === 'down') { world.scrollTarget = o.t > COL.stun - 30 ? SCROLL : 0; if (o.t === 1) o.y1 = Math.max(90, Math.min(e.y, p ? p.y : H) - 128); e.x = clamp(e.x + o.dir * 2.4 * Math.max(0, 1 - o.t / 26), 62, W - 62); if (o.t < 70) e.y += (o.y1 - e.y) * 0.075; else e.y += world.scrollV; /* (it skids on, slewing round, and comes to rest above the ship, where the ship can get at it) */ if (o.t > 22) e.hd += clamp(angDiff(e.hd, 0), -0.014, 0.014); e.moving = o.t < 26; placeTankParts(e); if (o.t > COL.stun) go('back'); return true; }
    e.stun = 0; /* back */ { e.hd += clamp(angDiff(e.hd, 0), -0.014, 0.014); e.y -= Math.min(1.2, o.t * 0.03) * Math.cos(e.hd); placeTankParts(e); if (e.y < COL.y + BY + 20) { go('fight'); e.wp = null; } return true; }
  };
  F.tick = function (e, core) {
    const o = e.co, g = o && o.gun; if (!g) return; if (core.dead || e.last || e.storm || e.stun > 0) { o.gun = null; return; } core.ang = g.ang; core.cd = Math.max(core.cd, 30);
    if (g.aim > 0) { g.aim--; return; } if (g.t++ % 9 === 0) { const a = g.ang + [0, CHASE.fan, -CHASE.fan][g.n], k = Math.cos(a), s = Math.sin(a), x = e.x + core.ox, y = e.y + core.oy; if (hasT()) for (const l of [-6, 0, 6]) eshot(x + k * 38 - s * l, y + s * 38 + k * l, a, bspeed() * CHASE.fast, 'B'); flash(x + k * 40, y + s * 40, 6); feel.shake = Math.max(feel.shake, 6); sfx('cannon'); if (++g.n > 2) { o.gun = null; core.cd = Math.round(100 * fireSlow()); } }
  };
  F.coreFire = function (e, p) { const o = e.co; if (o && o.jumped && !e.last && !o.gun && (o.gn = (o.gn | 0) + 1) % 2) { o.gun = { aim: CHASE.aimT, ang: p.ang, t: 0, n: 0 }; p.cd = 30; sfx('charge'); return; } return real.coreFire.apply(this, arguments); };
  F.damageScale = function (e, p) { return (real.damageScale ? real.damageScale.apply(this, arguments) : 1) * (e.co && e.co.st === 'down' ? COL.soft : 1); };
  F.partLost = function (e, p) {
    if (!e.co) return; const q = COL.blow[p.k], x = e.x + p.ox, y = e.y + p.oy; if (!q) return; const [n, stop, slow, shake] = q; B.events.push({ k: 'Iblow', x, wy: y - world.scroll, n, K: 1, land: true, up: false, side: 0, part: p.k }); feel.shake = Math.max(feel.shake, shake); feel.hitStop = Math.max(feel.hitStop, stop); feel.slowT = Math.max(feel.slowT, slow); sfx(n > 2 ? 'bigboom' : 'gboom'); haptic(n > 2 ? 'big' : 'gkill'); if (!muted && actx) tone(n > 2 ? 92 : 130, n > 2 ? 0.9 : 0.4, 'sine', n > 2 ? 0.16 : 0.09, 30);
    if (n > 2) for (let i = 0; i < 4; i++) world.later.push({ at: gf + 9 + i * 8, fn: () => { if (e.dead) return; boom(e.x + p.ox + rnd(-10, 10), e.y + p.oy + rnd(-10, 10), i === 2 ? 24 : 15, 'g'); sfx('boom'); feel.shake = Math.max(feel.shake, 6); } });
  };
  F.breakup = function (e) {
    const o = e.co; if (!o) return false; const t = o.die = (o.die || 0) + 1, at = (a, b) => { const c = Math.cos(e.hd), s = Math.sin(e.hd); return [e.x + a * c - b * s, e.y + a * s + b * c]; }; e.dying = 60; e.moving = false; o.up = 0; world.scrollTarget = 0; e.y += world.scrollV; if (e.storm) e.storm = null;
    const blow = (n, a, b) => { const [x, y] = at(a, b); B.events.push({ k: 'Iblow', x, wy: y - world.scroll, n, K: 1, land: true, up: false, side: 0, part: 'core' }); };
    if (t === 1) blow(3, 0, -6); if (t === 60) { blow(3, 14, -46); feel.shake = Math.max(feel.shake, 14); sfx('gboom'); haptic('big'); } if (t === 120) { blow(3, -26, 30); feel.shake = Math.max(feel.shake, 14); sfx('gboom'); haptic('big'); }
    if (t < 400 && !fm && t % (t < 150 ? 11 : 26) === 0) { const [x, y] = at(rnd(-34, 34), rnd(-46, 46)); boom(x, y, t < 150 && Math.random() < 0.4 ? 26 : 16, 'g'); sfx('boom'); feel.shake = Math.max(feel.shake, t < 150 ? 5 : 3); }
    if (o.free && !o.blown) { o.blown = true; blow(4, 0, -6); feel.shake = 22; sfx('bigboom'); haptic('boss'); } if (t === COL.die && e.onDead) fate(e, 'fs', () => e.onDead(e)); return true;
  };
}
B.SIDE = SIDE; B.sideGuns = () => sb;
B.BROAD = BROAD;
B.broadside = () => br && (br.st === 'broad' || br.cols.length) ? { st: br.st, t: br.t, marks: br.marks, cols: br.cols, gaps: br.gaps, kill: BROAD.kill, stand: BROAD.stand, salvos: br.salvos, lured: br.lured, stopped: br.stopped } : null;
B.shells = () => B.broadside() || (sb.marks.length || sb.cols.length ? { drift: (q => q && q.lv ? world.scrollV * (levSea(q.lv) - 1) : 0)(flagship()), marks: sb.marks, cols: sb.cols, kill: BROAD.kill, stand: BROAD.stand } : null); /* (what broadside3d.js draws) */
function landTick() {
  const S = run.sortie, P = S && S.plan, D = P && P.land3; if (!S || !S.coast || !D || !D.coast || S.planFor !== world.stageBaseP || world.bossSpawned) { la = null; return; } if (la && (la.P !== P || la.run !== run)) la = null;
  if (!la) la = { P, D, run, st: 'sea', t: 0, wave: 0, landed: 0, lost: 0, saved: 0, died: 0, fallen: 0, landedT: 0, hits: 0, foes: [], fly: [], slots: new Set(), spots: new Set(), shadow: null, storm: 0, more: 0, nsafe: 0, dmg: [], gapT: 0, ht: 0, due: [], boats: [], men: [], tanks: [], shots: [], mark: null, away: false, guns: D.guns.map((g, i) => ({ i, x: g.x, wy: S.planY0 - g.y, cx: g.cx, cwy: S.planY0 - g.cy, s: g.s, k: 'rest', t: 0, wait: i ? 130 : 40, n: i, a: PI / 2, L: 0, s0: 0, crack: 0, out: null })) };
  if (app.state !== 'play' || app.results || app.congrats || app.cont > 0 || app.resumeT > 0) return;
  const w = la, sc = world.scroll, g0 = w.guns[0].wy + sc; w.t++;
  if (w.st === 'sea') { if (!w.wave && g0 > Math.min(-170, H - LAND.fleet) && g0 < -160) laFleet(); if (g0 > H * 0.6) { w.st = 'over'; S.wingU = S.wingU === Infinity ? 1e-4 : S.wingU; } else if (g0 > -150) { world.scrollTarget = SCROLL; w.st = 'run'; w.t = 0; laGarrison(); if (!w.wave) laWave(); } laBoats(); return; } /* (flown in past it: only the Wing) */
  if (w.st === 'over') return; if (g0 > LAND.go) for (const b of w.boats) b.sail = 0;
  if (w.st === 'run') { const gy = w.guns[0].wy + sc, slow = laLive() && gy > 58 && w.t < LAND.limit; if (w.t % 300 === 0 && w.wave < LAND.waves && laLive()) laWave(); if (slow) world.scrollTarget = SCROLL * LAND.slow; else if (w.slowed) world.scrollTarget = SCROLL; w.slowed = slow;
    if (!laLive() || gy > H * 0.8) { w.st = 'won'; w.t = 0; world.scrollTarget = SCROLL * 0.45; const n = laLive() ? 2 : w.landed >= 8 ? 4 : 3; w.due = []; LANE.big.forEach((d, i) => laBoat(D.shore.mx + d, n, i * 70)); } if (w.st === 'run' && w.due.length) laDue(); }
  else if (w.st === 'won') { const F = D.duel, all = !w.boats.some(b => b.big && (b.k === 'go' || b.k === 'land' && b.load > 0)), A = laAlive();
    if (all && !w.free && A.length < 4 && w.more < 3) { w.more++; const x = LANE.big.map(d => D.shore.mx + d).find(x => !w.boats.some(b => b.big && laAfloat(b) && Math.abs(b.tx - x) < 30)); if (x) laBoat(x, 3); } else if (all && !w.free || w.t > 1700 && !w.free) { w.free = w.t; world.scrollTarget = SCROLL; } /* (too few tanks came through: another craft brings more) */
    if (!F || w.free && A.length < 2 && w.t > 1700) { if (w.free && w.t > w.free + 520) { w.st = 'hunt'; w.ht = 0; w.quota = Math.max(1, A.length); S.wingU = 1e-4; } } /* (no field, or no tanks: straight to the Wing) */
    else if (w.free && sc > laStage() - 80) laMeet(); }
  else if (w.st === 'meet' || w.st === 'duel') { world.scrollTarget = clamp((laStage() - sc) * 0.012, 0, SCROLL); if (w.t % 24 === 12 && w.t < BATTLE.late) laSecond(); laBattle(); const A = laAlive(), E2 = laFoeT();
    if (w.st === 'meet' && (w.t > 760 || w.t > 260 && E2.filter(e => e.lf.path.length < 2).length >= Math.min(3, E2.length) && A.filter(t => t.path && t.path.length < 2).length >= 2)) { w.st = 'duel'; w.t = 0; }
    if (!E2.length) laJoy(); }
  else if (w.st === 'joy') { world.waveCd = Math.max(world.waveCd, 60); if (w.t % 22 === 20) { const t = laAlive().filter(t => !t.paid)[0]; if (t) { t.paid = true; addScore(LAND.pay.tank); label(t.x, t.wy + sc - 16, '+' + LAND.pay.tank); } } if (w.t === 90) laColumn(); world.scrollTarget = w.t > 170 ? SCROLL * 0.6 : 0; if (w.t >= BATTLE.joy) laShade(); laBattle(); }
  else if (w.st === 'shade') { world.waveCd = Math.max(world.waveCd, 60); world.scrollTarget = SCROLL * 0.4; const u = w.t / BATTLE.shade; w.shadow = { x: W / 2 + 40 * Math.sin(u * 2.2 - 1), wy: H + 130 - (H + 330) * Math.pow(u, 1.25) - sc, a: -0.14 + 0.2 * u }; if (w.t >= BATTLE.shade) { w.shadow = null; w.st = 'hunt'; w.ht = 0; w.quota = Math.max(1, laAlive().length); S.wingU = 1e-4; } }
  else if (w.st === 'hunt') { world.scrollTarget = SCROLL * 0.5; laHunt(); if (w.st === 'after') world.scrollTarget = SCROLL; } else if (w.st === 'after' && !w.tanks.some(t => t.k === 'go') && w.men.length === 0) { /* (the wrecks scroll away by themselves) */ }
  laReach(['meet', 'duel', 'joy'].includes(w.st)); laGuns(); laBoats(); laFoes(); laMen(); laTanks(); if (['won', 'meet', 'duel', 'joy'].includes(w.st)) laBursts();
}
/* where the ground stands during the battle: the river across the middle of the upper half */
const laStage = () => H * BATTLE.line - lyOf(la.D.duel.y1);
B.LAND = LAND;
B.landing = () => la && (la.st !== 'sea' || la.boats.length) && la.st !== 'over' ? { st: la.st, t: la.t, landed: la.landed, lost: la.lost, saved: la.saved, died: la.died, hits: la.hits, dmg: la.dmg, fallen: la.fallen, quota: la.quota | 0, foes: la.foes, enemy: laFoeT().length, shadow: la.shadow, boats: la.boats, men: la.men, tanks: la.tanks, mark: la.mark && { t: la.mark.t, good: la.nsafe < Math.min(LAND.save, la.quota - 1) || la.mark.off ? la.mark.off ? 1 : Math.min(1, (la.mark.aim | 0) / LAND.flinch) : 0, x: la.mark.sx, y: la.mark.sy }, guns: la.guns.map(g => ({ i: g.i, x: g.x, wy: g.wy, cx: g.cx, cwy: g.cwy, k: g.k, t: g.t, a: g.a, L: g.L, s: g.s, mx: g.mx, my: g.my, out: g.out, crack: g.crack, gun: g.eg ? g.eg.hp : -1, chalk: g.ec ? g.ec.hp : -1, hit: g.eg ? g.eg.hit | 0 : 0, chit: g.ec ? g.ec.hit | 0 : 0 })), shots: la.shots.map(s => ({ x: s.x + s.dx * s.d * s.t / s.n, wy: s.wy + s.dy * s.d * s.t / s.n, a: s.a, end: s.t === s.n - 1 })) } : null;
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
const roams = e => { const T = TRAFFIC[e.type]; return T && !e.lf && !e.dead && !e.dying && !e.crash && !(e.type === 'sub' && (e.st === 'under' || e.st === 'break')) && !(e.type === 'cfighter' && !(e.air > 0.9)) ? T : null; };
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
/* The convoys (this page only, every level). They start and drive with room between them; once they see the ship each vehicle does something of its own, one after another down the line: it leaves the road and scatters over
   the open ground, stops while its people jump out and run, stops with a few of them firing from beside it, or drives for its life. Rifles and machine guns only draw thin tracers past the ship and hurt nobody;
   the one shot from a convoy's people that kills is the RPG: its man kneels under a blinking ring for CONVOY.wind frames, then the rocket flies straight on, and it can be shot down. The tanks' own guns stay what they were. */
const CONVOY = { space: [54, 74], near: 24, free: 46, see: 330, men: 26, wind: 56, rest: 420, rpg: 0.55 };
const CV_ROAD = new Set(['truck', 'staff', 'moto', 'acar', 'tank', 'htank']), CV_CAR = new Set(['truck', 'staff', 'moto', 'acar']);
let cvLast = '', cvRpgAt = 0, pots = [], cvOf = null;
B.convoys = { did: { scatter: 0, flee: 0, fight: 0, race: 0, hold: 0 }, rockets: 0, pots: 0 };
const inConvoy = e => e.road && CV_ROAD.has(e.type) && !e.hunt && !e.drill && !e.cv && !e.side && !e.patrol && !e.dug;
convoy = function (wy, trucks) {
  const dir = 1, n = 1 + ((Math.random() * 3) | 0), S = run.sortie, rt = S ? routePick(S, wy) : null; if (S && !rt) return; let y = wy;
  for (let i = 0; i < n; i++) {
    const twy = Math.round(y), wx = rt ? routeX(rt, twy) : roadX(twy); y -= rnd(CONVOY.space[0], CONVOY.space[1]);
    if ((rt && !routeOn(S, rt, twy)) || !placeOK(wx, twy, 16) || !roadOK(wx, twy)) continue;
    const o = { road: true, dir, lane: 0, hd: PI / 2, route: rt ? rt.id : undefined };
    if (trucks) { world.enemies.push(G('truck', wx, twy, Object.assign(o, { v: 0.32 }))); continue; }
    const heavy = (run.loop >= 1 && Math.random() < 0.3) || (i === 0 && Math.random() < 0.18), buechse = !!S && !heavy && (S.level !== 1 || (world.buechseN || 0) < 1) && Math.random() < 0.25; o.v = 0.2;
    world.enemies.push(buechse ? makeBuechse(wx, twy, o) : G(heavy ? 'htank' : 'tank', wx, twy, tankStats(o))); if (buechse) world.buechseN = (world.buechseN || 0) + 1;
  }
};
/* how much of its speed one keeps for the vehicle in front of it (1: all; 0: it waits) */
function cvRoom(e) {
  let k = 1; const c = Math.cos(e.hd === undefined ? PI / 2 : e.hd), s = Math.sin(e.hd === undefined ? PI / 2 : e.hd);
  for (const o of world.enemies) { if (o === e || !o.ground || o.dead || !CV_ROAD.has(o.type) || o.wx === undefined) continue; const dx = o.wx - e.wx, dy = o.wy - e.wy, u = dx * c + dy * s; if (u <= 0 || u > 64 || Math.abs(-dx * s + dy * c) > 13) continue; k = Math.min(k, clamp((u - TRAFFIC[e.type][2] - TRAFFIC[o.type][2] - CONVOY.near) / (CONVOY.free - CONVOY.near), 0, 1)); }
  return k;
}
const cvOpen = (x, wy) => x > 14 && x < W - 14 && huntClear(x, wy) && !/rock|cliff|mount|wall|ravine|canyon|bldg|rail/.test(terrainType(Math.floor(x), Math.floor(wy)));
function cvSide(e) { /* the side of the road it can get away to */
  const ok = d => [18, 32, 46].every(q => cvOpen(e.wx + d * q, e.wy + q * 0.7)), L = [-1, 1].filter(ok); return L.length ? L[(Math.random() * L.length) | 0] : 0;
}
/* people out of a vehicle: k of them run; with arms, some stop and fire */
function cvMen(e, n, arms) {
  if (e.empty2) return; e.empty2 = true; const p = player, rkt = arms && gf > cvRpgAt && !rookieRun() && Math.random() < CONVOY.rpg && !world.enemies.some(o => o.cvm && o.cvm.k === 'rpg'); if (rkt) cvRpgAt = gf + CONVOY.rest;
  for (let i = 0; i < n && count('troop') < CONVOY.men; i++) {
    const s = i % 2 ? 1 : -1, a = (e.hd === undefined ? PI / 2 : e.hd) + s * (PI / 2 + rnd(-0.6, 0.6)), x = e.wx + Math.cos(a) * 9, y = e.wy + Math.sin(a) * 9; if (!huntFree(x, y)) continue;
    const o = { hd: a, scared: 90 + rnd(0, 90) | 0 }; if (arms && i < 3) { o.scared = 0; o.cvm = { k: rkt && i === 0 ? 'rpg' : 'rifle', t: 0, run: 14 + rnd(0, 16) | 0, n: 0 }; }
    if (p && !arms) o.hd = a + clamp(angDiff(a, Math.atan2(e.y - p.y, e.x - p.x)), -0.7, 0.7); world.enemies.push(G('troop', x, y, o));
  }
}
function potshot(x, wy, spread = 1) { /* a tracer that goes past the ship and hits nothing */
  const p = player; if (!p || p.dead || pots.length > 40) return; const X = p.x, Y = p.y - world.scroll, a = Math.atan2(Y - wy, X - x), m = (Math.random() < 0.5 ? -1 : 1) * rnd(20, 44) * spread, d = Math.hypot(X - x, Y - wy);
  pots.push({ x, wy, tx: X - Math.sin(a) * m, twy: Y + Math.cos(a) * m, t: 0, n: Math.max(8, Math.round(d / 7)) }); B.convoys.pots++; if (!muted && actx && gf % 2 === 0) tone(190, 0.04, 'square', 0.009, 90);
}
function cvChoose(e) {
  const car = CV_CAR.has(e.type), side = cvSide(e), L = !car ? ['scatter', 'scatter', 'hold', 'race'] : e.type === 'acar' ? ['scatter', 'fight', 'fight'] : e.type === 'staff' ? ['scatter', 'race', 'flee'] : e.type === 'moto' ? ['scatter', 'race', 'fight'] : ['scatter', 'scatter', 'flee', 'fight', 'fight'];
  const can = L.filter(q => q !== 'scatter' || side), own = can.filter(q => q !== cvLast), P = own.length ? own : can, k = P[(Math.random() * P.length) | 0]; cvLast = k; B.convoys.did[k]++;
  e.cvk = { k, t: 0, side, n: k === 'scatter' ? 60 + rnd(0, 60) | 0 : k === 'hold' ? 130 + rnd(0, 90) | 0 : 0, v: e.v, a: (e.hd === undefined ? PI / 2 : e.hd) - side * rnd(0.75, 1.25), arms: Math.random() < 0.5 };
  if (k === 'scatter') { e.road = false; e.route = undefined; }
}
/* what a vehicle does once it has seen the ship; true: its own update is not wanted */
function cvAct(e) {
  const q = e.cvk, car = CV_CAR.has(e.type); q.t++;
  if (q.k === 'scatter') { if (q.t <= q.n && !q.stop) {
      const top = e.type === 'moto' ? 0.95 : car ? 0.75 : 0.5; q.v += clamp(top - q.v, -0.02, 0.02); if (car && q.t % 34 === 0) q.a += rnd(-0.35, 0.35); e.hd += clamp(angDiff(e.hd, q.a), -0.032, 0.032); const x = e.wx + Math.cos(e.hd) * q.v, y = e.wy + Math.sin(e.hd) * q.v;
      if ((q.t > 26 && !cvOpen(x + Math.cos(e.hd) * 9, y + Math.sin(e.hd) * 9)) || blockedMove(e, x - e.wx, y - e.wy)) q.stop = true; else { e.wx = x; e.wy = y; e.moving = true; if (gf % 5 === 0) world.parts.push({ kind: 'dust', layer: 'w', x: e.x - Math.cos(e.hd) * 10, y: e.y - Math.sin(e.hd) * 10, vx: rnd(-0.2, 0.2), vy: world.scrollV, life: 26, max: 26, r: 2 }); }
    } else { e.moving = false; if (car && !e.empty2) cvMen(e, e.type === 'truck' ? 5 : 2, q.arms); } }
  else if (q.k === 'flee' || q.k === 'fight') { e.moving = false; if (q.t === 16) cvMen(e, e.type === 'truck' ? 6 : 2, q.k === 'fight'); }
  if (e.type === 'acar' && q.k !== 'flee' && q.t % 70 < 24 && q.t % 6 === 0 && e.y > 0 && e.y < H - 20) potshot(e.wx, e.wy, 0.8);
  if (e.type === 'moto' && q.k === 'race' && q.t % 90 < 14 && q.t % 7 === 0 && e.y < H - 20) potshot(e.wx, e.wy);
  return q.k === 'scatter' || q.k === 'flee' || q.k === 'fight';
}
for (const t of CV_ROAD) { const real = ENT[t].update; ENT[t].update = function (e) {
  if (!B.convoys || B.convoys.off || (!e.cvk && !inConvoy(e))) return real.apply(this, arguments);
  if (t === 'moto') e.armed = false; if (t === 'acar') e.cd = 999; const p = player, car = CV_CAR.has(t);
  if (!e.cvk && !e.buechse && p && !p.dead && !p.out && hasT()) {
    if (e.cvT === undefined && e.y > 34 && e.y < H * 0.62 && e.x > vfCam() && e.x < vfCam() + SW && Math.hypot(p.x - e.x, p.y - e.y) < CONVOY.see) for (const o of world.enemies) if (o.cvT === undefined && !o.dead && inConvoy(o) && Math.hypot(o.wx - e.wx, o.wy - e.wy) < 190) o.cvT = gf + 6 + rnd(0, 16) + Math.hypot(o.wx - e.wx, o.wy - e.wy) * 0.28;
    if (e.cvT !== undefined && gf >= e.cvT && e.y > 10) cvChoose(e); }
  const q = e.cvk, own = q && cvAct(e); if (own && car) { groundPos(e); return; }
  const v = e.v, k = (own || (q && q.k === 'hold' && q.t < q.n) ? 0 : cvRoom(e)) * (q && q.k === 'race' ? 1.6 : 1); if (k === 0 && car) { e.moving = false; groundPos(e); return; } e.v = v * k; const r = real.apply(this, arguments); if (t !== 'staff') e.v = v; else e.v = clamp(e.v / k, 0.3, 0.9); if (k === 0 && !(own && q.t <= q.n && !q.stop)) e.moving = false; return r;
}; }
{ const real = ENT.troop.update; ENT.troop.update = function (e) {
  const m = e.cvm; if (!m) return real.apply(this, arguments); m.t++; const p = player, off = !p || p.dead || !hasT() || e.y > H - 26 || e.y < -10;
  if (off || m.done) { e.cvm = null; e.scared = 110; e.hd = p ? Math.atan2(e.y - p.y, e.x - p.x) + rnd(-0.6, 0.6) : Math.random() * TAU; return real.apply(this, arguments); }
  if (m.t <= m.run) { const x = e.wx + Math.cos(e.hd) * 0.7, y = e.wy + Math.sin(e.hd) * 0.7; if (huntFree(x, y)) { e.wx = x; e.wy = y; } groundPos(e); m.st = 'run'; return; }
  const a = Math.atan2(p.y - e.y, p.x - e.x), t = m.t - m.run; m.st = 'aim'; groundPos(e);
  if (m.k === 'rifle') { e.hd += clamp(angDiff(e.hd, a), -0.1, 0.1); if (t % 58 > 24 && t % 58 < 44 && t % 6 === 0) potshot(e.wx + Math.cos(e.hd) * 5, e.wy + Math.sin(e.hd) * 5); if (t > 330) m.done = true; }
  else { m.wind = Math.min(1, t / CONVOY.wind); if (t < CONVOY.wind - 12) e.hd += clamp(angDiff(e.hd, a), -0.06, 0.06); if (t === 1 && !muted && actx) tone(620, 0.08, 'square', 0.03, 620);
    if (t === CONVOY.wind) { const [x, y] = seenG(e.wx, e.wy); world.enemies.push(E('missile', { x, y, h: e.hd, v: 0.7, life: 420, rpg: true })); B.convoys.rockets++; B.events.push({ k: 'Crpg', x: e.wx, wy: e.wy, a: e.hd }); sfx('rocket'); }
    if (t > CONVOY.wind + 24) m.done = true; }
}; }
{ const real = ENT.missile.update; ENT.missile.update = function (e) { if (!e.rpg) return real.apply(this, arguments); e.v = Math.min(2.2, e.v + 0.035); e.x += Math.cos(e.h) * e.v; e.y += Math.sin(e.h) * e.v; if (--e.life <= 0 || e.x < -20 || e.x > W + 20 || e.y < -40 || e.y > H + 20) e.dead = true; }; }
function convoyTick() { if (cvOf !== world) { cvOf = world; pots = []; cvRpgAt = 0; } if (app.state === 'play') pots = pots.filter(q => ++q.t < q.n * 0.9); }
B.pots = () => pots;
/* the smallest gap between two vehicles that still drive one behind the other (tests) */
B.convoyGap = driving => { /* driving: only between vehicles on the move */ const V = world.enemies.filter(e => (!driving || e.moving) && !e.dead && inConvoy(e) && !e.cvk && e.y > -20 && e.y < H); let d = 999; for (const p of V) for (const q of V) if (p !== q && Math.abs(p.wx - q.wx) < 9) d = Math.min(d, Math.abs(p.wy - q.wy) - TRAFFIC[p.type][2] - TRAFFIC[q.type][2]); return d; };
B.rpgMen = () => world.enemies.filter(e => e.cvm && e.cvm.k === 'rpg' && !e.dead).map(e => ({ x: e.wx, wy: e.wy, a: e.hd, wind: e.cvm.wind || 0, aim: e.cvm.st === 'aim' }));
/* what leaves tracks (tanks: main.js, tankFrame) */
B.rollers = () => world.enemies.filter(e => !e.dead && e.ground && e.wx !== undefined && (CV_CAR.has(e.type) || e.type === 'ftruck') && e.y > -60 && e.y < H + 40).map(e => ({ id: e.tid || 0, x: e.wx, wy: e.wy, h: e.hd === undefined ? PI / 2 : e.hd, k: e.type }));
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
const clearAt = e => { const b = boxOf(e, e.wx, e.wy, undefined, inConvoy(e) ? 24 : 3), d = TRAFFIC[e.type][0]; return !world.enemies.some(o => o !== e && roams(o) && TRAFFIC[o.type][0] === d && boxesTouch(b, boxOf(o, o.wx, o.wy))); };
function queueTick() {
  const sc = Math.floor(world.scroll);
  if (queue.length) queue = queue.filter(e => { if (e.wy + sc > -8) { const S = run.sortie, rt = S && e.road && (e.backs = (e.backs | 0) + 1) < 5 ? sortieRoutes(S)[e.route] : null; if (rt && routeOn(S, rt, e.wy - 40)) { e.wy = Math.round(e.wy) - 40; e.wx = routeX(rt, e.wy) + (e.lane || 0); return true; } B.traffic.left++; return false; } if (!clearAt(e)) return true; groundPos(e); world.enemies.push(e); return false; });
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

/* ================= level 4's forest on the new land: what happens on the way to Ravenhold (this page's; drawn by woods3d.js)
   The Firestorm: five strips of oil and brushwood lie across the valley (plan.land3.fires). When one is well on the screen its fuse burns from side to side; then the flames shoot up to the plane's own height and stand for two
   seconds, but for the breaks in the strip, which are seen from the start. What stands in the fire burns too, the enemy's guns as well.
   The Dam: the way up the valley is barred by a dam with three iron gates; the flight stops before it, its towers fire. With all three shot in, it gives way, and the lake sweeps the valley, the tank company on the river's
   bank with it. Not broken in time, the flight goes on over it. */
const FIRE = { at: 96, fuse: 105, run: 46, high: 118, fade: 46, half: 11, gap: 27, every: 148, dmg: 40, pay: { lure: 500, all: 5000 } };
const DAM = { row: 128, hp: 34, limit: 1500, volley: 104, crack: 70, speed: 4.4, reach: 96, pay: { gate: 2000, all: 10000, drown: 800 } };
let wd = null; const woodsOn = () => !!(run && run.sortie && run.sortie.forest3 && run.sortie.plan && run.sortie.plan.land3 && run.sortie.plan.land3.forest);
const inGap = (o, x) => { const d = ((x - o.g) % FIRE.every + FIRE.every * 1.5) % FIRE.every - FIRE.every / 2; return Math.abs(d) < FIRE.gap; };
/* how high the flames stand at x, 0 .. 1 */
const fireAtX = (o, x) => { if (o.t < FIRE.fuse || inGap(o, x)) return 0; const t = o.t - FIRE.fuse - (o.dir > 0 ? x : W - x) / W * FIRE.run; return t < 0 ? 0 : t < 10 ? t / 10 : t < FIRE.high ? 1 : Math.max(0, 1 - (t - FIRE.high) / FIRE.fade); };
function fireTick(D) {
  const S = run.sortie, sc = world.scroll, p = player, live = p && !p.dead; if (!wd.fires) wd.fires = D.fires.map((q, i) => ({ i, wy: S.planY0 - q.y, t: -1, dir: i % 2 ? -1 : 1, g: 0, lit: 0 }));
  for (const o of wd.fires) { const y = o.wy + sc; if (o.t < 0) { if (y < FIRE.at - 130 || o.done) continue; if (!o.g && y > FIRE.at + 60) { o.done = true; continue; } /* (jumped past it) */ if (!o.g) { const last = wd.fires[o.i - 1]; o.g = clamp((last ? last.g : live ? p.x : W / 2) + (o.i % 2 ? 1 : -1) * rnd(44, 66), 60, W - 60); } if (y >= FIRE.at) { o.t = 0; if (!wd.told) { wd.told = true; showMsg('FIRE IN THE FOREST', 'FLY THROUGH THE GAPS', 150); } sfx('charge'); } continue; }
    o.t++; if (o.t === FIRE.fuse) { sfx('bigboom'); haptic('big'); feel.shake = Math.max(feel.shake, 9); } if (o.t > FIRE.fuse && o.t < FIRE.fuse + FIRE.high) feel.shake = Math.max(feel.shake, 1.2);
    if (o.t > FIRE.fuse) { if (live && Math.abs(p.y - y) < FIRE.half + 1 && fireAtX(o, p.x) > 0.6) { hitShip('firestorm'); wd.burnt = true; }
      if (o.t % 10 === 0) for (const e of world.enemies) if (e.ground && !e.dead && !e.dying && e.type !== 'boss' && Math.abs(e.y - y) < FIRE.half + 8 && fireAtX(o, e.x) > 0.5) { const hp = e.hp; damage(e, FIRE.dmg); if (hp > 0 && e.dead) { addScore(FIRE.pay.lure); label(e.x, e.y - 14, 'THEIR OWN FIRE +' + FIRE.pay.lure); } } }
    if (o.t > FIRE.fuse + FIRE.run + FIRE.high + FIRE.fade) { o.t = -1; o.done = true; if (o.i === wd.fires.length - 1 && !wd.burnt) { addScore(FIRE.pay.all); checkExtend(); showMsg('THROUGH THE FIRE', '+' + FIRE.pay.all, 120); } } }
  wd.burning = wd.fires.some(o => o.t >= 0);
}
function damTick(D) {
  const S = run.sortie, d = D.dam, sc = world.scroll, wy = S.planY0 - d.y, y = wy + sc, q = wd.dam || (wd.dam = { st: 'far', t: 0, wy, x: d.rx, front: null, drowned: 0 }), p = player, live = p && !p.dead; if (q.st === 'done') return; q.t++;
  if (q.st === 'far') { if (y < -70) return; for (const e of world.enemies) if (e.type === 'wing' && !e.dying && !e.leaving && e.mt) e.stay = Math.min(e.stay || 1e9, e.mt); /* (the Shadow Wing turns away before the dam) */ if (y < -40) return; q.st = 'near'; q.gates = [-44, 0, 44].map((dx, i) => { const e = G('cgate', d.rx + dx, wy + 9, { hp: DAM.hp * hpm(), quiet: true, dam: true, out: true, keep: true, noGuard: true, score: DAM.pay.gate, inner: true, cd: 1e9 }); e.hw = 17; e.hh = 11; e.damI = i; world.enemies.push(e); return e; }); return; }
  if (q.st === 'near') { if (y < DAM.row) return; q.st = 'hold'; q.t = 0; world.scrollTarget = 0; sfx('horn'); haptic('warn'); showMsg('THE DAM', 'SHOOT IN ITS GATES', 150); return; }
  world.waveCd = Math.max(world.waveCd, 60); if (q.st === 'hold') { world.scrollTarget = 0; const up = q.gates.filter(e => !e.dead && world.enemies.includes(e)); q.gates.forEach((e, i) => { if (!up.includes(e) && !q['g' + i]) { q['g' + i] = gf; feel.shake = Math.max(feel.shake, 8); } });
    if (!up.length) { q.st = 'crack'; q.t = 0; sfx('bigboom'); haptic('boss'); showMsg('IT GIVES WAY', '', 100); return; }
    if (q.t > DAM.limit) { for (const e of up) { e.dead = true; } q.st = 'done'; q.held = true; world.scrollTarget = SCROLL; showMsg('THE DAM HOLDS', '', 90); return; }
    /* its four towers: two at a time, a fan each; now and then planes over the lake */
    const s = q.t % DAM.volley; if (hasT() && q.t > 60) for (const k of [0, 1]) if (s === 20 + k * 22) { const odd = Math.floor(q.t / DAM.volley) % 2; for (const i of odd ? [0, 2] : [1, 3]) { const x = d.rx + [-66, -22, 22, 66][i], [sx, sy] = seenG(x, wy + 12); if (vfOffScreen(sx)) continue; const a = aim(sx, sy); for (const f of k ? [-0.16, 0.16] : [0]) eshot(sx, sy, a + f, bspeed() * 0.85, 'B'); flash(sx, sy, 5); } sfx('cannon'); }
    if (q.t % 420 === 200) for (const k of [-1, 0, 1]) world.enemies.push(mkFighter(clamp(d.rx - 40 + k * 34, 20, W - 20), -14 - Math.abs(k) * 14, PI / 2, 1.5)); return; }
  if (q.st === 'crack') { feel.shake = Math.max(feel.shake, 3 + 9 * q.t / DAM.crack); if (q.t % 9 === 0) boom(d.rx + rnd(-60, 60), y + rnd(-6, 14), 20, 'g'); if (q.t >= DAM.crack) { q.st = 'flood'; q.t = 0; q.front = wy; q.broke = gf; feel.shake = 18; feel.flashFx = 4; sfx('bigboom'); sfx('gboom'); } return; }
  if (q.st === 'flood') { q.front += Math.min(DAM.speed, 1 + q.t * 0.08); feel.shake = Math.max(feel.shake, 4); if (q.t % 40 === 5) sfx('gboom');
    for (const e of world.enemies) if (e.ground && !e.dead && !e.dying && e.type !== 'boss' && !e.dam && e.wy > wy && e.wy < q.front && Math.abs(e.x - D.river(S.planY0 - e.wy)[0]) < DAM.reach) { q.drowned++; e.hp = 0; damage(e, 9999); if (!e.dead) e.dead = true; addScore(DAM.pay.drown); label(e.x, e.y - 12, String(DAM.pay.drown)); }
    if (q.front + sc > H + 60 || q.t > 260) { q.st = 'ebb'; q.t = 0; addScore(DAM.pay.all); checkExtend(); showMsg('THE VALLEY IS FLOODED', '+' + DAM.pay.all, 140); world.scrollTarget = SCROLL; world.items.push(mkItem('W', d.rx - 60, 60)); } return; }
  if (q.st === 'ebb' && q.t > 900) q.st = 'done';
}
/* The Ruin's Hill, the last stronghold before the dam (forest.js, D.hill): five guns on its ledges, which join in one after the other: the flak at its foot, a turret on either shoulder, the flak on the flank, and last the one in the court, which takes most.
   All shot, the keep comes down the rock steps, and that pays. Then, or once the hill is past, the Shadow Wing comes over the valley, and the flight goes slowly as long as it is there, so that the dam waits for it. A gun left standing can still be shot then, and the keep still falls */
const KNOLL = { from: [96, 60, 60, 20, 84], tough: 3, slow: 0.7, fall: 84, pay: 5000, wait: 700 };
function knollTick(D) {
  const S = run.sortie, h = D.hill, sc = world.scroll; if (!h) { if (S.wingU === Infinity) S.wingU = 0.48; return; } const wy = S.planY0 - h.y, y = wy + sc, wing = () => world.enemies.find(e => e.type === 'wing' && !e.dead);
  let q = wd.knoll; if (!q) { const late = y > 40; q = wd.knoll = { st: 'far', t: 0, wy, x: h.x, fell: -1, guns: h.guns.map((g, i) => ({ g, wy: S.planY0 - g.y, e: world.enemies.find(e => e.knoll === i + 1) || null, met: late })) }; /* (a flight taken up again: the guns that still stand are found by their number) */
    if (late && !q.guns.some(o => o.e)) { q.st = wing() || !world.midDone ? 'wing' : 'done'; q.fell = gf - 999; if (!world.midDone) S.wingU = 1e-4; } }
  /* the last gun shot (its turret off is enough), whenever that is, the keep falls */
  if (q.fell < 0 && y < H + 60 && q.guns.every(o => o.met && (!o.e || o.e.dead || o.e.turDead))) { q.fell = gf; sfx('bigboom'); haptic('big'); boom(h.x - 5, y - 14, 24, 'g'); if (q.st === 'up') { q.st = 'fall'; q.t = 0; } }
  if (q.fell >= 0 && gf - q.fell < KNOLL.fall) { const t = gf - q.fell; feel.shake = Math.max(feel.shake, t < KNOLL.fall * 0.55 ? 2 : 6); if (t === Math.round(KNOLL.fall * 0.6)) { sfx('gboom'); boom(h.x - 5, y + 20, 22, 'g'); boom(h.x + 8, y + 46, 16, 'g'); addScore(KNOLL.pay); checkExtend(); label(h.x, y, String(KNOLL.pay)); world.items.push(mkItem('W', h.x, clamp(y, 40, H - 60))); } }
  if (q.st === 'done') return; q.t++;
  if (q.st === 'far' || q.st === 'up') {
    q.guns.forEach((o, i) => { const gy = o.wy + sc; if (!o.met && gy >= -34) { o.met = true; o.e = o.g.t === 'flak' ? makeFlak(o.g.x, o.wy) : G('bunker', o.g.x, o.wy, { ga: PI / 2, cd: 60 }); if (o.g.t !== 'flak') world.enemies.push(o.e); o.e.knoll = i + 1; if (!i) { o.e.hp *= KNOLL.tough; if (o.e.maxhp) o.e.maxhp *= KNOLL.tough; } q.st = 'up'; }
      if (o.e && !o.e.dead && gy < KNOLL.from[i]) o.e.cd = Math.max(o.e.cd, 24); });
    if (q.st === 'up' && y > 0) world.scrollTarget = SCROLL * KNOLL.slow;
    if (y > Math.min(300, H * 0.66)) { q.st = 'wing'; q.t = 0; } }
  else if (q.st === 'fall' && q.t >= KNOLL.fall) { q.st = 'wing'; q.t = 0; }
  if (q.st === 'wing') { const e = wing(), left = S.planY0 - D.dam.y + sc + 80; if (!q.seen && !world.midDone) S.wingU = 1e-4; if (e) q.seen = true; for (const o of q.guns) if (o.e && !o.e.dead) o.e.cd = Math.max(o.e.cd, 60); /* (guns left standing hold their fire while it is there) */
    if (e && !e.dying && !e.leaving || !q.seen && !world.midDone && q.t < KNOLL.wait) world.scrollTarget = clamp(-left / Math.max(60, (e ? WING_STAY - (e.mt || 0) : WING_STAY) + 200), 0.012, 0.09); else if (!e || e.leaving) { q.st = 'done'; world.scrollTarget = SCROLL; } }
}
/* The coast wall's alarm (wall.js; drawn by coastwar3d.js). The coast sleeps when the level begins. After a while, or at the first hit on it, the siren goes, a flare climbs, the crews run to their guns, and the lines open fire one
   after the other, from the beach up; the patrol boat casts off. A casemate shot down burns for a moment, then its magazine goes up and the ledge before it falls into the sea. One fuel tank takes the next with it */
const COAST = { calm: 150, wake: [55, 130, 205], cook: 66, pay: 1000, near: 26 };
function coastTick(D) {
  const S = run.sortie, A = D.wall, sc = world.scroll; if (!A) return; if (!wd.coast) { const late = sc > 130; wd.coast = { st: late ? 'up' : 'calm', t: late ? 999 : 0, seen: [], down: [], siren: -1, from: 0 }; } const q = wd.coast; if (sc > 900) return;
  const own = world.enemies.filter(e => e.wall); for (const e of own) if (!q.seen.includes(e)) { q.seen.push(e); if (q.st === 'calm') e.fresh = e.hp; }
  q.t++;
  if (q.st === 'calm') { for (const e of own) if (e.cd !== undefined) e.cd = Math.max(e.cd, 30); if (q.t > COAST.calm || q.seen.some(e => e.dead || e.turDead || e.fresh !== undefined && e.hp < e.fresh || e.hit > 0)) { q.st = 'up'; q.t = 0; q.siren = gf;
      /* the crews: two to a gun, out of the shelters */
      for (const e of own) if (!e.dead && ENT[e.type].turret && e.type !== 'pt') for (const s of [-1, 1]) { const x = clamp(e.wx + s * rnd(20, 32), 6, W - 6), y = e.wy - rnd(8, 18); if (B.water(x, y)) continue; world.enemies.push(G('troop', x, y, { hd: 0, scared: 0, dash: e })); } }
    return; }
  if (q.t < 400) { if (q.t < 200 && q.t % 50 === 1) { const up = (q.t / 50 | 0) % 2 === 0; tone(up ? 290 : 560, 0.84, 'sawtooth', 0.028, up ? 560 : 290); tone(up ? 292 : 565, 0.84, 'triangle', 0.04, up ? 565 : 292); }
    for (const e of own) { const at = COAST.wake[e.line || 0]; if (e.cd === undefined) continue; if (q.t < at) e.cd = Math.max(e.cd, 30); else if (!e.up) { e.up = true; e.cd = 8 + (q.seen.indexOf(e) % 4) * 17; } if (e.moored && q.t > 70) { e.moored = false; e.v = 0.24; } } }
  for (const e of q.seen) {
    if (e.cas && e.dead && !e.cook) { e.cook = 1; q.down.push({ x: e.wx, wy: e.wy, gf, blown: 0 }); }
    if (e.type === 'fuel' && e.dead && !e.cook) { e.cook = 1; for (const o of own) if (o !== e && !o.dead && o.type === 'fuel' && Math.hypot(o.wx - e.wx, o.wy - e.wy) < COAST.near) world.later.push({ at: gf + 14, fn: () => { if (!o.dead) damage(o, 9999); } }); } }
  for (const o of q.down) { const t = gf - o.gf, y = o.wy + sc; if (t > COAST.cook + 40 || o.blown && t > COAST.cook) continue; if (t < COAST.cook) { if (t % 11 === 4) { boom(o.x + rnd(-12, 12), y + rnd(-8, 10), 9 + t / 9, 'g'); sfx('boom'); } feel.shake = Math.max(feel.shake, t / 18); continue; }
    o.blown = gf; boom(o.x, y, 30, 'g'); boom(o.x - 14, y + 16, 20, 'g'); boom(o.x + 13, y + 20, 20, 'g'); sfx('bigboom'); sfx('gboom'); haptic('big'); feel.shake = Math.max(feel.shake, 12); feel.flashFx = Math.max(feel.flashFx || 0, 2); addScore(COAST.pay); checkExtend(); label(o.x, y - 16, 'MAGAZINE ' + COAST.pay);
    for (const e of world.enemies) if (e.ground && !e.dead && !e.dying && !e.cas && e.type !== 'boss' && Math.hypot(e.wx - o.x, e.wy - o.wy - 12) < 34) damage(e, e.type === 'troop' ? 9 : 6); }
}
B.COAST = COAST; B.coast = () => wd && wd.coast && woodsOn() ? { st: wd.coast.st, t: wd.coast.t, siren: wd.coast.siren, down: wd.coast.down } : null;
{ const real = ENT.troop.update; ENT.troop.update = function (e) { const g = e.dash; if (!g || e.scared || g.dead || g.turDead) { if (g) { e.dash = null; if (!e.scared) e.scared = 80; } return real.apply(this, arguments); } const dx = g.wx - e.wx, dy = g.wy + 5 - e.wy, d = Math.hypot(dx, dy); if (d < (g.cas ? 15 : 12)) { e.dash = null; if (g.type === 'flak') e.post = g; else e.dead = true; /* (inside) */ return; } e.wx += dx / d * 0.62; e.wy += dy / d * 0.62; e.hd = Math.atan2(dy, dx); groundPos(e); }; }
function woodsTick() {
  if (!woodsOn() || world.bossSpawned) { if (!run || !run.sortie || !run.sortie.forest3 || world.bossSpawned) wd = null; return; } if (app.state !== 'play' || app.results || app.congrats || app.cont > 0 || app.resumeT > 0) return;
  const S = run.sortie; if (!wd || wd.run !== run || wd.base !== world.stageBaseP) wd = { run, base: world.stageBaseP }; if (!S.planY0) return; coastTick(S.plan.land3); fireTick(S.plan.land3); knollTick(S.plan.land3); damTick(S.plan.land3);
}
const damBusy = () => !!(wd && wd.dam && ['hold', 'crack', 'flood'].includes(wd.dam.st));
{ const real = encHeld; encHeld = function (k) { return real.apply(this, arguments) || !!(wd && (wd.burning || (wd.dam && wd.dam.st === 'near'))) || damBusy(); }; }
B.FIRE = FIRE; B.DAM = DAM; B.fireAt = fireAtX; B.fireGap = inGap; B.woods = () => wd && woodsOn() ? { fires: wd.fires || [], dam: wd.dam || null, knoll: wd.knoll || null } : null; B.KNOLL = KNOLL;

/* ================= the Tower of Ravenhold: level 4's boss on the new land (this page's; the 2D game's keep stays as it is everywhere else)
   Behind the castle's inner ward stands a tower three thousand px high. The player's plane pulls up before it (tip): the whole world swings through a right angle, castle and valley sink away behind the plane, and the tower's
   wall lies below it like ground. From then on up the screen is up the tower, and the camera keeps to the tower's middle: whoever steers out to a side flies round it (phi, the angle the plane has flown round).
   Its decks, one above the other; at each the climb stops until the deck is beaten, or its time is up:
     guns     the Gun Gallery: twelve casemates in a ring, five of them in sight at a time. Two thirds gone, the magazine takes the rest
     hangar   the Hangar Deck: four doors, which open to launch fighters and can be hurt only then; between them AA guns
     wheel    the Furnace: two wheels turn round the tower, their arms sweep curtains of fire past the plane, one high, one low, in turn; six vents feed them
     raven    the crown: an iron raven of its size, whose four wing guns fire and which throws its feathers, and round it the Raven Prototype in its last fight (PRO)
   Between the decks masonry falls down the wall. e.cl keeps it all; every part has its place on the tower (th: its angle, h: its height, r: how far from the axis), and towPut puts it where it is seen (window.fvTower, main.js) */
const PRO_BOX = [33, 19], TOW = { u: 1290, ward: 900, far: 420, axis: 140, start: -70, tip: 150, up: 430, row: 350, look: 130, climb: 2.1, dead: 24, spin: 0.026, limit: 1900, pause: 70,
  decks: [{ k: 'guns', h: 1130, name: 'THE GUN GALLERY', sub: 'FLY ROUND IT' }, { k: 'hangar', h: 1730, name: 'THE HANGAR DECK', sub: 'HIT THE OPEN DOORS' }, { k: 'wheel', h: 2330, name: 'THE FURNACE', sub: 'PASS OVER AND UNDER THE FIRE' }, { k: 'raven', h: 2960, name: 'THE CROWN', sub: '' }],
  hp: { cas: 20, door: 34, taa: 14, vent: 18, wing: 30, core: 480 }, pay: { cas: 800, door: 3000, taa: 800, vent: 1500, wing: 3000 }, magazine: 6, ripple: 5, volley: 118,
  door: { shut: 40, open: 26, stay: 240, launch: [36, 84, 132] }, arms: 4, turn: 0.0105, fire: { hi: [34, 214], lo: [236, 440], w: 9 }, bay: 6 };
{ const T = Math.PI * 2; TOW.plan = [...Array.from({ length: 12 }, (_, i) => ({ k: 'cas', d: 0, i, th: i * T / 12, h: 1130, r: 134, w: 10, H: 9 })), ...Array.from({ length: 4 }, (_, i) => ({ k: 'door', d: 1, i, th: i * T / 4, h: 1722, r: 128, w: 24, H: 17 })), ...Array.from({ length: 4 }, (_, i) => ({ k: 'taa', d: 1, i, th: (i + 0.5) * T / 4, h: 1752, r: 130, w: 9, H: 9 })),
  ...Array.from({ length: 6 }, (_, i) => ({ k: 'vent', d: 2, i, th: i * T / 6, h: 2330, r: 122, w: 14, H: 11 })), ...[[-88, 6], [-46, 24], [46, 24], [88, 6]].map(([x, y], i) => ({ k: 'wing', d: 3, i, x, y, h: 2960, r: 60, w: 13, H: 13 })), { k: 'core', d: 3, i: 0, x: 0, y: 0, h: 2960, r: 60, w: PRO_BOX[0], H: PRO_BOX[1] }]; }
const towOn = () => !!(run && run.sortie && run.sortie.forest3), towOf = () => world.enemies.find(q => q.type === 'boss' && q.kind === 'castle' && q.cl && !q.dead) || null;
const towY = (L, h) => L.wy0 - h + world.scroll; /* (the row of the screen at the height h of the tower, on the plane the ship flies in) */
function towSeen(x, dep, y) { return window.fvTower ? window.fvTower(x, dep, y) : [x, y, 1]; }
/* the raven's own place: on the tower's top, then free (rx, ry: from the middle of the screen, and its row; near: 0 .. 1 how far it has come up to the plane) */
function towPut(e) {
  const L = e.cl, D = TOW.decks[L.n], on = L.st === 'deck';
  for (const p of e.parts) {
    let x, dep, y, c = 1; if (p.k === 'core') { const P = e.pr; dep = P.dep; x = W / 2 + P.x; y = P.y; } else if (p.d === 3) { const R = L.raven; dep = TOW.axis - p.r; x = W / 2 + R.x + p.x0; y = (R.free ? R.y : towY(L, p.h)) + p.y0; }
    else { const a = p.th + (p.k === 'vent' ? L.counter : 0) - L.phi; c = Math.cos(a); x = W / 2 + Math.sin(a) * p.r; dep = TOW.axis - c * p.r; y = towY(L, p.h); }
    const [sx, sy, k] = towSeen(x, dep, y); p.ox = sx - e.x; p.oy = sy - e.y; p.face = c; p.hw = p.w * k * Math.max(0.45, c); p.hh = p.H * k; p.cd = 1e9; p.ang = PI / 2;
    p.off = p.k === 'core' ? !(e.pr.st === 'pass' && !e.pr.off || e.pr.st === 'top') || dep > PRO.reach || y < -10 : !on || p.d !== L.n || c < 0.3 || (p.k === 'door' && !(p.open > 0.6) && !p.dead);
  }
}
function towStart(e) {
  e.pr.st = 'away';
  const m = hpm(), L = e.cl = { st: 'tip', t: 0, n: -1, phi: 0, pv: 0, wy0: TOW.row - world.scroll + 36 + TOW.up, sc0: world.scroll, spin: 0, counter: 0, rocks: [], arms: [], warn: null, raven: { x: 0, y: 0, free: false }, on: 0, won: [], jolt: 0, id: 0 };
  for (const o of world.enemies) if (o !== e) o.dead = true; world.ebul.length = 0; e.hatches = []; e.squads = []; e.halt = true; e.stage1 = true; e.wheel = null; e.x = W / 2; e.y = 150; e.hw = e.hh = 30; e.far = 1e9;
  e.parts = TOW.plan.map(q => { const hp = TOW.hp[q.k] * m; return { k: q.k, d: q.d, i: q.i, th: q.th, h: q.h, r: q.r, w: q.w, H: q.H, x0: q.x, y0: q.y, ox: 0, oy: 0, hw: q.w, hh: q.H, hp, maxhp: hp, ang: PI / 2, cd: 1e9, hit: 0, dead: false, off: true, open: 0, dt: q.i * 40 }; });
  world.scrollTarget = 0; sfx('horn'); haptic('warn'); showMsg('PULL UP', 'THE TOWER OF RAVENHOLD', 130); towPut(e);
}
const towLeft = (e, k) => e.parts.filter(p => p.k === k && !p.dead).length;
/* one deck is done with: beaten (ok), or its time is up */
function towNext(e, ok) {
  const L = e.cl; if (L.n >= 0) { L.won[L.n] = ok ? gf : -1; if (ok) { addScore(5000 * (L.n + 1)); checkExtend(); showMsg('DECK DESTROYED', '+' + 5000 * (L.n + 1), 100); feel.shake = Math.max(feel.shake, 14); sfx('bigboom'); haptic('big'); L.jolt = 1; world.enemies.push(E('pod', { x: W / 2 + rnd(-40, 40), y: -16, bossPod: true })); for (let i = 0; i < 10; i++) world.later.push({ at: gf + i * 7, fn: () => { if (e.cl && !e.dead) boom(W / 2 + rnd(-62, 62), towY(L, TOW.decks[L.n < 1 ? 0 : L.n - 1].h) + rnd(-16, 16), 26, 'g'); } }); } else showMsg('CLIMB ON', '', 80); }
  L.n++; L.st = 'climb'; L.t = 0; L.arms = []; if (L.n === 1 || L.n === 2) proPass(e, L.n);
}
/* the player flies round the tower by steering out to a side */
function towOrbit(L) { const p = player, dx = p && !p.dead ? p.x - W / 2 : 0, a = Math.max(0, Math.abs(dx) - TOW.dead) / (LEV.half - TOW.dead), want = Math.sign(dx) * a * TOW.spin; L.pv += (want - L.pv) * 0.09; L.phi += L.pv; }
/* masonry breaks out of the wall and falls down it: a shadow of dust first, then the block. Shots break it */
function towRocks(e) {
  const L = e.cl, p = player; if (L.st === 'climb' && e.pr.st !== 'pass' && L.t > 50 && towY(L, TOW.decks[L.n].h) < 0 && L.t % 34 === 0) { const near = L.rocks.length % 2 === 0 && p ? clamp(p.x + rnd(-14, 14), W / 2 - 84, W / 2 + 84) : W / 2 + rnd(-84, 84); L.rocks.push({ id: ++L.id, x: near, y: -20, vy: 0, t: 0, r: rnd(8, 13), hp: 5, vx: rnd(-0.15, 0.15), a: rnd(0, 6) }); }
  for (const o of L.rocks) { o.t++; if (o.t < 42) continue; if (o.t === 42) sfx('clunk'); o.vy = Math.min(4.6, o.vy + 0.09); o.y += o.vy; o.x += o.vx; o.a += 0.05;
    for (const s of world.shots) if (!s.dead && Math.abs(s.x - o.x) < o.r + 2 && Math.abs(s.y - o.y) < o.r + 4) { o.hp -= s.dmg || 1; s.y = -99; if (o.hp <= 0) break; }
    if (o.hp <= 0) { o.gone = true; boom(o.x, o.y, 12, 'a'); addScore(200); label(o.x, o.y, '200'); } else if (p && !p.dead && Math.hypot(p.x - o.x, p.y - o.y) < o.r + 1) { hitShip('masonry'); o.gone = true; boom(o.x, o.y, 12, 'a'); } }
  L.rocks = L.rocks.filter(o => !o.gone && o.y < H + 30);
}
const towAt = (e, p) => [e.x + p.ox, e.y + p.oy], towGun = (e, p, a, v, kind) => { const [x, y] = towAt(e, p); eshot(x, y + 6, a, v, kind || 'B'); flash(x, y + 6, 4); p.kick = gf; };
/* the magazine: gun after gun goes up */
function towChain(e, k, every) { const L = e.cl; if (!L.chain) { L.chain = 1; showMsg('MAGAZINE HIT', '', 90); sfx('bigboom'); } if (++L.chain % every) return; const q = e.parts.find(p => p.k === k && !p.dead); if (!q) return; B.inChain = true; try { damagePart(e, q, 1e6); } finally { B.inChain = false; } }
/* ================= the Raven Prototype on the tower (the 3D version's: it dies here, so it is seen in no later level). It stands behind the third wall, takes off when the inner ward has fallen and flees up the tower. In the
   climb it comes back twice: round the wall from behind, and from above; it shoots stones out of the masonry and vanishes behind the tower again. At the crown it fights to the end round the iron raven, and shot down it
   flies into it. It is the boss's core: the hits, the bar and the Nova are the game's own. e.pr: q: its angle round the tower (0: before the player, PI: behind it), x from the middle, y its row, dep how deep below the plane */
const PRO = { u: 1012, go: -230, spool: 80, lift: 230, side: 158, reach: 34, len: 520, leave: 415, floor: [1, 0.86, 0.72], pay: 4000, ph: [0.5, 0.24], front: [330, 280, 330], crash: 66 };
const proNew = e => { e.pr = { st: 'pad', t: 0, q: PI, x: 0, y: 110, dep: 280, dive: null, s: 1, ph: 0, flare: 0, roll: 0 }; }, sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const proCore = e => e.parts.find(p => p.k === 'core'), proRound = P => { P.x = Math.sin(P.q) * PRO.side; P.dep = TOW.axis * (1 - Math.cos(P.q)); };
function proPad(e) { const P = e.pr; if (P.st === 'pad' && e.breach && e.gateWy - PRO.u + world.scroll > PRO.go) { P.st = 'go'; P.t = 0; sfx('spool'); haptic('warn'); } if (P.st !== 'go') return; if (++P.t === PRO.spool) { boostOutSfx(); feel.shake = Math.max(feel.shake, 8); } if (P.t > PRO.spool + PRO.lift) P.st = 'away'; }
const proTop = e => { const P = e.pr; Object.assign(P, { st: 'top', t: 0, mode: 'in', s: player && player.x > W / 2 ? -1 : 1, n: 0, dive: null }); e.open = true; };
function proPass(e, n) { const P = e.pr; Object.assign(P, { st: 'pass', n, t: 0, s: n % 2 ? 1 : -1, q: PI, dive: null, off: false }); e.open = true; sfx('horn'); }
/* stones shot out of the wall, one of three places left free */
function proStones(e) { const L = e.cl, free = Math.floor(rnd(0, 3)); for (let i = 0; i < 3; i++) if (i !== free) L.rocks.push({ id: ++L.id, x: W / 2 + (i - 1) * 56 + rnd(-8, 8), y: -20, vy: 0, t: i * 5, r: rnd(9, 13), hp: 5, vx: 0, a: rnd(0, 6) }); sfx('cannon'); feel.shake = Math.max(feel.shake, 5); }
/* its guns: bursts of three from the wings at the player, a fan from the beak; at last a turning pair of streams */
function proFire(e, k) {
  const P = e.pr, x = W / 2 + P.x, y = P.y, sp = bspeed(); if (!hasT() || P.dep > PRO.reach) return; const every = Math.round([54, 48, 78][P.ph] * fireSlow());
  if (k % every === 10) for (const s of [-1, 1]) { const a = aim(x + s * 30, y + 10); for (let i = 0; i < 3; i++) world.later.push({ at: gf + i * 5, fn: () => { if (!e.dead && !e.dying && P.dep < PRO.reach) eshot(W / 2 + P.x + s * 30, P.y + 10, a, sp * 1.05, 'B'); } }); sfx('gun'); }
  P.mouth = k % 190 > 80 && k % 190 < 122 ? 1 : 0; if (k % 190 === 110) { const n = 5 + P.ph; for (let i = 0; i < n; i++) eshot(x, y + 24, PI / 2 + (i - (n - 1) / 2) * 0.2, sp * 0.75, 'B'); flash(x, y + 24, 6); sfx('cannon'); }
  if (P.ph === 2 && k % 14 === 0) { e.spin = (e.spin || 0) + 0.41; for (const s of [0, PI]) eshot(x, y, e.spin + s, sp * 0.7, 'B'); }
}
/* straight down the wall at the player: arrows first; then it is below and out of sight. True when done */
function proDive(e) {
  const P = e.pr, V = P.dive, p = player, d = ++V.t; if (d === 1) { sfx('horn'); haptic('warn'); } e.cl.warn = d < 62 ? { x: W / 2 + V.x, t: d } : null; P.q = 0; P.dep = 0; P.flare = d > 30 ? 1 : 0;
  if (d < 62) { P.x += (V.x - P.x) * 0.09; P.y += ((V.top ? -90 : 66) - P.y) * (V.top ? 1 : 0.06); return false; } if (d === 63) sfx('flyin'); V.v = Math.min(9, (V.v || 0) + 0.3); P.y += V.v; if (p && !p.dead && Math.abs(p.x - W / 2 - P.x) < 34 && Math.abs(p.y - P.y) < 20) hitShip('prototype'); if (P.y < H + 90) return false; P.flare = 0; return true;
}
const proAim = () => clamp(player && !player.dead ? player.x - W / 2 : 0, -70, 70);
function proTick(e) {
  const L = e.cl, P = e.pr, core = proCore(e), f = core.hp / core.maxhp; P.t++; P.mouth = 0;
  if (P.st === 'pass') { const second = P.n === 2; if (P.dive) { if (proDive(e)) { P.dive = null; P.q = PI; P.t = 150; } return; } if (second && P.t === 1) { P.dive = { t: 0, x: proAim(), top: true }; P.x = P.dive.x; P.y = -90; return; }
    const a = second ? 185 : 0; if (f <= PRO.floor[P.n] && !P.off) { P.off = true; P.t = Math.max(P.t, PRO.leave); addScore(PRO.pay); checkExtend(); label(W / 2 + P.x, P.y, '+' + PRO.pay); boom(W / 2 + P.x, P.y, 22, 'a'); sfx('bigboom'); feel.shake = Math.max(feel.shake, 7); }
    if (P.t < a) { P.q = PI; proRound(P); return; } if (P.t < a + 110) { P.q = P.s * PI * (1 - sm(a, a + 110, P.t)); P.y = 150 - 40 * sm(a, a + 110, P.t); } else if (P.t < PRO.leave) { const k = P.t - a - 110; P.q = 0.5 * Math.sin(k * 0.021); P.y = 110 + 14 * Math.sin(k * 0.03); proFire(e, k); if (k === 70 || k === 200) proStones(e); }
    else { if (P.q0 === undefined) P.q0 = P.q; P.q = P.q0 + (-P.s * PI - P.q0) * sm(PRO.leave, PRO.len - 10, P.t); P.y -= 0.5; } proRound(P); if (P.t >= PRO.len) { P.st = 'away'; P.q0 = undefined; } return; }
  if (P.st !== 'top') return;
  const ph = f > PRO.ph[0] ? 0 : f > PRO.ph[1] ? 1 : 2; if (ph > P.ph) { P.ph = ph; boom(W / 2 + P.x, P.y, 24, 'a'); sfx('bigboom'); feel.shake = Math.max(feel.shake, 8); cancelBullets(W / 2 + P.x, P.y, 120); }
  const go = (m, o) => { P.mode = m; P.t = 0; P.q0 = P.q; Object.assign(P, o); };
  if (P.mode === 'dive') { if (proDive(e)) { P.q = PI; P.dive = null; go('wait'); } return; }
  if (P.mode === 'wait') { P.q = PI; if (P.t > 30) go('in', { s: Math.random() < 0.5 ? 1 : -1 }); }
  else if (P.mode === 'in') { P.q = P.s * PI * (1 - sm(0, 105, P.t)); P.y = 140 - 40 * sm(0, 105, P.t); if (P.t >= 105) go('front'); }
  else if (P.mode === 'front') { const k = P.t; P.q = 0.56 * Math.sin(k * (0.019 + 0.004 * P.ph)); P.y = 100 + 15 * Math.sin(k * 0.027); proFire(e, k); if (P.ph === 1 && k === 150) proStones(e); if (k >= PRO.front[P.ph]) { P.n++; if (P.ph && P.n % 2) go('dive', { dive: { t: 0, x: proAim() } }); else go('out'); } }
  else { P.q = P.q0 + (-P.s * PI - P.q0) * sm(0, 100, P.t); if (P.t >= 100) go('wait'); }
  proRound(P);
}
/* shot down: it spins into the iron raven; both and the tower fall */
function proFall(e) { const L = e.cl, P = e.pr, R = L.raven; if (P.st !== 'die') { Object.assign(P, { st: 'die', t: 0, x0: P.x, y0: P.y, d0: P.dep, flare: 0, dive: null }); sfx('spool'); } const t = ++P.t, k = clamp(t / PRO.crash, 0, 1), y = towY(L, TOW.decks[3].h), k2 = k * k; if (t < PRO.crash) { P.x = P.x0 * (1 - k2) + 16 * Math.sin(t * 0.2) * (1 - k); P.y = P.y0 + (y - 6 - P.y0) * k2; P.dep = P.d0 + (74 - P.d0) * k2; P.roll = k2 * 2.4; if (t % 9 === 0) boom(W / 2 + P.x + rnd(-24, 24), P.y + rnd(-12, 12), 14, 'a'); return false; }
  if (t === PRO.crash) { R.free = true; R.y = y; feel.shake = 20; sfx('bigboom'); sfx('gboom'); haptic('boss'); L.broken = gf; for (let i = 0; i < 9; i++) world.later.push({ at: gf + i * 5, fn: () => boom(W / 2 + rnd(-60, 60), y + rnd(-34, 34), 30, 'a') }); for (const p of e.parts) if (p.k === 'wing') p.dead = true; } return true; }
/* (what main.js draws: ravenFrame) */
function proOut() {
  const e = towOn() && world.enemies.find(q => q.type === 'boss' && q.kind === 'castle' && !q.dead && q.pr), P = e && e.pr; if (!P || P.st === 'away') return null; const core = e.cl && proCore(e), sc = world.scroll, m = { moth: false, at: 'duel', t: 999, ph: P.ph, flare: P.flare, blink: false, weak: P.ph === 2, hp: core ? Math.max(0, core.hp / core.maxhp) : 1, flee: false, die: -1, dust: 0, mouth: P.mouth || 0 }, o = { id: -7, type: 'protoTow', x: W / 2 + P.x, hit: core ? core.hit : 0, esc: 0, raven: m };
  if (P.st === 'pad' || P.st === 'go') { const k = clamp((P.t - PRO.spool) / PRO.lift, 0, 1); if (e.gateWy - PRO.u + sc < -900 || e.cl) return null; o.wy = e.gateWy - PRO.u - 74 * sm(0.05, 0.5, k); o.pad = e.gateWy - PRO.u; o.id = -8; o.x = W / 2; o.esc = P.st === 'go' ? 10 + P.t : 0; m.at = 'pad'; m.tow = { lift: 34 * sm(0, 0.3, k) + 1100 * Math.pow(Math.max(0, k - 0.22), 1.9), pitch: -1.45 * sm(0.12, 0.5, k), roll: 0, yaw: PI }; return o; }
  if (!e.cl) return null; if (P.st === 'die' && P.t > PRO.crash + 110) return null; o.wy = P.y - sc; m.tow = { dep: P.dep, pitch: P.dive && P.dive.t > 62 ? 0.25 : 0, roll: -P.q - P.roll, yaw: P.st === 'die' ? P.roll * 0.5 : 0 }; if (P.st === 'die') m.weak = true; return o;
}
const weak = (e, k) => !!(e.fw && e.fw.works[k].dead);
const DECK = {
  guns(e, L, t) {
    const G = e.parts.filter(p => p.k === 'cas'), live = G.filter(p => !p.dead); if (!live.length) return true; if (12 - live.length >= TOW.magazine) { towChain(e, 'cas', 9); return false; }
    /* volleys, gun after gun from one side to the other: once straight out from the wall, a fan; once at the player */
    const n = Math.floor(t / TOW.volley), s = t % TOW.volley; if (s === 0) L.row = live.filter(p => p.face > 0.35).sort((a, b) => (a.ox - b.ox) * (n % 2 ? 1 : -1)); if (s === 18 && L.row.length) sfx('charge');
    const j = (s - 46) / TOW.ripple; if (L.row && s >= 46 && j % 1 === 0 && L.row[j]) { const p = L.row[j]; if (!p.dead && !p.off && hasT()) { const [x, y] = towAt(e, p), sp = bspeed(); if (n % 2 === 0) for (const d of [-0.13, 0.13]) towGun(e, p, PI / 2 - p.ox / 90 + d, sp * 0.8); else towGun(e, p, aim(x, y), sp * 0.95); sfx('cannon'); feel.shake = Math.max(feel.shake, 2); } } return false;
  },
  hangar(e, L, t) {
    const D = TOW.door, G = e.parts.filter(p => p.k === 'door'), live = G.filter(p => !p.dead); if (!live.length) return true; const up = world.enemies.reduce((n, o) => n + (o.type === 'fighter' && !o.dead ? 1 : 0), 0);
    for (const p of live) { /* a door opens only while it faces the player: nothing takes off unseen */
      const front = p.face > 0.45; if (!p.go) { p.open = Math.max(0, p.open - 1 / D.open); if (front && ++p.dt > D.shut) { p.go = true; p.dt = 0; sfx('clunk'); } continue; } p.dt++; p.open = p.dt < D.open ? p.dt / D.open : p.dt < D.open + D.stay ? 1 : p.open - 1 / D.open; if (p.dt > D.open + D.stay + D.open) { p.go = false; p.dt = 0; p.open = 0; }
      if (D.launch.includes(p.dt - D.open) && p.face > 0.3 && up < (weak(e, 'airfield') ? 2 : TOW.bay) && (!weak(e, 'airfield') || p.dt - D.open === D.launch[0])) { const [x, y] = towAt(e, p), f = mkFighter(clamp(x, W / 2 - 90, W / 2 + 90), y + 4, PI / 2 + rnd(-0.2, 0.2), 1.5); f.rise = 40; f.towr = true; world.enemies.push(f); p.kick = gf; sfx('flyin'); } }
    for (const p of e.parts) if (p.k === 'taa' && !p.dead && !p.off && hasT() && (t + p.i * 23) % 96 === 0) { const [x, y] = towAt(e, p); for (const d of [-0.09, 0.09]) towGun(e, p, aim(x, y) + d, bspeed() * 0.9); sfx('gun'); } return false;
  },
  wheel(e, L, t) {
    const live = towLeft(e, 'vent'), pace = 1 + 0.35 * (1 - live / 6); if (!live) { L.arms = []; return true; } L.wheel = (L.wheel || 0) + (clamp(t / 160, 0, 1) * TOW.turn * pace); L.counter -= 0.0035;
    if (t === 20) sfx('spool'); /* arm by arm: low, high, low, high */ const p = player; L.arms = Array.from({ length: TOW.arms }, (_, i) => { let a = (i * TAU / TOW.arms + L.wheel - L.phi) % TAU; if (a > PI) a -= TAU; if (a < -PI) a += TAU; const [y0, y1] = i % 2 ? TOW.fire.hi : TOW.fire.lo, x = Math.abs(a) < 1.2 ? W / 2 + TOW.axis * Math.tan(a) : null; return { i, a, x, y0, y1, hi: i % 2 === 1, hot: clamp((t - 130) / 50, 0, 1) }; }); if (weak(e, 'foundry')) L.arms = L.arms.filter(o => o.i < 2); /* (cold) */
    for (const o of L.arms) { if (o.x === null || Math.abs(o.x - W / 2) > 124) { o.was = null; continue; } if (o.hot >= 1 && p && !p.dead && Math.abs(p.x - o.x) < TOW.fire.w && p.y > o.y0 - 2 && p.y < o.y1 + 2) hitShip('furnace'); }
    for (const v of e.parts) if (v.k === 'vent' && !v.dead && !v.off && hasT() && (t + v.i * 31) % 150 === 60) { const [x, y] = towAt(e, v); for (let k = -1; k <= 1; k++) towGun(e, v, aim(x, y) + k * 0.34, bspeed() * 0.62); sfx('cannon'); } return false;
  },
  /* the crown: the iron raven's wing guns and feathers, and the Prototype that circles it */
  raven(e, L, t) {
    const R = L.raven, wings = e.parts.filter(p => p.k === 'wing' && !p.dead), sp = bspeed(); if (e.pr.st !== 'top') proTop(e);
    if (t === 1) { sfx('toll'); haptic('boss'); } R.x = 6 * Math.sin(t * 0.017); if (!hasT() || !wings.length) return false; const c = t % 480;
    if (c === 60 || c === 84) { for (const w of wings) { const [x, y] = towAt(e, w); towGun(e, w, aim(x, y), sp); } sfx('cannon'); }
    if (c === 270) { R.fan = gf; sfx('charge'); } if (c >= 300 && c < 350 && c % 10 === 0) { const k = (c - 300) / 10; for (const s of [-1, 1]) eshot(W / 2 + R.x + s * (76 - k * 9), 118 + k * 3, PI / 2 + s * (0.42 - k * 0.13), sp * 0.85, 'B'); sfx('gun'); } return false;
  },
};

/* ================= Ravenhold on its hill (this page's; hill.js its shape, models-fortress.js its masonry, fortress3d.js what moves). As wide as the level: the screen shows two thirds of it, so the player chooses a side.
   The foundry (left) feeds the Tower's furnace: destroyed, half its arms stay cold. The airfield (right) sends fighters up, and fills the Tower's hangar: destroyed, few are left there. Two spires, far higher than the
   ship flies, stand in the inner ward: they fire, they must be flown round, and shot down they fall across the ward on whatever stands there */
const FORT = { x: { bunker: 201, gate: 100, fort: 196, side: 186 }, spires: [[-92, 588], [92, 588]], foundry: [-138, 716], airfield: [150, 742], hp: { spire: 62, foundry: 90, airfield: 80 }, pay: { spire: 6000, works: 8000, crush: 500, both: 15000 }, every: 116, launch: 170, topple: 78, reach: 132, half: 24, round: 19 };
const hillU = () => { const S = run && run.sortie, D = towOn() && S.plan && S.plan.land3; return D && D.gate && S.planY0 ? { gate: S.planY0 - D.gate, u: S.planY0 - D.gate + world.scroll } : null; };
function fortBuild(e) {
  const g = e.gateWy, cx = W / 2, m = hpm(), S = e.fw = { gate: g, spires: [], works: {}, t: 0 }; world.fortOf = run.sortie;
  for (const o of world.enemies) { if (o === e || !o.ground || !o.keep || o.wy > g + 120 || o.wy < g - 920) continue; const u = Math.round(g - o.wy), dx = o.wx - cx, s = Math.sign(dx), a = Math.abs(dx);
    if (u < -4) { if (a < 60) { o.wx = o.x = cx + s * 7; if (o.patrol) o.patrol = o.patrol.map(([x, y]) => [cx + Math.sign(x - cx || s) * Math.min(7, Math.abs(x - cx)), y]); } continue; } /* (in file over the viaduct) */ const at = x => { o.wx = cx + s * x; o.x = o.wx; };
    if (o.type === 'bunker') { if (a > 80) { if (u === 220 || u === 650) o.dead = true; else at(FORT.x.bunker); } else if (Math.abs(u - 432) < 4) at(FORT.x.gate); }
    else if (o.type === 'aatower') at(u < 20 || u === 432 ? FORT.x.fort : FORT.x.side); else if (o.type === 'popup') at(a > 40 ? 125 : 42); else if (o.type === 'bldg' || o.type === 'drums') o.dead = true;
    else if (o.patrol) { at(a * 1.8); o.patrol = o.patrol.map(([x, y]) => [cx + (x - cx) * 1.8, y]); } }
  world.enemies = world.enemies.filter(o => !o.dead || o === e); const add = (x, u, o) => { const q = G('bldg', cx + x, g - u, Object.assign({ keep: true, noGuard: true }, o)); world.enemies.push(q); return q; };
  FORT.spires.forEach(([x, u], i) => S.spires.push({ x: cx + x, wy: g - u, fall: 0, dir: Math.PI + (i ? 0.42 : -0.42), e: add(x, u, { bk: 'armoury', dam: true, spire: i, hp: FORT.hp.spire * m, hw: 15, hh: 15, score: FORT.pay.spire, rad: 26 }), cd: 60 + i * 50 }));
  for (const [k, hw, hh] of [['foundry', 34, 27], ['airfield', 34, 17]]) { const [x, u] = FORT[k]; S.works[k] = { x: cx + x, wy: g - u, dead: false, e: add(x, u, { bk: 'armoury', works: k, hp: FORT.hp[k] * m, hw, hh, score: FORT.pay.works, rad: 34 }) }; }
  for (const q of e.squads || []) q.k = 'down'; /* (its drill squads march down the road) */
}
function fortTick(e) {
  const S = e.fw, sc = world.scroll, p = player, live = p && !p.dead; S.t++; if ((e.sideN | 0) % 2 === 0) e.sideN = (e.sideN | 0) + 1; /* (no tank columns at its sides: there is no track there, only planes come: castleFlanks) */
  for (const q of S.spires) { const y = q.wy + sc, o = q.e;
    if (!o.dead) { q.hit = o.hit; if (y < -10 || y > H + 30) { if (y > H + 200) o.dead = true, q.gone = true; continue; }
      if (hasT() && y > 24 && y < H - 130 && --q.cd <= 0) { q.cd = FORT.every; const a = aim(q.x, y); for (const d of [-0.2, 0, 0.2]) eshot(q.x + Math.cos(a) * 18, y + Math.sin(a) * 18, a + d, bspeed() * 0.8, 'B'); flash(q.x, y + 16, 5); sfx('cannon'); }
      if (live) { const dx = p.x - q.x, dy = p.y - y, d = Math.hypot(dx, dy); if (d < FORT.round) { const s = Math.abs(dx) < 1 ? 1 : Math.sign(dx); p.x = clamp(p.x + s * Math.max(0.6, (FORT.round - d) * 0.5), 8, W - 8); if (S.t % 6 === 0) world.parts.push({ kind: 'spark', layer: 'a', x: p.x, y: p.y, vx: s * 1.4, vy: rnd(-1, 1), r: 1, life: 10, max: 10 }); } } continue; }
    if (q.gone) continue; q.hit = 0; if (++q.fall === 1) { sfx('gboom'); haptic('big'); showMsg('THE SPIRE FALLS', '', 80); feel.shake = Math.max(feel.shake, 6); } if (q.fall < FORT.topple) feel.shake = Math.max(feel.shake, 1 + 4 * q.fall / FORT.topple);
    if (q.fall === FORT.topple) { feel.shake = 18; sfx('bigboom'); sfx('gboom'); haptic('boss'); const ux = Math.sin(q.dir), uy = Math.cos(q.dir); for (let i = 1; i < 7; i++) boom(q.x + ux * i * 20, y + uy * i * 20, 24, 'g');
      for (const o of world.enemies) { if (o === e || !o.ground || o.dead || o.spire !== undefined || o.inner) continue; const dx = o.x - q.x, dy = o.wy - q.wy, l = dx * ux + dy * uy, w = Math.abs(dx * uy - dy * ux); if (l > 8 && l < FORT.reach && w < FORT.half + (o.hw || 6) * 0.6) { damage(o, 60); if (o.dead) { addScore(FORT.pay.crush); label(o.x, o.y - 12, 'CRUSHED +' + FORT.pay.crush); } } } } }
  for (const k of ['foundry', 'airfield']) { const q = S.works[k], y = q.wy + sc; if (q.dead || q.gone) continue; if (!q.e.dead) { if (y > H + 60) q.gone = true; continue; } q.dead = true; feel.shake = Math.max(feel.shake, 12); sfx('bigboom'); for (let i = 0; i < 8; i++) world.later.push({ at: gf + i * 8, fn: () => boom(q.x + rnd(-30, 30), q.wy + world.scroll + rnd(-22, 22), 24, 'g') });
    showMsg(k === 'foundry' ? 'THE FOUNDRY BURNS' : 'THE AIRFIELD BURNS', k === 'foundry' ? 'THE FURNACE GROWS COLD' : 'FEWER FIGHTERS IN THE TOWER', 130); world.items.push(mkItem(k === 'foundry' ? 'W' : 'B', q.x, y)); if (S.works.foundry.dead && S.works.airfield.dead) { addScore(FORT.pay.both); label(q.x, y - 24, 'BOTH +' + FORT.pay.both); } checkExtend(); }
  for (const o of world.enemies) if (o.type === 'acar' && o.patrol && !o.overIt && Math.abs(o.wy - S.gate) < 60) { o.overIt = true; const x = W / 2 + (o.wx < W / 2 ? -7 : 7); o.patrol = [[x, S.gate + 124], ...o.patrol]; } /* (the gate's armoured cars: over the viaduct first, then apart) */
  const A = S.works.airfield, y = A.wy + sc; if (!A.dead && !A.gone && y > 10 && y < H - 110 && S.t % FORT.launch === 0) { const f = mkFighter(A.x - 10, y + 24, PI / 2 + 0.3, 1.5); f.rise = 40; world.enemies.push(f); sfx('flyin'); }
  for (const f of world.enemies) if (f.rise > 0) f.rise--;
}
/* what fortress3d.js draws: from the hill's foot on, before the castle is there for the rules */
B.FORT = FORT; B.fort = () => { const h = hillU(), e = world.enemies.find(q => q.type === 'boss' && q.kind === 'castle'), S = e && e.fw; if (!h || h.u < -1100 || (!S && world.fortOf === run.sortie)) return null; const cx = W / 2; return { gate: h.gate, u: h.u, real: !!S, spires: S ? S.spires : FORT.spires.map(([x, u]) => ({ x: cx + x, wy: h.gate - u, fall: 0, hit: 0, dir: 0 })), works: S ? S.works : { foundry: { x: cx + FORT.foundry[0], wy: h.gate - FORT.foundry[1] }, airfield: { x: cx + FORT.airfield[0], wy: h.gate - FORT.airfield[1] } } }; };
{ const real = BOSS.castle.move; BOSS.castle.move = function (e) {
  if (!towOn()) return real.apply(this, arguments);
  if (!e.cl) { const fresh = !e.rvInit, h = fresh && hillU(); if (h) { e.wy += h.gate - e.gateWy; e.gateWy = h.gate; } /* (it stands on its hill, whenever the game brings it) */ const r = real.apply(this, arguments);
    if (fresh) { e.held = 0; for (const p of e.parts) p.off = true; e.sideT = 1e9; for (const o of world.enemies) if (o !== e && o.ground && o.keep && e.gateWy - o.wy > 905) o.dead = true; world.enemies = world.enemies.filter(o => !o.dead || o === e); } /* (behind the inner ward nothing stands but the tower) */
    if (fresh) { fortBuild(e); proNew(e); } fortTick(e); proPad(e);
    /* (the inner ward never holds the flight for long: after a while what bars the way crumbles by itself) */
    if (!e.breach && e.gateWy + world.scroll > 0 && world.scrollV < 0.05 && ++e.held > TOW.ward && gf % 12 === 0) for (const o of world.enemies) if (o.inner && !o.dead && o.y > 40) damage(o, 4);
    const y = e.gateWy + Math.floor(world.scroll) - TOW.u; if (e.breach && y <= TOW.start - 330) world.scrollTarget = SCROLL * 1.6; /* (time for the works on both sides) */ if (e.breach && y > TOW.start - 330) { world.scrollTarget = SCROLL * 2.6; world.waveCd = Math.max(world.waveCd, 60); } if (y >= TOW.start) towStart(e); return r; }
  const L = e.cl, t = ++L.t; e.x = W / 2; e.y = 150; e.mt = (e.mt || 0) + 1; world.waveCd = Math.max(world.waveCd, 90); L.on = Math.min(1, L.on + 0.02); L.jolt *= 0.95;
  if (L.st === 'tip') { world.scrollTarget = 0; L.sc0 = world.scroll; L.wy0 = TOW.row - world.scroll + 36 + TOW.up; const p = player; if (p && !p.dead) { p.x += (W / 2 - p.x) * 0.06; p.y += (TOW.row - p.y) * 0.05; } world.ebul.length = 0; if (t % 6 === 0) feel.shake = Math.max(feel.shake, 2); if (t >= TOW.tip) towNext(e, false); }
  for (const f of world.enemies) if (f.rise > 0) f.rise--; /* (they come up from the doors to the plane's height) */
  if (L.st !== 'tip') { towOrbit(L); proTick(e); if (L.st === 'climb') { const y = towY(L, TOW.decks[L.n].h), d = TOW.look - y; const pass = e.pr.st === 'pass'; world.scrollTarget = d < 3 ? 0 : clamp(d * 0.02, 0.12, pass ? 1.15 : TOW.climb); if (t === 20) { const D = TOW.decks[L.n]; world.later.push({ at: gf + 60, fn: () => { if (e.cl && !e.dying) { showMsg(D.name, D.sub, 120); sfx('horn'); } } }); } if (L.n === 3 && t % 150 === 100 && d > 120 && !weak(e, 'airfield')) { for (const s of [-1, 1]) world.enemies.push(mkFighter(W / 2 + s * 60, -14, PI / 2 - s * 0.25, 1.6)); } if (d < 3 && !pass) { L.st = 'deck'; L.t = 0; L.chain = 0; L.row = []; world.scrollTarget = 0; } }
    else { world.scrollTarget = 0; const D = TOW.decks[L.n], done = DECK[D.k](e, L, t); if (done || (L.n < 3 && t > TOW.limit)) { if (!L.end) L.end = t; if (!done || t - L.end > TOW.pause) { L.end = 0; for (const q of e.parts) if (q.d === L.n) q.off = true; towNext(e, done); } } } towRocks(e); }
  /* which way the next target is, when none is in sight: -1 left, 1 right */
  L.hint = 0; if (L.st === 'deck' && L.n < 3) { const G = e.parts.filter(p => p.d === L.n && !p.dead && p.k !== 'taa'); if (G.length && !G.some(p => p.face > 0.45)) L.hint = Math.sign(G.map(p => { let a = (p.th + (p.k === 'vent' ? L.counter : 0) - L.phi) % TAU; if (a > PI) a -= TAU; if (a < -PI) a += TAU; return a; }).sort((a, b) => Math.abs(a) - Math.abs(b))[0]); }
  towPut(e); return true;
}; }
{ const C = BOSS.castle, was = { ...C }, own = (k, f) => { C[k] = function (e, ...a) { return e.cl ? f(e, ...a) : was[k] ? was[k].call(this, e, ...a) : k === 'damageScale' ? 1 : undefined; }; }; /* (the castle of the old land keeps its own rules) */
  own('deflect', (e, p) => { if (B.inChain || (!p.off && !(p.k === 'core' && !e.open))) return false; if (gf % 6 === 0 && !p.off) sfx('ping'); return true; });
  own('damageScale', (e, p) => B.inNova ? 0.7 : 1); own('holdFire', () => 14); own('shielded', (e, p) => !!p.off || (p.k === 'core' && !e.open)); own('delayClear', () => false); own('coreFire', () => {}); own('introEarly', () => true);
  own('partLost', (e, p) => { p.at = gf; const v = TOW.pay[p.k]; if (v) { addScore(v); label(e.x + p.ox, e.y + p.oy, String(v)); checkExtend(); } e.cl.jolt = 1; });
  own('dyingDrift', e => { const L = e.cl, R = L.raven, P = e.pr; L.warn = null; L.arms = []; L.rocks = []; world.scrollTarget = 0; if (!proFall(e)) { towPut(e); return; } L.fall = (L.fall || 0) + 1; R.y += 0.5 + L.fall * 0.006; P.y = R.y - 6; R.lean = (R.lean || 0) + 0.012; feel.shake = Math.max(feel.shake, 4); if (gf % 12 === 0) sfx('gboom'); towPut(e); }); }
/* (what tower3d.js draws) */
B.TOW = TOW; B.tow = () => { const e = towOf(); if (!e) return null; const L = e.cl; return { id: e.__fv, st: L.st, t: L.t, n: L.n, phi: L.phi, pv: L.pv, wy0: L.wy0, sc0: L.sc0, wheel: L.wheel || 0, counter: L.counter, arms: L.arms, cold: weak(e, 'foundry'), rocks: L.rocks, raven: L.raven, pro: e.pr, warn: L.warn, hint: L.hint || 0, won: L.won, jolt: L.jolt, broken: L.broken || 0, dying: e.dying || 0, fall: L.fall || 0, parts: e.parts }; };
/* how far ahead the tower stands while the castle is flown over (the view leans towards it) */
B.towAhead = () => { const e = towOn() && world.enemies.find(q => q.type === 'boss' && q.kind === 'castle' && !q.dead && q.gateWy !== undefined); return e ? { wy: e.gateWy - TOW.u, y: e.gateWy - TOW.u + world.scroll, breach: !!e.breach, up: !!e.cl } : aheadOfIt(); };
const aheadOfIt = () => { const h = world.fortOf !== run.sortie && hillU(); /* (until the castle is there: the warning before it takes four seconds) */ return h && h.u > -1100 ? { wy: h.gate - TOW.u, y: h.u - TOW.u, breach: false, up: false } : null; }; /* (seen from the hill's foot) */
B.hill = () => { const h = hillU(); return h ? h.u : -1e9; };

/* NIGHT RULES */ /* (night-rules.js, level 3's own, is put in here: main.js, bootGame) */
B.ready = true;
})();
