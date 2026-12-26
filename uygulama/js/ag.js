// Bütün ağ: İzmir'deki her durak, her otobüs hattı, İZBAN, metro, tramvay ve vapur.
// ag.json'u açar, durak arar, yakındakini bulur, planlayıcının (plan.js) kullanacağı düzeni kurar. Arayüzden bağımsızdır, Node ile de çalışır.
import { xy, Yol, saatCarpan, zaman, trenGun, yayKat, yayTaban, yayAc } from './hesap.js';

export const TUR = { durak: 0, izban: 1, metro: 2, tramvay: 3, vapur: 4 };
const TURAD = ['', ' İZBAN', ' metro', ' tramvay', ' iskelesi'];
/** Aramada o türün öbür adları: “alsancak vapuru”, “konak iskele” yazan da bulsun */
const ESAD = ['', ' tren istasyonu', ' istasyonu', ' tram duragi', ' vapuru iskelesi feribot'];
/** Belediyenin tramvay hat numaraları -> herkesin bildiği ad. Çiğli'de tramvay halka çizer, yönü tabelasındaki renkle ayrılır. */
const TRAM = { 1: 'Konak Tramvayı', 2: 'Konak Tramvayı', 3: 'Karşıyaka Tramvayı', 4: 'Karşıyaka Tramvayı', 5: 'Çiğli Tramvayı', 6: 'Çiğli Tramvayı', 7: 'Karşıyaka Tramvayı', 8: 'Karşıyaka Tramvayı' };
/** 1 Ocak ve resmî tatillerde pazar tarifesi. Bayramların tarihi 2027 için. */
const TATIL = new Set(['01-01', '04-23', '05-01', '05-19', '07-15', '08-30', '10-29', '2027-03-09', '2027-03-10', '2027-03-11', '2027-05-16', '2027-05-17', '2027-05-18', '2027-05-19']);

/** Kısaltılmış yol yazısını açar: [enlem, boylam, ...] yüz binde bir derece */
export function yolAc(s) {
  const o = []; let i = 0, a = 0, b = 0;
  while (i < s.length) for (let k = 0; k < 2; k++) { let v = 0, kay = 0, c; do { c = s.charCodeAt(i++) - 63; v |= (c & 31) << kay; kay += 5; } while (c >= 32); const d = v & 1 ? ~(v >> 1) : v >> 1; k ? (b += d, o.push(a, b)) : (a += d); }
  return o;
}
/** "360 15*8 20*3" -> [360, 375, ...] */
export function kalkisAc(s) {
  if (!s) return []; const o = []; let t = 0;
  for (const p of s.split(' ')) { const [f, n] = p.split('*').map(Number); for (let i = 0; i < (n || 1); i++) { t += f; o.push(t); } }
  return o;
}
/** Tablo harfleri -> saniye/metre (model/genel.py yaz() ile aynı) */
export function tabloAc(s) { const o = new Float32Array(s.length); for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i), b = c === 125 ? 57 : c - 35; o[i] = 0.035 * Math.exp(b / 89 * Math.log(0.75 / 0.035)); } return o; }

