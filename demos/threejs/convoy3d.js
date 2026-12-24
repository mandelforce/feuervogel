/* Feuervogel 3D: the people of the convoys drawn (their rules: CONVOY in bridge.js): the thin tracers that hurt nobody (pale, small, they fade out before they get near), the RPG on its man's shoulder and the blinking ring
   under him that says this one does kill. */
import * as THREE from 'three';
const TAU = Math.PI * 2;
export function createConvoy(c) {
  let tr = null, tube, rings; const M = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'), S = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), C = new THREE.Color();
  function build() {
    tr = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.5, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false }), 40); tube = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.75, 0.75, 9, 8).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x4a4a35, roughness: 0.8 }), 4); tube.castShadow = true;
    const g = document.createElement('canvas'); g.width = g.height = 64; const x = g.getContext('2d'); for (const [w, s] of [[10, 'rgba(50,8,4,0.8)'], [5, '#ff5a26']]) { x.lineWidth = w; x.strokeStyle = s; x.beginPath(); x.arc(32, 32, 25, 0, TAU); x.stroke(); } const t = new THREE.CanvasTexture(g); t.colorSpace = THREE.SRGBColorSpace;
    rings = Array.from({ length: 2 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); m.renderOrder = 6.5; m.visible = false; return m; }); for (const m of [tr, tube]) m.frustumCulled = false;
  }
  function frame(root) {
    const L = c.B().pots(), R = c.B().rpgMen(), gf = c.info().gf; if (!tr) { if (!L.length && !R.length) return; build(); } if (tr.parent !== root) root.add(tr, tube, ...rings);
    tr.count = 0; for (const s of L) { if (tr.count >= 40) break; const u = s.t / s.n, x = c.X3(s.x + (s.tx - s.x) * u), z = s.wy + (s.twy - s.wy) * u, y0 = Math.max(c.hAt(s.x, s.wy), 0.3) + 5, dy = c.FLY - 6 - y0, d = Math.hypot(s.tx - s.x, s.twy - s.wy), k = 1 - Math.max(0, u - 0.55) / 0.35; if (k <= 0) continue; E.set(-Math.atan2(dy, d), Math.atan2(s.tx - s.x, s.twy - s.wy), 0); tr.setMatrixAt(tr.count, M.compose(P.set(x, y0 + dy * u, z), Q.setFromEuler(E), S.set(k, k, k))); tr.setColorAt(tr.count++, C.setRGB(0.85, 0.78, 0.55)); }
    tr.visible = tr.count > 0; if (tr.visible) { tr.instanceMatrix.needsUpdate = true; tr.instanceColor.needsUpdate = true; }
    tube.count = 0; rings.forEach((m, i) => { const r = R[i]; m.visible = !!r && r.aim; if (!r) return; const y = Math.max(c.hAt(r.x, r.wy), 0.3), h = Math.PI / 2 - r.a; E.set(r.aim ? -0.5 : 0, h, 0); tube.setMatrixAt(tube.count++, M.compose(P.set(c.X3(r.x) - Math.cos(h) * 1.6, y + 7.2, r.wy + Math.sin(h) * 1.6), Q.setFromEuler(E), S.set(1, 1, 1)));
      if (m.visible) { const k = 34 - 16 * r.wind; m.position.set(c.X3(r.x), y + 1, r.wy); m.scale.set(k, 1, k); m.material.opacity = r.wind > 0.5 && (gf >> 2) & 1 ? 0.45 : 1; } });
    tube.visible = tube.count > 0; tube.instanceMatrix.needsUpdate = true;
  }
  function event(e) { const X = c.X3(e.x), y = Math.max(c.hAt(e.x, e.wy), 0.3) + 6; for (let k = 0; k < 9; k++) c.smoke.add({ x: X, y, z: e.wy, vx: -Math.cos(e.a) * Math.random() * 1.6, vy: Math.random() * 0.3, vz: -Math.sin(e.a) * Math.random() * 1.6, life: 26 + Math.random() * 20, s0: 2, s1: 9, c: f => [0.75, 0.72, 0.66, 0.55 * (1 - f)], drag: 0.92, air: true }); c.flash(e.x, e.wy, y + 3, 700, 5); }
  function reset() { if (tr) for (const m of [tr, tube, ...rings]) m.visible = false; }
  function warm() { if (!tr) build(); for (const m of [tr, tube]) m.count = 0; tr.setColorAt(0, C.set(1, 1, 1)); return [tr, tube, rings[0]]; } /* (as in landing3d.js) */
  return { frame, event, reset, warm, get rings() { return rings; } };
}
