import { $, el, TEL, yazi, bellek, dkYaz, dakika, tl, tarihYaz, UNDE, konumAl, saatEk, ekli, ikon, hatIsaret, kalkisSatiri, VERI } from './ortak.js';
import { Yol, zaman, saatYaz, trenler, trenGun, metroAralik, varis, sonHiz, ihtimal, hal, xy, saatCarpan, yayKat, yayTaban, yayAc } from './hesap.js';
import { Ag, tabloAc, tarifeGun, TUR } from './ag.js';
import { Plan, ucretYol } from './plan.js';
import { Canli } from './canli.js';
import { makasCiz } from './makas.js';
import { Harita } from './harita.js';
import * as YOL from './yolculuk.js';
import * as DUR from './duraklar.js';
import * as SEF from './sefer.js';
import * as YD from './yolda.js';
import { VapurDurum } from './vapur.js';
import { konumSakla, listeSatiri, yerler, yerSec, KAYIT } from './sec.js';
import { manzara, logo } from './manzara.js';
import { isik, isikDene, koyuMu, secim, gorunumKoy, sakinMi, hareketKoy, degisince, izle as gorunumIzle, uygula as gorunumUygula } from './gorunum.js';
import { levhaAc, levhaKapat, geriGeldi } from './levha.js';
import { Yerler } from './yer.js';
import { gecerli, uygula, hedefler as gunHedef } from './tarife.js';

const SITE = 'https://barankaplan35.github.io/izmir-gecikme/';
const HAM = 'https://raw.githubusercontent.com/BaranKaplan35/izmir-gecikme/main/';
const D = { hat: null, yon: null, hedef: {}, taraf: 'k', yuru: {}, kart: 0, bin: {}, cik: {}, sonHat: [], ...bellek.oku(), oto: null, tren: null };
const sakla = () => bellek.yaz({ hat: D.hat, yon: D.yon, hedef: D.hedef, taraf: D.taraf, yuru: D.yuru, kart: D.kart, bin: D.bin, cik: D.cik, sonHat: D.sonHat });

let V, M, Y = {}, C, H, A = null, P = null, zemin; const O = { D, sakla };
/** Bir hattın bir yönü. Dört ana hat hemen, öbürleri ağ yüklenince bilinir. */
const yolBul = (h, y) => Y[`${h}-${y}`] || (A && A.yol(h, y)) || null;
const yol = () => (D.hat ? yolBul(D.hat, D.yon) : null);
const modBellek = {};
/** Hattın süre modeli: kendi tablosu varsa o, yoksa bütün ağ için öğrenilen tablo */
function mod(k) {
  const z = simdiZ(), can = A?.anlikKat?.(k, z.dk * 60) || 1, f = Math.round(saatCarpan(M, k, z.dk, z.tarife) * can * 50) / 50, h = yayKat(M, z.dk, z.tarife).map(v => Math.round(v * 20) / 20), a = `${k}|${f}|${h}|${Math.round(can * 50)}`; if (modBellek[a]) return modBellek[a];     // tablo boş yol süresi; şu anki saatin çarpanıyla
  const T = M.tablo[k] || (M.genel?.[k] ? Array.from(tabloAc(M.genel[k])) : [0.16]); return (modBellek[a] = { ...M, ag: M.tablo[k] ? M.ag : null, tablo: { [k]: f === 1 ? T : T.map(v => v * f) }, yayilim: yayTaban(M, k).map(r => yayAc(r, h, Math.log(can))) });
}
const kalkis = (h, y, tar) => (V.hat[h] ? V.hat[h].kalkis[tar][y] : A ? A.kalkis(h, y, tar) : []);
/** Zaman, resmî tatili de bilerek */
const simdiZ = (t = Date.now()) => { const z = zaman(t); return { ...z, tarife: tarifeGun(t - z.dk * 60e3 + 12 * 3600e3) }; };

/* ---------- Hedef ---------- */
/** Bu yönde inilebilecek yerler: önce trene, metroya geçilenler, sonra bütün duraklar */
function hedefler(y) {
  const T = y.aktarma.map((a, i) => ({ ...a, i, s: y.durak[a.durak][2], d: y.durak[a.durak][1], ad: (a.tur === 'izban' ? V.izban : V.metro).ist.find(x => x[0] === a.ist)[1] })).filter(a => a.s > Math.min(3600, y.uz * 0.25) && !(a.d === 'Son Direk'));
  return [...T, ...y.durak.map((d, i) => ({ tur: 'durak', ist: d[0], durak: i, m: 0, i: 1000 + i, s: d[2], d: d[1], ad: d[1] })).filter((d, i) => i > 0)];
}
const anahtar = a => `${a.tur}${a.ist}-${a.durak}`;
function hedef() {
  const y = yol(), L = hedefler(y), k = `${D.hat}-${D.yon}`, kayitli = L.find(a => anahtar(a) === D.hedef[k]); if (kayitli) return kayitli;
  const T = L.filter(a => a.tur !== 'durak'), son = T.filter(a => a.ad === y.son); return son[0] || T.at(-1) || L.at(-1);
}
const durakAd = a => { if (a.tur === 'durak') return a.d; const d = a.d.replace('Aktarma Merkezi', 'Aktarma'), m = a.tur === 'metro' && !/metro/i.test(d) ? ' metro' : ''; return d.includes(a.ad) ? d + m : `${d} (${a.ad}${m || ' İZBAN'})`; };
const yuruDk = h => (h.tur === 'durak' ? 0 : D.yuru[anahtar(h)] ?? Math.max(2, Math.round(1.5 + h.m * 1.35 / 75)));
/** O istasyondaki tren yönleri: adları son istasyonlardan değil, yolcunun bildiği yerlerden */
const KUZEY = new Set([1, 2, 3, 4]);
const tarafAd = (h, t) => (h.tur !== 'izban' ? '' : t === 'k' ? (h.ad === 'Menemen' || KUZEY.has(h.ist) ? 'Aliağa yönü' : 'Menemen, Aliağa yönü') : V.izban.ist.findIndex(x => x[0] === h.ist) > V.izban.ist.findIndex(x => x[1] === 'Alsancak') ? 'Cumaovası, Selçuk yönü' : 'İzmir yönü');

/* ---------- Otobüslerin varışı ---------- */
/** Konum yaklaşık dakikada bir yenileniyor; arada otobüsün tablodaki hızla yürüdüğünü varsay (en çok 80 saniye) */
function tahminiYer(o, t = Date.now()) {
  const y = yolBul(o.hat, o.yon), k = `${o.hat}-${o.yon}`; if (o.s < 150 || !M || !y) return o.s; const p = mod(k).tablo[k], g = Math.min(C.kesik ? 480 : o.yok ? 360 : 80, (t - o.t) / 1000);
  return Math.min(y.uz, o.s + g / p[Math.min(p.length - 1, Math.floor(o.s / M.parca))]);
}
function gelisler(h, t = Date.now()) {
  const y = yol(), z = simdiZ(t), R = [], K = kalkis(D.hat, D.yon, z.tarife).filter(k => k >= z.dk - 2), m = mod(`${D.hat}-${D.yon}`); let sira = 0;
  for (const o of C.hattaki(D.hat, D.yon).sort((a, b) => b.s - a.s)) {
    if (o.s > h.s + 60) continue;
    if (o.s < 150) {                                     // ilk durakta bekliyor: sıradaki kalkışa ata
      const k = K[sira++]; if (k === undefined) continue; const v = varis(m, y, t, 0, h.s);
      R.push({ id: o.id, o, bekliyor: k, en: k - z.dk + v.en / 60, orta: k - z.dk + v.orta / 60, gec: k - z.dk + 2 + v.gec / 60 }); continue;
    }
    const v = varis(m, y, o.t, o.s, h.s, sonHiz(m, y, o.iz)), g = Math.min(o.yok ? 360 : 90, (t - o.t) / 1000), d = s => Math.max(0, s - g) / 60;
    if (o.yok && v.orta < g - 60) continue;              // görünmeyen otobüs çoktan geçmiş olmalı
    R.push({ id: o.id, o, en: d(v.en), orta: d(v.orta), gec: Math.max(0.4, d(v.gec)) });
  }
  if (!R.length) for (const k of K.slice(0, 3)) { const v = varis(m, y, t, 0, h.s); R.push({ id: 'k' + k, kalkis: k, en: k - z.dk + v.en / 60, orta: k - z.dk + v.orta / 60, gec: k - z.dk + 2 + v.gec / 60 }); }
  return R.sort((a, b) => a.orta - b.orta);
}
const nerede = g => {
  if (g.kalkis) return `${saatYaz(g.kalkis)} kalkışı`; if (g.bekliyor) return 'İlk durakta bekliyor';
  const n = yol().neresi(tahminiYer(g.o)); return g.o.yok ? `Tahminen ${n.ad} yakınında` : n.var ? `${n.ad} durağında` : `${n.ad} yakınında`;
};

