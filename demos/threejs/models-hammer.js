/* Three.js demo: level 3's boss, the Night Hammer (used by main.js), its gun towards +z: a supergun on two railway tracks, in the Feuervogel 3D style, from the parts of
   models.js. The barrel is the shaft of a hammer, its muzzle brake the head. It keeps the game's outline (82 wide, 140 behind its middle to 76 before it), its guns'
   places and the core's (the fight is the game's own).
     hammerKit(): { hull (the armoured carriage), sup (what stands on it, the frame behind, the bogies), wheel, wheels [[x, y, z]], coil (a ring round the barrel), coils [[along, how wide]],
       mats { hull, gun, sup, hit (a part just hit) }, at(k): a gun's height, axis: how high the barrel lies over its turntable, len }
     hammerGun(k): lying along +x, for a mount: 'core' (the cradle; slide: the barrel, which recoils in it), 'main' (four barrels), 'aa', 'light' (a searchlight; lens: its glass)
   Nothing touches: the small guns turn all the way round under the great barrel, which swings 0.6 to either side over them (tests/threejs-hammer.mjs turns them).
   Carriage and barrel wear a painted skin (art): night camouflage, plates, the barrel's name and rings; the rest worn plating over the parts' own colours. It fights by night: its paint
   gives back a little moonlight of its own (moonlit), so that it can be read; the second picture is what glows (dim red). */
import * as THREE from 'three';
import { lin, merge, INK, DARK, GUN, STEEL, box, cyl, rod, axle, rim, skin, facet, shell, paint, both, hash, stout } from './models.js';
import { brushes, tex } from './models-leviathan.js';

const { PI, sin, cos, max, min, abs, atan2, hypot } = Math, clamp = (v, a, b) => max(a, min(b, v)), W1 = [1, 1, 1];
const G1 = lin(0x5d6a45), G2 = lin(0x78865a), G3 = lin(0x3d4731), G4 = lin(0x262c22), B1 = lin(0x5c6b79), B2 = lin(0x8293a1), B3 = lin(0x3f4b57), B4 = lin(0x272e37), IRON = lin(0x4b4c52), RUST = lin(0x5f3e2c), BONE = lin(0xb6b2a2), RED = lin(0x9a3024), BRASS = lin(0x8d7440);
const DK = 11.2, Y = 14.8, PZ = -15; /* (the deck; the barrel's height over it; the core's place) */

