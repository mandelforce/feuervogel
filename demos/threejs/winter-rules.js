/* Feuervogel 3D: what level 5's winter land has of its own on the way to the gorge (?level=5&land=valley): rules. Run inside the game after bridge.js, as that is. winter.js lays the places (D.slabs, D.dam, D.storm), snow3d.js draws from B.winter().
     snow slopes   slabs of snow hang on the mountains over the road, and under each a convoy stands before a drift. Shot loose, the snow runs down over the road and takes all on the ground with it:
                   what the gorge's rim will do to the trains is learned here
     the ice       tanks stand on the great lake, by thin places in its ice: one of those shot in, the ice breaks and all that stands round it goes down
     the cable car its cabins cross the valley over the village, a gun in each; shot off its rope a cabin falls on what is below
     the whiteout  over the airfield it storms: the land goes white, the gusts push the ship
     the dam       the grey train runs over its top, all guns out, and is gone before it can be stopped: it is met again in the gorge (gorge-rules.js) */
(function () {
const B = window.FV3B, SLAB = B.SLAB = { hp: 9, run: 46, over: 46, per: 700 }, TRAIN = B.DAMRUN = { v: 2.7, at: 74, frames: 262 }; let st = null;
const land = () => { const S = run.sortie; return S && S.winterLand && S.plan && S.plan.land3 && S.plan.land3.winter ? S : null; };
ENT.gwslab = { stats: { hp: SLAB.hp, hw: 24, hh: 15, score: 500 }, update(e) { e.x = e.wx; e.y = e.wy + Math.floor(world.scroll); if (e.y > H + 40) e.dead = true; }, onKill(e) { e.dead = true; const s = e.slab; if (s.t >= 0) return true; s.t = 0; s.n = 0; addScore(500); sfx('gboom'); feel.shake = Math.max(feel.shake, 5); haptic('big'); return true; } };
if (typeof DEATHS === 'object') DEATHS.gwslab = { onKill: ENT.gwslab.onKill };
const ICE = B.ICE = { hp: 8, per: 700 }, CAB = B.CAB = { hp: 12, v: 0.42, cd: 96, pay: 1500, fall: 34 };
ENT.gwice = { stats: { hp: ICE.hp, hw: 13, hh: 11, score: 300 }, update(e) { e.x = e.wx; e.y = e.wy + Math.floor(world.scroll); if (e.y > H + 40) e.dead = true; }, onKill(e) { e.dead = true; const f = e.floe; if (f.t >= 0) return true; f.t = 0; addScore(300); sfx('gboom'); feel.shake = Math.max(feel.shake, 6); haptic('big'); return true; } };
ENT.gwcab = { stats: { hp: CAB.hp, hw: 11, hh: 9, score: CAB.pay }, update(e) { const q = e.cab; e.wx = q.x; e.x = e.wx; e.y = e.wy + Math.floor(world.scroll); if (e.y > H + 40) { e.dead = true; return; } if (--e.cd <= 0 && e.y > 16 && e.y < H * 0.62 && hasT() && e.x > 16 && e.x < W - 16) { e.cd = Math.round(CAB.cd * fireSlow()); const [x, y] = window.fvSeen ? window.fvSeen(e, e.x, e.y) : [e.x, e.y], a = aim(x, y); for (const k of [-0.12, 0.12]) eshot(x, y, a + k, bspeed()); flash(x, y, 3); sfx('gun'); } }, onKill(e) { e.dead = true; const q = e.cab; if (q.t >= 0) return true; q.t = 0; addScore(CAB.pay); label(e.x, e.y - 12, String(CAB.pay)); sfx('boom'); return true; } };
if (typeof DEATHS === 'object') { DEATHS.gwice = { onKill: ENT.gwice.onKill }; DEATHS.gwcab = { onKill: ENT.gwcab.onKill }; }
/* all of the ground's within r of a place goes down */
function sink(x, wy, r, per, word) { let n = 0; for (const e of world.enemies.slice()) if (e.ground && !e.dead && !e.dying && !['gwslab', 'gwice', 'gwcab', 'bridge'].includes(e.type) && e.wx !== undefined && Math.hypot(e.wx - x, e.wy - wy) < r) { e.turDead = true; e.hp = 0; e.buried = true; kill(e); if (e.type !== 'troop') n++; } if (n) { addScore(per * n); label(x, wy + world.scroll - 14, word + ' ' + per * n); sfx('power'); } return n; }
function ice(S) {
  const sc = Math.floor(world.scroll); for (const f of st.floes) { const y = f.wy + sc; if (!f.on) { if (y > -64 && y < 220) { f.on = true; const o = G('gwice', f.x, f.wy, { floe: f }); o.hp = o.maxhp = ICE.hp * hpm(); world.enemies.push(o); f.e = o; for (const m of f.men) { const wy = S.planY0 - m.y; if (!placeOK(m.x, wy, 2)) continue; if (m.t === 'flak') makeFlak(m.x, wy); else world.enemies.push(G(m.t, m.x, wy, tankStats({ road: false, hd: PI / 2, v: 0, summit: true }))); } } continue; }
    if (f.t < 0 || f.t > 900) continue; f.t++; if (f.t === 12) { f.n = sink(f.x, f.wy, f.r, ICE.per, 'SUNK'); boom(f.x, y, 12, 'g'); } if (f.t > 12 && f.t < 400 && f.t % 8 === 0) sink(f.x, f.wy, f.r - 8, ICE.per, 'SUNK'); } /* (nor can one cross it later) */
}
function cable(S) {
  const c = st.cable; if (!c) return; const sc = Math.floor(world.scroll), y = c.wy + sc; if (y < -40 || y > H + 60) return; const X = c.xb - c.xa;
  if (!c.on) { c.on = true; c.cabs.forEach((q, i) => { const e = G('gwcab', q.x, c.wy, { cab: q, noGuard: true }); e.hp = e.maxhp = CAB.hp * hpm(); e.cd = 40 + i * 30; world.enemies.push(e); }); }
  c.cabs.forEach((q, i) => { if (q.t < 0) { q.u += CAB.v / X * q.d; if (q.u > 0.94 || q.u < 0.06) q.d *= -1; q.x = c.xa + X * q.u; } else if (q.t <= CAB.fall) { if (++q.t === CAB.fall) { boom(q.x, y, 18, 'g'); feel.shake = Math.max(feel.shake, 5); sink(q.x, c.wy, 24, 700, 'CRUSHED'); } } });
}
function begin(S) { const D = S.plan.land3; st = { S, run, slabs: (D.slabs || []).map(s => ({ ...s, wy: S.planY0 - s.y, t: -1, on: false, n: 0 })), dam: D.dam ? { t: -1, wy: S.planY0 - D.dam.y, y: D.dam.y, x: D.dam.x } : null, storm: 0, told: 0, held: [], ev: [], floes: (D.floes || []).map(f => ({ ...f, wy: S.planY0 - f.y, t: -1, on: false })), cable: D.cable ? { ...D.cable, wy: S.planY0 - D.cable.y, cabs: [0.16, 0.5, 0.84].map((u, i) => ({ u, d: i % 2 ? -1 : 1, x: D.cable.xa + (D.cable.xb - D.cable.xa) * u, t: -1 })) } : null }; }
function slabs(S) {
  const sc = Math.floor(world.scroll);
  for (const s of st.slabs) {
    const y = s.wy + sc; if (!s.on) { if (y > -70 && y < 200) { s.on = true; const o = G('gwslab', s.x, s.wy, { slab: s }); o.hp = SLAB.hp * hpm(); o.maxhp = o.hp; world.enemies.push(o);
      /* the convoy before the drift: it cannot go on, and its last car shoots */
      const down = Math.PI / 2; for (const [k, t] of [[-24, 'truck'], [-2, 'truck'], [21, 'acar']]) { const e = G(t, S.plan.mx[s.y - k], s.wy + k, { hd: down, ta: down, cd: 90 }); world.enemies.push(e); st.held.push([e, e.wx, e.wy]); } } continue; }
    if (y > 40 && !st.told && s.t < 0) { st.told = 1; showMsg('SNOW ON THE SLOPE', 'SHOOT IT DOWN ON THE ROAD', 130); }
    if (s.t < 0 || s.t > 400) continue; s.t++; if (s.t > SLAB.run + 8) continue; const f = s.t / SLAB.run, x = s.x + (s.to - s.x) * f, d = Math.sign(s.to - s.x);
    for (const e of world.enemies.slice()) if (e.ground && !e.dead && !e.dying && !['gwslab', 'gwice', 'gwcab', 'bridge'].includes(e.type) && e.wx !== undefined && Math.abs(e.wy - s.wy) < s.half && (x - e.wx) * d > 0 && (e.wx - s.x) * d > -30) { e.turDead = true; e.hp = 0; e.buried = true; kill(e); if (e.type !== 'troop') s.n++; }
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
{ const real = B.step; B.step = () => { const r = real(), S = land(); if (!S || app.state !== 'play') { if (!S) st = null; return r; } if (!st || st.S !== S || st.run !== run) begin(S); if (gf === st.gf) return r; st.gf = gf; slabs(S); ice(S); cable(S); storm(S); dam(); return r; }; }
B.winter = () => st && land() === st.S ? { floes: st.floes.map(f => ({ x: f.x, wy: f.wy, r: f.r, t: f.t, hurt: f.e ? 1 - f.e.hp / f.e.maxhp : 0 })), cable: st.cable && { y: st.cable.y, wy: st.cable.wy, xa: st.cable.xa, xb: st.cable.xb, top: st.cable.top, fall: CAB.fall, cabs: st.cable.cabs },  slabs: st.slabs.map(s => ({ ...s, y: s.y, hp: (world.enemies.find(e => e.slab === s) || { hp: SLAB.hp }).hp })), dam: st.dam && st.dam.t >= 0 && st.dam.t <= TRAIN.frames ? { t: st.dam.t, x: -70 + st.dam.t * TRAIN.v, y: st.dam.y } : null, storm: st.storm, gust: st.gust || 0, subs: world.enemies.filter(e => e.type === 'sub' && !e.dead).map(e => ({ id: e.__fv, x: e.wx, wy: e.wy, st: e.st, stT: e.stT })) } : null;
B.winterState = () => st; /* (for the tests) */
})();
