// Yolculuk ekranı: nereden, nereye, kaçta. Cevap tek cümle: "12.25’te çık". Altında kapından kalkışlar, yolun şeridi ve ücret.
import { $, el, svg, TEL, yazi, bellek, ek, ekli, saatEk, dakika, tl, tarihYaz, UNDE, SI } from './ortak.js';
import { saatYaz, zaman, xy } from './hesap.js';
import { tarifeGun, tatilMi } from './ag.js';
import { ucretYol } from './plan.js';
import { ledCiz, ledKapi } from './led.js';
import { yerSec } from './sec.js';

let O, S = [], sec = null, son = '', hesapNo = 0, hesapT = 0, hesapHat = new Set(), donusT = null, eskiHal = '';
const GUNSN = 86400e3;
const K = { nereden: null, nereye: null, mod: 'cik', saat: 840, gun: 0, ...(bellek.oku().yolculuk || {}) };
const sakla = () => bellek.yaz({ yolculuk: K });

/* ---------- Zaman ---------- */
/** Seçilen güne ait başlangıç: {tar, bas: o günün 00.00'ı (ms), simdi: o güne göre şu an (saniye)} */
function gun(t = Date.now()) { const z = zaman(t), simdi = z.dk * 60, bas = t - simdi * 1000, g = K.mod === 'cik' ? 0 : gunSira(simdi); const b = bas + g * GUNSN; O.A?.gunKoy(b + 12 * 3600e3); return { bas: b, g, simdi: (t - b) / 1000, tar: tarifeGun(b + 12 * 3600e3), tatil: tatilMi(b + 12 * 3600e3) }; }
/** Saat bugün geçtiyse yarın demektir */
function gunSira(simdi) { return K.gun || (hedefSn() < simdi + 120 ? 1 : 0); }
const hedefSn = () => (K.saat < 180 ? K.saat + 1440 : K.saat) * 60;
const st = sn => saatYaz(sn / 60);

/* ---------- Yerler ---------- */
/** Kayıttaki yeri planlayıcının anlayacağı hâle getirir */
export function yerAc(y) {
  if (!y) return null; if (y.tur === 'konum') { const [x, z] = xy(y.e, y.b); return { ad: y.ad, x, y: z, r: y.r || 0, ek: 0, konum: true }; }
  const A = O.A, d = (y.kod || []).map(k => (typeof k === 'number' ? A.sira.get(k) : A.ist[k])).filter(i => i !== undefined); return d.length ? { ad: y.ad, dugum: d, ek: y.ek || 0 } : null;
}
const kayitliAd = y => (y ? y.ad : '');
/** "Ev" ve "İş" gibi adlar cümlede küçük ve kesmesiz: evden, işe */
const OZEL = { Ev: 'ev', İş: 'iş', Okul: 'okul', 'Bulunduğum yer': 'buradan' };
export function adEk(y, tur) { if (!y) return ''; if (y.ad === 'Bulunduğum yer') return tur === 'den' ? 'buradan' : tur === 'e' ? 'buraya' : 'burada'; const k = OZEL[y.ad]; return k ? k + ek(k, tur) : ekli(y.ad, tur); }

/** Durak adı türüyle ve ekiyle: Kubilay durağından, Menemen istasyonunda, Çiğli Bölge Hastanesi tramvay durağında, Konak iskelesinden */
const TURYER = ['durağı', 'istasyonu', 'istasyonu', 'tramvay durağı', 'iskelesi'];
export function durakAd(i, tur) { const A = O.A, s = `${A.tur[i] === 4 ? A.ad[i].replace(/ ?iskele(si)?$/i, '') : A.ad[i]} ${TURYER[A.tur[i]]}`; return s + ek(s, tur); }

