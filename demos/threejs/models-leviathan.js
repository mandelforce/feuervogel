/* Three.js demo: level 1's boss, the Iron Leviathan (used by main.js), bow at +z: a battleship built like a sea monster, in the Feuervogel 3D style, from
   the parts of models.js. It keeps the game's outline, its guns' places and the core's (the fight is the game's own).
     leviathanKit(): { hull, sup (its upperworks), mat, core (the reactor's crystal), petal, petals (where the armour over it is hinged), at(z): a gun's height, half }
     bigTurretKit(high): its triple turret, for main.js's aaMount
   Every gun can turn all the way round and touches nothing (tests/threejs-demo.mjs turns them): the inner turrets stand on tall barbettes (HIGH) and swing their
   long guns over the outer ones, whose short guns pass under them.
   Hull, deck and turret roofs wear a painted skin (art): one picture, S pixels a unit, with fields for the deck, both sides, the turrets' roofs, and worn
   plating for everything else, over the parts' own colours; a second picture is what glows. The game keeps yellow and orange off this deck, so that its
   deep orange shots can be read: the lines that carry the reactor's power glow a dim blood red. */
import * as THREE from 'three';
import { lin, merge, INK, DARK, GUN, STEEL, box, cyl, rod, rim, skin, facet, shell, paint, both, N, hash, block, windows, stout } from './models.js';

const { PI, sin, cos, max, min, abs, floor, hypot } = Math, clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const W1 = [1, 1, 1], BONE = lin(0xa9aca4), HULL = lin(0x3a434c), DARKER = lin(0x2a3138), RED = lin(0xa83028);
const LV = [[-116, 17], [-113, 20], [-102, 30], [-92, 33.4], [-76, 36], [-40, 36.6], [34, 36.2], [54, 33.6], [70, 29.6], [84, 24], [98, 16], [108, 8], [116, 0.3]];
const half = z => { let i = 1; while (i < LV.length - 1 && LV[i][0] < z) i++; const [a, b] = [LV[i - 1], LV[i]]; return mix(a[1], b[1], clamp((z - a[0]) / (b[0] - a[0]), 0, 1)) * 0.975; };
const DK = 9, deckY = z => DK + (z > 40 ? ((z - 40) / 76) ** 2 * 3.6 : z < -80 ? ((-80 - z) / 36) ** 2 : 0), TUR = [76, 52, -60, -84], HIGH = 8.5, high = z => z === 52 || z === -60, CORE = 25.6, CY = DK + 5.4;

