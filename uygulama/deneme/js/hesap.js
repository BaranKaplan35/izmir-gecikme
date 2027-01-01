// Hesaplar: yol, tren, varış süresi, yetişme ihtimali. Arayüzden bağımsızdır, testlerde Node ile de çalışır.
// model/sefer.py ve model/egit.py ile aynı kuralları izler; test/denk.mjs ikisinin aynı sonucu verdiğini denetler.

const Q = Math.PI / 180, R = 6371000, KX = Q * R * Math.cos(38.55 * Q), KY = Q * R;
export const xy = (e, b) => [(b - 27.08) * KX, (e - 38.6) * KY];

/* ---------- Saat: Türkiye saati, gün 03.00'te döner ---------- */
/** Günün saatinde trafik otobüsü ne kadar yavaşlatıyor? model/saat.py ile aynı: şehir içi ve çevre çarpanı, hattın şehir içindeki payıyla karışır. dk: günün dakikası, tar: 1 hafta içi, 2 cumartesi, 3 pazar */
export function saatCarpan(M, k, dk, tar) {
  const Q = M?.saat?.[tar]; if (!Q) return 1; const D = Q.dk; let i = 0; while (i < D.length - 2 && dk > D[i + 1]) i++;
  const u = Math.max(0, Math.min(1, (dk - D[i]) / (D[i + 1] - D[i]))), ara = L => L[i] + (L[i + 1] - L[i]) * u, c = ara(Q.c); return c + (ara(Q.m) - c) * (M.mer?.[k] || 0) / 9;
}
/** Yanılma payı günün saatine göre ne kadar geniş: [alt, üst]; 1 bütün günün payı (model/genel.py saatlik_pay). Öğlen dar, akşam trafiğinde geniş */
export function yayKat(M, dk, tar) {
  const Q = M?.yaySaat; if (!Q || !(dk >= 0)) return [1, 1]; const D = Q.dk, L = Q.h[tar === 1 ? 1 : 2]; let i = 0; while (i < D.length - 2 && dk > D[i + 1]) i++;
  const u = Math.max(0, Math.min(1, (dk - D[i]) / (D[i + 1] - D[i]))); return [0, 1].map(j => L[i][j] + (L[i + 1][j] - L[i][j]) * u);
}
/** Hattın bütün güne ait payı: kendi tablosu olan dört hat, kendi kaydı olanlar, hiç kaydı olmayanlar ayrı */
export const yayTaban = (M, k) => (M.tablo?.[k] ? M.yayilim : (M.kendiYay && (M.kayitli?.[k] || 0) >= M.kendiEn && M.kendiYay) || M.genelYay || M.yayilim);
/** h: saatin genişliği. la: canlı trafik düzeltmesinin logaritması; yol sıkışık deniyorsa her an açılabilir, erken sınır düzeltmenin yarısını almaz; açık deniyorsa geç sınır almaz */
export const yayAc = (r, h, la = 0) => [r[1] - (r[1] - r[0]) * h[0] - Math.max(0, la) / 2, r[1], r[1] + (r[2] - r[1]) * h[1] + Math.max(0, -la) / 2];
export function zaman(t = Date.now()) {
  const d = new Date(t + 3 * 3600e3);
  let dk = d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60, g = d.getUTCDay();
  if (dk < 180) { dk += 1440; g = (g + 6) % 7; }
  return { dk, tarife: g === 6 ? 2 : g === 0 ? 3 : 1 };
}
export const saatYaz = dk => { const m = ((Math.floor(dk) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + '.' + String(m % 60).padStart(2, '0'); };

/* ---------- Otobüsün gerçek yeri ---------- */
/** Otobüslerin yattığı yerler: kayıtlarda onlarca otobüsün eski yerinin donup kaldığı kümeler. [enlem, boylam] */
export const GARAJ = [[38.3531, 27.1447], [38.4848, 27.0706], [38.3867, 27.1886], [38.438, 27.1677], [38.4047, 27.0634], [38.4339, 27.1717], [38.4607, 27.2446], [38.1372, 27.3779]].map(([e, b]) => xy(e, b));
export const garajda = (e, b) => { const [x, y] = xy(e, b); return GARAJ.some(g => Math.hypot(g[0] - x, g[1] - y) < 300); };
/** Servis bir otobüs için aynı anda birden çok yer verebilir: biri otobüsün kendisi, öbürleri garajda ya da önceki görevde donup kalmış eski yerler. Hatların yarısında böyle.
 *  Kıpırdayan yer gerçektir. İlk cevapta kıyaslayacak bir şey yoktur; yolun üstünde ve garaj dışında tek yer varsa o alınır (960 ilk cevabın 806'sında doğru, 12'sinde yanlış çıktı, kalanında karar beklendi). Android'de Hesap.kt içindeki TekYer aynıdır. */
export class TekYer {
  constructor() { this.on = new Map(); }
  /** an: "hat/otobüs"; K: [[yön, enlem, boylam], ...]; yolda(yön, enlem, boylam): o yönün yolu üstünde mi; t: ms. Dönen: gerçek yerin K içindeki sırası, bilinmiyorsa -1 */
  sec(an, K, yolda, t) {
    const o = this.on.get(an), a = K.map(k => k.join()); let c = -1;
    if (K.length === 1) c = 0;
    else {
      if (o && t - o.t < 600e3) { const y = a.map((_, i) => i).filter(i => !o.yer.includes(a[i])); if (y.length === 1) c = y[0]; else if (!y.length && o.sec !== null) c = a.indexOf(o.sec); }
      if (c < 0) { const Y = K.map((_, i) => i).filter(i => yolda(...K[i])), D = Y.filter(i => !garajda(K[i][1], K[i][2])); c = D.length === 1 ? D[0] : !D.length && Y.length === 1 ? Y[0] : -1; }
    }
    this.on.set(an, { t, yer: a, sec: c < 0 ? null : a[c] }); return c;
  }
}

/* ---------- Yol ---------- */
export class Yol {
  constructor(hat, yon, z) {
    Object.assign(this, { hat: +hat, yon: +yon, son: z.son, durak: z.durak, aktarma: z.aktarma });
    this.P = []; for (let i = 0; i < z.guz.length; i += 2) this.P.push(xy(z.guz[i] / 1e5, z.guz[i + 1] / 1e5));
    this.C = [0]; for (let i = 1; i < this.P.length; i++) this.C.push(this.C[i - 1] + Math.hypot(this.P[i][0] - this.P[i - 1][0], this.P[i][1] - this.P[i - 1][1]));
    this.uz = this.C.at(-1);
  }
  degen(e, b, lim = 150) {
    const [x, y] = xy(e, b), O = [];
    for (let i = 0; i + 1 < this.P.length; i++) {
      const [ax, ay] = this.P[i], dx = this.P[i + 1][0] - ax, dy = this.P[i + 1][1] - ay, L = dx * dx + dy * dy; if (!L) continue;
      const u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)), d = Math.hypot(x - ax - u * dx, y - ay - u * dy);
      if (d < lim) O.push([d, this.C[i] + u * Math.sqrt(L)]);
    }
    return O;
  }
  /** Yol boyunca metre. Yol kendine yaklaşıyorsa (Menemen'deki halka gibi) önceki yere göre seçer. */
  yer(e, b, onceki = null) {
    const O = this.degen(e, b); if (!O.length) return null;
    const en = Math.min(...O.map(o => o[0]));
    if (onceki !== null) {
      const il = O.filter(o => o[0] < en + 40 && o[1] >= onceki - 150 && o[1] <= onceki + 6000);
      if (il.length) { const y = Math.min(...il.map(o => o[0])); return il.filter(o => o[0] < y + 25).reduce((p, q) => (Math.abs(q[1] - onceki) < Math.abs(p[1] - onceki) ? q : p))[1]; }
    }
    return O.reduce((p, q) => (q[0] < p[0] ? q : p))[1];
  }
  /** Yol boyunca s metredeki nokta: [x, y, açı] */
  nokta(s) {
    s = Math.max(0, Math.min(this.uz, s)); let a = 0, z = this.C.length - 1;
    while (z - a > 1) { const o = (a + z) >> 1; if (this.C[o] <= s) a = o; else z = o; }
    const [ax, ay] = this.P[a], [bx, by] = this.P[z], L = this.C[z] - this.C[a] || 1, u = (s - this.C[a]) / L;
    return [ax + (bx - ax) * u, ay + (by - ay) * u, Math.atan2(by - ay, bx - ax)];
  }
  /** Yolun s0 ile s1 arasındaki parçası: [[x, y], ...] */
  kesit(s0, s1) { const o = [this.nokta(s0).slice(0, 2)]; for (let i = 0; i < this.P.length; i++) if (this.C[i] > s0 && this.C[i] < s1) o.push(this.P[i]); o.push(this.nokta(s1).slice(0, 2)); return o; }
  /** s metrede hangi durağın yakınında: {ad, var: durakta mı} */
  neresi(s) {
    let en = null; for (const d of this.durak) { const u = Math.abs(d[2] - s); if (!en || u < en.u) en = { u, ad: d[1], ileri: d[2] - s }; }
    return en && { ad: en.ad, var: en.u < 90, ileri: en.ileri };
  }
}

