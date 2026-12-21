/* FEUERVOGEL 89: dynamic lighting demo (demos/lighting/index.html). Runs inside the game's own page, loaded by the demo
   page into the game's frame. It changes nothing in the game's code or its simulation: it reads world, player and the
   plan each drawn frame and adds one light pass, inserted where the world, the planes and the player are drawn and the
   explosions' flames, the enemy bullets and the HUD are not yet (drawLocks, in renderMain). Like Ash mode, it only
   draws: no random streams, nothing in the snapshot. The demo page runs it inside the game's closure (window.__sf, which
   its copy of the game opens) after tests/harness.js, whose bot flies the ship, and talks to it with postMessage.

   The light pass, every frame:
   1. L, a small light buffer (a quarter or half the canvas): black, then every light added as a soft sprite (round
      glows, rings, stretched glows for beams and reflections, cones for searchlights).
   2. The frame is multiplied by the ambient colour (darker and bluer at night).
   3. Low and Medium: 'color-dodge' with L brightens each pixel by 1 / (1 - light), in proportion to its own colour.
      High: A = L x the frame, added back with a gain (light x the ground's colour, exact, about twice the cost).
   4. Bloom: L added once more at low strength, the glow in the air around each light.
   Two more things: a second shadow thrown away from a big explosion or a lightning flash, drawn with the game's own
   shadow() before the planes; and where a generator has been destroyed, the lamps of its district go dark. */
(() => {
if (window.__lightDemo) return; window.__lightDemo = true;
const SCENES = {
  night: { level: 3, loops: 0 }, moon: { level: 3, loops: 1 }, hammer: { level: 3, loops: 0 }, harbour: { level: 6, loops: 1 }, day: { level: 1, loops: 0 },
};
/* or any level: 'lv:<level 1-6>:<loop 0-1>' (the demo page sets window.__lightBoss to start it near its boss) */
const lvM = /^lv:([1-6]):([01])$/.exec(window.__lightScene || '');
const sceneId = lvM ? window.__lightScene : SCENES[window.__lightScene] ? window.__lightScene : 'night', SC = lvM ? { level: +lvM[1], loops: +lvM[2] } : SCENES[sceneId];
/* every option; the demo page sends a preset's values (and the viewer's changes) */
const opts = { on: true, split: 0.5, dark: 0.55, intensity: 1, quality: 1, bloom: true, auto: true,
  size: 1.5, linger: 1.6, ampK: 0.9, bulletK: 0.65, retro: 0, wreflect: true, reflK: 1,
  explosions: true, shots: true, bullets: true, flashes: true, engines: true, fires: true, lamps: true, search: true,
  flash: true, shock: true, embers: true, blastShadows: true,
  wcolour: true, beams: true, muzzle: true, power: true, hits: true,
  telegraph: true, powerCuts: true, lightning: true, water: true, pickups: true, nova: true, guard: true, shipLight: false };
const NIGHT_AMB = [92, 104, 162], DEEP_AMB = [36, 42, 86];
/* the ambient colour for a darkness: as before up to 60 %, then on down to a deep night at 90 % (Blackout) */
const ambient = d => { const a = c => 255 - Math.min(d, 0.6) * (255 - c); if (d <= 0.6) return NIGHT_AMB.map(c => Math.round(a(c)));
  const t = Math.min(1, (d - 0.6) / 0.3); return NIGHT_AMB.map((c, i) => Math.round(a(c) + t * (DEEP_AMB[i] - a(c)))); };
const toParent = m => { try { if (parent !== window) parent.postMessage(Object.assign({ lightDemo: true }, m), '*'); } catch (e) { /* not in a frame */ } };
addEventListener('message', ev => {
  const d = ev.data; if (!d || !d.lightDemo || ev.source !== parent) return;
  if (d.opts) { const wasAuto = opts.auto; Object.assign(opts, d.opts); if (wasAuto && !opts.auto) clearKeys(); }
  if (d.restart) startScene();
});
const live = () => opts.on && app.state === 'play';

/* ---------- sprites ---------- */
const OPT = CTX_OPT; /* Android: the game's canvases are CPU canvases, so these are too (no copies between CPU and GPU each frame) */
const mkc = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return [c, c.getContext('2d', OPT)]; };
const sprites = new Map();
/* Retro 4 (sprite lights): each light a tiny sprite whose strength comes in 3 steps, dithered (Bayer 4 x 4), enlarged without smoothing */
let spriteMode = false;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
function dithered(key, src, w, h, col) {
  let s = sprites.get('d' + key); if (s) return s;
  const [c, x] = mkc(w, h); x.imageSmoothingEnabled = true; x.drawImage(src, 0, 0, w, h);
  const id = x.getImageData(0, 0, w, h), a = id.data, rgb = col.split(',').map(Number);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = (j * w + i) * 4, v = a[o + 3] / 255, lv = v > 0.02 ? Math.min(3, Math.floor(v * 3 + BAYER[(j & 3) * 4 + (i & 3)])) : 0;
    a[o] = rgb[0]; a[o + 1] = rgb[1]; a[o + 2] = rgb[2]; a[o + 3] = lv * 85; }
  x.putImageData(id, 0, 0); sprites.set('d' + key, c); return c;
}
function glow(col) { return spriteMode ? dithered('g' + col, glowSmooth(col), 16, 16, col) : glowSmooth(col); }
function glowSmooth(col) { /* a soft round light, 64 px, the colour 'r,g,b', falling off smoothly to nothing at its rim */
  let s = sprites.get(col); if (s) return s;
  const [c, x] = mkc(64, 64), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (let i = 0; i <= 8; i++) { const t = i / 8, a = (1 - t) * (1 - t); g.addColorStop(t, `rgba(${col},${a.toFixed(3)})`); }
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); sprites.set(col, c); return c;
}
function ring(col) { return spriteMode ? dithered('r' + col, ringSmooth(col), 24, 24, col) : ringSmooth(col); }
function ringSmooth(col) { /* a shockwave: bright near its rim, dark inside */
  const key = 'ring' + col; let s = sprites.get(key); if (s) return s;
  const [c, x] = mkc(96, 96), g = x.createRadialGradient(48, 48, 0, 48, 48, 48);
  g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(0.55, `rgba(${col},0.05)`); g.addColorStop(0.82, `rgba(${col},0.9)`); g.addColorStop(0.92, `rgba(${col},0.35)`); g.addColorStop(1, `rgba(${col},0)`);
  x.fillStyle = g; x.fillRect(0, 0, 96, 96); sprites.set(key, c); return c;
}
let coneSpr = null;
function cone() { return spriteMode ? dithered('cone', coneSmooth(), 40, 16, '255,250,225') : coneSmooth(); }
function coneSmooth() { /* a beam of light: 160 px long, its origin at the left middle, soft at the edges and fading along its length */
  if (coneSpr) return coneSpr;
  const [c, x] = mkc(160, 64), half = 0.17;
  for (let k = 0; k < 4; k++) { const hw = half * (1 - k * 0.22), g = x.createLinearGradient(0, 0, 160, 0);
    g.addColorStop(0, 'rgba(255,250,225,0.10)'); g.addColorStop(0.2, 'rgba(255,250,225,0.30)'); g.addColorStop(0.85, 'rgba(255,248,215,0.26)'); g.addColorStop(1, 'rgba(255,248,215,0)');
    x.fillStyle = g; x.beginPath(); x.moveTo(0, 32); x.lineTo(160, 32 - Math.tan(hw) * 160); x.lineTo(160, 32 + Math.tan(hw) * 160); x.closePath(); x.fill(); }
  return (coneSpr = c);
}
let darkSpr = null;
function darkSpot() { if (darkSpr) return darkSpr; const [c, x] = mkc(64, 64), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(6,8,22,0.92)'); g.addColorStop(0.55, 'rgba(6,8,22,0.7)'); g.addColorStop(1, 'rgba(6,8,22,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return (darkSpr = c); }
const rgbOf = hex => { const h = hex.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)).join(','); };
const WCOL = {}; for (const k in WPN) WCOL[k] = rgbOf(WPN[k].ramp[3]);

