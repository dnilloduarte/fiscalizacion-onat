// Service Worker — Fiscalización ONAT (v2)
const CACHE_NAME = 'fiscalizacion-onat-v2';
const ASSETS = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  // Guarda cada archivo por separado: si uno falla, los demás igual se guardan
  e.waitUntil(
    caches.open(CACHE_NAME)
      .then(c => Promise.all(ASSETS.map(u => c.add(u).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('fiscalizacion-onat-') && k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // La página: primero la red (así llegan las versiones nuevas); si no hay red, la copia guardada
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(res => {
          if (res.ok) {
            const copia = res.clone();
            caches.open(CACHE_NAME).then(c => {
              c.put('./index.html', copia.clone());
              c.put(req, copia);
            });
          }
          return res;
        })
        .catch(() =>
          caches.match('./index.html')
            .then(r => r || caches.match(req))
            .then(r => r || caches.match('./'))
            .then(r => r || new Response('<h1>Sin conexión</h1><p>Abre la app con internet una vez.</p>',
                                         { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }))
        )
    );
    return;
  }

  // Íconos y manifest: caché primero, y si no están, la red
  e.respondWith(
    caches.match(req).then(r => r || fetch(req).then(res => {
      if (res.ok) caches.open(CACHE_NAME).then(c => c.put(req, res.clone()));
      return res;
    }))
  );
});
