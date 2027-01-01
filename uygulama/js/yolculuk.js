// Yolculuk: nereden, nereye, kaçta. Her günkü ekran tek cümle söyler ("12.46’da çık"), gökyüzü yetişme ihtimalini gösterir. Plan ekranında yolun tamamı, öbür çıkışlar ve ücret durur.
import { $, el, TEL, yazi, bellek, ek, ekli, saatEk, dakika, tl, tarihYaz, UNDE, SI, ikon, hatIsaret, aracTip, konumAl } from './ortak.js';
import { saatYaz, zaman, xy } from './hesap.js';
import { tarifeGun, tatilMi } from './ag.js';
import { ucretYol } from './plan.js';
import { yerSec, yerler, yerKaydet, konumSakla, KAYIT } from './sec.js';
import { manzara, logo, saatResmi } from './manzara.js';
import { isik } from './gorunum.js';
import { levhaAc, levhaKapat, levhaVar } from './levha.js';

let O, S = [], sec = null, son = '', hesapNo = 0, hesapT = 0, hesapHat = new Set(), donusT = null, eskiHal = '';
const GUNSN = 86400e3;
const K = { nereden: null, nereye: null, mod: 'cik', saat: 840, gun: 0, ...(bellek.oku().yolculuk || {}) };
const sakla = () => bellek.yaz({ yolculuk: K });
const ekranda = () => document.body.dataset.ekran === 'yol' || document.body.dataset.ekran === 'plan';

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
const dugme = (cls, f, ...ic) => el('button', { type: 'button', class: cls, onclick: f }, ...ic), hizli = (s, ad, f, { id = null, alt = null } = {}) => el('button', { type: 'button', class: 'quick', id, onclick: f }, ikon(s), el('span', { class: 'ad' }, ad, alt), ikon('right', 'push'));
export const marka = () => { const d = el('div', { class: 'brand' }); d.innerHTML = logo; d.append('Yetişir miyim?', menuDugme()); return d; };
export const menuDugme = () => el('button', { type: 'button', class: 'round', 'aria-label': 'Menü', onclick: () => O.menuAc() }, ikon('menu'));
/** Veri gelmeden görünen ilk yüz. Ortam daha eksiktir; aynı ekran veri gelince dolar */
export function onYuz(ortam) { O = ortam; iskelet(); ciz(); }
let iskeletVar = false;
function iskelet() {
  if (iskeletVar) return; iskeletVar = true; const bilet = el('button', { type: 'button', class: 'ticket', onclick: () => O.git('sefer') }); bilet.innerHTML = saatResmi; bilet.append(el('span', {}, el('strong', {}, 'Seferim belli'), el('small', {}, 'Kalkış saatine göre planla')), el('span', { class: 'tear' }, ikon('right')));
  // Her günkü ekran
  $('#yol').replaceChildren(
    el('section', { class: 'sky', id: 'y-gok', 'data-hal': 'bos' }, el('div', { id: 'y-manzara', class: 'manzara', 'aria-hidden': 'true' }), marka(), el('div', { 'aria-live': 'polite' }, el('h1', { id: 'y-karar', 'data-en': 51 }), el('p', { id: 'y-alt', class: 'calm' }), el('p', { id: 'y-sans', class: 'sans' }))),
    el('div', { class: 'paper' }, el('a', { id: 'yeni', class: 'haberKart', hidden: true }),
      el('div', { id: 'y-yerler', class: 'modes', role: 'group', 'aria-label': 'Kayıtlı yerlerin' }),
      el('div', { id: 'y-var', hidden: true },
        el('div', { class: 'between' }, dugme('originDay', () => yer('nereden'), el('i', { id: 'y-nereden-s' }), el('span', { id: 'y-nereden' }), ikon('down')), dugme('goal', () => saatAc(), ikon('clock'), el('span', { id: 'y-ne' }), ikon('down'))),
        dugme('usualTitle', () => yer('nereye'), el('b', { id: 'y-nereye' }), ikon('right')),
        el('div', { class: 'between quickview' }, el('div', { id: 'y-hatlar' }), el('strong', { id: 'y-varis' })),
        el('button', { type: 'button', class: 'primary', id: 'y-gor', onclick: () => O.git('plan') }, 'Yolculuğu gör', ikon('next')),
        el('section', { id: 'y-kacir' }, el('h2', {}, 'Bunu kaçırırsan'), el('ul', { id: 'y-sonraki', class: 'liste' }))),
      el('div', { id: 'y-ilk', hidden: true },
        el('button', { type: 'button', class: 'primary search', id: 'y-ara', onclick: () => yer('nereye') }, ikon('search'), 'Gideceğin yeri ara', ikon('next', 'push')),
        el('button', { type: 'button', class: 'origin', onclick: () => yer('nereden') }, ikon('location'), el('span', { id: 'y-ilk-nereden' }), el('b', {}, 'Değiştir')), bilet,
        el('p', { class: 'privacy' }, ikon('lock'), 'Yerlerin sadece bu telefonda kalır.')),
      el('div', { class: 'extras', id: 'y-ekler' }, hizli('search', 'Başka bir yer ara', () => yer('nereye')), hizli('ticket', 'Seferim belli', () => O.git('sefer'))),
      el('a', { id: 'indir', class: 'haberKart', href: 'indir/yetisir-miyim.apk', hidden: true }, el('i', {}, ikon('indir')), el('div', {}, el('strong', {}, 'Android uygulamasını indir'), el('span', {}, 'Ekran kapalıyken otobüsünü izler. Çıkma vaktinde ve ineceğin durağa yaklaşınca titrer.')))));
}
export function yolculukKur(ortam) {
  O = ortam; iskelet();
  // Yolculuk planı
  $('#plan').replaceChildren(
    el('section', { class: 'dark', id: 'p-bas', 'data-hal': 'bos' }, el('div', { id: 'p-manzara', class: 'manzara', 'aria-hidden': 'true' }),
      el('div', { class: 'resultbar' }, el('button', { type: 'button', class: 'round', 'aria-label': 'Geri dön', onclick: () => O.git('yol') }, ikon('back')), el('button', { type: 'button', class: 'to', id: 'p-nereye', onclick: () => yer('nereye') }), el('button', { type: 'button', class: 'round', id: 'p-yildiz', onclick: yildizla }, ikon('star'))),
      el('div', { 'aria-live': 'polite' }, el('h1', { id: 'p-karar', 'data-en': 44 }), el('p', { id: 'p-alt' }), el('p', { id: 'p-sans', class: 'sans' }))),
    el('div', { class: 'paper' },
      el('div', { class: 'editline between' }, dugme('originDay', () => yer('nereden'), el('i', { id: 'p-nereden-s' }), el('span', { id: 'p-nereden' }), ikon('down')), dugme('goal', () => saatAc(), ikon('clock'), el('span', { id: 'p-ne' }), ikon('down'))),
      el('p', { id: 'p-not', class: 'not', hidden: true }),
      el('div', { id: 'p-var' },
        el('ol', { id: 'y-serit', class: 'timeline' }),
        el('div', { id: 'y-haber', hidden: true }, el('button', { type: 'button', class: 'primary bell', id: 'y-haber-dugme' }), el('p', { class: 'soluk orta', id: 'y-haber-yazi', role: 'status' })),
        el('section', { id: 'p-obur' }, el('h2', {}, 'Bütün çıkışlar'), el('ul', { id: 'y-pano', class: 'liste' })),
        el('div', { class: 'extras' },
          hizli('map', 'Haritada gör', () => O.haritadaGoster(S[sec], yerAc(K.nereden), yerAc(K.nereye)), { id: 'y-harita' }), hizli('don', 'Dönüşü göster', don, { id: 'y-don', alt: el('small', { id: 'y-son' }) }),
          hizli('paylas', 'Varışımı paylaş', paylas, { id: 'y-paylas' }), hizli('metin', 'Yol tarifini gönder', tarifGonder, { id: 'y-tarif' }), hizli('stop', 'Buraya başka ne geliyor?', () => O.yerGoster(K.nereye), { id: 'y-gelen' })),
        el('section', { class: 'bilet', id: 'y-kart' }, el('div', { class: 'between' }, el('h2', {}, 'Kartında olsun'), el('select', { id: 'y-kart-tur', 'aria-label': 'Kartının türü' })), el('div', { class: 'tutarlar' }, el('p', {}, el('b', { id: 'y-kartta' }), el('span', {}, 'İlk binişte en az')), el('p', {}, el('b', { id: 'y-tutar' }), el('span', {}, 'Yolculuğun tutarı'))), el('p', { id: 'y-kart-not' }), el('p', { id: 'y-kart-tarih', class: 'kart-tarih' }))),
      el('div', { class: 'ayar' }, el('div', {}, el('strong', {}, 'En çok ne kadar yürürsün'), el('span', {}, 'Evden durağa, duraktan gideceğin yere')), el('div', { class: 'adim' }, el('button', { type: 'button', class: 'round', 'aria-label': 'Daha az yürü', onclick: () => yuruAyar(-4) }, ikon('minus')), el('output', { id: 'y-yuru' }), el('button', { type: 'button', class: 'round', 'aria-label': 'Daha çok yürü', onclick: () => yuruAyar(4) }, ikon('plus')))),
      el('p', { id: 'y-dipnot', class: 'dipnot' }), el('p', { class: 'baglar' }, el('a', { href: '#kayit', 'data-sayfa': 'kayit' }, 'Tahminler nasıl yapılıyor?'))));
  const U = O.V.ucret; $('#y-kart-tur').replaceChildren(...U.kart.map((a, i) => el('option', { value: i, selected: i === O.D.kart }, a))); $('#y-kart-tur').onchange = e => { O.D.kart = +e.target.value; O.sakla(); ciz(); };
  O.P.ayar({ enCok: K.yuru || YURU, vapurCok: K.yuru ? 0 : 18, hiz: 1.25, ozel: K.ozel || {} });
}
function yuruAyar(f) { K.yuru = Math.max(4, Math.min(28, (K.yuru || YURU) + f)); sakla(); O.P.ayar({ enCok: K.yuru, vapurCok: 0 }); yerH = {}; hesapla(true); }
function don() { [K.nereden, K.nereye] = [K.nereye, K.nereden]; anKoy(K.nereye, 'cik'); sakla(); yerH = {}; hesapla(true); scrollTo({ top: 0, behavior: 'smooth' }); }

