// Ekranların ortak araçları: öğe kurma, kayıt, Türkçe ekler, saat ve para yazımı.
export const $ = s => document.querySelector(s);
export const el = (e, o = {}, ...c) => { const d = document.createElement(e); for (const k in o) k === 'class' ? (d.className = o[k]) : k.startsWith('on') ? (d[k] = o[k]) : o[k] === false || o[k] == null ? 0 : d.setAttribute(k, o[k] === true ? '' : o[k]); d.append(...c.flat().filter(x => x != null && x !== false)); return d; };
export const svg = (yol, kutu = '0 0 24 24') => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', kutu); s.setAttribute('aria-hidden', 'true'); s.innerHTML = yol; return s; };
/** Sayfadaki simge takımından biri */
export const ikon = (ad, sinif = '') => { const s = svg(`<use href="#i-${ad}"/>`); s.setAttribute('class', `ic${/^(next|down|right)$/.test(ad) ? ' uc' : ''} ${sinif}`); s.removeAttribute('viewBox'); return s; };
/** Veri dosyalarının yeri; deneme sürümü ana sürümün dosyalarını kullanır */
export const VERI = globalThis.document?.documentElement?.dataset.veri || '';
const TIP = { otobus: 'bus', oto: 'bus', izban: 'train', metro: 'metro', tramvay: 'tram', vapur: 'ferry' };
/** Aracın simgesi ve rengi: bus, train, metro, tram, ferry */
export const aracTip = t => TIP[t] || t;
/** Renkli hat işareti: simge ve numara ya da ad */
export const hatIsaret = (tip, ad = '', sinif = '') => el('span', { class: `lineMark ${aracTip(tip)} ${sinif}` }, ikon(aracTip(tip)), ad === '' ? null : el('b', {}, String(ad)));
/** Yetişme hâlinin sözü, rengiyle */
export const HALSOZ = { yesil: 'Yetişirsin', sari: 'Ucu ucuna', kirmizi: 'Zor' };
/** Kalkış satırı: solda hat, ortada yön, sağda saat ve hâli */
export const kalkisSatiri = ({ tip, no = '', ad, alt = null, saat, hal = null, soz = hal ? HALSOZ[hal] : null, canli = false, secili = false, etiket = null, f = null, cls = '' }) => el('li', {}, el(f ? 'button' : 'div', { ...(f ? { type: 'button', onclick: f } : {}), class: `kalkis ${secili ? 'secili ' : ''}${cls}`, 'aria-label': etiket }, hatIsaret(tip, no), el('span', { class: 'ad' }, el('b', {}, ad), alt ? el('small', {}, alt) : null), el('span', { class: 'sag' }, el('b', { class: canli ? 'canliSaat' : '' }, saat), soz ? el('small', { class: 'hal', 'data-hal': hal }, soz) : null)));
export const TEL = window.Telefon || null;      // Android uygulamasının içindeyken telefonun kendi işleri (titreşim, takip, paylaşma)
export const yazi = (d, t) => { if (d.textContent !== t) d.textContent = t; };

/* ---------- Telefonda kalan kayıt ---------- */
export const bellek = { oku: () => { try { return JSON.parse(localStorage.getItem('yetisir') || '{}'); } catch { return {}; } }, yaz: o => { try { localStorage.setItem('yetisir', JSON.stringify({ ...bellek.oku(), ...o })); } catch { /* gizli sekme */ } } };

