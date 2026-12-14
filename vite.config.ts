import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'klimo-offline-cache',
      apply: 'build',
      enforce: 'post',
      generateBundle(_, bundle) {
        const assets = Object.keys(bundle).filter((name) => /\.(js|css)$/.test(name));
        const version = createHash('sha256').update(assets.join('|')).digest('hex').slice(0, 12);
        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source: `
const SCOPE = self.registration.scope;
const CACHE_PREFIX = 'klimo-' + new URL(SCOPE).pathname + '-';
const CACHE = CACHE_PREFIX + '${version}';
const url = path => new URL(path, SCOPE).href;
const ASSETS = ${JSON.stringify(['./', 'index.html', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'manifest.webmanifest'])}.concat(${JSON.stringify(assets)}).map(url);
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(SCOPE)) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.open(CACHE).then(cache => cache.match(url('index.html')))));
    return;
  }
  // Build assets are public and same-origin. Ignore Vary: Origin so anonymous
  // module/CSS requests can reuse responses fetched during installation.
  event.respondWith(caches.open(CACHE).then(cache => cache.match(request, { ignoreVary: true })).then(cached => cached || fetch(request)));
});
`,
        });
      },
    },
  ],
  base: process.env.BASE_PATH || '/',
  test: { include: ['src/**/*.test.ts'] },
});