/* ---------- Otobüsteyim ekranı ---------- */
const susmaDk = o => Math.max(1, Math.round((Date.now() - o.son) / 6e4));
let eskiHal = '';
function ciz() {
  if (!V || document.body.dataset.ekran !== 'ana') return; if (!D.hat || !yol()) return;
  const t = Date.now(), z = simdiZ(t), h = hedef(), y = yol(), yu = yuruDk(h), G = gelisler(h, t), duz = h.tur === 'durak';
  yazi($('#yon'), `${y.son} yönü`);
  // Seçili otobüs: kullanıcının seçtiği, yoksa ilk varacak olan
  const sec = G.find(g => g.id === D.oto) || G[0], varis50 = sec ? sec.orta + yu : null;
  const izban = h.tur === 'izban', T = izban ? trenler(trenGun(V.izban, z.tarife), h.ist, D.taraf).filter(x => x.dk >= z.dk - 0.2) : [];
  const L0 = T.map(x => ({ ...x, kal: x.dk - z.dk, p: sec ? ihtimal(sec, x.dk - z.dk - yu) : null }));
  const hed = L0.find(x => x.dk === D.tren) || (sec ? L0.find(x => x.p >= 0.07) : L0[0]); if (D.tren && hed?.dk !== D.tren) D.tren = null;
  yaz(sec, h, hed, L0, yu, varis50, z); $('#makas').hidden = duz; if (!duz) makas(sec, hed, yu);
  $('#tren-baslik').hidden = $('#trenler').hidden = duz; yazi($('#tren-baslik'), izban ? 'Trenler' : 'Metro'); $('.yuruyus-perona').hidden = duz;
  if (!duz) {
    const bas = L0.indexOf(hed), L = L0.slice(Math.max(0, bas - 1), Math.max(0, bas - 1) + 4);
    liste('#trenler', izban ? L.map(x => {
      const s = x.p === null ? null : hal(x.p), pay = sec ? x.kal - varis50 : 0;
      return kalkisSatiri({ tip: 'izban', ad: `${x.son} treni`, alt: x.p === null ? null : Math.abs(pay) < 0.5 ? 'Payın yok' : pay > 0 ? `${dkYaz(pay)} payın var` : `${dkYaz(-pay)} geç kalıyorsun`, saat: saatYaz(x.dk), hal: s, soz: s && { yesil: 'Yetişirsin', sari: 'Ucu ucuna', kirmizi: 'Kaçar' }[s], secili: x === hed, f: () => { D.tren = x.dk; ciz(); } });
    }) : [el('li', { class: 'bosluk' }, metroYazi(z))], izban ? `Bu yöne bugün başka tren yok. İlk tren ${saatYaz(trenler(trenGun(V.izban, z.tarife), h.ist, D.taraf)[0]?.dk ?? 330)}.` : '');
  }
  liste('#otobusler', G.slice(0, 5).map(g => kalkisSatiri({ tip: 'otobus', no: D.hat, ad: nerede(g), alt: g.bekliyor ? `${saatYaz(g.bekliyor)} seferi` : g.kalkis ? 'Tarifeye göre, canlı değil' : g.o.yok ? `Yeri ${susmaDk(g.o)} dakikadır gelmiyor` : null, saat: dkYaz(g.orta), soz: `${saatYaz(z.dk + g.orta)} ${h.durak === y.durak.length - 1 ? 'varış' : 'durakta'}`, canli: !g.kalkis && !g.bekliyor && !g.o?.yok, secili: g === sec, f: () => { D.oto = g.id; D.tren = null; ciz(); } })), 'Şu an bu yöne giden otobüs görünmüyor.');
  takipYaz(sec, h, yu); kartYaz(h, z, sec);
  yazi($('#yuru'), `${yu} dk`); yazi($('#yuru-ac'), `${h.d} durağından`);
  const az = !M.tablo[`${D.hat}-${D.yon}`];
  yazi($('#dipnot'), `Otobüsün yeri canlı, dakikada bir yenileniyor.${duz ? '' : ' Tren saatleri tarifeden; tren gecikirse bunu göremiyoruz.'}${az ? ` ${D.hat} hattını yeni kaydetmeye başladık; süre, aynı yollardan geçen öbür otobüslerden öğrenildi.` : M.bilgi?.sefer < 400 ? ` Varış tahmini şimdilik ${M.bilgi.sefer} seferlik kayıttan öğrendi, her gün biraz daha düzelecek.` : ''} Veri: İzmir Büyükşehir Belediyesi Açık Veri Portalı.`);
}
const metroYazi = z => { const a = metroAralik(V.metro, z.tarife, z.dk); return a ? `Metro şu an ${String(a).replace('.', ',')} dakikada bir geliyor.` : 'Metro şu an çalışmıyor. İlk sefer 06.00.'; };
function yaz(sec, h, hed, L, yu, v50, z) {
  let k, c, s = 'bos'; const saat = d => saatYaz(d), sonraki = hed && L[L.indexOf(hed) + 1], kes = C.hata >= 1 && !(C.okundu[D.hat] > Date.now() - 120e3);
  if (!C.okundu[D.hat] && !C.hata) { k = 'Bakıyorum'; c = 'Otobüslerin yeri geliyor.'; }
  else if (!sec) { k = 'Sefer yok'; c = `${D.hat} bugün bu yöne artık kalkmıyor.`; }
  else if (h.tur === 'durak') { k = sec.orta < 0.7 ? 'Durakta' : dkYaz(sec.orta); c = sec.orta < 0.7 ? `${h.d} durağına geldin.` : `${saat(z.dk + sec.orta)} gibi ${h.d} durağındasın.${sec.gec - sec.orta > 2 ? ` Kötü ihtimalle ${saat(z.dk + sec.gec)}.` : ''}`; }
  else if (h.tur === 'metro') { const a = metroAralik(V.metro, z.tarife, z.dk + v50); if (a) { s = 'yesil'; k = 'Bekletmez'; c = `${saat(z.dk + v50)} gibi perondasın. Metro ${String(a).replace('.', ',')} dakikada bir geliyor.`; } else { s = 'kirmizi'; k = 'Metro yok'; c = `${saat(z.dk + v50)} gibi varırsın, metro o saatte çalışmıyor.`; } }
  else if (!hed) { s = 'kirmizi'; k = 'Tren kalmadı'; c = `${saat(z.dk + v50)} gibi perondasın, bu yöne giden son tren o zamana kadar kalkmış olur.`; }
  else {
    const pay = hed.kal - v50, ad = `${saat(hed.dk)} ${hed.son}`; s = hal(hed.p); const m = Math.max(1, Math.round(Math.abs(pay)));
    if (s === 'yesil') { k = 'Yetişirsin'; c = `${saat(z.dk + v50)} gibi perondasın, ${ad} trenine ${m} dakika var.`; }
    else if (s === 'sari') { k = 'Ucu ucuna'; c = `${ad} treni için ${pay >= 0.5 ? `payın ${m} dakika` : pay > -0.5 ? 'hiç payın yok' : `${m} dakika geride kalıyorsun`}. Böyle 10 seferin ${UNDE[Math.max(1, Math.min(9, Math.round(hed.p * 10)))]} yetişilir.${sonraki ? ` Kaçırırsan ${saat(sonraki.dk)} var.` : ''}`; }
    else { k = 'Yetişemezsin'; c = `${ad} treninden ${m} dakika sonra perondasın.${sonraki ? ` Sonraki ${saat(sonraki.dk)}, ${dkYaz(Math.max(0, sonraki.kal - v50))} beklersin.` : ' Bu yöne başka tren yok.'}`; }
  }
  const yazili = k !== 'Bakıyorum' && k !== 'Sefer yok';
  if (sec?.kalkis && yazili) c = `${kes ? 'Canlı konum gelmiyor, tarifeye bakıyorum. ' : 'Yolda otobüs yok. '}${saat(sec.kalkis)} seferine binersen: ` + c[0].toLocaleLowerCase('tr') + c.slice(1);
  else if (sec?.bekliyor && yazili) c = `${saat(sec.bekliyor)} seferi kalkmak üzere. ` + c;
  else if (sec?.o?.yok && susmaDk(sec.o) >= 2) c = `Otobüsün yeri ${susmaDk(sec.o)} dakikadır gelmiyor, tahmin ediyorum. ` + c;
  basYaz($('#ana .dark'), s); if ($('#karar').textContent !== k) { $('#karar').textContent = k; oturt($('#karar')); } yazi($('#cumle'), c); if (eskiHal !== s) { eskiHal = s; cubuk(); }
}
/** Tasarımın bir birimi: ekran 390 genişken 1. Telefon daraldıkça ya da genişledikçe büyük yazılar ve manzara aynı oranda değişir */
const birim = () => Math.max(0.8, Math.min(1.14, (genis() ? $('#alt').clientWidth : document.documentElement.clientWidth) / 390));
const birimKoy = () => document.documentElement.style.setProperty('--b', birim().toFixed(3));
/** Büyük sözü satıra sığdırır; en çok data-en piksel */
function oturt(k) { if (!k || !k.textContent) return; const w0 = k.parentNode.clientWidth - 42; if (w0 < 60) return; k.style.fontSize = '100px'; const g = document.createRange(); g.selectNodeContents(k); const w = g.getBoundingClientRect().width; if (w) k.style.fontSize = `${Math.min((+k.dataset.en || 44) * birim(), 100 * w0 / w).toFixed(1)}px`; }
/** Koyu başlığın hâli ve gökyüzü */
function basYaz(k, hal) { if (!k) return; const h = O.halDene || hal; if (k.dataset.hal !== h) k.dataset.hal = h; manzara(k.querySelector('.manzara'), 'sade', h, isik()); }

