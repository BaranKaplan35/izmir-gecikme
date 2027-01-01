"""kullanım: hiz.py <eski uygulama klasörü> <yeni uygulama klasörü>
Yavaş hatta (1,6 Mbit, 150 ms) ve dört kat yavaş işlemcide ilk ekran ne zaman görünüyor?"""
import threading,http.server,functools,sys,os
from playwright.sync_api import sync_playwright
class S(http.server.SimpleHTTPRequestHandler):
    protocol_version='HTTP/1.1'
    def log_message(self,*a): pass
    def do_GET(self):
        import gzip,mimetypes
        f=self.translate_path(self.path); f=os.path.join(f,'index.html') if os.path.isdir(f) else f
        if not os.path.exists(f): self.send_error(404); return
        v=open(f,'rb').read(); tip={'js':'text/javascript','css':'text/css','html':'text/html','json':'application/json','woff2':'font/woff2','webmanifest':'application/json','png':'image/png'}.get(f.rsplit('.',1)[-1],'text/plain'); z=tip.startswith(('text','application'))
        if z: v=GZ.setdefault(f,gzip.compress(v,6))
        self.send_response(200); self.send_header('Content-Type',tip); self.send_header('Content-Length',str(len(v))); z and self.send_header('Content-Encoding','gzip'); self.end_headers(); self.wfile.write(v)
GZ={}
def sun(d):
    s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(S,directory=d));threading.Thread(target=s.serve_forever,daemon=True).start();return f'http://127.0.0.1:{s.server_port}/'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for ad,d in (('yayındaki',sys.argv[1]),('düzeltilmiş',sys.argv[2])):
        for kayitli in (0,1):
            c=b.new_context(viewport={'width':390,'height':780},device_scale_factor=2,is_mobile=True,has_touch=True,locale='tr-TR',timezone_id='Europe/Istanbul');U=sun(d);s=c.new_page()
            if kayitli: s.add_init_script("localStorage.setItem('yetisir',JSON.stringify({yerler:{Ev:{ad:'Ev',tur:'dugum',kod:[20189,20194],ek:5}},yolculuk:{nereden:{ad:'Ev',tur:'dugum',kod:[20189,20194],ek:5},nereye:{ad:'Bornova metro',tur:'dugum',kod:['2-10']},mod:'cik',saat:1200,gun:0}}))")
            s.add_init_script("""window.__t={};const g=new MutationObserver(()=>{const h=document.querySelector('#y-karar'),t=performance.now()|0;if(h&&h.textContent&&!__t.ilk)__t.ilk=t;if(h&&/çık|gidiyorsun/.test(h.textContent)&&!__t.cevap)__t.cevap=t});document.addEventListener('DOMContentLoaded',()=>g.observe(document.body,{subtree:true,childList:true,characterData:true}))""")
            k=c.new_cdp_session(s);k.send('Network.enable');k.send('Network.emulateNetworkConditions',{'offline':False,'latency':150,'downloadThroughput':200000,'uploadThroughput':90000});k.send('Emulation.setCPUThrottlingRate',{'rate':4})
            s.goto(U,wait_until='commit')
            for n,ms in ((1,1500),(2,1500)): s.wait_for_timeout(ms); s.screenshot(path=f'/tmp/hiz-{ad}-{kayitli}-{n}.png') if kayitli==1 or n==1 else None
            s.wait_for_timeout(14000); print(ad,'kayıtlı yolu var' if kayitli else 'ilk kez açan',s.evaluate('__t')); c.close()
