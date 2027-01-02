'use strict';

/* Elden Ring Companion — Android PWA service worker.
   Keeps the map-tile cache so previously downloaded map tiles survive upgrades. */

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

const VERSION = 'erc-v217';

const SHELL = `${VERSION}-shell`;
const RUNTIME = `${VERSION}-runtime`;
const TILES = 'btl-v11-map-tiles';
const SHELL_URLS = [
  './',
  './index.html',
  './optimizer-engine.txt',
  './data/regulation-r1-poise.json.deflate.base64',
  './data/regulation-guard-boost-rates.json',
  './data/equip-param-weapon-names.txt',
  './optimizer-module.js',
  './leaflet.css',
  './leaflet.js',
  './map-mode.js',
  './equipment-db.js',
  './map-layers.js',
  './encyclopedia-engine.js',
  './encyclopedia-data.json',
  './map-extra.json',
  './db_full.json',
  './manifest.webmanifest',
  './assets/icon-192.png',
  './assets/icon-512.png'
];
const EXTERNAL_PRECACHE = [
  'https://raw.githubusercontent.com/franccesco/eldenmap/main/data/data.js',
  'https://raw.githubusercontent.com/franccesco/eldenmap/main/data/pin-facts.json',
  'https://raw.githubusercontent.com/jw-ofs/elden-ring-map/main/questlines.json'
];

self.addEventListener('install', event => event.waitUntil((async () => {
  const shell = await caches.open(SHELL);

  // Always fetch the latest app files, bypassing the browser HTTP cache.
  await Promise.all(SHELL_URLS.map(async url => {
    const request = new Request(url, { cache: 'reload' });
    const response = await fetch(request);

    if (!response.ok) {
      throw new Error(`Failed to update app file: ${url} (${response.status})`);
    }

    await shell.put(request, response);
  }));

  const runtime = await caches.open(RUNTIME);

  // Optional sources must never prevent the app shell from installing.
  await Promise.all(EXTERNAL_PRECACHE.map(async url => {
    try {
      const response = await fetch(new Request(url, {
        mode: 'cors',
        cache: 'no-cache'
      }));

      if (response.ok && response.type !== 'opaque') {
        await runtime.put(url, response.clone());
      }
    } catch (_) {
      // The app can retry these sources on its first online launch.
    }
  }));

  // Wait for the user to accept the update before activating it.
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

  // App shell: use index.html as a fallback only for page navigation, never for assets.
  event.respondWith((async () => {
    const cache = await caches.open(SHELL);
    const cached = await cache.match(request);
    if (cached) return cached;

    const isStaticAsset =
      /\.(?:txt|js|json|webmanifest|css|png|svg|ico)$/i.test(url.pathname);

    if (request.mode === 'navigate' && !isStaticAsset) {
      const appShell = await cache.match('./index.html');
      if (appShell) return appShell;
    }

    try {
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    } catch (_) {
      return new Response('This resource is not available offline yet. Reconnect to load it.', {
        status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }
  })());
});
