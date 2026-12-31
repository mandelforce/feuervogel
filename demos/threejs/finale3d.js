/* Feuervogel 3D: the last shot of level 1 (its clock: FIN in bridge.js). The Iron Leviathan lies burning, and the Feuervogel comes out of the fire and the smoke, seen from the front: a long lens low over the water draws back before it,
   curtains of flame part on its wings, then it is past, close overhead. The camera stays, and only now does the wreck go under, STAGE CLEAR above it. Everything follows from the clock, so it is the same shot at every frame rate. */
import * as THREE from 'three';
const { sin, cos, PI } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, rnd = (a, b) => a + Math.random() * (b - a), ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/* how far before the ship the camera is: [step, distance] */
const AHEAD = [[0, 400], [40, 330], [95, 175], [150, 112], [185, 92]], KEEP = 185;
/* the curtains it flies through: [step at which it gets there, how far to the side their middle lies, how high they stand] */
const FIRES = [[62, 10, 1.2], [94, -14, 1.05], [126, 14, 1.05], [156, -8, 0.95]];
export function createFinale(c) {
  const { X3, smoke, fire } = c, look = new THREE.Vector3(), eye = new THREE.Vector3(); let last = -1, id = null, passed = false;
  /* the sky of this shot, which looks at the horizon as the game never does: blue, with heaps of fair-weather cloud, lit from above, that shrink and crowd together towards the horizon */
  const rgb = h => ({ value: new THREE.Color(h) }), sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false, uniforms: { uT: { value: 0 }, uLo: rgb(0xb4d8f0), uMid: rgb(0x4a9ae0), uHi: rgb(0x1a5cb4) },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vD; uniform float uT; uniform vec3 uLo, uMid, uHi;
      float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + vec2(1., 1.)), f.x), f.y); }
      float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * n2(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
      float heap(vec2 p){ return fbm(p) + .34 * (n2(p * .45 + 3.) - .5); }
      void main(){ vec3 d = normalize(vD); float e = max(d.y, 0.), az = atan(d.x, d.z); /* (its seam is behind the eye) */
        vec3 c = mix(uLo, uMid, smoothstep(0., .2, e)); c = mix(c, uHi, smoothstep(.14, .7, e));
        vec2 p = vec2(az * 5.2 + uT * .0006, 9. * log(e + .09) * .62); float a = heap(p), up = heap(p + vec2(.05, .24)), k = smoothstep(.5, .62, a);
        vec3 w = mix(vec3(.60, .69, .80), vec3(1., .99, .96), clamp(.62 + (a - up) * 3.4, 0., 1.)); c = mix(c, w, k * .94 * smoothstep(.0, .05, e)); gl_FragColor = vec4(c, 1.); }` }));
  sky.frustumCulled = false; sky.renderOrder = -100; sky.visible = false; let air = null;
  function skies(scene, v) { if (!sky.parent) scene.add(sky); sky.visible = !!v; if (v) { sky.position.copy(v.eye); sky.material.uniforms.uT.value = v.t; air = air || scene.fog.color.clone(); scene.fog.color.copy(sky.material.uniforms.uLo.value); } else if (air) { scene.fog.color.copy(air); air = null; } }
  const state = () => { const B = c.B(); return B.fin ? B.fin() : null; };
  const between = (L, t) => { let i = 0; while (i < L.length - 2 && t > L[i + 1][0]) i++; return lerp(L[i][1], L[i + 1][1], ss(L[i][0], L[i + 1][0], t)); };
  /* the ship's way, from over the burning deck out over the bow and on towards the eye: at the step t */
  function way(f, t) { const z = f.wy - 60 - 2.7 * t - (t > KEEP ? 0.075 * (t - KEEP) ** 2 : 0), s = c.sea(); return { x: X3(f.x) + 12 * sin(t * 0.03 + 0.6), y: s + lerp(112, 54, ss(0, 100, t)) + 2.5 * sin(t * 0.07) + (t > KEEP - 12 ? 0.02 * (t - KEEP + 12) ** 2 : 0), z }; }
  /* what the picture needs: null while there is no such shot */
  function view() {
    const f = state(); if (!f) return null; const t = f.t, p = way(f, t), at = Math.min(t, KEEP), q = way(f, at), gone = Math.max(0, t - KEEP), z = q.z - between(AHEAD, at) - 26 * (1 - Math.exp(-gone / 22)), s = c.sea();
    return { t, gone: t > f.pass, plane: { x: p.x, y: p.y, z: p.z, roll: 0.42 * sin(t * 0.034 + 0.4) + (t > KEEP - 22 ? 2 * PI * ss(KEEP - 22, f.pass + 6, t) : 0), pitch: -0.1 + 0.12 * ss(KEEP - 20, f.pass, t), yaw: 0.12 * cos(t * 0.03 + 0.6) },
      eye: eye.set(X3(f.x) + 10 * sin(t * 0.011), s + lerp(30, 52, ss(0, 150, t)) + 0.09 * Math.min(gone, 400), z), look: (() => { const k = ss(18, 62, t) * (1 - ss(KEEP - 4, f.pass + 26, t)); return look.set(lerp(X3(f.x), p.x, k), lerp(s + 74, Math.min(p.y, s + 100), k), lerp(f.wy - 150, Math.max(p.z, z + 40), k)); })() };
  }
  function aim(camera, v, shake) { camera.fov = camera.aspect < 0.8 ? 44 : 27; camera.near = 1; camera.far = 4000; camera.updateProjectionMatrix(); const k = shake * 0.4 + 1.6 * Math.exp(-(((v.t - 206) / 9) ** 2)); camera.position.copy(v.eye); camera.position.x += rnd(-1, 1) * k; camera.position.y += rnd(-1, 1) * k; camera.up.set(0, 1, 0); camera.lookAt(v.look); camera.updateMatrixWorld(); }
  const HOT = f => f < 0.2 ? [2, 1.1, 0.36, 0.6] : [1.9 - f, 0.7 - f * 0.55, 0.13 - f * 0.1, 0.85 * (1 - f)], SOOT = f => [0.06 + f * 0.13, 0.055 + f * 0.12, 0.05 + f * 0.11, 0.62 * (1 - f) * Math.min(1, f * 5)], SPARK = f => [2, 1.1 - f * 0.5, 0.4 - f * 0.3, 1 - f], HAZE = f => [0.5, 0.42, 0.36, 0.26 * (1 - f) * Math.min(1, f * 5)];
  /* one step of the fires, the smoke and the sparks */
  function step(f, t) {
    const s = c.sea(), p = way(f, t), X = X3(f.x);
    for (const [at, dx, k] of FIRES) { const d = at - t; if (d > 52 || d < -34) continue; const q = way(f, at), on = d < -3 ? 0.5 : 1; for (let i = 0; i < 5 * on; i++) { const x = q.x + dx + rnd(-50, 50), side = Math.min(1, Math.abs(x - q.x) / 34); /* (they stand highest to its left and right) */ fire.add({ x, y: s + rnd(0, 14), z: q.z + rnd(-9, 9), vx: rnd(-0.12, 0.12) + (d < 2 && Math.abs(x - p.x) < 26 ? Math.sign(x - p.x) * 0.9 : 0), vy: rnd(1.4, 3.2 + 2.4 * side) * k, vz: rnd(-0.1, 0.1), life: rnd(28, 48), s0: rnd(16, 30) * k, s1: 6, c: HOT, drag: 0.985 }); }
      if (t % 2 === 0) smoke.add({ x: q.x + dx + rnd(-50, 50), y: s + rnd(30, 80) * k, z: q.z + rnd(12, 30), vx: rnd(-0.1, 0.1), vy: rnd(0.4, 0.9), vz: rnd(0, 0.2), life: rnd(60, 100), s0: 20, s1: rnd(50, 80), c: SOOT, drag: 0.985 }); if (t % 8 === 0) c.flash(q.x + dx + 224, q.z, s + 60, 2600, 12);
      if (d === 0) for (let i = 0; i < 46; i++) { const a = rnd(0, 2 * PI), r = rnd(0.6, 2.8); fire.add({ x: p.x + cos(a) * 15, y: p.y + sin(a) * 9, z: p.z + rnd(-6, 6), vx: cos(a) * r, vy: sin(a) * r + 0.3, vz: rnd(-2.2, -0.4), life: rnd(20, 42), s0: i % 3 ? 1.8 : rnd(9, 16), s1: i % 3 ? 0.6 : 3, c: i % 3 ? SPARK : HOT, drag: 0.955 }); } }
    /* the pall it comes out of, at first between it and the eye */
    if (t < 74) for (let i = 0; i < 3; i++) smoke.add({ x: X + rnd(-75, 75), y: s + rnd(20, 150), z: way(f, 58).z + rnd(-14, 24), vx: rnd(-0.15, 0.15), vy: rnd(0.1, 0.5), vz: rnd(-0.1, 0.1), life: rnd(34, 62), s0: rnd(22, 34), s1: rnd(50, 78), c: SOOT, drag: 0.985 });
    /* smoke drawn out behind the wing tips, and sparks everywhere on the air */
    if (t < f.pass + 6) for (const q of [-1, 1]) smoke.add({ x: p.x + q * 14, y: p.y, z: p.z + 12, vx: q * 0.12, vy: 0.05, vz: 0.5, life: rnd(36, 60), s0: 4, s1: 17, c: HAZE, drag: 0.98 });
    if (t < f.pass + 30) for (let i = 0; i < 3; i++) fire.add({ x: X + rnd(-60, 60), y: s + rnd(4, 100), z: Math.min(p.z, way(f, KEEP).z) + rnd(-70, 110), vx: rnd(-0.3, 0.3), vy: rnd(0.2, 1), vz: rnd(-0.6, 0.2), life: rnd(30, 60), s0: rnd(1, 2.2), s1: 0.5, c: SPARK, drag: 0.99 });
  }
  function frame() {
    const f = state(); if (!f) { last = -1; id = null; return; } if (id !== f.id) { id = f.id; last = Math.max(-1, f.t - 1); passed = false; fire.clear(); } for (let k = Math.max(last + 1, f.t - 12); k <= f.t; k++) step(f, k); last = f.t;
    if (!passed && f.t >= f.pass) { passed = true; const v = view(); /* (it is past: its wash throws smoke across the lens) */ for (let i = 0; i < 22; i++) smoke.add({ x: v.eye.x + rnd(-26, 26), y: v.eye.y + rnd(-10, 34), z: v.eye.z + rnd(34, 74), vx: rnd(-0.5, 0.5), vy: rnd(-0.1, 0.4), vz: rnd(-0.2, 0.5), life: rnd(26, 52), s0: rnd(12, 20), s1: rnd(34, 50), c: HAZE, drag: 0.96 }); }
  }
  return { view, aim, frame, skies, sky };
}
