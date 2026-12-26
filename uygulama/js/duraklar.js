// Duraklar: herhangi bir durağın, istasyonun ya da iskelenin panosu; bir yere (hastane, okul, AVM...) nelerin geldiği; raylı hatlar ve istasyonları. Yaklaşan otobüsler canlı, süreleri kendi modelimizden.
import { $, el, yazi, bellek, konumAl, dakika, ekli } from './ortak.js';
import { saatYaz, zaman, xy } from './hesap.js';
import { tarifeGun, TUR } from './ag.js';
import { siklikDk, yonAnahtar } from './plan.js';
import { ledDurak } from './led.js';
import { simge, yerYap, altYazi, merkez, konumSakla, aramaSatirlari } from './sec.js';
import { gelenler } from './yer.js';

let O, acik = null, yerA = null, rayA = null, im = '';      // açık olan: durak panosu, yer kartı ya da raylı hat
const favlar = () => bellek.oku().fav || [];
const dugumler = y => y.kod.map(k => (typeof k === 'number' ? O.A.sira.get(k) : O.A.ist[k])).filter(i => i !== undefined);
export function durakKur(ortam) { O = ortam; }
/** Canlı izlenecek duraklar */
export const izlenen = () => (acik && O.A ? dugumler(acik).filter(i => O.A.tur[i] === 0).slice(0, 3).map(i => 'd' + O.A.kod[i]) : []);

export function durakAc(y) { acik = y; im = ''; bellek.yaz({ sonDurak: y }); if (document.body.dataset.ekran !== 'duraklar') O.git('duraklar'); else kurEkran(); O.C.bir = true; scrollTo(0, 0); }
export function kurEkran() {
  const k = $('#duraklar'); im = '';
  if (acik) { pano(k); return; } if (yerA || rayA) { if (!O.A) { O.agHazir.then(kurEkran); return; } (yerA ? yerKart : rayA === 'Vapur' ? vapurKart : rayKart)(k); return; }
  const giris = el('input', { type: 'search', placeholder: 'Durak, yer ya da hat numarası', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'search', 'aria-label': 'Durak, yer ya da hat ara' }), liste = el('ul', { class: 'satirlar arama' }), durum = el('p', { class: 'soluk', role: 'status' });
  const satir = (s, ad, alt, f, sag) => el('li', {}, el('button', { type: 'button', onclick: f }, el('span', { class: 'simge' }, typeof s === 'string' ? simge(s) : s), el('span', { class: 'ad' }, ad, alt ? el('small', {}, alt) : null), sag ? el('span', { class: 'sag' }, sag) : null));
  const tur = t => (t === TUR.durak ? 'durak' : t === TUR.vapur ? 'vapur' : 'ray');
  const bos = () => { const F = favlar(); liste.replaceChildren(...F.map(y => satir('saat', y.ad, null, () => durakAc(y)))); yazi(durum, ''); rayli.hidden = false; };
  const rayli = el('div', { class: 'rayli' }), rayYaz = () => rayli.replaceChildren(el('h2', {}, 'Metro, tramvay, vapur nereye gider?'), el('ul', { class: 'gelen' }, RAY.map(([ad, not]) => el('li', {}, el('button', { type: 'button', onclick: () => { rayA = ad; yerA = acik = null; kurEkran(); scrollTo(0, 0); } }, el('span', { class: 'ray-ad' }, ad), el('span', { class: 'ad' }, el('small', {}, not)))))));
  let zs; const ara = () => {
    const q = giris.value.trim(); if (!q) { bos(); return; } if (!O.A) { yazi(durum, 'Duraklar yükleniyor.'); O.agHazir.then(ara); return; } rayli.hidden = true;
    const H = O.A.ara(q, 1).hat.map(h => satir(el('b', { class: 'hat-no' }, String(h.no)), h.ad, 'Hat', () => O.hatAc(h.no))), { L, not } = /^\d+$/.test(q) ? { L: O.A.ara(q, 24, merkez(O)).yer.map(y => satir(tur(y.tur), O.A.adi(y.dugum[0]), altYazi(O.A, y), () => durakAc(yerYap(O.A, y)))), not: '' } : aramaSatirlari(O, q, satir, y => durakAc(yerYap(O.A, y)), i => yerGoster(O.YR.yer(i)));
    yazi(durum, not || (L.length || H.length ? '' : 'Bu adla bir şey bulamadım.')); liste.replaceChildren(...(/^\d/.test(q) ? [...H, ...L] : [...L, ...H]));
  };
  giris.oninput = () => { clearTimeout(zs); zs = setTimeout(ara, 90); }; giris.onkeydown = e => { if (e.key === 'Enter') giris.blur(); };
  const yakin = async () => {
    yazi(durum, 'Konumun alınıyor.'); const p = await konumAl(); if (!p) { yazi(durum, 'Konum alınamadı. Konum iznini aç ya da durağını ara.'); return; } konumSakla(p); await O.agHazir; rayli.hidden = true; const [x, z] = xy(p.coords.latitude, p.coords.longitude), Y = [];
    for (const [i, m] of O.A.cevre(x, z, 900).sort((a, b) => a[1] - b[1])) { const e = Y.find(q => q.ad === O.A.ad[i] && q.tur === O.A.tur[i]); if (e) e.dugum.push(i); else if (Y.length < 14) Y.push({ ad: O.A.ad[i], tur: O.A.tur[i], dugum: [i], m }); }
    yazi(durum, Y.length ? '' : 'Bir kilometre içinde durak yok.'); liste.replaceChildren(...Y.map(y => { y.hat = O.A.gecenHat(y.dugum); return satir(tur(y.tur), O.A.adi(y.dugum[0]), altYazi(O.A, y), () => durakAc(yerYap(O.A, y)), dakika(O.P.yuru(y.m, -1, y.dugum[0]) / 60)); }));
  };
  k.replaceChildren(el('h1', { class: 'baslik' }, 'Duraklar'), giris, el('button', { type: 'button', class: 'dugme ikinci', onclick: yakin }, 'Yakınımdaki duraklar'), durum, liste, rayli); bos(); if (!O.A) O.agHazir.then(() => { if (rayli.isConnected) rayYaz(); }); else rayYaz();
}

