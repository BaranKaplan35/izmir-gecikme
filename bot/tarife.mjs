// Otobüslerin kalkış saatleri, günü gününe. ESHOT'un dosyasında önümüzdeki sekiz günün her günü için ayrı bir liste vardır: aynı tarife numarası altında art arda durur, SIRA yeniden 1'den başlayınca yeni güne geçilmiştir.
// Listeleri karıştırmak yanlış saat demektir: 26 Aralık 2026 dosyasında 1 Ocak cuma, hafta içi numarasıyla pazar saatlerini taşıyordu. Çıktı: cikti/tarife-ham.json
import fs from 'node:fs';
import { bekle } from './oku.mjs';
const DOSYA = 'https://openfiles.izmir.bel.tr/211488/docs/eshot-otobus-hareketsaatleri.csv', SERVIS = 'https://openapi.izmir.bel.tr/api/';
const coz = b => { try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1254').decode(b); } }, dk = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m + (h < 3 ? 1440 : 0); };
async function servis(y) { for (let d = 0; d < 4; d++) { try { const r = await fetch(SERVIS + y, { signal: AbortSignal.timeout(20000) }); if (r.status === 204) return []; if (r.ok) return await r.json(); } catch { /* yeniden */ } await bekle(2500 * (d + 1)); } return null; }

let metin = null, dosya = null; for (let d = 0; d < 5 && !metin; d++) { if (d) await bekle(8000 * d); try { const r = await fetch(DOSYA, { signal: AbortSignal.timeout(120000) }); if (r.ok) { metin = coz(await r.arrayBuffer()).replace(/^\uFEFF/, ''); dosya = r.headers.get('last-modified'); } else console.log('dosya', r.status); } catch (e) { console.log('dosya', e.message); } }
if (!metin) throw new Error('hareket saatleri indirilemedi');
const S = metin.split(/\r?\n/).filter(Boolean), ay = S[0].includes(';') ? ';' : ',', B = S[0].split(ay).map(x => x.replace(/"/g, '').trim()), K = ad => { const i = B.indexOf(ad); if (i < 0) throw new Error('sütun yok: ' + ad + ' / ' + B.join()); return i; }, kH = K('HAT_NO'), kT = K('TARIFE_ID'), kG = K('GIDIS_SAATI'), kD = K('DONUS_SAATI'), kS = K('SIRA');
/** blok: bir hattın bir günü. [kaç gün üst üste aynı, gidiş dakikaları, dönüş dakikaları] */
const hat = {}, ac = {}, kapat = k => { const b = ac[k]; if (!b) return; const [h, t] = k.split('|'), al = c => [...c].sort((x, y) => x - y), L = ((hat[h] ??= {})[t] ??= []), y = [1, al(b.g), al(b.d)], o = L[L.length - 1]; if (o && o[1].join() === y[1].join() && o[2].join() === y[2].join()) o[0]++; else L.push(y); delete ac[k]; };
for (const s of S.slice(1)) { const R = s.split(ay).map(x => x.replace(/"/g, '').trim()), k = `${R[kH]}|${R[kT]}`, sira = +R[kS]; if (!R[kH] || !R[kT]) continue; if (ac[k] && sira <= ac[k].sira) kapat(k); const b = (ac[k] ??= { g: new Set(), d: new Set(), sira: 0 }); b.sira = sira; if (/^\d\d:\d\d/.test(R[kG])) b.g.add(dk(R[kG])); if (/^\d\d:\d\d/.test(R[kD])) b.d.add(dk(R[kD])); }
for (const k of Object.keys(ac)) kapat(k);
const tramvay = {}; for (const h of (await servis('tramvay/hatlar')) || []) { await bekle(1300); const s = await servis('tramvay/seferler/' + h.HatId); if (s?.length) tramvay[h.HatId] = s.map(x => [x.TarifeId, dk(x.BaslangicSaati), dk(x.BitisSaati), x.Aralik]); }
fs.mkdirSync('cikti', { recursive: true }); fs.writeFileSync('cikti/tarife-ham.json', JSON.stringify({ tarih: new Date().toISOString(), dosya: dosya && new Date(dosya).toISOString(), satir: S.length - 1, hat, tramvay }));
const say = {}; for (const h in hat) for (const t in hat[h]) { const k = `${t}: ${hat[h][t].map(b => b[0]).join('+')}`; say[k] = (say[k] || 0) + 1; }
console.log('dosya', dosya, 'satır', S.length - 1, 'hat', Object.keys(hat).length, 'tramvay', Object.keys(tramvay).length, '| gün dizilişleri', JSON.stringify(Object.fromEntries(Object.entries(say).sort((a, b) => b[1] - a[1]).slice(0, 30))));
