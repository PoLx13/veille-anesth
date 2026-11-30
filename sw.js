/* Service worker : met l'application en cache pour qu'elle s'ouvre hors ligne,
   et affiche les notifications envoyées par le serveur de veille.
   Les données (PubMed, Crossref, Europe PMC) ne passent pas par ici :
   elles sont gardées par la page elle-même (localStorage).
   Changer VERSION à chaque mise à jour du code pour forcer le rafraîchissement. */
const VERSION = 'veille-v28';
const SHELL = ['./', 'index.html', 'prefs.js', 'app.js', 'manifest.json', 'dose-180.png', 'dose-192.png', 'dose-512.png', 'brief.jpg', 'logo-dose.jpg', 'logo-dose-m.jpg'];

self.addEventListener('install', e => {
  // cache: 'reload' : on ignore le cache HTTP du navigateur pour ne jamais figer une ancienne version.
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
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
    // no-cache : le navigateur revalide auprès du serveur au lieu de resservir une copie périmée.
    fetch(e.request.mode === 'navigate' ? new Request(url.href, { cache: 'no-cache', credentials: 'same-origin' }) : new Request(e.request, { cache: 'no-cache' }))
      .then(r => {
        if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
        return r;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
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
        const srv = (await serverUrl()) || 'https://veille-anesth.asoulet-paul.workers.dev';
        if (srv) {
          // Message personnel (mots-clés de cet appareil) s'il existe, sinon le message commun.
          let id = '';
          try {
            const sub = await self.registration.pushManager.getSubscription();
            if (sub) {
              const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sub.endpoint)));
              id = btoa(String.fromCharCode(...h)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '').slice(0, 32);
            }
          } catch (err) {}
          const r = await fetch(srv + '/digest' + (id ? '?id=' + id : ''), { cache: 'no-store' });
          if (r.ok) { const d = await r.json(); title = d.title || title; body = d.body || body; }
        }
      }
    } catch (err) {}
    await self.registration.showNotification(title, { body, icon: 'dose-192.png', badge: 'dose-192.png', tag: 'veille-digest' });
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
