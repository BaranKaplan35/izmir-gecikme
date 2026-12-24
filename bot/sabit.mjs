// Az değişen verileri toplar: güzergâh, durak, otobüs kalkış saatleri, İZBAN ve metro tarifesi.
// Hepsi İzmir Büyükşehir Belediyesi'nin açık verisi. Sonuçlar sabit/ klasörüne yazılır.
import fs from 'node:fs';
import { bekle } from './oku.mjs';

const { hatlar } = JSON.parse(fs.readFileSync(new URL('../hatlar.json', import.meta.url)));
const H = new Set(hatlar.map(String));
const DOSYA = 'https://openfiles.izmir.bel.tr/211488/docs/', SERVIS = 'https://openapi.izmir.bel.tr/api/';
fs.mkdirSync('sabit', { recursive: true });
const yaz = (ad, v) => { fs.writeFileSync(`sabit/${ad}.json`, JSON.stringify(v)); console.log(ad, JSON.stringify(v).length); };
const bilgi = { tarih: new Date().toISOString(), dosyalar: {} };

const coz = b => { try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1254').decode(b); } };
/** Basit CSV: ayracı ilk satırdan bulur, tırnaklı alanları tanır */
function csv(metin) {
  metin = metin.replace(/^\uFEFF/, '');
  const ilk = metin.slice(0, metin.indexOf('\n')), ay = (ilk.match(/;/g) || []).length > (ilk.match(/,/g) || []).length ? ';' : ',';
  const S = []; let a = '', r = [], t = false;
  for (let i = 0; i < metin.length; i++) {
    const c = metin[i];
    if (t) { if (c === '"') { if (metin[i + 1] === '"') { a += '"'; i++; } else t = false; } else a += c; }
    else if (c === '"') t = true;
    else if (c === ay) { r.push(a); a = ''; }
    else if (c === '\n') { r.push(a.replace(/\r$/, '')); S.push(r); r = []; a = ''; }
    else a += c;
  }
  if (a || r.length) { r.push(a); S.push(r); }
  const B = S.shift().map(x => x.trim());
  return S.filter(x => x.length > 1).map(x => Object.fromEntries(B.map((b, i) => [b, (x[i] ?? '').trim()])));
}
async function indir(ad) {
  try {
    const r = await fetch(DOSYA + ad, { signal: AbortSignal.timeout(90000) });
    if (!r.ok) { bilgi.dosyalar[ad] = { durum: r.status }; return null; }
    const m = coz(await r.arrayBuffer()), v = csv(m);
    bilgi.dosyalar[ad] = { durum: 200, satir: v.length, guncel: r.headers.get('last-modified'), sutun: Object.keys(v[0] || {}), ornek: v.slice(0, 2) };
    return v;
  } catch (e) { bilgi.dosyalar[ad] = { durum: String(e.message || e) }; return null; }
}
async function servis(yol) {
  for (let d = 0; d < 4; d++) {
    if (d) await bekle(3000 * d);
    try { const r = await fetch(SERVIS + yol, { signal: AbortSignal.timeout(20000) }); if (r.status === 204) return []; if (r.ok) return await r.json(); } catch { /* yeniden dene */ }
  }
  return null;
}
const n = x => +String(x).replace(',', '.');

// ---- Otobüs ----
const hat = await indir('eshot-otobus-hatlari.csv');
if (hat) yaz('hatlar', hat.filter(h => H.has(h.HAT_NO)));
const durak = await indir('eshot-otobus-duraklari.csv');
if (durak) {
  const kol = Object.keys(durak[0]), gec = kol.find(k => /GECEN/i.test(k)), id = kol.find(k => /DURAK_ID|^ID$|DURAK_NO/i.test(k)), ad = kol.find(k => /ADI/i.test(k)), e = kol.find(k => /ENLEM/i.test(k)), b = kol.find(k => /BOYLAM/i.test(k));
  yaz('duraklar', durak.map(d => ({ id: +d[id], ad: d[ad], e: n(d[e]), b: n(d[b]), hat: String(d[gec]).split(/[^0-9]+/).filter(h => H.has(h)).map(Number) })).filter(d => d.hat.length));
}
const guz = await indir('eshot-otobus-hat-guzergahlari.csv');
if (guz) {
  const kol = Object.keys(guz[0]), e = kol.find(k => /ENLEM/i.test(k)), b = kol.find(k => /BOYLAM/i.test(k)), G = {};
  for (const g of guz) if (H.has(g.HAT_NO)) ((G[g.HAT_NO] ??= {})[g.YON] ??= []).push([n(g[e]), n(g[b])]);
  yaz('guzergah', G);
}
for (const ad of ['eshot-otobus-hareketsaatleri.csv', 'eshot-otobus-hareket-saatleri.csv', 'eshot-otobus-sefer-saatleri.csv', 'eshot-otobus-seferleri.csv', 'eshot-otobus-hat-hareket-saatleri.csv']) {
  const s = await indir(ad);
  if (s) { const k = Object.keys(s[0]).find(k => /HAT_NO|HAT/i.test(k)); yaz('kalkis', s.filter(x => H.has(x[k]))); break; }
}
const duy = await indir('eshot-otobus-hat-duyurulari.csv');
if (duy) yaz('duyurular', duy.filter(h => H.has(h.HAT_NO)));

// ---- İZBAN: komşu istasyonlar arasındaki bütün trenler (haritada yürütmek ve aktarma hesabı için) ----
const ist = ((await servis('izban/istasyonlar')) || []).map(i => ({ id: i.IstasyonId, ad: i.IstasyonAdi, sira: i.IstasyonSirasi, e: n(i.Enlem), b: n(i.Boylam) })).sort((a, b) => b.sira - a.sira);
yaz('izban-istasyon', ist);
await bekle(1500);
const T = {};
for (let i = 0; i + 1 < ist.length; i++) for (const [a, b] of [[ist[i], ist[i + 1]], [ist[i + 1], ist[i]]]) {
  const s = await servis(`izban/sefersaatleri/${a.id}/${b.id}`); await bekle(1500);
  T[`${a.id}>${b.id}`] = s ? s.map(x => [x.HareketSaati.slice(0, 5), x.VarisSaati.slice(0, 5)]) : null;
}
yaz('izban-tarife', T);
const mi = await servis('metro/istasyonlar'); await bekle(1500);
yaz('metro', { istasyon: (mi || []).map(i => ({ id: i.IstasyonId, ad: i.Adi, sira: i.Sira, e: i.Enlem, b: i.Boylam })), siklik: ((await servis('metro/sefersaatleri')) || []).map(s => ({ tarife: s.TarifeId, bas: s.BaslangicSaati.slice(0, 5), bit: s.BitisSaati.slice(0, 5), dk: s.Aralik })) });
yaz('bilgi', bilgi);