/* ---------- buffers ---------- */
let L, lx, A, ax, q = 0, CW = 0, CHh = 0, LW = 0, LH = 0;
let Lmode = -1;
function buffers() { /* retro 1 and 2: a quarter-size light, enlarged in blocks; 3: half size, dithered */
  const R = opts.retro | 0, qq = R === 1 || R === 2 ? 0.25 : R === 3 ? 0.5 : opts.quality === 0 ? 0.25 : 0.5;
  if (qq === q && CW === cv.width && CHh === cv.height && Lmode === R) return;
  q = qq; CW = cv.width; CHh = cv.height; LW = Math.ceil(CW * q); LH = Math.ceil(CHh * q); Lmode = R;
  [L, lx] = mkc(LW, LH); [A, ax] = mkc(CW, CHh); /* (OPT reads back cheaply, which retro 2 and 3 need) */
}
/* retro 2 (banded) and 3 (dithered): the light's strength in hard steps, its colour kept */
function stepLight(R) {
  const id = lx.getImageData(0, 0, LW, LH), a = id.data, lv = R === 2 ? 4 : 3;
  for (let j = 0; j < LH; j++) for (let i = 0; i < LW; i++) { const o = (j * LW + i) * 4, m = Math.max(a[o], a[o + 1], a[o + 2]); if (m < 3) continue;
    const t = R === 3 ? BAYER[(j & 3) * 4 + (i & 3)] : 0.5, k = Math.min(lv, Math.floor(m / 255 * lv + t)) / lv * 255 / m; a[o] *= k; a[o + 1] *= k; a[o + 2] *= k; }
  lx.putImageData(id, 0, 0);
}

