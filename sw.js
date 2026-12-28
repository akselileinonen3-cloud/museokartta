// Pitää sovelluksen puhelimessa, jotta se avautuu ilman yhteyttä. Karttapohja ja kuvat vaativat verkon.
const VERSIO = '7edd2db832ff'; // `npm run stamp` asettaa tämän. Uusi arvo saa puhelimet hakemaan uudet tiedostot.
const KUORI = `kuori-${VERSIO}`;
const TIEDOSTOT = ['./', 'app.js', 'logic.js', 'style.css', 'museot.json', 'manifest.webmanifest', 'icons/180.png', 'icons/192.png', 'vendor/leaflet.js', 'vendor/leaflet.css', 'vendor/leaflet.markercluster.js', 'vendor/MarkerCluster.css'];

self.addEventListener('install', e => e.waitUntil(caches.open(KUORI)
  .then(c => c.addAll(TIEDOSTOT.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(n => Promise.all(n.filter(x => x.startsWith('kuori-') && x !== KUORI).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  if (request.url.endsWith('museot.json')) return e.respondWith(tuoreet(request));
  e.respondWith(caches.match(request.mode === 'navigate' ? './' : request, { cacheName: KUORI }).then(osuma => osuma ?? fetch(request)));
});

/** Aukioloajat haetaan verkosta. Ilman yhteyttä tai yli neljän sekunnin odotuksella käytetään viimeksi tallennettuja. */
async function tuoreet(request) {
  const c = await caches.open(KUORI), vanha = await c.match('museot.json');
  const uusi = fetch(request, { cache: 'no-cache' }).then(async r => { if (!r.ok) throw new Error(r.status); await c.put('museot.json', r.clone()); return r; });
  if (!vanha) return uusi;
  return Promise.race([uusi, new Promise(ok => setTimeout(ok, 4000, vanha))]).catch(() => vanha);
}
