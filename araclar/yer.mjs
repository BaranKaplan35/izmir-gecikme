// OpenStreetMap'ten toplanan yerleri (bot/yer.mjs) uygulamanın okuyacağı küçük dosyaya çevirir.  node araclar/yer.mjs <yer.json>
import fs from 'node:fs'; import { Ag, sade } from '../uygulama/js/ag.js'; import { xy } from '../uygulama/js/hesap.js';
const oku = f => JSON.parse(fs.readFileSync(f)), A = new Ag(oku('uygulama/ag.json'), oku('uygulama/veri.json'), oku('uygulama/model.json')), HAM = oku(process.argv[2]);

/* ---------- Türler: [ad, simge, ağırlık] ---------- */
const TUR = [['Hastane', 'saglik', 9], ['Poliklinik', 'saglik', 5], ['Aile sağlığı merkezi', 'saglik', 4], ['Sağlık merkezi', 'saglik', 3], ['Üniversite', 'okul', 9], ['Fakülte', 'okul', 5], ['Okul', 'okul', 3.6], ['Anaokulu', 'okul', 2], ['Kurs', 'okul', 1.5], ['Kütüphane', 'okul', 5],
  ['Adliye', 'kurum', 8], ['Belediye', 'kurum', 7], ['Kamu kurumu', 'kurum', 5], ['Polis', 'kurum', 4], ['PTT', 'kurum', 4], ['Konsolosluk', 'kurum', 3], ['Muhtarlık', 'kurum', 2.5], ['Kurum', 'kurum', 2.5],
  ['Tiyatro ve konser', 'gezi', 6], ['Sinema', 'gezi', 5], ['Kültür merkezi', 'gezi', 6], ['Pazar yeri', 'alis', 5], ['Otogar', 'durak', 8], ['Havalimanı', 'durak', 10], ['Müze', 'gezi', 7], ['Gezilecek yer', 'gezi', 6], ['Tarihî yer', 'gezi', 5], ['Cami', 'gezi', 3.5], ['Otel', 'gezi', 2], ['Plaj', 'gezi', 5],
  ['Stadyum', 'spor', 7.5], ['Spor', 'spor', 4], ['Park', 'agac', 4], ['Alışveriş merkezi', 'alis', 8.5], ['Çarşı', 'alis', 4], ['Mağaza', 'alis', 1.5], ['İş merkezi', 'kurum', 2.5], ['Sanayi', 'kurum', 4], ['Mezarlık', 'gezi', 4],
  ['Semt', 'pin', 6], ['İlçe merkezi', 'pin', 7], ['Köy', 'pin', 5], ['Meydan', 'pin', 6], ['Cadde', 'pin', 4]];
