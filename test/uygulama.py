"""Uygulamanın Android içindeki görünüşü: telefonun kendi parçaları sahte.  python3 test/uygulama.py <klasör> "<saat>" [--koyu]"""
import sys, os, json, time, threading, http.server, functools, datetime as dt, csv, glob
from playwright.sync_api import sync_playwright
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); cik = sys.argv[1]; bas = dt.datetime.strptime(sys.argv[2], '%Y-%m-%d %H:%M:%S'); koyu = '--koyu' in sys.argv; ek = '-koyu' if koyu else ''
R = sorted((dt.datetime.strptime(r['saat'], '%Y-%m-%d %H:%M:%S'), int(r['hat']), int(r['otobus']), int(r['yon']), r['enlem'], r['boylam'], r['cok']) for f in glob.glob(f'{KOK}/veri/*/konum-*.csv') for r in csv.DictReader(open(f)))
class S(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(S, directory=f'{KOK}/uygulama')); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{srv.server_port}/'; H = []
SAHTE = """(()=>{let t='';window.__cubuk=[];window.Telefon={surum:()=>1,surumAdi:()=>'0.1',bosluk:()=>'30,22',cubuk:(a,b)=>window.__cubuk.push([a,b]),hazir:()=>{},takip:()=>t,takipBaslat:j=>{const o=JSON.parse(j);window.__istek=o;t=JSON.stringify({...o,bildirim:true})},takipBitir:()=>{t=''},paylas:()=>{}}})()"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    def yeni(w=390, h=844, tel=True):
        t0 = time.time(); c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='tr-TR', timezone_id='Europe/Istanbul', service_workers='block', color_scheme='dark' if koyu else 'light', user_agent='Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36')
        s = c.new_page(); fark = int((bas - dt.datetime(1970, 1, 1)).total_seconds() * 1000) - 3 * 3600_000 - int(t0 * 1000)
        s.add_init_script(f"(()=>{{const F={fark},D=Date;class E extends D{{constructor(...a){{a.length?super(...a):super(D.now()+F)}}static now(){{return D.now()+F}}}};window.Date=E}})()")
        if tel: s.add_init_script(SAHTE)
        s.on('pageerror', lambda e: H.append(str(e)))
        def serv(r):
            hat = int(r.request.url.split('/')[-1]); t = bas + dt.timedelta(seconds=time.time() - t0); son = {}
            for x in R:
                if x[0] > t: break
                if x[1] == hat and x[6] == '0' and (t - x[0]).total_seconds() < 900: son[x[2]] = x
            r.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps({'HataVarMi': False, 'HatOtobusKonumlari': [{'OtobusId': x[2], 'Yon': x[3], 'KoorX': x[4].replace('.', ','), 'KoorY': x[5].replace('.', ',')} for x in son.values()]}))
        s.route('**/openapi.izmir.bel.tr/**', serv); s.route('**/raw.githubusercontent.com/**', lambda r: r.abort()); s.route('**/barankaplan35.github.io/**', lambda r: r.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body='{"kod":2,"surum":"0.2","apk":"indir/yetisir-miyim.apk","yenilik":"Ücretler eklendi."}'))
        s.goto(url); s.wait_for_timeout(700); return s
    def tasma(ad, s):
        if s.evaluate('document.documentElement.scrollWidth>document.documentElement.clientWidth'): print('TAŞMA', ad)
    s = yeni(); s.screenshot(path=f'{cik}/u1{ek}.png'); tasma('seçim', s); s.screenshot(path=f'{cik}/u1u{ek}.png', full_page=True)
    s.click('[aria-label^="748, Menemen"]'); s.wait_for_timeout(1800); s.screenshot(path=f'{cik}/u2{ek}.png'); print(s.inner_text('.kart').replace('\n', ' | ')); s.select_option('#u-cik', label='Biçerova'); s.select_option('#kart-tur', '1'); s.click('#takip-dugme'); s.wait_for_timeout(1300); print(s.inner_text('.kart').replace('\n', ' | ')); print(s.inner_text('#takip')); print(s.evaluate('JSON.stringify(window.__istek)'), s.evaluate('JSON.stringify(window.__cubuk)')); s.screenshot(path=f'{cik}/u3{ek}.png', full_page=True); tasma('ana', s)
    s.go_back(); s.wait_for_timeout(400); print('geri:', s.evaluate('document.body.dataset.ekran'))
    s.click('[aria-label^="800, Bornova"]'); s.wait_for_timeout(1500); print(s.inner_text('.kart').replace('\n', ' | ')); s.locator('.kart').screenshot(path=f'{cik}/u4{ek}.png')
    s = yeni(320, 568); tasma('seçim 320', s); s.screenshot(path=f'{cik}/u5{ek}.png'); s.click('[aria-label^="800, Menemen"]'); s.wait_for_timeout(1500); tasma('ana 320', s); s.locator('.kart').screenshot(path=f'{cik}/u6{ek}.png')
    for ad, w, h in (('t1', 800, 1280), ('t2', 1280, 800)): s = yeni(w, h); tasma(ad, s); s.screenshot(path=f'{cik}/{ad}s{ek}.png'); s.click('[aria-label^="748, Menemen"]'); s.wait_for_timeout(9000); s.screenshot(path=f'{cik}/{ad}{ek}.png'); tasma(ad, s)
    s = yeni(tel=False); print('indir görünüyor:', s.is_visible('#indir')); s.evaluate('scrollTo(0,9999)'); s.wait_for_timeout(200); s.screenshot(path=f'{cik}/u7{ek}.png')
    b.close()
print('hatalar:', H or 'yok')
