const CACHE = 'wake-up-call';
const FILES = ['/', '/main.js', '/rules.js', '/text.js', '/style.css', '/icon.svg'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))));

// Network first, so updates arrive; the saved copy opens the app without internet.
self.addEventListener('fetch', (e) => {
  const { pathname } = new URL(e.request.url);
  if (e.request.method !== 'GET' || pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
