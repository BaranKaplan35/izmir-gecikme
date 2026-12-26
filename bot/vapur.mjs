// İZDENİZ vapurları: iskeleler, haftanın her günü için kalkışlar ve varış saatleri. Hepsi İzmir Büyükşehir Belediyesi'nin açık verisi. Çıktı: cikti/vapur.json
import fs from 'node:fs';
const S = 'https://openapi.izmir.bel.tr/api/izdeniz/', bekle = ms => new Promise(r => setTimeout(r, ms));
async function al(yol) { for (let d = 0; d < 5; d++) { if (d) await bekle(4000 * d); try { const r = await fetch(S + yol, { headers: { 'user-agent': 'izmir-gecikme (raintigerstudio@gmail.com)' }, signal: AbortSignal.timeout(20000) }); if (r.status === 204 || r.status === 404) return []; if (r.ok) return await r.json(); console.log(yol, r.status); } catch (e) { console.log(yol, String(e.message || e)); } } return null; }
const iskele = await al('iskeleler'); await bekle(1000); const gunler = await al('gunler'); await bekle(1000);
console.log(JSON.stringify(iskele).slice(0, 1500)); console.log(JSON.stringify(gunler)); const kalkis = {}, cift = new Map();
const ad = new Map((iskele || []).map(i => [i.Adi.trim(), i.IskeleId]));
for (const i of iskele || []) for (let g = 1; g <= 7; g++) { const r = await al(`iskelesefersaatleri/${i.IskeleId}/${g}`); (kalkis[i.IskeleId] ??= {})[g] = r; for (const s of (r && r.seferler) || []) for (const v of s.VarisYerleri || []) { const h = ad.get((v.iskeleAdi || '').trim()); if (h) { const k = i.IskeleId + '>' + h; if (!cift.has(k)) cift.set(k, new Set()); cift.get(k).add(g); } else console.log('adı eşleşmedi', v.iskeleAdi); } await bekle(900); }
console.log('çift', cift.size, [...cift.keys()].join(' ')); const sefer = {};
for (const [k, G] of cift) for (const g of G) { const [a, b] = k.split('>'); (sefer[k] ??= {})[g] = await al(`vapursaatleri/${a}/${b}/${g}/0`); await bekle(900); }
fs.mkdirSync('cikti', { recursive: true }); fs.writeFileSync('cikti/vapur.json', JSON.stringify({ tarih: new Date().toISOString(), iskele, gunler, kalkis, sefer })); console.log('bitti', fs.statSync('cikti/vapur.json').size);
