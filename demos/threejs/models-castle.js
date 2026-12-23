/* Three.js demo: level 4's boss, Ravenhold (used by main.js), in the Feuervogel 3D style, from the parts of models.js. A whole castle, as the game lays it out (its ravenU): a moat, a curtain wall
   with a walk for the guns, an outer yard, an inner ward and the keep's yard, and in it the keep, with an iron raven spread over it, its head towards +z (the player), and a tower that carries the core.
     castleKit(): { bins [{ stone, iron, glow }] (the castle by its length, so that what is out of view is not drawn), floors [{ geo, k }], mats, heightAt(x, u, keepOff) (null: no castle there) }
       its places: x from the castle's middle, z = -u, u the game's own measure: how far behind the gate
     keepKit(): { stone, iron, glow (the keep and its raven), shaft, shaftGlow (the tower, one high: main.js leans and stretches it as the game does), top, topIron (its platform), lids, eye, pupil, rotor, flag }
     keepGun(k): lying along +x, for a mount: 'main' (a howitzer twin), 'aa', 'rocket'
     gateKit(), houseKit(k): the two gates, the barracks, the chapel, the armoury; each { stone, iron, glow, ruin }
   The tower is not as tall as it looks: its top stays under the shots, its shaft leans up the screen by the game's own measure (keepTop), which from above is the same picture. */
import * as THREE from 'three';
import { lin, merge, INK, DARK, GUN, STEEL, box, cyl, rod, axle, rim, skin, facet, shell, paint, both, hash, stout } from './models.js';
import { brushes, tex } from './models-leviathan.js';

const { PI, sin, cos, max, min, abs, atan2, hypot, floor, round } = Math, clamp = (v, a, b) => max(a, min(b, v));
let S1 = lin(0xb4aea4), S2 = lin(0xd2ccc0), S3 = lin(0x8d8981), S4 = lin(0x5f5c58), SL = lin(0x4c5666), SL2 = lin(0x647084), I1 = lin(0x3a3f4e), I2 = lin(0x5d6679), I3 = lin(0x232631), I4 = lin(0xa3adc0), RED = lin(0x8e211c), GOLD = lin(0xb08a3a), WOOD = lin(0x6b4a2c), WOOD2 = lin(0x4d3520), BONE = lin(0xb8b2a0), BRASS = lin(0x9a7a3a), BEAK = lin(0xd0a850), BEAK2 = lin(0x6a5228), I4B = lin(0x737d92), MUD = lin(0x57503f);
/* the castle's looks (?castle=): its stone, its iron, slate and cloth; the bird over the keep (bird: its feathers dark to light, its beak; null: none, slate roofs in its place); floors and moat tinted */
const h4 = (...L) => L.map(lin);
export const LOOKS = {
  raven: { S: h4(0xb4aea4, 0xd2ccc0, 0x8d8981, 0x5f5c58), I: h4(0x3a3f4e, 0x5d6679, 0x232631, 0xa3adc0, 0x737d92), SL: h4(0x4c5666, 0x647084), RED: 0x8e211c, GOLD: 0xb08a3a, bird: h4(0x3a3f4e, 0x5d6679, 0x232631, 0xa3adc0, 0x737d92), beak: h4(0xd0a850, 0x9a7a3a, 0x6a5228), floor: [1, 1, 1], moat: 0x17323c },
  black: { S: h4(0x565560, 0x75737f, 0x403f49, 0x292831), I: h4(0x34343c, 0x54545e, 0x1f1f26, 0x9a968c, 0x6e6a66), SL: h4(0x2c2c36, 0x44444f), RED: 0x9c1c18, GOLD: 0xc89a3c, bird: h4(0x8a6420, 0xb98a30, 0x5c4214, 0xf0cc74, 0xd6a748), beak: h4(0xe8e2d0, 0xb4ac98, 0x6e675a), floor: [0.72, 0.66, 0.7], moat: 0x2a1216 },
  stone: { S: h4(0xb4aea4, 0xd2ccc0, 0x8d8981, 0x5f5c58), I: h4(0x3a3f4e, 0x5d6679, 0x232631, 0xa3adc0, 0x737d92), SL: h4(0x46566e, 0x62748e), RED: 0x8e211c, GOLD: 0xb08a3a, bird: null, floor: [1, 1, 1], moat: 0x17323c },
  sand: { S: h4(0xd8b57c, 0xf0d8a4, 0xae8b58, 0x75592f), I: h4(0x6a5030, 0x927248, 0x3e2e1c, 0xd8bc88, 0xb0905c), SL: h4(0x1f7a78, 0x38a09a), RED: 0x1f7a78, GOLD: 0xe0b040, bird: h4(0x7c4a24, 0xb07038, 0x4c2c16, 0xf0c878, 0xd09a4c), beak: h4(0x3a3230, 0x2c2624, 0x1c1816), floor: [2.1, 1.65, 1.08], moat: 0x7a5c34 },
  ice: { S: h4(0xb4cce0, 0xe8f2fa, 0x86a4c0, 0x567492), I: h4(0x40566e, 0x64809c, 0x283a4e, 0xc8dcec, 0x8cacc8), SL: h4(0x7ea2c0, 0xb4d0e4), RED: 0x2c4c74, GOLD: 0xc8d8e4, bird: h4(0xa8c4da, 0xdceaf4, 0x7898b4, 0xffffff, 0xf0f8ff), beak: h4(0x4a5a6c, 0x344252, 0x222c38), floor: [1.9, 2.15, 2.35], moat: 0x8cb8d0 },
  sea: { S: h4(0xdcdcd4, 0xf6f4ea, 0xb4b6b4, 0x767c82), I: h4(0x2c4662, 0x466a8c, 0x1a2c40, 0xa8c0d4, 0x6e90ae), SL: h4(0x24568a, 0x3c78b0), RED: 0x24568a, GOLD: 0xd0b060, bird: h4(0x4a5a6a, 0xd4dade, 0x26323e, 0xffffff, 0xf0f2f2), beak: h4(0xf0b030, 0xc48a20, 0x80560e), floor: [1.7, 1.78, 1.7], moat: 0x1f6690 },
};
let look = LOOKS.raven;
export function castleLook(k) { look = LOOKS[k] || LOOKS.raven; [S1, S2, S3, S4] = look.S; [I1, I2, I3, I4, I4B] = look.I; [SL, SL2] = look.SL; RED = lin(look.RED); GOLD = lin(look.GOLD); if (look.beak) [BEAK, BRASS, BEAK2] = look.beak; mats = null; return look; }
const EMBER = [2.2, 0.3, 0.1], LAMP = [2, 1.15, 0.42]; /* (what glows: brighter than white, so that it blooms) */
export const FLOOR = 3, WALL = 15, ROOF = 17, DRUM = 18.2, LEAN = 26.2, TOP = 33; /* (LEAN: from here up the tower leans: over the roof's guns, so that it touches none, however far) */