/* ---------- Makas ---------- */
const makas = (sec, hed, yu) => makasCiz($('#makas'), { ust: sec || null, yu, alt: hed ? hed.kal : null, altYazi: hed ? saatYaz(hed.dk) : '', im: D.hat, isaret: e => e.replaceChildren(hatIsaret('otobus', D.hat)) });
const listeIm = new WeakMap();
/** Değişmeyen liste yeniden kurulmaz */
function liste(k, L, bos) { const u = $(k), a = document.activeElement, im = L.map(e => e.outerHTML).join('') || bos; if (listeIm.get(u) === im) return; listeIm.set(u, im); const i = u.contains(a) ? [...u.children].findIndex(c => c.contains(a)) : -1; u.replaceChildren(...(L.length ? L : [el('li', { class: 'bosluk' }, bos)])); if (i >= 0) u.children[i]?.querySelector('button')?.focus({ preventScroll: true }); }

const UST = { yol: '#y-gok', plan: '#p-bas', sefer: '#s-bas', ana: '#ana .dark', ray: '#r-bas', sec: '#sec-gok' };
/** Ekranın üst şeridi ve telefonun saat, pil, gezinme yazıları ekranın rengine uyar */
function cubuk() {
  const koyu = koyuMu(), e = document.body.dataset.ekran, k = UST[e] && $(UST[e]), c = k && getComputedStyle(k), renk = c ? c.getPropertyValue('--ustrenk').trim() : getComputedStyle(document.body).backgroundColor, beyaz = c ? c.getPropertyValue('--beyaz').trim() === '1' : koyu;
  document.documentElement.style.setProperty('--serit', renk); document.querySelector('meta[name=theme-color]').content = renk; TEL?.cubuk(beyaz, koyu);
}

/* ---------- Kart: ne kadar bakiye gerekir ---------- */
const tlYaz = (k, x) => { const t = tl(x); if (k.dataset.t !== t) { k.dataset.t = t; k.replaceChildren(t, el('small', {}, 'TL')); } };
const sec1 = (id, L, v, f) => { const s = $(id); s.replaceChildren(...L.map(([d, a]) => el('option', { value: d, selected: String(d) === String(v) }, a))); s.onchange = e => { f(e.target.value); sakla(); ciz(); }; };
function kartKur() {
  const U = V.ucret, h = hedef(), k = `${D.hat}-${D.yon}`, y = yol(), T = U.tarife[U.hat[D.hat] || 'A'];
  sec1('#kart-tur', U.kart.map((a, i) => [i, a]), D.kart, v => { D.kart = +v; });
  $('#u-bin-satir').hidden = !T.km; if (T.km) { const L = y.durak.map((d, i) => [i, d[1]]).filter(([i]) => i < h.durak); if (!(D.bin[k] < h.durak)) D.bin[k] = 0; sec1('#u-bin', L, D.bin[k], v => { D.bin[k] = +v; }); }
  const tren = h.tur === 'izban'; $('#u-cik-satir').hidden = !tren; $('#u-tren').parentNode.hidden = h.tur === 'durak';
  if (tren) { const i = U.izban.findIndex(x => x[0] === h.ist), L = D.taraf === 'k' ? U.izban.slice(0, i).reverse() : U.izban.slice(i + 1); sec1('#u-cik', [['', 'Seç'], ...L.map(x => [x[0], x[1]])], L.some(x => x[0] === D.cik[D.taraf]) ? D.cik[D.taraf] : '', v => { D.cik[D.taraf] = +v || null; }); }
}
function kartYaz(h, z, sec) {
  $('#ana .bilet').hidden = !A; if (!A) return; const U = V.ucret, k = `${D.hat}-${D.yon}`, p = A.hatlar[D.hat]?.yon[D.yon]; if (p === undefined) return; const d = A.desen[p], T = U.tarife[U.hat[D.hat] || 'A'], su = z.dk * 60, i = [...d.N].findIndex((n, j) => A.kod[n] === yol().durak[h.durak][0] && Math.abs(d.S[j] - h.s) < 30), in_ = i > 0 ? i : d.N.length - 1, bin = T.km ? Math.min(in_ - 1, D.bin[k] ?? 0) : 0;
  const B = [{ tip: 'otobus', hat: D.hat, yon: D.yon, p, bin, in: in_, kalk: su }], tren = h.tur === 'izban', cik = tren ? D.cik[D.taraf] : null, binN = A.ist[`1-${h.ist}`], u0 = ucretYol(A, U, { bacak: B }, D.kart);
  if (tren) B.push({ tip: 'izban', binN, inN: A.ist[`1-${cik || h.ist}`], kalk: su + 1800 }); else if (h.tur === 'metro') B.push({ tip: 'metro', kalk: su + 1800 }); const u = ucretYol(A, U, { bacak: B }, D.kart), s0 = u.satir[0], s1 = u.satir[1];
  tlYaz($('#u-oto'), s0.bloke); if (s1) tlYaz($('#u-tren'), u.kartta); yazi($('#u-tren-yazi'), tren ? 'Trene de geçeceksen' : 'Metroya da geçeceksen');
  const n = []; if (s0.yari) n.push(`Halk Taşıt saatindesin, otobüs${tren ? '' : ' ve metro'} yarı fiyat.`); if (s0.iade) n.push(`${D.hat} binişte son durağa kadar olan ücreti bloke eder. İnerken kartını iade cihazına okut, fazlası geri gelir.`);
  if (tren) n.push(s0.iade ? 'İZBAN turnikesi de aynı şekilde çalışır.' : 'İZBAN turnikesi en uzak istasyonun ücretini bloke eder. Trenden inince kartını iade cihazına okut, fazlası geri gelir.'); if (h.tur !== 'durak') n.push(T.aktarma ? 'Otobüse bindikten sonra 90 dakika içinde geçersen aktarma sayılır.' : 'Bu hatta aktarma indirimi yok.'); if (u.yaklasik) n.push('Durak mesafesini kendimiz ölçtük, tutar birkaç lira oynayabilir.');
  yazi($('#u-not'), n.join(' ')); const t = h.tur === 'durak' ? (s0.iade ? u0.toplam : null) : tren && !cik ? null : u.toplam; $('#u-toplam').hidden = t === null; if (t !== null) yazi($('#u-toplam'), h.tur === 'durak' ? `Burada inersen yolculuğun tutarı ${tl(t)} TL.` : s1.tutar ? `Yolculuğun tutarı ${tl(t)} TL. Otobüs ${tl(s0.tutar)}, ${tren ? 'tren' : 'metro'} ${tl(s1.tutar)}.` : `Yolculuğun tutarı ${tl(t)} TL, ${tren ? 'tren' : 'metro'} aktarmaya dahil.`);
  yazi($('#u-tarih'), `İzmirim Kart tarifesi, ${tarihYaz(U.gecerli)}. Son bakılan gün ${tarihYaz(U.bakildi)}.`);
}

