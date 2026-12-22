/* Three.js demo: the Firehawks, versions of the player's Feuervogel with a painted skin (used by models-ship.js), nose at +z here, turned at the end.
   What makes the original (buildFeuervogelT) and is kept: body and wings are one cape, hanging in ragged fingers with bright tips; a broad pale head
   right on the shoulders, a small black beak; a thin edge of crystal along the front; a white bar beside a black one, flat markings; ribs, and a spine
   of crystal; violet at the root, teal at the tips; a crooked tail.
   The cape is one surface (capeGeo) between a front and a back outline; paintSkin paints it seen from above, SKIN pixels a unit: rows of feathers (or a
   jet's panels), each in the original's colour for its place (tone), and a second picture of what glows. FIRE lists the versions, from bird to jet. */
import * as THREE from 'three';
import { lin, merge, INK, DARK, GUN, STEEL, GLASS, raw, smooth, box, cyl, rod, rim, skin, paint, both, tube, foil, fin, canopy, hash } from './models.js';

const { PI, sin, cos, min, max, abs, sqrt, pow, hypot, floor } = Math, clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const SKIN = 26, SPAN = 40, PAINT = [1, 1, 1]; /* (a part with the colour PAINT wears the painted skin, any other its own colour) */
const VIO = ['#1c1038', '#34206c', '#5438a4', '#8466dc', '#b8a4f8', '#e8e0ff'], TEAL = ['#082428', '#0c3236', '#14605c', '#21988a', '#4ccfae', '#a8f6dc'];
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), rgb = (c, k = 1, a = 1) => `rgba(${c.map(v => clamp(Math.round(v * k), 0, 255)).join()},${a})`;
const ramp = (R, l) => { l = clamp(l, 0, 0.999) * (R.length - 1); const i = floor(l), a = hex(R[i]), b = hex(R[i + 1]); return a.map((v, k) => mix(v, b[k], l - i)); };
/* the original's colour at a place (x across the screen, z toward the nose): violet at the root, teal at the tips, light from the left, darker to the back */
const tone = (x, z) => { const a = abs(x), y = 17.5 - z, t = clamp((a - 4.5) / 10 + (y - 14) / 30, 0, 1), s = t * t * (3 - 2 * t), L = x < 0 ? 0.05 : -0.07, v = ramp(VIO, 0.66 - a * 0.014 - (y - 9) * 0.021 + L), g = ramp(TEAL, 0.76 - (y - 9) * 0.031 + L); return v.map((q, k) => mix(q, g[k], s)); };
/* a smooth curve through points [x, z] */
const curve = P => x => { let i = 1; while (i < P.length - 1 && P[i][0] < x) i++; const p0 = P[max(0, i - 2)], p1 = P[i - 1], p2 = P[i], p3 = P[min(P.length - 1, i + 1)], h = p2[0] - p1[0], t = clamp((x - p1[0]) / h, 0, 1), m1 = i > 1 ? (p2[1] - p0[1]) / (p2[0] - p0[0]) : (p2[1] - p1[1]) / h, m2 = i < P.length - 1 ? (p3[1] - p1[1]) / (p3[0] - p1[0]) : (p2[1] - p1[1]) / h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * h * m1 + (3 * t2 - 2 * t3) * p2[1] + (t3 - t2) * h * m2; };
/* a version's outline: front(x), back(x) with its fingers (o.fingers: [x, length, half width, lean]) and how high its top stands */
function shapeOf(o) {
  const front = curve(o.front), base = curve(o.back), X = o.front[o.front.length - 1][0], [hw, hz, hl, hh] = o.hull;
  const back = x => { let b = base(x); for (const [fx, l, w, lean = 0] of o.fingers) { const d = x - fx, q = abs(d) / w; if (q < 1) { const k = 1 - q; b = min(b, base(x) - l * pow(k, o.sharp || 0.75) - lean * d * k); } } return b; };
  const arch = x => o.arch * sin(clamp(x / X, 0, 1) * PI * 0.86) - (o.droop || 0) * pow(x / X, 3);
  const B = o.body && { w: curve(o.body.w), h: curve(o.body.h), z0: o.body.w[0][0], z1: o.body.w[o.body.w.length - 1][0] }; /* (o.body: a flat back with hard edges, w and h: its half width and height at z) */
  const hull = (x, z) => { if (!B) return hh * sqrt(max(0, 1 - (x / hw) ** 2)) * sqrt(max(0, 1 - ((z - hz) / hl) ** 2)); if (z < B.z0 || z > B.z1) return 0; const q = abs(x) / B.w(z); return max(0, B.h(z)) * clamp((1 - q) / 0.36, 0, 1) * (1.08 - 0.12 * q); };
  const top = (x, z) => { const f = front(x), c = clamp((f - z) / max(0.01, f - base(x)), 0, 1.6), th = mix(o.thick, 0.35, pow(x / X, 0.8)), w = c < 1 ? th * (0.35 + 0.95 * sqrt(c) * (1.15 - c)) : th * 0.4 * (1.8 - c), h = hull(x, z); return arch(x) * (1 - h / (hh + 0.01)) + pow(pow(max(0, w), 2.4) + pow(h, 2.4), 1 / 2.4); };
  return { front, back, base, top, arch, X, bodyW: B && B.w };
}
function capeGeo(o, G) {
  const NX = 64, NZ = 11, pos = [], xs = Array.from({ length: NX + 1 }, (_, i) => G.X * i / NX), Zs = c => c * c * 0.35 + c * 0.65;
  const P = xs.map(x => { const f = G.front(x), b = min(G.back(x), f - 0.05); return Array.from({ length: NZ + 1 }, (_, j) => { const z = mix(f, b, Zs(j / NZ)), e = j === 0 || j === NZ ? 0.12 : 1; return [z, G.top(x, z) * e + G.arch(x) * (1 - e), G.arch(x) - (0.25 + o.thick * 0.35 * (1 - x / G.X)) * e]; }); });
  for (const s of [1, -1]) for (const q of [1, 2]) for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) { const v = (a, b) => [s * xs[a], P[a][b][q], P[a][b][0]], A = v(i, j), B = v(i + 1, j), C = v(i + 1, j + 1), D = v(i, j + 1); if ((s > 0) === (q === 1)) pos.push(...A, ...B, ...C, ...A, ...C, ...D); else pos.push(...A, ...C, ...B, ...A, ...D, ...C); }
  /* (its tip closed) */ for (const s of [1, -1]) for (let j = 0; j < NZ; j++) { const v = (b, q) => [s * G.X, P[NX][b][q], P[NX][b][0]], A = v(j, 1), B = v(j, 2), C = v(j + 1, 2), D = v(j + 1, 1); if (s > 0) pos.push(...A, ...B, ...C, ...A, ...C, ...D); else pos.push(...A, ...C, ...B, ...A, ...D, ...C); }
  return smooth(raw(pos), 1.1);
}

