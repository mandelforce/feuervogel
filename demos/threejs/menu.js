/* Three.js demo: the in-game UI's buttons and the pause menu, as page elements: the game's own look (its pixel window frame, its menu rows with the
   blinking cursor, the round Nova button with the Novas standing round it on a phone). The font and the frame come from the game's page (gameStyle).
   The menu holds what the demo's old panel did: the level, the picture's settings, the immortal switch. */
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

/* the game's font and its panels' pixel frame, taken from its own page (nothing copied: a change there shows here) */
export function gameStyle(html) {
  const font = html.match(/@font-face\{font-family:'StarFall Text';[^}]*\}/), frame = html.match(/--pxframe:url\("[^"]*"\)/);
  if (!font || !frame) console.warn('3D demo: the font or the panel frame was not found in the game');
  document.head.appendChild(el('style', { textContent: (font ? font[0] : '') + (frame ? ':root{' + frame[0] + '}' : '') }));
}

/* pages: { name: { title, rows: () => [{ id, label, value, on, primary, danger, act } | null (a separator)], text (HTML instead of rows) } };
   act() may return a page's name to go to */
export function createMenu(stage, { pages, onOpen, onClose, onNova }) {
  const btn = el('button', { id: 'menuBtn', type: 'button', className: 'ibtn', innerHTML: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="3" y="5" width="18" height="2.6"/><rect x="3" y="10.7" width="18" height="2.6"/><rect x="3" y="16.4" width="18" height="2.6"/></svg>' });
  btn.setAttribute('aria-label', 'Menu'); btn.setAttribute('aria-haspopup', 'dialog');
  const nova = el('button', { id: 'novaBtn', type: 'button', textContent: 'NOVA' }), pips = el('div', { id: 'novaPips' }); pips.setAttribute('aria-hidden', 'true');
  const title = el('h2', { id: 'menuTitle' }), list = el('div', { className: 'menu' }), root = el('div', { id: 'menu' }, el('div', { className: 'panel' }, title, list));
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-labelledby', 'menuTitle');
  stage.append(pips, nova, btn, root);
  let page = null, from = null, alone = false, pipN = -1, pipSrc = '';

  function render(focus) {
    const P = pages[page]; title.textContent = P.title; list.textContent = '';
    if (P.html) list.append(el('div', { className: 'note', innerHTML: P.html }));
    for (const r of [...P.rows(), ...(page === 'main' ? [] : [{ id: 'back', label: 'Back', act: back }])]) {
      if (!r) { const s = el('div', { className: 'sep' }); s.setAttribute('aria-hidden', 'true'); list.append(s); continue; }
      const b = el('button', { type: 'button', textContent: r.label, className: (r.primary ? 'primary ' : '') + (r.danger ? 'danger' : '') }); b.dataset.id = r.id;
      if (r.value !== undefined) b.append(el('i', { textContent: r.value, className: r.on === false ? 'off' : '' }));
      b.onclick = () => { const was = page, to = r.act(); if (typeof to === 'string') { from = r.id; page = to; render(); } else if (page && page === was) render(r.id); };
      list.append(b);
    }
    if (P.shown) P.shown();
    const all = [...list.querySelectorAll('button')]; (all.find(b => b.dataset.id === focus) || all.find(b => b.classList.contains('primary')) || all[0]).focus({ preventScroll: true });
  }
  function back() { if (page !== 'main' && !alone) { page = 'main'; render(from); } else close(); }
  /* only: just this page; Back closes the menu */
  function open(at, only) { if (page) return; alone = only === true; page = typeof at === 'string' ? at : 'main'; from = page; root.classList.add('open'); render(); onOpen(); }
  /* quiet: closed without going back to the flight (a level is being started) */
  function close(quiet) { if (!page) return; page = null; root.classList.remove('open'); if (document.activeElement) document.activeElement.blur(); if (quiet !== true) onClose(); }
  function move(d) { const all = [...list.querySelectorAll('button')], i = all.indexOf(document.activeElement); all[(i + d + all.length) % all.length].focus(); }

  btn.onclick = () => { page ? close() : open(); btn.blur(); };
  root.addEventListener('pointerdown', e => { if (e.target === root) close(); });
  nova.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); onNova(); });
  return {
    root, open, close, back, move, get page() { return page; },
    press() { if (list.contains(document.activeElement)) document.activeElement.click(); },
    /* the Novas left stand on a half circle above the button, 36 degrees apart (as in the game); none left: the button greys out */
    novas(n, icon) {
      n = Math.max(0, Math.min(6, n)); if (n === pipN) return; pipN = n; pipSrc = pipSrc || icon.toDataURL(); nova.classList.toggle('empty', !n); pips.textContent = '';
      for (let i = 0; i < n; i++) { const a = (90 + (i - (n - 1) / 2) * 36) * Math.PI / 180, p = el('img', { src: pipSrc, alt: '' }); p.style.cssText = `left:${(Math.cos(a) * 42 - 5).toFixed(1)}px;top:${(-Math.sin(a) * 42 - 5).toFixed(1)}px`; pips.append(p); }
    },
  };
}
