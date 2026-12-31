/* The ships' wakes on level 1's sea (used by main.js, read by water.js). A wake is foam lying on the water: each ship leaves a trail where it goes, and the trail stays there,
   spreads and fades, whatever the ship does next. Turning, it leaves a curve behind it; going astern (the Iron Leviathan backs away from the player), the foam lies before its bow;
   sunk or gone, its wake is still there for a while.
   Two trails a ship: from the end that goes first, whichever that is, the two arms of its bow wave; from the other end the churned water. They are drawn from above as strips into a small
   picture of the water round the view: red the arms, green the churn. The sea's shader reads that once a point, whatever the number of ships. */
import * as THREE from 'three';

const NP = 2600, LONG = 260, { hypot, exp, max, min } = Math;
const VERT = `attribute vec4 aS; attribute vec4 aW; varying vec4 vS; varying vec4 vW; uniform vec4 uBox;
void main(){ vS = aS; vW = aW; vec2 q = (position.xz - uBox.xy)/uBox.zw; gl_Position = vec4(q*2. - 1., 0., 1.); }`;
/* vS: across, how far it has run since, strength, arms (0) or churn (1); vW: half the ship's width, its size, how narrow the end is that leaves the churn */
const FRAG = `varying vec4 vS; varying vec4 vW;
void main(){ float s = abs(vS.x), d = vS.y, w = vW.x, k = vW.y; vec2 r = vec2(0.);
  if (vS.w < .5) { float arm = w*smoothstep(0., w*2., d) + max(0., d - w)*.2/k; r.x = exp(-pow((s - arm)/(1.4*k + d*.018), 2.))*smoothstep(0., 3., d)*exp(-d/(85.*k)); }
  else r.y = exp(-pow(s/(w*mix(vW.z, .75, smoothstep(0., w*1.5, d)) + d*.07), 2.))*exp(-d/(60.*k));
  gl_FragColor = vec4(r*vS.z, 0., 1.); }`;

