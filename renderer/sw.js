// Web PWA service worker for the unified Quaderno renderer.
// Keep the asset URLs in sync with index.html and bump VERSION each release.
const VERSION = '20261222-1';
const PREFIX = 'quaderno-web-shell-';
const CACHE = PREFIX + VERSION;
const scope = new URL(self.registration.scope);
const url = path => new URL(path, scope).href;

const SHELL = url('./');
const ASSETS = new Map([
  [SHELL, /text\/html/i],
  [url('style.css?v=21'), /text\/css/i],
  [url('friends.css?v=12'), /text\/css/i],
  [url('app.js?v=22'), /(?:java|ecma)script/i],
  [url('friends.js?v=20'), /(?:java|ecma)script/i],
  [url('manifest.webmanifest'), /json|manifest/i],
  [url('icon.svg'), /image\/svg\+xml/i]
]);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    // Fetch all resources before modifying the new cache. A bad response must
    // fail installation, rather than replace the previous working app shell.
    const entries = await Promise.all([...ASSETS].map(async ([href, type]) => {
      const response = await fetch(href, {
        cache: 'reload', credentials: 'omit', redirect: 'error'
      });
      if (!response.ok || !type.test(response.headers.get('content-type') || '')) {
        throw new Error('Invalid offline resource: ' + href);
      }
      return [href, response];
    }));
    const cache = await caches.open(CACHE);
    try {
      await Promise.all(entries.map(([href, response]) => cache.put(href, response)));
    } catch (error) {
      await caches.delete(CACHE);
      throw error;
    }
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await Promise.all((await caches.keys())
      .filter(name => name.startsWith(PREFIX) && name !== CACHE)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const target = new URL(request.url);
  if (target.origin !== scope.origin) return;

  // Only serve the public app shell and enumerated static assets. Account,
  // friends, API and admin data must never be stored in this shared cache.
  if (request.mode === 'navigate' &&
      (target.pathname === scope.pathname ||
       target.pathname === new URL('index.html', scope).pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(request);
        if (response.status < 500) return response;
        return (await cache.match(SHELL)) || response;
      } catch (error) {
        const cached = await cache.match(SHELL);
        if (cached) return cached;
        throw error;
      }
    })());
  } else if (ASSETS.has(target.href) && target.href !== SHELL) {
    // Versioned CSS and JS always come from the same installed bundle.
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      return (await cache.match(target.href)) || fetch(request);
    })());
  }
});
