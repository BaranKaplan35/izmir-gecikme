// Yer seçici: kayıtlı yerler, bulunduğun nokta, ağdaki her durak ve istasyon. Yolculuk ekranı ve Duraklar aynı aramayı kullanır.
import { $, el, svg, yazi, bellek, konumAl, dakika } from './ortak.js';
import { TUR } from './ag.js';
import { xy } from './hesap.js';

const SIMGE = {
  durak: '<rect x="5" y="4" width="14" height="13" rx="2.500"/><path d="M5 12h14M8 17v2.500M16 17v2.500"/>', ray: '<rect x="6" y="3.500" width="12" height="13" rx="3"/><path d="M6 11h12M8.500 20l2-3.500M15.500 20l-2-3.500"/>', vapur: '<path d="M4 14h16l-2 4.500H6L4 14Zm3 0V9h10v5M12 9V5"/>',
  konum: '<circle cx="12" cy="12" r="3.500"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>', ev: '<path d="M4 11.500 12 5l8 6.500M6.500 10v9h11v-9"/>', is: '<rect x="4" y="8" width="16" height="11" rx="2"/><path d="M9 8V5.500h6V8"/>', okul: '<path d="M3 9.500 12 5l9 4.500-9 4.500-9-4.500Zm4 2.200V16c3 2 7 2 10 0v-4.300"/>', saat: '<circle cx="12" cy="12" r="8"/><path d="M12 7.500V12l3 2"/>',
};
export const simge = t => svg(SIMGE[t] || SIMGE.durak);
const turSim = t => (t === TUR.durak ? 'durak' : t === TUR.vapur ? 'vapur' : 'ray');
const KAYIT = [['Ev', 'ev'], ['İş', 'is'], ['Okul', 'okul']];
export const yerler = () => bellek.oku().yerler || {};
export const sonlar = () => bellek.oku().sonlar || [];

/** Aramada çıkan yerin kayda geçecek hâli */
export function yerYap(A, y) { return { ad: A.adi(y.dugum[0]), tur: 'dugum', kod: y.dugum.map(i => (A.tur[i] ? `${A.tur[i]}-${A.kod[i]}` : A.kod[i])) }; }
export const altYazi = (A, y) => { const t = y.tur, h = y.hat, il = A.ilce?.(y.dugum[0]); const a = t === TUR.durak ? (h.length ? h.slice(0, 7).join(', ') + (h.length > 7 ? ` ve ${h.length - 7} hat` : '') : 'Durak') : { 1: 'İZBAN istasyonu', 2: 'Metro istasyonu', 3: 'Tramvay durağı', 4: 'Vapur iskelesi' }[t]; return il ? `${il}. ${a}` : a; };
/** Kişinin çevresi: aynı adlı duraklardan yakındakini öne almak için */
export function merkez(O) { const s = bellek.oku().konum; if (s) return xy(...s); const y = yerler().Ev; if (y?.tur === 'konum') return xy(y.e, y.b); const k = [y, ...sonlar()].find(z => z?.kod); if (k && O.A) { const i = typeof k.kod[0] === 'number' ? O.A.sira.get(k.kod[0]) : O.A.ist[k.kod[0]]; if (i !== undefined) return [O.A.X[i], O.A.Y[i]]; } return null; }
export function konumSakla(p) { bellek.yaz({ konum: [Math.round(p.coords.latitude * 1e3) / 1e3, Math.round(p.coords.longitude * 1e3) / 1e3] }); }

