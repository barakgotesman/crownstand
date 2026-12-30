/* global self, caches, fetch, URL */
/*
 * Crownstand service worker: lets the game open from the home screen and keep working offline
 * once it has been loaded. Hand-written on purpose, so there is no build plugin to maintain.
 *
 * - Pages: network first, so a new release shows up at once; the cached copy is the offline fallback.
 * - Built files under /assets/ have a hash in their name and never change: cache first.
 * - Other same-origin files (icons, manifest): serve the cached copy and refresh it in the background.
 * - Everything else (other sites, non-GET requests) is left to the browser.
 */
const CACHE = 'crownstand-v1'
const SHELL = ['/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  )
})

/** Stores a copy of a good response without delaying the answer. */
function remember(request, response) {
  if (response.ok) {
    const copy = response.clone()
    caches.open(CACHE).then((cache) => cache.put(request, copy))
  }
  return response
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then((response) => remember('/', response)).catch(() => caches.match('/')))
    return
  }

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(caches.match(request).then((cached) => cached ?? fetch(request).then((response) => remember(request, response))))
    return
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const fresh = fetch(request).then((response) => remember(request, response))
      return cached ?? fresh
    }),
  )
})
