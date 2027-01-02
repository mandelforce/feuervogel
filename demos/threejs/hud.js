/* Three.js demo: the in-game UI, drawn over the 3D picture on a canvas of its own at the screen's full resolution.
   The layout, the pixel font, the colours, the icons and the words are the game's (index.html: drawHUDBody, drawBossBar, levelBlocks, renderMain's
   messages, drawResultsBody, drawCongratsBody); everything it shows comes from the game's own state (bridge.js: FV3B.ui()). What is new is how it is drawn:
   letters and icons on whole screen pixels, soft shadows instead of hard ones, a smooth medal ring and boss bar, and short transitions.
   Positions are in the game's units: the screen is 224 wide. */
const SW = 224, TAU = Math.PI * 2, OUT = '#120e1a', BASE_H = 320;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const pad = (n, l) => String(Math.floor(n)).padStart(l, '0');
const ease = t => 1 - (1 - clamp(t, 0, 1)) ** 3;
/* a medal drawn as the game's coin() and drawGem() do */
const COIN = ['#fff0a0', '#f4d050', '#d0a020', '#946a10'];
const GEM = ['#e8dcff', '#bba4ff', '#8466dc'];
const BAR_HP = ['#3a0c10', '#f48a60', '#d84a34', '#a83024'], BAR_ARMOR = ['#1a2430', '#d8ecff', '#8fa8c0', '#5a7690'];