/* ---------- the skin */
const S = 6, AW = 1024, AH = 1440, FIELD = { side: 480, tur: [840, 168], wear: [848, 890], hot: [1012, 1428], lamp: [988, 1428] };
export const tex = q => { const t = new THREE.CanvasTexture(q); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
/* the painter's tools for a boss's skin (models-colossus.js uses them too): a picture (c, x) and what glows (gc, g, half as fine), w x h pixels; inField(fx, fy, scale, w, h, x0, y0, f)
   paints one field of it in the model's own units, its origin at (fx, fy), y up */
export function brushes(AW, AH) {
  const mk = k => { const c = document.createElement('canvas'); c.width = AW * k; c.height = AH * k; const x = c.getContext('2d'); x.scale(k, k); x.lineJoin = x.lineCap = 'round'; return [c, x]; }, [c, x] = mk(1), [gc, g] = mk(0.5);
  const poly = (P, col, q = x) => { q.beginPath(); for (const p of P) q.lineTo(p[0], p[1]); q.closePath(); q.fillStyle = col; q.fill(); }, line = (P, col, w, q = x) => { q.beginPath(); for (const p of P) q.lineTo(p[0], p[1]); q.strokeStyle = col; q.lineWidth = w; q.stroke(); };
  g.fillStyle = '#000'; g.fillRect(0, 0, AW, AH);
  const inField = (fx, fy, sx, w, h, x0, y0, f) => { for (const q of [x, g]) { q.save(); q.beginPath(); q.rect(x0, y0, w, h); q.clip(); q.translate(fx, fy); q.scale(sx, -sx); } f(); x.restore(); g.restore(); };
  /* plates: long strakes, each a shade off its neighbour, thin dark seams with a lit edge, rivets, bare metal here and there */
  const plates = (x0, x1, z0, z1, w, l, k = 1) => { for (let i = 0, a = x0; a < x1; a += w, i++) for (let j = -1, b = z0 + hash(i, 3) * l - l; b < z1; b += l, j++) { const h = hash(i * 3 + w, j * 5 + l); x.fillStyle = h < 0.5 ? `rgba(8,14,22,${(0.5 - h) * 0.3 * k})` : `rgba(190,210,225,${(h - 0.5) * 0.17 * k})`; x.fillRect(a, b, w, l); line([[a, b], [a + w, b]], 'rgba(10,14,20,0.6)', 0.2); line([[a, b + 0.2], [a + w, b + 0.2]], 'rgba(200,216,228,0.2)', 0.12); for (let q = 0.6; q < w; q += 1.2) { x.fillStyle = 'rgba(10,14,20,0.5)'; x.fillRect(a + q, b - 0.55, 0.2, 0.2); } if (h > 0.8) line([[a + w * 0.2, b + 0.1], [a + w * (0.2 + h * 0.5), b + 0.1]], 'rgba(214,222,228,0.65)', 0.16); }
    for (let a = x0; a <= x1; a += w) line([[a, z0], [a, z1]], 'rgba(10,14,20,0.42)', 0.16); };
  const rust = (a, b, l, w, k = 0.5) => { const gr = x.createLinearGradient(0, b, 0, b - l); gr.addColorStop(0, `rgba(98,52,30,${k})`); gr.addColorStop(1, 'rgba(98,52,30,0)'); x.fillStyle = gr; x.fillRect(a - w / 2, b - l, w, l); };
  const soot = (a, b, rx, rz, k) => { x.save(); x.translate(a, b); x.scale(rx, rz); const gr = x.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, `rgba(6,7,10,${k})`); gr.addColorStop(1, 'rgba(6,7,10,0)'); x.fillStyle = gr; x.fillRect(-1, -1, 2, 2); x.restore(); };
  return { c, x, gc, g, poly, line, inField, plates, rust, soot };
}
let skinArt = null;
function art() {
  if (skinArt) return skinArt;
  const { c, x, gc, g, poly, line, inField, plates, rust, soot } = brushes(AW, AH);
  const vein = (P, w = 0.55) => { line(P, '#0b0c10', w * 3.4); line(P, '#3a0d0c', w * 1.7); line(P, '#9c2214', w * 0.6); line(P, 'rgba(255,20,6,0.08)', w * 4.5, g); line(P, 'rgba(230,24,10,0.6)', w * 0.8, g); };
  const BASE = '#4a5661', PALE = '#8796a3', DEEP = '#252d37', MID = '#5f6e7b';

  /* the deck */
  inField(40 * S, 120 * S, S, 480, AH, 0, 0, () => {
    x.fillStyle = BASE; x.fillRect(-40, -120, 80, 240);
    /* the dazzle: broad bands swept back from the bow, crossing at the centre line like a monster's stripes, each side a little out of step */
    for (const s of [1, -1]) { const o = s > 0 ? 0 : 7; for (const [z, w0, w1, d, col] of [[124, 12, 20, 34, DEEP], [104, 7, 15, 34, PALE], [84, 10, 17, 38, DEEP], [58, 6, 16, 32, MID], [44, 11, 19, 38, PALE], [22, 9, 18, 36, DEEP], [-4, 6, 13, 34, PALE], [-20, 9, 16, 38, MID], [-42, 10, 19, 32, DEEP], [-58, 7, 16, 36, PALE], [-80, 9, 18, 30, DEEP]]) { const P = [[0, z - o], [s * 41, z - d - o], [s * 41, z - d - w1 - o], [0, z - w0 - o]]; poly(P, col); line([P[0], P[1]], 'rgba(12,16,22,0.45)', 0.3); } }
    plates(-40, 40, -120, 120, 5.35, 13);
    /* the keel strake, a dark spine down the middle; the walkway round the edge, its pale line; frames running in from the edge */
    poly([[-2.2, -114], [2.2, -114], [2.2, 100], [0, 112], [-2.2, 100]], 'rgba(18,23,30,0.72)'); for (let z = -112; z < 104; z += 4) line([[-2.2, z], [2.2, z]], 'rgba(150,166,178,0.35)', 0.22);
    const edge = d => [...Array.from({ length: 78 }, (_, i) => [max(0, half(-115 + i * 3) - d), -115 + i * 3]), ...Array.from({ length: 78 }, (_, i) => [-max(0, half(116 - i * 3) - d), 116 - i * 3])];
    const P1 = edge(3.4); P1.push(P1[0]); line(P1, 'rgba(20,25,32,0.85)', 3.4); line(P1.map(p => [p[0] * 0.955, p[1]]), 'rgba(168,182,192,0.55)', 0.3); const P0 = edge(0.6); P0.push(P0[0]); line(P0, '#93a1ab', 1.5);
    for (let z = -108; z < 104; z += 6) for (const s of [1, -1]) { const w = half(z); line([[s * (w - 1.6), z], [s * (w - 5), z]], 'rgba(140,156,168,0.5)', 0.4); if (hash(z, s) < 0.55) { x.save(); x.translate(s * (w - 5), z); x.rotate(s * PI / 2 * (s > 0 ? 1 : 1)); rust(0, 0, -(4 + hash(z, s * 2) * 6) * 1, 0.8, 0.45); x.restore(); } }
    for (let i = 0; i < 46; i++) rust(hash(i, 1) * 66 - 33, hash(i, 2) * 220 - 104, 3 + hash(i, 3) * 8, 0.4 + hash(i, 4) * 1.3, 0.2 + hash(i, 5) * 0.35);
    /* the turrets' places: a dark ring, tick marks; powder smoke where the guns fire */
    for (const z of TUR) { x.beginPath(); x.arc(0, z, 12.6, 0, 7); x.fillStyle = 'rgba(16,20,27,0.85)'; x.fill(); x.strokeStyle = '#8d9ba6'; x.lineWidth = 0.4; x.stroke(); for (let i = 0; i < 36; i++) { const a = i * PI / 18, r = i % 3 ? 11.6 : 10.9; line([[sin(a) * r, z + cos(a) * r], [sin(a) * 12.2, z + cos(a) * 12.2]], 'rgba(190,202,210,0.7)', 0.28); } const d = z > 0 ? 1 : -1; for (const [a, k] of [[0, 0.5], [-14, 0.42], [14, 0.42]]) soot(a, z + d * (25 - abs(a) * 0.3), 7, 10, k); }
    soot(0, -42, 14, 14, 0.7); soot(-6, -70, 13, 26, 0.35);
    /* the reactor's power: out of the deckhouse to the turrets, the flak and the bow */
    for (const s of [1, -1]) { vein([[s * 8, 33], [s * 8, 37], [s * 14.6, 43.6], [s * 14.6, 82], [s * 8.6, 92], [s * 5.4, 97]]); vein([[s * 14.6, 52], [s * 11, 52]], 0.45); vein([[s * 14.6, 76], [s * 11, 76]], 0.45); vein([[s * 9, -26], [s * 14.6, -34], [s * 14.6, -92], [s * 10, -100]]); vein([[s * 14.6, -60], [s * 11, -60]], 0.45); vein([[s * 14.6, -84], [s * 11, -84]], 0.45); for (const z of [16, -20]) vein([[s * 15.6, z], [s * 19, z]], 0.5); }
  });
  /* the sides: y -4 .. 12, one field a side */
  for (const s of [1, -1]) { const x0 = FIELD.side + (s > 0 ? 0 : 96); inField(x0 + 4 * S, 120 * S, S, 96, AH, x0, 0, () => {
    x.fillStyle = '#56636f'; x.fillRect(-4, -120, 17, 240); for (let i = 0; i < 10; i++) { const z = 112 - i * 24 - (s > 0 ? 0 : 9); poly([[-4, z - 10], [13, z], [13, z - 13], [-4, z - 20]], i % 2 ? PALE : DEEP); }
    plates(-4, 13, -120, 120, 2.9, 15, 1.2); poly([[-4, -120], [0.9, -120], [0.9, 120], [-4, 120]], '#4a1d18'); line([[1, -120], [1, 120]], '#101318', 0.5);
    for (let z = -110; z < 86; z += 5.2) { const h = hash(z, s); x.fillStyle = '#0d1016'; x.beginPath(); x.arc(7.2, z, 0.72, 0, 7); x.fill(); line([[7.2, z - 0.9], [7.2, z + 0.9]], 'rgba(170,184,194,0.4)', 0.15); if (h < 0.3) { x.fillStyle = '#ffcf80'; x.beginPath(); x.arc(7.2, z, 0.5, 0, 7); x.fill(); g.fillStyle = 'rgba(255,170,70,0.9)'; g.beginPath(); g.arc(7.2, z, 0.55, 0, 7); g.fill(); } }
    for (let i = 0; i < 60; i++) { const z = hash(i, s) * 224 - 112, y = 3 + hash(i, s + 2) * 7, l = 2 + hash(i, s + 4) * 5, gr = x.createLinearGradient(y, 0, y - l, 0); gr.addColorStop(0, 'rgba(104,54,30,0.7)'); gr.addColorStop(1, 'rgba(104,54,30,0)'); x.fillStyle = gr; x.fillRect(y - l, z, l, 0.4 + hash(i, s + 6) * 1.4); }
    /* the jaws: a painted maw at the bow */
    poly([[5.4, 78], [8.6, 92], [10.6, 117], [2.6, 117], [2.2, 98], [3.6, 86]], '#170a0c'); poly([[5.4, 82], [7.2, 94], [8.4, 117], [4.6, 117], [4, 96]], '#6e1512'); for (let i = 0; i < 11; i++) { const z = 82 + i * 3.2, t = (z - 78) / 39, up = mix(5.8, 10.6, t), lo = mix(4.4, 2.4, t), h = 1 + t * 1.8; poly([[up, z], [up, z + 2.7], [up - h, z + 1.5]], '#dcd9cc'); poly([[lo, z + 1.2], [lo, z + 3.7], [lo + h * 0.85, z + 2.5]], '#dcd9cc'); }
  }); }
  /* a turret's roof (12 pixels a unit, its front up): two bands of the dazzle, plates, a scarred brow, lines of power */
  inField(...FIELD.tur, 12, 336, 336, 672, 0, () => {
    x.fillStyle = '#5b6874'; x.fillRect(-14, -14, 28, 28); poly([[-14, 9], [14, -3], [14, -9], [-14, 3]], PALE); poly([[-14, -3], [14, -14], [-14, -14]], DEEP); poly([[-14, 14], [14, 6], [14, 14]], DEEP);
    for (const [a, b] of [[[-14, 3.4], [14, 3.4]], [[-14, -4.4], [14, -4.4]], [[-3.4, -14], [-3.4, 14]], [[3.4, -14], [3.4, 14]]]) { line([a, b], 'rgba(10,14,20,0.7)', 0.22); line([[a[0] + 0.16, a[1] - 0.16], [b[0] + 0.16, b[1] - 0.16]], 'rgba(206,220,230,0.28)', 0.12); } for (let a = -13; a < 14; a += 1.1) for (const b of [3, -4]) { x.fillStyle = 'rgba(10,14,20,0.55)'; x.fillRect(a, b, 0.2, 0.2); }
    for (let i = 0; i < 16; i++) rust(hash(i, 11) * 22 - 11, hash(i, 12) * 20 - 8, 1.5 + hash(i, 13) * 3, 0.3 + hash(i, 14) * 0.6, 0.4); soot(0, 10, 12, 5, 0.6); for (const s of [1, -1]) vein([[s * 6.4, -7.6], [s * 6.4, -2], [s * 4.9, 1], [s * 4.9, 5.4]], 0.34);
  });
  /* worn plating for everything else, in greys: it only shades the parts' own colours */
  inField(...FIELD.wear, S, 352, 1096, 672, 344, () => {
    x.fillStyle = '#d8dade'; x.fillRect(-30, -92, 60, 184); plates(-30, 30, -92, 92, 4.6, 6.4, 1.3); for (let i = 0; i < 130; i++) { const a = hash(i, 21) * 58 - 29, b = hash(i, 22) * 180 - 88; if (i % 3) rust(a, b, 1.5 + hash(i, 23) * 5, 0.3 + hash(i, 24) * 0.9, 0.5); else line([[a, b], [a + hash(i, 25) * 2.4 - 1.2, b - hash(i, 26) * 1.6]], 'rgba(255,255,255,0.8)', 0.15); } for (let i = 0; i < 26; i++) soot(hash(i, 31) * 58 - 29, hash(i, 32) * 180 - 90, 3 + hash(i, 33) * 5, 3 + hash(i, 34) * 6, 0.24);
  });
  x.fillStyle = '#7a160c'; x.fillRect(1000, 1416, 24, 24); x.fillStyle = '#8a5a24'; x.fillRect(976, 1416, 24, 24); g.fillStyle = 'rgb(255,30,8)'; g.fillRect(1000, 1416, 24, 24); g.fillStyle = 'rgb(255,176,80)'; g.fillRect(976, 1416, 24, 24);
  return skinArt = { map: tex(c), emissiveMap: tex(gc) };
}
const skinMat = () => paint({ ...art(), emissive: 0xffffff, emissiveIntensity: 0.8, roughness: 0.6, metalness: 0.3 });
/* parts [geometry, colour, field] as one geometry with its places in the picture (field: 'hull', 'tur', 'hot' or 'lamp'; none: the worn plating, from the side it is seen) */
function dress(parts) {
  const uv = [], put = (a, b) => uv.push(a / AW, 1 - b / AH);
  parts = parts.map(([g, c, f], n) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position.array; g.computeBoundingBox(); const m = g.boundingBox.getCenter(new THREE.Vector3()), jx = (hash(n, 1) - 0.5) * 16, jz = (hash(n, 2) - 0.5) * 60;
    for (let i = 0; i < p.length; i += 9) { const a = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]], b = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]], nx = abs(a[1] * b[2] - a[2] * b[1]), ny = a[2] * b[0] - a[0] * b[2], nz = abs(a[0] * b[1] - a[1] * b[0]), up = abs(ny) >= max(nx, nz), port = p[i] + p[i + 3] + p[i + 6] <= 0;
      for (let v = i; v < i + 9; v += 3) { const X = p[v], Y = p[v + 1], Z = p[v + 2];
        if (f === 'hull') { if (ny > 0 && ny > 1.1 * max(nx, nz)) put((40 + X) * S, (120 - Z) * S); else if (nz > 2 * nx && Z < 0) put(FIELD.side + (clamp(Y, -3.9, 10.6) + 4) * S, (120 + 96 - X * 0.5) * S); /* (the stern) */
          else put(FIELD.side + (port ? 96 : 0) + (clamp(Y, -3.9, 10.6) + 4) * S, (120 - Z) * S); }
        else if (f === 'tur') put(FIELD.tur[0] + clamp(X, -13.9, 13.9) * 12, FIELD.tur[1] - clamp(Z, -13.9, 13.9) * 12);
        else if (f) put(...FIELD[f]);
        else { const [q, r] = up ? [X - m.x, Z - m.z] : nx > nz ? [Z - m.z, Y - m.y] : [X - m.x, Y - m.y], [e, h] = !up && nx > nz ? [r, q] : [q, r]; put(FIELD.wear[0] + clamp(e + jx, -29, 29) * S, FIELD.wear[1] - clamp(h + jz, -87, 91) * S); } } }
    return [g, c]; });
  const geo = merge(parts); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return geo;
}
const field = (L, f) => { L[0] = [L[0][0], L[0][1], f]; return L; }, white = g => { g.deleteAttribute('color'); return [g, W1]; };
const move = (L, x, y, z, ry = 0) => L.map(([g, c, f]) => [g.rotateY(ry).translate(x, y, z), c, f]);

