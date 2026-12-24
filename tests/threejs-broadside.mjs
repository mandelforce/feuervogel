/* The Three.js demo (demos/threejs/), level 1's Broadside on the last stretch before the boss (?land=valley; bridge.js, BROAD).
   Checks: it begins there and not before the coast; every shell has its ring for a good second before it strikes, and strikes there; a ring kills in its own circle and in the moment the column shoots up only; every row leaves a
   gap, never far from the last one's; a pilot no faster than the ship who flies for the gaps and out of the hunting salvos is not hit, one who stays put is; shells leave craters on land; a salvo lured over an enemy wrecks it; then
   the boss comes.
   Serve the folder (python3 -m http.server), then: node tests/threejs-broadside.mjs [--verbose] */
import { chromium } from 'playwright';

const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/'), VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const check = (name, ok, info) => { if (ok) { pass++; if (VERBOSE) console.log('ok   ' + name + '  ' + JSON.stringify(info)); } else { fail++; console.log('FAIL ' + name + '  ' + JSON.stringify(info)); } };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errors = [];
async function fly(mode) {
  const page = await browser.newPage({ viewport: { width: 200, height: 360 } }); page.on('pageerror', e => errors.push(e.stack.slice(0, 300)));
  await page.goto(BASE + 'demos/threejs/?level=1&land=valley&at=3830&god=1&sound=0&quality=low&clouds=0');
  await page.waitForFunction(() => { const f = window.__fv3; return f && f.info && f.info.state === 'play' && document.getElementById('loading').style.display === 'none'; }, null, { timeout: 90000 });
  const r = await page.evaluate(mode => {
    const f = window.__fv3, B = f.B, sf = document.querySelector('iframe').contentWindow.__sf, o = { hits: 0, at: [], frames: 0, shells: 0, early: 0, off: 0, rows: 0, noGap: 0, jump: 0, stopped: 0, lured: 0, salvos: 0, craters: 0, inside: 0, beside: 0, after: 0, st: [] }; f.opt.paused = true;
    sf('window.hits = 0; die = function (k) { if (k === "broadside") window.hits++; }; 0'); const seen = new Map(); let gaps = 0;
    const P = () => sf('[player.x, player.y]');
    for (let n = 0; n < 2900; n++) {
      const w = B.broadside(), l = B.landing(), sc = f.info.scroll; const k = w ? w.st : B.lev() ? 'boss' : ''; if (o.st.at(-1) !== k) o.st.push(k); if (w && !o.from) o.from = [Math.round(sc), sf('run.sortie.bossAt') * 64];
      if (w && w.st === 'broad') { o.frames++; const [px, py] = P(); sf('player.inv = 0; world.enemies = world.enemies.filter(e => e.ground || e.surface); world.ebul.length = 0; 0');
        for (const m of w.marks) { if (m.t < 0) continue; const q = seen.get(m) || { n: 0 }; q.n++; q.x = m.x; q.wy = m.wy; q.free = m.free; if (m.free && m.t <= B.BROAD.follow) q.still = 0; else q.still = (q.still || 0) + 1; seen.set(m, q); }
        for (const c of w.cols) if (c.t === 1) { o.shells++; const q = [...seen.values()].find(v => Math.hypot(v.x - c.x, v.wy - c.wy) < 0.01); if (!q) o.off++; else if (q.still < 45 || q.n < 80) o.early++; }
        if (w.gaps.length !== gaps) { const G = w.gaps.slice(gaps); gaps = w.gaps.length; G.forEach((g, i) => { o.rows++; if (w.marks.some(m => !m.free && Math.abs(m.wy - g.wy) < 34 && Math.abs(m.x - g.x) < B.BROAD.r + 20 && m.row === i)) o.noGap++; if (i) o.jump = Math.max(o.jump, Math.abs(g.x - G[i - 1].x)); }); }
        if (mode === 'gap') { const near = w.marks.filter(m => m.t > -20 && (!m.free || m.t >= B.BROAD.follow - 4)).map(m => [m.x, m.wy + sc, m.n - m.t]).concat(w.cols.filter(c => c.t <= w.kill).map(c => [c.x, c.wy + sc, 0])); let best = null;
          for (const [dx, dy] of [[0, 0], [2.6, 0], [-2.6, 0], [0, 2.6], [0, -2.6], [1.9, 1.9], [-1.9, 1.9], [1.9, -1.9], [-1.9, -1.9]]) { let bad = 0; for (const [x, y, left] of near) { for (const k of [1, 6, 14, 26]) { const d = Math.hypot(px + dx * k - x, py + dy * k - y); if (d < 26) bad += (26 - d) * (left < 34 ? 3 : 1) / Math.sqrt(k); } }
            const g = w.gaps.filter(g => g.wy + sc > py - 60 && g.wy + sc < py + 40 && w.marks.some(m => !m.free && Math.abs(m.wy - g.wy) < 34)).sort((a, b) => Math.abs(a.wy + sc - py) - Math.abs(b.wy + sc - py))[0]; bad += Math.abs(px + dx * 8 - (g ? g.x : 224)) * (g ? 0.12 : 0.02) + Math.abs(py + dy * 8 - 320) * 0.03 + (px + dx < 20 || px + dx > 428 || py + dy > 400 ? 99 : 0); if (!best || bad < best[0]) best = [bad, dx, dy]; }
          sf('player.x += ' + best[1] + '; player.y += ' + best[2] + '; 0'); }
        else if (mode === 'still') sf('player.x = 224; player.y = 320; 0');
        else if (mode === 'edge') { const c = w.cols.find(c => c.t < 2 && c.x > 40 && c.x < 400), k = Math.floor(o.frames / 120) % 3; if (c && !o.cur) { o.cur = { c, k }; sf('window.hits = 0; 0'); } if (o.cur) { const q = o.cur, y = q.c.wy + sc, d = q.k === 1 ? B.BROAD.r + 1.5 : 0; if (q.k === 2 && q.c.t <= w.kill + 1) sf('player.x = 224; player.y = 90; window.hits = 0; 0'); else sf('player.x = ' + (q.c.x + d) + '; player.y = ' + y + '; 0');
            if (q.k === 2 && q.c.t === w.kill + 2) sf('window.hits = 0; 0'); /* (what struck the place where it waited does not count) */
            if (q.k === 2 && q.c.t > w.kill + 1 && w.cols.some(v => v !== q.c && v.t <= w.kill + 1 && Math.hypot(v.x - q.c.x, v.wy - q.c.wy) < B.BROAD.r + 2)) q.near = true; /* (another shell strikes there) */
            if (q.c.t > 40) { const h = sf('window.hits'); if (q.k === 0) o.inside += h > 0; else if (q.k === 1) { if (h > 0 && !w.cols.some(v => v !== q.c && Math.hypot(v.x - q.c.x - d, v.wy + sc - y) < B.BROAD.r + 1)) o.beside++; } else if (!q.near) o.after += h; o.cur = null; o.done = (o.done || 0) + 1; sf('window.hits = 0; 0'); } } else sf('window.hits = 0; player.x = 224; player.y = 90; 0'); }
        else if (mode === 'lure') { const e = sf('(e => e ? [e.x, e.y] : null)(world.enemies.find(e => (e.ground || e.surface) && e.score !== 0 && e.type !== "boss" && !e.dead && !e.dying && e.y > 60 && e.y < 390))'); sf('world.shots.length = 0; ' + (e ? 'player.x = ' + e[0] + '; player.y = ' + (e[1] + 6) + ';' : '') + '0'); }
        if (mode !== 'edge') { const h = sf('window.hits'); if (h > o.hits) { o.hits = h; o.at.push(w.t); } } Object.assign(o, { stopped: w.stopped, lured: w.lured, salvos: w.salvos }); }
if (B.lev()) { o.craters = f.chase.craters.length; break; }
      f.step(1);
    }
    delete o.cur; o.warn = B.warn.slice(); return o;
  }, mode);
  await page.close(); return r;
}
const [g, s, e, l] = await Promise.all(['gap', 'still', 'edge', 'lure'].map(fly)), R = [g, s, e, l];
check('six salvos and more, every shell in its ring, seen in good time', R.every(r => r.salvos >= 8 && r.shells > 90 && r.off === 0 && r.early === 0), R);
check('every row leaves a gap, close to the last one', R.every(r => r.rows === 12 && r.noGap === 0 && r.jump < 64), R.map(r => [r.rows, r.noGap, r.jump]));
check('a column kills in its ring as it shoots up; not beside it, not later', e.inside >= 2 && e.beside === 0 && e.after === 0, e);
check('who flies for the gaps is not hit; who stays is', g.hits === 0 && s.hits > 3, [g, s]);
check('it strikes the land too, and leaves craters', R.some(r => r.craters > 2), R.map(r => r.craters));
check('lured over the enemy the shells wreck what he has there', l.lured >= 1, l);
check('it begins on the last stretch before the boss, who comes next', R.every(r => r.from && r.from[1] - r.from[0] < 180 && /^broad,(pass,)?boss$/.test(r.st.filter(Boolean).join())), R.map(r => [r.st, r.from]));
check('no warnings, no page errors', R.every(r => !r.warn.length) && !errors.length, [R.map(r => r.warn), errors.slice(0, 4)]);
await browser.close();
console.log(fail ? `${fail} FAILED, ${pass} passed` : `all ${pass} passed`);
process.exit(fail ? 1 : 0);
