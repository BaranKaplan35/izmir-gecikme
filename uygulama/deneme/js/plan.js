// Yolculuk planı: evden işe, bütün İzmir ağında. "Şu saatte orada ol" için geriye, "şimdi çıkıyorum" için ileriye arar.
// Otobüs saati tarifedeki kalkış artı kendi modelimizin öğrendiği yol süresidir; canlı otobüs varsa onun yeri kullanılır.
// Her seçenek yüzlerce kez denenir: otobüs biraz erken, biraz geç gelirse, aktarma kaçarsa ne olur? Yetişme ihtimali buradan çıkar.
// Saatler, 03.00'te başlayan günün saniyesidir. Arayüzden bağımsızdır, Node ile de çalışır.
import { TUR } from './ag.js';
import { yayKat } from './hesap.js';

const PAY = 60;                    // araca binmeden bir dakika önce orada ol
const AKTARMA = 90 * 60;
const EK_ARAC = 300;               // vapurdan inince bir araca daha binmek, beş dakikadan çok kazandırıyorsa önerilir
const EN_AZ = 500;                 // bundan kısa yolu otobüsle gitmek yerine yürünür (metre)
const YK = 1.13;                   // plan yaparken yürüyüşe konan pay: on kişiden dokuzu bu sürede yürür

/* ---------- Rastgele sayılar: hep aynı sıra, ekran titremesin ---------- */
const Z = (() => { let s = 20261224; const r = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, o = new Float32Array(8192); for (let i = 0; i < 8192; i += 2) { const u = Math.sqrt(-2 * Math.log(1 - r())), v = 2 * Math.PI * r(); o[i] = u * Math.cos(v); o[i + 1] = u * Math.sin(v); } return o; })();
const Fi = z => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
/** Yüzde 10, 50, 90 bilinen iki yanı farklı dağılımdan bir değer */
const cek = (r, z) => r[1] + z * (z < 0 ? r[1] - r[0] : r[2] - r[1]) / 1.2816;

/* ---------- Sıklıkla çalışan hatlar (metro, tramvay) ---------- */
const tabanIleri = (P, b, w) => { for (const [a, z, dk] of P) if (b <= z) { const s = b <= a ? a : b + w * dk; if (s <= z) return s; } return Infinity; };
const tabanGeri = (P, b, w) => { for (let i = P.length - 1; i >= 0; i--) { const [a, z, dk] = P[i]; if (b >= a) { const s = b >= z ? z : b - w * dk; if (s >= a) return s; } } return -Infinity; };
export const siklikDk = (P, b) => { const q = P.find(([a, z]) => b >= a - 600 && b <= z); return q ? q[2] / 60 : null; };

/** Yolcunun gözünde aynı olan seferler: otobüste hat ve yön, İZBAN'da yön, vapurda gidilen iskele, metro ve tramvayda hat ve yön */
export function yonAnahtar(A, p) { const d = A.desen[p]; return d.tip === 'oto' ? `o${d.hat}-${d.yon}` : d.tur === TUR.izban ? `i${d.yon}` : d.tur === TUR.vapur ? `v${A.kod[d.N[1]]}` : `s${p}`; }
const vapurMu = y => y.bacak.some(b => b.tip === 'vapur');

export class Plan {
  constructor(ag) { this.a = ag; this.gor = {}; this.canli = new Map(); this.hiz = 1.25; this.ozel = {}; this.enCok = 12; this.vapurCok = 18; this.kom = []; }

  /** Yürüme süresi: kuş uçuşu mesafenin 1,3 katı. İstasyona girip perona inmek bir dakika. */
  /** Saatin ve o anki trafiğin çarpanı; yarının planında şu anki trafik sayılmaz */
  kat(k, sn, tar, sure) { return this.a.carpan(k, sn, tar, this.baskaGun, sure); }
  yuru(m, i = -1, j = -1) { const t = this.a.tur, ray = q => q >= 0 && t[q] > 0 && t[q] !== TUR.tramvay ? 60 : 0; return m * 1.3 / this.hiz + ray(i) + ray(j); }
  /** İki düğüm arası yürüyüş. Kişi bir durakla peron arasını kendisi ölçtüyse o süre geçerlidir (ozel). */
  gecis(i, j, m) { if (this.ozelVar) { const o = this.ozel[`${this.a.kod[i]}-${this.a.kod[j]}`] ?? this.ozel[`${this.a.kod[j]}-${this.a.kod[i]}`]; if (o !== undefined) return o * 60; } return this.yuru(m, i, j); }
  /** Yürüyüş ayarları değişti: hiz metre/saniye, enCok dakika, ozel {"durak-istasyon": dakika} */
  ayar({ hiz = this.hiz, enCok = this.enCok, ozel = this.ozel, vapurCok = this.vapurCok }) { Object.assign(this, { hiz, enCok, ozel, vapurCok, ozelVar: Object.keys(ozel).length > 0, kom: [] }); }
  /** Yürüyerek geçilebilecek düğümler ve süreleri: [düğüm, saniye, ...] */
  komsu(i) { const k = this.kom[i]; if (k) return k; const H = this.a.komsu(i), o = new Float64Array(H.length); for (let q = 0; q < H.length; q += 2) { o[q] = H[q]; o[q + 1] = this.gecis(i, H[q], H[q + 1]); } return (this.kom[i] = o); }

