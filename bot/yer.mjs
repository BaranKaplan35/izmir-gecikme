// İzmir'de insanların gitmek istediği yerler: hastane, üniversite, okul, AVM, kurum, müze, park, plaj, mahalle (OpenStreetMap, ODbL). Çıktı: cikti/yer.json
// Uygulamada "Nereye?" kutusuna durak adı bilmeyen biri de gideceği yerin adını yazabilsin diye.
import fs from 'node:fs';
const uclar = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'], bekle = ms => new Promise(r => setTimeout(r, ms));
async function sor(q, ad) {
  for (let tur = 0; tur < 8; tur++) for (const u of uclar) { if (tur) await bekle(15000); try { const r = await fetch(u, { method: 'POST', body: new URLSearchParams({ data: q }), headers: { 'user-agent': 'izmir-gecikme (github.com/BaranKaplan35/izmir-gecikme)' }, signal: AbortSignal.timeout(240000) }); console.log(ad, u, r.status); if (r.ok) return (await r.json()).elements; } catch (e) { console.log(ad, u, String(e)); } }
  throw new Error(ad);
}

const S = {
  saglik: `nwr(area.a)[amenity~"^(hospital|clinic|doctors|nursing_home)$"][name];nwr(area.a)[healthcare~"^(hospital|clinic|centre|rehabilitation|dialysis)$"][name];`,
  egitim: `nwr(area.a)[amenity~"^(university|college|school|kindergarten|library|research_institute|language_school|music_school)$"][name];nwr(area.a)[office~"^(educational_institution|research)$"][name];nwr(area.a)[building~"^(university|college)$"][name];`,
  kurum: `nwr(area.a)[amenity~"^(courthouse|townhall|police|post_office|public_building|prison|fire_station|community_centre|social_facility|social_centre)$"][name];nwr(area.a)[office~"^(government|administrative|employment_agency|tax|diplomatic|water_utility|energy_supplier)$"][name];nwr(area.a)[government][name];`,
  gezi: `nwr(area.a)[amenity~"^(theatre|cinema|arts_centre|marketplace|bus_station|ferry_terminal|conference_centre|exhibition_centre|events_venue|planetarium)$"][name];nwr(area.a)[tourism~"^(museum|attraction|zoo|theme_park|gallery|aquarium|viewpoint|hotel|hostel)$"][name];nwr(area.a)[historic~"^(castle|archaeological_site|monument|ruins|fort|tower|building|mosque|church)$"][name];nwr(area.a)[natural=beach][name];nwr(area.a)[aeroway~"^(aerodrome|terminal)$"][name];nwr(area.a)[amenity=place_of_worship][name][wikidata];`,
  spor: `nwr(area.a)[leisure~"^(stadium|sports_centre|sports_hall|park|water_park|marina|nature_reserve|beach_resort|ice_rink)$"][name];`,
  alis: `nwr(area.a)[shop~"^(mall|department_store|wholesale)$"][name];nwr(area.a)[shop~"^(furniture|doityourself|sports|electronics)$"][name][brand];nwr(area.a)[landuse~"^(industrial|cemetery|retail|commercial)$"][name];nwr(area.a)[building~"^(retail|commercial|office)$"][name];`,
  semt: `node(area.a)[place~"^(suburb|neighbourhood|quarter|village|town|city|square|hamlet|locality)$"][name];nwr(area.a)[place=square][name];way(area.a)[highway=pedestrian][name][name!~"^[0-9/ ]+(\\. ?)?(sokak|sokağı|sk|sk.)?$",i];`,
};
const n5 = x => Math.round(x * 1e5) / 1e5, tut = ['name', 'name:tr', 'alt_name', 'short_name', 'old_name', 'official_name', 'loc_name', 'amenity', 'healthcare', 'shop', 'tourism', 'leisure', 'historic', 'natural', 'office', 'government', 'landuse', 'aeroway', 'highway', 'place', 'building', 'brand', 'religion', 'isced:level', 'operator', 'wikidata', 'addr:district', 'emergency', 'admin_level'];
const C = [];
for (const [ad, q] of Object.entries(S)) {
  const L = await sor(`[out:json][timeout:200];area["name"="İzmir"]["admin_level"="4"]->.a;(${q});out tags bb qt;`, ad); console.log(ad, L.length);
  for (const o of L) { const k = o.bounds, e = o.lat ?? (k && (k.minlat + k.maxlat) / 2), b = o.lon ?? (k && (k.minlon + k.maxlon) / 2); if (!e) continue; const t = {}; for (const k of tut) if (o.tags[k]) t[k] = o.tags[k]; C.push({ i: o.type[0] + o.id, g: ad, e: n5(e), b: n5(b), ...(k ? { k: [n5(k.minlat), n5(k.minlon), n5(k.maxlat), n5(k.maxlon)] } : {}), t }); }
  await bekle(4000);
}
fs.mkdirSync('cikti', { recursive: true }); fs.writeFileSync('cikti/yer.json', JSON.stringify(C)); console.log('toplam', C.length);
