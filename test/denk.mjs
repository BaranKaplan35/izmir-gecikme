// Python'daki eğitim ile telefondaki hesap aynı sonucu veriyor mu?  node test/denk.mjs
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
import { Yol, varis, sonHiz } from '../uygulama/js/hesap.js';
const v = JSON.parse(fs.readFileSync('uygulama/veri.json')), m = JSON.parse(fs.readFileSync('uygulama/model.json'));
// Ağ eğitilmemiş olsa da hesabı denensin diye sahte ağırlıkla ikinci tur
const py = `
import json,sys,math
sys.path.insert(0,'model')
import numpy as np, sefer, egit
Y=sefer.yollar();S,_=sefer.seferler(Y=Y);m=json.load(open('uygulama/model.json'))
T={tuple(map(int,k.split('-'))):v for k,v in m['tablo'].items()}
rng=np.random.default_rng(1);W=egit.kur(18);O=[]
for no in range(0,len(S),3):
    g,h,y,o,n=S[no];i=len(n)//2;t,s=n[i];hed=Y[h,y].uz-300
    if hed-s<300: continue
    sh=egit.son_hiz(n,i,T,(h,y));x,t0=egit.ozellik((h,y),Y,T,t,s,hed,sh);a=egit.ileri(W,np.array([x]))[3][0]
    e,b=None,None
    O.append(dict(k=f'{h}-{y}',t=t,s=s,hed=hed,iz=[list(q) for q in n[:i+1]],tablo=[float(z) for z in egit.yay(m['yayilim'],np.array([t0]))[0]],ag=[float(t0*math.exp(z)) for z in a]))
P=[]
for (h,y),yo in Y.items():
    for d in yo.durak[::9]: P.append([f'{h}-{y}',d[3]/1e5+0.0002,d[4]/1e5,yo.yer(d[3]/1e5+0.0002,d[4]/1e5,None)])
print(json.dumps(dict(O=O,P=P,W=[w.tolist() for w in W])))`;
const { O, P, W } = JSON.parse(execFileSync('python3', ['-c', py], { maxBuffer: 1e8, env: { ...process.env, TZ: 'Europe/Istanbul' } }));
const Y = {}; for (const h in v.hat) for (const y in v.hat[h].yon) Y[`${h}-${y}`] = new Yol(h, y, v.hat[h].yon[y]);
let en = 0; const bak = (a, b) => { en = Math.max(en, Math.abs(a - b) / Math.max(1, Math.abs(b))); };
for (const o of O) { const y = Y[o.k], iz = o.iz.map(([t, s]) => [t * 1000, s]); for (const [mm, bek] of [[{ ...m, ag: null }, o.tablo], [{ ...m, ag: W }, o.ag]]) { const r = varis(mm, y, o.t * 1000, o.s, o.hed, sonHiz(mm, y, iz)); bak(r.en, bek[0]); bak(r.orta, bek[1]); bak(r.gec, bek[2]); } }
for (const [k, e, b, s] of P) bak(Y[k].yer(e, b), s);
console.log(`${O.length} sefer, ${P.length} nokta; en büyük fark binde ${(en * 1000).toFixed(3)}`); if (en > 0.002) { console.log('HATA: Python ile telefon hesabı ayrışıyor'); process.exit(1); }