  /* ---------- Görünüm: gün tipine göre seferler; geriye arama için ters çevrilmiş hâli ---------- */
  gorunum(tar, ters, guven) {
    const k = `${tar}${ters}${guven}${this.a.gunAd || ''}`; if (this.gor[k]) return this.gor[k]; const w = guven ? 0.9 : 0.5, cev = a => Float32Array.from(a, (_, i) => -a[a.length - 1 - i]);
    const D = this.a.desen.map(d => {
      if (d.tip === 'oto') { const b = guven ? d.E : d.M, v = guven ? d.G : d.M, K = d.K[tar], F = this.carpanlar(d.k, K, tar, v[v.length - 1]), Fv = guven ? this.carpanlar(d.k, K, tar, v[v.length - 1], d) : F; return ters ? { tip: 'oto', S: cev(d.S), N: d.N.slice().reverse(), K: Float64Array.from(K, (_, i) => -K[K.length - 1 - i]), F: Fv.slice().reverse(), Fv: F.slice().reverse(), bin: cev(v), var: cev(b) } : { tip: 'oto', S: d.S, N: d.N, K, F, Fv, bin: b, var: v }; }
      if (d.tip === 'tren') { const T = this.a.tren(d, tar), c = a => Float64Array.from(a, (_, i) => -a[a.length - 1 - i]); return ters ? { tip: 'tren', N: d.N.slice().reverse(), T: T.map((_, i) => { const q = T[T.length - 1 - i]; return { v: c(q.k), k: c(q.v) }; }) } : { tip: 'tren', N: d.N, T }; }
      const P = d.P[tar]; return ters ? { tip: 'sik', N: d.N.slice().reverse(), R: cev(d.R), taban: b => -tabanGeri(P, -b, w), P } : { tip: 'sik', N: d.N, R: d.R, taban: b => tabanIleri(P, b, w), P };
    });
    return (this.gor[k] = { ters, desen: D, tar, guven, pb: ters ? 0 : PAY, pv: ters ? PAY : 0 });
  }
  /** Her kalkışın saat çarpanı: otobüs i. durağa K + F * M[i] anında gelir. Trafik açılırken arkadaki otobüs öndekini geçmiş görünmesin: çarpan, sefer aralığının izin verdiğinden hızlı düşmez (yol: hattın toplam süresi). */
  carpanlar(k, K, tar, yol, d = null) { const F = new Float32Array(K.length); for (let i = 0; i < K.length; i++) { const f = this.kat(k, K[i], tar) * (d ? this.genis(d, K[i], tar) : 1); F[i] = i ? Math.max(f, F[i - 1] - (K[i] - K[i - 1]) / yol) : f; } return F; }
  /** Güvenli varışın (G) o saatte ne kadar ileri kayacağı: G / G. Yolun sonundaki oran bütün yola uygulanır */
  genis(d, K, tar) { const n = d.M.length - 1, h = yayKat(this.a.model, K / 60, tar)[1]; return d.G[n] > 0 ? (d.M[n] + h * (d.G[n] - d.M[n])) / d.G[n] : 1; }
  /** Canlı otobüsler: düzen -> [{K, id, ...}]; K, o otobüsün tarifede olsaydı kalkış saniyesi. okuma: servisin son cevabı */
  canliKoy(M, simdi) { this.canli = M; this.simdi = simdi; }
  seferler(p, tar) {
    const d = this.a.desen[p], c = this.canli.get(p); if (!c || c.tar !== tar) return d.K[tar];
    // Yola çıkanların yerine gerçekten yolda görünenler; kalkışı üç dakikadan çok geçmiş ama görünmeyen sefer yok sayılır
    if (!c.K) c.K = Float64Array.from([...c.oto.map(o => o.K), ...Array.from(d.K[tar]).filter(k => k > c.t - 180 && !c.oto.some(o => Math.abs(o.K - k) < 240))].sort((a, b) => a - b)); return c.K;
  }

