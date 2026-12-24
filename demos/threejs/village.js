/* The desert's houses (Feuervogel 3D, the new land), built as models instead of boxes with the game's painted roofs on them. One builder for the village of the game's plan (its 'cube' houses, with their wash, wear and
   damage) and for the small houses at the oasis (place.js).
   Five kinds, by size and seed: a roof terrace with an upper room and stairs, a dome on its drum, a row of barrel vaults, a house round a courtyard, a plain terrace; on them what people leave on a roof: cloth on poles,
   washing, dates laid out to dry, jars. Walls are lime over clay, sandy at the foot, doors and shutters blue. Damage as the plan's: 1 a hole in the roof, 2 one end fallen in, 3 burnt out, 4 a heap. */
export const TAU = Math.PI * 2, mul = (k, f) => [Math.min(1, k[0] * f), Math.min(1, k[1] * f), Math.min(1, k[2] * f)], mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const lin = h => [h >> 16, h >> 8 & 255, h & 255].map(v => (v / 255) ** 2.2);
export const WASH = [0xe9dfc8, 0xd9bd8a, 0xd8ab8c, 0xd6c49c, 0xc4b496].map(lin), CLAY = lin(0xa87b4c), SOOT = lin(0x2b221c), INK = lin(0x4a3322), WOOD = lin(0x5f4128), STRAW = lin(0xb99a5a), GREEN = lin(0x4f7a34);
export const DOOR = [0x2f6f94, 0x3b87a0, 0x6b4a2c].map(lin), CLOTH = [[0xb5523a, 0xe8d8b4], [0x2f6d80, 0xe6dcc4], [0xc98f3a, 0xeadfc2], [0x8f3f34, 0xd9b070]].map(q => q.map(lin));

