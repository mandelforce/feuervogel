/* Three.js demo: another Raven Prototype (used by main.js: ?raven=orb), a German heavy bomber with the Feuervogel's technology built in: the Ravens caught power orbs, caged them in iron and let them
   drive its engines and guns. Glazed nose, round riveted hull, four radial engines with propellers, gun turrets, crosses, splinter camouflage; and a great orb in claws on its back, conduits that glow
   from it to the engines, crystal feathers grafted between the steel ones. Same size, engines and gun places as models-raven.js, whose helpers and fields it shares.
     orbKit(): as ravenKit(), and orbs [[x, y, z, radius, colour index]], props [[x, y, z]] (on the wings), prop (their geometry), ORB [[deep, mid, light]] (their colours) */
import * as THREE from 'three';
import { lin, merge, INK, DARK, GUN, STEEL, box, cyl, rod, axle, rim, skin, tube, fin, both, hash } from './models.js';
import { brushes, tex } from './models-leviathan.js';
import { HINGE, BEAK, FIELD, AW, AH, WING, wingY, field, dressWith, blade, bar, mat, ravenKit } from './models-raven.js';

const { PI, sin, cos, max, min } = Math, W1 = [1, 1, 1], S1 = lin(0x3a4038), S2 = lin(0x565d50), S3 = lin(0x737a68), S4 = lin(0xa2a694), YEL = lin(0xc08d22), CRY = lin(0x4ccfae), CRYD = lin(0x1c7a70), BRASS = lin(0x96713a);
export const ORB = [[lin(0x0c4c4a), lin(0x2fbf9f), lin(0xd4fff0)], [lin(0x14389c), lin(0x3a7cf0), lin(0xd4ecff)]];
let art0 = null;
function art() {
  if (art0) return art0;
  const { c, x, gc, g, poly, line, inField, plates, rust, soot } = brushes(AW, AH), G = ['#1e231e', '#3e473c', '#59634f', '#747e66', '#929a80'];
  /* splinter camouflage: straight-edged patches of two greens over grey; rivets along every seam */
  const splinter = (x0, x1, z0, z1, sd) => { x.fillStyle = G[2]; x.fillRect(x0, z0, x1 - x0, z1 - z0); for (let i = 0; i < 26; i++) { const a = x0 + hash(i, sd) * (x1 - x0), b = z0 + hash(i, sd + 1) * (z1 - z0), w = 3 + hash(i, sd + 2) * 5, l = 4 + hash(i, sd + 3) * 7; poly([[a - w, b - l * 0.3], [a + w * 0.4, b - l], [a + w, b + l * 0.4], [a - w * 0.3, b + l]], [G[1], G[3], '#4c4f58'][i % 3]); } };
  const cross = (a, b, s) => { for (const [w, col] of [[0.62, '#e2e4dc'], [0.4, '#0d0f12']]) { const q = s * w * 0.62, r = s + (w > 0.5 ? 0.35 : 0); x.fillStyle = col; x.fillRect(a - r, b - q, r * 2, q * 2); x.fillRect(a - q, b - r, q * 2, r * 2); } };
  /* a conduit let into the plating: iron channel, light in it */
  const vein = (Q, w = 0.8) => { line(Q, '#0c0f10', w * 2.2); line(Q, G[4], w * 1.6); line(Q, '#06201e', w); line(Q, '#4fd8b8', w * 0.55); for (const [k, a] of [[1.1, 'rgba(10,70,60,1)'], [0.5, 'rgba(60,215,178,1)']]) { g.strokeStyle = a; g.lineWidth = w * k; g.lineJoin = 'round'; g.beginPath(); Q.forEach(([p, q], i) => i ? g.lineTo(p, q) : g.moveTo(p, q)); g.stroke(); } };
  inField(...FIELD.body, 226, 624, 0, 0, () => {
    splinter(-13, 13, -35, 35, 3); plates(-13, 13, -34, 35, 3.6, 5.2, 1.3);
    x.fillStyle = '#b08420'; x.fillRect(-13, -26.4, 26, 3); line([[-13, -26.4], [13, -26.4]], G[0], 0.3); line([[-13, -23.4], [13, -23.4]], G[0], 0.3);
    /* the hull cut open round the orb, scorched, welded shut again */
    soot(0, -3, 10, 10, 0.9); for (let i = 0; i < 12; i++) { const t = i * PI / 6; line([[sin(t) * 6.6, -3 + cos(t) * 6.6], [sin(t) * 9, -3 + cos(t) * 9]], 'rgba(200,200,190,0.5)', 0.24); }
    for (const s of [1, -1]) { vein([[s * 5, -1], [s * 8.4, 1.6], [s * 12.6, 1.6]]); vein([[s * 3, 2], [s * 3, 8.6], [s * 5.4, 11.4], [s * 5.4, 17]], 0.6); vein([[s * 3, -8], [s * 6.4, -12]], 0.6); }
    for (let i = 0; i < 40; i++) rust(hash(i, 1) * 22 - 11, hash(i, 2) * 62 - 31, 1.4 + hash(i, 3) * 3, 0.3 + hash(i, 4) * 0.6, 0.35);
  });
  [0, 1].forEach(k => inField(...FIELD['wing' + k], 470, 366, 240, k * 372, () => {
    splinter(8, 50, -16, 16, 21 + k * 7); plates(8, 50, -16, 16, 5, 4.2, 1.3); line([[9, -4.6], [47, -3.4]], G[0], 0.5); line([[9, -4.2], [47, -3]], G[4], 0.18);
    vein([[8, 1.6], [19.8, 1.6], [24.4, 3.6], [35.2, 3.6]]); vein([[19.8, 1.6], [19.8, -4]], 0.6); vein([[41, 2.4], [38, 3.6], [35.2, 3.6]], 0.5); cross(27.5, -1.6, 3.4);
    for (let i = 0; i < 36; i++) rust(9 + hash(i, 51 + k) * 37, hash(i, 53) * 18 - 9, 1 + hash(i, 54) * 3, 0.25 + hash(i, 55) * 0.6, 0.35); soot(35, -8, 4, 6, 0.7); soot(19.8, -9, 3.6, 5, 0.7);
  }));
  inField(...FIELD.wear, 380, 279, 240, 745, () => { x.fillStyle = '#d6d8d0'; x.fillRect(-17, -13, 34, 26); plates(-17, 17, -13, 13, 3.8, 4.4, 1.2); for (let i = 0; i < 60; i++) { const a = hash(i, 71) * 32 - 16, b = hash(i, 72) * 24 - 11; if (i % 3) rust(a, b, 1 + hash(i, 73) * 2, 0.24 + hash(i, 74) * 0.5, 0.35); else line([[a, b], [a + 1.1, b - 0.6]], 'rgba(255,255,255,0.8)', 0.12); } });
  for (const [f, a, b] of [['hot', '#1c7a70', 'rgb(50,200,168)'], ['eye', '#5a100a', 'rgb(200,24,8)']]) { const [u, v] = FIELD[f]; x.fillStyle = a; x.fillRect(u - 20, v - 20, 40, 40); g.fillStyle = b; g.fillRect(u - 20, v - 20, 40, 40); }
  return art0 = { map: tex(c), emissiveMap: tex(gc) };
}
/* a crystal feather: a long facetted shard */
const shard = (p, q, w, h) => skin([[p, 0.5], [[0, 1, 2].map(i => p[i] + (q[i] - p[i]) * 0.35), 1], [q, 0.06]].map(([o, k]) => [[-w, 0], [0, h], [w, 0], [0, -h]].map(([a, b]) => [o[0] + a * k, o[1] + b * k, o[2]])), (i, k) => k < 2 ? (k ? CRY : lin(0xa8f6dc)) : CRYD, 0.3);
/* iron claws that hold an orb: `n` of them round (a, y, z), radius r */
const claws = (a, y, z, r, n, c) => Array.from({ length: n }, (_, i) => { const t = (i + 0.5) * 2 * PI / n, P = [[1.36, -0.5], [1.4, 0.2], [1.12, 0.78], [0.66, 1.08]], at = k => [a + sin(t) * P[k][0] * r, y + P[k][1] * r, z + cos(t) * P[k][0] * r];
  return rim(skin(P.map((_, k) => { const [u, v, w] = at(k), m = r * [0.2, 0.2, 0.15, 0.04][k], d = r * 0.1; return [[-m, -d], [m, -d], [m, d], [-m, d]].map(([p, q]) => [u + cos(t) * p + sin(t) * q, v, w - sin(t) * p + cos(t) * q]); }), c, 0.3), 0.18); }).flat();
