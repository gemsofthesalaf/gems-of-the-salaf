// Offline reading: pages are network-first and kept after each visit; build assets are cache-first.
// When the network fails, the saved copy is shown and the page is told so (it shows a notice);
// a page that was never saved gets the offline page, never an unrelated one.
const VERSION = 'gems-v4'
const PAGES = `${VERSION}-pages`
const ASSETS = `${VERSION}-assets`
const OFFLINE = '/offline'
const MAX_PAGES = 150
const servedFromCache = new Set()

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(PAGES).then((cache) => cache.addAll(['/', '/saved', OFFLINE])).catch(() => undefined))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => !key.startsWith(VERSION)).map((key) => caches.delete(key)))))
  self.clients.claim()
})

self.addEventListener('message', (event) => {
  if (event.data?.type !== 'gems:was-cached' || !event.source) return
  const id = event.source.id
  event.source.postMessage({ type: 'gems:served-from-cache', value: servedFromCache.has(id) })
  servedFromCache.delete(id)
})

// Search result pages change constantly and are not worth keeping offline.
const worthKeeping = (url) => url.pathname !== '/random' && !(url.pathname === '/quotes' && url.search)

async function keepPage(request, response) {
  const cache = await caches.open(PAGES)
  await cache.put(request, response)
  const keys = await cache.keys()
  // Oldest first: trim so the cache cannot grow without bound.
  for (const key of keys.slice(0, Math.max(0, keys.length - MAX_PAGES))) {
    if (!['/', '/saved', OFFLINE].includes(new URL(key.url).pathname)) await cache.delete(key)
  }
}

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
      if (response.ok && worthKeeping(url)) event.waitUntil(keepPage(request, response.clone()))
      if (response.status >= 500) throw new Error('server error')
      return response
    }).catch(async () => {
      // Next.js responses carry Vary headers that never match a fresh navigation; ignore them offline.
      const saved = await caches.match(request, { ignoreVary: true })
      if (saved) {
        if (event.resultingClientId) servedFromCache.add(event.resultingClientId)
        return saved
      }
      return (await caches.match(OFFLINE, { ignoreVary: true })) || Response.error()
    }))
  }
})