export function createHud(stage, touch) {
  const cv = document.createElement('canvas'); cv.id = 'hud'; cv.setAttribute('aria-hidden', 'true'); stage.appendChild(cv);
  const g = cv.getContext('2d'), probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px)'; stage.appendChild(probe);
  let S = 2, H = 360, safeT = 0, safeB = 0, FONT = {}, art = null;
  const glyphs = new Map(), icons = new Map();

  function resize() {
    const r = stage.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 3), cs = getComputedStyle(probe);
    cv.width = Math.max(1, Math.round(r.width * d)); cv.height = Math.max(1, Math.round(r.height * d));
    S = cv.width / SW; H = cv.height / S; const k = SW / Math.max(1, r.width);
    safeT = parseFloat(cs.paddingTop) * k || 0; safeB = parseFloat(cs.paddingBottom) * k || 0;
    glyphs.clear(); icons.clear();
  }
  /* the game's font and icons, once it is up */
  function setArt(a) { art = a; FONT = a.font; glyphs.clear(); icons.clear(); }

  /* ---------- drawing in the game's units, on whole screen pixels */
  const px = v => Math.round(v * S);
  function rect(x, y, w, h, c) { const x0 = px(x), y0 = px(y); g.fillStyle = c; g.fillRect(x0, y0, Math.max(1, px(x + w) - x0), Math.max(1, px(y + h) - y0)); }
  /* a font pixel is a whole number of screen pixels, so every stroke is as wide as the next */
  const fontPx = sc => Math.max(1, Math.round(sc * S));
  const textW = (s, sc) => String(s).length ? (String(s).length * 4 - 1) * fontPx(sc) / S : 0;
  /* a letter: what lies under it (the outline or the drop shadow, softened) and its face; two passes, so no shadow falls on the letter before */
  function glyph(ch, c1, c2, p, style, sc) {
    const key = ch + c1 + c2 + p + style; let q = glyphs.get(key); if (q) return q;
    if (glyphs.size > 900) glyphs.clear();
    const bits = FONT[ch] || '', m = p * 4, w = 3 * p + 2 * m, h = 5 * p + 2 * m;
    const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
    const stamp = (x, ox, oy, col) => { for (let k = 0; k < 15; k++) if (bits[k] === '1') { x.fillStyle = col(Math.floor(k / 3)); x.fillRect(m + (k % 3) * p + ox, m + Math.floor(k / 3) * p + oy, p, p); } };
    const [face, fx] = mk(), [under, ux] = mk();
    stamp(fx, 0, 0, row => row < 2 ? c1 : c2);
    ux.shadowColor = 'rgba(10,8,18,.75)'; ux.shadowBlur = Math.max(2, 1.6 * S);
    const u = Math.max(1, Math.round(p / sc)); /* (one game pixel) */
    if (style === 'o') { const o = Math.max(1, Math.ceil(sc / 2)) * u; for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [2, 2]]) { stamp(ux, ox * o, oy * o, () => OUT); ux.shadowBlur = 0; ux.shadowColor = 'transparent'; } }
    else { const o = Math.max(1, sc >> 1) * u; stamp(ux, o, o, () => OUT); }
    q = { face, under, m }; glyphs.set(key, q); return q;
  }
  function text(s, x, y, c1, sc = 1, align = 'left', c2 = c1, style = 's') {
    s = String(s).toUpperCase(); const p = fontPx(sc), w = (s.length * 4 - 1) * p;
    const x0 = Math.round(x * S - (align === 'center' ? w / 2 : align === 'right' ? w : 0)), y0 = px(y);
    for (const k of ['under', 'face']) for (let i = 0; i < s.length; i++) if (s[i] !== ' ') { const q = glyph(s[i], c1, c2, p, style, sc); g.drawImage(q[k], x0 + i * 4 * p - q.m, y0 - q.m); }
  }
  const textO = (s, x, y, c1, sc, align, c2) => text(s, x, y, c1, sc, align, c2, 'o');
  /* one of the game's own sprites, k times its size, its middle at (x, y) */
  function icon(name, x, y, k = 1, alpha = 1) {
    const s = art && art[name]; if (!s) return; const p = Math.max(1, Math.round(k * S)), key = name + p; let c = icons.get(key);
    if (!c) { if (icons.size > 60) icons.clear(); c = document.createElement('canvas'); c.width = s.c.width * p; c.height = s.c.height * p; const q = c.getContext('2d'); q.imageSmoothingEnabled = false; q.drawImage(s.c, 0, 0, c.width, c.height); icons.set(key, c); }
    const a = g.globalAlpha; g.globalAlpha = a * alpha; g.drawImage(c, Math.round(x * S - c.width / 2), Math.round(y * S - c.height / 2)); g.globalAlpha = a;
  }
  function coin(x, y) {
    for (let dy = -6; dy <= 6; dy++) { const w = Math.round(5 * Math.sqrt(Math.max(0, 1 - (dy / 6) ** 2))); rect(x - w, y + dy, w * 2 + 1, 1, OUT); }
    for (let dy = -5; dy <= 5; dy++) { const w = Math.round(4 * Math.sqrt(Math.max(0, 1 - (dy / 5) ** 2))); rect(x - w, y + dy, w * 2 + 1, 1, COIN[clamp(Math.round((dy + 5) / 10 * 3), 0, 3)]); }
  }
  function gem(x, y, r) {
    for (let dy = -r - 1; dy <= r + 1; dy++) { const w = r + 1 - Math.abs(dy); rect(x - w, y + dy, w * 2 + 1, 1, OUT); }
    for (let dy = -r; dy <= r; dy++) { const w = r - Math.abs(dy); rect(x - w, y + dy, w * 2 + 1, 1, dy < 0 ? GEM[0] : dy === 0 ? GEM[1] : GEM[2]); }
    rect(x - 1, y - r + 1, 1, 2, '#ffffff');
  }
  const dim = a => { g.fillStyle = `rgba(14,10,24,${a})`; g.fillRect(0, 0, cv.width, cv.height); };
  const alpha = (a, fn) => { const k = g.globalAlpha; g.globalAlpha = k * clamp(a, 0, 1); fn(); g.globalAlpha = k; };

  /* ---------- what the HUD remembers between frames (display only) */
  const bar = { e: null, t: 0, hold: 0, hg: 1, ag: 1, lh: 1, la: 1 };
  const rows = { lives: { n: null, fx: [] }, bombs: { n: null, fx: [] } };
  const wpn = { key: '', t: 99 };
  const chain = { id: 0, t: 0 };
  function reset() { warnT = 0; bar.e = null; rows.lives.n = rows.bombs.n = null; rows.lives.fx.length = rows.bombs.fx.length = 0; wpn.key = ''; wpn.t = 99; }

  /* a row of icons (the spare ships, the Novas): one gained drops in, one lost flares and fades */
  function iconRow(row, name, n, at, k, steps) {
    n = clamp(n, 0, 6);
    if (row.n !== null && n !== row.n) for (let i = Math.min(n, row.n); i < Math.max(n, row.n); i++) row.fx.push({ i, t: 0, gain: n > row.n });
    row.n = n; for (const f of row.fx) f.t += steps; row.fx = row.fx.filter(f => f.t < 24);
    if (!at) return;
    for (let i = 0; i < n; i++) { const f = row.fx.find(q => q.i === i && q.gain), [x, y] = at(i); icon(name, x, y - (f ? (1 - ease(f.t / 16)) * 6 : 0), k, f ? ease(f.t / 12) : 1); }
    for (const f of row.fx) if (!f.gain && f.i >= n) { const [x, y] = at(f.i); icon(name, x, y, k * (1 + f.t / 24), 1 - f.t / 24); }
  }

  /* the weapon's level as four blocks in its colour; the super steps refill them gold-framed, then they merge into one bar that drains */
  function levelBlocks(x, y, w, gf) {
    const [c0, c1] = w.hud, sup = w.lvl >= 4 ? w.sup : 0;
    if (sup >= w.supMax) {
      const f = clamp(w.supT / w.supTime, 0.02, 1), warn = w.supT < 120 && (w.supT >> 3) & 1;
      rect(x - 1, y - 2, 48, 9, OUT); rect(x, y - 1, 46, 7, warn ? '#ff8a60' : '#f4d050'); rect(x + 1, y, 44, 5, '#2b2540');
      rect(x + 1, y, 44 * f, 5, warn ? '#ffd0b0' : c1); rect(x + 1, y, 44 * f, 2, warn ? '#ffffff' : c0);
      const q = (gf % 80) / 60 * (44 * f - 4); if (q > 0 && q < 44 * f - 4) alpha(0.8, () => rect(x + 1 + q, y, 4, 5, '#ffffff'));
      return;
    }
    for (let k = 0; k < 4; k++) {
      const bx = x + k * 12, on = k < Math.min(w.lvl, 4), su = k < sup;
      rect(bx - 1, y - 1, 12, 7, su ? '#f4d050' : OUT); rect(bx, y, 10, 5, on ? c1 : 'rgba(58,50,88,.75)');
      if (su) { rect(bx, y, 10, 4, c0); } else if (on) rect(bx, y, 10, 1, c0);
      if (on && k === Math.min(w.lvl, 4) - 1 && wpn.t < 24) alpha(1 - wpn.t / 24, () => rect(bx, y, 10, 5, '#ffffff'));
    }
  }

  /* the boss bar: one plate across the screen, filling in as the fight starts; a pale chip trails the damage just taken; armour is a steel part at the right */
  function seg(x, y, w, h, f, ghost, c, blink) {
    rect(x, y, w, h, c[0]);
    if (ghost > f) rect(x + w * f, y, w * (ghost - f), h, '#fff0a0');
    if (f <= 0) return;
    const l = g.createLinearGradient(0, px(y), 0, px(y + h)); l.addColorStop(0, c[1]); l.addColorStop(0.3, blink ? '#ff8a60' : c[2]); l.addColorStop(1, c[3]); rect(x, y, w * f, h, l);
  }
  function bossBar(b, y, gf, steps) {
    const fh = clamp(b.hp / Math.max(1, b.mx), 0, 1), fa = b.am > 0 ? clamp(b.ar / b.am, 0, 1) : 0;
    if (bar.e !== b.ref) Object.assign(bar, { e: b.ref, t: 0, hold: 0, hg: fh, lh: fh, ag: fa, la: fa });
    for (let n = steps; n-- > 0;) {
      if (bar.t < 36) bar.t++;
      if (fh < bar.lh - 1e-4 || fa < bar.la - 1e-4) bar.hold = 24;
      bar.lh = fh; bar.la = fa;
      if (bar.hold > 0) bar.hold--; else { bar.hg -= 0.012; bar.ag -= 0.012; }
      bar.hg = Math.max(bar.hg, fh); bar.ag = Math.max(bar.ag, fa);
    }
    const x = 5, w = SW - 10, h = b.boss ? 7 : 5, r = ease(bar.t / 36), aw = b.am > 0 ? Math.max(4, (w - 1) * b.am / (b.mx + b.am)) : 0, hw = w - (aw ? aw + 1 : 0);
    alpha(bar.t / 10, () => {
      rect(x - 1, y - 1, w + 2, h + 2, OUT);
      seg(x, y, hw, h, Math.min(fh, r), Math.min(bar.hg, r), BAR_HP, fh < 0.25 && (gf >> 3) & 1);
      if (aw) seg(x + hw + 1, y, aw, h, Math.min(fa, r), Math.min(bar.ag, r), BAR_ARMOR, false);
    });
  }

  function medals(u, x, y) {
    const cx = x, cy = y + 5, open = u.medalT > 0, f = clamp(u.medalT / u.medalWin, 0, 1), pop = u.medalPop > 0;
    if (open) {
      const X = (cx + 0.5) * S, Y = (cy + 0.5) * S, arc = (a, w, c) => { g.strokeStyle = c; g.lineWidth = w * S; g.beginPath(); g.arc(X, Y, 8 * S, -TAU / 4, -TAU / 4 + a * TAU); g.stroke(); };
      arc(1, 3, OUT); arc(1, 1.4, '#4a3a14'); g.lineCap = 'round'; arc(f, 1.4, f < 0.3 && (u.gf >> 2) & 1 ? '#ff8a60' : '#f4d050'); g.lineCap = 'butt';
    }
    coin(cx, cy);
    if (open && u.medalMul > 1) text('x' + u.medalMul, cx + 12, y, pop ? '#ffffff' : '#ffd860', 2, 'left', '#f8a83a');
    else { const hot = u.roll || pop, v = u.roll ? Math.round(u.roll.from + (u.medals - u.roll.from) * Math.min(1, u.roll.t / 24)) : u.medals; text(v, cx + 12, y, hot ? '#ffffff' : '#fff0a0', 2, 'left', hot ? '#fff0a0' : '#d0a020'); }
  }

  function playHud(u, steps) {
    const ty = safeT + (touch ? 10 : 6), B = H - safeB;
    text('1P', 4, ty, '#bba4ff', 1, 'left', '#8466dc');
    /* the score: the zeros in front of it are quieter */
    const s = pad(u.score, 8), z = Math.min(7, s.length - String(Math.floor(u.score)).length), p = 4 * fontPx(2) / S;
    const x = Math.max(14, 6 + textW('1P', 1)); alpha(0.45, () => text(s.slice(0, z), x, ty, '#ffffff', 2, 'left', '#c4c9ce')); text(s.slice(z), x + z * p, ty, '#ffffff', 2, 'left', '#c4c9ce');
    if (u.player) medals(u, Math.max(90, x + 8 * p + 11), ty);
    iconRow(rows.lives, 'life', u.lives, i => [(touch ? 8 : 9) + i * 12, B - 9], 1, steps);
    iconRow(rows.bombs, 'nova', u.bombs, touch ? null : i => [9 + i * 12, B - 22], 10 / 7, steps); /* (on a phone they stand round the Nova button: ui.js) */
    if (u.player && u.wpn) {
      const w = u.wpn, y = B - (touch ? 31 : 43), key = w.name + w.lvl; if (key !== wpn.key) { if (wpn.key) wpn.t = 0; wpn.key = key; } else wpn.t += steps;
      const hot = wpn.t < 18 && (wpn.t >> 2) % 2 === 0;
      text(w.name, 4, y, hot ? '#ffffff' : w.hud[0], 1, 'left', hot ? w.hud[0] : w.hud[1]); levelBlocks(4, y + 8, w, u.gf);
    }
    if (u.boss) bossBar(u.boss, safeT + (touch ? 29 : 24), u.gf, steps); else bar.e = null;
  }

  /* WARNING, before a boss: the game's red band (its renderMain), SOS in Morse code running along both edges, the word blinking. It opens and closes softly */
  const SOS = [], UNIT = 3; let sosW = 0; for (const c of '... --- ...') { if (c === ' ') { sosW += 2; continue; } const n = c === '.' ? 1 : 3; SOS.push([sosW * UNIT, n * UNIT]); sosW += n + 1; } sosW = (sosW + 6) * UNIT;
  let warnT = 0;
  function warning(u, TY, steps) {
    if (!u.warn) { warnT = 0; return; } warnT += steps;
    const k = Math.min(ease(warnT / 10), ease(u.warn / 12)), h = 40 * k, mid = 126 + TY, y = mid - h / 2;
    alpha(k, () => {
      rect(0, y, SW, h, 'rgba(168,42,38,.55)');
      for (const [row, dir] of [[y - 3, 1], [y + h, -1]]) { const off = ((u.gf * dir) % sosW + sosW) % sosW; for (let x = off - sosW; x < SW; x += sosW) for (const [at, w] of SOS) rect(x + at, row, w, 3, '#d84a34'); }
      if (u.gf % 16 < 12) textO('WARNING', SW / 2, mid - 9, '#ffffff', 3, 'center', '#ffd0c8');
    });
  }

  /* STAGE 1 as a level begins; STAGE 1 CLEAR when its boss is beaten: that one stays until the score screen comes and glides up to be its title (results) */
  function stageWords(u, TY) {
    if (u.begin) alpha(Math.min(ease((170 - u.begin) / 12), u.begin / 20), () => textO('STAGE ' + u.stage, SW / 2, 118 + TY, '#fff0a0', 3, 'center', '#f8a83a'));
    else if (u.clear) alpha(ease(u.clear / 12), () => textO('STAGE ' + u.stage + ' CLEAR', SW / 2, 120 + TY, '#fff0a0', 2, 'center', '#f8a83a'));
  }

  function line(y) { const l = g.createLinearGradient(px(12), 0, px(SW - 12), 0); l.addColorStop(0, 'rgba(242,236,216,.15)'); l.addColorStop(0.5, '#f2ecd8'); l.addColorStop(1, 'rgba(242,236,216,.15)'); rect(12, y, SW - 24, 1, l); }
  const blink = (gf, s, y) => { if ((gf >> 4) & 1) text(s, SW / 2, y, '#ffffff', 1, 'center', '#c4c9ce'); };
  const go = touch ? 'TAP TO CONTINUE' : 'CLICK OR PRESS ENTER';

  function results(u, TY) {
    const r = u.results, Y = y => y + TY; dim(0.72 * ease(r.t / 14)); line(Y(58)); line(Y(218));
    textO('STAGE ' + u.stage + ' CLEAR', SW / 2, Y(120 - 86 * ease(r.t / 18)), '#fff0a0', 2, 'center', '#f8a83a');
    r.lines.forEach((l, i) => {
      if (i >= r.shown) return;
      const y = Y(72 + i * 38), ix = l[4] ? 30 : 16;
      text(l[0], 16, y, '#e8dcff', 1, 'left', '#bba4ff');
      if (l[4] === 'medal') coin(21, y + 16);
      if (l[4] === 'gem') alpha(u.artifact ? 1 : 0.35, () => gem(21, y + 16, 5));
      textO(l[1], ix, y + 12, '#ffffff', 2, 'left', '#c4c9ce');
      if (l[5]) { text(l[5], SW / 2 + 8, y + 16, '#a99cc8', 1, 'left', '#6a5aa0'); if (l[3]) { text('x', SW / 2 + 34, y + 16, '#fff0a0', 1, 'left', '#d0a020'); textO(l[3], SW / 2 + 41, y + 12, '#fff0a0', 2, 'left', '#f4d050'); } }
      else if (l[3]) textO(l[3], SW / 2 + 34, y + 12, '#fff0a0', 2, 'left', '#f4d050');
      text(l[2] ? '+' + l[2] : '-', SW - 16, y, l[2] ? '#a8f6dc' : '#6a6a7a', 1, 'right', l[2] ? '#4ccfae' : '#4a4a5a');
    });
    if (r.shown >= r.lines.length) { text('TOTAL BONUS', 16, Y(230), '#fff0a0', 1, 'left', '#f4d050'); textO(r.counted, SW - 16, Y(244), '#ffffff', 2, 'right', '#c4c9ce'); }
    if (r.done && r.reward > 0) {
      text(r.reward > 1 ? 'EXTRA PLANES' : 'EXTRA PLANE', 16, Y(270), '#ffd0e8', 1, 'left', '#ff8ac0');
      for (let i = 0; i < r.awarded; i++) { const x = SW - 28 - i * 30, y = Y(274), k = r.awT ? clamp((u.gf - r.awT[i]) / 10, 0, 1) : 1;
        g.beginPath(); g.arc((x + 0.5) * S, (y + 0.5) * S, 12 * S, 0, TAU); g.fillStyle = 'rgba(76,207,174,.35)'; g.fill(); g.strokeStyle = '#a8f6dc'; g.lineWidth = S; g.stroke(); icon('life', x, y, 2 + (1 - k) * 1.2); }
      if (r.awarded > 0) text('+' + r.awarded, SW - 28 - (r.awarded - 1) * 30 - 18, Y(270), '#fff0a0', 1, 'right', '#d0a020');
    }
    if (r.done && r.awarded >= (r.reward || 0)) blink(u.gf, go, Y(298));
  }

  function congrats(u, TY) {
    const c = u.congrats, k = u.camp, Y = y => y + TY, pulse = (u.gf >> 3) & 1, secs = Math.floor(k.frames / 60); dim(0.72);
    textO('CONGRATULATIONS', SW / 2, Y(30), pulse ? '#fff0a0' : '#ffffff', 2, 'center', '#f8a83a'); text('YOU ARE UNSTOPPABLE!', SW / 2, Y(50), pulse ? '#a8f6dc' : '#ffffff', 1, 'center', '#4ccfae');
    line(Y(64)); line(Y(232));
    if (c.t >= 20) { text('TOTAL SCORE', SW / 2, Y(70), '#e8dcff', 1, 'center', '#bba4ff'); textO(u.score, SW / 2, Y(80), '#fff0a0', 3, 'center', '#f4d050'); }
    [['MEDALS', k.medals], ['GROUND TARGETS', k.ground], ['AIR KILLS', k.air], ['ACCURACY', (k.shots ? Math.round(k.hits / k.shots * 100) : 0) + '%'], ['SECRETS FOUND', k.secrets + '/6'], ['NOVAS USED', k.novas || 0],
      ['CONTINUES USED', u.contsUsed], ['FLIGHT TIME', Math.floor(secs / 60) + ':' + pad(secs % 60, 2)]].forEach((r, i) => {
      if (c.t < 34 + i * 12) return; const x = i % 2 ? SW / 2 + 6 : 16, y = Y(102 + (i >> 1) * 30);
      text(r[0], x, y, '#e8dcff', 1, 'left', '#bba4ff'); textO(r[1], x, y + 9, '#ffffff', 2, 'left', '#c4c9ce');
    });
    if (c.t > 150) {
      if (u.next) { const last = u.next === 'END'; text(last ? 'LAST STAGE CLEARED' : 'NEXT: STAGE ' + u.next, SW / 2, Y(246), '#ffd0e8', 1, 'center', '#ff8ac0'); if (!last) text('THE ENEMY GROWS STRONGER', SW / 2, Y(258), '#ffd0e8', 1, 'center', '#ff8ac0'); }
      blink(u.gf, go, Y(292));
    }
  }

  function ready(u) {
    const n = Math.ceil(u.resumeT / 60), f = (u.resumeT % 60) / 60; g.fillStyle = 'rgba(18,14,26,.35)'; g.fillRect(0, 0, cv.width, cv.height);
    text('GET READY', SW / 2, H * 0.36, '#a8f6dc', 1, 'center', '#4ccfae'); alpha(f > 0 ? 0.4 + 0.6 * f : 1, () => textO(n, SW / 2, H * 0.36 + 14, f > 0.5 ? '#ffffff' : '#fff0a0', 6, 'center', '#f8a83a'));
  }
  function askContinue(u, TY) {
    const Y = y => y + TY, n = u.contsLeft, last = n === 1; dim(0.5);
    textO('CONTINUE?', SW / 2, Y(100), '#fff0a0', 3, 'center', '#f8a83a'); textO(Math.floor(u.cont / 60), SW / 2, Y(130), '#ffffff', 8, 'center', '#bba4ff');
    text(last ? 'LAST CONTINUE' : n + ' CONTINUES LEFT', SW / 2, Y(188), last ? '#f48a60' : '#c9bcf0', 2, 'center', last ? '#a82a26' : '#8a78d0');
    blink(u.gf, touch ? 'TAP TO CONTINUE' : 'CLICK OR PRESS ENTER', Y(222));
  }
  function gameOver(u, TY) {
    alpha(u.overT / 30, () => { dim(0.45); u.won ? textO('THE END', SW / 2, 118 + TY, '#fff0a0', 3, 'center', '#f8a83a') : textO('GAME OVER', SW / 2, 118 + TY, '#f48a60', 3, 'center', '#a82a26'); text('SCORE ' + pad(u.score, 8), SW / 2, 150 + TY, '#ffffff', 1, 'center'); });
    if (u.overT > 60 && !u.leaving) blink(u.gf, go, 178 + TY);
  }

  /* the dive on the Night Hammer: the gun's ring, the cross where the ship is headed, how high it is; PULL UP while there is time */
  function dive(d) {
    const x = SW - 20, y0 = H * 0.3, y1 = H * 0.7, Y = a => y1 - (y1 - y0) * clamp(a / d.top, 0, 1), beat = (d.gf >> 2) & 1, ringAt = (p, r, k, w) => { g.beginPath(); g.arc(p[0] * SW * S, p[1] * H * S, r * S, 0, TAU); g.strokeStyle = k; g.lineWidth = w * S; g.stroke(); };
    rect(x, y0, 5, y1 - y0, 'rgba(10,14,26,.6)'); rect(x, Y(d.open), 5, Y(d.floor) - Y(d.open), '#f4d050'); rect(x, Y(d.floor), 5, y1 - Y(d.floor), '#d84a34'); rect(x - 4, Y(d.alt) - 1, 13, 3, '#ffffff'); text(Math.round(d.alt * 2 / 10) * 10, x + 8, y1 + 6, '#ffffff', 1, 'right', '#c4c9ce');
    if (d.st !== 'dive' || !d.aim) return; const col = d.on ? '#a8f6dc' : '#ffb060', r = clamp(d.rim * SW, 7, 90); ringAt(d.gun, r, d.on ? 'rgba(168,246,220,.95)' : 'rgba(255,120,60,.9)', 1.2);
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + d.gf * 0.02, c = Math.cos(a), s = Math.sin(a), q = r + 3; rect(d.gun[0] * SW + c * q - 1, d.gun[1] * H + s * q - 1, 2, 2, col); }
    const X = d.aim[0] * SW, Z = d.aim[1] * H; for (const [a, b, w, h] of [[-9, -0.5, 6, 1], [3, -0.5, 6, 1], [-0.5, -9, 1, 6], [-0.5, 3, 1, 6]]) rect(X + a, Z + b, w, h, col);
    if (d.last && art.nova && (d.nova || d.gf >> 4 & 1)) alpha(d.nova ? 1 : 0.35, () => g.drawImage(art.nova.c, (X + 9) * S, (Z - 15) * S, 10 * S, 10 * S)); /* (the last attack takes a Nova: is there one) */
    if (d.now) { { const y = H * 0.24 + (beat ? 3 : 0), X = SW / 2; for (const [o, c] of [[1.5, '#0a0e1a'], [0, beat ? '#ffffff' : '#ffb0a0']]) for (const q of [0, 14]) for (let i = 0; i < 9; i++) for (const s of [-1, 1]) rect(X + s * (18 - i * 2) - 2 - o, y + q + i * 1.5 - o, 4 + 2 * o, 4 + 2 * o, c); } /* (two chevrons down, "pull": no words over the action) */ const k = clamp((d.alt - d.floor) / (d.open - d.floor), 0, 1); rect(SW / 2 - 50, H * 0.24 + 38, 100, 4, 'rgba(10,14,26,.6)'); rect(SW / 2 - 50, H * 0.24 + 38, 100 * k, 4, k > 0.53 ? '#ffffff' : k > 0.22 ? '#f4d050' : '#ff5a3a'); }
  }

  /* u: FV3B.ui(); steps: how many of the game's frames went by since the last call; at(x, y): where a point of the game's world is on this canvas (0..1);
     o: { note (a line of the page's own at the bottom) } */
  function draw(u, steps, at, o = {}) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, cv.width, cv.height); if (!u || !art) return;
    const TY = (H - BASE_H) / 2;
    if (u.cine) { const h = H * 0.085 * ease(u.cine / 20); rect(0, 0, SW, h, '#05060a'); rect(0, H - h, SW, h, '#05060a'); }
    else if (u.state === 'play' || u.state === 'over') {
      for (const l of u.labels) if (l.life > 16 || (l.life >> 2) & 1) { const p = at(l.x, l.y); text(l.s, p[0] * SW, p[1] * H, '#fff0a0', 1, 'center', '#f8a83a'); }
      playHud(u, steps);
    }
    if (u.results) results(u, TY); else if (u.congrats) congrats(u, TY);
    else if (u.state === 'over') gameOver(u, TY);
    else if (u.state === 'play' && u.cont > 0) askContinue(u, TY);
    else if (u.state === 'play') {
      const c = u.chain; if (c) { if (c.id !== chain.id) { chain.id = c.id; chain.t = 0; } else chain.t += steps;
        if (chain.t < 150) alpha(Math.min(ease(chain.t / 10), (150 - chain.t) / 20), () => textO('x' + c.n, SW / 2, safeT + (u.boss ? 56 : 42), u.gf % 16 < 8 ? '#fff0a0' : '#ffffff', 2, 'center', '#f8a83a')); }
      warning(u, TY, steps); stageWords(u, TY);
      if (u.resumeT > 0) ready(u);
    }
    if (o.dive && u.state === 'play' && !u.cont) dive(o.dive);
    if (o.note) text(o.note, SW / 2, H - safeB - 10, '#a8f6dc', 1, 'center', '#4ccfae');
    if (u.fade > 0) { g.fillStyle = `rgba(10,8,16,${u.fade})`; g.fillRect(0, 0, cv.width, cv.height); }
  }
  return { cv, resize, setArt, reset, draw, get H() { return H; }, get top() { return safeT * S / (cv.width / Math.max(1, cv.clientWidth)); } }; /* (top: what a notch takes, in the page's pixels) */
}
