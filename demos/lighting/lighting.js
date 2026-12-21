/* FEUERVOGEL 89: dynamic lighting demo (demos/lighting/index.html). Runs inside the game's own page, loaded by the demo
   page into the game's frame. It changes nothing in the game's code or its simulation: it reads world, player and the
   plan each drawn frame and adds one light pass, inserted where the world, the planes and the player are drawn and the
   explosions' flames, the enemy bullets and the HUD are not yet (drawLocks, in renderMain). Like Ash mode, it only
   draws: no random streams, nothing in the snapshot. The demo page runs it inside the game's closure (window.__sf, which
   its copy of the game opens) after tests/harness.js, whose bot flies the ship, and talks to it with postMessage.

   The light pass, every frame:
   1. L, a small light buffer (a quarter, half or the whole canvas): black, then every light added as a soft sprite.
   2. A, the canvas's size: L stretched up, multiplied by the frame drawn so far, giving light x colour of the ground.
   3. The frame is multiplied by the ambient colour (darker and bluer at night), then A is added onto it with a gain
      (doubled onto itself, then added once): the night's ground is painted dark, so a lit spot shows its own colours
      several times brighter than the baked night.
   4. Bloom: L added once more at low strength, the glow in the air around each light.
   Low and Medium quality do 2 and 3 in one step instead: 'color-dodge' with L brightens each pixel by 1 / (1 - light),
   in proportion to its own colour, as the exact path does. Three full-screen draws instead of seven. */
(() => {
if (window.__lightDemo) return; window.__lightDemo = true;
const SCENES = {
  night: { level: 3, loops: 0, dark: 0.55 },
  moon: { level: 3, loops: 1, dark: 0.45 },
  hammer: { level: 3, loops: 0, dark: 0.55 },
  harbour: { level: 6, loops: 1, dark: 0.3 },
  day: { level: 1, loops: 0, dark: 0 },
};
const sceneId = SCENES[window.__lightScene] ? window.__lightScene : 'night', SC = SCENES[sceneId];
const opts = { on: true, split: 0.5, dark: SC.dark, intensity: 1, quality: 1, bloom: true, auto: true,
  explosions: true, shots: true, bullets: true, flashes: true, engines: true, fires: true, lamps: true, search: true };
const NIGHT_AMB = [92, 104, 162];
const toParent = m => { try { if (parent !== window) parent.postMessage(Object.assign({ lightDemo: true }, m), '*'); } catch (e) { /* not in a frame */ } };
addEventListener('message', ev => {
  const d = ev.data; if (!d || !d.lightDemo || ev.source !== parent) return;
  if (d.opts) { const wasAuto = opts.auto; Object.assign(opts, d.opts); if (wasAuto && !opts.auto) clearKeys(); }
  if (d.restart) startScene();
});

/* ---------- light sprites ---------- */
const OPT = CTX_OPT; /* Android: the game's canvases are CPU canvases, so these are too (no copies between CPU and GPU each frame) */
const mkc = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return [c, c.getContext('2d', OPT)]; };
const sprites = new Map();
function glow(col) { /* a soft round light, 64 px, the colour 'r,g,b', falling off smoothly to nothing at its rim */
  let s = sprites.get(col); if (s) return s;
  const [c, x] = mkc(64, 64), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (let i = 0; i <= 8; i++) { const t = i / 8, a = (1 - t) * (1 - t); g.addColorStop(t, `rgba(${col},${a.toFixed(3)})`); }
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); sprites.set(col, c); return c;
}
let coneSpr = null;
function cone() { /* a searchlight's beam: 160 px long, its origin at the left middle, soft at the edges and fading along its length */
  if (coneSpr) return coneSpr;
  const [c, x] = mkc(160, 64), half = 0.17;
  for (let k = 0; k < 4; k++) { const hw = half * (1 - k * 0.22), g = x.createLinearGradient(0, 0, 160, 0);
    g.addColorStop(0, 'rgba(255,250,225,0.10)'); g.addColorStop(0.2, 'rgba(255,250,225,0.30)'); g.addColorStop(0.85, 'rgba(255,248,215,0.26)'); g.addColorStop(1, 'rgba(255,248,215,0)');
    x.fillStyle = g; x.beginPath(); x.moveTo(0, 32); x.lineTo(160, 32 - Math.tan(hw) * 160); x.lineTo(160, 32 + Math.tan(hw) * 160); x.closePath(); x.fill(); }
  return (coneSpr = c);
}