/* ---------- İnerken haber ver (yalnızca Android uygulamasında) ---------- */
/** Takip servisinin ihtiyacı olan her şey: güzergâh, duraklar, süre tablosu */
function yolVeri(hat, yon) { const y = yolBul(hat, yon), k = `${hat}-${yon}`, m = mod(k), z = simdiZ(); return { guz: y.P.flatMap(p => p.map(Math.round)), durak: y.durak.map(d => [d[1], d[2]]), tablo: m.tablo[k].map(v => +v.toFixed(4)), yay: m.yayilim, kalkis: kalkis(hat, yon, z.tarife) }; }
function takipYaz(sec, h, yu) {
  if (!TEL) return; const b = $('#takip-dugme'), p = $('#takip-yazi'), d = JSON.parse(TEL.takip() || 'null'), hazir = sec && !sec.kalkis, duz = h.tur === 'durak'; $('#takip').hidden = false;
  const ad = d ? 'Takibi bitir' : 'İnerken haber ver', y = d ? (d.mod === 'cik' ? 'Çıkma vakti için kurulu bir haber var.' : `${d.hat} izleniyor. Ekranı kapatabilirsin, ${d.durak} durağına yaklaşınca titreyeceğim.${d.bildirim ? '' : ' Bildirim izni kapalı, yalnızca titreşimle haber verebilirim.'}`) : hazir ? `Ekranı kapatsan da otobüsünü izlerim. Durağa yaklaşınca titrerim${duz ? '.' : ', trenin kaçacaksa haber veririm.'}` : 'Otobüs yola çıkınca açılır.';
  if (b.textContent !== ad) { b.replaceChildren(ikon(d ? 'check' : 'bell'), ad); b.className = d ? 'primary bell set' : 'primary bell'; } b.disabled = !d && !hazir; yazi(p, y);
  b.onclick = () => { d ? TEL.takipBitir() : TEL.takipBaslat(JSON.stringify({ hat: D.hat, yon: D.yon, oto: sec.id, s: h.s, durak: h.d, tur: h.tur, ist: h.ist, taraf: D.taraf, yuru: yu, tren: D.tren, yol: yolVeri(D.hat, D.yon) })); setTimeout(ciz, 300); };
}

/* ---------- Hat seçimi ---------- */
const genis = () => innerWidth >= 760;
/** Bugün o yöne sıradaki kalkış; bugünlük bittiyse yarının ilk seferi */
function sirada(h, y) { const z = simdiZ(), K = kalkis(h, y, z.tarife), k = K.find(k => k >= z.dk) ?? kalkis(h, y, tarifeGun(Date.now() + 864e5))[0]; return k === undefined ? '' : saatYaz(k); }
let panoSaat = '';
const sonAd = (h, y) => yolBul(h, y)?.son || '', tabela = (h, y) => (V.hat[h] || !A ? sonAd(h, y) : A.yonAd(h, y));
function hatPano(k, L, saat = true) { k.replaceChildren(...L.map(([h, y, id]) => { const s = saat ? sirada(h, y) : '', a = tabela(h, y), b = kalkisSatiri({ tip: 'otobus', no: h, ad: `${a} yönü`, saat: s, etiket: `${h}, ${a} yönü${s ? `, sıradaki kalkış ${s}` : ''}`, f: () => { hatSec(+h, +y); if (id) { D.oto = id; ciz(); } } }); if (!s) b.querySelector('.sag').replaceChildren(ikon('right')); return b; })); }
function secimKur() {
  if ($('#sec').hidden) return; panoSaat = saatYaz(zaman().dk); const q = $('#hat-ara').value.trim(), L = [], ek = h => { for (const y of [1, 2]) if (yolBul(h, y)) L.push([h, y]); };
  if (q) { if (!A) { yazi($('#sec-ad'), 'Hatlar yükleniyor'); O.agHazir.then(secimKur); hatPano($('#sec-pano'), []); return; } const R = A.ara(q).hat; R.slice(0, 5).forEach(h => ek(h.no)); yazi($('#sec-ad'), L.length ? 'Yönünü seç' : 'Böyle bir hat yok'); }
  else { const S = D.sonHat.filter(h => yolBul(h, 1) || yolBul(h, 2)).slice(0, 4), B = [748, 749, 602, 800]; [...S, ...(S.length ? [] : B)].forEach(ek); yazi($('#sec-ad'), S.length ? 'Son baktıkların' : 'Menemen hatları'); }
  hatPano($('#sec-pano'), L); vapurPano(!q);
}
/** Yoldaki vapurlar: varış iskelesi ve saati; dokununca Vapurdayım açılır */
function vapurPano(goster) {
  const k = $('#vapurda'); if (!goster || !A) { k.hidden = true; if (!A) O.agHazir.then(() => !$('#sec').hidden && secimKur()); return; } const su = zaman().dk * 60, L = YD.yoldakiVapurlar().filter(v => v.v > su + 20).slice(0, 8); k.hidden = !L.length;
  $('#vapur-liste').replaceChildren(...L.map(aracSatir));
}
/** Yolda olan vapurun ya da trenin satırı: nereden nereye, ne zaman kalktı, kaçta varır */
function aracSatir(v) {
  const d = A.desen[v.p], vap = d.tur === TUR.vapur, su = zaman().dk * 60;
  return kalkisSatiri({ tip: vap ? 'vapur' : 'izban', ad: vap ? `${ekli(A.ad[d.N[0]], 'den')} ${ekli(d.son, 'e')}` : `${d.son} yönü`, alt: vap ? `${saatEk(saatYaz(v.bas / 60))} ${v.bas > su ? 'kalkacak' : 'kalktı'}` : `${A.ad[d.N[v.bin]]} ile ${A.ad[d.N[v.bin + 1]]} arasında`, saat: saatYaz(v.v / 60), f: () => YD.rayAc(v.p, v.bas, v.bin || 0) });
}
function hatSec(h, y) { D.hat = h; D.yon = y; D.oto = D.tren = null; D.sonHat = [h, ...D.sonHat.filter(x => x !== h)].slice(0, 6); sakla(); kur(); git('ana'); C.bir = true; }
/** Aramadan ya da durak panosundan bir hatta geçiş; yön bilinmiyorsa seçtirir */
function hatAc(h, y) { if (y) hatSec(h, y); else { $('#hat-ara').value = String(h); git('sec'); } }
function kur() {
  const y = yol(); if (!y) return; const L = hedefler(y), h = hedef(), k = `${D.hat}-${D.yon}`, T0 = L.filter(a => a.tur !== 'durak'), sec = a => el('option', { value: anahtar(a), selected: a.i === h.i }, durakAd(a));
  $('#degistir').replaceChildren(hatIsaret('otobus', D.hat, 'iri'));
  $('#istasyon').replaceChildren(T0.length ? el('optgroup', { label: 'Trene, metroya geçeceğim' }, T0.map(sec)) : null, el('optgroup', { label: 'Durakta ineceğim' }, L.filter(a => a.tur === 'durak').map(sec))); if (!T0.length) $('#istasyon').firstChild?.nodeType === 3 && $('#istasyon').firstChild.remove();
  $('#istasyon').onchange = e => { D.hedef[k] = e.target.value; D.tren = D.oto = null; sakla(); kur(); ciz(); };
  const T = $('#taraf'); T.hidden = h.tur !== 'izban'; T.replaceChildren(...['k', 'g'].map(t => el('button', { type: 'button', 'aria-pressed': String(D.taraf === t), onclick: () => { D.taraf = t; D.tren = null; sakla(); kur(); ciz(); } }, tarafAd(h, t))));
  kartKur();
}
/** Telefonun konumunu yakındaki otobüslerin yeriyle karşılaştırır; konum telefondan çıkmaz */
async function bul() {
  const d = $('#bul-durum'), k = $('#bul-aday'), b = $('#bul'); k.replaceChildren(); $('#bul-ray').replaceChildren(); b.disabled = true; yazi(d, 'Konumun alınıyor.'); const p = await konumAl();
  if (!p) { yazi(d, 'Konum alınamadı. Konum iznini aç ya da hat numaranı yaz.'); b.disabled = false; return; } konumSakla(p);
  yazi(d, 'Yakınındaki otobüslere bakıyorum.'); await O.agHazir; const { latitude: e, longitude: l, heading: ac, speed: hiz } = p.coords, [x, z] = xy(e, l), R = [];
  const N = A.cevre(x, z, 900).filter(([i]) => A.tur[i] === 0).sort((a, c) => a[1] - c[1]), sor = []; rayBul(e, l); for (const [i] of N) { const h = String(A.gecenHat([i])); if (!sor.some(q => q.h === h) && sor.length < 5) sor.push({ i, h }); }
  for (const { i } of sor) { await C.durakOku(A.kod[i]); await new Promise(r => setTimeout(r, 1250)); }
  for (const o of C.oto.values()) {
    if (Date.now() - o.son > 90e3) continue; const y = yolBul(o.hat, o.yon), s = tahminiYer(o), m = y?.yer(e, l, s); if (m === null || m === undefined) continue;
    if (ac != null && !Number.isNaN(ac) && hiz > 2.5) { const f = Math.abs((((90 - y.nokta(m)[2] * 180 / Math.PI) - ac) % 360 + 540) % 360 - 180); if (f > 75) continue; }
    const u = Math.abs(m - s); if (u < 1100) R.push({ o, u });
  }
  R.sort((a, c) => a.u - c.u); b.disabled = false; hatPano(k, R.slice(0, 5).map(({ o }) => [o.hat, o.yon, o.id]), false); const v = rayBul(e, l); $('#vapurda').hidden = $('#vapurda').hidden || !!v; yazi(d, R.length || v ? 'Bunlardan biri olmalı. Seninkine dokun.' : 'Yakınında yolda bir araç görünmüyor. Hat numaranı yazabilirsin.');
}
/** Konum denizde ya da ray üstündeyse, tarifeye göre orada olması gereken vapur ya da tren */
function rayBul(e, l) { const L = YD.yakinArac(e, l); $('#bul-ray').replaceChildren(...L.map(aracSatir)); return L.length; }
const adim = f => { const h = hedef(), k = anahtar(h); D.yuru[k] = Math.max(1, Math.min(20, yuruDk(h) + f)); sakla(); ozelKoy(); ciz(); };
/** Kişinin kendi ölçtüğü durak-peron süreleri planlayıcıya da geçer */
function ozelKoy() { if (!P) return; const O1 = {}; for (const k in D.yuru) { const m = k.match(/^(izban|metro)(\d+)-(\d+)$/), y = yol(); if (m && y?.durak[+m[3]] && y.aktarma.some(a => anahtar(a) === k)) O1[`${y.durak[+m[3]][0]}-${m[2]}`] = D.yuru[k]; } const once = bellek.oku().ozel || {}; const yeni = { ...once, ...O1 }; bellek.yaz({ ozel: yeni }); P.ayar({ ozel: yeni }); }