  /* ---------- Arama (RAPTOR) ---------- */
  /** bas, hed: Map düğüm -> saniye. Dönen: tur sayısına göre en iyi yolculuklar */
  ara(G, bas, hed, { tur = 4, sinir = Infinity, ham = false } = {}) {
    const A = this.a, n = A.n, en = new Float64Array(n).fill(Infinity), enA = new Float64Array(n).fill(Infinity), ters = G.ters, yk = G.guven ? YK : 1, izler = [null], O = [];     // en: orada olmanın, enA: araçtan orada inmenin en erkeni
    let on = new Float64Array(n).fill(Infinity), isaret = [], hedEn = sinir;
    for (const [i, t] of bas) { on[i] = en[i] = t; isaret.push(i); }
    for (let k = 1; k <= tur && isaret.length; k++) {
      const S = [], ilk = this.ilk || (this.ilk = new Int16Array(A.desen.length)); for (const i of isaret) for (let q = A.ds[i]; q < A.ds[i + 1]; q++) { const p = A.dp[q], y = 1 + (ters ? A.desen[p].N.length - 1 - A.dk[q] : A.dk[q]); if (!ilk[p]) { ilk[p] = y; S.push(p); } else if (y < ilk[p]) ilk[p] = y; }
      const ar = new Float64Array(n).fill(Infinity), iz = { p: new Int32Array(n), s: new Float64Array(n), b: new Int16Array(n), i: new Int16Array(n), y: new Int32Array(n).fill(-1) }, deg = [], yeni = new Float64Array(n).fill(Infinity), is = new Set(); let son = null;
      const koy = (i, t, p, s, b, j) => { if (t >= enA[i] || t >= hedEn) return; if (ar[i] === Infinity) deg.push(i); ar[i] = enA[i] = t; if (t < en[i]) { en[i] = yeni[i] = t; is.add(i); } iz.p[i] = p; iz.s[i] = s; iz.b[i] = b; iz.i[i] = j; const h = hed.get(i); if (h !== undefined && t + h < hedEn) { hedEn = t + h; son = { i, t: hedEn }; } };
      for (const p of S) {
        const d = G.desen[p], N = d.N, L = N.length, y0 = ilk[p] - 1; ilk[p] = 0;
        if (d.tip === 'oto') {
          let K = d.K, F = d.F, Fv = d.Fv; if (this.canli.size && this.canli.has(p)) { const e = A.desen[p], L = e.G[e.G.length - 1]; K = this.seferler(p, G.tar); F = this.carpanlar(e.k, K, G.tar, L); Fv = G.guven ? this.carpanlar(e.k, K, G.tar, L, e) : F; if (ters) { K = Float64Array.from(K, (_, i) => -K[K.length - 1 - i]); if (Fv !== F) { [F, Fv] = [Fv.reverse(), F.reverse()]; } else F.reverse(); } } if (!K.length) continue;
          // Binilen yerden en az EN_AZ metre gidilir. Bu yüzden daha iyi bir sefer bulununca eskisi hemen bırakılmaz: yenisi o mesafeyi doldurana kadar eskisiyle inilebilir (cs, cb: sırasını bekleyen adaylar).
          let s = -1, b = 0, ca = 0, cn = 0; const cs = this.cs || (this.cs = new Int32Array(512)), cb = this.cb || (this.cb = new Int32Array(512));
          for (let i = y0; i < L; i++) {
            const q = N[i]; while (ca < cn && d.S[i] - d.S[cb[ca]] >= EN_AZ) { s = cs[ca]; b = cb[ca++]; } if (s >= 0) koy(q, K[s] + Fv[s] * d.var[i] + G.pv, p, K[s], b, i);
            const h = on[q]; if (h === Infinity) continue; const lim = h + G.pb - 1, m = d.bin[i], e = cn ? cs[cn - 1] : -1;
            if (e < 0 || (e > 0 && K[e - 1] + F[e - 1] * m >= lim)) { let a = 0, z = e < 0 ? K.length : e; while (a < z) { const o = (a + z) >> 1; if (K[o] + F[o] * m >= lim) z = o; else a = o + 1; } if (a < K.length) { cs[cn] = a; cb[cn++] = i; } }
          }
        } else if (d.tip === 'tren') {
          const T = d.T; let s = -1, b = 0; if (!T.length) continue;
          for (let i = y0; i < L; i++) {
            const q = N[i]; if (s >= 0) koy(q, T[s].v[i] + G.pv, p, s, b, i);
            const h = on[q]; if (h === Infinity || i === L - 1) continue; let a = s < 0 ? T.length : s; while (a > 0 && T[a - 1].k[i] >= h + G.pb - 1) a--; if (a < T.length && a !== s && (s < 0 || a < s)) { s = a; b = i; }
          }
        } else {
          let v = Infinity, b = 0;
          for (let i = y0; i < L; i++) { const q = N[i]; if (v < Infinity) koy(q, v + d.R[i], p, v, b, i); const h = on[q]; if (h === Infinity) continue; const c = d.taban(h - d.R[i]); if (c < v) { v = c; b = i; } }
        }
      }
      // Yürüyerek aktarma
      if (k < tur || ham) for (const i of deg) { const t = ar[i], H = this.komsu(i); for (let q = 0; q < H.length; q += 2) { const j = H[q], u = t + H[q + 1] * yk; if (u < en[j] && u < hedEn) { en[j] = yeni[j] = u; iz.y[j] = i; is.add(j); } } }
      iz.t = yeni; izler.push(iz); if (son) O.push({ t: son.t, k, yol: this.iziSur(G, izler, k, son.i, bas) });
      on = yeni; isaret = [...is];
    }
    return ham ? { en, izler } : O;
  }
  /** Ham aramada bir düğüme giden yol: son iyileştiği turdan geriye */
  izi(G, H, i, bas) { let k = H.izler.length - 1; while (k > 0 && !(H.izler[k].t[i] < Infinity)) k--; if (!k) return []; const z = H.izler[k]; return this.iziSur(G, H.izler, k, z.y[i] >= 0 ? z.y[i] : i, bas); }
  /**
   * İçinde vapur olan en iyi yolculuk. İZBAN birkaç dakika erken varıyorsa genel arama vapuru hiç göstermez; oysa çoğu kişi körfezi vapurla geçmek ister.
   * Üç parça: iskeleye kadar, ilk uygun vapur, iskeleden sonrası. Ters aramada parçalar da ters sırayla bulunur.
   */
  vapurla(G, bas, hed, tur = 2) {
    const A = this.a, V = this.vapurD || (this.vapurD = A.desen.map((_, p) => p).filter(p => A.desen[p].tur === TUR.vapur)); if (!V.length) return null;
    const H = this.ara(G, bas, new Map(), { tur, ham: true }), B = new Map();
    for (const p of V) { const d = G.desen[p], [a, b] = d.N, h = H.en[a]; if (h === Infinity) continue; const s = d.T.findIndex(q => q.k[0] >= h + G.pb - 1); if (s < 0) continue; const t = d.T[s].v[1] + G.pv; if (!(B.get(b)?.t <= t)) B.set(b, { t, p, s, a }); }
    const yk = G.guven ? YK : 1, ikinci = new Map(), kim = new Map(), koy = (i, t, b) => { if (!(ikinci.get(i) <= t)) { ikinci.set(i, t); kim.set(i, b); } }; let en = null;
    for (const [b, { t }] of B) { const h = hed.get(b); if (h !== undefined && (!en || t + h < en.c)) en = { t: t + h, c: t + h, b, yol: [] }; koy(b, t, b); const K = this.komsu(b); for (let q = 0; q < K.length; q += 2) koy(K[q], t + K[q + 1] * yk, b); }
    for (const r of this.ara(G, ikinci, hed, { tur, sinir: en ? en.c - EK_ARAC : Infinity })) if (!en || r.t + EK_ARAC * r.k < en.c) en = { t: r.t, c: r.t + EK_ARAC * r.k, yol: r.yol, b: kim.get(G.ters ? r.yol[r.yol.length - 1].inN : r.yol[0].binN) };
    const u = en && B.get(en.b); if (!u) return null; const d = A.desen[u.p], v = { p: u.p, bin: 0, in: 1, no: G.ters ? G.desen[u.p].T.length - 1 - u.s : u.s, binN: d.N[0], inN: d.N[1] }, ilk = this.izi(G, H, u.a, bas);
    return { t: en.t, yol: G.ters ? [...en.yol, v, ...ilk] : [...ilk, v, ...en.yol] };
  }
  iziSur(G, izler, k, i, bas) {
    const Y = [], A = this.a;
    for (; k > 0; k--) { const z = izler[k]; if (Y.length && z.y[i] >= 0) i = z.y[i]; const p = z.p[i], N = G.desen[p].N, L = N.length; Y.push(G.ters ? { p, s: z.s[i], bin: L - 1 - z.i[i], in: L - 1 - z.b[i] } : { p, s: z.s[i], bin: z.b[i], in: z.i[i] }); i = N[z.b[i]]; }
    if (!G.ters) Y.reverse();
    for (const r of Y) { const d = A.desen[r.p]; if (d.tip === 'oto') r.K = G.ters ? -r.s : r.s; else if (d.tip === 'tren') r.no = G.ters ? A.tren(d, G.tar).length - 1 - r.s : r.s; else r.v = G.ters ? -r.s : r.s; delete r.s; r.binN = d.N[r.bin]; r.inN = d.N[r.in]; }
    return Y;
  }

