"""Ekranların işleri çalışıyor mu, sahte canlı servisle.  python3 test/islev.py <klasör> [--koyu] [--gen 390] [--boy 844] [--saat "2026-12-25 12:00:00"] [sahne ...]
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
    def yeni(bel=None, w=W, h=H, tel=True, izin=True):
        c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='tr-TR', timezone_id='Europe/Istanbul', service_workers='block', color_scheme='dark' if koyu else 'light', geolocation={'latitude': KON[0], 'longitude': KON[1]}, permissions=['geolocation'] if izin else [], user_agent='Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36')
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
    YERLER = {'Ev': {'ad': 'Ev', 'tur': 'dugum', 'kod': [20189, 20194], 'ek': 5, 'duragi': 'Bostanlı Pazaryeri'}, 'İş': {'ad': 'İş', 'tur': 'dugum', 'kod': ['2-10'], 'duragi': 'Bornova Metro'}}
    GUN = {'yerler': YERLER, 'yolculuk': {'nereden': YERLER['Ev'], 'nereye': {'ad': 'Konak İskelesi', 'tur': 'dugum', 'kod': ['4-1']}, 'mod': 'var', 'saat': 840, 'gun': 0, 'an': {'İş': {'mod': 'var', 'saat': 810}}}}
    KOTU = []; bak = lambda ad, iyi, ek='': (KOTU.append(ad) if not iyi else None, print('tamam' if iyi else 'HATA ', ad, str(ek)[:230]))
    ekr = lambda s: s.evaluate('document.body.dataset.ekran'); yol = lambda s: s.evaluate("JSON.parse(localStorage.getItem('yetisir')).yolculuk"); yaz = lambda s, q: s.inner_text(q).replace('\n', ' ')
    levha = lambda s: s.evaluate("!document.querySelector('#katman').hidden")
    # 1. İlk kullanış: yer aranır, konumdan çıkılır, plan gelir
    s = yeni(); s.click('#y-ara'); s.wait_for_timeout(400); s.fill('#ara-giris', 'konak iskele'); s.wait_for_timeout(600); s.click('#ara .options li:nth-child(1) button'); s.wait_for_timeout(3500); bak('ilk kullanış plana gider', ekr(s) == 'plan' and s.is_visible('#y-serit li'), yaz(s, '#p-karar') + ' | ' + yaz(s, '#p-alt')); bak('çıkış bulunduğu yer', yol(s)['nereden']['ad'] == 'Bulunduğum yer')
    s.go_back(); s.wait_for_timeout(500); bak('geri tuşu ilk ekrana döner', ekr(s) == 'yol', yaz(s, '#y-karar'))
    # 2. Konum izni yoksa çıkış yeri sorulur
    s = yeni(izin=False); s.click('#y-ara'); s.wait_for_timeout(300); s.fill('#ara-giris', 'bornova'); s.wait_for_timeout(600); s.click('#ara .options li:nth-child(1) button'); s.wait_for_timeout(1500); bak('izin yoksa nereden sorulur', ekr(s) == 'ara' and 'Nereden' in yaz(s, '#ara h2'), yaz(s, '#ara h2')); s.fill('#ara-giris', 'bostanlı pazaryeri'); s.wait_for_timeout(600); s.click('#ara .options li:nth-child(1) button'); s.wait_for_timeout(2500); bak('sonra plan gelir', ekr(s) == 'plan', yaz(s, '#p-karar'))
    # 3. Kayıtlı yer ekleme, yıldız, geçiş
    s = yeni(GUN); s.wait_for_timeout(2500); bak('üç düğme', s.locator('#y-yerler .mode').count() == 3, yaz(s, '#y-yerler')); s.click('#y-yerler .mode:nth-child(2)'); s.wait_for_timeout(2500); k = yol(s); bak('İş saati hatırlanır', k['nereye']['ad'] == 'İş' and k['saat'] == 810 and k['mod'] == 'var', yaz(s, '#y-karar') + ' | ' + yaz(s, '#y-ne')); s.click('#y-yerler .mode:nth-child(2)'); s.wait_for_timeout(500); bak('ikinci dokunuş planı açar', ekr(s) == 'plan')
    s.click('#p-bas .round'); s.wait_for_timeout(300); s.click('#y-yerler .mode:nth-child(3)'); s.wait_for_timeout(400); bak('Okul sorulur', yaz(s, '#ara h2') == 'Okulun nerede?', yaz(s, '#ara h2')); s.fill('#ara-giris', 'ege üniversitesi'); s.wait_for_timeout(700); s.click('#ara .options li:nth-child(1) button'); s.wait_for_timeout(600)
    if s.is_visible('.ara-ek .primary'): s.click('.ara-ek .round:last-child'); s.click('.ara-ek .primary'); s.wait_for_timeout(600)
    s.wait_for_timeout(2000); bak('Okul kaydedildi, ekranda', ekr(s) == 'yol' and 'Ekle' not in yaz(s, '#y-yerler'), yaz(s, '#y-yerler') + ' | ' + yaz(s, '#y-nereye'))
    s.click('#y-yerler .mode:nth-child(1)'); s.wait_for_timeout(2500); k = yol(s); bak('Ev dönüş yapar', k['nereye']['ad'] == 'Ev' and k['nereden']['ad'] == 'Okul', yaz(s, '#y-karar'))
    s = yeni(GUN); s.wait_for_timeout(2000); s.click('#y-gor'); s.wait_for_timeout(300); s.click('#p-yildiz'); s.wait_for_timeout(300); bak('kaydetme levhası', levha(s)); s.click('#katman .options button:nth-child(3)'); s.wait_for_timeout(600); bak('yıldız Okul yapar', s.evaluate("JSON.parse(localStorage.getItem('yetisir')).yerler.Okul.duragi") == 'Konak İskelesi' and not levha(s) and yol(s)['an']['Okul']['saat'] == 840, yaz(s, '#p-nereye'))
    # 4. Saat levhası
    s.click('#plan .goal'); s.wait_for_timeout(300); s.fill('#saat-giris', ''); s.type('#saat-giris', '1530'); d = s.input_value('#saat-giris'); s.click('#saat-tamam'); s.wait_for_timeout(2500); bak('saat yazılır', d == '15.30' and yol(s)['saat'] == 930 and '15.30' in yaz(s, '#p-ne'), d + ' ' + yaz(s, '#p-alt')); s.click('#plan .goal'); s.wait_for_timeout(300); s.click('#katman .timeControl .round:last-child'); d = s.input_value('#saat-giris'); s.go_back(); s.wait_for_timeout(400); bak('geri tuşu levhayı kapatır, ekranda kalır', not levha(s) and ekr(s) == 'plan' and d == '15.35' and yol(s)['saat'] == 930, d)
    s.click('#plan .goal'); s.wait_for_timeout(300); s.fill('#saat-giris', '9975'); s.click('#saat-tamam'); s.wait_for_timeout(600); bak('geçersiz saat kabul edilmez', yol(s)['saat'] == 930); levha(s) or (s.click('#plan .goal'), s.wait_for_timeout(300)); s.click('#saat-simdi'); s.wait_for_timeout(2500); bak('şimdi çıksam', yol(s)['mod'] == 'cik' and 'Şimdi' in yaz(s, '#p-ne'), yaz(s, '#p-karar') + ' | ' + yaz(s, '#p-alt') + ' | ' + yaz(s, '#p-sans'))
    # 5. Hatırlatma, paylaşma, tarif, dönüş, harita, gelenler
    s = yeni(GUN); s.wait_for_timeout(2500); s.click('#y-gor'); s.wait_for_timeout(300); s.click('#y-haber-dugme'); s.wait_for_timeout(600); c = s.evaluate('JSON.stringify({...window.__cik,yol:undefined,devam:undefined})'); bak('hatırlatma kurulur', bool(c) and 'kurulu' in yaz(s, '#y-haber-yazi'), c); s.click('#y-haber-dugme'); s.wait_for_timeout(600); bak('hatırlatma kapanır', 'titrerim' in yaz(s, '#y-haber-yazi') and yaz(s, '#y-haber-dugme') == 'Çıkışımı hatırlat')
    s.evaluate("window.Telefon.paylas=(a,m)=>{window.__p=m}"); s.click('#y-paylas'); p1 = s.evaluate('window.__p'); s.click('#y-tarif'); p2 = s.evaluate('window.__p'); bak('varış ve tarif paylaşılır', 'olurum' in p1 and '1.' in p2, p1 + ' || ' + p2.replace('\n', ' / ')); son = yaz(s, '#y-don'); s.click('#y-don'); s.wait_for_timeout(2500); k = yol(s); bak('dönüş', k['nereye']['ad'] == 'Ev' and 'Son çıkış' in son, son)
    s.click('#y-harita'); s.wait_for_timeout(1500); bak('haritada gör', ekr(s) == 'harita' and 'çık' in yaz(s, '#harita-bilgi'), yaz(s, '#harita-bilgi')); s.click('#harita-bilgi .yazi-dugme'); s.wait_for_timeout(400); bak('haritadan plana dönüş', ekr(s) == 'plan'); s.click('#y-gelen'); s.wait_for_timeout(700); bak('buraya ne geliyor', ekr(s) == 'duraklar', yaz(s, '#duraklar')[:120])
    # 6. Görünüm seçimi kalıcı
    s = yeni(GUN); s.click('#y-gok .round'); s.wait_for_timeout(300); s.click('#katman .ikiye button:nth-child(3)'); s.wait_for_timeout(300); a = s.evaluate('document.documentElement.dataset.tema'); s.click('#katman .sheetHead .round'); s.wait_for_timeout(400); s.reload(); s.wait_for_timeout(1500); bak('koyu görünüm kalıcı', a == 'gece' and s.evaluate('document.documentElement.dataset.tema') == 'gece', s.evaluate('document.documentElement.dataset.isik'))
    s.click('#y-gok .round'); s.wait_for_timeout(300); s.click('#katman .mini'); bak('hareket azalır', s.evaluate("document.documentElement.classList.contains('still')")); s.click('#katman .liste li:nth-child(1) button'); s.wait_for_timeout(300); bak('kayıtlı yerler', 'Bostanlı' in yaz(s, '#katman'), yaz(s, '#katman')[:120]); s.click('#katman .liste li:nth-child(2) .duzelt'); s.wait_for_timeout(300); bak('kayıt silinir', s.evaluate("!JSON.parse(localStorage.getItem('yetisir')).yerler['İş']")); s.click('#katman .sheetHead .round'); s.wait_for_timeout(500); bak('silinen yer düğmede Ekle olur', 'İş Ekle' in yaz(s, '#y-yerler'), yaz(s, '#y-yerler'))
    # 7. Sefer: saat seç, hatırlat, bindim
    s = yeni({'sefer': {'konum': 1}, **GUN}); s.wait_for_timeout(1000); s.click('#y-ekler .quick:nth-child(2)'); s.wait_for_timeout(1500); n = s.locator('#sefer .kalkislar button').count(); s.click('#sefer .turler .mode:nth-child(2)'); s.wait_for_timeout(300); m = s.locator('#sefer .kalkislar button').count(); bak('tür süzgeci', n > m > 0, f'{n} -> {m}'); s.locator('#sefer .kalkislar button').nth(0).click(); s.wait_for_timeout(1200); B = s.locator('#s-saatler button:not(.gecti)'); B.nth(min(3, B.count() - 1)).click(); s.wait_for_timeout(900); bak('sefer kararı', len(yaz(s, '#s-karar')) > 3, yaz(s, '#s-karar') + ' | ' + yaz(s, '#s-cumle')); s.is_visible('#s-haber-dugme') and (s.click('#s-haber-dugme'), s.wait_for_timeout(500)); bak('sefer hatırlatması', bool(s.evaluate('window.__cik')), s.evaluate('window.__cik&&window.__cik.once')); s.click('#s-bas .round'); s.wait_for_timeout(400); bak('başka sefer', s.is_visible('#sefer .searchBox')); s.click('.pageHead .round'); s.wait_for_timeout(300); bak('seferden yolculuğa', ekr(s) == 'yol')
    # 8. Sekmeler
    s = yeni(GUN)
    for g, e in (('ana', 'sec'), ('duraklar', 'duraklar'), ('harita', 'harita'), ('yol', 'yol')): s.click(f'#alt [data-git={g}]'); s.wait_for_timeout(500); bak(f'sekme {g}', ekr(s) == e, ekr(s))
    s.click('#alt [data-git=duraklar]'); s.fill('#duraklar input', 'bostanlı pazaryeri'); s.wait_for_timeout(700); s.click('#duraklar .liste:not([hidden]) li:nth-child(1) button'); s.wait_for_timeout(700); s.click('#duraklar .pageHead .round:last-child'); bak('durak yıldızlanır', s.evaluate("JSON.parse(localStorage.getItem('yetisir')).fav.length") == 1); s.click('#duraklar .primary'); s.wait_for_timeout(2500); bak('buradan yola çık', ekr(s) == 'plan', yaz(s, '#p-karar'))
    # 9. Web'de (telefon köprüsü yokken) hatırlatma düğmesi çıkmaz, öbür her şey çalışır
    s = yeni(GUN, tel=False); s.wait_for_timeout(2500); s.click('#y-gor'); s.wait_for_timeout(600); bak('web sürümü', s.is_visible('#y-serit') and not s.is_visible('#y-haber'), yaz(s, '#p-karar'))
    b.close()
sahte.kill(); print('hatalar:', HATA or 'yok'); print('SONUÇ:', f'{len(KOTU)} sorun: {KOTU}' if KOTU else 'hepsi çalışıyor')
