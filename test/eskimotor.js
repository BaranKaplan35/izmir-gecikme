// Çok eski tarayıcı motorunda (Chrome 83, hiç güncellenmemiş Android 11) ekranlar. kullanım: node eskimotor.js <klasör> [--kaynak uygulama]
// Motor yolu ve sürücü: ESKI=/home/claude/eskikrom
const yol = require('path'), fs = require('fs'), http = require('http'), { spawn } = require('child_process');
const ESKI = process.env.ESKI || '/home/claude/eskikrom', CIK = process.argv[2] || '/tmp', KOK = yol.join(__dirname, '..');
process.env.FONTCONFIG_PATH = '/etc/fonts';
const pup = require(`${ESKI}/surucu/node_modules/puppeteer-core`), bekle = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  fs.mkdirSync(CIK, { recursive: true }); const P = 8791, sahte = spawn('node', [yol.join(__dirname, 'sahte-servis.mjs'), String(P)], { stdio: 'ignore' }); process.on('exit', () => sahte.kill());
  const TUR = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/json' };
  const srv = http.createServer((q, c) => { const d = yol.join(KOK, 'uygulama', decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(d, (h, v) => { c.writeHead(h ? 404 : 200, { 'content-type': TUR[yol.extname(d)] || 'text/plain' }); c.end(h ? '' : v); }); }).listen(0); await bekle(900);
  const b = await pup.launch({ executablePath: `${ESKI}/chromium`, headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--hide-scrollbars', '--proxy-server=direct://', '--proxy-bypass-list=*'], defaultViewport: { width: 412, height: 860, deviceScaleFactor: 2, isMobile: true, hasTouch: true } });
  const s = await b.newPage(), H = globalThis.HATA = []; s.on('error', e => console.log('SAYFA ÇÖKTÜ', e.message)); s.on('console', m => (m.type() === 'error' || /yüz|açılamadı/.test(m.text())) && !/CERT_AUTH/.test(m.text()) && H.push(m.text().slice(0, 300))); s.on('pageerror', e => H.push(String(e.message || e).slice(0, 300))); await s.emulateTimezone('Europe/Istanbul');
  const U = `http://127.0.0.1:${srv.address().port}/?servis=http://127.0.0.1:${P}`, cek = ad => s.screenshot({ path: `${CIK}/eski-${ad}.png` });
  await s.goto(U); await bekle(2500); await cek('ilk');
  await s.evaluate(() => localStorage.setItem('yetisir', JSON.stringify({ yerler: { Ev: { ad: 'Ev', tur: 'dugum', kod: [20189, 20194], ek: 5, duragi: 'Bostanlı Pazaryeri' } }, yolculuk: { nereden: { ad: 'Ev', tur: 'dugum', kod: [20189, 20194], ek: 5 }, nereye: { ad: 'Aliağa İZBAN', tur: 'dugum', kod: ['1-1'] }, mod: 'cik', saat: 1200, gun: 0 } })));
  await s.reload(); await bekle(5000); await cek('gun'); await s.click('#y-gor'); await bekle(900); await cek('plan'); await s.evaluate(() => scrollTo(0, 900)); await bekle(300); await cek('plan2'); await s.evaluate(() => scrollTo(0, 0));
  await s.click('#p-bas .to'); await bekle(600); await s.type('#ara-giris', 'seyrek'); await bekle(1500); await cek('ara'); console.log('arama ölçüleri', await s.evaluate(() => JSON.stringify(['#ara', '#ara .sheet', '#ara .searchBox', '#ara .options'].map(q => { const k = document.querySelector(q), r = k.getBoundingClientRect(); return [q, r.top | 0, r.height | 0, k.scrollTop | 0]; }))));
  await s.evaluate(() => history.back()); await bekle(500); await s.click('#p-bas .round'); await bekle(500); await s.click('#y-gok .brand .round'); await bekle(500); await cek('menu'); await s.evaluate(() => history.back()); await bekle(400);
  await s.click('#alt [data-git=duraklar]'); await bekle(900); await cek('duraklar'); await s.click('#alt [data-git=ana]'); await bekle(900); await cek('yolda'); await s.evaluate(() => { location.hash = '#sefer'; }); await bekle(900); await cek('sefer');
  console.log('sürüm', await b.version(), '| boşluk desteği', await s.evaluate(() => document.documentElement.dataset.eski || 'yok'), '| hata', H.length ? H : 'yok'); await b.close(); srv.close(); sahte.kill(); process.exit(0);
})().catch(e => { console.log('BOZUK', String(e).slice(0, 300), globalThis.HATA); process.exit(1); });
