// Offline cache for the app. Bump VERSION when app files change,
// and MODELS only when something in vendor/ changes (it's a big download).
const VERSION = 'v18';
const MODELS = 'm2';
// Other apps share this web address, so only ever touch caches that belong to this one.
const SCOPE = new URL(self.registration.scope).pathname;
const PREFIX = `golfswing@${SCOPE}:`;
const APP_CACHE = PREFIX + VERSION;
const MODEL_CACHE = PREFIX + MODELS;
const FILES = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './store.js',
  './detector.js',
  './watcher.js',
  './pose-worker.js',
  './nav.js',
  './undo.js',
  './metronome.js',
  './timing.js',
  './analyzer.js',
  './lines.js',
  './gallery.js',
  './vendor/mp4-muxer.js',
  './vendor/fonts/atkinson-next.woff2',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
];
const MODEL_FILES = [
  './vendor/mediapipe/vision_bundle.mjs',
  './vendor/mediapipe/vision_wasm_internal.js',
  './vendor/mediapipe/vision_wasm_internal.wasm',
  './vendor/mediapipe/pose_landmarker_lite.task',
];

async function cacheModels() {
  const c = await caches.open(MODEL_CACHE);
  await Promise.all(MODEL_FILES.map(async (f) => { if (!(await c.match(f))) await c.add(f); }));
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(APP_CACHE)
      .then((c) => c.addAll(FILES))
      // A dropped connection here is fine: the files are also kept when first used.
      .then(() => cacheModels().catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  // Ours, the old app's, or the retired beta's.
  const mine = (k) => k.startsWith(PREFIX) || k.startsWith(`golfswing@${SCOPE}beta/:`) || /^golfswing-v\d+$/.test(k);
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => mine(k) && k !== APP_CACHE && k !== MODEL_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  if (e.request.url.includes('/vendor/mediapipe/')) {
    // Big and never change: phone first.
    e.respondWith(caches.open(MODEL_CACHE).then(async (c) => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok) c.put(e.request, res.clone()).catch(() => {});
      return res;
    }));
    return;
  }
  // Network first (so updates show up), falling back to the phone when offline.
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(APP_CACHE).then((c) => c.put(e.request, copy)); }
        return res;
      })
      .catch(() => caches.open(APP_CACHE).then((c) => c.match(e.request, { ignoreSearch: true })))
  );
});
