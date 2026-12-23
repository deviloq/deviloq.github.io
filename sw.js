const CACHE_NAME = 'deviloq-static-v32';
const CACHE_PREFIX = 'deviloq-static-';
const STATIC_URLS = [
  '/offline.html',
  '/site.webmanifest',
  '/favicon-192x192.png',
  '/favicon-512x512.png',
  '/pwa-maskable-512.png',
  '/favicon.ico',
  '/favicon.svg',
  '/assets/brand/deviloq-mark.svg',
  '/assets/brand/deviloq-logo.svg',
  '/assets/fonts/recursive-latin-mono-normal.woff2',
  '/assets/fonts/noto-kufi-arabic-arabic-wght-normal.woff2',
  '/assets/fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2',
  '/assets/fonts/ibm-plex-sans-arabic-arabic-600-normal.woff2',
  '/assets/fonts/ibm-plex-sans-arabic-arabic-700-normal.woff2',
  '/assets/fonts/ibm-plex-sans-arabic-latin-400-normal.woff2',
  '/assets/fonts/ibm-plex-sans-arabic-latin-600-normal.woff2',
  '/assets/fonts/ibm-plex-sans-arabic-latin-700-normal.woff2',
  '/css/fonts.css',
  '/css/main.css',
  '/css/product.css',
  '/css/gather.css',
  '/css/dashboard.css',
  '/css/landing.css',
  '/css/resume-studio.css',
  '/js/config.js',
  '/js/vendor/supabase.js',
  '/js/vendor/icon-manifest.js',
  '/js/main.js',
  '/js/dialogs.js',
  '/js/settings.js',
  '/js/admin.js',
  '/js/notifications.js',
  '/js/resume-store.js',
  '/js/resume-studio.js',
  '/js/resume-workspace.js',
  '/js/resume-tools.js',
  '/js/dashboard.js',
  '/js/native-app.js',
  '/js/app.js',
  '/js/pwa.js',
  '/js/landing-gather.js'
];
const STATIC_PATHS = new Set(STATIC_URLS);

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      // 'reload' skips the browser's HTTP cache: a new version must not be filled with the
      // files the site served a few minutes before the update.
      .then(cache => cache.addAll(STATIC_URLS.map(url => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(names => Promise.all(names
        .filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
        .map(name => caches.delete(name))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    // Pages can contain sign-in redirects or user-specific state. Never cache them.
    event.respondWith(
      fetch(request, { cache: 'no-store' }).catch(() => caches.match('/offline.html'))
    );
    return;
  }

  if (url.search || (!STATIC_PATHS.has(url.pathname) && !url.pathname.startsWith('/assets/icons/'))) return;

  // Cache only the explicit, public app assets above. Supabase and API traffic
  // stays on the network and is never stored by this worker.
  event.respondWith(
    // 'no-cache' revalidates with the server, so a page never mixes old and new scripts.
    fetch(request, { cache: 'no-cache' }).then(response => {
      if (response.ok && response.type === 'basic') {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.put(request, copy)));
      }
      return response;
    }).catch(() => caches.match(request))
  );
});