/* ---------- drawing lights into L ---------- */
let ox = 0, oy = 0, nLights = 0, amp = 1;
const onScreen = (x, y, r) => !(x + r < 0 || x - r > CW || y + r < 0 || y - r > CHh);
function light(x, y, r, col, a) {
  a *= amp; if (a <= 0.01 || r < 1) return; x += ox; y += oy; if (!onScreen(x, y, r)) return;
  lx.globalAlpha = Math.min(1, a); lx.drawImage(glow(col), (x - r) * q, (y - r) * q, 2 * r * q, 2 * r * q); nLights++;
}
function ringAt(x, y, r, col, a) {
  a *= amp; if (a <= 0.01 || r < 2) return; x += ox; y += oy; if (!onScreen(x, y, r)) return;
  lx.globalAlpha = Math.min(1, a); lx.drawImage(ring(col), (x - r) * q, (y - r) * q, 2 * r * q, 2 * r * q); nLights++;
}
function lineLight(x1, y1, x2, y2, w, col, a) { /* a strip of light from one point to another, w wide */
  a *= amp; if (a <= 0.01) return; const len = Math.hypot(x2 - x1, y2 - y1) + w;
  lx.save(); lx.globalAlpha = Math.min(1, a); lx.translate(((x1 + x2) / 2 + ox) * q, ((y1 + y2) / 2 + oy) * q); lx.rotate(Math.atan2(y2 - y1, x2 - x1));
  lx.drawImage(glow(col), -len / 2 * q, -w / 2 * q, len * q, w * q); lx.restore(); nLights++;
}
function coneLight(x, y, ang, len, a) {
  x += ox; y += oy; lx.save(); lx.globalAlpha = Math.min(1, a * amp); lx.translate(x * q, y * q); lx.rotate(ang); lx.scale(len / 160 * q, len / 160 * q);
  lx.drawImage(cone(), 0, -32); lx.restore(); nLights++;
}
function screenLight(col, a) { lx.globalAlpha = Math.min(1, a * amp); lx.fillStyle = `rgb(${col})`; lx.fillRect(0, 0, LW, LH); }
const flick = (seed, sp = 0.31) => 0.82 + 0.12 * Math.sin(gf * sp + seed) + 0.06 * Math.sin(gf * 0.77 + seed * 2.3);
const hsh = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

/* ---------- water under a point: from the ground's own pixels, read once per ground chunk ---------- */
const wmask = new WeakMap(); let wBuilt = 0, nRefl = 0;
function waterAt(x, y) {
  const sc = Math.floor(world.scroll), k = Math.floor((y - sc) / CH), c = world.chunks && world.chunks.get(-k); if (!c || !c.getContext) return false;
  let m = wmask.get(c);
  if (!m) { if (wBuilt++ > 0) return false; /* one chunk a frame */
    const w = c.width, h = c.height, d = c.getContext('2d', OPT).getImageData(0, 0, w, h).data; m = new Uint8Array((w >> 1) * (h >> 1));
    for (let j = 0; j < h >> 1; j++) for (let i = 0; i < w >> 1; i++) { const o = ((j * 2) * w + i * 2) * 4; const r = d[o], g = d[o + 1], bl = d[o + 2]; m[j * (w >> 1) + i] = bl > 55 && bl > r * 1.95 && bl > g * 1.3 && bl - r > 45 ? 1 : 0; } /* (clearly blue: the sea by day, at dawn and at night, not the night's bluish land) */
    m.w = w >> 1; wmask.set(c, m); }
  const i = Math.floor(x) >> 1, j = Math.floor(y - sc - k * CH) >> 1; return i >= 0 && i < m.w && !!m[j * m.w + i];
}
function reflect(x, y, r, col, a) { /* a light over water: a shimmering streak below it and a few glints */
  if (!opts.water || a * amp < 0.08 || !waterAt(x, y)) return;
  nRefl++;
  const wob = Math.sin(gf * 0.21 + y * 0.3) * 2;
  lineLight(x + wob, y + r * 0.2, x - wob, y + r * 1.5, Math.max(4, r * 0.32), col, a * 0.55);
  for (let k = 0; k < 4; k++) { const t = (gf >> 2) + k * 17, gx = x + (hsh(t, x) - 0.5) * r * 1.2, gy = y + hsh(y, t) * r * 1.3; light(gx, gy, 3 + hsh(t, k) * 3, '255,255,235', a * 0.9); }
}

/* your fire over the ground: on water a shimmering streak and glints in the weapon's colour; on land a faint pool and now and then a sparkle */
let nShot = 0;
function shotGround(x, y, r, col, a) {
  if (!opts.wreflect || nShot++ > 48) return;
  const K = opts.reflK; if (K <= 0) return;
  if (waterAt(x, y)) { nRefl++; const wob = Math.sin(gf * 0.33 + y * 0.4 + x) * 1.5, wa = a * K * Math.min(2.5, 1 / Math.max(amp, 0.4)); /* (kept strong when the light is turned down) */
    lineLight(x + wob, y + 2, x - wob, y + r * 3, Math.max(4, r * 0.75), col, wa * 1.2); /* the coloured streak */
    lineLight(x - wob * 0.5, y + 3, x + wob * 0.5, y + r * 2.2, Math.max(2, r * 0.25), '255,255,245', wa * 0.9); /* its bright core */
    light(x, y + r * 0.8, r * 1.6, col, wa * 0.45); /* the water around it, lit */
    for (let k = 0; k < 4; k++) { const t = (gf >> 1) + k * 13, gx = x + (hsh(t, x) - 0.5) * r * 1.4, gy = y + 2 + hsh(y, t) * r * 2.4; light(gx, gy, 2.5 + hsh(t, k) * 3, '255,255,240', wa * 1.2); } }
  else { light(x, y + 4, r * 1.4, col, a * 0.3 * K); if (hsh(gf >> 1, Math.round(x + y)) > 0.88) light(x + (hsh(gf, x) - 0.5) * r, y + 4 + (hsh(x, gf) - 0.5) * r, 2.5, '255,255,240', a * 0.8 * K); }
}

