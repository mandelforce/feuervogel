/* The Three.js demo's own attacks and its sea (demos/threejs/bridge.js, DIVE and SAIL; sea3d.js; haze.js): planes that dive from high above, ships that come from
   the sides and from behind in formation, the submarine's dive, ships going down, the cloud at the top edge; and the traffic (no vehicle runs through another, what touches crashes). Each is staged on level 1's sea, then the level
   is flown with the page's own attacks on.
   Serve the folder (python3 -m http.server), then: node tests/threejs-attacks.mjs [--verbose]
   Prints only failures and a count of the checks that passed, unless --verbose. */
import { chromium } from 'playwright';

const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const check = (name, ok, info) => { if (ok) { pass++; if (VERBOSE) console.log('ok   ' + name + '  ' + JSON.stringify(info)); } else { fail++; console.log('FAIL ' + name + '  ' + JSON.stringify(info)); } };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 280, height: 450 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error' && !/leaderboard|workers\.dev|Failed to load resource|net::ERR/i.test(m.text())) errors.push(m.text().slice(0, 400)); });
await page.goto(BASE + 'demos/threejs/?level=1&god=1&sound=0&quality=low');
await page.waitForFunction(() => window.__fv3 && window.__fv3.info && window.__fv3.info.state === 'play' && document.getElementById('loading').style.display === 'none', null, { timeout: 120000 });

/* one stage: an empty sea, the director off, the ship held in place */
await page.evaluate(() => {
  const f = window.__fv3, B = f.B; f.opt.paused = true; B.auto = false; window.sf = document.querySelector('iframe').contentWindow.__sf;
  while (f.info.scroll < 480) f.step(10); /* (then the ground stands still while the stages run) */
  window.sf('window.dir0 = director; director = () => {}');
  window.stage = () => { window.sf('world.enemies.length = 0; world.ebul.length = 0; world.later.length = 0; world.scrollTarget = 0; world.scrollV = 0'); };
  window.hold = (x, y) => { const p = f.info.p; if (p) B.nudge(x - p.x, y - p.y); };
});

const dv = await page.evaluate(() => {
  const f = window.__fv3, B = f.B, out = {};
  for (const kind of ['peel', 'side', 'rear']) {
    window.stage(); const o = out[kind] = { ok: B.dive(kind), n: B.divers().length, high: 0, low: 999, roll: 0, down: 0, up: 0, vert: 0, badHit: 0, badTouch: 0, fired: 0, early: 0, model: 0, out: false }, F = new Set();
    window.sf('player.god0 = 1'); let g = 0;
    while (B.divers().length && g++ < 900) { window.hold(224, 260); const L0 = B.divers(), b0 = window.sf('world.ebul.length'); f.step(1); const b1 = window.sf('world.ebul.length');
      if (b1 > b0 && !L0.some(d => d.a < 20)) o.early++;
      for (const d of B.divers()) { o.high = Math.max(o.high, d.a); o.low = Math.min(o.low, d.a); o.roll = Math.max(o.roll, Math.abs(d.r)); o.down = Math.max(o.down, d.p); if (d.st === 'out' && d.p < -0.3 && d.a > 15) o.up++; if (d.a > 42.01 && !d.safe) o.badHit++; if (d.a > 12.01 && !d.ghost) o.badTouch++; if (d.fired) F.add(d.id); }
      if (g === 30) { f.draw(); const d = B.divers()[0]; const ys = [...f.planes.values()].map(p => p.grp.position.y); o.model = Math.max(...ys); } }
    o.fired = F.size; o.steps = g;
  }
  return out;
});
for (const k of ['peel', 'side', 'rear']) { const o = dv[k];
  check(k + ': planes come in high above and dive to the ship\'s height', o.ok && o.n >= 2 && o.high > 140 && o.low < 5 && o.model > 120, o);
  check(k + ': they roll, drop their nose and climb away', o.roll > 1.1 && o.down > 0.5 && o.up > 0 && o.steps < 890, o);
  check(k + ': up high they cannot be shot or touch the ship, and do not fire', o.badHit === 0 && o.badTouch === 0 && o.early === 0, o); }
