// İzmir'deki yerler: hastane, üniversite, okul, AVM, kurum, müze, plaj, mahalle... (OpenStreetMap, ODbL). Durak adını bilmeyen de gideceği yerin adını yazabilsin diye.
// Arama ve "buraya ne gelir" hesabı arayüzden bağımsızdır, Node ile de çalışır (test/yer.mjs).
import { xy } from './hesap.js';
import { sade, TUR } from './ag.js';

export class Yerler {
  constructor(j, A) {
    this.j = j; this.A = A; this.n = j.ad.length; const ilce = A.ham.ilce.ad.map(sade), tur = j.tur.map(([a]) => sade(a));
    // Aranan yazı: önce ad, sonra "|" ve yan bilgiler (tür, ilçe, halk arasındaki adlar). Yan bilgide bulunan söz biraz geride kalır.
    this.metin = j.ad.map((a, i) => ` ${sade(a)} | ${tur[j.t[i]]} ${ilce[j.il[i]] || ''} ${j.ek[i] ? sade(j.ek[i]) : ''}`); this.x = new Float32Array(this.n); this.y = new Float32Array(this.n); this.rayAd = new Set(A.ad.filter((_, i) => A.tur[i]).map(a => sade(a).replace(/ (iskele|gar|kara|deniz)\b.*$/, '')));
    for (let i = 0; i < this.n; i++) { const [x, y] = xy(j.e[i] / 1e4, j.b[i] / 1e4); this.x[i] = x; this.y[i] = y; }
  }
  /** Yazılan her söz, adın ya da yan bilgilerin bir sözünün başıyla tutmalı. Dönen: [{puan, i}], küçük puan önde; ölçek Ag.ara ile aynı */
  ara(yazi, en = 14, merkez = null) {
    const q = sade(yazi).replace(/\bhastahane/g, 'hastane').replace(/\buniv\b/g, 'uni'); if (!q || /^\d+$/.test(q)) return []; const P = q.split(' ').filter(p => p !== 've'), O = [], w = this.j.w; if (!P.length) return [];
    for (let i = 0; i < this.n; i++) {
      const m = this.metin[i], ayr = m.indexOf('|'), tam = ayr === q.length + 2 || (ayr === q.length + 8 && m.startsWith(' izmir ')); let puan = 0, adda = 0;
      for (const p of P) { const y = m.indexOf(' ' + p); if (y < 0) { puan = -1; break; } puan += y === 0 ? 0 : y < ayr ? 0.6 : 1.1; if (y < ayr) adda++; const s = m[y + 1 + p.length]; if (s !== ' ') puan += 0.4; }
      if (puan < 0) continue; if (!adda) puan += P.length > 1 ? 0.6 : 1.6; else if (tam) puan -= P.length > 1 ? 2.5 : w[i] >= 70 ? 1.2 : 0.5;      // adın hiçbir sözü tutmadı / ad tam olarak yazıldı: iki sözlü bir adı tam yazan (“Karşıyaka Çarşı”) onu arıyor
      if (adda && ayr === q.length + 2 && this.rayAd.has(q) && /^(Semt|İlçe merkezi)$/.test(this.tur(i)[0])) puan -= 1.6;      // istasyonu da olan semt: “Alsancak” yazan çoğu zaman semti söylüyor, İZBAN’a da vapura da bakılsın
      const buyuk = w[i] >= 70 || (P.length > 1 && tam), u = merkez ? Math.hypot(this.x[i] - merkez[0], this.y[i] - merkez[1]) : 0;
      O.push([puan + (55 - w[i]) / 18 + ayr / 160 + (merkez ? Math.min(buyuk ? 1.2 : 2.5, u / (buyuk ? 20000 : 9000)) : 0), i]);
    }
    return O.sort((a, b) => a[0] - b[0]).slice(0, en).map(([puan, i]) => ({ puan, i }));
  }
  /** Kapanmış ya da taşınmış bir yer mi aranıyor? Öyleyse kişiye söylenecek cümle */
  uyari(yazi) { const P = sade(yazi).split(' '); return this.j.not?.find(n => n.soz.every(s => P.some(p => p.startsWith(s))))?.yazi || ''; }
  tur(i) { return this.j.tur[this.j.t[i]]; }
  ilce(i) { return this.A.ham.ilce.ad[this.j.il[i]] || ''; }
  /** Yolculukta kullanılacak ve telefonda saklanacak hâli */
  yer(i) { const j = this.j; return { ad: j.kisa[i] || j.ad[i], tam: j.ad[i], tur: 'konum', e: j.e[i] / 1e4, b: j.b[i] / 1e4, r: j.r[i] * 10, cins: this.tur(i)[0] }; }
}

