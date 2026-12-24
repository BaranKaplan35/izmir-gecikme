// Belediye servisinin sahtesi: tarifedeki her seferi modelin hızıyla (biraz erken, biraz geç) yürütür. Gece ya da internetsiz deneme için.
//   node test/sahte-servis.mjs <kapı> "2026-12-25 12:00:00"      saat o andan başlayıp gerçek hızla ilerler
import http from 'node:http'; import fs from 'node:fs'; import { Ag, tarifeGun } from '../uygulama/js/ag.js'; import { zaman } from '../uygulama/js/hesap.js';
const oku = a => JSON.parse(fs.readFileSync(new URL('../uygulama/' + a, import.meta.url))), A = new Ag(oku('ag.json'), oku('veri.json'), oku('model.json'));
const kapi = +process.argv[2] || 8787; let bas = Date.parse((process.argv[3] || '2026-12-25 12:00:00').replace(' ', 'T') + '+03:00'), t0 = Date.now(); const simdi = () => bas + Date.now() - t0;
const KX = Math.PI / 180 * 6371000 * Math.cos(38.55 * Math.PI / 180), KY = Math.PI / 180 * 6371000, tohum = (h, y, k) => { let s = (h * 7919 + y * 104729 + k * 31) % 2147483647; const r = () => (s = s * 16807 % 2147483647) / 2147483647; r(); r(); return r; };
/** /hayalet/868-1 denince o hattın o yöndeki bundan sonraki seferleri yapılmaz: ilk durakta bekleyen de olmaz */
const hayalet = new Set();
/** Hattın o anda yolda olan otobüsleri; kalkışına dokuz dakika kalan ilk durakta bekler. Konum dakikada bir yenilenir. */
function yolda(hat) {
  const O = [], t = simdi(), z = zaman(t), tar = tarifeGun(t - z.dk * 60e3 + 12 * 3600e3), su = z.dk * 60;
  for (const y in A.hatlar[hat]?.yon || {}) { const d = A.desen[A.hatlar[hat].yon[y]], yol = A.yol(hat, +y); for (const k of d.K[tar]) { const r = tohum(+hat, +y, k), gec = 20 + r() * 110, f = Math.exp((r() - 0.5) * 0.3) * A.carpan(d.k, k, tar), kay = Math.floor(r() * 60), a = Math.floor((su + kay) / 60) * 60 - kay - k - gec, son = A.sure(d.k, yol.uz) * f; if (a < -540 || a > son + 60) continue; let s = 0; if (a > 0) { let lo = 0, hi = yol.uz; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; A.sure(d.k, m) * f < a ? (lo = m) : (hi = m); } s = lo; } if (hayalet.has(`${hat}-${y}`) && k > su - 7200) continue; const [x, w] = yol.nokta(s); O.push({ id: +hat * 1000 + (Math.round(k / 60) % 1000) * 2 + (+y - 1), hat: +hat, yon: +y, s, e: w / KY + 38.6, b: x / KX + 27.08 }); } }
  return O;
}
const v = x => x.toFixed(6).replace('.', ',');
http.createServer((q, c) => {
  const u = q.url.split('/').filter(Boolean), son = decodeURIComponent(u.at(-1) || ''); let j = null;
  if (q.url.includes('hatotobuskonumlari')) j = { HataVarMi: false, HataMesaj: '', HatOtobusKonumlari: yolda(son).map(o => ({ KoorX: v(o.e), KoorY: v(o.b), Yon: o.yon === 1 ? 1 : 0, OtobusId: o.id })) };
  else if (q.url.includes('duragayaklasanotobusler')) { const i = A.sira.get(+son); j = []; if (i !== undefined) for (const h of A.gecenHat([i])) for (const o of yolda(h)) { const d = A.desen[A.hatlar[h].yon[o.yon]], k = d.N.indexOf(i); if (k < 0 || o.s < 30 || o.s > d.S[k]) continue; j.push({ KalanDurakSayisi: [...d.S].filter((s, n) => n <= k && s > o.s).length, HattinYonu: o.yon === 1 ? 1 : 0, KoorX: v(o.e), KoorY: v(o.b), BisikletAparatliMi: false, EngelliMi: true, HatNumarasi: h, HatAdi: A.hatlar[h].ad, OtobusId: o.id }); } }
  else if (q.url.includes('hayalet')) { hayalet.has(son) ? hayalet.delete(son) : hayalet.add(son); j = { hayalet: [...hayalet] }; }
  else if (q.url.includes('ayarla')) { bas = +son; t0 = Date.now(); j = { saat: new Date(simdi()).toISOString() }; }
  else if (q.url.includes('saat')) j = { saat: new Date(simdi()).toISOString() };
  c.writeHead(j ? 200 : 404, { 'content-type': 'application/json', 'access-control-allow-origin': '*' }); c.end(JSON.stringify(j ?? {}));
}).listen(kapi, () => console.log('sahte servis', kapi, new Date(bas).toISOString()));
