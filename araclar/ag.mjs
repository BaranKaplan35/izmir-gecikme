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
const kul = new Set();
for (const h of ham.hatlar.sort((a, b) => a[0] - b[0])) {
  const no = h[0], g = ham.guzergah[no], k = ham.kalkis[no]; if (!g || !k) { yok.push(no); continue; }
  const dur = gecen[no] || [], o = { ad: baslik(h[1]), y: {}, k: {} }, bulundu = new Set();
  for (const y of ['1', '2']) {
    if (!g[y] || g[y].length < 6) continue;
    const v = veri.hat[no]?.yon[y]; let S, P;
    if (v) { P = cift(v.guz); S = v.durak.map(d => ({ id: d[0], s: d[2] })); }
    else {
      const P0 = cift(g[y]), C0 = uz(P0); P = sade(P0, 9); const C = uz(P), oran = C.at(-1) / C0.at(-1); S = [];
      for (const d of dur) { const e = d[2] / 1e5, b = d[3] / 1e5, a = degen(P0, C0, e, b, 45).filter(z => z.yan < 1.5); if (a.length) { const z = a.reduce((p, q) => (q.d < p.d ? q : p)); S.push({ id: d[0], s: Math.round(z.s * oran) }); } }
      for (const [uc, s] of [[P[0], 0], [P.at(-1), C.at(-1)]]) { const y = dur.map(d => ({ d, m: Math.hypot(mx(d[3] / 1e5) - mx(uc[1]), my(d[2] / 1e5) - my(uc[0])) })).filter(z => z.m < 130).sort((a, b) => a.m - b.m)[0]; if (y && !S.some(z => Math.abs(z.s - s) < 200)) S.push({ id: y.d[0], s: Math.round(s) }); }
      S.sort((p, q) => p.s - q.s);
    }
    S = S.filter(z => sira.has(z.id)); if (S.length < 2) continue; for (const z of S) { bulundu.add(z.id); kul.add(z.id); }
    o.y[y] = { P, S, son: v ? v.son : kisa(y === '1' ? h[4] : h[3]) };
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
cikti.tramvay = ham.tramvay.filter(t => t.ist.length > 1).map(t => ({ no: t.HatId, ad: t.Adi.trim(), bas: t.HatBaslangic, son: t.HatBitis, ist: t.ist, sefer: t.sefer }));
const m = JSON.stringify(cikti); fs.writeFileSync('uygulama/ag.json', m); console.log('ag.json', (m.length / 1024).toFixed(0), 'KB | hat', Object.keys(cikti.hat).length, 'yok', yok.length, yok.slice(0, 12).join(' '), '| durak', K.length, '| atanan', atanan, '/', aday, '| eksik hat', eksik.length, eksik.sort((a, b) => b[1] - a[1]).slice(0, 14).map(e => e.join(':')).join(' '));
