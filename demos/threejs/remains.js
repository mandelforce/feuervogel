/* What a destroyed vehicle or gun leaves on the ground in the 3D page, as the game's own decals do in 2D (DEATHS in index.html: a crater, the burnt hull, smoke): the model itself stays where it was hit, charred, sunk into a
   scorched crater, its turret thrown off or its barrels hanging. Low flames for a few seconds, smoke for longer, embers after that; it is gone once it has left the screen. bridge.js tells of each by the event 'wreck' */
import * as THREE from 'three';

const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), MOST = 36, FLAMES = 260, SMOKE = 900;
export function createRemains(c) {
  /* c: root(), X3, hAt(x, wy), smoke, fire, fireCol, blackSmoke, info(), scorch: a soft black patch's material, disc: its geometry, water(x, wy) */
  const list = [], chars = new Map();
  const charred = m => { if (!chars.has(m)) { const q = m.clone(); q.color && q.color.multiplyScalar(0.24).lerp(new THREE.Color(0x2a1a10), 0.25); q.roughness = 1; q.metalness = 0; if (q.emissive) q.emissive.setRGB(0, 0, 0); chars.set(m, q); } return chars.get(m); };
  /* a crater: a bowl burnt black inside an uneven rim of thrown earth that runs out flat into the land; its colour is the ground's (sand or soil: the vertex colours multiply the instance's) */
  const HOLES = 60, UP = new THREE.Vector3(0, 1, 0), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, transparent: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), wob = a => 1 + 0.09 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 5 + 2) + 0.05 * Math.sin(a * 9);
  const geo = (() => { const N = 26, R = [[0, 0.02, 0.05, 1], [0.34, 0.04, 0.07, 1], [0.6, 0.12, 0.2, 1], [0.78, 0.24, 0.62, 1], [0.92, 0.2, 0.95, 1], [1.2, 0.07, 0.85, 0.8], [1.7, 0.03, 0.8, 0]], pos = [], col = [], ix = []; for (const [r, y, k, al] of R) for (let i = 0; i < N; i++) { const a = i / N * TAU, q = r * wob(a); pos.push(Math.cos(a) * q, y * (1 + 0.25 * Math.sin(a * 4 + 3)), Math.sin(a) * q); const n = k * (0.92 + 0.16 * ((i * 7) % 5) / 5); col.push(n, n, n, al); } for (let l = 0; l + 1 < R.length; l++) for (let i = 0; i < N; i++) { const j = (i + 1) % N, a = l * N + i, b = l * N + j; ix.push(a, b, a + N, b, b + N, a + N); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(ix); g.computeVertexNormals(); return g; })();
  const holes = new THREE.InstancedMesh(geo, mat, HOLES), GONE = new THREE.Matrix4().makeScale(0, 0, 0); holes.frustumCulled = false; holes.receiveShadow = true; holes.renderOrder = 2; let nH = 0; for (let i = 0; i < HOLES; i++) { holes.setMatrixAt(i, GONE); holes.setColorAt(i, new THREE.Color(0.5, 0.33, 0.17)); }
  function hole(x, wy, r) { if (x < 0 || x > 448 || c.water(x, wy)) return; if (holes.parent !== c.root()) c.root().add(holes); const i = nH++ % HOLES; holes.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(c.X3(x), Math.max(c.hAt(x, wy), 0.3) + 0.15, wy), new THREE.Quaternion().setFromAxisAngle(UP, rnd(0, TAU)), new THREE.Vector3(r, r, r))); holes.setColorAt(i, c.sand() ? new THREE.Color(0.5, 0.33, 0.17) : new THREE.Color(0.2, 0.13, 0.07)); holes.instanceMatrix.needsUpdate = holes.instanceColor.needsUpdate = true; }
  const drop = o => { if (o.grp) o.grp.removeFromParent(); o.patch.removeFromParent(); };
  /* o: the model as main.js built it ({ grp, parts: [[mesh, material]], turret?, guns?, stub? }), or null: only the crater */
  function add(e, o) {
    if (c.water(e.x, e.wy)) { if (o) o.grp.removeFromParent(); return; } const i = c.info(), big = Math.min(17, Math.max(8, e.r * 1.35)), y = Math.max(c.hAt(e.x, e.wy), 0.3), tur = o && (o.turret || (o.guns && o.guns[0] && o.guns[0].t) || o.gun), rail = e.rail;
    const patch = new THREE.Mesh(c.disc, c.scorch); patch.position.set(c.X3(e.x), y + 0.22, e.wy); patch.scale.set(big * 1.7, 1, big * 1.5); patch.rotation.y = rnd(0, TAU); patch.renderOrder = 3; c.root().add(patch); if (!rail) hole(e.x, e.wy, big);
    if (o) { for (const [m, mat] of o.parts) { m.material = charred(mat); } for (const k of ['beam', 'lens']) if (o[k]) o[k].visible = false; o.grp.position.y -= rail ? 0 : 0.7; o.grp.rotation.order = 'YXZ'; o.grp.rotation.z += rnd(0.06, 0.16) * (Math.random() < 0.5 ? 1 : -1); o.grp.rotation.x += rnd(-0.08, 0.08);
      if (tur && tur.visible) { if (Math.random() < 0.55) { const a = rnd(0, TAU), d = big * rnd(0.8, 1.05); tur.position.x += Math.cos(a) * d; tur.position.z += Math.sin(a) * d; tur.position.y = 1.4; tur.rotation.set(rnd(-0.5, 0.5), rnd(0, TAU), Math.random() < 0.4 ? Math.PI : rnd(-0.6, 0.6)); } else { tur.rotation.order = 'YXZ'; tur.rotation.x = rnd(0.08, 0.2); tur.rotation.z = rnd(-0.14, 0.14); } } }
    list.push({ x: c.X3(e.x), y, wy: e.wy, r: big, t: 0, gf: i.gf, patch, grp: o && o.grp }); if (list.length > MOST) drop(list.shift());
  }
  function frame() {
    const i = c.info(); for (let k = list.length - 1; k >= 0; k--) { const o = list[k], n = i.gf - o.gf; o.gf = i.gf; if (o.wy + i.scroll > i.H + 90) { drop(o); list.splice(k, 1); continue; } if (n <= 0) continue; o.t += n; const s = 1 - o.t / SMOKE;
      if (o.t < FLAMES && o.t % 4 === 0) c.fire.add({ x: o.x + rnd(-3, 3), y: o.y + 3, z: o.wy + rnd(-3, 3), vx: 0, vy: rnd(0.1, 0.25), vz: 0, life: rnd(9, 16), s0: 1.5 + 3 * (1 - o.t / FLAMES), s1: 1, c: c.fireCol, drag: 0.9 });
      if (s > 0 && o.t % (o.t < FLAMES ? 6 : 14) === 0) c.smoke.add({ x: o.x + rnd(-2, 2), y: o.y + 4, z: o.wy + rnd(-2, 2), vx: rnd(-0.02, 0.1), vy: rnd(0.25, 0.42), vz: rnd(-0.05, 0.02), life: rnd(50, 90), s0: 2.5, s1: 6 + 7 * s, c: c.blackSmoke, drag: 0.985 });
      else if (s <= 0 && o.t % 40 === 0 && o.t < SMOKE * 2) c.fire.add({ x: o.x + rnd(-4, 4), y: o.y + 1.4, z: o.wy + rnd(-4, 4), vx: 0, vy: 0.02, vz: 0, life: 36, s0: 1.4, s1: 0.6, c: f => [1, 0.35, 0.1, 0.55 * Math.sin(Math.PI * f)], drag: 1 }); }
  }
  return { add, hole, frame, list, mesh: holes, reset() { for (let i = 0; i < HOLES; i++) holes.setMatrixAt(i, GONE); holes.instanceMatrix.needsUpdate = true; for (const o of list) drop(o); list.length = 0; } };
}
