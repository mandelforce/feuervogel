/* Three.js demo: the title screen. A scene of its own, drawn in place of the level that waits behind it: the ship over the open sea at dusk, the camera
   going slowly round it, and the game's logo (its own letters: bridge.js, B.logo) as solid blocks that hang in front of the camera.
   The buttons over it are page elements (#title, ui.css). START is also the tap that an iPhone needs before it lets a page make a sound. */
import * as THREE from 'three';

const SUN = new THREE.Vector3(-0.42, 0.075, -1).normalize(), SEA = -26;
const SKY = `
  vec3 dusk(vec3 d) {
    float h = max(d.y, 0.), s = max(dot(d, uSun), 0.), side = .5 + .5 * dot(normalize(d.xz + 1e-5), normalize(uSun.xz));
    vec3 low = mix(vec3(.17, .10, .34), vec3(.95, .34, .12), side * side), c = mix(low, vec3(.13, .08, .30), smoothstep(0., .22, h));
    c = mix(c, vec3(.018, .03, .10), smoothstep(.15, .75, h));
    return c + vec3(1., .5, .16) * (pow(s, 24.) * .35 + pow(s, 260.) * .8);
  }`;
const VERT = 'varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';

const lin = c => new THREE.Color(c);
/* rows of dots ('1' or '#') as blocks: at(row) the face's colour, side the colour of what stands behind it */
function blocks(rows, x0, y0, k, depth, at, side, out) {
  rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) {
    if (r[i] !== '1' && r[i] !== '#') continue;
    const has = (a, b) => rows[b] && (rows[b][a] === '1' || rows[b][a] === '#'), x = x0 + i * k, y = y0 - j * k, [c0, c1] = at(j), s = lin(side), under = lin(side).multiplyScalar(0.45), top = lin(side).multiplyScalar(1.7);
    const quad = (p, a, b) => { for (const n of [0, 1, 2, 0, 2, 3]) { out.pos.push(...p[n]); const c = n < 2 ? a : b; out.col.push(c.r, c.g, c.b); } }, z = -depth;
    { const o = 1.3, e = z - 0.05, ink = lin('#0c0818'); quad([[x - o, y + o, e], [x + k + o, y + o, e], [x + k + o, y - k - o, e], [x - o, y - k - o, e]], ink, ink); } /* (a dark rim behind it) */
    quad([[x, y, 0], [x + k, y, 0], [x + k, y - k, 0], [x, y - k, 0]].reverse(), c1, c0);
    if (!has(i, j - 1)) quad([[x, y, 0], [x + k, y, 0], [x + k, y, z], [x, y, z]], top, s);
    if (!has(i, j + 1)) quad([[x, y - k, 0], [x + k, y - k, 0], [x + k, y - k, z], [x, y - k, z]], under, under);
    if (!has(i - 1, j)) quad([[x, y, 0], [x, y - k, 0], [x, y - k, z], [x, y, z]], s, under);
    if (!has(i + 1, j)) quad([[x + k, y, 0], [x + k, y - k, 0], [x + k, y - k, z], [x + k, y, z]], s, under);
  } });
}
const THREE_D = [['11110', '00001', '00001', '01110', '00001', '00001', '11110'], ['11110', '10001', '10001', '10001', '10001', '10001', '11110']];
const word = L => [0, 1, 2, 3, 4, 5, 6].map(j => L.map(q => q[j]).join('0'));

