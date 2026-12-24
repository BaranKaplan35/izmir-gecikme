// Uygulamayı öykünücüde açar, gerçek canlı otobüslerden birini seçip takibi başlatır, ekranı kapatır ve uyarının gelmesini bekler.
import { execFileSync, spawnSync } from 'node:child_process'; import fs from 'node:fs';
const [apk, cik, api] = process.argv.slice(2), P = 'com.raintigerstudio.yetisirmiyim', bekle = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync(cik, { recursive: true }); const kayit = []; const yaz = (...a) => { const s = `${new Date().toLocaleTimeString('tr-TR', { timeZone: 'Europe/Istanbul' })} ${a.join(' ')}`; console.log(s); kayit.push(s); fs.writeFileSync(`${cik}/kayit.txt`, kayit.join('\n')); };
const adb = (...a) => { const r = spawnSync('adb', a, { encoding: 'utf8', maxBuffer: 5e7 }); return (r.stdout || '') + (r.stderr || ''); };
const kare = ad => { const b = execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 5e7 }); fs.writeFileSync(`${cik}/${ad}.png`, b); yaz('görüntü', ad, b.length); };
async function sayfa() {
  let soket = ''; for (let i = 0; i < 30 && !soket; i++) { soket = (adb('shell', 'cat /proc/net/unix').match(/webview_devtools_remote_\d+/) || [''])[0]; if (!soket) await bekle(500); }
  if (!soket) throw new Error('WebView bulunamadı'); adb('forward', 'tcp:9222', 'localabstract:' + soket);
  let L = []; for (let i = 0; i < 20 && !L.length; i++) { try { L = (await (await fetch('http://127.0.0.1:9222/json')).json()).filter(x => x.type === 'page'); } catch { /* hazır değil */ } if (!L.length) await bekle(500); }
  const w = new WebSocket(L[0].webSocketDebuggerUrl); await new Promise((r, h) => { w.onopen = r; w.onerror = h; }); let no = 0; const B = {}; w.onmessage = m => { const j = JSON.parse(m.data); if (j.id) B[j.id]?.(j); };
  return { js: ifade => new Promise((r, h) => { const id = ++no; setTimeout(() => h(new Error('sayfa cevap vermedi: ' + ifade.slice(0, 80))), 90e3); B[id] = j => (j.result?.exceptionDetails ? h(new Error(JSON.stringify(j.result.exceptionDetails).slice(0, 400))) : r(j.result?.result?.value)); w.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression: ifade, awaitPromise: true, returnByValue: true, userGesture: true } })); }), kapat: () => w.close() };
}
const bildirimler = () => { const t = adb('shell', 'dumpsys notification --noredact'); const O = []; for (const p of t.split('NotificationRecord(').slice(1)) if (p.includes('pkg=' + P)) { const al = k => (p.match(new RegExp(`android\\.${k}=(?:String|SpannableString) \\((.*?)\\)\\n`)) || [])[1]; O.push([al('title'), al('text')].join(' | ')); } return [...new Set(O)]; };
let hata = 0;
try {
  yaz('kurulum', adb('install', '-r', apk).trim()); adb('logcat', '-c');
  yaz('açılış', adb('shell', `am start -W -n ${P}/.AnaEkran`).match(/TotalTime: \d+/)?.[0]); await bekle(400); kare('00-acilis'); await bekle(4000); kare('01-ilk');
  let s = await sayfa(); yaz('sürüm', await s.js('Telefon.surum() + " " + Telefon.surumAdi() + " boşluk " + Telefon.bosluk() + " ekran " + innerWidth + "x" + innerHeight + " ua " + navigator.userAgent'));
  // Canlı otobüsü olan yönleri gez, durağa 4-14 dakikası kalan birini seç
  const secili = await s.js(`(async () => { const b = ms => new Promise(r => setTimeout(r, ms)), O = []; const A = [...document.querySelectorAll('#sec .pano[data-grup] button')].map(x => x.ariaLabel);
    for (const a of A) { location.hash = '#sec'; await b(400); document.querySelector('#sec button[aria-label="' + a + '"]').click(); await b(3400); const L = [...document.querySelectorAll('#otobusler li')].map((l, i) => [i, l.innerText.replace(/\\n/g, ' ')]).filter(x => !/Tarifeye|bekliyor/.test(x[1])); for (const [i, t] of L) { const m = t.match(/ (\\d+) dk /); if (m && !/ sa /.test(t)) O.push([a, i, +m[1], t]); } O.push([a, -1, 999, document.querySelector('#karar').textContent + ' ' + document.querySelector('#cumle').textContent]); }
    return JSON.stringify(O); })()`); const O = JSON.parse(secili); for (const o of O) yaz('  ', o.join(' | '));
  const aday = O.filter(o => o[2] >= 5 && o[2] < 999).sort((a, b) => a[2] - b[2])[0]; if (!aday) throw new Error('canlı otobüs yok'); yaz('seçildi', aday.join(' | '));
  await s.js(`(async () => { const b = ms => new Promise(r => setTimeout(r, ms)); location.hash = '#sec'; await b(400); document.querySelector('#sec button[aria-label="${aday[0]}"]').click(); await b(3500); document.querySelectorAll('#otobusler button')[${aday[1]}].click(); await b(300); scrollTo(0, 0); })()`); await bekle(500); kare('02-ana');
  await s.js(`document.querySelector('.kart').scrollIntoView({ block: 'center' })`); await bekle(700); kare('03-kart');
  await s.js(`document.querySelector('[data-git=harita]').click()`); await bekle(6500); kare('04-harita'); adb('shell', 'input keyevent 4'); await bekle(900); yaz('geri tuşu sonrası', await s.js('document.body.dataset.ekran'));
  // İzin penceresi, sonra izinli takip
  await s.js(`scrollTo(0, 0); document.querySelector('#takip-dugme').scrollIntoView({ block: 'center' }); document.querySelector('#takip-dugme').click()`); await bekle(2500); kare('05-izin');
  for (const i of ['POST_NOTIFICATIONS', 'ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION']) adb('shell', `pm grant ${P} android.permission.${i}`);
  adb('shell', `am force-stop ${P}`); await bekle(800); adb('shell', `am start -n ${P}/.AnaEkran`); await bekle(4500); s = await sayfa(); yaz('yeniden açılınca', await s.js('document.body.dataset.ekran + " " + document.querySelector("#yon").textContent')); await bekle(3500);
  await s.js(`document.querySelectorAll('#otobusler button')[${aday[1]}]?.click(); document.querySelector('#takip-dugme').scrollIntoView({ block: 'center' }); document.querySelector('#takip-dugme').click()`); await bekle(9000); kare('06-takip'); yaz('takip', await s.js('Telefon.takip()')); yaz('bildirim', bildirimler().join(' || '));
  const servis = adb('shell', `dumpsys activity services ${P}`); yaz('ön plan servisi', /isForeground=true/.test(servis), (servis.match(/types=0x\w+|foregroundServiceType=\S+/) || [''])[0]);
  if (!/isForeground=true/.test(servis)) hata++;
  adb('shell', 'cmd statusbar expand-notifications'); await bekle(2200); kare('07-bildirim'); adb('shell', 'cmd statusbar collapse'); await bekle(800);
  s.kapat(); adb('shell', 'input keyevent 26'); yaz('ekran kapandı', adb('shell', 'dumpsys power').match(/mWakefulness=\w+/)?.[0]);
  const bas = Date.now(); let geldi = false, son = ''; while (Date.now() - bas < 16 * 60e3) { await bekle(10000); const b = bildirimler(), t = b.join(' || '); if (t !== son) { yaz('bildirim', t); son = t; } if (/hazırlan|Burada in/.test(t)) { geldi = true; break; } if (!b.length) { yaz('bildirim kalmadı'); break; } }
  yaz(geldi ? 'UYARI GELDİ, ekran kapalıyken' : 'UYARI GELMEDİ'); if (!geldi) hata++;
  adb('shell', 'input keyevent 224'); await bekle(1500); kare('08-kilit'); adb('shell', 'wm dismiss-keyguard'); await bekle(1500); adb('shell', 'cmd statusbar expand-notifications'); await bekle(1500); kare('09-uyari'); adb('shell', 'cmd statusbar collapse');
  const b2 = Date.now(); while (Date.now() - b2 < 9 * 60e3 && /isForeground=true/.test(adb('shell', `dumpsys activity services ${P}`))) await bekle(10000); const kapandi = !/isForeground=true/.test(adb('shell', `dumpsys activity services ${P}`)); yaz('takip kendiliğinden kapandı:', kapandi, Math.round((Date.now() - b2) / 1000), 'sn sonra'); if (!kapandi) hata++;
  adb('shell', 'cmd uimode night yes'); adb('shell', `am force-stop ${P}`); adb('shell', `am start -n ${P}/.AnaEkran`); await bekle(7000); kare('10-koyu'); s = await sayfa(); await s.js(`document.querySelector('#degistir').click()`); await bekle(900); kare('11-koyu-ilk');
  adb('shell', 'cmd uimode night no'); adb('shell', `am force-stop ${P}`); adb('shell', `am start -n ${P}/.AnaEkran`); await bekle(6000); s = await sayfa(); await s.js(`document.querySelector('#degistir').click()`); await bekle(1200); kare('13-acik-ilk'); yaz('çubuklar', adb('shell', 'dumpsys window windows').match(/yetisirmiyim[\s\S]{0,2500}?(apr=[A-Z_ |]+)/)?.[1] || '?');
  adb('shell', 'settings put system font_scale 1.3'); adb('shell', `am force-stop ${P}`); adb('shell', `am start -n ${P}/.AnaEkran`); await bekle(7000); kare('12-buyuk-yazi'); adb('shell', 'settings put system font_scale 1.0');
} catch (e) { hata++; yaz('HATA', e.stack || e); try { kare('99-hata'); } catch { /* yok */ } }
const log = adb('logcat', '-d', '-v', 'time'); fs.writeFileSync(`${cik}/logcat.txt`, log.split('\n').filter(l => /AndroidRuntime|FATAL|yetisir|raintiger|chromium|ForegroundService|WebView/i.test(l)).slice(-400).join('\n')); const cok = log.split('\n').filter(l => /FATAL EXCEPTION|ANR in com\.rain/.test(l)); yaz('çökme:', cok.length ? cok.join('\n') : 'yok'); if (cok.length) hata++;
yaz(hata ? `${hata} SORUN` : 'hepsi tamam'); process.exit(hata ? 1 : 0);
