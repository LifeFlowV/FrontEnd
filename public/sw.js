/*
 * Service worker do Tempo e Troco: permite instalar o app e abrir a casca dele sem rede.
 * Nunca guarda respostas de /api (dados pessoais e sessão ficam só no servidor).
 */
const CACHE = 'lifeflow-shell-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add('/')).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  const store = (key, response) => {
    if (response.ok) {
      const copy = response.clone();
      event.waitUntil(caches.open(CACHE).then((cache) => cache.put(key, copy)));
    }
    return response;
  };

  // Páginas: rede primeiro, para uma publicação nova aparecer logo; sem rede, a última casca salva.
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then((response) => store('/', response)).catch(() => caches.match('/')));
    return;
  }
  // Arquivos com hash no nome não mudam: cache primeiro.
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(caches.match(request).then((cached) => cached ?? fetch(request).then((response) => store(request, response))));
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((windows) => (windows[0] ? windows[0].focus() : self.clients.openWindow('/lembretes'))),
  );
});