/** Duraklar ve yerler tek listede, en uygunu başta: [{puan, y}] durak (Ag.ara'nın satırı) ya da [{puan, i}] yer */
export function hepsi(A, Y, q, en = 24, merkez = null) { return [...A.ara(q, en, merkez).yer.map(y => ({ puan: y.puan, y })), ...(Y ? Y.ara(q, en, merkez) : [])].sort((a, b) => a.puan - b.puan).slice(0, en); }

/** İki sözün arasındaki harf farkı (ekleme, silme, değişme, yan yana iki harfin yer değiştirmesi) */
function fark(a, b) {
  let o2 = [], o = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const s = [i]; for (let j = 1; j <= b.length; j++) { s[j] = Math.min(o[j] + 1, s[j - 1] + 1, o[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) s[j] = Math.min(s[j], o2[j - 2] + 1); } o2 = o; o = s; }
  return o[b.length];
}
/** Tek başına bir yeri anlatmayan sözler: aranan asıl söz bulunamadıysa bunlarla kalan sonuçlar işe yaramaz */
const GENEL = /^(devlet|egitim|arastirma|hastane\w*|poliklini\w*|merkez\w*|mudurlu\w*|ilce|okulu?|ilkokul\w*|ortaokul\w*|lise\w*|anadolu|mesleki|teknik|universite\w*|fakulte\w*|park\w*|cami\w*|sokak|sokagi|cadde\w*|mahalle\w*|mah|avm|magaza\w*|market|kurs\w*|yurdu?|bina\w*|hizmet|semt|saglik|aile|spor|salonu?|kultur|sanayi|sitesi)$/;
/** Hiç sonuç çıkmayınca: yazım yanlışını en yakın sözle düzeltir, olmazsa sözlerden birini bırakır. Dönen: {q, R, atilan} ya da null */
export function benzer(A, Y, yazi, en, merkez) {
  if (!Y) return null; if (!Y.soz) { Y.soz = new Map(); for (const ad of [...A.ad, ...Y.j.ad]) for (const w of ad.split(/[\s\-/.,()]+/)) { const s = sade(w); if (s.length > 2 && !s.includes(' ')) { const e = Y.soz.get(s); if (e) e[1]++; else Y.soz.set(s, [w.toLocaleLowerCase('tr'), 1]); } } }
  const P = yazi.trim().split(/\s+/), S = P.map(sade), var_ = s => { for (const k of Y.soz.keys()) if (k.startsWith(s)) return true; return false; }, D = P.map((p, i) => {
    const s = S[i]; if (s.length < 4 || /\d/.test(s) || var_(s)) return p; let en_ = null, u = s.length > 7 ? 2 : 1;
    for (const [k, [ad, n]] of Y.soz) { if (Math.abs(k.length - s.length) > 9 || k.length < s.length - u) continue; const f = Math.min(fark(s, k.slice(0, s.length)), fark(s, k.slice(0, s.length + 1)), fark(s, k)); if (f <= u && (!en_ || f < en_[0] || (f === en_[0] && (k[0] === s[0]) - (en_[3][0] === s[0]) + (n > en_[1] ? 0.5 : 0) > 0))) en_ = [f, n, ad, k]; } return en_ ? en_[2] : p;
  });
  const dene = q => { const R = q ? hepsi(A, Y, q, en, merkez) : []; return R.length ? { q, R } : null; }, d = D.join(' '); if (d !== P.join(' ')) { const r = dene(d); if (r) return r; }
  return D.length > 1 ? D.map((w, i) => { const K = D.filter((_, j) => j !== i), r = K.every(q => GENEL.test(sade(q))) ? null : dene(K.join(' ')); return r && { ...r, atilan: w }; }).filter(Boolean).sort((a, b) => a.R[0].puan - b.R[0].puan)[0] || null : null;
}