/* ---------- Seçimler ---------- */
/** Ev, İş ve Okul'un saati hatırlanır: İş'e dokununca 13.30'da orada olmak için bakılır */
function anKoy(y, varsay = null) { const a = K.an?.[y?.ad]; if (a) { K.mod = a.mod; K.saat = a.saat ?? K.saat; } else if (varsay) K.mod = varsay; K.gun = 0; K.gunT = null; }
function anYaz() { const ad = K.nereye?.ad; if (KAYIT.some(([a]) => a === ad)) K.an = { ...(K.an || {}), [ad]: { mod: K.mod, saat: K.saat } }; }
async function yer(hangi, once = document.body.dataset.ekran) {
  const y = await yerSec(O, { hangi, simdi: K[hangi], obur: K[hangi === 'nereden' ? 'nereye' : 'nereden'], baslik: hangi === 'nereden' ? 'Nereden çıkıyorsun?' : 'Nereye gidiyorsun?' }); if (!y) { O.git(once === 'plan' ? 'plan' : 'yol', false); return; }
  return yereGit(hangi, y, once);
}
async function yereGit(hangi, y, once = 'yol') {
  const eski = K[hangi]?.ad; K[hangi] = y; if (hangi === 'nereye' && y.ad !== eski) anKoy(y); if (K.nereden && K.nereye && ayniYer(K.nereden, K.nereye)) K[hangi === 'nereden' ? 'nereye' : 'nereden'] = null; sakla(); if (hangi === 'nereden') yerH = {};
  // İlk kullanışta çıkış yeri bulunduğun yerdir; konum alınamazsa sorulur
  if (!K.nereden && K.nereye) { O.git('yol', false); hesapla(true); yazi($('#y-ilk-nereden'), 'Konumun alınıyor'); const p = await konumAl(12000); if (!p) return yer('nereden', 'plan'); K.nereden = buradaYap(p); sakla(); }
  const git = K.nereden && K.nereye && (hangi === 'nereye' || once === 'plan') ? 'plan' : 'yol'; O.git(git, false); hesapla(true);
}
const ayniYer = (a, b) => a.ad === b.ad && String(a.kod) === String(b.kod) && a.e === b.e;
const buradaYap = p => { konumSakla(p); return { ad: 'Bulunduğum yer', tur: 'konum', e: Math.round(p.coords.latitude * 1e5) / 1e5, b: Math.round(p.coords.longitude * 1e5) / 1e5, t: Date.now() }; };
/** Çıkış yeri "bulunduğum yer" ise uygulama yeniden açılınca konum da yenilenir */
let tazeT = 0;
export async function konumTazele() {
  if (K.nereden?.ad !== 'Bulunduğum yer' || document.hidden || !ekranda() || Date.now() - Math.max(tazeT, K.nereden.t || 0) < 180e3) return; tazeT = Date.now(); let izin = 'granted'; try { izin = (await navigator.permissions.query({ name: 'geolocation' })).state; } catch { /* sormadan dene */ } if (izin !== 'granted' && !TEL) return;
  const p = await konumAl(9000); if (!p || K.nereden?.ad !== 'Bulunduğum yer') return; const y = buradaYap(p), [a, b] = [xy(y.e, y.b), xy(K.nereden.e, K.nereden.b)], uzak = Math.hypot(a[0] - b[0], a[1] - b[1]) > 120; K.nereden = uzak ? y : { ...K.nereden, t: y.t }; sakla(); if (uzak) { yerH = {}; hesapla(true); }
}
/** Ev, İş ya da Okul'a dokunuldu: kayıtlıysa oraya bakılır, değilse nerede olduğu sorulur */
async function yereDokun(ad) {
  let y = yerler()[ad];
  if (!y) {
    y = await yerSec(O, { hangi: 'nereye', baslik: { Ev: 'Evin nerede?', İş: 'İşin nerede?', Okul: 'Okulun nerede?' }[ad], ozel: ad }); O.git('yol', false); if (!y) return; yerH = {};
    if (ad === 'Ev' && !K.nereden) { K.nereden = y; sakla(); hesapla(true); return; } K.nereye = y; anKoy(y, 'cik'); sakla(); if (!K.nereden) return yereGit('nereye', y); hesapla(true); return;
  }
  if (K.nereden?.ad === ad) { if (K.nereye) don(); return; } if (K.nereye?.ad === ad && S.length) { O.git('plan'); return; }
  K.nereye = { ...y, ad }; anKoy(K.nereye, 'cik'); sakla(); if (!K.nereden) return yereGit('nereye', K.nereye); hesapla(true);
}
/** Plan ekranındaki yıldız: gidilen yeri Ev, İş ya da Okul olarak kaydeder */
function yildizla() {
  const y = K.nereye; if (!y) return; const Y = yerler();
  levhaAc('Bu yeri kaydet', [el('p', { class: 'notifyDesc' }, `${y.ad} ilk ekranda durur, tek dokunuşla bakarsın.`), el('div', { class: 'options' }, KAYIT.map(([ad, s]) => el('button', { type: 'button', class: 'listBtn', onclick: () => { yerKaydet(ad, y); K.nereye = { ...y, ad, duragi: y.duragi || y.ad }; anYaz(); sakla(); levhaKapat(() => { O.bildir(`${ad} olarak kaydedildi.`); ciz(); }); } }, el('span', { class: 'badge' }, ikon(s)), el('span', { class: 'ad' }, el('b', {}, ad), el('small', {}, Y[ad] ? `Şimdi: ${Y[ad].duragi || 'kayıtlı nokta'}` : 'Henüz kayıtlı değil')), ikon('right', 'push'))))]);
}
/** Belli bir saatte orada olmak için plan: Sefere yetiş ekranından. dk: günün dakikası, g: kaç gün sonra */
export function planla(a, b, dk, g = 0) { K.nereden = a; K.nereye = b; K.mod = 'var'; K.saat = ((Math.floor(dk) % 1440) + 1440) % 1440; K.gun = g; K.gunT = g ? gunYaz(g) : null; sakla(); O.git('plan'); hesapla(true); }
export async function yolaCik(hangi, y) { K[hangi] = y; sakla(); yerH = {}; O.git(K.nereden && K.nereye ? 'plan' : 'yol'); hesapla(true); if (hangi === 'nereye' && !K.nereden) yereGit('nereye', y); }
const gunYaz = g => new Date(Date.now() + g * GUNSN + 3 * 3600e3).toISOString().slice(0, 10);
/** Saat levhası: kaçta orada olmalısın ya da şimdi çıksan kaçta varırsın */
function saatAc() {
  const t = zaman().dk; let dk = K.mod === 'var' ? K.saat : Math.ceil((t + 60) / 15) * 15 % 1440; const yaz = v => saatYaz(v);
  const inp = el('input', { type: 'text', inputmode: 'numeric', maxlength: 5, autocomplete: 'off', id: 'saat-giris', value: yaz(dk), 'aria-label': 'Kaçta orada olacaksın, 24 saat biçiminde' }), gs = el('select', { id: 'saat-gun', 'aria-label': 'Gün' }, [0, 1, 2, 3, 4, 5, 6].map(i => el('option', { value: i, selected: i === (K.gun || 0) }, i === 0 ? 'Bugün' : i === 1 ? 'Yarın' : new Date(Date.now() + i * GUNSN).toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' }))));
  const oku = () => { const r = inp.value.replace(/\D/g, ''), h = +(r.length > 2 ? r.slice(0, -2) : r), m = r.length > 2 ? +r.slice(-2) : 0; return r && h < 24 && m < 60 ? h * 60 + m : null; }, kay = f => { dk = ((Math.round((oku() ?? dk) / 5) * 5 + f) % 1440 + 1440) % 1440; inp.value = yaz(dk); }, bitir = () => { anYaz(); sakla(); levhaKapat(() => hesapla(true)); };
  inp.onfocus = () => inp.select(); inp.oninput = () => { const r = inp.value.replace(/\D/g, '').slice(0, 4); inp.value = r.length > 2 ? `${r.slice(0, -2)}.${r.slice(-2)}` : r; inp.classList.toggle('yanlis', !!r && oku() === null); }; inp.onblur = () => { const v = oku(); inp.value = yaz(v ?? dk); if (v !== null) dk = v; inp.classList.remove('yanlis'); }; inp.onkeydown = e => { if (e.key === 'Enter') $('#saat-tamam').click(); };
  levhaAc('Kaçta orada olmalısın?', [
    el('div', { class: 'timeControl' }, el('button', { type: 'button', class: 'round', 'aria-label': '5 dakika geri', onclick: () => kay(-5) }, ikon('minus')), inp, el('button', { type: 'button', class: 'round', 'aria-label': '5 dakika ileri', onclick: () => kay(5) }, ikon('plus'))),
    el('label', { class: 'gunSec' }, el('span', {}, 'Hangi gün'), gs),
    el('button', { type: 'button', class: 'primary', id: 'saat-tamam', onclick: () => { const v = oku(); if (v === null) { inp.focus(); return; } K.mod = 'var'; K.saat = v; K.gun = +gs.value; K.gunT = K.gun ? gunYaz(K.gun) : null; bitir(); } }, 'Kaçta çıkmalıyım?', ikon('next')),
    el('button', { type: 'button', class: 'secondary', id: 'saat-simdi', onclick: () => { K.mod = 'cik'; K.gun = 0; K.gunT = null; bitir(); } }, 'Şimdi çıksam kaçta varırım?')], { sinif: 'saatLevha' });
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
  const no = ++hesapNo; ++yerNo; if (!O.A) { ciz(); return; } if (sifirla) { S = []; sec = null; donusT = null; son = ''; ciz(); } const a = yerAc(K.nereden), b = yerAc(K.nereye); if (!a || !b) { S = []; ciz(); oburYerler(); return; } hesapta = no;
  if (K.mod === 'var' && K.gunT) { const f = Math.round((Date.parse(K.gunT + 'T00:00:00+03:00') - gunBasi()) / GUNSN); K.gun = Math.max(0, f); if (!K.gun) K.gunT = null; }
  const G = gun(); canliKoy(G); hesapT = Date.now(); hesapHat = new Set(Object.keys(O.C.okundu)); const onceki = sec !== null && S[sec] ? S[sec].cik : null, elle = son === 'elle'; let L = [];
  O.P.baskaGun = !!G.g; const it = K.mod === 'cik' ? O.P.cikisAdim(a, b, G.simdi, G.tar) : O.P.varisAdim(a, b, hedefSn(), G.tar, { enErken: G.simdi - 45 });
  for (;;) { const r = it.next(); if (r.done) break; L = r.value; if (no !== hesapNo) return; if (sifirla || !S.length) { S = L; secim(onceki, elle); ciz(); } await nefes(); if (no !== hesapNo) return; }
  if (!L.length && K.mod === 'var') { L = O.P.cikis(a, b, G.simdi, G.tar, 3); L.gec = true; }
  S = L; secim(onceki, elle); S.yuru = O.P.yalnizYuru(a, b); if (donusT === null) { const d = O.P.sonCikis(b, a, G.tar); donusT = d ? d.cik : 0; } if (!G.g) for (const y of S) for (const b of y.bacak) if (b.tip === 'vapur') O.vapur?.sor(b.binN); hesapta = 0; ciz(); O.C.bir = true; oburYerler();
}
/* ---------- Kayıtlı öbür yerler ---------- */
let yerH = {}, yerNo = 0, hesapta = 0, yerT = 0;
/** Planlayıcıyı başka bir gün ve saat için kullanıp eski hâline bırakır */
function ayri(G, f) { const { A, P } = O, e = [P.canli, P.simdi, P.baskaGun, A.cuma, A.bugun, A.gunAd]; A.gunKoy(G.bas + 12 * 3600e3); canliKoy(G); try { return f(); } finally { [P.canli, P.simdi, P.baskaGun, A.cuma, A.bugun, A.gunAd] = e; } }
/** Bir yere, hatırlanan saatine göre ne zaman çıkılacağı: {cik, var, hal, g, mod} */
function birYer(a, b, an) {
  const t = Date.now(), dk = zaman(t).dk, v = an?.mod === 'var', h = v ? (an.saat < 180 ? an.saat + 1440 : an.saat) * 60 : 0, g = v && h < dk * 60 + 120 ? 1 : 0, bas = t - dk * 60e3 + g * GUNSN, G = { bas, g, simdi: (t - bas) / 1000, tar: tarifeGun(bas + 12 * 3600e3) };
  return ayri(G, () => { const L = v ? O.P.varis(a, b, h, G.tar, { enErken: G.simdi - 45 }) : O.P.cikis(a, b, G.simdi, G.tar, 3), y = L.find(q => q.ana) || L[0]; return y ? { cik: y.cik, var: y.var, hal: halAd(y.p), g, mod: v ? 'var' : 'cik' } : { yok: true }; });
}
/** Ev, İş ve Okul'un çıkış saatlerini arkadan hesaplar; ekran beklemez, üç dakikada bir yenilenir */
async function oburYerler() {
  if (!O.A || document.body.dataset.ekran !== 'yol') return; const no = ++yerNo, Y = yerler(), a = yerAc(K.nereden); if (Date.now() - yerT > 180e3) { yerH = {}; yerT = Date.now(); } if (!a) { yerCiz(); return; }
  for (const [ad] of KAYIT) { if (!Y[ad] || yerH[ad] || ad === K.nereye?.ad || ad === K.nereden.ad) continue; await new Promise(r => setTimeout(r, 260)); if (no !== yerNo || hesapta || document.hidden || document.body.dataset.ekran !== 'yol') return; const b = yerAc({ ...Y[ad], ad }); if (b) yerH[ad] = birYer(a, b, K.an?.[ad]); yerCiz(); }
}
let yerIm = '';
/** Ekranın üstündeki üç düğme: Ev, İş, Okul. Her birinde çıkış ya da varış saati yazar */
function yerCiz() {
  const k = $('#y-yerler'), Y = yerler(), sy = S[sec], var_ = KAYIT.some(([ad]) => Y[ad]) || !!(K.nereden && K.nereye); k.hidden = !var_; if (!var_) return;
  const L = KAYIT.map(([ad, s]) => { const sec_ = K.nereye?.ad === ad && !!K.nereden, h = yerH[ad]; return [ad, s, sec_, !Y[ad] ? 'Ekle' : K.nereden?.ad === ad ? 'Dönüş' : sec_ ? (sy ? kisaSoz(sy, K.mod, gun().g) : '') : h ? (h.yok ? 'Sefer yok' : kisaSoz(h, h.mod, h.g)) : '', !!Y[ad]]; }), im = JSON.stringify(L); if (im === yerIm) return; yerIm = im;
  k.replaceChildren(...L.map(([ad, s, secili, soz, kayitli]) => el('button', { type: 'button', class: `mode ${secili ? 'selected' : ''}${kayitli ? '' : ' bosYer'}`, 'aria-pressed': String(secili), onclick: () => yereDokun(ad) }, ikon(kayitli ? s : 'plus'), el('span', {}, ad), el('small', {}, soz || '\u00a0'))));
}
const kisaSoz = (y, mod, g) => (mod === 'var' ? `${g ? 'yarın ' : ''}${st(y.cik)} çık` : `${st(y.var)} varış`);
const gunBasi = () => { const t = Date.now(); return t - zaman(t).dk * 60e3; };
/** Kişi bir satır seçtiyse, yeniden hesaplanınca ona en yakın kalkışta kal */
function secim(onceki, elle) { if (!S.length) { sec = null; return; } const ana = Math.max(0, S.findIndex(y => y.ana)); sec = ana; if (elle && onceki !== null) { let en = 0; S.forEach((y, i) => { if (Math.abs(y.cik - onceki) < Math.abs(S[en].cik - onceki)) en = i; }); if (Math.abs(S[en].cik - onceki) < 600) sec = en; } }
/** Şu an izlenmesi gereken hatlar: bir saat içinde binilecek otobüsler */
export function izlenecek() { const y = S[sec]; if (!y || !O.A) return []; const G = gun(); if (G.g) return []; return [...new Set(y.bacak.filter(b => b.tip === 'otobus' && b.kalk - G.simdi < 4200 && b.var > G.simdi).map(b => b.hat))].slice(0, 3); }
export const plan = () => (S[sec] ? { y: S[sec], G: gun(), nereden: yerAc(K.nereden), nereye: yerAc(K.nereye) } : null);
/** Bir hattın canlı verisi ilk kez gelince hemen, sonra yarım dakikada bir yeniden hesaplanır */
/** Tablette yandaki haritaya seçili yolculuğu çizer */
export function genisCiz() { if (S[sec]) O.genisPlan(S[sec], yerAc(K.nereden), yerAc(K.nereye)); }
/** Gidiş ve dönüş yeri belli mi: plan ekranı ancak o zaman açılır */
export const hazirMi = () => !!(K.nereden && K.nereye);
/** Ekrana dönülünce hareket ve listeler yeniden kurulsun */
export function ekranGeldi() { seritIm = ''; panoIm = sonraIm = ''; oburYerler(); }
/** Ev, İş, Okul kayıtları menüden değişti */
export function yerlerDegisti() { const Y = yerler(); for (const u of ['nereden', 'nereye']) if (KAYIT.some(([a]) => a === K[u]?.ad)) K[u] = Y[K[u].ad] ? { ...Y[K[u].ad] } : null; sakla(); yerH = {}; yerIm = ''; hesapla(true); }
let canliSira = 0;
export function canliGeldi() {
  if (!ekranda() || levhaVar()) return; const g = Date.now() - hesapT, yeni = Object.keys(O.C.okundu).some(h => !hesapHat.has(h));
  if (g > 24e3 || (yeni && g > 900)) hesapla(); else if (yeni && !canliSira) canliSira = setTimeout(() => { canliSira = 0; canliGeldi(); }, 950 - g);
}

/* ---------- Çizim ---------- */
const KISA = { izban: 'İZBAN', metro: 'Metro', tramvay: 'Tramvay', vapur: 'Vapur' }, kisaAd = b => (b.tip === 'otobus' ? String(b.hat) : KISA[b.tip]);
/** Kişi değiştirmedikçe durağa en çok bu kadar yürütülür (dakika). İskele için daha uzak: vapurCok */
export const YURU = 12;
/** Binilecek araçların renkli işaretleri; ikiden çoksa raylı hatlar ve vapur yalnız simgeyle */
export const hatlar = (y, kisa = y.bacak.length > 2) => el('span', { class: `hatlar${kisa ? ' kisa' : ''}` }, y.bacak.flatMap((b, i) => [i ? ikon('right') : null, hatIsaret(b.tip, kisa && b.tip !== 'otobus' ? '' : kisaAd(b))]));
const halAd = p => (p >= 0.88 ? 'yesil' : p >= 0.4 ? 'sari' : 'kirmizi');
/** "46 dakikan var", "2 saatin var" */
export const vaktin = d => { const s = dakika(Math.floor(d)); return `${s}${/saat$/.test(s) ? 'in' : 'n'} var.`; };
/** Yetişme ihtimali, sayılabilir hâliyle: 20 seferin 19’unda */
const kacSefer = p => (p >= 0.95 ? '20 seferin 19’unda' : `10 seferin ${UNDE[Math.max(1, Math.min(9, Math.round(p * 10)))]}`);
export const buyuk = s => s[0].toLocaleUpperCase('tr') + s.slice(1);
const gunAd = G => (G.g === 0 ? '' : G.g === 1 ? 'yarın ' : new Date(G.bas + 12 * 3600e3).toLocaleDateString('tr-TR', { weekday: 'long' }).toLocaleLowerCase('tr') + ' ');
/** Büyük sözü ve manzarayı yerine koyar */
function baslik(im, bas, hal, tur) { hal = O.halDene || hal; const h = $(`#${im}-karar`), k = $(tur === 'bas' ? '#p-bas' : '#y-gok'); if (k.dataset.hal !== hal) { k.dataset.hal = hal; if (eskiHal !== hal) { eskiHal = hal; O.cubuk(); } } manzara($(`#${im}-manzara`), tur, hal, isik()); if (tur !== 'bas') h.dataset.en = tur === 'ilk' ? 54 : 51; if (h.textContent !== bas) { h.textContent = bas; O.oturt(h); } }
/** Yerin simgesi: ev, iş, okul, bulunduğun yer ya da başka bir yer */
const yerSimge = y => (y?.ad === 'Bulunduğum yer' ? 'location' : KAYIT.find(([a]) => a === y?.ad)?.[1] || 'pin'), simgeKoy = (id, y) => { const k = $(id), s = yerSimge(y); if (k.dataset.s !== s) { k.dataset.s = s; k.replaceChildren(ikon(s)); } };
const koy = (id, s) => { const k = $(id); k.hidden = !s; if (s) yazi(k, s); };
export function ciz() {
  if (!O || !ekranda()) return; const a = K.nereden, b = K.nereye, G = gun(), y = S[sec], hazir = !!O.A, plan_ = document.body.dataset.ekran === 'plan', ilk = !(a && b);
  const n = a ? a.ad : 'Nereden?', ne = K.mod === 'cik' ? 'Şimdi çıkıyorum' : `${buyuk(`${gunAd(G)}${saatEk(saatYaz(K.saat))}`)} orada`, c = karar(y, G, ilk, hazir);
  if (!plan_) {
    $('#y-ilk').hidden = !ilk; $('#y-var').hidden = ilk; $('#y-ekler').hidden = ilk; $('#yol').dataset.ilk = ilk ? 1 : 0; baslik('y', c.bas, c.hal, ilk ? 'ilk' : 'gun'); koy('#y-alt', c.alt); koy('#y-sans', c.sans); yerCiz();
    if (ilk) { yazi($('#y-ilk-nereden'), a ? a.ad : 'Bulunduğum yer'); return; }
    yazi($('#y-nereden'), n); simgeKoy('#y-nereden-s', a); yazi($('#y-ne'), ne); adKoy($('#y-nereye'), b.ad); const q = $('#y-hatlar'), im = y ? y.bacak.map(kisaAd).join() : ''; if (q.dataset.im !== im) { q.dataset.im = im; q.replaceChildren(y ? hatlar(y) : ''); } yazi($('#y-varis'), y ? `${st(y.var)} varış` : ''); $('#y-gor').disabled = !y; sonraki(y, G); if (y && y !== genisY) { genisY = y; O.genisPlan?.(y, yerAc(a), yerAc(b)); } return;
  }
  if (ilk) { O.git('yol', false); return; }
  baslik('p', c.plan || c.bas, c.hal, 'bas'); koy('#p-alt', c.planAlt ?? c.alt); koy('#p-sans', c.sans); koy('#p-not', c.not); yazi($('#p-nereye'), b.ad); yazi($('#p-nereden'), n); simgeKoy('#p-nereden-s', a); yazi($('#p-ne'), ne); const kay = KAYIT.some(([ad]) => ad === b.ad); $('#p-yildiz').classList.toggle('saved', kay); $('#p-yildiz').setAttribute('aria-label', kay ? 'Kayıtlı yer' : 'Bu yeri kaydet');
  $('#p-var').hidden = !y; yazi($('#y-yuru'), `${K.yuru || YURU} dk`); if (!y) { yazi($('#y-dipnot'), ''); return; } serit(y, G); pano(); kart(y); haber(y, G);
  koy('#y-son', donusT && !(G.g > 0 && K.mod === 'cik') ? `Son çıkış ${st(donusT)}` : ''); const r = y.bacak.some(q => q.tip === 'otobus' && !O.A.model.tablo?.[`${q.hat}-${q.yon}`] && !(O.A.model.kayitli?.[`${q.hat}-${q.yon}`] >= 6));
  const tra = G.g || !O.A.anlik ? 0 : y.bacak.filter(q => q.tip === 'otobus').map(q => O.A.anlikKat(`${q.hat}-${q.yon}`, G.simdi) - 1).sort((p, q) => Math.abs(q) - Math.abs(p))[0] || 0;
  yazi($('#y-dipnot'), `${Math.abs(tra) >= 0.06 ? `Yollar şu an olağandan yüzde ${Math.round(Math.abs(tra) * 100)} ${tra > 0 ? 'yavaş, süreyi uzattım' : 'açık, süreyi kısalttım'}. ` : ''}${O.tarifeYazi()}, yol süresi kendi modelimizden. Otobüs yola çıkınca canlı yeri kullanılır.${r ? ' Bu yolculuktaki bir hattı henüz az kaydettik, tahmin birkaç dakika oynayabilir.' : ''}${G.tatil ? ' Bugün resmî tatil, pazar tarifesine baktım.' : ''}${y.bacak.some(q => q.tip === 'vapur') && G.g ? ' Fırtınada vapur seferleri iptal olabilir, o gün yeniden bak.' : ''} Veri: İzmir Büyükşehir Belediyesi Açık Veri Portalı. Yer adları: © OpenStreetMap katkıcıları.`);
}
/** Uzun yer adı küçülerek en çok iki satıra sığar */
function adKoy(k, ad) { if (k.textContent === ad) return; k.textContent = ad; k.className = ad.length > 26 ? 'uzunAd' : ad.length > 17 ? 'ortaAd' : ''; }
/** Ekranın cevabı. bas: ilk ekranın büyük sözü, plan: plan ekranınınki, alt: altındaki satır, sans: yetişme ihtimali, not: uyarı, hal: yesil, sari, kirmizi, bos */
function karar(y, G, ilk, hazir) {
  if (ilk) return { bas: 'Nereye\ngidiyorsun?', hal: 'bos' };
  if (!hazir || hesapT === 0) return { bas: 'Bakıyorum', alt: 'Yollar hesaplanıyor.', hal: 'bos' };
  if (!y) return S.yuru ? { bas: 'Yürü', alt: `Araca binmeye değmez, ${dakika(S.yuru / 60)} yürüyüş.`, hal: 'yesil' } : hesapta || Date.now() - hesapT < 1500 ? { bas: 'Bakıyorum', alt: 'Yollar hesaplanıyor.', hal: 'bos' } : { bas: 'Yol yok', alt: 'Bu saatte oraya giden araç yok.', not: 'Saati değiştirirsen ya da daha çok yürümeyi göze alırsan yeniden bakarım.', hal: 'kirmizi' };
  const d = (y.cik - G.simdi) / 60, v = K.mod === 'var', kal = v ? (hedefSn() - y.var) / 60 : null, ilkB = y.bacak[0], hal = halAd(y.p), orada = `${saatEk(st(y.var))} oradasın`;
  if (v && (S.gec || kal < -1)) return { bas: 'Yetişemezsin', alt: `Şimdi çıksan ${orada}.`, sans: `${buyuk(dakika(Math.max(1, -kal)))} geç kalırsın.`, hal: 'kirmizi' };
  const cik = d >= 1.5 ? `${saatEk(st(y.cik))} çık` : 'Şimdi çık', alt = G.g ? `${buyuk(gunAd(G))}${v ? `${saatEk(st(hedefSn()))} orada olmak için.` : ''}` : d >= 1.5 ? vaktin(d) : `${buyuk(orada)}.`, sans = v ? `${buyuk(kacSefer(y.p))} yetişirsin.` : `Bu saat ${kacSefer(y.p)} tutar.`;
  const zayif = y.bacak.find(b => !b.siklik && b.ih < 0.88), not = [ilkB.bekliyor === false ? 'İlk durakta otobüs görünmüyor, sefer gecikebilir ya da gelmeyebilir.' : '', hal === 'yesil' && zayif?.sonraki && v ? `${zayif.tip === 'izban' ? 'Treni' : zayif.tip === 'otobus' ? `${zayif.hat} numarayı` : zayif.tip === 'vapur' ? 'Vapuru' : 'Aracı'} kaçırsan da sonrakiyle yetişirsin.` : ''].filter(Boolean).join(' ');
  return { bas: cik, alt, sans, not, hal, ...(v ? { plan: { yesil: 'Rahat yetişirsin', sari: 'Ucu ucuna', kirmizi: 'Zor yetişirsin' }[hal], planAlt: G.g ? `${buyuk(gunAd(G))}${cik}` : d >= 1.5 ? `${cik}, ${vaktin(d)}` : `Şimdi çık, ${orada}.` } : {}) };
}
/** Bir çıkışın satırı: solda çıkış saati, ortada binilecekler, sağda varış ve hâli */
const HALK = { yesil: 'Yetişirsin', sari: 'Ucu ucuna', kirmizi: 'Zor' };
export function cikisSatiri(y, secili, f) { const h = halAd(y.p); return el('li', {}, el('button', { type: 'button', class: `cikis${secili ? ' secili' : ''}`, 'aria-pressed': String(secili), 'aria-label': `${st(y.cik)} çıkış, ${y.bacak.map(b => (b.tip === 'otobus' ? b.hat : b.tip)).join(', ')}, ${st(y.var)} varış, yetişme ihtimali yüzde ${Math.round(y.p * 100)}`, onclick: f }, el('b', { class: 'saat' }, st(y.cik)), hatlar(y), el('span', { class: 'sag' }, el('b', {}, `${st(y.var)} varış`), el('small', { class: 'hal', 'data-hal': h }, HALK[h])))); }
const secOl = i => { sec = i; son = 'elle'; ciz(); O.C.bir = true; };
let sonraIm = '', panoIm = '', genisY = null;
/** İlk ekranda sıradaki çıkışlar: bunu kaçırırsan ne olur */
function sonraki(y, G) {
  const k = $('#y-sonraki'), L = y ? S.filter(q => q !== y && q.cik > y.cik + 30).sort((p, q) => p.cik - q.cik).slice(0, 3) : [], yok = y && !L.length && !hesapta && !S.gec; $('#y-kacir').hidden = !L.length && !yok; const im = L.map(q => `${st(q.cik)}${q.bacak.map(kisaAd)}${st(q.var)}${halAd(q.p)}`).join() + yok + K.saat + K.mod; if (im === sonraIm) return; sonraIm = im;
  k.replaceChildren(...(L.length ? L.map(q => cikisSatiri(q, false, () => { secOl(S.indexOf(q)); O.git('plan'); })) : [el('li', { class: 'bosluk' }, K.mod === 'var' ? `Sonraki çıkışla ${saatEk(saatYaz(K.saat))} orada olamıyorsun.` : 'Bundan sonra bu saatlerde başka sefer görünmüyor.')]));
}
/** Plan ekranında bütün çıkışlar; dokunulan seçilir */
function pano() { const im = S.map(y => `${st(y.cik)}${y.bacak.map(kisaAd)}${st(y.var)}${halAd(y.p)}`).join() + sec; $('#p-obur').hidden = S.length < 2; if (im === panoIm) return; panoIm = im; $('#y-pano').replaceChildren(...S.map((y, i) => cikisSatiri(y, i === sec, () => { secOl(i); scrollTo({ top: 0, behavior: 'smooth' }); }))); }
const DURAK = b => (b.tip === 'otobus' || b.tip === 'tramvay' ? 'durak' : 'istasyon');
/** Aynı adlı durak yolun iki yanında da olur; tabelasındaki numara doğru kaldırımı gösterir */
const durakNo = b => (b.tip === 'otobus' ? `Durak no ${O.A.kod[b.binN]}` : '');
const OZEL_YER = new Set(['Ev', 'İş', 'Okul']);
/** Yürüme yolunu telefonun harita uygulamasında açar: durağa ya da duraktan gidilecek yere */
function yolBag(i, y = null) { const n = q => q.toFixed(5), d = `${n(O.A.E[i])},${n(O.A.B[i])}`; return el('a', { class: 'yol-bag', target: '_blank', rel: 'noopener', href: `https://www.google.com/maps/dir/?api=1&travelmode=walking&${y ? `origin=${d}&destination=${n(y.e)},${n(y.b)}` : `destination=${d}`}` }, 'Yürüme yolunu aç'); }
let seritIm = '', seritAcik = new Set();
/** Yolun tamamı: her satırda saat, araç ve durak. Azı hep görünür, kalanı "Ayrıntı"ya dokununca açılır */
function serit(y, G) {
  const A = O.A, L = [], im = [y.cik, sec, O.A.gunAd, ...y.bacak.map(b => (b.tip === 'vapur' ? O.vapur?.bakildi(b.binN) : 0)), ...y.bacak.flatMap(b => [Math.round(b.kalk / 60), Math.round(b.var / 60), b.canli?.id, b.canli && Math.round(b.canli.s / 60), b.bekliyor, Math.round(b.ih * 20)]), Math.floor(G.simdi / 30), O.C.kesik].join(); if (im === seritIm) return; if (seritIm.split(',')[1] !== String(sec)) seritAcik.clear(); seritIm = im;
  const satir = (sn, dugum, cls, ad, ...ic) => L.push(el('li', { class: `row ${cls}` }, el('time', {}, sn === null ? '' : st(sn)), el('div', { class: 'line' }, el('span', { class: `node ${dugum}` }, dugum === 'point' ? null : ikon(dugum))), el('div', { class: 'detail' }, el('b', {}, ad), ...ic.filter(Boolean))));
  const ayrinti = (no, ...ic) => { ic = ic.filter(Boolean); if (!ic.length) return null; const d = el('details', { class: 'ayrinti', open: seritAcik.has(no) }, el('summary', {}, 'Ayrıntı', ikon('down')), ...ic.map(s => (typeof s === 'string' ? el('p', {}, s) : s))); d.ontoggle = () => (d.open ? seritAcik.add(no) : seritAcik.delete(no)); return d; };
  const ilk = y.bacak[0]; satir(y.cik, 'point', 'dashed', `${buyuk(adEk(K.nereden, 'den'))} çık`, el('small', {}, ilk.yuru > 45 ? `${dakika(ilk.yuru / 60)} yürü` : 'Durak yanında'), ilk.yuru > 90 && K.nereden.tur === 'konum' && !OZEL_YER.has(K.nereden.ad) ? yolBag(ilk.binN) : null);
  y.bacak.forEach((b, i) => {
    const onc = y.bacak[i - 1];
    if (i) {
      const bek = (b.kalk - onc.var - b.yuru) / 60, hal = halAd(b.ih), ayni = onc.inN === b.binN || A.ad[onc.inN] === A.ad[b.binN] && b.yuru < 90;
      satir(onc.var, 'point', 'wait', `${ekli(A.adi(onc.inN), 'de')} in`, b.siklik ? el('em', {}, ikon('check'), 'Sık geliyor, kaçırma derdi yok') : el('em', { 'data-hal': hal }, ikon(hal === 'yesil' ? 'clock' : 'uyari'), `${{ yesil: 'Yetişirsin', sari: 'Ucu ucuna', kirmizi: 'Zor' }[hal]}, ${bek >= 1 ? `${dakika(bek)} payın var` : 'payın yok'}`), el('small', {}, `${ayni ? 'Aynı yerden bineceksin' : `${dakika(b.yuru / 60)} yürü`}${b.ih < 0.97 && b.sonraki ? `. Kaçarsa sonraki ${st(b.sonraki.kalk)}` : ''}`));
    }
    satir(b.siklik ? null : b.kalk, aracTip(b.tip), aracTip(b.tip), A.adi(b.binN), el('small', { class: 'hat' }, hatIsaret(b.tip, kisaAd(b), 'kucuk'), el('span', {}, b.yonAd)), canliYazi(b, G), ...(b.tip === 'vapur' ? vapurYazi(b, G) : []),
      el('small', {}, `${b.tip === 'vapur' ? '' : `${b.durakSay} ${DURAK(b)}, `}${dakika((b.var - b.kalk) / 60)}${b.siklik ? `. ${String(Math.round(b.siklik * 10) / 10).replace('.', ',')} dakikada bir geliyor` : ''}`),
      ayrinti(i, [durakNo(b), i === 0 && !b.siklik && b.tip === 'otobus' && b.kalk - b.erken > 60 ? `Erken gelebilir, ${saatEk(st(b.erken))} durakta ol` : '', i === 0 && !b.siklik && b.sonraki ? `Sonraki ${st(b.sonraki.kalk)}` : ''].filter(Boolean).join('. ') || null, b.esler?.length ? `${b.esler.join(', ')} de aynı durağa gider` : null, b.tip === 'otobus' && !b.canli && b.gorulme < 0.85 ? `Bu saatlerde 10 seferin ${SI[Math.round(b.gorulme * 10)]} canlıda görünüyor. Otobüs yola çıkınca buradan göreceksin.` : null));
  });
  const z = y.bacak[y.bacak.length - 1], v = K.mod === 'var', erken = v ? (hedefSn() - y.var) / 60 : 0, gec = y.gec > y.var + 90 ? `Kötü ihtimalle ${st(y.gec)}` : '', sonAlt = [v ? (erken >= 1 ? `${dakika(erken)} erken varıyorsun` : erken < -1 ? `${dakika(-erken)} geç kalıyorsun` : 'Tam vaktinde') : `Toplam ${dakika((y.var - y.cik) / 60)}`, gec].filter(Boolean).join('. ');
  if (y.sonYuru > 45) satir(z.var, 'point', 'dashed', `${ekli(A.adi(z.inN), 'de')} in`, el('small', {}, `${dakika(y.sonYuru / 60)} yürü`), K.nereye.tur === 'konum' && !OZEL_YER.has(K.nereye.ad) ? yolBag(z.inN, K.nereye) : null);
  satir(y.var, 'pin', '', y.sonYuru > 45 ? buyuk(K.nereye.ad) : A.adi(z.inN), el('small', {}, sonAlt)); O.genisPlan?.(y, yerAc(K.nereden), yerAc(K.nereye)); $('#y-serit').replaceChildren(...L);
}
/** Vapurun uğradığı iskeleler ve bugün iptal edilen seferler */
function vapurYazi(b, G) {
  const A = O.A, q = A.tren(A.desen[b.p], G.tar)[b.no], L = []; if (q?.ugra?.length) L.push(el('small', {}, `${q.ugra.map(u => A.ad[u]).join(' ve ')} iskelesine uğrar`));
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
  const m = `${st(y.var)} gibi ${adEk(K.nereye, 'de')} olurum. ${saatEk(st(y.cik))} ${adEk(K.nereden, 'den')} çıkıyorum: ${y.bacak.map(ad).join(', sonra ')}.`, b = $('#y-paylas');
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
async function yolla(baslik, m, b) { b = b.querySelector('.ad'); const eski = b.textContent; if (TEL?.paylas) { TEL.paylas(baslik, m); return; } try { if (navigator.share) await navigator.share({ text: m }); else { await navigator.clipboard.writeText(m); yazi(b, 'Kopyalandı'); setTimeout(() => yazi(b, eski), 2200); } } catch { /* vazgeçti */ } }
function tarifGonder() { const y = S[sec]; if (y) yolla('Yol tarifini gönder', tarifYaz(y), $('#y-tarif')); }
/** Android: çıkma vaktini haber ver */
function haber(y, G) {
  if (!TEL?.cikBaslat) return; const d = JSON.parse(TEL.takip() || 'null'), cik = d?.mod === 'cik', b = $('#y-haber-dugme'), ilk = y.bacak[0], im = `${cik}${!!d}`; $('#y-haber').hidden = false;
  if (b.dataset.im !== im) { b.dataset.im = im; b.className = `primary bell${d ? ' set' : ''}`; b.replaceChildren(ikon(d ? 'check' : 'bell'), cik ? 'Hatırlatmayı kapat' : d ? 'Takibi bitir' : 'Çıkışımı hatırlat'); }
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