  /* ---------- Yerler ---------- */
  /** Bir yerden yürüyerek ulaşılan düğümler: Map düğüm -> saniye. yer: {x, y, r} ya da {dugum: [...], ek: dakika}. r: yerin yarıçapı; hastane ve kampüs gibi geniş yerlerde yürüyüş kenarından başlar */
  erisim(yer) {
    const A = this.a, O = new Map(), koy = (i, t) => { if (!(O.get(i) <= t)) O.set(i, t); }, ek = (yer.ek || 0) * 60, [x, y] = this.konum(yer), R = yer.r || 0, bir = yer.dugum ? yer.dugum[0] : -1, sec = new Set(yer.dugum || []);
    for (const i of sec) koy(i, ek);
    // En çok yürünecek süre kişinin seçimi; çevrede hiçbir şey yoksa halka genişler
    // İskeleler seyrektir, vapura binecek kişi biraz daha uzağa yürür (vapurCok)
    for (const dk of [this.enCok, 25, 45]) { const r = dk * 60 * this.hiz / 1.3, rv = Math.max(dk, this.vapurCok) * 60 * this.hiz / 1.3; for (const [i, m] of A.cevre(x, y, rv + R)) if (!sec.has(i) && (m <= r + R || A.tur[i] === TUR.vapur)) koy(i, ek + this.yuru(Math.max(0, m - R), bir, i) + (yer.dugum ? 30 : 0)); if (O.size) break; }
    return O;
  }
  /** Aramanın yürüyüşe bakışı: fazladan bir dakika yürümek, bir buçuk dakika erken çıkmak kadar sayılır */
  agir(E, yer) { const ek = (yer.ek || 0) * 60; return new Map([...E].map(([i, t]) => [i, ek + (t - ek) * 1.6])); }
  /** Güvenli arama için erişim: yürüyüşe pay eklenmiş */
  pay(E, guven) { return guven ? new Map([...E].map(([i, t]) => [i, t * YK])) : E; }
  konum(yer) { return yer.dugum ? [this.a.X[yer.dugum[0]], this.a.Y[yer.dugum[0]]] : [yer.x, yer.y]; }

  /** Aynı araçlarla daha az yürünen iniş ve biniş durakları varsa onlara geçer; en geç çıkış saatini hesaplar. S: varılacak saat ya da null */
  duzelt(yol, E0, E1, S, tar, guven) {
    const A = this.a, y = guven ? YK : 1, bin = (r, i) => { const d = A.desen[r.p]; return d.tip === 'oto' ? r.K + this.kat(d.k, r.K, tar) * (guven ? d.E : d.M)[i] : d.tip === 'tren' ? A.tren(d, tar)[r.no].k[i] : null; }, var_ = (r, i) => { const d = A.desen[r.p]; return d.tip === 'oto' ? r.K + this.kat(d.k, r.K, tar) * (guven ? this.genis(d, r.K, tar) * d.G[i] : d.M[i]) : d.tip === 'tren' ? A.tren(d, tar)[r.no].v[i] : null; }, uzak = (r, b, i) => i > b && (A.desen[r.p].tip !== 'oto' || A.desen[r.p].S[i] - A.desen[r.p].S[b] >= EN_AZ);
    const Y = yol.map(r => ({ ...r }));
    // Son iniş: hedefe en yakın yürüyüş, varış saati tutuyorsa
    const z = Y[Y.length - 1], Nz = A.desen[z.p].N; let en = null;
    for (let i = z.bin + 1; i < Nz.length; i++) { const w = E1.get(Nz[i]); if (w === undefined || !uzak(z, z.bin, i)) continue; const v = var_(z, i); if (v !== null && S !== null && v + w * y > S + 1) continue; const c = (v ?? A.desen[z.p].R[i]) + w * 2; if (!en || c < en.c) en = { c, i }; }
    if (en) z.in = en.i;
    // Aktarmalar: saat tutuyorsa en az yürünen durak çifti
    for (let k = 0; k + 1 < Y.length; k++) {
      const a = Y[k], b = Y[k + 1], Na = A.desen[a.p].N, Nb = A.desen[b.p].N; if (var_(a, a.in) === null || bin(b, b.bin) === null) continue; const yer = new Map(); for (let j = 0; j < b.in; j++) if (uzak(b, j, b.in)) yer.set(Nb[j], j); let iy = null;
      for (let i = a.bin + 1; i < Na.length; i++) {
        if (!uzak(a, a.bin, i)) continue; const v = var_(a, i), dene = (n, w) => { const j = yer.get(n); if (j === undefined || v + w * y + PAY > bin(b, j) + 1) return; const c = w * 2 + (Math.abs(i - a.in) + Math.abs(j - b.bin)) * 0.01; if (!iy || c < iy.c) iy = { c, i, j }; };
        dene(Na[i], 0); const H = this.komsu(Na[i]); for (let q = 0; q < H.length; q += 2) if (yer.has(H[q])) dene(H[q], H[q + 1]);
      }
      if (iy) { a.in = iy.i; b.bin = iy.j; }
    }
    // İlk biniş: en geç çıkış, yürüyüş ağırlığıyla
    const ilk = Y[0], N = A.desen[ilk.p].N; let bas = null;
    for (let i = 0; i < ilk.in; i++) { const w = E0.get(N[i]); if (w === undefined || !uzak(ilk, i, ilk.in)) continue; const t = bin(ilk, i); if (t === null) { if (i === ilk.bin) bas = { c: 0, i, cik: null }; continue; } const c = t - PAY - w * y - w * 0.5; if (!bas || c > bas.c) bas = { c, i, cik: t - PAY - w * y }; }
    if (bas) ilk.bin = bas.i; for (const r of Y) { r.binN = A.desen[r.p].N[r.bin]; r.inN = A.desen[r.p].N[r.in]; }
    let cik = bas?.cik ?? null;
    if (cik === null) { // sıklıkla çalışan araçla başlıyor: sonraki bilinen saatten geriye say
      let t = null, k = Y.length; for (let i = 0; i < Y.length; i++) if (bin(Y[i], Y[i].bin) !== null) { k = i; t = bin(Y[i], Y[i].bin) - PAY; break; } if (t === null) t = S - (E1.get(z.inN) || 0) * y;
      for (let i = k - 1; i >= 0; i--) { const d = A.desen[Y[i].p], n = Y[i + 1]; if (n) t -= n.binN === Y[i].inN ? 0 : this.gecis(Y[i].inN, n.binN, Math.hypot(A.X[Y[i].inN] - A.X[n.binN], A.Y[Y[i].inN] - A.Y[n.binN])) * y; const b = tabanGeri(d.P[tar], t - d.R[Y[i].in], guven ? 0.9 : 0.5); t = b + d.R[Y[i].bin]; } cik = t - (E0.get(ilk.binN) || 0) * y;
    }
    return { cik, yol: Y };
  }

