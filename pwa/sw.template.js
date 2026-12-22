// ReviewFlow 3.0 service worker (scope /). Built from pwa/sw.template.js by vite.config.ts, which
// fills in the version and the list of files to keep offline. Study data does not pass through here:
// Firestore keeps its own offline copy in IndexedDB.
const VERSION = '__VERSION__';
const PRECACHE = [/* PRECACHE */];
const CACHE = `rf3-${VERSION}`;
const SHELL = '/index.html';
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
    // Also clears the caches of the 2.0 worker (Workbox) that this one replaces at the same address.
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

// Pages: the saved shell at once when there is one, so the installed app opens without waiting for the
// network, and a fresh copy is fetched in the background for the next open (stale-while-revalidate). A
// deploy reaches the device one open later, or sooner when the new worker installs. Without a saved
// shell (first visit) the page waits for the network, with a limit for when it hangs ("lie-fi").
async function page(event) {
  const cache = await caches.open(CACHE);
  const network = fetch(event.request).then(async response => {
    if (response.ok && !response.redirected) await cache.put(SHELL, response.clone());
    return response;
  });
  const saved = await cache.match(SHELL, { ignoreVary: true });
  if (saved) {
    event.waitUntil(network.catch(() => undefined));
    return saved;
  }
  return Promise.race([
    network,
    new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), NAV_TIMEOUT_MS)),
  ]).catch(() => Response.error());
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
    // The classic 2.0 app (/classico) is online only; old /nova links are redirected by the server.
    if (!/^\/(classico|nova)(\/|$)/.test(url.pathname)) event.respondWith(page(event));
    return;
  }
  if (url.pathname.startsWith('/assets/') || PRECACHE.includes(url.pathname)) event.respondWith(file(request));
});

// Reminders with the app closed (Web Push, sent by api/push). Browsers require every push to show a
// notification, so an unreadable one still says something.
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data?.json() ?? {}; } catch { /* generic text below */ }
  event.waitUntil(self.registration.showNotification(data.title || 'ReviewFlow', {
    body: data.body || 'Veja o que está pendente hoje.',
    icon: '/icon-192.png',
    lang: 'pt-BR',
    // Same tag: a new reminder replaces the one still on screen, and alerts again.
    tag: data.tag || 'lembrete',
    renotify: true,
    data: { url: data.url },
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/hoje', self.location.origin);
  const path = target.origin === self.location.origin ? target.pathname + target.search + target.hash : '/hoje';
  event.waitUntil((async () => {
    const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = pages.find(c => !/^\/classico(\/|$)/.test(new URL(c.url).pathname));
    if (!open) return self.clients.openWindow(path);
    // Open already: the app changes page itself, so nothing being typed there is lost to a reload.
    open.postMessage({ type: 'rf-open', url: path });
    return open.focus();
  })());
});
