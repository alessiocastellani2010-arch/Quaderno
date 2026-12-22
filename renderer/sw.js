// Web PWA service worker for the unified Quaderno renderer.
// Keep the asset URLs in sync with index.html and bump VERSION each release.
const VERSION = '20261222-2';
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
    // A rollout must not install a new HTML shell with an older asset list.
    const shellResponse = entries.find(([href]) => href === SHELL)[1];
    const html = await shellResponse.clone().text();
    const declared = new Set([...html.matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/gi)]
      .map(match => new URL(match[1], SHELL))
      .filter(asset => asset.origin === scope.origin && /\.(?:css|js)$/i.test(asset.pathname))
      .map(asset => asset.href));
    const expected = [...ASSETS.keys()].filter(href => /\.(?:css|js)$/i.test(new URL(href).pathname));
    if (declared.size !== expected.length || expected.some(href => !declared.has(href))) {
      throw new Error('Offline shell and asset versions do not match');
    }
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
      // Keep every controlled page on the installed shell version until
      // its matching new service worker has fully installed and activated.
      // The browser checks the service worker for updates on navigation.
      const cached = await cache.match(SHELL);
      return cached || fetch(request);
    })());
  } else if (ASSETS.has(target.href) && target.href !== SHELL) {
    // Versioned CSS and JS always come from the same installed bundle.
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      return (await cache.match(target.href)) || fetch(request);
    })());
  }
});
