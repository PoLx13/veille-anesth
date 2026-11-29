/* Service worker : met l'application en cache pour qu'elle s'ouvre hors ligne,
   et affiche les notifications envoyées par le serveur de veille.
   Les données (PubMed, Crossref, Europe PMC) ne passent pas par ici :
   elles sont gardées par la page elle-même (localStorage).
   Changer VERSION à chaque mise à jour du code pour forcer le rafraîchissement. */
const VERSION = 'veille-v13';
const SHELL = ['./', 'index.html', 'app.js', 'manifest.json', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'hero.jpg', 'brief.jpg', 'logo-dose.jpg', 'logo-dose-m.jpg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== 'veille-cfg').map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  // Réseau d'abord (pour recevoir les mises à jour), cache si hors ligne.
  e.respondWith(
    fetch(e.request)
      .then(r => {
        if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
        return r;
      })
      .catch(() => caches.match(e.request).then(r => r || caches.match('index.html')))
  );
});

/* ---------- Notifications ----------
   Le serveur envoie une notification sans contenu ; on va chercher le résumé du jour.
   Sur iPhone, une notification doit TOUJOURS être affichée, sinon iOS retire l'autorisation. */
async function serverUrl() {
  try {
    const c = await caches.open('veille-cfg');
    const r = await c.match('/__cfg');
    return r ? (await r.json()).server : '';
  } catch (e) { return ''; }
}

self.addEventListener('push', e => {
  e.waitUntil((async () => {
    let title = 'DOSE · Veille d’Anesthésie', body = 'Nouvelles publications disponibles.';
    try {
      if (e.data) {
        const d = e.data.json();
        title = d.title || title; body = d.body || body;
      } else {
        const srv = await serverUrl();
        if (srv) {
          const r = await fetch(srv + '/digest', { cache: 'no-store' });
          if (r.ok) { const d = await r.json(); title = d.title || title; body = d.body || body; }
        }
      }
    } catch (err) {}
    await self.registration.showNotification(title, { body, icon: 'icon-192.png', badge: 'icon-192.png', tag: 'veille-digest' });
  })());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) { if ('focus' in w) return w.focus(); }
    return self.clients.openWindow('./');
  })());
});
