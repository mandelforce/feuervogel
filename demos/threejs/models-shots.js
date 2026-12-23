/* Three.js demo: everything that is fired (used by main.js), in the sizes of the game's art, nose along +z, middle at the origin.
   Enemy fire
     orb      the common bullet: a deep orange ball, hot on top; `big` the larger one, with a dark band round it
     shell    a brass shell with a red-hot base
     flak     a grey iron ball with four studs and a lit fuse
     rocket   a grey rocket: red nose, four fins
     salvo    the salvo rocket: stouter, with a yellow band
     mega     the great shot: a red iron ball with a burning heart, a bolted hoop round it
     mine     a spiked aerial mine; its lamp is `lamp`
     bomb     the flying bomb: fat, finned, yellow band
     mortar   the mortar's shell, short and round
   The player's
     dart     the Scatter: a cut crystal
     lance    the Lance: a blade of green light in three steps
     laser    the Seekers' bolt from the laser: a pink bar with a white spine
     seeker   the Seekers' missile
     bolt     the Talons' neutral bolt
   To pick up (they lie a little lower than the shots, so none hides a bullet)
     medal    a gold coin with a raised star, turning
     gem      the ace's violet gem
     spark    a small gold star
     S L H A  a weapon: a ball in its colour, held in a steel ring, its letter on top
     nova     the Nova: a violet ball with a bright heart
   Three more shine and are added to the picture (`light`): tail (a trail, thinning out behind) jet (a small flame) and halo (a soft round light, lying flat).
   Each: { geo, w, l (the model's width and length, which main.js scales to the shot's), light }.
   They carry a dark outline and no halo: a pale ring round a bullet glares by night (owner: "bullets look weird with shiny outline") */
import * as THREE from 'three';
import { lin, merge, INK, DARK, GUN, STEEL, WHITE, cyl, rod, box, rim, skin, tube, fin } from './models.js';

const { PI, sin, cos } = Math, ball = (r, x, y, z, c, n = 12) => [new THREE.SphereGeometry(r, n, Math.round(n * 0.7)).translate(x, y, z), c], torus = (R, r, c, n = 20) => [new THREE.TorusGeometry(R, r, 5, n), c];
const HOT = lin(0xfff2a8), AMBER = lin(0xffa02c), ORANGE = lin(0xe2500e), RED = lin(0xd02a1a), BRASS = lin(0xe0a832), IRON = lin(0x767c86), PALE = lin(0xb4b8c0), YEL = lin(0xf0bc34);
const turned = (part, f) => { f(part[0]); return part; };
/* fins round a rocket's tail */
const fins = (P, t, c, o, n = 4) => Array.from({ length: n }, (_, i) => rim(fin(0, P, t, c), o).map(q => turned(q, g => g.rotateZ(PI / 4 + i * 2 * PI / n)))).flat();

