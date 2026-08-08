// Bumped from v1 because the precache list changed. activateSW() deletes every
// cache whose name is not this one, so the bump is what actually evicts the old
// brand/logo.jpeg from browsers that already cached it — dropping the line alone
// would leave a stale 75KB copy on every existing install forever.
const CACHE_NAME = 'health-v2';
const STATIC_ASSETS = [
  '/',
  '/static/app.js',
  '/static/styles.css',
  '/static/human3d.js',
  // The brand mark. logo.jpeg used to sit here; the page stopped requesting it
  // when the mark became an inline <symbol>, so it was 75KB of precache paid for
  // on every install and never read. These two are what the tab and the
  // installed icon actually use, and together they are ~6KB.
  '/static/brand/mark.svg',
  '/static/favicon.png',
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