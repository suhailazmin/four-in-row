// Lets the installed game open without internet.
// Each time the game opens, all files are checked together, and the copy is replaced if any
// of them changed.
// If anything fails or is too slow, the whole old copy is used, so versions never mix.

const CACHE = 'four-in-a-row';
const MAX_WAIT = 4000;  // milliseconds to wait for the internet before using the copy

// Every file the game needs. './' is index.html.
const FILES = [
  './',
  'style.css',
  'js/game.js',
  'js/computer.js',
  'js/items.js',
  'js/sound.js',
  'js/stats.js',
  'js/screens.js',
  'js/worker.js',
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
  const isPage = url === fullUrl('./');
  event.respondWith((isPage ? updateCopy() : Promise.resolve()).then(() => fromCopy(url)));
});

async function updateCopy() {
  try {
    const signal = AbortSignal.timeout(MAX_WAIT);
    const cache = await caches.open(CACHE);
    const downloads = await Promise.all(FILES.map(async file => {
      const url = fullUrl(file);
      const response = await fetch(url, { cache: 'no-cache', signal });
      if (!response.ok) throw new Error(`${file}: ${response.status}`);
      // The server gives every version of a file its own ETag.
      const tag = response.headers.get('etag');
      if (tag && tag === (await cache.match(url))?.headers.get('etag')) return null;
      // Wait for the whole file, so the copy is only replaced when every file has arrived.
      const copy = response.clone();
      await response.blob();
      return [url, copy];
    }));
    await Promise.all(downloads.filter(Boolean).map(([url, copy]) => cache.put(url, copy)));
  } catch { /* Offline, too slow or incomplete: keep the old copy. */ }
}

async function fromCopy(url) {
  const cache = await caches.open(CACHE);
  return (await cache.match(url)) || fetch(url);
}
