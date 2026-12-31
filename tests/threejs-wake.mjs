/* The Three.js demo (demos/threejs/), level 1: the ships' wakes (wake.js) lie on the water. A boat that turns leaves a curve behind it and what it has laid stays where it is, spreads and
   fades; one held up on the spot makes none; the Iron Leviathan, which goes astern in the fight, has its foam before its bow and none behind its stern.
   Serve the folder (python3 -m http.server), then: node tests/threejs-wake.mjs [--verbose] */
import { chromium } from 'playwright';

const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/'), VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const check = (name, ok, info) => { if (ok) { pass++; if (VERBOSE) console.log('ok   ' + name + '  ' + JSON.stringify(info)); } else { fail++; console.log('FAIL ' + name + '  ' + JSON.stringify(info)); } };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await browser.newPage({ viewport: { width: 240, height: 400 } }), errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error' && !/leaderboard|workers\.dev|Failed to load resource|net::ERR/i.test(m.text())) errors.push(m.text()); });
await page.goto(BASE + 'demos/threejs/?level=1&god=1&sound=0&clouds=0');
await page.waitForFunction(() => { const f = window.__fv3; return f && f.info && f.info.state === 'play' && document.getElementById('loading').style.display === 'none'; }, null, { timeout: 90000 });

/* the trails by themselves, a boat of the test's own: east, a quarter turn to the south, then stopped */
const tr = await page.evaluate(() => {
  const f = window.__fv3, w = f.wakes, out = {}; f.opt.paused = true; w.clear(); let x = 0, z = 0, h = 0, gf = 1e6; const R = f.renderer, put = on => w.put('t', x, z, Math.cos(h), Math.sin(h), 14, 5, 1, gf);
  const sail = (n, v, dh) => { for (let i = 0; i < n; i++) { h += dh; x += Math.cos(h) * v; z += Math.sin(h) * v; gf++; put(); } };
  const lit = (px, pz, c) => { const b = w.box, u = Math.round((px - b.x) / b.z * w.rt.width), v = Math.round((pz - b.y) / b.w * w.rt.height), d = new Uint8Array(9 * 9 * 4); R.readRenderTargetPixels(w.rt, u - 4, v - 4, 9, 9, d); let m = 0; for (let i = c; i < d.length; i += 4) m = Math.max(m, d[i]); return m; };
  const draw = () => w.draw(R, 0, 0, 400, 640, gf);
  sail(140, 0.8, 0); draw(); const old = w.ships.get('t').runs[0].churn.slice(-6).map(p => [p.x, p.z]); out.behind = lit(x - 24, 0, 1); out.ahead = lit(x + 24, 0, 1); const wx = x - 24;
  sail(50, 0.8, Math.PI / 100); draw(); const now = w.ships.get('t').runs[0].churn; out.moved = Math.max(...old.map(q => Math.min(...now.map(p => Math.hypot(p.x - q[0], p.z - q[1]))))); out.stays = lit(wx, 0, 1); out.stern = [Math.round(x), Math.round(z), +h.toFixed(2)];
  /* (straight behind the turned boat, where a wake fixed to the hull would lie) */ out.fixed = lit(x - Math.cos(h) * 70, z - Math.sin(h) * 70, 1);
  sail(400, 0, 0); draw(); out.faded = lit(wx, 0, 1);
  w.clear(); sail(1, 0, 0); for (let i = 0; i < 200; i++) sail(1, i % 2 ? 0.7 : -0.7, 0.01); draw(); out.jostle = Math.max(lit(x, z, 0), lit(x + 10, z, 1), lit(x - 10, z, 1)); w.clear(); return out;
});
check('a boat leaves its wake behind it', tr.behind > 120 && tr.ahead < 10, tr);
check('it turns and the wake stays where it was laid', tr.moved < 0.01 && tr.stays > 60 && tr.fixed < 30, tr);
check('it fades; a boat jostling on the spot makes none', tr.faded < tr.stays * 0.5 && tr.jostle < 20, tr);

const bo = await page.evaluate(() => {
  const f = window.__fv3; let n = 0; while (!f.info.boss && n < 30000) { f.step(100); n += 100; }
  const B = () => document.querySelector('iframe').contentWindow.__sf("world.enemies.find(e => e.type === 'boss')"), go = k => { for (let i = 0; i < k; i++) { B().parts.forEach(p => { if (!p.dead) p.hp = p.maxhp; }); f.step(1); if (i % 5 === 0) f.draw(); } };
  /* the foam (0..510) in a small patch d beyond one end of the ship, along its own heading (1: before the bow, -1: behind the stern); the other ships' wakes taken away */
  const foam = () => { const w = f.wakes, b = w.box, S = f.boss3, o = S.grp.position, hd = B().hd || 0, half = S.stern.y * S.grp.scale.z; for (const k of [...w.ships.keys()]) if (!/^boss/.test(k)) w.ships.delete(k); w.draw(f.renderer, b.x + b.z / 2, b.y + b.w / 2, b.z, b.w, f.info.gf);
    const at = (e, d) => { const x = o.x - Math.sin(hd) * e * (half + d), z = o.z + Math.cos(hd) * e * (half + d), u = Math.round((x - b.x) / b.z * w.rt.width), v = Math.round((z - b.y) / b.w * w.rt.height), n = 13; if (u < 7 || v < 7 || u > w.rt.width - 7 || v > w.rt.height - 7) return -1; const D = new Uint8Array(n * n * 4); f.renderer.readRenderTargetPixels(w.rt, u - 6, v - 6, n, n, D); let s = 0; for (let i = 0; i < D.length; i += 4) s += D[i] + D[i + 1]; return Math.round(s / (n * n)); };
    return { hd: +hd.toFixed(2), t: B().lv.t, stern: at(-1, 14), bow: at(1, 24) }; };
  const out = []; for (const t of [400, 1200, 1250]) { let i = 0; while (B().lv.t < t && i++ < 2000) go(5); f.draw(); out.push(foam()); } return out;
});
check('the Iron Leviathan leaves its wake astern as it runs for the sea, and none before its bow along the coast (its stern lies beyond the edge there)', bo.filter(q => q.stern >= 0).length >= 2 && bo.every(q => q.bow < 5 && (q.stern < 0 || q.stern > 5)), bo);
const warn = await page.evaluate(() => window.__fv3.B.warn.slice());
check('neither page nor bridge reports errors', errors.length === 0 && warn.length === 0, { errors, warn });
console.log(`${pass} passed, ${fail} failed`); await browser.close(); process.exit(fail ? 1 : 0);