/* ---------- Yer kartı: buraya ne geliyor ---------- */
/** Aranan ya da gidilen yerin kartı; durak ya da istasyonsa kendi panosu açılır */
export function yerGoster(y) { if (y.tur === 'dugum') { yerA = rayA = null; durakAc(y); return; } yerA = y; acik = rayA = null; if (document.body.dataset.ekran !== 'duraklar') O.git('duraklar'); else kurEkran(); scrollTo(0, 0); }
const geri = f => el('div', { class: 'ara-ust' }, el('button', { type: 'button', class: 'geri', onclick: f }, 'Duraklar'));
/** İstasyonun ekrandaki adı: tramvayın iki yönü için eklenen (Kara) ve (Deniz) olmadan */
const istAd = i => O.A.ad[i].replace(/\s*\((Kara|Deniz)\)/, '').trim();
const yuruyus = dk => (dk < 1 ? 'Hemen yanında' : `${dakika(dk)} yürüyüş`);
function yerKart(k) {
  const y = yerA, A = O.A; let G = gelenler(A, O.P, y); const uzak = !G.ray.length && !G.durak.length; if (uzak) G = gelenler(A, O.P, y, 40);
  const ist = r => ({ ad: A.adi(r.i), tur: 'dugum', kod: [`${A.tur[r.i]}-${A.kod[r.i]}`] }), dur = d => ({ ad: d.ad, tur: 'dugum', kod: d.dugum.map(i => A.kod[i]) });
  k.replaceChildren(geri(() => { yerA = null; kurEkran(); }), ...[el('h1', { class: 'baslik orta' }, y.tam || y.ad), y.cins ? el('p', { class: 'soluk' }, [y.cins, ilceAd(y)].filter(Boolean).join(', ')) : null,
    el('div', { class: 'ikili' }, el('button', { type: 'button', class: 'dugme', onclick: () => O.yolaCik('nereye', y) }, 'Buraya git'), el('button', { type: 'button', class: 'dugme ikinci', onclick: () => O.yolaCik('nereden', y) }, 'Buradan çık')),
    el('h2', {}, 'Buraya ne geliyor?'), uzak ? el('p', { class: 'soluk' }, G.durak.length || G.ray.length ? 'Kısa yürüyüşle ulaşılan durak yok. En yakınları:' : 'Yakınında toplu taşıma durağı bulamadım.') : null,
    el('ul', { class: 'gelen' }, G.ray.map(r => el('li', { class: 'ray' }, el('button', { type: 'button', onclick: () => durakAc(ist(r)) }, el('span', { class: 'ray-ad' }, r.ad), el('span', { class: 'ad' }, istAd(r.i), el('small', {}, yuruyus(r.dk)))))),
      G.durak.map(d => el('li', {}, el('button', { type: 'button', onclick: () => durakAc(dur(d)) }, el('span', { class: 'simge' }, simge('durak')), el('span', { class: 'ad' }, d.ad, el('small', {}, yuruyus(d.dk)))), el('div', { class: 'hatlar' }, d.yeni.map(h => el('button', { type: 'button', class: 'hat-cip', 'aria-label': `${h} numara, ${A.hatlar[h].ad}`, onclick: () => O.hatAc(h) }, String(h)))))))].filter(Boolean));
}
const ilceAd = y => { const [x, z] = xy(y.e, y.b), q = O.A.cevre(x, z, 2500).filter(([i]) => !O.A.tur[i]).sort((a, b) => a[1] - b[1])[0]; return q ? O.A.ilce(q[0]) : ''; };
/* ---------- Raylı hatlar ---------- */
const RAY = [['İZBAN', 'Aliağa, Menemen, Karşıyaka, Alsancak, Havalimanı, Selçuk'], ['Metro', 'Evka 3, Bornova, Konak, Üçyol, Fahrettin Altay, Narlıdere'], ['Konak Tramvayı', 'Halkapınar, Alsancak, Konak, Güzelyalı, Fahrettin Altay'], ['Karşıyaka Tramvayı', 'Alaybey, Karşıyaka İskele, Bostanlı, Mavişehir'], ['Çiğli Tramvayı', 'Mavişehir’den Ata Sanayi, Bölge Hastanesi, Katip Çelebi Üniversitesi'], ['Vapur', 'Karşıyaka, Bostanlı, Alsancak, Pasaport, Konak, Göztepe, Üçkuyular']];
function rayKart(k) {
  const A = O.A, ad = rayA, D = A.desen.filter(d => d.hatAd === ad).sort((a, b) => b.N.length - a.N.length), N = [...D[0].N], gor = new Set(N.map(i => A.ad[i]));
  for (const d of D) if (d.yonAd === D[0].yonAd || /Tramvayı/.test(ad)) for (const [j, i] of [...d.N].entries()) if (!gor.has(A.ad[i]) && j && N.includes(d.N[j - 1])) { gor.add(A.ad[i]); N.splice(N.indexOf(d.N[j - 1]) + 1, 0, i); }      // kısa seferlerin ek istasyonları
  const son = istAd;
  // Başka raylı hatta geçiş: 330 metreye kadar aktarma, 500 metreye kadar yürüyüş
  const akt = i => { const S = new Map(); for (const [j, m] of A.cevre(A.X[i], A.Y[i], 500).sort((a, b) => a[1] - b[1])) if (A.tur[j]) for (const h of A.gecenRay([j])) if (h !== ad && !S.has(h)) S.set(h, m); const Y = [...S].filter(([, m]) => m <= 330).map(([h]) => h), U = [...S].filter(([, m]) => m > 330).map(([h, m]) => `${ekli(h, 'e')} ${dakika(O.P.yuru(m) / 60)}`); return [Y.length ? `${Y.join(', ')} aktarması` : '', ...U].filter(Boolean).join('. '); };
  k.replaceChildren(geri(() => { rayA = null; kurEkran(); }), el('h1', { class: 'baslik orta' }, ad), el('p', { class: 'soluk' }, ad === 'Çiğli Tramvayı' ? 'Halka çizer. Mavi hat bir yöne, kırmızı hat öbür yöne döner; binerken tabeladaki renge bak.' : `${son(N[0])} ile ${son(N[N.length - 1])} arasında, ${N.length} ${/Tramvayı/.test(ad) ? 'durak' : 'istasyon'}.`),
    el('ol', { class: 'ray-liste' }, N.map(i => { const T = akt(i); return el('li', {}, el('button', { type: 'button', onclick: () => durakAc({ ad: A.adi(i), tur: 'dugum', kod: [`${A.tur[i]}-${A.kod[i]}`] }) }, el('strong', {}, son(i)), T ? el('small', {}, T) : null)); })));
}

