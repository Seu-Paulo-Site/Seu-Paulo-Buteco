// Service worker só do balcão (/firma/balcao): se a internet cair e alguém recarregar
// a página, ela abre do cache. Não guarda nada de API: os check-ins offline ficam na
// fila em IndexedDB, e quem decide se vale é sempre o servidor.
const CACHE = 'sp-balcao-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/firma/api/')) return;

  // Página do balcão: rede primeiro, cache se a rede falhar.
  if (req.mode === 'navigate' && url.pathname.startsWith('/firma/balcao')) {
    e.respondWith(
      fetch(req)
        .then((r) => {
          if (r.ok && !r.redirected) caches.open(CACHE).then((c) => c.put(req, r.clone()));
          return r;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('/firma/balcao'))),
    );
    return;
  }

  // Arquivos estáticos do Next e a logo: cache primeiro (têm hash no nome).
  if (url.pathname.startsWith('/_next/static/') || url.pathname === '/logo-light.png') {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((r) => {
            if (r.ok) caches.open(CACHE).then((c) => c.put(req, r.clone()));
            return r;
          }),
      ),
    );
  }
});
