const CACHE = 'simpan-bareng-v1'
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/art/moto-street-rider.webp', '/art/moto-chainbreaker.webp']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (url.pathname.startsWith('/api')) return
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request)),
  )
})