/* ---------- the ship */
export function leviathanKit() {
  /* the hull: bulwarks round the deck, an armoured belt with a step under it */
  const ring = z => { const w = max(0.5, half(z)), y = deckY(z), R = [[w * 0.5, y + 0.25], [max(0.05, w - 2), y], [max(0.1, w - 1.7), y + 1.1], [max(0.2, w - 0.4), y + 1.1], [w, y + 0.5], [w, y * 0.66], [w * 0.965, y * 0.58], [w * 0.95, 1], [w * 0.84, -2.4]]; return [...R.map(([a, b]) => [a, b, z]), ...R.slice().reverse().map(([a, b]) => [-a, b, z])]; };
  const Z = Array.from({ length: 78 }, (_, i) => -116 + i * 3).concat(116.8), [hg] = skin(Z.map(ring), W1, 0.5), hull = field(rim(white(hg), 0.75), 'hull');
  const sup = [], add = (...L) => sup.push(...L), slab = (R, c, k = 0.3, t = 0.3) => add(...rim(skin(R, c, k), t));

  /* the bow: a beast's armoured head, low enough for the guns to sweep over: a ridged brow, eyes that burn, spines swept back along the cheeks, a ram */
  slab([[92.8, 11.4, 0.4], [95.4, 12, 1.7], [99.5, 10.6, 2.3], [105, 7.4, 2.5], [112, 3.1, 2.2], [118.6, 0.5, 0.9]].map(([z, w, h]) => { const y = deckY(min(z, 114)) + 0.1; return [[w, y], [w * 0.62, y + h * 0.72], [w * 0.2, y + h], [-w * 0.2, y + h], [-w * 0.62, y + h * 0.72], [-w, y], [0, y - 1.5]].map(([a, b]) => [a, b, z]); }), (i, k) => k === 2 ? BONE : k === 1 || k === 3 ? (i % 2 ? N.tur : HULL) : i === 3 ? N.turLow : DARKER);
  add(...both(s => [...rim([new THREE.BoxGeometry(6.6, 1.5, 2.2).rotateZ(-s * 0.2).rotateY(s * 0.62).translate(s * 6.2, deckY(100) + 2.5, 98.6), DARKER], 0.25), [new THREE.BoxGeometry(5.2, 0.9, 1.3).rotateZ(-s * 0.2).rotateY(s * 0.62).translate(s * 6.6, deckY(100) + 2.35, 100.1), W1, 'hot'],
    ...[[86, 17.6, 6.4], [92, 14.6, 5.6], [98, 11.4, 4.8], [104, 7.8, 4]].flatMap(([z, a, l]) => rim(skin([[0, 1.5, 1.7], [l * 0.55, 1.2, 1.3], [l, 0.12, 0.15]].map(([t, w, h]) => { const y = deckY(z) + 0.2 + t * 0.12, px = a + t * 0.3; return [[w, 0], [0, h], [-w, 0]].map(([p, q]) => [s * (px + p), y + q, z - t]); }), (i, k) => i ? BONE : N.tur, 0.3), 0.22)),
    ...Array.from({ length: 7 }, (_, i) => box(0.8, 0.45, 1.6, s * (3 + i * 0.1), deckY(108) + 1.9 - i * 0.05, 101 + i * 1.7, i % 2 ? STEEL : DARK))]));

  /* the turrets' barbettes: the outer pair low; the inner pair on tall narrow towers of armour, wider only under the turret */
  const round = (r, y, z) => Array.from({ length: 16 }, (_, i) => [sin((i + 0.5) * PI / 8) * r, y, z + cos((i + 0.5) * PI / 8) * r]);
  for (const z of TUR) { const y = deckY(z); if (!high(z)) { add(...rim(cyl(9, 9.8, 0.6, 0, y + 0.3, z, HULL, 1, 1, 16), 0.4)); continue; }
    add(...rim(skin([round(7.4, y - 0.2, z), round(7.1, y + 1, z), round(6.9, y + 6.4, z), round(8.2, y + HIGH - 0.6, z)], (i, k) => i === 2 ? N.edge : i === 0 ? N.turLow : k % 4 === 0 ? N.steel : HULL, 0.3), 0.2)); }
  /* the deckhouse and the tower: storey on storey, each narrower, leaning back, with buttresses up its corners */
  const tier = (w, z0, z1, c, y0, h, top, k = 0.95, lean = 0.8) => add(...block(w, z0, z1, c, DK + y0, h, k, lean, top));
  tier(16.4, -27.5, 34.5, 5, -0.2, 5.4, N.roof); tier(12.4, -7.6, 15.4, 3.4, 5, 4.4, N.turTop); tier(10, -7, 14.4, 3, 9.2, 4.4, N.roof, 0.93, 1); tier(7.8, -6, 12.6, 2.6, 13.4, 4, N.turTop, 0.92, 1); tier(5.8, -3.4, 10.6, 2, 17.2, 3.6, N.roof, 0.9, 1); tier(3.8, -1, 8, 1.4, 20.6, 2.6, N.turTop, 0.86, 0.6);
  add(...windows(7.6, DK + 7.8, 15.2, 0.12), ...windows(5.8, DK + 12, 13.9, 0.16), ...windows(4.4, DK + 16, 12, 0.18), ...windows(3.2, DK + 19.6, 9.9, 0.18));
  add(...both(s => [
    ...rim(skin([[5, 15.6, 1.5], [10, 12.6, 1.3], [15, 9.6, 1.05], [20.4, 6.6, 0.7]].map(([y, a, w]) => [[-w, 4.4], [w, 4.4], [w, -4.4], [-w, -4.4]].map(([p, q]) => [s * (a + p), DK + y, 6.4 + q * (1 - (y - 5) * 0.034) - (y - 5) * 0.12])), (i, k) => k === 0 ? N.turTop : k === 1 ? N.house : N.turLow, 0.3), 0.3),
    box(0.5, 1.6, 3.4, s * 13.9, DK + 8.6, 6.2, W1).concat('hot'), box(0.5, 1.3, 2.8, s * 11, DK + 13.2, 5.6, W1).concat('hot'),
    ...rim(box(6, 0.8, 5.4, s * 14.6, DK + 10, 0.6, N.roof), 0.25), ...rim(cyl(2.3, 2.5, 1.6, s * 15.4, DK + 11, 0.6, N.tur, 1, 1, 12), 0.25), rod(1.5, 1.5, 1.5, s * 15.4, DK + 12.6, 0.2, N.turLow, 12), rod(1.2, 1.2, 0.15, s * 15.4, DK + 12.6, 1.65, N.amber, 12),
    ...[-22, -15, -8, -1, 6, 13, 21].map((z, i) => box(0.4, 1, 1.8, s * 16.35, DK + 2.6, z, i % 2 ? W1 : DARK).concat(i % 2 ? 'lamp' : undefined)), box(0.5, 0.4, 54, s * 15.6, DK + 5.4, 1, N.edge)]));
  /* the range finder on top, like a hammerhead; the mast behind the tower */
  add(...rim(cyl(2.8, 3.2, 1.6, 0, DK + 23.6, 3.4, N.tur, 1, 1, 14), 0.25), ...rim(skin([-9.6, -7.4, -2.4, 2.4, 7.4, 9.6].map(a => { const e = abs(a) > 9 ? 0.75 : abs(a) > 7 ? 1.25 : 0.95; return [[-e, -e], [-e, e], [e, e], [e, -e]].map(([p, q]) => [a, DK + 25 + p, 3.8 + q]); }), i => i === 0 || i === 4 ? N.turLow : N.tur, 0.3), 0.28), ...both(s => rod(0.8, 0.8, 0.3, s * 8.6, DK + 25, 4.9, W1, 10).concat('hot')));
  add(cyl(0.5, 1, 16, 0, DK + 23, -5.4, N.turLow, 1, 1, 8), box(19, 0.5, 0.6, 0, DK + 26.6, -5.4, N.turLow), box(11, 0.5, 0.6, 0, DK + 29.4, -5.4, N.turLow),  [new THREE.SphereGeometry(0.9, 8, 6).translate(0, DK + 31.6, -5.4), W1, 'hot']);
  /* two funnels, raked, fire deep inside; pipes from the reactor to them along the deckhouse */
  for (const [z, h, r] of [[-14.5, 11, 4.9], [-27.4, 13, 4.9]]) { const b = DK + 5, oct = (q, y, o) => Array.from({ length: 12 }, (_, i) => { const a = (i + 0.5) / 12 * 2 * PI; return [cos(a) * r * q, b + y, z + sin(a) * r * 1.2 * q - o]; });
    add(...rim(skin([oct(1.25, 0, 0), oct(1.18, 1.8, 0), oct(1, 2.4, 0.2), oct(0.94, h * 0.62, 1.1), oct(1, h * 0.64, 1.1), oct(1, h * 0.8, 1.5), oct(1.12, h * 0.84, 1.6), oct(1.05, h + 1.6, 2.2)], (i, k) => i === 4 ? RED : i > 4 ? DARK : i < 2 ? N.steel : k % 4 === 0 ? N.steel : N.house, 0.5), 0.4));
    const T = b + h + 1.7; add([new THREE.CircleGeometry(1, 16).rotateX(-PI / 2).scale(r * 0.88, 1, r * 1.06).translate(0, T, z - 2.2), INK], [new THREE.CircleGeometry(1, 14).rotateX(-PI / 2).scale(r * 0.52, 1, r * 0.66).translate(0, T + 0.08, z - 2.2), W1, 'hot'], ...[-1, 0, 1].map(i => box(r * 1.7, 0.35, 0.9, 0, T + 0.3, z - 2.2 + i * r * 0.52, DARK)), ...both(s => cyl(0.45, 0.45, h, s * (r + 0.7), b + h / 2 + 1, z - 1, N.turLow, 1, 1, 7))); }
  add(...both(s => [...rim(rod(1.2, 1.2, 40, s * 13.8, DK + 6, -25, N.turLow, 10), 0.2), ...[-22, -14, -6, 2, 10].map(z => rod(1.5, 1.5, 0.9, s * 13.8, DK + 6, z, STEEL, 10)), box(0.5, 0.35, 30, s * 13.8, DK + 7.25, -6, W1).concat('hot')]));

  /* the reactor: a crater of armour in the deckhouse's roof, its crystal, eight petals hinged round it (closed while the turrets shield it) */
  add(...rim(skin([[11, 0], [10.2, 2], [8.8, 2.3], [8, 0.4]].map(([r, h]) => Array.from({ length: 16 }, (_, i) => { const a = (i + 0.5) * PI / 8; return [sin(a) * r, CY - 0.4 + h, CORE + cos(a) * r]; })), (i, k) => i === 0 ? (k % 2 ? HULL : N.turLow) : i === 1 ? N.edge : DARKER, 0.3), 0.35), [new THREE.CircleGeometry(8.2, 24).rotateX(-PI / 2).translate(0, CY + 0.12, CORE), DARKER], [new THREE.RingGeometry(6.1, 6.9, 32).rotateX(-PI / 2).translate(0, CY + 0.2, CORE), W1, 'hot']);
  for (let i = 0; i < 8; i++) add(...move(rim(box(1.5, 2.6, 2.6, 0, 0.9, 10.1, i % 2 ? N.steel : N.tur), 0.22), 0, CY, CORE, i * PI / 4 + PI / 8));
  const core = new THREE.IcosahedronGeometry(5.7, 1).scale(1, 0.72, 1).translate(0, CY + 0.6, CORE).toNonIndexed(), cc = []; for (let i = 0; i < core.attributes.position.count / 3; i++) { const k = 0.42 + hash(i, 5) * 0.75; for (let v = 0; v < 3; v++) cc.push(k, k, k); } core.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3));
  const petal = dress([...rim(skin([[0.6, 2.75, 0.5], [-2, 2.5, 0.65], [-4.8, 1.35, 0.55], [-6.7, 0.35, 0.3]].map(([z, w, h]) => [[-w, -0.3], [-w, h * 0.5], [0, h + 0.35], [w, h * 0.5], [w, -0.3]].map(([a, b]) => [a, b, z])), (i, k) => k === 1 || k === 2 ? (i === 2 ? BONE : i ? N.tur : N.house) : N.turLow, 0.3), 0.2), box(0.3, 0.3, 3.4, 0, 1, -1.8, W1).concat('hot')]);
  const petals = Array.from({ length: 8 }, (_, i) => [i * PI / 4, 7.6, CY + 0.7]); /* [angle about the core, how far out, height] */

  /* the flak's tubs, boats on their davits, casemates, hatches, bollards, depth charges, the ensign */
  for (const s of [1, -1]) {
    for (const z of [16, -20]) add(...rim(cyl(6.9, 7.3, 1.7, s * 24, DK + 0.75, z, HULL, 1, 1, 12), 0.35), cyl(6, 6, 0.12, s * 24, DK + 1.62, z, DARK, 1, 1, 18), ...Array.from({ length: 6 }, (_, i) => cyl(0.5, 0.5, 1.2, s * 24 + sin(i * PI / 3) * 6.4, DK + 2, z + cos(i * PI / 3) * 6.4, N.edge, 1, 1, 6)));
    for (const z of [-2, 35]) add(...rim(skin([-6, -4.4, 0, 4.4, 6].map((q, i) => { const w = [0.7, 1.9, 2.3, 1.9, 0.4][i]; return [[w, 2.2], [w * 0.75, 0.5], [-w * 0.75, 0.5], [-w, 2.2]].map(([a, b]) => [s * 26.6 + a, DK + b, z + q]); }), (i, k) => k === 3 ? N.steel : N.white, 0.3), 0.3), ...[-2.6, 0, 2.6].map(q => box(3.4, 0.25, 0.7, s * 26.6, DK + 2.35, z + q, N.rust)), ...[-4, 4].map(q => box(0.5, 3.4, 0.5, s * 23.4, DK + 1.6, z + q, N.turLow)));
    for (const z of [-68, -38, 48]) add(...move([...rim(shell(facet(3.6, -4.8, 4.8, 1.6), 0, [[0, 1], [1.6, 0.95], [2.8, 0.68]], (i, k) => i ? N.turTop : k % 3 ? N.tur : N.turLow), 0.28), ...[-1, 1].flatMap(q => rim([new THREE.CylinderGeometry(0.45, 0.6, 6.4, 8).rotateX(PI / 2).rotateY(s * 1.1).translate(s * 4 - q * 0.5, 1.6, 2 + q * 1), GUN], 0.18))], s * (half(z) - 5.6), deckY(z), z));
    for (const [x, z, w, l] of [[23, -92, 7, 6], [23, -52, 7, 6.6], [20.6, 64, 5, 5]]) add(...rim(box(w, 2, l, s * x, deckY(z) + 0.9, z, N.house), 0.3), box(w * 0.72, 0.3, l * 0.72, s * x, deckY(z) + 2, z, N.turTop), box(w * 0.72, 0.2, 0.4, s * x, deckY(z) + 2.2, z, N.turLow));
    add(...[-104, -76, 58, 72].map(z => cyl(0.7, 0.8, 1, s * (half(z) - 3.8), deckY(z) + 0.5, z, N.turLow, 1, 1, 8)), ...rim(box(4, 0.8, 12, s * 15, deckY(-106) + 0.5, -105, N.turLow), 0.25), ...[0, 1, 2, 3, 4].map(i => [new THREE.CylinderGeometry(1, 1, 3.4, 10).rotateZ(PI / 2).translate(s * 15, deckY(-106) + 1.8, -109.6 + i * 2.3), i === 2 ? N.red : N.steel]));
  }
  add(box(26, 0.8, 0.9, 0, deckY(41) + 0.6, 40.6, N.turLow), box(0.4, 7, 0.4, 0, DK + 4, -112, N.turLow), box(4.6, 2.6, 0.2, 2.5, DK + 6.4, -112, RED), box(4.6, 0.7, 0.24, 2.5, DK + 6.4, -112, N.white));
  /* the broadside: a port in an armoured frame, the lid over it, and the gun that runs out of it, along +x from the hull's side (main.js places them) */
  const side = { port: dress([...[-4.1, 4.1].flatMap(z => rim(box(2.4, 5, 1.3, 0.3, 0, z, N.turLow), 0.25)), ...rim(box(2.4, 1, 9.5, 0.3, 2.6, 0, N.steel), 0.25), box(0.5, 4.4, 7.2, 0.1, 0, 0, INK), box(0.2, 0.7, 6, 0.45, -1.4, 0, W1).concat('hot')]), lid: dress(rim(box(0.9, 4.4, 7.4, 1.2, 0, 0, N.tur), 0.25)),
    gun: dress([[new THREE.CylinderGeometry(1.7, 2.4, 23, 12).rotateZ(-PI / 2).translate(6.5, 0, 0), GUN], ...rim([new THREE.CylinderGeometry(2.7, 2.7, 3.6, 12).rotateZ(-PI / 2).translate(17, 0, 0), STEEL], 0.3), ...rim([new THREE.CylinderGeometry(3.2, 3.5, 5, 12).rotateZ(-PI / 2).translate(4.4, 0, 0), N.tur], 0.3), [new THREE.CircleGeometry(1.7, 12).rotateY(PI / 2).translate(18.85, 0, 0), INK]]) };
  /* the tower and the two funnels come off (leviathan3d.js): their parts, told by where they stand, each a geometry of its own, and where each breaks */
  const lots = [[], [], [], []]; for (const q of sup) { const g = q[0]; g.computeBoundingBox(); const b = g.boundingBox, x = max(-b.min.x, b.max.x); lots[x < 17 && b.min.z > -8 && b.max.z < 16 && b.min.y > DK + 4.5 && b.max.y > DK + 9.2 && (b.min.y > DK + 8.8 || b.max.y > DK + 18) && !(x > 13.9 && b.max.y < DK + 14) ? 1 : x < 8 && b.max.z < -8 && b.min.z > -38 && b.min.y > DK + 4.5 && b.max.y > DK + 6.5 ? (b.min.z + b.max.z > -45 ? 2 : 3) : 0].push(q); }
  lots[1].push(...pagoda()); lots[0].push(...flanks());
  const falls = [[lots[1], [0, DK + 9, 3]], [lots[2], [0, DK + 5, -14.5]], [lots[3], [0, DK + 5, -27.4]]].map(([L, at]) => ({ geo: dress(L).translate(-at[0], -at[1], -at[2]), at }));
  return { side, falls, ...wreckage(), detail: dress(details()), hull: dress(hull), sup: dress(lots[0]), mat: skinMat(), core, petal, petals, core0: CORE, at: z => deckY(z) + (high(z) ? HIGH : abs(z) < 30 ? 1.3 : 0.6), half };
}
/* what gives it its height, seen from ahead: the tower's bridge decks, each hanging out over the one below on brackets, railed, a row of lit windows under it; range finders and searchlights on their ends; two tripod legs, the
   fighting top, yards and aerials */
