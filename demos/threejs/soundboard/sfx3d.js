/* Feuervogel 3D: suggested new sound effects, three directions for each event, and the third without chords of the game. Everything is synthesised, but for the 'rec' set, which lays CC0 recordings (rec/) over the synthesised bass and fire.
   render(id, dir, seed, step) makes one sound as an AudioBuffer: dir 'steel' | 'neon' | 'bird' | 'pure' | 'rec' (not every event has these two: PURE, REC); seed: another take of the same sound (so a burst never repeats itself);
   step: the place in a medal chain. The buffers are made once and played from memory, which a phone can do dozens of times at once.
   SOUNDS[id]: { len: seconds, lv: loudness in dB (see level), takes: how many are worth making, steel | neon | bird: [what it is, recipe(K, step)] }.
   The notes are D minor's, the key of level 1's score. */
const SR = 44100, TAU = Math.PI * 2;
const hz = n => 440 * 2 ** ((n - 69) / 12);
const rng = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/* the medal chain climbs D minor pentatonic */
const PENTA = [74, 77, 79, 81, 84, 86, 89, 91, 93, 96, 98], chainNote = k => PENTA[Math.min(PENTA.length - 1, k)];

/* ---------- shared material, made once: noise, the rooms */
let white = null; const rooms = {};
function noiseBuf(ctx) { if (!white) { white = ctx.createBuffer(1, SR * 3, SR); const d = white.getChannelData(0), r = rng(7); for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1; } return white; }
function roomBuf(ctx, secs) {
  if (!rooms[secs]) { const n = Math.floor(SR * secs), b = rooms[secs] = ctx.createBuffer(2, n, SR); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c), r = rng(31 + c); let lp = 0; for (let i = 0; i < n; i++) { const u = i / n; lp += (r() * 2 - 1 - lp) * (0.8 - 0.65 * u); d[i] = lp * (1 - u) ** 3 * Math.min(1, i / 300); } } }
  return rooms[secs];
}
const tanhCurve = k => { const c = new Float32Array(1025), m = Math.tanh(k); for (let i = 0; i < 1025; i++) c[i] = Math.tanh(k * (i / 512 - 1)) / m; return c; };
const stepCurve = n => { const c = new Float32Array(2049); for (let i = 0; i < 2049; i++) c[i] = Math.round((i / 1024 - 1) * n) / n; return c; };

/* ---------- recordings (rec/*, all CC0: see rec/SOURCES.md), fetched once, when a 'rec' sound is first made */
const tapes = new Map();
/* cut to where it begins (an MP3 may start with a little silence, and a hit must not come late), and set to full strength */
function cue(b) { const d = b.getChannelData(0); let top = 0, i = 0; for (const x of d) top = Math.max(top, Math.abs(x)); while (i < d.length - 1 && Math.abs(d[i]) < top * 0.12) i++; i = Math.max(0, i - 60); const o = new AudioBuffer({ length: d.length - i, sampleRate: b.sampleRate, numberOfChannels: 1 }), e = o.getChannelData(0); for (let k = 0; k < e.length; k++) e[k] = d[i + k] / top * Math.min(1, k / 40); return o; }
function tape(name) { if (!tapes.has(name)) tapes.set(name, fetch(new URL('rec/' + name + '.mp3', import.meta.url)).then(r => { if (!r.ok) throw new Error(name + ': ' + r.status); return r.arrayBuffer(); }).then(a => { const Off = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext; return new Off(1, 1, SR).decodeAudioData(a); }).then(cue)); return tapes.get(name); }

/* ---------- the kit. t: when, d: how long, v: how loud; o: { a: attack, rise: swells and is cut, to: a bus, pan } */
function kit(ctx, seed, reels = {}) {
  const rand = rng(seed * 7919 + 13), r = (a, b) => a + rand() * (b - a), out = ctx.createGain(), verbs = {}; out.connect(ctx.destination);
  const G = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const glide = (p, t, d, a, b) => { p.setValueAtTime(a, t); if (b && b !== a) p.exponentialRampToValueAtTime(b, t + d); };
  const verb = secs => verbs[secs] || (verbs[secs] = (() => { const c = ctx.createConvolver(); c.buffer = roomBuf(ctx, secs); c.connect(out); return c; })());
  const filt = (type, t, d, f0, f1, q = 0.7) => { const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q; glide(f.frequency, t, d, f0, f1); return f; };
  /* a bus: drive (soft clipper), crush (so many steps of volume), hp, lp, room: [seconds, how much] */
  function bus({ v = 1, drive = 0, crush = 0, hp = 0, lp = 0, room = null } = {}) {
    const g = G(1); let x = g;
    const add = y => { x.connect(y); x = y; }, shape = c => { const w = ctx.createWaveShaper(); w.curve = c; add(w); };
    if (drive) { shape(tanhCurve(drive)); x.oversample = '2x'; } if (crush) shape(stepCurve(crush)); if (hp) add(filt('highpass', 0, 1, hp)); if (lp) add(filt('lowpass', 0, 1, lp));
    const e = G(v, out); x.connect(e); if (room) e.connect(G(room[1], verb(room[0]))); return g;
  }
  function env(t, d, v, o = {}) {
    const g = ctx.createGain(), p = g.gain, a = Math.min(o.a ?? 0.0015, d * 0.9); p.value = 0; p.setValueAtTime(0.0001, t);
    if (o.rise) { p.exponentialRampToValueAtTime(v, t + d * 0.96); p.linearRampToValueAtTime(0, t + d); }
    else { p.linearRampToValueAtTime(v, t + a); if (o.hold) p.setValueAtTime(v, t + a + o.hold); p.exponentialRampToValueAtTime(0.0001, t + d); p.setValueAtTime(0, t + d); }
    let to = o.to || out; if (o.pan) { const s = ctx.createStereoPanner(); s.pan.value = o.pan; s.connect(to); to = s; } g.connect(to); return g;
  }
  const src = (t, d, rate = 1) => { const s = ctx.createBufferSource(); s.buffer = noiseBuf(ctx); s.loop = true; s.playbackRate.value = rate; s.start(t, rand() * 2.5); s.stop(t + d + 0.02); return s; };
  const K = {
    r, bus, hz, take: seed - 1,
    /* filtered noise; rate below 1: grainy, old */
    n(t, d, v, type, f0, f1, q = 0.7, o = {}) { src(t, d, o.rate).connect(filt(type, t, d, f0, f1, q)).connect(env(t, d, v, o)); },
    /* a recording; rate: speed and pitch, d: cut after so many seconds, lp / hp, from: start so far into it, rise: swells and is cut */
    rec(t, name, v, o = {}) {
      const s = ctx.createBufferSource(), b = reels[name], rate = o.rate || 1, from = o.from || 0, d = Math.min(o.d || 99, (b.duration - from) / rate); s.buffer = b; s.playbackRate.value = rate; let x = s;
      if (o.hp) x = x.connect(filt('highpass', t, d, o.hp)); if (o.lp) x = x.connect(filt('lowpass', t, d, o.lp));
      const g = ctx.createGain(); if (o.rise) { g.gain.setValueAtTime(v * 0.05, t); g.gain.exponentialRampToValueAtTime(v, t + d * 0.95); } else { g.gain.setValueAtTime(v, t); g.gain.setValueAtTime(v, t + d * 0.6); } g.gain.linearRampToValueAtTime(0, t + d); x.connect(g); let to = o.to || out; if (o.pan) { const p = ctx.createStereoPanner(); p.pan.value = o.pan; p.connect(to); to = p; } g.connect(to); s.start(t, from); s.stop(t + d);
    },
    /* an oscillator gliding f0 to f1 (within pd seconds); lp: [from, to] */
    o(type, t, d, v, f0, f1 = f0, o = {}) {
      const x = ctx.createOscillator(), e = env(t, d, v, o); x.type = type; glide(x.frequency, t, o.pd || d, f0, f1); x.detune.value = o.det || 0;
      if (o.vib) { const l = ctx.createOscillator(), a = G(o.vib[1]); l.frequency.value = o.vib[0]; l.connect(a).connect(x.detune); l.start(t); l.stop(t + d); }
      if (o.lp) x.connect(filt('lowpass', t, d, o.lp[0], o.lp[1], o.q || 1)).connect(e); else x.connect(e); x.start(t); x.stop(t + d + 0.02);
    },
    /* the bottom of a blast: a sine that drops fast */
    sub(t, d, v, f0, f1, o = {}) { K.o('sine', t, d, v, f0, f1, { pd: d * 0.45, a: 0.002, ...o }); },
    /* two-operator FM: ratio, and how bright at the start and the end */
    fm(t, d, v, f0, f1, ratio, i0, i1, o = {}) {
      const c = ctx.createOscillator(), m = ctx.createOscillator(), mg = ctx.createGain(); glide(c.frequency, t, o.pd || d, f0, f1); glide(m.frequency, t, o.pd || d, f0 * ratio, f1 * ratio); glide(mg.gain, t, d, Math.max(1, f0 * ratio * i0), Math.max(0.5, f1 * ratio * i1));
      m.connect(mg).connect(c.frequency); const e = env(t, d, v, o); if (o.lp) c.connect(filt('lowpass', t, d, o.lp[0], o.lp[1], o.q || 1)).connect(e); else c.connect(e); for (const x of [c, m]) { x.start(t); x.stop(t + d + 0.02); }
    },
    /* seven saws side by side */
    saws(t, d, v, f0, f1, spread, lp, o = {}) { for (let i = -3; i <= 3; i++) K.o('sawtooth', t, d, v / 3.2, f0, f1, { lp, ...o, det: i * spread + r(-2, 2), pan: i / 4 }); },
    /* struck metal: partials that do not fit together, the high ones gone first */
    metal(t, d, v, f, o = {}) { [1, 1.51, 2.32, 2.97, 4.13, 5.43].forEach((k, i) => K.o('sine', t, d / (1 + i * 0.45), v / (1 + i * 0.5), f * k * r(0.985, 1.015), f * k * 0.985, { a: 0.0008, ...o })); },
    bell(t, d, v, f, o = {}) { [[1, 1], [2, 0.4], [3.01, 0.22], [4.2, 0.1]].forEach(([k, a]) => K.o('sine', t, d / (0.6 + k * 0.4), v * a, f * k, f * k, o)); },
    /* debris, sparks: n short ticks over d seconds, thinning out */
    bits(t, d, n, v, lo, hi, o = {}) { for (let i = 0; i < n; i++) { const u = rand() ** 1.6; K.n(t + u * d, r(0.008, 0.03), v * r(0.4, 1) * (1 - u * 0.7), 'bandpass', r(lo, hi), 0, 4, { pan: r(-0.8, 0.8), ...o }); } },
    /* fire: noise whose strength flickers */
    fire(t, d, v, f0, f1, o = {}) {
      const fl = ctx.createGain(), n = Math.max(4, Math.floor(d * 34)), c = new Float32Array(n); for (let i = 0; i < n; i++) c[i] = 0.25 + 0.75 * rand() ** 1.5; fl.gain.setValueCurveAtTime(c, t, d);
      src(t, d, 0.8).connect(filt('lowpass', t, d, f0, f1, 1.1)).connect(fl).connect(env(t, d, v, { a: 0.01, ...o }));
    },
    /* the firebird's cry: a rough voice through two throats */
    cry(t, d, v, f0, top, f1, o = {}) {
      const e = env(t, d, v, { a: 0.03, hold: d * 0.35, ...o }), x = filt('bandpass', t, d, 2300, 2900, 2.2), y = filt('bandpass', t, d, 3900, 3500, 3), am = G(0.7, e); x.connect(am); G(0.7, am); y.connect(am);
      const w = ctx.createOscillator(), wg = G(0.3); w.frequency.value = r(38, 46); w.connect(wg).connect(am.gain); w.start(t); w.stop(t + d);
      for (const [k, det] of [[1, -9], [1, 10], [0.5, 0]]) { const s = ctx.createOscillator(); s.type = 'sawtooth'; s.detune.value = det; s.frequency.setValueAtTime(f0 * k, t); s.frequency.exponentialRampToValueAtTime(top * k, t + d * 0.18); s.frequency.exponentialRampToValueAtTime(f1 * k, t + d); s.connect(x); s.connect(y); s.start(t); s.stop(t + d + 0.02); }
    },
    /* air rushing by: up to its loudest at the share k of its time */
    whoosh(t, d, v, f0, f1, k = 0.5, o = {}) { const g = env(t, d, v, { a: d * k, ...o }); src(t, d).connect(filt('bandpass', t, d, f0, f1, o.q || 1)).connect(g); },
  };
  return K;
}

