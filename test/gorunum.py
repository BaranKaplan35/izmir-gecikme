"""Yeni görünümün ekranları, sahte canlı servisle.  python3 test/gorunum.py <klasör> [--koyu] [--gen 390] [--boy 844] [--saat "2026-12-25 12:00:00"] [sahne ...]
Sahneler: ilk gun plan simdi saat menu ara sefer karar sec otobus vapurda duraklar pano yer harita uzun yok hepsi"""
import sys, os, json, time, threading, http.server, functools, datetime as dt, subprocess, urllib.request
from playwright.sync_api import sync_playwright
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); A = sys.argv[1:]; cik = A.pop(0)
def ham(r):
    """Depodan okunan dosyalar (sonuc.json, karne.json, ozet.json) yanımızdaki kopyadan verilir"""
    if r.request.url.split('?')[0].endswith('/anlik.json') and os.environ.get('TRAFIK'):      # TRAFIK=0.15: şehirde yollar yüzde 15 yavaş
        w = 200; r.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps({'t': int(dt.datetime.fromisoformat(saat + '+03:00').timestamp()), 'b': [[float(os.environ['TRAFIK']) * w, w]] * 4})); return
    f = os.path.join(KOK, r.request.url.split('?')[0].split('/main/')[-1])
    r.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, path=f) if '/main/' in r.request.url and os.path.exists(f) and not f.endswith('model.json') else r.abort()


def al(ad, v):
    if ad in A: i = A.index(ad); A.pop(i); return A.pop(i)
    return v
