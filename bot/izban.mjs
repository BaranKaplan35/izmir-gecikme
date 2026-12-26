// İZBAN: komşu istasyonlar arasındaki bütün trenler (haritada yürütmek, aktarma ve yolculuk hesabı için).
// Belediyenin servisi yalnızca sorulan günün trenlerini veriyor: hafta içi iş saatlerindeki ek trenler cumartesi günü sorulunca yok. O yüzden liste, alındığı günün tipine yazılır (araclar/tarife.mjs).
//   node bot/izban.mjs         ->  sabit/izban-istasyon.json, sabit/izban-tarife.json   (80 istek)
//   node bot/izban.mjs metro   ->  sabit/metro.json   (metro saat değil sıklık veriyor, bütün gün tipleri tek cevapta)
import fs from 'node:fs';
import { bekle } from './oku.mjs';

const SERVIS = 'https://openapi.izmir.bel.tr/api/', n = x => +String(x).replace(',', '.'), yaz = (ad, v) => { fs.writeFileSync(`sabit/${ad}.json`, JSON.stringify(v)); console.log(ad, JSON.stringify(v).length); };
async function servis(yol) { for (let d = 0; d < 5; d++) { if (d) await bekle(3000 * d); try { const r = await fetch(SERVIS + yol, { signal: AbortSignal.timeout(20000) }); if (r.status === 204) return []; if (r.ok) return await r.json(); } catch { /* yeniden dene */ } } return null; }
/** Hepsi eksiksiz geldiyse true. Bir aralık bile eksikse zincir kopar ve trenler ikiye bölünmüş görünür: o zaman dosya yazılmaz, eskisi durur */
export async function izbanAl() {
  const ist = ((await servis('izban/istasyonlar')) || []).map(i => ({ id: i.IstasyonId, ad: i.IstasyonAdi, sira: i.IstasyonSirasi, e: n(i.Enlem), b: n(i.Boylam) })).sort((a, b) => b.sira - a.sira); await bekle(1200); if (ist.length < 30) { console.log('İZBAN istasyonları gelmedi', ist.length); return false; }
  const T = {}, eksik = []; for (let i = 0; i + 1 < ist.length; i++) for (const [a, b] of [[ist[i], ist[i + 1]], [ist[i + 1], ist[i]]]) { const s = await servis(`izban/sefersaatleri/${a.id}/${b.id}`); await bekle(1200); T[`${a.id}>${b.id}`] = s ? s.map(x => [x.HareketSaati.slice(0, 5), x.VarisSaati.slice(0, 5)]) : null; if (!s?.length) eksik.push(`${a.ad} > ${b.ad}`); }
  if (eksik.length) { console.log('İZBAN eksik geldi, alınmadı:', eksik.join(', ')); return false; }
  fs.mkdirSync('sabit', { recursive: true }); yaz('izban-istasyon', ist); yaz('izban-tarife', T); return true;
}
export async function metroAl() {
  const mi = await servis('metro/istasyonlar'); await bekle(1200); const s = await servis('metro/sefersaatleri'); if (!mi?.length || !s?.length) { console.log('metro gelmedi'); return false; }
  fs.mkdirSync('sabit', { recursive: true }); yaz('metro', { istasyon: mi.map(i => ({ id: i.IstasyonId, ad: i.Adi, sira: i.Sira, e: i.Enlem, b: i.Boylam })), siklik: s.map(s => ({ tarife: s.TarifeId, bas: s.BaslangicSaati.slice(0, 5), bit: s.BitisSaati.slice(0, 5), dk: s.Aralik })) }); return true;
}
if (process.argv[1]?.endsWith('bot/izban.mjs')) process.exit((await (process.argv[2] === 'metro' ? metroAl : izbanAl)()) ? 0 : 1);
