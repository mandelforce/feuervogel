/* Feuervogel 3D: what its scores share (stage-music.js: level 1; level-scores.js: levels 2 to 6 and the ending).
   hands(K, clock)   figures the band K (band.js) plays again and again: drums, basses, plucks, the strings' engine; clock.dt: the length of a sixteenth now
   conduct(...)      the conductor: goes from part to part as cue() tells what is happening. PARTS: { bars, bpm, loop: the bar it goes round to, next: the part that follows (again: but while it is asked for it goes round), now: comes in at once, min };
                     PLAY[part](bar, i, t, n): one sixteenth; o: { fly: the plain flight's part, after: { part: what comes between it and the plain flight }, fresh(), through: it plays through, whatever is told } */
export const BAR = 16, dtOf = bpm => 60 / bpm / 4;

export function hands(K, clock) {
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
  const roll = (b, t, i, v, f) => { if (i % 4) K.bass(low(b) + (i % 8 === 7 ? 24 : 12), t, clock.dt * 0.9, (i % 4 === 2 ? 1.2 : 1) * v, i % 4 === 2 ? f : f * 0.75); if (i % 4 === 2) K.sub(low(b), t, clock.dt * 1.9, 0.09); };
  const plucks = (b, n, t, v, f) => { const V = near(b, 57), P = [V[0], V[2], V[1] + 12, V[1], V[2], V[0] + 12]; if (n % 3 === 0 || n % 4 === 2) K.pluck(P[n % 6] + 12, t, (n % 3 ? 0.6 : 1) * v, f, n % 2 ? 0.45 : -0.45); };
  /* the strings' engine: sixteenths, low on the left and high on the right, leaning on 1, 4, 7, 11, 13 */
  const LEAN = { 0: 1, 3: 0.8, 6: 0.9, 10: 0.85, 12: 0.8 }, engine = (b, t, i, v, high = true, every = 1) => { if (i % every) return; const q = [0, 0, 7, 0, 12, 0, 7, 0, 0, 0, 7, 0, 12, 7, 12, 7][i], a = LEAN[i] || 0.5; K.bowed(low(b) + 12 + q, t, v * a, -0.35); if (high && i % 2 === 0) K.bowed(near(b, 62)[(i >> 1) % 3], t, v * a * 0.7, 0.4, 1.3); };
  const drums = (t, bar, i, v) => { if (LEAN[i]) K.taiko(t, v * LEAN[i]); if (bar % 4 === 3 && i >= 12) K.taiko(t, v * (0.4 + (i - 12) * 0.15)); };
  const held = (b, t, bars, v, lo = 57, o) => { for (const [k, n] of near(b, lo).entries()) K.strings(n, t, bars * BAR * clock.dt, v, { p: (k - 1) * 0.35, ...o }); };
  /* the theme's first four notes on the chord b: its fifth, root, third and fifth, from note lo up */
  const call = (b, t, i, lo, v) => { const k = [0, 2, 4, 6].indexOf(i); if (k < 0) return; let n = b[0]; while (n < lo) n += 12; K.horn(n + [-5, 0, tri(b)[1], 7][k], t, (k === 3 ? 8 : 2) * clock.dt, v); };
  return { tri, near, low, up, below, tune, beat, roll, plucks, LEAN, engine, drums, held, call };
}

export function conduct(ctx, K, clock, PARTS, PLAY, o) {
  let timer = null, part = null, at = 0, next = 0, want = null, id = null, vol = 0, held0 = false, ends = 0, done = false; const FLY = o.fly, AFTER = o.after || {};
  function go(name, t) { const speed = dtOf(PARTS[name].bpm); if (speed !== clock.dt) { clock.dt = speed; K.tempo(speed, t); } part = name; at = 0; if (o.fresh) o.fresh(); }
  function one(t) {
    /* another part: at the next bar, some at the next beat, with all that is still held let go. A part that leads on by itself (next) is heard out before the plain flight;
       min: so many bars it lasts at the least; AFTER: what comes between this part and the plain flight */
    const to = want === FLY && AFTER[part] || want;
    if (!o.through && to && to !== part && !(want === FLY && PARTS[part].next) && at % (PARTS[to].now ? 4 : BAR) === 0 && (PARTS[to].now || at >= (PARTS[part].min || 0) * BAR)) { if (PARTS[to].now) K.cut(t); go(to, t); }
    const P = PARTS[part]; if (at >= P.bars * BAR) { if (P.next && (want !== part || !P.again)) { go(P.next, t); if (want === 'theme') want = part; } else if (P.loop !== undefined || P.next) at = (P.loop || 0) * BAR; else { done = true; return; } }
    PLAY[part](at >> 4, at % BAR, t, at); at++;
  }
  function tick() { if (held0 || done || document.hidden || ctx.state !== 'running') { next = 0; return; } const now = ctx.currentTime; if (next < now) next = now + 0.06; while (next < now + 0.18 && !done) { one(next); next += clock.dt; } }
  const fade = (v, s) => { const g = K.fader.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(v, t + s); };
  return {
    get on() { return !!timer; }, get part() { return part; }, get step() { return at; }, get done() { return done; }, fader: K.fader,
    start(out, v) { if (timer) return; clearTimeout(ends); K.fader.disconnect(); K.fader.connect(out); vol = v; K.cut(ctx.currentTime, 0.01); K.ready(Array.from({ length: 28 }, (_, k) => 41 + k), 1); K.ready(Array.from({ length: 12 }, (_, k) => 62 + k), 1.3); fade(v, 0.15); part = null; id = null; next = 0; done = false; held0 = false; timer = setInterval(tick, 40); },
    /* what is happening now. The first call after a start, and a new id, begin the piece anew: with the theme when the level has just begun */
    cue(name, run) { if (!timer) return; want = name; if (run === id && part) return; const again = id !== null; id = run; done = false; const t = Math.max(next, ctx.currentTime + 0.06); if (again) K.cut(ctx.currentTime); go(name === FLY ? 'theme' : name, t); next = 0; tick(); },
    volume(v) { if (!timer || v === vol) return; vol = v; if (!held0) fade(v, 0.1); },
    /* paused: what sounds dies away, and it goes on from the start of the bar */
    hold(on) { if (!timer || on === held0) return; held0 = on; if (on) { fade(0, 0.25); at -= at % BAR; } else { K.cut(ctx.currentTime, 0.02); fade(vol, 0.15); } },
    stop(s = 0.9) { if (!timer) return; clearInterval(timer); timer = null; want = part = null; fade(0, s); ends = setTimeout(() => K.fader.disconnect(), s * 1000 + 200); },
    /* parts, one after another ([name, first bar, last bar]), into an OfflineAudioContext, each bar's notes made just before it sounds; tells when each begins */
    async render(out, list) {
      K.fader.connect(out); K.fader.gain.value = 1; const bars = [], marks = []; let t = 0.1; for (const [name, a, b] of list) { marks.push([name, t]); for (let q = a; q < b; q++) { bars.push([name, q, t, q === a]); t += BAR * dtOf(PARTS[name].bpm); } }
      const put = ([name, q, at0, first]) => { if (first) { if (PARTS[name].now && at0 > 1) K.cut(at0); go(name, at0); } for (let i = 0; i < BAR; i++) PLAY[name](q, i, at0 + i * clock.dt, q * BAR + i); };
      put(bars[0]); for (const b of bars.slice(1)) ctx.suspend(b[2] - 0.1).then(() => { put(b); ctx.resume(); }); return { marks, audio: await ctx.startRendering() };
    },
  };
}
