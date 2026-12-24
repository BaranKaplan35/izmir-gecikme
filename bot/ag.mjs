// Bütün İzmir otobüs ağını indirir: durak, güzergâh, kalkış saatleri; ayrıca tramvay. Çıktı: cikti/ag-ham.json
// Kaynak: İzmir Büyükşehir Belediyesi Açık Veri Portalı (CC BY 4.0)
import fs from 'node:fs';
import { bekle } from './oku.mjs';
const DOSYA = 'https://openfiles.izmir.bel.tr/211488/docs/eshot-otobus-', SERVIS = 'https://openapi.izmir.bel.tr/api/';
const coz = b => { try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1254').decode(b); } };
function csv(m) {
  m = m.replace(/^\uFEFF/, ''); const ilk = m.slice(0, m.indexOf('\n')), ay = (ilk.match(/;/g) || []).length > (ilk.match(/,/g) || []).length ? ';' : ',', S = []; let a = '', r = [], t = false;
  for (let i = 0; i < m.length; i++) { const c = m[i]; if (t) { if (c === '"') { if (m[i + 1] === '"') { a += '"'; i++; } else t = false; } else a += c; } else if (c === '"') t = true; else if (c === ay) { r.push(a); a = ''; } else if (c === '\n') { r.push(a.replace(/\r$/, '')); S.push(r); r = []; a = ''; } else a += c; }
  if (a || r.length) { r.push(a); S.push(r); } const B = S.shift().map(x => x.trim()); return S.filter(x => x.length > 1).map(x => Object.fromEntries(B.map((b, i) => [b, (x[i] ?? '').trim()])));
}
async function indir(ad) { for (let d = 0; d < 4; d++) { try { const r = await fetch(DOSYA + ad + '.csv', { signal: AbortSignal.timeout(120000) }); if (r.ok) return csv(coz(await r.arrayBuffer())); console.log(ad, r.status); } catch (e) { console.log(ad, e.message); } await bekle(4000); } throw new Error(ad + ' indirilemedi'); }
async function servis(y) { for (let d = 0; d < 4; d++) { try { const r = await fetch(SERVIS + y, { signal: AbortSignal.timeout(20000) }); if (r.status === 204) return []; if (r.ok) return await r.json(); } catch { /* yeniden */ } await bekle(2500 * (d + 1)); } return null; }
const n = x => +String(x).replace(',', '.'), dk = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m + (h < 3 ? 1440 : 0); };
const Q = Math.PI / 180, mx = b => (b - 27.08) * Q * 6371000 * Math.cos(38.4 * Q), my = e => (e - 38.6) * Q * 6371000;
function sade(p, t) { const tut = new Uint8Array(p.length); tut[0] = tut[p.length - 1] = 1; const y = [[0, p.length - 1]]; while (y.length) { const [a, b] = y.pop(); let en = 0, k = -1; const ax = mx(p[a][1]), ay = my(p[a][0]), dx = mx(p[b][1]) - ax, dy = my(p[b][0]) - ay, L = dx * dx + dy * dy; for (let i = a + 1; i < b; i++) { const px = mx(p[i][1]) - ax, py = my(p[i][0]) - ay, u = Math.max(0, Math.min(1, L ? (px * dx + py * dy) / L : 0)), d = Math.hypot(px - u * dx, py - u * dy); if (d > en) { en = d; k = i; } } if (en > t) { tut[k] = 1; y.push([a, k], [k, b]); } } return p.filter((_, i) => tut[i]); }

