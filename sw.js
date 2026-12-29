// Lets the installed game open without internet.
// Online: always load the newest files and keep a copy. Offline or very slow: use the copy.

const CACHE = 'four-in-a-row';
const MAX_WAIT = 4000;  // milliseconds to wait for the internet before using the copy

// Every file the game needs. './' is index.html.
const FILES = [
  './',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
];
const fullUrl = file => new URL(file, self.registration.scope).href;

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then(cache =>
    cache.addAll(FILES.map(file => new Request(fullUrl(file), { cache: 'reload' })))));
});

self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
  const url = event.request.url.split(/[?#]/)[0].replace(/\/index\.html$/, '/');
  if (event.request.method !== 'GET' || !FILES.some(file => fullUrl(file) === url)) return;
  event.respondWith(newestOrCopy(url));
});

async function newestOrCopy(url) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(url, { cache: 'no-cache', signal: AbortSignal.timeout(MAX_WAIT) });
    if (!response.ok) throw new Error(`Server answered ${response.status}`);
    await cache.put(url, response.clone());
    return response;
  } catch {
    return (await cache.match(url)) || fetch(url);
  }
}