/* ---------- buffers ---------- */
let L, lx, A, ax, q = 0, CW = 0, CHh = 0, LW = 0, LH = 0;
function buffers() {
  const qq = opts.quality === 0 ? 0.25 : opts.quality === 2 ? 1 : 0.5;
  if (qq === q && CW === cv.width && CHh === cv.height) return;
  q = qq; CW = cv.width; CHh = cv.height; LW = Math.ceil(CW * q); LH = Math.ceil(CHh * q);
  [L, lx] = mkc(LW, LH); [A, ax] = mkc(CW, CHh);
}

/* ---------- gathering the lights ---------- */
let ox = 0, oy = 0, nLights = 0, amp = 1;
function light(x, y, r, col, a) {
  a *= amp; if (a <= 0.01 || r < 1) return; x += ox; y += oy;
  if (x + r < 0 || x - r > CW || y + r < 0 || y - r > CHh) return;
  lx.globalAlpha = Math.min(1, a); lx.drawImage(glow(col), (x - r) * q, (y - r) * q, 2 * r * q, 2 * r * q); nLights++;
}
function beam(x, y, ang, len, a) {
  x += ox; y += oy; lx.save(); lx.globalAlpha = a * amp; lx.translate(x * q, y * q); lx.rotate(ang); lx.scale(len / 160 * q, len / 160 * q);
  lx.drawImage(cone(), 0, -32); lx.restore(); nLights++;
}
const flick = (seed, sp = 0.31) => 0.82 + 0.12 * Math.sin(gf * sp + seed) + 0.06 * Math.sin(gf * 0.77 + seed * 2.3);
const seen = new WeakMap(); let flashes = [];
function gather() {
  const sc = Math.floor(world.scroll), S = run.sortie, P = S && S.plan && S.planFor === world.stageBaseP ? S.plan : null;
  /* the plan's lights: the lamps, lit windows and furnaces baked into the night's ground also light what flies over them */
  if (opts.lamps && P && P.lights) for (const l of P.lights) { if (!(l.r > 0) || !l.c) continue; const sy = S.planY0 - l.y + sc; if (sy < -40 || sy > CHh + 40) continue;
    light(l.x, sy, Math.min(40, l.r * 1.5), `${l.c[0] | 0},${l.c[1] | 0},${l.c[2] | 0}`, (l.a || 0.5) * 0.55); }
  /* the plan's fires: each one flickers and lights the streets around it */
  if (opts.fires && P && P.fires) for (const f of P.fires) { if (f.smoke) continue; const sy = S.planY0 - f.y + sc; if (sy < -50 || sy > CHh + 50) continue;
    const s = (f.seed || f.x * 7 + f.y) % 97; light(f.x, sy, Math.min(48, 20 + Math.max(f.w || 2, f.h || 2) * 1.2) * flick(s, 0.21), '255,128,48', 0.7 * flick(s)); }
  /* explosions, flames, sparks, embers */
  if (opts.explosions) { let nf = 0;
    for (const p of world.parts) { const f = p.life / p.max;
      if (p.kind === 'fx') { if (p.delay > 0) continue; const r = (22 + p.si * 15) * (0.75 + 0.45 * (1 - f));
        light(p.x, p.y, r, '255,164,72', Math.min(1, f * 1.6)); if (f > 0.65) light(p.x, p.y, r * 0.55, '255,240,205', (f - 0.65) * 2.6); }
      else if (p.kind === 'flame') { if (nf++ > 90) continue; light(p.x, p.y, 13, '255,136,48', 0.45 * f * flick(p.x + p.y)); }
      else if (p.kind === 'fire' || p.kind === 'flash') light(p.x, p.y, (p.r || 3) * 4, '255,150,60', 0.6 * f);
      else if (p.kind === 'spark') light(p.x, p.y, 7, '255,214,150', 0.5 * f);
      else if (p.kind === 'debris') light(p.x, p.y, 5, '255,120,40', 0.35 * f); } }
  /* the player's fire */
  if (opts.shots) for (const s of world.shots) light(s.x, s.y, s.k === 'l' ? 17 : 11, s.k === 'l' ? '210,228,255' : '255,232,160', s.k === 'l' ? 0.5 : 0.42);
  /* enemy fire, and a muzzle flash where each bullet first appears */
  if (opts.bullets || opts.flashes) for (const b of world.ebul) {
    if (b.kind === 'zone' || b.dead) continue;
    if (opts.flashes && !seen.has(b)) { seen.set(b, 1); if (flashes.length < 40 && b.kind !== 'mortar') flashes.push({ x: b.x, y: b.y, t: gf }); }
    if (!opts.bullets) continue;
    if (b.kind === 'mortar') continue;
    if (b.kind === 'mega') light(b.x, b.y, 28, '255,120,90', 0.75);
    else if (b.kind === 'rocket' || b.kind === 'srocket') light(b.x, b.y, 15, '255,160,70', 0.6);
    else if (b.kind === 'flak' || b.kind === 'shell') light(b.x, b.y, 12, '255,190,120', 0.45);
    else light(b.x, b.y, b.big ? 18 : 12, '255,84,120', b.big ? 0.6 : 0.5); }
  if (opts.flashes) { flashes = flashes.filter(f => gf - f.t < 6); for (const f of flashes) light(f.x, f.y, 20, '255,206,130', 0.85 * (1 - (gf - f.t) / 6)); }
  /* engines: the firebird's, every plane's, and the wrecks that burn as they fall */
  if (opts.engines) {
    for (const p of [player, typeof p2 !== 'undefined' ? p2 : null]) if (p && !p.dead) { light(p.x, p.y + 15, 22 * flick(3, 0.9), '255,150,60', 0.6); light(p.x, p.y, 26, '170,190,255', 0.16); }
    for (const e of world.enemies) { if (e.ground || e.surface || e.dead || e.type === 'boss' || e.type === 'troop') continue;
      if (e.dying || e.crash) light(e.x, e.y, 18, '255,120,40', 0.6 * flick(e.x));
      else light(e.x, e.y - (e.hh || 6) * 0.7, 9, '255,150,70', 0.32); } }
  /* searchlights, flares, the boss's lights */
  if (opts.search) for (const e of world.enemies) {
    if (e.type === 'search' && !e.dead && !(e.off > 60) && e.y > -80 && e.y < CHh + 80) beam(e.x, e.y, e.ba, 150, 0.22);
    else if (e.type === 'flare' && !e.dead && e.r > 1) light(e.x, e.y, e.r * 1.35, e.caught > 0 ? '255,80,60' : '255,246,205', 0.8);
    else if (e.type === 'boss' && !e.dying && e.parts) for (const pt of e.parts) if (pt.k === 'light' && !pt.dead && pt.sx !== undefined && (e.kind !== 'railgun' || (e.lightT !== undefined && e.lightT > (pt.ox < 0 ? 1 : 25)))) {
      const x0 = e.x + pt.ox, y0 = e.y + pt.oy, d = Math.hypot(pt.sx - x0, pt.sy - y0); beam(x0, y0, Math.atan2(pt.sy - y0, pt.sx - x0), d + 20, 0.35); light(pt.sx, pt.sy, 26, pt.caught > 0 ? '255,80,60' : '255,248,215', 0.5); } }
  /* the Nova: the whole screen lit for a moment */
  if (opts.explosions && feel.bombFx > 0) { lx.globalAlpha = Math.min(1, feel.bombFx / 40) * 0.85 * amp; lx.fillStyle = 'rgb(255,226,180)'; lx.fillRect(0, 0, LW, LH); }
}