/** Bir yerin çevresinden geçenler. ray: her raylı hattın ve vapurun en yakın istasyonu; durak: birbirine yeni hat ekleyen otobüs durakları, yakından uzağa.
 *  y: {e, b, r}; enDk: en çok kaç dakika yürünür */
export function gelenler(A, P, y, enDk = 12) {
  const [x, z] = xy(y.e, y.b), R = y.r || 0, dk = (m, i) => P.yuru(Math.max(0, m - R), -1, i) / 60, L = A.cevre(x, z, enDk * 60 * P.hiz / 1.3 + R).sort((a, b) => a[1] - b[1]), ray = new Map(), D = [];
  for (const [i, m] of L) {
    if (A.tur[i]) { for (const ad of A.gecenRay([i])) if (!ray.has(ad)) ray.set(ad, { ad, i, dk: dk(m, i), tur: A.tur[i] }); continue; }
    const e = D.find(q => q.ad === A.ad[i] && Math.hypot(A.X[q.dugum[0]] - A.X[i], A.Y[q.dugum[0]] - A.Y[i]) < 400); if (e) e.dugum.push(i); else D.push({ ad: A.ad[i], dugum: [i], dk: dk(m, i) });
  }
  const gor = new Set(), durak = []; for (const d of D) { d.hat = A.gecenHat(d.dugum); if (d.hat.some(h => !gor.has(h))) { d.hat.forEach(h => gor.add(h)); durak.push(d); } }
  // Çok durak varsa en çok yeni hat getirenler kalır, sıra yine yakınlığa göre
  if (durak.length > 6) { const g2 = new Set(), kalan = [...durak], sec = []; while (sec.length < 6 && kalan.length) { kalan.sort((a, b) => b.hat.filter(h => !g2.has(h)).length - a.hat.filter(h => !g2.has(h)).length || a.dk - b.dk); const d = kalan.shift(); if (!d.hat.some(h => !g2.has(h))) break; d.hat.forEach(h => g2.add(h)); sec.push(d); } sec.sort((a, b) => a.dk - b.dk); durak.length = 0; durak.push(...sec); }
  { const g = new Set(); for (const d of durak) { d.yeni = d.hat.filter(h => !g.has(h)); d.yeni.forEach(h => g.add(h)); } }      // daha yakındaki durakta yazılan hat bir daha yazılmaz
  return { ray: [...ray.values()].sort((a, b) => a.dk - b.dk), durak: durak.filter(d => d.yeni.length) };
}
/** Yerin en yakınındaki istasyon ya da durak: aramadaki alt yazı için */
export function enYakin(A, P, y) {
  const [x, z] = xy(y.e, y.b), R = y.r || 0, L = A.cevre(x, z, 700 + R).sort((a, b) => a[1] - b[1]), r = L.find(([i]) => A.tur[i] && A.tur[i] !== TUR.vapur), d = L.find(([i]) => !A.tur[i]), s = r && (!d || r[1] - d[1] < 350) ? r : d || A.cevre(x, z, 2600 + R).sort((a, b) => a[1] - b[1])[0];
  return s ? { i: s[0], dk: P.yuru(Math.max(0, s[1] - R), -1, s[0]) / 60 } : null;
}
