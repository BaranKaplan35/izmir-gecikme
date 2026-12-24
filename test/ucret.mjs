// Uygulamanın hesapladığı ücretler, ESHOT ve İZBAN'ın resmî hesaplayıcılarının 24 Aralık 2026'daki cevaplarıyla aynı mı?  node test/ucret.mjs
import fs from 'node:fs'; import { ucret } from '../uygulama/js/hesap.js';
const v = JSON.parse(fs.readFileSync('uygulama/veri.json')), U = v.ucret; let h = 0;
const sira = (hat, yon, id) => v.hat[hat].yon[yon].durak.findIndex(d => d[0] === id), bak = (ad, a, b) => { const iyi = a === b; if (!iyi) h++; console.log(iyi ? 'tamam' : 'HATA ', ad, a, iyi ? '' : 'beklenen ' + b); };
const otobus = (hat, yon, bin, inen, dk = 720) => [0, 1, 2, 3].map(k => ucret(U, hat, yon, k, sira(hat, yon, bin), sira(hat, yon, inen), 'izban', 4, null, dk));
// [tam, genç, öğretmen, 60 yaş]: binişte kartta olması gereken ve yolculuğun tutarı
let r = otobus(800, 1, 23802, 30013); [58.3, 32.6, 34.65, 43.6].forEach((b, i) => { bak('800 baştan sona, bloke', r[i].bloke, b); bak('800 baştan sona, tutar', r[i].oto, b); });
r = otobus(800, 1, 23802, 24192); [33, 16.5, 22, 27.5].forEach((b, i) => bak('800 Menemen Garaj’a, tutar', r[i].oto, b)); bak('800 Menemen Garaj’a, bloke', r[0].bloke, 58.3);
r = otobus(800, 1, 21402, 30013); [51.59, 28.33, 31.3, 39.33].forEach((b, i) => bak('800 Koyundere’den', r[i].bloke, b));
r = otobus(800, 1, 23802, 30013, 1150); bak('800 Halk Taşıt, tam', r[0].bloke, 29.15); bak('800 Halk Taşıt, genç', r[1].bloke, 16.3);
bak('602 baştan sona, tam', otobus(602, 1, 23802, 31553)[0].bloke, 66.66); bak('602 dönüş, tam', otobus(602, 2, 31553, 23802)[0].bloke, 66);
const tren = (hat, ist, cik) => [0, 1, 2, 3].map(k => ucret(U, hat, 1, k, 0, 30, 'izban', ist, cik, 720));
r = tren(800, 4, 34); [177.37, 76.03, 89.03, 102.19].forEach((b, i) => bak('İZBAN Menemen, bloke', r[i].tren, b)); [58.17, 24.38, 37.38, 42.59].forEach((b, i) => bak('İZBAN Menemen-Alsancak', r[i].trenTutar, b));
r = tren(748, 4, 34); [137.37, 59.53, 59.53, 68.69].forEach((b, i) => bak('aktarmalı bloke', r[i].tren, b)); [18.17, 7.88, 7.88, 9.09].forEach((b, i) => bak('aktarmalı Alsancak', r[i].trenTutar, b)); bak('748 + tren, kartta', r[0].kartta, 172.37); bak('748 + Alsancak, toplam', r[0].toplam, 53.17);
bak('İZBAN Menemen-Aliağa', tren(800, 4, 1)[0].trenTutar, 47.43); bak('İZBAN Ulukent-Alsancak', tren(800, 6, 34)[0].trenTutar, 47.39);
console.log(h ? `${h} HATA` : 'hepsi resmî hesaplayıcıyla aynı'); process.exit(h ? 1 : 0);