  /* ---------- Yolculuğu kur ---------- */
  /** Bir otobüsün i. durağa varışını denemek için. Yanılma payı eğitimdeki gibi boş yol süresine (t / f) göre okunur, sonra o saatin süresiyle çarpılır. */
  otoDene(p, K, tar) {
    const A = this.a, d = A.desen[p], c = this.canli.get(p), o = c?.oto.find(q => Math.abs(q.K - K) < 1), km = A.model.kalkis || [0.6, 1.2, 2.3];
    if (o && o.s > (A.basla?.(d.k) || 150)) { const a = A.sure(d.k, o.s); return { canli: o, z: (i, z1, z2) => { const b = Math.max(0, A.sure(d.k, d.S[i]) - a), t = b * this.kat(d.k, o.t, tar, b); return o.t + t * Math.exp(cek(A.pay(d.k, Math.max(20, b), o.t, tar, this.baskaGun), z2)); } }; }
    // Kalkış yakınsa ilk durağa bakılır. Duran otobüs, sıradaki seferlere sırayla sayılır; hiç duran yoksa sefer yapılmayabilir
    const dk = c && c.tar === tar ? (K - c.t) / 60 : 99, bek = c?.bekleyen || 0, yakin = !c?.eski && dk > -3 && dk < 10, sira = yakin && bek ? Array.from(d.K[tar]).filter(k => k > c.t - 180).indexOf(K) : -1, bekliyor = !yakin ? undefined : sira >= 0 && sira < bek ? true : bek || !(c.sayi || A.model.kayitli?.[d.k]) ? undefined : false;
    const f = this.kat(d.k, K, tar); return { canli: null, bekliyor, r: bekliyor === undefined ? A.oran(d.k, K) : A.kalkma(d.k, K, dk, bekliyor), z: (i, z1, z2) => { const t = A.sure(d.k, d.S[i]) * f; return K + Math.max(i ? -30 : 0, cek(km, z1) * 60 * f) + t * Math.exp(cek(A.pay(d.k, Math.max(20, t / f), K, tar, this.baskaGun), z2)); } };
  }
  /** Aynı iki durak arasında binilebilecek bütün araçlar, kalkış sırasıyla: [{p, bin, in, K|no, kalk, var}] */
  araclar(binN, inN, tar, bas, son) {
    const A = this.a, L = [];
    for (const [p, bin] of A.gecen(binN)) {
      const d = A.desen[p]; let in_ = -1; for (let j = bin + 1; j < d.N.length; j++) if (d.N[j] === inN) { in_ = j; break; } if (in_ < 0) continue;
      if (d.tip === 'oto') { for (const K of this.seferler(p, tar)) { const f = this.kat(d.k, K, tar), t = K + f * d.M[bin]; if (t >= bas && t <= son) L.push({ p, bin, in: in_, K, kalk: t, erken: K + f * d.E[bin], var: K + f * d.M[in_] }); } }
      else if (d.tip === 'tren') A.tren(d, tar).forEach((q, no) => { if (q.k[bin] >= bas && q.k[bin] <= son) L.push({ p, bin, in: in_, no, kalk: q.k[bin], erken: q.k[bin], var: q.v[in_] }); });
    }
    return L.sort((a, b) => a.kalk - b.kalk);
  }
  /** Aramanın bulduğu binişlerden, saatleri ve ihtimalleriyle yolculuk */
  kur(yol, cik, nereden, nereye, tar, son = null) {
    const A = this.a, bacak = [], E0 = this.erisim(nereden), E1 = this.erisim(nereye); let t = cik, yuruTop = 0;
    yol.forEach((r, i) => {
      const d = A.desen[r.p], onc = i ? yol[i - 1].inN : -1; let y, m = 0;
      if (!i) y = E0.get(r.binN) || 0; else if (onc === r.binN) y = 0; else { m = Math.hypot(A.X[onc] - A.X[r.binN], A.Y[onc] - A.Y[r.binN]); y = this.gecis(onc, r.binN, m); }
      yuruTop += y; const hazir = t + y, b = { ...r, tip: d.tip === 'oto' ? 'otobus' : Object.keys(TUR)[d.tur], yuru: y, hazir, hat: d.hat, yon: d.yon, son: d.son, hatAd: d.hatAd || String(d.hat), yonAd: d.yonAd || `${d.son} yönü`, durakSay: r.in - r.bin };
      if (d.tip === 'oto') { const D = this.otoDene(r.p, r.K, tar); b.kalk = D.z(r.bin, 0, 0); b.var = D.z(r.in, 0, 0); b.erken = Math.max(D.canli ? 0 : r.bin ? 0 : r.K, D.z(r.bin, -1.2816, -0.9)); b.canli = D.canli; b.gelme = D.canli ? 1 : D.r; b.bekliyor = D.bekliyor; b.gorulme = A.gorulme(d.k, r.K); b.kalkis = r.K; }
      else if (d.tip === 'tren') { const q = A.tren(d, tar)[r.no]; b.kalk = b.erken = q.k[r.bin]; b.var = q.v[r.in]; }
      else { b.siklik = siklikDk(d.P[tar], hazir - d.R[r.bin]) || d.P[tar][0]?.[2] / 60 || 10; b.kalk = hazir + b.siklik * 30; b.erken = hazir; b.var = b.kalk + d.R[r.in] - d.R[r.bin]; b.enGec = hazir + b.siklik * 60; }
      bacak.push(b); t = b.var;
    });
    const sonY = E1.get(yol[yol.length - 1].inN) || 0; yuruTop += sonY; const Y = { cik, bacak, sonYuru: sonY, var: t + sonY, yuruTop, tar, binis: bacak.length }; this.dene(Y, son); return Y;
  }
  /** Yolculuğu n kez dener: her seferinde otobüsler biraz farklı gelir, kaçan aracın yerine sonrakine binilir */
  dene(Y, son = null, n = 240) {
    const { tar, bacak } = Y, V = []; let iyi = 0, q = 0;
    const L = bacak.map(b => b.siklik ? null : this.araclar(b.binN, b.inN, tar, b.kalk - 1500, b.kalk + 5400).slice(0, 40).map(c => ({ ...c, D: this.a.desen[c.p].tip === 'oto' ? this.otoDene(c.p, c.K, tar) : null, plan: c.p === b.p && (c.K === b.K && c.no === b.no) })));
    const tut = bacak.map(() => 0), dene = bacak.map(() => 0);
    for (let k = 0; k < n; k++) {
      let t = Y.cik, tam = true;
      for (let i = 0; i < bacak.length && t < Infinity; i++) {
        const b = bacak[i], hazir = t + b.yuru * (1 + 0.1 * Z[q++ & 8191]); if (tam) dene[i]++;
        if (b.siklik) { const u = Fi(Z[q++ & 8191]) * b.siklik * 60, d = this.a.desen[b.p], v = tabanIleri(d.P[tar], hazir - d.R[b.bin], 0); t = v === Infinity ? Infinity : Math.max(hazir, v + d.R[b.bin]) + u + (b.var - b.kalk); if (tam) tut[i]++; continue; }
        let bul = null; for (const c of L[i]) { const z1 = Z[q++ & 8191], z2 = Z[q++ & 8191]; if (c.D && !c.D.canli && Fi(Z[q++ & 8191]) > c.D.r) { if (c.plan) tam = false; continue; } const kal = c.D ? c.D.z(c.bin, z1, z2) : c.kalk; if (kal < hazir) { if (c.plan) tam = false; continue; } const va = c.D ? Math.max(kal + 20, c.D.z(c.in, z1, z2)) : c.var; if (!bul || va < bul.va) bul = { va, plan: c.plan, kal }; if (bul && c.kalk > bul.kal + 900) break; }
        t = bul ? bul.va : Infinity; if (tam && bul) tut[i]++;
      }
      t += Y.sonYuru; V.push(t); if (t <= (son !== null ? son + 30 : Y.var + 600)) iyi++;
    }
    V.sort((a, b) => a - b); Y.p = iyi / n; Y.gec = V[Math.floor(n * 0.9)]; Y.orta = V[n >> 1]; bacak.forEach((b, i) => { b.ih = dene[i] ? tut[i] / dene[i] : 0; });
    // Planlanan araç kaçarsa sıradaki
    bacak.forEach((b, i) => { if (b.siklik) return; const s = L[i].findIndex(c => c.plan), x = L[i][s + 1]; b.sonraki = x ? { hat: this.a.desen[x.p].hat, kalk: x.kalk, son: this.a.desen[x.p].son } : null; b.esler = [...new Set(L[i].filter(c => Math.abs(c.kalk - b.kalk) < 2700).map(c => this.a.desen[c.p].hat).filter(h => h && h !== b.hat))].slice(0, 3); });
  }

