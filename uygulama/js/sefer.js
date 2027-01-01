// Sefere yetiş: kalkacağı saati bildiğin otobüs, tren ya da vapur. Şimdi çıksan yetişir misin, en geç kaçta çıkmalısın?
import { $, el, TEL, yazi, bellek, konumAl, dakika, saatEk, UNDE, ikon, hatIsaret, kalkisSatiri } from './ortak.js';
import { saatYaz, zaman } from './hesap.js';
import { tarifeGun, TUR } from './ag.js';
import { yonAnahtar } from './plan.js';
import { makasCiz } from './makas.js';
import { yerSec, yerYap, altYazi, merkez, konumSakla, listeSatiri, turSim, aramaKutusu } from './sec.js';
import { yerAc, durakAd, adEk, buyuk, canliKoy, haberSoz, cikisSatiri, menuDugme } from './yolculuk.js';
import { vapurYolu } from './yolda.js';

let O, goz = null, konumT = 0, konumY = null, panoIm = '', saatIm = '';      // goz: bakılan durak (sefer daha seçilmedi)
const GUNSN = 86400e3, UZAK = 25 * 60, st = sn => saatYaz(sn / 60), halAd = p => (p >= 0.88 ? 'yesil' : p >= 0.4 ? 'sari' : 'kirmizi');
/** nereden: yer ya da null (bulunduğum yer); sec: {ad, kod, yon, bas, son, gun} */
const K = { nereden: null, sec: null, son: [], ...(bellek.oku().sefer || {}) }; if (K.sec?.gun) K.sec.gun = 0; const sakla = () => bellek.yaz({ sefer: K });
export function seferOrtam(ortam) { O = ortam; }

const dugumler = y => y.kod.map(k => (typeof k === 'number' ? O.A.sira.get(k) : O.A.ist[k])).filter(i => i !== undefined);
/** Bugünden g gün sonrası: {bas: o günün 00.00'ı (ms), simdi: o güne göre şu an (saniye), tar, g} */
function gun(g = 0, t = Date.now()) { const s = zaman(t).dk * 60, bas = t - s * 1000 + g * GUNSN; return { bas, g, simdi: (t - bas) / 1000, tar: tarifeGun(bas + 12 * 3600e3) }; }
/** Planlayıcıyı bu ekranın gününe göre ayarlayıp iş bitince eski hâline bırakır */
function yalitik(G, f) {
  const { A, P } = O, e = [P.canli, P.simdi, P.baskaGun, A.cuma, A.bugun, A.gunAd]; A.gunKoy(G.bas + 12 * 3600e3); canliKoy(G);
  try { return f(); } finally { [P.canli, P.simdi, P.baskaGun, A.cuma, A.bugun, A.gunAd] = e; }
}
const oto = yon => yon[0] === 'o', hatNo = yon => (oto(yon) ? +yon.slice(1).split('-')[0] : 0), hatYon = yon => +yon.split('-')[1];
const aracAd = yon => (oto(yon) ? String(hatNo(yon)) : yon[0] === 'v' ? 'Vapur' : 'İZBAN'), tur = yon => (oto(yon) ? 'otobus' : yon[0] === 'v' ? 'vapur' : 'izban');
/** Yönün adı: tabelada kısa, cümlede uzun */
function yonAd(yon) { const A = O.A; if (oto(yon)) return A.yonAd(hatNo(yon), hatYon(yon)); if (yon[0] === 'v') return A.ad[A.ist[`4-${yon.slice(1)}`]]; return yon === 'ik' ? 'Aliağa' : 'Selçuk'; }
const yonUzun = yon => (yon[0] === 'v' ? `${yonAd(yon)} vapuru` : yon[0] === 'i' ? (yon === 'ik' ? 'Karşıyaka, Menemen, Aliağa yönü' : 'Alsancak, Havalimanı, Selçuk yönü') : `${yonAd(yon)} yönü`);

/* ---------- Nereden ---------- */
const burada = () => (konumY && Date.now() - konumT < 600e3 ? konumY : null);
/** Kişinin olduğu yer: seçtiği yer, yoksa bulunduğu nokta, o da yoksa evi */
function neredenY() { return K.nereden || burada() || bellek.oku().yerler?.Ev || null; }
async function konumla(sessiz = false) {
  const p = await konumAl(sessiz ? 8000 : 15000); if (!p) return false; konumSakla(p); konumT = Date.now(); konumY = { ad: 'Bulunduğum yer', tur: 'konum', e: Math.round(p.coords.latitude * 1e5) / 1e5, b: Math.round(p.coords.longitude * 1e5) / 1e5 }; if (!K.konum) { K.konum = 1; sakla(); } return true;
}
/** Yürüdükçe süre kısalsın: ekran açıkken konum yarım dakikada bir yenilenir (izin daha önce verildiyse) */
let zaten = false, bosYenile = null; async function tazele() { if (zaten || document.hidden || document.body.dataset.ekran !== 'sefer' || !K.konum || K.nereden || Date.now() - konumT < 28e3) return; zaten = true; const ilk = !burada(); if (await konumla(true)) K.sec ? ciz() : ilk && bosYenile?.(); else konumT = Date.now() - 1; zaten = false; }
setInterval(tazele, 5000);

/* ---------- Açılış: yakından kalkanlar ---------- */
/** Bir durak kümesinden geçen yönler: [[yön, düğüm]], her yön en yakın durağından */
function yonler(N) { const M = new Map(), A = O.A; for (const i of N) for (const [p, j] of A.gecen(i)) { const d = A.desen[p]; if (d.tip === 'sik' || j === d.N.length - 1 || (d.tip === 'oto' && N.length > 3 && d.S[d.S.length - 1] - d.S[j] < 1500)) continue; const y = yonAnahtar(A, p);      // son durağına bir iki durak kalmış otobüse binilmez
      if (!M.has(y)) M.set(y, i); } return [...M]; }
