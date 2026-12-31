/* Three.js demo: the title screen's music. Level 1's theme (its melody and its chords, read from the game: bridge.js, B.tune) in a modern arrangement: 120 beats a minute, wide
   detuned pads and a rolling bass that duck under a deep kick, plucks with an echo, a big room. All of it synthesised as it plays, like the game's own music; no recordings.
     opening  8 bars   the theme's first phrase at half speed, on bells, over the pads
     verse   16        the whole theme, on a soft lead; the beat comes in, the filters open, a riser at the end
     full    16        the whole theme again an octave up, in harmony, with everything
     break    8        the second phrase at half speed; its last chord (A major) leads back to the verse
   and round from the verse. createTitleMusic(ctx, tune).start(out) / .stop(seconds); render() is for writing it to a file. The instruments are band.js's, shared with the level's score (stage-music.js) */
import { createBand } from './band.js';
const BPM = 120, DT = 60 / BPM / 4, BAR = 16;
const PARTS = [['open', 8], ['verse', 16], ['full', 16], ['break', 8]], LOOP_TO = 8, BARS = PARTS.reduce((a, p) => a + p[1], 0);
export const TITLE_SECONDS = BARS * BAR * DT;

export function createTitleMusic(ctx, tune) {
  /* the theme's notes by their step: [note, steps]; its chords, coloured: sevenths and ninths */
  const notes = tune.lead, bars = tune.bars;
  const colour = ([r, k]) => k === 'm' ? [0, 3, 7, r % 12 === 9 ? 10 : 14] : r % 12 === 9 ? [0, 4, 7, 10] : r % 12 === 0 ? [0, 4, 7, 14] : [0, 4, 7, 11];
  /* a chord's notes laid out close together in the middle of the keyboard, so that one runs into the next */
  const voicing = b => colour(b).map(q => { let n = b[0] + q; while (n < 55) n += 12; while (n > 66) n -= 12; return n; }).sort((a, b) => a - b);
  const below = (n, b) => { for (let k = n - 3; k > n - 10; k--) if (colour(b).slice(0, 3).some(q => (k - b[0] - q) % 12 === 0)) return k; return null; };

  const { pad, bell, lead, pluck, bass, sub, kick, clap, hat, crash, snare, riser, fader } = createBand(ctx, DT); let lastN = null;

  /* ---------- one step (a sixteenth) of the piece at time t */
  function step(n, t) {
    let bar = Math.floor(n / BAR), i = n % BAR, k = 0; while (bar >= PARTS[k][1]) bar -= PARTS[k++][1];
    const [part, len] = PARTS[k], slow = part === 'open' || part === 'break', B = slow ? bars[(bar >> 1) + (part === 'break' ? 4 : 0)] : bars[bar], V = voicing(B), low = B[0] + (B[0] > 40 ? -12 : 0), first = !slow || bar % 2 === 0, u = bar / len;
    if (i === 0 && first) { const d = BAR * DT * (slow ? 2 : 1); if (part === 'full') pad(V.concat(V[0] + 12), t, d, 0.085, 3800, 6500); else pad(V, t, d, slow ? 0.1 : 0.085, slow ? 900 : 1100 + 2400 * u, slow ? 2800 : 1500 + 2400 * u); if (slow || bar < 4) sub(low, t, d, 0.1); }
    /* the melody */
    if (slow) { const at = (part === 'break' ? 64 : 0) + ((bar * BAR + i) >> 1), e = i % 2 === 0 && notes[at]; if (e) { bell(e[0] + 12, t, e[1] * 2 * DT, 0.24); if (e[1] >= 4) bell(e[0], t, e[1] * 2 * DT, 0.1); } }
    else { const e = notes[bar * BAR + i]; if (e) { const d = e[1] * DT * 0.96; if (part === 'verse') lead(e[0], t, d, 0.2, 2800 + 2600 * u, 7, lastN); else { const h = below(e[0] + 12, B); lead(e[0] + 12, t, d, 0.2, 7500, 10, lastN); if (h !== null && e[1] >= 4) lead(h, t, d, 0.1, 5000, 12); bell(e[0] + 12, t, d, 0.08); } lastN = e[0] + (part === 'full' ? 12 : 0); } }
    /* the plucks: the chord, broken, in groups of three against the four of the beat */
    const deep = part === 'open' ? bar >= 2 : true; if (deep && !(part === 'full' && i % 4 === 0)) { const P = [V[0], V[2], V[3], V[1] + 12, V[3], V[2]], q = n % 3 === 0; if (part === 'full' || q || i % 4 === 2) pluck(P[n % 6] + 12, t, (q ? 0.13 : 0.075) * (slow ? 0.8 : 1), part === 'open' ? 1400 + 2600 * u : part === 'break' ? 4500 - 2200 * u : 2800 + 4200 * (part === 'full' ? 1 : u), n % 2 ? 0.45 : -0.45); }
    /* the bass: from the verse's fifth bar in eighths between the beats, then rolling in sixteenths */
    if (part === 'verse' && bar >= 4 && i % 4 === 2) bass(low + 12, t, DT * 1.8, 0.13, 1100 + 1300 * u); if (part === 'verse' && bar >= 4 && i % 4 === 0) sub(low, t + 0.05, DT * 2.4, 0.1);
    if (part === 'full' && i % 4) bass(low + (i % 8 === 7 ? 24 : 12), t, DT * 0.9, i % 4 === 2 ? 0.14 : 0.11, i % 4 === 2 ? 2600 : 1900); if (part === 'full' && i % 4 === 2) sub(low, t, DT * 1.9, 0.09);
    /* the drums */
    const roll = part === 'verse' && bar >= 14, gap = part === 'verse' && bar === 15 && i >= 12; /* (a breath before it all comes in) */
    if ((part === 'verse' && bar >= 4 && !gap || part === 'full') && i % 4 === 0) kick(t, part === 'full' ? 1 : 0.85);
    if (part === 'full' && bar % 4 === 3 && i === 14) kick(t - 0.0001, 0.6);
    if ((part === 'full' || part === 'verse' && bar >= 8 && !roll) && (i === 4 || i === 12)) clap(t, part === 'full' ? 1 : 0.7);
    if ((part === 'full' || part === 'verse' && bar >= 6) && !gap) { if (i % 4 === 2) hat(t, 0.34, true); else hat(t, (i % 2 ? 0.12 : 0.18) * (part === 'full' ? 1 : 0.7)); }
    if (roll && !gap && (bar === 15 || i % 2 === 0)) snare(t, 0.2 + 0.6 * ((bar - 14) * BAR + i) / 28); if (part === 'full' && bar % 8 === 7 && i >= 10) snare(t, 0.3 + (i - 10) * 0.09);
    if (i === 0 && bar === 0 && part === 'full') crash(t, 1.2); if (i === 0 && (bar === 8 && part === 'full' || bar === 0 && part === 'break')) crash(t, 0.8);
    if (i === 0 && part === 'verse' && bar === 12) riser(t, 4 * BAR * DT); if (i === 0 && slow && bar === 6) riser(t, 2 * BAR * DT);
  }

  let timer = null, next = 0, at = 0, vol = 0, ends = 0;
  function tick() { if (document.hidden || ctx.state !== 'running') { next = 0; return; } const now = ctx.currentTime; if (next < now) next = now + 0.06; while (next < now + 0.18) { step(at, next); next += DT; if (++at >= BARS * BAR) at = LOOP_TO * BAR; } }
  return {
    get on() { return !!timer; }, get step() { return at; }, fader,
    /* out: where to; v: how loud (the game's music setting) */
    start(out, v) { if (timer) return; clearTimeout(ends); fader.disconnect(); fader.connect(out); const t = ctx.currentTime; vol = v; fader.gain.cancelScheduledValues(t); fader.gain.setValueAtTime(0, t); fader.gain.linearRampToValueAtTime(v, t + 0.4); at = 0; next = 0; lastN = null; timer = setInterval(tick, 40); tick(); },
    volume(v) { if (!timer || v === vol) return; vol = v; const t = ctx.currentTime; fader.gain.cancelScheduledValues(t); fader.gain.setTargetAtTime(v, t, 0.05); },
    stop(s = 0.9) { if (!timer) return; clearInterval(timer); timer = null; const t = ctx.currentTime; fader.gain.cancelScheduledValues(t); fader.gain.setValueAtTime(fader.gain.value, t); fader.gain.linearRampToValueAtTime(0, t + s); ends = setTimeout(() => fader.disconnect(), s * 1000 + 200); },
    /* bars a to b into an OfflineAudioContext, each bar's notes made just before it sounds */
    render(out, a = 0, b = BARS) { fader.connect(out); fader.gain.value = 1; const put = q => { for (let n = 0; n < BAR; n++) step((a + q) * BAR + n, 0.1 + (q * BAR + n) * DT); }; put(0); for (let q = 1; q < b - a; q++) ctx.suspend(q * BAR * DT - 0.1).then(() => { put(q); ctx.resume(); }); return ctx.startRendering(); },
  };
}
