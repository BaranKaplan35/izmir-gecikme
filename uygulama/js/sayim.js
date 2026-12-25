// Sefer sayımı: tarifede yazan otobüs durağa gerçekten geldi mi? Kişi durakta "Geldi"ye dokunur; uygulama o seferi
// canlıda görüp görmediğini, ilk durakta bekleyen olup olmadığını ve tahminini yanına kendisi yazar. Her şey bu telefonda kalır.
import { $, el, yazi, TEL, dakika, saatEk } from './ortak.js';
import { saatYaz, zaman } from './hesap.js';
import { tarifeGun } from './ag.js';
import { yerSec } from './sec.js';
import { ledCiz } from './led.js';

let O, S = null, tik = null, kilit = null, im = '', sonEk = 0;
const oku = () => { try { return JSON.parse(localStorage.getItem('sayim') || '[]'); } catch { return []; } };
const yazL = L => { try { localStorage.setItem('sayim', JSON.stringify(L.slice(-40))); return true; } catch { return false; } };
const sakla = () => { if (S) yazL([...oku().filter(x => x.id !== S.id), S]); };
const ms = (g, dk) => Date.parse(g + 'T00:00:00+03:00') + dk * 60e3;
export const sayimOrtam = o => { O = o; };
/** Sayım sürerken izlenecek hatlar: seferi yolda olabilecek ya da on beş dakika içinde kalkacak olanlar */
export function izlenecek() { if (!S || !O?.A) return []; const t = Date.now(), H = new Set(); for (const q of S.L) if (!q.son && q.k < t + 15 * 60e3 && q.v > t - 40 * 60e3) H.add(q.h); return [...H].slice(0, 14); }

/** Duraktan geçen seferler, tarifeye göre; listede olmayanlar eklenir */
function ekle() {
  // Gece yarısı tam dakikaya yuvarlanır: salise farkı aynı seferi her dakika yeniden listeye ekletiyordu
  const A = O.A, t = Date.now(), z = zaman(t), bas = Math.round((t - z.dk * 60e3) / 60e3) * 60e3, tar = tarifeGun(bas + 12 * 3600e3), var_ = new Set(S.L.map(q => `${q.h}-${q.y}-${q.k}`)); sonEk = t;
  for (const kod of S.kod) { const i = A.sira.get(kod); if (i === undefined) continue; for (const [p, j] of A.gecen(i)) {
    const d = A.desen[p]; if (d.tip !== 'oto' || j === d.N.length - 1) continue;
    for (const K of d.K[tar]) { const k = Math.round(bas + K * 1000), v = Math.round(k + A.carpan(d.k, K, tar) * d.M[j] * 1000); if (v < S.id - 60e3 || v > t + 45 * 60e3 || var_.has(`${d.hat}-${d.yon}-${k}`)) continue; var_.add(`${d.hat}-${d.yon}-${k}`); S.L.push({ h: d.hat, y: d.yon, k, v, s: Math.round(d.S[j]), ad: A.yonAd(d.hat, d.yon) || d.son }); }
  } }
  S.L.sort((a, b) => a.v - b.v); sakla();
}
/** Uygulamanın o seferle ilgili gördükleri: ilk durakta bekleyen, yolda ilk görülüş, o andaki varış tahmini */
function gozle() {
  const A = O.A, t = Date.now(), z = zaman(t), tar = tarifeGun(t - z.dk * 60e3 + 12 * 3600e3), kat = (k, sure) => A.carpan(k, z.dk * 60, tar, false, sure); let oldu = false; const km = (A.model.kalkis || [0.6, 1.2, 2.3])[1] * 60e3;
  for (const q of S.L) {
    if (q.son || q.k > t + 6 * 60e3) continue; const y = A.hatlar[q.h]?.yon[q.y], d = A.desen[y]; if (!d || !(O.C.okundu[q.h] > t - 100e3)) continue; const kal = (q.k - t) / 60e3;
    for (const [ad, a, b] of [['b5', 5.2, 2.5], ['b1', 1.2, -0.6]]) if (q[ad] === undefined && kal <= a && kal > b) { q[ad] = O.C.ilkDurakta(A, y); oldu = true; }
    if (q.gor) {                                          // yoldaki otobüsün tahmini yenilenir; gelmesine on ve beş dakika kala ne dediğimiz ayrıca saklanır
      const o = O.C.oto.get(q.oto); if (!o || o.hat !== q.h || o.yon !== q.y || o.s >= q.s) continue; const a = A.sure(d.k, o.s), b = A.sure(d.k, q.s), r = A.pay(d.k, Math.max(20, b - a)), v = Math.round(o.t + (b - a) * Math.exp(r[1]) * kat(d.k, b - a) * 1000), kal = (v - t) / 60e3;
      q.yeni = v; for (const [ad, m] of [['t10', 10], ['t5', 5]]) if (q[ad] === undefined && kal <= m && kal > m - 2.5) { q[ad] = v; oldu = true; } continue;
    }
    let en = null; for (const o of O.C.hattaki(q.h, q.y)) { if (o.s <= (A.basla?.(d.k) || 150) || o.s > q.s + 400) continue; const a = A.sure(d.k, o.s), r = A.pay(d.k, Math.max(20, a)), f = Math.abs(o.t - kat(d.k) * (km + a * Math.exp(r[1]) * 1000) - q.k) / 60e3; if (f < 12 && (!en || f < en.f)) en = { f, o }; }
    if (!en || S.L.some(x => x !== q && x.oto === en.o.id && Math.abs(x.k - q.k) < 60 * 60e3)) continue; const yakin = S.L.filter(x => x.h === q.h && x.y === q.y && !x.gor).every(x => Math.abs(x.k - q.k) < 1 || Math.abs(x.k - q.k) > en.f * 60e3); if (!yakin) continue;
    const a = A.sure(d.k, en.o.s), b = A.sure(d.k, q.s), r = A.pay(d.k, Math.max(20, b - a)); Object.assign(q, { gor: t, oto: en.o.id, tah: Math.round(en.o.t + Math.max(0, b - a) * Math.exp(r[1]) * kat(d.k, b - a) * 1000) }); oldu = true;
  }
  if (oldu) sakla();
}
const durumu = (q, t) => q.son === 'geldi' ? `${saatEk(saatYaz(zaman(q.g).dk))} geldi${Math.abs(q.g - q.v) > 90e3 ? `, tarifeden ${dakika(Math.abs(q.g - q.v) / 60e3)} ${q.g > q.v ? 'geç' : 'erken'}` : ', vaktinde'}` : q.son === 'gelmedi' ? 'Gelmedi' : q.gor ? ((q.yeni || q.tah) - t > 45e3 ? `Yolda, ${dakika(((q.yeni || q.tah) - t) / 60e3)} sonra burada` : 'Yolda, gelmek üzere') : q.k > t + 30e3 ? (q.b5 ? 'İlk durakta bekliyor' : q.b5 === 0 ? 'İlk durakta otobüs görünmüyor' : `${saatEk(saatYaz(zaman(q.k).dk))} yola çıkacak`) : (q.b1 ?? q.b5) === 0 ? 'Ne yolda ne ilk durakta görünüyor' : 'Yolda görünmüyor';

