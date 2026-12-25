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
// Bütün hatlar: ekranın takip servisine gönderdiği yol verisiyle (uyg.js yolVeri) aynı yerler ve süreler bulunuyor mu; çıkma uyarısının denemesi için sefer örnekleri
{
  const { Ag, tabloAc } = await import('../uygulama/js/ag.js'), A = new Ag(JSON.parse(fs.readFileSync('uygulama/ag.json')), v, model), KX = Math.PI / 180 * 6371000 * Math.cos(38.55 * Math.PI / 180), KY = Math.PI / 180 * 6371000, H = [], hatlar = Object.keys(A.hatlar);
  for (let i = 0; i < 40; i++) {
    const h = i < 6 ? ['868', '658', '747', '757', '648', '750'][i] : hatlar[Math.floor(rs() * hatlar.length)], y = A.hatlar[h].yon[1] !== undefined && (i % 2 || A.hatlar[h].yon[2] === undefined) ? 1 : 2, d = A.desen[A.hatlar[h].yon[y]], yol = A.yol(h, y), k = `${h}-${y}`; if (!yol || yol.uz < 4000) continue;
    const m = model.tablo[k] ? model : { parca: model.parca, ag: null, tablo: { [k]: Array.from(tabloAc(model.genel[k])) }, yayilim: model.genelYay }, veri = { guz: yol.P.flatMap(p => p.map(Math.round)), durak: yol.durak.map(q => [q[1], q[2]]), tablo: m.tablo[k].map(x => +x.toFixed(4)), yay: m.yayilim, kalkis: A.kalkis(h, y, 1) };
    const nokta = []; for (let s = 0; s <= yol.uz; s += 100) { const [x, w] = yol.nokta(s); nokta.push([+(w / KY + 38.6).toFixed(6), +(x / KX + 27.08).toFixed(6)]); }
    const s0 = ars(0, yol.uz * .6), s1 = ars(s0 + 500, yol.uz), a = varis({ ...m, tablo: { [k]: veri.tablo } }, yol, 1798200000000, s0, s1), yer = [200, 1500, 3300].filter(s => s < yol.uz - 100).map(s => { const q = nokta[Math.round(s / 100)], w = yol.yer(q[0], q[1], s - 300); return [q[0], q[1], s - 300, w]; });
    const bin = d.S[Math.max(1, Math.floor(d.S.length * ars(.25, .8)))]; H.push({ hat: +h, yon: y, yol: veri, uz: yol.uz, s0, s1, v: [a.en, a.orta, a.gec], yer, nokta, bin });
  }
  fs.writeFileSync('android/app/build/hatlar.json', JSON.stringify(H)); console.log('hatlar.json', H.length, H.map(h => h.hat).join(' '));
}
// Birden çok yerde görünen otobüs: gerçek servis cevaplarında telefonun arka planı da ekranla aynı yeri seçiyor mu
{
  const zlib = await import('node:zlib'), { TekYer } = await import('../uygulama/js/hesap.js'), { Ag } = await import('../uygulama/js/ag.js'), A = new Ag(JSON.parse(fs.readFileSync('uygulama/ag.json')), v, model), T = new TekYer(), O = [];
  for (const q of JSON.parse(zlib.gunzipSync(fs.readFileSync('test/ornek/ham.json.gz')))) if (q.hat) {
    const G = new Map(), say = x => parseFloat(String(x).replace(',', '.')); for (const [id, y, kx, ky] of q.L) { const e = say(kx), b = say(ky); if (e > 37.8 && e < 39.5 && b > 26 && b < 28.7) { if (!G.has(id)) G.set(id, []); G.get(id).push([y === 1 ? 1 : 2, e, b]); } }
    const yolda = (y, e, b) => A.yol(q.hat, y)?.yer(e, b) != null; O.push({ hat: q.hat, t: q.t, ham: q.L.map(([a, b, c, d]) => ({ OtobusId: a, Yon: b, KoorX: c, KoorY: d })), sonuc: [...G].map(([id, K]) => ({ no: id, sira: T.sec(`${q.hat}/${id}`, K, yolda, q.t), yolda: K.map(k => yolda(...k)) })) });
  }
  fs.writeFileSync('android/app/build/tek.json', JSON.stringify(O)); console.log('tek.json', O.length, 'cevap', O.reduce((n, o) => n + o.sonuc.filter(s => s.yolda.length > 1).length, 0), 'birden çok yerde görünen');
}
