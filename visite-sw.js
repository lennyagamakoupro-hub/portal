// Pyli Visite : garde la page, les polices et le logo sur le téléphone pour qu'elle marche en mode avion.
// Portée limitée à /visite (enregistré avec scope './visite') : le reste du site n'est pas touché.
const CACHE = 'pyli-visite-4'; // 03/12 : changer ce nom à chaque publication de visite.html, sinon l'ancienne page reste servie une fois
const FICHIERS = ['visite.html', 'visite/calcul.js', 'visite/mp4box.all.min.js', 'visite/mp4-muxer.js', 'visite/Cinzel-Bold.ttf', 'visite/Montserrat-Bold.ttf', 'visite/logo-blanc.png', 'visite/manifest.json', 'visite/icone-180.png', 'visite/icone-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('pyli-visite') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())); });
// Le cache d'abord (la page s'ouvre tout de suite, même sans réseau), puis mise à jour discrète pour la fois suivante.
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith('/visite')) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const garde = await c.match(e.request, { ignoreSearch: true });
    const reseau = fetch(e.request).then(r => { if (r.ok && r.status === 200) c.put(e.request, r.clone()); return r; });
    if (garde) { e.waitUntil(reseau.catch(() => {})); return garde; }
    return reseau;
  }));
});
