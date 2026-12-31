/* Feuervogel 3D: mist that lies over a stretch of low ground (level 3's flooded land, level 4's moor): one sheet, its banks drift. mist(color) -> { mesh, set(x, wy, w, h, y), tick(t, k) } */
import * as THREE from 'three';
export function mist(color, dense = 0.6) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { uT: { value: 0 }, uK: { value: dense }, uC: { value: new THREE.Color(...color) }, uS: { value: new THREE.Vector2(1, 1) } },
    vertexShader: 'varying vec2 vU, vP; uniform vec2 uS; void main(){ vU = uv; vP = uv * uS; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vU, vP; uniform float uT, uK; uniform vec3 uC; float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + vec2(1., 1.)), f.x), f.y); }
      void main(){ vec2 p = vP * vec2(.011, .021) + vec2(uT * .035, 0.); float a = n2(p) * .55 + n2(p * 2.3 + vec2(uT * .05, 4.)) * .3 + n2(p * 5.1 + 9.) * .15; a = smoothstep(.40, .72, a); vec2 e = smoothstep(vec2(0.), vec2(.10, .22), vU) * smoothstep(vec2(0.), vec2(.10, .22), 1. - vU); gl_FragColor = vec4(uC, a * uK * e.x * e.y); }` });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m); mesh.renderOrder = 3; mesh.visible = false; mesh.frustumCulled = false;
  return { mesh, set(x, wy, w, h, y) { mesh.position.set(x, y, wy); mesh.scale.set(w, 1, h); m.uniforms.uS.value.set(w, h); }, tick(t, on = true) { mesh.visible = on; m.uniforms.uT.value = t; } };
}
