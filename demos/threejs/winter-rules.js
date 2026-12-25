/* Feuervogel 3D: what level 5's winter land has of its own on the way to the gorge (?level=5&land=valley): rules. Run inside the game after bridge.js, as that is. winter.js lays the places (D.slabs, D.dam, D.storm), snow3d.js draws from B.winter().
     snow slopes   slabs of snow hang on the mountains over the road, and under each a convoy stands before a drift. Shot loose, the snow runs down over the road and takes all on the ground with it:
                   what the gorge's rim will do to the trains is learned here
     the whiteout  over the woods and the airfield it storms: the land goes white, the gusts push the ship
     the dam       the grey train runs over its top, all guns out, and is gone before it can be stopped: it is met again in the gorge (gorge-rules.js) */
(function () {
const B = window.FV3B, SLAB = B.SLAB = { hp: 9, run: 46, over: 46, per: 700 }, TRAIN = B.DAMRUN = { v: 2.7, at: 74, frames: 262 }; let st = null;
const land = () => { const S = run.sortie; return S && S.winterLand && S.plan && S.plan.land3 && S.plan.land3.winter ? S : null; };
ENT.gwslab = { stats: { hp: SLAB.hp, hw: 24, hh: 15, score: 500 }, update(e) { e.x = e.wx; e.y = e.wy + Math.floor(world.scroll); if (e.y > H + 40) e.dead = true; }, onKill(e) { e.dead = true; const s = e.slab; if (s.t >= 0) return true; s.t = 0; s.n = 0; addScore(500); sfx('gboom'); feel.shake = Math.max(feel.shake, 5); haptic('big'); return true; } };
if (typeof DEATHS === 'object') DEATHS.gwslab = { onKill: ENT.gwslab.onKill };
function begin(S) { const D = S.plan.land3; st = { S, run, slabs: (D.slabs || []).map(s => ({ ...s, wy: S.planY0 - s.y, t: -1, on: false, n: 0 })), dam: D.dam ? { t: -1, wy: S.planY0 - D.dam.y, y: D.dam.y, x: D.dam.x } : null, storm: 0, told: 0, held: [], ev: [] }; }
function slabs(S) {
  const sc = Math.floor(world.scroll);
  for (const s of st.slabs) {
    const y = s.wy + sc; if (!s.on) { if (y > -70 && y < 200) { s.on = true; const o = G('gwslab', s.x, s.wy, { slab: s }); o.hp = SLAB.hp * hpm(); o.maxhp = o.hp; world.enemies.push(o);
      /* the convoy before the drift: it cannot go on, and its last car shoots */
      const down = Math.PI / 2; for (const [k, t] of [[-24, 'truck'], [-2, 'truck'], [21, 'acar']]) { const e = G(t, S.plan.mx[s.y - k], s.wy + k, { hd: down, ta: down, cd: 90 }); world.enemies.push(e); st.held.push([e, e.wx, e.wy]); } } continue; }
    if (y > 40 && !st.told && s.t < 0) { st.told = 1; showMsg('SNOW ON THE SLOPE', 'SHOOT IT DOWN ON THE ROAD', 130); }
    if (s.t < 0 || s.t > 400) continue; s.t++; if (s.t > SLAB.run + 8) continue; const f = s.t / SLAB.run, x = s.x + (s.to - s.x) * f, d = Math.sign(s.to - s.x);
    for (const e of world.enemies.slice()) if (e.ground && !e.dead && !e.dying && e.type !== 'gwslab' && e.type !== 'bridge' && e.wx !== undefined && Math.abs(e.wy - s.wy) < s.half && (x - e.wx) * d > 0 && (e.wx - s.x) * d > -30) { e.turDead = true; e.hp = 0; e.buried = true; kill(e); if (e.type !== 'troop') s.n++; }
    if (s.t === SLAB.run + 6 && s.n) { const v = SLAB.per * s.n; addScore(v); label((s.x + s.to) / 2, y - 14, 'BURIED ' + v); sfx('power'); }
  }
  for (const h of st.held) { const e = h[0]; if (e.dead) continue; if (e.y < H * 0.72) { e.wx = h[1]; e.wy = h[2]; e.x = e.wx; e.y = e.wy + sc; } } st.held = st.held.filter(h => !h[0].dead);
}
function storm(S) {
  const Z = S.plan.land3.storm; if (!Z) return; const row = S.planY0 + world.scroll - H * 0.5, k = clamp(Math.min((row - Z[0]) / 90, (Z[1] - row) / 90), 0, 1); if (k > 0 && st.storm === 0) { showMsg('WHITEOUT', 'HOLD THE SHIP', 120); if (typeof sfx === 'function') sfx('whoosh'); } st.storm = k; if (!k) return;
  const p = player, g = st.gust = Math.max(0, Math.sin(gf / 97) + 0.5 * Math.sin(gf / 41)) * k; if (p && !p.dead && g > 0.2) p.x = clamp(p.x + 0.55 * g, 12, W - 12); if (gf % 190 === 0) sfx('whoosh');
}
function dam() {
  const d = st.dam, sc = Math.floor(world.scroll); if (!d) return; const y = d.wy + sc; if (d.t < 0) { if (y >= TRAIN.at && y < TRAIN.at + 60 && !world.bossSpawned) { d.t = 0; sfx('whistle'); haptic('warn'); showMsg('WINTER WOLF', 'IT RUNS FOR THE GORGE', 150); } return; }
  if (++d.t > TRAIN.frames) return; const x0 = -70 + d.t * TRAIN.v; if (d.t % 5 === 0) feel.shake = Math.max(feel.shake, 1.5); if (d.t === 120) sfx('howl');
  [50, 98, 146].forEach((o, i) => { const x = x0 - o; if (x < 24 || x > W - 24 || !hasT() || (d.t + i * 14) % 42) return; const [sx, sy] = window.fvSeen ? window.fvSeen({ ground: true, type: 'spot' }, x, y) : [x, y], a = aim(sx, sy); for (const k of i === 2 ? [0] : [-0.13, 0.13]) eshot(sx, sy, a + k, bspeed() * 0.95, i === 2 ? undefined : 'B'); flash(sx, sy, 6); smokePuff(sx, sy); sfx('cannon'); });
}
{ const real = B.step; B.step = () => { const r = real(), S = land(); if (!S || app.state !== 'play') { if (!S) st = null; return r; } if (!st || st.S !== S || st.run !== run) begin(S); if (gf === st.gf) return r; st.gf = gf; slabs(S); storm(S); dam(); return r; }; }
B.winter = () => st && land() === st.S ? { slabs: st.slabs.map(s => ({ ...s, y: s.y, hp: (world.enemies.find(e => e.slab === s) || { hp: SLAB.hp }).hp })), dam: st.dam && st.dam.t >= 0 && st.dam.t <= TRAIN.frames ? { t: st.dam.t, x: -70 + st.dam.t * TRAIN.v, y: st.dam.y } : null, storm: st.storm, gust: st.gust || 0, subs: world.enemies.filter(e => e.type === 'sub' && !e.dead).map(e => ({ id: e.__fv, x: e.wx, wy: e.wy, st: e.st, stT: e.stT })) } : null;
B.winterState = () => st; /* (for the tests) */
})();
