/* Cifra service worker — offline-first, versioned app shell.
   Every release must change VERSION so installed apps fetch the new files and
   show "Update ready". The GitHub Pages workflow stamps it automatically with
   the commit id; bump it by hand only when deploying some other way. */
'use strict';

const VERSION = 'cifra-v1.1.0';
const SHELL_CACHE = VERSION + '-shell';

const CORE = [
  './',
  './index.html',
  './css/app.css',
  './js/engine.js',
  './js/app.js',
  './manifest.webmanifest',
  './fonts/space-grotesk-latin.woff2',
  './fonts/inter-latin.woff2',
  './icons/icon.svg',
  './icons/icon-maskable.svg',
  './icons/icon-monochrome.svg',
  './icons/favicon.svg',
  './icons/favicon-32.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-192.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    /* cache: 'reload' bypasses the HTTP cache so a new release never mixes old files. */
    await cache.addAll(CORE.map((url) => new Request(url, { cache: 'reload' })));
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('cifra-') && k !== SHELL_CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

async function cacheFirst(request) {
  const cache = await caches.open(SHELL_CACHE);
  const cached = await cache.match(request, { ignoreSearch: true });
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response && response.ok) cache.put(request, response.clone());
    return response;
  } catch (_) {
    return Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  /* Navigations (including ?mode=sci shortcuts): serve the cached shell of this
     version, so HTML, CSS and JS always come from the same release. */
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL_CACHE);
      const cached = (await cache.match('./index.html')) || (await cache.match('./'));
      if (cached) return cached;
      try { return await fetch(request); } catch (_) { return Response.error(); }
    })());
    return;
  }

  /* Versioned app shell: cache-first. A new VERSION re-downloads everything at install. */
  event.respondWith(cacheFirst(request));
});