/* ---------- the pictures: laid stone, worn iron plates (both repeat every 32), a floor for each yard (180 wide, repeats every 200) */
const T = 32, PX = 16, tiles = c => { const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
let pics = null;
function art() {
  if (pics) return pics;
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }, grey = (l, a = 1) => `rgba(${l},${l},${l},${a})`;
  /* stone: courses of blocks, each a shade of its own, dark joints, a lit upper edge, chips, streaks of damp and moss */
  const [sc, s] = cv(512, 512), rows = 12, rh = 512 / rows; s.fillStyle = '#77736c'; s.fillRect(0, 0, 512, 512);
  for (let r = 0; r < rows; r++) { let x = -(r % 2) * 34 - hash(r, 3) * 20; const x0 = x; for (let i = 0; x < x0 + 512; i++) { const w = min(58 + hash(r, i) * 46, x0 + 512 - x), l = 178 + hash(r * 7, i * 3) * 66 | 0, W = x0 + 512 - x - w < 34 ? x0 + 512 - x : w; for (const o of [0, 512]) { const X = x + o, Y = r * rh;
    s.fillStyle = `rgb(${l},${l - 3},${l - 9 + (hash(i, r) * 8 | 0)})`; s.fillRect(X + 1.6, Y + 1.6, W - 3.2, rh - 3.2); s.fillStyle = 'rgba(255,255,250,0.28)'; s.fillRect(X + 1.6, Y + 1.6, W - 3.2, 2.4); s.fillStyle = 'rgba(20,18,24,0.3)'; s.fillRect(X + 1.6, Y + rh - 5, W - 3.2, 3.4);
    for (let k = 0; k < 5; k++) { s.fillStyle = grey(hash(k, i + r * 9) < 0.5 ? 60 : 235, 0.13); s.fillRect(X + 4 + hash(i * 5 + k, r) * (W - 14), Y + 5 + hash(k, i + r) * (rh - 14), 3 + hash(k, i) * 9, 2 + hash(i, k) * 5); } } x += W; } }
  for (let i = 0; i < 26; i++) { const x = hash(i, 51) * 512, y = hash(i, 52) * 512, l = 40 + hash(i, 53) * 120, g = s.createLinearGradient(0, y, 0, y + l), m = i % 3 === 0; g.addColorStop(0, m ? 'rgba(58,74,40,0.42)' : 'rgba(24,24,30,0.3)'); g.addColorStop(1, 'rgba(24,24,30,0)'); s.fillStyle = g; s.fillRect(x, y, 5 + hash(i, 54) * 12, l); }
  /* iron: plates with rivets, rust, bare edges */
  const B = brushes(512, 512); B.inField(256, 256, PX, 512, 512, 0, 0, () => { B.x.fillStyle = '#d6d8dc'; B.x.fillRect(-16, -16, 32, 32); B.plates(-16, 16, -16, 16, 4, 5.33, 1.2); for (let i = 0; i < 46; i++) { const a = hash(i, 21) * 30 - 15, b = hash(i, 22) * 30 - 14; if (i % 3) B.rust(a, b, 1.5 + hash(i, 23) * 4, 0.3 + hash(i, 24) * 0.8, 0.4); else B.line([[a, b], [a + 1.6, b - 0.8]], 'rgba(255,255,255,0.7)', 0.12); } });
  /* the floors, 4 pixels a unit */
  const floorArt = f => { const [c, x] = cv(720, 800); x.scale(4, 4); f(x); return c; };
  const slab = (x, X, Y, w, h, col, k = 1) => { for (const o of [0, 200, -200]) { if (Y + o > 200 || Y + o + h < 0) continue; x.fillStyle = col; x.fillRect(X + 0.3, Y + o + 0.3, w - 0.6, h - 0.6); x.fillStyle = `rgba(255,250,240,${0.12 * k})`; x.fillRect(X + 0.3, Y + o + 0.3, w - 0.6, 0.45); x.fillStyle = `rgba(8,8,14,${0.26 * k})`; x.fillRect(X + 0.3, Y + o + h - 0.8, w - 0.6, 0.5); } };
  const blot = (x, X, Y, rx, ry, col) => { for (const o of [0, 200, -200]) { x.save(); x.translate(X, Y + o); x.scale(rx, ry); const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, col); g.addColorStop(0.6, col.replace(/[\d.]+\)$/, m => parseFloat(m) * 0.6 + ')')); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore(); } };
  const tone = (a, h, k) => `rgb(${a.map(v => clamp(v + (h - 0.5) * k, 0, 255) | 0)})`, crack = (x, i, sd) => { let a = hash(i, sd) * 176, b = 8 + hash(i, sd + 1) * 180, t = hash(i, sd + 2) * 7; x.strokeStyle = 'rgba(14,13,18,0.6)'; x.lineWidth = 0.35; x.beginPath(); x.moveTo(a, b); for (let k = 0; k < 9; k++) { t += (hash(i, k + sd + 3) - 0.5) * 1.6; a += cos(t) * 2; b += sin(t) * 2; x.lineTo(a, b); } x.stroke(); };
  const outer = floorArt(x => { x.fillStyle = '#2c2a28'; x.fillRect(0, 0, 180, 200); for (let j = 0; j < 25; j++) for (let i = -1; i < 16; i++) slab(x, i * 12 + (j % 2) * 6, j * 8, 12, 8, tone([99, 95, 89], hash(i + 3, j), 34)); for (let i = 0; i < 26; i++) blot(x, hash(i, 1) * 180, hash(i, 2) * 200, 5 + hash(i, 3) * 13, 4 + hash(i, 4) * 9, i % 3 ? 'rgba(22,19,17,0.34)' : 'rgba(62,76,44,0.4)'); for (const d of [-7, 7]) for (let j = 0; j < 40; j++) blot(x, 90 + d + (hash(j, 9) - 0.5) * 3, j * 5, 2.6, 4, 'rgba(30,24,18,0.34)'); for (let i = 0; i < 9; i++) crack(x, i, 30); });
  const inner = floorArt(x => { x.fillStyle = '#2b2927'; x.fillRect(0, 0, 180, 200); for (let j = 0; j < 50; j++) for (let i = -1; i < 37; i++) { const X = i * 5 + (j % 2) * 2.5, m = hash(floor(i / 6) + 40, floor(j / 8)) > 0.72; slab(x, X, j * 4, 5, 4, tone(m ? [70, 84, 56] : [88, 84, 78], hash(i + 5, j * 3), 34), 0.8); }
    for (let j = 0; j < 20; j++) for (let i = 0; i < 3; i++) slab(x, 78 + i * 8, j * 10 + (i % 2) * 5, 8, 10, tone([122, 111, 92], hash(i, j + 70), 26)); for (const q of [77, 102]) { x.fillStyle = 'rgba(16,14,14,0.6)'; x.fillRect(q, 0, 1, 200); } for (let i = 0; i < 26; i++) blot(x, hash(i, 5) * 180, hash(i, 6) * 200, 5 + hash(i, 7) * 12, 4 + hash(i, 8) * 9, i % 3 ? 'rgba(20,18,17,0.36)' : 'rgba(58,78,42,0.42)'); for (let i = 0; i < 6; i++) crack(x, i, 60); });
  const keep = floorArt(x => { x.fillStyle = '#1e1c23'; x.fillRect(0, 0, 180, 200); for (let j = 0; j < 20; j++) for (let i = 0; i < 18; i++) slab(x, i * 10, j * 10, 10, 10, tone((i + j) % 2 ? [76, 73, 84] : [66, 63, 74], hash(i, j + 11), 22), 1.1);
    for (const s of [0, 1]) { const q = s ? 172 : 5; x.fillStyle = '#7d2a22'; x.fillRect(q, 0, 3, 200); x.fillStyle = 'rgba(176,138,58,0.8)'; x.fillRect(q - 0.7, 0, 0.6, 200); x.fillRect(q + 3.1, 0, 0.6, 200); } for (let i = 0; i < 24; i++) blot(x, hash(i, 15) * 180, hash(i, 16) * 200, 5 + hash(i, 17) * 14, 4 + hash(i, 18) * 10, 'rgba(12,11,16,0.4)'); for (let i = 0; i < 12; i++) crack(x, i, 90); });
  return pics = { stone: tiles(sc), iron: tiles(B.c), floors: [outer, inner, keep].map(tiles) };
}
let mats = null;
export function castleMats() {
  if (mats) return mats;
  const A = art(), m = (map, o) => paint({ map, roughness: 0.9, metalness: 0.04, ...o }), hot = { color: 0xffe6c4, emissive: 0x7a6a58 };
  return mats = { stone: m(A.stone), iron: m(A.iron, { roughness: 0.6, metalness: 0.35 }), glow: new THREE.MeshBasicMaterial({ vertexColors: true }), hitS: m(A.stone, hot), hitI: m(A.iron, hot), floors: A.floors.map(map => new THREE.MeshStandardMaterial({ map, color: new THREE.Color(...look.floor), roughness: 0.94, metalness: 0 })) };
}
/* parts as one geometry, the picture laid on by where each face looks; a part with a third entry { r, x, z } is round: laid on round it */
function lay(parts) {
  const uv = [];
  const L = parts.map(([g, c, o]) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position.array;
    for (let i = 0; i < p.length; i += 9) { const a = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]], b = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]], nx = abs(a[1] * b[2] - a[2] * b[1]), ny = abs(a[2] * b[0] - a[0] * b[2]), nz = abs(a[0] * b[1] - a[1] * b[0]), up = !(o && o.k) && ny >= max(nx, nz), t0 = o && atan2((p[i] + p[i + 3] + p[i + 6]) / 3 - o.x, (p[i + 2] + p[i + 5] + p[i + 8]) / 3 - o.z);
      for (let v = i; v < i + 9; v += 3) { const X = p[v], H = p[v + 1], Z = p[v + 2]; if (up) uv.push(X / T, -Z / T); else if (o) { const t = atan2(X - o.x, Z - o.z), d = atan2(sin(t - t0), cos(t - t0)); uv.push((t0 + d) * round(o.r * 2 * PI / T) / (2 * PI), H * (o.k || 1) / T); } else uv.push((nx > nz ? Z : X) / T, H / T); } }
    return [g, c]; });
  const geo = merge(L); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return geo;
}
const glowGeo = L => L.length ? merge(L.map(([g, c]) => [g, c])) : null;
const lit = (w, h, l, x, y, z, c = EMBER) => [new THREE.BoxGeometry(w, h, l).translate(x, y, z), c];
/* round things of stone: rim() of a drum whose sides get the picture laid round them */
const drum = (r0, r1, h, x, y, z, c, t = 0.4, n = 24) => { const [a, b] = rim(cyl(r0, r1, h, x, y, z, c, 1, 1, n), t); return [[a[0], a[1], { r: r1, x, z }], b]; };
const merlon = (x, y, z, a, c, k = 1) => rim(box(4.2 * k, 2.6 * k, 2.4 * k, x, y + 1.2 * k, z, c, a), 0.24);
const crown = (r, x, y, z, n, c, k = 1) => Array.from({ length: n }, (_, i) => merlon(x + sin((i + 0.5) / n * 2 * PI) * r, y, z + cos((i + 0.5) / n * 2 * PI) * r, (i + 0.5) / n * 2 * PI, i % 3 ? c : S1, k)).flat();
/* a raven's feather: an iron blade from (0, 0) along +x, pointed, with a rib; then drooped, fanned and put in its place */
const feather = (l, w, at, fan, droop, c, t = 1) => { const P = [[0, -w * 0.6], [l * 0.62, -w], [l * 0.9, -w * 0.55], [l, 0.1 * w], [l * 0.84, w * 0.8], [0, w * 0.6]], [g] = skin([0, 1].map(i => P.map(([a, b]) => [a, i * t + (b > 0 ? 0 : 0.25), b])), c, 0.3), put = q => q.rotateZ(-droop).rotateY(-fan).translate(...at); return rim([put(g), c], 0.26).concat([[put(new THREE.BoxGeometry(l * 0.8, 0.5, 0.5).translate(l * 0.42, t + 0.25, 0)), I4]]); };

