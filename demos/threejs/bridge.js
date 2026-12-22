/* Three.js demo: the bridge into the real game. Run inside the game's closure (window.__sf, a test build's hook; the demo's copy of the page
   is opened like the lighting demo's), it lets the 3D page own the clock and read the run:
     FV3B.start(level)   a Campaign level in the Vogelfrei wide world (448 px), as Settings > Vogelfrei demo flies it
     FV3B.step()         one simulation step (the game's own update(); its own frame loop no longer steps)
     FV3B.info()         the run's numbers, the ship, the camera
     FV3B.ui()           what the in-game UI shows (hud.js); FV3B.confirm() answers its screens, FV3B.resume() starts GET READY
     FV3B.drawAtlas(A)   every enemy and boss drawn by the game's own drawEnemy / drawBoss into the 3D page's atlas canvas, each in its slot
     FV3B.drawOverlay(A, ox, oy)   the shots, the enemy bullets and the pickups, drawn by the game's own code (cut from renderMain), over a W x H window
     FV3B.events         what happened since the last read: explosions (boom), ground damage, the Nova, splashes, a boat sunk (sink)
   The game's own drawing is switched off (render does nothing): the 3D page draws. Saves stay in memory (sandboxStore, as the lighting demo).
   The game's file is not changed. */
