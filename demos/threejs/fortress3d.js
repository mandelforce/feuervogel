/* Feuervogel 3D: what lives round Ravenhold on its hill (its rules: FORT in bridge.js; the masonry: models-fortress.js): the country far below, which sinks as the flight climbs; the two spires, how they lean over and
   come down on the ward; the foundry's and the airfield's smoke, the parked fighters. */
import * as THREE from 'three';
import { spireKit, FOUNDRY, AIRFIELD, RUNWAY, SPIRE } from './models-fortress.js';
import { fall, FOOT } from './hill.js';
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export function createFortress(c) {
  const { X3, FLY, W, smoke, fire } = c; let S = null, tick = -1, K = null;
  const SOOT = f => [0.10, 0.095, 0.10, 0.5 * (1 - f) * Math.min(1, f * 6)], DUST = f => [0.56, 0.51, 0.45, 0.62 * (1 - f) * Math.min(1, f * 6)], FLAME = f => [1.9 - f * 0.6, 0.85 - f * 0.6, 0.2 - f * 0.16, 0.8 * (1 - f)], PALE = f => [0.62, 0.62, 0.64, 0.22 * (1 - f) * Math.min(1, f * 5)];
  /* the low country: woods, meadows, a river, villages' lights, mist over all of it; far off it is only haze */
  const low = new THREE.Mesh(new THREE.PlaneGeometry(5200, 5200, 1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uO: { value: new THREE.Vector2() }, uFar: { value: new THREE.Color(0x8b9cae) }, uDeep: { value: 0 } }, vertexShader: 'varying vec2 vP; varying float vD; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xz; vec4 m = viewMatrix * w; vD = -m.z; gl_Position = projectionMatrix * m; }',
    fragmentShader: `varying vec2 vP; varying float vD; uniform float uT, uDeep; uniform vec2 uO; uniform vec3 uFar; float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + vec2(1., 1.)), f.x), f.y); } float fb(vec2 p){ return n2(p) * .55 + n2(p * 2.1 + 5.) * .28 + n2(p * 4.3 + 9.) * .17; }
      void main(){ vec2 p = vP + uO; float a = fb(p / 210.), t = mix(n2(p / 5.) * .6 + n2(p / 2.3) * .4, .5, clamp((vD - 420.) / 500., 0., 1.)); vec2 cell = floor(p / vec2(64., 46.) + a * .6); vec3 field = mix(vec3(.20, .165, .07), vec3(.12, .125, .05), h1(cell)); field *= .85 + .25 * n2(p / vec2(3., 40.));
        vec3 wood = mix(vec3(.018, .032, .022), vec3(.07, .085, .04), t); wood = mix(wood, vec3(.36, .20, .045), smoothstep(.62, .74, n2(p / 34. + 4.)) * t); vec3 k = mix(field, wood, smoothstep(.44, .50, a + (t - .5) * .06)); k *= .75 + .5 * smoothstep(.3, .7, fb(p / 130. + 3.) - fb(p / 130. + vec2(3.25, 3.1)) + .5);
        float r = abs(p.x + 330. * sin(p.y / 640.) + 60. * sin(p.y / 150.) + 250.); k = mix(vec3(.10, .17, .20), k, smoothstep(15., 19., r)); float road = abs(p.x - 420. + 90. * sin(p.y / 260.)); k = mix(vec3(.24, .2, .15), k, smoothstep(2.4, 3.6, road));
        float m = smoothstep(.5, .78, fb(p / 260. + vec2(uT * .02, uT * .008))); k = mix(k, vec3(.50, .55, .60), m * .72 * uDeep); k = mix(k, uFar, clamp((vD - 380.) / 1000., 0., 1.) * .94); gl_FragColor = vec4(k, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); low.frustumCulled = false; low.renderOrder = -50; low.visible = false; low.position.z = 2;
  const mesh = (g, m, par, sh = true) => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = sh; par.add(q); return q; };
  function reset() { if (S) for (const o of S.all) if (o.parent) o.parent.remove(o); if (low.parent) low.parent.remove(low); low.visible = false; S = null; tick = -1; }
  function spire(M) { K = K || spireKit(); const g = new THREE.Group(), tip = new THREE.Group(); g.add(tip); const live = [mesh(K.stone, M.stone, tip), mesh(K.iron, M.iron, tip)]; mesh(K.glow, M.glow, tip, false); const stump = mesh(K.stump, M.stone, g), down = mesh(K.fallen, M.stone, g); stump.visible = down.visible = false; return { g, tip, live, stump, down }; }
  function build(f, M, root) {
    S = { all: [], key: f.gate, M }; S.spires = f.spires.map(q => { const o = spire(M); o.g.position.set(X3(q.x), c.floorAt(q.x, q.wy), q.wy); root.add(o.g); S.all.push(o.g); return o; });
    S.planes = [0, 1, 2, 3].map(i => { const P = c.plane(), g = new THREE.Group(), x = W / 2 + (i % 2 ? RUNWAY[0] + 14 : RUNWAY[1] - 12), wy = f.gate - [520, 570, 620, 850][i]; if (P) { const m = mesh(P.geo, P.mat, g); m.position.y = 3; } g.position.set(X3(x), c.floorAt(x, wy) + 1, wy); g.rotation.y = i % 2 ? 0.5 : -0.5; g.scale.setScalar(0.9); root.add(g); S.all.push(g); return g; });
  }
  /* f: B.fort(); M: the castle's materials; climbing: the tower has the picture */
  function frame(root, climbing) {
    const f = c.B().fort && c.B().fort(), i = c.info(), gf = i.gf, sc = i.scroll; if (!f || climbing) { if (low.visible && climbing) low.visible = low.parent !== root; if (!f && !climbing && (S || low.visible)) reset(); return; }
    const fresh = gf !== tick; tick = gf; const top = f.gate + sc; /* (the gate's row on the screen; u at the screen's upper edge) */
    if (top < FOOT - 260) { low.visible = false; } else { if (low.parent !== root) root.add(low); low.visible = true; const u = top; low.position.set(0, 8 - fall(u - 120), -sc + 100); low.material.uniforms.uO.value.set(0, sc * 0.55); low.material.uniforms.uT.value = gf / 60; low.material.uniforms.uDeep.value = clamp((u + 420) / 500, 0, 1); }
    const M = c.mats(); if (!M) return; if (!S || S.key !== f.gate) { if (S) reset(); build(f, M, root); if (low.parent !== root) root.add(low); }
    f.spires.forEach((q, k) => { const o = S.spires[k], y = q.wy + sc; o.g.visible = y > -900 && y < i.H + 260; const t = q.fall, a = t ? Math.min(1, t / 78) : 0, ang = Math.PI / 2 * Math.pow(a, 2.6); o.tip.visible = a < 1; o.stump.visible = t > 8; o.down.visible = a >= 1; const hit = q.hit > 0 && gf & 2; o.live[0].material = hit ? S.M.hitS : S.M.stone; o.live[1].material = hit ? S.M.hitI : S.M.iron;
      if (t) { o.tip.rotation.set(0, 0, 0); o.tip.quaternion.setFromAxisAngle(new THREE.Vector3(Math.cos(q.dir), 0, -Math.sin(q.dir)), ang); o.down.rotation.y = q.dir; } if (!fresh || !o.g.visible) return; const X = X3(q.x), Y = o.g.position.y;
      if (t > 0 && t < 78) for (let j = 0; j < 2; j++) { const l = rnd(4, SPIRE.h), s = Math.sin(ang) * l; smoke.add({ x: X + Math.sin(q.dir) * s + rnd(-9, 9), y: Y + Math.cos(ang) * l, z: q.wy + Math.cos(q.dir) * s + rnd(-9, 9), vx: rnd(-0.3, 0.3), vy: rnd(0, 0.3), vz: rnd(-0.2, 0.3), life: rnd(26, 50), s0: 5, s1: 18, c: DUST, drag: 0.97 }); }
      if (t >= 78 && t < 96) for (let j = 0; j < 12; j++) { const l = rnd(10, 130), a2 = rnd(0, 6.28); smoke.add({ x: X + Math.sin(q.dir) * l, y: Y + rnd(2, 10), z: q.wy + Math.cos(q.dir) * l, vx: Math.cos(a2) * rnd(0.4, 1.8), vy: rnd(0.2, 0.9), vz: Math.sin(a2) * rnd(0.4, 1.8), life: rnd(40, 90), s0: 8, s1: rnd(24, 40), c: DUST, drag: 0.95 }); }
      if (t > 90 && gf % 7 === 0) smoke.add({ x: X + rnd(-9, 9), y: Y + 16, z: q.wy + rnd(-9, 9), vx: rnd(-0.05, 0.15), vy: rnd(0.25, 0.5), vz: -0.05, life: rnd(60, 110), s0: 6, s1: 24, c: SOOT, drag: 0.988 }); });
    const F = f.works.foundry, A = f.works.airfield; S.planes.forEach(g => { const y = g.position.z + sc; g.visible = !A.dead && y > -700 && y < i.H + 80; });
    if (fresh && F) { const y = F.wy + sc, Y = c.floorAt(F.x, F.wy); if (y > -420 && y < i.H + 80) { if (!F.dead) [[-24, -36], [-4, -38], [17, -36]].forEach(([x, z], k) => { if ((gf + k * 3) % 8 === 0) smoke.add({ x: X3(F.x) + x, y: Y + 28, z: F.wy + z, vx: rnd(0.05, 0.2), vy: rnd(0.35, 0.6), vz: rnd(-0.35, -0.1), life: rnd(60, 110), s0: 6, s1: rnd(20, 30), c: SOOT, drag: 0.99 }); }); } }
    for (const q of [F, A]) if (fresh && q && q.dead) { const y = q.wy + sc; if (y > -300 && y < i.H + 60 && gf % 2 === 0) { const Y = c.floorAt(q.x, q.wy); fire.add({ x: X3(q.x) + rnd(-32, 32), y: Y + 5, z: q.wy + rnd(-22, 22), vx: 0, vy: rnd(0.3, 0.7), vz: rnd(-0.2, 0), life: rnd(18, 34), s0: rnd(9, 15), s1: 2, c: FLAME, drag: 0.95 }); if (gf % 4 === 0) smoke.add({ x: X3(q.x) + rnd(-30, 30), y: Y + 14, z: q.wy + rnd(-20, 20), vx: rnd(0, 0.2), vy: rnd(0.4, 0.8), vz: -0.15, life: rnd(80, 130), s0: 9, s1: 34, c: SOOT, drag: 0.988 }); } }
    if (fresh && gf % 5 === 0) { const s = Math.random() < 0.5 ? -1 : 1, wy = rnd(-120, i.H) - sc; if (wy < f.gate) smoke.add({ x: s * rnd(225, 300), y: rnd(-90, -10), z: wy, vx: -s * rnd(0, 0.15), vy: rnd(0, 0.12), vz: 0.05, life: rnd(120, 200), s0: 24, s1: 60, c: PALE, drag: 0.995 }); }
  }
  /* built and drawn once before the level is shown */
  const warm = M => { const o = spire(M); o.stump.visible = o.down.visible = true; return [o.g, new THREE.Mesh(new THREE.PlaneGeometry(1, 1), low.material)]; };
  return { frame, reset, warm, get S() { return S; }, low };
}
