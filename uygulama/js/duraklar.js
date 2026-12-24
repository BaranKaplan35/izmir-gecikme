// Duraklar: herhangi bir durağın, istasyonun ya da iskelenin panosu. Yaklaşan otobüsler canlı, süreleri kendi modelimizden.
import { $, el, yazi, bellek, konumAl, dakika, saatEk } from './ortak.js';
import { saatYaz, zaman, xy } from './hesap.js';
import { tarifeGun, TUR } from './ag.js';
import { siklikDk } from './plan.js';
import { ledDurak } from './led.js';
import { simge, yerYap, altYazi, merkez, konumSakla } from './sec.js';

let O, acik = null, im = '';
const favlar = () => bellek.oku().fav || [];
const dugumler = y => y.kod.map(k => (typeof k === 'number' ? O.A.sira.get(k) : O.A.ist[k])).filter(i => i !== undefined);
export function durakKur(ortam) { O = ortam; }
/** Canlı izlenecek duraklar */
export const izlenen = () => (acik && O.A ? dugumler(acik).filter(i => O.A.tur[i] === 0).slice(0, 3).map(i => 'd' + O.A.kod[i]) : []);

export function durakAc(y) { acik = y; im = ''; bellek.yaz({ sonDurak: y }); if (document.body.dataset.ekran !== 'duraklar') O.git('duraklar'); else kurEkran(); O.C.bir = true; scrollTo(0, 0); }
export function kurEkran() {
  const k = $('#duraklar'); im = '';
  if (acik) { pano(k); return; }
  const giris = el('input', { type: 'search', placeholder: 'Durak, istasyon, hat numarası', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'search', 'aria-label': 'Durak ya da hat ara' }), liste = el('ul', { class: 'satirlar arama' }), durum = el('p', { class: 'soluk', role: 'status' });
  const satir = (s, ad, alt, f, sag) => el('li', {}, el('button', { type: 'button', onclick: f }, el('span', { class: 'simge' }, typeof s === 'string' ? simge(s) : s), el('span', { class: 'ad' }, ad, alt ? el('small', {}, alt) : null), sag ? el('span', { class: 'sag' }, sag) : null));
  const tur = t => (t === TUR.durak ? 'durak' : t === TUR.vapur ? 'vapur' : 'ray');
  const bos = () => { const F = favlar(); liste.replaceChildren(...F.map(y => satir('saat', y.ad, null, () => durakAc(y)))); yazi(durum, F.length ? '' : 'Yıldızladığın duraklar burada durur.'); };
  let zs; const ara = () => {
    const q = giris.value.trim(); if (!q) { bos(); return; } if (!O.A) { yazi(durum, 'Duraklar yükleniyor.'); O.agHazir.then(ara); return; } const R = O.A.ara(q, 24, merkez(O)); yazi(durum, R.yer.length || R.hat.length ? '' : 'Bu adla bir şey bulamadım.');
    const H = R.hat.map(h => satir(el('b', { class: 'hat-no' }, String(h.no)), h.ad, 'Hat', () => O.hatAc(h.no))), Y = R.yer.map(y => satir(tur(y.tur), O.A.adi(y.dugum[0]), altYazi(O.A, y), () => durakAc(yerYap(O.A, y)))); liste.replaceChildren(...(/^\d/.test(q) ? [...H, ...Y] : [...Y, ...H]));
  };
  giris.oninput = () => { clearTimeout(zs); zs = setTimeout(ara, 90); }; giris.onkeydown = e => { if (e.key === 'Enter') giris.blur(); };
  const yakin = async () => {
    yazi(durum, 'Konumun alınıyor.'); const p = await konumAl(); if (!p) { yazi(durum, 'Konum alınamadı. Konum iznini aç ya da durağını ara.'); return; } konumSakla(p); await O.agHazir; const [x, z] = xy(p.coords.latitude, p.coords.longitude), Y = [];
    for (const [i, m] of O.A.cevre(x, z, 900).sort((a, b) => a[1] - b[1])) { const e = Y.find(q => q.ad === O.A.ad[i] && q.tur === O.A.tur[i]); if (e) e.dugum.push(i); else if (Y.length < 14) Y.push({ ad: O.A.ad[i], tur: O.A.tur[i], dugum: [i], m }); }
    yazi(durum, Y.length ? '' : 'Bir kilometre içinde durak yok.'); liste.replaceChildren(...Y.map(y => { y.hat = O.A.gecenHat(y.dugum); return satir(tur(y.tur), O.A.adi(y.dugum[0]), altYazi(O.A, y), () => durakAc(yerYap(O.A, y)), dakika(O.P.yuru(y.m, -1, y.dugum[0]) / 60)); }));
  };
  k.replaceChildren(el('h1', { class: 'baslik' }, 'Duraklar'), giris, el('button', { type: 'button', class: 'dugme ikinci', onclick: yakin }, 'Yakınımdaki duraklar'), durum, liste); bos();
}