const NO = Object.fromEntries(TUR.map(([a], i) => [a, i])), V = (t, k, r) => t[k] && new RegExp(`^(${r})$`).test(t[k]);
function tur(t, n) {
  const s = sade(n), ic = r => new RegExp(r).test(s);
  if (ic('aile sagli|saglik oca|\\basm\\b')) return 'Aile sağlığı merkezi'; if (ic('otogar|terminali$|otobus terminal') && !ic('polis|cami|durag')) return 'Otogar';
  if (V(t, 'amenity', 'hospital') || V(t, 'healthcare', 'hospital') || ic('hastanesi$') && (t.amenity === 'clinic' || t.healthcare)) return ic('poliklini|ek bina|semt pol') ? 'Poliklinik' : 'Hastane';
  if (V(t, 'amenity', 'clinic|doctors|nursing_home') || t.healthcare) return ic('poliklini') ? 'Poliklinik' : 'Sağlık merkezi';
  if (t.aeroway) return t.aeroway === 'aerodrome' && ic('havaliman') ? 'Havalimanı' : null; if (t.amenity === 'courthouse' || ic('adliyesi$|^adliye$')) return ic('lojman') ? null : 'Adliye';
  if (ic('konsoloslu')) return 'Konsolosluk'; if (ic('muhtarli')) return 'Muhtarlık'; if (ic('kutuphane') || t.amenity === 'library') return 'Kütüphane';
  if (t.amenity === 'university') return ic('universitesi( .*kampus.*| .*yerleske.*)?$|enstitusu$') ? 'Üniversite' : 'Fakülte'; if (t.amenity === 'college' || V(t, 'building', 'university|college') || ic('fakultesi|yuksekokul')) return ic('fakulte|universite|yuksek ?okul|enstitu|myo') ? 'Fakülte' : ic('kurs|akademi|dershane') ? 'Kurs' : 'Okul';
  if (t.amenity === 'kindergarten' || ic('anaokul|kresi?$|cocuk yuvasi|gunduz bakim')) return 'Anaokulu'; if (t.amenity === 'school') return ic('kurs|dershane|surucu') ? 'Kurs' : 'Okul'; if (V(t, 'amenity', 'language_school|music_school') || V(t, 'office', 'educational_institution')) return 'Kurs'; if (V(t, 'amenity', 'research_institute') || t.office === 'research') return 'Kurum';
  if (t.amenity === 'townhall' || ic('belediyesi$|belediyesi hizmet binasi|belediye binasi')) return 'Belediye'; if (t.amenity === 'police' || ic('polis merkezi|emniyet|karakol|jandarma')) return 'Polis'; if (t.amenity === 'post_office' || ic('^ptt|\\bptt\\b')) return ic('kargo') && !ic('ptt') ? null : 'PTT';
  if (V(t, 'office', 'government|administrative|employment_agency|tax|diplomatic') || t.government || ic('mudurlugu$|kaymakamlig|valilig|vergi daire|baskanligi$')) return 'Kamu kurumu'; if (V(t, 'office', 'water_utility|energy_supplier') || V(t, 'amenity', 'prison|public_building|fire_station|social_facility|social_centre|community_centre')) return ic('kultur merkezi') ? 'Kültür merkezi' : 'Kurum';
  if (t.amenity === 'cinema') return 'Sinema'; if (V(t, 'amenity', 'theatre|events_venue')) return 'Tiyatro ve konser'; if (V(t, 'amenity', 'arts_centre|conference_centre|exhibition_centre|planetarium') || ic('kultur merkezi|sanat merkezi')) return 'Kültür merkezi'; if (t.amenity === 'marketplace' || ic('pazar ?yeri')) return 'Pazar yeri';
  if (V(t, 'amenity', 'bus_station|ferry_terminal')) return null; if (V(t, 'tourism', 'museum') || ic('muzesi$')) return 'Müze'; if (V(t, 'tourism', 'attraction|zoo|theme_park|aquarium|viewpoint')) return 'Gezilecek yer'; if (V(t, 'tourism', 'hotel|hostel')) return 'Otel'; if (t.tourism === 'gallery') return 'Kültür merkezi';
  if (t.amenity === 'place_of_worship' || ic('camii?$|kilisesi$|sinagogu$')) return 'Cami'; if (t.historic) return 'Tarihî yer'; if (t.natural === 'beach' || V(t, 'leisure', 'beach_resort')) return 'Plaj'; if (t.leisure === 'stadium' || ic('stadyum|stadi$')) return 'Stadyum'; if (V(t, 'leisure', 'park|nature_reserve|marina|water_park')) return t.leisure === 'park' ? 'Park' : 'Gezilecek yer'; if (t.leisure) return 'Spor';
  if (t.shop === 'mall' || ic('\\bavm\\b|alisveris merkezi|outlet')) return 'Alışveriş merkezi'; if (ic('sanayi sitesi|organize sanayi|sanayi bolgesi') || t.landuse === 'industrial') return 'Sanayi'; if (t.landuse === 'cemetery' || ic('mezarli')) return 'Mezarlık'; if (V(t, 'shop', 'department_store|wholesale') || V(t, 'landuse', 'retail|commercial') || ic('carsi')) return ic('carsi|hal[i]?$|pazar') ? 'Çarşı' : 'Mağaza'; if (t.shop) return 'Mağaza';
  if (t.place) return V(t, 'place', 'town|city') ? 'İlçe merkezi' : V(t, 'place', 'village|hamlet') ? 'Köy' : t.place === 'square' ? 'Meydan' : t.place === 'locality' ? 'Mevki' : 'Semt'; if (t.highway) return ic('meydan') ? 'Meydan' : 'Cadde'; if (t.building) return 'İş merkezi'; return null;
}

