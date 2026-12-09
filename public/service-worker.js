const SHELL_CACHE = 'anatomy-viewer-shell-v2';
const RUNTIME_CACHE = 'anatomy-viewer-runtime-v2';
const SHELL_FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './anatomy-icon.svg',
  './draco/draco_decoder.wasm'
];
const MODEL_FILES = [
  './models/skeletal.glb',
  './models/joints.glb',
  './models/muscular.glb',
  './models/cardiovascular.glb',
  './models/lymphoid.glb',
  './models/nervous.glb',
  './models/visceral.glb',
  './models/regions.glb',
  './models/references points and movements.glb'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    await cache.addAll(SHELL_FILES.map((path) => new URL(path, self.registration.scope).href));
    const modelCache = await caches.open(RUNTIME_CACHE);
    await Promise.allSettled(
      MODEL_FILES.map((path) =>
        modelCache.add(new URL(path, self.registration.scope).href)
      )
    );
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keep = new Set([SHELL_CACHE, RUNTIME_CACHE]);
    const oldCaches = (await caches.keys()).filter(
      (cacheName) => cacheName.startsWith('anatomy-viewer-') && !keep.has(cacheName)
    );
    await Promise.all(oldCaches.map((cacheName) => caches.delete(cacheName)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const requestUrl = new URL(request.url);
  if (request.method !== 'GET' || requestUrl.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    const appShell = new URL('./index.html', self.registration.scope).href;
    event.respondWith(
      fetch(request).then((response) => {
        if (response.ok) {
          event.waitUntil(
            caches.open(SHELL_CACHE).then((cache) => cache.put(appShell, response.clone()))
          );
        }
        return response;
      }).catch(async () => (await caches.match(appShell)) || Response.error())
    );
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;

    const response = await fetch(request);
    if (response.ok) {
      event.waitUntil(
        caches.open(RUNTIME_CACHE)
          .then((cache) => cache.put(request, response.clone()))
          .catch((error) => console.error('Unable to save this resource for offline use.', error))
      );
    }
    return response;
  })());
});
