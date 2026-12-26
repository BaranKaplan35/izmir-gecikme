// Vapurun bugünkü durumu: fırtınada seferler iptal olur, belediyenin servisi hangilerinin kalkmayacağını söyler. İskele başına on dakikada bir sorulur.
import { zaman } from './hesap.js';
import { tarifeGun, TUR } from './ag.js';
const KOK = (window.Telefon?.servis?.() || 'https://openapi.izmir.bel.tr') + '/api/izdeniz/iskelesefersaatleri/', ARA = 600e3, bekle = ms => new Promise(r => setTimeout(r, ms));
const sn = s => { const [h, m] = s.split(':').map(Number), t = h * 60 + m; return (t < 180 ? t + 1440 : t) * 60; };

export class VapurDurum {
  constructor(A, haber) { this.A = A; this.haber = haber; this.son = {}; this.sira = Promise.resolve(); }
  /** İskelenin güncel listesini iste; değişiklik varsa haber verir */
  sor(i) { if (this.A.tur[i] !== TUR.vapur || Date.now() - (this.son[i]?.ist || 0) < ARA) return; this.son[i] = { ...this.son[i], ist: Date.now() }; this.sira = this.sira.then(() => this.oku(i)).then(() => bekle(1300)); }
  async oku(i) {
    const t = Date.now(), z = zaman(t), gun = t - z.dk * 60e3 + 12 * 3600e3, tar = tarifeGun(gun), g = new Date(gun + 3 * 3600e3).getUTCDay(), no = tar === 3 ? 7 : tar === 2 ? 6 : g || 7;
    for (let d = 0; d < 2; d++) try {
      const r = await fetch(KOK + this.A.kod[i] + '/' + no, { cache: 'no-store', signal: AbortSignal.timeout(12000) }); if (r.status === 429) { await bekle(2500); continue; } if (!r.ok) throw new Error(r.status);
      const L = ((await r.json()).seferler || []).filter(s => s.KalkisSaati).map(s => ({ t: sn(s.KalkisSaati), son: (s.VarisYerleri || []).map(v => v.iskeleAdi.trim()), iptal: !!s.IptalMi, neden: (s.IptalAciklama || '').trim() }));
      if (L.length) { const deg = this.A.iptalKoy(i, tar, g === 5, L); this.son[i].t = Date.now(); this.haber(!!deg); } return;
    } catch { await bekle(1500); }
    this.son[i].ist = Date.now() - ARA + 60e3;      // bir dakika sonra yeniden denenir
  }
  /** Listeye ne zaman bakıldı (ms); hiç bakılamadıysa 0 */
  bakildi(i) { const t = this.son[i]?.t || 0; return Date.now() - t < 3600e3 ? t : 0; }
  /** O iskeleden bugün iptal olanlar: [{t, neden, son}] */
  iptaller(i, son = null) { const O = []; for (const d of this.A.desen) if (d.tur === TUR.vapur && d.N[0] === i && d.Tg && (son === null || d.N[1] === son)) for (const q of d.Tg.I) O.push({ ...q, son: d.N[1] }); return O.sort((a, b) => a.t - b.t); }
}