/* ---------- Türkçe ekler ---------- */
const SAYI = { 0: 'sıfır', 1: 'bir', 2: 'iki', 3: 'üç', 4: 'dört', 5: 'beş', 6: 'altı', 7: 'yedi', 8: 'sekiz', 9: 'dokuz' }, ON = { 1: 'on', 2: 'yirmi', 3: 'otuz', 4: 'kırk', 5: 'elli', 6: 'altmış', 7: 'yetmiş', 8: 'seksen', 9: 'doksan' };
const okunus = n => (n % 10 || n < 10 ? SAYI[n % 10] : n % 100 ? ON[Math.floor(n / 10) % 10] : 'yüz');
/** Tamlama mı: Menemen Stadı’nda, Terminal İçi’nden, Konak iskelesi’ne; ama Yeni Köprü’de, Elmalı’da */
const HEP = /(önü|başı|yeri|evler?i|dibi|limanı|çiçeği|kızı|oğlu|ağacı|altı|içi|arası|yolu|yolları|üstü|boyu|burnu|gediği|değirmen(ler)?i|okulu|ağı?zı|patı|hanımeli|zeytineli|gölü|santrali|lokali|terminali|heykeli|karakolu|cezaevi|cemevi|öğretmenevi|huzurevi|kuşağı|alanı|denizatı|yeli|oteli|sahili|dalı|katedrali|kurulu|akropolü|dağı|(^|\s)hali)$/;
const CIPLAK = /((^|\s)(iki|altı|yeni|batı|pepsi|yılkı|servi|ali|sıtkı|nuri|gazi|mavi|sevgi|vadi|mevki|cami|galeri|esinti|toki|asku|su|izsu|efendi|çelebi|yesevi|güneri|takı|örgü|aldı|bacı|yalı|teknoloji|endüstri|ayakkabı|kedi|akademi|deri|yapı|bilgi|sabri|cassini|parfümeri|alaçatı|bomonti|baksı)|köprü|kuyu|kapı|çarşı|karşı|sanayi|inönü|onbaşı|binbaşı|yüzbaşı|gündoğdu|akarsu|göksu|karasu|aksu|özensu|selvi|(?<!ko|yo)[lcç][ıiuü])$/;
const tamlama = s => !/(^|\s)(altı|çaltı|inönü|onbaşı|binbaşı|yüzbaşı)$/.test(s) && (HEP.test(s) || (/\s\S+[ıiuü]$/.test(s) && !CIPLAK.test(s)) || /(s[iı]|merkezi|parkı|kavşağı|durağı|garajı|meydanı|sokağı|pazarı|mezarlığı|müdürlüğü|konağı|çıkışı|girişi|ayrımı)$/.test(s) && !/(^|\s)(pepsi|yılkı)$/.test(s));
/** Ek: 'de' bulunma, 'e' yönelme, 'den' ayrılma. Kalın-ince ve sert-yumuşak uyumuna bakar. */
export function ek(ad, tur) {
  let s = ad.trim().toLocaleLowerCase('tr').replace(/[)"’']+$/, ''); const m = s.match(/(\d+)$/); if (m) s = okunus(+m[1]);
  // Harf harf okunan kısaltma: AVM’de, PTT’ye, SGK’da
  const h = /(?:^|[\s(])([AEIİOÖUÜ]?[^\sAEIİOÖUÜa-zçğıöşü\d.,’'()-]{2,5})\)?$/.exec(ad.trim()); if (h) s = h[1].endsWith('K') ? 'ka' : 'be';
  const u = (s.match(/[aeıioöuü]/g) || ['e']).pop(), kalin = 'aıou'.includes(u), son = s[s.length - 1], unlu = 'aeıioöuü'.includes(son), sert = 'fstkçşhp'.includes(son), v = kalin ? 'a' : 'e';
  if (tamlama(s)) return tur === 'e' ? 'n' + v : 'nd' + v + (tur === 'den' ? 'n' : '');
  return tur === 'e' ? (unlu ? 'y' : '') + v : (sert ? 't' : 'd') + v + (tur === 'den' ? 'n' : '');
}
/** Sonu küçük harfle başlayan adda kesme olmaz: Konak iskelesinde, ama Alsancak’ta */
export const ekli = (ad, tur) => `${ad}${/(^|\s)[a-zçğıöşü]\S*$/.test(ad) ? '' : '’'}${ek(ad, tur)}`;
/** 12.25 -> 12.25’te */
export const saatEk = (s, tur = 'de') => { const [h, m] = s.split('.').map(Number); return `${s}’${ek(String(m || h), tur)}`; };
export const UNDE = ['', '1’inde', '2’sinde', '3’ünde', '4’ünde', '5’inde', '6’sında', '7’sinde', '8’inde', '9’unda', '10’unda'];
export const SI = ['', '1’i', '2’si', '3’ü', '4’ü', '5’i', '6’sı', '7’si', '8’i', '9’u', '10’u'];
export const dkYaz = d => { const m = Math.max(0, Math.round(d)); return m >= 60 ? `${Math.floor(m / 60)} sa${m % 60 ? ` ${m % 60} dk` : ''}` : `${m} dk`; };
export const dakika = d => { const m = Math.max(0, Math.round(d)); return m >= 60 ? `${Math.floor(m / 60)} saat${m % 60 ? ` ${m % 60} dakika` : ''}` : `${m} dakika`; };
export const tl = x => x.toFixed(2).replace('.', ',');
export const GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'], AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const tarihYaz = t => { const [y, a, d] = t.split('-').map(Number); return `${d} ${AY[a - 1]} ${y}`; };
/** Telefonun konumu; izin yoksa null */
export const konumAl = (ms = 15000) => new Promise(r => (navigator.geolocation ? navigator.geolocation.getCurrentPosition(r, () => r(null), { enableHighAccuracy: true, timeout: ms, maximumAge: 8000 }) : r(null)));
