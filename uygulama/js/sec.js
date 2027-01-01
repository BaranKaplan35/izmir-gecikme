// Yer seçici: kayıtlı yerler, bulunduğun nokta, ağdaki her durak ve istasyon, şehirdeki yerler (hastane, okul, AVM, kurum, mahalle). Yolculuk ekranı ve Duraklar aynı aramayı kullanır.
import { $, el, yazi, bellek, konumAl, dakika, ekli, ikon } from './ortak.js';
import { TUR } from './ag.js';
import { hepsi, benzer, enYakin } from './yer.js';
import { xy } from './hesap.js';

/** Listelerin soldaki rozeti: [simge, renk] */
const ROZET = { durak: ['bus', 'bus'], ray: ['train', 'train'], izban: ['train', 'train'], metro: ['metro', 'metro'], tramvay: ['tram', 'tram'], vapur: ['ferry', 'ferry'], konum: ['location', ''], ev: ['home', ''], is: ['is', ''], okul: ['okul', ''], saat: ['clock', 'sonra'], saglik: ['saglik', ''], kurum: ['kurum', ''], gezi: ['flag', ''], spor: ['spor', ''], agac: ['agac', ''], alis: ['alis', ''], pin: ['pin', ''], yildiz: ['star', 'fav'], bilet: ['ticket', ''], bilgi: ['bilgi', ''] };
export const rozet = t => { const [s, r] = ROZET[t] || ROZET.durak; return el('span', { class: `badge ${r}` }, ikon(s)); };
/** Durağın türünden rozet adı: 0 otobüs durağı, 1 İZBAN, 2 metro, 3 tramvay, 4 vapur */
export const turSim = t => ['durak', 'izban', 'metro', 'tramvay', 'vapur'][t] || 'durak';
/** Liste satırı: rozet, ad, altında kısa bilgi */
export const listeSatiri = (s, ad, alt, f, sag = null) => el('li', {}, el('button', { type: 'button', class: 'listBtn', onclick: f }, typeof s === 'string' ? rozet(s) : s, el('span', { class: 'ad' }, el('b', {}, ad), alt ? el('small', {}, alt) : null), sag ? el('span', { class: 'sag' }, sag) : ikon('right', 'push')));
export const KAYIT = [['Ev', 'home'], ['İş', 'is'], ['Okul', 'okul']];
const KAYITSIM = { Ev: 'ev', İş: 'is', Okul: 'okul' };
/** Yeri Ev, İş ya da Okul diye kaydeder */
export function yerKaydet(ad, y) { bellek.yaz({ yerler: { ...yerler(), [ad]: { ...y, ad, duragi: y.duragi || (y.ad !== ad ? y.ad : undefined) } } }); }
/** Arama kutusu: büyüteç ve yazı alanı tek parça */
export const aramaKutusu = o => { const g = el('input', { type: 'search', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'search', ...o }); return [g, el('label', { class: 'searchBox' }, ikon('search'), g)]; };
export const yerler = () => bellek.oku().yerler || {};
export const sonlar = () => bellek.oku().sonlar || [];

/** Aramada çıkan yerin kayda geçecek hâli */
export function yerYap(A, y) { return { ad: A.adi(y.dugum[0]), tur: 'dugum', kod: y.dugum.map(i => (A.tur[i] ? `${A.tur[i]}-${A.kod[i]}` : A.kod[i])) }; }
export const altYazi = (A, y) => { const t = y.tur, h = y.hat, il = A.ilce?.(y.dugum[0]); const a = t === TUR.durak ? (h.length ? h.slice(0, 7).join(', ') + (h.length > 7 ? ` ve ${h.length - 7} hat` : '') : 'Durak') : { 1: 'İZBAN istasyonu', 2: 'Metro istasyonu', 3: 'Tramvay durağı', 4: 'Vapur iskelesi' }[t]; return il ? `${il}. ${a}` : a; };
/** Yerin alt yazısı: ne olduğu, ilçesi, en yakın istasyon ya da durak */
export function yerAlt(O, i) {
  const Y = O.YR, z = enYakin(O.A, O.P, Y.yer(i)), il = Y.ilce(i), h = z && O.A.tur[z.i] ? O.A.gecenRay([z.i])[0] : null;
  return `${Y.tur(i)[0]}${il && il !== Y.j.ad[i] ? `, ${il}` : ''}.${z ? z.dk < 1 ? ` ${h ? `${h} istasyonu` : 'Durak'} yanında` : ` ${h ? ekli(h, 'e') : 'Durağa'} ${Math.round(z.dk)} dk` : ''}`;
}
/** Aramanın satırları: duraklar ve yerler birlikte. satir(simge, ad, alt, tıklanınca); dur(y), yer(i) seçilenler. Dönen: {L: satırlar, not: üstteki yazı} */
export function aramaSatirlari(O, q, satir, dur, yer, yalnizOto = false) {
  let R = hepsi(O.A, O.YR, q, 24, merkez(O)), not = O.YR?.uyari?.(q) || ''; if (!R.length) { const b = benzer(O.A, O.YR, q, 24, merkez(O)); if (b) { R = b.R; not = not || (b.atilan ? `“${b.atilan}” bulunamadı, “${b.q}” için sonuçlar:` : `“${b.q}” için sonuçlar:`); } }
  if (yalnizOto) R = R.filter(({ y }) => y && y.tur === TUR.durak);
  return { L: R.map(({ y, i }) => (y ? satir(turSim(y.tur), O.A.adi(y.dugum[0]), altYazi(O.A, y), () => dur(y)) : satir(O.YR.tur(i)[1], O.YR.j.ad[i], yerAlt(O, i), () => yer(i)))), not };
}
/** Kişinin çevresi: aynı adlı duraklardan yakındakini öne almak için */
export function merkez(O) { const s = bellek.oku().konum; if (s) return xy(...s); const y = yerler().Ev; if (y?.tur === 'konum') return xy(y.e, y.b); const k = [y, ...sonlar()].find(z => z?.kod); if (k && O.A) { const i = typeof k.kod[0] === 'number' ? O.A.sira.get(k.kod[0]) : O.A.ist[k.kod[0]]; if (i !== undefined) return [O.A.X[i], O.A.Y[i]]; } return null; }
export function konumSakla(p) { bellek.yaz({ konum: [Math.round(p.coords.latitude * 1e3) / 1e3, Math.round(p.coords.longitude * 1e3) / 1e3] }); }

