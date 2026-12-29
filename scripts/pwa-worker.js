const cacheName = '__CLAUDELENDARIO_CACHE__';
const assets = /* __CLAUDELENDARIO_ASSETS__ */ [];
const cachePrefix = 'claudelendario-app-';
const scope = new URL(self.registration.scope);
const shell = new URL('index.html', scope);
const assetPaths = new Set(assets.map((asset) => new URL(asset, scope).pathname));

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(assets)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith(cachePrefix) && key !== cacheName)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== scope.origin) return;
  if (request.mode === 'navigate' && (url.pathname === scope.pathname || url.pathname === shell.pathname)) {
    event.respondWith(fetch(request).catch(async () => {
      const cached = await (await caches.open(cacheName)).match(shell.href);
      return cached ?? Response.error();
    }));
  } else if (!url.search && assetPaths.has(url.pathname)) {
    event.respondWith(caches.open(cacheName).then(async (cache) => (await cache.match(request)) ?? fetch(request)));
  }
});
