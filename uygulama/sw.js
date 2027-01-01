// Çevrimdışı açılabilsin diye uygulamanın kendisi saklanır; canlı konumlar her zaman ağdan gelir.
const AD = 'yetisir-15', L = ['./', 'index.html', 'stil.css', 'veri.json', 'ag.json', 'model.json', 'zemin.json', 'il.json', 'yer.json', 'manifest.webmanifest', 'js/uyg.js', 'js/hesap.js', 'js/canli.js', 'js/harita.js', 'js/kayit.js', 'js/defter.js', 'js/sayim.js', 'js/ortak.js', 'js/gorunum.js', 'js/manzara.js', 'js/levha.js', 'js/ag.js', 'js/plan.js', 'js/yolculuk.js', 'js/sec.js', 'js/yer.js', 'js/duraklar.js', 'js/sefer.js', 'js/yolda.js', 'js/vapur.js', 'js/makas.js', 'js/tarife.js', 'tarife.json', 'yazi/dm-sans-400.woff2', 'yazi/dm-sans-700.woff2', 'yazi/manrope-700.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(AD).then(c => c.addAll(L)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== AD).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // Önce ağ, yeni sürüm hemen görünsün. Ağ yoksa ya da 3 saniyede cevap gelmezse saklanan açılır.
  e.respondWith((async () => {
    const c = await caches.open(AD), sakli = await c.match(e.request, { ignoreSearch: true }) || (e.request.mode === 'navigate' ? await c.match('index.html') : undefined);
    const ag = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (!sakli) return ag;
    return Promise.race([ag.catch(() => sakli), new Promise(b => setTimeout(() => b(sakli), 3000))]);
  })());
});