/* ---------- the sounds */
export const SOUNDS = {
  /* weapons: short, thin, out of the explosions' way; they sound ten times a second */
  scatter: { len: 0.16, lv: -31, takes: 4,
    steel: ['Dry autocannon tap, casing tick', K => { const b = K.bus({ drive: 2, hp: 180 }), p = K.r(0.96, 1.04); K.n(0, 0.012, 0.9, 'highpass', 2600, 0, 0.7, { to: b }); K.n(0, 0.06, 0.8, 'bandpass', 1500 * p, 500, 0.9, { to: b }); K.o('triangle', 0, 0.05, 0.6, 420 * p, 150, { to: b }); K.metal(0.02, 0.05, 0.05, 2900 * p); }],
    neon: ['Soft pulse pluck with a falling tip', K => { const p = K.r(0.97, 1.03); K.fm(0, 0.085, 0.5, 1180 * p, 390 * p, 1, 1.6, 0.1); K.o('square', 0, 0.045, 0.13, 2360 * p, 800, { lp: [5000, 1200] }); K.n(0, 0.01, 0.25, 'highpass', 5000); }],
    bird: ['Feathered spark: a flick of flame', K => { const p = K.r(0.94, 1.06); K.whoosh(0, 0.1, 0.9, 3600 * p, 1100, 0.08, { q: 1.6 }); K.o('sine', 0, 0.06, 0.3, 880 * p, 440); K.bits(0.01, 0.06, 3, 0.35, 3000, 7000); }] },
  lance: { len: 0.24, lv: -30, takes: 3,
    steel: ['Rail driver: snap, then a short ring', K => { const b = K.bus({ drive: 3, hp: 140 }), p = K.r(0.98, 1.02); K.n(0, 0.008, 1, 'highpass', 3500, 0, 0.7, { to: b }); K.o('sawtooth', 0, 0.07, 0.6, 900 * p, 170, { to: b, lp: [6000, 900] }); K.metal(0.004, 0.17, 0.12, 1250 * p); }],
    neon: ['Bright beam pulse, two saws wide', K => { const p = K.r(0.99, 1.01); K.saws(0, 0.14, 0.5, 740 * p, 590 * p, 9, [7500, 900]); K.fm(0, 0.05, 0.35, 2950 * p, 1180, 1.5, 1.2, 0.1); }],
    bird: ['Plucked light, a fifth inside it', K => { const p = K.r(0.995, 1.005); for (const [f, v] of [[587, 0.5], [880, 0.3], [1760, 0.1]]) K.o('triangle', 0, 0.17, v, f * 1.06 * p, f * p, { pd: 0.03 }); K.whoosh(0, 0.07, 0.4, 5200, 2500, 0.1); }] },
  seeker: { len: 0.6, lv: -23, takes: 3,
    steel: ['Rack clack, then the motor lights', K => { const b = K.bus({ drive: 2.5, hp: 90 }); K.metal(0, 0.05, 0.25, 800); K.n(0, 0.02, 0.6, 'bandpass', 1800, 0, 1, { to: b }); K.n(0.05, 0.42, 0.7, 'bandpass', 500, 2600 * K.r(0.9, 1.1), 0.8, { to: b, a: 0.05 }); K.o('sawtooth', 0.05, 0.35, 0.18, 90, 210, { to: b, lp: [500, 1400] }); }],
    neon: ['Twin chirp that locks and leaves', K => { const p = K.r(0.97, 1.03); K.fm(0, 0.05, 0.4, 1175 * p, 1760 * p, 1, 0.8, 0.2); K.fm(0.06, 0.3, 0.4, 590 * p, 2350 * p, 2, 1.2, 0.1, { a: 0.01 }); K.whoosh(0.06, 0.36, 0.5, 900, 6000, 0.3); }],
    bird: ['A wingbeat throws an ember', K => { K.whoosh(0, 0.13, 0.9, 350, 900, 0.5, { q: 0.8 }); K.fire(0.09, 0.4, 0.9, 3800, 700); K.o('sine', 0.09, 0.3, 0.22, 440, 1175 * K.r(0.96, 1.04), { a: 0.03 }); }] },
  arc: { len: 1.1, lv: -22, takes: 2,
    steel: ['High-voltage line: mains growl and cracks', K => { const b = K.bus({ drive: 4, lp: 6500 }); for (const f of [50, 100, 150.6]) K.o('sawtooth', 0, 1, 0.22, f, f, { to: b, a: 0.02, hold: 0.8, lp: [900, 900] }); for (let t = 0; t < 0.92;) { K.n(t, K.r(0.01, 0.05), K.r(0.3, 1), 'bandpass', K.r(1800, 5200), 0, 1.5, { to: b, pan: K.r(-0.5, 0.5) }); t += K.r(0.015, 0.09); } }],
    neon: ['Singing plasma with a fast shimmer', K => { const b = K.bus({ room: [0.35, 0.2] }); K.fm(0, 1, 0.3, 147, 147, 3.01, 2.6, 2.2, { a: 0.02, hold: 0.82, to: b }); K.o('sawtooth', 0, 1, 0.1, 587, 587, { a: 0.02, hold: 0.82, vib: [27, 160], lp: [3800, 3800], to: b }); for (let i = 0; i < 9; i++) K.fm(0.05 + i * 0.1 + K.r(0, 0.05), 0.06, 0.2, K.r(1800, 3500), 900, 1.4, 2, 0.2, { to: b, pan: K.r(-0.7, 0.7) }); }],
    bird: ['Whip of fire: hiss, crackle, low hum', K => { K.fire(0, 1, 0.8, 5200, 4200, { hold: 0.8 }); K.o('triangle', 0, 1, 0.3, 110, 110, { a: 0.03, hold: 0.8, vib: [9, 40] }); K.bits(0, 0.95, 46, 0.7, 2500, 8000); }] },
  charge: { len: 1.5, lv: -21, takes: 1,
    steel: ['Turbine winding up against a load', K => { const b = K.bus({ drive: 3, lp: 5000, room: [0.35, 0.2] }); K.o('sawtooth', 0, 1.35, 0.5, 55, 440, { rise: true, to: b, lp: [300, 4000], q: 4 }); K.o('sawtooth', 0, 1.35, 0.3, 82.5, 663, { rise: true, to: b, lp: [300, 4000] }); K.n(0, 1.35, 0.4, 'bandpass', 300, 3500, 2, { rise: true, to: b }); K.metal(1.34, 0.12, 0.35, 900); }],
    neon: ['Riser in steps of light, then a lock ping', K => { const b = K.bus({ room: [0.35, 0.25] }); [50, 57, 62, 65, 69, 74, 77, 81, 86].forEach((n, i) => K.saws(i * 0.145, 0.16, 0.14 + i * 0.045, hz(n), hz(n), 10, [900 + i * 700, 400 + i * 400], { to: b })); K.bell(1.32, 0.17, 0.5, hz(98), { to: b }); }],
    bird: ['Drawing breath: embers pulled inward', K => { K.fire(0, 1.38, 0.9, 500, 5200, { rise: true }); K.o('triangle', 0, 1.38, 0.35, 147, 587, { rise: true, vib: [7, 35] }); K.o('triangle', 0, 1.38, 0.25, 220, 880, { rise: true, vib: [7, 35] }); for (let i = 0; i < 22; i++) K.bits(1.3 * (1 - (1 - i / 22) ** 2), 0.02, 1, 0.1 + i * 0.03, 3000, 8000); }] },
  beam: { len: 1.6, lv: -15, takes: 1,
    steel: ['Naval cannon of light: crack and roar', K => { const b = K.bus({ drive: 5, lp: 7000, room: [1.6, 0.25] }); K.n(0, 0.03, 1, 'highpass', 2000, 0, 0.7, { to: b }); K.sub(0, 0.7, 1, 170, 37); K.n(0, 1.1, 0.8, 'lowpass', 5200, 500, 1, { to: b, hold: 0.45 }); for (const f of [73.4, 110.4, 146.2]) K.o('sawtooth', 0, 1.1, 0.35, f * 1.5, f, { to: b, pd: 0.1, hold: 0.5, lp: [3200, 500] }); }],
    neon: ['Wide saw wall, sliding down an octave', K => { const b = K.bus({ drive: 1.6, room: [1.6, 0.3] }); for (const n of [50, 57, 62, 69]) K.saws(0, 1.2, 0.34, hz(n + 12), hz(n), 14, [9500, 700], { pd: 0.16, hold: 0.45, to: b }); K.fm(0, 0.25, 0.5, 3500, 300, 1.5, 3, 0.3, { to: b }); K.sub(0, 0.5, 0.9, 150, 36.7); }],
    bird: ['The cry of the firebird, in flames', K => { const b = K.bus({ room: [1.6, 0.45] }); K.cry(0, 0.85, 1.5, 1050, 1560, 720, { to: b }); K.cry(0.04, 0.8, 0.8, 790, 1170, 540, { to: b, pan: -0.5 }); K.fire(0, 1.3, 1, 6500, 300, { to: b }); K.sub(0, 0.8, 1, 147, 36.7); for (const n of [50, 57, 62]) K.saws(0.02, 1, 0.13, hz(n), hz(n), 12, [2600, 400], { to: b }); }] },

  /* hits and blasts: a crack to place it, a body, a bottom, and a tail that says how big it was */
  hit: { len: 0.1, lv: -32, takes: 4,
    steel: ['Round into plywood and canvas', K => { const p = K.r(0.9, 1.1); K.n(0, 0.03, 0.9, 'bandpass', 2100 * p, 900, 1); K.o('triangle', 0, 0.045, 0.5, 380 * p, 180); }],
    neon: ['Tiny glass tick', K => { const p = K.r(0.94, 1.06); K.fm(0, 0.04, 0.5, 2600 * p, 1700 * p, 1.41, 1, 0.1); K.n(0, 0.006, 0.4, 'highpass', 6000); }],
    bird: ['Spark on tinder', K => { K.bits(0, 0.035, 4, 0.9, 3000, 7500); K.o('sine', 0, 0.035, 0.35, 1400 * K.r(0.9, 1.1), 700); }] },
  hitm: { len: 0.26, lv: -29, takes: 4,
    steel: ['Shell glancing off armour plate', K => { const p = K.r(0.88, 1.12); K.n(0, 0.015, 0.9, 'bandpass', 3400, 0, 1); K.metal(0, 0.22, 0.4, 620 * p); K.o('triangle', 0, 0.05, 0.4, 260, 110); }],
    neon: ['Shielded: a ringing FM ping', K => { const p = K.r(0.96, 1.04); K.fm(0, 0.16, 0.5, 880 * p, 860 * p, 2.76, 1.4, 0.05); K.n(0, 0.008, 0.35, 'highpass', 5000); }],
    bird: ['Hammer on the smith\'s anvil', K => { const p = K.r(0.96, 1.04); K.metal(0, 0.2, 0.3, 1480 * p); K.metal(0, 0.12, 0.25, 990 * p); K.bits(0.005, 0.1, 5, 0.6, 4000, 9000); }] },
  boom: { len: 0.7, lv: -19, takes: 4,
    steel: ['Plane breaks up: crack, thud, shrapnel', K => { const p = K.r(0.9, 1.12), b = K.bus({ drive: 3.5, lp: 9000, room: [0.35, 0.3] }); K.n(0, 0.014, 1, 'highpass', 2200, 0, 0.7, { to: b }); K.n(0, 0.34, 0.9, 'lowpass', 4600 * p, 260, 0.9, { to: b }); K.sub(0, 0.26, 0.9, 165 * p, 48); K.bits(0.05, 0.4, 12, 0.5, 900, 4200); K.metal(0.06, 0.2, 0.06, 900 * p); }],
    neon: ['Voxel burst: zap down, crushed fizz', K => { const p = K.r(0.92, 1.1), b = K.bus({ crush: 7, lp: 8000, room: [0.35, 0.25] }); K.o('sawtooth', 0, 0.16, 0.5, 1400 * p, 70, { lp: [8000, 700] }); K.n(0, 0.36, 0.9, 'bandpass', 3200 * p, 500, 0.6, { to: b, rate: 0.45 }); K.sub(0, 0.24, 0.9, 180 * p, 55); for (let i = 0; i < 4; i++) K.fm(0.06 + i * 0.05, 0.05, 0.13, K.r(1200, 3000), 700, 1, 1, 0.1, { pan: K.r(-0.7, 0.7) }); }],
    bird: ['Puff of flame with falling embers', K => { const p = K.r(0.9, 1.1); K.n(0, 0.02, 0.5, 'bandpass', 1500, 0, 0.7); K.whoosh(0, 0.3, 1, 1700 * p, 260, 0.12, { q: 0.6 }); K.fire(0.02, 0.55, 1.2, 2800, 350); K.sub(0, 0.28, 0.8, 147 * p, 55); K.bits(0.1, 0.5, 14, 0.35, 3500, 8000); }] },
  gboom: { len: 1.2, lv: -16, takes: 3,
    steel: ['Tank goes up: shock, earth, loose plates', K => { const p = K.r(0.92, 1.08), b = K.bus({ drive: 4.5, lp: 7500, room: [1.6, 0.16] }); K.n(0, 0.02, 1, 'highpass', 1600, 0, 0.7, { to: b }); K.n(0, 0.65, 1, 'lowpass', 3600 * p, 130, 1, { to: b }); K.sub(0, 0.5, 1.1, 130 * p, 36); K.n(0.09, 0.3, 0.4, 'lowpass', 1400, 200, 0.8, { to: b }); K.bits(0.12, 0.8, 22, 0.55, 350, 2600); K.metal(0.22, 0.35, 0.12, 410 * p, { pan: K.r(-0.6, 0.6) }); K.metal(0.45, 0.25, 0.07, 560 * p, { pan: K.r(-0.6, 0.6) }); }],
    neon: ['Deep drop with a gated, glittering tail', K => { const p = K.r(0.95, 1.05), b = K.bus({ crush: 9, lp: 6500, room: [0.35, 0.3] }); K.sub(0, 0.75, 1.1, 210 * p, 38); K.o('sawtooth', 0, 0.28, 0.5, 900 * p, 45, { lp: [6000, 300] }); for (let i = 0; i < 7; i++) K.n(i * 0.075, 0.066, 0.95 * 0.78 ** i, 'bandpass', 2600 * 0.84 ** i, 0, 0.6, { to: b, rate: 0.5, pan: (i % 2 ? 0.5 : -0.5) * (i > 0) }); K.saws(0, 0.5, 0.2, hz(50), hz(38), 16, [5000, 300]); }],
    bird: ['Fuel catches: whoomp and a tall flame', K => { const p = K.r(0.93, 1.07); K.whoosh(0, 0.09, 0.5, 300, 1200, 0.9); K.sub(0.05, 0.65, 1.1, 118 * p, 36.7); K.whoosh(0.05, 0.5, 1.1, 1100 * p, 180, 0.15, { q: 0.5 }); K.fire(0.06, 1.05, 1.5, 2400, 260); K.bits(0.25, 0.85, 20, 0.35, 3000, 8000); }] },
  bigboom: { len: 2.6, lv: -12.5, takes: 2,
    steel: ['A ship dies: double shock, long thunder', K => { const b = K.bus({ drive: 6, lp: 7000, room: [2.4, 0.2] }); for (const [t, v] of [[0, 1], [0.11, 0.8]]) { K.n(t, 0.03, v, 'highpass', 1400, 0, 0.7, { to: b }); K.n(t, 1.3, v, 'lowpass', 3400, 80, 1, { to: b }); K.sub(t, 1.1, 1.1 * v, 120, 28); } K.n(0.3, 2, 0.5, 'lowpass', 320, 70, 1, { a: 0.2 }); K.bits(0.2, 1.7, 40, 0.5, 300, 2600); [0.4, 0.75, 1.15].forEach(t => K.metal(t, 0.6, 0.1, K.r(190, 420), { pan: K.r(-0.7, 0.7) })); K.o('sawtooth', 0.35, 1.3, 0.14, 130, 52, { a: 0.3, lp: [700, 200], vib: [5, 70] }); }],
    neon: ['Everything sucked in, silence, then the drop', K => { const b = K.bus({ drive: 2, room: [2.4, 0.25] }), c = K.bus({ crush: 8, lp: 6000, room: [1.6, 0.15] }); K.n(0, 0.2, 0.6, 'bandpass', 500, 6000, 1, { rise: true }); K.o('sawtooth', 0, 0.2, 0.25, 110, 880, { rise: true, lp: [500, 5000] }); const t = 0.25; K.sub(t, 1.9, 1.3, 220, 30); for (const n of [38, 45, 50, 53]) K.saws(t, 1.5, 0.3, hz(n + 12), hz(n), 18, [9000, 180], { pd: 0.12, to: b }); K.n(t, 1.4, 1, 'lowpass', 7000, 200, 0.8, { to: c, rate: 0.5 }); for (let i = 0; i < 12; i++) K.fm(t + 0.2 + i * 0.11, 0.1, 0.12 * (1 - i / 14), K.r(900, 3600), 500, 1.5, 1.5, 0.1, { pan: K.r(-0.9, 0.9) }); }],
    bird: ['Firestorm: a low gong inside the flames', K => { const b = K.bus({ room: [2.4, 0.3] }); K.sub(0, 1.5, 1.2, 147, 36.7); K.metal(0, 2.2, 0.3, 73.4, { to: b }); K.n(0, 0.04, 0.9, 'bandpass', 1200, 0, 0.6, { to: b }); K.whoosh(0, 0.9, 1.2, 1500, 140, 0.08, { q: 0.5 }); K.fire(0.03, 2.3, 1.7, 3200, 200, { to: b }); K.fire(0.5, 1.8, 0.7, 1400, 200, { a: 0.4, pan: -0.6 }); K.bits(0.3, 2, 50, 0.35, 2800, 8500); }] },
  nova: { len: 4, lv: -10.5, takes: 1,
    steel: ['Shock front: flash, half a second of pressure, rolling sky', K => { const b = K.bus({ drive: 7, lp: 8000, room: [2.4, 0.3] }); K.n(0, 0.05, 1, 'highpass', 900, 0, 0.7, { to: b }); K.sub(0, 2.4, 1.4, 110, 24); K.n(0.06, 2.4, 1, 'lowpass', 2600, 60, 1.2, { to: b, hold: 0.2 }); for (const [p, t] of [[-0.8, 0.5], [0.8, 0.8], [-0.4, 1.3], [0.5, 1.8]]) { K.n(t, 1.5, 0.6, 'lowpass', 420, 60, 1, { a: 0.15, pan: p }); K.sub(t, 0.7, 0.35, 60, 28); } K.bits(0.3, 2.6, 60, 0.35, 250, 2000); }],
    neon: ['A chord swallows the screen and opens up', K => { const b = K.bus({ drive: 1.8, room: [2.4, 0.4] }); K.n(0, 0.3, 0.7, 'bandpass', 300, 8000, 0.8, { rise: true }); K.saws(0, 0.3, 0.3, 73, 587, 12, [400, 7000], { rise: true }); const t = 0.34; K.sub(t, 2.6, 1.5, 260, 29); for (const n of [38, 50, 57, 62, 65, 69]) K.saws(t, 3, 0.3, hz(n), hz(n), 17, [11000, 200], { hold: 0.3, to: b }); K.n(t, 1.6, 0.8, 'lowpass', 12000, 200, 0.7, { to: b }); [86, 89, 93, 98, 101].forEach((n, i) => K.bell(t + 0.35 + i * 0.13, 0.9, 0.12, hz(n), { to: b, pan: i % 2 ? 0.6 : -0.6 })); }],
    bird: ['The bird calls, and the sky catches fire', K => { const b = K.bus({ room: [2.4, 0.55] }); K.cry(0, 0.5, 1.1, 900, 1480, 1150, { to: b }); K.whoosh(0, 0.45, 0.7, 250, 3000, 0.95); const t = 0.42; K.sub(t, 2.4, 1.5, 147, 27.5); K.metal(t, 3, 0.35, 73.4, { to: b }); K.whoosh(t, 1.4, 1.4, 2600, 120, 0.05, { q: 0.4 }); K.fire(t, 3.2, 2, 5000, 180, { to: b }); K.fire(t + 0.3, 2.6, 0.9, 1800, 200, { pan: 0.7, a: 0.5 }); for (const n of [50, 57, 62, 65]) K.o('sawtooth', t, 2.8, 0.1, hz(n), hz(n), { a: 0.25, lp: [1800, 300], vib: [5, 12], to: b }); K.bits(t + 0.4, 2.8, 70, 0.3, 3000, 9000); }] },
  splash: { len: 1.1, lv: -20, takes: 3,
    steel: ['Shell into the sea: slap and column', K => { const b = K.bus({ drive: 2, room: [0.35, 0.2] }); K.sub(0, 0.3, 0.9, 130, 42); K.n(0, 0.06, 0.9, 'bandpass', 1300, 500, 0.6, { to: b }); K.n(0.05, 0.9, 0.7, 'bandpass', 900, 3200, 0.5, { to: b, a: 0.14 }); K.bits(0.35, 0.65, 24, 0.3, 1200, 4200); }],
    neon: ['Liquid drop with a bubble trail', K => { K.sub(0, 0.35, 0.9, 240, 50); K.n(0, 0.5, 0.5, 'lowpass', 5000, 300, 1); for (let i = 0; i < 7; i++) { const f = K.r(300, 900); K.o('sine', 0.12 + i * 0.07, 0.07, 0.25 * 0.85 ** i, f, f * 2.1, { pan: K.r(-0.6, 0.6) }); } }],
    bird: ['Hot iron quenched: hiss and steam', K => { K.sub(0, 0.3, 0.7, 120, 45); K.n(0, 0.95, 0.8, 'highpass', 1800, 5200, 0.5, { a: 0.04 }); K.fire(0.02, 0.8, 0.6, 2400, 900); }] },

  /* the enemy: darker than the ship's own guns, so a shot at you never sounds like one of yours */
  gun: { len: 0.22, lv: -25, takes: 4,
    steel: ['Short flak bark', K => { const p = K.r(0.9, 1.1), b = K.bus({ drive: 3, lp: 3600, room: [0.35, 0.18] }); K.n(0, 0.07, 1, 'bandpass', 950 * p, 380, 0.8, { to: b }); K.o('triangle', 0, 0.07, 0.8, 250 * p, 90, { to: b }); }],
    neon: ['Hollow pulse, an octave under yours', K => { const p = K.r(0.97, 1.03); K.fm(0, 0.13, 0.6, 330 * p, 165 * p, 0.5, 2.2, 0.3, { lp: [2600, 700] }); K.o('square', 0, 0.06, 0.15, 660 * p, 220, { lp: [1800, 500] }); }],
    bird: ['Coal spat from a furnace', K => { const p = K.r(0.9, 1.1); K.whoosh(0, 0.16, 1, 1000 * p, 320, 0.1, { q: 0.9 }); K.sub(0, 0.09, 0.5, 210 * p, 90); K.bits(0.02, 0.1, 4, 0.4, 1500, 3500); }] },
  cannon: { len: 0.9, lv: -18.5, takes: 3,
    steel: ['Heavy gun: recoil, then the breech', K => { const p = K.r(0.94, 1.06), b = K.bus({ drive: 5, lp: 5000, room: [1.6, 0.14] }); K.n(0, 0.02, 1, 'highpass', 1200, 0, 0.7, { to: b }); K.n(0, 0.3, 1, 'lowpass', 2200 * p, 160, 1, { to: b }); K.sub(0, 0.34, 1, 120 * p, 40); K.metal(0.3, 0.09, 0.14, 480); K.metal(0.42, 0.12, 0.1, 330); }],
    neon: ['Charged slug: thick and round', K => { const p = K.r(0.96, 1.04), b = K.bus({ room: [0.35, 0.25] }); K.fm(0, 0.35, 0.8, 300 * p, 55, 1, 4, 0.3, { lp: [4200, 300], to: b }); K.sub(0, 0.4, 0.8, 160, 42); K.o('sine', 0.05, 0.3, 0.12, 1175 * p, 294, { to: b }); }],
    bird: ['Dragon\'s cough', K => { const p = K.r(0.93, 1.07), b = K.bus({ drive: 2.5, lp: 3500, room: [0.35, 0.3] }); K.o('sawtooth', 0, 0.28, 0.5, 95 * p, 52, { to: b, lp: [900, 250], vib: [31, 180] }); K.fire(0, 0.5, 1.2, 2200, 300, { to: b }); K.sub(0, 0.35, 0.9, 130, 45); }] },
  rocket: { len: 1.1, lv: -20, takes: 3,
    steel: ['Launch tube, booster, gone', K => { const b = K.bus({ drive: 3, lp: 7000, room: [0.35, 0.2] }); K.sub(0, 0.12, 0.7, 140, 60); K.n(0, 0.95, 0.9, 'bandpass', 450, 2400 * K.r(0.9, 1.1), 0.6, { to: b, a: 0.07 }); K.o('sawtooth', 0.02, 0.8, 0.22, 65, 130, { to: b, lp: [500, 900], vib: [23, 90] }); }],
    neon: ['Rising tone with a tail of static', K => { const b = K.bus({ crush: 10, lp: 7000 }); K.fm(0, 0.7, 0.45, 196, 1175, 2, 1.8, 0.3, { a: 0.03 }); K.n(0, 0.9, 0.5, 'bandpass', 700, 4500, 0.8, { to: b, rate: 0.5, a: 0.08 }); }],
    bird: ['Screaming firework', K => { K.fire(0, 0.95, 1, 5200, 900); K.o('triangle', 0.02, 0.8, 0.28, 700, 1900 * K.r(0.95, 1.05), { a: 0.06, vib: [17, 60] }); K.o('triangle', 0.02, 0.8, 0.12, 1060, 2870, { a: 0.06, vib: [17, 60] }); }] },
  warn: { len: 2.9, lv: -15, takes: 1,
    steel: ['Hand-cranked siren and a hull alarm', K => { const b = K.bus({ drive: 2.5, lp: 3800, room: [2.4, 0.35] }); for (const k of [1, 1.335]) { K.o('sawtooth', 0, 1.25, 0.32, 150 * k, 466 * k, { to: b, a: 0.3, hold: 0.8, lp: [900, 2600], pd: 1 }); K.o('sawtooth', 1.15, 1.6, 0.32, 466 * k, 175 * k, { to: b, a: 0.1, hold: 0.2, lp: [2600, 700] }); } [0, 0.7, 1.4, 2.1].forEach(t => K.o('square', t, 0.3, 0.24, 147, 147, { to: b, hold: 0.22, lp: [1100, 1100] })); }],
    neon: ['Two-tone alert, each pass brighter', K => { const b = K.bus({ room: [1.6, 0.3] }); for (let i = 0; i < 4; i++) { const t = i * 0.66; K.saws(t, 0.3, 0.6, hz(69), hz(69), 9, [1100 + i * 1400, 900 + i * 900], { hold: 0.2, to: b }); K.saws(t + 0.3, 0.32, 0.6, hz(63), hz(63), 9, [1100 + i * 1400, 700 + i * 700], { hold: 0.18, to: b }); K.sub(t, 0.4, 0.8, 110, 36.7); } }],
    bird: ['Raven\'s call over war drums', K => { const b = K.bus({ room: [2.4, 0.5] }); [0, 0.34, 0.68, 1.36, 1.7, 2.04].forEach((t, i) => { K.sub(t, 0.5, i % 3 ? 0.8 : 1.2, 130, 55, { to: b }); K.n(t, 0.05, 0.4, 'lowpass', 1200, 300, 0.7, { to: b }); }); K.cry(0.1, 0.55, 1, 620, 800, 470, { to: b }); K.cry(1.45, 0.75, 1.2, 620, 860, 400, { to: b }); for (const n of [38, 39]) K.o('sawtooth', 0, 2.6, 0.22, hz(n), hz(n), { a: 0.6, hold: 1.2, lp: [300, 900], to: b }); }] },
  horn: { len: 3, lv: -15, takes: 1,
    steel: ['Battleship horn, echoing off the cliffs', K => { const b = K.bus({ drive: 2.2, lp: 1500, room: [2.4, 0.6] }); for (const [f, v] of [[55, 0.5], [73.4, 0.5], [73.9, 0.3], [110, 0.3]]) K.o('sawtooth', 0, 2.1, v, f * 0.95, f, { to: b, a: 0.14, hold: 1.5, pd: 0.25, lp: [500, 1100] }); K.n(0, 2, 0.14, 'bandpass', 500, 400, 0.6, { to: b, a: 0.2 }); }],
    neon: ['Giant brass: one low, slowly opening chord', K => { const b = K.bus({ drive: 2.5, room: [2.4, 0.35] }); for (const n of [26, 38, 45]) K.saws(0, 2.3, 0.45, hz(n), hz(n), 13, [250, 2600], { a: 0.05, hold: 1.1, to: b }); K.sub(0, 1.4, 0.9, 73, 36.7, { hold: 0.6 }); }],
    bird: ['War horn of bone, bending up to its note', K => { const b = K.bus({ room: [2.4, 0.6] }); for (const [k, v] of [[1, 0.6], [2, 0.35], [3, 0.3], [4, 0.14], [5, 0.1]]) K.o('triangle', 0, 2.1, v, 98 * k, 110 * k, { to: b, a: 0.25, hold: 1.2, pd: 0.5, vib: [4.5, 14] }); K.o('sawtooth', 0, 2.1, 0.16, 98, 110, { to: b, a: 0.3, hold: 1.2, pd: 0.5, lp: [400, 1300] }); K.n(0, 2, 0.1, 'bandpass', 900, 700, 1, { to: b, a: 0.3 }); }] },
  spool: { len: 2.3, lv: -18, takes: 1,
    steel: ['Six big engines catch, one by one', K => { const b = K.bus({ drive: 3, lp: 2600, room: [0.35, 0.2] }); for (let i = 0; i < 6; i++) { const t = i * 0.16; K.n(t, 0.06, 0.5, 'lowpass', 1400, 300, 0.7, { to: b, pan: (i - 2.5) / 3 }); K.o('sawtooth', t, 2.1 - t, 0.22, 26 + i, 74 + i * 1.7, { to: b, a: 0.1, hold: 1, pd: 1.3, lp: [300, 1300], pan: (i - 2.5) / 3 }); } }],
    neon: ['Reactor start: a growl that tightens', K => { const b = K.bus({ room: [1.6, 0.2] }); K.fm(0, 2.1, 0.7, 36.7, 147, 1, 5, 2, { a: 0.3, hold: 1.2, lp: [300, 3200], q: 5, to: b }); K.saws(0, 2.1, 0.25, 73.4, 294, 15, [300, 4000], { a: 0.5, hold: 1, to: b }); K.n(0, 2, 0.25, 'bandpass', 300, 5000, 3, { rise: true }); }],
    bird: ['Great wings unfold and begin to beat', K => { const b = K.bus({ room: [1.6, 0.3] }); [0, 0.55, 0.98, 1.32, 1.6, 1.84].forEach((t, i) => { K.whoosh(t, 0.36, 0.7 + i * 0.1, 240, 800, 0.4, { q: 0.6, to: b }); K.sub(t + 0.1, 0.25, 0.7, 90, 42); }); K.fire(0, 2.1, 0.6, 300, 1800, { a: 1.4 }); }] },

  /* the ship, and what it wins: bright, in tune with the music */
  die: { len: 2.2, lv: -12, takes: 1,
    steel: ['Torn metal, a falling engine, the blast', K => { const b = K.bus({ drive: 5, lp: 7500, room: [2.4, 0.2] }); K.metal(0, 0.5, 0.4, 340); K.n(0, 0.04, 1, 'highpass', 1500, 0, 0.7, { to: b }); K.o('sawtooth', 0, 0.9, 0.4, 520, 70, { to: b, lp: [3500, 300], vib: [13, 90] }); K.n(0, 1.2, 1, 'lowpass', 4000, 110, 1, { to: b }); K.sub(0, 1, 1.1, 140, 30); K.bits(0.2, 1.4, 34, 0.5, 400, 3000); }],
    neon: ['Signal lost: the sound itself breaks', K => { const b = K.bus({ crush: 5, lp: 6000, room: [1.6, 0.3] }); for (const n of [62, 65, 69]) K.saws(0, 1.4, 0.3, hz(n), hz(n - 26), 20, [8000, 250], { to: b }); K.sub(0, 1.2, 1.1, 200, 30); for (let i = 0; i < 9; i++) K.n(0.05 + i * i * 0.014, 0.05, 0.8 * (1 - i / 11), 'bandpass', K.r(700, 4000), 0, 1, { to: b, rate: 0.35, pan: K.r(-0.8, 0.8) }); }],
    bird: ['A last cry, and the fire goes out', K => { const b = K.bus({ room: [2.4, 0.6] }); K.cry(0, 1.05, 1.5, 1350, 1500, 420, { to: b }); K.sub(0, 1.1, 1.1, 147, 32); K.fire(0, 1.9, 1.5, 4200, 160, { to: b }); K.bits(0.5, 1.5, 24, 0.3, 3000, 8000); }] },
  rebirth: { len: 2, lv: -15, takes: 1,
    steel: ['Parts slam home, shields engage', K => { const b = K.bus({ drive: 2.5, room: [0.35, 0.25] }); K.n(0, 0.85, 0.6, 'lowpass', 300, 5000, 1, { rise: true, to: b }); [0.3, 0.52, 0.68, 0.8].forEach((t, i) => { K.metal(t, 0.16, 0.25, 420 + i * 130, { pan: i % 2 ? 0.5 : -0.5 }); K.sub(t, 0.12, 0.5, 130, 60); }); K.sub(0.88, 0.5, 1.1, 150, 42); K.metal(0.88, 0.7, 0.35, 620); K.o('sawtooth', 0.88, 0.9, 0.2, 147, 294, { lp: [700, 2400], to: b, a: 0.05 }); }],
    neon: ['Played backwards into a major chord', K => { const b = K.bus({ room: [1.6, 0.4] }); K.n(0, 0.8, 0.7, 'bandpass', 300, 8000, 0.8, { rise: true }); K.saws(0, 0.8, 0.4, 73.4, 587, 14, [300, 8000], { rise: true, to: b }); for (const n of [50, 62, 66, 69, 74]) K.saws(0.82, 1, 0.32, hz(n), hz(n), 10, [7500, 700], { to: b }); K.sub(0.82, 0.5, 1, 180, 36.7); K.bell(0.84, 0.9, 0.3, hz(86), { to: b }); }],
    bird: ['Embers gather, one wingbeat, the cry', K => { const b = K.bus({ room: [2.4, 0.5] }); K.fire(0, 0.85, 1.4, 300, 6000, { rise: true }); for (let i = 0; i < 20; i++) K.bits(0.8 * (i / 20) ** 0.6, 0.02, 1, 0.15 + i * 0.025, 3000, 8000); K.whoosh(0.72, 0.4, 1, 260, 1000, 0.4, { q: 0.6 }); K.sub(0.84, 0.6, 1.1, 147, 42); K.cry(0.9, 0.62, 1.4, 900, 1600, 1180, { to: b }); for (const n of [50, 57, 62, 66]) K.o('triangle', 0.86, 1, 0.2, hz(n), hz(n), { a: 0.05, to: b }); }] },
  medal: { len: 0.6, lv: -21, takes: 1, steps: 11,
    steel: ['Struck coin, one note higher each time', (K, k) => { const f = hz(chainNote(k)); K.n(0, 0.006, 0.4, 'highpass', 5000); K.bell(0, 0.4, 0.5, f); K.metal(0, 0.12, 0.08, f * 1.5); K.bell(0.055, 0.4, 0.3, f * 1.5); }],
    neon: ['Glassy pluck with a fast echo', (K, k) => { const f = hz(chainNote(k)); [0, 0.07, 0.14].forEach((t, i) => K.fm(t, 0.2, 0.5 * 0.45 ** i, f, f, 2, 1.2, 0.02, { pan: [0, 0.6, -0.6][i] })); K.saws(0, 0.09, 0.2, f, f, 8, [6000, 1200]); }],
    bird: ['Small glowing bell, warm underneath', (K, k) => { const f = hz(chainNote(k)), b = K.bus({ room: [0.35, 0.35] }); K.o('triangle', 0, 0.35, 0.45, f / 2, f / 2, { a: 0.004, to: b }); K.bell(0, 0.5, 0.4, f, { a: 0.003, to: b }); K.bits(0.02, 0.25, 4 + k, 0.12, 5000, 10000); }] },
  medalLost: { len: 0.7, lv: -21, takes: 1,
    steel: ['Coin drops and rolls away', K => { [0, 0.13, 0.22, 0.285, 0.33, 0.36].forEach((t, i) => K.metal(t, 0.14, 0.4 * 0.72 ** i, 1900 - i * 40)); K.sub(0, 0.12, 0.3, 160, 80); }],
    neon: ['The chord sags and dims', K => { for (const n of [69, 74]) K.saws(0, 0.55, 0.4, hz(n), hz(n - 7), 12, [3500, 250]); }],
    bird: ['A flame pinched out', K => { K.o('triangle', 0, 0.4, 0.5, hz(69), hz(62), { a: 0.01 }); K.n(0.05, 0.5, 0.4, 'highpass', 2500, 5500, 0.6, { a: 0.03 }); }] },
  power: { len: 1.1, lv: -16.5, takes: 1,
    steel: ['New barrel locked in: slam, ratchet, bolt', K => { const b = K.bus({ drive: 3, room: [0.35, 0.25] }); K.sub(0, 0.2, 1, 150, 50); K.metal(0, 0.18, 0.4, 380, { to: b }); [0.16, 0.22, 0.28, 0.34].forEach((t, i) => K.metal(t, 0.04, 0.16 + i * 0.03, 1100 + i * 170)); K.n(0.14, 0.34, 0.35, 'bandpass', 500, 4000, 1.5, { rise: true }); K.sub(0.5, 0.3, 1, 170, 48); K.metal(0.5, 0.45, 0.45, 560, { to: b }); K.n(0.5, 0.03, 0.8, 'highpass', 2000, 0, 0.7, { to: b }); }],
    neon: ['Filter opens upward into a power chord', K => { const b = K.bus({ room: [0.35, 0.3] }); K.saws(0, 0.4, 0.5, 147, 294, 12, [300, 7000], { rise: true, to: b }); for (const n of [50, 62, 69, 74]) K.saws(0.38, 0.6, 0.35, hz(n), hz(n), 10, [9000, 900], { to: b }); K.sub(0.38, 0.35, 0.9, 190, 36.7); K.fm(0.38, 0.3, 0.2, hz(86), hz(86), 2, 1.5, 0.05); }],
    bird: ['The fire is fed: whoomp, and three bells', K => { const b = K.bus({ room: [1.6, 0.3] }); K.whoosh(0, 0.25, 0.9, 250, 1800, 0.85, { q: 0.7 }); K.sub(0.2, 0.4, 1, 147, 50); K.fire(0.2, 0.75, 1, 5000, 500); [74, 81, 86].forEach((n, i) => K.bell(0.22 + i * 0.075, 0.6, 0.35, hz(n), { to: b })); }] },
  novaget: { len: 1.2, lv: -17, takes: 1,
    steel: ['Heavy round slides into the chamber', K => { const b = K.bus({ drive: 2.5, room: [0.35, 0.3] }); K.n(0, 0.3, 0.5, 'bandpass', 700, 300, 2, { to: b, a: 0.06 }); K.metal(0.02, 0.2, 0.15, 240); K.sub(0.32, 0.45, 1.2, 110, 36); K.metal(0.32, 0.5, 0.35, 210, { to: b }); K.metal(0.5, 0.12, 0.2, 760); }],
    neon: ['Dark matter orb, wobbling into place', K => { const b = K.bus({ room: [1.6, 0.35] }); K.saws(0, 0.95, 0.5, 73.4, 73.4, 16, [2600, 200], { to: b }); K.fm(0, 0.95, 0.5, 147, 147, 1.005, 3, 0.2, { lp: [3000, 300], to: b }); K.sub(0, 0.6, 0.9, 147, 36.7); K.bell(0.1, 0.7, 0.18, hz(89), { to: b }); K.bell(0.2, 0.7, 0.18, hz(93), { to: b }); }],
    bird: ['A sleeping sun is taken aboard', K => { const b = K.bus({ room: [1.6, 0.5] }); for (const n of [50, 57, 65]) K.o('triangle', 0, 1, 0.35, hz(n) * 0.94, hz(n), { a: 0.12, hold: 0.25, pd: 0.2, vib: [5, 14], to: b }); K.fire(0, 0.9, 0.6, 1400, 300); K.metal(0.05, 1, 0.14, 147, { to: b }); K.sub(0.04, 0.5, 0.8, 110, 36.7); }] },
  extend: { len: 1.8, lv: -16, takes: 1,
    steel: ['Brass salute, two notes and a drum', K => { const b = K.bus({ drive: 1.5, lp: 5200, room: [1.6, 0.35] }); for (const [t, ns, d] of [[0, [62, 69], 0.2], [0.2, [62, 69], 0.14], [0.34, [66, 69, 74], 1]]) { for (const n of ns) for (const q of [-7, 7]) K.o('sawtooth', t, d, 0.28, hz(n), hz(n), { a: 0.025, hold: d * 0.45, lp: [1200, 3200], det: q, pan: q / 14, to: b }); K.sub(t, 0.3, 0.7, 140, 60); } }],
    neon: ['Arpeggio racing up into a held shine', K => { const b = K.bus({ room: [1.6, 0.35] }); [62, 66, 69, 74, 78, 81, 86].forEach((n, i) => K.saws(i * 0.06, 0.22, 0.4, hz(n), hz(n), 9, [7000, 1000], { to: b })); for (const n of [74, 78, 81, 86]) K.saws(0.42, 1, 0.18, hz(n), hz(n), 12, [8000, 900], { to: b }); K.sub(0.42, 0.4, 0.7, 150, 73.4); }],
    bird: ['One more life: the cry and a rising choir', K => { const b = K.bus({ room: [2.4, 0.5] }); K.cry(0.28, 0.5, 0.9, 1000, 1600, 1250, { to: b }); [[62, 0], [66, 0.1], [69, 0.2], [74, 0.3]].forEach(([n, t]) => { for (const q of [-8, 8]) K.o('sawtooth', t, 1.4 - t, 0.14, hz(n), hz(n), { a: 0.12, hold: 0.5, lp: [1500, 1900], det: q, vib: [5.5, 10], to: b }); K.bell(t, 0.9, 0.25, hz(n + 12), { to: b }); }); }] },
  cancel: { len: 1, lv: -21, takes: 1,
    steel: ['A rain of spent casings', K => { for (let i = 0; i < 20; i++) K.metal(i * 0.035 + K.r(0, 0.02), 0.11, 0.2 * (1 - i / 28), K.r(1500, 2900), { pan: K.r(-0.9, 0.9) }); }],
    neon: ['Bullets turned to points: a falling glitter', K => { for (let i = 0; i < 18; i++) K.fm(i * 0.036, 0.13, 0.3 * (1 - i / 26), hz([98, 96, 93, 91, 89, 86][i % 6] - 12 * (i % 2)), 0, 1, 0.9, 0.05, { pan: i % 2 ? 0.7 : -0.7 }); }],
    bird: ['Sparks drifting upward and out', K => { const b = K.bus({ room: [1.6, 0.4] }); K.bits(0, 0.8, 50, 0.6, 3500, 10000); [81, 86, 89, 93, 98].forEach((n, i) => K.bell(i * 0.09, 0.4, 0.14, hz(n), { to: b, pan: (i - 2) / 3 })); K.whoosh(0, 0.8, 0.3, 1500, 7000, 0.4); }] },
  tick: { len: 0.1, lv: -27, takes: 1,
    steel: ['Cockpit switch', K => { K.n(0, 0.008, 0.9, 'bandpass', 2600, 0, 1.4); K.metal(0.002, 0.04, 0.2, 1900); K.o('sine', 0, 0.03, 0.4, 320, 180); }],
    neon: ['Clean digital blip', K => K.fm(0, 0.06, 0.5, hz(86), hz(86), 2, 0.6, 0.02)],
    bird: ['Wood block, softly', K => { K.o('sine', 0, 0.06, 0.6, 980, 880); K.o('sine', 0, 0.04, 0.25, 2480, 2300); }] },
};