/** Seçim ekranını açar; seçilen yeri ya da vazgeçilince null verir */
export function yerSec(O, { hangi = 'nereye', baslik, simdi = null, ozel = null }) {
  return new Promise(bitti => {
    const k = $('#ara'), A = O.A, bit = y => { O.araBitti = null; bitti(y); }; O.araBitti = () => bit(null);
    const sec = y => { if (!ozel && y.tur === 'dugum' && !KAYIT.some(([a]) => a === y.ad)) { const L = [y, ...sonlar().filter(z => z.ad !== y.ad || String(z.kod) !== String(y.kod))].slice(0, 6); bellek.yaz({ sonlar: L }); } bit(y); };
    const giris = el('input', { type: 'search', id: 'ara-giris', placeholder: ozel ? `${ozel} yakınındaki durak` : 'Durak, istasyon ya da iskele', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'search', 'aria-label': 'Durak ya da istasyon ara' }), liste = el('ul', { class: 'satirlar arama' }), durum = el('p', { class: 'soluk', role: 'status' });
    const satir = (s, ad, alt, f, ...ek) => el('li', {}, el('button', { type: 'button', onclick: f }, el('span', { class: 'simge' }, simge(s)), el('span', { class: 'ad' }, ad, alt ? el('small', {}, alt) : null), ...ek));
    async function buradayim(ad) {
      yazi(durum, 'Konumun alınıyor.'); const p = await konumAl(); if (!p) { yazi(durum, 'Konum alınamadı. Konum iznini aç ya da durağını ara.'); return; } konumSakla(p);
      const y = { ad, tur: 'konum', e: Math.round(p.coords.latitude * 1e5) / 1e5, b: Math.round(p.coords.longitude * 1e5) / 1e5 }; if (ozel) kaydet(y); else sec(y);
    }
    function kaydet(y) { bellek.yaz({ yerler: { ...yerler(), [ozel]: { ...y, ad: ozel } } }); bit({ ...y, ad: ozel }); }
    /** Evi durakla tarif eden kişiye: durağa kaç dakika */
    function yuruSor(y) {
      let dk = 5; const o = el('output', {}, `${dk} dk`), ay = f => { dk = Math.max(0, Math.min(30, dk + f)); yazi(o, `${dk} dk`); };
      liste.replaceChildren(); giris.hidden = true; yazi(durum, ''); k.querySelector('.ara-ek')?.remove();
      k.append(el('div', { class: 'ara-ek' }, el('h2', {}, `${ozel === 'Ev' ? 'Evden' : ozel === 'İş' ? 'İşten' : 'Okuldan'} ${y.ad} durağına kaç dakika yürüyorsun?`), el('div', { class: 'adim buyuk-adim' }, el('button', { type: 'button', 'aria-label': 'Azalt', onclick: () => ay(-1) }, '−'), o, el('button', { type: 'button', 'aria-label': 'Artır', onclick: () => ay(1) }, '+')), el('button', { type: 'button', class: 'dugme', onclick: () => kaydet({ ...y, ek: dk }) }, 'Kaydet')));
    }
    function bos() {
      const Y = yerler(), L = [];
      if (ozel) L.push(satir('konum', 'Şu an oradayım', 'Bulunduğun noktayı kaydeder', () => buradayim(ozel)));
      else {
        if (hangi === 'nereden') L.push(satir('konum', 'Bulunduğum yer', 'Konumun telefonundan çıkmaz', () => buradayim('Bulunduğum yer')));
        for (const [ad, s] of KAYIT) L.push(satir(s, ad, Y[ad] ? (Y[ad].tur === 'konum' ? 'Kayıtlı nokta' : `${Y[ad].duragi || 'Kayıtlı durak'}${Y[ad].ek ? `, ${dakika(Y[ad].ek)} yürüyüş` : ''}`) : 'Henüz kayıtlı değil', async () => { if (Y[ad]) return sec({ ...Y[ad], ad }); O.araBitti = null; bitti(await yerSec(O, { hangi, baslik: ad === 'Ev' ? 'Evin nerede?' : ad === 'İş' ? 'İşin nerede?' : 'Okulun nerede?', ozel: ad })); }, Y[ad] ? el('span', { class: 'yazi-dugme', role: 'button', tabindex: '0', onclick: async e => { e.stopPropagation(); O.araBitti = null; bitti(await yerSec(O, { hangi, baslik: `${ad} nerede?`, ozel: ad })); } }, 'Değiştir') : null));
        for (const y of sonlar()) L.push(satir('saat', y.ad, null, () => sec(y)));
      }
      liste.replaceChildren(...L); yazi(durum, '');
    }
    let zs; const ara = () => {
      const q = giris.value.trim(); if (q.length < 2) { bos(); return; } if (!O.A) { yazi(durum, 'Duraklar yükleniyor.'); O.agHazir.then(ara); return; }
      const R = O.A.ara(q, 24, merkez(O)).yer; yazi(durum, R.length ? '' : 'Bu adla bir durak bulamadım. Adın bir parçasını yazmak yeter.');
      liste.replaceChildren(...R.map(y => satir(turSim(y.tur), O.A.adi(y.dugum[0]), altYazi(O.A, y), () => { const z = yerYap(O.A, y); if (ozel) { z.duragi = z.ad; ozel === 'Ev' || hangi === 'nereden' ? yuruSor(z) : yuruSor(z); } else sec(z); })));
    };
    giris.oninput = () => { clearTimeout(zs); zs = setTimeout(ara, 90); }; giris.onkeydown = e => { if (e.key === 'Enter') { giris.blur(); ara(); } };
    k.replaceChildren(el('div', { class: 'ara-ust' }, el('h1', { class: 'baslik' }, baslik || 'Nereye?'), el('button', { type: 'button', class: 'yazi-dugme', onclick: () => bit(simdi && null) }, 'Vazgeç')), giris, durum, liste);
    bos(); O.git('ara'); setTimeout(() => { if (matchMedia('(hover:hover)').matches) giris.focus(); }, 50);
  });
}
