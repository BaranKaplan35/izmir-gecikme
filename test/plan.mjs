// Planlayıcı doğru mu? Bağımsız yazılmış yavaş bir aramayla (Dijkstra) ve ileri-geri tutarlılığıyla sınar.  node test/plan.mjs
import fs from 'node:fs'; import { Ag } from '../uygulama/js/ag.js'; import { Plan, ucretYol } from '../uygulama/js/plan.js';
const oku = a => JSON.parse(fs.readFileSync(new URL('../uygulama/' + a, import.meta.url))), V = oku('veri.json'), A = new Ag(oku('ag.json'), V, oku('model.json')), P = new Plan(A);
let s0 = 7; const r = () => (s0 = (s0 * 16807) % 2147483647) / 2147483647, sec = L => L[Math.floor(r() * L.length)], sa = t => `${String(Math.floor(t / 3600)).padStart(2, '0')}.${String(Math.floor(t / 60) % 60).padStart(2, '0')}`;
let hata = 0; const bak = (ad, iyi, ek = '') => { if (!iyi) hata++; console.log(iyi ? 'tamam' : 'HATA ', ad, ek); };
// Durakların çoğu köyde: yarısı merkezden, yarısı her yerden seçilsin
const sik = []; for (let i = 0; i < A.n; i++) { let k = 0; for (const [p] of A.gecen(i)) k += A.desen[p].K?.[1].length || 40; if (k > 60) sik.push(i); }
const yer = () => ({ dugum: [r() < 0.6 ? sec(sik) : Math.floor(r() * A.n)] });

/* --- 1. Bağımsız arama: düğüm-zaman üzerinde Dijkstra (tur sınırı yok) --- */
const genis = (p, k, tar) => { const Q = A.model.yaySaat, L = Q.h[tar === 1 ? '1' : '2'], x = k / 60, d = A.desen[p], n = d.G.length - 1; let v = L[0][1]; for (let i = 0; i + 1 < Q.dk.length; i++) if (x >= Q.dk[i]) v = L[i][1] + (L[i + 1][1] - L[i][1]) * Math.min(1, (x - Q.dk[i]) / (Q.dk[i + 1] - Q.dk[i])); return 1 + (v - 1) * (1 - d.M[n] / d.G[n]); };     // akşam trafiğinde güvenli varış daha geç
function yavas(bas, hed, tar) {
  const G = P.gorunum(tar, false, true), d = new Float64Array(A.n).fill(Infinity), yur = new Uint8Array(A.n), H = []; let en = Infinity;
  const it = (t, i, y) => { H.push([t, i, y]); let k = H.length - 1; while (k) { const u = (k - 1) >> 1; if (H[u][0] <= H[k][0]) break; [H[u], H[k]] = [H[k], H[u]]; k = u; } }, cek = () => { const a = H[0], z = H.pop(); if (H.length) { H[0] = z; let k = 0; for (;;) { let m = 2 * k + 1; if (m >= H.length) break; if (m + 1 < H.length && H[m + 1][0] < H[m][0]) m++; if (H[k][0] <= H[m][0]) break; [H[k], H[m]] = [H[m], H[k]]; k = m; } } return a; };
  const dA = new Float64Array(A.n).fill(Infinity);          // araçla varış (yalnız bundan sonra yürünebilir)
  for (const [i, t] of bas) if (t < d[i]) { d[i] = t; it(t, i, 0); }
  while (H.length) {
    const [t, i, arac] = cek(); if (t >= en) break; if (arac ? t > dA[i] : t > d[i]) continue;
    if (arac) { if (hed.has(i)) en = Math.min(en, t + hed.get(i)); const K = P.komsu(i); for (let q = 0; q < K.length; q += 2) { const u = t + K[q + 1] * 1.13; if (u < d[K[q]]) { d[K[q]] = u; it(u, K[q], 0); } } if (t < d[i]) d[i] = t; else if (t > d[i]) continue; }
    for (const [p, j] of A.gecen(i)) {
      const g = G.desen[p], N = g.N; let f = null;
      if (g.tip === 'oto') { const f0 = k => A.carpan(A.desen[p].k, k, tar), k = [...g.K].filter(k => k + f0(k) * g.bin[j] >= t + 59).sort((a, b) => a - b)[0]; if (k !== undefined) f = q => k + f0(k) * genis(p, k, tar) * g.var[q]; }
      else if (g.tip === 'tren') { const T = g.T.filter(x => x.k[j] >= t + 59).sort((a, b) => a.k[j] - b.k[j])[0]; if (T) f = q => T.v[q]; }
      else { const b = g.taban(t - g.R[j]); if (b < Infinity) f = q => b + g.R[q]; }
      if (f) for (let q = j + 1; q < N.length; q++) { if (g.tip === 'oto' && g.S[q] - g.S[j] < 500) continue; const u = f(q); if (u < dA[N[q]]) { dA[N[q]] = u; it(u, N[q], 1); } }
    }
  }
  return en;
}
let fark = [], n = 0, buldu = 0; const t0 = performance.now();
for (let k = 0; k < 160; k++) {
  const a = yer(), b = yer(), t = (5.5 + r() * 17) * 3600, tar = sec([1, 1, 2, 3]), E0 = P.erisim(a), E1 = P.erisim(b); if ([...E0.keys()].some(i => E1.has(i))) continue;
  const R = P.ara(P.gorunum(tar, false, true), new Map([...E0].map(([i, y]) => [i, t + y])), E1, { tur: 9 }), h = R.length ? R[R.length - 1].t : Infinity, y = yavas(new Map([...E0].map(([i, y]) => [i, t + y])), E1, tar); n++; if (y < Infinity) buldu++;
  if (Math.abs(h - y) > 0.5 && !(h === y)) fark.push([k, sa(h), sa(y), A.adi(a.dugum[0]), A.adi(b.dugum[0])]);
}
bak(`hızlı arama ile yavaş arama aynı sonucu veriyor (${n} rastgele yolculuk, ${buldu} tanesinde yol var)`, !fark.length, fark.slice(0, 5).map(String).join(' | ')); console.log('   süre', ((performance.now() - t0) / 1000).toFixed(1), 'sn');

