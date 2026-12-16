// Offline reading: pages are network-first and kept after each visit; build assets are cache-first.
const VERSION = 'gems-v3'
const PAGES = `${VERSION}-pages`
const ASSETS = `${VERSION}-assets`

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(PAGES).then((cache) => cache.addAll(['/', '/saved'])).catch(() => undefined))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => !key.startsWith(VERSION)).map((key) => caches.delete(key)))))
  self.clients.claim()
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/admin') || url.pathname.startsWith('/api/')) return

  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(caches.open(ASSETS).then(async (cache) => {
      const hit = await cache.match(request)
      if (hit) return hit
      const response = await fetch(request)
      if (response.ok) await cache.put(request, response.clone())
      return response
    }))
    return
  }

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then((response) => {
      // Copy before handing the response to the page; cloning later fails once the body is read.
      if (response.ok && url.pathname !== '/random') {
        const copy = response.clone()
        event.waitUntil(caches.open(PAGES).then((cache) => cache.put(request, copy)))
      }
      return response
    // Next.js responses carry Vary headers that never match a fresh navigation; ignore them offline.
    }).catch(async () => (await caches.match(request, { ignoreVary: true })) || (await caches.match('/saved', { ignoreVary: true })) || Response.error()))
  }
})
