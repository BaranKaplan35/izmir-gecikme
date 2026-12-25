// Canlı trafik: şehirdeki otobüsler birbirine haber verir.
// Son 45 dakikada bitmiş her iki kilometrelik yol parçasında gerçek süre modelin dediğine bölünür. Sapma, şehir içi payına göre dört bölgede toplanır;
// telefon bunu okuyup bütün hatların süresini aynı oranda uzatır ya da kısaltır. Yağmur, kaza, tatil gibi modelin bilmediği günler böyle yakalanır.
//   node model/anlik.mjs taban <seferler.json> <model.json>            modelin olağan sapmasını ölçer, model.json içine "anlikTaban" yazar
//   node model/anlik.mjs yayin <seferler.json> <model.json> <çıktı>    son 45 dakikanın toplamını yazar: {t, son, n, b: [[ağırlıklı sapma, ağırlık] x 4]}
import fs from 'node:fs';
globalThis.window ??= globalThis;
const KOK = new URL('../', import.meta.url), { Ag } = await import(new URL('uygulama/js/ag.js', KOK)), { zaman } = await import(new URL('uygulama/js/hesap.js', KOK));
const oku = f => JSON.parse(fs.readFileSync(f)), app = f => oku(new URL('uygulama/' + f, KOK));
export const PENCERE = 2700;
/** Seferlerin iki kilometrelik parçaları: [bittiği an, log(gerçek / söylenen), bölge 0-3, ağırlık] */
export function parcalar(S, M, A = new Ag(app('ag.json'), app('veri.json'), { ...M, saat: M.saat })) {
  const O = []; A.anlik = null;
  for (const [, h, y, , n] of S) {
    const k = `${h}-${y}`; if (!A.hatlar[h]?.yon) continue; const b0 = M.basla?.[k] || 150; let i = 0; while (i < n.length - 1 && n[i][1] < b0) i++;
    for (let j = i + 1; j < n.length; j++) {
      if (n[j][0] - n[j - 1][0] > 420) { i = j; continue; } if (n[j][1] - n[i][1] < 2000) continue;
      const g = n[j][0] - n[i][0]; if (g > 60 && g < 3000) { const a = Math.max(20, A.sure(k, n[j][1]) - A.sure(k, n[i][1])), z = zaman((n[i][0] + n[j][0]) * 500); O.push([n[j][0], Math.max(-1, Math.min(1, Math.log(g / (a * Math.exp(A.pay(k, a)[1]) * A.carpan(k, z.dk * 60, z.tarife))))), Math.round((M.mer?.[k] || 0) / 3), Math.sqrt(g / 600)]); } i = j;
    }
  }
  return O.sort((p, q) => p[0] - q[0]);
}
export const topla = (P, taban, bas, son) => { const B = [0, 1, 2, 3].map(() => [0, 0]); for (const [t, r, z, w] of P) if (t > bas && t <= son) { B[z][0] += (r - taban[z]) * w; B[z][1] += w; } return B; };
export const tabanBul = P => topla(P, [0, 0, 0, 0], -Infinity, Infinity).map(([r, w]) => Math.round(1e4 * r / (w + 20)) / 1e4);

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop()) && process.argv[2]) {
  const [, , ne, sf, mf, cikti] = process.argv, M = oku(mf), P = parcalar(oku(sf), M);
  if (ne === 'taban') { M.anlikTaban = tabanBul(P); fs.writeFileSync(mf, JSON.stringify(M)); console.log('taban', M.anlikTaban.join(' '), 'parça', P.length); }
  else {
    const t = Math.floor(Date.now() / 1000), son = P.length ? P.at(-1)[0] : 0, B = topla(P, M.anlikTaban || [0, 0, 0, 0], t - PENCERE, t);
    fs.writeFileSync(cikti, JSON.stringify({ t, son, n: P.filter(p => p[0] > t - PENCERE).length, b: B.map(q => q.map(x => Math.round(x * 1e3) / 1e3)) }) + '\n'); console.log(fs.readFileSync(cikti, 'utf8').trim());
  }
}
