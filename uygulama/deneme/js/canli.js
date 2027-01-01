// Otobüslerin canlı konumu: belediyenin açık servisinden okunur. Servis saniyede birden sık sorguyu reddettiği için
// sorgular sıraya konur; uygulama arka plandayken hiç sorgu atılmaz.
import { xy, TekYer, garajda } from './hesap.js';
const KOK = (window.Telefon?.servis?.() || 'https://openapi.izmir.bel.tr') + '/api/iztek/', ADRES = KOK + 'hatotobuskonumlari/', DURAK = KOK + 'duragayaklasanotobusler/';
const bekle = ms => new Promise(r => setTimeout(r, ms));
const say = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };

export class Canli {
  constructor(yolBul, haber) {
    this.yolBul = yolBul; this.haber = haber;     // yolBul(hat, yön) -> Yol
    this.oto = new Map();                         // otobüs no -> {id, hat, yon, s, t, iz}
    this.okundu = {};                             // hat -> son başarılı okuma
    this.ham = {};                                // hat -> son cevaptaki bütün otobüsler [no, x, y]; ilk durakta duran da burada
    this.tek = new TekYer();                      // aynı anda birden çok yerde görünen otobüsün gerçek yeri
    this.durak = {};                              // durak no -> {t, L: [{hat, yon, id, kalan, s}]}
    this.hata = 0; this.donuyor = false;
  }
  /** hatlar(): şu an izlenecek hatlar; 'd23746' gibi yazılırsa o durağa yaklaşanlar. ara(): turlar arasındaki süre (ms) */
  baslat(hatlar, ara) {
    this.hatlar = hatlar; this.ara = ara;
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.don(); });
    window.addEventListener('online', () => this.don());
    this.don();
  }
  async don() {
    if (this.donuyor) { this.bir = true; return; }
    this.donuyor = true;
    while (!document.hidden) {
      const L = this.hatlar(); this.bir = false;
      for (const h of L) { await (h[0] === 'd' ? this.durakOku(+h.slice(1)) : this.oku(h)); if (document.hidden || this.bir) break; await bekle(1250); }
      const son = Date.now() + (L.length ? this.ara() : 1000);
      while (Date.now() < son && !this.bir && !document.hidden) await bekle(250);
    }
    this.donuyor = false;
  }
  async oku(hat) {
    for (let d = 0; d < 2; d++) {
      try {
        const r = await fetch(ADRES + hat, { cache: 'no-store', signal: AbortSignal.timeout(12000) });
        if (r.status === 429) { await bekle(2200); continue; }
        if (!r.ok) throw new Error(r.status);
        const j = await r.json(); if (j.HataVarMi) throw new Error('servis');
        this.isle(+hat, j.HatOtobusKonumlari || [], Date.now()); this.hata = 0; this.haber(); return;
      } catch { if (d) break; await bekle(1500); }
    }
    this.hata++; this.haber();
  }
  /** Desenin kalkış yerinde duran otobüs sayısı (öbür yönden gelip dönüşü bekleyen de sayılır); hattın hiç otobüsü görünmüyorsa undefined */
  ilkDurakta(A, p) {
    const d = A.desen[p], H = this.ham[d.hat]; if (!H?.length) return undefined; const bas = (A.basla?.(d.k) || 150), Q = [[A.X[d.N[0]], A.Y[d.N[0]]]]; if (bas > 150) { const y = this.yolBul(d.hat, d.yon); if (y) Q.push(y.nokta(bas)); }
    return new Set(H.filter(([id, X, Y]) => { const o = this.oto.get(id); return Q.some(q => Math.hypot(X - q[0], Y - q[1]) < 250) && !(o && o.yon === d.yon && o.s > bas); }).map(h => h[0])).size;
  }
  isle(hat, ham, t) {
    const G = new Map();
    for (const o of ham) { const e = say(o.KoorX), b = say(o.KoorY); if (e > 37.8 && e < 39.5 && b > 26 && b < 28.7) { if (!G.has(o.OtobusId)) G.set(o.OtobusId, []); G.get(o.OtobusId).push([o.Yon === 1 ? 1 : 2, e, b]); } }
    const H = this.ham[hat] = [];
    for (const [id, K] of G) {
      // Birden çok yerde görünenin gerçek yeri bulunur. Bulunamadıysa otobüs haritaya konmaz ama garaj dışındaki yerleri "ilk durakta bekleyen var mı" sorusunda sayılır.
      const c = this.tek.sec(`${hat}/${id}`, K, (yon, e, b) => { const s = this.yolBul(hat, yon)?.yer(e, b); return s !== null && s !== undefined; }, t);
      if (c < 0) { for (const [, e, b] of K) if (!garajda(e, b)) H.push([id, ...xy(e, b)]); continue; }
      const [yon, e, b] = K[c], on = this.oto.get(id), ayni = on && on.hat === hat && on.yon === yon, s = this.yolBul(hat, yon)?.yer(e, b, ayni ? on.s : null); H.push([id, ...xy(e, b)]);
      if (s === null || s === undefined) continue;
      if (on && on.hat === hat && on.yon === yon && s > on.s - 400) {
        if (s > on.s + 12) { on.s = s; on.t = t; on.iz.push([t, s]); while (on.iz.length > 2 && t - on.iz[0][0] > 420e3) on.iz.shift(); }
        on.son = t;
      } else this.oto.set(id, { id, hat, yon, s, t, son: t, iz: [[t, s]] });
    }
    // Servis bazen bir otobüsü birkaç dakika göstermiyor: altı dakika tahminle sürdürülür, `yok` ne zamandır görünmediğini tutar
    for (const [id, o] of this.oto) if (o.hat === hat) { if (G.has(id)) o.yok = 0; else if (t - o.son > 360e3) this.oto.delete(id); else o.yok = o.yok || t; }
    this.okundu[hat] = t;
  }
  /** Durağa yaklaşan bütün otobüsler, bütün hatlar */
  async durakOku(no) {
    for (let d = 0; d < 2; d++) {
      try {
        const r = await fetch(DURAK + no, { cache: 'no-store', signal: AbortSignal.timeout(12000) }); if (r.status === 429) { await bekle(2200); continue; } if (!r.ok) throw new Error(r.status);
        const j = await r.json(); this.durakIsle(no, Array.isArray(j) ? j : j.DuragaYaklasanOtobusler || j.Otobusler || [], Date.now()); this.hata = 0; this.haber(); return;
      } catch { if (d) break; await bekle(1500); }
    }
    this.hata++; this.haber();
  }
  /** Garajda bekleyenler (hepsi aynı noktada) ve durağı geçmiş olanlar atılır. 22 bin 500'lü numaralar otobüsün içindeki ikinci ve üçüncü cihazdır: aynı araç üç kez sayılmasın diye asıl numarası yakındaysa alınmaz. */
  durakIsle(no, H, t) {
    const L = [], yer = {}, ikincil = id => id >= 22500 && id < 23000; for (const o of H) { const k = `${o.KoorX},${o.KoorY}`; yer[k] = (yer[k] || 0) + (ikincil(o.OtobusId) ? 0 : 1); }
    for (const o of [...H].sort((a, b) => ikincil(a.OtobusId) - ikincil(b.OtobusId))) {
      const e = say(o.KoorX), b = say(o.KoorY), hat = +o.HatNumarasi, id = o.OtobusId; if (!(e > 37.8 && e < 39.5 && b > 26 && b < 28.7) || yer[`${o.KoorX},${o.KoorY}`] > 3) continue;
      let en = null; const y0 = o.HattinYonu === 1 || o.HattinYonu === 2 ? o.HattinYonu : 1;
      for (const yon of [y0, 3 - y0]) { const yol = this.yolBul(hat, yon), k = yol?.durak.find(q => q[0] === no); if (!k) continue; const on = this.oto.get(id), s = yol.yer(e, b, on && on.hat === hat && on.yon === yon ? on.s : null); if (s === null || s > k[2] + 120) continue; en = { yon, s, hedef: k[2] }; break; } if (!en) continue;
      if (ikincil(id) && L.some(q => q.hat === hat && q.yon === en.yon && Math.abs(q.s - en.s) < 2500)) { this.oto.delete(id); continue; }
      L.push({ hat, yon: en.yon, id, kalan: o.KalanDurakSayisi, s: en.s, hedef: en.hedef }); const on = this.oto.get(id);
      if (on && on.hat === hat && on.yon === en.yon && en.s > on.s - 400) { if (en.s > on.s + 12) { on.s = en.s; on.t = t; on.iz.push([t, en.s]); } on.son = t; on.yok = 0; } else this.oto.set(id, { id, hat, yon: en.yon, s: en.s, t, son: t, iz: [[t, en.s]] });
    }
    this.durak[no] = { t, L };
  }
  /** Servis bazı saatlerde 17 geçe başlayıp beş ile yedi dakika hiç cevap vermiyor (24 Aralık akşamı ve 25 Aralık sabahı kayıtlarında her saat). O sırada son bilinen yerler geçerli sayılır, süre modelle ilerletilir. */
  get kesik() { return this.hata > 1; }
  gecerli(son, ms, t = Date.now()) { return t - son < (this.kesik ? 540e3 : ms); }
  hattaki(hat, yon) { return [...this.oto.values()].filter(o => o.hat === hat && (!yon || o.yon === yon)); }
}
