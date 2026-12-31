const CACHE = 'tareas-v2'
const PROPIOS = ['./', 'index.html', 'estilos.css', 'app.js', 'logica.js', 'config.js', 'datos.js', 'demo.js',
  'manifest.webmanifest', 'vendor/supabase.js', 'iconos/icono-180.png', 'iconos/icono-192.png', 'iconos/icono-512.png']

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(PROPIOS)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()))
})

// Red primero para todo lo propio (así no se mezclan versiones); Supabase es otro origen y no se toca
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  const nav = e.request.mode === 'navigate'
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok && !url.search) {
      const copia = res.clone()
      e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copia)))
    }
    return res
  }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || (nav && await caches.match('index.html')) || Response.error()))
})

self.addEventListener('push', e => {
  let d = {}
  try { d = e.data.json() } catch {}
  // iOS anula la suscripción si un push no muestra nada
  e.waitUntil(self.registration.showNotification(d.titulo || 'Tareas en familia', {
    body: d.cuerpo || 'Hay una tarea nueva',
    icon: 'iconos/icono-192.png',
    tag: d.tarea,
    data: { grupo: d.grupo, para: d.para },
  }))
})

self.addEventListener('notificationclick', e => {
  e.notification.close()
  const { grupo, para } = e.notification.data || {}
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async ventanas => {
    const v = ventanas.find(v => v.url.startsWith(self.registration.scope))
    if (v) {
      // mensaje en vez de navegar, para no perder lo que se está escribiendo
      v.postMessage({ grupo, para })
      return v.focus()
    }
    return self.clients.openWindow(grupo ? `./?${new URLSearchParams({ grupo, para })}` : './')
  }))
})