/* ---------- 'pure': the Firebird without chords. Nothing stacked, nothing held on a note: fire, air, thuds, and single tones that always glide, so it has no key and fits any music.
   Only the events whose Firebird sound has a chord or a held note have one of their own; everywhere else the Firebird's is used as it is */
const PURE = {
  lance: ['One thin dart of light, falling', K => { const p = K.r(0.97, 1.03); K.o('triangle', 0, 0.12, 0.5, 1500 * p, 420); K.whoosh(0, 0.09, 0.8, 5200, 2000, 0.1); }],
  arc: ['Whip of fire: hiss and crackle, no hum', K => { K.fire(0, 1, 0.9, 5200, 4200, { hold: 0.8 }); K.fire(0, 1, 0.7, 420, 360, { hold: 0.8 }); K.bits(0, 0.95, 50, 0.8, 2500, 8000); }],
  charge: ['Drawing breath: only air, embers, one rising tone', K => { K.fire(0, 1.38, 1, 500, 5200, { rise: true }); K.whoosh(0, 1.38, 0.5, 300, 3800, 0.95, { q: 1.4 }); K.o('triangle', 0, 1.38, 0.22, 110, 1250, { rise: true }); for (let i = 0; i < 22; i++) K.bits(1.3 * (1 - (1 - i / 22) ** 2), 0.02, 1, 0.1 + i * 0.03, 3000, 8000); }],
  beam: ['One cry, and a torrent of flame', K => { const b = K.bus({ room: [1.6, 0.4] }); K.cry(0, 0.8, 1.5, 1050, 1560, 640, { to: b }); K.n(0, 0.03, 0.8, 'highpass', 1800, 0, 0.7, { to: b }); K.fire(0, 1.35, 1.5, 6500, 280, { to: b }); K.whoosh(0, 0.9, 0.9, 2400, 260, 0.08, { q: 0.5, to: b }); K.sub(0, 0.8, 1, 150, 34); }],
  hitm: ['Dull iron and a spray of sparks', K => { const p = K.r(0.92, 1.08); K.n(0, 0.05, 0.9, 'bandpass', 1500 * p, 800, 2); K.o('triangle', 0, 0.04, 0.4, 700 * p, 260); K.bits(0.004, 0.13, 7, 0.8, 3500, 9000); }],
  bigboom: ['Firestorm without the gong', K => { const b = K.bus({ room: [2.4, 0.3] }); K.sub(0, 1.5, 1.3, 150, 32); K.n(0, 0.04, 1, 'bandpass', 1200, 0, 0.6, { to: b }); K.whoosh(0, 0.9, 1.3, 1500, 140, 0.08, { q: 0.5 }); K.fire(0.03, 2.3, 1.8, 3200, 200, { to: b }); K.fire(0.5, 1.8, 0.8, 1400, 200, { a: 0.4, pan: -0.6 }); K.sub(0.34, 0.7, 0.6, 90, 30); K.bits(0.3, 2, 50, 0.35, 2800, 8500); }],
  nova: ['The bird calls, then nothing but fire and thunder', K => { const b = K.bus({ room: [2.4, 0.5] }); K.cry(0, 0.5, 1.1, 900, 1480, 560, { to: b }); K.whoosh(0, 0.45, 0.7, 250, 3000, 0.95); const t = 0.42; K.sub(t, 2.4, 1.6, 150, 25); K.n(t, 0.05, 0.9, 'highpass', 900, 0, 0.7, { to: b }); K.whoosh(t, 1.4, 1.5, 2600, 120, 0.05, { q: 0.4 }); K.fire(t, 3.3, 2.2, 5000, 180, { to: b }); K.fire(t + 0.3, 2.7, 1, 1800, 200, { pan: 0.7, a: 0.5 }); K.n(t + 0.5, 2.4, 0.6, 'lowpass', 380, 70, 1, { a: 0.3, pan: -0.5 }); K.bits(t + 0.4, 2.8, 70, 0.3, 3000, 9000); }],
  rocket: ['Firework with a single whistle', K => { K.fire(0, 0.95, 1.1, 5200, 900); K.o('triangle', 0.02, 0.7, 0.2, 600, 2300 * K.r(0.95, 1.05), { a: 0.06 }); K.whoosh(0, 0.8, 0.5, 700, 4000, 0.3); }],
  warn: ['War drums and a raven, no drone', K => { const b = K.bus({ room: [2.4, 0.45] }); [0, 0.34, 0.68, 1.36, 1.7, 2.04].forEach((t, i) => { K.sub(t, 0.45, i % 3 ? 0.8 : 1.2, 140, 48, { to: b }); K.n(t, 0.06, 0.6, 'lowpass', 1600, 300, 0.7, { to: b }); }); K.cry(0.1, 0.55, 1, 620, 800, 430, { to: b }); K.cry(1.45, 0.75, 1.2, 620, 860, 260, { to: b }); K.fire(0, 2.5, 0.5, 300, 2200, { a: 2 }); }],
  horn: ['A beast\'s roar in place of the horn', K => { const b = K.bus({ drive: 2, lp: 2600, room: [2.4, 0.5] }); K.o('sawtooth', 0, 2, 0.5, 150, 34, { to: b, a: 0.2, hold: 0.5, lp: [1500, 260], vib: [27, 260] }); K.fire(0, 2.1, 1.4, 1500, 300, { to: b, a: 0.25, hold: 0.5 }); K.whoosh(0, 1.8, 0.9, 700, 220, 0.25, { q: 0.8, to: b }); }],
  rebirth: ['Embers gather, one wingbeat, the cry', K => { const b = K.bus({ room: [2.4, 0.45] }); K.fire(0, 0.85, 1.5, 300, 6000, { rise: true }); for (let i = 0; i < 20; i++) K.bits(0.8 * (i / 20) ** 0.6, 0.02, 1, 0.15 + i * 0.025, 3000, 8000); K.whoosh(0.72, 0.4, 1.1, 260, 1000, 0.4, { q: 0.6 }); K.sub(0.84, 0.6, 1.1, 150, 40); K.cry(0.9, 0.62, 1.4, 900, 1600, 620, { to: b }); K.fire(0.88, 0.9, 0.7, 4200, 400); }],
  medal: ['A spark that flicks up, higher each time', (K, k) => { const f = 900 * 1.11 ** k; K.o('sine', 0, 0.11, 0.55, f, f * 1.7, { a: 0.002 }); K.n(0, 0.012, 0.4, 'highpass', 5000); K.bits(0.03, 0.2, 5 + k, 0.3, 4500, 10000); }],
  power: ['The fire is fed: breath in, whoomp, flare', K => { const b = K.bus({ room: [0.35, 0.3] }); K.whoosh(0, 0.25, 0.9, 250, 1800, 0.85, { q: 0.7 }); K.sub(0.2, 0.45, 1.1, 150, 46); K.fire(0.2, 0.8, 1.3, 5500, 500, { to: b }); K.o('triangle', 0.2, 0.3, 0.3, 380, 1700, { a: 0.02 }); K.bits(0.28, 0.6, 22, 0.5, 3500, 9000); }],
  novaget: ['A coal dropped into the furnace', K => { const b = K.bus({ room: [1.6, 0.3] }); K.whoosh(0, 0.22, 0.8, 1600, 300, 0.7, { q: 0.9 }); K.sub(0.2, 0.6, 1.3, 130, 34); K.n(0.2, 0.06, 0.8, 'lowpass', 1400, 300, 0.8, { to: b }); K.fire(0.24, 0.85, 1.3, 1500, 260, { to: b }); K.bits(0.3, 0.6, 12, 0.3, 2500, 7000); }],
  extend: ['The cry, and two strong wingbeats', K => { const b = K.bus({ room: [2.4, 0.4] }); K.whoosh(0, 0.34, 1, 260, 950, 0.45, { q: 0.6 }); K.sub(0.1, 0.3, 0.9, 120, 46); K.whoosh(0.32, 0.36, 1.1, 280, 1200, 0.45, { q: 0.6 }); K.sub(0.43, 0.35, 1, 130, 46); K.cry(0.5, 0.7, 1.4, 1000, 1650, 600, { to: b }); K.fire(0.45, 1.1, 0.6, 4500, 500); K.bits(0.6, 0.9, 20, 0.35, 4000, 9500); }],
  cancel: ['Sparks drifting upward and out', K => { const b = K.bus({ room: [1.6, 0.35] }); K.bits(0, 0.85, 70, 0.8, 3500, 10000, { to: b }); K.whoosh(0, 0.85, 0.5, 1200, 7500, 0.35); }],
};
for (const id in PURE) SOUNDS[id].pure = PURE[id];

