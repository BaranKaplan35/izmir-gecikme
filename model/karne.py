"""Günün karnesi: model, sınandığı seferleri görmeden önce dondurulmuş hâliyle ne kadar tuttu?
Depoya konan her model, yayında kaldığı süre boyunca yapılan seferlerde sınanır (en az üç saat yayında kaldıysa). Modelin ne zaman konduğu git
geçmişinde yazar, sonradan değiştirilemez. Hesabı uygulamanın kendi kodu yapar (model/karne.mjs).
  python3 model/karne.py              -> eksik günleri model/karne.json dosyasına ekler (bugün hariç)
  python3 model/karne.py 2026-12-25   -> yalnızca o gün, varsa yeniden
"""
import datetime as dt, json, os, subprocess, sys, tempfile
import genel
from sefer import KOK, seferler

TR = dt.timezone(dt.timedelta(hours=3))
DOSYA = os.path.join(KOK, 'model', 'karne.json')


def git(*a):
    return subprocess.check_output(['git', '-C', KOK, *a], text=True).strip()


def cikar():
    """Bütün seferler: [[gün, hat, yön, otobüs, [[saniye, metre], ...]], ...]"""
    Y = genel.ag_yollari()
    return [[g, h, y, o, [[round(t), round(s)] for t, s in n]] for g, h, y, o, n in seferler(Y=Y)[0] + genel.ek_seferler(Y)[0]]


def yayindakiler(gun):
    """O gün 04.30 ile ertesi gün 03.00 arasında en az üç saat yayında kalan modeller: [(işleme, konduğu an, sınama başı, sınama sonu)]"""
    bas, son = (int(dt.datetime.combine(gun + dt.timedelta(days=i), t, TR).timestamp()) for i, t in ((0, dt.time(4, 30)), (1, dt.time(3))))
    L = sorted((int(b), a) for a, b in (x.split() for x in git('log', f'--until={son}', '--format=%H %ct', '--', 'uygulama/model.json').splitlines()))
    O = []
    for i, (t, k) in enumerate(L):
        z = min(son, L[i + 1][0] if i + 1 < len(L) else son)
        if z - max(bas, t) >= 3 * 3600:
            O.append((k, t, max(bas, t), z))
    return O


if __name__ == '__main__':
    eski = json.load(open(DOSYA, encoding='utf-8')) if os.path.exists(DOSYA) else {'gunler': []}
    istenen = [dt.date.fromisoformat(a) for a in sys.argv[1:]]
    S = cikar()
    simdi = dt.datetime.now(TR)
    bugun = (simdi - dt.timedelta(hours=3)).date()
    gunler = istenen or sorted({dt.date.fromisoformat(s[0]) for s in S} - {bugun} - {dt.date.fromisoformat(g['gun']) for g in eski['gunler']})
    with tempfile.TemporaryDirectory() as d:
        sf = os.path.join(d, 'seferler.json')
        json.dump(S, open(sf, 'w'), separators=(',', ':'))
        for g in gunler:
            eski['gunler'] = [x for x in eski['gunler'] if x['gun'] != g.isoformat()]
            for k, an, bas, son in yayindakiler(g):
                mf = os.path.join(d, 'model.json')
                open(mf, 'w').write(git('show', f'{k}:uygulama/model.json'))
                m = json.load(open(mf))
                if 'genel' not in m:
                    continue
                s = json.loads(subprocess.check_output(['node', os.path.join(KOK, 'model', 'karne.mjs'), sf, mf, str(bas), str(son)], text=True))
                if 'sure' not in s:
                    print(g, k[:7], 'yeterli sefer yok', s)
                    continue
                if 'yolcu' in s:
                    s['yolcu']['tarifeEgri'] = [e for e in s['yolcu']['tarifeEgri'] if e[0] == int(e[0])]
                saat = lambda t: dt.datetime.fromtimestamp(t, TR).strftime('%H.%M')
                eski['gunler'].append(dict(gun=g.isoformat(), model=k[:7], kondu=dt.datetime.fromtimestamp(an, TR).strftime('%Y-%m-%d %H:%M'), basla=saat(bas), bitis=saat(son), ogrendigi_gun=len(m['bilgi']['gun']), ogrendigi_sefer=m['bilgi']['sefer'] + m['bilgi'].get('ekSefer', 0), **s))
                print(g, 'model', k[:7], saat(bas), saat(son), '| sefer', s['sefer'], '| hata', s['sure']['biz'], 'ortalama hız', s['sure']['ortalama_hiz'], '| aktarma', s.get('aktarma', {}).get('aralik'), '| yolcu', s.get('yolcu', {}).get('biz'), s.get('yolcu', {}).get('ayniGuvende_bekleme_dk'))
            eski['gunler'].sort(key=lambda x: (x['gun'], x['basla']))
    json.dump(eski, open(DOSYA, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
