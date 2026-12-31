/* Three.js demo: level 5's boss, the Winter Wolf (used by main.js): two armoured trains in the Feuervogel 3D style, from the parts of models.js. Alpha is a grey wolf (a dark saddle, pale
   flanks), Omega a white one. The locomotive is the head: ears laid back, ice-blue eyes, the core burning in its forehead, the snow plough for a lower jaw; the last car ends in a tail. Each
   car lies along z round its own middle, the way the train faces towards +z; widths, lengths and the guns' places are the game's.
     wolfKit(white): { loco, head (turns about headAt), core, eyes, jaw (the fire in its mouth), rod (the driving wheels' rods), cars { main, rocket, aa }, wheel, wheels { loco, car } [[x, y, z, r]],
       mats { skin, hit } }
     wolfGun(k, white): lying along +x, for a mount: 'loco' and 'main' (three barrels), 'aa', 'rocket' (its box apart: it tips up; tubes: its six rockets' places), 'mortar'; base: what stands
       under it and does not turn; rise: how high over the roof it stands (the locomotive's: its barrels pass over the head)
   Nothing touches, whichever way the guns turn and however far the head is thrown back (tests/threejs-wolf.mjs turns them). */
import * as THREE from 'three';
import { lin, merge, dressed, taller, INK, DARK, GUN, STEEL, box, cyl, rod, axle, rim, skin, facet, shell, paint, both, hash, stout } from './models.js';
import { brushes, tex } from './models-leviathan.js';

const { PI, sin, cos, max, min, abs } = Math, clamp = (v, a, b) => max(a, min(b, v)), W1 = [1, 1, 1];
const IRON = lin(0x3b3e47), RUST = lin(0x5f3e2c), BONE = lin(0xded8c4), RED = lin(0x9a2a20), BRASS = lin(0x9a7c40), YEL = lin(0xc79a2e);
const COATS = [ /* pale, middle, dark, darkest */ [0xc4ced8, 0x7b8794, 0x444d59, 0x262b34], [0xe6edf3, 0xa9b6c4, 0x66727f, 0x343b46]].map(L => L.map(lin));
/* a train is higher than it is wide: its parts were drawn for roofs at 12.6; up brings their heights to the real ones, down back (for the places in the picture) */
const D0 = 12.6, UP = 1.55, ON = 1.35, up = y => y < D0 ? y * UP : D0 * UP + (y - D0) * ON, down = y => y < D0 * UP ? y / UP : D0 + (y - D0 * UP) / ON;
export const DECK = D0 * UP, headAt = [0, up(10), 9.8]; /* (the roofs' height; where the head turns: up, along) */

