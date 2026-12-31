// Fa aprire l'app anche senza rete. I dati non passano da qui: li gestiscono il browser e Firestore.
const CACHE = 'svuotafrigo-2';
const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/';
const FILES = ['./', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'apple-touch-icon.png'];
const LIBS = ['firebase-app.js', 'firebase-auth.js', 'firebase-firestore.js'].map(f => SDK + f);

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(async c => {
    await c.addAll(FILES);
    await Promise.allSettled(LIBS.map(u => c.add(u)));
  }));
});

self.addEventListener('activate', e => {
  // Lo spazio è condiviso con l'app delle spese: si toccano solo le proprie copie.
  e.waitUntil(caches.keys()
    .then(k => Promise.all(k.filter(n => n.startsWith('svuotafrigo-') && n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

const save = async (key, res) => {
  if (res.ok) await (await caches.open(CACHE)).put(key, res.clone());
  return res;
};

self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.href.startsWith(self.registration.scope)) {
    // Prima la rete, così gli aggiornamenti arrivano subito.
    const key = request.mode === 'navigate' ? './' : request;
    e.respondWith(fetch(request).then(r => save(key, r))
      .catch(async () => await caches.match(key) ?? Response.error()));
  } else if (url.href.startsWith(SDK) || ['fonts.googleapis.com', 'fonts.gstatic.com'].includes(url.host)) {
    e.respondWith(caches.match(request).then(r => r ?? fetch(request).then(x => save(request, x))));
  }
});
