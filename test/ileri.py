# Eski modelin sonradan gelen seferlerdeki hatası: gerçek ileriye dönük sınama.  python3 test/ileri.py <model commiti> "<başlangıç>"
import sys,json,subprocess,datetime as dt,collections
sys.path.insert(0,'model'); import numpy as np, sefer, egit
Y=sefer.yollar(); S,_=sefer.seferler(Y=Y); m=json.loads(subprocess.check_output(['git','show',sys.argv[1]+':uygulama/model.json']))
T={tuple(map(int,k.split('-'))):v for k,v in m['tablo'].items()}; sin=dt.datetime.strptime(sys.argv[2],'%Y-%m-%d %H:%M').timestamp(); E=collections.defaultdict(list)
for g,h,y,o,n in S:
    n=[q for q in n if q[0]>sin]
    if len(n)<5: continue
    son=n[-1]
    for t,s in n[:-2]:
        if son[1]-s<1500: continue
        p=egit.tablo_sure(T,(h,y),s,son[1]); p*=np.exp(m['yayilim'][2 if p>=900 else 1 if p>=300 else 0][1]); E[f'{h}-{y}'].append((p-(son[0]-t))/60)
A=sum(E.values(),[]); print('nokta',len(A),'ortalama hata',round(float(np.mean(np.abs(A))),2),'dk, yanlılık',round(float(np.mean(A)),2),'dk (artı: olduğundan geç söylüyor)'); print({k:(len(v),round(float(np.mean(np.abs(v))),1),round(float(np.mean(v)),1)) for k,v in sorted(E.items())})