/* ---------- what this pass remembers between frames (its own, never the game's) ---------- */
const seen = new WeakSet(), seenShot = new WeakSet(), genAt = new Map();
let flashes = [], hot = [], waves = [], embers = [], muzz = [], cuts = [], casters = [], screenF = 0, novaPrev = 0, novaAt = null;
function track() {
  const sc = Math.floor(world.scroll);
  /* new explosions: a flash, a hot core that fades slowly, a shockwave, embers on the ground */
  for (const p of world.parts) { if (p.kind !== 'fx' || p.delay > 0 || seen.has(p)) continue; seen.add(p);
    const si = p.si | 0, wr = s => (s === 1 ? 34 : 40 + s * 32) * opts.size; /* (a small plane's: a faint, short ripple) */
    /* one blast throws several fireballs at once: they make one burst (one core, one shockwave, one flash), not one each */
    const B = hot.find(h => gf - h.t < 8 && Math.hypot(h.x - p.x, h.y - p.y) < 56 * opts.size);
    if (B) { if (si > B.si) { B.si = si; B.life = Math.round((40 + si * 30) * opts.linger); if (B.w) { B.w.si = si; B.w.r = wr(si); }
        else if (si >= 1 && waves.length < 12) waves.push(B.w = { x: B.x, y: B.y, wy: B.wy, g: B.g, t: gf, si, r: wr(si) });
        if (si >= 2) screenF = Math.max(screenF, si === 3 ? 0.55 : 0.35); } continue; }
    const H = { x: p.x, y: p.y, wy: p.y - sc, g: p.layer === 'g', si, t: gf, life: Math.round((40 + si * 30) * opts.linger) }; if (hot.length < 24) hot.push(H);
    if (si >= 2) screenF = Math.max(screenF, si === 3 ? 0.55 : 0.35);
    if (si >= 1 && waves.length < 12) waves.push(H.w = { x: p.x, y: p.y, wy: p.y - sc, g: p.layer === 'g', t: gf, si, r: wr(si) });
    if ((p.layer === 'g' || si >= 2) && embers.length < 70) for (let k = 0; k < 1 + si; k++) embers.push({ x: p.x + (hsh(gf, k) - 0.5) * (8 + si * 8), wy: p.y - sc + (hsh(k, gf) - 0.5) * (8 + si * 6), t: gf, life: Math.round((240 + hsh(k, p.x) * 200) * opts.linger), r: 8 + si * 3 + hsh(p.y, k) * 4 }); }
  hot = hot.filter(h => gf - h.t < h.life); waves = waves.filter(w => gf - w.t < 22); embers = embers.filter(e => gf - e.t < e.life);
  /* your own muzzle flash: one a frame for each ship that fired */
  for (const s of world.shots) if (!seenShot.has(s)) { seenShot.add(s); const p = s.p2 && p2 ? p2 : player; if (p && !muzz.some(m => m.p === p && m.t === gf)) muzz.push({ p, t: gf }); }
  muzz = muzz.filter(m => gf - m.t < 4);
  /* generators: when one goes, the lamps of its district go out (the game already turns its searchlights off) */
  for (const e of world.enemies) if ((e.type === 'gen' || e.type === 'pstation') && !e.dead && !genAt.has(e)) genAt.set(e, { wx: e.wx, wy: e.wy, r: e.type === 'gen' ? 190 : 90 });
  for (const [e, g] of genAt) if (e.dead || !world.enemies.includes(e)) { genAt.delete(e); if (e.dead) cuts.push(Object.assign(g, { t: gf })); }
  /* the Nova starts */
  if (feel.bombFx > novaPrev + 8 && player) novaAt = { x: player.x, y: player.y, t: gf }; novaPrev = feel.bombFx;
  if (novaAt && gf - novaAt.t > 70) novaAt = null;
  screenF *= 0.55; if (screenF < 0.02) screenF = 0;
  /* what throws a second shadow: the strongest explosions now, and a lightning flash */
  casters = hot.filter(h => h.si >= 1).map(h => { const f = 1 - (gf - h.t) / h.life; return { x: h.x, y: h.g ? h.wy + sc : h.y, r: (90 + h.si * 40) * opts.size, s: f * f }; }).filter(c => c.s > 0.05).sort((a, b) => b.s - a.s).slice(0, 2);
  if (opts.lightning && world.flashL > 0) casters.push({ dir: [0.55, 0.85], s: world.flashL / 12 });
}
function cutAt(wx, wy) { for (const c of cuts) if (Math.hypot(wx - c.wx, wy - c.wy) < c.r) return c; return null; }

