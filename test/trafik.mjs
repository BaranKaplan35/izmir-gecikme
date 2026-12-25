// Canlı trafik düzeltmesi: etkisi şimdiye yakın kalkışta tam, yarının planında yok, eskiyse yok, az ölçümde küçük, kısa yolda azalıyor
import fs from 'node:fs'; globalThis.window ??= globalThis;
const { Ag, tarifeGun } = await import('../uygulama/js/ag.js'), { zaman, saatCarpan } = await import('../uygulama/js/hesap.js'), oku = f => JSON.parse(fs.readFileSync(new URL('../uygulama/' + f, import.meta.url)));
const M = oku('model.json'), A = new Ag(oku('ag.json'), oku('veri.json'), M), t = Date.now() / 1000, dk = zaman().dk, tar = tarifeGun(Date.now()), k = Object.keys(A.hatlar).map(h => `${h}-1`).find(k => (M.mer?.[k] || 0) === 9); let kotu = 0;
const bak = (ad, d, x) => { if (!d) { kotu++; console.log('HATA', ad, x); } }, yak = (a, b, h = 0.012) => Math.abs(a - b) < h, B = (r, w) => [[r * w, w], [r * w, w], [r * w, w], [r * w, w]], oran = (sn, ...e) => A.carpan(k, sn, tar, ...e) / saatCarpan(M, k, sn / 60, tar);
bak('trafik yokken çarpan aynı', oran(dk * 60) === 1);
A.anlikKoy([{ t: t - 600, b: B(0.2, 300) }, null]); bak('yüzde 20 yavaş', yak(oran(dk * 60), Math.exp(0.2)), oran(dk * 60)); bak('iki saat sonrası yarım', yak(oran((dk + 120) * 60), Math.exp(0.1)), oran((dk + 120) * 60)); bak('dört saat sonrası yok', oran((dk + 240) * 60) === 1); bak('yarın yok', oran(dk * 60, true) === 1); bak('beş dakikalık yolda üçte bir', yak(oran(dk * 60, false, 300), Math.exp(0.2 / 3)), oran(dk * 60, false, 300));
A.anlikKoy([{ t: t - 600, b: B(0.2, 2) }]); bak('az ölçüm', oran(dk * 60) < 1.12 && oran(dk * 60) > 1, oran(dk * 60)); A.anlikKoy([{ t: t - 600, b: B(3, 300) }]); bak('uçuk değer sınırlı', oran(dk * 60) <= Math.exp(0.4) + 1e-9, oran(dk * 60));
A.anlikKoy([{ t: t - 4000, b: B(0.2, 300) }]); bak('bir saatten eski kullanılmıyor', A.anlik === null); A.anlikKoy([null, null]); bak('okunamadıysa etki yok', oran(dk * 60) === 1);
console.log(kotu ? `${kotu} hata` : 'trafik testleri tamam'); process.exit(kotu ? 1 : 0);