/* ---------- 'rec': recordings for the crack, the body and the debris, over the kit's own bass and fire. [what it is, recipe, the files it needs] */
const one = (K, list) => list[K.take % list.length], V = (K, d = 0.05) => K.r(1 - d, 1 + d);
const HITS = ['wood_hit_03', 'wood_hammer_01', 'wood_hit_01', 'wood_hit_07'], CLANGS = ['metal_hit_01', 'hammer_04', 'metal_hit_04', 'hammer_01'], BANGS = ['bang_04', 'bang_07', 'bang_01', 'bang_06'], CRUNCH = ['explosionCrunch_000', 'explosionCrunch_001', 'explosionCrunch_003'], CRACKS = ['bang_09', 'cannon_02', 'fw_06'], GUNS = ['shot_01', 'shot_03', 'shot_02'], CANNONS = ['cannon_02', 'cannon_01', 'cannon_05'];
const SPARKS = ['spark', 'continuousspark'];
const REC = {
  scatter: ['Real bang, thinned to a bright snap', K => { K.rec(0, one(K, GUNS), 1, { d: 0.06, hp: 900, rate: 1.7 * V(K, 0.06) }); K.o('triangle', 0, 0.04, 0.25, 900, 380); }, GUNS],
  seeker: ['A swish, and a struck match as the motor', K => { K.rec(0, 'swish_10', 0.6, { rate: V(K, 0.1) }); K.rec(0.06, 'ignition', 1, { d: 0.5, from: 0.3, rate: 1.25 * V(K, 0.08) }); K.sub(0.05, 0.2, 0.35, 140, 60); }, ['swish_10', 'ignition']],
  arc: ['Real sparks from a Tesla coil', K => { const b = K.bus({ drive: 5, lp: 8000, room: [0.35, 0.15] }); for (let t = 0; t < 0.95; t += K.r(0.03, 0.1)) K.rec(t, SPARKS[K.r(0, 2) | 0], K.r(0.35, 1), { to: b, rate: K.r(0.6, 1.25), d: Math.min(1.05 - t, K.r(0.05, 0.2)), pan: K.r(-0.6, 0.6) }); K.fire(0, 1, 0.5, 420, 360, { hold: 0.8 }); }, SPARKS],
  charge: ['Fire and Tesla sparks, ever denser', K => { K.rec(0, 'fire_crackling', 1, { d: 1.38, hp: 250, rate: 1.4, rise: true }); for (let i = 0; i < 24; i++) { const u = i / 24; K.rec(1.3 * (1 - (1 - u) ** 2), SPARKS[i % 2], 0.06 + 0.5 * u * u, { d: 0.07, rate: 0.8 + 0.7 * u, pan: K.r(-0.6, 0.6) }); } K.whoosh(0, 1.38, 0.5, 300, 3800, 0.95, { q: 1.4 }); K.o('triangle', 0, 1.38, 0.2, 110, 1250, { rise: true }); }, ['fire_crackling', ...SPARKS]],
  beam: ['The cry over a slowed blast and real fire', K => { const b = K.bus({ drive: 1.8, room: [1.6, 0.3] }); K.cry(0, 0.8, 1.2, 1050, 1560, 640, { to: b }); K.rec(0, 'fw_04', 0.9, { to: b, rate: 0.7 }); K.rec(0, 'swish_3', 0.5, { rate: 0.6 }); K.rec(0.05, 'ignition', 0.7, { to: b, from: 0.2, rate: 0.7 }); K.rec(0.1, 'fire_crackling', 0.6, { to: b, hp: 200, d: 1.4 }); K.fire(0, 1.3, 0.7, 6000, 280, { to: b }); K.sub(0, 0.8, 0.9, 150, 34); }, ['fw_04', 'swish_3', 'ignition', 'fire_crackling']],
  hit: ['Real knock on wood, cut short', K => { K.rec(0, one(K, HITS), 1, { d: 0.08, rate: 1.15 * V(K, 0.08) }); }, HITS],
  hitm: ['Hammer on metal, damped', K => { K.rec(0, one(K, CLANGS), 1, { d: 0.14, rate: V(K, 0.08) }); K.o('triangle', 0, 0.05, 0.4, 260, 110); }, CLANGS],
  boom: ['Real bang, splinters, a short bass', K => { const b = K.bus({ drive: 1.5, room: [0.35, 0.2] }); K.rec(0, one(K, BANGS), 1, { to: b, rate: V(K) }); K.sub(0, 0.28, 0.7, 150, 48); K.rec(0.07, K.take % 2 ? 'metal_falling_02' : 'wood_breaking_01', 0.22, { pan: K.r(-0.5, 0.5), d: 0.45, rate: V(K, 0.1) }); }, [...BANGS, 'metal_falling_02', 'wood_breaking_01']],
  gboom: ['Real bang over a crunching body, plates', K => { const b = K.bus({ drive: 2, room: [1.6, 0.12] }); K.rec(0, one(K, CRACKS), 0.9, { to: b, rate: 0.85 * V(K) }); K.rec(0, one(K, CRUNCH), 0.7, { to: b, hp: 110, rate: V(K) }); K.sub(0, 0.45, 0.45, 125, 36); K.rec(0.2, K.take % 2 ? 'metal_sheet_03' : 'metal_sheet_01', 0.25, { pan: K.r(-0.6, 0.6), rate: 0.8 }); K.fire(0.1, 0.9, 0.3, 2200, 260); }, [...CRACKS, ...CRUNCH, 'metal_sheet_01', 'metal_sheet_03']],
  bigboom: ['Three recorded blasts, torn metal, long rumble', K => { const b = K.bus({ drive: 2.5, room: [2.4, 0.22] }); K.rec(0, 'fw_04', 0.9, { to: b, rate: 0.75 * V(K) }); K.rec(0, 'explosionCrunch_004', 0.7, { to: b, hp: 90, rate: 0.85 }); K.rec(0.13, 'mechanical_explosion', 0.6, { to: b, rate: 0.7 }); K.rec(0.3, 'lowFrequency_explosion_000', 0.35, { hp: 50, rate: 0.6 }); K.sub(0, 1.1, 0.7, 125, 30); K.rec(0.45, 'metal_falling_01', 0.25, { pan: 0.5, rate: 0.75 }); K.rec(0.8, 'metal_sheet_03', 0.2, { pan: -0.6, rate: 0.6 }); K.fire(0.1, 2.3, 0.5, 2400, 200); }, ['fw_04', 'explosionCrunch_004', 'mechanical_explosion', 'lowFrequency_explosion_000', 'metal_falling_01', 'metal_sheet_03']],
  nova: ['The cry, then slowed-down blasts rolling away', K => { const b = K.bus({ drive: 2.5, room: [2.4, 0.4] }); K.cry(0, 0.5, 1, 900, 1480, 560, { to: b }); K.whoosh(0, 0.45, 0.7, 250, 3000, 0.95); const t = 0.42; K.rec(t, 'fw_04', 1, { to: b, rate: 0.6 }); K.rec(t, 'explosionCrunch_004', 1, { to: b, rate: 0.6 }); K.rec(t + 0.25, 'explosionCrunch_003', 0.6, { to: b, rate: 0.5, pan: -0.6 }); K.rec(t + 0.6, 'lowFrequency_explosion_000', 0.8, { rate: 0.45, pan: 0.5 }); K.rec(t + 1.1, 'bang_09', 0.3, { to: b, rate: 0.5, pan: 0.6 }); K.sub(t, 2.4, 1.3, 130, 25); K.fire(t, 3.2, 1, 4200, 180, { to: b }); K.bits(t + 0.4, 2.6, 40, 0.25, 3000, 9000); }, ['fw_04', 'explosionCrunch_004', 'explosionCrunch_003', 'lowFrequency_explosion_000', 'bang_09']],
  gun: ['Real small bang, a little muffled', K => { K.rec(0, one(K, GUNS), 1, { d: 0.18, lp: 3200, rate: 0.9 * V(K, 0.08) }); }, GUNS],
  cannon: ['Real cannon-like bang, breech behind it', K => { const b = K.bus({ drive: 2, lp: 5500, room: [1.6, 0.1] }); K.rec(0, one(K, CANNONS), 1, { to: b, rate: 0.8 * V(K) }); K.sub(0, 0.34, 0.7, 120, 40); K.rec(0.34, 'hammer_04', 0.15, { d: 0.12, rate: 0.6 }); }, [...CANNONS, 'hammer_04']],
  die: ['The cry, clattering wreck, a real blast', K => { const b = K.bus({ drive: 2, room: [2.4, 0.25] }); K.cry(0, 0.95, 1.1, 1350, 1500, 420, { to: b }); K.rec(0, 'bang_01', 0.8, { to: b, rate: 0.8 }); K.rec(0.03, 'mechanical_explosion', 0.9, { to: b, rate: 0.8 }); K.rec(0.1, 'explosionCrunch_001', 0.8, { to: b, rate: 0.75 }); K.rec(0.5, 'metal_falling_01', 0.25, { pan: 0.4, rate: 0.9 }); K.sub(0, 1, 0.9, 140, 32); K.fire(0.1, 1.8, 0.5, 3200, 200); }, ['bang_01', 'mechanical_explosion', 'explosionCrunch_001', 'metal_falling_01']],
};
for (const id in REC) SOUNDS[id].rec = REC[id];

