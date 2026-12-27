/*
 * Keeps pages you have opened, so that a test works without a connection.
 * Pages come from the network first, and the copy is only a fallback, so a fix
 * reaches everyone at once. Files with a hashed name never change, so their
 * copy is used directly.
 *
 * To switch it off for everyone, deploy this file with OFF set to true.
 */
const OFF = false;
const NAME = 'bs-pages';
const LIMIT = 80;
const FALLBACK = '/offline/';

self.addEventListener('install', (event) => {
  self.skipWaiting();
  if (!OFF) event.waitUntil(caches.open(NAME).then((cache) => cache.add(FALLBACK)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      if (OFF) {
        await caches.delete(NAME);
        await self.registration.unregister();
        return;
      }
      await self.clients.claim();
    })(),
  );
});

async function keep(request, response) {
  if (!response.ok || response.type !== 'basic' || response.redirected) return;
  const cache = await caches.open(NAME);
  await cache.put(request, response);
  const keys = await cache.keys();
  for (const old of keys.slice(0, Math.max(0, keys.length - LIMIT)))
    if (new URL(old.url).pathname !== FALLBACK) await cache.delete(old);
}

/* The first visit loads before this file runs, so the page sends the list of what it used. */
self.addEventListener('message', (event) => {
  if (OFF || !Array.isArray(event.data?.keep)) return;
  event.waitUntil(
    Promise.all(
      event.data.keep.slice(0, LIMIT).map(async (path) => {
        const url = new URL(path, self.location.origin);
        if (url.origin !== self.location.origin || (await caches.match(url.href))) return;
        await fetch(url.href)
          .then((response) => keep(url.href, response))
          .catch(() => {});
      }),
    ),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (OFF || request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    const page = url.origin + url.pathname;
    event.respondWith(
      fetch(request)
        .then((response) => {
          event.waitUntil(keep(page, response.clone()));
          return response;
        })
        .catch(async () => (await caches.match(page)) ?? (await caches.match(FALLBACK)) ?? Response.error()),
    );
  } else if (url.pathname.startsWith('/_astro/')) {
    event.respondWith(
      caches.match(request.url).then(
        (hit) =>
          hit ??
          fetch(request).then((response) => {
            event.waitUntil(keep(request.url, response.clone()));
            return response;
          }),
      ),
    );
  } else {
    event.respondWith(
      fetch(request).catch(async () => (await caches.match(url.origin + url.pathname)) ?? Response.error()),
    );
  }
});
