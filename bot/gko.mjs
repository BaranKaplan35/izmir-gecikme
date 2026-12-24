// "Gittiğin Kadar Öde" hatlarının (mesafeli tarife) resmî durak sırası, ESHOT'un ücret hesaplama sayfasından. Çıktı: cikti/gko.json
// Durakları güzergâha yerleştiren araclar/ag.mjs bu listelerle hem düzeltilir hem sınanır.
import fs from 'node:fs';
import { bekle } from './oku.mjs';
const U = 'https://www.eshot.gov.tr/tr/GittiginKadarOde/288', B = { 'user-agent': 'izmir-gecikme (github.com/BaranKaplan35/izmir-gecikme)' };
const sec = (m, id) => [...((m.match(new RegExp(`<select[^>]*id="${id}"[\\s\\S]*?</select>`)) || [''])[0]).matchAll(/<option[^>]*value="(\d+)"/g)].map(x => +x[1]);
const m = await (await fetch(U, { headers: B, signal: AbortSignal.timeout(30000) })).text(), H = sec(m, 'drpHatlar'), O = {}; console.log('hat', H.length);
for (const h of H) for (const y of [1, 2]) { await bekle(1500); try { const r = await fetch(U, { method: 'POST', headers: B, body: new URLSearchParams({ 'SeciliHat.HatNo': h, btnYon: y }), signal: AbortSignal.timeout(30000) }), S = sec(await r.text(), 'drpBinisDuraklar'); if (S.length > 1) O[`${h}-${y}`] = S; } catch (e) { console.log(h, y, e.message); } }
fs.mkdirSync('cikti', { recursive: true }); if (Object.keys(O).length) fs.writeFileSync('cikti/gko.json', JSON.stringify(O)); console.log('yön', Object.keys(O).length);