/* ---------- Pano ---------- */
function pano(k) {
  const y = acik, yildiz = el('button', { type: 'button', class: 'yazi-dugme', onclick: () => { const F = favlar(), v = F.some(f => f.ad === y.ad && String(f.kod) === String(y.kod)); bellek.yaz({ fav: v ? F.filter(f => !(f.ad === y.ad && String(f.kod) === String(y.kod))) : [y, ...F].slice(0, 20) }); yildizYaz(); } });
  const yildizYaz = () => yazi(yildiz, favlar().some(f => f.ad === y.ad && String(f.kod) === String(y.kod)) ? 'Yıldızı kaldır' : 'Yıldızla'); yildizYaz();
  k.replaceChildren(el('div', { class: 'ara-ust' }, el('button', { type: 'button', class: 'geri', onclick: () => { acik = null; kurEkran(); } }, 'Duraklar'), yildiz), el('h1', { class: 'baslik orta' }, y.ad), el('p', { class: 'soluk', id: 'd-alt' }), el('div', { class: 'pano', id: 'd-pano' }), el('p', { class: 'soluk', id: 'd-durum', role: 'status' }), el('div', { class: 'ikili' }, el('button', { type: 'button', class: 'dugme', onclick: () => O.yolaCik('nereden', y) }, 'Buradan çık'), el('button', { type: 'button', class: 'dugme ikinci', onclick: () => O.yolaCik('nereye', y) }, 'Buraya git')), el('div', { id: 'd-son' })); durakCiz();
}
/** Duraktan geçecekler: [{hat|ad, son, dk, canli, sik}] */
export function gelecekler(y, t = Date.now()) {
  const A = O.A, z = zaman(t), bas = t - z.dk * 60e3, tar = tarifeGun(bas + 12 * 3600e3), su = z.dk * 60, L = [], km = (A.model.kalkis || [0.6, 1.2, 2.3])[1] * 60, SON = [];
  for (const i of dugumler(y)) for (const [p, j] of A.gecen(i)) {
    const d = A.desen[p]; if (j === d.N.length - 1) continue;
    if (d.tip === 'oto') {
      const D = O.C.durak[A.kod[i]], taze = D && t - D.t < 120e3, oku = O.C.okundu[d.hat] > t - 120e3; let yolda = [];
      if (taze || oku) yolda = O.C.hattaki(d.hat, d.yon).filter(o => o.s > 150 && o.s < d.S[j] + 60 && t - o.son < 150e3).map(o => { const a = A.sure(d.k, o.s), b = A.sure(d.k, d.S[j]), r = A.pay(d.k, Math.max(20, b - a)); return { dk: Math.max(0, ((b - a) * Math.exp(r[1]) * A.carpan(d.k, su, tar) - (t - o.t) / 1000) / 60), canli: true, id: o.id }; });
      const K = d.K[tar], tarife = []; for (const q of K) { const v = q + A.carpan(d.k, q, tar) * d.M[j]; if (v < su - 30) continue; if ((taze || oku) && q < su - 180) continue; if (yolda.length && q < su + 60 && q > su - 180 && yolda.some(o => Math.abs(o.dk * 60 + su - v) < 240)) continue; tarife.push({ dk: (v - su) / 60, canli: false }); if (tarife.length > 2) break; }
      for (const g of [...yolda, ...tarife].sort((a, b) => a.dk - b.dk).slice(0, 3)) L.push({ ...g, hat: d.hat, yon: d.yon, son: d.son, k: d.k, tip: 'oto' }); if (K.length) SON.push({ ad: String(d.hat), son: d.son, dk: (K[K.length - 1] + A.carpan(d.k, K[K.length - 1], tar) * d.M[j]) / 60 });
    } else if (d.tip === 'tren') { const T = d.T[tar]; for (const q of T.filter(q => q.k[j] >= su - 20).slice(0, 3)) L.push({ dk: (q.k[j] - su) / 60, ad: d.tur === TUR.izban ? 'İZBAN' : 'VAPUR', son: d.son, k: p, tip: 'tren', saat: true }); if (T.length) SON.push({ ad: d.tur === TUR.izban ? 'İZBAN' : 'Vapur', son: d.son, dk: T[T.length - 1].k[j] / 60 }); }
    else { const s = siklikDk(d.P[tar], su - d.R[j]); L.push({ dk: s ? s / 2 : 999, sik: s, ad: d.tur === TUR.metro ? 'METRO' : 'TRAM', son: d.son, k: p, tip: 'sik' }); const P = d.P[tar]; if (P.length) SON.push({ ad: d.tur === TUR.metro ? 'Metro' : 'Tramvay', son: d.son, dk: (P[P.length - 1][1] + d.R[j]) / 60 }); }
  }
  // Aynı hattın aynı yönü bir kez: ilk gelen yazılır, sonrakiler yanında
  const G = new Map(); for (const g of L.sort((a, b) => a.dk - b.dk)) { const k = `${g.hat || g.ad}|${g.son}`; if (!G.has(k)) G.set(k, { ...g, sonra: [] }); else if (G.get(k).sonra.length < 2) G.get(k).sonra.push(g.dk); }
  const SS = new Map(); for (const s of SON) { const k = `${s.ad}|${s.son}`; if (!(SS.get(k)?.dk > s.dk)) SS.set(k, s); }
  return { L: [...G.values()].filter(g => g.dk < 900), SON: [...SS.values()].sort((a, b) => a.dk - b.dk), dk: z.dk };
}
export function durakCiz() {
  if (!O || !acik || document.body.dataset.ekran !== 'duraklar' || !$('#d-pano')) return; if (!O.A) { yazi($('#d-durum'), 'Yükleniyor.'); O.agHazir.then(durakCiz); return; }
  const { L, SON, dk } = gelecekler(acik), k = $('#d-pano'), en = $('#d-alt').clientWidth - 28, sag = g => (g.tip === 'sik' ? (g.sik ? `${String(Math.round(g.sik))} DK` : 'KAPALI') : g.dk < 0.8 && g.canli ? 'GELDİ' : g.dk < 45 && !g.saat ? `${Math.max(1, Math.round(g.dk))} DK` : saatYaz(dk + g.dk)), R = L.slice(0, 12), yeni = R.map(g => `${g.hat || g.ad}${g.son}${sag(g)}${g.canli}`).join() + en;
  const D = dugumler(acik), oto = D.filter(i => O.A.tur[i] === 0), taze = oto.some(i => Date.now() - (O.C.durak[O.A.kod[i]]?.t || 0) < 120e3), il = O.A.ilce(D[0]);
  yazi($('#d-alt'), [il, oto.length > 2 ? `${oto.length} peron` : oto.length ? `durak ${oto.map(i => O.A.kod[i]).join(', ')}` : null].filter(Boolean).join(', '));
  if (yeni !== im && en > 100) { im = yeni; k.replaceChildren(...R.map(g => { const c = el('canvas'); ledDurak(c, { no: g.hat || g.ad, yazi: g.hat ? O.A.yonAd(g.hat, g.yon) : g.son, sag: sag(g), canli: g.canli }, en); const e = `${g.hat || g.ad}, ${g.son} yönü, ${g.tip === 'sik' ? `${g.sik} dakikada bir` : dakika(g.dk)}${g.canli ? ', canlı' : ', tarifeye göre'}`; return g.hat ? el('button', { type: 'button', 'aria-label': e, onclick: () => O.hatAc(g.hat, g.yon) }, c) : el('div', { class: 'pano-satir', role: 'img', 'aria-label': e }, c); })); }
  yazi($('#d-durum'), !R.length ? 'Bugün buradan başka araç geçmiyor.' : !oto.length ? (L.some(g => g.tip === 'sik') ? 'Sağdaki sayı kaç dakikada bir geldiği.' : 'Saatler tarifeden.') : taze ? 'Yeşil ışıklı satırlar canlı, öbürleri tarifeye göre.' : O.C.hata ? 'Canlı bilgi gelmiyor, tarifeye bakıyorum.' : 'Yaklaşan otobüslere bakıyorum.');
  const s = $('#d-son'), si = SON.map(x => x.ad + x.son + Math.round(x.dk)).join(); if (s.dataset.im !== si) { s.dataset.im = si; s.replaceChildren(el('h2', {}, 'Günün son seferi'), el('ul', { class: 'son-liste' }, SON.map(x => el('li', { class: x.dk < dk ? 'gecti' : '' }, el('b', {}, x.ad), el('span', {}, `${x.son} yönü`), el('span', { class: 'saat' }, saatYaz(x.dk)))))); }
}
