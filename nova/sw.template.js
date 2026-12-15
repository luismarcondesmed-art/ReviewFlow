// ReviewFlow 3.0 service worker (scope /nova/). Built from nova/sw.template.js by vite.config.ts, which
// fills in the version and the list of files to keep offline. Study data does not pass through here:
// Firestore keeps its own offline copy in IndexedDB.
const VERSION = '__VERSION__';
const PRECACHE = [/* PRECACHE */];
const CACHE = `rf3-${VERSION}`;
const SHELL = '/nova/index.html';
const NAV_TIMEOUT_MS = 3500;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // One missing file must not block the rest (a deploy can race the install).
    await Promise.all(PRECACHE.map(url => cache.add(new Request(url, { cache: 'reload' })).catch(() => undefined)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('rf3-') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

// Pages: network first (always the newest version online), the saved shell when offline or when the
// network hangs ("lie-fi").
async function page(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await Promise.race([
      fetch(request),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), NAV_TIMEOUT_MS)),
    ]);
    if (response.ok) await cache.put(SHELL, response.clone());
    return response;
  } catch {
    return (await cache.match(SHELL, { ignoreVary: true })) ?? Response.error();
  }
}

// Hashed build files never change: cache first, and keep anything fetched later (lazy chunks).
async function file(request) {
  const cache = await caches.open(CACHE);
  // ignoreVary: the server answers "Vary: Origin", and module scripts ask with an Origin header that the
  // precache requests did not send.
  const hit = await cache.match(request, { ignoreSearch: true, ignoreVary: true });
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok && response.type === 'basic') await cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  if (request.mode === 'navigate') {
    if (url.pathname === '/nova' || url.pathname.startsWith('/nova/')) event.respondWith(page(request));
    return;
  }
  if (url.pathname.startsWith('/assets/') || PRECACHE.includes(url.pathname)) event.respondWith(file(request));
});
