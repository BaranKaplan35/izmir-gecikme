// Günü gününe kalkış listelerinden uygulamanın okuyacağı tarifeyi çıkarır: uygulama/tarife.json
//   node araclar/tarife.mjs [cikti] [--yaz] [--tabana]      --yaz: dosyayı yaz; --tabana: saatleri ag.json ve veri.json'a da işle (yeni sürüm çıkarken)
// Girdi: <cikti>/tarife-ham.json (bot/tarife.mjs), varsa <cikti>/vapur.json (bot/vapur.mjs), varsa sabit/izban-tarife.json ile sabit/metro.json (bot/sabit.mjs, BU_KOSU=1 ise bu koşuda indirilmiş)
//
// Neden listeleri olduğu gibi almıyoruz: belediyenin dosyasında "hafta içi" numarası altında o hafta içindeki bayram ve tatil günlerinin saatleri de durur.
// 26 Aralık 2026 dosyası düz okunsaydı 448 hattın 302'sinde olmayan otobüsler görünecekti (1 Ocak cuma, pazar saatleriyle). O yüzden her liste önce kendi gününe bağlanır, günün tipi hatların çoğunluğundan anlaşılır.
import fs from 'node:fs';
import { tarifeGun, kalkisAc, hizmetGunu, ozelGun } from '../uygulama/js/ag.js'; import { uygula, gecerli } from '../uygulama/js/tarife.js'; import { vapurTarife } from './vapur.mjs'; import { trenler } from './izban.mjs'; import { trenGun } from '../uygulama/js/hesap.js';

const GUN = 864e5, gunAd = t => new Date(t).toISOString().slice(0, 10), ogle = g => Date.parse(g + 'T12:00:00+03:00'), hafta = g => { const h = new Date(g + 'T12:00:00Z').getUTCDay(); return h === 0 ? 3 : h === 6 ? 2 : 1; };
/** Kalkışlar: "360 15*8 20*3" = 06.00, sonra sekiz kez 15, üç kez 20 dakika (araclar/ag.mjs ile aynı) */
export const sikistir = L => { if (!L?.length) return ''; const o = [L[0]]; let f = null, n = 0; const bas = () => { if (n) o.push(n > 1 ? `${f}*${n}` : f); }; for (let i = 1; i < L.length; i++) { const d = L[i] - L[i - 1]; if (d === f) n++; else { bas(); f = d; n = 1; } } bas(); return o.join(' '); };
const ayni = (a, b) => !!a && !!b && a[0] === b[0] && a[1] === b[1], BOS = ['', ''];

/** Dosyanın kapsadığı günler. Şimdiye kadar hep dosya tarihinden bir gün önce başlayıp sekiz gün sürdü; hatların çoğunda her tipten kaç liste olduğuna bakılarak doğrulanır */
export function gunler(ham) {
  const D0 = Date.parse(ham.dosya.slice(0, 10)), H = Object.values(ham.hat), say = h => [1, 2, 3].map(t => (h[t] || []).reduce((a, b) => a + b[0], 0)); let en = null;
  for (const uz of [8, 7, 9]) for (const bas of [-1, 0, -2, 1]) { const T = Array.from({ length: uz }, (_, i) => gunAd(D0 + (bas + i) * GUN)), n = [1, 2, 3].map(t => T.filter(g => hafta(g) === t).length), p = H.filter(h => say(h).every((x, i) => x === n[i] || (!x && i))).length; if (!en || p > en.p) en = { p, T, n }; }
  return { gunler: en.T, tutan: en.p / H.length };
}