function orb(r, big) {
  const P = [...rim(ball(r, 0, 0, 0, ORANGE), 0.75), ball(r * 0.78, 0, r * 0.38, 0, AMBER), ball(r * 0.42, -r * 0.12, r * 0.86, -r * 0.12, HOT, 8)];
  if (big) P.push(turned(torus(r * 1.02, 0.42, lin(0x7a1c0a)), g => g.rotateX(PI / 2)));
  return P;
}
const shell = () => [...rim(tube([[-3.4, 1.2, 1.2], [-2.6, 1.6, 1.6], [0.8, 1.6, 1.6], [2.4, 1.1, 1.1], [3.8, 0.2, 0.2]], 0, 0, (i, k) => i === 0 ? RED : i === 3 ? HOT : k % 5 ? BRASS : YEL, 10), 0.6), turned(torus(1.62, 0.26, lin(0x8a4a12), 12), g => g.translate(0, 0, -1.4))];
const flak = () => [...rim(ball(2.3, 0, 0, 0, IRON), 0.6), ball(1.6, 0, 1, 0, PALE, 10), ...[0, 1, 2, 3].map(i => ball(0.6, sin(i * PI / 2) * 2.2, 0.5, cos(i * PI / 2) * 2.2, DARK, 6)), ball(0.8, 0, 2.2, 0, AMBER, 7)];
const rocket = () => [...rim(tube([[-3.8, 1, 1], [-2.8, 1.4, 1.4], [1.4, 1.4, 1.4], [2.6, 1.2, 1.2], [4.3, 0.15, 0.15]], 0, 0, (i, k) => i > 1 ? RED : k % 5 < 2 ? WHITE : PALE, 10), 0.5), ...fins([[-4, 1], [-4.4, 2.7], [-3.2, 2.7], [-1.4, 1.2]], 0.22, IRON, 0.28)];
const salvo = () => [...rim(tube([[-4, 1.3, 1.3], [-3, 1.8, 1.8], [1, 1.8, 1.8], [2.4, 1.7, 1.7], [4.4, 0.3, 0.3]], 0, 0, (i, k) => i > 1 ? RED : k % 5 < 2 ? WHITE : PALE, 10), 0.55), turned(torus(1.82, 0.36, YEL, 14), g => g.translate(0, 0, 0.5)), ...fins([[-4.2, 1.4], [-4.8, 3.2], [-3.2, 3.2], [-1, 1.6]], 0.26, lin(0xa8281c), 0.3)];
function mega() {
  const P = [...rim(ball(5.8, 0, 0, 0, lin(0xb8241a), 18), 0.9), ball(4.9, 0, 1.5, 0, ORANGE, 18), ball(3.7, 0, 3.1, 0, AMBER, 16), ball(2.2, 0, 4.9, 0, HOT, 12)];
  P.push(turned(torus(5.95, 0.5, lin(0x4a0e0c), 28), g => g.rotateX(PI / 2)));
  for (let i = 0; i < 8; i++) { const a = i * PI / 4; P.push(ball(0.75, sin(a) * 6, 0.4, cos(a) * 6, STEEL, 6)); }
  return P;
}
function mine() {
  const P = [...rim(ball(2.5, 0, 0, 0, lin(0x4c525c)), 0.5), ball(1.7, 0, 1.1, 0, IRON, 10)];
  for (let i = 0; i < 8; i++) { const a = i * PI / 4; P.push(turned([new THREE.CylinderGeometry(0.16, 0.5, 1.7, 6).translate(0, 3, 0), PALE], g => g.rotateX(PI / 2).rotateY(a))); }
  return P;
}
const bomb = () => [...rim(tube([[-3.4, 0.7, 0.7], [-1.6, 1.9, 1.9], [1.4, 2.4, 2.4], [3.2, 1.7, 1.7], [4.4, 0.3, 0.3]], 0, 0, (i, k) => i === 3 ? RED : k % 5 < 2 ? lin(0xa4a88e) : lin(0x6a7060), 12), 0.55), turned(torus(2.36, 0.3, YEL, 16), g => g.translate(0, 0, 0.6)), ...fins([[-3.2, 0.6], [-4.8, 2.9], [-3.4, 2.9], [-1.6, 1.6]], 0.26, IRON, 0.3)];
const mortar = () => [...rim(tube([[-2.6, 0.7, 0.7], [-1.6, 1.9, 1.9], [0.8, 2.3, 2.3], [2.2, 1.4, 1.4], [3, 0.3, 0.3]], 0, 0, (i, k) => i > 2 ? RED : i === 2 ? YEL : k % 5 < 2 ? IRON : lin(0x565c66), 10), 0.5), ...fins([[-2.4, 0.6], [-3.4, 2.2], [-2.4, 2.2], [-1.2, 1.6]], 0.24, IRON, 0.26)];

