// İZBAN: belediyenin verdiği komşu istasyon saatlerini zincirleyip tek tek trenlere çevirir. tren = [ilk istasyon sırası, kalkış, varış, kalkış, varış, ...] (dakika)
const dk = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m + (h < 3 ? 1440 : 0); };   // 00.00-02.59 önceki günün devamı
/** ist: istasyon numaraları Aliağa'dan Selçuk'a; tar: {"1>2": [["05:39", "05:44"], ...]}. Dönen: {g: güneye, k: kuzeye} */
export function trenler(ist, tar) {
  const N = ist.length, tren = { g: [], k: [] };
  for (const [ad, sira] of [['g', ist], ['k', [...ist].reverse()]]) {
    const seg = []; for (let i = 0; i + 1 < N; i++) seg.push((tar[`${sira[i]}>${sira[i + 1]}`] || []).map(([a, b]) => { const p = dk(a); let q = dk(b); if (q < p) q += 1440; return { p, q }; }).sort((x, y) => x.p - y.p));
    for (let i = 0; i < seg.length; i++) for (const t of seg[i]) {
      if (t.al) continue; const r = [i, t.p, t.q]; t.al = 1; let son = t.q;
      for (let j = i + 1; j < seg.length; j++) { const z = seg[j].find(x => !x.al && x.p >= son && x.p <= son + 4); if (!z) break; z.al = 1; r.push(z.p, z.q); son = z.q; }
      tren[ad].push(r);
    }
    tren[ad].sort((a, b) => a[1] - b[1]);
  }
  return tren;
}
