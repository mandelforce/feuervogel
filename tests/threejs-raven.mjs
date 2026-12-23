/* The Three.js demo (demos/threejs/), the Raven Prototype as a 3D model, in both its looks (models-raven-orb.js: a bomber that runs on caught power orbs; models-raven.js, ?raven=steel: bare steel).
   The fight is the game's own. Brings the duel of level 6 on at once, the Campaign's first pass. Checks, for each look: it is a model, not a picture, alone, where the game has it; as wide and long as its
   art, its engines where the game lights them; its beak opens before the nose fires and shuts again, touching neither the head nor the nose; shot down it falls burning and its wreck lies dark; on its
   pad it stands on its wheels with its steps and fuel cart, its engines cold, then climbs away, folds its wheels and leaves the cart behind.
   Serve the folder (python3 -m http.server), then: node tests/threejs-raven.mjs [steel|orb] [--verbose] */
import { chromium } from 'playwright';

const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/'), VERBOSE = process.argv.includes('--verbose'), LOOKS = ['steel', 'orb'].filter(l => process.argv.includes(l));
let pass = 0, fail = 0;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
async function run(look) {
  const check = (name, ok, info) => { if (ok) { pass++; if (VERBOSE) console.log(`ok   ${look}: ${name}  ` + JSON.stringify(info)); } else { fail++; console.log(`FAIL ${look}: ${name}  ` + JSON.stringify(info)); } };
  const page = await browser.newPage({ viewport: { width: 300, height: 480 } }), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/leaderboard|workers\.dev|Failed to load resource|net::ERR/i.test(m.text())) errors.push(m.text()); if (/not found in the game/.test(m.text())) errors.push(m.text()); });
  await page.goto(BASE + 'demos/threejs/?level=6&god=1&sound=0&clouds=0&raven=' + look);
  await page.waitForFunction(() => { const f = window.__fv3; return f && f.info && f.info.level === 6 && f.info.state === 'play' && document.getElementById('loading').style.display === 'none'; }, null, { timeout: 90000 });

  const at = await page.evaluate(() => {
    const f = window.__fv3; f.opt.paused = true; window.sf = document.querySelector('iframe').contentWindow.__sf; f.step(60); window.sf('spawnProtoDuel(() => {}); 0'); window.old = window.sf("world.enemies.find(e => e.type === 'protoDuel')"); window.hold = 1;
    window.go = (n, each) => { for (let i = 0; i < n; i++) { if (window.hold && !window.old.dying) window.old.hp = window.old.maxhp * window.hold; f.step(1); if (i % (each ? 2 : 10) === 0 || i === n - 1) { f.draw(); if (each) each(i); } } };
    window.go(100); const o = window.O = f.ravens.get(window.old.__fv); return { n: f.ravens.size, model: !!o && !o.moth, orb: !!o && o.orb, orbs: o && o.orbs.length, props: o && o.props.length, card: f.cards.has(window.old.__fv), at: [o.grp.position.x + 224 - window.old.x, o.grp.position.z + f.info.scroll - window.old.y], y: o.grp.position.y, warn: f.B.warn.slice() };
  });
  check('it is a model, alone, where the game has it', at.n === 1 && at.model && !at.card && !at.warn.length && at.at.every(v => Math.abs(v) < 0.01) && at.y > 30, at);
  check('it has the look that was asked for', at.orb === (look === 'orb') && at.orbs === (at.orb ? 3 : 0) && at.props === (at.orb ? 4 : 0), at);

  const size = await page.evaluate(() => {
    const o = window.O, V = o.grp.position.constructor, v = new V(), B = [99, -99, 99, -99]; o.wings3.forEach(w => { w.g.rotation.z = 0; }); o.beak.forEach(b => { b.rotation.y = 0; }); o.grp.updateMatrixWorld(true); const inv = o.body.matrixWorld.clone().invert();
    for (const m of o.skins) { const P = m.geometry.attributes.position, C = m.geometry.attributes.color; for (let i = 0; i < P.count; i++) { if (C.getX(i) + C.getY(i) + C.getZ(i) < 0.03) continue; v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).applyMatrix4(inv); B[0] = Math.min(B[0], v.x); B[1] = Math.max(B[1], v.x); B[2] = Math.min(B[2], v.z); B[3] = Math.max(B[3], v.z); } }
    return { box: B.map(q => +q.toFixed(1)), jets: o.flames.map(m => { m.getWorldPosition(v); v.applyMatrix4(inv); return +v.x.toFixed(1); }), game: window.sf('protoEngines(SPR.proto, 1)'), art: window.sf('[SPR.proto.w, SPR.proto.h]') };
  });
  check('it is as wide and long as its art', Math.abs(size.box[1] - size.box[0] - size.art[0]) < 4 && Math.abs(size.box[3] - size.box[2] - size.art[1]) < 4, size);
  check('its four engines are where the game lights them', size.jets.length === 4 && size.game.every(g => size.jets.some(x => Math.abs(x - (Array.isArray(g) ? g[0] : g.x)) < 2)), size);

  const beak = await page.evaluate(() => { const o = window.O, out = { max: 0, min: 9, gap: 99 }; window.go(260, () => { out.max = Math.max(out.max, o.mouth); if (window.old.t2 > 200) out.min = Math.min(out.min, o.mouth); }); return out; });
  check('its beak opens before the nose fires and shuts again', beak.max > 0.9 && beak.min < 0.15, beak);

  const fall = await page.evaluate(() => {
    const f = window.__fv3, o = window.O, out = { y: [] }; window.hold = 0; window.sf("kill(world.enemies.find(e => e.type === 'protoDuel'))"); for (let i = 0; i < 9; i++) { window.go(10); out.y.push(+o.grp.position.y.toFixed(1)); } window.go(12);
    out.dead = !!window.old.dead; out.wreck = f.ravens.has(window.old.__fv) && !!o.dead; out.lit = [...o.flames, ...o.glow].some(q => q.visible); out.orbs = o.orbs.some(q => q.q.visible); let n = 0; while (f.ravens.has(window.old.__fv) && n < 1500) { f.step(40); f.draw(); n += 40; } out.left = n; return out;
  });
  check('shot down it falls, its wreck lies dark and leaves with the ground', fall.y.every((v, i) => !i || v < fall.y[i - 1]) && fall.dead && fall.wreck && !fall.lit && !fall.orbs && fall.left < 1500, fall);

  const pad = await page.evaluate(() => {
    const f = window.__fv3, g = window.sf("(() => { const e = E('proto', Object.assign({ x: 224, y: 120, wx: 224, wy: 120 - Math.floor(world.scroll), ground: true, keep: true, untarget: true, hull: 'old' }, protoBox('proto', 'old'))); world.enemies.push(e); return e; })()"); f.step(2); f.draw(); const o = f.ravens.get(g.__fv); if (!o) return null;
    const out = { y: +o.grp.position.y.toFixed(1), nose: +o.grp.rotation.y.toFixed(2), gear: o.gear.visible, jets: o.flames.some(q => q.visible), docks: f.docks.length, hose: f.docks.length && f.docks[0].hose.visible }; g.escape = 1; for (let i = 0; i < 215; i++) { f.step(1); if (i % 5 === 0) f.draw(); }
    out.up = +o.grp.position.y.toFixed(1); out.gear2 = o.gear.visible; out.jets2 = o.flames.some(q => q.visible); out.docks2 = f.docks.length; out.hose2 = f.docks.length && f.docks[0].hose.visible; return out;
  });
  check('on its pad it stands on its wheels, engines cold, beside its cart', pad && pad.y < 15 && Math.abs(pad.nose - Math.PI) < 0.01 && pad.gear && !pad.jets && pad.docks === 1 && pad.hose, pad);
  check('it climbs away, folds its wheels and leaves the cart behind', pad && pad.up > 28 && !pad.gear2 && pad.jets2 && pad.docks2 === 1 && !pad.hose2, pad);
  check('no page errors', errors.length === 0, errors.slice(0, 5));
  await page.close();
}
for (const l of LOOKS.length ? LOOKS : ['steel', 'orb']) await run(l);
await browser.close();
console.log(fail ? `${fail} FAILED, ${pass} passed` : `all ${pass} passed`);
process.exit(fail ? 1 : 0);