/* ---------- Adlar ---------- */
const KUCUK = new Set(['ve', 'ile', 'de', 'da', 'veya']), BUYUK = new Set(['AVM', 'PTT', 'SGK', 'TCDD', 'TOKİ', 'ESHOT', 'İZBAN', 'İZSU', 'MYO', 'ÖSYM', 'TED', 'TEV', 'MEV', 'İTK', 'DSİ', 'THK', 'KOSGEB', 'İTO', 'EBSO', 'TÜİK', 'İEÜ', 'ODTÜ', 'II', 'III', 'IV', 'LG', 'BP', 'MNG', 'TÜYAP', 'NATO', 'ASM', 'KYK', 'GSB', 'TMO', 'SMMM', 'OSB', 'TRT', 'İŞKUR', 'DEÜ', 'YKM', 'IKEA', 'İKEA', 'BİM', 'CK']);
const bas = w => w[0].toLocaleUpperCase('tr') + w.slice(1).toLocaleLowerCase('tr');
function duzelt(n) {
  n = n.replace(/\s+/g, ' ').replace(/[“”"]/g, '').replace(/\s*-\s*$/, '').trim().replace(/^T\.?\s?C\.?\s+/, '').replace(/^T\.C\./, '').trim();
  const h = n.replace(/[^A-Za-zÇĞİÖŞÜçğıöşüâî]/g, ''); if (h.length > 4 && (h === h.toLocaleUpperCase('tr') || h === h.toUpperCase())) n = n.split(' ').map((w, i) => (BUYUK.has(w) || /\d|\./.test(w) ? w : i && KUCUK.has(w.toLocaleLowerCase('tr')) ? w.toLocaleLowerCase('tr') : bas(w))).join(' ');
  return n[0] ? n[0].toLocaleUpperCase('tr') + n.slice(1) : n;
}
/** İnsanların kullandığı kısa adlar; yalnızca aramada geçer, ekranda görünmez */
const ES = [[/dokuz eylul universitesi/, 'deü 9 eylül'], [/^ege universitesi/, 'eü'], [/yuksek teknoloji enstitusu/, 'iyte'], [/ekonomi universitesi/, 'ieü'], [/katip celebi/, 'ikçü'], [/bakircay universitesi/, 'ibü'], [/demokrasi universitesi/, 'idü'], [/sosyal guvenlik/, 'sgk'], [/calisma ve is kurumu|turkiye is kurumu/, 'işkur'], [/egitim ve arastirma hastanesi/, 'eah'], [/aile sagli/, 'asm sağlık ocağı'], [/polis merkezi|emniyet/, 'karakol'], [/adliye/, 'mahkeme'], [/havaliman/, 'havaalanı uçak'], [/otogar/, 'terminal şehirlerarası'], [/sehirlerarasi otobus terminali/, 'otogar izotaş'], [/^izmir bayrakli sehir/, 'şehir hastanesi'], [/sehir hastanesi/, 'izmir şehir hastanesi'], [/goc idaresi/, 'yabancılar ikamet'], [/ataturk egitim ve arastirma/, 'yeşilyurt'], [/kulturpark/, 'fuar'], [/^bakircay universitesi cigli bolge egitim/, 'karşıyaka devlet hastanesi çiğli devlet hastanesi'], [/agora acik hava/, 'agora ören yeri smyrna'], [/^kizlaragasi hani/, 'kemeraltı çarşı'], [/gursel aksel/, 'göztepe stadı'], [/mustafa denizli/, 'altay altınordu stadı'], [/dogal yasam parki/, 'sasalı hayvanat bahçesi'], [/saat kulesi/, 'konak meydanı']];

/** Cümlede geçecek kısa ad: "Bakırçay Üniversitesi Çiğli Bölge Eğitim ve Araştırma Hastanesi" -> "Çiğli Bölge Hastanesi" */
function kisalt(n) {
  let k = n.replace(/\s*\([^)]*\)/g, '').replace(/^Özel /, ''); if (/ Eğitim ve Araştırma Hastanesi$/.test(k)) k = k.replace(/ Eğitim ve Araştırma Hastanesi$/, ' Hastanesi').replace(/^(İzmir|\S+ Üniversitesi) (?=\S+ .*Hastanesi)/, '');
  for (const [a, b] of [[/^İzmir Büyükşehir Belediyesi /, ''], [/^Dokuz Eylül Üniversitesi /, 'DEÜ '], [/^Ege Üniversitesi (?!Hastanesi)/, 'Ege Üni. '], [/^İzmir Kâtip Çelebi Üniversitesi /, 'İKÇÜ '], [/^İzmir Demokrasi Üniversitesi /, 'İDÜ '], [/^İzmir Ekonomi Üniversitesi /, 'İEÜ '], [/ Mesleki ve Teknik Anadolu Lisesi$/, ' Meslek Lisesi'], [/ Aile Sağlığı Merkezi$/, ' ASM'], [/ (Alışveriş|alışveriş) Merkezi$/, ' AVM'], [/ İlçe Milli Eğitim Müdürlüğü$/, ' Milli Eğitim'], [/^İzmir (?!Valili|İl |Büyük)(?=.{24})/, '']]) if (k.length > 30) k = k.replace(a, b);
  return k;
}

/** Şehrin herkesçe bilinen yerleri: aynı adlılar arasında öne geçsin */
const BILINEN = [[/^ege universitesi merkez yerleske$/, 12.5, 'Ege Üniversitesi', 'Ege Üniversitesi, Bornova Kampüsü'], [/^ege universitesi$/, 4, 'Ege Üniversitesi Menemen', 'Ege Üniversitesi, Menemen arazisi'], [/^izmir sehirlerarasi otobus terminali$/, 12, 'İzmir Otogarı', 'İzmir Otogarı, Şehirlerarası Otobüs Terminali'], [/^adnan menderes havalimani$/, 12], [/^izmir adalet sarayi$/, 10, 'İzmir Adliyesi', 'İzmir Adliyesi, Adalet Sarayı'], [/^izmir saat kulesi$/, 9, 'Saat Kulesi'], [/^kemeralti$/, 9], [/^kulturpark$/, 8.5], [/^konak meydani$/, 8.5], [/^asansor$/, 8], [/^kadifekale$/, 8], [/^inciralti kent ormani$/, 7.5], [/^fuar izmir$/, 8], [/^izmir dogal yasam parki$/, 8.5], [/^kizlaragasi hani$/, 7.5], [/^efes$/, 8.5, 'Efes', 'Efes Antik Kenti'], [/^sirince$/, 7.5], [/^izmir il goc idaresi mudurlugu$|^il goc idaresi mudurlugu$/, 8], [/^alsancak gar$/, 8], [/^basmane gari?$/, 8]];

/* ---------- Süz, birleştir ---------- */
const GENEL = /^(park|cami|okul|muhtarlik|poliklinik|otopark|market|bufe|kafe|cafe|restoran|depo|garaj|ofis|bina|a blok|b blok|c blok|d blok|e blok|[a-z] blok|blok|sosyal tesis(ler)?i?|cocuk parki|cocuk bahcesi|spor sahasi|hali saha|basketbol sahasi|futbol sahasi|yuzme havuzu|havuz|fabrika|atolye|yemekhane|kantin|wc|tuvalet|trafo|lojman(lar)?i?|yurt|kres|anaokulu|ilkokul|ortaokul|lise)$/;
let Y = [], at = {}; const say = k => (at[k] = (at[k] || 0) + 1);
for (const q of HAM) {
  const t = q.t, ad = duzelt(t['name:tr'] || t.name || ''); if (ad.length < 3 || ad.length > 90) { say('ad'); continue; } const s = sade(ad); if (!s || GENEL.test(s) || /^\d+$/.test(s)) { say('genel ad'); continue; }
  const T = tur(t, ad); if (!T) { say('tür'); continue; } const [x, y] = xy(q.e, q.b), C = A.cevre(x, y, 2500).sort((a, b) => a[1] - b[1]); if (!C.length) { say('durak uzak'); continue; } if (T === 'Mevki') { say('mevki'); continue; }
  let r = 0; if (q.k) { const [e0, b0, e1, b1] = q.k, [x0, y0] = xy(e0, b0), [x1, y1] = xy(e1, b1); r = Math.min(600, Math.round(Math.min(x1 - x0, y1 - y0) / 2)); }
  let w = TUR[NO[T]][2] + (t.wikidata ? 0.8 : 0) + (t.emergency === 'yes' ? 0.6 : 0) + Math.min(0.8, r / 300); if (T === 'Sağlık merkezi' && /kilo|guzellik|sac |hair|estetik/.test(s)) w -= 1.5; if (/yuksekokul|enstitu/.test(s) && T === 'Üniversite') w -= 1;
  const bil = BILINEN.find(([re]) => re.test(s)); if (bil) w = bil[1];
  const ek = [...new Set(['name', 'alt_name', 'short_name', 'old_name', 'official_name', 'loc_name'].flatMap(k => (t[k] || '').split(';')).map(z => z.trim()).filter(z => z && sade(z) !== s))]; for (const [re, z] of ES) if (z && re.test(s)) ek.push(z);
  if (bil?.[3] && !ek.includes(ad)) ek.push(ad); Y.push({ ad: bil?.[3] || ad, s, T, kisa: bil?.[2], e: q.e, b: q.b, x, y, r, w, ek, u: C[0][1], yakin: C.find(([i]) => i < A.durakSay)?.[0] ?? C[0][0], poi: q.i });
}
// Aynı yer hem nokta hem alan olarak çizilmiş olabilir: aynı adlılar (ya da biri öbürünün içinde geçenler) yakınsa tek kalır
Y.sort((a, b) => b.w - a.w || b.r - a.r); const K = new Map(), O = [];
for (const y of Y) { const k = y.s.replace(/\b(izmir|ozel|avm|mahallesi|mah|koyu)\b/g, '').replace(/\s+/g, ' ').trim() || y.s, L = K.get(k) || []; const es = L.find(z => Math.hypot(z.x - y.x, z.y - y.y) < 900 + z.r + y.r); if (es) { say('aynı yer'); for (const z of y.ek) if (!es.ek.includes(z)) es.ek.push(z); if (y.s !== es.s) es.ek.push(y.ad); continue; } L.push(y); K.set(k, L); O.push(y); }
const TEK = /^(adliye|adalet sarayi|otogar|belediye|hastane|devlet hastanesi|saglik ocagi|toplum sagligi merkezi|(kapali |acik )?(halk )?pazar ?yeri|kutuphane|halk kutuphanesi|mezarlik|sehir mezarligi|sanayi sitesi|kucuk sanayi sitesi|jandarma|itfaiye|ptt|nufus mudurlugu|tapu mudurlugu|tapu ve mal mudurlugu|ilce saglik mudurlugu|ilce milli egitim mudurlugu|kaymakamlik|emniyet mudurlugu|ilce emniyet mudurlugu|polis merkezi|karakol|stadyum|sehir stadi|kapali spor salonu|spor salonu|kultur merkezi|carsi|sahil|plaj|halk plaji|kale|muze|agiz ve dis sagligi merkezi|agiz ve dis sagligi hastanesi|cumhuriyet meydani|ataturk parki|cumhuriyet parki)$/;
for (const y of O) if (TEK.test(y.s)) y.ad = `${y.ad}, ${A.ilce(y.yakin)}`;
O.sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
const ILCE = A.ham.ilce.ad, il = O.map(y => ILCE.indexOf(A.ilce(y.yakin))), KAY = [...new Set(O.map(y => y.T))];
// Kapanan ya da taşınan, hâlâ aranan yerler. sozler: hepsi aramada geçerse yazı gösterilir; kaynak: haber ya da resmî duyuru
const NOT = [
  { soz: ['bozyaka', 'hast'], yazi: 'Bozyaka Eğitim ve Araştırma Hastanesi Aralık 2025’te kapandı, yerine yenisi yapılıyor.' },      // resmigazete.gov.tr 20260220-3-7 yıkım ihalesi, yenibakishaber.com
  { soz: ['bozyaka', 'egitim'], yazi: 'Bozyaka Eğitim ve Araştırma Hastanesi Aralık 2025’te kapandı, yerine yenisi yapılıyor.' },
  { soz: ['karsiyaka', 'devlet'], yazi: 'Karşıyaka Devlet Hastanesi 2016’da Çiğli Eğitim ve Araştırma Hastanesi’ne taşındı.' },      // medikalakademi.com.tr
];
const cik = { kaynak: 'OpenStreetMap katkıcıları, ODbL', not: NOT, tur: TUR.map(([a, s]) => [a, s]), ad: O.map(y => y.ad), t: O.map(y => NO[y.T]), e: O.map(y => Math.round(y.e * 1e4)), b: O.map(y => Math.round(y.b * 1e4)), r: O.map(y => Math.round(y.r / 10)), w: O.map(y => Math.round(y.w * 10)), il, kisa: Object.fromEntries(O.map((y, i) => [i, y.kisa || kisalt(y.ad)]).filter(([i, z]) => z !== O[i].ad)), ek: Object.fromEntries(O.map((y, i) => [i, [...new Set(y.ek)].join(' ; ').slice(0, 160)]).filter(([, z]) => z)) };
fs.writeFileSync('uygulama/yer.json', JSON.stringify(cik)); console.log('yer', O.length, 'boyut', fs.statSync('uygulama/yer.json').size, 'atılan', at); const S = {}; for (const y of O) S[y.T] = (S[y.T] || 0) + 1; console.log(S);