/* --- 2. Geriye arama ile ileri arama birbirini tutuyor mu --- */
let gec = [], bosa = [], say = 0;
for (let k = 0; k < 400; k++) {
  const a = yer(), b = yer(), S = (7 + r() * 16) * 3600, tar = sec([1, 2, 3]), E0 = P.erisim(a), E1 = P.erisim(b); if ([...E0.keys()].some(i => E1.has(i))) continue;
  const R = P.ara(P.gorunum(tar, true, true), new Map([...E1].map(([i, y]) => [i, -(S - y)])), E0, { tur: 5 }); if (!R.length) continue; say++; const cik = -R[R.length - 1].t;
  const ileri = t => { const r = P.ara(P.gorunum(tar, false, true), new Map([...E0].map(([i, y]) => [i, t + y])), E1, { tur: 5 }); return r.length ? r[r.length - 1].t : Infinity; }, sikli = R[R.length - 1].yol.some(x => A.desen[x.p].tip === 'sik');
  if (ileri(cik) > S + (sikli ? 420 : 2)) gec.push([sa(cik), sa(S), sa(ileri(cik))]); if (!sikli && ileri(cik + 61) <= S - 0.5 && ileri(cik + 61) < Infinity && !P.ara(P.gorunum(tar, false, true), new Map([...E0].map(([i, y]) => [i, cik + 61 + y])), E1, { tur: 5 }).at(-1).yol.some(x => A.desen[x.p].tip === 'sik')) bosa.push([sa(cik), sa(S), A.adi(a.dugum[0]), A.adi(b.dugum[0])]);
}
bak(`söylenen saatte çıkan hedefe zamanında varıyor (${say} yolculuk)`, !gec.length, gec.slice(0, 4).join(' | ')); bak('daha geç çıkıp yetişmek mümkün değil', !bosa.length, bosa.slice(0, 4).join(' | '));

/* --- 3. Kurulan yolculuk kendi içinde tutarlı mı, ihtimaller doğru aralıkta mı --- */
let boz = [], yol = 0, pler = [], sure = [];
for (let k = 0; k < 120; k++) {
  const a = yer(), b = yer(), S = (8 + r() * 12) * 3600, t1 = performance.now(), L = P.varis(a, b, S, 1); sure.push(performance.now() - t1);
  for (const y of L) { yol++; let t = y.cik; if (y.ana) pler.push(y.p); for (const q of y.bacak) { const N = A.desen[q.p].N; if (N[q.bin] !== q.binN || N[q.in] !== q.inN || q.in <= q.bin) boz.push('durak sırası'); if (q.var <= q.kalk) boz.push('varış kalkıştan önce ' + q.tip); if (q.hazir > q.kalk + 1) boz.push(`hazır olmadan kalkıyor ${q.tip} ${Math.round(q.hazir - q.kalk)}`); if (q.kalk < t - 1) boz.push('zaman geri gitti'); t = q.var; } if (!(y.p >= 0 && y.p <= 1)) boz.push('ihtimal'); const u = ucretYol(A, V.ucret, y, 0); if (!(u.kartta >= u.toplam - 0.02 && u.toplam > 0)) boz.push('ücret ' + JSON.stringify(u)); }
}
bak(`yolculukların saatleri ve ücretleri tutarlı (${yol} yolculuk)`, !boz.length, [...new Set(boz)].slice(0, 6).join(' | '));
pler.sort((a, b) => a - b); sure.sort((a, b) => a - b); bak('ana seçenek güvenilir', pler[Math.floor(pler.length * 0.1)] >= 0.8, `yetişme ihtimali: en düşük yüzde 10'u ${pler[Math.floor(pler.length * 0.1)].toFixed(2)}, ortancası ${pler[pler.length >> 1].toFixed(2)} | süre ortanca ${sure[sure.length >> 1].toFixed(0)} ms, en çok ${sure.at(-1).toFixed(0)} ms`);
console.log(hata ? `${hata} HATA` : 'plan testleri tamam'); process.exit(hata ? 1 : 0);
