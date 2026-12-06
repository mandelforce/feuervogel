// Survival balance probe (run by hand): a dodging bot flies a whole Survival run and reports, level by level, the clock when the boss came,
// how long the boss took, the ship's level, XP and medals (by kind), and the damage the ship took. The ship can't die (its HP stops at 1),
// so the run always reaches the end and the damage it would have taken is still counted.
// Needs Node and Playwright; serve the folder first (python3 -m http.server 8000).
//   node tests/survival-balance.mjs            a loop 1 run (levels 1, 2, 3, 4, 6)
//   node tests/survival-balance.mjs --loop     a loop 2 run (its own run from zero on the Campaign's loop levels)
//   node tests/survival-balance.mjs --route 5  take the Winter Line instead of the Iron Forest
//   node tests/survival-balance.mjs --safe     draft Hull, Armour, Field repair and Talons before guns (default: guns first, a glass cannon)
//   node tests/survival-balance.mjs --skill veteran   a bot with human limits (tests/skill-bot.js: rookie, veteran, ace) instead of the plain dodging bot
//   node tests/survival-balance.mjs --guns SHA  take only these guns (S Scatter, L Lance, H Seekers, A Arc, T Heckschütze, F Flak, O Trabant, M Minenleger, B Breitseite, U Bumerang, W Flammenwerfer, Z Feuerspur): one build, for comparing guns
import { chromium } from 'playwright';
import { readFileSync } from 'fs';
const PAGE = process.env.STARFALL_URL || 'http://localhost:8000/';
const loop = process.argv.includes('--loop'), ri = process.argv.indexOf('--route'), route = ri > 0 ? +process.argv[ri + 1] : 4, si = process.argv.indexOf('--skill'), skill = si > 0 ? process.argv[si + 1] : '', safe = process.argv.includes('--safe'), gi = process.argv.indexOf('--guns'), only = gi > 0 ? process.argv[gi + 1] : '';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 400, height: 760 } });
await page.route(/workers\.dev/, r => r.abort());
page.on('pageerror', e => console.error('page error:', e.message));
await page.addInitScript(() => { localStorage.clear(); });
await page.goto(PAGE);
await page.waitForFunction(() => typeof window.__sf === 'function' && window.__sf('!app.booting'), null, { polling: 100, timeout: 60000 });
const peek = code => page.evaluate(c => window.__sf(c), code);
await peek(readFileSync(new URL('./harness.js', import.meta.url), 'utf8'));
if (skill) await peek(readFileSync(new URL('./skill-bot.js', import.meta.url), 'utf8'));
await peek(`(() => {
  /* v0.9: the guns' range starts short, so the bot closes in as a player would: to 70 % of its longest gun's reach below the lowest plane above it, and in a boss
     fight (a long one, worth the risk) to its shortest gun's reach below the boss's lowest part (at least 50 px); never above 30 % of the screen. The Heckschütze covers the rear, the Minenleger and the Feuerspur where the ship was, the Breitseite its sides: they don't count */
  SF.prefY = ty => { const s = run.survival, p = player; if (!s || !p) return ty;
    let hi = 0, lo = 1e9; for (const g of s.guns) { if ('TMZB'.includes(g.w)) continue; const R = SV_GUNS[g.w][g.L - 1], r = g.evo ? H * 0.6 : R.rg ? R.rg * H : R.r || R.len || 40; hi = Math.max(hi, r); lo = Math.min(lo, r); }
    let y = -1, boss = false; for (const e of world.enemies) { if (e.dying || e.dead || e.y < 10) continue;
      if (e.type === 'boss') { boss = true; for (const q of e.parts || []) if (!q.dead && !q.off) y = Math.max(y, e.y + (q.oy || 0) + (q.hh || 0)); } else if (!boss && !e.ground && e.y < p.y - 20) y = Math.max(y, e.y); }
    return y < 0 ? ty : clamp(Math.min(ty, y + (boss ? Math.max(50, lo * 0.7) : hi * 0.7)), H * 0.3, ty); };
  window.BAL = { lv: [], cur: null, done: false, route: ${route}, loop: ${loop}, safe: ${safe} };
  const B = window.BAL, hit0 = svHit, medal0 = svMedal;
  svHit = function (c) { const s = run.survival, h0 = s.hp, r = hit0(c); if (B.cur) { const d = h0 - Math.max(0, s.hp); B.cur.dmg += d; B.cur.hits++; if (world.bossSpawned) B.cur.bdmg += d; } if (s.hp <= 0) { s.hp = 1; player.inv = SV.INV; return true; } return r; };
  svMedal = function (xp, mt) { const s = run.survival, x0 = s.xp, l0 = s.lv, n0 = s.need; const r = medal0(xp, mt); if (B.cur) { B.cur.xp += s.lv > l0 ? s.xp + n0 - x0 : s.xp - x0; B.cur.med[mt || (xp ? 'x' : 'b')] = (B.cur.med[mt || (xp ? 'x' : 'b')] || 0) + 1; } return r; };
  const dm0 = dropMedals; B.src = {};
  dropMedals = function (x, y, n, mt) { const st = (new Error().stack || '').split(String.fromCharCode(10))[2] || '', f = (st.match(/at ([A-Za-z0-9_]+)/) || [])[1] || '?'; B.src[f] = (B.src[f] || 0) + n; return dm0(x, y, n, mt); };
  B.open = () => { const s = run.survival; B.cur = { lvN: s.lvN, loop: s.loop | 0, T0: s.T, boss: null, bossEnd: null, bdmg: 0, orbs0: s.tele.orbs, orbs: 0, cards0: s.tele.picks.length, cards: 0, lv0: s.lv, lv: 0, xp: 0, med: {}, dmg: 0, hits: 0, hp: 0, max: 0, guns: '' }; B.lv.push(B.cur); };
  B.pick = () => { const s = run.survival, o = s.pick; const pr = k => k[0] === 'g' ? (s.guns.find(g => g.w === k[2]) ? 100 - s.guns.find(g => g.w === k[2]).L : ${JSON.stringify(only)} && !${JSON.stringify(only)}.includes(k[2]) ? -1 : 60) : (B.safe ? { hp: 97, armor: 96, regen: 94, dmg: 50, rate: 45, magnet: 25, talon: 92, laser: 10, nova: 5 } : { dmg: 50, rate: 45, ammo: 48, reach: 44, cal: 42, hp: 40, armor: 38, regen: 30, magnet: 25, talon: 20, laser: 10, nova: 5 })[k] || 0;
    let bi = 0; o.forEach((k, i) => { if (pr(k) > pr(o[bi])) bi = i; }); svChoose(bi); };
})()`);
await peek(`(SF.setMode('real'), startSurvival(${loop ? 1 : 0}), ${skill ? `SF.skill(SF.SKILL.${skill}), ` : ''}BAL.open(), 0)`);
const t0 = Date.now();
for (let k = 0; k < 3000; k++) {
  const r = JSON.parse(await peek(`(() => { const B = BAL;
    for (let i = 0; i < 600; i++) {
      const s = run.survival; if (!s || app.state !== 'play') return JSON.stringify({ end: app.state });
      if (s.pick) { B.pick(); continue; }
      if (s.crate) { svCrateClose(); continue; }
      if (s.route) { svRouteGo(SV_ROUTES.findIndex(r => r.lv === B.route)); B.open(); continue; }
      const lvN = s.lvN, lp = s.loop | 0;
      if (B.cur && world.bossSpawned && B.cur.boss === null) B.cur.boss = s.T;
      if (B.cur && B.cur.boss !== null && B.cur.bossEnd === null && world.enemies.some(e => e.type === 'boss' && e.dying > 0)) B.cur.bossEnd = s.T;
      if (B.cur) { B.cur.orbs = s.tele.orbs - B.cur.orbs0; B.cur.cards = s.tele.picks.length - B.cur.cards0; B.cur.lv = s.lv; B.cur.hp = s.hp; B.cur.max = s.max; B.cur.guns = s.guns.map(g => g.w + g.L + (g.evo ? '*' : '')).join(','); }
      if ((app.results || app.congrats) && gf % 20 === 0) skipResults();
      SF.bot(); update();
      const s2 = run.survival; if (s2 && (s2.lvN !== lvN || (s2.loop | 0) !== lp) && !s2.route) B.open();
    }
    return JSON.stringify({ t: run.survival && run.survival.T });
  })()`));
  if (r.end) { console.log('run ended:', r.end); break; }
  if (k % 50 === 49) console.error(await peek(`JSON.stringify({ T: run.survival && run.survival.T, st: app.state, res: !!app.results, lvN: run.survival && run.survival.lvN })`));
  if (Date.now() - t0 > 25 * 60 * 1000) { console.log('time budget spent'); break; }
}
const B = JSON.parse(await peek('JSON.stringify(BAL.lv)'));
const mmss = f => f == null ? '  -  ' : `${Math.floor(f / 3600)}:${String(Math.floor(f / 60) % 60).padStart(2, '0')}`;
console.log('level  clock  boss@  boss took  lv start->end  cards orbs   XP   medals (b/s/g/other)  dmg (boss)  hits  HP end    guns');
for (const l of B) {
  const bt = l.boss != null && l.bossEnd != null ? ((l.bossEnd - l.boss) / 60).toFixed(0) + ' s' : '-';
  console.log(`${(l.loop ? 'L2-' : '   ') + l.lvN}  ${mmss(l.T0).padStart(6)}  ${mmss(l.boss).padStart(5)}  ${bt.padStart(9)}  ${String(l.lv0).padStart(5)} -> ${String(l.lv).padEnd(4)}  ${String(l.cards).padStart(5)} ${String(l.orbs).padStart(4)}  ${String(Math.round(l.xp)).padStart(5)}  ${[l.med.b || 0, l.med.s || 0, l.med.g || 0, l.med.x || 0].join('/').padStart(16)}  ${(Math.round(l.dmg) + ' (' + Math.round(l.bdmg) + ')').padStart(10)}  ${String(l.hits).padStart(4)}  ${(l.hp + '/' + l.max).padStart(7)}  ${l.guns}`);
}
console.log('medals dropped by source:', await peek('JSON.stringify(BAL.src)'));
console.log('evolutions:', await peek('JSON.stringify(run.survival && run.survival.tele.evo.map(e => [e[0], Math.floor(e[1] / 3600) + ":" + String(Math.floor(e[1] / 60) % 60).padStart(2, "0")]))'));
await browser.close();
