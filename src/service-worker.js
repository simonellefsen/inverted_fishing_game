// The build supplies a versioned cache name and the complete list of game files.
const prefix = 'fishing-inversion-'
const cacheName = prefix + '__BUILD_ID__'
const files = __PRECACHE__

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName)
      await cache.addAll(files.map((file) => new Request(file, { cache: 'reload' })))
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(
        keys
          .filter((key) => key.startsWith(prefix) && key !== cacheName)
          .map((key) => caches.delete(key)),
      )
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  const path = url.pathname === '/index.html' ? '/' : url.pathname
  if (!files.includes(path)) return

  // Check for a newer game on each launch. Installed assets are replaced as
  // a complete set during worker installation, never during a running round.
  event.respondWith(
    (async () => {
      if (path === '/') {
        try {
          const response = await fetch(request)
          if (response.ok) return response
        } catch {
          // Offline launch.
        }
      }
      return (await caches.match(path, { cacheName })) || fetch(request)
    })(),
  )
})
