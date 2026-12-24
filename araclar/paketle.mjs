// sabit/ klasöründeki ham verilerden uygulamanın kullandığı tek dosyayı üretir: uygulama/veri.json
//   node araclar/paketle.mjs
import fs from 'node:fs';
const oku = a => JSON.parse(fs.readFileSync(`sabit/${a}.json`));
const { hatlar } = JSON.parse(fs.readFileSync('hatlar.json'));
const Q = Math.PI / 180, R = 6371000, mx = b => (b - 27.08) * Q * R * Math.cos(38.55 * Q), my = e => (e - 38.6) * Q * R;
const dk = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m + (h < 3 ? 1440 : 0); };   // 00.00-02.59 önceki günün devamı

function sade(p, t) {
  const tut = new Uint8Array(p.length); tut[0] = tut[p.length - 1] = 1; const y = [[0, p.length - 1]];
  while (y.length) {
    const [a, b] = y.pop(); let en = 0, k = -1; const ax = mx(p[a][1]), ay = my(p[a][0]), dx = mx(p[b][1]) - ax, dy = my(p[b][0]) - ay, L = dx * dx + dy * dy;
    for (let i = a + 1; i < b; i++) { const px = mx(p[i][1]) - ax, py = my(p[i][0]) - ay; let u = L ? (px * dx + py * dy) / L : 0; u = Math.max(0, Math.min(1, u)); const d = Math.hypot(px - u * dx, py - u * dy); if (d > en) { en = d; k = i; } }
    if (en > t) { tut[k] = 1; y.push([a, k], [k, b]); }
  }
  return p.filter((_, i) => tut[i]);
}
const uz = P => { const c = [0]; for (let i = 1; i < P.length; i++) c.push(c[i - 1] + Math.hypot(mx(P[i][1]) - mx(P[i - 1][1]), my(P[i][0]) - my(P[i - 1][0]))); return c; };
/** Noktanın güzergâha değdiği bütün yerler: {s: yol boyunca metre, d: uzaklık, yan: + solda, - sağda} */
function degen(P, C, e, b, lim) {
  const x = mx(b), y = my(e), O = [];
  for (let i = 0; i + 1 < P.length; i++) {
    const ax = mx(P[i][1]), ay = my(P[i][0]), dx = mx(P[i + 1][1]) - ax, dy = my(P[i + 1][0]) - ay, L = dx * dx + dy * dy; if (!L) continue;
    const u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)), d = Math.hypot(x - ax - u * dx, y - ay - u * dy);
    if (d < lim) O.push({ s: C[i] + u * Math.sqrt(L), d, yan: (dx * (y - ay) - dy * (x - ax)) / Math.sqrt(L) });
  }
  O.sort((p, q) => p.s - q.s); const G = [];
  for (const o of O) if (G.length && o.s - G.at(-1).at(-1).s < 150) G.at(-1).push(o); else G.push([o]);
  return G.map(g => g.reduce((p, q) => (q.d < p.d ? q : p)));
}

const guz = oku('guzergah'), dur = oku('duraklar'), had = oku('hatlar'), kal = oku('kalkis');
const izb = oku('izban-istasyon'), tar = oku('izban-tarife'), met = oku('metro');
const AD = { 'Adnan Menderes Havalimanı': 'Havalimanı', 'Dokuz Eylül Üniversitesi Hastanesi': 'Dokuz Eylül Hastanesi' };
const son = { 602: ['Otogar', 'Menemen'], 748: ['Menemen', 'Ulukent'], 749: ['Menemen', 'Ulukent'], 800: ['Bornova', 'Menemen'] };
const cikti = { surum: new Date().toISOString().slice(0, 10), hat: {} };

