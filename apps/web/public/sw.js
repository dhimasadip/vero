const version = 'vero-shell-3'
const assets = ['/brand.svg', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/workout-hero.webp']
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(version)
    const page = await fetch('/', { cache: 'reload' })
    if (!page.ok) throw new Error('Unable to cache the shell')
    const html = await page.clone().text()
    await cache.put('/', page)
    const scripts = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(m => m[1])
    await cache.addAll([...assets, ...scripts])
    await self.skipWaiting()
  })())
})
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('vero-shell-') && key !== version) await caches.delete(key)
    await self.clients.claim()
  })())
})
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url)
  if (url.origin !== self.location.origin || event.request.method !== 'GET' || url.pathname.startsWith('/api/')) return
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).catch(() => caches.match('/')))
    return
  }
  if (url.pathname.startsWith('/assets/') || assets.includes(url.pathname)) {
    event.respondWith((async () => {
      const hit = await caches.match(event.request)
      if (hit) return hit
      const response = await fetch(event.request)
      if (response.ok) await (await caches.open(version)).put(event.request, response.clone())
      return response
    })())
  }
})
