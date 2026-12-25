/* Cambia VERSION cada vez que publiques cambios: así los teléfonos reciben la versión nueva. */
const VERSION = '2.1.1';
const CACHE = 'traductor-kiche-' + VERSION;
const ARCHIVOS = ['./', 'index.html', 'estilos.css', 'buscador.js', 'app.js', 'diccionario.json', 'manifest.webmanifest',
  'fuentes/google-sans-flex.woff2',
  'iconos/icono-192.png', 'iconos/icono-512.png', 'iconos/apple-touch-icon.png'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(ARCHIVOS.map(a => new Request(a, { cache: 'reload' }))))));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('traductor-kiche-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));

self.addEventListener('message', e => { if (e.data === 'actualizar') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c =>
    (await c.match(r.mode === 'navigate' ? 'index.html' : r, { ignoreSearch: true })) || fetch(r)));
});