function isaretle(q, son) { q.son = son; if (son === 'geldi') q.g = Date.now(); else delete q.g; if (!son) delete q.son; sakla(); navigator.vibrate?.(30); im = ''; ciz(); }
function ozet(L) { const g = L.filter(q => q.son === 'geldi').length, y = L.filter(q => q.son === 'gelmedi'), u = y.filter(q => (q.b5 ?? q.b1) === 0).length, b = L.length - g - y.length; return { g, y: y.length, u, b }; }
function ciz() {
  const k = $('#s-liste'); if (!k || !S || document.body.dataset.ekran !== 'sayim') return; const t = Date.now(); if (!S.bitti) { if (t - sonEk > 60e3) ekle(); gozle(); }
  const { g, y, u, b } = ozet(S.L), L = S.bitti ? S.L.filter(q => q.son) : S.L.filter(q => q.son || q.v < t + 20 * 60e3 || S.L.filter(x => !x.son).indexOf(q) < 4);
  yazi($('#s-ozet'), `${g} geldi, ${y} gelmedi${S.bitti ? '' : `, ${b} bekleniyor`}.${y ? ` Gelmeyenlerin ${u} tanesinde ilk durakta otobüs yoktu.` : ''}`);
  const yeni = L.map(q => q.h + durumu(q, t) + (t > q.v + 8 * 60e3)).join(); if (yeni === im) return; im = yeni;
  k.replaceChildren(...L.sort((a, c) => (!!a.son - !!c.son) || (a.son ? c.v - a.v : a.v - c.v)).map(q => {
    const c = el('canvas'); ledCiz(c, q.h, '', String(q.h).length > 2 ? 62 : 46); const tus = (ad, cls, f) => el('button', { type: 'button', class: cls, 'aria-label': `${q.h}, ${saatYaz(zaman(q.v).dk)}: ${ad}`, onclick: f }, ad);
    return el('li', { class: q.son || '' }, el('div', { class: 's-ust' }, c, el('b', {}, saatYaz(zaman(q.v).dk)), el('span', {}, `${q.ad} yönü`, el('small', {}, durumu(q, t)))), S.bitti ? null : el('div', { class: 's-tus' }, ...(q.son ? [tus('Geri al', 'yazi-dugme', () => isaretle(q, null))] : [tus('Geldi', 'dugme', () => isaretle(q, 'geldi')), ...(t > q.v + 8 * 60e3 ? [tus('Gelmedi', 'dugme ikinci', () => isaretle(q, 'gelmedi'))] : [])])));
  }));
}
const evh = v => (v === undefined ? '' : v ? 1 : 0), sa = t => (t ? new Date(t + 3 * 3600e3).toISOString().slice(11, 19) : '');
const csv = () => 'gun,durak,hat,yon,tarife_kalkis,tarife_durak,sonuc,gelis,ilk_durakta_5dk,ilk_durakta_1dk,canlida_ilk,tahmin,tahmin_10dk,tahmin_5dk\n' + oku().flatMap(s => s.L.filter(q => q.son).map(q => [new Date(q.v + 3 * 3600e3).toISOString().slice(0, 10), `"${s.yer}"`, q.h, q.y, sa(q.k), sa(q.v), q.son, sa(q.g), evh(q.b5), evh(q.b1), sa(q.gor), sa(q.tah), sa(q.t10), sa(q.t5)].join())).join('\n') + '\n';
async function paylas(durum) {
  const ad = 'sefer-sayimi.csv', m = csv(); if (TEL?.paylas) { TEL.paylas(ad, m); return; } const d = new File([m], ad, { type: 'text/csv' });
  try { if (navigator.canShare?.({ files: [d] })) { await navigator.share({ files: [d] }); return; } } catch (e) { if (e.name === 'AbortError') return; } const a = el('a', { href: URL.createObjectURL(d), download: ad }); a.click(); yazi(durum, 'Dosya indirildi.');
}
async function acik(v) { try { TEL?.ekranAcik?.(v); if (v && navigator.wakeLock) kilit = await navigator.wakeLock.request('screen'); else { await kilit?.release(); kilit = null; } } catch { /* ekran kapanabilir, sayım durmaz */ } }
export function birak() { clearInterval(tik); tik = null; acik(false); }