/** ham: bot/tarife.mjs çıktısı; onceki: {no: {1: [gidiş, dönüş], 2, 3}} bilinen son listeler. Dönen: {hat, sonra, gun, rapor} */
export function cikar(ham, onceki, bugun = ham.dosya.slice(0, 10)) {
  const { gunler: T, tutan } = gunler(ham), rapor = { gunler: T, tutan, belirsiz: [], tip: {} }; if (tutan < 0.5) throw new Error(`dosyanın düzeni değişmiş: günler hatların yalnızca yüzde ${Math.round(tutan * 100)}'inde tutuyor`);
  // 1. Her listeyi gününe bağla. Bazı günlerde sefer yoksa liste de yoktur: eksik kalanın hangi gün olduğu tatil günleri bilinince çözülür
  const L = {}, eksik = {}; for (const no in ham.hat) { L[no] = {}; for (const t of [1, 2, 3]) { const G = T.filter(g => hafta(g) === t), B = (ham.hat[no][t] || []).flatMap(b => Array(b[0]).fill([sikistir(b[1]), sikistir(b[2])])); if (B.length === G.length) G.forEach((g, i) => { L[no][g] = B[i]; }); else if (!B.length) G.forEach(g => { L[no][g] = BOS; }); else (eksik[no] ??= []).push([t, B]); } }
  // 2. Günün tipi: o günün listeleri hatların çoğunda bilinen hangi listeyle aynı? Hiçbiriyle değilse (mevsim değişimi, bayram) takvimin dediği
  const TIP = {}; for (const g of T) { const pay = [1, 2, 3].map(t => { let n = 0, k = 0; for (const no in L) { const o = onceki[no], b = L[no][g]; if (!o || !b || b === BOS || (ayni(o[1], o[2]) && ayni(o[1], o[3]))) continue; n++; if (ayni(b, o[t])) k++; } return n > 50 ? k / n : 0; }), iyi = pay.indexOf(Math.max(...pay)) + 1; TIP[g] = pay[iyi - 1] >= 0.5 ? iyi : tarifeGun(ogle(g)); rapor.tip[g] = `${TIP[g]} (${pay.map(p => Math.round(p * 100)).join('/')})`; }
  for (const no in eksik) for (const [t, B] of eksik[no]) { const G = T.filter(g => hafta(g) === t), N = G.filter(g => TIP[g] === t), al = N.length === B.length ? N : null; if (!al) { rapor.belirsiz.push(no); delete L[no]; break; } G.forEach(g => { L[no][g] = al.includes(g) ? B[al.indexOf(g)] : BOS; }); }
  // 3. Her tip için bugünden sonraki ilk günün listesi geçerli; ardından değişiyorsa hangi gün değiştiği yazılır
  const hat = {}, sonra = [], ilkGun = [1, 2, 3].map(t => T.find(g => g >= bugun && TIP[g] === t));
  for (const no in onceki) {
    const o = onceki[no], l = L[no], k = {}; for (const t of [1, 2, 3]) { k[t] = l && ilkGun[t - 1] ? l[ilkGun[t - 1]] : o[t]; if (!l || !ilkGun[t - 1]) continue; let son = k[t]; for (const g of T) if (g > ilkGun[t - 1] && TIP[g] === t && !ayni(l[g], son)) { son = l[g]; sonra.push([g, no, t, ...son]); } }
    hat[no] = { 1: k[1], 2: ayni(k[1], k[2]) ? 1 : k[2], 3: ayni(k[1], k[3]) ? 1 : k[3] };
  }
  const gun = {}; for (const g of T) if (g >= bugun && TIP[g] !== hafta(g)) gun[g] = TIP[g]; rapor.yeniHat = Object.keys(ham.hat).filter(h => !onceki[h]); rapor.kalkan = Object.keys(onceki).filter(h => !ham.hat[h]); return { hat, sonra: sonra.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1])), gun, rapor };
}

/** Bayram haftasında vapurun hafta içi listeleri pazarınkine döner; o hafta alınırsa bayramdan sonra yanlış kalır */
export function tatilHaftasi(eski, yeni) { const kal = L => (L || []).map(q => q[0]).join(), O = Object.keys(eski).filter(k => yeni[k] && kal(eski[k][1]) !== kal(eski[k][3])); return O.length > 5 && O.filter(k => kal(yeni[k][1]) === kal(eski[k][3])).length > O.length * 0.3; }

/** İZBAN'ın o gün alınan listesini kendi gün tipine koyar. eski: {ist, g, k, tip: {2: {g, k}, 3: {g, k}}, alindi: {1: gün, 2, 3}}; g ve k hafta içinin listesidir (0.5.2 ve öncesi yalnızca onları okur).
 *  tr: {g, k}; tip: alındığı günün tipi. Dönen: {izban} ya da {neden} */
