'use strict';

/* Elden Ring Companion v1.4 1 — Android PWA service worker.
   Keeps the v1.1 map-tile cache so previously downloaded map tiles survive upgrades. */

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

const VERSION = 'erc-v150';
/* Elden Ring Companion v1.4 1 — Android PWA service worker.
   Keeps the v1.1 map-tile cache so previously downloaded map tiles survive upgrades. */
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});const VERSION = 'erc-v150';
const SHELL = `${VERSION}-shell`;
const RUNTIME = `${VERSION}-runtime`;
const TILES = 'btl-v11-map-tiles';
const SHELL_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/icon-192.png',
  './assets/icon-512.png'
];
const EXTERNAL_PRECACHE = [
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
  'https://raw.githubusercontent.com/stefanodantas/er-optimizer/main/db_full.json',
  'https://raw.githubusercontent.com/stefanodantas/er-optimizer/main/index.html',
  'https://raw.githubusercontent.com/franccesco/eldenmap/main/data/data.js',
  'https://raw.githubusercontent.com/franccesco/eldenmap/main/data/pin-facts.json',
  'https://raw.githubusercontent.com/jw-ofs/elden-ring-map/main/questlines.json'
];

'use strict';
self.addEventListener('install', event => event.waitUntil((async () => {
  const shell = await caches.open(SHELL);
  await shell.addAll(SHELL_URLS);
  const runtime = await caches.open(RUNTIME);
  // Optional sources must never prevent the app shell from installing.
  await Promise.all(EXTERNAL_PRECACHE.map(async url => {
    try {
      const response = await fetch(new Request(url, { mode: 'cors', cache: 'no-cache' }));
      if (response.ok && response.type !== 'opaque') await runtime.put(url, response.clone());
    } catch (_) { /* The app can retry these sources on its first online launch. */ }
  }));
  // Automatically activate only when migrating from v1.4.1.
  // Future versions wait for the user to confirm the update.
  const previousCaches = await caches.keys();
  if (previousCaches.includes('erc-v141-shell')) {
    await self.skipWaiting();
  }
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(key =>
    (key.startsWith('erc-v') && key !== SHELL && key !== RUNTIME) ||
    key.startsWith('btl-v10-') ||
    (key.startsWith('btl-v11-') && key !== TILES)
  ).map(key => caches.delete(key)));
  await self.clients.claim();
})()));

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const isMapTile = url.hostname === 'raw.githubusercontent.com' && url.pathname.includes('/map-tiles/');

  if (isMapTile) {
    event.respondWith((async () => {
      const cache = await caches.open(TILES);
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response.ok || response.type === 'opaque') await cache.put(request, response.clone());
        return response;
      } catch (_) {
        return new Response('Map tile not saved for offline use.', { status: 503, statusText: 'Offline tile unavailable' });
      }
    })());
    return;
  }

  if (url.origin !== self.location.origin) {
    event.respondWith((async () => {
      const cache = await caches.open(RUNTIME);
      try {
        const response = await fetch(request);
        if (response.ok && response.type !== 'opaque') await cache.put(request, response.clone());
        if (response.ok) return response;
        const cached = await cache.match(request);
        return cached || response;
      } catch (_) {
        const cached = await cache.match(request);
        return cached || new Response('This resource has not been saved on this device yet. Connect once to load it for offline use.', {
          status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      }
    })());
    return;
  }

  // App shell: use the current-version cached copy first; fall back to the network if absent.
  event.respondWith((async () => {
    const cache = await caches.open(SHELL);
    const cached = await cache.match(request) || await cache.match('./index.html');
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    } catch (_) {
      return new Response('This app page is not available offline yet. Reconnect once to finish installation.', {
        status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }
  })());
});