koyu = '--koyu' in A; A = [a for a in A if a != '--koyu']; W, H = int(al('--gen', 390)), int(al('--boy', 844)); saat = al('--saat', '2026-12-25 12:00:00'); ek = al('--ek', '') + ('-koyu' if koyu else ''); sahne = A or ['hepsi']
class S(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(S, directory=f'{KOK}/uygulama')); threading.Thread(target=srv.serve_forever, daemon=True).start(); url = f'http://127.0.0.1:{srv.server_port}/'
KON = [float(x) for x in os.environ.get('KONUM', '38.4572,27.0960').split(',')]; VAP = json.load(open(os.environ['VAPUR'])) if os.environ.get('VAPUR') else None      # VAPUR=vapur.json (vapur dalı): iskele listeleri gerçek; IPTAL=17:30 o saatte kalkanları iptal gösterir
KAPI = 8700 + os.getpid() % 900; sahte = subprocess.Popen(['node', f'{KOK}/test/sahte-servis.mjs', str(KAPI), saat], stdout=subprocess.PIPE); sahte.stdout.readline(); [urllib.request.urlopen(f'http://127.0.0.1:{KAPI}/hayalet/{h}').read() for h in os.environ.get('HAYALET', '').split(',') if h]; t0 = time.time(); bas = dt.datetime.strptime(saat, '%Y-%m-%d %H:%M:%S'); HATA = []
SAHTE = """(()=>{let t='';window.__cubuk=[];window.Telefon={surum:()=>3,surumAdi:()=>'0.3',bosluk:()=>'30,22,0',cubuk:(a,b)=>window.__cubuk.push([a,b]),hazir:()=>{},takip:()=>t,takipBaslat:j=>{const o=JSON.parse(j);window.__istek=o;t=JSON.stringify({...o,bildirim:true})},cikBaslat:j=>{const o=JSON.parse(j);window.__cik=o;const d=new Date(o.cik+3*3600e3);t=JSON.stringify({mod:'cik',cikDk:d.getUTCHours()*60+d.getUTCMinutes(),bildirim:true})},takipBitir:()=>{t=''},paylas:()=>{}}})()"""
import atexit; atexit.register(sahte.kill)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    def yeni(bel=None, w=W, h=H, tel=True):
        c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='tr-TR', timezone_id='Europe/Istanbul', service_workers='block', color_scheme='dark' if koyu else 'light', geolocation={'latitude': KON[0], 'longitude': KON[1]}, permissions=['geolocation'], user_agent='Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36')
        s = c.new_page(); fark = int((bas - dt.datetime(1970, 1, 1)).total_seconds() * 1000) - 3 * 3600_000 - int(t0 * 1000)
        s.add_init_script(f"(()=>{{const F={fark},D=Date;class E extends D{{constructor(...a){{a.length?super(...a):super(D.now()+F)}}static now(){{return D.now()+F}}}};window.Date=E}})()")
        if tel: s.add_init_script(SAHTE)
        if bel: s.add_init_script(f"if(!localStorage.getItem('yetisir'))localStorage.setItem('yetisir',{json.dumps(json.dumps(bel))})")
        s.on('pageerror', lambda e: HATA.append(str(e)[:300])); s.on('console', lambda m: HATA.append('konsol: ' + m.text[:200]) if m.type == 'error' and 'Failed to load' not in m.text else None)
        def serv(r):
            if '/izdeniz/' in r.request.url:
                i, g = r.request.url.split('/')[-2:]; j = json.loads(json.dumps(VAP['kalkis'][i][g])) if VAP else {'gunId': int(g), 'seferler': []}
                for q in j['seferler']:
                    if q['KalkisSaati'][:5] in os.environ.get('IPTAL', '-').split(','): q['IptalMi'] = True; q['IptalAciklama'] = 'Olumsuz hava koşulları'
                r.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(j)); return
            u = r.request.url.split('/api/iztek/')[1]; r.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=urllib.request.urlopen(f'http://127.0.0.1:{KAPI}/api/iztek/{u}').read())
        s.route('**/openapi.izmir.bel.tr/**', serv); s.route('**/raw.githubusercontent.com/**', ham); s.route('**/barankaplan35.github.io/**', lambda r: r.abort()); s.goto(url); s.wait_for_function('window.__uyg&&window.__uyg.A', timeout=20000); s.wait_for_timeout(900); return s
    def cek(s, ad, tam=False):
        s.screenshot(path=f'{cik}/{ad}{ek}.png', full_page=tam)
        if s.evaluate('document.documentElement.scrollWidth>document.documentElement.clientWidth'): print('TAŞMA', ad, s.evaluate("[...document.querySelectorAll('.ekran:not([hidden]) *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,5).map(e=>e.tagName+'.'+e.className+'#'+e.id)"))
    V = lambda ad: ad in sahne or 'hepsi' in sahne
    YERLER = {'Ev': {'ad': 'Ev', 'tur': 'dugum', 'kod': [20189, 20194], 'ek': 5, 'duragi': 'Bostanlı Pazaryeri'}, 'İş': {'ad': 'İş', 'tur': 'dugum', 'kod': ['2-10'], 'duragi': 'Bornova Metro'}, 'Okul': {'ad': 'Okul', 'tur': 'dugum', 'kod': ['4-1'], 'duragi': 'Konak İskelesi'}}
    BORNOVA = {'ad': 'Bornova Metro', 'tur': 'dugum', 'kod': ['2-10']}; CIGLI = {'ad': 'Çiğli Eğitim ve Araştırma Hastanesi', 'tur': 'konum', 'e': 38.4936, 'b': 27.0487, 'r': 0, 'cins': 'Hastane'}
    GUN = lambda **k: {'yerler': YERLER, 'yolculuk': {'nereden': YERLER['Ev'], 'nereye': BORNOVA, 'mod': 'var', 'saat': int(os.environ.get('SAAT', '840')), 'gun': 0, 'an': {'İş': {'mod': 'var', 'saat': 810}, 'Okul': {'mod': 'var', 'saat': 900}}, **k}}
    soz = lambda s: s.evaluate("[...document.querySelectorAll('#y-karar,#y-alt,#y-sans,#p-karar,#p-alt,#p-sans,#p-not')].filter(e=>e.offsetParent).map(e=>e.textContent.replace('\\n',' ')).join(' | ')")
    def plana(s): s.click('#y-gor'); s.wait_for_timeout(500)
    if V('ilk'): s = yeni(); cek(s, 'ilk')
    if V('gun'): s = yeni(GUN()); s.wait_for_timeout(3500); cek(s, 'gun'); cek(s, 'gun-tam', True); print('GÜN:', soz(s), '|| yerler:', s.inner_text('#y-yerler').replace('\n', ' '), '|| kaçırırsan:', s.inner_text('#y-kacir').replace('\n', ' '))
    if V('plan'): s = yeni(GUN()); s.wait_for_timeout(2500); plana(s); cek(s, 'plan'); cek(s, 'plan-tam', True); print('PLAN:', soz(s)); print(s.inner_text('#y-serit').replace('\n', ' / '))
    if V('simdi'): s = yeni(GUN(mod='cik')); s.wait_for_timeout(2500); cek(s, 'simdi'); print('ŞİMDİ:', soz(s)); plana(s); cek(s, 'simdi-plan', True)
    if V('gec'): s = yeni(GUN(saat=int(os.environ.get('KAC', '750')))); s.wait_for_timeout(2500); cek(s, 'gec'); print('GEÇ:', soz(s)); plana(s); cek(s, 'gec-plan', True)
    if V('riskli'): s = yeni(GUN()); s.wait_for_timeout(2500); plana(s); s.locator('#y-pano button').last.click(); s.wait_for_timeout(500); cek(s, 'riskli-plan'); print('RİSKLİ:', soz(s)); s.click('#p-bas .round'); s.wait_for_timeout(500); cek(s, 'riskli'); print(soz(s))
    if V('saat'): s = yeni(GUN()); s.wait_for_timeout(1500); s.click('.goal'); s.wait_for_timeout(500); cek(s, 'saat')
    if V('menu'): s = yeni(GUN()); s.wait_for_timeout(1500); s.click('#y-gok .round'); s.wait_for_timeout(500); cek(s, 'menu')
    if V('ara'): s = yeni(GUN()); s.wait_for_timeout(1000); s.click('#y-ekler .quick'); s.wait_for_timeout(500); cek(s, 'ara1'); s.fill('#ara-giris', 'çiğli eğitim'); s.wait_for_timeout(700); cek(s, 'ara2')
    if V('sefer'): s = yeni({'sefer': {'konum': 1}, **GUN()}); s.wait_for_timeout(800); s.evaluate("document.querySelectorAll('#y-ekler .quick')[1].click()"); s.wait_for_timeout(1800); cek(s, 'sefer', True); s.locator('#sefer .kalkislar button').nth(int(os.environ.get('SIRA', '0'))).click(); s.wait_for_timeout(1500); cek(s, 'karar'); cek(s, 'karar-tam', True); print('SEFER:', s.inner_text('#s-karar'), '|', s.inner_text('#s-cumle'))
    if V('sec'): s = yeni(); s.click('[data-git=ana]'); s.wait_for_timeout(700); cek(s, 'sec'); cek(s, 'sec-tam', True)
    if V('otobus'): s = yeni(); s.click('[data-git=ana]'); s.wait_for_timeout(400); s.fill('#hat-ara', os.environ.get('HAT', '121')); s.wait_for_timeout(500); cek(s, 'otobus0'); s.click('#sec-pano button'); s.wait_for_timeout(2500); cek(s, 'otobus'); cek(s, 'otobus-tam', True); print('OTOBÜS:', s.inner_text('#karar'), '|', s.inner_text('#cumle'))
    if V('vapurda'): s = yeni(); s.click('[data-git=ana]'); s.wait_for_timeout(900); s.locator('#vapur-liste button').nth(0).click(); s.wait_for_timeout(900); cek(s, 'vapurda'); cek(s, 'vapurda-tam', True); print('VAPURDA:', s.inner_text('#r-karar'), '|', s.inner_text('#r-cumle'))
    if V('duraklar'): s = yeni(); s.click('[data-git=duraklar]'); s.wait_for_timeout(500); cek(s, 'duraklar', True); s.click('.rayli button:has-text("Vapur")'); s.wait_for_timeout(600); cek(s, 'iskeleler', True); s.click('.pageHead .round'); s.wait_for_timeout(200); s.click('.rayli button:has-text("Metro")'); s.wait_for_timeout(400); cek(s, 'metro', True)
    if V('pano'): s = yeni(); s.click('[data-git=duraklar]'); s.fill('#duraklar input', os.environ.get('DURAK', 'bostanlı iskele')); s.wait_for_timeout(700); cek(s, 'pano0'); s.click('#duraklar .liste:not([hidden]) li:nth-child(1) button'); s.wait_for_timeout(5500); cek(s, 'pano'); cek(s, 'pano-tam', True)
    if V('yer'): s = yeni(); s.click('[data-git=duraklar]'); s.fill('#duraklar input', 'çiğli eğitim'); s.wait_for_timeout(900); s.click('#duraklar .liste:not([hidden]) li:nth-child(1) button'); s.wait_for_timeout(900); cek(s, 'yer', True)
    if V('harita'): s = yeni(GUN()); s.wait_for_timeout(2500); plana(s); s.evaluate("document.querySelector('#y-harita').click()"); s.wait_for_timeout(1800); cek(s, 'harita-plan'); s.click('[data-git=yol]'); s.wait_for_timeout(300); s.click('[data-git=harita]'); s.wait_for_timeout(1500); cek(s, 'harita')
    if V('uzun'): s = yeni(GUN(nereye=CIGLI)); s.wait_for_timeout(3500); cek(s, 'uzun'); plana(s); cek(s, 'uzun-plan', True); print('UZUN:', soz(s))
    if V('kayit'): s = yeni(); s.evaluate("location.hash='#kayit'"); s.wait_for_timeout(1800); cek(s, 'kayit', True); s.evaluate("location.hash='#defter'"); s.wait_for_timeout(600); cek(s, 'defter', True); s.evaluate("location.hash='#sayim'"); s.wait_for_timeout(600); cek(s, 'sayim', True)
    if V('tablet'):
        for ad, w, h in (('t1', 800, 1280), ('t2', 1280, 800)): s = yeni(GUN(), w, h); s.wait_for_timeout(3000); cek(s, ad)
    b.close()
sahte.kill(); print('hatalar:', HATA or 'yok')
