/* The Three.js demo's lag recorder: every frame while it runs, what it cost and what was new in it, then a short text to copy and send.
   Nothing leaves the browser by itself. A frame's parts (mark): game (its steps), ground (chunks built), art (the game's drawing into the atlas, the
   carrier's deck and the overlay), models (the enemies' and the ship's 3D models placed, or built when a kind first comes), send (the atlas's changed slots sent to the graphics chip), gl (the scene handed to the
   graphics chip), ui. What the chip itself takes cannot be read: a late frame whose parts are small was late there, or in the browser. */
const PARTS = ['game', 'ground', 'art', 'models', 'send', 'gl', 'ui'], MAX = 60 * 60 * 10;
export function createRecorder(state) {
  let on = false, F = [], cur = null, t0 = 0, lastNow = 0, base = null, text = '', began = 0;
  const rec = {
    get on() { return on; }, get text() { return text; }, get frames() { return F; },
    start() { F = []; cur = null; lastNow = 0; base = null; text = ''; began = performance.now(); on = true; },
    stop() { if (!on) return text; on = false; cur = null; text = report(); return text; },
    /* a pause or a level being built is not a lag */
    skip() { lastNow = 0; cur = null; },
    begin(now) { if (!on) return; cur = { at: (performance.now() - began) / 1000, iv: lastNow ? now - lastNow : 0, steps: 0, p: [0, 0, 0, 0, 0, 0, 0], notes: [], cpu: 0 }; lastNow = now; t0 = performance.now(); cur.s = t0; },
    mark(part) { if (!cur) return; const t = performance.now(); cur.p[PARTS.indexOf(part)] += t - t0; t0 = t; },
    note(s) { if (cur) cur.notes.push(s); },
    steps(n) { if (cur) cur.steps = n; },
    end() {
      if (!cur) return; cur.cpu = performance.now() - cur.s; const c = state(); if (base) { if (c.programs > base.programs) cur.notes.push((c.programs - base.programs) + ' shaders'); if (c.textures > base.textures) cur.notes.push((c.textures - base.textures) + ' textures'); if (c.quality !== base.quality) cur.notes.push('quality ' + c.quality); }
      base = c; cur.quality = c.quality; cur.scroll = c.scroll; cur.level = c.level; F.push(cur); cur = null; if (F.length >= MAX) rec.stop();
    },
  };
  /* a frame's own time shows in the interval to the next one, so a late interval is put down to the frame before it */
  function report() {
    const G = []; for (let i = 1; i < F.length; i++) if (F[i].iv > 0) G.push({ f: F[i - 1], iv: F[i].iv });
    if (G.length < 30) return 'Too short a recording: play for at least a few seconds.';
    const pc = (a, q) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))], iv = G.map(g => g.iv), mid = pc(iv, 0.5), secs = iv.reduce((s, v) => s + v, 0) / 1000, f1 = v => v.toFixed(1);
    const late = G.filter(g => g.iv > Math.max(mid * 1.5, 20)), cpu = late.filter(g => g.f.cpu > mid * 0.8), c = state(), L = [];
    L.push('FEUERVOGEL 3D LAG REPORT', c.device, `${f1(secs)} s, ${G.length} frames, ${f1(G.length / secs)} fps, level ${F[0].level}, quality ${c.quality}, ${c.size}`);
    L.push(`frame ms: middle ${f1(mid)}, 95% ${f1(pc(iv, 0.95))}, 99% ${f1(pc(iv, 0.99))}, worst ${f1(Math.max(...iv))}`);
    L.push(`cpu ms: middle ${f1(pc(G.map(g => g.f.cpu), 0.5))}, 99% ${f1(pc(G.map(g => g.f.cpu), 0.99))}; ` + PARTS.map((p, i) => `${p} ${f1(G.reduce((s, g) => s + g.f.p[i], 0) / G.length)}`).join(', '));
    L.push(`late frames: ${late.length} (${cpu.length} by the processor, ${late.length - cpu.length} by the graphics chip or the browser)`);
    const ql = []; for (const g of G) { const l = ql[ql.length - 1]; if (l && l.q === g.f.quality) { l.n++; l.ms += g.iv; } else ql.push({ q: g.f.quality, at: g.f.at, n: 1, ms: g.iv }); }
    L.push('quality: ' + ql.map(l => `${l.q} from ${f1(l.at)} s (${Math.round(l.n / l.ms * 1000)} fps)`).join(', '));
    const st = {}; for (const g of G) st[g.f.steps] = (st[g.f.steps] || 0) + 1; L.push('game steps in a frame: ' + Object.keys(st).map(k => `${k}: ${st[k]}`).join(', '));
    const why = {}; for (const g of cpu) { const k = PARTS[g.f.p.indexOf(Math.max(...g.f.p))]; why[k] = (why[k] || 0) + 1; } if (cpu.length) L.push('the processor\'s by part: ' + Object.entries(why).map(([k, n]) => `${k} ${n}`).join(', '));
    L.push('', 'worst frames (time s, frame ms, cpu ms, largest part, scroll, what was new):');
    for (const g of late.sort((a, b) => b.iv - a.iv).slice(0, 30)) { const m = Math.max(...g.f.p); L.push(`${f1(g.f.at)} ${f1(g.iv)} ${f1(g.f.cpu)} ${PARTS[g.f.p.indexOf(m)]} ${f1(m)} ${Math.round(g.f.scroll)} ${g.f.notes.join('; ')}`); }
    L.push('', 'by 5 s (fps, late frames, middle cpu ms):'); const B = []; for (const g of G) (B[Math.floor(g.f.at / 5)] = B[Math.floor(g.f.at / 5)] || []).push(g);
    L.push(B.map((b, i) => b && `${i * 5}: ${Math.round(b.length / b.reduce((s, g) => s + g.iv, 0) * 1000)} ${b.filter(g => g.iv > Math.max(mid * 1.5, 20)).length} ${f1(pc(b.map(g => g.f.cpu), 0.5))}`).filter(Boolean).join(' | '));
    return L.join('\n');
  }
  return rec;
}