/* ---------- gathering the lights ---------- */
function gather() {
  const sc = Math.floor(world.scroll), S = run.sortie, P = S && S.plan && S.planFor === world.stageBaseP ? S.plan : null, wc = c => opts.wcolour ? c : '255,232,160';
  const pl = player, lvl = pl ? Math.max(1, pl.lvl || 1) : 1, pw = opts.power ? 0.75 + 0.15 * lvl : 1, wcol = pl && WCOL[pl.wpn] ? WCOL[pl.wpn] : '255,232,160';
  /* lightning and the screen flash of a big explosion: everything lit for a moment */
  if (opts.lightning && world.flashL > 0) screenLight('200,215,255', 0.85 * world.flashL / 12);
  if (opts.flash && screenF > 0) screenLight('255,214,160', 0.55 * screenF);
  /* the plan's lights: the lamps, lit windows and furnaces baked into the night's ground also light what flies over them; a cut district's flicker, then go out */
  if (opts.lamps && P && P.lights) for (const l of P.lights) { if (!(l.r > 0) || !l.c) continue; const wy = S.planY0 - l.y, sy = wy + sc; if (sy < -40 || sy > CHh + 40) continue;
    const c = opts.powerCuts && cutAt(l.x, wy); if (c && (gf - c.t > 40 || hsh(gf >> 1, l.x) < 0.5)) continue;
    light(l.x, sy, Math.min(40, l.r * 1.5), `${l.c[0] | 0},${l.c[1] | 0},${l.c[2] | 0}`, (l.a || 0.5) * 0.55); }
  if (opts.powerCuts) for (const c of cuts) if (gf - c.t < 24) light(c.wx, c.wy + sc, 50, '170,200,255', (1 - (gf - c.t) / 24) * (hsh(gf, c.wx) < 0.6 ? 1 : 0.3));
  /* the plan's fires: each one flickers and lights the streets around it */
  if (opts.fires && P && P.fires) for (const f of P.fires) { if (f.smoke) continue; const sy = S.planY0 - f.y + sc; if (sy < -50 || sy > CHh + 50) continue;
    const s = (f.seed || f.x * 7 + f.y) % 97, r = Math.min(48, 20 + Math.max(f.w || 2, f.h || 2) * 1.2) * flick(s, 0.21); light(f.x, sy, r, '255,128,48', 0.7 * flick(s)); reflect(f.x, sy, r * 0.6, '255,150,70', 0.5); }
  /* embers where things burned: they stay, flicker and cool */
  if (opts.embers) for (const e of embers) { const f = 1 - (gf - e.t) / e.life; light(e.x, e.wy + sc, e.r * (0.7 + 0.3 * f), '255,110,40', 0.55 * Math.min(1, f * 2.2) * flick(e.x + e.wy, 0.27)); }
  /* explosions: the game's flame sprites, a hot core that fades slowly, a shockwave */
  if (opts.explosions) { let nf = 0, ns = 0; const G = [];
    for (const p of world.parts) { const f = p.life / p.max;
      if (p.kind === 'fx') { if (p.delay > 0) continue; /* the fireballs of one blast: gathered into one burst of light */
        let g = G.find(g => Math.hypot(g.x - p.x, g.y - p.y) < 48 * opts.size); if (!g) G.push(g = { x: p.x, y: p.y, si: 0, f: 0, n: 0 });
        g.si = Math.max(g.si, p.si | 0); g.f = Math.max(g.f, f); g.n++; }

      else if (p.kind === 'flame') { if (nf++ > 90) continue; light(p.x, p.y, 13, '255,136,48', 0.3 * f * flick(p.x + p.y)); }
      else if (p.kind === 'fire' || p.kind === 'flash') light(p.x, p.y, (p.r || 3) * 3, '255,150,60', 0.35 * f);
      else if (p.kind === 'spark') { if (ns++ < 40) light(p.x, p.y, 6, '255,214,150', 0.3 * f); }
      else if (p.kind === 'debris') light(p.x, p.y, 5, '255,120,40', 0.25 * f); }
    /* each burst's shine: a soft glow and a bright rim just outside the flames; the middle stays the game's own drawing, not washed white */
    for (const g of G) { const f = g.f, r = (14 + g.si * 8) * (0.8 + 0.5 * (1 - f)) * (1 + 0.08 * Math.min(5, g.n - 1)) * opts.size;
      light(g.x, g.y, r * 1.4, '255,150,64', Math.min(0.5, f * 0.7)); ringAt(g.x, g.y, r * 1.1, '255,200,130', Math.min(0.45, f * 0.65)); }
    if (opts.linger > 1) for (const h of hot) { const f = 1 - (gf - h.t) / h.life, y = h.g ? h.wy + sc : h.y, r = (16 + h.si * 10) * opts.size * (0.8 + 0.4 * (1 - f));
      light(h.x, y, r * 1.2, '255,140,56', 0.35 * f * f); reflect(h.x, y, r * 0.7, '255,170,90', f); } }
  if (opts.shock) for (const w of waves) { const f = (gf - w.t) / 22, y = w.g ? w.wy + sc : w.y; ringAt(w.x, y, 6 + w.r * Math.sqrt(f), '255,206,140', (w.si === 1 ? 0.25 : 0.5) * (1 - f)); }
  /* your fire: each weapon lights in its own colour, stronger with its level; the beams as strips of light */
  nShot = 0;
  if (opts.shots) for (const s of world.shots) {
    if (s.k === 'l') { if (opts.beams) lineLight(s.x, s.y - 12, s.x, s.y + 22, 22 * pw, wc(WCOL.L), 0.5 * pw); else light(s.x, s.y, 16 * pw, wc(WCOL.L), 0.5); shotGround(s.x, s.y + 6, 12 * pw, wc(WCOL.L), 0.75 * pw); }
    else if (s.k === 's' && !s.hl) { const c = wc(pl && pl.wpn === 'S' ? WCOL.S : wcol); light(s.x, s.y, 11 * pw, c, 0.42 * pw); shotGround(s.x, s.y, 8 * pw, c, 0.65 * pw); }
    else { light(s.x, s.y, 12 * pw, wc(WCOL.H), 0.45 * pw); shotGround(s.x, s.y, 8 * pw, wc(WCOL.H), 0.65 * pw); } }
  if (opts.shots && opts.beams) { let f0 = -1; for (const a of arcs) if (a.f > f0) f0 = a.f;
    for (const a of arcs) { if (a.f !== f0 || a.pts.length < 2) continue; const Pt = a.pts;
      for (let k = 0; k < Pt.length - 1; k += 2) { const b = Pt[Math.min(Pt.length - 1, k + 2)]; lineLight(Pt[k][0], Pt[k][1], b[0], b[1], 26 * pw, wc(WCOL.A), 0.5 * pw * flick(k, 0.9)); if (k % 4 === 0) shotGround(Pt[k][0], Pt[k][1], 12 * pw, wc(WCOL.A), 0.75 * pw); } }
    for (const [p, bm] of [[player, beam], [p2, p2 && p2.beam]]) { if (!p || p.dead || !bm) continue; /* the super laser */
      const f = bm.t / bm.max, w = bm.w * (0.6 + 0.4 * f), lim = bm.clashY ?? 0; lineLight(p.x, lim, p.x, p.y - 18, w * 4, wc('120,240,210'), 0.85 * f + 0.15);
      if (opts.wreflect) for (let y = p.y - 26; y > lim; y -= 16) shotGround(p.x + Math.sin(y * 0.7 + gf * 0.5) * w * 0.5, y, w * 1.3, wc('120,240,210'), 0.8 * f + 0.2); } }
  if (opts.muzzle) for (const m of muzz) { const a = 1 - (gf - m.t) / 4; light(m.p.x, m.p.y - 14, 26 * pw, wc(wcol), 0.7 * a); light(m.p.x, m.p.y, 30, wc(wcol), 0.35 * a); }
  /* hits: the plane or gun that is hit lights up, and the ground around it */
  if (opts.hits) for (const e of world.enemies) if (e.hit > 0 && !e.dead) light(e.x, e.y, Math.max(16, (e.hw || 8) * 1.8), wc(wcol), 0.6 * e.hit / 3);
  /* enemy fire, and a muzzle flash where each bullet first appears; brighter when the night is dark (bullets must stay readable) */
  const gb = opts.guard ? 1 + Math.max(0, opts.dark - 0.5) * 1.6 : 1, bk = opts.guard ? Math.max(opts.bulletK, Math.min(1, gb * 0.8)) : opts.bulletK;
  if (opts.bullets || opts.flashes) for (const b of world.ebul) {
    if (b.kind === 'zone' || b.dead) continue;
    if (opts.flashes && !seen.has(b)) { seen.add(b); if (flashes.length < 40 && b.kind !== 'mortar') flashes.push({ x: b.x, y: b.y, t: gf }); }
    if (!opts.bullets || b.kind === 'mortar') continue;
    if (b.kind === 'mega') light(b.x, b.y, 28 * gb, '255,120,90', 0.75 * bk);
    else if (b.kind === 'rocket' || b.kind === 'srocket') light(b.x, b.y, 15 * gb, '255,160,70', 0.6 * bk);
    else if (b.kind === 'flak' || b.kind === 'shell') light(b.x, b.y, 12 * gb, '255,190,120', 0.45 * bk);
    else light(b.x, b.y, (b.big ? 18 : 12) * gb, '255,84,120', (b.big ? 0.6 : 0.5) * bk); }
  if (opts.flashes) { flashes = flashes.filter(f => gf - f.t < 6); for (const f of flashes) light(f.x, f.y, 20, '255,206,130', 0.85 * (1 - (gf - f.t) / 6)); }
  /* warnings: danger zones, where a mortar shell will land, a charging gun or boss */
  if (opts.telegraph) { const pulse = 0.75 + 0.25 * Math.sin(gf * 0.4);
    for (const b of world.ebul) {
      if (b.kind === 'zone') { const f = b.ph === 0 ? 1 - b.life / b.max : 1; light(b.x, b.y, 34, '255,60,40', (0.3 + 0.5 * f) * pulse); }
      else if (b.kind === 'mortar') { const f = 1 - b.life / b.max; light(b.tx, b.ty, 10 + 18 * f, '255,70,50', 0.6 * f * pulse); } }
    for (const e of world.enemies) { if (e.dead) continue;
      for (const k of ['ln', 'fl']) { const F = e[k]; if (F && F.ph === 'charge') light(F.cx !== undefined ? F.cx : e.x, e.y + 10, 30, '120,220,255', 0.7 * pulse); }
      if (e.type === 'boss' && e.chargeT > 0) { const core = e.parts && e.parts.find(p => p.k === 'core'); light(e.x + (core ? core.ox || 0 : 0), e.y + (core ? core.oy || 0 : 0), 40, '150,220,255', 0.8 * pulse); } } }
  /* engines: the firebird's, every plane's, and the wrecks that burn as they fall */
  if (opts.engines) {
    for (const p of [player, p2]) if (p && !p.dead) { light(p.x, p.y + 15, 22 * flick(3, 0.9), '255,150,60', 0.6); light(p.x, p.y, 26, '170,190,255', 0.16); reflect(p.x, p.y + 14, 16, '255,160,80', 0.6); }
    for (const e of world.enemies) { if (e.ground || e.surface || e.dead || e.type === 'boss' || e.type === 'troop') continue;
      if (e.dying || e.crash) light(e.x, e.y, 18, '255,120,40', 0.6 * flick(e.x));
      else light(e.x, e.y - (e.hh || 6) * 0.7, 9, '255,150,70', 0.32); } }
  /* the ship's own light (a darker night, where it decides what you see) */
  if (opts.shipLight && pl && !pl.dead) { coneLight(pl.x, pl.y - 12, -Math.PI / 2, 150, 0.55); light(pl.x, pl.y, 56, '200,210,255', 0.4); }
  /* pickups and medals: a pulse, so they are found at night */
  if (opts.pickups) for (const it of world.items) { const pu = 0.65 + 0.35 * Math.sin(gf * 0.18 + it.x);
    const col = it.kind === 'M' || it.kind === 'A' || it.kind === 'S' ? '255,214,90' : it.w && WCOL[it.w] ? WCOL[it.w] : '210,190,255'; light(it.x, it.y, it.kind === 'S' ? 8 : 18, col, 0.55 * pu); }
  /* searchlights, flares, the boss's lights */
  if (opts.search) for (const e of world.enemies) {
    if (e.type === 'search' && !e.dead && !(e.off > 60) && e.y > -80 && e.y < CHh + 80) coneLight(e.x, e.y, e.ba, 150, 0.22);
    else if (e.type === 'flare' && !e.dead && e.r > 1) light(e.x, e.y, e.r * 1.35, e.caught > 0 ? '255,80,60' : '255,246,205', 0.8);
    else if (e.type === 'boss' && !e.dying && e.parts) for (const pt of e.parts) if (pt.k === 'light' && !pt.dead && pt.sx !== undefined && (e.kind !== 'railgun' || (e.lightT !== undefined && e.lightT > (pt.ox < 0 ? 1 : 25)))) {
      const x0 = e.x + pt.ox, y0 = e.y + pt.oy, d = Math.hypot(pt.sx - x0, pt.sy - y0); coneLight(x0, y0, Math.atan2(pt.sy - y0, pt.sx - x0), d + 20, 0.35); light(pt.sx, pt.sy, 26, pt.caught > 0 ? '255,80,60' : '255,248,215', 0.5); } }
  /* the Nova: a wave of light from the ship over the whole screen */
  if (feel.bombFx > 0) { if (opts.nova && novaAt) { const t = gf - novaAt.t, r = 20 + t * 7; ringAt(novaAt.x, novaAt.y, r, '255,226,190', Math.max(0, 1 - t / 70) * 1.2); light(novaAt.x, novaAt.y, r * 0.8, '255,226,180', Math.max(0, 0.6 - t / 90)); }
    else if (opts.explosions) screenLight('255,226,180', Math.min(1, feel.bombFx / 40) * 0.85); }
}

