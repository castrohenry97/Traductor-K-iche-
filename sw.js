/* Cambia VERSION cada vez que publiques cambios: así los teléfonos reciben la versión nueva. */
const VERSION = '2.8.1';
const CACHE = 'traductor-kiche-' + VERSION;
const ARCHIVOS = ['./', 'index.html', 'estilos.css', 'tema.js', 'buscador.js', 'app.js', 'diccionario.json', 'explicaciones.json', 'manifest.webmanifest',
  'fuentes/google-sans-flex.woff2', 'fuentes/glotal.woff2',
  'iconos/icono.svg', 'iconos/icono-192.png', 'iconos/icono-512.png', 'iconos/apple-touch-icon.png'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(ARCHIVOS.map(a => new Request(a, { cache: 'reload' }))))));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('traductor-kiche-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));

/* Las apps de una misma cuenta de GitHub comparten dominio y almacén de cachés.
   Si otra borra algo de esta, aquí se vuelve a bajar solo lo que falta. */
async function completar() {
  const c = await caches.open(CACHE);
  const hay = new Set((await c.keys()).map(r => r.url));
  await Promise.all(ARCHIVOS.filter(a => !hay.has(new URL(a, location.href).href))
    .map(a => c.add(new Request(a, { cache: 'reload' })).catch(() => {})));
}

self.addEventListener('message', e => {
  if (e.data === 'actualizar') self.skipWaiting();
  if (e.data === 'version' && e.ports[0]) e.ports[0].postMessage(VERSION);
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  if (r.mode === 'navigate') e.waitUntil(completar());
  e.respondWith(caches.open(CACHE).then(async c =>
    (await c.match(r.mode === 'navigate' ? 'index.html' : r, { ignoreSearch: true })) || fetch(r)));
});
