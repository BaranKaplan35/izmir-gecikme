// Uygulamadaki sade haritanın zemini: kıyı, nehir, ana yollar, ray hatları ve semt adları.
// Kaynak: OpenStreetMap (ODbL). Çizim için sadeleştirilip sabit/zemin.json dosyasına yazılır.
import fs from 'node:fs';
const K = [38.375, 26.93, 38.815, 27.275];   // güney, batı, kuzey, doğu
const S = `[out:json][timeout:170][bbox:${K.join()}];
(way[highway~"^(motorway|trunk|primary|secondary)$"];way[railway~"^(rail|light_rail|subway)$"][!service];way[natural=coastline];way[waterway=river];
way[natural=water][!intermittent];relation[natural=water];node[place~"^(town|suburb|village|neighbourhood|quarter)$"];);out geom qt;`;
const uclar = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
let j;
// Sunucular yoğun olunca 502/504 veriyor; araya bekleme koyup sırayla dene
for (let tur = 0; tur < 7 && !j; tur++) for (const u of uclar) {
  if (tur) await new Promise(r => setTimeout(r, 15000));
  try {
    const r = await fetch(u, { method: 'POST', body: new URLSearchParams({ data: S }), headers: { 'user-agent': 'izmir-gecikme (github.com/BaranKaplan35/izmir-gecikme)' }, signal: AbortSignal.timeout(200000) });
    console.log(u, r.status); if (r.ok) { j = await r.json(); break; }
  } catch (e) { console.log(u, String(e)); }
}
if (!j) process.exit(1);
console.log('oge', j.elements.length);
// Douglas-Peucker, metre cinsinden
const mx = b => (b - 27.08) * 87000, my = e => (e - 38.6) * 111000;
function sade(p, t) {
  if (p.length < 3) return p;
  const tut = new Uint8Array(p.length); tut[0] = tut[p.length - 1] = 1; const y = [[0, p.length - 1]];
  while (y.length) {
    const [a, b] = y.pop(); let en = 0, k = -1; const ax = mx(p[a][1]), ay = my(p[a][0]), dx = mx(p[b][1]) - ax, dy = my(p[b][0]) - ay, L = dx * dx + dy * dy;
    for (let i = a + 1; i < b; i++) { const px = mx(p[i][1]) - ax, py = my(p[i][0]) - ay; let u = L ? (px * dx + py * dy) / L : 0; u = Math.max(0, Math.min(1, u)); const d = Math.hypot(px - u * dx, py - u * dy); if (d > en) { en = d; k = i; } }
    if (en > t) { tut[k] = 1; y.push([a, k], [k, b]); }
  }
  return p.filter((_, i) => tut[i]);
}
const n5 = x => Math.round(x * 1e5) / 1e5, geo = g => g.filter(Boolean).map(q => [q.lat, q.lon]);
/** Uçları birbirine değen parçaları birleştirir */
function ekle(P) {
  const L = P.map(p => p.slice()), anah = q => q[0].toFixed(6) + ',' + q[1].toFixed(6); let oldu = true;
  while (oldu) { oldu = false; const B = new Map(); L.forEach((p, i) => { if (p) { const k = anah(p[0]); if (!B.has(k)) B.set(k, i); } });
    for (let i = 0; i < L.length; i++) { if (!L[i]) continue; const k = B.get(anah(L[i].at(-1))); if (k !== undefined && k !== i && L[k]) { L[i].push(...L[k].slice(1)); L[k] = null; oldu = true; B.delete(anah(L[i].at(-1))); } } }
  return L.filter(Boolean);
}
const G = { kiyi: [], nehir: [], su: [], yol1: [], yol2: [], yol3: [], ray: [] }, yer = [];
for (const o of j.elements) {
  const t = o.tags || {};
  if (o.type === 'node') { yer.push([t['name:tr'] || t.name, n5(o.lat), n5(o.lon), t.place]); continue; }
  if (o.type === 'relation') { for (const m of o.members || []) if (m.geometry && m.role !== 'inner') G.su.push(geo(m.geometry)); continue; }
  if (!o.geometry) continue; const p = geo(o.geometry);
  if (t.natural === 'coastline') G.kiyi.push(p); else if (t.waterway) G.nehir.push(p); else if (t.natural === 'water') G.su.push(p);
  else if (t.railway) G.ray.push(p); else if (/motorway|trunk/.test(t.highway)) G.yol1.push(p); else if (t.highway === 'primary') G.yol2.push(p); else if (t.highway === 'secondary') G.yol3.push(p);
}
const T = { kiyi: 25, nehir: 25, su: 25, yol1: 12, yol2: 12, yol3: 15, ray: 8 }, C = {};
for (const k in G) C[k] = ekle(G[k]).map(p => sade(p, T[k])).filter(p => p.length > 1).map(p => p.flatMap(q => [n5(q[0]), n5(q[1])]));
C.yer = yer.filter(y => y[0]); C.kutu = K; C.kaynak = '© OpenStreetMap katkıcıları';
fs.mkdirSync('sabit', { recursive: true }); const m = JSON.stringify(C); fs.writeFileSync('sabit/zemin.json', m);
console.log(m.length, Object.fromEntries(Object.entries(C).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, v.length])));