const hatlar = await indir('hatlari'), duraklar = await indir('duraklari'), guz = await indir('hat-guzergahlari'), kal = await indir('hareketsaatleri');
const G = {}; for (const g of guz) ((G[g.HAT_NO] ??= {})[g.YON] ??= []).push([n(g.ENLEM), n(g.BOYLAM)]);
let once = 0, son = 0; for (const h in G) for (const y in G[h]) { const P = G[h][y].filter((p, i, A) => p[0] && p[1] && (!i || p[0] !== A[i - 1][0] || p[1] !== A[i - 1][1])); once += P.length; const S = P.length > 1 ? sade(P, 4) : P; son += S.length; G[h][y] = S.flatMap(p => [Math.round(p[0] * 1e5), Math.round(p[1] * 1e5)]); }
const K = {}; for (const k of kal) for (const [y, a] of [[1, 'GIDIS_SAATI'], [2, 'DONUS_SAATI']]) if (/^\d\d:\d\d/.test(k[a])) (((K[k.HAT_NO] ??= {})[k.TARIFE_ID] ??= {})[y] ??= new Set()).add(dk(k[a].slice(0, 5)));
for (const h in K) for (const t in K[h]) for (const y in K[h][t]) K[h][t][y] = [...K[h][t][y]].sort((a, b) => a - b);
const ag = { tarih: new Date().toISOString(), hatlar: hatlar.map(h => [h.HAT_NO, h.HAT_ADI, h.GUZERGAH_ACIKLAMA, h.HAT_BASLANGIC, h.HAT_BITIS, h.ACIKLAMA]), duraklar: duraklar.map(d => [+d.DURAK_ID, d.DURAK_ADI, Math.round(n(d.ENLEM) * 1e5), Math.round(n(d.BOYLAM) * 1e5), d.DURAKTAN_GECEN_HATLAR]), guzergah: G, kalkis: K, tramvay: [] };
for (const h of (await servis('tramvay/hatlar')) || []) { await bekle(1300); const i = await servis('tramvay/istasyonlar/' + h.HatId); await bekle(1300); const s = await servis('tramvay/seferler/' + h.HatId); ag.tramvay.push({ ...h, ist: (i || []).map(x => [x.IstasyonId, x.Adi, Math.round(n(x.Enlem) * 1e5), Math.round(n(x.Boylam) * 1e5)]), sefer: (s || []).map(x => [x.TarifeId, dk(x.BaslangicSaati), dk(x.BitisSaati), x.Aralik]) }); }
// Vapur: iskeleler ve her iskele çiftinin kalkış-varış saatleri (gün tipi 1 hafta içi, 2 cumartesi, 3 pazar)
const isk = ((await servis('izdeniz/iskeleler')) || []).filter(i => i.AktifMi); await bekle(1300);
ag.vapur = { iskele: isk.map(i => [i.IskeleId, i.Adi, Math.round(n(i.Enlem) * 1e5), Math.round(n(i.Boylam) * 1e5)]), sefer: {} };
const vapur = async (a, b, g) => { const j = await servis(`izdeniz/vapursaatleri/${a}/${b}/${g}/1`); await bekle(1250); const O = []; for (const h of Array.isArray(j) ? j : []) for (const s of h.seferSatirlari || []) { if (s.IptalMi) continue; const T = s.seferSaatleri || [], k = T[0]?.KalkisSaati, v = T.at(-1)?.VarisSaati; if (k && v) O.push([dk(k), dk(v)]); } return O.sort((x, y) => x[0] - y[0]); };
for (const a of isk) for (const b of isk) { if (a.IskeleId === b.IskeleId) continue; const k = `${a.IskeleId}-${b.IskeleId}`, S = await vapur(a.IskeleId, b.IskeleId, 1); if (!S.length) continue; ag.vapur.sefer[k] = { 1: S, 2: await vapur(a.IskeleId, b.IskeleId, 2), 3: await vapur(a.IskeleId, b.IskeleId, 3) }; }
console.log('vapur', isk.length, 'iskele', Object.entries(ag.vapur.sefer).map(([k, v]) => `${k}:${v[1].length}/${v[2].length}/${v[3].length}`).join(' '));
fs.mkdirSync('cikti', { recursive: true }); const m = JSON.stringify(ag); fs.writeFileSync('cikti/ag-ham.json', m); console.log('hat', ag.hatlar.length, 'durak', ag.duraklar.length, 'yol', Object.keys(G).length, 'nokta', once, '->', son, 'kalkışı olan hat', Object.keys(K).length, 'tramvay', ag.tramvay.map(t => t.ist.length + '/' + t.sefer.length).join(' '), 'boy', m.length);
