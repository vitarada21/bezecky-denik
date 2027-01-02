/* Můj OS – offline režim. Soubory aplikace: nejdřív síť, bez sítě nebo při slabém signálu (3 s) poslední uložená verze.
   GitHub, Strava a jiné domény se nikdy neukládají. */
const CACHE = 'muj-os-v14', WAIT = 3000;
const CORE = ['./', 'index.html', 'css/app.css', 'js/otazky.js', 'js/core.js', 'js/beh.js', 'js/posilovna.js', 'js/plan.js', 'js/denik.js', 'js/export.js', 'js/poznamky.js', 'js/dnes.js', 'js/rok.js', 'js/strava.js', 'js/workout.js', 'manifest.webmanifest', 'img/ikona-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, {cache: 'reload'})))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== location.origin) return;
  const saved = () => caches.open(CACHE).then(c => c.match(req, {ignoreSearch: true}).then(r => r || (req.mode === 'navigate' ? c.match('index.html') : undefined)));
  const net = fetch(req).then(res => {
    if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  });
  const slow = new Promise(ok => setTimeout(ok, WAIT)).then(saved).then(r => r || net);
  e.respondWith(Promise.race([net, slow]).catch(() => saved().then(r => r || Response.error())));
  e.waitUntil(net.catch(() => {}));
});
