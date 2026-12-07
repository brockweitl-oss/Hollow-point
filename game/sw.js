// Offline cache for the installed app: cache-first for assets, network-first for code so updates land.
const V = 'hp-v030';
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => /^hp-v[0-9]+$/.test(k) && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const asset = u.pathname.indexOf('/assets/') >= 0;
  e.respondWith(caches.open(V).then(async c => {
    if (asset) { const hit = await c.match(e.request); if (hit) return hit; }
    try { const r = await fetch(e.request); if (r.ok) c.put(e.request, r.clone()); return r; } catch (err) { const hit = await c.match(e.request); if (hit) return hit; throw err; }
  }));
});