/* ---------- Trenler ---------- */
/** O günün trenleri. İZBAN hafta içi iş saatlerinde ek tren çalıştırıyor, cumartesi ve pazar çalıştırmıyor: her günün listesi ayrı. tar: 1 hafta içi, 2 cumartesi, 3 pazar ve tatil */
export const trenGun = (izban, tar) => { let q = izban.tip?.[tar]; /* 3: 2 -> pazarın listesi cumartesininkiyle aynı */ if (typeof q === 'number') q = izban.tip[q]; return q ? { ist: izban.ist, ...q } : izban; };
/** Bir istasyondan bir yöne kalkan bütün trenler: [{dk, son}] ; yon 'g' güneye, 'k' kuzeye */
export function trenler(izban, ist, yon) {
  const L = yon === 'g' ? izban.ist : [...izban.ist].reverse(), i = L.findIndex(x => x[0] === ist), O = [];
  for (const r of izban[yon]) {
    const j = i - r[0], n = (r.length - 1) / 2;
    if (j >= 0 && j < n) O.push({ dk: r[1 + 2 * j], son: L[r[0] + n][1] });
  }
  return O.sort((a, b) => a.dk - b.dk);
}
/** Tarifeye göre şu an yolda olan trenler: [{a, b, u, yon}] ; a ve b istasyon sırası (kuzeyden güneye), u aradaki oran */
export function yoldakiTrenler(izban, dk) {
  const N = izban.ist.length, O = [];
  for (const yon of ['g', 'k']) for (const r of izban[yon]) {
    const n = (r.length - 1) / 2; if (dk < r[1] || dk > r.at(-1)) continue;
    for (let j = 0; j < n; j++) {
      const p = r[1 + 2 * j], q = r[2 + 2 * j], s = j + 1 < n ? r[3 + 2 * j] : q; if (dk > s) continue;
      const u = Math.max(0, Math.min(1, (dk - p) / Math.max(0.5, q - p))), a = r[0] + j, b = a + 1;
      O.push(yon === 'g' ? { a, b, u, yon } : { a: N - 1 - a, b: N - 1 - b, u, yon }); break;
    }
  }
  return O;
}
export const metroAralik = (metro, tarife, dk) => { const s = metro.siklik.find(s => s[0] === tarife && dk >= s[1] && dk < s[2]); return s ? s[3] : null; };

