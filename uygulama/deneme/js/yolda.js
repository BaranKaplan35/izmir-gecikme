// Vapurdayım, trendeyim: saati belli araçta ne zaman ineceğin ve inince neye yetişeceğin. Bunların canlı yeri yayınlanmıyor, tarifeye bakılır.
import { $, el, yazi, dakika, saatEk, ikon, hatIsaret, kalkisSatiri } from './ortak.js';
import { saatYaz, zaman, xy } from './hesap.js';
import { tarifeGun, TUR } from './ag.js';
import { yonAnahtar, siklikDk } from './plan.js';
import { durakAd, buyuk, canliKoy } from './yolculuk.js';

let O, S = null, im = '';      // S: {p, bas: kalkış saniyesi, bin, in, gun: o günün başı (ms)}
const st = sn => saatYaz(sn / 60), halAd = p => (p >= 0.88 ? 'yesil' : p >= 0.4 ? 'sari' : 'kirmizi');
export function yoldaOrtam(ortam) { O = ortam; }
function gun(t = Date.now()) { const s = zaman(t).dk * 60, bas = t - s * 1000; return { bas, g: 0, simdi: s, tar: tarifeGun(bas + 12 * 3600e3) }; }
/** Saatler yenilenince düzenlerin sırası değişebilir: bindiği araç, uğradığı yerlerden yeniden bulunur */
const imza = d => (d ? `${d.tur}|${Array.from(d.N).join()}` : '');
function bagla() { if (S.A !== O.A) { if (S.im && imza(O.A.desen[S.p]) !== S.im) S.p = O.A.desen.findIndex(d => imza(d) === S.im); S.A = O.A; } S.im = imza(O.A.desen[S.p]); return S.p >= 0; }
const sefer = () => { const G = gun(); if (!S || Math.abs(S.gun - G.bas / 1000) > 3600 || !bagla()) return null; O.A.gunKoy(G.bas + 12 * 3600e3); const d = O.A.desen[S.p], q = O.A.tren(d, G.tar).find(q => Math.abs(q.k[0] - S.bas) < 30); return q ? { d, q, G } : null; };
export const acikMi = () => !!(S && O?.A && sefer());
/** p: düzen, bas: ilk istasyondan kalkışı, bin: bindiği yer */
export function rayAc(p, bas, bin = 0) { const d = O.A.desen[p], G = gun(); S = { p, bas, bin, in: d.N.length - 1, gun: Math.round(G.bas / 1000) }; im = ''; O.git('ray'); }