/* ---------- the castle's plan: all that is alike on either side is given once, s: 1 or -1 */
const FORTS = [[94, 12], [94, 432], [72, 911], [82, 239], [82, 690]], GUNS = [110, 210, 330, 530, 650, 770], GR = u => u === 210 ? 10 : 13.6, IN = 89.5, OUT = 112, inFort = (x, u, m = 0) => FORTS.some(([a, b]) => abs(abs(x) - a) < 19.6 + m && abs(u - b) < 19.6 + m), onGun = (x, u, m) => GUNS.some(g => hypot(abs(x) - 95, u - g) < GR(g) + m) || hypot(abs(x) - 50, u - 432) < 13.6 + m;
/* how high the castle stands at a place: null outside it, -3 in the moat (its bridges: main.js gives the side tracks' places) */
export function heightAt(x, u, tracks = []) {
  if (u < -26 || u > 1372) return null; const a = abs(x);
  if (u < -4) return a < 14.6 || tracks.some(t => abs(x - t[0]) < 11) ? FLOOR : -3; if (u > 1344) return tracks.some(t => abs(x - t[1]) < 11) ? FLOOR : -3;
  if (a > OUT) return null; if (inFort(x, u, 0.6)) return FLOOR;
  if (a > IN - 1.4 || onGun(x, u, 0.8)) return WALL; if (hypot(a - 97, u - 1332) < 18) return WALL;
  if ((u < 22 || (u >= 419 && u < 445)) && a > 34) return WALL; if (u >= 900 && u < 922 && a > 15) return WALL; if (u > 1320) return WALL;
  if (a < 41 && abs(u - 1120) < 41) return ROOF; return FLOOR;
}
const BIN = 236;
export function castleKit(ruin = false) {
  const stone = [], iron = [], glow = [], bin = u => clamp(floor((u + 30) / BIN), 0, 5), to = (A, u, L) => (A[bin(u)] || (A[bin(u)] = [])).push(...L), gone = (x, u) => ruin && hash(round(x * 3), round(u)) < 0.35;
  const st = (u, ...L) => to(stone, u, L), ir = (u, ...L) => to(iron, u, L), gl = (u, ...L) => to(glow, u, L);
  /* a piece of wall from x0..x1, u0..u1: its body, its foot, the slabs of the walk */
  const wall = (x0, x1, u0, u1, h = WALL, c = S1) => { const cx = (x0 + x1) / 2, w = abs(x1 - x0), u = (u0 + u1) / 2, l = u1 - u0; st(u, ...rim(box(w, h + 7, l, cx, (h - 7) / 2, -u, c), 0.5), box(w - 2.4, 0.3, l - 1, cx, h + 0.05, -u, S3)); };
  const teeth = (x0, u0, x1, u1, y = WALL, c = S2) => { const L = hypot(x1 - x0, u1 - u0), n = max(1, round(L / 7.6)), a = atan2(x1 - x0, u1 - u0) + PI / 2; for (let i = 0; i < n; i++) { const f = (i + 0.5) / n, x = x0 + (x1 - x0) * f, u = u0 + (u1 - u0) * f; if (onGun(x, u, 1) || inFort(x, u, 1.5) || gone(x, u)) continue; st(u, ...merlon(x, y, -u, a, hash(i, round(x)) < 0.3 ? S1 : c)); } };
  for (const s of [1, -1]) {
    /* the curtain wall, in lengths; beside the forts that stand in it only its outer skin */
    for (const [a, b] of [[31.4, 219.4], [258.6, 412.4], [451.6, 670.4], [709.6, 1314]]) for (let u = a; u < b - 1;) { const v = b - u < 150 ? b : u + 116; wall(s * IN, s * OUT, u, v); u = v; }
    for (const [a, b] of [[219.4, 258.6], [670.4, 709.6]]) wall(s * 101.8, s * OUT, a, b);
    teeth(s * 110.6, 30, s * 110.6, 1314); teeth(s * 90.9, 30, s * 90.9, 1314, WALL, S2);
    /* buttresses into the yards, and what hangs and stands along the wall: chains of red banners, braziers */
    for (let u = 58; u < 1300; u += 52) { if (inFort(s * 86, u, 6) || onGun(s * 90, u, 3) || (u > 395 && u < 470) || (u > 880 && u < 945)) continue; st(u, ...rim(skin([-2.6, 2.6].map(d => [[IN + 0.5, -3], [IN - 4.4, -3], [IN - 3.4, 6], [IN - 0.8, 12.6], [IN + 0.5, 12.6]].map(([x, y]) => [s * x, y, d - u])), S3, 0.3), 0.3)); }
    /* the platforms of the guns on the walk */
    for (const u of GUNS) { const r = GR(u); st(u, ...drum(r, r - 2.4, 9, s * 95, WALL - 4.4, -u, S3, 0.4, 20), ...drum(r + 0.3, r + 0.3, 1, s * 95, WALL - 0.4, -u, S2, 0.3, 20)); }
    /* the forts' footings (the game lets the fort at 230 and the gun at 220 overlap: here they stand 9 and 10 apart from there, main.js: castleSpot) */
    for (const [x, u] of FORTS) st(u, ...rim(box(41, 6.6, 41, s * x, FLOOR - 2.9, -u, S4), 0.4));
    /* the cross walls: before the outer yard, the inner ward, the keep's yard; at the back */
    wall(s * 34, s * 74.4, 0, 22); wall(s * 34, s * 74.4, 419, 445); wall(s * 16, s * 52.4, 900, 922);
    for (const [a, b, u0, u1] of [[34, 74.4, 0, 22], [34, 74.4, 419, 445], [16, 52.4, 900, 922]]) { teeth(s * a, u0 + 1.4, s * b, u0 + 1.4); teeth(s * a, u1 - 1.4, s * b, u1 - 1.4); }
    /* the ravens' banners on them, seen as you come */
    for (const [u, X] of [[0, [44, 64]], [419, [44, 64]], [900, [26, 44]]]) for (const x of X) { const z = -u + 0.9; ir(u, box(8.4, 0.7, 0.9, s * x, 14.4, z, GOLD), box(7.4, 12, 0.35, s * x, 8.2, z, RED), box(7.4, 0.8, 0.45, s * x, 3.4, z, GOLD), box(1, 6.6, 0.45, s * x, 8.6, z + 0.05, DARK), ...[1, -1].map(q => [new THREE.BoxGeometry(3.4, 1.1, 0.45).rotateZ(q * 0.55).translate(s * x + q * 1.9, 9.8, z + 0.05), DARK])); }
    /* the keep yard's gateway: two posts, on each a raven of iron */
    st(911, ...rim(box(6.6, 27, 25, s * 15.4, 6.6, -911, S3), 0.5), ...rim(box(8.4, 2, 27, s * 15.4, 20.6, -911, S2), 0.4)); ir(911, ...raven(s * 15.4, 21.6, -904, 1.25));
    /* the round towers at the back, their roofs of slate */
    st(1332, ...drum(17, 18, 26, s * 97, 6, -1332, S1, 0.5), ...drum(19, 17.4, 2.4, s * 97, 18.6, -1332, S2), ...crown(17.6, s * 97, 19.6, -1332, 14, S2)); ir(1332, ...rim([new THREE.ConeGeometry(15.4, 11, 16).translate(s * 97, 25.4, -1332), SL], 0.4), ...[0.35, 0.68].map(k => [new THREE.CylinderGeometry(15.4 * k + 0.25, 15.4 * k + 0.6, 0.6, 16).translate(s * 97, 30.9 - 11 * k, -1332), SL2]), cyl(0.3, 0.3, 4, s * 97, 32, -1332, GOLD));
    /* in the yards: sandbags, stakes against tanks, crates, braziers whose coals glow */
    const bags = (x, u) => Array.from({ length: 11 }, (_, i) => i > 7 ? 0 : [new THREE.SphereGeometry(1, 8, 5).scale(2.3, 1.1, 1.3).rotateY(i * 0.42 + 0.3).translate(s * x + cos(i * 0.42 - 0.1) * 8, FLOOR + 0.7, -u + sin(i * 0.42 - 0.1) * 6), i % 2 ? MUD : lin(0x6e664f)]).filter(Boolean);
    for (const [x, u] of s > 0 ? [[28, 520], [28, 700], [42, 160]] : [[26, 610], [42, 300]]) st(u, ...bags(x, u));
    for (const [x, u] of [[72, 380], [72, 860], [22, 90]]) for (const q of [0, 1, 2]) ir(u, [new THREE.BoxGeometry(9, 0.9, 0.9).rotateZ(0.7).rotateY(q * PI / 3 * 2 + 0.4).translate(s * x, FLOOR + 2.6, -u), q ? I2 : lin(0x6a4632)]);
    for (const [x, u] of [[17.5, 36], [17.5, 402], [17.5, 458], [22, 940], [78, 1080], [78, 1172]]) { ir(u, ...rim(cyl(2.6, 1.5, 2.2, s * x, FLOOR + 4.4, -u, I1, 1, 1, 10), 0.22), cyl(0.5, 0.9, 3.6, s * x, FLOOR + 1.6, -u, I3, 1, 1, 6)); gl(u, [new THREE.IcosahedronGeometry(1.7, 0).scale(1, 0.55, 1).translate(s * x, FLOOR + 5.6, -u), [2.6, 0.95, 0.2]]); }
    /* the bank of the moat, before and behind, right across the wide world */
    for (const u of [-27.2, 1373.2]) for (let i = 0; i < 9; i++) st(u, ...rim(box(43, 10, 2.8, s * (20 + i * 43), 0.2 + hash(i, u) * 0.5, -u, i % 2 ? S3 : S4), 0.3));
    for (const u of [-3.4, 1344.6]) for (let i = 0; i < 5; i++) st(u, box(60, 9, 1.6, s * (142 + i * 60), -0.8, -u, S4));
  }
  wall(-79, 79, 1322, 1344); teeth(-78, 1323.4, 78, 1323.4); teeth(-78, 1342.6, 78, 1342.6);
  for (const x of [-52, -26, 0, 26, 52]) ir(1322, box(9, 0.7, 0.9, x, 14.4, -1321, GOLD), box(8, 12, 0.4, x, 8.2, -1321, RED));
  /* the bridge over the moat: planks, a beam on either side, chains to the gate */
  for (let i = 0; i < 9; i++) ir(-15, box(28, 1.2, 2.3, 0, FLOOR - 0.5, 4.6 + i * 2.55, i % 3 ? WOOD : WOOD2)); for (const s of [1, -1]) ir(-15, ...rim(box(1.8, 2, 24, s * 14.4, FLOOR, 15, WOOD2), 0.3), [new THREE.BoxGeometry(0.7, 0.7, 21).rotateX(0.62).translate(s * 14.4, FLOOR + 7, 8), I2]);
  /* the inner ward's two wells and the raven on its pillar; the ring in the keep's yard where the raven's own aircraft stands */
  for (const u of [470, 880]) st(u, ...drum(6.4, 7, 3.4, 0, FLOOR + 1.4, -u, S2, 0.35, 16), cyl(4.4, 4.4, 0.3, 0, FLOOR + 3.1, -u, INK, 1, 1, 16));
  st(700, ...rim(box(15, 2, 15, 0, FLOOR + 0.9, -700, S3), 0.35), ...rim(box(9, 6, 9, 0, FLOOR + 4, -700, S1), 0.35)); ir(700, ...raven(0, FLOOR + 7, -696, 2.1));
  for (const r of [26, 23.6]) ir(1214, [new THREE.RingGeometry(r - (r > 25 ? 0.9 : 0.5), r, 44).rotateX(-PI / 2).translate(0, FLOOR + 0.12, -1214), r > 25 ? GOLD : RED]);
  ir(1214, ...both(s => [box(1.4, 1.4, 92, s * 21, FLOOR + 0.6, -1212, I2), box(1.4, 1.4, 92, s * 28, FLOOR + 0.6, -1212, I2), ...Array.from({ length: 12 }, (_, i) => box(8, 0.7, 1.6, s * 24.5, FLOOR + 0.4, -1170 - i * 7.8, i % 3 ? I3 : GOLD))])); /* (the rails it starts from) */
  /* the floors */
  const floors = [[-3, 420, 0], [420, 911, 1], [911, 1322, 2]].map(([a, b, k]) => { const g = new THREE.PlaneGeometry(180, b - a).rotateX(-PI / 2).translate(0, FLOOR, -(a + b) / 2), U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setY(i, U.getY(i) * (b - a) / 200); return { geo: g, k }; });
  return { bins: Array.from({ length: 6 }, (_, i) => ({ stone: lay(stone[i] || []), iron: iron[i] ? lay(iron[i]) : null, glow: glowGeo(glow[i] || []) })), floors, mats: castleMats() };
}
/* a timber bridge for the tracks beside the castle */
export const bridgeKit = () => lay([...Array.from({ length: 12 }, (_, i) => box(21, 1.1, 2.4, 0, -0.5, -13.8 + i * 2.5, i % 3 ? WOOD : WOOD2)), ...both(s => rim(box(1.6, 1.8, 30, s * 10.6, 0.2, 0, WOOD2), 0.28))]);
/* a raven sitting, its beak towards +z */
function raven(x, y, z, k = 1) {
  const P = L => L.map(([g, c]) => [g.scale(k, k, k).translate(x, y, z), c]);
  return P([...rim(skin([[-7.4, 0.4, 0.3, 1.6], [-4.6, 1.3, 0.8, 2.6], [-1.6, 2.1, 0.8, 4.6], [0.8, 1.9, 1.4, 6], [2, 1.3, 3.6, 7.2], [3.4, 1.1, 5, 7.3], [4.2, 0.6, 5.4, 6.7]].map(([q, w, lo, hi]) => [[w * 0.5, hi], [w, (hi + lo) / 2 + 0.6], [w * 0.7, lo], [-w * 0.7, lo], [-w, (hi + lo) / 2 + 0.6], [-w * 0.5, hi]].map(([a, h]) => [a, h, q])), I1, 0.5), 0.22), ...both(s => rim(skin([[2.4, 1.2, 5], [2.5, 0.9, 5.2]].map((_, i) => [[1.4, 1.2, 5.2], [0.4, 3.4, 1.4], [-6.6, 0.8, 1], [-3.4, 1.6, 3.8]].map(([q, a, h]) => [s * (a + 0.2 + i * 0.5), h, q])), I2, 0.3), 0.18)), [new THREE.ConeGeometry(0.62, 3, 6).rotateX(PI / 2 + 0.24).translate(0, 5.9, 5.4), GOLD]]);
}

