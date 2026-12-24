"""Zor durumlar: gece, servis kapalı, konum izni var/yok, dar ekran. python3 test/durumlar.py /tmp/dene"""
import sys, os, re, json, time, threading, http.server, functools, datetime as dt, csv, glob
from playwright.sync_api import sync_playwright
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); cik = sys.argv[1]
R = sorted((dt.datetime.strptime(r['saat'], '%Y-%m-%d %H:%M:%S'), int(r['hat']), int(r['otobus']), int(r['yon']), r['enlem'], r['boylam'], r['cok']) for f in glob.glob(f'{KOK}/veri/*/konum-*.csv') for r in csv.DictReader(open(f)))
class S(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(S, directory=f'{KOK}/uygulama')); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{srv.server_port}/'
H = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    def yeni(saat, servis='var', w=390, h=844, konum=None, izin=True):
        bas = dt.datetime.strptime(saat, '%Y-%m-%d %H:%M:%S'); t0 = time.time()
        c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='tr-TR', timezone_id='Europe/Istanbul', service_workers='block', geolocation=konum, permissions=['geolocation'] if konum and izin else [])
        s = c.new_page(); fark = int((bas - dt.datetime(1970, 1, 1)).total_seconds() * 1000) - 3 * 3600_000 - int(t0 * 1000)
        s.add_init_script(f"(()=>{{const F={fark},D=Date;class E extends D{{constructor(...a){{a.length?super(...a):super(D.now()+F)}}static now(){{return D.now()+F}}}};window.Date=E}})()")
        s.on('pageerror', lambda e: H.append(str(e)))
        def serv(r):
            if servis == 'kapali': return r.abort()
            if servis == '429': return r.fulfill(status=429, headers={'access-control-allow-origin': '*'})
            hat = int(r.request.url.split('/')[-1]); t = bas + dt.timedelta(seconds=time.time() - t0); son = {}
            for x in R:
                if x[0] > t: break
                if x[1] == hat and x[6] == '0' and (t - x[0]).total_seconds() < 900: son[x[2]] = x
            r.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps({'HataVarMi': False, 'HatOtobusKonumlari': [{'OtobusId': x[2], 'Yon': x[3], 'KoorX': x[4].replace('.', ','), 'KoorY': x[5].replace('.', ',')} for x in son.values()]}))
        s.route('**/openapi.izmir.bel.tr/**', serv); s.route('**/raw.githubusercontent.com/**', lambda r: r.abort())
        s.goto(url); s.wait_for_timeout(500); return s
    def yaz(ad, s): print(f'{ad:22s}', s.inner_text('#karar'), '|', s.inner_text('#cumle'), '| tren:', s.inner_text('#trenler').replace('\n', ' ')[:90], '| oto:', s.inner_text('#otobusler').replace('\n', ' ')[:110])
    def tasma(ad, s):
        if s.evaluate('document.documentElement.scrollWidth>document.documentElement.clientWidth'): print('TAŞMA', ad)
    for ad, saat, hat in (('gece 02.30', '2026-12-25 02:30:00', '748, Menemen'), ('gece 04.10', '2026-12-25 04:10:00', '748, Menemen'), ('sabah 05.10', '2026-12-25 05:10:00', '748, Menemen'), ('gece 00.40', '2026-12-25 00:40:00', '800, Menemen'), ('pazar 14.00', '2026-12-27 14:00:00', '749, Menemen'), ('metro gece', '2026-12-25 00:05:00', '800, Bornova')):
        s = yeni(saat); tasma('seçim', s); s.click(f'[aria-label^="{hat}"]'); s.wait_for_timeout(1500); yaz(ad, s); tasma(ad, s)
    for d in ('kapali', '429'):
        s = yeni('2026-12-24 18:20:00', d); s.click('[aria-label^="748, Menemen"]'); s.wait_for_timeout(22000); yaz('servis ' + d, s); s.screenshot(path=f'{cik}/d-{d}.png'); s.click('[data-git=harita]'); s.wait_for_timeout(1500); print('  harita:', s.inner_text('#harita-bilgi'))
    s = yeni('2026-12-25 03:10:00'); s.click('[data-git=harita]'); s.wait_for_timeout(9000); print('gece harita:', s.inner_text('#harita-bilgi').replace('\n', ' '))
    s = yeni('2026-12-24 21:12:00'); s.click('[data-git=harita]'); s.wait_for_timeout(7000); print('akşam harita:', s.inner_text('#harita-bilgi').replace('\n', ' '))
    # Konum: 748 no'lu 22036 otobüsünün 21.12'deki yeri
    x = [r for r in R if r[2] == 22036 and r[3] == 1 and r[0] <= dt.datetime(2026, 12, 24, 21, 12)][-1]
    s = yeni('2026-12-24 21:12:20', konum={'latitude': float(x[4]) + 0.0003, 'longitude': float(x[5])}); s.click('#bul'); s.wait_for_timeout(9000); print('bul:', s.inner_text('#bul-durum'), s.locator('#bul-aday button').evaluate_all('a=>a.map(b=>b.ariaLabel)')); s.screenshot(path=f'{cik}/d-bul.png', full_page=True); tasma('bul', s)
    s.click('#bul-aday button >> nth=0'); s.wait_for_timeout(1500); yaz('bulunan', s)
    s = yeni('2026-12-24 21:12:20', konum=None); s.click('#bul'); s.wait_for_timeout(2500); print('izin yok:', s.inner_text('#bul-durum'))
    for w, h in ((320, 568), (360, 640), (430, 932)):
        s = yeni('2026-12-24 21:12:00', w=w, h=h); tasma(f'seçim {w}', s); s.screenshot(path=f'{cik}/d-{w}-sec.png'); s.click('[aria-label^="602, Menemen"]'); s.wait_for_timeout(1500); s.screenshot(path=f'{cik}/d-{w}.png'); tasma(str(w), s)
        for g in ('harita', 'kayit'): s.click(f'[data-git={g}]'); s.wait_for_timeout(600); tasma(f'{g} {w}', s)
        s.evaluate("location.hash='#defter'"); s.wait_for_timeout(500); tasma(f'defter {w}', s)
    b.close()
print('hatalar:', H or 'yok')
