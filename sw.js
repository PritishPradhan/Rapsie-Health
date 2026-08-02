const CACHE_NAME = 'health-v1';
const STATIC_ASSETS = [
  '/',
  '/static/app.js',
  '/static/styles.css',
  '/static/human3d.js',
  '/static/brand/logo.jpeg',
];

const CACHE_STRATEGIES = {
  static: 'cache-first',
  api: 'network-first',
  emergency: 'stale-while-revalidate',
};

async function installSW() {
  const cache = await caches.open(CACHE_NAME);
  await cache.addAll(STATIC_ASSETS);
  await self.clients.claim();
}

async function activateSW() {
  const keys = await caches.keys();
  await Promise.all(
    keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
  );
  await self.clients.claim();
}

async function fetchStatic(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    return new Response('Offline', { status: 503 });
  }
}

async function fetchAPI(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    return new Response(JSON.stringify({ error: 'Offline' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

async function fetchEmergency(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  const fetchPromise = fetch(request).then(response => {
    if (response.ok) cache.put(request, response.clone());
    return response;
  }).catch(() => cached);
  return cached || fetchPromise;
}

self.addEventListener('install', e => {
  e.waitUntil(installSW());
});

self.addEventListener('activate', e => {
  e.waitUntil(activateSW());
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.pathname.startsWith('/static/')) {
    e.respondWith(fetchStatic(e.request));
  } else if (url.pathname.startsWith('/api/emergency')) {
    e.respondWith(fetchEmergency(e.request));
  } else if (url.pathname.startsWith('/api/')) {
    e.respondWith(fetchAPI(e.request));
  } else if (e.request.mode === 'navigate') {
    e.respondWith(fetchStatic(e.request));
  }
});

self.addEventListener('message', e => {
  if (e.data === 'skipWaiting') self.skipWaiting();
});