const socket = (a, y, z, r) => [...rim(cyl(r * 1.5, r * 1.62, 1.6, a, y - r * 0.55, z, S1, 1, 1, 24), 0.28), [new THREE.TorusGeometry(r * 1.2, 0.3, 6, 24).rotateX(PI / 2).translate(a, y - r * 0.55 + 0.85, z), W1, 'hot'], ...Array.from({ length: 12 }, (_, i) => { const t = i * PI / 6; return cyl(0.26, 0.3, 0.5, a + sin(t) * r * 1.42, y - r * 0.55 + 0.95, z + cos(t) * r * 1.42, S4, 1, 1, 6); }), ...claws(a, y, z, r, r > 3 ? 6 : 3, S2)];
/* a turret: a ribbed glass dome on a ring, twin guns that point ahead over the hull */
const turret = (a, y, z, r) => [...rim(cyl(r * 1.15, r * 1.25, 0.9, a, y, z, S1, 1, 1, 20), 0.2), [new THREE.SphereGeometry(r, 16, 7, 0, PI * 2, 0, PI / 2).translate(a, y + 0.4, z), lin(0x24303a)], ...[0, 1].map(i => [new THREE.TorusGeometry(r * 1.01, 0.2, 5, 18, PI).rotateY(i * PI / 2).translate(a, y + 0.4, z), S4]), ...both(s => [...rim(rod(0.5, 0.44, 5, a + s * r * 0.42, y + r * 0.62, z + r + 1.6, GUN, 9), 0.1), rod(0.62, 0.62, 0.9, a + s * r * 0.42, y + r * 0.62, z + r + 4.2, DARK, 9)])];

