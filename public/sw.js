/* StockPulse service worker: push notifications, plus offline mode.
   Pages and data always come from the network first; the saved copy is only used when you're offline. */
const SHELL = 'sp-shell-v7', DATA = 'sp-data-v1';
const SHELL_FILES = ['/index.html', '/app.js', '/learn.js', '/more.js', '/more2.js', '/coach.js', '/social.js', '/friends.js', '/pro.js', '/money.js', '/grow.js', '/tips.js', '/a11y.js', '/i18n.js', '/theme.js', '/styles.css',
  '/paper', '/icon-192.png', '/icon.svg', '/manifest.json', '/guide-suit.webp'];
const DATA_PATHS = ['/api/state', '/api/auth/me', '/api/auth/config', '/api/paper', '/api/alerts', '/api/word', '/api/today', '/api/paper/leaderboard'];
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(SHELL).then(c => Promise.all(SHELL_FILES.map(u => c.add(u).catch(() => {})))));
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (![SHELL, DATA].includes(k)) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', e => { if (e.data === 'clear-data') caches.delete(DATA); });
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.method !== 'GET') {
    // signing in or out: forget the previous person's saved data
    if (/^\/api\/auth\/(login|login2|logout|guest|signup)$/.test(url.pathname)) caches.delete(DATA);
    return;
  }
  if (url.pathname === '/api/stream' || url.pathname.startsWith('/auth/') || url.pathname === '/healthz') return;
  const isData = DATA_PATHS.some(p => url.pathname === p || url.pathname.startsWith(p + '?'));
  const isShell = !url.pathname.startsWith('/api/');
  if (!isData && !isShell) return;
  e.respondWith((async () => {
    try {
      const res = await fetch(req);
      if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(isData ? DATA : SHELL).then(c => c.put(req, copy)).catch(() => {}); }
      return res;
    } catch (err) {
      const hit = await caches.match(req, { ignoreSearch: isShell && !url.pathname.startsWith('/paper.') }) || (req.mode === 'navigate' ? await caches.match(url.pathname.startsWith('/paper') ? '/paper' : '/index.html') : null);
      if (hit) return hit;
      if (isData) return new Response(JSON.stringify({ error: "You're offline" }), { status: 503, headers: { 'Content-Type': 'application/json' } });
      throw err;
    }
  })());
});
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'StockPulse', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'StockPulse', {
    body: d.body || '', icon: '/icon-192.png', badge: '/icon-192.png', tag: d.tag || undefined, renotify: !!d.tag,
    data: { url: d.url || '/' },
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { if (c.url.startsWith(self.location.origin)) { c.focus(); return c.navigate(url); } }
    return self.clients.openWindow(url);
  }));
});
