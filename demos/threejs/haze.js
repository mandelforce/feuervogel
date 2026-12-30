/* Three.js demo: the bank of cloud at the top edge of the picture (used by main.js), over the strip where the game's enemies appear. Three rows of
   cumulus, each a strip of canvas that repeats and drifts at its own speed; the lower a row hangs, the thinner it is, so there is no line anywhere.
   A few elements the browser moves by itself: nothing is drawn again while it drifts. */
const TW = 640, TH = 160;
/* one row: puffs along a strip that joins up at its ends, their undersides at uneven heights */
function strip(seed, n, night, deep) {
  const c = document.createElement('canvas'); c.width = TW; c.height = TH; const x = c.getContext('2d'); let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const lit = night ? '34,42,66' : '244,248,252', mid = night ? '20,26,44' : '218,229,240', puff = (cx, cy, rr, a) => { for (const dx of [-TW, 0, TW]) { if (cx + dx + rr < 0 || cx + dx - rr > TW) continue;
    const g = x.createRadialGradient(cx + dx, cy + rr * 0.25, rr * 0.1, cx + dx, cy, rr); g.addColorStop(0, `rgba(${lit},${a})`); g.addColorStop(0.5, `rgba(${mid},${a * 0.62})`); g.addColorStop(1, `rgba(${mid},0)`); x.fillStyle = g; x.fillRect(cx + dx - rr, cy - rr, rr * 2, rr * 2); } };
  /* clumps: a big puff, smaller ones round its foot */
  for (let i = 0; i < n; i++) { const cx = (i + r() * 0.8) / n * TW, h = TH * deep * (0.25 + 0.75 * r() * r()), R = 26 + r() * 26; puff(cx, Math.min(h, TH - R - 2) * 0.7, R * 1.25, 0.6);
    for (let k = 0; k < 6; k++) { const q = 11 + r() * 17, a = r() * Math.PI; puff(cx + Math.cos(a) * R * 1.1, Math.min(h * 0.75 + Math.sin(a) * R * 0.75, TH - q - 1), q, 0.5); } }
  return c.toDataURL();
}
const ROWS = [{ seed: 71, n: 9, deep: 0.42, h: 1, v: 0.05, o: 1 }, { seed: 1213, n: 7, deep: 0.75, h: 1.25, v: -0.085, o: 0.85 }, { seed: 5, n: 5, deep: 1, h: 1.5, v: 0.14, o: 0.6 }];
export function createHaze(stage, before) {
  const box = document.createElement('div'); box.className = 'haze'; box.style.cssText = 'position:absolute;left:0;right:0;top:0;pointer-events:none;overflow:hidden;'; stage.insertBefore(box, before);
  const rows = ROWS.map(R => { const d = document.createElement('div'); d.style.cssText = `position:absolute;left:0;top:0;height:${(R.h / 1.5 * 100).toFixed(1)}%;opacity:${R.o};will-change:transform;background-repeat:repeat-x;background-size:auto 100%;`; box.appendChild(d); return { R, d }; });
  let F = -1, N = null, H = 0; const art = {};
  return { box, get share() { return F; },
    /* f: how far down the picture it reaches on average, as a share of its height */
    draw(f, night, gf) {
      if (N !== night) { N = night; const A = art[night] || (art[night] = ROWS.map(R => strip(R.seed, R.n, night, R.deep))); rows.forEach((q, i) => { q.d.style.backgroundImage = `url(${A[i]})`; }); box.style.background = night ? 'linear-gradient(to bottom, rgba(14,19,34,.85), rgba(14,19,34,0) 62%)' : 'linear-gradient(to bottom, rgba(222,232,242,.85), rgba(222,232,242,0) 62%)'; }
      const h = stage.clientHeight; if (Math.abs(f - F) > 0.002 || h !== H) { F = f; H = h; box.style.height = (f * 100).toFixed(2) + '%'; for (const q of rows) { q.w = f * h * q.R.h / 1.5 * TW / TH; q.d.style.width = `calc(100% + ${q.w.toFixed(1)}px)`; } }
      for (const q of rows) q.d.style.transform = `translate3d(${(-(((gf * q.R.v) % q.w) + q.w) % q.w).toFixed(2)}px,0,0)`;
    } };
}