export function izbanKoy(eski, tr, tip, gun) {
  const al = t => { const { g, k } = trenGun(eski, t); return { g, k }; }, o = al(tip), say = x => x.g.length + x.k.length, bas = new Set(['g', 'k'].flatMap(y => [...eski[y], ...al(2)[y], ...al(3)[y]].map(r => y + r[0]))), yeni = ['g', 'k'].flatMap(y => tr[y].map(r => y + r[0])).filter(b => !bas.has(b)).length;
  if (say(tr) < say(o) * 0.6 || say(tr) > say(o) * 1.4) return { neden: `${say(o)} -> ${say(tr)} tren` }; if (yeni > say(tr) * 0.1) return { neden: `${yeni} tren daha önce hiç tren başlamayan istasyondan başlıyor, zincir kopmuş olabilir` };
  const L = { 1: al(1), 2: al(2), 3: al(3) }, alindi = { ...eski.alindi, [tip]: gun }; L[tip] = { g: tr.g, k: tr.k }; /* pazar daha hiç alınmadıysa cumartesininki, hafta içininkinden yakındır */ if (tip === 2 && !alindi[3]) L[3] = L[2]; if (tip === 3 && !alindi[2]) L[2] = L[3];
  const m = x => JSON.stringify(x), T = {}; for (const t of [2, 3]) if (m(L[t]) !== m(L[1])) T[t] = t === 3 && T[2] && m(L[3]) === m(L[2]) ? 2 : L[t]; return { izban: { ist: eski.ist, ...L[1], ...(Object.keys(T).length ? { tip: T } : {}), alindi } };
}

