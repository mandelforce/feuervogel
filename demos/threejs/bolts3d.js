/* Three.js demo: the Arc's lightning and the great laser (used by main.js, in the group of all that is fired), each one mesh and one draw. The game says where they are and what they hit; this is only their look.
     createRope()   the lightning: ribbons along the game's own strands. A broad soft light keeps to the strand's smooth curve, which is what hits, so the swing stays readable; in it a thin white core jumps about in small
                    hard corners, new every third frame, bright knots run outward along it and short forks leap off. A strand that holds nothing thins out to a point
     createRay()    the laser: one flat sheet from the nose upward. A white heart, a teal body and a violet edge; light streams up inside it, in gusts, never evenly; it opens from a narrow root at the nose
   Both cover what is behind them a little (premultiplied: colour + what the alpha leaves), so that they read on bright sand and snow, where light alone is lost. */
import * as THREE from 'three';

const hz = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
const glowing = o => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, ...o });
const VERTS = 6000;

export function createRope() {
  const pos = new Float32Array(VERTS * 3), dat = new Float32Array(VERTS * 4), idx = new Uint16Array(VERTS * 3), geo = new THREE.BufferGeometry(); let v = 0, n = 0;
  const A = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), D = new THREE.BufferAttribute(dat, 4).setUsage(THREE.DynamicDrawUsage), I = new THREE.BufferAttribute(idx, 1).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', A); geo.setAttribute('dat', D); geo.setIndex(I); geo.setDrawRange(0, 6);
  /* dat: across (-1..1), how much white core, strength, 1 for the super Arc */
  const mat = glowing({ uniforms: { gain: { value: 1 } }, vertexShader: 'attribute vec4 dat; varying vec4 d; void main() { d = dat; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec4 d; uniform float gain; void main() { float x = abs(d.x), soft = pow(max(0., 1. - x), 2.), body = d.y > 0. ? smoothstep(1., .45, x) : 0., core = d.y > 0. ? smoothstep(d.y, d.y * .45, x) : 0.;
      vec3 c = mix(vec3(.03, .16, .95), vec3(.12, .4, 1.25), d.w); c = d.y > 0. ? mix(c * 1.25, vec3(1., 1.1, 1.3), core) * body : c * soft * .75; gl_FragColor = vec4(c * d.z * gain, (d.y > 0. ? body * .9 : soft * .38) * d.z); }` });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 7.85; mesh.visible = false;
  /* a ribbon along P ([x, z] each); half(i): its half width there, white(i): its core's share */
  function ribbon(P, y, half, white, str, hot) {
    const m = P.length; if (m < 2 || v + 2 * m > VERTS || n + 6 * m > idx.length) return;
    for (let i = 0; i < m; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(m - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, h = half(i);
      for (const s of [-1, 1]) { pos[v * 3] = P[i][0] - dz / l * h * s; pos[v * 3 + 1] = y; pos[v * 3 + 2] = P[i][1] + dx / l * h * s; dat[v * 4] = s; dat[v * 4 + 1] = white(i); dat[v * 4 + 2] = str; dat[v * 4 + 3] = hot; v++; }
      if (i) { idx[n++] = v - 4; idx[n++] = v - 3; idx[n++] = v - 2; idx[n++] = v - 3; idx[n++] = v - 1; idx[n++] = v - 2; } }
  }
  /* the strands: { pts, w, hit, sup, link, edge } as the game has them, px and pz their place in the scene */
  function pose(L, px, pz, y, gf, gain) {
    v = n = 0; mat.uniforms.gain.value = gain; const r = Math.floor(gf / 3), lone = 1 / Math.sqrt(Math.max(1, L.length * 0.8));
    L.forEach((a, q) => {
      const P = a.pts.map(p => [px(p[0]), pz(p[1])]), m = P.length, e = m - 1; if (m < 2) return;
      const hot = a.sup ? 1 : 0, fl = 0.78 + 0.22 * hz(q * 5 + 1, gf >> 1), thin = i => a.hit || a.link ? 1 : Math.min(1, (e - i) / (e * 0.45) + 0.12), knot = i => (((i * 4 - gf * 2.4 + q * 23) % 62) + 62) % 62 < 8 ? 1 : 0;
      /* the core: off the curve by up to 3.5 px in steps of three points, and by 1 at each; its ends stay where they are */
      const off = i => { const k = Math.floor(i / 3), f = i / 3 - k, big = (hz(k + q * 7, r) - 0.5) * (1 - f) + (hz(k + 1 + q * 7, r) - 0.5) * f; return (big * (a.link ? 5 : 7) + (hz(i + q * 3, r + 5) - 0.5) * 2.2) * Math.min(1, i / 3, (e - i) / 2); };
      const C = P.map((p, i) => { const b = P[Math.min(e, i + 1)], c = P[Math.max(0, i - 1)], dx = b[0] - c[0], dz = b[1] - c[1], l = Math.hypot(dx, dz) || 1, o = off(i); return [p[0] - dz / l * o, p[1] + dx / l * o]; });
      ribbon(P, y - 0.8, i => (a.w * 1.5 + 4 + 2 * hot) * thin(i), () => 0, fl * lone, hot); /* (many strands side by side: each a little less, or their light runs together) */
      ribbon(C, y, i => (a.w * 0.5 + 0.9 + 0.7 * knot(i)) * thin(i), i => 0.52 + 0.25 * knot(i), 1, hot);
      /* forks: from a point of the core, outward and on, thinning out */
      for (let j = 0; j < (a.link ? 1 : 3); j++) { const i = 2 + Math.floor(hz(j + q * 11, r + 9) * (m - 4)); if (i < 1 || i >= e) continue; const s = a.edge || (hz(j, r + q) > 0.5 ? 1 : -1), dx = C[i + 1][0] - C[i][0], dz = C[i + 1][1] - C[i][1], a0 = Math.atan2(dz, dx) + s * (0.5 + 0.6 * hz(j + 4, r + q)), F = [C[i]];
        for (let k = 1; k < 5; k++) { const t = a0 + (hz(k + j * 5, r + q) - 0.5) * 1.5, l = 2.6 + 2.4 * hz(k, r + j) + hot; F.push([F[k - 1][0] + Math.cos(t) * l, F[k - 1][1] + Math.sin(t) * l]); }
        ribbon(F, y - 0.1, k => 1.35 * (1 - k / 4.6), () => 0.5, 1, hot); }
    });
    mesh.visible = n > 0; geo.setDrawRange(0, n); if (n) for (const [b, k] of [[A, v * 3], [D, v * 4], [I, n]]) { b.clearUpdateRanges(); b.addUpdateRange(0, k); b.needsUpdate = true; }
  }
  return { mesh, pose, get n() { return n / 6; } };
}

export function createRay() {
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5), U = { size: { value: new THREE.Vector2(20, 100) }, w: { value: 8 }, t: { value: 0 }, f: { value: 1 }, gain: { value: 1 }, met: { value: 0 } };
  const mat = glowing({ uniforms: U, vertexShader: 'varying vec2 p; uniform vec2 size; void main() { p = vec2(position.x * size.x, -position.z * size.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, 0., -p.y, 1.); }',
    fragmentShader: `varying vec2 p; uniform vec2 size; uniform float w, t, f, gain, met;
      float h(vec2 q) { return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }
      float ns(vec2 q) { vec2 i = floor(q), k = fract(q); k = k * k * (3. - 2. * k); return mix(mix(h(i), h(i + vec2(1., 0.)), k.x), mix(h(i + vec2(0., 1.)), h(i + 1.), k.x), k.y); }
      void main() {
        float d = p.y, open = mix(.3, 1., smoothstep(0., 24., d)), gust = pow(ns(vec2(3.7, d * .022 - t * .15)), 3.) * 1.6, lick = ns(vec2(p.x < 0. ? 1. : 9., d * .09 - t * .5)) - .5;
        float u = abs(p.x) / (w * .5 * open * (1. + .1 * lick));
        float vein = ns(vec2(p.x * .55, d * .035 - t * .42)), fine = ns(vec2(p.x * 1.3 + 7., d * .08 - t * .8));
        float body = smoothstep(1.06, .9, u), heart = smoothstep(.5, .1, u + (vein - .5) * .6 - gust * .14);
        vec3 c = mix(vec3(.02, .34, .27), vec3(.05, .7, .5), smoothstep(.25, .75, vein * .6 + fine * .4 + gust * .3)); c = mix(vec3(.3, .16, .85), c, smoothstep(1., .78, u));
        c = mix(c, vec3(.95, 1.2, 1.1), heart) * (1. + .22 * gust);
        float air = u > .9 ? exp(-(u - .9) * 2.6) * (.6 + .4 * gust) : 0.; air *= smoothstep(size.x * .5, size.x * .3, abs(p.x));
        float end = smoothstep(0., 5., d) * mix(1., smoothstep(0., 6., size.y - d), met);
        gl_FragColor = vec4((c * body * gain + vec3(.2, .13, .62) * air * (1. - body) * gain) * end, (body * .94 + .25 * air * (1. - body)) * end) * mix(.55, 1., f); }` });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 7.85; mesh.visible = false;
  /* q: { w, f: its strength (1 as it is fired, falling to 0), gf, met: it ends where it meets the boss's } from (x, z) up the picture, len long */
  function pose(q, x, y, z, len, gain) { mesh.visible = !!q; if (!q) return; mesh.position.set(x, y, z); U.size.value.set(q.w * 2 + 16, len); U.w.value = q.w; U.t.value = q.gf % 5000; U.f.value = q.f; U.met.value = q.met ? 1 : 0; U.gain.value = gain; }
  return { mesh, pose };
}