/** İskeleler: her birinden nereye, sıradaki vapur kaçta */
function vapurKart(k) {
  const A = O.A, z = zaman(), bas = Date.now() - z.dk * 60e3, tar = tarifeGun(bas + 12 * 3600e3), su = z.dk * 60; A.gunKoy(bas + 12 * 3600e3); const I = [...A.ham.vapur.iskele].sort((a, b) => b[2] - a[2]).map(q => A.ist[`4-${q[0]}`]);
  const kalk = i => A.gecen(i).filter(([p, j]) => A.desen[p].tur === TUR.vapur && !j).map(([p]) => { const d = A.desen[p], q = A.tren(d, tar).find(q => q.k[0] >= su); return q ? { d, t: q.k[0] } : null; }).filter(Boolean).sort((a, b) => a.t - b.t);
  k.replaceChildren(geri(() => { rayA = null; kurEkran(); }), el('h1', { class: 'baslik orta' }, 'Vapur'), el('p', { class: 'soluk' }, 'Bugün sıradaki kalkışlar. Bütün saatler için iskeleye dokun.'),
    el('ul', { class: 'gelen iskeleler' }, I.map(i => { const L = kalk(i); return el('li', {}, el('button', { type: 'button', onclick: () => durakAc({ ad: A.adi(i), tur: 'dugum', kod: [`4-${A.kod[i]}`] }) }, el('span', { class: 'simge' }, simge('vapur')), el('span', { class: 'ad' }, A.ad[i], el('small', {}, L.length ? L.map(q => `${q.d.son} ${saatYaz(q.t / 60)}`).join(', ') : 'Bugün başka vapur yok')))); }))); for (const i of I.slice(0, 3)) O.vapur?.sor(i);
}
/* ---------- Pano ---------- */
function pano(k) {
  const y = acik, yildiz = el('button', { type: 'button', class: 'yazi-dugme', onclick: () => { const F = favlar(), v = F.some(f => f.ad === y.ad && String(f.kod) === String(y.kod)); bellek.yaz({ fav: v ? F.filter(f => !(f.ad === y.ad && String(f.kod) === String(y.kod))) : [y, ...F].slice(0, 20) }); yildizYaz(); } });
  const yildizYaz = () => yazi(yildiz, favlar().some(f => f.ad === y.ad && String(f.kod) === String(y.kod)) ? 'Yıldızı kaldır' : 'Yıldızla'); yildizYaz();
  k.replaceChildren(el('div', { class: 'ara-ust' }, el('button', { type: 'button', class: 'geri', onclick: () => { acik = null; kurEkran(); } }, 'Duraklar'), yildiz), el('h1', { class: 'baslik orta' }, y.ad), el('p', { class: 'soluk', id: 'd-alt' }), el('div', { class: 'pano', id: 'd-pano' }), el('p', { class: 'soluk', id: 'd-durum', role: 'status' }), el('div', { class: 'ikili' }, el('button', { type: 'button', class: 'dugme', onclick: () => O.yolaCik('nereden', y) }, 'Buradan çık'), el('button', { type: 'button', class: 'dugme ikinci', onclick: () => O.yolaCik('nereye', y) }, 'Buraya git')), el('div', { id: 'd-son' })); if (O.A) for (const i of dugumler(y)) O.vapur?.sor(i); durakCiz();
}
/** Duraktan geçecekler: [{hat|ad, son, dk, canli, sik}] */
export function gelecekler(y, t = Date.now()) {
  const A = O.A.gunKoy(t - zaman(t).dk * 60e3 + 12 * 3600e3), z = zaman(t), bas = t - z.dk * 60e3, tar = tarifeGun(bas + 12 * 3600e3), su = z.dk * 60, L = [], km = (A.model.kalkis || [0.6, 1.2, 2.3])[1] * 60, SON = [];
  for (const i of dugumler(y)) for (const [p, j] of A.gecen(i)) {
    const d = A.desen[p]; if (j === d.N.length - 1) continue;
    if (d.tip === 'oto') {
      const D = O.C.durak[A.kod[i]], taze = D && O.C.gecerli(D.t, 120e3, t), oku = O.C.okundu[d.hat] && O.C.gecerli(O.C.okundu[d.hat], 120e3, t); let yolda = [];
      if (taze || oku) yolda = O.C.hattaki(d.hat, d.yon).filter(o => o.s > (O.A.basla?.(d.k) || 150) && o.s < d.S[j] + 60 && O.C.gecerli(o.son, 150e3, t)).map(o => { const a = A.sure(d.k, o.s), b = A.sure(d.k, d.S[j]), r = A.pay(d.k, Math.max(20, b - a)); return { dk: Math.max(0, ((b - a) * Math.exp(r[1]) * A.carpan(d.k, su, tar, false, b - a) - (t - o.t) / 1000) / 60), canli: true, id: o.id }; });
      const K = d.K[tar], tarife = []; for (const q of K) { const v = q + A.carpan(d.k, q, tar) * d.M[j]; if (v < su - 30) continue; if ((taze || oku) && q < su - 180) continue; if (yolda.length && q < su + 60 && q > su - 180 && yolda.some(o => Math.abs(o.dk * 60 + su - v) < 240)) continue; tarife.push({ dk: (v - su) / 60, canli: false }); if (tarife.length > 2) break; }
      for (const g of [...yolda, ...tarife].sort((a, b) => a.dk - b.dk).slice(0, 3)) L.push({ ...g, hat: d.hat, yon: d.yon, son: d.son, k: d.k, tip: 'oto', i, p }); if (K.length) SON.push({ ad: String(d.hat), son: d.son, dk: (K[K.length - 1] + A.carpan(d.k, K[K.length - 1], tar) * d.M[j]) / 60 });
    } else if (d.tip === 'tren') { const T = A.tren(d, tar); for (const q of T.filter(q => q.k[j] >= su - 20).slice(0, 3)) L.push({ dk: (q.k[j] - su) / 60, ad: d.tur === TUR.izban ? 'İZBAN' : 'VAPUR', son: d.son, k: p, tip: 'tren', saat: true, i, p, bas: q.k[0] }); if (T.length) SON.push({ ad: d.tur === TUR.izban ? 'İZBAN' : 'Vapur', son: d.son, dk: T[T.length - 1].k[j] / 60 }); }
    else { const s = siklikDk(d.P[tar], su - d.R[j]); L.push({ dk: s ? s / 2 : 999, sik: s, ad: d.tur === TUR.metro ? 'METRO' : 'TRAM', son: /yönü$/.test(d.yonAd) ? d.son : `${d.yonAd}, ${d.son}`, k: p, tip: 'sik' }); const P = d.P[tar]; if (P.length) SON.push({ ad: d.tur === TUR.metro ? 'Metro' : 'Tram', son: d.son, dk: (P[P.length - 1][1] + d.R[j]) / 60 }); }
  }
  // Aynı hattın aynı yönü bir kez: ilk gelen yazılır, sonrakiler yanında
  const G = new Map(); for (const g of L.sort((a, b) => a.dk - b.dk)) { const k = `${g.hat || g.ad}|${g.son}`; if (!G.has(k)) G.set(k, { ...g, sonra: [] }); else if (G.get(k).sonra.length < 2) G.get(k).sonra.push(g.dk); }
  const SS = new Map(); for (const s of SON) { const k = `${s.ad}|${s.son}`; if (!(SS.get(k)?.dk > s.dk)) SS.set(k, s); }
  return { L: [...G.values()].filter(g => g.dk < 900), SON: [...SS.values()].sort((a, b) => a.dk - b.dk), dk: z.dk };
}
/** İskelede bugün iptal olan seferler */
const vapurDurumu = D => { const i = D.find(i => O.A.tur[i] === TUR.vapur); if (i === undefined) return ''; const L = O.vapur?.iptaller(i) || [], T = [...new Set(L.map(q => saatYaz(q.t / 60)))]; return T.length ? `Belediye bugün ${T.slice(0, 6).join(', ')}${T.length > 6 ? ' ve sonrası' : ''} vapurlarını iptal etti.` : ''; };
export function durakCiz() {
  if (!O || !acik || document.body.dataset.ekran !== 'duraklar' || !$('#d-pano')) return; if (!O.A) { yazi($('#d-durum'), 'Yükleniyor.'); O.agHazir.then(durakCiz); return; }
  const { L, SON, dk } = gelecekler(acik), k = $('#d-pano'), en = $('#d-alt').clientWidth - 28, sag = g => (g.tip === 'sik' ? (g.sik ? `${String(Math.round(g.sik))} DK` : 'KAPALI') : g.dk < 0.8 && g.canli ? 'GELDİ' : g.dk < 45 && !g.saat ? `${Math.max(1, Math.round(g.dk))} DK` : saatYaz(dk + g.dk)), R = L.slice(0, 12), yeni = R.map(g => `${g.hat || g.ad}${g.son}${sag(g)}${g.canli}`).join() + en;
  const D = dugumler(acik), oto = D.filter(i => O.A.tur[i] === 0), taze = oto.some(i => O.C.gecerli(O.C.durak[O.A.kod[i]]?.t || 0, 120e3)), il = O.A.ilce(D[0]);
  yazi($('#d-alt'), [il, oto.length > 2 ? `${oto.length} peron` : oto.length ? `durak ${oto.map(i => O.A.kod[i]).join(', ')}` : null].filter(Boolean).join(', '));
  if (yeni !== im && en > 100) { im = yeni; k.replaceChildren(...R.map(g => { const c = el('canvas'); ledDurak(c, { no: g.hat || g.ad, yazi: g.hat ? O.A.yonAd(g.hat, g.yon) : g.son, sag: sag(g), canli: g.canli }, en); const e = `${g.hat || g.ad}, ${g.son} yönü, ${g.tip === 'sik' ? `${g.sik} dakikada bir` : dakika(g.dk)}${g.canli ? ', canlı' : ', tarifeye göre'}`; return g.tip !== 'sik' ? el('button', { type: 'button', 'aria-label': `${e}. Yetişir miyim?`, onclick: () => O.seferAc([g.i], yonAnahtar(O.A, g.p), g.bas ?? null, g.son, 0, dk * 60 + g.dk * 60) }, c) : el('div', { class: 'pano-satir', role: 'img', 'aria-label': e }, c); })); }
  yazi($('#d-durum'), !R.length ? 'Bugün buradan başka araç geçmiyor.' : !oto.length ? (L.some(g => g.tip === 'sik') ? 'Sağdaki sayı kaç dakikada bir geldiği.' : vapurDurumu(D) || 'Saatler tarifeden. Birine dokun, yetişir misin söyleyelim.') : taze ? O.C.kesik ? 'Belediyenin servisi şu an cevap vermiyor. Yeşil ışıklılar son görüldükleri yere göre.' : 'Yeşil ışıklı satırlar canlı, öbürleri tarifeye göre. Birine dokun, yetişir misin söyleyelim.' : O.C.hata ? 'Canlı bilgi gelmiyor, tarifeye bakıyorum.' : 'Yaklaşan otobüslere bakıyorum.');
  const s = $('#d-son'), si = SON.map(x => x.ad + x.son + Math.round(x.dk)).join(); if (s.dataset.im !== si) { s.dataset.im = si; s.replaceChildren(el('h2', {}, 'Günün son seferi'), el('ul', { class: 'son-liste' }, SON.map(x => el('li', { class: x.dk < dk ? 'gecti' : '' }, el('b', {}, x.ad), el('span', {}, `${x.son} yönü`), el('span', { class: 'saat' }, saatYaz(x.dk)))))); }
}
