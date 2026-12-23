/* The Three.js demo (demos/threejs/), the war on the ground (bridge.js, WAR): level 2's pinned patrol.
   Checks: it comes by itself, out of sight; the gun catches the patrol in the open, four fall and the rest lie flat; its fire never becomes a shot that can hit the ship; the game's own waves make room for it, but not for long;
   shoot the gun down and the living get up, run past it and are paid for once; leave it and nothing is lost; it comes once, and not on another level.
   Serve the folder (python3 -m http.server), then: node tests/threejs-war.mjs [--verbose] */
import { chromium } from 'playwright';

const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/'), VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const check = (name, ok, info) => { if (ok) { pass++; if (VERBOSE) console.log('ok   ' + name + '  ' + JSON.stringify(info)); } else { fail++; console.log('FAIL ' + name + '  ' + JSON.stringify(info)); } };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errors = [];
/* one flight; save: the gun is shot down once they are pinned */
async function fly(level, save) {
  const page = await browser.newPage({ viewport: { width: 280, height: 450 } }); page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE + `demos/threejs/?level=${level}&god=1&sound=0&quality=low&clouds=0`);
  await page.waitForFunction(() => { const f = window.__fv3; return f && f.info && f.info.state === 'play' && document.getElementById('loading').style.display === 'none'; }, null, { timeout: 90000 });
  const r = await page.evaluate(save => {
    const f = window.__fv3, B = f.B, sf = document.querySelector('iframe').contentWindow.__sf, out = { came: 0, st: [], held: 0, seen: 0, foe: 0 }; f.opt.paused = true;
    for (let n = 0; n < 4200 && !B.war(); n++) f.step(1);
    let w = B.war(); if (!w) return out; out.came = 1; out.top = Math.max(w.gun.wy, ...w.men.map(m => m.wy)) + f.info.scroll; out.men = w.men.length;
    sf('for (const e of world.enemies) if (e.war) { e.hp = 1e9; e.untarget = true; }'); sf('window.dir0 = eshot; window.eN = 0; eshot = function (x, y) { if (world.enemies.some(e => e.war && Math.hypot(e.x - x, e.y - y) < 14)) window.eN++; return dir0.apply(this, arguments); }');
    const s0 = () => sf('run.score'); let shot = false;
    for (let n = 0; n < 2400 && (w = B.war()); n++) {
      if (out.st.at(-1) !== w.st) out.st.push(w.st); if (sf("encHeld('air')")) out.held++; out.seen = Math.max(out.seen, w.shots.length);
      if (w.st === 'pinned' && w.t === 60) { out.flat = [w.men.filter(m => m.k === 'dead').length, w.men.filter(m => m.k === 'prone').length]; f.draw(); out.drawn = [f.ally3.parts.man.count + f.ally3.parts.man2.count, f.tracer3.count];
        if (save) { sf('for (const e of world.enemies) if (e.war) { e.hp = 0; kill(e); }'); const a = s0(); sf('world.shots.length = 0; world.enemies.length = 0; 0'); f.step(1); out.pay = s0() - a; shot = true; } }
      if (shot && B.war() && B.war().t === 200) out.past = B.war().men.filter(m => m.k !== 'dead').map(m => Math.round(B.war().gun.wy - m.wy));
      f.step(1);
    }
    out.foe = sf('window.eN'); f.draw(); out.left = f.ally3.parts.man.count; for (let n = 0; n < 600; n++) f.step(1); out.again = !!B.war(); out.warn = B.warn.slice(); return out;
  }, save);
  await page.close(); return r;
}
const [a, b, c] = await Promise.all([fly(2, true), fly(2, false), fly(4, false)]);
check('it comes by itself on level 2, out of sight above the screen', a.came && b.came && a.top < -4 && b.top < -4 && a.men === 12, [a, b]);
check('the gun catches them in the open: four fall, eight lie flat, all drawn, tracers in the air', [a, b].every(r => r.flat && r.flat.join() === '4,8' && r.drawn[0] === 12 && r.seen > 1), [a, b]);
check('its fire is none of the ship\'s business', a.foe === 0 && b.foe === 0, [a, b]);
check('planes hold off while it is decided, twelve seconds at the most', [a, b].every(r => r.held > 60 && r.held <= 720), [a, b]);
check('the gun shot down: they are paid for, get up and run on past it', a.st.join() === 'march,caught,pinned,free' && a.pay === 1600 && a.past && a.past.filter(d => d > 0).length >= 6, a);
check('the gun left alone: they stay, nothing is lost, the scene scrolls away', b.st.join() === 'march,caught,pinned', b);
check('it comes once, leaves nothing behind, and only on level 2', !a.again && !b.again && a.left === 0 && b.left === 0 && !c.came && !a.warn.length, [a, b, c]);
check('no page errors', errors.length === 0, errors.slice(0, 5));
await browser.close();
console.log(fail ? `${fail} FAILED, ${pass} passed` : `all ${pass} passed`);
process.exit(fail ? 1 : 0);