(() => {
if (window.FV3B) return;
const B = window.FV3B = { god: false, events: [], warn: [] };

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
const realBoom = boom;
boom = function (x, y, size, layer = 'a') { B.events.push({ k: 'boom', x, wy: y - world.scroll, size: size || 8, layer }); return realBoom.apply(this, arguments); };
const realWD = worldDamage;
worldDamage = function (wx, wy, r) { B.events.push({ k: 'dmg', x: wx, wy, r }); return realWD.apply(this, arguments); };
const realSplash = splash;
splash = function (x, y, size) { B.events.push({ k: 'splash', x, wy: y - world.scroll, size: size || 8 }); return realSplash.apply(this, arguments); };
/* is the ground at (x, wy) water (a plane shot down there splashes, as the game decides it) */
B.water = (x, wy) => WATER.has(terrainType(Math.floor(x), Math.floor(wy)));
const realBomb = bomb;
bomb = function () { const b0 = run.bombs, r = realBomb.apply(this, arguments); if (run.bombs < b0 && player) B.events.push({ k: 'nova', x: player.x, wy: player.y - world.scroll }); return r; };

/* the run */
B.keys = keys;
/* the Enigma Run's own sprites (PNGs) come in a moment after a level's start: true once they are in use */
B.artReady = () => ENIG_ART.on;
B.start = level => {
  if (app.booting) finishBoot();
  settings.diff = 1; VF.level = level; vfSetup(); startEnigma(level, false);
  acc = -1e15; app.paused = false; B.events.length = 0;
};
B.step = () => {
  if (app.state !== 'play' && app.state !== 'over') return app.state;
  if (app.paused) { app.paused = false; app.blurPaused = false; }
  update(); acc = -1e15;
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
/* Enigma level 1's carrier (the Graf Zeppelin): its state, and its live deck (the game's own drawCarrier: the painted ship, the parked planes,
   the crew, the lights, the wrecked guns) drawn into the 3D page's canvas with the carrier's centre at the canvas centre */
B.carrier = () => { const C = world.carrier; if (!C || C.gone) return null; return { x: C.x, y: C.y, wy: C.y - world.scroll, s: C.s, t: C.t, fly: !!C.fly, over: !!C.over }; };
B.drawCarrier = (A, cw, ch) => {
  const C = world.carrier; if (!C || C.gone) return false;
  const keep = ctx; ctx = A; A.setTransform(1, 0, 0, 1, 0, 0); A.clearRect(0, 0, cw, ch); A.imageSmoothingEnabled = false;
  A.save(); A.translate(cw / 2 - Math.round(C.x), ch / 2 - Math.round(C.y));
  try { drawCarrier(); } catch (err) { if (B.warn.length < 20) B.warn.push('carrier: ' + err.message); } finally { A.restore(); ctx = keep; }
  return true;
};
B.CV = { GUNS: CV.GUNS, BOW: CV.BOW };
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
B.info = () => {
  const S = run.sortie, p = player;
  return {
    gf, state: app.state, W, H, scroll: world.scroll, cam: VF.on ? vfCam() : 0,
    level: S ? S.level : 0, tod: (S && S.timeOfDay) || 'day', night: S ? S.timeOfDay === 'night' : (world.nightF || 0) > 0.5, /* (a level's own time of day: nightF still holds the dark of the level before) */
    results: !!(app.results || app.congrats), score: run.score, lives: run.lives, bombs: run.bombs,
    boss: world.enemies.some(e => e.type === 'boss' && !e.dying),
    p: p ? { x: p.x, y: p.y, dead: !!p.dead, inv: p.inv | 0, out: !!p.out, alt: p.alt === undefined ? 1 : p.alt, deck: !!p.deck } : null,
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
B.drawAtlas = A => {
  const keep = ctx, keepW = W; ctx = A; W = VF.on ? VF.W : W;
  A.setTransform(1, 0, 0, 1, 0, 0); A.clearRect(0, 0, A.canvas.width, A.canvas.height); A.imageSmoothingEnabled = false;
  const used = { boss: 0, big: 0, small: 0 }, out = [];
  try {
    for (const e of world.enemies) {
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
      const hd = boss && e.kind === 'ship' ? e.hd || 0 : 0;
      if (hd) { A.translate(Math.round(e.x), Math.round(e.y)); A.rotate(-hd); A.translate(-Math.round(e.x), -Math.round(e.y)); }
      /* the flagship's turrets and AA guns are 3D mounts in the 3D page: left out of its art (their places and aims go out in bp) */
      const hid = boss && e.kind === 'ship' ? e.parts.filter(p => (p.k === 'main' || p.k === 'aa') && !p.off) : [];
      for (const p of hid) p.off = true;
      try { if (boss) drawBoss(e); else drawEnemy(e); } catch (err) { if (B.warn.length < 20) B.warn.push(e.type + ': ' + err.message); }
      for (const p of hid) p.off = false;
      A.restore();
      out.push({ id: e.__fv, type: e.type, x: e.x, y: e.y, wy: e.y - world.scroll, sx, sy, s, boss, ground: !!e.ground, surface: !!e.surface, air: boss ? !!e.air && e.phase !== 'parked' && e.phase !== 'spool' : !e.ground && !e.surface, dying: !!e.dying, hw: e.hw, hh: e.hh, hd, onCv: e.type === 'cgun' ? 'gun' : e.type === 'cparked' || e.type === 'cfighter' ? 'deck' : null, cvAir: e.type === 'cfighter' ? e.air || 0 : 0, ga: e.ga || 0, cd: e.cd || 0, hit: e.hit || 0, plane: planeOf(e), h: headOf(e), bank: e.bank || 0, k: e.k || 1, crash: e.crash ? (e.ct || 0) : -1, tank: tankOf(e), car: carOf(e), up: !!e.up, ang: e.ang || 0, hdT: e.hd || 0, ta: e.ta === undefined ? e.hd || 0 : e.ta, moving: !!e.moving, turDead: !!e.turDead, rv: RVS.has(e.type) ? e.type : null, bp: boss && e.kind === 'ship' ? e.parts.filter(p => p.k === 'main' || p.k === 'aa').map(p => ({ k: p.k, x: p.bx === undefined ? p.ox : p.bx, y: p.by === undefined ? p.oy : p.by, a: p.ang || 0, dead: !!p.dead, hit: p.hit > 0, off: !!p.off })) : null, boat: BOATS.has(e.type) ? e.type : null, bh: e.rv && e.hd !== undefined ? e.hd : PI / 2, tb: e.tb || 0, st: e.st || '', stT: e.stT || 0, mother: !!e.mother, def: defOf(e), gas: e.gas ? e.gas.slice() : null, rc: e.rc ? (Array.isArray(e.rc) ? e.rc.slice() : e.rc) : 0, rot: e.rot || 0, ba: e.ba === undefined ? PI / 2 : e.ba, off: !!(e.off && e.off > 60), empty: !!e.empty, rocket: !!e.rocket });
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
  body = body.replace('drawVeil();', '');
  for (const f of ['drawStorm(); drawGust2();', 'drawP2();', 'drawPlayer();', "drawParts('a');", 'drawHitbox();', 'drawHiClouds();', 'drawDust();']) body = body.split(f).join('');
  overlayFn = eval('(function () {' + body + '\n})');
} catch (err) { B.warn.push('overlay: ' + err.message); }
B.drawOverlay = (A, ox, oy) => {
  if (!overlayFn) return;
  const keep = ctx, keepW = W; ctx = A; W = VF.on ? VF.W : W;
  try { A.save(); A.setTransform(1, 0, 0, 1, ox, oy); A.imageSmoothingEnabled = false; overlayFn(); if (app.state === 'over') drawFlyby(); /* (game over: the wreck's orb, the squadron) */ }
  catch (err) { if (B.warn.length < 20) B.warn.push('overlay: ' + err.message); }
  finally { A.restore(); ctx = keep; W = keepW; }
};
/* the showroom (main.js ?showroom): the level's boss, spawned by the game's own spawnBoss and drawn by drawBoss into slot (sx, sy, s) of
   the 3D page's atlas, then taken out of the run again (nothing steps it); and the carrier's deck at its starting scale */
B.bossArt = (A, sx, sy, s) => {
  spawnBoss();
  const e = world.enemies[world.enemies.length - 1]; if (!e || e.type !== 'boss') return null;
  world.enemies.pop();
  const keep = ctx, keepW = W; ctx = A; W = VF.on ? VF.W : W;
  try { A.setTransform(1, 0, 0, 1, 0, 0); A.clearRect(sx, sy, s, s); A.imageSmoothingEnabled = false; A.save(); A.beginPath(); A.rect(sx, sy, s, s); A.clip();
    A.translate(sx + s / 2 - Math.round(e.x), sy + s / 2 - Math.round(e.y)); const hid = e.kind === 'ship' ? e.parts.filter(p => p.k === 'main' || p.k === 'aa') : []; for (const p of hid) p.off = true; drawBoss(e); for (const p of hid) p.off = false; A.restore(); }
  catch (err) { if (B.warn.length < 20) B.warn.push('boss art: ' + err.message); }
  finally { ctx = keep; W = keepW; }
  return { id: -1, kind: e.kind, sx, sy, s, hd: 0, x: e.x, y: e.y, bp: e.kind === 'ship' ? e.parts.filter(p => p.k === 'main' || p.k === 'aa').map(p => ({ k: p.k, x: p.ox, y: p.oy, a: p.ang === undefined ? PI / 2 : p.ang, dead: false, hit: false, off: false })) : null };
};
B.ready = true;
})();
