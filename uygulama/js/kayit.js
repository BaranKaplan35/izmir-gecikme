// "Kayıt" sayfası: ne kadar veri toplandı, model ne kadar isabetli, veriler nereden geliyor.
const el = (e, o = {}, ...c) => { const d = document.createElement(e); for (const k in o) k === 'class' ? (d.className = o[k]) : d.setAttribute(k, o[k]); d.append(...c.filter(x => x != null)); return d; };
const nf = new Intl.NumberFormat('tr-TR'), AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'], tarih = g => { const [, a, b] = g.split('-').map(Number); return `${b} ${AY[a - 1]}`; };
const vir = x => String(x).replace('.', ',');
export async function kayitKur(kok, { HAM, M }) {
  const al = async a => { try { const r = await fetch(HAM + a, { cache: 'no-cache' }); return r.ok ? await r.json() : null; } catch { return null; } };
  kok.replaceChildren(el('h1', { class: 'buyuk' }, 'Otobüsleri kaydediyoruz'), el('p', { class: 'giris' }, '602, 748, 749 ve 800’ün yerini 30 saniyede bir yazıyoruz. Hangi hat, hangi saatte ne kadar sürüyor, bu kayıttan öğreniyoruz.'));
  const [o, s] = await Promise.all([al('ozet.json'), al('model/sonuc.json')]);
  if (o) {
    const iz = el('div', { class: 'izgara', role: 'img', 'aria-label': `${o.gunler.length} günlük kayıt` });
    for (const g of o.gunler.slice(-10)) iz.append(el('div', { class: 'g' }, el('span', {}, tarih(g.gun).replace(/ (\S{3})\S*/, ' $1')), ...g.saat.map(d => el('i', { 'data-d': d >= 0.7 ? 2 : d > 0.05 ? 1 : 0 }))));
    iz.append(el('div', { class: 'g ek' }, el('span'), ...Array.from({ length: 21 }, (_, i) => el('span', {}, i % 5 === 1 ? String((i + 5) % 24).padStart(2, '0') : ''))));
    kok.append(el('h2', {}, 'Toplanan veri'), iz, el('p', { class: 'soluk', style: 'margin-top:12px' }, `${o.gunler.length} günde ${nf.format(o.konum)} konum yazıldı. Her nokta bir saat: parlaksa kayıt tam, sönükse eksik. Son kayıt: ${tarih(o.son.slice(0, 10))} ${o.son.slice(11, 16).replace(':', '.')}.`));
  } else kok.append(el('p', { class: 'bosluk' }, 'Kayıt özeti yüklenemedi. İnternet bağlantını kontrol edip sayfayı yenile.'));
  kok.append(el('h2', {}, 'Tahmin ne kadar isabetli?'));
  if (s) {
    const T = el('table', { class: 'olcu' }, el('thead', {}, el('tr', {}, el('th', {}, 'Yöntem'), el('th', {}, 'Ortalama hata'))), el('tbody', {}, ...Object.entries({ 'ortalama hız': 'Yalnızca ortalama hız', 'yol tablosu': 'Yol tablosu', 'sinir ağı': 'Küçük sinir ağı' }).filter(([k]) => s.olcum[k]).map(([k, ad]) => el('tr', {}, el('th', { scope: 'row' }, ad, k === s.kullanilan ? el('small', { style: 'display:block' }, 'Uygulama şu an bunu kullanıyor') : null), el('td', {}, `${vir(s.olcum[k].ortalama_hata_dk)} dk`)))));
    kok.append(T, el('p', { class: 'soluk', style: 'margin-top:12px' }, `${s.sefer} sefer, ${s.gun.length} gün. Ölçüm, modelin hiç görmediği seferlerde yapıldı. ${s.gun.length < 3 ? 'Veri şimdilik çok az; sabah trafiği görülmeden bu sayılara güvenme.' : ''}`));
  } else kok.append(el('p', {}, `Model ${M?.bilgi?.sefer ?? 0} seferlik kayıtla çalışıyor.`));
  kok.append(el('h2', {}, 'Ölçüm defteri'), el('p', {}, 'Durakta beklerken otobüs ya da tren gelince dokun, saati kaydolsun. Tahminlerin doğruluğunu bu elle tutulan saatlerle karşılaştırıyoruz.'), el('a', { class: 'dugme', href: '#defter', style: 'margin-top:16px' }, 'Ölçüm defterini aç'),
    el('h2', {}, 'Kaynaklar'), el('p', {}, 'Otobüs konumları, duraklar, tarifeler ve İZBAN saatleri: ', el('a', { href: 'https://acikveri.bizizmir.com' }, 'İzmir Büyükşehir Belediyesi Açık Veri Portalı'), ' (CC BY 4.0).'), el('p', {}, 'Ücretler: ', el('a', { href: 'https://www.izmirimkart.com.tr/tarife-ve-ucretlendirme' }, 'İzmirim Kart tarifesi'), ' ve ESHOT ile İZBAN’ın ücret hesaplayıcıları.'), el('p', {}, 'Harita: ', el('a', { href: 'https://www.openstreetmap.org/copyright' }, 'OpenStreetMap katkıcıları'), '.'), el('p', {}, 'Kayıtlar ve kod: ', el('a', { href: 'https://github.com/BaranKaplan35/izmir-gecikme' }, 'GitHub'), '. Uygulama senden hiçbir bilgi toplamaz; seçimlerin yalnızca bu telefonda durur.'), el('p', { class: 'soluk' }, window.Telefon ? `Sürüm ${window.Telefon.surumAdi()}. Yapan: Baran Kaplan` : 'Yapan: Baran Kaplan'));
}
