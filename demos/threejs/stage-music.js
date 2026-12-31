/* Feuervogel 3D: level 1's music. It follows the level: bridge.js (B.cue) says what is happening, and each happening has its own part. Level 1's theme (SONGS.stage) and the
   boss's (SONGS.boss) are read from the game; the sound is the title track's (band.js), and an orchestra joins it as the level gets heavier.
     theme   the flight begins: the theme as it always was, its own notes at its own speed (150), then an octave up in harmony
     sea     the flight on: the same groove without the tune, then its first phrases far away on bells
     guns    the landing under the bunkers' fire: short strings, drums, and only the theme's first four notes, on a horn: the tune is held back
     push    the guns are silent, the men storm the trench: a march that climbs, the theme's first half held low, on horns
     hush    dust on the road ahead: almost nothing, a low string, a drum far away
     duel    the tanks fight across the river: hard drums, low brass, the theme's second half torn into pieces
     won     the battle is won: the whole theme comes back, with brass and strings
     shadow  the Shadow Wing: everything breaks off in the middle of the phrase; low strings, a choir, the four notes gone dark; from its ninth bar a chase
     broad   the way to the flagship, and its broadsides: a march of drums and brass
     boss    the boss's own theme (168) for orchestra and synthesisers
     last    its last third: level 1's theme over the boss's rhythm, the whole band
     fall    it goes down: a drum roll under held strings
     end     the theme's last line in the major, and a long chord
   createStageMusic(ctx, stage, boss): cue(name, id) from every frame (a new id: the level began anew); start / stop / volume / hold; render() is for writing it to a file. */
import { createBand } from './band.js';
const BAR = 16, dtOf = bpm => 60 / bpm / 4;
/* bars, speed, the bar it goes round to (or next: the part that follows), and how it comes in: at the next bar, or at once (a beat) */
export const PARTS = {
  theme: { bars: 32, bpm: 150, next: 'sea' }, sea: { bars: 32, bpm: 150, loop: 0 }, guns: { bars: 16, bpm: 150, loop: 0 }, push: { bars: 16, bpm: 150, loop: 0 }, hush: { bars: 8, bpm: 150, loop: 4 }, duel: { bars: 16, bpm: 150, loop: 0 }, won: { bars: 32, bpm: 150, loop: 0, now: true },
  shadow: { bars: 24, bpm: 150, loop: 8, now: true }, broad: { bars: 16, bpm: 150, loop: 0 }, boss: { bars: 32, bpm: 168, loop: 0, now: true }, last: { bars: 16, bpm: 168, loop: 0 },
  fall: { bars: 4, bpm: 168, loop: 0, now: true }, end: { bars: 6, bpm: 132, now: true },
};
const DARK = [[38, 'm'], [38, 'm'], [39, 'M'], [38, 'm'], [34, 'M'], [38, 'm'], [39, 'M'], [33, 'M']], GUNS = [[38, 'm'], [38, 'm'], [34, 'M'], [34, 'M'], [43, 'm'], [43, 'm'], [33, 'M'], [33, 'M']], MARCH = [[38, 'm'], [34, 'M'], [43, 'm'], [33, 'M'], [38, 'm'], [41, 'M'], [34, 'M'], [33, 'M']];