/* ---------- Harita ---------- */
let haritaSec = null, haritaPlan = null, il = null;
const planHat = () => (haritaPlan ? [...new Set(haritaPlan.y.bacak.filter(b => b.tip === 'otobus').map(b => b.hat))].slice(0, 4) : null);
async function haritaKur() {
  if (H || !V) return; if (!zemin) [zemin, il] = await Promise.all([fetch(VERI + 'zemin.json').then(r => r.json()), fetch(VERI + 'il.json').then(r => r.json()).catch(() => null)]); if (H) return;
  H = new Harita($('#harita-kutu'), zemin, il, V, yolBul, id => { haritaSec = id; haritaYaz(); });
  document.querySelectorAll('[data-y]').forEach(b => (b.onclick = () => H.yakinlas(+b.dataset.y))); haritaOdak(); haritaYaz(); O.agHazir.then(vapurHarita);
}
/** İskeleler, vapurların yolu ve tarifeye göre şu an denizde olanlar */
function vapurHarita() {
  const I = A.ham.vapur.iskele.map(q => [q[1], ...xy(q[2] / 1e5, q[3] / 1e5)]), M = new Map(); for (const d of A.desen) if (d.tur === TUR.vapur) for (const q of d.T[1].concat(d.T[2])) { const N = YD.vapurYolu(A, [d.N[0], ...(q.ugra || []), d.N[1]]); for (let i = 1; i < N.length; i++) { const a = N[i - 1], b = N[i]; if (a.k !== undefined && b.k !== undefined) M.set([a.k, b.k].sort((p, r) => p - r).join(), [a, b]); else M.set(`${a.x | 0},${b.x | 0}`, [a, b]); } if (M.size > 400) break; }
  H.vapurKoy({ iskele: I, yol: [...M.values()].map(([a, b]) => Float32Array.of(a.x, a.y, b.x, b.y)), yolda: () => YD.yoldakiVapurlar(undefined, 0).map(v => [v.x, v.y, v.ac || 0]) });
}
function haritaHatlar() { if (haritaPlan) return []; const L = yol() ? [D.hat] : [748, 749, 602, 800]; return L.flatMap(h => [1, 2].map(y => yolBul(h, y)).filter(Boolean)); }
function haritaOdak() { if (!H) return; const pay = genis() ? [60, 60, 150] : [80, 46, 180]; if (haritaPlan || (haritaSefer && H.plan)) { H.sigdir(H.planNokta(), pay); return; } const y = yol(); H.sigdir(y ? y.P : [...Y['748-1'].P, ...Y['800-1'].P], genis() ? [60, 60, 60] : [30, 44, 130]); }
/** Yolculuğu haritada gösterir */
/** Tablette harita yanda açık durur: yolculuk değişince kendiliğinden çizilir */
function genisPlan(y, a, b) { if (!genis() || !A || !y) return; haritaPlan = { y, a, b }; haritaSec = null; const ac = () => { H.planKoy(planCizgi(y, a, b)); haritaOdak(); haritaYaz(); }; H ? ac() : haritaKur().then(ac); }
/** Seçilen sefer ya da binilen vapur: durağı, oraya yürüyüş, aracın yolu. {par, nok, hat, yon, baslik, alt}; null: genel görünüş */
let haritaSefer = null;
function yandaGoster(p) { if (!genis() || !A || (!p && !haritaSefer)) return; haritaSefer = p; const ac = () => { if (haritaPlan) return; H.planKoy(p); haritaOdak(); haritaYaz(); }; H ? ac() : haritaKur().then(ac); }
function haritadaGoster(y, a, b) { if (!y || !A) return; haritaPlan = { y, a, b }; haritaSec = null; const ac = () => { H.planKoy(planCizgi(y, a, b)); haritaOdak(); haritaYaz(); }; git('harita').then(ac); }
function planCizgi(y, a, b) {
  const par = [], nok = [], N = i => [A.X[i], A.Y[i]]; let son = P.konum(a); nok.push([...son, a.ad, 'uc']);
  for (const q of y.bacak) {
    const d = A.desen[q.p], bas = N(q.binN); if (Math.hypot(bas[0] - son[0], bas[1] - son[1]) > 25) par.push({ tip: 'yuru', P: [son, bas] });
    par.push({ tip: q.tip, P: q.tip === 'otobus' ? A.yol(q.hat, q.yon).kesit(d.S[q.bin], d.S[q.in]) : q.tip === 'izban' ? H.rayYolu(A.kod[q.binN], A.kod[q.inN]) : q.tip === 'vapur' ? YD.vapurYolu(A, [q.binN, ...(A.tren(d, y.tar)[q.no]?.ugra || []), q.inN]).map(n => [n.x, n.y]) : [...d.N].slice(q.bin, q.in + 1).map(N) }); nok.push([...bas, A.adi(q.binN), q.tip]); son = N(q.inN); nok.push([...son, A.adi(q.inN), 'inis']);
  }
  const z = P.konum(b); if (Math.hypot(z[0] - son[0], z[1] - son[1]) > 25) par.push({ tip: 'yuru', P: [son, z] }); nok.push([...z, b.ad, 'uc']); return { par, nok };
}
function haritaYaz() {
  if (!H || (!genis() && document.body.dataset.ekran !== 'harita')) return; const iz = haritaSefer ? [haritaSefer.hat] : planHat(), g = [...C.oto.values()].filter(o => !iz || iz.includes(o.hat)).map(o => ({ id: o.id, hat: o.hat, yon: o.yon, s: tahminiYer(o), sec: o.id === haritaSec || (haritaSec === null && !iz && o.id === D.oto) }));
  H.guncelle(g, simdiZ().dk, haritaPlan ? null : haritaSefer ? (haritaSefer.hat && yolBul(haritaSefer.hat, haritaSefer.yon)) || null : yol(), haritaSefer ? [] : haritaHatlar(), simdiZ().tarife); const o = g.find(x => x.id === haritaSec), k = $('#harita-bilgi'); if (haritaSec && !o) haritaSec = null;
  if (o) { const y = yolBul(o.hat, o.yon), n = y.neresi(o.s), im = `${o.id}|${n.ad}|${n.var}`; if (k.dataset.im !== im) { k.dataset.im = im; k.replaceChildren(el('strong', {}, `${o.hat}, ${y.son} yönü`), `${n.ad} ${n.var ? 'durağında' : 'yakınında'}. `, el('button', { type: 'button', class: 'yazi-dugme', onclick: () => { haritaPlan = null; H.planKoy(null); hatSec(o.hat, o.yon); D.oto = o.id; ciz(); } }, 'Bu otobüsteyim')); } }
  else if (haritaPlan) { const y = haritaPlan.y, im = `plan${y.cik}`; if (k.dataset.im !== im) { k.dataset.im = im; k.replaceChildren(el('strong', {}, `${saatEk(saatYaz(y.cik / 60))} çık, ${saatEk(saatYaz(y.var / 60))} ${haritaPlan.b.ad}`), genis() ? '' : el('button', { type: 'button', class: 'yazi-dugme', onclick: () => { haritaPlan = null; H.planKoy(null); git('plan'); } }, 'Yolculuğa dön')); } }
  else if (haritaSefer) { const im = `sefer${haritaSefer.baslik}${haritaSefer.alt}`; if (k.dataset.im !== im) { k.dataset.im = im; k.replaceChildren(el('strong', {}, haritaSefer.baslik), haritaSefer.alt); } }
  else {
    const son = Math.max(0, ...Object.values(C.okundu)), hal = C.hata && son < Date.now() - 120e3 ? 'kesik' : g.length ? 'var' : Object.keys(C.okundu).length ? 'yok' : 'bekle';
    if (k.dataset.im !== hal) { k.dataset.im = hal; k.replaceChildren(hal === 'var' ? el('div', { class: 'aciklama' }, el('span', {}, el('i', { class: 'o' }), 'Otobüs, canlı'), el('span', {}, el('i', { class: 't' }), 'Tren'), el('span', {}, el('i', { class: 'v' }), 'Vapur'), el('p', {}, 'Tren ve vapur tarifeye göre. Bir otobüse dokun.')) : { kesik: 'Canlı konum gelmiyor. Trenler ve vapurlar tarifeye göre çiziliyor.', yok: 'Şu an yolda otobüs yok.', bekle: 'Otobüsler yükleniyor.' }[hal]); }
  }
}

