/* Feuervogel 3D: the music of levels 2 to 6 and of the ending. As level 1's (stage-music.js) it follows the flight: bridge.js (B.cue) says what is happening. Each level has a band of its own (STYLE), and it plays
   the level's own tune, as the game has always had it (SONGS), its boss's, and four parts that all levels share in kind but not in sound:
     desert  level 2, 160   hand drums, an oud, a reed pipe, strings in unison over a rolling bass
     night   level 3, 96 up to 160: synthesisers in the dark: a pulse, an electric piano, bells; it gets faster as the night goes on, as the old one did
     forest  level 4, 118   a march: horns, strings, the snare drum, kettledrums, and a deep slow beat under them
     winter  level 5, 128   four on the floor, plucks and bells like ice, a choir; the escape from the gorge has a part of its own (run)
     city    level 6, 164   broken beats, a growling bass, guitars, brass; Goliath has the game's last boss's theme (176), and at its last the tune of level 1 comes back
     victory the campaign won: level 1's theme in the major, first slow, then with all there is
   The parts:
     theme   the level begins: its tune three times, each time with more of the band
     fly     the flight on: the groove, the tune from far away, the groove again, the tune
     hot     a fight for something: strings and drums, the tune's first notes as a signal, then its second half in pieces
     hush    before something, or in the dark: almost nothing
     back    it is won: the whole tune, all of the band
     wing    the Shadow Wing: its four dark notes are the same in every level (level 1's too); from its ninth bar a chase
     boss, last (its last third: the level's own tune over the boss's beat), fall, end (three bars in the major) */
import { createBand } from './band.js'; import { BAR, dtOf, hands, conduct } from './conductor.js';
const ALL = (bpm, o = {}) => ({
  theme: { bars: 24, bpm, next: 'fly' }, fly: { bars: 32, bpm: o.fly || bpm, loop: 0 }, hot: { bars: 16, bpm: o.hot || bpm, loop: 0, min: 4 }, hush: { bars: 8, bpm: o.fly || bpm, loop: 4, min: 2 }, back: { bars: 16, bpm: o.hot || bpm, next: 'fly', again: true },
  wing: { bars: 24, bpm: o.hot || bpm, loop: 8, now: true }, boss: { bars: 32, bpm: o.boss || 168, loop: 0, now: true }, last: { bars: 16, bpm: o.last || o.boss || 168, loop: 0 },
  fall: { bars: 4, bpm: o.boss || 168, loop: 0, now: true }, end: { bars: 6, bpm: o.end || 132, now: true }, ...o.more });
/* the song, the boss's song and how far it is moved into the level's key, the song of the last third and how far */
export const LEVELS = {
  desert: { song: 'desert', boss: 'boss', btr: 0, finale: 'desert', ftr: 0, parts: ALL(160) },
  night: { song: 'night', boss: 'boss', btr: -4, finale: 'night', ftr: 0, parts: ALL(96, { fly: 110, hot: 124, boss: 160, last: 160, end: 104, more: { last: { bars: 16, bpm: 160, loop: 0, now: true } } }) }, /* (now: the dives on the gun are short) */
  forest: { song: 'forest', boss: 'boss', btr: 3, finale: 'forest', ftr: 0, parts: ALL(118, { hot: 126, boss: 160, last: 140, end: 112 }) },
  winter: { song: 'winter', boss: 'boss', btr: -7, finale: 'winter', ftr: 0, parts: ALL(128, { hot: 136, boss: 172, last: 172, end: 120, more: { run: { bars: 16, bpm: 172, loop: 0, now: true } } }) },
  city: { song: 'city', boss: 'final', btr: 0, finale: 'stage', ftr: -2, end: 36, parts: ALL(164, { boss: 176, last: 176, end: 132 }) },
  victory: { song: 'victory', boss: 'boss', btr: 0, finale: 'stage', ftr: 0, parts: { theme: { bars: 16, bpm: 116, next: 'fly' }, fly: { bars: 16, bpm: 150, next: 'end' }, end: { bars: 6, bpm: 104 } } },
};

