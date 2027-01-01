// Offline: the app's own files come from the cache first; the paper and scores come from the internet first,
// with the last copy as a backup. Bump VERSION when app files change.
const VERSION = 'theo-world-v1', DATA = 'theo-world-data';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'css/ballon.css', 'css/explore.css', 'docs/TUNEUP.md', 'icons/icon-192.png', 'icons/icon-512.png',
  ...['app', 'areas', 'ballon', 'coach', 'day', 'import', 'report', 'sportsmath', 'store', 'sync', 'times-data', 'tuner', 'ui', 'words', 'data/config', 'data/essay-topics', 'engine/curriculum', 'engine/essay', 'engine/model', 'engine/planner', 'engine/today', 'engine/tuneup', 'math/generators-1', 'math/generators-2', 'math/generators-3', 'views/explore', 'views/grownups', 'views/home', 'views/locker', 'views/math', 'views/sports', 'views/times', 'views/words', 'views/write'].map((f) => `js/${f}.js`)];
self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
// other apps share this web address: only ever clear our own old caches
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => /^theo-world-v\d+$/.test(k) && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url), scope = new URL(self.registration.scope);
  if (r.method !== 'GET') return;
  if (u.origin === scope.origin && u.pathname.startsWith(scope.pathname)) {
    e.respondWith(caches.open(VERSION).then(async (c) => (await c.match(r, { ignoreSearch: true })) || fetch(r)));
  } else if (/\/(news|VC)\/data\//.test(u.pathname)) {
    e.respondWith(caches.open(DATA).then(async (c) => { try { const x = await fetch(r); if (x.ok) c.put(r.url, x.clone()); return x; } catch (err) { const old = await c.match(r.url); if (old) return old; throw err; } }));
  } else if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith(caches.open(DATA).then(async (c) => { const old = await c.match(r.url); if (old) return old; const x = await fetch(r); if (x.ok || x.type === 'opaque') c.put(r.url, x.clone()); return x; }));
  }
});
