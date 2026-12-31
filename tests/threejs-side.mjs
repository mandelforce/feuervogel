/* Level 1's boss, the Iron Leviathan's own broadside (SIDE and LEV.high in demos/threejs/bridge.js): the ship's course off the coast, the guns that run out of its side, the shells that strike where a ring has shown it, on the sea and on the
   coast behind the player. Needs a server at STARFALL_URL (default http://localhost:8000/).
   Usage: node tests/threejs-side.mjs */
import { chromium } from 'playwright';
const BASE = process.env.STARFALL_URL || 'http://localhost:8000/', browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
/* fly: 'left' and 'right' stay on that side; 'dodge' keeps out of rings and shells at the ship's speed; 'ring' sits in a ring as its shell strikes, 'beside' just outside one */
async function fly(mode) {
  const page = await browser.newPage({ viewport: { width: 200, height: 360 } }), errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE + 'demos/threejs/?level=1&land=valley&at=4662&god=1&sound=0&quality=low&clouds=0');
  await page.waitForFunction(() => window.__fv3 && __fv3.info && __fv3.info.state === 'play' && document.getElementById('loading').style.display === 'none', null, { timeout: 90000 });
  const o = await page.evaluate(mode => {
    const f = __fv3, B = f.B, sf = document.querySelector('iframe').contentWindow.__sf, o = { shots: 0, early: 0, off: 0, far: 0, wet: 0, dry: 0, hits: 0, jerk: 0, spin: 0, max: 0, ashore: 0, frames: 0 }; f.opt.paused = true; B.auto = false;
    sf('window.hits = 0; window.why = []; die = function (w) { window.hits++; window.why.push(w); }; 0');
    const boss = () => sf('(e => e ? { x: e.x, y: e.y, hd: e.hd || 0, mt: e.mt, t: e.lv && e.lv.st === "high" ? e.lv.t : 0, out: e.lv ? e.lv.out : 0, sd: e.lv ? e.lv.sd : 0, st: e.lv ? e.lv.st : "" } : null)(world.enemies.find(e => e.type === "boss"))');
    const clean = 'world.shots.length = 0; world.enemies = world.enemies.filter(e => e.type === "boss"); ';
    let i = 0, b; for (; i < 2600; i++) { sf(clean + 'player.x = 224; player.y = 380; 0'); f.step(1); if (i % 4 === 0) f.groundWork(); b = boss(); if (b && b.t > 300 && b.st === 'high') break; }
    o.held = [sf('world.scrollTarget'), f.info.scroll]; sf('(e => { for (const p of e.parts) if (p.k === "main" || p.k === "aa") { p.hp = 0; p.dead = true; } e.parts.find(p => p.k === "core").cd = 1e9; })(world.enemies.find(e => e.type === "boss")); world.ebul.length = 0; 0');
    let px = mode === 'right' ? 330 : 130, py = 372, was = b, vel = null, cur = null, seen = new Set(); const ev = B.events, push = ev.push; ev.push = function (e) { if (e.k === 'Qgun') { o.shots++; const q = boss(); if (q.out < 1) o.early++; const c = Math.cos(q.hd), s = Math.sin(q.hd), dx = e.x - q.x, dy = e.wy + f.info.scroll - q.y, lx = (dx * c + dy * s) * q.sd; if (lx < 68 || lx > 92) o.off++; } if (e.k === 'Qhit') o.wet++; if (e.k === 'Qland') o.dry++; return push.apply(this, arguments); };
    for (let n = 0; n < 1300; n++) {
      const g = B.sideGuns(), sc = f.info.scroll; sf('(e => { e.parts.find(p => p.k === "core").cd = 1e9; for (const p of e.parts) if (p.k === "side") p.hp = p.maxhp; })(world.enemies.find(e => e.type === "boss")); 0');
      if (mode === 'dodge') { const L = sf('world.ebul.map(q => [q.x, q.y, q.vx, q.vy])'), cost = (x, y) => { let c = Math.abs(x - 224) * 0.002 + Math.abs(y - 350) * 0.004; for (const m of g.marks) { const left = m.n - m.t; if (left < 40) { const d = Math.hypot(x - m.x, y - m.wy - sc); if (d < m.r + 8) c += (m.r + 9 - d) * (left < 14 ? 6 : 2); } } for (const m of g.cols) if (m.t < 14 && Math.hypot(x - m.x, y - m.wy - sc) < m.r + 4) c += 90; for (const q of L) for (let k = 1; k < 26; k += 3) { const d = Math.hypot(x - q[0] - q[2] * k, y - q[1] - q[3] * k); if (d < 12) c += (13 - d) * 9 / (1 + k * 0.12); } return c; };
        let best = 1e9, at = [px, py]; for (let a = 0; a < 17; a++) { const s = a ? 1.9 : 0, x = Math.max(60, Math.min(388, px + Math.cos(a * Math.PI / 8) * s)), y = Math.max(300, Math.min(384, py + Math.sin(a * Math.PI / 8) * s)), c = cost(x + (x - px) * 4, y + (y - py) * 4) + cost(x, y); if (c < best) { best = c; at = [x, y]; } } [px, py] = at; }
      if (mode === 'ring' || mode === 'beside') { if (!cur) { const m = g.marks.find(m => m.n - m.t < 5 && m.n - m.t > 2 && !seen.has(m) && !g.marks.some(q => q !== m && Math.hypot(q.x - m.x, q.wy - m.wy) < 34) && !g.cols.some(q => q.t < 16 && Math.hypot(q.x - m.x, q.wy - m.wy) < 34)); if (m) { seen.add(m); cur = { m, n: 0 }; } } px = 224; py = 60; if (cur) { cur.n++; const d = mode === 'ring' ? cur.m.r - 3 : cur.m.r + 3; px = cur.m.x + d; py = cur.m.wy + sc; if (cur.n > 18) { o.tried = (o.tried || 0) + 1; cur = null; } } sf('world.ebul.forEach(q => { q.r = 0; }); 0'); }
      sf(clean.replace('world.enemies = ', 'world.enemies = ') + 'player.x = ' + px + '; player.y = ' + py + '; player.inv = 0; 0'); f.step(1); if (n % 4 === 0) f.groundWork(); if (n % 25 === 0) f.draw();
      b = boss(); if (!b) break; const v = [b.x - was.x, b.y - was.y]; if (vel && b.t > 1) { const r = b.t > 525 && b.t < 990 ? 0 : Math.hypot(v[0] - vel[0], v[1] - vel[1]); o.jerk = Math.max(o.jerk, r); o.spin = Math.max(o.spin, Math.abs(b.hd - was.hd)); } if (b.t > 900 && !o.go) { o.go = sf('world.scrollTarget'); } if (b.t && b.t < 905) o.sway = Math.max(o.sway || 0, Math.abs(f.info.scroll - o.held[1])); vel = v; was = b; o.max = Math.max(o.max, Math.abs(b.hd)); if (b.t) { o.frames = b.t; o.side = o.side || (b.t > 300 ? [b.sd, 0] : 0); } else if (o.frames) { o.end = b.st; for (let k = 0; k < 90; k++) f.step(1); break; }
    }
    o.hits = sf('window.hits'); o.why = [...new Set(sf('window.why'))]; o.craters = f.chase.craters.length; o.moved = f.info.scroll - o.held[1]; o.warn = B.warn; return o;
  }, mode);
  await page.close(); return { ...o, errors };
}
const [l, r, d, k, s] = await Promise.all(['left', 'right', 'dodge', 'ring', 'beside'].map(fly)), R = [l, r, d, k, s]; await browser.close();
let bad = 0, n = 0; const ok = (c, name, ...x) => { n++; if (!c) { bad++; console.log('FAIL ' + name, ...x.map(v => JSON.stringify(v))); } else if (process.argv.includes('--verbose')) console.log('ok   ' + name, ...x.map(v => JSON.stringify(v))); };
ok(R.every(v => v.max > 2.8 && v.max < 3.1 && v.frames >= 1298 && v.end === 'turn'), 'it lies along the coast, and when it has fired it turns for the open sea', R.map(v => [v.max, v.frames, v.end]));
ok(R.every(v => v.jerk < 0.12 && v.spin < 0.0095), 'like a heavy ship: no jump and no sudden turn', R.map(v => [v.jerk, v.spin]));
ok(R.every(v => v.side && v.side[0]), 'one side faces the coast', R.map(v => v.side));
ok(R.every(v => v.shots >= 12 && v.shots <= 32 && !v.early && !v.off), 'every shell leaves a gun that has run out of its side (those beyond the edge of the screen are silent)', R.map(v => [v.shots, v.early, v.off]));
ok(l.wet > 2 && l.dry > 2 && r.wet > 2 && r.dry > 1 && l.craters > 1, 'the shells strike the sea and the land, and leave craters there', [l.wet, l.dry, l.craters], [r.wet, r.dry, r.craters]);
ok(k.tried > 2 && k.hits >= k.tried && s.tried > 2 && s.hits === 0, 'a shell kills in its ring, not beside it', [k.tried, k.hits], [s.tried, s.hits, s.why]);
ok(d.hits === 0, 'a pilot who dodges is not hit', d.hits, d.why);
ok(R.every(v => v.held[0] === 0 && v.sway < 1 && v.go > 0 && v.moved > 100), 'the coast stays in sight until the broadside is over, then the sea goes on', R.map(v => [v.held, v.sway, v.go, v.moved]));
ok(R.every(v => !v.errors.length && !v.warn.length), 'no page errors', R.map(v => [v.errors, v.warn]));
console.log(bad ? `${bad} FAILED, ${n - bad} passed` : `all ${n} passed`); process.exit(bad ? 1 : 0);