  /* ---------- Seçenekler ---------- */
  /** Aynı araçlar mı: otobüste kalkış anı, trende ve vapurda sefer sırası; metro ve tramvayda saat aranmaz */
  imza(y) { return y.map(r => `${r.p}.${r.bin}.${r.in}.${r.K !== undefined ? Math.round(r.K / 10) : r.no ?? 0}`).join('|'); }
  /** Yolculuğun yolcuya maliyeti, dakika cinsinden: geç kalma riski, yürüme ve aktarma da sayılır */
  maliyet(y, simdi) { return (simdi === null ? -y.cik / 60 : y.var / 60 - 0.1 * (y.cik - simdi) / 60) + 0.5 * y.yuruTop / 60 + 4 * y.bacak.length + (y.p < 0.85 ? (0.85 - y.p) * 90 : 0); }
  /** "Şu saatte orada ol". son: saniye. Adım adım verir ki ilk cevap hemen görünsün; son adımda liste tamamdır */
  *varisAdim(nereden, nereye, son, tar, { enErken = -Infinity } = {}) {
    const E0 = this.erisim(nereden), E1 = this.erisim(nereye), O = [], gor = new Set(), geriG = [this.gorunum(tar, true, false), this.gorunum(tar, true, true)], h0 = this.agir(E0, nereden);
    const geri = (S, guven) => this.ara(geriG[+guven], new Map([...this.pay(E1, guven)].map(([i, t]) => [i, -(S - t)])), h0).map(r => this.duzelt(r.yol, E0, E1, S, tar, guven));
    const ileri = this.gorunum(tar, false, true), p0 = this.pay(E0, true), h1 = this.agir(E1, nereye);
    // Geriye arama her aracın en geçini seçer; aynı saatte çıkıp yolda boşuna beklememek için bir de ileri bakılır
    const sik = r => { const F = this.ara(ileri, new Map([...p0].map(([q, t]) => [q, r.cik + t])), h1, { tur: r.yol.length }); if (!F.length) return r; const f = this.duzelt(F[F.length - 1].yol, E0, E1, null, tar, true); return f.cik >= r.cik - 1 ? f : r; };
    const ekle = (r0, guven = true) => { if (!(r0.cik >= enErken)) return null; const r = guven ? sik(r0) : r0, im = this.imza(r.yol); if (gor.has(im)) return null; gor.add(im); const y = this.kur(r.yol, r.cik, nereden, nereye, tar, son); O.push(y); return y; };
    let R = geri(son, true); if (!R.length) R = geri(son, false); const en = R.length ? Math.max(...R.map(r => r.cik)) : 0;
    for (const r of R) if (r.cik > en - 1800) ekle(r); if (!O.length) return; yield this.sirala(O, null);
    // Daha geç çıkıp riske girmek isteyen için
    for (const r of geri(son, false).slice(-2)) if (r.cik > en + 120) { const y = ekle(r, false); if (y && y.p < 0.08) O.pop(); } yield this.sirala(O, null);
    // Daha erken çıkmak isteyen için
    for (let i = 0, S = son; i < 7 && this.sirala(O, null).length < 5; i++) { S -= 300 + i * 150; const once = O.length; for (const r of geri(S, true).slice(-1)) if (r.cik < en - 240) ekle(r); if (O.length > once) yield this.sirala(O, null); }
    if (!this.sirala(O, null).some(vapurMu)) { const g = this.vapurla(geriG[1], new Map([...this.pay(E1, true)].map(([i, t]) => [i, -(son - t)])), h0), r = g && this.duzelt(g.yol, E0, E1, son, tar, true); if (r && r.cik >= enErken) { O.push(this.kur(r.yol, r.cik, nereden, nereye, tar, son)); yield this.sirala(O, null); } }
  }
  /** "Şimdi çıkıyorum". simdi: saniye */
  *cikisAdim(nereden, nereye, simdi, tar, kac = 4) {
    const E0 = this.erisim(nereden), E1 = this.erisim(nereye), O = [], gor = new Set(), ileri = this.gorunum(tar, false, true), geri = this.gorunum(tar, true, true), p0 = this.pay(E0, true), p1 = this.pay(E1, true), h0 = this.agir(E0, nereden), h1 = this.agir(E1, nereye); let t = simdi;
    for (let i = 0; i < kac + 3 && O.length < kac + 1; i++) {
      const R = this.ara(ileri, new Map([...p0].map(([q, y]) => [q, t + y])), h1); if (!R.length) break; let bir = null;
      for (const r of i ? R.slice(-1) : R.slice(-2)) {
        const u = r.yol[r.yol.length - 1].inN, S = r.t - h1.get(u) + p1.get(u) + 2;        // aynı saatte varan en geç çıkış: boşuna erken çıkarma
        const B = this.ara(geri, new Map([...p1].map(([q, y]) => [q, -(S - y)])), h0, { tur: r.k }).map(b => this.duzelt(b.yol, E0, E1, S, tar, true)).filter(b => b.cik >= t - 1).sort((a, b) => b.cik - a.cik), b = B[0] || { cik: t, yol: this.duzelt(r.yol, E0, E1, null, tar, true).yol }, im = this.imza(b.yol);
        bir = bir === null ? b.cik : Math.min(bir, b.cik); if (gor.has(im)) continue; gor.add(im); O.push(this.kur(b.yol, b.cik, nereden, nereye, tar));
      }
      yield this.sirala(O, simdi); t = Math.max(t, bir) + 61;
    }
    // Listeye bakılır, bulunanlara değil: genel arama geç bir vapur bulup eleyebiliyor, erkeni varken
    if (O.length && !this.sirala(O, simdi).some(vapurMu)) {
      const r = this.vapurla(ileri, new Map([...p0].map(([q, y]) => [q, simdi + y])), h1); if (!r) return; const u = r.yol[r.yol.length - 1].inN, S = r.t - h1.get(u) + p1.get(u) + 2, g = this.vapurla(geri, new Map([...p1].map(([q, y]) => [q, -(S - y)])), h0), b = g && this.duzelt(g.yol, E0, E1, S, tar, true), z = b && b.cik >= simdi - 1 ? b : { cik: simdi, yol: this.duzelt(r.yol, E0, E1, null, tar, true).yol };
      O.push(this.kur(z.yol, z.cik, nereden, nereye, tar)); yield this.sirala(O, simdi);
    }
  }
  varis(...a) { let S = []; for (S of this.varisAdim(...a)); return S; }
  cikis(...a) { let S = []; for (S of this.cikisAdim(...a)); return S; }
  /** Birbirine çok yakın seçeneklerden iyi olanı bırakır, ana seçeneği işaretler */
  sirala(O, simdi) {
    const M = new Map(O.map(y => [y, this.maliyet(y, simdi)])), S = [];
    for (const y of [...O].sort((a, b) => M.get(a) - M.get(b))) if (!S.some(z => (Math.abs(z.cik - y.cik) < 300 && (simdi === null || z.var < y.var + 300)) || (simdi !== null && Math.abs(z.var - y.var) < 240) || (z.cik >= y.cik - 30 && z.var <= y.var + 30 && z.p >= y.p - 0.03 && z.yuruTop <= y.yuruTop + 60))) S.push(y);
    // Vapur öbürlerine yakınsa listede kalır: İZBAN'dan birkaç dakika geç varıyor diye düşmesin
    if (S.length && !S.some(vapurMu)) { const v = O.filter(vapurMu).sort((a, b) => M.get(a) - M.get(b))[0]; if (v && v.p >= 0.5 && M.get(v) - M.get(S[0]) <= 38) S.push(v); }
    // Ana seçenek: yüzde 85'i geçenlerin en iyisi. Onun için çok beklemek (ya da çok erken çıkmak) gerekiyorsa, tutma ihtimali yarıdan çok olan en iyi seçenek
    for (const y of O) y.ana = false; if (S.length) { const iyi = S.find(y => y.p >= 0.85), b = S[0]; (iyi && M.get(iyi) - M.get(b) < (simdi === null ? 35 : 20) ? iyi : b.p >= 0.5 ? b : iyi || S.reduce((a, c) => (c.p > a.p ? c : a))).ana = true; }
    const A5 = S.slice(0, 5), an = S.find(y => y.ana), va = S.find(vapurMu); if (va && !A5.includes(va)) A5[4] = va; if (an && !A5.includes(an)) A5[va === A5[4] ? 3 : 4] = an; return A5.sort((a, b) => a.cik - b.cik);
  }
  /** Bugün oraya varan son yolculuğun çıkış saati */
  sonCikis(nereden, nereye, tar) { const R = this.ara(this.gorunum(tar, true, true), new Map([...this.pay(this.erisim(nereye), true)].map(([i, t]) => [i, -(27 * 3600 - t)])), this.pay(this.erisim(nereden), true)); return R.length ? { cik: -R[R.length - 1].t, yol: R[R.length - 1].yol } : null; }
  /* ---------- Belli bir sefere yetişme ---------- */
  /** Bir yerden tek bir durağa yürüyüş (saniye), ne kadar uzak olursa olsun */
  yayan(yer, i) { const ek = (yer.ek || 0) * 60; if (yer.dugum?.includes(i)) return ek; const [x, y] = this.konum(yer), m = Math.hypot(this.a.X[i] - x, this.a.Y[i] - y); return ek + this.yuru(Math.max(0, m - (yer.r || 0)), yer.dugum ? yer.dugum[0] : -1, i) + (yer.dugum ? 30 : 0); }
  /** Duraktan o yöne kalkan bütün seferler, saat sırasıyla: [{p, bin, K | no, kalk, bas, son, ugra}]. kalk: duraktan geçişi (beklenen), bas: ilk duraktan kalkışı. yon: yonAnahtar */
  kalkanlar(dugum, yon, tar) {
    const A = this.a, L = [], gor = new Set();
    for (const i of dugum) for (const [p, bin] of A.gecen(i)) {
      const d = A.desen[p]; if (bin === d.N.length - 1 || yonAnahtar(A, p) !== yon || gor.has(`${p}`)) continue; gor.add(`${p}`);
      if (d.tip === 'oto') for (const K of this.seferler(p, tar)) L.push({ p, bin, K, kalk: K + this.kat(d.k, K, tar) * d.M[bin] * (bin ? 1 : 0), bas: K, son: d.son });
      else if (d.tip === 'tren') A.tren(d, tar).forEach((q, no) => L.push({ p, bin, no, kalk: q.k[bin], bas: q.k[0], son: d.son, ugra: q.ugra }));
    }
    return L.sort((a, b) => a.kalk - b.kalk);
  }
  /**
   * O sefere yetişir mi? yer: kişinin olduğu yer, s: kalkanlar() satırı, simdi: yola çıktığı an (saniye).
   * Dönen: {yuru, kalk, erken, enGec, p, gelme, canli, bekliyor}. erken: on seferin dokuzunda aracın bundan önce geçmediği an; enGec: rahat yetişmek için en geç çıkış; p: şimdi çıkarsa yetişme ihtimali.
   */
  yetis(yer, s, tar, simdi, n = 240) {
    const A = this.a, d = A.desen[s.p], yuru = this.yayan(yer, d.N[s.bin]), D = d.tip === 'oto' ? this.otoDene(s.p, s.K, tar) : null, kapi = 20; let iyi = 0, q = 0;
    const kalk = D ? D.z(s.bin, 0, 0) : s.kalk, erken = D ? Math.max(D.canli ? 0 : s.bin ? 0 : s.K, D.z(s.bin, -1.2816, -0.9)) : s.kalk;
    // Az denemeyle başlanır; sonuç bir renk sınırına yakınsa hepsi yapılır ki listede “ucu ucuna” yazan sefer açılınca “yetişemezsin” olmasın
    let k = 0; for (let N = n; ; N = 240) { for (; k < N; k++) { const hazir = simdi + yuru * (1 + 0.1 * Z[q++ & 8191]), z1 = Z[q++ & 8191], z2 = Z[q++ & 8191]; if (hazir <= (D ? D.z(s.bin, z1, z2) : s.kalk - kapi)) iyi++; } if (k >= 240 || (Math.abs(iyi / k - 0.4) > 0.17 && Math.abs(iyi / k - 0.88) > 0.1)) break; }
    return { yuru, kalk, erken, enGec: erken - PAY - yuru * YK, p: iyi / k, gelme: D ? (D.canli ? 1 : D.r) : 1, canli: D?.canli || null, bekliyor: D?.bekliyor };
  }
  /** Yalnız yürüyerek (saniye); çok uzaksa null */
  yalnizYuru(a, b) { const [x, y] = this.konum(a), [u, v] = this.konum(b), m = Math.max(0, Math.hypot(x - u, y - v) - (a.r || 0) - (b.r || 0)); return m < 1900 ? this.yuru(m) : null; }
}

