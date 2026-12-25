// StarFall service worker: keeps the game on the device so it opens instantly and works offline.
// When you upload a new version of index.html, change VERSION so players get the update.
const VERSION = 'starfall-1.2.6.115';
const APP = ['./', 'index.html', 'manifest.json', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'];

/* Feuervogel 3D (feuervogel3D/, its files in demos/threejs/) offline. When its page has started online it sends { keep3d: true }; everything it needs is then
   stored as one set, a cache of its own ('fv3d-<time>'), found by following the files' own imports, so there is no list to keep up. A set counts only once its
   DONE entry is written, last of all; then the older sets go. The 3D game always asks the network first, so a new version is never held back by the stored one. */
const at = p => new URL(p, self.registration.scope).href, DONE = 'feuervogel3D/stored', IS3D = /\/(demos\/threejs|feuervogel3D)(\/|$)/;
const sets3d = async () => (await caches.keys()).filter(k => k.startsWith('fv3d-')).sort().reverse();
async function set3d() { for (const k of await sets3d()) { const c = await caches.open(k); if (await c.match(at(DONE))) return c; } return null; }
const from3d = async req => { const c = await set3d(); return c ? c.match(req, { ignoreSearch: true }) : undefined; };
async function files3d() {
  const got = new Map(), todo = ['feuervogel3D/', 'demos/threejs/', 'demos/threejs/ui.css', 'demos/threejs/main.js', 'index.html', 'icons/icon-192.png'].map(at);
  const load = async u => {
    const r = await fetch(u); if (!r.ok) throw new Error(u + ': ' + r.status); /* (mostly out of the browser's own cache: the page has just loaded them) */
    got.set(u, r); if (!/\/demos\/threejs\/.*\.js$/.test(u)) return;
    for (const m of (await r.clone().text()).matchAll(/(?:\bfrom |\bimport |\bimport\(|\bget\()'((?:\.|three)[^']*)'/g)) { /* ('three' as the page's import map has it) */
      const f = m[1] === 'three' ? at('demos/threejs/vendor/three/three.module.js') : m[1].startsWith('three/') ? at('demos/threejs/vendor/' + m[1]) : /\.(js|html)$/.test(m[1]) ? new URL(m[1], m[1].startsWith('../../') ? at('demos/threejs/') : u).href : null;
      if (f && !got.has(f)) { got.set(f, null); todo.push(f); }
    }
  };
  while (todo.length) await Promise.all(todo.splice(0, 8).map(load));
  return got;
}
let keeping = null;
async function keep3d() {
  const got = await files3d(), mark = r => r.headers.get('etag') || r.headers.get('last-modified'), old = await set3d();
  if (old && (await old.keys()).length === got.size + 1) { /* (the stored set is this very version: nothing to write) */
    let same = true; for (const [u, r] of got) { const o = await old.match(u); if (!o || !mark(r) || mark(o) !== mark(r)) { same = false; break; } } if (same) return;
  }
  const name = 'fv3d-' + Date.now(), c = await caches.open(name);
  try { await Promise.all([...got].map(([u, r]) => c.put(u, r))); await c.put(at(DONE), new Response('stored')); }
  catch (e) { await caches.delete(name); throw e; } /* (no room: the older set stays) */
  for (const k of await sets3d()) if (k !== name) await caches.delete(k);
}
self.addEventListener('message', e => {
  if (e.data && e.data.keep3d) e.waitUntil(keeping = keeping || keep3d().catch(() => {}).then(() => { keeping = null; }));
});
const stored3d = new Set(); /* pages opened from the stored set: they get all their files from it, never some of each version */
async function get3d(e) {
  if (stored3d.has(e.clientId)) { const hit = await from3d(e.request); if (hit) return hit; }
  try { return await fetch(e.request); }
  catch (err) { const hit = await from3d(e.request); if (!hit) throw err; if (e.request.mode === 'navigate' && e.resultingClientId) stored3d.add(e.resultingClientId); return hit; }
}

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(APP)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== 'starfall-fonts' && !k.startsWith('fv3d-')).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // Google Fonts: use the stored copy, refresh it in the background when online
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open('starfall-fonts').then(async c => {
      const hit = await c.match(e.request);
      const net = fetch(e.request).then(r => { if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
    return;
  }
  if (url.origin !== location.origin) return; // leaderboard and other sites always go to the network
  // Feuervogel 3D: its page and files, and the game's page when the 3D game reads it (it is opened by a navigation otherwise)
  if (IS3D.test(url.pathname) || (e.request.mode !== 'navigate' && url.href.split('?')[0] === at('index.html'))) { e.respondWith(get3d(e)); return; }
  // The game page: try the network first so updates arrive, fall back to the stored copy offline
  // (only the game's own page: another page of the site, such as the Vogelfrei demo in tools/, goes to the network and is never stored as the game)
  if (e.request.mode === 'navigate' && !/\/(tools|demos)(\/|$)/.test(url.pathname)) { // (the tools' and demos' pages are not the game: never kept as its offline copy)
    e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(VERSION).then(c => c.put('index.html', copy)); return r; }).catch(() => caches.open(VERSION).then(c => c.match('index.html'))));
    return;
  }
  // Icons and other files: stored copy first
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request)));
});
