/* The railways of Feuervogel 3D: where each track runs, as one unbroken line from its points to its end, and how it is laid. Levels 2 (place.js, canyon.js) and 3 (night.js, night3d.js).
   A track: { y0, xs: Float32Array (its middle every 2 rows from y0 on), buf: [at its first row, at its last] (a buffer stop where it ends in the open) }.
   traceTracks finds them in the plan's own rails (P.RM, 2 a rail); lineTracks takes them from the courses the generator knows (P.railway.lines). Nothing here but numbers, and plates for whoever draws. */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const trackX = (t, y) => { const u = (y - t.y0) / 2; if (u < -0.01 || u > t.xs.length - 0.99) return null; const i = clamp(Math.floor(u), 0, t.xs.length - 1), f = clamp(u - i, 0, 1); return t.xs[i] + ((t.xs[Math.min(i + 1, t.xs.length - 1)]) - t.xs[i]) * f; };
export const trackEnd = t => t.y0 + (t.xs.length - 1) * 2;
/* every track at row y: [[x, its slope (px sideways a row north)], ...], each place once */
export function tracksAt(tracks, y) { const out = []; for (const t of tracks) { const x = trackX(t, y); if (x === null || out.some(q => Math.abs(q[0] - x) < 1.2)) continue; const a = trackX(t, y - 2), b = trackX(t, y + 2); out.push([x, ((b === null ? x : b) - (a === null ? x : a)) / ((a === null ? 0 : 2) + (b === null ? 0 : 2) || 1)]); } return out; }
/* the mean over r places each way (at the ends as far as both sides reach, so that an end stays where it is) */
const even = (xs, r) => { const n = xs.length, S = new Float64Array(n + 1); for (let i = 0; i < n; i++) S[i + 1] = S[i] + xs[i]; return Float32Array.from(xs, (_, i) => { const k = Math.min(r, i, n - 1 - i); return (S[i + k + 1] - S[i - k]) / (2 * k + 1); }); };

/* the plan's tracks beside its main line (main(y): that one's middle, or null). Where two lie so close that their beds are one, the outer rails tell them apart; a track that comes out of the main line, or runs into it, is led on along it and then evened out, so that the points are a curve */
export function traceTracks(P, main, from = 0) {
  const { W, L, RM } = P, open = [], done = []; if (!RM) return []; const LEAD = 20, closed = (x, y) => (P.items || []).some(o => o.t !== 'gone' && x > o.x0 - 3 && x < o.x0 + o.w + 3 && y > o.y0 - 14 && y < o.y0 + o.h + 14) || (P.tunnels || []).some(q => Math.hypot(q.x - x, q.y - y) < 30);
  for (let y = from; y < L; y += 2) { const m = main(y), found = [];
    for (let x = 0; x < W; x++) if (RM[y * W + x] === 2) { let a = x, b = x, n = 1; for (let k = x + 1; k < W && k <= b + 8; k++) if (RM[y * W + k] === 2) { b = k; n++; } x = b; if (b - a < 3 || n > 24) continue; /* (the quay's rails lie closer than the line's) */ const lo = a + 3, hi = b - 3; if (hi - lo < 3) found.push((lo + hi) / 2); else found.push(lo, hi); }
    for (const x of found) { if (m !== null && Math.abs(x - m) < 3) continue; let c = null; for (const q of open) if (q.last < y && Math.abs(q.xs[q.xs.length - 1] - x) < 3.6 + (y - q.last - 2) * 0.5 && (!c || Math.abs(q.xs[q.xs.length - 1] - x) < Math.abs(c.xs[c.xs.length - 1] - x))) c = q; if (!c) { c = { y0: y, xs: [], last: y }; open.push(c); } for (let k = c.last + 2; k < y; k += 2) c.xs.push(c.xs[c.xs.length - 1]); c.xs.push(x); c.last = y; }
    for (let i = open.length - 1; i >= 0; i--) if (y - open[i].last > 16) done.push(...open.splice(i, 1)); }
  return done.concat(open).filter(c => c.xs.length > 9).map(c => { const n = c.xs.length, ends = [[c.y0, c.xs[0]], [c.last, c.xs[n - 1]]], on = ends.map(([y, x]) => { const m = main(y); return m !== null && Math.abs(x - m) < 13; }), lead = (y, s) => Array.from({ length: LEAD }, (_, i) => main(y + s * 2 * (i + 1)) ?? main(y)); let xs = c.xs, y0 = c.y0; if (on[0]) { xs = [...lead(y0, -1).reverse(), ...xs]; y0 -= LEAD * 2; } if (on[1]) xs = [...xs, ...lead(c.last, 1)];
    return { y0, xs: even(even(xs, 13), 6), buf: ends.map(([y, x], i) => !on[i] && y > from + 4 && y < L - 6 && !closed(x, y)) }; }).sort((a, b) => a.y0 - b.y0);
}
/* the generator's own courses, moved sideways by off(y); where one stops short of every other track and of the plan's end, a buffer stop */
export function lineTracks(lines, L, off = () => 0) {
  const out = []; for (const l of lines) { let a = -1, b = -1; for (let y = 0; y < L; y++) if (l.xs[y] === l.xs[y]) { if (a < 0) a = y; b = y; } if (a < 0 || b - a < 8) continue; const at = y => { let k = y; while (l.xs[k] !== l.xs[k]) k--; return l.xs[k] + off(y); }; out.push({ y0: a, xs: Float32Array.from({ length: ((b - a) >> 1) + 1 }, (_, i) => at(a + i * 2)), buf: [false, false] }); }
  for (const t of out) for (const e of [0, 1]) { const y = e ? trackEnd(t) : t.y0, x = e ? t.xs[t.xs.length - 1] : t.xs[0]; t.buf[e] = y > 8 && y < L - 8 && !out.some(q => { if (q === t) return false; const u = trackX(q, clamp(y, q.y0, trackEnd(q))); return y > q.y0 - 6 && y < trackEnd(q) + 6 && Math.abs(u - x) < 5; }); }
  return out;
}