/* ---------- the skin: for either coat the roof, the flank and the face, from above; worn plating; swatches that glow */
const AW = 1024, AH = 1024, S = 8, HS = 14, FIELD = { deck0: [120, 240], deck1: [360, 240], side0: [240, 555], side1: [240, 690], head0: [686, 168], head1: [686, 513], wear: [240, 890], hot: [960, 880], ice: [960, 930], lamp: [960, 980] };
let skinArt = null;
function art() {
  if (skinArt) return skinArt;
  const { c, x, gc, g, poly, line, inField, plates, rust, soot } = brushes(AW, AH), C = [['#c3ccd6', '#78838f', '#3c444f', '#1d2128', '#eef3f7'], ['#dfe7ee', '#a4b1bf', '#55606d', '#2a3038', '#ffffff']];
  /* fur: an edge of tufts from z0 to z1 at about x = w, drawn on either side; what lies within is the saddle */
  const tufts = (w, z0, z1, n, sd, col, jag) => { const R = [], L = []; for (let i = 0; i <= n; i++) { const z = z1 + (z0 - z1) * i / n, a = w * (0.8 + hash(i, sd) * 0.4), b = jag * (0.6 + hash(i, sd + 1) * 0.8), h = (z1 - z0) / n; R.push([a - b * 0.5, z], [a + b, z - h * 0.95]); L.push([-a + b * 0.5, z], [-a - b, z - h * 0.95]); } poly([...R, ...L.reverse()], col); };
  [0, 1].forEach(k => { const [PALE, MID, DEEP, BLACK, LIGHT] = C[k];
    inField(...FIELD['deck' + k], S, 240, 480, k * 240, 0, () => {
      x.fillStyle = PALE; x.fillRect(-15, -30, 30, 60); tufts(8.4, -31, 31, 7, 11 + k, MID, 3.4); tufts(5.2, -31, 31, 8, 23 + k, DEEP, 3); if (!k) tufts(2.6, -31, 31, 13, 31, BLACK, 1.6); else tufts(2.2, -31, 31, 13, 31, MID, 1.6);
      plates(-15, 15, -30, 30, 5, 7.5, 1.1);
      for (let i = 0; i < 90; i++) { const a = hash(i, 41 + k) * 28 - 14, b = hash(i, 43 + k) * 58 - 29, l = 1.2 + hash(i, 45) * 1.8; line([[a, b], [a + (a > 0 ? 0.5 : -0.5), b - l]], i % 2 ? 'rgba(240,246,252,0.35)' : 'rgba(10,12,18,0.35)', 0.22); }
      for (let i = 0; i < 26; i++) rust(hash(i, 1) * 26 - 13, hash(i, 2) * 56 - 26, 1.5 + hash(i, 3) * 4, 0.3 + hash(i, 4) * 0.8, 0.3); soot(0, -21, 7, 6, 0.6);
      for (const s of [1, -1]) line([[s * 12.6, -30], [s * 12.6, 30]], LIGHT, 0.4);
    });
    inField(...FIELD['side' + k], S, 480, 130, 0, k ? 625 : 490, () => { x.fillStyle = PALE; x.fillRect(-30, -9, 60, 18); for (let i = 0; i < 16; i++) { const a = i * 4 - 32 + hash(i, 51) * 2; poly([[a, 9], [a + 4.6, 9], [a + 1.4 - hash(i, 52) * 2, 1 - hash(i, 53) * 5]], i % 3 ? MID : DEEP); } plates(-30, 30, -9, 9, 6, 4.5, 1.1); x.fillStyle = BLACK; x.fillRect(-30, -9, 60, 2.4); for (let i = 0; i < 30; i++) rust(hash(i, 61) * 58 - 29, hash(i, 62) * 8 - 2, 1.5 + hash(i, 63) * 4, 0.3 + hash(i, 64) * 0.8, 0.5); });
    /* the face: a pale mask, a dark brow and bridge, strokes of fur running back from the nose, scars */
    inField(...FIELD['head' + k], HS, 392, 336, 490, k ? 345 : 0, () => { x.save(); x.translate(0, -18); /* (the picture's middle is 18 before the locomotive's) */
      x.fillStyle = PALE; x.fillRect(-14, 6, 28, 24);
      for (const s of [1, -1]) { poly([[s * 14, 21], [s * 4.4, 20.4], [s * 2.8, 28], [s * 14, 30]], LIGHT); poly([[s * 14, 19], [s * 9.4, 17.6], [s * 7.6, 13], [s * 10, 8], [s * 14, 6]], LIGHT); poly([[s * 1.4, 20.4], [s * 5, 20.6], [s * 9.4, 17.2], [s * 9.8, 15.2], [s * 4.6, 17]], BLACK); poly([[s * 3, 16.6], [s * 7.6, 15], [s * 8, 13.6], [s * 4.6, 14.4]], LIGHT); }
      poly([[-2.3, 28], [2.3, 28], [1.5, 21], [3, 17.6], [5.4, 8], [-5.4, 8], [-3, 17.6], [-1.5, 21]], DEEP); poly([[-0.8, 27], [0.8, 27], [0.5, 19.6], [-0.5, 19.6]], BLACK);
      for (let i = 0; i < 190; i++) { const a = hash(i, 71 + k) * 24 - 12, b = 7 + hash(i, 73) * 20, t = a * 0.1, l = 0.8 + hash(i, 74) * 1.5; line([[a, b], [a + t * l * 0.6, b - l]], i % 2 ? 'rgba(244,248,252,0.42)' : 'rgba(10,12,18,0.42)', 0.16); }
      for (let z = 8.6; z < 28; z += 3.8) line([[-14, z], [14, z]], 'rgba(8,10,16,0.5)', 0.2); for (const s of [1, -1]) line([[s * 3.8, 28], [s * 3.8, 21], [s * 7, 14], [s * 7, 7]], 'rgba(8,10,16,0.5)', 0.2);
      for (const d of [0, 1.1, 2.2]) line([[4.2 + d, 25.6 - d * 0.4], [6.4 + d, 21.8 - d * 0.4]], '#7c2a22', 0.24); x.restore(); });
  });
  inField(...FIELD.wear, S, 480, 250, 0, 765, () => { x.fillStyle = '#d9dadb'; x.fillRect(-30, -16, 60, 32); plates(-30, 30, -16, 16, 4.6, 5.4, 1.2); for (let i = 0; i < 90; i++) { const a = hash(i, 21) * 58 - 29, b = hash(i, 22) * 28 - 13; if (i % 3) rust(a, b, 1.5 + hash(i, 23) * 4, 0.3 + hash(i, 24) * 0.8, 0.4); else line([[a, b], [a + 1.6, b - 0.9]], 'rgba(255,255,255,0.8)', 0.12); } });
  for (const [f, a, b] of [['hot', '#7a160c', 'rgb(255,34,10)'], ['ice', '#3c8fc4', 'rgb(70,190,255)'], ['lamp', '#c9a868', 'rgb(255,178,84)']]) { const [u, v] = FIELD[f]; x.fillStyle = a; x.fillRect(u - 14, v - 14, 28, 28); g.fillStyle = b; g.fillRect(u - 14, v - 14, 28, 28); }
  return skinArt = { map: tex(c), emissiveMap: tex(gc) };
}
/* parts [geometry, colour, field] as one geometry with its places in the picture (field: 'coat' the roof or the flank, 'face', 'hot', 'ice', 'lamp'; none: the worn plating); k: which coat */
function dress(parts, k = 0) {
  const uv = [], on = ([u, v], s, a, b) => uv.push((u + a * s) / AW, 1 - (v - b * s) / AH);
  const list = parts.map(([g, c, f], n) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position.array; g.computeBoundingBox(); const m = g.boundingBox.getCenter(new THREE.Vector3()), jx = (hash(n, 1) - 0.5) * 36, jz = (hash(n, 2) - 0.5) * 14;
    for (let i = 0; i < p.length; i += 9) { const a = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]], b = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]], nx = abs(a[1] * b[2] - a[2] * b[1]), ny = abs(a[2] * b[0] - a[0] * b[2]), nz = abs(a[0] * b[1] - a[1] * b[0]), up = ny >= max(nx, nz) * 0.8;
      for (let v = i; v < i + 9; v += 3) { const X = p[v], H = p[v + 1], Z = p[v + 2];
        if (f === 'coat') { if (up) on(FIELD['deck' + k], S, clamp(X, -14.6, 14.6), clamp(Z, -29.6, 29.6)); else on(FIELD['side' + k], S, clamp(nx > nz ? Z : X, -29.6, 29.6), clamp(down(H) - 8, -7.8, 7.8)); }
        else if (f === 'face') on(FIELD['head' + k], HS, clamp(X + (up ? 0 : (X > 0 ? 1 : -1) * (14 - down(H)) * 0.15), -13.7, 13.7), clamp(Z - 18, -11.7, 11.7));
        else if (f) on(FIELD[f], 1, 0, 0);
        else { const [q, r] = up ? [X - m.x, Z - m.z] : nx > nz ? [Z - m.z, H - m.y] : [X - m.x, H - m.y]; on(FIELD.wear, S, clamp(q + jx, -29, 29), clamp(r + jz, -14, 14)); } } }
    return [g, c]; });
  const geo = dressed(list, uv); return geo;
}
const field = (L, f) => { L[0][0].deleteAttribute('color'); L[0] = [L[0][0], W1, f]; return L; };
const lit = (w, h, l, x, y, z, f = 'hot', ry = 0) => [new THREE.BoxGeometry(w, h, l).rotateY(ry).translate(x, y, z), W1, f];
/* a tuft: a blade of plate from its root (two points) to its tip, `t` thick: [x, y, z] each */
const tuft = (a, b, tip, t, c, r = 0.18) => rim(skin([[0, 0.05], [1, 0.05]].map(([q], i) => [a, b, tip].map(p => [p[0], p[1] - (i ? 0 : t), p[2]])), c, 0.3), r);
const mat = o => paint({ ...art(), emissive: 0xffffff, emissiveIntensity: 1, ...o, roughness: 0.72, metalness: 0.15 });

