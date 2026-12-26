// bot/vapur.mjs çıktısını uygulamanın ağına koyar.  node araclar/vapur.mjs <vapur.json>
// Belediyenin servisi günü 1-7 diye ayırıyor (6 cumartesi, 7 pazar). Hafta sonu tarifesi hafta içinden çok farklı; cuma ve cumartesi gecesi ek sefer var.
// Listede 10.40'ta kalkıp 10.05'te varan gibi elle yazım yanlışları var: süresi o hattın olağanından çok ayrılan sefer, öbür günlerdeki aynı seferle, o da yoksa olağan süreyle düzeltilir.
import fs from 'node:fs';
const dk = s => { const [h, m] = s.split(':').map(Number), t = h * 60 + m; return t < 180 ? t + 1440 : t; };
/** v: bot/vapur.mjs çıktısı. Dönen: {vapur: {tarih, iskele, araba, sefer}, duzelen: [düzeltilen satırlar]} */
export function vapurTarife(v) {
const I = v.iskele.filter(i => i.AktifMi), no = new Map(I.map(i => [i.Adi.trim(), i.IskeleId]));
const orta = L => { const S = [...L].sort((a, b) => a - b); return S[S.length >> 1]; }, sefer = {}; const ornek = [];
for (const [k, G] of Object.entries(v.sefer)) {
  const [a, b] = k.split('>').map(Number), H = {}; for (const g in G) H[g] = (G[g] || []).flatMap(h => h.seferSatirlari || []).filter(s => !s.IptalMi).map(s => [s.seferSaatleri?.[0]?.KalkisSaati, s.seferSaatleri?.at(-1)?.VarisSaati]).filter(q => q[0] && q[1]).map(q => q.map(dk));
  const S = Object.values(H).flat().map(q => q[1] - q[0]).filter(s => s >= 5 && s <= 70), m = orta(S); if (!S.length) continue;
  const bozuk = q => q[1] - q[0] < Math.max(4, m - 14) || q[1] - q[0] > m + 14 + m * 0.3, saglam = new Map(); for (const q of Object.values(H).flat()) if (!bozuk(q)) { const L = saglam.get(q[0]) || []; L.push(q[1]); saglam.set(q[0], L); }
  // Yol üstündeki iskeleler: aynı saatte kalkan seferin durakları
  const ugra = (g, t) => { const R = (v.kalkis[a]?.[g]?.seferler || []).filter(s => dk(s.KalkisSaati) === t).map(s => s.VarisYerleri.map(x => no.get(x.iskeleAdi.trim()))).filter(L => L.includes(b)).sort((p, q) => p.indexOf(b) - q.indexOf(b))[0]; return R ? R.slice(0, R.indexOf(b)) : []; };
  const gun = g => { const M = new Map(); for (const q of H[g] || []) { let r = q; if (bozuk(q)) { r = [q[0], saglam.has(q[0]) ? orta(saglam.get(q[0])) : q[0] + m]; ornek.push(`${k} gün ${g} ${q.map(t => `${Math.floor(t / 60)}.${String(t % 60).padStart(2, '0')}`).join('-')} -> ${Math.floor(r[1] / 60)}.${String(r[1] % 60).padStart(2, '0')}`); } if (!M.has(r[0]) || M.get(r[0])[1] > r[1]) M.set(r[0], r); } return [...M.values()].sort((p, q) => p[0] - q[0]).map(q => [...q, ...ugra(g, q[0])]); };
  const L = {}; for (const g of [1, 2, 3, 4, 5, 6, 7]) L[g] = gun(g);
  // Hafta içi: beş günün en az üçünde olan seferler; cuma ayrıca (gece seferleri)
  const say = new Map(); for (const g of [1, 2, 3, 4, 5]) for (const q of L[g]) say.set(q[0], (say.get(q[0]) || 0) + 1); const ic = new Map(); for (const g of [3, 2, 1, 4, 5]) for (const q of L[g]) if (say.get(q[0]) >= 3 && !ic.has(q[0])) ic.set(q[0], q);
  const A1 = [...ic.values()].sort((p, q) => p[0] - q[0]), cuma = L[5].filter(q => !ic.has(q[0]) && q[0] >= 1320);      // yalnız gece ekleri: tatile denk gelen cumanın listesi pazar saatlerini taşıyabilir
  if (!(A1.length || L[6].length || L[7].length)) continue; sefer[`${a}-${b}`] = { 1: A1, 2: L[6], 3: L[7], ...(cuma.length ? { 5: [...A1, ...cuma].sort((p, q) => p[0] - q[0]) } : {}) };
}
const kul = new Set(Object.keys(sefer).flatMap(k => k.split('-').map(Number)));
return { vapur: { tarih: v.tarih.slice(0, 10), iskele: I.filter(i => kul.has(i.IskeleId)).map(i => [i.IskeleId, i.Adi.trim(), Math.round(i.Enlem * 1e5), Math.round(i.Boylam * 1e5)]), araba: [[3, 7]], sefer }, duzelen: ornek };
}
if (process.argv[1]?.endsWith('araclar/vapur.mjs')) {
  const { vapur, duzelen } = vapurTarife(JSON.parse(fs.readFileSync(process.argv[2]))), yol = 'uygulama/ag.json', ag = JSON.parse(fs.readFileSync(yol)); ag.vapur = vapur; fs.writeFileSync(yol, JSON.stringify(ag));
  console.log('iskele', vapur.iskele.length, '| çift', Object.keys(vapur.sefer).length, '| düzeltilen', duzelen.length, '\n' + duzelen.join('\n')); for (const k of ['2-5', '5-2', '2-1', '3-7']) console.log(k, [1, 5, 2, 3].map(g => `${g}: ${(vapur.sefer[k][g] || []).length}`).join(' '));
}
