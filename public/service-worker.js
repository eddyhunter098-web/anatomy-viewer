const BUILD_REVISION = '2026-12-11-remove-legacy-tissues-v5';
const SHELL_CACHE = `anatomy-viewer-shell-${BUILD_REVISION}`;
const RUNTIME_CACHE = `anatomy-viewer-runtime-${BUILD_REVISION}`;
const SHELL_FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './anatomy-icon.svg',
  './draco/draco_decoder.js',
  './draco/draco_wasm_wrapper.js',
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
const TISSUE_SLIDE_FILES = [
  './tissue-slides/brown-adipose.gif',
  './tissue-slides/image2.jpeg',
  './tissue-slides/image3.jpeg',
  './tissue-slides/image3.png',
  './tissue-slides/image4.png',
  './tissue-slides/image5.png',
  './tissue-slides/image6.jpeg',
  './tissue-slides/image6.png',
  './tissue-slides/image7.jpeg',
  './tissue-slides/image7.png',
  './tissue-slides/image8.png',
  './tissue-slides/image9.jpeg',
  './tissue-slides/image9.png',
  './tissue-slides/image10.jpeg',
  './tissue-slides/image10.png',
  './tissue-slides/image11.png',
  './tissue-slides/image12.jpeg',
  './tissue-slides/image12.png',
  './tissue-slides/image13.png',
  './tissue-slides/image14.png',
  './tissue-slides/image15.png',
  './tissue-slides/image16.png',
  './tissue-slides/image17.png',
  './tissue-slides/image18.png',
  './tissue-slides/image19.png',
  './tissue-slides/image20.png',
  './tissue-slides/image21.png',
  './tissue-slides/image22.png'
];
const EXTERNAL_TISSUE_SLIDES = [
  'https://upload.wikimedia.org/wikipedia/commons/b/b6/Blood_smear_labelled.png',
  'https://upload.wikimedia.org/wikipedia/commons/d/da/Lymph_node_histology.jpg',
  'https://upload.wikimedia.org/wikipedia/commons/6/60/Histology_of_Spleen.jpg',
  'https://upload.wikimedia.org/wikipedia/commons/6/6c/Histology_of_thymus.jpg',
  'https://upload.wikimedia.org/wikipedia/commons/1/16/Tecido_adiposo_multilocular_brown_adipose_tissue.gif'
];
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    await Promise.allSettled(
      SHELL_FILES.map((path) =>
        cache.add(new URL(path, self.registration.scope).href)
      )
    );
    await Promise.allSettled(
      TISSUE_SLIDE_FILES.map((path) =>
        cache.add(new URL(path, self.registration.scope).href)
      )
    );
    await Promise.allSettled(
      EXTERNAL_TISSUE_SLIDES.map((url) => cache.add(url))
    );

    const appShellUrl = new URL('./index.html', self.registration.scope).href;
    try {
      const appResponse = await fetch(appShellUrl, { cache: 'reload' });
      if (appResponse.ok) {
        await cache.put(appShellUrl, appResponse.clone());
        const html = await appResponse.text();
        const assetUrls = [...html.matchAll(/(?:src|href)=["']([^"']+)["']/gi)]
          .map((match) => match[1])
          .filter((url) => url && !url.startsWith('#') && !url.startsWith('data:'))
          .map((url) => new URL(url, appShellUrl).href)
          .filter((url) => {
            const parsed = new URL(url);
            return parsed.origin === self.location.origin &&
              /\.(?:js|mjs|css|woff2?|ttf|svg|png|webp|jpg|jpeg|glb|wasm)(?:\?.*)?$/.test(parsed.pathname);
          });
        await Promise.allSettled(assetUrls.map((url) => cache.add(url)));
      }
    } catch (error) {
      console.error('Unable to cache the application shell.', error);
    }

    await self.skipWaiting();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data?.type !== 'CACHE_MODELS') return;
  event.waitUntil((async () => {
    const modelCache = await caches.open(RUNTIME_CACHE);
    await Promise.allSettled(
      MODEL_FILES.map((path) =>
        modelCache.add(new URL(path, self.registration.scope).href)
      )
    );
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
  if (request.method !== 'GET') return;

  if (requestUrl.origin === 'https://upload.wikimedia.org') {
    event.respondWith((async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(RUNTIME_CACHE);
          await cache.put(request, response.clone());
        }
        return response;
      } catch (error) {
        return cached || Response.error();
      }
    })());
    return;
  }

  if (requestUrl.origin !== self.location.origin) return;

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
    if (requestUrl.pathname.toLowerCase().endsWith('.glb')) {
      try {
        const networkResponse = await fetch(request, { cache: 'reload' });
        if (networkResponse.ok) {
          const modelCache = await caches.open(RUNTIME_CACHE);
          await modelCache.put(request, networkResponse.clone());
          return networkResponse;
        }
      } catch (error) {
        console.warn('Network model unavailable, trying cache.', error);
      }
    }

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
