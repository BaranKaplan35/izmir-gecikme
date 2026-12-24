// Kayıtların özetini çıkarır (ozet.json): hangi gün, hangi saatte ne kadar kayıt var. Uygulamanın "Kayıt" sayfası bunu gösterir.
import fs from 'node:fs';
const { hatlar, saniye } = JSON.parse(fs.readFileSync('hatlar.json')), G = []; let konum = 0, son = '';
for (const gun of fs.readdirSync('veri').filter(x => /^\d{4}-/.test(x)).sort()) {
  const S = Array(21).fill(0); let k = 0;                     // 05.00'ten 01.59'a kadar 21 saat
  for (const f of fs.readdirSync(`veri/${gun}`)) {
    const L = fs.readFileSync(`veri/${gun}/${f}`, 'utf8').trim().split('\n').slice(1);
    if (f.startsWith('konum')) k += L.length;
    else for (const s of L) { const [t, , d] = s.split(','); if (d === '200') { const h = (+t.slice(11, 13) + 19) % 24; if (h < 21) S[h]++; if (t > son) son = t; } }
  }
  konum += k; G.push({ gun, konum: k, saat: S.map(n => +Math.min(1, n / (3600 / saniye * hatlar.length)).toFixed(2)) });
}
fs.writeFileSync('ozet.json', JSON.stringify({ son, konum, gunler: G })); console.log('ozet', konum, son);