/* T: the plates to add to (canyon.js). o: { x, z the middle, w, d, y the ground, h the wall's height, wash, seed, age 0..1, dmg 0..4, fire, dome, lean, cut: { end, at }, long: 'x' | 'z', court: may have one, gun: a gun stands on the roof (flat, nothing on it), col: the walls' own colour } */
export function villageHouse(T, o) {
  let n = 0; const r = k => { let v = Math.imul((o.seed | 0) ^ Math.imul(k + 1, 0x9e3779b1), 0x85ebca6b); v ^= v >>> 13; v = Math.imul(v, 0xc2b2ae35); v ^= v >>> 16; return (v >>> 0) / 4294967296; }, rn = () => r(100 + n++);
  const age = o.age || 0, burnt = o.dmg >= 3 && r(1) < 0.6 || o.fire, K = o.col || mix(mul(WASH[o.wash || 0], 0.92 + 0.14 * r(2)), CLAY, age * 0.35), FOOT = mix(K, CLAY, 0.55), ROOF = mul(mix(K, WASH[1], 0.35), 0.86), LIP = mul(K, 1.14);
  const x0 = o.x - o.w / 2 + 0.15, x1 = o.x + o.w / 2 - 0.15, z0 = o.z - o.d / 2 + 0.15, z1 = o.z + o.d / 2 - 0.15, y = o.y, H = o.h, w = x1 - x0, d = z1 - z0;
  const box = (a, b, c, e, f, g, k, t) => T.box(a, b, c, e, f, g, k, t);
  /* a flat patch with an uneven edge: worn plaster, a carpet of dates, soot */
  const patch = (x, z, h, a, b, k) => { const s = rn() * 6, p = i => { const q = (i % 9) * TAU / 9, m = 0.86 + 0.1 * Math.sin(q * 2 + s) + 0.08 * Math.sin(q * 3 - s); return [x + Math.cos(q) * a * m, h, z - Math.sin(q) * b * m]; }; for (let i = 0; i < 9; i++) T.tri([x, h, z], p(i), p(i + 1), k); };
  const stone = (x, z, h, q, k) => T.turn(x, z, [[h - 0.4, q * 1.15, mul(k, 0.55)], [h + q * 0.5, q, k], [h + q * 0.85, q * 0.55, mul(k, 1.25)]], 5, rn() * 6, 0.25);
  const rubble = (a, b, c, e, h, m, big = 1.05) => { for (let i = 0; i < m; i++) { const u = rn(), v = rn(), mid = 1 - Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)) * 2; stone(a + u * (c - a), b + v * (e - b), h + mid * 1.6, big * (0.45 + 0.75 * rn()), burnt && rn() < 0.4 ? mul(SOOT, 1.9) : mul(mix(K, CLAY, 0.25 + rn() * 0.65), 0.78)); } };
  const beam = (x, z, h, len, across, k = WOOD) => across ? box(x - len / 2, h, z - 0.35, x + len / 2, h + 0.6, z + 0.35, k, mul(k, 1.5)) : box(x - 0.35, h, z - len / 2, x + 0.35, h + 0.6, z + len / 2, k, mul(k, 1.5));
  /* a wall in two bands, sandy at the foot */
  const block = (a, c, b, e, h, k = K, t = ROOF) => { box(a, y - 3, c, b, y + 1.5, e, mix(k, FOOT, 0.8), t); box(a, y + 1.5, c, b, y + h, e, k, t); };
  const lip = (a, c, b, e, h, up = 0.95, th = 0.95) => { box(a, h - 0.2, c, b, h + up, c + th, K, LIP); box(a, h - 0.2, e - th, b, h + up, e, K, LIP); box(a, h - 0.2, c + th, a + th, h + up, e - th, K, LIP); box(b - th, h - 0.2, c + th, b, h + up, e - th, K, LIP); };
  const dome = (x, z, h, q, k = LIP) => T.turn(x, z, [[h - 0.3, q * 1.12, mul(K, 0.8)], [h + q * 0.16, q * 1.1, K], [h + q * 0.18, q, mul(k, 0.8)], [h + q * 0.5, q * 0.93, mul(k, 0.9)], [h + q * 0.78, q * 0.74, k], [h + q * 0.97, q * 0.44, mul(k, 1.06)], [h + q * 1.04, q * 0.12, mul(k, 1.1)]], 16, 0.2, 0);
  /* a door and windows on the wall that faces the camera (south), shutters beside them */
  const front = (a, b, z, h) => { const L = b - a, D = DOOR[r(3) * 3 | 0], at = a + L * (0.25 + 0.5 * r(4)); box(at - 1.3, y - 1, z, at + 1.3, y + 3.5, z + 0.2, LIP, LIP); box(at - 0.9, y - 1, z + 0.15, at + 0.9, y + 3.1, z + 0.35, D, D);
    for (let x = a + 2.2; x < b - 1.8; x += 4.2) if (Math.abs(x - at) > 2.6) { box(x - 0.6, y + h * 0.5, z, x + 0.6, y + h * 0.5 + 1.5, z + 0.22, SOOT, SOOT); if (r(x | 0) < 0.6) for (const s of [-1, 1]) box(x + s * 1 - 0.35, y + h * 0.5, z, x + s * 1 + 0.35, y + h * 0.5 + 1.5, z + 0.3, D, D); } };
  /* striped cloth on four poles; low: the south edge hangs lower */
  const cloth = (a, c, b, e, h, low, q) => { const m = Math.max(3, Math.round((b - a) / 1.3)), P = CLOTH[q | 0]; for (const [x, z, t] of [[a, c, h], [b, c, h], [a, e, h - low], [b, e, h - low]]) box(x - 0.25, h - 4.5, z - 0.25, x + 0.25, t + 0.3, z + 0.25, WOOD);
    for (let i = 0; i < m; i++) { const u = a + (b - a) * i / m, v = a + (b - a) * (i + 1) / m, k = P[i % 2], zm = (c + e) / 2, hm = h - low / 2 - 0.7; T.quad([u, hm, zm], [v, hm, zm], [v, h, c], [u, h, c], k); T.quad([u, h - low, e], [v, h - low, e], [v, hm, zm], [u, hm, zm], mul(k, 1.12)); } };
  const life = (a, c, b, e, h) => { /* what lies on a roof of this size */
    const W = b - a, D = e - c; if (W < 6 || D < 6 || o.gun) return; const q = r(20);
    for (let i = 0, m = Math.round(1 + age * 3 + W * D / 160); i < m; i++) { const s = Math.min(W, D) * (0.1 + 0.13 * rn()); patch(a + s + (W - 2 * s) * rn(), c + s + (D - 2 * s) * rn(), h + 0.1 + i * 0.03, s, s * 0.8, rn() < 0.5 ? mul(ROOF, 0.84) : mix(ROOF, CLAY, 0.35)); }
    if (q < 0.34) { const cw = Math.min(8, W * 0.55), cd = Math.min(6, D * 0.5), sx = r(21) < 0.5 ? a + 1.4 : b - 1.4 - cw; cloth(sx, e - 1.4 - cd, sx + cw, e - 1.4, h + 3.4, 0.9, r(22) * 4); }
    else if (q < 0.55) { const z = c + D * 0.62, L = Math.min(11, W - 3), s = a + (W - L) / 2; for (const x of [s, s + L]) box(x - 0.22, h, z - 0.22, x + 0.22, h + 2.8, z + 0.22, WOOD); for (let x = s + 0.7, i = 0; x < s + L - 1.3; x += 1.8, i++) if (rn() < 0.8) { const k = [WASH[0], lin(0x6d95a8), WASH[0], lin(0xb87a4a)][rn() * 4 | 0]; T.quad([x, h + 1, z + 0.9], [x + 1.4, h + 1, z + 0.9], [x + 1.4, h + 2.6, z], [x, h + 2.6, z], k); } }
    else if (q < 0.72) { for (let i = 0; i < 3; i++) patch(a + W * (0.3 + 0.2 * i), c + D * (0.66 + 0.1 * (i % 2)), h + 0.32, Math.min(2.2, W * 0.12), 1.5, [lin(0x9a4a26), lin(0x7a4a22), lin(0xb98434)][i]); }
    for (let i = 0; i < 3; i++) if (rn() < 0.6) { const x = b - 1.9 - i * 1.7, z = c + 1.9; if (x > a + 1.5) T.turn(x, z, [[h, 0.45, mul(CLAY, 0.7)], [h + 0.8, 0.72, CLAY], [h + 1.4, 0.4, mul(CLAY, 1.3)]], 7, 0, 0); } };
  /* its dark line on the ground */
  if (o.dmg !== 4 && !o.lean) box(x0 - 0.6, y - 3, z0 - 0.6, x1 + 0.6, y + 0.35, z1 + 0.6, INK, INK);

  if (o.lean) { /* a lean-to: a mat of reeds on poles */
    for (const [x, z] of [[x0 + 0.4, z0 + 0.4], [x1 - 0.4, z0 + 0.4], [x0 + 0.4, z1 - 0.4], [x1 - 0.4, z1 - 0.4]]) box(x - 0.3, y - 1, z - 0.3, x + 0.3, y + 3.4, z + 0.3, WOOD);
    for (let z = z0, i = 0; z < z1 - 0.3; z += 0.85, i++) box(x0 - 0.3 * rn(), y + 3.3, z, x1 + 0.4 * rn(), y + 3.75, z + 0.72, mul(STRAW, 0.6), mul(STRAW, 0.8 + 0.45 * rn())); return; }

  if (o.dmg === 4) { /* a heap: stumps of wall at the corners */
    patch(o.x, o.z, y + 0.24, w * 0.72, d * 0.7, mix(FOOT, SOOT, 0.45)); patch(o.x, o.z, y + 0.3, w * 0.55, d * 0.54, mix(FOOT, SOOT, burnt ? 0.85 : 0.68)); for (const [x, z, a, b] of [[x0, z0, 1, 1], [x1, z0, -1, 1], [x0, z1, 1, -1], [x1, z1, -1, -1]]) if (rn() < 0.7) { const l = 1.5 + 2.5 * rn(), m = 1.5 + 2.5 * rn(), h = 1 + H * 0.45 * rn(); box(Math.min(x, x + a * l), y - 1, Math.min(z, z + b), Math.max(x, x + a * l), y + h, Math.max(z, z + b), K, LIP); box(Math.min(x, x + a), y - 1, Math.min(z, z + b * m), Math.max(x, x + a), y + h * 0.7, Math.max(z, z + b * m), K, LIP); }
    rubble(x0 + 1, z0 + 1, x1 - 1, z1 - 1, y, Math.min(80, 10 + w * d / 5), 1.3); for (let i = 0; i < 3; i++) beam(x0 + w * (0.25 + 0.5 * rn()), z0 + d * (0.25 + 0.5 * rn()), y + 1.6, 3 + 3 * rn(), rn() < 0.5, burnt ? SOOT : WOOD); return; }

  /* walls that broke off unevenly round an open floor: a whole house (3) or its fallen end (2). skip: the side that still stands */
  const shell = (a, c, b, e, skip) => { const FL = burnt ? mul(SOOT, 1.5) : mul(FOOT, 0.62), KW = burnt ? mix(K, SOOT, 0.3) : K; box(a, y - 3, c, b, y + 0.5, e, FOOT, FL);
    const run = (u0, u1, f) => { if (u1 - u0 < 0.4) return; const m = Math.max(2, Math.round((u1 - u0) / 2.3)); for (let i = 0; i < m; i++) { const edge = Math.min(i, m - 1 - i), h = H * (edge === 0 ? 0.75 + 0.3 * rn() : 0.25 + 0.65 * rn()); f(u0 + (u1 - u0) * i / m, u0 + (u1 - u0) * (i + 1) / m, y + (rn() < 0.12 ? 0.8 : h)); } };
    if (skip !== 'n') run(a, b, (u, v, h) => box(u, y - 1, c, v, h, c + 1.1, KW, LIP)); if (skip !== 's') run(a, b, (u, v, h) => box(u, y - 1, e - 1.1, v, h, e, KW, LIP)); if (skip !== 'w') run(c + 1.1, e - 1.1, (u, v, h) => box(a, y - 1, u, a + 1.1, h, v, KW, LIP)); if (skip !== 'e') run(c + 1.1, e - 1.1, (u, v, h) => box(b - 1.1, y - 1, u, b, h, v, KW, LIP));
    if (b - a > 13) box((a + b) / 2 - 0.5, y, c + 1, (a + b) / 2 + 0.5, y + H * 0.45, c + (e - c) * 0.6, KW, mul(LIP, 0.9)); if (burnt) patch((a + b) / 2, (c + e) / 2, y + 0.65, (b - a) * 0.36, (e - c) * 0.36, SOOT);
    rubble(a + 1.5, c + 1.5, b - 1.5, e - 1.5, y + 0.3, Math.min(40, 5 + (b - a) * (e - c) / 8)); for (let i = 0; i < 3; i++) beam((a + b) / 2 + (rn() - 0.5) * (b - a) * 0.4, (c + e) / 2 + (rn() - 0.5) * (e - c) * 0.5, y + 1 + i, Math.min(b - a, e - c) * (0.35 + 0.4 * rn()), i % 2, burnt ? SOOT : WOOD); };
  if (o.dmg === 3) { shell(x0, z0, x1, z1); return; }

  /* the part that stands, with its roof */
  let a = x0, b = x1, c = z0, e = z1;
  if (o.dmg === 2) { const q = Math.min(0.62, Math.max(0.35, o.cut ? o.cut.at / (o.long === 'x' ? w : d) : 0.5)), low = !o.cut || !o.cut.end; /* (the plan counts rows from the south) */
    if (o.long === 'x') { const m = low ? x0 + w * q : x1 - w * q; if (low) { shell(x0, z0, m, z1, 'e'); a = m; } else { shell(m, z0, x1, z1, 'w'); b = m; } } else { const m = low ? z1 - d * q : z0 + d * q; if (low) { shell(x0, m, x1, z1, 'n'); e = m; } else { shell(x0, z0, x1, m, 's'); c = m; } } }
  const W = b - a, D = e - c, small = Math.min(W, D), kind = o.dmg || o.gun ? 'flat' : o.dome ? 'dome' : o.court !== false && small > 17 && r(5) < 0.6 ? 'court' : small >= 9 && small < 19 && Math.max(W, D) / small < 1.6 && r(6) < 0.42 ? 'dome' : small >= 8 && r(7) < 0.2 ? 'vault' : small >= 9 && r(8) < 0.62 ? 'room' : 'flat';
  const top = y + H;
  if (kind === 'court') { const t = small * 0.29, h2 = H * 0.78; block(a, c, b, c + t, H); block(a, c + t, a + t, e, h2); block(b - t, c + t, b, e, h2 + 0.5); block(a + t, e - t * 0.7, b - t, e, h2 * 0.8); box(a + t, y - 2, c + t, b - t, y + 0.5, e - t * 0.7, FOOT, mix(WASH[1], CLAY, 0.25));
    lip(a, c, b, c + t, top); lip(a, c + t, a + t, e, y + h2); lip(b - t, c + t, b, e, y + h2 + 0.5); lip(a + t, e - t * 0.7, b - t, e, y + h2 * 0.8, 0.7, 0.8); const cx = (a + b) / 2, cz = (c + e + t * 0.3) / 2; if (r(9) < 0.6) { T.turn(cx - W * 0.07, cz, [[y, 0.5, WOOD], [y + 2.6, 0.4, WOOD]], 5, 0, 0); T.turn(cx - W * 0.07, cz, [[y + 2.4, 1.5, mul(GREEN, 0.5)], [y + 3.4, 2.5, mul(GREEN, 0.8)], [y + 4.8, 2, GREEN], [y + 5.6, 0.9, mul(GREEN, 1.5)]], 8, r(10) * 6, 0.2); }
    T.turn(cx + W * 0.11, cz + D * 0.06, [[y + 0.4, 1.35, mul(K, 0.8)], [y + 1.5, 1.35, LIP], [y + 1.55, 0.85, SOOT]], 9, 0, 0); for (let x = a + t + 1; x < b - t - 0.6; x += 2.2) box(x - 0.55, y + 0.5, c + t, x + 0.55, y + 3.2, c + t + 0.2, SOOT, SOOT); if (r(11) < 0.6) dome(a + t / 2, c + t / 2, top, t * 0.36); life(a + t * 1.1, c, b, c + t, top); front(a, b, e, h2 * 0.8); }
  else if (kind === 'vault') { const alongX = W < D, L = alongX ? D : W, m = Math.max(1, Math.round(L / 6.5)), s = L / m, hv = H * 0.72; block(a, c, b, e, hv);
    for (let i = 0; i < m; i++) { const u = (alongX ? c : a) + s * i, q = 8, P = (j, end) => { const g = Math.PI * j / q, off = u + s / 2 - Math.cos(g) * (s / 2 - 0.25), up = y + hv + Math.sin(g) * s * 0.42; return alongX ? [end ? b - 0.3 : a + 0.3, up, off] : [off, up, end ? e - 0.3 : c + 0.3]; };
      for (let j = 0; j < q; j++) { const k = mul(LIP, 0.92 + 0.12 * Math.sin(Math.PI * (j + 0.5) / q)), A = [P(j, 1), P(j + 1, 1), P(j + 1, 0), P(j, 0)]; if (alongX) T.quad(A[3], A[2], A[1], A[0], k); else T.quad(...A, k); if (!alongX) T.tri(P(0, 1), P(j + 1, 1), P(j, 1), K); else T.tri(P(0, 1), P(j, 1), P(j + 1, 1), K); } }
    front(a, b, e, hv); }
  else { block(a, c, b, e, H); lip(a, c, b, e, top); front(a, b, e, H); for (const [x, z] of [[a, c], [b - 1.5, c], [a, e - 1.5], [b - 1.5, e - 1.5]]) if (r(30) < 0.5) box(x - 0.05, top, z - 0.05, x + 1.55, top + 1.7, z + 1.55, K, mul(LIP, 1.06));
    if (kind === 'dome') { const q = small * 0.33; patch(o.x + q * 0.3, o.z + q * 0.3, top + 0.1, q * 1.4, q * 1.4, mul(ROOF, 0.88)); dome((a + b) / 2, (c + e) / 2, top, q, r(12) < 0.25 ? lin(0x6f9f96) : LIP); }
    else if (kind === 'room') { const rw = Math.max(4, W * (0.34 + 0.14 * r(13))), rd = Math.max(4, D * (0.36 + 0.14 * r(14))), left = r(15) < 0.5, u = left ? a : b - rw, h3 = 3.6 + 1.4 * r(16); box(u, top - 0.2, c, u + rw, top + h3, c + rd, K, ROOF); lip(u, c, u + rw, c + rd, top + h3, 0.7, 0.75); if (r(17) < 0.3 && Math.min(rw, rd) > 5) dome(u + rw / 2, c + rd / 2, top + h3, Math.min(rw, rd) * 0.32); box(u + rw / 2 - 0.8, top, c + rd, u + rw / 2 + 0.8, top + 2.6, c + rd + 0.2, DOOR[r(3) * 3 | 0]);
      const sx = left ? u + rw : u, g = left ? 1 : -1; for (let i = 0; i < 5; i++) box(Math.min(sx, sx + g * 1.7), top, c + 1 + i * 0.95, Math.max(sx, sx + g * 1.7), top + h3 * (1 - i / 5), c + 1.95 + i * 0.95, mul(K, 0.9), LIP); life(a + 1, c + rd, b - 1, e, top); }
    else { box(b - 4.2, top, c + 1.6, b - 1.7, top + 1, c + 4.1, mul(K, 0.8), mul(WOOD, 1.2)); life(a, c, b, e, top); }
    if (o.dmg === 1) { const hx = a + W * (0.4 + 0.2 * r(18)), hz = c + D * (0.45 + 0.2 * r(19)), q = small * 0.24; patch(hx, hz, top + 0.42, q * 1.5, q * 1.4, mix(ROOF, CLAY, 0.7)); patch(hx, hz, top + 0.55, q, q, SOOT); beam(hx - q * 0.3, hz, top + 0.6, q * 1.7, false); beam(hx + q * 0.4, hz + 0.3, top + 0.6, q * 1.5, false); for (let i = 0; i < 7; i++) { const g = i * 0.9 + r(31); stone(hx + Math.cos(g) * q * 1.25, hz + Math.sin(g) * q * 1.2, top + 0.4, 0.55 + 0.4 * rn(), mix(K, CLAY, 0.5)); } } }
  for (let i = 0; i < 4; i++) if (r(40 + i) < 0.3 + age * 0.4) { const s = i % 2 ? 1 : -1, x = i < 2 ? (s < 0 ? x0 - 0.9 : x1 + 0.9) : x0 + w * r(44 + i), z = i < 2 ? z0 + d * r(44 + i) : z1 + 1, q = 0.7 + 0.6 * r(48 + i); T.turn(x, z, [[y - 0.3, q * 1.1, mul(GREEN, 0.4)], [y + q * 0.7, q, mul(GREEN, 0.7)], [y + q * 1.2, q * 0.4, GREEN]], 6, r(52 + i) * 6, 0.25); } /* weeds along the walls */
  if (!o.dmg && W > 9 && r(23) < 0.34) { const cw = Math.min(8, W * 0.5), s = r(4) < 0.5 ? b - 1 - cw : a + 1; cloth(s, e + 0.2, s + cw, e + 3.6, y + H * 0.72, 1.1, r(24) * 4); }
}