/* ---------- Sayfalar ---------- */
const KOK = { yol: '', plan: '#yolculuk', sefer: '#sefer', ray: '#ray', ana: '#otobus', sec: '#sec', duraklar: '#duraklar', harita: '#harita', kayit: '#kayit', defter: '#defter', sayim: '#sayim', ara: '#ara' }, SEKME = { yol: 'yol', plan: 'yol', sefer: 'yol', ray: 'ana', ana: 'ana', sec: 'ana', duraklar: 'duraklar', harita: 'harita' };
let SAY = null;
async function git(ek, it = true) {
  if (ek === 'ray' && !YD.acikMi()) ek = 'sec'; if (ek === 'ana' && YD.acikMi() && it && document.body.dataset.ekran !== 'sec' && document.body.dataset.ekran !== 'sefer') ek = 'ray'; if (ek === 'ana' && !yol()) { if (D.hat && !A) { O.agHazir.then(() => document.body.dataset.ekran === 'sec' && yol() && git('ana', false)); } ek = 'sec'; } if (ek === 'ara' && !O.araBitti) ek = 'yol'; if (ek === 'plan' && !YOL.hazirMi()) ek = 'yol'; const once = document.body.dataset.ekran; if (once === 'ara' && ek !== 'ara' && O.araBitti) O.araBitti();
  // Arama, geldiği ekranın üstüne açılan bir levhadır: alttaki ekran görünür kalır
  const ust = ek === 'ara'; if (!(ust && once === 'ara')) { for (const e of document.querySelectorAll('.ekran')) { e.hidden = e.id !== ek && !(ust && e.id === once); e.inert = ust && e.id === once; } $('#alt').inert = ust; document.body.classList.toggle('levhali', ust); } document.body.dataset.ekran = ek;
  if (!ust) { const sira = ['yol', 'ana', 'duraklar', 'harita'].indexOf(SEKME[ek]); if (sira >= 0) $('#alt').style.setProperty('--tab', sira); $('#alt').classList.toggle('sekmesiz', sira < 0); for (const a of document.querySelectorAll('#alt a')) a.dataset.git === SEKME[ek] ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); }
  if (location.hash !== KOK[ek]) history[it ? 'pushState' : 'replaceState'](null, '', KOK[ek] || location.pathname + location.search); if (ek !== 'harita' && !ust) scrollTo(0, 0);
  if (genis() && (ek === 'ana' || ek === 'sec' || ek === 'duraklar' || ek === 'sefer' || ek === 'ray') && haritaPlan) { haritaPlan = null; H?.planKoy(null); }
  if (ek !== 'sefer' && ek !== 'ray' && ek !== 'ara') yandaGoster(null);
  if (ek === 'yol' || ek === 'plan') { YOL.ekranGeldi(); YOL.ciz(); oturt($(ek === 'yol' ? '#y-karar' : '#p-karar')); YOL.canliGeldi(); if (genis()) YOL.genisCiz(); } if (ek === 'ana') { kur(); ciz(); oturt($('#karar')); } if (ek === 'sec') { manzara($('#sec-manzara'), 'gun', 'bos', isik()); secimKur(); } if (ek === 'duraklar') DUR.kurEkran(); if (ek === 'sefer') SEF.kurEkran(); if (ek === 'ray') YD.kurEkran();
  if (ek === 'harita' || genis()) { await haritaKur(); H?.boyut(); if (ek === 'harita' || ek === 'ana') haritaOdak(); haritaYaz(); }
  if (ek === 'kayit') (await import('./kayit.js')).kayitKur($('#kayit .icerik'), { HAM, M, saatler: O.tarifeYazi() }); if (ek === 'defter') (await import('./defter.js')).defterKur($('#defter .icerik')); if (ek === 'sayim') { SAY = SAY || await import('./sayim.js'); SAY.sayimOrtam(O); SAY.sayimKur($('#sayim .icerik')); } else SAY?.birak();
  if (C) C.bir = true; cubuk();
}
const adres = () => Object.keys(KOK).find(k => KOK[k] && KOK[k] === location.hash) || 'yol';

/** Şu an izlenecek hatlar ve duraklar */
function izlenecek() { const e = document.body.dataset.ekran, L = e === 'yol' || e === 'plan' ? YOL.izlenecek() : e === 'ana' && D.hat ? [D.hat] : e === 'duraklar' ? DUR.izlenen() : e === 'sefer' ? SEF.izlenen() : e === 'ray' ? YD.izlenen() : e === 'sayim' && SAY ? SAY.izlenecek() : []; if (e === 'harita' || genis()) for (const h of [...(planHat() || (yol() ? [D.hat] : [748, 749, 602, 800]))]) if (!L.includes(h)) L.push(h); return L; }

