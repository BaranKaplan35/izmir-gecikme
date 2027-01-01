// Kalkış saatlerinin güncel hâli: tarife.json. Depoda her gün belediyenin listesiyle karşılaştırılır (araclar/tarife.mjs).
// Uygulama açılınca alır, telefonda saklar; internet yoksa sakladığını, o da yoksa içindeki saatleri kullanır.
import { kalkisAc, tarifeGun, ozelGun, hizmetGunu } from './ag.js';

/** Bozuk ya da yarım inmiş dosya saatleri bozmasın */
export const gecerli = T => !!T && T.surum === 1 && /^\d{4}-\d\d-\d\d$/.test(T.tarih) && Object.keys(T.hat || {}).length > 300 && Object.values(T.hat).every(k => Array.isArray(k[1]) && k[1].length === 2);
/** Bugünden başlayarak her gün tipinin (1 hafta içi, 2 cumartesi, 3 pazar ve tatil) ilk günü: "2026-12-28" */
export function hedefler(t = Date.now()) { const g0 = Date.parse(hizmetGunu(t) + 'T12:00:00+03:00'), H = {}; for (let i = 0; i < 15; i++) { const g = g0 + i * 864e5, k = tarifeGun(g); H[k] = H[k] || hizmetGunu(g); } return H; }
/** Saatleri bütün ağın (ag.json) ve dört ana hattın (veri.json) üstüne yazar; biri null olabilir. Yakında değişecek hatlarda, o gün tipinin sıradaki gününde geçerli olan liste seçilir. Dönen: seçimin hangi günlere göre yapıldığı */
export function uygula(ag, veri, T, t = Date.now()) {
  ozelGun(T.gun); const H = hedefler(t), S = {}; for (const s of T.sonra || []) (S[s[1]] = S[s[1]] || []).push(s);
  for (const no of new Set([...Object.keys(ag?.hat || {}), ...Object.keys(veri?.hat || {})])) {
    const k = T.hat[no]; if (!k) continue; const K = { 1: k[1], 2: k[2] === 1 ? k[1] : k[2], 3: k[3] === 1 ? k[1] : k[3] }; for (const [gun, , tip, g, d] of S[no] || []) if (H[tip] && gun <= H[tip]) K[tip] = [g, d];
    if (ag?.hat[no]) ag.hat[no].k = K; if (veri?.hat[no]) for (const y of [1, 2, 3]) veri.hat[no].kalkis[y] = { 1: kalkisAc(K[y][0]), 2: kalkisAc(K[y][1]) };
  }
  if (ag) { for (const h of ag.tramvay || []) if (T.tramvay?.[h.no]?.length) h.sefer = T.tramvay[h.no]; if (T.vapur) ag.vapur = T.vapur; }
  if (veri) { if (T.izban && T.izban.ist === veri.izban.ist.length) Object.assign(veri.izban, { g: T.izban.g, k: T.izban.k, tip: T.izban.tip }); if (T.metro?.length) veri.metro.siklik = T.metro; }
  return Object.values(H).join();
}
