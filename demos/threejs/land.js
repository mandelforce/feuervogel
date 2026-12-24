/* Feuervogel 3D: the countryside of level 1, laid over the game's own ground (main.js builds the ground itself).
     trees      the ones the game has, in two crown shapes with trunks, no two quite alike; by a road or the railway only low bushes
     hedges     low bushes along the edges of the fields
     deco       stooks and haystacks on the wheat, fences and telegraph poles by the road: one mesh a chunk
     hills      a gentle rise of the meadows, none at the water
     traces     what the fight leaves: trees a tank ran down, burnt stumps, craters, ruins that smoke for a while; and the dust behind vehicles
   Looks only: nothing here reaches the game. Kept cheap: at most four more things to draw a chunk, the traces in rings of a fixed size.
   c: what main.js lends { W, CH, hash, vnoise, clamp, rnd, hAt, smoke, wall, tree (materials), root(), B(), K(), chunks, gf() } */
import * as THREE from 'three';

const TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0);
const LANE_LOOK = 16, TANK_ROOM = 10; /* (TANK_ROOM: from a road's edge to the nearest tall crown: a tank's overhang, and the crown's lean in the tilted view) */
const HILL = 6;                       /* the highest rise */
const POLE = 32;                      /* from pole to pole */
const STUMPS = 160, CRATERS = 48, SMOKES = 10;

/* geometries merged into one, each part { g, c: its colour (it multiplies the instance's) } */
function merged(parts) {
  const pos = [], nor = [], col = [];
  for (const { g, c } of parts) { const q = g.index ? g.toNonIndexed() : g; q.computeVertexNormals(); pos.push(...q.attributes.position.array); nor.push(...q.attributes.normal.array); for (let i = 0; i < q.attributes.position.count; i++) col.push(...c); }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); m.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return m;
}
/* a ball of leaves, a little uneven: every corner moved by its own place */
function leaves(r, sy, x, y, z) {
  const g = new THREE.IcosahedronGeometry(1, 0), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) { const k = 1 + 0.16 * Math.sin(a.getX(i) * 5.1 + a.getY(i) * 7.3 + a.getZ(i) * 3.7 + x * 9); a.setXYZ(i, a.getX(i) * k * r + x, a.getY(i) * k * r * sy + y, a.getZ(i) * k * r + z); }
  return g;
}
const BARK = [1.3, 0.42, 0.7];
/* the plants, 1 wide each way from the stem, standing on 0 */
const GEO = {
  round: merged([{ g: leaves(0.92, 0.9, 0, 1.05, 0), c: [1, 1, 1] }, { g: leaves(0.55, 0.85, 0.42, 0.85, 0.34), c: [1.12, 1.1, 1] }, { g: new THREE.CylinderGeometry(0.12, 0.17, 0.6, 4, 1, true).translate(0, 0.25, 0), c: BARK }]),
  broad: merged([{ g: leaves(0.72, 0.85, -0.3, 1.0, -0.1), c: [1, 1, 1] }, { g: leaves(0.64, 0.85, 0.42, 0.95, -0.24), c: [0.9, 0.94, 0.95] }, { g: leaves(0.58, 0.8, 0.1, 0.9, 0.46), c: [1.14, 1.1, 1] }, { g: new THREE.CylinderGeometry(0.13, 0.2, 0.6, 4, 1, true).translate(0, 0.25, 0), c: BARK }]),
  bush: merged([{ g: leaves(1, 0.62, 0, 0.35, 0), c: [1, 1, 1] }]),
};
export const landGeos = new Set(Object.values(GEO));

