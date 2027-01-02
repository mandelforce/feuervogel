/* Feuervogel 3D: the gorge of level 5's fight, its shape. Pure: no Three.js, no DOM, no Math.random. The rules (gorge-rules.js, inside the game) and the drawing (gorge3d.js) both read it, so a wall is where it is seen.
   u: px up the gorge from its mouth (below 0: the open lake before it); a: px across from the middle of the world, FLY (36) is the height all planes and shots fly at.
   Its section: a frozen river far below, a ledge with rails on either side (a little under the ship, so the trains stand where the shots go), then the walls, far above the ship. The river winds, and the walls with it. */
import { vn, h2 } from './landform.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const DECK = 13, EDGE = 57, FOOT = 97, TRACK = 77, BED = -96, RIM = 108, LEN = 9000;
/* past the part that is fought in the gorge runs up to a glacier, and through it: ICE_A its mouth, ICE_B where it opens on the far side of the mountain. ROOF: how high its hall is */
export const ICE_A = 9792, ICE_B = 15936, ROOF = 288, LAND = 17328;
const inn = u => Math.min(u, ICE_B - u); /* (how far in from the nearer end) */
/* the middle of the gorge; in the ice its bends are long and slight */
export const CX = u => u <= 0 || u >= ICE_B ? 0 : u > 8800 ? lerp(CXG(Math.min(u, 9300)), 30 * Math.sin((u - ICE_A) / 330) * ss(0, 700, ICE_B - u), ss(8800, 9300, u)) : CXG(u);
const CXG = u => ss(0, 420, u) * (50 * Math.sin(u / 236) + 21 * Math.sin(u / 101 + 1.3));
/* how deep in it is (0 at the mouth, 1 from 340 on), and how wide the ledges' wall stands there: wide open before the mouth */
export const deepAt = u => ss(-10, 340, inn(u));
export const footAt = (u, side) => FOOT + 9 * (vn(u / 47, side + 5, 31) - 0.35) * deepAt(u) + (u < 0 ? 95 * ss(0, -420, u) : u > ICE_B ? 95 * ss(0, 420, u - ICE_B) : 0);
/* the hall in the ice: a point of its vault, th from 0 (the right wall's foot) to PI (the left's): [a, y]. Ribs stand in every 150 px or so; it is upright where the ship flies */
export function vault(u, th) { const c = Math.cos(th), s = Math.sin(th), f = footAt(u, c < 0 ? 0 : 1), rib = Math.max(0, Math.cos(u / 24)) ** 10, up = ss(0.15, 0.7, s), y = ROOF * (0.94 + 0.12 * vn(u / 90, 5, 61)) * s ** 0.92; return [CX(u) + Math.sign(c) * Math.abs(c) ** 0.42 * (f + 2 - up * (rib * 9 + 16 * (vn(u / 37, th * 3, 62) - 0.4))), 2 + y - up * (9 * rib + 14 * (vn(u / 29, th * 5, 63) - 0.5))]; }
/* where the vault has fallen in and daylight comes down: { u, a: from the middle, r } */
export const SKYLIGHTS = Array.from({ length: 10 }, (_, i) => ({ u: ICE_A + 420 + i * 560, a: (i % 2 ? 1 : -1) * 26, r: 34 }));
/* the bridges: from u to u + CROSS the rails change walls. Between two of them each track keeps its side */
export const CROSS = 190, BRIDGES = Array.from({ length: 10 }, (_, i) => 640 + i * 860);
/* on which side line `k` (0 or 1) runs at u, -1 .. 1 */
export function lineAt(k, u) { let s = -1; for (const b of BRIDGES) { if (u >= b + CROSS) s = -s; else { if (u > b) s *= 1 - 2 * ss(0.04, 0.96, (u - b) / CROSS); break; } } return k ? -s : s; }
export const trackA = (k, u) => CX(u) + TRACK * lineAt(k, u);
export function gorgeY(a, u) {
  const c = CX(u), side = a < c ? 0 : 1, s = Math.abs(a - c), d = deepAt(u), foot = footAt(u, side), deck = lerp(2.4, DECK, ss(-60, 220, inn(u))), rim = lerp(17, RIM + 34 * (vn(u / 160, side + 9, 41) - 0.4) + 16 * (vn(u / 41, side + 11, 42) - 0.5), d ** 1.2), bed = lerp(1, BED, d);
  if (s < foot) { const e = EDGE + 5 * (vn(u / 23, side + 13, 43) - 0.5) * d; if (s > e) return deck; const t = 1 - s / e, r = 12 + 5 * vn(u / 60, 3, 44); if (s < r) return bed + 0.5 * d; const k = (s - r) / (e - r); return lerp(bed, deck, 0.3 * ss(0, 0.62, k) + 0.7 * ss(0.62, 1, k) ** 1.4) + 5 * d * (vn(a / 11, u / 13, 45) - 0.5) * ss(0, 0.2, k) * ss(1, 0.86, k) * (t > 0 ? 1 : 0); }
  /* the wall: three storeys of rock with ledges where snow lies, each a little further back */
  const x = s - foot, H = rim - deck, w = lerp(60, 30, d) + 9 * d * vn(u / 31, side + 15, 49), k = clamp(x / w, 0, 1), st = 3, ks = clamp(k + 0.3 * k * (1 - k) * 4 * (vn(u / 83, side + 17, 50) - 0.5), 0, 1), i = Math.min(st - 1, Math.floor(ks * st)), f = ks * st - i, up = lerp((i + ss(0, 0.62, f)) / st, ks, 0.9 * ss(0.42, 0.62, vn(u / 38, side * 7 + i, 51))), rough = (vn(a / 9, u / 15, 46) - 0.5) * 7 * d * ss(0, 6, x);
  if (k < 1) return deck + H * up + rough * (1 - Math.abs(2 * f - 1) * 0.4);
  const o = x - w; return rim + rough * 0.6 + d * (o * 0.16 + 13 * (vn(a / 70, u / 70, 47) - 0.5) * ss(0, 50, o)) + (1 - d) * 5 * (vn(a / 40, u / 40, 48) - 0.4) * ss(0, 30, o);
}
/* the cornices: snow that hangs over the rim, ready to fall. { u, s (-1, 1), half } */
export const CORNICES = Array.from({ length: 46 }, (_, i) => ({ u: 420 + i * 186 + 60 * (h2(i, 1, 9) - 0.5), s: h2(i, 2, 9) < 0.5 ? -1 : 1, half: 30 + 16 * h2(i, 3, 9) })).filter(c => BRIDGES.every(b => c.u < b - 60 || c.u > b + CROSS + 60));