/* ---------- shadows thrown by a blast or by lightning: a second shadow, drawn with the game's own ---------- */
let inAir = false;
function hookShadows() {
  const realShadow = shadow, realAir = airShadow;
  airShadow = function () { inAir = true; try { return realAir.apply(this, arguments); } finally { inAir = false; } };
  shadow = function (s, x, y, ox0, oy0, a = 0.32, k = 1) {
    realShadow(s, x, y, ox0, oy0, a, k);
    if (!opts.blastShadows || !casters.length || !live() || !s || !s.k) return;
    const plane = inAir || (player && x === player.x && y === player.y) || (p2 && x === p2.x && y === p2.y); if (!plane) return;
    const sx = Math.round(cv.width * opts.split); if (sx >= cv.width) return;
    for (const c of casters) { let dx, dy, st;
      if (c.dir) { dx = c.dir[0]; dy = c.dir[1]; st = c.s; }
      else { dx = x - c.x; dy = y - c.y; const d = Math.hypot(dx, dy); if (d > c.r || d < 2) continue; dx /= d; dy /= d; st = c.s * (1 - d / c.r); }
      const len = c.dir ? 26 : 8 + 26 * st; let ox2 = dx * len; const oy2 = dy * len; if (run.sortie && run.sortie.moon) ox2 = -ox2; /* (shadow() mirrors it there) */
      const T = ctx.getTransform(); ctx.save(); ctx.beginPath(); ctx.rect(sx - T.e, -T.f, cv.width, cv.height); ctx.clip();
      realShadow(s, x, y, ox2, oy2, Math.min(0.6, 0.55 * st + 0.05), k); ctx.restore(); }
  };
}

