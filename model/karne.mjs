// Karne: önceden dondurulmuş model, sonradan gelen gerçek seferlerde ne kadar tuttu?
// Hesap uygulamanın kendi koduyla yapılır (uygulama/js), ayrı bir kopyası yoktur. Gerçekler model/cikar.py'nin yazdığı seferlerdir.
//   node model/karne.mjs <seferler.json> <model.json> <başlangıç, saniye> <bitiş, saniye>
// 1. sure     : otobüs yoldayken söylenen varış ile gerçek varış arasındaki fark, iki basit yöntemle yan yana
// 2. aktarma  : gerçek otobüsün gerçek varışı, tarifedeki gerçek İZBAN treniyle karşılaştırılır: "yüzde 85" denenlerin kaçı yetişti?
// 3. yolcu    : "Şimdi çık" uyarısını dinleyen yolcu durakta kaç dakika bekledi, otobüsü kaç kez kaçırdı? Yalnızca tarifeye bakan yolcuyla yan yana
import fs from 'node:fs';
globalThis.window ??= globalThis;
const KOK = new URL('../', import.meta.url), { Ag, tarifeGun } = await import(new URL('uygulama/js/ag.js', KOK)), { zaman, trenler, ihtimal } = await import(new URL('uygulama/js/hesap.js', KOK));
const { parcalar, topla, PENCERE } = await import(new URL('model/anlik.mjs', KOK));
const oku = f => JSON.parse(fs.readFileSync(f)), app = f => oku(new URL('uygulama/' + f, KOK));