/* ---------- the keep: stone, 80 across, a drum at each corner for a gun; over it the raven of iron, its wings hanging down either side, its tail behind, its head and beak over the gate before it */
export function keepKit() {
  const st = [], ir = [], gl = [];
  st.push(...rim(shell(facet(40, -40, 40, 7, 7), -4, [[0, 1.05], [8, 1.02], [ROOF + 4, 1]], S1), 0.55), ...rim(shell(facet(36.4, -36.4, 36.4, 6, 6), ROOF - 0.6, [[0, 1], [0.9, 1]], S3), 0.2));
  for (const x of [-32, 32]) for (const z of [-32, 32]) st.push(...drum(11.4, 12.4, 24, x, 5.8, z, S2, 0.45), ...drum(12.2, 11.4, 1.8, x, 17.1, z, S1, 0.35), cyl(10.4, 10.4, 0.5, x, DRUM - 0.1, z, S4, 1, 1, 24));
  for (const x of [-15.6, 15.6]) for (const z of [-38.6, 38.6]) st.push(...merlon(x, ROOF, z, 0, S2, 0.95)); for (const x of [-9.4, 9.4]) st.push(...merlon(x, ROOF, -38.6, 0, S2, 0.95));
  st.push(...drum(19.7, 21, LEAN - ROOF + 1, 0, (LEAN + ROOF) / 2, 0, S3, 0.4, 28)); /* (the tower's foot) */
  /* the gate under the beak, slits in the walls, the coals behind them */
  ir.push(...rim(box(15, 13, 2, 0, 7, 40.6, I3), 0.35), ...[-5, -2.5, 0, 2.5, 5].map(x => box(0.9, 12, 0.7, x, 7, 41.9, I2)), box(14, 0.9, 0.8, 0, 9, 42, I2)); for (const s of [1, -1]) { gl.push(lit(0.5, 4.6, 1, s * 41, 8, -10), lit(0.5, 4.6, 1, s * 41, 8, 10)); st.push(...rim(box(4, 15, 5, s * 11, 6, 42, S3), 0.35)); }
  if (look.bird) { const iron = [I1, I2, I3, I4, I4B]; [I1, I2, I3, I4, I4B] = look.bird;
  /* the wings: an arm of iron from the shoulder over the keep's edge and out, long feathers hanging back from it, a row of short ones over them. Between the guns' drums they stay on the roof; outside
     them they spread and hang down into the yard */
  const bone = (a, b, r0, r1, c) => { const d = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), g = new THREE.CylinderGeometry(r1, r0, d, 10).translate(0, d / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3((b[0] - a[0]) / d, (b[1] - a[1]) / d, (b[2] - a[2]) / d))).translate(...a); return rim([g, c], 0.3); };
  const J = [[19, 18.8, 13.6], [45, 18.4, 14.2], [60, 16.4, 6], [68, 14.4, -7]], onArm = x => { let i = 1; while (i < 3 && J[i][0] < x) i++; const t = (x - J[i - 1][0]) / (J[i][0] - J[i - 1][0]); return [0, 1, 2].map(k => J[i - 1][k] + (J[i][k] - J[i - 1][k]) * t); };
  for (const s of [1, -1]) {
    const W = (l, w, x, y, z, fan, droop, c, t) => ir.push(...feather(l, w, [x, y, z], fan, droop, c, t).map(([g, c2]) => [s > 0 ? g : flip(g), c2]));
    /* [where on the arm, how long, how wide, how far it leans outwards, how far down] */
    [[22, 31, 2.9, 0, 0.02], [27, 32, 2.9, 0, 0.02], [32, 32.5, 2.9, 0, 0.03], [37, 33, 2.9, 0.02, 0.04], [42, 36, 3, 0.05, 0.07], [47, 47, 3.3, 0.07, 0.14], [52, 51, 3.4, 0.14, 0.17], [57, 50, 3.4, 0.22, 0.17], [61.5, 45, 3.3, 0.32, 0.16], [65, 37, 3.1, 0.45, 0.15], [67.6, 27, 2.8, 0.62, 0.13]].forEach(([x, l, w, f, d], i) => { const p = onArm(x); W(l, w, p[0], p[1] - 1.7 + (i % 2) * 0.35, p[2], f - PI / 2, d, i % 2 ? I1 : I3); });
    [[24, 15, 0], [29, 15.5, 0], [34, 16, 0.02], [39.5, 17, 0.04], [45, 20, 0.08], [50.5, 23, 0.14], [56, 23, 0.24], [61, 20, 0.36], [65.4, 15, 0.52]].forEach(([x, l, f], i) => { const p = onArm(x); W(l, 2.8, p[0], p[1] - 0.5 + (i % 2) * 0.3, p[2], f - PI / 2, 0.07, i % 2 ? I2 : I4B); });
    for (let i = 0; i < 3; i++) ir.push(...bone(J[i], J[i + 1], 2.3 - i * 0.4, 1.9 - i * 0.4, I2).map(([g, c]) => [s > 0 ? g : flip(g), c])); for (const [i, r] of [[0, 3], [1, 2.6], [2, 2]]) ir.push(...rim([new THREE.SphereGeometry(r, 12, 8).translate(s * J[i][0], J[i][1], J[i][2]), I4], 0.26));
    for (let i = 0; i < 2; i++) { const [a, b] = [J[i], J[i + 1]], d = hypot(b[0] - a[0], b[2] - a[2]); gl.push([new THREE.BoxGeometry(d * 0.74, 0.5, 0.6).rotateY(-atan2(b[2] - a[2], b[0] - a[0])).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 2.2 - i * 0.4, (a[2] + b[2]) / 2), [1.5, 0.17, 0.06]].map((q, k) => k || s > 0 ? q : flip(q))); }
    /* the neck's feathers, the cheek, the eye */
    [[17, 2.8, 11.6, 24, 1.0], [15, 2.6, 9.6, 29, 1.2]].forEach(([l, w, x, z, f], i) => W(l, w, x, 17.2 + i * 0.8, z, f, 0.03, i ? I2 : I1));
    gl.push([new THREE.SphereGeometry(2.3, 12, 8).scale(0.85, 0.8, 1.35).translate(s * 8.3, 23.4, 49), [3.4, 0.5, 0.14]]); ir.push(...rim(box(2, 1.5, 9.4, s * 7.7, 25.7, 48.2, I2, s * -0.16, 0.2), 0.28));
    [[-7, 24, 0.16], [-2.4, 27, 0.06]].forEach(([x, l, f], i) => ir.push(...feather(l, 3.2, [0, 0, 0], PI / 2 * -1, 0.2, i ? I1 : I3).map(([g, c2]) => [g.rotateY(s * f).translate(s * -x, 17.6 + i * 0.5, -36), c2])));
  }
  /* the head: a skull of plates, a heavy beak, hooked */
  const ring = (z, w, lo, hi, k = 0.5) => [[w * k, hi], [w, lo + (hi - lo) * 0.62], [w * 0.92, lo + (hi - lo) * 0.2], [w * 0.5, lo], [-w * 0.5, lo], [-w * 0.92, lo + (hi - lo) * 0.2], [-w, lo + (hi - lo) * 0.62], [-w * k, hi]].map(([a, h]) => [a, h, z]);
  ir.push(...rim(skin([ring(21, 11.4, 15, 21), ring(32, 10.6, 15.6, 23.6), ring(41, 10.2, 16, 26.6), ring(49, 9, 16.4, 27), ring(55, 6.4, 17, 24.8)], (i, k) => k === 7 ? I2 : k === 0 || k === 6 ? I1 : I3, 0.3), 0.45));
  ir.push(...rim(skin([ring(53.4, 5.8, 18.4, 25), ring(61, 4.6, 18, 24.2), ring(69, 3, 16.6, 21.8), ring(75, 1.1, 12.6, 17.4)], (i, k) => k === 7 ? BEAK : k === 0 || k === 6 ? BRASS : BEAK2, 0.3), 0.38), ...rim(skin([ring(53, 4.8, 15.4, 17.6), ring(61, 3.4, 15, 17), ring(68, 1.2, 15, 16)], BEAK2, 0.3), 0.3)); gl.push(lit(6.6, 0.7, 9, 0, 17.9, 56.4, [1.6, 0.2, 0.07])); for (const s of [1, -1]) ir.push(box(0.9, 0.5, 2.6, s * 2.6, 24.3, 59.4, INK));
  for (let i = 0; i < 4; i++) ir.push(...rim(box(1.2, 1.7, 4.6, 0, 27.3 - i * 0.75 - (i > 2 ? 0.5 : 0), 46.4 - i * 6, i % 2 ? I2 : I4, 0, -0.22), 0.2));
  [I1, I2, I3, I4, I4B] = iron; } else {
    /* no bird: slate roofs over the halls on either side, a gatehouse with two turrets before the tower, one long hall */
    const gable = (x, z, w, l, y, h) => [...rim(box(w * 2 - 1.6, 4, l * 2 - 1.6, x, y - 1.4, z, S2), 0.3), ...rim(skin([-l, l].map(q => [[x + w, y], [x, y + h], [x - w, y]].map(([a, b]) => [a, b, z + q])), (i, q) => q === 0 ? SL2 : q === 1 ? SL : S3, 0.3), 0.35), ...[-0.6, -0.2, 0.2, 0.6].flatMap(q => [1, -1].map(m => [new THREE.BoxGeometry(w * 1.12, 0.35, 0.5).rotateZ(-m * atan2(h, w)).translate(x + m * w / 2, y + h / 2 + 0.15, z + q * l), I3]))];
    for (const s of [1, -1]) { ir.push(...gable(s * 31, 0, 8.4, 15.8, 19.4, 3.6)); st.push(...drum(6.6, 7.2, 25, s * 11.2, 9.6, 42, S2, 0.4, 18), ...crown(6.2, s * 11.2, 22, 42, 8, S1, 0.7)); ir.push(...rim([new THREE.ConeGeometry(5.4, 6, 14).translate(s * 11.2, 25, 42), SL], 0.3), cyl(0.3, 0.3, 2.6, s * 11.2, 28.6, 42, GOLD)); gl.push(lit(1, 3.4, 0.5, s * 11.2, 14, 49.2, LAMP), lit(0.4, 1.6, 2.4, s * 39.2, 18.4, -8, LAMP), lit(0.4, 1.6, 2.4, s * 39.2, 18.4, 8, LAMP)); }
    st.push(...rim(box(15, 22, 12, 0, 8, 41, S1), 0.4), ...[-5, 0, 5].flatMap(x => merlon(x, 19, 46, 0, S2, 0.8))); ir.push(...rim(box(10, 12, 1.4, 0, 6, 47.4, I3), 0.3), ...[-3.4, -1.1, 1.1, 3.4].map(x => box(0.8, 11, 0.6, x, 6, 48.3, I2)), box(7, 9, 0.5, 0, 14.6, 47.8, RED), box(7.6, 0.8, 0.7, 0, 19, 47.9, GOLD)); }
  /* the tower's shaft, one high (the picture laid on as if it stood 56 high), its lit slits; its top: a platform that juts out on corbels, a crown of merlons */
  const n = 28, R = [[0, 19.8], [0.05, 19.7], [0.12, 19.6], [0.86, 18.8], [0.93, 21], [1, 24]], [g] = skin(R.map(([h, r]) => Array.from({ length: n }, (_, i) => [sin(i / n * 2 * PI) * r, h, cos(i / n * 2 * PI) * r])), (i, k) => i === 4 ? S2 : i === 3 ? S3 : i < 2 ? S3 : k % 7 === 0 ? S3 : S1, 0.5), sg = [];
  for (const [t, h] of [[-0.7, 0.3], [0, 0.42], [0.7, 0.3], [-0.42, 0.62], [0.42, 0.62], [-1, 0.74], [0, 0.76], [1, 0.74]]) sg.push([new THREE.BoxGeometry(1.5, 0.075, 0.8).rotateY(t).translate(sin(t) * 19.3, h, cos(t) * 19.3), LAMP]);
  const top = [...drum(25, 24, 2, 0, -1, 0, S2, 0.45, 32), ...crown(23.7, 0, -0.2, 0, 18, S2, 0.86), cyl(21.6, 21.6, 0.4, 0, 0, 0, S4, 1, 1, 32)];
  const ti = [...rim(cyl(9.4, 9.8, 1, 0, 0.5, 0, I2, 1, 1, 28), 0.3), ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => box(1.1, 0.35, 10, sin((i + 0.5) * PI / 4) * 15.4, 0.35, cos((i + 0.5) * PI / 4) * 15.4, i % 2 ? RED : I1, (i + 0.5) * PI / 4)), ...[[-13, -12, 4.9], [13, -12, 4.9], [0, 15, 4.9]].flatMap(([x, z, r]) => rim(cyl(r, r + 0.4, 0.7, x, 0.4, z, I1, 1, 1, 18), 0.25)), cyl(0.35, 0.45, 13, 7, 6, -22, DARK, 1, 1, 6), cyl(0.8, 0.8, 0.8, 7, 12.6, -22, GOLD, 1, 1, 8)];
  /* the eye: a ball that glows, a slit for a pupil that looks where the core aims, two lids; a ring with two mouths that turns when it fires its wheel */
  const dome = (a0, a1) => { const N = 14, M = 6, r = 6.6, P = []; for (let j = 0; j <= M; j++) P.push(Array.from({ length: N + 1 }, (_, i) => { const t = a0 + (a1 - a0) * j / M, q = -PI / 2 + PI * i / N; return [r * sin(q), r * cos(q) * sin(t), r * cos(q) * cos(t)]; })); return P; };
  const lid = rim(skin([...dome(0, PI / 2 - 0.02)].map(R2 => [...R2, ...R2.slice().reverse().map(p => p.map(v => v * 0.92))]), (i, k) => i > 4 ? I4 : i % 2 ? I1 : I2, 0.6), 0.22);
  const rotor = [...rim([new THREE.TorusGeometry(8.6, 0.8, 6, 28).rotateX(PI / 2).translate(0, 1.4, 0), I2], 0.2), ...both(s => [...rim([new THREE.CylinderGeometry(1, 1.4, 2.6, 8).rotateZ(-s * PI / 2).translate(s * 9.4, 1.4, 0), I4], 0.18)])];
  return { stone: lay(st), iron: lay(ir), glow: glowGeo(gl), shaft: lay([[g, S1, { r: 20, x: 0, z: 0, k: 56 }]]), shaftGlow: glowGeo(sg), top: lay(top), topIron: lay(ti), lid: lay(lid), eye: new THREE.SphereGeometry(5.7, 20, 14), pupil: new THREE.SphereGeometry(5.86, 12, 12, -0.17, 0.34, 0.5, 1.2), rotor: lay(rotor), rotorGlow: glowGeo(both(s => [[new THREE.SphereGeometry(0.85, 8, 6).translate(s * 10.6, 1.4, 0), EMBER]])),
    flag: lay([[new THREE.PlaneGeometry(12, 6, 6, 1).translate(6, 0, 0), RED], [new THREE.PlaneGeometry(12, 1.1, 6, 1).translate(6, 0, 0.05), GOLD], [new THREE.PlaneGeometry(12, 6, 6, 1).rotateY(PI).translate(6, 0, 0), RED]]), mats: castleMats() };
}
const flip = g => { g = g.index ? g.toNonIndexed() : g; for (const a of ['position', 'normal']) { const p = g.attributes[a] && g.attributes[a].array; if (!p) continue; for (let i = 0; i < p.length; i += 9) for (let v = 0; v < 3; v++) { const q = p[i + 3 + v]; p[i + 3 + v] = p[i + 6 + v]; p[i + 6 + v] = q; } for (let i = 0; i < p.length; i += 3) p[i] = -p[i]; } if (g.attributes.color) { const c = g.attributes.color.array; for (let i = 0; i < c.length; i += 9) for (let v = 0; v < 3; v++) { const q = c[i + 3 + v]; c[i + 3 + v] = c[i + 6 + v]; c[i + 6 + v] = q; } } return g; };

