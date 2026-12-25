"""0.3 ekranları, sahte canlı servisle.  python3 test/ekran3.py <klasör> [--koyu] [--gen 390] [--boy 844] [--saat "2026-12-25 12:00:00"] [sahne ...]
Sahneler: ilk plan simdi ara durak pano otobus harita hepsi"""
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
KAPI = 8700 + os.getpid() % 900; sahte = subprocess.Popen(['node', f'{KOK}/test/sahte-servis.mjs', str(KAPI), saat], stdout=subprocess.PIPE); sahte.stdout.readline(); [urllib.request.urlopen(f'http://127.0.0.1:{KAPI}/hayalet/{h}').read() for h in os.environ.get('HAYALET', '').split(',') if h]; t0 = time.time(); bas = dt.datetime.strptime(saat, '%Y-%m-%d %H:%M:%S'); HATA = []
SAHTE = """(()=>{let t='';window.__cubuk=[];window.Telefon={surum:()=>3,surumAdi:()=>'0.3',bosluk:()=>'30,22,0',cubuk:(a,b)=>window.__cubuk.push([a,b]),hazir:()=>{},takip:()=>t,takipBaslat:j=>{const o=JSON.parse(j);window.__istek=o;t=JSON.stringify({...o,bildirim:true})},cikBaslat:j=>{const o=JSON.parse(j);window.__cik=o;const d=new Date(o.cik+3*3600e3);t=JSON.stringify({mod:'cik',cikDk:d.getUTCHours()*60+d.getUTCMinutes(),bildirim:true})},takipBitir:()=>{t=''},paylas:()=>{}}})()"""
EV = {'ad': 'Ev', 'tur': 'dugum', 'kod': [23746, 23747], 'ek': 5, 'duragi': 'Mustafa Fehmi Kubilay'}; IS = {'ad': 'Aliağa İZBAN', 'tur': 'dugum', 'kod': ['1-1']}; KONAK = {'ad': 'Konak iskelesi', 'tur': 'dugum', 'kod': ['4-1']}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    def yeni(bel=None, w=W, h=H, tel=True):
        c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='tr-TR', timezone_id='Europe/Istanbul', service_workers='block', color_scheme='dark' if koyu else 'light', geolocation={'latitude': 38.6012, 'longitude': 27.0690}, permissions=['geolocation'], user_agent='Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36')
        s = c.new_page(); fark = int((bas - dt.datetime(1970, 1, 1)).total_seconds() * 1000) - 3 * 3600_000 - int(t0 * 1000)
        s.add_init_script(f"(()=>{{const F={fark},D=Date;class E extends D{{constructor(...a){{a.length?super(...a):super(D.now()+F)}}static now(){{return D.now()+F}}}};window.Date=E}})()")
        if tel: s.add_init_script(SAHTE)
        if bel: s.add_init_script(f"if(!localStorage.getItem('yetisir'))localStorage.setItem('yetisir',{json.dumps(json.dumps(bel))})")
        s.on('pageerror', lambda e: HATA.append(str(e)[:300])); s.on('console', lambda m: HATA.append('konsol: ' + m.text[:200]) if m.type == 'error' and 'Failed to load' not in m.text else None)
        def serv(r): u = r.request.url.split('/api/iztek/')[1]; r.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=urllib.request.urlopen(f'http://127.0.0.1:{KAPI}/api/iztek/{u}').read())
        s.route('**/openapi.izmir.bel.tr/**', serv); s.route('**/raw.githubusercontent.com/**', ham); s.route('**/barankaplan35.github.io/**', lambda r: r.abort()); s.goto(url); s.wait_for_function('window.__uyg&&window.__uyg.A', timeout=20000); s.wait_for_timeout(900); return s
    def cek(s, ad, tam=False):
        s.screenshot(path=f'{cik}/{ad}{ek}.png', full_page=tam)
        if s.evaluate('document.documentElement.scrollWidth>document.documentElement.clientWidth'): print('TAŞMA', ad, s.evaluate("[...document.querySelectorAll('.ekran:not([hidden]) *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,5).map(e=>e.tagName+'.'+e.className+'#'+e.id)"))
    V = lambda ad: ad in sahne or 'hepsi' in sahne; PL = {'yerler': {'Ev': EV}, 'yolculuk': {'nereden': EV, 'nereye': IS, 'mod': 'var', 'saat': 840, 'gun': 0}}
    if V('ilk'): s = yeni(); cek(s, 'ilk')
    if V('plan'): s = yeni(PL); s.wait_for_timeout(2500); cek(s, 'plan'); cek(s, 'plan-tam', True); print('PLAN:', s.inner_text('#y-karar'), '|', s.inner_text('#y-cumle')); print(s.inner_text('#y-serit').replace('\n', ' / '))
    if V('paylas'): s = yeni(PL); s.wait_for_timeout(2000); s.evaluate("window.Telefon.paylas=(a,m)=>{window.__p=m}"); s.click('#y-paylas'); s.wait_for_timeout(300); print('PAYLAŞ:', s.evaluate('window.__p')); s.evaluate("document.querySelector('#y-paylas').scrollIntoView({block:'center'})"); s.wait_for_timeout(300); cek(s, 'paylas')
    if V('konak'): s = yeni({'yolculuk': {'nereden': EV, 'nereye': KONAK, 'mod': 'var', 'saat': 540, 'gun': 0}}); s.wait_for_timeout(1500); cek(s, 'konak'); cek(s, 'konak-tam', True); print('KONAK:', s.inner_text('#y-karar'), '|', s.inner_text('#y-cumle'))
    if V('simdi'): s = yeni({'yolculuk': {'nereden': IS, 'nereye': EV, 'mod': 'cik', 'saat': 840, 'gun': 0}}); s.wait_for_timeout(2500); cek(s, 'simdi'); print('ŞİMDİ:', s.inner_text('#y-karar'), '|', s.inner_text('#y-cumle'))
    if V('ara'): s = yeni({'konum': [38.601, 27.069]}); s.click('#y-nereye' if s.is_visible('#y-nereye') else '.buyuk-satir'); s.wait_for_timeout(300); cek(s, 'ara1'); s.fill('#ara-giris', 'kubilay'); s.wait_for_timeout(500); cek(s, 'ara2')
    if V('saat'): s = yeni(PL); s.wait_for_timeout(800); s.click('#y-ne'); s.wait_for_timeout(300); cek(s, 'saat')
    if V('durak'): s = yeni({'konum': [38.601, 27.069]}); s.click('[data-git=duraklar]'); s.wait_for_timeout(300); s.click('text=Yakınımdaki duraklar'); s.wait_for_timeout(900); cek(s, 'durak1')
    if V('pano'): s = yeni({'konum': [38.601, 27.069]}); s.click('[data-git=duraklar]'); s.fill('#duraklar input', 'menemen aktarma'); s.wait_for_timeout(500); s.click('.arama li:nth-child(1) button'); s.wait_for_timeout(5500); cek(s, 'pano'); cek(s, 'pano-tam', True)
    if V('otobus'): s = yeni(); s.click('[data-git=ana]'); s.wait_for_timeout(400); cek(s, 'sec1'); s.fill('#hat-ara', '868'); s.wait_for_timeout(400); cek(s, 'sec2'); s.click('#sec-pano button'); s.wait_for_timeout(2500); cek(s, 'otobus'); cek(s, 'otobus-tam', True); print('OTOBÜS:', s.inner_text('#karar'), '|', s.inner_text('#cumle'))
    if V('harita'): s = yeni(PL); s.wait_for_timeout(1800); s.click('#y-harita'); s.wait_for_timeout(1500); cek(s, 'harita')
    if V('uzunsayim'):   # beş dakika gerçek hızla sayım: on ve beş dakika kala söylenenler yazılıyor mu
        s = yeni({'konum': [38.601, 27.069]}); s.evaluate("location.hash='#sayim'"); s.wait_for_timeout(600); s.click('text=Sayıma başla'); s.wait_for_timeout(500); s.fill('#ara-giris', 'menemen izban'); s.wait_for_timeout(500); s.click('#ara li:has-text("Menemen İzban") button'); s.wait_for_timeout(int(os.environ.get('SURE', '330')) * 1000); cek(s, 'uzunsayim', True)
        for q in json.loads(s.evaluate("localStorage.getItem('sayim')"))[-1]['L'][:14]: print(q['h'], q['ad'], {k: (dt.datetime.utcfromtimestamp(q[k] / 1000 + 10800).strftime('%H:%M:%S') if k in ('v', 'k', 'gor', 'tah', 't10', 't5', 'yeni') else q[k]) for k in ('k', 'v', 'gor', 'tah', 't10', 't5', 'yeni', 'b5', 'b1') if k in q})
    if V('sayim'):
        s = yeni({'konum': [38.601, 27.069]}); s.evaluate("location.hash='#sayim'"); s.wait_for_timeout(600); cek(s, 'sayim0'); s.click('text=Sayıma başla'); s.wait_for_timeout(500); s.fill('#ara-giris', 'kubilay'); s.wait_for_timeout(500); s.click('#ara li:has-text("Mustafa Fehmi Kubilay") button'); s.wait_for_timeout(5500); cek(s, 'sayim1'); print('SAYIM:', s.inner_text('#s-ozet'), '|', s.inner_text('#s-liste').replace('\n', ' / ')[:500])
        s.click('#s-liste li:nth-child(1) button'); s.wait_for_timeout(400); cek(s, 'sayim2'); print(s.inner_text('#s-ozet'), '|', s.inner_text('#s-liste li:last-child').replace('\n', ' / ')); s.click('text=Sayımı bitir'); s.wait_for_timeout(500); cek(s, 'sayim3'); s.evaluate("window.Telefon.paylas=(a,m)=>{window.__p=m}"); s.click('text=Dosyayı paylaş'); print(s.evaluate('window.__p'))
    if V('model'): s = yeni(); s.click('text=Tahminler nasıl yapılıyor?'); s.wait_for_timeout(1500); print('EKRAN:', s.evaluate('document.body.dataset.ekran')); cek(s, 'model'); cek(s, 'model-tam', True)
    if V('yer'):       # durak adı bilmeyen biri: hastanenin adını yazıyor
        q = os.environ.get('YER', 'çiğli eğitim'); s = yeni(); s.click('.buyuk-satir:nth-child(2)'); s.wait_for_timeout(400); cek(s, 'yer0'); s.fill('#ara-giris', q); s.wait_for_timeout(700); cek(s, 'yer1'); print('ARAMA:', s.inner_text('#ara .arama').replace('\n', ' / ')[:600]); s.click('#ara .arama li:nth-child(1) button'); s.wait_for_timeout(500); cek(s, 'yer2')
        s.click('text=Bulunduğum yer'); s.wait_for_timeout(3500); cek(s, 'yer3'); cek(s, 'yer3-tam', True); print('YER:', s.inner_text('#y-karar'), '|', s.inner_text('#y-cumle')); print(s.inner_text('#y-serit').replace('\n', ' / ')); s.evaluate("window.Telefon.paylas=(a,m)=>{window.__p=m}"); s.click('#y-tarif'); print('TARİF:', s.evaluate('window.__p'))
        s.click('#y-gelen'); s.wait_for_timeout(700); cek(s, 'yer4', True); print('GELEN:', s.inner_text('#duraklar').replace('\n', ' / ')[:900])
    if V('kesik'):     # belediyenin servisi susunca son yerden devam ediyor mu
        s = yeni({'yolculuk': {'nereden': {**EV, 'ad': 'Kubilay', 'ek': 0}, 'nereye': IS, 'mod': 'cik', 'saat': 840, 'gun': 0}}); s.wait_for_timeout(4000); print('ÖNCE:', s.inner_text('#y-karar'), '|', s.inner_text('#y-serit').replace('\n', ' / ')[:330])
        s.unroute('**/openapi.izmir.bel.tr/**'); s.route('**/openapi.izmir.bel.tr/**', lambda r: r.fulfill(status=401, body='')); s.wait_for_timeout(42000); cek(s, 'kesik1', True); print('KESİK:', s.evaluate('window.__uyg.C.hata'), s.inner_text('#y-karar'), '|', s.inner_text('#y-serit').replace('\n', ' / ')[:420])
    if V('rayli'):
        s = yeni({'konum': [38.601, 27.069]}); s.click('[data-git=duraklar]'); s.wait_for_timeout(500); cek(s, 'rayli0', True)
        for ad, d in (('İZBAN', 'rayli1'), ('Çiğli Tramvayı', 'rayli2'), ('Metro', 'rayli3')): s.click(f'.rayli button:has-text("{ad}")'); s.wait_for_timeout(300); cek(s, d, True); print(ad, s.inner_text('#duraklar').replace('\n', ' / ')[:900]); s.click('.geri'); s.wait_for_timeout(200)
    if V('ozel'):  # --kimden 'kod,kod;ek' --kime 'kod' --kac dakika
        kd = lambda t: [int(x) if x.isdigit() else x for x in t.split(',')]
        s = yeni({'yolculuk': {'nereden': {'ad': os.environ.get('KIMDENAD', 'Ev'), 'tur': 'dugum', 'kod': kd(os.environ['KIMDEN']), 'ek': 5}, 'nereye': {'ad': os.environ.get('KIMEAD', 'Hedef'), 'tur': 'dugum', 'kod': kd(os.environ['KIME'])}, 'mod': os.environ.get('MOD', 'var'), 'saat': int(os.environ.get('KAC', '840')), 'gun': int(os.environ.get('GUN', '0'))}}); s.wait_for_timeout(3000); cek(s, 'ozel'); cek(s, 'ozel-tam', True); print('ÖZEL:', s.inner_text('#y-karar'), '|', s.inner_text('#y-cumle'))
        if s.is_visible('#y-harita'): s.click('#y-harita'); s.wait_for_timeout(1500); cek(s, 'ozel-harita')
    if V('tablet'):
        for ad, w, h in (('t1', 800, 1280), ('t2', 1280, 800)): s = yeni(PL, w, h); s.wait_for_timeout(2500); cek(s, ad); s.click('[data-git=duraklar]'); s.wait_for_timeout(900); print(ad, 'duraklarda plan', s.evaluate('!!document.querySelector("#harita-bilgi")?.textContent.includes("çık,")')); s.click('[data-git=yol]'); s.wait_for_timeout(1200); print(ad, 'yolculukta plan', s.evaluate('!!document.querySelector("#harita-bilgi")?.textContent.includes("çık,")'))
    b.close()
sahte.kill(); print('hatalar:', HATA or 'yok')