/** Seçim levhasını açar; seçilen yeri ya da vazgeçilince null verir. obur: yolculuğun öbür ucu, listede yinelenmez; durak: yalnız otobüs durakları aranır, yakındakiler listelenir */
export function yerSec(O, { hangi = 'nereye', baslik, simdi = null, ozel = null, obur = null, durak = false }) {
  return new Promise(bitti => {
    const k = $('#ara'), bit = y => { O.araBitti = null; bitti(y); }; O.araBitti = () => bit(null);
    const sec = y => { if (!ozel && (y.tur === 'dugum' || y.cins) && !KAYIT.some(([a]) => a === y.ad)) bellek.yaz({ sonlar: [y, ...sonlar().filter(z => z.ad !== y.ad || String(z.kod) !== String(y.kod))].slice(0, 6) }); bit(y); };
    const yer_ = durak ? 'Durağın adı ya da numarası' : ozel ? 'Yerin ya da yakınındaki durağın adı' : 'Yer, durak veya ilçe ara', [giris, kutu] = aramaKutusu({ id: 'ara-giris', placeholder: yer_, 'aria-label': 'Yer, durak ya da istasyon ara' }), liste = el('ul', { class: 'options liste' }), durum = el('p', { class: 'soluk', role: 'status', hidden: true }), levha = el('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': baslik || 'Nereye gidiyorsun?' });
    const soyle = s => { yazi(durum, s); durum.hidden = !s; }, satir = (s, ad, alt, f, ek = null) => { const li = listeSatiri(s, ad, alt, f); if (ek) li.append(ek); return li; };
    async function buradayim(ad) {
      soyle('Konumun alınıyor.'); const p = await konumAl(); if (!p) { soyle('Konum alınamadı. Konum iznini aç ya da durağını ara.'); return; } konumSakla(p);
      const y = { ad, tur: 'konum', e: Math.round(p.coords.latitude * 1e5) / 1e5, b: Math.round(p.coords.longitude * 1e5) / 1e5, t: Date.now() }; if (ozel) kaydet(y); else sec(y);
    }
    function kaydet(y) { yerKaydet(ozel, y); bit({ ...yerler()[ozel] }); }
    /** Evi durakla tarif eden kişiye: durağa kaç dakika */
    function yuruSor(y) {
      let dk = 5; const o = el('output', {}, `${dk} dk`), ay = f => { dk = Math.max(0, Math.min(30, dk + f)); yazi(o, `${dk} dk`); }; kutu.remove(); soyle(''); giris.blur();
      liste.replaceWith(el('div', { class: 'ara-ek' }, el('p', { class: 'notifyDesc' }, `${ozel === 'Ev' ? 'Evden' : ozel === 'İş' ? 'İşten' : 'Okuldan'} ${y.ad} durağına kaç dakika yürüyorsun?`), el('div', { class: 'timeControl' }, el('button', { type: 'button', class: 'round', 'aria-label': 'Azalt', onclick: () => ay(-1) }, ikon('minus')), o, el('button', { type: 'button', class: 'round', 'aria-label': 'Artır', onclick: () => ay(1) }, ikon('plus'))), el('button', { type: 'button', class: 'primary', onclick: () => kaydet({ ...y, ek: dk }) }, ikon('check'), 'Kaydet')));
    }
    const nerede = { Ev: 'Evin nerede?', İş: 'İşin nerede?', Okul: 'Okulun nerede?' }, yeniden = async ad => { O.araBitti = null; bitti(await yerSec(O, { hangi, baslik: nerede[ad], ozel: ad })); };
    function bos() {
      const Y = yerler(), L = [];
      if (durak) { liste.replaceChildren(satir('konum', 'Yakınımdaki duraklar', 'En yakından başlayarak listeler', yakindakiler)); soyle(''); return; }
      if (ozel) L.push(satir('konum', 'Şu an oradayım', 'Bulunduğun noktayı kaydeder', () => buradayim(ozel)));
      else {
        if (hangi === 'nereden') L.push(satir('konum', 'Bulunduğum yer', 'Konumun telefonundan çıkmaz', () => buradayim('Bulunduğum yer')));
        for (const [ad] of KAYIT) { const y = Y[ad]; L.push(satir(KAYITSIM[ad], ad, y ? (y.tur === 'konum' ? y.duragi || 'Kayıtlı nokta' : `${y.duragi || 'Kayıtlı durak'}${y.ek ? `, ${dakika(y.ek)} yürüyüş` : ''}`) : 'Henüz kayıtlı değil', () => (y ? sec({ ...y, ad }) : yeniden(ad)), y ? el('button', { type: 'button', class: 'duzelt', 'aria-label': `${ad} yerini değiştir`, onclick: () => yeniden(ad) }, ikon('edit')) : null)); }
        for (const y of sonlar()) if (y.ad !== obur?.ad) L.push(satir('saat', y.ad, null, () => sec(y)));
      }
      liste.replaceChildren(...L); soyle('');
    }
    async function yakindakiler() {
      soyle('Konumun alınıyor.'); const p = await konumAl(); if (!p) { soyle('Konum alınamadı. Konum iznini aç ya da durağını ara.'); return; } konumSakla(p); await O.agHazir; const A = O.A, [x, z] = xy(p.coords.latitude, p.coords.longitude), Y = [];
      for (const [i, m] of A.cevre(x, z, 900).filter(([i]) => !A.tur[i]).sort((a, b) => a[1] - b[1])) { const e = Y.find(q => q.ad === A.ad[i]); if (e) e.dugum.push(i); else if (Y.length < 10) Y.push({ ad: A.ad[i], tur: 0, dugum: [i], m }); }
      soyle(Y.length ? '' : 'Bir kilometre içinde otobüs durağı yok.'); liste.replaceChildren(...Y.map(y => { y.hat = A.gecenHat(y.dugum); return satir('durak', y.ad, `${Math.round(y.m / 10) * 10} metre. ${altYazi(A, y)}`, () => sec(yerYap(A, y))); }));
    }
    let zs; const ara = () => {
      const q = giris.value.trim(); if (q.length < 2) { bos(); return; } if (!O.A) { soyle('Duraklar yükleniyor.'); O.agHazir.then(ara); return; }
      const { L, not } = aramaSatirlari(durak ? { ...O, YR: null } : O, q, satir, y => { const z = yerYap(O.A, y); if (ozel) { z.duragi = z.ad; yuruSor(z); } else sec(z); }, i => { const z = O.YR.yer(i); if (ozel) kaydet({ ...z, duragi: z.ad }); else sec(z); }, durak);
      soyle(not || (L.length ? '' : durak ? 'Bu adla bir durak bulamadım. Adın bir parçasını yazmak yeter.' : O.YR ? 'Bu adla bir yer ya da durak bulamadım. Adın bir parçasını yazmak yeter.' : 'Yerler yükleniyor.')); liste.replaceChildren(...L); liste.scrollTop = 0; if (!O.YR && !durak) O.yerHazir?.then(() => { if (giris.value.trim() === q && giris.isConnected) ara(); });
    };
    giris.oninput = () => { clearTimeout(zs); zs = setTimeout(ara, 90); }; giris.onkeydown = e => { if (e.key === 'Enter') { giris.blur(); ara(); } if (e.key === 'Escape' && !giris.value) bit(simdi && null); };
    levha.append(el('div', { class: 'handle' }), el('div', { class: 'between sheetHead' }, el('h2', {}, baslik || 'Nereye gidiyorsun?'), el('button', { type: 'button', class: 'round', 'aria-label': 'Kapat', onclick: () => bit(simdi && null) }, ikon('close'))), kutu, durum, liste);
    k.replaceChildren(el('div', { class: 'dim', onclick: () => bit(simdi && null) }), levha); bos(); O.git('ara'); setTimeout(() => { if (matchMedia('(hover:hover)').matches) giris.focus(); }, 50);
  });
}