/** Yürünemeyecek kadar uzaktaki durağa araçla en erken varış (saniye); yol yoksa sonsuz. Dakikada bir yeniden bakılır */
const erkenB = new Map();
function enErken(i, G, Y) { const k = `${i}|${G.g}|${Math.floor(G.simdi / 60)}|${Math.round(Y.x ?? Y.dugum?.[0])}`; if (!erkenB.has(k)) { if (erkenB.size > 60) erkenB.clear(); const S = O.P.cikis(Y, { ad: '', dugum: [i] }, G.simdi, G.tar, 1); erkenB.set(k, S.length ? Math.min(...S.map(y => y.gec || y.var)) : Infinity); } return erkenB.get(k); }
/** Panoda önce hepsi değil, işe yarayanlar: vapur ve tren kaybolmasın diye en çok dördü, kalanı en yakın kalkan otobüsler */
function ayikla(R, n = 9) { if (R.length <= n) return R; const ray = R.filter(q => !oto(q.yon)).slice(0, 4), o = R.filter(q => oto(q.yon)).slice(0, n - ray.length); return [...ray, ...o].sort((a, b) => a.s.kalk - b.s.kalk); }
/** Bir yönün yetişilebilecek ilk seferi; hiçbirine yetişilmiyorsa ilk kalkacak olan */
function ilkSefer(i, yon, Y, G) {
  const L = O.P.kalkanlar([i], yon, G.tar).filter(s => s.kalk > G.simdi - 20 && s.kalk < G.simdi + 5400).slice(0, 5); let ilk = null; if (Y && L.length && O.P.yayan(Y, i) > UZAK) { const v = enErken(i, G, Y) + 60, s = L.find(s => s.kalk >= v); return { s: s || L[0], r: { p: s ? 1 : 0 }, i, yon }; }
  for (const s of L) { const r = Y ? O.P.yetis(Y, s, G.tar, G.simdi, 60) : null; if (!r) return { s, r, i, yon }; ilk = ilk || { s, r, i, yon }; if (r.p >= 0.4) return { s, r, i, yon }; } return ilk; }
