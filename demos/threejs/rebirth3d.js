/* Three.js demo: the rebirth, as in the 2D game (its drawRebirth): shot down, the ship bursts into its own pieces, which glide to the middle and
   run back together, glowing, into the ship. Here the pieces are cut out of the 3D model itself, so the last frame of it is exactly the ship.
   The game's numbers come from B.info().rb (bridge.js): how far out the pieces are, how hot, how large. The vertex shader moves them: one draw for each material. */
import * as THREE from 'three';

const CELL = 3, EDGE = 4.2, SPREAD = 38; /* (px: a piece, as the game's 3 x 3; the longest edge of a triangle before it is split; how far they fly, as in the game) */
const HEAD = `attribute vec3 aAt; attribute vec3 aGo; attribute vec4 aSpin; uniform vec4 uRb;
  vec3 rbTurn(vec3 v) { float a = aSpin.w * uRb.x, c = cos(a), s = sin(a); return v * c + cross(aSpin.xyz, v) * s + aSpin.xyz * dot(aSpin.xyz, v) * (1. - c); }\n`;

/* uRb: how far out (0 to 1, eased), the sag, the heat, the size of a piece */
function shatter(mat, uRb) {
  mat.onBeforeCompile = s => {
    s.uniforms.uRb = uRb;
    s.vertexShader = HEAD + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = rbTurn(objectNormal);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = aAt + rbTurn(position - aAt) * uRb.w + aGo * uRb.x + vec3(0., 0., uRb.y);');
    s.fragmentShader = 'uniform vec4 uRb;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .3, .045), uRb.z);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = mix(totalEmissiveRadiance, vec3(1.5, .45, .07), uRb.z);');
  };
  mat.customProgramCacheKey = () => 'rebirth'; return mat;
}

/* the mesh's triangles, none longer than EDGE, each with the place, the way and the spin of the piece it belongs to. `at`: from the mesh to the ship's body */
function cut(geo, at) {
  const src = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(at), names = Object.keys(src.attributes), A = names.map(n => src.attributes[n]), pi = names.indexOf('position'), out = names.map(() => []);
  const vert = i => A.map(a => { const v = []; for (let k = 0; k < a.itemSize; k++) v.push(a.getComponent(i, k)); return v; }), half = (p, q) => p.map((v, j) => v.map((x, k) => (x + q[j][k]) / 2));
  const len = (p, q) => Math.hypot(p[pi][0] - q[pi][0], p[pi][1] - q[pi][1], p[pi][2] - q[pi][2]);
  const pos = [], go = [], spin = [], cells = new Map(); let seed = 7; const r01 = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const piece = (x, y, z) => {
    const c = [x, y, z].map(v => Math.floor(v / CELL)), key = c.join(); let q = cells.get(key); if (q) return q;
    const [px, py, pz] = c.map(v => (v + 0.5) * CELL), a = Math.atan2(pz, px) + (r01() - 0.5) * 1.4, sp = (Math.hypot(px, pz) / 18.5 * 0.7 + 0.3 + r01() * 0.5) * SPREAD, ax = new THREE.Vector3(r01() - 0.5, r01() - 0.5, r01() - 0.5).normalize();
    q = { at: [px, py, pz], go: [Math.cos(a) * sp, (r01() - 0.4) * 22, Math.sin(a) * sp], spin: [ax.x, ax.y, ax.z, 3 + r01() * 5] }; cells.set(key, q); return q;
  };
  const tri = (a, b, c, deep) => {
    const ab = len(a, b), bc = len(b, c), ca = len(c, a), m = Math.max(ab, bc, ca);
    if (m > EDGE && deep < 8) { if (m === ab) { const h = half(a, b); tri(a, h, c, deep + 1); tri(h, b, c, deep + 1); } else if (m === bc) { const h = half(b, c); tri(a, b, h, deep + 1); tri(a, h, c, deep + 1); } else { const h = half(c, a); tri(a, b, h, deep + 1); tri(h, b, c, deep + 1); } return; }
    const q = piece(...[0, 1, 2].map(k => (a[pi][k] + b[pi][k] + c[pi][k]) / 3));
    for (const v of [a, b, c]) { v.forEach((x, j) => out[j].push(...x)); pos.push(...q.at); go.push(...q.go); spin.push(...q.spin); }
  };
  for (let i = 0; i < A[pi].count; i += 3) tri(vert(i), vert(i + 1), vert(i + 2), 0);
  const g = new THREE.BufferGeometry(); names.forEach((n, j) => g.setAttribute(n, new THREE.Float32BufferAttribute(out[j], A[j].itemSize)));
  for (const [n, list, k] of [['aAt', pos, 3], ['aGo', go, 3], ['aSpin', spin, 4]]) g.setAttribute(n, new THREE.Float32BufferAttribute(list, k));
  src.dispose(); return { geo: g, pieces: cells.size };
}

/* for one ship (main.js, playerModel). show(rb, warming): the ship in pieces, or whole again (rb null); warming: both, so that the shaders are ready */
export function createRebirth(ship) {
  const { body, flames } = ship.userData, uRb = { value: new THREE.Vector4(0, 0, 0, 1) }, whole = body.children.filter(m => m.isMesh), root = new THREE.Group(), mats = new Map(); let pieces = 0;
  const depth = shatter(new THREE.MeshDepthMaterial(), uRb);
  for (const m of whole) {
    if (flames.includes(m)) continue; m.updateMatrix();
    if (!mats.has(m.material)) { const c = shatter(m.material.clone(), uRb); c.side = THREE.DoubleSide; mats.set(m.material, c); }
    const c = cut(m.geometry, m.matrix), q = new THREE.Mesh(c.geo, mats.get(m.material)); pieces += c.pieces; q.castShadow = m.castShadow; q.customDepthMaterial = depth; q.frustumCulled = false; root.add(q);
  }
  /* the glow the pieces fall into: it closes in on the ship as they do */
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, col] of [[0, 'rgba(255,170,80,.95)'], [0.4, 'rgba(255,106,42,.6)'], [0.7, 'rgba(255,208,96,.3)'], [1, 'rgba(255,208,96,0)']]) gr.addColorStop(at, col);
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128); const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); glow.position.y = -3; glow.frustumCulled = false; glow.renderOrder = 7;
  root.add(glow); root.visible = false; body.add(root);
  return { root, pieces, show(rb, warming) {
    root.visible = !!rb || warming; for (const m of whole) m.visible = !rb; if (!rb) return;
    uRb.value.set(rb.out, rb.sag, rb.heat, rb.size); for (const [m, c] of mats) if (m.emissiveIntensity !== undefined) c.emissiveIntensity = m.emissiveIntensity;
    glow.visible = rb.glow > 0; if (glow.visible) { glow.scale.setScalar(Math.max(0.1, rb.glow * 2.6)); glow.material.opacity = 1 - rb.glow / 30.8; }
  } };
}