/* ---------- one train's cars */
export function wolfKit(white) {
  const k = white ? 1 : 0, [P0, P1, P2, P3] = COATS[k];
  /* what every car has below: a frame, axle boxes and springs, skirts of armour, buffers and a coupling behind */
  const under = (z0, z1, W) => [...rim(box(16, 3, z1 - z0 - 2, 0, 4.2, (z0 + z1) / 2, DARK), 0.25), ...both(s => [...W.flatMap(z => [...rim(box(1.8, 2.6, 3.4, s * 12.9, 3.8, z, IRON), 0.2), box(1, 0.8, 5.4, s * 13, 5.6, z, RUST)])]),
    ...rim(box(5, 3, 4, 0, 5.4, z0 - 1.4, IRON), 0.25), ...both(s => [...rim(axle(1.5, 1.2, s * 6.4, 5.6, z0 - 1.2, STEEL, 10).map((q, i) => i ? q : new THREE.CylinderGeometry(1.6, 1.6, 1.4, 12).rotateX(PI / 2).translate(s * 6.4, 5.6, z0 - 1.3)), 0.2)])];
  const hullOf = (z0, z1, w = 11.6, cb = 2.4, cf = 2.4) => field(rim(shell(facet(w, z0, z1, cb, cf), 4.6, [[0, 0.97], [1.2, 1], [6.2, 1], [8, 0.9]], W1), 0.55), 'coat');
  const skirts = (z0, z1, n) => both(s => Array.from({ length: n }, (_, i) => { const l = (z1 - z0) / n, z = z0 + (i + 0.5) * l; return rim(box(0.9, 5, l - 0.7, s * 12.1, 8, z, [P0, P1, P0, P2][(i + (s > 0 ? 1 : 0)) % 4]), 0.2); }).flat());

  /* the locomotive: boiler casing, funnel and steam domes behind the turret, a mane of plates before it */
  const LW = [-22, -13, -4, 5], loco = [...hullOf(-27.4, 9.6, 11.8, 3, 1.4), ...under(-27, 12, LW), ...skirts(-24, 6, 5),
    ...rim(cyl(3.1, 3.7, 4.4, 0, 14.2, -21.6, P3, 1, 1, 16), 0.3), ...rim(cyl(3.7, 3.7, 1.1, 0, 16.6, -21.6, IRON, 1, 1, 16), 0.22), cyl(2.7, 2.7, 0.2, 0, 17.2, -21.6, INK, 1, 1, 14), ...both(s => [...rim(cyl(1.7, 2, 1.8, s * 7.2, 13, -22.4, P1, 1, 1, 12), 0.22), cyl(0.9, 0.9, 0.3, s * 7.2, 14, -22.4, INK, 1, 1, 10), ...rim(box(1.6, 1.4, 8, s * 9.6, 12.4, -16.4, P2), 0.2), lit(0.3, 1, 3, s * 12.65, 9.4, -9), lit(0.3, 1, 3, s * 12.65, 9.4, 3)]),
    /* the mane: three rows of blades laid back over the shoulders */
    ...both(s => [[3.4, 9.4, 1.6, 6, 14.2], [6.6, 9.2, 4.6, 5.4, 14], [9.4, 8.6, 9.2, 1.6, 13.4], [11, 8, 13.6, 0.4, 12], [11.4, 4, 14.4, -5.4, 10.4]].flatMap(([x, z, tx, tz, y], i) => tuft([s * (x - 1.9), y, z], [s * (x + 1.7), y - 0.5, z - 0.4], [s * tx, y - 0.4, tz], 1.2, i % 2 ? P1 : P0)))];
  /* the lower jaw: the snow plough, a ram of plates with a row of teeth, broader than the train; the tongue of the furnace between */
  const edge = [[14.6, 17.4], [12.4, 21], [8.4, 24.4], [4, 27], [0, 28.4]];
  loco.push(...rim(box(17, 7, 10, 0, 6.4, 13.6, P3), 0.3), ...both(s => [...rim(skin(edge.map(([x, z]) => [[1, z], [3.4, z - 0.6], [7, z - 2.8], [7, z - 5], [1, z - 4]].map(([y, q]) => [s * x, y, q])), (i, q) => q === 0 ? STEEL : q === 1 ? P1 : q === 2 ? P0 : P3, 0.3), 0.32),
    ...[[13.7, 19, 3.4, 0.7], [11.6, 21.4, 3.8, 0.45], [9, 23.6, 4, 0.35], [6.4, 25.4, 3.6, 0.2]].flatMap(([x, z, l, t]) => rim([new THREE.ConeGeometry(1.15, l, 5).rotateX(PI / 2).rotateY(s * t).translate(s * x, 7, z - 0.6), BONE], 0.2)), ...rim(box(2, 5, 8, s * 11.4, 5, 15, P2, s * 0.25), 0.25)]));
  const jaw = [[new THREE.BoxGeometry(9, 2.4, 9).translate(0, 8.4, 20), W1]];

  /* the head: skull, brow and muzzle, with a jowl of fur, ears, a black nose, fangs; its core a furnace in the forehead behind four claws of iron */
  const ring = ([z, w, top, low, q = 0.55]) => [[w * q, top], [w, top - (top - low) * 0.42], [w * 0.94, low], [-w * 0.94, low], [-w, top - (top - low) * 0.42], [-w * q, top]].map(([a, b]) => [a, b, z]);
  const head = field(rim(skin([[9.8, 8.6, 14.6, 8.4], [11.4, 9.8, 16.2, 8.6], [15, 9.6, 17, 9], [17.8, 7.6, 16.6, 9.2], [20, 5.6, 14.6, 9.4, 0.5], [25.6, 4.9, 13.2, 9.4, 0.5], [27.6, 3.6, 12.2, 9.8, 0.5]].map(ring), W1, 0.3), 0.55), 'face');
  head.push(...both(s => [
    /* ears: a hollow shell each, dark within; the jowl's tufts; the brow over the eye */
    ...rim(skin([[s * 3.7, 16, 12], [s * 10.4, 14.2, 14.2], [s * 14.8, 20.4, 3.4]].reduce((R, p) => { R[0].push([p[0], p[1] + 0.7, p[2]]); R[1].push([p[0], p[1] - 0.7, p[2] - 0.3]); return R; }, [[], []]), P0, 0.3), 0.34), ...tuft([s * 6.2, 16.6, 11.6], [s * 9.2, 15.8, 12.6], [s * 13, 20.2, 6], 0.4, RED, 0.02),
    ...tuft([s * 9, 13.4, 14.4], [s * 8.6, 12.2, 18], [s * 13.6, 11.6, 10.6], 1.6, P0), ...tuft([s * 8.4, 11.6, 16.4], [s * 7, 10.8, 20], [s * 12.6, 9.8, 13.4], 1.4, P1), ...tuft([s * 9, 14.6, 11], [s * 9.4, 13.4, 14.6], [s * 14, 13.4, 6.6], 1.4, P1),
    ...rim(skin([[2.4, 16.1, 18.9], [9.4, 16.6, 15.4]].map(([a, h, z]) => [[h, z + 0.8], [h + 0.9, z - 0.6], [h, z - 2.2], [h - 1.4, z - 0.6]].map(([y, q]) => [s * a, y, q])), P3, 0.3), 0.2),
    ...rim([new THREE.ConeGeometry(0.85, 3.6, 6).rotateX(PI).translate(s * 3.3, 8.4, 26), BONE], 0.18), ...[23.6, 21.4].map(z => [new THREE.ConeGeometry(0.6, 2, 5).rotateX(PI).translate(s * 4.4, 8.8, z), BONE]),
    /* nostrils' steam pipes along the muzzle */
    ...rim(rod(0.55, 0.55, 5.4, s * 4.4, 13.1, 20.4, BRASS, 8), 0.15)]),
    ...rim([new THREE.SphereGeometry(1, 12, 8).scale(2.5, 1.5, 1.5).translate(0, 12.2, 27.5), INK], 0.2), box(1.1, 0.3, 0.5, 0, 13.6, 27.6, STEEL),
    ...rim([new THREE.TorusGeometry(3.5, 0.7, 8, 22).rotateX(PI / 2).translate(0, 17, 12.6), IRON], 0.22), ...[0, 1, 2, 3].flatMap(i => { const a = i * PI / 2 + PI / 4; return rim(box(0.8, 0.9, 2.6, sin(a) * 3.3, 17.8, 12.6 + cos(a) * 3.3, P3, a), 0.15); }));
  const core = new THREE.SphereGeometry(3.1, 18, 9, 0, 2 * PI, 0, PI / 2).scale(1, 0.62, 1).translate(0, 16.9, 12.6);
  const eyes = merge(both(s => [skin([[3, 15.9, 20.4], [8.6, 16.1, 17.2]].map(([a, h, z], i) => [[h, z - 1.6], [h - 0.1, z + 0.9 - i * 0.9], [h - 1.6, z + 1.5 - i * 0.8], [h - 1.6, z - 1.2]].map(([y, q]) => [s * a, y, q])), W1, 0.3)]));

  /* the cars: the second turret's, the rocket car, the flak car with its tail */
  const CW = [-15.5, -8, 8, 15.5], base = () => [...hullOf(-21.6, 21.6), ...under(-21.6, 21.6, CW), ...skirts(-19.6, 19.6, 6), ...both(s => [lit(0.3, 1, 2.6, s * 12.65, 9.4, -3.2), lit(0.3, 1, 2.6, s * 12.65, 9.4, 3.4)])];
  const ridge = (z, h = 1.6) => [-1, 0, 1].flatMap(i => tuft([i * 3.4 - 1.7, D0 + h, z], [i * 3.4 + 1.7, D0 + h, z], [i * 4.6, D0 + h - 0.5, z - 3.6], h, i ? P1 : P0));
  const main = [...base(), ...ridge(20), ...ridge(-16.2), ...both(s => [...rim(box(2.6, 1.6, 4, s * 8.6, 12.8, 17.6, P2), 0.2), ...rim(cyl(1.5, 1.7, 1.4, s * 8.4, 13, -17.8, P1, 1, 1, 12), 0.2)])];
  const rack = s => [0, 1, 2].flatMap(i => { const x = s * 10.2, y = 13 + (i === 1 ? 1.5 : 0), dx = (i - 1) * 0.9; return [...rim(rod(0.85, 0.85, 9, x + dx, y, -4.6, P0, 10), 0.16), ...rim([new THREE.ConeGeometry(0.85, 2.4, 10).rotateX(PI / 2).translate(x + dx, y, 5.6), RED], 0.15)]; });
  const rocket = [...base(), ...both(rack), ...both(s => [-3.6, 3].map(z => box(3, 0.6, 0.8, s * 10.2, 14.9, z, IRON))), ...[17.4, -17.4].flatMap(z => [...rim(box(15, 1.4, 4.4, 0, 12.9, z, DARK), 0.25), ...[-3, -2, -1, 0, 1, 2, 3].map(i => box(1.1, 0.2, 5, i * 2.1, 13.7, z, YEL, 0.55))])];
  const tail = [...Array.from({ length: 3 }, (_, i) => { const z = -22 - i * 3.4, w = [3.6, 3.2, 2][i], h = 11 - i * 1.4; return [-1, 0, 1].flatMap(j => tuft([j * w * 0.7 - 1.5, h, z], [j * w * 0.7 + 1.5, h, z], [j * w * 1.1, h - 1.8, z - 6 + abs(j)], 1.5, i === 2 ? (white ? P2 : P0) : (i + j) & 1 ? P1 : P2)); }).flat()];
  const aa = [...base(), ...tail, ...ridge(19.8, 1.4), ...rim(shell(facet(3.6, -3.4, 3.4, 1.2), D0 - 0.4, [[0, 1], [2.2, 0.96], [3, 0.8]], P1), 0.25), box(4.2, 0.6, 0.3, 0, D0 + 1.2, 3.4, INK), lit(3.4, 0.4, 0.3, 0, D0 + 1.2, 3.5, 'lamp'), ...rim(cyl(1.3, 1.5, 0.8, 0, D0 + 3, 0, P2, 1, 1, 10), 0.18)];

  const wheel = dress([axle(1, 0.36, 0, 0, 0, IRON, 16), axle(0.76, 0.4, 0, 0, 0, DARK, 14), axle(0.24, 0.6, 0, 0, 0, STEEL, 8), ...[0, 1, 2].map(i => [new THREE.BoxGeometry(0.44, 0.2, 1.5).rotateX(i * PI / 3), RED])]);
  const rods = dress([...both(s => [...rim(box(0.7, 0.9, 28, s * 14.1, 0, -8.5, STEEL), 0.15), ...LW.map(z => axle(0.8, 1, s * 14.2, 0, z, BRASS, 8))])]);
  const T = L => taller(L, up), one = g => T([[g, W1]])[0][0], RL = 4.4, RC = 3.7;
  return { loco: dress(T(loco), k), head: dress(T(head), k).translate(0, -headAt[1], -headAt[2]), core: one(core).translate(0, -headAt[1], -headAt[2]), eyes: one(eyes).translate(0, -headAt[1], -headAt[2]), jaw: merge(T(jaw)), rod: rods,
    cars: { main: dress(T(main), k), rocket: dress(T(rocket), k), aa: dress(T(aa), k) }, wheel, wheels: { loco: both(s => LW.map(z => [s * 11.6, RL, z, RL])), car: both(s => CW.map(z => [s * 11.2, RC, z, RC])) }, stack: new THREE.Vector3(0, up(18), -21.6),
    mats: { skin: mat(), hit: mat({ color: 0xffe6c4, emissiveMap: null, emissive: 0x7a6e5c }) } };
}

