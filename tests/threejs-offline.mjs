/* Feuervogel 3D offline (sw.js): opened once online it is stored whole; then it starts with the server gone, from the 2D game's menu too, and the 2D game's own offline copy stays the 2D game.
   Has a server of its own, which it stops: node tests/threejs-offline.mjs [--verbose] */
import { chromium } from 'playwright';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url)), VERBOSE = process.argv.includes('--verbose');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
let pass = 0, fail = 0, mark = 'v1', broken = false;
const check = (name, ok, info) => { const i = info !== undefined ? '  ' + JSON.stringify(info) : ''; if (ok) { pass++; if (VERBOSE) console.log('ok   ' + name + i); } else { fail++; console.log('FAIL ' + name + i); } };
/* (broken: the connection is cut without an answer, as without a network) */
const server = http.createServer((q, r) => {
  if (broken) { q.socket.destroy(); return; }
  let p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/^\/game/, '')); if (p.endsWith('/')) p += 'index.html';
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream', etag: '"' + mark + fs.statSync(p).size + '"', 'cache-control': 'no-cache' }); fs.createReadStream(p).pipe(r);
});
await new Promise(res => server.listen(0, res));
const BASE = `http://localhost:${server.address().port}/game/`;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 300, height: 480 } }), page = await ctx.newPage(), errors = [];
page.on('pageerror', e => errors.push(e.message));
const plays = () => page.waitForFunction(() => window.__fv3 && __fv3.info && __fv3.info.state === 'play' && document.getElementById('loading').style.display === 'none', null, { timeout: 90000 }).then(() => true, () => false);
const sets = () => page.evaluate(async () => { const o = []; for (const k of await caches.keys()) if (k.startsWith('fv3d-')) { const c = await caches.open(k); o.push({ k, n: (await c.keys()).length, done: !!(await c.match(new URL('../../feuervogel3D/stored', document.baseURI).href)) }); } return o; });
const stored = async not => { for (let i = 0; i < 120; i++) { const s = await sets(); if (s.length === 1 && s[0].done && s[0].k !== not) return s[0]; await page.waitForTimeout(500); } return null; };
const Q = 'feuervogel3D/?god=1&sound=0&quality=low&bloom=0&shadows=0';

await page.goto(BASE + Q); check('online it plays', await plays());
const a = await stored(); check('it is stored whole', a && a.n > 70, a);
/* the same version again: nothing is written; a new one: a new set in place of the old */
await page.reload(); await plays(); await page.waitForTimeout(7000); const b = await sets(); check('the same version is not stored again', b.length === 1 && a && b[0].k === a.k, b);
mark = 'v2'; await page.reload(); await plays(); const c = await stored(a && a.k); check('a new version takes the place of the old', !!c && c.n === (a && a.n), c);

broken = true; server.closeAllConnections(); await ctx.setOffline(true);
await page.goto(BASE + Q + '&level=6').catch(e => errors.push(e.message)); check('without a network it plays, level 6 too', await plays() && await page.evaluate(() => __fv3.info.level === 6 && __fv3.opt.land === 'valley'), errors);
await page.goto(BASE + 'feuervogel3D/?showroom').catch(e => errors.push(e.message)); check('so does the showroom', await page.waitForFunction(() => /item=/.test(location.search), null, { timeout: 60000 }).then(() => true, () => false));
await page.goto(BASE).catch(e => errors.push(e.message)); await page.waitForFunction(() => typeof window.__sf === 'function', null, { timeout: 60000 }).catch(() => {});
check('the 2D game is still the 2D game', await page.evaluate(() => !!document.getElementById('pm3D')));
await page.evaluate(() => window.__sf('app.booting && finishBoot(), app.resumeOffer = null, openMenu(), 0')); await page.click('#pm3D'); check('its menu opens the stored 3D game', await plays() && /feuervogel3D/.test(page.url()), page.url());
check('no page errors', errors.length === 0, errors.slice(0, 5));
await browser.close(); server.closeAllConnections(); server.close();
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