export function createStageMusic(ctx, stage, bossTune) {
  const K = createBand(ctx, dtOf(150)); let DT = dtOf(150), lastN = null;
  const tri = b => b[1] === 'm' ? [0, 3, 7] : [0, 4, 7];
  /* a chord's notes close together from note lo up */
  const near = (b, lo) => tri(b).map(q => { let n = b[0] + q; while (n < lo) n += 12; while (n >= lo + 12) n -= 12; return n; }).sort((x, y) => x - y);
  const low = b => b[0] + (b[0] > 40 ? -12 : 0), up = (b, tr) => tr ? [b[0] + tr, b[1]] : b;
  const below = (n, b) => { for (let k = n - 3; k > n - 10; k--) if (tri(b).some(q => (k - b[0] - q) % 12 === 0)) return k; return null; };
  const tune = (song, bar, i, tr = 0) => { const e = song.lead[(bar * BAR + i) % song.lead.length]; return e ? [e[0] + tr, e[1]] : null; };

  /* ---------- what several parts share */
  const beat = (t, bar, i, v, open = true) => { /* the title track's drums */
    if (i % 4 === 0) K.kick(t, v); if (i === 4 || i === 12) K.clap(t, 0.85 * v); if (open && i % 4 === 2) K.hat(t, 0.3 * v, true); else if (i % 2 === 0 || v > 0.9) K.hat(t, (i % 2 ? 0.1 : 0.16) * v); if (bar % 8 === 7 && i >= 10) K.snare(t, 0.3 + (i - 10) * 0.09);
  };
  const roll = (b, t, i, v, f) => { if (i % 4) K.bass(low(b) + (i % 8 === 7 ? 24 : 12), t, DT * 0.9, (i % 4 === 2 ? 1.2 : 1) * v, i % 4 === 2 ? f : f * 0.75); if (i % 4 === 2) K.sub(low(b), t, DT * 1.9, 0.09); };
  const plucks = (b, n, t, v, f) => { const V = near(b, 57), P = [V[0], V[2], V[1] + 12, V[1], V[2], V[0] + 12]; if (n % 3 === 0 || n % 4 === 2) K.pluck(P[n % 6] + 12, t, (n % 3 ? 0.6 : 1) * v, f, n % 2 ? 0.45 : -0.45); };
  /* the strings' engine: sixteenths, low on the left and high on the right, leaning on 1, 4, 7, 11, 13 */
  const LEAN = { 0: 1, 3: 0.8, 6: 0.9, 10: 0.85, 12: 0.8 }, engine = (b, t, i, v, high = true, every = 1) => { if (i % every) return; const q = [0, 0, 7, 0, 12, 0, 7, 0, 0, 0, 7, 0, 12, 7, 12, 7][i], a = LEAN[i] || 0.5; K.bowed(low(b) + 12 + q, t, v * a, -0.35); if (high && i % 2 === 0) K.bowed(near(b, 62)[(i >> 1) % 3], t, v * a * 0.7, 0.4, 1.3); };
  const drums = (t, bar, i, v) => { if (LEAN[i]) K.taiko(t, v * LEAN[i]); if (bar % 4 === 3 && i >= 12) K.taiko(t, v * (0.4 + (i - 12) * 0.15)); };
  const held = (b, t, bars, v, lo = 57, o) => { for (const [k, n] of near(b, lo).entries()) K.strings(n, t, bars * BAR * DT, v, { p: (k - 1) * 0.35, ...o }); };
  /* the theme's first four notes on the chord b: its fifth, root, third and fifth, from note lo up */
  const call = (b, t, i, lo, v) => { const k = [0, 2, 4, 6].indexOf(i); if (k < 0) return; let n = b[0]; while (n < lo) n += 12; K.horn(n + [-5, 0, tri(b)[1], 7][k], t, (k === 3 ? 8 : 2) * DT, v); };

  const PLAY = {
    theme(bar, i, t, n) {
      const two = bar >= 16, b = stage.bars[bar % 16], e = tune(stage, bar % 16, i), u = (bar % 16) / 16;
      if (i === 0) { K.pad(near(b, 55), t, BAR * DT, 0.085, two ? 3400 : 1500 + 1200 * u, two ? 5200 : 2200 + 1200 * u); if (bar === 0 || bar === 16) K.crash(t, two ? 1.1 : 0.9); if (two && bar === 24) K.crash(t, 0.7); if (bar === 14) K.riser(t, 2 * BAR * DT); }
      if (e) { const d = e[1] * DT * 0.96; if (!two) { K.lead(e[0], t, d, 0.22, 4600, 7, lastN); lastN = e[0]; K.bell(e[0] + 12, t, d, 0.05); } else { K.lead(e[0] + 12, t, d, 0.18, 7200, 10, lastN); lastN = e[0] + 12; K.lead(e[0], t, d, 0.09, 4200, 7); const h = below(e[0] + 12, b); if (h !== null && e[1] >= 4) K.lead(h, t, d, 0.08, 4600, 12); } }
      const gap = bar === 15 && i >= 12; if (!gap) { beat(t, bar, i, two ? 1 : 0.88); roll(b, t, i, 0.11, two ? 2500 : 1700); } if (two || bar >= 8) plucks(b, n, t, 0.08, 4200);
    },
    sea(bar, i, t, n) {
      const far = bar >= 16, b = stage.bars[(far ? 0 : 8) + (bar % 8)], u = bar / 32;
      if (i === 0) { K.pad(near(b, 55), t, BAR * DT, 0.085, 900 + 1200 * u, 1300 + 1500 * u); if (bar === 0) K.crash(t, 0.6); if (bar === 30) K.riser(t, 2 * BAR * DT); }
      if (bar >= 2) plucks(b, n, t, 0.12, 2000 + 2400 * u); if (bar % 16 < 14 || i % 8 === 0) { if (i % 4 === 0) K.kick(t, 0.8); if (bar >= 8 && (i === 4 || i === 12)) K.clap(t, 0.5); if (bar >= 4) K.hat(t, i % 4 === 2 ? 0.22 : 0.08, i % 4 === 2); }
      roll(b, t, i, 0.085, 1200 + 700 * u); if (far) { const e = tune(stage, bar % 8, i); if (e) K.bell(e[0] + 12, t, e[1] * DT, 0.13); }
    },
    guns(bar, i, t, n) {
      const b = GUNS[bar % 8], hot = bar >= 8;
      engine(b, t, i, hot ? 0.2 : 0.17, hot); drums(t, bar, i, hot ? 0.6 : 0.45); if (i % 4 === 0) K.kick(t, 0.6, 0.6); if (hot) K.hat(t, i % 2 ? 0.07 : 0.13); if (i === 12 && hot) K.clap(t, 0.6);
      if (i === 0) { if (bar % 2 === 0) { held(b, t, 2, 0.035, 50, { trem: 11 }); K.sub(low(b), t, 2 * BAR * DT, 0.08); } if (bar % 8 === 0) K.crash(t, 0.6); if (bar % 8 === 6) K.swell(t, 2 * BAR * DT, 0.1); }
      if (bar % 8 !== 6 && bar % 2 === 0) call(b, t, i, 57, bar % 4 ? 0.22 : 0.26); if (hot && i % 8 === 6) K.pluck(near(b, 62)[1] + 12, t, 0.1, 3000, 0.4);
    },
    push(bar, i, t, n) {
      const b = stage.bars[bar % 8], hot = bar >= 8, e = tune(stage, bar % 8, i);
      if (i === 0) { held(b, t, 1, 0.045, 57); K.sub(low(b), t, BAR * DT, 0.1); if (bar % 8 === 0) K.crash(t, 0.8); if (bar % 8 === 6) K.swell(t, 2 * BAR * DT, 0.12); if (hot) K.pad(near(b, 55), t, BAR * DT, 0.06, 2200, 3600); }
      if (e) { const d = e[1] * DT * 0.95; K.brass(e[0] - 12, t, d, hot ? 0.2 : 0.17, { dark: 0.6, p: -0.15, far: 0.55 }); if (hot && e[1] >= 2) K.strings(e[0], t, d, 0.05, { p: 0.3, bright: 1.2 }); }
      engine(b, t, i, 0.12, hot, hot ? 1 : 2); if (i % 4 === 0) K.kick(t, 0.8, 0.7); if (i === 4 || i === 12) K.snare(t, 0.55); if (i % 8 === 6 || bar % 2 && i >= 13) K.snare(t, 0.25); if (hot) K.hat(t, i % 4 === 2 ? 0.18 : 0.07, i % 4 === 2);
    },
    hush(bar, i, t, n) {
      if (bar === 0 && i === 0) K.crash(t, 0.4); if (i === 0 && bar % 2 === 0) { held([26, 'm'], t, 2, 0.055, 38, { trem: 7, bright: 0.7 }); K.sub(38, t, 2 * BAR * DT, 0.1); } if (i === 0 || i === 6) K.timp(38, t, (i ? 0.25 : 0.45) + bar * 0.04);
      if (bar >= 2 && i % 4 === 0) K.taiko(t, 0.12 + 0.05 * bar); if (bar % 4 === 2) call([38, 'm'], t, i, 50, 0.2); if (bar === 6 && i === 0) K.swell(t, 2 * BAR * DT, 0.14);
    },
    duel(bar, i, t, n) {
      const b = stage.bars[8 + bar % 8], hot = bar >= 8, e = bar % 4 < 2 || hot ? tune(stage, 8 + bar % 8, i) : null;
      if (i === 0) { if (bar % 8 === 0) K.crash(t, 1.1); K.sub(low(b), t, BAR * DT, 0.08); held(b, t, 1, 0.04, 57); if (bar % 8 === 7) K.swell(t, BAR * DT, 0.13); }
      const R = { 0: 2, 6: 2, 10: 1, 12: 3 }[i]; if (R && !e) for (const m of near(b, 45)) K.brass(m, t, R * DT, 0.06, { dark: 0.8 });
      if (e) { const d = e[1] * DT * 0.92; K.brass(e[0] - (hot ? 0 : 12), t, d, 0.17, { p: 0.1, dark: hot ? 1 : 0.7 }); if (hot) K.lead(e[0], t, d, 0.09, 4800, 9); }
      engine(b, t, i, 0.15, hot); drums(t, bar, i, 0.6); if (i % 4 === 0) K.kick(t, 0.9); if (i === 4 || i === 12) K.clap(t, 0.7); if (hot) K.hat(t, i % 2 ? 0.07 : 0.14); if (i % 4) K.bass(low(b) + 12, t, DT * 0.8, 0.1, 1500); if (LEAN[i] && i % 6 === 0) K.timp(low(b), t, 0.5);
    },
    won(bar, i, t, n) {
      const b = stage.bars[bar % 16], e = tune(stage, bar % 16, i), two = bar >= 16;
      if (i === 0) { K.pad(near(b, 55), t, BAR * DT, 0.075, 3600, 6000); held(b, t, 1, 0.04, 69); if (bar % 8 === 0) { K.crash(t, bar === 0 ? 1.3 : 0.8); K.timp(low(b), t, 1); } }
      if (e) { const d = e[1] * DT * 0.96, h = below(e[0], b); K.lead(e[0] + 12, t, d, 0.17, 7500, 10, lastN); lastN = e[0] + 12; K.brass(e[0], t, d, 0.15, { p: 0.15 }); if (h !== null && e[1] >= 3) K.horn(h, t, d, 0.1); if (e[1] >= 4) K.strings(e[0] + (two ? 24 : 12), t, d, 0.05, { p: 0.3, bright: 1.4 }); }
      beat(t, bar, i, 1); roll(b, t, i, 0.11, 2500); if (bar % 4 === 3 && i >= 8 && i % 2 === 0) K.timp(low(b) + (i % 4 ? 7 : 0), t, 0.5 + i * 0.03);
    },
    shadow(bar, i, t, n) {
      const chase = bar >= 8, b = DARK[bar % 8];
      if (bar === 0 && i === 0) K.doom(t, 1);
      if (i === 0 && bar % 2 === 0) { held([26, 'm'], t, 2, chase ? 0.035 : 0.06, 38, { trem: 9, bright: 0.6 }); K.sub(26 + 12, t, 2 * BAR * DT, 0.15); }
      if (i === 0 && (bar >= 2 || chase)) K.choir(near(b, 57), t, BAR * DT, 0.11); if (bar === 6 && i === 0) K.swell(t, 2 * BAR * DT, 0.16);
      /* the four notes, the last a semitone flat */
      const N = { 0: [57, 4], 4: [62, 4], 8: [65, 4], 12: [68, 12] }[i]; if (N && (chase ? bar % 8 === 0 || bar % 8 === 4 : bar === 3 || bar === 5)) K.horn(N[0] - (chase ? 0 : 12), t, N[1] * DT, chase ? 0.3 : 0.32);
      if (!chase) { if (i === 0 || i === 3) K.timp(26 + 12, t, i ? 0.35 : 0.65); return; }
      if (bar === 8 && i === 0) K.crash(t, 1); engine(b, t, i, 0.14, bar >= 16); drums(t, bar, i, 0.8); if (i % 4 === 0) K.kick(t, 0.9); if (i === 4 || i === 12) K.clap(t, 0.6); if (i % 4) K.bass(low(b) + 12, t, DT * 0.8, 0.1, 1300);
    },
    broad(bar, i, t, n) {
      const b = MARCH[bar % 8], hot = bar >= 8;
      if (i === 0) { held(b, t, 1, 0.045, 60); K.sub(low(b), t, BAR * DT, 0.1); if (bar % 8 === 0) K.crash(t, 0.8); if (bar === 14) K.swell(t, 2 * BAR * DT, 0.14); }
      if (i === 0 || i === 8) K.timp(low(b) + (i ? 7 : 0), t, 0.8); if (i % 4 === 0 || i % 8 === 6 || bar % 2 && i >= 12) K.snare(t, i % 8 === 4 ? 0.7 : 0.3); if (i % 8 === 0) K.kick(t, 0.8); engine(b, t, i, 0.12, hot, hot ? 1 : 2);
      const R = { 0: 3, 3: 1, 4: 4, 8: 6 }[i]; if (R) for (const m of near(b, 50)) K.brass(m, t, R * DT, 0.055, { dark: 0.7 }); if (hot && bar % 2 === 0) call(b, t, i, 69, 0.15);
    },
    boss(bar, i, t, n) {
      const k = bar >> 3, tr = k === 3 ? 2 : 0, b = up(bossTune.bars[bar % 8], tr), e = tune(bossTune, bar, i, tr), soft = k === 2;
      if (i === 0) { if (bar % 8 === 0) K.crash(t, k ? 1 : 1.4); if (bar === 0) K.doom(t, 0.9); held(b, t, 1, soft ? 0.035 : 0.045, 62); if (k) K.choir(near(b, 57), t, BAR * DT, soft ? 0.12 : 0.13); if (bar % 8 === 6) K.swell(t, 2 * BAR * DT, 0.14); }
      /* the melody: trumpets, then with the synthesiser on top; in the third round low, on horns and cellos; then all, a tone up */
      if (e) { const d = e[1] * DT * 0.94, h = below(e[0], b); if (soft) { K.brass(e[0] - 12, t, d, 0.24, { dark: 0.6, p: -0.15, far: 0.6 }); K.strings(e[0], t, d, 0.09, { p: 0.25, bright: 1.2 }); } else { K.brass(e[0], t, d, 0.17, { p: 0.1 }); if (h !== null) K.brass(h, t, d, 0.075, { p: -0.3, dark: 0.7 }); if (k) K.lead(e[0] + (k === 3 ? 12 : 0), t, d, 0.11, 5600, 10); if (k === 3 && e[1] >= 2) K.strings(e[0] + 12, t, d, 0.05, { p: 0.35, bright: 1.4 }); } }
      engine(b, t, i, soft ? 0.08 : 0.14); if (LEAN[i] && !soft || i === 0) K.timp(low(b) + (i === 12 ? 7 : 0), t, 0.7 * (LEAN[i] || 1));
      if (soft && bar % 8 < 6) { drums(t, bar, i, 0.6); return; } if (i % 4 === 0) K.kick(t, 0.95); if (i === 4 || i === 12) { K.clap(t, 0.7); K.snare(t, 0.6); } K.hat(t, i % 4 === 2 ? 0.2 : 0.08, i % 4 === 2 && k > 0); if (k) roll(b, t, i, 0.085, 1700); else if (i % 4) K.bass(low(b) + 12, t, DT * 0.8, 0.1, 1400); if (bar % 4 === 3 && i >= 8) K.taiko(t, 0.3 + (i - 8) * 0.08);
    },
    last(bar, i, t, n) {
      const b = up(stage.bars[bar % 16], 2), e = tune(stage, bar % 16, i, 2);
      if (i === 0) { if (bar % 4 === 0) K.crash(t, bar ? 0.7 : 1.4); K.choir(near(b, 60), t, BAR * DT, 0.18); K.timp(low(b), t, 0.9); if (bar % 8 === 6) K.swell(t, 2 * BAR * DT, 0.14); }
      if (e) { const d = e[1] * DT * 0.95, h = below(e[0], b); K.brass(e[0], t, d, 0.18, { p: 0.1 }); if (h !== null) K.brass(h, t, d, 0.08, { p: -0.3, dark: 0.7 }); K.lead(e[0] + 12, t, d, 0.14, 7000, 10, lastN); lastN = e[0] + 12; if (e[1] >= 2) K.strings(e[0] + 12, t, d, 0.055, { p: 0.35, bright: 1.4 }); }
      engine(b, t, i, 0.12); beat(t, bar, i, 1); roll(b, t, i, 0.095, 2100); if (i !== 0 && LEAN[i]) K.timp(low(b) + (i === 12 ? 7 : 0), t, 0.5 * LEAN[i]); if (bar % 4 === 3 && i >= 8) K.taiko(t, 0.3 + (i - 8) * 0.08);
    },
    fall(bar, i, t) { if (bar === 0 && i === 0) K.doom(t, 1); if (i === 0 && bar % 2 === 0) { held([33, 'M'], t, 2, 0.06, 57, { trem: 12 }); K.sub(33, t, 2 * BAR * DT, 0.13); K.swell(t, 2 * BAR * DT, 0.1); } if (i % 2 === 0) K.timp(33, t, 0.22 + 0.2 * ((bar % 2) * BAR + i) / 32); },
    end(bar, i, t) {
      /* two bars that climb, then D major */
      if (bar < 2) { const b = bar ? [33, 'M'] : [36, 'M'], N = [{ 0: [76, 4], 4: [79, 4], 8: [84, 6], 14: [83, 2] }, { 0: [81, 4], 4: [85, 4], 8: [88, 8] }][bar][i]; if (i === 0) { K.crash(t, 0.9); held(b, t, 1, 0.06, 60); K.pad(near(b, 55), t, BAR * DT, 0.07, 3000, 5200); K.sub(low(b), t, BAR * DT, 0.12); } if (N) { const h = below(N[0], b); K.brass(N[0], t, N[1] * DT, 0.24); if (h !== null) K.horn(h, t, N[1] * DT, 0.11); K.lead(N[0], t, N[1] * DT, 0.15, 6500, 9); } if (i % 4 === 0) K.timp(low(b), t, 0.7); if (bar && i >= 8) K.snare(t, 0.2 + (i - 8) * 0.07); }
      if (bar === 2 && i === 0) { const d = 3 * BAR * DT, D = [38, 'M']; K.crash(t, 1.4); K.kick(t, 1, 0); K.doom(t, 0.5); K.timp(38, t, 1); for (const [k, n] of [50, 57, 62, 66, 69].entries()) K.brass(n, t, d * 0.8, 0.075, { p: (k - 2) * 0.2 }); held(D, t, 2.6, 0.07, 69, { bright: 1.3 }); K.pad([50, 57, 62, 66, 74], t, d * 0.85, 0.07, 5200, 1200); K.choir(near(D, 62), t, d * 0.8, 0.18); K.sub(38, t, d * 0.8, 0.14); K.bell(86, t, 3, 0.2); K.lead(86, t, d * 0.6, 0.14, 6000, 9); }
    },
  };

  /* ---------- the conductor */
  let timer = null, part = null, at = 0, next = 0, want = null, id = null, vol = 0, held0 = false, ends = 0, done = false;
  function go(name, t) { const speed = dtOf(PARTS[name].bpm); if (speed !== DT) { DT = speed; K.tempo(DT, t); } part = name; at = 0; lastN = null; }
  function one(t) {
    /* another part: at the next bar, some at the next beat, with all that is still held let go */
    if (want && want !== part && !(want === 'sea' && part === 'theme') && at % (PARTS[want].now ? 4 : BAR) === 0) { if (PARTS[want].now) K.cut(t); go(want, t); }
    const P = PARTS[part]; if (at >= P.bars * BAR) { if (P.next) { go(P.next, t); if (want === 'theme') want = part; } else if (P.loop !== undefined) at = P.loop * BAR; else { done = true; return; } }
    PLAY[part](at >> 4, at % BAR, t, at); at++;
  }
  function tick() { if (held0 || done || document.hidden || ctx.state !== 'running') { next = 0; return; } const now = ctx.currentTime; if (next < now) next = now + 0.06; while (next < now + 0.18 && !done) { one(next); next += DT; } }
  const fade = (v, s) => { const g = K.fader.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(v, t + s); };
  return {
    get on() { return !!timer; }, get part() { return part; }, get step() { return at; }, get done() { return done; }, fader: K.fader,
    start(out, v) { if (timer) return; clearTimeout(ends); K.fader.disconnect(); K.fader.connect(out); vol = v; K.cut(ctx.currentTime, 0.01); K.ready(Array.from({ length: 28 }, (_, k) => 41 + k), 1); K.ready(Array.from({ length: 12 }, (_, k) => 62 + k), 1.3); fade(v, 0.15); part = null; id = null; next = 0; done = false; held0 = false; timer = setInterval(tick, 40); },
    /* what is happening now. The first call after a start, and a new id, begin the piece anew: with the theme when the level has just begun */
    cue(name, run) { if (!timer) return; want = name; if (run === id && part) return; const again = id !== null; id = run; done = false; const t = Math.max(next, ctx.currentTime + 0.06); if (again) K.cut(ctx.currentTime); go(name === 'sea' ? 'theme' : name, t); next = 0; tick(); },
    volume(v) { if (!timer || v === vol) return; vol = v; if (!held0) fade(v, 0.1); },
    /* paused: what sounds dies away, and it goes on from the start of the bar */
    hold(on) { if (!timer || on === held0) return; held0 = on; if (on) { fade(0, 0.25); at -= at % BAR; } else { K.cut(ctx.currentTime, 0.02); fade(vol, 0.15); } },
    stop(s = 0.9) { if (!timer) return; clearInterval(timer); timer = null; want = part = null; fade(0, s); ends = setTimeout(() => K.fader.disconnect(), s * 1000 + 200); },
    /* parts, one after another ([name, first bar, last bar]), into an OfflineAudioContext, each bar's notes made just before it sounds; tells when each begins */
    async render(out, list) {
      K.fader.connect(out); K.fader.gain.value = 1; const bars = [], marks = []; let t = 0.1; for (const [name, a, b] of list) { marks.push([name, t]); for (let q = a; q < b; q++) { bars.push([name, q, t, q === a]); t += BAR * dtOf(PARTS[name].bpm); } }
      const put = ([name, q, at0, first]) => { if (first) { if (PARTS[name].now && at0 > 1) K.cut(at0); go(name, at0); } for (let i = 0; i < BAR; i++) PLAY[name](q, i, at0 + i * DT, q * BAR + i); };
      put(bars[0]); for (const b of bars.slice(1)) ctx.suspend(b[2] - 0.1).then(() => { put(b); ctx.resume(); }); return { marks, audio: await ctx.startRendering() };
    },
  };
}