function satirlar(R) { return R.map(({ s, r, i, yon }) => { const t = st(s.kalk), h = r ? halAd(r.p) : null; return kalkisSatiri({ tip: tur(yon), no: oto(yon) ? hatNo(yon) : '', ad: yon[0] === 'i' ? `${s.son} treni` : yonUzun(yon), alt: O.A.adi(i), saat: t, hal: h, etiket: `${t}, ${aracAd(yon)}, ${yonUzun(yon)}, ${O.A.adi(i)}${r ? `, ${{ yesil: 'yetişirsin', sari: 'ucu ucuna', kirmizi: 'yetişemezsin' }[h]}` : ''}`, f: () => sec([i], yon, s.bas, s.son) }); }); }
const sayfaBasi = (ad, geri, sag = null) => el('div', { class: 'pageHead' }, el('button', { type: 'button', class: 'round', 'aria-label': 'Geri dön', onclick: geri }, ikon('back')), el('h1', {}, ad), sag || menuDugme());
function yakinlar() {
  const Y = neredenY(), G = gun(); if (!Y) return null; const y = yerAc(Y), A = O.A, [x, z] = O.P.konum(y);
  return yalitik(G, () => yonler([...(y.dugum || []), ...A.cevre(x, z, 950).sort((a, b) => a[1] - b[1]).map(q => q[0])]).map(([yon, i]) => ilkSefer(i, yon, y, G)).filter(q => q && !(q.r?.p < 0.12)).sort((a, b) => a.s.kalk - b.s.kalk));
}
let suz = '';      // listede yalnız bir tür: o, i, v
export function kurEkran() {
  const k = $('#sefer'); if (!k) return; saatIm = ''; panoIm = ''; bosYenile = null; k.className = 'ekran sayfa'; if (!O.A) { k.replaceChildren(sayfaBasi('Seferim belli', () => O.git('yol')), el('p', { class: 'soluk' }, 'Saatler yükleniyor.')); O.agHazir.then(() => { if (document.body.dataset.ekran === 'sefer') kurEkran(); }); return; }
  yandaIm = ''; if (K.sec && dugumler(K.sec).length) { kararEkran(k); return; } O.yandaGoster?.(null); if (goz) { durakEkran(k); return; }
  const [giris, kutu] = aramaKutusu({ placeholder: 'Hat, durak ya da iskele ara', 'aria-label': 'Hat numarası, durak ya da iskele' }), pano = el('ul', { class: 'liste kalkislar' }), ust = el('div', { class: 'liste-ust' }), liste = el('ul', { class: 'liste' }), durum = el('p', { class: 'soluk', role: 'status' }), dug = el('button', { type: 'button', class: 'secondary', hidden: true }, ikon('location'), 'Yakınımdan ne kalkıyor?'), cok = el('button', { type: 'button', class: 'secondary', hidden: true, onclick: () => { hepsi = true; bos(); } }, 'Hepsini göster'); let hepsi = false;
  const turler = el('div', { class: 'modes turler', role: 'group', 'aria-label': 'Araç türü' }, [['o', 'bus', 'Otobüs'], ['i', 'train', 'İZBAN'], ['v', 'ferry', 'Vapur']].map(([h, s, ad]) => el('button', { type: 'button', class: `mode${suz === h ? ' selected' : ''}`, 'aria-pressed': String(suz === h), onclick: e => { suz = suz === h ? '' : h; for (const b of turler.children) { const v = b === e.currentTarget && !!suz; b.classList.toggle('selected', v); b.setAttribute('aria-pressed', String(v)); } hepsi = false; bos(); } }, ikon(s), ad)));
  const baslik = (a, b) => ust.replaceChildren(el('h2', {}, a), el('span', {}, b)), bos = () => {
    const T = yakinlar(), R = T && suz ? T.filter(q => q.yon[0] === suz) : T, Y = neredenY(); turler.hidden = !T?.length; ust.hidden = pano.hidden = !R?.length; dug.hidden = !!burada();
    if (R?.length) { baslik(Y.ad === 'Bulunduğum yer' ? 'Yakınından kalkanlar' : `${buyuk(adEk(Y, 'den'))} yetişilenler`, 'Kalkış'); pano.replaceChildren(...satirlar(hepsi ? R.slice(0, 30) : ayikla(R))); } cok.hidden = hepsi || !(R?.length > 9);
    yazi(durum, R?.length ? '' : T?.length ? 'Bu türden bir buçuk saat içinde yetişebileceğin sefer yok.' : R && Y.ad === 'Bulunduğum yer' ? 'Yakınında bir buçuk saat içinde kalkan sefer yok. Hattını ya da durağını yaz.' : '');
    liste.replaceChildren(...(K.son.length ? [el('li', { class: 'ara-baslik' }, el('h2', {}, 'Son baktıkların'))] : []), ...K.son.map(q => { const li = listeSatiri(hatIsaret(tur(q.yon), oto(q.yon) ? hatNo(q.yon) : '', oto(q.yon) ? '' : 'tekSimge'), yonUzun(q.yon), q.ad, () => { K.sec = { ...q, bas: null, gun: 0 }; sakla(); kurEkran(); scrollTo(0, 0); }); return li; }));
  };
  const ara = () => {
    const q = giris.value.trim(); if (!q) { bos(); return; } turler.hidden = dug.hidden = cok.hidden = true; const A = O.A;
    if (/^\d+$/.test(q)) {
      const H = A.ara(q, 1).hat.slice(0, 5), G = gun(), R = []; for (const h of H) for (const y of Object.keys(h.yon)) R.push([h.no, +y]); ust.hidden = pano.hidden = !R.length; baslik('Yönünü seç', 'İlk duraktan'); liste.replaceChildren(); yazi(durum, R.length ? '' : 'Böyle bir hat yok.');
      pano.replaceChildren(...R.map(([h, y]) => { const s = O.P.a.kalkis(h, y, G.tar).find(k => k >= G.simdi / 60), t = s === undefined ? '' : saatYaz(s); return kalkisSatiri({ tip: 'otobus', no: h, ad: `${A.yonAd(h, y)} yönü`, saat: t, etiket: `${h}, ${A.yonAd(h, y)} yönü`, f: () => hatSec(h, y) }); })); return;
    }
    ust.hidden = pano.hidden = true; const L = A.ara(q, 16, merkez(O)).yer; yazi(durum, L.length ? '' : 'Bu adla bir durak, istasyon ya da iskele bulamadım.');
    liste.replaceChildren(...L.map(y => listeSatiri(turSim(y.tur), A.adi(y.dugum[0]), altYazi(A, y), () => { goz = yerYap(A, y); kurEkran(); scrollTo(0, 0); })));
  };
  let zs; giris.oninput = () => { clearTimeout(zs); zs = setTimeout(ara, 90); }; giris.onkeydown = e => { if (e.key === 'Enter') giris.blur(); };
  dug.onclick = async () => { yazi(durum, 'Konumun alınıyor.'); dug.disabled = true; const v = await konumla(); dug.disabled = false; if (!v) { yazi(durum, 'Konum alınamadı. Konum iznini aç ya da hattını yaz.'); return; } K.nereden = null; sakla(); bos(); };
  k.replaceChildren(sayfaBasi('Seferim belli', () => O.git('yol')), el('p', { class: 'giris' }, 'Saatini bildiğin otobüsü, treni ya da vapuru seç. En geç kaçta çıkman gerektiğini söyleyelim.'), kutu, turler, ust, pano, cok, durum, dug, liste); bos(); bosYenile = () => { if (giris.isConnected && !giris.value) bos(); }; O.cubuk(); tazele();
}
/** Seçilen durak, istasyon ya da iskeleden kalkanlar */
function durakEkran(k) {
  const D = dugumler(goz), G = gun(), Y = yerAc(neredenY()), pano = el('ul', { class: 'liste kalkislar' }), durum = el('p', { class: 'soluk' }), geri = () => { goz = null; kurEkran(); };
  const R = yalitik(G, () => yonler(D).map(([yon, i]) => ilkSefer(i, yon, Y, G)).filter(Boolean).sort((a, b) => a.s.kalk - b.s.kalk)), sik = D.some(i => O.A.gecen(i).some(([p]) => O.A.desen[p].tip === 'sik'));
  pano.replaceChildren(...satirlar(R.slice(0, 14))); yazi(durum, R.length ? '' : sik ? 'Metro ve tramvay birkaç dakikada bir geliyor. Birini kaçırırsan sıradakine binersin.' : 'Buradan bir buçuk saat içinde kalkan sefer yok.');
  k.replaceChildren(sayfaBasi('Seferim belli', geri), el('div', { class: 'stopTitle' }, el('div', {}, el('h2', {}, goz.ad), el('p', {}, 'Binmek istediğin sefere dokun.'))), el('div', { class: 'liste-ust', hidden: !R.length }, el('h2', {}, 'Buradan kalkanlar'), el('span', {}, 'Kalkış')), pano, durum); O.cubuk(); for (const i of D) O.vapur?.sor(i);
}
/** Hat ve yön seçildi: bulunduğun yere en yakın durağından */
function hatSec(h, y, bas = null, g = 0) {
  const A = O.A, d = A.desen[A.hatlar[h].yon[y]], Y = yerAc(neredenY()), N = [...d.N].slice(0, -1); let i = N[0];
  if (Y) { let en = 1e9; for (const q of N) { const w = O.P.yayan(Y, q); if (w < en) { en = w; i = q; } } if (en > 3 * 3600) i = N[0]; } sec([i], `o${h}-${y}`, bas, d.son, g); K.sec.en = 1; sakla();
}
/** Bir seferi seçer ve ekranı açar. bas: ilk duraktan kalkış saniyesi, null ise yetişilebilen ilk sefer; kalk: panoda görünen geçiş saati, bas bilinmiyorsa ona en yakın sefer seçilir */
export function sec(D, yon, bas = null, son = '', g = 0, kalk = null) {
  const A = O.A; if (bas === null && kalk !== null) { const G = gun(g); yalitik(G, () => { const q = O.P.kalkanlar(D, yon, G.tar).sort((a, b) => Math.abs(a.kalk - kalk) - Math.abs(b.kalk - kalk))[0]; if (q) bas = q.bas; }); } K.sec = { ad: A.adi(D[0]), kod: D.map(i => (A.tur[i] ? `${A.tur[i]}-${A.kod[i]}` : A.kod[i])), yon, bas, son, gun: g }; const im = q => `${q.kod}|${q.yon}`; K.son = [{ ...K.sec, bas: null, gun: 0 }, ...K.son.filter(q => im(q) !== im(K.sec))].slice(0, 5); sakla(); goz = null;
  if (document.body.dataset.ekran !== 'sefer') O.git('sefer'); else kurEkran(); scrollTo(0, 0); O.C.bir = true;
}

