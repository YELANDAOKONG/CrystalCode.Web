/* global version, files */
const cachePrefix = 'crystalcode-offline-'
const cacheName = cachePrefix + version
const root = new URL(self.registration.scope)
const index = new URL('index.html', root).href
const assets = new Map(files.map(([file, integrity]) => [new URL(file, root).href, integrity]))

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName)
    // A single download at a time leaves room for interactive requests.
    for (const [asset, integrity] of assets) {
      if (await cache.match(asset)) continue
      await cache.add(new Request(asset, {
        cache: asset === index ? 'reload' : 'default',
        credentials: 'omit',
        integrity,
        redirect: 'error',
      }))
    }
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(cachePrefix) && name !== cacheName) await caches.delete(name)
    }
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || request.headers.has('Authorization')) return

  const url = new URL(request.url)
  if (url.origin !== root.origin) return

  const entry = request.mode === 'navigate' && (url.pathname === root.pathname || url.href === index)
    ? index
    : assets.has(url.href) ? url.href : undefined
  if (!entry) return

  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    return (await cache.match(entry)) ?? fetch(request)
  })())
})