export function orbKit() {
  const A = ravenKit(), dress = dressWith;
  /* ---------- the hull: round, long, narrowing to the tail; the glazed nose; the great orb on its back */
  const R = [[-31, 2.4, 2.4], [-24, 5.4, 4.6], [-12, 8.6, 6], [2, 9.8, 6.4], [14, 9.2, 6.2], [21, 7.8, 5.4], [24.6, 6.8, 4.8]], body = field(rim(tube(R.slice().reverse().map(([z, w, h]) => [z, w, h]), 0, 0, W1, 20), 0.5), 'body');
  for (const [z, w, h] of [[21, 7.8, 5.4], [13, 9.3, 6.2], [-18.4, 7, 5.3]]) body.push([new THREE.TorusGeometry(1, 0.03, 5, 28).scale(w * 1.01, h * 1.01, 9).translate(0, 0, z), S1]);
  body.push(...socket(0, 7.6, -3, 4.6), ...both(s => [...socket(s * 8.6, 4.6, -14.6, 2.3), ...rim(box(3.4, 3.6, 7, s * 8.4, 2, -14.6, S1), 0.24)]), ...turret(0, 5.9, 8.4, 2.6), ...rim(box(2.4, 1, 7, 0, 5.2, -14.6, S2), 0.18), ...[0, 1, 2].map(i => box(2.6, 0.3, 0.6, 0, 5.8, -16.6 + i * 2, INK)));
  /* the cockpit: panes under a heavy brow, lit red */
  const eyes = merge(both(s => [skin([0, 0.4].map(h => [[0.5, 5.7, 17.2], [5.6, 4.5, 16.2], [5.4, 3.7, 19.6], [0.5, 5, 21.2]].map(([a, y, z]) => [s * a, y + 0.55 + h, z])), W1, 0.3)]));
  body.push(...both(s => [...rim(skin([0, 0.35].map(h => [[0.1, 5.8, 16.4], [6.4, 4.4, 15.2], [6.2, 3.4, 20.4], [0.1, 5, 22]].map(([a, y, z]) => [s * a, y + 0.3 + h, z])), DARK, 0.3), 0.16), bar([s * 2.9, 5.8, 16.6], [s * 2.9, 5, 20.8], 0.4, 0.4, S3), ...rim(bar([s * 0.2, 6, 15.8], [s * 7, 4.4, 14.6], 1.5, 1.2, S2), 0.18)]), box(0.7, 0.9, 5.4, 0, 6, 18.8, S3));
  /* the glass nose in its ribs, a bright instrument behind it, chin guns either side */
  const N = [[24.4, 6.6, 4.7], [27.6, 6, 4.3], [30.6, 4.4, 3.2], [32.6, 2.2, 1.7], [33.4, 0.4, 0.4]];
  body.push(tube(N.map(([z, w, h]) => [z, w, h]).reverse(), 0, -0.2, lin(0x1e3a42), 16), ...[0, 1, 2].map(i => [new THREE.TorusGeometry(1, 0.05, 5, 24).scale(N[i][1] * 1.02, N[i][2] * 1.02, 6).translate(0, -0.2, N[i][0]), S4]));
  for (let i = 0; i < 8; i++) { const t = (i + 0.5) * PI / 4; for (let k = 0; k < 3; k++) { const P = [N[k], N[k + 1]].map(([z, w, h]) => new THREE.Vector3(cos(t) * w * 1.02, sin(t) * h * 1.02 - 0.2, z)); body.push([new THREE.TubeGeometry(new THREE.LineCurve3(...P), 1, 0.22, 5), S4]); } }
  const throat = [[new THREE.SphereGeometry(1, 12, 6, 0, PI * 2, 0, PI / 2).scale(1.5, 0.5, 1.5).translate(0, 3.6, 29.2), W1], [new THREE.CircleGeometry(1.1, 14).translate(0, -0.2, 33.5), W1]];
  /* two iron mandibles hold the nose; they spread as it charges */
  const beak = [1, -1].map(s => dress([...rim(skin([[23.6, 6.9, 1.5, 2.6], [27.4, 7.4, 1.5, 2.4], [31.4, 5.4, 1.1, 1.8], [34, 1.9, 0.3, 0.5]].map(([z, a, w, h]) => [[-w, -h * 0.6], [-w, h * 0.5], [0, h], [w, h * 0.3], [w, -h * 0.6]].map(([p, y]) => [s * (a + p), y, z])), (i, k) => k % 2 ? S2 : S3, 0.35), 0.35), shard([s * 7.6, 2.4, 24], [s * 6.2, 2, 31], 0.6, 0.7), cyl(0.8, 0.9, 1, s * 7.2, 2.2, 24.6, S4, 1, 1, 10)]).translate(-s * BEAK[0], -BEAK[1], -BEAK[2]));

  /* ---------- the tail: a stabiliser on twin booms, great fins, a gunner between them */
  body.push(...both(s => [...rim(tube([[-9, 2.2, 2.4], [-16, 2.2, 2.4], [-27, 1.8, 1.8], [-31, 1.4, 1.4]], s * 14.6, 0.4, (i, k) => k % 3 ? S3 : S2, 12), 0.3), ...rim(fin(s * 21, [[-34, 0], [-34.2, 7.4], [-30.6, 8.4], [-25.6, 3.4], [-25.4, 0]], 0.5, S2), 0.24), box(1.1, 2, 3, s * 21, 5, -31, YEL), shard([s * 21, 7.6, -30.6], [s * 21, 8.6, -35], 0.7, 0.6)]),
    ...rim(skin([[0, 0.96], [0.7, 1], [1.5, 0.97]].map(([y, k]) => [[12, -26.4], [21.4, -27.6], [22, -33], [-22, -33], [-21.4, -27.6], [-12, -26.4]].map(([a, z]) => [a * k, 0.6 + y, -30 + (z + 30) * k])), (i, k) => i === 1 ? S3 : S2, 0.3), 0.32), ...both(s => [box(16, 0.24, 0.4, s * 12, 2.2, -31, INK), ...[7, 11, 15].map(a => box(0.3, 0.24, 5, s * a, 2.2, -30, S1))]),
    ...rim([new THREE.SphereGeometry(2.3, 12, 8).translate(0, 1.4, -32), lin(0x24303a)], 0.2), [new THREE.TorusGeometry(2.34, 0.2, 5, 18).translate(0, 1.4, -32), S4], ...both(s => rod(0.36, 0.36, 3, s * 0.9, 1.6, -34.4, GUN, 8)));

  /* ---------- the wings: a radial engine with a propeller in front, an orb burner behind; steel feathers and crystal ones by turns */
  const engine = (s, a, z0, z1, y, r) => [...rim(tube([[z1, r * 0.86, r * 0.86], [z1 - 0.8, r * 1.06, r * 1.06], [z1 - 4, r * 1.06, r * 1.06], [z1 - 4.4, r * 0.9, r * 0.9], [z0 + 2, r * 0.72, r * 0.72], [z0, r * 0.66, r * 0.66]], s * a, y, (i, k) => i < 1 ? YEL : i < 3 ? (k % 2 ? S3 : S2) : k % 3 ? S2 : S1, 16), 0.32), ...rim(rod(r * 0.8, r * 0.8, 0.5, s * a, y, z1 - 0.1, INK, 16), 0.01), ...Array.from({ length: 9 }, (_, i) => { const t = i * 2 * PI / 9; return box(0.7, 0.7, 0.5, s * a + sin(t) * r * 0.55, y + cos(t) * r * 0.55, z1 + 0.2, S4); }),
    ...[0, 1, 2].map(i => bar([s * (a - 1.5 + i * 1.5), y + r * 1.02, z1 - 4.6], [s * (a - 1.5 + i * 1.5), y + r * 0.8, z1 - 7.2], 0.6, 0.5, BRASS)), [new THREE.TorusGeometry(r * 0.76, 0.42, 6, 18).translate(s * a, y, z0 + 2.4), W1, 'hot'], ...rim(rod(r * 0.78, r * 0.62, 2, s * a, y, z0, DARK, 14), 0.24), [new THREE.CircleGeometry(r * 0.6, 14).rotateY(PI).translate(s * a, y, z0 - 1.05), W1, 'hot']];
  const wing = s => { const at = (a, z, h = 0.9) => [s * a, wingY(a) + h, z], f = s > 0 ? 'wing0' : 'wing1';
    const L = field(rim(skin([[-1.9, 0.95], [-0.9, 1], [0.3, 1], [1, 0.965]].map(([h, k]) => WING.map(([a, z]) => { const X = HINGE + (a - HINGE) * k; return [s * X, wingY(X) + h * (1 - (X - 10) * 0.012), z * k]; })), W1, 0.35), 0.5), f);
    [[14.4, -9.6, -13], [24.2, -7.6, -13.4], [27.6, -9, -15.4], [31, -6.6, -12.6], [38.6, -6, -11.6], [42.6, -3.4, -8.4]].forEach(([a, z, tz], i) => { if (i % 2) L.push(shard(at(a, z + 3.4, 1.3), at(a + 0.6, tz, 1), 1.05, 0.9), ...rim(box(2.6, 0.9, 1.4, s * a, wingY(a) + 1.2, z + 3.2, S1), 0.14)); else L.push(...blade(at(a - 2.2, z + 4, 1.1), at(a + 2.2, z + 4, 1.1), at(a + 0.4, tz + 0.8, 0.8), 0.7, S3)); });
    L.push(shard(at(43.6, -0.6, 1), at(48, -4.4, 1.2), 1, 0.8), ...engine(s, 19.8, -9.6, 12.4, 1.2, 3), ...engine(s, 35.2, -5.6, 10.6, 0.9, 3));
    L.push(...rim(box(3, 1.6, 5, s * 27.6, 0, 6.2, S1), 0.2), ...[-0.75, 0.75].flatMap(d => [...rim(rod(0.55, 0.48, 5.2, s * 27.6 + d, 0, 7.8, GUN, 9), 0.12), rod(0.68, 0.68, 1, s * 27.6 + d, 0, 11.2, DARK, 9)]));
    return dress(L).translate(-s * HINGE, 0, 0); };
  const prop = merge([...rim([new THREE.ConeGeometry(0.95, 2.2, 12).rotateX(PI / 2).translate(0, 0, 0.9), YEL], 0.14), ...[0, 1, 2].flatMap(i => { const g = skin([[0.6, 0.4], [2.6, 0.62], [4.9, 0.34]].map(([y, w]) => [[-w, y, -0.12], [w, y, 0.12], [w, y, 0.2], [-w, y, 0]]), i === 0 ? DARK : DARK, 0.3); g[0].rotateZ(i * 2 * PI / 3); return [g]; })]);
  const mats = { skin: mat({ ...art() }), hit: mat({ map: art().map, color: 0xffe6c4, emissiveMap: null, emissive: 0x8a8272 }) };
  return { ...A, body: dress(body), wings: [1, -1].map(wing), beak, throat: merge(throat), eyes, orbs: [[0, 7.6, -3, 4.6, 0], [8.6, 4.6, -14.6, 2.3, 1], [-8.6, 4.6, -14.6, 2.3, 1]], ORB, prop, props: [[19.8, 1.2, 13], [35.2, 0.9, 11.2]], flames: [[19.8, 1.2, -10.8, 1.5], [35.2, 0.9, -6.8, 1.5]], mats };
}
