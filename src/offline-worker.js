/* global version, entryHtml, files */
const cachePrefix = 'crystalcode-offline-'
const cacheName = cachePrefix + version
const root = new URL(self.registration.scope)
const index = new URL('index.html', root).href
const assets = new Set(files.map(file => new URL(file, root).href))

async function cacheEntry(cache) {
  // Keep the host's security headers, but never persist HTML injected at the edge.
  const page = await fetch(root.href, { cache: 'reload', credentials: 'omit', redirect: 'error' })
  if (!page.ok) throw new Error('Offline entry unavailable')
  await page.body?.cancel()
  const headers = new Headers(page.headers)
  for (const name of ['content-encoding', 'content-length', 'content-range', 'etag', 'last-modified', 'digest']) {
    headers.delete(name)
  }
  headers.set('Content-Type', 'text/html; charset=utf-8')
  await cache.put(index, new Response(entryHtml, { headers }))
}

function usable(asset, response) {
  if (response.status !== 200) return false
  const type = response.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()
  if (asset.endsWith('.js')) return /^(text|application)\/(x-)?(java|ecma)script$/.test(type ?? '')
  if (asset.endsWith('.css')) return type === 'text/css'
  return type !== 'text/html' && type !== 'application/xhtml+xml'
}

async function download(asset) {
  const url = new URL(asset)
  const options = { credentials: 'omit', redirect: 'error' }
  const first = await fetch(url, options).catch(() => null)
  if (first && usable(asset, first)) return first

  // Retry a transient failure or cached error page under a versioned URL.
  url.searchParams.set('v', version)
  const retry = await fetch(url, { ...options, cache: 'reload' })
  if (!usable(asset, retry)) throw new Error('Offline asset unavailable')
  return retry
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName)
    await cacheEntry(cache)
    // A single download at a time leaves room for interactive requests.
    for (const asset of assets) {
      if (await cache.match(asset)) continue
      await cache.put(asset, await download(asset))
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

  const entry = request.mode === 'navigate' && url.pathname === root.pathname ? index : url.href
  if (entry !== index && !assets.has(entry)) return

  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    return (await cache.match(entry)) ?? fetch(request)
  })())
})