for (const h of hatlar) {
  const o = cikti.hat[h] = { ad: had.find(x => +x.HAT_NO === h)?.HAT_ADI, acik: had.find(x => +x.HAT_NO === h)?.GUZERGAH_ACIKLAMA, yon: {}, kalkis: {} };
  for (const y of ['1', '2']) {
    const P = guz[h][y], C = uz(P), S = [];
    for (const d of dur) if (d.hat.includes(h)) {
      const a = degen(P, C, d.e, d.b, 45).filter(z => z.yan < 1.5);
      if (a.length) { const z = a.reduce((p, q) => (q.d < p.d ? q : p)); S.push({ id: d.id, ad: d.ad.replace(/\s+/g, ' ').trim(), s: Math.round(z.s), e: d.e, b: d.b }); }
    }
    S.sort((p, q) => p.s - q.s);
    // Aktarma: durağı bir istasyona 330 metreden yakınsa, o istasyon için en yakın durak
    const K = [];
    for (const [tur, X] of [['izban', izb], ['metro', met.istasyon]]) for (const t of X) {
      const ad = S.map((z, i) => ({ i, m: Math.hypot(mx(z.b) - mx(t.b), my(z.e) - my(t.e)), s: z.s })).filter(z => z.m < 330);
      const G = []; for (const z of ad) if (G.length && z.s - G.at(-1).at(-1).s < 1500) G.at(-1).push(z); else G.push([z]);
      for (const g of G) { const z = g.reduce((p, q) => (q.m < p.m ? q : p)); K.push({ tur, ist: t.id, durak: z.i, m: Math.round(z.m) }); }
    }
    K.sort((p, q) => S[p.durak].s - S[q.durak].s);
    const V = sade(P, 3);
    o.yon[y] = { son: son[h][y - 1], uz: Math.round(C.at(-1)), guz: V.flatMap(q => [Math.round(q[0] * 1e5), Math.round(q[1] * 1e5)]), durak: S.map(z => [z.id, z.ad, z.s, Math.round(z.e * 1e5), Math.round(z.b * 1e5)]), aktarma: K };
  }
  for (const t of ['1', '2', '3']) {
    const s = kal.filter(k => +k.HAT_NO === h && k.TARIFE_ID === t), al = k => [...new Set(s.map(x => x[k]).filter(x => /^\d\d:\d\d/.test(x)).map(x => dk(x.slice(0, 5))))].sort((a, b) => a - b);
    o.kalkis[t] = { 1: al('GIDIS_SAATI'), 2: al('DONUS_SAATI') };
  }
}

// İZBAN: komşu istasyon saatlerini zincirleyip tek tek trenlere çevir. tren = [ilk istasyon sırası, kalkış, varış, kalkış, varış, ...]
const N = izb.length, tren = { g: [], k: [] };   // g: güneye (Aliağa -> Selçuk), k: kuzeye
for (const [ad, sira] of [['g', izb], ['k', [...izb].reverse()]]) {
  const seg = []; for (let i = 0; i + 1 < N; i++) seg.push((tar[`${sira[i].id}>${sira[i + 1].id}`] || []).map(([a, b]) => { const p = dk(a); let q = dk(b); if (q < p) q += 1440; return { p, q }; }).sort((x, y) => x.p - y.p));
  for (let i = 0; i < seg.length; i++) for (const t of seg[i]) {
    if (t.al) continue; const r = [i, t.p, t.q]; t.al = 1; let son = t.q;
    for (let j = i + 1; j < seg.length; j++) { const z = seg[j].find(x => !x.al && x.p >= son && x.p <= son + 4); if (!z) break; z.al = 1; r.push(z.p, z.q); son = z.q; }
    tren[ad].push(r);
  }
  tren[ad].sort((a, b) => a[1] - b[1]);
}
cikti.izban = { ist: izb.map(i => [i.id, AD[i.ad] || i.ad, Math.round(i.e * 1e5), Math.round(i.b * 1e5)]), ...tren };
cikti.metro = { ist: met.istasyon.map(i => [i.id, AD[i.ad] || i.ad, Math.round(i.e * 1e5), Math.round(i.b * 1e5)]), siklik: met.siklik.map(s => [s.tarife, dk(s.bas), dk(s.bit), s.dk]) };
fs.mkdirSync('uygulama', { recursive: true });
const m = JSON.stringify(cikti); fs.writeFileSync('uygulama/veri.json', m);
console.log('veri.json', m.length);
for (const h of hatlar) for (const y of ['1', '2']) { const z = cikti.hat[h].yon[y]; console.log(h, y, z.son, 'durak', z.durak.length, 'nokta', z.guz.length / 2, 'kalkis', cikti.hat[h].kalkis[1][y].length, '|', z.aktarma.map(a => `${(a.tur === 'izban' ? cikti.izban : cikti.metro).ist.find(i => i[0] === a.ist)[1]}<${z.durak[a.durak][1]} ${a.m}m s${z.durak[a.durak][2]}`).join(', ')); }
for (const a of ['g', 'k']) { const L = a === 'g' ? cikti.izban.ist : [...cikti.izban.ist].reverse(), c = {}; for (const t of tren[a]) { const k = `${L[t[0]][1]}-${L[t[0] + (t.length - 1) / 2][1]}`; c[k] = (c[k] || 0) + 1; } console.log(a, tren[a].length, c); }
