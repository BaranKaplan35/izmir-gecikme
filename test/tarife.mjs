// Kalkış saatlerinin kendiliğinden yenilenmesi: günler karışmıyor mu, tatil ve değişim günleri doğru mu, bozuk dosya eskisini bozmuyor mu.  node test/tarife.mjs
import fs from 'node:fs'; import { cikar, gunler, sikistir } from '../araclar/tarife.mjs'; import { uygula, gecerli, hedefler } from '../uygulama/js/tarife.js'; import { Ag, kalkisAc, tarifeGun, ozelGun } from '../uygulama/js/ag.js'; import { Plan } from '../uygulama/js/plan.js';
const oku = a => JSON.parse(fs.readFileSync(new URL(a, import.meta.url))), kop = o => JSON.parse(JSON.stringify(o)); let hata = 0; const bak = (ad, iyi, ek = '') => { if (!iyi) hata++; console.log(iyi ? 'tamam' : 'HATA ', ad, ek); }, atar = f => { try { f(); return false; } catch (e) { return e.message; } };
const ham = oku('ornek/tarife-26aralik.json'), an = (g, s = '12:00') => Date.parse(`${g}T${s}:00+03:00`), say = q => [kalkisAc(q[0]).length, kalkisAc(q[1]).length].join('/');
/* Bilinen son listeler: dosyadaki ilk günlerden (25, 26, 27 Aralık), yani değişimden önceki hâl */
const onceki = Object.fromEntries(Object.entries(ham.hat).map(([no, h]) => [no, Object.fromEntries([1, 2, 3].map(t => { const b = h[t]?.[0]; return [t, b ? [sikistir(b[1]), sikistir(b[2])] : ['', '']]; }))]));
const S = cikar(ham, onceki), T = { surum: 1, tarih: '2026-12-26', hat: S.hat, sonra: S.sonra, gun: S.gun }, ac = (no, t) => (S.hat[no][t] === 1 ? S.hat[no][1] : S.hat[no][t]);
bak('dosyanın günleri bulundu', gunler(ham).gunler.join().startsWith('2026-12-25') && gunler(ham).gunler.at(-1) === '2027-01-01', gunler(ham).gunler.map(g => g.slice(5)).join(' '));
bak('1 Ocak cumanın pazar saatleri hafta içine karışmıyor', say(ac('748', 1)) === '51/53' && say(ac('5', 1)) === '35/37', `748 ${say(ac('748', 1))}, 5 ${say(ac('5', 1))}`);
bak('1 Ocak tatil, öbür günler olağan', JSON.stringify(S.gun) === '{"2027-01-01":3}', JSON.stringify(S.rapor.tip));
bak('yarın değişecek hatlar günüyle yazılı', S.sonra.some(s => s[0] === '2026-12-29' && s[1] === '446' && s[2] === 1), S.sonra.map(s => `${s[1]}:${s[0].slice(5)}`).join(' '));
/* Uygulama hangi gün hangi listeyi kullanıyor */
const say1 = (no, t, gun, saat) => { const ag = { hat: { [no]: { k: {} } }, tramvay: [] }; uygula(ag, null, T, an(gun, saat)); return say(ag.hat[no].k[t]); };
bak('446 pazartesi eski, salıdan sonra yeni listeyle', say1('446', 1, '2026-12-28') === '51/51' && say1('446', 1, '2026-12-29') === '52/52' && say1('446', 1, '2027-01-03') === '52/52', [say1('446', 1, '2026-12-28'), say1('446', 1, '2026-12-29')].join(' -> '));
bak('gece ikide hâlâ önceki günün listesi', say1('446', 1, '2026-12-29', '02:30') === '51/51' && say1('446', 1, '2026-12-29', '03:05') === '52/52');
bak('1 Ocak günü pazar saatleri', (uygula(null, null, T, an('2026-12-31')), tarifeGun(an('2027-01-01')) === 3 && tarifeGun(an('2026-12-31')) === 1));
/* Değişik haller: aynı dosya başka günlere uydurulur */
const degis = f => { const h = kop(ham); for (const no in h.hat) f(h.hat[no], no); return h; }, duz = B => (B || []).flatMap(b => Array(b[0]).fill([1, b[1], b[2]]));
const izin = cikar(degis(h => { const B = duz(h[1]); if (B.length === 6 && h[2]) { B[4] = [1, h[2][0][1], h[2][0][2]]; h[1] = B; } }), onceki); bak('idari izin günü cumartesi saatleri tanınıyor', izin.gun['2026-12-31'] === 2 && say(izin.hat['748'][1]) === '51/53', JSON.stringify(izin.gun));
const mevsim = cikar(degis(h => { const B = duz(h[1]).map((b, i) => (i < 3 ? b : [1, b[1].map(x => x + 7), b[2].map(x => x + 7)])); if (B.length) h[1] = B; }), onceki), mT = { ...T, hat: mevsim.hat, sonra: mevsim.sonra, gun: mevsim.gun }, ilk = (gun) => { const ag = { hat: { 748: { k: {} } }, tramvay: [] }; uygula(ag, null, mT, an(gun)); return kalkisAc(ag.hat[748].k[1][0])[0]; };
bak('mevsim değişince (çarşambadan başlayarak) her gün kendi listesiyle', ilk('2026-12-29') === 360 && ilk('2026-12-30') === 367, `salı ${ilk('2026-12-29')}, çarşamba ${ilk('2026-12-30')}`);
const az = degis(() => {}); for (const no of Object.keys(az.hat).slice(0, 90)) for (const t in az.hat[no]) az.hat[no][t] = [[4, ...az.hat[no][t][0].slice(1)]]; bak('düzeni değişmiş dosya reddediliyor', !!atar(() => cikar(az, onceki)), atar(() => cikar(az, onceki)) || '');
bak('yarım inmiş tarife kabul edilmiyor', !gecerli(null) && !gecerli({}) && !gecerli({ ...T, hat: { 5: S.hat[5] } }) && !gecerli({ ...T, surum: 2 }));
/* Depodaki gerçek tarife uygulanınca plan yapılabiliyor */
const tf = new URL('../uygulama/tarife.json', import.meta.url); if (fs.existsSync(tf)) {
  const G = JSON.parse(fs.readFileSync(tf)); bak('depodaki tarife geçerli', gecerli(G), G.tarih); const ag = oku('../uygulama/ag.json'), v = oku('../uygulama/veri.json'), t = an(G.tarih); const h = uygula(ag, v, G, t); bak('iki kere uygulamak aynı sonucu veriyor', (() => { const a2 = kop(ag); uygula(a2, null, G, t); return JSON.stringify(a2.hat) === JSON.stringify(ag.hat); })(), h);
  const A = new Ag(ag, v, oku('../uygulama/model.json')), P = new Plan(A); let n = 0, bos = 0, kotu = 0, s0 = 11; const r = () => (s0 = (s0 * 16807) % 2147483647) / 2147483647, sik = [...Array(A.n).keys()].filter(i => A.gecen(i).length > 5); A.gunKoy(t, t);
  for (let k = 0; k < 90; k++) { const tar = 1 + k % 3, a = { dugum: [sik[Math.floor(r() * sik.length)]] }, b = { dugum: [sik[Math.floor(r() * sik.length)]] }, saat = (7 + r() * 13) * 3600, Y = P.cikis(a, b, saat, tar); n++; if (!Y.length) bos++; for (const y of Y) for (const q of y.bacak) if (q.tip === 'otobus') { const K = A.kalkis(q.hat, q.yon, tar); if (!K.some(x => Math.abs(x * 60 - q.kalkis) < 1)) kotu++; if (q.kalk < saat - 1) kotu++; } }
  bak('planlar yeni saatlerle kuruluyor', bos < n * 0.12 && !kotu, `${n} yolculuk, ${bos} boş, ${kotu} tarifede olmayan sefer`); const S3 = [1, 2, 3].map(q => A.desen.reduce((a, d) => a + (d.K ? d.K[q].length : 0), 0)); bak('hafta içi seferi pazardan çok', S3[0] > S3[1] && S3[1] > S3[2], S3.join(' > '));
}
ozelGun({}); console.log(hata ? `${hata} HATA` : 'tarife testleri tamam'); process.exit(hata ? 1 : 0);
