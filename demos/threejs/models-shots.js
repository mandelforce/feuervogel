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
   Two more shine and are added to the picture (`light`): tail (a trail, thinning out behind) and jet (a small flame).
   Each: { geo, w, l (the model's width and length, which main.js scales to the shot's), light }.
   They carry a dark outline and no halo: a pale ring round a bullet glares by night (owner: "bullets look weird with shiny outline") */
import * as THREE from 'three';
import { lin, merge, INK, DARK, GUN, STEEL, WHITE, cyl, rod, box, rim, tube, fin } from './models.js';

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

/* the shining ones: a cone from z = 0 back to -1, half a pixel wide, fading along its length */
function fade(n = 8) { const g = new THREE.ConeGeometry(0.5, 1, n, 5, true).rotateX(-PI / 2).translate(0, 0, -0.5), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.fill((1 + p.getZ(i)) ** 1.5, i * 3, i * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }

export function shotKits() {
  const K = (parts, w, l) => ({ geo: merge(parts), w, l, light: false }), L = geo => ({ geo, w: 1, l: 1, light: true });
  return { orb: K(orb(2.5), 5, 5), big: K(orb(3.5, true), 7, 7), shell: K(shell(), 3, 7), flak: K(flak(), 5, 5), rocket: K(rocket(), 3, 8), salvo: K(salvo(), 4, 8), mega: K(mega(), 12, 12), mine: K(mine(), 7, 7), bomb: K(bomb(), 5, 9), mortar: K(mortar(), 5, 6), lamp: K([ball(1, 0, 0, 0, [1, 1, 1], 8)], 2, 2),
    dart: K(dart(), 3, 7), lance: K(lance(), 9, 16), laser: K(laser(), 5, 14), seeker: K(seeker(), 5, 9), bolt: K(bolt(), 2, 14),
    /* the Arc's lightning and the great laser are put together of rods: along z from 0 to 1, one pixel wide */
    strand: K([rod(0.5, 0.5, 1, 0, 0, 0, [1, 1, 1], 6)], 1, 1), column: K([rod(0.5, 0.5, 1, 0, 0, 0, [1, 1, 1], 20)], 1, 1), hoop: K([turned(torus(0.5, 0.06, [1, 1, 1], 24), g => g)], 1, 1),
    glow: L(merge([rod(0.5, 0.5, 1, 0, 0, 0, [1, 1, 1], 12)])), tail: L(fade()), jet: L(fade(10)) };
}
