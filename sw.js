/* Můj OS – offline režim. Soubory aplikace: nejdřív síť, bez sítě poslední uložená verze.
   GitHub a jiné domény se nikdy neukládají. */
const CACHE = 'muj-os-v6';
const CORE = ['./', 'index.html', 'css/app.css', 'js/otazky.js', 'js/core.js', 'js/beh.js', 'js/plan.js', 'js/denik.js', 'js/poznamky.js', 'js/dnes.js', 'js/rok.js', 'js/strava.js', 'js/workout.js', 'manifest.webmanifest', 'img/ikona-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(req).then(res => {
    if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, {ignoreSearch: true}).then(r => r || (req.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