check('the diving planes do fire down at the ship\'s height', dv.peel.fired + dv.side.fired + dv.rear.fired >= 3, dv);

const fl = await page.evaluate(() => {
  const f = window.__fv3, B = f.B, out = {};
  for (const [kind, side] of [['line', -1], ['escort', 1], ['wedge', 1], ['chase', -1]]) {
    window.stage(); window.hold(224, 250); const c = f.info.cam, o = out[kind] = { ok: B.fleet(kind, side) }; let L = B.fleets(); if (!L.length) continue; const x0 = L[0].x, y0 = L[0].y; Object.assign(o, { n: L.length, x0: Math.round(x0 - c), y0: Math.round(y0), dry: 0, jump: 0, side: 0, far: 0, box: true, turn: 0 }); const h0 = L[0].hd, last = new Map();
    for (let g = 0; g < 330; g++) { window.hold(224, 250); window.sf('for (const e of world.enemies) if (e.sail) e.hp = 999'); f.step(1); L = B.fleets(); if (!L.length) break;
      for (const e of L) { if (e.x > 0 && e.x < 448 && !B.water(e.x, e.wy)) o.dry++; const p = last.get(e.id); if (p) { o.jump = Math.max(o.jump, Math.hypot(e.x - p.x, e.wy - p.wy), Math.abs(e.hd - p.hd) * 10); } last.set(e.id, e); if (Math.abs(Math.cos(e.hd)) > 0.9) { o.side++; if (e.hw < e.hh) o.box = false; } }
      o.far = Math.max(o.far, Math.abs(L[0].x - x0)); o.turn = Math.max(o.turn, Math.abs(L[0].hd - h0)); }
    f.draw(); o.models = f.boats.size;
  }
  return out;
});
check('ships come in from both sides, from the top and from behind', fl.line.ok && fl.line.x0 < 0 && fl.escort.ok && fl.escort.x0 > 224 && fl.wedge.ok && fl.wedge.y0 < 0 && fl.chase.ok && fl.chase.y0 > 369, fl);
check('they come in formation: three abreast or more, a destroyer with two boats, a pair', fl.line.n === 3 && fl.escort.n === 3 && fl.wedge.n === 4 && fl.chase.n === 2, fl);
check('they sail sideways, their hit boxes turned with them', ['line', 'escort', 'wedge', 'chase'].every(k => (k === 'chase' || fl[k].side > 30) && fl[k].box) && fl.line.far > 120 && fl.wedge.turn > 0.8, fl);
check('they stay on the water and move smoothly', Object.values(fl).every(o => o.dry === 0 && o.jump < 2.2), fl);

const sb = await page.evaluate(() => {
  const f = window.__fv3, out = { down: [], up: [], jump: 0 }; window.stage(); window.hold(400, 80);
  window.sf('world.enemies.push(G("sub", 200, 60 - Math.floor(world.scroll), { st: "up", stT: 5, ta: PI / 2, cd: 9999 }))'); let last = null, vis = 0;
  for (let g = 0; g < 420; g++) { f.step(1); if (g % 3) continue; f.draw(); const o = [...f.boats.values()].find(b => b.key === 'sub'); if (!o) break; const y = o.grp.position.y, st = o.e.st, p = o.body.rotation.x; if (last !== null) out.jump = Math.max(out.jump, Math.abs(y - last)); last = y;
    if (st === 'dive') out.down.push([+y.toFixed(1), +p.toFixed(2)]); if (st === 'rise') out.up.push([+y.toFixed(1), +p.toFixed(2)]); if (y < -9) out.deep = o.unders.every(u => u.visible); if (st === 'up' && g > 60) { out.back = +y.toFixed(1); break; } }
  return out;
});
check('the submarine goes down bow first, step by step, and is seen under the water', sb.down.length > 8 && sb.down[sb.down.length - 1][0] < -2 && Math.max(...sb.down.map(q => q[1])) > 0.1 && sb.deep === true && sb.jump < 1.2, sb);
check('it comes up bow first and lies on the water again', sb.up.length > 8 && Math.min(...sb.up.map(q => q[1])) < -0.1 && Math.abs(sb.back) < 1, sb);

