/* Three.js demo: the title screen's music. Level 1's theme (its melody and its chords, read from the game: bridge.js, B.tune) in a modern arrangement: 120 beats a minute, wide
   detuned pads and a rolling bass that duck under a deep kick, plucks with an echo, a big room. All of it synthesised as it plays, like the game's own music; no recordings.
     opening  8 bars   the theme's first phrase at half speed, on bells, over the pads
     verse   16        the whole theme, on a soft lead; the beat comes in, the filters open, a riser at the end
     full    16        the whole theme again an octave up, in harmony, with everything
     break    8        the second phrase at half speed; its last chord (A major) leads back to the verse
   and round from the verse. createTitleMusic(ctx, tune).start(out) / .stop(seconds); render() is for writing it to a file. */
const BPM = 120, DT = 60 / BPM / 4, BAR = 16;
const PARTS = [['open', 8], ['verse', 16], ['full', 16], ['break', 8]], LOOP_TO = 8, BARS = PARTS.reduce((a, p) => a + p[1], 0);
export const TITLE_SECONDS = BARS * BAR * DT;
const hz = n => 440 * 2 ** ((n - 69) / 12), rnd = (a, b) => a + Math.random() * (b - a);

export function createTitleMusic(ctx, tune) {
  /* the theme's notes by their step: [note, steps]; its chords, coloured: sevenths and ninths */
  const notes = tune.lead, bars = tune.bars;
  const colour = ([r, k]) => k === 'm' ? [0, 3, 7, r % 12 === 9 ? 10 : 14] : r % 12 === 9 ? [0, 4, 7, 10] : r % 12 === 0 ? [0, 4, 7, 14] : [0, 4, 7, 11];
  /* a chord's notes laid out close together in the middle of the keyboard, so that one runs into the next */
  const voicing = b => colour(b).map(q => { let n = b[0] + q; while (n < 55) n += 12; while (n > 66) n -= 12; return n; }).sort((a, b) => a - b);
  const below = (n, b) => { for (let k = n - 3; k > n - 10; k--) if (colour(b).slice(0, 3).some(q => (k - b[0] - q) % 12 === 0)) return k; return null; };

  /* ---------- the mixing desk */
  const G = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const filter = (type, f, q, to) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; x.connect(to); return x; };
  const pan = (p, to) => { if (!ctx.createStereoPanner) return to; const x = ctx.createStereoPanner(); x.pan.value = p; x.connect(to); return x; };
  const fader = G(0), glue = ctx.createDynamicsCompressor(); glue.threshold.value = -16; glue.ratio.value = 3; glue.attack.value = 0.012; glue.release.value = 0.18; glue.connect(fader);
  const mix = G(0.62, glue), drums = G(1, mix), pump = G(1, mix); /* (pump: all but the drums; every kick pushes it down) */
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  /* the room: noise that dies away, a little different on each side */
  const room = ctx.createConvolver(); { const n = Math.floor(ctx.sampleRate * 2.4), b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const u = i / n; lp += (Math.random() * 2 - 1 - lp) * (0.75 - 0.6 * u); d[i] = lp * (1 - u) ** 3.2 * Math.min(1, i / 500); } } room.buffer = b; }
  const wet = G(0.5, pump), verb = G(1); verb.connect(filter('highpass', 220, 0.5, room)); room.connect(wet);
  /* the echo: a dotted eighth, from side to side */
  const echo = G(1); { const a = ctx.createDelay(1), b = ctx.createDelay(1), fb = G(0.42); a.delayTime.value = b.delayTime.value = DT * 3; echo.connect(filter('highpass', 350, 0.5, a)); a.connect(b); b.connect(fb); fb.connect(a); a.connect(pan(-0.65, G(0.32, pump))); b.connect(pan(0.65, G(0.28, pump))); b.connect(G(0.2, verb)); }

  /* ---------- the instruments (n: the note, t: when, d: how long, v: how loud) */
  const osc = (type, f, det, t, end, to) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = det; o.connect(to); o.start(t); o.stop(end); return o; };
  const shape = (g, t, v, att, d, rel) => { g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + att); g.gain.setValueAtTime(v, t + Math.max(att, d)); g.gain.linearRampToValueAtTime(0, t + Math.max(att, d) + rel); };
  const hiss = (t, d, v, type, f, q, to, att = 0.001) => { const s = ctx.createBufferSource(), g = G(0, to); s.buffer = noise; s.loop = true; const x = filter(type, f, q, g); s.connect(x); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.start(t, Math.random()); s.stop(t + d + 0.02); return x; };
  function pad(chord, t, d, v, f0, f1) {
    const g = G(0, pump); g.connect(G(0.45, verb)); shape(g, t, v, 0.25, d - 0.05, 0.45); const x = filter('lowpass', f0, 0.9, g); x.frequency.setValueAtTime(f0, t); x.frequency.linearRampToValueAtTime(f1, t + d);
    const L = pan(-0.55, x), R = pan(0.55, x); for (const n of chord) for (const [det, to] of [[-11, L], [10, R], [2, x]]) osc('sawtooth', hz(n), det + rnd(-2, 2), t, t + d + 0.45, to);
  }
  function bell(n, t, d, v) {
    const g = G(0, pump); g.connect(G(0.7, verb)); g.connect(G(0.5, echo)); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.006); const end = t + Math.max(1.2, d * 1.5); g.gain.exponentialRampToValueAtTime(0.0001, end);
    osc('sine', hz(n), 0, t, end, g); osc('triangle', hz(n), 5, t, end, G(0.35, g)); const h = G(0, g); h.gain.setValueAtTime(0.4, t); h.gain.exponentialRampToValueAtTime(0.001, t + 0.25); osc('sine', hz(n) * 4.01, 0, t, t + 0.3, h);
  }
  let lastN = null;
  function lead(n, t, d, v, bright, wide) {
    const g = G(0, pump); g.connect(G(0.35, verb)); g.connect(G(0.4, echo)); shape(g, t, v, 0.012, d * 0.9, 0.12); const f = hz(n), end = t + d + 0.15, x = filter('lowpass', bright, 1.6, g);
    x.frequency.setValueAtTime(bright * 0.5, t); x.frequency.linearRampToValueAtTime(bright, t + 0.05); x.frequency.linearRampToValueAtTime(bright * 0.65, t + Math.max(0.1, d));
    const L = [osc('sawtooth', f, -wide, t, end, pan(-0.35, x)), osc('sawtooth', f, wide, t, end, pan(0.35, x)), osc('square', f / 2, 0, t, end, G(0.3, x))];
    if (lastN !== null && Math.abs(lastN - n) < 13) L.forEach((o, i) => { const k = i === 2 ? 0.5 : 1; o.frequency.setValueAtTime(hz(lastN) * k, t); o.frequency.exponentialRampToValueAtTime(f * k, t + 0.035); }); /* (it slides into the note) */
    if (d > 0.4) { const l = ctx.createOscillator(), a = G(0); l.frequency.value = 5.4; a.gain.setValueAtTime(0, t + 0.2); a.gain.linearRampToValueAtTime(14, t + Math.min(d, 0.6)); l.connect(a); for (const o of L) a.connect(o.detune); l.start(t); l.stop(end); }
  }
  function pluck(n, t, v, f, p) { const g = G(0, pan(p, pump)); g.connect(G(0.45, echo)); g.connect(G(0.2, verb)); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24); const x = filter('lowpass', f, 4, g); x.frequency.setValueAtTime(f, t); x.frequency.exponentialRampToValueAtTime(Math.max(180, f * 0.18), t + 0.18); osc('sawtooth', hz(n), 0, t, t + 0.26, x); osc('square', hz(n), 7, t, t + 0.26, G(0.5, x)); }
  function bass(n, t, d, v, f) { const g = G(0, pump); shape(g, t, v, 0.004, d * 0.75, 0.05); const x = filter('lowpass', f, 3, g); x.frequency.setValueAtTime(f, t); x.frequency.exponentialRampToValueAtTime(f * 0.35, t + d); osc('sawtooth', hz(n), -5, t, t + d + 0.08, x); osc('sawtooth', hz(n), 6, t, t + d + 0.08, x); osc('sine', hz(n), 0, t, t + d + 0.08, G(0.6, g)); }
  function sub(n, t, d, v) { const g = G(0, pump); shape(g, t, v, 0.06, d - 0.1, 0.12); osc('sine', hz(n), 0, t, t + d + 0.1, g); osc('triangle', hz(n), 0, t, t + d + 0.1, G(0.25, g)); }
  function kick(t, v = 1) {
    const g = G(0, drums); g.gain.setValueAtTime(0.72 * v, t); g.gain.setValueAtTime(0.72 * v, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34); const o = osc('sine', 165, 0, t, t + 0.36, g); o.frequency.exponentialRampToValueAtTime(62, t + 0.045); o.frequency.exponentialRampToValueAtTime(43, t + 0.2); hiss(t, 0.02, 0.22 * v, 'highpass', 2500, 0.7, drums);
    pump.gain.setValueAtTime(1, t); pump.gain.linearRampToValueAtTime(1 - 0.62 * v, t + 0.012); pump.gain.setTargetAtTime(1, t + 0.07, 0.085); pump.gain.setValueAtTime(1, t + 0.49);
  }
  function clap(t, v) { const g = G(v, drums); g.connect(G(0.5, verb)); for (const q of [0, 0.011, 0.022]) hiss(t + q, 0.03, 0.4, 'bandpass', 1500, 1.1, g); hiss(t + 0.03, 0.19, 0.42, 'bandpass', 1750, 0.8, g); }
  const hat = (t, v, open) => hiss(t, open ? 0.16 : 0.04, v, 'highpass', open ? 7500 : 9000, 0.7, pan(open ? 0.15 : -0.2, drums));
  const crash = (t, v) => { const g = G(v, drums); g.connect(G(0.6, verb)); hiss(t, 2.2, 0.3, 'highpass', 5200, 0.5, g); hiss(t, 0.7, 0.25, 'bandpass', 2600, 0.6, g); const o = G(0, drums); o.gain.setValueAtTime(0.5 * v, t); o.gain.exponentialRampToValueAtTime(0.0001, t + 1.1); osc('sine', 70, 0, t, t + 1.2, o).frequency.exponentialRampToValueAtTime(30, t + 0.9); };
  const snare = (t, v) => { hiss(t, 0.12, 0.3 * v, 'bandpass', 2200, 0.7, drums); const g = G(0, drums); g.gain.setValueAtTime(0.25 * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09); osc('triangle', 215, 0, t, t + 0.1, g); };
  function riser(t, d) { const g = G(0, pump); g.connect(G(0.5, verb)); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.17, t + d); g.gain.linearRampToValueAtTime(0, t + d + 0.04); const s = ctx.createBufferSource(), x = filter('bandpass', 350, 1.4, g); s.buffer = noise; s.loop = true; s.connect(x); x.frequency.setValueAtTime(350, t); x.frequency.exponentialRampToValueAtTime(7500, t + d); s.start(t); s.stop(t + d + 0.05); }

  /* ---------- one step (a sixteenth) of the piece at time t */
  function step(n, t) {
    let bar = Math.floor(n / BAR), i = n % BAR, k = 0; while (bar >= PARTS[k][1]) bar -= PARTS[k++][1];
    const [part, len] = PARTS[k], slow = part === 'open' || part === 'break', B = slow ? bars[(bar >> 1) + (part === 'break' ? 4 : 0)] : bars[bar], V = voicing(B), low = B[0] + (B[0] > 40 ? -12 : 0), first = !slow || bar % 2 === 0, u = bar / len;
    if (i === 0 && first) { const d = BAR * DT * (slow ? 2 : 1); if (part === 'full') pad(V.concat(V[0] + 12), t, d, 0.085, 3800, 6500); else pad(V, t, d, slow ? 0.1 : 0.085, slow ? 900 : 1100 + 2400 * u, slow ? 2800 : 1500 + 2400 * u); if (slow || bar < 4) sub(low, t, d, 0.1); }
    /* the melody */
    if (slow) { const at = (part === 'break' ? 64 : 0) + ((bar * BAR + i) >> 1), e = i % 2 === 0 && notes[at]; if (e) { bell(e[0] + 12, t, e[1] * 2 * DT, 0.24); if (e[1] >= 4) bell(e[0], t, e[1] * 2 * DT, 0.1); } }
    else { const e = notes[bar * BAR + i]; if (e) { const d = e[1] * DT * 0.96; if (part === 'verse') lead(e[0], t, d, 0.2, 2800 + 2600 * u, 7); else { const h = below(e[0] + 12, B); lead(e[0] + 12, t, d, 0.2, 7500, 10); if (h !== null && e[1] >= 4) { const was = lastN; lastN = null; lead(h, t, d, 0.1, 5000, 12); lastN = was; } bell(e[0] + 12, t, d, 0.08); } lastN = e[0] + (part === 'full' ? 12 : 0); } }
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
