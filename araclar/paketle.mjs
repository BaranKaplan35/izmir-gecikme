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
    // İlk ve son durak: otobüs orada dönüyor, durağın yolun hangi yanında kaldığına bakılmaz
    for (const [uc, s] of [[P[0], 0], [P.at(-1), C.at(-1)]]) {
      const y = dur.filter(d => d.hat.includes(h)).map(d => ({ d, m: Math.hypot(mx(d.b) - mx(uc[1]), my(d.e) - my(uc[0])) })).filter(z => z.m < 130).sort((a, b) => a.m - b.m)[0];
      if (y && !S.some(z => Math.abs(z.s - s) < 200)) S.push({ id: y.d.id, ad: y.d.ad.trim(), s: Math.round(s), e: y.d.e, b: y.d.b });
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
// Ücretler: resmî tarife (sabit/ucret.json). Mesafeli hatlarda durak durak, son durağa kalan kilometre.
const uc = oku('ucret');
cikti.ucret = { gecerli: uc.gecerli, bakildi: uc.bakildi, belirsiz: uc.belirsiz, kart: uc.kart, tarife: uc.tarife, hat: uc.hat, izban: uc.izban, km: Object.fromEntries(Object.entries(uc.km).map(([k, K]) => { const [h, y] = k.split('-'), S = cikti.hat[h].yon[y].durak, son = S.at(-1)[0]; return [k, S.map(d => (d[0] === son ? 0 : K[d[0]] ?? null))]; })) };
for (const k in cikti.ucret.km) if (cikti.ucret.km[k].includes(null)) console.log('UYARI: ücret kilometresi bilinmeyen durak var', k);
const m = JSON.stringify(cikti); fs.writeFileSync('uygulama/veri.json', m);
console.log('veri.json', m.length);
for (const h of hatlar) for (const y of ['1', '2']) { const z = cikti.hat[h].yon[y]; console.log(h, y, z.son, 'durak', z.durak.length, 'nokta', z.guz.length / 2, 'kalkis', cikti.hat[h].kalkis[1][y].length, '|', z.aktarma.map(a => `${(a.tur === 'izban' ? cikti.izban : cikti.metro).ist.find(i => i[0] === a.ist)[1]}<${z.durak[a.durak][1]} ${a.m}m s${z.durak[a.durak][2]}`).join(', ')); }
for (const a of ['g', 'k']) { const L = a === 'g' ? cikti.izban.ist : [...cikti.izban.ist].reverse(), c = {}; for (const t of tren[a]) { const k = `${L[t[0]][1]}-${L[t[0] + (t.length - 1) / 2][1]}`; c[k] = (c[k] || 0) + 1; } console.log(a, tren[a].length, c); }

// ---- Harita zemini: denizi kapalı çokgene çevir, küçük ayrıntıyı at, İZBAN'ın ray izini istasyon istasyon çıkar ----
if (fs.existsSync('sabit/zemin.json')) {
  const z = oku('zemin'), [gu, ba, ku, doo] = z.kutu, cift = p => { const o = []; for (let i = 0; i < p.length; i += 2) o.push([p[i], p[i + 1]]); return o; };
  const icte = q => q[0] >= gu && q[0] <= ku && q[1] >= ba && q[1] <= doo;
  const kes = (a, b) => { let t0 = 0, t1 = 1; const d = [b[0] - a[0], b[1] - a[1]]; for (const [p, q] of [[-d[0], a[0] - gu], [d[0], ku - a[0]], [-d[1], a[1] - ba], [d[1], doo - a[1]]]) { if (!p) { if (q < 0) return null; continue; } const r = q / p; if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; } } return [[a[0] + d[0] * t0, a[1] + d[1] * t0], [a[0] + d[0] * t1, a[1] + d[1] * t1], t0, t1]; };
  const kirp = P => { const O = []; let s = null; for (let i = 0; i + 1 < P.length; i++) { const k = kes(P[i], P[i + 1]); if (!k) { s = null; continue; } if (!s || k[2] > 0) { s = [k[0]]; O.push(s); } s.push(k[1]); if (k[3] < 1) s = null; } return O; };
  // Kutunun çevresinde saat yönünde konum: kuzeybatı köşesinden başla
  const E = doo - ba, N = ku - gu, cev = 2 * (E + N), yer = q => { const e = 1e-7; if (Math.abs(q[0] - ku) < e) return q[1] - ba; if (Math.abs(q[1] - doo) < e) return E + ku - q[0]; if (Math.abs(q[0] - gu) < e) return E + N + doo - q[1]; if (Math.abs(q[1] - ba) < e) return 2 * E + N + q[0] - gu; return null; };
  const kose = [[0, [ku, ba]], [E, [ku, doo]], [E + N, [gu, doo]], [2 * E + N, [gu, ba]]];
  const acik = [], ada = [];
  for (const p of z.kiyi.map(cift)) {
    const kap = p[0][0] === p.at(-1)[0] && p[0][1] === p.at(-1)[1];
    if (kap) { if (p.some(icte)) ada.push(p); continue; }
    for (const s of kirp(p)) if (yer(s[0]) !== null && yer(s.at(-1)) !== null) acik.push(s);
  }
  const deniz = [], kal = new Set(acik);
  while (kal.size) {
    const ilk = [...kal][0]; let s = ilk; const H = [];
    for (let g = 0; g < 60; g++) {
      kal.delete(s); H.push(...s); const u = yer(s.at(-1)); let en = null;
      for (const q of new Set([...kal, ilk])) { const d = (yer(q[0]) - u + cev) % cev; if (!en || d < en.d) en = { d, q }; }
      for (const [k, n] of kose.map(([k, n]) => [(k - u + cev) % cev, n]).filter(([k]) => k < en.d).sort((a, b) => a[0] - b[0])) H.push(n);
      if (en.q === ilk) break; s = en.q;
    }
    deniz.push(H);
  }
  const alan = P => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += mx(p[1]) * my(q[0]) - mx(q[1]) * my(p[0]); } return Math.abs(a / 2); };
  // Yollardan yalnızca hatlarımıza yakın olanlar kalsın
  const iz = []; for (const h of hatlar) for (const y of ['1', '2']) { const P = guz[h][y]; for (let i = 0; i < P.length; i += 12) iz.push([mx(P[i][1]), my(P[i][0])]); }
  const yakin = (P, m) => P.some(q => { const x = mx(q[1]), y = my(q[0]); return iz.some(k => Math.abs(k[0] - x) < m && Math.abs(k[1] - y) < m); });
  const du = P => P.flatMap(q => [Math.round(q[0] * 1e5), Math.round(q[1] * 1e5)]);
  const hazir = (L, t, m = 0) => L.map(cift).filter(P => P.some(icte) && (!m || yakin(P, m))).map(P => du(sade(P, t))).filter(p => p.length > 3);
  // Ray izi
  const ray = z.ray.map(cift).map(P => ({ P, C: uz(P) })), izban = [];
  for (let i = 0; i + 1 < izb.length; i++) {
    const a = izb[i], b = izb[i + 1], dz = Math.hypot(mx(a.b) - mx(b.b), my(a.e) - my(b.e)); let en = null;
    for (const r of ray) for (const p of degen(r.P, r.C, a.e, a.b, 170)) for (const q of degen(r.P, r.C, b.e, b.b, 170)) { const u = Math.abs(p.s - q.s); if (u > dz * 0.9 && u < dz * 1.6 && (!en || u + (p.d + q.d) < en.p)) en = { p: u + p.d + q.d, r, s0: p.s, s1: q.s }; }
    if (en) { const [k, m] = en.s0 < en.s1 ? [en.s0, en.s1] : [en.s1, en.s0], ar = en.r.P.filter((_, j) => en.r.C[j] > k && en.r.C[j] < m); if (en.s0 > en.s1) ar.reverse(); const n = s => { let j = en.r.C.findIndex(c => c >= s); if (j < 1) j = 1; const u = (s - en.r.C[j - 1]) / (en.r.C[j] - en.r.C[j - 1] || 1), p = en.r.P[j - 1], q = en.r.P[j]; return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]; }; izban.push(du(sade([n(en.s0), ...ar, n(en.s1)], 6))); }
    else izban.push(du([[a.e, a.b], [b.e, b.b]]));
  }
  const SEC = { Menemen: 1, 'Çiğli': 1, 'Karşıyaka': 1, Bornova: 1, Konak: 1, 'Bayraklı': 1, 'Aliağa': 1, Buca: 1, 'Asarlık': 2, Koyundere: 2, Ulukent: 2, Egekent: 2, Harmandalı: 2, Emiralem: 2, Seyrek: 2, Maltepe: 2, Türkelli: 2, Villakent: 2, 'Sasalı': 2, 'Mavişehir': 2, 'Bostanlı': 2, Alsancak: 2, 'Kaklıç': 2, 'Tuzçullu': 2, Balatçık: 3, Atakent: 3, Turan: 3, Kesikköy: 3, Naldöken: 3 };
  const yerler = [], gor = new Set(); for (const [ad, e, b, tur] of z.yer.sort((a, b) => (a[3] === 'town' ? 0 : 1) - (b[3] === 'town' ? 0 : 1))) if (SEC[ad] && !gor.has(ad)) { gor.add(ad); yerler.push([ad, Math.round(e * 1e5), Math.round(b * 1e5), SEC[ad]]); }
  const H = { kutu: z.kutu, deniz: deniz.map(p => du(sade(p, 30))), ada: ada.map(p => du(sade(p, 30))), su: z.su.map(cift).filter(P => P.some(icte) && alan(P) > 120000).map(p => du(sade(p, 30))), nehir: hazir(z.nehir, 35), yol1: hazir(z.yol1, 14), yol2: hazir(z.yol2, 14, 2500), yol3: hazir(z.yol3, 18, 1500), izban, yer: yerler };
  const t = JSON.stringify(H); fs.writeFileSync('uygulama/zemin.json', t);
  console.log('zemin.json', t.length, 'deniz', H.deniz.length, H.deniz.map(p => p.length / 2), 'ada', H.ada.length, 'yer', yerler.map(y => y[0]).join(' '), '| ray izi düz kalan:', izban.map((p, i) => (p.length === 4 ? izb[i].ad : 0)).filter(Boolean).join(','));
}
