const VERSION = 'rastro-v2';
const TILES = 'rastro-tiles';
const MAX_TILES = 500;
const APP_FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'vendor/leaflet/leaflet.js', 'vendor/leaflet/leaflet.css',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'assets/keepawake.mp4', 'assets/quiet.wav',
  'js/app.js', 'js/recorder.js', 'js/keepawake.js',
  'js/core/geo.js', 'js/core/format.js', 'js/core/stats.js', 'js/core/autopause.js', 'js/core/gaps.js',
  'js/core/records.js', 'js/core/goals.js', 'js/core/segments.js', 'js/core/gpx.js', 'js/core/session.js', 'js/core/voice.js',
  'js/data/db.js',
  'js/ui/dom.js', 'js/ui/map.js', 'js/ui/charts.js', 'js/ui/home.js', 'js/ui/activity.js', 'js/ui/record.js',
  'js/ui/maps.js', 'js/ui/route-editor.js', 'js/ui/segment-editor.js', 'js/ui/you.js', 'js/ui/share.js', 'js/core/card.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(APP_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((k) => k !== VERSION && k !== TILES).map((k) => caches.delete(k)),
  )).then(() => self.clients.claim()));
});

async function trimTiles() {
  const c = await caches.open(TILES);
  const keys = await c.keys();
  for (let i = 0; i < keys.length - MAX_TILES; i++) await c.delete(keys[i]);
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.hostname === 'tile.openstreetmap.org') {
    e.respondWith((async () => {
      const c = await caches.open(TILES);
      try {
        const res = await fetch(e.request);
        if (res.ok || res.type === 'opaque') { c.put(e.request, res.clone()); trimTiles(); }
        return res;
      } catch {
        return (await c.match(e.request)) || Response.error();
      }
    })());
    return;
  }
  if (url.origin === self.location.origin) {
    e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request)));
  }
});