export async function sayimKur(k) {
  im = ''; clearInterval(tik); if (!O.A) { k.replaceChildren(el('h1', { class: 'baslik' }, 'Sefer sayımı'), el('p', { class: 'soluk' }, 'Duraklar yükleniyor.')); await O.agHazir; if (document.body.dataset.ekran !== 'sayim') return; }
  S = oku().find(s => !s.bitti && Date.now() - s.id < 6 * 3600e3) || null; const durum = el('p', { class: 'soluk', role: 'status' });
  if (S) {
    k.replaceChildren(el('h1', { class: 'baslik orta' }, S.yer), el('p', { class: 'giris', id: 's-ozet' }), el('p', { class: 'soluk' }, 'Otobüsün kapısı açılınca Geldi’ye dokun. Saatinden sekiz dakika sonra hâlâ yoksa Gelmedi düğmesi çıkar.'), el('ul', { id: 's-liste', class: 's-liste' }), durum,
      el('div', { class: 'ikili' }, el('button', { type: 'button', class: 'dugme', onclick: () => { S.bitti = Date.now(); S.L = S.L.filter(q => q.son); sakla(); birak(); sayimKur(k); } }, 'Sayımı bitir'), el('button', { type: 'button', class: 'dugme ikinci', onclick: () => paylas(durum) }, 'Paylaş')));
    ekle(); ciz(); O.C.bir = true; acik(true); tik = setInterval(ciz, 2000); return;
  }
  const L = oku().filter(s => s.bitti && s.L.length).reverse(), T = ozet(L.flatMap(s => s.L));
  const basla = async () => { const y = await yerSec(O, { hangi: 'nereden', baslik: 'Hangi duraktasın?', durak: true }); O.git('sayim', false); if (!y) return; const kod = (y.kod || []).filter(q => typeof q === 'number'); if (!kod.length) { yazi(durum, 'Bir otobüs durağı seç.'); return; } S = { id: Date.now(), yer: y.ad, kod, L: [] }; sakla(); sayimKur(k); };
  k.replaceChildren(el('h1', { class: 'baslik' }, 'Sefer sayımı'), el('p', { class: 'giris' }, 'Tarifede yazan otobüsler gerçekten geliyor mu? Durakta say, uygulama kendi gördüğüyle karşılaştırsın.'), el('button', { type: 'button', class: 'dugme', onclick: basla }, 'Sayıma başla'), durum,
    ...(L.length ? [el('h2', {}, 'Bugüne kadar'), el('p', {}, `${T.g + T.y} sefer sayıldı. ${T.g} geldi, ${T.y} gelmedi.${T.y ? ` Gelmeyenlerin ${T.u} tanesinde kalkıştan önce ilk durakta otobüs yoktu.` : ''}`), el('ul', { class: 'kayitlar' }, ...L.map(s => { const o = ozet(s.L), z = zaman(s.id); return el('li', {}, el('b', {}, saatYaz(z.dk)), el('span', {}, s.yer, el('small', { style: 'display:block', class: 'soluk' }, `${new Date(s.id + 3 * 3600e3).toISOString().slice(0, 10).split('-').reverse().join('.')}, ${o.g} geldi, ${o.y} gelmedi`)), el('button', { type: 'button', onclick: () => { yazL(oku().filter(x => x.id !== s.id)); sayimKur(k); } }, 'Sil')); })), el('div', { style: 'margin-top:14px' }, el('button', { type: 'button', class: 'dugme ikinci', onclick: () => paylas(durum) }, 'Dosyayı paylaş'))] : []));
}