/** Tohumlu rastgele: aynı girdi hep aynı sonucu versin */
export function rasgele(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const ort = L => L.reduce((a, x) => a + x, 0) / L.length, yuv = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;
/** Seferin s metresinden geçtiği an (saniye); iki kayıt arası 4 dakikadan açıksa bilinmez */
export function gecis(n, s) { for (let i = 1; i < n.length; i++) if (n[i - 1][1] <= s && s <= n[i][1] && n[i][1] > n[i - 1][1]) return n[i][0] - n[i - 1][0] > 240 ? null : n[i - 1][0] + (n[i][0] - n[i - 1][0]) * (s - n[i - 1][1]) / (n[i][1] - n[i - 1][1]); return null; }

/** sec: yalnızca bu seferler sınansın (kayıt birden kesildiyse son 75 dakikada başlayanlar dışarıda kalmalı; yoksa yalnızca hızlı biten seferler ölçülür) */
export function karne(S, model, bas, son, { tohum = 7, sec = null } = {}) {
  const veri = app('veri.json'), A = new Ag(app('ag.json'), veri, model), R = rasgele(tohum), once = S.filter(s => s[4].at(-1)[0] < bas), sonra = S.filter(s => s[4][0][0] >= bas && s[4].at(-1)[0] <= son && (!sec || sec(s)));
  // Basit yöntemlerin bilgisi de yalnızca önceki kayıtlardan: hattın (yoksa bütün hatların) saniye/metre ve saniye/durak ortalaması
  const H = {}, T = [0, 0, 0], D = {}; for (const [, h, y, , n] of once) { const k = `${h}-${y}`, d = D[k] ||= A.desen[A.hatlar[h]?.yon[y]]; if (!d) continue; const a = n[0], b = n.at(-1), ds = [...d.S].filter(s => s > a[1] && s <= b[1]).length, q = H[k] ||= [0, 0, 0]; [b[0] - a[0], b[1] - a[1], ds].forEach((v, i) => { q[i] += v; T[i] += v; }); }
  const hiz = k => { const q = H[k] || T; return q[0] / q[1]; }, dur = k => { const q = H[k] || T; return q[0] / Math.max(1, q[2]); };
  const out = { sefer: sonra.length, hat: new Set(sonra.map(s => s[1])).size, gorulmemis: new Set(sonra.filter(s => !H[`${s[1]}-${s[2]}`]).map(s => s[1])).size };
  // Canlı trafik: telefonun o an okuyacağı yayın. Botlar yarım saatte bir yazar, telefona beş dakika sonra ulaşır; yalnızca o ana kadar bitmiş yollar sayılır
  const Pc = model.anlikTaban ? parcalar(S.filter(s => s[4].at(-1)[0] > bas - 7200 && s[4][0][0] < son), model, A) : null, yay = new Map();
  const trafik = (t, dk) => { if (!Pc) return null; const q = Math.floor((t - 300) / 1800) * 1800; if (!yay.has(q)) { A.anlikKoy([{ t: Date.now() / 1000, b: topla(Pc, model.anlikTaban, q - PENCERE, q) }]); yay.set(q, A.anlik); A.anlik = null; } return { ...yay.get(q), dk }; };
  /** Uygulamanın o an söylediği süre (saniye): en erken, orta, en geç. canli = false: canlı trafik olmasaydı */
  const soyle = (k, t, s0, s1, canli = true) => { const a = Math.max(20, A.sure(k, s1) - A.sure(k, s0)), z = zaman(t * 1000); A.anlik = canli ? trafik(t, z.dk) : null; const r = A.pay(k, a, z.dk * 60, z.tarife), c = A.carpan(k, z.dk * 60, z.tarife, false, a); A.anlik = null; return { en: a * Math.exp(r[0]) * c, orta: a * Math.exp(r[1]) * c, gec: a * Math.exp(r[2]) * c }; };

  // 1. Varış süresi
  const E = []; for (const [gun, h, y, oto, n] of sonra) {
    const k = `${h}-${y}`, d = A.desen[A.hatlar[h]?.yon[y]]; if (!d) continue; let onceki = 0;
    for (let i = 0; i < n.length - 1; i++) { if (n[i][0] - onceki < 240) continue; const hedef = [...d.S].filter(s => s > n[i][1] + 1200 && s <= n.at(-1)[1]); if (!hedef.length) break; onceki = n[i][0]; const s1 = hedef[Math.floor(R() * hedef.length)], g = gecis(n, s1); if (g === null) continue; const ger = g - n[i][0], v = soyle(k, n[i][0], n[i][1], s1), nd = [...d.S].filter(s => s > n[i][1] && s <= s1).length; E.push({ sf: `${gun}-${oto}-${n[0][0]}`, k, h, ger, biz: v.orta, yalin: Pc ? soyle(k, n[i][0], n[i][1], s1, false).orta : 0, ic: ger >= v.en && ger <= v.gec, hiz: (s1 - n[i][1]) * hiz(k), dur: nd * dur(k) }); }
  }
  const hata = (L, a) => yuv(ort(L.map(e => Math.abs(e[a] - e.ger))) / 60), hatlar = L => { const o = {}; for (const e of L) (o[e.h] ||= []).push(e); return Object.values(o).filter(q => q.length > 9); }, hatOrt = (L, a) => yuv(ort(hatlar(L).map(q => ort(q.map(e => Math.abs(e[a] - e.ger))))) / 60);
  if (E.length > 50) out.sure = { deneme: E.length, biz: hata(E, 'biz'), ...(Pc ? { canli_trafik_olmasa: hata(E, 'yalin') } : {}), ortalama_hiz: hata(E, 'hiz'), durak_sayma: hata(E, 'dur'), yanlilik: yuv(ort(E.map(e => e.biz - e.ger)) / 60), aralikta: yuv(ort(E.map(e => +e.ic)), 3), hat_esit: { biz: hatOrt(E, 'biz'), ortalama_hiz: hatOrt(E, 'hiz'), durak_sayma: hatOrt(E, 'dur') }, uzaklik: [[3, 10], [10, 20], [20, 40], [40, 200]].map(([a, z]) => { const q = E.filter(e => e.ger >= a * 60 && e.ger < z * 60); return q.length > 30 ? [a, z, q.length, hata(q, 'biz'), hata(q, 'hiz'), hata(q, 'dur'), ...(Pc ? [hata(q, 'yalin')] : [])] : null; }).filter(Boolean) };

  // 2. Aktarma: gerçek otobüs, tarifedeki gerçek tren
  const P = []; for (const [gun, h, y, oto, n] of sonra) {
    const k = `${h}-${y}`, yol = A.yol(h, y); if (!yol) continue;
    for (const a of yol.aktarma) { if (a.tur !== 'izban') continue; const s1 = yol.durak[a.durak][2], g = gecis(n, s1); if (g === null || s1 < 800) continue; const yu = A && a.m * 1.3 / 1.25 + 60; let onceki = 0;
      for (const [t, s] of n) { if (t >= g || s1 - s < 600) break; if (t - onceki < 240) continue; const v = soyle(k, t, s, s1); if (v.orta > 2700 || v.orta < 120) continue; onceki = t; const z = zaman(t * 1000), var_ = z.dk + (v.orta + yu) / 60;
        for (const yon of ['g', 'k']) for (const tr of trenler(veri.izban, a.ist, yon)) { if (tr.dk < var_ - 8 || tr.dk > var_ + 16) continue; const pay = tr.dk - z.dk - yu / 60; P.push({ sf: `${gun}-${oto}-${n[0][0]}`, h, p: ihtimal({ en: v.en / 60, orta: v.orta / 60, gec: v.gec / 60 }, pay), g: +(g + yu <= t + (tr.dk - z.dk) * 60) }); } } }
  }
  if (P.length > 200) { const o = ort(P.map(q => q.g)); out.aktarma = { deneme: P.length, sefer: new Set(P.map(q => q.sf)).size, hat: new Set(P.map(q => q.h)).size, aralik: [[0, 0.1], [0.1, 0.3], [0.3, 0.5], [0.5, 0.7], [0.7, 0.85], [0.85, 0.95], [0.95, 1.01]].map(([a, z]) => { const q = P.filter(x => x.p >= a && x.p < z); return q.length > 40 ? [Math.round(100 * ort(q.map(x => x.p))), Math.round(100 * ort(q.map(x => x.g))), q.length] : null; }).filter(Boolean), brier: yuv(ort(P.map(q => (q.p - q.g) ** 2)), 3), brier_sabit: yuv(o * (1 - o), 3) }; }

  // 3. Yolcu: evi durağa 5 dakika. Otobüsün yerini telefon 30 saniye gecikmeyle bilir. Uygulama en erken gelme ihtimaline (yüzde 10) göre haber verir; tarifeye bakan, kalkış saatine hattın ortalama hızını ekler
  const W = 300, Y = [], km = model.kalkis || [0.6, 1.2, 2.3]; for (const [gun, h, y, oto, n] of sonra) {
    const k = `${h}-${y}`, d = A.desen[A.hatlar[h]?.yon[y]]; if (!d || n[0][1] > 400) continue; let i0 = 0; while (i0 < n.length - 1 && n[i0 + 1][1] < 150) i0++; const kalk = gecis(n, Math.max(200, n[0][1] + 1)); if (kalk === null) continue;
    const gb = kalk * 1000 - zaman(kalk * 1000).dk * 60e3, tar = tarifeGun(gb + 12 * 3600e3), K = [...d.K[tar]].map(x => gb / 1000 + x).filter(x => kalk - x > -180 && kalk - x < 720).sort((a, b) => Math.abs(kalk - a - 60) - Math.abs(kalk - b - 60))[0]; if (K === undefined) continue;
    const C = [...d.S.keys()].filter(j => d.S[j] > d.S.at(-1) * 0.15 && d.S[j] > 1200 && d.S[j] < n.at(-1)[1]); if (!C.length) continue;
    const j = C[Math.floor(R() * C.length)], s1 = d.S[j], g = gecis(n, s1); if (g === null) continue; let cik = null;
    for (let t = K - 1200; t < g + 60; t += 20) { let en; const q = n.filter(x => x[0] <= t - 30).at(-1); if (q && t > kalk) { const v = soyle(k, q[0], q[1], s1); en = q[0] + v.en; } else { const z = zaman(K * 1000); A.anlik = trafik(t, zaman(t * 1000).dk); const a = A.sure(k, s1), c = A.carpan(k, z.dk * 60, z.tarife), r = A.pay(k, Math.max(20, a), z.dk * 60, z.tarife); A.anlik = null; const o = km[1] * 60 + a * Math.exp(r[1]) * c; en = Math.max(K + o - Math.hypot((km[1] - km[0]) * 60, a * c * (Math.exp(r[1]) - Math.exp(r[0]))), t > K + km[2] * 60 ? t + A.sure(k, s1) * Math.exp(r[0]) * c : 0); } if (t + W >= en) { cik = t; break; } }
    if (cik === null) continue; const sirali = [...d.K[tar]], r = sirali.findIndex(x => Math.abs(gb / 1000 + x - K) < 1), ara = r >= 0 && r + 1 < sirali.length ? sirali[r + 1] - sirali[r] : null;
    Y.push({ h, biz: g - (cik + W), tarife: g - (K + s1 * hiz(k)), ara });
  }
  if (Y.length > 50) {
    const oz = (L, pay) => { const b = L.map(x => x + pay), ye = b.filter(x => x >= 0); return [yuv(1 - ye.length / b.length, 3), yuv(ort(ye) / 60, 2)]; }, biz = oz(Y.map(q => q.biz), 0), egri = []; for (let m = -240; m <= 1200; m += 30) egri.push([m / 60, ...oz(Y.map(q => q.tarife), m)]);
    let es = egri.findIndex(e => e[1] <= biz[0]); const a = Y.filter(q => q.ara && q.ara < 5400).map(q => q.ara / 120);
    out.yolcu = { sefer: Y.length, biz: { kacirma: biz[0], bekleme_dk: biz[1] }, bizEgri: [-90, -60, -30, 0, 30, 60, 120, 180, 240].map(m => [m / 60, ...oz(Y.map(q => q.biz), m)]), tarifeEgri: egri, ayniGuvende_bekleme_dk: es < 0 ? null : egri[es][2], saatine_bakmayan_dk: yuv(ort(a), 1) };
  }
  return out;
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const [, , f, m, a, z] = process.argv; console.log(JSON.stringify(karne(oku(f), oku(m), +a, +(z || 9e9)), null, 1));
}