export function createLand(c) {
  const { W, CH, hash, vnoise, clamp, rnd, hAt } = c, X3 = x => x - W / 2;
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), q5 = new THREE.Quaternion(), v = new THREE.Vector3(), s3 = new THREE.Vector3(), ax = new THREE.Vector3(), col = new THREE.Color(), GONE = new THREE.Matrix4().makeScale(0, 0, 0);
  const planOf = p => { const ci = c.B().chunkInfo(p); return ci && ci.plan ? c.B().plan() : null; };

  /* ================= the ground's kinds */
  function planAt(PL, x, wy) { const y = PL.planY0 - Math.round(wy); x = Math.round(x); return y < 0 || y >= PL.plan.L || x < 0 || x >= PL.plan.W ? -1 : PL.plan.K[y * PL.plan.W + x]; }
  /* how far (x, wy) is from the edge of the nearest road or rail, up to LANE_LOOK px: the older ground gives their lines, the level plan its terrain kinds */
  function laneDist(PL, x, wy) {
    if (!PL) { const l = c.B().lines(wy); let d = Math.abs(x - l.road) - l.half; for (const rx of l.rails) d = Math.min(d, Math.abs(x - rx) - 6); return d; }
    const K = c.K(), lane = k => k >= 0 && (k === K.ROAD || k === K.STREET || k === K.RUNWAY || k === K.APRON || k === K.RAIL || k === K.BRIDGE);
    if (lane(planAt(PL, x, wy))) return 0;
    for (let d = 2; d <= LANE_LOOK; d += 2) for (let a = 0; a < 8; a++) if (lane(planAt(PL, x + Math.cos(a * TAU / 8) * d, wy + Math.sin(a * TAU / 8) * d))) return d;
    return LANE_LOOK;
  }
  /* the field at (x, wy): its number, or null where there is none */
  function fieldAt(PL, x, wy) {
    if (x < 0 || x >= W) return null;
    if (!PL) return c.B().field(x, wy);
    if (planAt(PL, x, wy) !== c.K().FIELD) return null;
    const f = PL.plan.F ? PL.plan.F[(PL.planY0 - Math.round(wy)) * PL.plan.W + Math.round(x)] : -1; return f < 0 ? null : f;
  }
  const hLine = { wy: NaN, rails: [] };
  /* the meadows' rise at (x, wy): 0 on the level plan (its runway and streets are flat). dry: 0 at the water, 1 well away from it */
  function hill(x, wy, dry) {
    const PL = c.B().plan(); if (!dry || (PL && PL.planY0 - wy > -CH && PL.planY0 - wy < PL.plan.L + CH)) return 0;
    if (hLine.wy !== wy) { hLine.wy = wy; hLine.rails = c.B().lines(wy).rails; } for (const r of hLine.rails) dry *= clamp((Math.abs(x - r) - 7) / 34, 0, 1); /* (the railway runs level) */
    const n = vnoise(x / 95 + 3.3, wy / 120 + 8.1) * 0.75 + vnoise(x / 48 + 1.7, wy / 60) * 0.25; return HILL * clamp((n - 0.2) / 0.6, 0, 1) * dry;
  }

  /* ================= plants */
  /* the trees the game has and no others (its meadows are open grass); in the plan's wood, crowns close together */
  function treeList(p, cv, PL) {
    const wy0 = -p * CH, list = [], out = [];
    if (PL) {
      for (const t of PL.plan.trees || []) { const y = PL.planY0 - t.y; if (y >= wy0 && y < wy0 + CH) list.push({ x: t.x, y, r: Math.max(1.8, t.r) }); }
      for (let ly = 3; ly < CH; ly += 6) for (let x = 3; x < W - 3; x += 6) {
        const jx = x + hash(x, wy0 + ly) * 4 - 2, jy = clamp(ly + hash(wy0 + ly, x) * 4 - 2, 0, CH - 1);
        if (planAt(PL, jx, wy0 + jy) === c.K().WOOD) list.push({ x: jx, y: wy0 + jy, r: 3.2 + hash(x + 5, wy0 + ly) * 1.6 });
      }
    } else for (const t of cv.trees || []) if (t.y >= wy0 && t.y < wy0 + CH && !t.ghost) list.push({ x: t.x, y: t.y, r: Math.max(1.8, t.s.w / 2.4) });
    for (const t of list) {
      const d = laneDist(PL, t.x, t.y); if (d < 2) continue;
      const h = hash(t.x | 0, t.y | 0), r = t.r * (0.86 + h * 0.3), bush = d - r * 1.2 < TANK_ROOM;
      const tall = !bush && d >= LANE_LOOK && h > 0.93; /* (now and then a poplar) */
      out.push(bush ? { x: t.x, y: t.y, r: Math.min(2.2, d * 0.6), sy: 1, k: 'bush', bush } : { x: t.x, y: t.y, r: tall ? r * 0.7 : r, sy: tall ? 2 : 0.85 + hash(t.y | 0, t.x | 0) * 0.35, k: tall || h < 0.5 ? 'round' : 'broad', bush });
    }
    return out;
  }
  /* hedges: where a field ends, with a gap here and there, none across a road or the railway */
  function hedgeList(p, PL) {
    const wy0 = -p * CH, S = 4, out = [], nx = W / S, F = [], at = (i, j) => F[j * (nx + 1) + i];
    for (let j = 0; j <= CH / S; j++) for (let i = 0; i <= nx; i++) F.push(fieldAt(PL, i * S, wy0 + j * S));
    const put = (x, wy, a, b) => { /* (a hedge runs in long pieces: the gaps come from a slow noise) */
      if (wy < wy0 || wy >= wy0 + CH || vnoise(x / 17 + 5, wy / 17) < 0.3 || laneDist(PL, x, wy) < 5) return;
      const h = hash(x, wy); out.push({ x: x + h - 0.5, y: wy + hash(wy, x) - 0.5, r: 1.9 + h * 0.6, sy: 0.9 + h * 0.35, k: 'bush', bush: true, hedge: true, f: a === null ? b : a }); };
    for (let j = 0; j < CH / S; j++) for (let i = 0; i < nx; i++) {
      const a = at(i, j), b = at(i + 1, j), d = at(i, j + 1), wy = wy0 + j * S;
      if (a !== b) { let x = i * S; while (x < i * S + S && fieldAt(PL, x, wy) === a) x++; put(x, wy, a, b); }
      if (a !== d) { let y = wy; while (y < wy + S && fieldAt(PL, i * S, y) === a) y++; put(i * S, y, a, d); }
    }
    return out;
  }
  function place(t, tip = 0, squash = 1) { /* a plant's matrix: turned its own way, tipped over by tip (about t.fx, t.fz), pressed flat by squash */
    q4.setFromAxisAngle(UP, (t.x * 1.7 + t.y) % TAU); if (tip) q4.premultiply(q5.setFromAxisAngle(ax.set(t.fz, 0, -t.fx), tip));
    return m4.compose(v.set(X3(t.x), t.h, t.y), q4, s3.set(t.r, t.r * t.sy * squash, t.r));
  }
  function plantMeshes(p, list, px, rec) {
    const wy0 = -p * CH;
    for (const k of ['round', 'broad', 'bush']) {
      const L = list.filter(t => t.k === k); if (!L.length) continue;
      const mesh = new THREE.InstancedMesh(GEO[k], c.tree, L.length);
      L.forEach((t, i) => {
        t.h = hAt(t.x, t.y) - 0.2; mesh.setMatrixAt(i, place(t));
        /* the colour the game painted there (the middle of five points, clear of a crown's dark outline), a little lighter or darker, yellower or bluer, for each */
        let r = 0, g = 0, b = 0; for (const [dx, dy] of t.hedge ? [[0, 0]] : [[0, 0], [-2, 0], [2, 0], [0, -2], [0, 2]]) { const o = (clamp(Math.floor(t.y - wy0 + dy), 0, CH - 1) * W + clamp((t.x + dx) | 0, 0, W - 1)) * 4; r += px[o]; g += px[o + 1]; b += px[o + 2]; }
        const n = (t.hedge ? 1 : 5) * 255, h = hash((t.x * 3) | 0, (t.y * 5) | 0), li = 0.98 + h * 0.36, ye = (hash((t.y * 3) | 0, (t.x * 7) | 0) - 0.5) * 0.3;
        if (t.hedge) col.setRGB(0.19 * li, 0.31 * li, 0.12 * li, THREE.SRGBColorSpace); else col.setRGB(clamp(r / n * li * (1 + ye), 0.05, 1), clamp(g / n * li, 0.13, 1), clamp(b / n * li * (1 - ye), 0.04, 1), THREE.SRGBColorSpace);
        mesh.setColorAt(i, col);
      });
      mesh.castShadow = mesh.receiveShadow = true; mesh.userData.trees = L; rec.trees.add(mesh);
    }
  }

  /* ================= deco: boxes and cones into one mesh */
  function deco(p, px, list, PL, rec) {
    const wy0 = -p * CH, pos = [], cc = [];
    const tri = (a, b, d, k) => { pos.push(...a, ...b, ...d); cc.push(...k, ...k, ...k); }, quad = (a, b, d, e, k) => { tri(a, b, d, k); tri(a, d, e, k); };
    /* a beam from a to b (3D points), w wide */
    const beam = (a, b, w, k) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], up = Math.abs(dy) > Math.hypot(dx, dz), l = Math.hypot(dx, dz) || 1, sx = up ? w : -dz / l * w, sz = up ? 0 : dx / l * w, tx = 0, ty = up ? 0 : w, tz = up ? w : 0;
      const C = (e, i, j) => [e[0] + sx * i + tx * j, e[1] + ty * j, e[2] + sz * i + tz * j], R = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      for (let i = 0; i < 4; i++) { const u = R[i], n = R[(i + 1) % 4]; const A = C(a, ...u), D = C(b, ...u), E = C(b, ...n), F = C(a, ...n), mx = (A[0] + E[0] - a[0] - b[0]) / 2, my = (A[1] + E[1] - a[1] - b[1]) / 2, mz = (A[2] + E[2] - a[2] - b[2]) / 2, p1 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]], p2 = [F[0] - A[0], F[1] - A[1], F[2] - A[2]];
        if ((p1[1] * p2[2] - p1[2] * p2[1]) * mx + (p1[2] * p2[0] - p1[0] * p2[2]) * my + (p1[0] * p2[1] - p1[1] * p2[0]) * mz > 0) quad(A, D, E, F, k); else quad(F, E, D, A, k); } }; /* (wound to face outwards) */
    const cone = (x, wy, r, h, k) => { const y = hAt(x, wy) - 0.2, X = X3(x), a0 = hash(x | 0, wy | 0) * TAU, P = i => [X + Math.cos(a0 - i * TAU / 6) * r, y, wy + Math.sin(a0 - i * TAU / 6) * r]; for (let i = 0; i < 6; i++) tri(P(i), P(i + 1), [X, y + h, wy], k); };
    const pxAt = (x, wy) => { const o = (clamp(Math.floor(wy - wy0), 0, CH - 1) * W + clamp(x | 0, 0, W - 1)) * 4; return [px[o], px[o + 1], px[o + 2]]; }, wheat = q => q[0] > 140 && q[1] > 100 && q[0] > q[2] + 55;
    /* the harvest: on two wheat fields in five, stooks in rows; on some of the others one haystack */
    for (let ly = 5; ly < CH; ly += 9) for (let x = 5; x < W - 5; x += 9) {
      const wy = wy0 + ly, f = wheat(pxAt(x, wy)) ? fieldAt(PL, x, wy) : null; if (f === null || laneDist(PL, x, wy) < 8 || [[-5, 0], [5, 0], [0, -5], [0, 5]].some(([a, b]) => fieldAt(PL, x + a, wy + b) !== f)) continue;
      const h = hash(f | 0, 91); if (h < 0.4) cone(x, wy, 1.9, 3.4, [0.85, 0.58, 0.22]); else if (hash(x, wy) < 0.035) { cone(x, wy, 3.4, 3, [0.6, 0.4, 0.15]); cone(x, wy, 2.4, 5, [0.85, 0.58, 0.22]); }
    }
    rec.poles = [];
    if (!PL) {
      const B = c.B(), houses = [...(B.houses(p) || []), ...(B.houses(p + 1) || []), ...(B.houses(p - 1) || [])], open = (x, wy) => { const q = pxAt(x, wy); return !(q[2] > q[0] + 14 && q[2] >= q[1] - 6) && hAt(x, wy) > 1.5 && !houses.some(b => Math.abs(b[0] - x) < 13 && Math.abs(b[1] - wy) < 11) && B.lines(wy).rails.every(r => Math.abs(r - x) > 10); };
      const wood = [0.34, 0.23, 0.14], rail = [0.5, 0.38, 0.25];
      for (let ly = POLE / 2; ly < CH; ly += POLE) { /* telegraph poles on the road's right, wired to the one further down the screen */
        const wy = wy0 + ly, l = B.lines(wy), x = l.road + l.half + 11; if (x > W - 6 || !open(x, wy)) continue;
        const X = X3(x), y = hAt(x, wy) - 0.5, top = y + 10; beam([X, y, wy], [X, top, wy], 0.5, wood); beam([X - 2.4, top - 1, wy], [X + 2.4, top - 1, wy], 0.36, wood); rec.poles.push({ wy, X, y: top - 0.7 });
      }
      const below = c.chunks.get(p - 1), all = [...rec.poles, ...((below && below.poles) || [])];
      for (const a of rec.poles) { const b = all.find(q => q.wy === a.wy + POLE); if (!b) continue;
        for (const s of [-1.7, 1.7]) { const M = [(a.X + b.X) / 2 + s, (a.y + b.y) / 2 - 1.1, (a.wy + b.wy) / 2]; beam([a.X + s, a.y, a.wy], M, 0.07, [0.05, 0.05, 0.05]); beam(M, [b.X + s, b.y, b.wy], 0.07, [0.05, 0.05, 0.05]); } }
      /* a fence on the road's left, a stretch here and there */
      for (let ly = 0; ly < CH; ly += 6) { const wy = wy0 + ly; if (hash(Math.floor(wy / 48), 417) > 0.45) continue;
        const l = B.lines(wy), l2 = B.lines(wy + 6), x = l.road - l.half - 10, x2 = l2.road - l2.half - 10; if (x < 8 || !open(x, wy) || !open(x2, Math.min(wy + 6, wy0 + CH - 1)) || fieldAt(null, x, wy) !== null) continue;
        const y = hAt(x, wy), y2 = ly + 6 < CH ? hAt(x2, wy + 6) : y; beam([X3(x), y - 0.4, wy], [X3(x), y + 2.2, wy], 0.4, rail); beam([X3(x), y + 1.6, wy], [X3(x2), y2 + 1.6, wy + 6], 0.24, rail); }
    }
    if (!pos.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, c.wall); m.castShadow = m.receiveShadow = true; rec.grp.add(m); rec.deco = m;
  }

  /* ================= traces */
  const falling = [], smokes = []; let craters = null, stumps = null, nC = 0, nS = 0;
  function ring(geo, cap) { const m = new THREE.InstancedMesh(geo, c.wall, cap); m.frustumCulled = false; m.receiveShadow = true; for (let i = 0; i < cap; i++) m.setMatrixAt(i, GONE); return m; }
  function reset() {
    falling.length = smokes.length = 0; hLine.wy = NaN; nC = nS = 0;
    if (!craters) {
      /* a crater: a scorched bowl inside a low rim of thrown earth */
      const disc = (r0, y0, r1, y1, k) => { const pos = [], N = 12; for (let i = 0; i < N; i++) { const P = (r, y, j) => [Math.cos(-j * TAU / N) * r * (1 + 0.05 * Math.sin(j % N * 2.4)), y, Math.sin(-j * TAU / N) * r * (1 + 0.05 * Math.sin(j % N * 2.4))], a = P(r0, y0, i), b = P(r0, y0, i + 1), d = P(r1, y1, i + 1), e = P(r1, y1, i); pos.push(...a, ...d, ...b, ...a, ...e, ...d); if (!r0) pos.length -= 9; }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return { g, c: k }; };
      const bowl = new THREE.ConeGeometry(0.62, 0.12, 12, 1, true).rotateX(Math.PI).translate(0, 0.09, 0); bowl.index.array.reverse();
      craters = ring(merged([{ g: bowl, c: [0.045, 0.028, 0.016] }, disc(0.62, 0.15, 0.8, 0.2, [0.15, 0.09, 0.045]), disc(0.8, 0.2, 1.1, -0.1, [0.24, 0.15, 0.08])]), CRATERS);
      stumps = ring(merged([{ g: new THREE.CylinderGeometry(0.35, 0.6, 2.6, 5).translate(0, 1.2, 0), c: [0.05, 0.04, 0.035] }, { g: new THREE.CylinderGeometry(0.1, 0.2, 1.8, 4).rotateZ(0.9).translate(0.9, 2.2, 0), c: [0.05, 0.04, 0.035] }]), STUMPS); stumps.castShadow = true;
    } else for (const m of [craters, stumps]) { for (let i = 0; i < m.count; i++) m.setMatrixAt(i, GONE); m.instanceMatrix.needsUpdate = true; }
    c.root().add(craters, stumps);
  }
  const mark = (m, i, x, wy, y, r, sy) => { q4.setFromAxisAngle(UP, (x * 2.3 + wy) % TAU); m.setMatrixAt(i, m4.compose(v.set(X3(x), y, wy), q4, s3.set(r, sy, r))); m.instanceMatrix.needsUpdate = true; };
  /* the game's ground damage: plants near it burn, leaving stumps, and on open land a crater stays */
  function burn(x, wy, r, fell) { /* (fell: a building came down there, whose ruin stands on the spot) */
    for (const [p, rec] of c.chunks) {
      if (!rec.trees || Math.abs(-p * CH + CH / 2 - wy) > CH + r) continue;
      for (const m of rec.trees.children) m.userData.trees.forEach((t, i) => {
        if (t.gone || Math.hypot(t.x - x, t.y - wy) >= r + (t.hedge ? 1 : 5)) return;
        t.gone = true; m.setMatrixAt(i, GONE); m.instanceMatrix.needsUpdate = true; if (!t.bush) mark(stumps, nS++ % STUMPS, t.x, t.y, t.h, 0.8 + t.r * 0.08, 0.7 + hash(t.x | 0, 7) * 0.6);
      });
    }
    const p = -Math.floor(wy / CH), y = hAt(x, wy); if (y > 1.2 && x > 0 && x < W && !c.B().water(x, wy) && !fell && laneDist(planOf(p), x, wy) > 1) mark(craters, nC++ % CRATERS, x, wy, y + 0.1, clamp(r * 0.42, 3, 8), clamp(r * 0.3, 2.4, 5));
  }
  /* what is left of a building: broken walls round a burnt floor, smoking for a while. list: the chunk's fallen buildings (main.js: chunkBuildings) */
  function ruin(rec, list) {
    rec.ruins = [...(rec.ruins || []), ...list]; const pos = [], cc = [];
    const quad = (a, b, d, e, k) => { for (const q of [a, b, d, a, d, e]) { pos.push(...q); cc.push(...k); } };
    const box = (x0, z0, x1, z1, y0, y1, k) => { const X0 = X3(x0), X1 = X3(x1), P = (x, y, z) => [x, y, z]; quad(P(X0, y1, z1), P(X1, y1, z1), P(X1, y1, z0), P(X0, y1, z0), k.map(q => q * 1.15)); quad(P(X0, y0, z1), P(X1, y0, z1), P(X1, y1, z1), P(X0, y1, z1), k); quad(P(X1, y0, z1), P(X1, y0, z0), P(X1, y1, z0), P(X1, y1, z1), k); quad(P(X1, y0, z0), P(X0, y0, z0), P(X0, y1, z0), P(X1, y1, z0), k); quad(P(X0, y0, z0), P(X0, y0, z1), P(X0, y1, z1), P(X0, y1, z0), k); };
    for (const b of rec.ruins) {
      const x0 = b.x0, x1 = b.x0 + b.w, z0 = b.wy0, z1 = b.wy0 + b.h, y = hAt((x0 + x1) / 2, (z0 + z1) / 2), k = b.col.map(q => q * 0.38), T = 1.1, S = 3.5;
      box(x0 - 1, z0 - 1, x1 + 1, z1 + 2.5, y - 1, y + 0.5, [0.06, 0.04, 0.025]);
      const wall = (along, at) => { const a0 = along ? x0 : z0, a1 = along ? x1 : z1; for (let a = a0; a < a1 - 0.5; a += S) { const h = hash((a * 3 + at) | 0, (at * 5 + a) | 0) * b.ht * 0.95; if (h < 0.9) continue; const e = Math.min(a + S, a1); along ? box(a, at, e, at + T, y - 0.5, y + 0.5 + h, k) : box(at, a, at + T, e, y - 0.5, y + 0.5 + h, k); } };
      wall(true, z0); wall(true, z1 - T); wall(false, x0); wall(false, x1 - T);
    }
    for (const b of list) { smokes.push({ x: b.x0 + b.w / 2, wy: b.wy0 + b.h / 2, y: hAt(b.x0 + b.w / 2, b.wy0 + b.h / 2) + 1.5, till: c.gf() + 1500 }); if (smokes.length > SMOKES) smokes.shift(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3)); g.computeVertexNormals();
    if (rec.ruin) { rec.ruin.geometry.dispose(); rec.ruin.geometry = g; } else { rec.ruin = new THREE.Mesh(g, c.wall); rec.ruin.castShadow = rec.ruin.receiveShadow = true; rec.grp.add(rec.ruin); }
  }
  /* a vehicle on the ground runs down what it drives over: a tank fells trees, everything flattens bushes and hedges */
  function roll(e, tank) {
    const hunt = e.hunt >= 0, hl = hunt ? 15 : tank ? 9 : 6, hw = hunt ? 9 : tank ? 6 : 3.5, /* (a hunting tank clears a lane wide enough to be seen in, through a wood too) */
      cs = Math.cos(e.hdT), sn = Math.sin(e.hdT), p = -Math.floor(e.wy / CH);
    for (let k = p - 1; k <= p + 1; k++) { const rec = c.chunks.get(k); if (!rec || !rec.trees) continue;
      for (const m of rec.trees.children) { const L = m.userData.trees; for (let i = 0; i < L.length; i++) { const t = L[i]; if (t.gone || t.down) continue; const dx = t.x - e.x, dy = t.y - e.wy; if (dx > 30 || dx < -30 || dy > 30 || dy < -30) continue;
        const a = dx * cs + dy * sn, b = -dx * sn + dy * cs, room = t.bush ? 0.6 : hunt ? 1 : 0.75; if (Math.abs(a) > hl + t.r * room || Math.abs(b) > hw + t.r * room || (!t.bush && !tank)) continue;
        t.down = true; const l = Math.hypot(dx, dy) || 1; t.fx = dx / l; t.fz = dy / l; falling.push({ m, i, t, n: 0 }); } } }
  }
  const dustCol = f => [0.5, 0.41, 0.29, 0.55 * (1 - f) * Math.min(1, f * 5)];
  function dust(o, e, len) {
    const gf = c.gf(); if (!e.moving || gf - (o.dustGf || 0) < 7) return; o.dustGf = gf; if (c.B().water(e.x, e.wy)) return;
    const x = X3(e.x) - Math.cos(e.hdT) * len, z = e.wy - Math.sin(e.hdT) * len;
    c.smoke.add({ x: x + rnd(-2, 2), y: hAt(e.x, e.wy) + 1, z, vx: rnd(-0.08, 0.08), vy: rnd(0.04, 0.12), vz: rnd(-0.08, 0.08), life: rnd(45, 75), s0: 6, s1: rnd(15, 22), c: dustCol, drag: 0.98 });
  }
  const ruinCol = f => [0.2, 0.18, 0.17, 0.6 * (1 - f) * Math.min(1, f * 5)];
  function step(scroll, H) {
    for (let i = falling.length - 1; i >= 0; i--) { const f = falling[i], t = f.t; f.n++; if (t.gone || f.n > 26) { falling.splice(i, 1); continue; }
      const k = Math.min(1, f.n / 24); f.m.setMatrixAt(f.i, t.bush ? place(t, 0, 1 - 0.7 * k) : place(t, 1.42 * k * k, 1 - 0.35 * k)); f.m.instanceMatrix.needsUpdate = true; } /* (a tree goes over slowly, then fast; its crown is crushed) */
    const gf = c.gf(); for (let i = smokes.length - 1; i >= 0; i--) { const s = smokes[i], y = s.wy + scroll; if (gf > s.till || y > H + 60) { smokes.splice(i, 1); continue; }
      if (y > -60 && (gf + i * 3) % 9 === 0) c.smoke.add({ x: X3(s.x) + rnd(-3, 3), y: s.y, z: s.wy + rnd(-3, 3), vx: rnd(0.04, 0.16), vy: rnd(0.14, 0.26), vz: rnd(-0.05, 0.05), life: rnd(80, 120), s0: 7, s1: rnd(22, 32), c: ruinCol, drag: 0.99 }); }
  }

  /* a chunk's plants and deco, in parts (yield): rec is main.js's record of it */
  function* build(p, px, cv, rec) {
    const PL = planOf(p); rec.trees = new THREE.Group(); rec.grp.add(rec.trees);
    const list = treeList(p, cv, PL); yield; list.push(...hedgeList(p, PL)); yield;
    plantMeshes(p, list, rec.mpx || px, rec); rec.mpx = null; yield; deco(p, px, list, PL, rec);
  }
  const crater = (x, wy, r) => { const y = hAt(x, wy); if (y > -3 && x > 0 && x < W && !c.B().water(x, wy)) mark(craters, nC++ % CRATERS, x, wy, y + 0.1, clamp(r * 0.42, 3, 8), clamp(r * 0.3, 2.4, 5)); }; /* (the canyon's: its ground does not show the game's painted ones) */
  return { build, hill, burn, crater, ruin, roll, dust, step, reset, falling, smokes, get marks() { return { craters: nC, stumps: nS }; } };
}