/* ---------- Kurulum ---------- */
export function yolculukKur(ortam) {
  O = ortam; const k = $('#yol');
  k.replaceChildren(
    el('section', { class: 'sinyal', id: 'y-sinyal', 'data-hal': 'bos' },
      el('div', { class: 'istek' }, el('div', { class: 'istek-yer' }, el('button', { type: 'button', id: 'y-nereden', class: 'cumle-dugme', onclick: () => yer('nereden') }), el('button', { type: 'button', id: 'y-nereye', class: 'cumle-dugme', onclick: () => yer('nereye') }), el('button', { type: 'button', id: 'y-ne', class: 'cumle-dugme', onclick: () => saatAc() })), el('button', { type: 'button', id: 'y-don', class: 'don', 'aria-label': 'Dönüş yolculuğu', onclick: don }, svg('<path d="M7 4 3 8l4 4M3 8h13a5 5 0 0 1 0 10H8"/>'))),
      el('div', { class: 'cevap', 'aria-live': 'polite' }, el('h1', { id: 'y-karar', class: 'karar' }), el('p', { id: 'y-cumle', class: 'cumle' })),
      el('div', { id: 'y-kapi', hidden: true }, el('div', { class: 'kapi-ust' }, el('span', { id: 'y-kapi-ad' }), el('span', {}, 'Varış')), el('div', { id: 'y-pano', class: 'pano' }))),
    el('div', { class: 'govde', id: 'y-govde' }, el('a', { id: 'yeni', class: 'serit-kart', hidden: true }),
      el('div', { id: 'y-ilk', class: 'ilk', hidden: true }),
      el('div', { id: 'y-var' },
        el('div', { id: 'y-haber', hidden: true }, el('button', { type: 'button', class: 'dugme', id: 'y-haber-dugme' }), el('p', { class: 'soluk', id: 'y-haber-yazi', role: 'status' })),
        el('ol', { id: 'y-serit', class: 'yol-serit' }),
        el('div', { class: 'iki-dugme' }, el('button', { type: 'button', class: 'dugme ikinci', id: 'y-harita', onclick: () => O.haritadaGoster(S[sec], yerAc(K.nereden), yerAc(K.nereye)) }, 'Haritada gör'), el('button', { type: 'button', class: 'dugme ikinci', id: 'y-paylas', onclick: paylas }, 'Varışı paylaş')),
        el('p', { class: 'y-ek' }, el('button', { type: 'button', class: 'yazi-dugme', id: 'y-tarif', onclick: tarifGonder }, 'Yol tarifini gönder'), el('button', { type: 'button', class: 'yazi-dugme', id: 'y-gelen', onclick: () => O.yerGoster(K.nereye) }, 'Buraya başka ne geliyor?')),
        el('section', { class: 'kart', id: 'y-kart' }, el('div', { class: 'kart-ust' }, el('h2', {}, 'Kartında olsun'), el('select', { id: 'y-kart-tur', 'aria-label': 'Kartının türü' })), el('div', { class: 'kart-iki' }, el('p', {}, el('b', { id: 'y-kartta' }), el('span', {}, 'İlk binişte en az')), el('p', {}, el('b', { id: 'y-tutar' }), el('span', {}, 'Yolculuğun tutarı'))), el('p', { id: 'y-kart-not', class: 'kart-not' }), el('p', { id: 'y-kart-tarih', class: 'kart-tarih' })),
        el('p', { id: 'y-son', class: 'son-cikis', hidden: true }),
        el('div', { class: 'yuruyus' }, el('div', {}, el('strong', {}, 'En çok ne kadar yürürsün'), el('span', {}, 'Evden durağa, duraktan gideceğin yere')), el('div', { class: 'adim' }, el('button', { type: 'button', 'aria-label': 'Daha az yürü', onclick: () => yuruAyar(-4) }, '−'), el('output', { id: 'y-yuru' }), el('button', { type: 'button', 'aria-label': 'Daha çok yürü', onclick: () => yuruAyar(4) }, '+'))),
        el('p', { id: 'y-dipnot', class: 'dipnot' })), el('a', { id: 'indir', class: 'serit-kart', href: 'indir/yetisir-miyim.apk', hidden: true }, el('strong', {}, 'Android uygulamasını indir'), el('span', {}, 'Ekran kapalıyken otobüsünü izler. Çıkma vaktinde ve ineceğin durağa yaklaşınca titrer.')), el('p', { class: 'baglar' }, el('a', { href: '#kayit', 'data-sayfa': 'kayit' }, 'Tahminler nasıl yapılıyor?'))));
  const U = O.V.ucret; $('#y-kart-tur').replaceChildren(...U.kart.map((a, i) => el('option', { value: i, selected: i === O.D.kart }, a))); $('#y-kart-tur').onchange = e => { O.D.kart = +e.target.value; O.sakla(); ciz(); };
  O.P.ayar({ enCok: K.yuru || YURU, vapurCok: K.yuru ? 0 : 18, hiz: 1.25, ozel: K.ozel || {} });
}
function yuruAyar(f) { K.yuru = Math.max(4, Math.min(28, (K.yuru || YURU) + f)); sakla(); O.P.ayar({ enCok: K.yuru, vapurCok: 0 }); hesapla(true); }
function don() { [K.nereden, K.nereye] = [K.nereye, K.nereden]; K.mod = 'cik'; sakla(); hesapla(true); }