/* ---------- the pass ---------- */
let msAvg = 0, frames = 0;
function pass() {
  if (!opts.on || app.state !== 'play') return;
  const t0 = performance.now(); buffers();
  const T = ctx.getTransform ? ctx.getTransform() : { e: 0, f: 0 }, d = opts.dark, exact = opts.quality === 2; ox = T.e; oy = T.f; nLights = 0;
  amp = exact ? 1 : Math.min(1, 0.6 * opts.intensity * (0.55 + d));
  lx.globalAlpha = 1; lx.globalCompositeOperation = 'source-over'; lx.fillStyle = '#000'; lx.fillRect(0, 0, LW, LH);
  lx.globalCompositeOperation = 'lighter'; gather(); lx.globalAlpha = 1; lx.globalCompositeOperation = 'source-over';
  const sx = Math.round(CW * opts.split), w = CW - sx;
  if (w > 0) {
    if (exact) { /* A = the light x the frame */
      ax.globalCompositeOperation = 'source-over'; ax.globalAlpha = 1; ax.imageSmoothingEnabled = true; ax.drawImage(L, 0, 0, LW, LH, 0, 0, CW, CHh);
      ax.globalCompositeOperation = 'multiply'; ax.drawImage(cv, 0, 0); }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.beginPath(); ctx.rect(sx, 0, w, CHh); ctx.clip(); ctx.imageSmoothingEnabled = true;
    if (d > 0) { ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgb(${NIGHT_AMB.map(c => Math.round(255 - d * (255 - c))).join(',')})`; ctx.fillRect(sx, 0, w, CHh); }
    if (exact) { const gain = opts.intensity * (1 + 4 * d); let n = 1; ax.globalCompositeOperation = 'lighter';
      while (n < gain) { ax.drawImage(A, 0, 0); n *= 2; }
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = gain / n; ctx.drawImage(A, 0, 0); }
    else { ctx.globalCompositeOperation = 'color-dodge'; ctx.drawImage(L, 0, 0, LW, LH, 0, 0, CW, CHh); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; }
    if (opts.bloom) { ctx.globalAlpha = Math.min(1, (0.22 + 0.3 * d) * opts.intensity / amp); ctx.drawImage(L, 0, 0, LW, LH, 0, 0, CW, CHh); }
    ctx.restore();
  }
  if (sx > 0 && sx < CW) { /* the divide between today's look (left) and the lit one (right) */
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = 'rgba(255,240,210,0.75)'; ctx.fillRect(sx, 0, 1, CHh);
    if (sx > 30) textS('TODAY', sx - 4, 28, '#c8c0ec', 1, 'right'); if (CW - sx > 26) textS('LIT', sx + 5, 28, '#ffd27a', 1, 'left'); ctx.restore(); }
  const ms = performance.now() - t0; msAvg = frames ? msAvg * 0.95 + ms * 0.05 : ms;
  if (++frames % 30 === 0) toParent({ stats: { ms: msAvg, fps: fpsShown, lights: nLights, light: LW + '×' + LH, canvas: CW + '×' + CHh, lowFX } });
}

/* ---------- the run: a scene flown by the test bot, which cannot die ---------- */
function clearKeys() { if (typeof keys !== 'undefined') for (const k of ['arrowleft', 'arrowright', 'arrowup', 'arrowdown']) keys[k] = false; }
function startScene() {
  if (app.booting) finishBoot();
  settings.diff = 1; startEnigma(SC.level, false, SC.loops); acc = 0; last = performance.now();
  run.lightScene = sceneId;
}
let idle = 0;
function hook() {
  const realLocks = drawLocks; drawLocks = function () { try { pass(); } catch (e) { console.error(e); } return realLocks.apply(this, arguments); };
  const realUpdate = update; update = function () {
    if (opts.auto && window.SF && app.state === 'play') SF.bot();
    realUpdate.apply(this, arguments);
    /* the level over (results, the next level, the title): fly the scene again */
    const done = app.state !== 'play' || app.results || app.congrats || !run.sortie || run.sortie.level !== SC.level;
    if (done) { if (++idle > 150) { idle = 0; startScene(); } } else idle = 0;
  };
  startScene(); toParent({ ready: sceneId });
}
/* The demo must not touch a player's saves: on the game's own site it shares their storage. From here on, writes stay in memory. */
function sandboxStore() {
  const mem = new Map(), get = store.get.bind(store), getJSON = store.getJSON.bind(store);
  store.set = (k, v) => { mem.set(k, String(v)); }; store.setJSON = (k, v) => { mem.set(k, JSON.stringify(v)); }; store.remove = k => { mem.set(k, null); };
  store.get = (k, fb = null) => mem.has(k) ? (mem.get(k) === null ? fb : mem.get(k)) : get(k, fb);
  store.getJSON = (k, fb = null) => { if (!mem.has(k)) return getJSON(k, fb); const v = mem.get(k); try { return v === null ? fb : JSON.parse(v); } catch (e) { return fb; } };
}
/* tapping the demo's controls takes the focus from the game's frame, and the game pauses on blur: with the autopilot on, it flies on */
setInterval(() => { if (!opts.auto || !app.paused || document.hidden || app.state !== 'play') return;
  if (app.blurPaused) { app.paused = false; app.blurPaused = false; } else if (typeof togglePause === 'function') togglePause(); }, 300);
sandboxStore(); if (window.SF) SF.setMode('immortal');
hook();
})();