/* ---------- Varış süresi modeli ---------- */
const YONLER = ['602-1', '602-2', '748-1', '748-2', '749-1', '749-2', '800-1', '800-2'];
export function tabloSure(model, k, s0, s1) {
  const p = model.tablo[k], W = model.parca; let t = 0, s = s0;
  while (s < s1) { const b = Math.min(Math.floor(s / W), p.length - 1), z = b < p.length - 1 ? Math.min(s1, (b + 1) * W) : s1; t += p[b] * (z - s); s = z; }
  return t;
}
/** Ağın gördüğü sayılar; model/egit.py içindeki ozellik() ile aynı */
export function ozellik(model, k, t, s0, s1, son) {
  const t0 = Math.max(20, tabloSure(model, k, s0, s1)), d = new Date(t + 3 * 3600e3), saat = d.getUTCHours() + d.getUTCMinutes() / 60;
  let oran = 0, v = 0;
  if (son && son[1] >= 300 && son[0] >= 45) { oran = Math.log(Math.max(0.33, Math.min(3, son[0] / Math.max(1, son[2])))); v = 1; }
  const p = Math.PI;
  return { t0, x: [Math.log(t0 / 60) / 2, (s1 - s0) / 20000, oran, v, Math.sin(saat * p / 12), Math.cos(saat * p / 12), Math.sin(saat * p / 6), Math.cos(saat * p / 6), d.getUTCDay() === 6 ? 1 : 0, d.getUTCDay() === 0 ? 1 : 0, ...YONLER.map(y => (y === k ? 1 : 0))] };
}
function ag(W, x) {
  const kat = (v, A, b) => b.map((c, j) => { let t = c; for (let i = 0; i < v.length; i++) t += v[i] * A[i][j]; return t; });
  const a = kat(x, W[0], W[1]).map(Math.tanh), b = kat(a, W[2], W[3]).map(Math.tanh), c = kat(b, W[4], W[5]), sp = z => Math.log1p(Math.exp(-Math.abs(z))) + Math.max(z, 0);
  return [c[1] - sp(c[0]), c[1], c[1] + sp(c[2])];
}
/** s0'dan s1'e kaç saniyede varılır: {en, orta, gec} (yüzde 10, 50, 90). son: [geçen saniye, gidilen metre, tablonun süresi] */
export function varis(model, yol, t, s0, s1, son = null) {
  if (s1 <= s0) return { en: 0, orta: 0, gec: 0 };
  const k = `${yol.hat}-${yol.yon}`, { t0, x } = ozellik(model, k, t, s0, s1, son);
  const r = model.ag ? ag(model.ag, x) : model.yayilim[t0 < 300 ? 0 : t0 < 900 ? 1 : 2];
  return { en: t0 * Math.exp(r[0]), orta: t0 * Math.exp(r[1]), gec: t0 * Math.exp(r[2]) };
}
/** Son 5 dakikanın hızı; iz: [[t ms, s], ...] */
export function sonHiz(model, yol, iz) {
  if (!iz || iz.length < 2) return null;
  let j = iz.length - 1; const z = iz[j]; while (j > 0 && z[0] - iz[j - 1][0] <= 300e3) j--;
  if (j === iz.length - 1) return null;
  return [(z[0] - iz[j][0]) / 1000, z[1] - iz[j][1], tabloSure(model, `${yol.hat}-${yol.yon}`, iz[j][1], z[1])];
}