function pagoda() {
  const L = [], RAIL = (w, z0, z1, y) => { for (const [x, z, a, b] of [[0, z1, 2 * w, 0.16], [0, z0, 2 * w, 0.16], [w, (z0 + z1) / 2, 0.16, z1 - z0], [-w, (z0 + z1) / 2, 0.16, z1 - z0]]) L.push(box(a, 0.12, b, x, y + 1.1, z, BONE), box(a, 0.1, b, x, y + 0.6, z, STEEL)); for (const x of [-w, -w / 2, 0, w / 2, w]) for (const z of [z0, z1]) L.push(box(0.16, 1.1, 0.16, x, y + 0.55, z, BONE)); };
  for (const [w, z0, z1, y, k] of [[13.6, 4, 19, 9.6, 5], [11, 3, 17.6, 13.8, 4], [9, 2.4, 15.6, 17.6, 4], [7.2, 1.4, 13.4, 21, 3], [5.4, 0, 11, 23.8, 2]]) { const Y = DK + y, m = (z0 + z1) / 2;
    L.push(...rim(box(2 * w, 0.55, z1 - z0, 0, Y, m, N.steel), 0.25), box(1.72 * w, 1.1, 0.4, 0, Y - 1.5, z1 - 2.6, INK)); for (let i = -k; i <= k; i++) L.push(box(w / k * 0.55, 0.62, 0.3, i * w * 0.8 / k, Y - 1.5, z1 - 2.36, W1).concat('lamp'));
    for (const s of [-1, 1]) { L.push(box(0.5, 0.5, 4.2, s * w * 0.7, Y - 1.3, z1 - 2, N.turLow), box(0.3, 1.1, (z1 - z0) * 0.6, s * (w - 2.2), Y - 1.5, m, N.turLow)); if (w > 7) L.push(...rim(rod(1.15, 1.15, 1.7, s * (w - 1.3), Y + 1.5, z1 - 1.6, N.tur, 12), 0.2), rod(0.9, 0.9, 0.2, s * (w - 1.3), Y + 1.5, z1 - 0.7, W1, 12).concat('lamp')); }
    RAIL(w - 0.2, z0, z1, Y + 0.3); }
  const leg = (x0, y0, z0, x1, y1, z1, r, c) => { const d = new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0), g = new THREE.CylinderGeometry(r * 0.7, r, d.length(), 8).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); L.push([g, c]); };
  for (const s of [-1, 1]) leg(s * 5, DK + 9.5, -7, 0, DK + 34, -3, 0.75, N.turLow); leg(0, DK + 25, 1, 0, DK + 34, -3, 0.7, N.turLow); leg(0, DK + 34, -3, 0, DK + 44, -3.4, 0.45, STEEL);
  L.push(...rim(cyl(2.6, 2, 2.2, 0, DK + 34.6, -3, N.tur, 1, 1, 12), 0.25), ...rim(box(12, 0.5, 0.6, 0, DK + 38.4, -3.2, STEEL), 0.15), box(7, 0.4, 0.5, 0, DK + 41.4, -3.3, STEEL)); for (const s of [-1, 1]) leg(s * 5.8, DK + 38.4, -3.2, s * 9.6, DK + 25, 3.8, 0.12, BONE);
  L.push([new THREE.SphereGeometry(0.8, 8, 6).translate(0, DK + 44.4, -3.4), W1, 'hot']); return L;
}
/* beside the tower and behind the funnels: armoured steps with twin guns, ladders up their fronts; the after command post; the anchors */
function flanks() {
  const L = [];
  for (const s of [-1, 1]) {
    for (const [x, z, w, l, h] of [[18, -2.4, 4.4, 13, 3.2], [16.6, -2.4, 3, 9, 6]]) L.push(...rim(box(w, h, l, s * x, DK + h / 2, z, h > 4 ? N.house : HULL), 0.35), box(0.3, 0.7, l * 0.8, s * (x + w / 2 + 0.1), DK + h * 0.62, z, INK), ...[-0.3, 0, 0.3].map(q => box(0.34, 0.44, l * 0.13, s * (x + w / 2 + 0.16), DK + h * 0.62, z + q * l, W1).concat('lamp')));
    for (const [x, y, z] of [[16.7, 6, -4.6], [16.7, 6, 0.4]]) { L.push(...rim(cyl(1.5, 1.7, 1.5, s * x, DK + y + 0.7, z, N.tur, 1, 1, 10), 0.2)); for (const q of [-0.5, 0.5]) L.push([new THREE.CylinderGeometry(0.22, 0.28, 4.6, 7).rotateZ(-s * PI / 2.4).translate(s * (x + 2.6), DK + y + 1.5, z + q), GUN]); }
    L.push(...rim(box(1.6, 3.2, 1.2, s * 11, deckY(98) - 2.4, 104.6, STEEL, s * 0.95), 0.2), box(3.4, 0.9, 1, s * 11.2, deckY(98) - 4, 104.8, STEEL, s * 0.95));
  }
  L.push(...rim(box(13, 3.6, 8, 0, DK + 1.8, -40.4, HULL), 0.35), ...rim(box(9, 2.6, 6, 0, DK + 4.8, -39.8, N.house), 0.3), box(7.6, 0.7, 0.3, 0, DK + 5, -42.9, INK), ...[-2.4, 0, 2.4].map(x => box(1.2, 0.45, 0.3, x, DK + 5, -43, W1).concat('lamp')), ...rim(cyl(1.9, 2.1, 1.2, 0, DK + 6.6, -39.6, N.tur, 1, 1, 12), 0.2));
  return L;
}
/* what is seen only from close above: a railing round the deck, hatches with their wheels, ladders up the barbettes, shells in their racks, cable drums, chains to the bow, gratings, white marks */
function details() {
  const L = [], P = []; for (let z = -106; z <= 92; z += 4) P.push([half(z) - 1.1, deckY(z) + 1, z]);
  P.forEach(([x, y, z], i) => { for (const s of [-1, 1]) { L.push(box(0.22, 1.9, 0.22, s * x, y + 0.9, z, BONE)); const n = P[i + 1]; if (n) for (const h of [1, 1.8]) L.push(box(0.14, 0.14, hypot(n[0] - x, 4), s * (x + n[0]) / 2, (y + n[1]) / 2 + h, z + 2, h > 1.5 ? BONE : STEEL, s * Math.atan2(n[0] - x, 4))); } });
  for (const s of [-1, 1]) {
    for (const [x, z] of [[13, 66], [19, 42], [20, -44], [13, -72], [26, -78], [9, -100], [28, 24], [25, 56]]) { const y = deckY(z); L.push(...rim(cyl(1.7, 1.9, 0.7, s * x, y + 0.35, z, N.tur, 1, 1, 12), 0.2), [new THREE.TorusGeometry(0.8, 0.14, 4, 10).rotateX(PI / 2).translate(s * x, y + 0.95, z), BONE], box(1.5, 0.14, 0.16, s * x, y + 0.95, z, BONE)); }
    for (const [x, z] of [[22, 4], [19, -34], [17, 60], [21, -98]]) { const y = deckY(z); L.push(box(4.4, 0.12, 3.4, s * x, y + 0.1, z, INK)); for (let i = 0; i < 6; i++) L.push(box(0.2, 0.22, 3.4, s * x - 1.9 + i * 0.76, y + 0.18, z, STEEL)); }
    for (const [x, z] of [[17, 72], [15, 80], [18, -52], [20, -88]]) { const y = deckY(z); L.push(...rim(box(5, 0.9, 2.4, s * x, y + 0.45, z, N.turLow), 0.2)); for (let i = 0; i < 4; i++) L.push([new THREE.CylinderGeometry(0.42, 0.42, 1.8, 7).translate(s * x - 1.7 + i * 1.13, y + 1.6, z), N.rust], [new THREE.ConeGeometry(0.42, 0.8, 7).translate(s * x - 1.7 + i * 1.13, y + 2.9, z), BONE]); }
    for (const z of [52, -60]) { const x = s * 8.4; for (const q of [-0.7, 0.7]) L.push(box(0.2, 7.6, 0.2, x, DK + 4, z + q, BONE)); for (let i = 0; i < 9; i++) L.push(box(0.16, 0.16, 1.5, x, DK + 0.9 + i * 0.85, z, BONE)); }
    for (const z of [-30, 20]) L.push(...rim([new THREE.CylinderGeometry(1.7, 1.7, 2.4, 12).rotateZ(PI / 2).translate(s * 20.5, DK + 1.8, z), N.rust], 0.2), box(0.3, 2.6, 2.6, s * 19, DK + 1.4, z, STEEL), box(0.3, 2.6, 2.6, s * 22, DK + 1.4, z, STEEL));
    for (let i = 0; i < 16; i++) L.push([new THREE.TorusGeometry(0.55, 0.17, 4, 7).rotateX(i % 2 ? PI / 2 : 0.5).translate(s * (6.2 - i * 0.12), deckY(88) + 0.55, 80 + i * 0.95), STEEL]);
    for (let i = 0; i < 9; i++) L.push(box(0.7, 0.06, 4.6, s * 24.6, deckY(-70 + i * 14) + 0.14, -70 + i * 14, N.white));
  }
  return L;
}
/* what is left where something was shot off (in the colours of burnt steel): a big turret's: the ring torn open, the roof blown to one side, two barrels bent and one snapped; a flak mount's; a hole in the deck, its plates curled up */
function wreckage() {
  const SOOT = lin(0x15130f), CHAR = lin(0x2b2622), RUST = lin(0x4d3020), EDGE = lin(0x6a625a), HOT = [0.55, 0.06, 0.015], embers = (r, n, seed, y) => Array.from({ length: n }, (_, i) => { const a = hash(i, seed) * 2 * PI, d = r * Math.sqrt(hash(i, seed + 1)); return [new THREE.CircleGeometry(r * (0.06 + 0.12 * hash(i, seed + 2)), 8).rotateX(-PI / 2).translate(cos(a) * d, y + i * 0.004, sin(a) * d), HOT]; }), fin = L => merge(L.map(([g, c]) => [g.index ? g.toNonIndexed() : g, c]));
  const torn = (r, n, h, seed) => Array.from({ length: n }, (_, i) => { const a = (i + hash(i, seed) * 0.6) / n * 2 * PI, q = 0.6 + hash(i, seed + 1) * 0.9, g = new THREE.ConeGeometry(r * 0.3, h * q, 3, 1).scale(1, 1, 0.3).rotateX(0.5 + hash(i, seed + 2) * 0.8).translate(0, h * 0.3, r).rotateY(a); return [g, i % 3 ? CHAR : i % 2 ? EDGE : RUST]; });
  const bent = (x, a, b, l) => [[new THREE.CylinderGeometry(1.1, 1.4, l, 9).rotateX(PI / 2).translate(0, 0, l / 2).rotateX(a).translate(x, 3, 5), CHAR], [new THREE.CylinderGeometry(0.95, 1.1, l * 0.8, 9).rotateX(PI / 2).translate(0, 0, l * 0.4).rotateX(b).rotateY(x * 0.09).translate(x, 3 - sin(a) * l, 5 + cos(a) * l), i5(x) ? RUST : CHAR]], i5 = x => x > 0;
  const main = [[new THREE.CylinderGeometry(8.4, 9, 1.4, 20).translate(0, 0.6, 0), CHAR], [new THREE.CircleGeometry(6.9, 20).rotateX(-PI / 2).translate(0, 1.36, 0), SOOT], ...embers(6, 12, 31, 1.42), ...torn(7.4, 13, 5, 3),
    [new THREE.BoxGeometry(15, 1.1, 8.5).rotateZ(0.42).rotateY(0.5).translate(-6.4, 3.6, -6.2), CHAR], [new THREE.BoxGeometry(6, 0.8, 9).rotateZ(-0.9).rotateY(-0.3).translate(8.4, 3.6, -2), RUST], [new THREE.BoxGeometry(5, 2.6, 4).rotateY(0.7).rotateX(0.4).translate(1.6, 2, -3), CHAR],
    ...bent(-3.9, 0.22, 0.02, 8), ...bent(0.2, -0.34, 0.5, 5.5), [new THREE.CylinderGeometry(1.4, 1.5, 4.4, 9).rotateX(PI / 2).rotateY(0.5).translate(4.6, 2.6, 7), CHAR]];
  const aa = [[new THREE.CylinderGeometry(4.2, 4.6, 0.9, 12).translate(0, 0.4, 0), CHAR], [new THREE.CircleGeometry(3.2, 12).rotateX(-PI / 2).translate(0, 0.9, 0), SOOT], ...embers(2.8, 7, 41, 0.95), ...torn(3.5, 8, 3, 9), [new THREE.BoxGeometry(4.4, 0.6, 3).rotateZ(0.7).translate(-1.6, 1.8, -1), RUST], [new THREE.CylinderGeometry(0.45, 0.5, 6, 7).rotateX(PI / 2).rotateX(0.3).rotateY(0.6).translate(1.4, 1.6, 3), CHAR], [new THREE.CylinderGeometry(0.45, 0.5, 4, 7).rotateX(PI / 2).rotateX(-0.5).rotateY(-0.5).translate(-1, 2, 2), CHAR]];
  const hole = [[new THREE.CircleGeometry(3.1, 11).rotateX(-PI / 2).translate(0, 0.16, 0), SOOT], [new THREE.RingGeometry(3, 5.2, 11, 1).rotateX(-PI / 2).translate(0, 0.1, 0), lin(0x1d1a18)], ...embers(2.6, 7, 51, 0.2), ...torn(3.1, 9, 2.6, 17), [new THREE.BoxGeometry(5.4, 0.25, 0.3).rotateY(0.4).translate(0, 0.35, 0.4), RUST], [new THREE.BoxGeometry(0.3, 0.25, 5).rotateY(0.5).translate(0.5, 0.35, 0), CHAR]];
  return { wreck: { main: fin(main), aa: fin(aa) }, hole: fin(hole) };
}
/* the triple turret, along +x: a wedge of armour, its cheeks cut back, a brow over the guns, the range finder's ears, canvas round the barrels' roots */
export function bigTurretKit(long) {
  const reach = long ? 21.4 : 15.7;
  const P = [[6.2, 8.2], [9.6, 3.4], [10.4, -1.4], [9.2, -7.6], [5.4, -11.2]], plan = [...P, ...P.slice().reverse().map(([x, z]) => [-x, z])], X = [-3.9, 0, 3.9], [g] = shell(plan, 0.5, [[0, 0.94], [1.2, 1], [3.4, 0.97], [5.3, 0.8], [5.9, 0.6]], W1, 1.4);
  const L = [...field(rim(white(g), 0.4), 'tur'), cyl(8.6, 9, 0.9, 0, 0.15, -1, DARK, 1, 1, 18), ...rim(skin([[6.8, 7.4, 2.4], [8.6, 6.4, 1.8]].map(([z, w, h]) => [[w, 1.1], [w, 1.1 + h], [-w, 1.1 + h], [-w, 1.1]].map(([a, b]) => [a, b, z])), N.turLow, 0.3), 0.25),
    ...both(s => [...rim(skin([[8.8, 1.6, 1.5], [11.4, 1.3, 1.3], [12.6, 0.8, 0.8]].map(([x, a, b]) => [[-a, -b], [-a, b], [a, b], [a, -b]].map(([p, q]) => [s * x, 3.4 + q, -5 + p])), i => i ? N.turLow : N.tur, 0.3), 0.25), rod(0.7, 0.7, 0.3, s * 11.4, 3.4, -3.8, W1, 10).concat('hot'), ...rim(box(2.4, 0.9, 5, s * 6.9, 5.3, -3, N.turLow, 0, 0), 0.2)]),
    ...rim(cyl(1.7, 2, 0.6, -3, 5.9, -4.6, N.tur, 1, 1, 12), 0.22), box(2, 0.2, 0.5, -3, 6.25, -3.4, DARK), ...rim(box(3, 0.5, 3, 2.7, 5.9, -4.8, N.house), 0.2), box(0.4, 0.3, 2.6, 2.7, 6.2, -4.8, N.turLow), ...rim(box(9.6, 2.6, 2.2, 0, 3, -11.4, N.turLow), 0.25),
    ...X.flatMap(x => [...rim([new THREE.SphereGeometry(1.95, 10, 7).scale(1, 1, 1.2).translate(x, 3, 7.6), lin(0x4a4238)], 0.2), ...stout(x, 3, 7.6, reach - 7.6, long ? 1.35 : 1.5)])];
  return { ring: dress([cyl(8.6, 8.8, 0.8, 0, 0.2, 0, DARK, 1, 1, 22)]), yaw: dress(L).rotateY(PI / 2), pitch: null, y: 3, z: 8, X, len: reach - 8, mat: skinMat() };
}