/* the player's: [darkest .. lightest] of each weapon's own colours, as the game has them */
const CRYS = [0x0c3236, 0x14605c, 0x21988a, 0x4ccfae, 0xa8f6dc].map(lin), LIME = [0x1e3a0a, 0x3e6a10, 0x6aa818, 0xa8e040, 0xeaffb0].map(lin), PINK = [0x4a0a2a, 0xa01a5a, 0xe0408a, 0xff8ac0, 0xfff0f8].map(lin);
const dart = () => rim(tube([[-3.4, 0.4, 0.4], [-1.2, 1.4, 1.2], [1, 1.1, 1], [3.6, 0.1, 0.1]], 0, 0, (i, k) => k % 6 < 3 ? (k % 3 === 1 ? CRYS[4] : CRYS[3]) : CRYS[2], 6, 0.3), 0.45);
/* a flat blade with its point forward; its steps lie on each other, lighter and narrower */
const blade = (w, l, y, h, c, back = -l * 0.42) => tube([[back, w * 0.36, h * 0.5], [back + l * 0.12, w * 0.5, h], [l * 0.3, w * 0.42, h], [l * 0.58, 0.12, 0.2]], 0, y, c, 8, 0.4);
const lance = () => [...rim(blade(8, 16, 0, 0.8, LIME[2]), 0.45), blade(5.6, 14.5, 0.6, 0.8, LIME[3]), blade(2.9, 13, 1.2, 0.8, LIME[4]), blade(1.2, 11, 1.7, 0.6, WHITE)];
const bar = (w, l, y, h, c) => tube([[-l / 2, w * 0.3, h * 0.5], [-l / 2 + 1, w / 2, h], [l / 2 - 1.6, w / 2, h], [l / 2, w * 0.16, h * 0.3]], 0, y, c, 10);
const laser = () => [...rim(bar(4.4, 14, 0, 1.4, PINK[2]), 0.4), bar(2.9, 13.4, 0.7, 1.2, PINK[3]), bar(1.2, 12.6, 1.6, 0.7, WHITE)];
const seeker = () => [...rim(tube([[-4, 1, 1], [-3, 1.5, 1.5], [1.2, 1.5, 1.5], [2.8, 1.1, 1.1], [4.4, 0.2, 0.2]], 0, 0, (i, k) => i > 1 ? PINK[4] : k % 5 < 2 ? PINK[3] : PINK[2], 10), 0.45), ...fins([[-4, 1], [-4.6, 2.6], [-3.2, 2.6], [-1.2, 1.3]], 0.24, PINK[1], 0.24)];
const bolt = () => [...rim(bar(1.6, 13, 0, 0.9, PALE), 0.4), bar(0.8, 12.4, 0.6, 0.6, WHITE)];

/* what is picked up */
const GOLD = [0x946a10, 0xd0a020, 0xf4d050, 0xfff0a0].map(lin), VIOLET = [0x34226a, 0x563aa4, 0x8466dc, 0xbba4ff, 0xe8dcff].map(lin), ARC = [0x0a1a52, 0x14389c, 0x2a64e8, 0x64a8ff, 0xd4ecff].map(lin);
/* a flat star, its points between two radii, lying */
const star = (R, r, n, y, h, c) => skin([[y, 1], [y + h, 0.72]].map(([q, k]) => Array.from({ length: n * 2 }, (_, i) => { const a = i * PI / n + PI, d = (i % 2 ? r : R) * k; return [sin(a) * d, q, cos(a) * d]; })), c, 0.3);
const medal = () => [...rim(cyl(4.6, 4.6, 1.3, 0, 0, 0, GOLD[1], 1, 1, 22), 0.55), ...[1, -1].flatMap(s => [turned(torus(4.1, 0.45, GOLD[3], 22), g => g.rotateX(PI / 2).translate(0, s * 0.7, 0)), turned(star(3.1, 1.35, 5, 0.6, 0.6, GOLD[3]), g => s < 0 && g.rotateZ(PI))])];
const cut = (r, h, n, f) => skin([[-h, 0.04], [0, 1], [h * 0.55, 0.62]].map(([y, k]) => Array.from({ length: n }, (_, i) => { const a = i * 2 * PI / n; return [sin(a) * r * k, y, cos(a) * r * k]; })), f, 0.2);
const gem = () => rim(cut(5.6, 4.6, 8, (i, k) => i ? (k % 2 ? VIOLET[4] : VIOLET[3]) : VIOLET[2]), 0.5);
const spark = () => rim(star(2.6, 1.1, 4, -0.5, 1.2, GOLD[2]), 0.45);
const LETTERS = { S: ['.###', '#...', '.##.', '...#', '###.'], L: ['#...', '#...', '#...', '#...', '####'], H: ['#..#', '#..#', '####', '#..#', '#..#'], A: ['.##.', '#..#', '####', '#..#', '#..#'] };
function weapon(k, C) {
  const P = [...rim([new THREE.SphereGeometry(7, 24, 14).scale(1, 0.62, 1), C[2]], 0.5), [new THREE.SphereGeometry(6.2, 24, 12, 0, 2 * PI, 0, PI * 0.36).scale(1, 0.62, 1).translate(0, 0.85, 0), C[3]], turned(torus(7.5, 0.7, STEEL, 28), g => g.rotateX(PI / 2)), turned(torus(7.5, 0.3, C[4], 28), g => g.rotateX(PI / 2).translate(0, 0.62, 0))];
  for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; P.push(...rim(ball(1.1, sin(a) * 7.5, 0.2, cos(a) * 7.5, STEEL, 8), 0.2)); }
  LETTERS[k].forEach((row, j) => [...row].forEach((q, i) => { if (q === '#') { const x = (i - 1.5) * 1.55, z = (j - 2) * 1.55; P.push([new THREE.BoxGeometry(1.56, 1.1, 1.56).translate(x, 5.2, z), WHITE], [new THREE.BoxGeometry(2.7, 0.6, 2.7).translate(x, 4.75, z), INK]); } }));
  return P;
}
const nova = () => [...rim([new THREE.SphereGeometry(7.4, 24, 14).scale(1, 0.62, 1), VIOLET[1]], 0.5), [new THREE.SphereGeometry(6.4, 24, 12, 0, 2 * PI, 0, PI * 0.36).scale(1, 0.62, 1).translate(0, 0.9, 0), VIOLET[2]], ball(1.7, 0, 4.3, 0, VIOLET[4], 10), ...[0, 1, 2].map(i => { const a = i * 2 * PI / 3; return turned([new THREE.TorusGeometry(7.5, 0.7, 6, 10, 0.9), STEEL], g => g.rotateX(PI / 2).rotateY(a)); })];