/* ---------- its guns, built along +z, handed over lying along +x: { geo, tips, stub } */
export function keepGun(kind) {
  let L, tips;
  if (kind === 'main') { L = [cyl(8, 8.6, 0.8, 0, 0.2, 0, DARK, 1, 1, 24), ...rim(shell(facet(7.6, -7.8, 6, 3.4, 3.4), 0.5, [[0, 0.95], [1.5, 1], [4, 0.95], [6.2, 0.62]], (i, k) => i === 0 ? I3 : i > 1 ? I2 : k % 5 === 2 ? S3 : I1, 0.8), 0.4), ...rim(shell(facet(5, 3.6, 7, 1), 1, [[0, 0.86], [0.8, 1], [4, 1], [4.6, 0.86]], I3), 0.26), ...both(s => stout(s * 2.5, 3.6, 5.4, 8.8, 1.05)), ...rim(cyl(2.2, 2.6, 0.8, 0, 6.8, -1.4, I4, 1, 1, 14), 0.2), ...both(s => [box(1.2, 0.35, 7, s * 4.6, 5.8, -1.6, BONE), ...rim(box(1.6, 2.6, 4.6, s * 7.4, 2.6, -2, S4), 0.22)]), ...rim(box(7, 2.6, 1.8, 0, 3, -8, I3), 0.22)]; tips = [[14.2, 3.6, -2.5], [14.2, 3.6, 2.5]]; }
  else if (kind === 'aa') { L = [cyl(3.4, 3.8, 0.8, 0, 0.3, 0, DARK, 1, 1, 14), ...rim(cyl(1.6, 2.4, 2.4, 0, 1.5, 0, I3, 1, 1, 10), 0.2), ...rim(skin([[-4.6, 0.3], [-2.6, 1.7], [2.6, 1.7], [4.6, 0.3]].map(([x, z]) => [[1.4, z], [5.4, z - 1.3], [5.4, z - 1.9], [1.4, z - 0.7]].map(([y, q]) => [x, y, q])), i => i === 1 ? I4 : I2, 0.3), 0.22), ...rim(box(3.8, 1.8, 3.6, 0, 3.4, -1.6, I1), 0.2), ...both(s => stout(s * 1.5, 0, 0, 8.2, 0.75).map(([g, c]) => [g.rotateX(-0.2).translate(0, 3.6, 0.2), c]))]; tips = [[8.4, 5.3, -1.5], [8.4, 5.3, 1.5]]; }
  else { /* a rack of six rockets on a turntable */
    const C = [-2.2, 0, 2.2].flatMap(x => [2.9, 5].map(y => [x, y]));
    L = [cyl(3.8, 4.2, 0.8, 0, 0.3, 0, DARK, 1, 1, 14), ...rim(box(5, 1.6, 4, 0, 1.4, -0.4, I3), 0.2), ...rim(box(7.6, 4.8, 7.6, 0, 4, -0.4, I2), 0.3), box(7.8, 5, 0.8, 0, 4, -2.6, RED), ...C.flatMap(([x, y]) => [rod(0.95, 0.95, 0.3, x, y, 3.3, DARK, 12), [new THREE.ConeGeometry(0.72, 1.5, 10).rotateX(PI / 2).translate(x, y, 3.8), BONE], rod(0.85, 0.85, 0.3, x, y, -4.5, INK, 10)]), box(5.4, 0.35, 0.9, 0, 6.5, 0.4, GOLD)]; tips = [[4.6, 4, 0]]; }
  return { geo: lay(L).rotateY(PI / 2), tips, stub: { main: 2.4, aa: 1.2, rocket: 1.4 }[kind] };
}

