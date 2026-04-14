// Service Worker for ADW PWA
const CACHE_NAME = 'adw-v2'; // Incremented version
const urlsToCache = [
  './',
  './manifest.json'
];

// Install event
self.addEventListener('install', (event) => {
  self.skipWaiting(); // Force the waiting service worker to become the active one
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        return cache.addAll(urlsToCache);
      })
  );
});

// Fetch event
self.addEventListener('fetch', (event) => {
    const url = new URL(event.request.url);

    // DEFINITIVE BYPASS: Bypass Supabase, local /api calls, and non-GET requests
    const isApiOrAuth = url.hostname.includes('supabase.co') || 
                        url.pathname.startsWith('/api') || 
                        event.request.method !== 'GET';
    const isViteInternal = url.pathname.startsWith('/@') || url.pathname.startsWith('/src') || url.pathname.includes('node_modules');

    if (isApiOrAuth || isViteInternal) {
        // Returning nothing here tells the browser to handle the request normally (bypass SW)
        return;
    }

    // Log only when we are actually attempting to serve from cache
    if (url.origin === location.origin) {
        console.log('[SW] Handling fetch for:', url.pathname);
    }

  event.respondWith(
    caches.match(event.request)
      .then((response) => {
        // Return cached version or fetch from network
        return response || fetch(event.request).catch(() => {
          // Fail gracefully if fetch fails (common in HMR/Dev mode)
        });
      }).catch(() => {})
  );
});

// Activate event
self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim()); // Become available to all tabs immediately
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
});