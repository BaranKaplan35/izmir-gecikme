// Arka plan hesabının (Kotlin) ekran hesabıyla (JS) aynı olduğunu denetlemek için beklenen değerleri yazar
import fs from 'node:fs'; import { Yol, zaman, saatYaz, trenler, metroAralik, varis, sonHiz, ihtimal } from '../uygulama/js/hesap.js';
const v = JSON.parse(fs.readFileSync('uygulama/veri.json')), model = { ...JSON.parse(fs.readFileSync('uygulama/model.json')) }; let r = 7; const rs = () => (r = (r * 48271) % 2147483647) / 2147483647, ars = (a, b) => a + (b - a) * rs();
const W = [[18, 16], [16], [16, 8], [8], [8, 3], [3]].map(([a, b]) => (b ? Array.from({ length: a }, () => Array.from({ length: b }, () => ars(-.6, .6))) : Array.from({ length: a }, () => ars(-.2, .2)))), modelAg = { ...model, ag: W }, o = [];
for (let i = 0; i < 160; i++) {
  const k = ['602-1', '602-2', '748-1', '748-2', '749-1', '749-2', '800-1', '800-2'][i % 8], [h, y] = k.split('-'), yol = new Yol(h, y, v.hat[h].yon[y]), t = Math.round(Date.UTC(2026, 11, 20 + (i % 9), 0, 0) + ars(0, 864e5)), s0 = ars(0, yol.uz * .8), s1 = ars(s0, yol.uz), pay = ars(-5, 25);
  const iz = []; let ti = t - ars(100, 500) * 1000, si = Math.max(0, s0 - ars(500, 4000)); for (let j = 0; j < 6; j++) { iz.push([Math.round(ti), si]); ti += (t - ti) / (6 - j); si += (s0 - si) / (6 - j); }
  const hv = m => { const a = varis(m, yol, t, s0, s1, sonHiz(m, yol, iz)); return [a.en, a.orta, a.gec]; }, V = hv(model), VA = hv(modelAg), P = [V, VA].map(a => ihtimal({ en: a[0] / 60, orta: a[1] / 60, gec: a[2] / 60 }, pay));
  const yer = yol.durak.filter((_, j) => j % 5 === i % 5).map(d => { const e = d[3] / 1e5 + ars(-.0009, .0009), b = d[4] / 1e5 + ars(-.0009, .0009), on = rs() < .5 ? null : d[2] - ars(-100, 900); return [e, b, on, yol.yer(e, b, on)]; });
  const z = zaman(t), ist = [4, 5, 6, 9, 34, 1][i % 6], taraf = i % 2 ? 'g' : 'k';
  o.push({ k, t, uz: yol.uz, s0, s1, iz, v: V, va: VA, pay, p: P, yer, dk: z.dk, tarife: z.tarife, saat: saatYaz(z.dk), ist, taraf, tren: trenler(v.izban, ist, taraf).map(x => [x.dk, x.son]), metro: metroAralik(v.metro, z.tarife, z.dk), kalkis: v.hat[h].kalkis[z.tarife][y] });
}
fs.mkdirSync('android/app/build', { recursive: true }); fs.writeFileSync('android/app/build/denk.json', JSON.stringify({ model, modelAg, o })); console.log('denk.json', o.length);
