"""Uygulamayı telefon boyutunda açar, canlı servis yerine kaydedilmiş gerçek konumları oynatır ve ekran görüntüsü alır.
   python3 test/ekran.py /tmp/dene "2026-12-24 21:12:00" """
import sys, csv, glob, json, threading, http.server, functools, datetime as dt, os, re
from playwright.sync_api import sync_playwright
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cik, bas = sys.argv[1], dt.datetime.strptime(sys.argv[2], '%Y-%m-%d %H:%M:%S')
koyu = '--koyu' in sys.argv
R = []
for f in glob.glob(f'{KOK}/veri/*/konum-*.csv'):
    for r in csv.DictReader(open(f)):
        R.append((dt.datetime.strptime(r['saat'], '%Y-%m-%d %H:%M:%S'), int(r['hat']), int(r['otobus']), int(r['yon']), r['enlem'], r['boylam'], r['cok']))
R.sort()
class S(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(S, directory=f'{KOK}/uygulama'))
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{srv.server_port}/'
ms = int((bas - dt.datetime(1970, 1, 1)).total_seconds() * 1000) - 3 * 3600_000
def servis(route):
    hat = int(route.request.url.split('/')[-1]); t = simdi()
    son = {}
    for r in R:
        if r[0] > t: break
        if r[1] == hat and r[6] == '0' and (t - r[0]).total_seconds() < 900: son[r[2]] = r
    route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps({'HataVarMi': False, 'HataMesaj': '', 'HatOtobusKonumlari': [{'OtobusId': r[2], 'Yon': r[3], 'KoorX': r[4].replace('.', ','), 'KoorY': r[5].replace('.', ',')} for r in son.values()]}))
def ham(route):
    a = route.request.url.split('/main/')[1]
    p = f'{KOK}/{a}'
    route.fulfill(status=200, headers={'access-control-allow-origin': '*'}, content_type='application/json', body=open(p).read()) if os.path.exists(p) else route.fulfill(status=404, headers={'access-control-allow-origin': '*'})
import time
t0 = time.time()
def simdi(): return bas + dt.timedelta(seconds=time.time() - t0)
hatalar = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    def yeni(w, h, o=3):
        c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=o, is_mobile=w < 900, has_touch=w < 900, locale='tr-TR', timezone_id='Europe/Istanbul', color_scheme='dark' if koyu else 'light', service_workers='block')
        s = c.new_page(); fark = ms - int(t0 * 1000)
        s.add_init_script(f"(()=>{{const F={fark},D=Date;class E extends D{{constructor(...a){{a.length?super(...a):super(D.now()+F)}}static now(){{return D.now()+F}}}};window.Date=E}})()")
        s.on('pageerror', lambda e: hatalar.append(str(e))); s.on('console', lambda m: hatalar.append(m.text) if m.type == 'error' else None)
        s.route('**/openapi.izmir.bel.tr/**', servis); s.route('**/raw.githubusercontent.com/**', ham)
        return s
    ek = '-koyu' if koyu else ''
    s = yeni(390, 844); s.goto(url); s.wait_for_timeout(900); s.screenshot(path=f'{cik}/1-sec{ek}.png')
    s.click('[aria-label^="748, Menemen"]'); s.wait_for_timeout(3500); s.screenshot(path=f'{cik}/2-ana{ek}.png'); s.screenshot(path=f'{cik}/2-ana-tam{ek}.png', full_page=True)
    print('748 Menemen:', s.inner_text('#karar'), '|', s.inner_text('#cumle'))
    for ad, k in (('749-m', '749, Menemen'), ('602-m', '602, Menemen'), ('800-m', '800, Menemen'), ('748-u', '748, Ulukent'), ('749-u', '749, Ulukent'), ('602-o', '602, Otogar'), ('800-b', '800, Bornova')):
        s.click('#degistir'); s.click(f'[aria-label^="{k}"]'); s.wait_for_timeout(3000); s.screenshot(path=f'{cik}/3-{ad}{ek}.png')
        print(k, ':', s.inner_text('#karar'), '|', s.inner_text('#cumle'), '|', ' ; '.join(x.replace('\n', ' ') for x in s.locator('#otobusler li').all_inner_texts()))
    s.click('[data-git=harita]'); s.wait_for_timeout(9000); s.screenshot(path=f'{cik}/4-harita{ek}.png')
    s.click('[data-git=kayit]'); s.wait_for_timeout(900); s.screenshot(path=f'{cik}/5-kayit{ek}.png', full_page=True)
    s.click('a[href="#defter"]'); s.wait_for_timeout(700); s.click('[aria-label="748 geldi"]'); s.click('.trn >> nth=0'); s.wait_for_timeout(300); s.screenshot(path=f'{cik}/6-defter{ek}.png', full_page=True)
    print('yatay taşma', s.evaluate("document.documentElement.scrollWidth>innerWidth"))
    g = yeni(1280, 800, 1); g.goto(url); g.wait_for_timeout(700); g.click('[aria-label^="748, Menemen"]'); g.wait_for_timeout(9000); g.screenshot(path=f'{cik}/7-genis{ek}.png')
    b.close()
print('hatalar:', hatalar or 'yok')
