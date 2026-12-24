// Otobüslerin canlı konumu: belediyenin açık servisinden okunur. Servis saniyede birden sık sorguyu reddettiği için
// sorgular sıraya konur; uygulama arka plandayken hiç sorgu atılmaz.
const ADRES = 'https://openapi.izmir.bel.tr/api/iztek/hatotobuskonumlari/';
const bekle = ms => new Promise(r => setTimeout(r, ms));
const say = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };

export class Canli {
  constructor(yollar, haber) {
    this.yollar = yollar; this.haber = haber;     // yollar: {'748-1': Yol}
    this.oto = new Map();                         // otobüs no -> {id, hat, yon, s, t, iz}
    this.okundu = {};                             // hat -> son başarılı okuma
    this.hata = 0; this.donuyor = false;
  }
  /** hatlar(): şu an izlenecek hatlar, ara(): turlar arasındaki süre (ms) */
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
      for (const h of L) { await this.oku(h); if (document.hidden || this.bir) break; await bekle(1250); }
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
  isle(hat, ham, t) {
    const G = new Map();
    for (const o of ham) { const e = say(o.KoorX), b = say(o.KoorY); if (e > 37.8 && e < 39.5 && b > 26 && b < 28.7) { if (!G.has(o.OtobusId)) G.set(o.OtobusId, []); G.get(o.OtobusId).push([o.Yon === 1 ? 1 : 2, e, b]); } }
    for (const [id, K] of G) {
      const on = this.oto.get(id); let en = null;
      for (const [yon, e, b] of K) {
        const yol = this.yollar[`${hat}-${yon}`], ayni = on && on.hat === hat && on.yon === yon, s = yol?.yer(e, b, ayni ? on.s : null); if (s === null || s === undefined) continue;
        const u = ayni ? Math.abs(s - on.s) : 1e6; if (!en || u < en.u) en = { yon, s, u };
      }
      if (!en || (K.length > 1 && en.u > 4000)) continue;      // aynı otobüs birden çok yerde: tutarlı olanı yoksa gösterme
      const { yon, s } = en;
      if (on && on.hat === hat && on.yon === yon && s > on.s - 400) {
        if (s > on.s + 12) { on.s = s; on.t = t; on.iz.push([t, s]); while (on.iz.length > 2 && t - on.iz[0][0] > 420e3) on.iz.shift(); }
        on.son = t;
      } else this.oto.set(id, { id, hat, yon, s, t, son: t, iz: [[t, s]] });
    }
    // Servis bazen bir otobüsü birkaç dakika göstermiyor: altı dakika tahminle sürdürülür, `yok` ne zamandır görünmediğini tutar
    for (const [id, o] of this.oto) if (o.hat === hat) { if (G.has(id)) o.yok = 0; else if (t - o.son > 360e3) this.oto.delete(id); else o.yok = o.yok || t; }
    this.okundu[hat] = t;
  }
  hattaki(hat, yon) { return [...this.oto.values()].filter(o => o.hat === hat && (!yon || o.yon === yon)); }
}
