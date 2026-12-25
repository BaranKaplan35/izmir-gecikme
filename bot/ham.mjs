// Servisin cevaplarını olduğu gibi saklar: sınama için. Birden çok yerde görünen otobüsler ve "durağa yaklaşanlar" ucu bununla incelendi.
import fs from 'node:fs';
import { bekle } from './oku.mjs';
const KOK = 'https://openapi.izmir.bel.tr/api/iztek/', HAT = [705, 818, 284, 295, 744, 835, 77, 121, 342, 751, 769, 776, 671, 171, 800, 868, 748, 90, 34, 202], DURAK = (process.env.DURAK || '').split(',').filter(Boolean).map(Number);
const al = async yol => { try { const r = await fetch(KOK + yol, { headers: { accept: 'application/json', origin: 'https://barankaplan35.github.io' }, signal: AbortSignal.timeout(15000) }); return { d: r.status, c: r.headers.get('access-control-allow-origin'), j: r.ok ? await r.json() : null }; } catch (e) { return { d: -1, h: String(e).slice(0, 80) }; } };
const O = [], TUR = +(process.env.TUR || 10);
for (let t = 0; t < TUR; t++) {
  const bas = Date.now();
  for (const h of HAT) { const q = await al('hatotobuskonumlari/' + h); O.push({ t: Date.now(), hat: h, d: q.d, c: q.c, L: (q.j?.HatOtobusKonumlari || []).map(o => [o.OtobusId, o.Yon, o.KoorX, o.KoorY]) }); await bekle(1150); }
  if (t % 3 === 0) for (const s of DURAK) { const q = await al('duragayaklasanotobusler/' + s); O.push({ t: Date.now(), durak: s, d: q.d, c: q.c, ham: q.j }); await bekle(1150); }
  console.log(t, O.length, O.slice(-3).map(o => o.d).join()); await bekle(Math.max(0, 45000 - (Date.now() - bas)));
}
fs.mkdirSync('cikti', { recursive: true }); fs.writeFileSync('cikti/ham.json', JSON.stringify(O));
