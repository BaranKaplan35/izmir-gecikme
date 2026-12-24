// Bütün İzmir için kaba zemin ve ilçe sınırları (OpenStreetMap, ODbL). Çıktı: cikti/il.json
// Uygulama bununla haritanın uzak kısımlarını çizer ve her durağın hangi ilçede olduğunu bilir.
import fs from 'node:fs';
const K = [37.82, 26.12, 39.45, 28.6], uclar = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'], bekle = ms => new Promise(r => setTimeout(r, ms));
async function sor(q, ad) {
  for (let tur = 0; tur < 8; tur++) for (const u of uclar) { if (tur) await bekle(15000); try { const r = await fetch(u, { method: 'POST', body: new URLSearchParams({ data: q }), headers: { 'user-agent': 'izmir-gecikme (github.com/BaranKaplan35/izmir-gecikme)' }, signal: AbortSignal.timeout(240000) }); console.log(ad, u, r.status); if (r.ok) return (await r.json()).elements; } catch (e) { console.log(ad, u, String(e)); } }
  throw new Error(ad);
}
const mx = b => (b - 27.08) * 87000, my = e => (e - 38.6) * 111000, n5 = x => Math.round(x * 1e5) / 1e5, geo = g => g.filter(Boolean).map(q => [q.lat, q.lon]);
function sade(p, t) { if (p.length < 3) return p; const tut = new Uint8Array(p.length); tut[0] = tut[p.length - 1] = 1; const y = [[0, p.length - 1]]; while (y.length) { const [a, b] = y.pop(); let en = 0, k = -1; const ax = mx(p[a][1]), ay = my(p[a][0]), dx = mx(p[b][1]) - ax, dy = my(p[b][0]) - ay, L = dx * dx + dy * dy; for (let i = a + 1; i < b; i++) { const px = mx(p[i][1]) - ax, py = my(p[i][0]) - ay; let u = L ? (px * dx + py * dy) / L : 0; u = Math.max(0, Math.min(1, u)); const d = Math.hypot(px - u * dx, py - u * dy); if (d > en) { en = d; k = i; } } if (en > t) { tut[k] = 1; y.push([a, k], [k, b]); } } return p.filter((_, i) => tut[i]); }
const an = q => q[0].toFixed(6) + ',' + q[1].toFixed(6);
/** Uçları değen parçaları birleştirir; ters: yönü önemsiz çizgilerde (sınır) ters çevirerek de ekler */
function ekle(P, ters) {
  const L = P.map(p => p.slice()); let oldu = true;
  while (oldu) { oldu = false; const B = new Map(), S = new Map(); L.forEach((p, i) => { if (p) { B.set(an(p[0]), i); S.set(an(p.at(-1)), i); } });
    for (let i = 0; i < L.length; i++) { if (!L[i] || an(L[i][0]) === an(L[i].at(-1))) continue; const u = an(L[i].at(-1)); let k = B.get(u); if (k !== undefined && k !== i && L[k]) { L[i].push(...L[k].slice(1)); L[k] = null; oldu = true; break; } k = S.get(u); if (ters && k !== undefined && k !== i && L[k]) { L[i].push(...L[k].slice(0, -1).reverse()); L[k] = null; oldu = true; break; } } }
  return L.filter(Boolean);
}
const Z = await sor(`[out:json][timeout:200][bbox:${K.join()}];(way[highway~"^(motorway|trunk|primary)$"];way[railway~"^(rail|light_rail|subway)$"][!service];way[natural=coastline];node[place~"^(city|town|suburb|village|island)$"];);out geom qt;`, 'zemin');
const I = await sor(`[out:json][timeout:200];area["name"="İzmir"]["admin_level"="4"]->.a;relation(area.a)["admin_level"="6"]["boundary"="administrative"];out geom;`, 'ilçe');
const G = { kiyi: [], yol1: [], yol2: [], ray: [] }, yer = [];
for (const o of Z) { const t = o.tags || {}; if (o.type === 'node') { if (t.name) yer.push([t['name:tr'] || t.name, n5(o.lat), n5(o.lon), t.place, +t.population || 0]); continue; } if (!o.geometry) continue; const p = geo(o.geometry); (t.natural ? G.kiyi : t.railway ? G.ray : /motorway|trunk/.test(t.highway) ? G.yol1 : G.yol2).push(p); }
const T = { kiyi: 45, yol1: 40, yol2: 45, ray: 30 }, C = { kutu: K, kaynak: '© OpenStreetMap katkıcıları' }, du = p => p.flatMap(q => [n5(q[0]), n5(q[1])]);
for (const k in G) C[k] = ekle(G[k]).map(p => sade(p, T[k])).filter(p => p.length > 1).map(du);
C.yer = yer; C.ilce = I.map(r => ({ ad: r.tags['name:tr'] || r.tags.name, halka: ekle(r.members.filter(m => m.type === 'way' && m.role !== 'inner' && m.geometry).map(m => geo(m.geometry)), true).map(p => sade(p, 60)).filter(p => p.length > 8).map(du) }));
fs.mkdirSync('cikti', { recursive: true }); const m = JSON.stringify(C); fs.writeFileSync('cikti/il.json', m);
console.log(m.length, Object.fromEntries(Object.entries(C).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, v.length])), C.ilce.map(i => `${i.ad}:${i.halka.length}/${i.halka.reduce((t, h) => t + h.length / 2, 0)}`).join(' '));