/* ---------- Karar ---------- */
function kararEkran(k) {
  const s = K.sec, D = dugumler(s), T = Date.now(); for (const i of D) O.vapur?.sor(i); k.className = 'ekran'; const alan = (ad, ic) => el('label', { class: 'alan' }, el('span', {}, ad), ic);
  k.replaceChildren(
    el('section', { class: 'dark', id: 's-bas', 'data-hal': 'bos' }, el('div', { class: 'manzara', 'aria-hidden': 'true' }),
      el('div', { class: 'resultbar' }, el('button', { type: 'button', class: 'round', 'aria-label': 'Başka sefer seç', onclick: birak }, ikon('back')), el('span', { class: 'to seferAd' }, hatIsaret(tur(s.yon), oto(s.yon) ? hatNo(s.yon) : ''), el('span', {}, yonUzun(s.yon))), el('button', { type: 'button', class: 'round', 'aria-label': 'Başka sefer seç', onclick: birak }, ikon('edit'))),
      el('div', { 'aria-live': 'polite' }, el('h1', { id: 's-karar', 'data-en': 46 }), el('p', { id: 's-cumle' }))),
    el('div', { class: 'paper' }, el('div', { id: 's-makas', class: 'makas', 'aria-hidden': 'true' }),
      el('div', { id: 's-haber', hidden: true }, el('button', { type: 'button', class: 'primary bell', id: 's-haber-dugme' }), el('p', { class: 'soluk orta', id: 's-haber-yazi', role: 'status' })),
      el('div', { class: 'secim' }, el('button', { type: 'button', class: 'alan', onclick: neredenSec }, el('span', {}, 'Nereden'), el('b', { id: 's-nereden' }), ikon('down')), alan(s.yon[0] === 'v' ? 'İskele' : oto(s.yon) ? 'Bineceğin durak' : 'İstasyon', el('select', { id: 's-durak' })), alan('Gün', el('select', { id: 's-gun' }))),
      el('div', { id: 's-uzak', hidden: true }, el('div', { class: 'liste-ust' }, el('h2', {}, 'Oraya araçla'), el('span', {}, 'Varış')), el('ul', { class: 'liste', id: 's-uzak-pano' })),
      el('h2', { id: 's-saat-ad' }), el('p', { class: 'soluk', id: 's-saat-not' }), el('div', { class: 'saatler', id: 's-saatler' }),
      el('div', { class: 'extras' }, el('button', { type: 'button', class: 'quick', onclick: bindim }, ikon(oto(s.yon) ? 'bus' : s.yon[0] === 'v' ? 'ferry' : 'train'), el('span', { class: 'ad' }, oto(s.yon) ? 'Bu otobüse bindim' : s.yon[0] === 'v' ? 'Bu vapura bindim' : 'Bu trene bindim'), ikon('right', 'push')), el('button', { type: 'button', class: 'quick', onclick: () => O.durakAc({ ad: K.sec.ad, tur: 'dugum', kod: K.sec.kod }) }, ikon('stop'), el('span', { class: 'ad' }, 'Durağın bütün kalkışları'), ikon('right', 'push'))), el('p', { id: 's-dipnot', class: 'dipnot' })));
  durakSecKur(); $('#s-gun').replaceChildren(...[0, 1, 2, 3, 4, 5, 6].map(i => el('option', { value: i, selected: i === (s.gun || 0) }, i === 0 ? 'Bugün' : i === 1 ? 'Yarın' : new Date(T + i * GUNSN).toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' }))));
  $('#s-gun').onchange = e => { K.sec.gun = +e.target.value; saatIm = ''; ciz(); }; ciz(); O.oturt($('#s-karar')); tazele();
}
const birak = () => { K.sec = null; goz = null; sakla(); kurEkran(); scrollTo(0, 0); };
async function neredenSec() { const y = await yerSec(O, { hangi: 'nereden', baslik: 'Nereden çıkıyorsun?', simdi: neredenY() }); if (y) { if (y.ad === 'Bulunduğum yer') { K.nereden = null; K.konum = 1; konumY = y; konumT = Date.now(); } else K.nereden = y; sakla(); if (K.sec?.en && oto(K.sec.yon)) { hatSec(hatNo(K.sec.yon), hatYon(K.sec.yon), K.sec.bas, K.sec.gun || 0); return; } } O.git('sefer', false); }      // durağı kendisi seçmediyse yeni yerin en yakını
/** Binilebilecek duraklar: otobüste hattın durakları, trende istasyonlar, vapurda aynı yere giden iskeleler */
function durakSecKur() {
  const A = O.A, s = K.sec, simdi = dugumler(s)[0], N = []; A.desen.forEach((d, p) => { if (d.tip !== 'sik' && yonAnahtar(A, p) === s.yon) d.N.forEach((i, j) => { if (j < d.N.length - 1 && !N.includes(i)) N.push(i); }); });
  if (!oto(s.yon) && s.yon[0] === 'i') { const I = O.V.izban.ist.map(q => A.ist[`1-${q[0]}`]), sira = s.yon === 'ig' ? I : I.reverse(); N.sort((a, b) => sira.indexOf(a) - sira.indexOf(b)); }
  $('#s-durak').replaceChildren(...N.map(i => el('option', { value: i, selected: i === simdi }, A.ad[i]))); $('#s-durak').onchange = e => sec([+e.target.value], s.yon, s.bas !== null && oto(s.yon) ? s.bas : null, s.son, s.gun || 0);
}
function bindim() { const s = secili; if (!s) return; if (oto(K.sec.yon)) O.hatAc(hatNo(K.sec.yon), hatYon(K.sec.yon)); else O.rayAc(s.p, s.bas, s.bin); }

let secili = null, sonR = null, sonG = null, uzakIm = '', uzakL = [];
/** Kişinin seçtiği sefer; canlı otobüs varsa kalkışı birkaç dakika oynamış olabilir */
function bulSefer(L, s, G, Y) {
  if (s.bas !== null && s.bas !== undefined) {
    const es = q => !s.son || q.son === s.son || oto(s.yon), yakin = [...L].filter(es).sort((a, b) => Math.abs(a.bas - s.bas) - Math.abs(b.bas - s.bas))[0]; if (yakin && Math.abs(yakin.bas - s.bas) < 420) return yakin; if (G.g || s.bas > G.simdi) return yakin || null;
    // Seçilen sefer artık listede yok: ya kalktı ya da yola çıktığı canlıda görünmüyor
    const o = L[0] || kalipSefer(s); if (!o) return null; const d = O.A.desen[o.p]; if (!oto(s.yon)) return { ...o, bas: s.bas, kalk: s.bas + o.kalk - o.bas, son: s.son, gecti: true }; const kalk = s.bas + O.P.kat(d.k, s.bas, G.tar) * d.M[o.bin] * (o.bin ? 1 : 0); return { ...o, K: s.bas, bas: s.bas, kalk, ...(kalk > G.simdi + 30 ? { yok: true } : { gecti: true }) };
  }
  if (G.g) { const saat = G.simdi + G.g * 86400; return L.find(q => q.kalk >= saat) || L[0] || null; }
  const uz = Y && L.length && O.P.yayan(Y, O.A.desen[L[0].p].N[L[0].bin]) > UZAK ? enErken(O.A.desen[L[0].p].N[L[0].bin], G, Y) + 60 : 0; if (uz) return L.find(q => q.kalk >= uz) || L.find(q => q.kalk > G.simdi) || null;
  for (const q of L) { if (q.kalk < G.simdi - 20) continue; if (!Y || O.P.yetis(Y, q, G.tar, G.simdi, 60).p >= 0.85) return q; } return L.find(q => q.kalk > G.simdi) || null;
}
/** O yönün o duraktan geçen düzeni; günün seferleri bitmişse de bilinsin */
function kalipSefer(s) { for (const i of dugumler(s)) for (const [p, bin] of O.A.gecen(i)) if (yonAnahtar(O.A, p) === s.yon && bin < O.A.desen[p].N.length - 1) return { p, bin }; return null; }
/** Tablette yandaki harita: bineceğin durak, oraya yürüyüş ve otobüsün yolu */
let yandaIm = '';
function yanda(i, Y0, Y, q) {
  const A = O.A, y = K.sec.yon, b = Y && O.P.konum(Y), im = `${i}|${y}|${b ? b.map(Math.round) : ''}`; if (im === yandaIm || !O.yandaGoster) return; yandaIm = im; const n = [A.X[i], A.Y[i]];
  const gemi = q && y[0] === 'v' ? [{ tip: 'vapur', dis: true, P: vapurYolu(A, [i, ...(q.ugra || []), A.desen[q.p].N[1]]).map(z => [z.x, z.y]) }] : [];
  O.yandaGoster({ par: [...gemi, { tip: 'yuru', P: [b || n, n] }], nok: [...(b ? [[...b, Y0.ad, 'uc']] : []), [...n, A.adi(i), 'bin']], hat: hatNo(y), yon: oto(y) ? hatYon(y) : 0, baslik: oto(y) ? `${hatNo(y)}, ${yonUzun(y)}` : y[0] === 'i' ? `İZBAN, ${yonUzun(y)}` : yonUzun(y), alt: buyuk(durakAd(i, 'den')) });
}
export function ciz() {
  if (!O?.A || document.body.dataset.ekran !== 'sefer' || !K.sec || !$('#s-karar')) return; const s = K.sec, G = gun(s.gun || 0), Y0 = neredenY(), Y = yerAc(Y0), D = dugumler(s); sonG = G;
  yalitik(G, () => {
    const L = O.P.kalkanlar(D, s.yon, G.tar), q = secili = bulSefer(L, s, G, Y), r = sonR = q && Y && !q.gecti && !q.yok ? O.P.yetis(Y, q, G.tar, G.simdi) : null, son = q ? L.filter(x => x.kalk > Math.max(q.kalk, G.simdi) + 45) : []; let sonra = null; if (Y && !G.g) for (const x of son.slice(0, 8)) { const w = O.P.yetis(Y, x, G.tar, G.simdi, 60); if (w.p >= 0.85) { sonra = { x, w }; break; } }
    const [k, c, h] = karar(q, r, sonra, G, Y0, Y); O.basYaz($('#s-bas'), h); if ($('#s-karar').textContent !== k) { $('#s-karar').textContent = k; O.oturt($('#s-karar')); } yazi($('#s-cumle'), c); O.cubuk();
    yazi($('#s-nereden'), Y0 ? Y0.ad : 'Seç'); makasYaz(q, r, G); saatler(L, q, G, Y); yanda(q ? O.A.desen[q.p].N[q.bin] : D[0], Y0, Y, q); uzak(q, r, G, Y); haber(q, r, G, son[0]);
    yazi($('#s-dipnot'), `${O.tarifeYazi()}${oto(s.yon) ? ', duraktan geçiş saati kendi modelimizden. Otobüs yola çıkınca canlı yerine bakılır.' : '.'} Yürüyüş haritadaki uzaklıktan hesaplanıyor; ışıkta beklersen uzar, o yüzden pay bırakıyoruz.${s.yon[0] === 'v' ? vapurNot(D[0], G) : ''} Veri: İzmir Büyükşehir Belediyesi Açık Veri Portalı.`);
  });
}
function vapurNot(i, G) { const t = O.vapur?.bakildi(i); if (G.g || !t) return ''; const n = O.vapur.iptaller(i).length; return n ? ` Belediye bu iskeleden bugün ${n} seferi iptal etti.` : ` İptal bildirilmemiş, ${saatEk(saatYaz(zaman(t).dk))} bakıldı.`; }
/** "18.40 vapuru", "18.40 treni", "18.40 otobüsü". Otobüs ilk duraktan kalkış saatiyle, tren bu istasyondaki saatiyle anılır */
const seferAd = q => `${st(K.sec.yon[0] === 'i' ? q.kalk : q.bas)} ${K.sec.yon[0] === 'v' ? 'vapuru' : oto(K.sec.yon) ? 'otobüsü' : 'treni'}`;
function karar(q, r, sonra, G, Y0, Y) {
  const s = K.sec, i = dugumler(s)[0], v = s.yon[0] === 'v', ara = oto(s.yon) && q?.bin > 0;
  const ipt = v && !G.g ? O.vapur?.iptaller(i, O.A.ist[`4-${s.yon.slice(1)}`]).find(x => Math.abs(x.t - s.bas) < 60) : null, son = sonra ? ` Sıradaki ${st(sonra.x.kalk)}, ${sonra.w.enGec - G.simdi > 90 ? `${saatEk(st(sonra.w.enGec))} çıkman yeter` : 'hemen çıkarsan yetişirsin'}.` : '';
  if (!q) return ['Sefer yok', `${G.g ? 'O gün' : 'Bugün'} ${durakAd(i, 'den')} bu yöne ${G.g ? 'sefer yok' : 'başka sefer kalmadı'}.`, 'bos'];
  if (q.gecti && !ipt) return ['Kaçtı', `${buyuk(seferAd(q))} ${ara ? 'geçti' : 'kalktı'}.${son || ' Bugün başka sefer yok.'}`, 'kirmizi'];
  if (q.yok) return ['Görünmüyor', `${buyuk(seferAd(q))} ilk duraktan kalkmış olmalı ama canlıda yok. Yapılmamış da olabilir, yeri gelmiyor da. Tarifeye göre ${st(q.kalk)} gibi burada olur.${son}`, 'sari'];
  if (ipt && s.bas !== null) return ['İptal', `Belediye ${st(ipt.t)} vapurunu bugün iptal etti${ipt.neden ? `: ${ipt.neden.replace(/\.$/, '')}` : ''}.${son}`, 'kirmizi'];
  if (!r) return [st(q.kalk), `${buyuk(durakAd(i, 'den'))}${ara ? ` geçiş, ilk duraktan ${st(q.bas)}` : ''}. Yetişir misin, bakmam için nereden çıkacağını seç.`, 'bos'];
  const kal = q.kalk - G.simdi, d = (r.enGec - G.simdi) / 60, yer = buyuk(adEk(Y0, 'den')), yol = r.yuru < 50 ? `Zaten ${durakAd(i, 'de')}sin`.replace(/([aıou])sin$/, '$1sın') + '.' : `${yer} ${durakAd(i, 'e')} ${dakika(r.yuru / 60)} yürüyüş.`, gecis = ara ? ` Otobüs ${st(r.kalk)} gibi orada olur.` : '', icin = ara ? '' : `${seferAd(q)} için `;
  const bek = r.bekliyor === false ? ' İlk durakta otobüs görünmüyor, sefer gecikebilir ya da gelmeyebilir.' : r.gelme < 0.8 && !G.g && kal < 3600 && !r.canli ? ' Bu saatte bazı seferler canlıda görünmüyor.' : '';
  if (!G.g && kal < -20 && !r.canli) return ['Kaçtı', `${buyuk(seferAd(q))} kalktı.${son || ' Bugün başka sefer yok.'}`, 'kirmizi'];
  if (r.yuru > UZAK) { const y = uzakPlan(q, r, G, Y); if (y) { const e = (y.cik - G.simdi) / 60, ilk = y.bacak[0]; return [e < 1.5 && !G.g ? 'Şimdi çık' : `${saatEk(st(y.cik))} çık`, `${r.yuru < 5400 ? `Yürüyerek ${dakika(r.yuru / 60)} sürer. ` : ''}${ilk.siklik ? buyuk(ilk.hatAd) : `${st(ilk.kalk)} ${ilk.tip === 'otobus' ? `${ilk.hat} numarayla` : ilk.tip === 'vapur' ? 'vapuruyla' : 'treniyle'}`}${ilk.siklik ? ' ile' : ''} ${saatEk(st(y.var))} oradasın, ${st(q.bin ? r.kalk : q.bas)} ${v ? 'vapuruna' : oto(s.yon) ? 'otobüsüne' : 'trenine'} ${dakika((r.erken - y.var) / 60)} kalıyor.`, halAd(y.p)]; } if (d < 0) { const v = G.g ? Infinity : enErken(i, G, Y), s2 = v < Infinity && O.P.kalkanlar([i], s.yon, G.tar).find(x => x.kalk >= v + 60); return ['Yetişemezsin', v < Infinity ? `Şimdi çıksan araçla ${saatEk(st(v))} oradasın.${s2 ? ` ${st(s2.kalk)} seferine yetişirsin.` : ' O saatten sonra sefer yok.'}` : `Yürüyerek ${dakika(r.yuru / 60)} sürer, araçla da bu saate yetişilmiyor.`, 'kirmizi']; } }
  if (G.g || d >= 90) return [`${saatEk(st(r.enGec))} çık`, `${ara ? '' : `${buyuk(seferAd(q))} için. `}${yol}${gecis} Birkaç dakika da pay bıraktım.${bek}`, 'yesil'];
  if (d >= 1.5) return ['Yetişirsin', `${buyuk(`${icin}en geç ${saatEk(st(r.enGec))} çık`)}, ${dakika(Math.floor(d))} vaktin var. ${yol}${gecis}${bek}`, bek && r.bekliyor === false ? 'sari' : 'yesil'];
  const kac = ` ${ara ? 'Otobüs' : v ? 'Vapur' : oto(s.yon) ? 'Otobüs' : 'Tren'} ${kal < 45 ? 'hemen şimdi' : `${dakika((ara ? r.kalk - G.simdi : kal) / 60)} sonra`} ${ara ? 'durakta' : 'kalkıyor'}.`;
  if (r.p >= 0.88) return ['Şimdi çık', `Hemen çıkarsan yetişirsin. ${yol}${kac}${bek}`, 'yesil'];
  if (r.p >= 0.4) return ['Ucu ucuna', `Hemen çık, hızlı yürü. ${yol}${kac} Böyle 10 seferin ${UNDE[Math.max(1, Math.min(9, Math.round(r.p * 10)))]} yetişilir.${sonra ? ` Kaçırırsan ${st(sonra.x.kalk)} var.` : ''}`, 'sari'];
  return ['Yetişemezsin', `${yol}${kac}${son || ' Bugün başka sefer yok.'}`, 'kirmizi'];
}
function makasYaz(q, r, G) {
  const k = $('#s-makas'), kal = r ? (r.kalk - G.simdi) / 60 : 0, yu = r ? r.yuru / 60 : 0, var_ = !!r && !G.g && !q.gecti && kal > 0.3 && kal < 62 && yu >= 1 && yu <= 45; k.hidden = !var_; if (!var_) return;
  makasCiz(k, { ust: { en: -0.13 * yu, orta: 0, gec: 0.13 * yu }, yu, alt: kal, altYazi: st(q.bin ? r.kalk : q.bas), im: 'yaya', isaret: e => { e.className = 'isaret yaya'; e.replaceChildren(ikon('walk')); } });
}
/** Durak uzaksa: oraya araçla nasıl gidilir. Dakikada bir yeniden bakılır */
function uzakPlan(q, r, G, Y) {
  const im = `${q.p}|${q.bin}|${q.bas}|${G.g}|${Math.floor(G.simdi / 60)}|${Math.round(r.erken / 60)}|${Y.ad}|${Y.x}`; if (im !== uzakIm) { uzakIm = im; uzakL = O.P.varis(Y, { ad: K.sec.ad, dugum: [O.A.desen[q.p].N[q.bin]] }, r.erken - 90, G.tar, { enErken: G.simdi - 45 }).filter(y => !y.bacak.some(b => b.p === q.p && b.inN === O.A.desen[q.p].N[q.bin])); }
  return uzakL.find(y => y.ana) || uzakL[uzakL.length - 1] || null;
}
function uzak(q, r, G, Y) {
  const k = $('#s-uzak'); if (!r || r.yuru <= UZAK || !Y || !uzakPlan(q, r, G, Y)) { k.hidden = true; return; } k.hidden = false; const im = uzakL.map(y => `${st(y.cik)}${st(y.var)}${halAd(y.p)}`).join(); if (im === panoIm) return; panoIm = im;
  $('#s-uzak-pano').replaceChildren(...uzakL.slice(-4).map(y => cikisSatiri(y, false, () => O.planla(K.nereden || neredenY(), { ad: K.sec.ad, tur: 'dugum', kod: K.sec.kod }, (r.erken - 90) / 60, G.g))));
}
/** Günün bütün seferleri; dokunulan seçilir */
function saatler(L, q, G, Y) {
  const s = K.sec, i = dugumler(s)[0], ara = oto(s.yon) && L[0]?.bin > 0, R = G.g ? L : L.filter(x => x.kalk > G.simdi - 900), ipt = s.yon[0] === 'v' && !G.g ? (O.vapur?.iptaller(i, O.A.ist[`4-${s.yon.slice(1)}`]) || []) : [], im = R.map(x => `${st(x.kalk)}${x.son}${x === q}${x.kalk < G.simdi}`).join() + ipt.length; if (im === saatIm) return; saatIm = im;
  yazi($('#s-saat-ad'), G.g ? 'O günün seferleri' : 'Kalan seferler'); const n = $('#s-saat-not'); n.hidden = !ara; if (ara) yazi(n, 'Büyük yazı bu duraktan geçişi, küçük yazı ilk duraktan kalkışı.');
  const alt = x => (ara ? st(x.bas) : s.yon[0] === 'i' ? x.son : x.ugra?.length ? `${O.A.ad[x.ugra[0]]} üzeri` : ''), kut = $('#s-saatler');
  const H = [...R.map(x => ({ t: x.kalk, x })), ...ipt.filter(x => x.t > G.simdi - 900).map(x => ({ t: x.t, ipt: x }))].sort((a, b) => a.t - b.t);
  kut.classList.toggle('genis', s.yon[0] === 'i' || R.some(x => x.ugra?.length)); kut.replaceChildren(...(H.length ? H.map(({ x, ipt: p, t }) => el('button', { type: 'button', class: p ? 'iptal' : x.kalk < G.simdi ? 'gecti' : '', 'aria-pressed': String(x === q || (p && Math.abs(s.bas - p.t) < 60)), onclick: () => { K.sec.bas = p ? p.t : x.bas; K.sec.son = p ? '' : x.son; sakla(); saatIm = ''; ciz(); scrollTo({ top: 0, behavior: 'smooth' }); } }, el('b', {}, st(t)), (p ? 'iptal' : alt(x)) ? el('small', {}, p ? 'iptal' : alt(x)) : null)) : [el('p', { class: 'soluk' }, 'Bugün başka sefer yok.')]));
}
/** Android: en geç çıkış vaktini haber ver */
function haber(q, r, G, sonraki) {
  const k = $('#s-haber'); if (!TEL?.cikBaslat || !r || r.enGec - G.simdi < 90 || r.yuru > UZAK) { k.hidden = true; return; } k.hidden = false; const d = JSON.parse(TEL.takip() || 'null'), cik = d?.mod === 'cik', b = $('#s-haber-dugme'), A = O.A, D = A.desen[q.p], i = D.N[q.bin];
  const im = `${cik}${!!d}`; if (b.dataset.im !== im) { b.dataset.im = im; b.className = `primary bell${d ? ' set' : ''}`; b.replaceChildren(ikon(d ? 'check' : 'bell'), cik ? 'Hatırlatmayı kapat' : d ? 'Takibi bitir' : 'Çıkışımı hatırlat'); } yazi($('#s-haber-yazi'), cik ? `${saatEk(saatYaz(d.cikDk))} çıkış için kurulu. Vakti gelince titrerim.` : d ? `${d.hat} izleniyor.` : 'Ekranı kapat, vakti gelince titrerim.');
  b.onclick = () => {
    if (d) TEL.takipBitir(); else { const v = { mod: 'cik', cik: Math.round(G.bas + r.enGec * 1000), ad: oto(K.sec.yon) ? String(hatNo(K.sec.yon)) : K.sec.yon[0] === 'v' ? 'Vapur' : 'İZBAN', durak: A.adi(i), kalk: Math.round(G.bas + r.kalk * 1000), yuru: Math.round(r.yuru / 60 * 1.13 * 10) / 10, var: st(r.kalk), nereye: A.adi(i), once: `${buyuk(seferAd(q))}, ${durakAd(i, 'den')}.`, ...haberSoz(oto(K.sec.yon) ? 'otobus' : K.sec.yon[0] === 'v' ? 'vapur' : 'izban', i, r.kalk) }; if (oto(K.sec.yon)) Object.assign(v, { sonraki: sonraki ? st(sonraki.kalk) : '', hat: D.hat, yon: D.yon, s: Math.round(D.S[q.bin]), kalkis: Math.round(G.bas + q.bas * 1000), yol: O.yolVeri(D.hat, D.yon) }); TEL.cikBaslat(JSON.stringify(v)); }
    setTimeout(ciz, 300);
  };
}
/** Canlı izlenecek hat */
export const izlenen = () => (K.sec && oto(K.sec.yon) && !K.sec.gun ? [hatNo(K.sec.yon)] : []);
export const acikMi = () => !!(K.sec || goz);
/** Kalkış saatleri yenilendi */
export function yenile() { erkenB.clear(); panoIm = saatIm = uzakIm = ''; if (document.body.dataset.ekran === 'sefer') K.sec ? ciz() : bosYenile?.(); }
export function basaDon() { K.sec = null; goz = null; sakla(); kurEkran(); }