/* ---------- the skin: the carriage from above and its side, the barrel unrolled, worn plating, swatches that glow */
const AW = 1024, AH = 1024, S = 6, GS = 9, FIELD = { deck: [228, 288], gun: [600, 622], side: [288, 660], wear: [880, 512], hot: [1012, 1012], lamp: [988, 1012] };
let skinArt = null;
function art() {
  if (skinArt) return skinArt;
  const { c, x, gc, g, poly, line, inField, plates, rust, soot } = brushes(AW, AH), BASE = '#56623f', DEEP = '#252c22', BLUE = '#4c5d6d', PALE = '#8a9669', BLACK = '#171b1a';
  /* splinters: hard-edged shards, as the game's own night camouflage */
  const shard = (a, b, l, w, t, col) => poly([[-l, -w * 0.3], [-l * 0.2, -w], [l, -w * 0.15], [l * 0.35, w], [-l * 0.7, w * 0.6]].map(([p, q]) => [a + p * cos(t) - q * sin(t), b + p * sin(t) + q * cos(t)]), col);
  const camo = (w, z0, z1, n, sd, k = 1) => { for (let i = 0; i < n; i++) shard((hash(i, sd) - 0.5) * 2 * w, z0 + hash(i, sd + 1) * (z1 - z0), (9 + hash(i, sd + 2) * 9) * k, (3 + hash(i, sd + 3) * 4) * k, 0.9 + (hash(i, sd + 4) - 0.5) * 0.9 + (i % 3 ? 0 : 1.4), [DEEP, BLUE, BLACK, DEEP, PALE][i % 5]); };
  inField(...FIELD.deck, S, 456, 576, 0, 0, () => {
    x.fillStyle = BASE; x.fillRect(-38, -48, 76, 96); camo(38, -48, 48, 34, 7); plates(-38, 38, -48, 48, 6.3, 8.4, 1.4);
    /* the turntable's place, the race before it, the small guns' rings */
    for (const [a, b, r] of [[0, PZ, 17.6], [-28, 22, 9], [28, 22, 9], [-28, -28, 6.6], [28, -28, 6.6]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fillStyle = 'rgba(12,15,17,0.72)'; x.fill(); x.strokeStyle = '#9aa88c'; x.lineWidth = 0.35; x.stroke(); for (let i = 0; i < r * 2.4; i++) { const t = i * PI / r / 1.2; line([[a + sin(t) * (r - 1.2), b + cos(t) * (r - 1.2)], [a + sin(t) * (r - 0.4), b + cos(t) * (r - 0.4)]], 'rgba(200,210,190,0.6)', 0.28); } }
    /* powder burns under the muzzles, rust, wear */
    soot(0, 40, 24, 10, 0.75); soot(-28, 39, 8, 9, 0.5); soot(28, 39, 8, 9, 0.5); for (let i = 0; i < 34; i++) rust(hash(i, 1) * 70 - 35, hash(i, 2) * 88 - 38, 2 + hash(i, 3) * 6, 0.4 + hash(i, 4) * 1.2, 0.3 + hash(i, 5) * 0.35);
    /* warning bands at the front edge, a crescent moon behind a hammer on either flank */
    for (let i = -17; i < 17; i++) poly([[i * 2.2, 43.2], [i * 2.2 + 1.1, 43.2], [i * 2.2 + 2.4, 45.6], [i * 2.2 + 1.3, 45.6]], 'rgba(198,192,170,0.75)');
    for (const s of [1, -1]) { x.save(); x.translate(s * 28.6, -4); x.globalAlpha = 0.9; x.fillStyle = '#d3d2c4'; x.beginPath(); x.arc(0, 0, 4.6, 0.75, 2 * PI - 0.75); x.arc(2.4, 0, 3.5, 2 * PI - 1.15, 1.15, true); x.closePath(); x.fill(); x.fillRect(-0.4, -2.8, 0.9, 6.2); x.fillRect(-1.6, -3.8, 3.6, 2); x.restore(); }
    for (const s of [1, -1]) { line([[s * 18.6, -34], [s * 18.6, 6], [s * 13, 14], [s * 13, 34]], '#0c0d0f', 1.3); line([[s * 18.6, -34], [s * 18.6, 6], [s * 13, 14], [s * 13, 34]], '#571610', 0.6); line([[s * 18.6, -34], [s * 18.6, 6], [s * 13, 14], [s * 13, 34]], 'rgba(255,30,10,0.75)', 0.6, g); } /* (its power lines) */
  });
  inField(...FIELD.side, S, 576, 156, 0, 580, () => { x.fillStyle = '#46513a'; x.fillRect(-48, -14, 96, 28); for (let i = 0; i < 12; i++) shard(i * 8 - 44, 0, 8, 5, 1.1, [DEEP, BLUE, BLACK, PALE][i % 4]); plates(-48, 48, -14, 14, 8, 4.4, 1.2); for (let i = 0; i < 40; i++) rust(hash(i, 41) * 94 - 47, hash(i, 42) * 14 - 2, 2 + hash(i, 43) * 4, 0.4 + hash(i, 44), 0.55); });
  /* the barrel: across, its way round (0: the top); along, from the breech (-24) to the muzzle (62) */
  inField(...FIELD.gun, GS, 280, 800, 460, 0, () => {
    x.fillStyle = '#7d8a94'; x.fillRect(-16, -26, 32, 90); for (let i = 0; i < 26; i++) shard((hash(i, 60) - 0.5) * 32, -24 + hash(i, 61) * 86, 7, 2.6, 0.9 + (i % 2) * 1.3, ['#3a454f', '#5a6872', '#2a3038', '#98a4ac'][i % 4]); plates(-16, 16, -26, 64, 4, 7, 1.1);
    for (let z = 13; z < 50; z += 5) { x.fillStyle = 'rgba(14,16,20,0.75)'; x.fillRect(-16, z - 0.35, 32, 0.7); }
    /* what it has shot down: white rings behind the muzzle; its name along the top, painted by its crew */
    x.fillStyle = '#d8d6ca'; for (const [z, h] of [[-3.4, 0.7], [-2.1, 0.7], [-0.8, 0.7], [0.5, 0.7]]) x.fillRect(-16, z, 32, h); x.fillStyle = '#8e2a1e'; x.fillRect(-16, 2, 32, 1.3);
    x.fillStyle = '#23282e'; x.fillRect(-5.7, -21.4, 11.4, 15.8); x.save(); x.translate(0, -13.5); /* (the picture's up is towards the muzzle, so this reads upright on the screen) */ x.fillStyle = '#e4e1d3'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 2.8px Impact, "Arial Black", sans-serif'; x.fillText('NACHT', 0, -1.8, 10.4); x.fillText('HAMMER', 0, 1.6, 10.4); x.restore();
    soot(0, 60, 18, 12, 0.8); for (let i = 0; i < 26; i++) rust(hash(i, 71) * 30 - 15, hash(i, 72) * 84 - 20, 1.5 + hash(i, 73) * 4, 0.3 + hash(i, 74) * 0.7, 0.45);
  });
  inField(...FIELD.wear, S, 270, 980, 745, 0, () => { x.fillStyle = '#d9dadb'; x.fillRect(-23, -88, 46, 176); plates(-23, 23, -88, 88, 4.6, 6.4, 1.2); for (let i = 0; i < 120; i++) { const a = hash(i, 21) * 44 - 22, b = hash(i, 22) * 170 - 84; if (i % 3) rust(a, b, 1.5 + hash(i, 23) * 5, 0.3 + hash(i, 24) * 0.9, 0.42); else line([[a, b], [a + hash(i, 25) * 2.4 - 1.2, b - hash(i, 26) * 1.6]], 'rgba(255,255,255,0.8)', 0.15); } for (let i = 0; i < 18; i++) soot(hash(i, 31) * 44 - 22, hash(i, 32) * 170 - 85, 3 + hash(i, 33) * 5, 3 + hash(i, 34) * 6, 0.24); });
  for (const [f, a, b] of [['hot', '#7a160c', 'rgb(255,34,10)'], ['lamp', '#c9a868', 'rgb(255,178,84)']]) { const [u, v] = FIELD[f]; x.fillStyle = a; x.fillRect(u - 12, v - 12, 24, 24); g.fillStyle = b; g.fillRect(u - 12, v - 12, 24, 24); }
  return skinArt = { map: tex(c), emissiveMap: tex(gc) };
}
/* the moonlight in its paint: a little of its own colour given back, cool; how much: moon.value (main.js: by night only) */
export const moon = { value: 0 };
const moonlit = m => { m.onBeforeCompile = s => { s.uniforms.uMoon = moon; s.fragmentShader = 'uniform float uMoon;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(.4, .45, .54) * uMoon;'); }; m.customProgramCacheKey = () => 'moonlit'; return m; };
const skinMat = (k, o) => moonlit(paint({ ...art(), emissive: 0xffffff, emissiveIntensity: k, ...o, roughness: 0.7, metalness: 0.2 }));
/* parts [geometry, colour, field] as one geometry with its places in the picture (field: 'hull', 'gun', 'hot' or 'lamp'; none: the worn plating) */
function dress(parts) {
  const uv = [], put = ([u, v]) => uv.push(u / AW, 1 - v / AH), on = ([u, v], k, a, b) => put([u + a * k, v - b * k]);
  parts = parts.map(([g, c, f], n) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position.array; g.computeBoundingBox(); const m = g.boundingBox.getCenter(new THREE.Vector3()), jx = (hash(n, 1) - 0.5) * 12, jz = (hash(n, 2) - 0.5) * 60;
    for (let i = 0; i < p.length; i += 9) { const a = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]], b = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]], nx = abs(a[1] * b[2] - a[2] * b[1]), ny = abs(a[2] * b[0] - a[0] * b[2]), nz = abs(a[0] * b[1] - a[1] * b[0]), up = ny >= max(nx, nz), t0 = atan2((p[i] + p[i + 3] + p[i + 6]) / 3, (p[i + 1] + p[i + 4] + p[i + 7]) / 3 - Y);
      for (let v = i; v < i + 9; v += 3) { const X = p[v], H = p[v + 1], Z = p[v + 2];
        if (f === 'hull') { if (up) on(FIELD.deck, S, clamp(X, -37, 37), clamp(Z, -47, 47)); else on(FIELD.side, S, clamp(nx > nz ? Z : X, -47, 47), clamp(H - 6, -12, 12)); }
        else if (f === 'gun') { const t = atan2(X, H - Y), d = atan2(sin(t - t0), cos(t - t0)); on(FIELD.gun, GS, clamp((t0 + d) * 4.8, -15.3, 15.3), clamp(Z, -25, 63)); }
        else if (f) put(FIELD[f]);
        else { const [q, r] = up ? [X - m.x, Z - m.z] : nx > nz ? [H - m.y, Z - m.z] : [X - m.x, H - m.y]; on(FIELD.wear, S, clamp(q + jx, -22, 22), clamp(r + jz, -86, 86)); } } }
    return [g, c]; });
  const geo = merge(parts); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return geo;
}
const field = (L, f) => { L[0][0].deleteAttribute('color'); L[0] = [L[0][0], W1, f]; return L; };
const lit = (w, h, l, x, y, z, f = 'hot') => [new THREE.BoxGeometry(w, h, l).translate(x, y, z), W1, f];
/* a girder from a to b, in plan: [x, z], at height y */
const beam = (a, b, y, w, h, c) => rim(box(w, h, hypot(b[0] - a[0], b[1] - a[1]), (a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, c, atan2(b[0] - a[0], b[1] - a[1])), 0.2);

/* ---------- the carriage */
export function hammerKit() {
  const hull = field(rim(shell(facet(36, -44, 46, 9, 9), 5.2, [[0, 0.93], [1.6, 0.995], [4.9, 1], [6, 0.955]], W1), 0.7), 'hull'), sup = [], add = (...L) => sup.push(...L);
  /* the bogies: two rows of wheels a track, under plated frames; axle boxes and springs outside */
  const wheels = []; for (const s of [1, -1]) for (const o of [3.9, -3.9]) for (let i = 0; i < 25; i++) { const z = -132 + i * 8.5; if (abs(z + 105) > 3) wheels.push([s * 19 + o, 3.2, z]); }
  add(...both(s => [[-122, 26], [-85, 66], [60, 27]].flatMap(([z, l]) => [...rim(box(6.2, 3.4, l, s * 19, 4.6, z, B4), 0.3), ...[1, -1].flatMap(q => [...rim(box(0.9, 2.2, l - 1, s * 19 + q * 5, 5.6, z, B3), 0.2), ...Array.from({ length: Math.floor(l / 8.5) }, (_, i) => box(1.1, 1.7, 2.2, s * 19 + q * 5.2, 3.9, z - l / 2 + 5 + i * 8.5, i % 3 ? IRON : RUST))])])));

  /* before the carriage: a platform like a brow, two slits of red under it, a blade for either track */
  add(...rim(shell(facet(21.6, 45, 72, 4, 7), 5.6, [[0, 0.95], [1, 1], [3.4, 1], [4.2, 0.95]], (i, k) => i > 1 ? (k % 5 === 2 ? B1 : B3) : i ? B3 : B4), 0.5));
  add(...rim(shell([[13, 60], [19.6, 65], [17, 69.4], [6, 71.4], [-6, 71.4], [-17, 69.4], [-19.6, 65], [-13, 60]], 9.6, [[0, 1], [1.8, 0.95], [2.9, 0.8]], (i, k) => i ? B1 : k % 2 ? B2 : B3, 1), 0.35));
  add(...both(s => [lit(7.4, 1, 0.5, s * 10.6, 8.9, 71.9).map((q, i) => i ? q : q.rotateY(0)), ...rim(cyl(1.7, 1.9, 1.4, s * 17.2, 10.4, 52.4, B1, 1, 1, 12), 0.2), ...rim(cyl(1.7, 1.9, 1.4, s * 17.2, 10.4, 57, B1, 1, 1, 12), 0.2), box(1, 0.8, 7, s * 17.2, 11.3, 54.7, IRON),
    ...rim(skin([[-6.6, 73.4], [-2.2, 76.2], [2.2, 76.2], [6.6, 73.4]].map(([a, z]) => [[0.7, z], [1, z + 0.4], [5, z - 1.6], [6.6, z - 1.5], [6.6, z - 2.6], [0.7, z - 1.4]].map(([h, q]) => [s * 19 + a, h, q])), (i, k) => k === 1 ? (i === 1 ? STEEL : B2) : k === 0 ? STEEL : B4, 0.3), 0.3),
    ...rim(box(2.2, 2.2, 3, s * 19, 5.4, 73, IRON), 0.2), ...rim(axle(1.6, 1, s * 5.6, 7.4, 73.2, IRON, 12).map((q, i) => i ? q : new THREE.CylinderGeometry(1.7, 1.7, 1.6, 12).rotateX(PI / 2).translate(s * 5.6, 7, 73)), 0.2)]));
  for (let i = -2; i < 3; i++) add(box(5.2, 0.3, 1, i * 5.6, 9.95, 48.6, i % 2 ? BONE : DARK));
  add(...rim(box(12, 1.2, 6, 0, 10.2, 54.4, B1), 0.22), ...[-3.6, 0, 3.6].map(x => box(0.6, 0.5, 5, x, 10.9, 54.4, B4)));

  /* on the deck: the race the barrel's foot runs on, the turntable's ring, lockers, louvres, spare wheels, slits in the skirts */
  add([new THREE.TorusGeometry(26, 0.75, 6, 26, 1.5).rotateX(PI / 2).rotateY(-PI / 2 + 0.75).translate(0, DK + 0.1, PZ), STEEL]);
  add(...rim(cyl(16.6, 17.4, 1.5, 0, DK + 0.5, PZ, B3, 1, 1, 28), 0.35));
  add(...both(s => [...[-13.4, -6.4, 0.6].flatMap((z, i) => i === 1 ? [] : [...rim(box(4.4, 2.4, 5.4, s * 33, DK + 0.6, z, i ? G3 : B3), 0.25), box(4.6, 0.3, 0.6, s * 33, DK + 1.9, z, G4)]),
    ...rim(box(9, 1.1, 10, s * 7, DK + 0.3, 36.6, G3), 0.25), ...[0, 1, 2, 3, 4].map(i => box(7.8, 0.9, 1, s * 7, DK + 1, 32.8 + i * 1.95, i % 2 ? B3 : IRON, 0, 0.5)), lit(7.4, 0.3, 8.6, s * 7, DK + 0.75, 36.6),
    ...rim(cyl(9.2, 10, 1.2, s * 28, DK + 0.3, 22, G3, 1, 1, 18), 0.3), ...rim(cyl(6.6, 7.2, 0.8, s * 28, DK + 0.2, -28, G3, 1, 1, 14), 0.25), ...[-22, -12, -2, 8, 30].flatMap(z => [...rim(box(1.1, 3.4, 6.6, s * 35.7, 8.4, z, z === -2 ? B1 : G1), 0.2), lit(0.4, 0.6, 3, s * 36.5, 8.9, z)]),
    ...rim(axle(3.1, 1.6, s * 20.4, DK + 0.4, -39, IRON, 14).map((q, i) => i ? q : new THREE.CylinderGeometry(3.1, 3.1, 1.3, 14).translate(s * 20.4, DK + 0.5, -39)), 0.22), cyl(1.2, 1.2, 0.3, s * 20.4, DK + 1.3, -39, DARK, 1, 1, 8)]));

  /* behind it the searchlights' house: a control room between them, its window lit, the masts */
  add(...rim(shell(facet(21, -73, -45, 4), 5, [[0, 0.96], [1, 1], [6, 1], [7.4, 0.94]], (i, k) => i > 1 ? (k % 4 === 1 ? B1 : B3) : k % 5 === 2 ? RUST : B3), 0.5));
  add(...rim(shell(facet(8.6, -69, -47, 2.6), 12.2, [[0, 1], [3.4, 0.97], [5.6, 0.8]], (i, k) => i ? B2 : k % 3 === 1 ? G3 : B1, 1.4), 0.4), ...[-4.6, 0, 4.6].map(x => lit(3, 1, 0.6, x, 14.6, -47.1, 'lamp')), box(15, 0.5, 1.6, 0, 15.7, -47.2, B4), ...rim(cyl(2.2, 2.5, 1, -3, 18, -60, B1, 1, 1, 12), 0.2), ...rim(box(3, 0.6, 3, 3.4, 17.9, -61, B3), 0.2),
    ...both(s => [...rim(cyl(5.2, 6.2, 4.6, s * 20, 14, -62, B3, 1, 1, 14), 0.3), ...rim(cyl(5.8, 5.8, 0.8, s * 20, 16.5, -62, B1, 1, 1, 14), 0.22), ...[0, 1, 2, 3, 4, 5].map(i => box(0.7, 3.4, 1.2, s * 20 + sin(i * PI / 3) * 6, 13.6, -62 + cos(i * PI / 3) * 6, IRON, i * PI / 3)), cyl(0.14, 0.24, 9, s * 7, 21, -66, DARK, 1, 1, 5)]));

  /* the frame behind: two great girders with a lattice, cross beams, down the middle the shells' way: rollers, two of them waiting, a crane over it */
  add(...both(s => [...rim(box(5.4, 1.6, 72, s * 29.6, 13, -79, B1), 0.35), ...rim(box(4.4, 1.6, 72, s * 29.6, 6, -79, B3), 0.3), ...Array.from({ length: 9 }, (_, i) => [box(1, 7.4, 1.2, s * 31.6, 9.4, -112 + i * 8.4, B3), box(0.9, 0.9, 9.6, s * 31.7, 9.4, -107.8 + i * 8.4, i % 3 === 1 ? RUST : B1, 0, i % 2 ? 0.72 : -0.72)]).flat(), ...Array.from({ length: 9 }, (_, i) => box(5.5, 0.3, 0.5, s * 29.6, 13.9, -112 + i * 8.4, B4)),
    ...[-108, -96, -80].flatMap(z => rim(box(3, 2, 4.6, s * 25.6, 13, z, B2), 0.2)), box(0.3, 2.2, 66, s * 32.4, 15.4, -79, B2), ...Array.from({ length: 6 }, (_, i) => box(0.35, 2.4, 0.35, s * 32.4, 14.6, -110 + i * 12.6, B3))]),
    ...[-94, -76].flatMap(z => [...rim(box(54, 2, 3.2, 0, 11, z, B1), 0.3), box(52, 0.3, 0.7, 0, 12.1, z, B4)]), ...beam([-27, -94], [-6, -77], 10, 1.5, 1.4, B3), ...beam([27, -94], [6, -77], 10, 1.5, 1.4, B3));
  add(...rim(box(11.4, 1.6, 35, 0, 11.6, -91, B4), 0.3), ...both(s => rim(box(1.2, 2.6, 35, s * 5.6, 12.6, -91, B1), 0.22)), ...Array.from({ length: 14 }, (_, i) => axle(0.7, 9.6, 0, 12.6, -106.6 + i * 2.4, i % 4 ? STEEL : IRON, 8)));
  const shellAt = (z, c) => [...rim(rod(3.1, 3.1, 8.6, 0, 16, z, c, 14), 0.25), ...rim([new THREE.CylinderGeometry(0.5, 3.1, 6, 14).rotateX(PI / 2).translate(0, 16, z + 11.6), RED], 0.25), rod(3.25, 3.25, 0.9, 0, 16, z + 1, BRASS, 14), rod(3.25, 3.25, 0.7, 0, 16, z + 7, BRASS, 14)];
  add(...shellAt(-107, B2), ...shellAt(-90.6, B2)); /* (a shell from z: 14.6 long) */
  add(...both(s => rim(box(1.6, 9, 1.8, s * 8.6, 16.4, -84, G3), 0.22)), ...rim(box(19, 1.6, 2.4, 0, 21.4, -84, G1), 0.25), ...rim(box(4.4, 1.8, 3.4, 0, 22, -84, B1), 0.2));

  /* last, the shells' wagon: eight of them standing in it, their noses up, plates round it */
  add(...rim(shell(facet(20.6, -137, -108, 3), 5, [[0, 0.96], [1, 1], [6.4, 1], [7, 0.97]], (i, k) => i > 1 ? G4 : k % 4 === 1 ? G1 : G3), 0.5));
  add(...both(s => rim(box(2, 5, 27, s * 19.2, 13, -122.5, G1), 0.3)), ...[-136, -109].flatMap((z, i) => rim(box(40, 5, 1.8, 0, 13, z, i ? G3 : G2), 0.3)), box(36, 0.4, 1, 0, 13, -122.5, B3),
    ...[-13.2, -4.4, 4.4, 13.2].flatMap((x, i) => [-129.2, -115.8].flatMap((z, j) => [...rim(cyl(3.5, 3.5, 5, x, 13.4, z, (i + j) % 3 ? B2 : B1, 1, 1, 14), 0.25), cyl(3.62, 3.62, 0.8, x, 14.6, z, BRASS, 1, 1, 14), ...rim(cyl(0.7, 3.4, 4.6, x, 18.1, z, (i * 3 + j) % 5 === 4 ? BONE : RED, 1, 1, 14), 0.25)])),
    ...both(s => [...rim(cyl(1.8, 2, 1.2, s * 14, 16, -136, B2, 1, 1, 10), 0.18), lit(1.6, 0.8, 0.4, s * 17, 10, -137.4)]));

  /* a wheel (instanced), a ring of the barrel (instanced, its colour set by main.js) */
  const W = [axle(3.1, 1.5, 0, 0, 0, IRON, 14), axle(2.3, 1.7, 0, 0, 0, B4, 14), axle(0.8, 2.1, 0, 0, 0, STEEL, 8), ...[0, 1, 2].map(i => [new THREE.BoxGeometry(1.8, 0.7, 4.8).rotateX(i * PI / 3), B1])];
  const mats = { hull: skinMat(0.5), gun: skinMat(0.4), sup: skinMat(0.9), hit: moonlit(skinMat(1, { color: 0xffe6c4, emissiveMap: null, emissive: 0x6a5f50 })) };
  return { hull: dress(hull), sup: dress(sup), wheel: dress(W), wheels, coil: new THREE.TorusGeometry(1, 0.17, 6, 20).rotateY(PI / 2), coils: [16.6, 21.6, 26.6, 31.6, 36.6, 41.6, 46.6].map((z, i) => [z, 4.5 - i * 0.07]), mats,
    at: k => k === 'core' ? DK + 1.2 : k === 'light' ? 16.9 : k === 'main' ? DK + 0.8 : DK + 0.5, axis: Y, len: 216 };
}

/* ---------- its guns, built along +z, handed over lying along +x: { geo, tips [[along, up, across]], stub } */
export function hammerGun(kind) {
  let L, slide = null, lens = null, tips;
  if (kind === 'core') {
    /* the cradle: a turntable, two cheeks that hold the barrel, the foot that rides the race before it, a shield round the breech */
    L = [...rim(cyl(15, 15.6, 1.4, 0, 0.6, 0, B1, 1, 1, 26), 0.35), ...[-1, 1].flatMap(q => Array.from({ length: 5 }, (_, i) => box(8, 0.35, 0.8, q * 8, 1.4, -8 + i * 4, B3))),
      ...both(s => [...rim(skin([5.9, 8.4].map(x => [[-11, 1], [-6, 12], [-2.6, Y + 2.6], [2.6, Y + 2.6], [6, 11], [12.4, 1]].map(([z, h]) => [s * x, h, z])), (i, k) => k === 2 ? B2 : k % 2 ? G1 : G3, 0.3), 0.35), ...rim(axle(2.5, 1.4, s * 9, Y - 0.4, 0, B2, 14), 0.22), axle(1.2, 1.8, s * 9.2, Y - 0.4, 0, IRON, 10),
        ...rim(box(2.6, 4.4, 5.6, s * 10.6, 3, -3, B3), 0.22), lit(0.3, 0.7, 3.4, s * 12, 3.8, -3), ...rim(axle(1.4, 3, s * 10.6, 3, 5, G2, 10), 0.2),
        ...rim(skin([[3.6, 23.6, 1.2], [5.2, 27.6, 1.2]].map(([w, z]) => [[s * w - 0.9, z - 1.4], [s * w + 0.9, z - 1.4], [s * w + 0.9, z + 1.2], [s * w - 0.9, z + 1.2]]).map((P, i) => P.map(([a, z]) => [i ? a : a * 0.7, i ? 0.8 : 10.6, i ? 26 + (z - 27.6) : 26 + (z - 23.6)])), G1, 0.3), 0.22), ...rim(axle(1.3, 2.4, s * 5.2, 0.6, 26, STEEL, 10), 0.18)]),
      ...rim(box(6.8, 1.2, 15, 0, 6.4, 19, B3), 0.25), ...rim(box(9, 1.6, 3.4, 0, 10.2, 26, B1), 0.25), ...rim(box(10.6, 6, 5, 0, 4, -11, G3), 0.3)];
    /* the barrel: a breech block, a jacket, the tube, and the hammer's head */
    const P = 16, ring = (r, z, k = 1) => Array.from({ length: P }, (_, i) => { const t = (i + 0.5) / P * 2 * PI; return [sin(t) * r * k, Y + cos(t) * r, z]; });
    const oct = (w, h, z, c = 0.42) => [[w * (1 - c), h], [w, h * (1 - c)], [w, -h * (1 - c)], [w * (1 - c), -h], [-w * (1 - c), -h], [-w, -h * (1 - c)], [-w, h * (1 - c)], [-w * (1 - c), h]].map(([a, b]) => [a, Y + b, z]);
    slide = [...field(rim(skin([oct(4, 3.8, -23.4), oct(5.6, 5.4, -22), oct(5.8, 5.6, -6), oct(5.2, 5, -4.4)], W1, 0.3), 0.5), 'gun'), ...field(rim(skin([ring(4.9, -5), ring(5.1, -4), ring(4.9, 12), ring(4, 14.4), ring(3.7, 50.4)], W1, 0.4), 0.5), 'gun'),
      ...rim(rod(2.6, 2.6, 2.2, 0, Y, -25.4, IRON, 12), 0.22), ...rim(box(2, 1.4, 4.6, 6.4, Y + 1, -20, BRASS), 0.2), ...both(s => [...rim(rod(1.25, 1.25, 21, s * 3.4, Y + 5, -8, B3, 10), 0.22), rod(0.75, 0.75, 4, s * 3.4, Y + 5, 13, STEEL, 8), ...rim(box(2.8, 1.6, 1.4, s * 3.4, Y + 4.6, 8.4, IRON), 0.18)]),
      /* the head: two faces, worn bright, vents through its cheeks, a collar */
      ...rim(rod(4.7, 4.7, 2, 0, Y, 48.6, B3, 16), 0.25), ...rim(skin([[-9.4, 3.2, 3.9], [-8.4, 4.3, 4.7], [-5.6, 4.3, 4.7], [-4.8, 3.5, 4.1], [4.8, 3.5, 4.1], [5.6, 4.3, 4.7], [8.4, 4.3, 4.7], [9.4, 3.2, 3.9]].map(([x, h, l]) => [[h, -l * 0.6], [h, l * 0.6], [h * 0.6, l], [-h * 0.6, l], [-h, l * 0.6], [-h, -l * 0.6], [-h * 0.6, -l], [h * 0.6, -l]].map(([a, b]) => [x, Y + a, 54.6 + b])), (i, k) => i === 0 || i === 6 ? STEEL : i === 1 || i === 5 ? (k ? B1 : B2) : k === 0 ? B3 : B4, 0.3), 0.45),
      ...both(s => [-1.9, 1.3].map(z => box(3, 0.4, 1.5, s * 2.8, Y + 3.5, 54.6 + z, INK))), rod(3.3, 3.3, 0.6, 0, Y, 59, IRON, 16), rod(2.3, 2.3, 0.3, 0, Y, 59.5, INK, 14)];
    tips = [[60, Y, 0]];
  } else if (kind === 'main') { /* a squat armoured turret, four barrels in a cluster */
    const T = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    L = [cyl(7, 7.4, 0.8, 0, 0.1, -0.6, DARK, 1, 1, 20), ...rim(shell(facet(7.6, -8, 5.6, 2.6, 3.4), 0.5, [[0, 0.94], [1.4, 1], [4, 0.95], [6, 0.72]], (i, k) => i === 0 ? B4 : k % 7 === 2 || k === 11 ? G3 : i > 1 ? B2 : B1, 1), 0.38), ...rim(shell(facet(3.7, 3.6, 7.2, 0.9), 1, [[0, 0.86], [0.8, 1], [4, 1], [4.7, 0.86]], B3), 0.25),
      ...T.flatMap(([a, b]) => rim(rod(0.72, 0.72, 9.6, a * 1.25, 3.4 + b * 1.15, 6.4, GUN, 8), 0.16)), ...rim(rod(2.6, 2.6, 1, 0, 3.4, 9.6, B3, 14), 0.2), ...rim(rod(2.5, 2.5, 1.2, 0, 3.4, 14.4, IRON, 14), 0.2), ...T.map(([a, b]) => rod(0.5, 0.5, 0.2, a * 1.25, 3.4 + b * 1.15, 15.95, INK, 8)),
      ...rim(cyl(1.8, 2, 0.6, -2.6, 6.5, -3.2, B3, 1, 1, 12), 0.18), box(2.4, 0.3, 2.4, 2.6, 6.5, -3.2, B3), ...rim(box(7.6, 2.4, 1.8, 0, 2.8, -8.6, G3), 0.22), lit(2, 0.5, 0.4, -2.6, 6.4, -1.2), box(8, 0.25, 0.8, 0, 6.6, 0.4, BONE)];
    tips = [[16, 3.4, 0]];
  } else if (kind === 'aa') { /* a flak twin behind an open shield */
    L = [cyl(3.4, 3.8, 0.8, 0, 0.2, 0, DARK, 1, 1, 14), ...rim(cyl(1.6, 2.4, 2.4, 0, 1.4, 0, B4, 1, 1, 10), 0.2), ...rim(skin([[-4.8, 0.3], [-2.6, 1.7], [2.6, 1.7], [4.8, 0.3]].map(([x, z]) => [[1, z], [5.4, z - 1.3], [5.4, z - 1.9], [1, z - 0.7]].map(([y, q]) => [x, y, q])), i => i === 1 ? B2 : G1, 0.3), 0.22), ...rim(box(3.8, 1.8, 3.6, 0, 3.2, -1.6, IRON), 0.2),
      ...both(s => [...stout(s * 1.5, 0, 0, 8.4, 0.75).map(([g, c]) => [g.rotateX(-0.2).translate(0, 3.4, 0.2), c]), ...rim(box(1.4, 1.9, 2.4, s * 3.1, 2.8, -2.6, G3), 0.18)])];
    tips = [[8.6, 5.2, -1.5], [8.6, 5.2, 1.5]];
  } else { /* a searchlight: a drum in a fork, cooling ribs behind, a brow; its glass apart (it shines) */
    L = [cyl(3.8, 4.2, 0.8, 0, 0.3, 0, DARK, 1, 1, 14), ...both(s => rim(box(1, 6, 2.6, s * 5, 3.4, 0, G1), 0.2)), ...rim(box(10.6, 1, 2.6, 0, 1, 0, G3), 0.2), ...rim(rod(3.4, 4.4, 5.4, 0, 5, -2.4, B1, 18), 0.32), ...rim(rod(4.7, 4.7, 1.1, 0, 5, 2.6, B2, 18), 0.22), ...rim(rod(1.8, 3, 1.4, 0, 5, -3.8, B3, 14), 0.22), ...[-1.4, -0.1, 1.2].map(z => rod(4.35, 4.35, 0.35, 0, 5, z, B4, 18)), ...both(s => axle(1, 1, s * 5.2, 5, 0, STEEL, 10))];
    lens = [new THREE.CylinderGeometry(4, 4, 0.3, 20).rotateX(PI / 2).translate(0, 5, 3.75), W1]; tips = [[4, 5, 0]];
  }
  return { geo: dress(L).rotateY(PI / 2), slide: slide && dress(slide).rotateY(PI / 2), lens: lens && lens[0].rotateY(PI / 2), tips, stub: { core: 3.4, main: 2, aa: 1.2, light: 1.2 }[kind] };
}