/* the logo, 128 wide, its middle at 0, laid out as on the 2D title: the two words, the three signs (hi no tori, bird of fire) down the left side, 3D at the lower right */
function logo({ font, kanji }) {
  const out = { pos: [], col: [] }, K = 3.7, chrome = j => [['#ffffff', '#cfeaff'], ['#cfeaff', '#9cc8f2'], ['#86b4e8', '#4a72c0'], ['#3a5aa8', '#241848'], ['#6a4a0c', '#b88a1c'], ['#d0a020', '#f4d050'], ['#f4d050', '#fff0a0']][j].map(lin);
  const W = [...'FEUER'].map(c => font[c]), V = [...'VOGEL'].map(c => font[c]), x = 64 - 29 * K, h = 7 * K;
  blocks(word(W), x, h + 3, K, 7, chrome, '#4a30a0', out); blocks(word(V), x, -1, K, 7, chrome, '#4a30a0', out);
  let y = h; for (const rows of kanji) { const k = 0.8, w = rows[0].length * k; blocks(rows, -55 - w / 2, y, k, 1.6, () => [lin('#d8f2ff'), lin('#d8f2ff')], '#34226a', out); y -= rows.length * k + 3.6; }
  blocks(word(THREE_D), 64 - 11 * 2, -h - 6, 2, 4, j => [lin('#a8f6dc').lerp(lin('#2fae92'), j / 7), lin('#a8f6dc').lerp(lin('#2fae92'), (j + 1) / 7)], '#135a54', out);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(out.col, 3));
  const u = { uGlint: { value: -200 } };
  return { u, mesh: new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 color; varying vec3 vC, vP; void main() { vC = color; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    /* (a glint runs over the faces now and then) */
    fragmentShader: 'uniform float uGlint; varying vec3 vC, vP; void main() { float d = vP.x + vP.y * .5 - uGlint, g = vP.z > -.01 ? smoothstep(5., 3., abs(d)) + .5 * smoothstep(2., 1., abs(d + 10.)) : 0.; gl_FragColor = vec4(mix(vC, vec3(1.), clamp(g, 0., 1.) * .85), 1.); }' })) };
}