const sk = await page.evaluate(() => {
  const f = window.__fv3, out = {}; window.stage(); window.hold(400, 80);
  window.sf('(() => { const sc = Math.floor(world.scroll); world.enemies.push(G("destroyer", 150, 60 - sc, { ta: PI / 2, tb: PI / 2, cdA: 9999, cdB: 9999, v: 0 }), G("pt", 220, 60 - sc, { ta: PI / 2, cd: 9999, v: 0, dx: 0 }), G("sub", 270, 60 - sc, { st: "up", stT: 170, ta: PI / 2, cd: 9999 })); })()');
  f.step(2); f.draw(); window.sf('for (const e of world.enemies.slice()) { e.hp = 0; killE(e); }'); f.step(1); f.draw();
  const B0 = Object.fromEntries([...f.boats.values()].map(o => [o.key, o])), run = n => { for (let i = 0; i < n; i += 5) { f.step(5); f.draw(); } };
  out.n = Object.values(B0).filter(o => o.sink).length; run(130); const D = B0.destroyer; out.halves = D.sink.parts ? D.sink.parts.length : 0; out.apart = D.sink.parts ? D.sink.parts[0].position.z - D.sink.parts[1].position.z : 0;
  out.tilt = { pt: Math.abs(B0.pt.body.rotation.x), sub: Math.abs(B0.sub.body.rotation.x) }; out.bits = f.wreck3.bits.length; run(150); out.small = f.boats.size; run(80); out.left = f.boats.size; return out;
});
check('a sinking ship: the destroyer breaks in two, the others stand on end, flotsam floats up', sk.n === 3 && sk.halves === 2 && sk.apart > 4 && sk.tilt.pt > 0.3 && sk.tilt.sub > 0.2 && sk.bits > 8, sk);
check('they are gone once they are down, the small ones first', sk.small === 1 && sk.left === 0, sk);

const hz = await page.evaluate(() => { const f = window.__fv3; f.draw(); const b = f.haze.box, s = b.parentNode, a = [...b.children].map(d => d.style.transform); f.step(30); f.draw(); return { share: b.offsetHeight / s.clientHeight, rows: b.children.length, moved: [...b.children].every((d, i) => d.style.transform !== a[i]), art: [...b.children].every(d => /data:image/.test(d.style.backgroundImage)) }; });
check('the cloud at the top reaches down an eighth of the picture at most, and drifts', hz.share > 0.03 && hz.share < 0.125 && hz.rows === 3 && hz.moved && hz.art, hz);