/** Şu an yolda olan (ya da kalkmak üzere) vapurlar: [{p, bas, v, x, y}]. x, y tarifeye göre tahmini yeri */
export function yoldakiVapurlar(G = gun(), once = 480) {
  const A = O.A, L = []; A.gunKoy(G.bas + 12 * 3600e3);
  A.desen.forEach((d, p) => { if (d.tur !== TUR.vapur) return; for (const q of A.tren(d, G.tar)) { if (q.k[0] - once > G.simdi || q.v[1] + 120 < G.simdi) continue; const [x, y, ac] = yerVapur(A, d, q, G.simdi); L.push({ p, bas: q.k[0], v: q.v[1], x, y, ac, ugra: q.ugra || [] }); } });
  // Aynı vapur, uğradığı her iskele için ayrı satırdır: kalkış yeri ve saati aynıysa en uzağa giden kalır
  const M = new Map(); for (const v of L) { const k = `${A.desen[v.p].N[0]}|${v.bas}|${v.ugra[0] ?? A.desen[v.p].N[1]}`, e = M.get(k); if (!e || v.ugra.length > e.ugra.length) M.set(k, v); } return [...M.values()].sort((a, b) => a.v - b.v);
}
/** Körfezin kıyısını kesmesin diye araya konan noktalar: Göztepe ile Karantina ve Konak yönü arasında açıktan gider. Anahtar: iki iskelenin numarası */
const ACIK = { '6-1019': [[38.4085, 27.0935], [38.4165, 27.1120]], '4-6': [[38.4260, 27.1190], [38.4085, 27.0935]], '6-7': [[38.4040, 27.0765]], '1019-7': [[38.4165, 27.1120], [38.4090, 27.0850]] };
/** İskele sırasından çizilecek yol: [{x, y, k: düğüm}] */
export function vapurYolu(A, N) {
  const L = []; N.forEach((i, n) => { if (n) { const a = A.kod[N[n - 1]], b = A.kod[i], P = ACIK[`${a}-${b}`] || (ACIK[`${b}-${a}`] && [...ACIK[`${b}-${a}`]].reverse()) || []; for (const [e, l] of P) { const [x, y] = xy(e, l); L.push({ x, y }); } } L.push({ x: A.X[i], y: A.Y[i], k: i }); }); return L;
}
/** Vapurun tarifeye göre yeri ve yönü: iskeleler arasında eşit hızla gider */
export function yerVapur(A, d, q, t) { const N = vapurYolu(A, [d.N[0], ...(q.ugra || []), d.N[1]]), u = Math.max(0, Math.min(1, (t - q.k[0]) / Math.max(60, q.v[1] - q.k[0]))), C = [0]; for (let i = 1; i < N.length; i++) C.push(C[i - 1] + Math.hypot(N[i].x - N[i - 1].x, N[i].y - N[i - 1].y)); const s = u * C[C.length - 1]; let i = 1; while (i < N.length - 1 && C[i] < s) i++; const w = (s - C[i - 1]) / (C[i] - C[i - 1] || 1), dx = N[i].x - N[i - 1].x, dy = N[i].y - N[i - 1].y; return [N[i - 1].x + dx * w, N[i - 1].y + dy * w, Math.atan2(dy, dx)]; }
/** Bulunduğun noktaya göre bindiğin vapur ya da tren: [{p, bas, bin, u, v, son}] yakından uzağa */
export function yakinArac(e, b) {
  const A = O.A, G = gun(), [x, y] = xy(e, b), L = []; A.gunKoy(G.bas + 12 * 3600e3);
  for (const v of yoldakiVapurlar(G, 60)) { const u = Math.hypot(v.x - x, v.y - y), N = vapurYolu(A, [A.desen[v.p].N[0], ...v.ugra, A.desen[v.p].N[1]]), kenar = Math.min(...N.slice(1).map((n, i) => uzakP(N[i].x, N[i].y, n.x, n.y, x, y))); if (u < 1300 && kenar < 600) L.push({ p: v.p, bas: v.bas, bin: 0, u, v: v.v, son: A.desen[v.p].son, tur: TUR.vapur }); }
  A.desen.forEach((d, p) => { if (d.tur !== TUR.izban) return; for (const q of A.tren(d, G.tar)) { const n = d.N.length - 1; if (q.k[0] > G.simdi + 30 || q.v[n] < G.simdi - 30) continue; let j = 0; while (j < n - 1 && q.k[j + 1] <= G.simdi) j++; const w = Math.max(0, Math.min(1, (G.simdi - q.k[j]) / Math.max(20, q.v[j + 1] - q.k[j]))), X = A.X[d.N[j]] + (A.X[d.N[j + 1]] - A.X[d.N[j]]) * w, Y = A.Y[d.N[j]] + (A.Y[d.N[j + 1]] - A.Y[d.N[j]]) * w, u = Math.hypot(X - x, Y - y), kisa = uzakP(A.X[d.N[j]], A.Y[d.N[j]], A.X[d.N[j + 1]], A.Y[d.N[j + 1]], x, y); if (u < 1500 && kisa < 260) L.push({ p, bas: q.k[0], bin: j, u, v: q.v[n], son: d.son, tur: TUR.izban }); } });
  return L.sort((a, b) => a.u - b.u).slice(0, 4);
}
/** Noktanın bir doğru parçasına uzaklığı */
function uzakP(ax, ay, bx, by, x, y) { const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)); return Math.hypot(x - ax - u * dx, y - ay - u * dy); }