const SADE = { 'ı': 'i', 'İ': 'i', 'I': 'i', 'ş': 's', 'Ş': 's', 'ğ': 'g', 'Ğ': 'g', 'ü': 'u', 'Ü': 'u', 'ö': 'o', 'Ö': 'o', 'ç': 'c', 'Ç': 'c', 'â': 'a', 'î': 'i' };
export const sade = s => s.replace(/[ıİIşŞğĞüÜöÖçÇâî]/g, c => SADE[c]).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export class Ag {
  constructor(ham, veri, model) {
    this.ham = ham; this.veri = veri; this.model = model; const D = ham.durak, n = D.id.length;
    this.ad = D.ad.split('|'); this.kod = new Array(n); this.tur = new Array(n).fill(0); this.E = new Array(n); this.B = new Array(n); this.son = {};
    for (let i = 0, a = 0, e = 0, b = 0; i < n; i++) { this.kod[i] = a += D.id[i]; this.E[i] = (e += D.e[i]) / 1e5; this.B[i] = (b += D.b[i]) / 1e5; }
    this.durakSay = n; this.sira = new Map(this.kod.map((k, i) => [k, i])); this.ist = {};
    const ekle = (tur, kod, ad, e, b) => { const i = this.ad.length; this.ad.push(ad); this.kod.push(kod); this.tur.push(tur); this.E.push(e / 1e5); this.B.push(b / 1e5); this.ist[`${tur}-${kod}`] = i; return i; };
    const iz = veri.izban.ist.map(q => ekle(TUR.izban, ...q)), me = veri.metro.ist.map(q => ekle(TUR.metro, ...q));
    // Tramvay durakları iki yönde ayrı numaralı; aynı adı taşıyan yakın duraklar tek düğüm
    const tr = (ham.tramvay || []).map(h => h.ist.map(([id, ad, e, b]) => { const a = ad.replace(/\s+/g, ' ').trim(); for (let i = me[me.length - 1] + 1; i < this.ad.length; i++) if (this.ad[i] === a && Math.abs(this.E[i] - e / 1e5) < 0.0015 && Math.abs(this.B[i] - b / 1e5) < 0.0015) return i; return ekle(TUR.tramvay, id, a, e, b); }));
    const va = ham.vapur ? ham.vapur.iskele.map(q => ekle(TUR.vapur, ...q)) : [];
    this.n = this.ad.length; this.X = new Float64Array(this.n); this.Y = new Float64Array(this.n);
    for (let i = 0; i < this.n; i++) [this.X[i], this.Y[i]] = xy(this.E[i], this.B[i]);
    this.izgara(); this.desenler(iz, me, tr, va); this.yollar = {}; this.arama = null; this.komsuBellek = [];
  }

  /* ---------- Yakınlık ---------- */
  izgara() { this.kutu = new Map(); for (let i = 0; i < this.n; i++) { const k = Math.floor(this.X[i] / 400) * 4096 + Math.floor(this.Y[i] / 400), g = this.kutu.get(k); g ? g.push(i) : this.kutu.set(k, [i]); } }
  /** (x, y) çevresinde r metre içindeki düğümler: [[düğüm, metre]] */
  cevre(x, y, r) {
    const O = [], a = Math.floor((x - r) / 400), z = Math.floor((x + r) / 400), c = Math.floor((y - r) / 400), d = Math.floor((y + r) / 400);
    for (let i = a; i <= z; i++) for (let j = c; j <= d; j++) for (const q of this.kutu.get(i * 4096 + j) || []) { const m = Math.hypot(this.X[q] - x, this.Y[q] - y); if (m <= r) O.push([q, m]); }
    return O;
  }
  /** Yürüyerek geçilebilecek düğümler: [düğüm, metre, ...] */
  komsu(i) { return this.komsuBellek[i] || (this.komsuBellek[i] = this.cevre(this.X[i], this.Y[i], 520).filter(([q, m]) => q !== i && (m <= 420 || this.tur[i] || this.tur[q])).flat()); }
  adi(i) { const t = this.tur[i], a = this.ad[i]; return t === 0 || (t === 4 && /iskele/i.test(a)) ? a : a + TURAD[t]; }

  /* ---------- Süreler ---------- */
  tablo(k) { const m = this.model, B = this.tabloBellek || (this.tabloBellek = {}); return B[k] || (B[k] = m.tablo?.[k] ? Float32Array.from(m.tablo[k]) : m.genel?.[k] ? tabloAc(m.genel[k]) : Float32Array.of(0.16)); }
  /** Yanılma payı: log oranın yüzde 10, 50, 90'ı. Ara değerlere yumuşak geçer. sn, tar: günün saniyesi ve gün türü; verilirse o saatin payı, verilmezse bütün günün. baskaGun: canlı trafik karışmaz */
  pay(k, t, sn, tar, baskaGun = false) {
    const P = yayTaban(this.model, k) || [[-0.14, 0.06, 0.3], [-0.16, 0.06, 0.28], [-0.16, 0.06, 0.28]], M = [150, 600, 1500], w = t <= 150 ? 0 : t >= 1500 ? 2 : t < 600 ? (t - 150) / 450 : 1 + (t - 600) / 900, i = Math.min(1, Math.floor(w)), u = w - i;
    const r = P[i].map((v, j) => v + (P[i + 1][j] - v) * u); return sn === undefined ? r : yayAc(r, yayKat(this.model, sn / 60, tar), baskaGun || !this.anlik ? 0 : Math.log(this.anlikKat(k, sn)) * Math.min(1, t / 900));
  }
  /**
   * Tarifedeki seferin gelme ihtimali. Kayıtlardan: o hattın o saatlerdeki seferlerinin kaçı canlı veride görüldü (model/genel.py sefer_orani).
   * Görünmeyen sefer yapılmamış da olabilir, otobüsün konumu gelmiyor da olabilir; ikisi eşit sayılır, sahada ölçülünce düzelecek.
   */
  oran(k, sn) { const g = this.gorulme(k, sn); return g + (1 - g) * 0.5; }
  /** Kalkışa on dakikadan az kalınca ilk durağa bakılır: orada otobüs duruyorsa sefer çoğunlukla yapılıyor, durmuyorsa çoğunlukla görünmüyor (model/genel.py ilk_durak). dk: kalkışa kalan */
  kalkma(k, sn, dk, var_) { const i = dk < 2 ? 0 : dk < 4 ? 1 : dk < 6.5 ? 2 : 3, [n, g] = this.model.ilkDurak?.[var_ ? 'var' : 'yok']?.[i] || [0, 0], v = (g + 3 * (var_ ? 0.92 : this.gorulme(k, sn))) / (n + 3); return v + (1 - v) * 0.5; }
  gorulme(k, sn) { const Y = this.model.yapilan, dk = sn / 60, i = dk < 540 ? 0 : dk < 960 ? 1 : dk < 1200 ? 2 : 3, [n, g] = Y?.genel?.[i] || [0, 0], r0 = (g + 18.6) / (n + 20), h = Y?.hat?.[k]?.[i]; return h ? (h[1] + 8 * r0) / (h[0] + 8) : r0; }
  /** sn'de yola çıkan otobüsün boş yola göre yavaşlaması. baskaGun: yarının planı, şu anki trafik karışmaz. sure: kalan yol (saniye); on beş dakikadan kısa yolda canlı trafiğin payı küçülür */
  carpan(k, sn, tar, baskaGun = false, sure = 900) { const c = saatCarpan(this.model, k, sn / 60, tar); return baskaGun || !this.anlik ? c : c * this.anlikKat(k, sn) ** Math.min(1, sure / 900); }
  /** Canlı trafik (model/anlik.mjs): kayıt botları son 45 dakikada bütün otobüslerin tahminden ne kadar saptığını yazar. L: [{t, b: [[ağırlıklı sapma, ağırlık] x 4 bölge]}]
   *  Az ölçüm varsa etkisi küçülür, bir saatten eskisi kullanılmaz. */
  anlikKoy(L) {
    const t = Date.now() / 1000, B = [[0, 0], [0, 0], [0, 0], [0, 0]]; let son = 0; for (const a of L || []) if (a?.b && t - a.t < 3600) { son = Math.max(son, a.t); a.b.forEach(([r, w], i) => { B[i][0] += r; B[i][1] += w; }); }
    this.anlik = son ? { t: son, dk: zaman().dk, r: Array.from({ length: 10 }, (_, m) => { let s = 0, w = 8; B.forEach(([r, v], i) => { const g = Math.exp(-((m / 9 - i / 3) ** 2) / 0.1); s += g * r; w += g * v; }); return Math.max(-0.4, Math.min(0.4, s / w)); }) } : null;
  }
  /** Etki şu ana yakın kalkışlarda tamdır, bir saatten sonra azalır, üç saat sonrası için kalmaz */
  anlikKat(k, sn) { const a = this.anlik; return a ? Math.exp(a.r[this.model.mer?.[k] || 0] * Math.max(0, Math.min(1, 1 - (Math.abs(sn / 60 - a.dk) - 60) / 120))) : 1; }
  /** Kalkış yeri: otobüs çoğu hatta ilk durakta, bazılarında 200-900 metre ileride bekliyor (model/sefer.py kalkis_yeri). Bu metreye kadar olan otobüs yola çıkmamış sayılır */
  basla(k) { return this.model.basla?.[k] || 150; }
  /** Yolun başından s metreye tablo süresi (saniye), boş yolda */
  sure(k, s) { const T = this.tablo(k), W = 250; let t = 0, b = 0; for (; (b + 1) * W <= s && b < T.length - 1; b++) t += T[b] * W; return t + T[b] * (s - b * W); }

  /* ---------- Düzen: aynı durakları aynı sırayla gezen seferler ---------- */
  desenler(iz, me, tr, va) {
    const L = this.desen = [], km = this.model.kalkis || [0.6, 1.2, 2.3], ust = (N, f) => { for (let i = 1; i < N.length; i++) if (N[i] < N[i - 1] + (f || 0)) N[i] = N[i - 1] + (f || 0); return N; };
    this.hatlar = {};
    for (const no in this.ham.hat) {
      const o = this.ham.hat[no]; this.hatlar[no] = { no: +no, ad: o.ad, yon: {} };
      for (const y in o.y) {
        const [son, , N, F] = o.y[y], k = `${no}-${y}`, n = N.length, S = new Float32Array(n), E = new Float32Array(n), M = new Float32Array(n), G = new Float32Array(n); let m = 0;
        for (let i = 0; i < n; i++) {
          m += F[i]; S[i] = m * 10; const t = this.sure(k, S[i]), r = this.pay(k, Math.max(20, t)), a = t * Math.exp(r[1]);
          M[i] = km[1] * 60 + a; G[i] = M[i] + Math.hypot((km[2] - km[1]) * 60, t * (Math.exp(r[2]) - Math.exp(r[1]))); E[i] = i && S[i] > 150 ? Math.max(0, M[i] - Math.hypot((km[1] - km[0]) * 60, t * (Math.exp(r[1]) - Math.exp(r[0])))) : 0;
        }
        const g = {}; for (const t of [1, 2, 3]) { const K = o.k[o.k[t] === 1 ? 1 : t]; g[t] = Float64Array.from(kalkisAc(K[y - 1]), x => x * 60); }
        this.hatlar[no].yon[y] = L.length; L.push({ tip: 'oto', hat: +no, yon: +y, k, son, N: Int32Array.from(N), S, E: ust(E), M: ust(M, 5), G: ust(G, 5), K: g });
      }
    }
    // İZBAN: aynı istasyonlar arasında çalışan trenler bir düzen
    for (const yon of ['g', 'k']) {
      const I = yon === 'g' ? iz : [...iz].reverse(), G = {};
      for (const t of [1, 2, 3]) for (const r of trenGun(this.veri.izban, t)[yon]) { const g = `${r[0]}-${(r.length - 1) / 2}`; (G[g] = G[g] || { 1: [], 2: [], 3: [] })[t].push(r); }
      for (const [a, R] of Object.entries(G)) {
        const [b, n] = a.split('-').map(Number), ac = Q => Q.map(r => { const v = new Float64Array(n + 1), k = new Float64Array(n + 1); for (let j = 0; j < n; j++) { k[j] = r[1 + 2 * j] * 60; v[j + 1] = r[2 + 2 * j] * 60; } v[0] = k[0]; k[n] = v[n]; return { v, k }; }).sort((p, q) => p.k[0] - q.k[0]), T = { 1: ac(R[1]) }; for (const t of [2, 3]) T[t] = String(R[t]) === String(R[1]) ? T[1] : ac(R[t]);
        L.push({ tip: 'tren', tur: TUR.izban, hatAd: 'İZBAN', yonAd: `${this.ad[I[b + n]]} yönü`, yon, son: this.ad[I[b + n]], N: Int32Array.from(I.slice(b, b + n + 1)), T });
      }
    }
    // Metro ve tramvay: saat değil sıklık yayınlanıyor. İstasyon arası süre uzaklıktan hesaplanır.
    const rayli = (N, tur, hiz, dur, siklik, hatAd, renk) => { const R = new Float32Array(N.length); for (let i = 1; i < N.length; i++) R[i] = R[i - 1] + Math.hypot(this.X[N[i]] - this.X[N[i - 1]], this.Y[N[i]] - this.Y[N[i - 1]]) * 1.05 / hiz + dur; const P = { 1: [], 2: [], 3: [] }; for (const [t, a, z, dk] of siklik) if (P[t] && dk > 0) P[t].push([a * 60, z * 60, dk * 60]); const son = this.ad[N[N.length - 1]]; L.push({ tip: 'sik', tur, hatAd, yonAd: renk ? `${renk} hat` : `${son} yönü`, son, N: Int32Array.from(N), R, P }); };
    rayli(me, TUR.metro, 15.5, 40, this.veri.metro.siklik, 'Metro'); rayli([...me].reverse(), TUR.metro, 15.5, 40, this.veri.metro.siklik, 'Metro');
    tr.forEach((N, i) => { if (N.length > 2) rayli(N.filter((q, j) => !j || q !== N[j - 1]), TUR.tramvay, 7.5, 32, this.ham.tramvay[i].sefer, TRAM[this.ham.tramvay[i].no] || 'Tramvay', (/\((\S+)\)/.exec(this.ham.tramvay[i].ad) || [])[1]?.toLocaleLowerCase('tr')); });
    if (this.ham.vapur) for (const [k, S] of Object.entries(this.ham.vapur.sefer)) {
      // Sefer: [kalkış, varış, yolda uğradığı iskeleler...]. 5: cuma, gece seferleriyle
      const K = k.split('-').map(Number), [a, b] = K.map(q => this.ist[`4-${q}`]), T = {}, araba = (this.ham.vapur.araba || []).some(q => q.includes(K[0]) && q.includes(K[1])); for (const t of [1, 2, 3, 5]) if (S[t] || t < 5) T[t] = (S[t] || []).filter(q => q[1] > q[0] && q[1] - q[0] < 90).map(q => { const x = Float64Array.of(q[0] * 60, q[1] * 60); return { v: x, k: x, ugra: q.slice(2).map(u => this.ist[`4-${u}`]) }; });
      if (T[1].length || T[2].length || T[3].length) L.push({ tip: 'tren', tur: TUR.vapur, hatAd: 'Vapur', araba, yonAd: `${this.ad[b]} ${araba ? 'arabalı vapuru' : 'vapuru'}`, son: this.ad[b], N: Int32Array.of(a, b), T });
    }
    // Düğümden geçen düzenler
    const say = new Int32Array(this.n + 1); for (const d of L) for (const i of d.N) say[i + 1]++; for (let i = 0; i < this.n; i++) say[i + 1] += say[i];
    const yer = say.slice(); this.ds = say; this.dp = new Int32Array(say[this.n]); this.dk = new Int32Array(say[this.n]); L.forEach((d, p) => d.N.forEach((i, j) => { const y = yer[i]++; this.dp[y] = p; this.dk[y] = j; }));
  }
  /** O günün trenleri ya da vapurları. Cuma gecesi ek vapur var; bugün iptal edilen sefer sayılmaz. gunKoy ile hangi güne bakıldığı söylenir */
  tren(d, tar) { return (this.bugun && d.Tg?.tar === tar && d.Tg.L) || (tar === 1 && this.cuma && d.T[5]) || d.T[tar]; }
  /** t: bakılan günün içinden bir an (ms) */
  gunKoy(t, simdi = Date.now()) { const g = q => new Date(q + 3 * 3600e3), a = g(t); this.cuma = a.getUTCDay() === 5; this.bugun = a.toISOString().slice(0, 10) === g(simdi - 3 * 3600e3).toISOString().slice(0, 10); this.gunAd = `${this.cuma ? 'c' : ''}${this.bugun ? `b${this.iptalNo || 0}` : ''}`; return this; }
  /** Bugün iptal olan vapurlar. iskele: düğüm; tar: bugünün tarifesi; cuma: bugün cuma mı; L: [{t: kalkış saniyesi, son: [iskele adları], iptal, neden}] belediyenin o iskele için verdiği güncel liste */
  iptalKoy(iskele, tar, cuma, L) {
    if (!L.length) return false; const V = new Map(); for (const s of L) for (const ad of s.son) { const k = `${ad}|${s.t}`; if (!V.has(k) || !s.iptal) V.set(k, s); } let degisti = false;
    for (const d of this.desen) if (d.tur === TUR.vapur && d.N[0] === iskele) { const T = (tar === 1 && cuma && d.T[5]) || d.T[tar], I = []; const G = T.filter(q => { const s = V.get(`${this.ad[d.N[1]]}|${q.k[0]}`); if (s?.iptal) { I.push({ t: q.k[0], neden: s.neden }); return false; } return true; }), im = I.map(i => i.t).join(); if (im !== (d.Tg?.im || '')) { d.Tg = I.length ? { tar, L: G, I, im } : null; degisti = true; } }
    if (degisti) this.iptalNo = (this.iptalNo || 0) + 1; return degisti;
  }
  /** Bir düğümden geçen düzenler: [[düzen sırası, içindeki yeri]] */
  gecen(i) { const O = []; for (let q = this.ds[i]; q < this.ds[i + 1]; q++) O.push([this.dp[q], this.dk[q]]); return O; }

  /* ---------- Hat ---------- */
  /** Hattın bir yönü, çizgisi ve duraklarıyla. Dört ana hat için veri.json'daki elle denetlenmiş hâli kullanılır. */
  yol(no, y) {
    const k = `${no}-${y}`; if (this.yollar[k]) return this.yollar[k]; const v = this.veri.hat[no]?.yon[y]; if (v) return (this.yollar[k] = new Yol(no, y, v));
    const o = this.ham.hat[no]?.y[y]; if (!o) return null; let m = 0; const durak = o[2].map((i, j) => { m += o[3][j]; return [this.kod[i], this.ad[i], m * 10, Math.round(this.E[i] * 1e5), Math.round(this.B[i] * 1e5)]; });
    // Aktarma: durağı bir istasyona 330 metreden yakınsa, o istasyon için en yakın durak (araclar/paketle.mjs ile aynı kural)
    const A = []; for (const [tur, t] of [['izban', 1], ['metro', 2]]) for (const s of this.veri[tur].ist) { const q = this.ist[`${t}-${s[0]}`], G = []; o[2].forEach((i, j) => { const u = Math.hypot(this.X[i] - this.X[q], this.Y[i] - this.Y[q]); if (u < 330) { const z = { i: j, m: u, s: durak[j][2] }; if (G.length && z.s - G[G.length - 1][G[G.length - 1].length - 1].s < 1500) G[G.length - 1].push(z); else G.push([z]); } }); for (const g of G) { const z = g.reduce((p, r) => (r.m < p.m ? r : p)); A.push({ tur, ist: s[0], durak: z.i, m: Math.round(z.m) }); } }
    A.sort((p, q) => durak[p.durak][2] - durak[q.durak][2]); return (this.yollar[k] = new Yol(no, y, { son: o[0], guz: yolAc(o[1]), durak, aktarma: A }));
  }
  /** Tabelaya yazılacak yön: iki yönün adı aynı sözcükle başlıyorsa o sözcük atılır (868: Aktarma, Plastik OSB) */
  yonAd(no, y) {
    const o = this.ham.hat[no]?.y, a = o?.[y]?.[0]; if (!a) return ''; const b = o[3 - y]?.[0]; if (!b || a === b) return a; const p = a.split(' '), q = b.split(' '); let i = 0; while (i < p.length - 1 && i < q.length - 1 && p[i] === q[i]) i++; return p.slice(i).join(' ');
  }
  kalkis(no, y, tarife) { const p = this.hatlar[no]?.yon[y]; return p === undefined ? [] : Array.from(this.desen[p].K[tarife], x => x / 60); }

  /* ---------- Arama ---------- */
  /** Ad ya da hat numarasıyla arar: {hat: [...], yer: [{ad, tur, dugum: [...], hat: [...]}]}. Yolun iki yanındaki aynı adlı duraklar tek satır olur. */
  ara(yazi, en = 14, merkez = null) {
    const q = sade(yazi); if (!q) return { hat: [], yer: [] }; const P = q.split(' ');
    if (!this.arama) this.arama = this.ad.map((_, i) => ` ${sade(this.adi(i))} |${ESAD[this.tur[i]]}`);
    const hat = Object.values(this.hatlar).filter(h => (/^\d+$/.test(q) ? String(h.no).startsWith(q) : P.every(p => (' ' + sade(h.ad)).includes(' ' + p)))).sort((a, b) => a.no - b.no).slice(0, /^\d+$/.test(q) ? 8 : 4), A = [];
    if (/^\d{5}$/.test(q) && this.sira.has(+q)) A.push([0, this.sira.get(+q)]);
    if (!/^\d+$/.test(q)) for (let i = 0; i < this.n; i++) { const a = this.arama[i], ayr = a.indexOf('|'); let puan = 0; for (const p of P) { const y = a.indexOf(' ' + p); if (y < 0) { puan = -1; break; } puan += y === 0 ? 0 : y > ayr ? 0.6 : 1; if (a[y + 1 + p.length] !== undefined && a[y + 1 + p.length] !== ' ') puan += y > ayr ? 0.1 : 0.5; } if (puan >= 0) A.push([puan - (this.tur[i] ? 1.9 : 0.4) + (ayr - 1) / 200 + (merkez ? Math.min(2.5, Math.hypot(this.X[i] - merkez[0], this.Y[i] - merkez[1]) / 9000) : 0), i]); }
    A.sort((a, b) => a[0] - b[0]); const Y = [];
    for (const [puan, i] of A) { const e = Y.find(y => y.ad === this.ad[i] && y.tur === this.tur[i] && y.dugum.some(j => Math.hypot(this.X[i] - this.X[j], this.Y[i] - this.Y[j]) < 260)); if (e) e.dugum.push(i); else if (Y.length < en * 3) Y.push({ ad: this.ad[i], tur: this.tur[i], dugum: [i], puan }); }
    return { hat, yer: Y.slice(0, en).map(y => ({ ...y, hat: this.gecenHat(y.dugum) })) };
  }
  /** Durağın ilçesi (OpenStreetMap sınırlarından, paketlerken hesaplandı) */
  ilce(i) { const I = this.ham.ilce; if (!I) return ''; if (i >= this.durakSay) { const q = this.cevre(this.X[i], this.Y[i], 900).filter(([j]) => j < this.durakSay).sort((a, b) => a[1] - b[1])[0]; if (!q) return ''; i = q[0]; } return I.ad[I.no.charCodeAt(i) - 65] || ''; }
  /** Düğümden geçen raylı hatların adları: İZBAN, Metro, Konak Tramvayı... */
  gecenRay(D) { const S = new Set(); for (const i of D) for (const [p] of this.gecen(i)) if (this.desen[p].hatAd) S.add(this.desen[p].hatAd); return [...S]; }
  gecenHat(D) { const S = new Set(); for (const i of D) for (const [p] of this.gecen(i)) if (this.desen[p].hat) S.add(this.desen[p].hat); return [...S].sort((a, b) => a - b); }
}

/** Belediyenin o güne ayırdığı liste biliniyorsa o geçerlidir: idari izinde cumartesi, bayramda pazar saatleri gibi. G: {"2027-01-01": 3} (tarife.json) */
let OZEL = {}; export function ozelGun(G) { OZEL = G || {}; }
/** Ulaşımın günü sabah üçte başlar. İzmir saatinden üç saat geri, UTC'nin kendisidir */
export const hizmetGunu = t => new Date(t).toISOString().slice(0, 10);
/** Gün tipi: 1 hafta içi, 2 cumartesi, 3 pazar ve resmî tatil. t: o günün içinden bir an (ms) */
export function tarifeGun(t) { const d = new Date(t + 3 * 3600e3), g = d.toISOString().slice(0, 10), h = d.getUTCDay(); return OZEL[g] || (TATIL.has(g) || TATIL.has(g.slice(5)) || h === 0 ? 3 : h === 6 ? 2 : 1); }
export const tatilMi = t => { const g = new Date(t + 3 * 3600e3).toISOString().slice(0, 10); return TATIL.has(g) || TATIL.has(g.slice(5)); };