/* ---------- Seçimler ---------- */
async function yer(hangi) {
  const y = await yerSec(O, { hangi, simdi: K[hangi], obur: K[hangi === 'nereden' ? 'nereye' : 'nereden'], baslik: hangi === 'nereden' ? 'Nereden?' : 'Nereye?' }); if (!y) { O.git('yol', false); return; } K[hangi] = y; sakla();
  // İlk kullanışta öbür ucu da hemen sor
  if (hangi === 'nereye' && !K.nereden) return yer('nereden'); O.git('yol', false); hesapla(true);
}
/** Belli bir saatte orada olmak için plan: Sefere yetiş ekranından. dk: günün dakikası, g: kaç gün sonra */
export function planla(a, b, dk, g = 0) { K.nereden = a; K.nereye = b; K.mod = 'var'; K.saat = ((Math.floor(dk) % 1440) + 1440) % 1440; K.gun = g; K.gunT = g ? new Date(Date.now() + g * GUNSN + 3 * 3600e3).toISOString().slice(0, 10) : null; sakla(); O.git('yol'); hesapla(true); }
export async function yolaCik(hangi, y) { K[hangi] = y; sakla(); O.git('yol'); hesapla(true); }
function saatAc() {
  const s = $('#y-ne'), t = zaman().dk, varsay = K.mod === 'var' ? K.saat : Math.ceil((t + 60) / 15) * 15 % 1440, g = [0, 1, 2, 3, 4, 5, 6].map(i => { const d = new Date(Date.now() + i * GUNSN); return [i, i === 0 ? 'Bugün' : i === 1 ? 'Yarın' : d.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' })]; });
  let k = $('#saat-kutu'); if (k) { k.remove(); return; }
  const inp = el('input', { type: 'time', value: `${String(Math.floor(varsay / 60)).padStart(2, '0')}:${String(varsay % 60).padStart(2, '0')}`, 'aria-label': 'Kaçta orada olacaksın' }), gs = el('select', { 'aria-label': 'Gün' }, g.map(([i, a]) => el('option', { value: i, selected: i === (K.gun || 0) }, a)));
  const uygula = () => { const [h, m] = inp.value.split(':').map(Number); if (!Number.isFinite(h)) return; K.mod = 'var'; K.saat = h * 60 + m; K.gun = +gs.value; K.gunT = K.gun ? new Date(Date.now() + K.gun * GUNSN + 3 * 3600e3).toISOString().slice(0, 10) : null; sakla(); k.remove(); hesapla(true); };
  k = el('div', { id: 'saat-kutu', class: 'saat-kutu' }, el('button', { type: 'button', class: 'secenek', 'aria-pressed': K.mod === 'cik', onclick: () => { K.mod = 'cik'; K.gun = 0; sakla(); k.remove(); hesapla(true); } }, 'Şimdi çıkıyorum'), el('div', { class: 'saat-satir' }, el('span', {}, 'Şu saatte orada olayım'), el('div', {}, inp, gs)), el('button', { type: 'button', class: 'dugme', onclick: uygula }, 'Tamam'));
  s.closest('.istek').after(k); inp.focus({ preventScroll: true });
}

/* ---------- Hesap ---------- */
const nefes = () => new Promise(r => setTimeout(r, 0));
/** Canlı otobüsleri planlayıcının diline çevirir */
export function canliKoy(G) {
  const M = new Map(), A = O.A, km = (A.model.kalkis || [0.6, 1.2, 2.3])[1] * 60; if (G.g === 0) for (const [hat, t] of Object.entries(O.C.okundu)) {
    if (!O.C.gecerli(t, 150e3)) continue; const eski = Date.now() - t > 150e3; for (const y in A.hatlar[hat]?.yon || {}) {
      const p = A.hatlar[hat].yon[y], d = A.desen[p], oto = O.C.hattaki(+hat, +y).filter(o => o.s > (A.basla?.(d.k) || 150) && Date.now() - o.t < 600e3).map(o => { const a = A.sure(d.k, o.s), r = A.pay(d.k, Math.max(20, a)), T = (o.t - G.bas) / 1000; return { K: T - A.carpan(d.k, T, G.tar, false, a) * (km + a * Math.exp(r[1])), s: o.s, t: T, id: o.id, yok: o.yok }; });
      M.set(p, { tar: G.tar, eski, t: (t - G.bas) / 1000, oto, bekleyen: O.C.ilkDurakta(A, p) || 0, sayi: (O.C.ham[hat] || []).length });
    }
  }
  O.P.baskaGun = !!G.g; O.P.canliKoy(M, G.simdi);
}
export async function hesapla(sifirla = false) {
  const no = ++hesapNo; if (!O.A) { ciz(); return; } if (sifirla) { S = []; sec = null; donusT = null; son = ''; $('#saat-kutu')?.remove(); ciz(); } const a = yerAc(K.nereden), b = yerAc(K.nereye); if (!a || !b) { S = []; ciz(); return; }
  if (K.mod === 'var' && K.gunT) { const f = Math.round((Date.parse(K.gunT + 'T00:00:00+03:00') - gunBasi()) / GUNSN); K.gun = Math.max(0, f); if (!K.gun) K.gunT = null; }
  const G = gun(); canliKoy(G); hesapT = Date.now(); hesapHat = new Set(Object.keys(O.C.okundu)); const onceki = sec !== null && S[sec] ? S[sec].cik : null, elle = son === 'elle'; let L = [];
  O.P.baskaGun = !!G.g; const it = K.mod === 'cik' ? O.P.cikisAdim(a, b, G.simdi, G.tar) : O.P.varisAdim(a, b, hedefSn(), G.tar, { enErken: G.simdi - 45 });
  for (;;) { const r = it.next(); if (r.done) break; L = r.value; if (no !== hesapNo) return; if (sifirla || !S.length) { S = L; secim(onceki, elle); ciz(); } await nefes(); if (no !== hesapNo) return; }
  if (!L.length && K.mod === 'var') { L = O.P.cikis(a, b, G.simdi, G.tar, 3); L.gec = true; }
  S = L; secim(onceki, elle); S.yuru = O.P.yalnizYuru(a, b); if (donusT === null) { const d = O.P.sonCikis(b, a, G.tar); donusT = d ? d.cik : 0; } if (!G.g) for (const y of S) for (const b of y.bacak) if (b.tip === 'vapur') O.vapur?.sor(b.binN); ciz(); O.C.bir = true;
}
const gunBasi = () => { const t = Date.now(); return t - zaman(t).dk * 60e3; };
/** Kişi bir satır seçtiyse, yeniden hesaplanınca ona en yakın kalkışta kal */
function secim(onceki, elle) { if (!S.length) { sec = null; return; } const ana = Math.max(0, S.findIndex(y => y.ana)); sec = ana; if (elle && onceki !== null) { let en = 0; S.forEach((y, i) => { if (Math.abs(y.cik - onceki) < Math.abs(S[en].cik - onceki)) en = i; }); if (Math.abs(S[en].cik - onceki) < 600) sec = en; } }
/** Şu an izlenmesi gereken hatlar: bir saat içinde binilecek otobüsler */
export function izlenecek() { const y = S[sec]; if (!y || !O.A) return []; const G = gun(); if (G.g) return []; return [...new Set(y.bacak.filter(b => b.tip === 'otobus' && b.kalk - G.simdi < 4200 && b.var > G.simdi).map(b => b.hat))].slice(0, 3); }
export const plan = () => (S[sec] ? { y: S[sec], G: gun(), nereden: yerAc(K.nereden), nereye: yerAc(K.nereye) } : null);
/** Yeni canlı konum geldi ya da vakit geçti: gerekiyorsa yeniden hesapla */
/** Bir hattın canlı verisi ilk kez gelince hemen, sonra yarım dakikada bir yeniden hesaplanır */
/** Tablette yandaki haritaya seçili yolculuğu çizer */
export function genisCiz() { if (S[sec]) O.genisPlan(S[sec], yerAc(K.nereden), yerAc(K.nereye)); }
let canliSira = 0;
export function canliGeldi() {
  if (document.body.dataset.ekran !== 'yol' || $('#saat-kutu')) return; const g = Date.now() - hesapT, yeni = Object.keys(O.C.okundu).some(h => !hesapHat.has(h));
  if (g > 24e3 || (yeni && g > 900)) hesapla(); else if (yeni && !canliSira) canliSira = setTimeout(() => { canliSira = 0; canliGeldi(); }, 950 - g);
}

/* ---------- Çizim ---------- */
const kisaAd = b => (b.tip === 'otobus' ? String(b.hat) : { izban: 'İZBAN', metro: 'METRO', tramvay: 'TRAM', vapur: 'VAPUR' }[b.tip]);
/** Kişi değiştirmedikçe durağa en çok bu kadar yürütülür (dakika). İskele için daha uzak: vapurCok */
export const YURU = 12;
const KISA = [['TRAM', 'T'], ['METRO', 'M'], ['İZBAN', 'İZB'], ['VAPUR', 'VAP']], olc = t => [...t].reduce((n, h) => n + (h === ' ' ? 4 : h === 'İ' || h === 'I' ? 4 : 6), 0);
/** Tabelanın ortası: önce tam adlar, sığmazsa kısaltma, yine sığmazsa artı */
const panoYol = y => { let P = y.bacak.map(kisaAd), s = P.join(' '); for (const [u, k] of KISA) { if (olc(s) <= 54) return s; P = P.map(a => (a === u ? k : a)); s = P.join(' '); } while (olc(s) > 54 && P.length > 1) { P.pop(); s = P.join(' ') + '+'; } return s; };
const halAd = p => (p >= 0.88 ? 'yesil' : p >= 0.4 ? 'sari' : 'kirmizi');
export function ciz() {
  if (!O || document.body.dataset.ekran !== 'yol') return; const a = K.nereden, b = K.nereye, G = gun(), y = S[sec], hazir = !!O.A;
  yazi($('#y-nereden'), a ? buyuk(adEk(a, 'den')) : 'Nereden?'); yazi($('#y-nereye'), b ? adEk(b, 'e') : 'nereye?'); yazi($('#y-ne'), K.mod === 'cik' ? 'şimdi' : `${gunAd(G)}${saatEk(saatYaz(K.saat))} orada`); $('#y-don').hidden = !(a && b);
  const ilk = !(a && b); $('#yol').dataset.ilk = ilk ? 1 : 0; $('#y-ilk').hidden = !ilk; $('#y-var').hidden = ilk || !y; $('#y-kapi').hidden = ilk || !S.length; if (ilk) ilkEkran();
  const [h, c, hal] = karar(y, G, ilk, hazir), D = $('#y-sinyal'); if (D.dataset.hal !== hal) D.dataset.hal = hal; if ($('#y-karar').textContent !== h) { $('#y-karar').textContent = h; O.oturt($('#y-karar')); } yazi($('#y-cumle'), c); if (eskiHal !== hal) { eskiHal = hal; O.cubuk(); }
  if (ilk || !y) return; pano(G); serit(y, G); kart(y); haber(y, G);
  $('#y-son').hidden = !donusT || G.g > 0 && K.mod === 'cik'; if (donusT) yazi($('#y-son'), `Dönüş için son çıkış ${st(donusT)}. Ondan sonra ${adEk(b, 'den')} ${adEk(a, 'e')} toplu taşıma kalmıyor.`);
  yazi($('#y-yuru'), `${K.yuru || YURU} dk`); const r = y.bacak.some(q => q.tip === 'otobus' && !O.A.model.tablo?.[`${q.hat}-${q.yon}`] && !(O.A.model.kayitli?.[`${q.hat}-${q.yon}`] >= 6));
  const tra = G.g || !O.A.anlik ? 0 : y.bacak.filter(q => q.tip === 'otobus').map(q => O.A.anlikKat(`${q.hat}-${q.yon}`, G.simdi) - 1).sort((p, q) => Math.abs(q) - Math.abs(p))[0] || 0;
  yazi($('#y-dipnot'), `${Math.abs(tra) >= 0.06 ? `Yollar şu an olağandan yüzde ${Math.round(Math.abs(tra) * 100)} ${tra > 0 ? 'yavaş, süreyi uzattım' : 'açık, süreyi kısalttım'}. ` : ''}Kalkış saatleri tarifeden, yol süresi kendi modelimizden. Otobüs yola çıkınca canlı yeri kullanılır.${r ? ' Bu yolculuktaki bir hattı henüz az kaydettik, tahmin birkaç dakika oynayabilir.' : ''}${G.tatil ? ' Bugün resmî tatil, pazar tarifesine baktım.' : ''}${y.bacak.some(q => q.tip === 'vapur') && G.g ? ' Fırtınada vapur seferleri iptal olabilir, o gün yeniden bak.' : ''} Veri: İzmir Büyükşehir Belediyesi Açık Veri Portalı. Yer adları: © OpenStreetMap katkıcıları.`);
}
export const buyuk = s => s[0].toLocaleUpperCase('tr') + s.slice(1);
const gunAd = G => (G.g === 0 ? '' : G.g === 1 ? 'yarın ' : new Date(G.bas + 12 * 3600e3).toLocaleDateString('tr-TR', { weekday: 'long' }).toLocaleLowerCase('tr') + ' ');
function karar(y, G, ilk, hazir) {
  if (ilk) return ['Nereye?', K.nereden || K.nereye ? '' : 'Gideceğin yerin adını yaz. Hangi otobüse, hangi metroya bineceğini ve ne zaman çıkacağını söyleyelim.', 'bos'];
  if (!hazir || hesapT === 0) return ['Bakıyorum', 'Yollar hesaplanıyor.', 'bos'];
  if (!y) return S.yuru ? ['Yürü', `Araca binmeye değmez, ${dakika(S.yuru / 60)} yürüyüş.`, 'yesil'] : hesapNo && Date.now() - hesapT < 1500 ? ['Bakıyorum', 'Yollar hesaplanıyor.', 'bos'] : ['Yol yok', 'Bu saatte oraya giden toplu taşıma bulamadım. Daha çok yürümeyi göze alırsan ya da saati değiştirirsen yeniden bakarım.', 'kirmizi'];
  const d = (y.cik - G.simdi) / 60, ilkB = y.bacak[0], bin = O.A.adi(ilkB.binN), arac = G.g === 1 && /^(metro|vapur)$/.test(ilkB.tip) ? ilkB.tip : ilkB.hatAd;
  const bas = d > 60 ? `${saatEk(st(y.cik))} çık` : d >= 1.5 ? `${Math.floor(d)} dk sonra çık` : 'Şimdi çık', kal = K.mod === 'var' ? (hedefSn() - y.var) / 60 : null;
  let c = G.g === 1 ? 'Yarın ' : ''; c += ilkB.siklik ? `${arac} ${String(Math.round(ilkB.siklik * 10) / 10).replace('.', ',')} dakikada bir geliyor. ` : `${arac} ${saatEk(st(ilkB.kalk))} ${durakAd(ilkB.binN, 'de')}. `; if (d <= 60 && d >= 1.5) c = `Yani ${saatEk(st(y.cik))}. ` + c;
  c += `${buyuk(saatEk(st(y.var)))} ${adEk(K.nereye, 'de')}sin`.replace(/([aıou])sin$/, '$1sın'); let hal = halAd(y.p);
  if (kal !== null) { if (S.gec || kal < -1) { hal = 'kirmizi'; return ['Yetişemezsin', `Şimdi çıksan bile ${saatEk(st(y.var))} oradasın, ${dakika(-kal)} geç.`, hal]; } c += kal >= 1 ? `, ${dakika(kal)} erken.` : ', tam vaktinde.'; } else c += '.';
  if (ilkB.bekliyor === false) c += ' İlk durakta otobüs görünmüyor, sefer gecikebilir ya da gelmeyebilir.';
  const zayif = y.bacak.filter(b => !b.siklik && b.ih < 0.88)[0]; if (hal === 'sari') c += ` Böyle 10 seferin ${UNDE[Math.max(1, Math.min(9, Math.round(y.p * 10)))]} ${K.mod === 'var' ? 'yetişilir' : 'bu saatte varılır'}.`; else if (zayif && zayif.sonraki && K.mod === 'var') c += ` ${zayif.tip === 'izban' ? 'Treni' : zayif.tip === 'otobus' ? zayif.hat + ' numarayı' : 'Aracı'} kaçırsan da sonrakiyle yetişirsin.`;
  return [bas, c, hal];
}
/** Kapından kalkışlar: ilk sütun evden çıkış, son sütun varış */
let panoIm = '';
function pano(G) {
  const k = $('#y-pano'), en = k.parentNode.clientWidth - 28, im = S.map(y => `${st(y.cik)}${panoYol(y)}${st(y.var)}${halAd(y.p)}`).join() + sec + en; yazi($('#y-kapi-ad'), K.nereden.ad === 'Ev' ? 'Kapından kalkışlar' : 'Çıkış'); if (im === panoIm || en < 100) return; panoIm = im;
  k.replaceChildren(...S.map((y, i) => { const c = el('canvas'); ledKapi(c, { cik: st(y.cik), yol: panoYol(y), var: st(y.var), hal: halAd(y.p) }, en); return el('button', { type: 'button', class: i === sec ? 'secili' : '', 'aria-pressed': i === sec, 'aria-label': `${st(y.cik)} çıkış, ${y.bacak.map(b => (b.tip === 'otobus' ? b.hat : b.tip)).join(', ')}, ${st(y.var)} varış, yetişme ihtimali yüzde ${Math.round(y.p * 100)}`, onclick: () => { sec = i; son = 'elle'; ciz(); O.C.bir = true; } }, c); }));
}
const DURAK = b => (b.tip === 'otobus' ? 'durak' : 'istasyon');
/** Aynı adlı durak yolun iki yanında da olur; tabelasındaki numara doğru kaldırımı gösterir */
const durakNo = b => (b.tip === 'otobus' ? `Durak no ${O.A.kod[b.binN]}.` : '');
const OZEL_YER = new Set(['Ev', 'İş', 'Okul']);
/** Yürüme yolunu telefonun harita uygulamasında açar: durağa ya da duraktan gidilecek yere */
function yolBag(i, y = null) { const n = q => q.toFixed(5), d = `${n(O.A.E[i])},${n(O.A.B[i])}`; return el('a', { class: 'yol-bag', target: '_blank', rel: 'noopener', href: `https://www.google.com/maps/dir/?api=1&travelmode=walking&${y ? `origin=${d}&destination=${n(y.e)},${n(y.b)}` : `destination=${d}`}` }, 'Yürüme yolunu aç'); }
let seritIm = '';
function serit(y, G) {
  const A = O.A, L = [], dug = (sn, ad, alt, tur = '') => L.push(el('li', { class: `dugum ${tur}` }, el('span', { class: 'saat' }, sn === null ? '' : st(sn)), el('i'), el('div', {}, el('strong', {}, ad), alt ? el('span', {}, alt) : null))), par = (tur, ...ic) => L.push(el('li', { class: `parca ${tur}` }, el('span', { class: 'saat' }), el('i', { html: '' }), el('div', {}, ...ic)));
  const im = [y.cik, sec, O.A.gunAd, ...y.bacak.map(b => (b.tip === 'vapur' ? O.vapur?.bakildi(b.binN) : 0)), ...y.bacak.flatMap(b => [Math.round(b.kalk / 60), Math.round(b.var / 60), b.canli?.id, b.canli && Math.round(b.canli.s / 60), b.bekliyor, Math.round(b.ih * 20)]), Math.floor(G.simdi / 30), O.C.kesik].join(); if (im === seritIm) return; seritIm = im;
  dug(y.cik, `${buyuk(adEk(K.nereden, 'den'))} çık`, null, 'uc');
  y.bacak.forEach((b, i) => {
    const yu = Math.round(b.yuru / 60), onc = y.bacak[i - 1], bin = A.adi(b.binN), inn = A.adi(b.inN);
    if (i === 0) { par('yuru', b.yuru > 45 ? `${dakika(b.yuru / 60)} yürü` : 'Durak yanında', b.yuru > 90 && K.nereden.tur === 'konum' && !OZEL_YER.has(K.nereden.ad) ? yolBag(b.binN) : null); dug(b.siklik ? null : b.kalk, bin, [durakNo(b), b.siklik ? '' : b.tip === 'otobus' && b.kalk - b.erken > 60 ? `Erken gelebilir, ${saatEk(st(b.erken))} durakta ol.` : ''].filter(Boolean).join(' '), b.tip); }
    else {
      const bek = (b.kalk - onc.var - b.yuru) / 60, hal = halAd(b.ih), ayni = onc.inN === b.binN || A.ad[onc.inN] === A.ad[b.binN] && b.yuru < 90;
      dug(onc.var, `${ekli(A.adi(onc.inN), 'de')} in`, null, 'inis');
      par('yuru', el('p', {}, ayni ? 'Aynı yerden bineceksin' : `${dakika(b.yuru / 60)} yürü`), b.siklik ? el('p', { class: 'soluk' }, 'Kaçırma derdi yok, sık geliyor') : el('p', { class: 'yetis' }, el('span', { class: 'lamba', 'data-hal': hal }), el('b', {}, { yesil: 'Yetişirsin', sari: 'Ucu ucuna', kirmizi: 'Zor' }[hal]), ` ${bek >= 1 ? `${dakika(bek)} payın var` : 'payın yok'}`), b.ih < 0.97 && b.sonraki ? el('p', { class: 'soluk' }, `Kaçarsa sonraki ${st(b.sonraki.kalk)}`) : null);
      dug(b.siklik ? null : b.kalk, bin, durakNo(b), b.tip);
    }
    const ad = b.tip === 'otobus' ? el('canvas', { class: 'no', 'data-no': b.hat }) : el('span', { class: `ray-ad ${b.tip}` }, b.hatAd);
    par(b.tip, el('p', { class: 'arac' }, ad, el('span', {}, b.yonAd)), canliYazi(b, G), b.tip === 'vapur' ? vapurYazi(b, G) : null, el('p', { class: 'soluk' }, `${b.tip === 'vapur' ? '' : `${b.durakSay} ${DURAK(b)}, `}${dakika((b.var - b.kalk) / 60)}${b.siklik ? `, ${String(Math.round(b.siklik * 10) / 10).replace('.', ',')} dakikada bir` : b.sonraki && i === 0 ? `. Sonraki ${st(b.sonraki.kalk)}` : ''}`), b.esler?.length ? el('p', { class: 'soluk' }, `${b.esler.join(', ')} de aynı durağa gider`) : null, b.tip === 'otobus' && !b.canli && b.gorulme < 0.85 ? el('p', { class: 'soluk' }, `Bu saatlerde 10 seferin ${SI[Math.round(b.gorulme * 10)]} canlıda görünüyor. Otobüs yola çıkınca buradan göreceksin.`) : null);
  });
  const z = y.bacak[y.bacak.length - 1], gec = y.gec > y.var + 90 ? `Kötü ihtimalle ${saatEk(st(y.gec), 'de')}` : null, inAd = `${ekli(A.adi(z.inN), 'de')} in`; if (y.sonYuru > 45) { dug(z.var, inAd, null, 'inis'); par('yuru', `${dakika(y.sonYuru / 60)} yürü`, K.nereye.tur === 'konum' && !OZEL_YER.has(K.nereye.ad) ? yolBag(z.inN, K.nereye) : null); dug(y.var, buyuk(K.nereye.ad), gec, 'uc son'); } else dug(z.var, inAd, gec, 'uc son');
  O.genisPlan?.(y, yerAc(K.nereden), yerAc(K.nereye)); $('#y-serit').replaceChildren(...L); $('#y-serit').querySelectorAll('canvas.no').forEach(c => ledCiz(c, c.dataset.no, '', String(c.dataset.no).length > 2 ? 50 : 36));
}
/** Vapurun uğradığı iskeleler ve bugün iptal edilen seferler */
function vapurYazi(b, G) {
  const A = O.A, q = A.tren(A.desen[b.p], G.tar)[b.no], L = []; if (q?.ugra?.length) L.push(el('p', { class: 'soluk' }, `${q.ugra.map(u => A.ad[u]).join(' ve ')} iskelesine uğrar`));
  if (!G.g && O.vapur) { const I = O.vapur.iptaller(b.binN, b.inN).filter(i => i.t > G.simdi - 600), t = O.vapur.bakildi(b.binN); if (I.length) L.push(el('p', { class: 'canli iptal' }, `Belediye bugün ${I.slice(0, 4).map(i => st(i.t)).join(', ')} ${I.length > 1 ? 'seferlerini' : 'seferini'} iptal etti`)); else if (t) L.push(el('p', { class: 'canli' }, `İptal bildirilmemiş, ${saatEk(saatYaz(zaman(t).dk))} bakıldı`)); }
  return L;
}
/** Otobüs şimdi nerede */
function canliYazi(b, G) {
  if (b.tip !== 'otobus') return null; const d = (b.kalk - G.simdi) / 60;
  if (b.canli) { const o = O.C.oto.get(b.canli.id), Y = O.A.yol(b.hat, b.yon); if (!o || !Y) return null; const n = Y.neresi(O.tahminiYer(o)), kac = Y.durak.filter(q => q[2] > o.s + 60 && q[2] <= O.A.desen[b.p].S[b.bin] + 60).length; return el('p', { class: 'canli' }, O.C.kesik ? `Belediyenin servisi şu an cevap vermiyor. Son yerine göre otobüs ${n.ad} yakınında olmalı` : `Otobüs şimdi ${n.ad} ${n.var ? 'durağında' : 'yakınında'}${kac > 0 ? `, ${kac} durak geride` : ''}`); }
  if (O.C.kesik) return d < 45 && d > -3 ? el('p', { class: 'canli' }, 'Canlı bilgi şu an gelmiyor, tarifeye bakıyorum') : null;
  if (b.bekliyor !== undefined && O.C.okundu[b.hat]) return el('p', { class: 'canli' }, b.bekliyor ? `Otobüs ilk durakta bekliyor, ${saatEk(st(b.kalkis))} kalkacak` : `İlk durakta otobüs görünmüyor, ${st(b.kalkis)} seferi gecikebilir ya da gelmeyebilir`);
  if (d < 45 && d > -3 && O.C.okundu[b.hat]) return el('p', { class: 'canli' }, b.kalkis > G.simdi - 60 ? `${st(b.kalkis)} seferi, daha yola çıkmadı` : 'Yolda görünmüyor, tarifeye bakıyorum'); return null;
}
function kart(y) {
  const U = O.V.ucret, u = ucretYol(O.A, U, y, O.D.kart || 0), T = (id, x) => { const k = $(id), t = tl(x); if (k.dataset.t !== t) { k.dataset.t = t; k.replaceChildren(t, el('small', {}, 'TL')); } }; T('#y-kartta', u.kartta); T('#y-tutar', u.toplam);
  const N = []; if (u.satir.some(s => s.yari)) N.push('Halk Taşıt saatinde bindiğin araç yarı fiyat.'); if (u.satir.some(s => s.iade)) N.push(`${u.satir.some(s => s.tip === 'izban') ? 'İZBAN turnikesi' : `${u.satir.find(s => s.iade).hat} numara`} en uzak durağın ücretini bloke eder. İnince kartını iade cihazına okut, fazlası geri gelir.`); const a = u.satir.filter(s => s.aktarma).length; if (a) N.push(`${a === 1 ? 'Bir geçişin' : `${a} geçişin`} 90 dakikalık aktarma hakkına giriyor.`); if (u.yaklasik) N.push('Bir hattın durak mesafesini kendimiz ölçtük, tutar birkaç lira oynayabilir.');
  yazi($('#y-kart-not'), N.join(' ')); yazi($('#y-kart-tarih'), `İzmirim Kart tarifesi, ${tarihYaz(U.gecerli)}. Son bakılan gün ${tarihYaz(U.bakildi)}.`);
}
/** Bekleyene tek satır: 13.12 gibi Aliağa İZBAN’da olurum. */
async function paylas() {
  const y = S[sec]; if (!y) return; const ad = b => (/^(metro|vapur)$/.test(b.tip) ? b.tip : b.hatAd);
  const m = `${saatYaz(Math.round(y.var / 60))} gibi ${adEk(K.nereye, 'de')} olurum. ${saatEk(saatYaz(Math.round(y.cik / 60)))} ${adEk(K.nereden, 'den')} çıkıyorum: ${y.bacak.map(ad).join(', sonra ')}.`, b = $('#y-paylas');
  yolla('Varışı paylaş', m, b);
}
/** Yolu bilmeyene sırayla: nereden neye binilecek, nerede inilecek */
export function tarifYaz(y) {
  const L = [`${buyuk(adEk(K.nereden, 'den'))} ${adEk(K.nereye, 'e')}, ${saatEk(st(y.cik))} çıkış:`]; let n = 0; const s = t => L.push(`${++n}. ${buyuk(t)}`);
  y.bacak.forEach((b, i) => {
    const onc = y.bacak[i - 1], yu = i && onc.inN === b.binN ? 0 : Math.round(b.yuru / 60), dur = b.tip === 'otobus' || b.tip === 'tramvay' ? 'durak' : 'istasyon';
    s(`${yu ? `${dakika(yu)} yürü. ` : ''}${b.siklik ? '' : `${saatEk(st(b.kalk))} `}${durakAd(b.binN, 'den')}${b.tip === 'otobus' ? ` (durak no ${O.A.kod[b.binN]}) ${b.hat} numaralı otobüse` : ` ${ekli(b.hatAd, 'e')}`} bin, ${b.yonAd}.`);
    s(`${b.tip === 'vapur' ? '' : `${b.durakSay} ${dur} sonra `}${durakAd(b.inN, 'de')} in.`);
  });
  if (y.sonYuru > 45) s(`${dakika(y.sonYuru / 60)} yürü.`); L.push(`${st(y.var)} gibi oradasın. Kartında en az ${tl(ucretYol(O.A, O.V.ucret, y, O.D.kart || 0).kartta)} TL olsun.`); return L.join('\n');
}
async function yolla(baslik, m, b) { const eski = b.textContent; if (TEL?.paylas) { TEL.paylas(baslik, m); return; } try { if (navigator.share) await navigator.share({ text: m }); else { await navigator.clipboard.writeText(m); yazi(b, 'Kopyalandı'); setTimeout(() => yazi(b, eski), 2200); } } catch { /* vazgeçti */ } }
function tarifGonder() { const y = S[sec]; if (y) yolla('Yol tarifini gönder', tarifYaz(y), $('#y-tarif')); }
/** Android: çıkma vaktini haber ver */
function haber(y, G) {
  if (!TEL?.cikBaslat) return; const d = JSON.parse(TEL.takip() || 'null'), cik = d?.mod === 'cik', b = $('#y-haber-dugme'), ilk = y.bacak[0]; $('#y-haber').hidden = false;
  yazi(b, cik ? 'Haber vermeyi bırak' : d ? 'Takibi bitir' : 'Çıkma vaktini haber ver'); b.className = d ? 'dugme ikinci' : 'dugme';
  yazi($('#y-haber-yazi'), cik ? `${saatEk(saatYaz(d.cikDk))} çıkış için kurulu. ${ilk.tip === 'otobus' ? 'Otobüs erken ya da geç gelirse saati ben kaydırırım, binince de ineceğin durağı haber veririm.' : 'Vakti gelince titrerim.'}` : d ? `${d.hat} izleniyor. ${d.durak} durağına yaklaşınca titreyeceğim.` : `Ekranı kapat, vakti gelince titrerim.${ilk.tip === 'otobus' ? ' Otobüs geç kalıyorsa seni boşuna çıkarmam.' : ''}`);
  b.onclick = () => { if (d) TEL.takipBitir(); else TEL.cikBaslat(JSON.stringify(cikVeri(y, G))); setTimeout(ciz, 300); };
}
/** Takip servisinin bilmesi gerekenler: otobüsün yolu, bineceğin durak, yürüme payı */
/** Telefonun çıkma bildirimindeki sözler: iskele, istasyon ve durak aynı cümleyle anlatılmaz. tip: otobus, izban, metro, tramvay, vapur; i: binilen yer; kalk: saniye; siklik: sık gelen araç kaç dakikada bir */
export function haberSoz(tip, i, kalk, siklik = 0) {
  if (tip === 'otobus') return {}; const yuruyus = `${buyuk(durakAd(i, 'e'))} yürü.`, ad = { izban: 'İZBAN', metro: 'Metro', tramvay: 'Tramvay', vapur: 'Vapur' }[tip];
  if (tip === 'vapur') return { yuruyus, simdi: `Vapur ${saatEk(st(kalk))} ${durakAd(i, 'den')} kalkıyor.`, kala: 'kalkıyor', geliyor: 'kalkıyor' };
  if (siklik) return { yuruyus, simdi: `${yuruyus} ${ad} ${String(Math.round(siklik * 10) / 10).replace('.', ',')} dakikada bir geliyor.`, kala: tip === 'metro' ? 'istasyonda' : 'durakta', geliyor: 'geliyor' };
  return { yuruyus, simdi: `${ad} ${saatEk(st(kalk))} ${durakAd(i, 'de')}.`, kala: 'istasyonda', geliyor: 'istasyonda' };
}
function cikVeri(y, G) {
  const b = y.bacak[0], r = { mod: 'cik', cik: Math.round(G.bas + y.cik * 1000), ad: b.hatAd, durak: O.A.adi(b.binN), kalk: Math.round(G.bas + b.kalk * 1000), yuru: Math.round(b.yuru / 60 * 1.13 * 10) / 10, var: st(y.var), nereye: K.nereye.ad, ...haberSoz(b.tip, b.binN, b.kalk, b.siklik) };
  if (b.tip === 'otobus') Object.assign(r, { sonraki: b.sonraki ? st(b.sonraki.kalk) : '', hat: b.hat, yon: b.yon, s: Math.round(O.A.desen[b.p].S[b.bin]), kalkis: Math.round(G.bas + b.kalkis * 1000), yol: O.yolVeri(b.hat, b.yon) }); if (b.tip === 'otobus') {
    // Otobüse binince iniş takibine geçilir: nerede inecek, sonra neye yetişecek
    const n = y.bacak[1], d = O.A.desen[b.p]; r.devam = { hat: b.hat, yon: b.yon, s: Math.round(d.S[b.in]), durak: O.A.adi(b.inN), tur: n?.tip === 'izban' || n?.tip === 'metro' ? n.tip : 'durak', ist: n ? +String(O.A.kod[n.binN]) || 0 : 0, taraf: n?.tip === 'izban' ? O.A.desen[n.p].yon : 'k', yuru: n ? Math.max(1, Math.round(n.yuru / 60)) : 0, tren: n?.tip === 'izban' ? Math.round(n.kalk / 60) : null, yol: r.yol };
  } return r;
}

/* ---------- İlk açılış ---------- */
let ilkIm = '';
function ilkEkran() {
  const im = `${!!K.nereden}${!!K.nereye}`; if (im === ilkIm) return; ilkIm = im; const k = $('#y-ilk');
  const satir = (hangi, ad, alt) => el('button', { type: 'button', class: 'buyuk-satir', onclick: () => yer(hangi) }, el('strong', {}, K[hangi] ? K[hangi].ad : ad), el('span', {}, K[hangi] ? 'Değiştirmek için dokun' : alt));
  k.replaceChildren(satir('nereden', 'Nereden çıkıyorsun?', 'Evin, bulunduğun yer ya da bir durak'), satir('nereye', 'Nereye gidiyorsun?', 'Hastane, okul, mağaza, mahalle ya da bir durak'), el('button', { type: 'button', class: 'buyuk-satir', onclick: () => O.git('sefer') }, el('strong', {}, 'Bir sefere yetişeceğim'), el('span', {}, 'Saatini bildiğin otobüs, tren ya da vapur')), el('p', { class: 'soluk' }, 'Yerlerin yalnızca bu telefonda durur.'));
}