/* the shining ones: a cone from z = 0 back to -1, half a pixel wide, fading along its length */
function fade(n = 8) { const g = new THREE.ConeGeometry(0.5, 1, n, 5, true).rotateX(-PI / 2).translate(0, 0, -0.5), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.fill((1 + p.getZ(i)) ** 1.5, i * 3, i * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }
function disc() { const g = new THREE.RingGeometry(0.001, 0.5, 28, 6).rotateX(-PI / 2), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.fill(Math.max(0, 1 - 2 * Math.hypot(p.getX(i), p.getZ(i))) ** 2, i * 3, i * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }

export function shotKits() {
  const K = (parts, w, l) => ({ geo: merge(parts), w, l, light: false }), L = geo => ({ geo, w: 1, l: 1, light: true });
  return { orb: K(orb(2.5), 5, 5), big: K(orb(3.5, true), 7, 7), shell: K(shell(), 3, 7), flak: K(flak(), 5, 5), rocket: K(rocket(), 3, 8), salvo: K(salvo(), 4, 8), mega: K(mega(), 12, 12), mine: K(mine(), 7, 7), bomb: K(bomb(), 5, 9), mortar: K(mortar(), 5, 6), lamp: K([ball(1, 0, 0, 0, [1, 1, 1], 20)], 2, 2),
    dart: K(dart(), 3, 7), lance: K(lance(), 9, 16), laser: K(laser(), 5, 14), seeker: K(seeker(), 5, 9), bolt: K(bolt(), 2, 14),
    medal: K(medal(), 9.2, 9.2), gem: K(gem(), 11, 11), spark: K(spark(), 5, 5), S: K(weapon('S', CRYS), 16, 16), L: K(weapon('L', LIME), 16, 16), H: K(weapon('H', PINK), 16, 16), A: K(weapon('A', ARC), 16, 16), nova: K(nova(), 16, 16),
    /* flare: a column's narrow root, from a point to one pixel wide */
    flare: K([rod(0.06, 0.5, 1, 0, 0, 0, [1, 1, 1], 20)], 1, 1),
    /* the Arc's lightning and the great laser are put together of rods: along z from 0 to 1, one pixel wide */
    strand: K([rod(0.5, 0.5, 1, 0, 0, 0, [1, 1, 1], 6)], 1, 1), column: K([rod(0.5, 0.5, 1, 0, 0, 0, [1, 1, 1], 20)], 1, 1), hoop: K([turned(torus(0.5, 0.06, [1, 1, 1], 24), g => g)], 1, 1),
    glow: L(merge([rod(0.5, 0.5, 1, 0, 0, 0, [1, 1, 1], 12)])), tail: L(fade()), jet: L(fade(10)), halo: L(disc()) };
}
