// Bütün İzmir otobüs ağını uygulamanın okuyacağı tek dosyaya çevirir: uygulama/ag.json
//   node araclar/ag.mjs [cikti/ag-ham.json]
import fs from 'node:fs';
const ham = JSON.parse(fs.readFileSync(process.argv[2] || 'cikti/ag-ham.json')), veri = JSON.parse(fs.readFileSync('uygulama/veri.json'));
const Q = Math.PI / 180, R = 6371000, mx = b => (b - 27.08) * Q * R * Math.cos(38.55 * Q), my = e => (e - 38.6) * Q * R;
const cift = d => { const o = []; for (let i = 0; i < d.length; i += 2) o.push([d[i] / 1e5, d[i + 1] / 1e5]); return o; };
function sade(p, t) { const tut = new Uint8Array(p.length); tut[0] = tut[p.length - 1] = 1; const y = [[0, p.length - 1]]; while (y.length) { const [a, b] = y.pop(); let en = 0, k = -1; const ax = mx(p[a][1]), ay = my(p[a][0]), dx = mx(p[b][1]) - ax, dy = my(p[b][0]) - ay, L = dx * dx + dy * dy; for (let i = a + 1; i < b; i++) { const px = mx(p[i][1]) - ax, py = my(p[i][0]) - ay, u = Math.max(0, Math.min(1, L ? (px * dx + py * dy) / L : 0)), d = Math.hypot(px - u * dx, py - u * dy); if (d > en) { en = d; k = i; } } if (en > t) { tut[k] = 1; y.push([a, k], [k, b]); } } return p.filter((_, i) => tut[i]); }
const uz = P => { const c = [0]; for (let i = 1; i < P.length; i++) c.push(c[i - 1] + Math.hypot(mx(P[i][1]) - mx(P[i - 1][1]), my(P[i][0]) - my(P[i - 1][0]))); return c; };
function degen(P, C, e, b, lim) {
  const x = mx(b), y = my(e), O = [];
  for (let i = 0; i + 1 < P.length; i++) { const ax = mx(P[i][1]), ay = my(P[i][0]), dx = mx(P[i + 1][1]) - ax, dy = my(P[i + 1][0]) - ay, L = dx * dx + dy * dy; if (!L) continue; const u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)), d = Math.hypot(x - ax - u * dx, y - ay - u * dy); if (d < lim) O.push({ s: C[i] + u * Math.sqrt(L), d, yan: (dx * (y - ay) - dy * (x - ax)) / Math.sqrt(L) }); }
  O.sort((p, q) => p.s - q.s); const G = []; for (const o of O) if (G.length && o.s - G.at(-1).at(-1).s < 150) G.at(-1).push(o); else G.push([o]); return G.map(g => g.reduce((p, q) => (q.d < p.d ? q : p)));
}
/** Google'ın çizgi kodlaması: yolu kısa bir yazıya çevirir */
const kod = P => { let o = '', a = 0, b = 0; for (const [e, y] of P) { const E = Math.round(e * 1e5), B = Math.round(y * 1e5); for (let v of [E - a, B - b]) { v = v < 0 ? ~(v << 1) : v << 1; while (v >= 32) { o += String.fromCharCode((32 | (v & 31)) + 63); v >>= 5; } o += String.fromCharCode(v + 63); } a = E; b = B; } return o; };
/** Kalkışlar: "360 15*8 20*3" = 06.00, sonra sekiz kez 15, üç kez 20 dakika */
const sikistir = L => { if (!L?.length) return ''; const o = [L[0]]; let f = null, n = 0; const bas = () => { if (n) o.push(n > 1 ? `${f}*${n}` : f); }; for (let i = 1; i < L.length; i++) { const d = L[i] - L[i - 1]; if (d === f) n++; else { bas(); f = d; n = 1; } } bas(); return o.join(' '); };
const baslik = s => String(s || '').replace(/\s+/g, ' ').trim().toLocaleLowerCase('tr').replace(/(^|[\s.\-(\/])(\p{L})/gu, (_, a, b) => a + b.toLocaleUpperCase('tr')).replace(/ Ve /g, ' ve ');
const kisa = s => baslik(s).replace(/Aktarma Merkezi( \d)?|Aktarma$/, 'Aktarma$1').replace(/^İzmir Otogar$/, 'Otogar').replace(/Mahallesi$/, 'Mah.');

const D = ham.duraklar.filter(d => d[2] > 3.78e6 && d[2] < 3.95e6 && d[3] > 2.6e6 && d[3] < 2.87e6).sort((a, b) => a[0] - b[0]), sira = new Map(D.map((d, i) => [d[0], i])), gecen = {};
for (const d of D) for (const h of String(d[4]).split(/[^0-9]+/).filter(Boolean)) (gecen[h] ??= []).push(d);
const cikti = { surum: ham.tarih.slice(0, 10), durak: { id: [], ad: '', e: [], b: [] }, hat: {} }; let aday = 0, atanan = 0, yok = [];
const kul = new Set(), AG = { yan: 8, es: 0.7, uz: 90, esik: 0, gec: 1, ad: 1, ...JSON.parse(process.env.AG || '{}') };
for (const h of ham.hatlar.sort((a, b) => a[0] - b[0])) {
  const no = h[0], g = ham.guzergah[no], k = ham.kalkis[no]; if (!g || !k) { yok.push(no); continue; }
  const dur = gecen[no] || [], o = { ad: baslik(h[1]), y: {}, k: {} }, bulundu = new Set();
  // Güzergâh çizgisi kaba, duraklar yolun iki yanında: hangi durağın hangi yöne ait olduğunu üç ipucu birlikte söyler:
  // yolun sağında mı, yola ne kadar yakın, numarası o yöndeki öbür duraklarla aynı mı (karşılıklı durakların numarası 2n ve 2n+1; bir yönde çoğu tek, öbüründe çift).
  // Kural, ESHOT'un 29 hat için yayınladığı resmî durak sıralarıyla sınandı.
  const Yo = {};
  for (const y of ['1', '2']) {
    if (!g[y] || g[y].length < 6) continue; const v = veri.hat[no]?.yon[y];
    if (v) { Yo[y] = { v, P: cift(v.guz) }; continue; }
    const P0 = cift(g[y]), C0 = uz(P0), P = sade(P0, 9), C = uz(P); Yo[y] = { P, C, oran: C.at(-1) / C0.at(-1), aday: new Map() };
    for (const d of dur) { const H = degen(P0, C0, d[2] / 1e5, d[3] / 1e5, 70); if (H.length) Yo[y].aday.set(d[0], H.reduce((p, q) => (q.d + (q.yan > 1.5 ? 8 : 0) < p.d + (p.yan > 1.5 ? 8 : 0) ? q : p))); }
  }
  // Numaranın hangi yöne ait olduğu bölgeden bölgeye değişebiliyor: yol boyunca sırayla bakılır, delil yetmedikçe değişmez (Viterbi)
  const yan = h => Math.max(-1, Math.min(1, -h.yan / AG.yan));
  for (const y in Yo) if (!Yo[y].v) {
    const ob = Yo[3 - y]?.aday, M = new Map(); for (const [id, h] of Yo[y].aday) { const t = id & 1 ? 1 : -1, k = id >> 1, q = ob?.get(id), m = M.get(k) || { s: h.s, d: 0 }; m.d += t * (yan(h) - (q ? yan(q) : 0)) * (h.d < 45 ? 1 : 0.5); M.set(k, m); }
    const L = [...M].sort((p, q) => p[1].s - q[1].s), A = [[0, 0]], G = []; for (const [, m] of L) { const [e, t] = A.at(-1), ce = t - AG.gec > e, ct = e - AG.gec > t; G.push([ce, ct]); A.push([(ce ? t - AG.gec : e) - m.d, (ct ? e - AG.gec : t) + m.d]); }
    let z = A.at(-1)[1] > A.at(-1)[0] ? 1 : 0; const T = new Map(); for (let i = L.length - 1; i >= 0; i--) { T.set(L[i][0], z ? 1 : -1); if (G[i][z]) z = 1 - z; } Yo[y].tek = T;
  }
  const puan = (y, id) => { const h = Yo[y]?.aday?.get(id); if (!h) return -9; return yan(h) + AG.es * Yo[y].tek.get(id >> 1) * (id & 1 ? 1 : -1) - h.d / AG.uz; };
  for (const y in Yo) {
    const z = Yo[y]; let S;
    if (z.v) S = z.v.durak.map(d => ({ id: d[0], s: d[2] }));
    else {
      S = []; const yer = new Map(dur.map(d => [d[0], d])), esi = new Map();
      for (const d of dur) { const c = yer.get(d[0] ^ 1), u = q => Math.hypot(mx(q[3] / 1e5) - mx(d[3] / 1e5), my(q[2] / 1e5) - my(d[2] / 1e5)); if (c && u(c) < 300) esi.set(d[0], c[0]); else if (AG.ad) { const q = dur.filter(x => x !== d && x[1] === d[1] && u(x) < 160 && !yer.has(x[0] ^ 1)); if (q.length === 1) esi.set(d[0], q[0][0]); } }
      for (const [id, h] of z.aday) {
        const es = esi.get(id), p = puan(y, id), q = 3 - y; let al;
        if (es && z.aday.has(es) && Yo[q]?.aday?.has(id) && Yo[q].aday.has(es)) al = p + puan(q, es) >= puan(q, id) + puan(y, es);      // karşılıklı iki durak: biri gidiş, biri dönüş
        else al = p > AG.esik || (p > -0.6 && h.d < 25 && p > puan(q, id) && !(puan(q, id) > AG.esik));
        if (al) S.push({ id, s: Math.round(h.s * z.oran) });
      }
      for (const [uc, s] of [[z.P[0], 0], [z.P.at(-1), z.C.at(-1)]]) { const y = dur.map(d => ({ d, m: Math.hypot(mx(d[3] / 1e5) - mx(uc[1]), my(d[2] / 1e5) - my(uc[0])) })).filter(z => z.m < 130).sort((a, b) => a.m - b.m)[0]; if (y && !S.some(z => Math.abs(z.s - s) < 200)) S.push({ id: y.d[0], s: Math.round(s) }); }
      S.sort((p, q) => p.s - q.s);
    }
    S = S.filter(z => sira.has(z.id)); if (S.length < 2) continue; for (const z of S) { bulundu.add(z.id); kul.add(z.id); }
    o.y[y] = { P: z.P, S, son: z.v ? z.v.son : kisa(y === '1' ? h[4] : h[3]) };
  }
  if (!Object.keys(o.y).length) { yok.push(no); continue; }
  aday += dur.length; atanan += dur.filter(d => bulundu.has(d[0])).length; o.eksik = dur.length - dur.filter(d => bulundu.has(d[0])).length;
  for (const t of ['1', '2', '3']) o.k[t] = [sikistir(k[t]?.['1']), sikistir(k[t]?.['2'])]; if (o.k['1'].join() === o.k['2'].join()) o.k['2'] = 1; if (o.k['1'].join() === String(o.k['3'])) o.k['3'] = 1;
  cikti.hat[no] = o;
}
// Yalnızca bir hattın geçtiği duraklar yazılır
const K = D.filter(d => kul.has(d[0])), yeni = new Map(K.map((d, i) => [d[0], i])); let pe = 0, pb = 0, pi = 0; cikti.durak.ad = K.map(d => baslik(d[1])).join('|');
for (const d of K) { cikti.durak.id.push(d[0] - pi); cikti.durak.e.push(d[2] - pe); cikti.durak.b.push(d[3] - pb); [pi, pe, pb] = [d[0], d[2], d[3]]; }
const eksik = []; for (const no in cikti.hat) { const o = cikti.hat[no]; if (o.eksik) eksik.push([no, o.eksik]); delete o.eksik; for (const y in o.y) { const z = o.y[y]; let p = 0; o.y[y] = [z.son, kod(z.P), z.S.map(q => yeni.get(q.id)), z.S.map(q => { const m = Math.round(q.s / 10), f = m - p; p = m; return f; })]; } }
// Vapur saatleri ayrı gelir (bot/vapur.mjs, araclar/vapur.mjs): ağ yenilenince eldeki tarife korunur
try { const e = JSON.parse(fs.readFileSync('uygulama/ag.json')); if (e.vapur) cikti.vapur = e.vapur; } catch { /* ilk kurulum */ }
// Her durağın ilçesi: OpenStreetMap sınırlarının içinde mi (bot/il.mjs çıktısı). Kıyıda dışarıda kalanlara en yakın sınır.
if (process.argv[3]) {
  const I = JSON.parse(fs.readFileSync(process.argv[3])).ilce.sort((a, b) => a.ad.localeCompare(b.ad, 'tr')), H = I.map(i => i.halka.map(h => { const o = []; for (let j = 0; j < h.length; j += 2) o.push([mx(h[j + 1]), my(h[j])]); return o; }));
  const ic = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
  cikti.ilce = { ad: I.map(i => i.ad), no: K.map(d => { const x = mx(d[3] / 1e5), y = my(d[2] / 1e5); let k = H.findIndex(L => L.some(P => ic(P, x, y))); if (k < 0) { let en = 1e9; H.forEach((L, i) => L.forEach(P => P.forEach(q => { const u = Math.hypot(q[0] - x, q[1] - y); if (u < en) { en = u; k = i; } }))); } return String.fromCharCode(65 + k); }).join('') };
  const say = {}; for (const c of cikti.ilce.no) { const a = cikti.ilce.ad[c.charCodeAt(0) - 65]; say[a] = (say[a] || 0) + 1; } console.log('ilçe', JSON.stringify(say));
}
cikti.tramvay = ham.tramvay.filter(t => t.ist.length > 1).map(t => ({ no: t.HatId, ad: t.Adi.trim(), bas: t.HatBaslangic, son: t.HatBitis, ist: t.ist, sefer: t.sefer }));
const m = JSON.stringify(cikti); fs.writeFileSync('uygulama/ag.json', m); console.log('ag.json', (m.length / 1024).toFixed(0), 'KB | hat', Object.keys(cikti.hat).length, 'yok', yok.length, yok.slice(0, 12).join(' '), '| durak', K.length, '| atanan', atanan, '/', aday, '| eksik hat', eksik.length, eksik.sort((a, b) => b[1] - a[1]).slice(0, 14).map(e => e.join(':')).join(' '));