export function createLevelScore(ctx, name, songs) {
  const L = LEVELS[name], PARTS = L.parts, clock = { dt: dtOf(PARTS.theme.bpm) }, K = createBand(ctx, clock.dt), H = hands(K, clock), { near, low, up, below, tune, beat, roll, plucks, LEAN, engine, drums, held } = H; let lastN = null;
  const song = songs[L.song], boss = songs[L.boss], finale = songs[L.finale], home = song.bars[0], ROOT = 24 + home[0] % 12 + (home[0] % 12 < 9 ? 12 : 0), LEN = song.bars.length;
  const D = q => q * clock.dt, fit = (n, hi) => { while (n > hi) n -= 12; return n; };
  /* the tune's own first four notes: the level's signal */
  const SIGN = []; song.lead.forEach((e, k) => { if (e && SIGN.length < 4) SIGN.push([k, e[0], e[1]]); });
  const sign = (i, t, play, stretch = 1) => { for (const [k, q] of SIGN.entries()) if (q[0] * stretch === i) play(q[1], t, D((k === 3 ? Math.max(6, q[2]) : q[2]) * stretch) * 0.95); };

  /* ---------- the levels' bands.  tune(n, t, d, v, how): how 0: the first time, thin; 1: fuller; 2: with all; far: from far away.  beat, bass, comp (what goes on between): how 0 .. 2 */
  const STYLE = {
    desert: {
      tune(n, t, d, how, b) { if (how === 'far') { K.oud(n, t, 0.2, 0.3); K.oud(n - 12, t + D(1), 0.09, -0.4); return; } if (!how) { K.reed(n, t, d, 0.17); K.oud(n, t, 0.12); return; } K.reed(n + (how > 1 ? 12 : 0), t, d, how > 1 ? 0.12 : 0.15, { p: 0.1 }); K.strings(n, t, d, 0.05, { p: -0.3, bright: 1.3 }); K.strings(n + 12, t, d, 0.04, { p: 0.35, bright: 1.3 }); if (how > 1) K.lead(n, t, d, 0.13, 5200, 9, lastN); },
      beat(t, bar, i, how) { if (i === 0 || i === 8) K.dum(t, 0.8); if (i === 6 || i === 10 && bar % 2) K.dum(t, 0.45); if ({ 2: 1, 6: 1, 12: 1 }[i]) K.tek(t, 0.42); else if (i % 2 || i === 14) K.tek(t, how ? 0.13 : 0.09, -0.35); if (bar % 4 === 3 && i > 11) K.tek(t, 0.2 + (i - 11) * 0.08, 0.4);
        if (how) { if (i % 4 === 0) K.kick(t, how > 1 ? 0.95 : 0.8); if (i === 4 || i === 12) K.clap(t, 0.5 + 0.15 * how); if (i % 4 === 2) K.hat(t, 0.2, true); } },
      bass(b, t, i, how) { const q = { 0: 0, 3: 12, 6: 0, 8: 0, 11: 12, 14: 1 }[i]; if (q !== undefined) K.bass(low(b) + (low(b) < 34 ? 12 : 0) + (q === 1 ? 0 : q), t, D(1.8), 0.13, how > 1 ? 1800 : 1200); if (i === 0) K.sub(low(b), t, D(6), 0.09); },
      /* the oud's figure: the chord, with the note above its root leaning on it */
      comp(b, n, t, how, i) { const V = near(b, 52), P = [V[0], b[0] + 13, V[1], V[2], V[1], V[0] + 12, V[2], V[1]]; if (i % 2 === 0) K.oud(i === 2 ? V[0] + 1 : P[i >> 1], t, (i % 6 ? 0.09 : 0.15) * (how === 2 ? 0.8 : 1), i % 4 ? 0.4 : -0.4); else if (i === 7 || i === 15) K.oud(V[2], t, 0.07, 0.2); },
      hit(n, t, d, v) { K.brass(n, t, d, v, { dark: 0.8 }); K.reed(n + 12, t, d, v * 0.6); }, bossTune(n, t, d) { K.reed(n, t, d, 0.13, { p: 0.15 }); }, pad: [0.05, 1500],
    },
    night: {
      tune(n, t, d, how) { if (how === 'far') { K.bell(n + 12, t, d, 0.09); return; } if (!how) { K.ep(n, t, d, 0.24); K.bell(n + 12, t, d, 0.05); return; } K.lead(n + (how > 1 ? 12 : 0), t, d, 0.17, how > 1 ? 5200 : 3000, 9, lastN); K.ep(n, t, d, 0.12, -0.2); if (how > 1) K.lead(n, t, d, 0.08, 2600, 14); },
      beat(t, bar, i, how) { if (i === 0 || i === 8 || i === 6 && bar % 2 || how > 1 && i % 4 === 0) K.kick(t, 0.85); if (how && (i === 4 || i === 12)) { K.snare(t, 0.6); K.clap(t, 0.6); } if (i % 2 === 0) K.hat(t, i % 4 ? 0.13 : 0.07); else if (how > 1) K.hat(t, 0.06); if (how && bar % 8 === 7 && i > 9 && i % 2 === 0) K.taiko(t, 0.3 + (i - 9) * 0.07); },
      bass(b, t, i, how) { K.bass(low(b) + (i % 4 === 3 ? 24 : 12), t, D(0.85), i % 4 ? 0.1 : 0.14, 700 + 400 * how + 300 * Math.sin(i / 16 * 6.283)); if (i === 0) K.sub(low(b), t, D(15), 0.08); },
      comp(b, n, t, how, i) { const V = near(b, 57), P = [V[0], V[1], V[2], V[0] + 12, V[2], V[1]]; if (i % 2 === 0 || how > 1) K.pluck(P[(how > 1 ? n : n >> 1) % 6] + 12, t, 0.055, 1600 + 900 * how, i % 4 < 2 ? -0.5 : 0.5); if (i === 10 && !how) K.bell(V[2] + 24, t, 0.4, 0.03); },
      hit(n, t, d, v) { K.lead(n, t, d, v, 2600, 14); K.brass(n, t, d, v * 0.5, { dark: 0.5 }); }, bossTune(n, t, d) { K.lead(n, t, d, 0.13, 4200, 10, lastN); }, pad: [0.09, 1100],
    },
    forest: {
      tune(n, t, d, how, b, l) { if (how === 'far') { K.horn(n, t, d, 0.13, 0.5); return; } const h = below(n, b); if (!how) { K.horn(n, t, d, 0.27); return; } K.brass(n, t, d, 0.17, { dark: 0.8, p: 0.12, far: 0.5 }); K.horn(n - 12, t, d, 0.13); if (h !== null && l > 2) K.horn(h, t, d, 0.12, 0.3); K.strings(n + 12, t, d, 0.045 + 0.015 * how, { p: 0.3, bright: 1.3 }); if (how > 1) K.lead(n + 12, t, d, 0.1, 6000, 9, lastN); },
      beat(t, bar, i, how) { if (i % 4 === 0 || i === 14 || bar % 2 && i > 11) K.snare(t, (i % 8 === 4 ? 0.55 : 0.2) + (bar % 2 && i > 11 ? (i - 11) * 0.06 : 0)); if (i === 3 || i === 7) K.snare(t, 0.1); if (i === 0 || i === 8) K.timp(ROOT + (i ? -5 : 0), t, 0.4 + 0.1 * how); if (how) { if (i === 0 || i === 10 || i === 6 && how > 1) K.kick(t, 0.9); if (i === 8) K.clap(t, 0.8); K.hat(t, i % 2 ? 0.05 : i % 4 ? 0.13 : 0.08); } },
      bass(b, t, i, how) { if (i === 0) K.sub(low(b), t, D(15), 0.12); if (how ? i % 2 === 0 : i % 4 === 0) K.bass(low(b) + (i === 8 ? 19 : 12), t, D(how ? 1.6 : 2.8), 0.1, 900 + 400 * how); },
      comp(b, n, t, how, i) { engine(b, t, i, 0.07 + 0.03 * how, how > 0, how > 1 ? 1 : 2); },
      hit(n, t, d, v) { K.brass(n, t, d, v, { dark: 0.8 }); K.horn(n - 12, t, d, v); }, bossTune(n, t, d) { K.horn(n - 12, t, d, 0.17); }, pad: [0.05, 1200],
    },
    winter: {
      tune(n, t, d, how, b, l) { if (how === 'far') { K.bell(n + 12, t, d, 0.13); return; } K.bell(n + 12, t, d, how ? 0.1 : 0.2); if (!how) { K.ep(n, t, d, 0.1); return; } K.lead(n + (how > 1 ? 12 : 0), t, d, 0.17, 5200 + 1500 * how, 11, lastN); if (how > 1) { const h = below(n + 12, b); K.lead(n, t, d, 0.08, 4200, 7); if (h !== null && l > 3) K.lead(h, t, d, 0.08, 4600, 12); } },
      beat(t, bar, i, how) { if (!how) { if (i === 0 || i === 8) K.kick(t, 0.55); if (i % 4 === 2) K.hat(t, 0.1); return; } beat(t, bar, i, 0.8 + 0.1 * how); if (how > 1 && i % 8 === 7) K.kick(t, 0.35, 0); },
      bass(b, t, i, how) { if (how) roll(b, t, i, 0.1, 1300 + 500 * how); else if (i === 0) K.sub(low(b), t, D(15), 0.12); },
      comp(b, n, t, how, i) { plucks(b, n, t, how > 1 ? 0.09 : 0.11, 2600 + 1200 * how); if (i === 0 && how) K.bell(near(b, 81)[(n >> 4) % 3], t, 0.5, 0.05); },
      hit(n, t, d, v) { K.brass(n, t, d, v, { dark: 0.7 }); K.bell(n + 12, t, d, v * 0.7); }, bossTune(n, t, d) { K.bell(n + 12, t, d, 0.15); K.lead(n + 12, t, d, 0.09, 6500, 11, lastN); }, pad: [0.1, 1900],
    },
    city: {
      tune(n, t, d, how, b, l) { if (how === 'far') { K.ep(n, t, d, 0.17); return; } K.lead(n, t, d, how ? 0.14 : 0.19, 4600 + 900 * how, 9, lastN); if (how) { K.brass(n, t, d, 0.13, { p: 0.15 }); const h = below(n, b); if (h !== null && l > 2) K.brass(h, t, d, 0.07, { p: -0.3, dark: 0.7 }); } if (how > 1) K.lead(fit(n + 12, 91), t, d, 0.1, 7200, 11); },
      /* the broken beat */
      beat(t, bar, i, how) { if (i === 0 || i === 10 || bar % 2 && i === 2 || bar % 4 === 3 && i === 7) K.kick(t, 0.95, i ? 0.6 : 1); if (i === 4 || i === 12) { K.snare(t, 0.85); if (how) K.clap(t, 0.45); } if (i === 7 || i === 9 || i === 15 && bar % 2) K.snare(t, 0.16); if (bar % 8 === 7 && i > 12) K.snare(t, 0.3 + (i - 12) * 0.13); K.hat(t, i % 2 ? 0.06 : 0.14, how > 1 && i % 8 === 6); },
      bass(b, t, i, how) { const q = { 0: 6, 7: 3, 10: 6 }[i]; if (q) K.reese(low(b) + (low(b) < 33 ? 12 : 0) + (i === 7 ? 12 : 0), t, D(q) * 0.95, 0.12, how > 1 ? 1.5 / D(2) : 0.75 / D(2)); if (i === 0) K.sub(low(b) + (low(b) < 28 ? 12 : 0), t, D(9), 0.08); },
      comp(b, n, t, how, i) { if (how) { const long = how > 1 && i === 0; if (long) K.guitar(low(b) + 12, t, D(5), 0.12); else if (i > (how > 1 ? 5 : -1) && [0, 2, 3, 6, 8, 10, 11, 14].includes(i)) K.guitar(low(b) + 12, t, D(0.9), 0.11, true); } if (how < 2 && (i % 3 === 0 || i === 14)) K.pluck(near(b, 62)[(n >> 1) % 3] + 12, t, 0.06, 3000, i % 2 ? 0.5 : -0.5); },
      hit(n, t, d, v) { K.brass(n, t, d, v, { dark: 0.9 }); K.guitar(fit(n, 52), t, d, v * 0.6); }, bossTune(n, t, d) { K.lead(n, t, d, 0.12, 6200, 10, lastN); }, pad: [0.05, 1600],
    },
  };
  STYLE.victory = STYLE.forest; const S = STYLE[name];
  const say = (e, t, how, b) => { if (!e) return; S.tune(e[0], t, D(e[1]) * 0.96, how, b, e[1]); lastN = e[0] + (how === 2 && (name === 'winter' || name === 'night') ? 12 : 0); };
  const cloud = (b, t, k = 1, bright = 1) => K.pad(near(b, 55), t, D(BAR), S.pad[0] * k, S.pad[1] * bright, S.pad[1] * bright * 1.6);
  const chordAt = (s, bar) => s.bars[bar % s.bars.length];

  const PLAY = {
    theme(bar, i, t, n) {
      const how = Math.min(2, bar >> 3), b = chordAt(song, bar);
      if (i === 0) { cloud(b, t, 1, 1 + 0.6 * how); if (bar % 8 === 0) K.crash(t, 0.5 + 0.35 * how); if (bar % 8 === 6) (how ? K.swell(t, D(2 * BAR), 0.1) : K.riser(t, D(2 * BAR))); if (how === 2) held(b, t, 1, 0.03, 67); }
      say(tune(song, bar, i), t, how, b); if (bar === 7 && i >= 12) return; if (bar >= 2) S.beat(t, bar, i, how); S.bass(b, t, i, how); if (bar >= 4) S.comp(b, n, t, how, i);
    },
    fly(bar, i, t, n) {
      const k = bar >> 3, b = chordAt(song, bar), how = k === 3 ? 1 : k === 0 && bar < 4 ? 0 : 1;
      if (i === 0) { cloud(b, t, 0.9, 0.8 + 0.25 * k); if (bar % 16 === 0) K.crash(t, 0.45); if (bar === 14 || bar === 30) K.riser(t, D(2 * BAR)); if (k === 2) held(b, t, 1, 0.032, 60 + (bar % 4) * 2); }
      if (k === 1) say(tune(song, bar, i), t, 'far', b); if (k === 3) say(tune(song, bar, i), t, 1, b); S.beat(t, bar, i, how); S.bass(b, t, i, how); S.comp(b, n, t, k === 2 ? 1 : 0, i);
    },
    hot(bar, i, t, n) {
      const hot = bar >= 8, b = hot ? chordAt(song, bar) : bar % 4 < 3 ? home : chordAt(song, 1), e = hot && bar % 4 !== 3 ? tune(song, (LEN >> 1) + bar % (LEN >> 1), i) : null, c = hot ? chordAt(song, (LEN >> 1) + bar % (LEN >> 1)) : b;
      if (i === 0) { if (bar % 8 === 0) K.crash(t, 0.9); held(c, t, 1, 0.038, 55, hot ? {} : { trem: 11 }); K.sub(low(c), t, D(BAR), 0.08); if (bar % 8 === 6) K.swell(t, D(2 * BAR), 0.12); }
      if (!hot && bar % 4 < 2) { if (bar % 2 === 0) sign(i, t, (q, w, d) => S.hit(fit(q, 72), w, d, 0.16)); else if (i === 0 || i === 3 || i === 6) for (const m of near(b, 45)) K.brass(m, t, D(i === 6 ? 4 : 1.5), 0.06, { dark: 0.8 }); }
      if (e) S.hit(e[0], t, D(e[1]) * 0.92, 0.14); engine(c, t, i, 0.14, hot); drums(t, bar, i, 0.6); S.beat(t, bar, i, hot ? 2 : 1); S.bass(c, t, i, 1); if (hot) S.comp(c, n, t, 1, i);
    },
    hush(bar, i, t, n) {
      if (bar === 0 && i === 0) K.crash(t, 0.35); if (i === 0 && bar % 2 === 0) { held([ROOT, home[1]], t, 2, 0.05, 40, { trem: 7, bright: 0.7 }); K.sub(ROOT, t, D(2 * BAR), 0.1); } if (i === 0 || i === 6) K.timp(ROOT, t, (i ? 0.22 : 0.4) + bar * 0.03);
      if (bar >= 2 && i % 8 === 0) K.taiko(t, 0.12 + 0.04 * bar); if (bar % 4 === 2) { sign(i, t, (q, w, d) => S.tune(q, w, d, 'far', home, 4)); } if (bar % 4 === 0 && i === 8) S.tune(fit(near(home, 67)[2], 80), t, D(8), 'far', home, 4); if (bar >= 4 && i % 4 === 2) K.pluck(near(home, 57)[(n >> 2) % 3], t, 0.05, 900, i % 8 < 4 ? -0.5 : 0.5);
    },
    back(bar, i, t, n) {
      const b = chordAt(song, bar); if (i === 0) { cloud(b, t, 0.8, 2); held(b, t, 1, 0.04, 69); if (bar % 8 === 0) { K.crash(t, bar ? 0.8 : 1.2); K.timp(ROOT, t, 1); } if (bar % 8 === 6) K.swell(t, D(2 * BAR), 0.1); if (bar >= 8) K.choir(near(b, 57), t, D(BAR), 0.1); }
      const e = tune(song, bar, i); say(e, t, 2, b); if (e && e[1] >= 4) K.strings(e[0] + 12, t, D(e[1]), 0.05, { p: 0.3, bright: 1.4 }); S.beat(t, bar, i, 2); S.bass(b, t, i, 2); S.comp(b, n, t, 2, i);
    },
    /* level 1's Shadow Wing in this level's key, over this level's drums */
    wing(bar, i, t, n) {
      const chase = bar >= 8, q = [0, 0, 1, 0, -4, 0, 1, -5][bar % 8], b = [ROOT + q, [1, -4, -5].includes(q) ? 'M' : 'm'], X = ROOT; if (bar === 0 && i === 0) K.doom(t, 1);
      if (i === 0 && bar % 2 === 0) { held([ROOT, 'm'], t, 2, chase ? 0.035 : 0.06, 38, { trem: 9, bright: 0.6 }); K.sub(ROOT, t, D(2 * BAR), 0.14); } if (i === 0 && bar >= 2) K.choir(near(b, 57), t, D(BAR), 0.11); if (bar === 6 && i === 0) K.swell(t, D(2 * BAR), 0.16);
      const N = { 0: [19, 4], 4: [24, 4], 8: [27, 4], 12: [30, 12] }[i]; if (N && (chase ? bar % 4 === 0 : bar === 3 || bar === 5)) K.horn(X + N[0] - (chase ? 0 : 12), t, D(N[1]), chase ? 0.29 : 0.32);
      if (!chase) { if (i === 0 || i === 3) K.timp(ROOT, t, i ? 0.35 : 0.65); return; } if (bar === 8 && i === 0) K.crash(t, 1); engine(b, t, i, 0.13, bar >= 16); drums(t, bar, i, 0.7); S.beat(t, bar, i, bar >= 16 ? 2 : 1); S.bass(b, t, i, 1);
    },
    boss(bar, i, t, n) {
      const k = bar >> 3, tr = L.btr + (k === 3 ? 2 : 0), b = up(chordAt(boss, bar), tr), e = tune(boss, bar, i, tr), soft = k === 2;
      if (i === 0) { if (bar % 8 === 0) K.crash(t, k ? 1 : 1.4); if (bar === 0) K.doom(t, 0.9); held(b, t, 1, soft ? 0.035 : 0.042, 62); if (k) K.choir(near(b, 57), t, D(BAR), 0.12); if (bar % 8 === 6) K.swell(t, D(2 * BAR), 0.14); }
      if (e) { const d = D(e[1]) * 0.94, m = fit(e[0], 84), h = below(m, b); if (soft) { S.tune(m, t, d, 0, b, e[1]); K.horn(m - 12, t, d, 0.16); } else { K.brass(m, t, d, 0.15, { p: 0.1 }); if (h !== null) K.brass(h, t, d, 0.07, { p: -0.3, dark: 0.7 }); if (k) S.bossTune(m, t, d); if (k === 3 && e[1] >= 2) K.strings(m + 12, t, d, 0.05, { p: 0.35, bright: 1.4 }); } lastN = m; }
      engine(b, t, i, soft ? 0.08 : 0.13); if (i === 0 || LEAN[i] && !soft) K.timp(low(b) + (i === 12 ? 7 : 0), t, 0.6 * (LEAN[i] || 1)); if (soft && bar % 8 < 6) { drums(t, bar, i, 0.6); if (i % 2 === 0) S.comp(b, n, t, 0, i); return; }
      S.beat(t, bar, i, 2); S.bass(b, t, i, k ? 2 : 1); if (k !== 1) S.comp(b, n, t, 1, i); if (bar % 4 === 3 && i >= 8) K.taiko(t, 0.3 + (i - 8) * 0.08);
    },
    last(bar, i, t, n) {
      const tr = L.ftr + (bar >= 8 && finale.bars.length === 8 ? 2 : 0), b = up(chordAt(finale, bar), tr), e = tune(finale, bar, i, tr);
      if (i === 0) { if (bar % 4 === 0) K.crash(t, bar ? 0.7 : 1.4); K.choir(near(b, 60), t, D(BAR), 0.16); K.timp(low(b), t, 0.9); held(b, t, 1, 0.035, 67); if (bar % 8 === 6) K.swell(t, D(2 * BAR), 0.14); }
      if (e) { const d = D(e[1]) * 0.95, m = fit(e[0], 84), h = below(m, b); K.brass(m, t, d, 0.16, { p: 0.1 }); if (h !== null) K.brass(h, t, d, 0.075, { p: -0.3, dark: 0.7 }); K.lead(fit(m + 12, 93), t, d, 0.12, 7000, 10, lastN); lastN = fit(m + 12, 93); S.bossTune(m, t, d); }
      engine(b, t, i, 0.1); S.beat(t, bar, i, 2); S.bass(b, t, i, 2); S.comp(b, n, t, 2, i); if (bar % 4 === 3 && i >= 8) K.taiko(t, 0.3 + (i - 8) * 0.08);
    },
    /* level 5: out through the ice with the mountain behind: the bass runs, the tune twice as slow over it */
    run(bar, i, t, n) {
      const b = chordAt(song, bar >> 1), e = i % 2 === 0 ? tune(song, 0, (bar * BAR + i) >> 1) : null; if (i === 0) { if (bar % 8 === 0) K.crash(t, 1.1); held(b, t, 1, 0.045, 62); K.choir(near(b, 57), t, D(BAR), 0.13); if (bar % 8 === 6) K.riser(t, D(2 * BAR)); }
      if (e) { const d = D(e[1] * 2) * 0.95; K.brass(e[0], t, d, 0.17, { p: 0.1 }); K.lead(e[0] + 12, t, d, 0.14, 7000, 11, lastN); lastN = e[0] + 12; K.horn(e[0] - 12, t, d, 0.13); } engine(b, t, i, 0.15); drums(t, bar, i, 0.7); S.beat(t, bar, i, 2); S.bass(b, t, i, 2); if (LEAN[i]) K.timp(low(b), t, 0.5 * LEAN[i]);
    },
    fall(bar, i, t) { const V = (L.end || ROOT) - 5; if (bar === 0 && i === 0) K.doom(t, 1); if (i === 0 && bar % 2 === 0) { held([V, 'M'], t, 2, 0.06, 57, { trem: 12 }); K.sub(V, t, D(2 * BAR), 0.13); K.swell(t, D(2 * BAR), 0.1); } if (i % 2 === 0) K.timp(V, t, 0.22 + 0.2 * ((bar % 2) * BAR + i) / 32); },
    /* two bars that climb, then the major */
    end(bar, i, t) {
      const r = L.end || ROOT, o = r - 38, M = [r, 'M'];
      if (bar < 2) { const b = bar ? [r - 5, 'M'] : [r - 2, 'M'], N = [{ 0: [76, 4], 4: [79, 4], 8: [84, 6], 14: [83, 2] }, { 0: [81, 4], 4: [85, 4], 8: [88, 8] }][bar][i]; if (i === 0) { K.crash(t, 0.9); held(b, t, 1, 0.06, 60); cloud(b, t, 1, 2); K.sub(low(b), t, D(BAR), 0.12); } if (N) { const m = N[0] + o - (o > 2 ? 12 : 0), h = below(m, b); K.brass(m, t, D(N[1]), 0.22); if (h !== null) K.horn(h, t, D(N[1]), 0.11); S.bossTune(m, t, D(N[1])); } if (i % 4 === 0) K.timp(low(b), t, 0.7); if (bar && i >= 8) K.snare(t, 0.2 + (i - 8) * 0.07); }
      if (bar === 2 && i === 0) { const d = D(3 * BAR); K.crash(t, 1.4); K.kick(t, 1, 0); K.doom(t, 0.5); K.timp(r, t, 1); for (const [k, q] of [12, 19, 24, 28, 31].entries()) K.brass(r + q, t, d * 0.8, 0.07, { p: (k - 2) * 0.2 }); held(M, t, 2.6, 0.07, 69, { bright: 1.3 }); K.pad([12, 19, 24, 28, 36].map(q => r + q), t, d * 0.85, 0.07, 5200, 1200); K.choir(near(M, 62), t, d * 0.8, 0.17); K.sub(r, t, d * 0.8, 0.14); K.bell(r + 48, t, 3, 0.18); S.bossTune(fit(r + 36, 84), t, d * 0.55); }
    },
  };
  if (name === 'victory') { const how = (h, tr) => (bar, i, t, n) => { const b = up(chordAt(song, bar), tr), e = tune(song, bar, i, tr - 12); if (i === 0) { K.pad(near(b, 55), t, D(BAR), 0.06, 1500 + 1500 * h, 3000 + 2000 * h); held(b, t, 1, 0.035 + 0.01 * h, 62 + 5 * h); if (bar % 8 === 0) K.crash(t, 0.6 + 0.3 * h); if (h) K.choir(near(b, 57), t, D(BAR), 0.1); if (bar === 14) K.swell(t, D(2 * BAR), 0.13); }
      if (e) S.tune(fit(e[0], 86), t, D(e[1]) * 0.96, h * 2, b, e[1]); if (h || bar >= 4) S.beat(t, bar, i, h * 2); if (h) roll(b, t, i, 0.1, 2300); else S.bass(b, t, i, 0); S.comp(b, n, t, h, i); }; PLAY.theme = how(0, 0); PLAY.fly = how(1, 2); }

  return conduct(ctx, K, clock, PARTS, PLAY, { fly: 'fly', through: name === 'victory', after: { hot: 'back', wing: 'back' }, fresh() { lastN = null; } });
}
