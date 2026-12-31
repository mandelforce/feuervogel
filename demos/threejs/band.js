/* Feuervogel 3D: the band that plays its music (title-music.js, stage-music.js, level-scores.js): the mixing desk, a big room, an echo, and the instruments, all of it synthesised as it plays: no recordings.
   createBand(ctx, DT): DT is the length of a sixteenth in seconds (the echo is three of them) */
export const hz = n => 440 * 2 ** ((n - 69) / 12); const rnd = (a, b) => a + Math.random() * (b - a);

export function createBand(ctx, DT) {
  /* ---------- the mixing desk */
  const G = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const filter = (type, f, q, to) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; x.connect(to); return x; };
  const pan = (p, to) => { if (!ctx.createStereoPanner) return to; const x = ctx.createStereoPanner(); x.pan.value = p; x.connect(to); return x; };
  const fader = G(0), glue = ctx.createDynamicsCompressor(); glue.threshold.value = -16; glue.ratio.value = 3; glue.attack.value = 0.012; glue.release.value = 0.18; const lid = ctx.createDynamicsCompressor(); lid.threshold.value = -4; lid.knee.value = 3; lid.ratio.value = 20; lid.attack.value = 0.001; lid.release.value = 0.08; glue.connect(lid); lid.connect(fader); /* (lid: nothing gets out too loud) */
  const mix = G(0.62, glue), drums = G(1, mix), wets = G(1, mix); let pump = G(1, mix); /* (pump: all but the drums and the room, wets: room and echo; every kick pushes both down) */
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  /* the room: noise that dies away, a little different on each side */
  const room = ctx.createConvolver(); { const n = Math.floor(ctx.sampleRate * 2.4), b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const u = i / n; lp += (Math.random() * 2 - 1 - lp) * (0.75 - 0.6 * u); d[i] = lp * (1 - u) ** 3.2 * Math.min(1, i / 500); } } room.buffer = b; }
  const wet = G(0.5, wets), verb = G(1); verb.connect(filter('highpass', 220, 0.5, room)); room.connect(wet);
  /* the echo: a dotted eighth, from side to side */
  const echo = G(1), taps = []; { const a = ctx.createDelay(1), b = ctx.createDelay(1), fb = G(0.42); a.delayTime.value = b.delayTime.value = DT * 3; taps.push(a, b); echo.connect(filter('highpass', 350, 0.5, a)); a.connect(b); b.connect(fb); fb.connect(a); a.connect(pan(-0.65, G(0.32, wets))); b.connect(pan(0.65, G(0.28, wets))); b.connect(G(0.2, verb)); }

  /* ---------- short sounds that come again and again are made once, by the browser in the background, and then played from memory: a tenth of the work, which a phone notices.
     Until its buffer is ready a sound is made on the spot. draw(to, t): the sound at full strength into `to`, from time t */
  const kept = new Map(), asked = []; let busy = false; const Off = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  async function bake() {
    if (busy || !Off) return; busy = true; const real = ctx;
    while (asked.length) { const [key, secs, draw] = asked.shift(); try { const o = new Off(1, Math.ceil(secs * real.sampleRate), real.sampleRate); ctx = o; try { draw(o.destination, 0); } finally { ctx = real; } kept.set(key, await o.startRendering()); } catch { /* (it goes on being made on the spot) */ } }
    busy = false;
  }
  const ask = (key, secs, draw) => { if (kept.has(key)) return; kept.set(key, null); asked.push([key, secs, draw]); bake(); };
  function short(key, secs, to, t, v, draw) {
    const g = G(v, to), b = kept.get(key); if (!b) { ask(key, secs, draw); draw(g, t); return; }
    const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = 1 + rnd(-0.0012, 0.0012); s.connect(g); s.start(t);
  }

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
  function lead(n, t, d, v, bright, wide, from = null) {
    const g = G(0, pump); g.connect(G(0.35, verb)); g.connect(G(0.4, echo)); shape(g, t, v, 0.012, d * 0.9, 0.12); const f = hz(n), end = t + d + 0.15, x = filter('lowpass', bright, 1.6, g);
    x.frequency.setValueAtTime(bright * 0.5, t); x.frequency.linearRampToValueAtTime(bright, t + 0.05); x.frequency.linearRampToValueAtTime(bright * 0.65, t + Math.max(0.1, d));
    const L = [osc('sawtooth', f, -wide, t, end, pan(-0.35, x)), osc('sawtooth', f, wide, t, end, pan(0.35, x)), osc('square', f / 2, 0, t, end, G(0.3, x))];
    if (from !== null && from !== n && Math.abs(from - n) < 13) L.forEach((o, i) => { const k = i === 2 ? 0.5 : 1; o.frequency.setValueAtTime(hz(from) * k, t); o.frequency.exponentialRampToValueAtTime(f * k, t + 0.035); }); /* (it slides into the note) */
    if (d > 0.4) { const l = ctx.createOscillator(), a = G(0); l.frequency.value = 5.4; a.gain.setValueAtTime(0, t + 0.2); a.gain.linearRampToValueAtTime(14, t + Math.min(d, 0.6)); l.connect(a); for (const o of L) a.connect(o.detune); l.start(t); l.stop(end); }
  }
  function pluck(n, t, v, f, p) {
    f = Math.round(f / 400) * 400; const g = G(1, pan(p, pump)); g.connect(G(0.45, echo)); g.connect(G(0.2, verb));
    short('p' + n + ',' + f, 0.28, g, t, v, (to, t) => { const g = G(0, to); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.24); const x = filter('lowpass', f, 4, g); x.frequency.setValueAtTime(f, t); x.frequency.exponentialRampToValueAtTime(Math.max(180, f * 0.18), t + 0.18); osc('sawtooth', hz(n), 0, t, t + 0.26, x); osc('square', hz(n), 7, t, t + 0.26, G(0.5, x)); });
  }
  function bass(n, t, d, v, f) {
    f = Math.round(f / 200) * 200; short('b' + n + ',' + f + ',' + d.toFixed(3), d + 0.1, pump, t, v, (to, t) => { const g = G(0, to); shape(g, t, 1, 0.004, d * 0.75, 0.05); const x = filter('lowpass', f, 3, g); x.frequency.setValueAtTime(f, t); x.frequency.exponentialRampToValueAtTime(f * 0.35, t + d); osc('sawtooth', hz(n), -5, t, t + d + 0.08, x); osc('sawtooth', hz(n), 6, t, t + d + 0.08, x); osc('sine', hz(n), 0, t, t + d + 0.08, G(0.6, g)); });
  }
  function sub(n, t, d, v) { const g = G(0, pump); shape(g, t, v, 0.06, d - 0.1, 0.12); osc('sine', hz(n), 0, t, t + d + 0.1, g); osc('triangle', hz(n), 0, t, t + d + 0.1, G(0.25, g)); }
  function kick(t, v = 1, duck = 1) {
    short('kick', 0.38, drums, t, v, (to, t) => { const g = G(0, to); g.gain.setValueAtTime(0.72, t); g.gain.setValueAtTime(0.72, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34); const o = osc('sine', 165, 0, t, t + 0.36, g); o.frequency.setValueAtTime(165, t); o.frequency.exponentialRampToValueAtTime(62, t + 0.045); o.frequency.exponentialRampToValueAtTime(43, t + 0.2); hiss(t, 0.02, 0.22, 'highpass', 2500, 0.7, to); });
    if (duck) for (const { gain: p } of [pump, wets]) { p.setValueAtTime(1, t); p.linearRampToValueAtTime(1 - 0.62 * v * duck, t + 0.012); p.setTargetAtTime(1, t + 0.07, 0.085); p.setValueAtTime(1, t + Math.min(0.49, DT * 3.9)); }
  }
  function clap(t, v) { const g = G(1, drums); g.connect(G(0.5, verb)); short('clap', 0.25, g, t, v, (to, t) => { for (const q of [0, 0.011, 0.022]) hiss(t + q, 0.03, 0.4, 'bandpass', 1500, 1.1, to); hiss(t + 0.03, 0.19, 0.42, 'bandpass', 1750, 0.8, to); }); }
  const hat = (t, v, open) => short(open ? 'open' : 'hat', open ? 0.2 : 0.07, pan(open ? 0.15 : -0.2, drums), t, v, (to, t) => hiss(t, open ? 0.16 : 0.04, 1, 'highpass', open ? 7500 : 9000, 0.7, to));
  const crash = (t, v) => { const g = G(v, drums); g.connect(G(0.6, verb)); hiss(t, 2.2, 0.3, 'highpass', 5200, 0.5, g); hiss(t, 0.7, 0.25, 'bandpass', 2600, 0.6, g); const o = G(0, drums); o.gain.setValueAtTime(0.5 * v, t); o.gain.exponentialRampToValueAtTime(0.0001, t + 1.1); osc('sine', 70, 0, t, t + 1.2, o).frequency.exponentialRampToValueAtTime(30, t + 0.9); };
  const snare = (t, v) => short('snare', 0.15, drums, t, v, (to, t) => { hiss(t, 0.12, 0.3, 'bandpass', 2200, 0.7, to); const g = G(0, to); g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09); osc('triangle', 215, 0, t, t + 0.1, g); });
  function riser(t, d) { const g = G(0, pump); g.connect(G(0.5, verb)); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.17, t + d); g.gain.linearRampToValueAtTime(0, t + d + 0.04); const s = ctx.createBufferSource(), x = filter('bandpass', 350, 1.4, g); s.buffer = noise; s.loop = true; s.connect(x); x.frequency.setValueAtTime(350, t); x.frequency.exponentialRampToValueAtTime(7500, t + d); s.start(t); s.stop(t + d + 0.05); }
  /* ---------- the orchestra */
  /* strings: a section, each note a few players apart; bowed: the bow taken off at once. brass: opens as it is blown, brighter the louder. horn: the same, darker, from further back. choir: an open vowel */
  const spic = (n, bright) => ['s' + n + ',' + bright, 0.26, (to, t) => { const g = G(0, to); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2); const x = filter('lowpass', 3400 * bright, 0.6, g); for (const q of [-9, 8, 1]) osc('sawtooth', hz(n), q, t, t + 0.24, x); }];
  function bowed(n, t, v, p = 0, bright = 1) { const g = G(1, pan(p, pump)), [key, secs, draw] = spic(n, bright); g.connect(G(0.3, verb)); short(key, secs, g, t, v * 0.85, draw); }
  function strings(n, t, d, v, { trem = 0, p = 0, bright = 1 } = {}) {
    const g = G(0, pan(p, pump)); g.connect(G(0.5, verb)); shape(g, t, v, Math.min(0.14, d * 0.3), d - 0.04, 0.22); const end = t + d + 0.24, x = filter('lowpass', 2600 * bright, 0.6, g), f = hz(n); let to = x; if (trem) { const q = G(0.62, x), l = G(0.38); l.connect(q.gain); osc('sine', trem, 0, t, end, l); to = q; }
    osc('sawtooth', f, -8 + rnd(-3, 3), t, end, to); osc('sawtooth', f, 9 + rnd(-3, 3), t, end, to); if (d > 0.5) osc('sawtooth', f, rnd(-2, 2), t, end, to);
  }
  function brass(n, t, d, v, { dark = 1, p = 0, far = 0.35 } = {}) {
    const g = G(0, pan(p, pump)); g.connect(G(far, verb)); shape(g, t, v, 0.035, d * 0.92, 0.1); const end = t + d + 0.14, x = filter('lowpass', 500, 0.9, g), f = hz(n), top = Math.min(9000, (1100 + f * 5) * dark);
    x.frequency.setValueAtTime(f * 1.1, t); x.frequency.linearRampToValueAtTime(top, t + 0.07); x.frequency.setTargetAtTime(top * 0.55, t + 0.1, 0.16); for (const q of [-6, 5]) { const o = osc('sawtooth', f, q, t, end, x); o.frequency.setValueAtTime(f * 0.985, t); o.frequency.linearRampToValueAtTime(f, t + 0.04); } osc('triangle', f, 0, t, end, G(0.5, x));
  }
  const horn = (n, t, d, v, p = -0.25) => brass(n, t, d, v, { dark: 0.45, p, far: 0.7 });
  function choir(chord, t, d, v) { const g = G(0, pump); g.connect(G(0.9, verb)); shape(g, t, v, 0.3, d - 0.1, 0.5); const a = filter('bandpass', 720, 3.2, g), b = filter('bandpass', 1150, 4.5, g), c = filter('lowpass', 420, 0.7, g); for (const n of chord) for (const q of [-9, 8]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = q + rnd(-3, 3); for (const x of [a, b, c]) o.connect(x); o.start(t); o.stop(t + d + 0.5); } }
  function timp(n, t, v) { const g = G(1, drums); g.connect(G(0.6, verb)); short('t' + n, 0.95, g, t, v, (to, t) => { const g = G(0, to); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.9); const f = hz(n); osc('sine', f * 1.05, 0, t, t + 0.95, g).frequency.exponentialRampToValueAtTime(f, t + 0.05); osc('sine', f * 1.5, 0, t, t + 0.5, G(0.3, g)); hiss(t, 0.035, 0.2, 'lowpass', 900, 0.7, to); }); }
  function taiko(t, v) { const g = G(1, drums); g.connect(G(0.5, verb)); short('taiko', 0.55, g, t, v, (to, t) => { const g = G(0, to); g.gain.setValueAtTime(0.62, t); g.gain.exponentialRampToValueAtTime(0.0003, t + 0.5); osc('sine', 120, 0, t, t + 0.52, g).frequency.exponentialRampToValueAtTime(52, t + 0.09); hiss(t, 0.07, 0.3, 'lowpass', 1400, 0.8, g); }); }
  /* the repeated strings of these notes, made before they are wanted */
  const ready = (notes, bright) => { for (const n of notes) ask(...spic(n, bright)); };
  /* a cymbal rolled up over d seconds */
  const swell = (t, d, v) => { const g = G(0, drums); g.connect(G(0.6, verb)); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + d); g.gain.linearRampToValueAtTime(0, t + d + 0.12); const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.connect(filter('highpass', 4200, 0.5, g)); s.start(t); s.stop(t + d + 0.14); };
  /* a deep blow that sinks away */
  const doom = (t, v) => { const g = G(0, drums); g.connect(G(0.8, verb)); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6); osc('sine', 88, 0, t, t + 2.7, g).frequency.exponentialRampToValueAtTime(27, t + 1.8); hiss(t, 0.5, 0.35 * v, 'lowpass', 500, 0.8, g); };
  /* ---------- the levels' own instruments (level-scores.js) */
  /* oud: a plucked string, dry and woody, that bends down into its note. dum, tek: the two strokes of a hand drum */
  function oud(n, t, v, p = 0) { const g = G(1, pan(p, pump)); g.connect(G(0.3, verb)); g.connect(G(0.18, echo)); short('o' + n, 0.6, g, t, v * 2.4, (to, t) => { const g = G(0, to); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.002); g.gain.exponentialRampToValueAtTime(0.25, t + 0.09); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.55); const x = filter('lowpass', 5200, 1.2, g); x.frequency.setValueAtTime(5200, t); x.frequency.exponentialRampToValueAtTime(700, t + 0.22); for (const [w, q, k] of [['sawtooth', -6, 0.6], ['triangle', 5, 0.9], ['square', 0, 0.16]]) { const o = osc(w, hz(n), q, t, t + 0.58, G(k, x)); o.frequency.setValueAtTime(hz(n) * 1.03, t); o.frequency.exponentialRampToValueAtTime(hz(n), t + 0.03); } hiss(t, 0.018, 0.5, 'bandpass', 2600, 1, to); }); }
  function dum(t, v) { const g = G(1, drums); g.connect(G(0.3, verb)); short('dum', 0.4, g, t, v, (to, t) => { const g = G(0, to); g.gain.setValueAtTime(0.7, t); g.gain.exponentialRampToValueAtTime(0.0004, t + 0.34); const o = osc('sine', 150, 0, t, t + 0.36, g); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(84, t + 0.05); osc('sine', 171, 0, t, t + 0.2, G(0.3, g)); hiss(t, 0.02, 0.2, 'lowpass', 1800, 0.7, to); }); }
  function tek(t, v, p = 0.2) { const g = G(1, pan(p, drums)); g.connect(G(0.25, verb)); short('tek', 0.12, g, t, v, (to, t) => { hiss(t, 0.05, 0.7, 'bandpass', 3400, 2.2, to); const g = G(0, to); g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.08); osc('triangle', 620, 0, t, t + 0.1, g); osc('sine', 965, 0, t, t + 0.1, g); }); }
  /* reed: a shawm or a duduk (soft): nasal, a grace note from above, a wide slow shake on what is long */
  function reed(n, t, d, v, { soft = false, p = 0, grace = 1 } = {}) {
    const g = G(0, pan(p, pump)); g.connect(G(0.45, verb)); g.connect(G(0.25, echo)); shape(g, t, v * 1.8, soft ? 0.06 : 0.02, d * 0.94, 0.09); const end = t + d + 0.12, f = hz(n), a = filter('bandpass', soft ? 750 : 1150, 1.1, G(1.5, g)), b = filter('bandpass', soft ? 1500 : 2700, 2.4, G(soft ? 0.4 : 1, g)), L = [osc('sawtooth', f, -4, t, end, a), osc('sawtooth', f, 5, t, end, b), osc('square', f, 0, t, end, G(0.5, a))];
    if (grace && d > 0.18) for (const o of L) { o.frequency.setValueAtTime(f * 2 ** (grace / 12), t); o.frequency.setValueAtTime(f * 2 ** (grace / 12), t + 0.045); o.frequency.linearRampToValueAtTime(f, t + 0.075); }
    if (d > 0.35) { const l = ctx.createOscillator(), k = G(0); l.frequency.value = 5.8; k.gain.setValueAtTime(0, t + 0.16); k.gain.linearRampToValueAtTime(26, t + Math.min(d, 0.7)); l.connect(k); for (const o of L) k.connect(o.detune); l.start(t); l.stop(end); }
  }
  /* ep: an electric piano, for the night */
  function ep(n, t, d, v, p = 0) { const g = G(0, pan(p, pump)); g.connect(G(0.5, verb)); g.connect(G(0.3, echo)); const end = t + Math.max(0.9, d * 1.3); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 1.7, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0002, end); const o = osc('sine', hz(n), 0, t, end, g), m = G(0, o.frequency); m.gain.setValueAtTime(hz(n) * 1.4, t); m.gain.exponentialRampToValueAtTime(hz(n) * 0.08, t + 0.5); osc('sine', hz(n), 3, t, end, m); osc('sine', hz(n) * 2, -4, t, end, G(0.2, g)); }
  /* guitar: a power chord through an overdriven amplifier; mute: the palm on the strings */
  const curve = new Float32Array(512); for (let i = 0; i < 512; i++) curve[i] = Math.tanh((i / 256 - 1) * 7);
  const amp = (n, d, mute) => (to, t) => { const g = G(0, to); shape(g, t, 1, 0.004, d, mute ? 0.05 : 0.09); const c = filter('lowpass', mute ? 1900 : 3600, 0.8, filter('highpass', 95, 0.6, g)), w = ctx.createWaveShaper(); w.curve = curve; w.connect(c); const x = G(0.3, w); for (const [k, q] of [[0, -5], [7, 4], [12, -3]]) osc('sawtooth', hz(n + k), q, t, t + d + 0.12, x); if (mute) c.frequency.exponentialRampToValueAtTime(500, t + d); };
  function guitar(n, t, d, v, mute = false) { const g = G(1, pump); g.connect(G(mute ? 0.08 : 0.25, verb)); d = Math.round(d * 100) / 100; short('g' + n + ',' + d + mute, d + 0.15, g, t, v * (mute ? 1.5 : 1.1), amp(n, d, mute)); }
  /* reese: a bass of two saws that beat against each other, its filter breathing */
  function reese(n, t, d, v, rate = 3) { const g = G(0, pump); shape(g, t, v, 0.012, d * 0.95, 0.06); const end = t + d + 0.08, x = filter('lowpass', 520, 3.5, g), l = ctx.createOscillator(), k = G(330, x.frequency); l.frequency.value = rate; l.connect(k); l.start(t); l.stop(end); osc('sawtooth', hz(n), -17, t, end, x); osc('sawtooth', hz(n), 16, t, end, x); osc('sine', hz(n), 0, t, end, G(0.7, g)); }
  /* everything held is let go within s seconds, at t; what is played after it sounds as usual. A new tempo: the echo follows */
  function cut(t, s = 0.12) { const old = pump; old.gain.cancelScheduledValues(t); old.gain.setValueAtTime(1, t); old.gain.linearRampToValueAtTime(0, t + s); pump = G(1, mix); setTimeout(() => old.disconnect(), 9000); }
  function tempo(dt, t) { DT = dt; for (const d of taps) d.delayTime.setValueAtTime(Math.min(0.95, dt * 3), t); }
  return { G, fader, pad, bell, lead, pluck, bass, sub, kick, clap, hat, crash, snare, riser, strings, bowed, ready, get baking() { return busy; }, brass, horn, choir, timp, taiko, swell, doom, oud, dum, tek, reed, ep, guitar, reese, cut, tempo };
}
