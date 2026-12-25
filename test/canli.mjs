// Canlı servisin gerçek cevaplarıyla (25 Aralık sabahı, 20 hat ve 10 durak): birden çok yerde görünen otobüsün gerçek yeri doğru bulunuyor mu, durak panosunda her otobüs bir kez mi.  node test/canli.mjs
globalThis.window = globalThis; globalThis.document = { hidden: true, addEventListener() {} };
const fs = (await import('node:fs')).default, zlib = (await import('node:zlib')).default, { Ag } = await import('../uygulama/js/ag.js'), { Canli } = await import('../uygulama/js/canli.js'), { TekYer, xy } = await import('../uygulama/js/hesap.js');
const oku = a => JSON.parse(fs.readFileSync(new URL('../uygulama/' + a, import.meta.url))), A = new Ag(oku('ag.json'), oku('veri.json'), oku('model.json')), H = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('./ornek/ham.json.gz', import.meta.url)))), say = v => parseFloat(String(v).replace(',', '.'));
let hata = 0; const bak = (ad, iyi, ek = '') => { if (!iyi) hata++; console.log(iyi ? 'tamam' : 'HATA ', ad, ek); };
/** Bir hattın cevabı -> {otobüs: [[yön, enlem, boylam], ...]} */
export const ayir = q => { const G = new Map(); for (const [id, y, kx, ky] of q.L) { const e = say(kx), b = say(ky); if (e > 37.8 && e < 39.5 && b > 26 && b < 28.7) { if (!G.has(id)) G.set(id, []); G.get(id).push([y === 1 ? 1 : 2, e, b]); } } return G; };
{ // 1. Gerçek yer kuralı; durak ucu her otobüsün tek ve doğru yerini verdiği için denetleyici
  const T = new TekYer(), son = new Map(); let top = 0, cok = 0, karar = 0, tut = 0, kars = 0, cTut = 0, cKars = 0;
  for (const q of H) if (q.hat) for (const [id, L] of ayir(q)) { const an = `${q.hat}/${id}`, c = T.sec(an, L, (y, e, b) => A.yol(q.hat, y)?.yer(e, b) != null, q.t); top++; if (L.length > 1) { cok++; if (c >= 0) karar++; } son.set(an, { t: q.t, k: L[c], n: L.length }); }
    else for (const r of q.ham) { const s = son.get(`${r.HatNumarasi}/${r.OtobusId}`); if (!s?.k) continue; const [x, y] = xy(say(r.KoorX), say(r.KoorY)), [u, v] = xy(s.k[1], s.k[2]), iyi = Math.hypot(x - u, y - v) < 400 + (q.t - s.t) / 50; kars++; tut += iyi; if (s.n > 1) { cKars++; cTut += iyi; } }
  bak(`birden çok yerde görünen otobüslerin gerçek yeri bulunuyor (${top} otobüsün ${cok} tanesi böyle)`, karar / cok > 0.95, `${karar}/${cok}`); bak('bulunan yer, durak ucunun verdiğiyle aynı', tut / kars > 0.95 && cTut === cKars, `${tut}/${kars}, birden çok yerde görünenlerde ${cTut}/${cKars}`);
}
{ // 2. Durak panosu
  const C = new Canli((h, y) => A.yol(h, y), () => {}); let ham = 0, pano = 0, cift = 0, eksik = 0; for (const q of H) if (q.durak) { C.durakIsle(q.durak, q.ham, q.t); const L = C.durak[q.durak].L; ham += q.ham.length; pano += L.length; cift += L.filter(o => o.id >= 22500 && o.id < 23000).length; const asil = new Set(q.ham.filter(r => !(r.OtobusId >= 22500 && r.OtobusId < 23000)).map(r => r.OtobusId)); eksik += [...asil].filter(i => !L.some(o => o.id === i)).length; } else C.isle(q.hat, q.L.map(([a, b, c, d]) => ({ OtobusId: a, Yon: b, KoorX: c, KoorY: d })), q.t);
  bak('durak panosunda her otobüs bir kez', cift <= 2, `${ham} satırdan ${pano} otobüs, ikinci cihaz ${cift}`); bak('yoldaki otobüs panodan düşmüyor', eksik / pano < 0.08, `${eksik} eksik`);
}
console.log(hata ? `${hata} HATA` : 'canlı testleri tamam'); process.exitCode = hata ? 1 : 0;
