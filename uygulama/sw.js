// Çevrimdışı açılabilsin diye uygulamanın kendisi saklanır; canlı konumlar her zaman ağdan gelir.
const AD = 'yetisir-1', L = ['./', 'index.html', 'stil.css', 'veri.json', 'model.json', 'zemin.json', 'manifest.webmanifest', 'js/uyg.js', 'js/hesap.js', 'js/canli.js', 'js/led.js', 'js/harita.js', 'js/kayit.js', 'js/defter.js', 'yazi/sofia.woff2', 'yazi/sofia-tr.woff2', 'yazi/sofia-dar.woff2', 'yazi/sofia-dar-tr.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(AD).then(c => c.addAll(L)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== AD).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // Önce ağ, olmazsa saklanan: yeni sürüm hemen görünsün
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(AD).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
