// Botu gerçek servise dokunmadan dener: hızlı sorguda 429, boş konum, tekrar eden satır ve aynı otobüsün iki yerde olması.
import http from 'node:http';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
let son = 0, n = 0, ret = 0;
const s = http.createServer((q, r) => {
  const t = Date.now(); if (t - son < 40) { ret++; r.writeHead(429).end(); return; } son = t; n++;
  const h = +q.url.split('/').pop(), k = Math.floor(n / 8), v = x => String(x.toFixed(6)).replace('.', ',');
  if (h === 800 && n % 9 === 0) { r.end(JSON.stringify({ HataVarMi: true, HataMesaj: 'x' })); return; }
  const o = [{ OtobusId: h * 10 + 1, Yon: 0, KoorX: v(38.6 + k / 500), KoorY: v(27.07) }, { OtobusId: h * 10 + 2, Yon: 1, KoorX: v(38.61), KoorY: v(27.06) }];
  if (h === 749) o.push({ OtobusId: 7493, Yon: 0, KoorX: '0', KoorY: '0' }, { ...o[1] }, { OtobusId: 7491, Yon: 0, KoorX: v(38.4), KoorY: v(27.1) });
  r.end(JSON.stringify({ HataVarMi: false, HataMesaj: '', HatOtobusKonumlari: o }));
}).listen(0, () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'kayit-'));
  const c = spawn('node', [new URL('../bot/kaydet.mjs', import.meta.url).pathname], { env: { ...process.env, ADRES: `http://127.0.0.1:${s.address().port}/`, VERI: d, DAKIKA: '0.15', TUR_SN: '1', ARA_MS: '60', BAS: '0000' }, stdio: ['ignore', 'pipe', 'inherit'] });
  let y = ''; c.stdout.on('data', x => y += x);
  c.on('exit', kod => {
    const g = fs.readdirSync(d)[0], K = fs.readFileSync(path.join(d, g, 'konum-0000.csv'), 'utf8').trim().split('\n').slice(1).map(x => x.split(',')), T = fs.readFileSync(path.join(d, g, 'tur-0000.csv'), 'utf8').trim().split('\n').slice(1).map(x => x.split(','));
    const der = (a, b) => { console.log((b ? 'tamam ' : 'HATA  ') + a); if (!b) process.exitCode = 1; };
    der('bot düzgün bitti', kod === 0 && /sorgu \d+/.test(y));
    der('boş konum yazılmadı', K.every(k => +k[4] > 37 && +k[5] > 26));
    der('duran otobüs bir kez yazıldı', K.filter(k => k[2] === '6022').length === 1);
    der('yürüyen otobüsün her yeri yazıldı', K.filter(k => k[2] === '6021').length > 2);
    der('iki yerde görünen otobüs işaretlendi', K.filter(k => k[2] === '7491').every(k => k[6] === '1') && K.filter(k => k[2] === '7492').every(k => k[6] === '0'));
    der('her sorgu tur dosyasında', T.length > 12 && T.filter(t => t[1] === '749').every(t => t[4] === '1' && t[5] === '1'));
    console.log(y.trim(), '| 429:', ret); s.close();
  });
});