const vapurKur = () => { O.vapur = new VapurDurum(A, degisti => { if (degisti) YOL.hesapla(); else YOL.ciz(); DUR.durakCiz(); SEF.ciz(); }); };
/* ---------- Ağ ve kalkış saatleri ---------- */
/** Planlayıcıyı baştan kurar: ağ, model ya da saatler değişince */
function agKur(ham) {
  for (const k in modBellek) delete modBellek[k]; A = new Ag(ham, V, M); P = new Plan(A); if (O.trafik) A.anlikKoy?.(O.trafik); O.A = A; O.P = P; if (O.YR) O.YR.A = A; const y = bellek.oku(); P.ayar({ enCok: y.yolculuk?.yuru || YOL.YURU, vapurCok: y.yolculuk?.yuru ? 0 : 18, ozel: y.ozel || {} }); vapurKur();
}
/** TRF: kullanılan tarife (tarife.json); trfGun: hangi günlerin listeleri seçili; trfSon: depoya en son ne zaman bakıldı */
let TRF = null, trfGun = '', trfSon = 0;
function saklananTarife() { try { return JSON.parse(localStorage.getItem('tarife') || 'null'); } catch { return null; } }
/** Saatler depoda her gün belediyenin listesiyle karşılaştırılır. Yenisi varsa alır, saklar ve uygular; gün değişince o günün listesine geçer */
async function tarifeYenile(bak = true) {
  if (bak) { trfSon = Date.now(); try { const r = await fetch(HAM + 'uygulama/tarife.json', { cache: 'no-cache', signal: AbortSignal.timeout(20000) }), y = r.ok ? await r.json() : null; if (gecerli(y) && (!TRF || y.tarih > TRF.tarih || (y.tarih === TRF.tarih && JSON.stringify(y) !== JSON.stringify(TRF)))) { TRF = y; trfGun = ''; try { localStorage.setItem('tarife', JSON.stringify(y)); } catch { /* yer yok: bir dahaki açılışta yine alınır */ } } } catch { /* internet yok: eldekiyle devam */ } }
  if (!TRF || !A || Object.values(gunHedef()).join() === trfGun) return; trfGun = uygula(A.ham, V, TRF); agKur(A.ham); if (H) vapurHarita(); ciz(); YOL.hesapla(true); DUR.durakCiz(); SEF.yenile(); YD.ciz(); haritaYaz();
}
O.tarifeYazi = () => (TRF ? `Kalkış saatleri belediyenin ${new Date(TRF.tarih + 'T12:00:00Z').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })} listesinden` : 'Kalkış saatleri tarifeden');
setInterval(() => { if (!document.hidden && A) tarifeYenile(Date.now() - trfSon > 3 * 3600e3); }, 300e3); document.addEventListener('visibilitychange', () => { if (!document.hidden && A) tarifeYenile(Date.now() - trfSon > 3 * 3600e3); });

/* ---------- Menü ve kısa bildirim ---------- */
let bildirT = 0;
function bildir(m) { let k = $('#bildirim'); if (!k) { k = el('div', { id: 'bildirim', class: 'toast', role: 'status' }); document.body.append(k); } k.textContent = m; requestAnimationFrame(() => k.classList.add('visible')); clearTimeout(bildirT); bildirT = setTimeout(() => k.classList.remove('visible'), 2900); }
const secenekler = (ad, L, v, f) => el('div', { class: 'ikiye', role: 'group', 'aria-label': ad }, L.map(([d, a]) => el('button', { type: 'button', 'aria-pressed': String(d === v), onclick: e => { for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); f(d); } }, a)));
/** Sağ üstteki menü: kayıtlı yerler, sefer, görünüm, hareket */
function menuAc() {
  const Y = yerler(), dolu = KAYIT.filter(([a]) => Y[a]).map(([a]) => a), giris = el('div', { class: 'menuIntro' }); giris.innerHTML = logo; giris.append(el('p', {}, 'İzmir’de yola çıkmadan önce.'));
  const anahtar_ = el('button', { type: 'button', class: 'mini', role: 'switch', 'aria-checked': String(sakinMi()), onclick: () => { hareketKoy(!sakinMi()); anahtar_.setAttribute('aria-checked', String(sakinMi())); } }, 'Hareketi azalt', el('span', { class: 'toggle' }));
  const dene = document.documentElement.dataset.deneme !== undefined ? el('div', { class: 'about' }, el('b', {}, 'Deneme: gökyüzüne bak'), el('p', {}, 'Gerçek uygulamada bunlar kendiliğinden değişir.'), secenekler('Hava', [[null, 'Gerçek'], ['yesil', 'Sakin'], ['sari', 'Rüzgâr'], ['kirmizi', 'Fırtına']], O.halDene || null, v => { O.halDene = v; yenile(); }), secenekler('Işık', [[null, 'Gerçek'], ['gunduz', 'Gündüz'], ['aksam', 'Akşam'], ['gece', 'Gece']], O.isikDene || null, v => { O.isikDene = v; isikDene(v); gorunumUygula(); })) : null;
  levhaAc('Yetişir miyim?', [giris, el('ul', { class: 'liste' }, listeSatiri('yildiz', 'Kayıtlı yerlerin', dolu.length ? dolu.join(', ') : 'Ev, İş ve Okul’u bir kez kaydet', yerlerAc), listeSatiri('bilet', 'Seferim belli', 'Otobüs, tren ya da vapurun saatini biliyorsan', () => levhaKapat(() => git('sefer'))), listeSatiri('bilgi', 'Tahminler nasıl yapılıyor?', 'Model, kayıtlar ve kaynaklar', () => levhaKapat(() => git('kayit')))),
    el('h3', { class: 'menuAd' }, 'Görünüm'), secenekler('Görünüm', [['oto', 'Kendiliğinden'], ['acik', 'Açık'], ['koyu', 'Koyu']], secim(), v => gorunumKoy(v)), anahtar_, dene]);
}
/** Kayıtlı yerler: değiştir ya da sil */
function yerlerAc() {
  const Y = yerler(), nerede = { Ev: 'Evin nerede?', İş: 'İşin nerede?', Okul: 'Okulun nerede?' };
  levhaAc('Kayıtlı yerlerin', el('ul', { class: 'liste' }, KAYIT.map(([ad]) => { const y = Y[ad], li = listeSatiri({ Ev: 'ev', İş: 'is', Okul: 'okul' }[ad], ad, y ? y.duragi || 'Kayıtlı nokta' : 'Henüz kayıtlı değil', () => levhaKapat(async () => { const once = document.body.dataset.ekran; await yerSec(O, { baslik: nerede[ad], ozel: ad }); YOL.yerlerDegisti(); git(once === 'ara' ? 'yol' : once, false); })); if (y) li.classList.add('duzenli'), li.append(el('button', { type: 'button', class: 'duzelt', 'aria-label': `${ad} kaydını sil`, onclick: () => { const Z = { ...yerler() }; delete Z[ad]; bellek.yaz({ yerler: Z }); YOL.yerlerDegisti(); bildir(`${ad} kaydı silindi.`); yerlerAc(); } }, ikon('close'))); return li; })));
}
/** Görünüm ya da deneme havası değişince açık ekran baştan çizilir */
function yenile() { const e = document.body.dataset.ekran; YOL.ciz(); ciz(); SEF.ciz(); YD.ciz(); if (e === 'sec') manzara($('#sec-manzara'), 'gun', O.halDene || 'bos', isik()); H?.ciz(); cubuk(); }
degisince(() => { if (C) yenile(); });