/* ---------- the pass ---------- */
let msAvg = 0, frames = 0;
function pass() {
  if (!live()) return;
  const t0 = performance.now(); buffers(); wBuilt = 0; nRefl = 0; track();
  const T = ctx.getTransform(), d = opts.dark, exact = opts.quality === 2; ox = T.e; oy = T.f; nLights = 0;
  const R = opts.retro | 0, sprite = R === 4, smooth = R === 0;
  amp = sprite ? Math.min(1, 0.95 * opts.intensity * (opts.ampK / 0.9) * (0.6 + d)) : exact ? 1 : Math.min(1, opts.ampK * opts.intensity * (0.55 + d));
  if (!sprite) { lx.globalAlpha = 1; lx.globalCompositeOperation = 'source-over'; lx.fillStyle = '#000'; lx.fillRect(0, 0, LW, LH);
    lx.globalCompositeOperation = 'lighter'; gather(); lx.globalAlpha = 1; lx.globalCompositeOperation = 'source-over'; if (R === 2 || R === 3) stepLight(R); }
  const sx = Math.round(CW * opts.split), w = CW - sx;
  if (w > 0) {
    if (exact && !sprite) { /* A = the light x the frame */
      ax.globalCompositeOperation = 'source-over'; ax.globalAlpha = 1; ax.imageSmoothingEnabled = smooth; ax.drawImage(L, 0, 0, LW, LH, 0, 0, CW, CHh);
      ax.globalCompositeOperation = 'multiply'; ax.drawImage(cv, 0, 0); }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.beginPath(); ctx.rect(sx, 0, w, CHh); ctx.clip(); ctx.imageSmoothingEnabled = true;
    if (opts.powerCuts && opts.lamps && cuts.length) { /* the baked lamps of a cut district: darkened over */
      const S = run.sortie, P = S && S.plan && S.planFor === world.stageBaseP ? S.plan : null, sc = Math.floor(world.scroll);
      if (P && P.lights) for (const l of P.lights) { if (!(l.r > 0) || !l.c) continue; const wy = S.planY0 - l.y, sy = wy + sc + oy; if (sy < -30 || sy > CHh + 30) continue; const c = cutAt(l.x, wy); if (!c || gf - c.t < 40) continue;
        const r = Math.max(6, l.r * 0.9); ctx.globalAlpha = Math.min(1, (gf - c.t - 40) / 30) * 0.85; ctx.drawImage(darkSpot(), l.x + ox - r, sy - r, r * 2, r * 2); }
      ctx.globalAlpha = 1; }
    if (d > 0) { ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgb(${ambient(d).join(',')})`; ctx.fillRect(sx, 0, w, CHh); }
    if (sprite) { /* retro 4: no light buffer and no blending of the whole screen; the lights go straight onto the frame, in blocks */
      const keep = [lx, q, LW, LH]; lx = ctx; q = 1; LW = CW; LH = CHh; spriteMode = true;
      ctx.imageSmoothingEnabled = false; ctx.globalCompositeOperation = 'lighter'; gather();
      [lx, q, LW, LH] = keep; spriteMode = false; ctx.globalAlpha = 1; }
    else if (exact) { const gain = opts.intensity * (1 + 4 * d) * (opts.ampK / 0.6); let n = 1; ax.globalCompositeOperation = 'lighter';
      while (n < gain) { ax.drawImage(A, 0, 0); n *= 2; }
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = gain / n; ctx.drawImage(A, 0, 0); }
    else { ctx.imageSmoothingEnabled = smooth; ctx.globalCompositeOperation = 'color-dodge'; ctx.drawImage(L, 0, 0, LW, LH, 0, 0, CW, CHh); ctx.globalAlpha = 1; }
    if (opts.bloom && !sprite) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, (0.22 + 0.3 * d) * opts.intensity * (opts.ampK / 0.6) / amp); ctx.drawImage(L, 0, 0, LW, LH, 0, 0, CW, CHh); }
    ctx.restore();
  }
  if (sx > 0 && sx < CW) { /* the divide between today's look (left) and the lit one (right) */
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = 'rgba(255,240,210,0.75)'; ctx.fillRect(sx, 0, 1, CHh);
    if (sx > 30) textS('TODAY', sx - 4, 28, '#c8c0ec', 1, 'right'); if (CW - sx > 26) textS('LIT', sx + 5, 28, '#ffd27a', 1, 'left'); ctx.restore(); }
  const ms = performance.now() - t0; msAvg = frames ? msAvg * 0.95 + ms * 0.05 : ms;
  if (++frames % 30 === 0) toParent({ stats: { ms: msAvg, fps: fpsShown, lights: nLights, light: (opts.retro | 0) === 4 ? 'none (sprites)' : LW + '×' + LH, canvas: CW + '×' + CHh, lowFX } });
}

/* ---------- the run: a scene flown by the test bot, which cannot die ---------- */
function clearKeys() { for (const k of ['arrowleft', 'arrowright', 'arrowup', 'arrowdown']) keys[k] = false; }
function startScene() {
  if (app.booting) finishBoot();
  settings.diff = 1; startEnigma(SC.level, false, SC.loops); acc = 0; last = performance.now();
  flashes = []; hot = []; waves = []; embers = []; muzz = []; cuts = []; casters = []; genAt.clear(); screenF = 0; novaAt = null;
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
  if (app.blurPaused) { app.paused = false; app.blurPaused = false; } else togglePause(); }, 300);
let idle = 0;
function hook() {
  const realLocks = drawLocks; drawLocks = function () { try { pass(); } catch (e) { console.error(e); } return realLocks.apply(this, arguments); };
  hookShadows();
  const realUpdate = update; update = function () {
    if (opts.auto && window.SF && app.state === 'play') SF.bot();
    realUpdate.apply(this, arguments);
    /* the level over (results, the next level, the title): fly the scene again */
    const done = app.state !== 'play' || app.results || app.congrats || !run.sortie || run.sortie.level !== SC.level;
    if (done) { if (++idle > 150) { idle = 0; startScene(); } } else idle = 0;
  };
  startScene(); toParent({ ready: sceneId, tod: (run.sortie && run.sortie.timeOfDay) || 'day', level: SC.level, loops: SC.loops });
}
window.__lightDebug = () => ({ hot: hot.length, waves: waves.length, embers: embers.length, casters: casters.length, cuts: cuts.length, muzz: muzz.length, nova: !!novaAt, gens: genAt.size, refl: nRefl }); /* (read by the demo's own checks) */
sandboxStore(); if (window.SF) SF.setMode('immortal');
hook();
})();