/** Aynı vapurla inilebilecek iskeleler: aynı yerden aynı anda kalkan düzenler. Trende sonraki istasyonlar */
function inisler({ d, q, G }) {
  const A = O.A; if (d.tur !== TUR.vapur) return [...d.N].map((i, j) => ({ i, j, p: S.p, v: q.v[j] })).slice(S.bin + 1);
  const yol = [...(q.ugra || []), d.N[1]]; return yol.map(i => { const p = A.desen.findIndex(e => e.tur === TUR.vapur && e.N[0] === d.N[0] && e.N[1] === i), r = p >= 0 && A.tren(A.desen[p], G.tar).find(r => Math.abs(r.k[0] - q.k[0]) < 30); return r ? { i, j: 1, p, v: r.v[1] } : null; }).filter(Boolean);
}
export function kurEkran() {
  const k = $('#ray'), s = O.A && sefer(); if (!s) { S = null; O.git('sec', false); return; } im = yandaIm = ''; const { d } = s, v = d.tur === TUR.vapur;
  const birak = () => { S = null; O.git('sec'); };
  k.replaceChildren(el('section', { class: 'dark', id: 'r-bas', 'data-hal': 'bos' }, el('div', { class: 'manzara', 'aria-hidden': 'true' }), el('div', { class: 'resultbar' }, el('button', { type: 'button', class: 'round', 'aria-label': 'Başka araç seç', onclick: birak }, ikon('back')), el('span', { class: 'to seferAd' }, hatIsaret(v ? 'vapur' : 'izban', ''), el('span', {}, d.yonAd)), el('button', { type: 'button', class: 'round', 'aria-label': 'Başka araç seç', onclick: birak }, ikon('edit'))), el('div', { 'aria-live': 'polite' }, el('h1', { id: 'r-karar', 'data-en': 54 }), el('p', { id: 'r-cumle' }))),
    el('div', { class: 'paper' }, el('div', { class: 'secim' }, el('label', { class: 'alan' }, el('span', {}, 'İneceğin yer'), el('select', { id: 'r-in' }))), el('h2', {}, 'İnince ne var?'), el('ul', { id: 'r-liste', class: 'liste' }), el('p', { class: 'dipnot' }, `${v ? 'Vapurun' : 'Trenin'} canlı yeri yayınlanmıyor, saatler tarifeden. Otobüslerin süresi kendi modelimizden. Veri: İzmir Büyükşehir Belediyesi Açık Veri Portalı.`)));
  O.basYaz($('#r-bas'), 'bos'); O.cubuk(); const L = inisler(s), y = L.find(q => q.p === S.p && q.j === S.in) || L[L.length - 1]; $('#r-in').replaceChildren(...L.map(q => el('option', { value: `${q.p}|${q.j}`, selected: q === y }, O.A.ad[q.i]))); if (y) { S.p = y.p; S.in = y.j; }
  $('#r-in').onchange = e => { const [p, j] = e.target.value.split('|').map(Number); S.p = p; S.in = j; im = ''; ciz(); }; ciz();
}
/** İnilen yerin çevresinden kalkanlar ve yetişme ihtimali */
function baglantilar(i, varis, G) {
  const A = O.A, P = O.P, Y = { ad: A.adi(i), dugum: [i], ek: 0 }, M = new Map(), L = []; for (const [n] of [[i, 0], ...A.cevre(A.X[i], A.Y[i], 560).filter(q => q[0] !== i).sort((a, b) => a[1] - b[1])]) for (const [p, j] of A.gecen(n)) { const d = A.desen[p]; if (j === d.N.length - 1) continue; const y = yonAnahtar(A, p); if (!M.has(y)) M.set(y, [n, p, j]); }
  for (const [yon, [n, p, j]] of M) {
    const d = A.desen[p], yu = P.yayan(Y, n); if (d.tip === 'sik') { const s = siklikDk(d.P[G.tar], varis + yu - d.R[j]); if (s && !L.some(q => q.ad === d.hatAd && q.son === d.son)) L.push({ i: n, t: varis + yu + s * 30, sik: s, ad: d.hatAd, son: d.son, yu, p: 1 }); continue; }
    for (const s of P.kalkanlar([n], yon, G.tar)) { if (s.kalk < varis + yu * 0.8 - 60) continue; if (s.kalk > varis + 3600) break; const r = P.yetis(Y, s, G.tar, varis, 80); if (r.p < 0.12) continue; L.push({ i: n, t: r.kalk, ad: d.tip === 'oto' ? String(d.hat) : d.hatAd, oto: d.tip === 'oto', son: d.tip === 'oto' ? A.yonAd(d.hat, d.yon) : s.son, yu, p: r.p, pay: (r.kalk - varis - yu) / 60 }); break; }
  }
  return L.sort((a, b) => a.t - b.t).slice(0, 12);
}
/** Tablette yandaki harita: bindiğin vapurun ya da trenin ineceğin yere kadar yolu */
let yandaIm = '';
function yanda({ d, q }, i) {
  const A = O.A, im = `${S.p}|${S.bin}|${S.in}|${q.k[0]}`; if (im === yandaIm || !O.yandaGoster) return; yandaIm = im; const v = d.tur === TUR.vapur, N = v ? vapurYolu(A, [d.N[0], ...(q.ugra || []), d.N[1]]).map(n => [n.x, n.y]) : [...d.N].slice(S.bin, S.in + 1).map(n => [A.X[n], A.Y[n]]);
  O.yandaGoster({ par: [{ tip: v ? 'vapur' : 'izban', P: N }], nok: [[...N[0], A.ad[d.N[S.bin]], 'bin'], [...N[N.length - 1], A.adi(i), 'bin']], hat: 0, yon: 0, baslik: v ? d.yonAd : `İZBAN, ${d.yonAd}`, alt: `${saatEk(st(q.v[S.in]))} ${durakAd(i, 'de')}` });
}
export function ciz() {
  if (document.body.dataset.ekran !== 'ray' || !$('#r-karar')) return; const s = sefer(); if (!s) { kurEkran(); return; } const { d, q, G } = s, i = d.N[S.in], v = q.v[S.in], kal = (v - G.simdi) / 60, vap = d.tur === TUR.vapur, A = O.A;
  let k, c; const once = q.k[S.bin] - G.simdi, ugra = vap ? (q.ugra || []) : []; if (once > 60) { k = `${dakika(kal).replace(/ dakika/, ' dk').replace(' saat', ' sa')}`; c = `${vap ? 'Vapur' : 'Tren'} ${saatEk(st(q.k[S.bin]))} kalkıyor, ${saatEk(st(v))} ${durakAd(i, 'de')}sin.`; } else if (kal < 0.6) { k = 'Vardın'; c = `${buyuk(durakAd(i, 'de'))}sin.`; } else { k = `${Math.round(kal)} dk`; c = `${buyuk(saatEk(st(v)))} ${durakAd(i, 'de')}sin.`; }
  c = c.replace(/([aıou])sin\./, '$1sın.'); if (ugra.length && kal > 0.6) c += ` ${ugra.map(u => A.ad[u]).join(' ve ')} iskelesine uğrar.`;
  O.basYaz($('#r-bas'), 'bos'); if ($('#r-karar').textContent !== k) { $('#r-karar').textContent = k; O.oturt($('#r-karar')); } yazi($('#r-cumle'), c); yanda(s, i);
  const e = [O.P.canli, O.P.simdi, O.P.baskaGun]; canliKoy(G); const L = baglantilar(i, Math.max(v, G.simdi), G); [O.P.canli, O.P.simdi, O.P.baskaGun] = e;
  const y = L.map(q => `${q.ad}${q.son}${st(q.t)}${halAd(q.p)}`).join(); if (y === im) return; im = y;
  $('#r-liste').replaceChildren(...(L.length ? L.map(q => kalkisSatiri({ tip: q.oto ? 'otobus' : { İZBAN: 'izban', Metro: 'metro', Vapur: 'vapur' }[q.ad] || 'tramvay', no: q.oto ? q.ad : '', ad: `${q.son} yönü`, alt: `${q.yu < 60 ? 'Hemen yanında' : `${dakika(q.yu / 60)} yürüyüş`}${q.sik ? '' : q.pay >= 1 ? `, ${dakika(q.pay)} payın var` : ', payın yok'}`, saat: q.sik ? `${String(Math.round(q.sik * 10) / 10).replace('.', ',')} dk` : st(q.t), hal: q.sik ? null : halAd(q.p), soz: q.sik ? 'bir geliyor' : undefined, f: () => O.durakAc({ ad: A.adi(q.i), tur: 'dugum', kod: [A.tur[q.i] ? `${A.tur[q.i]}-${A.kod[q.i]}` : A.kod[q.i]] }) })) : [el('li', { class: 'bosluk' }, 'İndiğin yerden bir saat içinde kalkan sefer yok.')]));
}
/** İnilen yerin otobüsleri canlı izlensin */
export const izlenen = () => { const s = O?.A && sefer(); return s ? O.A.cevre(O.A.X[s.d.N[S.in]], O.A.Y[s.d.N[S.in]], 420).filter(([i]) => !O.A.tur[i]).sort((a, b) => a[1] - b[1]).slice(0, 2).map(([i]) => 'd' + O.A.kod[i]) : []; };
