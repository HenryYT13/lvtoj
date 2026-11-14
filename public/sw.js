/* Service worker: cache-first for heavy, immutable toolchain assets (Pyodide + wasm-clang).
 * Dedicated workers spawned by the page are controlled by this SW too, so Pyodide's internal
 * fetches (pyodide.asm.wasm, python_stdlib.zip, ...) are served from cache after the first load. */
const CACHE = 'lvtoj-toolchain-v1';
const CACHEABLE = [/cdn\.jsdelivr\.net\/pyodide\//, /binji\.github\.io\/wasm-clang\//, /\/wasm-clang\//, /\/pyodide\//];

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !CACHEABLE.some((re) => re.test(request.url))) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(request.url);
    if (hit) return hit;
    const res = await fetch(request);
    if (res.ok && (res.type === 'basic' || res.type === 'cors')) cache.put(request.url, res.clone());
    return res;
  })());
});