/* ---------- its guns, built along +z, handed over lying along +x: { geo, base (does not turn), stub } */
export function wolfGun(kind, white) {
  const k = white ? 1 : 0, [P0, P1, P2, P3] = COATS[k]; let L, base = null, lift = null, tubes = null, rocket = null;
  if (kind === 'loco' || kind === 'main') { /* an angular turret, three short thick barrels, a muzzle band each */
    const big = kind === 'main', m = big ? 1.1 : 1;
    base = [...(big ? [] : [...rim(cyl(7.4, 8.2, 5.4, 0, -2.8, 0, P2, 1, 1, 20), 0.3), ...Array.from({ length: 10 }, (_, i) => box(1, 4.6, 0.7, sin(i * PI / 5) * 7.9, -2.8, cos(i * PI / 5) * 7.9, P1, i * PI / 5))]), ...rim(cyl(8.2 * m, 8.8 * m, 1.6, 0, 0.1, 0, IRON, 1, 1, 24), 0.3), ...Array.from({ length: 12 }, (_, i) => cyl(0.35, 0.35, 0.3, sin(i * PI / 6) * 8.2 * m, 1, cos(i * PI / 6) * 8.2 * m, STEEL, 1, 1, 6))];
    L = [...rim(shell(facet(7.2, -7.2, 5.8, 3, 2.6), 1.4, [[0, 0.95], [1.3, 1], [3.6, 0.96], [5.4, 0.7]], (i, q) => i === 0 ? P3 : i > 1 ? P1 : q % 5 === 2 ? P2 : P0, 1), 0.4), ...rim(shell(facet(5.4, 3.4, 6.8, 1), 1.8, [[0, 0.88], [0.8, 1], [3.6, 1], [4.2, 0.88]], P3), 0.26), ...[-3.1, 0, 3.1].flatMap(x => stout(x, 4, 5.2, big ? 9.2 : 7.6, 1)),
      ...rim(cyl(1.7, 2, 0.8, -2.6, 7, -2, P2, 1, 1, 12), 0.2), ...rim(box(2.6, 0.7, 3, 2.6, 7, -2.2, P2), 0.18), ...rim(box(8, 2.4, 1.6, 0, 3.6, -7.2, P2), 0.22), ...both(s => [...tuft([s * 6.6, 5, 1.6], [s * 6.4, 3.8, 4.4], [s * 7.9, 4.6, -3.4], 1, P1), box(0.9, 0.25, 5, s * 3.8, 6.95, 0.4, white ? P3 : BONE)]), box(3.4, 0.7, 0.3, 0, 5.4, 6.6, INK)];
  } else if (kind === 'aa') { /* a twin behind an open shield, in a tub */
    base = [...rim(cyl(5, 5.4, 1.4, 0, 0, 0, P2, 1, 1, 18), 0.28), cyl(4.3, 4.3, 0.3, 0, 0.7, 0, DARK, 1, 1, 16)];
    L = [...rim(cyl(1.6, 2.4, 2.4, 0, 1.8, 0, IRON, 1, 1, 10), 0.2), ...rim(skin([[-4.4, 0.3], [-2.4, 1.7], [2.4, 1.7], [4.4, 0.3]].map(([x, z]) => [[1.6, z], [5.4, z - 1.3], [5.4, z - 1.9], [1.6, z - 0.7]].map(([y, q]) => [x, y, q])), i => i === 1 ? P0 : P1, 0.3), 0.22), ...rim(box(3.6, 1.8, 3.4, 0, 3.6, -1.5, P3), 0.2), ...both(s => stout(s * 1.4, 0, 0, 7.4, 0.72).map(([g, c]) => [g.rotateX(-0.2).translate(0, 3.8, 0.2), c]))];
  } else if (kind === 'mortar') { /* a short fat barrel, steeply up */
    base = [...rim(cyl(5, 5.4, 1.4, 0, 0, 0, P2, 1, 1, 18), 0.28), cyl(4.3, 4.3, 0.3, 0, 0.7, 0, DARK, 1, 1, 16)];
    L = [...both(s => rim(box(1.2, 4.2, 4.4, s * 3, 2.8, -0.4, P1), 0.2)), ...rim(box(5, 1, 6, 0, 1.4, -0.4, IRON), 0.2), ...stout(0, 0, -2.4, 7.4, 1.9).map(([g, c]) => [g.rotateX(-0.9).translate(0, 3.6, -0.6), c])];
  } else { /* the rocket rack on its turntable: a box that tips up, six tubes */
    base = [...rim(cyl(6.4, 6.9, 1.2, 0, 0, 0, IRON, 1, 1, 22), 0.28)]; tubes = [-3, 0, 3].flatMap(x => [1.5, 4.5].map(y => [x, y]));
    L = [...rim(cyl(5.4, 5.8, 1, 0, 1, 0, P3, 1, 1, 20), 0.25), ...both(s => [...rim(skin([5.3, 6.4].map(x => [[-5, 1.4], [-3.4, 5], [-1.4, 5], [2.6, 1.4]].map(([z, y]) => [s * x, y, z])), P2, 0.3), 0.2), ...rim(axle(1, 0.8, s * 6.5, 4, -2.6, STEEL, 10), 0.15)])];
    lift = [...rim(shell(facet(5, -4.6, 5, 0.8), 0, [[0, 0.95], [0.6, 1], [5.4, 1], [6, 0.95]], (i, q) => i > 1 ? P0 : P1), 0.32), box(10.3, 6.2, 0.9, 0, 3, -2.6, RED), box(10.3, 6.2, 0.6, 0, 3, 2.4, P3), box(3.4, 0.2, 5, 0, 6.05, 0, P3), ...tubes.flatMap(([x, y]) => [rod(1.2, 1.2, 0.3, x, y, 4.9, INK, 12), rod(0.9, 0.9, 0.3, x, y, -4.9, INK, 10)])];
    rocket = [[new THREE.CylinderGeometry(0.85, 0.85, 1.6, 10).rotateX(PI / 2).translate(0, 0, 0.4), BONE], [new THREE.ConeGeometry(0.85, 1.9, 10).rotateX(PI / 2).translate(0, 0, 2.1), RED]];
  }
  if (kind === 'loco' || kind === 'main') { const f = y => y * 1.35; taller(base, f); taller(L, f); }
  const turn = P => P && dress(P, k).rotateY(PI / 2);
  return { geo: turn(L), base: turn(base), lift: turn(lift), rocket: turn(rocket), rise: kind === 'loco' ? 5 * ON : 0, tubes: tubes && tubes.map(([x, y]) => [3.4, y, -x]), liftAt: [-2.6, 1.8], stub: { loco: 2.6, main: 2.8, aa: 1.3, mortar: 1.3, rocket: 2 }[kind] };
}
