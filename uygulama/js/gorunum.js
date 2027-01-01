// Görünüm: gündüz mü gece mi, hareket olsun mu. Ekranların rengi html'deki data-tema'dan, manzaranın ışığı isik()'tan gelir.
import { bellek } from './ortak.js';

const sor = q => globalThis.matchMedia?.(q) || { matches: false }, KOYU = sor('(prefers-color-scheme:dark)'), AZ = sor('(prefers-reduced-motion:reduce)'), RAD = Math.PI / 180, dinle = new Set();
/** İzmir'de güneşin doğuşu ve batışı: günün dakikası */
export function gunes(t = Date.now()) {
  const d = new Date(t + 3 * 3600e3), n = Math.floor((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5), b = 2 * Math.PI * (n - 81) / 365;
  const esit = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b), egim = 23.45 * RAD * Math.sin(b), enlem = 38.42 * RAD, yay = Math.acos((Math.sin(-0.833 * RAD) - Math.sin(enlem) * Math.sin(egim)) / (Math.cos(enlem) * Math.cos(egim))) / RAD * 4, ogle = 720 + (45 - 27.14) * 4 - esit;
  return [ogle - yay, ogle + yay];
}
/** Hava karardı mı: güneş battıktan çeyrek saat sonra, doğmadan çeyrek saat öncesine kadar */
export function karanlik(t = Date.now()) { const d = new Date(t + 3 * 3600e3), dk = d.getUTCHours() * 60 + d.getUTCMinutes(), [a, b] = gunes(t); return dk < a - 15 || dk > b + 15; }

/** Kişinin seçimi: 'oto' (telefonu koyuysa ya da hava karardıysa koyu), 'acik', 'koyu' */
export const secim = () => bellek.oku().gorunum || 'oto';
export const koyuMu = () => { const s = secim(); return s === 'koyu' || (s === 'oto' && (KOYU.matches || karanlik())); };
/** Manzaranın ışığı. Gündüz koyu görünüm seçilmişse günbatımı, hava karardıysa mehtap */
export const isik = () => (ISIK || (!koyuMu() ? 'gunduz' : karanlik() ? 'gece' : 'aksam'));
let ISIK = null; export const isikDene = v => { ISIK = v; };
export const sakinMi = () => !!bellek.oku().sakin || AZ.matches;
export function gorunumKoy(s) { bellek.yaz({ gorunum: s }); uygula(); }
export function hareketKoy(az) { bellek.yaz({ sakin: az ? 1 : 0 }); uygula(); }
/** Görünüm değişince çağrılacak iş */
export const degisince = f => dinle.add(f);
let son = '';
export function uygula() {
  const e = document.documentElement, t = (ISIK ? ISIK !== 'gunduz' : koyuMu()) ? 'gece' : 'gunduz', im = `${t}|${isik()}|${sakinMi()}`; if (im === son) return; son = im;
  e.dataset.tema = t; e.dataset.isik = isik(); e.classList.toggle('still', sakinMi()); try { sessionStorage.setItem('tema', t); } catch { /* gizli sekme */ } for (const f of dinle) f();
}
/** Telefonun ayarı değişince ya da hava kararınca ekran kendiliğinden döner */
export function izle() { KOYU.addEventListener('change', uygula); AZ.addEventListener('change', uygula); setInterval(() => { if (!document.hidden) uygula(); }, 60e3); document.addEventListener('visibilitychange', () => { if (!document.hidden) uygula(); }); uygula(); }
