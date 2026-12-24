// Belediyenin açık veri servisinden bir hattın otobüs konumlarını okur ve temizler.
// Servis: https://openapi.izmir.bel.tr/api/iztek/hatotobuskonumlari/{hat}
const ADRES = process.env.ADRES || 'https://openapi.izmir.bel.tr/api/iztek/hatotobuskonumlari/';
export const bekle = ms => new Promise(r => setTimeout(r, ms));
export const sayi = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };

/** Ham kayıtları temizler: konumu boş ya da İzmir dışında olanları atar, aynı satırın tekrarını siler.
 *  Aynı otobüs birden çok yerde görünüyorsa hepsi kalır ama "cok" işareti alır; hangisinin doğru olduğuna sonra bakılır. */
export function temizle(ham) {
  const gor = new Set(), say = {}, iyi = [];
  let bos = 0, tekrar = 0;
  for (const o of ham || []) {
    const e = sayi(o.KoorX), b = sayi(o.KoorY);
    if (e < 37.8 || e > 39.5 || b < 26 || b > 28.7) { bos++; continue; }
    const k = [o.OtobusId, o.Yon, e.toFixed(5), b.toFixed(5)].join();
    if (gor.has(k)) { tekrar++; continue; }
    gor.add(k);
    say[o.OtobusId] = (say[o.OtobusId] || 0) + 1;
    iyi.push({ id: o.OtobusId, yon: o.Yon, e: +e.toFixed(5), b: +b.toFixed(5) });
  }
  for (const o of iyi) o.cok = say[o.id] > 1 ? 1 : 0;
  return { iyi, bos, tekrar };
}

/** Bir hattı okur. 429 ya da hata gelirse biraz bekleyip iki kez daha dener. */
export async function hatOku(hat) {
  let durum = 0;
  for (let d = 0; d < 3; d++) {
    if (d) await bekle(2500 * d);
    try {
      const r = await fetch(ADRES + hat, { headers: { accept: 'application/json', 'user-agent': 'izmir-gecikme (github.com/BaranKaplan35/izmir-gecikme)' }, signal: AbortSignal.timeout(15000) });
      durum = r.status;
      if (!r.ok) continue;
      const j = await r.json();
      if (j.HataVarMi) { durum = -2; continue; }
      return { durum, ham: j.HatOtobusKonumlari || [] };
    } catch (e) { durum = -1; }
  }
  return { durum, ham: null };
}