/* ---------- the painting */
function easel(tone) {
  const N = SPAN * SKIN, mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); x.setTransform(SKIN, 0, 0, -SKIN, N / 2, N / 2); x.lineCap = x.lineJoin = 'round'; return [c, x]; };
  const [c, x] = mk(), [gc, g] = mk(), path = (P, close = true) => { x.beginPath(); for (const p of P) x.lineTo(p[0], p[1]); if (close) x.closePath(); }, line = (P, col, w) => { path(P, false); x.strokeStyle = col; x.lineWidth = w; x.stroke(); };
  const glowLine = (P, w, col = [255, 120, 30]) => { for (const [k, a] of [[5, 0.12], [2.6, 0.3], [1, 1]]) { g.beginPath(); for (const p of P) g.lineTo(p[0], p[1]); g.strokeStyle = rgb(col, 1, a); g.lineWidth = w * k; g.stroke(); } line(P, '#ffd9a0', w * 0.8); };
  /* one feather from its root (x0, z0) to its tip: a rounded blade, lit on its left, dark where the next one lies on it, a quill, fine barbs, a bright tip if it is a long one */
  const feather = (x0, z0, x1, z1, w, k = 1, tip = 0) => {
    const dx = x1 - x0, dz = z1 - z0, l = hypot(dx, dz), ux = dx / l, uz = dz / l, nx = -uz, nz = ux, at = (t, q) => [x0 + dx * t + nx * q * w, z0 + dz * t + nz * q * w], L = nx < 0 ? 1 : -1; /* (L: its left side on the screen) */
    const E = q => [[0, 0.7], [0.3, 0.98], [0.62, 1], [0.84, 0.72], [0.95, 0.34], [1, 0]].map(([t, h]) => at(t, h * q)), C = tone((x0 + x1) / 2, (z0 + z1) / 2), gr = x.createLinearGradient(x0, z0, x1, z1);
    gr.addColorStop(0, rgb(C, 0.5 * k)); gr.addColorStop(0.35, rgb(C, 0.86 * k)); gr.addColorStop(0.85, rgb(C, 1.16 * k)); gr.addColorStop(1, tip ? rgb(hex(TEAL[4]), 1) : rgb(C, 1.3 * k));
    const O = [...E(1), ...E(-1).reverse()]; path(O); x.fillStyle = gr; x.fill(); x.save(); x.clip();
    path([...E(-L), at(0, 0)]); x.fillStyle = 'rgba(12,8,34,0.26)'; x.fill();
    for (let t = 0.12; t < 0.95; t += 0.34 / l) for (const q of [1, -1]) { const h = hash(t * 97, x0 * 13 + q); line([at(t, 0), at(min(1, t + 0.5 / l + 0.08), q * 1.1)], h < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(8,4,28,0.17)', 0.05); }
    if (tip) { path([at(0.8, 1.2), at(1.02, 1.2), at(1.02, -1.2), at(0.8, -1.2), at(0.88, 0)]); x.fillStyle = rgb(hex(TEAL[tip > 1 ? 5 : 4]), 1, 0.85); x.fill(); } x.restore();
    line([at(0, 0), at(0.93, 0)], 'rgba(10,6,30,0.5)', 0.13); line([at(0.05, L * 0.09), at(0.9, L * 0.06)], rgb(C, 1.7 * k, 0.6), 0.06); line(O.concat([O[0]]), 'rgba(12,7,30,0.82)', 0.15); line(E(L).slice(2), rgb(C, 1.75, 0.65), 0.08);
  };
  const gem = (P, k) => { const m = P.reduce((a, p) => [a[0] + p[0] / P.length, a[1] + p[1] / P.length], [0, 0]); P.forEach((p, i) => { const q = P[(i + 1) % P.length]; path([p, q, m]); x.fillStyle = rgb(hex(TEAL[[5, 4, 3, 4][i % 4]]), k); x.fill(); }); line([...P, P[0]], 'rgba(8,36,40,0.75)', 0.09); g.fillStyle = 'rgba(60,220,180,0.28)'; g.beginPath(); for (const p of P) g.lineTo(p[0], p[1]); g.fill(); };
  const done = () => {
    /* what glows: a little of everything (so that it can be read at night), the crystal, the embers */
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = shine; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(c, 0, 0);
    const tex = q => { const t = new THREE.CanvasTexture(q); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
    return { map: tex(c), glow: tex(gc) };
  };
  let shine = 0.09;
  return { c, x, g, path, line, glowLine, feather, gem, done, set shine(v) { shine = v; } };
}
function paintSkin(o, G) {
  const E0 = easel(tone), { x, g, path, line, glowLine, feather, gem } = E0;
  for (let i = -20; i < 20; i += 0.5) for (let j = -20; j < 20; j += 0.5) { x.fillStyle = rgb(tone(i + 0.25, j + 0.25)); x.fillRect(i, j, 0.55, 0.55); }
  const sides = f => { for (const s of [1, -1]) f(s); };
  /* the wings */
  if (o.skin !== 'panels') sides(s => {
    x.save(); path([[0, 20], ...Array.from({ length: 60 }, (_, i) => { const a = G.X * i / 59; return [s * a, G.front(a) + 0.4]; }), [s * (G.X + 1), -20], [0, -20]]); x.clip();
    for (let i = 0; i < 22; i++) { const a = 2.4 + (G.X - 2.6) * i / 21, z = G.base(a); feather(s * a, z + 3.4, s * (a + 0.35), z - 0.5, 0.62, 0.62); } /* (the dark ones deep between the fingers) */
    for (const [fx, l, w, lean = 0] of o.fingers) { const z = G.base(fx), T = min(G.back(fx), z - l * 0.9); feather(s * (fx - 0.5), z + 4.6, s * (fx - lean * 0), T, w * 0.86, 0.95, l > 1.6 ? 2 : 1); }
    const rows = o.rows || 4; for (let r = 0; r < rows; r++) { const n = floor((G.X - 2) / (1.35 - r * 0.1)); for (let i = n - 1; i >= 0; i--) { const a = 2.6 + (G.X - 3.4) * (i + (r % 2) * 0.5) / n, f = G.front(a), b = G.base(a), ch = f - b, c1 = 0.86 - r * (0.72 / rows), z1 = f - ch * c1 - hash(i, r * 7 + s) * 0.35; feather(s * a, min(f - 0.3, z1 + ch * 0.32 + 0.9), s * (a + 0.4 + a * 0.02), z1, 0.86 - r * 0.07, 0.98 + (hash(i * 3, r + s) - 0.5) * 0.22); } }
    if (o.ember) for (const [fx, l, w] of o.fingers) { if (fx < 5) continue; const z = G.base(fx), T = min(G.back(fx), z - l * 0.9), at = t => [s * (fx - 0.5 * (1 - t)), mix(z + 1.6, T, t)]; glowLine([at(0), at(0.62)], 0.17 * o.ember); for (const [t, q] of [[0.18, 1], [0.18, -1], [0.38, 1], [0.38, -1]]) { const [px, pz] = at(t); glowLine([[px, pz], [px + q * w * 0.5, pz - 0.75]], 0.07 * o.ember); } }
    x.restore();
  }); else sides(s => { /* a jet's: plates between ribs and spars, every one a little lighter or darker, bolts, and feathers painted on as markings */
    for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) { const a0 = 2.6 + (G.X - 2.6) * i / 9, a1 = 2.6 + (G.X - 2.6) * (i + 1) / 9, q = (a, k) => [s * a, mix(G.front(a), G.back(a) - 0.2, k)], K = [0, 0.24, 0.52, 0.78, 1], P = [q(a0, K[j]), q(a1, K[j]), q(a1, K[j + 1]), q(a0, K[j + 1])], C = tone(s * (a0 + a1) / 2, (P[0][1] + P[2][1]) / 2), k = 0.94 + hash(i * 3 + s, j) * 0.14, gr = x.createLinearGradient(0, P[0][1], 0, P[3][1]); gr.addColorStop(0, rgb(C, 1.1 * k)); gr.addColorStop(1, rgb(C, 0.86 * k)); path(P); x.fillStyle = gr; x.fill(); line([...P, P[0]], 'rgba(10,6,28,0.55)', 0.1); line([[P[0][0], P[0][1] - 0.1], [P[1][0], P[1][1] - 0.1]], 'rgba(255,255,255,0.16)', 0.07);
      for (let b = 0; b < 4; b++) { x.fillStyle = 'rgba(10,6,28,0.5)'; x.fillRect(mix(P[0][0], P[1][0], (b + 0.5) / 4) - 0.05, mix(P[0][1], P[1][1], (b + 0.5) / 4) - 0.32, 0.1, 0.1); } }
    for (let r = 0; r < 2; r++) for (let i = 7; i >= 0; i--) { const a = 5 + (G.X - 6.4) * i / 7, z = mix(G.front(a), G.back(a), 0.93 - r * 0.3); feather(s * (a - 0.5), z + 3.1, s * (a + 0.2), z, 0.72, r ? 1.05 : 0.9, r ? 0 : 1); }
  });
  /* the body: ribs, each a bowed plate over the next, light on the left, dark on the right */
  const [hw, hz, hl] = o.hull, bw = z => hw * 1.12 * sqrt(max(0.03, 1 - ((z - hz) / (hl * 1.05)) ** 2)), n = floor(hl * 2 / 1.45);
  for (let i = n; i >= 0; i--) { const z = hz + hl * 0.97 - i * 1.45, w = max(0.8, bw(z)), w2 = max(0.6, bw(z - 1.9)), P = []; for (let t = -1; t <= 1.001; t += 0.125) P.push([t * w, z - (1 - t * t) * -0.5]); for (let t = 1; t >= -1.001; t -= 0.125) P.push([t * w2, z - 1.9 - (1 - t * t) * 0.75]);
    const y = 17.5 - z, l = 0.7 - (y - 10) * 0.014, gr = x.createLinearGradient(-w, 0, w, 0); gr.addColorStop(0, rgb(ramp(VIO, l - 0.12))); gr.addColorStop(0.26, rgb(ramp(VIO, l + 0.16))); gr.addColorStop(0.5, rgb(ramp(VIO, l))); gr.addColorStop(0.56, rgb(ramp(VIO, l - 0.2))); gr.addColorStop(1, rgb(ramp(VIO, l - 0.36))); path(P); x.fillStyle = gr; x.fill();
    const low = P.slice(17); line(low, 'rgba(14,8,36,0.85)', 0.2); line(low.map(p => [p[0], p[1] + 0.24]), 'rgba(232,222,255,0.22)', 0.12); for (let b = 0; b < 9; b++) { const t = -0.86 + b * 0.215; line([[t * w, z - 0.1], [t * w2 * 0.98, z - 1.5]], hash(b, i) < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(10,5,30,0.13)', 0.09); } }
  /* the crystal: cut stones along the front edge and down the spine */
  sides(s => { const m = 26, a0 = o.edge0 || 2.4; for (let i = 0; i < m; i++) { const a = a0 + (G.X - a0) * i / m, b = a0 + (G.X - a0) * (i + 1) / m, w = mix(o.edge || 1.5, 0.7, i / m), d = u => { const f = G.front(u), e = (G.front(min(G.X, u + 0.2)) - G.front(max(a0, u - 0.2))) / 0.4, l = hypot(1, e); return [[s * u, f + 0.5], [s * (u + e / l * w), f - w / l]]; }, [p, q] = d(a), [r, t] = d(b); gem([p, r, t, q], (s > 0 ? 0.86 : 1) * (0.92 + hash(i, s) * 0.2)); if (o.ember && i > 3 && i % 2) glowLine([q, t], 0.12 * o.ember); } });
  for (let z = hz + hl * 0.72, i = 0; z > hz - hl * 0.8; z -= 1.5, i++) { const w = 0.62 - i * 0.025, k = 1.05 - i * 0.045; gem([[0, z], [w, z - 0.55], [0, z - 1.6], [-w, z - 0.55]], k); }
  if (o.ember) sides(s => { for (let i = 0; i < 5; i++) { const z = hz + hl * 0.5 - i * 2.4, w = bw(z) * 0.8; glowLine([[s * 1, z - 0.7], [s * w * 0.66, z - 0.35], [s * w, z + 0.2]], 0.13 * o.ember); } });
  /* the white bar beside the black one */
  if (o.bars) sides(s => { const [bx, z0, z1, w] = o.bars, B = (a, b, col) => { x.beginPath(); x.roundRect(min(s * a, s * b), z1, abs(b - a), z0 - z1, 0.35); x.fillStyle = col; x.fill(); }; B(bx - w, bx, '#120f1a'); B(bx, bx + w, '#f4f2e8'); const m = s * (bx + w / 2);
    x.fillStyle = 'rgba(90,80,120,0.25)'; x.fillRect(m + (s > 0 ? 0.4 : 0.35), z1 + 0.2, w * 0.24, z0 - z1 - 0.4); for (let z = z0 - 1.6; z > z1 + 0.8; z -= 2.1) line([[s * (bx + 0.12), z], [s * (bx + w - 0.12), z]], 'rgba(90,84,112,0.6)', 0.09); for (let z = z0 - 0.7; z > z1 + 0.4; z -= 0.8) line([[s * (bx - w + 0.35), z], [s * (bx - 0.35), z - 0.25]], 'rgba(120,110,160,0.35)', 0.12);
    x.beginPath(); x.roundRect(min(s * (bx - w), s * (bx + w)), z1, w * 2, z0 - z1, 0.35); x.strokeStyle = '#0c0a14'; x.lineWidth = 0.22; x.stroke(); });
  /* the head: pale, small feathers, dark round the beak, a warm spot under each eye */
  const [hz0, hz1, hr] = o.head; { const gr = x.createLinearGradient(-hr, 0, hr, 0); gr.addColorStop(0, '#f2ecff'); gr.addColorStop(0.42, '#c9b8ff'); gr.addColorStop(0.7, '#a48cf0'); gr.addColorStop(1, '#6246b8'); x.fillStyle = gr; path([[-hr - 0.6, hz0], [-hr - 0.5, hz1], [0, hz1 + 2], [hr + 0.5, hz1], [hr + 0.6, hz0], [0, hz0 - 1.8]]); x.fill();
    for (let r = 0; r < 6; r++) for (let i = -3; i <= 3; i++) { const px = (i + (r % 2) * 0.5) * hr * 0.3, z = hz0 - 0.6 + r * 0.95; if (abs(px) > hr || z > hz1 - 1.8) continue; x.beginPath(); x.arc(px, z, 0.52, PI, 2 * PI); x.strokeStyle = 'rgba(60,40,130,0.42)'; x.lineWidth = 0.11; x.stroke(); x.beginPath(); x.arc(px, z + 0.13, 0.5, PI * 1.1, PI * 1.9); x.strokeStyle = 'rgba(255,255,255,0.3)'; x.lineWidth = 0.07; x.stroke(); }
    path([[-hr * 0.62, hz1 - 0.5], [0, hz1 - 2.2], [hr * 0.62, hz1 - 0.5], [hr, hz1 + 3], [-hr, hz1 + 3]]); x.fillStyle = '#1a0f1c'; x.fill(); sides(s => { const ez = o.eye[1]; path([[s * hr * 0.25, ez + 1.1], [s * (hr + 0.6), ez + 1.5], [s * (hr + 0.6), ez - 0.2], [s * hr * 0.5, ez - 0.1]]); x.fillStyle = 'rgba(40,20,84,0.88)'; x.fill(); x.fillStyle = '#ffd08a'; path([[s * hr * 0.3, ez - 0.15], [s * hr * 0.5, ez - 0.35], [s * (hr + 0.4), ez - 0.55], [s * (hr + 0.4), ez - 0.95], [s * hr * 0.48, ez - 0.95]]); x.fill(); }); }
  /* the tail */
  if (o.legs) for (const L of o.legs) for (let i = 0; i + 1 < L.length; i++) for (let k = 0; k < 3; k++) { const t = k / 3, px = mix(L[i][0], L[i + 1][0], t), z = mix(L[i][1], L[i + 1][1], t), w = mix(L[i][2], L[i + 1][2], t); if (z > -8) continue; const l = 0.66 - (px > 0 ? 0.2 : 0) - i * 0.05, gr = x.createLinearGradient(px - w, 0, px + w, 0); gr.addColorStop(0, rgb(ramp(VIO, l + 0.16))); gr.addColorStop(0.55, rgb(ramp(VIO, l - 0.1))); gr.addColorStop(1, rgb(ramp(VIO, l - 0.34))); path([[px - w * 1.1, z + 0.5], [px, z + 0.9], [px + w * 1.1, z + 0.5], [px + w, z - 1.2], [px + (L[i + 1][0] - L[i][0]) * 0.2, z - 2.2], [px - w, z - 1.2]]); x.fillStyle = gr; x.fill(); x.strokeStyle = 'rgba(14,8,36,0.7)'; x.lineWidth = 0.13; x.stroke(); }
  /* wear, grain */
  for (let i = 0; i < 1500; i++) { x.fillStyle = hash(i, 1) < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(6,2,20,0.1)'; x.fillRect(hash(i, 2) * 38 - 19, hash(i, 3) * 38 - 19, 0.08 + hash(i, 4) * 0.16, 0.08 + hash(i, 5) * 0.5); }
  return E0.done();
}

/* parts as one geometry that wears the painted skin, turned nose to -z; at: a point [x, y, z] it is to turn about */
function dress(parts, at) {
  /* one skin for all: a painted part takes the picture from above, any other a white spot of it */
  const uv = []; for (let i = 0; i < parts.length; i++) { let [g, c] = parts[i]; if (g.index) { g = g.toNonIndexed(); parts[i] = [g, c]; } const p = g.attributes.position.array; for (let v = 0; v < p.length; v += 3) if (c === PAINT) uv.push(0.5 - p[v] / SPAN, 0.5 + p[v + 2] / SPAN); else uv.push(0.002, 0.002); }
  const geo = merge(parts); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (at) geo.translate(-at[0], -at[1], -at[2]); return geo.rotateY(PI);
}
function wear(parts, T) {
  const geo = dress(parts);
  for (const [t, col] of [[T.map, '#fff'], [T.glow, '#1c1c1c']]) { const q = t.image.getContext('2d'); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-over'; q.globalAlpha = 1; q.fillStyle = col; q.fillRect(0, t.image.height - 14, 14, 14); }
  return { geo, mat: paint({ map: T.map, emissive: 0xffffff, emissiveMap: T.glow, emissiveIntensity: 1, roughness: 0.52, metalness: 0.12, envMapIntensity: 0.6 }) };
}

/* ---------- a version: the cape, and what stands on it */
function painted(o) {
  const G = shapeOf(o), parts = [...rim([capeGeo(o, G), PAINT], 0.34)], pt = (R, x = 0, y = 0, n = 14) => { const [g] = tube(R, x, y, PAINT, n, 1); g.deleteAttribute('color'); return [g, PAINT]; };
  const [hz0, hz1, hr] = o.head, E = o.engines, hy = o.headY || 0.6;
  parts.push(...rim(pt(o.needle ? [[hz0 - 3, hr * 1.05, 1.9, hy], [hz0, hr, 1.8, hy], [(hz0 + hz1) / 2, hr * 0.82, 1.5, hy - 0.1], [hz1 - 1.5, hr * 0.5, 0.9, hy - 0.3], [hz1 + 1.4, 0.12, 0.15, hy - 0.5]] : [[hz0 - 3, hr * 1.02, 1.9, hy], [hz0, hr * 0.94, 1.9, hy + 0.1], [hz0 + 2.4, hr, 2, hy + 0.2], [hz1 - 2.2, hr * 0.98, 1.8, hy + 0.1], [hz1 - 0.6, hr * 0.66, 1.2, hy - 0.2], [hz1 + 0.5, hr * 0.26, 0.55, hy - 0.5], [hz1 + 1.5, 0.1, 0.15, hy - 0.8]]), 0.32));
  if (o.legs) for (const L of o.legs) { const [g] = skin(L.map(([x, z, w, h]) => [[w, 0], [w * 0.5, h], [-w * 0.5, h], [-w, 0], [0, -h * 0.7]].map(([a, b]) => [-x + a, 0.1 + b, z])), PAINT, 0.7); g.deleteAttribute('color'); parts.push(...rim([g, PAINT], 0.3)); } /* (x of the legs: on the screen) */
  if (o.canopy) { const [z, k] = o.canopy, y = max(G.top(0, z), z > hz0 - 3 ? hy + 1.7 : 0) - 0.5 * k, C = canopy(y, z, 1.35 * k, 1.4 * k, 3.4 * k, [-0.35, 0.3]); parts.push(...rim(C[0], 0.2), ...C.slice(1)); }
  if (o.crest) for (const [a, l] of [[1, 3.6], [-1, 3.6], [0, 5.4]]) { const [g] = skin([[hz0 + 3.4, 0.45, 0.2, hy + 1.7], [hz0 + 2, 0.75, 0.4, hy + 2.2], [hz0 + 2 - l * 0.6, 0.5, 0.3, hy + 2.9], [hz0 + 2 - l, 0.06, 0.06, hy + 3.3]].map(([z, w, h, y], i) => { const x = a * (0.7 + i * 0.32); return [[x + w, y, z], [x, y + h, z], [x - w, y, z], [x, y - h, z]]; }), (i, k) => lin(i === 2 ? 0x4ccfae : k % 2 ? 0x5438a4 : 0x8466dc), 0.4); parts.push(...rim([g, null], 0.18)); }
  for (const s of [1, -1]) {
    if (o.bars) { const [bx, z0, z1, w] = o.bars, y = G.top(bx + w / 2, (z0 + z1) / 2); /* (the bars stand out a little from the wing: they are guns, their muzzles just seen) */
      const slab = (a, c, h) => { const N = 5, R = Array.from({ length: N }, (_, i) => { const z = mix(z0, z1, i / (N - 1)), k = i === 0 || i === N - 1 ? 0.86 : 1; return [[1, -0.7], [1, h * 0.6], [0.6, h], [-0.6, h], [-1, h * 0.6], [-1, -0.7]].map(([p, q]) => { const px = a + p * w / 2 * k; return [s * px, G.top(a, z) + q, z]; }); }), [g] = skin(R, PAINT, 0.4); g.deleteAttribute('color'); return [g, PAINT]; };
      parts.push(...rim(slab(bx + w / 2, 0, 0.62), 0.16), ...rim(slab(bx - w / 2, 0, 0.3), 0.14), ...both(q => q > 0 ? rod(0.42, 0.4, 1.3, s * (bx + w / 2), y + 0.1, z0 - 0.2, GUN, 10) : rod(0.34, 0.32, 0.9, s * (bx - w / 2), y - 0.1, z0 - 0.2, GUN, 10))); }
    if (o.pods) for (const [x, z0, z1, r] of o.pods) { const y = G.arch(min(x, G.X)) + 0.9, W0 = lin(0xf0ede2), W1 = lin(0x15121c); parts.push(...rim(tube([[z0, r * 0.7, r * 0.7], [z0 + 0.8, r, r], [z1 - 1, r, r], [z1, r * 0.62, r * 0.62]], s * x, y, (i, k) => i === 1 ? W0 : W1, 12, 0.6), 0.2), rod(r * 0.5, r * 0.45, 1.5, s * x, y, z1 - 0.1, GUN, 10), rod(r * 0.62, r * 0.62, 0.4, s * x, y, z1 + 1.1, STEEL, 10)); }
    if (o.intake) { const [x, z, r] = o.intake; parts.push(...rim(pt([[z, r, r * 0.95, 0.5], [z - 2.4, r * 1.06, r * 1.1, 0.55], [mix(z, E[2], 0.6), r, r * 1.05, 0.4], [E[2] + 1.4, E[3] * 1.08, E[3] * 1.08, E[1]]], s * x, 0), 0.3), rod(r * 0.8, r * 0.8, 0.1, s * x, 0.5, z - 0.02, DARK, 14)); }
    if (o.canard) parts.push(...rim(foil(o.canard, s, (i, k) => k > 3 ? lin(0x0d3836) : k === 0 ? lin(0xa4f4d8) : k === 1 ? lin(0x34b09a) : lin(0x1a7a70)), 0.24));
    if (o.fin) { const [x, h, z, lean] = o.fin; parts.push(...rim(skin([-0.28, 0.28].map(q => [[z, 0.6], [z - 3.6, h], [z - 6.4, h + 0.3], [z - 6, 0.6]].map(([w, y]) => [s * (x + (y - 0.6) * lean) + q, y, w])), (i, k) => k === 0 ? lin(0x4ccfae) : lin(0x5438a4), 0.4), 0.24)); }
    parts.push(rod(E[3] * 0.8, E[3], 2.6, s * E[0], E[1], E[2], GUN, 14), rod(E[3] * 0.7, E[3] * 0.7, 0.1, s * E[0], E[1], E[2] - 0.08, lin(0xffb060), 14));
  }
  const { geo, mat } = wear(parts, paintSkin(o, G));
  const [ex, ez, el] = o.eye;
  return { geo, mat, eyes: merge(both(s => box(0.55, 0.5, el, s * (ex - 0.22), hy + 0.95, ez + 0.2, PAINT))).rotateY(PI), eyeMat: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.11, 0.03) }), flames: [[-E[0], E[1], -E[2], E[3] * 0.9], [E[0], E[1], -E[2], E[3] * 0.9]] };
}
/* the original's tail: two crooked legs, the right one longer */
const LEGS = [[[-0.8, -4.5, 1.8, 0.5], [-1.7, -8.4, 2.3, 1.5], [-3.3, -11.8, 1.7, 1.1], [-4.9, -14, 1.1, 0.8], [-6.3, -16.4, 0.2, 0.2]], [[0.8, -4.5, 1.8, 0.5], [1.7, -8.4, 2.3, 1.5], [3.1, -11.8, 1.7, 1.1], [4.6, -14.2, 1.3, 0.9], [5.6, -16, 0.9, 0.6], [7, -18, 0.15, 0.15]]];
const EVEN = [1, -1].map(s => [[0.8, -5, 1.6, 0.5], [1.7, -9, 1.9, 1.3], [3.4, -12.6, 1.3, 1], [5.2, -15.4, 0.8, 0.6], [6.4, -17.8, 0.12, 0.12]].map(([x, ...r]) => [s * x, ...r]));
const CAPE = [[0, 10.6], [2.4, 9.8], [5, 9.4], [8, 8.2], [11, 6.2], [13.6, 3.2], [15.8, -0.6], [17, -4.2], [17.3, -6]];
const FIRE = {
  urvogel: { front: CAPE, back: [[0, -8], [4, -5.4], [9, -5.6], [13, -5.4], [17.3, -6.2]], fingers: [[6.4, 3.6, 1.4], [8.9, 5.4, 1.4], [11.4, 4.2, 1.3], [13.7, 6.4, 1.4], [16.4, 3.6, 1.2]], hull: [5.2, 1.6, 10.6, 3.1], thick: 1.5, arch: 1.1, droop: 1.6, bars: [9.2, 4.6, -3.4, 2], head: [8.6, 16.4, 2.9], eye: [2.65, 12.4, 1.2], legs: LEGS, engines: [2.6, -0.9, -13, 0.95], edge: 1.6 },
  glut: { front: CAPE, back: [[0, -8], [4, -5], [9, -5], [13, -4.8], [17.3, -6.2]], fingers: [[6.2, 5, 1.35], [8.8, 5.6, 1.4], [11.4, 6.4, 1.4], [14, 5.6, 1.35], [16.4, 4.4, 1.2]], hull: [5, 1.6, 10.6, 3.1], thick: 1.5, arch: 1.4, droop: 1.6, bars: [9.2, 4.8, -2.8, 1.8], head: [8.6, 16.2, 2.8], eye: [2.6, 12.4, 1.4], crest: true, legs: LEGS, engines: [2.6, -0.9, -13, 1], edge: 1.5, ember: 1, rows: 5 },
  kriegsvogel: { front: [[0, 10.4], [2.4, 9.6], [5, 9.8], [8, 9], [11, 6.4], [13.8, 2], [15.8, -3], [17.2, -8.4]], back: [[0, -9], [4, -6], [9, -5], [13, -5], [17.2, -8.8]], fingers: [[5.6, 3.6, 1.5], [8.4, 4.4, 1.5], [11.2, 5, 1.5], [13.9, 5, 1.4], [16.2, 4.4, 1.2]], hull: [4.6, 1, 11, 2.9], thick: 1.5, arch: 1.4, droop: 1.8, bars: [9, 5, -2.4, 1.8], head: [8.8, 16.6, 2.6], eye: [2.4, 12.8, 1.5], canopy: [6.6, 1], intake: [4.3, 3.6, 1.4], legs: EVEN, engines: [3.9, 0.3, -12.4, 1.4], edge: 1.4, ember: 0.9 },
  sturm: { front: [[0, 10], [2.4, 9], [5, 8], [8, 6], [11, 3], [14, -1.4], [17.2, -7.4]], back: [[0, -10], [4, -8], [9, -7.2], [13, -7.4], [17.2, -8]], fingers: [[6.4, 3.4, 1.8], [10, 4.2, 1.8], [13.6, 4.2, 1.7], [16.4, 3, 1.1]], sharp: 0.9, hull: [4, 0.6, 11.4, 2.9], thick: 1.4, arch: 0.9, droop: 0.6, pods: [[9.6, -4, 6.4, 0.95]], head: [8.6, 16.8, 2.3], eye: [2.15, 12.8, 1.6], canopy: [7, 1.1], intake: [4.2, 4.4, 1.5], fin: [5.6, 4.6, -5.6, 0.35], legs: EVEN, engines: [4, 0.3, -13.4, 1.5], edge: 1.3, ember: 0.7 },
  jaeger: { front: [[0, 9], [2.4, 7.4], [5, 5.2], [9, 1.8], [13, -2], [17.3, -6.4]], back: [[0, -11.4], [4, -9.4], [9, -8.8], [13, -9.2], [17.3, -10]], fingers: [[7, 2.2, 1.7], [10.4, 2.6, 1.7], [13.8, 2.6, 1.7]], sharp: 1, hull: [3.5, 0, 12.4, 2.7], thick: 1.2, arch: 0.5, droop: -0.6, pods: [[8.6, -3.4, 3.8, 0.85], [17.3, -10, -3.6, 0.55]], head: [8.4, 17, 2], eye: [1.35, 12.9, 1.5], needle: true, canopy: [8.4, 1.15], canard: [[1.8, 12.6, 9.4, 0.5, 0.7], [4, 11, 8.8, 0.4, 0.9], [6.2, 9, 7.8, 0.2, 1]], intake: [3.8, 4.8, 1.55], fin: [5, 5.4, -6.4, 0.4], engines: [3.6, 0.3, -14.4, 1.6], edge: 1.1, edge0: 3.4, skin: 'panels', ember: 0.7 },
  nachtjet: { front: [[0, 14], [1.6, 12.6], [4, 9.4], [8, 5], [12, 0.8], [17.3, -5]], back: [[0, -9], [4, -8.6], [9, -8], [13, -7.6], [17.3, -7]], fingers: [[2.9, 5.4, 2.9], [8.7, 5.4, 2.9], [14.4, 4.4, 2.8]], sharp: 1, hull: [4.4, 1.4, 11, 2.7], thick: 1.3, arch: 0.4, droop: 0.2, bars: [8.4, 1.6, -5.2, 1.7], head: [9, 16.8, 2], eye: [1.35, 12.7, 1.5], needle: true, canopy: [7.8, 1.2], intake: [3.6, 2.6, 1.3], engines: [2.9, 0.2, -12.6, 1.4], edge: 1.2, edge0: 2.6, skin: 'panels', ember: 1 },
};
export { PAINT, VIO, TEAL, clamp, mix, hex, rgb, ramp, tone, shapeOf, capeGeo, easel, dress, wear };
export const FIREHAWKS = Object.fromEntries(Object.entries({
  urvogel: ['FIREHAWK 1: URVOGEL', 'The original Feuervogel, painted large: its cape of a body, ragged feather fingers with bright tips, crystal edge, white and black bars, crooked tail.'],
  glut: ['FIREHAWK 2: GLUT', 'The original outline on fire: more and longer feathers, a crest, embers glowing between the ribs and under the feathers.'],
  kriegsvogel: ['FIREHAWK 3: KRIEGSVOGEL', "Half-way: the original's head and feathers, a cockpit in its back, two engines grown into its body, wings swept back."],
  sturm: ['FIREHAWK 4: STURM', 'More machine: sharper wings, guns in pods, fins, bigger engines; the skin is still feathers.'],
  jaeger: ['FIREHAWK 5: JAEGER', "A jet that wears the bird: needle nose, canards, plated wings with feathers painted on."],
  nachtjet: ['FIREHAWK 6: NACHTJET', "A stealth jet: one flat wing whose saw-toothed back edge is the original's ragged feathers."],
}).map(([k, [name, note]]) => [k, { name, note, trial: true, make: () => painted(FIRE[k]) }]));