/* ================= laying them. T: plates (quad); o: { X(x), Z(y), H(x, y) the height of the sleepers' underside, wood, woodTop, ink, iron, head (colours) } */
const up = (T, a, b, c, d, k) => { const n = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]); if (n >= 0) T.quad(a, b, c, d, k); else T.quad(d, c, b, a, k); };
/* the rows [from, to) in steps of 4: at(y) gives tracksAt's list */
export function layTracks(T, at, from, to, o) {
  for (let y = Math.ceil(from / 4) * 4; y < to; y += 4) { const now = at(y); if (!now.length) continue; const next = at(y + 4), z = o.Z(y), zb = o.Z(y + 4);
    /* sleepers lie square to their track; where two tracks are nearly one, a long one under both */
    const S = now.slice().sort((a, b) => a[0] - b[0]); for (let i = 0; i < S.length;) { let j = i; while (j + 1 < S.length && S[j + 1][0] - S[j][0] < 9.6) j++; const s = clamp((S[i][1] + S[j][1]) / 2, -1, 1), l = Math.hypot(1, s), xa = o.X(S[i][0]), xb = o.X(S[j][0]), h = o.H((S[i][0] + S[j][0]) / 2, y), plate = (e, w, g, k) => { const A = xa - e / l, B = xb + e / l, za = z + (A - xa) * s, zc = z + (B - xb) * s, u = w * s / l, v = w / l; up(T, [A - u, g, za + v], [B - u, g, zc + v], [B + u, g, zc - v], [A + u, g, za - v], k); };
      plate(5, 1.15, h + 0.2, o.ink); plate(4.6, 0.75, h + 0.42, o.woodTop); i = j + 1; }
    for (const [x, s] of now) { let n = null; for (const q of next) if (Math.abs(q[0] - x - s * 4) < 2.6 && (n === null || Math.abs(q[0] - x - s * 4) < Math.abs(n[0] - x - s * 4))) n = q; if (!n) continue; const h = o.H(x, y), hb = o.H(n[0], y + 4), ea = Math.hypot(1, s), eb = Math.hypot(1, n[1]), rail = (c, w, e, k) => { const a = o.X(x) + c * ea, b = o.X(n[0]) + c * eb; up(T, [a - w * ea, h + e, z], [a + w * ea, h + e, z], [b + w * eb, hb + e, zb], [b - w * eb, hb + e, zb], k); };
      for (const c of [-3, 3]) { rail(c, 0.78, 0.7, o.iron); rail(c, 0.38, 1.25, o.head); } } }
}
/* a buffer stop: two struts, a red and white beam across, a heap of earth behind. dir: 1 the track came from the south */
export function bufferStop(T, o, x, y, dir) {
  const X = o.X(x), z = o.Z(y), h = o.H(x, y), d = -dir, RED = o.red || [0.55, 0.06, 0.04], WH = o.white || [0.72, 0.68, 0.6];
  T.box(X - 5, h - 0.4, Math.min(z + d * 1.5, z + d * 6), X + 5, h + 2.2, Math.max(z + d * 1.5, z + d * 6), o.ink, o.earth || o.woodTop); for (const s of [-3, 3]) T.box(X + s - 0.5, h, Math.min(z, z + d * 3), X + s + 0.5, h + 3.4, Math.max(z, z + d * 3), o.iron);
  for (let i = 0; i < 5; i++) T.box(X - 5 + i * 2, h + 2.6, z - 0.8, X - 3 + i * 2, h + 4.4, z + 0.8, i % 2 ? WH : RED);
}