export function createTitle({ ship, art, cloudTex, calm }) {
  const scene = Object.assign(new THREE.Scene(), { environmentIntensity: 0.6 }), camera = new THREE.PerspectiveCamera(38, 0.5, 1, 9000), U = { uSun: { value: SUN }, uT: { value: 0 } }; scene.add(camera);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(6000, 32, 24), new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, depthWrite: false, vertexShader: VERT,
    fragmentShader: 'uniform vec3 uSun; varying vec3 vP;' + SKY + `
      float hash(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main() { vec3 d = normalize(vP), c = dusk(d); vec3 q = d * 190., f = fract(q) - .5; float n = hash(floor(q)); c += vec3(.8, .9, 1.) * step(.988, n) * smoothstep(.22, .05, length(f)) * smoothstep(.12, .5, d.y); gl_FragColor = vec4(c, 1.); }` }));
  sky.renderOrder = -2; scene.add(sky);
  /* the sea: small waves that run past below, the sky in it, and the sun's path on the water */
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(12000, 12000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT,
    fragmentShader: 'uniform vec3 uSun; uniform float uT; varying vec3 vP;' + SKY + `
      vec2 wave(vec2 p, vec2 k, float w) { float a = dot(p, k) + uT * w; return k * cos(a + 1.3 * sin(dot(p, k.yx * vec2(-.37, .41)) + uT * w * .6)); }
      void main() {
        vec3 to = vP - cameraPosition; float far = length(to); vec3 d = to / far; vec2 p = vP.xz + vec2(0., -uT * 42.);
        vec2 s = (wave(p, vec2(.021, .034), .7) * 1.5 + wave(p, vec2(-.045, .052), 1.) * .9 + wave(p, vec2(.061, -.013), .9)) * smoothstep(1500., 120., far) + (wave(p, vec2(.13, .09), 1.6) * .5 + wave(p, vec2(-.11, .21), 1.9) * .35) * smoothstep(900., 150., far) + (wave(p, vec2(.41, .33), 2.6) + wave(p, vec2(-.52, .27), 3.1)) * .1 * smoothstep(380., 60., far);
        vec3 n = normalize(vec3(-s.x, 1., -s.y)), r = reflect(d, n); r.y = abs(r.y) + .02; r = normalize(r);
        float f = .04 + .96 * pow(1. - max(dot(-d, n), 0.), 4.);
        vec3 c = mix(vec3(.008, .035, .085) + vec3(.0, .03, .05) * (n.x + n.z + .3), dusk(r) * .8, clamp(f, 0., 1.));
        c += vec3(1.5, .72, .24) * pow(max(dot(r, uSun), 0.), 180.) * smoothstep(3500., 300., far);
        gl_FragColor = vec4(mix(c, dusk(normalize(vec3(d.x, .004, d.z))), smoothstep(700., 4200., far)), 1.);
      }` }));
  sea.position.y = SEA; sea.renderOrder = -1; sea.material.depthWrite = false; /* (so it cuts no cloud) */ scene.add(sea);
  scene.add(new THREE.HemisphereLight(0x9aa8ff, 0x203a5a, 1.2)); const sun = new THREE.DirectionalLight(0xffa060, 2); sun.position.copy(SUN).setY(0.5).multiplyScalar(100); scene.add(sun);
  const key = new THREE.DirectionalLight(0xdfe8ff, 0.8); camera.add(key, key.target); key.position.set(30, 50, 10); key.target.position.set(0, 0, -100);
  scene.add(ship); const clouds = [];
  for (let i = 0; i < 9; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, color: 0xb89ad0 })), k = 60 + (i * 37) % 60; s.scale.set(k * 1.7, k * 0.6, 1); s.userData = { x: (i % 2 ? 1 : -1) * (55 + (i * 53) % 130), z: i * 90 }; s.position.y = SEA + 6 + (i * 5) % 8; scene.add(s); clouds.push(s); }
  const L = logo(art); camera.add(L.mesh); let t = 0, first = true;

  function resize(w, h, uiTop) {
    camera.aspect = w / h; const wide = 58; camera.fov = Math.min(62, 2 * Math.atan(wide / 2 / 104 / camera.aspect) * 180 / Math.PI); camera.updateProjectionMatrix();
    /* the logo: 78 % of the width, its middle a quarter down (lower under a phone's notch); on a wide, low screen as high as fits */
    const D = 26, vh = 2 * D * Math.tan(camera.fov * Math.PI / 360), k = Math.min(vh * camera.aspect * 0.78 / 128, vh * 0.3 / 72); L.mesh.scale.setScalar(k); L.mesh.userData.y = vh * (0.5 - Math.max(0.235, uiTop / h + 0.15)); L.mesh.position.set(0, L.mesh.userData.y, -D);
  }
  /* one picture; dt in seconds (calm, for who asked their device for less motion: the ship and the camera hold still) */
  function frame(dt) {
    t += calm && !first ? dt * 0.15 : dt; first = false; U.uT.value = t;
    const a = calm ? 0.6 : 0.6 + t * 0.13, y = 66 + 12 * Math.sin(calm ? 0 : t * 0.11), R = Math.sqrt(104 * 104 - y * y), bank = calm ? 0 : Math.sin(t * 0.5);
    camera.position.set(Math.sin(a) * R, y, Math.cos(a) * R); camera.lookAt(0, 0, 0);
    ship.position.set(0, calm ? 0 : Math.sin(t * 0.9) * 0.9, 0); ship.userData.body.rotation.set(calm ? 0 : 0.04 * Math.sin(t * 0.7), -bank * 0.08, -bank * 0.3, 'YXZ');
    if (ship.userData.pose) ship.userData.pose({ turn: bank * 0.6, speed: 0.4 * Math.sin(t * 0.33), heat: 0.4, t: t * 60 });
    for (const f of ship.userData.flames) f.scale.set(1, 1, 0.8 + 0.25 * Math.sin(t * 54 + f.position.x));
    for (const c of clouds) { const z = ((c.userData.z + t * 42) % 810) - 540; c.position.x = c.userData.x; c.position.z = z; c.material.opacity = 0.3 * Math.min(1, (z + 540) / 160, (270 - z) / 160); }
    const g = L.mesh; if (!calm) { g.rotation.set(0.05 + Math.sin(t * 0.6) * 0.05, Math.sin(t * 0.45) * 0.2, 0); g.position.y = g.userData.y + Math.sin(t * 0.8) * 0.06; L.u.uGlint.value = (t % 6) * 160 - 160; }
  }
  return { scene, camera, resize, frame };
}
