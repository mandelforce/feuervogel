/* Feuervogel 3D: the hill Ravenhold stands on (level 4 on the new land). Pure: no Three.js, no DOM (tests/forest.test.mjs).
   The ship flies in one plane, and nothing on the ground may reach it. So the hill is climbed in steps: at each the ground goes up a rock face (or a ramp, where the road is), and from there to the next it sinks back so
   gently that it is not seen; and all round, the country sinks away as the flight goes on (fall). u: how far behind the castle's gate; x: from the hill's middle */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const FOOT = -560, HALF = 212, WARDS = [[0, 26], [419, 445], [900, 922]]; /* where the hill begins; half the castle's width; its three walls */
export const SLOPE = [-545, -435, -325, -215], TERRACE = [215, 432, 655, 911], END = 1345; const UP = 24, STEP = 9;
/* the gorge before the gate, and the viaduct that carries the road over it: from u */
export const GORGE = -104;
/* outside: how high the ground stands; built: 0 (a road or a house: a ramp) .. 1 (a rock face). The steps bend round the hill, their middle nearest */
export function slopeAt(x, u, built = 1) {
  if (u < FOOT - 90 || u > GORGE) return 0; const v = u - 0.0017 * x * x * (1 - ss(-215, GORGE - 10, u)); let z = 0;
  for (let i = 0; i < SLOPE.length; i++) { const a = SLOPE[i], b = i + 1 < SLOPE.length ? SLOPE[i + 1] : GORGE, f = t => ss(a - t, a + t, v) * (i + 1 < SLOPE.length ? 1 - ss(b - t, b + t, v) : 1) * (0.6 - clamp((v - a) / (b - a), 0, 1) * (i + 1 < SLOPE.length ? 1 : 0.6)); z += UP * (f(42) * (1 - built) + f(7) * built); }
  if (u < SLOPE[0] + 60) z -= UP * 0.4 * ss(FOOT - 90, SLOPE[0] - 7, v) * (1 - ss(SLOPE[0] - 7, SLOPE[0] + 7, v)) * built; /* (a dip before the first step) */
  return z - 78 * Math.pow(ss(0, 1, (Math.abs(x) - spur(u)) / (236 - spur(u))), 1.3) * ss(FOOT - 60, FOOT + 90, u);
}
/* half the width of the back it climbs on: beside it the hill falls away */
export const spur = u => 215 - 62 * ss(FOOT, -300, u);
/* inside the walls: terraces, a wide ramp in the middle of each */
export function wardAt(x, u) { if (u <= TERRACE[0] - 45 || u > END) return 0; const w = ss(22, 30, Math.abs(x)); let z = 0; for (let i = 0; i < TERRACE.length; i++) { const a = TERRACE[i], b = TERRACE[i + 1] ?? END, f = t => ss(a - t, a + t, u) * (i + 1 < TERRACE.length ? 1 - ss(b - t, b + t, u) : 1) * (1 - clamp((u - a) / (b - a), 0, 1)); z += STEP * (f(40) * (1 - w) + f(1.5) * w); } return z; }
/* how deep the country lies below the hill beside row u; and how far down its flank goes `out` px beyond the map's edge */
export const fall = u => 26 + 60 * ss(FOOT, -200, u) + 190 * ss(-330, 700, u);
export const flank = (out, u) => out <= 0 ? 0 : ss(FOOT - 130, FOOT + 120, u) * (fall(u) + 40) * Math.pow(Math.min(1, out / 176), 1.25);