/* ---------- Komut satırı ---------- */
if (process.argv[1]?.endsWith('araclar/tarife.mjs')) {
  const A = process.argv.slice(2), yazMi = A.includes('--yaz'), tabana = A.includes('--tabana'), kl = A.find(a => !a.startsWith('--')) || 'cikti', oku = f => JSON.parse(fs.readFileSync(f)), var_ = f => fs.existsSync(f), YOL = 'uygulama/tarife.json', ag = oku('uygulama/ag.json'), veri = oku('uygulama/veri.json'), eski = var_(YOL) ? oku(YOL) : null;
  const ham = oku(`${kl}/tarife-ham.json`), bugun = ham.dosya.slice(0, 10), onceki = {}, ac = k => ({ 1: k[1], 2: k[2] === 1 ? k[1] : k[2], 3: k[3] === 1 ? k[1] : k[3] }); if (eski) uygula(ag, veri, eski, ogle(bugun)); for (const no in ag.hat) onceki[no] = ac(ag.hat[no].k);
  const { hat, sonra, gun, rapor } = cikar(ham, onceki, bugun), T = { surum: 1, tarih: bugun, hat, sonra, gun, tramvay: { ...eski?.tramvay }, metro: eski?.metro || veri.metro.siklik, izban: eski?.izban || { ist: veri.izban.ist.length, g: veri.izban.g, k: veri.izban.k }, vapur: eski?.vapur || ag.vapur }, not = [];
  // Denetim: toplam sefer sayısı bir günde yarıya inmez, ikiye katlanmaz
  const topla = K => [1, 2, 3].map(t => Object.values(K).reduce((a, k) => { const q = k[t] === 1 ? k[1] : k[t]; return a + kalkisAc(q[0]).length + kalkisAc(q[1]).length; }, 0)), t0 = topla(onceki), t1 = topla(hat); t1.forEach((n, i) => { if (n < t0[i] * 0.55 || n > t0[i] * 1.6) throw new Error(`sefer sayısı akla yatkın değil, tip ${i + 1}: ${t0[i]} -> ${n}`); });
  for (const no in hat) for (const t of [1, 2, 3]) for (const q of hat[no][t] === 1 ? [] : hat[no][t]) { const K = kalkisAc(q); if (K.some((x, i) => !(x >= 180 && x < 1640) || (i && x <= K[i - 1]))) throw new Error(`bozuk liste: ${no} tip ${t}`); }
  if (rapor.belirsiz.length > 45) throw new Error(`${rapor.belirsiz.length} hattın günleri çözülemedi`);
  for (const no in ham.tramvay || {}) { const S = ham.tramvay[no]; if ([1, 2, 3].every(t => S.some(s => s[0] === t)) && S.every(s => s[3] > 0 && s[3] <= 60 && s[2] > s[1])) T.tramvay[no] = S; else not.push(`tramvay ${no} alınmadı`); }
  if (var_(`${kl}/vapur.json`)) { const { vapur } = vapurTarife(oku(`${kl}/vapur.json`)), say = v => Object.values(v.sefer).reduce((a, s) => a + [1, 2, 3].reduce((b, t) => b + (s[t] || []).length, 0), 0), a = say(T.vapur), b = say(vapur); if (Object.keys(vapur.sefer).length >= Object.keys(T.vapur.sefer).length * 0.6 && b > a * 0.4 && b < a * 2.5 && !tatilHaftasi(T.vapur.sefer, vapur.sefer)) T.vapur = vapur; else not.push(`vapur alınmadı: ${a} -> ${b} sefer${tatilHaftasi(T.vapur.sefer, vapur.sefer) ? ', hafta içi tatil listesi taşıyor' : ''}`); }
  /* IZBAN=1: İZBAN bu koşuda alındı; BU_KOSU=1: metro da. Listenin hangi güne ait olduğu, sorulduğu günden bellidir */ if (process.env.IZBAN && var_('sabit/izban-tarife.json')) { const ist = oku('sabit/izban-istasyon.json').map(i => i.id), g = process.env.IZBAN_GUN || hizmetGunu(Date.now()); ozelGun(gun); const tip = tarifeGun(ogle(g)), r = ist.join() === veri.izban.ist.map(i => i[0]).join() ? izbanKoy(T.izban, trenler(ist, oku('sabit/izban-tarife.json')), tip, g) : { neden: `istasyonlar değişmiş (${ist.length})` }; if (r.izban) { T.izban = r.izban; console.log('İZBAN', g, 'tip', tip, [1, 2, 3].map(t => { const o = trenGun(T.izban, t); return o.g.length + o.k.length; }).join('/'), 'tren'); } else not.push('İZBAN alınmadı: ' + r.neden); }
  if (process.env.BU_KOSU && var_('sabit/metro.json')) { const me = oku('sabit/metro.json').siklik, dk = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m + (h < 3 ? 1440 : 0); }, M = (me || []).map(s => [s.tarife, dk(s.bas), dk(s.bit), s.dk]); if ([1, 2, 3].every(t => M.some(s => s[0] === t)) && M.every(s => s[3] > 0 && s[3] <= 60)) T.metro = M; else not.push('metro alınmadı'); }
  if (!gecerli(T)) throw new Error('çıkan dosya geçersiz');
  const fark = Object.keys(hat).filter(no => [1, 2, 3].some(t => !ayni(ac(hat[no])[t], onceki[no][t]))), siz = t => JSON.stringify({ ...t, tarih: 0, vapur: { ...t.vapur, tarih: 0 } }), yeni = !eski || siz(T) !== siz(eski) || Date.parse(bugun) - Date.parse(eski.tarih) >= 6 * GUN;
  console.log('dosya', ham.dosya, '| günler', JSON.stringify(rapor.tip), '| tutan', Math.round(rapor.tutan * 100) + '%'); console.log('şimdi değişen hat', fark.length, fark.slice(0, 40).join(' '), '| yakında değişecek', [...new Set(sonra.map(s => `${s[1]} (${s[0].slice(8)}.${s[0].slice(5, 7)})`))].join(' '), '| özel gün', JSON.stringify(gun)); console.log('sefer', t0.join('/'), '->', t1.join('/'), '| belirsiz', rapor.belirsiz.join(' ') || 'yok', '| ağda olmayan', rapor.yeniHat.join(' ') || 'yok', '| dosyada olmayan', rapor.kalkan.join(' ') || 'yok', not.length ? '| ' + not.join(', ') : '');
  const m = JSON.stringify(T); if (yazMi && yeni) fs.writeFileSync(YOL, m); console.log(yeni ? (yazMi ? 'yazıldı' : 'yazılacaktı') : 'aynı, yazılmadı', (m.length / 1024).toFixed(0), 'KB'); if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `yeni=${yeni ? 1 : 0}\nozet=Kalkış saatleri ${bugun.split('-').reverse().join('.')}: ${fark.length} hat değişti${sonra.length ? `, ${new Set(sonra.map(s => s[1])).size} hat yakında` : ''}\n`);
  if (tabana) { const a = oku('uygulama/ag.json'), v = oku('uygulama/veri.json'); uygula(a, v, T, ogle(bugun)); for (const no in a.hat) { const k = a.hat[no].k; a.hat[no].k = { 1: k[1], 2: ayni(k[1], k[2]) ? 1 : k[2], 3: ayni(k[1], k[3]) ? 1 : k[3] }; } a.surum = v.surum = bugun; fs.writeFileSync('uygulama/ag.json', JSON.stringify(a)); fs.writeFileSync('uygulama/veri.json', JSON.stringify(v)); console.log('ag.json ve veri.json işlendi'); }
}