/* the traffic: nothing runs through anything; what touches all the same crashes */
const tr = await page.evaluate(() => {
  const f = window.__fv3, B = f.B, out = {}, n = q => window.sf('world.enemies.filter(e => !e.dead && ' + q + ').length'), W = '-Math.floor(world.scroll)';
  const run = (k, near) => { let clip = 0, min = 999; for (let i = 0; i < k; i++) { window.hold(400, 330); f.step(1); clip += B.clipList().length; if (near) min = Math.min(min, window.sf(near)); } return { clip, min: Math.round(min) }; };
  const fresh = () => { window.stage(); B.traffic.crashes.length = 0; };
  fresh(); window.sf(`world.enemies.push(G('destroyer', 270, 120 ${W}, { ta: 0, tb: 0, cdA: 9999, cdB: 9999, v: 0.5, hd: 0 }), G('pt', 380, 122 ${W}, { ta: 0, cd: 9999, v: 0, dx: 0 }))`); window.sf("window.D = world.enemies[0]; window.P = world.enemies[1]; const u = ENT.destroyer.update; D.v = 0; P.v = 0");
  f.step(4); f.draw(); window.sf("D.wx = P.wx - 8; D.wy = P.wy"); f.step(1); out.ram = { pt: n("e.type === 'pt'"), dd: n("e.type === 'destroyer'"), crashes: B.traffic.crashes.map(c => c.slice(1, 3).join('>')) }; f.draw(); out.ram.sinks = [...f.boats.values()].filter(o => o.sink).length;
  fresh(); const s0 = window.sf('run.score'); window.sf("for (const x of [150, 220]) world.enemies.push(mkFighter(x, 150, x < 200 ? 0 : PI, 1.6, { turn: 0 })); for (const e of world.enemies) { e.fireAt = -1; }"); const c1 = run(40, 'world.enemies.length < 2 ? 999 : Math.hypot(world.enemies[0].x - world.enemies[1].x, world.enemies[0].y - world.enemies[1].y)');
  out.pass = { ...c1, crashes: B.traffic.crashes.length, left: n("e.type === 'fighter' && !e.crash") };
  fresh(); window.sf("for (const x of [140, 240]) world.enemies.push(mkFighter(x, 120, PI / 2, 1, { turn: 0 })); for (const e of world.enemies) e.fireAt = -1"); f.step(4); window.sf("world.enemies[0].x = world.enemies[1].x; world.enemies[0].y = world.enemies[1].y; world.enemies[0].lift = world.enemies[1].lift = 0"); f.step(1);
  out.mid = { crashes: B.traffic.crashes.map(c => c.slice(1, 3).join('>')), falling: n('e.crash') }; out.points = window.sf('run.score') - s0;
  return out;
});
check('a ship run down by a bigger one sinks, the bigger one sails on', tr.ram.pt === 0 && tr.ram.dd === 1 && tr.ram.crashes[0] === 'destroyer>pt' && tr.ram.sinks === 1, tr);
check('two fighters head on pass one over the other', tr.pass.clip === 0 && tr.pass.crashes === 0 && tr.pass.left === 2 && tr.pass.min < 14, tr);
check('two that touch at one height both come down, for no points', tr.mid.crashes.length === 1 && tr.mid.falling === 2 && tr.points === 0, tr);

/* the level as it is flown, the page's own attacks on */
const run = await page.evaluate(() => {
  const f = window.__fv3, B = f.B; window.sf('director = window.dir0'); window.stage(); window.sf('world.scrollTarget = SCROLL'); B.auto = true; B.traffic.crashes.length = 0; const out = { clips: 0, seenClips: [], fleets: {}, dives: {}, solo: 0, maxDive: 0, dry: 0 }, seen = new Set();
  while (f.info.scroll < 2600) { window.hold(224 + 90 * Math.sin(f.info.gf / 200), 250); f.step(1); const C = B.clipList(), D = B.divers(), L = B.fleets(); if (C.length) { out.clips++; if (out.seenClips.length < 5) out.seenClips.push(C[0]); } out.maxDive = Math.max(out.maxDive, D.length);
    for (const d of D) if (!seen.has(d.id)) { seen.add(d.id); out.dives[d.kind] = (out.dives[d.kind] || 0) + 1; } for (const e of L) { if (e.x > 0 && e.x < 448 && !B.water(e.x, e.wy)) { out.dry++; out.where = [e.kind, Math.round(e.x), Math.round(e.y), +e.hd.toFixed(2), Math.round(f.info.scroll), window.sf('terrainType(' + Math.floor(e.x) + ',' + Math.floor(e.wy) + ')')]; } if (!seen.has(e.id)) { seen.add(e.id); if (e.kind === 'solo') out.solo++; else out.fleets[e.kind] = (out.fleets[e.kind] || 0) + 1; } } }
  out.crashes = B.traffic.crashes.length; out.warn = B.warn.slice(); return out;
});
check('in play the dives and the fleets come by themselves', Object.keys(run.dives).length >= 2 && Object.keys(run.fleets).length >= 1 && run.maxDive <= 4 && run.dry === 0, run);
check('in play no vehicle is ever inside another, and a crash is rare', run.clips === 0 && run.crashes <= 5, run);
check('no errors', errors.length === 0 && run.warn.length === 0, [errors.slice(0, 4), run.warn]);

await browser.close();
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