export function makeWakes() {
  const ships = new Map(), rt = new THREE.WebGLRenderTarget(512, 1024, { depthBuffer: false }), box = new THREE.Vector4(0, 0, 1, 1), geo = new THREE.BufferGeometry(), at = (n, k) => { const a = new THREE.BufferAttribute(new Float32Array(NP * 2 * k), k); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(n, a); return a; };
  const P = at('position', 3), A = at('aS', 4), B = at('aW', 4), ix = new Uint16Array(NP * 6), scene = new THREE.Scene(), cam = new THREE.Camera(), keep = new THREE.Color(), black = new THREE.Color(0);
  geo.setIndex(new THREE.BufferAttribute(ix, 1).setUsage(THREE.DynamicDrawUsage));
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uBox: { value: box } }, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }));
  mesh.frustumCulled = false; scene.add(mesh);
  const newRun = (T, gf) => { const R = { gf, arms: [], churn: [], ends: null, dir: T.dir, live: true, far: [0, 0] }; T.runs.push(R); return R; };
  return {
    ships, rt, box,
    /* a ship at (x, z), heading (hx, hz), half its length and width; on: how much wake it makes (0 .. 1); tip: how narrow its bow is, for the churn when it goes astern; steady: its speed, for one that holds one course and has long been under way (the carrier; the game draws it smaller and smaller as the ship climbs, so its wake is laid out anew each time) */
    put(id, x, z, hx, hz, len, wid, on, gf, { tip = 0.3, steady = 0, anew = false } = {}) {
      const k = max(1, len / 46); let T = ships.get(id);
      if (T && T.gf === gf) return; if (T && (gf < T.gf || gf - T.gf > 40)) { ships.delete(id); T = null; } if (anew) { ships.delete(id); T = null; } /* (it swings round with the whole sea: laid out straight each time) */
      if (!T || steady) { ships.set(id, T = { x, z, gf, v: steady, g: 0, dir: 1, runs: [], k, wid, tip, steady });
        if (steady) { const R = newRun(T, gf); for (const [L, s] of [[R.arms, 1], [R.churn, -1]]) for (let i = 65; i >= 0; i--) { const d = i * 4 * k; L.push({ x: x + hx * (len * s - d), z: z + hz * (len * s - d), gf: gf - d / steady, v: steady, g: on }); } }
        return; }
      const dt = gf - T.gf, vx = (x - T.x) / dt, vz = (z - T.z) / dt, sp = hypot(vx, vz); T.x = x; T.z = z; T.gf = gf; T.k = k; T.wid = wid;
      if (sp > 6) { T.runs.forEach(R => { R.live = false; }); return; } /* (set down elsewhere: it did not sail there) */
      const q = 1 - 0.9 ** dt; T.v += (sp - T.v) * q; 
      const along = vx * hx + vz * hz; T.a = (T.a || 0) + (along - (T.a || 0)) * q; if (T.a * T.dir < -0.03) { T.dir = -T.dir; T.g = 0; for (const R of T.runs) { R.live = false; R.end = R.end || gf; } } /* (now it goes the other way) */
      const way = min(1, max(0, (Math.abs(T.a) * k - 0.1) / 0.22)); T.g += (on * way - T.g) * (1 - 0.95 ** dt); /* (one that is held up and jostles on the spot makes none) */
      let R = T.runs[T.runs.length - 1]; if (!R || !R.live) R = newRun(T, gf);
      R.ends = [[x + hx * len * T.dir, z + hz * len * T.dir], [x - hx * len * T.dir, z - hz * len * T.dir]];
      [R.arms, R.churn].forEach((L, i) => { const [px, pz] = R.ends[i], l = L[L.length - 1]; if (!l || hypot(px - l.x, pz - l.z) >= 4 * min(k, 2)) L.push({ x: px, z: pz, gf, v: max(0.12, T.v), g: T.g * min(1, R.far[i]++ / 12) }); }); /* (it begins faintly) */
    },
    /* the sea swings round (main.js): what was left behind goes with it, and thins out; but for the ship `but` */
    swing(go, but, gf) { for (const [id, T] of ships) if (id !== but) for (const R of T.runs) { R.live = false; R.end = R.end || gf; R.arms.forEach(go); R.churn.forEach(go); } },
    /* its shader made ready before play */
    warm(renderer) { const was = renderer.getRenderTarget(); renderer.setRenderTarget(rt); geo.setDrawRange(0, 6); renderer.render(scene, cam); renderer.setRenderTarget(was); this.blank = false; },
    /* the picture for this frame: the water about (cx, cz), w by h */
    draw(renderer, cx, cz, w, h, gf) {
      const tx = w / rt.width, tz = h / rt.height; box.set(Math.floor((cx - w / 2) / tx) * tx, Math.floor((cz - h / 2) / tz) * tz, w, h); /* (in whole steps of its points: no shimmer) */
      let n = 0, m = 0;
      for (const [id, T] of ships) {
        if (gf < T.gf) { ships.delete(id); continue; }
        for (const R of T.runs) for (const churn of [0, 1]) {
          const L = churn ? R.churn : R.arms; while (L.length && ((gf - L[0].gf) * L[0].v > LONG * T.k || L[0].z > box.y + h + 90)) L.shift();
          const head = R.live && T.gf === gf && R.ends ? { x: R.ends[churn][0], z: R.ends[churn][1], gf, v: T.v, g: T.g * min(1, R.far[churn] / 12) } : null, N = L.length + (head ? 1 : 0), pt = i => i < L.length ? L[i] : head; if (N < 2 || n + N > NP) continue;
          let ux = 0, uz = 1;
          for (let i = 0; i < N; i++) { const p = pt(i), a = pt(max(0, i - (i === N - 1 ? 2 : 1))), b = pt(min(N - 1, i + 1)), l = hypot(b.x - a.x, b.z - a.z); if (l > 0.5) { ux = (b.x - a.x) / l; uz = (b.z - a.z) / l; }
            const age = gf - p.gf, d = age * p.v, wd = T.wid, s = churn ? 2.2 * (wd * 0.75 + d * 0.07) : wd * min(1, d / wd) + max(0, d - wd) * 0.2 / T.k + 3 * (1.4 * T.k + d * 0.018), g = p.g * (T.steady ? 1 : exp(-age / (600 * T.k))) * min(1, (LONG * T.k - d) / 40) * (R.end ? min(1, (N - 1 - i) / 8 + exp((R.end - gf) / 30)) : 1); /* (a trail that has ended thins out there) */
            for (const e of [-1, 1]) { const o = n * 2 + (e > 0 ? 1 : 0); P.setXYZ(o, p.x + uz * s * e, 0, p.z - ux * s * e); A.setXYZW(o, s * e, d, max(0, g), churn); B.setXYZW(o, wd, T.k, R.dir < 0 ? T.tip : 0.75, 0); }
            if (i) { const o = n * 2; ix[m++] = o - 2; ix[m++] = o - 1; ix[m++] = o; ix[m++] = o; ix[m++] = o - 1; ix[m++] = o + 1; } n++; }
        }
        T.runs = T.runs.filter(R => R.live || R.arms.length > 1 || R.churn.length > 1); if (T.gf !== gf && !T.runs.some(R => R.arms.length > 1 || R.churn.length > 1)) ships.delete(id);
      }
      if (!m && !this.points && this.blank) return; this.blank = !m; /* (no wakes, and the picture is empty already) */
      for (const [a, k] of [[P, 6], [A, 8], [B, 8], [geo.index, 0]]) { a.clearUpdateRanges(); a.addUpdateRange(0, k ? n * k : m); a.needsUpdate = m > 0; } geo.setDrawRange(0, m); this.points = n;
      const a = renderer.getClearAlpha(), was = renderer.getRenderTarget(); renderer.getClearColor(keep); renderer.setClearColor(black, 1); renderer.setRenderTarget(rt); renderer.clear(); if (m) renderer.render(scene, cam); renderer.setRenderTarget(was); renderer.setClearColor(keep, a);
    },
    clear() { ships.clear(); },
  };
}
