/* Three.js demo: builds one Campaign level's ground off the main thread.
   The game's own generator (tools/citygen.js) at W = 448, from the opts the game passes (tools/vogelfrei-levels.js), as the Vogelfrei demo does.
   Posts back:
     rgba     the painted level, W x L, canvas order (row 0 is the plan's last row, the level's far end)
     height   a height field, one value per 2 x 2 px cell, rows counted from the level's start (plan y / 2), (W / 2 + 1) x (L / 2 + 1)
     the plan's objects the 3D scene raises: items (buildings), trees, slots (guns and other targets), ships, boats
   A night level is painted twice: by day to tell water from land (the night grade turns everything blue), at night for the colours. */
self.window = self;
importScripts('../../tools/citygen.js', '../../tools/vogelfrei-levels.js');

const say = s => self.postMessage({ type: 'progress', text: s });

function paintAll(plan, night) {
  const W = plan.W, L = plan.L, rgba = new Uint8ClampedArray(W * L * 4);
  let painted = 0;
  try {
    while (painted < L) {
      const n = Math.min(64, L - painted), img = { width: W, height: n, data: new Uint8ClampedArray(W * n * 4) };
      CityGen.paint(plan, img, painted, n, { night });
      rgba.set(img.data, (L - painted - n) * W * 4);
      painted += n;
    }
  } catch (e) { /* a strip the generator cannot paint at this width ends the ground there */ }
  return { rgba, painted };
}

/* a box blur over a grid, in place, radius r, both axes */
function blur(a, w, h, r) {
  const t = new Float32Array(a.length);
  for (let y = 0; y < h; y++) {
    let s = 0; const o = y * w;
    for (let x = -r; x <= r; x++) s += a[o + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) {
      t[o + x] = s / (2 * r + 1);
      s += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let s = 0;
    for (let y = -r; y <= r; y++) s += t[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) {
      a[y * w + x] = s / (2 * r + 1);
      s += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x];
    }
  }
}

/* smooth value noise for rolling land */
function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/* the height field, from the colours painted by day */
function heights(rgba, W, L) {
  const GW = W / 2 + 1, GH = Math.floor(L / 2) + 1, n = GW * GH;
  const raw = new Uint8Array(n), land = new Float32Array(n), canopy = new Float32Array(n), rock = new Float32Array(n), detail = new Float32Array(n);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    let l = 0, c = 0, k = 0, lum = 0, cnt = 0;
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
      const px = Math.min(W - 1, i * 2 + dx), py = Math.min(L - 1, j * 2 + dy), o = ((L - 1 - py) * W + px) * 4;
      const r = rgba[o], g = rgba[o + 1], b = rgba[o + 2];
      const water = b > r + 14 && b >= g - 6;
      if (!water) l++;
      if (!water && g > r + 4 && g >= b && r + g + b < 260) c++; /* dark green: wood and forest canopy */
      if (!water && Math.abs(r - g) < 12 && Math.abs(g - b) < 14 && r + g + b > 240 && r + g + b < 560) k++; /* grey: rock, cliff */
      lum += (r + g + b) / 765; cnt++;
    }
    const q = j * GW + i;
    land[q] = l / 4; canopy[q] = c / 4; raw[q] = c; rock[q] = k / 4; detail[q] = lum / cnt;
  }
  blur(land, GW, GH, 3); blur(land, GW, GH, 3);
  blur(canopy, GW, GH, 1);
  blur(rock, GW, GH, 2);
  const h = new Float32Array(n);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const q = j * GW + i, s = land[q];
    const shore = Math.min(1, Math.max(0, (s - 0.35) / 0.5)), ss = shore * shore * (3 - 2 * shore);
    const roll = (vnoise(i / 22, j / 22) - 0.5) * 5 + (vnoise(i / 7, j / 7) - 0.5) * 1.2;
    let y = -6 + ss * 8.5 + ss * roll;
    y += canopy[q] * ss * (3.2 + (detail[q] - 0.2) * 6);
    y += rock[q] * ss * 4;
    h[q] = y;
  }
  return { h, GW, GH, canopy: raw };
}

self.onmessage = e => {
  const { level } = e.data;
  try {
    const lv = self.VOGELFREI_LEVELS.find(q => q.level === level);
    const opts = { preset: lv.opts.preset, seed: lv.opts.seed, params: Object.assign({}, lv.opts.params, { W: 448 }) };
    const t0 = Date.now();
    say('GENERATING LEVEL ' + level + (level === 5 ? ' (THE LONGEST: HALF A MINUTE)' : ''));
    const plan = CityGen.generate(opts);
    if (plan.W !== 448) throw new Error('this ground is ' + plan.W + ' px wide only');
    say('PAINTING');
    const night = lv.time === 'night';
    const day = paintAll(plan, false);
    const col = night ? paintAll(plan, true) : day;
    const L = Math.min(day.painted, col.painted);
    say('RAISING THE LAND');
    const hf = heights(day.rgba, plan.W, plan.L);
    const pick = (a, f) => (a || []).map(f);
    const items = pick(plan.items, it => ({ t: it.t, part: it.part, x0: it.x0, y0: it.y0, w: it.w, h: it.h, style: it.style, ori: it.ori, gone: it.t === 'gone' || !!it.gone, seed: it.seed | 0 }));
    const trees = pick(plan.trees, t => ({ x: t.x, y: t.y, r: t.r, v: t.v | 0, fruit: !!t.fruit }));
    const slots = pick(plan.slots, s => ({ kind: s.kind, x: s.x, y: s.y, r: s.r || 4, w: s.w, h: s.h, on: s.on }));
    const ships = pick(plan.ships, s => ({ kind: s.kind, x0: s.x0, y0: s.y0, w: s.w, h: s.h, ori: s.ori, bow: s.bow }));
    const boats = pick(plan.boats, s => ({ x0: s.x0, y0: s.y0, w: s.w, h: s.h }));
    const out = { type: 'done', level, night, W: plan.W, L, fullL: plan.L, rgba: col.rgba, height: hf.h, canopy: hf.canopy, GW: hf.GW, GH: hf.GH, items, trees, slots, ships, boats, ms: Date.now() - t0 };
    self.postMessage(out, [col.rgba.buffer, hf.h.buffer, hf.canopy.buffer]);
  } catch (err) {
    self.postMessage({ type: 'error', text: String(err && err.message || err) });
  }
};
