// Hafif harita: zemin bir kez çizilip saklanır, üstünde yalnızca otobüsler ve trenler yenilenir.
import { xy, yoldakiTrenler, trenGun } from './hesap.js';
import { koyuMu } from './gorunum.js';
const cz = p => { const o = new Float32Array(p.length); for (let i = 0; i < p.length; i += 2) { const q = xy(p[i] / 1e5, p[i + 1] / 1e5); o[i] = q[0]; o[i + 1] = q[1]; } return o; };
const RENK = {
  acik: { kara: '#ebe9da', deniz: '#97d9de', yol: '#fffefa', yol2: '#fffdf4', ray: '#8fa9a8', izban: '#614c93', metro: '#ae422d', tramvay: '#4b6b1e', vapur: '#006e77', hat: '#7fa9bf', sec: '#136894', yazi: '#516a70', hale: '#ebe9da', cer: '#fffefa', oto: '#136894', otoYazi: '#ffffff', uc: '#ffb64b', yuru: '#0b323d' },
  koyu: { kara: '#12303a', deniz: '#0a212b', yol: '#264a55', yol2: '#1f404a', ray: '#4d6f76', izban: '#b9a8f2', metro: '#ffa48c', tramvay: '#b4d68f', vapur: '#6fd3c8', hat: '#3f6f88', sec: '#8ccbef', yazi: '#a0babc', hale: '#12303a', cer: '#12303a', oto: '#8ccbef', otoYazi: '#08242f', uc: '#ffb64b', yuru: '#eaf3f0' },
};
export class Harita {
  constructor(kutu, zemin, il, veri, yolBul, dokun) {
    Object.assign(this, { kutu, veri, yolBul, dokun, oto: [], sec: null, hatlar: [], plan: null });
    this.a = kutu.appendChild(document.createElement('canvas')); this.b = kutu.appendChild(document.createElement('canvas'));
    this.z = {}; for (const k of ['deniz', 'ada', 'su', 'nehir', 'yol1', 'yol2', 'yol3', 'izban']) this.z[k] = zemin[k].map(cz);
    this.yer = zemin.yer.map(([ad, e, b, d]) => [ad, ...xy(e / 1e5, b / 1e5), d]);
    // Ayrıntılı zemin Menemen ile Bornova arasını kapsar; onun dışında bütün ilin kaba zemini çizilir
    const [gu, ba, ku, doo] = zemin.kutu; this.kutuM = [...xy(gu, ba), ...xy(ku, doo)]; this.il = null;
    if (il) { this.il = {}; for (const k of ['deniz', 'ada', 'yol1', 'yol2', 'ray']) this.il[k] = il[k].map(cz); this.il.yer = il.yer.map(([ad, e, b, d]) => [ad, ...xy(e / 1e5, b / 1e5), d]); }
    this.ist = veri.izban.ist.map(([id, ad, e, b]) => [id, ad, ...xy(e / 1e5, b / 1e5)]);
    // Her ray parçasının uzunluk tablosu: treni üstünde yürütmek için
    this.rayC = this.z.izban.map(p => { const c = [0]; for (let i = 2; i < p.length; i += 2) c.push(c.at(-1) + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1])); return c; });
    this.cx = 0; this.cy = -5500; this.k = 0.022; this.parmak = new Map();
    new ResizeObserver(() => this.boyut()).observe(kutu); this.dinle(); this.boyut();
  }
  boyut() {
    const w = this.kutu.clientWidth, h = this.kutu.clientHeight; if (!w || !h) return; this.w = w; this.h = h; this.o = Math.min(2.5, devicePixelRatio || 1);
    for (const c of [this.a, this.b]) { c.width = Math.round(w * this.o); c.height = Math.round(h * this.o); }
    this.ciz();
  }
  /** iskele: [[ad, x, y]], yol: [[x, y, x, y, ...]] iskeleler arası, yolda(): [[x, y, açı]] tarifeye göre şu an denizde olan vapurlar */
  vapurKoy(v) { this.vapur = v; this.ciz(); }
  X(x) { return (x - this.cx) * this.k + this.w / 2; } Y(y) { return this.h / 2 - (y - this.cy) * this.k; }
  /** Verilen noktaları ekrana sığdırır; pay: [üst, yan, alt] piksel */
  sigdir(N, pay = [70, 40, 150]) {
    let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, y] of N) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); }
    this.k = Math.min(0.5, (this.w - 2 * pay[1]) / Math.max(400, b - a), (this.h - pay[0] - pay[2]) / Math.max(400, d - c)); this.cx = (a + b) / 2; this.cy = (c + d) / 2 + (pay[0] - pay[2]) / 2 / this.k; this.ciz();
  }
  yolYap(c, p, kapa) { for (let i = 0; i < p.length; i += 2) { const x = this.X(p[i]), y = this.Y(p[i + 1]); i ? c.lineTo(x, y) : c.moveTo(x, y); } if (kapa) c.closePath(); }
  ciz() {
    if (!this.w) return; cancelAnimationFrame(this.is); this.is = requestAnimationFrame(() => { this.zemin(); this.ust(); });
  }
  zemin() {
    const c = this.a.getContext('2d'), r = RENK[koyuMu() ? 'koyu' : 'acik'], k = this.k, cizgi = (L, renk, en) => { c.strokeStyle = renk; c.lineWidth = en; c.beginPath(); for (const p of L) this.yolYap(c, p); c.stroke(); };
    c.setTransform(this.o, 0, 0, this.o, 0, 0); c.lineJoin = c.lineCap = 'round'; c.fillStyle = r.kara; c.fillRect(0, 0, this.w, this.h);
    const dol = (L, renk) => { c.fillStyle = renk; c.beginPath(); for (const p of L) this.yolYap(c, p, true); c.fill('evenodd'); }, [mx0, my0, mx1, my1] = this.kutuM, kx = this.X(mx0), ky = this.Y(my1), kg = this.X(mx1) - kx, kh = this.Y(my0) - ky, tum = kx <= 0 && ky <= 0 && kx + kg >= this.w && ky + kh >= this.h;
    if (this.il && !tum) {
      c.save(); c.beginPath(); c.rect(0, 0, this.w, this.h); c.rect(kx, ky, kg, kh); c.clip('evenodd'); const i = this.il;
      dol(i.deniz, r.deniz); dol(i.ada, r.kara); cizgi(i.yol2, r.yol2, Math.min(5, 1 + 24 * k)); cizgi(i.yol1, r.yol, Math.min(8, 1.6 + 34 * k)); c.restore();
    }
    c.save(); if (this.il) { c.beginPath(); c.rect(kx, ky, kg, kh); c.clip(); }
    dol(this.z.deniz, r.deniz); dol(this.z.ada, r.kara); dol(this.z.su, r.deniz); cizgi(this.z.nehir, r.deniz, Math.max(1.6, 90 * k));
    if (k > 0.03) cizgi(this.z.yol3, r.yol2, Math.min(5, 1 + 18 * k)); cizgi(this.z.yol2, r.yol2, Math.min(7, 1.2 + 24 * k)); cizgi(this.z.yol1, r.yol, Math.min(10, 2 + 34 * k)); c.restore();
    // Hatlar
    for (const y of this.hatlar) if (y !== this.sec) this.hatCiz(c, y, r.hat, 2.4);
    if (this.sec) this.hatCiz(c, this.sec, r.sec, 4);
    // Vapur: kesik çizgi, İZBAN'dan ince
    if (this.vapur && k > 0.012) { c.setLineDash([6, 6]); c.globalAlpha = this.plan ? 0.35 : 0.8; cizgi(this.vapur.yol, r.vapur, 1.8); c.setLineDash([]); c.globalAlpha = 1; }
    // İZBAN
    cizgi(this.z.izban, r.hale, 5.5); cizgi(this.z.izban, r.izban, 3); if (this.plan) this.planCiz(c, r);
    c.font = '700 13px DM, sans-serif'; c.textBaseline = 'middle'; const dolu = this.planYazi = [];
    const yaz = (t, x, y, renk, hiza = 'left') => { const g = c.measureText(t).width; let x0 = hiza === 'center' ? x - g / 2 : x; if (hiza !== 'center' && x0 + g > this.w - 4) x0 = x - g - 24; if (x0 < -g || x0 > this.w || y < 0 || y > this.h || dolu.some(d => x0 < d[2] && x0 + g > d[0] && y - 8 < d[3] && y + 8 > d[1])) return; dolu.push([x0 - 5, y - 9, x0 + g + 5, y + 9]); c.textAlign = 'left'; c.lineWidth = 4; c.strokeStyle = r.hale; c.strokeText(t, x0, y); c.fillStyle = renk; c.fillText(t, x0, y); };
    if (this.plan) { c.font = '700 15px DM, sans-serif'; for (const [x, y, ad, t] of this.plan.nok) { if (t === 'inis') continue; yaz(ad, this.X(x) + 12, this.Y(y) - (t === 'uc' ? 0 : 13), r.sec); } c.font = '700 13px DM, sans-serif'; }
    for (const [, ad, x, y] of this.ist) { const X = this.X(x), Y = this.Y(y); if (X < -20 || X > this.w + 20 || Y < -20 || Y > this.h + 20) continue; c.beginPath(); c.arc(X, Y, 4.2, 0, 7); c.fillStyle = r.kara; c.fill(); c.lineWidth = 2.4; c.strokeStyle = r.izban; c.stroke(); if (k > 0.026) yaz(ad, X + 9, Y, r.izban); }
    if (this.vapur && k > 0.012) for (const [ad, x, y] of this.vapur.iskele) { const X = this.X(x), Y = this.Y(y); if (X < -20 || X > this.w + 20 || Y < -20 || Y > this.h + 20) continue; c.beginPath(); c.rect(X - 4.5, Y - 4.5, 9, 9); c.fillStyle = r.kara; c.fill(); c.lineWidth = 2.4; c.strokeStyle = r.vapur; c.stroke(); if (k > 0.02) yaz(ad, X + 10, Y, r.vapur); }
    c.font = '400 14px DM, sans-serif'; for (const [ad, x, y, d] of this.yer) if (d === 1 || k > (d === 2 ? 0.024 : 0.045)) yaz(ad, this.X(x), this.Y(y), r.yazi, 'center'); if (this.il) for (const [ad, x, y, d] of this.il.yer) if (!(x > mx0 && x < mx1 && y > my0 && y < my1) && (d === 1 || k > 0.012)) yaz(ad, this.X(x), this.Y(y), r.yazi, 'center');
    if (this.sec && k > 0.06) { const y = this.sec; c.font = '400 12.5px DM, sans-serif'; for (const d of y.durak) { const [px, py] = y.nokta(d[2]); c.beginPath(); c.arc(this.X(px), this.Y(py), 3, 0, 7); c.fillStyle = r.kara; c.fill(); c.lineWidth = 1.6; c.strokeStyle = r.sec; c.stroke(); if (k > 0.1 && !this.plan?.nok.some(q => q[2] === d[1])) yaz(d[1], this.X(px) + 8, this.Y(py), r.yazi); } }
  }
  hatCiz(c, y, renk, en) { c.strokeStyle = renk; c.lineWidth = en; c.beginPath(); y.P.forEach((p, i) => (i ? c.lineTo(this.X(p[0]), this.Y(p[1])) : c.moveTo(this.X(p[0]), this.Y(p[1])))); c.stroke(); }
  /* ---- Yolculuk ---- */
  planKoy(p) { this.plan = p; this.ciz(); }
  planNokta() { return this.plan ? this.plan.par.flatMap(q => (q.dis ? [] : q.P)) : []; }
  /** İki İZBAN istasyonu arasındaki ray izi */
  rayYolu(a, b) { const i = this.ist.findIndex(x => x[0] === a), j = this.ist.findIndex(x => x[0] === b), o = []; for (let q = Math.min(i, j); q < Math.max(i, j); q++) { const p = this.z.izban[q]; for (let k = 0; k < p.length; k += 2) o.push([p[k], p[k + 1]]); } return i < j ? o : o.reverse(); }
  planCiz(c, r) {
    const yol = (P, renk, en, tire = []) => { c.strokeStyle = renk; c.lineWidth = en; c.setLineDash(tire); c.beginPath(); P.forEach((p, i) => (i ? c.lineTo(this.X(p[0]), this.Y(p[1])) : c.moveTo(this.X(p[0]), this.Y(p[1])))); c.stroke(); c.setLineDash([]); };
    for (const q of this.plan.par) if (q.tip !== 'yuru') yol(q.P, r.hale, 11); for (const q of this.plan.par) q.tip === 'yuru' ? yol(q.P, r.yuru, 4.5, [0.1, 8]) : q.tip === 'vapur' ? yol(q.P, r.vapur, 4.5, [10, 7]) : yol(q.P, q.tip === 'otobus' ? r.sec : r[q.tip] || r.izban, 6.5);
    for (const [x, y, , t] of this.plan.nok) { const X = this.X(x), Y = this.Y(y), b = t === 'uc' ? 8 : 5.5; c.beginPath(); c.arc(X, Y, b, 0, 7); c.fillStyle = t === 'uc' ? r.uc : r.kara; c.fill(); c.lineWidth = 3; c.strokeStyle = r.yuru; c.stroke(); }
  }
  trenYeri({ a, b, u }) {
    const i = Math.min(a, b), p = this.z.izban[i], C = this.rayC[i]; if (!p) return null; const v = a < b ? u : 1 - u, s = v * C.at(-1); let j = 1; while (j < C.length - 1 && C[j] < s) j++;
    const w = (s - C[j - 1]) / (C[j] - C[j - 1] || 1), dx = p[2 * j] - p[2 * j - 2], dy = p[2 * j + 1] - p[2 * j - 1]; return [p[2 * j - 2] + dx * w, p[2 * j - 1] + dy * w, Math.atan2(dy, dx)];
  }
  /** oto: [{id, hat, yon, s, sec}] ; dk: şu anki dakika; sec: seçili yol, hatlar: soluk çizilecek yollar */
  guncelle(oto, dk, sec, hatlar = [], tar = 1) { this.oto = oto; this.dk = dk; this.tar = tar; if (sec !== this.sec || hatlar.length !== this.hatlar.length || hatlar.some((h, i) => h !== this.hatlar[i])) { this.sec = sec; this.hatlar = hatlar; this.ciz(); } else this.ust(); }
  ust() {
    const c = this.b.getContext('2d'), r = RENK[koyuMu() ? 'koyu' : 'acik']; c.setTransform(this.o, 0, 0, this.o, 0, 0); c.clearRect(0, 0, this.w, this.h); this.yerler = [];
    const kap = (x, y, g, h, q) => { c.beginPath(); if (c.roundRect) c.roundRect(x - g / 2, y - h / 2, g, h, q); else c.rect(x - g / 2, y - h / 2, g, h); };
    // Uzaktan bakınca trenler üst üste biner: küçülür, yolculuk çiziliyken hiç görünmez
    const bt = Math.max(0.4, Math.min(1, this.k / 0.022)); if (this.dk !== undefined && !(this.plan && this.k < 0.02)) for (const t of yoldakiTrenler(trenGun(this.veri.izban, this.tar), this.dk)) { const q = this.trenYeri(t); if (!q) continue; const x = this.X(q[0]), y = this.Y(q[1]); if (x < -20 || x > this.w + 20 || y < -20 || y > this.h + 20) continue; c.save(); c.translate(x, y); c.rotate(-q[2]); c.scale(bt, bt); kap(0, 0, 27, 11, 4); c.lineWidth = 3; c.strokeStyle = r.kara; c.stroke(); c.fillStyle = r.izban; c.fill(); c.fillStyle = r.kara; for (const i of [-8, 0, 8]) c.fillRect(i - 2, -2, 4, 4); c.restore(); }
    // Vapurlar: burnu sivri küçük gövde
    if (this.vapur && this.k > 0.016 && !(this.plan && this.k < 0.03)) for (const [px, py, ac] of this.vapur.yolda()) { const x = this.X(px), y = this.Y(py); if (x < -20 || x > this.w + 20 || y < -20 || y > this.h + 20) continue; c.save(); c.translate(x, y); c.rotate(-ac); c.scale(bt, bt); c.beginPath(); c.moveTo(13, 0); c.lineTo(5, -5.5); c.lineTo(-10, -5.5); c.lineTo(-10, 5.5); c.lineTo(5, 5.5); c.closePath(); c.lineWidth = 3; c.lineJoin = 'round'; c.strokeStyle = r.kara; c.stroke(); c.fillStyle = r.vapur; c.fill(); c.fillStyle = r.kara; c.fillRect(-6, -2, 8, 4); c.restore(); }
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const o of [...this.oto].sort((a, b) => (a.sec ? 1 : 0) - (b.sec ? 1 : 0))) {
      const yol = this.yolBul(o.hat, o.yon); if (!yol) continue; const [px, py, ac] = yol.nokta(o.s), x = this.X(px), y = this.Y(py); if (x < -30 || x > this.w + 30 || y < -30 || y > this.h + 30) continue;
      const b = o.sec ? 1.25 : 1, kx = Math.abs(Math.cos(ac)), ky = Math.abs(Math.sin(ac)), k0 = Math.min(kx > 0.01 ? 16 * b / kx : 99, ky > 0.01 ? 9.5 * b / ky : 99) - 2; c.save(); c.translate(x, y); c.rotate(-ac); c.beginPath(); c.moveTo(k0 + 9 * b, 0); c.lineTo(k0, -6.5 * b); c.lineTo(k0, 6.5 * b); c.closePath(); c.lineWidth = 2.5; c.strokeStyle = r.hale; c.stroke(); c.fillStyle = o.sec ? r.uc : r.oto; c.fill(); c.restore();
      kap(x, y, 33 * b, 20 * b, 7 * b); c.fillStyle = r.oto; c.fill(); c.lineWidth = o.sec ? 3 : 1.5; c.strokeStyle = o.sec ? r.uc : r.cer; c.stroke();
      c.fillStyle = r.otoYazi; c.font = `700 ${13.5 * b}px DM, sans-serif`; c.fillText(o.hat, x, y + 1); this.yerler.push([x, y, o.id]);
    }
  }
  dinle() {
    const e = this.b, P = this.parmak; let bas = null; e.style.touchAction = 'none';
    const yer = q => { const r = e.getBoundingClientRect(); return [q.clientX - r.left, q.clientY - r.top]; };
    const yakinlas = (f, x, y) => { const k = Math.max(0.0035, Math.min(0.6, this.k * f)), g = 1 / this.k - 1 / k; this.cx += (x - this.w / 2) * g; this.cy -= (y - this.h / 2) * g; this.k = k; this.ciz(); };
    e.addEventListener('pointerdown', q => { e.setPointerCapture(q.pointerId); P.set(q.pointerId, yer(q)); bas = P.size === 1 ? [...yer(q), Date.now()] : null; });
    e.addEventListener('pointermove', q => {
      if (!P.has(q.pointerId)) return; const eski = P.get(q.pointerId), y = yer(q);
      if (P.size === 1) { this.cx -= (y[0] - eski[0]) / this.k; this.cy += (y[1] - eski[1]) / this.k; this.ciz(); }
      else { const [o] = [...P].filter(([i]) => i !== q.pointerId).map(([, v]) => v), d0 = Math.hypot(eski[0] - o[0], eski[1] - o[1]), d1 = Math.hypot(y[0] - o[0], y[1] - o[1]); this.cx -= (y[0] - eski[0]) / 2 / this.k; this.cy += (y[1] - eski[1]) / 2 / this.k; if (d0 > 5) yakinlas(d1 / d0, (y[0] + o[0]) / 2, (y[1] + o[1]) / 2); }
      P.set(q.pointerId, y); if (bas && Math.hypot(y[0] - bas[0], y[1] - bas[1]) > 9) bas = null;
    });
    const bit = q => { P.delete(q.pointerId); if (bas && Date.now() - bas[2] < 500) { const en = (this.yerler || []).map(v => [Math.hypot(v[0] - bas[0], v[1] - bas[1]), v[2]]).sort((a, b) => a[0] - b[0])[0]; this.dokun(en && en[0] < 34 ? en[1] : null); } bas = null; };
    e.addEventListener('pointerup', bit); e.addEventListener('pointercancel', q => { P.delete(q.pointerId); bas = null; });
    e.addEventListener('wheel', q => { q.preventDefault(); const [x, y] = yer(q); yakinlas(Math.exp(-q.deltaY * 0.0016), x, y); }, { passive: false });
    this.yakinlas = f => yakinlas(f, this.w / 2, this.h / 2);
  }
}
