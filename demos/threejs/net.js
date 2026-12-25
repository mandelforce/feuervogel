/* Three.js demo: how much is drawn of what (used by canyon.js, coast3d.js, models.js, main.js). No picture changes by it, or not so that one sees it:
     netIndex  the ground's net, fine where the land bends and coarse where it is flat. A net of right triangles, each halved only where a point left out would lie too far off: no gaps between coarse and fine
     sunward   what a mesh that stands still sends into the shadow map: only the faces turned from the sun (the others the map leaves out anyway), as a second list behind the first in its index
     lightShadows  the switch: a geometry whose userData.shadow is { start, count } draws that part of itself into the shadow map
   Plain arrays, no Three.js: tests/net.test.mjs */

/* need: which points of a net ni x nj (cells of one size, nj - 1 = T cells to a tile, a power of two; (ni - 1) a multiple of T) must stay. off(a, b, m): how far point m lies off the middle of a and b, in units of what may be left out (> 1: it stays) */
export function netNeed(ni, nj, off) {
  const T = nj - 1, need = new Uint8Array(ni * nj), at = (i, j) => j * ni + i, mark = (i, j) => { if (i >= 0 && j >= 0 && i < ni && j < nj) need[at(i, j)] = 1; };
  for (let j = 0; j < nj; j += T) for (let i = 0; i < ni; i += T) mark(i, j);
  for (let s = 1; s < T; s *= 2) {
    /* the middles of edges: between two points s away; they need the middles of the squares on both sides */
    for (let j = 0; j < nj; j += s) for (let i = (j / s) % 2 ? 0 : s; i < ni; i += 2 * s) { const q = at(i, j), up = (j / s) % 2 === 1; if (!need[q] && off(up ? at(i, j - s) : q - s, up ? at(i, j + s) : q + s, q) > 1) need[q] = 1; if (need[q]) { if (up) { mark(i - s, j); mark(i + s, j); } else { mark(i, j - s); mark(i, j + s); } } }
    /* the middles of squares: on the diagonal of the square twice as wide; they need its two other corners */
    for (let j = s; j < nj; j += 2 * s) for (let i = s; i < ni; i += 2 * s) { const q = at(i, j), d = ((i - s) / (2 * s) + (j - s) / (2 * s)) % 2 ? 1 : -1; /* (its corners i - s, j + d s and i + s, j - d s are the diagonal's ends) */
      if (!need[q] && off(at(i - s, j + d * s), at(i + s, j - d * s), q) > 1) need[q] = 1; if (need[q]) { mark(i - s, j - d * s); mark(i + s, j + d * s); } }
  }
  return need;
}
/* its triangles, facing up (x to the right, j down the picture): a list of points */
export function netIndex(ni, nj, need, out = []) {
  const T = nj - 1, at = (i, j) => j * ni + i;
  /* a, b the long side's ends, c the corner across it */
  const go = (ai, aj, bi, bj, ci, cj) => { const mi = (ai + bi) / 2, mj = (aj + bj) / 2; if (Number.isInteger(mi) && Number.isInteger(mj) && need[at(mi, mj)]) { go(ci, cj, ai, aj, mi, mj); go(bi, bj, ci, cj, mi, mj); } else out.push(at(ai, aj), at(bi, bj), at(ci, cj)); };
  for (let i = 0; i + T < ni; i += T) if ((i / T) % 2) { go(i, 0, i + T, T, i + T, 0); go(i + T, T, i, 0, i, T); } else { go(i, T, i + T, 0, i, 0); go(i + T, 0, i, T, i + T, T); }
  return out;
}

/* of the triangles in idx, those a sun in direction L (to it; any length) does not see, or hardly: `slack` for a sun that moves a little */
export function sunward(pos, idx, L, slack = 0.22) {
  const l = Math.hypot(...L), x = L[0] / l, y = L[1] / l, z = L[2] / l, out = [];
  for (let t = 0; t < idx.length; t += 3) { const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * x + ny * y + nz * z <= slack * Math.hypot(nx, ny, nz)) out.push(idx[t], idx[t + 1], idx[t + 2]); }
  return out;
}
/* the index of both: all of idx for the picture, then what the shadow map gets */
export function withShadow(g, pos, idx, L, Attr, slack) {
  const n = idx.length, dark = sunward(pos, idx, L, slack), A = pos.length / 3 > 65535 ? new Uint32Array(n + dark.length) : new Uint16Array(n + dark.length); A.set(idx); A.set(dark, n);
  g.setIndex(new Attr(A, 1)); g.setDrawRange(0, n); g.userData.shadow = { start: n, count: dark.length }; return g;
}

export function lightShadows(Object3D) {
  Object3D.prototype.onBeforeShadow = function (r, o, c, sc, g) { const s = g.userData.shadow; if (!s) return; const d = g.drawRange; s.was = d.start; s.n = d.count; d.start = s.start; d.count = s.count; };
  Object3D.prototype.onAfterShadow = function (r, o, c, sc, g) { const s = g.userData.shadow; if (!s) return; g.drawRange.start = s.was; g.drawRange.count = s.n; };
}

/* a thing drawn many times over (InstancedMesh) throws its shadow with a material of its own. three.js has one for all, and chooses its shader anew at every change from such a thing to a single one and back, many times a frame. make: gives a new one.
   (What has holes in it, by its picture, keeps the variant three.js makes for it) */
export function manyShadows(InstancedMesh, make) {
  const own = [null, null], holes = m => Array.isArray(m) || m.alphaTest > 0 || m.alphaMap || m.displacementMap;
  Object.defineProperty(InstancedMesh.prototype, 'customDepthMaterial', { configurable: true, set(v) { this.ownDepth = v; }, get() { if (this.ownDepth || !this.material || holes(this.material)) return this.ownDepth; const k = this.instanceColor ? 1 : 0; return own[k] || (own[k] = make()); } });
}