/* ---------- loudness: the loudest 100 ms without the deep bass (which small speakers hardly play), in dB below full scale. Sets a sound to lv; what would clip is rounded off */
export function level(b) {
  const n = b.numberOfChannels, w = Math.floor(b.sampleRate * 0.1), k = 1 - Math.exp(-TAU * 120 / b.sampleRate), e = new Float32Array(Math.ceil(b.length / 441) + 1);
  for (let c = 0; c < n; c++) { const d = b.getChannelData(c); let lp = 0; for (let i = 0; i < d.length; i++) { lp += (d[i] - lp) * k; const h = d[i] - lp * 0.8; e[i / 441 | 0] += h * h / n; } }
  const m = Math.round(w / 441); let sum = 0, top = 0; for (let i = 0; i < e.length; i++) { sum += e[i] - (i >= m ? e[i - m] : 0); top = Math.max(top, sum); }
  return 10 * Math.log10(top / w + 1e-12);
}
function settle(b, lv) {
  const g = 10 ** ((lv - level(b)) / 20), knee = 0.7;
  for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c), n = Math.min(d.length, 1200); for (let i = 0; i < d.length; i++) { let x = d[i] * g; const a = Math.abs(x); if (a > knee) x = Math.sign(x) * (knee + (0.97 - knee) * Math.tanh((a - knee) / (0.97 - knee))); d[i] = x; } for (let i = 0; i < n; i++) d[d.length - 1 - i] *= i / n; }
  return b;
}
export async function render(id, dir, seed = 0, step = 0) {
  const S = SOUNDS[id], Off = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext, ctx = new Off(2, Math.ceil(S.len * SR), SR);
  const names = S[dir][2] || [], got = await Promise.all(names.map(tape)), reels = Object.fromEntries(names.map((n, i) => [n, got[i]]));
  S[dir][1](kit(ctx, seed + 1, reels), step); return settle(await ctx.startRendering(), S.lv);
}
