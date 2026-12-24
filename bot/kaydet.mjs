// Kayıt botu: hatlar.json'daki hatları belirli aralıkla okur, yeri değişen otobüsleri günlük dosyaya ekler.
//   veri/2026-12-25/konum-<başlangıç>.csv : saat,hat,otobus,yon,enlem,boylam,cok   (yalnızca yer değişince satır yazılır)
//   veri/2026-12-25/tur-<başlangıç>.csv   : saat,hat,durum,otobus,bos,tekrar        (her sorgunun kaydı; boşluk var mı buradan anlaşılır)
import fs from 'node:fs';
import path from 'node:path';
import { hatOku, temizle, bekle } from './oku.mjs';

const kok = process.env.VERI || 'veri';
const { hatlar, saniye } = JSON.parse(fs.readFileSync(new URL('../' + (process.env.HATLAR || 'hatlar.json'), import.meta.url)));
const TUR = +(process.env.TUR_SN || saniye) * 1000, ARA = +(process.env.ARA_MS || 1500);
const BITIS = Date.now() + +(process.env.DAKIKA || 55) * 60000;
const ay = t => new Date(t + 3 * 3600e3).toISOString();         // Türkiye saati (UTC+3, yaz saati yok)
const gun = t => ay(t - 3 * 3600e3).slice(0, 10);                // gece 03.00'e kadarki seferler önceki günün sayılır
const saat = t => ay(t).slice(0, 19).replace('T', ' ');
const bas = process.env.BAS || ay(Date.now()).slice(11, 16).replace(':', '');   // aynı çalışmanın parçaları aynı dosyaya yazılsın
const son = new Map();
let konum = 0, sorgu = 0, hata = 0;

function yaz(ad, basliklar, satirlar, t) {
  if (!satirlar.length) return;
  const d = path.join(kok, gun(t)); fs.mkdirSync(d, { recursive: true });
  const f = path.join(d, `${ad}-${bas}.csv`);
  if (!fs.existsSync(f)) fs.writeFileSync(f, basliklar + '\n');
  fs.appendFileSync(f, satirlar.join('\n') + '\n');
}

while (Date.now() < BITIS) {
  const turBas = Date.now();
  for (const h of hatlar) {
    const { durum, ham } = await hatOku(h); const t = Date.now(); sorgu++;
    if (!ham) { hata++; yaz('tur', 'saat,hat,durum,otobus,bos,tekrar', [[saat(t), h, durum, '', '', ''].join()], t); await bekle(ARA); continue; }
    const { iyi, bos, tekrar } = temizle(ham), S = [];
    for (const o of iyi) {
      const k = `${h}/${o.id}/${o.yon}/${o.e}/${o.b}`, a = o.cok ? k : `${h}/${o.id}`;
      if (son.get(a) === k) continue;
      son.set(a, k); S.push([saat(t), h, o.id, o.yon, o.e, o.b, o.cok].join());
    }
    konum += S.length;
    yaz('konum', 'saat,hat,otobus,yon,enlem,boylam,cok', S, t);
    yaz('tur', 'saat,hat,durum,otobus,bos,tekrar', [[saat(t), h, durum, new Set(iyi.map(o => o.id)).size, bos, tekrar].join()], t);
    await bekle(ARA);
  }
  if (sorgu >= 12 && hata === sorgu) { console.log('Servis hiç cevap vermiyor, duruyorum.'); process.exitCode = 1; break; }
  await bekle(Math.max(0, TUR - (Date.now() - turBas)));
}
console.log(`sorgu ${sorgu}, cevapsız ${hata}, yeni konum ${konum}`);