/** Veri gelene kadar dokunulan düğme unutulmaz, hazır olunca basılır */
let kuruldu = false, bekleyenDugme = null, yuz = null;
const bekleyen = e => { const k = e.target.closest?.('button,a'); if (k && !kuruldu) { e.preventDefault(); e.stopImmediatePropagation(); bekleyenDugme = k; } };
/** İlk yüz veriyi beklemez: gökyüzü, başlık ve düğmeler hemen çizilir */
async function ilkYuz() {
  if (TEL) { const b = () => { const [u, a, k] = TEL.bosluk().split(','), s = document.documentElement.style; s.setProperty('--ust', u + 'px'); s.setProperty('--altb', a + 'px'); s.setProperty('--klavye', (k || 0) + 'px'); }; b(); window.telefonOlay = n => ({ bosluk: b, takip: () => { if (kuruldu) { ciz(); YOL.ciz(); } } })[n]?.(); }
  Object.assign(O, { git, cubuk, oturt, basYaz, menuAc, bildir }); gorunumIzle(); birimKoy(); addEventListener('click', bekleyen, true); if (adres() !== 'yol') return;
  const yaziTipi = Promise.all(['700 50px MP', '700 17px DM', '400 17px DM'].map(f => document.fonts.load(f, 'Çğışö 12'))).catch(() => {}); await Promise.race([yaziTipi, new Promise(r => setTimeout(r, 350))]);
  if (!kuruldu) { YOL.onYuz(O); cubuk(); yaziTipi.then(() => oturt($('#y-karar'))); }
}
async function basla() {
  yuz = ilkYuz().catch(e => console.log('ilk yüz', e));
  const agIste = fetch(VERI + 'ag.json').then(r => r.json()); const [v, m, trf] = await Promise.all([fetch(VERI + 'veri.json').then(r => r.json()), fetch(VERI + 'model.json').then(r => r.json()), fetch(VERI + 'tarife.json').then(r => r.json()).catch(() => null)]); V = v; M = m;
  TRF = [trf, saklananTarife()].filter(gecerli).sort((a, b) => (a.tarih < b.tarih ? 1 : -1))[0] || null; if (TRF) trfGun = uygula(null, V, TRF);
  for (const h in V.hat) for (const y in V.hat[h].yon) Y[`${h}-${y}`] = new Yol(h, y, V.hat[h].yon[y]);
  C = new Canli(yolBul, () => { ciz(); haritaYaz(); YOL.canliGeldi(); DUR.durakCiz(); SEF.ciz(); YD.ciz(); });
  Object.assign(O, { V, C, tahminiYer, hatAc, yolVeri, yolaCik: YOL.yolaCik, haritadaGoster, genisPlan, yandaGoster }); let hazirOl, yerOl; O.agHazir = new Promise(r => { hazirOl = r; }); O.yerHazir = new Promise(r => { yerOl = r; }); O.yerGoster = DUR.yerGoster; O.durakAc = DUR.durakAc; O.seferAc = SEF.sec; O.rayAc = YD.rayAc; O.planla = YOL.planla; SEF.seferOrtam(O); YD.yoldaOrtam(O); O.P = { ayar() {} };
  window.__uyg = { C, D, O, get V() { return V; }, get M() { return M; }, get A() { return A; }, get P() { return P; }, Y, ciz, yolBul };
  try { await Promise.race([Promise.all(['700 50px MP', '700 17px DM', '400 17px DM'].map(f => document.fonts.load(f, 'Çğışö 12'))), new Promise(r => setTimeout(r, 1500))]); } catch { /* yazı tipi gelmezse telefonunki kullanılır */ } YOL.yolculukKur(O); DUR.durakKur(O); document.querySelectorAll('[data-menu]').forEach(b => (b.onclick = menuAc)); document.querySelectorAll('[data-geri]').forEach(b => (b.onclick = () => git(b.dataset.geri)));
  document.querySelectorAll('#alt a').forEach(a => (a.onclick = e => { e.preventDefault(); const s = a.dataset.git; if (s === SEKME[document.body.dataset.ekran]) { const e_ = document.body.dataset.ekran; if (s === 'duraklar') DUR.basaDon(); else if (s === 'yol' && e_ !== 'yol') { SEF.basaDon(); git('yol'); } else if (s === 'ana' && e_ !== 'sec') git('sec'); scrollTo({ top: 0, behavior: 'smooth' }); } else { if (s !== 'harita' && haritaPlan) { haritaPlan = null; H?.planKoy(null); } git(s); } }));
  $('#degistir').onclick = $('#degistir2').onclick = () => { $('#hat-ara').value = ''; git('sec'); }; $('#bul').onclick = bul; $('#yuru-az').onclick = () => adim(-1); $('#yuru-cok').onclick = () => adim(1); $('#hat-ara').oninput = secimKur; document.querySelectorAll('[data-sayfa]').forEach(a => (a.onclick = e => { e.preventDefault(); git(a.dataset.sayfa); }));
  addEventListener('popstate', () => { if (!geriGeldi()) git(adres(), false); }); let bt; addEventListener('resize', () => { clearTimeout(bt); bt = setTimeout(() => { birimKoy(); secimKur(); for (const q of ['#karar', '#y-karar', '#p-karar', '#s-karar', '#r-karar']) if ($(q)?.offsetParent) oturt($(q)); ciz(); YOL.ciz(); H?.boyut(); }, 120); });
  C.baslat(izlenecek, () => 13000);
  const kaydi = () => { document.body.dataset.kaydi = scrollY > 10 ? 1 : 0; }; addEventListener('scroll', kaydi, { passive: true }); kaydi();
  let vurus = 0; setInterval(() => { if (document.hidden) return; ciz(); YOL.ciz(); DUR.durakCiz(); if (++vurus % 4 === 0) { SEF.ciz(); YD.ciz(); } if (document.body.dataset.ekran === 'sec' && panoSaat !== saatYaz(zaman().dk)) secimKur(); }, 1000); setInterval(() => { if (!document.hidden) haritaYaz(); }, 500); setInterval(() => { if (!document.hidden) YOL.canliGeldi(); }, 20000);
  kuruldu = true; removeEventListener('click', bekleyen, true); await git(adres(), false); TEL?.hazir(); if (bekleyenDugme?.isConnected) bekleyenDugme.click(); setTimeout(() => document.documentElement.classList.remove('acilis'), 2500); setTimeout(YOL.konumTazele, 800); document.addEventListener('visibilitychange', () => { if (!document.hidden) YOL.konumTazele(); });
  // Bütün ağ arkadan gelir; ekran onu beklemez
  agIste.then(async j => { await new Promise(r => setTimeout(r, 0)); if (TRF) uygula(j, null, TRF); agKur(j); hazirOl(); setTimeout(tarifeYenile, 1200); YOL.hesapla(true); if (['ana', 'sec'].includes(document.body.dataset.ekran)) git(document.body.dataset.ekran === 'sec' && adres() === 'ana' ? 'ana' : document.body.dataset.ekran, false); DUR.durakCiz(); C.bir = true;
    // Şehirdeki yerlerin adları en son gelir; yalnızca aramada kullanılır
    fetch(VERI + 'yer.json').then(r => r.json()).then(y => { O.YR = new Yerler(y, A); yerOl(); }).catch(() => {});
  }).catch(e => { console.log('ağ yüklenemedi', e); });
  // Modelin gece eğitilen son hâli
  fetch(HAM + 'uygulama/model.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).then(async j => { if (!j?.tablo || j.surum === M.surum) return; if (!j.genel) j = { ...j, genel: M.genel, genelYay: M.genelYay, kendiYay: M.kendiYay, kendiEn: M.kendiEn, yaySaat: M.yaySaat, kalkis: M.kalkis, kayitli: M.kayitli, yapilan: M.yapilan, ilkDurak: M.ilkDurak, saat: M.saat, mer: M.mer }; await O.agHazir; M = j; agKur(A.ham); YOL.hesapla(); }).catch(() => {});
  // Canlı trafik: iki kayıt botu yarım saatte bir yazar (model/anlik.py). Uygulama açıkken on dakikada bir bakılır.
  const trafikOku = async () => { if (document.hidden) return; const L = await Promise.all(['kayit2', 'kayit3'].map(d => fetch(HAM.replace('/main/', `/${d}/`) + 'anlik.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).catch(() => null))); if (!L.some(Boolean)) return; O.trafik = L; await O.agHazir; A.anlikKoy?.(L); for (const k in modBellek) delete modBellek[k]; YOL.hesapla(); };
  setTimeout(trafikOku, 1500); setInterval(trafikOku, 600e3); document.addEventListener('visibilitychange', () => { if (!document.hidden && A?.anlik && Date.now() / 1000 - A.anlik.t > 1200) trafikOku(); });
  if (!TEL) { if ('serviceWorker' in navigator && location.protocol === 'https:' && document.documentElement.dataset.deneme === undefined) navigator.serviceWorker.register('sw.js').catch(() => {}); if (/Android/.test(navigator.userAgent) && document.documentElement.dataset.deneme === undefined) fetch(VERI + 'surum.json').then(r => { $('#indir').hidden = !r.ok; }).catch(() => {}); return; }
  // Uygulamanın yeni sürümü çıktıysa ilk ekranda söyle
  fetch(SITE + 'surum.json', { cache: 'no-cache' }).then(r => r.json()).then(j => { if (j.kod > TEL.surum()) { const a = $('#yeni'); a.href = SITE + j.apk; a.replaceChildren(el('i', {}, ikon('indir')), el('div', {}, el('strong', {}, `Yeni sürüm hazır: ${j.surum}`), el('span', {}, `${j.yenilik} Dokun, indir ve üstüne kur.`))); a.hidden = false; } }).catch(() => {});
}
basla().catch(async e => { console.log('açılamadı', e); await yuz; const k = $('#y-alt'); if (!kuruldu && k) { k.hidden = false; k.textContent = 'Veriler inemedi. İnternetine bakıp yeniden aç.'; } });