/* ---------- Yetişme ihtimali ---------- */
const Fi = z => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
/** v: varis() sonucu (dakika), pay: trene kalan süre eksi yürüyüş (dakika). Yarım dakikadan küçük yayılıma inmez. */
export function ihtimal(v, pay) {
  const fark = pay - v.orta, s = Math.max(0.5, fark < 0 ? (v.orta - v.en) / 1.2816 : (v.gec - v.orta) / 1.2816);
  return Fi(fark / s);
}
export const hal = p => (p >= 0.88 ? 'yesil' : p >= 0.4 ? 'sari' : 'kirmizi');

/* ---------- Ücret ---------- */
const kurus = x => Math.ceil(x * 100 - 1e-6) / 100;
const binis = (T, kart, km, yari) => { const t = T.binis[kart] + (T.km ? T.km[kart] * Math.max(0, km - T.ilk) : 0); return kurus(yari && T.halk ? t / 2 : t); };
/** Halk Taşıt: 05.00-07.00 ve 19.00-20.00 arasında otobüs ve metro yarı fiyat */
export const halkTasit = dk => (dk >= 300 && dk < 420) || (dk >= 1140 && dk < 1200);
/**
 * Kartta ne kadar olmalı ve yol kaça gelir. bin, inen: durak sırası; ist: geçilecek istasyon; cik: trenden inilecek istasyon.
 * Mesafeli tarifede binişte son durağa kadar olan tutar bloke edilir, inişte fazlası geri verilir. İZBAN da böyle çalışır.
 */
export function ucret(U, hat, yon, kart, bin, inen, tur, ist, cik, dk) {
  const T = U.tarife[U.hat[hat]], yari = halkTasit(dk), K = U.km[`${hat}-${yon}`], ilk = K ? Math.max(...K.filter(x => x !== null)) : 0;
  const bloke = binis(T, kart, K ? K[bin] ?? ilk : 0, yari), oto = K ? binis(T, kart, (K[bin] ?? ilk) - (K[inen] ?? 0), yari) : bloke;
  let tren, trenTutar = null;
  if (tur === 'metro') tren = trenTutar = T.aktarma ? 0 : binis(U.tarife.A, kart, 0, yari);
  else {
    const I = U.tarife.I, yer = id => U.izban.find(x => x[0] === id)[2], k = yer(ist), dus = T.aktarma ? I.binis[kart] : 0;
    tren = kurus(binis(I, kart, Math.max(k - U.izban[0][2], U.izban.at(-1)[2] - k)) - dus);
    if (cik && cik !== ist) trenTutar = kurus(binis(I, kart, Math.abs(yer(cik) - k)) - dus);
  }
  return { bloke, oto, mesafeli: !!K, tren, trenTutar, aktarma: T.aktarma, yari, kartta: kurus(Math.max(bloke, oto + tren)), toplam: trenTutar === null ? null : kurus(oto + trenTutar) };
}