/* ---------- what stands in the yards and can be shot down: { stone, iron, glow, ruin } (the ruin: what is left of it) */
const rubble = (w, l, n, sd, h = 2.4) => Array.from({ length: n }, (_, i) => { const k = 1 + hash(i, sd) * 2.6; return rim(box(k * 1.4, k, k * 1.1, (hash(i, sd + 1) - 0.5) * w, 0.3 + hash(i, sd + 2) * h, (hash(i, sd + 3) - 0.5) * l, [S3, S4, S1, DARK][i % 4], i, (hash(i, sd + 4) - 0.5) * 0.9), 0.2); }).flat();
export function gateKit() { /* 72 x 30: two round towers, a lit gun slit in each, a portcullis between them */
  const st = [], ir = [], gl = [];
  st.push(...rim(box(34, 21, 19, 0, 6.6, 0, S1), 0.45), ...[-12, -4, 4, 12].flatMap(x => [...merlon(x, 17.1, 8.2, 0, S2), ...merlon(x, 17.1, -8.2, 0, S2)]), box(31, 0.3, 14, 0, 17.2, 0, S3), ...both(s => [...drum(11, 12, 24, s * 25, 8, 0, S2), ...drum(12.4, 11.2, 2.2, s * 25, 19.6, 0, S1), ...crown(11.2, s * 25, 20.6, 0, 11, S2, 0.8), cyl(9.4, 9.4, 0.3, s * 25, 20.7, 0, S4, 1, 1, 20)]));
  ir.push(box(19, 14, 1.4, 0, 5.6, 9.4, INK), ...rim(box(22.4, 2.4, 2.4, 0, 13.2, 10, I2), 0.3), ...both(s => rim(box(2.2, 14, 2.2, s * 10.4, 5.8, 10, I2), 0.3)), ...[-7.5, -4.5, -1.5, 1.5, 4.5, 7.5].flatMap(x => [box(0.9, 13, 0.9, x, 5.6, 10.6, I4), [new THREE.ConeGeometry(0.7, 1.6, 6).rotateX(PI).translate(x, -0.6, 10.6), I4]]), ...[2, 6, 10].map(y => box(18, 0.8, 0.8, 0, y, 10.4, I2)), ...raven(0, 17.3, 2, 1.1),
    ...both(s => [...rim(cyl(4, 5, 2.6, s * 25, 22, 0, I1, 1, 1, 16), 0.28), ...stout(s * 25, 22.4, 3, 7.4, 0.9)])); gl.push(...both(s => [lit(3.4, 0.9, 0.6, s * 25, 13, 11.7), lit(0.9, 3.4, 0.6, s * 25, 13, 11.75)]));
  return { stone: lay(st), iron: lay(ir), glow: glowGeo(gl), ruin: lay([...both(s => [...drum(10.4, 12, 9, s * 25, 0.6, 0, S4), ...rubble(20, 20, 12, 5 + s).map(([g, c]) => [g.translate(s * 25, 4, 0), c])]), ...both(s => rubble(16, 22, 7, 9 + s).map(([g, c]) => [g.translate(s * 13.4, 0.4, 0), c]))]), y: 0 };
}
export function houseKit(k) {
  const st = [], ir = [], gl = [], roof = (w, l, y, h, c, c2, z = 0) => rim(skin([-1, 1].map(s => [[w, y], [0, y + h], [-w, y]].map(([a, b]) => [a, b, s * l + z])), (i, q) => q === 0 ? c : q === 1 ? c2 : S4, 0.3), 0.35);
  const long = (w, l, y, h, c, c2) => roof(l, w, y, h, c, c2).map(([g, q]) => [g.rotateY(PI / 2), q]); /* (its ridge along x) */
  if (k === 'chapel') { st.push(...rim(box(20, 10, 26, 0, 4.4, 5, S3), 0.4), ...rim(box(12.6, 17, 12.6, 0, 8, -13, S1), 0.4)); ir.push(...roof(11.6, 14, 9, 6, SL2, SL, 5), ...rim([new THREE.ConeGeometry(9.6, 10, 4).rotateY(PI / 4).translate(0, 21, -13), SL], 0.35), box(0.7, 4.4, 0.7, 0, 27.6, -13, GOLD), box(2.8, 0.7, 0.7, 0, 28, -13, GOLD), ...rim(box(7, 8, 1, 0, 3.6, 18.4, WOOD2), 0.25)); gl.push(...both(s => [-2, 5, 12].map(z => lit(0.5, 4, 1.6, s * 10.3, 5, z, LAMP))), [new THREE.CylinderGeometry(1.9, 1.9, 0.4, 12).rotateX(PI / 2).translate(0, 11.4, 19), [1.8, 0.3, 0.12]]); }
  else if (/armoury/.test(k)) { st.push(...rim(shell(facet(15, -12, 12, 3, 3), -1, [[0, 1.02], [9, 1], [10.6, 0.9]], S3), 0.45), ...[-9, -3, 3, 9].map(x => box(2.6, 0.5, 18, x, 9.8, 0, S4))); ir.push(...rim(box(9, 7.4, 1.4, 0, 3.2, 12, I1), 0.28), box(9.2, 0.9, 1.6, 0, 4, 12.1, GOLD), ...both(s => [...rim(cyl(2.1, 2.4, 1.8, s * 8, 10.4, -5, I2, 1, 1, 12), 0.22), ...[0, 1, 2].map(i => rod(0.9, 0.9, 5, s * 11 + i * s * 2, 1.4, 12.4, i % 2 ? BRASS : I4, 8))]), ...rim(box(11, 1.4, 7, 0, 10.2, 3, RED), 0.25)); gl.push(...both(s => lit(2.6, 0.7, 0.4, s * 9.4, 6, 12.2))); }
  else { st.push(...rim(box(35, 9, 19, 0, 3.6, 0, S3), 0.45)); ir.push(...long(18.6, 11.4, 7.6, 6.6, k === 'barracks' ? SL2 : lin(0x5a4a48), k === 'barracks' ? SL : lin(0x443a3c)), ...[-13, -4.5, 4.5, 13].flatMap(x => [box(0.7, 0.6, 12.4, x, 11.6, 5.6, DARK, 0, 0.525)]), ...rim(box(3, 6, 3, 12, 13, -3, S4), 0.25), ...rim(box(4.4, 6, 0.8, 0, 2.6, 9.8, WOOD2), 0.22), box(36, 0.8, 1, 0, 14.1, 0, I2)); gl.push(...[-13.5, -7.5, 7.5, 13.5].map(x => lit(2.6, 2, 0.4, x, 4.6, 9.8, LAMP))); }
  const [w, l] = k === 'chapel' ? [22, 38] : /armoury/.test(k) ? [28, 24] : [35, 20];
  return { stone: lay(st), iron: lay(ir), glow: glowGeo(gl), ruin: lay([...rim(box(w, 1.6, l, 0, 0.2, 0, DARK), 0.3), ...rubble(w * 0.9, l * 0.85, 18, w)]), y: 0 };
}
/* the Ravens' prototype on its pad behind the keep: pale steel, a blunt nose, broad notched wings with a gun pod each, two booms and a wide tail; nose towards -z; { stone, iron, glow, ruin: null, y } */
export function protoKit() {
  const P1 = lin(0x9aa0ae), P2 = lin(0xc2c8d4), P3 = lin(0x6f7583), P4 = lin(0x464b57), ir = [], gl = [], oct = (z, w, h, y) => [[w * 0.55, y + h], [w, y + h * 0.35], [w, y - h * 0.4], [w * 0.6, y - h], [-w * 0.6, y - h], [-w, y - h * 0.4], [-w, y + h * 0.35], [-w * 0.55, y + h]].map(([a, b]) => [a, b, z]);
  ir.push(...rim(skin([oct(-34, 1.6, 1.4, 6), oct(-32, 4.4, 3, 6.2), oct(-28, 7.6, 4.6, 6.6), oct(-26.6, 10.4, 5.2, 6.8), oct(-17, 10.8, 6.2, 7.2), oct(-10, 11.2, 6.4, 7.2), oct(6, 11, 6, 7), oct(16, 9, 4.8, 6.6), oct(27, 7.4, 3.6, 6.2)], (i, k) => i === 3 ? P2 : k === 7 ? (i % 2 ? P1 : P2) : k === 0 || k === 6 ? P1 : P3, 0.35), 0.42));
  ir.push(...rim(skin([[-24.4, 5.4, 11.4], [-23, 5.8, 13.6], [-19.4, 5.8, 14.4], [-17.8, 5.6, 12.6]].map(([z, w, y]) => [[w, 11], [w * 0.8, y], [-w * 0.8, y], [-w, 11]].map(([a, h]) => [a, h, z])), (i, k) => k === 1 ? DARK : P3, 0.3), 0.25), ...both(s => box(3.4, 0.3, 2.4, s * 2.3, 14.5, -21.2, lin(0x5b89ac))), box(0.8, 0.5, 6, 0, 14.4, -21.2, P2));
  for (const s of [1, -1]) {
    const W = [[10, -10], [18, -13.4], [24, -7.6], [32, -7.4], [39, -6.6], [47, 0.4], [46.4, 4], [40.4, 4.6], [38.6, 9.4], [33.4, 6.8], [28.4, 12.8], [23.4, 8.6], [17.6, 11.6], [10, 11.6]], [g] = skin([[5.2, 0.97], [6.2, 1], [8.4, 1], [9.4, 0.94]].map(([y, k]) => W.map(([x, z]) => [s * (10 + (x - 10) * k), y - (x - 10) * 0.035, z * k])), (i, k) => i === 2 ? (k % 3 === 1 ? P2 : P1) : P3, 0.3);
    ir.push(...rim([g, P1], 0.4), ...rim(rod(3.3, 3.3, 15, s * 34.5, 8, -13, P2, 14), 0.3), ...rim([new THREE.SphereGeometry(3.3, 12, 8).scale(1, 1, 0.9).translate(s * 34.5, 8, -13), P1], 0.3), rod(1.2, 1.2, 2.4, s * 34.5, 8, -17.4, INK, 8), box(0.4, 0.3, 17, s * 27.6, 9.3, 0, P4), box(30, 0.3, 0.6, s * 27, 9.2, 3.4, P4), ...rim(box(6.6, 1.2, 4, s * 14.4, 9.6, 0.6, DARK), 0.2), cyl(2.3, 2.5, 0.5, s * 25.6, 9.6, -1, P4, 1, 1, 14),
      ...rim(rod(2.8, 2.6, 20, s * 15, 6.6, 10.4, P1, 12), 0.3), ...rim(cyl(4.6, 5, 1.4, s * 5.6, 11.4, 13, P4, 1, 1, 18), 0.25), cyl(2.4, 2.4, 0.5, s * 5.6, 12.2, 13, DARK, 1, 1, 14), ...rim(rod(3, 2.4, 3, s * 15, 6.6, 31, DARK, 12), 0.25), ...rim(skin([-0.5, 0.5].map(d => [[24, 8], [31, 15], [34, 15], [34, 8]].map(([z, y]) => [s * 15 + d, y, z])), P2, 0.3), 0.22));
    gl.push([new THREE.CircleGeometry(2, 12).translate(s * 15, 6.6, 34.05), [0.5, 0.1, 0.05]]);
  }
  ir.push(...rim(skin([[4.6, 0.96], [5.6, 1], [7.6, 0.94]].map(([y, k]) => [[14, 26.6], [22.6, 31], [21, 33.4], [-21, 33.4], [-22.6, 31], [-14, 26.6]].map(([x, z]) => [x * k, y, 30 + (z - 30) * k])), (i, k) => i ? P1 : P3, 0.3), 0.35), ...[-7.5, -2.5, 2.5, 7.5].map(x => box(3.2, 0.4, 2, x, 7.7, 30.4, DARK)), box(1.5, 0.35, 12, 0, 13.6, 5, INK), box(11, 0.35, 1.7, 0, 13.6, 7.6, INK), ...both(s => box(0.9, 0.35, 3.2, s * 3.1, 13.65, 1.8, INK)), ...both(s => [box(1.6, 5, 1.6, s * 14, 2.4, 2, P4), axle(2.2, 1.6, s * 14, 1.6, 2, DARK)]), box(1.6, 5, 1.6, 0, 2, -22, P4), axle(1.8, 1.4, 0, 1.4, -22, DARK));
  return { iron: lay(ir), glow: glowGeo(gl), ruin: null };
}