/* ---------- Ücret ---------- */
const kurus = x => Math.ceil(x * 100 - 1e-6) / 100;
const halkMi = t => { const d = t / 60; return (d >= 300 && d < 420) || (d >= 1140 && d < 1200); };
const tutar = (T, kart, km, yari) => { let t = T.binis[kart]; if (T.km) { const z = T.uzak || 1e9; t += T.km[kart] * Math.max(0, Math.min(km, z) - T.ilk) + (T.km2 ? T.km2[kart] * Math.max(0, km - z) : 0); } return kurus(yari && T.halk ? t / 2 : t); };
/**
 * Yolculuğun ücreti: {toplam, kartta, satir: [...], yaklasik}. kartta: ilk binişte kartta olması gereken en az tutar.
 * Mesafeli hatta binişte son durağa kadar olan ücret bloke edilir, inişte fazlası geri verilir. İZBAN'da en uzak istasyon sayılır.
 */
export function ucretYol(ag, U, Y, kart) {
  let har = 0, kartta = 0, ilk = -1e9, ilkT = null, yaklasik = false; const satir = [];
  for (const b of Y.bacak) {
    const ad = b.tip === 'otobus' ? U.hat[b.hat] || 'A' : b.tip === 'izban' ? 'I' : 'A', T = U.tarife[ad], yari = halkMi(b.kalk), akt = T.aktarma && b.kalk - ilk < AKTARMA; let bloke, od;
    if (b.tip === 'izban') { const km = id => U.izban.find(x => x[0] === id)[2], a = km(ag.kod[b.binN]), z = km(ag.kod[b.inN]), dus = akt ? T.binis[kart] : 0; bloke = kurus(tutar(T, kart, Math.max(a - U.izban[0][2], U.izban[U.izban.length - 1][2] - a), false) - dus); od = kurus(tutar(T, kart, Math.abs(a - z), false) - dus); }
    else if (T.km) { const d = ag.desen[b.p], K = U.km[`${b.hat}-${b.yon}`], u = d.S[d.S.length - 1], kal = i => K?.[i] ?? (u - d.S[i]) / 1000; if (!K) yaklasik = true; bloke = tutar(T, kart, kal(b.bin), yari); od = b.in === d.N.length - 1 ? bloke : tutar(T, kart, kal(b.bin) - kal(b.in), yari); }
    else { bloke = od = akt ? (ilkT === 'E' && ad !== 'E' ? Math.max(0, kurus(tutar(T, kart, 0, yari) - U.tarife.E.binis[kart])) : 0) : tutar(T, kart, 0, yari); if (b.tip === 'otobus' && U.belirsiz?.includes(String(b.hat))) yaklasik = true; }
    satir.push({ tip: b.tip, hat: b.hat, tutar: od, bloke, aktarma: akt, yari: yari && T.halk, iade: !!T.km }); kartta = Math.max(kartta, kurus(har + bloke)); har = kurus(har + od); if (T.aktarma && !akt) { ilk = b.kalk; ilkT = ad; }
  }
  return { toplam: har, kartta, satir, yaklasik };
}
